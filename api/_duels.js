// Admin tab "Duels en direct" (Dec 26, Lukas): every online duel going on, by match, and a message from Lukas inside a duel's chat.
// The page shows usernames, chosen players and points. It never gets the players' own messages: the chat is not even read here.
//
// Duels are found with pq:ko (duel code -> kickoff). Points come from the server's own calculation (_score.js), like the final score.
// Admin message in duel:<code>:chat: {s: -1, adm: 1, t, at, id}. A player's message always carries their seat (0 to 3), written by the
// server, so nobody can send one that looks like this.
import crypto from 'node:crypto';
import { duelCmds, parseDuel, penView, TTL } from './duel.js';
import { liveMatch, minuteNow, holders, liveScore, matchKey } from './_score.js';
import { livePush } from './_live.js';

const MIN = 60e3, MAX = 1500, SCORED = 300;
const OVER = new Set(['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO']);
// Previews share the database: there only the two fake matches (_mock.js) are listed, and the real site never lists those
const PV = process.env.VERCEL_ENV === 'preview', FAKE = new Set([900001, 900002]);
const mine = id => FAKE.has(Number(id)) === PV;

// All duels of the matches around now that are not finished: [{d, st, x}]
//   st: wait (nobody accepted yet), draft (choosing players), ready (match not started), live
async function going(redis) {
  const now = Date.now();
  const [codes] = await redis([['ZRANGEBYSCORE', 'pq:ko', String(now - 4 * 3600e3), String(now + 60 * MIN), 'LIMIT', '0', String(MAX)]]);
  const out = [], games = new Map();
  for (let i = 0; i < (codes || []).length; i += 100) {
    const part = codes.slice(i, i + 100), r = await redis(part.flatMap(c => duelCmds(c)));
    part.forEach((c, j) => { let d = null; try { d = parseDuel([r[j * 2], r[j * 2 + 1], []]); } catch (e) {} if (d && !d.final && !d.ff && mine(d.meta.fx.apiId)) out.push({ d }); });
  }
  for (const o of out) { const f = o.d.meta.fx, k = matchKey(f.apiId, f.kickoff); o.k = k; if (!games.has(k)) games.set(k, liveMatch(redis, k).catch(() => null)); }
  for (const [k, p] of games) games.set(k, await p);
  return out.map(({ d, k }) => {
    const x = games.get(k), ko = Date.parse(d.meta.fx.kickoff), s = x && x.fixture.status.short, all = d.p.every(Boolean), ready = all && d.p.every(p => p.ready);
    // Over: full time, or a match nobody has looked at since long after its normal end
    if (OVER.has(s) || (now - ko > 165 * MIN && !(x && now - x.at < 30 * MIN))) return null;
    // A draft not finished 15 min after kickoff is dropped by the app too
    if (!ready) return now - ko > 15 * MIN ? null : { d, x, k, st: all ? 'draft' : 'wait' };
    return { d, x, k, st: x ? (minuteNow(x) == null ? 'ready' : 'live') : now >= ko ? 'live' : 'ready' };
  }).filter(Boolean);
}

export async function liveDuels(redis) {
  const now = Date.now(), list = await going(redis);
  const [who] = await redis([['ZRANGEBYSCORE', 'who', String(now - 5 * MIN), '+inf']]);
  const here = new Set((who || []).map(v => v.split(':')[2])), games = new Map(), people = new Set();
  let scored = 0;
  for (const { d, x, k, st } of list) {
    const f = d.meta.fx;
    if (!games.has(k)) games.set(k, { k, title: f.homeTeam.name + ' – ' + f.awayTeam.name, ko: Date.parse(f.kickoff), st: (x && x.fixture.status.short) || '', min: minuteNow(x),
      goals: x && x.goals && x.goals.home != null ? [x.goals.home, x.goals.away] : null, seen: x ? x.at : 0, duels: [] });
    let ids = d.p.map((p, i) => (p && p.picks) || d.dp.filter(q => q.s === i).map(q => q.id)), tot = null;
    if (st === 'live' && x && scored++ < SCORED) try {
      const pen = d.max === 2 ? penView(d, -1) : null;
      tot = liveScore(d, x, pen && pen.done ? pen.winner : null); ids = holders(d, x);
    } catch (e) { console.error('live duel', d.meta.code, e && e.message); }
    const names = {}; for (const p of d.p) for (const q of (p && p.players) || []) names[q.id] = q.name;
    for (const q of [...d.dp.map(y => y.pl), ...d.powers.map(y => y.pl)]) if (q) names[q.id] = q.name;
    if (st === 'live') d.p.forEach(p => { if (p.pid) people.add(p.pid); });
    games.get(k).duels.push({ code: d.meta.code, st, at: d.meta.created || 0, mm: d.meta.mm ? 1 : 0, tot, sides: d.p.map((p, i) => p && { name: p.name, on: here.has(p.pid) ? 1 : 0, players: (ids[i] || []).map(id => names[id] || '?') }) });
  }
  const matches = [...games.values()].sort((a, b) => a.ko - b.ko || a.title.localeCompare(b.title)), n = st => list.filter(o => o.st === st).length;
  matches.forEach(m => m.duels.sort((a, b) => a.at - b.at));
  return { now, live: n('live'), people: people.size, ready: n('ready'), draft: n('draft'), wait: n('wait'), matches };
}

// Lukas writes in one duel (code) or in every duel of a match (k). rid: one number per send, so a repeated request sends once
export async function adminSay(redis, b) {
  const t = String(b.t || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!t) return { error: 'Écris un message.' };
  if (!/^[a-f0-9]{24}$/.test(String(b.rid || ''))) return { error: 'Recharge la page et réessaie.' };
  const to = (await going(redis)).filter(o => o.d.p.every(Boolean) && (b.code ? o.d.meta.code === b.code : b.k && o.k === b.k)).map(o => o.d.meta.code);
  if (!to.length) return { error: b.code ? 'Ce duel est terminé.' : 'Plus aucun duel en cours sur ce match.' };
  const [first] = await redis([['SET', 'adm:' + b.rid, '1', 'NX', 'EX', '3600']]);
  if (!first) return { ok: true, n: to.length, again: true };
  const at = Date.now(), msgs = to.map(code => ({ code, m: { s: -1, adm: 1, t, at, id: crypto.randomBytes(4).toString('hex') } }));
  for (let i = 0; i < msgs.length; i += 100) await redis(msgs.slice(i, i + 100).flatMap(({ code, m }) => { const k = 'duel:' + code + ':chat'; return [['RPUSH', k, JSON.stringify(m)], ['LTRIM', k, '-200', '-1'], ['EXPIRE', k, String(TTL)]]; }));
  for (let i = 0; i < msgs.length; i += 25) await Promise.all(msgs.slice(i, i + 25).map(({ code, m }) => livePush(redis, code, m)));
  return { ok: true, n: to.length };
}
