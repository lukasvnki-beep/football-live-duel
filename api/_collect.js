// Stats collected with every phone closed (Dec 28, Lukas). The stat timeline (_tl.js) only moved when a phone asked for the match:
// on Crystal Palace - Arsenal (Dec 27) nobody had the duel open from 45′ to 84′, so 39 minutes of passes and tackles came in one block
// and power-ups and the final ×2 were only estimates.
// Now relay/live.mjs, on the Hetzner server, calls GET /api/football?path=collect every minute. Each match being played that has a duel
// (online or against the computer) is asked once, exactly like a phone would (same cache, timeline, full-time copy and health alerts).
//
// Cost: about 110 API-Football calls per match, however many duels are on it, and none for a match a phone has just asked.
// The address is public but harmless: it takes no parameter, works once every 45 s at most, and says nothing about the matches.
//
// Keys: col:lock  one run at a time      col:at  JSON {at, n, left}, last run, for admin > Santé
//       colm      sorted set match key -> last time someone played the computer on it (written by cpuCmds in _kpi.js)
import { liveMatch } from './_score.js';
import { readyMatches } from './_duels.js';

const MIN = 60e3, PV = process.env.VERCEL_ENV === 'preview', OVER = new Set(['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO']);
const MAX = 20;            // matches per run (a full Saturday afternoon is about 15)
const SEEN = 35e3;         // a phone asked less than this ago: nothing to do
const LOW = 300, SAVE = 1500; // requests left today: under SAVE only online duels, under LOW once every 3 minutes
export const COL = PV ? 'pv:col:' : 'col:';

// Should be asked now: kicked off, not over, and not forgotten long after its normal end
export function wanted(x, ko, now = Date.now()) {
  if (!(now >= ko)) return false;
  if (x && OVER.has(x.fixture.status.short)) return false;
  return now - ko < 165 * MIN || !!(x && now - x.at < 30 * MIN); // extra time, long stoppages
}
// ask(id) = one fresh call for this match, returns the requests left today (or null)
export async function collect(redis, ask) {
  const now = Date.now(), [lock, last] = await redis([['SET', COL + 'lock', '1', 'NX', 'EX', '45'], ['GET', COL + 'at']]);
  if (lock !== 'OK') return { ok: true, busy: true };
  const was = last ? JSON.parse(last) : {}, fresh = was.left != null && now - was.at < 30 * MIN ? was.left : null;
  let left = fresh;
  if (left != null && left < LOW && Math.floor(now / MIN) % 3) return { ok: true, low: true };
  const go = new Map(); // match key -> its last answer
  for (const m of await readyMatches(redis)) if (wanted(m.x, m.ko, now)) go.set(m.k, m.x);
  if (left == null || left >= SAVE) {
    const [ks] = await redis([['ZREVRANGEBYSCORE', 'colm', '+inf', String(now - 3 * 60 * MIN), 'LIMIT', '0', '40']]);
    // A match nobody ever asked the server about is not a real one: left out
    await Promise.all((ks || []).filter(k => !go.has(k) && String(k).includes(':') === PV).map(async k => {
      const x = await liveMatch(redis, k).catch(() => null); if (x && wanted(x, Date.parse(x.fixture.date), now)) go.set(k, x);
    }));
  }
  const ids = [...go].filter(([, x]) => !(x && now - x.at < SEEN)).slice(0, MAX).map(([k]) => String(k).split(':')[0]);
  let n = 0;
  for (let i = 0; i < ids.length; i += 5) await Promise.all(ids.slice(i, i + 5).map(async id => { try { const l = await ask(id); n++; if (l != null) left = l; } catch (e) { console.error('collect', id, e && e.message); } }));
  await redis([['SET', COL + 'at', JSON.stringify({ at: now, n: go.size, left }), 'EX', '604800']]);
  return { ok: true, matches: go.size, asked: n };
}
