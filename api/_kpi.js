// Key numbers of the admin page (Dec 23, Lukas): who comes back, who plays, invites, coins, and the live world map.
// The admin page only ever sees totals, except the usernames of the accounts on the app right now (who, below). Paris days. Nothing here may break or block the game: every error is swallowed.
//
// Totals, kept 120 days:
//   k:<day>         hash of counters (FIELDS below)
//   ka:<day>        HyperLogLog of the accounts that opened the app that day (joined over 7 / 30 days without double counting)
//                   also t:live t:shop t:locker t:keep t:other = seconds on screen, t:vis = visits (api/ping.js, stats.js)
//   tu:<day>        HyperLogLog of the people behind those seconds: hash of the account, or of IP + browser without one, with a secret that changes every day
//   kc:<day>        accounts opened for the first time that day: n, r1 / r7 / r30 (came back at least 1 / 7 / 30 days later), p (played a first duel)
//   kw:<friday>     football week, Friday to Thursday: n = accounts that played, back = those that played again the next weekend (Friday to Monday)
// Per account, only to count the lines above; erased with the account:
//   kj:<pid> first visit day (120 days)   kf:<pid> first duel done (120 days)   kp:<pid> last football week played (21 days)   seen:<pid> last visit (api/shop.js)
// Live map:
//   live            sorted set "<country>:<1 if in a live duel>:<random number of this launch>" -> time. Lines older than 5 minutes are not counted
//                   and are removed; the whole key goes 15 minutes after the last phone.
//   who             sorted set "<country>:<1 if in a live duel>:<pid>" -> time: the signed-in accounts among them, so the admin page can show their
//                   usernames (Dec 23, Lukas). Same 5 and 15 minutes. Never holds the random number: the two lists can't be joined.
import { tokValid } from './_tok.js';
import { linkFirstDuel } from './_links.js';
import { matchKey } from './_score.js';
const DAY = 86400e3, KEEP = 120 * 86400;
export const LIVE_MS = 5 * 60e3, CPU_MS = 15 * 60e3;
export const ON = process.env.VERCEL_ENV !== 'preview'; // previews share nothing with the real numbers
export const parisDay = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
const num = d => Math.round(Date.parse(d + 'T00:00:00Z') / DAY); // day -> number, so days can be subtracted
export const dayOf = n => new Date(n * DAY).toISOString().slice(0, 10);
// Friday that starts the football week of a day, and whether that day is in the weekend (Friday to Monday)
export function weekOf(day) { const n = num(day), k = (n + 6) % 7; return { fri: n - k, we: k <= 3 }; } // day 1 (Jan 2, 1970) was a Friday

// Add to today's counters: track(redis, { inv: 1 })
//   inv duels made with a link, join accepted, mm pairs made by "Find an opponent", start drafts finished, end full time, gave given up,
//   cpu duels against the computer finished, cin / cout coins earned / spent, gin / gout gems given / spent, gbuy gems bought, buy:<product> purchases
export async function track(redis, add) {
  if (!ON) return;
  try {
    const k = 'k:' + parisDay(), c = Object.entries(add).filter(([, n]) => Number.isFinite(n) && n).map(([f, n]) => ['HINCRBY', k, f, String(Math.round(n))]);
    if (c.length) await redis([...c, ['EXPIRE', k, String(KEEP)]]);
  } catch (e) { console.error('kpi', e && e.message); }
}

// Time on screen, sent by the phone every 4 minutes and when the app is left: at most 10 minutes per message.
// EXPIRE only with a new visit: fewer commands, and every day has visits.
export const PARTS = ['live', 'shop', 'locker', 'keep', 'other'];
export function timeCmds(parts, vis) {
  if (!ON || !parts || typeof parts !== 'object') return [];
  const k = 'k:' + parisDay(), out = []; let left = 600;
  for (const p of PARTS) { const n = Math.min(left, Math.floor(Number(parts[p]))); if (n > 0) { left -= n; out.push(['HINCRBY', k, 't:' + p, String(n)]); } }
  return out.length && vis === 1 ? [...out, ['HINCRBY', k, 't:vis', '1'], ['EXPIRE', k, String(KEEP)]] : out;
}
export const personCmds = hash => ON ? [['PFADD', 'tu:' + parisDay(), hash], ['EXPIRE', 'tu:' + parisDay(), String(KEEP)]] : [];

// An account opened the app. prev = its last visit before this one (ms), first = very first visit of this account
export async function visit(redis, pid, prev, first) {
  if (!ON) return;
  const day = parisDay(), n = num(day);
  if (!first && prev && parisDay(Number(prev)) === day) return; // already counted today
  try {
    const cmds = [['PFADD', 'ka:' + day, pid], ['EXPIRE', 'ka:' + day, String(KEEP)]];
    if (first) cmds.push(['SET', 'kj:' + pid, String(n), 'EX', String(KEEP)], ['HINCRBY', 'kc:' + day, 'n', '1'], ['EXPIRE', 'kc:' + day, String(KEEP)]);
    else cmds.push(['GET', 'kj:' + pid]);
    const r = await redis(cmds);
    const join = first ? null : r[2] == null ? null : Number(r[2]);
    if (join == null) return;
    const was = prev ? num(parisDay(Number(prev))) - join : 0, age = n - join;
    const up = [1, 7, 30].filter(m => was < m && age >= m).map(m => ['HINCRBY', 'kc:' + dayOf(join), 'r' + m, '1']);
    if (up.length) await redis(up);
  } catch (e) { console.error('kpi', e && e.message); }
}

// An account plays a duel (online: draft finished; computer: full time)
export async function played(redis, pids) {
  if (!ON) return;
  const { fri, we } = weekOf(parisDay());
  await Promise.all([...new Set(pids.filter(Boolean))].map(async pid => {
    try {
      const [prev] = await redis([['SET', 'kp:' + pid, String(fri), 'GET', 'EX', String(21 * 86400)]]);
      if (Number(prev) === fri) return;
      const k = 'kw:' + dayOf(fri), cmds = [['HINCRBY', k, 'n', '1'], ['EXPIRE', k, String(KEEP)], ['GET', 'kj:' + pid], ['SET', 'kf:' + pid, '1', 'NX', 'EX', String(KEEP)]];
      if (we && prev != null && Number(prev) === fri - 7) cmds.push(['HINCRBY', 'kw:' + dayOf(fri - 7), 'back', '1']);
      const r = await redis(cmds);
      if (r[3] === 'OK') await linkFirstDuel(redis, pid); // tracking links (_links.js)
      if (r[2] != null && r[3] === 'OK') await redis([['HINCRBY', 'kc:' + dayOf(Number(r[2])), 'p', '1']]);
    } catch (e) { console.error('kpi', e && e.message); }
  }));
}

// ---------- Live map ----------
export const okCC = c => { c = String(c || '').toUpperCase(); return /^[A-Z]{2}$/.test(c) && c !== 'XX' ? c : '??'; }; // ?? = country unknown
export function liveCmds(cc, duel, rand, now = Date.now()) {
  return hereCmds('live', cc, duel, rand, now);
}
const hereCmds = (key, cc, duel, id, now) => [['ZADD', key, String(now), okCC(cc) + ':' + (duel ? 1 : 0) + ':' + id], ['EXPIRE', key, '900'], ['ZREMRANGEBYSCORE', key, '-inf', String(now - LIVE_MS)]];
// Playing against the computer: that duel lives on the phone, so "I'm here" also says on which match (admin tab "Duels en direct").
// cpum = matches, cpu:<match> = who: account id:username, or ~ and the random number of this launch without an account. Forgotten after 15 minutes.
export const cpuOf = x => (/^\d{1,9}$/.test(String(x[3])) && Number.isSafeInteger(x[4]) && x[4] > 0 && x[4] < 4e12 ? matchKey(x[3], x[4]) : '');
export const cpuCmds = (k, who, now = Date.now()) => ['cpum', 'cpu:' + k].flatMap((key, i) => [['ZADD', key, String(now), i ? who : k], ['EXPIRE', key, '900'], ['ZREMRANGEBYSCORE', key, '-inf', String(now - CPU_MS)]]).concat([['ZADD', 'colm', String(now), k], ['EXPIRE', 'colm', '14400'], ['ZREMRANGEBYSCORE', 'colm', '-inf', String(now - 4 * 3600e3)]]); // colm: stats go on being collected once the phone is closed (_collect.js)
// The same for a signed-in account. The sign-in key is checked, so nobody can show up under someone else's name.
export async function whoCmds(redis, cc, duel, id, token, cpu = '', now = Date.now()) {
  if (!/^[a-z0-9]{8}$/.test(String(id)) || typeof token !== 'string' || token.length > 200) return [];
  try {
    const [v] = await redis([['GET', 'pl:' + id]]), p = v ? JSON.parse(v) : null;
    return p && p.uname && await tokValid(redis, id, p, token) ? [...hereCmds('who', cc, duel, id, now), ...(cpu ? cpuCmds(cpu, id + ':' + p.uname, now) : [])] : [];
  } catch (e) { console.error('kpi', e && e.message); return []; }
}
// Our own checks, search engines and link previews are not players
export const isBot = ua => !ua || /(?<!cu)bot\b|(?<!cu)bot[\/;]|crawl|spider|headless|lighthouse|curl|wget|python|node|undici|axios|vercel|facebookexternalhit|preview/i.test(ua);
export async function liveNow(redis, now = Date.now()) {
  const old = String(now - LIVE_MS), [, l, , w] = await redis([['ZREMRANGEBYSCORE', 'live', '-inf', old], ['ZRANGE', 'live', '0', '-1'], ['ZREMRANGEBYSCORE', 'who', '-inf', old], ['ZRANGE', 'who', '0', '-1']]);
  // Oldest first: a phone that has just started its duel has two lines, the newer one wins
  const phones = {};
  for (const m of l || []) { const [cc, d, r] = String(m).split(':'); phones[r] = [cc, d === '1']; }
  const cc = {}; let now_ = 0, duel = 0;
  for (const [c, d] of Object.values(phones)) { now_++; const x = cc[c] || (cc[c] = { n: 0, duel: 0 }); x.n++; if (d) { duel++; x.duel++; } }
  // Usernames, by country: the 300 latest are enough for the page. An account deleted meanwhile has no profile any more: left out.
  const acc = {}; for (const m of w || []) { const [c, d, id] = String(m).split(':'); delete acc[id]; acc[id] = [c, d === '1']; }
  const ids = Object.keys(acc).slice(-300).reverse();
  if (ids.length) (await redis([['MGET', ...ids.map(id => 'pl:' + id)]]))[0].forEach((v, i) => {
    let p = null; try { p = JSON.parse(v); } catch (e) {}
    const [c, d] = acc[ids[i]]; if (p && p.uname && cc[c]) (cc[c].who || (cc[c].who = [])).push({ name: p.uname, duel: d });
  });
  return { now: now_, duel, cc };
}

// ---------- Everything for the admin page ----------
const obj = a => { const o = {}; for (let i = 0; a && i < a.length; i += 2) o[a[i]] = Number(a[i + 1]) || 0; return o; };
export async function kpiReport(redis, n) {
  const today = num(parisDay()), days = Array.from({ length: n }, (_, i) => dayOf(today - i)), ka = (from, len) => ['PFCOUNT', ...Array.from({ length: len }, (_, i) => 'ka:' + dayOf(today - from - i))];
  const { fri } = weekOf(parisDay()), weeks = Array.from({ length: 9 }, (_, i) => dayOf(fri - 7 * i)), coh = Array.from({ length: 90 }, (_, i) => dayOf(today - i));
  const out = await redis([ka(0, 7), ka(7, 7), ka(0, 30), ka(30, 30),
    ...days.flatMap(d => [['HGETALL', 'k:' + d], ['PFCOUNT', 'ka:' + d], ['HGETALL', 'st:' + d + ':cc'], ['PFCOUNT', 'tu:' + d]]),
    ...weeks.map(w => ['HGETALL', 'kw:' + w]), ...coh.map(d => ['HGETALL', 'kc:' + d])]);
  let i = 4;
  const per = days.map(d => { const o = { day: d, k: obj(out[i]), active: Number(out[i + 1]) || 0, cc: obj(out[i + 2]), ppl: Number(out[i + 3]) || 0 }; i += 4; return o; });
  // A week can be judged once its next weekend is over (the Monday 10 days after its Friday)
  const wk = weeks.map(w => { const o = obj(out[i++]); return { fri: w, n: o.n || 0, back: o.back || 0, done: today > num(w) + 10, open: today >= num(w) + 7 }; });
  const cohorts = coh.map((d, a) => ({ day: d, age: a, ...obj(out[i++]) })).filter(c => c.n);
  return { days: per, weeks: wk, cohorts, wau: [Number(out[0]) || 0, Number(out[1]) || 0], mau: [Number(out[2]) || 0, Number(out[3]) || 0] };
}
