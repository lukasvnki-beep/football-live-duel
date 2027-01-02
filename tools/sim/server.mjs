// Local copy of the whole app for the simulator: nothing here talks to Vercel, Upstash or API-Football.
// - a local redis-server behind a tiny "Upstash REST" shim (/upstash/pipeline), so api/*.js run unchanged
// - the real api/*.js handlers, called like Vercel calls them (req.query, req.body, res.status().json())
// - /api/football answers from replays of real matches (replay.mjs), one clock per simulated fixture
// - the app's static files (index.html, *.js…)
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { buildReplay, fixtureAt, squadOf } from './replay.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
export const DATA = path.join(ROOT, 'tools/sim/data');

// ---------- Redis + Upstash REST shim ----------
export async function startRedis(port = 6390) {
  const p = spawn('redis-server', ['--port', String(port), '--save', '', '--appendonly', 'no', '--daemonize', 'no'], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { await new Promise((ok, ko) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); ok(); }); s.on('error', ko); }); return p; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  throw new Error('redis did not start');
}
function enc(args) { let s = '*' + args.length + '\r\n'; for (const a of args) { const b = Buffer.from(String(a)); s += '$' + b.length + '\r\n' + b.toString() + '\r\n'; } return s; }
function parse(buf, i) { // returns [value, next index] or null if incomplete; errors as {error}
  if (i >= buf.length) return null;
  const t = String.fromCharCode(buf[i]), e = buf.indexOf('\r\n', i); if (e < 0) return null;
  const line = buf.toString('utf8', i + 1, e);
  if (t === '+') return [line, e + 2];
  if (t === '-') return [{ error: line }, e + 2];
  if (t === ':') return [Number(line), e + 2];
  if (t === '$') { const n = Number(line); if (n < 0) return [null, e + 2]; if (buf.length < e + 2 + n + 2) return null; return [buf.toString('utf8', e + 2, e + 2 + n), e + 2 + n + 2]; }
  if (t === '*') { const n = Number(line); if (n < 0) return [null, e + 2]; const out = []; let j = e + 2; for (let k = 0; k < n; k++) { const r = parse(buf, j); if (!r) return null; out.push(r[0]); j = r[1]; } return [out, j]; }
  throw new Error('resp ' + t);
}
const pool = [];
function conn(port) {
  const c = pool.pop(); if (c && !c.destroyed) return Promise.resolve(c);
  return new Promise((ok, ko) => { const s = net.connect(port, '127.0.0.1', () => ok(s)); s.on('error', ko); });
}
export async function redisPipeline(port, cmds) {
  const s = await conn(port);
  return new Promise((ok, ko) => {
    let buf = Buffer.alloc(0); const out = [];
    const onData = d => {
      buf = Buffer.concat([buf, d]); let i = 0;
      while (out.length < cmds.length) { const r = parse(buf, i); if (!r) break; out.push(r[0]); i = r[1]; }
      buf = buf.subarray(i);
      if (out.length === cmds.length) { s.off('data', onData); s.off('error', ko); pool.push(s); ok(out); }
    };
    s.on('data', onData); s.on('error', ko);
    s.write(cmds.map(enc).join(''));
  });
}
// Upstash answers [{result}|{error}] per command
const upstash = async (port, cmds) => (await redisPipeline(port, cmds)).map(v => v && typeof v === 'object' && !Array.isArray(v) && v.error ? { error: v.error } : { result: v });

// ---------- Simulated fixtures (one clock each) ----------
export const FX = new Map(); // apiId -> {P, k, kickoff}
const replayCache = new Map();
export function loadReplay(id) { if (!replayCache.has(id)) replayCache.set(id, JSON.parse(fs.readFileSync(path.join(DATA, id + '.json'), 'utf8'))); return replayCache.get(id); }
export function replayIds() { return fs.readdirSync(DATA).filter(f => f.endsWith('.json')).map(f => Number(f.slice(0, -5))).sort(); }
export function addFixture(apiId, replayId, seed, kickoffMs, opts) {
  const P = buildReplay(loadReplay(replayId), seed, opts);
  const f = { P, k: 0, kickoff: new Date(kickoffMs).toISOString(), apiId };
  FX.set(apiId, f); return f;
}
const tl = new Map();
let RPORT = 6390; const rds = async cmds => (await upstash(RPORT, cmds)).map(r => { if (r.error) throw new Error(r.error); return r.result; });
import { frozenFixture, freezeFixture } from '../../api/_final.js';
import { tlUpdate } from '../../api/_tl.js';
import { nowOf } from '../../api/_score.js';
import { fakeWeather } from '../../api/_weather.js';
export async function football(q) {
  const path_ = q.path;
  if (path_ === 'weather') { const f = FX.get(Number(q.id)); return [(f && f.wx) || fakeWeather(Number(q.id))]; }
  if (path_ === 'fixtures' && (q.date || q.live)) return [...FX.values()].map(f => { const x = fixtureAt(f.P, f.k, f.apiId, f.kickoff); if (f.lg) x.league = { ...x.league, id: f.lg }; delete x.events; delete x.players; delete x.lineups; return x; });
  if (path_ === 'lineups/out') return String(q.ids).split('-').map(Number).filter(i => FX.has(i) && !FX.get(i).noLu); // noLu = true: the official lineups aren't out yet
  if (path_ === 'players/squads') { for (const f of FX.values()) { const s = squadOf(f.P.R, q.team); if (s.length) return s; } return []; }
  const f = FX.get(Number(q.id || q.fixture)); if (!f) return [];
  const x = fixtureAt(f.P, f.k, f.apiId, f.kickoff); if (f.lg) x.league = { ...x.league, id: f.lg }; // f.lg = another competition, e.g. 2 = Champions League
  // Shirt colours like API-Football gives them with the lineups. f.colors = [[shirt, number], [shirt, number]]
  if (f.colors) x.lineups.forEach((t, i) => { const [p, n] = f.colors[i]; t.team = { ...t.team, colors: { player: { primary: p, number: n, border: p }, goalkeeper: { primary: 'f0e62a', number: '111111', border: 'f0e62a' } } }; });
  if (path_ === 'fixtures/lineups') return f.noLu ? [] : x.lineups;
  // After full time API-Football keeps correcting player stats for a while (Dec 21: 223-140 on one phone, 227-142 on the other)
  if (f.k > f.P.FINAL) x.players.forEach(t => t.players.forEach((p, i) => { const s = p.statistics[0]; s.tackles = { ...s.tackles, total: (s.tackles.total || 0) + 1 + i % 3 }; }));
  // Like production: from full time on, everyone gets the copy kept by the first call (api/_final.js)
  if (['FT', 'AET', 'PEN'].includes(x.fixture.status.short)) return (async () => { const y = await frozenFixture(rds, f.apiId); if (y) return [y]; await rds([['SET', 'tl:' + f.apiId, JSON.stringify(tl.get(f.apiId) || {})]]); return [await freezeFixture(rds, f.apiId, x)]; })();
  // Like production: the shared stat timeline (api/_tl.js) goes with each live fixture answer
  const t = tl.get(f.apiId) || {}; tlUpdate(t, x); tl.set(f.apiId, t); x.tl = t.log || {};
  await rds([['SET', 'fxn:' + f.apiId, JSON.stringify(nowOf(x))], ['SET', 'tl:' + f.apiId, JSON.stringify(t)]]);
  return [x];
}
export const footballCalls = { n: 0 };

// ---------- HTTP ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const handlers = {};
export async function handlerOf(name) {
  if (!/^[a-z]+$/.test(name)) return null;
  if (!(name in handlers)) { try { handlers[name] = (await import(path.join(ROOT, 'api', name + '.js'))).default; } catch (e) { console.error('import', name, e.message); handlers[name] = null; } }
  return handlers[name];
}
// Call an api handler the way Vercel does. Used over HTTP and directly (in-process) by the fast simulator.
export async function callApi(name, { method = 'GET', query = {}, body = null, headers = {} }) {
  const h = await handlerOf(name); if (!h) return { status: 404, body: { error: 'no api' } };
  return new Promise(ok => {
    const res = { _s: 200, _h: {}, setHeader(k, v) { this._h[k.toLowerCase()] = v; }, getHeader(k) { return this._h[k.toLowerCase()]; }, status(s) { this._s = s; return this; },
      json(b) { ok({ status: this._s, body: b }); return this; }, send(b) { ok({ status: this._s, body: b }); return this; }, end(b) { ok({ status: this._s, body: b }); return this; }, redirect(s, u) { ok({ status: s, body: u }); } };
    const req = { method, query, body, headers: { 'x-forwarded-for': '10.0.0.1', 'user-agent': 'Mozilla/5.0 (iPhone) Mobile/15E148', ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])) }, url: '/api/' + name };
    Promise.resolve(h(req, res)).catch(e => ok({ status: 500, body: { error: 'CRASH ' + (e && e.stack || e) } }));
  });
}

export async function startServer({ port = 8790, redisPort = 6390 } = {}) {
  RPORT = redisPort;
  process.env.KV_REST_API_URL = `http://127.0.0.1:${port}/upstash`;
  process.env.KV_REST_API_TOKEN = 'local-sim';
  process.env.STAKE ??= 'on'; // the coin challenge is hidden on the live site: STAKE=off tests it that way
  process.env.SEAT_SECRET = 'local-sim-seat';
  process.env.VERCEL_ENV = 'development';
  delete process.env.GMAIL_USER; delete process.env.GMAIL_APP_PASSWORD; delete process.env.APNS_KEY; delete process.env.API_FOOTBALL_KEY; delete process.env.API_RELAY_URL;
  const srv = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      if (u.pathname === '/upstash/pipeline') { const out = await upstash(redisPort, JSON.parse(raw)); res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(out)); }
      if (u.pathname === '/sim/set') { const f = FX.get(Number(u.searchParams.get('id'))); if (f) f.k = Number(u.searchParams.get('k')); res.writeHead(200); return res.end('ok'); }
      if (u.pathname === '/api/football') {
        footballCalls.n++;
        const q = Object.fromEntries(u.searchParams);
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        return res.end(JSON.stringify({ errors: [], response: await football(q), requestsLeftToday: 7000, preview: true }));
      }
      if (u.pathname.startsWith('/api/')) {
        const name = u.pathname.slice(5).replace(/\/$/, '');
        let body = null; if (raw) { try { body = JSON.parse(raw); } catch (e) { body = raw; } }
        const r = await callApi(name, { method: req.method, query: Object.fromEntries(u.searchParams), body, headers: req.headers });
        res.writeHead(r.status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        return res.end(typeof r.body === 'string' ? r.body : JSON.stringify(r.body));
      }
      let f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
      if (!f.startsWith(ROOT) || f.includes('/tools/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
      if (f.endsWith('/index.html')) { // let the browser bots reach the app's own functions (only in this local copy)
        const html = fs.readFileSync(f, 'utf8').replace('window.FLDApp={', 'window.__sim={S,PL,POWER,startOnline,fxFromApi,activatePower,doSwap,current,swapPool,totals,pwBlock,tradeBlock,openOnline,syncOnce,sideScore,powerAdjust,finishDuel,swapUsed,tradesLeft,pwCount,liveMin,penOnline,checkUname,updateLive};window.FLDApp={');
        res.writeHead(200, { 'content-type': 'text/html' }); return res.end(html);
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); }
  });
  await new Promise(ok => srv.listen(port, '127.0.0.1', ok));
  return srv;
}
