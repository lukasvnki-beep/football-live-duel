// Three rules of the Dec 27 duel batch (Lukas):
//  1. Starting a duel once the match is on: with the season's premium pass, or one free try a month. The friend who is invited pays
//     nothing. Until the 60th minute, points from zero for both (score.js, kick.late), coins but no ranking change.
//  2. "Défi à enjeu": two friends agree on 50, 100 or 200 coins. The winner gets them from the game, the loser loses nothing.
//     Nobody ever stakes their own coins: real stakes would be gambling for Apple and Google.
//  3. Big matches pay more, and have an object that can only be won that evening.
// Keys:
//   late:<pid>:<YYYY-MM>    code of the duel this account's free try of the month (Paris) went to
//   duel:<code>:stake       {n, by, st: 'ask' | 'ok' | 'no', at}; by = seat of the last offer, no = seat that said no
//   stk:<pid>:<YYYY-MM-DD>  coins won with these challenges that day
import { isPremium } from './_plan.js';
import { seasonKey, parisMonth } from './_season.js';
import { liveMatch, minuteNow, matchKey } from './_score.js';

export const LATE_MAX = 60;
export const TOO_LATE = { error: 'Too late: a duel can start until the 60th minute.', lapsed: true };
const OVER = { error: 'This match is over. Pick another one.' };
const STARTED = { error: 'This match has already started. Try again in a moment.' };
export const NEED_PASS = { error: 'Your free late start of the month is used. With the premium pass, start whenever you like.', late: true };

// Is the match already on? From the server's own data: {late: true}, {late: false} or {error}
export async function lateOf(redis, fx) {
  const ko = Date.parse(String(fx.kickoff || '')) || 0, x = await liveMatch(redis, matchKey(Number(fx.apiId), fx.kickoff)), st = x ? x.fixture.status.short : '';
  if (['FT', 'AET', 'PEN'].includes(st)) return OVER;
  const mn = minuteNow(x);
  if (mn == null) return !ko || Date.now() < ko + 5 * 60e3 || ['NS', 'TBD', 'PST'].includes(st) ? { late: false } : STARTED;
  // Nobody has looked at the match for a while: its clock can't be trusted, so the kickoff time counts too (60 min + half-time + added time)
  return mn > LATE_MAX || Date.now() > ko + 90 * 60e3 ? TOO_LATE : { late: true };
}
const lateKey = (pid, t) => 'late:' + pid + ':' + parisMonth(t);
export async function lateRight(redis, pid, p) {
  const [gp, used] = await redis([['HGET', seasonKey(pid), 'gp'], ['GET', lateKey(pid)]]);
  return { prem: !!gp || isPremium(p), free: !used };
}
// Uses the free try, unless the account has the pass. false = not allowed
export async function takeLate(redis, pid, p, code) {
  if ((await lateRight(redis, pid, p)).prem) return true;
  const [ok] = await redis([['SET', lateKey(pid), code, 'EX', String(40 * 86400), 'NX']]);
  return !!ok;
}
// The duel never started: the free try comes back
export async function giveBackLate(redis, pid, code, created) {
  const k = lateKey(pid, created || Date.now()), [v] = await redis([['GET', k]]);
  if (v === code) await redis([['DEL', k]]);
}

// Hidden since Jan 2 (Lukas): nobody can propose one and the app shows nothing. To bring it back: STAKE=on in Vercel, no code to change.
// A challenge already accepted before that is still paid.
export const stakeOn = () => process.env.STAKE === 'on';
export const STAKES = [50, 100, 200], STAKE_DAY = 200, STAKE_MIN = 10;
const CAS = "if (redis.call('GET',KEYS[1]) or '')==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 end return 0";
// One move in the talks about a challenge: b.do = ask | less (with n) | yes | no. Returns null when saved, else {error}
export async function stakeMove(redis, d, slot, b, ttl) {
  if (!stakeOn()) return { error: 'The offer has changed. Look again.' };
  if (d.max !== 2 || d.meta.mm || d.meta.tour) return { error: 'Only between friends.' };
  if (!d.p[1 - slot]) return { error: 'Your opponent has not joined yet.' };
  if (d.final) return { error: 'This duel is over.' };
  // Agreed at the start of the duel, not once the winner is known
  if (d.start) {
    const x = await liveMatch(redis, matchKey(d.meta.fx.apiId, d.meta.fx.kickoff)), mn = minuteNow(x);
    if (x && (['FT', 'AET', 'PEN'].includes(x.fixture.status.short) || mn > (d.start.el || 0) + STAKE_MIN)) return { error: 'Too late: this is agreed in the first 10 minutes of the duel.' };
  }
  const c = d.stake, n = Number(b.n), what = String(b.do || ''), old = { error: 'The offer has changed. Look again.' };
  let next;
  if (what === 'ask') { if (!STAKES.includes(n) || (c && (c.st !== 'no' || (c.by === slot && c.no !== slot)))) return old; next = { n, by: slot, st: 'ask' }; }
  else if (!c || c.st !== 'ask' || (c.by === slot && what !== 'no') || (b.n != null && what === 'yes' && n !== c.n)) return old;
  else if (what === 'less') { if (!STAKES.includes(n) || n >= c.n) return old; next = { n, by: slot, st: 'ask' }; }
  else if (what === 'yes') next = { n: c.n, by: c.by, st: 'ok' };
  else if (what === 'no') next = { n: c.n, by: c.by, st: 'no', no: slot };
  else return old;
  const [ok] = await redis([['EVAL', CAS, '1', 'duel:' + d.meta.code + ':stake', c ? JSON.stringify(c) : '', JSON.stringify({ ...next, at: Date.now() }), String(ttl)]]);
  return ok ? null : old;
}
// What the winner really gets: at most STAKE_DAY a day
export async function stakePay(redis, pid, n, day) {
  const k = 'stk:' + pid + ':' + day, [had] = await redis([['INCRBY', k, String(n)], ['EXPIRE', k, String(2 * 86400)]]);
  return Math.max(0, Math.min(n, STAKE_DAY - (Number(had) - n)));
}

// Extra coins for both players, by competition (API-Football league id). 2 = Champions League
export const BIG_PAY = { 2: 35 };
// The object of the evening, one after the other by Paris day. Only the winner of a duel on such a match gets it. Same list in avatar.js (NIGHT)
export const NIGHT_ITEMS = ['nightowl', 'floodlt', 'moonstr'];
export const nightItem = day => NIGHT_ITEMS[Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5) % NIGHT_ITEMS.length];
