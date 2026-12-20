// Guided first duel (Dec 5, made shorter and strict Dec 20). On the very first launch the app goes straight into a
// short practice duel against the computer (the practice match). 4 steps, each a small bubble (1/4 … 4/4) next to a
// glowing ring: only the highlighted thing can be tapped (taps anywhere else are blocked), "Skip" is always visible. Pick 2 players → lock in → kick off → play a power-up → the match runs fast to full time
// → "Play for real". Then the normal account + name step, then the match list.
// The computer plays no power-ups and there's no half-time shootout here, so it stays short (about a minute).
// Replay it any time from Rules ("▶ Guided duel"). index.html: startTut(), endTut(), S.tut, cpuPowers().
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
.tuttip button{pointer-events:auto;display:block;margin-top:9px;width:100%;border:0;border-radius:10px;padding:9px;background:#04150c;color:#64efb0;font:800 1rem/1 "Barlow Condensed",Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase}
.tuttip.mid{left:50%;top:40%}
.tuttip.nudge{animation:tutnudge .35s}
@keyframes tutnudge{25%{margin-left:-6px}75%{margin-left:6px}}
.tutskip{position:fixed;z-index:9994;top:calc(10px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));right:12px;background:rgba(17,31,49,.95);color:#eaf2fb;border:1px solid #64efb0;border-radius:999px;padding:8px 16px;font:700 .95rem Inter,sans-serif}
.tutcta{position:fixed;z-index:9994;left:16px;right:16px;bottom:calc(18px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));max-width:520px;margin:0 auto;border:0;border-radius:16px;padding:16px;background:#64efb0;color:#04150c;font:800 1.35rem/1 "Barlow Condensed",Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;box-shadow:0 10px 30px rgba(100,239,176,.35);animation:tutin .4s ease-out both}
@keyframes tutin{from{transform:translateY(30px);opacity:0}}
@media (prefers-reduced-motion:reduce){.tutdim,.tuthand i,.tuttip.nudge{animation:none}}`;
  let iv = null, dim, hand, tip, skip, cta, last = null, liveAt = 0, sped = 0, tries = 0, seenPts = 0;
  const A = () => window.FLDApp;

  function mk(tag, cls, html) { const d = document.createElement(tag); d.className = cls; if (html) d.innerHTML = html; document.body.appendChild(d); return d; }
  function build() {
    if (!document.getElementById('tutcss')) { const st = document.createElement('style'); st.id = 'tutcss'; st.textContent = CSS; document.head.appendChild(st); }
    dim = mk('div', 'tutdim'); hand = mk('div', 'tuthand', '<i>👆</i>'); tip = mk('div', 'tuttip');
    skip = mk('button', 'tutskip'); skip.textContent = 'Skip'; skip.onclick = () => end(false);
  }
  // Only the highlighted thing (or Skip / the bubble's OK / the last button) can be tapped during the guided duel.
  function guard(e) {
    const a = A(); if (!a || !a.S.tut || !dim) return;
    if (a.S.view === 'result') return; // the end screen (winner close-up, rewards) works as usual
    const t = e.target, el = last && last[0];
    if (t.closest && t.closest('.tutskip,.tutcta,.tuttip')) return;
    if (el && el.contains(t)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (el && el.isConnected && !inView(el)) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); // bring it back on screen
    if (tip) { tip.classList.remove('nudge'); void tip.offsetWidth; tip.classList.add('nudge'); }
  }
  function teardown() {
    clearInterval(iv); iv = null; window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place);
    document.removeEventListener('click', guard, true);
    [dim, hand, tip, skip, cta].forEach(x => x && x.remove()); dim = hand = tip = skip = cta = null; last = null;
  }
  function begin() {
    teardown(); build(); liveAt = 0; sped = 0; tries = 0; seenPts = 0;
    iv = setInterval(stepTick, 250);
    window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
    document.addEventListener('click', guard, true);
    if (window.FLDStats) FLDStats.step('tut_start');
  }
  function end(done) {
    if (done && window.FLDStats) FLDStats.step('tut_done');
    teardown();
    if (A() && A().S.tut) A().endTut();
  }

  const vis = el => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const inView = el => { const r = el.getBoundingClientRect(); return r.top >= 40 && r.bottom <= innerHeight - 10; };
  // What to point at right now: [element or null, words, step 1-4, with an OK button]
  function target() {
    const S = A().S;
    if (S.view === 'draft') {
      const mine = (S.picks && S.picks[0]) || [];
      if (mine.length >= 2) { const l = document.getElementById('lock'); return l && !l.disabled ? [l, 'Confirm your 2 players', 1] : null; }
      if (last && last[0] && last[0].classList.contains('prow') && last[0].isConnected && !/✓/.test(last[0].textContent)) return [last[0], mine.length ? 'One more player' : 'Pick 2 players for your team', 1];
      const rows = [...document.querySelectorAll('.prow')].filter(r => vis(r) && !r.disabled && !/✓/.test(r.textContent));
      // in-form midfielders score the most in the practice match
      const r = rows.find(x => /★★★/.test(x.textContent) && /\bMID\b/.test(x.textContent)) || rows.find(x => inView(x) && /★★★/.test(x.textContent)) || rows.find(inView) || rows[0];
      return r ? [r, mine.length ? 'One more player' : 'Pick 2 players for your team', 1] : null;
    }
    if (S.view === 'reveal') { const k = document.getElementById('ko'); return k ? [k, 'Start the match', 2] : null; }
    if (S.view === 'live') {
      const E = S.eng; if (!E) return null;
      if (!liveAt) {
        liveAt = Date.now();
        if (!S.pen) S.pen = { at: Date.now(), res: { winner: null, late: true } }; // no half-time shootout in the guided duel
        speed(2);
      }
      const used = (S.powers || []).some(p => p.owner === 0);
      if (used) { if (!sped) { sped = 1; speed(4); } return [null, 'Nice! The match now runs fast to the end.', 4]; }
      if (!seenPts) { const b = document.getElementById('board'); return b ? [b, 'Your players score points with every action: passes, shots, goals…', 3, 1] : null; }
      const sh = document.getElementById('sheet');
      if (sh) {
        const t = sh.querySelector('[data-pwt]'); if (t) return [t, 'On this player', 4];
        const d = sh.querySelector('[data-pw="0:double"]:not([disabled])') || sh.querySelector('[data-pw^="0:"]:not([disabled])');
        return d ? [d, 'Take ×2 points', 4] : null;
      }
      const pw = document.getElementById('pwopen');
      return pw && !pw.disabled ? [pw, 'Use a power-up to score more', 4] : null;
    }
    return null;
  }
  function speed(n) {
    const S = A().S; if (S.speed === n) return;
    S.speed = n; A().startTimer();
    document.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.s === n)));
  }
  function stepTick() {
    const a = A(); if (!a) return;
    const S = a.S;
    if (!S.tut) { teardown(); return; }
    if (!['draft', 'reveal', 'live', 'result'].includes(S.view)) { end(false); return; } // left with the back button
    if (S.view === 'result') {
      if (!cta && !document.getElementById('wcam')) { // after the winner close-up
        cta = mk('button', 'tutcta'); cta.textContent = 'Play for real ⚽'; cta.onclick = () => { a.buzz && a.buzz(30); end(true); };
        if (skip) skip.hidden = true;
      }
      last = null; place(); return;
    }
    const t = target();
    if (t && t[0] && (!last || t[0] !== last[0])) {
      if (!inView(t[0]) && tries++ < 3) t[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (!last || t[0] !== last[0]) tries = 0;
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
      tip.innerHTML = `<b>${t[2]}/4</b><span></span>${t[3] ? '<button type="button">OK</button>' : ''}`;
      tip.querySelector('span').textContent = t[1];
      const ok = tip.querySelector('button'); if (ok) ok.onclick = () => { seenPts = 1; A().buzz && A().buzz(15); stepTick(); };
    }
    const show = !!(t[0] && vis(t[0]));
    tip.style.opacity = '1';
    if (!show) {                       // nothing to tap: the bubble sits in the middle of the screen
      dim.style.opacity = hand.style.opacity = '0';
      tip.classList.add('mid'); tip.style.transform = 'translate(-50%,-50%)'; return;
    }
    tip.classList.remove('mid');
    [dim, hand].forEach(x => x.style.opacity = '1');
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
