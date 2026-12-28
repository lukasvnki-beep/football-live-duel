// Test of the API-Football / Sportmonks comparison and translation (api/_sm.js, api/_rec.js), without either of them:
// a real match (replay.mjs) is served in both formats by two fake servers. The fake API-Football is late and sends
// chunks; the fake Sportmonks is 30 s behind and updates every minute, with its own ids and slightly other names.
//   node tools/sim/sources.mjs [replay id]
import http from 'node:http';
import { startServer, startRedis, redisPipeline, callApi, loadReplay, replayIds } from './server.mjs';
import { buildReplay, fixtureAt } from './replay.mjs';

const PORT = 8840, RP = 6440; let fails = 0;
const ok = (c, t) => { console.log((c ? '  ok   ' : '  FAIL ') + t); if (!c) fails++; };
const R = async cmds => (await redisPipeline(RP, cmds));
const rd = await startRedis(RP), srv = await startServer({ port: PORT, redisPort: RP });

const P = buildReplay(loadReplay(Number(process.argv[2]) || replayIds()[0]), 7), ID = 777;
const fast = { ...P, upd: Object.fromEntries(Object.keys(P.R.players).map(id => [id, P.frames.map((_, i) => i)])), corr: {} };
const KO = Math.ceil(Date.now() / 60e3) * 60e3 + 3600e3, iso = new Date(KO).toISOString();
const realNow = Date.now; let T = KO - 6 * 60e3; Date.now = () => T;
const kAt = t => t < KO ? 0 : Math.min(P.FINAL, 1 + Math.floor((t - KO) / 60e3));
const SMID = id => 5e6 + Number(id) * 3, PT = { G: 24, D: 25, M: 26, F: 27 };
const rename = n => { const w = n.split(' '); return w.length > 1 ? w[0][0] + '. ' + w.slice(1).join(' ') : n; };
let smDown = false;
function smOf(k) {
  const x = fixtureAt(fast, k, ID, iso), st = {}; x.players.forEach(t => t.players.forEach(p => { st[p.player.id] = p.statistics[0]; }));
  const tid = { [x.teams.home.id]: 91, [x.teams.away.id]: 92 };
  return { id: 19000001, name: 'x', starting_at: iso.slice(0, 19).replace('T', ' '), starting_at_timestamp: KO / 1000, state: { developer_name: x.fixture.status.short },
    periods: [{ ticking: true, minutes: x.fixture.status.elapsed }],
    participants: [{ id: 91, name: x.teams.home.name + ' FC', meta: { location: 'home' } }, { id: 92, name: x.teams.away.name, meta: { location: 'away' } }],
    events: x.events.filter(e => !/missed/i.test(e.detail)).map((e, i) => ({ id: i, participant_id: tid[e.team.id], type_id: { Goal: 14, subst: 18, Card: 19 }[e.type] || 10, minute: e.time.elapsed })),
    lineups: x.lineups.flatMap(t => [...t.startXI.map(p => [p, 11]), ...t.substitutes.map(p => [p, 12])].map(([{ player: p }, type]) => {
      const s = st[p.id], v = s ? { 80: s.passes.total, 116: s.passes.accuracy, 117: s.passes.key, 42: (s.shots.total || 0) + 1, 58: 1, 86: s.shots.on, 78: s.tackles.total, 97: s.tackles.blocks, 100: s.tackles.interceptions, 106: s.duels.won,
        108: s.dribbles.attempts, 109: s.dribbles.success, 110: s.dribbles.past, 56: s.fouls.committed, 96: s.fouls.drawn, 51: s.offsides, 57: s.goals.saves, 88: s.goals.conceded } : {};
      return { player_id: SMID(p.id), team_id: tid[t.team.id], type_id: type, position_id: PT[p.pos], player_name: rename(p.name), jersey_number: p.number,
        details: Object.entries(v).filter(([, n]) => n != null).map(([k, n]) => ({ type_id: Number(k), data: { value: Number(n) } })) }; })) };
}
const json = (s, b, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(b)); };
let day = [];   // what the fake API-Football answers for a whole day
const af = http.createServer((q, s) => json(s, { errors: [], response: q.url.includes('date=') ? day : [fixtureAt(P, kAt(T), ID, iso)] })).listen(PORT + 1);
const sm = http.createServer((q, s) => { if (smDown) return json(s, { message: 'down' }, 500); if (q.headers.authorization !== 'fake') return json(s, { message: 'Invalid token' }, 401);
  const x = smOf(kAt(T - 30e3)); json(s, q.url.includes('fixtures/date/') ? { data: [{ ...x, id: 1, participants: [{ id: 1, name: 'Other', meta: { location: 'home' } }, { id: 2, name: 'Team', meta: { location: 'away' } }] }, x], pagination: { has_more: false } } : { data: x }); }).listen(PORT + 2);
process.env.API_FOOTBALL_KEY = 'fake'; process.env.API_RELAY_URL = `http://127.0.0.1:${PORT + 1}/`; process.env.PROMO_ADMIN_KEY = 'adm';
process.env.SPORTMONKS_URL = `http://127.0.0.1:${PORT + 2}/`;
const admin = b => callApi('admin', { method: 'POST', body: { key: 'adm', ...b } }), step = () => callApi('record', {});

const err = console.error; console.error = (...a) => String(a[0]).startsWith('sm') || err(...a); // the failures below are on purpose
console.log('Recorder');
const { applySource, chooseSource, matchPlayers } = await import('../../api/_sm.js');
const { AUTO_UNTIL, speed } = await import('../../api/_rec.js');
const { tlUpdate, TL_KEYS } = await import('../../api/_tl.js');
let r = await step(); ok(r.body.off, 'without a Sportmonks key nothing happens');
r = await admin({ action: 'srcrec', id: ID }); ok(r.status === 400, 'admin says the key is missing: ' + r.body.error);
process.env.SPORTMONKS_KEY = 'fake';
r = await step(); ok(r.body.active === 0 && !r.body.next, 'no match chosen: nothing recorded');
if (T < AUTO_UNTIL) {
  const m = (id, league, home, st = 'NS') => ({ fixture: { id, date: iso, status: { short: st } }, league: { id: league }, teams: { home: { id: home, name: 'H' }, away: { id: 1, name: 'A' } } });
  day = [m(1, 140, 50), m(2, 39, 9999), m(3, 39, 50, 'PST')]; await R([['DEL', 'rec:auto']]); await step();
  ok(!(await R([['HLEN', 'recs']]))[0], 'other leagues, smaller teams and postponed matches are not chosen');
  day.push(m(ID, 39, 50)); await step(); ok(!(await R([['HLEN', 'recs']]))[0], 'looks for matches once an hour at most');
  await R([['DEL', 'rec:auto']]); await step(); ok((await R([['HKEYS', 'recs']]))[0].join() === String(ID), 'the big match is chosen by itself');
  await admin({ action: 'srcdel', id: ID }); await R([['DEL', 'rec:auto']]); await step(); ok(!(await R([['HLEN', 'recs']]))[0], 'deleted in admin: not chosen again'); day = [];
}
r = await admin({ action: 'srcrec', id: ID }); ok(r.body.rec && r.body.rec.smId === 19000001, 'the right Sportmonks match is found: ' + (r.body.rec && r.body.rec.title));
r = await step(); ok(r.body.active === 0 && r.body.next === KO - 5 * 60e3, 'waits for 5 minutes before kickoff');
let n = 0;
for (; T < KO + (P.FINAL + 25) * 60e3; T += 24e3) { await R([['DEL', 'rec:lock']]); smDown = T > KO + 30 * 60e3 && T < KO + 32 * 60e3; r = await step(); if (r.status !== 200) { ok(false, 'step ' + JSON.stringify(r)); break; } n += r.body.active; }
ok(r.body.active === 0, `stops by itself after full time (${n} steps)`);
r = await admin({ action: 'srcreport', id: ID }); const q = r.body, s = q.speed;
console.log('   ', JSON.stringify({ asked: q.asked, failed: q.failed, match: q.match, speed: s, avgGap: q.numbers.avgGap }));
r = await admin({ action: 'srcday', date: iso.slice(0, 10) }); const z = r.body.sums[ID];
ok(z && z.af.avg === s.af.avg && z.af.min <= z.af.avg && z.af.avg <= z.af.max && z.sm.avg && z.af.gapMed === s.af.gapMed, `gaps kept for the list: API-Football every ${(z.af.avg / 60e3).toFixed(1)} min, Sportmonks every ${(z.sm.avg / 60e3).toFixed(1)} min`);
{ const M = 60e3, l = (m, st, d) => ({ t: m * M, s: 'af', st, ...(d ? { d: { 1: [0, m] } } : {}) }), g = speed([l(0, '1H'), l(2, '1H', 1), l(3, '1H', 1), l(9, '1H', 1), l(45, 'HT', 0), l(47, 'HT', 1), l(60, '2H'), l(62, '2H', 1), l(64, '2H', 1), l(95, 'FT')]).af;
  ok(g.min === M && g.max === 6 * M && g.stalls === 1 && g.avg === 3 * M, 'half-time left out of the gaps (' + JSON.stringify(g) + ')'); }
ok(q.match.found === 22 && !q.match.missing.length, 'all 22 starters recognised');
ok(q.failed.sm >= 4 && q.failed.sm <= 5, 'a 2-minute Sportmonks failure is counted (' + q.failed.sm + ')');
ok(s.stats.med > 60e3 && s.sm.gapMed < s.af.gapMed, 'Sportmonks found faster on stats, by ' + Math.round(s.stats.med / 1000) + ' s');
ok(s.goals.n === 0 || s.goals.med <= 0, 'and not on goals (30 s behind in this test)');
ok(q.numbers.avgGap === 0 && q.numbers.keys.every(k => k.same === q.numbers.n), 'same final numbers');
r = await admin({ action: 'srccheck', id: ID }); ok(r.body.numbers && r.body.numbers.avgGap === 0, 'finished match: numbers compared straight away');

console.log('Translator (duels, switched off in the app)');
r = await admin({ action: 'srcset', id: ID, src: 'sm' }); ok(r.status === 400 && /not switched on/.test(r.body.error), 'can\'t be chosen while SM_DUELS is false');
const play = async (id, bad = () => false, from = 0) => {
  const tl = {}; let x, back = 0, prev = {};
  for (let k = from; k <= P.FINAL; k++) { T = KO + k * 60e3; smDown = bad(k); x = fixtureAt(P, kAt(T), ID, iso); await applySource(R, id, x); tlUpdate(tl, x);
    x.players.forEach(t => t.players.forEach(p => { const v = Number(p.statistics[0].passes.accuracy) || 0; if (v < (prev[p.player.id] || 0) - 1) back++; prev[p.player.id] = v; })); }
  smDown = false; return { tl, x, back, lock: (await R([['GET', 'srcl:' + id]]))[0] };
};
const set = id => R([['SET', 'src:' + id, JSON.stringify({ smId: 19000001 })]]), sumTl = tl => { const o = {}; for (const id in tl.log) tl.log[id].forEach(l => { for (let i = 2; i < l.length; i += 2) { const k = id + TL_KEYS[l[i]]; o[k] = (o[k] || 0) + l[i + 1]; } }); return o; };
const plain = await play('a'), pts = o => JSON.stringify(Object.entries(o).filter(([, v]) => v).sort());
ok(!plain.lock && pts(sumTl(plain.tl)) === pts(sumTl((() => { const t = {}; for (let k = 0; k <= P.FINAL; k++) tlUpdate(t, fixtureAt(P, kAt(KO + k * 60e3), ID, iso)); return t; })())), 'nothing chosen: API-Football data untouched');
await set('b'); const good = await play('b'); ok(good.lock === 'sm', 'chosen: Sportmonks from the first minute');
ok(pts(sumTl(good.tl)) === pts(sumTl(plain.tl)), 'same totals at full time as API-Football on this match');
const chunks = t => Object.values(t.log).reduce((n, l) => n + l.length, 0); ok(chunks(good.tl) > 2 * chunks(plain.tl), `more, smaller updates (${chunks(plain.tl)} -> ${chunks(good.tl)})`);
await set('c'); const cut = await play('c', k => k > 30 && k < 50); ok(cut.lock === 'sm' && !cut.back && pts(sumTl(cut.tl)) === pts(sumTl(plain.tl)), 'Sportmonks down for 20 minutes: points never go down, and catch up');
await set('d'); const dead = await play('d', k => k < 20); ok(dead.lock === 'af' && pts(sumTl(dead.tl)) === pts(sumTl(plain.tl)), 'Sportmonks down at kickoff: API-Football for the whole match, even when it comes back');
ok((await chooseSource(R, ID, fixtureAt(P, 3, ID, iso), 'sm')).error, 'the source can\'t be chosen once the match has started');
{ const x = fixtureAt(P, 60, ID, iso), y = smOf(60); y.lineups.forEach((l, i) => { if (i % 7 === 0) l.player_name = 'Zzz Qqq'; if (i % 5 === 0) l.jersey_number = 99; if (l.player_id % 2) l.jersey_number = String(l.jersey_number); });
  const m = matchPlayers(x, y), wrong = Object.entries(m.map).filter(([s, a]) => Number(s) !== SMID(a)); ok(!wrong.length, `odd names and numbers: ${Object.keys(m.map).length} recognised, none wrong`); }
Date.now = realNow;
console.log(fails ? `\n${fails} FAILED` : '\nall good'); af.close(); sm.close(); srv.close(); rd.kill(); process.exit(fails ? 1 : 0);
