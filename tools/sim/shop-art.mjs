// Every celebration, emote and other item as a card of the day in the Shop, on an iPhone-sharp screen (3x): nothing may stick out of
// its picture box or be cut at the edge of its picture. Also the Changing room tiles.
// Usage: node tools/sim/shop-art.mjs [folder for screenshots]   (local only, about a minute)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline } from './server.mjs';
import { CATALOG } from '../../api/_coins.js';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = process.argv[2] || '/tmp/shop-art'; fs.mkdirSync(OUT, { recursive: true });
const RP = 6817, rd = await startRedis(RP), srv = await startServer({ port: 8817, redisPort: RP }), bugs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'BUG  ') + t); if (!c) bugs.push(t); };
const id = crypto.randomBytes(4).toString('hex'), tok = crypto.randomBytes(16).toString('hex');
await redisPipeline(RP, [['SET', 'pl:' + id, JSON.stringify({ id, name: 'shopart', email: 's@sim.local', uname: 'shopart', by: 1990 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(tok).digest('hex')], ['SET', 'un:shopart', id]]);
const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'en-GB' });
await ctx.addInitScript(([id, token]) => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: 's@sim.local', uname: 'shopart', age: true }); s('fld.lang', 'en'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); }, [id, tok]);
const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, 'page error: ' + String(e.stack || e).split('\n').slice(0, 2).join(' ')));
// The items of the day are chosen here: all of one type at once
let type = 'cel';
await p.route('**/api/shop*', async r => {
  const a = await r.fetch(); let j; try { j = await a.json(); } catch (e) { return r.fulfill({ response: a }); }
  if (j.shop) j.shop = CATALOG.filter(x => x.type === type).map(x => ({ id: x.id, type: x.type, rar: x.rar, price: x.price, gems: 40 }));
  return r.fulfill({ response: a, json: j });
});
await p.goto('http://127.0.0.1:8817/'); await p.waitForTimeout(1500);
for (type of ['cel', 'emote', 'neck', 'outfit', 'hold', 'badge', 'frame', 'kit', 'hair', 'head', 'eyes']) {
  await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => FLDApp.go('shop')); await p.click('[role=tab][data-tab="shop"]'); await p.waitForSelector('.sp-daily .sp-it'); await p.waitForTimeout(400);
  const res = await p.evaluate(async () => {
    const out = [];
    for (const it of document.querySelectorAll('.sp-daily .sp-it')) {
      const b = it.querySelector('.sp-it-art').getBoundingClientRect(), pic = it.querySelector('.sp-it-art>*'), q = pic.getBoundingClientRect(), o = { id: it.querySelector('[data-look]').dataset.look, w: Math.round(q.width), h: Math.round(q.height), out: Math.round(Math.max(b.top - q.top, q.bottom - b.bottom, it.getBoundingClientRect().left - q.left)), cut: '' };
      if (pic.matches('img.lk-cel,img.lkobj')) { // solid pixels on the edge of the picture = something is cut there
        await pic.decode(); const c = document.createElement('canvas'), W = c.width = pic.naturalWidth, H = c.height = pic.naturalHeight, g = c.getContext('2d'); g.drawImage(pic, 0, 0); const d = g.getImageData(0, 0, W, H).data, A = (x, y) => d[(y * W + x) * 4 + 3] > 200; let t = 0, bt = 0, l = 0, r = 0;
        for (let x = 0; x < W; x++) { t += A(x, 0); bt += A(x, H - 1); } for (let y = 0; y < H; y++) { l += A(0, y); r += A(W - 1, y); }
        o.cut = [['top', t / W], ['bottom', bt / W], ['left', l / H], ['right', r / H]].filter(x => x[1] > (['rain', 'moonwalk'].includes(o.id) ? 1 : .04)) /* these two fill the screen on purpose */.map(x => x[0] + ' ' + Math.round(x[1] * 100) + '%').join(', ');
      }
      out.push(o);
    }
    return out;
  });
  const bad = res.filter(x => x.out > 5), cut = res.filter(x => x.cut);
  ok(!bad.length, `${type}: ${res.length} cards, ${bad.length} out of their box ${bad.slice(0, 4).map(x => `${x.id} ${x.w}x${x.h} +${x.out}`).join(', ')}`); if (type === 'cel' || type === 'emote') ok(!cut.length, `${type}: ${cut.length} cut ${cut.map(x => `${x.id} (${x.cut})`).join('; ')}`);
  await p.locator('.sp-daily').screenshot({ path: `${OUT}/shop-${type}.jpg`, type: 'jpeg', quality: 70, scale: 'css' });
}
// Changing room
await p.evaluate(() => FLDAvatar.open()); await p.waitForTimeout(800);
for (const t of ['cel', 'emote']) { const b = p.locator(`[data-t="${t}"],[data-tab="${t}"]`).last(); if (await b.count()) { await b.click(); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/locker-${t}.jpg`, type: 'jpeg', quality: 80, scale: 'css' }); } else ok(false, 'no tab ' + t); }
await br.close(); srv.close && srv.close(); rd.kill && rd.kill();
console.log('\nBUGS FOUND: ' + bugs.length); process.exit(bugs.length ? 1 : 0);
