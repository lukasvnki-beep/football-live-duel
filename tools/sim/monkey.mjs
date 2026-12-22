// Random taps on every screen of the real app (local only): finds crashes nobody thought of testing.
// Usage: node tools/sim/monkey.mjs [phones=6] [seconds=45] [seed=1]
// Phones are signed in, with plenty of coins and gems, in French, English and Spanish. Prints each kind of error once.
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline, addFixture, replayIds } from './server.mjs';
import { rng } from './replay.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const N = Number(process.argv[2]) || 6, SEC = Number(process.argv[3]) || 45, SEED = Number(process.argv[4]) || 1;
const rd = await startRedis(6810), srv = await startServer({ port: 8810, redisPort: 6810 }), URL0 = 'http://127.0.0.1:8810/';
const ids = replayIds(); for (let i = 0; i < 6; i++) { const f = addFixture(6000000 + i, ids[i * 9], i, Date.now() + (i < 4 ? 25 : -60) * 60e3); if (i >= 4) f.k = 55; }
const br = await pw.chromium.launch(), errs = new Map(), views = {}; let taps = 0;
const note = (k, w) => { const e = errs.get(k) || { n: 0, w }; e.n++; errs.set(k, e); };
async function phone(i) {
  const rand = rng(SEED * 100 + i), id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), lang = ['fr', 'en', 'es'][i % 3];
  await redisPipeline(6810, [['SET', 'pl:' + id, JSON.stringify({ id, name: 'monkey' + i, email: `m${i}@sim.local`, uname: 'monkey' + i })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'coins:' + id, '99999'], ['SET', 'gems:' + id, '9999']]);
  const ctx = await br.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([id, token, i, lang]) => { if (!localStorage.getItem('fld.me')) { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token, name: 'monkey' + i }); s('fld.acct', { email: `m${i}@sim.local`, uname: 'monkey' + i }); s('fld.lang', lang); s('fld.intro', 1); } }, [id, token, i, lang]);
  const p = await ctx.newPage(); let last = 'start';
  const where = async () => { try { return await p.evaluate(() => window.__sim ? __sim.S.view : '?'); } catch (e) { return '?'; } };
  p.on('pageerror', e => note('page error: ' + String(e.stack || e).split('\n').slice(0, 2).join(' '), `phone ${i} after tapping "${last}"`));
  p.on('response', r => { if (r.status() >= 500 || (r.status() === 404 && !/api\/duel/.test(r.url()))) note(`answer ${r.status()} ${r.url().replace(URL0, '/').split('?')[0]}`, last); });
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.goto(URL0); await p.waitForTimeout(1500);
  const end = Date.now() + SEC * 1000;
  while (Date.now() < end) {
    try {
      const r = rand(), t = await p.evaluate(r => {
        const all = [...document.querySelectorAll('button,a[href^="#"],[role=button],[data-go],input[type=range],.tab')].filter(e => { const b = e.getBoundingClientRect(); if (e.disabled || b.width < 4 || b.height < 4 || b.bottom < 0 || b.top > innerHeight) return false; const h = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2))); return h && (e === h || e.contains(h)); });
        const ok = all.filter(e => !/sign out|déconnecter|cerrar sesión|delete|supprimer|eliminar/i.test(e.textContent + (e.getAttribute('aria-label') || '')));
        if (!ok.length) return null; const e = ok[Math.floor(r * ok.length)], n = (e.textContent.trim() || e.getAttribute('aria-label') || e.id || e.className).slice(0, 40); return { n, i: ok.indexOf(e), x: e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2, y: e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2 };
      }, r);
      if (t) { last = t.n + ' [' + await where() + ']'; await p.touchscreen.tap(t.x, t.y); taps++; } else await p.keyboard.press('Escape');
      if (rand() < .15) await p.mouse.wheel(0, 500 * (rand() - .3));
      if (rand() < .02) await p.reload();
      const v = await where(); views[v] = (views[v] || 0) + 1;
      await p.waitForTimeout(80 + rand() * 250);
    } catch (e) { if (!/navigation|closed|context/i.test(String(e))) note('monkey: ' + String(e).slice(0, 160), last); await p.waitForTimeout(300); }
  }
  await ctx.close();
}
await Promise.all(Array.from({ length: N }, (_, i) => phone(i)));
console.log(taps + ' taps on ' + N + ' phones; screens seen: ' + Object.entries(views).map(([k, v]) => k + ' ' + v).join(', '));
console.log('ERRORS:' + (errs.size ? '' : ' none')); for (const [k, v] of errs) console.log(`- ${v.n}× ${k}\n    ${v.w}`);
await br.close(); srv.close(); rd.kill(); process.exit(0);
