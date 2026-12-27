// Ranked tiers and duel rewards (Dec 16, Lukas). Shared by api/duel.js ('final'), api/compete.js and the app (same table in index.html TIERS).
//
// Tiers sit on top of the Elo (start 1000, K 32, online 1v1 between accounts only):
//   Bronze III 0-1049 (everyone starts here), II 1050, I 1100 · Silver III 1150, II 1200, I 1250 · Gold III 1300, II 1350, I 1400
//   Platinum III 1450, II 1500, I 1550 · Diamond 1600+
// A higher tier pays a small bonus on the coins of each online duel (Silver +5%, Gold +10%, Platinum +15%, Diamond +20%).
// The first time an account reaches Silver, Gold, Platinum or Diamond it gets a one-time promotion gift (profile tierTop).
//
// What one online duel pays (between two accounts), shown in the end-of-game pop-up:
//   coins = points scored (never negative) + tier bonus, then x2 if it's the weekly boosted match (Saturday's duel of the day; off while DOTD is false in api/_compete.js)
//   gems  = 2 for a win, 1 for a draw or a loss, at most GEM_DAY a day (gd:<pid>:<Paris day>)
// Keys: duel:<code>:rw  JSON [reward of seat 0, reward of seat 1], so both phones show the same pop-up (3 days, like the duel)
//       gd:<pid>:<day>  gems from duels today (2 days)
export const TIERS = [
  { id: 'bronze', min: 0, div: 50, bonus: 0, promo: null },
  { id: 'silver', min: 1150, div: 50, bonus: 0.05, promo: { coins: 200, gems: 5 } },
  { id: 'gold', min: 1300, div: 50, bonus: 0.10, promo: { coins: 400, gems: 10 } },
  { id: 'platinum', min: 1450, div: 50, bonus: 0.15, promo: { coins: 700, gems: 15 } },
  { id: 'diamond', min: 1600, div: 0, bonus: 0.20, promo: { coins: 1000, gems: 25 } },
];
// {i: tier index, id, d: division 3..1 (0 for Diamond), lo, hi: Elo range of this division (hi null at the top), bonus}
// Bronze divisions count from 1000 (the start), so a new player is at the very bottom of Bronze III; below 1000 stays Bronze III.
export function tierOf(elo) {
  elo = Math.round(Number(elo) || 1000);
  let i = 0; for (let k = 0; k < TIERS.length; k++) if (elo >= TIERS[k].min) i = k;
  const t = TIERS[i];
  if (!t.div) return { i, id: t.id, d: 0, lo: t.min, hi: null, bonus: t.bonus };
  const from = i === 0 ? 1000 : t.min, k = Math.max(0, Math.min(2, Math.floor((elo - from) / t.div))), lo = from + k * t.div;
  return { i, id: t.id, d: 3 - k, lo, hi: lo + t.div, bonus: t.bonus };
}
export const GEM_DAY = 6;
// Optional video after a duel (Dec 27): the coins of the duel once more, at most this many. Without the cap one video paid 163 coins on average,
// about 0.50 EUR of gems for a video that earns us around a cent, and nobody would ever need to buy.
export const AD_DUEL_MAX = 60;
export const adDuel = n => Math.min(AD_DUEL_MAX, Math.max(0, n));
export const duelGems = res => res === 'w' ? 2 : 1;
// Saturday's duel of the day is the weekly x2 coins match
export const isSaturday = t => new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', weekday: 'short' }).format(new Date(t)) === 'Sat';
