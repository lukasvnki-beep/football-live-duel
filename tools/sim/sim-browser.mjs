// Browser simulator: the REAL app (index.html) on two headless phones per duel, against the local server.
// Each duel replays a real match minute by minute (about 1 s per minute). The bots use the app like players:
// accept the invite, draft, follow live, power-ups, trades, half-time penalties, and sometimes refresh the app
// or open the duel on a second phone signed in with the same account.
// At full time, both phones must show exactly the same score, and the server must have saved that score.
//
// In half of the duels (always with SIM_LATE_FT=1) one phone is closed just before full time and only comes back after
// API-Football has corrected the final stats: it must still show the score saved at full time.
// SIM_STEP=5 jumps 5 minutes at a time (quick check).
//
// Usage: node tools/sim/sim-browser.mjs [duels=12] [parallel=4] [seed=1] [ms per minute=900]
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // Playwright installed globally, or: npm i -D playwright
import { startRedis, startServer, addFixture, replayIds, redisPipeline, FX } from './server.mjs';
import { rng } from './replay.mjs';

const N = Number(process.argv[2]) || 12, PAR = Number(process.argv[3]) || 4, SEED = Number(process.argv[4]) || 1, MS = Number(process.argv[5]) || 900;
const REDIS = 6392, PORT = 8792, BASE = `http://127.0.0.1:${PORT}`;
const rd = await startRedis(REDIS);
const srv = await startServer({ port: PORT, redisPort: REDIS });
const R = c => redisPipeline(REDIS, c);
const rand = rng(SEED), chance = p => rand() < p, pick = a => a[Math.floor(rand() * a.length)];
const browser = await chromium.launch();
const bugs = new Map(); const bug = (k, d) => { const b = bugs.get(k) || { n: 0, ex: [] }; b.n++; if (b.ex.length < 4) b.ex.push(d); bugs.set(k, b); };
const stats = { duels: 0, finished: 0, reloads: 0, secondPhone: 0, powers: 0, trades: 0, pens: 0 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

let acctN = 0;
async function account() {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), n = ++acctN;
  const p = { id, name: 'Bot' + n, email: `bot${n}@sim.local`, uname: 'bot' + n, premium: true, elo: 1000, created: Date.now() };
  await R([['SET', 'pl:' + id, JSON.stringify(p)], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')], ['SET', 'un:bot' + n, id]]);
  return { id, token, n, email: p.email, uname: p.uname };
}
// A phone signed in with this account
async function phone(a, tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, extraHTTPHeaders: { 'x-forwarded-for': '10.9.' + (a.n % 250) + '.' + Math.floor(rand() * 250) } });
  await ctx.addInitScript(([a]) => {
    if (location.protocol === 'about:') return;
    if (sessionStorage.getItem('simInit')) return; sessionStorage.setItem('simInit', '1');
    if (localStorage.getItem('fld.me')) return;
    const s = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    s('fld.me', { id: a.id, token: a.token }); s('fld.acct', { email: a.email, uname: a.uname, age: true }); s('fld.onboarded', 1); s('fld.tutDone', 1); s('fld.names', ['Bot' + a.n, 'Friend']);
    s('fld.sound', false); s('fld.music', false); s('fld.lang', 'en');
  }, [a]);
  const page = await ctx.newPage(); await page.addLocatorHandler(page.locator('#ccp [data-x]'), l => l.click()); /* this month's pass skin opens by itself on the first visit */
  page.errs = [];
  page.on('pageerror', e => { page.errs.push(String(e.message)); bug('JavaScript error in the app', tag + ': ' + String(e.message).slice(0, 160) + (process.env.SIMDEBUG ? '\n' + String(e.stack).split('\n').slice(1, 7).join(' / ') : '')); });
  page.on('dialog', d => d.dismiss().catch(() => {}));
  return { ctx, page, a };
}
const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
const view = p => ev(p, () => window.__sim && window.__sim.S.view).catch(() => null);
async function waitFor(p, fn, arg, ms = 20000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(p, fn, arg)) return true; } catch (e) {} await sleep(250); } return false; }

async function oneDuel(n) {
  stats.duels++;
  const apiId = 7000000 + n, rid = pick(replayIds());
  const f = addFixture(apiId, rid, Math.floor(rand() * 1e6), Date.now() + 3000);
  const tag = `duel#${n} ${f.P.R.home.name}-${f.P.R.away.name}`;
  const A = await account(), B = await account();
  const pa = await phone(A, tag + ' A'), pb = await phone(B, tag + ' B');
  const phones = [pa, pb], extra = [];
  try {
    await pa.page.goto(BASE + '/'); await waitFor(pa, () => !!window.__sim);
    // A creates the duel on this match
    const code = await ev(pa, async id => { const r = await fetch('/api/football?path=fixtures&id=' + id).then(r => r.json()); const s = window.__sim; s.S.mode = 'online'; await s.startOnline(s.fxFromApi(r.response[0])); return s.S.online && s.S.online.code; }, apiId);
    if (!code) { bug('could not create a duel', tag); return; }
    // B opens the invite link and accepts
    await pb.page.goto(BASE + '/#duel-' + code);
    if (!await waitFor(pb, () => !!document.getElementById('jgo'))) { bug('invite link did not show Accept', tag); return; }
    await pb.page.click('#jgo');
    if (process.env.SIMDEBUG) { await sleep(3000); console.log('after accept:', await view(pb), await pb.page.evaluate(() => document.body.innerText.slice(-300)).catch(() => '')); }
    // Draft: tap a free player when it's my turn
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      const vs = await Promise.all(phones.map(view));
      if (vs.every(v => v === 'reveal' || v === 'live')) break;
      for (const p of phones) {
        const btns = await p.page.$$('.prow:not([disabled])');
        if (btns.length && await view(p) === 'draft') { await pick(btns.slice(0, 12)).click().catch(() => {}); await sleep(300); }
      }
      await sleep(400);
    }
    if (!(await Promise.all(phones.map(view))).every(v => v === 'reveal')) { if (process.env.SIMDEBUG) for (const p of phones) { console.log(await ev(p, () => JSON.stringify({ v: window.__sim.S.view, err: window.__sim.S.draftErr, load: window.__sim.S.draftLoading, st: window.__sim.S.online && window.__sim.S.online.state && window.__sim.S.online.state.draft, n: document.querySelectorAll('.prow').length, txt: document.body.innerText.slice(0, 300) }))); }
      bug('draft did not finish on both phones', tag + ' views ' + (await Promise.all(phones.map(view))).join(',')); return; }
    for (const p of phones) await p.page.click('#ko');
    let reloaded = false;
    const STEP = Number(process.env.SIM_STEP) || 1, late = process.env.SIM_LATE_FT || chance(0.5) ? (chance(0.5) ? 0 : 1) : -1;
    // Match: one minute per step
    for (let k = 1; k <= f.P.FINAL; k = k < f.P.FINAL ? Math.min(k + STEP, f.P.FINAL) : k + 1) {
      if (k === f.P.FINAL && late >= 0) { stats.lateFT = (stats.lateFT || 0) + 1; await sleep(1500); await phones[late].page.goto('about:blank'); }
      f.k = k; const fr = f.P.frames[k];
      await Promise.all(phones.map(p => ev(p, () => { const s = window.__sim; if (s.S.eng && s.S.eng.refresh && !s.S.eng.done) s.S.eng.refresh(); s.syncOnce(); }).catch(() => {})));
      await sleep(MS);
      // Bots: power-ups and trades, the way a player would tap them
      for (const p of phones) {
        if (await view(p) !== 'live') continue;
        const r = await ev(p, ([pw, tr, rs]) => {
          const s = window.__sim, S = s.S, E = S.eng, me = S.online.slot; if (!E) return null; const out = {};
          if (pw && !s.pwBlock(me, E)) {
            const types = ['double', 'freeze', 'passer', 'wall', 'shot'].filter(t => !S.powers.some(p => p.owner === me && p.type === t));
            const t = types[Math.floor(rs[0] * types.length)];
            const mine = s.current(me), theirs = s.current(1 - me), target = t === 'freeze' ? theirs[Math.floor(rs[1] * theirs.length)] : mine[Math.floor(rs[1] * mine.length)];
            if (t && target) { s.activatePower(me, t, target); out.pw = t; }
          }
          if (tr && !s.tradeBlock(E) && !s.swapUsed(me)) { const pool = s.swapPool(me); if (pool.length) { s.doSwap(me, Math.floor(rs[2] * 2), pool[Math.floor(rs[3] * Math.min(8, pool.length))]); out.tr = 1; } }
          return out;
        }, [chance(0.05), (fr.status === 'HT' || (fr.el >= 75 && fr.el < 80 && fr.status === '2H')) ? chance(0.5) : chance(0.02), [rand(), rand(), rand(), rand()]]).catch(() => null);
        if (r && r.pw) stats.powers++; if (r && r.tr) stats.trades++;
      }
      // Half-time shootout: each phone plays, or one never does (the other must win after 2 min)
      if (fr.status === 'HT' && f.P.frames[k - 1].status !== 'HT') {
        const skip = chance(0.25) ? (chance(0.5) ? 0 : 1) : -1;
        for (const [i, p] of phones.entries()) if (i !== skip) { stats.pens++; await ev(p, g => window.postMessage({ src: 'fld-pen', type: 'result', goals: [g] }, location.origin), Math.floor(rand() * 6)).catch(() => {}); }
        if (skip >= 0) await sleep(122000);
        await sleep(1500);
      }
      // Real life: refresh the app, or open the duel on a second phone with the same account (no duel key there)
      if (!reloaded && k > 5 && chance(process.env.SIM_MOVE ? 0.15 : 0.04)) {
        reloaded = true; const i = chance(0.5) ? 0 : 1;
        if (!process.env.SIM_MOVE && chance(0.5)) { stats.reloads++; await phones[i].page.reload(); await waitFor(phones[i], () => !!window.__sim); await ev(phones[i], c => window.__sim.openOnline(c), code).catch(() => {}); }
        else {
          stats.secondPhone++; const p2 = await phone(phones[i].a, tag + ' 2nd'); extra.push(p2);
          await p2.page.goto(BASE + '/#duel-' + code);
          if (!await waitFor(p2, () => window.__sim && window.__sim.S.view === 'live', null, 20000)) bug('second phone (same account) could not open the live duel', tag + ' view ' + await view(p2));
          else { await phones[i].ctx.close(); phones[i] = p2; } // the player goes on with the new phone
        }
        if (!await waitFor(phones[i], () => window.__sim.S.view === 'live', null, 20000)) bug('back in the duel after refresh failed', tag + ' view ' + await view(phones[i]));
      }
    }
    if (late >= 0) { // the first phone finishes, the stats get corrected, then the other one opens the duel
      await waitFor(phones[1 - late], () => window.__sim.S.view === 'result', null, 30000); await sleep(2500);
      f.k = f.P.FINAL + 1;
      await phones[late].page.goto(BASE + '/'); await waitFor(phones[late], () => !!window.__sim); await ev(phones[late], c => window.__sim.openOnline(c), code).catch(() => {});
    }
    // Full time
    const ok = await Promise.all(phones.map(p => waitFor(p, () => window.__sim.S.view === 'result', null, 30000)));
    if (!ok.every(Boolean)) { bug('result screen not reached at full time', tag + ' views ' + (await Promise.all(phones.map(view))).join(',')); }
    const tots = await Promise.all(phones.map(p => ev(p, () => { const s = window.__sim; const t = document.querySelector('.result .final span:not([style])').textContent.replace(/−/g, '-').split(' : ').map(Number); return { slot: s.S.online.slot, tot: t }; }).catch(e => ({ err: String(e) }))));
    // Each goal of a held player has its shot on target at the goal's minute (stat timeline)
    const pin = await ev(phones[0], () => { const E = window.__sim.S.eng; if (!E || !E.tlX) return null; let goals = 0, ok = 0; const held = new Set(E.statFeed.map(l => l.player));
      E.events.filter(e => e.type === 'goal' && held.has(e.player)).forEach(e => { goals++; if (E.statFeed.some(l => l.tl && l.player === e.player && l.el === e.el && Math.floor((l.ord - l.el) * 100) === Math.floor((e.ord - e.el) * 100 + 1e-6) && l.d.shotsOn > 0)) ok++; }); return { goals, ok }; }).catch(() => null);
    { const [pw] = await R([['LRANGE', 'duel:' + code + ':powers', '0', '-1']]); const sw = pw.map(x => JSON.parse(x)).filter(x => x.type === 'swap');
      sw.forEach(w => { stats['saved_' + w.tk] = (stats['saved_' + w.tk] || 0) + 1; if (w.pend) bug('trade never started', tag + ' ' + w.tk + ' from ' + w.from); });
      for (const o of [0, 1]) if (sw.filter(w => w.owner === o).length > 2) bug('more than 2 trades', tag); }
    if (pin) { stats.goalsHeld = (stats.goalsHeld || 0) + pin.goals; stats.goalShotsPinned = (stats.goalShotsPinned || 0) + pin.ok; }
    await sleep(1500);
    const [fv] = await R([['GET', 'duel:' + code + ':final']]); const fin = fv && JSON.parse(fv);
    const tA = tots[0].tot, tB = tots[1].tot;
    if (!tA || !tB) bug('could not read the score', tag);
    else if (tA[0] !== tB[0] || tA[1] !== tB[1]) bug('the two phones show a different final score', `${tag}: phone A ${tA.join('-')} / phone B ${tB.join('-')} (refresh: ${reloaded})`);
    if (!fin) bug('final result not saved on the server', tag);
    else if (tA && (fin.tot[0] !== tA[0] || fin.tot[1] !== tA[1])) {
      bug('server saved a different score than the phones show', `${tag}: saved ${fin.tot.join('-')} vs phone ${tA.join('-')}`);
      if (process.env.SIMDEBUG) { const [pw] = await R([['LRANGE', 'duel:' + code + ':powers', '0', '-1']]); console.log(tag, 'final by', fin.by, 'at', fin.at, JSON.stringify(pw.map(x => JSON.parse(x)).filter(x => x.type === 'swap').map(x => ({ o: x.owner, from: x.from, lbl: x.lbl, lbl2: x.lbl2, pend: x.pend, at: x.at })))); }
    }
    // The duel is in My duels on both phones with the official score, and a tap opens its details
    for (const [i, p] of phones.entries()) {
      const h = await ev(p, async c => { const S = window.__sim.S, xs = S.history.filter(x => x.code === c); S.mineAt = 0; document.querySelector('#home').click(); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-tab="duels"]').click(); await new Promise(r => setTimeout(r, 900));
        const b = document.querySelector('[data-past]'); if (b) b.click(); await new Promise(r => setTimeout(r, 300));
        return { n: xs.length, x: xs[0] && { tot: xs[0].tot, fin: xs[0].fin, d: !!xs[0].d }, v: S.view, txt: (document.querySelector('.result .final') || {}).textContent, br: document.querySelectorAll('.breakdown .brow').length, sums: (xs[0] && xs[0].d || []).map(r => r.reduce((a, y) => a + (/^Used at/.test(y[3]) ? 0 : y[2]), 0)), corr: (xs[0] && xs[0].d || []).flat().some(y => /^Correction/.test(y[0])) }; }, code).catch(e => ({ err: String(e) }));
      const me = tots[i].slot, want = fin ? [fin.tot[me], fin.tot[1 - me]] : [];
      if (h.err || h.n !== 1 || !h.x.fin || h.x.tot.join() !== want.join() || h.v !== 'past' || h.br < 4 || h.sums.join() !== want.join()) bug('My duels does not show the official score or details', tag + ' ' + JSON.stringify({ ...h, want }));
      if (h.corr) bug('points lines do not add up to the score', tag + ' ' + JSON.stringify(h));
      if (process.env.SIM_SHOT) { await ev(p, () => document.querySelectorAll(".rwp").forEach(x => x.remove())); await p.page.screenshot({ path: process.env.SIM_SHOT + '/past-' + n + '-' + i + '.png' }); } // SIM_SHOT=<folder>: screenshots of My duels details
    }
    stats.finished++;
    process.stderr.write(`${tag}: ${tA && tA.join('-')} | ${tB && tB.join('-')} | saved ${fin && fin.tot.join('-')}\n`);
  } catch (e) { bug('simulator crash', tag + ' ' + String(e && e.message || e).slice(0, 200)); }
  finally { for (const p of [...phones, ...extra]) await p.ctx.close().catch(() => {}); FX.delete(apiId); }
}

let next = 0;
await Promise.all(Array.from({ length: PAR }, async () => { while (next < N) { const n = ++next; await oneDuel(n); } }));
console.log(JSON.stringify(stats));
console.log('\nBUGS FOUND:' + (bugs.size ? '' : ' none'));
for (const [k, v] of [...bugs].sort((a, b) => b[1].n - a[1].n)) console.log(`- ${k}: ${v.n}×\n    e.g. ${v.ex.join('\n         ')}`);
await browser.close(); srv.close(); rd.kill(); process.exit(0);
