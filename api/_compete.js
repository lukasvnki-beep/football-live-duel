// Competition features shared by api/compete.js, api/duel.js and the push timer (api/push.js).
//
// Keys:
//   h2h:<pid>              hash "<other pid>:w|d|l" -> count  (head-to-head record against each opponent, online 1v1)
//   fxlb:<apiId>           sorted set pid -> best duel score on that match (online 1v1), 8 days. Feeds the duel of the day board.
//   lb:elo:cc:<CC>         sorted set pid -> Elo, players of one country (ISO code)
//   lb:elo:ci:<CC>:<city>  sorted set pid -> Elo, players of one city
//   dotd:<YYYY-MM-DD>      the duel of the day (Paris date): {apiId, fx, teams, at}, 8 days
//   dotd:paid:<day>        prizes of that day already given
//   tour:<code>            weekend tournament (JSON, see newTour), 10 days
//   tour:<code>:pl         hash pid -> {name, elo, at}: players who joined (max 8)
//   tours:open             sorted set code -> first round kickoff: public tournaments still open to join
//   tours:act              set of tournaments not finished (the timer moves them on)
//   tmy:<pid>              set of tournament codes this account is in, 10 days
//
// Prizes stay inside the app: coins (cosmetics only), gems and trophies on the profile. No paid entry,
// nothing with real-world value (French gambling law, App Store rules).
import crypto from 'node:crypto';
import { notify } from './_push.js';
import { addCoins, addGems } from './_coins.js';

export const BIG5 = [39, 140, 135, 78, 61];
export const DOMESTIC_CUPS = new Set([45, 48, 528, 143, 556, 137, 547, 81, 529, 66, 526]);
export const EURO_CUPS = new Set([2, 3, 848, 531]);
export const bigLeague = id => BIG5.includes(id) || DOMESTIC_CUPS.has(id) || EURO_CUPS.has(id);
export const parisDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t));
export const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
export const okCode = c => /^[a-z0-9]{8}$/.test(String(c || ''));
export const newCode = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (const x of crypto.randomBytes(8)) s += a[x % a.length]; return s; };
const hashTok = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const DAY = 86400e3;
const TTL8 = String(8 * 86400), TTL10 = String(10 * 86400), DUEL_TTL = String(3 * 86400);
export const citySlug = c => clean(c, 30).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const locKeys = p => {
  const cc = p && /^[A-Z]{2}$/.test(p.country || '') ? p.country : '';
  const ci = cc && p.city ? citySlug(p.city) : '';
  return [cc && 'lb:elo:cc:' + cc, ci && 'lb:elo:ci:' + cc + ':' + ci].filter(Boolean);
};

// ---------- after every online 1v1 duel between two accounts (called from api/duel.js 'final') ----------
export async function afterDuel(redis, meta, pids, tot, profs, board = tot) {
  const cmds = [];
  const r0 = tot[0] > tot[1] ? 'w' : tot[0] < tot[1] ? 'l' : 'd', r1 = r0 === 'w' ? 'l' : r0 === 'l' ? 'w' : 'd';
  if (pids[0] && pids[1] && pids[0] !== pids[1]) cmds.push(['HINCRBY', 'h2h:' + pids[0], pids[1] + ':' + r0, '1'], ['HINCRBY', 'h2h:' + pids[1], pids[0] + ':' + r1, '1']);
  const fx = meta && meta.fx && Number(meta.fx.apiId);
  if (fx && DOTD) {
    pids.forEach((p, i) => { if (p) cmds.push(['ZADD', 'fxlb:' + fx, 'GT', String(board[i]), p]); });
    cmds.push(['EXPIRE', 'fxlb:' + fx, TTL8]);
  }
  (profs || []).forEach((pr, i) => { if (pr && pids[i] && pr.elo) for (const k of locKeys(pr)) cmds.push(['ZADD', k, String(pr.elo), pids[i]]); });
  if (cmds.length) await redis(cmds);
  if (meta && meta.tour && okCode(meta.tour.code)) await advanceTour(redis, meta.tour.code).catch(() => {});
}

// ---------- prizes ----------
// trophy: {k, t, at} shown on the profile.
export async function givePrize(redis, pid, { coins = 0, gems = 0, trophy = null }, why) {
  const [v] = await redis([['GET', 'pl:' + pid]]);
  if (!v) return;
  const p = JSON.parse(v);
  if (trophy) p.trophies = [{ ...trophy, at: Date.now() }, ...(p.trophies || [])].slice(0, 50);
  await redis([['SET', 'pl:' + pid, JSON.stringify(p)]]);
  if (coins) await addCoins(redis, pid, coins, why);
  if (gems) await addGems(redis, pid, gems, why);
}

// ---------- duel of the day ----------
// Off since Dec 22 (Lukas: too few players for now). Off = no match picked, no board, no prizes, no Saturday coins x2.
// To bring it back, set this to true and DOTD in index.html too.
export const DOTD = false;
export const DOTD_PRIZES = [{ coins: 100, gems: 30, place: 1 }, { coins: 60, gems: 20, place: 2 }, { coins: 30, gems: 10, place: 3 }];
export async function getDotd(redis, day) {
  if (!DOTD) return null;
  const [v] = await redis([['GET', 'dotd:' + day]]);
  return v ? JSON.parse(v) : null;
}
// The first phone that loads today's matches proposes the biggest one (same rule on every phone); the first proposal wins.
export async function proposeDotd(redis, day, c) {
  if (!DOTD) return null;
  const fx = c && c.fx || {};
  const apiId = Number(fx.apiId), lg = Number(fx.leagueId), ko = Date.parse(String(fx.kickoff || ''));
  if (!/^\d{1,9}$/.test(String(fx.apiId || '')) || !bigLeague(lg) || !ko || parisDay(ko) !== day) return null;
  const teams = {};
  for (const [k, t] of Object.entries(c.teams || {}).slice(0, 2)) teams[clean(k, 12)] = { name: clean(t && t.name, 60), short: clean(t && t.short, 4), color: clean(t && t.color, 30) };
  const v = { apiId, day, at: Date.now(), teams, fx: { apiId, id: 'r' + apiId, kind: 'real', home: clean(fx.home, 12), away: clean(fx.away, 12), comp: clean(fx.comp, 80), leagueId: lg, kickoff: new Date(ko).toISOString(),
    homeTeam: { id: Number(fx.homeTeam && fx.homeTeam.id) || 0, name: clean(fx.homeTeam && fx.homeTeam.name, 60) }, awayTeam: { id: Number(fx.awayTeam && fx.awayTeam.id) || 0, name: clean(fx.awayTeam && fx.awayTeam.name, 60) } } };
  await redis([['SET', 'dotd:' + day, JSON.stringify(v), 'EX', TTL8, 'NX']]);
  return getDotd(redis, day);
}
export async function dotdBoard(redis, d, me) {
  const k = 'fxlb:' + d.apiId;
  const [flat, n, myRank, myPts] = await redis([['ZREVRANGE', k, '0', '19', 'WITHSCORES'], ['ZCARD', k], ['ZREVRANK', k, me || '-'], ['ZSCORE', k, me || '-']]);
  const ids = [], pts = [];
  for (let i = 0; i + 1 < (flat || []).length; i += 2) { ids.push(flat[i]); pts.push(Number(flat[i + 1])); }
  let names = [];
  if (ids.length) { const [vals] = await redis([['MGET', ...ids.map(i => 'pl:' + i)]]); names = vals.map(v => { try { return JSON.parse(v).name || 'Player'; } catch (e) { return 'Player'; } }); }
  const [paid] = await redis([['GET', 'dotd:paid:' + d.day]]);
  return { top: ids.map((id, i) => ({ id, name: names[i], pts: pts[i] })), count: Number(n) || 0, me: me && myRank != null ? { rank: myRank + 1, pts: Number(myPts) } : null, paid: !!paid, prizes: DOTD_PRIZES };
}
// Prizes once the match is long over (4 h after kickoff): top 3 get coins and gems (Dec 21: gems replace the old week of premium).
export async function payDotd(redis, day) {
  const d = await getDotd(redis, day);
  if (!d || Date.now() < Date.parse(d.fx.kickoff) + 4 * 3600e3) return false;
  const [first] = await redis([['SET', 'dotd:paid:' + day, '1', 'EX', TTL8, 'NX']]);
  if (!first) return false;
  const [top] = await redis([['ZREVRANGE', 'fxlb:' + d.apiId, '0', '2']]);
  const title = (d.teams[d.fx.home] || {}).name + ' – ' + (d.teams[d.fx.away] || {}).name;
  for (const [i, pid] of (top || []).entries()) {
    await givePrize(redis, pid, { coins: DOTD_PRIZES[i].coins, gems: DOTD_PRIZES[i].gems, trophy: { k: 'dotd', place: i + 1, t: title, day } }, 'Duel of the day #' + (i + 1));
    await notify(redis, [pid], 'dotdwin', { a: String(i + 1), b: title, c: String(DOTD_PRIZES[i].coins), d: String(DOTD_PRIZES[i].gems) }, { h: '#home' }).catch(() => {});
  }
  return true;
}

// ---------- weekend tournaments: 8 players, knockout (quarter-finals, semi-finals, final) ----------
export const ROUND_NAMES = ['Quarter-final', 'Semi-final', 'Final'];
export const TOUR_PRIZES = { champ: 150, final: 50 };
const OPEN_BEFORE = 45 * 60e3;          // a round's duels are made when its match opens (45 min before kickoff)
const OVER_AFTER = 165 * 60e3;          // 2 h 45 after kickoff a match is over (extra time and penalties included)
// Seeds by Elo: 1 v 8, 4 v 5, 2 v 7, 3 v 6 (bracket position of seed 1, 2, 3 … 8), so 1 and 2 can only meet in the final
const SEED_POS = [0, 4, 6, 2, 3, 7, 5, 1];
const koOf = (t, r) => Date.parse(t.rounds[r].fx.kickoff);

export async function loadTour(redis, code) {
  const [v, pl] = await redis([['GET', 'tour:' + code], ['HGETALL', 'tour:' + code + ':pl']]);
  if (!v) return null;
  const t = JSON.parse(v), players = {};
  for (let i = 0; i + 1 < (pl || []).length; i += 2) { try { players[pl[i]] = JSON.parse(pl[i + 1]); } catch (e) {} }
  return { t, players };
}
const saveTour = (redis, t) => redis([['SET', 'tour:' + t.code, JSON.stringify(t), 'KEEPTTL']]);

// Who plays in round r: the seeded bracket for round 0, then the winners of the round before
const entrants = (t, r) => r === 0 ? t.bracket : t.win[r - 1];

async function makeDuel(redis, t, r, i, a, b, players) {
  const R = t.rounds[r], fx = R.fx, code = newCode(), k = 'duel:' + code, now = Date.now();
  const meta = { code, created: now, teams: R.teams, max: 2, tour: { code: t.code, r, name: t.name }, fx: { ...fx, status: 'NS', elapsed: null, goals: { home: null, away: null } } };
  const seat = pid => JSON.stringify({ name: clean((players[pid] || {}).name, 14) || 'Player', tok: hashTok(crypto.randomBytes(18).toString('hex')), pid });
  await redis([
    ['SET', k + ':meta', JSON.stringify(meta), 'EX', DUEL_TTL],
    ['SET', k + ':p0', seat(a), 'EX', DUEL_TTL],
    ['SET', k + ':p1', seat(b), 'EX', DUEL_TTL],
    ['SET', k + ':coin', JSON.stringify({ first: crypto.randomInt(2), at: now }), 'EX', DUEL_TTL],
    ...[a, b].flatMap(p => [['SADD', 'my:' + p, code], ['EXPIRE', 'my:' + p, DUEL_TTL]]),
    ['ZADD', 'pq:ko', String(Date.parse(fx.kickoff)), code],
  ]);
  const title = (R.teams[fx.home] || {}).name + ' – ' + (R.teams[fx.away] || {}).name;
  await Promise.all([[a, b], [b, a]].map(([x, y]) => notify(redis, [x], 'tourready', { a: ROUND_NAMES[r], b: (players[y] || {}).name || '', c: title }, { h: '#duel-' + code }).catch(() => {})));
  return code;
}

// Winner of one pair. Returns the pid, or undefined while the duel is still being played.
async function pairWinner(redis, t, r, i, players) {
  const e = entrants(t, r), a = e[2 * i], b = e[2 * i + 1];
  if (!a && !b) return null;
  if (!a || !b) return a || b;                       // bye
  const code = t.duels[r][i];
  const elo = p => (players[p] || {}).elo || 1000;
  const better = elo(a) >= elo(b) ? a : b;
  if (!code) return Date.now() > koOf(t, r) + OVER_AFTER ? better : undefined;
  const [fin, p0, p1] = await redis([['MGET', 'duel:' + code + ':final', 'duel:' + code + ':p0', 'duel:' + code + ':p1']]).then(x => x[0]);
  if (fin) { const tot = JSON.parse(fin).tot || [0, 0]; return tot[0] > tot[1] ? a : tot[1] > tot[0] ? b : better; }
  if (Date.now() < koOf(t, r) + OVER_AFTER) return undefined;
  // Nobody's phone recorded the result: the one who picked players goes through; otherwise the higher Elo.
  const rd = [p0, p1].map(x => { try { return !!JSON.parse(x).ready; } catch (e) { return false; } });
  return rd[0] && !rd[1] ? a : rd[1] && !rd[0] ? b : better;
}

// Move a tournament on: close entries and seed it, make each round's duels when the match opens, settle results, give prizes.
// Safe to call often and from several places at once (short lock).
export async function advanceTour(redis, code) {
  const [lk] = await redis([['SET', 'tour:' + code + ':lk', '1', 'EX', '15', 'NX']]);
  if (!lk) return null;
  try {
    const L = await loadTour(redis, code);
    if (!L) { await redis([['SREM', 'tours:act', code], ['ZREM', 'tours:open', code]]); return null; }
    const { t, players } = L, now = Date.now();
    if (t.status === 'done' || t.status === 'off') return L;
    let changed = false;
    if (t.status === 'open') {
      if (now < koOf(t, 0) - OPEN_BEFORE) return L;
      const ids = Object.keys(players).sort((x, y) => (players[y].elo || 1000) - (players[x].elo || 1000) || players[x].at - players[y].at);
      await redis([['ZREM', 'tours:open', code]]);
      if (ids.length < 2) { t.status = 'off'; await saveTour(redis, t); await redis([['SREM', 'tours:act', code]]); return { t, players }; }
      t.bracket = Array(8).fill(null);
      ids.slice(0, 8).forEach((id, s) => { t.bracket[SEED_POS[s]] = id; });
      t.status = 'run'; t.r = 0; t.duels = [[null, null, null, null], [null, null], [null]]; t.win = [[null, null, null, null], [null, null], [null]];
      changed = true;
    }
    for (let guard = 0; guard < 4 && t.status === 'run'; guard++) {
      const r = t.r, e = entrants(t, r), pairs = e.length / 2;
      // Make this round's duels once its match opens
      if (now >= koOf(t, r) - OPEN_BEFORE) {
        for (let i = 0; i < pairs; i++) if (e[2 * i] && e[2 * i + 1] && !t.duels[r][i]) { t.duels[r][i] = await makeDuel(redis, t, r, i, e[2 * i], e[2 * i + 1], players); changed = true; }
      }
      let all = true;
      for (let i = 0; i < pairs; i++) {
        if (t.win[r][i] !== null) continue;
        const w = await pairWinner(redis, t, r, i, players);
        if (w === undefined) { all = false; continue; }
        if (w !== null) { t.win[r][i] = w; changed = true; }   // null: an empty pair (two byes), nobody goes through
      }
      if (!all) break;
      if (r === 2 || t.win[r].filter(Boolean).length <= 1) {
        // Final played, or only one player left standing: we have a champion
        const champ = t.win[r].find(Boolean);
        t.status = 'done'; t.champ = champ || null; t.doneAt = now; changed = true;
        const fe = r === 2 ? entrants(t, 2) : [];
        const runner = fe.find(p => p && p !== champ);
        await saveTour(redis, t);
        await redis([['SREM', 'tours:act', code]]);
        if (champ) {
          await givePrize(redis, champ, { coins: TOUR_PRIZES.champ, trophy: { k: 'tour', place: 1, t: t.name } }, 'Tournament winner');
          await notify(redis, [champ], 'tourwin', { a: t.name, c: String(TOUR_PRIZES.champ) }, { h: '#tour-' + code }).catch(() => {});
        }
        if (runner) await givePrize(redis, runner, { coins: TOUR_PRIZES.final, trophy: { k: 'tour', place: 2, t: t.name } }, 'Tournament finalist');
        return { t, players };
      }
      t.r = r + 1; changed = true;
    }
    if (changed) await saveTour(redis, t);
    return { t, players };
  } finally {
    await redis([['DEL', 'tour:' + code + ':lk']]).catch(() => {});
  }
}

// Called by the push timer every minute, and lazily when people open the screens
export async function competeTick(redis) {
  const [codes] = await redis([['SMEMBERS', 'tours:act']]);
  for (const c of (codes || []).slice(0, 40)) await advanceTour(redis, c).catch(() => {});
  await payDotd(redis, parisDay(Date.now() - DAY)).catch(() => {});
  await payDotd(redis, parisDay()).catch(() => {});
}
