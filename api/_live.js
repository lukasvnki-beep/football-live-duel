// Instant chat and emotes (Dec 22): the open line between the phones of a duel and relay/live.mjs on the Hetzner server.
// Same address and same key as the API-Football relay, so nothing more to set up in Vercel. LIVE_PUSH=off switches it off.
// Without it (previews, server down), the app keeps asking every few seconds like before.
import crypto from 'node:crypto';
import { trouble } from './_health.js';

const conf = () => {
  const key = process.env.API_FOOTBALL_KEY || '', base = (process.env.API_RELAY_URL || '').replace(/\/+$/, '');
  return base && key.length > 10 && process.env.LIVE_PUSH !== 'off' ? { base: base + '/live', secret: crypto.createHmac('sha256', key).update('live-v1').digest('hex') } : null;
};
export const liveHealthUrl = () => { const c = conf(); return c && c.base + '/health'; }; // for the admin page
const SIX = 6 * 3600e3;
// What a player's phone needs to open its line: the address, with a ticket for this seat only (valid 6 to 12 hours)
export function liveUrl(code, slot) {
  const c = conf(); if (!c || slot < 0) return null;
  const t = `${code}.${slot}.${((Math.floor(Date.now() / SIX) + 2) * SIX / 1000).toString(36)}`;
  return `${c.base}/s?t=${t}.${crypto.createHmac('sha256', c.secret).update(t).digest('hex').slice(0, 32)}`;
}
// Send a saved message to the phones of the duel. Never throws: the message is already in the database.
let downUntil = 0; // server not answering: don't make every message wait for it
export async function livePush(redis, code, m) {
  const c = conf(); if (!c || Date.now() < downUntil) return false;
  try {
    const r = await fetch(c.base + '/pub', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Live': c.secret }, body: JSON.stringify({ c: code, m }), signal: AbortSignal.timeout(1500) });
    await r.arrayBuffer();
    if (!r.ok) throw new Error('live ' + r.status);
    return true;
  } catch (e) { downUntil = Date.now() + 30e3; console.log('live-push', String((e && e.message) || e).slice(0, 80)); await trouble(redis, 'line', e && e.message); return false; }
}
