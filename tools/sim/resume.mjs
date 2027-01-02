// Duel against the computer on a real match: a trade at half-time, then the page is reloaded and the duel opened again.
// The player who came in must show with his name and the live screen must work, also with a duel saved before Dec 27
// (which did not keep the traded players) and when the lineups don't answer. Also plays every avatar move from just
// before its start (the first picture can come a few ms early). Local only, a few seconds.
// Usage: node tools/sim/resume.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { startRedis, startServer, addFixture, replayIds } from './server.mjs';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch (e) { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const RP = 6821, PORT = 8821, URL0 = `http://127.0.0.1:${PORT}/`, rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP });
const f = addFixture(6200001, replayIds()[11], 1, Date.now() - 50 * 60e3), ht = f.P.frames.findIndex(x => x && x.status === 'HT');
const br = await pw.chromium.launch(), bugs = [];
const ctx = await br.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block', locale: 'en-GB' }), p = await ctx.newPage(); let at = 'start';
p.setDefaultTimeout(8000); p.on('pageerror', e => bugs.push(`${at}: ${String(e.stack || e).split('\n').slice(0, 2).join(' ')}`));
// The match screen shows the name without the first name
const names = () => p.$$eval('#board .obig .nm', l => l.map(x => x.textContent));
// The app opens the last duel by itself; if not, tap Resume on the home screen
const open = async () => { await p.goto(URL0); await p.waitForFunction(() => window.__sim); if (!await p.evaluate(() => __sim.S.view === 'live')) await p.click('#resume'); await p.waitForTimeout(1500); };
try {
  f.k = 20;
  await p.goto(URL0); await p.waitForFunction(() => window.__sim);
  await p.evaluate(async () => { // a duel against the computer saved in the 1st half
    const x = (await (await fetch('/api/football?path=fixtures&id=6200001')).json()).response[0], fx = __sim.fxFromApi(x), pl = [];
    const T = s => ({ name: x.teams[s].name, short: x.teams[s].name.slice(0, 3).toUpperCase(), color: '#334155' });
    x.lineups.forEach((l, i) => l.startXI.slice(6, 8).forEach(({ player: q }) => pl.push({ id: 'p' + q.id, team: i ? fx.away : fx.home, name: q.name, pos: 'MID', num: q.number })));
    localStorage.setItem('fld.onboarded', '1');
    localStorage.setItem('fld.active', JSON.stringify({ title: 'Test', names: ['You', 'Computer'], np: 2, mode: 'cpu', fx, teams: { [fx.home]: T('home'), [fx.away]: T('away') }, picks: [[pl[0].id, pl[2].id], [pl[1].id, pl[3].id]], players: pl, start: { el: 0, keys: [], base: {} } }));
  });
  at = 'first opening'; await open(); if ((await names()).length !== 4) bugs.push(`${at}: 4 players expected, got ${await names()}`);
  at = 'trade'; f.k = ht; await open();
  const inn = await p.evaluate(() => { const { S, PL, swapPool, doSwap } = __sim, id = swapPool(0).find(x => PL[x].starter !== undefined) || swapPool(0)[0]; doSwap(0, 0, id); return { id, name: PL[id].name, n: S.swaps.length }; });
  if (!inn.n) bugs.push('trade: refused');
  f.k = ht + 3; await p.evaluate(() => __sim.S.eng.stop()); at = 'trade started'; await open();
  const check = async w => { const l = await names(), t = l.some(x => inn.name === x || inn.name.endsWith(" " + x)); if (l.length !== 4 || !t) bugs.push(`${w}: ${inn.name} should be on the board, got [${l}]`); };
  await p.waitForFunction(() => !__sim.S.swaps.some(w => w.pend)).catch(() => bugs.push('trade: did not start')); await check('trade started');
  at = 'reload after the trade'; await open(); await check(at);
  // The same, without the lineups: the name comes from the save
  await p.route(/path=fixtures(%2F|\/)lineups/, r => r.abort());
  at = 'reload without lineups'; await open(); await check(at);
  // A duel saved by the version before: only the 4 first picks
  const old = () => p.evaluate(() => { const a = JSON.parse(localStorage.getItem('fld.active')), ids = a.picks.flat(); a.players = a.players.filter(x => ids.includes(x.id)); localStorage.setItem('fld.active', JSON.stringify(a)); });
  await p.unrouteAll(); await p.evaluate(() => __sim.S.eng.stop()); await old(); at = 'reload with an older save'; await open(); await check(at);
  at = 'avatar moves';
  const r = await p.evaluate(() => { const F = window.FLD3D, m = F.scene.model({}), bad = []; let n = 0;
    for (const c of Object.keys(F.CEL_LEN)) for (const t of [-.05, -.001, 0, .3, 1, F.CEL_LEN[c]]) { n++; try { F.scene.pose(c, t, m); } catch (e) { bad.push(`${c} at ${t}: ${e.message}`); } }
    return { n, bad }; });
  bugs.push(...r.bad.map(x => 'avatar move ' + x)); console.log(`${inn.name} traded in, ${r.n} avatar pictures`);
} catch (e) { bugs.push(`${at}: ${String(e.message).split('\n')[0]}`); }
await p.screenshot({ path: '/tmp/resume.png' });
await br.close(); srv.close && srv.close(); rd.kill();
console.log('BUGS FOUND:', bugs.length ? '\n- ' + [...new Set(bugs)].join('\n- ') : 'none'); process.exit(bugs.length ? 1 : 0);
