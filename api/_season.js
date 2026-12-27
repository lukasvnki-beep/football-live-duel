// Season pass and referrals (Dec 5).
// Season pass: one season per calendar month (Paris time). XP comes from playing; every TIER_XP XP opens a tier.
// Each tier has a free reward and a premium reward (premium track = hash field gp, opened with gems or an FLD- code). Rewards are coins and cosmetics only,
// never points, power-ups or any advantage in a duel. A cosmetic you already own is paid back: coins on the free row, gems on the premium row (PASS_DUP).
// Keys:
// Dec 21 (Lukas): the old Premium plan is gone, the season pass premium is the only premium. An account that still had
// old premium (promo code, prize, demo account) gets the premium pass of the season instead: see passState.
//   sp:<pid>:<YYYY-MM>     hash: xp, and c:f<n> / c:p<n> once a reward is taken (70 days)
//   sx:cpu:<pid>:<day>     vs-computer duels that gave coins today (2 days)
// Referrals: a friend opens your link (#ref-<pid>), creates an account, plays a first online duel: 500 coins each.
//   refby:<pid>   who invited this account (set once, when the account is created)
//   refs:<pid>    accounts this player invited
//   refpaid:<pid> '1' once this invited account's reward was paid
//   refn:<pid>    rewards paid to this inviter (max REF_MAX)
import { addCoins, addGems, item, openPack, rollPack, FREE_PACK } from './_coins.js';
import crypto from 'node:crypto';
import { isPremium } from './_plan.js';
import { notify } from './_push.js';
import { track, played } from './_kpi.js';

// Dec 20 (Lukas): an average player should finish the pass in about 10 online duels (was ~25), so tiers cost 60 XP
// (20 tiers = 1,200 XP: 10 duels ~ 850 XP + first wins of the day + weekly missions).
export const TIER_XP = 60;
// firstWin: the first online win of each Paris day gives a bonus. jug: keep-ups steps give a little XP (capped per day).
export const XP = { finish: 60, win: 40, draw: 20, daily: 20, cpuMax: 2, firstWin: 50, jugDay: 60 };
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
// From January 2027 every season has its own looks: [free row, premium row], in the order of the tiers (Dec 27, balance).
// Before, all seasons gave the same items, and what you already owned was paid at its old shop price: from the 2nd month the free row was
// worth about 3,300 coins and the premium row about 12,000, and there was nothing new to want.
// The rarities are those of TIERS. Never change a season that has started. After the last one written here, they start again from the first.
export const SEASONS = {
  '2027-01': ['lagking copperfr viking swing fishy ratio pony earring ruby magnify', 'patch cradle fishbowl pearls racer cinema rocketb stargl volcano boxer tracksuit crowdpic moonlady'],
  '2027-02': ['star half emo foam baby sniper catear wild emerald hawaii', 'yoyo bunnyear phone fade pixel boombox watch dab antenna chevron plasma cashfr samurai'],
  '2027-03': ['mammamia whistle flip curtains rocket chef balloon puka spin gold', 'dots cowboy splits watergun shadow cyber medal pigtails skate slide tutu halo sandking'],
  '2027-04': ['beanie called dancact topknot tryhard nerdgl brick pin bowtie squalo', 'npc monocle sunset cards micdrop tux sigma phones carbon braids drone babydrag phoenix'],
  '2027-05': ['sleep bruh failflip bubbleg cap slick lucky shh grillz rocketc', 'lavalamp pompa tactician donewt neonfr flare goggles spacebun cone skull icechain holo ufo'],
  '2027-06': ['party hear zebra heartsfr guitar mask salute bun cooked marble', 'toaster pizzag scared studs nap overalls puffs king wizard tortel googly sign67 genie'],
};
// Star looks (Dec 27, Lukas): only in the premium pass, only in their own month, never in packs, never in the shop, never again.
// star = the last tier of the premium row instead of the item written in SEASONS. first = given the moment premium is open.
// When SEASONS starts again from the first one, the stars don't: a new month needs new ones here. Same months in PASS_MONTH (avatar.js).
export const PASS_LOOKS = {
  '2027-01': { first: 'igloo', star: 'aurofox' },
  '2027-02': { first: 'pinata', star: 'harlek' },
  '2027-03': { first: 'flowerpot', star: 'colospring' },
};
// With premium, XP counts 25% more on the premium row, from January 2027. The free row keeps the plain XP: it pays coins,
// and money must never bring coins, not even sooner.
export const PASS_BOOST = 25;
const boostOf = month => month < '2027-01' ? 0 : PASS_BOOST;
// The premium row pays gems, never coins: gems can be bought, and coins must never come from money (rule in _coins.js).
const PREM_GEMS = { 1: 10, 3: 10, 6: 15, 9: 15, 12: 20, 16: 30, 19: 50 };
export function tiersOf(month) {
  if (month < '2027-01') return TIERS;
  const all = Object.keys(SEASONS), i = (Number(month.slice(0, 4)) - 2027) * 12 + Number(month.slice(5)) - 1, row = SEASONS[month] || SEASONS[all[i % all.length]], f = row[0].split(' '), p = row[1].split(' ');
  const out = TIERS.map(([a], k) => [typeof a === 'number' || gemsOf(a) ? a : f.shift(), PREM_GEMS[k + 1] ? 'gem:' + PREM_GEMS[k + 1] : p.shift()]);
  if (PASS_LOOKS[month]) out[out.length - 1][1] = PASS_LOOKS[month].star;
  return out;
}
// An item of the pass you already own
export const PASS_DUP = { coins: { common: 30, rare: 60, epic: 120, legendary: 240 }, gems: { common: 5, rare: 10, epic: 20, legendary: 40 } };
// The premium track of the current season can also be unlocked with gems (Dec 7), for this season only (hash field gp)
export const PASS_GEMS = 300;
export const gemsOf = r => typeof r === 'string' && r.startsWith('gem:') ? Number(r.slice(4)) || 0 : 0;

export const parisMonth = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).format(new Date(t)).slice(0, 7);
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const seasonKey = (pid, m) => 'sp:' + pid + ':' + (m || parisMonth());

// ---------- Weekly missions (Dec 20) ----------
// Same 3 missions every week (Paris week, from Monday). Each pays its XP once, as soon as it is done.
// Key ms:<pid>:<monday> hash: play / win (counts), jug (best run this week), d:<id> once paid (9 days).
export const MISSIONS = [
  { id: 'play', n: 3, xp: 60 },  // play 3 online duels
  { id: 'win', n: 2, xp: 80 },   // win 2 online duels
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
// A real-match duel against the computer: a few coins, twice a day at most. No XP since Dec 26 (Lukas): the level and the
// season pass only move with online duels, keep-ups and the daily bonus.
// Coins (Dec 18, Lukas): half the points you scored (online duels pay all of them), on the same 2 duels a day,
// once per match, at most CPU_COIN_MAX. The duel runs on the phone, so the caps keep a faked score cheap.
export const CPU_COIN_MAX = 150;
export async function cpuXp(redis, pid, pts, fx) {
  const f = String(fx || '').replace(/\D/g, '').slice(0, 12);
  if (f) { const [ok] = await redis([['SET', 'cpuf:' + pid + ':' + f, '1', 'NX', 'EX', String(3 * 86400)]]); if (!ok) return { xp: false, coins: 0 }; }
  await Promise.all([track(redis, { cpu: 1 }), played(redis, [pid])]);
  const k = 'sx:cpu:' + pid + ':' + parisDay();
  const [n] = await redis([['INCR', k], ['EXPIRE', k, String(2 * 86400)]]);
  if (n > XP.cpuMax) return { xp: false, coins: 0 };
  const coins = f ? Math.min(CPU_COIN_MAX, Math.max(0, Math.round((Number(pts) || 0) * 0.5))) : 0;
  if (coins) await addCoins(redis, pid, coins, 'cpu:' + f);
  return { xp: false, coins };
}

export async function passState(redis, pid, me) {
  const [h] = await redis([['HGETALL', seasonKey(pid)]]);
  const m = {};
  if (Array.isArray(h)) for (let i = 0; i < h.length; i += 2) m[h[i]] = h[i + 1]; else Object.assign(m, h || {});
  const month = parisMonth(), xp = Number(m.xp) || 0, tiers = tiersOf(month), looks = PASS_LOOKS[month] || null, boost = boostOf(month);
  // Old Premium still running on this account: it becomes this season's premium pass, kept until the season ends
  if (!m.gp && isPremium(me)) { await openPremiumPass(redis, pid); m.gp = '1'; }
  const gp = !!m.gp;
  // The first look comes with premium however it was opened (gems, code, gift, old premium): here, once, when the pass is read
  let firstNew = false;
  if (gp && looks && !m['c:s']) {
    const [ok] = await redis([['HSETNX', seasonKey(pid, month), 'c:s', '1']]);
    if (ok) { await redis([['SADD', 'own:' + pid, looks.first]]); firstNew = true; }
  }
  const tierAt = v => Math.min(tiers.length, Math.floor(v / TIER_XP)), pxp = gp ? Math.floor(xp * (100 + boost) / 100) : xp;
  const missions = await missionsState(redis, pid).catch(() => null);
  return { missions, season: month, ends: seasonEnd(), xp, tierXp: TIER_XP, tier: tierAt(xp), pxp, ptier: tierAt(pxp), boost, first: looks ? looks.first : '', star: looks ? looks.star : '', ...(firstNew ? { firstNew } : {}), premium: gp, gp, passGems: PASS_GEMS, xpRules: XP,
    tiers: tiers.map((t, i) => ({ n: i + 1, f: t[0], p: t[1], cf: !!m['c:f' + (i + 1)], cp: !!m['c:p' + (i + 1)] })) };
}

// Give one reward: coins, gems, or the cosmetic (already owned: PASS_DUP). prem = premium row
async function give(redis, pid, r, why, prem) {
  if (typeof r === 'number') { await addCoins(redis, pid, r, why); return { coins: r }; }
  if (gemsOf(r)) { await addGems(redis, pid, gemsOf(r), why); return { gems: gemsOf(r) }; }
  const it = item(r);
  if (!it) return null;
  const [added] = await redis([['SADD', 'own:' + pid, it.id]]);
  if (added) return { item: it.id };
  if (prem) { const g = PASS_DUP.gems[it.rar] || 5; await addGems(redis, pid, g, why); return { gems: g, dup: it.id }; }
  const c = PASS_DUP.coins[it.rar] || 30;
  await addCoins(redis, pid, c, why);
  return { coins: c, dup: it.id };
}
// FLD- codes: each one opens the premium pass of the running season (Dec 21; they used to give 1 month of the old Premium).
// They are typed in the Shop code field, like COIN- and GEM- codes (5 on Dec 4, 5 more on Dec 18), stored only as SHA-256 hashes (the codes themselves are not in the code).
// Each one works once: promo:<hash> is set (SET NX) when it is used.
export const PASS_CODES = {
  '65cd4f18db73c676e61a6b933b71694cc6aa22b62232aca134cc539fdc63d8b8': 'Code 1',
  '66c5fb60c58fea7452533629d4f400f7e0ed740b0298b724ef045f50b4d3f24b': 'Code 2',
  'fd4ad045fa1045960c2363189ffd2d47ae64c52869a0ed20ee2b37c021334f80': 'Code 3',
  'f399111715ece56342e82218a31ae84fe671e7c727407161576e68ae0268b662': 'Code 4',
  'ef4218d5c9833d761439872352f5359dc993e9cb8dae9250702c6166651cb2e3': 'Code 5',
  // 5 more (Dec 18)
  '1f77bfb351dc1500e5f3e0d6c75c295f6c94ed85f6b0642a7bc1851a2c9510b6': 'Code 6',
  '2ad1cccbc086052dd38513c84fb9fae85d45782c8602047ad4241844c9c1c2d2': 'Code 7',
  '85183ee40609b232a09c6607ea1aad7cf45296107f7e4611074cec108820a1dd': 'Code 8',
  '2230123d1c9a6675eb9c947963b8e5648aef8582e32687b8aa7059b736204241': 'Code 9',
  '88a9308c1a6dab68ed78ddda6ca958aeecaea5b66b8b0b88c3647c076ef753e8': 'Code 10',
};
export const passCodeHash = (code, sha) => sha(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^FLD/, 'FLD-').replace(/^(FLD-\w{4})(\w{4})$/, '$1-$2'));
// Open this season's premium track. Returns false if it was already open.
export async function openPremiumPass(redis, pid) {
  const k = seasonKey(pid);
  const [first] = await redis([['HSETNX', k, 'gp', '1'], ['EXPIRE', k, String(70 * 86400)]]);
  return !!first;
}
// Unlock this season's premium track with gems. Returns 'ok', 'has' (already premium) or 'short' (not enough gems).
export async function passWithGems(redis, pid, me, spendGems) {
  if (isPremium(me)) { await openPremiumPass(redis, pid); return 'has'; }
  const k = seasonKey(pid), [had] = await redis([['HGET', k, 'gp']]);
  if (had) return 'has';
  // Paid first, opened after: opened first, another call at the same moment could take the looks of a pass that was never paid
  const r = await spendGems(redis, pid, PASS_GEMS, 'pass:' + parisMonth());
  if (r < 0) return 'short';
  if (!await openPremiumPass(redis, pid)) { await addGems(redis, pid, PASS_GEMS, 'pass:back'); return 'has'; } // two taps at once: the second one gets its gems back
  return 'ok';
}
// Take every reward that is open and not taken yet (premium track only with premium). Returns what was given.
export async function claimAll(redis, pid, me) {
  const st = await passState(redis, pid, me), k = seasonKey(pid), got = st.firstNew ? [{ item: st.first, first: true }] : [];
  for (const t of st.tiers) {
    for (const [tr, r, done] of [['f', t.f, t.cf], ['p', t.p, t.cp]]) {
      if (done || t.n > (tr === 'p' ? st.ptier : st.tier) || (tr === 'p' && !st.premium)) continue;
      const [first] = await redis([['HSETNX', k, 'c:' + tr + t.n, '1']]);
      if (!first) continue;
      const g = await give(redis, pid, r, 'Season pass', tr === 'p');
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
export const seasonKeysToDelete = pid => [missionKey(pid), seasonKey(pid), seasonKey(pid, parisMonth(Date.now() - 32 * 86400e3)), 'refby:' + pid, 'refs:' + pid, 'refpaid:' + pid, 'refn:' + pid, 'late:' + pid + ':' + parisMonth()];
