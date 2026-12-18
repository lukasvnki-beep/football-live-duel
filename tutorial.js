// Guided first duel (Dec 5). On the very first launch the app goes straight into a short practice duel
// against the computer (the practice match). Nothing to read: a glowing ring and a bouncing finger show what to tap,
// with 2–3 words at most. Pick 2 players → lock in → kick off → play a power-up → the match runs fast to full time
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
.tuttip{position:fixed;z-index:9993;pointer-events:none;left:0;top:0;opacity:0;transition:transform .25s ease,opacity .2s;background:#64efb0;color:#04150c;font:800 1.05rem/1.1 "Barlow Condensed",Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;padding:8px 14px;border-radius:999px;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.4)}
.tutskip{position:fixed;z-index:9994;top:calc(10px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));right:12px;background:rgba(17,31,49,.9);color:#a9bbcf;border:1px solid #294056;border-radius:999px;padding:6px 14px;font:600 .85rem Inter,sans-serif}
.tutcta{position:fixed;z-index:9994;left:16px;right:16px;bottom:calc(18px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));max-width:520px;margin:0 auto;border:0;border-radius:16px;padding:16px;background:#64efb0;color:#04150c;font:800 1.35rem/1 "Barlow Condensed",Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;box-shadow:0 10px 30px rgba(100,239,176,.35);animation:tutin .4s ease-out both}
@keyframes tutin{from{transform:translateY(30px);opacity:0}}
@media (prefers-reduced-motion:reduce){.tutdim,.tuthand i{animation:none}}`;
  let iv = null, dim, hand, tip, skip, cta, last = null, liveAt = 0, sped = 0, tries = 0;
  const A = () => window.FLDApp;

  function mk(tag, cls, html) { const d = document.createElement(tag); d.className = cls; if (html) d.innerHTML = html; document.body.appendChild(d); return d; }
  function build() {
    if (!document.getElementById('tutcss')) { const st = document.createElement('style'); st.id = 'tutcss'; st.textContent = CSS; document.head.appendChild(st); }
    dim = mk('div', 'tutdim'); hand = mk('div', 'tuthand', '<i>👆</i>'); tip = mk('div', 'tuttip');
    skip = mk('button', 'tutskip'); skip.textContent = 'Skip'; skip.onclick = () => end(false);
  }
  function teardown() {
    clearInterval(iv); iv = null; window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place);
    [dim, hand, tip, skip, cta].forEach(x => x && x.remove()); dim = hand = tip = skip = cta = null; last = null;
  }
  function begin() {
    teardown(); build(); liveAt = 0; sped = 0; tries = 0;
    iv = setInterval(stepTick, 250);
    window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
    if (window.FLDStats) FLDStats.step('tut_start');
  }
  function end(done) {
    if (done && window.FLDStats) FLDStats.step('tut_done');
    teardown();
    if (A() && A().S.tut) A().endTut();
  }

  const vis = el => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const inView = el => { const r = el.getBoundingClientRect(); return r.top >= 40 && r.bottom <= innerHeight - 10; };
  // What to point at right now: [element, words] or null
  function target() {
    const S = A().S;
    if (S.view === 'draft') {
      const mine = (S.picks && S.picks[0]) || [];
      if (mine.length >= 2) { const l = document.getElementById('lock'); return l && !l.disabled ? [l, 'Lock in'] : null; }
      if (last && last[0].classList.contains('prow') && last[0].isConnected && !/✓/.test(last[0].textContent)) return last;
      const rows = [...document.querySelectorAll('.prow')].filter(r => vis(r) && !r.disabled && !/✓/.test(r.textContent));
      // in-form midfielders score the most in the practice match
      const r = rows.find(x => /★★★/.test(x.textContent) && /\bMID\b/.test(x.textContent)) || rows.find(x => inView(x) && /★★★/.test(x.textContent)) || rows.find(inView) || rows[0];
      return r ? [r, mine.length ? 'One more' : 'Pick 2 players'] : null;
    }
    if (S.view === 'reveal') { const k = document.getElementById('ko'); return k ? [k, 'Kick off!'] : null; }
    if (S.view === 'live') {
      const E = S.eng; if (!E) return null;
      if (!liveAt) {
        liveAt = Date.now();
        if (!S.pen) S.pen = { at: Date.now(), res: { winner: null, late: true } }; // no half-time shootout in the guided duel
        speed(2);
      }
      const used = (S.powers || []).some(p => p.owner === 0);
      if (used) { if (!sped) { sped = 1; speed(4); } return null; }
      if (Date.now() - liveAt < 3500) { const b = document.querySelector('#board .side, #board [class*="side"]') || document.getElementById('board'); return b ? [b, '+ points live'] : null; }
      const sh = document.getElementById('sheet');
      if (sh) {
        const t = sh.querySelector('[data-pwt]'); if (t) return [t, 'This one'];
        const d = sh.querySelector('[data-pw="0:double"]:not([disabled])') || sh.querySelector('[data-pw^="0:"]:not([disabled])');
        return d ? [d, '×2 points'] : null;
      }
      const pw = document.getElementById('pwopen');
      return pw && !pw.disabled ? [pw, 'Power-up'] : null;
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
      if (!cta) {
        cta = mk('button', 'tutcta'); cta.textContent = 'Play for real ⚽'; cta.onclick = () => { a.buzz && a.buzz(30); end(true); };
        if (skip) skip.hidden = true;
      }
      last = null; place(); return;
    }
    const t = target();
    if (t && (!last || t[0] !== last[0])) {
      if (!inView(t[0]) && tries++ < 3) t[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (!last || t[0] !== last[0]) tries = 0;
    }
    last = t; place();
  }
  function place() {
    if (!dim) return;
    const t = last;
    const show = !!(t && vis(t[0]));
    [dim, hand, tip].forEach(x => x.style.opacity = show ? '1' : '0');
    if (!show) return;
    const r = t[0].getBoundingClientRect(), pad = 6;
    dim.style.width = (r.width + pad * 2) + 'px'; dim.style.height = (r.height + pad * 2) + 'px';
    dim.style.transform = `translate(${r.left - pad}px,${r.top - pad}px)`;
    if (tip.dataset.k !== t[1]) { tip.dataset.k = t[1]; tip.textContent = t[1]; } // (the text may be translated in place)
    const below = r.bottom + 110 < innerHeight;            // finger under the target, pointing up; else above, pointing down
    const cx = Math.min(innerWidth - 40, Math.max(8, r.left + r.width / 2 - 19));
    hand.classList.toggle('up', below); hand.firstChild.textContent = below ? '👆' : '👇';
    hand.style.transform = `translate(${cx}px,${below ? r.bottom + 8 : r.top - 52}px)`;
    const tw = tip.offsetWidth || 120, tx = Math.min(innerWidth - tw - 10, Math.max(10, r.left + r.width / 2 - tw / 2));
    tip.style.transform = `translate(${tx}px,${below ? r.bottom + 54 : r.top - 96}px)`;
  }
  window.FLDTut = { begin, end };
})();
