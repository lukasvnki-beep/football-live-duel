// Instant chat and emotes (Dec 22). Runs on Lukas's Hetzner server, next to relay.mjs, in its own process.
// Every phone in an online duel keeps one open line here (Server-Sent Events). When a player writes, Vercel (api/duel.js)
// checks the message (seat, spam limit, word filter), saves it, then posts it here and it goes to the phones of that duel.
// This server decides nothing and stores nothing: if it stops, the app goes back to asking every few seconds.
//   GET  /live/s?t=<ticket>  open line of one phone. The ticket is signed by Vercel (api/_live.js): code.seat.expiry.signature
//   POST /live/pub           {c: duel code, m: message}, from Vercel only (secret header)
//   GET  /live/health        {ok, n: open lines, stats: seconds since the last stats run that worked, null = none yet}
// It also asks the site once a minute to collect the stats of the matches with a duel, even with every phone closed (api/_collect.js).
// The secret is worked out from the API-Football key, which both sides already have: nothing more to configure.
import http from 'node:http';
import crypto from 'node:crypto';

const KEY = process.env.API_FOOTBALL_KEY || '', PORT = Number(process.env.LIVE_PORT) || 8081;
const SECRET = crypto.createHmac('sha256', KEY).update('live-v1').digest('hex');
const MAX = Number(process.env.LIVE_MAX) || 12000;  // open lines in total (Caddy takes about 180 KB each, the server has 4 GB): above that, phones keep asking like before
const PER_SEAT = 4;      // the same player on several phones or tabs: the oldest line is closed
const BEAT = 25;         // seconds between two "still here" signals
const SLOW = 64 * 1024;  // a phone that no longer reads is dropped instead of filling the memory

// Local tests give LIVE_PORT: they never call the real site
const COLLECT = process.env.COLLECT_URL ?? (process.env.LIVE_PORT ? '' : 'https://football-live-duel.vercel.app/api/football?path=collect');
let statsAt = 0;
async function collect() {
  try { const r = await fetch(COLLECT, { signal: AbortSignal.timeout(40e3) }), b = await r.json(); if (r.ok && b.ok) statsAt = Date.now(); else console.log('stats', r.status); }
  catch (e) { console.log('stats', String((e && e.message) || e).slice(0, 80)); }
}

const rooms = new Map(); // duel code -> Set of lines
const beats = Array.from({ length: BEAT }, () => new Set()); // lines spread over the seconds, so 10,000 signals don't leave at once
let n = 0, turn = 0;

const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('hex').slice(0, 32);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(obj)); };
function seatOf(t) {
  const m = /^([a-z0-9]{8})\.([0-3])\.([a-z0-9]{1,10})\.([a-f0-9]{32})$/.exec(t || '');
  if (!m || !same(m[4], sign(`${m[1]}.${m[2]}.${m[3]}`)) || parseInt(m[3], 36) * 1000 < Date.now()) return null;
  return { code: m[1], slot: m[2] };
}
function put(line, text) { if (line.writableLength > SLOW) line.destroy(); else line.write(text); }

function open(req, res, seat) {
  let room = rooms.get(seat.code); if (!room) rooms.set(seat.code, room = new Set());
  const mine = [...room].filter(l => l.slot === seat.slot);
  if (mine.length >= PER_SEAT) mine[0].destroy();
  res.slot = seat.slot; room.add(res); n++;
  const beat = beats[n % BEAT]; beat.add(res);
  res.on('close', () => { n--; beat.delete(res); room.delete(res); if (!room.size && rooms.get(seat.code) === room) rooms.delete(seat.code); });
  res.on('error', () => {});
  req.socket.setNoDelay(true);
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.write('event: b\ndata: 1\n\n');
}
function publish(req, res) {
  let raw = '', big = false;
  req.setEncoding('utf8');
  req.on('data', d => { raw += d; if (raw.length > 4096 && !big) { big = true; send(res, 413, { error: 'Too long.' }); req.destroy(); } });
  req.on('end', () => {
    if (big) return;
    let b; try { b = JSON.parse(raw); } catch (e) { return send(res, 400, { error: 'Bad JSON.' }); }
    const room = b && rooms.get(b.c), text = 'data: ' + JSON.stringify(b && b.m) + '\n\n';
    if (room) for (const l of room) put(l, text);
    send(res, 200, { n: room ? room.size : 0 });
  });
}

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://live');
  if (u.pathname === '/live/health') return send(res, 200, { ok: KEY.length > 10, n, stats: statsAt ? Math.round((Date.now() - statsAt) / 1000) : null });
  if (KEY.length <= 10) return send(res, 503, { error: 'No key.' });
  if (u.pathname === '/live/pub' && req.method === 'POST') return same(req.headers['x-live'] || '', SECRET) ? publish(req, res) : send(res, 403, { error: 'Forbidden.' });
  if (u.pathname === '/live/s' && req.method === 'GET') {
    const seat = seatOf(u.searchParams.get('t'));
    if (!seat) return send(res, 403, { error: 'Forbidden.' });
    if (n >= MAX) return send(res, 503, { error: 'Full.' });
    return open(req, res, seat);
  }
  send(res, 404, { error: 'Not found.' });
});
srv.keepAliveTimeout = 75e3;
srv.listen(PORT, '127.0.0.1', 4096, () => console.log('live listening on 127.0.0.1:' + PORT));
setInterval(() => { turn = (turn + 1) % BEAT; for (const l of beats[turn]) put(l, 'event: b\ndata: 1\n\n'); }, 1000);
if (COLLECT) { collect(); setInterval(collect, Number(process.env.COLLECT_MS) || 60e3); }
