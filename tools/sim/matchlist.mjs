// Which matches the home list shows (Jan 2): every game of the 5 big leagues, domestic cups, European cups with a top team only;
// the big clubs first in a league, and the top 6 asked only on a day with European cup games. Local only, a few seconds:
//   node tools/sim/matchlist.mjs [folder for a screenshot] [real day of matches, a JSON answer of fixtures?date=...]
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { startRedis, startServer } = await import('./server.mjs');
const rd = await startRedis(6851), srv = await startServer({ port: 8851, redisPort: 6851 }), [, , DIR, REAL] = process.argv;
let bad = 0, n = 0; const ok = (m, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'BUG ', m, x ?? ''); };
const g = (lg, name, home, away, h) => ({ fixture: { id: ++n, date: new Date(Date.now() + h * 3600e3).toISOString(), timestamp: 0, status: { short: 'NS', elapsed: null } }, league: { id: lg, name, country: 'X' }, goals: { home: null, away: null },
  teams: { home: { id: 1000 + n, name: home }, away: { id: 2000 + n, name: away } } });
const league = [g(39, 'L1', 'Brentford', 'Fulham', 5), g(39, 'L1', 'Arsenal', 'Ipswich', 6), g(39, 'L1', 'Liverpool', 'Chelsea', 7), g(39, 'L1', 'Everton', 'Bournemouth', 4), g(61, 'L2', 'Lorient', 'Auxerre', 5), g(78, 'L3', 'Mainz', 'Augsburg', 5)];
const euro = [g(2, 'E1', 'Real Madrid', 'Benfica', 5), g(2, 'E1', 'Qarabag', 'Copenhagen', 5), g(66, 'C1', 'Lille', 'Nantes', 5), g(88, 'O1', 'Twente', 'Utrecht', 5)];
const br = await chromium.launch();
const open = async (list, table) => { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { for (const [k, v] of [['fld.lang', 'fr'], ['fld.onboarded', 1], ['fld.tutDone', 1]]) localStorage.setItem(k, JSON.stringify(v)); });
  const p = await ctx.newPage(), st = []; p.on('pageerror', e => ok('no crash', false, e.message));
  await p.route('**/api/football?*', r => { const q = new URL(r.request().url()).searchParams;
    if (q.get('path') === 'standings') { st.push(q.get('league')); return table ? r.fulfill({ json: { errors: [], response: [{ league: { standings: [[{ rank: 1, team: { id: table } }]] } }] } }) : r.fulfill({ status: 404, json: { errors: { relay: 'Not allowed.' } } }); }
    return q.get('path') === 'fixtures' && q.get('date') ? r.fulfill({ json: { errors: [], response: list } }) : r.fulfill({ json: { errors: [], response: [] } }); });
  await p.goto('http://127.0.0.1:8851/'); await p.waitForSelector('.mrow[data-f^=r]'); await p.waitForTimeout(600);
  const rows = await p.$$eval('.mrow[data-f^=r]', a => a.map(b => [...b.querySelectorAll('.nm')].map(e => e.textContent).join(' - '))); return { p, st, rows, ctx }; };
let r = await open(league); ok('every league game is there', r.rows.length === league.length, r.rows.length); ok('big clubs first, then by time', r.rows.slice(0, 4).map(x => x.split(' - ')[0]).join() === 'Liverpool,Arsenal,Everton,Brentford', r.rows.slice(0, 4));
ok('no top 6 asked on a league day', !r.st.length, r.st.length); await r.ctx.close();
r = await open([...league, ...euro]); ok('cups as before, top 6 not available', r.rows.length === league.length + 2 && r.rows.some(x => /Benfica/.test(x)) && r.rows.some(x => /Nantes/.test(x)) && !r.rows.some(x => /Qarabag|Twente/.test(x)), r.rows.length); ok('top 6 asked with European games', r.st.length === 5, r.st.length); await r.ctx.close();
r = await open([...league, ...euro], euro[1].teams.home.id); ok('top 6 available: it decides for the European games', r.rows.some(x => /Qarabag/.test(x)) && !r.rows.some(x => /Benfica/.test(x))); await r.ctx.close();
if (REAL) { const l = JSON.parse(fs.readFileSync(REAL)).response; r = await open(l); ok('real day: all big-five games', r.rows.length >= l.filter(x => [39, 140, 135, 78, 61].includes(x.league.id)).length, r.rows.length); if (DIR) { fs.mkdirSync(DIR, { recursive: true }); await r.p.screenshot({ path: DIR + '/home.png', fullPage: true }); } }
console.log('BUGS FOUND:', bad || 'none'); await br.close(); srv.close?.(); rd.kill(); process.exit(bad ? 1 : 0);
