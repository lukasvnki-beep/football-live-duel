// Coin wallet shared by the whole app (agreed with the avatar/shop work): one balance per account.
//   coins:<pid>    integer balance (INCRBY, no expiry). Kept apart from pl:<pid> so profile rewrites can't lose coins.
//   coinlog:<pid>  last 50 movements, newest first: {n, why, at}
// Coins are earned by playing and spent on cosmetics only. They have no real-world value and can't be cashed out.
export async function addCoins(redis, pid, n, why) {
  n = Math.round(Number(n) || 0);
  if (!pid || !n) return null;
  const [bal] = await redis([
    ['INCRBY', 'coins:' + pid, String(n)],
    ['LPUSH', 'coinlog:' + pid, JSON.stringify({ n, why: String(why || '').slice(0, 60), at: Date.now() })],
    ['LTRIM', 'coinlog:' + pid, '0', '49'],
  ]);
  return Number(bal) || 0;
}
