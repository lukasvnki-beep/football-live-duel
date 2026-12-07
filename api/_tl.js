// Stat timeline (Lukas, Dec 7): API-Football sends player stats (passes, tackles, saves…) as running totals that
// arrive late and in chunks ("+43 passes" at 84′). The server keeps, for each live match, the minute at which each
// player's totals changed. Every phone gets this same list with the match data, so all phones spread a chunk over the
// same minutes (since that player's previous change), and power-ups, the Final 10′ ×2 and the shootout ×2 apply
// to the share that falls inside their minutes.
//
// Stored in Redis as tl:<fixture id> = {last:{player id:[totals]}, log:{player id:[[el, ex, key index, delta, …], …]}}
// Key order below must match TL_KEYS in index.html.

export const TL_KEYS = ['passes', 'passFail', 'keyPasses', 'shotsOn', 'shotsOff', 'dribbles', 'dribbleFail', 'tackles', 'interceptions',
  'blocks', 'duelsWon', 'dribbledPast', 'foulsDrawn', 'fouls', 'offsides', 'saves', 'conceded', 'penWon', 'penCommitted', 'penMissed', 'penSaved'];

const LIVE = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT', 'SUSP']);
const FINAL = new Set(['FT', 'AET', 'PEN']);
const n = v => { const x = parseInt(v, 10); return isNaN(x) ? 0 : x; };

// Same reading of API-Football stats as statsOf() in index.html (only the keys that give stat points)
function totals(raw) {
  const s = (raw && raw[0]) || {};
  const tot = n(s.passes && s.passes.total); let acc = n(s.passes && s.passes.accuracy);
  if (typeof (s.passes && s.passes.accuracy) === 'string' && String(s.passes.accuracy).includes('%')) acc = Math.round(tot * acc / 100);
  const o = {
    passes: Math.min(acc, tot || acc), passFail: Math.max(0, tot - acc), keyPasses: n(s.passes && s.passes.key),
    shotsOn: n(s.shots && s.shots.on), shotsOff: Math.max(0, n(s.shots && s.shots.total) - n(s.shots && s.shots.on)),
    dribbles: n(s.dribbles && s.dribbles.success), dribbleFail: Math.max(0, n(s.dribbles && s.dribbles.attempts) - n(s.dribbles && s.dribbles.success)),
    tackles: n(s.tackles && s.tackles.total), interceptions: n(s.tackles && s.tackles.interceptions), blocks: n(s.tackles && s.tackles.blocks),
    duelsWon: n(s.duels && s.duels.won), dribbledPast: n(s.dribbles && s.dribbles.past), foulsDrawn: n(s.fouls && s.fouls.drawn),
    fouls: n(s.fouls && s.fouls.committed), offsides: n(s.offsides), saves: n(s.goals && s.goals.saves),
    conceded: /^G/i.test(String((s.games && s.games.position) || '')) ? n(s.goals && s.goals.conceded) : 0,
    penWon: n(s.penalty && s.penalty.won), penCommitted: n(s.penalty && (s.penalty.commited ?? s.penalty.committed)),
    penMissed: n(s.penalty && s.penalty.missed), penSaved: n(s.penalty && s.penalty.saved),
  };
  return TL_KEYS.map(k => o[k]);
}

// Adds the changes in fixture x to the timeline. Returns true if something new was added.
export function tlUpdate(tl, x) {
  const st = x && x.fixture && x.fixture.status;
  if (!st || !(LIVE.has(st.short) || FINAL.has(st.short))) return false;
  let el = n(st.elapsed), ex = n(st.extra);
  if (!el) return false;
  // Preview matches replay every hour with the same id: start again when the clock goes back to the 1st half
  if (st.short === '1H' && tl.m && el + 20 < tl.m) { delete tl.last; delete tl.log; }
  tl.m = Math.max(tl.m || 0, el);
  tl.last = tl.last || {}; tl.log = tl.log || {};
  let ch = false;
  (x.players || []).forEach(t => (t.players || []).forEach(pp => {
    const id = pp.player && pp.player.id; if (!id) return;
    const cur = totals(pp.statistics), prev = tl.last[id], row = [];
    cur.forEach((v, k) => { const d = v - (prev ? prev[k] : 0); if (d) row.push(k, d); });
    if (!row.length) return;
    const log = tl.log[id] = tl.log[id] || [];
    // Never go back in time (full time often comes back as 90′ after 90+5′)
    const last = log[log.length - 1]; let e1 = el, x1 = ex;
    if (last && (e1 < last[0] || (e1 === last[0] && x1 < last[1]))) { e1 = last[0]; x1 = last[1]; }
    log.push([e1, x1, ...row]); tl.last[id] = cur; ch = true;
  }));
  return ch;
}
