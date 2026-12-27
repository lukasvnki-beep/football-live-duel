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
// 0. The draw: never twice the same item in a pack (or in an x5), and the odds are still the ones shown
{ const { rollPack, PACKS, CATALOG, POOL_N } = await import('../../api/_coins.js'), rar = new Map(CATALOG.map(x => [x.id, x.rar])), pk = PACKS.find(x => x.id === 'goldpk'), N = 40000, by = {}, one = {}; let twice = 0;
  for (let i = 0; i < N; i++) { const l = []; for (let k = 0; k < 5; k++) l.push(...rollPack(pk, n => crypto.randomInt(n), l)); if (new Set(l).size !== 15) twice++; for (const x of l) { by[rar.get(x)] = (by[rar.get(x)] || 0) + 1; one[x] = (one[x] || 0) + 1; } }
  const real = r => (by[r] || 0) / N / 15 * 100; ok(!twice, N + ' x5 openings: never twice the same item'); ok(['common', 'rare', 'epic', 'legendary'].every(r => Math.abs(real(r) - pk.odds[r]) < .35), 'odds unchanged: ' + ['rare', 'epic', 'legendary'].map(r => `${r} ${real(r).toFixed(2)}% (shown ${pk.odds[r]}%)`).join(', '));
  const L = Object.keys(one).filter(x => rar.get(x) === 'legendary').map(x => one[x] / N / 15 * 100), want = pk.odds.legendary / POOL_N.legendary; ok(L.length === POOL_N.legendary && L.every(v => Math.abs(v - want) < want * .12), `each legendary: ${Math.min(...L).toFixed(3)}-${Math.max(...L).toFixed(3)}% (shown ${want.toFixed(3)}%)`); }
const id = crypto.randomBytes(4).toString('hex'), tok = crypto.randomBytes(16).toString('hex');
await redisPipeline(RP, [['SET', 'pl:' + id, JSON.stringify({ id, name: 'packs', email: 'p@sim.local', uname: 'packs', by: 1990 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(tok).digest('hex')], ['SET', 'un:packs', id], ['SET', 'coins:' + id, '99999']]);
const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'fr-FR' });
await ctx.addInitScript(([id, token]) => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: 'p@sim.local', uname: 'packs', age: true }); s('fld.lang', 'fr'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); }, [id, tok]);
const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, 'page error: ' + String(e.stack || e).split('\n').slice(0, 2).join(' ')));
// The cards are chosen here, so every rarity is seen
let want = null, refuse = false;
await p.route('**/api/shop', async r => {
  const b = r.request().postDataJSON(); if (!b || b.action !== 'open') return r.continue();
  if (refuse) await new Promise(k => setTimeout(k, 1500)); if (refuse) return r.fulfill({ status: 400, json: { error: 'Not enough coins yet.' } });
  const a = await r.fetch(), j = await a.json(); if (want && j.got) j.got = want; return r.fulfill({ response: a, json: j });
});
let n = 0; const shot = name => p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 85 });
const G = (id, type, rar, dup) => ({ id, type, rar, dup: !!dup, back: dup ? 20 : 0 });
const start = async (pack, x) => {
  await p.evaluate(() => { document.querySelectorAll('.pko').forEach(e => e.remove()); FLDApp.go('home'); FLDApp.go('shop'); }); await p.click('[role=tab][data-tab="packs"]');
  await p.click(`[data-x15="${x || 1}"]`); const s = `[data-open="${pack}"][data-pay="coins"]`; await p.click(s); await p.waitForTimeout(150); await p.click(s); await p.waitForSelector('.po-pack'); await p.waitForTimeout(650);
};
const swipe = async (from, to, end = true) => { const r = await p.locator('.po-pack').boundingBox(), y = r.y + r.height * .13; await p.mouse.move(r.x + r.width * from, y); await p.mouse.down(); await p.mouse.move(r.x + r.width * to, y, { steps: 12 }); if (end) await p.mouse.up(); };
const card = () => p.locator('.po-card:not(.po-dn) b').last().textContent(), tapNext = async () => { await p.waitForFunction(() => { const t = document.querySelector('.po-tip'); return t && /Touche|suivante/.test(t.textContent); }); await p.waitForTimeout(500); };
await p.goto('http://127.0.0.1:8813/'); await p.waitForTimeout(1500);

// 1. Swipe. Then 3 cards, the best one last
want = [G('snowman', 'outfit', 'legendary'), G('grillz', 'neck', 'rare'), G('splits', 'emote', 'rare')];
await start('goldpk'); await shot('pack');
await p.waitForTimeout(500); await shot('hint'); await swipe(.05, .35, false); await shot('tearing'); await p.mouse.move(389, 200, { steps: 6 }); await p.mouse.up();
await p.waitForSelector('.po-deck'); await p.waitForTimeout(330); await shot('first-card-rises');
const seen = [];
for (let i = 0; i < 3; i++) {
  if (i === 2) { await p.waitForTimeout(150); await shot('legendary-face-down'); await p.waitForSelector('.po-card.r3:not(.po-dn)'); await p.waitForTimeout(260); await shot('legendary-burst'); }
  await tapNext(); seen.push(await card()); ok(await p.locator('.po-card .po-ty').last().textContent() === ['Accessoire', 'Emote', 'Costume'][i], 'type on the card'); if (!i) await p.waitForTimeout(700); await shot('card-' + (i + 1));
  if (i) { await p.mouse.click(195, 380); continue; } // the first one is pushed away; a tiny drag puts it back
  await p.mouse.move(250, 380); await p.mouse.down(); await p.mouse.move(225, 380, { steps: 4 }); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(350); ok(await card() === seen[0], 'a tiny drag keeps the card');
  await p.mouse.move(280, 380); await p.mouse.down(); await p.mouse.move(170, 390, { steps: 8 }); await shot('card-pushed'); await p.mouse.up();
}
await p.waitForSelector('#pko-ok'); ok(new Set(seen).size === 3 && /neige/i.test(seen[2]), 'cards one by one, legendary last: ' + seen.join(', '));
const pics = () => p.evaluate(() => [...document.querySelectorAll('.pkc .po-pic')].map(e => e.innerHTML)); const before = await pics(); await p.waitForTimeout(300); await shot('all-together');
await p.click('.pkc.legendary'); await p.waitForTimeout(250); const mid = await pics(); await p.click('.pkc.rare:has(.lk-chest)'); await p.waitForTimeout(250);
ok(JSON.stringify(before) === JSON.stringify(mid) && JSON.stringify(before) === JSON.stringify(await pics()), '"Wear" leaves every picture as it was'); ok(await p.locator('.pkc.on').count() >= 1, '"Wear" is ticked'); await shot('after-wear');
await p.click('#pko-ok'); ok(await p.locator('.pko').count() === 0, 'closed');

// 1b. Any small swipe anywhere on the screen opens it, even downwards
want = [G('fade', 'kit', 'common')];
for (const [t, x, y] of [['short swipe under the pack', 60, 0], ['swipe down', 0, 50], ['swipe left', -45, 5]]) { await start('bronze'); await p.mouse.move(180, 640); await p.mouse.down(); await p.mouse.move(180 + x, 640 + y, { steps: 5 }); await p.mouse.up(); await p.waitForSelector('.po-card'); ok(true, t + ' opens the pack'); await p.click('.po-skip'); await p.waitForSelector('#pko-ok'); }
// 1c. Not enough coins: grey button with what is missing, a tap opens nothing
await redisPipeline(RP, [['SET', 'coins:' + id, '180']]); await p.reload(); await p.waitForTimeout(1200); await p.evaluate(() => FLDApp.go('shop')); await p.click('[role=tab][data-tab="packs"]'); await p.waitForSelector('[data-miss="coins"]');
ok(await p.locator('[data-miss="coins"]').count() === 2 && await p.locator('[data-open="bronze"][data-pay="coins"]').count() === 1, 'too few coins: silver and gold blocked, bronze open'); const m0 = p.locator('.pk-goldpk [data-miss="coins"]'); ok(/620/.test(await m0.textContent()), 'says how many are missing: ' + await m0.textContent());
await m0.click({ force: true }); await m0.click({ force: true }); await p.waitForTimeout(400); ok(await p.locator('.pko').count() === 0 && await p.locator('.btn.arm').count() === 0, 'tapping it twice opens nothing'); await p.locator('.pk-goldpk').scrollIntoViewIfNeeded(); await shot('not-enough');
await redisPipeline(RP, [['SET', 'coins:' + id, '99999']]); await p.reload(); await p.waitForTimeout(1200);

// 2. A tap opens too, epic and common, duplicate; 3. Skip at each moment
want = [G('fade', 'kit', 'common', true), G('bigpizza', 'hold', 'epic'), G('backflip', 'cel', 'common')];
await start('silver'); await p.click('.po-pack'); for (let i = 0; i < 3; i++) { if (i === 2) { await p.waitForSelector('.po-card.r2:not(.po-dn)', { state: 'attached' }); await p.waitForTimeout(250); await shot('epic-burst'); } await tapNext(); await shot('tap-' + (i + 1)); await p.mouse.click(195, 380); }
await p.waitForSelector('#pko-ok'); ok(true, 'tap opens the pack');
await start('silver'); await p.click('.po-skip'); await p.waitForSelector('#pko-ok'); ok(await p.locator('.pkc').count() === 3, 'skip before tearing');
await start('silver'); await p.click('.po-pack'); await p.waitForSelector('.po-card'); await p.click('.po-skip'); await p.waitForSelector('#pko-ok'); await p.waitForTimeout(1500); ok(await p.locator('.po,.po-skip').count() === 0 && await p.locator('#pko-ok').count() === 1, 'skip during a card');
// 4. x5 with the server's own draw, impatient double taps
want = null; await start('goldpk', 5); await shot('x5'); await p.click('.po-pack'); const t0 = Date.now(); while (!(await p.locator('#pko-ok').count()) && Date.now() - t0 < 60000) { await p.mouse.click(195, 380); await p.waitForTimeout(60); }
ok(await p.locator('.pkc').count() === 15, 'x5: 15 cards at the end, ' + Math.round((Date.now() - t0) / 1000) + ' s with fast taps'); await p.waitForTimeout(300); await shot('x5-all');
// 4b. Changing room: what you own first, the newest at the very top, the rest apart
await p.click('#pko-ok'); const seenTabs = [];
for (const t of ['kit', 'acc', 'hold', 'emote', 'badge', 'face']) {
  await p.evaluate(t => FLDAvatar.open(t), t); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const g = [...document.querySelectorAll('.lk-ov .lk-grid')], own = new Set(JSON.parse(localStorage.getItem('fld.own'))), got = JSON.parse(localStorage.getItem('fld.got')).got;
    const its = g.map(x => [...x.querySelectorAll('.lk-it')].map(e => ({ id: e.dataset.it, lock: e.classList.contains('lock'), n: got.indexOf(e.dataset.it) })));
    return { mixed: its.some(l => l.some(x => x.lock) && l.some(x => !x.lock)), order: its.every(l => { const n = l.filter(x => !['none', 'nofit', 'noob'].includes(x.id)).map(x => x.n); return n.every((v, i) => !i || v <= n[i - 1]); }), news: its.flat().filter(x => x.n >= 0).length, got: got.length }; });
  ok(!r.mixed && r.order, `changing room ${t}: owned first, newest on top (${r.news} new of ${r.got})`); if (r.news && seenTabs.length < 3) { seenTabs.push(t); await p.evaluate(() => { const h = document.querySelector('.lk-ov .lk-h'); if (h) h.scrollIntoView(); }); await p.waitForTimeout(200); await shot('room-' + t); }
}
const top1 = () => p.evaluate(() => [...document.querySelectorAll('.lk-ov .lk-it')].map(e => e.dataset.it).join()); await p.evaluate(() => FLDAvatar.open('hold')); await p.waitForTimeout(400); const o1 = await top1(); await p.locator('.lk-ov .lk-it:not(.lock)').last().click(); await p.waitForTimeout(400); ok(o1 === await top1(), 'tapping an item does not move the list');
await p.reload(); await p.waitForTimeout(1200);
// 5. Refused by the server: closes with the message
refuse = true; await start('bronze'); await p.waitForFunction(() => !document.querySelector('.pko')); ok(await p.locator('.pko').count() === 0, 'refused: the pack closes'); refuse = false;
// 6. Reduce motion
await p.emulateMedia({ reducedMotion: 'reduce' }); await start('silver'); await p.click('.po-pack'); for (let i = 0; i < 3; i++) { await tapNext(); await p.mouse.click(195, 380); } await p.waitForSelector('#pko-ok'); ok(true, 'works with "reduce motion"'); await p.emulateMedia({ reducedMotion: 'no-preference' });
// 7. Welcome pack (guest)
await p.evaluate(() => { document.querySelectorAll('.pko').forEach(e => e.remove()); localStorage.removeItem('fld.me'); localStorage.removeItem('fld.acct'); localStorage.removeItem('fld.wpk'); }); 
const g = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'fr-FR' }); await g.addInitScript(() => { const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.lang', 'fr'); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); });
const q = await g.newPage(); q.on('pageerror', e => ok(false, 'welcome pack: ' + e)); await q.goto('http://127.0.0.1:8813/'); await q.waitForTimeout(1200); await q.evaluate(() => { FLDAvatar.welcomePack(() => {}); }); await q.waitForTimeout(500); await q.screenshot({ path: OUT + '/90-welcome.jpg', type: 'jpeg' }); await q.click('.wpk .po-pack'); await q.waitForSelector('#wp-ok'); await q.waitForTimeout(300); await q.screenshot({ path: OUT + '/91-welcome-open.jpg', type: 'jpeg' }); ok(true, 'welcome pack opens');
console.log('BUGS FOUND: ' + (bugs.length || 'none')); await br.close(); srv.close(); rd.kill(); process.exit(bugs.length ? 1 : 0);
