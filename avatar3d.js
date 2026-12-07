// Blocky 3D avatar (Dec 7). Our own look: a chibi footballer made of boxes, drawn by a tiny canvas renderer.
// No 3D library and no download: about 20 KB of code, a few hundred flat shapes per frame.
// - FLD3D.snap(look, opt) -> a PNG (data URL) of the avatar, cached per look. Used for every small and medium avatar,
//   so the live duel screen shows the 3D avatar as a plain picture and costs nothing while the match runs.
// - FLD3D.mount(el, look, opt) -> a moving avatar in a <canvas> (Locker, versus screen, winner close-up, first launch).
//   It only animates while it's on screen and the app is open.
// The look object is the same as avatar.js uses (sk, hs, hc, kp, k1, k2, n, ac, ob, cel...). Original art only.
(function () {
  'use strict';
  const SKIN = ['#f6d7c3', '#eac09f', '#d39b72', '#b07a52', '#8a5a3b', '#5e3b26', '#b9c3cf'];
  const KIT = ['#e63946', '#1d4ed8', '#ffffff', '#111827', '#16a34a', '#facc15', '#7c3aed', '#f97316', '#0ea5e9', '#9f1239', '#64748b', '#ec4899'];
  const HC = { black: '#1b1b1f', brown: '#5b3a29', blonde: '#e2b65f', ginger: '#c2552b', grey: '#a3a3a3', platinum: '#eef2f7', pink: '#f472b6', blue: '#3b82f6', green: '#22c55e', purple: '#8b5cf6', red: '#dc2626', teal: '#14b8a6', white: '#f8fafc', goldh: '#f5c542' };
  const FRC = { silver: '#cbd5e1', goldfr: '#f5c542', neonfr: '#39ff88', fire: '#ff7a1a', icefr: '#7dd3fc', diamond: '#e0f2fe', emerald: '#34d399', ruby: '#f43f5e', shadow: '#7c3aed', plasma: '#c084fc', rainbow: '#facc15', gemfr: '#a78bfa' };
  const BOOT = ['#f1f5f9', '#111827', '#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#ec4899'];
  const DEF = { bt: 0, sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, ac: 'none', fr: 'nofr', cel: 'pump', ob: 'noob' };
  const fix = l => ({ ...DEF, ...(l && typeof l === 'object' ? l : {}) });
  const DARK_SHORTS = ['gold', 'galaxy', 'neon', 'lava', 'carbon', 'toxic', 'aurora', 'royal'];

  // ---------- small maths: 3x4 matrices [a b c tx; d e f ty; g h i tz] as arrays of 12 ----------
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  function mul(A, B) {
    const r = new Array(12);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) r[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j];
      r[i * 4 + 3] = A[i * 4] * B[3] + A[i * 4 + 1] * B[7] + A[i * 4 + 2] * B[11] + A[i * 4 + 3];
    }
    return r;
  }
  const T = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
  const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; };
  const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; };
  const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
  const ap = (M, x, y, z) => [M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]];
  // Joint at pivot (px,py,pz) with rotations (z first, then x, then y)
  const joint = (px, py, pz, r) => mul(T(px, py, pz), mul(RY(r.y || 0), mul(RX(r.x || 0), RZ(r.z || 0))));

  // ---------- colours ----------
  function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const rgb = (a, k) => `rgb(${Math.round(Math.min(255, a[0] * k))},${Math.round(Math.min(255, a[1] * k))},${Math.round(Math.min(255, a[2] * k))})`;
  const shadeOf = (c, k) => rgb(hex(c), k);
  const lum = c => { const [r, g, b] = hex(c); return (r * .3 + g * .59 + b * .11) / 255; };

  // ---------- textures (small canvases, cached per look) ----------
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return c; };
  // The kit pattern painted on a w x h rectangle. side: 'f' front, 'b' back, 's' side/sleeve
  function kitPaint(g, w, h, l, side) {
    const k1 = KIT[l.k1] || KIT[4], k2 = KIT[l.k2] || KIT[2];
    const lin = (stops, x1, y1, x2, y2) => { const gr = g.createLinearGradient(x1 * w, y1 * h, x2 * w, y2 * h); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); return gr; };
    const fill = f => { g.fillStyle = f; g.fillRect(0, 0, w, h); };
    const band = (x, y, bw, bh, c) => { g.fillStyle = c || k2; g.fillRect(x * w, y * h, bw * w, bh * h); };
    const line = (pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw * w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] * w, p[1] * h) : g.moveTo(p[0] * w, p[1] * h)); g.stroke(); };
    const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x * w, y * h, r * w, 0, 7); g.fill(); };
    fill(k1);
    switch (l.kp) {
      case 'stripes': for (let x = .08; x < 1; x += .24) band(x, 0, .12, 1); break;
      case 'hoops': for (let y = .18; y < 1; y += .3) band(0, y, 1, .13); break;
      case 'half': if (side === 'b') band(0, 0, .5, 1); else if (side === 'f') band(.5, 0, .5, 1); else fill(k2); break;
      case 'sash': if (side !== 's') { g.fillStyle = k2; g.beginPath(); g.moveTo(side === 'f' ? 0 : w, 0); g.lineTo(side === 'f' ? .3 * w : .7 * w, 0); g.lineTo(side === 'f' ? w : 0, .75 * h); g.lineTo(side === 'f' ? w : 0, h); g.lineTo(side === 'f' ? .7 * w : .3 * w, h); g.closePath(); g.fill(); } break;
      case 'pin': for (let x = .06; x < 1; x += .125) band(x, 0, .03, 1); break;
      case 'chevron': if (side !== 's') { g.fillStyle = k2; g.beginPath(); g.moveTo(0, .3 * h); g.lineTo(.5 * w, .55 * h); g.lineTo(w, .3 * h); g.lineTo(w, .45 * h); g.lineTo(.5 * w, .7 * h); g.lineTo(0, .45 * h); g.fill(); } else band(0, .3, 1, .15); break;
      case 'fade': fill(lin([k1, k2], 0, 0, 0, 1)); break;
      case 'camo': fill('#4d5b37'); [[.2, .3, .16, '#2f3a22'], [.7, .55, .2, '#7a6a45'], [.8, .15, .12, '#2f3a22'], [.35, .75, .14, '#8b9a64'], [.05, .85, .1, '#2f3a22']].forEach(([x, y, r, c]) => dot(x, y, r, c)); break;
      case 'neon': fill('#0b0f17'); line([[0, .55], [.4, .3]], '#39ff88', .06); line([[.6, .3], [1, .55]], '#39ff88', .06); band(0, .92, 1, .05, '#39ff88'); break;
      case 'lava': fill(lin(['#2a0a05', '#8a1c06'], 0, 0, 0, 1)); line([[.15, .9], [.3, .6], [.25, .35]], '#ff8a1f', .05); line([[.6, 1], [.7, .7], [.9, .6]], '#ff8a1f', .05); line([[.45, .5], [.55, .3]], '#ffb347', .04); break;
      case 'ice': fill(lin(['#e0f6ff', '#6cc6f0'], 0, 0, 1, 1)); line([[.2, .3], [.35, .6]], '#fff', .05); line([[.65, .2], [.8, .45]], '#fff', .05); line([[.45, .65], [.55, .9]], '#fff', .05); break;
      case 'gold': fill(lin(['#fff1a8', '#e2a81f', '#a86d00'], 0, 0, 1, 1)); break;
      case 'checker': for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if ((r + c) % 2) band(c / 6, r / 6, 1 / 6, 1 / 6); break;
      case 'retro': band(0, .45, 1, .16); band(0, .66, 1, .05); break;
      case 'dots': for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) dot((c + .5 + (r % 2) * .5) / 5, (r + .5) / 5, .045, k2); break;
      case 'sunset': fill(lin(['#fbbf24', '#f97316', '#db2777', '#6d28d9'], 0, 0, 0, 1)); break;
      case 'ocean': fill(lin(['#0ea5e9', '#1e3a8a'], 0, 0, 0, 1)); [.45, .7].forEach(y => { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = .05 * w; g.beginPath(); for (let x = 0; x <= 1.01; x += .05) g.lineTo(x * w, (y + Math.sin(x * 12) * .04) * h); g.stroke(); }); break;
      case 'zebra': fill('#f8fafc'); [.1, .32, .55, .78].forEach((x, i) => line([[x, 0], [x + (i % 2 ? .08 : -.06), .5], [x, 1]], '#111827', .09)); break;
      case 'toxic': fill('#14240a'); band(0, 0, 1, .2, '#a3e635'); for (let x = .05; x < 1; x += .16) band(x, .2, .06, .1 + (x * 7 % .25), '#a3e635'); dot(.3, .7, .04, '#a3e635'); dot(.7, .8, .03, '#a3e635'); break;
      case 'carbon': fill('#1f2937'); for (let x = -1; x < 2; x += .1) line([[x, 1], [x + .6, 0]], '#0f172a', .035); band(0, .5, 1, .03, k1); break;
      case 'tiger': fill('#f97316'); for (let y = .15; y < 1; y += .22) { g.fillStyle = '#111827'; g.beginPath(); g.moveTo(0, y * h); g.lineTo(.4 * w, (y + .05) * h); g.lineTo(0, (y + .11) * h); g.fill(); g.beginPath(); g.moveTo(w, (y + .06) * h); g.lineTo(.6 * w, (y + .11) * h); g.lineTo(w, (y + .17) * h); g.fill(); } break;
      case 'marble': fill('#f1f5f9'); line([[0, .2], [.3, .35], [.45, .6], [.9, .7]], '#94a3b8', .02); line([[.4, 0], [.5, .3], [.85, .35], [1, .6]], '#94a3b8', .02); line([[.1, .8], [.4, .65]], '#d4a017', .015); break;
      case 'holo': fill(lin(['#a5f3fc', '#f0abfc', '#fde68a', '#c4b5fd'], 0, 0, 1, 1)); line([[0, 1], [.5, 0]], 'rgba(255,255,255,.55)', .07); line([[.35, 1], [.85, 0]], 'rgba(255,255,255,.4)', .05); break;
      case 'aurora': fill(lin(['#022c22', '#0b1f3a'], 0, 0, 0, 1)); [[.4, '#34d399'], [.6, '#a78bfa'], [.75, '#22d3ee']].forEach(([y, c]) => { g.strokeStyle = c; g.globalAlpha = .85; g.lineWidth = .06 * w; g.beginPath(); for (let x = 0; x <= 1.01; x += .05) g.lineTo(x * w, (y + Math.sin(x * 6 + y * 9) * .06) * h); g.stroke(); g.globalAlpha = 1; }); break;
      case 'galaxy': fill(lin(['#1e1b4b', '#6d28d9', '#db2777'], 0, 0, 1, 1)); [[.2, .3], [.7, .2], [.55, .6], [.3, .8], [.85, .75], [.1, .55]].forEach(([x, y]) => dot(x, y, .02, '#fff')); break;
      // Dec 7: 💎 gem exclusives
      case 'royal': fill('#3b0764'); band(.1, 0, .05, 1, '#6d28d9'); band(.85, 0, .05, 1, '#6d28d9'); band(0, .88, 1, .04, '#f5c542'); if (side === 'f') { g.fillStyle = '#f5c542'; g.beginPath(); g.moveTo(.4 * w, .3 * h); g.lineTo(.45 * w, .2 * h); g.lineTo(.5 * w, .28 * h); g.lineTo(.55 * w, .2 * h); g.lineTo(.6 * w, .3 * h); g.fill(); } break;
      case 'prism': fill(lin(['#22d3ee', '#818cf8', '#f472b6'], 0, 0, 1, 1)); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(0, h); g.lineTo(.25 * w, 0); g.lineTo(.5 * w, h); g.fill(); g.beginPath(); g.moveTo(.5 * w, h); g.lineTo(.75 * w, 0); g.lineTo(w, h); g.fill(); line([[.25, 0], [.5, 1], [.75, 0]], 'rgba(255,255,255,.6)', .025); break;
    }
  }
  const numCol = l => { const k1 = KIT[l.k1] || KIT[4], k2 = KIT[l.k2] || KIT[2];
    const base = { royal: '#f5c542', neon: '#39ff88', lava: '#ffb347', gold: '#3b2500', ice: '#0b4a6b', camo: '#e8e2c9', toxic: '#a3e635', tiger: '#111827', marble: '#334155', zebra: '#e63946', carbon: '#e5e7eb' }[l.kp];
    if (base) return base; if (['stripes', 'retro', 'fade', 'sunset', 'ocean', 'galaxy', 'checker', 'half', 'aurora', 'holo', 'prism'].includes(l.kp)) return lum(k1) > .7 ? '#111827' : '#ffffff';
    return k2 === k1 ? (lum(k1) > .7 ? '#111827' : '#ffffff') : k2; };
  function shirtTex(l, side) {
    return tex(64, 64, (g, w, h) => {
      kitPaint(g, w, h, l, side);
      const nc = numCol(l);
      if (side === 'f') {
        // collar and a small number on the chest
        g.fillStyle = nc; g.beginPath(); g.moveTo(.3 * w, 0); g.lineTo(.5 * w, .2 * h); g.lineTo(.7 * w, 0); g.lineTo(.6 * w, 0); g.lineTo(.5 * w, .1 * h); g.lineTo(.4 * w, 0); g.fill();
        g.font = '800 13px "Barlow Condensed",Arial Narrow,sans-serif'; g.textAlign = 'center'; g.fillText(String(Math.max(0, Math.min(99, l.n | 0))), .72 * w, .42 * h);
        if (l.ac === 'chain') { g.strokeStyle = '#ffd54a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(.28 * w, 0); g.quadraticCurveTo(.5 * w, .5 * h, .72 * w, 0); g.stroke(); g.fillStyle = '#ffd54a'; g.fillRect(.46 * w, .22 * h, .08 * w, .1 * h); }
      } else if (side === 'b') {
        g.fillStyle = nc; g.font = '800 38px "Barlow Condensed",Arial Narrow,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; const n = String(Math.max(0, Math.min(99, l.n | 0)));
        g.strokeText(n, w / 2, h * .56); g.fillText(n, w / 2, h * .56);
      }
    });
  }
  // Head: front (face), sides, back, top. Hair is painted on these, and some styles add boxes on top.
  function hairBand(hs) { return { bald: 0, buzz: 8, short: 13, curly: 15, long: 14, afro: 16, mohawk: 0, bun: 13, spiky: 13, flattop: 13, quiff: 14, braids: 13 }[hs] ?? 12; }
  function faceTex(l) {
    const skin = SKIN[l.sk] || SKIN[2], hc = HC[l.hc] || HC.black, hs = l.hs;
    return tex(64, 64, (g, w, h) => {
      g.fillStyle = skin; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, h - 6, w, 6);
      const b = hairBand(hs);
      if (b) {
        g.fillStyle = hc; g.globalAlpha = hs === 'buzz' ? .8 : 1; g.fillRect(0, 0, w, b);
        if (hs === 'spiky') for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, b); g.lineTo(x + 4, b + 5); g.lineTo(x + 8, b); g.fill(); }
        if (hs === 'curly') for (let x = 4; x < w; x += 8) { g.beginPath(); g.arc(x, b, 4, 0, 7); g.fill(); }
        if (hs === 'quiff') g.fillRect(36, b, 28, 4);
        if (hs === 'long' || hs === 'braids') { g.fillRect(0, 0, 6, 40); g.fillRect(w - 6, 0, 6, 40); }
        if (hs === 'short' || hs === 'bun') g.fillRect(0, 0, 5, b + 6), g.fillRect(w - 5, 0, 5, b + 6);
        g.globalAlpha = 1;
      }
      if (l.sk === 6) { g.fillStyle = '#7b8796'; g.fillRect(6, 44, 52, 2); g.fillStyle = '#39ff88'; g.fillRect(29, 50, 6, 4); }
      // eyes (blocky), brows, nose, mouth
      const ey = 29;
      g.fillStyle = '#fff'; g.fillRect(13, ey, 11, 10); g.fillRect(40, ey, 11, 10);
      g.fillStyle = '#1b1b1f'; g.fillRect(17, ey + 2, 6, 7); g.fillRect(44, ey + 2, 6, 7);
      g.fillStyle = '#fff'; g.fillRect(19, ey + 3, 2, 2); g.fillRect(46, ey + 3, 2, 2);
      g.fillStyle = hs === 'bald' || hs === 'mohawk' ? '#5b3a29' : hc; g.fillRect(12, ey - 6, 13, 3); g.fillRect(39, ey - 6, 13, 3);
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(29, ey + 8, 6, 6);
      g.fillStyle = '#7a3b2e'; g.fillRect(24, 50, 16, 3); g.fillRect(22, 48, 3, 3); g.fillRect(39, 48, 3, 3);
      g.fillStyle = 'rgba(232,90,90,.18)'; g.fillRect(8, 42, 9, 5); g.fillRect(47, 42, 9, 5);
      if (l.ac === 'shades') { g.fillStyle = '#0b0f17'; g.fillRect(10, ey - 1, 17, 12); g.fillRect(37, ey - 1, 17, 12); g.fillRect(26, ey + 1, 12, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(12, ey + 1, 6, 2); g.fillRect(39, ey + 1, 6, 2); }
      if (l.ac === 'visor') { g.fillStyle = 'rgba(14,165,233,.85)'; g.fillRect(4, ey - 3, 56, 15); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(8, ey - 1, 48, 2); }
      if (l.ac === 'headband') { g.fillStyle = KIT[l.k1] === '#ffffff' ? KIT[l.k2] : KIT[l.k1] || '#e63946'; g.fillRect(0, b ? b - 2 : 10, w, 6); }
    });
  }
  function headSideTex(l, back) {
    const skin = SKIN[l.sk] || SKIN[2], hc = HC[l.hc] || HC.black, hs = l.hs;
    return tex(32, 32, (g, w, h) => {
      g.fillStyle = skin; g.fillRect(0, 0, w, h);
      const cover = { bald: 0, mohawk: 0, buzz: back ? .55 : .35, long: 1, braids: back ? .95 : .55, afro: back ? .8 : .6 }[hs] ?? (back ? .62 : .42);
      if (cover) { g.fillStyle = hc; g.globalAlpha = hs === 'buzz' ? .8 : 1; g.fillRect(0, 0, w, cover * h); if (!back && cover < 1) g.fillRect(back ? 0 : w * .55, 0, w * .45, cover * h + 4); g.globalAlpha = 1; }
      if (!back) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(w * .38, h * .45, w * .2, h * .22); }
      if (l.ac === 'headband') { g.fillStyle = KIT[l.k1] === '#ffffff' ? KIT[l.k2] : KIT[l.k1] || '#e63946'; g.fillRect(0, h * .2, w, h * .1); }
      if (l.ac === 'shades' && !back) { g.fillStyle = '#0b0f17'; g.fillRect(w * .55, h * .4, w * .45, 2); }
    });
  }

  // ---------- the model ----------
  // Units: 1 = one voxel-ish block. Ground at y = 0, the avatar faces +z.
  function build(l) {
    l = fix(l);
    const skin = SKIN[l.sk] || SKIN[2], hc = HC[l.hc] || HC.black, k1 = KIT[l.k1] || KIT[4], k2 = KIT[l.k2] || KIT[2];
    const shorts = DARK_SHORTS.includes(l.kp) ? '#111827' : (k2 === k1 ? '#ffffff' : k2);
    const sock = { ice: '#e0f6ff', camo: '#4d5b37', gold: '#111827', galaxy: '#111827', neon: '#111827', lava: '#111827', carbon: '#111827', zebra: '#111827', marble: '#f1f5f9' }[l.kp] || k1;
    const sockBand = sock === k2 ? '#ffffff' : k2;
    const sf = shirtTex(l, 'f'), sb = shirtTex(l, 'b'), ss = shirtTex(l, 's');
    const face = faceTex(l), hsd = headSideTex(l, false), hbk = headSideTex(l, true);
    const sockT = tex(16, 32, (g, w, h) => { g.fillStyle = sock; g.fillRect(0, 0, w, h); g.fillStyle = sockBand; g.fillRect(0, 4, w, 4); });
    const boot = BOOT[l.bt] || BOOT[0], bootStripe = boot === k1 || lum(boot) < .2 && lum(k1) < .2 ? '#ffffff' : (k1 === '#ffffff' && boot === BOOT[0] ? k2 : k1);
    const bootT = tex(16, 16, (g, w, h) => { g.fillStyle = boot; g.fillRect(0, 0, w, h); g.fillStyle = bootStripe; g.fillRect(2, 5, w - 4, 3); g.fillStyle = boot === '#111827' ? '#e5e7eb' : '#0b0f17'; g.fillRect(0, h - 4, w, 4); });
    const B = []; // boxes: [node, cx, cy, cz, w, h, d, faces{f,b,l,r,t,u} colour or canvas, all]
    const box = (node, c, s, all, faces) => B.push({ node, c, s, all, faces: faces || {} });
    // legs (pivot at the hip)
    for (const sd of [-1, 1]) {
      const n = sd < 0 ? 'legR' : 'legL';
      box(n, [0, -1.3, 0], [3.4, 2.6, 3.6], shorts);
      box(n, [0, -3.4, 0], [2.7, 1.6, 2.7], skin);
      box(n, [0, -6.2, 0], [3, 4, 3], sock, { f: sockT, b: sockT, l: sockT, r: sockT });
      box(n, [0, -8.9, .55], [3.2, 1.5, 4.3], boot, { f: bootT, l: bootT, r: bootT, u: '#0b0f17' });
    }
    box('hips', [0, 0, 0], [7.4, 1.3, 3.8], shorts);
    box('torso', [0, 3.5, 0], [7.6, 7, 4.1], k1, { f: sf, b: sb, l: ss, r: ss });
    box('torso', [0, 7.35, 0], [2.4, .9, 2.4], skin);
    // arms (pivot at the shoulder): sleeve, forearm (pivot at the elbow), hand
    for (const sd of [-1, 1]) {
      const a = sd < 0 ? 'armR' : 'armL', f = sd < 0 ? 'foreR' : 'foreL';
      box(a, [0, -1.5, 0], [2.6, 3.2, 2.7], k1, { f: ss, b: ss, l: ss, r: ss });
      box(f, [0, -1.7, 0], [2.2, 3.4, 2.3], skin);
      box(f, [0, -4.1, 0], [2.5, 1.6, 2.6], skin);
    }
    // head (pivot at the neck)
    const top = l.hs === 'bald' || l.hs === 'mohawk' ? skin : hc;
    box('head', [0, 3.7, 0], [7.2, 7.2, 7.2], skin, { f: face, b: hbk, l: hsd, r: hsd, t: top });
    const H = (c, s, col) => box('head', c, s, col || hc);
    switch (l.hs) {
      case 'short': H([0, 7.6, -.2], [7.5, .9, 7.5]); break;
      case 'curly': H([0, 7.7, 0], [7.4, 1, 7.4]); [[-2.2, -2], [1.8, -2.2], [-.2, .4], [2.3, 2], [-2.3, 2.2]].forEach(([x, z]) => H([x, 8.6, z], [2.4, 1.2, 2.4])); break;
      case 'long': H([0, 7.6, -.2], [7.5, .9, 7.6]); H([0, 2.6, -3.9], [7.4, 8.2, .9]); break;
      case 'afro': H([0, 8.4, -.4], [9.2, 3.6, 9]); H([0, 5, -4.2], [8.4, 4.4, 1.6]); break;
      case 'mohawk': H([0, 8.6, -.6], [1.6, 2.8, 6.6]); break;
      case 'bun': H([0, 7.6, -.2], [7.5, .9, 7.5]); H([0, 8.3, -3.4], [2.8, 2.6, 2.6]); break;
      case 'spiky': H([0, 7.6, 0], [7.4, .9, 7.4]); [[-2.4, -1.6, 1.8], [0, -2.2, 2.4], [2.4, -1.4, 1.6], [-1.2, 1.4, 2], [1.4, 1.2, 1.8]].forEach(([x, z, hh]) => H([x, 8 + hh / 2, z], [1.6, hh, 1.6])); break;
      case 'flattop': H([0, 8.6, 0], [7.4, 2.8, 7.4]); break;
      case 'quiff': H([0, 7.6, -.4], [7.4, .9, 7.2]); H([.8, 8.6, 2.2], [5.4, 2, 3.2]); break;
      case 'braids': H([0, 7.6, -.2], [7.5, .9, 7.5]); H([-2.6, 1, -3.8], [1.2, 7, 1.2]); H([2.6, 1, -3.8], [1.2, 7, 1.2]); break;
    }
    const A = (c, s, col) => box('head', c, s, col);
    switch (l.ac) {
      case 'cap': A([0, 7.9, 0], [7.8, 1.8, 7.8], k1); A([0, 7.2, 4.9], [6, .45, 3.2], k2 === k1 ? '#111827' : k2); break;
      case 'crown': A([0, 8, 0], [5.6, 1.4, 5.6], '#ffd54a'); [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3], [0, 2.3]].forEach(([x, z]) => A([x, 9.2, z], [1, 1.2, 1], '#ffd54a')); A([0, 8.1, 2.85], [1, .8, .2], '#e63946'); break;
      case 'horns': A([-2.6, 8.6, 1], [1.2, 2.6, 1.2], '#dc2626'); A([2.6, 8.6, 1], [1.2, 2.6, 1.2], '#dc2626'); break;
      case 'halo': A([0, 10.6, 3], [6, .5, .8], '#ffe14a'); A([0, 10.6, -3], [6, .5, .8], '#ffe14a'); A([3, 10.6, 0], [.8, .5, 6], '#ffe14a'); A([-3, 10.6, 0], [.8, .5, 6], '#ffe14a'); break;
      case 'earring': A([3.75, 2.2, .3], [.5, .8, .5], '#ffd54a'); break;
    }
    return { B, l, skin, hold: l.ob && l.ob !== 'noob' ? l.ob : '' };
  }

  // ---------- poses: joint angles for a celebration at time t (seconds) ----------
  const PI = Math.PI, ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), wave = (t, f) => Math.sin(t * f * 2 * PI);
  function pose(cel, t, hold) {
    // idle: breathing, arms slightly out
    const br = Math.sin(t * 2.2) * .04;
    const P = { root: { y: 0, x: 0, z: 0, rx: 0, ry: 0 }, torso: { x: br * .5 }, head: { x: -br, y: Math.sin(t * .7) * .12 },
      armL: { z: .12 + br, x: 0 }, armR: { z: -.12 - br, x: 0 }, foreL: { x: -.15 }, foreR: { x: -.15 }, legL: { x: 0, z: .02 }, legR: { x: 0, z: -.02 } };
    if (hold && !cel) { P.armL = { z: 2.5, x: -.2 }; P.foreL = { x: -.25 }; }
    if (!cel) return P;
    const T1 = t; // 0..~3 s
    const k = ease(T1 / .25);
    switch (cel) {
      case 'pump': { const j = Math.abs(Math.sin(T1 * 2 * PI * 1.1)); P.root.y = j * 2.2; P.armR = { z: -PI + .35 * k, x: -.2 }; P.foreR = { x: -.9 * (1 - j) }; P.armL = { z: .5, x: .2 }; P.foreL = { x: -1.5 }; P.head.x = -.2; break; }
      case 'shush': P.armR = { z: -.35 * k, x: -1.55 * k }; P.foreR = { x: -2.1 * k }; P.head = { x: .1, y: .2 * Math.sin(T1 * 3), z: 0 }; P.torso.x = .08; P.armL = { z: .2, x: 0 }; break;
      case 'slide': { const s = ease(T1 / .6); P.root.y = -4.2 * s; P.root.z = 6 * (1 - s); P.legL = { x: -1.55 * s, z: .15 }; P.legR = { x: -1.55 * s, z: -.15 }; P.torso.x = -.35 * s; P.armL = { z: 2.1 * s, x: 0 }; P.armR = { z: -2.1 * s, x: 0 }; P.foreL.x = P.foreR.x = -.2; P.head.x = -.45 * s; break; }
      case 'robot': { const st = Math.floor(T1 * 4) % 4; const A = [[1.57, 0, 0, -1.57], [0, -1.57, 1.57, 0], [1.57, -1.57, 0, 0], [0, 0, 1.57, -1.57]][st];
        P.armL = { z: .1, x: -A[0] }; P.foreL = { x: -A[1] }; P.armR = { z: -.1, x: -A[2] }; P.foreR = { x: A[3] }; P.head = { x: 0, y: st % 2 ? .5 : -.5 }; P.root.y = st % 2 ? .3 : 0; break; }
      case 'flip': { const f = ease((T1 % 1.4) / 1.1); P.root.y = Math.sin(f * PI) * 7; P.root.rx = -f * 2 * PI; P.armL = { z: 2.6 * Math.sin(f * PI), x: 0 }; P.armR = { z: -2.6 * Math.sin(f * PI), x: 0 }; P.legL.x = P.legR.x = -1.2 * Math.sin(f * PI); break; }
      case 'fireworks': { const j = Math.abs(Math.sin(T1 * 2 * PI * .9)); P.root.y = j * 2.5; P.armL = { z: 2.7 + j * .2, x: 0 }; P.armR = { z: -2.7 - j * .2, x: 0 }; P.foreL.x = P.foreR.x = 0; P.head.x = -.35; break; }
      case 'lightning': P.armR = { z: -2.9 * k, x: 0 }; P.foreR = { x: 0 }; P.armL = { z: .3, x: -.4 }; P.root.x = wave(T1, 9) * .25; P.root.y = .4; P.head.x = -.3; break;
      case 'heart': P.armL = { z: -.35 * k, x: -1.5 * k }; P.armR = { z: .35 * k, x: -1.5 * k }; P.foreL = { x: -1.1 * k }; P.foreR = { x: -1.1 * k }; P.head.z = Math.sin(T1 * 3) * .12; P.root.y = Math.abs(Math.sin(T1 * 4)) * .4; break;
      case 'spin': { const s = ease(T1 / 1.6); P.root.ry = s * 4 * PI; P.armL = { z: 1.6, x: 0 }; P.armR = { z: -1.6, x: 0 }; P.foreL.x = P.foreR.x = 0; P.root.y = Math.sin(s * PI) * 1.5; break; }
      case 'rocketc': { const c = T1 < .4 ? ease(T1 / .4) : 1 - ease((T1 - .4) / .2); const up = T1 < .5 ? 0 : Math.sin(Math.min(1, (T1 - .5) / 1.4) * PI) * 12;
        P.root.y = -1.5 * Math.max(0, c) + up; P.legL.x = P.legR.x = -.8 * Math.max(0, c); P.armL = { z: up ? 2.9 : .4, x: 0 }; P.armR = { z: up ? -2.9 : -.4, x: 0 }; P.foreL.x = P.foreR.x = 0; break; }
      case 'dragon': P.armL = { z: 1.5 * k, x: -.6 * k }; P.armR = { z: -1.5 * k, x: -.6 * k }; P.foreL = { x: -.8 }; P.foreR = { x: -.8 }; P.torso.x = .25 * k; P.head = { x: -.5 * k, y: Math.sin(T1 * 6) * .15, z: 0 }; P.root.x = wave(T1, 4) * .15; break;
      case 'wave': P.armR = { z: -2.5 * k + wave(T1, 2) * .3, x: 0 }; P.foreR = { x: 0 }; break;
      case 'win': { const j = Math.abs(Math.sin(T1 * 2 * PI * .8)); P.root.y = j * 1.4; P.armL = { z: 2.6, x: 0 }; P.armR = { z: -2.6, x: 0 }; P.foreL.x = P.foreR.x = -.4 * j; break; }
    }
    return P;
  }
  const CEL_LEN = { pump: 2.4, shush: 2.2, slide: 2.4, robot: 2.4, flip: 1.4, fireworks: 2.6, lightning: 2.2, heart: 2.4, spin: 1.8, rocketc: 2.4, dragon: 2.6, wave: 2, win: 3 };

  // ---------- drawing ----------
  const FACES = [ // name, corner signs for tl, tr, bl (br = tr + bl - tl), outward normal
    ['f', [-1, 1, 1], [1, 1, 1], [-1, -1, 1]], ['b', [1, 1, -1], [-1, 1, -1], [1, -1, -1]],
    ['r', [1, 1, 1], [1, 1, -1], [1, -1, 1]], ['l', [-1, 1, -1], [-1, 1, 1], [-1, -1, -1]],
    ['t', [-1, 1, -1], [1, 1, -1], [-1, 1, 1]], ['u', [-1, -1, 1], [1, -1, 1], [-1, -1, -1]]];
  const sprites = {}; // held objects: images made from avatar.js's drawings
  let spriteVer = 0;
  function sprite(ob, l) {
    const key = ob + ':' + l.k1 + ':' + l.k2;
    if (sprites[key]) return sprites[key].ok ? sprites[key].img : null;
    const A = window.FLDAvatar; if (!A || !A.holdSvg) return null;
    const s = A.holdSvg(ob, l, 96).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    const img = new Image(); sprites[key] = { img, ok: false };
    img.onload = () => { sprites[key].ok = true; spriteVer++; refreshSnaps(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    return null;
  }

  // view: {yaw, pitch, cx, cy, sc} ; returns nothing, draws on g
  function render(g, M, P, view, opt) {
    const o = opt || {}, l = M.l;
    const V = mul(RX(view.pitch), RY(view.yaw));
    const R = P.root;
    const root = mul(T(R.x, 12 + R.y, R.z), mul(RY(R.ry), mul(RX(R.rx), T(0, -12, 0))));
    const torso = mul(root, joint(0, 10.4, 0, P.torso));
    const N = {
      hips: mul(root, T(0, 9.9, 0)), torso,
      head: mul(torso, joint(0, 7.8, 0, P.head)),
      armL: mul(torso, joint(5.15, 6.2, 0, P.armL)), armR: mul(torso, joint(-5.15, 6.2, 0, P.armR)),
      legL: mul(root, joint(1.85, 9.6, 0, P.legL)), legR: mul(root, joint(-1.85, 9.6, 0, P.legR)),
    };
    N.foreL = mul(N.armL, joint(0, -3, 0, P.foreL)); N.foreR = mul(N.armR, joint(0, -3, 0, P.foreR));
    const proj = p => [view.cx + p[0] * view.sc, view.cy - p[1] * view.sc, p[2]];
    // ground: frame ring + soft shadow (stays on the ground)
    const ring = (r, z) => { const pts = []; for (let a = 0; a < 2 * PI; a += PI / 18) pts.push(proj(ap(V, Math.cos(a) * r, 0, Math.sin(a) * r * z))); return pts; };
    if (!o.noGround) {
      const sh = ring(5.5 - Math.min(3, Math.max(0, R.y) * .25), 1);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); sh.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill();
      if (FRC[l.fr]) { const r2 = ring(7, 1); g.strokeStyle = FRC[l.fr]; g.lineWidth = Math.max(1.5, view.sc * .35); g.globalAlpha = .9; g.beginPath(); r2.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke(); g.globalAlpha = 1; }
    }
    const L = [-.45, .75, .55], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
    const list = [];
    for (const b of M.B) {
      const W = mul(V, mul(N[b.node], T(b.c[0], b.c[1], b.c[2])));
      const hx = b.s[0] / 2, hy = b.s[1] / 2, hz = b.s[2] / 2;
      for (const [fn, a, bb, c] of FACES) {
        const p0 = ap(W, a[0] * hx, a[1] * hy, a[2] * hz), p1 = ap(W, bb[0] * hx, bb[1] * hy, bb[2] * hz), p3 = ap(W, c[0] * hx, c[1] * hy, c[2] * hz);
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        // u = right, v = down on the face: u x v points into the box, so flip
        nx = -nx; ny = -ny; nz = -nz;
        if (nz <= 1e-6) continue;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const lit = .62 + .38 * Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / nl);
        const p2 = [p1[0] + vx, p1[1] + vy, p1[2] + vz];
        list.push({ z: (p0[2] + p2[2]) / 2, p: [p0, p1, p2, p3].map(proj), f: b.faces[fn] || b.all, all: b.all, lit });
      }
    }
    if (M.hold) {
      const img = sprite(M.hold, l);
      if (img) { const hp = ap(V, ...ap(N.foreL, 0, -4.3, 0)); list.push({ z: hp[2] + .5, img, at: proj(hp) }); }
    }
    list.sort((a, b) => a.z - b.z);
    g.lineJoin = 'round';
    for (const it of list) {
      if (it.img) { const s = 9 * view.sc; g.drawImage(it.img, it.at[0] - s / 2, it.at[1] - s * .82, s, s); continue; }
      const [a, b, c, d] = it.p;
      const base = typeof it.f === 'string' ? it.f : it.all;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath();
      g.fillStyle = shadeOf(base, it.lit); g.fill();
      g.strokeStyle = g.fillStyle; g.lineWidth = .6; g.stroke(); // hides hairline gaps between faces
      if (typeof it.f !== 'string') {
        const t = it.f;
        g.save(); g.clip();
        g.setTransform(view.dpr * (b[0] - a[0]) / t.width, view.dpr * (b[1] - a[1]) / t.width, view.dpr * (d[0] - a[0]) / t.height, view.dpr * (d[1] - a[1]) / t.height, view.dpr * a[0], view.dpr * a[1]);
        g.drawImage(t, 0, 0);
        g.restore();
        if (it.lit < .999) { g.fillStyle = `rgba(0,0,0,${((1 - it.lit) * .9).toFixed(3)})`; g.fill(); }
      }
    }
  }

  // ---------- framing ----------
  // full: whole body; bust: head and shoulders (round chips); close: big close-up for the winner screen
  function frame(kind, W, H, face, dpr) {
    const yaw = face === -1 ? -.42 : face === 1 ? .42 : face === 0 ? 0 : face;
    if (kind === 'bust') { const sc = W / 15.5; return { yaw, pitch: .12, cx: W / 2, cy: H * .5 + 21.6 * sc, sc, dpr }; }
    if (kind === 'close') { const sc = Math.min(W / 16, H / 25); return { yaw, pitch: .08, cx: W / 2, cy: H + 4 * sc, sc, dpr }; }
    const sc = Math.min(W / 18, H / 31); return { yaw, pitch: .16, cx: W / 2, cy: H - 3.2 * sc, sc, dpr };
  }

  // ---------- snapshots (cached pictures) ----------
  const models = new Map(), snaps = new Map();
  const keyOf = l => JSON.stringify([l.bt, l.sk, l.hs, l.hc, l.kp, l.k1, l.k2, l.n, l.ac, l.fr, l.ob]);
  function model(l) {
    const k = keyOf(l); let m = models.get(k);
    if (!m) { m = build(l); models.set(k, m); if (models.size > 40) models.delete(models.keys().next().value); }
    return m;
  }
  function snap(look, opt) {
    const l = fix(look), o = opt || {}, kind = o.bust ? 'bust' : o.close ? 'close' : 'full';
    const w = o.w || o.size || 64, h = o.h || (kind === 'bust' ? w : Math.round(w * 1.6));
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1)) * (o.hi ? 1 : 1);
    const k = keyOf(l) + kind + w + 'x' + h + ':' + (o.face || 1) + ':' + dpr + ':' + (o.pose || '') + ':' + spriteVer;
    let u = snaps.get(k); if (u) return u;
    const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const m = model(l);
    render(g, m, pose(o.pose || '', o.t || 0, m.hold && kind !== 'bust'), frame(kind, w, h, o.face || 1, dpr), { noGround: kind === 'bust' || o.noGround });
    try { u = c.toDataURL('image/png'); } catch (e) { u = ''; }
    snaps.set(k, u); if (snaps.size > 120) snaps.delete(snaps.keys().next().value);
    return u;
  }
  // Called when a held object's picture has loaded: avatar.js redraws its pictures
  function refreshSnaps() { if (window.FLDAvatar && FLDAvatar.repaint) FLDAvatar.repaint(); }

  // ---------- moving avatars ----------
  const live = new Set();
  let raf = 0;
  function tick(now) {
    raf = 0;
    for (const a of [...live]) {
      if (!a.el.isConnected) { live.delete(a); continue; }
      a.draw(now);
    }
    if (live.size && !document.hidden) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf && live.size && !document.hidden) raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', kick);
  // opt: {face, kind:'full'|'close'|'bust', cel (play once then idle), loop (repeat cel), drag (turn with a finger), spin (slow turn)}
  function mount(el, look, opt) {
    const o = opt || {};
    let l = fix(look), m = model(l), cel = o.cel || '', t0 = performance.now(), yaw0 = null, drag = 0, dragV = 0, last = 0;
    const c = document.createElement('canvas'); c.className = 'a3c'; c.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
    el.innerHTML = ''; el.appendChild(c);
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    let W = 0, H = 0;
    const size = () => { const r = el.getBoundingClientRect(); W = r.width || 120; H = r.height || 190; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); };
    size();
    const a = {
      el,
      draw(now) {
        if (now - last < (o.fps ? 1000 / o.fps - 4 : 15)) return; last = now;
        if (!W) size();
        const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        let t = (now - t0) / 1000;
        const len = CEL_LEN[cel] || 2.4;
        if (cel && t > len) { if (o.loop) { t0 = now - (o.gap || 0); t = 0; } else { cel = ''; t0 = now; t = 0; } }
        if (cel && o.loop && t < 0) t = 0;
        const v = frame(o.kind || 'full', W, H, o.face == null ? 1 : o.face, dpr);
        if (yaw0 == null) yaw0 = v.yaw;
        if (!(o.drag && drag)) dragV *= .93;
        yaw0 += dragV;
        if (o.spin) yaw0 += .004;
        v.yaw = yaw0 + (o.sway === false ? 0 : Math.sin(now / 2400) * .08);
        render(g, m, pose(cel, t, !!m.hold), v, { noGround: o.kind === 'bust' });
      },
      play(c2) { cel = c2 || l.cel || 'pump'; t0 = performance.now(); kick(); },
      set(look2) { l = fix(look2); m = model(l); kick(); },
      stop() { live.delete(a); },
    };
    if (o.drag) {
      let x0 = 0;
      c.addEventListener('pointerdown', e => { drag = 1; x0 = e.clientX; dragV = 0; });
      addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - x0; x0 = e.clientX; yaw0 += dx * .012; dragV = dx * .004; });
      addEventListener('pointerup', () => { drag = 0; });
    }
    live.add(a); kick();
    return a;
  }
  // Find <div data-a3='{"look":..}'> placeholders in a part of the page and make them move
  function mountAll(root) {
    (root || document).querySelectorAll('[data-a3]:not([data-a3on])').forEach(el => {
      el.setAttribute('data-a3on', '1');
      let d = {}; try { d = JSON.parse(el.getAttribute('data-a3')); } catch (e) {}
      el._a3 = mount(el, d.look, d);
    });
  }

  window.FLD3D = { snap, mount, mountAll, fix, CEL_LEN, BOOT };
})();
