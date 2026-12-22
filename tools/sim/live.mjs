// Instant chat test with the REAL app on two headless phones and the real relay/live.mjs (local only, about 1 minute):
//   node tools/sim/live.mjs
// Speed of messages and emotes, order and duplicates, server stopped then back, spam limit, block, report, wrong tickets.
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { startRedis, startServer, addFixture, replayIds, redisPipeline } from './server.mjs';

const PORT = 8811, REDIS = 6811, LIVE = 8812, KEY = 'fake-key-for-local-tests', BASE = `http://127.0.0.1:${PORT}`, HUB = `http://127.0.0.1:${LIVE}`;
const rd = await startRedis(REDIS), srv = await startServer({ port: PORT, redisPort: REDIS });
Object.assign(process.env, { API_FOOTBALL_KEY: KEY, API_RELAY_URL: HUB });
const R = c => redisPipeline(REDIS, c), sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok    ' : 'FAIL  ') + m); };
const hub = async () => { const p = spawn('node', [path.join(path.dirname(new URL(import.meta.url).pathname), '../../relay/live.mjs')], { env: { ...process.env, LIVE_PORT: LIVE }, stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { await fetch(HUB + '/live/health'); return p; } catch (e) { await sleep(100); } } throw new Error('live.mjs did not start'); };
let h = await hub();
const browser = await chromium.launch(); const errs = []; let N = 0;
async function phone() {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), n = ++N;
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name: 'Bot' + n, email: `b${n}@sim.local`, uname: 'bot' + n, elo: 1000 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:bot' + n, id]]);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(a => {
    const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return;
    s('fld.me', { id: a.id, token: a.token }); s('fld.acct', { email: `b${a.n}@sim.local`, uname: 'bot' + a.n, age: true }); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.sound', false); s('fld.music', false); s('fld.lang', 'en');
  }, { id, token, n });
  const page = await ctx.newPage(); page.polls = 0;
  page.on('pageerror', e => errs.push(e.message)); page.on('request', r => { if (r.method() === 'GET' && r.url().includes('/api/duel?')) page.polls++; });
  return page;
}
const until = async (p, fn, arg, ms = 20000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 20 }); return true; } catch (e) { return false; } };
const f = addFixture(7100001, replayIds()[0], 1, Date.now() + 3000);
const A = await phone(), B = await phone();
await A.goto(BASE + '/'); await until(A, () => !!window.__sim);
const code = await A.evaluate(async () => { const r = await fetch('/api/football?path=fixtures&id=7100001').then(r => r.json()); const s = window.__sim; s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online.code; });
await B.goto(BASE + '/#duel-' + code); await until(B, () => !!document.getElementById('jgo')); await B.evaluate(() => document.getElementById('jgo').click());
for (let i = 0; i < 120; i++) { // draft
  const v = await Promise.all([A, B].map(p => p.evaluate(() => { const s = window.__sim.S; if (s.view === 'draft') { const b = document.querySelector('.prow:not([disabled])'); if (b) b.click(); } return s.view; })));
  if (v.every(x => x === 'reveal')) break; await sleep(300);
}
for (const p of [A, B]) await p.evaluate(() => document.getElementById('ko').click());
f.k = 20; for (const p of [A, B]) await p.evaluate(() => window.__sim.S.eng.refresh());
ok(await until(A, () => FLDLive.up()) && await until(B, () => FLDLive.up()), 'both phones have their open line in the live duel');

// Every chat line the other phone shows, with the time it got there
for (const p of [A, B]) await p.evaluate(() => { window.__got = {}; window.__em = []; const c = () => (window.__sim.S.online.chat || []).forEach(m => { if (!__got[m.id]) __got[m.id] = { t: m.t, s: m.s, at: Date.now() }; }); setInterval(c, 5); const o = FLDAvatar.incoming; FLDAvatar.incoming = m => { __em.push({ em: m.em, at: Date.now() }); return o(m); }; });
const say = (p, b) => p.evaluate(async b => { const t = Date.now(); try { await FLDApp.onlinePost({ action: 'say', ...b }); return { t, ok: true }; } catch (e) { return { t, ok: false, e: e.message }; } }, b);
const arrives = async (p, text, ms) => await until(p, t => Object.values(__got).some(x => x.t === t), text, ms) ? p.evaluate(t => Object.values(__got).find(x => x.t === t).at, text) : null;
const emotes = p => p.evaluate(() => __em);
{
  const s = await say(A, { em: 'gg' }); await until(B, () => __em.length === 1, null, 5000); const e = await emotes(B);
  ok(e.length === 1 && e[0].at - s.t < 1000, `first emote, chat closed: on the other phone after ${e[0] ? e[0].at - s.t : '∞'} ms (it was up to 15 s)`);
  const s2 = await say(B, { text: 'bien joué' }), t2 = await arrives(A, 'bien joué', 5000); ok(t2 && t2 - s2.t < 1000, `message: after ${t2 - s2.t} ms`);
  ok(await B.evaluate(() => (window.__sim.S.online.chat || []).filter(m => m.t === 'bien joué').length) === 1, 'my own message shows once');
}
await B.evaluate(() => document.getElementById('chatfab').click());
A.polls = B.polls = 0; await sleep(6500); ok(B.polls <= 1, `chat open for 6.5 s: ${B.polls} request(s) to the server (it was 2 to 3)`);
{ // a poll answered with an older list than what the line already brought
  await sleep(4000); const [x, y] = [say(A, { text: 'un' }), sleep(320).then(() => say(A, { text: 'deux' }))]; for (let i = 0; i < 6; i++) { B.evaluate(() => window.__sim.syncOnce()); await sleep(60); } await x; await y;
  await sleep(800); for (let i = 0; i < 2; i++) await B.evaluate(() => window.__sim.syncOnce());
  const l = await B.evaluate(() => window.__sim.S.online.chat.map(m => m.t)); ok(l.filter(t => t === 'un').length === 1 && l.filter(t => t === 'deux').length === 1 && l.indexOf('un') < l.indexOf('deux'), 'messages crossing a refresh: none lost, none twice, in order');
}
{ // spam
  await sleep(10500); let yes = 0, no = 0; for (let i = 0; i < 12; i++) { (await say(A, { text: 'spam ' + i })).ok ? yes++ : no++; await sleep(310); }
  ok(yes >= 5 && yes <= 10 && no >= 2, `12 messages in 4 s: ${yes} sent, ${no} refused`); await sleep(300);
  ok(await B.evaluate(() => Object.values(__got).filter(x => /^spam/.test(x.t)).length) === yes, 'refused messages never reach the other phone');
}
{ // word filter
  await sleep(10500); await say(A, { text: 'espèce de connard' }); await until(B, () => Object.values(__got).some(x => /^espèce/.test(x.t)), null, 4000);
  ok(await B.evaluate(() => { const m = Object.values(__got).find(x => /^espèce/.test(x.t)); return !!m && !/connard/.test(m.t); }), 'insults are masked before they leave the server');
}
{ // server stopped
  h.kill('SIGKILL'); await sleep(500); ok(!await B.evaluate(() => FLDLive.up()), 'line cut: the phone knows it');
  const s = await say(A, { text: 'coupure' }), t = await arrives(B, 'coupure', 8000); ok(s.ok && t && t - s.t < 5000, `server stopped: the message still arrives, after ${t && t - s.t} ms (asking every 3 s)`);
  h = await hub(); ok(await until(A, () => FLDLive.up(), null, 30000) && await until(B, () => FLDLive.up(), null, 30000), 'server back: both phones reconnect by themselves');
  await sleep(31000 - (Date.now() - s.t)); const s2 = await say(A, { text: 'retour' }), t2 = await arrives(B, 'retour', 8000); ok(t2 && t2 - s2.t < 1000, `and it is instant again (${t2 - s2.t} ms)`);
}
{ // report = also blocks; the blocked player's emotes and messages don't show
  await B.evaluate(() => { const b = document.getElementById('creport'); b.click(); b.click(); }); await sleep(800);
  ok(Number((await R([['LLEN', 'reports']]))[0]) === 1, 'Report still saves the chat'); const n0 = (await emotes(B)).length;
  await say(A, { em: 'gg' }); await say(A, { text: 'tu me vois ?' }); await sleep(1200);
  ok((await emotes(B)).length === n0 && !/tu me vois/.test(await B.evaluate(() => document.getElementById('clist').innerText)), 'blocked: no emote and no message on the screen');
}
{ // strangers
  const u = new URL(await A.evaluate(() => window.__sim.S.online.state.live)), t = u.searchParams.get('t'), get = async t => { const c = new AbortController(), r = await fetch(HUB + '/live/s?t=' + t, { signal: c.signal }); c.abort(); return r.status; };
  const bad = [t.replace(/^.{8}/, 'aaaaaaaa'), t.slice(0, -1) + (t.endsWith('0') ? '1' : '0'), code + '.0', '']; ok((await Promise.all(bad.map(get))).every(x => x === 403), 'no way to listen to a duel without its own ticket');
  ok((await fetch(HUB + '/live/pub', { method: 'POST', body: JSON.stringify({ c: code, m: { t: 'x' } }) })).status === 403, 'nobody but our server can send a message');
  const v = await (await fetch(`${BASE}/api/duel?code=${code}`)).json(); ok(v.live === null && !v.chat.length, 'someone with only the link gets no ticket and no chat');
}
ok(!errs.length, 'no error in the app ' + errs.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} FAILED` : '\nall good'); h.kill(); await browser.close(); srv.close(); rd.kill(); process.exit(fails ? 1 : 0);
