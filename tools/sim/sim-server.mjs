// Fast simulator: thousands of online 1v1 duels between bots, straight against the real api/*.js code
// (local Redis, real matches replayed), with a fake clock (1 match minute = 60 s of server time, instant).
// Bots behave like phones, plus the bad luck of real life: double taps, two phones of the same account at once,
// refreshes without the duel key, a stranger trying to take a seat, both phones sending the same thing.
// After every duel it checks rules that must always hold, and prints every broken one.
//
// Usage: node tools/sim/sim-server.mjs [duels=2000] [parallel=40] [seed=1]
import crypto from 'node:crypto';
import { startRedis, startServer, callApi, addFixture, replayIds, redisPipeline, football, FX } from './server.mjs';
import { rng } from './replay.mjs';

const N = Number(process.argv[2]) || 2000, PAR = Number(process.argv[3]) || 40, SEED = Number(process.argv[4]) || 1;
const REDIS = 6391, PORT = 8791;
const rd = await startRedis(REDIS);
const srv = await startServer({ port: PORT, redisPort: REDIS });
const R = cmds => redisPipeline(REDIS, cmds);
const rand = rng(SEED);
const pick = a => a[Math.floor(rand() * a.length)];
const chance = p => rand() < p;

// ---------- fake clock ----------
// Each duel has its own clock (so 40 duels at once don't push each other's time)
import { AsyncLocalStorage } from 'node:async_hooks';
const realNow = Date.now, als = new AsyncLocalStorage(), base = { T: realNow() };
const clk = () => als.getStore() || base;
Date.now = () => clk().T;

// ---------- results ----------
const bugs = new Map(); // kind -> {n, ex}
function bug(kind, detail) { const b = bugs.get(kind) || { n: 0, ex: [] }; b.n++; if (b.ex.length < 3) b.ex.push(detail); bugs.set(kind, b); }
const stats = { duels: 0, finished: 0, calls: 0, errors5xx: 0, mm: 0, mmPaired: 0 };

// ---------- accounts ----------
let acctN = 0;
async function account(opts = {}) {
  const id = crypto.randomBytes(4).toString('hex').replace(/[^a-z0-9]/g, 'a').slice(0, 8).padEnd(8, 'x');
  const token = crypto.randomBytes(16).toString('hex'), n = ++acctN;
  const p = { id, name: 'Bot' + n, email: opts.email || `bot${n}@sim.local`, uname: 'bot' + n, premium: !opts.free, elo: 1000 + Math.round((rand() - 0.5) * 600), created: Date.now() };
  await R([['SET', 'pl:' + id, JSON.stringify(p)], ['SADD', 'tk:' + id, crypto.createHash('sha256').update(token).digest('hex')]]);
  return { id, token, name: p.name, email: p.email };
}
const auth = a => ({ 'x-fld-auth': a.id + ':' + a.token });
async function duel(a, body, ip) { stats.calls++; const r = await callApi('duel', { method: 'POST', body: { ...body, pid: a && a.id, ptok: a && a.token }, headers: { ...(a ? auth(a) : {}), 'x-forwarded-for': ip || '10.1.' + (acctN % 250) + '.' + (Math.floor(rand() * 250)) } }); if (r.status >= 500) { stats.errors5xx++; bug('server error 5xx on ' + body.action, JSON.stringify(r.body).slice(0, 300)); } return r; }
async function look(a, code, token) { stats.calls++; const r = await callApi('duel', { method: 'GET', query: { code, ...(token ? { token } : {}) }, headers: a ? auth(a) : {} }); if (r.status >= 500) { stats.errors5xx++; bug('server error 5xx on GET', JSON.stringify(r.body).slice(0, 300)); } return r; }

let fxN = 0;
function newFixture() {
  const ids = replayIds(), apiId = 5000000 + (++fxN);
  return addFixture(apiId, pick(ids), Math.floor(rand() * 1e6), Date.now() + 20 * 60e3);
}
function fxBody(f) {
  const R0 = f.P.R; const st = f.P.frames[f.k];
  return { fx: { apiId: f.apiId, home: 't' + R0.home.id, away: 't' + R0.away.id, comp: R0.comp, leagueId: R0.leagueId, kickoff: f.kickoff, status: st.status, elapsed: st.el, homeTeam: R0.home, awayTeam: R0.away },
    teams: { ['t' + R0.home.id]: { name: R0.home.name, short: R0.home.name.slice(0, 3).toUpperCase(), color: '#fff' }, ['t' + R0.away.id]: { name: R0.away.name, short: R0.away.name.slice(0, 3).toUpperCase(), color: '#000' } } };
}
const starters = f => Object.entries(f.P.R.players).filter(([, p]) => p.start).map(([id, p]) => ({ id: 'p' + id, team: 't' + (p.team === 'h' ? f.P.R.home.id : f.P.R.away.id), name: p.name, pos: p.pos, num: String(p.num ?? '') }));

// Elo/coins/games before, to check what the full-time result changed
async function snap(a) { const [p, c] = await R([['GET', 'pl:' + a.id], ['GET', 'coins:' + a.id]]); const x = JSON.parse(p); return { elo: x.elo || 1000, games: x.games || 0, w: x.w || 0, l: x.l || 0, d: x.d || 0, coins: Number(c) || 0 }; }

// ---------- one duel ----------
async function oneDuel(n) {
  stats.duels++;
  const f = newFixture();
  const A = await account(), B = await account(), C = await account();
  // A second profile of A with the same email (e.g. an old phone profile before the accounts were merged)
  const A2 = chance(0.15) ? await account({ email: A.email }) : null;
  const tag = `duel#${n} ${f.P.R.home.name}-${f.P.R.away.name}`;
  // With a friend from 2 days before kickoff, with a stranger once the lineups are out: too early must be refused
  if (chance(0.05)) { const fb = fxBody(f); fb.fx.kickoff = new Date(Date.now() + 50 * 3600e3).toISOString(); if ((await duel(A, { action: 'create', ...fb })).status === 200) bug('duel created 50 h before kickoff', tag);
    fb.fx.kickoff = new Date(Date.now() + 4 * 3600e3).toISOString(); if ((await duel(A, { action: 'seek', since: Date.now(), ...fb })).status === 200) bug('looking for a stranger 4 h before kickoff', tag); }
  const cr = await duel(A, { action: 'create', name: A.name, ...fxBody(f) });
  if (cr.status !== 200) { bug('create failed', cr.status + ' ' + JSON.stringify(cr.body)); return; }
  const code = cr.body.state.code; const tok = { A: cr.body.token };
  // Join: B taps "Accept" twice at once, while a stranger C opens the same link
  const joins = await Promise.all([duel(B, { action: 'join', code, name: B.name, draft: true }), chance(0.5) ? duel(B, { action: 'join', code, name: B.name, draft: true }) : null, chance(0.4) ? duel(C, { action: 'join', code, name: C.name, draft: true }) : null]);
  const bOk = joins.slice(0, 2).filter(r => r && r.status === 200);
  if (!bOk.length && joins[2] && joins[2].status === 200) { stats.strangerFirst = (stats.strangerFirst || 0) + 1; return; } // the stranger was faster: fair
  if (!bOk.length) { bug('friend could not join (double tap + stranger)', tag + ' ' + joins.filter(Boolean).map(r => r.status + ':' + r.body.error).join(' | ')); return; }
  tok.B = bOk[0].body.token; const sB = bOk[0].body.state.slot;
  if (bOk.some(r => r.body.state.slot !== sB)) bug('double tap on Accept gave two different seats', tag);
  if (joins[2] && joins[2].status === 200) { const sc = joins[2].body.state.slot; if (sc === sB || sc === 0) bug('a stranger took a seat that was already taken', tag); else bug('stranger got in a full duel?', tag); }
  const who = { 0: { a: A, t: () => tok.A }, [sB]: { a: B, t: () => tok.B } };
  if (sB !== 1) bug('friend not in seat 1', tag + ' slot ' + sB);
  // One duel per match per player (Dec 21): a second one on the same match is refused and names the first one
  if (chance(0.3)) { const [a, r] = chance(0.5) ? [A, await duel(A, { action: 'create', name: A.name, ...fxBody(f) })] : [B, await duel(B, { action: chance(0.5) ? 'create' : 'seek', name: B.name, since: Date.now(), ...fxBody(f) })];
    if (r.status !== 409 || r.body.dup !== code) bug('second duel on the same match not refused', tag + ` ${a.name} ${r.status} ${r.body.dup || ''} ${r.body.error || ''}`); }
  // Cancelled before it starts: gone for both, and both can play this match again
  if (chance(0.05)) {
    const r = await duel(B, { action: 'cancel', code, token: tok.B }); if (r.status !== 200) bug('cancel before the start refused', tag + ' ' + r.body.error);
    if ((await look(A, code, tok.A)).status !== 404) bug('cancelled duel still there', tag);
    const again = await duel(A, { action: 'create', name: A.name, ...fxBody(f) }); if (again.status !== 200) bug('no new duel after a cancel', tag + ' ' + again.body.error);
    stats.cancelled = (stats.cancelled || 0) + 1; return;
  }
  // Draft (coin flip first)
  let st = (await look(A, code, tok.A)).body;
  if (!st.draft) { bug('no coin flip after join', tag); return; }
  const pool = starters(f).sort(() => rand() - 0.5);
  for (let i = 0; i < 4; i++) {
    const turn = i % 2 === 0 ? st.draft.first : 1 - st.draft.first, other = 1 - turn;
    // The other player taps out of turn sometimes
    if (chance(0.1)) { const r = await duel(who[other].a, { action: 'pick', code, token: who[other].t(), id: pool[10].id, pl: pool[10] }); if (r.status === 200) bug('pick accepted out of turn', tag); }
    const taken = new Set(st.draft.picks.map(x => x.id));
    // Sometimes try a player already taken (two phones looking at an old list)
    if (i > 0 && chance(0.1)) { const t0 = st.draft.picks[0]; const r = await duel(who[turn].a, { action: 'pick', code, token: who[turn].t(), id: t0.id, pl: t0.pl }); if (r.status === 200) bug('same footballer picked twice', tag); }
    const p = pool.find(x => !taken.has(x.id));
    const reqs = [duel(who[turn].a, { action: 'pick', code, token: who[turn].t(), id: p.id, pl: p })];
    if (chance(0.3)) reqs.push(duel(who[turn].a, { action: 'pick', code, token: who[turn].t(), id: p.id, pl: p })); // double tap
    if (chance(0.15)) { const q = pool.find(x => !taken.has(x.id) && x.id !== p.id); reqs.push(duel(who[turn].a, { action: 'pick', code, token: who[turn].t(), id: q.id, pl: q })); } // two different taps at once
    const rs = await Promise.all(reqs);
    if (!rs.some(r => r.status === 200)) { bug('draft pick failed', tag + ' ' + rs.map(r => r.body.error).join('|')); return; }
    st = (await look(A, code, tok.A)).body;
    if (st.draft.picks.length !== i + 1 && !(st.both && i === 3)) bug('draft got more or fewer picks than taps', tag + ` after pick ${i + 1}: ${st.draft.picks.length} picks`);
    if (st.draft.picks.length > i + 1) i = st.draft.picks.length - 1;
  }
  st = (await look(A, code, tok.A)).body;
  if (!st.both) { bug('draft done but duel not ready', tag); return; }
  const picks = st.players.map(p => p.picks);
  if (new Set(picks.flat()).size !== 4 || picks.some(p => p.length !== 2)) bug('draft result wrong (not 2 different players each)', tag + JSON.stringify(picks));

  // Start: both phones open the live match at the same time with different starting stats -> one is kept
  await Promise.all([duel(A, { action: 'start', code, token: tok.A, start: { el: 0, keys: [], base: {} } }), duel(B, { action: 'start', code, token: tok.B, start: { el: 1, keys: ['x'], base: {} } })]);
  st = (await look(B, code, tok.B)).body;
  if (!st.start) bug('no start saved', tag);

  const powersUsed = { 0: new Set(), 1: new Set() }; let swapsMade = { 0: 0, 1: 0 };
  const PW = ['double', 'freeze', 'passer', 'wall'];
  const before = { A: await snap(A), B: await snap(B) };
  let penDone = false;
  // Players chosen, before kickoff: either one can still cancel (Dec 26). Nothing is lost and the other one is told
  if (chance(0.08)) {
    const [w, o, ot] = chance(0.5) ? [A, B, tok.B] : [B, A, tok.A], rs = await Promise.all([duel(w, { action: 'cancel', code, token: w === A ? tok.A : tok.B }), chance(0.4) ? duel(o, { action: 'cancel', code, token: ot }) : null]);
    if (!rs.some(r => r && r.status === 200)) bug('cancel before kickoff refused', tag + ' ' + rs[0].body.error);
    const v = await look(o, code, ot); if (v.status !== 404 || !v.body.gone) bug('cancelled duel: the other phone is not told', tag + ' ' + JSON.stringify(v.body));
    const af = { A: await snap(A), B: await snap(B) }; if (JSON.stringify(af) !== JSON.stringify(before)) bug('a cancelled duel changed something', tag);
    for (const p of [A, B]) { const r = await duel(p, { action: 'create', name: p.name, ...fxBody(f) }); if (r.status !== 200) bug('no new duel after a cancel', tag + ' ' + r.body.error); }
    stats.cancelledReady = (stats.cancelledReady || 0) + 1; return;
  }
  clk().T += 20 * 60e3; // kickoff
  if ((await duel(A, { action: 'cancel', code, token: tok.A })).status === 200) bug('a started duel could be cancelled', tag);
  const ffAt = chance(0.15) ? 2 + Math.floor(rand() * 85) : 0; // someone gives up at this minute
  for (let k = 1; k <= f.P.FINAL; k++) {
    f.k = k; clk().T += 60e3;
    const fr = f.P.frames[k], el = fr.el || 0;
    await football({ path: 'fixtures', id: f.apiId }); // a phone looks at the match: the server knows the minute
    if (ffAt && k === ffAt) {
      const s = chance(0.5) ? 0 : sB, o = s === 0 ? sB : 0, send = () => duel(who[s].a, { action: 'forfeit', code, token: who[s].t(), tot: [40, 30], min: el });
      const rs = await Promise.all([send(), chance(0.4) ? send() : null, chance(0.2) ? duel(who[o].a, { action: 'forfeit', code, token: who[o].t(), tot: [40, 30], min: el }) : null]);
      if (el >= 80) { if (rs.some(r => r && r.status === 200)) bug('gave up in the last 10 minutes', tag + ' at ' + el); }
      else {
        const ok = rs.filter(r => r && r.status === 200); if (ok.length !== 1) bug('giving up counted ' + ok.length + ' times', tag + ' ' + rs.map(r => r && (r.body.error || 'ok')).join('|'));
        const v = (await look(who[o].a, code, who[o].t())).body, ff = v.ff; if (!ff) { bug('given up but the other phone does not see it', tag); return; }
        const L = ff.s, W = 1 - L, own = ff.tot[W] - 50; // worked out by the server (compare.mjs checks the number itself)
        if (ff.tot[L] !== 0 || own < 0) bug('wrong score after giving up', tag + JSON.stringify(ff));
        for (const b of [{ action: 'power', type: 'double', target: picks[W][0], from: el + 3, ord: el + 3, lbl: 'x', seen: [] }, { action: 'pen', goals: 3 }, { action: 'forfeit', tot: [1, 1], min: el }]) if ((await duel(who[W].a, { ...b, code, token: who[W].t() })).status === 200) bug('duel still playable after giving up', tag + ' ' + b.action);
        await duel(who[W].a, { action: 'final', code, token: who[W].t(), tot: [500, 1] });
        const fin = JSON.parse((await R([['GET', 'duel:' + code + ':final']]))[0]); if (fin.tot[L] !== 0 || fin.tot[W] !== own + 50) bug('result changed after giving up', tag);
        const af = [await snap(who[0].a), await snap(who[1].a)], bf = [before.A, before.B];
        const d = i => af[i].elo - bf[i].elo; if (d(L) >= 0 || d(0) + d(1) !== 0) bug('Elo wrong after giving up', tag + ` ${d(0)}/${d(1)}`);
        if (af[W].w - bf[W].w !== 1 || af[L].l - bf[L].l !== 1) bug('win / loss wrong after giving up', tag);
        if (af[L].coins !== bf[L].coins) bug('coins paid to the player who gave up', tag); if (af[W].coins - bf[W].coins < own + 50) bug('winner not paid after giving up', tag + ' ' + (af[W].coins - bf[W].coins));
        for (const x of [A, B]) if (((await duel(x, { action: 'mine' })).body.duels || []).some(q => q.code === code)) bug('given-up duel still in My duels', tag);
        stats.gaveUp = (stats.gaveUp || 0) + 1; return;
      }
    }
    // Rejoin storms: same account, 2-3 phones/refreshes at once, without (or with an old) duel key
    if (chance(0.03)) {
      const s = chance(0.5) ? 0 : sB, a = who[s].a;
      const rs = await Promise.all([look(a, code, null), look(a, code, 'oldkey' + k), duel(a, { action: 'rejoin', code }), duel(a, { action: 'join', code, name: a.name })]);
      rs.forEach((r, i) => { const sl = r.body.state ? r.body.state.slot : r.body.slot; if (r.status !== 200 || sl !== s) bug('own seat not found on rejoin ("duel is full")', tag + ` way ${i} status ${r.status} slot ${sl} err ${r.body.error || ''}`); });
      const nt = rs[0].body.seatTok || rs[2].body.token; if (nt) { if (s === 0) tok.A = nt; else tok.B = nt; }
    }
    // The second profile of A (same email) opens the duel on another phone, at the same time as A
    if (A2 && chance(0.03)) {
      const rs = await Promise.all([look(A2, code, null), look(A, code, tok.A)]);
      rs.forEach((r, i) => { if (r.body.slot !== 0) bug('same email on two profiles: seat lost', tag + ` ${i ? 'main' : 'second'} profile slot ${r.body.slot}`); });
    }
    // Power-ups: from minute + 3, with double taps and a 3rd one at the same time
    if (['1H', '2H'].includes(fr.status) && chance(0.06)) {
      for (const s of [0, 1]) {
        if (!chance(0.5)) continue;
        const free = PW.filter(t => !powersUsed[s].has(t)); if (!free.length) continue;
        const t = pick(free), target = pick(picks[chance(0.5) ? s : 1 - s]), from = el + 3;
        const send = typ => duel(who[s].a, { action: 'power', code, token: who[s].t(), type: typ, target, from, ord: from + 0.0001, lbl: el + '′', seen: [] });
        const rs = await Promise.all([send(t), chance(0.3) ? send(t) : null, chance(0.2) ? send(pick(PW.filter(x => x !== t))) : null]);
        const now = (await look(who[s].a, code, who[s].t())).body.powers || [];
        now.filter(p => p.owner === s && p.type !== 'swap').forEach(p => powersUsed[s].add(p.type));
        if (chance(0.1) && (await send('shot')).status === 200) bug('Sniper accepted (removed Jan 2)', tag);
        if (now.filter(p => p.owner === s && p.type !== 'swap').length >= 2) PW.forEach(x => powersUsed[s].add(x));
      }
    }
    // Trades (Dec 15): 1 at half-time (starts 46′) + 1 supersub 75′-80′; sometimes tried at a wrong moment
    const win = fr.status === 'HT' ? 'ht' : fr.status === '2H' && el >= 75 && el < 80 ? 'sub' : null;
    // (46′ and 80′ are left out: the server takes a trade that arrives a little late there)
    if (!win && el !== 46 && el !== 80 && ['1H', '2H'].includes(fr.status) && chance(0.01)) {
      const r = await duel(A, { action: 'power', code, token: tok.A, type: 'swap', tk: chance(0.5) ? 'sub' : 'ht', k: 0, out: picks[0][0], in: 'p1', from: el, ord: el, lbl: el + '′', pend: true });
      if (r.status === 200) bug('trade accepted outside half-time / 75′-80′', tag + ' at ' + el);
    }
    if (win && chance(0.5)) {
      for (const s of [0, 1]) {
        if (!chance(0.5)) continue;
        const cur = (await look(who[s].a, code, who[s].t())).body;
        const mine = cur.powers.filter(p => p.type === 'swap' && p.owner === s);
        const held = new Set([...picks[0], ...picks[1], ...cur.powers.filter(p => p.type === 'swap').map(p => p.in)]);
        const inn = starters(f).find(x => !held.has(x.id)); if (!inn) continue;
        const out = picks[s][0];
        const from = win === 'ht' ? 46 : el;
        const send = () => duel(who[s].a, { action: 'power', code, token: who[s].t(), type: 'swap', tk: win, k: 0, out, in: inn.id, from, ord: from + 0.0002 + rand() / 1000, lbl: el + '′', pend: true, pl: inn });
        const rs = await Promise.all([send(), chance(0.3) ? send() : null]);
        if (rs.filter(r => r && r.status === 200).length > 1) bug('double tap made two trades at once', tag);
        if (mine.some(p => p.tk === win) && rs.some(r => r && r.status === 200)) bug('same trade (half-time or supersub) accepted twice', tag);
      }
    }
    // Pending trades start 3 min later: both phones send swapsnap (often at the same time)
    {
      const cur = (await look(A, code, tok.A)).body;
      for (const p of cur.powers.filter(p => p.type === 'swap' && p.pend && el >= p.from)) {
        await Promise.all([0, 1].map(s => duel(who[s].a, { action: 'swapsnap', code, token: who[s].t(), owner: p.owner, ord: p.ord, keys: ['k' + s], snapOut: { passes: s }, snapIn: { passes: 10 + s } })));
      }
    }
    // Half-time shootout: both play, or one never plays (2 min no-show), sometimes a late kick
    if (fr.status === 'HT' && !penDone) {
      penDone = true; const mode = rand();
      if (mode < 0.6) {
        const g = [Math.floor(rand() * 6), Math.floor(rand() * 6)];
        await Promise.all([0, 1].map(s => duel(who[s].a, { action: 'pen', code, token: who[s].t(), goals: g[s] })));
        const p = (await look(A, code, tok.A)).body.pen;
        if (!p || !p.done) bug('shootout not finished after both played', tag);
        else if (p.winner !== (g[0] > g[1] ? 0 : g[1] > g[0] ? 1 : null)) bug('wrong shootout winner', tag + JSON.stringify({ g, p }));
        // double tap after the result
        const r = await duel(A, { action: 'pen', code, token: tok.A, goals: 5 }); if (r.status === 200) bug('second shootout result accepted', tag);
      } else if (mode < 0.9) {
        const s = chance(0.5) ? 0 : 1;
        await duel(who[s].a, { action: 'pen', code, token: who[s].t(), goals: Math.floor(rand() * 6) });
        clk().T += 121e3; // the other player never plays
        const p = (await look(who[1 - s].a, code, who[1 - s].t())).body.pen;
        if (!p || !p.done || p.winner !== s) bug('2-min no-show: the player who played did not win', tag + JSON.stringify(p));
        const r = await duel(who[1 - s].a, { action: 'pen', code, token: who[1 - s].t(), goals: 5 }); if (r.status === 200) bug('late shootout (after 2 min) accepted', tag);
        clk().T -= 121e3;
      }
    }
    // Chat now and then
    if (chance(0.02)) await duel(B, { action: 'say', code, token: tok.B, text: 'allez ' + k });
  }
  // Server-side rules after the match
  st = (await look(A, code, tok.A)).body;
  for (const s of [0, 1]) {
    const mine = st.powers.filter(p => p.owner === s), pw = mine.filter(p => p.type !== 'swap'), sw = mine.filter(p => p.type === 'swap');
    if (pw.length > 2) bug('more than 2 power-ups saved for one player', tag + ' ' + pw.map(p => p.type).join(','));
    if (new Set(pw.map(p => p.type)).size !== pw.length) bug('same power-up saved twice for one player', tag + ' ' + pw.map(p => p.type).join(','));
    const DUR = { double: 5, freeze: 3, passer: 5, wall: 5, shot: 3 };
    if (pw.length === 2 && pw[0].target === pw[1].target && pw[0].from < pw[1].from + DUR[pw[1].type] && pw[1].from < pw[0].from + DUR[pw[0].type]) bug('two power-ups running at the same time on one player', tag + ' ' + pw.map(p => p.type + '@' + p.from).join(','));
    if (pw.some(p => p.from >= 80)) bug('power-up accepted in the final 10 minutes', tag);
    if (sw.length > 2) bug('more than 2 trades saved for one player', tag + ' ' + sw.length);
    if (new Set(sw.map(p => p.tk)).size !== sw.length) bug('same kind of trade saved twice', tag);
    if (sw.filter(p => p.pend).length > 1) bug('two trades pending at once', tag);
  }
  // Full time: both phones ask for the result at the same time, with invented scores that the server must ignore
  const tA = Math.round(rand() * 120 - 10), tB = Math.round(rand() * 120 - 10);
  const tot = sB === 1 ? [tA, tB] : [tB, tA];
  const tot2 = chance(0.3) ? [tot[0] + 3, tot[1]] : tot;
  await Promise.all([duel(A, { action: 'final', code, token: tok.A, tot }), duel(B, { action: 'final', code, token: tok.B, tot: tot2 }), chance(0.3) ? duel(A, { action: 'final', code, token: tok.A, tot }) : null]);
  const [fv] = await R([['GET', 'duel:' + code + ':final']]); if (!fv) { bug('no final result', tag); return; } const fin = JSON.parse(fv);
  const after = { A: await snap(A), B: await snap(B) };
  const dA = after.A.elo - before.A.elo, dB = after.B.elo - before.B.elo;
  if (dA + dB !== 0) bug('Elo not balanced (points created or lost)', tag + ` ${dA} / ${dB}`);
  if (after.A.games - before.A.games !== 1 || after.B.games - before.B.games !== 1) bug('result counted more or less than once', tag + ` games +${after.A.games - before.A.games}/+${after.B.games - before.B.games}`);
  // Dec 16: a duel pays its points + tier bonus (+ x2 on the match of the week) + a one-time promotion gift (duel:<code>:rw)
  const t = fin.tot, [rwv] = await R([['GET', 'duel:' + code + ':rw']]), rw = rwv ? JSON.parse(rwv) : [];
  const exp = [0, 1].map(i => rw[i] ? rw[i].coins + (rw[i].promo ? rw[i].promo.coins : 0) + (rw[i].xp && rw[i].xp.gift ? rw[i].xp.gift.coins - rw[i].xp.gift.items.reduce((a, g) => a - (g.back || 0), 0) : 0) : -1);
  [0, 1].forEach(i => { if (rw[i] && !rw[i].xp) bug('no XP / level in the reward', tag); });
  [0, 1].forEach(i => { const r = rw[i]; if (!r) return bug('no reward saved for the end-of-game pop-up', tag);
    if (r.base !== Math.max(0, t[i])) bug('coins for points ≠ duel points', tag + ` ${r.base} vs ${t[i]}`);
    if (r.tierB !== Math.round(r.base * r.t0.bonus)) bug('tier bonus wrong', tag);
    if (r.gems < 0 || r.gems > 2) bug('gems per duel out of range', tag + ' ' + r.gems); });
  const gotA = after.A.coins - before.A.coins, gotB = after.B.coins - before.B.coins;
  if (gotA !== exp[0] || gotB !== exp[sB]) bug('coins paid ≠ reward shown (once)', tag + ` paid ${gotA}/${gotB} expected ${exp[0]}/${exp[sB]}`);
  const w0 = t[0] > t[1], w1 = t[1] > t[0];
  if ((after.A.w - before.A.w) !== (w0 ? 1 : 0) || (after.B.w - before.B.w) !== (w1 ? 1 : 0)) bug('win counted for the wrong player', tag);
  // Finished duels leave "My duels"
  const mine = await duel(A, { action: 'mine' }); if ((mine.body.duels || []).some(d => d.code === code)) bug('finished duel still listed in My duels', tag);
  stats.finished++;
}

// ---------- matchmaking ----------
async function mmRound(n) {
  const f = newFixture(); f.k = 0;
  const bots = await Promise.all(Array.from({ length: 3 + Math.floor(rand() * 8) }, () => account()));
  const state = new Map(bots.map(b => [b.id, { since: Date.now(), found: null, gone: false }]));
  stats.mm += bots.length;
  const got = new Map(); // pid -> codes received
  for (let tick = 0; tick < 50; tick++) {
    clk().T += 1000;
    const turn = bots.filter((b, i) => !state.get(b.id).found && !state.get(b.id).gone && (tick + i) % 3 === 0);
    await Promise.all(turn.map(async b => {
      const s = state.get(b.id);
      if (Date.now() - s.since > 120e3 || chance(0.01)) { s.gone = true; const r = await duel(b, { action: 'unseek', ...fxBody(f) }); if (r.body.token) { s.found = r.body.state.code; (got.get(b.id) || got.set(b.id, []).get(b.id)).push(s.found); } return; }
      const r = await duel(b, { action: 'seek', name: b.name, since: s.since, ...fxBody(f) });
      if (r.body.token) { s.found = r.body.state.code; (got.get(b.id) || got.set(b.id, []).get(b.id)).push(s.found); }
    }));
  }
  // Everyone still searching asks one last time (a pairing in the very last second is picked up then)
  await Promise.all(bots.filter(b => !state.get(b.id).found && !state.get(b.id).gone).map(async b => { clk().T += 3000; const r = await duel(b, { action: 'unseek', ...fxBody(f) }); if (r.body.token) { state.get(b.id).found = r.body.state.code; (got.get(b.id) || got.set(b.id, []).get(b.id)).push(r.body.state.code); } }));
  // Who was put in which duel (server side)
  for (const b of bots) {
    const [codes] = await R([['SMEMBERS', 'my:' + b.id]]);
    const s = state.get(b.id);
    if (codes.length > 1) bug('matchmaking put one player in 2 duels at once', `round ${n}: ${codes.length} duels, phone saw ${(got.get(b.id) || []).length}`);
    for (const c of codes) if (!(got.get(b.id) || []).includes(c)) bug('matchmaking: opponent waits in a duel this player never got', `round ${n} player ${b.id} ${s.gone ? '(had left)' : '(still searching)'}`);
    if (codes.length) stats.mmPaired++;
  }
}

// ---------- a duel started during the match (Dec 27), with a coin challenge, on a Champions League evening ----------
async function lateRound(n) {
  const at = (f, el) => f.P.frames.findIndex(x => ['1H', '2H'].includes(x.status) && x.el >= el);
  const go = async (f, k) => { clk().T += (k - f.k) * 60e3 + (f.k ? 0 : 20 * 60e3); f.k = k; await football({ path: 'fixtures', id: f.apiId }); };
  const f = newFixture(), A = await account({ free: n % 3 > 0 }), B = await account({ free: true }), prem = n % 3 === 0, tag = `late#${n}`; f.lg = n % 2 ? 2 : 39;
  const el0 = 1 + Math.floor(rand() * 58); await go(f, at(f, el0));
  const right = async a => (await duel(a, { action: 'late' })).body;
  const r0 = await right(A); if (r0.prem !== prem || !r0.free) bug('late start: wrong right', tag + JSON.stringify(r0));
  const cr = await duel(A, { action: 'create', name: A.name, ...fxBody(f) }); if (cr.status !== 200 || !cr.body.state.late) return bug('late start refused', tag + ` ${el0}′ ` + cr.body.error);
  if ((await right(A)).free !== prem) bug('late start: free try not used, or used by a pass holder', tag);
  const code = cr.body.state.code, tok = [cr.body.token], who = [A, B];
  // Never joined, cancelled: the free try comes back
  if (n % 5 === 0) { await duel(A, { action: 'cancel', code, token: tok[0] }); if (!(await right(A)).free) bug('free try not given back', tag); return; }
  const j = await duel(B, { action: 'join', code, name: B.name, draft: true }); if (j.status !== 200) return bug('friend could not join a late duel', tag + j.body.error);
  tok[1] = j.body.token; if (!(await right(B)).free) bug('the invited friend paid with a free try', tag);
  // Another match on the same evening: refused without the pass
  { const g = newFixture(); g.k = 1; await football({ path: 'fixtures', id: g.apiId }); const t = clk().T; const r = await duel(A, { action: 'create', name: A.name, ...fxBody(g) }), s = await duel(A, { action: 'seek', since: Date.now(), ...fxBody(g) });
    if (prem ? r.status !== 200 : !(r.status === 402 && r.body.late && s.status === 402)) bug('second late start of the month', tag + ` ${r.status}/${s.status} ${r.body.error}`); clk().T = t; }
  // The challenge: 200, no, 50 instead, or an answer to an old offer
  const ch = (s, b) => duel(who[s], { action: 'stake', code, token: tok[s], ...b }), okd = r => r.status === 200; let stake = 0;
  if (okd(await ch(0, { do: 'ask', n: 75 }))) bug('challenge with a wrong amount', tag);
  if (!okd(await ch(0, { do: 'ask', n: 200 }))) bug('challenge refused by the server', tag);
  if (okd(await ch(0, { do: 'yes', n: 200 }))) bug('accepted his own challenge', tag);
  if (okd(await ch(1, { do: 'less', n: 200 }))) bug('"less" that is not less', tag);
  if (n % 4 === 1) await ch(1, { do: 'no', n: 200 });
  else if (n % 4 === 2) { if (!okd(await ch(1, { do: 'less', n: 50 })) || okd(await ch(1, { do: 'yes', n: 50 })) || !okd(await ch(0, { do: 'yes', n: 50 }))) bug('counter-offer', tag); stake = 50; }
  else { const rs = await Promise.all([ch(1, { do: 'yes', n: 200 }), ch(1, { do: 'no', n: 200 })]); if (rs.filter(okd).length !== 1) bug('two answers at once both saved', tag); stake = okd(rs[0]) ? 200 : 0; }
  const pool = starters(f), first = j.body.state.draft.first; let last;
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 - first : first; last = await duel(who[s], { action: 'pick', code, token: tok[s], id: pool[i].id, pl: pool[i] }); if (last.status !== 200) return bug('late draft', tag + last.body.error); }
  if (!last.body.state.start || !last.body.state.start.late) bug('late duel without a late start', tag + JSON.stringify(last.body.state.start));
  if (!((await duel(A, { action: 'mine' })).body.duels || []).some(d => d.code === code)) bug('late duel missing in My duels', tag);
  const b4 = [await snap(A), await snap(B)];
  for (const el of [70, 88]) await go(f, at(f, el));
  if (okd(await ch(0, { do: 'ask', n: 50 }))) bug('challenge accepted at the end', tag);
  { const Z = await account(), r = await duel(Z, { action: 'create', name: Z.name, ...fxBody(f) }); if (r.status === 200) bug('late start after the 60th minute', tag); }
  await go(f, f.P.FINAL);
  const fr = await duel(A, { action: 'final', code, token: tok[0], tot: [500, 1] }); if (fr.status !== 200) return bug('late duel: no result', tag + fr.body.error);
  const [rv, own0, own1] = await R([['GET', 'duel:' + code + ':rw'], ['SMEMBERS', 'own:' + A.id], ['SMEMBERS', 'own:' + B.id]]), rw = JSON.parse(rv), tot = fr.body.state.final.tot, own = [own0, own1];
  for (const s of [0, 1]) {
    const a = await snap(who[s]), r = rw[s], won = tot[s] > tot[1 - s], night = own[s].some(x => ['nightowl', 'floodlt', 'moonstr'].includes(x));
    if (a.elo !== b4[s].elo || a.games !== b4[s].games || a.w !== b4[s].w || r.elo != null) bug('a late duel moved the ranking', tag);
    if ((r.big || 0) !== (f.lg === 2 ? 35 : 0)) bug('big match bonus', tag + ` league ${f.lg} ${r.big}`);
    if (night !== (won && f.lg === 2) || !!r.item !== night) bug('object of the evening', tag + ` won ${won} league ${f.lg} ${r.item}`);
    if ((r.stake || 0) !== (won ? stake : 0)) bug('challenge paid wrong', tag + ` ${r.stake} instead of ${won ? stake : 0}`);
    if (r.coins !== r.base + r.tierB + r.boostB + (r.big || 0) + (r.stake || 0)) bug('coins of a late duel', tag);
  }
  stats.late = (stats.late || 0) + 1;
}

// ---------- run ----------
const t0 = realNow();
let next = 0;
async function worker() { while (next < N) { const n = ++next; try { await als.run({ T: realNow() }, () => oneDuel(n)); } catch (e) { bug('simulator crash', String(e && e.stack || e).slice(0, 300)); } if (n % 100 === 0) process.stderr.write(`${n} duels, ${((realNow() - t0) / 1000).toFixed(0)} s\n`); } }
await Promise.all(Array.from({ length: PAR }, worker));
const MM = Math.max(20, Math.round(N / 20));
for (let i = 0; i < MM; i++) await als.run({ T: realNow() }, () => mmRound(i));
for (let i = 0; i < MM; i++) await als.run({ T: realNow() }, () => lateRound(i).catch(e => bug('simulator crash (late)', String(e && e.stack || e).slice(0, 300))));
console.log(JSON.stringify({ ...stats, mmRounds: MM, seconds: Math.round((realNow() - t0) / 1000) }));
console.log('\nBUGS FOUND:' + (bugs.size ? '' : ' none'));
for (const [k, v] of [...bugs].sort((a, b) => b[1].n - a[1].n)) console.log(`- ${k}: ${v.n}×\n    e.g. ${v.ex.join('\n         ')}`);
srv.close(); rd.kill();
process.exit(0);
