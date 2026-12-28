// Admin page data (admin.html), protected by the admin key (api/_admin.js).
// POST {key, action:'overview', days}  usage stats per day (api/ping.js) + recent crashes
// POST {key, action:'online'}          phones with the app open now (last 5 to 10 min) and today's highest number
// POST {key, action:'live'}            the world map: phones with the app open now, by country (api/_kpi.js)
// POST {key, action:'kpi', days}       who comes back, who plays, invites, coins, countries (api/_kpi.js)
// POST {key, action:'creators'}        creator codes with their sign-ups; action:'creator' {code,name,skin,on} saves one
// POST {key, action:'links'}           tracking links with their numbers; action:'link' {name,code} makes one, {slug,del} deletes one (api/_links.js)
// POST {key, action:'health'}          matches being played, chat line, last alerts; action:'healthmail' sends a test email (api/_health.js)
// POST {key, action:'control'}         emergency switches and message to players; 'switch' {k,off}, 'message' {t,live,hours} or {stop} (api/_control.js)
// POST {key, action:'kits'}            shirt colours chosen by hand; 'kit' {id, ko, k:[home, away]} sets a match (api/_control.js); 'kitsm' {id} what Sportmonks says of its colours (api/_sm.js)
// POST {key, action:'duels'}           matches with online duels going on; 'matchduels' {k, page, st, q} the duels of one match, 50 at a time; 'duelsay' {code or k (match), t, rid} writes in their chat (api/_duels.js)
// POST {key, action:'reports'}         last 100 chat reports (api/duel.js)
// POST {key, action:'players'}         every player profile with coins, Elo (newest first, 1000 accounts and 1000 guests max)
// POST {key, action:'gift', pid, cur:'coins'|'gems', n, rid}  gives coins or gems (n under zero takes back); action:'gifts' lists the last ones (api/_gifts.js)
// POST {key, action:'prem', pid, op:'get'|'give'|'take', n}  premium pass of the season for this player, n months
// POST {key, action:'newsletter'}      players who ticked "news and offers by email": email, name, language, date, unsubscribe link
// POST {key, action:'resetname', pid}  moderation: replace a reported username with a neutral one (the player picks a new one)
// POST {key, action:'src…'}            API-Football / Sportmonks comparison (api/_rec.js): srcday {date}, srcrec {id}, srcdel {id},
//                                      srcreport {id}, srccheck {id} (finished match), srcset {id, src} (source of a match's duels)
import { adminOk } from './_admin.js';
import { unsubLink } from './account.js';
import { onSlot } from './ping.js';
import { kpiReport, liveNow } from './_kpi.js';
import { listCreators, saveCreator } from './_creators.js';
import { adminControl, setSwitch, setMessage, setKits, kitsNow } from './_control.js';
import { listLinks, saveLink } from './_links.js';
import { healthReport, mailOn, sendMail } from './_health.js';
import { liveHealthUrl } from './_live.js';
import { giveGift, givePremium, listGifts } from './_gifts.js';
import { liveDuels, matchDuels, adminSay } from './_duels.js';
import { setUname } from './_uname.js';
import { editProfile } from './_profile.js';
import { SM_DUELS, smKey, chooseSource, colorsIn, findMatch, smGet } from './_sm.js';
import { afGet, recAdd, recDel, recList, recReport, recSums, compareNow } from './_rec.js';
import crypto from 'node:crypto';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const parisDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
const obj = a => { const o = {}; for (let i = 0; a && i < a.length; i += 2) o[a[i]] = Number(a[i + 1]) || 0; return o; };
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };

// Does Sportmonks know the shirt colours of this match? Its documentation doesn't say, so whatever it has is looked at (Dec 26)
async function smKits(id) {
  if (!smKey() || !/^\d{1,9}$/.test(id)) return { k: null };
  const [x] = await afGet('fixtures?id=' + id), m = x && await findMatch(x); if (!m) return { k: null };
  const d = (await smGet('fixtures/' + m.id, { include: 'participants;metadata.type' })).data || {};
  return { k: colorsIn(d), types: (d.metadata || []).map(t => (t.type && (t.type.code || t.type.name)) || t.type_id) };
}

const fails = new Map();
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Not set up yet.' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const f = fails.get(ip) || { n: 0, t: 0 };
  if (f.n >= 10 && Date.now() - f.t < 3600e3) return res.status(429).json({ error: 'Too many tries. Try again later.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (!adminOk(b.key)) { fails.set(ip, { n: f.n + 1, t: Date.now() }); return res.status(403).json({ error: 'Wrong key.' }); }

    if (b.action === 'overview') {
      const n = Math.min(60, Math.max(1, Number(b.days) || 14));
      const days = Array.from({ length: n }, (_, i) => parisDay(Date.now() - i * 86400e3));
      const cmds = [];
      days.forEach(d => { const k = 'st:' + d + ':'; cmds.push(['PFCOUNT', k + 'uv'], ['HGETALL', k + 'open'], ['HGETALL', k + 'lang'], ['HGETALL', k + 'v'], ['HGETALL', k + 'f'], ['HGETALL', 'errn:' + d]); });
      cmds.push(['LRANGE', 'errs', '0', '99']);
      const out = await redis(cmds);
      const per = days.map((d, i) => { const o = out.slice(i * 6, i * 6 + 6); return { day: d, visitors: Number(o[0]) || 0, opens: obj(o[1]), lang: obj(o[2]), views: obj(o[3]), funnel: obj(o[4]), errors: obj(o[5]) }; });
      return res.status(200).json({ days: per, errs: (out[out.length - 1] || []).map(json).filter(Boolean) });
    }

    if (b.action === 'live') return res.status(200).json(await liveNow(redis));
    if (b.action === 'kpi') return res.status(200).json(await kpiReport(redis, Math.min(60, Math.max(7, Number(b.days) || 30))));
    if (b.action === 'online') {
      const now = Date.now(), day = parisDay(now), slots = [];
      for (let t = now - 300e3; t > now - 86400e3 && parisDay(t) === day; t -= 300e3) slots.push(onSlot(t));
      const [live, ...past] = await redis([['PFCOUNT', onSlot(now), onSlot(now - 300e3)], ...slots.map(s => ['PFCOUNT', s])]);
      return res.status(200).json({ now: Number(live) || 0, peak: Math.max(Number(live) || 0, ...past.map(Number)), slots: past.map(Number).reverse(), end: now });
    }

    if (b.action === 'creators') return res.status(200).json({ list: await listCreators(redis) });
    if (b.action === 'creator') { const r = await saveCreator(redis, b); return res.status(r.error ? 400 : 200).json(r); }

    const done = r => res.status(r.error ? 400 : 200).json(r);
    if (b.action === 'links') return done({ list: await listLinks(redis), creators: (await listCreators(redis)).filter(c => c.on).map(c => ({ code: c.code, name: c.name })) });
    if (b.action === 'link') return done(await saveLink(redis, b));
    if (b.action === 'control') return done(await adminControl(redis));
    if (b.action === 'switch') return done(await setSwitch(redis, b));
    if (b.action === 'message') return done(await setMessage(redis, b));
    if (b.action === 'kits') return done(await kitsNow(redis));
    if (b.action === 'kit') return done(await setKits(redis, b));
    if (b.action === 'kitsm') return done(await smKits(String(b.id || '')).catch(() => ({ k: null })));
    if (b.action === 'gift') return done(await giveGift(redis, b));
    if (b.action === 'prem') return done(await givePremium(redis, b));
    if (b.action === 'gifts') return done(await listGifts(redis));
    if (b.action === 'duels') return done(await liveDuels(redis));
    if (b.action === 'matchduels') return done(await matchDuels(redis, b));
    if (b.action === 'duelsay') return done(await adminSay(redis, b));
    if (b.action === 'health') return done(await healthReport(redis, liveHealthUrl()));
    if (b.action === 'healthmail') {
      if (!mailOn()) return done({ error: 'Les emails ne sont pas réglés ici.' });
      await sendMail('Test des alertes', 'Ceci est un test. Si tu lis ce mail, les alertes de Live Duel arrivent bien ici.'); return done({ ok: true });
    }

    if (b.action === 'reports') {
      const [r] = await redis([['LRANGE', 'reports', '0', '99']]);
      return res.status(200).json({ reports: (r || []).map(json).filter(Boolean) });
    }

    if (b.action === 'newsletter') {
      const [ids] = await redis([['SMEMBERS', 'news']]);
      const list = [];
      for (let i = 0; i < (ids || []).length; i += 250) {
        const part = ids.slice(i, i + 250);
        const [ps] = await redis([['MGET', ...part.map(id => 'pl:' + id)]]);
        part.forEach((id, j) => { const p = json(ps[j]); if (p && p.email && p.news && p.news.on) list.push({ email: p.email, name: p.name || '', lang: p.news.lang || '', at: p.news.at || 0, unsub: unsubLink(id) }); });
      }
      list.sort((a, b) => b.at - a.at);
      return res.status(200).json({ list });
    }

    if (b.action === 'resetname') {
      const pid = String(b.pid || '');
      if (!/^[a-z0-9]{8}$/.test(pid)) return res.status(400).json({ error: 'Bad id.' });
      const [v] = await redis([['GET', 'pl:' + pid]]);
      const p = json(v); if (!p) return res.status(404).json({ error: 'Player not found.' });
      const old = p.name || '';
      for (let i = 0; i < 5; i++) {
        const r = await setUname(redis, pid, p, 'Player' + crypto.randomInt(100000, 1000000));
        if (r.uname) { await editProfile(redis, pid, x => { x.unameReset = Date.now(); }); return res.status(200).json({ old, uname: r.uname }); }
      }
      return res.status(500).json({ error: 'Try again.' });
    }

    if (b.action === 'players') {
      // No list of all players exists, so walk the profile keys (fine for the first few thousand players).
      const ids = new Set(); let cur = '0', loops = 0;
      do {
        const [[next, keys]] = await redis([['SCAN', cur, 'MATCH', 'pl:*', 'COUNT', '1000']]);
        cur = String(next); (keys || []).forEach(k => { const id = k.slice(3); if (/^[a-z0-9]{8}$/.test(id)) ids.add(id); });
      } while (cur !== '0' && ++loops < 30 && ids.size < 5000);
      const all = [...ids], players = [];
      for (let i = 0; i < all.length; i += 250) {
        const part = all.slice(i, i + 250);
        const [ps, cs, gs] = await redis([['MGET', ...part.map(id => 'pl:' + id)], ['MGET', ...part.map(id => 'coins:' + id)], ['MGET', ...part.map(id => 'gems:' + id)]]);
        part.forEach((id, j) => {
          const p = json(ps[j]); if (!p) return;
          players.push({ id, name: p.name || '', email: p.email || '', via: p.apple ? 'apple' : p.google ? 'google' : p.email ? 'email' : 'guest',
            coins: Number(cs[j]) || 0, gems: Number(gs[j]) || 0, elo: p.elo || 1000, games: p.games || 0, w: p.w || 0, d: p.d || 0, l: p.l || 0,
            at: p.at || 0, country: p.country || '', city: p.city || '' });
        });
      }
      players.sort((a, b) => b.at - a.at);
      const acc = players.filter(p => p.via !== 'guest');
      return res.status(200).json({ total: players.length, accounts: acc.length,
        coins: players.reduce((s, p) => s + p.coins, 0), gems: players.reduce((s, p) => s + p.gems, 0), players: [...acc.slice(0, 1000), ...players.filter(p => p.via === 'guest').slice(0, 1000)].sort((a, b) => b.at - a.at), partial: cur !== '0' });
    }
    if (String(b.action).startsWith('src')) {
      const id = String(b.id || '');
      if (b.action !== 'srcday' && !/^\d{1,9}$/.test(id)) return res.status(400).json({ error: 'Bad id.' });
      if (b.action === 'srcday') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) return res.status(400).json({ error: 'Bad date.' });
        const recs = await recList(redis); let matches = [], err = '';
        try {
          matches = (await afGet('fixtures?date=' + b.date + '&timezone=Europe/Paris')).filter(x => [39, 140, 135, 78, 61, 2].includes(x.league.id))
            .map(x => ({ id: x.fixture.id, ko: Date.parse(x.fixture.date), st: x.fixture.status.short, title: x.teams.home.name + ' – ' + x.teams.away.name, league: x.league.name })).sort((p, q) => p.ko - q.ko);
        } catch (e) { err = String(e && e.message || e).slice(0, 160); }
        if (SM_DUELS && matches.length) { const [v] = await redis([['MGET', ...matches.map(m => 'src:' + m.id)]]); matches.forEach((m, i) => { m.src = v[i] ? 'sm' : 'af'; }); }
        return res.status(200).json({ keySet: !!smKey(), duels: SM_DUELS, recs, sums: await recSums(redis, recs), matches, err });
      }
      if (b.action === 'srcreport') return res.status(200).json(await recReport(redis, id));
      if (b.action === 'srcdel') { await recDel(redis, id); return res.status(200).json({ ok: true }); }
      if (!smKey()) return res.status(400).json({ error: 'La clé SPORTMONKS_KEY manque dans Vercel.' });
      let out;
      try {
        if (b.action === 'srcrec') out = await recAdd(redis, id);
        else if (b.action === 'srccheck') out = await compareNow(id);
        else if (b.action === 'srcset') { const [x] = await afGet('fixtures?id=' + id); out = x ? await chooseSource(redis, id, x, b.src) : { error: 'Match introuvable.' }; }
        else out = { error: 'Unknown action.' };
      } catch (e) { out = { error: String(e && e.message || e).slice(0, 200) }; }
      return res.status(out.error ? 400 : 200).json(out);
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    console.error('admin', e && e.message);
    return res.status(500).json({ error: 'Server error: ' + String(e && e.message || e).slice(0, 80) });
  }
}
