// First launch (Dec 7, cut to 2 screens Dec 20): 1) welcome + language (tap to choose, Continue to confirm: Dec 23, against wrong taps), 2) 1 of 4 starter
// characters. The country is guessed from the phone's language settings and can be changed later in the Profile.
// Shown once, before the guided first duel (tutorial.js). Saved on this phone; pushed to the account at sign-in
// (avatar.js sends the look when the account has none yet, index.html sends the country if the account has none).
(function () {
  'use strict';
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const T = s => (window.FLDSettings ? FLDSettings.t(s) : s);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CSS = `
.ito{position:fixed;inset:0;z-index:9980;background:radial-gradient(90% 60% at 50% 30%,#14304d 0%,var(--bg,#08111e) 70%);color:var(--text,#eaf2fb);display:flex;flex-direction:column;padding:calc(20px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px))) 20px calc(18px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));overflow:hidden}
.ito h1{font-family:var(--display,"Barlow Condensed",sans-serif);text-transform:uppercase;font-size:2.4rem;line-height:1;margin:6px 0 4px;text-align:center}
.ito .sub{text-align:center;color:var(--muted,#9fb2c6);font-size:.92rem;margin:0 0 10px}
.ito .dots{display:flex;gap:6px;justify-content:center;margin-bottom:8px}.ito .dots i{width:7px;height:7px;border-radius:50%;background:#294056}.ito .dots i.on{background:var(--accent,#64efb0);width:20px;border-radius:4px}
.ito .mid{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;justify-content:center}
.ito .langs{display:flex;flex-direction:column;gap:10px;max-width:380px;margin:0 auto;width:100%}
.ito .langs button{display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;border:2px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:inherit;font:inherit;font-size:1.15rem;font-weight:800;cursor:pointer}
.ito .langs button.on{border-color:var(--accent,#64efb0);background:rgba(100,239,176,.1)}
.ito .big{flex:1;min-height:160px;max-height:360px;width:100%}
.ito .cname{text-align:center;font-family:var(--display,"Barlow Condensed",sans-serif);font-size:1.7rem;text-transform:uppercase;color:var(--gold,#ffd77c)}
.ito .chars{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:420px;margin:0 auto;width:100%}
.ito .chars button{border-radius:14px;border:2px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);padding:6px 2px;cursor:pointer;line-height:0}
.ito .chars button.on{border-color:var(--accent,#64efb0);background:rgba(100,239,176,.12)}
.ito .chars img{width:100%;max-width:70px;height:auto}
.ito .go{margin-top:12px;width:100%;max-width:420px;align-self:center;border:0;border-radius:16px;padding:16px;background:var(--accent,#64efb0);color:#04150c;font:800 1.3rem/1 "Barlow Condensed",Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}
.ito .go:disabled{opacity:.45}
.ito .ball{width:84px;height:84px;margin:0 auto;display:block}
@media (max-height:740px){.ito .ball{width:56px;height:56px}.ito .mid{gap:6px}.ito .langs{gap:7px}.ito .langs button{padding:9px 16px;font-size:1.05rem}}
@media (max-height:600px){.ito .ball{display:none}.ito h1{font-size:2rem}.ito .langs button{padding:4px 14px}.ito .go{padding:13px}}`;
  let step = 0, ov = null, lang = 'en', pick = 0, cc = '', big = null, done = null;

  function guessCountry() {
    const langs = navigator.languages || [navigator.language || ''];
    for (const l of langs) { const m = /-([A-Z]{2})$/i.exec(l || ''); if (m) return m[1].toUpperCase(); }
    const fb = { fr: 'FR', es: 'ES', en: 'GB', de: 'DE', it: 'IT', pt: 'PT' };
    return fb[(langs[0] || '').slice(0, 2)] || '';
  }
  const starters = () => (window.FLDAvatar && FLDAvatar.STARTERS) || [];

  function paint() {
    if (big) { big.stop(); big = null; }
    const dots = `<div class="dots">${[0, 1].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 0) {
      ov.innerHTML = `${dots}<div class="mid"><img class="ball" src="/icon.svg" alt=""><h1>Football Live Duel</h1><p class="sub">${T('Pick 2 players. Watch live. Beat your friends.')}</p>
        <div class="langs">${[['fr', '🇫🇷', 'Français'], ['en', '🇬🇧', 'English'], ['es', '🇪🇸', 'Español'], ['de', '🇩🇪', 'Deutsch'], ['it', '🇮🇹', 'Italiano']]
        .map(([k, f, n]) => `<button data-l="${k}" class="${lang === k ? 'on' : ''}" aria-pressed="${lang === k}" data-noi18n><span style="font-size:1.6rem">${f}</span>${n}</button>`).join('')}</div></div>
        <button class="go" id="itgo">${T('Continue')}</button>`;
    } else {
      const S = starters(), c = S[pick] || S[0];
      ov.innerHTML = `${dots}<h1>${T('Choose your character')}</h1><p class="sub">${T('You can change everything later in the changing room.')}</p>
        <div class="mid"><div class="big" id="itbig"></div><div class="cname">${E(T(c ? c.name : ''))}</div>
        <div class="chars">${S.map((s, i) => `<button data-c="${i}" class="${i === pick ? 'on' : ''}" aria-label="${E(T(s.name))}"><img alt="" src="${window.FLD3D ? FLD3D.snap(s.look, { size: 70, face: .35 }) : ''}"></button>`).join('')}</div></div>
        <button class="go" id="itgo">${T("Let's go")}</button>`;
      if (c && window.FLD3D) { big = FLD3D.mount(ov.querySelector('#itbig'), c.look, { face: .4, drag: true, cel: 'wave' }); }
    }
    ov.querySelectorAll('[data-l]').forEach(b => b.onclick = () => choose(b.dataset.l));
    ov.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { pick = Number(b.dataset.c); paint(); if (big) big.play('pump'); });
    const go = ov.querySelector('#itgo'); if (go) go.onclick = next;
  }
  // Only selects: the screen switches to that language, and Continue moves on (locked while German or Italian downloads)
  async function choose(l) {
    lang = l;
    ov.querySelectorAll('[data-l]').forEach(b => { const on = b.dataset.l === l; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    ov.querySelector('#itgo').disabled = true;
    if (window.FLDSettings) await FLDSettings.setLang(l);
    if (!ov || step !== 0 || lang !== l) return; // another language was tapped meanwhile
    if (window.FLDSettings) lang = FLDSettings.lang(); // download failed: back to the language on screen
    paint(); const b = ov.querySelector('[data-l].on'); if (b) b.focus({ preventScroll: true });
  }
  function next() {
    try { window.FLDApp && FLDApp.buzz && FLDApp.buzz(15); } catch (e) {}
    if (step < 1) { step++; paint(); return; }
    finish();
  }
  function finish() {
    const s = starters()[pick];
    if (s) {
      const look = { ...(LS.get('fld.av', null) || {}), ...s.look };
      LS.set('fld.av', look); LS.set('fld.introLook', look);
    }
    if (cc) LS.set('fld.cc', cc);
    LS.set('fld.intro', 1);
    if (big) big.stop();
    ov.remove(); ov = null;
    if (window.FLDStats) FLDStats.step('intro_done');
    const d = done; done = null; if (d) d();
  }
  // Shown once. then() runs after the last step (the guided duel starts there).
  function start(then) {
    done = then;
    if (!document.getElementById('itcss')) { const st = document.createElement('style'); st.id = 'itcss'; st.textContent = CSS; document.head.appendChild(st); }
    lang = (window.FLDSettings && FLDSettings.lang()) || 'en';
    cc = LS.get('fld.cc', '') || guessCountry();
    step = 0; pick = 0;
    if (window.FLDStats) FLDStats.step('intro');
    ov = document.createElement('div'); ov.className = 'ito'; ov.setAttribute('role', 'dialog'); document.body.appendChild(ov);
    paint();
  }
  window.FLDIntro = { start, needed: () => !LS.get('fld.intro', 0) };
})();
