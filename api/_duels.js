// Admin tab "Duels en direct" (Dec 26, Lukas): every online duel going on, in three steps (matches, duels of a match, one duel), and a
// message from Lukas inside a duel's chat. Made to hold with thousands of people playing at once.
// The page shows usernames, chosen players and points. It never gets the players' own messages: the chat is not even read here.
//
// Duels against the computer live on the phone: only who plays one on which match is known, from "I'm here" (cpuCmds in _kpi.js, 15 minutes).
//
// Duels are found with pq:ko (duel code -> kickoff), those made up to two days before the match included. Points come from the server's own calculation (_score.js), like the final score:
// only for the page of duels on screen, never for all of them.
// Admin message in duel:<code>:chat: {s: -1, adm: 1, t, at, id}. A player's message always carries their seat (0 to 3), written by the
// server, so nobody can send one that looks like this.
import crypto from 'node:crypto';
import { duelCmds, parseDuel, penView, TTL } from './duel.js';
import { liveMatch, minuteNow, holders, liveScore, matchKey } from './_score.js';
import { livePush } from './_live.js';
import { CPU_MS } from './_kpi.js';

const MIN = 60e3, PAGE = 50, KEEP = 5 * MIN;
const OVER = new Set(['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO']);
const ORDER = { live: 0, ready: 1, draft: 2, wait: 3 };
// Previews share the database: there only the two fake matches (_mock.js) are listed, and the real site never lists those
const PV = process.env.VERCEL_ENV === 'preview', FAKE = new Set([900001, 900002]);
const mine = id => FAKE.has(Number(id)) === PV;
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };

// Parts of a long list read at the same time, 6 by 6
async function inParts(list, size, f) {
  const parts = []; for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  for (let i = 0; i < parts.length; i += 6) await Promise.all(parts.slice(i, i + 6).map(f));
}
// What never changes once the players are chosen (match, names, accounts) is remembered for 5 minutes: with 1,500 duels on, a refresh
// then only asks the database which ones have ended. The others are read again each time.
const memo = new Map(); // code -> {code, k, fx, at, names, pids, ready, mm, till}
const lite = (code, meta, ps) => ({ code, fx: meta.fx, k: matchKey(meta.fx.apiId, meta.fx.kickoff), at: meta.created || 0, mm: meta.mm ? 1 : 0,
  names: ps.map(p => p && p.name), pids: ps.map(p => p && p.pid), ready: ps.every(p => p && p.ready), till: Date.now() + KEEP });
async function readLite(redis, codes) {
  const out = new Map(), known = [], fresh = [];
  for (const c of codes) { const m = memo.get(c); (m && m.till > Date.now() ? known : fresh).push(c); }
  await Promise.all([
    inParts(known, 500, async part => { const [v] = await redis([['MGET', ...part.map(c => 'duel:' + c + ':final')]]); part.forEach((c, i) => { if (v[i]) memo.delete(c); else out.set(c, memo.get(c)); }); }),
    inParts(fresh, 100, async part => {
      const [v] = await redis([['MGET', ...part.flatMap(c => ['meta', 'p0', 'p1', 'p2', 'p3', 'final'].map(x => 'duel:' + c + ':' + x))]]);
      part.forEach((c, i) => {
        const [meta, a, b, x, y, fin] = v.slice(i * 6, i * 6 + 6), m = json(meta);
        if (!m || !m.fx || fin || !mine(m.fx.apiId)) return;
        const o = lite(c, m, [a, b, x, y].slice(0, Math.min(4, Math.max(2, m.max || 2))).map(json));
        out.set(c, o); if (o.ready) memo.set(c, o);
      });
    }),
  ]);
  if (memo.size > 20000) memo.clear();
  return codes.map(c => out.get(c)).filter(Boolean);
}
// st: wait (nobody accepted yet), draft (choosing players), ready (match not started), live; null = over
function stateOf(o, x) {
  const now = Date.now(), ko = Date.parse(o.fx.kickoff), s = x && x.fixture.status.short;
  // Over: full time, or a match nobody has looked at since long after its normal end
  if (OVER.has(s) || (now - ko > 165 * MIN && !(x && now - x.at < 30 * MIN))) return null;
  // A draft not finished 15 min after kickoff is dropped by the app too
  if (!o.ready) return now - ko > 15 * MIN ? null : o.names.every(Boolean) ? 'draft' : 'wait';
  return x ? (minuteNow(x) == null ? 'ready' : 'live') : now >= ko ? 'live' : 'ready';
}
// All duels of the matches around now that are not finished, and their matches
async function going(redis) {
  const now = Date.now(), [codes] = await redis([['ZRANGEBYSCORE', 'pq:ko', String(now - 4 * 3600e3), String(now + 50 * 60 * MIN)]]);
  const all = await readLite(redis, codes || []), games = new Map();
  for (const o of all) if (!games.has(o.k)) games.set(o.k, null);
  await Promise.all([...games.keys()].map(async k => games.set(k, await liveMatch(redis, k).catch(() => null))));
  return { games, list: all.map(o => ({ ...o, st: stateOf(o, games.get(o.k)) })).filter(o => o.st) };
}
// For _collect.js: the matches with at least one duel whose players are all chosen
export async function readyMatches(redis) {
  const { games, list } = await going(redis), out = new Map();
  for (const o of list) if (o.ready && !out.has(o.k)) out.set(o.k, { k: o.k, ko: Date.parse(o.fx.kickoff), x: games.get(o.k) || null });
  return [...out.values()];
}
const matchOf = (k, fx, x) => ({ k, title: fx.homeTeam.name + ' – ' + fx.awayTeam.name, ko: Date.parse(fx.kickoff), st: (x && x.fixture.status.short) || '', min: minuteNow(x),
  goals: x && x.goals && x.goals.home != null ? [x.goals.home, x.goals.away] : null, seen: x ? x.at : 0, n: { live: 0, ready: 0, draft: 0, wait: 0 }, cpu: 0 });

// Against the computer: people per match. A match nobody ever asked the server about is not real: left out.
const since = () => String(Date.now() - CPU_MS);
async function solos(redis, games) {
  const [ks] = await redis([['ZREVRANGEBYSCORE', 'cpum', '+inf', since(), 'LIMIT', '0', '60']]), keys = (ks || []).filter(k => mine(String(k).split(':')[0])); if (!keys.length) return [];
  const [xs, ns] = await Promise.all([Promise.all(keys.map(k => games.get(k) || liveMatch(redis, k).catch(() => null))), redis(keys.map(k => ['ZCOUNT', 'cpu:' + k, since(), '+inf']))]);
  return keys.map((k, i) => ({ k, x: xs[i], fx: fxOf(xs[i]), n: Number(ns[i]) || 0 })).filter(o => o.n && o.fx && stateOf({ ready: true, fx: o.fx }, o.x));
}
const fxOf = x => x && x.teams && x.teams[0] && x.teams[1] ? { homeTeam: { name: x.teams[0] }, awayTeam: { name: x.teams[1] }, kickoff: x.fixture.date } : null;

// Step 1: the matches, with how many duels and people on each
export async function liveDuels(redis) {
  const { games, list } = await going(redis), out = new Map(), everyone = new Set();
  for (const o of list) {
    if (!out.has(o.k)) out.set(o.k, { ...matchOf(o.k, o.fx, games.get(o.k)), who: new Set() });
    const m = out.get(o.k); m.n[o.st]++;
    if (o.st === 'live') o.pids.forEach(p => { if (p) { m.who.add(p); everyone.add(p); } });
  }
  let cpu = 0;
  for (const s of await solos(redis, games)) { if (!out.has(s.k)) out.set(s.k, { ...matchOf(s.k, s.fx, s.x), who: new Set() }); out.get(s.k).cpu = s.n; cpu += s.n; }
  const matches = [...out.values()].map(({ who, ...m }) => ({ ...m, people: who.size })).sort((a, b) => b.n.live - a.n.live || b.cpu - a.cpu || a.ko - b.ko || a.title.localeCompare(b.title)), sum = s => matches.reduce((t, m) => t + m.n[s], 0);
  return { now: Date.now(), live: sum('live'), people: everyone.size, cpu, before: sum('ready') + sum('draft') + sum('wait'), matches };
}

// Step 2: the duels of one match (k), 50 at a time (page), those of one state (st) or with a username (q). Each comes with its details.
export async function matchDuels(redis, b) {
  const { games, list } = await going(redis), all = list.filter(o => o.k === b.k), solo = (await solos(redis, games)).find(o => o.k === b.k);
  if (!all.length && !solo) return { now: Date.now(), match: null };
  const x = games.get(b.k) || (solo && solo.x) || null, match = matchOf(b.k, all.length ? all[0].fx : solo.fx, x), q = String(b.q || '').trim().toLowerCase().slice(0, 30);
  all.forEach(o => { match.n[o.st]++; }); match.cpu = solo ? solo.n : 0;
  if (solo && (b.st === 'cpu' || !all.length)) return { now: Date.now(), match, st: 'cpu', ...await cpuPage(redis, b, q) };
  const found = all.filter(o => (!ORDER.hasOwnProperty(b.st) || o.st === b.st) && (!q || o.names.some(n => String(n || '').toLowerCase().includes(q)))).sort((a, c) => ORDER[a.st] - ORDER[c.st] || a.at - c.at || (a.code < c.code ? -1 : 1));
  const pages = Math.max(1, Math.ceil(found.length / PAGE)), page = Math.min(pages - 1, Math.max(0, Math.floor(Number(b.page) || 0))), part = found.slice(page * PAGE, (page + 1) * PAGE);
  const pids = [...new Set(part.flatMap(o => o.pids).filter(Boolean))];
  const [who, ...r] = await redis([['ZRANGEBYSCORE', 'who', String(Date.now() - 5 * MIN), '+inf'], ...part.flatMap(o => duelCmds(o.code))]);
  const want = new Set(pids), here = new Set(); for (const v of who || []) { const p = v.split(':')[2]; if (want.has(p)) here.add(p); }
  const duels = part.map((o, i) => { let d = null; try { d = parseDuel([r[i * 2], r[i * 2 + 1], []]); } catch (e) {} return d && details(d, o, x, here); }).filter(Boolean);
  return { now: Date.now(), match, total: found.length, page, pages, duels };
}
// The usernames playing against the computer, latest first. An account deleted or renamed meanwhile is read from its profile.
async function cpuPage(redis, b, q) {
  const [all] = await redis([['ZREVRANGEBYSCORE', 'cpu:' + b.k, '+inf', since()]]), accts = (all || []).filter(m => m[0] !== '~'), found = accts.filter(m => m.slice(9).toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(found.length / PAGE)), page = Math.min(pages - 1, Math.max(0, Math.floor(Number(b.page) || 0))), part = found.slice(page * PAGE, (page + 1) * PAGE);
  const names = part.length ? (await redis([['MGET', ...part.map(m => 'pl:' + m.slice(0, 8))]]))[0].map(v => (json(v) || {}).uname).filter(Boolean) : [];
  return { total: found.length, page, pages, duels: [], names, guests: (all || []).length - accts.length };
}
function details(d, o, x, here) {
  let ids = d.p.map((p, i) => (p && p.picks) || d.dp.filter(q => q.s === i).map(q => q.id)), tot = null;
  if (o.st === 'live' && x) try {
    const pen = d.max === 2 ? penView(d, -1) : null;
    tot = liveScore(d, x, pen && pen.done ? pen.winner : null); ids = holders(d, x);
  } catch (e) { console.error('live duel', o.code, e && e.message); }
  const names = {}; for (const p of d.p) for (const q of (p && p.players) || []) names[q.id] = q.name;
  for (const q of [...d.dp.map(y => y.pl), ...d.powers.map(y => y.pl)]) if (q) names[q.id] = q.name;
  return { code: o.code, st: o.st, at: o.at, mm: o.mm, tot,
    sides: d.p.map((p, i) => p && { name: p.name, on: here.has(p.pid) ? 1 : 0, players: (ids[i] || []).map(id => names[id] || '?') }),
    // Power-ups and trades, in order: who, what, on which player, from which minute
    acts: d.powers.map(w => ({ s: w.owner, t: w.type, m: w.from, ...(w.type === 'swap' ? { a: names[w.out] || '?', b: names[w.in] || '?' } : { a: names[w.target] || '' }) })) };
}

// Lukas writes in one duel (code) or in every duel of a match (k). rid: one number per send, so a repeated request sends once
export async function adminSay(redis, b) {
  const t = String(b.t || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
  if (!t) return { error: 'Écris un message.' };
  if (!/^[a-f0-9]{24}$/.test(String(b.rid || ''))) return { error: 'Recharge la page et réessaie.' };
  const to = (await going(redis)).list.filter(o => o.st !== 'wait' && (b.code ? o.code === b.code : b.k && o.k === b.k)).map(o => o.code);
  if (!to.length) return { error: b.code ? 'Ce duel est terminé.' : 'Plus aucun duel en cours sur ce match.' };
  const [first] = await redis([['SET', 'adm:' + b.rid, '1', 'NX', 'EX', '3600']]);
  if (!first) return { ok: true, n: to.length, again: true };
  const at = Date.now(), msgs = to.map(code => ({ code, m: { s: -1, adm: 1, t, at, id: crypto.randomBytes(4).toString('hex') } }));
  await inParts(msgs, 100, part => redis(part.flatMap(({ code, m }) => { const k = 'duel:' + code + ':chat'; return [['RPUSH', k, JSON.stringify(m)], ['LTRIM', k, '-200', '-1'], ['EXPIRE', k, String(TTL)]]; })));
  for (let i = 0; i < msgs.length; i += 50) await Promise.all(msgs.slice(i, i + 50).map(({ code, m }) => livePush(redis, code, m)));
  return { ok: true, n: to.length };
}
