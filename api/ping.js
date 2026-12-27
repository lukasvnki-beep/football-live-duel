// Anonymous usage stats + crash alerts (Dec 5).
//
// POST {e:[...]}   usage events from the app, in one small batch:
//   ['open', platform, lang]   the app was opened (one per launch)
//   ['v', view]                a screen was seen (once per screen per launch)
//   ['on', n, 'd']            the app is open on screen, every 4 minutes. n = a random number made at each launch, never saved on the phone; 'd' = in a live duel
//   ['on', n, 'd' or '', match, kickoff]  the same with a duel against the computer going on: counted per match on the admin page (cpuCmds)
//   With 'on', a signed-in phone also sends who:{id,token}: its username shows on the admin page while it is here (api/_kpi.js). Kept apart from
//   everything else, 15 minutes at most. Bots and our own checks are not counted at all.
//   ['t', {part: seconds}, v, d]  time on screen since the last message, per part of the app (api/_kpi.js PARTS); v = 1 for a new visit (opened, or back
//                              after 5 minutes away), d = 1 the first time this launch reports that day. With d, a signed-in phone sends u = account id:
//                              only a hash of it with the daily secret is used, so one person on Wi-Fi then 4G counts once. Never saved.
//   ['s', link]                the app was opened with one of our tracking links (api/_links.js)
//   ['f', step]                a funnel step was reached (once per step per launch)
// No cookie, no device id, nothing about the person is stored with the statistics. Daily visitors are counted with a
// HyperLogLog of sha256(daily secret salt + IP + browser), so the same phone can't be followed from one day to the next,
// and the IP itself is never saved. Everything expires after 120 days.
//
// GET               version of the site, switched-off features and message to players (api/_control.js), kept 15 s by the host for everybody
//
// POST {err:{m, s, l, c, k, v}}  a crash in the app (message, file, line, column, stack, screen).
//   Saved in Redis list `errs` (last 200) and counted per kind; the first time a kind of error shows up in 24 h,
//   an email goes to GMAIL_USER (at most 12 emails a day in total). No player name or email is sent.
//
// Keys: st:<day>:uv (HLL visitors) st:<day>:open (hash platform -> launches) st:<day>:v (hash view -> count)
//       st:<day>:cc (hash country -> launches: the host works the country out from the connection, country only, the IP is not kept)
//       live (who is here now, by country: api/_kpi.js)
//       on:<5-minute slot> (HLL, how many phones have the app open, kept 26 h)
//       st:<day>:f (hash step -> count) st:<day>:lang  errs (list) errn:<day> (hash kind -> count) errm:<kind> (mail sent)
import crypto from 'node:crypto';
import { publicControl } from './_control.js';
import { clickCmds } from './_links.js';
import { cpuCmds, cpuOf, isBot, liveCmds, okCC, personCmds, timeCmds, whoCmds } from './_kpi.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const GMAIL_USER = (process.env.GMAIL_USER || '').trim(), GMAIL_PASS = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
const PREVIEW = process.env.VERCEL_ENV !== 'production';
const KEEP = 120 * 86400;
const MAIL_PER_DAY = 12;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const parisDay = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
const okName = s => typeof s === 'string' && /^[a-z0-9_]{1,24}$/.test(s);
export const STEPS = ['open', 'intro', 'intro_done', 'match', 'mode', 'draft', 'live', 'result', 'signin', 'tut_start', 'tut_done', 'online', 'seek'];
export const onSlot = (t = Date.now()) => 'on:' + Math.floor(t / 300e3);
const PLATFORMS = ['ios', 'android', 'pwa', 'web'];
const LANGS = ['en', 'fr', 'es', 'de', 'it', 'other'];

// Small per-instance limits so one phone (or a bot) can't flood the counters or the inbox.
const hits = new Map();
function limited(k, max) {
  const now = Date.now(); let v = hits.get(k);
  if (!v || now - v.t > 600e3) { v = { t: now, n: 0 }; hits.set(k, v); }
  v.n++; if (hits.size > 5000) hits.clear();
  return v.n > max;
}

async function mailError(e, n) {
  if (!GMAIL_USER || !GMAIL_PASS) return;
  const { default: nodemailer } = await import('nodemailer');
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS } });
  await t.sendMail({ from: `"Football Live Duel" <${GMAIL_USER}>`, to: GMAIL_USER, subject: `⚠️ App crash: ${e.m.slice(0, 80)}`,
    text: `A player's app hit an error${PREVIEW ? ' (preview site)' : ''}.\n\nError: ${e.m}\nWhere: ${e.s || '?'} line ${e.l || '?'}:${e.c || '?'}\nScreen: ${e.v || '?'}\nApp: ${e.p || '?'} · ${e.ua || '?'}\nSeen ${n} time(s) today.\n\n${e.k ? 'Details:\n' + e.k + '\n\n' : ''}All recent errors: https://football-live-duel.vercel.app/admin.html\n(You get at most one email per kind of error per day.)\n` });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  // GET: which version of the site is live (the iPhone app reloads itself when a new one comes out)
  if (req.method === 'GET') {
    const c = URL_ && TOKEN ? await publicControl(redis) : { off: [], on: [], msg: null };
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15');
    return res.status(200).json({ v: String(process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || 'dev').slice(0, 12), ...c });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!URL_ || !TOKEN) return res.status(204).end();
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const ua = String(req.headers['user-agent'] || '').slice(0, 300);
    const day = parisDay();

    if (b.err && typeof b.err === 'object') {
      if (limited('e:' + ip, 20)) return res.status(204).end();
      // Data minimisation: an error text could in rare cases contain an email or a sign-in key; mask them before saving or mailing
      const s = (x, n) => String(x == null ? '' : x).slice(0, n).replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi, '[email]').replace(/\b[a-f0-9]{32,}\b/gi, '[key]').replace(/([?&#](?:token|code|key|id)=)[^&\s]+/gi, '$1…');
      const e = { m: s(b.err.m, 300), s: s(b.err.s, 120).replace(/^https?:\/\/[^/]+/, ''), l: Number(b.err.l) || 0, c: Number(b.err.c) || 0, k: s(b.err.k, 1200), v: s(b.err.v, 24), p: s(b.err.p, 10),
        ua: ua.replace(/\s*\(KHTML, like Gecko\)/, '').slice(0, 160), at: Date.now() };
      if (!e.m) return res.status(204).end();
      const kind = sha(e.m + '|' + e.s + '|' + e.l).slice(0, 16);
      e.kind = kind;
      const [, , n, fresh, mails] = await redis([
        ['LPUSH', 'errs', JSON.stringify(e)], ['LTRIM', 'errs', '0', '199'],
        ['HINCRBY', 'errn:' + day, kind, '1'],
        ['SET', 'errm:' + kind, '1', 'EX', '86400', 'NX'],
        ['INCR', 'errmail:' + day],
      ]);
      await redis([['EXPIRE', 'errn:' + day, String(KEEP)], ['EXPIRE', 'errmail:' + day, '172800']]);
      if (fresh === 'OK' && mails <= MAIL_PER_DAY) await mailError(e, n).catch(x => console.error('error mail failed', x && x.message));
      return res.status(204).end();
    }

    if (isBot(ua)) return res.status(204).end();
    const ev = Array.isArray(b.e) ? b.e.slice(0, 40) : [];
    const light = ev.length <= 2 && ev.every(x => x && (x[0] === 'on' || x[0] === 't')); // nothing but "still here" and its time: no need to touch the day's counters
    if (!ev.length || (light ? limited('o:' + ip, 2000) : limited('s:' + ip, 120))) return res.status(204).end();
    const k = 'st:' + day + ':';
    const cmds = []; let who = false, time = false, src = false, salt = null;
    const secret = async () => salt || (salt = (await redis([['SET', 'st:salt:' + day, crypto.randomBytes(16).toString('hex'), 'EX', '93600', 'NX'], ['GET', 'st:salt:' + day]]))[1]);
    for (const x of ev) {
      if (!Array.isArray(x)) continue;
      if (x[0] === 'open') {
        const plat = PLATFORMS.includes(x[1]) ? x[1] : 'web', lang = LANGS.includes(x[2]) ? x[2] : 'other';
        const sv = await secret();
        cmds.push(['PFADD', k + 'uv', sha(sv + ip + ua).slice(0, 20)], ['HINCRBY', k + 'open', plat, '1'], ['HINCRBY', k + 'lang', lang, '1'], ['HINCRBY', k + 'cc', okCC(req.headers['x-vercel-ip-country']), '1'], ['HINCRBY', k + 'f', 'open', '1']);
      } else if (x[0] === 'on') {
        if (/^[a-z0-9]{6,12}$/.test(String(x[1]))) { const s = onSlot(); cmds.push(['PFADD', s, String(x[1])], ['EXPIRE', s, '93600'], ...liveCmds(req.headers['x-vercel-ip-country'], x[2] === 'd', String(x[1])));
          const cpu = cpuOf(x); let mine = [];
          if (b.who && !who) { who = true; mine = await whoCmds(redis, req.headers['x-vercel-ip-country'], x[2] === 'd', b.who.id, b.who.token, cpu); }
          cmds.push(...(mine.length || !cpu ? mine : cpuCmds(cpu, '~' + x[1]))); }
      } else if (x[0] === 't') {
        if (time) continue; time = true; // one per message
        const c = timeCmds(x[1], x[2]); cmds.push(...c);
        if (c.length && x[3] === 1) cmds.push(...personCmds(sha(await secret() + (/^[a-z0-9]{8}$/.test(String(b.u)) ? 'acct' + b.u : ip + ua)).slice(0, 20)));
      } else if (x[0] === 's') { if (!src) { src = true; cmds.push(...await clickCmds(redis, x[1])); }
      } else if (x[0] === 'v' && okName(x[1])) cmds.push(['HINCRBY', k + 'v', x[1], '1']);
      else if (x[0] === 'f' && STEPS.includes(x[1]) && x[1] !== 'open') cmds.push(['HINCRBY', k + 'f', x[1], '1']);
    }
    if (light) { if (cmds.length) await redis(cmds); }
    else if (cmds.length) {
      ['uv', 'open', 'lang', 'cc', 'v', 'f'].forEach(s => cmds.push(['EXPIRE', k + s, String(KEEP)]));
      await redis(cmds);
    }
    return res.status(204).end();
  } catch (e) {
    console.error('ping', e && e.message);
    return res.status(204).end();
  }
}
