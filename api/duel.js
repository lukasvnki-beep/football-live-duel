// Online duels: two phones share one duel through a small Redis database (Upstash, connected in Vercel).
// Each player gets a secret token when they create or join; only they can change their own picks.
// Keys (all expire after 3 days):
//   duel:<code>:meta     fixture + teams + names
//   duel:<code>:rw       end-of-game rewards of both seats (coins, gems, tier), for the pop-up on each phone (api/_tier.js)
//   duel:<code>:p0 / p1  that player's picks, proposed forfeit, accepted flag (+ hashed token)
//   duel:<code>:powers   list of power-ups used, in order
//   duel:<code>:chat     last chat messages and emoji reactions between the two players (s: -1, adm: 1 = written by Lukas in the admin page, _duels.js)
//   duel:<code>:coin     who picks first ({first: 0|1}), flipped when the friend joins
//   duel:<code>:adx:<slot> '1' once that player doubled their coins with a rewarded ad
//   duel:<code>:dp:<n>   the nth draft pick (0-3), order first, other, first, other; no duplicates
//   reports              chat reports (newest first, last 500 kept, no expiry); each one is also emailed to GMAIL_USER
//   duel:<code>:start    where the duel's points start: kickoff, or the moment of the last draft pick if the match was already on
//   mm:q:<apiId>         'Find an opponent' queue for one match: hash pid -> {elo, name, bk, blk, since, seen} (10 min)
//   mm:r:<pid>           where the matchmaker put this account: {code, token, slot} ('pending' while the duel is being made)
//   duel:<code>:final    the official result, worked out by the server (api/_score.js) when the first phone asks at full time: {tot: [p0, p1], by, at, sc: match score}
//   duel:<code>:ff       this duel was abandoned: {s: who gave up, tot, min, at}
//   fxd:<pid>:<apiId>    the one online duel this account has on that match: '<code>|<time>' (one duel per match per player)
//   duel:<code>:gone     this duel was cancelled before kickoff: {by, pid, fx, teams, at}, so the other phone can say who did it
//   can:<pid>            cancelled duels this account hasn't been told about yet (hash code -> {by, fx, teams, at}, read by api/league.js)
//   my:<pid>             codes of this account's online duels (3 days), so 'My duels' finds them on any phone or browser
//
// Seats belong to accounts: playing online needs a signed-in account (email code, Google, later Apple).
// Each seat keeps the account id (pid). If a player loses their duel key (other browser, new phone,
// cleared data), signing in with the same account gives them their own seat back ('rejoin'),
// and nobody else can take it.

import { tokValid } from './_tok.js';
import { track, played } from './_kpi.js';
import crypto from 'node:crypto';
import { filterText } from './_filter.js';
import { reserved } from './_uname.js';
import { liveUrl, livePush } from './_live.js';
import { checkGame, addGame, ipWho } from './_plan.js';
import { notify, laPush } from './_push.js';
import { afterDuel, getDotd, parisDay } from './_compete.js';
import { adDuel, tierOf, TIERS, GEM_DAY, duelGems, isSaturday } from './_tier.js';
import { finalMatch, liveMatch, minuteNow, startOf, holders, finalScore, liveScore, matchKey } from './_score.js';
import { addXp, XP, payRef, levelOf, missionTick, firstWinToday } from './_season.js';
import { addCoins, addGems, PAY, duelCoins, lookOf, looksOf, canEmote, EMOTE_TXT } from './_coins.js';
import { guardChat } from './_chatguard.js';
import { editProfile } from './_profile.js';
import { paused, notOn } from './_control.js';
import { trouble } from './_health.js';
import { waitCmds } from './_lineups.js';
import { lateOf, lateRight, takeLate, giveBackLate, NEED_PASS, stakeMove, stakeOn, stakePay, BIG_PAY, nightItem } from './_late.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const TTL = 3 * 24 * 3600;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('db ' + r.status);
  const out = await r.json();
  return out.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}

const hashTok = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const newCode = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; const b = crypto.randomBytes(8); for (const x of b) s += a[x % a.length]; return s; };
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
// A name typed on the phone, for an account without a username yet: never one that looks like us (admin, Live Duel…)
const nameIn = v => { const n = filterText(clean(v, 14)); return reserved(n) ? '' : n; };
const okCode = c => /^[a-z0-9]{8}$/.test(String(c || ''));

const creates = new Map();
const lastSay = new Map();
function limited(who, max) {
  const now = Date.now(); let v = creates.get(who);
  if (!v || now - v.start > 3600e3) { v = { start: now, count: 0 }; creates.set(who, v); }
  v.count++; if (creates.size > 5000) creates.clear();
  return v.count > max;
}
// Chat flood limit (Dec 22): counted in the database, so it holds whatever server answers.
// Per player and duel: 5 messages per 10 s (3 of them emotes at most) and 20 per minute.
// Counted and saved in one database command (it took 9 to 12 before): the database accepts 10,000 commands per second in all.
// A refused message doesn't count, so tapping nervously doesn't make the wait longer
const SAY = "local function n(k) return tonumber(redis.call('GET',k) or '0') end if n(KEYS[2])>=5 or n(KEYS[3])>=20 or (ARGV[3]=='1' and n(KEYS[4])>=3) then return 0 end " +
  "redis.call('INCR',KEYS[2]) redis.call('EXPIRE',KEYS[2],20) redis.call('INCR',KEYS[3]) redis.call('EXPIRE',KEYS[3],120) if ARGV[3]=='1' then redis.call('INCR',KEYS[4]) redis.call('EXPIRE',KEYS[4],20) end " +
  "redis.call('RPUSH',KEYS[1],ARGV[1]) redis.call('LTRIM',KEYS[1],-200,-1) redis.call('EXPIRE',KEYS[1],ARGV[2]) return 1";
async function saveSay(code, slot, m) {
  const k = 'duel:' + code + ':fl:' + slot + ':', t = Math.floor(m.at / 10e3);
  const [ok] = await redis([['EVAL', SAY, '4', 'duel:' + code + ':chat', k + t, k + 'm' + Math.floor(m.at / 60e3), k + 'e' + t, JSON.stringify(m), String(TTL), m.em ? '1' : '0']]);
  return !!ok;
}
// ---- The server's own view of the match (Dec 22, api/_score.js) ----
const keyOf = d => matchKey(d.meta.fx.apiId, d.meta.fx.kickoff);
const NOT_YET = { error: 'The match is not over yet.', wait: true };
const NO_PLAY = { error: 'Wait for play' }; // the server has no live data for this match, or the match isn't running
// Official score of a duel from the kept full-time data, or null while that data isn't there yet (match not over)
async function official(d) {
  const x = await finalMatch(redis, keyOf(d));
  if (!x) return null;
  let start = d.start;
  // Drafted during the match without any live data at that moment (invented kickoff time): nothing before the draft counts
  if (!start || (start.blind && start.at > Date.parse(x.fixture.date) + 3 * 60e3)) start = startOf(d, x);
  const pen = d.max === 2 ? penView(d, -1) : null, g = x.goals || {};
  return { lg: (x.league && x.league.id) || x.lg || 0, ko: x.fixture.date, tot: finalScore({ ...d, start }, x, pen && pen.done ? pen.winner : null), sc: [Number(g.home) || 0, Number(g.away) || 0] };
}

const GMAIL_USER = (process.env.GMAIL_USER || '').trim(), GMAIL_PASS = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
async function mailReport(r) {
  if (!GMAIL_USER || !GMAIL_PASS) return;
  const { default: nodemailer } = await import('nodemailer');
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS } });
  const lines = r.chat.map(m => `[${new Date(m.at).toISOString().slice(11, 16)}] ${m.who}: ${m.t}`).join('\n');
  await t.sendMail({ from: `"Football Live Duel" <${GMAIL_USER}>`, to: GMAIL_USER, subject: `Chat report: ${r.by} reported ${r.about}`,
    text: `${r.by} reported ${r.about} in duel ${r.code}.\nReason: ${r.reason || '(none)'}\nReporter profile: ${r.byPid || 'guest'}\nReported profile: ${r.aboutPid || 'guest'}\n\nLast messages:\n${lines || '(no messages)'}\n` });
}

// What to read for one duel, then the answers put together. Used by load() and by the admin list (_duels.js), which leaves the chat out
export function duelCmds(code) {
  const k = 'duel:' + code;
  return [['MGET', k + ':meta', k + ':p0', k + ':p1', k + ':start', k + ':coin', k + ':dp:0', k + ':dp:1', k + ':dp:2', k + ':dp:3', k + ':pen:0', k + ':pen:1', k + ':p2', k + ':p3', k + ':dp:4', k + ':dp:5', k + ':dp:6', k + ':dp:7', k + ':jc', k + ':ff', k + ':final', k + ':stake'], ['LRANGE', k + ':powers', '0', '-1']];
}
const load = async code => parseDuel(await redis([...duelCmds(code), ['LRANGE', 'duel:' + code + ':chat', '-60', '-1']]));
export function parseDuel([vals, powers, chat]) {
  const [meta, p0, p1, start, coin, d0, d1, d2, d3, pen0, pen1, p2, p3, d4, d5, d6, d7, jc, ff, fin, stake] = vals;
  if (!meta) return null;
  const M = JSON.parse(meta), max = Math.min(4, Math.max(2, M.max || 2));
  M.jc = jc || null;
  const final = fin ? JSON.parse(fin) : null;
  if (max > 2) return { meta: M, max, final, p: [p0, p1, p2, p3].slice(0, max).map(x => x ? JSON.parse(x) : null), powers: (powers || []).map(x => JSON.parse(x)), start: start ? JSON.parse(start) : null, coin: coin ? JSON.parse(coin) : null, dp: [d0, d1, d2, d3, d4, d5, d6, d7].filter(Boolean).map(x => JSON.parse(x)), pen: [null, null], chat: (chat || []).map(x => JSON.parse(x)) };
  return { meta: M, max: 2, final, ff: ff ? JSON.parse(ff) : null, stake: stake ? JSON.parse(stake) : null, p: [p0 ? JSON.parse(p0) : null, p1 ? JSON.parse(p1) : null], powers: (powers || []).map(x => JSON.parse(x)), start: start ? JSON.parse(start) : null, coin: coin ? JSON.parse(coin) : null, dp: [d0, d1, d2, d3].filter(Boolean).map(x => JSON.parse(x)), pen: [pen0, pen1].map(x => x ? JSON.parse(x) : null), chat: (chat || []).map(x => JSON.parse(x)) };
}

// Half-time penalty shootout: each phone takes 5 kicks against the computer keeper; more goals wins ×2 for 5 min.
// If one player has played and the other hasn't 2 minutes later, the one who played wins.
const PEN_MS = 120000;
export function penView(d, slot) {
  const p = d.pen || [null, null];
  if (!p[0] && !p[1]) return null;
  let done = false, winner = null;
  if (p[0] && p[1]) { done = true; winner = p[0].g > p[1].g ? 0 : p[1].g > p[0].g ? 1 : null; }
  else { const one = p[0] ? 0 : 1; if (Date.now() - p[one].at > PEN_MS) { done = true; winner = one; } }
  const first = p[0] && p[1] ? Math.min(p[0].at, p[1].at) : (p[0] || p[1]).at;
  return { played: [!!p[0], !!p[1]], goals: p.map((x, i) => x && (done || i === slot) ? x.g : null), done, winner, left: done ? 0 : Math.max(0, PEN_MS - (Date.now() - first)) };
}

// What a given player is allowed to see
function view(d, slot) {
  const both = d.p.every(p => p && p.ready);
  const players = d.p.map((p, i) => p && {
    name: p.name, ready: !!p.ready,
    // Avatar look (face, hair, kit, frame, badge, celebration), taken when the seat was taken
    av: p.av || null,
    // Stable, anonymous key for this player's profile so a phone can block them across duels (never the real id)
    bk: p.pid ? crypto.createHash('sha256').update('blk:' + p.pid).digest('hex').slice(0, 16) : null,
    picks: (both || i === slot) ? p.picks || [] : [],
    players: (both || i === slot) ? p.players || [] : [],
    dare: (both || i === slot) ? p.dare || '' : '',
    dareOk: !!p.dareOk,
    capt: (both || i === slot) ? (p.capt === 1 ? 1 : 0) : 0,
  });
  return { code: d.meta.code, jc: slot >= 0 ? d.meta.jc || null : null, fx: d.meta.fx, teams: d.meta.teams, tour: d.meta.tour || null, mm: !!d.meta.mm, late: !!d.meta.late, stake: slot >= 0 ? d.stake || null : null, ...(stakeOn() ? { stakeOn: 1 } : {}), slot, both, players, powers: d.powers, start: both ? d.start : null, max: d.max, draft: d.coin ? { first: d.coin.first, seq: d.coin.seq || null, picks: d.dp } : null, chat: slot >= 0 ? d.chat : [], live: liveUrl(d.meta.code, slot), pen: both && d.max === 2 ? penView(d, slot) : null, ff: d.ff ? { s: d.ff.s, tot: d.ff.tot, min: d.ff.min, at: d.ff.at } : null,
    // The official result, saved once at full time: every phone shows this score (Dec 21)
    final: d.final ? { tot: d.final.tot, at: d.final.at } : null };
}

// Link a duel player to their profile (api/league.js) so the result counts in the rankings
async function profileId(pid, ptok) {
  if (!/^[a-z0-9]{8}$/.test(String(pid || '')) || !ptok) return null;
  const [v] = await redis([['GET', 'pl:' + pid]]);
  if (!v) return null; const p = JSON.parse(v);
  return (await tokValid(redis, pid, p, ptok)) ? pid : null;
}

// Who is playing, for the free plan limit: the profile, or the network address without one
async function player(pid, ptok, ip) {
  const id = await profileId(pid, ptok);
  if (!id) return { id: null, who: ipWho(ip), p: null };
  const [v] = await redis([['GET', 'pl:' + id]]);
  return { id, who: id, p: v ? JSON.parse(v) : null };
}
const MAX_TRADES = 2; // Dec 15 (Lukas): 1 trade at half-time (starts at 46′) + 1 supersub between 75′ and 80′
// Adds a power-up or trade only if the rules still hold at that very moment (entries start {"owner":n,"type":"…")
const POWER_ADD = "local o='\"owner\":'..ARGV[1]..',\"type\":\"' local nsw,npw,pend,same,busy=0,0,false,false,false local D=cjson.decode(ARGV[8]) local nf=tonumber(ARGV[7]) " +
  "for _,v in ipairs(redis.call('LRANGE',KEYS[1],0,-1)) do if string.find(v,o,1,true)==2 then " +
  "if string.find(v,o..'swap\"',1,true)==2 then nsw=nsw+1 if string.find(v,'\"pend\":true',1,true) then pend=true end " +
  "else npw=npw+1 if string.find(v,o..ARGV[2]..'\"',1,true)==2 then same=true end " +
  "local t=string.match(v,'\"type\":\"(%a+)\"') local f=tonumber(string.match(v,'\"from\":([%d%.]+)')) " +
  "if t and f and D[t] and D[ARGV[2]] and nf<f+D[t] and f<nf+D[ARGV[2]] and string.find(v,ARGV[10],1,true) then busy=true end end end end " +
  "if ARGV[2]=='swap' then if nsw>=tonumber(ARGV[4]) then return 'notrades' end if pend then return 'pending' end " +
  "for _,v in ipairs(redis.call('LRANGE',KEYS[1],0,-1)) do if string.find(v,'\"pend\":true',1,true) and string.find(v,ARGV[9],1,true) then return 'taken' end end " +
  "if ARGV[6]~='' then for _,v in ipairs(redis.call('LRANGE',KEYS[1],0,-1)) do if string.find(v,o..'swap\"',1,true)==2 and string.find(v,'\"tk\":\"'..ARGV[6]..'\"',1,true) then return 'kind' end end end " +
  "else if same then return 'used' end if npw>=2 then return 'max' end if busy then return 'busy' end end " +
  "redis.call('RPUSH',KEYS[1],ARGV[3]) redis.call('EXPIRE',KEYS[1],ARGV[5]) return 'ok'";
// Two power-ups may run at once, but never on the same footballer (Dec 27, Lukas): on him, the new one may not overlap one that is waiting or running
const PW_DELAY = 3, PEN_END = 51; // PEN_END = PEN_FROM + PEN_DUR in score.js
const PW_DUR = { double: 5, freeze: 3, passer: 5, wall: 5, shot: 3 };

// ---- One online duel per match per player (Dec 21, Lukas) ----
// Takes the match for this account. Returns null when it's free (now taken by `code`), or the code of the duel already there.
// (Preview versions replay the same two fake matches in a loop, so there the kickoff time is part of the key.)
const fxKey = (pid, fx) => 'fxd:' + pid + ':' + Number(fx.apiId) + (process.env.VERCEL_ENV === 'preview' ? ':' + Date.parse(fx.kickoff) : '');
async function claimFx(pid, fx, code) {
  const key = fxKey(pid, fx), val = code + '|' + Date.now();
  const [ok] = await redis([['SET', key, val, 'EX', String(TTL), 'NX']]);
  if (ok) return null;
  const cur = await fxDuel(pid, fx);
  if (cur && cur !== code) return cur;
  await redis([['SET', key, val, 'EX', String(TTL)]]);
  return null;
}
// The duel this account already has on a match, or null (one being created right now counts)
async function fxDuel(pid, fx) {
  const [v] = await redis([['GET', fxKey(pid, fx)]]);
  if (!v) return null;
  const [c, at] = v.split('|');
  const [on] = await redis([['EXISTS', 'duel:' + c + ':meta']]);
  return on || Date.now() - Number(at) < 30e3 ? c : null;
}
async function releaseFx(pid, fx, code) {
  const key = fxKey(pid, fx), [v] = await redis([['GET', key]]);
  if (v && v.split('|')[0] === code) await redis([['DEL', key]]);
}
// Erase a duel that never really started (nobody joined, or the draft isn't finished): no result, and both can play this match again
async function eraseDuel(d) {
  const c = d.meta.code, k = 'duel:' + c, pids = d.p.map(p => p && p.pid).filter(Boolean);
  await redis([['DEL', k + ':meta', k + ':coin', k + ':jc', k + ':start', k + ':powers', k + ':chat', k + ':stake', 'la:' + c, 'la:' + c + ':st', ...d.p.map((_, i) => k + ':p' + i), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => k + ':dp:' + i), ...(d.meta.jc ? ['jc:' + d.meta.jc] : [])],
    ['ZREM', 'pq:ko', c], ...pids.map(p => ['SREM', 'my:' + p, c])]);
  for (const p of pids) { await releaseFx(p, d.meta.fx, c); if (d.meta.late) await giveBackLate(redis, p, c, d.meta.created); }
}
// An invite nobody accepted is over at kickoff (2 min of margin). One made during the match: when it is too late to start (60th minute).
const lapsed = d => { if (d.meta.late) return !d.p[1] && Date.now() > Date.parse(d.meta.fx.kickoff) + 90 * 60e3; const ko = Date.parse(d.meta.fx.kickoff || ''); return d.max === 2 && !d.meta.tour && !d.p[1] && ko > 0 && (d.meta.created || 0) <= ko && Date.now() > ko + 2 * 60e3; };
const LAPSED = { error: 'This invite is over: the match has started.', lapsed: true };
const GONE_404 = { error: 'This duel does not exist or has expired.' };
// Cancelled duel: say who cancelled it and on which match (by is left out for the one who did it)
async function goneOf(code, pid) {
  const [v] = await redis([['GET', 'duel:' + code + ':gone']]); if (!v) return null;
  const g = JSON.parse(v); return { mine: !!pid && g.pid === pid, by: g.by, fx: g.fx, teams: g.teams };
}
const DUP = code => ({ error: 'You already have a duel on this match.', dup: code });
const LIMIT = 402; // free plan limit reached: the app shows the message

// Dec 10: a seat key is made from the account and the seat with a server secret (nothing stored), so it can't
// be lost or overwritten. Old stored keys (tok/toks) still work.
const SEAT_SECRET = process.env.SEAT_SECRET || TOKEN || 'seat';
const seatTok = (code, slot, pid) => crypto.createHmac('sha256', SEAT_SECRET).update('duel:' + code + '|' + slot + '|' + pid).digest('hex').slice(0, 36);
function slotOf(d, token) {
  if (!token) return -1;
  const h = hashTok(token);
  const s = d.p.findIndex(p => p && (p.tok === h || (p.toks || []).includes(h)));
  if (s >= 0) return s;
  return d.p.findIndex((p, i) => p && p.pid && seatTok(d.meta.code, i, p.pid) === String(token));
}
// A real account (signed in with email or Google; Apple later) — guest profiles can't play online
const isAccount = p => !!(p && (p.email || p.google || p.apple));
const SIGNIN = { error: 'Sign in to play online.', signin: true };
// What identifies a person whatever the profile id: email and Google account (hashed)
const idKeys = p => p ? [p.email && 'em:' + hashTok(String(p.email).trim().toLowerCase()), p.google && 'g:' + hashTok(String(p.google)), p.apple && 'ap:' + hashTok(String(p.apple))].filter(Boolean) : [];
const mask = e => { const m = String(e || '').match(/^(.)[^@]*?(.)?@(.+)$/); return m ? m[1] + '•••' + (m[2] || '') + '@' + m[3] : ''; };
// The seat already held by this account, if any
const seatOf = (d, pid) => pid ? d.p.findIndex(p => p && p.pid === pid) : -1;
// Give the account a new key for its own seat (kept with up to 20 others, one per phone/browser/refresh)
// Remember the duel in the account's own list (works even when this phone/browser lost its local data)
const remember = (pid, code) => pid ? [['SADD', 'my:' + pid, code], ['EXPIRE', 'my:' + pid, String(TTL)]] : [];
// The seat held by this account in a duel (Dec 10): same profile id, a phone profile merged into it (alias),
// or the same email / Google / Apple account under another profile id. When found under another id, the seat is
// moved to this id so its key works from now on. -1 if this account has no seat here.
async function findSeat(d, pid, p) {
  if (!pid) return -1;
  let mine = seatOf(d, pid);
  if (mine >= 0) return mine;
  const pids = d.p.map(x => x && x.pid).filter(Boolean);
  if (!pids.length) return -1;
  const [al, vals] = await redis([['MGET', ...pids.map(x => 'alias:' + x)], ['MGET', ...pids.map(x => 'pl:' + x)]]);
  const profs = {};
  pids.forEach((x, n) => { try { profs[x] = vals[n] ? JSON.parse(vals[n]) : null; } catch (e) { profs[x] = null; } });
  const i = pids.findIndex((x, n) => al[n] === pid);
  if (i >= 0) mine = seatOf(d, pids[i]);
  if (mine < 0) {
    const mk = idKeys(p);
    if (mk.length) mine = d.p.findIndex(x => x && ((x.ak || []).some(y => mk.includes(y)) || idKeys(profs[x.pid]).some(y => mk.includes(y))));
  }
  if (mine >= 0) await moveSeat(d, mine, pid, p);
  return mine;
}
// Give a seat to an account (re-read just before writing, so picks saved a moment ago are kept)
async function moveSeat(d, slot, pid, p) {
  const k = 'duel:' + d.meta.code;
  const [v] = await redis([['GET', k + ':p' + slot]]);
  const cur = v ? JSON.parse(v) : d.p[slot];
  const upd = { ...cur, pid, ak: [...new Set([...(cur.ak || []), ...idKeys(p)])].slice(0, 6) };
  await redis([['SET', k + ':p' + slot, JSON.stringify(upd), 'KEEPTTL'], ...remember(pid, d.meta.code)]);
  d.p[slot] = upd;
}
// Who is asking: the account sent with the request (body pid/ptok, or the X-FLD-Auth header "pid:key" on every call)
async function asker(req, b, ip) {
  let pid = b && b.pid, ptok = b && b.ptok;
  if (!pid || !ptok) { const h = String(req.headers['x-fld-auth'] || ''), i = h.indexOf(':'); if (i > 0) { pid = h.slice(0, i); ptok = h.slice(i + 1); } }
  if (!pid || !ptok) return null;
  return player(pid, ptok, ip);
}
// This request's seat: the seat key if it still works, otherwise the signed-in account's own seat (any phone or browser)
async function mySeat(req, b, d, token, ip) {
  const s = slotOf(d, token);
  if (s >= 0) return { slot: s };
  const pl = await asker(req, b, ip);
  if (!pl) return { slot: -1, anon: true };
  if (!isAccount(pl.p)) return { slot: -1, badAuth: true };
  const m = await findSeat(d, pl.id, pl.p);
  if (m < 0) { if (d.p.every(Boolean)) console.log('seat-miss', d.meta.code, pl.id, d.p.map(x => x && x.pid).join(',')); return { slot: -1, pl }; }
  return { slot: m, seatTok: seatTok(d.meta.code, m, pl.id), pl };
}
// 6-character code to get back into a duel (Dec 10), e.g. K7M2QX. Works like the invite link.
const JC_AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function ensureJc(d) {
  if (d.meta.jc) return d.meta.jc;
  const k = 'duel:' + d.meta.code;
  for (let t = 0; t < 5; t++) {
    let c = ''; for (const x of crypto.randomBytes(6)) c += JC_AB[x % JC_AB.length];
    const [ok] = await redis([['SET', 'jc:' + c, d.meta.code, 'EX', String(TTL), 'NX']]);
    if (!ok) continue;
    const [mine] = await redis([['SET', k + ':jc', c, 'EX', String(TTL), 'NX']]);
    if (mine) { d.meta.jc = c; return c; }
    await redis([['DEL', 'jc:' + c]]);
    const [cur] = await redis([['GET', k + ':jc']]); d.meta.jc = cur; return cur;
  }
  return null;
}
const unameOf = p => (p && p.uname) || '';
const jcTries = new Map();

// ---- Find an opponent (matchmaking with strangers) ----
// Each searching phone asks every 3 s. The first one waits in the match's queue; the next one takes the
// waiting player with the closest Elo (the allowed gap grows the longer people wait) and makes a normal 1v1 duel.
const bkOf = pid => crypto.createHash('sha256').update('blk:' + pid).digest('hex').slice(0, 16);
const SEEN_MS = 20000; // a phone that stopped asking for 20 s has left the queue
const eloGap = waitedMs => waitedMs > 90e3 ? Infinity : 100 + waitedMs / 200; // 100 at once, 400 after 1 min, anyone after 1 min 30
// Take one waiting player out of the queue, together with ourselves, in one step (two phones can't take the same person)
const CLAIM = "if redis.call('HEXISTS',KEYS[1],ARGV[1])==1 and redis.call('EXISTS',KEYS[2])==0 and redis.call('EXISTS',KEYS[3])==0 then redis.call('HDEL',KEYS[1],ARGV[1],ARGV[2]) redis.call('SET',KEYS[2],'pending','EX','60') return 1 end return 0";
const QUEUE = "if redis.call('EXISTS',KEYS[2])==0 then redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]) redis.call('EXPIRE',KEYS[1],'600') return 1 end return 0";
// early: a duel with a friend can be made up to 2 days before; both choose their players once the official lineups are out
const EARLY = 48 * 3600e3;
function fxCheck(fx, early) {
  if (!/^\d{1,9}$/.test(String(fx.apiId || ''))) return 'Invalid match.';
  // The app opens the draft when both official starting XIs are out (Dec 26), never more than about 2 hours before kickoff.
  const ko = Date.parse(String(fx.kickoff || ''));
  if (['NS', 'TBD', ''].includes(String(fx.status || '')) && ko && ko - Date.now() > (early ? EARLY + 5 * 60e3 : 3 * 3600e3)) return early ? 'You can invite a friend from 2 days before kickoff.' : 'This duel opens when the official lineups are out.';
  return null;
}
function buildMeta(b) {
  const fx = b.fx || {}, teams = {};
  for (const [k, t] of Object.entries(b.teams || {}).slice(0, 2)) teams[clean(k, 12)] = { name: clean(t.name, 60), short: clean(t.short, 4), color: clean(t.color, 30) };
  return { code: newCode(), created: Date.now(), teams, max: Math.min(4, Math.max(2, Math.floor(Number(b.max) || 2))),
    fx: { id: 'r' + fx.apiId, apiId: Number(fx.apiId), kind: 'real', home: clean(fx.home, 12), away: clean(fx.away, 12), comp: clean(fx.comp, 80), leagueId: Number(fx.leagueId) || 0, kickoff: clean(fx.kickoff, 40), status: clean(fx.status, 6), elapsed: Number(fx.elapsed) || null, goals: { home: null, away: null }, homeTeam: { id: Number(fx.homeTeam && fx.homeTeam.id) || 0, name: clean(fx.homeTeam && fx.homeTeam.name, 60) }, awayTeam: { id: Number(fx.awayTeam && fx.awayTeam.id) || 0, name: clean(fx.awayTeam && fx.awayTeam.name, 60) } } };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Online play is not set up yet: connect an Upstash Redis database to this project in Vercel > Storage.' });

  let act = '';
  try {
    if (req.method === 'GET') {
      const code = String(req.query.code || '');
      if (!okCode(code)) return res.status(400).json({ error: 'Invalid duel link.' });
      const d = await load(code);
      const ip0 = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      if (!d) {
        const pl = await asker(req, null, ip0), gone = await goneOf(code, pl && pl.id);
        return res.status(404).json(gone ? { error: 'This duel was cancelled.', gone } : GONE_404);
      }
      if (lapsed(d)) { await eraseDuel(d); return res.status(404).json(LAPSED); }
      const me = await mySeat(req, null, d, req.query.token, ip0), slot = me.slot;
      if (slot >= 0 && !d.meta.jc) await ensureJc(d).catch(() => {});
      const out = view(d, slot);
      if (me.seatTok) out.seatTok = me.seatTok;     // the phone saves this key for next time
      if (me.badAuth) out.signin = true;            // this phone's sign-in no longer works: sign in again
      // Full duel and the account asking isn't in it: say which accounts are (usernames, or hidden emails)
      if (slot < 0 && me.pl && d.p.every(Boolean)) {
        const pids = d.p.map(x => x.pid).filter(Boolean);
        const [vals] = pids.length ? await redis([['MGET', ...pids.map(x => 'pl:' + x)]]) : [[]];
        out.seats = vals.map(v => { try { const p = JSON.parse(v); return p.uname ? '@' + p.uname : mask(p.email) || p.name || ''; } catch (e) { return ''; } }).filter(Boolean);
        out.old = d.p.some(x => !x.pid);
      }
      // Chat unchanged since the phone's last look: don't send it again (smaller answer every poll)
      const since = Number(req.query.since) || 0, last = d.chat.length ? d.chat[d.chat.length - 1].at : 0;
      if (since && slot >= 0 && last === since) { delete out.chat; out.chatSame = true; }
      return res.status(200).json(out);
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

    act = String(b.action || '');
    if (b.action === 'create') {
      const off = await paused(redis, 'duels'); if (off) return res.status(503).json(off);
      // Many players can share one address (4G operators, a bar's wifi): the strict limit is per account (Dec 22)
      if (limited('ip:' + ip, 600)) return res.status(429).json({ error: 'Too many new duels. Try again later.' });
      const bad = fxCheck(b.fx || {}, true);
      if (bad) return res.status(400).json({ error: bad });
      const pl = await player(b.pid, b.ptok, ip);
      if (!isAccount(pl.p)) return res.status(401).json(SIGNIN);
      if (limited('a:' + pl.id, 30)) return res.status(429).json({ error: 'Too many new duels. Try again later.' });
      const stop = await checkGame(redis, pl.who, pl.p);
      if (stop) return res.status(LIMIT).json({ error: stop, limit: true });
      const meta = buildMeta(b), on = await lateOf(redis, meta.fx);
      if (on.error) return res.status(409).json(on);
      const has = await claimFx(pl.id, meta.fx, meta.code);
      if (has) return res.status(409).json(DUP(has));
      if (on.late) {
        meta.late = 1;
        if (!(await takeLate(redis, pl.id, pl.p, meta.code))) { await releaseFx(pl.id, meta.fx, meta.code); return res.status(LIMIT).json(NEED_PASS); }
      }
      const token = seatTok(meta.code, 0, pl.id);
      const k = 'duel:' + meta.code;
      await redis([
        ['SET', k + ':meta', JSON.stringify(meta), 'EX', String(TTL)],
        ['SET', k + ':p0', JSON.stringify({ name: unameOf(pl.p) || nameIn(b.name) || 'Player 1', pid: pl.id, ak: idKeys(pl.p), av: await lookOf(redis, pl.id) }), 'EX', String(TTL)],
        ...remember(pl.id, meta.code), ...waitCmds(pl.id, meta.fx),
        // For push notifications: "kick-off in 15 min" and goals of your players (api/push.js)
        ...(Date.parse(meta.fx.kickoff) ? [['ZADD', 'pq:ko', String(Date.parse(meta.fx.kickoff)), meta.code]] : []),
      ]);
      await addGame(redis, pl.who, pl.p);
      await track(redis, { inv: 1 });
      const d = await load(meta.code);
      await ensureJc(d).catch(() => {});
      return res.status(200).json({ token, state: view(d, 0) });
    }

    if (b.action === 'seek' || b.action === 'unseek') {
      const fx = b.fx || {};
      if (!/^\d{1,9}$/.test(String(fx.apiId || ''))) return res.status(400).json({ error: 'Invalid match.' });
      const pl = await player(b.pid, b.ptok, ip);
      if (!isAccount(pl.p)) return res.status(401).json(SIGNIN);
      const me = pl.id, q = 'mm:q:' + Number(fx.apiId), rk = 'mm:r:' + me;
      // Already put in a duel by the other player? Hand over the seat (also when cancelling a second too late).
      const found = async () => {
        const [r] = await redis([['GET', rk]]);
        if (!r) return null;
        if (r === 'pending') return { pending: true };
        const m = JSON.parse(r); const d = await load(m.code);
        // Out of the queue too, so nobody else can take this player a second time (Dec 14, simulator)
        await redis([['DEL', rk], ['HDEL', q, me]]);
        return d ? { token: m.token, state: view(d, m.slot) } : null;
      };
      if (b.action === 'unseek') {
        await redis([['HDEL', q, me]]);
        return res.status(200).json((await found()) || { ok: true });
      }
      const got = await found();
      if (got) return res.status(200).json(got.pending ? { waiting: true } : got);
      const off = await paused(redis, 'seek') || await paused(redis, 'duels');
      if (off) { await redis([['HDEL', q, me]]); return res.status(503).json(off); }
      const bad = fxCheck(fx);
      if (bad) return res.status(400).json({ error: bad });
      const has = await fxDuel(me, fx);
      if (has) { await redis([['HDEL', q, me]]); return res.status(409).json(DUP(has)); }
      const stop = await checkGame(redis, pl.who, pl.p);
      if (stop) { await redis([['HDEL', q, me]]); return res.status(LIMIT).json({ error: stop, limit: true }); }
      const on = await lateOf(redis, fx), right = on.late ? await lateRight(redis, me, pl.p) : null, no = on.error ? on : right && !right.prem && !right.free ? NEED_PASS : null;
      if (no) { await redis([['HDEL', q, me]]); return res.status(on.error ? 409 : LIMIT).json(no); }
      const now = Date.now(), elo = pl.p.elo || 1000, bk = bkOf(me);
      const since = Math.min(now, Math.max(now - 15 * 60e3, Number(b.since) || now));
      const blk = (Array.isArray(b.blk) ? b.blk : []).map(String).filter(x => /^[a-f0-9]{16}$/.test(x)).slice(0, 100);
      const [flat] = await redis([['HGETALL', q]]);
      const stale = [], cands = [];
      for (let i = 0; i + 1 < (flat || []).length; i += 2) {
        const pid = flat[i]; let e; try { e = JSON.parse(flat[i + 1]); } catch (x) { stale.push(pid); continue; }
        if (pid === me) continue;
        if (now - e.seen > SEEN_MS) { stale.push(pid); continue; }
        if (blk.includes(e.bk) || (e.blk || []).includes(bk)) continue; // one of the two blocked the other
        const gap = Math.abs((e.elo || 1000) - elo);
        if (gap > eloGap(now - Math.min(e.since, since))) continue;
        cands.push({ pid, e, gap });
      }
      if (stale.length) await redis([['HDEL', q, ...stale]]);
      cands.sort((x, y) => x.gap - y.gap || x.e.since - y.e.since);
      for (const c of cands.slice(0, 3)) {
        const [ok] = await redis([['EVAL', CLAIM, '3', q, 'mm:r:' + c.pid, rk, c.pid, me]]);
        if (!ok) continue;
        // Paired: a normal online 1v1 duel. The one who waited is player 1; the coin flip decides who picks first.
        const [ov] = await redis([['GET', 'pl:' + c.pid]]);
        const op = ov ? JSON.parse(ov) : null;
        const meta = { ...buildMeta({ fx, teams: b.teams, max: 2 }), mm: true, ...(on.late ? { late: 1 } : {}) };
        // One duel per match: take the match for both. If one of us got another duel meanwhile, no pairing.
        const mineHas = await claimFx(me, fx, meta.code);
        if (mineHas) { await redis([['DEL', 'mm:r:' + c.pid]]); return res.status(409).json(DUP(mineHas)); }
        if (await claimFx(c.pid, fx, meta.code)) { await redis([['DEL', 'mm:r:' + c.pid]]); await releaseFx(me, fx, meta.code); continue; }
        // Both started looking by themselves, so both use the pass or their free try
        if (on.late && !((await takeLate(redis, me, pl.p, meta.code)) && (await takeLate(redis, c.pid, op, meta.code)))) {
          await redis([['DEL', 'mm:r:' + c.pid]]);
          for (const p of [me, c.pid]) { await releaseFx(p, fx, meta.code); await giveBackLate(redis, p, meta.code, now); }
          continue;
        }
        const k = 'duel:' + meta.code, t0 = seatTok(meta.code, 0, c.pid), t1 = seatTok(meta.code, 1, me);
        const avs = await looksOf(redis, [c.pid, me]);
        await redis([
          ['SET', k + ':meta', JSON.stringify(meta), 'EX', String(TTL)],
          ['SET', k + ':p0', JSON.stringify({ name: unameOf(op) || nameIn(c.e.name) || 'Player 1', pid: c.pid, ak: idKeys(op), av: avs[0] }), 'EX', String(TTL)],
          ['SET', k + ':p1', JSON.stringify({ name: unameOf(pl.p) || nameIn(b.name) || 'Player 2', pid: me, ak: idKeys(pl.p), av: avs[1] }), 'EX', String(TTL)],
          ['SET', k + ':coin', JSON.stringify({ first: crypto.randomInt(2), at: now }), 'EX', String(TTL)],
          ['SET', 'mm:r:' + c.pid, JSON.stringify({ code: meta.code, token: t0, slot: 0 }), 'EX', '600'],
          ...remember(c.pid, meta.code), ...remember(me, meta.code),
          ...(Date.parse(meta.fx.kickoff) ? [['ZADD', 'pq:ko', String(Date.parse(meta.fx.kickoff)), meta.code]] : []),
        ]);
        await addGame(redis, c.pid, op);
        await track(redis, { mm: 1 });
        await addGame(redis, pl.who, pl.p);
        await notify(redis, [c.pid], 'found', { a: nameIn(b.name) || 'Player' }, { h: '#duel-' + meta.code }).catch(() => {});
        return res.status(200).json({ token: t1, state: view(await load(meta.code), 1) });
      }
      // Nobody fits yet: wait in the queue (this phone asks again in a few seconds)
      // Only if nobody took us during this call (else we'd be back in the queue while already in a duel)
      await redis([['EVAL', QUEUE, '2', q, rk, me, JSON.stringify({ elo, name: nameIn(b.name), bk, blk, since, seen: now })]]);
      return res.status(200).json({ waiting: true });
    }

    if (b.action === 'mine') {
      // This account's online duels: the ones not finished, and the official result of the finished ones (done), for 'My duels' (any phone or browser)
      const pid = await profileId(b.pid, b.ptok);
      if (!pid) return res.status(401).json(SIGNIN);
      const [codes] = await redis([['SMEMBERS', 'my:' + pid]]);
      const list = (codes || []).filter(okCode).slice(0, 20);
      if (!list.length) return res.status(200).json({ duels: [], done: [] });
      const [vals] = await redis([['MGET', ...list.flatMap(c => ['duel:' + c + ':meta', 'duel:' + c + ':final', 'duel:' + c + ':dp:3', 'duel:' + c + ':p0', 'duel:' + c + ':p1', 'duel:' + c + ':ff'])]]);
      const duels = [], done = [], late = [];
      list.forEach((c, n) => {
        const [mv, fv, dp3, v0, v1, ffv] = vals.slice(6 * n, 6 * n + 6), m = mv && JSON.parse(mv);
        if (!m) return; // expired
        if (fv) { // finished: the saved score, seen from this account's side
          const ps = [v0, v1].map(v => v ? JSON.parse(v) : null), s = ps.findIndex(p => p && p.pid === pid), f = JSON.parse(fv), ff = ffv ? JSON.parse(ffv) : null;
          if ((m.max || 2) !== 2 || s < 0 || !ps[1 - s] || !Array.isArray(f.tot)) return;
          const sh = x => (m.teams && m.teams[x] && m.teams[x].short) || String(x);
          done.push({ code: c, at: ff ? ff.at : f.at, names: [ps[s].name, ps[1 - s].name], tot: [f.tot[s], f.tot[1 - s]], sc: f.sc || null, teams: [sh(m.fx.home), sh(m.fx.away)], ...(ff ? { gu: ff.s === s ? 'me' : 'op' } : {}) });
          return;
        }
        const ko = Date.parse(m.fx.kickoff || '') || m.created, from = m.late ? m.created : ko;
        if (Date.now() - ko > 4 * 3600e3) return; // match is long over
        // Dec 18 (Lukas): a duel whose draft is still not done 15 min after kickoff is dead (stale or test duel), so don't offer it any more
        if ((m.max || 2) === 2 && Date.now() > from + 15 * 60e3 && !dp3 && !(m.late && !v1)) return;
        if (!v1 && lapsed({ meta: m, max: m.max || 2, p: [v0, null] })) { late.push(c); return; } // nobody accepted before kickoff
        const t = m.teams || {}, nm = x => (t[x] && t[x].name) || x;
        duels.push({ code: c, title: nm(m.fx.home) + ' vs ' + nm(m.fx.away), at: m.created || 0, fx: m.fx.apiId });
      });
      for (const c of late) { const o = await load(c); if (o && lapsed(o)) await eraseDuel(o); }
      return res.status(200).json({ duels: duels.sort((a, b2) => b2.at - a.at), done });
    }

    if (b.action === 'late') {
      // Can this account start a duel on a match that is already on? {prem, free}
      const pl = await player(b.pid, b.ptok, ip);
      if (!isAccount(pl.p)) return res.status(401).json(SIGNIN);
      return res.status(200).json(await lateRight(redis, pl.id, pl.p));
    }

    if (b.action === 'jc') {
      // 6-character duel code typed in the app -> the duel (then the app opens it like an invite link)
      const now = Date.now(), t = jcTries.get(ip) || { n: 0, at: now };
      if (now - t.at > 3600e3) { t.n = 0; t.at = now; }
      t.n++; jcTries.set(ip, t); if (jcTries.size > 5000) jcTries.clear();
      if (t.n > 40) return res.status(429).json({ error: 'Too many tries. Try again later.' });
      const jc = String(b.jc || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
      if (jc.length !== 6) return res.status(400).json({ error: 'A duel code has 6 characters.' });
      const [c] = await redis([['GET', 'jc:' + jc]]);
      if (!c) return res.status(404).json({ error: 'No duel with this code. Check it and try again.' });
      return res.status(200).json({ code: c });
    }

    const code = String(b.code || '');
    if (!okCode(code)) return res.status(400).json({ error: 'Invalid duel link.' });
    const k = 'duel:' + code;
    const d = await load(code);
    if (!d) return res.status(404).json(GONE_404);

    if ((b.action === 'join' || b.action === 'rejoin') && b.rs) {
      // Seat-back link (Dec 9): the opponent made it from inside the duel. Whoever opens it, signed in, gets that seat,
      // whatever went wrong with their sign-in or keys (lost data, other account, other phone).
      if (d.max !== 2) return res.status(409).json({ error: 'Only in 2-player duels.' });
      const pl = await player(b.pid, b.ptok, ip), pid = pl.id;
      if (!isAccount(pl.p)) return res.status(401).json(SIGNIN);
      const rk = [0, 1].map(i => k + ':rs:' + i);
      const [r0, r1] = (await redis([['MGET', ...rk]]))[0];
      const h = hashTok(String(b.rs)), s = r0 === h ? 0 : r1 === h ? 1 : -1;
      if (s < 0 || !d.p[s]) return res.status(410).json({ error: 'This link was already used or has expired. Ask your opponent for a new one.' });
      const other = d.p[1 - s];
      if (other && other.pid === pid) return res.status(409).json({ error: 'You are already the other player in this duel. Open it with the account you joined with.' });
      const [got] = await redis([['DEL', rk[s]]]);
      if (!got) return res.status(410).json({ error: 'This link was already used or has expired. Ask your opponent for a new one.' });
      await moveSeat(d, s, pid, pl.p);
      return res.status(200).json({ token: seatTok(code, s, pid), back: true, state: view(await load(code), s) });
    }

    if (b.action === 'join' || b.action === 'rejoin') {
      const s0 = slotOf(d, b.token);
      if (s0 >= 0) return res.status(200).json({ token: b.token, state: view(d, s0) });
      const pl = await player(b.pid, b.ptok, ip), pid = pl.id;
      if (!isAccount(pl.p)) return res.status(401).json(SIGNIN);
      // Already a player in this duel with this account (any phone, browser or profile id): back to your own seat
      const mine = await findSeat(d, pid, pl.p);
      if (mine >= 0) return res.status(200).json({ token: seatTok(code, mine, pid), back: true, state: view(await load(code), mine) });
      const profs = {};
      { const pids = d.p.map(p => p && p.pid).filter(Boolean);
        if (pids.length) { const [vals] = await redis([['MGET', ...pids.map(x => 'pl:' + x)]]); pids.forEach((x, n) => { try { profs[x] = vals[n] ? JSON.parse(vals[n]) : null; } catch (e) { profs[x] = null; } }); } }
      if (b.action === 'rejoin') {
        // Say if a seat has no account behind it (duel made before accounts): it can't be given back
        const old = d.p.some(p => p && (!p.pid || !isAccount(profs[p.pid])));
        // Which accounts are in this duel (hidden emails), so the player sees which one to sign in with
        const seats = d.p.map(p => p && profs[p.pid] && (profs[p.pid].uname ? '@' + profs[p.pid].uname : mask(profs[p.pid].email))).filter(Boolean);
        return res.status(404).json({ error: 'You are not a player in this duel.', notMine: true, old, seats });
      }
      const free = d.p.findIndex(p => !p);
      if (free < 0) return res.status(409).json({ error: d.max > 2 ? 'This game is full.' : 'Two players are already in this duel.' });
      if (lapsed(d)) { await eraseDuel(d); return res.status(410).json(LAPSED); }
      if (d.meta.late) { const on = await lateOf(redis, d.meta.fx); if (on.error) { if (!d.p[1] && !/again/.test(on.error)) await eraseDuel(d); return res.status(410).json(on); } }
      const token = seatTok(code, free, pid);
      const stop = await checkGame(redis, pl.who, pl.p);
      if (stop) return res.status(LIMIT).json({ error: stop, limit: true });
      // One duel per match: an invite of yours that nobody answered makes way for this one; a real duel doesn't
      let has = await claimFx(pid, d.meta.fx, code);
      if (has) {
        const od = await load(has);
        if (od && od.max === 2 && !od.p[1] && od.p[0] && od.p[0].pid === pid) { await eraseDuel(od); has = await claimFx(pid, d.meta.fx, code); }
        if (has) return res.status(409).json(DUP(has));
      }
      const ok = await redis([['SET', k + ':p' + free, JSON.stringify({ name: unameOf(pl.p) || nameIn(b.name) || 'Player ' + (free + 1), pid, ak: idKeys(pl.p), av: await lookOf(redis, pid) }), 'EX', String(TTL), 'NX']]);
      if (!ok[0]) {
        // Double tap on Accept: the first tap already gave this account the seat, so the match stays taken
        const [cur] = await redis([['GET', k + ':p' + free]]);
        if (!cur || JSON.parse(cur).pid !== pid) await releaseFx(pid, d.meta.fx, code);
        return res.status(409).json({ error: 'Someone just took that place. Try again.' });
      }
      await redis([...remember(pid, code), ...waitCmds(pid, d.meta.fx)]);
      await addGame(redis, pl.who, pl.p);
      if (!d.meta.tour) await track(redis, { join: 1 });
      // Coin flip: decides who picks first. With 3-4 players: a random draft order once everyone is in.
      if (d.max === 2) await redis([['SET', k + ':coin', JSON.stringify({ first: crypto.randomInt(2), at: Date.now() }), 'EX', String(TTL), 'NX']]);
      if (d.max > 2 && d.p.filter(Boolean).length + 1 === d.max) {
        const seq = [...Array(d.max).keys()];
        for (let i = seq.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [seq[i], seq[j]] = [seq[j], seq[i]]; }
        await redis([['SET', k + ':coin', JSON.stringify({ first: seq[0], seq, at: Date.now() }), 'EX', String(TTL), 'NX']]);
      }
      const d2 = await load(code);
      if (!d2) return res.status(404).json(GONE_404); // cancelled at that very moment
      return res.status(200).json({ token, state: view(d2, free) });
    }

    const seat = await mySeat(req, b, d, b.token, ip), slot = seat.slot;
    if (slot < 0) return res.status(seat.badAuth ? 401 : 403).json(seat.badAuth ? SIGNIN : { error: 'You are not a player in this duel.' });
    const me = d.p[slot];

    // Abandoned duel: it's over, nothing in it can change any more
    if (d.ff && ['picks', 'pick', 'dare', 'consent', 'start', 'power', 'swapsnap', 'pen', 'stake'].includes(b.action)) return res.status(409).json({ error: 'This duel is over.' });
    if (b.action === 'cancel') {
      // Until kickoff either player can cancel, even with all players chosen (Dec 26, Lukas): no result for anybody.
      // After kickoff only a duel whose draft was never finished. The server's own view of the match counts too, not just the kickoff time.
      if (d.meta.tour || d.final) return res.status(409).json({ error: 'The duel has already started.' });
      if (d.p.every(p => p && p.ready)) {
        const x = await liveMatch(redis, keyOf(d)).catch(() => null), st = x ? x.fixture.status.short : 'NS', ko = Date.parse(d.meta.fx.kickoff);
        if (!(Date.now() < ko) || !['NS', 'TBD', 'PST'].includes(st)) return res.status(409).json({ error: 'The match has started: you can no longer cancel.' });
      }
      const o = d.p[1 - slot], ko = Date.parse(d.meta.fx.kickoff) || 0;
      if (d.max === 2 && o && Date.now() < ko) {
        const g = { by: me.name || 'Player', fx: d.meta.fx, teams: d.meta.teams, at: Date.now() }, ttl = String(Math.ceil((ko - Date.now()) / 1000) + 3600);
        await redis([['SET', k + ':gone', JSON.stringify({ ...g, pid: me.pid }), 'EX', ttl], ...(o.pid ? [['HSET', 'can:' + o.pid, code, JSON.stringify(g)], ['EXPIRE', 'can:' + o.pid, String(TTL)]] : [])]);
      }
      await eraseDuel(d);
      if (d.max === 2 && o && o.pid && Date.now() < ko) await notify(redis, [o.pid], 'cancel', { a: me.name || 'Player', b: d.meta.fx.homeTeam.name + ' – ' + d.meta.fx.awayTeam.name }, { h: '#duel-' + code }).catch(() => {});
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'reseat') {
      // Make a one-time link that gives the OTHER seat back to whoever opens it (2 hours)
      if (d.max !== 2 || !d.p[1 - slot]) return res.status(409).json({ error: 'Your opponent has not joined yet.' });
      // Between friends only (Dec 23): against a stranger or in a tournament it could hand the opponent's seat to somebody else.
      // They get back in with their own account.
      if (d.meta.mm || d.meta.tour) return res.status(409).json({ error: 'Your opponent can come back with their own account.' });
      if (d.final) return res.status(409).json({ error: 'This duel is over.' });
      const rs = crypto.randomBytes(12).toString('hex');
      await redis([['SET', k + ':rs:' + (1 - slot), hashTok(rs), 'EX', '7200']]);
      return res.status(200).json({ rs, state: view(d, slot) });
    }

    if (b.action === 'picks') {
      if (me.ready) return res.status(409).json({ error: 'Your picks are already locked.' });
      // Players are only chosen in the turn-by-turn draft ('pick'): this old way could take the opponent's players (Dec 22)
      if (d.max === 2 || d.coin) return res.status(409).json({ error: "It's not your turn." });
      const picks = (Array.isArray(b.picks) ? b.picks : []).map(x => clean(x, 24)).filter(Boolean).slice(0, 2);
      if (picks.length !== 2) return res.status(400).json({ error: 'Pick exactly 2 players.' });
      const players = (Array.isArray(b.players) ? b.players : []).slice(0, 2).map(p => ({ id: clean(p.id, 24), team: clean(p.team, 12), name: clean(p.name, 60), pos: clean(p.pos, 4), num: clean(p.num, 3) }));
      const upd = { ...me, picks, players, dare: filterText(clean(b.dare, 120)), capt: b.capt === 1 ? 1 : 0, ready: true };
      await redis([['SET', k + ':p' + slot, JSON.stringify(upd), 'KEEPTTL']]);
    } else if (b.action === 'pick') {
      // Turn-by-turn draft after the coin flip: first, other, first, other. A player can only be picked once.
      if (!d.coin) return res.status(409).json({ error: 'Waiting for your friend to join.' });
      const n = d.dp.length, total = 2 * d.max;
      if (n >= total) return res.status(409).json({ error: 'All players are picked.' });
      // 2 players: first, other, first, other. 3-4 players: snake 1-2-3-4, 4-3-2-1.
      const order = d.coin.seq ? [...d.coin.seq, ...d.coin.seq.slice().reverse()] : null;
      const turn = order ? order[n] : n % 2 === 0 ? d.coin.first : 1 - d.coin.first;
      if (turn !== slot) return res.status(409).json({ error: "It's not your turn." });
      const id = String(b.id || '');
      if (!/^[a-z0-9]{1,24}$/.test(id)) return res.status(400).json({ error: 'Invalid player.' });
      if (d.dp.some(x => x.id === id)) return res.status(409).json({ error: 'That player is already taken.' });
      const pl = b.pl || {};
      const entry = { s: slot, id, pl: { id, team: clean(pl.team, 12), name: clean(pl.name, 60), pos: clean(pl.pos, 4), num: clean(pl.num, 3) }, at: Date.now() };
      const [got] = await redis([['SET', k + ':dp:' + n, JSON.stringify(entry), 'EX', String(TTL), 'NX']]);
      if (!got) return res.status(409).json({ error: 'Too slow, try again.' });
      if (n === total - 1) {
        const all = [...d.dp, entry];
        const cmds = d.p.map((_, s2) => s2).map(s2 => { const mine = all.filter(x => x.s === s2); const p = d.p[s2];
          return ['SET', k + ':p' + s2, JSON.stringify({ ...p, picks: mine.map(x => x.id), players: mine.map(x => x.pl), ready: true }), 'KEEPTTL']; });
        await redis(cmds);
        await Promise.all([track(redis, { start: 1 }), played(redis, d.p.map(p => p.pid))]);
        // The duel starts here, not when a phone opens the live screen (Dec 22): drafted before kickoff = the whole match counts
        const x = await liveMatch(redis, keyOf(d)).catch(() => null);
        if (x || !(Date.now() > Date.parse(d.meta.fx.kickoff))) {
          const start = startOf({ ...d, start: null, p: d.p.map((p, s2) => ({ ...p, picks: all.filter(q => q.s === s2).map(q => q.id) })) }, x);
          if (!x) start.blind = 1;
          await redis([['SET', k + ':start', JSON.stringify(start), 'EX', String(TTL), 'NX']]);
        }
      }
    } else if ((b.action === 'dare' || b.action === 'consent' || b.action === 'pen') && d.max > 2) {
      return res.status(409).json({ error: 'Only in 2-player duels.' });
    } else if (b.action === 'dare') {
      if (d.start) return res.status(409).json({ error: 'The duel has already started.' });
      await redis([['SET', k + ':p' + slot, JSON.stringify({ ...me, dare: filterText(clean(b.dare, 120)), dareOk: false }), 'KEEPTTL']]);
    } else if (b.action === 'consent') {
      // Accept or refuse the forfeit the OTHER player proposed for me
      const o = 1 - slot, other = d.p[o];
      if (!other || !other.dare) return res.status(400).json({ error: 'There is no forfeit to answer.' });
      const upd = b.accept ? { ...other, dareOk: true } : { ...other, dare: '', dareOk: false };
      await redis([['SET', k + ':p' + o, JSON.stringify(upd), 'KEEPTTL']]);
    } else if (b.action === 'stake') {
      const no = await stakeMove(redis, d, slot, b, TTL);
      if (no) return res.status(409).json(no);
      await livePush(redis, code, { id: crypto.randomBytes(4).toString('hex'), s: slot, t: '', e: 0, at: Date.now(), sync: 1 }); // the other phone looks at once
    } else if (b.action === 'say') {
      // Chat message or quick emoji reaction, only between the two players of this duel
      // Emote (Dec 5): shown as a bubble next to the sender's avatar. Free emotes or ones bought in the shop.
      const em = b.em ? String(b.em) : '';
      const off = await paused(redis, em ? 'emotes' : 'chat'); if (off) return res.status(503).json(off);
      if (em && !(await canEmote(redis, me.pid, em))) return res.status(403).json({ error: 'Get this emote in the shop first.' });
      const gd = em ? { text: EMOTE_TXT[em] } : await guardChat(redis, me.pid, clean(b.text, 200)); // insults, links, 24 h mute
      if (gd.error) return res.status(403).json(gd);
      const text = gd.text;
      if (!text) return res.status(400).json({ error: 'Empty message.' });
      const lk = code + ':' + slot, now = Date.now();
      if (now - (lastSay.get(lk) || 0) < (em ? 1500 : 300)) return res.status(429).json({ error: 'Slow down a little.' });
      lastSay.set(lk, now); if (lastSay.size > 5000) lastSay.clear();
      // Shown big on screen only if it really is an emoji, not a long text sent as one
      const m = { s: slot, t: text, e: em || (b.emoji && text.length <= 8) ? 1 : 0, at: now, id: crypto.randomBytes(4).toString('hex') };
      if (em) m.em = em;
      if (!(await saveSay(code, slot, m))) return res.status(429).json({ error: 'Slow down a little.' });
      await livePush(redis, code, m);
      // The app only needs its own message back, not the whole duel (older versions of the page still get it)
      if (b.lite) return res.status(200).json({ m });
    } else if (b.action === 'report') {
      // Report the other player: saves the duel's recent chat for review (once per player per duel)
      const [first] = await redis([['SET', k + ':rep:' + slot, '1', 'EX', String(TTL), 'NX']]);
      if (first) {
        const o = d.max > 2 && Number.isInteger(b.about) && b.about >= 0 && b.about < d.max && b.about !== slot ? b.about : (slot === 0 ? 1 : 0), rep = { at: Date.now(), code, by: d.p[slot] && d.p[slot].name, byPid: d.p[slot] && d.p[slot].pid || null,
          about: d.p[o] && d.p[o].name, aboutPid: d.p[o] && d.p[o].pid || null, reason: clean(b.reason, 200),
          chat: d.chat.slice(-30).map(m => ({ who: m.adm ? 'Live Duel · Admin' : d.p[m.s] && d.p[m.s].name, t: m.t, at: m.at })) };
        await redis([['LPUSH', 'reports', JSON.stringify(rep)], ['LTRIM', 'reports', '0', '499']]);
        // At most 40 report emails a day: the same mailbox also sends the sign-in codes. Every report stays in the list.
        const mk = 'repmail:' + parisDay(), [nm] = await redis([['INCR', mk], ['EXPIRE', mk, '172800']]);
        if (nm <= 40) await mailReport(rep).catch(() => {});
      }
    } else if (b.action === 'final' || b.action === 'forfeit') {
      // Give up (Dec 21, Lukas): the opponent wins with their points + 50, whoever gives up counts 0 points.
      // Same path as a normal result (Elo, head-to-head, rewards), but no coins, gems or XP for the one who gave up.
      // The score is always worked out here (Dec 22). What the phone sends as its score is ignored.
      const gave = b.action === 'forfeit';
      if (gave && d.max > 2) return res.status(409).json({ error: 'Only in 2-player duels.' });
      // First phone to reach full time records the result; it counts once for both profiles
      if (d.max > 2) {
        if (!d.p.every(p => p && p.ready)) return res.status(409).json({ error: 'The game has not started.' });
        const o = await official(d);
        if (!o) return res.status(503).json(NOT_YET);
        const tot = o.tot;
        await redis([['SET', k + ':final', JSON.stringify({ tot, by: slot, at: Date.now() }), 'EX', String(TTL), 'NX']]);
        const d4 = await load(code);
        return res.status(200).json({ state: view(d4, slot) });
      }
      const other = d.p[1 - slot];
      if (!me.ready || !other || !other.ready) return res.status(409).json({ error: 'The duel has not started.' });
      let tot, sc = null, min = 0, lg = 0, koAt = '';
      if (gave) {
        const x = await liveMatch(redis, keyOf(d)), st = x ? x.fixture.status.short : '';
        if (['FT', 'AET', 'PEN'].includes(st)) return res.status(409).json({ error: 'This duel is over.' });
        min = minuteNow(x) || 0; lg = (x && x.lg) || 0; koAt = x && x.fixture.date;
        if (min >= 80) return res.status(409).json({ error: 'You can\'t give up in the last 10 minutes.' });
        const pv = penView(d, -1);
        tot = min ? liveScore(d, x, pv && pv.done ? pv.winner : null) : [0, 0];
      } else if (d.final) tot = d.final.tot; // already saved
      else {
        const o = await official(d);
        if (!o) return res.status(503).json(NOT_YET);
        tot = o.tot; sc = o.sc; lg = o.lg; koAt = o.ko;
        // For the logs only: a phone that showed something else than the official score
        if (Array.isArray(b.tot) && (Number(b.tot[0]) !== tot[0] || Number(b.tot[1]) !== tot[1])) console.log('score-diff', code, 'official', tot.join('-'), 'phone', b.tot.slice(0, 2).map(Number).join('-'), 'slot', slot);
      }
      const board = tot.slice(); // duel of the day board: real points only, without the 50 bonus
      if (gave) { board[slot] = 0; tot[slot] = 0; tot[1 - slot] = Math.max(0, tot[1 - slot]) + 50; }
      const [first] = await redis([['SET', k + ':final', JSON.stringify({ tot, by: slot, at: Date.now(), ...(sc ? { sc } : {}) }), 'EX', String(TTL), 'NX']]);
      if (gave && !first) return res.status(409).json({ error: 'This duel is over.' });
      if (first) await track(redis, gave ? { gave: 1 } : { end: 1 });
      if (gave) await redis([['SET', k + ':ff', JSON.stringify({ s: slot, tot, min, at: Date.now() }), 'EX', String(TTL)]]);
      const pids = [d.p[0].pid, d.p[1].pid];
      // Full-time notification to both players (the one whose app is closed finds out this way)
      if (gave) await notify(redis, [pids[1 - slot]], 'gaveup', { a: tot[1 - slot], b: tot[slot], c: d.p[slot].name || '' }, { h: '#duel-' + code }).catch(() => {});
      else if (first) await Promise.all([0, 1].map(s => notify(redis, [pids[s]], tot[s] > tot[1 - s] ? 'won' : tot[s] < tot[1 - s] ? 'lost' : 'draw',
        { a: tot[s], b: tot[1 - s], c: d.p[1 - s].name || '' }, { h: '#duel-' + code }))).catch(() => {});
      // Full time on the iPhone Live Activities of the other phone (this one ends its own)
      if (first) {
        const [sv] = await redis([['GET', 'la:' + code + ':st']]).catch(() => [null]);
        let st = {}; try { st = sv ? JSON.parse(sv) : {}; } catch (e) {}
        await laPush(redis, code, { ...st, tot }, { end: true, skip: slot }).catch(() => {});
      }
      if (first && pids[0] && pids[1] && pids[0] !== pids[1]) {
        const [a, c] = await redis([['MGET', 'pl:' + pids[0], 'pl:' + pids[1]]]).then(([v]) => v);
        const profs = [a, c].map(x => x && JSON.parse(x));
        const cmds = [];
        // Elo ranking (start 1000, K 32): beating a stronger player gives more. Only when both are accounts.
        const elo = profs.map(pr => (pr && pr.elo) || 1000);
        // A duel started during the match pays coins and XP but doesn't touch any ranking (Dec 27)
        const late = !!d.meta.late;
        if (profs[0] && profs[1] && !late) {
          const s0 = tot[0] > tot[1] ? 1 : tot[0] < tot[1] ? 0 : 0.5, e0 = 1 / (1 + Math.pow(10, (elo[1] - elo[0]) / 400));
          const ch = Math.round(32 * (s0 - e0));
          profs[0].elo = elo[0] + ch; profs[1].elo = elo[1] - ch;
          profs.forEach((pr, i) => { pr.eloLast = i ? -ch : ch; });
        }
        // Rewards (Dec 16): tier bonus and promotion gift, weekly x2 match, a few gems. Worked out before the profiles are saved (tierTop).
        const fxm = d.meta && d.meta.fx || {}, ko = Date.parse(String(fxm.kickoff || ''));
        let boost = false;
        if (ko && isSaturday(ko) && fxm.apiId) { const dd = await getDotd(redis, parisDay(ko)).catch(() => null); boost = !!(dd && Number(dd.apiId) === Number(fxm.apiId)); }
        const rw = profs.map((pr, i) => {
          if (!pr) return null;
          const t0 = tierOf(elo[i]), t1 = tierOf(pr.elo || elo[i]), base = duelCoins(tot[i]), tierB = Math.round(base * t0.bonus), boostB = boost ? base + tierB : 0;
          let promo = null;
          if (t1.i > (pr.tierTop || 0) && !(gave && i === slot)) { promo = { tier: t1.id, coins: 0, gems: 0 }; for (let k2 = (pr.tierTop || 0) + 1; k2 <= t1.i; k2++) { promo.coins += TIERS[k2].promo.coins; promo.gems += TIERS[k2].promo.gems; } pr.tierTop = t1.i; }
          return { base, tierB, boostB, coins: base + tierB + boostB, gems: 0, res: tot[i] > tot[1 - i] ? 'w' : tot[i] < tot[1 - i] ? 'l' : 'd', elo0: elo[i], elo: pr.elo || elo[i], t0, t1, promo, boost, ...(late ? { late: 1, elo: null, elo0: null } : {}) };
        });
        // XP (season pass + player level, Dec 16): one XP for both, given here so the level is saved with the profile and shown in the pop-up
        // Players from before levels: start their lifetime XP at about 80 per online duel already played (once)
        await Promise.all([0, 1].map(i => profs[i] && profs[i].lvl == null && redis([['SET', 'xp:' + pids[i], String((profs[i].games || 0) * 80), 'NX']]))).catch(() => {});
        // Dec 20: + first online win of the day bonus, + weekly missions (play 3, win 2), all in one XP gift
        const xpRes = await Promise.all([0, 1].map(async i => {
          if (!profs[i] || (gave && i === slot)) return null;
          const won = tot[i] > tot[1 - i];
          let n = XP.finish + (won ? XP.win : tot[i] === tot[1 - i] ? XP.draw : 0);
          const fw = won && await firstWinToday(redis, pids[i]).catch(() => false);
          if (fw) n += XP.firstWin;
          n += await missionTick(redis, pids[i], 'play').catch(() => 0);
          if (won) n += await missionTick(redis, pids[i], 'win').catch(() => 0);
          const r = await addXp(redis, pids[i], n).catch(() => null);
          if (r) r.fw = fw ? XP.firstWin : 0;
          return r;
        }));
        profs.forEach((pr, i) => { if (pr && xpRes[i]) { pr.lvl = xpRes[i].lvl; if (rw[i]) rw[i].xp = xpRes[i]; } });
        // Saved on the profile as it is now, not as it was read above: the phone sends its history at the same moment
        const both = !!(profs[0] && profs[1]) && !late;
        await Promise.all([0, 1].map(async i => {
          const was = profs[i]; if (!was) return;
          const res2 = tot[i] > tot[1 - i] ? 'w' : tot[i] < tot[1 - i] ? 'l' : 'd';
          const pr = profs[i] = await editProfile(redis, pids[i], p => {
            if (both) { p.elo = (p.elo || 1000) + was.eloLast; p.eloLast = was.eloLast; }
            if (was.tierTop) p.tierTop = Math.max(p.tierTop || 0, was.tierTop);
            if (was.lvl != null) p.lvl = Math.max(p.lvl || 0, was.lvl);
            if (late) return;
            p[res2] = (p[res2] || 0) + 1; p.games = (p.games || 0) + 1; p.pts = (p.pts || 0) + tot[i];
            p.streak = res2 === 'w' ? (p.streak || 0) + 1 : 0; p.best = Math.max(p.best || 0, p.streak);
          });
          if (!pr) { rw[i] = null; return; } // account deleted meanwhile
          if (both) cmds.push(['ZADD', 'lb:elo', String(pr.elo), pids[i]]);
          if (!late) cmds.push(['ZADD', 'lb:wins', String(pr.w || 0), pids[i]]);
        }));
        if (profs[0] && profs[1]) cmds.push(['SADD', 'fr:' + pids[0], pids[1]], ['SADD', 'fr:' + pids[1], pids[0]]);
        if (cmds.length) await redis(cmds);
        // Head-to-head record, duel of the day board, country/city rankings, tournament progress (api/_compete.js)
        if (!late) await afterDuel(redis, d.meta, pids, tot, profs, board).catch(() => {});
        // Coins (Dec 7): the points you scored in the duel = the coins you win (accounts only, never negative).
        // Dec 16: + tier bonus, x2 on the weekly boosted match, a few gems (capped per day), one-time promotion gift.
        await Promise.all([0, 1].map(async i => {
          const r = rw[i]; if (!r || (gave && i === slot)) return;
          const day = parisDay(), [had] = await redis([['INCRBY', 'gd:' + pids[i] + ':' + day, String(duelGems(r.res))], ['EXPIRE', 'gd:' + pids[i] + ':' + day, String(2 * 86400)]]);
          r.gems = Math.max(0, Math.min(duelGems(r.res), GEM_DAY - (Number(had) - duelGems(r.res))));
          // Big match: more coins for both, and the object of the evening for the winner. Challenge between friends: for the winner, paid by the game
          if (BIG_PAY[lg]) {
            r.big = BIG_PAY[lg]; r.coins += r.big;
            if (r.res === 'w') { const it = nightItem(parisDay(Date.parse(koAt) || Date.now())), [nw] = await redis([['SADD', 'own:' + pids[i], it]]); if (Number(nw)) r.item = it; }
          }
          if (r.res === 'w' && d.stake && d.stake.st === 'ok') { r.stake = await stakePay(redis, pids[i], d.stake.n, day); r.coins += r.stake; }
          if (r.coins) await addCoins(redis, pids[i], r.coins, 'duel:' + code);
          if (r.gems) await addGems(redis, pids[i], r.gems, 'duel:' + code);
          if (r.promo) { await addCoins(redis, pids[i], r.promo.coins, 'tier:' + r.promo.tier); await addGems(redis, pids[i], r.promo.gems, 'tier:' + r.promo.tier); }
        })).catch(() => {});
        await redis([['SET', k + ':rw', JSON.stringify(rw), 'EX', String(TTL)]]).catch(() => {});
        // Season pass XP, and the referral reward when an invited friend finishes a first online duel (api/_season.js)
        await Promise.all([0, 1].map(async i => { if (!profs[i] || gave) return; await payRef(redis, pids[i], profs[i].name); })).catch(() => {});
      }
    } else if (b.action === 'adx2') {
      // Rewarded ad (Dec 6): after full time, a player who watched an ad gets the coins this duel paid once more, at most AD_DUEL_MAX (_tier.js).
      // Once per player per duel, online 1v1 between two accounts only (the same duels that pay coins).
      // Refused while the optional videos are switched off, which is the default (_control.js)
      const no = await notOn(redis, 'ads'); if (no) return res.status(503).json(no);
      if (d.max > 2 || !me.pid) return res.status(409).json({ error: 'Only online duels pay coins.' });
      const [fv, pa, pb] = await redis([['GET', k + ':final'], ['GET', 'pl:' + (d.p[0] || {}).pid], ['GET', 'pl:' + (d.p[1] || {}).pid]]);
      const fin = fv ? JSON.parse(fv) : null;
      if (!fin || !pa || !pb || d.p[0].pid === d.p[1].pid) return res.status(409).json({ error: 'Only online duels pay coins.' });
      const t = fin.tot, n = adDuel(duelCoins(t[slot]));
      if (!n) return res.status(409).json({ error: 'No coins to double in this duel.', done: true });
      const [ok] = await redis([['SET', k + ':adx:' + slot, '1', 'EX', String(TTL), 'NX']]);
      if (!ok) return res.status(409).json({ error: 'Already doubled.', done: true });
      const coins = await addCoins(redis, me.pid, n, 'ad:' + code);
      return res.status(200).json({ ok: true, n, coins });
    } else if (b.action === 'la') {
      // iPhone Live Activity (Dec 14): a phone with the duel open reports its live duel scores (at most every 20 s).
      // We pass them on by push to the Live Activities of the other phone, and of this one once its app is closed.
      // want:false = nobody else has a Live Activity push address for this duel, so the phone can report less often.
      if (d.max > 2 || !d.p.every(p => p && p.ready)) return res.status(200).json({ ok: true, want: false });
      const tot = (Array.isArray(b.tot) ? b.tot : []).slice(0, 2).map(v => Math.max(-9999, Math.min(9999, Math.round(Number(v) || 0))));
      if (tot.length !== 2) return res.status(400).json({ error: 'Invalid scores.' });
      const [seats, sv, fin] = await redis([['HKEYS', 'la:' + code], ['GET', 'la:' + code + ':st'], ['GET', k + ':final']]);
      const others = (seats || []).filter(x => Number(x) !== slot);
      if (fin) return res.status(200).json({ ok: true, want: false });
      let old = null; try { old = sv ? JSON.parse(sv) : null; } catch (e) {}
      const now = Date.now();
      const st = { tot, min: clean(b.min, 10), score: clean(b.score, 12), live: !!b.live, at: now, sent: (old && old.sent) || 0 };
      const pts = !old || !Array.isArray(old.tot) || old.tot[0] !== tot[0] || old.tot[1] !== tot[1] || old.score !== st.score;
      // Points or goals changed: at most every 30 s. Only the minute: at most every 60 s.
      if (others.length && now - st.sent > (pts ? 30e3 : 60e3)) {
        st.sent = now;
        await laPush(redis, code, { ...st, urgent: pts }, { skip: slot }).catch(() => {});
      }
      await redis([['SET', 'la:' + code + ':st', JSON.stringify(st), 'EX', String(6 * 3600)]]);
      return res.status(200).json({ ok: true, want: others.length > 0 });
    } else if (b.action === 'lead') {
      if (d.ff) return res.status(200).json({ ok: true });
      // A phone saw the leader change in a 2-player duel: tell the new leader (push), at most every 8 minutes per duel.
      // Small leads (under 5 pts) don't count, so passes early in the match don't send a flood.
      if (d.max > 2 || !d.p.every(p => p && p.ready)) return res.status(200).json({ ok: true });
      const tot = (Array.isArray(b.tot) ? b.tot : []).slice(0, 2).map(v => Math.round(Number(v) || 0));
      if (tot.length !== 2 || Math.abs(tot[0] - tot[1]) < 5) return res.status(200).json({ ok: true });
      const s = tot[0] > tot[1] ? 0 : 1;
      const [lv, fin] = await redis([['MGET', k + ':lead', k + ':final']]).then(r => r[0]);
      const L = lv ? JSON.parse(lv) : { s: -1, at: 0 };
      if (fin || L.s === s) return res.status(200).json({ ok: true });
      const quiet = Date.now() - (L.at || 0) < 8 * 60e3;
      await redis([['SET', k + ':lead', JSON.stringify({ s, at: quiet ? L.at : Date.now() }), 'EX', String(TTL)]]);
      if (!quiet) await notify(redis, [d.p[s].pid], 'lead', { a: tot[s], b: tot[1 - s], c: d.p[1 - s].name || '' }, { h: '#duel-' + code }).catch(() => {});
      return res.status(200).json({ ok: true });
    } else if (b.action === 'start') {
      // First phone to open the live match records the starting point; the other phone reuses it.
      if (!d.p.every(p => p && p.ready)) return res.status(409).json({ error: 'Everyone must lock their picks first.' });
      // Normally saved with the last draft pick. The starting stats come from the server's match data, not from the phone.
      const x = await liveMatch(redis, keyOf(d));
      if (!d.start && !x && Date.now() > Date.parse(d.meta.fx.kickoff)) return res.status(409).json(NO_PLAY);
      const start = d.start || startOf(d, x);
      if (!x && !d.start) start.blind = 1;
      await redis([['SET', k + ':start', JSON.stringify(start), 'EX', String(TTL), 'NX']]);
    } else if (b.action === 'power') {
      // Power-ups (double, freeze, passer, wall) and the trades share this list. Sniper ('shot') was removed on Jan 2 (Lukas):
      // no new one, but one already used in a running duel keeps counting (score.js)
      if (b.type === 'shot') return res.status(409).json({ error: 'Sniper is no longer in the game. Choose another power-up.' });
      const type = ['double', 'freeze', 'passer', 'wall', 'swap'].includes(b.type) ? b.type : null;
      if (!type) return res.status(400).json({ error: 'Unknown power-up.' });
      // The server's own match clock (Dec 22): nothing can be dated back to before something that already happened.
      // Power-ups start 3 minutes after the tap, the supersub at once, the half-time trade at 46′.
      const x = await liveMatch(redis, keyOf(d)), mn = minuteNow(x);
      if (mn == null) return res.status(409).json(NO_PLAY);
      const asked = Math.max(0, Math.min(130, Number(b.from) || 0)), from = type !== 'swap' ? Math.max(asked, mn + PW_DELAY) : b.tk === 'sub' ? Math.max(asked, mn) : asked;
      // Trades (Dec 9, Lukas): 3 per player per match, one at a time (a new one only once the last one has started)
      if (type === 'swap') {
        const mine = d.powers.filter(p => p.owner === slot && p.type === 'swap');
        if (mine.length >= MAX_TRADES) return res.status(409).json({ error: 'No trades left.' });
        if (mine.some(p => p.pend)) return res.status(409).json({ error: 'Wait until your last trade has started.' });
        // Half-time trade starts at 46′; the supersub between 75′ and 80′ (the minute the phone saw, a little margin for delay)
        if (!(b.tk === 'ht' ? asked === 46 && mn >= 45 && mn <= 48 : b.tk === 'sub' ? asked >= 75 && asked < 81 && mn >= 74 && from < 82 : false)) return res.status(409).json({ error: 'Trades are only at half-time or between 75′ and 80′.' });
        if (mine.some(p => p.tk === b.tk)) return res.status(409).json({ error: 'You already used this trade.' });
      } else if (d.powers.some(p => p.owner === slot && p.type === type)) return res.status(409).json({ error: 'Already used.' });
      // 2 power-ups per match (the swap doesn't count)
      if (type !== 'swap' && d.powers.filter(p => p.owner === slot && p.type !== 'swap').length >= 2) return res.status(409).json({ error: 'You already used your 2 power-ups.' });
      if (type !== 'swap' && d.powers.some(p => p.owner === slot && p.target === b.target && PW_DUR[p.type] && from < p.from + PW_DUR[p.type] && p.from < from + PW_DUR[type])) return res.status(409).json({ error: 'This player already has a power-up.' });
      // The shootout winner already has ×2 from 46′ to 50′: no power-up until it ends (Lukas, Jan 2)
      if (type !== 'swap' && d.max === 2 && mn < PEN_END) { const pv = penView(d, -1); if (pv && pv.done && pv.winner === slot) return res.status(409).json({ error: 'Your ×2 from the penalties comes first.' }); }
      // Final 10': no new power-ups from the 80th minute (the swap stays allowed)
      if (type !== 'swap' && from >= 80) return res.status(409).json({ error: 'Power-ups are locked in the final 10 minutes.' });
      const okId = v => /^[a-z0-9]{1,24}$/.test(String(v || ''));
      const num = v => Math.max(0, Math.min(999, Math.floor(Number(v) || 0)));
      const snap = o => { const r = {}; if (o && typeof o === 'object') for (const [k2, v] of Object.entries(o).slice(0, 40)) if (/^[a-zA-Z]{1,16}$/.test(k2)) r[k2] = num(v); return r; };
      const p = { owner: slot, type, from, lbl: clean(b.lbl, 8), ord: Math.max(Number(b.ord) || 0, from - 3),
        seen: (Array.isArray(b.seen) ? b.seen : []).slice(0, 300).map(Number), at: Date.now() };
      if (type !== 'swap') { if (!okId(b.target)) return res.status(400).json({ error: 'Invalid player.' }); p.target = b.target; }
      if (type === 'swap') {
        if (!okId(b.out) || !okId(b.in) || b.out === b.in) return res.status(400).json({ error: 'Invalid player.' });
        // The one who comes in must be free, whatever the phone's list says
        if (holders(d, x).some(h => h.includes(b.in))) return res.status(409).json({ error: 'That player is already taken.' });
        Object.assign(p, { tk: b.tk, k: b.k === 1 ? 1 : 0, out: b.out, in: b.in, pend: true, keys: (Array.isArray(b.keys) ? b.keys : []).slice(0, 300).map(x => clean(x, 60)), snapOut: snap(b.snapOut), snapIn: snap(b.snapIn),
          pl: b.pl && typeof b.pl === 'object' ? { id: b.in, team: clean(b.pl.team, 12), name: clean(b.pl.name, 60), pos: clean(b.pl.pos, 4), num: clean(b.pl.num, 3) } : null });
      }
      // Checked again and saved in one step (Dec 14, simulator): two taps or two phones at the same moment
      // could otherwise both pass the checks above and save the same power-up twice, or a 4th trade.
      const [ok] = await redis([['EVAL', POWER_ADD, '1', k + ':powers', String(slot), type, JSON.stringify(p), String(MAX_TRADES), String(TTL), type === 'swap' ? p.tk : '', String(p.from), JSON.stringify(PW_DUR), type === 'swap' ? '"in":"' + p.in + '"' : '-', '"target":"' + p.target + '"']]);
      if (ok !== 'ok') return res.status(409).json({ error: { used: 'Already used.', max: 'You already used your 2 power-ups.', notrades: 'No trades left.', pending: 'Wait until your last trade has started.', kind: 'You already used this trade.', busy: 'This player already has a power-up.', taken: 'That player is already taken.' }[ok] || 'Already used.' });
    } else if (b.action === 'swapsnap') {
      // A trade starts 3 match minutes after it is made (stats arrive late). The first phone that reaches
      // that minute sends the starting stats; later sends are ignored so both phones use the same numbers.
      const owner = Number(b.owner);
      const ord = Number(b.ord);
      let idx = d.powers.findIndex(p => p.type === 'swap' && p.owner === owner && p.pend && (!Number.isFinite(ord) || !b.ord || p.ord === ord));
      if (idx < 0) idx = d.powers.findIndex(p => p.type === 'swap' && p.owner === owner && p.pend);
      if (idx >= 0) {
        const num = v => Math.max(0, Math.min(999, Math.floor(Number(v) || 0)));
        const snap = o => { const r = {}; if (o && typeof o === 'object') for (const [k2, v] of Object.entries(o).slice(0, 40)) if (/^[a-zA-Z]{1,16}$/.test(k2)) r[k2] = num(v); return r; };
        const p = { ...d.powers[idx], pend: false, keys: (Array.isArray(b.keys) ? b.keys : []).slice(0, 300).map(x => clean(x, 60)), snapOut: snap(b.snapOut), snapIn: snap(b.snapIn), lbl2: clean(b.lbl2, 8) };
        await redis([['LSET', k + ':powers', String(idx), JSON.stringify(p)]]);
      }
    } else if (b.action === 'reward') {
      // Nothing to change: the reward of this seat is added to the answer below
    } else if (b.action === 'pen') {
      const other = d.p[1 - slot];
      if (!me.ready || !other || !other.ready) return res.status(409).json({ error: 'The duel has not started.' });
      if (d.pen[slot]) return res.status(409).json({ error: 'You already took your penalties.' });
      const o = d.pen[1 - slot];
      // At half-time only (a little margin for a shootout started just before the 2nd half): not once the 46′-50′ points are known
      const mn = minuteNow(await liveMatch(redis, keyOf(d)));
      if (mn == null || mn < 45) return res.status(409).json(NO_PLAY);
      if (mn > 49) return res.status(409).json({ error: 'Too late: the 2 minutes are over.' });
      if (o && Date.now() - o.at > PEN_MS) return res.status(409).json({ error: 'Too late: the 2 minutes are over.' });
      const g = Math.max(0, Math.min(5, Math.floor(Number(b.goals) || 0)));
      await redis([['SET', k + ':pen:' + slot, JSON.stringify({ g, at: Date.now() }), 'EX', String(TTL), 'NX']]);
    } else {
      return res.status(400).json({ error: 'Unknown action.' });
    }
    const d3 = await load(code);
    const st3 = view(d3, slot); if (seat.seatTok) st3.seatTok = seat.seatTok;
    // End-of-game pop-up (Dec 16): what this duel paid this seat. The other phone may ask before it's written: it asks again.
    if (['final', 'forfeit', 'reward'].includes(b.action)) { const [rv] = await redis([['GET', k + ':rw']]); let r = null; try { r = rv ? JSON.parse(rv)[slot] || null : null; } catch (e) {} return res.status(200).json({ state: st3, reward: r, rwDone: !!rv }); }
    return res.status(200).json({ state: st3 });
  } catch (e) {
    if (!(e instanceof SyntaxError)) await trouble(redis, act === 'say' ? 'chat' : 'duel', (act ? act + ': ' : '') + ((e && e.message) || e)); // email if it keeps happening (_health.js)
    return res.status(502).json({ error: 'The duel server had a problem. Try again in a moment.', detail: String((e && e.message) || e).slice(0, 120) });
  }
}
