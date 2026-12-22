// Creator codes (Dec 22, Lukas). A creator gives a code to their followers: coins + the creator's own skin.
// Rules: one creator code per player every 30 days, a different one each time, never the same one twice.
// The last code entered is the player's current creator (kept for later: a share of sales once purchases are on, not built yet).
// Codes are made on /admin.html (tab Créateurs), nothing to publish. The code itself is not secret.
//
// Keys: creators          hash CODE -> {name, skin, on, at}
//       ccn:<CODE>        hash counters: all, new (account less than 7 days old when the code was entered), m:<yyyy-mm>
//       cc:<pid>          the player's last code {code, at}     cch:<pid>  set of the codes this player has used
//       ccl:<pid>         waiting time until the next code (30 days)
import { addCoins, CREATOR_SKINS } from './_coins.js';

export const CREATOR_COINS = 250, CREATOR_WAIT = 30 * 86400, NEW_ACCOUNT = 7 * 86400e3;
export const creatorCode = c => String(c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const parisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }).slice(0, 7);

export async function findCreator(redis, code) {
  const c = creatorCode(code); if (c.length < 3) return null;
  const [v] = await redis([['HGET', 'creators', c]]), o = json(v);
  return o && o.on ? { code: c, ...o } : null;
}

// Player `id` enters creator `c`'s code -> { coins, skin, dup, name } or { error, title }
// All in one step in the database, so a double tap or two phones can't use it twice.
const USE = `if redis.call('SISMEMBER',KEYS[2],ARGV[1])==1 then return -1 end
local w=redis.call('TTL',KEYS[1]) if w>0 then return w end
redis.call('SET',KEYS[1],ARGV[1],'EX',ARGV[2]) redis.call('SADD',KEYS[2],ARGV[1]) redis.call('SET',KEYS[3],ARGV[3])
redis.call('HINCRBY',KEYS[4],'all',1) redis.call('HINCRBY',KEYS[4],ARGV[4],1) if ARGV[5]=='1' then redis.call('HINCRBY',KEYS[4],'new',1) end
return 0`;
export async function useCreator(redis, id, me, c) {
  const fresh = me.at && Date.now() - me.at < NEW_ACCOUNT ? '1' : '0';
  const [r] = await redis([['EVAL', USE, '4', 'ccl:' + id, 'cch:' + id, 'cc:' + id, 'ccn:' + c.code, c.code, String(CREATOR_WAIT), JSON.stringify({ code: c.code, at: Date.now() }), 'm:' + parisMonth(), fresh]]);
  if (Number(r) === -1) return { title: 'Code already used', error: 'You have already used this creator\'s code. Each code works once per player.' };
  if (Number(r) > 0) return { title: 'One creator code per month', error: 'You can use another creator\'s code soon.', days: Math.max(1, Math.ceil(Number(r) / 86400)) };
  await addCoins(redis, id, CREATOR_COINS, 'creator:' + c.code);
  let dup = false;
  if (CREATOR_SKINS.includes(c.skin)) { const [n] = await redis([['SADD', 'own:' + id, c.skin]]); dup = !Number(n); }
  return { coins: CREATOR_COINS, creator: c.name, skin: CREATOR_SKINS.includes(c.skin) ? c.skin : null, dup };
}

// ---- Admin page ----
export async function listCreators(redis) {
  const [h] = await redis([['HGETALL', 'creators']]), out = [];
  for (let i = 0; h && i < h.length; i += 2) { const o = json(h[i + 1]); if (o) out.push({ code: h[i], ...o }); }
  if (!out.length) return [];
  const ns = await redis(out.map(c => ['HGETALL', 'ccn:' + c.code]));
  out.forEach((c, i) => { const a = ns[i] || [], n = {}; for (let j = 0; j < a.length; j += 2) n[a[j]] = Number(a[j + 1]) || 0; c.all = n.all || 0; c.fresh = n.new || 0; c.month = n['m:' + parisMonth()] || 0; });
  return out.sort((a, b) => b.all - a.all || b.at - a.at);
}
export async function saveCreator(redis, b) {
  const code = creatorCode(b.code), name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30);
  if (code.length < 3) return { error: 'Le code doit avoir 3 lettres ou chiffres au minimum.' };
  // These beginnings belong to the one-time codes
  if (/^(COIN|GEM|FLD)/.test(code)) return { error: 'Un code créateur ne peut pas commencer par COIN, GEM ou FLD.' };
  if (!name) return { error: 'Il manque le nom du créateur.' };
  if (b.skin && !CREATOR_SKINS.includes(b.skin)) return { error: 'Ce skin n\'existe pas.' };
  const [old] = await redis([['HGET', 'creators', code]]), o = json(old);
  if (o && b.fresh) return { error: 'Ce code existe déjà.' };
  await redis([['HSET', 'creators', code, JSON.stringify({ name, skin: b.skin || '', on: b.on === false ? 0 : 1, at: (o && o.at) || Date.now() })]]);
  return { ok: true };
}
