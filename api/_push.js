// Push notifications to the iPhone app (Apple Push Notification service, APNs) and the Android app (Firebase, see fcmOn below).
// Nothing is sent until these Vercel environment variables exist (they need the paid Apple Developer account):
//   APNS_KEY      the text of the .p8 key file from developer.apple.com > Keys (Apple Push Notifications service)
//   APNS_KEY_ID   the 10-character Key ID shown next to that key
//   APNS_TEAM_ID  your 10-character Team ID (top right of developer.apple.com > Account)
//   APNS_BUNDLE_ID (optional) the app id, app.footballliveduel by default
// Each signed-in phone that allowed notifications is kept in the Redis set pt:<profile id> as "<lang>|<device token>".
// Preferences per profile in pp:<profile id>: {off: true} = no notifications, {daily: false} = no daily big games.
import http2 from 'node:http2';
import crypto from 'node:crypto';

const KEY = (process.env.APNS_KEY || '').replace(/\\n/g, '\n').trim();
const KID = (process.env.APNS_KEY_ID || '').trim();
const TEAM = (process.env.APNS_TEAM_ID || '').trim();
const TOPIC = (process.env.APNS_BUNDLE_ID || 'app.footballliveduel').trim();
export const apnsOn = () => !!(KEY && KID && TEAM);
// Android phones: Firebase Cloud Messaging (FCM). Needs FCM_SERVICE_ACCOUNT = the whole JSON file of a Firebase
// service account key (Firebase console > Project settings > Service accounts > Generate new private key).
// Android device tokens are kept as "<lang>|a:<FCM token>" next to the iPhone ones.
let SA = null;
try { const raw = (process.env.FCM_SERVICE_ACCOUNT || '').trim(); if (raw) { SA = JSON.parse(raw); SA.private_key = String(SA.private_key || '').replace(/\\n/g, '\n'); } } catch (e) { SA = null; }
export const fcmOn = () => !!(SA && SA.client_email && SA.private_key && SA.project_id);
export const pushOn = () => apnsOn() || fcmOn();
export const FCM_TOKEN = /^[A-Za-z0-9_:\-]{100,400}$/;

// Short texts in the 5 app languages. {a} {b} {c} are filled in.
const T = {
  soon:   { en: ['⏱ Kick-off in 15 min', '{a}: your duel against {b} starts soon. Get your power-ups ready.'],
            fr: ['⏱ Coup d\'envoi dans 15 min', '{a} : ton duel contre {b} commence bientôt. Prépare tes power-ups.'],
            es: ['⏱ Empieza en 15 min', '{a}: tu duelo contra {b} empieza pronto. Prepara tus power-ups.'],
            de: ['⏱ Anpfiff in 15 Min.', '{a}: Dein Duell gegen {b} beginnt bald. Halt deine Power-ups bereit.'],
            it: ['⏱ Si inizia tra 15 min', '{a}: il tuo duello contro {b} sta per iniziare. Prepara i tuoi power-up.'] },
  goal:   { en: ['⚽ GOAL for you!', '{a} scores · {b}'], fr: ['⚽ BUT pour toi !', '{a} marque · {b}'], es: ['⚽ ¡GOL para ti!', '{a} marca · {b}'],
            de: ['⚽ TOR für dich!', '{a} trifft · {b}'],
            it: ['⚽ GOL per te!', 'Segna {a} · {b}'] },
  assist: { en: ['🅰️ Assist for you!', '{a} sets up the goal · {b}'], fr: ['🅰️ Passe décisive pour toi !', '{a} fait la passe décisive · {b}'], es: ['🅰️ ¡Asistencia para ti!', '{a} da la asistencia · {b}'],
            de: ['🅰️ Vorlage für dich!', '{a} bereitet das Tor vor · {b}'],
            it: ['🅰️ Assist per te!', 'Assist di {a} · {b}'] },
  lead:   { en: ['🔥 You take the lead!', '{a} – {b} against {c}. Hold on!'], fr: ['🔥 Tu passes devant !', '{a} – {b} contre {c}. Tiens bon !'], es: ['🔥 ¡Te pones por delante!', '{a} – {b} contra {c}. ¡Aguanta!'],
            de: ['🔥 Du gehst in Führung!', '{a} – {b} gegen {c}. Bleib dran!'],
            it: ['🔥 Passi in vantaggio!', '{a} – {b} contro {c}. Resisti!'] },
  won:    { en: ['🏆 You won!', '{a} – {b} against {c}'], fr: ['🏆 Tu as gagné !', '{a} – {b} contre {c}'], es: ['🏆 ¡Has ganado!', '{a} – {b} contra {c}'],
            de: ['🏆 Du hast gewonnen!', '{a} – {b} gegen {c}'],
            it: ['🏆 Hai vinto!', '{a} – {b} contro {c}'] },
  lost:   { en: ['Full time', '{c} won {b} – {a}. Revenge next match?'], fr: ['Fin du match', '{c} gagne {b} – {a}. Revanche au prochain match ?'], es: ['Final', '{c} gana {b} – {a}. ¿Revancha en el próximo partido?'],
            de: ['Abpfiff', '{c} gewinnt {b} – {a}. Revanche beim nächsten Spiel?'],
            it: ['Fine partita', '{c} vince {b} – {a}. Rivincita alla prossima partita?'] },
  gaveup: { en: ['🏆 You win!', '{c} gave up. {a} – {b} for you, with 50 bonus points.'], fr: ['🏆 Tu gagnes !', '{c} a abandonné. {a} – {b} pour toi, avec 50 points de bonus.'], es: ['🏆 ¡Ganas!', '{c} ha abandonado. {a} – {b} para ti, con 50 puntos extra.'],
            de: ['🏆 Du gewinnst!', '{c} hat aufgegeben. {a} – {b} für dich, mit 50 Bonuspunkten.'],
            it: ['🏆 Hai vinto!', '{c} ha abbandonato. {a} – {b} per te, con 50 punti bonus.'] },
  draw:   { en: ['🤝 Draw', '{a} – {b} against {c}'], fr: ['🤝 Match nul', '{a} – {b} contre {c}'], es: ['🤝 Empate', '{a} – {b} contra {c}'],
            de: ['🤝 Unentschieden', '{a} – {b} gegen {c}'],
            it: ['🤝 Pareggio', '{a} – {b} contro {c}'] },
  invite: { en: ['⚔️ {a} challenges you', '{b}. Tap to accept the duel.'], fr: ['⚔️ {a} te défie', '{b}. Touche pour accepter le duel.'], es: ['⚔️ {a} te reta', '{b}. Toca para aceptar el duelo.'],
            de: ['⚔️ {a} fordert dich heraus', '{b}. Tippe, um das Duell anzunehmen.'],
            it: ['⚔️ {a} ti sfida', '{b}. Tocca per accettare il duello.'] },
  cancel: { en: ['{a} cancelled the duel', '{b}. No points lost. Tap to find someone else.'], fr: ['{a} a annulé le duel', '{b}. Aucun point perdu. Touche pour trouver quelqu\'un d\'autre.'], es: ['{a} ha cancelado el duelo', '{b}. No pierdes puntos. Toca para encontrar a otra persona.'],
            de: ['{a} hat das Duell abgebrochen', '{b}. Keine Punkte verloren. Tippe, um jemand anderen zu finden.'],
            it: ['{a} ha annullato il duello', '{b}. Nessun punto perso. Tocca per trovare qualcun altro.'] },
  found: { en: ['⚔️ Opponent found', 'You play {a}. Tap to start the draft.'], fr: ['⚔️ Adversaire trouvé', 'Tu joues contre {a}. Touche pour commencer le draft.'], es: ['⚔️ Rival encontrado', 'Juegas contra {a}. Toca para empezar el draft.'],
            de: ['⚔️ Gegner gefunden', 'Du spielst gegen {a}. Tippe, um den Draft zu starten.'],
            it: ['⚔️ Avversario trovato', 'Giochi contro {a}. Tocca per iniziare il draft.'] },
  friend: { en: ['👋 New friend request', '{a} wants to be your friend.'], fr: ['👋 Demande d\'ami', '{a} veut être ton ami.'], es: ['👋 Solicitud de amistad', '{a} quiere ser tu amigo.'],
            de: ['👋 Neue Freundschaftsanfrage', '{a} möchte mit dir befreundet sein.'],
            it: ['👋 Nuova richiesta di amicizia', '{a} vuole essere tuo amico.'] },
  daily:  { en: ['🔥 Big games today', '{a}. Pick your players!'], fr: ['🔥 Gros matchs aujourd\'hui', '{a}. Choisis tes joueurs !'], es: ['🔥 Grandes partidos hoy', '{a}. ¡Elige a tus jugadores!'],
            de: ['🔥 Große Spiele heute', '{a}. Wähle deine Spieler!'],
            it: ['🔥 Grandi partite oggi', '{a}. Scegli i tuoi giocatori!'] },
  dotdwin: { en: ['🏆 Duel of the day: you finished #{a}', '{b}. You won {c} coins and {d} gems.'], fr: ['🏆 Duel du jour : tu finis #{a}', '{b}. Tu gagnes {c} pièces et {d} gemmes.'], es: ['🏆 Duelo del día: terminas #{a}', '{b}. Ganas {c} monedas y {d} gemas.'],
            de: ['🏆 Duell des Tages: Platz {a} für dich', '{b}. Du gewinnst {c} Münzen und {d} Juwelen.'],
            it: ['🏆 Duello del giorno: sei arrivato #{a}', '{b}. Vinci {c} monete e {d} gemme.'] },
  tourready: { en: ['🏟 {a} ready', 'You play {b} on {c}. Tap to draft.'], fr: ['🏟 {a} prêt', 'Tu joues contre {b} sur {c}. Touche pour drafter.'], es: ['🏟 {a} listo', 'Juegas contra {b} en {c}. Toca para elegir.'],
            de: ['🏟 {a} ist bereit', 'Du spielst gegen {b} bei {c}. Tippe zum Draften.'],
            it: ['🏟 {a} è pronto', 'Giochi contro {b} su {c}. Tocca per il draft.'] },
  tourwin: { en: ['🏆 You won {a}!', 'Champion! {c} coins and a trophy for your profile.'], fr: ['🏆 Tu gagnes {a} !', 'Champion ! {c} pièces et un trophée pour ton profil.'], es: ['🏆 ¡Ganas {a}!', '¡Campeón! {c} monedas y un trofeo para tu perfil.'],
            de: ['🏆 Du gewinnst {a}!', 'Champion! {c} Münzen und ein Pokal für dein Profil.'],
            it: ['🏆 Hai vinto {a}!', 'Campione! {c} monete e un trofeo per il tuo profilo.'] },
  tourinv: { en: ['🏟 {a} invites you to a tournament', '{b}: 8 players, knockout, this weekend.'], fr: ['🏟 {a} t\'invite à un tournoi', '{b} : 8 joueurs, élimination directe, ce week-end.'], es: ['🏟 {a} te invita a un torneo', '{b}: 8 jugadores, eliminatoria, este fin de semana.'],
            de: ['🏟 {a} lädt dich zu einem Turnier ein', '{b}: 8 Spieler, K.-o.-System, dieses Wochenende.'],
            it: ['🏟 {a} ti invita a un torneo', '{b}: 8 giocatori, eliminazione diretta, questo weekend.'] },
  lineup: { en: ['📋 Starting XIs are out', '{a}. Duel open: pick your players!'], fr: ['📋 Compos officielles', '{a}. Le duel est ouvert : choisis tes joueurs !'], es: ['📋 Alineaciones oficiales', '{a}. Duelo abierto: ¡elige a tus jugadores!'],
            de: ['📋 Die Aufstellungen sind da', '{a}. Das Duell ist offen: Wähle deine Spieler!'],
            it: ['📋 Formazioni ufficiali', '{a}. Duello aperto: scegli i tuoi giocatori!'] },
  refok:  { en: ['🎁 +{b} coins', '{a} played their first duel. Thanks for the invite!'], fr: ['🎁 +{b} pièces', '{a} a joué son premier duel. Merci pour l\'invitation !'], es: ['🎁 +{b} monedas', '{a} jugó su primer duelo. ¡Gracias por invitar!'],
            de: ['🎁 +{b} Münzen', '{a} hat das erste Duell gespielt. Danke für die Einladung!'],
            it: ['🎁 +{b} monete', '{a} ha giocato il suo primo duello. Grazie per l\'invito!'] },
  more:   { en: [' and {n} more'], fr: [' et {n} autres'], es: [' y {n} más'], de: [' und {n} weitere'], it: [' e altre {n}'] },
};
export function text(kind, lang, v = {}) {
  const t = (T[kind] || {})[lang] || (T[kind] || {}).en || ['', ''];
  const f = s => String(s || '').replace(/\{(\w)\}/g, (_, k) => v[k] == null ? '' : String(v[k]));
  return { title: f(t[0]), body: f(t[1]) };
}

let jwt = '', jwtAt = 0;
function authToken() {
  if (jwt && Date.now() - jwtAt < 40 * 60e3) return jwt;
  const h = Buffer.from(JSON.stringify({ alg: 'ES256', kid: KID })).toString('base64url');
  const c = Buffer.from(JSON.stringify({ iss: TEAM, iat: Math.floor(Date.now() / 1000) })).toString('base64url');
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + c), { key: KEY, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  jwt = h + '.' + c + '.' + sig; jwtAt = Date.now();
  return jwt;
}

// Phones run from Xcode use Apple's test server (sandbox), App Store / TestFlight phones the real one.
// We try the real one first and the test one when Apple says the token is not for it.
function sendTo(host, dev, payload, hdr) {
  return new Promise(resolve => {
    let client;
    try { client = http2.connect('https://' + host); } catch (e) { return resolve({ status: 0 }); }
    client.on('error', () => resolve({ status: 0 }));
    const req = client.request({ ':method': 'POST', ':path': '/3/device/' + dev, authorization: 'bearer ' + authToken(),
      'apns-topic': TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10', 'content-type': 'application/json', ...(hdr || {}) });
    let status = 0, body = '';
    req.setTimeout(8000, () => { req.close(); });
    req.on('response', h => { status = h[':status']; });
    req.on('data', d => { body += d; });
    req.on('end', () => { client.close(); let reason = ''; try { reason = JSON.parse(body).reason || ''; } catch (e) {} resolve({ status, reason }); });
    req.on('error', () => { client.close(); resolve({ status: 0 }); });
    req.end(JSON.stringify(payload));
  });
}
let gTok = '', gTokAt = 0;
async function googleToken() {
  if (gTok && Date.now() - gTokAt < 45 * 60e3) return gTok;
  const now = Math.floor(Date.now() / 1000);
  const h = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const c = Buffer.from(JSON.stringify({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })).toString('base64url');
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + c), SA.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: h + '.' + c + '.' + sig }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('FCM sign-in failed');
  gTok = j.access_token; gTokAt = Date.now();
  return gTok;
}
// Returns {status} like APNs: 200 sent, 410 = this token is gone (app removed), so the caller forgets it
async function sendFcm(token, t, data, tag) {
  try {
    const d = {}; Object.keys(data || {}).forEach(k => { if (data[k] != null) d[k] = String(data[k]); });
    const r = await fetch('https://fcm.googleapis.com/v1/projects/' + SA.project_id + '/messages:send', {
      method: 'POST', headers: { Authorization: 'Bearer ' + await googleToken(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token, notification: { title: t.title, body: t.body }, data: d,
        android: { priority: 'HIGH', notification: { sound: 'default', tag: String(tag).slice(0, 60) } } } }), signal: AbortSignal.timeout(8000) });
    if (r.ok) return { status: 200 };
    const j = await r.json().catch(() => ({}));
    const code = ((((j.error || {}).details) || []).find(x => x.errorCode) || {}).errorCode || '';
    return { status: r.status === 404 || code === 'UNREGISTERED' || (r.status === 400 && /registration token/i.test((j.error || {}).message || '')) ? 410 : r.status };
  } catch (e) { return { status: 0 }; }
}
async function sendOne(dev, payload, hdr) {
  let r = await sendTo('api.push.apple.com', dev, payload, hdr);
  if (r.status === 400 && r.reason === 'BadDeviceToken') r = await sendTo('api.sandbox.push.apple.com', dev, payload, hdr);
  return r;
}

// Send one kind of message to some profiles. vars can be a function (lang) => vars, for texts that differ per profile.
// data.h is the page to open when the notification is tapped (e.g. '#duel-abc12345').
// opts.badge = the number to show on the app icon (friend requests + duel challenges waiting), opts.daily = daily message
// Settings > Notifications (Dec 22): one switch per type. A type switched off is in the account's list pp:<pid>.no
export const PUSH_TYPES = {
  duel: ['invite', 'cancel', 'found', 'soon', 'tourinv', 'tourready'],
  goal: ['goal', 'assist', 'lead'],
  result: ['won', 'lost', 'draw', 'gaveup', 'dotdwin', 'tourwin'],
  friend: ['friend', 'refok'],
};
const typeOf = kind => Object.keys(PUSH_TYPES).find(t => PUSH_TYPES[t].includes(kind));
export async function notify(redis, pids, kind, vars, data = {}, opts = {}) {
  if (!pushOn()) return 0;
  pids = [...new Set((pids || []).filter(Boolean))];
  if (!pids.length) return 0;
  const res = await redis([...pids.map(p => ['SMEMBERS', 'pt:' + p]), ['MGET', ...pids.map(p => 'pp:' + p)]]);
  const prefs = res[pids.length] || [];
  let sent = 0;
  const jobs = [], type = typeOf(kind);
  pids.forEach((pid, i) => {
    let pr = {}; try { pr = prefs[i] ? JSON.parse(prefs[i]) : {}; } catch (e) {}
    if (pr.off || (opts.daily && pr.daily === false) || (type && (pr.no || []).includes(type))) return;
    for (const m of (res[i] || []).slice(0, 5)) {
      const [lang, dev] = String(m).split('|');
      const android = String(dev || '').startsWith('a:');
      if (android ? !(fcmOn() && FCM_TOKEN.test(dev.slice(2))) : !(apnsOn() && /^[0-9a-f]{32,200}$/i.test(dev || ''))) continue;
      const v = typeof vars === 'function' ? vars(pid, lang) : vars;
      const t = text(kind, lang, v);
      const aps = { alert: t, sound: 'default', 'thread-id': data.h || kind };
      if (Number.isInteger(opts.badge) && opts.badge >= 0) aps.badge = opts.badge;
      const job = android ? sendFcm(dev.slice(2), t, data, data.h || kind) : sendOne(dev, { aps, ...data });
      jobs.push(job.then(r => {
        if (r.status === 200) sent++;
        else if (r.status === 410 || (r.status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(r.reason))) return redis([['SREM', 'pt:' + pid, m]]).catch(() => {});
      }));
    }
  });
  await Promise.all(jobs);
  return sent;
}

// ---------- Live Activity of an online duel (Dec 14) ----------
// Each phone that shows a duel's Live Activity gives its push address (api/push.js 'latoken'):
//   la:<code>       hash  seat (0/1) -> "<lang>|<activity push token>"
//   la:<code>:st    the last scores a phone reported {tot:[a,b], min, score, live, at, sent}
// The scores are worked out on the phones (power-ups, trades...), so the server only passes on the last ones a phone reported.
const NOTE = {
  lead: { en: 'You lead · +{n}', fr: 'Tu mènes · +{n}', es: 'Vas ganando · +{n}', de: 'Du führst · +{n}', it: 'In vantaggio · +{n}' },
  behind: { en: 'Behind · −{n}', fr: 'Derrière · −{n}', es: 'Vas perdiendo · −{n}', de: 'Zurück · −{n}', it: 'Sotto · −{n}' },
  level: { en: 'All square', fr: 'À égalité', es: 'Empatados', de: 'Gleichstand', it: 'In parità' },
  won: { en: 'You won!', fr: 'Tu as gagné !', es: '¡Has ganado!', de: 'Du hast gewonnen!', it: 'Hai vinto!' },
  lost: { en: 'You lost', fr: 'Tu as perdu', es: 'Has perdido', de: 'Du hast verloren', it: 'Hai perso' },
  draw: { en: 'Draw', fr: 'Match nul', es: 'Empate', de: 'Unentschieden', it: 'Pareggio' },
};
const note = (k, lang, n) => ((NOTE[k] || {})[lang] || NOTE[k].en).replace('{n}', String(n));
// st = {tot:[a,b], min, score, live}; end = true at full time. skip = a seat not to send to (its app is open).
export async function laPush(redis, code, st, { end = false, skip = -1 } = {}) {
  if (!apnsOn() || !st || !Array.isArray(st.tot)) return 0;
  const [h] = await redis([['HGETALL', 'la:' + code]]);
  // Upstash returns the hash as a flat list [field, value, field, value...]
  const list = Array.isArray(h) ? h : Object.entries(h || {}).flat();
  let sent = 0;
  const now = Math.floor(Date.now() / 1000);
  const jobs = [];
  for (let i = 0; i + 1 < list.length; i += 2) {
    const seat = Number(list[i]);
    if (!(seat === 0 || seat === 1) || seat === skip) continue;
    const [lang, tok] = String(list[i + 1]).split('|');
    if (!/^[0-9a-f]{32,400}$/i.test(tok || '')) continue;
    const me = Math.round(Number(st.tot[seat]) || 0), opp = Math.round(Number(st.tot[1 - seat]) || 0), d = me - opp;
    const fin = end ? (d > 0 ? 1 : d < 0 ? 2 : 3) : 0;
    const cs = { me, opp, min: end ? 'FT' : String(st.min || '').slice(0, 10), score: String(st.score || '').slice(0, 12),
      note: fin ? note(['', 'won', 'lost', 'draw'][fin], lang) : d > 0 ? note('lead', lang, d) : d < 0 ? note('behind', lang, -d) : note('level', lang),
      live: !end && !!st.live, end: fin };
    const aps = { timestamp: now, event: end ? 'end' : 'update', 'content-state': cs };
    if (end) aps['dismissal-date'] = now + 3600;
    jobs.push(sendOne(tok, { aps }, { 'apns-push-type': 'liveactivity', 'apns-topic': TOPIC + '.push-type.liveactivity', 'apns-priority': st.urgent || end ? '10' : '5' }).then(r => {
      if (r.status === 200) sent++;
      else if (r.status === 410 || (r.status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(r.reason))) return redis([['HDEL', 'la:' + code, String(seat)]]).catch(() => {});
    }));
  }
  await Promise.all(jobs);
  if (end) await redis([['DEL', 'la:' + code]]).catch(() => {});
  return sent;
}
