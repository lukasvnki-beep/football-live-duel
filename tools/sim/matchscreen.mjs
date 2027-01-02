// The match screen of an online duel at half-time, with added-time minutes, two power-ups on one player and a line whose points
// cancel out: minutes centred in their circles, cards of the same height, chat button that covers nothing. Screenshots.
// node tools/sim/matchscreen.mjs [folder=/tmp/matchscreen] [languages=fr,en,de,es,it] [widths=390,320] [scale=1]
import crypto from 'node:crypto'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline, addFixture, replayIds, football } from './server.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const DIR = process.argv[2] || '/tmp/matchscreen', LANGS = (process.argv[3] || 'fr,en,de,es,it').split(','), WIDTHS = (process.argv[4] || '390,320').split(',').map(Number), SCALE = Number(process.argv[5]) || 1; fs.mkdirSync(DIR, { recursive: true });
const RP = 6871, PORT = 8871, rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP }), URL0 = `http://127.0.0.1:${PORT}/`, R = c => redisPipeline(RP, c);
await R([['FLUSHALL']]);
const M = addFixture(1, replayIds()[2], 1, Date.now() + 25 * 60e3), br = await pw.chromium.launch(), errs = []; let bad = 0;
const ok = (m, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'BUG ', m, x ?? ''); };
const phone = async name => {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name, email: name + '@sim.local', uname: name, by: 1990, elo: 1000, created: 1 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:' + name.toLowerCase(), id]]);
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([id, token, name]) => { if (localStorage.getItem('fld.me')) return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: name + '@sim.local', uname: name, age: true }); s('fld.lang', 'en'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); }, [id, token, name]);
  const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(name + ' ' + String(e.stack).slice(0, 260))); return p;
};
const A = await phone('Lukas_sim'), B = await phone('louks_sim'), wait = ms => new Promise(r => setTimeout(r, ms));
try {
  await A.goto(URL0); await A.waitForFunction(() => window.__sim);
  const code = await A.evaluate(async () => { const r = await fetch('/api/football?path=fixtures&id=1').then(r => r.json()), s = window.__sim; s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online.code; });
  await B.goto(URL0 + '#duel-' + code); await B.waitForSelector('#jgo'); await B.click('#jgo');
  for (let i = 0; i < 90; i++) { const v = await Promise.all([A, B].map(p => p.evaluate(() => { const b = document.querySelector('.prow:not([disabled])'); if (window.__sim.S.view === 'draft' && b) b.click(); return window.__sim.S.view; }))); if (v.every(x => x === 'reveal' || x === 'live')) break; await wait(300); }
  const refresh = async () => { for (const p of [A, B]) await p.evaluate(async () => { const e = window.__sim.S.eng; if (e && e.refresh) await e.refresh(); }); };
  for (const p of [A, B]) { await p.evaluate(() => document.querySelector('#ko')?.click()); await p.waitForSelector('#board'); }
  const HT = M.P.frames.findIndex(f => f.status === 'HT'); for (let k = 2; k <= HT; k += k > HT - 6 ? 1 : 3) { M.k = k; await football({ path: 'fixtures', id: 1 }); if (k > HT - 6) await refresh(); } M.k = HT; await refresh(); await wait(4500);
  // Power-ups put straight into the page, again before each look: the next answer of the server takes them away
  const boost = () => A.evaluate(() => { document.getElementById('penov')?.remove(); document.querySelectorAll('.fx,.toast').forEach(x => x.remove()); const S = window.__sim.S, L = S.online.slot, now = S.eng.elapsed || 45, t = [...document.querySelectorAll('.oboard .obig')].map(b => b.dataset.apl);
    S.powers = [[L, 'double', t[0]], [L, 'freeze', t[3]], [1 - L, 'passer', t[3]], [1 - L, 'wall', t[1]]].map(([owner, type, target], k) => ({ owner, type, target, from: now + 1, ord: 9e3 + k, lbl: 'HT', seen: [] })); window.__sim.updateLive(); });
  for (const lang of LANGS) for (const w of WIDTHS) {
    await A.setViewportSize({ width: w, height: 844 }); await A.evaluate(l => { window.FLDSettings.setLang ? window.FLDSettings.setLang(l) : 0; }, lang); await wait(500); await boost();
    const r = await A.evaluate(() => { const tags = document.querySelectorAll('.oboard .tag').length, B = e => e.getBoundingClientRect(), out = { tags };
      out.minutes = [...document.querySelectorAll('#feed .mc')].filter(m => /\+/.test(m.textContent)).map(m => { const g = document.createRange(); g.selectNodeContents(m); const a = B(g), b = B(m); return [Math.abs((a.left + a.right - b.left - b.right) / 2), a.width - b.width]; });
      out.cards = [...document.querySelectorAll('.oboard .obig')].map(e => Math.round(B(e).height)); out.cut = [...document.querySelectorAll('.oboard .sub')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent);
      out.bar = [...document.querySelectorAll('.duobar>button')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent); out.fabs = document.querySelectorAll('.chatfab').length; out.inbar = !!document.querySelector('.duobar>.chatfab'); out.wide = document.documentElement.scrollWidth - innerWidth;
      out.zero = [...document.querySelectorAll('#feed .c')].filter(c => !c.classList.contains('mid') && !c.querySelector('.pt') && !/trade|power/i.test(c.textContent)).map(c => c.textContent); return out; });
    const n = lang + ' ' + w; ok(n + ' added-time minutes centred', r.minutes.length && r.minutes.every(x => x[0] < 1.5 && x[1] < -3), JSON.stringify(r.minutes.slice(0, 2)));
    ok(n + ' four cards, same height, nothing cut', r.tags === 4 && new Set(r.cards).size === 1 && !r.cut.length, r.cards.join() + ' ' + r.cut.join('|')); ok(n + ' buttons fit, one chat button in the row', !r.bar.length && r.fabs === 1 && r.inbar && r.wide <= 0, r.bar.join('|')); if (r.zero.length) console.log('     lines without points:', [...new Set(r.zero)].slice(0, 4).join(' | '));
    await A.screenshot({ path: `${DIR}/${lang}-${w}.png`, fullPage: true });
  }
  await B.evaluate(() => window.__sim.S.online && FLDApp.onlinePost({ action: 'say', text: 'bien joué' })); await A.waitForSelector('.duobar .dot', { timeout: 20000 }); ok('unread message: dot on the button', true); await A.screenshot({ path: DIR + '/unread.png' });
  await A.click('#chatfab'); await A.waitForSelector('#clist'); ok('chat opens, dot gone', !(await A.$('.duobar .dot'))); await A.click('#cclose'); ok('button still there after closing', !!(await A.$('.duobar>#chatfab')));
  // Shootout won by this phone, then the final 10 minutes: the two cards of each side still add up to the big score
  const sums = () => A.evaluate(() => { const S = window.__sim.S; S.powers = []; window.__sim.updateLive(); const n = e => Number(e.textContent.replace('−', '-')), c = [...document.querySelectorAll('.oboard .opts')].map(n), h = [...document.querySelectorAll('#hscore .tot')].map(n); return { c, h, same: c[0] + c[2] === h[0] && c[1] + c[3] === h[1], x2: [0, 1].map(i => { const q = window.__sim.sideScore(i, S.eng.tally(), window.__sim.powerAdjust()); return q.pen + q.f10; }) }; });
  const win = () => A.evaluate(() => { const o = window.__sim.S.online; o.state.pen = { ...(o.state.pen || {}), done: true, winner: o.slot }; });
  await A.setViewportSize({ width: 390, height: 844 });
  for (const el of [66, 88]) { M.k = M.P.frames.findIndex(f => f.status === '2H' && f.el >= el); await football({ path: 'fixtures', id: 1 }); await refresh(); await win(); const r = await sums(); ok(el + '′: cards add up to the score', r.same && r.x2[0] !== 0, JSON.stringify(r)); await wait(4500); await A.evaluate(() => { document.querySelectorAll('.fx,.toast').forEach(x => x.remove()); scrollTo(0, 0); }); await A.screenshot({ path: `${DIR}/live-${el}.png` }); }
  M.k = M.P.FINAL; await refresh(); await A.waitForFunction(() => window.__sim.S.view === 'result', null, { timeout: 20000 }); await wait(800); ok('result screen: floating chat button, only one', await A.evaluate(() => document.querySelectorAll('.chatfab').length === 1 && !document.querySelector('.inbar')));
} catch (e) { bad++; console.log('BUG  stopped:', String(e.stack || e).slice(0, 500)); await A.screenshot({ path: DIR + '/stopped.png' }); }
console.log('BUGS FOUND:', bad + errs.length || 'none', [...new Set(errs)].join('\n')); await br.close(); srv.close(); rd.kill(); process.exit(bad + errs.length ? 1 : 0);
