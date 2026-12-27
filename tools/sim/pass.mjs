// The premium season pass, month by month: first look, star look, XP boost, and what must never happen (a pass look in a pack,
// in the shop, or in another month). Then the Pass tab in the app, before and after premium, with screenshots. Local only.
// Usage: node tools/sim/pass.mjs [folder for screenshots] [languages=fr,de]
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline } from './server.mjs';
const real = Date.now.bind(Date); let shift = 0; Date.now = () => real() + shift;
const at = day => { shift = Date.parse(day + 'T11:00:00Z') - real(); };
const C = await import('../../api/_coins.js'), S = await import('../../api/_season.js');
const OUT = process.argv[2] || '/tmp/pass', LANGS = (process.argv[3] || 'fr,de').split(','); fs.mkdirSync(OUT, { recursive: true });
const bugs = [], ok = (v, t) => { if (!v) bugs.push(t); console.log((v ? 'ok   ' : 'BUG  ') + t); };

// ---------- The lists ----------
const LOOKS = Object.values(S.PASS_LOOKS).flatMap(x => [x.first, x.star]), months = Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(2026, 11 + i, 1)).toISOString().slice(0, 7));
ok(LOOKS.every(id => C.item(id) && C.item(id).type === 'outfit'), 'every pass look is a costume of the catalog');
ok(months.every(m => S.tiersOf(m).every(([f, p], i) => !LOOKS.includes(f) && (!LOOKS.includes(p) || (i === 19 && S.PASS_LOOKS[m] && S.PASS_LOOKS[m].star === p)))), 'a star look is only at the end of its own month, over 2 years');
ok(months.every(m => { const t = S.tiersOf(m).flat().filter(x => typeof x === 'string' && !x.startsWith('gem:')); return t.every(id => C.item(id)) && new Set(t).size === t.length; }), 'every item exists, never twice in a season');
ok(Object.keys(S.PASS_LOOKS).every(m => ['cel', 'emote'].every(k => S.tiersOf(m).some(([, p]) => (C.item(p) || {}).type === k))), 'the premium row of each star month has a celebration and an emote');
const rolls = new Set(); for (const pk of [...C.PACKS, C.FREE_PACK]) for (let i = 0; i < 20000; i++) for (const id of C.rollPack(pk, m => crypto.randomInt(m))) rolls.add(id.id || id);
ok(!LOOKS.some(id => rolls.has(id)) && rolls.size > 100, `never in a pack (${rolls.size} different items drawn)`);
const sold = new Set(); for (let d = 0; d < 400; d++) { const day = new Date(Date.UTC(2026, 11, 27 + d)).toISOString().slice(0, 10); for (const x of C.dailyShop(day)) sold.add(x.id); shift = d * 864e5; sold.add(C.weeklyOffer(Date.now()).id); }
ok(!LOOKS.some(id => sold.has(id)) && sold.size > 100, `never in the daily shop or costume of the week (${sold.size} items over 400 days)`);

// ---------- The server ----------
const RP = 6833, PORT = 8833, rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP }), db = c => redisPipeline(RP, c);
const mk = async (o = {}) => { const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'); await db([['SET', 'pl:' + id, JSON.stringify({ id, name: 'p' + id, uname: 'p' + id, email: id + '@sim.local', by: 1990, ...o })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:p' + id, id], ['SET', 'gems:' + id, '1000']]); return { id, token }; };
const shop = async (u, action, o) => (await fetch(`http://127.0.0.1:${PORT}/api/shop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...u, action, ...o }) })).json();
const own = async u => (await db([['SMEMBERS', 'own:' + u.id]]))[0], gems = async u => Number((await db([['GET', 'gems:' + u.id]]))[0]), xp = (u, m, n) => db([['HSET', S.seasonKey(u.id, m), 'xp', String(n)]]);

at('2026-12-28');
let u = await mk(), r = await shop(u, 'passgems');
ok(r.pass.premium && !r.pass.first && !r.pass.star && r.pass.ptier === r.pass.tier && !r.pass.boost && !(await own(u)).some(x => LOOKS.includes(x)), 'December 2026 does not change');
for (const [m, l] of Object.entries(S.PASS_LOOKS)) {
  at(m + '-12'); u = await mk(); await xp(u, m, 960);
  r = (await shop(u, 'pass')).pass;
  ok(r.season === m && r.first === l.first && r.star === l.star && r.tier === 16 && r.ptier === 16 && !(await own(u)).length, `${m}: nothing without premium`);
  r = await shop(u, 'passgems');
  ok(r.pass.firstNew && r.gems === 700 && (await own(u)).join() === l.first, `${m}: ${l.first} the moment premium is open, 300 gems paid`);
  ok(r.pass.tier === 16 && r.pass.ptier === 20, `${m}: +25% XP on the premium row only`);
  ok(!(await shop(u, 'pass')).pass.firstNew, `${m}: the first look is given once`);
  r = await shop(u, 'claim'); const st = r.pass;
  ok(r.got.some(g => g.item === l.star) && (await own(u)).includes(l.star) && st.tiers.every(t => t.cp && t.cf === (t.n <= 16)), `${m}: ${l.star} at the end of the premium row, free row up to tier 16`);
  const want = S.tiersOf(m).slice(0, 16).reduce((a, [f]) => a + (typeof f === 'number' ? f : 0), 0);
  ok(r.got.reduce((a, g) => a + (g.coins || 0), 0) === want, `${m}: premium brings no extra coins (${want})`);
}
at('2027-01-12'); u = await mk();
let many = await Promise.all(Array.from({ length: 8 }, () => shop(u, 'passgems')));
ok(await gems(u) === 700 && many.filter(x => x.pass && x.pass.firstNew).length === 1, '8 taps at once: paid once, one first look');
u = await mk(); await db([['SET', 'gems:' + u.id, '299']]); many = await Promise.all(Array.from({ length: 8 }, (_, i) => shop(u, i % 2 ? 'pass' : 'passgems')));
ok(await gems(u) === 299 && !(await own(u)).length && !(await shop(u, 'pass')).pass.premium, '299 gems: refused, and nothing slips through');
u = await mk({ premium: true }); r = await shop(u, 'claim'); ok(r.got.some(g => g.first && g.item === 'igloo'), 'an account with the old premium gets the first look too');
u = await mk(); await db([['HSET', S.seasonKey(u.id, '2027-01'), 'gp', 'a']]); ok((await shop(u, 'pass')).pass.firstNew, 'premium given by the admin: the first look comes too');
at('2028-01-12'); u = await mk(); await xp(u, '2028-01', 1200); await shop(u, 'passgems'); await shop(u, 'claim');
ok(!(await own(u)).some(x => LOOKS.includes(x)), 'January 2028: the looks of January 2027 do not come back');

// ---------- The app ----------
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const br = await pw.chromium.launch();
async function phone(lang, day, n, prem) {
  at(day); const T0 = Date.now(), a = await mk(); await xp(a, day.slice(0, 7), n); if (prem) await db([['HSET', S.seasonKey(a.id, day.slice(0, 7)), 'gp', '1', 'c:s', '1'], ['SADD', 'own:' + a.id, 'igloo', 'aurofox']]);
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([id, token, lang, T0]) => { const n0 = Date.now(), D = Date; const now = () => T0 + D.now0() - n0; D.now0 = D.now; D.now = now; if (localStorage.getItem('fld.me')) return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: 'x@sim.local', uname: 'p' + id, age: true }); s('fld.lang', lang); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); }, [a.id, a.token, lang, T0]);
  const p = await ctx.newPage(); p.on('pageerror', e => bugs.push(`${lang} ${day}: ${String(e.stack || e).split('\n').slice(0, 2).join(' ')}`));
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(700); await p.evaluate(() => FLDSeason.openPass()); await p.waitForSelector('.pt-hero'); await p.waitForTimeout(900);
  return { p, a, shot: async (k, full) => { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/${lang}-${k}.jpg`, type: 'jpeg', quality: 85, fullPage: !!full }); }, wide: () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1) };
}
await Promise.all(LANGS.map(async lang => {
  let f = await phone(lang, '2027-01-12', 700); const { p } = f; await f.shot('1-free', true); ok(!await f.wide(), lang + ': the page fits the screen');
  const el = await p.evaluateHandle(() => document.querySelector('.pt-3d')); await p.evaluate(() => FLDAvatar.shopPaint()); ok(await el.evaluate(e => e.isConnected), lang + ': the star look keeps moving when the page is drawn again');
  await p.click('#sp-gems'); await p.click('#sp-gems'); await p.waitForSelector('#ccp'); await f.shot('2-first'); ok(/ (Igloo|Iglu|Iglú)|Igloo|Iglu/.test(await p.innerText('#ccp')), lang + ': the first look is shown after paying');
  await p.click('#ccp-wear'); await p.waitForSelector('#ccp', { state: 'detached' }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => FLDAvatar.myLook().of) === 'igloo', lang + ': Wear it puts it on'); await f.shot('3-premium', true);
  await xp(f.a, '2027-01', 960); await p.reload(); await p.waitForTimeout(700); await p.evaluate(() => FLDSeason.openPass()); await p.waitForSelector('.pt-all'); await p.click('.pt-all'); await p.waitForSelector('#ccp'); await f.shot('4-star');
  await p.click('#ccp [data-x]'); await f.shot('5-end', true);
  await p.evaluate(() => { FLDApp.go('home'); FLDAvatar.open('kit'); }); await p.waitForTimeout(1200); await f.shot('6-room'); ok(await p.locator('#lk-ov .mtag').count() === 2, lang + ': both looks carry their month in the changing room');
  await p.context().close();
}));
for (const [d, k] of [['2026-12-28', 'dec'], ['2027-02-10', 'feb'], ['2027-03-10', 'mar'], ['2027-04-10', 'apr']]) { const f = await phone(LANGS[0], d, 400); await f.shot('7-' + k); await f.p.context().close(); }
await br.close();
console.log(bugs.length ? 'BUGS FOUND:\n' + bugs.join('\n') : 'BUGS FOUND: none');
try { srv.close && srv.close(); } catch (e) {} rd.kill(); process.exit(bugs.length ? 1 : 0);
