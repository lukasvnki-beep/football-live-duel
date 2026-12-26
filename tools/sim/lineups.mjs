// Duels that open with the official lineups (Dec 26): 🔔, invite before the lineups, both phones waiting, the draft opening by itself,
// cancelling until kickoff, invites over at kickoff. Real app on two headless phones (local only, about a minute):
//   node tools/sim/lineups.mjs [folder for screenshots]
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { startRedis, startServer, addFixture, replayIds, redisPipeline, callApi, loadReplay } = await import('./server.mjs');
const { lineupsOut, waitCmds } = await import('../../api/_lineups.js');

const SHOTS = process.argv[2], LANG = process.argv[3] || 'fr', K = Number(process.env.SIM_K || 0), PORT = 8831 + K, REDIS = 6831 + K, BASE = `http://127.0.0.1:${PORT}`, H = 3600e3;
const rd = await startRedis(REDIS), srv = await startServer({ port: PORT, redisPort: REDIS });
const R = c => redisPipeline(REDIS, c), sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (m, c, x) => { if (!c) { bad++; console.log('BUG: ' + m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } else console.log('ok    ' + m); };
let N = 0; const account = async () => { const n = ++N, id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), name = ['', 'Kolminho', 'Lukas_10'][n] || 'Bot_' + n;
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name, email: `b${n}@sim.local`, uname: name, elo: 1000 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:' + name.toLowerCase(), id]]); return { id, token, n, name }; };
const post = (w, body, api = 'duel') => callApi(api, { method: 'POST', body: { pid: w.id, ptok: w.token, id: w.id, token: body.code || api === 'duel' ? undefined : w.token, ...body } });
const get = (w, code) => callApi('duel', { query: { code }, headers: { 'x-fld-auth': w.id + ':' + w.token } });
const inbox = async w => (await post(w, { action: 'inbox' }, 'league')).body;
const body = f => { const r = f.P.R; return { fx: { apiId: f.apiId, home: 't' + r.home.id, away: 't' + r.away.id, comp: r.comp, leagueId: r.leagueId, kickoff: f.kickoff, status: 'NS', homeTeam: r.home, awayTeam: r.away }, teams: { ['t' + r.home.id]: { name: r.home.name, short: 'HOM' }, ['t' + r.away.id]: { name: r.away.name, short: 'AWA' } } }; };
const move = async (code, ko) => { const [m] = await R([['GET', `duel:${code}:meta`]]), x = JSON.parse(m); x.fx.kickoff = new Date(ko).toISOString(); x.created = ko - H; await R([['SET', `duel:${code}:meta`, JSON.stringify(x), 'EX', '9999']]); };

// ---- Server: finding the lineups ----
const rds = async c => R(c), xi = n => ({ team: { id: n, name: 'T' + n }, startXI: Array.from({ length: 11 }, (_, i) => ({ player: { id: n * 100 + i } })) });
{ let asked = 0, l = []; const ask = async () => { asked++; return l; };
  let r = await lineupsOut(rds, ['1', '2'], ask); ok('not out: said so, one question per match', !r.out.length && asked === 2);
  await Promise.all(Array.from({ length: 20 }, () => lineupsOut(rds, ['1', '2'], ask))); ok('20 phones in the same minute: no more questions', asked === 2, asked);
  await R([['DEL', 'luc:1', 'luc:2']]); l = [xi(1), { ...xi(2), startXI: xi(2).startXI.slice(0, 9) }]; r = await lineupsOut(rds, ['1'], ask); ok('half a lineup does not count', !r.out.length);
  await R([['DEL', 'luc:1']]); l = [xi(1), xi(2)]; r = await lineupsOut(rds, ['1'], ask); ok('out', r.out.join() === '1'); const n = asked; r = await lineupsOut(rds, ['1'], ask); ok('then known without asking', r.out.join() === '1' && asked === n);
  await R([['DEL', 'luc:2']]); r = await lineupsOut(rds, ['2'], async () => { throw new Error('down'); }); ok('football data down: still waiting, no crash', !r.out.length);
  ok('a match already started has nobody to tell', !waitCmds('x', { apiId: 5, kickoff: new Date(Date.now() - 1).toISOString() }).length); }

// ---- Server: invites and cancelling ----
const ids = replayIds(), [A, B, C] = [await account(), await account(), await account()]; await R([['SADD', 'fr:' + A.id, B.id, C.id], ['SADD', 'fr:' + B.id, A.id]]);
{ const f = addFixture(7200001, ids[3], 1, Date.now() + 5 * H); f.noLu = true;
  let r = await post(A, { action: 'create', ...body(f) }); ok('duel with a friend 5 h before', r.status === 200, r.body); const code = r.body.state.code;
  ok('both are told when the lineups come', (await R([['SISMEMBER', 'ld:7200001', A.id]]))[0] === 1 && Number((await R([['ZSCORE', 'pq:lu', '7200001']]))[0]) > 0);
  await post(A, { action: 'invite', to: B.id, duel: code }, 'league'); ok('friend sees the invite', (await inbox(B)).invs.length === 1);
  r = await post(A, { action: 'cancel', code }); ok('invite withdrawn', r.status === 200 && !(await inbox(B)).invs.length && !(await inbox(B)).cans.length);
  r = await post(A, { action: 'create', ...body(f) }); const c2 = r.body.state.code; ok('match free again at once', r.status === 200);
  await post(A, { action: 'invite', to: B.id, duel: c2 }, 'league'); await move(c2, Date.now() - 3 * 60e3);
  ok('nobody accepted at kickoff: invite gone', !(await inbox(B)).invs.length); r = await post(B, { action: 'join', code: c2 }); ok('too late to accept', r.status === 410 && r.body.lapsed, r.body);
  ok('not in My duels', !(await post(A, { action: 'mine' })).body.duels.length && (await get(A, c2)).status === 404);
  // Accepted, players chosen, match started
  r = await post(A, { action: 'create', ...body(f) }); const c3 = r.body.state.code; await post(B, { action: 'join', code: c3 }); let s = (await get(A, c3)).body;
  for (let i = 0; i < 4; i++) { const w = [A, B][i % 2 ? 1 - s.draft.first : s.draft.first]; await post(w, { action: 'pick', code: c3, id: 'p' + (i + 1), pl: { name: 'P' + i, team: 'x' } }); }
  await R([['SET', 'fxn:7200001', JSON.stringify({ at: Date.now(), c: {}, goals: {}, fixture: { id: 7200001, date: f.kickoff, status: { short: '1H', elapsed: 3 } }, events: [], lineups: [] })]]);
  r = await post(B, { action: 'cancel', code: c3 }); ok('match running, even with a wrong kickoff time: no cancel', r.status === 409, r.body); await R([['DEL', 'fxn:7200001']]);
  await move(c3, Date.now() - 1000); r = await post(B, { action: 'cancel', code: c3 }); ok('after kickoff: no cancel', r.status === 409, r.body);
  await move(c3, Date.now() + H); r = await post(B, { action: 'cancel', code: c3 }); ok('before kickoff, players chosen: cancelled', r.status === 200, r.body);
  const g = (await get(A, c3)).body.gone, me = (await get(B, c3)).body.gone, cans = (await inbox(A)).cans; ok('the other one learns who did it', g && g.by === 'Lukas_10' && !g.mine && me.mine && cans.length === 1 && cans[0].by === 'Lukas_10', [g, me, cans]);
  ok('nobody else is told, no id sent', !(await inbox(B)).cans.length && !JSON.stringify([g, cans]).includes(B.id)); await post(A, { action: 'dropcan', duel: c3 }, 'league'); ok('told once', !(await inbox(A)).cans.length);
  r = await post(C, { action: 'cancel', code: (await post(A, { action: 'create', ...body(f) })).body.state.code }); ok('a stranger cannot cancel', r.status === 403); }

// ---- The app on two phones ----
await R([['FLUSHALL']]); N = 0; const [P1, P2] = [await account(), await account()]; await R([['SADD', 'fr:' + P1.id, P2.id], ['SADD', 'fr:' + P2.id, P1.id]]);
const { FX } = await import('./server.mjs'); FX.clear(); const f = addFixture(7300001, ids[40], 1, Date.now() + 70 * 60e3); f.noLu = true; addFixture(7300002, ids[60], 1, Date.now() + 65 * 60e3); const far = addFixture(7300003, ids[80], 1, Date.now() + 80 * 60e3); far.noLu = true;
const browser = await chromium.launch(), errs = [];
const phone = async a => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(([a, LANG]) => { if (location.protocol === 'about:') return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return; s('fld.me', { id: a.id, token: a.token }); s('fld.acct', { email: `b${a.n}@sim.local`, uname: a.name, age: true }); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.sound', false); s('fld.music', false); s('fld.lang', LANG); }, [a, LANG]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
const until = async (p, fn, arg, ms = 12000) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 50 }); return true; } catch (e) { return false; } };
const shot = async (p, n) => { if (SHOTS) { await sleep(500); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } }, txt = p => p.evaluate(() => document.body.innerText), view = p => p.evaluate(() => window.__sim.S.view);
const [X, Y] = [await phone(P1), await phone(P2)];
await Promise.all([X, Y].map(p => p.goto(BASE + '/'))); await until(X, () => document.querySelectorAll('.mrow[data-f^=r]').length >= 3);
await until(X, () => document.querySelector('[data-f=r7300002] .mcta'));
ok('lineups out: Challenge. Not out: waiting, with a bell', await X.evaluate(() => !!document.querySelector('[data-f=r7300002] .mcta') && !!document.querySelector('[data-f=r7300001] [data-lub]') && !document.querySelector('[data-f=r7300001] .mcta')));
await X.click('[data-f=r7300003] [data-lub]'); ok('bell on the line: on, and the match does not open', await until(X, () => document.querySelector('[data-f=r7300003] .mbell.on')) && !await X.$('#msheet') && (await sleep(300), (await R([['SISMEMBER', 'lf:7300003', P1.id]]))[0] === 1));
await sleep(200); await X.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await shot(X, '1-matchs');
await X.click('[data-f=r7300001]'); ok('tap: bell and invite, no draft', await until(X, () => document.getElementById('luinv') && document.getElementById('lu-bell'))); await shot(X, '2-avant-les-compos');
await X.click('#luinv'); ok('invite screen', await until(X, () => window.__sim.S.view === 'wait' && document.querySelector('[data-invite]'))); await X.click('[data-invite]'); await sleep(300); await X.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await shot(X, '3-invitation');
await Y.evaluate(() => { window.__sim.S.inboxAt = 0; }); await Y.reload(); ok('friend has the invite', await until(Y, () => document.querySelector('[data-invgo]'))); await Y.click('[data-invgo]'); await until(Y, () => document.getElementById('jgo')); await Y.click('#jgo');
const waiting = p => until(p, () => window.__sim.S.view === 'draft' && !document.querySelector('.prow') && !document.querySelector('.err') && !!document.getElementById('dcancel') && !!document.querySelector('.spin'), null, 25000);
ok('both wait for the lineups', (await Promise.all([X, Y].map(waiting))).every(Boolean), [await view(X), await view(Y)]); await shot(Y, '4-on-attend');
await Y.reload(); ok('reopened: still waiting', await until(Y, () => document.getElementById('oresume')) && (await Y.click('#oresume'), await waiting(Y)));
f.noLu = false; await Promise.all([X, Y].map(p => p.evaluate(() => { window.__sim.S.luAt = 0; })));
ok('lineups out: the draft opens by itself on both', (await Promise.all([X, Y].map(p => until(p, () => document.querySelectorAll('.prow').length >= 20, null, 45000)))).every(Boolean)); await shot(X, '5-compos-sorties');
for (let i = 0; i < 100; i++) { const v = await Promise.all([X, Y].map(p => p.evaluate(() => { const b = document.querySelector('.prow:not([disabled])'); if (b) b.click(); return window.__sim.S.view; }))); if (v.every(x => x === 'reveal')) break; await sleep(250); }
ok('players chosen, still possible to cancel', await X.$('#dcancel') && await Y.$('#dcancel')); await shot(X, '6-joueurs-choisis');
await Y.click('#ko'); await until(Y, () => window.__sim.S.view === 'live'); await Y.click('#lvmenu'); ok('in the duel menu too, instead of Give up', await until(Y, () => document.querySelector('[data-dm=cancel]')) && !await Y.$('[data-dm=quit]')); await shot(Y, '7-menu-du-duel'); await Y.evaluate(() => document.getElementById('scrim').click());
await X.click('#dcancel'); await until(X, () => document.getElementById('askok')); await shot(X, '8-annuler'); await X.click('#askok'); ok('cancelled: back to the matches', await until(X, () => window.__sim.S.view === 'home' && !window.__sim.S.online));
await Y.evaluate(() => window.__sim.syncOnce()); ok('the other phone says who, and offers somebody else', await until(Y, () => document.getElementById('ginv') && document.getElementById('gseek') && /Kolminho/.test(document.getElementById('gonebox').innerText))); await shot(Y, '9-duel-annule');
await Y.click('#ginv'); ok('invite someone else: new duel on the same match', await until(Y, () => window.__sim.S.view === 'wait' && window.__sim.S.online)); await Y.click('#dcancel'); await Y.click('#askok'); await until(Y, () => window.__sim.S.view === 'home');
// Cancelled while the other app is closed: a card is waiting
const code = await X.evaluate(async () => { const s = window.__sim, r = await fetch('/api/football?path=fixtures&id=7300001').then(r => r.json()); s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online.code; });
await Y.goto(BASE + '/#duel-' + code); await until(Y, () => document.getElementById('jgo')); await Y.click('#jgo'); await until(Y, () => window.__sim.S.view === 'draft', null, 15000); await Y.goto('about:blank');
await until(X, () => document.getElementById('dcancel') && window.__sim.S.view === 'draft', null, 20000); await X.click('#dcancel'); await X.click('#askok'); await until(X, () => window.__sim.S.view === 'home');
await Y.goto(BASE + '/'); ok('app closed: a card says it later', await until(Y, () => document.querySelector('[data-cango]') && !document.getElementById('oresume'))); await shot(Y, '10-carte-annule'); await Y.click('[data-cango]'); ok('card opens the same choice', await until(Y, () => document.getElementById('ginv')));
await Y.click('#gno'); ok('card gone', await until(Y, () => !document.querySelector('[data-cango]')));
// The bell while the app is open
far.noLu = false; await X.evaluate(() => { window.__sim.S.luAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); ok('bell: told on screen when they come out, and Challenge appears', await until(X, () => /📋/.test((document.querySelector('.toast') || {}).textContent || '') && document.querySelector('[data-f=r7300003] .mcta'))); await shot(X, '11-alerte');
ok('no error on any page', !errs.length, errs.slice(0, 3));
console.log('BUGS FOUND: ' + (bad || 'none')); await browser.close(); srv.close(); rd.kill(); process.exit(bad ? 1 : 0);
