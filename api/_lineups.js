// Official lineups (Dec 26, Lukas): a duel opens when both starting XIs are published, not at a fixed time before kickoff.
// The first phone that asks (GET /api/football?path=lineups/out&ids=1-2-3, or the draft screen) makes the server look, at most
// once a minute per match for everybody together. The moment they are found, the players waiting for this match are told.
//
// Keys: luo:<fixture>   '1' once both starting XIs are out (2 days)      lus:<fixture>  the lineups themselves (5 min)
//       luc:<fixture>   somebody looked less than a minute ago          lucn:<day>     how many times we looked today
//       lf:<fixture>    accounts that tapped the bell                   ld:<fixture>   accounts with a duel made before the lineups
//       pq:lu           fixture -> kickoff, matches somebody waits for  lft:<fixture>  "Home – Away"
import { notify } from './_push.js';

const DAY = 2 * 86400, MAX_A_DAY = 2500;
export const complete = l => Array.isArray(l) && l.length >= 2 && l.slice(0, 2).every(t => t && (t.startXI || []).length >= 11);

// A duel made before the lineups: this account is told when they come. (Preview links share the database: not there.)
export function waitCmds(pid, fx) {
  const ko = Date.parse(fx.kickoff || ''), id = Number(fx.apiId);
  if (process.env.VERCEL_ENV === 'preview' || !pid || !(ko > Date.now())) return [];
  const ttl = String(Math.round((ko - Date.now()) / 1000) + 3 * 3600), nm = t => (t && t.name) || '';
  return [['SADD', 'ld:' + id, pid], ['EXPIRE', 'ld:' + id, ttl], ['ZADD', 'pq:lu', 'NX', String(ko), String(id)], ['SET', 'lft:' + id, nm(fx.homeTeam) + ' – ' + nm(fx.awayTeam), 'EX', ttl, 'NX']];
}
// Lineups just received from API-Football: keep them, and the first time tell whoever waits
export async function gotLineups(redis, id, lineups) {
  if (!complete(lineups)) return 0;
  const [, first] = await redis([['SET', 'lus:' + id, JSON.stringify(lineups), 'EX', '300'], ['SET', 'luo:' + id, '1', 'EX', String(DAY), 'NX']]);
  return first ? tell(redis, id, lineups) : 0;
}
async function tell(redis, id, l) {
  const [ko, bell, duel, title] = await redis([['ZSCORE', 'pq:lu', String(id)], ['SMEMBERS', 'lf:' + id], ['SMEMBERS', 'ld:' + id], ['GET', 'lft:' + id], ['ZREM', 'pq:lu', String(id)]]);
  const all = [...new Set([...(bell || []), ...(duel || [])])];
  if (!all.length || (ko && Number(ko) < Date.now())) return 0;
  const [codes] = await redis([['MGET', ...all.map(p => 'fxd:' + p + ':' + id)]]);
  const a = title || l[0].team.name + ' – ' + l[1].team.name, rung = new Set(bell || []), plain = [];
  let sent = 0; const jobs = [];
  all.forEach((p, i) => {
    const c = String(codes[i] || '').split('|')[0];
    if (c) jobs.push(() => notify(redis, [p], 'lineup', { a }, { h: '#duel-' + c })); // straight to their duel
    else if (rung.has(p)) plain.push(p);                                              // (a cancelled duel: nothing to say)
  });
  for (let i = 0; i < plain.length; i += 50) jobs.push(() => notify(redis, plain.slice(i, i + 50), 'lineup', { a }, { h: '#home' }));
  for (let i = 0; i < jobs.length; i += 20) (await Promise.all(jobs.slice(i, i + 20).map(j => j().catch(() => 0)))).forEach(n => { sent += n; });
  return sent;
}
export async function keptLineups(redis, id) { const [v] = await redis([['GET', 'lus:' + id]]); return v ? JSON.parse(v) : null; }

// Which of these matches have their lineups out. ask(id) = the lineups from API-Football, or null to only say what we know.
export async function lineupsOut(redis, ids, ask) {
  if (!ids.length) return { out: [], asked: 0, sent: 0 };
  const [known] = await redis([['MGET', ...ids.map(i => 'luo:' + i)]]);
  const out = ids.filter((_, n) => known[n]), left = ids.filter((_, n) => !known[n]);
  let asked = 0, sent = 0;
  if (ask && left.length) {
    const got = await redis(left.map(i => ['SET', 'luc:' + i, '1', 'EX', '55', 'NX'])), due = left.filter((_, n) => got[n]);
    if (due.length) {
      const k = 'lucn:' + new Date().toISOString().slice(0, 10), [n] = await redis([['INCRBY', k, String(due.length)], ['EXPIRE', k, '172800']]);
      if (n <= MAX_A_DAY) for (let i = 0; i < due.length; i += 5) await Promise.all(due.slice(i, i + 5).map(async id => {
        asked++;
        try { const l = await ask(id); if (complete(l)) { out.push(id); sent += await gotLineups(redis, id, l); } } catch (e) { /* asked again in a minute */ }
      }));
    }
  }
  return { out, asked, sent };
}
