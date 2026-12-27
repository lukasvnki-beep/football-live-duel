// Does the server find exactly the score the phones show? (Dec 22, server-side scores)
// Thousands of online duels: the app's own page code runs on two pretend phones (no browser, so it is fast) against the
// real api/duel.js. The phones follow a real match minute by minute, use power-ups, make trades and play the shootout.
// At full time a phone sends an invented score: the server must ignore it and save exactly what both phones show.
// Some duels are given up during the match: same check on the live score.
//
// Usage: node tools/sim/compare.mjs [duels=2000] [parallel=6] [seed=1] [version of the page, e.g. origin/main; empty = this folder]
// With an older version, the phones run that version's own calculation: use it to check that a change didn't move any score.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import { startRedis, startServer, callApi, addFixture, replayIds, redisPipeline, football, FX } from './server.mjs';
import { rng, squadOf } from './replay.mjs';

const N = Number(process.argv[2]) || 2000, PAR = Number(process.argv[3]) || 6, SEED = Number(process.argv[4]) || 1, REF = process.argv[5] || '';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), REDIS = 6400 + SEED % 100, PORT = 8900 + SEED % 100; // several runs with different seeds can go at the same time
const read = f => REF ? execFileSync('git', ['show', REF + ':' + f], { cwd: ROOT, maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).toString() : fs.readFileSync(path.join(ROOT, f), 'utf8');
const rd = await startRedis(REDIS), srv = await startServer({ port: PORT, redisPort: REDIS });
const R = c => redisPipeline(REDIS, c);
await R([['FLUSHALL']]); // a run stopped by hand can leave its Redis on, with finished matches in it
const realNow = Date.now, als = new AsyncLocalStorage(), base = { T: realNow() }, clk = () => als.getStore() || base;
Date.now = () => clk().T; // each duel has its own clock

// ---------- the page, without a browser ----------
const html = read('index.html');
let code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
const mark = 'window.FLDApp={'; if (!code.includes(mark)) throw new Error('page changed: ' + mark + ' not found');
code = code.replace(mark, 'window.__sim={S,PL,SQUAD,POWER,activatePower,doSwap,current,swapPool,totals,pwBlock,tradeBlock,syncOnce,swapUsed,ghostPts,activateSwaps,applyOnline,realEngine,fxFromApi,sideScore,powerAdjust,giveUpBlock};' + mark);
let shared = ''; try { shared = read('score.js'); } catch (e) { /* versions before Dec 22 have everything in the page */ }
try { shared += '\n;' + read('kits.js'); } catch (e) { /* versions before Dec 26 have the shirt colours in the page */ }
try { shared += '\n;' + read('matchview.js'); } catch (e) { /* versions before Dec 27 have no match view */ }
const pageScript = new vm.Script(shared + '\n;' + code, { filename: 'page.js' });
const any = () => { const f = function () { return any1; }; return new Proxy(f, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : k === 'forEach' || k === 'then' ? (k === 'then' ? undefined : () => {}) : any1, set: () => true, apply: () => any1, construct: () => any1, has: () => true }); };
const any1 = any();
function phone() {
  const ls = new Map();
  const g = { console, URLSearchParams, URL, Intl, structuredClone, queueMicrotask, performance, TextEncoder, TextDecoder, crypto: globalThis.crypto,
    setTimeout: () => 0, setInterval: () => 0, clearTimeout: () => {}, clearInterval: () => {}, requestAnimationFrame: () => 0, addEventListener: () => {}, removeEventListener: () => {}, matchMedia: () => any1, scrollTo: () => {}, history: any1, postMessage: () => {},
    localStorage: { getItem: k => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k), key: i => [...ls.keys()][i], get length() { return ls.size; } },
    sessionStorage: any1, navigator: { userAgent: 'sim', language: 'en', onLine: true }, location: { origin: 'http://sim', pathname: '/', hash: '', href: 'http://sim/', search: '' },
    document: new Proxy({}, { get: (t, k) => k === 'hidden' ? false : k === 'visibilityState' ? 'visible' : k === 'getElementById' || k === 'querySelector' ? () => any1 : k === 'querySelectorAll' ? () => [] : k === 'addEventListener' ? () => {} : any1, set: () => true }),
    Image: function () {}, Audio: function () { return any1; } };
  g.window = g.self = g.globalThis = g;
  const ph = { a: null, g, ls };
  g.fetch = async (u, o = {}) => {
    const url = new URL(u, 'http://sim'), q = Object.fromEntries(url.searchParams), ok = (b, s = 200) => ({ ok: s < 400, status: s, json: async () => JSON.parse(JSON.stringify(b)) });
    if (url.pathname === '/api/football') { // both phones ask at the same minute: one answer, like the CDN
      const f = FX.get(Number(q.id)); if (f.memoK !== f.k) { f.memoK = f.k; f.memo = football(q).then(x => JSON.stringify({ errors: [], response: x })); }
      const txt = await f.memo; return { ok: true, status: 200, json: async () => JSON.parse(txt), text: async () => txt };
    }
    if (url.pathname !== '/api/duel') return ok({});
    const r = await callApi('duel', { method: o.method || 'GET', query: q, body: o.body ? JSON.parse(o.body) : null, headers: { ...o.headers, 'x-forwarded-for': '10.3.0.' + (ph.a ? ph.a.n % 250 : 0) } });
    return ok(r.body, r.status);
  };
  const ctx = vm.createContext(g); vm.runInContext('Date.now=__now', Object.assign(ctx, { __now: () => Date.now() }));
  pageScript.runInContext(ctx); ph.sim = g.__sim; ph.sim.S.view = 'x'; return ph;
}

// ---------- duels ----------
const rand = rng(SEED), chance = p => rand() < p, pick = a => a[Math.floor(rand() * a.length)];
const bugs = new Map(), bug = (k, d) => { const b = bugs.get(k) || { n: 0, ex: [] }; b.n++; if (b.ex.length < 4) b.ex.push(d); bugs.set(k, b); };
const stats = { duels: 0, finished: 0, gaveUp: 0, lateDraft: 0, late: 0, powers: 0, trades: 0, shootouts: 0, over200: 0, best: 0, msPerScore: 0 };
let acctN = 0, fxN = 0;
async function account() {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex'), n = ++acctN;
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name: 'Bot' + n, email: `bot${n}@sim.local`, uname: 'bot' + n, elo: 1000, created: 1 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')]]);
  return { id, token, n };
}
async function oneDuel(n, phones) {
  stats.duels++;
  const T0 = Date.now(), f = addFixture(8000000 + (++fxN), pick(replayIds()), Math.floor(rand() * 1e6), T0 + 20 * 60e3), P = f.P, Rm = P.R;
  const acc = [await account(), await account()], tag = `duel#${n} ${Rm.home.name}-${Rm.away.name}`;
  const post = (s, body) => callApi('duel', { method: 'POST', body: { ...body, pid: acc[s].id, ptok: acc[s].token }, headers: { 'x-forwarded-for': '10.4.0.' + n % 250 } });
  const tid = s => 't' + Rm[s].id, team = s => ({ name: Rm[s].name, short: Rm[s].name.slice(0, 3).toUpperCase(), color: '#fff' });
  // Some duels start while the match is on (premium pass or the free try of the month): only what happens after the draft counts
  let k0 = 0; const late = !REF && chance(0.2);
  if (late) { const ks = P.frames.map((x, k) => k).filter(k => k > 0 && ['1H', 'HT', '2H'].includes(P.frames[k].status) && P.frames[k].el <= 60); k0 = pick(ks); stats.late++; f.k = k0; clk().T = T0 + (20 + k0) * 60e3; await football({ path: 'fixtures', id: f.apiId }); }
  const c = await post(0, { action: 'create', fx: { apiId: f.apiId, home: tid('home'), away: tid('away'), comp: Rm.comp, kickoff: f.kickoff, status: 'NS', homeTeam: Rm.home, awayTeam: Rm.away }, teams: { [tid('home')]: team('home'), [tid('away')]: team('away') } });
  if (c.status !== 200) { bug('create refused', tag + ` ${late ? 'late ' + P.frames[k0].el : ''} ${c.body.error}`); return; }
  const code = c.body.state.code, j = await post(1, { action: 'join', code, draft: true }), tok = [c.body.token, j.body.token];
  // Most duels are drafted before kickoff, some a little after it
  if (!late && chance(0.15)) { k0 = 1 + Math.floor(rand() * 15); stats.lateDraft++; f.k = k0; clk().T = T0 + (20 + k0) * 60e3; await football({ path: 'fixtures', id: f.apiId }); }
  const start = Object.entries(Rm.players).filter(([, p]) => p.start).map(([id, p]) => ({ id: 'p' + id, team: tid(p.team === 'h' ? 'home' : 'away'), name: p.name, pos: p.pos, num: String(p.num ?? '') })).sort(() => rand() - 0.5);
  let first = j.body.state.draft.first;
  for (let i = 0; i < 4; i++) { if (late && chance(0.3)) { f.k = ++k0; clk().T += 60e3; await football({ path: 'fixtures', id: f.apiId }); }
    const s = i % 2 ? 1 - first : first, r = await post(s, { action: 'pick', code, token: tok[s], id: start[i].id, pl: start[i] }); if (r.status !== 200) { bug('draft refused', tag + ' ' + r.body.error); return; } }
  if (!k0) clk().T = T0 + 20 * 60e3;
  // Both phones open the live screen, sometimes late
  const x0 = (await football({ path: 'fixtures', id: f.apiId }))[0], opens = [0, 1].map(() => chance(0.2) ? k0 + 1 + Math.floor(rand() * 60) : k0 + 1);
  const open = async s => {
    const ph = phones[s], { S } = ph.sim; ph.a = acc[s]; ph.ls.clear();
    ph.ls.set('fld.me', JSON.stringify({ id: acc[s].id, token: acc[s].token })); ph.ls.set('fld.acct', JSON.stringify({ email: 'x@sim.local', uname: 'bot' }));
    Object.values(ph.sim.PL).forEach(p => { delete p.starter; });
    for (const s2 of ['home', 'away']) ph.sim.SQUAD[tid(s2)] = squadOf(Rm, Rm[s2].id)[0].players.map(p => { const id = 'p' + p.id; ph.sim.PL[id] = ph.sim.PL[id] || { id, team: tid(s2), name: p.name, pos: 'MID', num: p.number }; return id; });
    S.mode = 'online'; S.powers = []; S.swaps = []; S.history = []; S.online = { code, token: tok[s], slot: s }; S.fixture = ph.sim.fxFromApi(x0); S.fixture.lineupsOut = true;
    await ph.sim.syncOnce(); S.eng = ph.sim.realEngine(S.fixture, false, S.online.state.start); S.view = 'x'; await S.eng.fetch();
  };
  const tot = s => Array.from(phones[s].sim.totals()), ffAt = chance(0.12) && k0 < 40 ? k0 + 2 + Math.floor(rand() * 75) : 0;
  let pen = false; const up = [false, false];
  for (let k = k0 + 1; k <= P.FINAL; k++) {
    f.k = k; clk().T += 60e3; const fr = P.frames[k];
    if (chance(['HT', 'P'].includes(fr.status) ? 0.15 : 0.5) && k < P.FINAL && k !== ffAt) continue; // nobody looks at this minute
    for (const s of [0, 1]) {
      if (k < opens[s] && k < P.FINAL && !(ffAt && k >= ffAt)) continue;
      if (!up[s]) { up[s] = true; await open(s); } else { await phones[s].sim.syncOnce(); await phones[s].sim.S.eng.fetch(); }
      phones[s].sim.activateSwaps(); await new Promise(r => setImmediate(r));
    }
    if (ffAt && k === ffAt) {
      await Promise.all(phones.map(p => p.sim.syncOnce()));
      // A trade that is due starts at the phones' next look, a moment later
      for (let i = 0; i < 20 && phones[0].sim.S.swaps.some(w => w.pend && w.from <= fr.el); i++) { clk().T += 1e3; phones[0].sim.activateSwaps(); await new Promise(r => setTimeout(r, 3)); await Promise.all(phones.map(p => p.sim.syncOnce())); }
      const s = chance(0.5) ? 0 : 1, own = tot(1 - s), r = await post(s, { action: 'forfeit', code, token: tok[s], tot: [999, 999], min: 5 });
      if (r.status !== 200) { if (fr.el < 80) bug('giving up refused', tag + ` ${fr.status} ${fr.el} ${r.body.error}`); continue; }
      const want = [0, 0]; want[1 - s] = Math.max(0, own[1 - s]) + 50;
      if (r.body.state.final.tot.join() !== want.join()) bug('given up: server score ≠ phone score', tag + ` at ${fr.el}′ server ${r.body.state.final.tot} phone ${want}`);
      stats.gaveUp++; FX.delete(f.apiId); return;
    }
    if (fr.status === 'HT' && !pen) { pen = true; const m = rand(); stats.shootouts++; for (const s of m < 0.6 ? [0, 1] : m < 0.8 ? [chance(0.5) ? 0 : 1] : []) { if (!up[s]) continue; const r = await post(s, { action: 'pen', code, token: tok[s], goals: Math.floor(rand() * 6) }); if (r.status !== 200) bug('shootout refused', tag + ' ' + r.body.error + ' k' + k + ' ' + JSON.stringify([opens, k0, ffAt, FX.has(f.apiId), (await R([['GET', 'fxn:' + f.apiId], ['EXISTS', 'fxf:' + f.apiId]])).map(v => String(v).slice(0, 60) + ((String(v).match(/"status":\{[^}]*\}/) || [''])[0]))])); } }
    for (const s of [0, 1]) {
      if (!up[s] || k < opens[s] || k === P.FINAL) continue; const { sim } = phones[s], { S } = sim, E = S.eng;
      await sim.syncOnce();
      if (chance(0.08) && !sim.pwBlock(s, E)) {
        const t = pick(['double', 'freeze', 'passer', 'wall', 'shot'].filter(t => !S.powers.some(p => p.owner === s && p.type === t))), ids = sim.current(t === 'freeze' ? 1 - s : s).filter(id => !sim.pwBlock(s, E, id));
        if (ids.length) { sim.activatePower(s, t, pick(ids)); stats.powers++; }
      }
      if (chance(0.5) && !sim.tradeBlock(E) && !sim.swapUsed(s)) { const pool = sim.swapPool(s); if (pool.length) { sim.doSwap(s, Math.floor(rand() * 2), pick(pool.slice(0, 10))); stats.trades++; } }
      for (let i = 0; i < 40 && [...S.powers, ...S.swaps].some(p => !p.at); i++) await new Promise(r => setTimeout(r, 1)); // saved by the server
    }
  }
  // Full time: catch up like finishDuel() does, then one phone lies about the score
  for (let i = 0; i < 4; i++) for (const s of [0, 1]) { clk().T += 21e3; await phones[s].sim.syncOnce(); phones[s].sim.activateSwaps(); await new Promise(r => setTimeout(r, 2)); }
  await Promise.all(phones.map(p => p.sim.syncOnce()));
  const a = tot(0), b = tot(1), t = performance.now();
  const r = await post(pick([0, 1]), { action: 'final', code, token: pick([tok[0], tok[1]]), tot: [599, -50] });
  stats.msPerScore += performance.now() - t;
  if (r.status !== 200) { bug('final refused', tag + ' ' + r.status + ' ' + r.body.error); return; }
  const o = r.body.state.final.tot;
  // A traded player's points must be split between before and after the trade, never counted twice (Dec 23)
  for (const s of [0, 1]) {
    const { S, sideScore, ghostPts } = phones[s].sim, t = S.eng.tally(), rows = [0, 1].flatMap(i => Array.from(sideScore(i, t).rows));
    for (const w of Array.from(S.swaps).filter(w => !w.pend)) {
      if (S.swaps.filter(v => v.out === w.out || v.in === w.out).length > 1) continue;
      const g = rows.find(g => g.id === w.out && g.endHow === 'swap'); if (!g || g.startKeys) continue;
      const parts = g.pts + ghostPts(w, t), whole = t.pp[w.out] || 0;
      if (Math.abs(parts - whole) > 0.01) bug('traded player: before + after ≠ his total', tag + ` ${w.out} ${g.pts} + ${ghostPts(w, t)} ≠ ${whole}`);
      stats.tradeSums = (stats.tradeSums || 0) + 1;
    }
  }
  if (a.join() !== b.join()) bug('the two phones differ', tag + ` ${a} / ${b}`);
  if (o.join() !== a.join()) bug('server score ≠ phone score', tag + ` server ${o} phones ${a} ${late ? 'late start' : 'late draft'} ${k0} powers ${JSON.stringify(r.body.state.powers.map(p => [p.owner, p.type, p.from, p.pend]))}`);
  stats.finished++; stats.best = Math.max(stats.best, ...o); if (Math.max(...o) > 200) stats.over200++;
  FX.delete(f.apiId);
  await R([['DEL', 'fxf:' + f.apiId, 'fxn:' + f.apiId, 'tl:' + f.apiId]]);
}

const log = console.log; if (!process.env.SIMDEBUG) console.log = () => {}; // the server logs every phone score that isn't the official one
const t0 = realNow(); let next = 0;
await Promise.all(Array.from({ length: PAR }, async () => {
  const phones = [phone(), phone()];
  while (next < N) { const n = ++next; try { await als.run({ T: realNow() }, () => oneDuel(n, phones)); } catch (e) { bug('simulator crash', String(e && e.stack || e).slice(0, 500)); } if (n % 100 === 0) process.stderr.write(`${n} duels, ${((realNow() - t0) / 1000).toFixed(0)} s\n`); }
}));
console.log = log;
stats.msPerScore = +(stats.msPerScore / Math.max(1, stats.finished)).toFixed(1);
console.log(JSON.stringify({ ...stats, page: REF || 'this folder', seconds: Math.round((realNow() - t0) / 1000) }));
console.log('\nBUGS FOUND:' + (bugs.size ? '' : ' none'));
for (const [k, v] of [...bugs].sort((a, b) => b[1].n - a[1].n)) console.log(`- ${k}: ${v.n}×\n    e.g. ${v.ex.join('\n         ')}`);
srv.close(); rd.kill(); process.exit(bugs.size ? 1 : 0);
