// The official score of an online duel, worked out by the server (Dec 22, Lukas: stop cheating on duel scores).
// Phones only show points. Nothing a phone says about points counts: the score comes from the match data kept by the
// server, the picks, the trades, the power-ups and the half-time shootout, with the same code as the app (score.js).
//
// fxn:<fixture id> = what the server last saw of a live match (clock, events, line-ups, goals and cards per player),
// written at every fresh answer of API-Football (api/football.js). It also tells what minute it is, so a power-up or a
// trade can't be dated back to before a goal.
import '../score.js';
import { frozenFixture } from './_final.js';

const { FLDScore } = globalThis;
const LIVE = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT', 'SUSP']);
const n = v => { const x = parseInt(v, 10); return isNaN(x) ? 0 : x; };
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }; // same as in index.html

// Preview versions replay two fake matches in a loop with the same id: there, the kickoff time is part of the key
export const matchKey = (id, kickoff) => id + (process.env.VERCEL_ENV === 'preview' ? ':' + Date.parse(kickoff) : '');

// The short copy kept while a match is live. x = API-Football fixture by id
export function nowOf(x) {
  const c = {};
  (x.players || []).forEach(t => (t.players || []).forEach(pp => {
    const s = (pp.statistics && pp.statistics[0]) || {}, id = pp.player && pp.player.id;
    const v = [n(s.goals && s.goals.total), n(s.goals && s.goals.assists), n(s.cards && s.cards.yellow), n(s.cards && s.cards.red)];
    if (id && v.some(Boolean)) c[id] = v;
  }));
  const who = p => p ? { id: p.id, name: p.name } : p, team = t => ({ id: t && t.id, name: t && t.name });
  const st = x.fixture.status;
  return { at: Date.now(), c, lg: (x.league && x.league.id) || 0, goals: x.goals, teams: x.teams ? [x.teams.home, x.teams.away].map(t => t && t.name) : null, fixture: { id: x.fixture.id, date: x.fixture.date, status: { short: st.short, elapsed: st.elapsed, extra: st.extra } },
    events: (x.events || []).map(e => ({ time: e.time, type: e.type, detail: e.detail, team: team(e.team), player: who(e.player), assist: who(e.assist), ...(e.comments ? { comments: e.comments } : {}) })),
    lineups: (x.lineups || []).map(t => ({ team: team(t.team), startXI: (t.startXI || []).map(p => ({ player: who(p.player) })) })) };
}
// The live match as the server knows it: the short copy + the stat timeline, or null
export async function liveMatch(redis, key) {
  const [[v, t], over] = await redis([['MGET', 'fxn:' + key, 'tl:' + key], ['EXISTS', 'fxf:' + key]]);
  if (over) return finalMatch(redis, key); // the match has ended: its full-time data
  if (!v) return null;
  const x = JSON.parse(v), tl = t ? JSON.parse(t) : {};
  x.tl = tl.log || {}; x.last = tl.last || {};
  return x;
}
// Match minute right now, counted like the app's nowMin(). Between two answers the clock goes on by itself.
export function minuteNow(x) {
  const st = x && x.fixture && x.fixture.status; if (!st || !LIVE.has(st.short)) return null;
  let el = st.elapsed || 0; if (el >= 90) el += Number(st.extra) || 0;
  const add = Math.max(0, Math.floor((Date.now() - x.at) / 60e3));
  if (st.short === 'HT') return add > 16 ? 45 + add - 15 : 45;
  if (st.short === '1H') return Math.max(el, Math.min(45, el + add));
  if (st.short === '2H') return Math.max(el, Math.min(90, el + add));
  return el;
}

// The calculation for one duel. d = duel as loaded by api/duel.js; x = match; raw = players' totals if x has no player stats
function engine(d, x, pen) {
  const PL = {}, teamKey = t => 't' + (t && t.id), sides = d.p.map((_, i) => i);
  const regPlayer = (p, team) => {
    if (!p || (!p.id && !p.name)) return null;
    const id = p.id ? 'p' + p.id : 'n' + hash(team + '|' + p.name);
    if (!PL[id]) PL[id] = { id, team };
    return id;
  };
  const S = { picks: d.p.map(p => p.picks || []), eng: null,
    powers: d.powers.filter(p => p.type !== 'swap' && FLDScore.POWER[p.type]),
    // A trade that is still waiting when the match ends has started (the phones do the same)
    swaps: d.powers.filter(p => p.type === 'swap').map(w => ({ ...w, pend: false })) };
  const C = FLDScore({ S, PL, regPlayer, teamKey, ALL: () => sides, multi: () => sides.length > 2, penWin: () => pen });
  const m = C.readMatch(x); C.pitchState(x);
  return { S, PL, C, m };
}
function rawOf(x, C) { // totals of the short live copy, by player
  const raw = {};
  for (const id of new Set([...Object.keys(x.last), ...Object.keys(x.c)])) {
    const o = raw['p' + id] = {}, c = x.c[id] || [0, 0, 0, 0], l = x.last[id] || [];
    C.TL_KEYS.forEach((k, i) => { o[k] = l[i] || 0; });
    [o.goals, o.assists, o.yellow, o.red] = c;
  }
  return raw;
}
function totals(d, x, pen, live) {
  const { S, PL, C, m } = engine(d, x, pen), kick = d.start || null, raw = live ? rawOf(x, C) : m.raw;
  const { evs, st, maxMin } = C.sinceKick(m.evs, raw, kick, x);
  // Players known from the draft or a trade, even if this match answer doesn't list them
  for (const id of [...S.picks.flat(), ...S.swaps.map(w => w.in)]) if (!PL[id]) PL[id] = { id };
  const all = [...evs, ...C.tlFeed(x, kick)].sort((a, b) => a.ord - b.ord);
  const E = S.eng = { kind: 'real', replay: false, final: !live, events: evs, stats: st, maxMin, kick, tlX: x, shown: () => all, memo: {} };
  const t = { pp: C.playerPts(E) }, a = C.powerAdjust();
  return S.picks.map((_, i) => C.sideScore(i, t, a).total);
}
// Final score from the kept full-time data
export const finalScore = (d, x, pen) => totals(d, x, pen, false);
// Score at this moment of the match (when a player gives up)
export const liveScore = (d, x, pen) => totals(d, x, pen, true);

// Who holds what right now: [[ids of side 0], [ids of side 1]]
export function holders(d, x) {
  const { S, C, m } = engine(d, x, null);
  S.swaps = S.swaps.filter((w, i) => !d.powers.filter(p => p.type === 'swap')[i].pend);
  const kick = d.start || null, { evs } = C.sinceKick(m.evs, {}, kick); S.eng = { kind: 'real', shown: () => evs };
  return S.picks.map((_, i) => { const last = {}; C.segsOf(i).forEach(g => { last[g.k] = g.id; }); return Object.values(last); });
}

// The duel's start: only what happens after it counts. x = the live match (or the full-time data), or null before kickoff.
export function startOf(d, x) {
  const st = x && x.fixture.status, on = st && (LIVE.has(st.short) || ['FT', 'AET', 'PEN'].includes(st.short));
  if (!on) return { el: 0, keys: [], base: {}, at: Date.now() };
  const { S, C, m } = engine(d, x, null), raw = x.last ? rawOf(x, C) : m.raw, base = {};
  S.picks.flat().forEach(id => { if (raw[id]) base[id] = raw[id]; });
  // Late duel (Dec 27): the exact minute matters, added time included. At half-time the whole 1st half is behind us.
  if (d.meta && d.meta.late) {
    // One minute more while the ball is in play: the TV is ahead of the data, so nobody can pick the player who has just scored.
    const mn = minuteNow(x) || 0, ht = st.short === 'HT' && mn <= 45, added = st.short === '1H' && mn >= 45;
    const el = !LIVE.has(st.short) ? 200 : ht || added ? 45 : mn + 1;
    return { late: 1, el, ex: ht ? 99 : added ? (st.elapsed >= 45 ? Number(st.extra) || 0 : 0) + 1 + Math.floor((Date.now() - x.at) / 60e3) : 0, keys: m.evs.map(C.evKey), base, at: Date.now() };
  }
  return { el: st.elapsed || 0, keys: m.evs.map(C.evKey), base, at: Date.now() };
}

// Full-time data of a match, read once per server and shared by all the duels on it: at the end of a big match,
// thousands of duels finish in the same minute
const kept = new Map();
export async function finalMatch(redis, key) {
  const c = kept.get(key); if (c) return c;
  const p = frozenFixture(redis, key).then(x => { if (!x) kept.delete(key); return x; }, e => { kept.delete(key); throw e; });
  kept.set(key, p); if (kept.size > 40) kept.delete(kept.keys().next().value);
  return p;
}
