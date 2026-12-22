// Weather of the match (Dec 22, Lukas): rain, snow, sun, storm... behind the two avatars on the face-to-face screen,
// then only a small icon next to the match clock. The real weather comes from api/football.js?path=weather (api/_weather.js).
// Drawn in code on two canvases (behind and in front of the avatars), 30 frames a second, stopped as soon as the screen is left.
(function () {
  'use strict';
  const APP = () => window.FLDApp || {}, T = s => (window.FLDSettings && FLDSettings.t ? FLDSettings.t(s) : s);
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAME = { sun: 'Clear sky', part: 'Some clouds', cloud: 'Cloudy', fog: 'Fog', rain: 'Rain', sleet: 'Sleet', snow: 'Snow', storm: 'Storm' };
  const icon = w => ({ sun: w.n ? '🌙' : '☀️', part: w.n ? '☁️' : '⛅', cloud: '☁️', fog: '🌫️', rain: '🌧️', sleet: '🌨️', snow: '❄️', storm: '⛈️' }[w.k] || '');
  const temp = w => Number.isFinite(w.t) ? (w.t < 0 ? '−' + -w.t : w.t) + '°' : '';

  const css = document.createElement('style');
  css.textContent = `.vs3>.wx{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}.vs3>.wx.fr{z-index:2}
.wxchip{position:absolute;left:10px;top:10px;z-index:3;display:flex;align-items:center;gap:6px;max-width:38%;padding:4px 10px;border-radius:999px;background:rgba(5,12,22,.62);font-size:.82rem;font-weight:700;white-space:nowrap}
.wxchip small{overflow:hidden;text-overflow:ellipsis;font-weight:500;opacity:.85}
.wxi{white-space:nowrap;letter-spacing:0;color:var(--muted)}`;
  document.head.appendChild(css);

  // Asked once per match and per half hour. f.wx = {k, l, t, w, n, city} (kept on the match), or null when unknown
  const asked = {};
  async function load(f) {
    if (!f || f.kind !== 'real' || !f.apiId) return null;
    const a = asked[f.apiId];
    if (a && Date.now() - a.at < (a.w ? 1800e3 : 300e3)) return f.wx = await a.p;
    const x = asked[f.apiId] = { at: Date.now(), w: null, p: null };
    x.p = fetch('/api/football?path=weather&id=' + encodeURIComponent(f.apiId)).then(r => r.ok ? r.json() : null).then(b => (b && b.response && b.response[0] && NAME[b.response[0].k] ? b.response[0] : null)).catch(() => null);
    x.w = await x.p; return f.wx = x.w;
  }
  // Small icon + temperature for the match strip
  const mini = f => f && f.wx ? `<span class="wxi" data-noi18n role="img" aria-label="${E(T(NAME[f.wx.k]))} ${temp(f.wx)}">${icon(f.wx)} ${temp(f.wx)}</span>` : '';

  // ---- The scene ----
  const R = Math.random, TAU = Math.PI * 2;
  function scene(root, w) {
    const box = root && root.querySelector('.vs3'); if (!box || !w || !NAME[w.k] || box.querySelector('.wx')) return;
    const mk = c => { const x = document.createElement('canvas'); x.className = 'wx ' + c; x.setAttribute('aria-hidden', 'true'); return x; };
    const bk = mk(''), fr = mk('fr'); box.prepend(bk); box.append(fr);
    box.insertAdjacentHTML('beforeend', `<span class="wxchip" role="img" aria-label="${E(T(NAME[w.k]))} ${temp(w)} ${E(w.city)}"><span data-noi18n>${icon(w)} ${temp(w)}</span><small data-noi18n>${E(w.city)}</small></span>`);
    const g = bk.getContext('2d'), h = fr.getContext('2d'), still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    let W = 0, H = 0, S = null, last = 0, t = 3, flash = null, nextBolt = 5;
    const wet = w.k === 'rain' || w.k === 'storm' || w.k === 'sleet', white = w.k === 'snow' || w.k === 'sleet', wind = Math.min(1, (w.w || 0) / 14);
    function size() {
      const d = Math.min(1.5, window.devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight;
      for (const c of [bk, fr]) { c.width = W * d; c.height = H * d; c.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
      const n = [0, .5, 1, 1.7][w.l || 2] * W * H / 170000;
      S = { drops: wet ? Array.from({ length: Math.round((w.k === 'sleet' ? 45 : 95) * n) }, () => ({ x: R(), y: R(), z: .4 + R() * .6 })) : [],
        flakes: white ? Array.from({ length: Math.round((w.k === 'sleet' ? 35 : 85) * n) }, () => ({ x: R(), y: R(), z: .3 + R() * .7, a: R() * TAU })) : [],
        stars: w.n && (w.k === 'sun' || w.k === 'part') ? Array.from({ length: 34 }, () => ({ x: R(), y: R() * .45, r: .5 + R() * 1.1, a: R() * TAU })) : [],
        clouds: w.k === 'sun' || w.k === 'fog' ? [] : Array.from({ length: w.k === 'part' ? 3 : 6 }, (_, i, a) => ({ x: i / 5 + R() * .1, y: (w.k === 'part' ? .08 : .01) + R() * .1, s: .75 + R() * .6 })) };
    }
    const puff = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); for (const [dx, dy, r] of [[-34, 4, 20], [-12, -7, 26], [16, -4, 23], [38, 6, 17]]) { g.moveTo(x + dx * s + r * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); } g.fill(); };
    const glow = (c, x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };
    function draw(dt) {
      g.clearRect(0, 0, W, H); h.clearRect(0, 0, W, H);
      // Light of the sky
      const sky = w.n ? ['rgba(4,9,24,.62)', 'rgba(4,9,24,0)'] : { sun: ['rgba(92,190,255,.62)', 'rgba(255,214,120,.16)'], part: ['rgba(110,180,235,.5)', 'rgba(200,220,240,.08)'], snow: ['rgba(190,208,228,.5)', 'rgba(220,232,245,.18)'], fog: ['rgba(170,182,196,.5)', 'rgba(170,182,196,.3)'] }[w.k] || ['rgba(88,104,124,.62)', 'rgba(70,84,104,.12)'];
      const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, sky[0]); q.addColorStop(1, sky[1]); g.fillStyle = q; g.fillRect(0, 0, W, H);
      for (const s of S.stars) { g.globalAlpha = .45 + .45 * Math.sin(t * 1.4 + s.a); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x * W, s.y * H, s.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
      const sx = W * .84, sy = H * .13;
      if ((w.k === 'sun' || w.k === 'part') && !w.n) {
        glow(g, sx, sy, H * .55, '255,221,120', .6);
        g.save(); g.translate(sx, sy); g.rotate(t * .06); g.fillStyle = 'rgba(255,232,150,.2)'; for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); g.beginPath(); g.moveTo(0, 0); g.lineTo(H * .62, -H * .035); g.lineTo(H * .62, H * .035); g.fill(); } g.restore();
        g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(sx, sy, H * .055 + Math.sin(t * 1.5), 0, TAU); g.fill();
      } else if (w.n && (w.k === 'sun' || w.k === 'part')) { glow(g, sx, sy, H * .2, '226,236,255', .35); g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(sx, sy, H * .04, 0, TAU); g.fill(); g.fillStyle = 'rgba(170,184,214,.6)'; for (const [a, b, r] of [[-.012, -.008, .009], [.014, .01, .007], [.004, -.018, .005]]) { g.beginPath(); g.arc(sx + a * H, sy + b * H, r * H, 0, TAU); g.fill(); } }
      const dark = w.k === 'storm', cc = w.n ? (dark ? 'rgba(38,46,64,.9)' : 'rgba(66,78,102,.8)') : dark ? 'rgba(62,72,92,.92)' : wet ? 'rgba(128,142,162,.85)' : w.k === 'part' ? 'rgba(255,255,255,.88)' : 'rgba(196,208,222,.85)';
      for (const c of S.clouds) { c.x += dt * (.006 + .02 * wind) * c.s; if (c.x > 1.25) c.x = -.25; puff(c.x * W, c.y * H, c.s * W / 330, cc); }
      // Evening match: the floodlights are on
      if (w.n) for (const s of [0, 1]) { const x = s ? W * .97 : W * .03, y = H * .2, d = s ? -1 : 1; g.save(); g.globalCompositeOperation = 'lighter'; const b = g.createLinearGradient(x, y, x + d * W * .42, H * .9); b.addColorStop(0, 'rgba(235,244,255,.34)'); b.addColorStop(1, 'rgba(235,244,255,0)'); g.fillStyle = b; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + d * W * .62, H); g.lineTo(x + d * W * .16, H); g.fill(); glow(g, x, y, 34, '240,247,255', .75); g.restore(); g.fillStyle = '#c9d6e8'; g.fillRect(x - 1.5, y, 3, H); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) g.fillRect(x - 11 + (i % 3) * 8, y - 9 + (i > 2 ? 8 : 0), 6, 6); }
      if (white) { g.fillStyle = 'rgba(240,247,255,.82)'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 14) g.lineTo(x, H * .925 + Math.sin(x * .03) * 4 + Math.sin(x * .011 + 2) * 5); g.lineTo(W, H); g.fill(); }
      const lean = .06 + wind * .3;
      if (S.drops.length) {
        for (const c of [g, h]) { c.strokeStyle = c === g ? 'rgba(178,212,245,.55)' : 'rgba(205,228,250,.5)'; c.lineWidth = c === g ? 1.2 : 1.8; c.beginPath(); }
        S.drops.forEach((d, i) => { d.y += dt * (1.15 + d.z); d.x -= dt * lean * .9; if (d.y > 1) { d.y -= 1.05; d.x = R() * 1.3; } const c = i % 5 ? g : h, x = d.x * W, y = d.y * H, l = 10 + d.z * 14; c.moveTo(x, y); c.lineTo(x - lean * l, y + l); });
        g.stroke(); h.stroke();
        g.strokeStyle = 'rgba(200,226,250,.5)'; g.lineWidth = 1; S.drops.slice(0, 22).forEach((d, i) => { const u = (t * 1.7 + i * .37) % 1, x = ((i * .618 + Math.floor(t * 1.7 + i * .37) * .29) % 1) * W, y = H * (.9 + (i % 5) * .018); g.globalAlpha = 1 - u; g.beginPath(); g.ellipse(x, y, 2 + u * 9, 1 + u * 2.6, 0, 0, TAU); g.stroke(); }); g.globalAlpha = 1;
      }
      S.flakes.forEach((d, i) => { d.y += dt * (.07 + d.z * .13); d.x += dt * (Math.sin(t * .9 + d.a) * .03 - wind * .12); if (d.y > 1.02) { d.y = -.03; d.x = R() * 1.2; } if (d.x < -.05) d.x += 1.1; const c = i % 6 ? g : h; c.globalAlpha = .55 + d.z * .45; c.fillStyle = '#fff'; c.beginPath(); c.arc(d.x * W, d.y * H, d.z * (c === h ? 3.6 : 2.4), 0, TAU); c.fill(); }); g.globalAlpha = h.globalAlpha = 1;
      if (w.k === 'fog') for (const c of [g, h]) for (let i = 0; i < 4; i++) { const x = ((i * .31 + t * (.012 + i * .004) + (c === h ? .5 : 0)) % 1.6 - .3) * W, y = H * (c === h ? .74 + i * .07 : .25 + i * .17); c.save(); c.translate(x, y); c.scale(1, .24); glow(c, 0, 0, W * .5, '214,222,232', c === h ? .3 : .42); c.restore(); }
      if (dark) { // One soft flash every 5 to 9 seconds, never a strobe
        if (t > nextBolt) { nextBolt = t + 5 + R() * 4; let x = W * (.15 + R() * .7), y = H * .08; const p = [[x, y]]; while (y < H * .6) { x += (R() - .5) * 34; y += 14 + R() * 20; p.push([x, y]); } flash = { at: t, p }; }
        const u = flash ? (t - flash.at) / .7 : 2;
        if (u < 1) { const a = 1 - u; g.fillStyle = `rgba(214,226,255,${.24 * a})`; g.fillRect(0, 0, W, H); g.globalAlpha = a; g.lineJoin = 'round'; for (const [lw, col] of [[7, 'rgba(160,190,255,.35)'], [2.4, '#fff']]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); flash.p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); } g.globalAlpha = 1; }
      }
    }
    size(); draw(0); if (still) return;
    const loop = now => {
      if (!bk.isConnected) return;
      requestAnimationFrame(loop);
      if (now - last < 31 || document.hidden) return;
      const dt = Math.min(.06, (now - last) / 1000 || 0); last = now; t += dt;
      if (box.clientWidth !== W || box.clientHeight !== H) size();
      draw(dt);
    };
    requestAnimationFrame(loop);
  }
  // Face-to-face screen: show what we know now, or as soon as it is known
  function show(root, f) { if (f && f.wx) scene(root, f.wx); else load(f).then(w => { if (w && APP().S && APP().S.fixture === f) { scene(root, w); const m = root.querySelector('.mstrip .ck'); if (m && !m.querySelector('.wxi')) m.insertAdjacentHTML('beforeend', mini(f)); } }); }
  window.FLDWx = { load, mini, show, scene };
})();
