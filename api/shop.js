// Avatar, coins and cosmetics shop (Dec 5). Needs a signed-in account.
// POST {action:'get', id, token}            -> { coins, own, look, catalog, daily, log, packs, iap, canTest } (first time: welcome gift)
// POST {action:'look', id, token, look}     -> saves the avatar look (only free or owned items)
// POST {action:'buy', id, token, item}      -> buys one cosmetic with coins
// POST {action:'open', id, token, pack}     -> opens a cosmetic pack (bronze/silver/goldpk) -> { got:[{id,rar,dup,back}], ...state }
// POST {action:'daily', id, token}          -> daily bonus, once per Paris day
// POST {action:'redeem', id, token, code}  -> one-time coin code (100,000 coins)
// POST {action:'test', id, token}           -> +1000 coins, testers only (like premium testing)
// POST {action:'iap', id, token, product, jws} -> coins bought with Apple in-app purchase. OFF until APPLE_IAP=on in Vercel.
// POST {action:'pass', id, token}           -> { pass, ref } season pass progress and referral counts (api/_season.js)
// POST {action:'claim', id, token}          -> takes every open season-pass reward -> { pass, ref, got }
// POST {action:'cpuxp', id, token}          -> a finished real-match duel against the computer: a little pass XP (2 a day)
// Coins never buy points, power-ups or any advantage. Rules and keys are in api/_coins.js.
import { tokValid } from './_tok.js';
import crypto from 'node:crypto';
import { passState, claimAll, cpuXp, refState, addXp, XP } from './_season.js';
import { addCoins, PAY, CATALOG, item, cleanLook, DEFAULT_LOOK, buy, COIN_CODES, COIN_CODE_N, coinCodeHash, PACKS as BOXES, DUP_BACK, rollPack, openPack } from './_coins.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PREVIEW = process.env.VERCEL_ENV !== 'production';
const TESTERS = ['liveduelfootball@gmail.com', ...String(process.env.PREMIUM_TESTERS || '').split(',')].map(e => e.trim().toLowerCase()).filter(Boolean);

// Coin packs sold through Apple (product ids to create in App Store Connect, type Consumable)
const PACKS = { 'fld.coins.500': 500, 'fld.coins.1200': 1200, 'fld.coins.3000': 3000 };
const IAP_ON = process.env.APPLE_IAP === 'on';
const BUNDLE = process.env.APPLE_BUNDLE_ID || 'app.footballliveduel';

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

async function state(id, me) {
  // Welcome gift once per account
  const [first] = await redis([['SET', 'cw:' + id, '1', 'NX']]);
  if (first) await addCoins(redis, id, PAY.welcome, 'welcome');
  const [bal, own, av, dly, log] = await redis([['GET', 'coins:' + id], ['SMEMBERS', 'own:' + id], ['GET', 'av:' + id], ['EXISTS', 'cd:' + id + ':' + parisDay()], ['LRANGE', 'coinlog:' + id, '0', '9']]);
  const canTest = PREVIEW || TESTERS.includes(String(me.email || '').toLowerCase());
  return { coins: Number(bal) || 0, own: own || [], look: av ? JSON.parse(av) : DEFAULT_LOOK, catalog: CATALOG, boxes: BOXES, dupBack: DUP_BACK, streak: me.streak || 0, daily: !dly, dailyN: PAY.daily, pay: PAY,
    log: (log || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean), iap: IAP_ON, packs: Object.entries(PACKS).map(([id, n]) => ({ id, coins: n })), canTest, welcome: !!first, fresh: !av };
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

    if (b.action === 'pass' || b.action === 'claim' || b.action === 'cpuxp') {
      const out = {};
      if (b.action === 'claim') out.got = await claimAll(redis, id, me);
      if (b.action === 'cpuxp') out.xp = await cpuXp(redis, id);
      const [pass, ref, bal] = await Promise.all([passState(redis, id, me), refState(redis, id), redis([['GET', 'coins:' + id]])]);
      return res.status(200).json({ ...out, pass, ref, coins: Number(bal[0]) || 0 });
    }
    if (b.action === 'buy') {
      const it = item(String(b.item || ''));
      if (!it || it.price <= 0) return res.status(400).json({ error: 'This item is not for sale.' });
      const r = await buy(redis, id, it);
      if (r === -1) return res.status(409).json({ error: 'Not enough coins yet.', short: true });
    } else if (b.action === 'open') {
      const pk = BOXES.find(x => x.id === b.pack);
      if (!pk) return res.status(400).json({ error: 'This pack does not exist.' });
      const r = await openPack(redis, id, pk, rollPack(pk, n => crypto.randomInt(n)));
      if (!r) return res.status(409).json({ error: 'Not enough coins yet.', short: true });
      return res.status(200).json({ ...(await state(id, me)), got: r.got });
    } else if (b.action === 'look') {
      const own = new Set((await redis([['SMEMBERS', 'own:' + id]]))[0] || []);
      await redis([['SET', 'av:' + id, JSON.stringify(cleanLook(b.look, own))]]);
    } else if (b.action === 'daily') {
      const [ok] = await redis([['SET', 'cd:' + id + ':' + parisDay(), '1', 'EX', String(2 * 86400), 'NX']]);
      if (!ok) return res.status(409).json({ error: 'Come back tomorrow for your next bonus.' });
      await addCoins(redis, id, PAY.daily, 'daily');
      await addXp(redis, id, XP.daily);
    } else if (b.action === 'redeem') {
      const h = coinCodeHash(b.code, t => crypto.createHash('sha256').update(String(t)).digest('hex'));
      if (!COIN_CODES[h]) return res.status(400).json({ error: 'This code does not exist.' });
      const [set] = await redis([['SET', 'ccode:' + h, JSON.stringify({ id, name: me.name || '', email: me.email || '', at: Date.now() }), 'NX']]);
      if (set !== 'OK') return res.status(400).json({ error: 'This code has already been used.' });
      await addCoins(redis, id, COIN_CODE_N, 'code');
    } else if (b.action === 'test') {
      if (!(PREVIEW || TESTERS.includes(String(me.email || '').toLowerCase()))) return res.status(403).json({ error: 'Not allowed.' });
      await addCoins(redis, id, 1000, 'test');
    } else if (b.action === 'iap') {
      // Hook for coins bought with Apple in-app purchase. Off until the paid Apple developer account and the
      // products exist in App Store Connect; then set APPLE_IAP=on (and APPLE_BUNDLE_ID) in Vercel.
      if (!IAP_ON) return res.status(503).json({ error: 'Buying coins is coming soon.' });
      const tx = appleTx(b.jws);
      if (!tx || tx.bundleId !== BUNDLE || !PACKS[tx.productId] || tx.revocationDate) return res.status(400).json({ error: 'This purchase could not be checked.' });
      const [fresh] = await redis([['SET', 'iap:' + tx.transactionId, id, 'NX']]);
      if (fresh) await addCoins(redis, id, PACKS[tx.productId], 'apple:' + tx.productId);
    } else if (b.action !== 'get') {
      return res.status(400).json({ error: 'Unknown action.' });
    }
    return res.status(200).json(await state(id, me));
  } catch (e) {
    return res.status(502).json({ error: 'The shop had a problem. Try again in a moment.' });
  }
}
