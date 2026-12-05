// Coins and cosmetics (Dec 5). Coins only buy looks: kits, hair, frames, badges, celebrations, emotes.
// They never buy points, power-ups or any advantage in a duel.
// Keys (no expiry):
//   coins:<pid>    integer balance (INCRBY, so two things paying out at once can't lose coins)
//   coinlog:<pid>  last 50 coin moves, newest first: JSON {n, why, at}
//   own:<pid>      set of cosmetic ids this account bought
//   av:<pid>       JSON avatar look {sk, hs, hc, kp, k1, k2, n, ac, fr, bd, cel}
//   cw:<pid>       '1' once the welcome gift was given
//   cd:<pid>:<YYYY-MM-DD>  daily bonus taken (Paris day), 2 days
// Other files (tournaments, duel of the day) give prizes with addCoins(redis, pid, n, why).

export async function addCoins(redis, pid, n, why) {
  if (!pid || !Number.isFinite(n) || !n) return null;
  const [bal] = await redis([['INCRBY', 'coins:' + pid, String(Math.round(n))], ['LPUSH', 'coinlog:' + pid, JSON.stringify({ n: Math.round(n), why: String(why || '').slice(0, 40), at: Date.now() })], ['LTRIM', 'coinlog:' + pid, '0', '49']]);
  return Number(bal) || 0;
}

// What a duel pays (online 1v1 between two accounts): every finished duel, plus a win or draw bonus
// Coin codes (Dec 5): 5 one-time codes "COIN-XXXX-XXXX", each gives 100,000 coins to the signed-in account.
// Only SHA-256 hashes are here. Used = Redis ccode:<hash> (SET NX). Listed on /admin.html.
export const COIN_CODES = {
  '07ec4429cf3f1d7642b5b9d17248e58faeb10734de534ab04670736f8b10258b': 'Coins 1',
  'bb37e436a7a1270ad962546e443a6e97bf6b46787f181a8a3b5d5def28f6c53f': 'Coins 2',
  '7bc3018f6fc71c6968ddf67609a03a43586f6589420633d617bdf2ccc97173db': 'Coins 3',
  '8cfa2cfdc77fd55f8475565d97b6b04788fa0036de99887ca57da82d51e968f2': 'Coins 4',
  '9283b96cf14fda972ac57ff4786f4e0bcf483f875398ab2585c9d0542e90beba': 'Coins 5',
};
export const COIN_CODE_N = 100000;
export const coinCodeHash = (code, sha) => sha(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^COIN(\w{4})(\w{4})$/, 'COIN-$1-$2'));

export const PAY = { finish: 20, win: 30, draw: 10, daily: 10, welcome: 200 };

// The catalog: id -> [type, price]. Price 0 = free for everyone. The look of each item is drawn by avatar.js.
const C = {
  // Kits (shirt pattern; the last ones are full special kits)
  plain: ['kit', 0], stripes: ['kit', 0], hoops: ['kit', 150], half: ['kit', 150], sash: ['kit', 200], pin: ['kit', 200], chevron: ['kit', 250], fade: ['kit', 300],
  camo: ['kit', 600], neon: ['kit', 800], lava: ['kit', 1000], ice: ['kit', 1000], gold: ['kit', 1200], galaxy: ['kit', 1500],
  // Hair styles and colours
  short: ['hair', 0], buzz: ['hair', 0], curly: ['hair', 0], bald: ['hair', 0], long: ['hair', 0], afro: ['hair', 0],
  mohawk: ['hair', 200], bun: ['hair', 200], spiky: ['hair', 250], braids: ['hair', 300],
  black: ['hc', 0], brown: ['hc', 0], blonde: ['hc', 0], ginger: ['hc', 0], grey: ['hc', 0],
  platinum: ['hc', 150], pink: ['hc', 150], blue: ['hc', 150], green: ['hc', 150],
  // Accessories
  none: ['acc', 0], headband: ['acc', 150], earring: ['acc', 200], shades: ['acc', 400], chain: ['acc', 500], crown: ['acc', 2500],
  // Frames around the avatar
  nofr: ['frame', 0], silver: ['frame', 300], goldfr: ['frame', 800], neonfr: ['frame', 900], fire: ['frame', 1200], icefr: ['frame', 1200], diamond: ['frame', 2500],
  // Badges (a title under your name)
  rookie: ['badge', 0], playmaker: ['badge', 200], wallb: ['badge', 200], sniper: ['badge', 200], clutch: ['badge', 400], tactician: ['badge', 400], maestro: ['badge', 600], legend: ['badge', 2000],
  // Celebrations (your avatar plays it when one of your players scores)
  pump: ['cel', 0], shush: ['cel', 300], slide: ['cel', 400], robot: ['cel', 500], flip: ['cel', 600], fireworks: ['cel', 800], lightning: ['cel', 1000],
  // Emotes (tap your avatar during a duel; your opponent sees it)
  hi: ['emote', 0], gg: ['emote', 0], lol: ['emote', 0], hot: ['emote', 0],
  cool: ['emote', 100], cold: ['emote', 150], shh: ['emote', 150], sleep: ['emote', 150], cry: ['emote', 150], called: ['emote', 200], brick: ['emote', 200], popcorn: ['emote', 200], clown: ['emote', 250], king: ['emote', 300], goat: ['emote', 500],
};
export const CATALOG = Object.entries(C).map(([id, [type, price]]) => ({ id, type, price }));
export const item = id => Object.prototype.hasOwnProperty.call(C, id) ? { id, type: C[id][0], price: C[id][1] } : null;
// Text shown in chat for an emote (older app versions show this)
export const EMOTE_TXT = { hi: '👋', gg: '🤝 GG', lol: '😂', hot: '🔥', cool: '😎', cold: '🥶', shh: '🤫', sleep: '💤', cry: '😭', called: '🎯 Called it', brick: '🧱', popcorn: '🍿', clown: '🤡', king: '👑', goat: '🐐' };

export const DEFAULT_LOOK = { sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, ac: 'none', fr: 'nofr', bd: 'rookie', cel: 'pump' };
const FIELDS = { hs: 'hair', hc: 'hc', kp: 'kit', ac: 'acc', fr: 'frame', bd: 'badge', cel: 'cel' };
const int = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };

// Clean a look sent by a phone: only known items of the right kind that are free or owned
export function cleanLook(l, owned) {
  l = l && typeof l === 'object' ? l : {};
  const out = { sk: int(l.sk, 0, 5, DEFAULT_LOOK.sk), k1: int(l.k1, 0, 11, DEFAULT_LOOK.k1), k2: int(l.k2, 0, 11, DEFAULT_LOOK.k2), n: int(l.n, 0, 99, DEFAULT_LOOK.n) };
  for (const [f, type] of Object.entries(FIELDS)) {
    const it = item(String(l[f] || ''));
    out[f] = it && it.type === type && (it.price === 0 || owned.has(it.id)) ? it.id : DEFAULT_LOOK[f];
  }
  return out;
}

export async function lookOf(redis, pid) {
  if (!pid) return null;
  const [v] = await redis([['GET', 'av:' + pid]]);
  try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
export async function looksOf(redis, pids) {
  const ids = pids.filter(Boolean);
  if (!ids.length) return pids.map(() => null);
  const [vals] = await redis([['MGET', ...ids.map(x => 'av:' + x)]]);
  const m = {}; ids.forEach((x, i) => { try { m[x] = vals[i] ? JSON.parse(vals[i]) : null; } catch (e) { m[x] = null; } });
  return pids.map(x => (x && m[x]) || null);
}

// Can this account use this emote?
export async function canEmote(redis, pid, id) {
  const it = item(id);
  if (!it || it.type !== 'emote') return false;
  if (it.price === 0) return true;
  if (!pid) return false;
  const [has] = await redis([['SISMEMBER', 'own:' + pid, id]]);
  return !!has;
}

// Buy in one step: enough coins and not owned yet, else nothing changes. Returns the new balance, or -1 / -2.
const BUY = "if redis.call('SISMEMBER',KEYS[2],ARGV[1])==1 then return -2 end local b=tonumber(redis.call('GET',KEYS[1]) or '0') local p=tonumber(ARGV[2]) if b<p then return -1 end redis.call('DECRBY',KEYS[1],p) redis.call('SADD',KEYS[2],ARGV[1]) redis.call('LPUSH',KEYS[3],ARGV[3]) redis.call('LTRIM',KEYS[3],0,49) return b-p";
export async function buy(redis, pid, it) {
  const [r] = await redis([['EVAL', BUY, '3', 'coins:' + pid, 'own:' + pid, 'coinlog:' + pid, it.id, String(it.price), JSON.stringify({ n: -it.price, why: 'shop:' + it.id, at: Date.now() })]]);
  return Number(r);
}
