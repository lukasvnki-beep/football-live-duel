// The admin page's key numbers and live map against the real api code, with days going by. Local only: node tools/sim/kpi.mjs
import crypto from 'node:crypto';
process.env.PROMO_ADMIN_KEY = 'sim-admin';
const { startRedis, startServer, redisPipeline, callApi } = await import('./server.mjs');
const RP = 6834, rd = await startRedis(RP), srv = await startServer({ port: 8834, redisPort: RP });
const { visit, played, liveNow, weekOf, parisDay } = await import('../../api/_kpi.js');
let bad = 0; const ok = (name, c, x) => { if (!c) { bad++; console.log('BUG: ' + name, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const rds = async cmds => (await redisPipeline(RP, cmds)).map(v => { if (v && v.error) throw new Error(v.error); return v; });
const admin = async (action, x) => (await callApi('admin', { method: 'POST', body: { key: 'sim-admin', action, ...x } })).body;
const get = async (...c) => (await rds([c]))[0];

// ---- Time travel: only Date.now moves
const real = Date.now.bind(Date), D = 86400e3; let shift = 0; Date.now = () => real() + shift;
const goTo = iso => { shift = Date.parse(iso) - real(); };
ok('Friday starts a football week', weekOf('2026-12-25').fri === weekOf('2026-12-31').fri && weekOf('2027-01-01').fri === weekOf('2026-12-25').fri + 7);
ok('weekend = Friday to Monday', weekOf('2026-12-25').we && weekOf('2026-12-28').we && !weekOf('2026-12-29').we && !weekOf('2026-12-24').we);
ok('Paris midnight', parisDay(Date.parse('2026-12-24T23:30:00Z')) === '2026-12-25');

const seen = {}, open = async p => { const prev = seen[p]; seen[p] = Date.now(); await visit(rds, p, prev, !prev); };
const P = Array.from({ length: 40 }, (_, i) => 'pp' + String(i).padStart(6, '0'));
goTo('2027-02-05T19:00:00Z'); // Friday
for (const p of P) { await open(p); await open(p); }                         // 40 sign-ups, opened twice
await Promise.all(P.slice(0, 20).map(p => played(rds, [p, p]))); await played(rds, [P[0]]); // 20 play this weekend, some twice
goTo('2027-02-06T10:00:00Z'); for (const p of P.slice(0, 16)) await open(p); // 16 come back the next day
goTo('2027-02-09T20:00:00Z'); await played(rds, [P[20]]);                    // Tuesday (Champions League): 1 more player in the same football week
goTo('2027-02-13T18:00:00Z'); for (const p of P.slice(0, 10)) await open(p); // Saturday, 8 days after
await played(rds, P.slice(0, 7)); await played(rds, [P[20]]);                // 7 of the 20 play again, and the Tuesday one too
goTo('2027-02-16T20:00:00Z'); await played(rds, [P[10]]);                    // Tuesday: too late to count as "the next weekend"
await redisPipeline(RP, [['SET', 'x', '1']]);
goTo('2027-03-10T12:00:00Z'); for (const p of P.slice(0, 5)) await open(p);  // 33 days after
await open('oldacct1'); await rds([['DEL', 'kj:oldacct1']]); goTo('2027-03-20T12:00:00Z'); seen.oldacct1 = Date.now() - 9 * D; await open('oldacct1'); // an account from before the counters
const K = await admin('kpi', { days: 60 }), c = K.cohorts.find(x => x.day === '2027-02-05'), w = K.weeks.find(x => x.fri === '2027-02-05');
ok('40 sign-ups, 16 back after 1 day, 10 after 7, 5 after 30', c && c.n === 40 && c.r1 === 16 && c.r7 === 10 && c.r30 === 5, c);
ok('21 first duels', c.p === 21, c);
ok('21 played that week, 8 played again the next weekend', w && w.n === 21 && w.back === 8 && w.done, w);
ok('players per day', K.days.find(x => x.day === '2027-02-06').active === 16);
goTo('2027-02-14T12:00:00Z'); const K2 = await admin('kpi', { days: 7 }), w2 = K2.weeks.find(x => x.fri === '2027-02-05');
ok('weekend still on: not judged yet', w2.open && !w2.done && K2.wau[0] === 10 && K2.wau[1] === 40, [w2, K2.wau]);

// ---- Live map: country, duel, leaving
const ping = (cc, e) => callApi('ping', { method: 'POST', headers: { 'x-vercel-ip-country': cc }, body: { e: [e] } });
goTo('2027-03-01T20:00:00Z');
for (let i = 0; i < 30; i++) await ping(i < 20 ? 'FR' : i < 28 ? 'SN' : '<script>', ['on', 'phone' + String(i).padStart(4, '0')]);
shift += 240e3; for (let i = 0; i < 12; i++) await ping('FR', ['on', 'phone' + String(i).padStart(4, '0'), 'd']); // 12 now in a duel
let L = await admin('live'); ok('30 phones, 12 in a duel, 3 lines', L.now === 30 && L.duel === 12 && L.cc.FR.n === 20 && L.cc.SN.n === 8 && L.cc['??'].n === 2, L);
shift += 120e3; L = await admin('live'); ok('the others left', L.now === 12 && Object.keys(L.cc).length === 1, L);
ok('nothing left behind', Number(await get('ZCARD', 'live')) === 12 && Number(await get('TTL', 'live')) <= 900);
await callApi('ping', { method: 'POST', headers: { 'x-vercel-ip-country': 'BE', 'x-forwarded-for': '81.2.69.142' }, body: { e: [['open', 'ios', 'fr'], ['f', 'intro']] } });
ok('openings per country', (await admin('kpi', { days: 7 })).days[0].cc.BE === 1);
const keys = await get('KEYS', '*'); let txt = ''; for (const k of keys) { const t = await get('TYPE', k); txt += k + (t === 'string' ? await get('GET', k) : t === 'hash' ? (await get('HGETALL', k)).join() : t === 'zset' ? (await get('ZRANGE', k, '0', '-1')).join() : ''); }
ok('no IP address anywhere', !txt.includes('81.2.69.142'));
ok('wrong key sees nothing', (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'live' } })).status === 403);
shift = 0;

// ---- Through the real shop: first visit, coins, a pack, account deleted
const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
await rds([['SET', 'pl:' + id, JSON.stringify({ name: 'kpi', uname: 'kpitest', email: 'kpi@sim.local', at: Date.now() })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')]]);
const shop = (action, x) => callApi('shop', { method: 'POST', body: { action, id, token, ...x } });
const s0 = await shop('get'); await shop('get'); await rds([['SET', 'coins:' + id, '5000']]);
const pk = s0.body.boxes[0], op = await shop('open', { pack: pk.id }); ok('pack opened', op.status === 200, op.body);
await shop('cpuxp', { pts: 100, fx: '123' }); await shop('cpuxp', { pts: 100, fx: '123' });
const k = (await admin('kpi', { days: 7 })), t = k.days[0].k;
ok('coins earned (welcome + duel) and spent', t.cin > 0 && t.cout === pk.price, t);
ok('one duel against the computer, one sign-up', t.cpu === 1 && k.cohorts[0].n === 1 && k.cohorts[0].p === 1, [t, k.cohorts]);
await callApi('account', { method: 'POST', body: { action: 'delete', id, token } });
ok('account deleted: its visit dates are gone', (await rds([['EXISTS', 'kj:' + id, 'kf:' + id, 'kp:' + id, 'seen:' + id]]))[0] === 0);
console.log('BUGS FOUND: ' + (bad || 'none')); srv && srv.close && srv.close(); rd.kill(); process.exit(bad ? 1 : 0);
