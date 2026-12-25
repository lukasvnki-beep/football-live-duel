// Tracking links (Dec 25, Lukas): one link per place or creator, /l/<slug>, made on /admin.html (tab Liens). For each link:
// clicks -> accounts created -> first duel played.
// Nothing is saved on the phone (privacy.html promises it): /l/<slug> opens /?from=<slug> (vercel.json) and the name just stays
// in the page address. So an account only counts if it is created from that same page, not days later or from another browser.
// The account keeps the link's name only until its first duel (120 days at most).
//
// Keys: links          hash slug -> {name, code, at}   (code = a creator's code to add to the link, optional)
//       lkn:<slug>     hash counters c (clicks), a (accounts), d (first duels), and the same per Paris day: c:<day> a:<day> d:<day>
//       lsrc:<pid>     the link this new account came from
import { NS } from './_control.js';
const json = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const parisDay = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
export const okSlug = s => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{1,23}$/.test(s);
export const slugOf = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 24).replace(/-+$/, '');
const add = (slug, f) => [['HINCRBY', NS + 'lkn:' + slug, f, '1'], ['HINCRBY', NS + 'lkn:' + slug, f + ':' + parisDay(), '1']];

// Only links that exist are counted, so nobody can fill the database with invented names
const exists = async (redis, slug) => okSlug(slug) && !!Number((await redis([['HEXISTS', NS + 'links', slug]]))[0]);
export async function clickCmds(redis, slug) { return await exists(redis, slug) ? add(slug, 'c') : []; }
export async function linkAccount(redis, pid, slug) {
  if (await exists(redis, slug)) await redis([...add(slug, 'a'), ['SET', NS + 'lsrc:' + pid, slug, 'EX', String(120 * 86400)]]);
}
export async function linkFirstDuel(redis, pid) {
  const [slug] = await redis([['GETDEL', NS + 'lsrc:' + pid]]);
  if (slug && await exists(redis, slug)) await redis(add(slug, 'd'));
}

// ---- Admin page ----
export async function listLinks(redis) {
  const [h] = await redis([['HGETALL', NS + 'links']]), out = [];
  for (let i = 0; h && i < h.length; i += 2) { const o = json(h[i + 1]); if (o) out.push({ slug: h[i], ...o }); }
  if (!out.length) return [];
  const ns = await redis(out.map(l => ['HGETALL', NS + 'lkn:' + l.slug])), days = Array.from({ length: 7 }, (_, i) => parisDay(Date.now() - i * 86400e3));
  out.forEach((l, i) => {
    const a = ns[i] || [], n = {}; for (let j = 0; j < a.length; j += 2) n[a[j]] = Number(a[j + 1]) || 0;
    l.all = ['c', 'a', 'd'].map(f => n[f] || 0); l.week = ['c', 'a', 'd'].map(f => days.reduce((s, d) => s + (n[f + ':' + d] || 0), 0));
  });
  return out.sort((a, b) => b.at - a.at);
}
export async function saveLink(redis, b) {
  if (b.del) {
    if (!okSlug(b.slug)) return { error: 'Ce lien n\'existe pas.' };
    await redis([['HDEL', NS + 'links', b.slug], ['DEL', NS + 'lkn:' + b.slug]]); return { ok: true };
  }
  const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40), slug = slugOf(name), code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  if (!okSlug(slug)) return { error: 'Le nom doit avoir au moins 2 lettres ou chiffres.' };
  const [n] = await redis([['HSETNX', NS + 'links', slug, JSON.stringify({ name, code, at: Date.now() })]]);
  return Number(n) ? { ok: true, slug } : { error: 'Un lien avec ce nom existe déjà.' };
}
