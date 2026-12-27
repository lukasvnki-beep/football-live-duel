// Pack opening on a phone screen: swipe, tap, skip, x5, "Wear" (each card keeps its own picture), server refusal, welcome pack.
// Usage: node tools/sim/packs.mjs [folder for screenshots]   (local only, under a minute)
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline } from './server.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = process.argv[2] || '/tmp/packs'; fs.mkdirSync(OUT, { recursive: true });
const RP = 6813, rd = await startRedis(RP), srv = await startServer({ port: 8813, redisPort: RP }), bugs = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'BUG  ') + t); if (!c) bugs.push(t); };
const id = crypto.randomBytes(4).toString('hex'), tok = crypto.randomBytes(16).toString('hex');
await redisPipeline(RP, [['SET', 'pl:' + id, JSON.stringify({ id, name: 'packs', email: 'p@sim.local', uname: 'packs', by: 1990 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(tok).digest('hex')], ['SET', 'un:packs', id], ['SET', 'coins:' + id, '99999']]);
const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'fr-FR' });
await ctx.addInitScript(([id, token]) => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: 'p@sim.local', uname: 'packs', age: true }); s('fld.lang', 'fr'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); }, [id, tok]);
const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, 'page error: ' + String(e.stack || e).split('\n').slice(0, 2).join(' ')));
// The cards are chosen here, so every rarity is seen
let want = null, refuse = false;
await p.route('**/api/shop', async r => {
  const b = r.request().postDataJSON(); if (!b || b.action !== 'open') return r.continue();
  if (refuse) return r.fulfill({ status: 400, json: { error: 'Not enough coins yet.' } });
  const a = await r.fetch(), j = await a.json(); if (want && j.got) j.got = want; return r.fulfill({ response: a, json: j });
});
let n = 0; const shot = name => p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 85 });
const G = (id, type, rar, dup) => ({ id, type, rar, dup: !!dup, back: dup ? 20 : 0 });
const start = async (pack, x) => {
  await p.evaluate(() => { document.querySelectorAll('.pko').forEach(e => e.remove()); FLDApp.go('home'); FLDApp.go('shop'); }); await p.click('[role=tab][data-tab="packs"]');
  await p.click(`[data-x15="${x || 1}"]`); const s = `[data-open="${pack}"][data-pay="coins"]`; await p.click(s); await p.waitForTimeout(150); await p.click(s); await p.waitForSelector('.po-pack'); await p.waitForTimeout(650);
};
const swipe = async (from, to, end = true) => { const r = await p.locator('.po-pack').boundingBox(), y = r.y + r.height * .13; await p.mouse.move(r.x + r.width * from, y); await p.mouse.down(); await p.mouse.move(r.x + r.width * to, y, { steps: 12 }); if (end) await p.mouse.up(); };
const card = () => p.locator('.po-card:not(.po-dn) b').last().textContent(), tapNext = async () => { await p.waitForFunction(() => { const t = document.querySelector('.po-tip'); return t && /Touche/.test(t.textContent); }); await p.waitForTimeout(500); };
await p.goto('http://127.0.0.1:8813/'); await p.waitForTimeout(1500);

// 1. Swipe: a short one lets go, a long one tears. Then 3 cards, the best one last
want = [G('snowman', 'outfit', 'legendary'), G('grillz', 'neck', 'rare'), G('splits', 'emote', 'rare')];
await start('goldpk'); await shot('pack');
await swipe(.05, .25); await p.waitForTimeout(400); ok(await p.locator('.po-pack.busy').count() === 0, 'a short swipe closes the pack again');
await swipe(.05, .55, false); await shot('tearing'); await p.mouse.move(389, 200, { steps: 6 }); await p.mouse.up();
await p.waitForSelector('.po-deck'); await p.waitForTimeout(330); await shot('first-card-rises');
const seen = [];
for (let i = 0; i < 3; i++) {
  if (i === 2) { await p.waitForTimeout(150); await shot('legendary-face-down'); await p.waitForSelector('.po-card.r3:not(.po-dn)'); await p.waitForTimeout(260); await shot('legendary-burst'); }
  await tapNext(); seen.push(await card()); await shot('card-' + (i + 1)); await p.mouse.click(195, 380);
}
await p.waitForSelector('#pko-ok'); ok(new Set(seen).size === 3 && /neige/i.test(seen[2]), 'cards one by one, legendary last: ' + seen.join(', '));
const pics = () => p.evaluate(() => [...document.querySelectorAll('.pkc .po-pic')].map(e => e.innerHTML)); const before = await pics(); await p.waitForTimeout(300); await shot('all-together');
await p.click('.pkc.legendary'); await p.waitForTimeout(250); const mid = await pics(); await p.click('.pkc.rare:has(.lk-chest)'); await p.waitForTimeout(250);
ok(JSON.stringify(before) === JSON.stringify(mid) && JSON.stringify(before) === JSON.stringify(await pics()), '"Wear" leaves every picture as it was'); ok(await p.locator('.pkc.on').count() >= 1, '"Wear" is ticked'); await shot('after-wear');
await p.click('#pko-ok'); ok(await p.locator('.pko').count() === 0, 'closed');

// 2. A tap opens too, epic and common, duplicate; 3. Skip at each moment
want = [G('fade', 'kit', 'common', true), G('bigpizza', 'hold', 'epic'), G('backflip', 'cel', 'common')];
await start('silver'); await p.click('.po-pack'); for (let i = 0; i < 3; i++) { if (i === 2) { await p.waitForSelector('.po-card.r2:not(.po-dn)', { state: 'attached' }); await p.waitForTimeout(250); await shot('epic-burst'); } await tapNext(); await shot('tap-' + (i + 1)); await p.mouse.click(195, 380); }
await p.waitForSelector('#pko-ok'); ok(true, 'tap opens the pack');
await start('silver'); await p.click('.po-skip'); await p.waitForSelector('#pko-ok'); ok(await p.locator('.pkc').count() === 3, 'skip before tearing');
await start('silver'); await p.click('.po-pack'); await p.waitForSelector('.po-card'); await p.click('.po-skip'); await p.waitForSelector('#pko-ok'); await p.waitForTimeout(1500); ok(await p.locator('.po,.po-skip').count() === 0 && await p.locator('#pko-ok').count() === 1, 'skip during a card');
// 4. x5 with the server's own draw, impatient double taps
want = null; await start('goldpk', 5); await shot('x5'); await p.click('.po-pack'); const t0 = Date.now(); while (!(await p.locator('#pko-ok').count()) && Date.now() - t0 < 60000) { await p.mouse.click(195, 380); await p.waitForTimeout(60); }
ok(await p.locator('.pkc').count() === 15, 'x5: 15 cards at the end, ' + Math.round((Date.now() - t0) / 1000) + ' s with fast taps'); await p.waitForTimeout(300); await shot('x5-all');
// 5. Refused by the server: closes with the message
refuse = true; await start('bronze'); await p.waitForTimeout(400); ok(await p.locator('.pko').count() === 0, 'refused: the pack closes'); refuse = false;
// 6. Reduce motion
await p.emulateMedia({ reducedMotion: 'reduce' }); await start('silver'); await p.click('.po-pack'); for (let i = 0; i < 3; i++) { await tapNext(); await p.mouse.click(195, 380); } await p.waitForSelector('#pko-ok'); ok(true, 'works with "reduce motion"'); await p.emulateMedia({ reducedMotion: 'no-preference' });
// 7. Welcome pack (guest)
await p.evaluate(() => { document.querySelectorAll('.pko').forEach(e => e.remove()); localStorage.removeItem('fld.me'); localStorage.removeItem('fld.acct'); localStorage.removeItem('fld.wpk'); }); 
const g = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'fr-FR' }); await g.addInitScript(() => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.lang', 'fr'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); });
const q = await g.newPage(); q.on('pageerror', e => ok(false, 'welcome pack: ' + e)); await q.goto('http://127.0.0.1:8813/'); await q.waitForTimeout(1200); await q.evaluate(() => { FLDAvatar.welcomePack(() => {}); }); await q.waitForTimeout(500); await q.screenshot({ path: OUT + '/90-welcome.jpg', type: 'jpeg' }); await q.click('.wpk .po-pack'); await q.waitForSelector('#wp-ok'); await q.waitForTimeout(300); await q.screenshot({ path: OUT + '/91-welcome-open.jpg', type: 'jpeg' }); ok(true, 'welcome pack opens');
console.log('BUGS FOUND: ' + (bugs.length || 'none')); await br.close(); srv.close(); rd.kill(); process.exit(bugs.length ? 1 : 0);
