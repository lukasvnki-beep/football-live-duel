// Season pass and referrals (Dec 5).
// Season pass: one season per calendar month (Paris time). XP comes from playing; every TIER_XP XP opens a tier.
// Each tier has a free reward and a premium reward (premium track = isPremium). Rewards are coins and cosmetics only,
// never points, power-ups or any advantage in a duel. A cosmetic you already own is paid in coins (its shop price).
// Keys:
//   sp:<pid>:<YYYY-MM>     hash: xp, and c:f<n> / c:p<n> once a reward is taken (70 days)
//   sx:cpu:<pid>:<day>     vs-computer duels that gave XP today (2 days)
// Referrals: a friend opens your link (#ref-<pid>), creates an account, plays a first online duel: 500 coins each.
//   refby:<pid>   who invited this account (set once, when the account is created)
//   refs:<pid>    accounts this player invited
//   refpaid:<pid> '1' once this invited account's reward was paid
//   refn:<pid>    rewards paid to this inviter (max REF_MAX)
import { addCoins, addGems, item, openPack, rollPack, FREE_PACK } from './_coins.js';
import crypto from 'node:crypto';
import { isPremium } from './_plan.js';
import { notify } from './_push.js';

// Dec 20 (Lukas): an average player should finish the pass in about 10 online duels (was ~25), so tiers cost 60 XP
// (20 tiers = 1,200 XP: 10 duels ~ 850 XP + first wins of the day + weekly missions).
export const TIER_XP = 60;
// firstWin: the first online win of each Paris day gives a bonus. jug: keep-ups steps give a little XP (capped per day).
export const XP = { finish: 60, win: 40, draw: 20, daily: 20, cpu: 25, cpuMax: 2, firstWin: 50, jugDay: 60 };
// Keep-ups XP per step reached in one run (10, 25, 50, 100, then 150 and every 50 after)
export const jugXp = score => [10, 25, 50, 100].filter(t => t <= score).reduce((a, t) => a + (t === 10 ? 5 : t === 25 ? 10 : t === 50 ? 15 : 20), 0) + (score >= 150 ? 25 * (1 + Math.floor((score - 150) / 50)) : 0);
export const REF_N = 500, REF_MAX = 50;

// Tier n (1..20): [free reward, premium reward]. A number = coins, a string = a cosmetic id from the shop catalog,
// 'gem:N' = N gems (Dec 7: a few gems each season, so everyone can try the gem shop without paying).
export const TIERS = [
  [50, 100], ['headband', 'popcorn'], [75, 150], ['hoops', 'camo'], ['gem:10', 'shades'],
  ['shush', 200], [100, 'robot'], ['platinum', 'neon'], [150, 250], ['silver', 'fire'],
  ['gem:15', 'clown'], ['cool', 300], [200, 'chain'], ['sash', 'lava'], ['gem:20', 'goat'],
  ['playmaker', 400], [250, 'lightning'], ['spiky', 'galaxy'], [300, 'gem:50'], ['goldfr', 'crown'],
];
// The premium track of the current season can also be unlocked with gems (Dec 7), for this season only (hash field gp)
export const PASS_GEMS = 300;
export const gemsOf = r => typeof r === 'string' && r.startsWith('gem:') ? Number(r.slice(4)) || 0 : 0;

const parisMonth = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).format(new Date(t)).slice(0, 7);
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const seasonKey = (pid, m) => 'sp:' + pid + ':' + (m || parisMonth());

// ---------- Weekly missions (Dec 20) ----------
// Same 4 missions every week (Paris week, from Monday). Each pays its XP once, as soon as it is done.
// Key ms:<pid>:<monday> hash: play / win / cpu (counts), jug (best run this week), d:<id> once paid (9 days).
export const MISSIONS = [
  { id: 'play', n: 3, xp: 60 },  // play 3 online duels
  { id: 'win', n: 2, xp: 80 },   // win 2 online duels
  { id: 'cpu', n: 2, xp: 40 },   // finish 2 duels against the computer on real matches
  { id: 'jug', n: 25, xp: 40 },  // 25 keep-ups in one run
];
function weekStart(day) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
const missionKey = pid => 'ms:' + pid + ':' + weekStart(parisDay());
// Count progress on one mission. max = keep the best value (keep-ups) instead of adding.
// Returns the XP this mission pays now (0 if not done yet or already paid). The caller adds it with addXp.
export async function missionTick(redis, pid, id, v = 1, max = false) {
  const m = MISSIONS.find(x => x.id === id);
  if (!pid || !m) return 0;
  const k = missionKey(pid);
  let cur;
  if (max) {
    const [old] = await redis([['HGET', k, id]]);
    cur = Math.max(Number(old) || 0, Number(v) || 0);
    if (cur > (Number(old) || 0)) await redis([['HSET', k, id, String(cur)], ['EXPIRE', k, String(9 * 86400)]]);
  } else {
    [cur] = await redis([['HINCRBY', k, id, String(v)], ['EXPIRE', k, String(9 * 86400)]]);
  }
  if ((Number(cur) || 0) < m.n) return 0;
  const [first] = await redis([['HSETNX', k, 'd:' + id, '1']]);
  return first ? m.xp : 0;
}
export async function missionsState(redis, pid) {
  const [h] = await redis([['HGETALL', missionKey(pid)]]);
  const v = {};
  if (Array.isArray(h)) for (let i = 0; i < h.length; i += 2) v[h[i]] = h[i + 1]; else Object.assign(v, h || {});
  const mon = weekStart(parisDay()), ends = Date.parse(mon + 'T00:00:00Z') + 7 * 86400e3 - 3600e3;
  return { ends, list: MISSIONS.map(m => ({ id: m.id, n: m.n, xp: m.xp, have: Math.min(m.n, Number(v[m.id]) || 0), done: !!v['d:' + m.id] })) };
}
// First online win of the Paris day: true once per day
export async function firstWinToday(redis, pid) {
  const [ok] = await redis([['SET', 'fw:' + pid + ':' + parisDay(), '1', 'NX', 'EX', String(2 * 86400)]]);
  return !!ok;
}
// When the current season ends (start of next month, Paris time, close enough in UTC+1/+2)
function seasonEnd() {
  const [y, m] = parisMonth().split('-').map(Number);
  return Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1) - 3600e3;
}

// Player level (Dec 16, Lukas): the same XP also goes into a lifetime total xp:<pid> that never goes down.
// Level L -> L+1 costs 100 + 25*(L-1) XP (level 2 after 1-2 duels, level 10 after about 20, level 50 after about 400).
// Each level up: +50 coins; every 5th level +10 gems; every 10th level a free common item (like the free daily pack).
export const LVL = { base: 100, step: 25, coins: 50, gems5: 10 };
export function levelOf(xp) {
  xp = Math.max(0, Number(xp) || 0);
  let L = 1, need = LVL.base, at = 0;
  while (xp >= at + need) { at += need; L++; need = LVL.base + LVL.step * (L - 1); }
  return { lvl: L, at, need, into: xp - at };
}
export async function addXp(redis, pid, n) {
  if (!pid || !n) return null;
  const k = seasonKey(pid);
  const [, , tot] = await redis([['HINCRBY', k, 'xp', String(Math.round(n))], ['EXPIRE', k, String(70 * 86400)], ['INCRBY', 'xp:' + pid, String(Math.round(n))]]);
  const xp = Number(tot) || 0, a = levelOf(xp - Math.round(n)).lvl, b = levelOf(xp).lvl;
  const gift = { coins: 0, gems: 0, items: [] };
  for (let L = a + 1; L <= b; L++) {
    gift.coins += LVL.coins;
    if (L % 5 === 0) gift.gems += LVL.gems5;
    if (L % 10 === 0) { const r = await openPack(redis, pid, FREE_PACK, rollPack(FREE_PACK, m => crypto.randomInt(m))).catch(() => null); if (r) gift.items.push(...r.got); }
  }
  if (gift.coins) await addCoins(redis, pid, gift.coins, 'level:' + b);
  if (gift.gems) await addGems(redis, pid, gift.gems, 'level:' + b);
  return { add: Math.round(n), xp, lvl0: a, lvl: b, gift: b > a ? gift : null, ...levelOf(xp) };
}
// A real-match duel against the computer: a little XP, twice a day at most.
// Coins (Dec 18, Lukas): half the points you scored (online duels pay all of them), on the same 2 duels a day,
// once per match, at most CPU_COIN_MAX. The duel runs on the phone, so the caps keep a faked score cheap.
export const CPU_COIN_MAX = 150;
export async function cpuXp(redis, pid, pts, fx) {
  const f = String(fx || '').replace(/\D/g, '').slice(0, 12);
  if (f) { const [ok] = await redis([['SET', 'cpuf:' + pid + ':' + f, '1', 'NX', 'EX', String(3 * 86400)]]); if (!ok) return { xp: false, coins: 0 }; }
  const k = 'sx:cpu:' + pid + ':' + parisDay();
  const [n] = await redis([['INCR', k], ['EXPIRE', k, String(2 * 86400)]]);
  if (n > XP.cpuMax) return { xp: false, coins: 0 };
  const ms = await missionTick(redis, pid, 'cpu').catch(() => 0);
  await addXp(redis, pid, XP.cpu + ms);
  const coins = f ? Math.min(CPU_COIN_MAX, Math.max(0, Math.round((Number(pts) || 0) * 0.5))) : 0;
  if (coins) await addCoins(redis, pid, coins, 'cpu:' + f);
  return { xp: true, coins };
}

export async function passState(redis, pid, me) {
  const [h] = await redis([['HGETALL', seasonKey(pid)]]);
  const m = {};
  if (Array.isArray(h)) for (let i = 0; i < h.length; i += 2) m[h[i]] = h[i + 1]; else Object.assign(m, h || {});
  const xp = Number(m.xp) || 0;
  const gp = !!m.gp;
  const missions = await missionsState(redis, pid).catch(() => null);
  return { missions, season: parisMonth(), ends: seasonEnd(), xp, tierXp: TIER_XP, tier: Math.min(TIERS.length, Math.floor(xp / TIER_XP)), premium: isPremium(me) || gp, gp, passGems: PASS_GEMS, xpRules: XP,
    tiers: TIERS.map((t, i) => ({ n: i + 1, f: t[0], p: t[1], cf: !!m['c:f' + (i + 1)], cp: !!m['c:p' + (i + 1)] })) };
}

// Give one reward: coins, or the cosmetic (or its price in coins if already owned)
async function give(redis, pid, r, why) {
  if (typeof r === 'number') { await addCoins(redis, pid, r, why); return { coins: r }; }
  if (gemsOf(r)) { await addGems(redis, pid, gemsOf(r), why); return { gems: gemsOf(r) }; }
  const it = item(r);
  if (!it) return null;
  const [added] = await redis([['SADD', 'own:' + pid, it.id]]);
  if (added) return { item: it.id };
  const c = it.price > 0 ? it.price : it.val || 100;
  await addCoins(redis, pid, c, why);
  return { coins: c, dup: it.id };
}
// Unlock this season's premium track with gems. Returns 'ok', 'has' (already premium) or 'short' (not enough gems).
export async function passWithGems(redis, pid, me, spendGems) {
  const k = seasonKey(pid);
  if (isPremium(me)) return 'has';
  const [first] = await redis([['HSETNX', k, 'gp', '1'], ['EXPIRE', k, String(70 * 86400)]]);
  if (!first) return 'has';
  const r = await spendGems(redis, pid, PASS_GEMS, 'pass:' + parisMonth());
  if (r < 0) { await redis([['HDEL', k, 'gp']]); return 'short'; }
  return 'ok';
}
// Take every reward that is open and not taken yet (premium track only with premium). Returns what was given.
export async function claimAll(redis, pid, me) {
  const st = await passState(redis, pid, me), k = seasonKey(pid), got = [];
  for (const t of st.tiers) {
    if (t.n > st.tier) break;
    for (const [tr, r, done] of [['f', t.f, t.cf], ['p', t.p, t.cp]]) {
      if (done || (tr === 'p' && !st.premium)) continue;
      const [first] = await redis([['HSETNX', k, 'c:' + tr + t.n, '1']]);
      if (!first) continue;
      const g = await give(redis, pid, r, 'Season pass');
      if (g) got.push(g);
    }
  }
  return got;
}

// ---------- Referrals ----------
// Called when a sign-in creates a new account. ref = the inviter's profile id from the link.
export async function bindRef(redis, id, ref) {
  if (!ref || ref === id || !/^[a-z0-9]{8}$/.test(ref)) return null;
  const [v] = await redis([['GET', 'pl:' + ref]]);
  const p = v ? JSON.parse(v) : null;
  if (!p || !(p.email || p.google || p.apple)) return null;
  const [ok] = await redis([['SET', 'refby:' + id, ref, 'NX']]);
  if (!ok) return null;
  // Invited by a friend: they become friends straight away
  await redis([['SADD', 'refs:' + ref, id], ['SADD', 'fr:' + ref, id], ['SADD', 'fr:' + id, ref]]);
  return p.name || '';
}
// After a finished online duel: pay the referral once, when an invited account plays its first one
export async function payRef(redis, pid, name) {
  const [ref] = await redis([['GET', 'refby:' + pid]]);
  if (!ref) return;
  const [first] = await redis([['SET', 'refpaid:' + pid, '1', 'NX']]);
  if (!first) return;
  await addCoins(redis, pid, REF_N, 'Invite friends');
  const [n] = await redis([['INCR', 'refn:' + ref]]);
  if (n > REF_MAX) return;
  await addCoins(redis, ref, REF_N, 'Invite friends');
  await notify(redis, [ref], 'refok', { a: name || '', b: REF_N }, { h: '#home' }).catch(() => {});
}
export async function refState(redis, pid) {
  const [by, list, paid] = await redis([['GET', 'refby:' + pid], ['SMEMBERS', 'refs:' + pid], ['GET', 'refn:' + pid]]);
  return { n: REF_N, max: REF_MAX, invited: (list || []).length, paid: Math.min(Number(paid) || 0, REF_MAX), by: !!by };
}
export const seasonKeysToDelete = pid => [missionKey(pid), seasonKey(pid), seasonKey(pid, parisMonth(Date.now() - 32 * 86400e3)), 'refby:' + pid, 'refs:' + pid, 'refpaid:' + pid, 'refn:' + pid];
