// Avatar, coins and cosmetics shop (Dec 5). Needs a signed-in account.
// POST {action:'get', id, token}            -> { coins, own, look, catalog, daily, log, packs, iap, canTest } (first time: welcome gift)
// POST {action:'look', id, token, look}     -> saves the avatar look (only free or owned items)
// POST {action:'buy', id, token, item}      -> buys one cosmetic: coin items with coins, 💎 gem exclusives with gems
// POST {action:'open', id, token, pack}     -> opens a cosmetic pack (bronze/silver/goldpk) -> { got:[{id,rar,dup,back}], ...state }
// POST {action:'daily', id, token}          -> daily bonus, once per Paris day
// POST {action:'freepk', id, token}         -> free daily pack (1 common item), once per Paris day (Dec 16)
// 'get' also gives the welcome-back gift (WELCOME_BACK) on the first visit after 3+ days away -> {back:{days,coins,gems}}
// POST {action:'redeem', id, token, code}  -> one-time code: COIN- (100,000 coins) or GEM- (1,000 gems) -> {redeemed:{coins|gems}}
// POST {action:'test', id, token}           -> +1000 coins and +100 gems, testers only (like premium testing)
// POST {action:'iap', id, token, product, jws} -> GEMS bought with Apple in-app purchase. OFF until APPLE_IAP=on in Vercel.
//                                              Money only ever buys gems, never coins. Gems open packs only where lootRule allows.
// POST {action:'open', id, token, pack, pay:'gems', hints} -> opens a pack with gems where allowed (lootRule in _coins.js)
// POST {action:'age', id, token, by}         -> birth year, once (asked before the first gem pack or gem purchase)
// POST {action:'iapok', id, token, product}  -> asked BEFORE Apple takes the money: under 18 = monthly gem limit
// POST {action:'passgems', id, token}       -> unlocks this season's premium track for PASS_GEMS gems
// POST {action:'pass', id, token}           -> { pass, ref } season pass progress and referral counts (api/_season.js)
// POST {action:'claim', id, token}          -> takes every open season-pass reward -> { pass, ref, got }
// POST {action:'jstart'|'jend'|'jtop'|'jad', id, token} -> keep-ups mini-game (api/_juggle.js): start a run, end it (coins), records
// POST {action:'cpuxp', id, token, pts, fx} -> a finished real-match duel against the computer: a little pass XP + half the points in coins (2 a day)
// Coins never buy points, power-ups or any advantage. Rules and keys are in api/_coins.js.
import { tokValid } from './_tok.js';
import { jStart, jEnd, jTop, jAd } from './_juggle.js';
import crypto from 'node:crypto';
import { passState, claimAll, cpuXp, refState, addXp, XP, passWithGems, levelOf } from './_season.js';
import { addCoins, addGems, PAY, CATALOG, item, dailyShop, cleanLook, DEFAULT_LOOK, buy, buyGems, spendGems, COIN_CODES, COIN_CODE_N, coinCodeHash, GEM_CODES, GEM_CODE_N, gemCodeHash, PACKS as BOXES, DUP_BACK, rollPack, openPack, openPackGems, lootRule, ageOf, ADULT, LOOT_BLOCK, POOL_N, MINOR_GEMS_MONTH, FREE_PACK, WELCOME_BACK } from './_coins.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PREVIEW = process.env.VERCEL_ENV !== 'production';
const TESTERS = ['liveduelfootball@gmail.com', ...String(process.env.PREMIUM_TESTERS || '').split(',')].map(e => e.trim().toLowerCase()).filter(Boolean);

// Gem bundles sold through Apple (product ids to create in App Store Connect, type Consumable).
// Dec 7: money buys GEMS only, never coins. Gems open packs only for adults outside blocked countries (lootRule, _coins.js).
const PACKS = { 'fld.gems.100': 100, 'fld.gems.550': 550, 'fld.gems.1200': 1200 };
const IAP_ON = process.env.APPLE_IAP === 'on';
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
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// Apple StoreKit 2 signed transaction (JWS): check the certificate chain up to Apple's root and the signature.
// Apple Root CA - G3, SHA-256 fingerprint (check it again against apple.com/certificateauthority before turning IAP on).
const APPLE_ROOT_G3 = '63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179';
function appleTx(jws) {
  const [h64, p64, s64] = String(jws || '').split('.');
  if (!h64 || !p64 || !s64) return null;
  const head = JSON.parse(Buffer.from(h64, 'base64url').toString());
  const chain = (head.x5c || []).map(c => new crypto.X509Certificate(Buffer.from(c, 'base64')));
  if (head.alg !== 'ES256' || chain.length < 3) return null;
  for (let i = 0; i < chain.length - 1; i++) if (!chain[i].verify(chain[i + 1].publicKey)) return null;
  if (chain[chain.length - 1].fingerprint256.replace(/:/g, '') !== APPLE_ROOT_G3) return null;
  const ok = crypto.verify('sha256', Buffer.from(h64 + '.' + p64), { key: chain[0].publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s64, 'base64url'));
  return ok ? JSON.parse(Buffer.from(p64, 'base64url').toString()) : null;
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

// When the next Paris day starts (ms), for the free pack countdown
function nextParisDay(t = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  const into = ((Number(p.hour) % 24) * 3600 + Number(p.minute) * 60 + Number(p.second)) * 1000 + new Date(t).getMilliseconds();
  return t - into + 86400e3;
}
async function state(id, me, ctx) {
  // Welcome gift once per account
  const [first, prev] = await redis([['SET', 'cw:' + id, '1', 'NX'], ['SET', 'seen:' + id, String(Date.now()), 'GET', 'EX', String(120 * 86400)]]);
  if (first) await addCoins(redis, id, PAY.welcome, 'welcome');
  // Welcome back (Dec 16): first visit after a few days away. seen:<pid> is written on every visit, so this only happens once per absence.
  let back = null;
  const away = prev ? Math.floor((Date.now() - Number(prev)) / 86400e3) : 0;
  if (!first && away >= WELCOME_BACK.days) { back = { days: away, coins: WELCOME_BACK.coins, gems: WELCOME_BACK.gems }; await addCoins(redis, id, back.coins, 'back'); await addGems(redis, id, back.gems, 'back'); }
  const [bal, own, av, dly, log, gems, glog, fp, xpv] = await redis([['GET', 'coins:' + id], ['SMEMBERS', 'own:' + id], ['GET', 'av:' + id], ['EXISTS', 'cd:' + id + ':' + parisDay()], ['LRANGE', 'coinlog:' + id, '0', '9'], ['GET', 'gems:' + id], ['LRANGE', 'gemlog:' + id, '0', '9'], ['EXISTS', 'fp:' + id + ':' + parisDay()], ['GET', 'xp:' + id]]);
  const parse = l => (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
  const canTest = PREVIEW || TESTERS.includes(String(me.email || '').toLowerCase());
  return { coins: Number(bal) || 0, own: own || [], look: av ? JSON.parse(av) : DEFAULT_LOOK, catalog: CATALOG, boxes: BOXES, dupBack: DUP_BACK, streak: me.streak || 0, daily: !dly, dailyN: PAY.daily, pay: PAY,
    log: parse(log), gems: Number(gems) || 0, gemLog: parse(glog), iap: IAP_ON, gemPacks: Object.entries(PACKS).map(([id, n]) => ({ id, gems: n })), canTest, welcome: !!first, fresh: !av, freePack: !fp, back, level: levelOf(xpv != null ? xpv : (me.games || 0) * 80),
    poolN: POOL_N, shop: dailyShop(parisDay()), shopNext: nextParisDay(), loot: ctx ? await loot(ctx.req, id, me, ctx.b) : null };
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
      if (it && it.gems > 0) {
        const r = await buyGems(redis, id, it);
        if (r === -1) return res.status(409).json({ error: 'Not enough gems yet.', short: true, gems: true });
      } else {
        if (!it || it.price <= 0) return res.status(400).json({ error: 'Only in packs' });
        const r = await buy(redis, id, it);
        if (r === -1) return res.status(409).json({ error: 'Not enough coins yet.', short: true });
      }
    } else if (b.action === 'open') {
      const pk = BOXES.find(x => x.id === b.pack);
      if (!pk) return res.status(400).json({ error: 'This pack does not exist.' });
      if (b.pay === 'gems') {
        // Checked again here on the server, whatever the app shows
        const L = await loot(req, id, me, b);
        if (!L.ok) return res.status(403).json({ error: L.why === 'age?' ? 'Tell us your birth year first.' : L.why === 'minor' ? 'Packs with gems are for players aged 18 and over. Use coins.' : L.why === 'country' ? 'Packs with gems are not available in your country. Use coins.' : 'Packs with gems are coming soon.', loot: L });
        const r = await openPackGems(redis, id, pk, rollPack(pk, n => crypto.randomInt(n)));
        if (!r) return res.status(409).json({ error: 'Not enough gems yet.', short: true, gems: true });
        return res.status(200).json({ ...(await state(id, me, { req, b })), got: r.got });
      }
      const r = await openPack(redis, id, pk, rollPack(pk, n => crypto.randomInt(n)));
      if (!r) return res.status(409).json({ error: 'Not enough coins yet.', short: true });
      return res.status(200).json({ ...(await state(id, me, { req, b })), got: r.got });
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
      // Free daily pack (Dec 16): 1 common item once per Paris day. A duplicate still pays its coins back.
      const [ok] = await redis([['SET', 'fp:' + id + ':' + parisDay(), '1', 'EX', String(2 * 86400), 'NX']]);
      if (!ok) return res.status(409).json({ error: 'Come back tomorrow for your next free pack.' });
      const r = await openPack(redis, id, FREE_PACK, rollPack(FREE_PACK, n => crypto.randomInt(n)));
      return res.status(200).json({ ...(await state(id, me, { req, b })), got: r ? r.got : [] });
    } else if (b.action === 'daily') {
      const [ok] = await redis([['SET', 'cd:' + id + ':' + parisDay(), '1', 'EX', String(2 * 86400), 'NX']]);
      if (!ok) return res.status(409).json({ error: 'Come back tomorrow for your next bonus.' });
      await addCoins(redis, id, PAY.daily, 'daily');
      await addXp(redis, id, XP.daily);
    } else if (b.action === 'redeem') {
      const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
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
      // Hook for gems bought with Apple in-app purchase. Off until the paid Apple developer account and the
      // products exist in App Store Connect; then set APPLE_IAP=on (and APPLE_BUNDLE_ID) in Vercel.
      if (!IAP_ON) return res.status(503).json({ error: 'Buying gems is coming soon.' });
      const tx = appleTx(b.jws);
      if (!tx || tx.bundleId !== BUNDLE || !PACKS[tx.productId] || tx.revocationDate) return res.status(400).json({ error: 'This purchase could not be checked.' });
      const [fresh] = await redis([['SET', 'iap:' + tx.transactionId, id, 'NX']]);
      if (fresh) await Promise.all([addGems(redis, id, PACKS[tx.productId], 'apple:' + tx.productId), redis([['INCRBY', 'gbm:' + id + ':' + month(), String(PACKS[tx.productId])], ['EXPIRE', 'gbm:' + id + ':' + month(), String(40 * 86400)]])]);
    } else if (b.action !== 'get') {
      return res.status(400).json({ error: 'Unknown action.' });
    }
    return res.status(200).json(await state(id, me, { req, b }));
  } catch (e) {
    return res.status(502).json({ error: 'The shop had a problem. Try again in a moment.' });
  }
}
