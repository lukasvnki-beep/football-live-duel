// The coin economy, played for months by pretend players: how many duels and days a pack takes, how full the collection gets.
// It reads the real prices, odds, rewards and season pass from api/, so run it after any change to them.
// Usage: node tools/sim/economy.mjs [version, e.g. origin/main; empty = this folder] [ads]     (local only, a few seconds)
//   ads = the players also watch every optional video (after each duel, 3 a day in the shop)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { rng } from './replay.mjs';

const args = process.argv.slice(2), ADS = args.includes('ads'), REF = args.find(a => a !== 'ads') || '';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'); let dir = root, tmp = null;
if (REF) { dir = tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eco-')); execSync(`git archive "${REF}" api score.js package.json | tar x -C "${tmp}"`, { cwd: root }); }
const load = f => import(pathToFileURL(path.join(dir, 'api', f)).href);
const [C, S, J, T, A] = await Promise.all(['_coins.js', '_season.js', '_juggle.js', '_tier.js', 'shop.js'].map(load));
const rand = rng(5), rnd = n => Math.floor(rand() * n), rar = Object.fromEntries(C.CATALOG.map(x => [x.id, x.rar]));

// Points of a duel, from 190 duels replayed on real matches (compare.mjs, Dec 27): at 0, 10, 25, 50, 75, 90 and 100% of the winners / losers
const Q = [0, .1, .25, .5, .75, .9, 1], WIN = [70, 126, 146, 192, 231, 277, 400], LOSE = [20, 70, 95, 123, 154, 186, 300];
const draw = t => { const x = rand(), i = Q.findIndex((q, k) => k && x <= q); return Math.round(t[i - 1] + (t[i] - t[i - 1]) * (x - Q[i - 1]) / (Q[i] - Q[i - 1])); };
// Keep-ups: about 80 points a minute with the restarts (a touch every 0.7-1 s, mostly x1), in runs of 60. A guess, not measured on players.
const PTS_MIN = 80, RUN = 60;
// Big evenings and coin challenges (Dec 27). Guesses: 1 duel in 4 is a Champions League match, 1 in 3 has a challenge of 100 coins on average
const L = await load('_late.js').catch(() => null), rand2 = rng(9), BIG_SHARE = .25, STAKE_SHARE = L && L.stakeOn && !L.stakeOn() ? 0 : 1 / 3, STAKE_AVG = 100;
const small = (before, pts) => J.smallTotal ? J.smallTotal(before + pts) - J.smallTotal(before) : J.smallCoins(pts);

const WHO = [ // duels a week, days with a visit, days with keep-ups, minutes of keep-ups on those days, duels against the computer
  { name: 'occasional', duels: 1, days: 2, jd: 0, jm: 0, cpu: 0 }, { name: 'regular', duels: 3, days: 5, jd: 3, jm: 5, cpu: 1 },
  { name: 'fan', duels: 7, days: 7, jd: 7, jm: 10, cpu: 2 }, { name: 'only keep-ups', duels: 0, days: 7, jd: 7, jm: 60, cpu: 0 }];
const DAYS = 180, N = 200;
function life(w, box) {
  const own = new Set(), from = {}, o = { gems: 0, packs: 0, first: 0, at30: 0, leg30: 0, leg: 0, from };
  let coins = 0, xp = 0, sp = 0, tier = 0;
  const add = (n, why) => { coins += n; from[why] = (from[why] || 0) + n; };
  const addXp = n => { const a = S.levelOf(xp).lvl, b = S.levelOf(xp += n).lvl; sp += n; for (let L = a + 1; L <= b; L++) { add(S.LVL.coins, 'levels'); if (L % 5 === 0) o.gems += S.LVL.gems5; if (L % 10 === 0) give(C.rollPack(C.FREE_PACK, rnd)); } };
  const give = ids => { for (const id of ids) { if (own.has(id)) add(C.DUP_BACK[rar[id]], 'duplicates'); else own.add(id); } };
  add(C.PAY.welcome, 'gifts');
  const hits = (perWeek, d) => Math.floor((d % 7 + 1) * perWeek / 7) - Math.floor((d % 7) * perWeek / 7); // spread over the week
  for (let d = 0; d < DAYS; d++) {
    if (d % 30 === 0) { sp = 0; tier = 0; }
    if (hits(w.days, d)) { add(C.PAY.daily, 'daily'); addXp(S.XP.daily); { const d0 = C.rollDaily ? C.rollDaily(rnd) : C.FREE_PACK; give(C.rollPack(d0, rnd)); } if (ADS) add(A.AD_SHOP.coins * A.AD_SHOP.max, 'videos'); }
    let won = false, paid = 0;
    for (let k = hits(w.duels, d); k > 0; k--) {
      const win = rand() < .5, n = C.duelCoins(draw(win ? WIN : LOSE)); add(n, 'duels'); o.gems += T.duelGems(win ? 'w' : 'l'); if (ADS) add(T.adDuel ? T.adDuel(n) : n, 'videos');
      addXp(S.XP.finish + (win ? S.XP.win + (won ? 0 : S.XP.firstWin) : 0)); if (win) won = true;
      if (L) { if (rand2() < BIG_SHARE) add(L.BIG_PAY[2], 'big matches'); if (rand2() < STAKE_SHARE && win && paid < L.STAKE_DAY) { paid += STAKE_AVG; add(STAKE_AVG, 'challenges'); } }
    }
    for (let k = hits(w.cpu, d); k > 0; k--) add(Math.min(S.CPU_COIN_MAX, Math.round(draw(rand() < .5 ? WIN : LOSE) / 2)), 'computer');
    if (hits(w.jd, d)) { let p = 0; add(Object.values(J.STEPS).slice(0, 3).reduce((a, b) => a + b, 0), 'keep-ups'); for (; p < w.jm * PTS_MIN; p += RUN) add(small(p, RUN), 'keep-ups'); addXp(S.XP.jugDay / 2); }
    if (d % 7 === 6) { if (w.duels >= 3) addXp(60); if (w.duels >= 4) addXp(80); if (w.jd) addXp(40); }
    while (tier < S.TIERS.length && sp >= (tier + 1) * S.TIER_XP) { const [r] = (S.tiersOf ? S.tiersOf('2027-0' + (1 + Math.floor(d / 30))) : S.TIERS)[tier++], g = S.gemsOf(r); if (typeof r === 'number') add(r, 'season'); else if (g) o.gems += g; else if (own.has(r)) { const it = C.item(r); add(S.PASS_DUP ? S.PASS_DUP.coins[it.rar] : it.val || 100, 'season'); } else own.add(r); }
    while (coins >= box.price) { coins -= box.price; o.packs++; if (!o.first) o.first = d + 1; const ids = C.rollPack(box, rnd); o.leg += ids.filter(x => rar[x] === 'legendary' && !own.has(x)).length; give(ids); }
    if (d === 29) { o.at30 = o.packs; o.own30 = own.size; }
  }
  o.own = own.size; return o;
}
const avg = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0) / l.length, all = C.CATALOG.filter(x => x.price === -1).length, f1 = x => x.toFixed(1);
const mean = (() => { let s = 0; for (let i = 0; i < 40000; i++) s += draw(i % 2 ? WIN : LOSE); return s / 40000; })();
console.log(`${REF || 'this folder'}${ADS ? ' + videos' : ''} · a duel pays ${mean.toFixed(0)} coins on average · ${all} items in packs`);
for (const b of C.PACKS) { const back = C.RARS.reduce((s, r) => s + b.odds[r] / 100 * C.DUP_BACK[r], 0) * b.n; console.log(`  ${b.id}: ${b.price} coins = ${f1(b.price / mean)} duels · ${b.gems} gems · if everything is a duplicate, ${back.toFixed(0)} coins back`); if (back >= b.price * .6) console.log('BUG  duplicates pay too much of this pack back'); }
const gold = C.PACKS[C.PACKS.length - 1];
for (const w of WHO) {
  const l = Array.from({ length: N }, () => life(w, gold)), m = DAYS / 30, inc = {}; for (const x of l) for (const [k, v] of Object.entries(x.from)) inc[k] = (inc[k] || 0) + v / N / m;
  const tot = Object.values(inc).reduce((a, b) => a + b, 0);
  console.log(`${w.name} (${w.duels} duels a week): ${tot.toFixed(0)} coins a month (${Object.entries(inc).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v.toFixed(0)).join(', ')})
    = ${C.PACKS.map(b => f1(tot / b.price) + ' ' + b.id).join(' or ')} · first Gold on day ${avg(l, x => x.first).toFixed(0)} · collection ${(avg(l, x => x.own30) / all * 100).toFixed(0)}% after 1 month, ${(avg(l, x => x.own) / all * 100).toFixed(0)}% after 6 · ${f1(avg(l, x => x.leg) / m)} new legendaries a month · ${(avg(l, x => x.gems) / m).toFixed(0)} free gems a month`);
}
if (tmp) fs.rmSync(tmp, { recursive: true });
