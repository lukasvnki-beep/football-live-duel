// Sportmonks, a second source for live player stats (Lukas, Dec 22: API-Football player stats came only every 6 to
// 13 minutes in Inter - Lazio). Used by the comparison recorder (api/_rec.js) and, once SM_DUELS is true, by duels.
//
// Only the player stats that give stat points come from Sportmonks. The match, its clock, line-ups, goals, cards, subs
// and penalties stay API-Football's, with its ids: every duel, pick and saved timeline uses those ids. So a Sportmonks
// player is first matched with his API-Football self (same team, shirt number and name), then his totals are written in
// the API-Football format and the rest of the app doesn't see the difference.
//
// SPORTMONKS_KEY lives only in Vercel. Never send it to phones.

// OFF until the comparison is done and Lukas says yes. When true, admin.html can choose the source of a match.
export const SM_DUELS = false;

const BASE = () => (process.env.SPORTMONKS_URL || 'https://api.sportmonks.com/v3/football/').replace(/\/?$/, '/'); // SPORTMONKS_URL: tests only
export const smKey = () => (process.env.SPORTMONKS_KEY || '').trim();

export async function smGet(path, q = {}) {
  if (!smKey()) throw new Error('SPORTMONKS_KEY is missing');
  const r = await fetch(BASE() + path + '?' + new URLSearchParams(q), { headers: { Authorization: smKey(), Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Sportmonks ' + r.status + (b.message ? ': ' + String(b.message).slice(0, 120) : ''));
  return b;
}
export async function smFixture(smId) {
  const b = await smGet('fixtures/' + smId, { include: 'state;periods;participants;events;lineups.details' });
  if (!b.data || !b.data.id) throw new Error('Sportmonks: match not found (is its league in the plan?)');
  return b.data;
}

// ---------- Same match on both sides ----------
const LETTERS = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i' };
export const words = s => String(s || '').toLowerCase().replace(/[øłđðþßæœı]/g, c => LETTERS[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .split(/[^a-z0-9]+/).filter(w => w.length > 1);
const CLUB = new Set(['fc', 'cf', 'ac', 'as', 'sc', 'afc', 'ss', 'ssc', 'us', 'rc', 'cd', 'ud', 'sv', 'vfb', 'vfl', 'tsg', 'club', 'de', 'the', 'calcio']);
const teamScore = (a, b) => { const x = words(a).filter(w => !CLUB.has(w)), y = new Set(words(b).filter(w => !CLUB.has(w))); return x.length ? x.filter(w => y.has(w)).length / x.length : 0; };
export const sideOf = (sm, loc) => (sm.participants || []).find(p => p.meta && p.meta.location === loc) || null;
export const smStart = sm => sm.starting_at_timestamp ? sm.starting_at_timestamp * 1000 : Date.parse(String(sm.starting_at || '').replace(' ', 'T') + 'Z');

// list = Sportmonks matches of that day. Same kickoff (within 15 min) and the closest team names. Null if unsure.
export function pickMatch(af, list) {
  const ko = Date.parse(af.fixture.date);
  const c = list.filter(m => Math.abs(smStart(m) - ko) <= 15 * 60e3).map(m => {
    const h = sideOf(m, 'home'), a = sideOf(m, 'away');
    return { m, s: h && a ? teamScore(af.teams.home.name, h.name) + teamScore(af.teams.away.name, a.name) : 0 };
  }).sort((a, b) => b.s - a.s);
  return c.length && c[0].s >= 1 && !(c[1] && c[1].s === c[0].s) ? c[0].m : null;
}
export async function findMatch(af) {
  const day = new Date(af.fixture.date).toISOString().slice(0, 10), all = [];
  for (let page = 1; page <= 6; page++) {
    const b = await smGet('fixtures/date/' + day, { include: 'participants', per_page: '50', page: String(page) });
    all.push(...(b.data || []));
    if (!b.pagination || !b.pagination.has_more) break;
  }
  return pickMatch(af, all);
}

// Shirt colours in a match's metadata, if there are any: [[home shirt, number], [away shirt, number]] or null. The format is not documented,
// so only an answer that clearly says which colour is whose is used: {home, away}, or one entry per team.
export function colorsIn(sm) {
  const hex = v => [...JSON.stringify(v == null ? '' : v).matchAll(/"#?([0-9a-f]{6})"/gi)].map(h => '#' + h[1].toLowerCase()); // in quotes: an id is not a colour
  const ids = ['home', 'away'].map(l => (sideOf(sm, l) || {}).id);
  for (const t of (sm.metadata || []).filter(t => /colou?r|kit|shirt|jersey/i.test(JSON.stringify([t.type, t.value])))) {
    const v = t.value || {}, list = Array.isArray(v) ? v : Object.values(v);
    const k = ['home', 'away'].map((l, i) => hex(v[l] || v[ids[i]] || list.find(o => o && typeof o === 'object' && ids[i] && (o.participant_id === ids[i] || o.team_id === ids[i] || o.location === l))));
    if (k[0][0] && k[1][0]) return k.map(h => [h[0], h[1] || null]);
  }
  return null;
}

// ---------- Same player on both sides ----------
const startIds = x => new Set((x.lineups || []).flatMap(t => (t.startXI || []).map(p => p.player && p.player.id)).filter(Boolean));
// Everybody API-Football lists for each team: line-ups, bench, and players with stats
export function roster(x) {
  const start = startIds(x);
  return ['home', 'away'].map(loc => {
    const tid = x.teams[loc].id, by = {};
    (x.lineups || []).filter(t => t.team && t.team.id === tid).forEach(t => [...(t.startXI || []), ...(t.substitutes || [])].forEach(({ player: p }) => {
      if (p && p.id) by[p.id] = { id: p.id, name: p.name, num: p.number, pos: p.pos, start: start.has(p.id) };
    }));
    (x.players || []).filter(t => t.team && t.team.id === tid).forEach(t => (t.players || []).forEach(pp => {
      const id = pp.player && pp.player.id, g = (pp.statistics && pp.statistics[0] && pp.statistics[0].games) || {}; if (!id) return;
      const o = by[id] = by[id] || { id, name: pp.player.name, num: g.number, pos: g.position, start: start.has(id) };
      if (o.num == null) o.num = g.number; if (!o.pos) o.pos = g.position;
    }));
    return { team: x.teams[loc], loc, players: Object.values(by) };
  });
}
// map: Sportmonks player id -> API-Football player id. sure = number and name (or a name only he has) agree;
// doubt = only the shirt number agrees; starters / found = how many API-Football starters have a match.
export function matchPlayers(x, sm) {
  const map = {}, doubt = [], missing = []; let sure = 0, starters = 0, found = 0;
  roster(x).forEach(({ loc, players }) => {
    const tm = sideOf(sm, loc), left = (sm.lineups || []).filter(l => tm && l.team_id === tm.id && l.player_id), todo = new Set(players);
    const take = (p, l, ok) => { map[l.player_id] = p.id; left.splice(left.indexOf(l), 1); todo.delete(p); if (ok) sure++; else doubt.push([p.name, l.player_name]); if (p.start) found++; };
    const share = (p, l) => { const w = new Set(words(l.player_name)); return words(p.name).filter(z => w.has(z)).length; };
    const num = (p, l) => p.num != null && l.jersey_number != null && Number(p.num) === Number(l.jersey_number);
    starters += players.filter(p => p.start).length;
    players.forEach(p => { const l = left.find(l => num(p, l) && share(p, l)); if (l) take(p, l, true); });
    [...todo].forEach(p => { const c = left.filter(l => share(p, l)), mine = [...todo].filter(q => c.length === 1 && share(q, c[0])); if (c.length === 1 && mine.length === 1) take(p, c[0], true); });
    [...todo].forEach(p => { const l = left.find(l => num(p, l)); if (l) take(p, l, false); });
    todo.forEach(p => { if (p.start || (x.players || []).some(t => (t.players || []).some(pp => pp.player && pp.player.id === p.id))) missing.push(p.name); });
  });
  return { map, sure, doubt, missing, starters, found };
}
// Good enough for a duel: both line-ups complete, every starter found, nearly all of them for sure
export const matchOk = m => m.starters >= 22 && m.found === m.starters && m.doubt.length <= 4;

// ---------- Translation ----------
// Ids of the player stats: docs.sportmonks.com > Definitions > Types > Statistics > Player statistics
const T = { offsides: 51, fouls: 56, saves: 57, shots: 42, shotsBlocked: 58, tackles: 78, passes: 80, shotsOn: 86, conceded: 88, foulsDrawn: 96, blocks: 97, interceptions: 100,
  duelsWon: 106, dribbleTry: 108, dribbles: 109, dribbledPast: 110, passesOk: 116, keyPasses: 117, minutes: 119, gkConceded: 1535 };
export function smValues(entry) {
  const v = {}; (entry.details || []).forEach(d => { const n = Number(d.data && typeof d.data === 'object' ? d.data.value : d.data); if (Number.isFinite(n)) v[d.type_id] = n; });
  const o = {}; for (const k in T) if (v[T[k]] != null) o[k] = v[T[k]];
  if (o.gkConceded != null) o.conceded = o.gkConceded;
  delete o.gkConceded;
  // Sportmonks counts a shot blocked by a defender as a shot, API-Football doesn't (Man City - Hull, Dec 19: 22 off target against 10, 12 of them blocked)
  if (o.shots != null) o.shots = Math.max(0, o.shots - (o.shotsBlocked || 0));
  delete o.shotsBlocked;
  return o;
}
// Totals in the API-Football format. old = the player's API-Football stats: goals, assists, cards, penalties stay his.
export function asApiFootball(v, old, pos) {
  const s = old || {}, n = k => v[k] || 0;
  return { ...s, games: { ...s.games, position: (s.games && s.games.position) || pos || null },
    offsides: n('offsides'),
    shots: { total: Math.max(n('shots'), n('shotsOn')), on: n('shotsOn') },
    goals: { ...s.goals, saves: n('saves'), conceded: n('conceded') },
    passes: { ...s.passes, total: Math.max(n('passes'), n('passesOk')), accuracy: String(n('passesOk')), key: n('keyPasses') },
    tackles: { total: n('tackles'), blocks: n('blocks'), interceptions: n('interceptions') },
    duels: { ...s.duels, won: n('duelsWon') },
    dribbles: { attempts: Math.max(n('dribbleTry'), n('dribbles')), success: n('dribbles'), past: n('dribbledPast') },
    fouls: { drawn: n('foulsDrawn'), committed: n('fouls') } };
}
// {API-Football player id: values} for everybody Sportmonks has stats for
export function smStats(sm, map) {
  const out = {};
  (sm.lineups || []).forEach(l => { const id = map[l.player_id]; if (id && (l.details || []).length) out[id] = smValues(l); });
  return out;
}
// x (API-Football match) with everybody's stat totals replaced. vals = smStats(). Changes x.
export function putStats(x, vals) {
  const old = {}; (x.players || []).forEach(t => (t.players || []).forEach(pp => { if (pp.player) old[pp.player.id] = pp; }));
  x.players = roster(x).map(({ team, players }) => ({ team, players: players.filter(p => old[p.id] || vals[p.id]).map(p => {
    const pp = old[p.id], s = pp && pp.statistics && pp.statistics[0];
    return { ...(pp || {}), player: (pp && pp.player) || { id: p.id, name: p.name }, statistics: [asApiFootball(vals[p.id] || {}, s || { games: { number: p.num } }, p.pos)] };
  }) }));
  return x;
}

// ---------- Source of a duel's match ----------
// src:<fixture>  = {smId} chosen in admin before kickoff (missing = API-Football)
// srcl:<fixture> = 'sm' or 'af', written once at the first live answer and never changed: totals of the two sources differ
//                  a little, so switching during a match would give or take points for nothing
// smv:<fixture>  = last Sportmonks stats, used when Sportmonks doesn't answer
const TTL = String(5 * 86400), LIVE = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT', 'SUSP', 'FT', 'AET', 'PEN']);
export async function applySource(redis, id, x) {
  if (!x || !LIVE.has(x.fixture.status.short)) return x;
  const [src, lock0, kept] = await redis([['GET', 'src:' + id], ['GET', 'srcl:' + id], ['GET', 'smv:' + id]]);
  if (!src || lock0 === 'af') return x;
  let vals = null;
  try {
    const sm = await smFixture(JSON.parse(src).smId), m = matchPlayers(x, sm);
    if (lock0 === 'sm' || matchOk(m)) vals = smStats(sm, m.map);
    else console.error('sm-match', id, JSON.stringify({ found: m.found, starters: m.starters, doubt: m.doubt, missing: m.missing }));
  } catch (e) { console.error('sm', id, e && e.message); }
  let lock = lock0;
  if (!lock) {
    // Not decided yet: Sportmonks as soon as it works, API-Football if it still doesn't after 5 minutes.
    // Until then nobody has stats, so nothing can go backwards when the choice is made.
    const st = x.fixture.status, want = vals && Object.keys(vals).length ? 'sm' : (st.elapsed || 0) > 5 || st.short !== '1H' ? 'af' : null;
    if (want) { const r = await redis([['SET', 'srcl:' + id, want, 'NX', 'EX', TTL], ['GET', 'srcl:' + id]]); lock = r[1]; }
  }
  if (lock === 'af') return x;
  // Somebody missing in this answer keeps his last totals (they must not fall back to 0)
  const got = !!vals; vals = { ...(kept ? JSON.parse(kept) : {}), ...vals };
  if (got && Object.keys(vals).length) await redis([['SET', 'smv:' + id, JSON.stringify(vals), 'EX', TTL]]);
  return putStats(x, vals);
}
export async function chooseSource(redis, id, af, src) {
  if (!SM_DUELS) return { error: 'Sportmonks is not switched on for duels yet.' };
  const [lock] = await redis([['GET', 'srcl:' + id]]);
  if (lock || af.fixture.status.short !== 'NS' || Date.now() >= Date.parse(af.fixture.date)) return { error: 'The match has started: its source can\'t change any more.' };
  if (src !== 'sm') { await redis([['DEL', 'src:' + id]]); return { src: 'af' }; }
  const m = await findMatch(af);
  if (!m) return { error: 'Match not found at Sportmonks.' };
  await redis([['SET', 'src:' + id, JSON.stringify({ smId: m.id, at: Date.now() }), 'EX', String(20 * 86400)]]);
  return { src: 'sm', smId: m.id };
}
