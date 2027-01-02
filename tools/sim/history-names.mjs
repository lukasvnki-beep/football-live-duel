// "My duels" after a full online duel with the REAL app on two headless phones (local only, about a minute): each player must see
// the OTHER one's name, with the score from their own side. The account is refreshed on both phones just before the end (that
// wrote the invited player's own name over the host's until Dec 27). Then: lists saved with the wrong name repair themselves, on
// the phone and in the account, and an accepted challenge no longer shows next to the same duel under Ongoing.
//   node tools/sim/history-names.mjs
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { startRedis, startServer, addFixture, replayIds, redisPipeline, callApi } = await import('./server.mjs');

const PORT = Number(process.env.SIM_PORT) || 8871, REDIS = PORT - 2000, BASE = `http://127.0.0.1:${PORT}`;
const rd = await startRedis(REDIS), srv = await startServer({ port: PORT, redisPort: REDIS });
const R = c => redisPipeline(REDIS, c), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (m, c, x) => { if (!c) { bad++; console.log('BUG: ' + m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } else console.log('ok    ' + m); };
const browser = await chromium.launch(), errs = []; let N = 0;
async function phone() {
  const n = ++N, id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), a = { id, token, n };
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name: 'Bot_' + n, email: `b${n}@sim.local`, uname: 'Bot_' + n, elo: 1000 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:bot_' + n, id]]);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(a => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return;
    s('fld.me', { id: a.id, token: a.token }); s('fld.acct', { email: `b${a.n}@sim.local`, uname: 'Bot_' + a.n, age: true }); s('fld.names', ['Bot_' + a.n, 'Friend']); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.sound', false); s('fld.music', false); s('fld.lang', 'fr'); }, a);
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); page.acc = a; return page;
}
const until = async (p, fn, arg, ms = 20000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; } };
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('fld.history') || '[]').find(x => x.online));
const account = async p => JSON.parse((await R([['GET', 'pl:' + p.acc.id]]))[0]).data?.history?.find(x => x.online);
const row = async p => { await p.click('#tab-duels'); await sleep(1500); return p.evaluate(() => (document.querySelector('.hrow') || {}).innerText || ''); };

const f = addFixture(7200001, replayIds()[0], 1, Date.now() + 3000), A = await phone(), B = await phone();
await A.goto(BASE + '/'); await until(A, () => !!window.__sim);
const code = await A.evaluate(async () => { const r = await fetch('/api/football?path=fixtures&id=7200001').then(r => r.json()), s = window.__sim; s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online.code; });
await R([['HSET', 'inv:' + B.acc.id, code, JSON.stringify({ from: A.acc.id, name: 'Bot_1', title: 'Test', at: Date.now() })]]);
const invs = async () => (await callApi('league', { method: 'POST', body: { action: 'inbox', id: B.acc.id, token: B.acc.token } })).body.invs;
ok('the friend gets the challenge', (await invs()).length === 1);
await B.goto(BASE + '/#duel-' + code); await until(B, () => !!document.getElementById('jgo')); await B.evaluate(() => document.getElementById('jgo').click());
for (let i = 0; i < 120; i++) {
  const v = await Promise.all([A, B].map(p => p.evaluate(() => { const s = window.__sim.S; if (s.view === 'draft') { const b = document.querySelector('.prow:not([disabled])'); if (b) b.click(); } return s.view; })));
  if (v.every(x => x === 'reveal')) break; await sleep(250);
}
ok('accepted from the link: no longer shown as a challenge', !(await invs()).length, await invs());
for (const p of [A, B]) await p.evaluate(() => document.getElementById('ko').click());
// No duel code any more (Jan 2): on a new phone, signing in is enough. My duels lists the duel, and a tap gives the player's own seat back.
{ const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } }); await ctx.addInitScript(a => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return; s('fld.me', { id: a.id, token: a.token }); s('fld.acct', { email: `b${a.n}@sim.local`, uname: 'Bot_' + a.n, age: true }); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.lang', 'fr'); }, B.acc);
  const C = await ctx.newPage(); C.on('pageerror', e => errs.push(e.message)); await C.goto(BASE + '/'); await until(C, () => !!window.__sim); await C.click('#tab-duels'); await C.waitForSelector(`[data-code="${code}"]`, { timeout: 8000 }).catch(() => {});
  ok('new phone: the duel is in My duels', await C.locator(`[data-code="${code}"]`).count() === 1); await C.click(`[data-code="${code}"]`).catch(() => {}); await until(C, () => ['reveal', 'live'].includes(window.__sim.S.view), null, 8000);
  const st = await C.evaluate(() => { const s = window.__sim.S; return { view: s.view, slot: s.online && s.online.slot, tok: !!(s.online && s.online.token), code: /code/i.test(document.getElementById('app').innerText) }; }); ok('one tap gives the own seat back, without a code', ['reveal', 'live'].includes(st.view) && st.slot === 1 && st.tok && !st.code, st); await ctx.close(); }
for (const k of [20, 58]) { f.k = k; for (const p of [A, B]) { await p.evaluate(() => window.__sim.S.eng.refresh()); await sleep(200); } }
f.k = f.P.frames.length - 1;
for (const p of [A, B]) await p.evaluate(async () => { await window.__sim.checkUname(); await window.__sim.S.eng.refresh(); });
for (const p of [A, B]) { if (!await until(p, () => window.__sim.S.view === 'result', null, 5000)) await p.evaluate(() => window.__sim.finishDuel()); }
await until(A, () => JSON.parse(localStorage.getItem('fld.history') || '[]').some(x => x.fin), null, 60000); await until(B, () => JSON.parse(localStorage.getItem('fld.history') || '[]').some(x => x.fin), null, 60000);
const a = await saved(A), b = await saved(B), off = JSON.parse((await R([['GET', `duel:${code}:final`]]))[0]).tot;
ok('host: against the friend, own score first', a.names.join() === 'Bot_1,Bot_2' && a.tot.join() === off.join(), { a, off });
ok('invited player: against the host, own score first', b.names.join() === 'Bot_2,Bot_1' && b.tot.join() === [...off].reverse().join(), { b: { ...b, d: 0 }, off });
await sleep(800);
// A list saved with the bug, on the phone and in the account
await B.evaluate(() => { const h = JSON.parse(localStorage.getItem('fld.history')); h.forEach(x => { x.names = ['Bot_2', 'Bot_2']; }); localStorage.setItem('fld.history', JSON.stringify(h)); });
{ const p = JSON.parse((await R([['GET', 'pl:' + B.acc.id]]))[0]); p.data.history.forEach(x => { x.names = ['Bot_2', 'Bot_2']; }); await R([['SET', 'pl:' + B.acc.id, JSON.stringify(p)]]); }
await B.goto(BASE + '/?again'); await until(B, () => !!window.__sim); const txt = await row(B); await sleep(1000);
ok('wrong name repaired in My duels', /Bot_1/.test(txt) && !/Bot_2/.test(txt), txt);
ok('and on the phone, details kept', (x => x.names.join() === 'Bot_2,Bot_1' && Array.isArray(x.d))(await saved(B)), await saved(B));
ok('and in the account', (await account(B)).names.join() === 'Bot_2,Bot_1', (await account(B)).names);
await B.click('#tab-profile'); await sleep(500); ok('own name on Profile', /Bot_2/i.test(await B.innerText('#app')) );
ok('no page error', !errs.length, errs);
await browser.close(); srv.close && srv.close(); rd.kill();
console.log('BUGS FOUND:', bad || 'none'); process.exit(bad ? 1 : 0);
