// First launch (Dec 7): a short explanation, then the language, then 1 of 4 starter characters, then the country.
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
.ito .pts{display:flex;flex-direction:column;gap:10px;max-width:420px;margin:0 auto;width:100%}
.ito .pt{display:flex;gap:12px;align-items:center;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:13px 14px;font-weight:700;animation:itin .4s both}
.ito .pt i{font-style:normal;font-size:1.6rem;flex:none}
@keyframes itin{from{opacity:0;transform:translateY(14px)}}
.ito .langs{display:flex;flex-direction:column;gap:10px;max-width:380px;margin:0 auto;width:100%}
.ito .langs button{display:flex;align-items:center;gap:12px;padding:16px;border-radius:16px;border:2px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:inherit;font:inherit;font-size:1.15rem;font-weight:800;cursor:pointer}
.ito .langs button.on{border-color:var(--accent,#64efb0);background:rgba(100,239,176,.1)}
.ito .big{flex:1;min-height:160px;max-height:360px;width:100%}
.ito .cname{text-align:center;font-family:var(--display,"Barlow Condensed",sans-serif);font-size:1.7rem;text-transform:uppercase;color:var(--gold,#ffd77c)}
.ito .chars{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:420px;margin:0 auto;width:100%}
.ito .chars button{border-radius:14px;border:2px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);padding:6px 2px;cursor:pointer;line-height:0}
.ito .chars button.on{border-color:var(--accent,#64efb0);background:rgba(100,239,176,.12)}
.ito .chars img{width:100%;max-width:70px;height:auto}
.ito .srch{width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:inherit;font:inherit;max-width:420px;margin:0 auto;display:block}
.ito .clist{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;max-width:420px;margin:0 auto;width:100%;border-radius:14px;background:rgba(0,0,0,.18)}
.ito .clist button{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:0;border-bottom:1px solid rgba(255,255,255,.05);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.ito .clist button.on{background:rgba(100,239,176,.14);font-weight:800}
.ito .clist button i{font-style:normal;font-size:1.4rem}
.ito .go{margin-top:12px;width:100%;max-width:420px;align-self:center;border:0;border-radius:16px;padding:16px;background:var(--accent,#64efb0);color:#04150c;font:800 1.3rem/1 "Barlow Condensed",Inter,sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}
.ito .go:disabled{opacity:.45}
.ito .ball{width:84px;height:84px;margin:0 auto;display:block}`;
  let step = 0, ov = null, lang = 'en', pick = 0, cc = '', q = '', big = null, done = null;

  function guessCountry() {
    const langs = navigator.languages || [navigator.language || ''];
    for (const l of langs) { const m = /-([A-Z]{2})$/i.exec(l || ''); if (m) return m[1].toUpperCase(); }
    const fb = { fr: 'FR', es: 'ES', en: 'GB', de: 'DE', it: 'IT', pt: 'PT' };
    return fb[(langs[0] || '').slice(0, 2)] || '';
  }
  const flag = c => String.fromCodePoint(...[...c].map(x => 0x1F1A5 + x.charCodeAt(0)));
  let countries = null, cLang = '';
  function list() {
    if (countries && cLang === lang) return countries;
    let dn; try { dn = new Intl.DisplayNames([lang], { type: 'region' }); } catch (e) {}
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', o = [];
    for (const a of A) for (const b of A) { const c = a + b; let n; try { n = dn && dn.of(c); } catch (e) {} if (n && n !== c && !/^(EU|EZ|UN|QO|XA|XB|XK|ZZ|DD|YU|CS|SU|BU|ZR|TP|AN|NT|FX|YD|DY|HV|RH|VD|NH|PU|PZ|WK|JT|MI|CT|PC|CP|DG|EA|IC|TA|AC)$/.test(c) && !o.some(x => x[1] === n)) o.push([c, n]); }
    o.sort((x, y) => x[1].localeCompare(y[1], lang));
    countries = o; cLang = lang; return o;
  }
  const starters = () => (window.FLDAvatar && FLDAvatar.STARTERS) || [];

  function paint() {
    if (big) { big.stop(); big = null; }
    const dots = `<div class="dots">${[0, 1, 2, 3].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 0) {
      ov.innerHTML = `${dots}<div class="mid"><img class="ball" src="/icon.svg" alt=""><h1>Football Live Duel</h1><p class="sub">${T('Welcome')}</p>
        <div class="pts">${[['⚽', 'Pick 2 players from a real match'], ['📈', 'They score points live: goals, passes, tackles…'], ['🪙', 'Every point you score = 1 coin']]
          .map(([i, t], k) => `<div class="pt" style="animation-delay:${k * 110}ms"><i>${i}</i><span>${T(t)}</span></div>`).join('')}</div></div>
        <button class="go" id="itgo">${T('Next')}</button>`;
    } else if (step === 1) {
      ov.innerHTML = `${dots}<h1>${T('Choose your language')}</h1><div class="mid"><div class="langs">${[['fr', '🇫🇷', 'Français'], ['en', '🇬🇧', 'English'], ['es', '🇪🇸', 'Español']]
        .map(([k, f, n]) => `<button data-l="${k}" class="${lang === k ? 'on' : ''}" data-noi18n><span style="font-size:1.6rem">${f}</span>${n}</button>`).join('')}</div></div>
        <button class="go" id="itgo">${T('Next')}</button>`;
    } else if (step === 2) {
      const S = starters(), c = S[pick] || S[0];
      ov.innerHTML = `${dots}<h1>${T('Choose your character')}</h1><p class="sub">${T('You can change everything later in the changing room.')}</p>
        <div class="mid"><div class="big" id="itbig"></div><div class="cname">${E(T(c ? c.name : ''))}</div>
        <div class="chars">${S.map((s, i) => `<button data-c="${i}" class="${i === pick ? 'on' : ''}" aria-label="${E(T(s.name))}"><img alt="" src="${window.FLD3D ? FLD3D.snap(s.look, { size: 70, face: .35 }) : ''}"></button>`).join('')}</div></div>
        <button class="go" id="itgo">${T('Choose')}</button>`;
      if (c && window.FLD3D) { big = FLD3D.mount(ov.querySelector('#itbig'), c.look, { face: .4, drag: true, cel: 'wave' }); }
    } else {
      const L = list(), qq = q.trim().toLowerCase();
      const rows = L.filter(([c, n]) => !qq || n.toLowerCase().includes(qq) || c.toLowerCase() === qq);
      const sel = L.find(x => x[0] === cc);
      const ordered = sel && !qq ? [sel, ...rows.filter(x => x[0] !== cc)] : rows;
      ov.innerHTML = `${dots}<h1>${T('Where are you from?')}</h1>
        <div class="mid" style="justify-content:flex-start"><input class="srch" id="itq" placeholder="${E(T('Search'))}" value="${E(q)}" autocomplete="off">
        <div class="clist" id="itl" data-noi18n>${ordered.map(([c, n]) => `<button data-cc="${c}" class="${c === cc ? 'on' : ''}"><i>${flag(c)}</i>${E(n)}</button>`).join('')}</div></div>
        <button class="go" id="itgo" ${cc ? '' : 'disabled'}>${T("Let's go")}</button>`;
      const inp = ov.querySelector('#itq');
      inp.oninput = () => { q = inp.value; const pos = inp.selectionStart; paint(); const i2 = ov.querySelector('#itq'); i2.focus(); try { i2.setSelectionRange(pos, pos); } catch (e) {} };
    }
    ov.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { lang = b.dataset.l; if (window.FLDSettings) FLDSettings.setLang(lang); paint(); });
    ov.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { pick = Number(b.dataset.c); paint(); if (big) big.play('pump'); });
    ov.querySelectorAll('[data-cc]').forEach(b => b.onclick = () => { cc = b.dataset.cc; ov.querySelectorAll('[data-cc].on').forEach(x => x.classList.remove('on')); b.classList.add('on'); ov.querySelector('#itgo').disabled = false; });
    ov.querySelector('#itgo').onclick = next;
  }
  function next() {
    try { window.FLDApp && FLDApp.buzz && FLDApp.buzz(15); } catch (e) {}
    if (step === 1 && window.FLDSettings) FLDSettings.setLang(lang);
    if (step < 3) { step++; paint(); return; }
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
    step = 0; pick = 0; q = '';
    ov = document.createElement('div'); ov.className = 'ito'; ov.setAttribute('role', 'dialog'); document.body.appendChild(ov);
    paint();
  }
  window.FLDIntro = { start, needed: () => !LS.get('fld.intro', 0) };
})();
