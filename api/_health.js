// Match health (Dec 25, Lukas): an email when the live stats or the chat stop working during a match.
// There is no timer: the checks run on the requests of the phones that are playing. So a match nobody watches is not checked,
// and if the whole site is down nothing here can say so.
//   Stats: api/football.js calls sawMatch() with each fresh answer and matchFail() when API-Football doesn't answer.
//   Chat and duels: api/duel.js calls trouble() on an error, api/_live.js when the instant line fails.
// Each problem gives one email, and one more when the stats are back. 20 emails a day at most. Nothing here may break the game.
//
// Keys: hl:m:<id>   what the last answer looked like {t, st, el, ex, seen, sig, sigAt, clk, clkAt, bad}   hl:now  sorted set of the matches seen
//       hl:f:<id>   first failed answer since the last good one
//       hl:al:<what> already told (hl:al:api holds the match id, * = every match)
//       hl:c:<kind>  times of the last errors      hl:log  last 40 alerts for the admin page      hl:mail:<day>  emails sent
import crypto from 'node:crypto';
import { totals } from './_tl.js';
import { NS } from './_control.js';

const MIN = 60e3, K = NS + 'hl:';
export const CLOCK_MS = 8 * MIN, STATS_MS = 12 * MIN, FAIL_MS = 170e3, GAP_MS = 3 * MIN, QUOTA_LOW = 500;
const PLAY = new Set(['1H', '2H', 'ET', 'LIVE']);
const ENDS = new Set([45, 90, 105, 120]); // added time: the clock often stays on the last minute
const GMAIL_USER = (process.env.GMAIL_USER || '').trim(), GMAIL_PASS = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
export const mailOn = () => !!(GMAIL_USER && GMAIL_PASS);
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const parisDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });

export async function sendMail(subject, text) {
  if (!mailOn()) return false;
  const { default: nodemailer } = await import('nodemailer');
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS }, connectionTimeout: 8000, socketTimeout: 8000 });
  await t.sendMail({ from: `"Football Live Duel" <${GMAIL_USER}>`, to: GMAIL_USER, subject: (NS ? '[preview] ' : '') + subject, text: text + '\n\nAdmin : https://football-live-duel.vercel.app/admin.html (onglet Santé, et Urgence pour couper une fonction)\n' });
  return true;
}
// Write it in the admin list and send the email
async function tell(redis, ok, title, text) {
  const r = await redis([['LPUSH', K + 'log', JSON.stringify({ at: Date.now(), ok: ok ? 1 : 0, title, text })], ['LTRIM', K + 'log', '0', '39'], ['INCR', K + 'mail:' + parisDay()], ['EXPIRE', K + 'mail:' + parisDay(), '172800']]);
  if (Number(r[2]) <= 20) await sendMail((ok ? '✅ ' : '🚨 ') + title, text).catch(e => console.error('health mail failed', e && e.message));
}
async function alarm(redis, what, title, text, { value = '1', ttl = 3 * 3600 } = {}) {
  const [first] = await redis([['SET', K + 'al:' + what, value, 'NX', 'EX', String(ttl)]]);
  if (first === 'OK') await tell(redis, false, title, text);
}

// ---------- Stats ----------
const mins = ms => Math.round(ms / MIN);
export async function sawMatch(redis, id, x, left) {
  try {
    const s = x && x.fixture && x.fixture.status; if (!s) return;
    const now = Date.now(), [v, , api] = await redis([['GET', K + 'm:' + id], ['DEL', K + 'f:' + id], ['GET', K + 'al:api']]);
    const p = json(v), play = PLAY.has(s.short), title = x.teams.home.name + ' – ' + x.teams.away.name;
    const sig = crypto.createHash('sha1').update((x.players || []).flatMap(t => (t.players || []).map(q => (q.player && q.player.id) + ':' + totals(q.statistics))).join()).digest('hex').slice(0, 12);
    const clk = s.short + s.elapsed + '+' + (s.extra || 0);
    // Nobody was watching for a while, or play was stopped (half-time…): start counting again
    const going = p && play && PLAY.has(p.st) && now - p.seen < GAP_MS;
    const m = { t: title, st: s.short, el: s.elapsed || 0, ex: s.extra || 0, seen: now, sig, clk, sigAt: going && p.sig === sig ? p.sigAt : now, clkAt: going && p.clk === clk ? p.clkAt : now, bad: (p && p.bad) || '' };
    const moved = p && (p.sig !== sig || p.clk !== clk), over = !play && m.bad;
    let say = null;
    if (m.bad && (over || (m.bad === 'clock' ? moved : p.sig !== sig))) { m.bad = ''; say = over && !moved ? null : [true, 'Stats revenues : ' + title, `Les données de ${title} bougent de nouveau (${m.el}′).`]; }
    else if (play && !m.bad) {
      if (now - m.clkAt >= CLOCK_MS && !ENDS.has(m.el)) { m.bad = 'clock'; say = [false, 'Match bloqué : ' + title, `La minute de ${title} est arrêtée à ${m.el}′ depuis ${mins(now - m.clkAt)} min. API-Football répond, mais n'envoie plus rien de nouveau. Les points des duels n'avancent plus.`]; }
      else if (now - m.sigAt >= STATS_MS) { m.bad = 'stats'; say = [false, 'Stats bloquées : ' + title, `Aucune stat de joueur n'a changé dans ${title} depuis ${mins(now - m.sigAt)} min (${m.el}′ de jeu). API-Football répond, mais les passes, tirs et tacles n'avancent plus. Souvent ils arrivent ensuite d'un coup.`]; }
    }
    const cmds = [['SET', K + 'm:' + id, JSON.stringify(m), 'EX', '10800'], ['ZADD', K + 'now', String(now), String(id)], ['ZREMRANGEBYSCORE', K + 'now', '-inf', String(now - 3 * 3600e3)], ['EXPIRE', K + 'now', '10800']];
    const back = api === '*' || api === String(id); if (back) cmds.push(['DEL', K + 'al:api']);
    const r = await redis(cmds);
    if (back && Number(r[4])) await tell(redis, true, 'API-Football répond de nouveau', `Les données des matchs arrivent à nouveau (${title}).`);
    // One email even if two answers came at the same moment
    if (say) { const [one] = await redis([['SET', K + 'al:m:' + id + ':' + (say[0] ? 'ok' : m.bad), '1', 'NX', 'EX', '600']]); if (one === 'OK') await tell(redis, ...say); }
    if (left != null && left < QUOTA_LOW) await alarm(redis, 'quota', 'Bientôt plus de requêtes API-Football', `Il reste ${left} requêtes pour aujourd'hui. À zéro, les stats s'arrêtent jusqu'à demain.`, { ttl: 20 * 3600 });
  } catch (e) { console.error('health', e && e.message); }
}
// API-Football did not answer for this match. account = refused by API-Football (suspended, key): told at once, for every match
export async function matchFail(redis, id, why, account) {
  try {
    const now = Date.now(), k = K + 'f:' + id;
    const [, first, v] = await redis([['SET', k, String(now), 'NX', 'EX', '900'], ['GET', k], ['GET', K + 'm:' + id]]);
    if (!account && now - Number(first || now) < FAIL_MS) return;
    const t = (json(v) || {}).t || 'le match ' + id;
    await alarm(redis, 'api', account ? 'API-Football refuse notre compte' : 'Plus de stats : ' + t,
      (account ? 'API-Football refuse de répondre : compte suspendu, abonnement ou clé. Regarde ton compte sur dashboard.api-football.com. Aucun match n\'a de données.' : `API-Football ne répond plus pour ${t} depuis ${Math.max(1, mins(now - Number(first)))} min.`) + `\n\nDétail : ${String(why || '?').slice(0, 200)}`, { value: account ? '*' : String(id) });
  } catch (e) { console.error('health', e && e.message); }
}

// ---------- Chat and duels ----------
const KINDS = {
  chat: ['Le chat ne marche plus', 'Des messages ou des emotes n\'ont pas pu être envoyés.'],
  duel: ['Le serveur des duels a un problème', 'Des téléphones n\'ont pas pu lire ou mettre à jour leur duel.'],
  line: ['Le chat instantané est coupé', 'Le serveur Hetzner du chat ne répond plus. Les messages passent encore, mais avec quelques secondes de retard.'],
  db: ['La base de données ne répond plus', 'Les duels, le chat et les comptes sont bloqués. Regarde Upstash dans Vercel > Storage.'],
};
const TIMES = 3; // errors in 5 minutes before an email
let local = [];  // counted here when the database itself is down
export async function trouble(redis, kind, why) {
  const now = Date.now(), more = `\n\nDétail : ${String(why || '?').slice(0, 200)}`;
  try {
    // The times of the last errors: a true 5 minutes back from now, wherever the clock is
    const k = K + 'c:' + kind, [, , , first] = await redis([['LPUSH', k, String(now)], ['LTRIM', k, '0', String(TIMES - 1)], ['EXPIRE', k, '600'], ['LINDEX', k, String(TIMES - 1)]]);
    if (first && now - Number(first) < 5 * MIN) await alarm(redis, kind, KINDS[kind][0], KINDS[kind][1] + ` ${TIMES} erreurs en moins de 5 minutes.` + more, { ttl: 3600 });
  } catch (e) {
    local = [now, ...local].slice(0, TIMES);
    if (local.length < TIMES || now - local[TIMES - 1] >= 5 * MIN || now - (trouble.told || 0) < 3600e3) return;
    trouble.told = now;
    await sendMail('🚨 ' + KINDS.db[0], KINDS.db[1] + more).catch(x => console.error('health mail failed', x && x.message));
  }
}

// ---------- Admin page ----------
export async function healthReport(redis, lineUrl) {
  const t0 = Date.now(), [ids, log, col] = await redis([['ZRANGE', K + 'now', '0', '-1'], ['LRANGE', K + 'log', '0', '39'], ['GET', (NS ? 'pv:' : '') + 'col:at']]), db = Date.now() - t0;
  const ms = ids && ids.length ? (await redis([['MGET', ...ids.map(i => K + 'm:' + i)]]))[0] : [];
  const matches = ms.map((v, i) => { const m = json(v); return m && { id: ids[i], t: m.t, st: m.st, el: m.el, ex: m.ex, seen: m.seen, sigAt: m.sigAt, clkAt: m.clkAt, play: PLAY.has(m.st), bad: m.bad }; }).filter(Boolean).sort((a, b) => b.play - a.play || b.seen - a.seen);
  let line = null; // null = not set up here
  if (lineUrl) try { const r = await fetch(lineUrl, { signal: AbortSignal.timeout(3000) }), b = await r.json(); line = { ok: !!(r.ok && b.ok), n: Number(b.n) || 0 }; } catch (e) { line = { ok: false, n: 0 }; }
  return { now: Date.now(), matches, log: (log || []).map(json).filter(Boolean), line, db, col: json(col), mail: mailOn() };
}
