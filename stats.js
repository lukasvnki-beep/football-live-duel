// Anonymous usage stats + crash reports (Dec 5). Server side: api/ping.js.
// Stats: which screens are used and where people stop (open → match → draft → live → result).
// No cookie, no id saved on the phone, no email sent. Only "I'm here" says which account it is, when signed in. Only the real site counts (not previews or tests).
// Time on screen (Dec 23, Lukas): seconds per part of the app, only while it is really on screen, sent in small totals with the
// "I'm here" message or when the app is left. Nothing is saved on the phone for it (privacy.html says so).
// Crashes: the error message and where it happened, so it can be fixed fast (at most 5 per launch).
(function () {
  'use strict';
  const PROD = location.hostname === 'football-live-duel.vercel.app';
  let dev = false; try { dev = localStorage.getItem('fld.statsdev') === '1'; } catch (e) {}
  const ON = (PROD && !navigator.webdriver) || dev; // webdriver = a browser driven by a test, not a player
  const plat = (() => {
    try { const c = window.Capacitor; if (c && c.isNativePlatform && c.isNativePlatform()) return c.getPlatform(); } catch (e) {}
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? 'pwa' : 'web';
  })();
  // Opened with one of our tracking links (/l/<name>, api/_links.js): the name is only read from the page address, never saved
  const from = (/[?&]from=([a-z0-9-]{2,24})(?:&|$)/.exec(location.search) || [])[1] || '';
  const VIEW_STEP = { draft: 'draft', pass: 'draft', live: 'live', result: 'result', wait: 'online', join: 'online', seek: 'seek' };
  const q = [], seenV = new Set(), seenF = new Set();
  let t = null, view = '';

  function flush(beacon) {
    clearTimeout(t); t = null;
    const u = takeTime(beacon);
    if (!q.length || !ON) { q.length = 0; return; }
    const e = q.splice(0, 40), msg = { e };
    if (u) msg.u = u;
    // Signed in: say who is here, for the live map of the admin page (forgotten after 15 minutes, api/_kpi.js)
    if (e.some(x => x[0] === 'on')) try { const m = JSON.parse(localStorage.getItem('fld.me') || 'null'); if (m && m.id && m.token && localStorage.getItem('fld.acct')) msg.who = { id: m.id, token: m.token }; } catch (x) {}
    const body = JSON.stringify(msg);
    try {
      if (beacon && navigator.sendBeacon && navigator.sendBeacon('/api/ping', new Blob([body], { type: 'application/json' }))) return;
      fetch('/api/ping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    } catch (e) {}
  }
  function push(x) { if (!ON) return; q.push(x); if (!t) t = setTimeout(flush, 4000); }
  function step(s) { if (seenF.has(s)) return; seenF.add(s); push(['f', s]); }
  function onView(v) {
    tick();
    view = String(v || ''); part = where();
    if (!/^[a-z0-9_]{1,24}$/.test(view)) return;
    if (!seenV.has(view)) { seenV.add(view); push(['v', view]); }
    if (VIEW_STEP[view]) step(VIEW_STEP[view]);
    if (view === 'live' && String(solo()) !== told) { last = 0; here(); } // a duel against the computer starts: say it now, not in 4 minutes
  }

  // ---- time on screen ----
  const AWAY = 5 * 60e3; // back after more than 5 minutes away = a new visit
  const sec = {}; // milliseconds not sent yet, per part of the app
  let lastOn = 0, part = 'other', visit = 0, dayDone = '';
  const native = plat === 'ios' || plat === 'android';
  // A page reloaded in the browser is still the same visit. In the app, a reload only happens when coming back to it.
  try { const n = performance.getEntriesByType('navigation')[0]; if (native || document.wasDiscarded || !n || n.type !== 'reload') visit = 1; } catch (e) { visit = 1; }
  function where() {
    if (document.querySelector('.ito')) return 'other';
    if (document.querySelector('.jg-ov')) return 'keep';
    if (document.getElementById('lk-ov')) return 'locker';
    const a = window.FLDApp;
    return view === 'live' && !(a && a.S && a.S.tut) ? 'live' : view === 'shop' ? 'shop' : 'other'; // the guided duel is not a live duel
  }
  function tick() {
    if (document.visibilityState === 'hidden') return;
    const now = Date.now(), gap = now - lastOn;
    if (lastOn && gap > AWAY) visit = 1;
    else if (gap > 0 && gap < 15e3) sec[part] = (sec[part] || 0) + gap; // a longer gap = the phone was asleep
    lastOn = now; part = where();
  }
  function leave() { // last seconds before the app goes out of sight
    const gap = Date.now() - lastOn; if (lastOn && gap > 0 && gap < 15e3) sec[part] = (sec[part] || 0) + gap;
    if (lastOn) lastOn = Date.now();
  }
  function back() { const gap = Date.now() - lastOn; if (lastOn && gap > AWAY) visit = 1; lastOn = Date.now(); part = where(); }
  // Puts the time in the queue when it is worth a message. Returns the account id when this phone has not been counted today yet.
  function takeTime(leaving) {
    const ms = Object.values(sec).reduce((a, b) => a + b, 0);
    if (!ON || ms < (leaving ? (visit ? 2e3 : 10e3) : 120e3)) return '';
    const o = {}; for (const k in sec) { const s = Math.floor(sec[k] / 1000); if (s) { o[k] = s; sec[k] -= s * 1000; } }
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }), fresh = day !== dayDone; dayDone = day;
    q.unshift(['t', o, visit, fresh ? 1 : 0]); visit = 0;
    if (fresh) try { const m = JSON.parse(localStorage.getItem('fld.me') || 'null'); if (m && m.id && localStorage.getItem('fld.acct')) return m.id; } catch (e) {}
    return '';
  }
  if (document.visibilityState !== 'hidden') back();
  setInterval(tick, 5e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { leave(); flush(true); } else back(); });
  window.addEventListener('pagehide', () => { if (document.visibilityState !== 'hidden') leave(); flush(true); });

  // ---- crashes ----
  let sent = 0; const sentK = new Set();
  function report(m, s, l, c, k) {
    m = String(m || '').slice(0, 300);
    if (!m || sent >= 5) return;
    if (/^Script error\.?$/.test(m) || /ResizeObserver loop|extension:\/\/|webkit-masked-url|Load failed|NetworkError|Failed to fetch|AbortError/i.test(m + ' ' + (s || ''))) return;
    const key = m + s + l; if (sentK.has(key)) return; sentK.add(key); sent++;
    if (!ON && !/^(localhost|127\.)/.test(location.hostname)) return;
    const body = JSON.stringify({ err: { m, s: String(s || '').slice(0, 120), l, c, k: String(k || '').slice(0, 1200), v: view, p: plat } });
    try { fetch('/api/ping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {}); } catch (e) {}
  }
  window.addEventListener('error', e => {
    if (!e || (e.target && e.target !== window)) return; // a missing image is not a crash
    report(e.message, e.filename, e.lineno, e.colno, e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', e => {
    const r = e && e.reason; if (!r || r.status || r.signin) return; // server answers (wrong code, sign in again…) are handled by the app
    report(r.message || String(r), r.fileName || '', r.lineNumber || 0, 0, r.stack);
  });

  let lang = 'en'; try { lang = (JSON.parse(localStorage.getItem('fld.lang') || 'null') || (navigator.language || 'en')).slice(0, 2); } catch (e) {}
  push(['open', plat, ['en', 'fr', 'es', 'de', 'it'].includes(lang) ? lang : 'other']);
  if (from) try { const n = performance.getEntriesByType('navigation')[0]; if (!n || n.type === 'navigate') push(['s', from]); } catch (e) {} // a reload is not a new click
  // "I'm here", for the online counter of the admin page: every 4 minutes while the app is on screen (random number, new at each launch)
  const me = Math.random().toString(36).slice(2, 12).padEnd(6, '0');
  let last = 0, told = '';
  // Duel against the computer going on: its match and kickoff. The server knows nothing else of a duel played on the phone.
  const solo = () => { try { const a = JSON.parse(localStorage.getItem('fld.active') || 'null'), ko = a && a.mode === 'cpu' && a.fx && a.fx.apiId ? Date.parse(a.fx.kickoff) : 0; return ko && Date.now() - ko < 4 * 3600e3 ? [a.fx.apiId, ko] : []; } catch (e) { return []; } };
  const here = () => { if (document.visibilityState === 'hidden' || Date.now() - last < 235e3) return; last = Date.now(); const c = solo(); told = String(c); const i = q.findIndex(x => x[0] === 'on'); if (i >= 0) q.splice(i, 1); push(['on', me, view === 'live' ? 'd' : '', ...c]); };
  here(); setInterval(here, 240e3);
  document.addEventListener('visibilitychange', here);
  window.FLDStats = { view: onView, step, report, from };
})();
