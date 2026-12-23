// A new player's first visit, then every screen of the app, in each language: one screenshot per screen, plus the texts
// left in English, cut or out of the screen. Local only.
// Usage: node tools/sim/screens.mjs <folder for screenshots> [languages=de,it,fr,es,en] [width=390] [scale=1]
// APP=ios (or android) in front: shows the app version instead of the website (fake phone plugins), and lists every text
// a store reviewer would refuse (codes, "coming soon", the other store, test). STORE=on: gem purchases switched on.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { startRedis, startServer, redisPipeline, addFixture, replayIds, FX } from './server.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const OUT = process.argv[2] || '/tmp/screens', LANGS = (process.argv[3] || 'de,it,fr,es,en').split(','), W = Number(process.argv[4]) || 390, SCALE = Number(process.argv[5]) || 1;
const APP = process.env.APP || '', STORE = process.env.STORE === 'on';
if (STORE) { process.env.APPLE_IAP = 'on'; process.env.GOOGLE_IAP = 'on'; process.env.GOOGLE_PLAY_SA = '{}'; }
const REFUSED = /coming soon|bientôt|pronto|in arrivo|demnächst|\b(COIN|GEM|FLD)-|promo|creator code|\btest\b|\bbeta\b|website|site web|sitio web|sito web/i;
// The app's phone plugins, faked: every call answers like a phone where nothing was accepted yet
const fakePhone = ([plat, store]) => {
  const ans = { 'Preferences.keys': { keys: [] }, 'PushNotifications.checkPermissions': { receive: 'prompt' }, 'PushNotifications.requestPermissions': { receive: 'denied' },
    'NativePurchases.getUnfinishedTransactions': { transactions: [] }, 'NativePurchases.getStorefront': { countryCode: 'FRA' }, 'LiveDuel.takeLink': {}, 'LiveDuel.laStart': { ok: true } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, isPluginAvailable: n => n === 'NativePurchases' && store, nativeCallback: () => {},
    nativePromise: (n, m, o) => Promise.resolve(n === 'NativePurchases' && m === 'getProducts' ? { products: o.productIdentifiers.map(i => ({ identifier: i, priceString: '1,23 €' })) } : ans[n + '.' + m] || {}) };
};
fs.mkdirSync(OUT, { recursive: true });
const RP = 6811, rd = await startRedis(RP), srv = await startServer({ port: 8811, redisPort: RP }), URL0 = 'http://127.0.0.1:8811/';
const ids = replayIds(); for (let i = 0; i < 8; i++) { const f = addFixture(6100000 + i, ids[i * 11], i, Date.now() + (i < 6 ? 25 : -60) * 60e3); if (i >= 6) f.k = 55; }
const br = await pw.chromium.launch(), errs = [], texts = {}, cuts = [];
const LOCALE = { de: 'de-DE', it: 'it-IT', fr: 'fr-FR', es: 'es-ES', en: 'en-GB' };
const scan = () => {
  const out = [], cut = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const e = n.parentElement, t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t || !e || e.closest('[data-noi18n],script,style,option,noscript')) continue;
    const g = document.createRange(); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (!b.width || !e.checkVisibility()) continue;
    out.push(t);
    let scroll = false, clip = null; for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/auto|scroll/.test(c.overflowX)) { scroll = true; break; } if (!clip && c.overflowX === 'hidden') clip = x; }
    const B = e.closest('button,.btn,.pill,.chip'), bb = B && B.getBoundingClientRect(), c = clip && clip.getBoundingClientRect();
    if (!scroll && (b.right > innerWidth + 1 || b.left < -1)) cut.push('out of the screen: ' + t);
    else if (c && b.right > c.right + 1.5) cut.push('cut: ' + t); else if (bb && (b.right > bb.right + 1 || b.bottom > bb.bottom + 2 || b.left < bb.left - 1)) cut.push('out of its button: ' + t);
  }
  for (const i of document.querySelectorAll('input[placeholder]')) out.push(i.placeholder);
  return { out, cut, wide: document.documentElement.scrollWidth > innerWidth + 1 };
};
async function run(lang) {
  const T = texts[lang] = new Map();
  const ctx = await br.newContext({ viewport: { width: W, height: 780 }, deviceScaleFactor: SCALE, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: LOCALE[lang] });
  if (APP) await ctx.addInitScript(fakePhone, [APP, STORE]);
  const p = await ctx.newPage(); let at = 'start', n = 0;
  p.setDefaultTimeout(6000);
  p.on('pageerror', e => errs.push(`${lang} ${at}: ${String(e.stack || e).split('\n').slice(0, 2).join(' ')}`));
  p.on('response', r => { if (r.status() >= 400 && !/api\/duel|accounts\.google/.test(r.url())) errs.push(`${lang} ${at}: answer ${r.status()} ${r.url().replace(URL0, '/').split('?')[0]}`); });
  p.on('dialog', d => d.dismiss().catch(() => {}));
  const snap = async (name, full) => {
    at = name; await p.waitForTimeout(450);
    const r = await p.evaluate(scan); for (const t of r.out) if (!T.has(t)) T.set(t, name); for (const t of r.cut) cuts.push(`${lang} ${name}: ${t}`); if (r.wide) cuts.push(`${lang} ${name}: THE PAGE IS WIDER THAN THE SCREEN`);
    await p.screenshot({ path: `${OUT}/${lang}-${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 80, fullPage: !!full });
  };
  const step = async (name, fn, full) => { at = name; try { await fn(); await snap(name, full); } catch (e) { errs.push(`${lang} ${name}: could not do this step: ${String(e.message || e).split('\n')[0]}`); await p.screenshot({ path: `${OUT}/${lang}-${String(++n).padStart(2, '0')}-FAILED-${name}.jpg`, type: 'jpeg' }).catch(() => {}); } };
  const click = s => p.click(s), closeAll = () => p.evaluate(() => { document.querySelectorAll('.scrim').forEach(x => x.click()); document.querySelectorAll('.sheet,.delwrap,.rwp').forEach(x => x.remove()); });
  // ---- first visit
  await p.goto(URL0);
  await step('first-language', () => p.waitForSelector('.ito [data-l]'));
  await step('first-language-chosen', async () => { await click(`.ito [data-l="${lang}"]`); await p.waitForSelector('#itgo:enabled'); });
  await step('first-character', () => click('#itgo'));
  await step('guided-1', async () => { await click('.ito [data-c="1"]'); await click('#itgo'); await p.waitForSelector('.tuttip'); await p.waitForTimeout(700); });
  const guided = () => p.evaluate(() => { const d = document.querySelector('.tutdim'); if (!d || d.style.opacity !== '1') return false; const r = d.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const b = e && e.closest('.prow,#ko'); if (b) { b.click(); return true; } return false; });
  const t0 = Date.now(); let seen = {};
  while (Date.now() - t0 < 60000) {
    const k = await p.evaluate(() => { const t = document.querySelector('.tuttip b'); return t && t.parentElement.style.opacity === '1' ? t.textContent[0] : document.querySelector('#wpk,.wpk,[class*=wpk]') ? 'pack' : ''; });
    if (k === 'pack') break; if (k && k !== '1' && !seen[k]) { seen[k] = 1; await snap('guided-' + k); }
    await guided(); await p.waitForTimeout(350);
  }
  await step('welcome-pack', async () => { if (!seen['4']) throw new Error('guided duel did not reach step 4: ' + Object.keys(seen)); });
  await step('welcome-pack-open', async () => { await p.evaluate(() => { const r = document.querySelector('[class*=wpk]'); const b = r && [...r.querySelectorAll('button,[role=button],.pk')][0]; (b || r).click(); }); await p.waitForTimeout(3500); });
  await step('home-guest', async () => { await p.evaluate(() => { document.querySelectorAll('[class*=wpk]').forEach(x => x.remove()); if (window.FLDTut) FLDTut.end(false); FLDApp.go('home'); }); await p.waitForTimeout(900); }, true);
  await step('more-guest', () => click('.menubtn:visible'));
  await closeAll();
  for (const v of ['duels', 'shop', 'ranking', 'profile', 'settings', 'rules', 'friends']) await step(v + '-guest', () => p.evaluate(v => FLDApp.go(v), v), true);
  // ---- account
  await step('sign-in', () => p.evaluate(() => { FLDApp.go('home'); FLDApp.needAccount(() => FLDApp.go('home')); }));
  await step('sign-in-email', async () => { if (await p.$('#acmailgo')) await click('#acmailgo'); });
  await step('sign-in-code', async () => { await p.fill('#acmail', `new-${lang}@sim.local`); await click('#acsend'); await p.waitForSelector('#accode'); });
  await step('username', async () => { const c = await p.evaluate(() => FLDApp.S.acct.dev); await p.fill('#accode', c); await p.waitForSelector('#unin'); await p.fill('#unin', 'new_' + lang); await p.selectOption('#unby', '1995'); await p.waitForTimeout(700); });
  await step('home', async () => { await click('#unok'); await p.waitForSelector('#unsheet', { state: 'detached' }); await p.waitForTimeout(900); }, true);
  const id = await p.evaluate(() => JSON.parse(localStorage.getItem('fld.me')).id);
  await redisPipeline(RP, [['SET', 'coins:' + id, '99999'], ['SET', 'gems:' + id, '9999']]);
  await step('more', () => click('.menubtn:visible')); await closeAll();
  for (const v of ['duels', 'ranking', 'profile', 'settings', 'rules', 'friends']) await step(v, async () => { await p.evaluate(v => FLDApp.go(v), v); await p.waitForTimeout(500); }, true);
  await p.reload(); await p.waitForTimeout(900);
  for (const k of ['pass', 'packs', 'shop']) await step('shop-' + k, async () => { await p.evaluate(() => FLDApp.go('shop')); await p.waitForSelector(`[role=tab][data-tab="${k}"]`, { timeout: 2500 }); await click(`[role=tab][data-tab="${k}"]`); await p.waitForTimeout(600); }, true);
  await step('changing-room', async () => { await p.evaluate(() => { FLDApp.go('home'); FLDAvatar.open(); }); await p.waitForTimeout(1500); });
  const cats = await p.evaluate(() => { const r = [...document.querySelectorAll('[role=tab],[data-cat],[data-slot],[data-tab]')].filter(e => e.offsetParent && !e.closest('#tabbar')); r.forEach((e, i) => e.dataset.simcat = i); return r.length; });
  for (let i = 0; i < Math.min(cats, 14); i++) await step('changing-room-' + i, async () => { await p.evaluate(i => { const e = document.querySelector(`[data-simcat="${i}"]`); if (e) e.click(); const r = [...document.querySelectorAll('[role=tab],[data-cat],[data-slot],[data-tab]')].filter(e => e.offsetParent && !e.closest('#tabbar')); r.forEach((e, i) => e.dataset.simcat = i); }, i); });
  await p.reload(); await p.waitForTimeout(900);
  await step('season-pass', () => p.evaluate(() => FLDSeason.openPass())); await p.reload(); await p.waitForTimeout(700);
  await step('invite-friends', () => p.evaluate(() => FLDSeason.openRef())); await p.reload(); await p.waitForTimeout(700);
  await step('keepups', () => p.evaluate(() => FLDJuggle.open())); await p.reload(); await p.waitForTimeout(900);
  // ---- duels
  const mid = 6100000 + LANGS.indexOf(lang) % 6;
  await step('match-sheet', () => p.evaluate(async id => { const b = [...document.querySelectorAll('button')].find(b => /⚔/.test(b.textContent) && b.offsetParent); b.click(); }, mid)); await closeAll();
  const mk = id => p.evaluate(async id => { const s = window.__sim, r = await fetch('/api/football?path=fixtures&id=' + id).then(r => r.json()); s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online && s.S.online.code; }, id);
  let code; await step('duel-invite', async () => { code = await mk(mid); if (!code) throw new Error('no code'); });
  // the friend: a second phone in the next language
  const c2 = await br.newContext({ viewport: { width: W, height: 780 }, deviceScaleFactor: SCALE, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: LOCALE[lang], extraHTTPHeaders: { 'x-forwarded-for': '10.8.8.' + LANGS.indexOf(lang) } });
  const bid = crypto.randomBytes(4).toString('hex'), tok = crypto.randomBytes(16).toString('hex');
  await redisPipeline(RP, [['SET', 'pl:' + bid, JSON.stringify({ id: bid, name: 'friend' + lang, email: `f${lang}@sim.local`, uname: 'friend_' + lang, by: 1990 })], ['SADD', 'tk:' + bid, crypto.createHash('sha256').update(tok).digest('hex')], ['SET', 'un:friend_' + lang, bid]]);
  await c2.addInitScript(([id, token, lang]) => { if (localStorage.getItem('fld.me')) return; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); s('fld.me', { id, token }); s('fld.acct', { email: 'f@sim.local', uname: 'friend_' + lang, age: true }); s('fld.lang', lang); s('fld.intro', 1); s('fld.onboarded', 1); s('fld.tutDone', 1); }, [bid, tok, lang]);
  const q = await c2.newPage(); q.on('pageerror', e => errs.push(`${lang} friend: ${String(e.stack || e).split('\n').slice(0, 2).join(' ')}`));
  const snapQ = async name => { const r = await q.evaluate(scan); for (const t of r.out) if (!T.has(t)) T.set(t, name); for (const t of r.cut) cuts.push(`${lang} ${name}: ${t}`); await q.screenshot({ path: `${OUT}/${lang}-${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 80 }); };
  try { await q.goto(URL0 + '#duel-' + code); await q.waitForSelector('#jgo', { timeout: 15000 }); await q.waitForTimeout(500); await snapQ('friend-accept'); await q.click('#jgo'); } catch (e) { errs.push(`${lang} friend could not accept: ${String(e.message).split('\n')[0]}`); }
  await step('coin-flip', () => p.waitForFunction(() => ['flip', 'draft'].includes(window.__sim.S.view), null, { timeout: 15000 }));
  const phones = [p, q]; let shot = 0; const td = Date.now();
  while (Date.now() - td < 60000) {
    const vs = await Promise.all(phones.map(x => x.evaluate(() => window.__sim.S.view))); if (vs.every(v => v === 'reveal' || v === 'live')) break;
    if (vs[0] === 'draft' && !shot++) await snap('draft');
    for (const x of phones) await x.evaluate(() => { const b = document.querySelectorAll('.prow:not([disabled])'); if (window.__sim.S.view === 'draft' && b.length) b[Math.floor(Math.random() * Math.min(12, b.length))].click(); });
    await p.waitForTimeout(500);
  }
  await step('duel-ready', () => p.waitForFunction(() => window.__sim.S.view === 'reveal'));
  await p.evaluate(() => document.querySelector('#ko').click()).catch(() => {}); await q.evaluate(() => document.querySelector('#ko').click()).catch(() => {});
  const F = FX.get(mid), tick = async k => { F.k = k; for (const x of phones) await x.evaluate(() => { const s = window.__sim; if (s.S.eng && s.S.eng.refresh && !s.S.eng.done) s.S.eng.refresh(); s.syncOnce(); }).catch(() => {}); await p.waitForTimeout(700); };
  await step('duel-before-kickoff', () => p.waitForTimeout(600));
  for (const k of [2, 8, 15]) await tick(k);
  await step('duel-live', () => p.waitForTimeout(2500), true);
  const press = (name, sel) => step('duel-' + name, async () => { const ok = await p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent || getComputedStyle(x).position === 'fixed'); if (e) e.click(); return !!e; }, sel); if (!ok) throw new Error('button not found'); });
  const shut = async () => { await closeAll(); await p.evaluate(() => { window.__sim.S.sheet = null; document.getElementById('chatsheet')?.remove(); }); };
  await press('power-ups', '#pwopen'); await shut(); await press('chat', '#chatfab'); await shut(); await press('points', '#pts,[id*=point],.livebar ~ * .linkbtn'); await shut();
  const tabs = await p.evaluate(() => [...document.querySelectorAll('.screen [role=tab], .screen [data-ltab], .screen [data-feed]')].filter(e => e.offsetParent).length);
  for (let i = 0; i < Math.min(5, tabs); i++) await step('duel-tab-' + i, () => p.evaluate(i => [...document.querySelectorAll('.screen [role=tab], .screen [data-ltab], .screen [data-feed]')].filter(e => e.offsetParent)[i].click(), i), true);
  const ht = F.P.frames.findIndex(f => f.status === 'HT'); for (let k = 25; k < ht; k += 8) await tick(k); await tick(ht);
  await step('half-time', () => p.waitForTimeout(1500));
  await press('trade', '[data-swap]'); await shut();
  await step('penalties', async () => { if (await p.evaluate(() => !document.getElementById('penov'))) await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /pen/i.test(b.id) && b.offsetParent); if (!b) throw new Error('no penalty button'); b.click(); }); await p.waitForTimeout(1500); });
  await p.evaluate(() => { window.postMessage({ src: 'fld-pen', type: 'result', goals: [4] }, location.origin); }); await q.evaluate(() => window.postMessage({ src: 'fld-pen', type: 'result', goals: [2] }, location.origin));
  await p.waitForTimeout(1200); await p.evaluate(() => document.getElementById('penov')?.remove());
  for (let k = ht + 2; k < F.P.FINAL; k += 8) { await tick(k); if (k > ht + 40 && !seen.late) { seen.late = 1; await snap('duel-last-minutes'); } }
  await tick(F.P.FINAL); await step('winner', () => p.waitForFunction(() => window.__sim.S.view === 'result', null, { timeout: 15000 }));
  for (let i = 0; i < 2; i++) { await p.waitForTimeout(1800); if (i) await snap('end-scene'); await p.evaluate(() => document.getElementById('wcam')?.click()); } await p.waitForTimeout(3000); await snap('rewards'); await closeAll(); await p.evaluate(() => document.getElementById('wcam')?.remove());
  await step('result', async () => {}, true); await snapQ('friend-result');
  await p.reload(); await p.waitForTimeout(1200); await closeAll();
  await step('my-duels', async () => { await p.evaluate(() => { FLDApp.go('duels'); }); await p.waitForTimeout(1000); }, true);
  await step('past-duel', () => p.evaluate(() => document.querySelector('[data-past]').click()), true);
  await ctx.close(); await c2.close();
}
await Promise.all(LANGS.map(l => run(l).catch(e => errs.push(l + ' STOPPED: ' + String(e && e.message || e).split('\n')[0]))));
console.log('ERRORS:' + (errs.length ? '' : ' none')); [...new Set(errs)].sort().forEach(e => console.log('- ' + e.slice(0, 260)));
const EN = /\b(the|you|your|and|with|for|are|not|this|from|will|can|have|get|sign|play|players?|points|coins|match|first|after|before|yet|open|close|back|minutes?|half|goals?|save|win|lost|new|free|today|friends?|of|by|on)\b/i, left = new Map();
for (const l of LANGS) if (l !== 'en') for (const [t, v] of texts[l]) if (/[A-Za-z]{4}/.test(t) && (EN.test(t) || (texts.en && texts.en.has(t)))) left.set(t, (left.get(t) || v) + ' ' + l);
if (APP) { const bad = new Map(); for (const l of LANGS) for (const [t, v] of texts[l]) if (REFUSED.test(t) || (APP === 'ios' ? /google play|android/i : /app store|iphone/i).test(t)) bad.set(l + ' ' + v + ': ' + t, 1);
  console.log('A STORE REVIEWER WOULD REFUSE:' + (bad.size ? '' : ' none')); [...bad.keys()].forEach(t => console.log('- ' + t.slice(0, 200))); }
console.log('STILL IN ENGLISH (or the same in both languages):'); [...left].sort((a, b) => b[1].length - a[1].length).forEach(([k, v]) => console.log(`- ${k.slice(0, 160)}  [${v}]`));
console.log('CUT TEXTS:'); [...new Set(cuts)].sort().forEach(c => console.log('- ' + c.slice(0, 200)));
await br.close(); srv.close(); rd.kill(); process.exit(0);
