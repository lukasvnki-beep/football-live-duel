// New look (Dec 26, Lukas): the moving parts. Bottom-bar bubble, pull-to-refresh pitch, confetti, rank-up screen.
// Styles are in look.css. index.html and avatar.js call window.FLDLook, always behind a check: without this file the app still works.
(() => {
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  const T = s => window.FLDSettings ? FLDSettings.t(s) : s;
  const el = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };

  // ---------- Page background ----------
  document.body.prepend(el('div', 'lookbg', '<i></i>'));

  // ---------- Bottom bar: the bubble stretches towards the new tab, then its tail catches up (like the Dynamic Island) ----------
  const bar = document.getElementById('tabbar'), row = bar.querySelector('div'), bub = el('span', 'tabbub');
  row.prepend(bub); bar.after(el('div', 'tabfade'));
  let cur = null, run = null, held = null, P = null, over = false, H = 0, since = 0;
  const spot = b => ({ l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth });
  const put = s => { bub.style.left = s.l + 'px'; bub.style.width = s.r - s.l + 'px'; };
  // One damped spring per edge, worked out ahead as key frames: the front edge is quick, the back edge is slower
  function edge(from, to, stiff) {
    const out = []; let x = from, v = 0; const damp = 2 * Math.sqrt(stiff) * .74, dt = 1 / 120;
    for (let i = 0; i <= 72; i++) { if (i % 2 === 0) out.push(x); v += (stiff * (to - x) - damp * v) * dt; x += v * dt; }
    out[out.length - 1] = to; return out;
  }
  function move() {
    const b = row.querySelector('[aria-current="page"]'); if (P && !over && (!b || b.dataset.tab !== 'home' || bar.hidden)) clear(); // another screen opened during a refresh
    if (!b || bar.hidden || !b.offsetWidth) return;
    const to = spot(b);
    if (b === cur || !cur || calm() || !bub.animate) { if (b !== cur || !run) put(to); cur = b; return; }
    const box = bub.getBoundingClientRect(), base = row.getBoundingClientRect(), at = held || run ? { l: box.left - base.left, r: box.right - base.left } : spot(cur);
    cur = b; if (run) run.cancel();
    const right = to.l > at.l, L = edge(at.l, to.l, right ? 190 : 520), R = edge(at.r, to.r, right ? 520 : 190), w = to.r - to.l;
    put(to);
    const me = run = bub.animate(L.map((l, i) => { const wide = Math.max(w * .8, R[i] - l), sq = Math.min(.2, Math.max(-.05, (wide / w - 1) * .1)); return { left: l + 'px', width: wide + 'px', transform: `scaleY(${(1 - sq).toFixed(3)})` }; }), { duration: 600, easing: 'linear' });
    me.onfinish = () => { if (run === me) run = null; };
    const ic = b.querySelector('svg'); if (ic) ic.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)', offset: .25 }, { transform: 'scale(1.16)', offset: .6 }, { transform: 'scale(1)' }], { duration: 460, easing: 'ease-out' });
  }
  new MutationObserver(move).observe(bar, { attributes: true, subtree: true, attributeFilter: ['aria-current', 'hidden'] });
  const settle = () => { if (run) { run.cancel(); run = null; } const b = row.querySelector('[aria-current="page"]'); if (b && b.offsetWidth) { cur = b; put(spot(b)); } };
  // Slide a finger along the bar: the bubble follows it, stretches with the speed, and lifting the finger opens the tab under it
  {
    let id = null, x0 = 0, aim = 0, pos = 0, vel = 0, on = null, loop = 0, t0 = 0, skip = 0;
    const tabs = [...row.querySelectorAll('[data-tab]')], ctr = b => b.offsetLeft + b.offsetWidth / 2;
    const near = c => tabs.reduce((a, b) => Math.abs(ctr(b) - c) < Math.abs(ctr(a) - c) ? b : a);
    const mark = b => { if (b === on) return; if (on) on.classList.remove('over'); on = b; if (b) b.classList.add('over'); };
    const draw = now => {
      loop = 0; if (!held) return; let dt = Math.min(.04, (now - t0) / 1000 || .016); t0 = now;
      for (; dt > 0; dt -= .004) { const d = Math.min(dt, .004); vel += (900 * (aim - pos) - 48 * vel) * d; pos += vel * d; }
      const w0 = tabs[0].offsetWidth, w = w0 + Math.min(w0 * .45, Math.abs(vel) * .045), W = row.offsetWidth, l = Math.max(-3, Math.min(W - w + 3, pos - w / 2));
      put({ l, r: l + w }); bub.style.transform = `scale(1.04,${(1.1 - Math.min(.16, Math.abs(vel) * .00016)).toFixed(3)})`;
      loop = requestAnimationFrame(draw);
    };
    const reach = e => { const r = row.getBoundingClientRect(), w = tabs[0].offsetWidth / 2; return Math.max(w, Math.min(r.width - w, e.clientX - r.left)); };
    const end = open => {
      if (id === null) return; id = null; if (!held) return;
      const b = on, from = held; mark(null); cancelAnimationFrame(loop); loop = 0; bar.classList.remove('slide'); bub.style.transform = ''; skip = Date.now();
      if (open && b && b !== cur) b.click();
      if (held === from) { const b2 = row.querySelector('[aria-current="page"]'); if (b2) { cur = tabs.find(t => t !== b2); move(); } held = null; } // the same tab, or it did not open
    };
    bar.addEventListener('pointerdown', e => { if (e.isPrimary && (e.pointerType !== 'mouse' || e.button === 0)) { id = e.pointerId; x0 = e.clientX; } });
    bar.addEventListener('pointermove', e => {
      if (e.pointerId !== id || !cur) return;
      if (!held) {
        if (Math.abs(e.clientX - x0) < 8) return;
        if (run) { run.cancel(); run = null; } held = true; bar.classList.add('slide'); pos = ctr(cur); vel = 0; t0 = performance.now(); try { bar.setPointerCapture(id); } catch (_) {}
      }
      aim = reach(e); const b = near(aim); if (b !== on) { const first = !on; mark(b); if (!first && window.FLDApp && FLDApp.buzz) FLDApp.buzz(6); }
      if (!loop) loop = requestAnimationFrame(draw);
    });
    bar.addEventListener('pointerup', e => { if (e.pointerId === id) end(true); });
    bar.addEventListener('pointercancel', e => { if (e.pointerId === id) end(false); });
    // The click that follows a slide must not open the tab where the finger first landed
    bar.addEventListener('click', e => { if (e.isTrusted && Date.now() - skip < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  addEventListener('resize', settle); if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle); move();

  // ---------- Pull to refresh ----------
  // Play: the list follows the finger down and uncovers a rounded pitch under the dates. Released, the pitch grows to the
  // bottom bar while the matches load, then the fresh list comes back up over it.
  // Live duel: the same card comes down from the top, over the page.
  // One spring moves the pitch and the list together, so nothing jumps between following the finger and letting go.
  // The pitch is always a whole one, short or tall: its halfway line stays in the middle, and its centre circle shows how far
  // to pull, turns while the matches load, then ticks. The words say the same thing.
  const PITCH = `<i class="turf"></i><div class="ln"><b class="bx t"><u></u></b><b class="hl"></b><b class="bx d"><u></u></b></div>
    <div class="mid"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="bk" cx="30" cy="30" r="26"/><circle class="pr" cx="30" cy="30" r="26" pathLength="100"/><path class="ar" d="M30 19v21M21 32l9 9 9-9"/><path class="ok" d="M20 31l7 7 14-15"/></svg><span></span></div>`;
  const NEEDPX = 135; // = the distance index.html asks for (NEED x 1.5)
  let word = '';
  const say = t => { if (P && word !== t) { word = t; P.querySelector('span').textContent = T(t); } };
  let x = 0, v = 0, to = 0, K = 0, raf = 0, last = 0, rest = 0, onRest = null;
  const paint = () => {
    if (!P) return; const h = Math.max(0, Math.min(x, H));
    P.style.clipPath = P.style.webkitClipPath = `inset(0 0 ${(H - h).toFixed(2)}px 0 round 28px)`;
    const [, ln, mid] = P.children; ln.style.height = Math.max(0, h - 24) + 'px'; ln.style.setProperty('--bx', Math.max(0, Math.min(1, (h - 230) / 120)).toFixed(3));
    mid.style.transform = `translate3d(-50%,-50%,0) translateY(${(h / 2).toFixed(2)}px) scale(${(Math.min(1, h / 85) * (1 + .35 * Math.min(1, h / 560))).toFixed(3)})`; mid.style.opacity = Math.max(0, Math.min(1, (h - 34) / 44)).toFixed(3);
    if (over) return; const l = document.querySelector('.hbelow');
    // The list stays 14 px under the pitch, and is out of the screen when the pitch is full
    if (l) l.style.transform = `translate3d(0,${(Math.max(0, x) + 14 * Math.min(1, h / 40) + rest * Math.pow(h / H, 4)).toFixed(2)}px,0)`;
  };
  const step = now => {
    raf = 0; if (!P) return; let dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now;
    for (; dt > 0; dt -= .004) { const d = Math.min(dt, .004); v += (K * (to - x) - 2 * Math.sqrt(K) * v) * d; x += v * d; }
    const near = Math.abs(to - x) < .4 && Math.abs(v) < 8; if (near) { x = to; v = 0; }
    paint(); if (onRest && Math.abs(to - x) < 6) { const f = onRest; onRest = null; f(); }
    if (!near) raf = requestAnimationFrame(step);
  };
  const go = (target, k) => { to = target; K = k; if (calm()) { x = to; v = 0; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  function pull(px, armed) {
    if (!P) {
      const d = document.querySelector('.hbelow'); over = !d; const bar = document.querySelector('.tabbar');
      const r = d && d.getBoundingClientRect(), left = r ? r.left : 12, w = r ? r.width : innerWidth - 24;
      P = el('div', 'rpitch' + (over ? ' over' : '')); if (r) P.style.top = r.top + 'px'; P.style.left = left + 'px'; P.style.width = w + 'px';
      const floor = bar && !bar.hidden && bar.offsetHeight ? bar.getBoundingClientRect().top - 12 : innerHeight - 24;
      H = over ? 170 : Math.max(200, floor - r.top); rest = over ? 0 : innerHeight - r.top - H; P.style.height = H + 'px';
      P.innerHTML = PITCH; word = '';
      x = v = 0; onRest = null; paint(); document.body.appendChild(P); document.body.classList.add('pulling');
    }
    P.classList.remove('rload', 'rdone'); P.classList.toggle('arm', !!armed); say(armed ? 'Release to refresh' : 'Pull to refresh');
    P.style.setProperty('--p', Math.min(100, px / NEEDPX * 100).toFixed(1));
    // Gets heavier the further it is pulled, like a native scroll
    go(H * (1 - Math.exp(-px / H)), 1400);
  }
  function clear() { cancelAnimationFrame(raf); raf = 0; if (P) P.remove(); P = null; onRest = null; document.body.classList.remove('pulling'); const l = document.querySelector('.hbelow'); if (l) l.style.transform = ''; }
  // Slides back; the pitch is taken away once the list covers it again
  function back() { if (!P) return; onRest = null; go(0, 150); const mine = P, t = () => { if (P !== mine || to !== 0) return; if (x < .5) clear(); else setTimeout(t, 40); }; t(); }
  // Resolves once the pitch is open, so the list is redrawn while nothing moves
  function fill() {
    if (!P) return Promise.resolve(); since = Date.now(); P.classList.add('rload'); P.setAttribute('role', 'status'); say('Refreshing…');
    return new Promise(r => { onRest = r; setTimeout(r, 900); go(H, 130); });
  }
  // Never a flash: the pitch stays at least 0.8 s, then ticks. busy() says whether the matches are still loading (8 s at most).
  function done(busy) { const t = Date.now() - since; if (P && (t < 800 || (busy && busy() && t < 8000))) { setTimeout(() => done(busy), 90); return; }
    if (!P) return; const mine = P; P.classList.remove('rload'); P.classList.add('rdone'); say('Up to date'); setTimeout(() => { if (P === mine && P.classList.contains('rdone')) back(); }, 520); }

  // ---------- Confetti: only for a win, a promotion or a rare pack ----------
  const COL = ['#45c158', '#ffffff', '#ffc233', '#5b8cff', '#2f9440'];
  function confetti(n) {
    if (calm()) return; const old = document.querySelector('.lookconf'); if (old) old.remove();
    const c = el('canvas', 'lookconf'), g = c.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), W = innerWidth, HH = innerHeight;
    c.width = W * k; c.height = HH * k; g.scale(k, k); c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    const R = Math.random, B = Array.from({ length: n || 130 }, (_, i) => {
      const left = i % 2, burst = i % 5 < 3; // two cannons from the sides, and some falling from the top
      return burst ? { x: left ? -10 : W + 10, y: HH * .62, vx: (left ? 1 : -1) * (120 + R() * 460) * W / 390, vy: -(420 + R() * 620), t0: 0 } : { x: R() * W, y: -20, vx: R() * 60 - 30, vy: 60 + R() * 120, t0: R() * 1.1 };
    }).map(p => ({ ...p, w: 6 + R() * 7, h: 8 + R() * 10, c: COL[R() * COL.length | 0], a: R() * 6.3, va: R() * 8 - 4, f: R() * 6.3, vf: 5 + R() * 9, round: R() > .8 }));
    let last = performance.now(), age = 0;
    (function step(now) {
      if (!c.isConnected) return; const dt = Math.min(.034, (now - last) / 1000 || 0); last = now; age += dt; g.clearRect(0, 0, W, HH); let alive = 0;
      for (const p of B) {
        if (age < p.t0) { alive++; continue; } p.vy += 760 * dt; const drag = Math.exp(-1.9 * dt); p.vx *= drag; p.vy = Math.min(p.vy * drag + 0, 330);
        p.x += (p.vx + Math.sin(p.f) * 28) * dt; p.y += p.vy * dt; p.a += p.va * dt; p.f += p.vf * dt; if (p.y > HH + 20) continue; alive++;
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(p.f)); g.fillStyle = p.c;
        if (p.round) { g.beginPath(); g.arc(0, 0, p.w / 2, 0, 6.3); g.fill(); } else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
      }
      if (alive && age < 7) requestAnimationFrame(step); else c.remove();
    })(last);
  }

  // ---------- Ranking header: your badge in the middle, the ones around it, what is missing to go up ----------
  const TI = ['bronze', 'silver', 'gold', 'platinum', 'diamond'], pic = id => `/img/look/${id}.webp`;
  function rankHero(elo) {
    const A = window.FLDAvatar; if (!A || !A.tierOf) return ''; const t = A.tierOf(elo || 1000);
    const at = [[-2, 58, -140], [-1, 82, -86], [1, 82, 86], [2, 58, 140]].filter(([d]) => TI[t.i + d]);
    const next = t.hi ? A.tierName(A.tierOf(t.hi)) : '', left = t.hi ? Math.max(1, Math.ceil(t.hi - (elo || 1000))) : 0;
    return `<div class="rkhero"><div class="rkbg">${at.map(([d, s, x]) => `<img alt="" class="${d > 0 ? 'nxt' : ''}" src="${pic(TI[t.i + d])}" style="width:${s}px;height:${s}px;--x:${x}px">`).join('')}<img alt="" class="now" src="${pic(TI[t.i])}" style="width:148px;height:148px;--x:0px"></div>
      <h3 data-noi18n>${A.tierName(t)}</h3><div class="rkbar"><i style="width:${t.pct}%"></i></div><p data-noi18n>${t.hi ? T('Only {n} points to {t}').replace('{n}', left).replace('{t}', next) : T('You are at the top rank')}</p></div>`;
  }
  // Full screen when you go up: o = {elo, coins, gems, look}
  function rankUp(o) {
    const A = window.FLDAvatar; if (!A || document.querySelector('.rkup')) return; const t = A.tierOf(o.elo), gift = o.coins || o.gems;
    const ov = el('div', 'rkup', `<img class="bd" alt="" src="${pic(t.id)}"><div class="me"></div><h2 data-noi18n>${T('You reach {t}').replace('{t}', A.tierName(t))}</h2>
      ${gift ? `<p>${T('Promotion gift')}</p><div class="gf" data-noi18n>${o.coins ? `<span><img alt="" src="${pic('coin')}">${Number(o.coins).toLocaleString(document.documentElement.lang || 'en')}</span>` : ''}${o.gems ? `<span><img alt="" src="${pic('gem')}">${o.gems}</span>` : ''}</div>` : ''}<button class="btn">${T(gift ? 'Claim' : 'Continue')}</button>`);
    ov.setAttribute('role', 'dialog'); document.body.appendChild(ov);
    const me = ov.querySelector('.me'), look = o.look || A.myLook();
    if (window.FLD3D) { const a = FLD3D.mount(me, { ...look, st: 0 }, { face: .3, room: .2, big: true }); setTimeout(() => ov.isConnected && a.play('win'), 450); } else me.innerHTML = A.svg(look, { size: 170, full: true });
    setTimeout(() => ov.isConnected && confetti(170), 300);
    ov.querySelector('.btn').onclick = () => { ov.remove(); const c = document.querySelector('.lookconf'); if (c) c.remove(); };
  }
  window.FLDLook = { pull, back, fill, done, confetti, rankHero, rankUp, tier: id => pic(id) };
})();
