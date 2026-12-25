// Emergency switches and the message to players (Dec 25, Lukas), both set on /admin.html (tabs Urgence and Message).
// Phones get them with GET /api/ping: when the app opens, when it comes back on screen and every 5 minutes. The server refuses a
// switched-off feature by itself within 10 seconds, and a refused phone hides it straight away.
// If the database can't be read, everything counts as ON: this file must never be what stops the game.
//
// Keys: sw    JSON {feature: time it was switched off}     annc  JSON {id, t:{fr,en,es,de,it}, live, at, until}
// Preview links share the database with the real site: they get their own copies ("pv:").
export const NS = process.env.VERCEL_ENV === 'preview' ? 'pv:' : '';
export const SWITCHES = ['chat', 'emotes', 'seek', 'duels', 'packs', 'shop', 'keep'];
export const PAUSED = 'This is paused for a moment. Try again a little later.';
const LANGS = ['fr', 'en', 'es', 'de', 'it'];
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };

let mem = null; // {at, sw, msg}
export async function control(redis, fresh) {
  const now = Date.now();
  if (!fresh && mem && Math.abs(now - mem.at) < 10e3) return mem;
  try {
    const [v] = await redis([['MGET', NS + 'sw', NS + 'annc']]);
    mem = { at: now, sw: json(v[0]) || {}, msg: json(v[1]) };
  } catch (e) { mem = { at: now, sw: (mem && mem.sw) || {}, msg: (mem && mem.msg) || null }; }
  return mem;
}
// null, or what to answer (status 503) when this feature is switched off
export async function paused(redis, key) { return (await control(redis)).sw[key] ? { error: PAUSED, paused: key } : null; }
// For the phones: nothing but what they need
export async function publicControl(redis) {
  const c = await control(redis), m = c.msg, on = m && !(m.until && m.until < Date.now());
  return { off: Object.keys(c.sw).filter(k => SWITCHES.includes(k)), msg: on ? { id: m.id, t: m.t, live: m.live ? 1 : 0, until: m.until || 0 } : null };
}

// ---- Admin page ----
export async function adminControl(redis) { const c = await control(redis, true); return { sw: c.sw, msg: c.msg, now: Date.now() }; }
export async function setSwitch(redis, b) {
  if (!SWITCHES.includes(b.k)) return { error: 'Ce bouton n\'existe pas.' };
  const [v] = await redis([['GET', NS + 'sw']]), sw = json(v) || {};
  if (b.off) sw[b.k] = sw[b.k] || Date.now(); else delete sw[b.k];
  await redis([['SET', NS + 'sw', JSON.stringify(sw)]]);
  return adminControl(redis);
}
export async function setMessage(redis, b) {
  if (b.stop) { await redis([['DEL', NS + 'annc']]); return adminControl(redis); }
  const t = {};
  for (const l of LANGS) { const s = String((b.t && b.t[l]) || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240); if (s) t[l] = s; }
  if (!t.fr && !t.en) return { error: 'Écris le message en français ou en anglais.' };
  const h = Number(b.hours), now = Date.now();
  await redis([['SET', NS + 'annc', JSON.stringify({ id: now.toString(36), t, live: b.live ? 1 : 0, at: now, until: h > 0 && h <= 720 ? now + h * 3600e3 : 0 })]]);
  return adminControl(redis);
}
