// Coins and cosmetics (Dec 5). Coins only open packs of looks (since Dec 20 nothing is bought with coins directly).
// They never buy points, power-ups or any advantage in a duel.
// RULE (Lukas, Dec 20): coins are NEVER sold for real money, not even later. Packs opened with coins are then not
// "paid loot boxes", so they stay legal everywhere, Belgium included. Money only ever buys 💎 gems.
// Keys (no expiry):
//   coins:<pid>    integer balance (INCRBY, so two things paying out at once can't lose coins)
//   coinlog:<pid>  last 50 coin moves, newest first: JSON {n, why, at}
//   own:<pid>      set of cosmetic ids this account bought
//   av:<pid>       JSON avatar look {sk, hs, hc, kp, k1, k2, n, ac, fr, bd, cel}
//   cw:<pid>       '1' once the welcome gift was given
//   cd:<pid>:<YYYY-MM-DD>  daily bonus taken (Paris day), 2 days
//   gems:<pid>     integer 💎 gem balance (Dec 7)
//   gemlog:<pid>   last 50 gem moves, newest first: JSON {n, why, at}
// Other files (tournaments, duel of the day) give prizes with addCoins(redis, pid, n, why).
//
// Two currencies (Dec 7, Lukas): one version of the app for every country.
//   🪙 Coins are EARNED only (duel points, daily bonus, season pass, codes, prizes). They are the ONLY way to open packs.
//   💎 Gems are the currency you can BUY with real money (Apple / Google, later), plus a few from the season pass.
//      Gems buy exclusive looks (not random) and the season pass premium track. Gems can NEVER open a pack,
//      and never become coins: money can never pay for something random (Belgium and others treat that as gambling).
//   Neither currency ever buys points, power-ups or any advantage in a duel.

import { track, ON, parisDay as kDay } from './_kpi.js';
// Totals for the admin page: gems / coins given to players (codes and tests left out, bought gems apart)
const given = (f, n, why) => !ON || /^(code|test)$/.test(why) || n < 0 ? [] : [['HINCRBY', 'k:' + kDay(), /^(apple|google):/.test(why) ? 'gbuy' : f, String(Math.round(n))]];

export async function addGems(redis, pid, n, why) {
  if (!pid || !Number.isFinite(n) || !n) return null;
  const [bal] = await redis([['INCRBY', 'gems:' + pid, String(Math.round(n))], ['LPUSH', 'gemlog:' + pid, JSON.stringify({ n: Math.round(n), why: String(why || '').slice(0, 40), at: Date.now() })], ['LTRIM', 'gemlog:' + pid, '0', '49'], ...given('gin', n, why)]);
  return Number(bal) || 0;
}

export async function addCoins(redis, pid, n, why) {
  if (!pid || !Number.isFinite(n) || !n) return null;
  const [bal] = await redis([['INCRBY', 'coins:' + pid, String(Math.round(n))], ['LPUSH', 'coinlog:' + pid, JSON.stringify({ n: Math.round(n), why: String(why || '').slice(0, 40), at: Date.now() })], ['LTRIM', 'coinlog:' + pid, '0', '49'], ...given('cin', n, why)]);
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

// Gem codes (Dec 7, for testing): 5 one-time codes "GEM-XXXX-XXXX", each gives 1,000 gems. Only SHA-256 hashes here.
// Used = Redis gcode:<hash> (SET NX). Listed on /admin.html.
export const GEM_CODES = {
  '56272e9f06a46c7c01d387fe626162f9ff0644c042de1cce3451878ad76909fd': 'Gems 1',
  'b64e9c4dcbb939a37866afd2e7199ac9362240b1fdc88b9ce6420d541b4b3b57': 'Gems 2',
  '1b93fc1a5929003e09f947ddbb4859de48ac04b8cfb949f894f83d862d782166': 'Gems 3',
  '491db4d6a068c6eaaf09cea883da0e6e03fded3a5e9bb32865f1a1d8831b2947': 'Gems 4',
  'dbd43fbc264dad661730315da0e2aff28d5859a009b51d7fe4c041da8bc9ff13': 'Gems 5',
};
// Owner codes (Dec 22): each works once in total, on whichever account enters it first. Only SHA-256 hashes here.
// all = every cosmetic of the catalog + this season's premium pass. Used = Redis vcode:<hash> (SET NX). Listed on /admin.html.
export const OWNER_CODES = {
  '8c13a985848b1fbf85274e506d278b9fe6bda53f8ac997b55f29f1bca6aca196': { all: 1, label: 'Everything' },
  '93e7e3fc1729e142986bfeed26ebba3c4e971b6d795ebcda06b07e669d9b574b': { coins: 100000, label: '100,000 coins' },
  '28508fa6347b62217d2fccd72d0f2487c86d1a1145bff403697a2d5de5bd533c': { gems: 50000, label: '50,000 gems' },
};
export const ownerCodeHash = (code, sha) => sha(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
export const GEM_CODE_N = 1000;
export const gemCodeHash = (code, sha) => sha(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GEM(\w{4})(\w{4})$/, 'GEM-$1-$2'));

export const PAY = { finish: 20, win: 30, draw: 10, daily: 10, welcome: 200, perPoint: 1 };
// Coins for a finished online duel (Dec 7, Lukas): exactly the points you scored in it. Never negative.
export const duelCoins = pts => Math.max(0, Math.round(Number(pts) || 0));

// The catalog: id -> [type, price, rarity]. Price 0 = free for everyone. Price -1 = only from packs.
// Gem items (Dec 7): id -> [type, -2, rarity, gems]. Bought with 💎 only, never in packs.
// Rarity (common, rare, epic, legendary) comes from the price when it isn't written. The look of each item is drawn by avatar.js.
const C = {
  // Kits (shirt pattern; the last ones are full special kits)
  plain: ['kit', 0], stripes: ['kit', 0], hoops: ['kit', 150], half: ['kit', 150], sash: ['kit', 200], pin: ['kit', 200], chevron: ['kit', 250], fade: ['kit', 300],
  camo: ['kit', 600], neon: ['kit', 800], lava: ['kit', 1000], ice: ['kit', 1000], gold: ['kit', 1200], galaxy: ['kit', 1500],
  checker: ['kit', -1, 'common'], retro: ['kit', -1, 'common'], dots: ['kit', -1, 'common'], sunset: ['kit', -1, 'rare'], ocean: ['kit', -1, 'rare'], zebra: ['kit', -1, 'rare'], toxic: ['kit', -1, 'rare'],
  carbon: ['kit', -1, 'epic'], tiger: ['kit', -1, 'epic'], marble: ['kit', -1, 'epic'], holo: ['kit', -1, 'legendary'], aurora: ['kit', -1, 'legendary'],
  // Hair styles and colours
  short: ['hair', 0], buzz: ['hair', 0], curly: ['hair', 0], bald: ['hair', 0], long: ['hair', 0], afro: ['hair', 0],
  hpony: ['hair', 0], bobcut: ['hair', 0], wavy: ['hair', 0], // Dec 27: came with the female base character (fm: 1), free for everyone
  mohawk: ['hair', 200], bun: ['hair', 200], spiky: ['hair', 250], braids: ['hair', 300], flattop: ['hair', -1, 'common'], quiff: ['hair', -1, 'rare'],
  black: ['hc', 0], brown: ['hc', 0], blonde: ['hc', 0], ginger: ['hc', 0], grey: ['hc', 0],
  platinum: ['hc', 150], pink: ['hc', 150], blue: ['hc', 150], green: ['hc', 150],
  purple: ['hc', -1, 'common'], red: ['hc', -1, 'common'],
  // Dec 16: more commons so the free daily pack isn't only duplicates
  mint: ['hc', -1, 'common'], coral: ['hc', -1, 'common'], lilac: ['hc', -1, 'common'], navy: ['hc', -1, 'common'], copper: ['hc', -1, 'common'], lime: ['hc', -1, 'common'], sky: ['hc', -1, 'common'], peach: ['hc', -1, 'common'], teal: ['hc', -1, 'rare'], white: ['hc', -1, 'rare'], goldh: ['hc', -1, 'epic'],
  // Dec 20: more hair styles
  pony: ['hair', 200], pigtails: ['hair', 250], dreads: ['hair', 300], curtains: ['hair', 150], topknot: ['hair', 200], slick: ['hair', 200], puffs: ['hair', 250],
  mullet: ['hair', -1, 'common'], bowl: ['hair', -1, 'common'], wild: ['hair', -1, 'common'], spacebun: ['hair', -1, 'rare'], emo: ['hair', -1, 'rare'], pompa: ['hair', -1, 'rare'], punk: ['hair', -1, 'epic'], beehive: ['hair', -1, 'epic'],
  // Accessories (Dec 20: 3 slots worn together). 'none' = nothing, in each slot.
  none: ['acc', 0],
  // Headwear (couvre-chefs)
  headband: ['head', 150], crown: ['head', 2500], cap: ['head', -1, 'rare'], horns: ['head', -1, 'epic'], halo: ['head', -1, 'legendary'],
  beanie: ['head', 150], backcap: ['head', 200], buckethat: ['head', 250], santahat: ['head', 400], phones: ['head', 500], tophat: ['head', 600],
  chef: ['head', -1, 'common'], party: ['head', -1, 'common'], catear: ['head', -1, 'common'], flowers: ['head', -1, 'common'],
  cowboy: ['head', -1, 'rare'], viking: ['head', -1, 'rare'], pirhat: ['head', -1, 'rare'], bunnyear: ['head', -1, 'rare'],
  propel: ['head', -1, 'epic'], antenna: ['head', -1, 'epic'], wizard: ['head', -1, 'epic'], cone: ['head', -1, 'epic'],
  chickhat: ['head', -1, 'legendary'], unicorn: ['head', -1, 'legendary'],
  // Glasses (lunettes)
  shades: ['eyes', 400], visor: ['eyes', -1, 'epic'], round: ['eyes', 150], nerdgl: ['eyes', 200], goggles: ['eyes', 300],
  gl3d: ['eyes', -1, 'common'], patch: ['eyes', -1, 'common'], mask: ['eyes', -1, 'common'], heartgl: ['eyes', -1, 'rare'], stargl: ['eyes', -1, 'rare'], monocle: ['eyes', -1, 'rare'],
  pixel: ['eyes', -1, 'epic'], cyber: ['eyes', -1, 'epic'], googly: ['eyes', -1, 'epic'], laser: ['eyes', -1, 'legendary'],
  // Jewellery (bijoux)
  earring: ['neck', 200], chain: ['neck', 500], pearls: ['neck', 300], bowtie: ['neck', 250], cuban: ['neck', 800],
  dogtag: ['neck', -1, 'common'], puka: ['neck', -1, 'common'], hoopear: ['neck', -1, 'common'], medal: ['neck', -1, 'rare'], grillz: ['neck', -1, 'rare'], watch: ['neck', -1, 'rare'], studs: ['neck', -1, 'rare'],
  icechain: ['neck', -1, 'epic'], bling: ['neck', -1, 'legendary'],
  // Costumes (Dec 20): a whole outfit over the kit. 'nofit' = wear your kit.
  // Dec 20 (Lukas): a costume is special. Full costumes (you become something else) are Legendary,
  // simpler outfits (clothes you could wear) are Epic. Small items stay common / rare.
  nofit: ['outfit', 0],
  tracksuit: ['outfit', 200, 'epic'], hawaii: ['outfit', 250, 'epic'], pyjama: ['outfit', 300, 'epic'], tux: ['outfit', 600, 'epic'],
  overalls: ['outfit', -1, 'epic'], racer: ['outfit', -1, 'epic'], tutu: ['outfit', -1, 'epic'], sheet: ['outfit', -1, 'epic'],
  ninja: ['outfit', 800, 'legendary'], santa: ['outfit', 1500, 'legendary'], astro: ['outfit', 2000, 'legendary'],
  gown: ['outfit', -1, 'legendary'], mummy: ['outfit', -1, 'legendary'], clownsuit: ['outfit', -1, 'legendary'], pirate: ['outfit', -1, 'legendary'],
  bunny: ['outfit', -1, 'legendary'], shark: ['outfit', -1, 'legendary'], hotdog: ['outfit', -1, 'legendary'], hero: ['outfit', -1, 'legendary'], disco: ['outfit', -1, 'legendary'], robotsuit: ['outfit', -1, 'legendary'], knight: ['outfit', -1, 'legendary'],
  dino: ['outfit', -1, 'legendary'], banana: ['outfit', -1, 'legendary'], kingrobe: ['outfit', -1, 'legendary'],
  // Dec 21: parade uniform, our own design (no real person)
  general: ['outfit', -1, 'legendary'],
  // Dec 21: 14 one-of-a-kind costumes, all our own designs (no film, manga or game character, no real person)
  goldwar: ['outfit', -1, 'legendary'], popstar: ['outfit', -1, 'legendary'], darklord: ['outfit', -1, 'legendary'], genie: ['outfit', -1, 'legendary'], samurai: ['outfit', -1, 'legendary'],
  ghostpir: ['outfit', -1, 'legendary'], vikingw: ['outfit', -1, 'legendary'], ufo: ['outfit', -1, 'legendary'], neonbot: ['outfit', -1, 'legendary'], cactus: ['outfit', -1, 'legendary'],
  // Dec 22: 7 clichés of the pitch, all our own (never a real player, coach or club)
  conductor: ['outfit', -1, 'legendary'], diver: ['outfit', -1, 'legendary'], mrvar: ['outfit', -1, 'legendary'], furycoach: ['outfit', -1, 'legendary'], cyborg: ['outfit', -1, 'legendary'], sandking: ['outfit', -1, 'legendary'], grandpa: ['outfit', -1, 'legendary'],
  snowman: ['outfit', -1, 'legendary'], golem: ['outfit', -1, 'legendary'], jelly: ['outfit', -1, 'legendary'], phoenix: ['outfit', -1, 'legendary'],
  // January 2027: 9 more, each with its own little habit, all our own designs
  turfman: ['outfit', -1, 'legendary'], snowglob: ['outfit', -1, 'legendary'], vendmac: ['outfit', -1, 'legendary'], bumble: ['outfit', -1, 'legendary'], windup: ['outfit', -1, 'legendary'],
  lightho: ['outfit', -1, 'legendary'], statue: ['outfit', -1, 'legendary'], sixarms: ['outfit', -1, 'legendary'], maki: ['outfit', -1, 'legendary'],
  // Dec 27: 8 female characters (drawn in avatar3d-fem.js), all our own designs
  tubmaid: ['outfit', -1, 'legendary'], gorgon: ['outfit', -1, 'legendary'], matryosh: ['outfit', -1, 'legendary'], turbogran: ['outfit', -1, 'legendary'],
  cornwitch: ['outfit', -1, 'legendary'], weathgirl: ['outfit', -1, 'legendary'], moonlady: ['outfit', -1, 'legendary'], chessq: ['outfit', -1, 'legendary'],
  // Dec 27: looks of the premium season pass, each in one month only (PASS_LOOKS in api/_season.js). Price -5: never in packs, never in the shop
  aurofox: ['outfit', -5, 'legendary'], igloo: ['outfit', -5, 'legendary'], harlek: ['outfit', -5, 'legendary'], pinata: ['outfit', -5, 'legendary'],
  colospring: ['outfit', -5, 'legendary'], flowerpot: ['outfit', -5, 'legendary'],
  // Dec 27: objects of a big evening. Price -4 = only won there (api/_late.js): never in packs, never in the shop
  nightowl: ['hold', -4, 'epic'], floodlt: ['hold', -4, 'epic'], moonstr: ['hold', -4, 'epic'],
  // Dec 22: creators' skins. Price -3 = only with a creator's code (api/_creators.js): never in packs, never in the shop
  crstream: ['outfit', -3, 'legendary'], crvlog: ['outfit', -3, 'legendary'], crmic: ['outfit', -3, 'legendary'],
  // Objects the full-body avatar holds in one hand (Dec 6): only from packs
  noob: ['hold', 0],
  flag: ['hold', -1, 'common'], scarf: ['hold', -1, 'common'], foam: ['hold', -1, 'common'], balloon: ['hold', -1, 'common'], whistle: ['hold', -1, 'common'], bucket: ['hold', -1, 'common'], bottle: ['hold', -1, 'common'],
  mega: ['hold', -1, 'rare'], drum: ['hold', -1, 'rare'], camera: ['hold', -1, 'rare'], horn: ['hold', -1, 'rare'], pizza: ['hold', -1, 'rare'], guitar: ['hold', -1, 'rare'], duck: ['hold', -1, 'rare'],
  flare: ['hold', -1, 'epic'], goldboot: ['hold', -1, 'epic'], sparkler: ['hold', -1, 'epic'], orb: ['hold', -1, 'epic'],
  trophy: ['hold', -1, 'legendary'], goldball: ['hold', -1, 'legendary'], wand: ['hold', -1, 'legendary'], comet: ['hold', -1, 'legendary'],
  // Dec 21: 22 more, each with its own animation
  yoyo: ['hold', -1, 'common'], bubbleg: ['hold', -1, 'common'], icecream: ['hold', -1, 'common'], popsnake: ['hold', -1, 'common'], rubchick: ['hold', -1, 'common'],
  realball: ['hold', -1, 'rare'], watergun: ['hold', -1, 'rare'], fishy: ['hold', -1, 'rare'], boomer: ['hold', -1, 'rare'], lasso: ['hold', -1, 'rare'], jugballs: ['hold', -1, 'rare'], cards: ['hold', -1, 'rare'],
  surfb: ['hold', -1, 'epic'], bigpizza: ['hold', -1, 'epic'], umbrella: ['hold', -1, 'epic'], skate: ['hold', -1, 'epic'], drone: ['hold', -1, 'epic'], boombox: ['hold', -1, 'epic'], cloudpet: ['hold', -1, 'epic'],
  carpet: ['hold', -1, 'legendary'], babydrag: ['hold', -1, 'legendary'], blackhole: ['hold', -1, 'legendary'],
  // Dec 22: 8 more, each from its own little world
  toaster: ['hold', -1, 'common'], candyfl: ['hold', -1, 'rare'], dancact: ['hold', -1, 'rare'], claw: ['hold', -1, 'epic'], discoball: ['hold', -1, 'epic'],
  octopus: ['hold', -1, 'legendary'], stadium: ['hold', -1, 'legendary'], minigal: ['hold', -1, 'legendary'],
  // January 2027: 9 more
  lavalamp: ['hold', -1, 'common'], kite: ['hold', -1, 'common'], fishbowl: ['hold', -1, 'rare'], cuckoo: ['hold', -1, 'rare'], chamel: ['hold', -1, 'rare'], gumball: ['hold', -1, 'epic'], volcano: ['hold', -1, 'epic'], fireflies: ['hold', -1, 'legendary'], flytrain: ['hold', -1, 'legendary'],
  // Frames around the avatar
  nofr: ['frame', 0], silver: ['frame', 300], goldfr: ['frame', 800], neonfr: ['frame', 900], fire: ['frame', 1200], icefr: ['frame', 1200], diamond: ['frame', 2500],
  copperfr: ['frame', -1, 'common'], mintfr: ['frame', -1, 'common'], skyfr: ['frame', -1, 'common'], rosefr: ['frame', -1, 'common'],
  emerald: ['frame', -1, 'rare'], ruby: ['frame', -1, 'rare'], shadow: ['frame', -1, 'epic'], plasma: ['frame', -1, 'epic'], rainbow: ['frame', -1, 'legendary'],
  heartsfr: ['frame', -1, 'common'], bubblefr: ['frame', -1, 'common'], starsfr: ['frame', -1, 'rare'], laurel: ['frame', -1, 'rare'], boltfr: ['frame', -1, 'epic'], cashfr: ['frame', -1, 'legendary'],
  // Badges (a title under your name)
  rookie: ['badge', 0], playmaker: ['badge', 200], wallb: ['badge', 200], sniper: ['badge', 200], clutch: ['badge', 400], tactician: ['badge', 400], maestro: ['badge', 600], legend: ['badge', 2000],
  bench: ['badge', -1, 'common'], earlyb: ['badge', -1, 'common'], owl: ['badge', -1, 'common'], pundit: ['badge', -1, 'common'], ultra: ['badge', -1, 'common'], nerd: ['badge', -1, 'common'], lucky: ['badge', -1, 'common'], grinder: ['badge', -1, 'common'],
  star: ['badge', -1, 'common'], rocketb: ['badge', -1, 'rare'], ghostb: ['badge', -1, 'rare'], beast: ['badge', -1, 'epic'], goatb: ['badge', -1, 'legendary'],
  // Dec 20: funny badges (our own names), all animated in the app
  bruh: ['badge', 150], npc: ['badge', 200], nocap: ['badge', 250], tryhard: ['badge', 300], cooked: ['badge', 300], sigma: ['badge', 500], aura: ['badge', 600],
  lagking: ['badge', -1, 'common'], ratio: ['badge', -1, 'common'], delulu: ['badge', -1, 'common'], glazer: ['badge', -1, 'common'], mammamia: ['badge', -1, 'common'],
  rizz: ['badge', -1, 'rare'], maincha: ['badge', -1, 'rare'], pizzag: ['badge', -1, 'rare'], tortel: ['badge', -1, 'rare'],
  squalo: ['badge', -1, 'epic'], bandito: ['badge', -1, 'epic'], croco: ['badge', -1, 'epic'], six7: ['badge', -1, 'legendary'],
  // Celebrations (your avatar plays it when one of your players scores)
  pump: ['cel', 0], shush: ['cel', 300], slide: ['cel', 400], robot: ['cel', 500], flip: ['cel', 600], fireworks: ['cel', 800], lightning: ['cel', 1000],
  heart: ['cel', -1, 'common'], spin: ['cel', -1, 'rare'], rocketc: ['cel', -1, 'epic'], dragon: ['cel', -1, 'legendary'],
  // Dec 20
  cradle: ['cel', 400], boxer: ['cel', 500], phone: ['cel', 600], salsa: ['cel', -1, 'common'], plane: ['cel', -1, 'rare'], airgtr: ['cel', -1, 'rare'], surf: ['cel', -1, 'epic'], heli: ['cel', -1, 'epic'],
  // Dec 22: every celebration got its own full-body move; 3 new ones
  failflip: ['cel', -1, 'rare'], nap: ['cel', -1, 'epic'], crowdpic: ['cel', -1, 'legendary'],
  // Emotes (tap your avatar during a duel; your opponent sees it)
  hi: ['emote', 0], gg: ['emote', 0], lol: ['emote', 0], hot: ['emote', 0],
  cool: ['emote', 100], cold: ['emote', 150], shh: ['emote', 150], sleep: ['emote', 150], cry: ['emote', 150], called: ['emote', 200], brick: ['emote', 200], popcorn: ['emote', 200], clown: ['emote', 250], king: ['emote', 300], goat: ['emote', 500],
  // Dec 16: cheeky emotes (Too easy is free, the rest in the shop)
  easy: ['emote', 0], hear: ['emote', 150], chicken: ['emote', 200], spit: ['emote', 250], baby: ['emote', 300], loser: ['emote', 300], splits: ['emote', 400], shake: ['emote', 500],
  ghost: ['emote', -1, 'common'], skull: ['emote', -1, 'rare'], rocket: ['emote', -1, 'rare'], alien: ['emote', -1, 'epic'], crystal: ['emote', -1, 'legendary'],
  // Dec 20: more emotes, each with its own move
  salute: ['emote', 100], shrug: ['emote', 100], think: ['emote', 150], facepalm: ['emote', 150], bow: ['emote', 200], kiss: ['emote', 200], flex: ['emote', 250], scared: ['emote', 250], dab: ['emote', 300], rage: ['emote', 300],
  sus: ['emote', -1, 'common'], swing: ['emote', -1, 'common'], cook: ['emote', -1, 'rare'], sx7: ['emote', -1, 'rare'], rain: ['emote', -1, 'epic'], micdrop: ['emote', -1, 'epic'],
  sign67: ['emote', -1, 'legendary'], moonwalk: ['emote', -1, 'epic'],
  // Dec 22: teasing emotes, never an insult
  slowclap: ['emote', -1, 'common'], snooze: ['emote', -1, 'common'], donewt: ['emote', -1, 'rare'], tissue: ['emote', -1, 'rare'], cinema: ['emote', -1, 'epic'], magnify: ['emote', -1, 'epic'], tomorrow: ['emote', -1, 'legendary'],
  // Dec 23: a dance (our own steps and music)
  groove: ['emote', -1, 'epic'],
  // 💎 Gem exclusives (Dec 7): only with gems, shown with their price, nothing random
  royal: ['kit', -2, 'legendary', 300], prism: ['kit', -2, 'legendary', 300], gemfr: ['frame', -2, 'epic', 200],
  jewel: ['badge', -2, 'epic', 150], starry: ['emote', -2, 'rare', 80], mind: ['emote', -2, 'rare', 80],
};
const rarOf = (price, r) => r || (price <= 200 ? 'common' : price <= 600 ? 'rare' : price <= 1200 ? 'epic' : 'legendary');
// Dec 20 (Lukas): nothing is bought with coins any more. Coins open packs; a few items are sold for 💎 gems only
// (the gem exclusives + the daily shop below). Old coin items become pack items with the rarity their price gave them;
// what players already own stays theirs (own:<pid> is untouched). The old price is kept as `val` (coins for a duplicate reward).
for (const [id, [type, price, r]] of Object.entries(C)) if (price > 0) C[id] = [type, -1, rarOf(price, r), 0, price];
export const CATALOG = Object.entries(C).map(([id, [type, price, r, gems]]) => ({ id, type, price, rar: price === 0 ? 'free' : rarOf(price, r), ...(gems ? { gems } : {}) }));
export const CREATOR_SKINS = Object.keys(C).filter(id => C[id][1] === -3);
export const item = id => Object.prototype.hasOwnProperty.call(C, id) ? { id, type: C[id][0], price: C[id][1], rar: C[id][1] === 0 ? 'free' : rarOf(C[id][1], C[id][2]), gems: C[id][3] || 0, val: C[id][4] || 0 } : null;
// Text shown in chat for an emote (older app versions show this)
export const EMOTE_TXT = { hi: '👋', gg: '🤝 GG', lol: '😂', hot: '🔥', cool: '😎', cold: '🥶', shh: '🤫', sleep: '💤', cry: '😭', called: '🎯 Called it', brick: '🧱', popcorn: '🍿', clown: '🤡', king: '👑', goat: '🐐', ghost: '👻', skull: '💀', rocket: '🚀', alien: '👽', crystal: '🔮', starry: '🤩', mind: '🤯', easy: '🥱 EZ', hear: '👂', chicken: '🐔', spit: '💦', baby: '🍼', loser: '🫵 L', splits: '🤸', shake: '🕺',
  salute: '🫡', shrug: '🤷', think: '🤔', facepalm: '🤦', bow: '🙇', kiss: '😘', flex: '💪', scared: '😱', dab: '🙆', rage: '😡', sus: '🤨', swing: '💃', cook: '🧑‍🍳', sx7: '🤲 6-7', rain: '💸', micdrop: '🎤', sign67: '🪧 67', moonwalk: '🌙 Moonwalk',
  donewt: '⌚ …?', slowclap: '👏 … 👏', snooze: '😪', tissue: '🤧', cinema: '🎬🍿', tomorrow: '🚪👋', magnify: '🔍 0', groove: '🪩🎶' };

// ---------- Packs (Dec 6) ----------
// Opened with coins won by playing, or (Dec 7, behind GEM_PACKS) with 💎 gems where the law allows it: see lootRule() below.
// Cosmetic only, nothing can be sold, traded or cashed out. Each item in a pack is drawn on its own with the odds below (shown in the app, Apple rule).
// Inside a rarity every item that isn't free has the same chance. Already owned = duplicate, paid back in coins.
export const RARS = ['common', 'rare', 'epic', 'legendary'];
// Coin prices follow what a duel pays: Bronze 1 duel, Silver 2-3, Gold about 5 (Lukas, Dec 20). Measured Dec 27 on 190 duels replayed
// from real matches, a duel pays about 163 coins (winner 198, loser 128), not 120: prices went from 100/300/600 to 150/400/800.
// Gem prices sit on the gem shop ladder (100 gems = 0.99 EUR). After any change here run tools/sim/economy.mjs.
export const PACKS = [
  { id: 'bronze', price: 150, gems: 30, n: 1, odds: { common: 70, rare: 25, epic: 4.5, legendary: 0.5 } },
  { id: 'silver', price: 400, gems: 100, n: 3, odds: { common: 55, rare: 33, epic: 10, legendary: 2 } },
  { id: 'goldpk', price: 800, gems: 250, n: 3, odds: { common: 0, rare: 60, epic: 32, legendary: 8 } },
];
// Free daily pack: once per Paris day, nothing to pay (fp:<pid>:<day>). Always 1 item. Jan 2 (Lukas): it is drawn as Bronze, Silver or Gold, found out
// by tapping it (packopen.js). Mostly Bronze, so the packs of the shop keep their value. The app shows these chances. pct = chance of the pack in %.
// Same id 'free' for all three: the coin log and old apps know that name.
export const DAILY_PACKS = [
  { tier: 'bronze', pct: 80, id: 'free', price: 0, gems: 0, n: 1, odds: { common: 100, rare: 0, epic: 0, legendary: 0 } },
  { tier: 'silver', pct: 17, id: 'free', price: 0, gems: 0, n: 1, odds: { common: 0, rare: 100, epic: 0, legendary: 0 } },
  { tier: 'gold', pct: 3, id: 'free', price: 0, gems: 0, n: 1, odds: { common: 0, rare: 0, epic: 90, legendary: 10 } },
];
export function rollDaily(rnd) { let x = rnd(100000) / 1000; for (const p of DAILY_PACKS) { if (x < p.pct) return p; x -= p.pct; } return DAILY_PACKS[0]; }
// 1 common item: every 10th level
export const FREE_PACK = { id: 'free', price: 0, gems: 0, n: 1, odds: { common: 100, rare: 0, epic: 0, legendary: 0 } };
// Welcome pack (Dec 22): opened once after the guided first duel, always one of these animated objects (rare or epic, never legendary).
// A guest opens it on the phone (avatar.js welcomePack); the account made afterwards gets the same object. Once per account: wp:<pid>
export const WELCOME_POOL = ['bigpizza', 'surfb', 'skate', 'boombox', 'guitar', 'lasso', 'jugballs', 'umbrella'];
// Welcome back (Dec 16): first visit after WB_DAYS or more days away (seen:<pid> = last visit)
export const WELCOME_BACK = { days: 3, coins: 150, gems: 3 };
// Refunds stay below the pack price even if every item is a duplicate (bronze max 80 < 150, silver 3x80 < 400).
export const DUP_BACK = { common: 10, rare: 20, epic: 40, legendary: 80 };
// Gem exclusives are never in packs
const POOL = {}; for (const r of RARS) POOL[r] = CATALOG.filter(x => x.rar === r && !x.gems && x.price > -3).map(x => x.id);
// How many items each rarity holds, so the app can show the exact chance of every single item (South Korea / China style disclosure)
export const POOL_N = Object.fromEntries(RARS.map(r => [r, POOL[r].length]));
// ---------- Daily shop (Dec 20) ----------
// 4 pack items you can buy straight away with 💎 gems, a new set every Paris day (same for everyone).
// Gems are also earned by playing (duels, levels, tiers), so the shop never needs real money.
// Dec 20: a chosen item costs a bit more than the same rarity's share of a pack (packs stay the better deal, the shop is the sure one)
export const DAILY_GEMS = { common: 30, rare: 60, epic: 120, legendary: 250 };
// The Dec 22 items join the daily shop from this day on, so a shop that players already saw today doesn't change under them
const LATE = new Set('conductor diver mrvar furycoach cyborg sandking grandpa toaster candyfl dancact claw discoball octopus stadium minigal failflip nap crowdpic slowclap snooze donewt tissue cinema magnify tomorrow'.split(' ')), LATE_FROM = '2026-12-26';
// Same for the January items: a shop already running never changes under players' eyes
const LATE2 = new Set('turfman snowglob vendmac bumble windup lightho statue sixarms maki lavalamp kite fishbowl cuckoo chamel gumball volcano fireflies flytrain'.split(' ')), LATE2_FROM = '2027-01-18';
const LATE3 = new Set(['groove']), LATE3_FROM = '2026-12-29'; // the Bench groove emote
const LATE4 = new Set('tubmaid gorgon matryosh turbogran cornwitch weathgirl moonlady chessq'.split(' ')), LATE4_FROM = '2027-01-04'; // the 8 female characters
const DAILY_SKIP = new Set(['hc']); // hair colour swatches have no tile
export function dailyShop(day) {
  let h = 2166136261; for (const ch of 'fld-shop:' + day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = n => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0; return h % n; };
  const big = rnd(3) === 0 ? 'legendary' : 'epic', out = [], types = new Set();
  for (const r of ['common', 'common', 'rare', big]) {
    const pool = POOL[r].filter(id => !DAILY_SKIP.has(C[id][0]) && !(day < LATE_FROM && LATE.has(id)) && !(day < LATE2_FROM && LATE2.has(id)) && !(day < LATE3_FROM && LATE3.has(id)) && !(day < LATE4_FROM && LATE4.has(id)) && !out.includes(id));
    // try to show 4 different kinds of things (a hat, an emote, a costume...)
    const fresh = pool.filter(id => !types.has(C[id][0])), pick = (fresh.length ? fresh : pool)[rnd((fresh.length ? fresh : pool).length)];
    out.push(pick); types.add(C[pick][0]);
  }
  // Dec 22 (Lukas): no separate gem exclusives section any more. Every second day the 4th item is one of them, in turn, at its own price.
  const n = Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5), gx = CATALOG.filter(x => x.gems).map(x => x.id);
  if (n % 2 === 0 && gx.length) out[3] = gx[(n / 2) % gx.length];
  return out.map(id => ({ id, gems: C[id][3] || DAILY_GEMS[rarOf(-1, C[id][2])] }));
}
// ---------- Real time-limited offers (Dec 20, Shop tab) ----------
// Only real ones: real start and end times (Paris time), real odds, no fake "was" prices (EU CPC principles 2025).
const parisParts = t => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour12: false, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
// Next Paris midnight after t (ms)
export function nextParisDay(t = Date.now()) {
  const p = parisParts(t), into = ((Number(p.hour) % 24) * 3600 + Number(p.minute) * 60 + Number(p.second)) * 1000 + new Date(t).getMilliseconds();
  return t - into + 86400e3;
}
const parisWd = t => parisParts(t).weekday; // 'Mon' .. 'Sun'
// Next Monday 00:00 Paris after t
export function nextParisMonday(t = Date.now()) { let m = nextParisDay(t); while (parisWd(m + 3600e3) !== 'Mon') m = nextParisDay(m + 3600e3); return m; }
// Costume of the week: one legendary costume sold straight for gems from Monday to Sunday (Paris), same for everyone.
export const WEEKLY_GEMS = 250;
const LEG_FITS = Object.keys(C).filter(id => C[id][0] === 'outfit' && C[id][1] > -3 && rarOf(-1, C[id][2]) === 'legendary');
// A new costume changes the draw below, so the week already on sale when it is added is written here: the offer never changes mid-week.
const WEEK_FIXED = { '2026-12-27': 'pirate', '2027-01-03': 'banana', '2027-01-10': 'phoenix', '2027-01-17': 'goldwar' };
export function weeklyOffer(t = Date.now()) {
  const ends = nextParisMonday(t), key = new Date(ends).toISOString().slice(0, 10);
  if (WEEK_FIXED[key]) return { id: WEEK_FIXED[key], gems: WEEKLY_GEMS, ends };
  let h = 2166136261; for (const ch of 'fld-week:' + key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return { id: LEG_FITS[h % LEG_FITS.length], gems: WEEKLY_GEMS, ends };
}
// Weekend boost: Saturday and Sunday (Paris), the Gold pack's legendary chance is doubled (8% -> 16%, taken from rare).
// The odds shown in the app come from packsNow(), so what players see is exactly what is drawn.
export const BOOST = { pack: 'goldpk', legendary: 16 };
export function boostNow(t = Date.now()) {
  const wd = parisWd(t);
  if (wd !== 'Sat' && wd !== 'Sun') return null;
  const base = PACKS.find(x => x.id === BOOST.pack);
  return { pack: BOOST.pack, from: base.odds.legendary, to: BOOST.legendary, ends: nextParisMonday(t) };
}
export function packsNow(t = Date.now()) {
  const b = boostNow(t);
  if (!b) return PACKS;
  return PACKS.map(pk => pk.id !== b.pack ? pk : { ...pk, boost: true, odds: { ...pk.odds, rare: pk.odds.rare - (b.to - pk.odds.legendary), legendary: b.to } });
}
// rnd(n) -> whole number 0..n-1 (crypto.randomInt on the server)
// Never the same item twice (Dec 27, Lukas): the item is picked among those of its rarity not drawn yet. The rarity is still drawn on its own,
// and every item of a rarity still has the same chance, so the odds shown in the app stay exactly true. skip = drawn by the other packs of an "Open x5".
export function rollPack(pk, rnd, skip = []) {
  const out = [];
  for (let k = 0; k < pk.n; k++) {
    let x = rnd(100000) / 1000, rar = 'common';
    for (const r of RARS) { if (x < pk.odds[r]) { rar = r; break; } x -= pk.odds[r]; }
    const left = POOL[rar].filter(id => !out.includes(id) && !skip.includes(id)), pool = left.length ? left : POOL[rar]; out.push(pool[rnd(pool.length)]);
  }
  return out;
}
// Pay for the pack and add what it gave, in one step. Duplicates (owned before) are paid back.
// ARGV: price, logJSON, then id1, back1, id2, back2 ... Returns {bal, -1 (not enough coins), dup flags...}
const OPEN = "local b=tonumber(redis.call('GET',KEYS[1]) or '0') local p=tonumber(ARGV[1]) if b<p then return {-1} end local back=0 local res={} for i=3,#ARGV,2 do if redis.call('SADD',KEYS[2],ARGV[i])==1 then res[#res+1]=0 else res[#res+1]=1 back=back+tonumber(ARGV[i+1]) end end local nb=redis.call('INCRBY',KEYS[1],back-p) redis.call('LPUSH',KEYS[3],ARGV[2]) if back>0 then redis.call('LPUSH',KEYS[3],'{\"n\":'..back..',\"why\":\"dup\",\"at\":0}') end redis.call('LTRIM',KEYS[3],0,49) table.insert(res,1,nb) return res";
// Same with gems (Dec 7): gems pay, duplicates still come back as coins
const OPENG = "local b=tonumber(redis.call('GET',KEYS[1]) or '0') local p=tonumber(ARGV[1]) if b<p then return {-1} end local back=0 local res={} for i=4,#ARGV,2 do if redis.call('SADD',KEYS[2],ARGV[i])==1 then res[#res+1]=0 else res[#res+1]=1 back=back+tonumber(ARGV[i+1]) end end local nb=redis.call('INCRBY',KEYS[1],-p) redis.call('LPUSH',KEYS[3],ARGV[2]) redis.call('LTRIM',KEYS[3],0,49) if back>0 then redis.call('INCRBY',KEYS[4],back) redis.call('LPUSH',KEYS[5],'{\"n\":'..back..',\"why\":\"dup\",\"at\":0}') redis.call('LTRIM',KEYS[5],0,49) end table.insert(res,1,nb) return res";
export async function openPackGems(redis, pid, pk, ids) {
  const args = [String(pk.gems), JSON.stringify({ n: -pk.gems, why: 'pack:' + pk.id, at: Date.now() }), ''];
  ids.forEach(id => args.push(id, String(DUP_BACK[item(id).rar] || 0)));
  const [r] = await redis([['EVAL', OPENG, '5', 'gems:' + pid, 'own:' + pid, 'gemlog:' + pid, 'coins:' + pid, 'coinlog:' + pid, ...args]]);
  if (!Array.isArray(r) || Number(r[0]) === -1 && r.length === 1) return null;
  await track(redis, { gout: pk.gems });
  return { bal: Number(r[0]), got: ids.map((id, i) => { const it = item(id), dup = Number(r[i + 1]) === 1; return { id, type: it.type, rar: it.rar, dup, back: dup ? DUP_BACK[it.rar] : 0 }; }) };
}

// ---------- Paid packs: who may open a pack with gems (Dec 7) ----------
// Gems can be bought with money, so a pack opened with gems is a "paid loot box". Rules we follow, the safest reading:
//  - Countries where paid loot boxes are banned or treated as gambling: never with gems (coins still work).
//    BE: Gaming Commission treats them as gambling (2018). BR: Lei 15.211/2025 (ECA Digital), in force March 2026,
//    bans loot boxes in games minors are likely to use. CN: needs a local game licence anyway.
//    Change the list without code: Vercel env LOOTBOX_BLOCK=BE,BR,CN,NL (ISO codes).
//  - We check every country we know: the account country, the phone's store/region and the IP country. If ANY is blocked: no.
//  - Under 18 (birth year asked once, can't be changed by the player): never with gems, anywhere
//    (Brazil, Spain's minors bill, the EU Digital Fairness Act direction, US FTC HoYoverse case).
//  - Odds shown before opening, per rarity and per item (Apple 3.1.1, Google Play, China, South Korea).
//  - Nothing from a pack can be sold, traded or turned into money (France ANJ/JONUM, UK, NL court 2022).
export const LOOT_BLOCK = String(process.env.LOOTBOX_BLOCK || 'BE,BR,CN').toUpperCase().split(',').map(x => x.trim()).filter(x => /^[A-Z]{2}$/.test(x));
export const ADULT = 18;
// Age from a birth year, counted low (as if the birthday hasn't come yet this year)
export const ageOf = by => { const y = Number(by); return y > 1900 ? new Date().getUTCFullYear() - y - 1 : null; };
export function lootRule({ countries, by, on }) {
  if (!on) return { ok: false, why: 'off' };
  const cc = [...new Set((countries || []).map(c => String(c || '').toUpperCase()).filter(c => /^[A-Z]{2}$/.test(c)))];
  if (cc.some(c => LOOT_BLOCK.includes(c))) return { ok: false, why: 'country' };
  const a = ageOf(by);
  if (a == null) return { ok: false, why: 'age?' };
  if (a < ADULT) return { ok: false, why: 'minor' };
  return { ok: true };
}
// Players under 18 (parents' permission, see terms): at most this many gems bought with money per calendar month
export const MINOR_GEMS_MONTH = 1200;

export async function openPack(redis, pid, pk, ids) {
  const args = [String(pk.price), JSON.stringify({ n: -pk.price, why: 'pack:' + pk.id, at: Date.now() })];
  ids.forEach(id => args.push(id, String(DUP_BACK[item(id).rar] || 0)));
  const [r] = await redis([['EVAL', OPEN, '3', 'coins:' + pid, 'own:' + pid, 'coinlog:' + pid, ...args]]);
  if (!Array.isArray(r) || Number(r[0]) === -1 && r.length === 1) return null;
  await track(redis, { cout: pk.price });
  return { bal: Number(r[0]), got: ids.map((id, i) => { const it = item(id), dup = Number(r[i + 1]) === 1; return { id, type: it.type, rar: it.rar, dup, back: dup ? DUP_BACK[it.rar] : 0 }; }) };
}

export const DEFAULT_LOOK = { fm: 0, sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, hd: 'none', ey: 'none', nk: 'none', of: 'nofit', fr: 'nofr', bd: 'rookie', cel: 'pump', ob: 'noob', em: '' };
const FIELDS = { hs: 'hair', hc: 'hc', kp: 'kit', hd: 'head', ey: 'eyes', nk: 'neck', of: 'outfit', fr: 'frame', bd: 'badge', cel: 'cel', ob: 'hold' };
// Old looks (before Dec 20) had one "extra" (ac): it moves to its slot
const AC_TO = { headband: 'hd', cap: 'hd', crown: 'hd', horns: 'hd', halo: 'hd', shades: 'ey', visor: 'ey', chain: 'nk', earring: 'nk' };
const int = (v, lo, hi, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };

// Clean a look sent by a phone: only known items of the right kind that are free or owned
export function cleanLook(l, owned) {
  l = l && typeof l === 'object' ? { ...l } : {};
  if (AC_TO[l.ac] && !l[AC_TO[l.ac]]) l[AC_TO[l.ac]] = l.ac;
  const out = { fm: int(l.fm, 0, 1, 0), bt: int(l.bt, 0, 7, 0), sk: int(l.sk, 0, 5, DEFAULT_LOOK.sk), k1: int(l.k1, 0, 11, DEFAULT_LOOK.k1), k2: int(l.k2, 0, 11, DEFAULT_LOOK.k2), n: int(l.n, 0, 99, DEFAULT_LOOK.n) };
  for (const [f, type] of Object.entries(FIELDS)) {
    const it = item(String(l[f] || ''));
    out[f] = l[f] === 'none' && DEFAULT_LOOK[f] === 'none' ? 'none' : it && it.type === type && (it.price === 0 || owned.has(it.id)) ? it.id : DEFAULT_LOOK[f];
  }
  // The emotes picked for duels (Dec 23): 'hi,gg,lol', 5 at most, only free or owned ones
  out.em = [...new Set(String(l.em || '').slice(0, 200).split(','))].filter(x => { const it = item(x); return it && it.type === 'emote' && (it.price === 0 || owned.has(x)); }).slice(0, 5).join(',');
  return out;
}

// A player's look for a duel seat, with their win streak (st) going into the duel: 3+ = fire on the avatar (Dec 6)
const withSt = (av, pl) => { let st = 0; try { st = (pl && JSON.parse(pl).streak) || 0; } catch (e) {} return av ? { ...av, em: undefined, st } : st >= 3 ? { st } : null; };
export async function lookOf(redis, pid) {
  if (!pid) return null;
  const [v, pl] = await redis([['GET', 'av:' + pid], ['GET', 'pl:' + pid]]);
  try { return withSt(v ? JSON.parse(v) : null, pl); } catch (e) { return null; }
}
export async function looksOf(redis, pids) {
  const ids = pids.filter(Boolean);
  if (!ids.length) return pids.map(() => null);
  const [vals, pls] = await redis([['MGET', ...ids.map(x => 'av:' + x)], ['MGET', ...ids.map(x => 'pl:' + x)]]);
  const m = {}; ids.forEach((x, i) => { try { m[x] = withSt(vals[i] ? JSON.parse(vals[i]) : null, pls[i]); } catch (e) { m[x] = null; } });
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
  if (Number(r) >= 0) await track(redis, { cout: it.price });
  return Number(r);
}

// Buy a gem exclusive in one step: enough gems and not owned yet. Returns the new gem balance, or -1 (not enough) / -2 (owned).
const BUYG = "if redis.call('SISMEMBER',KEYS[2],ARGV[1])==1 then return -2 end local b=tonumber(redis.call('GET',KEYS[1]) or '0') local p=tonumber(ARGV[2]) if b<p then return -1 end redis.call('DECRBY',KEYS[1],p) redis.call('SADD',KEYS[2],ARGV[1]) redis.call('LPUSH',KEYS[3],ARGV[3]) redis.call('LTRIM',KEYS[3],0,49) return b-p";
export async function buyGems(redis, pid, it) {
  if (!it || !(it.gems > 0)) return -3;
  const [r] = await redis([['EVAL', BUYG, '3', 'gems:' + pid, 'own:' + pid, 'gemlog:' + pid, it.id, String(it.gems), JSON.stringify({ n: -it.gems, why: 'shop:' + it.id, at: Date.now() })]]);
  if (Number(r) >= 0) await track(redis, { gout: it.gems });
  return Number(r);
}
// Spend gems on something that is not an item (the season pass premium track). Returns the new balance or -1.
const SPENDG = "local b=tonumber(redis.call('GET',KEYS[1]) or '0') local p=tonumber(ARGV[1]) if b<p then return -1 end redis.call('DECRBY',KEYS[1],p) redis.call('LPUSH',KEYS[2],ARGV[2]) redis.call('LTRIM',KEYS[2],0,49) return b-p";
export async function spendGems(redis, pid, n, why) {
  const [r] = await redis([['EVAL', SPENDG, '2', 'gems:' + pid, 'gemlog:' + pid, String(n), JSON.stringify({ n: -n, why, at: Date.now() })]]);
  if (Number(r) >= 0) await track(redis, { gout: n });
  return Number(r);
}
