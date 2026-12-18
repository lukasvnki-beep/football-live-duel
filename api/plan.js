// Free vs premium. POST {action:'get', id, token} -> { premium, day, week, limits, canTest }
//                  POST {action:'redeem', id, token, code} -> one-time promo code: 1 month of free premium on this account.
//                  POST {action:'admin', key} -> which promo codes were used, by whom and when (admin.html).
//                  POST {action:'test', id, token, on} -> turns premium on/off for testing (no payment yet).
// Testing is allowed on preview deployments, for the app's own account (liveduelfootball@gmail.com),
// and for any email listed in the Vercel env var PREMIUM_TESTERS (comma separated).
// Rules and counting live in api/_plan.js.
import { tokValid } from './_tok.js';
import crypto from 'node:crypto';
import { usage, ipWho, isPremium } from './_plan.js';
import { COIN_CODES, GEM_CODES } from './_coins.js';
import { adminOk } from './_admin.js';

// The promo codes (5 on Dec 4, 5 more on Dec 18), stored only as SHA-256 hashes (the codes themselves are not in the code).
// Each one works once: promo:<hash> is set (SET NX) when it is used.
const PROMOS = {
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
const PROMO_DAYS = 30;
// Key for the admin page: see api/_admin.js.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PREVIEW = process.env.VERCEL_ENV !== 'production';
const TESTERS = ['liveduelfootball@gmail.com', ...String(process.env.PREMIUM_TESTERS || '').split(',')].map(e => e.trim().toLowerCase()).filter(Boolean);

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const okId = c => /^[a-z0-9]{8}$/.test(String(c || ''));
const canTest = p => PREVIEW || !!(p && p.email && TESTERS.includes(String(p.email).toLowerCase()));

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Not set up yet.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    let id = null, p = null;
    if (okId(b.id) && b.token) {
      const [v] = await redis([['GET', 'pl:' + b.id]]);
      const q = v ? JSON.parse(v) : null;
      if (q && await tokValid(redis, String(b.id), q, b.token)) { id = String(b.id); p = q; }
    }
    if (b.action === 'admin') {
      if (!adminOk(b.key)) return res.status(403).json({ error: 'Wrong key.' });
      const hs = Object.keys(PROMOS);
      const ch = Object.keys(COIN_CODES), gh = Object.keys(GEM_CODES);
      const [vals, cv, gv] = await redis([['MGET', ...hs.map(h => 'promo:' + h)], ['MGET', ...ch.map(h => 'ccode:' + h)], ['MGET', ...gh.map(h => 'gcode:' + h)]]);
      return res.status(200).json({ codes: hs.map((h, i) => ({ label: PROMOS[h], used: vals[i] ? JSON.parse(vals[i]) : null })),
        coinCodes: ch.map((h, i) => ({ label: COIN_CODES[h], used: cv[i] ? JSON.parse(cv[i]) : null })),
        gemCodes: gh.map((h, i) => ({ label: GEM_CODES[h], used: gv[i] ? JSON.parse(gv[i]) : null })) });
    }
    if (b.action === 'redeem') {
      if (!p || !(p.email || p.google || p.apple)) return res.status(403).json({ error: 'Sign in to use a promo code.' });
      const h = sha(String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^FLD/, 'FLD-').replace(/^(FLD-\w{4})(\w{4})$/, '$1-$2'));
      if (!PROMOS[h]) return res.status(400).json({ error: 'This code does not exist.' });
      const now = Date.now();
      const rec = { id, name: p.name || '', email: p.email || '', at: now };
      const [set] = await redis([['SET', 'promo:' + h, JSON.stringify(rec), 'NX']]);
      if (set !== 'OK') return res.status(400).json({ error: 'This code has already been used.' });
      p.premiumUntil = Math.max(now, Number(p.premiumUntil) || 0) + PROMO_DAYS * 86400000;
      await redis([['SET', 'pl:' + id, JSON.stringify(p)]]);
    }
    if (b.action === 'test') {
      if (!p) return res.status(403).json({ error: 'Please sign in again.' });
      if (!canTest(p)) return res.status(403).json({ error: 'Premium can only be switched on with a payment (coming soon).' });
      p.premium = !!b.on; if (!b.on) delete p.premiumUntil;
      await redis([['SET', 'pl:' + id, JSON.stringify(p)]]);
    }
    const u = await usage(redis, id || ipWho(ip), p);
    return res.status(200).json({ ...u, canTest: canTest(p) });
  } catch (e) {
    console.error('plan error', e && e.message);
    return res.status(502).json({ error: 'The server had a problem. Try again in a moment.' });
  }
}
