// Comparison recorder: asks API-Football and Sportmonks for the same live match at the same moment, every 24 s, and
// notes when each player's totals (and goals, cards, subs) change at each of them. The live app is not involved: it
// has its own calls, its own Redis keys (rec*) and changes nothing for players.
//
// recs            hash: fixture id -> {id, smId, title, ko, done}
// rec:<id>:st     last totals and event counts per source
// rec:<id>:log    list, one line per source and moment when something changed:
//                 {t, s:'af'|'sm', m:minute, st:status, d:{player id:[key index, new total, …]}, e:{'goal|home':count}}
import '../score.js';
import { totals, TL_KEYS } from './_tl.js';
import { smFixture, findMatch, matchPlayers, smStats, putStats, sideOf } from './_sm.js';

// Sportmonks' free plan allows 180 questions an hour: one every 24 s is 150, so one match at a time.
// With a paid plan (2,000 an hour) both can go up; the relay allows 30 API-Football calls a minute, the app's included.
export const STEP = 24e3;
const BEFORE = 5 * 60e3, LONGEST = 3.5 * 3600e3, AFTER = 15 * 60e3; // stops 15 min after full time (late corrections)
const KEEP = String(60 * 86400), MAX_SAME_TIME = 1;
const STALL = 5 * 60e3;   // nothing new for longer than this = the source was stuck
const FINAL = new Set(['FT', 'AET', 'PEN']);
const RELAY = process.env.API_RELAY_URL || '';
const AF = RELAY ? RELAY.replace(/\/?$/, '/') : 'https://v3.football.api-sports.io/';

export async function afGet(path) {
  const r = await fetch(AF + path, { headers: { 'x-apisports-key': process.env.API_FOOTBALL_KEY || '' }, signal: AbortSignal.timeout(8000) });
  const b = await r.json().catch(() => ({})), e = b.errors && (Array.isArray(b.errors) ? b.errors.length : Object.keys(b.errors).length);
  if (!r.ok || e) throw new Error('API-Football ' + r.status + ' ' + JSON.stringify(b.errors || '').slice(0, 120));
  return b.response || [];
}
const afFixture = async id => { const [x] = await afGet('fixtures?id=' + id); if (!x) throw new Error('API-Football: match not found'); return x; };

// Same keys for both sources, so the two can be compared line by line
function readAf(x) {
  const p = {}, e = {}, side = t => t && t.id === x.teams.home.id ? 'home' : 'away', add = k => { e[k] = (e[k] || 0) + 1; };
  (x.players || []).forEach(t => (t.players || []).forEach(pp => { if (pp.player && pp.player.id) p[pp.player.id] = totals(pp.statistics); }));
  (x.events || []).forEach(v => { const ty = String(v.type).toLowerCase(), d = String(v.detail);
    if (ty === 'goal' && !/missed/i.test(d)) add('goal|' + side(v.team)); else if (ty === 'subst') add('sub|' + side(v.team)); else if (ty === 'card') add('card|' + side(v.team)); });
  return { p, e, m: x.fixture.status.elapsed || 0, st: x.fixture.status.short };
}
const SM_EV = { 14: 'goal', 15: 'goal', 16: 'goal', 18: 'sub', 19: 'card', 20: 'card', 21: 'card' };
function readSm(sm, x, map) {
  const y = putStats({ teams: x.teams, lineups: x.lineups, players: x.players }, smStats(sm, map)), p = {}, e = {}, home = sideOf(sm, 'home'), has = smStats(sm, map);
  y.players.forEach(t => t.players.forEach(pp => { if (has[pp.player.id]) p[pp.player.id] = totals(pp.statistics); }));
  (sm.events || []).forEach(v => { const k = SM_EV[v.type_id]; if (k && !v.rescinded) { const s = k + '|' + (home && v.participant_id === home.id ? 'home' : 'away'); e[s] = (e[s] || 0) + 1; } });
  const tick = (sm.periods || []).filter(q => q.ticking)[0];
  return { p, e, m: tick ? tick.minutes || 0 : 0, st: (sm.state && (sm.state.developer_name || sm.state.state)) || String(sm.state_id || '') };
}
// Penalties always come from API-Football (see _sm.js), so they are left out of the comparison
const SKIP = new Set(['penWon', 'penCommitted', 'penMissed', 'penSaved'].map(k => TL_KEYS.indexOf(k)));
// What changed for one source since last time. Updates prev. Null if nothing did.
export function change(prev, now, s, t) {
  const d = {}, e = {};
  for (const id in now.p) { const a = prev.p[id], r = []; now.p[id].forEach((v, k) => { if (!SKIP.has(k) && v !== (a ? a[k] : 0)) r.push(k, v); }); if (r.length) d[id] = r; prev.p[id] = now.p[id]; }
  for (const k of new Set([...Object.keys(now.e), ...Object.keys(prev.e)])) if ((now.e[k] || 0) !== (prev.e[k] || 0)) e[k] = now.e[k] || 0;
  prev.e = now.e;
  const st = prev.st !== now.st; prev.st = now.st;
  if (!st && !Object.keys(d).length && !Object.keys(e).length) return null;
  return { t, s, m: now.m, st: now.st, ...(Object.keys(d).length ? { d } : {}), ...(Object.keys(e).length ? { e } : {}) };
}

const parse = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const inWindow = (r, now) => !r.done && now >= r.ko - BEFORE && now <= r.ko + LONGEST;

async function one(redis, r, now) {
  const [raw] = await redis([['GET', 'rec:' + r.id + ':st']]);
  const S = parse(raw) || { af: { p: {}, e: {} }, sm: { p: {}, e: {} }, n: { af: 0, sm: 0 }, bad: { af: 0, sm: 0 }, ms: { af: 0, sm: 0 }, from: now };
  const clock = async (k, f) => { const a = Date.now(); try { const v = await f(); S.n[k]++; S.ms[k] += Date.now() - a; return { v, at: Date.now() }; } catch (e) { S.bad[k]++; S.err = { ...S.err, [k]: String(e && e.message || e).slice(0, 160) }; return null; } };
  const [a, b] = await Promise.all([clock('af', () => afFixture(r.id)), clock('sm', () => smFixture(r.smId))]);
  const log = [];
  if (a) {
    const c = change(S.af, readAf(a.v), 'af', a.at); if (c) log.push(c);
    S.x = { teams: a.v.teams, lineups: (a.v.lineups || []).map(t => ({ team: t.team, startXI: t.startXI, substitutes: t.substitutes })) };
    if (FINAL.has(a.v.fixture.status.short)) S.ft = S.ft || now;
  }
  const x = a ? a.v : S.x;   // API-Football didn't answer this time: its last line-ups are enough to recognise players
  if (b && x) {
    const m = matchPlayers(x, b.v); S.match = { sure: m.sure, doubt: m.doubt, missing: m.missing, starters: m.starters, found: m.found };
    const c = change(S.sm, readSm(b.v, x, m.map), 'sm', b.at); if (c) log.push(c);
  }
  S.last = now;
  const cmds = [['SET', 'rec:' + r.id + ':st', JSON.stringify(S), 'EX', KEEP]];
  if (log.length) cmds.push(['RPUSH', 'rec:' + r.id + ':log', ...log.map(l => JSON.stringify(l))], ['EXPIRE', 'rec:' + r.id + ':log', KEEP]);
  if (S.ft && now - S.ft > AFTER) cmds.push(['HSET', 'recs', r.id, JSON.stringify({ ...r, done: now })]);
  await redis(cmds);
}
// One step for every match being recorded. Safe to call by anyone and as often as they like: it works at most once every
// STEP, and only on matches chosen in admin.
export async function recStep(redis, now = Date.now()) {
  const [all] = await redis([['HVALS', 'recs']]);
  const list = (all || []).map(parse).filter(Boolean), on = list.filter(r => inWindow(r, now)).slice(0, MAX_SAME_TIME);
  const next = list.filter(r => !r.done && r.ko - BEFORE > now).map(r => r.ko - BEFORE).sort((a, b) => a - b)[0] || null;
  if (!on.length) { await arm(redis, list, now).catch(e => console.error('record: auto', e && e.message)); return { active: 0, next }; }
  const [lock] = await redis([['SET', 'rec:lock', '1', 'NX', 'PX', String(STEP - 1500)]]);
  if (lock !== 'OK') return { active: on.length, busy: true, next };
  await Promise.all(on.map(r => one(redis, r, now)));
  return { active: on.length, next };
}

// The next big matches are chosen without anybody opening the admin page (Lukas, Dec 28): once an hour at most, today and
// tomorrow, in the leagues Sportmonks' free plan has at the moment, the biggest first, PER_DAY at most.
// To stop: AUTO_UNTIL in the past. A match deleted in admin isn't chosen again.
export const AUTO_UNTIL = Date.parse('2027-02-01'), PER_DAY = 2;
const LEAGUES = new Set([39, 78]);   // Premier League, Bundesliga
const BIG = new Set([50, 42, 40, 49, 33, 47, 34, 66, 157, 165, 168, 173]); // City, Arsenal, Liverpool, Chelsea, United, Tottenham, Newcastle, Villa, Bayern, Dortmund, Leverkusen, Leipzig
const parisDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
async function arm(redis, list, now) {
  if (now > AUTO_UNTIL) return;
  const [ok] = await redis([['SET', 'rec:auto', '1', 'NX', 'EX', '3600']]); if (ok !== 'OK') return;
  for (const day of [parisDay(now), parisDay(now + 86400e3)]) {
    let n = list.filter(r => parisDay(r.ko) === day).length; if (n >= PER_DAY) continue;
    const size = x => [x.teams.home.id, x.teams.away.id].filter(id => BIG.has(id)).length;
    const L = (await afGet('fixtures?date=' + day + '&timezone=Europe/Paris')).filter(x => LEAGUES.has(x.league.id) && x.fixture.status.short === 'NS' && Date.parse(x.fixture.date) > now && size(x))
      .sort((a, b) => size(b) - size(a) || Date.parse(b.fixture.date) - Date.parse(a.fixture.date));
    for (const x of L.slice(0, 6)) {
      if (n >= PER_DAY) break;
      const id = String(x.fixture.id), [seen] = await redis([['GET', 'rec:auto:' + id]]);
      if (seen || list.some(r => r.id === id)) continue;
      const r = await recAdd(redis, id).catch(e => ({ error: String(e && e.message) }));
      if (r.rec) { n++; await redis([['SET', 'rec:auto:' + id, '1', 'EX', String(7 * 86400)]]); } else console.log('record: auto', id, r.error);
    }
  }
}

export async function recAdd(redis, id) {
  const x = await afFixture(id), ko = Date.parse(x.fixture.date);
  if (FINAL.has(x.fixture.status.short) || Date.now() > ko + LONGEST) return { error: 'Ce match est fini : utilise « Comparer les chiffres ».' };
  const [all] = await redis([['HVALS', 'recs']]);
  const same = (all || []).map(parse).filter(r => r && !r.done && String(r.id) !== String(id) && Math.abs(r.ko - ko) < LONGEST);
  if (same.length >= MAX_SAME_TIME) return { error: 'Un autre match est déjà enregistré à cette heure-là (limite de la formule gratuite).' };
  const m = await findMatch(x); if (!m) return { error: 'Match introuvable chez Sportmonks. Son championnat est-il dans ta formule ?' };
  const r = { id: String(id), smId: m.id, title: x.teams.home.name + ' – ' + x.teams.away.name, ko };
  await redis([['HSET', 'recs', r.id, JSON.stringify(r)]]);
  return { rec: r };
}
export const recDel = (redis, id) => redis([['HDEL', 'recs', String(id)], ['DEL', 'rec:' + id + ':st', 'rec:' + id + ':log', 'rec:' + id + ':sum']]);
export async function recList(redis) {
  const [all] = await redis([['HVALS', 'recs']]), now = Date.now();
  return (all || []).map(parse).filter(Boolean).sort((a, b) => b.ko - a.ko).map(r => ({ ...r, state: r.done || now > r.ko + LONGEST ? 'done' : inWindow(r, now) ? 'on' : 'wait' }));
}

// ---------- Results ----------
const C = globalThis.FLDScore({ S: { picks: [], powers: [], swaps: [] }, PL: {}, regPlayer: () => null, teamKey: () => '', ALL: () => [], multi: () => false, penWin: () => null });
const pts = row => C.statPoints(Object.fromEntries(TL_KEYS.map((k, i) => [k, SKIP.has(i) ? 0 : (row && row[i]) || 0])));
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

// The numbers themselves: same player, same stat, same total?
export function numbers(af, sm, names = {}) {
  const ids = Object.keys(af).filter(id => sm[id]), keys = [];
  TL_KEYS.forEach((k, i) => { if (SKIP.has(i)) return; let a = 0, b = 0, same = 0; ids.forEach(id => { a += af[id][i]; b += sm[id][i]; if (af[id][i] === sm[id][i]) same++; }); keys.push({ k, af: a, sm: b, same }); });
  const players = ids.map(id => ({ id, name: names[id] || id, af: pts(af[id]), sm: pts(sm[id]) })).sort((x, y) => Math.abs(y.af - y.sm) - Math.abs(x.af - x.sm));
  const gap = players.map(p => Math.abs(p.af - p.sm));
  return { n: ids.length, onlyAf: Object.keys(af).filter(id => !sm[id]).length, keys, players, avgGap: gap.length ? gap.reduce((s, v) => s + v, 0) / gap.length : null };
}
// Who is first? For every total one source shows, when did the other one reach it? Seconds, above 0 = Sportmonks first.
// Both directions count (each source's own update moments flatter that source).
export function speed(log) {
  const out = { af: {}, sm: {} }, hist = { af: {}, sm: {} }, ev = { af: {}, sm: {} };
  // Half-time and what comes after full time don't count in the waiting times
  const when = st => (log.find(l => l.s === 'af' && l.st === st) || {}).t, ht = when('HT'), h2 = when('2H'), ft = (log.find(l => l.s === 'af' && FINAL.has(l.st)) || {}).t || Infinity;
  for (const s of ['af', 'sm']) {
    const L = log.filter(l => l.s === s), times = L.filter(l => l.d && l.t <= ft).map(l => l.t);
// Waiting time of one player between two changes of his own totals
    const per = {}; L.filter(l => l.d && l.t <= ft).forEach(l => { for (const id in l.d) (per[id] = per[id] || []).push(l.t); });
    const gaps = Object.values(per).flatMap(p => p.slice(1).map((t, i) => [p[i], t])).filter(([a, b]) => !(ht && b > ht && a < (h2 || Infinity))).map(([a, b]) => b - a);
    // Waiting time between two updates of the match, whoever the player is: how long nothing at all moved on screen
    const all = times.slice(1).map((t, i) => [times[i], t]).filter(([a, b]) => !(ht && b > ht && a < (h2 || Infinity))).map(([a, b]) => b - a);
    out[s] = { updates: times.length, gapMed: median(gaps), gapMax: gaps.length ? Math.max(...gaps) : null,
      avg: all.length ? all.reduce((x, y) => x + y, 0) / all.length : null, min: all.length ? Math.min(...all) : null, max: all.length ? Math.max(...all) : null, stalls: all.filter(g => g > STALL).length };
    L.forEach(l => { for (const id in l.d || {}) for (let i = 0; i < l.d[id].length; i += 2) (hist[s][id + '|' + l.d[id][i]] = hist[s][id + '|' + l.d[id][i]] || []).push([l.t, l.d[id][i + 1]]);
      for (const k in l.e || {}) (ev[s][k] = ev[s][k] || []).push([l.t, l.e[k]]); });
  }
  // The very first line of each source holds everything it already knew when the recording began: no delay to read there
  const first = {}; log.forEach(l => { if (!first[l.s]) first[l.s] = l.t; }); const t0 = Math.max(first.af || 0, first.sm || 0);
  const reach = (h, v) => { const r = (h || []).find(x => x[1] >= v); return r ? r[0] : null; };
  const lead = (A, B, keep = () => true) => { const L = []; for (const k in A) { if (!keep(k)) continue; let top = 0; for (const [t, v] of A[k]) { if (v <= top) continue; top = v; const o = reach(B[k], v); if (o != null && t > t0 && o > t0) L.push([t, o]); } } return L; };
  const stat = [...lead(hist.af, hist.sm).map(([a, s]) => a - s), ...lead(hist.sm, hist.af).map(([s, a]) => a - s)];
  const evs = kind => lead(ev.af, ev.sm, k => k.startsWith(kind)).map(([a, s]) => a - s);
  const sum = a => ({ n: a.length, med: median(a), avg: a.length ? a.reduce((s, v) => s + v, 0) / a.length : null, smFirst: a.filter(v => v > 0).length, afFirst: a.filter(v => v < 0).length });
  return { af: out.af, sm: out.sm, stats: sum(stat), goals: sum(evs('goal')), subs: sum(evs('sub')), cards: sum(evs('card')) };
}
// Short result of every finished recording, for the list in admin. Worked out once, then kept.
export async function recSums(redis, recs) {
  const L = recs.filter(r => r.state === 'done'); if (!L.length) return {};
  const kept = await redis(L.map(r => ['GET', 'rec:' + r.id + ':sum'])), out = {};
  for (let i = 0; i < L.length; i++) {
    let v = parse(kept[i]);
    if (!v) {
      const [log] = await redis([['LRANGE', 'rec:' + L[i].id + ':log', '0', '-1']]); if (!log || !log.length) continue;
      const { af, sm, stats } = speed(log.map(parse).filter(Boolean)); v = { af, sm, stats };
      await redis([['SET', 'rec:' + L[i].id + ':sum', JSON.stringify(v), 'EX', KEEP]]);
    }
    out[L[i].id] = v;
  }
  return out;
}
export async function recReport(redis, id) {
  const [m, st, log] = await redis([['HGET', 'recs', String(id)], ['GET', 'rec:' + id + ':st'], ['LRANGE', 'rec:' + id + ':log', '0', '-1']]);
  const r = parse(m), S = parse(st); if (!r) return { error: 'Enregistrement introuvable.' };
  if (!S) return { rec: r, empty: true };
  const names = {}; ((S.x && S.x.lineups) || []).forEach(t => [...(t.startXI || []), ...(t.substitutes || [])].forEach(p => { if (p.player) names[p.player.id] = p.player.name; }));
  return { rec: r, asked: S.n, failed: S.bad, err: S.err || null, ms: { af: S.n.af ? S.ms.af / S.n.af : null, sm: S.n.sm ? S.ms.sm / S.n.sm : null }, from: S.from, last: S.last, match: S.match || null,
    speed: speed((log || []).map(parse).filter(Boolean)), numbers: numbers(S.af.p, S.sm.p, names) };
}
// Finished match: only the numbers can be compared
export async function compareNow(id) {
  const x = await afFixture(id), m = await findMatch(x); if (!m) return { error: 'Match introuvable chez Sportmonks. Son championnat est-il dans ta formule ?' };
  const sm = await smFixture(m.id), q = matchPlayers(x, sm), names = {};
  roster0(x).forEach(p => { names[p.id] = p.name; });
  // Stat types Sportmonks really sends for players of this match (to check the list in _sm.js)
  const types = {}; (sm.lineups || []).forEach(l => (l.details || []).forEach(d => { types[d.type_id] = (types[d.type_id] || 0) + 1; }));
  return { title: x.teams.home.name + ' – ' + x.teams.away.name, match: { sure: q.sure, doubt: q.doubt, missing: q.missing, starters: q.starters, found: q.found }, numbers: numbers(readAf(x).p, readSm(sm, x, q.map).p, names), types };
}
const roster0 = x => (x.players || []).flatMap(t => (t.players || []).map(pp => pp.player)).filter(Boolean);
