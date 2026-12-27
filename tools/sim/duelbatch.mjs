// The Dec 27 duel batch on two phones: Champions League evening, coin challenge, power-ups chosen in a pop-up (two at once, never on
// the same player), thin outline, friend button, trade button, final 10 minutes in the feed, and a duel started during the match.
// Local only, about a minute each (they can run at the same time): PART=1 (before kickoff to full time) and PART=2 (started during the match)
// node tools/sim/duelbatch.mjs [folder for screenshots] [language=fr] [width=390] [scale=1]
import crypto from 'node:crypto'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline, addFixture, replayIds, football } from './server.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const DIR = process.argv[2] || '/tmp/duelbatch', LANG = process.argv[3] || 'fr', W = Number(process.argv[4]) || 390, SCALE = Number(process.argv[5]) || 1; fs.mkdirSync(DIR, { recursive: true });
const PART = Number(process.env.PART) || 1, RP = 6850 + PART, PORT = 8850 + PART, URL0 = `http://127.0.0.1:${PORT}/`, rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP }), R = c => redisPipeline(RP, c), ids = replayIds();
await R([['FLUSHALL']]);
const M = addFixture(1, ids[2], 1, Date.now() + 25 * 60e3), L = addFixture(2, ids[8], 2, Date.now() - 32 * 60e3); M.lg = L.lg = 2;
for (let k = 1; k <= 30; k++) { L.k = k; await football({ path: 'fixtures', id: 2 }); }
const br = await pw.chromium.launch(), errs = []; let bad = 0;
const ok = (m, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'BUG ', m, x ?? ''); };
async function phone(name) {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name, email: name + '@sim.local', uname: name, by: 1990, elo: 1000, created: 1 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:' + name.toLowerCase(), id]]);
  const ctx = await br.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([id, token, name, l]) => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return; s('fld.me', { id, token }); s('fld.acct', { email: name + '@sim.local', uname: name, age: true }); s('fld.name', name); s('fld.lang', l); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.muteAll', true); }, [id, token, name, LANG]);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(name + ' ' + String(e.stack).slice(0, 260))); p.acc = { id, token }; await p.goto(URL0); await p.waitForTimeout(1500); return p;
}
let n = PART === 1 ? 0 : 20; const shot = async (p, name, full) => { await p.waitForTimeout(400); await p.screenshot({ path: `${DIR}/${LANG}${W}-${String(++n).padStart(2, '0')}-${name}.png`, fullPage: !!full }); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 0) ok(name + ' is wider than the screen', false, w); };
const S = (p, f, a) => p.evaluate(f, a), view = p => S(p, () => window.__sim.S.view), sync = async (...l) => { for (const x of l) await S(x, async () => { const s = window.__sim; if (s.S.eng && s.S.eng.refresh && !s.S.eng.done) await s.S.eng.refresh(); if (s.S.online) await s.syncOnce(); }).catch(() => {}); };
const challenge = async (p, id) => { await S(p, id => { FLDApp.go('home'); }, id); await p.waitForSelector(`.mrow[data-f="r${id}"] .mcta, .mrow[data-f="r${id}"]`); await p.waitForTimeout(500); await S(p, id => { const r = document.querySelector(`.mrow[data-f="r${id}"]`); (r.querySelector('.mcta') || r).click(); }, id); await p.waitForSelector('#mgo'); await p.click('[data-mode="online"]'); };
const pair = async (a, b) => { // a's phone made the duel; b opens the link, then both choose
  await a.waitForFunction(() => window.__sim.S.online && window.__sim.S.online.code); const code = await S(a, () => window.__sim.S.online.code);
  await S(b, c => { location.hash = '#duel-' + c; location.reload(); }, code); await b.waitForSelector('#jgo', { timeout: 15000 }); await b.click('#jgo');
  for (let i = 0; i < 60; i++) { const v = [await view(a), await view(b)]; if (v.every(x => x === 'reveal' || x === 'live')) return code; for (const x of [a, b]) await S(x, () => { const l = document.querySelectorAll('.prow:not([disabled])'); if (window.__sim.S.view === 'draft' && l.length > 6) l[3 + Math.floor(Math.random() * 8)].click(); }).catch(() => {}); await a.waitForTimeout(400); }
  throw new Error('draft not finished: ' + await view(a) + ' ' + await view(b));
};
const A = await phone('Lukas_sim'), B = await phone('Nico_sim');
try { if (PART === 1) {
  // ---- before kickoff
  await challenge(A, 1); ok('big match line', await A.$('.bigm svg')); await shot(A, 'big-match'); await A.click('#mgo'); await pair(A, B);
  await A.click('[data-stk]'); await shot(A, 'challenge-propose'); await A.click('#stkbox [data-n="200"]');
  await B.waitForSelector('#stkbox [data-do="yes"]'); await shot(B, 'challenge-answer'); await B.click('#stkbox [data-n="100"]');
  await A.waitForSelector('#stkbox [data-do="yes"]'); await A.click('#stkbox [data-do="yes"]'); await A.waitForSelector('.stk.on'); await shot(A, 'challenge-agreed'); await sync(B); ok('both phones see 100', /100/.test(await B.textContent('.stk.on')));
  for (const x of [A, B]) { await S(x, () => document.querySelector('#ko').click()); await x.waitForSelector('#board'); }
  const go = async k => { M.k = k; await football({ path: 'fixtures', id: 1 }); await sync(A, B); }, at = (st, el) => M.P.frames.findIndex(f => f.status === st && f.el >= el);
  for (const k of [1, 4, 8, 12]) await go(k);
  // ---- power-ups
  const free = async () => { for (let i = 0; i < 12 && await S(A, () => !!window.__sim.pwBlock(window.__sim.S.online.slot, window.__sim.S.eng)); i++) await go(M.k + 1); };
  const use = async (type, i) => { await free(); await A.click('#pwopen'); await A.click(`#sheet [data-pw$=":${type}"]`); await A.waitForSelector('#pwbox'); ok(type + ': two players to choose from, list closed', await A.$$eval('.pwc button', l => l.length) === 2 && !(await A.$('#sheet'))); await shot(A, 'power-' + type); const l = await A.$$('.pwc button'), off = await A.$$eval('.pwc button', l => l.map(b => b.disabled)); if (i != null) { await l[i].click(); await A.waitForTimeout(400); } return off; };
  await use('double', 0); const off = await use('wall', null); ok('the boosted player is taken, the other one is free', off[0] && !off[1], off); await A.click('.pwc button:not([disabled])'); await A.waitForTimeout(500);
  const pw = await S(A, () => window.__sim.S.powers.map(p => [p.type, p.target, p.from])); ok('two power-ups on two players', pw.length === 2 && pw[0][1] !== pw[1][1], JSON.stringify(pw));
  while (M.P.frames[M.k].el < Math.max(...pw.map(p => p[2]))) await go(M.k + 1); await go(M.k); ok('both outlined at the same time, no glow', await A.$$eval('.pwl', l => l.length) >= 2 && !(await A.$('#pwglow')), await A.$$eval('.pwl', l => l.length)); await shot(A, 'two-power-ups');
  // ---- the opponent's card
  await A.waitForSelector('#lv3 canvas', { timeout: 8000 }).catch(() => {}); await S(A, () => { const s = 1 - window.__sim.S.online.slot, e = document.querySelector(`[data-av="${s}"]`) || document.querySelectorAll('#lv3 button')[1]; e.click(); }); await A.waitForSelector('.av-card .addfr.big'); await shot(A, 'friend-button'); await A.click('.av-card .addfr.big'); await A.waitForTimeout(700); ok('friend request sent', (await A.$('.addfr.big[disabled]')) && (await R([['HLEN', 'frq:' + B.acc.id]])).map(x => x.result ?? x)[0] == 1); await S(A, () => document.querySelectorAll('.av-pop').forEach(x => x.remove()));
  // ---- trades and the final 10 minutes
  const tb = () => A.textContent('.tradebtn'); for (const k of [at('1H', 30), at('1H', 44), at('HT', 0)]) await go(k); await S(A, () => document.getElementById('penov')?.remove()); console.log('     trade button at half-time:', await tb());
  for (const el of [52, 60, 68, 76]) await go(at('2H', el)); await A.waitForTimeout(7000); await S(A, () => document.querySelector('.tradebtn').scrollIntoView({ block: 'center' })); await shot(A, 'supersub'); console.log('     trade button at 76′:', await tb()); await S(A, () => { const s = window.__sim, i = s.S.online.slot, pool = s.swapPool(i); if (!s.tradeBlock(s.S.eng) && pool.length) s.doSwap(i, 0, pool[0]); }); await A.waitForTimeout(500); await go(at('2H', 78)); console.log('     after the supersub:', await tb()); await shot(A, 'supersub-used');
  for (const el of [82, 85, 88]) await go(at('2H', el)); ok('separator of the last 10 minutes', await A.$$eval('.f10sep', l => l.length) === 1); ok('gold ×2 points', await A.$('.pt.f10p i')); await A.waitForTimeout(6000); await S(A, () => document.querySelector('.section-title').scrollIntoView()); await shot(A, 'last-10-minutes');
  await go(M.P.FINAL); await A.waitForFunction(() => window.__sim.S.view === 'result', null, { timeout: 15000 }); for (let i = 0; i < 8 && !(await A.$('#rwp')); i++) { await S(A, () => document.getElementById('wcam')?.click()); await A.waitForTimeout(1200); } ok('reward shows the big match', /\+35/.test(await A.textContent('#rwp'))); await A.waitForTimeout(1000); await shot(A, 'reward');
  if (!/100 🪙|\+100/.test(await A.textContent('#rwp'))) { for (let i = 0; i < 8 && !(await B.$('#rwp')); i++) { await S(B, () => document.getElementById('wcam')?.click()); await B.waitForTimeout(1200); } await B.waitForTimeout(800); await shot(B, 'reward-winner'); }
  // ---- a duel started during the match
  } else {
  await challenge(A, 2); await shot(A, 'late-sheet'); ok('late: no computer, free try offered', !(await A.$('[data-mode="cpu"]')) && await A.$('.latep')); await A.click('#mgo'); await pair(A, B); await A.waitForTimeout(500); await shot(A, 'late-ready');
  for (const x of [A, B]) { await S(x, () => document.querySelector('#ko')?.click()); await x.waitForSelector('#board'); } await sync(A, B);
  const tot = () => S(A, () => Array.from(window.__sim.totals())); ok('late: from zero', (await tot()).join() === '0,0', (await tot()).join()); await shot(A, 'late-live');
  for (const k of [34, 38, 42]) { L.k = k; await football({ path: 'fixtures', id: 2 }); await sync(A, B); } const a = await tot(), b = await S(B, () => Array.from(window.__sim.totals())); ok('late: both phones agree', a.join() === b.join(), a.join()); await shot(A, 'late-live-later');
  await R([['DEL', `ug:${A.acc.id}:2`]]); const other = addFixture(3, ids[12], 3, Date.now() - 20 * 60e3); for (let k = 1; k <= 18; k++) { other.k = k; await football({ path: 'fixtures', id: 3 }); }
  await A.goto(URL0); await A.waitForTimeout(1500); await challenge(A, 3); await shot(A, 'late-needs-pass'); await A.click('#mgo'); await A.waitForTimeout(1200); await shot(A, 'premium-pass'); }
} catch (e) { bad++; console.log('BUG  stopped:', String(e.stack || e).slice(0, 600)); await A.screenshot({ path: DIR + '/stopped-a.png' }); await B.screenshot({ path: DIR + '/stopped-b.png' }); }
console.log('BUGS FOUND:', bad + errs.length || 'none', [...new Set(errs)].join('\n')); await br.close(); srv.close(); rd.kill(); process.exit(bad + errs.length ? 1 : 0);
