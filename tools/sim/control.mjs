// Tracking links, match health alerts, emergency switches and message to players, against the real api code with a fake
// API-Football. Local only: node tools/sim/control.mjs
import crypto from 'node:crypto';
import http from 'node:http';
process.env.PROMO_ADMIN_KEY = 'sim-admin';
const { startRedis, startServer, redisPipeline, callApi } = await import('./server.mjs');
const RP = 6836, rd = await startRedis(RP), srv = await startServer({ port: 8836, redisPort: RP });
let bad = 0; const ok = (name, c, x) => { if (!c) { bad++; console.log('BUG: ' + name, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const rds = async cmds => (await redisPipeline(RP, cmds)).map(v => { if (v && v.error) throw new Error(v.error); return v; });
const adminR = (action, x) => callApi('admin', { method: 'POST', body: { key: 'sim-admin', action, ...x } }), admin = async (a, x) => (await adminR(a, x)).body;
const real = Date.now.bind(Date); let shift = 0; Date.now = () => real() + shift;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const ping = (e, ua = UA) => callApi('ping', { method: 'POST', headers: { 'user-agent': ua }, body: { e } });
const signIn = async (email, from) => { const post = body => callApi('account', { method: 'POST', body }); const s = await post({ action: 'sendcode', email }); const code = s.body.dev || s.body.devCode || s.body.code; const r = await post({ action: 'verify', email, code, ...(from && { from }) }); if (!r.body.id) console.log('sign-in', s.body, r.body); return r.body; };

// ---- Links
ok('link made', (await admin('link', { name: 'Créateur Tom !', code: 'tom' })).slug === 'createur-tom');
ok('same name refused', (await adminR('link', { name: 'createur tom' })).status === 400);
ok('empty name refused', (await adminR('link', { name: '!!' })).status === 400);
await ping([['open', 'web', 'fr'], ['s', 'createur-tom'], ['s', 'createur-tom']]); await ping([['s', 'createur-tom']]); await ping([['s', 'invented']]); await ping([['s', 'createur-tom']], 'Googlebot/2.1');
const a = await signIn('tom1@sim.local', 'createur-tom'), a2 = await signIn('tom2@sim.local', 'invented'), a3 = await signIn('tom3@sim.local');
await signIn('tom1@sim.local', 'createur-tom'); // signs in again: not a new account
const L = async () => (await admin('links')).list[0];
let l = await L(); ok('2 clicks, 1 account, no duel yet', l.all.join() === '2,1,0' && l.week.join() === '2,1,0' && l.code === 'TOM', l);
const ex = await callApi('account', { method: 'POST', body: { action: 'export', id: a.id, token: a.token } }); ok('in "Download my data"', JSON.stringify(ex.body).includes('"cameFromLink":"createur-tom"'), ex.body);
const { played } = await import('../../api/_kpi.js');
await played(rds, [a.id, a2.id, a3.id]); await played(rds, [a.id]); l = await L(); ok('first duel counted once', l.all.join() === '2,1,1', l);
ok('link forgotten after the first duel, junk never kept', !(await rds([['KEYS', 'lsrc:*']]))[0].length && !(await rds([['EXISTS', 'lkn:invented']]))[0]);
const a4 = await signIn('tom4@sim.local', 'createur-tom'); await callApi('account', { method: 'POST', body: { action: 'delete', id: a4.id, token: a4.token } }); ok('account deleted: link gone', !(await rds([['KEYS', 'lsrc:*']]))[0].length);
await admin('link', { slug: 'createur-tom', del: true }); ok('link deleted', !(await admin('links')).list.length);

// ---- Gifts from the admin page
{ const sh = who => callApi('shop', { method: 'POST', body: { action: 'get', id: who.id, token: who.token } }), rid = () => crypto.randomBytes(12).toString('hex'), give = (cur, n, x) => adminR('gift', { pid: a3.id, cur, n, rid: rid(), ...x });
  const s0 = (await sh(a3)).body, r1 = rid(); ok('no gift at first', s0.gift === null, s0.gift);
  let r = await give('coins', 500, { rid: r1 }); ok('500 coins given', r.body.bal === s0.coins + 500, r); r = await give('coins', 500, { rid: r1 }); ok('same tap sent twice: given once', r.body.bal === s0.coins + 500 && r.body.again, r);
  await give('gems', 100); await give('gems', -30);
  let s = (await sh(a3)).body; ok('player told once, added up', s.gift && s.gift.coins === 500 && s.gift.gems === 70 && s.coins === s0.coins + 500 && s.log[0].why === 'gift' && s.gemLog[0].why === 'giftback', { g: s.gift, l: s.log, m: s.gemLog }); s = (await sh(a3)).body; ok('not told again', s.gift === null, s.gift);
  r = await give('gems', -5000); ok('never under zero', r.body.bal === 0 && r.body.n === -(s0.gems + 70), r); ok('nothing left to take', (await give('gems', -1)).status === 400); ok('taking back says nothing to the player', (await sh(a3)).body.gift === null);
  for (const [w, c, n, x] of [['too many coins', 'coins', 100001], ['too many gems', 'gems', 5001], ['half a coin', 'coins', 1.5], ['zero', 'coins', 0], ['text', 'coins', 'abc'], ['other key', 'xp', 5], ['nobody', 'coins', 5, { pid: 'zzzzzzzz' }], ['no tap number', 'coins', 5, { rid: '' }]]) ok('refused: ' + w, (await give(c, n, x)).status === 400);
  await rds([['SET', 'pl:guest001', JSON.stringify({ name: 'Guest' })]]); ok('refused: guest', (await give('coins', 5, { pid: 'guest001' })).status === 400);
  ok('wrong key: no gift', (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'gift', pid: a3.id, cur: 'coins', n: 5, rid: rid() } })).status === 403);
  const all = await Promise.all(Array.from({ length: 20 }, () => give('coins', -100))), end = (await sh(a3)).body.coins; ok('20 at once: still not under zero', end >= 0 && end === Math.max(0, s0.coins + 500 - 2000), { end, all: all.map(x => x.status) });
  const h = await admin('gifts'); ok('history', h.list.some(x => x.pid === a3.id && x.c === 'coins' && x.n === 500 && x.name) && !JSON.stringify(h).includes('@'), h.list.slice(0, 3));
  // Premium pass by hand
  { const prem = (op, n, pid = a3.id) => adminR('prem', { op, n, pid }), pass = async w => (await callApi('shop', { method: 'POST', body: { action: 'pass', id: w.id, token: w.token } })).body.pass, mon = i => { const d = new Date(Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }), [y, m] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7); };
    await sh(a3); let q = await prem('get'); ok('not premium at first', q.body.months.length === 3 && !q.body.months.some(x => x.on) && !(await pass(a3)).premium, q);
    q = await prem('give', 2); ok('given for 2 months', q.body.moved === 2 && q.body.until === mon(1) && (await pass(a3)).premium, q); q = await prem('give', 2); ok('given again: nothing more', q.status === 200 && q.body.moved === 0 && q.body.until === mon(1), q);
    const back = shift; shift += Date.parse(mon(1) + '-15T12:00:00Z') - Date.now(); ok('still premium next month', (await pass(a3)).premium); shift += 31 * 86400e3; ok('over the month after', !(await pass(a3)).premium); shift = back;
    let t = (await sh(a3)).body.gift; ok('player told once', t && t.prem === mon(1) && !t.coins && (await sh(a3)).body.gift === null, t);
    ok('in the history', (await admin('gifts')).list.filter(x => x.c === 'prem').length === 1);
    q = await prem('take'); ok('taken back', q.body.moved === -2 && !q.body.until && !(await pass(a3)).premium && (await sh(a3)).body.gift === null, q);
    await prem('give', 1); await prem('take'); ok('taken back before being seen: nothing said', (await sh(a3)).body.gift === null);
    await rds([['SET', 'gems:' + a3.id, '300']]); const bought = await callApi('shop', { method: 'POST', body: { action: 'passgems', id: a3.id, token: a3.token } }); q = await prem('take'); ok('a pass paid with gems is never taken back', bought.status === 200 && q.body.moved === 0 && q.body.months[0].on && !q.body.months[0].given && (await pass(a3)).premium, q);
    q = await prem('give', 3); ok('added after the paid month', q.body.moved === 2 && q.body.until === mon(2), q);
    for (const [w, r] of [['guest', prem('give', 1, 'guest001')], ['nobody', prem('give', 1, 'zzzzzzzz')], ['4 months', prem('give', 4)], ['0 month', prem('give', 0)], ['other word', prem('all', 1)]]) ok('refused: ' + w, (await r).status === 400);
    ok('wrong key: no premium', (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'prem', op: 'give', n: 1, pid: a3.id } })).status === 403); }
  await give('coins', 5); await callApi('account', { method: 'POST', body: { action: 'delete', id: a3.id, token: a3.token } }); ok('account deleted: no season left', !(await rds([['KEYS', 'sp:' + a3.id + ':*']]))[0].length); ok('account deleted: waiting gift gone, no name in the history', !(await rds([['EXISTS', 'gft:' + a3.id]]))[0] && (await admin('gifts')).list[0].name === ''); }

// ---- Switches
const shop = (action, x) => callApi('shop', { method: 'POST', body: { action, id: a.id, token: a.token, ...x } });
const get = async () => (await callApi('ping', {})).body;
ok('all on at first', (await get()).off.length === 0);
ok('unknown switch refused', (await adminR('switch', { k: 'nope', off: true })).status === 400);
for (const k of ['packs', 'shop', 'keep', 'seek', 'duels']) await admin('switch', { k, off: true });
shift += 11e3; ok('phones are told', (await get()).off.length === 5, await get());
for (const [x, k] of [['open', 'packs'], ['freepk', 'packs'], ['buy', 'shop'], ['iapok', 'shop'], ['jstart', 'keep']]) { const r = await shop(x, { pack: 'bronze', item: 'x' }); ok(x + ' refused', r.status === 503 && r.body.paused === k, r); }
ok('shop still opens', (await shop('get')).status === 200); { const r = await shop('iap', { product: 'fld.gems.100' }); ok('a paid purchase is never blocked by a switch', !r.body.paused, r); }
const fx = { apiId: 777, home: 'a', away: 'b', kickoff: new Date(Date.now() + 1200e3).toISOString(), status: 'NS', homeTeam: 1, awayTeam: 2, comp: 'X' }, teams = { a: { name: 'A', short: 'A' }, b: { name: 'B', short: 'B' } };
const duel = (body, who = a) => callApi('duel', { method: 'POST', body: { pid: who.id, ptok: who.token, fx, teams, name: 'x', ...body } });
ok('no new duel, no search', (await duel({ action: 'create' })).body.paused === 'duels' && (await duel({ action: 'seek' })).body.paused === 'seek');
for (const k of ['packs', 'shop', 'keep', 'seek', 'duels']) await admin('switch', { k, off: false });
shift += 11e3; const d = await duel({ action: 'create' }); ok('back on: duel made', d.status === 200 && d.body.token, d);
const code = d.body.state.code, say = x => duel({ action: 'say', code, token: d.body.token, text: 'salut', ...x });
await duel({ action: 'join', code }, a2);
ok('chat works', (await say()).status === 200);
await admin('switch', { k: 'chat', off: true }); shift += 11e3; ok('chat off, emotes on', (await say()).body.paused === 'chat' && !(await say({ em: 'gg' })).body.paused);
await admin('switch', { k: 'chat', off: false }); await admin('switch', { k: 'emotes', off: true }); shift += 11e3; ok('emotes off, chat on', (await say({ em: 'gg' })).body.paused === 'emotes' && (await say()).status === 200);
await admin('switch', { k: 'emotes', off: false });

// ---- Optional videos: off until switched on
{ const coins = async () => (await shop('get')).body.coins; ok('videos off at first', (await get()).on.length === 0 && (await get()).off.length === 0, await get());
  const c0 = await coins(); for (const x of ['jad', 'adshop']) { const r = await shop(x); ok(x + ' refused while off', r.status === 503 && r.body.paused === 'ads', r); }
  { const r = await duel({ action: 'adx2', code, token: d.body.token }); ok('duel x2 refused while off', r.status === 503 && r.body.paused === 'ads', r); } ok('no coins while off', await coins() === c0);
  await admin('switch', { k: 'ads', off: false }); shift += 11e3; ok('phones are told: on', (await get()).on.join() === 'ads' && (await get()).off.length === 0, await get());
  { const r = await duel({ action: 'adx2', code, token: d.body.token }); ok('duel not finished: nothing to double', r.status === 409, r); }
  const r = await Promise.all(Array.from({ length: 8 }, () => shop('adshop'))), won = r.filter(x => x.status === 200); ok('8 at once: 3 paid', won.length === 3 && r.filter(x => x.status === 409).length === 5 && await coins() === c0 + 60, r.map(x => x.status));
  ok('none left today, said in the shop', (await shop('get')).body.ad.left === 0); shift += 864e5; ok('3 again tomorrow', (await shop('get')).body.ad.left === 3);
  await rds([['SET', 'jad:' + a.id, JSON.stringify({ n: 12 })]]); { const j = await shop('jad'); ok('keep-ups doubled once', j.body.n === 12 && (await shop('jad')).status === 409, j); }
  await admin('switch', { k: 'ads', off: true }); shift += 11e3; ok('off again', (await get()).on.length === 0 && (await shop('adshop')).status === 503); }

// ---- Shirt colours of a match (tab Maillots)
{ const ko = Date.now(), W = ['#ffffff', '#c8102e'];
  ok('bad match refused', (await adminR('kit', { id: 'x', k: [W, null] })).status === 400 && (await adminR('kit', { id: '5' })).status === 400);
  await admin('kit', { id: '55', ko, k: [null, W] }); await admin('kit', { id: '56', ko: ko + 5 * 864e5, k: [['red;}', '#111111'], ['#FFE000']] }); shift += 11e3;
  let g = (await get()).kits; ok('phones get the colours, junk dropped', JSON.stringify(g) === JSON.stringify({ 55: [null, W], 56: [null, ['#ffe000', null]] }), g);
  await admin('kit', { id: '55', ko, k: [null, null] }); shift += 11e3; g = (await get()).kits; ok('back to automatic', !g[55] && g[56], g);
  await admin('kit', { id: '57', ko, k: [W, null] }); shift += 4 * 864e5; await admin('kit', { id: '58', ko: Date.now(), k: [W, null] }); shift += 11e3; g = (await get()).kits; ok('forgotten 3 days after the match', !g[57] && g[56] && g[58], g);
  await admin('kit', { id: '56', k: [null, null] }); await admin('kit', { id: '58', k: [null, null] });
  await import('../../kits.js'); const K = globalThis.FLDKits, m = (h, a, s, kh, ka) => K.match({ name: h, kit: K.fromLineup(kh) }, { name: a, kit: K.fromLineup(ka) }, s).map(x => x[0]), col = (p, n) => ({ player: { primary: p, number: n } });
  ok('Hull are orange, not a random colour', m('Hull City', 'Liverpool')[0] === K.club('Hull City').home[0]);
  ok('chosen by hand wins', m('Hull City', 'Liverpool', [null, W], col('123456', 'ffffff'), col('654321', 'ffffff')).join() === '#123456,#ffffff');
  ok('colours of the lineups used', m('Lorient', 'Lille', null, col('f4521d', 'ffffff'), col('f1ead7', '5a3542')).join() === '#f4521d,#f1ead7');
  ok('"no colour" placeholder ignored', K.fromLineup(col('000000', '222226')) === null);
  ok('unknown clubs: grey and white', m('Zzz', 'Yyy').join() === '#5b6b7d,#f4f7fb');
  const bad = [], all = K.names(); for (const h of all) for (const a of all) if (h !== a) { const [x, y] = K.match({ name: h }, { name: a }); if (K.alike(x[0], y[0]) || K.dist(...x) < 190 || K.dist(...y) < 190) bad.push(h + ' - ' + a); }
  ok('no two teams alike, every number readable', !bad.length, [bad.length, bad.slice(0, 8)]);
  const { colorsIn } = await import('../../api/_sm.js'), sm = md => colorsIn({ participants: [{ id: 111111, meta: { location: 'home' } }, { id: 222222, meta: { location: 'away' } }], metadata: md });
  ok('Sportmonks colours read only when clear', JSON.stringify(sm([{ type: { code: 'colors' }, value: { home: '#F5A12D', away: '#ffffff' } }])) === '[["#f5a12d",null],["#ffffff",null]]' && sm([{ type: { code: 'colors' }, value: [{ participant_id: 111111 }, { participant_id: 222222 }] }]) === null && sm([]) === null); }

// ---- Message
ok('empty message refused', (await adminR('message', { t: { fr: '  ' } })).status === 400);
await admin('message', { t: { fr: '  Match <b>décalé</b>  ', en: 'Match moved', xx: 'no' }, hours: 6, live: true }); shift += 11e3;
let m = (await get()).msg; ok('message on phones, cleaned', m && m.t.fr === 'Match b décalé /b' && m.t.en && !m.t.xx && m.live === 1, m);
shift += 6 * 3600e3; ok('gone after 6 hours', (await get()).msg === null);
await admin('message', { t: { en: 'Hi' }, hours: 0 }); shift += 11e3; ok('stays without a limit', (await get()).msg.t.en === 'Hi'); await admin('message', { stop: true }); shift += 11e3; ok('taken down', (await get()).msg === null);

// ---- Health: the real api/football.js with a fake API-Football behind it
let el = 20, st = '2H', pass = 100, mode = 'ok', left = 5000, lineOk = true;
const api = http.createServer((q, r) => {
  if (q.url.startsWith('/live/')) { r.writeHead(lineOk ? 200 : 502); return r.end(JSON.stringify({ ok: true, n: 3 })); }
  if (mode === 'down') { r.writeHead(502); return r.end('<html>'); }
  r.setHeader('x-ratelimit-requests-remaining', String(left));
  if (mode === 'account') return r.end(JSON.stringify({ errors: { access: 'Your account is suspended, check on https://dashboard.api-football.com.' }, response: [] }));
  const T = n => ({ team: { id: n }, players: [{ player: { id: n * 10, name: 'P' }, statistics: [{ games: { position: 'M' }, passes: { total: pass, accuracy: pass }, shots: {}, goals: {}, tackles: {}, duels: {}, dribbles: {}, fouls: {}, cards: {}, penalty: {} }] }] });
  r.end(JSON.stringify({ errors: [], response: [{ fixture: { id: 555, date: new Date(Date.now() - 3600e3).toISOString(), status: { short: st, elapsed: el, extra: null } }, league: {}, teams: { home: { name: 'Redhill', id: 1 }, away: { name: 'Bluewater', id: 2 } }, goals: { home: 0, away: 0 }, events: [], lineups: [], players: [T(1), T(2)] }] }));
}); await new Promise(z => api.listen(8837, '127.0.0.1', z));
process.env.VERCEL_ENV = 'production'; process.env.API_FOOTBALL_KEY = 'sim-key-0123456789'; process.env.API_RELAY_URL = 'http://127.0.0.1:8837';
const log = async () => (await rds([['LRANGE', 'hl:log', '0', '-1']]))[0].map(JSON.parse), titles = async () => (await log()).map(x => x.title);
const look = () => callApi('football', { query: { path: 'fixtures', id: '555' } });
const watch = async (min, f) => { for (let i = 0; i < min * 2; i++) { shift += 30e3; if (f) f(i); await look(); } };
const clean = async () => { const [k] = await rds([['KEYS', 'hl:*']]); if (k.length) await rds([['DEL', ...k]]); };
await watch(20, i => { if (i % 2) el++; if (i % 8 === 0) pass += 5; }); ok('normal match: no alert', !(await log()).length, await log());
await watch(7, i => { if (i % 2) el++; }); ok('10 min without stats: still quiet', !(await log()).length, await log());
await watch(5, i => { if (i % 2) el++; }); let t = await titles(); ok('stats stuck: 1 alert', t.length === 1 && /^Stats bloquées : Redhill/.test(t[0]), t);
let h = await admin('health'); ok('admin page shows it', h.matches.length === 1 && h.matches[0].bad === 'stats' && h.line && h.line.ok && h.line.n === 3, h);
await watch(5, i => { if (i % 2) el++; pass++; }); t = await titles(); ok('back: 1 message', t.length === 2 && /revenues/.test(t[0]), t);
await clean(); el = 60; await watch(2, () => pass++); await watch(9, () => {}); t = await titles(); ok('clock stopped: 1 alert', t.length === 1 && /^Match bloqué/.test(t[0]), t);
await clean(); el = 90; await watch(2, () => pass++); await watch(10, () => {}); ok('long added time: quiet', !(await log()).length, await log());
await clean(); el = 45; await watch(2, () => pass++); st = 'HT'; await watch(16, () => {}); st = '2H'; el = 46; await watch(3, i => { if (i % 2) el++; }); ok('half-time: quiet', !(await log()).length, await log());
await clean(); el = 60; await watch(2, () => pass++); shift += 40 * 60e3; await watch(2, () => {}); ok('nobody watched for 40 min: quiet', !(await log()).length, await log());
await clean(); await watch(1, () => pass++); mode = 'down'; await watch(2); ok('2 min without an answer: quiet', !(await log()).length, await log());
await watch(4); t = await titles(); ok('no answer: 1 alert', t.length === 1 && /^Plus de stats : Redhill/.test(t[0]), t);
mode = 'ok'; await watch(2, () => pass++); t = await titles(); ok('answers again', t.length === 2 && /répond de nouveau/.test(t[0]), t);
await clean(); mode = 'account'; await watch(1); t = await titles(); ok('account refused: told at once', t.length === 1 && /refuse notre compte/.test(t[0]), t);
mode = 'ok'; await watch(12, () => { pass++; }); t = await titles(); ok('account back', t.length === 2, t);
await clean(); left = 300; await watch(3, () => pass++); t = await titles(); ok('few requests left: 1 alert', t.length === 1 && /requêtes/.test(t[0]), t); left = 5000;
// chat line down, then errors in the duel server
await clean(); shift += 60e3; shift += 300e3 - Date.now() % 300e3 - 90e3; /* errors on both sides of a 5-minute mark */ lineOk = false; for (let i = 0; i < 4; i++) { shift += 40e3; ok('message still saved', (await say()).status === 200); } t = await titles(); ok('instant line down: 1 alert', t.length === 1 && /instantané/.test(t[0]), t);
ok('admin sees the line down', (await admin('health')).line.ok === false); lineOk = true;
await clean(); await rds([['SET', 'duel:' + code + ':chat', 'broken']]); for (let i = 0; i < 4; i++) { shift += 12e3; await say(); } t = await titles(); ok('chat errors: 1 alert', t.length === 1, t);
await callApi('duel', { method: 'POST', body: '{bad json' }); ok('a broken request is not our problem', (await titles()).length === 1);
ok('wrong key: nothing', (await callApi('admin', { method: 'POST', body: { key: 'x', action: 'switch', k: 'chat', off: true } })).status === 403);
// the database itself is down: phones still get an answer, everything counts as on
rd.kill(); await new Promise(z => setTimeout(z, 300)); shift += 11e3; const g = await callApi('ping', {}); ok('database down: phones get an answer', g.status === 200 && g.body.v && g.body.off.length === 0 && g.body.on.length === 0, g);
console.log('BUGS FOUND: ' + (bad || 'none')); process.exit(bad ? 1 : 0);
