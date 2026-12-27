// Keep-ups mini-game (jongles, Dec 10). Solo game to play while waiting for matches: tap the ball to keep it up.
// Guests can play, but only signed-in accounts win coins. Coins are checked here, never trusted from the phone.
// Keys:
//   jr:<pid>          JSON {rid, at} the run that is being played (1 h). One run at a time.
//   jp:<pid>          best score (points, no expiry). Since Dec 16 the score is points with combos and stars, so
//   lb:jp             sorted set: best score per account (world top). The old keep-up counts (jb:, lb:jug) are no longer used.
//   jd:<pid>:<day>    set: the coin steps already paid today (Paris day, 2 days)
//   jq:<pid>:<day>    points of all today's runs, for the small coins (Paris day, 2 days)
//   jad:<pid>         JSON {n} coins the last run paid, which one rewarded ad can pay again (10 min)
//   ja:<pid>:<day>    coins paid by keep-ups ads today (anti-bot ceiling)
// Called through api/shop.js (actions jstart, jend, jtop) so it needs no extra server function.
import crypto from 'node:crypto';
import { addCoins } from './_coins.js';
import { addXp, jugXp, XP, missionTick } from './_season.js';

// Dec 16 rework (Lukas: too slow, too long to get a high score). Score = points, not keep-ups:
// each keep-up gives its combo (x1..x5: a touch in the middle of the ball adds 1, anywhere else goes back to x1),
// and a star caught by the ball adds 5 to the keep-up that sent it. Steps come sooner.
export const TIERS = n => { const t = [10, 25, 50, 100, 150]; for (let x = 200; x <= n; x += 50) t.push(x); return t; };
// Dec 22 (Lukas: no daily limit feeling, but duels must stay the main source of coins). Each of these steps pays in full the
// first time it is reached each day; all points also pay small coins, as many runs as you want.
// Dec 27 (balance): 1 coin per 15 points for the first SMALL_FULL coins of the day, then 1 per 60. It never stops paying, but an hour of
// keep-ups is worth about one duel; before, it paid more than two, and an hour a day opened a Gold pack every day or two.
export const STEPS = { 10: 2, 25: 5, 50: 10, 100: 20, 150: 25 };
export const stepsOf = score => Object.keys(STEPS).map(Number).filter(t => t <= score);
export const PER = 15, PER_AFTER = 60, SMALL_FULL = 40;
const SMALL_CAP = 2000;         // nobody plays that long in a day: past this it's a bot
// Small coins for all the points of a day
export const smallTotal = pts => Math.min(SMALL_CAP, pts <= SMALL_FULL * PER ? Math.floor(pts / PER) : SMALL_FULL + Math.floor((pts - SMALL_FULL * PER) / PER_AFTER));
const AD_CAP = 2000;            // same idea for the ad that pays a run again
const MAX = 5000;               // more keep-ups than this is not a real run
const MAX_COMBO = 5;
const STAR = 5;                 // points for a star
const STAR_GAP = 2000;          // ms: the phone shows a new star at most every 2.5 s
const MIN_GAP = 120;            // ms: nobody taps the ball twice faster than this
const SLACK = 4000;             // ms of network delay allowed between the phone and the server

const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());

export async function jStart(redis, id) {
  const rid = crypto.randomBytes(9).toString('base64url');
  await redis([['SET', 'jr:' + id, JSON.stringify({ rid, at: Date.now() }), 'EX', '3600']]);
  return { rid };
}

// t = time of each keep-up in ms since the first one, p = points of each keep-up (combo, + 5 if it caught a star).
// The combo can only grow by 1 per keep-up and stars can't come faster than the phone shows them.
export function checkRun(run, b, now) {
  const t = Array.isArray(b.t) ? b.t.map(Number) : null;
  const p = Array.isArray(b.p) ? b.p.map(Number) : null;
  const score = Math.round(Number(b.score) || 0);
  if (!run || run.rid !== b.rid || !t || !p || t.length !== p.length || t.length > MAX) return null;
  let sum = 0, prev = 0, stars = 0;
  for (let i = 0; i < t.length; i++) {
    if (!Number.isFinite(t[i]) || t[i] < 0) return null;
    if (i && t[i] - t[i - 1] < MIN_GAP) return null;
    if (!Number.isInteger(p[i]) || p[i] < 1 || p[i] > MAX_COMBO + STAR) return null;
    const star = p[i] > MAX_COMBO, m = star ? p[i] - STAR : p[i];
    if (m > prev + 1) return null;
    prev = m; stars += star ? 1 : 0; sum += p[i];
  }
  if (sum !== score) return null;
  if (t.length && t[t.length - 1] > now - run.at + SLACK) return null;
  if (stars > 1 + Math.floor((t.length ? t[t.length - 1] : 0) / STAR_GAP)) return null;
  return score;
}

export async function jEnd(redis, id, b) {
  const [raw] = await redis([['GETDEL', 'jr:' + id]]);
  let run = null; try { run = raw ? JSON.parse(raw) : null; } catch (e) {}
  const score = checkRun(run, b, Date.now());
  if (score == null) return { error: 'This run could not be checked.' };
  const [old] = await redis([['GET', 'jp:' + id]]);
  const best = Math.max(Number(old) || 0, score), newBest = score > (Number(old) || 0);
  if (newBest) await redis([['SET', 'jp:' + id, String(score)], ['ZADD', 'lb:jp', String(score), id]]);
  let got = 0, small = 0;
  const day = parisDay(), dk = 'jd:' + id + ':' + day, tk = 'jq:' + id + ':' + day;
  const reached = stepsOf(score);
  if (reached.length) {
    // SADD answers 1 only the first time today, so a step can't be paid twice
    const added = await redis([...reached.map(t => ['SADD', dk, String(t)]), ['EXPIRE', dk, String(2 * 86400)]]);
    got = reached.reduce((s, t, i) => s + (Number(added[i]) ? STEPS[t] : 0), 0);
  }
  const [done] = await redis([['SMEMBERS', dk]]);
  if (score) {
    const [u] = await redis([['INCRBY', tk, String(score)], ['EXPIRE', tk, String(2 * 86400)]]);
    small = smallTotal(Number(u) || 0) - smallTotal((Number(u) || 0) - score);
  }
  if (got + small) {
    await addCoins(redis, id, got + small, 'keepups');
    await redis([['SET', 'jad:' + id, JSON.stringify({ n: got + small }), 'EX', '600']]);
  }
  // Dec 20: a little XP for the steps reached (at most XP.jugDay a day), and the weekly "25 keep-ups" mission
  let xp = 0;
  const jx = jugXp(score);
  if (jx) {
    const xk = 'jx:' + id + ':' + day, [u] = await redis([['INCRBY', xk, String(jx)], ['EXPIRE', xk, String(2 * 86400)]]);
    xp = Math.max(0, jx - Math.max(0, (Number(u) || 0) - XP.jugDay));
  }
  xp += await missionTick(redis, id, 'jug', score, true).catch(() => 0);
  if (xp) await addXp(redis, id, xp).catch(() => null);
  const [bal] = await redis([['GET', 'coins:' + id]]);
  return { xp, score, best, newBest, got: got + small, steps: got, small, done: (done || []).map(Number), coins: Number(bal) || 0 };
}

// Rewarded ad after a run: the coins that run paid, once more. Only the last run, once, within 10 minutes.
export async function jAd(redis, id) {
  const [raw] = await redis([['GETDEL', 'jad:' + id]]);
  let n = 0; try { n = Math.round(Number(JSON.parse(raw).n) || 0); } catch (e) {}
  if (!n) return { error: 'No coins to double.', done: true };
  const ak = 'ja:' + id + ':' + parisDay();
  const [u] = await redis([['INCRBY', ak, String(n)], ['EXPIRE', ak, String(2 * 86400)]]);
  const got = Math.max(0, n - Math.max(0, (Number(u) || 0) - AD_CAP));
  if (!got) return { error: 'Daily coin limit reached. Come back tomorrow.', done: true };
  const coins = await addCoins(redis, id, got, 'keepups-ad');
  return { ok: true, n: got, coins };
}

// Your record, your friends' records and the world top 10
export async function jTop(redis, id) {
  const [fr, done] = await redis([['SMEMBERS', 'fr:' + id], ['SMEMBERS', 'jd:' + id + ':' + parisDay()]]);
  const ids = [id, ...(fr || []).slice(0, 100)];
  const [top] = await redis([['ZREVRANGE', 'lb:jp', '0', '9', 'WITHSCORES']]);
  const topIds = []; for (let i = 0; top && i < top.length; i += 2) topIds.push([top[i], Number(top[i + 1]) || 0]);
  const all = [...new Set([...ids, ...topIds.map(x => x[0])])];
  const [bests, pls] = await redis([['MGET', ...ids.map(x => 'jp:' + x)], ['MGET', ...all.map(x => 'pl:' + x)]]);
  const name = {}; all.forEach((x, i) => { try { const p = pls[i] && JSON.parse(pls[i]); if (p) name[x] = p.name || 'Player'; } catch (e) {} });
  const friends = ids.map((x, i) => ({ id: x, name: name[x] || 'Player', best: Number(bests[i]) || 0, me: x === id })).filter(f => f.me || f.best > 0).sort((a, b) => b.best - a.best);
  const world = topIds.map(([x, s]) => ({ id: x, name: name[x] || 'Player', best: s, me: x === id }));
  return { best: Number(bests[0]) || 0, friends, world, done: (done || []).map(Number) };
}
