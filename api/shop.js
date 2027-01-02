// Avatar, coins and cosmetics shop (Dec 5). Needs a signed-in account.
// POST {action:'get', id, token}            -> { coins, own, look, catalog, daily, log, packs, iap, canTest } (first time: welcome gift)
// POST {action:'look', id, token, look}     -> saves the avatar look (only free or owned items)
// POST {action:'buy', id, token, item}      -> buys one cosmetic: coin items with coins, 💎 gem exclusives with gems
// POST {action:'open', id, token, pack, times} -> opens a cosmetic pack (bronze/silver/goldpk), times 1 or 5 -> { got:[{id,rar,dup,back,pk}], opened, ...state }
// POST {action:'daily', id, token}          -> daily bonus, once per Paris day
// POST {action:'freepk', id, token}         -> free daily pack (1 item), once per Paris day; tier = bronze | silver | gold, drawn here
// 'get' also gives the welcome-back gift (WELCOME_BACK) on the first visit after 3+ days away -> {back:{days,coins,gems}}
// POST {action:'redeem', id, token, code}  -> one-time code: COIN- (100,000 coins), GEM- (1,000 gems) or FLD- (this season's premium pass) -> {redeemed:{coins|gems|pass|all}}
//                                             or a creator's code (api/_creators.js) -> {redeemed:{coins, creator, skin, dup}}, refused: {error, title, days, creatorNo}
// POST {action:'welcomepk', id, token, item} -> the welcome pack of the guided first duel, once per account: 1 object of WELCOME_POOL.
//                                              item = the one a guest already opened on the phone -> {got:{id,rar}} (got null = already had it)
// POST {action:'test', id, token}           -> +1000 coins and +100 gems, testers only (PREMIUM_TESTERS in Vercel)
// POST {action:'iap', id, token, product, jws}   -> GEMS bought with Apple in-app purchase (StoreKit 2). OFF until APPLE_IAP=on in Vercel.
// POST {action:'iap', id, token, product, ptoken} -> GEMS bought with Google Play Billing. OFF until GOOGLE_IAP=on + GOOGLE_PLAY_SA in Vercel.
//                                              Money only ever buys gems, never coins. Gems open packs only where lootRule allows.
// POST {action:'open', id, token, pack, pay:'gems', hints} -> opens a pack with gems where allowed (lootRule in _coins.js)
// POST {action:'age', id, token, by}         -> birth year, once (asked before the first gem pack or gem purchase)
// POST {action:'iapok', id, token, product}  -> asked BEFORE Apple takes the money: under 18 = monthly gem limit
// 'get' also has week {id,gems,ends} (costume of the week), boost (weekend Gold pack odds) and firstX2 (first gem purchase doubled)
// POST {action:'passgems', id, token}       -> unlocks this season's premium track for PASS_GEMS gems
// POST {action:'pass', id, token}           -> { pass, ref } season pass progress and referral counts (api/_season.js)
// POST {action:'claim', id, token}          -> takes every open season-pass reward -> { pass, ref, got }
// POST {action:'jstart'|'jend'|'jtop'|'jad', id, token} -> keep-ups mini-game (api/_juggle.js): start a run, end it (coins), records
// POST {action:'cpuxp', id, token, pts, fx} -> a finished real-match duel against the computer: half the points in coins (2 a day), no XP
// POST {action:'adshop', id, token}         -> the player chose to watch a video in the shop: AD_SHOP.coins, AD_SHOP.max times a day (Paris).
//                                              'adshop' and 'jad' answer 503 while the videos are switched off (_control.js), which is the default
// Coins never buy points, power-ups or any advantage. Rules and keys are in api/_coins.js.
import { newGifts } from './_gifts.js';
import { tokValid } from './_tok.js';
import { track, visit } from './_kpi.js';
import { jStart, jEnd, jTop, jAd } from './_juggle.js';
import crypto from 'node:crypto';
import { passState, claimAll, cpuXp, refState, addXp, XP, passWithGems, levelOf, PASS_CODES, passCodeHash, openPremiumPass } from './_season.js';
import { paused, notOn } from './_control.js';
import { findCreator, useCreator } from './_creators.js';
import { addCoins, addGems, PAY, CATALOG, DAILY_PACKS, rollDaily, item, dailyShop, cleanLook, DEFAULT_LOOK, buy, buyGems, spendGems, WELCOME_POOL, OWNER_CODES, ownerCodeHash, COIN_CODES, COIN_CODE_N, coinCodeHash, GEM_CODES, GEM_CODE_N, gemCodeHash, PACKS as BOXES, DUP_BACK, rollPack, openPack, openPackGems, lootRule, ageOf, ADULT, LOOT_BLOCK, POOL_N, MINOR_GEMS_MONTH, WELCOME_BACK, nextParisDay, weeklyOffer, boostNow, packsNow } from './_coins.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PREVIEW = process.env.VERCEL_ENV !== 'production';
const TESTERS = ['liveduelfootball@gmail.com', ...String(process.env.PREMIUM_TESTERS || '').split(',')].map(e => e.trim().toLowerCase()).filter(Boolean);

// Gem bundles sold through Apple and Google (Dec 20, store launch). Same product ids in App Store Connect (type Consumable)
// and Google Play Console (one-time products). Ladder like other big mobile games: bigger bundle = bigger bonus.
// eur is the price to set in the stores (France tier); the app shows the store's own localized price when it has it.
// Money buys GEMS only, never coins. Gems open packs only for adults outside blocked countries (lootRule, _coins.js).
export const GEM_OFFERS = [
  { id: 'fld.gems.100', gems: 100, eur: 0.99, bonus: 0 },
  { id: 'fld.gems.550', gems: 550, eur: 4.99, bonus: 10 },
  { id: 'fld.gems.1200', gems: 1200, eur: 9.99, bonus: 20, tag: 'pop' },
  { id: 'fld.gems.2500', gems: 2500, eur: 19.99, bonus: 25 },
  { id: 'fld.gems.6500', gems: 6500, eur: 49.99, bonus: 30, tag: 'best' },
];
// Optional video in the shop (Dec 27): coins per video and videos per day
export const AD_SHOP = { coins: 20, max: 3 };
const PACKS = Object.fromEntries(GEM_OFFERS.map(o => [o.id, o.gems]));
const IAP_ON = process.env.APPLE_IAP === 'on';
const GIAP_ON = process.env.GOOGLE_IAP === 'on' && !!process.env.GOOGLE_PLAY_SA;
const ANDROID_PKG = process.env.ANDROID_PACKAGE || 'app.footballliveduel';
const BUNDLE = process.env.APPLE_BUNDLE_ID || 'app.footballliveduel';
// Packs with gems (Dec 7): off in production until GEM_PACKS=on in Vercel. Always on for testers and preview deploys.
const GEM_PACKS = process.env.GEM_PACKS === 'on';
const month = () => new Date().toISOString().slice(0, 7);

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const isAccount = p => !!(p && (p.email || p.google || p.apple));
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());

// Apple StoreKit 2 signed transaction (JWS): check the certificate chain up to Apple's root and the signature.
// Apple Root CA - G3, SHA-256 fingerprint (check it again against apple.com/certificateauthority before turning IAP on).
const APPLE_ROOT_G3 = '63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179';
const OID_RECEIPT = Buffer.from('060a2a864886f76364060b01', 'hex'), OID_WWDR = Buffer.from('060a2a864886f76364060201', 'hex'); // 1.2.840.113635.100.6.11.1 and .6.2.1
export function appleTx(jws) {
  const [h64, p64, s64] = String(jws || '').split('.');
  if (!h64 || !p64 || !s64) return null;
  const head = JSON.parse(Buffer.from(h64, 'base64url').toString());
  const chain = (head.x5c || []).map(c => new crypto.X509Certificate(Buffer.from(c, 'base64')));
  if (head.alg !== 'ES256' || chain.length !== 3) return null;
  for (let i = 0; i < chain.length - 1; i++) if (!chain[i].verify(chain[i + 1].publicKey)) return null;
  // Apple signs many other things under the same root (developers' own certificates too): only the App Store's receipt
  // certificate counts, marked by these two Apple numbers (same check as Apple's own server library)
  if (!chain[0].raw.includes(OID_RECEIPT) || !chain[1].raw.includes(OID_WWDR) || chain[0].ca || !chain[1].ca) return null;
  if (chain[chain.length - 1].fingerprint256.replace(/:/g, '') !== APPLE_ROOT_G3) return null;
  const ok = crypto.verify('sha256', Buffer.from(h64 + '.' + p64), { key: chain[0].publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s64, 'base64url'));
  if (!ok) return null;
  const tx = JSON.parse(Buffer.from(p64, 'base64url').toString()), at = Number(tx.signedDate) || Date.now();
  return chain.every(c => Date.parse(c.validFrom) <= at + 60e3 && Date.parse(c.validTo) >= at - 60e3) ? tx : null;
}

// Google Play Billing (Dec 20): check a purchase token with the Google Play Developer API, using a service account
// (Vercel env GOOGLE_PLAY_SA = the whole JSON key file; the account needs "View financial data" + "Manage orders" in Play Console).
let gTok = null;
async function googleToken() {
  if (gTok && gTok.exp > Date.now() + 60e3) return gTok.t;
  const sa = JSON.parse(process.env.GOOGLE_PLAY_SA), now = Math.floor(Date.now() / 1000), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'RS256', typ: 'JWT' }), claim = b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.sign('RSA-SHA256', Buffer.from(head + '.' + claim), sa.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig }) });
  if (!r.ok) throw new Error('google auth ' + r.status);
  const j = await r.json(); gTok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 }; return gTok.t;
}
const gUrl = (product, ptoken) => 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + encodeURIComponent(ANDROID_PKG) + '/purchases/products/' + encodeURIComponent(product) + '/tokens/' + encodeURIComponent(ptoken);
async function googlePurchase(product, ptoken) {
  const r = await fetch(gUrl(product, ptoken), { headers: { Authorization: 'Bearer ' + await googleToken() } });
  if (!r.ok) return null;
  const p = await r.json();
  return p.purchaseState === 0 ? p : null; // 0 = purchased (1 = cancelled, 2 = pending: nothing to give yet)
}
// Consume it, so the player can buy the same bundle again (consuming also acknowledges it: Google refunds it after 3 days otherwise)
async function googleConsume(product, ptoken) {
  try { await fetch(gUrl(product, ptoken) + ':consume', { method: 'POST', headers: { Authorization: 'Bearer ' + await googleToken() } }); } catch (e) {}
}

// Every country we know for this player: account, phone store / region, app setting, IP. Any blocked one wins.
const countriesOf = (req, me, b) => [me.country, req.headers['x-vercel-ip-country'], ...(Array.isArray(b.hints) ? b.hints.slice(0, 8) : [])];
async function loot(req, id, me, b) {
  const canTest = PREVIEW || TESTERS.includes(String(me.email || '').toLowerCase());
  const [by, bm] = await redis([['GET', 'by:' + id], ['GET', 'gbm:' + id + ':' + month()]]);
  const r = lootRule({ countries: countriesOf(req, me, b), by, on: GEM_PACKS || canTest });
  const a = ageOf(by);
  return { ...r, age: by != null, minor: a != null && a < ADULT, minorLeft: a != null && a < ADULT ? Math.max(0, MINOR_GEMS_MONTH - (Number(bm) || 0)) : null };
}

async function state(id, me, ctx) {
  // Welcome gift once per account
  const [first, prev] = await redis([['SET', 'cw:' + id, '1', 'NX'], ['SET', 'seen:' + id, String(Date.now()), 'GET', 'EX', String(120 * 86400)]]);
  await visit(redis, id, prev, !!first); // who comes back, for the admin page
  if (first) await addCoins(redis, id, PAY.welcome, 'welcome');
  // Welcome back (Dec 16): first visit after a few days away. seen:<pid> is written on every visit, so this only happens once per absence.
  let back = null;
  const away = prev ? Math.floor((Date.now() - Number(prev)) / 86400e3) : 0;
  if (!first && away >= WELCOME_BACK.days) { back = { days: away, coins: WELCOME_BACK.coins, gems: WELCOME_BACK.gems }; await addCoins(redis, id, back.coins, 'back'); await addGems(redis, id, back.gems, 'back'); }
  const gift = await newGifts(redis, id).catch(() => null); // given from the admin page, to say once
  const [bal, own, av, dly, log, gems, glog, fp, xpv, gf, adN] = await redis([['GET', 'coins:' + id], ['SMEMBERS', 'own:' + id], ['GET', 'av:' + id], ['EXISTS', 'cd:' + id + ':' + parisDay()], ['LRANGE', 'coinlog:' + id, '0', '9'], ['GET', 'gems:' + id], ['LRANGE', 'gemlog:' + id, '0', '9'], ['EXISTS', 'fp:' + id + ':' + parisDay()], ['GET', 'xp:' + id], ['EXISTS', 'gfirst:' + id], ['GET', 'as:' + id + ':' + parisDay()]]);
  const parse = l => (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
  const canTest = PREVIEW || TESTERS.includes(String(me.email || '').toLowerCase());
  return { coins: Number(bal) || 0, own: own || [], look: av ? JSON.parse(av) : DEFAULT_LOOK, catalog: CATALOG, boxes: packsNow(), dupBack: DUP_BACK, streak: me.streak || 0, daily: !dly, dailyN: PAY.daily, pay: PAY,
    log: parse(log), gems: Number(gems) || 0, gemLog: parse(glog), iap: IAP_ON || GIAP_ON, iapOn: { ios: IAP_ON, android: GIAP_ON }, gemPacks: GEM_OFFERS, canTest, welcome: !!first, fresh: !av && Date.now() - (me.at || 0) < 7 * 86400e3, // new account without a look yet: the phone sends the one it started with
    freePack: !fp, dailyPacks: DAILY_PACKS.map(({ tier, pct, odds }) => ({ tier, pct, odds })), back, gift, level: levelOf(xpv != null ? xpv : (me.games || 0) * 80),
    poolN: POOL_N, shop: dailyShop(parisDay()), shopNext: nextParisDay(), week: weeklyOffer(), boost: boostNow(), firstX2: !gf, ad: { n: AD_SHOP.coins, left: Math.max(0, AD_SHOP.max - (Number(adN) || 0)) }, now: Date.now(), loot: ctx ? await loot(ctx.req, id, me, ctx.b) : null };
}

// A paid purchase, in one step (Dec 23): remember the purchase, give the gems, count them for the month, and double the first
// one. Before, a cut between "remembered" and "given" lost gems the player had paid for. Returns the gems given (0 = already given).
const GRANT = `if redis.call('EXISTS',KEYS[1])==1 then return 0 end
redis.call('SET',KEYS[1],ARGV[1])
local n=tonumber(ARGV[2]) local t=n
redis.call('LPUSH',KEYS[3],ARGV[3])
redis.call('INCRBY',KEYS[4],n) redis.call('EXPIRE',KEYS[4],3456000)
if redis.call('SETNX',KEYS[5],'1')==1 then t=n*2 redis.call('LPUSH',KEYS[3],ARGV[4]) end
redis.call('INCRBY',KEYS[2],t) redis.call('LTRIM',KEYS[3],0,49)
return t`;
export async function grantGems(redis, id, key, n, why) {
  const log = w => JSON.stringify({ n, why: w.slice(0, 40), at: Date.now() });
  const [t] = await redis([['EVAL', GRANT, '5', key, 'gems:' + id, 'gemlog:' + id, 'gbm:' + id + ':' + month(), 'gfirst:' + id, id, String(n), log(why), log('first')]]);
  return Number(t) || 0;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'The shop is not set up yet.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const id = String(b.id || '');
    if (!/^[a-z0-9]{8}$/.test(id) || !b.token) return res.status(401).json({ error: 'Sign in to use the shop.', signin: true });
    const [v] = await redis([['GET', 'pl:' + id]]);
    const me = v ? JSON.parse(v) : null;
    if (!me || !(await tokValid(redis, id, me, b.token)) || !isAccount(me)) return res.status(401).json({ error: 'Sign in to use the shop.', signin: true });

    // Emergency switches (_control.js). 'iap' is never one of them: the player has already paid.
    const sw = { jstart: 'keep', open: 'packs', freepk: 'packs', buy: 'shop', passgems: 'shop', iapok: 'shop' }[b.action], off = sw ? await paused(redis, sw) : ['jad', 'adshop'].includes(b.action) ? await notOn(redis, 'ads') : null;
    if (off) return res.status(503).json(off);
    if (b.action === 'jstart') return res.status(200).json(await jStart(redis, id));
    if (b.action === 'jend') { const r = await jEnd(redis, id, b); return res.status(r.error ? 400 : 200).json(r); }
    if (b.action === 'jtop') return res.status(200).json(await jTop(redis, id));
    if (b.action === 'jad') { const r = await jAd(redis, id); return res.status(r.error ? 409 : 200).json(r); }
    if (b.action === 'pass' || b.action === 'claim' || b.action === 'cpuxp') {
      const out = {};
      if (b.action === 'claim') out.got = await claimAll(redis, id, me);
      if (b.action === 'cpuxp') { const r = await cpuXp(redis, id, b.pts, b.fx); out.xp = r.xp; out.cpuCoins = r.coins; }
      const [pass, ref, bal] = await Promise.all([passState(redis, id, me), refState(redis, id), redis([['GET', 'coins:' + id], ['GET', 'gems:' + id], ['EXISTS', 'fp:' + id + ':' + parisDay()]])]);
      // Dec 20: the free daily pack on home (ready now, or when the next one opens: Paris midnight)
      return res.status(200).json({ ...out, pass, ref, coins: Number(bal[0]) || 0, gems: Number(bal[1]) || 0, freePack: { ready: !Number(bal[2]), next: nextParisDay() } });
    }
    if (b.action === 'passgems') {
      const r = await passWithGems(redis, id, me, spendGems);
      if (r === 'short') return res.status(409).json({ error: 'Not enough gems yet.', short: true });
      const [pass, ref, bal] = await Promise.all([passState(redis, id, me), refState(redis, id), redis([['GET', 'coins:' + id], ['GET', 'gems:' + id]])]);
      return res.status(200).json({ pass, ref, coins: Number(bal[0]) || 0, gems: Number(bal[1]) || 0 });
    }
    if (b.action === 'buy') {
      let it = item(String(b.item || ''));
      // Dec 20: today's daily shop sells pack items for gems (checked against the server's own list for today)
      const ds = it && !it.gems && dailyShop(parisDay()).find(x => x.id === it.id);
      if (ds) it = { ...it, gems: ds.gems };
      // Dec 20: the costume of the week, for gems, until Monday 00:00 Paris
      const wk = weeklyOffer();
      if (it && !it.gems && it.id === wk.id) it = { ...it, gems: wk.gems };
      if (it && it.gems > 0) {
        const r = await buyGems(redis, id, it);
        if (r === -1) return res.status(409).json({ error: 'Not enough gems yet.', short: true, gems: true });
      } else {
        if (!it || it.price <= 0) return res.status(400).json({ error: 'Only in packs' });
        const r = await buy(redis, id, it);
        if (r === -1) return res.status(409).json({ error: 'Not enough coins yet.', short: true });
      }
    } else if (b.action === 'open') {
      const pk = packsNow().find(x => x.id === b.pack);
      if (!pk) return res.status(400).json({ error: 'This pack does not exist.' });
      if (b.pay === 'gems') {
        // Checked again here on the server, whatever the app shows
        const L = await loot(req, id, me, b);
        if (!L.ok) return res.status(403).json({ error: L.why === 'age?' ? 'Tell us your birth year first.' : L.why === 'minor' ? 'Packs with gems are for players aged 18 and over. Use coins.' : L.why === 'country' ? 'Packs with gems are not available in your country. Use coins.' : 'Packs with gems are coming soon.', loot: L });
      }
      // Dec 20: "Open ×5" opens up to 5 packs in a row (each paid on its own, same odds as 5 single opens, never twice the same item in the 15).
      // Stops at the first one the player can't pay; nothing is opened if even the first can't be paid.
      const times = Number(b.times) === 5 ? 5 : 1, got = [];
      for (let k = 0; k < times; k++) {
        const ids = rollPack(pk, n => crypto.randomInt(n), got.map(g => g.id));
        const r = b.pay === 'gems' ? await openPackGems(redis, id, pk, ids) : await openPack(redis, id, pk, ids);
        if (!r) break;
        got.push(...r.got.map(g => ({ ...g, pk: k })));
      }
      if (!got.length) return res.status(409).json(b.pay === 'gems' ? { error: 'Not enough gems yet.', short: true, gems: true } : { error: 'Not enough coins yet.', short: true });
      return res.status(200).json({ ...(await state(id, me, { req, b })), got, opened: got.length / pk.n });
    } else if (b.action === 'age') {
      // Birth year, once. The player can't change it afterwards (support can, by email), so a minor can't just retry.
      const y = Number(b.by), now = new Date().getUTCFullYear();
      if (!Number.isInteger(y) || y < now - 110 || y > now - 5) return res.status(400).json({ error: 'Check your birth year.' });
      await redis([['SET', 'by:' + id, String(y), 'NX']]);
    } else if (b.action === 'iapok') {
      // Called by the app before Apple / Google takes the money, so a refused purchase is never charged
      const n = PACKS[b.product];
      if (!n) return res.status(400).json({ error: 'Unknown product.' });
      const L = await loot(req, id, me, b);
      if (!L.age) return res.status(403).json({ error: 'Tell us your birth year first.', loot: L });
      if (L.minor && n > L.minorLeft) return res.status(403).json({ error: 'Under 18: monthly gem limit reached. Ask a parent, and try again next month.', loot: L });
      return res.status(200).json({ ok: true, loot: L });
    } else if (b.action === 'look') {
      const own = new Set((await redis([['SMEMBERS', 'own:' + id]]))[0] || []);
      await redis([['SET', 'av:' + id, JSON.stringify(cleanLook(b.look, own))]]);
    } else if (b.action === 'freepk') {
      // Free daily pack: 1 item once per Paris day, Bronze, Silver or Gold (DAILY_PACKS). A duplicate still pays its coins back.
      const [ok] = await redis([['SET', 'fp:' + id + ':' + parisDay(), '1', 'EX', String(2 * 86400), 'NX']]);
      if (!ok) return res.status(409).json({ error: 'Come back tomorrow for your next free pack.' });
      const rnd = n => crypto.randomInt(n), pk = rollDaily(rnd), r = await openPack(redis, id, pk, rollPack(pk, rnd));
      return res.status(200).json({ ...(await state(id, me, { req, b })), tier: pk.tier, got: r ? r.got : [] });
    } else if (b.action === 'welcomepk') {
      let got = null;
      const [ok] = await redis([['SET', 'wp:' + id, '1', 'NX']]);
      if (ok) {
        const [own, av] = await redis([['SMEMBERS', 'own:' + id], ['GET', 'av:' + id]]);
        const left = WELCOME_POOL.filter(x => !(own || []).includes(x)), pool = left.length ? left : WELCOME_POOL;
        const pick = WELCOME_POOL.includes(b.item) ? b.item : pool[crypto.randomInt(pool.length)];
        await redis([['SADD', 'own:' + id, pick]]);
        // The avatar takes it in hand, unless it already holds something
        if (av) { const l = JSON.parse(av); if (!l.ob || l.ob === 'noob') await redis([['SET', 'av:' + id, JSON.stringify({ ...l, ob: pick })]]); }
        got = { id: pick, rar: item(pick).rar };
      }
      return res.status(200).json({ ...(await state(id, me, { req, b })), got });
    } else if (b.action === 'daily') {
      const [ok] = await redis([['SET', 'cd:' + id + ':' + parisDay(), '1', 'EX', String(2 * 86400), 'NX']]);
      if (!ok) return res.status(409).json({ error: 'Come back tomorrow for your next bonus.' });
      await addCoins(redis, id, PAY.daily, 'daily');
      await addXp(redis, id, XP.daily);
    } else if (b.action === 'adshop') {
      // INCR gives each call its own number, so several calls at once can't be paid more than AD_SHOP.max times
      const ak = 'as:' + id + ':' + parisDay(), [n] = await redis([['INCR', ak], ['EXPIRE', ak, String(2 * 86400)]]);
      if (Number(n) > AD_SHOP.max) return res.status(409).json({ error: 'Daily coin limit reached. Come back tomorrow.', done: true });
      await addCoins(redis, id, AD_SHOP.coins, 'ad:shop');
    } else if (b.action === 'redeem') {
      const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
      const hv = ownerCodeHash(b.code, sha), vip = OWNER_CODES[hv];
      if (vip) {
        const [set] = await redis([['SET', 'vcode:' + hv, JSON.stringify({ id, name: me.name || '', email: me.email || '', at: Date.now() }), 'NX']]);
        if (set !== 'OK') return res.status(400).json({ error: 'This code has already been used.' });
        if (vip.all) { await redis([['SADD', 'own:' + id, ...CATALOG.filter(x => x.price !== 0 && x.price > -5).map(x => x.id)]]); await openPremiumPass(redis, id); }
        if (vip.coins) await addCoins(redis, id, vip.coins, 'code');
        if (vip.gems) await addGems(redis, id, vip.gems, 'code');
        return res.status(200).json({ ...(await state(id, me, { req, b })), pass: await passState(redis, id, me), redeemed: { all: !!vip.all, coins: vip.coins || 0, gems: vip.gems || 0 } });
      }
      const hp = passCodeHash(b.code, sha);
      if (PASS_CODES[hp]) {
        const [used] = await redis([['GET', 'promo:' + hp]]);
        if (used) return res.status(400).json({ error: 'This code has already been used.' });
        // Already premium this season: the code stays unused, so it is not wasted
        if ((await passState(redis, id, me)).premium) return res.status(400).json({ error: 'You already have the premium pass this season. Keep this code for next season.' });
        const [set] = await redis([['SET', 'promo:' + hp, JSON.stringify({ id, name: me.name || '', email: me.email || '', at: Date.now() }), 'NX']]);
        if (set !== 'OK') return res.status(400).json({ error: 'This code has already been used.' });
        await openPremiumPass(redis, id);
        return res.status(200).json({ ...(await state(id, me, { req, b })), pass: await passState(redis, id, me), redeemed: { pass: true } });
      }
      const cr = await findCreator(redis, b.code);
      if (cr) {
        const r = await useCreator(redis, id, me, cr);
        if (r.error) return res.status(409).json({ ...r, creatorNo: true });
        return res.status(200).json({ ...(await state(id, me, { req, b })), redeemed: r });
      }
      const hc = coinCodeHash(b.code, sha), hg = gemCodeHash(b.code, sha), gem = !COIN_CODES[hc] && !!GEM_CODES[hg];
      if (!COIN_CODES[hc] && !gem) return res.status(400).json({ error: 'This code does not exist.' });
      const [set] = await redis([['SET', (gem ? 'gcode:' + hg : 'ccode:' + hc), JSON.stringify({ id, name: me.name || '', email: me.email || '', at: Date.now() }), 'NX']]);
      if (set !== 'OK') return res.status(400).json({ error: 'This code has already been used.' });
      if (gem) await addGems(redis, id, GEM_CODE_N, 'code'); else await addCoins(redis, id, COIN_CODE_N, 'code');
      return res.status(200).json({ ...(await state(id, me, { req, b })), redeemed: gem ? { gems: GEM_CODE_N } : { coins: COIN_CODE_N } });
    } else if (b.action === 'test') {
      if (!(PREVIEW || TESTERS.includes(String(me.email || '').toLowerCase()))) return res.status(403).json({ error: 'Not allowed.' });
      await addCoins(redis, id, 1000, 'test');
      await addGems(redis, id, 100, 'test');
    } else if (b.action === 'iap') {
      // Gems bought in the app. The store has already taken the money: check the proof, give the gems once
      // (the purchase id is remembered forever), and count them for the under-18 monthly limit. The app then
      // finishes (Apple) / consumes (Google) the purchase, so an interrupted purchase is retried on the next launch.
      let tx = null, key = '', where = '';
      if (b.ptoken) {
        if (!GIAP_ON) return res.status(503).json({ error: 'Buying gems is coming soon.' });
        if (!PACKS[b.product]) return res.status(400).json({ error: 'Unknown product.' });
        const p = await googlePurchase(b.product, String(b.ptoken).slice(0, 600));
        if (!p) return res.status(400).json({ error: 'This purchase could not be checked.' });
        tx = { productId: b.product }; key = 'gplay:' + crypto.createHash('sha256').update(String(b.ptoken)).digest('hex'); where = 'google:';
      } else {
        if (!IAP_ON) return res.status(503).json({ error: 'Buying gems is coming soon.' });
        tx = appleTx(b.jws);
        if (!tx || tx.bundleId !== BUNDLE || !PACKS[tx.productId] || tx.revocationDate) return res.status(400).json({ error: 'This purchase could not be checked.' });
        key = 'iap:' + tx.transactionId; where = 'apple:';
      }
      // First gem purchase of an account = the same amount again as a gift (Dec 20). The gift doesn't count in the under-18 limit.
      const bought = await grantGems(redis, id, key, PACKS[tx.productId], where + tx.productId);
      if (bought) await track(redis, { ['buy:' + tx.productId]: 1, gbuy: PACKS[tx.productId], gin: bought - PACKS[tx.productId] });
      if (b.ptoken) await googleConsume(b.product, String(b.ptoken).slice(0, 600));
      return res.status(200).json({ ...(await state(id, me, { req, b })), bought });
    } else if (b.action !== 'get') {
      return res.status(400).json({ error: 'Unknown action.' });
    }
    return res.status(200).json(await state(id, me, { req, b }));
  } catch (e) {
    return res.status(502).json({ error: 'The shop had a problem. Try again in a moment.' });
  }
}
