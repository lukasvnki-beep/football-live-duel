// Crowd and abuse tests (local only, like sim-server.mjs): many players at the same moment, and players who misbehave.
//   node tools/sim/crowd.mjs spam       someone floods the chat and emotes of a duel
//   node tools/sim/crowd.mjs cheat      invented scores, power-ups and trades dated back, results sent too early
//   node tools/sim/crowd.mjs sameip     60 friends behind one internet connection (bar, 4G operator) each start a duel
//   node tools/sim/crowd.mjs keepups    keep-ups: each step pays once a day, then small coins only; made-up runs refused
//   node tools/sim/crowd.mjs access     a stranger, or a player with the wrong key, tries to act in someone else's name
//   node tools/sim/crowd.mjs finish 500 500 duels (1000 phones): everybody polls, then all of them finish at once
//   node tools/sim/crowd.mjs seek 300   300 players press "Find an opponent" on the same match
//   node tools/sim/crowd.mjs feed 2000  2000 phones ask for the same live match at once (production path, fake API-Football)
// Each prints what happened and `FAIL` lines; exit code 1 if something broke.
import crypto from 'node:crypto';
import http from 'node:http';
import { startRedis, startServer, callApi, redisPipeline, addFixture, replayIds, football } from './server.mjs';

const mode = process.argv[2] || 'spam', N = Number(process.argv[3]) || 0;
const PORT = { spam: 8801, cheat: 8802, sameip: 8803, finish: 8804, seek: 8805, feed: 8806, keepups: 8807, access: 8808 }[mode], REDIS = PORT - 2000;
const rd = await startRedis(REDIS), srv = await startServer({ port: PORT, redisPort: REDIS });
const R = c => redisPipeline(REDIS, c);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok    ' : 'FAIL  ') + m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
// Date.now can be moved forward to jump over a match
const realNow = Date.now; let shift = 0; Date.now = () => realNow() + shift;

let n = 0;
async function account() {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
  n++;
  await R([['SET', 'pl:' + id, JSON.stringify({ id, name: 'Bot' + n, email: `b${n}@sim.local`, uname: 'bot' + n, elo: 1000 + (n * 37) % 600 - 300 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')]]);
  return { id, token, ip: `10.${n >> 16}.${(n >> 8) & 255}.${n & 255}` };
}
const lat = [];
async function duel(a, body, ip) { const t = performance.now(); const r = await callApi('duel', { method: 'POST', body: { ...body, pid: a.id, ptok: a.token }, headers: { 'x-forwarded-for': ip || a.ip } }); lat.push(performance.now() - t); return r; }
const look = (code, token, since) => callApi('duel', { query: { code, token, ...(since ? { since } : {}) } });
const fxOf = (apiId, koIn = 20) => ({ fx: { apiId, home: 't1', away: 't2', kickoff: new Date(Date.now() + koIn * 60e3).toISOString(), status: 'NS', homeTeam: { id: 1, name: 'Home' }, awayTeam: { id: 2, name: 'Away' } }, teams: { t1: { name: 'Home', short: 'HOM', color: '#fff' }, t2: { name: 'Away', short: 'AWA', color: '#000' } } });
async function ready(apiId, koIn, ids = ['p1', 'p2', 'p3', 'p4']) { // a duel with its draft done
  const [A, B] = [await account(), await account()];
  const c = await duel(A, { action: 'create', ...fxOf(apiId, koIn) }); if (c.status !== 200) throw new Error('create ' + c.status + ' ' + c.body.error);
  const code = c.body.state.code, j = await duel(B, { action: 'join', code, draft: true }), P = [A, B], tok = [c.body.token, j.body.token];
  let first = j.body.state.draft.first;
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 - first : first; const r = await duel(P[s], { action: 'pick', code, token: tok[s], id: ids[s === 0 ? (i > 1 ? 2 : 0) : (i > 1 ? 3 : 1)], pl: { name: 'P' + i } }); if (r.status !== 200) throw new Error('pick ' + r.body.error); }
  return { code, P, tok };
}

if (mode === 'spam') {
  const { code, P, tok } = await ready(1);
  const say = (s, b) => duel(P[s], { action: 'say', code, token: tok[s], ...b });
  let sent = 0, refused = 0; const t0 = realNow();
  while (realNow() - t0 < 20e3) { const r = await say(0, { text: 'spam ' + sent }); if (r.status === 200) sent++; else refused++; await sleep(50); }
  console.log(`20 s of hammering "Send": ${sent} messages got through, ${refused} refused`);
  ok(sent <= 15, 'a flood of messages is slowed down');
  const g = await say(1, { text: 'hello' }); ok(g.status === 200, 'the other player can still write normally');
  await sleep(11e3);
  const v = await say(0, { text: 'sorry' }); ok(v.status === 200, 'the spammer can write again after a short pause');
  await sleep(11e3);
  let em = 0; const t1 = realNow();
  while (realNow() - t1 < 15e3) { if ((await say(0, { em: 'gg' })).status === 200) em++; await sleep(100); }
  console.log(`15 s of hammering an emote: ${em} got through`); ok(em >= 1 && em <= 9, 'a flood of emotes is slowed down');
  await say(1, { text: 'x'.repeat(200), emoji: true });
  const last = (await look(code, tok[0])).body.chat.pop(); ok(!(last.e && last.t.length > 8), 'a long text can\'t be shown full screen as an emoji');
  const st = (await look(code, tok[0])).body; ok(st.both && st.chat.length <= 60, 'the duel itself is intact, chat stays short (' + st.chat.length + ' lines, ' + Buffer.byteLength(JSON.stringify(st)) + ' bytes)');
}
if (mode === 'cheat') {
  // A real match: the server works out every score itself (api/_score.js)
  const id = replayIds()[0], f = addFixture(1, id, 1, realNow() + 20 * 60e3), P = f.P, see = async k => { f.k = k; shift = 20 * 60e3 + k * 60e3; await football({ path: 'fixtures', id: 1 }); }, at = (st, el) => P.frames.findIndex(x => x.status === st && (el == null || x.el === el));
  const st = Object.entries(P.R.players).filter(([, p]) => p.start).map(([i]) => 'p' + i), mk = () => ready(1, 20, st), fin = async d => { const [v] = await R([['GET', 'duel:' + d.code + ':final']]); return v && JSON.parse(v).tot; };
  const d = await mk(), z = await mk(), y = await mk(), act = (d, s, b) => duel(d.P[s], { code: d.code, token: d.tok[s], ...b });
  const pw = (d, s, from, type = 'double') => act(d, s, { action: 'power', type, target: st[0], from, ord: from, lbl: 'x', seen: [] });
  const e = await act(d, 0, { action: 'final', tot: [9999, 0] }); ok(e.status !== 200 && !await fin(d), `"I won 9999-0" sent before kickoff is refused (answer ${e.status})`);
  const late = await account(), o = await duel(late, { action: 'create', ...fxOf(2, -200) }); ok(o.status !== 200, `a duel with an invented kickoff time in the past is refused (answer ${o.status})`);
  const s0 = await act(d, 0, { action: 'start', start: { el: 0, keys: [], base: { [st[1]]: { goals: 50, passes: 900 } } } }); ok(s0.body.state.start.el === 0 && !Object.keys(s0.body.state.start.base).length, 'invented starting stats (to erase the opponent\'s points) are ignored');
  const pk = await act(d, 0, { action: 'picks', picks: [st[5], st[6]] }); ok(pk.status !== 200, 'players can\'t be changed after the draft');
  ok((await pw(d, 0, 10)).status !== 200, 'no power-up before kickoff');
  await see(at('1H', 40)); const p1 = await pw(d, 0, 12), v = p1.body.state && p1.body.state.powers[0]; ok(p1.status === 200 && v.from === 43, `a power-up dated back to 12′ at 40′ starts at ${v && v.from}′`);
  const pe = await act(d, 0, { action: 'pen', goals: 5 }); ok(pe.status !== 200, 'no shootout before half-time');
  const sw = (d, s, tk, from) => act(d, s, { action: 'power', type: 'swap', tk, k: 0, out: st[0], in: st[9], from, ord: from, lbl: 'x', pend: true });
  ok((await sw(d, 0, 'ht', 46)).status !== 200, 'no half-time trade before half-time');
  await see(at('HT')); const tk = await act(z, 0, { action: 'power', type: 'swap', tk: 'ht', k: 0, out: st[0], in: st[1], from: 46, ord: 46, lbl: 'x', pend: true }); ok(tk.status !== 200, 'a trade for a player somebody already has is refused (' + tk.body.error + ')');
  const two = await Promise.all([sw(y, 0, 'ht', 46), sw(y, 1, 'ht', 46)]); ok(two.filter(r => r.status === 200).length === 1, 'both players trade for the same footballer at the same moment: only one gets him');
  await see(at('2H', 60)); ok((await sw(d, 0, 'ht', 46)).status !== 200, 'half-time trade sent at 60′ is refused'); ok((await act(d, 0, { action: 'pen', goals: 5 })).status !== 200, 'shootout result sent at 60′ is refused');
  await see(at('2H', 88)); ok((await sw(d, 0, 'sub', 75)).status !== 200, 'supersub sent at 88′ and dated back to 75′ is refused'); ok((await pw(d, 1, 50)).status !== 200, 'power-up sent at 88′ and dated back to 50′ is refused');
  const g = await act(d, 0, { action: 'forfeit', tot: [0, 9000], min: 20 }); ok(g.status !== 200, 'giving up at 88′ while saying it is 20′ is refused');
  shift += 60 * 60e3; ok((await act(z, 0, { action: 'final', tot: [500, 0] })).body.wait, 'full-time data not there yet: the phone is told to wait');
  await see(P.FINAL); await act(d, 1, { action: 'final', tot: [0, 9999] }); await act(z, 0, { action: 'final', tot: [600, 0] }); const a = await fin(d), b = await fin(z);
  console.log(`official scores: ${a} (said 0-9999) and ${b} (said 600-0)`); ok(a && b && a[1] !== 9999 && b[0] !== 600 && a[1] === b[1], 'the invented scores are ignored, the server\'s own score is saved');
  const n0 = await mk().catch(() => null); if (n0) { await act(n0, 0, { action: 'final', tot: [600, 0] }); const t = await fin(n0); ok(t && !t[0] && !t[1], `a duel drafted after the final whistle pays nothing (${t})`); }
}
if (mode === 'sameip') {
  let good = 0, msg = ''; for (let i = 0; i < 60; i++) { const a = await account(), r = await duel(a, { action: 'create', ...fxOf(1) }, '92.1.1.1'); if (r.status === 200) good++; else msg = r.body.error; }
  ok(good === 60, `${good} of 60 players on the same connection could start a duel ${msg}`);
  const a = await account(); let made = 0; for (let i = 0; i < 100; i++) if ((await duel(a, { action: 'create', ...fxOf(100 + i) })).status === 200) made++;
  ok(made <= 40, `one account making duels in a loop is stopped (${made} of 100)`);
}
if (mode === 'keepups') {
  const a = await account(), shop = b => callApi('shop', { method: 'POST', body: { id: a.id, token: a.token, ...b }, headers: { 'x-forwarded-for': a.ip } });
  const coins = async () => Number((await R([['GET', 'coins:' + a.id]]))[0]) || 0;
  // a run of n points, one touch every 0.6 s, always x1
  const run = async (n, ch = {}) => { const { rid } = (await shop({ action: 'jstart' })).body; if (!ch.rush) shift += n * 600 + 1000; return shop({ action: 'jend', rid: ch.rid || rid, score: ch.score || n, t: Array.from({ length: n }, (_, i) => i * 600), p: ch.p || Array(n).fill(1) }); };
  await coins(); const r1 = await run(150); ok(r1.body.got === 2 + 5 + 10 + 20 + 25 + 10, `first 150 of the day: ${r1.body.got} coins (62 for the steps + 10)`);
  const r2 = await run(150); ok(r2.body.got === 10, `150 again the same day: ${r2.body.got} coins`);
  let all = 0; for (let i = 0; i < 20; i++) all += (await run(150)).body.got; ok(all === 20 + 45, `20 more times: ${all} coins (full rate up to 600 points a day, then 1 per 60), never blocked`);
  const c0 = await coins(), two = (await shop({ action: 'jstart' })).body.rid; shift += 200e3;
  const body = { action: 'jend', rid: two, score: 60, t: Array.from({ length: 60 }, (_, i) => i * 600), p: Array(60).fill(1) };
  const dbl = await Promise.all([shop(body), shop(body), shop(body)]); ok(dbl.filter(r => r.status === 200).length === 1 && await coins() - c0 === 1, 'the same run sent 3 times at once pays once');
  ok((await run(100, { rush: true })).status === 400, 'a run faster than real time is refused');
  ok((await run(20, { p: Array(20).fill(5), score: 100 })).status === 400, 'a x5 combo from the first touch is refused');
  ok((await run(20, { score: 5000 })).status === 400, 'an invented score is refused');
  ok((await run(20, { rid: 'nope' })).status === 400, 'a run that was never started is refused');
  shift += 24 * 3600e3; const d2 = await run(150); ok(d2.body.got === 72, `the next day the steps pay again: ${d2.body.got} coins`);
}
if (mode === 'access') {
  const d = await ready(1), [A, B] = d.P, X = await account(), bad = async (m, f) => { const r = await f; ok(r.status >= 400 && r.status < 500, `${m} (answer ${r.status})`); };
  const power = { action: 'power', code: d.code, type: 'double', target: 'p1', from: 3, ord: 3, lbl: '3′', seen: [] };
  await bad('a stranger can\'t use a power-up in the duel', duel(X, { ...power, token: 'x'.repeat(20) }));
  await bad('no duel key: refused', duel(X, power)); await bad('a stranger can\'t write in the chat', duel(X, { action: 'say', code: d.code, token: 'nope', text: 'hi' }));
  await bad('a third player can\'t take a seat', duel(X, { action: 'join', code: d.code, draft: true }));
  await bad('a stranger can\'t give up for someone', duel(X, { action: 'forfeit', code: d.code, token: 'nope' }));
  const acc = b => callApi('account', { method: 'POST', body: b, headers: { 'x-forwarded-for': X.ip } }), shop = b => callApi('shop', { method: 'POST', body: b, headers: { 'x-forwarded-for': X.ip } });
  for (const action of ['export', 'delete', 'uname', 'sync', 'news']) await bad(`account "${action}" with someone else's id is refused`, acc({ action, id: A.id, token: X.token, uname: 'stolen1', data: {}, on: true }));
  await R([['SET', 'coins:' + A.id, '5000']]);
  for (const action of ['buy', 'jstart', 'wear', 'open', 'pack']) await bad(`shop "${action}" with someone else's id is refused`, shop({ action, id: A.id, token: X.token, item: 'crown', pack: 'gold' }));
  const q = await acc({ action: 'sendcode', email: 'victim@sim.local' }); let got = 0; for (let i = 0; i < 30; i++) if ((await acc({ action: 'verify', email: 'victim@sim.local', code: String(i).padStart(6, '0') })).status === 200) got++;
  ok(!got || q.body.devCode < '000030', '30 guesses of a sign-in code: none works'); const late = await acc({ action: 'verify', email: 'victim@sim.local', code: q.body.devCode }); ok(late.status !== 200, 'after too many wrong guesses even the right code is dead (answer ' + late.status + ')');
  // Dec 23: the same guesses, all at the same moment
  const q2 = await acc({ action: 'sendcode', email: 'victim2@sim.local' }), all = await Promise.all(Array.from({ length: 60 }, (_, i) => acc({ action: 'verify', email: 'victim2@sim.local', code: i === 40 ? q2.body.devCode : String(i).padStart(6, '0') })));
  ok(all.filter(r => /Wrong code/.test(r.body.error || '')).length <= 4 && all.filter(r => r.status === 200).length <= 1, '60 guesses at once: at most 5 are looked at');
  const q3 = await acc({ action: 'sendcode', email: 'twice@sim.local' }), two = await Promise.all([1, 2].map(() => acc({ action: 'verify', email: 'twice@sim.local', code: q3.body.devCode })));
  ok(two.filter(r => r.status === 200).length === 1, 'a double tap on "Sign in" makes one account, not two');
  // Profile changes at the same moment must all be kept
  const { editProfile } = await import('../../api/_profile.js'), rq = c => R(c), pl = async i => JSON.parse((await R([['GET', 'pl:' + i]]))[0] || 'null');
  await Promise.all([...Array.from({ length: 8 }, () => editProfile(rq, A.id, p => { p.w = (p.w || 0) + 1; })), acc({ action: 'sync', id: A.id, token: A.token, data: { name: 'x', history: [{ at: 1, code: 'abc' }] } }), acc({ action: 'about', id: A.id, token: A.token, by: 1990, news: true })]);
  const pa = await pl(A.id); ok(pa.w === 8 && pa.data.history.length === 1 && pa.news && pa.news.on, '10 profile changes at once are all kept');
  // Friends only with the other one's agreement
  const lg = b => callApi('league', { method: 'POST', body: b, headers: { 'x-forwarded-for': X.ip } }), fr = async () => (await R([['SISMEMBER', 'fr:' + A.id, X.id]]))[0];
  const f1 = await lg({ action: 'addfriend', id: X.id, token: X.token, code: A.id }); ok(f1.body.sent && !(await fr()), 'knowing an id is not enough to become friends: it sends a request');
  const fs = (await callApi('league', { query: { id: A.id, token: A.token } })).body.fs, f2 = await lg({ action: 'addfriend', id: X.id, token: X.token, code: A.id, sig: fs }); ok(f2.body.friends && await fr(), 'the link shared by the player makes friends at once');
  // The seat-back link: friends' duels only
  const rs1 = await duel(d.P[0], { action: 'reseat', code: d.code, token: d.tok[0] }); ok(rs1.status === 200, 'seat-back link works between friends');
  const mk = 'duel:' + d.code + ':meta', m0 = JSON.parse((await R([['GET', mk]]))[0]); await R([['SET', mk, JSON.stringify({ ...m0, mm: true }), 'KEEPTTL']]);
  await bad('no seat-back link against a stranger', duel(d.P[0], { action: 'reseat', code: d.code, token: d.tok[0] })); await R([['SET', mk, JSON.stringify(m0), 'KEEPTTL']]);
  // Paid gems: once per purchase, even when the phone sends it twice at the same moment
  const { grantGems } = await import('../../api/shop.js'), g3 = await Promise.all([1, 2, 3].map(() => grantGems(rq, A.id, 'iap:test1', 550, 'apple:x'))), g4 = await grantGems(rq, A.id, 'iap:test2', 100, 'apple:x');
  ok(g3.filter(Boolean).join() === '1100' && g4 === 100 && Number((await R([['GET', 'gems:' + A.id]]))[0]) === 1200, 'a purchase sent 3 times at once pays once, the first one doubled');
  const pub = JSON.stringify((await look(d.code, d.tok[0])).body); ok(!/@sim\.local/.test(pub) && !pub.includes(d.tok[1]) && !pub.includes(B.token), 'a player never receives the other one\'s email or keys');
  const w = JSON.stringify((await look(d.code)).body); ok(!/@sim\.local/.test(w) && !w.includes(d.tok[0]) && !w.includes(d.tok[1]), 'nor does someone who only has the link');
}
if (mode === 'finish') {
  const D = []; const M = N || 500, ids = replayIds(), FF = Array.from({ length: 10 }, (_, i) => addFixture(1 + i, ids[i * 14], i, realNow() + 20 * 60e3)), st = FF.map(f => Object.entries(f.P.R.players).filter(([, p]) => p.start).map(([i]) => 'p' + i));
  for (let i = 0; i < M; i += 25) D.push(...await Promise.all(Array.from({ length: Math.min(25, M - i) }, (_, j) => ready(1 + (i + j) % 10, 20, st[(i + j) % 10].slice(j % 7)))));
  lat.length = 0; let bad = 0; const t = performance.now(), pl = [];
  await Promise.all(D.flatMap(d => [0, 1].map(async s => { const a = performance.now(); const r = await look(d.code, d.tok[s]); pl.push(performance.now() - a); if (r.status !== 200 || r.body.slot !== s) bad++; })));
  console.log(`${2 * M} phones refresh at the same instant: ${(performance.now() - t).toFixed(0)} ms for all on this small computer`); ok(!bad, 'every phone got its own duel');
  // The match is followed minute by minute, with 2 power-ups each, then everybody asks for the result in the same second
  for (let k = 1; k <= Math.max(...FF.map(f => f.P.FINAL)); k++) { shift = 20 * 60e3 + k * 60e3; for (const f of FF) if (k <= f.P.FINAL) { f.k = k; await football({ path: 'fixtures', id: f.apiId }); }
    if (k === 10 || k === 30) for (let i = 0; i < M; i += 50) await Promise.all(D.slice(i, i + 50).flatMap((d, j) => [0, 1].map(s => duel(d.P[s], { action: 'power', code: d.code, token: d.tok[s], type: k === 10 ? 'double' : 'passer', target: st[(i + j) % 10][(i + j) % 25 % 7 + s], from: k + 3, ord: k + 3, lbl: 'x', seen: [] })))); }
  const t2 = performance.now(); let no = 0; lat.length = 0; const err = {};
  await Promise.all(D.flatMap(d => [0, 1].map(async s => { const r = await duel(d.P[s], { action: 'final', code: d.code, token: d.tok[s], tot: [600, 600] }); if (r.status !== 200) { no++; err[r.body.error] = 1; } })));
  console.log(`${2 * M} phones ask for the final result at the same instant: ${(performance.now() - t2).toFixed(0)} ms for all, ${((performance.now() - t2) / M).toFixed(1)} ms per duel`); ok(!no, 'no result refused (' + no + Object.keys(err) + ')');
  let w = 0; for (const d of D) { const v = await R(d.P.flatMap(p => [['GET', 'pl:' + p.id]])); const p = v.map(x => JSON.parse(x)); if (p.some(x => x.games !== 1) || p[0].eloLast + p[1].eloLast !== 0) w++; } ok(!w, 'each result counted exactly once (' + w + ' wrong)');
}
if (mode === 'seek') {
  const M = N || 300, bots = []; for (let i = 0; i < M; i++) bots.push(await account());
  const found = new Map(), since = Date.now(); let err = 0; const hist = [];
  for (let k = 0; k < 40 && found.size < M; k++) {
    const t = performance.now();
    await Promise.all(bots.filter(b => !found.has(b.id)).map(async b => { const r = await duel(b, { action: 'seek', since, ...fxOf(7) }); if (r.status !== 200) err++; else if (r.body.token) found.set(b.id, r.body.state.code); }));
    hist.push(found.size); if (performance.now() - t > 30e3) break; shift += 3000;
  }
  console.log(`players matched after each 3 s: ${hist.join(', ')}`);
  const c = {}; found.forEach(x => c[x] = (c[x] || 0) + 1);
  ok(!err, 'no error (' + err + ')'); ok(Object.values(c).every(x => x === 2), 'everybody is in a duel of exactly 2'); ok(found.size >= M - 1, `${found.size} of ${M} found an opponent`);
}
if (mode === 'feed') {
  let calls = 0, lim = false, over = false; const ko = new Date().toISOString();
  const api = http.createServer(async (q, s) => { calls++; await sleep(150); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(lim ? { errors: { rateLimit: 'Too many requests. You have exceeded the limit of requests per minute of your subscription.' }, response: [] } : { errors: [], response: [{ fixture: { id: 5, date: ko, status: over ? { short: 'FT', elapsed: 90 } : { short: '1H', elapsed: 20 } }, players: [], events: [] }] })); });
  await new Promise(r => api.listen(PORT + 100, '127.0.0.1', r));
  process.env.VERCEL_ENV = 'production'; process.env.API_FOOTBALL_KEY = 'fake'; process.env.API_RELAY_URL = `http://127.0.0.1:${PORT + 100}/`;
  const ask = i => callApi('football', { query: { path: 'fixtures', id: '5' }, headers: { 'x-forwarded-for': '10.9.' + (i >> 8) + '.' + (i & 255) } });
  const M = N || 2000; let r = await Promise.all(Array.from({ length: M }, (_, i) => ask(i)));
  ok(r.every(x => x.status === 200), 'everybody got the match'); ok(calls <= 2, `${M} phones at once cost ${calls} API-Football request(s)`);
  shift += 40e3; lim = true; calls = 0; r = await Promise.all(Array.from({ length: 50 }, (_, i) => ask(i)));
  ok(r.every(x => x.status === 200), `API-Football says "too many requests" for a moment: phones keep the last data (answers ${[...new Set(r.map(x => x.status))]})`);
  lim = false; shift += 40e3; r = [await ask(1)]; ok(r[0].status === 200, `40 s later live data is back (answer ${r[0].status})`);
  const [n1] = await R([['GET', 'fxn:5']]); ok(n1 && JSON.parse(n1).fixture.status.elapsed === 20, 'the server keeps the match clock and events for the duel scores');
  // A match that never gets player stats: its data is still kept 10 minutes after the end, so duels on it can finish
  over = true; shift += 120 * 60e3; await ask(2); const [f1] = await R([['EXISTS', 'fxf:5']]); shift += 11 * 60e3; await ask(3); const [f2] = await R([['EXISTS', 'fxf:5']]); ok(!f1 && f2, 'full time without player stats: kept after 10 minutes, not before');
}
console.log(fails ? `\n${fails} FAILED` : '\nall good'); srv.close(); rd.kill(); process.exit(fails ? 1 : 0);
