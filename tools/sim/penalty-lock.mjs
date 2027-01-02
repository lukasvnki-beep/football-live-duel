// Jan 2 (Lukas): whoever won the half-time shootout has ×2 from 46′ to 50′ and can't use a power-up until it ends. The loser can.
// Checks the match screen on both phones and the server itself. Local only, under a minute.
// node tools/sim/penalty-lock.mjs [folder for screenshots] [language=fr] [width=390] [scale=1]
import crypto from 'node:crypto'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline, addFixture, replayIds, football } from './server.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const DIR = process.argv[2] || '/tmp/penalty-lock', LANG = process.argv[3] || 'fr', W = Number(process.argv[4]) || 390, SCALE = Number(process.argv[5]) || 1; fs.mkdirSync(DIR, { recursive: true });
const RP = 6870 + W % 10 + (LANG.charCodeAt(0) % 9) * 10, PORT = RP + 2000, URL0 = `http://127.0.0.1:${PORT}/`, rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP }), R = c => redisPipeline(RP, c);
await R([['FLUSHALL']]); const M = addFixture(1, replayIds()[2], 1, Date.now() + 25 * 60e3), br = await pw.chromium.launch(), errs = []; let bad = 0, n = 0;
const ok = (m, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'BUG ', m, x ?? ''); };
async function phone(name) {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name, email: name + '@sim.local', uname: name, by: 1990, elo: 1000, created: 1 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:' + name.toLowerCase(), id]]);
  const ctx = await br.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([id, token, name, l]) => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (localStorage.getItem('fld.me')) return; s('fld.me', { id, token }); s('fld.acct', { email: name + '@sim.local', uname: name, age: true }); s('fld.name', name); s('fld.lang', l); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.muteAll', true); }, [id, token, name, LANG]);
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(name + ' ' + String(e.stack).slice(0, 260))); await p.goto(URL0); await p.waitForTimeout(1200); return p;
}
const S = (p, f, a) => p.evaluate(f, a), view = p => S(p, () => __sim.S.view), A = await phone('Lukas_sim'), B = await phone('Nico_sim');
const shot = async (p, name) => { await p.waitForTimeout(400); const w = await S(p, () => { scrollTo(0, 0); const o = [...document.querySelectorAll('.lv2 button, .mpill, .lvhero')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.className); return [document.documentElement.scrollWidth - innerWidth, o.join()]; }); await p.screenshot({ path: `${DIR}/${LANG}${W}-${++n}-${name}.png` }); ok(name + ': nothing wider than its place', w[0] <= 0 && !w[1], w.join(' ')); };
const sync = async () => { for (const x of [A, B]) await S(x, async () => { const s = __sim; if (s.S.eng && s.S.eng.refresh && !s.S.eng.done) await s.S.eng.refresh(); if (s.S.online) await s.syncOnce(); }).catch(() => {}); };
const go = async k => { M.k = k; await football({ path: 'fixtures', id: 1 }); await sync(); }, at = (st, el) => M.P.frames.findIndex(f => f.status === st && f.el >= el);
const why = p => S(p, () => __sim.pwBlock(__sim.S.online.slot, __sim.S.eng));
// Straight to the server, as a changed app could do. Returns the refusal, or '' when accepted
const force = (p, type) => S(p, async type => { const s = __sim.S, me = s.online.slot, m = s.eng.elapsed + 3; try { await FLDApp.onlinePost({ action: 'power', type, target: __sim.current(me)[0], from: m, ord: m, lbl: 'x', seen: [] }); await __sim.syncOnce(); return s.powers.some(x => x.owner === me && x.type === type) ? '' : 'refused'; } catch (e) { return e.message || 'refused'; } }, type);
try {
  await S(A, () => FLDApp.go('home')); await A.waitForSelector('.mrow[data-f="r1"]'); await A.waitForTimeout(500); await S(A, () => { const r = document.querySelector('.mrow[data-f="r1"]'); (r.querySelector('.mcta') || r).click(); }); await A.waitForSelector('#mgo'); await A.click('[data-mode="online"]'); await A.click('#mgo');
  await A.waitForFunction(() => __sim.S.online && __sim.S.online.code); const code = await S(A, () => __sim.S.online.code);
  await S(B, c => { location.hash = '#duel-' + c; location.reload(); }, code); await B.waitForSelector('#jgo', { timeout: 15000 }); await B.click('#jgo');
  for (let i = 0; i < 60; i++) { const v = [await view(A), await view(B)]; if (v.every(x => x === 'reveal' || x === 'live')) break; for (const x of [A, B]) await S(x, () => { const l = document.querySelectorAll('.prow:not([disabled])'); if (__sim.S.view === 'draft' && l.length > 6) l[3 + Math.floor(Math.random() * 8)].click(); }).catch(() => {}); await A.waitForTimeout(300); }
  for (const x of [A, B]) { await S(x, () => document.querySelector('#ko')?.click()); await x.waitForSelector('#board'); }
  for (const el of [1, 10, 20, 30, 40]) await go(at('1H', el)); await shot(A, 'first-half');
  await go(at('HT', 0)); await A.waitForSelector('#penplay'); await shot(A, 'half-time');
  await A.click('[data-swap]'); await A.waitForSelector('.swout [data-sk="1"]'); await A.click('.swout [data-sk="1"]'); await shot(A, 'trade-list'); const out = await S(A, () => __sim.current(__sim.S.online.slot)[1]); await A.click('#sheet [data-swin]'); await A.waitForTimeout(500);
  ok('the chosen player is the one who goes out', await S(A, o => __sim.S.swaps.some(w => w.out === o && w.k === 1), out));
  const goals = (p, g) => S(p, g => window.postMessage({ src: 'fld-pen', type: 'result', goals: [g] }, location.origin), g); await goals(A, 4); await goals(B, 1); await A.waitForTimeout(600); await sync();
  await go(at('2H', 46)); await go(at('2H', 48)); ok('winner: no power-up during the ×2', /Penalty ×2 first/.test(await why(A)), await why(A)); await shot(A, 'penalty-x2');
  await A.click('#pwopen'); await shot(A, 'power-ups-locked'); ok('every power-up is greyed', await A.$$eval('#sheet [data-pw]', l => l.length && l.every(b => b.disabled))); await A.click('#sheet [data-close]');
  ok('winner: the server refuses too', await force(A, 'double')); ok('loser: allowed', !/Penalty/.test(await why(B)) && await force(B, 'double') === '', await why(B));
  await go(at('2H', 52)); ok('winner: allowed again after 50′', !/Penalty/.test(await why(A)) && await force(A, 'double') === '', await why(A));
  await go(at('2H', 56)); await A.waitForTimeout(7000); await shot(A, 'second-half'); await S(A, () => document.querySelectorAll('.lv3a').forEach((b, i) => b._a3.play(i ? 'six7' : 'e_hot'))); await shot(A, 'emotes'); await A.click('#lvmenu'); await A.click('[data-dm="mute"]'); await shot(A, 'menu'); await A.click('#sheet [data-close]'); await A.click('#board .obig'); await A.waitForSelector('#sheet'); ok('tap a player: his points', true); await A.click('#sheet [data-close]');
} catch (e) { bad++; console.log('BUG  stopped:', String(e.stack || e).slice(0, 500)); await A.screenshot({ path: DIR + '/stopped.png' }); }
console.log('BUGS FOUND:', bad + errs.length || 'none', [...new Set(errs)].join('\n')); await br.close(); srv.close(); rd.kill(); process.exit(bad + errs.length ? 1 : 0);
