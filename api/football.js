// Small private proxy between the app and API-Football.
// The API key lives only in Vercel's environment variables (API_FOOTBALL_KEY),
// so it is never sent to phones or visible in the page.
//
// Abuse protection (so nobody can burn through the daily API quota):
// 1. Only a few API paths and params are allowed, and their values are checked.
// 2. Answers are cached by the CDN and inside the function, keyed on the cleaned
//    params only, so adding junk params to the URL does not force a new API call.
// 3. Each visitor (IP address) gets a limited number of fresh API calls per 10 minutes.
// 4. Requests from other websites are refused.
// 5. A safety reserve stops non-essential calls when the daily quota is nearly used up.

import { mock } from './_mock.js';
import { tlUpdate } from './_tl.js';
import { isFinal, overLong, frozenFixture, freezeFixture } from './_final.js';
import { nowOf, matchKey } from './_score.js';
import { sawMatch, matchFail } from './_health.js';
import { weatherAt, fakeWeather } from './_weather.js';
import { SM_DUELS, applySource } from './_sm.js';
import { lineupsOut, gotLineups, keptLineups } from './_lineups.js';

// Stat timeline shared by every phone (see _tl.js). Kept in Redis; without Redis (preview links), in this function's memory.
const R_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const R_TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const tlMem = new Map();
async function redis(cmds) {
  const r = await fetch(R_URL + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + R_TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
async function addTimeline(id, body) {
  const x = body && Array.isArray(body.response) && body.response[0];
  if (!x || !Array.isArray(x.players)) return;
  try {
    if (!R_URL || !R_TOK) {
      const tl = tlMem.get(id) || {}; tlUpdate(tl, x); tlMem.set(id, tl);
      if (tlMem.size > 50) tlMem.delete(tlMem.keys().next().value);
      x.tl = tl.log || {}; return;
    }
    // What the server knows of the match right now: its clock, events and cards (api/_score.js)
    const now = ['SET', 'fxn:' + id, JSON.stringify(nowOf(x)), 'EX', String(2 * 86400)];
    // One writer at a time, so two fresh calls at once can't overwrite each other's minutes
    const [lock, raw] = await redis([['SET', 'tlk:' + id, '1', 'NX', 'EX', '8'], ['GET', 'tl:' + id], now]);
    const tl = raw ? JSON.parse(raw) : {};
    if (lock === 'OK') {
      if (tlUpdate(tl, x)) await redis([['SET', 'tl:' + id, JSON.stringify(tl), 'EX', String(2 * 86400)], ['DEL', 'tlk:' + id]]);
      else await redis([['DEL', 'tlk:' + id]]);
    }
    x.tl = tl.log || {};
  } catch (e) { /* the app falls back to showing stats when they arrive */ }
}

// API-Football blocks shared cloud IPs, so production goes through Lukas's own server (relay/ folder),
// which has a dedicated IP. Empty = call API-Football directly.
const RELAY = process.env.API_RELAY_URL || '';
const BASE = RELAY ? RELAY.replace(/\/?$/, '/') : 'https://v3.football.api-sports.io/';
// Only the production site talks to API-Football. Preview links get fake matches (no requests spent).
const USE_MOCK = process.env.VERCEL_ENV !== 'production';

const ALLOWED = {
  'fixtures':         { params: ['date', 'id', 'live', 'timezone'] },
  'fixtures/lineups': { params: ['fixture'] },
  'lineups/out':      { params: ['ids'] },                // which of these matches have their official lineups (_lineups.js)
  'players/squads':   { params: ['team'] },
  'standings':        { params: ['league', 'season'] },   // top 6 of the 5 big leagues, for the European cup games of the match list
  'weather':          { params: ['id'] },                 // not API-Football: the weather where this match is played (_weather.js)
};
const CHECK = {
  date: v => /^\d{4}-\d{2}-\d{2}$/.test(v),
  id: v => /^\d{1,9}$/.test(v),
  fixture: v => /^\d{1,9}$/.test(v),
  ids: v => /^\d{1,9}(-\d{1,9}){0,29}$/.test(v),
  team: v => /^\d{1,9}$/.test(v),
  league: v => ['39', '140', '135', '78', '61'].includes(v),
  season: v => /^20\d\d$/.test(v),
  live: v => v === 'all',
  timezone: v => /^[A-Za-z_]+(\/[A-Za-z_\-+0-9]+){0,2}$/.test(v) && v.length <= 40,
};

const PER_IP_LIMIT = 40;            // fresh API calls per visitor...
const PER_IP_WINDOW = 10 * 60e3;    // ...per 10 minutes
const RESERVE = 15;                 // keep the last requests of the day for live match updates

const memo = new Map();             // in-function cache: key -> {until, body}
const visitors = new Map();         // ip -> {start, count}
const inflight = new Map();         // same question asked by many phones at once: one API call, everybody gets its answer (Dec 22)
let busyUntil = 0;                  // API-Football said "too many requests": leave it alone for a few seconds
const STALE_MS = 5 * 60e3;          // if a fresh answer fails, the last good one is still shown for this long
let quotaLeft = null;
let blockedUntil = 0;               // account problem at API-Football (suspended, bad key…): stop calling for a while
const ACCOUNT_ERR = /suspend|subscription|account|api key|token|access/i;
const UNAVAILABLE = 'Real matches are unavailable right now because the football data account has a problem.';

function cacheSeconds(path, q) {
  if (path === 'players/squads') return 86400;
  if (path === 'standings') return 21600;   // 6 hours: the top 6 barely moves
  if (path === 'fixtures/lineups') return 300;
  // Live match: when the daily quota runs low, keep answers longer so all phones share fewer API calls
  if (path === 'fixtures' && q.live) return quotaLeft != null && quotaLeft < 300 ? 180 : 60;   // one answer a minute for everybody
  if (path === 'fixtures' && q.id) return quotaLeft != null && quotaLeft < 60 ? 180 : quotaLeft != null && quotaLeft < 120 ? 150 : quotaLeft != null && quotaLeft < 300 ? 60 : quotaLeft != null && quotaLeft < 1500 ? 45 : 25;
  if (path === 'fixtures' && q.date) {
    const today = new Date().toISOString().slice(0, 10);
    return q.date < today ? 86400 : 600;   // past days never change
  }
  return 60;
}

// The weather of a match. The stadium's town comes from the match itself: the day's list or the last answer if we have it,
// else one API-Football call. Kept half an hour in Redis for everybody, plus in the CDN.
async function weather(res, id, key) {
  const store = R_URL && R_TOK, k = 'wx:' + id;
  const done = (w, s) => { res.setHeader('Cache-Control', `public, s-maxage=${s}, stale-while-revalidate=${s}`); return res.status(200).json({ errors: [], response: w ? [w] : [] }); };
  try {
    if (store) { const [v] = await redis([['GET', k]]); if (v) return done(JSON.parse(v), 900); }
    let x = null;
    for (const [ck, m] of memo) if (ck.startsWith('fixtures?')) { x = (m.body.response || []).find(y => y.fixture && String(y.fixture.id) === id); if (x) break; }
    if (!x) {
      if (blockedUntil > Date.now() || busyUntil > Date.now() || (quotaLeft != null && quotaLeft <= RESERVE)) return done(null, 120);
      const b = await (await fetch(BASE + 'fixtures?id=' + id, { headers: { 'x-apisports-key': key } })).json();
      x = b && Array.isArray(b.response) && b.response[0];
    }
    const v = x && x.fixture && x.fixture.venue;
    const w = v && v.city ? await weatherAt(v.city, x.league && x.league.country, x.fixture.date) : null;
    if (store) await redis([['SET', k, JSON.stringify(w), 'EX', w ? '1800' : '600']]);
    return done(w, w ? 900 : 300);
  } catch (e) { return done(null, 120); }
}

// Which matches have both official starting XIs out: duels open at that moment. Same answer for every phone for 15 s.
async function luOut(res, ids, key) {
  const done = out => res.status(200).json({ errors: [], response: out.map(Number) });
  ids = [...new Set(ids)];
  if (USE_MOCK) { res.setHeader('Cache-Control', 'no-store'); return done(ids.filter(id => mock('fixtures/lineups', { fixture: id }).length >= 2)); }
  if (!R_URL || !R_TOK) return fail(res, 503, 'Not available.');
  try {
    const may = blockedUntil < Date.now() && busyUntil < Date.now() && !(quotaLeft != null && quotaLeft < 300);
    const { out } = await lineupsOut(redis, ids, may ? async id => {
      const r = await fetch(BASE + 'fixtures/lineups?fixture=' + id, { headers: { 'x-apisports-key': key }, signal: AbortSignal.timeout(8e3) });
      const left = r.headers.get('x-ratelimit-requests-remaining'); if (left != null) quotaLeft = Number(left);
      if (r.status === 429) busyUntil = Date.now() + 10e3;
      return (await r.json()).response;
    } : null);
    res.setHeader('Cache-Control', 'public, s-maxage=15');
    return done(out);
  } catch (e) { return fail(res, 502, 'Could not reach the server. Try again in a minute.'); }
}

function fail(res, status, msg) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ errors: { request: msg } });
}

// The minute timer (_collect.js): every match with a duel is asked through the normal road below, as if a phone did it
async function collectNow(res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!R_URL || !R_TOK) return res.status(200).json({ ok: true, off: true });
  try {
    const { collect } = await import('./_collect.js');
    return res.status(200).json(await collect(redis, async id => {
      let status = 200, body = null;
      const r = { setHeader() {}, status(s) { status = s; return r; }, json(b) { body = b; return r; } };
      await handler({ method: 'GET', query: { path: 'fixtures', id }, headers: { 'x-forwarded-for': 'collect' }, collect: true }, r);
      if (status !== 200) throw new Error('answer ' + status);
      return body && body.requestsLeftToday != null ? body.requestsLeftToday : null;
    }));
  } catch (e) { console.error('collect', e && e.message); return res.status(502).json({ error: 'Try again.' }); }
}

export default async function handler(req, res) {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key && !USE_MOCK) return fail(res, 500, 'The API key is missing. Add API_FOOTBALL_KEY in Vercel > Settings > Environment Variables, then redeploy.');

  // Refuse calls made by other websites (browsers send this header automatically)
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return fail(res, 403, 'Not allowed.');

  const path = String(req.query.path || '');
  if (path === 'collect') return collectNow(res);
  const rule = ALLOWED[path];
  if (!rule) return fail(res, 400, 'This request is not allowed.');

  const qs = new URLSearchParams();
  const picked = {};
  for (const p of rule.params) {
    const v = req.query[p];
    if (v == null || v === '') continue;
    const s = String(v);
    if (!CHECK[p](s)) return fail(res, 400, `Invalid ${p}.`);
    qs.set(p, s); picked[p] = s;
  }
  if (path === 'standings' && (!picked.league || !picked.season)) return fail(res, 400, 'Missing league or season.');
  if (path === 'fixtures' && !picked.date && !picked.id && !picked.live) return fail(res, 400, 'Missing date or id.');
  if (path === 'lineups/out') return picked.ids ? luOut(res, picked.ids.split('-'), key) : fail(res, 400, 'Missing ids.');
  if (path === 'weather') {
    if (!picked.id) return fail(res, 400, 'Missing id.');
    if (USE_MOCK) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ errors: [], response: [fakeWeather(Number(picked.id) + Date.now() / 600e3)] }); }
    return weather(res, picked.id, key);
  }

  if (USE_MOCK) {
    res.setHeader('Cache-Control', 'no-store');
    const body = { errors: [], response: mock(path, picked), requestsLeftToday: 100, preview: true };
    const x = path === 'fixtures' && picked.id && body.response[0];
    if (x) {
      const key = matchKey(picked.id, x.fixture.date);
      // Fake matches are kept at full time too, so duels on preview links end like real ones
      if (R_URL && R_TOK && x.fixture.status.short === 'FT') body.response = [await freezeFixture(redis, key, x).catch(() => x)];
      else await addTimeline(key, body);
    }
    return res.status(200).json(body);
  }

  const ttl = cacheSeconds(path, picked);
  const cacheKey = path + '?' + qs.toString();
  res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=${ttl}`);

  const hit = memo.get(cacheKey);
  if (hit && hit.until > Date.now()) {
    // An empty lineups answer from memory must not go to the CDN for 5 min (the header above): that kept
    // "lineups not out" on screen long after they came (Nice - Toulouse, Dec 18)
    if (path === 'fixtures/lineups' && !(Array.isArray(hit.body.response) && hit.body.response.length >= 2)) res.setHeader('Cache-Control', 'public, s-maxage=15');
    return res.status(200).json(hit.body);
  }

  // Lineups another server just received (the one that opened the duel): never "not out yet" once a duel is open
  if (path === 'fixtures/lineups' && picked.fixture && R_URL && R_TOK) {
    const l = await keptLineups(redis, picked.fixture).catch(() => null);
    if (l) { const body = { errors: [], response: l }; memo.set(cacheKey, { until: Date.now() + 60e3, body }); res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(200).json(body); }
  }

  // Match already over: everyone gets the full-time data kept the first time, never a later correction (no API call spent)
  const oneMatch = path === 'fixtures' && picked.id && R_URL && R_TOK;
  if (oneMatch) {
    const x = await frozenFixture(redis, picked.id).catch(() => null);
    if (x) {
      const body = { errors: [], response: [x], ...(quotaLeft != null ? { requestsLeftToday: quotaLeft } : {}) };
      memo.set(cacheKey, { until: Date.now() + ttl * 1000, body });
      return res.status(200).json(body);
    }
  }

  // Account blocked at API-Football: answer straight away, and let the CDN absorb repeats
  if (blockedUntil > Date.now()) {
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return res.status(503).json({ errors: { account: UNAVAILABLE }, unavailable: true });
  }

  // If API-Football is too busy or can't be reached, phones keep the last good answer instead of an error
  const send = o => {
    const old = memo.get(cacheKey);
    if (o.soft && old && Date.now() - old.until < STALE_MS) { res.setHeader('Cache-Control', 'public, s-maxage=10'); return res.status(200).json(old.body); }
    res.setHeader('Cache-Control', o.cc);
    return res.status(o.status).json(o.body);
  };
  const BUSY = { status: 503, cc: 'public, s-maxage=5', soft: true, body: { errors: { request: 'Could not reach API-Football. Try again in a minute.' } } };
  if (busyUntil > Date.now()) return send(BUSY);
  const same = inflight.get(cacheKey);
  if (same) return send(await same);
  const again = memo.get(cacheKey);   // came in while we were looking for the full-time copy
  if (again && again !== hit && again.until > Date.now()) return res.status(200).json(again.body);

  // Per-visitor limit on fresh API calls
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const now = Date.now();
  let v = visitors.get(ip);
  if (!v || now - v.start > PER_IP_WINDOW) { v = { start: now, count: 0 }; visitors.set(ip, v); }
  if (v.count >= PER_IP_LIMIT && !req.collect) { // req.collect: our own minute timer, never set by a visitor
    res.setHeader('Cache-Control', 'no-store');
    return res.status(429).json({ errors: { request: 'Too many requests. Wait a few minutes and try again.' } });
  }

  // Keep the last part of the daily quota for live match updates
  const isLiveUpdate = path === 'fixtures' && picked.id;
  if (quotaLeft != null && quotaLeft <= RESERVE && !isLiveUpdate) {
    return fail(res, 429, 'The daily data limit is almost used up. Live matches you already follow keep updating.');
  }

  v.count++;
  if (visitors.size > 5000) visitors.clear();
  if (memo.size > 500) memo.clear();

  const lost = (why, account) => oneMatch ? matchFail(redis, picked.id, why, account) : null; // email if it lasts (_health.js)
  const job = (async () => {
    try {
      const r = await fetch(BASE + path + (qs.toString() ? '?' + qs : ''), { headers: { 'x-apisports-key': key }, signal: AbortSignal.timeout(12e3) });
      const body = await r.json();
      const left = r.headers.get('x-ratelimit-requests-remaining');
      if (left != null) { body.requestsLeftToday = Number(left); quotaLeft = Number(left); }
      // Lineups not out yet: keep the empty answer only 45 s, so they show up soon after they are published
      // (Dec 18: was 45 s + 45 s stale, so a phone could still get "not out" ~90 s after they came. Now 15 s, never stale.)
      const noLu = path === 'fixtures/lineups' && Array.isArray(body.response) && body.response.length < 2;
      const ttl2 = noLu ? 15 : cacheSeconds(path, picked);
      const errs = body && body.errors && (Array.isArray(body.errors) ? body.errors.length : Object.keys(body.errors).length);
      const errText = errs ? JSON.stringify(body.errors) : '';
      // Too many requests this minute: only a short pause. (Checked before ACCOUNT_ERR: that message can contain
      // the word "subscription", which would stop all live data for 10 minutes.)
      if (r.status === 429 || (errs && /ratelimit|too many requests/i.test(errText))) { busyUntil = Date.now() + 10e3; await lost('trop de requêtes par minute'); return BUSY; }
      if (errs && ACCOUNT_ERR.test(errText)) {
        blockedUntil = Date.now() + 10 * 60e3;
        await lost(errText, true);
        return { status: 503, cc: 'public, s-maxage=300', body: { errors: { account: UNAVAILABLE }, unavailable: true } };
      }
      if (r.ok && !errs && path === 'fixtures' && picked.id) {
        const x = Array.isArray(body.response) && body.response[0];
        if (oneMatch && x) await sawMatch(redis, picked.id, x, left != null ? Number(left) : null);
        // Player stats from Sportmonks if this match was set so in admin (off for now, see _sm.js)
        if (SM_DUELS && oneMatch && x) await applySource(redis, picked.id, x);
        const fz = oneMatch && (isFinal(x) || await overLong(redis, picked.id, x).catch(() => false)) ? await freezeFixture(redis, picked.id, x).catch(() => null) : null;
        if (fz) body.response = [fz]; else await addTimeline(picked.id, body);
      }
      // Every live match, for the minute and score on the match list: only that is sent (the full answer is heavy)
      if (r.ok && !errs && path === 'fixtures' && picked.live) body.response = (body.response || []).map(x => ({ fixture: { id: x.fixture.id, status: x.fixture.status }, goals: x.goals }));
      if (r.ok && !errs && path === 'fixtures/lineups' && !noLu && R_URL && R_TOK) await gotLineups(redis, picked.fixture, body.response).catch(() => {});
      if (r.ok && !errs) { memo.set(cacheKey, { until: Date.now() + ttl2 * 1000, body }); return { status: 200, cc: noLu ? 'public, s-maxage=15' : `public, s-maxage=${ttl2}, stale-while-revalidate=${ttl2}`, body }; }
      await lost(errText || 'erreur ' + r.status);
      return { status: r.ok ? 200 : r.status, cc: 'no-store', soft: !r.ok, body };
    } catch (e) {
      await lost(e && e.message);
      return { status: 502, cc: 'no-store', soft: true, body: { errors: { request: 'Could not reach API-Football. Try again in a minute.' } } };
    }
  })();
  inflight.set(cacheKey, job);
  try { return send(await job); } finally { inflight.delete(cacheKey); }
}
