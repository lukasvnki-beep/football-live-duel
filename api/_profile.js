// Safe changes to a player's profile (pl:<id>). The profile is one JSON text that several actions rewrite: history sync,
// duel results, username, prizes, consents… At full time two of them often come at the same moment, and the last one to
// write used to erase the other's change (Elo and win lost, Dec 23). Here the profile is saved only if nobody changed it
// since it was read; if somebody did, it is read again and the change is made on the fresh copy.
const CAS = "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]) return 1 end return 0";
// change(p) edits p in place (it can run more than once); it may return false to save nothing.
// Returns the saved profile, or null if this player doesn't exist (any more): a deleted account never comes back.
export async function editProfile(redis, id, change) {
  for (let i = 0; i < 12; i++) {
    const [v] = await redis([['GET', 'pl:' + id]]);
    if (!v) return null;
    const p = JSON.parse(v);
    if (change(p) === false) return p;
    const [ok] = await redis([['EVAL', CAS, '1', 'pl:' + id, v, JSON.stringify(p)]]);
    if (Number(ok) === 1) return p;
    await new Promise(r => setTimeout(r, 5 + Math.random() * 25 * (i + 1)));
  }
  throw new Error('profile busy');
}
