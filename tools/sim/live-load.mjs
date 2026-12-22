// Load test of instant chat (local only, never the live site): N phones keep their line open and write.
//   node tools/sim/live-load.mjs 10000 max     everybody writes as fast as the spam limit allows (20 messages a minute)
//   node tools/sim/live-load.mjs 10000 busy    everybody writes once every 30 s
//   node tools/sim/live-load.mjs 1000 max full the messages also go through the real api/duel.js and a local database
//   ... restart                                the chat server is stopped and started again in the middle
// Like the real server: relay/live.mjs behind Caddy with HTTPS (HTTP/2), both held on 2 processors (taskset); phones run on the others.
// Needs caddy (CADDY=/path/to/caddy), redis-server for "full", 4 processors, and `ulimit -n 65536` for 10,000 phones.
import { spawn, fork, execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http2 from 'node:http2';
import https from 'node:https';
import path from 'node:path';

const KEY = 'fake-key-for-local-tests', PORT = 8443, HUB = 8821, URL_ = `https://localhost:${PORT}`, W = 2, REDIS = 6821;
const sleep = ms => new Promise(r => setTimeout(r, ms)), pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const code = i => i.toString(36).padStart(8, '0');
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; process.removeAllListeners('warning'); // Caddy's own local certificate
Object.assign(process.env, { API_FOOTBALL_KEY: KEY, API_RELAY_URL: URL_ });

if (process.send) { // ---- one group of phones ----
  const [w, N, every, full, secs] = process.argv.slice(2).map(Number);
  const lat = [], st = { up: 0, cuts: 0, sent: 0, got: 0, refused: 0, apiCpu: 0 }; let measure = false, stop = false;
  const { liveUrl } = await import('../../api/_live.js');
  const SECRET = crypto.createHmac('sha256', KEY).update('live-v1').digest('hex');
  let api = null, seat = null;
  if (full) {
    const S = await import('./server.mjs'); await S.startServer({ port: 8830 + w, redisPort: REDIS }); Object.assign(process.env, { API_FOOTBALL_KEY: KEY, API_RELAY_URL: URL_ });
    api = S.callApi; seat = (c, s) => crypto.createHmac('sha256', 'local-sim-seat').update(`duel:${c}|${s}|simpid0${s}`).digest('hex').slice(0, 36);
  }
  const agent = new https.Agent({ keepAlive: true, maxSockets: 64 });
  const post = body => new Promise(ok => { const r = https.request(URL_ + '/live/pub', { method: 'POST', agent, headers: { 'content-type': 'application/json', 'x-live': SECRET } }, x => { x.resume(); x.on('end', () => ok(x.statusCode)); }); r.on('error', () => ok(0)); r.end(JSON.stringify(body)); });
  const line = (c, s, tries = 0) => { // a phone: own connection, reconnects like live.js
    const u = new URL(liveUrl(c, s)), h = http2.connect(URL_); let done = false, up = false;
    const lost = () => { if (done || stop) return; done = true; if (up) { st.up--; st.cuts++; } h.destroy(); setTimeout(() => line(c, s, tries + 1), 4000 * 2 ** (up ? 0 : tries) * (.5 + Math.random() / 2)); };
    h.on('error', lost); h.on('close', lost);
    const r = h.request({ ':path': u.pathname + u.search }); r.setEncoding('utf8'); let buf = '';
    r.on('response', x => { if (x[':status'] !== 200) lost(); });
    r.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const e = buf.slice(0, i); buf = buf.slice(i + 2); if (e.startsWith('event: b')) { if (!up) { up = true; st.up++; } } else { const m = JSON.parse(e.slice(6)); if (m.s !== s && measure) { st.got++; lat.push(Date.now() - (m.t0 || Number(m.t.split(' ')[1]))); } } } });
    r.on('error', lost); r.on('close', lost); r.end();
  };
  const phones = []; for (let i = w; i < N / 2; i += W) for (const s of [0, 1]) phones.push([code(i), s]);
  for (const [i, p] of phones.entries()) { line(...p); if (i % 20 === 19) await sleep(20); }
  while (st.up < phones.length) await sleep(50);
  process.send('up'); await new Promise(r => process.once('message', r)); measure = true;
  const t0 = Date.now(), cpu0 = process.cpuUsage(), base = Date.now(); let pend = 0;
  phones.sort(() => Math.random() - .5); // everyone at their own moment
  for (let k = 0; Date.now() - t0 < secs * 1000; k++) {
    const due = base + k * every / phones.length; if (due > Date.now()) await sleep(due - Date.now());
    const [c, s] = phones[k % phones.length], t = Date.now(); st.sent++; pend++;
    (full ? api('duel', { method: 'POST', body: { action: 'say', lite: 1, code: c, token: seat(c, s), text: 'salut ' + t }, headers: {} }).then(r => r.status) : post({ c, m: { s, t: 'on est chauds ce soir 🔥 ' + k, at: t, t0: t, id: 'abcd1234', e: 0 } })).then(x => { pend--; if (x !== 200) st.refused++; });
  }
  const ms = Date.now() - t0; for (let i = 0; i < 100 && pend; i++) await sleep(50); await sleep(1000);
  const cu = process.cpuUsage(cpu0); process.send({ lat, st, ms, cpu: (cu.user + cu.system) / 1000 }, () => { stop = true; process.exit(0); });
} else { // ---- the servers and the report ----
  const N = Number(process.argv[2]) || 1000, opt = process.argv.slice(3), every = opt.includes('busy') ? 30000 : 3000, full = opt.includes('full'), secs = opt.includes('restart') ? 30 : 12;
  const dir = fs.mkdtempSync('/tmp/live-load-'), hubFile = path.join(path.dirname(new URL(import.meta.url).pathname), '../../relay/live.mjs');
  fs.writeFileSync(dir + '/Caddyfile', `{\n  admin off\n  skip_install_trust\n  storage file_system ${dir}\n  http_port 8480\n  log {\n    level ERROR\n  }\n}\nhttps://localhost:${PORT} {\n  tls internal\n  handle /live/* {\n    reverse_proxy 127.0.0.1:${HUB} {\n      flush_interval -1\n    }\n  }\n}\n`);
  const run = (c, a) => spawn('taskset', ['-c', '0,1', c, ...a], { env: { ...process.env, LIVE_PORT: HUB }, stdio: ['ignore', 'ignore', process.env.DEBUG ? 'inherit' : 'ignore'] });
  let hub = run('node', [hubFile]); const caddy = run(process.env.CADDY || 'caddy', ['run', '--config', dir + '/Caddyfile', '--adapter', 'caddyfile']);
  let rd = null, S = null;
  if (full) { // copy one drafted duel N/2 times
    S = await import('./server.mjs'); rd = await S.startRedis(REDIS); const all = [];
    for (let i = 0; i < N / 2; i++) { const c = code(i), k = 'duel:' + c; all.push(['SET', k + ':meta', JSON.stringify({ code: c, created: Date.now(), teams: {}, max: 2, fx: { apiId: 1, kickoff: new Date().toISOString() } })], ...[0, 1].map(s => ['SET', `${k}:p${s}`, JSON.stringify({ name: 'Bot' + s, pid: 'simpid0' + s, ready: true, picks: ['p1', 'p2'], players: [] })])); }
    for (let i = 0; i < all.length; i += 3000) await S.redisPipeline(REDIS, all.slice(i, i + 3000));
    await S.redisPipeline(REDIS, [['CONFIG', 'RESETSTAT']]);
  }
  await sleep(1500);
  const stat = p => { const s = fs.readFileSync(`/proc/${p.pid}/stat`, 'utf8').split(') ')[1].split(' '); return { cpu: (Number(s[11]) + Number(s[12])) * 10, mb: Math.round(Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p.pid}/status`, 'utf8'))[1]) / 1024) }; };
  const t0 = Date.now(), kids = Array.from({ length: W }, (_, w) => fork(new URL(import.meta.url).pathname, [w, N, every, full ? 1 : 0, secs].map(String), { execPath: 'taskset', execArgv: ['-c', '2,3', process.execPath, '--no-warnings', '--max-old-space-size=4096'], serialization: 'advanced' }));
  await Promise.all(kids.map(k => new Promise(r => k.once('message', r)))); const tUp = Date.now() - t0;
  const a = [stat(hub), stat(caddy)], t1 = Date.now(), out = kids.map(k => new Promise(r => k.once('message', r))); kids.forEach(k => k.send('go'));
  if (opt.includes('restart')) { await sleep(8000); hub.kill('SIGKILL'); await sleep(2000); hub = run('node', [hubFile]); const t = Date.now(); let n = 0; while (n < N && Date.now() - t < 25000) { await sleep(200); n = await fetch(`http://127.0.0.1:${HUB}/live/health`).then(r => r.json()).then(x => x.n).catch(() => 0); } console.log(`chat server back: ${n} of ${N} phones reconnected by themselves in ${((Date.now() - t) / 1000).toFixed(1)} s`); }
  const load = sleep(secs * 1000 - 500).then(() => [stat(hub), stat(caddy), Date.now() - t1]); const b = opt.includes('restart') ? null : await load, R = await Promise.all(out);
  const lat = R.flatMap(r => r.lat).sort((x, y) => x - y), sum = k => R.reduce((s, r) => s + r.st[k], 0), ms = Math.max(...R.map(r => r.ms));
  console.log(`${N} phones, ${opt.join(' ')}: all connected in ${(tUp / 1000).toFixed(1)} s, ${sum('cuts')} cut`);
  console.log(`  ${sum('sent')} messages in ${(ms / 1000).toFixed(0)} s (${Math.round(sum('sent') / ms * 1000)}/s), ${sum('got')} received by the other player, ${sum('refused')} refused`);
  console.log(`  time to reach the other phone: half under ${pct(lat, .5)} ms, 95% under ${pct(lat, .95)} ms, 99% under ${pct(lat, .99)} ms, worst ${lat.at(-1)} ms`);
  if (b) console.log(`  server: processors ${((b[0].cpu - a[0].cpu + b[1].cpu - a[1].cpu) / b[2] * 50).toFixed(0)}% of 2 (chat ${b[0].mb} MB, Caddy ${b[1].mb} MB of memory)`);
  if (full) { console.log(`  api/duel.js and phones: ${(R.reduce((s, r) => s + r.cpu, 0) / sum('sent')).toFixed(2)} ms of processor per message`); rd.kill(); }
  hub.kill(); caddy.kill(); fs.rmSync(dir, { recursive: true, force: true }); await sleep(200); process.exit(0);
}
