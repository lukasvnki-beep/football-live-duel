// Anonymous usage stats + crash reports (Dec 5). Server side: api/ping.js.
// Stats: which screens are used and where people stop (open → match → draft → live → result).
// No cookie, no id saved on the phone, no email sent. Only "I'm here" says which account it is, when signed in. Only the real site counts (not previews or tests).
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
  const VIEW_STEP = { draft: 'draft', pass: 'draft', live: 'live', result: 'result', wait: 'online', join: 'online', seek: 'seek' };
  const q = [], seenV = new Set(), seenF = new Set();
  let t = null, view = '';

  function flush(beacon) {
    clearTimeout(t); t = null;
    if (!q.length || !ON) { q.length = 0; return; }
    const e = q.splice(0, 40), msg = { e };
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
    view = String(v || '');
    if (!/^[a-z0-9_]{1,24}$/.test(view)) return;
    if (!seenV.has(view)) { seenV.add(view); push(['v', view]); }
    if (VIEW_STEP[view]) step(VIEW_STEP[view]);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
  window.addEventListener('pagehide', () => flush(true));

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
  // "I'm here", for the online counter of the admin page: every 4 minutes while the app is on screen (random number, new at each launch)
  const me = Math.random().toString(36).slice(2, 12).padEnd(6, '0');
  let last = 0;
  const here = () => { if (document.visibilityState === 'hidden' || Date.now() - last < 235e3) return; last = Date.now(); push(view === 'live' ? ['on', me, 'd'] : ['on', me]); };
  here(); setInterval(here, 240e3);
  document.addEventListener('visibilitychange', here);
  window.FLDStats = { view: onView, step, report };
})();
