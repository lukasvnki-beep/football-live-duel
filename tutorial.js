// Guided first duel (Dec 5, strict Dec 20, much shorter Dec 22: Lukas wants 4 quick steps at most, no waiting for full time).
// On the very first launch the app goes straight into a short practice duel against the computer. Each step is one small
// bubble (1/4 to 4/4) next to a glowing ring, only the highlighted thing can be tapped, "Skip" is always visible:
// 1 pick 2 players (locked in by itself) → 2 start the match, one of your players scores at once → 3 you get points
// → 4 "you can also use power-ups" (nothing to tap) → straight to full time, the win, then the welcome pack
// (avatar.js welcomePack) and the match list. About 20 seconds.
// Replay it any time from Rules ("▶ Guided duel"). index.html: startTut(), endTut(), S.tut, tutEngine(), cpuPowers().
(function () {
  'use strict';
  const CSS = `
.tutdim{position:fixed;z-index:9990;pointer-events:none;border-radius:16px;box-shadow:0 0 0 3px #64efb0,0 0 0 9999px rgba(3,8,15,.55),0 0 24px 6px rgba(100,239,176,.55);transition:transform .25s ease,width .25s ease,height .25s ease,opacity .2s;left:0;top:0;opacity:0;animation:tutglow 1.4s ease-in-out infinite}
@keyframes tutglow{50%{box-shadow:0 0 0 3px #64efb0,0 0 0 9999px rgba(3,8,15,.55),0 0 34px 12px rgba(100,239,176,.35)}}
.tuthand{position:fixed;z-index:9992;pointer-events:none;left:0;top:0;font-size:38px;line-height:1;opacity:0;transition:transform .25s ease,opacity .2s;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}
.tuthand i{display:block;font-style:normal;animation:tutpoke .9s ease-in-out infinite}
.tuthand.up i{animation-name:tutpokeup}
@keyframes tutpoke{50%{transform:translateY(8px)}}@keyframes tutpokeup{50%{transform:translateY(-8px)}}
.tuttip{position:fixed;z-index:9993;pointer-events:none;left:0;top:0;opacity:0;transition:transform .25s ease,opacity .2s;background:#64efb0;color:#04150c;font:700 1rem/1.25 Inter,sans-serif;padding:10px 14px;border-radius:16px;width:max-content;max-width:min(300px,calc(100vw - 20px));box-shadow:0 6px 20px rgba(0,0,0,.4)}
.tuttip b{display:block;font:800 .72rem/1 Inter,sans-serif;letter-spacing:.08em;opacity:.6;margin-bottom:4px}
.tuttip.mid{left:50%;top:40%}
.tuttip.nudge{animation:tutnudge .35s}
@keyframes tutnudge{25%{margin-left:-6px}75%{margin-left:6px}}
.tutskip{position:fixed;z-index:9994;top:calc(10px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));right:12px;background:rgba(17,31,49,.95);color:#eaf2fb;border:1px solid #64efb0;border-radius:999px;padding:8px 16px;font:700 .95rem Inter,sans-serif}
@media (prefers-reduced-motion:reduce){.tutdim,.tuthand i,.tuttip.nudge{animation:none}}`;
  let iv = null, dim, hand, tip, skip, last = null, liveAt = 0, goalAt = 0, pts = 0, over = 0, tries = 0;
  const A = () => window.FLDApp;

  function mk(tag, cls, html) { const d = document.createElement(tag); d.className = cls; if (html) d.innerHTML = html; document.body.appendChild(d); return d; }
  function build() {
    if (!document.getElementById('tutcss')) { const st = document.createElement('style'); st.id = 'tutcss'; st.textContent = CSS; document.head.appendChild(st); }
    dim = mk('div', 'tutdim'); hand = mk('div', 'tuthand', '<i>👆</i>'); tip = mk('div', 'tuttip');
    skip = mk('button', 'tutskip'); skip.textContent = 'Skip'; skip.onclick = () => end(false);
  }
  // Only the highlighted thing (or Skip) can be tapped during the guided duel.
  let self = false; // a tap made by the guide itself
  const tap = el => { if (!el || !el.isConnected) return; self = true; try { el.click(); } finally { self = false; } };
  function guard(e) {
    if (self) return;
    const a = A(); if (!a || !a.S.tut || !dim) return;
    if (a.S.view === 'result') return; // the end screen (winner close-up, rewards) works as usual
    const t = e.target, el = last && last[0];
    if (t.closest && t.closest('.tutskip')) return;
    if (el && el.contains(t)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (el && el.isConnected && !inView(el)) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); // bring it back on screen
    if (tip) { tip.classList.remove('nudge'); void tip.offsetWidth; tip.classList.add('nudge'); }
  }
  function teardown() {
    clearInterval(iv); iv = null; window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place);
    document.removeEventListener('click', guard, true);
    [dim, hand, tip, skip].forEach(x => x && x.remove()); dim = hand = tip = skip = null; last = null;
  }
  function begin() {
    teardown(); build(); liveAt = goalAt = pts = over = tries = 0;
    iv = setInterval(stepTick, 250);
    window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
    document.addEventListener('click', guard, true);
    if (window.FLDStats) FLDStats.step('tut_start');
  }
  function end(done, account) {
    if (done && window.FLDStats) FLDStats.step('tut_done');
    teardown();
    const a = A(); if (a && a.S.tut) a.endTut();
    if (account && a) a.needAccount(() => a.go('home')); // "Create my account to keep it" on the welcome pack
  }
  function finish() {
    if (window.FLDAvatar && FLDAvatar.welcomePack) FLDAvatar.welcomePack(acc => end(true, acc)); else end(true);
  }

  const vis = el => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const inView = el => { const r = el.getBoundingClientRect(); return r.top >= 40 && r.bottom <= innerHeight - (el.classList.contains('prow') ? 96 : 10); };
  // What to point at right now: [element, words, step 1-4, nothing to tap]
  function target() {
    const S = A().S;
    if (S.view === 'draft') {
      const mine = (S.picks && S.picks[0]) || [];
      if (mine.length >= 2) { const l = document.getElementById('lock'); if (l && !l.disabled && !l.dataset.auto) { l.dataset.auto = 1; setTimeout(() => tap(l), 450); } return null; }
      if (last && last[0] && last[0].classList.contains('prow') && last[0].isConnected && !/✓/.test(last[0].textContent)) return [last[0], mine.length ? 'One more player' : 'Pick 2 players', 1];
      const rows = [...document.querySelectorAll('.prow')].filter(r => vis(r) && !r.disabled && !/✓/.test(r.textContent));
      // in-form midfielders score the most in the practice match
      const r = rows.find(x => /★★★/.test(x.textContent) && /\bMID\b/.test(x.textContent)) || rows.find(x => inView(x) && /★★★/.test(x.textContent)) || rows.find(inView) || rows[0];
      return r ? [r, mine.length ? 'One more player' : 'Pick 2 players', 1] : null;
    }
    if (S.view === 'reveal') { const k = document.getElementById('ko'); return k ? [k, 'Start the match', 2] : null; }
    if (S.view === 'live') {
      const E = S.eng; if (!E) return null;
      if (!liveAt) {
        liveAt = Date.now();
        if (!S.pen) S.pen = { at: Date.now(), res: { winner: null, late: true } }; // no half-time shootout in the guided duel
      }
      const t = Date.now();
      if (!goalAt) { if (E.cursor >= 1) goalAt = t; return null; } // tutEngine() puts a goal of yours in the 2nd minute
      if (!pts) { if (t > goalAt + 6000 || (t > goalAt + 900 && !document.querySelector('.fx-goal'))) pts = t; return null; } // after the goal animation
      if (t < pts + 2400) return [document.getElementById('board'), 'Your player scored: you win points!', 3, 1];
      if (t < pts + 5000) return [document.getElementById('pwopen'), 'You can also use power-ups', 4, 1];
      if (!over) { over = 1; const k = document.getElementById('skip'); setTimeout(() => tap(k), 0); }
      return null;
    }
    return null;
  }
  function stepTick() {
    const a = A(); if (!a) return;
    const S = a.S;
    if (!S.tut) { teardown(); return; }
    if (!['draft', 'reveal', 'live', 'result'].includes(S.view)) { end(false); return; } // left with the back button
    if (S.view === 'result') {
      last = null; place();
      if (over < 2 && !document.getElementById('wcam')) { over = 2; if (skip) skip.hidden = true; setTimeout(finish, 250); } // after the winner close-up
      return;
    }
    const t = target();
    if (t && t[0]) { // bring it on screen, above the button bar (again if the page moved meanwhile)
      if (!last || t[0] !== last[0]) tries = 0;
      if (!inView(t[0]) && tries++ % 4 === 0) t[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    last = t; place();
  }
  function place() {
    if (!dim) return;
    const t = last;
    if (!t) { [dim, hand, tip].forEach(x => x.style.opacity = '0'); return; }
    const key = t[2] + '|' + t[1] + '|' + (t[3] ? 1 : 0);
    if (tip.dataset.k !== key) {       // (the text is translated in place by settings.js)
      tip.dataset.k = key;
      tip.innerHTML = `<b>${t[2]}/4</b><span></span>`;
      tip.querySelector('span').textContent = t[1];
    }
    const show = !!(t[0] && vis(t[0]));
    tip.style.opacity = '1';
    if (!show) {                       // nothing to tap: the bubble sits in the middle of the screen
      dim.style.opacity = hand.style.opacity = '0';
      tip.classList.add('mid'); tip.style.transform = 'translate(-50%,-50%)'; return;
    }
    tip.classList.remove('mid');
    dim.style.opacity = '1'; hand.style.opacity = t[3] ? '0' : '1';
    const r = t[0].getBoundingClientRect(), pad = 6;
    dim.style.width = (r.width + pad * 2) + 'px'; dim.style.height = (r.height + pad * 2) + 'px';
    dim.style.transform = `translate(${r.left - pad}px,${r.top - pad}px)`;
    const th = tip.offsetHeight || 60, tw = tip.offsetWidth || 200;
    const below = r.bottom + 60 + th < innerHeight;        // finger + bubble under the target; else above it
    const cx = Math.min(innerWidth - 40, Math.max(8, r.left + r.width / 2 - 19));
    hand.classList.toggle('up', below); hand.firstChild.textContent = below ? '👆' : '👇';
    hand.style.transform = `translate(${cx}px,${below ? r.bottom + 8 : r.top - 52}px)`;
    // a big target (the score board) gets the bubble on top of its lower part, no finger
    if (r.height > innerHeight * 0.45) { hand.style.opacity = '0'; tip.style.transform = `translate(${(innerWidth - tw) / 2}px,${Math.min(innerHeight - th - 20, r.top + 120)}px)`; return; }
    const tx = Math.min(innerWidth - tw - 10, Math.max(10, r.left + r.width / 2 - tw / 2));
    tip.style.transform = `translate(${tx}px,${below ? r.bottom + 54 : Math.max(10, r.top - 58 - th)}px)`;
  }
  window.FLDTut = { begin, end };
})();
