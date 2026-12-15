// Serves a real finished match (from fetch-real.mjs) minute by minute, shaped like API-Football answers:
// - status 1H / HT / 2H (/ BT / ET / P) / FT|AET|PEN, elapsed + extra (45+x, 90+x), sometimes without 'extra'
// - events appear 0-2 minutes late, substitutions sometimes listed the other way round (in/out swapped)
// - player stats are RUNNING TOTALS that arrive late and in chunks (every 2-8 min, sometimes 10-15 min),
//   can arrive after the player went off, and are sometimes corrected down by one then back up
// - at full time the clock comes back as 90′ (or 120′) after 90+x
// Everything is seeded, so a replay with the same seed always gives the same answers.

export function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const CAP = [0, 45, 90, 105, 120], START = [0, 1, 46, 91, 106];

export function buildReplay(R, seed = 1, opts = {}) {
  const r = rng(seed * 7919 + R.id);
  const noExtra = opts.noExtra ?? r() < 0.25;          // some feeds don't fill status.extra
  const swapSubs = opts.swapSubs ?? 0.15;             // share of substitutions listed in/out reversed
  // Frames = what the API shows at each poll, one per match minute (+ breaks)
  const frames = [{ status: 'NS', el: null, ex: null, period: 0 }];
  const fi = {}; // "p|el|ex" -> frame index
  const ps = Object.keys(R.periods).map(Number).sort();
  for (const p of ps) {
    if (p === 2) for (let i = 0; i < 3; i++) frames.push({ status: 'HT', el: 45, ex: null, period: 1.5 });
    if (p === 3) for (let i = 0; i < 2; i++) frames.push({ status: 'BT', el: 90, ex: null, period: 2.5 });
    const st = p <= 2 ? (p === 1 ? '1H' : '2H') : 'ET', last = R.periods[p] + 1, cap = CAP[p];
    for (let m = START[p]; m <= Math.min(cap, last); m++) { fi[p + '|' + m + '|0'] = frames.length; frames.push({ status: st, el: m, ex: 0, period: p }); }
    for (let x = 1; x <= last - cap; x++) { fi[p + '|' + cap + '|' + x] = frames.length; frames.push({ status: st, el: cap, ex: x, period: p }); }
  }
  const et = ps.includes(3), shootout = et && R.score[0] === R.score[1];
  if (shootout) frames.push({ status: 'P', el: 120, ex: null, period: 5 });
  const endSt = shootout ? 'PEN' : et ? 'AET' : 'FT';
  frames.push({ status: endSt, el: et ? 120 : 90, ex: null, period: 9, final: true });
  const FINAL = frames.length - 1;
  const frameOf = (period, el, ex) => fi[period + '|' + el + '|' + (ex || 0)] ?? (fi[period + '|' + el + '|0'] ?? FINAL - 1);
  // When each event becomes visible
  const events = R.events.map((e, i) => {
    const f0 = frameOf(e.period, e.el, e.ex);
    const sw = e.type === 'subst' && r() < swapSubs;
    return { ...e, at: Math.min(FINAL, f0 + Math.floor(r() * 3)), f0, sw, i };
  });
  // Stat actions by frame
  const acts = R.acts.map(([period, minute, second, p, key, d]) => {
    const m = minute + 1, cap = CAP[period];
    return [m > cap ? frameOf(period, cap, m - cap) : frameOf(period, Math.max(m, START[period]), 0), p, key, d];
  });
  // Each player's update frames (lagging chunks)
  const upd = {};
  for (const id of Object.keys(R.players)) {
    const u = []; let f = 1 + Math.floor(r() * 4);
    while (f < FINAL) { u.push(f); f += r() < 0.12 ? 10 + Math.floor(r() * 6) : 2 + Math.floor(r() * 7); }
    u.push(FINAL); upd[id] = u;
  }
  const corr = {}; // frame where a player's passes are corrected down by one (then back up at the next update)
  for (const id of Object.keys(R.players)) if (r() < 0.05) { const u = upd[id]; corr[id] = u[Math.floor(r() * (u.length - 1))]; }
  // Who is on the pitch, by frame (for minutes played)
  const onFrom = {}, offAt = {};
  for (const [id, p] of Object.entries(R.players)) if (p.start) onFrom[id] = 1;
  events.forEach(e => {
    if (e.type === 'subst') { offAt[e.player] = e.f0; onFrom[e.assist] = e.f0; }
    if (e.type === 'Card' && /Red|Second/.test(e.detail)) offAt[e.player] = e.f0;
  });
  return { R, frames, FINAL, events, acts, upd, corr, onFrom, offAt, noExtra, seed };
}

const team = (R, s) => s === 'h' ? R.home : R.away;
const POSN = { G: 'Goalkeeper', D: 'Defender', M: 'Midfielder', F: 'Attacker' };

export function fixtureAt(P, k, apiId, kickoff) {
  const { R, frames } = P; k = Math.max(0, Math.min(P.FINAL, k));
  const fr = frames[k];
  const evs = k === 0 ? [] : P.events.filter(e => e.at <= k);
  let gh = null, ga = null;
  if (k > 0) { gh = 0; ga = 0; evs.forEach(e => { if (e.type === 'Goal' && e.detail !== 'Missed Penalty') { const s = e.og ? (e.team === 'h' ? 'a' : 'h') : e.team; s === 'h' ? gh++ : ga++; } }); }
  const status = { long: fr.status, short: fr.status, elapsed: fr.el, extra: P.noExtra ? null : fr.ex || null };
  const fixture = { id: apiId, date: kickoff, timestamp: Math.floor(Date.parse(kickoff) / 1000), status };
  const league = { id: R.leagueId, name: R.comp, country: 'World' };
  const teams = { home: { id: R.home.id, name: R.home.name }, away: { id: R.away.id, name: R.away.name } };
  const lineups = ['h', 'a'].map(s => ({ team: team(R, s),
    startXI: Object.entries(R.players).filter(([, p]) => p.team === s && p.start).map(([id, p]) => ({ player: { id: Number(id), name: p.name, number: p.num, pos: p.pos } })),
    substitutes: Object.entries(R.players).filter(([, p]) => p.team === s && !p.start).map(([id, p]) => ({ player: { id: Number(id), name: p.name, number: p.num, pos: p.pos } })) }));
  const events = evs.map(e => {
    const sw = e.type === 'subst' && e.sw;
    const pl = id => id ? { id: Number(id), name: R.players[id] ? R.players[id].name : null } : { id: null, name: null };
    return { time: { elapsed: e.el, extra: e.ex || null }, team: team(R, e.og ? (e.team === 'h' ? 'a' : 'h') : e.team),
      player: pl(sw ? e.assist : e.player), assist: pl(sw ? e.player : e.assist), type: e.type, detail: e.detail };
  });
  // Player running totals as of their last update frame
  const players = ['h', 'a'].map(s => ({ team: team(R, s), players: [] }));
  if (k > 0) {
    const tot = {};
    const last = {};
    for (const id of Object.keys(R.players)) { const u = P.upd[id]; let l = 0; for (const f of u) { if (f <= k) l = f; else break; } last[id] = l; }
    for (const [f, p, key, d] of P.acts) { if (f > last[p]) continue; const t = tot[p] = tot[p] || {}; t[key] = (t[key] || 0) + d; }
    for (const [id, p] of Object.entries(R.players)) {
      if (!(id in P.onFrom) || P.onFrom[id] > k) continue;
      const t = tot[id] || {}, lf = last[id];
      const mins = lf ? Math.max(0, Math.min(P.offAt[id] ?? lf, lf) - P.onFrom[id] + 1) : 0;
      const ok = Math.max(0, (t.passOk || 0) - (P.corr[id] && P.corr[id] === lf && k < P.FINAL ? 1 : 0));
      players[p.team === 'h' ? 0 : 1].players.push({ player: { id: Number(id), name: p.name }, statistics: [{
        games: { minutes: mins || null, number: p.num, position: p.pos, substitute: !p.start },
        offsides: t.offsides || null, shots: { total: t.shotTot || null, on: t.shotOn || null },
        goals: { total: t.goal || null, conceded: p.pos === 'G' ? t.conceded || 0 : 0, assists: t.assist || null, saves: t.saves || null },
        passes: { total: t.passTot || null, key: t.key || null, accuracy: t.passTot ? String(ok) : null },
        tackles: { total: t.tackles || null, blocks: t.blocks || null, interceptions: t.inter || null },
        duels: { total: null, won: t.duelsWon || null }, dribbles: { attempts: t.dribAtt || null, success: t.dribOk || null, past: t.past || null },
        fouls: { drawn: t.foulsD || null, committed: t.foulsC || null }, cards: { yellow: t.yellow || 0, red: t.red || 0 },
        penalty: { won: t.penWon || null, commited: t.penCommitted || null, scored: null, missed: t.penMissed || 0, saved: t.penSaved || null } }] });
    }
  }
  return { fixture, league, teams, goals: { home: gh, away: ga }, score: {}, events, lineups: k >= 0 ? lineups : [], players };
}

export function squadOf(R, teamId) {
  const s = R.home.id === Number(teamId) ? 'h' : R.away.id === Number(teamId) ? 'a' : null; if (!s) return [];
  return [{ team: team(R, s), players: Object.entries(R.players).filter(([, p]) => p.team === s).map(([id, p]) => ({ id: Number(id), name: p.name, number: p.num, position: POSN[p.pos] })) }];
}
