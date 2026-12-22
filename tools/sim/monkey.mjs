// Random taps on every screen of the real app (local only): finds crashes nobody thought of testing.
// Usage: node tools/sim/monkey.mjs [phones=6] [seconds=45] [seed=1]
// Phones are signed in, with plenty of coins and gems, in the 5 languages. Prints each kind of error once, then the texts
// still in English on a phone in another language, and the texts that are cut or stick out of the screen.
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
const LANGS = ['de', 'it', 'fr', 'es', 'en'], texts = Object.fromEntries(LANGS.map(l => [l, new Map()])), cut = new Map();
const note = (k, w) => { const e = errs.get(k) || { n: 0, w }; e.n++; errs.set(k, e); };
async function phone(i) {
  const rand = rng(SEED * 100 + i), id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), lang = LANGS[i % 5];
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
        const ok = all.filter(e => !/sign out|déconnecter|cerrar sesión|abmelden|esci|delete|supprimer|eliminar|löschen|elimina|english|français|español|deutsch|italiano/i.test(e.textContent + (e.getAttribute('aria-label') || '')));
        if (!ok.length) return null; const e = ok[Math.floor(r * ok.length)], n = (e.textContent.trim() || e.getAttribute('aria-label') || e.id || e.className).slice(0, 40); return { n, i: ok.indexOf(e), x: e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2, y: e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2 };
      }, r);
      if (t) { last = t.n + ' [' + await where() + ']'; await p.touchscreen.tap(t.x, t.y); taps++; } else await p.keyboard.press('Escape');
      if (rand() < .15) await p.mouse.wheel(0, 500 * (rand() - .3));
      if (rand() < .02) await p.reload();
      const scan = await p.evaluate(() => {
        const out = [], cut = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const e = n.parentElement, t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t || !e || e.closest('[data-noi18n],script,style,option')) continue;
          const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > innerHeight) continue;
          const at = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2))); if (!at || !(at === e || e.contains(at) || at.contains(e))) continue;
          out.push(t);
          let scroll = false, clip = null; for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/auto|scroll/.test(c.overflowX)) { scroll = true; break; } if (!clip && c.overflowX === 'hidden') clip = x; }
          const B = e.closest('button,.btn,.pill,.chip'), bb = B && B.getBoundingClientRect(), c = clip && clip.getBoundingClientRect();
          if (!scroll && (b.right > innerWidth + 1 || b.left < -1)) cut.push('out of the screen: ' + t);
          else if (c && (b.right > c.right + 1.5)) cut.push('cut: ' + t); else if (bb && (b.right > bb.right + 1 || b.bottom > bb.bottom + 2)) cut.push('out of its button: ' + t);
        }
        return { out, cut };
      });
      const v = await where(); for (const t of scan.out) if (!texts[lang].has(t)) texts[lang].set(t, v); for (const t of scan.cut) cut.set(lang + ' ' + t, v); views[v] = (views[v] || 0) + 1;
      await p.waitForTimeout(80 + rand() * 250);
    } catch (e) { if (!/navigation|closed|context/i.test(String(e))) note('monkey: ' + String(e).slice(0, 160), last); await p.waitForTimeout(300); }
  }
  await ctx.close();
}
await Promise.all(Array.from({ length: N }, (_, i) => phone(i)));
console.log(taps + ' taps on ' + N + ' phones; screens seen: ' + Object.entries(views).map(([k, v]) => k + ' ' + v).join(', '));
console.log('ERRORS:' + (errs.size ? '' : ' none')); for (const [k, v] of errs) console.log(`- ${v.n}× ${k}\n    ${v.w}`);
const EN = /\b(the|you|your|and|with|for|are|not|this|from|will|can|have|get|sign|play|players?|points|coins|match|first|after|before|yet|open|close|back|minutes?|half|goals?|save|win|lost|new|free|today|friends?)\b/i, left = new Map();
for (const l of LANGS) if (l !== 'en') for (const [t, v] of texts[l]) if (/[A-Za-z]{4}/.test(t) && (EN.test(t) || texts.en.has(t))) left.set(t, (left.get(t) || v) + ' ' + l);
console.log('STILL IN ENGLISH (or the same word in both languages):'); for (const [k, v] of [...left].sort((a, b) => b[1].length - a[1].length)) console.log(`- ${k}  [${v}]`);
console.log('CUT TEXTS:'); for (const [k, v] of [...cut].sort()) console.log(`- ${k}  [${v}]`);
await br.close(); srv.close(); rd.kill(); process.exit(0);
