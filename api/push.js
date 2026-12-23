// Push notifications: phones register here, and a timer calls the 'tick' every minute.
//   POST {action:'register', id, token, dev, lang}   this phone (signed in) wants notifications; dev = APNs device token
//   POST {action:'unregister', id, token, dev}       sign out / notifications turned off on this phone
//   POST {action:'prefs', id, token, off, daily, no}  on/off for this account, the daily "big games" message, and the types switched off (PUSH_TYPES in _push.js)
//   POST {action:'follow', id, token, fx, ko, title, on}  lineup alert for one match (fx = API-Football fixture id)
//   POST {action:'latoken', id, token, code, lat, lang}   push address of this phone's Live Activity for an online duel (iPhone)
//   GET  ?job=tick&key=<PUSH_CRON_KEY>               called every minute by a free timer (cron-job.org), see README
// The tick sends: "kick-off in 15 min" for online duels, goals and assists of your players (from API-Football),
// and once a day at 10:00 Paris time "big games today" (same big-match rule as the app's match list).
// Lead changes, final results, duel invites and friend requests are sent straight from api/duel.js and api/league.js.
//
// Redis keys used here:
//   pt:<pid>        set of "<lang>|<device token>" (max 5 phones)
//   pp:<pid>        notification preferences {off, daily, no:[types]}
//   pall            set of profile ids with at least one phone (for the daily message)
//   pq:ko           sorted set: online duel code -> kickoff time (ms), added in api/duel.js
//   pn:<...>        "already sent" marks so nothing is sent twice
//   pq:lu           sorted set: fixture id -> kickoff (ms), matches someone wants a lineup alert for
//   lf:<fx>         set of profile ids that want the lineup alert for this fixture; lft:<fx> = "Home – Away"
//   lfm:<pid>       set of fixture ids this account follows (so the app shows the bell on any phone)
//   la:<code>, la:<code>:st   Live Activity push addresses per seat + last reported duel scores (see api/_push.js)
import crypto from 'node:crypto';
import { tokValid } from './_tok.js';
import { notify, PUSH_TYPES, pushOn, apnsOn, fcmOn, FCM_TOKEN, laPush } from './_push.js';
import { competeTick } from './_compete.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const CRON_KEY = (process.env.PUSH_CRON_KEY || '').trim();
const API_KEY = process.env.API_FOOTBALL_KEY || '';
const RELAY = process.env.API_RELAY_URL || '';
const BASE = RELAY ? RELAY.replace(/\/?$/, '/') : 'https://v3.football.api-sports.io/';

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
async function football(path, q) {
  const r = await fetch(BASE + path + '?' + new URLSearchParams(q), { headers: { 'x-apisports-key': API_KEY } });
  if (!r.ok) throw new Error('api ' + r.status);
  const b = await r.json();
  return Array.isArray(b.response) ? b.response : [];
}
const okId = v => /^[a-z0-9]{8}$/.test(String(v || ''));
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
async function auth(id, token) {
  if (!okId(id) || !token) return null;
  const [v] = await redis([['GET', 'pl:' + id]]);
  if (!v) return null;
  const p = JSON.parse(v);
  return (p.email || p.google || p.apple) && await tokValid(redis, id, p, token) ? p : null;
}

// ---------- the minute timer ----------
const BIG5 = [39, 140, 135, 78, 61];
const DOMESTIC_CUPS = new Set([45, 48, 528, 143, 556, 137, 547, 81, 529, 66, 526]);
const EURO_CUPS = new Set([2, 3, 848, 531]);
const parisDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const parisHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hour12: false }).format(new Date()));

async function teamNames(code) {
  const [meta, p0, p1, ff] = await redis([['MGET', 'duel:' + code + ':meta', 'duel:' + code + ':p0', 'duel:' + code + ':p1', 'duel:' + code + ':ff']]).then(r => r[0]);
  if (!meta || ff) return null; // gone, or abandoned: no more messages about it
  const m = JSON.parse(meta), t = m.teams || {}, nm = x => (t[x] && t[x].name) || x;
  return { m, title: nm(m.fx.home) + ' – ' + nm(m.fx.away), p: [p0, p1].map(x => x ? JSON.parse(x) : null) };
}

async function kickoffSoon(now, log) {
  const codes = await redis([['ZRANGEBYSCORE', 'pq:ko', String(now + 5 * 60e3), String(now + 16 * 60e3)]]).then(r => r[0] || []);
  for (const code of codes.slice(0, 50)) {
    const [first] = await redis([['SET', 'pn:' + code + ':soon', '1', 'EX', '86400', 'NX']]);
    if (!first) continue;
    const d = await teamNames(code);
    if (!d || !d.p[0] || !d.p[1]) continue;
    for (const s of [0, 1]) log.soon += await notify(redis, [d.p[s].pid], 'soon', { a: d.title, b: d.p[1 - s].name || '' }, { h: '#duel-' + code });
  }
}

// Who holds which footballer now in a duel: the picks, then the trades (swaps) in order
async function holders(code, p) {
  const [powers] = await redis([['LRANGE', 'duel:' + code + ':powers', '0', '-1']]);
  const own = p.map(x => new Set((x && x.picks) || []));
  for (const s of (powers || []).map(x => JSON.parse(x))) if (s.type === 'swap' && own[s.owner]) { own[s.owner].delete(s.out); own[s.owner].add(s.in); }
  return own;
}

async function liveGoals(now, log) {
  if (!API_KEY) return;
  // Online duels whose match kicked off in the last 2 h 30
  const codes = await redis([['ZRANGEBYSCORE', 'pq:ko', String(now - 150 * 60e3), String(now)]]).then(r => r[0] || []);
  if (!codes.length) return;
  const byFx = new Map();
  for (const code of codes.slice(0, 200)) {
    const d = await teamNames(code);
    if (!d || !d.p[0] || !d.p[1] || !d.p[0].ready || !d.p[1].ready || (d.m.max || 2) > 2) continue;
    const fx = d.m.fx.apiId; if (!byFx.has(fx)) byFx.set(fx, []);
    byFx.get(fx).push({ code, d });
  }
  for (const [fx, duels] of [...byFx].slice(0, 20)) {
    let f; try { f = (await football('fixtures', { id: String(fx) }))[0]; } catch (e) { continue; }
    if (!f) continue;
    log.fixtures++;
    const score = `${f.teams.home.name} ${f.goals.home ?? 0}–${f.goals.away ?? 0} ${f.teams.away.name}`;
    const goals = (f.events || []).filter(e => e.type === 'Goal' && e.detail !== 'Missed Penalty' && e.detail !== 'Own Goal' && !/shoot-?out/i.test(e.comments || '') && e.player && e.player.id);
    for (const { code } of duels) await laTick(code, f, log).catch(() => {});
    for (const { code, d } of duels) {
      const own = await holders(code, d.p);
      for (const e of goals) {
        const k = `${e.time.elapsed}${e.time.extra ? '+' + e.time.extra : ''}:${e.player.id}`;
        for (const [kind, who] of [['goal', e.player], ['assist', e.assist]]) {
          if (!who || !who.id) continue;
          const s = own.findIndex(set => set.has('p' + who.id));
          if (s < 0) continue;
          const [first] = await redis([['SET', `pn:${code}:${kind}:${k}`, '1', 'EX', '86400', 'NX']]);
          if (first) log[kind] += await notify(redis, [d.p[s].pid], kind, { a: who.name || '', b: score }, { h: '#duel-' + code });
        }
      }
    }
  }
}

// Live Activities (iPhone, Dec 14): move the match minute and score even when both apps are closed,
// and end them at full time. The duel points are the last ones a phone reported (they are worked out on the phones).
const FIN = new Set(['FT', 'AET', 'PEN']);
async function laTick(code, f, log) {
  const [n, sv, fin] = await redis([['HLEN', 'la:' + code], ['GET', 'la:' + code + ':st'], ['GET', 'duel:' + code + ':final']]);
  if (!n) return;
  let st = { tot: [0, 0] }; try { if (sv) st = JSON.parse(sv); } catch (e) {}
  const s = f.fixture.status, score = `${f.goals.home ?? 0} – ${f.goals.away ?? 0}`;
  if (fin || FIN.has(s.short)) {
    // Give the phones 5 minutes to send the real final result first (api/duel.js 'final' ends them with it)
    const [, ftAt] = await redis([['SET', 'pn:' + code + ':laft', String(Date.now()), 'EX', '86400', 'NX'], ['GET', 'pn:' + code + ':laft']]);
    if (!fin && Date.now() - Number(ftAt || Date.now()) < 5 * 60e3) return;
    const [first] = await redis([['SET', 'pn:' + code + ':laend', '1', 'EX', '86400', 'NX']]);
    let tot = st.tot; try { if (fin) tot = JSON.parse(fin).tot; } catch (e) {}
    if (first) log.la += await laPush(redis, code, { ...st, tot, score }, { end: true });
    return;
  }
  const min = s.short === 'HT' ? 'HT' : (s.elapsed || 0) + (s.extra ? '+' + s.extra : '') + '′';
  if (st.min === min && st.score === score) return;
  // A phone with the app open reported less than 50 s ago: it already keeps them moving
  if (st.at && Date.now() - st.at < 50e3) return;
  const nst = { ...st, min, score, live: s.short !== 'HT', urgent: st.score !== score };
  await redis([['SET', 'la:' + code + ':st', JSON.stringify({ ...nst, urgent: undefined }), 'EX', String(6 * 3600)]]);
  log.la += await laPush(redis, code, nst);
}

// Lineup alert: when both official starting XIs are out for a followed match (usually about 1 h before kickoff).
// Each match is checked at most every 4 minutes, from 90 min before kickoff to 15 min after.
async function lineupAlerts(now, log) {
  if (!API_KEY) return;
  const fxs = await redis([['ZRANGEBYSCORE', 'pq:lu', String(now - 15 * 60e3), String(now + 90 * 60e3), 'WITHSCORES']]).then(r => r[0] || []);
  for (let i = 0; i < fxs.length && i < 40; i += 2) {
    const fx = fxs[i], ko = Number(fxs[i + 1]);
    const [chk] = await redis([['SET', 'pn:luc:' + fx, '1', 'EX', '230', 'NX']]);
    if (!chk) continue;
    let r; try { r = await football('fixtures/lineups', { fixture: String(fx) }); } catch (e) { continue; }
    log.lineupChecks++;
    if (r.length < 2 || !r.every(t => (t.startXI || []).length >= 11)) continue;
    const [first] = await redis([['SET', 'pn:lu:' + fx, '1', 'EX', '86400', 'NX']]);
    await redis([['ZREM', 'pq:lu', fx]]);
    if (!first) continue;
    const [pids, title] = await redis([['SMEMBERS', 'lf:' + fx], ['GET', 'lft:' + fx]]);
    const opens = ko - 45 * 60e3, mins = Math.ceil((opens - Date.now()) / 60e3);
    const a = title || (r[0].team.name + ' – ' + r[1].team.name);
    for (let j = 0; j < (pids || []).length; j += 50) {
      log.lineup += await notify(redis, pids.slice(j, j + 50), mins > 1 ? 'lineupsoon' : 'lineup', { a, b: mins }, { h: '#home' });
    }
  }
}

async function dailyBigGames(log) {
  if (parisHour() < 10 || !API_KEY) return;
  const day = parisDay();
  const [first] = await redis([['SET', 'pn:daily:' + day, '1', 'EX', '172800', 'NX']]);
  if (!first) return;
  const list = await football('fixtures', { date: day, timezone: 'Europe/Paris' }).catch(() => []);
  const month = Number(day.slice(5, 7)), season = month >= 7 ? Number(day.slice(0, 4)) : Number(day.slice(0, 4)) - 1;
  const top6 = new Set();
  const needTop = list.some(f => BIG5.includes(f.league.id) || EURO_CUPS.has(f.league.id));
  if (needTop) for (const lg of BIG5) {
    try { const r = await football('standings', { league: String(lg), season: String(season) }); ((r[0] && r[0].league.standings[0]) || []).filter(x => x.rank <= 6).forEach(x => top6.add(x.team.id)); } catch (e) {}
  }
  const big = list.filter(f => f.fixture.status.short === 'NS' && (DOMESTIC_CUPS.has(f.league.id) ||
    ((BIG5.includes(f.league.id) || EURO_CUPS.has(f.league.id)) && (top6.has(f.teams.home.id) || top6.has(f.teams.away.id)))));
  if (!big.length) return;
  // The most-watched first: games between two top-6 teams, then the rest by kickoff time
  big.sort((a, b) => ((top6.has(b.teams.home.id) && top6.has(b.teams.away.id)) - (top6.has(a.teams.home.id) && top6.has(a.teams.away.id))) || a.fixture.timestamp - b.fixture.timestamp);
  const names = big.slice(0, 3).map(f => f.teams.home.name + '–' + f.teams.away.name);
  const [pids] = await redis([['SMEMBERS', 'pall']]);
  const n = big.length - names.length;
  const more = { en: ` and ${n} more`, fr: ` et ${n} autres`, es: ` y ${n} más`, de: ` und ${n} weitere`, it: ` e altre ${n}` };
  for (let i = 0; i < (pids || []).length; i += 50) {
    log.daily += await notify(redis, pids.slice(i, i + 50), 'daily', (pid, lang) => ({ a: names.join(', ') + (n > 0 ? (more[lang] || more.en) : '') }), { h: '#home' }, { daily: true });
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Database is not set up.' });
  try {
    if (req.method === 'GET') {
      if (req.query.job !== 'tick') return res.status(200).json({ on: pushOn(), ios: apnsOn(), android: fcmOn() });
      if (!CRON_KEY || !same(req.query.key || '', CRON_KEY)) return res.status(403).json({ error: 'Not allowed.' });
      // Tournaments move on and duel-of-the-day prizes are given even before notifications are set up
      await competeTick(redis).catch(() => {});
      if (!pushOn()) return res.status(200).json({ ok: true, off: 'APNs / FCM keys are not set yet.' });
      const now = Date.now(), log = { soon: 0, goal: 0, assist: 0, daily: 0, fixtures: 0, lineup: 0, lineupChecks: 0, la: 0 };
      await redis([['ZREMRANGEBYSCORE', 'pq:ko', '0', String(now - 4 * 3600e3)], ['ZREMRANGEBYSCORE', 'pq:lu', '0', String(now - 15 * 60e3)]]);
      await lineupAlerts(now, log).catch(e => { log.err4 = String(e.message || e); });
      await kickoffSoon(now, log).catch(e => { log.err1 = String(e.message || e); });
      await liveGoals(now, log).catch(e => { log.err2 = String(e.message || e); });
      await dailyBigGames(log).catch(e => { log.err3 = String(e.message || e); });
      return res.status(200).json({ ok: true, ...log });
    }
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    // iPhone: APNs hex token (lowercase). Android: FCM token, kept case-sensitive with an "a:" in front.
    const rawDev = String(b.dev || '');
    const dev = FCM_TOKEN.test(rawDev) && !/^[0-9a-f]+$/i.test(rawDev) ? 'a:' + rawDev : rawDev.toLowerCase();
    const okDev = d => /^[0-9a-f]{32,200}$/.test(d) || (d.startsWith('a:') && FCM_TOKEN.test(d.slice(2)));
    if (b.action === 'unregister') {
      // Works without a valid sign-in too (the phone is signing out): only removes this exact device token
      if (okId(b.id) && okDev(dev)) {
        const [mem] = await redis([['SMEMBERS', 'pt:' + b.id]]);
        const gone = (mem || []).filter(m => String(m).endsWith('|' + dev));
        if (gone.length) await redis([['SREM', 'pt:' + b.id, ...gone]]);
      }
      return res.status(200).json({ ok: true });
    }
    const me = await auth(b.id, b.token);
    if (!me) return res.status(403).json({ error: 'Please sign in again.' });
    const id = String(b.id);
    if (b.action === 'register') {
      if (!okDev(dev)) return res.status(400).json({ error: 'Invalid device.' });
      const lang = ['fr', 'en', 'es', 'de', 'it'].includes(b.lang) ? b.lang : 'en';
      // The same phone may have been registered by another account before (sign out, sign in as someone else): that's fine,
      // the old account loses it when Apple reports it, and this account keeps max 5 phones.
      const [mem] = await redis([['SMEMBERS', 'pt:' + id]]);
      const old = (mem || []).filter(m => String(m).endsWith('|' + dev) || false);
      const keep = (mem || []).filter(m => !old.includes(m));
      const drop = keep.length >= 5 ? keep.slice(0, keep.length - 4) : [];
      const cmds = [];
      if (old.length || drop.length) cmds.push(['SREM', 'pt:' + id, ...old, ...drop]);
      cmds.push(['SADD', 'pt:' + id, lang + '|' + dev], ['SADD', 'pall', id]);
      await redis(cmds);
      return res.status(200).json({ ok: true, on: pushOn() });
    }
    if (b.action === 'prefs') {
      const pr = { off: !!b.off, daily: b.daily !== false, no: Object.keys(PUSH_TYPES).filter(t => Array.isArray(b.no) && b.no.includes(t)) };
      await redis([['SET', 'pp:' + id, JSON.stringify(pr)]]);
      return res.status(200).json({ ok: true, ...pr });
    }
    if (b.action === 'follow') {
      // Lineup alert for one match: on/off. Kept until 3 h after kickoff.
      const fx = String(b.fx || ''), ko = Number(b.ko);
      if (!/^\d{1,10}$/.test(fx) || !Number.isFinite(ko) || ko < Date.now() - 3600e3 || ko > Date.now() + 15 * 86400e3) return res.status(400).json({ error: 'Invalid match.' });
      const ttl = String(Math.max(3600, Math.round((ko - Date.now()) / 1000) + 3 * 3600));
      const title = String(b.title || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 60);
      if (b.on === false) await redis([['SREM', 'lf:' + fx, id], ['SREM', 'lfm:' + id, fx]]);
      else await redis([['SADD', 'lf:' + fx, id], ['EXPIRE', 'lf:' + fx, ttl], ['ZADD', 'pq:lu', String(ko), fx], ...(title ? [['SET', 'lft:' + fx, title, 'EX', ttl]] : []),
        ['SADD', 'lfm:' + id, fx], ['EXPIRE', 'lfm:' + id, String(15 * 86400)]]);
      const [mine] = await redis([['SMEMBERS', 'lfm:' + id]]);
      return res.status(200).json({ ok: true, follows: mine || [], on: pushOn() });
    }
    if (b.action === 'latoken') {
      // Only a player of this online duel can give a Live Activity address for it
      const code = String(b.code || ''), lat = String(b.lat || '').toLowerCase();
      if (!okId(code) || !/^[0-9a-f]{32,400}$/.test(lat)) return res.status(400).json({ error: 'Invalid.' });
      const [p0, p1] = await redis([['GET', 'duel:' + code + ':p0'], ['GET', 'duel:' + code + ':p1']]);
      const seat = [p0, p1].findIndex(x => { try { return x && JSON.parse(x).pid === id; } catch (e) { return false; } });
      if (seat < 0) return res.status(403).json({ error: 'You are not a player in this duel.' });
      const lang = ['fr', 'en', 'es', 'de', 'it'].includes(b.lang) ? b.lang : 'en';
      await redis([['HSET', 'la:' + code, String(seat), lang + '|' + lat], ['EXPIRE', 'la:' + code, String(6 * 3600)]]);
      return res.status(200).json({ ok: true, on: pushOn() });
    }
    if (b.action === 'follows') {
      const [mine] = await redis([['SMEMBERS', 'lfm:' + id]]);
      return res.status(200).json({ follows: mine || [], on: pushOn() });
    }
    if (b.action === 'getprefs') {
      const [v] = await redis([['GET', 'pp:' + id]]);
      const pr = v ? JSON.parse(v) : {};
      return res.status(200).json({ off: !!pr.off, daily: pr.daily !== false, no: pr.no || [], on: pushOn() });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    return res.status(502).json({ error: 'The server had a problem. Try again in a moment.' });
  }
}
