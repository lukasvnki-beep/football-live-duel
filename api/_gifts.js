// Coins and gems given by hand from the admin page (Dec 25, Lukas): Joueurs > Donner. Also takes back what was given by mistake.
// Keys:
//   gifts          last 200 moves, newest first: JSON {pid, c:'coins'|'gems', n, bal, at}. No name or email: names are read when shown
//   gft:<pid>      gifts the player hasn't seen yet: the app says so once (api/shop.js), 120 days
//   gftid:<rid>    this very tap was already done (a retry after a cut must not give twice), 1 day
// The move is also in the player's own history (coinlog / gemlog) as 'gift' or 'giftback'.
// Not counted in the "coins given" of the key numbers, like codes: they are not earned by playing.
// Premium pass given by hand (Dec 27, Lukas): 'gp' = 'a' in the season hash sp:<pid>:<YYYY-MM> (_season.js), this month and up to 2 more.
// 'a' instead of '1', so taking it back never touches a pass the player paid for or got with a code. In gifts and gft: {c:'prem', n: months, until}
import { seasonKey, parisMonth } from './_season.js';
import { isPremium } from './_plan.js';

export const GIFT_MAX = { coins: 100000, gems: 5000 };
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };

// In one step, so a balance can't go under zero while the player is spending
const MOVE = `if not redis.call('SET',KEYS[5],'1','NX','EX',86400) then return {'done',redis.call('GET',KEYS[1]) or '0'} end
local n=tonumber(ARGV[1]) local bal=tonumber(redis.call('GET',KEYS[1]) or '0')
if n<0 then n=-math.min(-n,math.max(0,bal)) end
if n==0 then redis.call('DEL',KEYS[5]) return {'empty',tostring(bal)} end
local now=redis.call('INCRBY',KEYS[1],string.format('%d',n))
redis.call('LPUSH',KEYS[2],string.format('{"n":%d,"why":"%s","at":%s}',n,n>0 and 'gift' or 'giftback',ARGV[3])) redis.call('LTRIM',KEYS[2],0,49)
local p=string.format('{"c":"%s","n":%d}',ARGV[2],n)
if n>0 then redis.call('RPUSH',KEYS[3],p) redis.call('EXPIRE',KEYS[3],10368000) else redis.call('RPUSHX',KEYS[3],p) end
redis.call('LPUSH',KEYS[4],string.format('{"pid":"%s","c":"%s","n":%d,"bal":%d,"at":%s}',ARGV[4],ARGV[2],n,now,ARGV[3])) redis.call('LTRIM',KEYS[4],0,199)
return {'ok',tostring(now),tostring(n)}`;

export async function giveGift(redis, b) {
  const pid = String(b.pid || ''), c = b.cur, n = Number(b.n), rid = String(b.rid || '');
  if (!/^[a-z0-9]{8}$/.test(pid) || !/^[a-z0-9]{8,40}$/.test(rid) || !Object.hasOwn(GIFT_MAX, c)) return { error: 'Demande incomplète.' };
  if (!Number.isInteger(n) || !n) return { error: 'Écris un nombre entier, plus grand que zéro.' };
  if (Math.abs(n) > GIFT_MAX[c]) return { error: `Maximum ${GIFT_MAX[c].toLocaleString('fr-FR')} ${c === 'gems' ? 'gemmes' : 'pièces'} à la fois.` };
  const [v] = await redis([['GET', 'pl:' + pid]]), p = json(v);
  if (!p) return { error: 'Ce joueur n\'existe plus.' };
  if (!(p.email || p.google || p.apple)) return { error: 'Ce joueur est un invité : il lui faut un compte.' };
  const [r] = await redis([['EVAL', MOVE, '5', c + ':' + pid, (c === 'gems' ? 'gemlog:' : 'coinlog:') + pid, 'gft:' + pid, 'gifts', 'gftid:' + rid, String(n), c, String(Date.now()), pid]]);
  if (r[0] === 'empty') return { error: 'Son solde est déjà à zéro.' };
  return { ok: true, bal: Number(r[1]) || 0, n: r[0] === 'ok' ? Number(r[2]) : n, again: r[0] === 'done' };
}

const PREM_MAX = 3;
const months = () => { const [y, m] = parisMonth().split('-').map(Number); return Array.from({ length: PREM_MAX }, (_, i) => new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7)); };
export const premKeys = pid => months().slice(1).map(m => seasonKey(pid, m)); // the months ahead, for "Delete my account"
// b.op: 'get' (what this player has), 'give' (b.n = months, this one included) or 'take' (only what was given here)
export async function givePremium(redis, b) {
  const pid = String(b.pid || ''), n = Number(b.n), ms = months(), key = m => seasonKey(pid, m);
  if (!/^[a-z0-9]{8}$/.test(pid) || !['get', 'give', 'take'].includes(b.op)) return { error: 'Demande incomplète.' };
  const [v, ...had] = await redis([['GET', 'pl:' + pid], ...ms.map(m => ['HGET', key(m), 'gp'])]), p = json(v);
  if (!p) return { error: 'Ce joueur n\'existe plus.' };
  if (!(p.email || p.google || p.apple)) return { error: 'Ce joueur est un invité : il lui faut un compte.' };
  let now = had, moved = 0;
  if (b.op === 'give') {
    if (!Number.isInteger(n) || n < 1 || n > PREM_MAX) return { error: 'Choisis une durée.' };
    // Kept until about 40 days after the month it is for, like the season itself
    const r = await redis(ms.slice(0, n).flatMap((m, i) => [['HSETNX', key(m), 'gp', 'a'], ['EXPIRE', key(m), String((70 + 31 * i) * 86400)]]));
    moved = r.filter((x, i) => i % 2 === 0 && x === 1).length; now = had.map((x, i) => x || (i < n ? 'a' : null));
  }
  if (b.op === 'take') {
    // Checked again inside the database: a pass bought at this very moment stays
    const TAKE = `local n=0 for i=1,#KEYS do if redis.call('HGET',KEYS[i],'gp')=='a' then redis.call('HDEL',KEYS[i],'gp') n=n+1 end end return n`;
    const [k] = await redis([['EVAL', TAKE, String(ms.length), ...ms.map(key)]]);
    moved = -k; now = had.map(x => x === 'a' ? null : x);
  }
  const last = now.reduce((a, x, i) => x ? i : a, -1), until = last < 0 ? '' : ms[last];
  if (moved) {
    const at = Date.now(), note = JSON.stringify({ c: 'prem', n: moved, until });
    await redis([['LPUSH', 'gifts', JSON.stringify({ pid, c: 'prem', n: moved, until, at })], ['LTRIM', 'gifts', '0', '199'],
      ...(moved > 0 ? [['RPUSH', 'gft:' + pid, note], ['EXPIRE', 'gft:' + pid, String(120 * 86400)]] : [['RPUSHX', 'gft:' + pid, note]])]);
  }
  // months: [{m, on, given}] given = can be taken back here. always = the test accounts of the stores
  return { ok: true, moved, until, always: isPremium(p), months: ms.map((m, i) => ({ m, on: !!now[i], given: now[i] === 'a' })) };
}

export async function listGifts(redis) {
  const [l] = await redis([['LRANGE', 'gifts', '0', '199']]), list = (l || []).map(json).filter(Boolean), ids = [...new Set(list.map(x => x.pid))];
  const [ps] = ids.length ? await redis([['MGET', ...ids.map(id => 'pl:' + id)]]) : [[]];
  const name = Object.fromEntries(ids.map((id, i) => { const p = json(ps[i]); return [id, p ? p.name || '(sans nom)' : '']; }));
  return { list: list.map(x => ({ ...x, name: name[x.pid] })), max: GIFT_MAX };
}

// What the player hasn't been told about yet, added up. Read once: LPOP takes it out at the same time.
export async function newGifts(redis, pid) {
  const [l] = await redis([['LPOP', 'gft:' + pid, '100']]); if (!l || !l.length) return null;
  const g = { coins: 0, gems: 0, prem: '' }; l.map(json).forEach(x => { if (x && x.c === 'prem') g.prem = x.n > 0 ? x.until : ''; else if (x && x.c in g) g[x.c] += Number(x.n) || 0; });
  g.coins = Math.max(0, g.coins); g.gems = Math.max(0, g.gems);
  return g.coins || g.gems || g.prem ? g : null;
}
