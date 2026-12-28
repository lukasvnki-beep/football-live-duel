// Stats collected with every phone closed (api/_collect.js), with the real api/football.js in production mode against a fake
// API-Football, and the real relay/live.mjs as the timer. Local only: node tools/sim/collect.mjs
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startRedis, startServer, redisPipeline, callApi } from './server.mjs';
const RP = 6841, PORT = 8841, FAKE = 8842, LIVE = 8843, rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP });
let bad = 0; const ok = (name, c, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'BUG  ') + name, c || x === undefined ? '' : JSON.stringify(x).slice(0, 600)); };
const rds = async cmds => (await redisPipeline(RP, cmds)).map(v => { if (v && v.error) throw new Error(v.error); return v; });
const real = Date.now.bind(Date); let shift = 0; Date.now = () => real() + shift;

// Fake API-Football: 1 pass a minute for each of two players, half-time from 48 to 63 minutes after kickoff
const calls = {}, KO = {}; let left = 7000, broken = null;
const clock = id => { const m = Math.floor((Date.now() - KO[id]) / 60e3); return m < 0 ? ['NS', 0, 0] : m < 45 ? ['1H', m + 1, 0] : m < 48 ? ['1H', 45, m - 44] : m < 63 ? ['HT', 45, 0] : m < 108 ? ['2H', m - 17, 0] : m < 112 ? ['2H', 90, m - 107] : ['FT', 90, 0]; };
const fake = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), id = u.searchParams.get('id'); calls[id] = (calls[id] || 0) + 1; left--;
  if (broken === id) { r.writeHead(500); return r.end('{}'); }
  const [s, el, ex] = clock(id), n = el + ex, st = v => [{ games: { minutes: el, position: 'M' }, passes: { total: v, accuracy: String(v), key: 0 }, shots: {}, goals: {}, tackles: {}, duels: {}, dribbles: {}, fouls: {}, cards: {}, penalty: {} }];
  const x = { fixture: { id: Number(id), date: new Date(KO[id]).toISOString(), status: { short: s, elapsed: el || null, extra: ex || null }, venue: {} }, league: { id: 39 }, teams: { home: { id: 1, name: 'H' + id }, away: { id: 2, name: 'A' + id } }, goals: { home: 0, away: 0 }, events: [], lineups: [], players: n ? [{ team: { id: 1 }, players: [{ player: { id: 11, name: 'P' }, statistics: st(n) }] }, { team: { id: 2 }, players: [{ player: { id: 22, name: 'Q' }, statistics: st(2 * n) }] }] : [] };
  r.writeHead(200, { 'content-type': 'application/json', 'x-ratelimit-requests-remaining': String(left) }); r.end(JSON.stringify({ errors: [], response: [x] }));
}); await new Promise(o => fake.listen(FAKE, '127.0.0.1', o));
Object.assign(process.env, { VERCEL_ENV: 'production', API_FOOTBALL_KEY: 'fake-key-for-local-tests', API_RELAY_URL: `http://127.0.0.1:${FAKE}` });

const duel = (code, fx, ko, { ready = true, final = false } = {}) => { KO[fx] = ko; const p = i => JSON.stringify({ name: 'n' + i, pid: 'pidpid0' + i, ready, picks: [] });
  return rds([['SET', `duel:${code}:meta`, JSON.stringify({ code, created: ko, max: 2, fx: { apiId: fx, kickoff: new Date(ko).toISOString(), homeTeam: { name: 'H' }, awayTeam: { name: 'A' } } })], ['SET', `duel:${code}:p0`, p(0)], ['SET', `duel:${code}:p1`, p(1)], ...(final ? [['SET', `duel:${code}:final`, '{}']] : []), ['ZADD', 'pq:ko', String(ko), code]]); };
const tick = async () => { await rds([['DEL', 'col:lock']]); return (await callApi('football', { query: { path: 'collect' } })).body; }; // the lock counts real seconds, the test runs faster
const T0 = Date.now(), ids = [101, 102, 103, 104, 105, 106];
await duel('aaaaaaa1', 101, T0); await duel('aaaaaaa2', 101, T0);          // two duels, same match
await duel('aaaaaaa3', 102, T0 + 30 * 60e3);                              // kicks off later
await duel('aaaaaaa4', 103, T0, { ready: false });                        // nobody finished choosing
await duel('aaaaaaa5', 104, T0, { final: true });                         // given up
KO[105] = T0; KO[106] = T0;
{ const { cpuCmds } = await import('../../api/_kpi.js'); shift = 60e3;
  await callApi('football', { query: { path: 'fixtures', id: '105' } });   // a phone opens a duel against the computer, then closes
  await rds([...cpuCmds('105', '~abcdef1', Date.now()), ...cpuCmds('106', '~abcdef2', Date.now())]); } // 106: never asked by anyone, not trusted
const r1 = await callApi('football', { query: { path: 'collect' } }), r2 = await callApi('football', { query: { path: 'collect' } });
ok('first run asks the match', r1.body.asked === 1 && calls[101] === 1, r1); ok('second run at once does nothing', r2.body.busy === true && calls[101] === 1, r2);
ok('just asked by a phone: not asked again', calls[105] === 1, calls);
for (let m = 2; m <= 125; m++) { shift = m * 60e3; await tick(); }
ok('one call a minute, two duels = one match', calls[101] >= 108 && calls[101] <= 114, calls);
ok('later match asked only from its kickoff', calls[102] >= 92 && calls[102] <= 97, calls);
ok('not ready, given up, invented: never asked', !calls[103] && !calls[104] && !calls[106], calls);
ok('against the computer: goes on after the phone is closed', calls[105] >= 108 && calls[105] <= 114, calls);
const x = (await callApi('football', { query: { path: 'fixtures', id: '101' } })).body.response[0], log = x.tl[11], mins = log.map(r => r[0] + r[1]);
ok('a player opening only at the end gets every minute', x.fixture.status.short === 'FT' && log.length >= 90 && Math.max(...mins.slice(1).map((v, i) => v - mins[i])) <= 2, mins);
ok('totals are right', log.reduce((a, r) => a + r[3], 0) === 90 + 4 || log.reduce((a, r) => a + r[3], 0) === 90, log.slice(-6));
{ const n = calls[101]; for (let m = 126; m < 130; m++) { shift = m * 60e3; await tick(); } ok('over: no more calls', calls[101] === n, [n, calls[101]]); }
// 25 matches at once, more than the visitor limit in 10 minutes, one of them failing
shift = 0; const K = 300 * 60e3; shift = K; for (let i = 0; i < 15; i++) await duel('bbbbbb' + String(i).padStart(2, '0'), 200 + i, Date.now() - 60e3);
broken = '203'; for (let m = 0; m < 10; m++) { shift = K + m * 60e3; await tick(); } broken = null;
ok('15 matches, 10 minutes: all asked every minute, one failing changes nothing for the others', Array.from({ length: 15 }, (_, i) => calls[200 + i]).every((n, i) => i === 3 || n === 10), calls);
left = 250; shift += 60e3; await tick(); { const a = calls[200]; for (let m = 0; m < 6; m++) { shift += 60e3; await tick(); } ok('few requests left today: one minute in three', calls[200] - a === 2, calls[200] - a); }
// The real timer on the Hetzner server
{ await rds([['DEL', 'col:lock'], ['DEL', 'col:at']]); const run = env => spawn('node', [path.join(path.dirname(new URL(import.meta.url).pathname), '../../relay/live.mjs')], { env: { ...process.env, LIVE_PORT: LIVE, ...env }, stdio: 'ignore' }), h = async () => (await fetch(`http://127.0.0.1:${LIVE}/live/health`)).json(), wait = ms => new Promise(o => setTimeout(o, ms));
  let p = run({ COLLECT_URL: `http://127.0.0.1:${PORT}/sim-none`, COLLECT_MS: 300 }); await wait(1200); let b = await h(); ok('site not answering: chat still fine, says no stats run', b.ok && b.stats === null, b); p.kill(); await wait(300);
  const hits = []; const hub = http.createServer(async (q, r) => { hits.push(q.url); const o = await callApi('football', { query: { path: 'collect' } }); r.writeHead(o.status, { 'content-type': 'application/json' }); r.end(JSON.stringify(o.body)); }); await new Promise(o => hub.listen(8844, '127.0.0.1', o));
  p = run({ COLLECT_URL: 'http://127.0.0.1:8844/api/football?path=collect', COLLECT_MS: 400 }); await wait(1800); b = await h(); ok('timer runs and says so', hits.length >= 3 && b.ok && b.stats !== null && b.stats <= 1, { b, n: hits.length }); p.kill(); hub.close(); }
{ process.env.PROMO_ADMIN_KEY = 'k'; const { healthReport } = await import('../../api/_health.js'); const h = await healthReport(rds, null); ok('admin Santé sees the last run', h.col && h.col.at > 0, h.col); }
console.log('BUGS FOUND:', bad || 'none'); fake.close(); srv.close(); rd.kill(); process.exit(bad ? 1 : 0);
