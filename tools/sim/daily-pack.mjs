// Free daily pack (bronze, silver or gold, found by tapping) and the record at the top of My duels, on a phone screen.
// Usage: node tools/sim/daily-pack.mjs [folder for screenshots]   (local only, under a minute)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { startRedis, startServer, redisPipeline } from './server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || '/tmp/daily'; fs.mkdirSync(OUT, { recursive: true });
const RP = 6815, rd = await startRedis(RP), srv = await startServer({ port: 8815, redisPort: RP }), bugs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'BUG  ') + t); if (!c) bugs.push(t); };
// 1. The draw: the chances shown are the real ones, and each pack gives what it says
{ const { DAILY_PACKS, rollDaily, rollPack, item } = await import('../../api/_coins.js'), N = 200000, n = {}, r = {}, rnd = m => crypto.randomInt(m);
  for (let i = 0; i < N; i++) { const p = rollDaily(rnd), g = rollPack(p, rnd); n[p.tier] = (n[p.tier] || 0) + 1; const k = p.tier + ':' + item(g[0]).rar; r[k] = (r[k] || 0) + 1; }
  ok(DAILY_PACKS.reduce((s, p) => s + p.pct, 0) === 100 && DAILY_PACKS.every(p => Math.abs(n[p.tier] / N * 100 - p.pct) < .3), 'chances: ' + JSON.stringify(n));
  ok(Object.keys(r).sort().join() === 'bronze:common,gold:epic,gold:legendary,silver:rare', 'contents: ' + JSON.stringify(r)); }
const id = crypto.randomBytes(4).toString('hex'), tok = crypto.randomBytes(16).toString('hex'), me = x => ['SET', 'pl:' + id, JSON.stringify({ id, name: 'Lukas', email: 'd@sim.local', uname: 'Lukas', by: 1990, ...x })];
const H = 'WLWWWDLW'.split('').reverse().map((o, i) => ({ at: Date.now() - (i + 1) * 864e5, code: 'abcdefg' + i, fin: 1, names: ['Lukas', ['Nico', 'Eva', 'Tom', 'Sam'][i % 4]], tot: o === 'W' ? [212, 148] : o === 'L' ? [97, 160] : [130, 130], score: [2, 1], teams: ['Lyon', 'Nantes'], out: o, real: true, online: true })).sort((a, b) => b.at - a.at);
await redisPipeline(RP, [me({ w: 14, d: 3, l: 7, games: 24, pts: 3912, streak: 1, best: 5 }), ['SADD', 'tk:' + id, crypto.createHash('sha256').update(tok).digest('hex')], ['SET', 'un:lukas', id], ['SET', 'coins:' + id, '500']]);
const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'fr-FR' });
await ctx.addInitScript(([id, token, H]) => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: 'd@sim.local', uname: 'Lukas', age: true }); s('fld.names', ['Lukas', 'Friend']); s('fld.lang', 'fr'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.history', H); }, [id, tok, H]);
const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, 'page error: ' + String(e.stack || e).slice(0, 300)));
// The server really opens the pack each time; the tier and the item shown are chosen here so every one is seen
let tier = null, slow = 0, refuse = false; const ITEM = { bronze: ['fade', 'kit', 'common'], silver: ['grillz', 'neck', 'rare'], gold: ['snowman', 'outfit', 'legendary'] };
await p.route('**/api/shop', async r => {
  const b = r.request().postDataJSON(); if (!b || b.action !== 'freepk') return r.continue();
  if (slow) await new Promise(k => setTimeout(k, slow)); if (refuse) return r.fulfill({ status: 409, json: { error: 'Come back tomorrow for your next free pack.' } });
  const a = await r.fetch(), j = await a.json(); if (!['bronze', 'silver', 'gold'].includes(j.tier) || !j.got || j.got.length !== 1) ok(false, 'server answer ' + JSON.stringify({ t: j.tier, g: j.got, e: j.error }));
  const [i, type, rar] = ITEM[tier]; return r.fulfill({ response: a, json: { ...j, tier, got: [{ id: i, type, rar, dup: false, back: 0 }] } });
});
let n = 0; const shot = name => p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` }), again = async () => { const day = (await redisPipeline(RP, [['KEYS', 'fp:' + id + ':*']]))[0]; if (day.length) await redisPipeline(RP, [['DEL', ...day]]); await p.reload(); await p.waitForTimeout(1200); await p.evaluate(() => FLDApp.go('shop')); await p.click('[role=tab][data-tab="packs"]'); await p.waitForSelector('[data-open="free"]'); };
await p.goto('http://127.0.0.1:8815/'); await p.waitForTimeout(1200);
await shot('accueil');
// 2. My duels
await p.click('#tab-duels'); await p.waitForFunction(() => /Meilleure/.test(document.querySelector('#dstat').textContent)); await p.waitForTimeout(400); await shot('mes-duels');
const t = await p.innerText('#dstat'); ok(/58%/.test(t) && /14/.test(t) && /163/.test(t) && await p.locator('.dst-form .res').count() === 5, 'record: ' + t.replace(/\s+/g, ' '));
ok(!/code/i.test(await p.innerText('#app')) && !(await p.$('#jcform')), 'no duel code left');
for (const w of [320, 430]) { await p.setViewportSize({ width: w, height: 780 }); await p.waitForTimeout(150); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.dst b,.dst span')].every(e => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline')), 'fits at ' + w); if (w === 320) await shot('mes-duels-320'); } await p.setViewportSize({ width: 390, height: 780 });
// 3. The daily pack: 3 taps for bronze, 4 for silver, 5 for gold
for (const [k, taps] of [['bronze', 3], ['silver', 4], ['gold', 5]]) {
  tier = k; await again(); if (k === 'bronze') await shot('boutique'); await p.click('[data-open="free"]'); await p.waitForSelector('.po-dots'); await p.waitForTimeout(700); if (k === 'bronze') await shot('debut');
  let c = 0; for (;;) { const s = await p.evaluate(() => [document.querySelectorAll('.po-dots .on').length, document.querySelectorAll('.po-dots i').length]); if (!s[1] || s[0] === s[1]) break; if (s[0] !== c) { ok(false, 'a tap was lost'); break; }
    await p.click('.po-pack', { force: true }); c++; if (k === 'gold') { await p.waitForTimeout(210); await shot('or-tap' + c); } await p.waitForTimeout(700); }
  ok(c === taps, `${k}: ${c} taps`); await p.waitForSelector('.po-card:not(.po-dn)'); await p.waitForTimeout(700); await shot(k + '-carte');
  await p.waitForTimeout(400); await p.mouse.click(195, 380); await p.waitForSelector('#pko-ok'); ok(new RegExp(k === 'bronze' ? 'Pack bronze' : k === 'silver' ? 'Pack argent' : 'Légendaire').test(await p.textContent('.pko-t')), 'title: ' + await p.textContent('.pko-t')); await p.click('#pko-ok');
  ok(await p.locator('[data-open="free"]').count() === 0, 'gone until tomorrow');
}
// 4. Fast double taps, slow server, skip, refusal, reduce motion
tier = 'silver'; slow = 2500; await again(); await p.click('[data-open="free"]'); await p.waitForSelector('.po-dots'); for (let i = 0; i < 12; i++) { await p.mouse.click(195, 380); await p.waitForTimeout(120); } ok(await p.locator('.po-card').count() === 0, 'slow server: the last tap waits'); for (let i = 0; i < 25 && !(await p.locator('.po-card').count()); i++) { await p.mouse.click(195, 380); await p.waitForTimeout(200); } ok(await p.locator('.po-card').count() === 1 || await p.locator('#pko-ok').count() === 1, 'then it opens'); slow = 0;
await again(); await p.click('[data-open="free"]'); await p.waitForSelector('.po-dots'); await p.click('.po-skip'); await p.waitForSelector('#pko-ok'); ok(/argent/.test(await p.textContent('.pko-t')), 'skip shows the silver pack');
refuse = true; await again(); await p.click('[data-open="free"]'); await p.waitForFunction(() => !document.querySelector('.pko')); ok(true, 'refused: closes'); refuse = false;
await p.emulateMedia({ reducedMotion: 'reduce' }); tier = 'gold'; await again(); await p.click('[data-open="free"]'); await p.waitForSelector('.po-dots'); for (let i = 0; i < 5; i++) { await p.click('.po-pack', { force: true }); await p.waitForTimeout(120); } await p.waitForSelector('.po-card:not(.po-dn)'); ok(true, 'works with "reduce motion"');
console.log('BUGS FOUND: ' + (bugs.length || 'none')); await br.close(); srv.close(); rd.kill(); process.exit(bugs.length ? 1 : 0);
