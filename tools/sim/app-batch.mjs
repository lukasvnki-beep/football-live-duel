// Creator codes, chat mute and the online counter, against the real api code. Local only: node tools/sim/app-batch.mjs
import crypto from 'node:crypto';
process.env.PROMO_ADMIN_KEY = 'sim-admin';
const { startRedis, startServer, redisPipeline, callApi, addFixture, replayIds } = await import('./server.mjs');
const RP = 6833, rd = await startRedis(RP), srv = await startServer({ port: 8833, redisPort: RP });
let bad = 0; const ok = (name, c, x) => { if (!c) { bad++; console.log('BUG: ' + name, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const player = async (name, age = 0) => {
  const id = crypto.randomBytes(4).toString('hex'), token = crypto.randomBytes(16).toString('hex');
  await redisPipeline(RP, [['SET', 'pl:' + id, JSON.stringify({ name, uname: name, email: name + '@sim.local', at: Date.now() - age * 86400e3 })], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')]]);
  return { id, token, name };
};
const shop = (p, action, x) => callApi('shop', { method: 'POST', body: { action, id: p.id, token: p.token, ...x } });
const admin = (action, x) => callApi('admin', { method: 'POST', body: { key: 'sim-admin', action, ...x } });
const get = async (...c) => (await redisPipeline(RP, [c]))[0];

// ---- Creator codes
ok('wrong key', (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'creators' } })).status === 403);
for (const [code, name, skin] of [['MaxFoot', 'Max Foot', 'crstream'], ['léa-10', 'Léa', 'crvlog'], ['NOSKIN', 'No skin', '']]) ok('create ' + code, (await admin('creator', { fresh: true, code, name, skin })).status === 200);
ok('same code twice', (await admin('creator', { fresh: true, code: 'MAXFOOT', name: 'x' })).status === 400);
ok('unknown skin', (await admin('creator', { fresh: true, code: 'ABC', name: 'x', skin: 'dino' })).status === 400);
ok('reserved start', (await admin('creator', { fresh: true, code: 'COINMAX', name: 'x' })).status === 400);
const a = await player('newbie'), b = await player('oldie', 60);
const c0 = (await shop(a, 'get')).body.coins, before = await shop(b, 'get');
const tap = await Promise.all(Array.from({ length: 6 }, () => shop(a, 'redeem', { code: 'max foot' })));
ok('6 taps at once count once', tap.filter(r => r.status === 200).length === 1, tap.map(r => r.body.error));
const g = tap.find(r => r.status === 200).body;
ok('250 coins', g.redeemed.coins === 250 && Number(await get('GET', 'coins:' + a.id)) === c0 + 250, g.redeemed);
ok('the skin is there', g.own.includes('crstream') && g.redeemed.skin === 'crstream' && !g.redeemed.dup);
let r = await shop(a, 'redeem', { code: 'LEA10' }); ok('another code the same month is refused, with the days left', r.status === 409 && r.body.days === 30 && r.body.creatorNo, r.body);
r = await shop(a, 'redeem', { code: 'MAXFOOT' }); ok('the same code again is refused', r.status === 409 && /already used/.test(r.body.error), r.body);
await redisPipeline(RP, [['DEL', 'ccl:' + a.id]]); // a month later
r = await shop(a, 'redeem', { code: 'MAXFOOT' }); ok('the same code is refused a month later too', r.status === 409, r.body);
r = await shop(a, 'redeem', { code: 'LEA10' }); ok('another code a month later works', r.status === 200 && r.body.own.includes('crvlog'), r.body);
ok('the last code is the current creator', JSON.parse(await get('GET', 'cc:' + a.id)).code === 'LEA10');
r = await shop(b, 'redeem', { code: 'MAXFOOT' }); ok('an older account can use a code too', r.status === 200, r.body);
await admin('creator', { code: 'NOSKIN', name: 'No skin', on: false });
r = await shop(await player('late'), 'redeem', { code: 'NOSKIN' }); ok('a stopped code does not work', r.status === 400, r.body);
r = await shop(b, 'redeem', { code: 'NOTHING' }); ok('unknown code', r.status === 400 && /does not exist/.test(r.body.error), r.body);
const L = (await admin('creators')).body.list, M = L.find(x => x.code === 'MAXFOOT');
ok('counts: 2 players, 1 new account', M.all === 2 && M.fresh === 1 && M.month === 2, M);
r = await shop(b, 'look', { look: { of: 'crmic' } }); ok('a creator skin you do not have cannot be worn', r.body.look.of === 'nofit', r.body.look);
ok('creator skins are never sold', (await shop(b, 'buy', { item: 'crmic' })).status >= 400);

// ---- Chat: warning, then 24 h
const f = addFixture(7100001, replayIds()[3], 1, Date.now() + 25 * 60e3); void f;
const duel = (p, action, x) => callApi('duel', { method: 'POST', body: { action, id: p.id, pid: p.id, token: p.token, ptoken: p.token, ...x } });
const { guardChat } = await import('../../api/_chatguard.js');
const rds = async cmds => redisPipeline(RP, cmds); void duel;
ok('teasing is fine', (await guardChat(rds, a.id, 'tu vas perdre 3-0')).text === 'tu vas perdre 3-0');
ok('first time: warning', (await guardChat(rds, a.id, 'sale noir')).warned);
ok('still writes after the warning', !!(await guardChat(rds, a.id, 'salut')).text);
ok('second time: muted', (await guardChat(rds, a.id, 'nique ta mère')).muted);
ok('muted: nothing goes out', (await guardChat(rds, a.id, 'salut')).muted);
const ttl = Number(await get('TTL', 'cmute:' + a.id)); ok('for 24 hours', ttl > 86000 && ttl <= 86400, ttl);
ok('the other player still writes', !!(await guardChat(rds, b.id, 'salut')).text);

// ---- Online counter
for (let i = 0; i < 300; i++) await callApi('ping', { method: 'POST', body: { e: [['on', 'phone' + String(i % 100).padStart(4, '0')]] } });
const on = (await admin('online')).body; ok('100 phones online, each counted once', on.now >= 97 && on.now <= 103 && on.peak >= on.now, on);
await callApi('ping', { method: 'POST', body: { e: [['open', 'web', 'fr'], ['on', 'zz9999']] } });
ok('launches are still counted', (await admin('overview', { days: 1 })).body.days[0].opens.web === 1);

console.log(bad ? 'BUGS FOUND: ' + bad : 'BUGS FOUND: none'); srv.close(); rd.kill && rd.kill(); process.exit(bad ? 1 : 0);
