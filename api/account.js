// Real accounts: sign in with a 6-digit code sent by email (or with Google), on any phone.
// An account is the same player profile as api/league.js (pl:<id>), with an email attached.
// Keys:
//   pl:<id>        profile JSON; adds email, google, toks (hashed tokens, one per signed-in phone), data {name, history}
//   acct:em:<h>    profile id for an email (h = sha256 of the lowercase email)
//   acct:g:<sub>   profile id for a Google account
//   acct:ap:<sub>  profile id for a Sign in with Apple account (iPhone app, needs APPLE_SIGNIN=1 in Vercel)
//   aprt:<id>      Apple refresh token of that account, kept only to revoke it when the account is deleted (Apple 5.1.1(v))
//   code:<h>       pending sign-in code (hashed), expires after 10 minutes
//   rl:em:<h>      codes sent to that email in the last hour
//
// Email is sent from a Gmail account with an app password (Vercel env vars GMAIL_USER and GMAIL_APP_PASSWORD).
// Google sign-in needs GOOGLE_CLIENT_ID (website). In the iPhone app Google's web button can't work, so the app opens
// Google's sign-in page in a secure system window instead; that needs GOOGLE_IOS_CLIENT_ID (an "iOS" OAuth client
// in Google Cloud, bundle id app.footballliveduel). Until email is set up, preview deployments show the code on screen.
import { locKeys } from './_compete.js';
import { tokValid } from './_tok.js';
import { setUname, unameFree } from './_uname.js';
import { bindRef, seasonKeysToDelete } from './_season.js';
import crypto from 'node:crypto';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const GMAIL_USER = (process.env.GMAIL_USER || '').trim(), GMAIL_PASS = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
const GOOGLE_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_IOS = (process.env.GOOGLE_IOS_CLIENT_ID || '').trim();
const APPLE_ON = process.env.APPLE_SIGNIN === '1';
const APPLE_AUD = (process.env.APNS_BUNDLE_ID || 'app.footballliveduel').trim();
const PREVIEW = process.env.VERCEL_ENV !== 'production';
// Apple key (.p8) used to sign the client secret for Apple's token/revoke calls. One key can do APNs and Sign in with Apple:
// tick both in developer.apple.com > Keys. Falls back to the APNs key if no separate Sign in with Apple key is set.
const SIWA_KEY = (process.env.APPLE_SIGNIN_KEY || process.env.APNS_KEY || '').replace(/\\n/g, '\n').trim();
const SIWA_KID = (process.env.APPLE_SIGNIN_KEY_ID || process.env.APNS_KEY_ID || '').trim();
const SIWA_TEAM = (process.env.APPLE_TEAM_ID || process.env.APNS_TEAM_ID || '').trim();
// App Review demo accounts: REVIEW_ACCOUNTS="review1@x.com:123456,review2@x.com:654321" in Vercel. No email is sent to
// them: the fixed code signs in, and the account is premium (no daily limit) so a reviewer never gets blocked.
const REVIEW = new Map(String(process.env.REVIEW_ACCOUNTS || '').split(',').map(x => x.trim().split(':')).filter(x => x.length === 2 && /^\d{6}$/.test(x[1].trim())).map(([e, c]) => [e.trim().toLowerCase(), c.trim()]));
const MAIL_ON = !!(GMAIL_USER && GMAIL_PASS);

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('db ' + r.status);
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const sha = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const okId = c => /^[a-z0-9]{8}$/.test(String(c || ''));
const newId = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (const x of crypto.randomBytes(8)) s += a[x % a.length]; return s; };
const normEmail = e => String(e || '').trim().toLowerCase();
const okEmail = e => e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const pub = (id, p) => ({ id, name: p.name, w: p.w || 0, d: p.d || 0, l: p.l || 0, streak: p.streak || 0, best: p.best || 0, pts: p.pts || 0, games: p.games || 0, elo: p.elo || 1000, eloLast: p.eloLast || 0 });

const hits = new Map();
function limited(key, max) { const now = Date.now(); let v = hits.get(key); if (!v || now - v.start > 3600e3) { v = { start: now, count: 0 }; hits.set(key, v); } v.count++; if (hits.size > 5000) hits.clear(); return v.count > max; }

async function getProfile(id) { if (!okId(id)) return null; const [v] = await redis([['GET', 'pl:' + id]]); return v ? JSON.parse(v) : null; }
async function auth(id, token) { const p = await getProfile(id); return p && await tokValid(redis, id, p, token) ? p : null; }

// Merge duel history lists from two phones: keep each duel once (by its time), newest first
function mergeHistory(a, b) {
  const seen = new Set(), out = [];
  [...(a || []), ...(b || [])].sort((x, y) => (y.at || 0) - (x.at || 0)).forEach(x => { if (x && x.at && !seen.has(x.at)) { seen.add(x.at); out.push(x); } });
  return out.slice(0, 30);
}
const cleanData = d => {
  d = d && typeof d === 'object' ? d : {};
  const history = (Array.isArray(d.history) ? d.history : []).slice(0, 30).filter(x => x && typeof x === 'object');
  const s = JSON.stringify(history);
  return { name: clean(d.name, 14), history: s.length < 40000 ? history : [] };
};

async function sendMail(to, code) {
  const { default: nodemailer } = await import('nodemailer');
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS } });
  await t.sendMail({
    from: `"Football Live Duel" <${GMAIL_USER}>`, to,
    subject: `${code} is your Football Live Duel code`,
    text: `Your sign-in code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.\n\nFootball Live Duel`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:24px"><h2 style="margin:0 0 8px">Football Live Duel</h2><p>Your sign-in code is</p><p style="font-size:34px;font-weight:800;letter-spacing:6px;margin:8px 0">${code}</p><p style="color:#666">It works for 10 minutes. If you did not ask for it, you can ignore this email.</p></div>`,
  });
}

// Check a Google sign-in credential (an ID token from Google's button) with Google
async function googleUser(credential) {
  if ((!GOOGLE_ID && !GOOGLE_IOS) || !credential) return null;
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(credential).slice(0, 4096)));
  if (!r.ok) return null;
  const t = await r.json();
  if (![GOOGLE_ID, GOOGLE_IOS].filter(Boolean).includes(t.aud) || !['accounts.google.com', 'https://accounts.google.com'].includes(t.iss) || Number(t.exp) * 1000 < Date.now()) return null;
  return { sub: String(t.sub), email: t.email_verified === 'true' || t.email_verified === true ? normEmail(t.email) : '' };
}

// iPhone app: Google sends back a one-time code (PKCE, no secret needed for an iOS client); swap it for the ID token
async function googleCode(code, verifier, redirect) {
  if (!GOOGLE_IOS || !code || !verifier) return null;
  const rev = GOOGLE_IOS.split('.').reverse().join('.');
  if (redirect !== rev + ':/oauth2redirect') return null;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: GOOGLE_IOS, code: String(code).slice(0, 1024), code_verifier: String(verifier).slice(0, 200), redirect_uri: redirect, grant_type: 'authorization_code' }) });
  if (!r.ok) return null;
  const t = await r.json();
  return t.id_token ? googleUser(t.id_token) : null;
}

// Sign in with Apple: check the identity token's signature with Apple's public keys, and that it is for this app
let appleKeys = null, appleKeysAt = 0;
async function appleUser(idToken) {
  if (!APPLE_ON || !idToken) return null;
  const parts = String(idToken).split('.');
  if (parts.length !== 3) return null;
  const head = JSON.parse(Buffer.from(parts[0], 'base64url').toString()), body = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  if (!appleKeys || Date.now() - appleKeysAt > 6 * 3600e3) { const r = await fetch('https://appleid.apple.com/auth/keys'); if (!r.ok) return null; appleKeys = (await r.json()).keys || []; appleKeysAt = Date.now(); }
  const jwk = appleKeys.find(k => k.kid === head.kid);
  if (!jwk || head.alg !== 'RS256') return null;
  const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  if (!ok || body.iss !== 'https://appleid.apple.com' || body.aud !== APPLE_AUD || Number(body.exp) * 1000 < Date.now()) return null;
  const verified = body.email_verified === true || body.email_verified === 'true';
  return { sub: String(body.sub), email: verified && body.email ? normEmail(body.email) : '' };
}

// Client secret for Apple's REST API: a short JWT signed (ES256) with the Apple key
function appleSecret() {
  if (!SIWA_KEY || !SIWA_KID || !SIWA_TEAM) return null;
  const now = Math.floor(Date.now() / 1000), enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const data = enc({ alg: 'ES256', kid: SIWA_KID }) + '.' + enc({ iss: SIWA_TEAM, iat: now, exp: now + 600, aud: 'https://appleid.apple.com', sub: APPLE_AUD });
  const sig = crypto.sign('sha256', Buffer.from(data), { key: SIWA_KEY, dsaEncoding: 'ieee-p1363' });
  return data + '.' + sig.toString('base64url');
}
// After a Sign in with Apple: swap the one-time authorization code for a refresh token, so it can be revoked later
async function appleRefresh(code) {
  const secret = code && appleSecret();
  if (!secret) return null;
  const r = await fetch('https://appleid.apple.com/auth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: APPLE_AUD, client_secret: secret, code: String(code).slice(0, 1024), grant_type: 'authorization_code' }) });
  if (!r.ok) return null;
  return (await r.json()).refresh_token || null;
}
// Account deleted: tell Apple to revoke this app's access to the Apple ID (required by App Review 5.1.1(v))
async function appleRevoke(token) {
  const secret = token && appleSecret();
  if (!secret) return false;
  const r = await fetch('https://appleid.apple.com/auth/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: APPLE_AUD, client_secret: secret, token, token_type_hint: 'refresh_token' }) });
  return r.ok;
}

// Fold a guest profile from this phone into an existing account, then delete the guest profile
async function mergeInto(aid, a, gid, g) {
  for (const k of ['w', 'd', 'l', 'pts', 'games']) a[k] = (a[k] || 0) + (g[k] || 0);
  a.best = Math.max(a.best || 0, g.best || 0);
  a.data = { name: (a.data && a.data.name) || '', history: mergeHistory(a.data && a.data.history, g.data && g.data.history) };
  const [fr] = await redis([['SMEMBERS', 'fr:' + gid]]);
  const cmds = [];
  (fr || []).filter(f => f !== aid && okId(f)).forEach(f => cmds.push(['SADD', 'fr:' + aid, f], ['SREM', 'fr:' + f, gid], ['SADD', 'fr:' + f, aid]));
  cmds.push(['DEL', 'pl:' + gid, 'fr:' + gid, 'tk:' + gid], ['ZREM', 'lb:wins', gid], ['ZREM', 'lb:elo', gid], ['SREM', 'fr:' + aid, gid]);
  cmds.push(['SET', 'alias:' + gid, aid, 'EX', String(7 * 24 * 3600)]); // duel seats taken with the old phone profile still find this account
  if (a.w) cmds.push(['ZADD', 'lb:wins', String(a.w), aid]);
  await redis(cmds);
}

// Finish a sign-in: find the account for this email/Google id, or turn this phone's profile into one
async function signIn({ email, gsub, asub, name, premium }, b) {
  const keys = [asub && 'acct:ap:' + asub, gsub && 'acct:g:' + gsub, email && 'acct:em:' + sha(email)].filter(Boolean);
  const found = (await redis([['MGET', ...keys]]))[0].find(Boolean);
  const gid = okId(b.id) ? String(b.id) : null, guest = gid ? await auth(gid, b.token) : null;
  const local = cleanData(b.data);
  let id, p, token = crypto.randomBytes(18).toString('hex'), merged = false, isNew = false;
  if (found && (p = await getProfile(found))) {
    id = found;
    if (guest && gid !== id && !guest.email && !guest.google && !guest.apple) { await mergeInto(id, p, gid, guest); merged = true; }
  } else if (guest && !guest.email && !guest.google && !guest.apple) {
    id = gid; p = guest; isNew = true; // first sign-in on this phone: the local profile becomes the account
  } else {
    isNew = true; id = newId(); p = { name: local.name || clean(name, 14) || 'Player', w: 0, d: 0, l: 0, streak: 0, best: 0, pts: 0, games: 0, at: Date.now() };
  }
  if (email && !p.email) p.email = email;
  if (gsub) p.google = gsub;
  if (asub) p.apple = asub;
  if (premium) p.premium = true; // App Review demo account
  if (!p.data) p.data = { name: '', history: [] };
  p.data.history = mergeHistory(p.data.history, local.history);
  if (!p.data.name) p.data.name = local.name || p.name;
  p.toks = [...(p.toks || []), sha(token)].slice(-10);
  const cmds = [['SET', 'pl:' + id, JSON.stringify(p)], ['SADD', 'tk:' + id, sha(token)]];
  if (p.email) cmds.push(['SET', 'acct:em:' + sha(p.email), id]);
  if (p.google) cmds.push(['SET', 'acct:g:' + p.google, id]);
  if (p.apple) cmds.push(['SET', 'acct:ap:' + p.apple, id]);
  await redis(cmds);
  // Invited with a friend's link (#ref-<id>): remember who, so both get coins after this account's first online duel
  const refBy = isNew && b.ref ? await bindRef(redis, id, String(b.ref)).catch(() => null) : null;
  return { id, token, email: p.email || '', google: !!p.google, apple: !!p.apple, uname: p.uname || '', merged, me: pub(id, p), data: p.data, ...(refBy != null ? { refBy } : {}) };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return res.status(403).json({ error: 'Not allowed.' });
  if (req.method === 'GET') return res.status(200).json({ google: GOOGLE_ID || null, googleIos: GOOGLE_IOS || null, apple: APPLE_ON, email: MAIL_ON || PREVIEW });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: 'Accounts are not set up yet.' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

    if (b.action === 'sendcode') {
      const email = normEmail(b.email);
      if (!okEmail(email)) return res.status(400).json({ error: 'That email address does not look right.' });
      if (REVIEW.has(email)) return res.status(200).json({ ok: true }); // demo account: its code is fixed, no email
      if (!MAIL_ON && !PREVIEW) return res.status(503).json({ error: 'Email sign-in is not set up yet.' });
      if (limited('ip:' + ip, 15)) return res.status(429).json({ error: 'Too many codes asked. Try again in an hour.' });
      const h = sha(email);
      const [, n] = await redis([['SET', 'rl:em:' + h, '0', 'EX', '3600', 'NX'], ['INCR', 'rl:em:' + h]]);
      if (n > 5) return res.status(429).json({ error: 'Too many codes for this email. Try again in an hour.' });
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
      await redis([['SET', 'code:' + h, JSON.stringify({ c: sha(code + h), n: 0 }), 'EX', '600']]);
      if (MAIL_ON) {
        try { await sendMail(email, code); }
        catch (e) {
          console.error('sendmail failed', e && e.code, e && e.responseCode, e && e.message);
          await redis([['DEL', 'code:' + h]]);
          const why = e && e.code === 'EAUTH' ? 'Gmail refused the app password (check GMAIL_USER and GMAIL_APP_PASSWORD in Vercel)' : 'the email could not be sent (' + String((e && (e.code || e.message)) || 'unknown').slice(0, 60) + ')';
          return res.status(502).json({ error: 'Sign-in email failed: ' + why + '.' });
        }
        return res.status(200).json({ ok: true });
      }
      return res.status(200).json({ ok: true, devCode: code }); // preview without email set up: show the code
    }

    if (b.action === 'verify') {
      const email = normEmail(b.email), h = sha(email), code = String(b.code || '').replace(/\D/g, '');
      if (!okEmail(email) || code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit code from the email.' });
      if (REVIEW.has(email)) {
        if (limited('rv:' + ip, 20)) return res.status(429).json({ error: 'Too many tries. Try again later.' });
        if (!crypto.timingSafeEqual(Buffer.from(code), Buffer.from(REVIEW.get(email)))) return res.status(400).json({ error: 'Wrong code. Check the email and try again.' });
        return res.status(200).json(await signIn({ email, premium: true }, b));
      }
      const [v] = await redis([['GET', 'code:' + h]]);
      if (!v) return res.status(400).json({ error: 'This code has expired. Ask for a new one.' });
      const c = JSON.parse(v);
      if (c.c !== sha(code + h)) {
        c.n++;
        await redis(c.n >= 5 ? [['DEL', 'code:' + h]] : [['SET', 'code:' + h, JSON.stringify(c), 'KEEPTTL']]);
        return res.status(400).json({ error: c.n >= 5 ? 'Too many wrong codes. Ask for a new one.' : 'Wrong code. Check the email and try again.' });
      }
      await redis([['DEL', 'code:' + h]]);
      return res.status(200).json(await signIn({ email }, b));
    }

    if (b.action === 'google') {
      if (limited('g:' + ip, 30)) return res.status(429).json({ error: 'Too many tries. Try again later.' });
      const g = await googleUser(b.credential);
      if (!g) return res.status(400).json({ error: 'Google sign-in did not work. Try again.' });
      return res.status(200).json(await signIn({ email: g.email, gsub: g.sub }, b));
    }

    if (b.action === 'googlecode') {
      if (limited('g:' + ip, 30)) return res.status(429).json({ error: 'Too many tries. Try again later.' });
      const g = await googleCode(b.code, b.verifier, String(b.redirect || ''));
      if (!g) return res.status(400).json({ error: 'Google sign-in did not work. Try again.' });
      return res.status(200).json(await signIn({ email: g.email, gsub: g.sub }, b));
    }

    if (b.action === 'apple') {
      if (limited('a:' + ip, 30)) return res.status(429).json({ error: 'Too many tries. Try again later.' });
      const a = await appleUser(b.identityToken).catch(() => null);
      if (!a) return res.status(400).json({ error: 'Apple sign-in did not work. Try again.' });
      const out = await signIn({ email: a.email, asub: a.sub, name: b.name }, b);
      const rt = await appleRefresh(b.authorizationCode).catch(() => null);
      if (rt) await redis([['SET', 'aprt:' + out.id, rt]]);
      return res.status(200).json(out);
    }

    const me = await auth(b.id, b.token);
    if (!me) return res.status(403).json({ error: 'Please sign in again.' });
    const id = String(b.id);

    if (b.action === 'sync') { // save this phone's name and duel history to the account
      const local = cleanData(b.data);
      me.data = { name: local.name || (me.data && me.data.name) || me.name, history: b.data && b.data.clear ? [] : mergeHistory(me.data && me.data.history, local.history) };
      await redis([['SET', 'pl:' + id, JSON.stringify(me)]]);
      return res.status(200).json({ data: me.data, email: me.email || '', google: !!me.google, apple: !!me.apple, uname: me.uname || '' });
    }

    if (b.action === 'uname') { // pick or change the unique username (min 4 characters)
      if (!me.email && !me.google && !me.apple) return res.status(401).json({ error: 'Sign in first.' });
      if (b.check) return res.status(200).json({ free: await unameFree(redis, id, b.uname) });
      const r = await setUname(redis, id, me, b.uname);
      if (r.error) return res.status(409).json(r);
      return res.status(200).json({ uname: r.uname, me: pub(id, me) });
    }

    if (b.action === 'signout') {
      me.toks = (me.toks || []).filter(t => t !== sha(b.token));
      if (me.tok === sha(b.token)) delete me.tok;
      await redis([['SET', 'pl:' + id, JSON.stringify(me)], ['SREM', 'tk:' + id, sha(b.token)]]);
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'delete') { // really delete: profile, friends links, ranking, email and Google links
      const [fr] = await redis([['SMEMBERS', 'fr:' + id]]);
      const cmds = (fr || []).filter(okId).map(f => ['SREM', 'fr:' + f, id]);
      cmds.push(['DEL', 'pl:' + id, 'fr:' + id, 'tk:' + id, 'frq:' + id, 'inv:' + id, 'coins:' + id, 'coinlog:' + id, 'gems:' + id, 'gemlog:' + id, 'by:' + id, 'own:' + id, 'av:' + id, 'cw:' + id, 'h2h:' + id, 'tinv:' + id, 'tmy:' + id], ['ZREM', 'lb:wins', id], ['ZREM', 'lb:elo', id]);
      for (const k of locKeys(me)) cmds.push(['ZREM', k, id]);   // country / city rankings
      if (me.uname) cmds.push(['DEL', 'un:' + String(me.uname).toLowerCase()]);
      if (me.email) cmds.push(['DEL', 'acct:em:' + sha(me.email), 'code:' + sha(me.email), 'rl:em:' + sha(me.email)]);
      if (me.google) cmds.push(['DEL', 'acct:g:' + me.google]);
      if (me.apple) {
        cmds.push(['DEL', 'acct:ap:' + me.apple, 'aprt:' + id]);
        const [rt] = await redis([['GET', 'aprt:' + id]]);
        if (rt) await appleRevoke(rt).catch(e => console.error('apple revoke failed', e && e.message));
      }
      cmds.push(['DEL', 'pt:' + id, 'pp:' + id], ['SREM', 'pall', id]);
      cmds.push(['DEL', ...seasonKeysToDelete(id)]);
      await redis(cmds);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    console.error('account error', e && e.message);
    return res.status(502).json({ error: 'The server had a problem (' + String((e && e.message) || '').slice(0, 60) + '). Try again in a moment.' });
  }
}
