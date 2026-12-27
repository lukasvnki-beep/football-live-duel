// Player profiles, friends and rankings for online duels (same Upstash Redis as the duels).
// Keys (no expiry):
//   pl:<id>      JSON {name, tok (hashed), w, d, l, streak, best, pts, games, at}
//   fr:<id>      set of friend ids
//   lb:wins      sorted set: wins per player
//   lb:elo       sorted set: Elo rating per player (global top list, online 1v1 duels between accounts)
//   frq:<id>     hash: friend requests waiting for this player (from id -> time)
//   inv:<id>     hash: duel invites from friends waiting for this player (duel code -> {from, name, title, at}), 3 days, over at kickoff
//   can:<id>     hash: duels the other player cancelled, to tell this player (duel code -> {by, fx, teams, at}, written by api/duel.js)
import { tokValid } from './_tok.js';
import { notify } from './_push.js';
import { editProfile } from './_profile.js';
import crypto from 'node:crypto';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const hashTok = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const okId = c => /^[a-z0-9]{8}$/.test(String(c || ''));
const newId = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (const x of crypto.randomBytes(8)) s += a[x % a.length]; return s; };
const pub = (id, p) => p && { id, name: p.name, w: p.w || 0, d: p.d || 0, l: p.l || 0, streak: p.streak || 0, best: p.best || 0, pts: p.pts || 0, games: p.games || 0, elo: p.elo || 1000, eloLast: p.eloLast || 0, lvl: p.lvl || 1, cc: /^[A-Z]{2}$/.test(p.country || '') ? p.country : '' };

const regs = new Map();
function limited(ip) { const now = Date.now(); let v = regs.get(ip); if (!v || now - v.start > 3600e3) { v = { start: now, count: 0 }; regs.set(ip, v); } v.count++; if (regs.size > 5000) regs.clear(); return v.count > 200; } // high: many phones share one address (4G operators, bars)

async function getMany(ids) {
  if (!ids.length) return [];
  const [vals] = await redis([['MGET', ...ids.map(i => 'pl:' + i)]]);
  return ids.map((id, n) => vals[n] ? pub(id, JSON.parse(vals[n])) : null).filter(Boolean);
}
const friendSig = id => crypto.createHmac('sha256', String(TOKEN || 'x') + ':friend').update(String(id)).digest('hex').slice(0, 12);
const isAccount = p => !!(p && (p.email || p.google || p.apple));
const INV_TTL = 3 * 24 * 3600;
// Friend requests and duel invites waiting for this player. Invites whose duel expired or is already full (also by this player: then it is under My duels) are dropped.
// The red number on the iPhone app icon: friend requests + duel challenges waiting (the app lowers it once seen)
async function waiting(id) {
  const [a, b] = await redis([['HLEN', 'frq:' + id], ['HLEN', 'inv:' + id]]).catch(() => [0, 0]);
  return Math.min(99, (Number(a) || 0) + (Number(b) || 0));
}
async function inbox(id) {
  const [rq, iv, cn] = await redis([['HGETALL', 'frq:' + id], ['HGETALL', 'inv:' + id], ['HGETALL', 'can:' + id]]);
  const pairs = a => { const o = []; for (let i = 0; a && i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const reqIds = pairs(rq).map(([k]) => k).filter(okId).slice(0, 50);
  const reqs = await getMany(reqIds);
  let invs = pairs(iv).filter(([c]) => okId(c)).map(([c, v]) => { try { return { code: c, ...JSON.parse(v) }; } catch (e) { return null; } }).filter(Boolean);
  if (invs.length) {
    const [vals] = await redis([['MGET', ...invs.flatMap(x => ['duel:' + x.code + ':meta', 'duel:' + x.code + ':p1', 'duel:' + x.code + ':final'])]]);
    const gone = [];
    invs = invs.filter((x, n) => {
      const m = vals[3 * n] ? JSON.parse(vals[3 * n]) : null, ko = m ? Date.parse(m.fx.kickoff || '') : 0;
      const late = m && !vals[3 * n + 1] && ko > 0 && (m.created || 0) <= ko && Date.now() > ko; // not accepted before kickoff
      const ok = m && !late && !vals[3 * n + 2] && !vals[3 * n + 1];
      if (!ok) gone.push(x.code);
      return ok;
    });
    if (gone.length) await redis([['HDEL', 'inv:' + id, ...gone]]);
  }
  // Cancelled duels: worth telling only while the match hasn't started
  const cans = [], old = [];
  for (const [c, v] of pairs(cn)) { let g = null; try { g = JSON.parse(v); } catch (e) {} if (g && okId(c) && Date.parse(g.fx.kickoff) > Date.now()) cans.push({ code: c, ...g }); else old.push(c); }
  if (old.length) await redis([['HDEL', 'can:' + id, ...old]]);
  return { reqs, invs: invs.sort((a, b) => b.at - a.at), cans: cans.sort((a, b) => b.at - a.at) };
}
async function makeFriends(a, b) { await redis([['SADD', 'fr:' + a, b], ['SADD', 'fr:' + b, a], ['HDEL', 'frq:' + a, b], ['HDEL', 'frq:' + b, a]]); }

async function auth(id, token) {
  if (!okId(id) || !token) return null;
  const [v] = await redis([['GET', 'pl:' + id]]);
  if (!v) return null; const p = JSON.parse(v);
  return (await tokValid(redis, id, p, token)) ? p : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Online play is not set up yet.' });
  try {
    if (req.method === 'GET') {
      const me = await auth(String(req.query.id || ''), req.query.token);
      if (!me) return res.status(403).json({ error: 'Profile not found.' });
      const id = String(req.query.id);
      const [fr, top, rk] = await redis([['SMEMBERS', 'fr:' + id], ['ZREVRANGE', 'lb:elo', '0', '19'], ['ZREVRANK', 'lb:elo', id]]);
      const friends = await getMany([id, ...(fr || []).slice(0, 100)]);
      const topList = await getMany(top || []);
      // Dec 20: each player's avatar look, for the small heads in the rankings (av:<pid>, set in the changing room)
      const avIds = [...new Set([...friends, ...topList].map(p => p.id))];
      if (avIds.length) {
        const [avs] = await redis([['MGET', ...avIds.map(i => 'av:' + i)]]);
        const look = {}; avIds.forEach((i, n) => { try { if (avs[n]) look[i] = JSON.parse(avs[n]); } catch (e) {} });
        for (const p of [...friends, ...topList]) if (look[p.id]) p.av = look[p.id];
      }
      const box = await inbox(id);
      return res.status(200).json({ fs: friendSig(id), me: { ...pub(id, me), rank: rk == null ? null : rk + 1, trophies: (me.trophies || []).slice(0, 20), country: me.country || '', city: me.city || '' }, friends, top: topList, email: me.email || '', google: !!me.google, apple: !!me.apple, uname: me.uname || '', data: me.data || null, ...box });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    if (b.action === 'register') {
      if (limited(ip)) return res.status(429).json({ error: 'Too many new profiles. Try again later.' });
      const id = newId(), token = crypto.randomBytes(18).toString('hex');
      const p = { name: clean(b.name, 14) || 'Player', tok: hashTok(token), w: 0, d: 0, l: 0, streak: 0, best: 0, pts: 0, games: 0, at: Date.now() };
      await redis([['SET', 'pl:' + id, JSON.stringify(p), 'NX']]);
      return res.status(200).json({ id, token, me: pub(id, p) });
    }
    const me = await auth(b.id, b.token);
    if (!me) return res.status(403).json({ error: 'Profile not found.' });
    if (b.action === 'rename') {
      // Accounts with a username keep it as their name (change it with the username screen)
      if (me.uname) return res.status(200).json({ me: pub(b.id, me) });
      const nm = clean(b.name, 14) || me.name;
      const p = await editProfile(redis, b.id, x => { if (x.uname) return false; x.name = nm; if (x.data) x.data.name = nm; });
      return res.status(200).json({ me: pub(b.id, p || me) });
    }
    // Somebody opened a player's own invite link (#friend-<id>-<sig>): friends at once, the owner of the link agreed by
    // sharing it. Without the right signature (Dec 23) it is a normal friend request: ids are visible in the rankings.
    if (b.action === 'addfriend' && b.sig !== friendSig(String(b.code || ''))) { b.action = 'request'; b.to = b.code; }
    if (b.action === 'addfriend') {
      const code = String(b.code || '').toLowerCase().trim();
      if (!okId(code) || code === b.id) return res.status(400).json({ error: 'That friend code is not valid.' });
      const [exists] = await redis([['EXISTS', 'pl:' + code]]);
      if (!exists) return res.status(404).json({ error: 'No player has that friend code.' });
      await makeFriends(b.id, code);
      return res.status(200).json({ ok: true, friends: true });
    }
    if (b.action === 'inbox') return res.status(200).json(await inbox(b.id));
    // Friend request: by friend code, from the ranking, or to the other player of an online duel you are in
    if (b.action === 'request') {
      if (!isAccount(me)) return res.status(401).json({ error: 'Sign in to add friends.', signin: true });
      let to = String(b.to || '').toLowerCase().trim();
      if (b.duel) {
        const dc = String(b.duel), seat = Number(b.seat);
        if (!okId(dc) || !(seat >= 0 && seat < 4)) return res.status(400).json({ error: 'Invalid duel.' });
        const [seats] = await redis([['MGET', ...[0, 1, 2, 3].map(n => 'duel:' + dc + ':p' + n)]]);
        const ps = seats.map(x => x ? JSON.parse(x) : null);
        if (!ps.some(p => p && p.pid === b.id)) return res.status(403).json({ error: 'You are not a player in this duel.' });
        to = ps[seat] && ps[seat].pid || '';
      }
      if (!okId(to) || to === b.id) return res.status(400).json({ error: 'That friend code is not valid.' });
      const [exists, isFr, theyAsked, n] = await redis([['EXISTS', 'pl:' + to], ['SISMEMBER', 'fr:' + b.id, to], ['HEXISTS', 'frq:' + b.id, to], ['HLEN', 'frq:' + to]]);
      if (!exists) return res.status(404).json({ error: 'No player has that friend code.' });
      if (isFr) return res.status(200).json({ already: true });
      if (theyAsked) { await makeFriends(b.id, to); return res.status(200).json({ friends: true }); }
      if (n >= 100) return res.status(429).json({ error: 'This player has too many friend requests waiting.' });
      const [fresh] = await redis([['HSET', 'frq:' + to, b.id, String(Date.now())]]);
      if (fresh) await notify(redis, [to], 'friend', { a: me.name || 'Player' }, { h: '#friends' }, { badge: await waiting(to) }).catch(() => {});
      return res.status(200).json({ sent: true });
    }
    if (b.action === 'accept' || b.action === 'decline') {
      const from = String(b.from || '');
      if (!okId(from)) return res.status(400).json({ error: 'Invalid request.' });
      const [had] = await redis([['HDEL', 'frq:' + b.id, from]]);
      if (b.action === 'accept' && had) { const [ex] = await redis([['EXISTS', 'pl:' + from]]); if (ex) await makeFriends(b.id, from); }
      return res.status(200).json({ ok: true, ...(await inbox(b.id)) });
    }
    // Invite a friend to your online duel: it waits in their app until they open it, decline it, or the duel is full
    if (b.action === 'invite') {
      const to = String(b.to || ''), dc = String(b.duel || '');
      if (!okId(to) || !okId(dc)) return res.status(400).json({ error: 'Invalid invite.' });
      const [isFr, meta, p0, p1] = await redis([['SISMEMBER', 'fr:' + b.id, to], ['GET', 'duel:' + dc + ':meta'], ['GET', 'duel:' + dc + ':p0'], ['GET', 'duel:' + dc + ':p1']]);
      if (!isFr) return res.status(403).json({ error: 'You can only invite your friends.' });
      if (!meta) return res.status(404).json({ error: 'This duel does not exist or has expired.' });
      if (!p0 || JSON.parse(p0).pid !== b.id) return res.status(403).json({ error: 'Only the player who made the duel can invite.' });
      if (p1) return res.status(409).json({ error: 'Your friend already joined.' });
      const m = JSON.parse(meta), t = m.teams || {}, nm = x => (t[x] && t[x].name) || x;
      const inv = { from: b.id, name: me.name || 'Player', title: nm(m.fx.home) + ' vs ' + nm(m.fx.away), kickoff: m.fx.kickoff || '', at: Date.now() };
      const [fresh] = await redis([['HSET', 'inv:' + to, dc, JSON.stringify(inv)], ['EXPIRE', 'inv:' + to, String(INV_TTL)]]);
      if (fresh) await notify(redis, [to], 'invite', { a: inv.name, b: inv.title }, { h: '#duel-' + dc }, { badge: await waiting(to) }).catch(() => {});
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'dropinv') {
      const dc = String(b.duel || '');
      if (okId(dc)) await redis([['HDEL', 'inv:' + b.id, dc]]);
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'dropcan') {
      const dc = String(b.duel || '');
      if (okId(dc)) await redis([['HDEL', 'can:' + b.id, dc]]);
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'unfriend') {
      const code = String(b.code || '');
      if (okId(code)) await redis([['SREM', 'fr:' + b.id, code], ['SREM', 'fr:' + code, b.id]]);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    return res.status(502).json({ error: 'The server had a problem. Try again in a moment.' });
  }
}
