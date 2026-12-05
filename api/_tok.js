// Sign-in keys (Dec 5): each signed-in phone/browser's key is also kept in its own Redis set tk:<id>,
// apart from the profile JSON (pl:<id>). The profile is rewritten by several actions (sync, results, Elo, premium),
// and two of them at the same moment could drop a key that was just added, which signed people out on refresh.
// A key in the set stays valid until that phone signs out or the account is deleted.
import crypto from 'node:crypto';
const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
export async function tokValid(redis, id, p, token) {
  if (!p || !token) return false;
  const h = sha(token);
  // Keys from before Dec 5 are only in the profile: copy them into the set the first time they are used
  if (p.tok === h || (p.toks || []).includes(h)) { if (p.email || p.google || p.apple) await redis([['SADD', 'tk:' + id, h]]).catch(() => {}); return true; }
  const [r] = await redis([['SISMEMBER', 'tk:' + id, h]]);
  return r === 1 || r === '1';
}
