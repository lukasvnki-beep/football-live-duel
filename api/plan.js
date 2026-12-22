// Which one-time codes were used, by whom and when (admin.html, "Codes" tab). POST {action:'admin', key}
// FLD- codes open the premium pass of the season, COIN- and GEM- codes give coins and gems. All are typed in the Shop
// (api/shop.js 'redeem'). The old Premium plan that lived here was removed on Dec 21: the season pass is the only premium.
import { COIN_CODES, GEM_CODES, OWNER_CODES } from './_coins.js';
import { PASS_CODES } from './_season.js';
import { adminOk } from './_admin.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Not set up yet.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (b.action !== 'admin') return res.status(400).json({ error: 'Unknown action.' });
    if (!adminOk(b.key)) return res.status(403).json({ error: 'Wrong key.' });
    const lists = [[PASS_CODES, 'promo:'], [COIN_CODES, 'ccode:'], [GEM_CODES, 'gcode:'], [OWNER_CODES, 'vcode:']];
    const vals = await redis(lists.map(([c, k]) => ['MGET', ...Object.keys(c).map(h => k + h)]));
    const [codes, coinCodes, gemCodes, ownerCodes] = lists.map(([c], n) => Object.keys(c).map((h, i) => ({ label: c[h].label || c[h], used: vals[n][i] ? JSON.parse(vals[n][i]) : null })));
    return res.status(200).json({ codes, coinCodes, gemCodes, ownerCodes });
  } catch (e) {
    console.error('plan error', e && e.message);
    return res.status(502).json({ error: 'The server had a problem. Try again in a moment.' });
  }
}
