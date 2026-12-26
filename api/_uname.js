// Unique usernames (Dec 10): every account picks one after its first sign-in (min 4 characters).
// un:<lowercase name> -> profile id. The username is also the account's display name everywhere (duels, ranking).
import { filterText } from './_filter.js';
import { editProfile } from './_profile.js';
export const UN_RE = /^[A-Za-z0-9_]{4,14}$/;
const RESERVED = /^(guest|invite|admin|support|moderat|staff|liveduel|footballliveduel|official|system|null|undefined)/i;
// Live_Duel and "Live Duel" count as liveduel
export const reserved = u => RESERVED.test(String(u || '').replace(/[^A-Za-z0-9]/g, ''));
const del = "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";
// Claim a username for an account and save it in the profile p (pl:<id>). Returns {uname} or {error}.
export async function setUname(redis, id, p, raw) {
  const u = String(raw || '').trim().replace(/^@/, '');
  if (!UN_RE.test(u)) return { error: 'Your username needs 4 to 14 letters, numbers or _ (no spaces).' };
  if (reserved(u) || filterText(u) !== u) return { error: 'This username is not allowed. Pick another one.' };
  const low = u.toLowerCase(), old = p.uname ? String(p.uname).toLowerCase() : '';
  if (low !== old) {
    const [ok] = await redis([['SET', 'un:' + low, id, 'NX']]);
    if (!ok) { const [cur] = await redis([['GET', 'un:' + low]]); if (cur !== id) return { error: 'This username is already taken. Pick another one.', taken: true }; }
    if (old) await redis([['EVAL', del, '1', 'un:' + old, id]]).catch(() => {});
  }
  const set = x => { x.uname = u; x.name = u; if (x.data) x.data.name = u; };
  if (!await editProfile(redis, id, set)) { await redis([['EVAL', del, '1', 'un:' + low, id]]).catch(() => {}); return { error: 'Please sign in again.' }; }
  set(p);
  return { uname: u };
}
export async function unameFree(redis, id, raw) {
  const u = String(raw || '').trim().replace(/^@/, '');
  if (!UN_RE.test(u) || reserved(u) || filterText(u) !== u) return false;
  const [cur] = await redis([['GET', 'un:' + u.toLowerCase()]]);
  return !cur || cur === id;
}
