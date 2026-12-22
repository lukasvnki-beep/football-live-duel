// Final match data, frozen once (Dec 21, Lukas): API-Football keeps correcting player stats after full time, so two
// phones finishing a few minutes apart got different scores (223-140 and 227-142 for the same duel).
// The first full-time answer is kept in Redis (fxf:<fixture id>) and every phone gets that same copy from then on.
import { tlUpdate } from './_tl.js';

const FINAL = new Set(['FT', 'AET', 'PEN']);
const TTL = String(4 * 86400); // longer than a duel lives (3 days)

export const isFinal = x => {
  // Both teams' player stats must be there, and the match can't have ended 90 min after kickoff (a glitch in the feed)
  return isOver(x) && (x.players || []).length === 2 && x.players.every(t => (t.players || []).length);
};
const isOver = x => {
  const st = x && x.fixture && x.fixture.status, ko = Date.parse(x && x.fixture && x.fixture.date);
  return !!st && FINAL.has(st.short) && !(Date.now() - ko < 95 * 60e3);
};
// Some matches never get player stats. The server needs the kept copy to work out the duel scores (Dec 22), so
// 10 minutes after full time the match is kept as it is.
export async function overLong(redis, id, x) {
  if (!isOver(x)) return false;
  const [, at] = await redis([['SET', 'fte:' + id, String(Date.now()), 'EX', TTL, 'NX'], ['GET', 'fte:' + id]]);
  return Date.now() - Number(at) > 10 * 60e3;
}
export async function frozenFixture(redis, id) {
  const [v] = await redis([['GET', 'fxf:' + id]]);
  return v ? JSON.parse(v) : null;
}
// x just came from API-Football. Returns the copy every phone must use: x itself, or the one another call kept first.
export async function freezeFixture(redis, id, x) {
  const [raw] = await redis([['GET', 'tl:' + id]]);
  const tl = raw ? JSON.parse(raw) : {};
  tlUpdate(tl, x);                      // the last stat changes are part of the frozen timeline
  const y = { ...x, tl: tl.log || {} };
  const [, v] = await redis([['SET', 'fxf:' + id, JSON.stringify(y), 'EX', TTL, 'NX'], ['GET', 'fxf:' + id]]);
  return v ? JSON.parse(v) : y;
}
