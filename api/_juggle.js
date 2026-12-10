// Keep-ups mini-game (jongles, Dec 10). Solo game to play while waiting for matches: tap the ball to keep it up.
// Guests can play, but only signed-in accounts win coins. Coins are checked here, never trusted from the phone.
// Keys:
//   jr:<pid>          JSON {rid, at} the run that is being played (1 h). One run at a time.
//   jb:<pid>          best number of keep-ups (no expiry)
//   lb:jug            sorted set: best keep-ups per account (world top)
//   jc:<pid>:<day>    coins already won today from keep-ups (Paris day, 2 days)
// Called through api/shop.js (actions jstart, jend, jtop) so it needs no extra server function.
import crypto from 'node:crypto';
import { addCoins } from './_coins.js';

// Steps where the game gets harder (Lukas: 25, 50, 100, 150, then every 50), and the coins each step pays once per run.
export const TIERS = n => { const t = [25, 50, 100, 150]; for (let x = 200; x <= n; x += 50) t.push(x); return t; };
export const tierCoins = t => t === 25 ? 5 : t === 50 ? 10 : t === 100 ? 20 : 25;
export const runCoins = score => TIERS(score).filter(t => t <= score).reduce((s, t) => s + tierCoins(t), 0);
export const DAY_CAP = 150;     // most coins one account can win from keep-ups per day
const MAX = 5000;               // more than this is not a real run
const MIN_GAP = 120;            // ms: nobody taps the ball twice faster than this
const SLACK = 4000;             // ms of network delay allowed between the phone and the server

const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export async function jStart(redis, id) {
  const rid = crypto.randomBytes(9).toString('base64url');
  await redis([['SET', 'jr:' + id, JSON.stringify({ rid, at: Date.now() }), 'EX', '3600']]);
  const [used] = await redis([['GET', 'jc:' + id + ':' + parisDay()]]);
  return { rid, left: Math.max(0, DAY_CAP - (Number(used) || 0)), cap: DAY_CAP };
}

// t = time of each keep-up in ms since the first one (the phone sends one number per touch)
export function checkRun(run, b, now) {
  const t = Array.isArray(b.t) ? b.t.map(Number) : null;
  const score = Math.round(Number(b.score) || 0);
  if (!run || run.rid !== b.rid || !t || score < 0 || score > MAX || t.length !== score) return null;
  for (let i = 0; i < t.length; i++) {
    if (!Number.isFinite(t[i]) || t[i] < 0) return null;
    if (i && t[i] - t[i - 1] < MIN_GAP) return null;
  }
  if (score && t[score - 1] > now - run.at + SLACK) return null;
  return score;
}

export async function jEnd(redis, id, b) {
  const [raw] = await redis([['GETDEL', 'jr:' + id]]);
  let run = null; try { run = raw ? JSON.parse(raw) : null; } catch (e) {}
  const score = checkRun(run, b, Date.now());
  if (score == null) return { error: 'This run could not be checked.' };
  const [old] = await redis([['GET', 'jb:' + id]]);
  const best = Math.max(Number(old) || 0, score), newBest = score > (Number(old) || 0);
  if (newBest) await redis([['SET', 'jb:' + id, String(score)], ['ZADD', 'lb:jug', String(score), id]]);
  const earned = runCoins(score);
  let got = 0, used = 0;
  const dk = 'jc:' + id + ':' + parisDay();
  if (earned) {
    const [u] = await redis([['INCRBY', dk, String(earned)], ['EXPIRE', dk, String(2 * 86400)]]);
    used = Number(u) || 0;
    got = Math.max(0, earned - Math.max(0, used - DAY_CAP));
    if (got) await addCoins(redis, id, got, 'keepups');
  } else {
    used = Number((await redis([['GET', dk]]))[0]) || 0;
  }
  const [bal] = await redis([['GET', 'coins:' + id]]);
  return { score, best, newBest, earned, got, left: Math.max(0, DAY_CAP - used), cap: DAY_CAP, coins: Number(bal) || 0 };
}

// Your record, your friends' records and the world top 10
export async function jTop(redis, id) {
  const [fr, used] = await redis([['SMEMBERS', 'fr:' + id], ['GET', 'jc:' + id + ':' + parisDay()]]);
  const ids = [id, ...(fr || []).slice(0, 100)];
  const [top] = await redis([['ZREVRANGE', 'lb:jug', '0', '9', 'WITHSCORES']]);
  const topIds = []; for (let i = 0; top && i < top.length; i += 2) topIds.push([top[i], Number(top[i + 1]) || 0]);
  const all = [...new Set([...ids, ...topIds.map(x => x[0])])];
  const [bests, pls] = await redis([['MGET', ...ids.map(x => 'jb:' + x)], ['MGET', ...all.map(x => 'pl:' + x)]]);
  const name = {}; all.forEach((x, i) => { try { const p = pls[i] && JSON.parse(pls[i]); if (p) name[x] = p.name || 'Player'; } catch (e) {} });
  const friends = ids.map((x, i) => ({ id: x, name: name[x] || 'Player', best: Number(bests[i]) || 0, me: x === id })).filter(f => f.me || f.best > 0).sort((a, b) => b.best - a.best);
  const world = topIds.map(([x, s]) => ({ id: x, name: name[x] || 'Player', best: s, me: x === id }));
  return { best: Number(bests[0]) || 0, friends, world, left: Math.max(0, DAY_CAP - (Number(used) || 0)), cap: DAY_CAP };
}
