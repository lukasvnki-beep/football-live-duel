// Admin tab "Duels en direct" with the REAL app on two headless phones, the real admin page and the real relay/live.mjs (local only, about a minute):
//   node tools/sim/duels.mjs [folder for screenshots]
// The list (waiting, drafting, live), points equal to the phones', messages to one duel and to a match, never the players' chat.
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
process.env.PROMO_ADMIN_KEY = 'sim-admin';
const { startRedis, startServer, addFixture, replayIds, redisPipeline, callApi } = await import('./server.mjs');

const SHOTS = process.argv[2], PORT = 8821, REDIS = 6821, LIVE = 8822, KEY = 'fake-key-for-local-tests', BASE = `http://127.0.0.1:${PORT}`, HUB = `http://127.0.0.1:${LIVE}`;
const rd = await startRedis(REDIS), srv = await startServer({ port: PORT, redisPort: REDIS });
Object.assign(process.env, { API_FOOTBALL_KEY: KEY, API_RELAY_URL: HUB });
const R = c => redisPipeline(REDIS, c), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (m, c, x) => { if (!c) { bad++; console.log('BUG: ' + m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } else console.log('ok    ' + m); };
const hub = spawn('node', [path.join(path.dirname(new URL(import.meta.url).pathname), '../../relay/live.mjs')], { env: { ...process.env, LIVE_PORT: LIVE }, stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(HUB + '/live/health'); break; } catch (e) { await sleep(100); } }
const browser = await chromium.launch(), errs = []; let N = 0;
const account = async n => { const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name: 'Bot_' + n, email: `b${n}@sim.local`, uname: 'Bot_' + n, elo: 1000 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:bot_' + n, id]]); return { id, token, n }; };
async function phone() {
  const a = await account(++N), ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(a => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return;
    s('fld.me', { id: a.id, token: a.token }); s('fld.acct', { email: `b${a.n}@sim.local`, uname: 'Bot_' + a.n, age: true }); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.sound', false); s('fld.music', false); s('fld.lang', 'fr'); }, a);
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); page.acc = a; return page;
}
const until = async (p, fn, arg, ms = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; } };
const adminR = (action, x) => callApi('admin', { method: 'POST', body: { key: 'sim-admin', action, ...x } }), list = async () => (await adminR('duels')).body, inside = async x => (await adminR('matchduels', { k: '7100001', ...x })).body, rid = () => crypto.randomBytes(12).toString('hex');
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: false }); };

const f = addFixture(7100001, replayIds()[0], 1, Date.now() + 3000);
let l = await list(); ok('nothing at first', l.live === 0 && !l.matches.length, l);
const A = await phone(), B = await phone();
await A.goto(BASE + '/'); await until(A, () => !!window.__sim);
const code = await A.evaluate(async () => { const r = await fetch('/api/football?path=fixtures&id=7100001').then(r => r.json()); const s = window.__sim; s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online.code; });
l = await list(); { const i = await inside(); ok('one duel waits for a friend', l.before === 1 && l.live === 0 && l.matches[0].n.wait === 1 && i.duels[0].sides[0].name === 'Bot_1' && i.duels[0].sides[1] === null, [l, i]); }
ok('nobody to write to yet', (await adminR('duelsay', { code, t: 'x', rid: rid() })).status === 400);
await B.goto(BASE + '/#duel-' + code); await until(B, () => !!document.getElementById('jgo')); await B.evaluate(() => document.getElementById('jgo').click());
let drafting = null;
for (let i = 0; i < 120; i++) {
  const v = await Promise.all([A, B].map(p => p.evaluate(() => { const s = window.__sim.S; if (s.view === 'draft') { const b = document.querySelector('.prow:not([disabled])'); if (b) b.click(); } return s.view; })));
  if (!drafting) { const x = await list(); if (x.matches[0] && x.matches[0].n.draft) drafting = x; }
  if (v.every(x => x === 'reveal')) break; await sleep(250);
}
ok('seen while choosing players', drafting && drafting.before === 1 && drafting.live === 0, drafting);
for (const p of [A, B]) await p.evaluate(() => document.getElementById('ko').click());
for (const k of [20, 40, 58]) { f.k = k; for (const p of [A, B]) { await p.evaluate(() => window.__sim.S.eng.refresh()); await sleep(150); } }
await sleep(600);
await A.evaluate(() => FLDApp.onlinePost({ action: 'power', type: 'double', target: window.__sim.S.picks[0][0], from: 53, ord: 50, lbl: '53′' })).catch(e => console.log('      power-up not tapped: ' + e.message.slice(0, 80)));
l = await list(); const m = l.matches[0], d = (await inside()).duels[0];
ok('live: 1 duel, 2 people, minute and score', l.live === 1 && l.people === 2 && m.min > 45 && m.goals && m.goals.length === 2, l);
ok('both usernames and 2 players each', d.sides.map(x => x.name).join() === 'Bot_1,Bot_2' && d.sides.every(x => x.players.length === 2 && !x.players.includes('?')), d);
const shown = await A.evaluate(() => [...document.getElementById('app').innerText.matchAll(/(-?\d+)\s*pts/g)].slice(0, 2).map(x => Number(x[1])));
ok('same points as on the phone', d.tot && d.tot.join() === shown.join(), { admin: d.tot, shown });
// The players' chat is private
await A.evaluate(() => FLDApp.onlinePost({ action: 'say', text: 'secret-entre-nous' }));
ok('the players\' messages are never sent to the admin page', !JSON.stringify([await list(), await inside()]).includes('secret-entre-nous'));
await B.evaluate(() => window.__sim.syncOnce()); await sleep(300);

// The real admin page
const P = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); P.on('pageerror', e => errs.push('admin: ' + e.message));
await P.goto(BASE + '/admin.html#key=sim-admin'); await P.click('[data-t=duels]'); ok('admin page: the match, without any name', await until(P, () => /1 duel en cours · 2 personnes/.test(document.getElementById('out').innerText)) && !/Bot_1/.test(await P.innerText('#out')));
await shot(P, 'matchs'); await P.click('[data-m]'); ok('tap the match: who plays', await until(P, () => /Bot_1/.test(document.getElementById('out').innerText)));
await P.click('[data-d]'); ok('tap the duel: its players', await until(P, x => document.getElementById('out').innerText.includes(x), d.sides[0].players[0]));
await shot(P, 'liste-test');
await P.click('[data-one]'); await P.fill('#dw textarea', 'Les stats ont du retard, <b>vos points</b> arrivent.'); await P.click('#dw [data-go]');
ok('first tap only asks', /2 joueurs/.test(await P.textContent('#dw [data-go]')) && Number((await R([['LLEN', `duel:${code}:chat`]]))[0]) === 1);
const t0 = Date.now(); await P.click('#dw [data-go]');
const T = () => { const t = document.querySelector('.toast.adm'); return !!t && /Live Duel · Admin: Les stats ont du retard/.test(t.textContent); };
ok('both phones show it at once', await until(A, T, null, 6000) && await until(B, T, null, 6000)); console.log('      after', Date.now() - t0, 'ms');
ok('admin page says it is sent', await until(P, () => /Envoyé à 1 duel/.test(document.getElementById('dw').innerText))); await shot(B, 'joueur-annonce');
await B.evaluate(() => document.getElementById('chatfab').click()); await sleep(400);
ok('in the chat, in its own colour, no code run', await B.evaluate(() => { const x = document.querySelector('.msg.adm'); return !!x && /Live Duel · Admin/.test(x.innerText) && !x.querySelector('i,u') && x.querySelectorAll('b').length === 1; }));
await shot(B, 'joueur-chat');
await B.evaluate(() => { const b = document.getElementById('cblock'); b.click(); b.click(); }); await sleep(300);
ok('opponent blocked: the admin message stays', await B.evaluate(() => !!document.querySelector('.msg.adm') && !/secret-entre/.test(document.getElementById('clist').innerText)));

// A second duel on the same match, then a message to all; the same send twice counts once
const fx = { apiId: 7100001, home: 'a', away: 'b', kickoff: f.kickoff, status: '2H', homeTeam: { id: 1, name: 'X' }, awayTeam: { id: 2, name: 'Y' }, comp: 'X' }, teams = { a: { name: 'A', short: 'A' }, b: { name: 'B', short: 'B' } };
const [u, v] = [await account(3), await account(4)], post = (w, body) => callApi('duel', { method: 'POST', body: { pid: w.id, ptok: w.token, fx, teams, ...body } });
const c2 = (await post(u, { action: 'create' })).body.state.code; await post(v, { action: 'join', code: c2 });
const r1 = rid(); let r = await adminR('duelsay', { k: m.k, t: 'à tous', rid: r1 }); ok('message to the whole match', r.body.n === 2, r.body); r = await adminR('duelsay', { k: m.k, t: 'à tous', rid: r1 }); ok('same send again: once only', r.body.again, r.body);
const chats = (await R([['LRANGE', `duel:${code}:chat`, '0', '-1'], ['LRANGE', `duel:${c2}:chat`, '0', '-1']])).map(x => x.map(JSON.parse)); ok('each duel has it once', chats.every(x => x.filter(y => y.t === 'à tous' && y.adm).length === 1), chats);
ok('empty message refused', (await adminR('duelsay', { code, t: ' ', rid: rid() })).status === 400);
ok('wrong key refused', (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'duelsay', code, t: 'x', rid: rid() } })).status === 403 && (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'duels' } })).status === 403);
// A player can't pretend to be us
await sleep(1600); await post(u, { action: 'say', code: c2, text: 'faux', adm: 1, s: -1 }); const last = JSON.parse((await R([['LINDEX', `duel:${c2}:chat`, '-1']]))[0]); ok('a player cannot send an admin message', last.t === 'faux' && !last.adm && last.s === 0, last);
for (const n of ['LiveDuel', 'Live_Duel', 'Admin_1', 'a_dmin']) { const x = await callApi('account', { method: 'POST', body: { action: 'uname', id: u.id, token: u.token, uname: n } }); ok('username refused: ' + n, /not allowed/.test(x.body.error), x); }
// 3,000 people at once: 1,500 more duels on the same match
{ const k = `duel:${code}:`, [keys] = await R([['KEYS', k + '*']]), vals = await R(keys.map(x => x.endsWith(':powers') || x.endsWith(':chat') ? ['EXISTS', x] : ['GET', x])), N = 1500, cs = [];
  for (let i = 0; i < N; i++) { const c = 'zz' + String(i).padStart(6, 'x'), cmds = [['ZADD', 'pq:ko', String(Date.parse(f.kickoff)), c]]; cs.push(c);
    keys.forEach((x, j) => { if (typeof vals[j] !== 'string') return; let v = vals[j]; if (/:p[01]$/.test(x)) { const o = JSON.parse(v), s = x.slice(-1); v = JSON.stringify({ ...o, name: 'Fan_' + i + '_' + s, pid: 'q' + s + String(i).padStart(6, '0') }); } cmds.push(['SET', x.replace(code, c), x.endsWith(':meta') ? v.replaceAll(code, c) : v, 'EX', '120']); });
    await R(cmds); }
  const time = async g => { const t = Date.now(), x = await g(); return [Date.now() - t, x]; };
  const [t1, a] = await time(list), [t2] = await time(list), [t3, p0] = await time(inside), [t4, s1] = await time(() => inside({ q: 'fan_1234_1' })), [, pl] = await time(() => inside({ page: 999 }));
  ok(`3,000 people: matches in ${t1} ms, then ${t2} ms; a page of duels in ${t3} ms (${Math.round(JSON.stringify(p0).length / 1024)} KB); search in ${t4} ms`, a.live === N + 1 && a.people === 2 * N + 2 && Math.max(t1, t2, t3, t4) < 4000 && JSON.stringify(a).length < 2000, { a });
  ok('50 duels at a time', p0.duels.length === 50 && p0.duels.every(x => x.tot) && p0.pages === 31 && pl.page === 30 && pl.duels.length > 0 && pl.duels.length <= 50, [p0.pages, pl.page, pl.duels.length]); ok('one username found', s1.total === 1 && s1.duels[0].sides[1].name === 'Fan_1234_1', s1.total);
  await P.reload(); await P.click('[data-t=duels]'); await until(P, () => !!document.querySelector('[data-m]')); await P.click('[data-m]'); await until(P, () => document.querySelectorAll('[data-d]').length === 50);
  await P.click('[data-p="1"]'); ok('next page', await until(P, () => /51 à 100/.test(document.getElementById('out').innerText))); await P.fill('#dq', 'FAN_77_0'); ok('search on the page', await until(P, () => document.querySelectorAll('[data-d]').length === 1 && /Fan_77_0/.test(document.getElementById('dls').innerText)));
  await R([['SET', `duel:${cs[3]}:final`, '{"tot":[1,2]}', 'EX', '60']]); ok('a duel that ends leaves at once', (await list()).live === N);
  const tm = Date.now(), all = await adminR('duelsay', { k: '7100001', t: 'grand soir', rid: rid() }); ok(`message to all of them in ${Date.now() - tm} ms`, all.body.n === N + 1 && Date.now() - tm < 15000, all.body); // the second duel is still choosing players
  const z = (await R(cs.map(c => ['KEYS', `duel:${c}:*`]))).flat(); await R([['DEL', ...z], ['ZREM', 'pq:ko', ...cs]]); }
// Against the computer: the real app on a phone (signed in), then guests and thousands of others
{ const C = await phone(); await C.addInitScript(() => localStorage.setItem('fld.statsdev', '1')); const sent = []; C.on('request', q => { if (/api\/ping/.test(q.url()) && q.method() === 'POST') sent.push(q.postData()); });
  const ua = { 'user-agent': 'Mozilla/5.0 (iPhone)', 'x-forwarded-for': '9.9.9.9' }, ping = (e, who, h) => callApi('ping', { method: 'POST', headers: { ...ua, ...h }, body: { e: [e], who } }), ko = Date.parse(f.kickoff);
  await C.goto(BASE + '/'); await until(C, () => !!window.__sim); await sleep(4300);
  ok('nothing about a match before a duel', sent.length > 0 && !sent.some(x => x.includes('7100001')), sent);
  // The whole path by hand: match, Computer, two players, follow live
  addFixture(7100003, replayIds()[2], 1, Date.now() + 40e3); await C.reload(); await until(C, () => [...document.querySelectorAll('button')].some(b => /⚔/.test(b.textContent) && b.offsetParent)); await C.evaluate(() => [...document.querySelectorAll('button')].find(b => /⚔/.test(b.textContent) && b.offsetParent).click());
  await until(C, () => !!document.querySelector('[data-mode=cpu]')); await C.evaluate(() => { document.querySelector('[data-mode=cpu]').click(); document.getElementById('mgo').click(); });
  for (const n of [3, 6]) { await until(C, () => document.querySelectorAll('.prow:not([disabled])').length > 8); await C.evaluate(n => document.querySelectorAll('.prow:not([disabled])')[n].click(), n); } await C.click('#lock'); await until(C, () => !!document.getElementById('ko'));
  await C.evaluate(() => document.getElementById('ko').click()); await sleep(4600);
  const on = sent.map(x => JSON.parse(x)).filter(x => x.e.some(y => y[0] === 'on' && y[3])).pop();
  ok('a real duel against the computer: the app says it within 5 s', on && on.e.find(y => y[0] === 'on')[3] === 7100003 && on.who.id === C.acc.id, [sent, await C.evaluate(() => window.__sim.S.view)]);
  if (on) on.e = [['on', 'phone00001', 'd', 7100001, ko]]; // from here on the first match, already under way
  // The headless browser is a bot for the counters: its own message is sent again as a phone
  await ping(on.e.find(y => y[0] === 'on'), on.who);
  let x = await list(), i = await inside({ st: 'cpu' }); ok('counted on the match, with the username', x.cpu === 1 && x.matches[0].cpu === 1 && i.names.join() === 'Bot_' + C.acc.n && i.guests === 0, [x, i]);
  await ping(on.e.find(y => y[0] === 'on'), on.who); await ping(['on', 'guest00001', 'd', 7100001, ko]); await ping(['on', 'guest00002', '', 7100001, ko], { id: C.acc.id, token: 'wrong' });
  i = await inside({ st: 'cpu' }); ok('same account once, guests without a name, wrong sign-in key = guest', i.names.length === 1 && i.guests === 2 && i.match.cpu === 3, i);
  for (const bad of [['on', 'guest00003', 'd', '7100001;x', ko], ['on', 'guest00003', 'd', 7100001, 'x'], ['on', 'guest00003', 'd', 555, ko], ['on', 'guest00003', 'd', { a: 1 }, ko]]) await ping(bad);
  x = await list(); ok('made-up matches are not listed', x.cpu === 3 && x.matches.length === 1, x);
  const g = addFixture(7100002, replayIds()[1], 1, Date.now() + 3000); g.k = 20; await callApi('football', { query: { path: 'fixtures', id: '7100002' } }); await fetch(BASE + '/api/football?path=fixtures&id=7100002'); await ping(['on', 'guest00004', 'd', 7100002, Date.parse(g.kickoff)]);
  x = await list(); const y = await inside({ k: '7100002' }); ok('a match with nobody online: still listed, opens on the computer duels', x.matches.length === 2 && x.matches[1].cpu === 1 && / – /.test(x.matches[1].title) && y.st === 'cpu' && y.guests === 1, [x, y]);
  const M = 3000; await R([['ZADD', 'cpu:7100001', ...Array.from({ length: M }, (_, i) => [String(Date.now() - 1000 - i), 'z' + String(i).padStart(7, '0') + ':Solo_' + i]).flat()], ...Array.from({ length: M }, (_, i) => ['SET', 'pl:z' + String(i).padStart(7, '0'), JSON.stringify({ uname: 'Solo_' + i }), 'EX', '120'])]);
  let t = Date.now(); x = await list(); const t1 = Date.now() - t; t = Date.now(); i = await inside({ st: 'cpu', page: 1 }); const t2 = Date.now() - t, s = await inside({ st: 'cpu', q: 'solo_1234' });
  ok(`3,000 more against the computer: matches in ${t1} ms, a page in ${t2} ms`, x.cpu === M + 4 && i.names.length === 50 && i.pages === 61 && s.names.join() === 'Solo_1234' && Math.max(t1, t2) < 2000, [x, i.pages, s]);
  await P.reload(); await P.click('[data-t=duels]'); ok('admin page: the count on the match', await until(P, () => /3\D?003 contre l'ordi/.test(document.getElementById('out').innerText)), await P.innerText('#out')); await shot(P, 'ordi-matchs');
  await P.click('[data-m]'); await until(P, () => !!document.querySelector('[data-k=cpu]')); await P.click('[data-k=cpu]'); ok('admin page: the usernames', await until(P, () => document.querySelectorAll('.nm').length === 50)); await shot(P, 'ordi-liste');
  await P.click('[data-k=""]'); ok('and back to the online duels', await until(P, () => document.querySelectorAll('[data-d]').length === 2));
  await R([['ZADD', 'cpu:7100001', ...(await R([['ZRANGE', 'cpu:7100001', '0', '-1']]))[0].flatMap(m => [String(Date.now() - 16 * 60e3), m])]]); ok('gone 15 minutes after the app was closed', (await list()).cpu === 1); }
// Admin page left open while a new version goes live: reloads itself on the same tab, not while a message is being typed
{ await P.reload(); await until(P, () => !!document.querySelector('[data-m]')); await P.evaluate(() => { window.__old = 1; }); await P.route('**/api/ping', r => r.fulfill({ json: { v: 'new-version' } })); await P.click('[data-m]'); await until(P, () => !!document.getElementById('all')); await P.click('#all'); await P.fill('#dw textarea', 'en train d\'écrire');
  await P.evaluate(() => fresh()); await sleep(500); ok('new version: a message being typed is kept', await P.evaluate(() => window.__old === 1 && !!document.querySelector('#dw textarea').value));
  await P.click('#dw [data-x]'); await P.evaluate(() => { fresh(); }); ok('new version: the admin page reloads itself, still signed in, same tab', await until(P, () => !window.__old && !!document.querySelector('[data-m]'))); await P.unroute('**/api/ping'); }
// Phone that opens the duel after the message: told once
const seen = () => B.evaluate(() => { const l = window.__sim.S.online.chat || []; return l.filter(m => m.adm).length; });
await B.reload(); ok('duel reopened: message not shown twice', await until(B, () => window.__sim && window.__sim.S.online && (window.__sim.S.online.chat || []).length) && await seen() === 3 && !await B.evaluate(() => !!document.querySelector('.toast.adm')));
// Given up: no longer in the list
await post(B.acc, { action: 'forfeit', code }); l = await inside(); ok('finished duel leaves the list', !JSON.stringify(l).includes(code), l);
ok('no error on any page', !errs.length, errs.slice(0, 3));
console.log('BUGS FOUND: ' + (bad || 'none')); hub.kill(); await browser.close(); srv.close(); rd.kill(); process.exit(bad ? 1 : 0);
