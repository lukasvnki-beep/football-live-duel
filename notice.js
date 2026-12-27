// Emergency switches and the message to players (Dec 25, Lukas). Both are set on /admin.html; the server side is api/_control.js.
// index.html gives this file the answer of /api/ping (app opened, back on screen, every 5 minutes) and calls paint() at each screen.
// The message shows at the top of the main screens (and of a live duel if chosen so) until the player closes it: the only thing
// kept on the phone is the number of the message that was closed.
(function () {
  'use strict';
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const T = s => (window.FLDSettings && FLDSettings.t ? FLDSettings.t(s) : s);
  const TABS = ['home', 'duels', 'shop', 'friends', 'ranking', 'profile', 'rules', 'settings'];
  const PAUSED = 'This is paused for a moment. Try again a little later.';
  let off = new Set(), on = new Set(), msg = null, view = '', tut = false, el = null;

  const css = document.createElement('style');
  css.textContent = `.annc{position:sticky;top:calc(max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)) + 8px);z-index:8;box-sizing:border-box;max-width:528px;width:calc(100% - 32px);margin:10px auto 0;display:flex;align-items:flex-start;gap:10px;padding:12px 6px 12px 14px;border-radius:16px;background:#12344a;border:1px solid var(--accent);color:var(--text);box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:.92rem;line-height:1.4}
.annc p{margin:0;flex:1;min-width:0;overflow-wrap:anywhere}.annc button{flex:none;width:44px;height:44px;margin:-9px 0;border:0;background:none;color:inherit;font:inherit;font-size:1.2rem;cursor:pointer}
.annc+.acbar{margin-top:8px}`;
  document.head.appendChild(css);

  function text() { const l = (window.FLDSettings && FLDSettings.lang()) || 'en', t = msg.t || {}; return t[l] || (l === 'fr' ? t.fr || t.en : t.en || t.fr) || ''; }
  function paint(v, guided) {
    if (v !== undefined) { view = v; tut = !!guided; }
    const show = msg && !tut && !(msg.until && msg.until < Date.now()) && LS.get('fld.annc') !== msg.id && (TABS.includes(view) || (msg.live && view === 'live')) && !document.querySelector('.ito');
    if (!show) { if (el) { el.remove(); el = null; } return; }
    if (!el) {
      el = document.createElement('div'); el.className = 'annc'; el.setAttribute('role', 'status');
      el.innerHTML = '<span aria-hidden="true">📣</span><p data-noi18n></p><button>✕</button>';
      el.querySelector('button').onclick = () => { LS.set('fld.annc', msg && msg.id); paint(); };
      document.body.insertBefore(el, document.getElementById('acbar'));
    }
    const p = el.querySelector('p'), t = text(); if (p.textContent !== t) p.textContent = t;
    el.querySelector('button').setAttribute('aria-label', T('Close'));
  }
  // True if the feature is on. If it is off, says so.
  function ok(k) { if (!off.has(k)) return true; const a = window.FLDApp; if (a && a.toast) a.toast(PAUSED); return false; }
  window.FLDCtl = {
    PAUSED, ok, paint, off: k => off.has(k), on: k => on.has(k), // on: only for what is off until switched on (the optional videos)
    // Answer of /api/ping. Returns true if a switch changed
    set(b) { const n = new Set(b.off || []), ch = n.size !== off.size || [...n].some(k => !off.has(k)); off = n; on = new Set(b.on || []); msg = b.msg || null; paint(); return ch; },
    // The server has just refused this feature: no need to wait for the next answer
    refused(k) { if (k) { off.add(k); on.delete(k); } }
  };
})();
