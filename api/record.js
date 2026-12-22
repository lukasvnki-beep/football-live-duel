// GET /api/record: one step of the API-Football / Sportmonks comparison (api/_rec.js).
// Called every 12 s during a match by the timer in .github/workflows/record.yml, and by the admin page when it is open.
// No key needed: it only works on matches chosen in admin, at most once every 24 s, and says nothing about the data.
import { recStep } from './_rec.js';
import { smKey } from './_sm.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN || !smKey()) return res.status(200).json({ active: 0, off: true });
  try { return res.status(200).json(await recStep(redis)); }
  catch (e) { console.error('record', e && e.message); return res.status(502).json({ error: 'Try again.' }); }
}
