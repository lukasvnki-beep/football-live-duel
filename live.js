// Instant chat and emotes (Dec 22): one open line (Server-Sent Events) to the chat server while an online duel is on screen.
// The server speaks first when there is a message, so the phone stops asking every 3-4 s (index.html: syncOnce, openChat, chatBusy).
// Line cut, server down or no line at all: up() is false and the app asks like before. Nothing is lost, messages are in the database.
(() => {
  const VIEWS = ['wait', 'flip', 'draft', 'reveal', 'live', 'result'];
  const QUIET = 60000; // the server gives a sign of life every 25 s: after a minute of silence the line is dead
  let es = null, code = '', ok = false, beat = 0, since = 0, tries = 0, next = 0;
  const want = () => {
    const A = window.FLDApp, S = A && A.S, st = S && S.online && S.online.state;
    return S && S.mode === 'online' && !S.watch && !document.hidden && st && st.live && VIEWS.includes(S.view) ? st : null;
  };
  function shut() { if (es) es.close(); es = null; ok = false; }
  function lost() {
    shut();
    // Wait a random time, longer after each failure (4 s to 5 min): thousands of phones must not all come back at the same instant
    next = Date.now() + Math.min(300e3, 4000 * 2 ** tries++) * (.5 + Math.random() / 2);
    if (window.FLDApp.lineLost) window.FLDApp.lineLost();
  }
  function open(st) {
    code = st.code; beat = Date.now();
    const s = es = new EventSource(st.live);
    s.addEventListener('b', () => {
      if (s !== es) return; beat = Date.now();
      if (!ok) { ok = true; since = beat; if (tries) window.FLDApp.syncOnce(); } // back after a cut: fetch what was missed
    });
    s.onmessage = e => {
      if (s !== es) return; beat = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      const o = window.FLDApp.S.online; if (m && m.id && o && o.code === code) window.FLDApp.gotLive(m);
    };
    s.onerror = () => { if (s === es) lost(); };
  }
  function tick() {
    const st = want();
    if (!st) { if (es) shut(); return; }
    if (es && code !== st.code) shut();
    if (es && Date.now() - beat > (ok ? QUIET : 15000)) lost();
    if (ok && Date.now() - since > 30000) tries = 0; // a line that holds: the next cut starts from a short wait again
    if (!es && Date.now() >= next) open(st);
  }
  if (window.EventSource) {
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) next = Math.min(next, Date.now() + 1000); tick(); });
    addEventListener('online', () => { next = 0; tick(); });
  }
  window.FLDLive = { up: () => ok };
})();
