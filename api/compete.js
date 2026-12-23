// Competition: duel of the day, weekend tournaments, head-to-head records, live duels of friends (to watch),
// and country / city rankings. Shared logic and Redis keys are in api/_compete.js.
// All actions are POST {action, id, token, ...} (id/token = the player's profile key, as in api/league.js).
import { tokValid } from './_tok.js';
import { notify } from './_push.js';
import { checkGame, addGame } from './_plan.js';
import { filterText } from './_filter.js';
import { editProfile } from './_profile.js';
import {
  clean, okCode, newCode, bigLeague, parisDay, citySlug, locKeys, getDotd, proposeDotd, dotdBoard, payDotd,
  loadTour, advanceTour, ROUND_NAMES, TOUR_PRIZES, DOTD_PRIZES,
} from './_compete.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const okId = c => /^[a-z0-9]{8}$/.test(String(c || ''));
const isAccount = p => !!(p && (p.email || p.google || p.apple));
async function auth(id, token) {
  if (!okId(id) || !token) return null;
  const [v] = await redis([['GET', 'pl:' + id]]);
  if (!v) return null; const p = JSON.parse(v);
  return (await tokValid(redis, id, p, token)) ? p : null;
}
const pairs = a => { const o = []; for (let i = 0; a && i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
const SIGNIN = { error: 'Sign in first.', signin: true };
const TTL10 = String(10 * 86400);
// Join a tournament: at most 8 players, each once
const JOIN = "if redis.call('HEXISTS',KEYS[1],ARGV[1])==1 then return 2 end if redis.call('HLEN',KEYS[1])>=8 then return 0 end redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]) return 1";

function fxIn(R) {
  const fx = (R && R.fx) || {}, ko = Date.parse(String(fx.kickoff || ''));
  if (!/^\d{1,9}$/.test(String(fx.apiId || '')) || !bigLeague(Number(fx.leagueId)) || !ko) return null;
  const teams = {};
  for (const [k, t] of Object.entries(R.teams || {}).slice(0, 2)) teams[clean(k, 12)] = { name: clean(t && t.name, 60), short: clean(t && t.short, 4), color: clean(t && t.color, 30) };
  return { teams, fx: { id: 'r' + Number(fx.apiId), apiId: Number(fx.apiId), kind: 'real', home: clean(fx.home, 12), away: clean(fx.away, 12), comp: clean(fx.comp, 80), leagueId: Number(fx.leagueId), kickoff: new Date(ko).toISOString(),
    homeTeam: { id: Number(fx.homeTeam && fx.homeTeam.id) || 0, name: clean(fx.homeTeam && fx.homeTeam.name, 60) }, awayTeam: { id: Number(fx.awayTeam && fx.awayTeam.id) || 0, name: clean(fx.awayTeam && fx.awayTeam.name, 60) } } };
}
// A tournament as the app shows it
async function tourView(L, me) {
  const { t, players } = L;
  const pl = Object.entries(players).map(([id, p]) => ({ id, name: p.name, elo: p.elo || 1000 })).sort((a, b) => b.elo - a.elo);
  const out = { code: t.code, name: t.name, by: t.byName, pub: !!t.pub, status: t.status, r: t.r || 0, champ: t.champ || null,
    rounds: t.rounds.map((R, i) => ({ name: ROUND_NAMES[i], fx: R.fx, teams: R.teams })), players: pl, n: pl.length, joined: !!(me && players[me]), mine: me === t.by,
    bracket: t.bracket || null, win: t.win || null, duels: t.duels || null, prizes: TOUR_PRIZES };
  // Scores of finished duels
  if (t.duels) {
    const codes = t.duels.flat().filter(Boolean);
    if (codes.length) {
      const [vals] = await redis([['MGET', ...codes.map(c => 'duel:' + c + ':final')]]);
      out.tot = {}; codes.forEach((c, i) => { if (vals[i]) { try { out.tot[c] = JSON.parse(vals[i]).tot; } catch (e) {} } });
    }
  }
  return out;
}
const summary = (L, me) => ({ code: L.t.code, name: L.t.name, by: L.t.byName, pub: !!L.t.pub, status: L.t.status, n: Object.keys(L.players).length, ko: L.t.rounds[0].fx.kickoff, joined: !!(me && L.players[me]), champ: L.t.champ || null,
  champName: L.t.champ && L.players[L.t.champ] ? L.players[L.t.champ].name : null });

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Online play is not set up yet.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const me = b.id ? await auth(b.id, b.token) : null, id = me ? String(b.id) : null;

    // ---- Duel of the day: the day's biggest match on top, with the board of everyone who played it online ----
    if (b.action === 'dotd') {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || '')) ? String(b.day) : parisDay();
      let d = await getDotd(redis, day);
      if (!d && b.cand && day === parisDay()) d = await proposeDotd(redis, day, b.cand);
      if (!d) return res.status(200).json({ dotd: null });
      await payDotd(redis, parisDay(Date.now() - 86400e3)).catch(() => {});
      await payDotd(redis, day).catch(() => {});
      return res.status(200).json({ dotd: d, board: await dotdBoard(redis, d, id), prizes: DOTD_PRIZES });
    }

    if (!me) return res.status(403).json({ error: 'Profile not found.' });

    // ---- Friends: head-to-head record, and the online duel they are playing now (to watch it) ----
    if (b.action === 'friends') {
      const [fr, h] = await redis([['SMEMBERS', 'fr:' + id], ['HGETALL', 'h2h:' + id]]);
      const h2h = {};
      for (const [k, v] of pairs(h)) { const [o, r] = k.split(':'); if (!okId(o) || !'wdl'.includes(r)) continue; (h2h[o] = h2h[o] || { w: 0, d: 0, l: 0 })[r] = Number(v) || 0; }
      const ids = (fr || []).filter(okId).slice(0, 60), live = {};
      if (ids.length) {
        const sets = await redis(ids.map(f => ['SMEMBERS', 'my:' + f]));
        const cand = [];
        ids.forEach((f, n) => (sets[n] || []).filter(okCode).slice(-10).forEach(c => cand.push([f, c])));
        if (cand.length) {
          const [vals] = await redis([['MGET', ...cand.flatMap(([, c]) => ['duel:' + c + ':meta', 'duel:' + c + ':final', 'duel:' + c + ':p0', 'duel:' + c + ':p1'])]]);
          cand.forEach(([f, c], n) => {
            const [m, fin, p0, p1] = vals.slice(4 * n, 4 * n + 4);
            if (!m || fin || !p0 || !p1) return;
            const M = JSON.parse(m), a = JSON.parse(p0), o = JSON.parse(p1);
            if (!a.ready || !o.ready || (M.max || 2) > 2) return;
            const ko = Date.parse(M.fx.kickoff || '') || M.created;
            if (Date.now() < ko - 10 * 60e3 || Date.now() - ko > 3 * 3600e3) return;   // only around and during the match
            const t = M.teams || {}, nm = x => (t[x] && t[x].name) || x;
            if (!live[f] || live[f].ko < ko) live[f] = { code: c, title: nm(M.fx.home) + ' vs ' + nm(M.fx.away), vs: (a.pid === f ? o : a).name || '', ko };
          });
        }
      }
      return res.status(200).json({ h2h, live });
    }

    // ---- Country / city ranking ----
    if (b.action === 'setloc') {
      const cc = String(b.country || '').toUpperCase();
      // From the first-launch screen (Dec 7): only fills an empty country, never changes one already set
      if (b.ifEmpty && me.country) return res.status(200).json({ ok: true, country: me.country, city: me.city || '' });
      const nxt = { country: /^[A-Z]{2}$/.test(cc) ? cc : '', city: /^[A-Z]{2}$/.test(cc) ? filterText(clean(b.city, 30)) : '' };
      const old = locKeys(me), now = locKeys(nxt), elo = me.elo || 1000;
      me.country = nxt.country; me.city = nxt.city;
      // Only players with ranked duels go in the local boards (same as the world Elo list)
      const [inWorld] = await redis([['ZSCORE', 'lb:elo', id]]);
      if (!await editProfile(redis, id, p => { p.country = nxt.country; p.city = nxt.city; })) return res.status(403).json({ error: 'Please sign in again.' });
      const zs = [...old.filter(k => !now.includes(k)).map(k => ['ZREM', k, id]), ...(inWorld != null ? now.map(k => ['ZADD', k, String(elo), id]) : [])];
      if (zs.length) await redis(zs);
      return res.status(200).json({ ok: true, country: me.country, city: me.city });
    }
    if (b.action === 'rank') {
      const geo = { country: String(req.headers['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2), city: (() => { try { return decodeURIComponent(String(req.headers['x-vercel-ip-city'] || '')).slice(0, 30); } catch (e) { return ''; } })() };
      const [cK, ciK] = [me.country ? 'lb:elo:cc:' + me.country : null, me.country && me.city ? 'lb:elo:ci:' + me.country + ':' + citySlug(me.city) : null];
      const k = b.scope === 'city' ? ciK : b.scope === 'country' ? cK : 'lb:elo';
      if (!k) return res.status(200).json({ scope: b.scope, top: [], loc: { country: me.country || '', city: me.city || '' }, geo });
      const [top, rk] = await redis([['ZREVRANGE', k, '0', '19', 'WITHSCORES'], ['ZREVRANK', k, id]]);
      const ps = pairs(top);
      let list = [];
      if (ps.length) {
        const [vals] = await redis([['MGET', ...ps.map(([p]) => 'pl:' + p)]]);
        list = ps.map(([p, s], n) => { let x = {}; try { x = JSON.parse(vals[n]) || {}; } catch (e) {} return { id: p, name: x.name || 'Player', elo: Number(s), w: x.w || 0, d: x.d || 0, l: x.l || 0, streak: x.streak || 0, city: x.city || '', lvl: x.lvl || 1 }; });
      }
      return res.status(200).json({ scope: b.scope, top: list, rank: rk == null ? null : rk + 1, loc: { country: me.country || '', city: me.city || '' }, geo });
    }

    // ---- Weekend tournaments ----
    if (b.action === 'tours') {
      const now = Date.now();
      const [mine, open, iv] = await redis([['SMEMBERS', 'tmy:' + id], ['ZRANGEBYSCORE', 'tours:open', String(now + 45 * 60e3), '+inf', 'LIMIT', '0', '20'], ['HGETALL', 'tinv:' + id]]);
      const invs = pairs(iv).filter(([c]) => okCode(c)).map(([c, v]) => { try { return { code: c, ...JSON.parse(v) }; } catch (e) { return null; } }).filter(Boolean);
      const codes = [...new Set([...(mine || []), ...(open || []), ...invs.map(x => x.code)])].filter(okCode).slice(0, 30);
      const list = [];
      for (const c of codes) {
        const L = (mine || []).includes(c) ? (await advanceTour(redis, c).catch(() => null)) || await loadTour(redis, c) : await loadTour(redis, c);
        if (L) list.push({ ...summary(L, id), inv: (invs.find(x => x.code === c) || {}).name || null });
      }
      return res.status(200).json({ tours: list.sort((x, y) => (y.joined - x.joined) || (x.ko < y.ko ? -1 : 1)) });
    }
    if (b.action === 'tour') {
      const code = String(b.code || '');
      if (!okCode(code)) return res.status(400).json({ error: 'Invalid tournament.' });
      const L = (await advanceTour(redis, code).catch(() => null)) || await loadTour(redis, code);
      if (!L) return res.status(404).json({ error: 'This tournament does not exist or has ended.' });
      return res.status(200).json({ tour: await tourView(L, id) });
    }
    if (b.action === 'tcreate' || b.action === 'tjoin') {
      if (!isAccount(me)) return res.status(401).json(SIGNIN);
      let code = String(b.code || '');
      if (b.action === 'tcreate') {
        const rounds = (Array.isArray(b.rounds) ? b.rounds : []).slice(0, 3).map(fxIn);
        if (rounds.length !== 3 || rounds.some(x => !x)) return res.status(400).json({ error: 'Pick a big match for each round.' });
        const ko = rounds.map(R => Date.parse(R.fx.kickoff)), now = Date.now();
        if (ko[0] - now < 50 * 60e3) return res.status(400).json({ error: 'The first match starts too soon. Pick a later one.' });
        if (ko[2] - now > 6 * 86400e3) return res.status(400).json({ error: 'Pick matches of this weekend.' });
        if (ko[1] - ko[0] < 150 * 60e3 || ko[2] - ko[1] < 150 * 60e3) return res.status(400).json({ error: 'Each round needs a match that starts at least 2 h 30 after the one before.' });
        const stop = await checkGame(redis, id, me);
        if (stop) return res.status(402).json({ error: stop, limit: true });
        code = newCode();
        const t = { code, name: filterText(clean(b.name, 24)) || ((me.name || 'Player') + "'s Cup"), by: id, byName: me.name || 'Player', at: now, pub: !!b.pub, status: 'open', rounds };
        await redis([['SET', 'tour:' + code, JSON.stringify(t), 'EX', TTL10], ['SADD', 'tours:act', code], ...(t.pub ? [['ZADD', 'tours:open', String(ko[0]), code]] : [])]);
      } else {
        if (!okCode(code)) return res.status(400).json({ error: 'Invalid tournament.' });
        const L = await loadTour(redis, code);
        if (!L) return res.status(404).json({ error: 'This tournament does not exist or has ended.' });
        if (L.players[id]) return res.status(200).json({ tour: await tourView(L, id) });
        if (L.t.status !== 'open' || Date.now() > Date.parse(L.t.rounds[0].fx.kickoff) - 45 * 60e3) return res.status(409).json({ error: 'This tournament has already started.' });
        const stop = await checkGame(redis, id, me);
        if (stop) return res.status(402).json({ error: stop, limit: true });
      }
      const [ok] = await redis([['EVAL', JOIN, '1', 'tour:' + code + ':pl', id, JSON.stringify({ name: me.name || 'Player', elo: me.elo || 1000, at: Date.now() })]]);
      if (!ok) return res.status(409).json({ error: 'This tournament is full (8 players).' });
      if (ok === 1) await addGame(redis, id, me);
      const [n] = await redis([['HLEN', 'tour:' + code + ':pl'], ['EXPIRE', 'tour:' + code + ':pl', TTL10], ['SADD', 'tmy:' + id, code], ['EXPIRE', 'tmy:' + id, TTL10], ['HDEL', 'tinv:' + id, code]]);
      if (Number(n) >= 8) await redis([['ZREM', 'tours:open', code]]);
      return res.status(200).json({ tour: await tourView(await loadTour(redis, code), id) });
    }
    if (b.action === 'tleave') {
      const code = String(b.code || '');
      const L = okCode(code) && await loadTour(redis, code);
      if (!L) return res.status(404).json({ error: 'This tournament does not exist or has ended.' });
      if (L.t.status !== 'open') return res.status(409).json({ error: 'The tournament has started: you can\'t leave now.' });
      await redis([['HDEL', 'tour:' + code + ':pl', id], ['SREM', 'tmy:' + id, code], ...(L.t.pub ? [['ZADD', 'tours:open', String(Date.parse(L.t.rounds[0].fx.kickoff)), code]] : [])]);
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'tinvite') {
      const code = String(b.code || ''), to = String(b.to || '');
      if (!okCode(code) || !okId(to)) return res.status(400).json({ error: 'Invalid invite.' });
      const [isFr] = await redis([['SISMEMBER', 'fr:' + id, to]]);
      if (!isFr) return res.status(403).json({ error: 'You can only invite your friends.' });
      const L = await loadTour(redis, code);
      if (!L || L.t.status !== 'open') return res.status(409).json({ error: 'This tournament has already started.' });
      await redis([['HSET', 'tinv:' + to, code, JSON.stringify({ name: me.name || 'Player', at: Date.now() })], ['EXPIRE', 'tinv:' + to, TTL10]]);
      await notify(redis, [to], 'tourinv', { a: me.name || 'Player', b: L.t.name }, { h: '#tour-' + code }).catch(() => {});
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'tdecline') {
      const code = String(b.code || '');
      if (okCode(code)) await redis([['HDEL', 'tinv:' + id, code]]);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    return res.status(502).json({ error: 'The server had a problem. Try again in a moment.' });
  }
}
