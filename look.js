// New look (Dec 26, Lukas): the moving parts. Bottom-bar bubble, pull-to-refresh pitch, confetti, rank-up screen.
// Styles are in look.css. index.html and avatar.js call window.FLDLook, always behind a check: without this file the app still works.
(() => {
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  const T = s => window.FLDSettings ? FLDSettings.t(s) : s;
  const el = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };

  // ---------- Page background ----------
  document.body.prepend(el('div', 'lookbg', '<i><svg viewBox="0 0 393 470" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M18-5V480M375-5V480M92-5V104H301V-5M150-5V44H243V-5M160 104a42 34 0 0 0 73 0M0 330"/></svg></i>'));

  // ---------- Bottom bar: the bubble stretches towards the new tab, then its tail catches up (like the Dynamic Island) ----------
  const bar = document.getElementById('tabbar'), row = bar.querySelector('div'), bub = el('span', 'tabbub');
  row.prepend(bub); bar.after(el('div', 'tabfade'));
  let cur = null, run = null, P = null, over = false, H = 0, since = 0;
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
    const box = bub.getBoundingClientRect(), base = row.getBoundingClientRect(), at = run ? { l: box.left - base.left, r: box.right - base.left } : spot(cur);
    cur = b; if (run) run.cancel();
    const right = to.l > at.l, L = edge(at.l, to.l, right ? 190 : 520), R = edge(at.r, to.r, right ? 520 : 190), w = to.r - to.l;
    put(to);
    const me = run = bub.animate(L.map((l, i) => { const wide = Math.max(w * .8, R[i] - l), sq = Math.min(.2, Math.max(-.05, (wide / w - 1) * .1)); return { left: l + 'px', width: wide + 'px', transform: `scaleY(${(1 - sq).toFixed(3)})` }; }), { duration: 600, easing: 'linear' });
    me.onfinish = () => { if (run === me) run = null; };
    const ic = b.querySelector('svg'); if (ic) ic.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)', offset: .25 }, { transform: 'scale(1.16)', offset: .6 }, { transform: 'scale(1)' }], { duration: 460, easing: 'ease-out' });
  }
  new MutationObserver(move).observe(bar, { attributes: true, subtree: true, attributeFilter: ['aria-current', 'hidden'] });
  const settle = () => { if (run) { run.cancel(); run = null; } const b = row.querySelector('[aria-current="page"]'); if (b && b.offsetWidth) { cur = b; put(spot(b)); } };
  addEventListener('resize', settle); if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle); move();

  // ---------- Pull to refresh ----------
  // Play: the list follows the finger down and uncovers a tall pitch under the dates. Released, the list leaves by the
  // bottom, the pitch fills the screen while the matches load, then the fresh list comes back up over it.
  // Live duel: the same pitch comes down from the top, over the page.
  const lines = (w, h) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M14 14H${w - 14}V${h - 14}H14ZM14 ${h / 2}H${w - 14}M${w * .22} 14V${h * .17}H${w * .78}V14M${w * .37} 14V${h * .07}H${w * .63}V14M${w * .22} ${h - 14}V${h * .83}H${w * .78}V${h - 14}M${w * .37} ${h - 14}V${h * .93}H${w * .63}V${h - 14}M${w * .39} ${h * .17}a${w * .13} ${w * .1} 0 0 0 ${w * .22} 0M${w * .39} ${h * .83}a${w * .13} ${w * .1} 0 0 1 ${w * .22} 0"/><circle cx="${w / 2}" cy="${h / 2}" r="${w * .15}"/></svg>`;
  const setPull = px => { document.body.style.setProperty('--pull', px + 'px'); if (P) P.style.height = px + 'px'; };
  function pull(px, armed) {
    if (!P) {
      const d = document.getElementById('daytabs'); over = !d;
      const top = d ? d.getBoundingClientRect().bottom : 0, w = innerWidth; H = innerHeight - top;
      P = el('div', 'rpitch' + (over ? ' over' : ''), `<div style="height:${H}px">${lines(w, H)}</div>`); P.style.top = top + 'px';
      document.body.appendChild(P); if (!over) document.body.classList.add('pulling');
    }
    document.body.classList.remove('pullfree'); P.classList.toggle('arm', !!armed); setPull(Math.min(px, H));
  }
  function clear() { if (P) P.remove(); P = null; document.body.classList.remove('pulling', 'pullfree'); document.body.style.removeProperty('--pull'); }
  // Slides back; the pitch is taken away once the list covers it again
  function back() {
    if (!P) return; const mine = P; document.body.classList.add('pullfree'); void mine.offsetHeight; setPull(0);
    setTimeout(() => { if (P === mine) clear(); }, calm() ? 0 : 440);
  }
  function fill() { if (!P) return; since = Date.now(); document.body.classList.add('pullfree'); void P.offsetHeight; P.classList.add('arm', 'mow'); P.setAttribute('role', 'status'); P.setAttribute('aria-label', T('Refreshing…')); setPull(over ? 150 : H); }
  // Never a flash: the pitch stays at least 0.9 s. busy() says whether the matches are still loading (8 s at most).
  function done(busy) { const t = Date.now() - since; if (P && (t < 900 || (busy && busy() && t < 8000))) { setTimeout(() => done(busy), 90); return; } back(); }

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
