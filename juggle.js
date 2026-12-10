// Keep-ups (jongles) mini-game, Dec 10. Solo game to play while waiting for matches.
// Tap the ball to keep it in the air. Where you touch it decides where it goes (touch the left side, it goes right).
// It gets harder at 25, 50, 100, 150 keep-ups, then every 50: heavier ball, smaller ball, wind.
// Each step pays coins once per run, only for signed-in accounts, with a daily limit. The server checks every run:
// api/shop.js (jstart, jend, jtop) -> api/_juggle.js. Coins only buy looks.
(function () {
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const me = () => LS.get('fld.me', null);
  const isIn = () => !!(LS.get('fld.acct', null) && me());
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const APP = () => window.FLDApp || {};
  const T = s => (window.FLDSettings && FLDSettings.t ? FLDSettings.t(s) : s);
  const sfx = n => { try { window.FLDSettings && FLDSettings.sfx(n); } catch (e) {} };
  const buzz = n => APP().buzz && APP().buzz(n || 8);
  const num = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');

  // Same steps and coins as the server (api/_juggle.js)
  const tiersUpTo = n => { const t = [25, 50, 100, 150]; for (let x = 200; x <= n; x += 50) t.push(x); return t; };
  const nextTier = n => { const t = [25, 50, 100, 150]; for (const x of t) if (n < x) return x; return Math.floor(n / 50) * 50 + 50; };
  const tierCoins = t => t === 25 ? 5 : t === 50 ? 10 : t === 100 ? 20 : 25;
  const levelOf = n => 1 + tiersUpTo(n).filter(t => t <= n).length;

  async function shop(body) {
    const m = me() || {};
    const r = await fetch('/api/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: m.id, token: m.token, ...body }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.error) throw new Error(b.error || 'Something went wrong.');
    if (b.coins != null) LS.set('fld.coins', b.coins);
    return b;
  }

  const css = document.createElement('style');
  css.textContent = `
.jg-ov{position:fixed;inset:0;z-index:70;background:radial-gradient(120% 70% at 50% 18%,#15314a 0%,var(--bg) 62%);display:flex;flex-direction:column;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.jg-hd{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:8px;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 8px;z-index:2;pointer-events:none}
.jg-hd>*{pointer-events:auto}
.jg-hd h2{flex:1;min-width:0;font-family:var(--display);font-size:1.5rem;text-transform:uppercase;margin:0;line-height:1;opacity:.9}
.jg-x{flex:none;background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:7px 11px;color:inherit;font:inherit;font-weight:700;cursor:pointer}
.jg-best{flex:none;font-weight:800;font-size:.85rem;color:var(--gold);background:rgba(0,0,0,.25);border-radius:999px;padding:6px 10px}
.jg-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.jg-card{position:absolute;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:3;background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:14px;display:flex;flex-direction:column;gap:10px;max-height:62vh;overflow-y:auto;box-shadow:0 20px 50px rgba(0,0,0,.45);animation:jgUp .25s ease-out}
@keyframes jgUp{from{transform:translateY(30px);opacity:0}to{transform:none;opacity:1}}
.jg-card[hidden]{display:none}
.jg-card.top{bottom:auto;top:calc(62px + env(safe-area-inset-top,0px));max-height:46vh}
.jg-big{font-family:var(--display);font-size:3.4rem;line-height:.9;text-align:center;margin:0}
.jg-sub{text-align:center;margin:0;color:var(--muted);font-weight:700}
.jg-gain{text-align:center;font-family:var(--display);font-size:1.7rem;color:var(--gold);margin:0;line-height:1}
.jg-steps{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.jg-steps span{font-size:.75rem;font-weight:800;padding:4px 8px;border-radius:999px;background:var(--panel2);color:var(--muted)}
.jg-steps span.ok{background:var(--accent);color:var(--accent-ink)}
.jg-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.jg-tabs{display:flex;gap:6px}.jg-tabs button{flex:1;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--muted);font:inherit;font-weight:800;cursor:pointer}
.jg-tabs button.on{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.jg-list{display:flex;flex-direction:column;gap:4px}
.jg-li{display:grid;grid-template-columns:26px 1fr auto;gap:8px;align-items:center;padding:7px 10px;border-radius:10px;background:var(--panel2);font-weight:700;font-size:.9rem}
.jg-li.me{outline:2px solid var(--accent)}
.jg-li b{font-family:var(--display);font-size:1.2rem}
.jg-li i{font-style:normal;color:var(--muted);font-size:.8rem;text-align:center}
.jgbtn{flex:none;width:38px;height:38px;display:flex;align-items:center;justify-content:center;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--text);cursor:pointer;padding:0}
.jgbtn svg{width:22px;height:22px}
`;
  document.head.appendChild(css);

  // The app ball (two-tone, green and deep blue), drawn on the canvas so it can spin
  function drawBall(c, x, y, r, a) {
    c.save(); c.translate(x, y);
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.clip();
    c.rotate(a);
    const gA = c.createLinearGradient(-r, -r, 0, r); gA.addColorStop(0, '#8ff7c8'); gA.addColorStop(1, '#2fd48d');
    const gB = c.createLinearGradient(0, -r, r, r); gB.addColorStop(0, '#4f7dff'); gB.addColorStop(1, '#2a3fd6');
    c.fillStyle = gA; c.fillRect(-r * 1.5, -r * 1.5, r * 1.5, r * 3);
    c.fillStyle = gB; c.fillRect(0, -r * 1.5, r * 1.5, r * 3);
    const k = r / 176;
    c.fillStyle = c.strokeStyle = '#08111e'; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); [[0, -68], [59, -25.2], [36.4, 44.2], [-36.4, 44.2], [-59, -25.2]].forEach(([px, py], i) => i ? c.lineTo(px * k, py * k) : c.moveTo(px * k, py * k)); c.closePath();
    c.lineWidth = 30 * k; c.fill(); c.stroke();
    c.lineWidth = 14 * k;
    [[0, -76, 0, -196], [66.6, -27.6, 180.7, -64.7], [41.1, 50.6, 111.7, 147.7], [-41.1, 50.6, -111.7, 147.7], [-66.6, -27.6, -180.7, -64.7]].forEach(([a1, b1, a2, b2]) => { c.beginPath(); c.moveTo(a1 * k, b1 * k); c.lineTo(a2 * k, b2 * k); c.stroke(); });
    c.restore();
    c.beginPath(); c.arc(0, 0, r - 3 * k, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 6 * k; c.stroke();
    c.save(); c.translate(-56 * k, -96 * k); c.rotate(-Math.PI / 6); c.beginPath(); c.ellipse(0, 0, 60 * k, 30 * k, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill(); c.restore();
    c.restore();
  }

  let ov = null, cv = null, cx = null, raf = 0, last = 0, W = 0, H = 0, DPR = 1;
  let G = null;       // the game being played
  let tab = 'friends', top = null;

  function fresh() {
    return { st: 'ready', score: 0, x: W / 2, y: 0, vx: 0, vy: 0, ang: 0, spin: 0, wind: 0, t0: 0, taps: [], lastTap: 0, rid: null, start: null, fx: [], flash: null, lvl: 1, shake: 0 };
  }
  const ground = () => H - Math.max(70, H * 0.13);
  function P(l) {
    const r = Math.min(W * 0.14, H * Math.max(0.048, 0.072 - 0.004 * (l - 1)));
    return { r, g: H * (2.0 + 0.32 * (l - 1)), rise: H * 0.42, side: W * (0.85 + 0.12 * (l - 1)), wind: l >= 3 ? 0.22 + 0.08 * (l - 3) : 0 };
  }

  function size() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = ov.clientWidth; H = ov.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (G && G.st === 'ready') { G.x = W / 2; G.y = ground() - P(1).r; }
  }

  function open() {
    if (ov) return;
    buzz(8);
    ov = document.createElement('div'); ov.className = 'jg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Keep-ups');
    ov.innerHTML = `<canvas class="jg-cv"></canvas>
      <div class="jg-hd"><h2>Keep-ups</h2><span class="jg-best" id="jg-best" data-noi18n>🏆 ${num(best())}</span><button class="jg-x" id="jg-x">Close</button></div>
      <div class="jg-card" id="jg-card"></div>`;
    document.body.appendChild(ov);
    cv = ov.querySelector('canvas'); cx = cv.getContext('2d');
    ov.querySelector('#jg-x').onclick = close;
    G = fresh(); size(); G.y = ground() - P(1).r;
    cv.addEventListener('pointerdown', tap, { passive: false });
    window.addEventListener('resize', size);
    document.addEventListener('visibilitychange', vis);
    card('start');
    last = performance.now(); raf = requestAnimationFrame(loop);
    if (isIn()) loadTop();
  }
  function close() {
    if (!ov) return;
    if (G && G.st === 'play') end();
    cancelAnimationFrame(raf); raf = 0;
    window.removeEventListener('resize', size);
    document.removeEventListener('visibilitychange', vis);
    ov.remove(); ov = null; G = null;
  }
  function vis() { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (ov && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  const best = () => Math.max(LS.get('fld.jbest', 0) || 0, top ? top.best || 0 : 0);

  function tap(e) {
    e.preventDefault();
    if (!G || G.st === 'over') return;
    const b = cv.getBoundingClientRect(), tx = e.clientX - b.left, ty = e.clientY - b.top;
    const p = P(G.lvl), dx = G.x - tx, dy = G.y - ty;
    if (dx * dx + dy * dy > (p.r * 1.45) * (p.r * 1.45)) return;
    const now = performance.now();
    if (now - G.lastTap < 130) return;
    G.lastTap = now;
    if (G.st === 'ready') {
      G.st = 'play'; G.t0 = now; card(null);
      if (isIn()) G.start = shop({ action: 'jstart' }).then(r => { if (G) G.rid = r.rid; return r; }).catch(() => null);
    }
    G.taps.push(Math.round(now - G.t0));
    G.score++;
    // Touch the left of the ball and it goes right, like a real foot. The middle sends it straight up.
    const off = Math.max(-1, Math.min(1, dx / p.r));
    G.vy = -Math.sqrt(2 * p.g * p.rise) * (0.94 + Math.random() * 0.1);
    G.vx = off * p.side * 0.6 + (G.lvl >= 2 ? (Math.random() - 0.5) * W * 0.12 : 0);
    G.spin = G.vx / p.r;
    if (p.wind) G.wind = (Math.random() < 0.5 ? -1 : 1) * p.wind * (0.5 + Math.random() * 0.5) * W;
    for (let i = 0; i < 8; i++) G.fx.push({ x: G.x, y: G.y + p.r * 0.8, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 200, life: 0.45 });
    sfx('kick'); buzz(6);
    const l = levelOf(G.score);
    if (l > G.lvl) {
      G.lvl = l;
      const t = tiersUpTo(G.score).filter(x => x <= G.score).pop();
      G.flash = { txt: T('Level') + ' ' + l, sub: isIn() ? '+' + tierCoins(t) + ' 🪙' : '', life: 1.6 };
      sfx('power'); buzz(30);
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
    if (!G) return;
    const p = P(G.lvl), gy = ground();
    if (G.st === 'play') {
      G.vy += p.g * dt; G.vx += G.wind * dt;
      G.x += G.vx * dt; G.y += G.vy * dt; G.ang += G.spin * dt; G.spin *= 0.995;
      if (G.x < p.r) { G.x = p.r; G.vx = Math.abs(G.vx) * 0.8; G.spin = -G.spin; }
      if (G.x > W - p.r) { G.x = W - p.r; G.vx = -Math.abs(G.vx) * 0.8; G.spin = -G.spin; }
      if (G.y + p.r >= gy) { G.y = gy - p.r; end(); }
    } else if (G.st === 'over') {
      // the ball bounces a little on the grass and stops
      G.vy += p.g * dt; G.y += G.vy * dt; G.x += G.vx * dt; G.vx *= 0.98; G.ang += G.vx / p.r * dt;
      if (G.x < p.r || G.x > W - p.r) { G.x = Math.max(p.r, Math.min(W - p.r, G.x)); G.vx = -G.vx * 0.6; }
      if (G.y + p.r >= gy) { G.y = gy - p.r; G.vy = Math.abs(G.vy) > 60 ? -Math.abs(G.vy) * 0.45 : 0; }
    } else {
      G.y = gy - p.r + Math.sin(now / 260) * -3 - 3; G.x = W / 2;
    }
    G.fx = G.fx.filter(f => (f.life -= dt) > 0); G.fx.forEach(f => { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt; });
    if (G.flash && (G.flash.life -= dt) <= 0) G.flash = null;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
    draw(p, gy, now);
  }

  function draw(p, gy, now) {
    const c = cx; c.clearRect(0, 0, W, H);
    c.save(); if (G.shake) c.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    // stadium lights
    [[0.12, 0.08], [0.88, 0.08]].forEach(([lx, ly]) => { const g = c.createRadialGradient(W * lx, H * ly, 0, W * lx, H * ly, W * 0.55); g.addColorStop(0, 'rgba(160,210,255,.12)'); g.addColorStop(1, 'rgba(160,210,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    // score in the middle of the screen
    if (G.st !== 'ready') {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `800 ${Math.round(Math.min(W, H) * 0.34)}px "Barlow Condensed","Arial Narrow",sans-serif`;
      c.fillStyle = 'rgba(237,245,255,.12)'; c.fillText(String(G.score), W / 2, H * 0.36);
      const nt = nextTier(G.score);
      c.font = `800 ${15}px Inter,system-ui,sans-serif`; c.fillStyle = 'rgba(169,187,207,.7)';
      c.fillText(T('Level') + ' ' + G.lvl + '  ·  ' + T('Next step') + ' ' + nt, W / 2, H * 0.36 + Math.min(W, H) * 0.2);
    }
    // grass
    const gh = H - gy, sw = W / 8;
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1c6b45' : '#207a4f'; c.fillRect(i * sw, gy, sw + 1, gh); }
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, gy, W, 3);
    const sh = c.createLinearGradient(0, gy, 0, H); sh.addColorStop(0, 'rgba(8,17,30,0)'); sh.addColorStop(1, 'rgba(8,17,30,.55)'); c.fillStyle = sh; c.fillRect(0, gy, W, gh);
    // wind
    if (G.st === 'play' && G.wind) {
      const s = G.wind > 0 ? 1 : -1, n = Math.min(3, Math.ceil(Math.abs(G.wind) / W / 0.15));
      c.font = '800 14px Inter,system-ui,sans-serif'; c.fillStyle = 'rgba(237,245,255,.55)'; c.textAlign = 'center';
      c.fillText((s < 0 ? '‹'.repeat(n) + ' ' : '') + T('Wind') + (s > 0 ? ' ' + '›'.repeat(n) : ''), W / 2, gy + gh * 0.45);
    }
    // ball shadow
    const hgt = Math.max(0, gy - (G.y + p.r)), k = Math.max(0.25, 1 - hgt / H);
    c.fillStyle = `rgba(0,0,0,${0.35 * k})`; c.beginPath(); c.ellipse(Math.max(0, Math.min(W, G.x)), gy + 4, p.r * k, p.r * 0.22 * k, 0, 0, Math.PI * 2); c.fill();
    // sparks
    G.fx.forEach(f => { c.globalAlpha = Math.max(0, f.life / 0.45); c.fillStyle = '#64efb0'; c.beginPath(); c.arc(f.x, f.y, 3, 0, Math.PI * 2); c.fill(); }); c.globalAlpha = 1;
    // ball, or an arrow when it is above the screen
    if (G.y + p.r < 0) {
      c.fillStyle = '#64efb0'; c.beginPath(); const ax = Math.max(14, Math.min(W - 14, G.x)), ay = 70; c.moveTo(ax, ay - 12); c.lineTo(ax - 10, ay + 4); c.lineTo(ax + 10, ay + 4); c.closePath(); c.fill();
    } else drawBall(c, G.x, G.y, p.r, G.ang);
    // hint before the first touch
    if (G.st === 'ready') {
      const a = 0.55 + Math.sin(now / 300) * 0.3; c.globalAlpha = a; c.textAlign = 'center';
      c.font = '800 16px Inter,system-ui,sans-serif'; c.fillStyle = '#edf5ff'; c.fillText(T('Tap the ball'), W / 2, G.y - p.r - 22); c.globalAlpha = 1;
    }
    // new level
    if (G.flash) {
      const f = G.flash, a = Math.min(1, f.life / 0.4), s = 1 + (1.6 - f.life) * 0.08;
      c.save(); c.globalAlpha = a; c.translate(W / 2, H * 0.14); c.scale(s, s); c.textAlign = 'center';
      c.font = '800 40px "Barlow Condensed","Arial Narrow",sans-serif'; c.fillStyle = '#64efb0'; c.fillText(f.txt.toUpperCase(), 0, 0);
      if (f.sub) { c.font = '800 24px "Barlow Condensed","Arial Narrow",sans-serif'; c.fillStyle = '#ffd77c'; c.fillText(f.sub, 0, 32); }
      c.restore();
    }
    c.restore();
  }

  async function end() {
    if (!G || G.st !== 'play') return;
    G.st = 'over'; G.vy = -Math.abs(G.vy) * 0.3; G.shake = 8;
    const g = G, score = g.score, oldBest = best();
    if (score > (LS.get('fld.jbest', 0) || 0)) LS.set('fld.jbest', score);
    const isBest = score > oldBest && score > 0;
    sfx(isBest ? 'win' : 'bad'); buzz(isBest ? 60 : 25);
    g.res = { score, isBest, wait: isIn() && score > 0 };
    setTimeout(() => { if (G === g) card('over'); }, 650);
    if (!isIn()) return;
    try {
      const st = await g.start;
      if (!st || !g.rid) throw new Error('This run could not be checked.');
      const r = await shop({ action: 'jend', rid: g.rid, score, t: g.taps });
      g.res = { ...g.res, ...r, wait: false };
      if (top) { top.best = r.best; top.left = r.left; const mine = (top.friends || []).find(f => f.me); if (mine) mine.best = r.best; top.friends && top.friends.sort((a, b) => b.best - a.best); }
      if (r.got && window.FLDAvatar && FLDAvatar.refresh) try { FLDAvatar.refresh(); } catch (e) {}
    } catch (e) { g.res = { ...g.res, wait: false, err: e.message }; }
    if (G === g && g.cardShown) card('over');
    loadTop();
  }

  function again() { buzz(8); G = fresh(); G.y = ground() - P(1).r; card(null); }

  async function loadTop() {
    if (!isIn()) return;
    try { top = await shop({ action: 'jtop' }); if (top.best > (LS.get('fld.jbest', 0) || 0)) LS.set('fld.jbest', top.best); } catch (e) { return; }
    if (!ov) return;
    const b = ov.querySelector('#jg-best'); if (b) b.textContent = '🏆 ' + num(best());
    const l = ov.querySelector('#jg-list'); if (l) l.innerHTML = list();
  }
  function list() {
    if (!top) return `<p class="small muted" style="text-align:center;margin:4px 0">…</p>`;
    const L = tab === 'world' ? top.world || [] : top.friends || [];
    if (!L.length || (tab === 'friends' && L.length < 2)) return `<p class="small muted" style="text-align:center;margin:4px 0">${tab === 'world' ? T('No records yet.') : T('Add friends to compare your records.')}</p>`;
    return L.slice(0, 20).map((f, i) => `<div class="jg-li ${f.me ? 'me' : ''}"><i data-noi18n>${i + 1}</i><span data-noi18n>${E(f.name)}</span><b data-noi18n>${num(f.best)}</b></div>`).join('');
  }

  function card(kind) {
    if (!ov) return;
    const el = ov.querySelector('#jg-card');
    const b = ov.querySelector('#jg-best'); if (b) b.textContent = '🏆 ' + num(best());
    if (!kind) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false; el.classList.toggle('top', kind === 'start');
    if (G) G.cardShown = kind === 'over';
    const steps = [25, 50, 100, 150, 200].map(t => `<span class="${G && G.res && G.res.score >= t ? 'ok' : ''}" data-noi18n>${t}${isIn() ? ' · +' + tierCoins(t) + '🪙' : ''}</span>`).join('');
    const ranking = isIn() ? `<div class="jg-tabs"><button data-tab="friends" class="${tab === 'friends' ? 'on' : ''}">Friends</button><button data-tab="world" class="${tab === 'world' ? 'on' : ''}">World</button></div><div class="jg-list" id="jg-list">${list()}</div>` : '';
    const left = top && isIn() ? `<p class="small muted" style="text-align:center;margin:0">${T('Coins left today')} <b data-noi18n>${num(top.left)}/${num(top.cap)} 🪙</b></p>` : '';
    if (kind === 'start') {
      el.innerHTML = `<div class="jg-steps">${steps}</div>${left}${ranking}
        ${isIn() ? '' : `<button class="btn ghost" id="jg-sign">Sign in to win coins</button>`}`;
    } else {
      const r = G.res || {};
      const gain = !isIn() ? '' : r.wait ? `<p class="jg-sub">…</p>`
        : r.err ? `<p class="jg-sub">${E(T(r.err))}</p>`
        : r.got ? `<p class="jg-gain" data-noi18n>+${num(r.got)} 🪙</p>`
        : r.earned ? `<p class="jg-sub">${T('Daily coin limit reached. Come back tomorrow.')}</p>` : '';
      el.innerHTML = `<p class="jg-big" data-noi18n>${num(r.score)}</p>
        <p class="jg-sub">${r.isBest ? '🏆 ' + T('New record!') : T('Best score') + ' <span data-noi18n>' + num(best()) + '</span>'}</p>
        ${gain}<div class="jg-steps">${steps}</div>${left}
        <div class="jg-row">${isIn() ? '' : `<button class="btn ghost" id="jg-sign">Sign in to win coins</button>`}<button class="btn" id="jg-again" style="${isIn() ? 'grid-column:1/-1' : ''}">Play again</button></div>${ranking}`;
      el.querySelector('#jg-again').onclick = again;
    }
    el.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { tab = x.dataset.tab; el.querySelectorAll('[data-tab]').forEach(y => y.classList.toggle('on', y === x)); const l = el.querySelector('#jg-list'); if (l) l.innerHTML = list(); });
    const si = el.querySelector('#jg-sign');
    if (si) si.onclick = () => { close(); if (APP().needAccount) APP().needAccount(() => { if (APP().go) APP().go('home'); open(); }); };
  }

  // Small ball button for the home header
  const button = () => `<button class="jgbtn" id="jgbtn" aria-label="Keep-ups"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#2a3fd6"/><path d="M12 3a9 9 0 0 0 0 18z" fill="#2fd48d"/><path d="M12 8.6l3.2 2.3-1.2 3.8h-4l-1.2-3.8z" fill="#08111e"/><circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/></svg></button>`;
  function bind() { const b = document.getElementById('jgbtn'); if (b) b.onclick = open; }

  window.FLDJuggle = { open, close, button, bind, peek: () => G && { x: G.x, y: G.y, st: G.st, score: G.score, lvl: G.lvl } };
})();
