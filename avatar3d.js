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
  const HC = { black: '#1b1b1f', brown: '#5b3a29', blonde: '#e2b65f', ginger: '#c2552b', grey: '#a3a3a3', platinum: '#eef2f7', pink: '#f472b6', blue: '#3b82f6', green: '#22c55e', purple: '#8b5cf6', red: '#dc2626', teal: '#14b8a6', white: '#f8fafc', goldh: '#f5c542', mint: '#6ee7b7', coral: '#fb7185', lilac: '#c4b5fd', navy: '#1e3a8a', copper: '#b45309', lime: '#a3e635', sky: '#7dd3fc', peach: '#fdba74' };
  const FRC = { silver: '#cbd5e1', goldfr: '#f5c542', neonfr: '#39ff88', fire: '#ff7a1a', icefr: '#7dd3fc', diamond: '#e0f2fe', emerald: '#34d399', ruby: '#f43f5e', shadow: '#7c3aed', plasma: '#c084fc', rainbow: '#facc15', gemfr: '#a78bfa', copperfr: '#ea8a3e', mintfr: '#34d399', skyfr: '#38bdf8', rosefr: '#fb7185', heartsfr: '#f43f5e', starsfr: '#fde047', boltfr: '#facc15', laurel: '#d4a017', cashfr: '#22c55e', bubblefr: '#7dd3fc' };
  const BOOT = ['#f1f5f9', '#111827', '#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#ec4899'];
  const DEF = { bt: 0, sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, ac: 'none', hd: 'none', ey: 'none', nk: 'none', of: 'nofit', fr: 'nofr', cel: 'pump', ob: 'noob' };
  // Dec 20: the old single "extra" (ac) is now 3 slots you can wear together: headwear (hd), glasses (ey), jewellery (nk)
  const AC_TO = { headband: 'hd', cap: 'hd', crown: 'hd', horns: 'hd', halo: 'hd', shades: 'ey', visor: 'ey', chain: 'nk', earring: 'nk' };
  const fix = l => { const r = l && typeof l === 'object' ? l : {}, o = { ...DEF, ...r }; const f = AC_TO[o.ac]; if (f && !r[f]) o[f] = o.ac; return o; };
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
        if (l.nk === 'chain' && !l.of_) { g.strokeStyle = '#ffd54a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(.28 * w, 0); g.quadraticCurveTo(.5 * w, .5 * h, .72 * w, 0); g.stroke(); g.fillStyle = '#ffd54a'; g.fillRect(.46 * w, .22 * h, .08 * w, .1 * h); }
      } else if (side === 'b') {
        g.fillStyle = nc; g.font = '800 38px "Barlow Condensed",Arial Narrow,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; const n = String(Math.max(0, Math.min(99, l.n | 0)));
        g.strokeText(n, w / 2, h * .56); g.fillText(n, w / 2, h * .56);
      }
    });
  }
  // Head: front (face), sides, back, top. Hair is painted on these, and some styles add boxes on top.
  function hairBand(hs) { return { bald: 0, buzz: 8, short: 13, curly: 15, long: 14, afro: 16, mohawk: 0, bun: 13, spiky: 13, flattop: 13, quiff: 14, braids: 13,
    pony: 13, pigtails: 13, dreads: 14, mullet: 12, topknot: 12, bowl: 22, curtains: 15, spacebun: 13, emo: 14, slick: 9, punk: 0, beehive: 13, pompa: 11, puffs: 12, wild: 15 }[hs] ?? 12; }
  // Costumes with a hood hide the hair and paint the hood colour around the face (Dec 20)
  const hoodOf = l => { const c = COSTUME[l.of]; return c && c.hood ? (typeof c.hood === 'function' ? c.hood(l) : c.hood) : ''; };
  const KC = (l, i) => KIT[i ? l.k2 : l.k1] || KIT[i ? 2 : 4];
  function faceTex(l) {
    const skin = SKIN[l.sk] || SKIN[2], hood = hoodOf(l), hc = hood || HC[l.hc] || HC.black, hs = hood ? 'short' : l.hs;
    return tex(64, 64, (g, w, h) => {
      g.fillStyle = skin; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, h - 6, w, 6);
      const b = hood ? 9 : hairBand(hs);
      if (b) {
        g.fillStyle = hc; g.globalAlpha = hs === 'buzz' ? .8 : 1; g.fillRect(0, 0, w, b);
        if (hood) { g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); }
        else {
          if (hs === 'spiky' || hs === 'wild') for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, b); g.lineTo(x + 4, b + (hs === 'wild' ? 7 : 5)); g.lineTo(x + 8, b); g.fill(); }
          if (hs === 'curly') for (let x = 4; x < w; x += 8) { g.beginPath(); g.arc(x, b, 4, 0, 7); g.fill(); }
          if (hs === 'quiff') g.fillRect(36, b, 28, 4);
          if (hs === 'emo') { g.beginPath(); g.moveTo(0, b); g.lineTo(34, b); g.lineTo(6, b + 16); g.lineTo(0, b + 16); g.fill(); }
          if (hs === 'curtains') { g.beginPath(); g.moveTo(0, b); g.lineTo(26, b); g.lineTo(8, b + 9); g.lineTo(0, b + 12); g.moveTo(w, b); g.lineTo(38, b); g.lineTo(56, b + 9); g.lineTo(w, b + 12); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(31, 0, 2, b); g.fillStyle = hc; }
          if (hs === 'bowl') { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, b - 2, w, 2); g.fillStyle = hc; }
          if (hs === 'slick') { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(10, 3, 40, 2); g.fillStyle = hc; }
          if (hs === 'long' || hs === 'braids' || hs === 'dreads' || hs === 'pigtails') { g.fillRect(0, 0, 6, 40); g.fillRect(w - 6, 0, 6, 40); }
          if (hs === 'short' || hs === 'bun' || hs === 'pony' || hs === 'topknot' || hs === 'spacebun' || hs === 'mullet' || hs === 'puffs') g.fillRect(0, 0, 5, b + 6), g.fillRect(w - 5, 0, 5, b + 6);
          if (hs === 'dreads') { g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 3; x < w; x += 7) g.fillRect(x, 0, 2, b); }
        }
        g.globalAlpha = 1;
      }
      if (l.sk === 6) { g.fillStyle = '#7b8796'; g.fillRect(6, 44, 52, 2); g.fillStyle = '#39ff88'; g.fillRect(29, 50, 6, 4); }
      // eyes (blocky), brows, nose, mouth
      const ey = 29;
      g.fillStyle = '#fff'; g.fillRect(13, ey, 11, 10); g.fillRect(40, ey, 11, 10);
      g.fillStyle = '#1b1b1f'; g.fillRect(17, ey + 2, 6, 7); g.fillRect(44, ey + 2, 6, 7);
      g.fillStyle = '#fff'; g.fillRect(19, ey + 3, 2, 2); g.fillRect(46, ey + 3, 2, 2);
      g.fillStyle = hood ? '#5b3a29' : hs === 'bald' || hs === 'mohawk' || hs === 'punk' ? '#5b3a29' : hc; g.fillRect(12, ey - 6, 13, 3); g.fillRect(39, ey - 6, 13, 3);
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(29, ey + 8, 6, 6);
      if (l.mood === 'sad') { // Dec 21: the loser at the end of a duel: mouth down, worried brows, a tear
        g.fillStyle = l.sk === 6 ? '#7b8796' : skin; g.fillRect(10, ey - 7, 44, 5); g.strokeStyle = hood || ['bald', 'mohawk', 'punk'].includes(hs) ? '#5b3a29' : hc; g.lineWidth = 3; g.beginPath(); g.moveTo(12, ey - 2); g.lineTo(25, ey - 7); g.moveTo(52, ey - 2); g.lineTo(39, ey - 7); g.stroke();
        g.fillStyle = '#7a3b2e'; g.fillRect(25, 49, 14, 3); g.fillRect(22, 51, 4, 4); g.fillRect(38, 51, 4, 4); g.fillStyle = '#7dd3fc'; g.fillRect(14, ey + 10, 4, 7); g.fillRect(13, ey + 13, 6, 4);
      } else { g.fillStyle = '#7a3b2e'; g.fillRect(24, 50, 16, 3); g.fillRect(22, 48, 3, 3); g.fillRect(39, 48, 3, 3); }
      if (l.nk === 'grillz') { g.fillStyle = '#ffd54a'; g.fillRect(24, 49, 16, 4); g.fillStyle = '#fff8d6'; g.fillRect(26, 49, 2, 2); g.fillRect(33, 49, 2, 2); g.fillStyle = '#7a3b2e'; for (let x = 28; x < 40; x += 4) g.fillRect(x, 49, 1, 4); }
      g.fillStyle = 'rgba(232,90,90,.18)'; g.fillRect(8, 42, 9, 5); g.fillRect(47, 42, 9, 5);
      eyeWear(g, l, ey);
      if (l.hd === 'headband') { g.fillStyle = KIT[l.k1] === '#ffffff' ? KIT[l.k2] : KIT[l.k1] || '#e63946'; g.fillRect(0, b ? b - 2 : 10, w, 6); }
      const C = COSTUME[l.of]; if (C && C.face) C.face(g, l, w, h);
    });
  }
  // Glasses and other things over the eyes (Dec 20), painted on the face. Moving parts are drawn by accFx.
  function eyeWear(g, l, ey) {
    const L = [18.5, ey + 5], R = [45.5, ey + 5], k1 = KC(l, 0), k2 = KC(l, 1);
    const ring = (c, r, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.stroke(); };
    const heart = (c, r, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(c[0], c[1] + r); g.bezierCurveTo(c[0] - r * 1.6, c[1] - r * .1, c[0] - r * .7, c[1] - r * 1.3, c[0], c[1] - r * .4); g.bezierCurveTo(c[0] + r * .7, c[1] - r * 1.3, c[0] + r * 1.6, c[1] - r * .1, c[0], c[1] + r); g.fill(); };
    const star5 = (c, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr); } g.fill(); };
    switch (l.ey) {
      case 'shades': g.fillStyle = '#0b0f17'; g.fillRect(10, ey - 1, 17, 12); g.fillRect(37, ey - 1, 17, 12); g.fillRect(26, ey + 1, 12, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(12, ey + 1, 6, 2); g.fillRect(39, ey + 1, 6, 2); break;
      case 'visor': g.fillStyle = 'rgba(14,165,233,.85)'; g.fillRect(4, ey - 3, 56, 15); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(8, ey - 1, 48, 2); break;
      case 'round': ring(L, 7.5, '#1f2937', 2); ring(R, 7.5, '#1f2937', 2); g.fillRect(26, ey + 3, 12, 2); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(13, ey + 1, 4, 2); g.fillRect(40, ey + 1, 4, 2); break;
      case 'nerd': g.strokeStyle = '#111827'; g.lineWidth = 3.5; g.strokeRect(10.5, ey - 1.5, 16, 13); g.strokeRect(37.5, ey - 1.5, 16, 13); g.fillStyle = '#111827'; g.fillRect(26, ey + 2, 12, 3); g.fillStyle = '#f8fafc'; g.fillRect(29, ey + 1, 6, 5); break;
      case 'heartgl': heart([L[0], L[1] + 1], 8.5, '#f43f5e'); heart([R[0], R[1] + 1], 8.5, '#f43f5e'); g.fillStyle = '#f43f5e'; g.fillRect(26, ey + 2, 12, 2); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(13, ey, 3, 3); g.fillRect(40, ey, 3, 3); break;
      case 'stargl': star5(L, 10, '#facc15'); star5(R, 10, '#facc15'); g.fillStyle = '#facc15'; g.fillRect(26, ey + 3, 12, 2); star5(L, 5, '#fde68a'); star5(R, 5, '#fde68a'); break;
      case 'pixel': g.fillStyle = '#0b0f17'; g.fillRect(8, ey, 48, 4); g.fillRect(10, ey + 4, 16, 4); g.fillRect(38, ey + 4, 16, 4); g.fillRect(12, ey + 8, 12, 3); g.fillRect(40, ey + 8, 12, 3); g.fillStyle = '#fff'; g.fillRect(12, ey + 4, 3, 2); g.fillRect(15, ey + 6, 3, 2); g.fillRect(40, ey + 4, 3, 2); g.fillRect(43, ey + 6, 3, 2); break;
      case 'gl3d': g.fillStyle = '#f8fafc'; g.fillRect(9, ey - 2, 46, 14); g.fillStyle = 'rgba(239,68,68,.9)'; g.fillRect(12, ey, 14, 10); g.fillStyle = 'rgba(34,211,238,.9)'; g.fillRect(38, ey, 14, 10); break;
      case 'goggles': g.fillStyle = k1; g.fillRect(0, ey + 1, 64, 7); g.fillStyle = '#334155'; g.fillRect(8, ey - 3, 48, 16); { const gr = g.createLinearGradient(0, ey - 2, 0, ey + 12); gr.addColorStop(0, '#fde047'); gr.addColorStop(.5, '#f97316'); gr.addColorStop(1, '#be185d'); g.fillStyle = gr; g.fillRect(10, ey - 1, 44, 12); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(13, ey, 14, 2); break;
      case 'monocle': ring(R, 8, '#d4a017', 2.5); g.strokeStyle = '#d4a017'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(R[0] + 6, R[1] + 6); g.quadraticCurveTo(58, 52, 63, 58); g.stroke(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(41, ey + 1, 4, 2); break;
      case 'patch': g.strokeStyle = '#111827'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, ey - 8); g.lineTo(64, ey + 12); g.stroke(); g.fillStyle = '#111827'; g.beginPath(); g.ellipse(L[0], L[1], 8, 7, 0, 0, 7); g.fill(); break;
      case 'laser': g.fillStyle = '#ef4444'; g.fillRect(13, ey, 11, 10); g.fillRect(40, ey, 11, 10); g.fillStyle = '#fff1f2'; g.fillRect(16, ey + 3, 5, 4); g.fillRect(43, ey + 3, 5, 4); break;
      case 'mask': g.fillStyle = '#111827'; g.beginPath(); g.moveTo(4, ey - 4); g.lineTo(60, ey - 4); g.lineTo(62, ey + 8); g.lineTo(36, ey + 13); g.lineTo(32, ey + 9); g.lineTo(28, ey + 13); g.lineTo(2, ey + 8); g.fill(); g.fillStyle = '#fff'; g.fillRect(14, ey + 1, 9, 7); g.fillRect(41, ey + 1, 9, 7); g.fillStyle = '#1b1b1f'; g.fillRect(17, ey + 2, 5, 6); g.fillRect(44, ey + 2, 5, 6); break;
      case 'cyber': g.fillStyle = '#0f172a'; g.fillRect(2, ey - 3, 60, 15); g.fillStyle = '#22d3ee'; g.fillRect(4, ey + 3, 56, 2); g.fillStyle = 'rgba(34,211,238,.35)'; g.fillRect(4, ey - 1, 56, 10); break;
      case 'googly': g.fillStyle = '#fff'; g.strokeStyle = '#111827'; g.lineWidth = 1.5; for (const c of [L, R]) { g.beginPath(); g.arc(c[0], c[1], 9, 0, 7); g.fill(); g.stroke(); } break;
    }
  }
  function headSideTex(l, back) {
    const skin = SKIN[l.sk] || SKIN[2], hood = hoodOf(l), hc = hood || HC[l.hc] || HC.black, hs = hood ? 'long' : l.hs;
    return tex(32, 32, (g, w, h) => {
      g.fillStyle = skin; g.fillRect(0, 0, w, h);
      const cover = { bald: 0, mohawk: 0, punk: 0, buzz: back ? .55 : .35, long: 1, dreads: 1, mullet: back ? 1 : .5, braids: back ? .95 : .55, pigtails: back ? .9 : .55, afro: back ? .8 : .6, slick: back ? .6 : .32, bowl: back ? .75 : .7 }[hs] ?? (back ? .62 : .42);
      if (cover) { g.fillStyle = hc; g.globalAlpha = hs === 'buzz' ? .8 : 1; g.fillRect(0, 0, w, cover * h); if (!back && cover < 1) g.fillRect(back ? 0 : w * .55, 0, w * .45, cover * h + 4); g.globalAlpha = 1; }
      if (!back && !hood) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(w * .38, h * .45, w * .2, h * .22); }
      if (l.hd === 'headband') { g.fillStyle = KIT[l.k1] === '#ffffff' ? KIT[l.k2] : KIT[l.k1] || '#e63946'; g.fillRect(0, h * .2, w, h * .1); }
      if ((l.ey === 'shades' || l.ey === 'nerd' || l.ey === 'round' || l.ey === 'gl3d' || l.ey === 'pixel') && !back) { g.fillStyle = '#0b0f17'; g.fillRect(w * .55, h * .4, w * .45, 2); }
      if ((l.ey === 'goggles' || l.ey === 'cyber' || l.ey === 'mask' || l.ey === 'patch')) { g.fillStyle = l.ey === 'goggles' ? KC(l, 0) : l.ey === 'cyber' ? '#0f172a' : '#111827'; g.fillRect(0, h * .42, w, l.ey === 'patch' ? 2 : h * .14); }
    });
  }

  // ---------- Costumes (Dec 20): full outfits that replace the kit. Original, funny, blocky. ----------
  // t: painter for the body (g, w, h, side 'f'|'b'|'s', l); sl: sleeve; fo: forearm (null = skin); ha: hand; sh: shorts; kn: knee;
  // so: sock; bo: boot; hood: colour of a hood around the face (hides the hair); noHat: hats don't go with it; xb: extra boxes; face: paint on the face.
  const fillAll = c => (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const dotsP = (g, w, h, cols, r, step) => { let n = 0; for (let y = step / 2; y < h; y += step) for (let x = (n % 2) * step / 2; x < w + step; x += step) { g.fillStyle = cols[(n++) % cols.length]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
  const zip = (g, w, h, col) => { g.fillStyle = col; g.fillRect(w / 2 - 1, 0, 2, h); };
  const COSTUME = {
    santa: { t: (g, w, h, s) => { fillAll('#d62828')(g, w, h); g.fillStyle = '#f8fafc'; g.fillRect(0, h - 10, w, 10); if (s === 'f') { g.fillRect(w / 2 - 4, 0, 8, h); } g.fillStyle = '#111827'; g.fillRect(0, h * .58, w, 8); g.fillStyle = '#facc15'; if (s === 'f') { g.fillRect(w / 2 - 7, h * .58 - 1, 14, 10); g.fillStyle = '#111827'; g.fillRect(w / 2 - 3, h * .58 + 2, 6, 4); } },
      sl: '#d62828', fo: '#d62828', ha: '#f8fafc', sh: '#d62828', kn: '#d62828', so: '#111827', bo: '#111827', noHat: true,
      xb: (A, l, H) => { A('head', [0, 7.8, 0], [7.9, 1.4, 7.9], '#f8fafc'); A('head', [0, 9.1, -.3], [6.6, 1.6, 6.6], '#d62828'); A('head', [0, 10.4, -1.3], [4.8, 1.4, 4.6], '#d62828'); A('head', [0, 11.3, -2.6], [3, 1.2, 3], '#d62828'); A('pom', [0, 0, 0], [1.9, 1.9, 1.9], '#f8fafc');
        A('head', [0, 1.4, 3.75], [6.4, 3, .6], '#f8fafc'); A('head', [0, .2, 3.6], [4.6, 1.6, .6], '#f8fafc'); A('head', [-1.6, 2.6, 3.95], [2.4, .9, .4], '#f1f5f9'); A('head', [1.6, 2.6, 3.95], [2.4, .9, .4], '#f1f5f9');
        A('torso', [0, 7.4, 0], [5, 1, 4.4], '#f8fafc'); },
      nodes: [['pom', 'head', [0, 11.4, -4.2], ck => ({ x: Math.sin(ck * 3) * .25, z: Math.sin(ck * 2.2) * .2 })]] },
    bunny: { t: (g, w, h, s) => { fillAll('#f9a8d4')(g, w, h); if (s === 'f') { g.fillStyle = '#fff1f7'; g.beginPath(); g.ellipse(w / 2, h * .6, w * .3, h * .38, 0, 0, 7); g.fill(); } },
      sl: '#f9a8d4', fo: '#f9a8d4', ha: '#fff1f7', sh: '#f9a8d4', kn: '#f9a8d4', so: '#f9a8d4', bo: '#fff1f7', hood: '#f9a8d4', noHat: true,
      xb: (A) => { hoodBoxes(A, '#f9a8d4'); for (const sd of [-1, 1]) { const n = sd < 0 ? 'earR' : 'earL'; A(n, [0, 2.6, 0], [1.5, 5.4, .9], '#f9a8d4'); A(n, [0, 2.6, .5], [.8, 4.2, .2], '#fff1f7'); } A('tail', [0, 0, 0], [2.2, 2.2, 2], '#fff1f7'); },
      nodes: [['earL', 'head', [1.9, 7.9, 0], ck => ({ z: -.15 - Math.max(0, Math.sin(ck * 2.4)) * .35 })], ['earR', 'head', [-1.9, 7.9, 0], ck => ({ z: .15 + Math.max(0, Math.sin(ck * 2.4 + 1)) * .35 })], ['tail', 'hips', [0, -.6, -2.6], ck => ({ y: Math.sin(ck * 5) * .3 })]] },
    dino: { t: (g, w, h, s) => { fillAll('#4ade80')(g, w, h); g.fillStyle = '#22c55e'; for (let i = 0; i < 6; i++) g.fillRect((i * 23) % w, (i * 17) % h, 8, 6); if (s === 'f') { g.fillStyle = '#fef08a'; g.fillRect(w * .25, h * .15, w * .5, h * .85); g.fillStyle = 'rgba(0,0,0,.1)'; for (let y = h * .3; y < h; y += 9) g.fillRect(w * .25, y, w * .5, 2); } },
      sl: '#4ade80', fo: '#4ade80', ha: '#4ade80', sh: '#4ade80', kn: '#4ade80', so: '#4ade80', bo: '#16a34a', hood: '#4ade80', noHat: true,
      xb: (A) => { hoodBoxes(A, '#4ade80'); for (let i = 0; i < 7; i++) A('head', [-3.3 + i * 1.1, 7.6, 4.05], [.55, .7, .3], '#fff'); for (let i = 0; i < 4; i++) A('head', [0, 8.6 - i * .2, 2 - i * 2], [.5, 1.4, 1.2], '#f97316'); [5.5, 3.5, 1.5].forEach((y, i) => A('torso', [0, y, -2.45], [.5, 1.2, 1.1], '#f97316'));
        A('tail', [0, 0, -1.6], [3, 2.6, 3.4], '#4ade80'); A('tail2', [0, 0, -1.5], [2, 1.8, 3], '#4ade80'); A('tail2', [0, .9, -1.2], [.5, .8, .8], '#f97316'); A('tail2', [0, -.3, -3.6], [1.2, 1.1, 1.6], '#4ade80'); },
      nodes: [['tail', 'hips', [0, -.8, -1.8], ck => ({ y: Math.sin(ck * 2.2) * .35, x: .25 })], ['tail2', 'tail', [0, -.2, -3.2], ck => ({ y: Math.sin(ck * 2.2 - .8) * .45, x: .2 })]] },
    shark: { t: (g, w, h, s) => { fillAll('#64748b')(g, w, h); if (s === 'f') { g.fillStyle = '#f1f5f9'; g.beginPath(); g.ellipse(w / 2, h * .7, w * .32, h * .45, 0, 0, 7); g.fill(); } else if (s === 's') { g.fillStyle = '#475569'; g.fillRect(w * .3, h * .3, 4, 14); g.fillRect(w * .45, h * .3, 4, 14); g.fillRect(w * .6, h * .3, 4, 14); } },
      sl: '#64748b', fo: '#64748b', ha: '#64748b', sh: '#64748b', kn: '#64748b', so: '#64748b', bo: '#334155', hood: '#64748b', noHat: true,
      xb: (A) => { hoodBoxes(A, '#64748b'); for (let i = 0; i < 8; i++) { A('head', [-3.4 + i * .97, 7.45, 4.05], [.6, .8, .3], '#fff'); } for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) A('head', [sd * 3.75, 6.6 - i * 1.6, 4.05], [.5, .7, .3], '#fff');
        A('fin', [0, 1.4, 0], [.7, 2.8, 2.6], '#475569'); A('fin', [0, 3, -.6], [.5, 1, 1.4], '#475569'); A('tail', [0, 0, -1.4], [1, 3.4, 2.4], '#475569'); },
      nodes: [['fin', 'head', [0, 8, -.6], ck => ({ z: Math.sin(ck * 1.8) * .08 })], ['tail', 'hips', [0, -.4, -2.2], ck => ({ y: Math.sin(ck * 4) * .45 })]] },
    banana: { t: (g, w, h, s) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#facc15'); gr.addColorStop(.5, '#fde047'); gr.addColorStop(1, '#eab308'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,80,0,.18)'; g.fillRect(w * .18, 0, 2, h); g.fillRect(w * .8, 0, 2, h); g.fillStyle = '#854d0e'; g.fillRect(w * .4, h * .3, 3, 3); g.fillRect(w * .62, h * .62, 4, 3); },
      sl: '#facc15', fo: null, sh: '#facc15', so: '#f8fafc', hood: '#facc15', noHat: true,
      xb: (A) => { hoodBoxes(A, '#facc15', 1.4); A('head', [0, 9.8, -.4], [3.4, 1.4, 3.4], '#facc15'); A('head', [0, 11, -.8], [1.6, 1.4, 1.6], '#eab308'); A('head', [0, 12.2, -1.1], [1, 1.2, 1], '#713f12'); A('torso', [0, 3.6, 0], [8.6, 7.6, 4.9], '#facc15'); A('hips', [0, -1.4, 0], [7.8, 2.4, 4.4], '#eab308'); } },
    hotdog: { t: (g, w, h, s) => { fillAll('#e0a458')(g, w, h); if (s === 'f') { g.fillStyle = '#b45309'; g.fillRect(w * .22, 0, w * .56, h); g.strokeStyle = '#facc15'; g.lineWidth = 4; g.beginPath(); for (let y = 0; y <= h; y += 8) g.lineTo(w * (y % 16 ? .38 : .62), y); g.stroke(); } },
      sl: '#e0a458', fo: null, sh: '#e0a458', so: '#f8fafc', hood: '#e0a458', noHat: true,
      xb: (A) => { hoodBoxes(A, '#e0a458', 1.2); A('head', [0, 9.3, 0], [2.2, .9, 8.2], '#b45309'); for (let i = 0; i < 5; i++) A('head', [i % 2 ? .5 : -.5, 9.85, -3.2 + i * 1.6], [1.4, .25, .9], '#facc15'); } },
    astro: { t: (g, w, h, s) => { fillAll('#f1f5f9')(g, w, h); g.fillStyle = '#cbd5e1'; g.fillRect(0, h * .45, w, 3); if (s === 'f') { g.fillStyle = '#334155'; g.fillRect(w * .28, h * .22, w * .44, h * .3); [['#ef4444', .36], ['#22c55e', .5], ['#3b82f6', .64]].forEach(([c, x]) => { g.fillStyle = c; g.fillRect(w * x - 3, h * .3, 6, 6); }); g.fillStyle = '#f97316'; g.fillRect(4, 6, 10, 6); } },
      sl: '#f1f5f9', fo: '#f1f5f9', ha: '#cbd5e1', sh: '#f1f5f9', kn: '#e2e8f0', so: '#f1f5f9', bo: '#94a3b8',
      xb: (A) => { A('torso', [0, 3.8, -3.1], [5.6, 5.6, 2.2], '#e2e8f0'); A('torso', [0, 3.8, -4.25], [4, 4, .2], '#94a3b8'); A('torso', [0, 7.3, 0], [5.4, 1, 5], '#cbd5e1'); for (const sd of [-1, 1]) A(sd < 0 ? 'armR' : 'armL', [0, .2, 0], [3, 1, 3], '#f97316'); } },
    hero: { t: (g, w, h, s, l) => { fillAll(KC(l, 0) === '#e63946' ? '#1d4ed8' : KC(l, 0))(g, w, h); g.fillStyle = '#facc15'; g.fillRect(0, h * .8, w, 5); if (s === 'f') { g.fillStyle = '#facc15'; g.beginPath(); g.moveTo(w * .5, h * .14); g.lineTo(w * .76, h * .3); g.lineTo(w * .5, h * .62); g.lineTo(w * .24, h * .3); g.fill(); g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(w * .56, h * .2); g.lineTo(w * .4, h * .4); g.lineTo(w * .52, h * .4); g.lineTo(w * .44, h * .56); g.lineTo(w * .62, h * .34); g.lineTo(w * .5, h * .34); g.fill(); } },
      sl: l => KC(l, 0) === '#e63946' ? '#1d4ed8' : KC(l, 0), fo: l => KC(l, 0) === '#e63946' ? '#1d4ed8' : KC(l, 0), ha: '#e63946', sh: '#e63946', kn: l => KC(l, 0) === '#e63946' ? '#1d4ed8' : KC(l, 0), so: '#e63946', bo: '#e63946',
      xb: (A) => { A('cape', [0, -4.4, -.2], [7.4, 9.6, .4], '#e63946'); A('cape', [0, .2, .2], [7.8, .8, .8], '#b91c1c'); },
      nodes: [['cape', 'torso', [0, 6.8, -2.35], ck => ({ x: -.18 - Math.abs(Math.sin(ck * 2.6)) * .22 })]] },
    ninja: { t: (g, w, h, s) => { fillAll('#111827')(g, w, h); g.fillStyle = '#e63946'; g.fillRect(0, h * .6, w, 6); if (s === 'f') { g.fillStyle = '#1f2937'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .5, h * .5); g.lineTo(w, 0); g.lineTo(w * .85, 0); g.lineTo(w * .5, h * .35); g.lineTo(w * .15, 0); g.fill(); } },
      sl: '#111827', fo: '#111827', ha: '#1f2937', sh: '#111827', kn: '#111827', so: '#111827', bo: '#111827', hood: '#111827', noHat: true,
      face: (g, l, w) => { g.fillStyle = '#111827'; g.fillRect(0, 42, w, 22); g.fillStyle = '#e63946'; g.fillRect(0, 12, w, 5); },
      xb: (A) => { hoodBoxes(A, '#111827'); A('band', [0, 0, -1], [.6, .7, 2.4], '#e63946'); A('band', [.9, -.8, -1.8], [.6, .7, 2.2], '#e63946'); },
      nodes: [['band', 'head', [0, 6.1, -3.9], ck => ({ x: .3 + Math.sin(ck * 6) * .25, y: Math.sin(ck * 4) * .2 })]] },
    tux: { t: (g, w, h, s) => { fillAll('#111827')(g, w, h); if (s === 'f') { g.fillStyle = '#f8fafc'; g.beginPath(); g.moveTo(w * .28, 0); g.lineTo(w * .5, h * .7); g.lineTo(w * .72, 0); g.fill(); g.fillStyle = '#111827'; for (let y = h * .3; y < h * .65; y += 9) g.fillRect(w / 2 - 1.5, y, 3, 3); g.fillStyle = '#1f2937'; g.beginPath(); g.moveTo(w * .2, 0); g.lineTo(w * .42, h * .55); g.lineTo(w * .3, 0); g.moveTo(w * .8, 0); g.lineTo(w * .58, h * .55); g.lineTo(w * .7, 0); g.fill(); g.fillStyle = '#f8fafc'; g.fillRect(w * .12, h * .3, 7, 3); } },
      sl: '#111827', fo: '#111827', ha: '#f8fafc', sh: '#111827', kn: '#111827', so: '#111827', bo: '#0b0f17',
      xb: (A) => { A('torso', [-.9, 6.6, 2.2], [1.6, 1.2, .4], '#111827'); A('torso', [.9, 6.6, 2.2], [1.6, 1.2, .4], '#111827'); A('torso', [0, 6.6, 2.3], [.6, .7, .4], '#0b0f17'); } },
    gown: { t: (g, w, h, s) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c084fc'); gr.addColorStop(1, '#7e22ce'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; [[.2, .3], [.7, .5], [.4, .8], [.85, .15]].forEach(([x, y]) => g.fillRect(x * w, y * h, 2, 2)); if (s === 'f') { g.fillStyle = '#fbcfe8'; g.fillRect(0, h * .55, w, 4); } },
      sl: '#c084fc', fo: null, sh: '#9333ea', bo: '#f5c542', skirt: '#9333ea',
      xb: (A) => { A('hips', [0, -2.4, 0], [8.6, 3.6, 5.6], '#a855f7'); A('hips', [0, -5.2, 0], [10, 2.6, 7], '#9333ea'); A('hips', [0, -7.2, 0], [11.4, 1.8, 8.4], '#7e22ce'); A('hips', [0, -6.4, 4.25], [8, .5, .2], '#fbcfe8'); } },
    tutu: { t: (g, w, h) => { fillAll('#f9a8d4')(g, w, h); g.fillStyle = '#fbcfe8'; g.fillRect(0, h * .3, w, 3); },
      sl: '#f9a8d4', fo: null, sh: '#f9a8d4', kn: '#fce7f3', so: '#fce7f3', bo: '#f472b6',
      xb: (A) => { A('hips', [0, -.9, 0], [12, 1.3, 9], '#fbcfe8'); A('hips', [0, -1.9, 0], [10.6, 1, 8], '#f9a8d4'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; A('hips', [Math.cos(a) * 5.4, -.6, Math.sin(a) * 4], [1.4, .6, 1.4], '#fce7f3'); } } },
    disco: { t: (g, w, h, s) => { fillAll('#f8fafc')(g, w, h); dotsP(g, w, h, ['#facc15', '#f472b6', '#22d3ee', '#e2e8f0'], 2.2, 8); if (s === 'f') { g.fillStyle = '#f8fafc'; g.beginPath(); g.moveTo(w * .3, 0); g.lineTo(w * .5, h * .55); g.lineTo(w * .7, 0); g.fill(); g.fillStyle = SKIN[2]; g.beginPath(); g.moveTo(w * .38, 0); g.lineTo(w * .5, h * .4); g.lineTo(w * .62, 0); g.fill(); } g.fillStyle = '#facc15'; g.fillRect(0, h * .78, w, 5); },
      sl: '#f8fafc', fo: '#f8fafc', sh: '#f8fafc', kn: '#f8fafc', so: '#f8fafc', bo: '#facc15', flare: '#f8fafc', sparkle: '#fde68a' },
    mummy: { t: (g, w, h) => { fillAll('#e7dcc0')(g, w, h); g.strokeStyle = '#b8a77e'; g.lineWidth = 1.5; for (let y = 2; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 5); g.stroke(); } g.fillStyle = '#f5efdc'; g.fillRect(w * .6, h * .2, 9, 3); },
      sl: '#e7dcc0', fo: '#e7dcc0', ha: '#e7dcc0', sh: '#e7dcc0', kn: '#e7dcc0', so: '#e7dcc0', bo: '#b8a77e', hood: '#e7dcc0', noHat: true,
      face: (g, l, w) => { g.fillStyle = '#e7dcc0'; g.fillRect(0, 40, w, 6); g.fillRect(0, 56, w, 8); g.fillStyle = '#b8a77e'; g.fillRect(0, 45, w, 1); g.fillRect(0, 56, w, 1); g.save(); g.translate(32, 22); g.rotate(-.35); g.fillStyle = '#e7dcc0'; g.fillRect(-36, -2, 72, 5); g.restore(); },
      xb: (A) => { hoodBoxes(A, '#e7dcc0', .4); A('wrap', [0, -1.5, 0], [.9, 3.2, .4], '#e7dcc0'); },
      nodes: [['wrap', 'foreL', [1.2, -2.6, .4], ck => ({ z: .3 + Math.sin(ck * 3) * .3 })]] },
    robotsuit: { t: (g, w, h, s) => { fillAll('#94a3b8')(g, w, h); g.strokeStyle = '#64748b'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#475569'; [[6, 6], [w - 9, 6], [6, h - 9], [w - 9, h - 9]].forEach(([x, y]) => g.fillRect(x, y, 3, 3)); if (s === 'f') { g.fillStyle = '#1e293b'; g.fillRect(w * .25, h * .25, w * .5, h * .4); g.fillStyle = '#22d3ee'; g.fillRect(w * .3, h * .32, w * .4, 3); g.fillStyle = '#ef4444'; g.fillRect(w * .32, h * .45, 5, 5); g.fillStyle = '#facc15'; g.fillRect(w * .5, h * .45, 5, 5); } },
      sl: '#94a3b8', fo: '#cbd5e1', ha: '#64748b', sh: '#64748b', kn: '#cbd5e1', so: '#94a3b8', bo: '#475569',
      xb: (A) => { A('head', [3.85, 3.6, 0], [.6, 1.8, 1.8], '#64748b'); A('head', [-3.85, 3.6, 0], [.6, 1.8, 1.8], '#64748b'); A('ant', [0, .9, 0], [.35, 1.8, .35], '#475569'); A('ant', [0, 2, 0], [.9, .9, .9], '#ef4444'); },
      nodes: [['ant', 'head', [0, 7.3, 0], ck => ({ z: Math.sin(ck * 5) * .2 })]], blink: 'ant' },
    pyjama: { t: (g, w, h, s) => { fillAll('#93c5fd')(g, w, h); g.fillStyle = '#e0f2fe'; for (let x = 4; x < w; x += 12) g.fillRect(x, 0, 4, h); if (s === 'f') { g.fillStyle = '#f8fafc'; for (let y = h * .2; y < h; y += 12) { g.beginPath(); g.arc(w / 2, y, 2.4, 0, 7); g.fill(); } } },
      sl: '#93c5fd', fo: '#93c5fd', sh: '#93c5fd', kn: '#93c5fd', so: '#93c5fd', bo: '#f9a8d4', noHat: true, sleepy: true,
      xb: (A) => { A('head', [0, 7.8, -.2], [7.6, 1.2, 7.6], '#60a5fa'); A('head', [0, 9, -1.2], [5, 1.4, 5], '#60a5fa'); A('nc', [0, -.2, -1], [3, 1.4, 2.6], '#60a5fa'); A('nc', [0, -.9, -2.4], [1.8, 1.4, 1.8], '#60a5fa'); A('nc', [0, -1.8, -3.3], [1.6, 1.6, 1.6], '#f8fafc'); },
      nodes: [['nc', 'head', [0, 9.6, -2.6], ck => ({ x: .2 + Math.sin(ck * 2) * .2 })]] },
    hawaii: { t: (g, w, h, s) => { fillAll('#0ea5e9')(g, w, h); const fl = (x, y, c) => { g.fillStyle = c; for (let i = 0; i < 5; i++) { const a = i / 5 * 7; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.2, 0, 7); g.fill(); } g.fillStyle = '#facc15'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); };
        [[12, 14, '#f472b6'], [44, 10, '#fef08a'], [28, 36, '#f472b6'], [52, 46, '#fb923c'], [10, 54, '#fef08a']].forEach(([x, y, c]) => fl(x * w / 64, y * h / 64, c)); g.fillStyle = '#16a34a'; g.fillRect(36 * w / 64, 26 * h / 64, 8, 3); if (s === 'f') { g.fillStyle = SKIN[2]; g.beginPath(); g.moveTo(w * .4, 0); g.lineTo(w * .5, h * .25); g.lineTo(w * .6, 0); g.fill(); } },
      sl: '#0ea5e9', fo: null, sh: '#e7dcc0', so: '#f8fafc', bo: '#92400e' },
    clownsuit: { t: (g, w, h) => { fillAll('#fef3c7')(g, w, h); dotsP(g, w, h, ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'], 4, 16); },
      sl: '#fef3c7', fo: '#fef3c7', ha: '#f8fafc', sh: '#3b82f6', kn: '#fef3c7', so: '#22c55e', bo: '#ef4444', bigBoot: 1.4,
      face: (g) => { g.fillStyle = '#fff'; g.fillRect(20, 46, 24, 10); g.fillStyle = '#ef4444'; g.fillRect(22, 49, 20, 3); },
      xb: (A) => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; A('torso', [Math.cos(a) * 3.2, 7.3, Math.sin(a) * 2.6], [2, 1, 2], i % 2 ? '#f8fafc' : '#fca5a5'); } A('head', [0, 3, 3.95], [1.8, 1.8, 1.2], '#ef4444'); } },
    sheet: { t: fillAll('#f8fafc'), sl: '#f8fafc', fo: '#f8fafc', ha: '#f8fafc', sh: '#f8fafc', hood: '#f8fafc', noHat: true, ghost: true,
      face: (g, l, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827'; g.beginPath(); g.ellipse(19, 32, 5, 7, 0, 0, 7); g.ellipse(45, 32, 5, 7, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 50, 4, 4.5, 0, 0, 7); g.fill(); },
      xb: (A) => { hoodBoxes(A, '#f8fafc', .3); A('head', [0, 7.9, 0], [7.8, 1, 7.8], '#f8fafc'); A('torso', [0, 1.6, 0], [8.8, 11, 5.2], '#f8fafc'); A('hem', [0, -.4, 0], [9.6, 1.6, 6], '#f1f5f9'); },
      nodes: [['hem', 'torso', [0, -4, 0], ck => ({ z: Math.sin(ck * 2.4) * .08, x: Math.sin(ck * 1.7) * .08 })]] },
    kingrobe: { t: (g, w, h, s) => { fillAll('#b91c1c')(g, w, h); g.fillStyle = '#f5c542'; if (s === 'f') { for (let y = h * .2; y < h; y += 14) g.fillRect(w / 2 - 3, y, 6, 6); } g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, 10); g.fillStyle = '#111827'; for (let x = 4; x < w; x += 10) g.fillRect(x, 3, 2, 4); },
      sl: '#b91c1c', fo: '#b91c1c', sh: '#7f1d1d', kn: '#7f1d1d', so: '#f8fafc', bo: '#f5c542',
      xb: (A) => { A('cape', [0, -5.6, -.2], [8.6, 12, .5], '#991b1b'); A('cape', [0, -11.4, -.2], [8.8, 1, .7], '#f8fafc'); A('torso', [0, 7.2, -.2], [8.4, 1.2, 4.8], '#f8fafc'); for (let i = 0; i < 4; i++) A('torso', [-3 + i * 2, 7.25, 2.45], [.4, .5, .1], '#111827'); },
      nodes: [['cape', 'torso', [0, 6.8, -2.4], ck => ({ x: -.1 - Math.abs(Math.sin(ck * 1.6)) * .12 })]] },
    pirate: { t: (g, w, h, s) => { fillAll('#1e3a8a')(g, w, h); g.fillStyle = '#f5c542'; g.fillRect(0, h - 5, w, 3); if (s === 'f') { g.fillStyle = '#f8fafc'; g.beginPath(); g.moveTo(w * .3, 0); g.lineTo(w * .5, h * .5); g.lineTo(w * .7, 0); g.fill(); g.fillStyle = '#f5c542'; for (let y = h * .25; y < h; y += 12) { g.fillRect(w * .22, y, 4, 4); g.fillRect(w * .74, y, 4, 4); } g.fillStyle = '#7c2d12'; g.fillRect(0, h * .62, w, 7); } },
      sl: '#1e3a8a', fo: '#1e3a8a', ha: null, sh: '#e7dcc0', kn: '#e7dcc0', so: '#111827', bo: '#111827', noHat: true,
      xb: (A) => { A('head', [0, 8.2, 0], [9.6, 1, 8.4], '#111827'); A('head', [0, 9.4, -.3], [6.6, 2, 5.8], '#111827'); A('head', [0, 8.25, 4.25], [9, .4, .2], '#f5c542'); A('head', [0, 9.5, 2.7], [1.3, 1.1, .3], '#f8fafc'); A('head', [-.25, 9.5, 2.8], [.3, .3, .2], '#111827'); A('head', [.25, 9.5, 2.8], [.3, .3, .2], '#111827');
        A('hips', [0, -2.8, -1.5], [7.6, 3.4, .5], '#1e3a8a'); } },
    knight: { t: (g, w, h, s) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#e2e8f0'); gr.addColorStop(1, '#64748b'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 14; y < h; y += 16) g.fillRect(0, y, w, 2); if (s !== 's') { g.fillStyle = '#1d4ed8'; g.fillRect(w * .3, 0, w * .4, h); g.fillStyle = '#facc15'; g.fillRect(w * .46, h * .2, w * .08, h * .45); g.fillRect(w * .36, h * .32, w * .28, h * .08); } },
      sl: '#cbd5e1', fo: '#94a3b8', ha: '#64748b', sh: '#94a3b8', kn: '#cbd5e1', so: '#94a3b8', bo: '#475569',
      xb: (A) => { for (const sd of [-1, 1]) A(sd < 0 ? 'armR' : 'armL', [0, .1, 0], [3.4, 1.4, 3.4], '#94a3b8'); A('torso', [0, 7.2, 0], [5.6, 1, 4.6], '#94a3b8'); } },
    // Dec 21: parade uniform. Our own design; the face and hair stay the player's (never based on a real person).
    general: { t: (g, w, h, s) => { fillAll('#6a6248')(g, w, h); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, h * .9, w, h * .1);
        if (s === 'f') {
          g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(w / 2 + 3, 0, 1.5, h); // the jacket's front edge
          g.fillStyle = '#b3202c'; g.beginPath(); g.moveTo(w * .3, 0); g.lineTo(w * .47, 0); g.lineTo(w * .4, h * .2); g.lineTo(w * .24, h * .1); g.moveTo(w * .7, 0); g.lineTo(w * .53, 0); g.lineTo(w * .6, h * .2); g.lineTo(w * .76, h * .1); g.fill();
          g.fillStyle = '#f5c542'; for (const x of [.32, .38]) { g.fillRect(w * x, h * .07, 2.5, 2.5); g.fillRect(w * (1 - x) - 2.5, h * .07, 2.5, 2.5); }
          for (const x of [.08, .64]) { g.fillStyle = '#5b543d'; g.fillRect(w * x, h * .47, w * .28, h * .26); g.fillStyle = '#4d4733'; g.fillRect(w * x, h * .47, w * .28, h * .07); g.fillStyle = '#f5c542'; g.fillRect(w * (x + .14) - 1.5, h * .52, 3, 3); }
          g.fillStyle = '#f5c542'; for (let y = h * .27; y < h * .75; y += h * .15) { g.beginPath(); g.arc(w / 2, y, 2.4, 0, 7); g.fill(); }
        }
        if (s !== 's') { g.strokeStyle = '#5a3218'; g.lineWidth = 6; g.beginPath(); g.moveTo(s === 'f' ? w * .12 : w * .88, 0); g.lineTo(s === 'f' ? w * .9 : w * .1, h * .84); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.stroke(); }
        g.fillStyle = '#5a3218'; g.fillRect(0, h * .8, w, h * .14); if (s === 'f') { g.fillStyle = '#f5c542'; g.fillRect(w / 2 - 6, h * .79, 12, h * .16); g.fillStyle = '#5a3218'; g.fillRect(w / 2 - 3, h * .83, 6, h * .08); } },
      sl: '#6a6248', fo: '#6a6248', ha: '#f8fafc', sh: '#5b543d', kn: '#5b543d', so: '#14161c', bo: '#14161c',
      shine: [['medals', -.9, -1.6, .3], ['medals', .9, -1.6, .3], ['armL', .6, .9, 1.4]],
      xb: (A) => {
        for (const sd of [-1, 1]) { const a = sd < 0 ? 'armR' : 'armL', f = sd < 0 ? 'fringeR' : 'fringeL';
          A(a, [0, .35, 0], [3.3, .6, 3.4], '#f5c542'); A(a, [0, .7, 0], [2.3, .2, 2.4], '#b3202c');
          for (let i = 0; i < 4; i++) A(f, [0, -.6, -1.2 + i * .8], [.35, 1.3, .5], i % 2 ? '#f5c542' : '#d9a21f');
          A(sd < 0 ? 'foreR' : 'foreL', [0, -2.9, 0], [2.4, .6, 2.5], '#b3202c');
          const L = sd < 0 ? 'legR' : 'legL'; A(L, [sd * 1.72, -1.4, 0], [.15, 2.5, .8], '#b3202c'); A(L, [sd * 1.4, -3.4, 0], [.15, 1.6, .8], '#b3202c'); }
        A('hips', [0, -.5, 0], [8, 2, 4.4], '#6a6248');
        for (let i = 0; i < 4; i++) { const x = -1.2 + i * .8; A('medals', [x, -.5, 0], [.62, 1.1, .15], ['#b3202c', '#1d4ed8', '#b3202c', '#15803d'][i], 1.6); A('medals', [x, -1.45, .05], [.68, .7, .25], i % 2 ? '#e8edf5' : '#f5c542', 1.6); }
        A('torso', [0, 7.05, 0], [7.7, .15, 4.2], '#6a6248'); A('torso', [0, 7.4, 0], [3.4, .8, 3.2], '#b3202c');
      },
      nodes: [['medals', 'torso', [1.9, 5.6, 2.15], ck => ({ z: Math.sin(ck * 2.6) * .07, x: -.05 - Math.abs(Math.sin(ck * 1.9)) * .1 })],
        ['fringeL', 'armL', [1.75, .4, 0], ck => ({ z: Math.sin(ck * 3) * .16 + .08 })], ['fringeR', 'armR', [-1.75, .4, 0], ck => ({ z: -Math.sin(ck * 3 + .6) * .16 - .08 })]],
      // Blue, white and red flag waving behind the avatar
      back: (g, v, ck) => { const sc = v.sc, N = 24, w = 16.4 * sc, cw = w / N, x0 = v.cx - w / 2, top = v.cy - 26.6 * sc, h = 23.6 * sc;
        for (let i = 0; i < N; i++) { const p = ck * 2.6 - i * .42, dy = Math.sin(p) * sc * .55, k = .84 + .16 * Math.cos(p); g.fillStyle = shadeOf(i < N / 3 ? '#1f3a93' : i < N * 2 / 3 ? '#f1f5f9' : '#cf2a35', k); g.fillRect(x0 + i * cw, top + dy, cw + .7, h); } } },
    overalls: { t: (g, w, h, s) => { fillAll('#f8fafc')(g, w, h); g.fillStyle = '#ef4444'; for (let y = 3; y < h * .4; y += 7) g.fillRect(0, y, w, 3); g.fillStyle = '#2563eb'; g.fillRect(0, h * .55, w, h * .45); if (s !== 's') { g.fillRect(w * .22, h * .3, w * .56, h * .3); g.fillRect(w * .18, 0, 6, h * .4); g.fillRect(w * .78, 0, 6, h * .4); g.fillStyle = '#facc15'; g.fillRect(w * .26, h * .33, 5, 5); g.fillRect(w * .66, h * .33, 5, 5); } },
      sl: '#f8fafc', fo: null, sh: '#2563eb', kn: '#2563eb', so: '#2563eb', bo: '#78350f' },
    tracksuit: { t: (g, w, h, s, l) => { fillAll(KC(l, 0))(g, w, h); const c2 = KC(l, 1) === KC(l, 0) ? '#ffffff' : KC(l, 1); if (s === 'f') { zip(g, w, h, c2); g.fillStyle = c2; g.fillRect(w * .1, 0, w * .1, h * .25); g.fillRect(w * .8, 0, w * .1, h * .25); } else if (s === 's') { g.fillStyle = c2; g.fillRect(w * .35, 0, w * .1, h); g.fillRect(w * .55, 0, w * .1, h); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 5, w, 5); },
      sl: l => KC(l, 0), fo: l => KC(l, 0), sh: l => KC(l, 0), kn: l => KC(l, 0), so: l => KC(l, 0), stripe: true },
    racer: { t: (g, w, h, s, l) => { fillAll('#f8fafc')(g, w, h); const c = KC(l, 0) === '#ffffff' ? '#e63946' : KC(l, 0); g.fillStyle = c; if (s === 'f') { g.fillRect(w * .1, 0, w * .16, h); g.fillRect(w * .74, 0, w * .16, h); zip(g, w, h, '#94a3b8'); g.fillStyle = '#111827'; g.font = '800 14px Arial'; g.textAlign = 'center'; g.fillText(String(Math.max(0, Math.min(99, l.n | 0))), w * .5, h * .72); } else { g.fillRect(0, h * .35, w, h * .2); } g.fillStyle = '#111827'; g.fillRect(0, h * .85, w, 4); },
      sl: l => KC(l, 0) === '#ffffff' ? '#e63946' : KC(l, 0), fo: '#f8fafc', ha: '#111827', sh: '#f8fafc', kn: '#f8fafc', so: '#f8fafc', bo: '#111827' },
  };
  const colOf = (v, l) => typeof v === 'function' ? v(l) : v;
  // A hood around the head: back, sides, top, a thin rim around the face
  function hoodBoxes(A, col, extra) {
    const e = extra || 0;
    A('head', [0, 7.7 + e / 2, 0], [8.2 + e, 1 + e, 8.2 + e], col); A('head', [0, 3.4, -3.95 - e / 2], [8.2 + e, 7.6, .8 + e], col);
    A('head', [3.95 + e / 2, 3.4, 0], [.8 + e, 7.6, 8.2 + e], col); A('head', [-3.95 - e / 2, 3.4, 0], [.8 + e, 7.6, 8.2 + e], col);
  }

  // ---------- the model ----------
  // Units: 1 = one voxel-ish block. Ground at y = 0, the avatar faces +z.
  // Extra joints that move by themselves (ears, tails, capes, propellers...): [name, parent, pivot, ck => angles]
  function build(l) {
    l = fix(l);
    const skin = SKIN[l.sk] || SKIN[2], hc = HC[l.hc] || HC.black, k1 = KIT[l.k1] || KIT[4], k2 = KIT[l.k2] || KIT[2];
    const C = COSTUME[l.of] || null, cc = v => colOf(v, l);
    const shorts = C ? cc(C.sh) : DARK_SHORTS.includes(l.kp) ? '#111827' : (k2 === k1 ? '#ffffff' : k2);
    const sock = C ? cc(C.so || C.sh) : { ice: '#e0f6ff', camo: '#4d5b37', gold: '#111827', galaxy: '#111827', neon: '#111827', lava: '#111827', carbon: '#111827', zebra: '#111827', marble: '#f1f5f9' }[l.kp] || k1;
    const sockBand = C ? (C.stripe ? (k2 === k1 ? '#ffffff' : k2) : sock) : sock === k2 ? '#ffffff' : k2;
    const ctex = side => tex(64, 64, (g, w, h) => C.t(g, w, h, side, l));
    const sf = C ? ctex('f') : shirtTex(l, 'f'), sb = C ? ctex('b') : shirtTex(l, 'b'), ss = C ? ctex('s') : shirtTex(l, 's');
    const face = faceTex(l), hsd = headSideTex(l, false), hbk = headSideTex(l, true);
    const sockT = tex(16, 32, (g, w, h) => { g.fillStyle = sock; g.fillRect(0, 0, w, h); g.fillStyle = sockBand; g.fillRect(0, 4, w, 4); });
    const boot = C && C.bo ? cc(C.bo) : BOOT[l.bt] || BOOT[0], bootStripe = C && C.bo ? boot : boot === k1 || lum(boot) < .2 && lum(k1) < .2 ? '#ffffff' : (k1 === '#ffffff' && boot === BOOT[0] ? k2 : k1);
    const bootT = tex(16, 16, (g, w, h) => { g.fillStyle = boot; g.fillRect(0, 0, w, h); g.fillStyle = bootStripe; g.fillRect(2, 5, w - 4, 3); g.fillStyle = boot === '#111827' ? '#e5e7eb' : '#0b0f17'; g.fillRect(0, h - 4, w, 4); });
    const B = []; // boxes: [node, cx, cy, cz, w, h, d, faces{f,b,l,r,t,u} colour or canvas, all]
    const NODES = []; // extra moving joints
    const box = (node, c, s, all, faces) => B.push({ node, c, s, all, faces: faces || {} });
    // up: drawn a bit nearer than it is, for flat things worn on the chest (they would vanish into it when the avatar turns)
    const A = (node, c, s, col, up) => { box(node, c, s, col); if (up) B[B.length - 1].up = up; };
    const nd = (n, parent, pv, rot) => { if (!NODES.some(x => x[0] === n)) NODES.push([n, parent, pv, rot]); };
    // legs (pivot at the hip)
    const bb = C && C.bigBoot || 1;
    for (const sd of [-1, 1]) {
      const n = sd < 0 ? 'legR' : 'legL';
      if (!C || !C.skirt) {
        box(n, [0, -1.3, 0], [3.4, 2.6, 3.6], shorts);
        box(n, [0, -3.4, 0], [2.7, 1.6, 2.7], C && C.kn ? cc(C.kn) : skin);
        box(n, [0, -6.2, 0], C && C.flare ? [3.4, 4, 3.4] : [3, 4, 3], sock, { f: sockT, b: sockT, l: sockT, r: sockT });
      }
      box(n, [0, -8.9, .55 * bb], [3.2 * (bb > 1 ? 1.15 : 1), 1.5, 4.3 * bb], boot, { f: bootT, l: bootT, r: bootT, u: '#0b0f17' });
    }
    box('hips', [0, 0, 0], [7.4, 1.3, 3.8], shorts);
    box('torso', [0, 3.5, 0], [7.6, 7, 4.1], C ? '#888' : k1, { f: sf, b: sb, l: ss, r: ss });
    box('torso', [0, 7.35, 0], [2.4, .9, 2.4], hoodOf(l) || skin);
    // arms (pivot at the shoulder): sleeve, forearm (pivot at the elbow), hand
    for (const sd of [-1, 1]) {
      const a = sd < 0 ? 'armR' : 'armL', f = sd < 0 ? 'foreR' : 'foreL';
      box(a, [0, -1.5, 0], [2.6, 3.2, 2.7], C ? cc(C.sl) : k1, C ? {} : { f: ss, b: ss, l: ss, r: ss });
      box(f, [0, -1.7, 0], [2.2, 3.4, 2.3], C && C.fo ? cc(C.fo) : skin);
      box(f, [0, -4.1, 0], [2.5, 1.6, 2.6], C && C.ha ? cc(C.ha) : skin);
    }
    // head (pivot at the neck)
    const hood = hoodOf(l), hat = HAT[l.hd], hideHair = !!hood || !!(hat && hat.cover && !(C && C.noHat));
    const top = hood || (l.hs === 'bald' || l.hs === 'mohawk' || l.hs === 'punk' ? skin : hc);
    box('head', [0, 3.7, 0], [7.2, 7.2, 7.2], skin, { f: face, b: hbk, l: hsd, r: hsd, t: top });
    const H = (c, s, col) => box('head', c, s, col || hc);
    if (!hideHair) hairBoxes(l, H, A, nd, hc);
    if (C) { if (C.xb) C.xb(A, l, H); (C.nodes || []).forEach(x => nd(...x)); }
    if (hat && !(C && C.noHat)) { hat.b(A, l, k1, k2); (hat.nodes || []).forEach(x => nd(...x)); }
    neckBoxes(l, A, nd);
    const fxOn = ['laser', 'googly', 'heartgl', 'stargl', 'cyber', 'pixel', 'monocle'].includes(l.ey) || ['antenna', 'unicorn', 'wizard', 'phones', 'crown'].includes(l.hd) || ['icechain', 'bling', 'cuban', 'studs', 'grillz', 'watch', 'medal'].includes(l.nk) || !!(C && (C.sparkle || C.blink || C.shine || C.sleepy || C.ghost || l.of === 'astro'));
    // How far above a normal head the tallest hat or hair goes
    let topY = 7.5; const hy = { head: 0 }; for (const [n, par, pv] of NODES) if (hy[par] != null) hy[n] = hy[par] + pv[1];
    for (const b2 of B) if (hy[b2.node] != null) topY = Math.max(topY, hy[b2.node] + b2.c[1] + b2.s[1] / 2);
    const tall = Math.max(0, topY - 9.2);
    return { B, l, skin, NODES, fxOn, tall, hold: l.ob && l.ob !== 'noob' ? l.ob : '' };
  }
  // Hair styles that stick out of the head
  function hairBoxes(l, H, A, nd, hc) {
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
      // Dec 20: more hair styles; ponytails and pigtails swing
      case 'pony': H([0, 7.6, -.2], [7.5, .9, 7.5]); H([0, 6.4, -4], [2, 1.4, 1]); A('pony', [0, -2.4, -.2], [1.6, 4.8, 1.3], hc); A('pony', [0, -5.1, -.3], [1.1, 1.2, 1], hc); nd('pony', 'head', [0, 6.2, -4.3], ck => ({ x: .25 + Math.sin(ck * 3) * .2, z: Math.sin(ck * 1.7) * .15 })); break;
      case 'pigtails': H([0, 7.6, -.2], [7.5, .9, 7.5]); for (const sd of [-1, 1]) { const n = sd < 0 ? 'pgR' : 'pgL'; A(n, [sd * .4, -2, 0], [1.5, 4.2, 1.5], hc); A(n, [sd * .6, 0, 0], [1.2, .8, 1.2], '#f472b6'); nd(n, 'head', [sd * 4, 5.6, -1.6], ck => ({ z: sd * (.35 + Math.sin(ck * 3 + sd) * .15) })); } break;
      case 'dreads': H([0, 7.7, -.2], [7.6, 1.1, 7.6]); for (let i = 0; i < 10; i++) { const a = Math.PI * (.05 + i / 9 * .9), x = Math.cos(a) * 3.9, z = -Math.sin(a) * 3.9 + .4; H([x, 2.8 + (i % 2) * .4, z], [1, 7.8, 1]); } break;
      case 'mullet': H([0, 7.65, 0], [7.5, 1, 7.4]); H([0, 2.4, -3.95], [7, 7.2, .9]); H([0, -.6, -4.1], [5.4, 2, .8]); break;
      case 'topknot': H([0, 7.6, -.2], [7.5, .8, 7.5]); H([0, 8.8, -.6], [2.4, 1.8, 2.4]); H([0, 9.9, -.6], [1.6, .8, 1.6]); break;
      case 'bowl': H([0, 7.6, 0], [8, 1.4, 8]); H([0, 6.6, 3.9], [8, 1.2, .5]); H([3.95, 5.4, 0], [.5, 3.6, 8]); H([-3.95, 5.4, 0], [.5, 3.6, 8]); H([0, 5, -3.95], [8, 4.6, .5]); break;
      case 'curtains': H([0, 7.7, -.2], [7.6, 1.2, 7.6]); H([-2.1, 6.4, 3.75], [3.2, 2, .5]); H([2.1, 6.4, 3.75], [3.2, 2, .5]); break;
      case 'spacebun': H([0, 7.6, -.2], [7.5, .9, 7.5]); H([-2.6, 8.7, -.6], [2.6, 2.4, 2.6]); H([2.6, 8.7, -.6], [2.6, 2.4, 2.6]); break;
      case 'emo': H([0, 7.7, -.3], [7.6, 1.2, 7.6]); H([-1, 5, 3.8], [5.4, 3.6, .5]); H([0, 3.5, -3.9], [7.4, 6.4, .8]); break;
      case 'slick': H([0, 7.5, -.6], [7.4, 1, 7.2]); H([0, 6.4, -3.85], [7.3, 2.4, .7]); break;
      case 'punk': [[-3, 2.6], [-1.6, 3.6], [0, 4.2], [1.6, 3.6], [3, 2.6]].forEach(([z, hh], i) => H([0, 7.3 + hh / 2, z - .4], [1.4, hh, 1.2])); break;
      case 'beehive': H([0, 7.6, 0], [7.5, .9, 7.5]); H([0, 9.6, -.4], [6, 3.4, 6]); H([0, 12, -.6], [4.6, 1.6, 4.6]); H([0, 13.2, -.6], [2.8, .9, 2.8]); break;
      case 'pompa': H([0, 7.6, -.4], [7.4, .9, 7.2]); H([0, 9, 1.6], [6.4, 2.8, 4.4]); H([0, 9.8, 3.4], [5.4, 1.6, 1.6]); break;
      case 'puffs': H([0, 7.6, -.2], [7.5, .8, 7.5]); H([-3.6, 8.4, -.6], [3.4, 3.4, 3.4]); H([3.6, 8.4, -.6], [3.4, 3.4, 3.4]); break;
      case 'wild': H([0, 7.7, 0], [7.6, 1.2, 7.6]); [[-2.6, 8.8, -1.8, 1.8], [0, 9.2, -2.4, 2.2], [2.4, 8.6, -1.2, 1.6], [-1.4, 9, 1.4, 2], [1.6, 8.7, 1.6, 1.6], [3.8, 7.2, -.4, 1.4], [-3.8, 7.4, .6, 1.4], [0, 8.6, 3, 1.4]].forEach(([x, y, z, s2]) => H([x, y, z], [s2, s2, s2])); break;
    }
  }
  // Headwear (Dec 20). cover: hides the hair boxes under it. nodes: parts that move by themselves.
  const HAT = {
    cap: { b: (A, l, k1, k2) => { A('head', [0, 7.9, 0], [7.8, 1.8, 7.8], k1); A('head', [0, 7.2, 4.9], [6, .45, 3.2], k2 === k1 ? '#111827' : k2); }, cover: 1 },
    crown: { b: A => { A('head', [0, 8, 0], [5.6, 1.4, 5.6], '#ffd54a'); [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3], [0, 2.3]].forEach(([x, z]) => A('head', [x, 9.2, z], [1, 1.2, 1], '#ffd54a')); A('head', [0, 8.1, 2.85], [1, .8, .2], '#e63946'); } },
    horns: { b: A => { A('head', [-2.6, 8.6, 1], [1.2, 2.6, 1.2], '#dc2626'); A('head', [2.6, 8.6, 1], [1.2, 2.6, 1.2], '#dc2626'); } },
    halo: { b: A => { A('halo', [0, 0, 3], [6, .5, .8], '#ffe14a'); A('halo', [0, 0, -3], [6, .5, .8], '#ffe14a'); A('halo', [3, 0, 0], [.8, .5, 6], '#ffe14a'); A('halo', [-3, 0, 0], [.8, .5, 6], '#ffe14a'); }, nodes: [['halo', 'head', [0, 10.6, 0], ck => ({ y: ck * .8, x: Math.sin(ck * 2) * .06 })]] },
    headband: { b: () => {} },
    beanie: { b: (A, l, k1, k2) => { A('head', [0, 7.6, 0], [7.9, 2.4, 7.9], k1); A('head', [0, 6.5, 0], [8.1, 1.2, 8.1], k2 === k1 ? '#f8fafc' : k2); A('bob', [0, .4, 0], [1.9, 1.9, 1.9], k2 === k1 ? '#f8fafc' : k2); }, cover: 1, nodes: [['bob', 'head', [0, 9, 0], ck => ({ z: Math.sin(ck * 3) * .25 })]] },
    bucket: { b: A => { A('head', [0, 8.3, 0], [6.8, 2.2, 6.8], '#d6c7a1'); A('head', [0, 7.1, 0], [9.6, .5, 9.6], '#c8b78d'); A('head', [0, 7.6, 0], [7, .5, 7], '#92400e'); }, cover: 1 },
    backcap: { b: (A, l, k1, k2) => { A('head', [0, 7.9, 0], [7.8, 1.8, 7.8], k1); A('head', [0, 7.2, -4.9], [6, .45, 3.2], k2 === k1 ? '#111827' : k2); A('head', [0, 7.4, -3.95], [2.4, .8, .2], '#f8fafc'); }, cover: 1 },
    cowboy: { b: A => { A('head', [0, 8.9, 0], [5.8, 2.8, 5.4], '#8b5a2b'); A('head', [0, 9.9, 0], [1.4, .8, 5.5], '#6b4423'); A('head', [0, 7.9, 0], [6, .6, 5.6], '#3f2a14'); A('head', [0, 7.4, 0], [11, .45, 9], '#8b5a2b'); A('head', [5.3, 7.9, 0], [1, .9, 9], '#8b5a2b'); A('head', [-5.3, 7.9, 0], [1, .9, 9], '#8b5a2b'); }, cover: 1 },
    tophat: { b: A => { A('head', [0, 10.4, 0], [5.4, 5, 5.4], '#111827'); A('head', [0, 8.4, 0], [5.6, .9, 5.6], '#b91c1c'); A('head', [0, 7.7, 0], [8.6, .45, 8.6], '#111827'); A('head', [0, 12.95, 0], [5.6, .2, 5.6], '#1f2937'); }, cover: 1 },
    propel: { b: A => { A('head', [-1, 7.9, 0], [3.9, 1.8, 7.8], '#ef4444'); A('head', [1, 7.9, 0], [3.9, 1.8, 7.8], '#facc15'); A('head', [0, 7.1, 4.6], [5, .4, 2.2], '#3b82f6'); A('head', [0, 9.4, 0], [.5, 1.4, .5], '#64748b'); A('prop', [0, 0, 0], [7, .25, 1.1], '#22c55e'); A('prop', [0, 0, 0], [1.1, .25, 7], '#3b82f6'); A('prop', [0, .25, 0], [.9, .5, .9], '#ef4444'); }, cover: 1, nodes: [['prop', 'head', [0, 10.2, 0], ck => ({ y: ck * 11 })]] },
    chef: { b: A => { A('head', [0, 8, 0], [7.8, 1.8, 7.8], '#f8fafc'); A('head', [0, 10.4, 0], [8.8, 3.2, 8.8], '#ffffff'); [[-2.4, -2.4], [2.4, 2.4], [2.4, -2.4], [-2.4, 2.4]].forEach(([x, z]) => A('head', [x, 12.1, z], [3, .8, 3], '#f8fafc')); }, cover: 1 },
    viking: { b: A => { A('head', [0, 8, 0], [7.9, 2, 7.9], '#94a3b8'); A('head', [0, 7, 0], [8.1, .8, 8.1], '#a16207'); A('head', [0, 9.2, 0], [1, .8, 7.9], '#a16207'); for (const sd of [-1, 1]) { A('head', [sd * 4.6, 8.6, 0], [1.6, 1.2, 1.3], '#f5f0dc'); A('head', [sd * 5.3, 9.8, 0], [1.1, 1.6, 1.1], '#f5f0dc'); A('head', [sd * 5.5, 11, 0], [.7, 1.2, .7], '#e7dcc0'); } }, cover: 1 },
    pirhat: { b: A => { A('head', [0, 8.2, 0], [9.4, 1, 8.4], '#111827'); A('head', [0, 9.4, -.3], [6.6, 2, 5.8], '#111827'); A('head', [0, 8.25, 4.25], [8.8, .4, .2], '#f5c542'); A('head', [0, 9.5, 2.7], [1.3, 1.1, .3], '#f8fafc'); }, cover: 1 },
    party: { b: A => { [[4, 8.1, '#f472b6'], [3, 9.3, '#facc15'], [2, 10.5, '#22d3ee'], [1.2, 11.6, '#f472b6']].forEach(([s, y, c]) => A('head', [0, y, .4], [s, 1.2, s], c)); A('bob', [0, 0, 0], [1.1, 1.1, 1.1], '#f8fafc'); A('head', [0, 7.5, .4], [4.6, .3, 4.6], '#f8fafc'); }, nodes: [['bob', 'head', [0, 12.6, .4], ck => ({ x: Math.sin(ck * 4) * .3 })]] },
    santahat: { b: A => { A('head', [0, 7.8, 0], [7.9, 1.4, 7.9], '#f8fafc'); A('head', [0, 9.1, -.3], [6.6, 1.6, 6.6], '#d62828'); A('head', [0, 10.4, -1.3], [4.8, 1.4, 4.6], '#d62828'); A('head', [0, 11.3, -2.6], [3, 1.2, 3], '#d62828'); A('bob', [0, 0, 0], [1.9, 1.9, 1.9], '#f8fafc'); }, cover: 1, nodes: [['bob', 'head', [0, 11.4, -4.2], ck => ({ x: Math.sin(ck * 3) * .25, z: Math.sin(ck * 2.2) * .2 })]] },
    bunnyear: { b: A => { A('head', [0, 7.45, 0], [7.4, .4, 1], '#f8fafc'); for (const sd of [-1, 1]) { const n = sd < 0 ? 'earR' : 'earL'; A(n, [0, 2.4, 0], [1.4, 5, .8], '#f8fafc'); A(n, [0, 2.4, .45], [.7, 3.8, .2], '#f9a8d4'); } },
      nodes: [['earL', 'head', [1.9, 7.6, 0], ck => ({ z: -.15 - Math.max(0, Math.sin(ck * 2.4)) * .35 })], ['earR', 'head', [-1.9, 7.6, 0], ck => ({ z: .15 + Math.max(0, Math.sin(ck * 2.4 + 1)) * .35 })]] },
    catear: { b: (A, l) => { const c = HC[l.hc] || '#1b1b1f'; for (const sd of [-1, 1]) { const n = sd < 0 ? 'earR' : 'earL'; A(n, [0, .7, 0], [2.2, 1.4, .9], c); A(n, [0, 1.8, 0], [1.2, 1, .9], c); A(n, [0, .9, .5], [1.2, 1, .2], '#f9a8d4'); } },
      nodes: [['earL', 'head', [2.3, 7.4, .6], ck => ({ z: -(Math.max(0, Math.sin(ck * 1.3)) ** 8) * .5 })], ['earR', 'head', [-2.3, 7.4, .6], ck => ({ z: Math.max(0, Math.sin(ck * 1.3 + 2)) ** 8 * .5 })]] },
    antenna: { b: A => { A('head', [0, 7.45, 0], [7.4, .4, 1], '#111827'); for (const sd of [-1, 1]) { const n = sd < 0 ? 'antR' : 'antL'; A(n, [0, 1.3, 0], [.35, 2.6, .35], '#111827'); A(n, [0, 2.9, 0], [1.1, 1.1, 1.1], '#a3e635'); } },
      nodes: [['antL', 'head', [1.8, 7.6, 0], ck => ({ z: -.25 + Math.sin(ck * 4) * .2, x: Math.sin(ck * 3) * .15 })], ['antR', 'head', [-1.8, 7.6, 0], ck => ({ z: .25 + Math.sin(ck * 4 + 1) * .2, x: Math.sin(ck * 3 + 1) * .15 })]] },
    wizard: { b: A => { A('head', [0, 7.6, 0], [9.6, .45, 9.6], '#4c1d95'); [[6.4, 8.8, 0], [4.8, 10.6, -.4], [3.2, 12.4, -1], [1.8, 14, -1.8], [1, 15.2, -2.8]].forEach(([s, y, z]) => A('head', [0, y, z], [s, 1.9, s], '#5b21b6')); A('head', [0, 8.2, 0], [6.6, .6, 6.6], '#facc15'); }, cover: 1 },
    phones: { b: (A, l, k1) => { A('head', [0, 7.75, 0], [8.4, .7, 1.4], '#111827'); A('head', [4.05, 3.9, 0], [1.1, 3.2, 3.2], k1); A('head', [-4.05, 3.9, 0], [1.1, 3.2, 3.2], k1); A('head', [4.3, 3.9, 0], [.4, 2.2, 2.2], '#111827'); A('head', [-4.3, 3.9, 0], [.4, 2.2, 2.2], '#111827'); } },
    cone: { b: A => { A('head', [0, 7.6, 0], [7.8, .6, 7.8], '#ea580c'); A('head', [0, 9, 0], [5.4, 2.2, 5.4], '#f97316'); A('head', [0, 10.7, 0], [4.4, 1.2, 4.4], '#f8fafc'); A('head', [0, 12.1, 0], [3.4, 1.6, 3.4], '#f97316'); A('head', [0, 13.4, 0], [2.2, 1, 2.2], '#f97316'); }, cover: 1 },
    flowers: { b: A => { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 3.7, z = Math.sin(a) * 3.7; A('head', [x, 7.5, z], [1.2, .9, 1.2], ['#f472b6', '#facc15', '#f8fafc', '#c084fc'][i % 4]); if (i % 3 === 0) A('head', [x * 1.05, 7.2, z * 1.05], [.9, .4, .9], '#22c55e'); } } },
    chickhat: { b: A => { A('chick', [0, 1.6, 0], [4, 3, 4.6], '#f8fafc'); A('chick', [2.2, 1.8, -.2], [.6, 2, 3], '#e2e8f0'); A('chick', [-2.2, 1.8, -.2], [.6, 2, 3], '#e2e8f0'); A('chick', [0, 3.8, 2.2], [2.4, 2.6, 2.4], '#f8fafc'); A('chick', [0, 3.4, 3.8], [.9, .7, 1], '#f59e0b'); A('chick', [0, 5.4, 2.2], [.6, 1, 1.6], '#ef4444'); A('chick', [0, 2.6, 3.5], [.5, .8, .3], '#ef4444'); A('chick', [.8, 4.2, 3.45], [.4, .4, .1], '#111827'); A('chick', [-.8, 4.2, 3.45], [.4, .4, .1], '#111827'); A('chick', [0, 2.6, -2.6], [2.4, 1.6, .8], '#f8fafc'); },
      cover: 1, nodes: [['chick', 'head', [0, 7.3, -.4], ck => ({ x: Math.max(0, Math.sin(ck * 2.2)) ** 6 * .5, y: Math.sin(ck * .6) * .4 })]] },
    unicorn: { b: A => { A('head', [0, 7.45, 0], [7.4, .4, 1], '#f9a8d4'); [[1.8, 8.2, 1.6, '#fde68a'], [1.3, 9.5, 2, '#f8fafc'], [.9, 10.8, 2.4, '#fde68a'], [.5, 11.9, 2.7, '#f8fafc']].forEach(([s, y, z, c]) => A('head', [0, y, z], [s, 1.4, s], c)); A('head', [3.6, 6.6, -1], [.5, 1.6, 1.6], '#c084fc'); A('head', [-3.6, 6.6, -1], [.5, 1.6, 1.6], '#22d3ee'); } },
  };
  // Jewellery (Dec 20): chains, necklaces, earrings, a watch. Beads are small boxes along a line on the chest.
  function neckBoxes(l, A, nd) {
    const beads = (pts, n, s, col, z) => { for (let i = 0; i <= n; i++) { const u = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(u)), f = u - k; A('torso', [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f, z || 2.2], [s, s, s * .5], typeof col === 'function' ? col(i) : col); } };
    const V = d => [[-2.3, 7], [0, 7 - d], [2.3, 7]];
    switch (l.nk) {
      case 'chain': beads(V(2.3), 10, .5, '#ffd54a'); A('torso', [0, 4.4, 2.25], [.9, 1, .3], '#ffd54a'); break;
      case 'cuban': beads(V(2), 9, .8, i => i % 2 ? '#e2a81f' : '#ffd54a'); break;
      case 'icechain': beads(V(2.6), 12, .55, '#e0f2fe'); A('torso', [0, 3.8, 2.3], [1.6, 1.8, .4], '#bae6fd'); A('torso', [0, 3.8, 2.5], [.8, .9, .1], '#fff'); break;
      case 'pearls': beads(V(1.8), 12, .6, '#fdf8f0'); break;
      case 'bling': beads(V(2.2), 10, .55, '#ffd54a'); A('torso', [0, 3.6, 2.3], [2.2, 2.4, .4], '#ffd54a'); A('torso', [0, 3.6, 2.52], [.4, 1.9, .1], '#9a6200'); A('torso', [0, 4.15, 2.52], [1.2, .35, .1], '#9a6200'); A('torso', [0, 3.05, 2.52], [1.2, .35, .1], '#9a6200'); break;
      case 'dogtag': beads(V(2.1), 10, .25, '#cbd5e1'); A('torso', [-.3, 4.5, 2.25], [.8, 1.3, .2], '#cbd5e1'); A('torso', [.4, 4.3, 2.3], [.8, 1.3, .2], '#e2e8f0'); break;
      case 'puka': beads(V(1.2), 9, .55, i => i % 3 ? '#f5efdc' : '#d6c7a1'); break;
      case 'medal': beads(V(1.6), 8, .45, '#1d4ed8'); A('medal', [0, -.9, 0], [1.9, 1.9, .4], '#ffd54a'); A('medal', [0, -.9, .2], [.9, .9, .1], '#e2a81f'); nd('medal', 'torso', [0, 5.2, 2.3], ck => ({ z: Math.sin(ck * 2) * .18 })); break;
      case 'bowtie': A('torso', [-.85, 6.7, 2.2], [1.5, 1.2, .4], '#e63946'); A('torso', [.85, 6.7, 2.2], [1.5, 1.2, .4], '#e63946'); A('torso', [0, 6.7, 2.3], [.6, .7, .4], '#9f1239'); break;
      case 'earring': A('head', [3.75, 2.2, .3], [.5, .8, .5], '#ffd54a'); break;
      case 'hoopear': for (const sd of [-1, 1]) { A('head', [sd * 3.8, 1.6, .3], [.3, 1.4, .3], '#ffd54a'); A('head', [sd * 3.8, .95, .3], [.3, .3, 1.2], '#ffd54a'); } break;
      case 'studs': for (const sd of [-1, 1]) A('head', [sd * 3.75, 2.2, .3], [.6, .6, .6], '#e0f2fe'); break;
      case 'watch': A('foreL', [0, -3.05, 0], [2.5, .9, 2.6], '#ffd54a'); A('foreL', [0, -3.05, 1.35], [1.1, .7, .1], '#0f172a'); break;
    }
  }

  // ---------- poses: joint angles for a celebration at time t (seconds) ----------
  const PI = Math.PI, ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), wave = (t, f) => Math.sin(t * f * 2 * PI);
  function pose(cel, t, hold) {
    // idle: breathing, arms slightly out
    const br = Math.sin(t * 2.2) * .04;
    const P = { root: { y: 0, x: 0, z: 0, rx: 0, ry: 0 }, torso: { x: br * .5 }, head: { x: -br, y: Math.sin(t * .7) * .12 },
      armL: { z: .12 + br, x: 0 }, armR: { z: -.12 - br, x: 0 }, foreL: { x: -.15 }, foreR: { x: -.15 }, legL: { x: 0, z: .02 }, legR: { x: 0, z: -.02 } };
    if (hold && (!cel || cel === 'ob')) { P.armL = { z: 2.5, x: -.2 }; P.foreL = { x: -.25 }; }
    if (!cel) return P;
    const T1 = Math.max(0, t); // 0..~3 s (the first frame can come a few ms "before" the start)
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
      // Dec 7: emotes, played by the 3D avatar (the emoji bubble shows above)
      case 'laugh': { const s = wave(T1, 5); P.torso.x = .3 * k; P.head = { x: -.35 * k, y: 0, z: s * .08 }; P.armL = { z: .3, x: -.9 * k }; P.armR = { z: -.3, x: -.9 * k }; P.foreL = { x: -1.2 * k }; P.foreR = { x: -1.2 * k }; P.root.y = Math.abs(s) * .5; break; }
      case 'thumbs': P.armR = { z: -.3 * k, x: -1.35 * k }; P.foreR = { x: -.25 }; P.head = { x: 0, y: .25, z: -.1 * Math.sin(T1 * 4) }; P.root.y = Math.abs(Math.sin(T1 * 3)) * .3; break;
      case 'cool': P.armL = { z: .08, x: -.35 * k, y: -1 * k }; P.armR = { z: -.08, x: -.4 * k, y: 1 * k }; P.foreL = { x: -1.75 * k }; P.foreR = { x: -1.6 * k }; P.torso.x = -.08 * k; P.head = { x: -.08 * k, y: .22 * k, z: .05 * k }; P.root.ry = .15 * k; break;
      case 'shiver': { const s = wave(T1, 11) * .06; P.root.x = s * 3; P.armL = { z: -.3 * k, x: -1.1 * k }; P.armR = { z: .3 * k, x: -1.1 * k }; P.foreL = { x: -2 * k }; P.foreR = { x: -2 * k }; P.head = { x: .2 * k, y: s * 2, z: s }; P.torso.x = .15 * k; break; }
      case 'sleep': P.head = { x: .45 * k, y: 0, z: .35 * k }; P.armL = { z: .05, x: 0 }; P.armR = { z: -.05, x: 0 }; P.foreL.x = P.foreR.x = -.05; P.root.y = -Math.abs(Math.sin(T1 * 1.4)) * .3; P.torso.x = .12 * k; break;
      case 'cry': { const s = wave(T1, 6) * .08; P.armL = { z: .35 * k, x: -1.6 * k }; P.armR = { z: -.35 * k, x: -1.6 * k }; P.foreL = { x: -2.2 * k }; P.foreR = { x: -2.2 * k }; P.head = { x: .3 * k, y: s, z: 0 }; P.torso.x = .2 * k; P.root.y = -.3 * k;
        P.efx = (g, c) => { const pts = []; for (let i = 0; i < 6; i++) { const p = (T1 * 1.2 + i / 3) % 1, e = i % 2 ? c.eyeL : c.eyeR; pts.push([e[0], e[1] + p * c.sc * 7, (1 - p) * k]); } dots(g, pts, c.sc * .45, '#7dd3fc'); }; break; }
      case 'point': P.armR = { z: -.25 * k, x: -1.6 * k }; P.foreR = { x: 0 }; P.head = { x: -.1, y: -.15 * k, z: 0 }; P.torso.x = -.05; P.root.ry = -.2 * k; break;
      case 'cross': P.armL = { z: .08, x: -.35 * k, y: -1 * k }; P.armR = { z: -.08, x: -.4 * k, y: 1 * k }; P.foreL = { x: -1.75 * k }; P.foreR = { x: -1.6 * k }; P.legL.z = .18 * k; P.legR.z = -.18 * k; P.head = { x: -.15, y: 0, z: 0 }; P.root.y = -.25 * k; break;
      case 'eat': { const c = Math.abs(Math.sin(T1 * PI * 1.6)); P.armL = { z: .2, x: -.9 * k }; P.foreL = { x: -.9 * k }; P.armR = { z: -.35 * k, x: -1.55 * k * c }; P.foreR = { x: -2.1 * k * c }; P.head = { x: -.1, y: .05 * wave(T1, 4), z: 0 }; break; }
      case 'clown': { const s = wave(T1, 2.5); P.armL = { z: 1.6 + s * .5, x: 0 }; P.armR = { z: -1.6 + s * .5, x: 0 }; P.foreL = { x: -.8 - s * .4 }; P.foreR = { x: -.8 + s * .4 }; P.head = { x: 0, y: 0, z: s * .3 }; P.root.y = Math.abs(s) * 1.2; P.legL.x = s * .4; P.legR.x = -s * .4;
        P.efx = (g, c) => { dots(g, [[c.nose[0], c.nose[1], 1]], c.sc * (1.1 + Math.abs(s) * .25), '#ef4444'); dots(g, [[c.nose[0] - c.sc * .35, c.nose[1] - c.sc * .35, .8]], c.sc * .35, '#fecaca'); }; break; }
      case 'king': P.armL = { z: .9 * k, x: -.3 }; P.armR = { z: -.9 * k, x: -.3 }; P.foreL = { x: -1.2 }; P.foreR = { x: -1.2 }; P.torso.x = -.12 * k; P.head = { x: -.3 * k, y: 0, z: 0 }; P.root.y = .4 * k; break;
      case 'ghost': { const s = wave(T1, 1.2); P.armL = { z: .4, x: -1.5 * k }; P.armR = { z: -.4, x: -1.5 * k }; P.foreL = { x: -.3 + s * .3 }; P.foreR = { x: -.3 - s * .3 }; P.root.y = 1 + s * .8; P.root.x = s * .6; P.head.z = s * .15; break; }
      case 'faint': { const s = ease((T1 - .3) / .5) * (1 - ease((T1 - 2) / .4)); P.root.y = -2.6 * s; P.legL.x = P.legR.x = -1 * s; P.torso.x = .35 * s; P.head = { x: .45 * s, y: 0, z: .45 * s }; P.armL = { z: .15, x: .1 }; P.armR = { z: -.15, x: .1 }; P.foreL.x = P.foreR.x = 0; P.root.x = wave(T1, 1.5) * .15 * (1 - s); break; }
      // Dec 16: cheeky emotes (original moves, cartoon style). P.efx draws small effects on top (tears, spit, L...).
      case 'baby': { const s = wave(T1, 3), up = Math.abs(wave(T1, 2.6)); P.armL = { z: .35 * k, x: -1.6 * k }; P.armR = { z: -.35 * k, x: -1.6 * k }; P.foreL = { x: (-2.2 + s * .25) * k }; P.foreR = { x: (-2.2 - s * .25) * k };
        P.head = { x: .15 * k, y: wave(T1, 2.2) * .3 * k, z: 0 }; P.torso.x = .12 * k; P.legL.x = -.45 * Math.max(0, s) * k; P.legR.x = -.45 * Math.max(0, -s) * k; P.root.y = up * .5 * k;
        P.efx = (g, c) => { const pts = []; for (let i = 0; i < 12; i++) { const p = (T1 * 1.6 + i / 6) % 1, sd = i % 2 ? 1 : -1, e = sd > 0 ? c.eyeL : c.eyeR; pts.push([e[0] + sd * p * c.sc * 7, e[1] - Math.sin(p * PI) * c.sc * 3 + p * p * c.sc * 6, (1 - p) * k]); } dots(g, pts, c.sc * .55, '#7dd3fc'); }; break; }
      case 'shake': { const s = wave(T1, 2.4), b = Math.abs(wave(T1, 2.4)), turn = ease(T1 / .35) * (1 - ease((T1 - 2.5) / .3)); P.root.ry = 2.55 * turn; P.root.rz = s * .16 * turn; P.root.y = -.6 * turn + b * .5 * turn;
        P.torso.x = .38 * turn; P.torso.z = -s * .1 * turn; P.head = { x: -.25 * turn, y: -1 * turn, z: 0 }; P.armL = { z: .35, x: -.7 * turn }; P.armR = { z: -.35, x: -.7 * turn }; P.foreL = { x: -.3 }; P.foreR = { x: -.3 };
        P.legL = { x: .1 * turn, z: .22 * turn }; P.legR = { x: .1 * turn, z: -.22 * turn };
        P.efx = (g, c) => { if (turn > .5) notes(g, c.top[0], c.top[1] + c.sc * 2, c.sc, T1, '#f9a8d4'); }; break; }
      case 'splits': { const jump = T1 < .45 ? Math.sin(T1 / .45 * PI) : 0, d = ease((T1 - .4) / .25) * (1 - ease((T1 - 2.4) / .35)); P.root.y = jump * 2.5 - 7.9 * d;
        P.legL = { x: 0, z: .05 + 1.48 * d }; P.legR = { x: 0, z: -.05 - 1.48 * d }; P.armL = { z: .4 + 2.2 * d, x: 0 }; P.armR = { z: -.4 - 2.2 * d, x: 0 }; P.foreL.x = P.foreR.x = 0;
        P.head = { x: -.15 * d, y: 0, z: wave(T1, 4) * .06 * d }; P.root.x = wave(T1, 7) * .12 * d;
        P.efx = (g, c) => { if (T1 > .6 && T1 < 1.3) { const p = (T1 - .6) / .7; arcs(g, c.ground[0], c.ground[1] - c.sc, c.sc * 1.4, T1, -PI / 2, '#fde68a'); g.globalAlpha = 1 - p; g.fillStyle = '#fff'; g.font = `800 ${Math.round(c.sc * 2.4)}px Arial`; g.textAlign = 'center'; g.fillText('RRRIP', c.ground[0], c.top[1] - c.sc * 2 - p * c.sc * 3); g.globalAlpha = 1; } }; break; }
      case 'spit': { const back = ease(T1 / .5) * (1 - ease((T1 - .55) / .15)), fwd = ease((T1 - .6) / .12) * (1 - ease((T1 - 1.1) / .3)), wipe = env(T1 - 1.35, 1, .25);
        P.torso.x = -.2 * back + .28 * fwd; P.head = { x: -.35 * back + .4 * fwd, y: .25 * (back + fwd), z: 0 }; P.root.ry = .35 * Math.max(back, fwd);
        P.armR = { z: -.3 * wipe, x: -1.45 * wipe }; P.foreR = { x: -1.8 * wipe }; P.armL = { z: .3, x: 0 };
        P.efx = (g, c) => { const u = (T1 - .66) / .55; if (u > 0 && u < 1) { const x = c.mouth[0] + (c.ground[0] + c.sc * 7 - c.mouth[0]) * u, y = c.mouth[1] + (c.ground[1] - c.mouth[1]) * u * u - Math.sin(u * PI) * c.sc * 2; dots(g, [[x, y, 1]], c.sc * .6, '#e0f2fe'); }
          if (T1 > 1.2 && T1 < 2.2) { const p = (T1 - 1.2) / 1; g.fillStyle = '#bae6fd'; g.globalAlpha = .8 * (1 - p); g.beginPath(); g.ellipse(c.ground[0] + c.sc * 7, c.ground[1], c.sc * (1 + p * 1.2), c.sc * .45, 0, 0, 7); g.fill(); g.globalAlpha = 1; } }; break; }
      case 'loser': { const s = wave(T1, 1.6); P.armR = { z: -.55 * k, x: -1.95 * k }; P.foreR = { x: -2.3 * k }; P.armL = { z: -.2 * k, x: -1.55 * k }; P.foreL = { x: 0 };
        P.head = { x: -.1 * k, y: 0, z: s * .18 * k }; P.root.x = s * .5 * k; P.root.y = Math.abs(s) * .3;
        P.efx = (g, c) => { if (k > .6) { g.save(); g.fillStyle = '#39ff88'; g.strokeStyle = '#0b0f17'; g.lineWidth = c.sc * .5; g.font = `900 ${Math.round(c.sc * 5)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = k; g.strokeText('L', c.brow[0], c.brow[1]); g.fillText('L', c.brow[0], c.brow[1]); g.restore(); } }; break; }
      case 'yawn': { const st = ease(T1 / .4) * (1 - ease((T1 - 1.2) / .3)), pat = env(T1 - 1.3, 1.1, .2); P.armL = { z: 2.8 * st + .15 * (1 - st), x: 0 }; P.armR = { z: -2.8 * st - .15 * (1 - st), x: 0 }; P.foreL.x = P.foreR.x = -.2 * st;
        P.head = { x: -.4 * st + .05 * pat, y: .1 * pat, z: 0 }; P.torso.x = -.12 * st; P.root.y = .4 * st;
        if (pat) { P.armR = { z: -.35 * pat, x: -1.55 * pat }; P.foreR = { x: -2.1 * pat + .2 * Math.abs(wave(T1, 4)) }; }
        P.efx = (g, c) => { if (pat > .3) { g.fillStyle = '#fff'; g.globalAlpha = pat; g.font = `800 ${Math.round(c.sc * 2.2)}px Arial`; g.textAlign = 'center'; g.fillText('EZ', c.top[0] + c.sc * 5, c.top[1] - Math.abs(wave(T1, 1)) * c.sc); g.globalAlpha = 1; } }; break; }
      case 'chicken': { const f = Math.abs(wave(T1, 3)), peck = Math.max(0, wave(T1, 1.5)); P.armL = { z: .35 + .9 * f, x: -.25 }; P.armR = { z: -.35 - .9 * f, x: -.25 }; P.foreL = { x: -2.5 }; P.foreR = { x: -2.5 };
        P.head = { x: .45 * peck, y: 0, z: 0 }; P.torso.x = .15 + .1 * peck; P.legL.x = -.35 * Math.max(0, wave(T1, 1.5)); P.legR.x = -.35 * Math.max(0, -wave(T1, 1.5)); P.root.y = f * .4; P.root.ry = wave(T1, .6) * .3;
        P.efx = (g, c) => { const pts = []; for (let i = 0; i < 4; i++) { const p = (T1 * .9 + i / 4) % 1; pts.push([c.top[0] + (rnd(i) - .5) * c.sc * 10, c.top[1] + c.sc * 4 + p * c.sc * 12, 1 - p]); } g.fillStyle = '#fff'; for (const [x, y, a] of pts) { g.globalAlpha = a; g.save(); g.translate(x, y); g.rotate(Math.sin(T1 * 4 + x) * .8); g.fillRect(-c.sc * .9, -c.sc * .25, c.sc * 1.8, c.sc * .5); g.restore(); } g.globalAlpha = 1; }; break; }
      case 'hear': { const s = wave(T1, .9); P.armR = { z: -1.75 * k, x: -.35 * k }; P.foreR = { x: -1.95 * k }; P.armL = { z: .9 * k, x: -.5 * k }; P.foreL = { x: -.4 * k };
        P.head = { x: -.05, y: -.35 * k, z: -.22 * k }; P.torso.z = -.12 * k; P.root.ry = .3 * k; P.root.x = -.6 * k + s * .2;
        P.efx = (g, c) => { if (k > .6) { g.fillStyle = '#fff'; g.font = `800 ${Math.round(c.sc * 3)}px Arial`; g.textAlign = 'center'; g.globalAlpha = Math.abs(Math.sin(T1 * 2.5)); g.fillText('?', c.top[0] - c.sc * 6, c.top[1] - c.sc); g.globalAlpha = 1; } }; break; }
      // Dec 20: new emotes. Original moves, cartoon style. Names and gestures are our own (no real meme characters).
      case 'six7': { const s = wave(T1, 2); P.armL = { z: .3 * k, x: -.55 * k }; P.armR = { z: -.3 * k, x: -.55 * k }; P.foreL = { x: (-1.25 - .55 * s) * k }; P.foreR = { x: (-1.25 + .55 * s) * k }; P.head = { x: .05, y: .1 * s, z: -.08 * s }; P.root.y = Math.abs(s) * .3; P.torso.z = .05 * s;
        P.efx = (g, c) => { if (k < .6) return; g.font = `900 ${Math.round(c.sc * 3)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = c.sc * .45; g.strokeStyle = '#0b0f17';
          [['6', c.handR, s > 0], ['7', c.handL, s < 0]].forEach(([d, h, up]) => { g.globalAlpha = up ? 1 : .45; g.fillStyle = up ? '#fde047' : '#fff'; g.strokeText(d, h[0], h[1] - c.sc * 3.2); g.fillText(d, h[0], h[1] - c.sc * 3.2); }); g.globalAlpha = 1; }; break; }
      case 'sign67': { const up = ease(T1 / .4), b = Math.abs(wave(T1, 1.6)); P.armL = { z: 2.75 * up + .12 * (1 - up), x: -.25 * up }; P.armR = { z: -2.75 * up - .12 * (1 - up), x: -.25 * up }; P.foreL = { x: -.35 * up }; P.foreR = { x: -.35 * up }; P.root.y = b * 1.2 * up; P.head = { x: -.25 * up, y: 0, z: wave(T1, .8) * .1 };
        P.efx = (g, c) => { if (up < .3) return; const x = (c.handL[0] + c.handR[0]) / 2, y = Math.min(c.handL[1], c.handR[1]) - c.sc * 4.2 + (1 - up) * c.sc * 6, w = c.sc * 9.5, h = c.sc * 6, tilt = wave(T1, .8) * .06;
          g.save(); g.translate(x, y); g.rotate(tilt); g.globalAlpha = up;
          g.fillStyle = '#8b5a2b'; g.fillRect(-c.sc * .35, h * .2, c.sc * .7, c.sc * 4.5);
          const gl = g.createRadialGradient(0, 0, 0, 0, 0, w); gl.addColorStop(0, 'rgba(253,224,71,.55)'); gl.addColorStop(1, 'rgba(253,224,71,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, w * (1 + b * .15), 0, 7); g.fill();
          g.fillStyle = '#f5b301'; g.fillRect(-w / 2 - c.sc * .5, -h / 2 - c.sc * .5, w + c.sc, h + c.sc); g.fillStyle = '#fffbeb'; g.fillRect(-w / 2, -h / 2, w, h);
          g.fillStyle = '#0b0f17'; g.font = `900 ${Math.round(h * .85)}px "Barlow Condensed",Arial Narrow,Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('67', 0, h * .06);
          g.restore(); for (let i = 0; i < 4; i++) star(g, x + Math.cos(T1 * 2 + i * 1.6) * w * .8, y + Math.sin(T1 * 2 + i * 1.6) * h * .9, c.sc * (.6 + .4 * Math.abs(Math.sin(T1 * 5 + i))), i % 2 ? '#fde047' : '#fff'); }; break; }
      case 'dab': { const d = env(T1 - .25, .9, .15) + env(T1 - 1.45, .9, .15); P.armR = { z: -.2 - 2 * d, x: -.3 * d }; P.foreR = { x: 0 }; P.armL = { z: .2 - .8 * d, x: -1.35 * d }; P.foreL = { x: -1.7 * d }; P.head = { x: .55 * d, y: .45 * d, z: .25 * d }; P.torso.z = -.12 * d; break; }
      case 'swing': { const s = wave(T1, 2.2), c2 = Math.cos(T1 * 2.2 * 2 * PI); P.armL = { z: .3 + .4 * s, x: .55 * c2 }; P.armR = { z: -.3 + .4 * s, x: .55 * c2 }; P.foreL = { x: 0 }; P.foreR = { x: 0 }; P.root.ry = -.22 * s; P.root.x = -s * .7; P.root.y = Math.abs(s) * .25; P.head.y = .15 * s; break; }
      case 'facepalm': { const f = ease((T1 - .2) / .3); P.armR = { z: -.35 * f, x: -1.6 * f }; P.foreR = { x: -2.25 * f }; P.head = { x: .3 * f, y: .14 * wave(T1, 1.2) * f, z: 0 }; P.torso.x = .12 * f; P.armL = { z: .15, x: 0 }; P.root.y = -.2 * f; break; }
      case 'shrug': { const u = Math.abs(wave(T1, .9)); P.armL = { z: .55 * k, x: -.35 * k, y: -.5 * k }; P.armR = { z: -.55 * k, x: -.35 * k, y: .5 * k }; P.foreL = { x: -1.3 * k }; P.foreR = { x: -1.3 * k }; P.torso.y = 0; P.root.y = u * .55; P.head = { x: 0, y: 0, z: .22 * k };
        P.efx = (g, c) => { if (k > .7) { g.fillStyle = '#fff'; g.font = `800 ${Math.round(c.sc * 2.4)}px Arial`; g.textAlign = 'center'; g.fillText('¯\\_(ツ)_/¯', c.top[0], c.top[1] - c.sc * 1.5 - u * c.sc); } }; break; }
      case 'kiss': { const blow = ease((T1 - 1) / .25); const at = env(T1 - .2, .95, .2); P.armR = { z: -.35 * at - 1.2 * blow * (1 - ease((T1 - 2) / .4)), x: -1.55 * at - .6 * blow * (1 - ease((T1 - 2) / .4)) }; P.foreR = { x: -2.1 * at }; P.head = { x: -.1 * blow, y: .2, z: .1 * at }; P.root.ry = .2;
        P.efx = (g, c) => { if (T1 > 1) for (let i = 0; i < 4; i++) { const p = Math.min(1, (T1 - 1 - i * .18) / 1.2); if (p <= 0) continue; g.globalAlpha = 1 - p; g.fillStyle = i % 2 ? '#fb7185' : '#f43f5e'; g.font = `${Math.round(c.sc * (2 + p * 2))}px Arial`; g.textAlign = 'center'; g.fillText('❤', c.mouth[0] + p * c.sc * (10 + i * 2), c.mouth[1] - p * c.sc * (3 + i * 1.5)); } g.globalAlpha = 1; }; break; }
      case 'flex': { const p = Math.abs(wave(T1, 1.1)); P.armL = { z: 1.45 * k, x: -.15 }; P.armR = { z: -1.45 * k, x: -.15 }; P.foreL = { x: (-1.6 - .4 * p) * k }; P.foreR = { x: (-1.6 - .4 * p) * k }; P.torso.x = -.1 * k; P.head = { x: -.15 * k, y: .2 * wave(T1, .55), z: 0 }; P.root.y = -.4 * k + p * .3;
        P.efx = (g, c) => { if (p > .8) { star(g, c.handL[0] + c.sc * 2, c.handL[1] - c.sc * 2, c.sc * 1.2, '#fde047'); star(g, c.handR[0] - c.sc * 2, c.handR[1] - c.sc * 2, c.sc * 1.2, '#fde047'); } }; break; }
      case 'rain': { const f = Math.max(0, wave(T1, 2.5)); P.armR = { z: -.5 * k, x: (-1.3 - .5 * f) * k }; P.foreR = { x: (-.9 + .7 * f) * k }; P.armL = { z: .35 * k, x: -.9 * k }; P.foreL = { x: -1.1 * k }; P.head = { x: -.2, y: .15, z: 0 }; P.root.y = .3 * Math.abs(wave(T1, 1.2));
        P.efx = (g, c) => { for (let i = 0; i < 9; i++) { const p = (T1 * .7 + rnd(i)) % 1; const x = c.W * (.12 + .76 * rnd(i + 7)), y = c.H * (p * .85); g.save(); g.translate(x + Math.sin(p * 9 + i) * c.sc * 1.5, y); g.rotate(Math.sin(p * 7 + i)); g.globalAlpha = k * Math.min(1, (1 - p) * 3); g.fillStyle = '#22c55e'; g.fillRect(-c.sc * 1.4, -c.sc * .7, c.sc * 2.8, c.sc * 1.4); g.fillStyle = '#14532d'; g.font = `800 ${Math.round(c.sc)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 0); g.restore(); } g.globalAlpha = 1; }; break; }
      case 'salute': P.armR = { z: -1.25 * k, x: -.75 * k }; P.foreR = { x: -2.2 * k }; P.armL = { z: .06, x: 0 }; P.foreL = { x: 0 }; P.legL = { x: 0, z: .02 }; P.legR = { x: 0, z: -.02 }; P.head = { x: -.12 * k, y: 0, z: 0 }; P.torso.x = -.05 * k; P.root.y = .15 * k; break;
      case 'rage': { const st = Math.max(0, wave(T1, 2.2)), st2 = Math.max(0, -wave(T1, 2.2)); P.legL = { x: -.6 * st, z: .05 }; P.legR = { x: -.6 * st2, z: -.05 }; P.root.y = (st + st2) * .4; P.armL = { z: .4, x: -.3 + .3 * wave(T1, 6) }; P.armR = { z: -.4, x: -.3 - .3 * wave(T1, 6) }; P.foreL = { x: -1.6 }; P.foreR = { x: -1.6 }; P.head = { x: .25 * k, y: wave(T1, 5) * .08, z: 0 }; P.torso.x = .15 * k;
        P.efx = (g, c) => { for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const p = (T1 * 1.4 + i / 3) % 1; dots(g, [[c.top[0] + sd * c.sc * (3 + p * 3), c.top[1] + c.sc * 1.5 - p * c.sc * 4, (1 - p) * .8]], c.sc * (.6 + p * .9), '#e2e8f0'); } g.fillStyle = 'rgba(239,68,68,.25)'; g.beginPath(); g.arc(c.top[0], c.top[1] + c.sc * 4, c.sc * 4.5, 0, 7); g.fill(); }; break; }
      case 'bow': { const b = env(T1 - .2, 2, .4); P.torso.x = .8 * b; P.head = { x: .25 * b, y: 0, z: 0 }; P.armR = { z: -.25 * b, x: -.9 * b }; P.foreR = { x: -1.4 * b }; P.armL = { z: 1.3 * b, x: 0 }; P.foreL = { x: -.2 }; P.root.y = -.2 * b; P.legL.x = .15 * b; P.legR.x = .15 * b; break; }
      case 'scared': { const j = wave(T1, 9) * .07; P.armL = { z: .55 * k, x: -1.6 * k }; P.armR = { z: -.55 * k, x: -1.6 * k }; P.foreL = { x: -1.9 * k }; P.foreR = { x: -1.9 * k }; P.root.x = j * 4; P.root.y = T1 < .3 ? Math.sin(T1 / .3 * PI) * 2 : 0; P.head = { x: -.25 * k, y: j * 2, z: 0 }; P.torso.x = -.15 * k; P.legL.z = .15 * k; P.legR.z = -.15 * k;
        P.efx = (g, c) => { if (k > .5) { g.fillStyle = '#fde047'; g.strokeStyle = '#0b0f17'; g.lineWidth = c.sc * .35; g.font = `900 ${Math.round(c.sc * 3.6)}px Arial`; g.textAlign = 'center'; const y = c.top[1] - c.sc * 1.5 + j * c.sc * 10; g.strokeText('!!', c.top[0] + c.sc * 5, y); g.fillText('!!', c.top[0] + c.sc * 5, y); } }; break; }
      case 'think': { P.armR = { z: -.3 * k, x: -1.25 * k }; P.foreR = { x: -1.95 * k }; P.armL = { z: -.25 * k, x: -.8 * k }; P.foreL = { x: -1.4 * k }; P.head = { x: -.1 * k, y: .2 * k, z: .2 * k + .05 * wave(T1, 1.5) }; P.root.y = 0;
        P.efx = (g, c) => { if (k > .7) { const x = c.top[0] + c.sc * 5, y = c.top[1] - c.sc * 2; [[.3, 0], [.5, .6], [.8, 1.4]].forEach(([r, d], i) => { if (T1 > .4 + i * .25) dots(g, [[c.top[0] + c.sc * (2 + d * 2), c.top[1] + c.sc * (1 - d * 2), .95]], c.sc * r, '#fff'); });
          if (T1 > 1.2) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + c.sc * 2, y - c.sc * 2, c.sc * 3.6, c.sc * 2.4, 0, 0, 7); g.fill(); g.fillStyle = '#0b0f17'; g.font = `900 ${Math.round(c.sc * 2.6)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x + c.sc * 2, y - c.sc * 2); } } }; break; }
      case 'sus': { P.root.ry = .45 * k; P.head = { x: .05, y: -.7 * k, z: .15 * k }; P.armL = { z: .7 * k, x: .1 }; P.foreL = { x: -1.3 * k }; P.armR = { z: -.7 * k, x: .1 }; P.foreR = { x: -1.3 * k }; P.torso.z = .08 * k; P.root.x = wave(T1, .7) * .4;
        P.efx = (g, c) => { if (k > .7) { g.fillStyle = '#f87171'; g.font = `italic 900 ${Math.round(c.sc * 2.4)}px Arial`; g.textAlign = 'center'; g.globalAlpha = .6 + .4 * Math.abs(Math.sin(T1 * 2)); g.fillText('sus…', c.top[0] - c.sc * 5, c.top[1] - c.sc); g.globalAlpha = 1; } }; break; }
      case 'micdrop': { const hold = T1 < 1.1, cr = ease((T1 - 1.2) / .3); P.armR = hold ? { z: -.4 * k, x: -1.45 * k } : { z: -.4 * (1 - cr), x: -1.45 * (1 - cr) }; P.foreR = { x: hold ? -.2 : 0 }; P.armL = { z: .15 + .5 * cr, x: 0 }; P.foreL = { x: -1.3 * cr }; P.head = { x: -.2 * cr, y: .3 * cr, z: 0 }; P.root.ry = -.2 * cr;
        P.efx = (g, c) => { const h = c.handR, fall = Math.max(0, T1 - 1.1), y = h[1] - c.sc * 1.5 + Math.min(c.ground[1] - h[1], fall * fall * c.sc * 60), x = h[0];
          g.save(); g.translate(x, y); g.rotate(fall * 6); g.fillStyle = '#1f2937'; g.fillRect(-c.sc * .4, 0, c.sc * .8, c.sc * 3); g.fillStyle = '#94a3b8'; g.beginPath(); g.arc(0, -c.sc * .2, c.sc * 1.1, 0, 7); g.fill(); g.restore();
          if (fall > .25 && fall < .8) { arcs(g, x, c.ground[1], c.sc * 1.6, T1, -PI / 2, '#fde68a'); g.fillStyle = '#fff'; g.font = `900 ${Math.round(c.sc * 2.4)}px Arial`; g.textAlign = 'center'; g.globalAlpha = 1 - (fall - .25) / .55; g.fillText('BOOM', x, c.ground[1] - c.sc * 4); g.globalAlpha = 1; } }; break; }
      case 'cook': { const a = T1 * PI * 3; P.armR = { z: -.3 * k, x: (-1.05 + .18 * Math.cos(a)) * k }; P.foreR = { x: (-.8 + .25 * Math.sin(a)) * k }; P.armL = { z: .3 * k, x: -.7 * k }; P.foreL = { x: -.7 * k }; P.head = { x: .3 * k, y: .1 * Math.sin(a / 3), z: 0 }; P.torso.x = .12 * k;
        P.efx = (g, c) => { const cx = (c.handR[0] + c.handL[0]) / 2, cy = Math.max(c.handR[1], c.handL[1]) + c.sc * 1.5; g.fillStyle = '#334155'; g.fillRect(cx - c.sc * 4, cy, c.sc * 8, c.sc * 3); g.fillStyle = '#64748b'; g.fillRect(cx - c.sc * 4.6, cy - c.sc * .5, c.sc * 9.2, c.sc * .8);
          for (let i = 0; i < 3; i++) { const p = (T1 * .8 + i / 3) % 1; g.strokeStyle = `rgba(255,255,255,${(.7 * (1 - p)).toFixed(3)})`; g.lineWidth = c.sc * .4; g.beginPath(); g.moveTo(cx + (i - 1) * c.sc * 2, cy - c.sc); g.quadraticCurveTo(cx + (i - 1) * c.sc * 2 + Math.sin(p * 9) * c.sc, cy - c.sc * (1 + p * 3), cx + (i - 1) * c.sc * 2, cy - c.sc * (1 + p * 6)); g.stroke(); }
          if (T1 > 1.6) { g.fillStyle = '#fde047'; g.font = `${Math.round(c.sc * 2.6)}px Arial`; g.textAlign = 'center'; g.fillText('🔥', c.top[0] + c.sc * 5, c.top[1] - Math.abs(Math.sin(T1 * 3)) * c.sc); } }; break; }
      // Dec 20: new celebrations
      case 'plane': { const s = wave(T1, .7); P.armL = { z: 1.5 * k, x: 0 }; P.armR = { z: -1.5 * k, x: 0 }; P.foreL.x = P.foreR.x = 0; P.root.rz = s * .35 * k; P.root.ry = T1 * 1.6; P.root.x = Math.sin(T1 * 1.6) * 3; P.root.z = Math.cos(T1 * 1.6) * 2; P.torso.x = .15 * k; P.legL.x = -.5 * Math.max(0, wave(T1, 2.4)); P.legR.x = -.5 * Math.max(0, -wave(T1, 2.4)); break; }
      case 'cradle': { const s = wave(T1, .9); P.armL = { z: -.2 * k, x: -1.2 * k }; P.armR = { z: .2 * k, x: -1.2 * k }; P.foreL = { x: -1.1 * k, y: 0 }; P.foreR = { x: -1.1 * k }; P.torso.z = s * .2 * k; P.root.ry = s * .25; P.head = { x: .2 * k, y: s * .15, z: s * .1 }; P.root.y = Math.abs(s) * .3; break; }
      case 'airgtr': { const st = Math.sin(T1 * PI * 7), hb = Math.abs(Math.sin(T1 * PI * 2.4)); P.armL = { z: 1 * k, x: -.7 * k }; P.foreL = { x: -.7 * k }; P.armR = { z: .25 * k, x: -.8 * k }; P.foreR = { x: (-1.1 + .35 * st) * k }; P.head = { x: (.4 * hb - .1) * k, y: 0, z: 0 }; P.torso.x = .15 * hb * k; P.root.y = hb * .5; P.legL.z = .25 * k; P.legR.z = -.25 * k;
        P.efx = (g, c) => { if (k > .6) notes(g, c.top[0] - c.sc * 5, c.top[1] + c.sc * 2, c.sc, T1, '#fde68a'); }; break; }
      case 'boxer': { const p = (T1 * 2.6) % 2, L = p < 1, f = Math.sin((p % 1) * PI); P.armL = { z: .2, x: L ? -1.55 * f - .9 * (1 - f) : -.9 }; P.foreL = { x: L ? -1.5 * (1 - f) : -1.5 }; P.armR = { z: -.2, x: !L ? -1.55 * f - .9 * (1 - f) : -.9 }; P.foreR = { x: !L ? -1.5 * (1 - f) : -1.5 }; P.root.ry = (L ? -1 : 1) * .25 * f; P.root.y = Math.abs(wave(T1, 2.6)) * .5; P.head = { x: .1, y: 0, z: 0 }; P.legL.x = -.25; P.legR.x = .25; break; }
      case 'phone': { P.armR = { z: -1.75 * k, x: -.35 * k }; P.foreR = { x: -1.95 * k }; P.armL = { z: -.3 * k, x: -1.5 * k }; P.foreL = { x: -.1 }; P.head = { x: -.05, y: -.3 * k, z: -.15 * k }; P.root.ry = -.25 * k; P.root.y = Math.abs(wave(T1, 1.4)) * .4;
        P.efx = (g, c) => { if (k > .6 && Math.sin(T1 * 9) > 0) arcs(g, c.handR[0], c.handR[1] - c.sc * 2, c.sc, T1, -PI / 2, '#a5f3fc'); }; break; }
      case 'heli': { const a = T1 * 9; P.armL = { z: 1.57 + Math.sin(a) * 1.3, x: Math.cos(a) * .5 }; P.armR = { z: -1.57 + Math.sin(a + PI) * 1.3, x: Math.cos(a + PI) * .5 }; P.foreL.x = P.foreR.x = 0; P.root.ry = T1 * 2.2; P.root.y = Math.abs(Math.sin(T1 * 2)) * 1.2; P.head.x = -.2; break; }
      case 'salsa': { const s = wave(T1, 1.6), c2 = Math.cos(T1 * 1.6 * 2 * PI); P.root.x = s * 1.2; P.root.rz = -s * .08; P.torso.z = s * .12; P.legL.x = -.4 * Math.max(0, s); P.legR.x = -.4 * Math.max(0, -s); P.armL = { z: 1.2 + .6 * c2, x: -.3 }; P.armR = { z: -1.2 + .6 * c2, x: -.3 }; P.foreL = { x: -.8 }; P.foreR = { x: -.8 }; P.head = { x: -.1, y: -s * .2, z: 0 }; break; }
      case 'surf': { const s = wave(T1, .8); P.root.ry = 1.3 * k; P.root.y = -1.4 * k + s * .4; P.root.rz = s * .18; P.legL = { x: -.5 * k, z: .35 * k }; P.legR = { x: .3 * k, z: -.35 * k }; P.armL = { z: 1.4 * k, x: 0 }; P.armR = { z: -1.4 * k, x: 0 }; P.foreL.x = P.foreR.x = 0; P.torso.x = .25 * k; P.head = { x: -.1, y: -1 * k, z: 0 };
        P.efx = (g, c) => { g.strokeStyle = '#7dd3fc'; g.lineWidth = c.sc * .6; g.globalAlpha = .8 * k; g.beginPath(); for (let x = -12; x <= 12; x += 1) g.lineTo(c.ground[0] + x * c.sc, c.ground[1] + Math.sin(x * .6 + T1 * 5) * c.sc * .8); g.stroke(); g.globalAlpha = 1; }; break; }
      // Dec 21: the loser at the end of a duel: head down, a little rain cloud above
      case 'sad': { const s = wave(T1, .45); P.head = { x: .34 * k, y: s * .22 * k, z: .06 * s }; P.torso.x = .2 * k; P.armL = { z: .04, x: -.12 * k + s * .05 }; P.armR = { z: -.04, x: -.12 * k - s * .05 }; P.foreL.x = P.foreR.x = -.05; P.root.y = -Math.abs(Math.sin(T1 * 1.6)) * .3;
        P.legR.x = -.3 * Math.max(0, wave(T1, .9)) * k;
        P.efx = (g, c) => { const x = c.top[0] + s * c.sc, y = c.top[1] - c.sc * 3.2; g.strokeStyle = '#7dd3fc'; g.lineWidth = c.sc * .35; g.lineCap = 'round';
          for (let i = 0; i < 7; i++) { const p = (T1 * 1.3 + rnd(i)) % 1, dx = (i - 3) * c.sc * 1.3; g.globalAlpha = k * (1 - p) * .9; g.beginPath(); g.moveTo(x + dx, y + c.sc + p * c.sc * 8); g.lineTo(x + dx - c.sc * .2, y + c.sc * 2 + p * c.sc * 8); g.stroke(); }
          g.globalAlpha = k; dots(g, [[x - c.sc * 2.6, y + c.sc * .3, k], [x + c.sc * 2.7, y + c.sc * .3, k]], c.sc * 1.7, '#94a3b8'); dots(g, [[x - c.sc * .8, y - c.sc * .7, k], [x + c.sc * 1.2, y - c.sc * .3, k]], c.sc * 2.1, '#cbd5e1'); g.globalAlpha = k; g.fillStyle = '#94a3b8'; g.fillRect(x - c.sc * 2.6, y + c.sc * .6, c.sc * 5.3, c.sc * 1.4); g.globalAlpha = 1; }; break; }
      case 'boom': { const s = ease(T1 / .3); P.armL = { z: .3 * s, x: -1.9 * s }; P.armR = { z: -.3 * s, x: -1.9 * s }; P.foreL = { x: -1.9 * s }; P.foreR = { x: -1.9 * s }; P.head = { x: 0, y: wave(T1, 3) * .25, z: 0 }; P.root.y = T1 > .3 && T1 < .7 ? 1.5 : 0; break; }
    }
    if (cel === 'ob') obAct(P, hold, t);
    return P;
  }
  const CEL_LEN = { pump: 2.4, shush: 2.2, slide: 2.4, robot: 2.4, flip: 1.4, fireworks: 2.6, lightning: 2.2, heart: 2.4, spin: 1.8, rocketc: 2.4, dragon: 2.6, wave: 2, win: 3,
    laugh: 2.2, thumbs: 2, cool: 2.4, shiver: 2.2, sleep: 2.6, cry: 2.4, point: 2, cross: 2.2, eat: 2.6, clown: 2.4, king: 2.2, ghost: 2.6, faint: 2.6, boom: 2.2, sad: 60,
    baby: 2.6, shake: 2.8, splits: 2.8, spit: 2.4, loser: 2.6, yawn: 2.6, chicken: 2.6, hear: 2.4,
    six7: 2.6, sign67: 3.2, dab: 2.6, swing: 2.6, facepalm: 2.4, shrug: 2.2, kiss: 2.6, flex: 2.6, rain: 2.8, salute: 2.2, rage: 2.6, bow: 2.6, scared: 2.4, think: 2.8, sus: 2.6, micdrop: 2.8, cook: 2.8,
    plane: 3, cradle: 2.6, airgtr: 2.6, boxer: 2.4, phone: 2.4, heli: 2.4, salsa: 2.8, surf: 2.8 };
  // Which body animation goes with each emote
  const EMOTE_POSE = { hi: 'wave', gg: 'thumbs', lol: 'laugh', hot: 'pump', cool: 'cool', cold: 'shiver', shh: 'shush', sleep: 'sleep', cry: 'cry', called: 'point', brick: 'cross', popcorn: 'eat', clown: 'clown', king: 'king', goat: 'win', ghost: 'ghost', skull: 'faint', rocket: 'rocketc', alien: 'robot', crystal: 'heart', starry: 'heart', mind: 'boom',
    baby: 'baby', shake: 'shake', splits: 'splits', spit: 'spit', loser: 'loser', easy: 'yawn', chicken: 'chicken', hear: 'hear',
    sx7: 'six7', sign67: 'sign67', dab: 'dab', swing: 'swing', facepalm: 'facepalm', shrug: 'shrug', kiss: 'kiss', flex: 'flex', rain: 'rain', salute: 'salute', rage: 'rage', bow: 'bow', scared: 'scared', think: 'think', sus: 'sus', micdrop: 'micdrop', cook: 'cook' };

  // ---------- held objects: each one has its own little animation (Dec 7) ----------
  // Sets the arm pose and P.ob: the object's turn (rot), shift from the hand (off, in blocks, y up), size (s),
  // hidden (hide), pulled toward the top of the head (toHead), bites (pizza) and extra effects drawn on top (fx).
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const env = (t, D, r) => Math.min(ease(t / (r || .3)), ease((D - t) / (r || .3)));
  const AT_MOUTH = (P, k) => { P.armL = { z: .4 * k + 2.5 * (1 - k), x: -1.5 * k - .2 * (1 - k) }; P.foreL = { x: -2.05 * k - .25 * (1 - k) }; };
  const IN_FRONT = (P, k) => { P.armL = { z: .25 * k + 2.5 * (1 - k), x: -.95 * k - .2 * (1 - k) }; P.foreL = { x: -.85 * k - .25 * (1 - k) }; };
  const OB_LEN = { flare: 3.6, scarf: 2.6, balloon: 3.2, pizza: 3, guitar: 3.2, trophy: 2.8, comet: 2.8, goldball: 2.8, sparkler: 2.8, orb: 2.8 };
  const notes = (g, x, y, sc, t, col) => { g.fillStyle = col || '#fde68a'; g.font = `800 ${Math.round(sc * 3)}px Arial`; g.textAlign = 'center';
    for (let i = 0; i < 4; i++) { const p = ((t * .7 + i / 4) % 1); g.globalAlpha = Math.sin(p * PI); g.fillText(i % 2 ? '♫' : '♪', x + Math.sin(p * 6 + i) * sc * 2 + (i - 1.5) * sc * 1.5, y - p * sc * 9); } g.globalAlpha = 1; };
  const arcs = (g, x, y, sc, t, dir, col) => { g.strokeStyle = col || '#fff'; g.lineWidth = Math.max(1.5, sc * .35); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const p = (t * 1.8 + i / 3) % 1, r = sc * (1.5 + p * 5); g.globalAlpha = (1 - p) * .9; g.beginPath(); g.arc(x, y, r, dir - .6, dir + .6); g.stroke(); } g.globalAlpha = 1; };
  const dots = (g, pts, r, col) => { g.fillStyle = col; for (const [x, y, a] of pts) { g.globalAlpha = a == null ? 1 : Math.max(0, Math.min(1, a)); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; };
  const star = (g, x, y, r, col, a) => { g.fillStyle = col; g.globalAlpha = a == null ? 1 : a; g.beginPath(); for (let i = 0; i < 10; i++) { const ang = -PI / 2 + i * PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); } g.fill(); g.globalAlpha = 1; };
  const BURST = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'];
  function obAct(P, ob, t) {
    const D = OB_LEN[ob] || 2.6, k = env(t, D, .35), O = P.ob = { rot: 0, off: [0, 0], s: 1 };
    const j = f => Math.abs(Math.sin(t * PI * f));
    switch (ob) {
      case 'flag': { const s = Math.sin(t * PI * 3); P.armL = { z: 2.5 + .35 * s * k, x: -.2 }; O.rot = -.45 * Math.sin(t * PI * 3 - .8) * k; P.root.y = j(3) * .6 * k; P.head.z = -.08 * s * k; break; }
      case 'scarf': P.armL = { z: 2.3, x: -.1 }; P.foreL = { x: -.1 }; O.rot = t * PI * 3.2 * k; O.off = [0, 1.5 * k]; P.root.y = j(3.2) * .8 * k; P.armR = { z: -.4 - .3 * j(3.2) * k, x: 0 }; break;
      case 'foam': { const u = j(2.4); P.armL = { z: 2.1 + .6 * u * k, x: -.1 }; P.foreL = { x: -.9 * (1 - u) * k }; P.root.y = u * 1.4 * k; P.head.x = -.2 * k; P.armR = { z: -.6 * k, x: -.3 * k }; P.foreR = { x: -1.5 * k }; O.fx = (g, c) => { if (u > .85) arcs(g, c.top[0], c.top[1], c.sc, t, -PI / 2, '#fde68a'); }; break; }
      case 'balloon': { const up = t < .7 ? 0 : (t - .7); P.armL = { z: 2.75, x: -.1 }; P.foreL = { x: 0 }; P.head.x = -.2 * Math.min(1, up * 2) * (1 - ease((t - 2.6) / .4));
        if (t > 1.1 && t < 2.6) { P.armR = { z: -2.4 - .3 * Math.sin(t * PI * 4), x: 0 }; P.foreR = { x: 0 }; }
        O.off = [Math.sin(up * 4) * 1.2 * Math.min(1, up), up * up * 9]; O.rot = Math.sin(up * 4) * .2;
        if (t > 2.6) { const g2 = ease((t - 2.6) / .4); O.off = [0, 0]; O.s = g2; O.rot = 0; } break; }
      case 'whistle': { const b = t > .5 && t < 1.9; AT_MOUTH(P, k); O.mouth = k; O.bp = [4, -18]; O.sx = -1; O.mo = [-.4, 0]; P.root.x = b ? wave(t, 8) * .12 : 0; P.head.x = -.1 * k;
        O.fx = (g, c) => { if (b) arcs(g, c.hand[0] + c.sc * 5, c.hand[1] - c.sc * 2.6, c.sc, t, -.3, '#e2e8f0'); }; break; }
      case 'bucket': { IN_FRONT(P, k); const c2 = j(1.8); P.armR = { z: -.35 * k, x: -1.55 * k * c2 }; P.foreR = { x: -2.1 * k * c2 }; P.head.y = .06 * wave(t, 5) * k; O.off = [-1 * k, 0];
        O.fx = (g, c) => { const pts = []; for (let i = 0; i < 5; i++) { const p = (t * 1.3 + i / 5) % 1; pts.push([c.hand[0] + (rnd(i) - .5) * c.sc * 7 * p, c.hand[1] - c.sc * 6 - Math.sin(p * PI) * c.sc * 5, k * (1 - p)]); } dots(g, pts, c.sc * .7, '#fde68a'); }; break; }
      case 'bottle': { AT_MOUTH(P, k); const tip = ease((t - .6) / .4) * (1 - ease((t - 1.9) / .3)); O.rot = (-2.5 + .5 * tip) * k; O.mouth = k; O.bp = [0, -37]; O.mo = [.3, 0]; P.head.x = -.18 * tip; P.torso.x = -.1 * tip;
        O.fx = (g, c) => { if (t > 2 && t < 2.6) { const p = (t - 2) / .6; dots(g, [[c.mouth[0] + c.sc, c.mouth[1] + p * c.sc * 4, 1 - p]], c.sc * .6, '#7dd3fc'); } }; break; }
      case 'mega': { AT_MOUTH(P, k); O.rot = 1.45 * k; O.mouth = k; O.bp = [0, -7]; O.mo = [.8, 0]; P.torso.x = -.08 * k; P.root.y = j(4) * .3 * k;
        O.fx = (g, c) => { if (t > .45 && t < D - .3) arcs(g, c.mouth[0] + c.sc * 7.5, c.mouth[1], c.sc * 1.3, t, 0, '#fff'); }; break; }
      case 'drum': { IN_FRONT(P, k); O.off = [-1.5 * k, -1 * k]; const hit = j(4); P.armR = { z: -.4 * k, x: -1.1 * k - .5 * hit * k }; P.foreR = { x: -.6 * k - .5 * hit * k }; O.rot = -.05 * hit; P.root.y = (1 - hit) * .3 * k; P.head.x = .1 * (1 - hit) * k;
        O.fx = (g, c) => { if (k > .5) { const p = (t * 4) % 1; g.strokeStyle = '#fde68a'; g.lineWidth = c.sc * .4; g.globalAlpha = 1 - p; g.beginPath(); g.ellipse(c.hand[0], c.hand[1] - c.sc * 6, c.sc * (3 + p * 6), c.sc * (1 + p * 2), 0, 0, 7); g.stroke(); g.globalAlpha = 1; } }; break; }
      case 'camera': { const k2 = env(t, D, .4); P.armL = { z: .35 * k2 + 2.5 * (1 - k2), x: -1.7 * k2 - .2 * (1 - k2) }; P.foreL = { x: -1.85 * k2 - .25 * (1 - k2) }; O.mouth = k2; O.bp = [-1, -14]; O.mo = [.3, 2.6]; P.armR = { z: -.4 * k2, x: -1.5 * k2 }; P.foreR = { x: -1.7 * k2 };
        O.fx = (g, c) => { const f = t - 1.2; if (f > 0 && f < .5) { const a = 1 - f / .5; g.fillStyle = `rgba(255,255,255,${(a * .55).toFixed(3)})`; g.fillRect(0, 0, c.W, c.H); star(g, c.hand[0] - c.sc * 1, c.hand[1] - c.sc * 5, c.sc * (2 + f * 8), '#fff', a); } }; break; }
      case 'horn': { AT_MOUTH(P, k); O.rot = 1.05 * k; O.mouth = k; O.bp = [0, 3]; O.mo = [.5, 0]; P.head.x = -.12 * k; P.torso.x = -.1 * k; P.root.x = t > .5 && t < D - .4 ? wave(t, 7) * .1 : 0;
        O.fx = (g, c) => { if (t > .5 && t < D - .4) arcs(g, c.mouth[0] + c.sc * 7, c.mouth[1] - c.sc * 4, c.sc * 1.2, t, -.55, '#fde68a'); }; break; }
      case 'pizza': { AT_MOUTH(P, k); const b1 = t > .9, b2 = t > 1.7; O.bite = (b1 ? 1 : 0) + (b2 ? 1 : 0); O.rot = -2.2 * k; O.mouth = k; O.bp = [0, -33]; O.mo = [.5, 0]; O.s = 1 + .35 * k;
        const nod = Math.max(0, 1 - Math.abs(t - .85) * 6) + Math.max(0, 1 - Math.abs(t - 1.65) * 6); P.head.x = .25 * nod; P.head.y = (b1 ? .05 * wave(t, 4) : 0) * k;
        O.fx = (g, c) => { for (const tb of [.9, 1.7]) { const p = (t - tb) / .7; if (p > 0 && p < 1) { const pts = []; for (let i = 0; i < 4; i++) pts.push([c.mouth[0] + (rnd(i + tb * 10) - .5) * c.sc * 5, c.mouth[1] + p * p * c.sc * 7 + i * c.sc * .5, 1 - p]); dots(g, pts, c.sc * .45, '#fbbf24'); } } }; break; }
      case 'guitar': { const k2 = env(t, D, .4); P.armL = { z: 1.1 * k2 + 2.5 * (1 - k2), x: -.5 * k2 - .2 * (1 - k2) }; P.foreL = { x: -.6 * k2 - .25 * (1 - k2) };
        O.rot = -2.25 * k2; O.belly = k2; O.s = 1 + .45 * k2; const s = Math.sin(t * PI * 6); P.armR = { z: .3 * k2, x: -.75 * k2 }; P.foreR = { x: (-1.15 + .3 * s) * k2 };
        P.head = { x: .12 * Math.abs(Math.sin(t * PI * 2)) * k2, y: .15 * k2, z: .1 * Math.sin(t * PI * 2) * k2 }; P.root.y = Math.abs(Math.sin(t * PI * 2)) * .3 * k2; P.legR.x = -.25 * Math.abs(Math.sin(t * PI * 2)) * k2;
        O.fx = (g, c) => { if (k2 > .6) notes(g, c.top[0] + c.sc * 4, c.top[1] + c.sc * 2, c.sc, t); }; break; }
      case 'duck': { IN_FRONT(P, k); O.off = [-1.6 * k, .5 * k]; const sq = t > .4 && t < D - .3 ? Math.max(0, Math.sin(t * PI * 4)) : 0; O.sy = 1 - sq * .25; O.sx = 1 + sq * .12; P.armR = { z: -.4 * k, x: -1 * k }; P.foreR = { x: -.9 * k }; P.head.z = .15 * k;
        O.fx = (g, c) => { if (sq > .6) { g.fillStyle = '#fff'; g.font = `800 ${Math.round(c.sc * 2.2)}px Arial`; g.textAlign = 'center'; g.globalAlpha = sq; g.fillText('squeak!', c.hand[0], c.hand[1] - c.sc * 8); g.globalAlpha = 1; } }; break; }
      case 'flare': {
        // A firework: light it, it flies off, bursts in colours, then a new one appears in the hand
        const light = env(t, 1.15, .3); IN_FRONT(P, light); O.off = [-1.6 * light, 0];
        P.armR = { z: -.5 * light, x: -1.2 * light }; P.foreR = { x: -.9 * light };
        const fly = Math.max(0, t - 1.1), U = Math.min(1, fly / .7);
        if (t > 1.1) { P.armL = { z: 2.5 + .25 * ease(fly / .3), x: -.1 }; P.foreL = { x: 0 }; P.head.x = -.22 * Math.min(1, fly * 3) * (1 - ease((t - 3) / .4)); O.hide = U >= 1; O.free = U; O.rot = -.5 * U; }
        if (t > 1.8 && t < 3) { const c2 = ease((t - 1.8) / .2); P.armR = { z: -2.6 * c2, x: 0 }; P.armL = { z: 2.6 * c2 + .1, x: 0 }; P.foreL.x = P.foreR.x = 0; P.root.y = Math.abs(Math.sin((t - 1.8) * PI * 2.5)) * 1.6; }
        if (t > 3.1) { O.hide = false; O.free = 0; O.s = ease((t - 3.1) / .4); O.rot = 0; O.off = [0, 0]; }
        O.fx = (g, c) => {
          if (t > .25 && t < 1.2) { const fz = [c.hand[0] + Math.sin(-O.rot) * 0, c.hand[1] - c.sc * 7.5]; for (let i = 0; i < 6; i++) { const a = rnd(i + Math.floor(t * 20)) * PI * 2, r = c.sc * (1 + rnd(i * 3 + Math.floor(t * 20)) * 2.5); dots(g, [[fz[0] + Math.cos(a) * r, fz[1] + Math.sin(a) * r]], c.sc * .35, i % 2 ? '#fde047' : '#fff'); } }
          if (t > 1.1 && U < 1) { const tail = []; for (let i = 0; i < 8; i++) { const u = Math.max(0, U - i * .05); tail.push([c.fly(u)[0], c.fly(u)[1] + c.sc * 3, 1 - i / 8]); } dots(g, tail, c.sc * .8, '#fb923c'); dots(g, tail.slice(0, 4), c.sc * .4, '#fff'); }
          if (t > 1.8 && t < 3.1) { const p = (t - 1.8) / 1.3, B = c.fly(1), r = c.sc * 9 * Math.sqrt(p);
            for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2 + ring * .22, rr = r * (ring ? .55 : 1);
              dots(g, [[B[0] + Math.cos(a) * rr, B[1] + Math.sin(a) * rr + p * p * c.sc * 4, (1 - p) * 1.4]], c.sc * (ring ? .45 : .6), BURST[(i + ring * 3) % BURST.length]); }
            if (p < .15) dots(g, [[B[0], B[1], 1 - p / .15]], c.sc * 3, '#fff'); }
        }; break; }
      case 'goldboot': { const kiss = env(t - .5, 1.2, .3); AT_MOUTH(P, kiss); O.mouth = kiss; O.bp = [-6, -28]; O.mo = [.6, 0]; P.head.x = .1 * kiss; if (t > 1.7) { P.root.y = Math.abs(Math.sin((t - 1.7) * PI * 2)) * .8; P.armL = { z: 2.7, x: -.1 }; P.foreL = { x: 0 }; }
        O.fx = (g, c) => { if (t > 1 && t < 1.9) { const p = (t - 1) / .9; g.fillStyle = '#f43f5e'; g.globalAlpha = 1 - p; g.font = `${Math.round(c.sc * 3)}px Arial`; g.textAlign = 'center'; g.fillText('❤', c.mouth[0] + c.sc * 2, c.mouth[1] - c.sc * 4 - p * c.sc * 5); g.globalAlpha = 1; }
          if (t > 1.8) { const p = ((t - 1.8) * 1.5) % 1; star(g, c.hand[0] + c.sc * 1.5, c.hand[1] - c.sc * 7, c.sc * 1.6 * Math.sin(p * PI), '#fff8d6'); } }; break; }
      case 'sparkler': {
        // Draws loops in the air, with a trail of sparks
        const w = PI * 2 * 1.1, R = 2.4 * k, o = tt => [Math.cos(tt * w) * R, Math.sin(tt * w) * R * .8];
        P.armL = { z: 2.1 + .2 * Math.sin(t * w) * k, x: -.4 * k }; P.foreL = { x: -.4 * k }; O.off = o(t); O.rot = .3 * Math.sin(t * w) * k; P.head.y = .15 * Math.cos(t * w) * k;
        O.fx = (g, c) => { const base = [c.hand[0] - O.off[0] * c.sc, c.hand[1] + O.off[1] * c.sc];
          for (let i = 1; i < 16; i++) { const q = o(t - i * .035); star(g, base[0] + q[0] * c.sc, base[1] - q[1] * c.sc - c.sc * 4.2, c.sc * (.9 - i * .04), i % 3 ? '#fde047' : '#fff', k * (1 - i / 16)); } }; break; }
      case 'orb': { P.armL = { z: 2.5 - .5 * k, x: -.6 * k }; P.foreL = { x: -.6 * k }; O.off = [0, (1.6 + Math.sin(t * PI * 1.5) * .6) * k]; P.head = { x: -.25 * k, y: .2 * k, z: 0 }; P.foreR = { x: -1.2 * k }; P.armR = { z: -.6 * k, x: -.6 * k };
        O.fx = (g, c) => { const cx = c.hand[0], cy = c.hand[1] - c.sc * 2.4, gl = g.createRadialGradient(cx, cy, 0, cx, cy, c.sc * 7); gl.addColorStop(0, `rgba(167,139,250,${(.5 * k).toFixed(3)})`); gl.addColorStop(1, 'rgba(167,139,250,0)'); g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, c.sc * 7, 0, 7); g.fill();
          const pts = []; for (let i = 0; i < 5; i++) { const a = t * 3 + i * PI * 2 / 5; pts.push([cx + Math.cos(a) * c.sc * 6, cy + Math.sin(a) * c.sc * 2, k * (.5 + .5 * Math.sin(a))]); } dots(g, pts, c.sc * .45, '#22d3ee'); }; break; }
      case 'trophy': { const up = j(2.2); P.armL = { z: 2.85, x: 0 }; P.armR = { z: -2.85 * k, x: 0 }; P.foreL = { x: -.5 * (1 - up) * k }; P.foreR = { x: -.5 * (1 - up) * k }; O.toHead = .95 * k; O.off = [0, (1.5 + up * 1.2) * k]; P.root.y = up * 1.4 * k; P.head.x = -.35 * k;
        O.fx = (g, c) => { const pts = []; for (let i = 0; i < 12; i++) { const p = (t * .55 + rnd(i)) % 1; pts.push([c.W * (.1 + .8 * rnd(i + 40)) + Math.sin(p * 8 + i) * c.sc, c.H * (p * .55), k * (1 - p)]); } pts.forEach((q, i) => { g.fillStyle = BURST[i % BURST.length]; g.globalAlpha = q[2]; g.save(); g.translate(q[0], q[1]); g.rotate(t * 4 + i); g.fillRect(-c.sc * .5, -c.sc * .25, c.sc, c.sc * .5); g.restore(); }); g.globalAlpha = 1; }; break; }
      case 'goldball': { const ph = (t % 1.3) / 1.3, air = t < 2.6 ? Math.sin(ph * PI) : 0; P.armL = { z: 2.1 + .3 * (1 - air) * k, x: -.4 * k }; P.foreL = { x: -.6 * k }; O.off = [0, air * 6 * k]; O.rot = t * PI * 2.5 * k * (air > .02 ? 1 : 0); P.head.x = -.4 * air * k;
        O.fx = (g, c) => { if (air > .3) star(g, c.hand[0] - c.sc * 2.5, c.hand[1] - c.sc * 5, c.sc * 1.2 * air, '#fff8d6', air); }; break; }
      case 'wand': { const fl = t < .6 ? ease(t / .6) : t < .85 ? 1 - 1.6 * ease((t - .6) / .25) : -.6 + .6 * ease((t - 1.8) / .6); P.armL = { z: 2.5 + .45 * fl, x: -.2 - .3 * fl }; O.rot = .5 * fl; P.root.y = t > .6 && t < 1 ? .6 : 0;
        O.fx = (g, c) => { if (t > .7 && t < 2.2) { const p = (t - .7) / 1.5; for (let i = 0; i < 10; i++) { const q = Math.min(1, p * 1.6 - i * .04); if (q <= 0) continue; const a = -2.6 + i * .18; star(g, c.tip[0] + Math.cos(a) * q * c.sc * 12, c.tip[1] + Math.sin(a) * q * c.sc * 9 + q * q * c.sc * 7, c.sc * (1.1 + rnd(i) * .9), i % 3 ? '#fde047' : '#fff', 1 - p); } } }; break; }
      case 'comet': { const fly = t > .5 && t < 2.3 ? Math.sin((t - .5) / 1.8 * PI) : 0; P.armL = { z: 2.5 + .3 * (t < .5 ? -ease(t / .5) : 0), x: -.3 }; O.off = [0, fly * 7]; O.rot = fly ? (t - .5) * 6 : 0; P.head.x = -.22 * fly;
        O.fx = (g, c) => { if (fly > .05) { const up = t < 1.4; const tail = []; for (let i = 1; i < 9; i++) tail.push([c.hand[0] + Math.sin(i) * c.sc * .5, c.hand[1] - c.sc * 3 + (up ? 1 : -1) * i * c.sc * 1.1, 1 - i / 9]); dots(g, tail, c.sc * 1, '#f97316'); dots(g, tail.slice(0, 4), c.sc * .55, '#fde047'); } }; break; }
    }
  }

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
    let s = A.holdSvg(ob, l, 96).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    if (ob === 'scarf') s = s.replace(/(<svg[^>]*>)([\s\S]*)(<\/svg>)/, '$1<g transform="translate(0,-40)">$2</g>$3'); // held by its end, all of it above the hand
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
    const root = mul(T(R.x, 12 + R.y, R.z), mul(RY(R.ry), mul(RX(R.rx), mul(RZ(R.rz || 0), T(0, -12, 0)))));
    const torso = mul(root, joint(0, 10.4, 0, P.torso));
    const N = {
      hips: mul(root, T(0, 9.9, 0)), torso,
      head: mul(torso, joint(0, 7.8, 0, P.head)),
      armL: mul(torso, joint(5.15, 6.2, 0, P.armL)), armR: mul(torso, joint(-5.15, 6.2, 0, P.armR)),
      legL: mul(root, joint(1.85, 9.6, 0, P.legL)), legR: mul(root, joint(-1.85, 9.6, 0, P.legR)),
    };
    N.foreL = mul(N.armL, joint(0, -3, 0, P.foreL)); N.foreR = mul(N.armR, joint(0, -3, 0, P.foreR));
    // Dec 20: parts that move by themselves (ears, tails, capes, propellers...), on a clock that never restarts
    const ck = o.ck || 0;
    for (const [n, par, pv, rot] of M.NODES || []) if (N[par]) N[n] = mul(N[par], joint(pv[0], pv[1], pv[2], rot(ck) || {}));
    const proj = p => [view.cx + p[0] * view.sc, view.cy - p[1] * view.sc, p[2]];
    // Something behind the avatar (the General's flag)
    { const C = COSTUME[l.of]; if (C && C.back) C.back(g, view, ck); }
    // ground: frame ring + soft shadow (stays on the ground)
    const ring = (r, z) => { const pts = []; for (let a = 0; a < 2 * PI; a += PI / 18) pts.push(proj(ap(V, Math.cos(a) * r, 0, Math.sin(a) * r * z))); return pts; };
    if (!o.noGround) {
      const sh = ring(5.5 - Math.min(3, Math.max(0, R.y) * .25), 1);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); sh.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill();
      if (FRC[l.fr]) { const r2 = ring(7, 1); g.strokeStyle = FRC[l.fr]; g.lineWidth = Math.max(1.5, view.sc * .35); g.globalAlpha = .9; g.beginPath(); r2.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke(); g.globalAlpha = 1;
        frameDeco(g, l.fr, a => proj(ap(V, Math.cos(a) * 7, 0, Math.sin(a) * 7)), view.sc, ck, false); }
    }
    const L = [-.45, .75, .55], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
    const list = [];
    for (const b of M.B) {
      if (!N[b.node]) continue;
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
        list.push({ z: (p0[2] + p2[2]) / 2 + (b.up || 0), p: [p0, p1, p2, p3].map(proj), f: b.faces[fn] || b.all, all: b.all, lit });
      }
    }
    let fx = null;
    if (M.hold) {
      const img = sprite(M.hold, l), O = P.ob || {};
      if (img) {
        const hp = ap(V, ...ap(N.foreL, 0, -4.3, 0)), grip = proj(hp), sc = view.sc;
        const top = proj(ap(V, ...ap(N.head, 0, 8, 0))), mouth = proj(ap(V, ...ap(N.head, 0, 1.8, 3.6)));
        // A thrown firework: from the hand, up and over the head to the free side of the picture
        const W = o.W || view.cx * 2, H = o.H || view.cy;
        const fly = u => { const ex = Math.max(W * .14, top[0] - sc * 9), ey = Math.max(H * .14, top[1] - sc * 7); const uy = Math.min(1, u * 1.7), ux = Math.max(0, (u - .45) / .55); return [grip[0] + (ex - grip[0]) * ux * (2 - ux), Math.min(grip[1] + (ey - grip[1] + sc * 4) * uy * (2 - uy), grip[1] + (ey - grip[1] + sc * 4) - sc * 4 * Math.sin(ux * PI / 2))]; };
        let at = grip;
        if (O.toHead) at = [grip[0] + (top[0] - grip[0]) * O.toHead, grip[1] + (top[1] + 3 * sc - grip[1]) * O.toHead];
        // Guitar: its body rests on the belly, the neck goes out to the hand
        if (O.belly) { const b = proj(ap(V, ...ap(N.torso, -.4, 1.4, 2.3))), r = O.rot || 0, R = 9 * (O.s || 1) * .6 * sc, q = O.belly; at = [grip[0] + (b[0] - Math.sin(r) * R - grip[0]) * q, grip[1] + (b[1] + Math.cos(r) * R - grip[1]) * q]; }
        // Things put to the mouth (whistle, bottle, pizza...): the right point of the object (bp, in its drawing) goes to the mouth
        if (O.mouth) { const S = 9 * (O.s || 1) * sc / 64, r = O.rot || 0, bx = O.bp[0] * S * (O.sx || 1), by = O.bp[1] * S * (O.sy || 1), mo = O.mo || [0, 0];
          const tx = mouth[0] + mo[0] * sc - (bx * Math.cos(r) - by * Math.sin(r)), ty = mouth[1] - mo[1] * sc - (bx * Math.sin(r) + by * Math.cos(r)); at = [at[0] + (tx - at[0]) * O.mouth, at[1] + (ty - at[1]) * O.mouth]; }
        if (O.off) at = [at[0] + O.off[0] * sc, at[1] - O.off[1] * sc];
        if (O.free) at = fly(O.free);
        if (!O.hide && (O.s == null || O.s > .01)) list.push({ z: O.belly || O.mouth > .3 ? 1e9 : hp[2] + .5, img: O.bite ? bitten(img, M.hold, O.bite) : img, at, rot: O.rot || 0, k: O.s == null ? 1 : O.s, sx: O.sx || 1, sy: O.sy || 1 });
        if (O.fx) { const ang = O.rot || 0, tip = [at[0] + Math.sin(ang) * 8 * sc, at[1] - Math.cos(ang) * 8 * sc]; fx = () => O.fx(g, { hand: at, grip, top, mouth, tip, fly, sc, W, H }); }
      }
    }
    list.sort((a, b) => a.z - b.z);
    g.lineJoin = 'round';
    for (const it of list) {
      if (it.img) { const s = 9 * view.sc * it.k; g.save(); g.translate(it.at[0], it.at[1]); if (it.rot) g.rotate(it.rot); if (it.sx !== 1 || it.sy !== 1) g.scale(it.sx, it.sy); g.drawImage(it.img, -s / 2, -s * .86, s, s); g.restore(); continue; }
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
    if (fx) { g.save(); fx(); g.restore(); }
    // Emote effects (Dec 16): points on the face, hands and ground for tears, spit, the L...
    if (P.efx) {
      const hd = (x, y, z) => proj(ap(V, ...ap(N.head, x, y, z)));
      const c = { sc: view.sc, top: hd(0, 8, 0), mouth: hd(0, 1.8, 3.7), nose: hd(0, 2.9, 3.8), brow: hd(0, 6, 3.7), eyeL: hd(1.5, 3.5, 3.7), eyeR: hd(-1.5, 3.5, 3.7),
        ground: proj(ap(V, R.x, 0, R.z + 1.5)), handR: proj(ap(V, ...ap(N.foreR, 0, -4.3, 0))), handL: proj(ap(V, ...ap(N.foreL, 0, -4.3, 0))), W: o.W || view.cx * 2, H: o.H || view.cy };
      g.save(); try { P.efx(g, c); } catch (e) {} g.restore();
    }
    // Dec 20: glasses, jewellery, hats and costumes that sparkle, blink or glow
    if (M.fxOn) {
      const at = (n, x, y, z) => N[n] ? proj(ap(V, ...ap(N[n], x, y, z))) : null;
      const hc = at('head', 0, 3.7, 0), hf = at('head', 0, 3.7, 4), tc = at('torso', 0, 3.5, 0), tf = at('torso', 0, 3.5, 4);
      g.save(); try { accFx(g, M, { at, sc: view.sc, ck, faceOn: hf[2] - hc[2] > 1.2, chestOn: tf[2] - tc[2] > 1.2, W: o.W || view.cx * 2, H: o.H || view.cy }); } catch (e) {} g.restore();
    }
  }
  // Little moving effects drawn over the avatar (they need no extra boxes, so they cost almost nothing)
  const twinkle = (g, p, r, ck, ph, col) => { if (!p) return; const a = Math.max(0, Math.sin(ck * 3 + ph)); if (a < .05) return; star(g, p[0], p[1], r * a, col || '#fff', a); };
  function accFx(g, M, c) {
    const l = M.l, ck = c.ck, sc = c.sc, at = c.at;
    const eyeL = at('head', 1.5, 3.5, 3.7), eyeR = at('head', -1.5, 3.5, 3.7);
    if (c.faceOn) switch (l.ey) {
      case 'laser': { const a = .55 + .45 * Math.abs(Math.sin(ck * 7)); for (const e of [eyeL, eyeR]) { const gl = g.createRadialGradient(e[0], e[1], 0, e[0], e[1], sc * 2.4); gl.addColorStop(0, `rgba(255,80,80,${a})`); gl.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gl; g.beginPath(); g.arc(e[0], e[1], sc * 2.4, 0, 7); g.fill(); }
        if (Math.sin(ck * 1.3) > .6) { g.strokeStyle = 'rgba(255,60,60,.85)'; g.lineWidth = sc * .5; g.lineCap = 'round'; const d = [eyeL[0] - c.at('head', 0, 3.5, 0)[0], 0]; for (const e of [eyeL, eyeR]) { g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(e[0] + (d[0] >= 0 ? 1 : -1) * sc * 14, e[1] + sc * 3); g.stroke(); } } break; }
      case 'googly': { const w = ck * 5; for (const [e, ph] of [[eyeL, 0], [eyeR, 1.7]]) dots(g, [[e[0] + Math.sin(w + ph) * sc * .5, e[1] + Math.abs(Math.cos(w * .7 + ph)) * sc * .5, 1]], sc * .55, '#111827'); break; }
      case 'heartgl': { const p = (ck * .6) % 1; g.fillStyle = '#fb7185'; g.globalAlpha = 1 - p; g.font = `${Math.round(sc * 1.8)}px Arial`; g.textAlign = 'center'; g.fillText('❤', eyeR[0] - sc * 2, eyeR[1] - sc * 3 - p * sc * 5); g.globalAlpha = 1; break; }
      case 'stargl': twinkle(g, [eyeL[0] + sc * 1.4, eyeL[1] - sc * 1.2], sc * .9, ck, 0, '#fff8d6'); twinkle(g, [eyeR[0] - sc * 1.4, eyeR[1] - sc * 1.2], sc * .9, ck, 2); break;
      case 'cyber': { const u = (Math.sin(ck * 2.4) + 1) / 2; dots(g, [[eyeR[0] + (eyeL[0] - eyeR[0]) * (u * 1.5 - .25), eyeL[1], 1]], sc * .55, '#a5f3fc'); break; }
      case 'pixel': twinkle(g, [eyeL[0] + sc, eyeL[1] - sc * .6], sc * .8, ck * .7, 0); break;
      case 'monocle': twinkle(g, [eyeL[0] + sc * .8, eyeL[1] - sc * .8], sc * .7, ck * .6, 1); break;
    }
    switch (l.hd) {
      case 'antenna': for (const n of ['antL', 'antR']) { const p = at(n, 0, 2.9, 0), a = .4 + .6 * Math.abs(Math.sin(ck * 2.5 + (n === 'antL' ? 0 : 1.4))); const gl = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], sc * 1.8); gl.addColorStop(0, `rgba(190,242,100,${a})`); gl.addColorStop(1, 'rgba(190,242,100,0)'); g.fillStyle = gl; g.beginPath(); g.arc(p[0], p[1], sc * 1.8, 0, 7); g.fill(); } break;
      case 'unicorn': { const tip = at('head', 0, 12.6, 2.8); for (let i = 0; i < 3; i++) twinkle(g, [tip[0] + Math.sin(ck + i * 2) * sc * 2, tip[1] + Math.cos(ck * .8 + i) * sc * 1.6], sc * .8, ck, i * 2, ['#f9a8d4', '#a5f3fc', '#fde68a'][i]); break; }
      case 'wizard': { const tip = at('head', 0, 14, -1.8); for (let i = 0; i < 3; i++) twinkle(g, [tip[0] + (i - 1) * sc * 3, tip[1] + (i % 2) * sc * 2], sc * .9, ck, i * 2.1, '#fde047'); break; }
      case 'phones': notes(g, at('head', 4.2, 5, 0)[0], at('head', 4.2, 5, 0)[1], sc * .7, ck, '#a5f3fc'); break;
      case 'crown': twinkle(g, at('head', 0, 9.9, 2.3), sc * .8, ck * .8, 0); break;
    }
    switch (l.nk) {
      case 'icechain': case 'bling': case 'cuban': if (c.chestOn) { twinkle(g, at('torso', -.5, 4.2, 2.5), sc * .9, ck, 0); twinkle(g, at('torso', 1.2, 5.6, 2.3), sc * .6, ck, 2.4); } break;
      case 'studs': case 'grillz': if (c.faceOn) twinkle(g, l.nk === 'studs' ? at('head', 3.8, 2.2, .6) : at('head', -.6, .9, 3.7), sc * .7, ck, 1); break;
      case 'watch': twinkle(g, at('foreL', 0, -3.05, 1.4), sc * .7, ck * .8, .5); break;
      case 'medal': if (c.chestOn) twinkle(g, at('medal', .4, -.6, .4), sc * .7, ck, 1); break;
    }
    const C = COSTUME[l.of];
    if (C) {
      if (C.sparkle) for (let i = 0; i < 5; i++) { const p = at('torso', Math.sin(i * 2.3) * 3.5, 1 + i * 1.4, 2.6); twinkle(g, p, sc * .8, ck, i * 1.3, i % 2 ? C.sparkle : '#fff'); }
      if (C.shine && c.chestOn) C.shine.forEach((q, i) => twinkle(g, at(...q), sc * .9, ck * .8, i * 1.7, i % 2 ? '#fff' : '#fff3c4'));
      if (C.blink) { const p = at(C.blink, 0, 2, 0); if (Math.sin(ck * 5) > 0) { const gl = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], sc * 1.6); gl.addColorStop(0, 'rgba(255,90,90,.9)'); gl.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gl; g.beginPath(); g.arc(p[0], p[1], sc * 1.6, 0, 7); g.fill(); } }
      if (l.of === 'astro' && c.chestOn) { const p = at('torso', -1.5, 5.4, 2.1); if (Math.sin(ck * 4) > 0) dots(g, [[p[0], p[1], 1]], sc * .45, '#fef08a'); }
      if (C.sleepy && c.faceOn && Math.sin(ck * .7) > .2) { const p = (ck * .8) % 1, h = at('head', 2.6, 7.4, 0); g.fillStyle = '#e0f2fe'; g.globalAlpha = Math.sin(p * PI); g.font = `800 ${Math.round(sc * (1.6 + p))}px Arial`; g.textAlign = 'center'; g.fillText('z', h[0] + p * sc * 3, h[1] - p * sc * 4); g.globalAlpha = 1; }
      if (C.ghost) { const p = (ck * .35) % 1; if (p < .35) { const h = at('head', 0, 8, 0); g.fillStyle = '#fff'; g.globalAlpha = Math.sin(p / .35 * PI); g.font = `900 ${Math.round(sc * 2.4)}px Arial`; g.textAlign = 'center'; g.fillText('BOO', h[0] + sc * 5, h[1] - sc * 1.5 - p * sc * 4); g.globalAlpha = 1; } }
    }
  }
  // Frames (Dec 20): each one has its own look on the ground ring, so two frames never look the same
  const FRAME_FX = { emerald: ['gem', '#10b981', '#a7f3d0'], ruby: ['gem', '#e11d48', '#fecdd3'], goldfr: ['shine', '#f5c542'], silver: ['shine', '#e2e8f0'], neonfr: ['pulse', '#39ff88'], fire: ['flame', '#ff7a1a'],
    icefr: ['spike', '#bae6fd'], diamond: ['star', '#ffffff'], shadow: ['smoke', '#4c1d95'], plasma: ['bolt', '#e879f9'], rainbow: ['rainbow'], gemfr: ['gem', '#a78bfa', '#e9d5ff'],
    copperfr: ['dash', '#ea8a3e'], mintfr: ['leaf', '#34d399'], skyfr: ['bubble', '#7dd3fc'], rosefr: ['heart', '#fb7185'],
    heartsfr: ['heart', '#f43f5e'], starsfr: ['star', '#fde047'], boltfr: ['bolt', '#facc15'], laurel: ['leaf', '#f5c542'], cashfr: ['cash', '#22c55e'], bubblefr: ['bubble', '#a5f3fc'] };
  function frameDeco(g, fr, pt, sc, ck) {
    const d = FRAME_FX[fr]; if (!d) return;
    const [kind, col, col2] = d, N = kind === 'dash' ? 16 : 8;
    for (let i = 0; i < N; i++) {
      const a = i / N * PI * 2 + ck * (kind === 'dash' ? .6 : .35), p = pt(a), front = Math.sin(a) > -.2, w = Math.sin(ck * 3 + i);
      switch (kind) {
        case 'gem': g.fillStyle = col; g.beginPath(); g.moveTo(p[0], p[1] - sc * 1.1); g.lineTo(p[0] + sc * .8, p[1]); g.lineTo(p[0], p[1] + sc * .7); g.lineTo(p[0] - sc * .8, p[1]); g.fill(); if (w > .7) star(g, p[0] + sc * .3, p[1] - sc * .6, sc * .7, col2); break;
        case 'shine': if (i % 2 === 0) { const q = pt(ck * 1.2 + i), a2 = (Math.sin(ck * 2 + i) + 1) / 2; star(g, q[0], q[1] - sc * .3, sc * .9 * a2, col, a2); } break;
        case 'pulse': { const r = sc * (.35 + .25 * (w + 1)); dots(g, [[p[0], p[1], .6 + .4 * w]], r, col); break; }
        case 'flame': { const hgt = sc * (1.6 + .9 * Math.abs(Math.sin(ck * 6 + i * 1.7))); g.fillStyle = col; g.beginPath(); g.moveTo(p[0] - sc * .7, p[1]); g.quadraticCurveTo(p[0] - sc * .2, p[1] - hgt * .6, p[0], p[1] - hgt); g.quadraticCurveTo(p[0] + sc * .2, p[1] - hgt * .6, p[0] + sc * .7, p[1]); g.fill(); g.fillStyle = '#fde68a'; g.beginPath(); g.moveTo(p[0] - sc * .35, p[1]); g.quadraticCurveTo(p[0], p[1] - hgt * .6, p[0] + sc * .35, p[1]); g.fill(); break; }
        case 'spike': g.fillStyle = col; g.beginPath(); g.moveTo(p[0] - sc * .5, p[1]); g.lineTo(p[0], p[1] - sc * (1.6 + (i % 2) * .8)); g.lineTo(p[0] + sc * .5, p[1]); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(p[0] - sc * .1, p[1] - sc * 1.1, sc * .2, sc * .6); break;
        case 'star': star(g, p[0], p[1] - sc * .4, sc * (.6 + .35 * (w + 1) / 2), col, .6 + .4 * w); break;
        case 'smoke': dots(g, [[p[0], p[1] - sc * (.4 + ((ck * .8 + i / N) % 1) * 2), .5]], sc * (.8 + .3 * w), col); break;
        case 'bolt': if (w > .2) { g.strokeStyle = col; g.lineWidth = sc * .3; g.beginPath(); g.moveTo(p[0], p[1] - sc * 2); g.lineTo(p[0] + sc * .5, p[1] - sc * 1.1); g.lineTo(p[0] - sc * .3, p[1] - sc * .9); g.lineTo(p[0] + sc * .2, p[1]); g.stroke(); } break;
        case 'rainbow': dots(g, [[p[0], p[1], 1]], sc * .55, RAINBOW3[(i + Math.floor(ck * 4)) % RAINBOW3.length]); break;
        case 'dash': g.fillStyle = i % 2 ? col : '#9a3412'; g.fillRect(p[0] - sc * .45, p[1] - sc * .3, sc * .9, sc * .6); break;
        case 'leaf': g.fillStyle = col; g.save(); g.translate(p[0], p[1] - sc * .2); g.rotate(a + w * .2); g.beginPath(); g.ellipse(0, 0, sc * .9, sc * .4, 0, 0, 7); g.fill(); g.restore(); break;
        case 'bubble': { const u = (ck * .5 + i / N) % 1; g.strokeStyle = col; g.lineWidth = Math.max(1, sc * .15); g.globalAlpha = 1 - u; g.beginPath(); g.arc(p[0], p[1] - u * sc * 4, sc * (.4 + u * .4), 0, 7); g.stroke(); g.globalAlpha = 1; break; }
        case 'heart': g.fillStyle = col; g.font = `${Math.round(sc * (1.4 + .3 * w))}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('❤', p[0], p[1] - sc * .3); break;
        case 'cash': g.fillStyle = col; g.fillRect(p[0] - sc * .8, p[1] - sc * .45, sc * 1.6, sc * .9); g.fillStyle = '#14532d'; g.font = `800 ${Math.round(sc * .8)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', p[0], p[1]); break;
      }
      void front;
    }
  }
  const RAINBOW3 = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
  // The pizza with 1 or 2 bites taken out of the crust (cached)
  const bites = {};
  function bitten(img, ob, n) {
    if (ob !== 'pizza') return img;
    const key = img.src.length + ':' + n; if (bites[key] && bites[key].src === img) return bites[key].c;
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 96, 96);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    [[41, 30, 8], [55, 31, 7]].slice(0, n).forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + 6, y + 1, r * .8, 0, 7); g.fill(); });
    bites[key] = { src: img, c }; return c;
  }

  // ---------- framing ----------
  // full: whole body; bust: head and shoulders (round chips); close: big close-up for the winner screen
  // tall: how far a tall hat or hair goes above a normal head (Dec 20), so it is never cut off
  function frame(kind, W, H, face, dpr, room, tall) {
    const yaw = face === -1 ? -.42 : face === 1 ? .42 : face === 0 ? 0 : face, x = tall || 0;
    if (kind === 'bust') { const sc = W / (15.5 + x * .9); return { yaw, pitch: .12, cx: W / 2, cy: H * .5 + (21.6 + x * .5) * sc, sc, dpr }; }
    // Dec 20: chest and face, for jewellery tiles
    if (kind === 'chest') { const sc = W / 11; return { yaw, pitch: .1, cx: W / 2, cy: H * .52 + 17.2 * sc, sc, dpr }; }
    if (kind === 'close') { const sc = Math.min(W / 16, H / (25 + x)); return { yaw, pitch: .08, cx: W / 2, cy: H + 4 * sc, sc, dpr }; }
    const sc = Math.min(W / 18, H * (1 - (room || 0)) / (31 + x)); return { yaw, pitch: .16, cx: W / 2, cy: H - 3.2 * sc, sc, dpr };
  }

  // ---------- snapshots (cached pictures) ----------
  const models = new Map(), snaps = new Map();
  const keyOf = l => JSON.stringify([l.bt, l.sk, l.hs, l.hc, l.kp, l.k1, l.k2, l.n, l.hd, l.ey, l.nk, l.of, l.fr, l.ob, l.mood]);
  function model(l) {
    const k = keyOf(l); let m = models.get(k);
    if (!m) { m = build(l); models.set(k, m); if (models.size > 40) models.delete(models.keys().next().value); }
    return m;
  }
  function snap(look, opt) {
    const l = fix(look), o = opt || {}, kind = o.bust ? 'bust' : o.chest ? 'chest' : o.close ? 'close' : 'full';
    const w = o.w || o.size || 64, h = o.h || (kind === 'bust' || kind === 'chest' ? w : Math.round(w * 1.6));
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1)) * (o.hi ? 1 : 1);
    const k = keyOf(l) + kind + w + 'x' + h + ':' + (o.face || 1) + ':' + dpr + ':' + (o.pose || '') + ':' + (o.t || 0) + ':' + spriteVer;
    let u = snaps.get(k); if (u) return u;
    const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const m = model(l);
    render(g, m, pose(o.pose || '', o.t || 0, m.hold && kind !== 'bust' ? m.hold : ''), frame(kind, w, h, o.face || 1, dpr, o.room, m.tall), { noGround: kind === 'bust' || kind === 'chest' || o.noGround, W: w, H: h, ck: o.ck || 1.2 });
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
    let big = false; for (const a of live) if (a.big && a.el.isConnected) big = true;
    for (const a of [...live]) {
      if (!a.el.isConnected) { live.delete(a); continue; }
      // A full-screen moment (goal, versus, winner) is on: the avatars hidden behind it wait, so small phones stay smooth
      if (big && !a.big) continue;
      a.draw(now);
    }
    if (live.size && !document.hidden) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf && live.size && !document.hidden) raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', kick);
  // opt: {big: a full-screen moment, the others wait,
  //       face, kind:'full'|'close'|'bust', cel (play once then idle), loop (repeat cel), drag (turn with a finger), spin (slow turn)}
  function mount(el, look, opt) {
    const o = opt || {};
    let l = fix(look), m = model(l), cel = o.cel || '', t0 = performance.now(), yaw0 = null, drag = 0, dragV = 0, last = 0;
    const c = document.createElement('canvas'); c.className = 'a3c'; c.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
    el.innerHTML = ''; el.appendChild(c);
    const dpr = Math.min(o.big ? 2 : 2.5, window.devicePixelRatio || 1);
    let W = 0, H = 0;
    const size = () => { const r = el.getBoundingClientRect(); W = r.width || 120; H = r.height || 190; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); };
    size();
    const a = {
      el, big: !!o.big,
      draw(now) {
        if (now - last < (o.fps ? 1000 / o.fps - 4 : 15)) return; last = now;
        if (!W) size();
        const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        let t = (now - t0) / 1000;
        const len = cel === 'ob' ? (OB_LEN[m.hold] || 2.6) : CEL_LEN[cel] || 2.4;
        if (cel && t > len) {
          // On a loop with an object in hand: celebration, then the object's animation, then again
          if (o.loop) { if (m.hold && o.mix !== false) cel = cel === 'ob' ? (o.cel || l.cel || 'pump') : 'ob'; t0 = now - (o.gap || 0); t = 0; }
          else { cel = ''; t0 = now; t = 0; }
        }
        // Holding an object in the Changing room or on Profile: it plays by itself now and then
        if (!cel && o.auto && m.hold && t > o.auto) { cel = 'ob'; t0 = now; t = 0; }
        if (cel && o.loop && t < 0) t = 0;
        const v = frame(o.kind || 'full', W, H, o.face == null ? 1 : o.face, dpr, o.room, m.tall);
        if (yaw0 == null) yaw0 = v.yaw;
        if (!(o.drag && drag)) dragV *= .93;
        yaw0 += dragV;
        if (o.spin) yaw0 += .004;
        v.yaw = yaw0 + (o.sway === false ? 0 : Math.sin(now / 2400) * .08);
        render(g, m, pose(cel, t, m.hold), v, { noGround: o.kind === 'bust', W, H, ck: now / 1000 });
      },
      // play('ob') = the held object's animation (or the celebration when the hands are empty); play('em:lol') = an emote
      play(c2) { c2 = c2 || l.cel || 'pump'; if (c2.startsWith('em:')) c2 = EMOTE_POSE[c2.slice(3)] || 'wave'; if (c2 === 'ob' && !m.hold) c2 = l.cel || 'pump'; cel = c2; t0 = performance.now(); kick(); },
      set(look2) { l = fix(look2); m = model(l); kick(); },
      holding() { return !!m.hold; },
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

  window.FLD3D = { snap, mount, mountAll, fix, CEL_LEN, BOOT, EMOTE_POSE, OB_LEN };
})();
