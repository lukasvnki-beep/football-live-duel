// Admin key check, shared by api/plan.js (codes) and api/admin.js (stats, crashes, reports, players).
// Only the SHA-256 hash of the key is in the code. PROMO_ADMIN_KEY in Vercel can replace it.
import crypto from 'node:crypto';
const ADMIN_HASH = 'a19fcab4ae43076c099c2afe3fd905c0c45e8201bc129b2d9032b9d852eb91a2';
export function adminOk(key) {
  const k = String(key || '');
  if (!k) return false;
  return crypto.createHash('sha256').update(k).digest('hex') === ADMIN_HASH || (!!process.env.PROMO_ADMIN_KEY && k === process.env.PROMO_ADMIN_KEY);
}
