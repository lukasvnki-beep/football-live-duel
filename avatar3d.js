// Blocky 3D avatar (Dec 7). Our own look: a chibi footballer made of boxes, drawn by a tiny canvas renderer.
// No 3D library and no download: about 20 KB of code, a few hundred flat shapes per frame.
// - FLD3D.snap(look, opt) -> a PNG (data URL) of the avatar, cached per look. Used for every small and medium avatar,
//   so the live duel screen shows the 3D avatar as a plain picture and costs nothing while the match runs.
// - FLD3D.mount(el, look, opt) -> a moving avatar in a <canvas> (Locker, versus screen, winner close-up, first launch).
//   It only animates while it's on screen and the app is open.
// The look object is the same as avatar.js uses (sk, hs, hc, kp, k1, k2, n, ac, ob, cel...). Original art only.
(function () {
  'use strict';
  const SKIN = ['#f6d7c3', '#eac09f', '#d39b72', '#b07a52', '#8a5a3b', '#5e3b26', '#b9c3cf',
    '#38bdf8', '#7fd8c8', '#86efac', '#292524', '#f8fafc', '#f3c4fb']; // 7+: costumes only (genie, ghost, alien, lava, snow, jellyfish)
  const KIT = ['#e63946', '#1d4ed8', '#ffffff', '#111827', '#16a34a', '#facc15', '#7c3aed', '#f97316', '#0ea5e9', '#9f1239', '#64748b', '#ec4899'];
  const HC = { black: '#1b1b1f', brown: '#5b3a29', blonde: '#e2b65f', ginger: '#c2552b', grey: '#a3a3a3', platinum: '#eef2f7', pink: '#f472b6', blue: '#3b82f6', green: '#22c55e', purple: '#8b5cf6', red: '#dc2626', teal: '#14b8a6', white: '#f8fafc', goldh: '#f5c542', mint: '#6ee7b7', coral: '#fb7185', lilac: '#c4b5fd', navy: '#1e3a8a', copper: '#b45309', lime: '#a3e635', sky: '#7dd3fc', peach: '#fdba74' };
  const FRC = { silver: '#cbd5e1', goldfr: '#f5c542', neonfr: '#39ff88', fire: '#ff7a1a', icefr: '#7dd3fc', diamond: '#e0f2fe', emerald: '#34d399', ruby: '#f43f5e', shadow: '#7c3aed', plasma: '#c084fc', rainbow: '#facc15', gemfr: '#a78bfa', copperfr: '#ea8a3e', mintfr: '#34d399', skyfr: '#38bdf8', rosefr: '#fb7185', heartsfr: '#f43f5e', starsfr: '#fde047', boltfr: '#facc15', laurel: '#d4a017', cashfr: '#22c55e', bubblefr: '#7dd3fc' };
  const BOOT = ['#f1f5f9', '#111827', '#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#ec4899'];
  const DEF = { fm: 0, bt: 0, sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, ac: 'none', hd: 'none', ey: 'none', nk: 'none', of: 'nofit', fr: 'nofr', cel: 'pump', ob: 'noob' };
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
  let texK = 1; // sharper textures for the end-of-duel scene (endscene.js), where the avatars fill the screen
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w * texK; c.height = h * texK; const g = c.getContext('2d'); if (texK > 1) g.scale(texK, texK); draw(g, w, h); return c; };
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
    pony: 13, pigtails: 13, dreads: 14, mullet: 12, topknot: 12, bowl: 22, hpony: 12, bobcut: 17, wavy: 12, curtains: 15, spacebun: 13, emo: 14, slick: 9, punk: 0, beehive: 13, pompa: 11, puffs: 12, wild: 15 }[hs] ?? 12; }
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
          // Dec 27: side-swept fringe, straight fringe, centre parting
          if (hs === 'hpony') { g.beginPath(); g.moveTo(0, b); g.lineTo(w, b); g.lineTo(w, b + 10); g.lineTo(58, b + 9); g.quadraticCurveTo(44, b + 7, 34, b); g.quadraticCurveTo(20, b + 11, 5, b + 12); g.lineTo(0, b + 16); g.fill(); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(8, 4, 22, 2); g.fillStyle = hc; }
          if (hs === 'bobcut') { g.fillRect(0, 0, 6, 52); g.fillRect(w - 6, 0, 6, 52); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(8, 6, 46, 2); g.fillStyle = 'rgba(0,0,0,.16)'; for (let x = 14; x < w - 6; x += 9) g.fillRect(x, b - 5, 1.5, 5); g.fillStyle = hc; }
          if (hs === 'wavy') { g.beginPath(); g.moveTo(0, b); g.lineTo(32, b); g.quadraticCurveTo(14, b + 4, 8, b + 17); g.quadraticCurveTo(9, 44, 5, 58); g.lineTo(0, 58); g.moveTo(w, b); g.lineTo(32, b); g.quadraticCurveTo(50, b + 4, 56, b + 17); g.quadraticCurveTo(55, 44, 59, 58); g.lineTo(w, 58); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(31, 0, 2, b); g.fillStyle = hc; }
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
      const browC = hood || hs === 'bald' || hs === 'mohawk' || hs === 'punk' ? '#5b3a29' : hc;
      if (l.fm) { // the female character: lashes, thin arched brows, a coloured iris
        g.fillStyle = '#7a4a2a'; g.fillRect(17, ey + 5, 6, 4); g.fillRect(44, ey + 5, 6, 4); g.fillStyle = '#1b1b1f'; g.fillRect(18.5, ey + 4, 3, 4); g.fillRect(45.5, ey + 4, 3, 4);
        lashes(g, ey);
        g.strokeStyle = browC; g.lineWidth = 2.2; g.beginPath(); g.moveTo(11, ey - 6); g.quadraticCurveTo(17, ey - 10, 25, ey - 7); g.moveTo(53, ey - 6); g.quadraticCurveTo(47, ey - 10, 39, ey - 7); g.stroke();
      } else { g.fillStyle = browC; g.fillRect(12, ey - 6, 13, 3); g.fillRect(39, ey - 6, 13, 3); }
      g.fillStyle = 'rgba(0,0,0,.12)'; if (l.fm) g.fillRect(30, ey + 10, 4, 3); else g.fillRect(29, ey + 8, 6, 6);
      if (l.mood === 'sad') { // Dec 21: the loser at the end of a duel: mouth down, worried brows, a tear
        g.fillStyle = l.sk === 6 ? '#7b8796' : skin; g.fillRect(10, ey - 7, 44, 5); g.strokeStyle = hood || ['bald', 'mohawk', 'punk'].includes(hs) ? '#5b3a29' : hc; g.lineWidth = 3; g.beginPath(); g.moveTo(12, ey - 2); g.lineTo(25, ey - 7); g.moveTo(52, ey - 2); g.lineTo(39, ey - 7); g.stroke();
        g.fillStyle = '#7a3b2e'; g.fillRect(25, 49, 14, 3); g.fillRect(22, 51, 4, 4); g.fillRect(38, 51, 4, 4); g.fillStyle = '#7dd3fc'; g.fillRect(14, ey + 10, 4, 7); g.fillRect(13, ey + 13, 6, 4);
      } else if (l.mood === 'joy') { // Dec 23: the winner on the end screen: a big shout, eyebrows down
        g.fillStyle = l.sk === 6 ? '#7b8796' : skin; g.fillRect(10, ey - 7, 44, 5); g.strokeStyle = hood || ['bald', 'mohawk', 'punk'].includes(hs) ? '#5b3a29' : hc; g.lineWidth = 3.4; g.beginPath(); g.moveTo(11, ey - 7); g.lineTo(25, ey - 2); g.moveTo(53, ey - 7); g.lineTo(39, ey - 2); g.stroke();
        g.fillStyle = '#3f1a14'; g.fillRect(21, 46, 22, 3); g.fillRect(23, 49, 18, 8); g.fillRect(26, 57, 12, 2); g.fillStyle = '#fff'; g.fillRect(24, 47, 16, 4); g.fillStyle = '#d9485f'; g.fillRect(27, 54, 10, 4);
      } else if (l.fm) { g.fillStyle = '#c0394f'; g.beginPath(); g.moveTo(23, 48.5); g.quadraticCurveTo(32, 51, 41, 48.5); g.quadraticCurveTo(38, 56, 32, 56); g.quadraticCurveTo(26, 56, 23, 48.5); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(26, 50.3); g.quadraticCurveTo(32, 51.5, 38, 50.3); g.lineTo(36.5, 52.6); g.lineTo(27.5, 52.6); g.fill();
      } else { g.fillStyle = '#7a3b2e'; g.fillRect(24, 50, 16, 3); g.fillRect(22, 48, 3, 3); g.fillRect(39, 48, 3, 3); }
      if (l.nk === 'grillz') { g.fillStyle = '#ffd54a'; g.fillRect(24, 49, 16, 4); g.fillStyle = '#fff8d6'; g.fillRect(26, 49, 2, 2); g.fillRect(33, 49, 2, 2); g.fillStyle = '#7a3b2e'; for (let x = 28; x < 40; x += 4) g.fillRect(x, 49, 1, 4); }
      g.fillStyle = l.fm ? 'rgba(240,90,110,.26)' : 'rgba(232,90,90,.18)'; g.fillRect(8, 42, 9, 5); g.fillRect(47, 42, 9, 5);
      eyeWear(g, l, ey);
      if (l.hd === 'headband') { g.fillStyle = KIT[l.k1] === '#ffffff' ? KIT[l.k2] : KIT[l.k1] || '#e63946'; g.fillRect(0, b ? b - 2 : 10, w, 6); }
      const C = COSTUME[l.of]; if (C && C.face) { C.face(g, l, w, h); eyeWear(g, l, ey); } // glasses stay on top of a costume's face
    });
  }
  // Glasses and other things over the eyes (Dec 20), painted on the face. Moving parts are drawn by accFx.
  const lashes = (g, ey) => { g.fillStyle = '#1b1b1f'; g.fillRect(11, ey - 2, 14, 3.5); g.fillRect(39, ey - 2, 14, 3.5); for (const [x, y] of [[7, -4.5], [8.5, .5]]) { g.fillRect(x, ey + y, 5, 2.6); g.fillRect(59 - x, ey + y, 5, 2.6); } };
  function eyeWear(g, l, ey) {
    const L = [18.5, ey + 5], R = [45.5, ey + 5], k1 = KC(l, 0), k2 = KC(l, 1);
    const ring = (c, r, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.stroke(); };
    const heart = (c, r, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(c[0], c[1] + r); g.bezierCurveTo(c[0] - r * 1.6, c[1] - r * .1, c[0] - r * .7, c[1] - r * 1.3, c[0], c[1] - r * .4); g.bezierCurveTo(c[0] + r * .7, c[1] - r * 1.3, c[0] + r * 1.6, c[1] - r * .1, c[0], c[1] + r); g.fill(); };
    const star5 = (c, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr); } g.fill(); };
    switch (l.ey) {
      case 'shades': g.fillStyle = '#0b0f17'; g.fillRect(10, ey - 1, 17, 12); g.fillRect(37, ey - 1, 17, 12); g.fillRect(26, ey + 1, 12, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(12, ey + 1, 6, 2); g.fillRect(39, ey + 1, 6, 2); break;
      case 'visor': g.fillStyle = 'rgba(14,165,233,.85)'; g.fillRect(4, ey - 3, 56, 15); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(8, ey - 1, 48, 2); break;
      case 'round': ring(L, 7.5, '#1f2937', 2); ring(R, 7.5, '#1f2937', 2); g.fillRect(26, ey + 3, 12, 2); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(13, ey + 1, 4, 2); g.fillRect(40, ey + 1, 4, 2); break;
      case 'nerdgl': g.strokeStyle = '#111827'; g.lineWidth = 3.5; g.strokeRect(10.5, ey - 1.5, 16, 13); g.strokeRect(37.5, ey - 1.5, 16, 13); g.fillStyle = '#111827'; g.fillRect(26, ey + 2, 12, 3); g.fillStyle = '#f8fafc'; g.fillRect(29, ey + 1, 6, 5); break;
      case 'heartgl': heart([L[0], L[1] + 1], 8.5, '#f43f5e'); heart([R[0], R[1] + 1], 8.5, '#f43f5e'); g.fillStyle = '#f43f5e'; g.fillRect(26, ey + 2, 12, 2); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(13, ey, 3, 3); g.fillRect(40, ey, 3, 3); break;
      case 'stargl': star5(L, 10, '#facc15'); star5(R, 10, '#facc15'); g.fillStyle = '#facc15'; g.fillRect(26, ey + 3, 12, 2); star5(L, 5, '#fde68a'); star5(R, 5, '#fde68a'); break;
      case 'pixel': g.fillStyle = '#0b0f17'; g.fillRect(8, ey, 48, 4); g.fillRect(10, ey + 4, 16, 4); g.fillRect(38, ey + 4, 16, 4); g.fillRect(12, ey + 8, 12, 3); g.fillRect(40, ey + 8, 12, 3); g.fillStyle = '#fff'; g.fillRect(12, ey + 4, 3, 2); g.fillRect(15, ey + 6, 3, 2); g.fillRect(40, ey + 4, 3, 2); g.fillRect(43, ey + 6, 3, 2); break;
      case 'gl3d': g.fillStyle = '#f8fafc'; g.fillRect(9, ey - 2, 46, 14); g.fillStyle = 'rgba(239,68,68,.9)'; g.fillRect(12, ey, 14, 10); g.fillStyle = 'rgba(34,211,238,.9)'; g.fillRect(38, ey, 14, 10); break;
      case 'goggles': g.fillStyle = k1; g.fillRect(0, ey + 1, 64, 7); g.fillStyle = '#334155'; g.fillRect(8, ey - 3, 48, 16); { const gr = g.createLinearGradient(0, ey - 2, 0, ey + 12); gr.addColorStop(0, '#fde047'); gr.addColorStop(.5, '#f97316'); gr.addColorStop(1, '#be185d'); g.fillStyle = gr; g.fillRect(10, ey - 1, 44, 12); } g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(13, ey, 14, 2); break;
      case 'monocle': ring(R, 8, '#d4a017', 2.5); g.strokeStyle = '#d4a017'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(R[0] + 6, R[1] + 6); g.quadraticCurveTo(58, 52, 63, 58); g.stroke(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(41, ey + 1, 4, 2); break;
      case 'patch': g.strokeStyle = '#111827'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, ey - 8); g.lineTo(64, ey + 12); g.stroke(); g.fillStyle = '#111827'; g.beginPath(); g.ellipse(L[0], L[1], 8, 7, 0, 0, 7); g.fill(); break;
      case 'laser': g.fillStyle = '#ef4444'; g.fillRect(13, ey, 11, 10); g.fillRect(40, ey, 11, 10); g.fillStyle = '#fff1f2'; g.fillRect(16, ey + 3, 5, 4); g.fillRect(43, ey + 3, 5, 4); break;
      case 'mask': g.fillStyle = '#111827'; g.beginPath(); g.moveTo(4, ey - 4); g.lineTo(60, ey - 4); g.lineTo(62, ey + 8); g.lineTo(36, ey + 13); g.lineTo(32, ey + 9); g.lineTo(28, ey + 13); g.lineTo(2, ey + 8); g.fill(); g.fillStyle = '#fff'; g.fillRect(14, ey + 1, 9, 7); g.fillRect(41, ey + 1, 9, 7); g.fillStyle = '#1b1b1f'; g.fillRect(17, ey + 2, 5, 6); g.fillRect(44, ey + 2, 5, 6); if (l.fm) for (const [x, y] of [[3, -8], [8, -9]]) { g.fillRect(x, ey + y, 3.4, 5); g.fillRect(60.6 - x, ey + y, 3.4, 5); } break;
      case 'cyber': g.fillStyle = '#0f172a'; g.fillRect(2, ey - 3, 60, 15); g.fillStyle = '#22d3ee'; g.fillRect(4, ey + 3, 56, 2); g.fillStyle = 'rgba(34,211,238,.35)'; g.fillRect(4, ey - 1, 56, 10); break;
      case 'googly': g.fillStyle = '#fff'; g.strokeStyle = '#111827'; g.lineWidth = 1.5; for (const c of [L, R]) { g.beginPath(); g.arc(c[0], c[1], 9, 0, 7); g.fill(); g.stroke(); } break;
    }
  }
  function headSideTex(l, back) {
    const skin = SKIN[l.sk] || SKIN[2], hood = hoodOf(l), hc = hood || HC[l.hc] || HC.black, hs = hood ? 'long' : l.hs;
    return tex(32, 32, (g, w, h) => {
      g.fillStyle = skin; g.fillRect(0, 0, w, h);
      const cover = { wavy: 1, bobcut: 1, bald: 0, mohawk: 0, punk: 0, buzz: back ? .55 : .35, long: 1, dreads: 1, mullet: back ? 1 : .5, braids: back ? .95 : .55, pigtails: back ? .9 : .55, afro: back ? .8 : .6, slick: back ? .6 : .32, bowl: back ? .75 : .7 }[hs] ?? (back ? .62 : .42);
      if (cover) { g.fillStyle = hc; g.globalAlpha = hs === 'buzz' ? .8 : 1; g.fillRect(0, 0, w, cover * h); if (!back && cover < 1) g.fillRect(back ? 0 : w * .55, 0, w * .45, cover * h + 4); g.globalAlpha = 1; }
      if (!back && !hood) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(w * .38, h * .45, w * .2, h * .22); }
      if (l.hd === 'headband') { g.fillStyle = KIT[l.k1] === '#ffffff' ? KIT[l.k2] : KIT[l.k1] || '#e63946'; g.fillRect(0, h * .2, w, h * .1); }
      if ((l.ey === 'shades' || l.ey === 'nerdgl' || l.ey === 'round' || l.ey === 'gl3d' || l.ey === 'pixel') && !back) { g.fillStyle = '#0b0f17'; g.fillRect(w * .55, h * .4, w * .45, 2); }
      if ((l.ey === 'goggles' || l.ey === 'cyber' || l.ey === 'mask' || l.ey === 'patch')) { g.fillStyle = l.ey === 'goggles' ? KC(l, 0) : l.ey === 'cyber' ? '#0f172a' : '#111827'; g.fillRect(0, h * .42, w, l.ey === 'patch' ? 2 : h * .14); }
    });
  }

  // ---------- Costumes (Dec 20): full outfits that replace the kit. Original, funny, blocky. ----------
  // t: painter for the body (g, w, h, side 'f'|'b'|'s', l); sl: sleeve; fo: forearm (null = skin); ha: hand; sh: shorts; kn: knee;
  // so: sock; bo: boot; hood: colour of a hood around the face (hides the hair); noHat: hats don't go with it; xb: extra boxes; face: paint on the face.
  const fillAll = c => (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const dotsP = (g, w, h, cols, r, step) => { let n = 0; for (let y = step / 2; y < h; y += step) for (let x = (n % 2) * step / 2; x < w + step; x += step) { g.fillStyle = cols[(n++) % cols.length]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
  const zip = (g, w, h, col) => { g.fillStyle = col; g.fillRect(w / 2 - 1, 0, 2, h); };
  // Dec 21: little tools for the special costumes
  // Golden hair spikes: x, y, z, thickness, height, lean sideways, lean back
  const GSPIKE = [[0, 7.4, 1.4, 3.4, 7.4, 0, -.1], [-2.4, 7.2, 1, 3.1, 6.4, .45, -.08], [2.4, 7.2, 1, 3.1, 6.4, -.45, -.08], [-1.4, 7.4, -1.6, 3.3, 7.8, .22, -.35], [1.4, 7.4, -1.6, 3.3, 7.8, -.22, -.35], [-3.2, 5.8, -.8, 2.6, 5.2, 1, -.1], [3.2, 5.8, -.8, 2.6, 5.2, -1, -.1], [0, 5.4, -3.4, 3, 5.4, 0, -.95]];
  const GPULSE = ck => 1.08 + .14 * Math.sin(ck * 6);
  const hue = h => { const f = n => { const k = (n + h * 12) % 12; return Math.round(255 * (.58 - .42 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const glow = (g, x, y, r, col, a) => { const gl = g.createRadialGradient(x, y, 0, x, y, r); gl.addColorStop(0, `rgba(${col},${Math.max(0, a).toFixed(3)})`); gl.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const bolt = (g, pts, w, col) => { g.lineJoin = 'round'; g.lineCap = 'round'; for (const [c, k] of [[col, 2.2], ['#ffffff', 1]]) { g.strokeStyle = c; g.globalAlpha = k > 1 ? .55 : 1; g.lineWidth = w * k; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } g.globalAlpha = 1; };
  const quad = (g, at, n, pts, z, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(p => { const q = at(n, p[0], p[1], z); g.lineTo(q[0], q[1]); }); g.fill(); };
  const sequins = (g, w, h, cols) => { for (let y = 0, n = 0; y < h; y += 5) for (let x = (y / 5 % 2) * 2.5; x < w; x += 5, n++) { g.fillStyle = cols[(n * 7 + y) % cols.length]; g.beginPath(); g.arc(x + 1.5, y + 2, 2, 0, 7); g.fill(); } };
  const lavaLines = (g, w, h, ls) => { for (const [c, lw] of [['#c2410c', 7], ['#fb923c', 4], ['#fef08a', 1.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; for (const l of ls) { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)); g.stroke(); } } };
  // A flickering flame shape all around the body (v = the view; v.cy is the ground)
  function auraFlame(g, v, ck, rx, ry, stops) {
    const x = v.cx, y = v.cy - 14 * v.sc, N = 40, gr = g.createRadialGradient(x, y, v.sc * 2, x, y, ry * v.sc);
    stops.forEach(s => gr.addColorStop(s[0], s[1])); g.fillStyle = gr; g.beginPath();
    for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, up = Math.max(0, -Math.sin(a)), sp = i % 2 ? 1 : .84 - .1 * up, fl = Math.sin(ck * 11 + i * 2.4) * .04 + Math.sin(ck * 17 + i * 5.1) * .03; g.lineTo(x + Math.cos(a) * rx * v.sc * (sp + fl), y + Math.sin(a) * ry * v.sc * (sp + fl + up * .05)); }
    g.fill();
  }
  const smoke = (g, v, ck, n, cols, rx, top, al) => { for (let i = 0; i < n; i++) { const u = (ck * .22 + rnd(i)) % 1, x = v.cx + ((rnd(i + 8) - .5) * 2 * rx * (1 - u * .3) + Math.sin(ck + i * 2) * .8) * v.sc; dots(g, [[x, v.cy - u * top * v.sc, al * Math.sin(u * PI)]], v.sc * (1.6 + u * 2.4), cols[i % cols.length]); } };
  const snow = (g, c, n) => { g.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) { const u = (c.ck * (.12 + rnd(i) * .08) + rnd(i + 30)) % 1, s = c.sc * (.3 + rnd(i + 2) * .35); g.globalAlpha = Math.min(.9, u * 8, (1 - u) * 8); g.fillRect(c.gx + ((rnd(i + 14) - .5) * 19 + Math.sin(c.ck + i) * .8) * c.sc, c.gy - (1 - u) * 29 * c.sc, s, s); } g.globalAlpha = 1; };
  const ghostFlame = (g, x, y, r, t) => { const w = Math.sin(t * 6) * r * .4; for (const [c, k] of [['rgba(45,212,191,.5)', 1], ['rgba(204,251,241,.85)', .5]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - r * k, y); g.quadraticCurveTo(x - r * k, y - r * 1.4 * k, x + w * k, y - r * 3 * k); g.quadraticCurveTo(x + r * k, y - r * 1.4 * k, x + r * k, y); g.arc(x, y, r * k, 0, PI); g.fill(); } };
  const COSTUME = {
    santa: { noTeeth: true, t: (g, w, h, s) => { fillAll('#d62828')(g, w, h); g.fillStyle = '#f8fafc'; g.fillRect(0, h - 10, w, 10); if (s === 'f') { g.fillRect(w / 2 - 4, 0, 8, h); } g.fillStyle = '#111827'; g.fillRect(0, h * .58, w, 8); g.fillStyle = '#facc15'; if (s === 'f') { g.fillRect(w / 2 - 7, h * .58 - 1, 14, 10); g.fillStyle = '#111827'; g.fillRect(w / 2 - 3, h * .58 + 2, 6, 4); } },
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
    banana: { noNeck: true, t: (g, w, h, s) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#facc15'); gr.addColorStop(.5, '#fde047'); gr.addColorStop(1, '#eab308'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,80,0,.18)'; g.fillRect(w * .18, 0, 2, h); g.fillRect(w * .8, 0, 2, h); g.fillStyle = '#854d0e'; g.fillRect(w * .4, h * .3, 3, 3); g.fillRect(w * .62, h * .62, 4, 3); },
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
    ninja: { noTeeth: true, t: (g, w, h, s) => { fillAll('#111827')(g, w, h); g.fillStyle = '#e63946'; g.fillRect(0, h * .6, w, 6); if (s === 'f') { g.fillStyle = '#1f2937'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .5, h * .5); g.lineTo(w, 0); g.lineTo(w * .85, 0); g.lineTo(w * .5, h * .35); g.lineTo(w * .15, 0); g.fill(); } },
      sl: '#111827', fo: '#111827', ha: '#1f2937', sh: '#111827', kn: '#111827', so: '#111827', bo: '#111827', hood: '#111827', hatUp: .9,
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
    mummy: { noTeeth: true, t: (g, w, h) => { fillAll('#e7dcc0')(g, w, h); g.strokeStyle = '#b8a77e'; g.lineWidth = 1.5; for (let y = 2; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 5); g.stroke(); } g.fillStyle = '#f5efdc'; g.fillRect(w * .6, h * .2, 9, 3); },
      sl: '#e7dcc0', fo: '#e7dcc0', ha: '#e7dcc0', sh: '#e7dcc0', kn: '#e7dcc0', so: '#e7dcc0', bo: '#b8a77e', hood: '#e7dcc0', hatUp: .9,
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
    clownsuit: { noTeeth: true, t: (g, w, h) => { fillAll('#fef3c7')(g, w, h); dotsP(g, w, h, ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'], 4, 16); },
      sl: '#fef3c7', fo: '#fef3c7', ha: '#f8fafc', sh: '#3b82f6', kn: '#fef3c7', so: '#22c55e', bo: '#ef4444', bigBoot: 1.4,
      face: (g) => { g.fillStyle = '#fff'; g.fillRect(20, 46, 24, 10); g.fillStyle = '#ef4444'; g.fillRect(22, 49, 20, 3); },
      xb: (A) => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; A('torso', [Math.cos(a) * 3.2, 7.3, Math.sin(a) * 2.6], [2, 1, 2], i % 2 ? '#f8fafc' : '#fca5a5'); } A('head', [0, 3, 3.95], [1.8, 1.8, 1.2], '#ef4444'); } },
    sheet: { noTeeth: true, t: fillAll('#f8fafc'), sl: '#f8fafc', fo: '#f8fafc', ha: '#f8fafc', sh: '#f8fafc', hood: '#f8fafc', hatUp: .9, ghost: true,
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
    // ---------- Dec 21: 14 one-of-a-kind costumes. All our own designs: no film, manga or game character, no real person. ----------
    // More hooks: sk/hs/hc = the costume's own skin and hair, noHair = no hair boxes, noLegs = no legs, float = blocks above the ground (ck => n),
    // wide = needs a wider picture, back(g, view, ck, at) = drawn behind, fx(g, c, l) = drawn in front, box.gl = glows (ck => light), box.al = see-through.
    goldwar: { hs: 'spiky', hc: 'goldh', noHair: true, noHat: true, wide: 19,
      t: (g, w, h, s) => { fillAll('#312e81')(g, w, h); if (s !== 's') { g.fillStyle = '#e2e8f0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w * .86, h * .56); g.lineTo(w * .5, h * .7); g.lineTo(w * .14, h * .56); g.fill(); g.strokeStyle = '#22d3ee'; g.lineWidth = 3; g.stroke(); }
        if (s === 'f') { g.fillStyle = '#facc15'; g.beginPath(); [[.56, .1], [.34, .4], [.48, .4], [.42, .64], [.68, .3], [.53, .3]].forEach(([x, y]) => g.lineTo(x * w, y * h)); g.fill(); } g.fillStyle = '#f5c542'; g.fillRect(0, h * .84, w, 7); },
      sl: '#312e81', fo: '#312e81', ha: null, sh: '#312e81', kn: '#312e81', so: '#e2e8f0', bo: '#f5c542',
      face: (g) => { g.fillStyle = '#22d3ee'; g.fillRect(17, 31, 6, 7); g.fillRect(44, 31, 6, 7); g.fillStyle = '#fff'; g.fillRect(19, 32, 2, 2); g.fillRect(46, 32, 2, 2); g.strokeStyle = '#c98a10'; g.lineWidth = 4; g.beginPath(); g.moveTo(11, 22); g.lineTo(26, 27); g.moveTo(53, 22); g.lineTo(38, 27); g.stroke(); },
      xb: (A) => { A('head', [0, 7.6, -.2], [7.6, 1, 7.6], '#f5c542'); A('head', [0, 4.6, -3.9], [7.4, 5.4, .8], '#f5c542');
        GSPIKE.forEach((q, i) => { const n = 'gs' + i, s = q[3], hh = q[4]; A(n, [0, hh * .22, 0], [s, hh * .5, s], '#f5b301').gl = GPULSE; A(n, [0, hh * .6, 0], [s * .68, hh * .36, s * .68], '#fcd34d').gl = GPULSE; A(n, [0, hh * .9, 0], [s * .34, hh * .3, s * .34], '#fff3b0').gl = GPULSE; });
        for (const sd of [-1, 1]) { A(sd < 0 ? 'armR' : 'armL', [sd * .3, .3, 0], [3.6, 1.6, 3.6], '#e2e8f0'); A(sd < 0 ? 'armR' : 'armL', [sd * .9, 1.4, 0], [2, .8, 2.4], '#22d3ee').gl = GPULSE; A(sd < 0 ? 'foreR' : 'foreL', [0, -2.2, 0], [2.7, 2, 2.8], '#f5c542'); } },
      nodes: GSPIKE.map((q, i) => ['gs' + i, 'head', GSPIKE[i].slice(0, 3), ck => ({ z: GSPIKE[i][5] + Math.sin(ck * 9 + i * 2) * .035, x: GSPIKE[i][6] + Math.sin(ck * 7 + i) * .03 })]),
      back: (g, v, ck) => { auraFlame(g, v, ck, 9.6, 17.5, [[0, 'rgba(255,251,214,.75)'], [.55, 'rgba(250,204,21,.5)'], [1, 'rgba(34,211,238,.12)']]); auraFlame(g, v, ck * 1.3 + 4, 7.6, 15, [[0, 'rgba(255,255,255,.5)'], [1, 'rgba(253,224,71,.25)']]); },
      fx: (g, c) => { const { ck, sc, at } = c, p = at('torso', 0, 4, 0);
        for (let b = 0; b < 3; b++) { const slot = Math.floor(ck * 5 + b * .33), on = rnd(slot * 7 + b * 13); if (on < .4) continue; const a = rnd(slot + b * 31) * PI * 2; let x = p[0] + Math.cos(a) * sc * 5, y = p[1] + Math.sin(a) * sc * 9;
          const pts = [[x, y]]; for (let i = 0; i < 5; i++) { x += (Math.cos(a) * .7 + rnd(slot * 3 + i + b) - .5) * sc * 2; y += (Math.sin(a) * .7 + rnd(slot * 5 + i * 3 + b) - .5) * sc * 2.4; pts.push([x, y]); } bolt(g, pts, sc * .32, '#a5f3fc'); }
        for (let i = 0; i < 8; i++) { const u = (ck * .9 + rnd(i)) % 1; g.globalAlpha = Math.sin(u * PI); g.fillStyle = i % 3 ? '#fde047' : '#a5f3fc'; const s = sc * (.35 + rnd(i + 9) * .4); g.fillRect(p[0] + (rnd(i + 3) - .5) * sc * 16, c.gy - u * sc * 24, s, s * 2); } g.globalAlpha = 1; } },
    popstar: { noHat: true,
      t: (g, w, h, s) => { fillAll('#6d28d9')(g, w, h); sequins(g, w, h, ['#a78bfa', '#c4b5fd', '#7c3aed', '#f0abfc', '#ede9fe']); if (s === 'f') { g.fillStyle = '#0f172a'; g.beginPath(); g.moveTo(w * .3, 0); g.lineTo(w * .5, h); g.lineTo(w * .7, 0); g.fill(); g.fillStyle = '#f0abfc'; g.beginPath(); g.moveTo(w * .22, 0); g.lineTo(w * .46, h * .7); g.lineTo(w * .32, 0); g.moveTo(w * .78, 0); g.lineTo(w * .54, h * .7); g.lineTo(w * .68, 0); g.fill(); star(g, w * .16, h * .4, 5, '#facc15'); } },
      sl: '#6d28d9', fo: '#7c3aed', ha: null, sh: '#0f172a', kn: '#0f172a', so: '#facc15', bo: '#f8fafc',
      xb: (A) => { A('hatp', [0, 0, 0], [10.6, .5, 10], '#7c3aed'); A('hatp', [0, 1.5, 0], [6.6, 2.6, 6.4], '#6d28d9'); A('hatp', [0, .75, 0], [6.8, .9, 6.6], '#facc15'); A('hatp', [0, 1.9, 3.3], [1.4, 1.4, .3], '#fde047').gl = GPULSE;
        for (const sd of [-1, 1]) { const a = sd < 0 ? 'armR' : 'armL', f = sd < 0 ? 'foreR' : 'foreL'; A(a, [0, .3, 0], [3.4, .9, 3.4], '#facc15'); A(f, [0, -3, 0], [2.5, .7, 2.6], '#facc15'); for (let i = 0; i < 4; i++) A(sd < 0 ? 'slfR' : 'slfL', [0, -.8, -1.1 + i * .75], [.25, 1.7, .4], ['#fde047', '#f0abfc'][i % 2]); }
        A('hips', [0, .4, 0], [7.8, .8, 4.3], '#facc15'); },
      nodes: [['hatp', 'head', [0, 7.4, 0], ck => ({ z: .1 + Math.sin(ck * 2.2) * .04, x: .06 })], ['slfL', 'foreL', [1.2, -.6, 0], ck => ({ z: .25 + Math.sin(ck * 5) * .2 })], ['slfR', 'foreR', [-1.2, -.6, 0], ck => ({ z: -.25 - Math.sin(ck * 5 + 1) * .2 })]],
      back: (g, v, ck) => { const sc = v.sc; // stage: two moving spotlights and a lit floor
        for (let i = 0; i < 4; i++) { const x0 = v.cx + (i - 1.5) * sc * 5.4, a = Math.sin(ck * 1.4 + i * 1.7) * .32, y0 = v.cy - 31 * sc, L = 32 * sc, x1 = x0 + Math.tan(a) * L, col = ['240,171,252', '34,211,238', '250,204,21', '167,139,250'][i];
          const gr = g.createLinearGradient(x0, y0, x1, y0 + L); gr.addColorStop(0, `rgba(${col},.6)`); gr.addColorStop(1, `rgba(${col},.05)`); g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - sc * .4, y0); g.lineTo(x0 + sc * .4, y0); g.lineTo(x1 + sc * 3, y0 + L); g.lineTo(x1 - sc * 3, y0 + L); g.fill(); }
        for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const on = Math.sin(ck * 5 + i * 2.1 + r * 3.3) > 0; g.globalAlpha = on ? .85 : .3; g.fillStyle = ['#f0abfc', '#22d3ee', '#facc15'][(i + r + Math.floor(ck * 2)) % 3]; const w = (2.7 + r * .5) * sc, y = v.cy + (r - .8) * 1.5 * sc; g.fillRect(v.cx + (i - 3) * w, y, w * .9, 1.25 * sc); } g.globalAlpha = 1; },
      fx: (g, c) => { for (let i = 0; i < 9; i++) { const n = ['torso', 'armL', 'armR', 'torso', 'foreL', 'foreR'][i % 6], arm = n !== 'torso'; twinkle(g, c.at(n, arm ? 0 : Math.sin(i * 2.7) * 3.2, arm ? -1.5 : 1 + (i * 1.7) % 5, arm ? 1.5 : 2.4), c.sc * 1.05, c.ck * 1.3, i * 1.9, ['#fff', '#fdf4ff', '#fde68a'][i % 3]); } } },
    darklord: { noEye: true, noTeeth: true, hs: 'bald', noHat: true, hood: '#14161c', wide: 19,
      t: (g, w, h, s) => { fillAll('#14161c')(g, w, h); g.strokeStyle = '#2b2f3a'; g.lineWidth = 3; for (let y = 12; y < h; y += 15) { g.beginPath(); g.moveTo(0, y); g.lineTo(w / 2, y + 7); g.lineTo(w, y); g.stroke(); } if (s === 'f') { g.fillStyle = '#7f1d1d'; g.beginPath(); g.moveTo(w * .5, h * .12); g.lineTo(w * .66, h * .34); g.lineTo(w * .5, h * .62); g.lineTo(w * .34, h * .34); g.fill(); g.fillStyle = '#ef4444'; g.beginPath(); g.moveTo(w * .5, h * .2); g.lineTo(w * .58, h * .34); g.lineTo(w * .5, h * .5); g.lineTo(w * .42, h * .34); g.fill(); } g.fillStyle = '#7f1d1d'; g.fillRect(0, h * .86, w, 5); },
      sl: '#1b1e27', fo: '#14161c', ha: '#0b0d12', sh: '#14161c', kn: '#2b2f3a', so: '#1b1e27', bo: '#0b0d12',
      face: (g, l, w, h) => { g.fillStyle = '#07080c'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2f3a'; g.fillRect(29, 0, 6, h); g.fillStyle = '#ff2d2d'; g.beginPath(); g.moveTo(9, 26); g.lineTo(27, 34); g.lineTo(25, 40); g.lineTo(12, 36); g.moveTo(55, 26); g.lineTo(37, 34); g.lineTo(39, 40); g.lineTo(52, 36); g.fill(); g.fillStyle = '#ffd0d0'; g.fillRect(18, 33, 4, 3); g.fillRect(42, 33, 4, 3); g.fillStyle = '#2b2f3a'; for (let i = 0; i < 4; i++) { g.fillRect(8 + i * 5, 48 + i, 2, 12); g.fillRect(54 - i * 5, 48 + i, 2, 12); } },
      xb: (A) => { hoodBoxes(A, '#14161c', .3); for (const sd of [-1, 1]) { const n = sd < 0 ? 'hnR' : 'hnL'; A(n, [0, 1.2, 0], [1.8, 2.6, 1.8], '#2b2f3a'); A(n, [sd * .5, 3.1, 0], [1.3, 1.9, 1.3], '#3f4452'); A(n, [sd * .5, 4.7, 0], [.8, 1.8, .8], '#7f1d1d').gl = GPULSE;
          const a = sd < 0 ? 'armR' : 'armL'; A(a, [sd * .4, .5, 0], [3.8, 1.5, 3.9], '#0b0d12'); A(a, [sd * 1, 1.9, 0], [1, 1.8, 1], '#3f4452'); A(a, [sd * 1.9, 1.3, 0], [.8, 1.4, .8], '#7f1d1d'); A(sd < 0 ? 'foreR' : 'foreL', [0, -2.6, 0], [2.6, .6, 2.7], '#7f1d1d'); }
        for (let i = 0; i < 3; i++) A('head', [(i - 1) * 2.1, 9 + (i === 1 ? .6 : 0), 1.6], [.9, i === 1 ? 2.6 : 1.7, .9], '#2b2f3a');
        A('cp1', [0, -2.9, 0], [9, 6, .5], '#0b0d12'); A('cp1', [0, -2.9, .3], [8.4, 5.8, .15], '#7f1d1d'); A('cp2', [0, -2.7, 0], [10, 5.6, .5], '#0b0d12'); A('cp2', [0, -2.7, .3], [9.4, 5.4, .15], '#7f1d1d'); for (let i = 0; i < 4; i++) A('cp2', [-3.7 + i * 2.5, -6 + (i % 2) * .5, 0], [1.6, 1.8, .4], '#0b0d12'); },
      nodes: [['hnL', 'head', [2.9, 7.6, 0], () => ({ z: -.45 })], ['hnR', 'head', [-2.9, 7.6, 0], () => ({ z: .45 })], ['cp1', 'torso', [0, 7, -2.5], ck => ({ x: .14 + Math.sin(ck * 1.9) * .07 })], ['cp2', 'cp1', [0, -5.8, 0], ck => ({ x: .12 + Math.sin(ck * 1.9 - 1) * .16, z: Math.sin(ck * 1.3) * .04 })]],
      back: (g, v, ck) => smoke(g, v, ck, 12, ['#0b0d12', '#2a1220', '#1c1430'], 9, 20, .5),
      fx: (g, c) => { const { ck, sc, at } = c; if (c.faceOn) for (const e of [at('head', 1.6, 3.2, 3.9), at('head', -1.6, 3.2, 3.9)]) { glow(g, e[0], e[1], sc * (2.3 + .5 * Math.sin(ck * 4)), '255,45,45', .75); g.strokeStyle = 'rgba(255,60,60,.5)'; g.lineWidth = sc * .4; g.lineCap = 'round'; g.beginPath(); g.moveTo(e[0], e[1]); g.quadraticCurveTo(e[0] + sc * 1.5, e[1] - sc * (1 + Math.sin(ck * 6) * .6), e[0] + sc * 2.6, e[1] - sc * 2.2); g.stroke(); }
        for (let i = 0; i < 6; i++) { const x = c.gx + (i - 2.5) * sc * 2.8 + Math.sin(ck * .9 + i) * sc, r = sc * (1.7 + .5 * Math.sin(ck * 1.7 + i * 2)); dots(g, [[x, c.gy + sc * .2, .5]], r, i % 2 ? '#1c1430' : '#0b0d12'); } } },
    genie: { sk: 7, hs: 'bald', noHat: true, noLegs: true, float: ck => 3.6 + Math.sin(ck * 1.8) * .8, wide: 19,
      t: (g, w, h, s) => { fillAll(SKIN[7])(g, w, h); g.fillStyle = '#7e22ce'; if (s === 'f') { g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .36, 0); g.lineTo(w * .26, h * .8); g.lineTo(0, h * .8); g.moveTo(w, 0); g.lineTo(w * .64, 0); g.lineTo(w * .74, h * .8); g.lineTo(w, h * .8); g.fill(); g.fillStyle = '#facc15'; g.fillRect(w * .29, 0, 4, h * .8); g.fillRect(w * .66, 0, 4, h * .8); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(w * .4, h * .3, w * .2, 3); g.fillRect(w * .49, h * .45, 2, h * .3); } else g.fillRect(0, 0, w, h * .8); g.fillStyle = '#facc15'; g.fillRect(0, h * .82, w, h * .18); g.fillStyle = '#e11d48'; if (s === 'f') g.fillRect(w * .42, h * .84, w * .16, h * .13); },
      sl: '#7e22ce', fo: null, sh: '#0e7490',
      face: (g) => { g.fillStyle = '#0c4a6e'; g.fillRect(11, 21, 15, 4); g.fillRect(38, 21, 15, 4); g.fillStyle = '#fff'; g.fillRect(24, 50, 16, 5); },
      xb: (A) => { A('head', [0, 7.4, 0], [8.4, 1.8, 8.4], '#f8fafc'); A('head', [0, 8.9, 0], [7.4, 1.6, 7.4], '#fde68a'); A('head', [0, 10.2, 0], [5, 1.4, 5], '#f8fafc'); A('head', [0, 8.2, 4.1], [1.8, 1.8, .6], '#e11d48').gl = GPULSE; A('plume', [0, 1.6, 0], [1, 3.2, .4], '#22d3ee'); A('plume', [0, 3.3, 0], [1.6, 1.3, .5], '#f0abfc');
        for (const sd of [-1, 1]) { A(sd < 0 ? 'foreR' : 'foreL', [0, -2.7, 0], [2.7, 1.3, 2.8], '#facc15'); A(sd < 0 ? 'armR' : 'armL', [0, -2.6, 0], [2.8, .6, 2.9], '#facc15'); A('head', [sd * 3.8, 1.8, .2], [.4, 1.2, .8], '#facc15'); }
        [[6.6, 2.6, 4, .95], [5.4, 2.6, 3.4, .85], [4, 2.5, 2.8, .7], [2.6, 2.4, 2, .55]].forEach(([w, h, d, al], i) => { A('gt' + i, [0, -1.1, 0], [w, h, d], ['#22b8dc', '#38bdf8', '#67d3f5', '#a5e8fb'][i]).al = al; }); },
      nodes: [['plume', 'head', [0, 8.8, 4], ck => ({ x: -.15 + Math.sin(ck * 3) * .12 })], ['gt0', 'hips', [0, -.4, 0], ck => ({ z: Math.sin(ck * 2) * .12, x: .1 })], ['gt1', 'gt0', [0, -2.2, 0], ck => ({ z: Math.sin(ck * 2 - .7) * .24, x: .12 })], ['gt2', 'gt1', [0, -2.2, 0], ck => ({ z: Math.sin(ck * 2 - 1.4) * .34 })], ['gt3', 'gt2', [0, -2.1, 0], ck => ({ z: Math.sin(ck * 2 - 2.1) * .45 })]],
      fx: (g, c) => { const { ck, sc, at } = c, tip = at('gt3', 0, -2.2, 0), lx = c.gx + sc * 3.2, ly = c.gy; // his lamp on the ground: the smoke comes out of it
        for (let i = 0; i < 9; i++) { const u = (i / 9 + ck * .25) % 1, x = lx - sc * 2.8 + (tip[0] - lx + sc * 2.8) * u + Math.sin(u * 7 + ck * 3) * sc * .7 * (1 - u), y = ly - sc * 1.9 + (tip[1] - ly + sc * 1.9) * u; dots(g, [[x, y, .55 * Math.sin(u * PI) + .15]], sc * (.55 + u * .8), i % 2 ? '#a5e8fb' : '#e0f7ff'); }
        g.fillStyle = '#d99a0b'; g.beginPath(); g.ellipse(lx, ly - sc * .9, sc * 1.9, sc * .95, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(lx - sc * 1.2, ly - sc * 1.3); g.lineTo(lx - sc * 3, ly - sc * 2); g.lineTo(lx - sc * 1.2, ly - sc * .4); g.fill(); g.fillStyle = '#facc15'; g.fillRect(lx - sc * .9, ly - sc * 2.2, sc * 1.8, sc * .6); g.fillRect(lx - sc * .9, ly - sc * .2, sc * 1.8, sc * .4); g.strokeStyle = '#facc15'; g.lineWidth = sc * .4; g.beginPath(); g.arc(lx + sc * 2.1, ly - sc, sc * .8, -1.6, 1.8); g.stroke(); twinkle(g, [lx - sc * .6, ly - sc * 1.3], sc, ck, 0);
        for (let i = 0; i < 5; i++) twinkle(g, [c.gx + Math.cos(ck * .7 + i * 1.3) * sc * 7.5, at('torso', 0, 3, 0)[1] + Math.sin(ck * .9 + i * 2.2) * sc * 8], sc * .9, ck, i * 1.3, i % 2 ? '#fde047' : '#e9d5ff'); } },
    samurai: { noNeck: true, noTeeth: true, hs: 'bald', noHat: true, wide: 19.5,
      t: (g, w, h, s) => { fillAll('#b91c1c')(g, w, h); for (let y = 0; y < h; y += 11) { g.fillStyle = '#7f1d1d'; g.fillRect(0, y + 8, w, 3); g.fillStyle = '#facc15'; for (let x = 3; x < w; x += 10) g.fillRect(x, y + 2, 2, 5); } if (s === 'f') { g.fillStyle = '#111827'; g.beginPath(); g.arc(w / 2, h * .36, 11, 0, 7); g.fill(); g.fillStyle = '#facc15'; for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 - PI / 2; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 5, h * .36 + Math.sin(a) * 5, 3, 0, 7); g.fill(); } } },
      sl: '#1f2937', fo: '#b91c1c', ha: '#1f2937', sh: '#1f2937', kn: '#b91c1c', so: '#1f2937', bo: '#7c2d12',
      face: (g) => { g.fillStyle = '#1f2937'; g.fillRect(0, 44, 64, 20); g.fillStyle = '#b91c1c'; g.fillRect(6, 46, 52, 18); g.fillStyle = '#f8fafc'; for (let i = 0; i < 6; i++) g.fillRect(17 + i * 5, 52, 4, 4); g.fillStyle = '#7f1d1d'; g.fillRect(14, 59, 36, 2); g.fillStyle = '#111827'; g.fillRect(0, 0, 64, 14); },
      xb: (A) => { A('head', [0, 7.6, 0], [8.4, 2.4, 8.4], '#1f2937'); A('head', [0, 9.2, 0], [6.4, 1.2, 6.4], '#111827'); A('head', [0, 6.7, 4.4], [8.6, .5, 1.6], '#b91c1c'); A('head', [0, 10, 0], [1.2, .8, 1.2], '#facc15');
        [[-3.6, 11.6, 1.1], [-3, 10, 1.4], [-1.7, 9, 1.6], [0, 8.6, 1.8], [1.7, 9, 1.6], [3, 10, 1.4], [3.6, 11.6, 1.1]].forEach(([x, y, s2]) => { A('head', [x, y, 4.5], [s2, 1.7, .4], '#facc15', 1).gl = ck => 1 + Math.max(0, Math.sin(ck * 2 - x * .5)) * .3; });
        for (const sd of [-1, 1]) { A('head', [sd * 4.6, 4.6, -.6], [1, 3.4, 6], '#b91c1c'); A('head', [sd * 5, 3, -.6], [1, .8, 6.4], '#facc15'); const n = sd < 0 ? 'sodR' : 'sodL'; for (let i = 0; i < 3; i++) A(n, [sd * .3, -.5 - i * 1.3, 0], [.9, 1.15, 4], i % 2 ? '#7f1d1d' : '#dc2626'); }
        A('head', [0, 3.6, -4.4], [8.4, 4.6, .8], '#b91c1c'); for (let i = 0; i < 4; i++) A('skt', [-3 + i * 2, -1.4, 2.3], [1.8, 2.8, .4], i % 2 ? '#dc2626' : '#b91c1c'); A('hips', [3.9, .6, -1], [.7, .8, 7.6], '#111827'); A('hips', [3.9, .6, 3], [1.4, 1.4, .3], '#facc15'); },
      nodes: [['sodL', 'armL', [1.6, .8, 0], ck => ({ z: .12 + Math.sin(ck * 2.4) * .07 })], ['sodR', 'armR', [-1.6, .8, 0], ck => ({ z: -.12 - Math.sin(ck * 2.4 + .5) * .07 })], ['skt', 'hips', [0, -.3, 0], ck => ({ x: -.04 - Math.abs(Math.sin(ck * 1.8)) * .06 })]],
      back: (g, v, ck) => { const sc = v.sc, x = v.cx - sc * 4.4, y0 = v.cy - 30 * sc; g.fillStyle = '#451a03'; g.fillRect(x - sc * .25, y0, sc * .5, sc * 21); g.fillRect(x - sc * 3.4, y0, sc * 3.6, sc * .4); // his banner with a football on it
        const N = 14, h = 13 * sc; for (let i = 0; i < N; i++) { const p = ck * 2.4 - i * .4, dx = Math.sin(p) * sc * .4 * (i / N); g.fillStyle = shadeOf(i < 2 || i > 11 ? '#facc15' : '#f8fafc', .9 + .1 * Math.cos(p)); g.fillRect(x - sc * 3.4 + dx, y0 + sc * .4 + i * h / N, sc * 3.1, h / N + .7); }
        g.fillStyle = '#b91c1c'; g.beginPath(); g.arc(x - sc * 1.85 + Math.sin(ck * 2.4 - 2.4) * sc * .2, y0 + sc * 6, sc * 1.2, 0, 7); g.fill(); g.fillStyle = '#f8fafc'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 - PI / 2; g.lineTo(x - sc * 1.85 + Math.sin(ck * 2.4 - 2.4) * sc * .2 + Math.cos(a) * sc * .55, y0 + sc * 6 + Math.sin(a) * sc * .55); } g.fill(); },
      fx: (g, c) => { const { ck, sc } = c; for (let i = 0; i < 10; i++) { const u = (ck * .16 + rnd(i)) % 1, x = c.gx + ((rnd(i + 20) - .5) * 19 + Math.sin(u * 9 + i) * 1.6 - u * 3) * sc; g.save(); g.translate(x, c.gy - (1 - u) * 29 * sc); g.rotate(u * 9 + i); g.globalAlpha = Math.min(1, u * 6, (1 - u) * 6); g.fillStyle = i % 2 ? '#fbcfe8' : '#f9a8d4'; g.beginPath(); g.ellipse(0, 0, sc * .75, sc * .4, 0, 0, 7); g.fill(); g.restore(); } } },
    ghostpir: { noEye: true, noTeeth: true, sk: 8, hs: 'bald', noHat: true, noLegs: true, ghostly: .84, float: ck => 2.4 + Math.sin(ck * 1.5) * .9, wide: 19,
      t: (g, w, h, s) => { fillAll('#115e59')(g, w, h); if (s === 'f') { g.fillStyle = '#ccfbf1'; for (let i = 0; i < 4; i++) { g.fillRect(w * .3, h * (.12 + i * .16), w * .4, 5); } g.fillRect(w * .47, h * .08, w * .06, h * .62); g.fillStyle = '#0f3f3c'; g.fillRect(0, 0, w * .22, h); g.fillRect(w * .78, 0, w * .22, h); g.fillStyle = '#facc15'; for (let y = h * .15; y < h * .8; y += 14) { g.fillRect(w * .16, y, 4, 4); g.fillRect(w * .78, y, 4, 4); } } g.fillStyle = '#042f2e'; g.fillRect(0, h * .84, w, 6); },
      sl: '#115e59', fo: '#0f3f3c', ha: null, sh: '#115e59',
      face: (g, l, w) => { g.fillStyle = '#042f2e'; g.beginPath(); g.ellipse(18, 34, 9, 8, 0, 0, 7); g.ellipse(46, 34, 9, 8, 0, 0, 7); g.fill(); g.fillStyle = '#5eead4'; g.beginPath(); g.arc(46, 34, 4, 0, 7); g.fill(); g.fillStyle = '#042f2e'; g.fillRect(20, 48, 24, 8); g.fillStyle = '#ccfbf1'; for (let i = 0; i < 4; i++) g.fillRect(21 + i * 6, 48, 4, 4 + (i % 2) * 2); g.strokeStyle = '#042f2e'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 18); g.lineTo(w, 38); g.stroke(); },
      xb: (A) => { A('head', [0, 7.8, 0], [10.4, 1, 8.6], '#0f3f3c'); A('head', [0, 9.1, -.2], [7, 2, 6], '#115e59'); A('head', [4.6, 8.9, 0], [1.2, 1.4, 7.4], '#0f3f3c'); A('head', [-4.6, 8.9, 0], [1.2, 1.4, 7.4], '#0f3f3c'); A('head', [0, 9.3, 3], [1.5, 1.4, .3], '#ccfbf1'); A('head', [-.35, 9.4, 3.2], [.35, .4, .2], '#042f2e'); A('head', [.35, 9.4, 3.2], [.35, .4, .2], '#042f2e');
        [[7, 3, 4.4], [5.8, 3, 3.8], [4.2, 3, 3]].forEach(([w, h, d], i) => { A('wsp' + i, [0, -1.2, 0], [w, h, d], ['#0f766e', '#14b8a6', '#5eead4'][i]).al = [.75, .55, .35][i]; }); for (let i = 0; i < 3; i++) A('wsp2', [-1.4 + i * 1.4, -3.2, 0], [.9, 1.6 + (i % 2), 1], '#99f6e4').al = .3;
        A('lant', [0, -1.2, 0], [.25, 2.2, .25], '#0f3f3c'); A('lant', [0, -2.4, 0], [2.2, .4, 2.2], '#0f3f3c'); A('lant', [0, -3.6, 0], [1.6, 2, 1.6], '#99f6e4').gl = ck => 1 + Math.sin(ck * 9) * .15; A('lant', [0, -4.8, 0], [2.2, .4, 2.2], '#0f3f3c'); },
      nodes: [['wsp0', 'hips', [0, -.4, 0], ck => ({ z: Math.sin(ck * 1.7) * .1, x: .12 })], ['wsp1', 'wsp0', [0, -2.5, 0], ck => ({ z: Math.sin(ck * 1.7 - .8) * .2, x: .15 })], ['wsp2', 'wsp1', [0, -2.5, 0], ck => ({ z: Math.sin(ck * 1.7 - 1.6) * .3, x: .15 })], ['lant', 'foreR', [0, -4.6, .4], ck => ({ z: Math.sin(ck * 2.2) * .35, x: Math.sin(ck * 1.6) * .2 })]],
      back: (g, v, ck) => { for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + ck * .5, x = v.cx + Math.cos(a) * 7.6 * v.sc, y = v.cy - (9 + Math.sin(a) * 3 + Math.sin(ck * 2 + i) * 1.4) * v.sc; ghostFlame(g, x, y, v.sc * (1.3 + .3 * Math.sin(ck * 5 + i)), ck + i); } },
      fx: (g, c) => { const { ck, sc, at } = c, p = at('lant', 0, -3.6, 0); glow(g, p[0], p[1], sc * (3.6 + .5 * Math.sin(ck * 8)), '94,234,212', .6); if (c.faceOn) { const e = at('head', -1.55, 3.1, 3.8); glow(g, e[0], e[1], sc * 1.9, '94,234,212', .5 + .4 * Math.sin(ck * 3)); } } },
    vikingw: { noNeck: true, noTeeth: true, hs: 'bald', noHat: true, wide: 19.5,
      t: (g, w, h, s) => { fillAll('#6b4423')(g, w, h); g.fillStyle = '#4a2c14'; for (let i = 0; i < 26; i++) g.fillRect((i * 23) % w, (i * 37) % h, 3, 7); if (s !== 's') { g.strokeStyle = '#d6b07a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h * .7); g.moveTo(w, 0); g.lineTo(0, h * .7); g.stroke(); if (s === 'f') { g.fillStyle = '#cbd5e1'; g.beginPath(); g.arc(w / 2, h * .35, 8, 0, 7); g.fill(); g.fillStyle = '#1d4ed8'; g.beginPath(); g.arc(w / 2, h * .35, 4, 0, 7); g.fill(); } } g.fillStyle = '#2a1608'; g.fillRect(0, h * .8, w, 8); g.fillStyle = '#facc15'; if (s === 'f') g.fillRect(w * .42, h * .78, w * .16, 11); },
      sl: '#d6c2a0', fo: null, sh: '#4a2c14', kn: '#6b4423', so: '#d6c2a0', bo: '#4a2c14',
      face: (g) => { g.fillStyle = '#c2552b'; g.fillRect(9, 20, 18, 5); g.fillRect(37, 20, 18, 5); g.fillStyle = '#1d4ed8'; g.fillRect(6, 40, 10, 2); g.fillRect(6, 44, 8, 2); g.fillRect(48, 40, 10, 2); g.fillRect(50, 44, 8, 2); },
      xb: (A) => { A('head', [0, 7.4, 0], [8, 2.4, 8], '#94a3b8'); A('head', [0, 8.9, 0], [6, 1.2, 6], '#cbd5e1'); A('head', [0, 6.6, 0], [8.3, .9, 8.3], '#b8862b'); A('head', [0, 5.4, 4], [1, 2.4, .5], '#b8862b');
        for (const sd of [-1, 1]) { [[4.9, 7.6, 1.9], [6.2, 8.6, 1.7], [6.9, 10.2, 1.4], [6.7, 11.8, 1.1], [6.1, 13, .7]].forEach(([x, y, s2], i) => A('head', [sd * x, y, 0], [s2, i ? 1.9 : 1.6, s2], ['#e7dcc0', '#f5f0dc', '#f5f0dc', '#fffbeb', '#a16207'][i])); A('head', [sd * 3, 1.6, 3.6], [1.6, 3, .8], '#c2552b'); const a = sd < 0 ? 'armR' : 'armL'; A(a, [sd * .3, .3, 0], [4, 1.8, 4.2], '#8b7355'); A(a, [sd * .5, -.8, 0], [3.6, .8, 3.8], '#a89070'); A(sd < 0 ? 'foreR' : 'foreL', [0, -2.4, 0], [2.6, 1.2, 2.7], '#6b4423'); const b = sd < 0 ? 'brR' : 'brL'; A(b, [0, -1.2, 0], [1.2, 2.6, 1], '#c2552b'); A(b, [0, -2.5, 0], [1.3, .5, 1.1], '#facc15'); A(b, [0, -3.2, 0], [.9, 1, .8], '#e07a45'); }
        A('head', [0, .4, 3.7], [6.6, 2.4, 1], '#c2552b'); A('head', [0, 1.9, 4], [4.2, .8, .6], '#e07a45'); A('fur', [0, -4, 0], [8.8, 8.6, .8], '#8b7355'); for (let i = 0; i < 5; i++) A('fur', [-3.6 + i * 1.8, -8.8, 0], [1.4, 1.6, .7], i % 2 ? '#a89070' : '#8b7355'); A('torso', [0, 7.3, -.4], [8.2, 1.3, 5], '#a89070'); },
      nodes: [['brL', 'head', [1.3, -.6, 3.8], ck => ({ z: Math.sin(ck * 2.6) * .2 })], ['brR', 'head', [-1.3, -.6, 3.8], ck => ({ z: Math.sin(ck * 2.6 + .7) * .2 })], ['fur', 'torso', [0, 7, -2.8], ck => ({ x: .1 + Math.abs(Math.sin(ck * 1.6)) * .1 })]],
      back: (g, v, ck) => { for (let i = 0; i < 3; i++) { g.strokeStyle = ['rgba(52,211,153,.4)', 'rgba(34,211,238,.32)', 'rgba(167,139,250,.32)'][i]; g.lineWidth = v.sc * 2.4; g.lineCap = 'round'; g.beginPath(); for (let x = -9; x <= 9; x++) g.lineTo(v.cx + x * v.sc, v.cy - (21 + i * 3 + Math.sin(x * .45 + ck * 1.3 + i) * 1.5) * v.sc); g.stroke(); } }, // northern lights
      fx: (g, c) => { snow(g, c, 12); const u = (c.ck * .45) % 1, m = c.at('head', 0, 2, 4.6); if (u < .6 && c.faceOn) dots(g, [0, 1, 2].map(i => [m[0] + (u * 6 + i) * c.sc * .7, m[1] - u * i * c.sc, .5 * (1 - u / .6)]), c.sc * (.6 + u * 2), '#e0f2fe'); } },
    ufo: { noTeeth: true, sk: 9, hs: 'bald', noHat: true, noLegs: true, wide: 21, float: ck => 3.2 + Math.sin(ck * 2) * .7,
      t: (g, w, h, s) => { fillAll('#4c1d95')(g, w, h); g.fillStyle = '#a3e635'; g.fillRect(0, h * .1, w, 3); if (s === 'f') { g.beginPath(); g.arc(w / 2, h * .45, 10, 0, 7); g.fill(); g.fillStyle = '#4c1d95'; g.beginPath(); g.ellipse(w / 2, h * .45, 7, 3, 0, 0, 7); g.fill(); g.fillRect(w / 2 - 3, h * .36, 6, 5); } },
      sl: '#4c1d95', fo: null, sh: '#475569',
      face: (g, l, w, h) => { g.fillStyle = SKIN[9]; g.fillRect(0, 0, w, h); g.fillStyle = '#0b0f17'; g.save(); g.translate(18, 30); g.rotate(.4); g.beginPath(); g.ellipse(0, 0, 11, 8, 0, 0, 7); g.fill(); g.restore(); g.save(); g.translate(46, 30); g.rotate(-.4); g.beginPath(); g.ellipse(0, 0, 11, 8, 0, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.fillRect(13, 25, 4, 4); g.fillRect(43, 25, 4, 4); g.fillStyle = '#166534'; g.fillRect(27, 50, 10, 3); g.fillRect(30, 43, 1, 2); g.fillRect(34, 43, 1, 2); },
      xb: (A) => { A('head', [0, 7.9, -.4], [6.4, 1.4, 6.6], '#86efac'); A('head', [0, 8.9, -.8], [4.4, 1, 4.6], '#86efac'); A('eyst', [0, 1.4, 0], [.4, 2.8, .4], '#4ade80'); A('eyst', [0, 3.2, 0], [1.5, 1.5, 1.5], '#d9f99d').gl = GPULSE;
        [[17, 1, 8], [8, 1, 17], [14, 1, 13]].forEach(s => A('sauc', [0, 0, 0], s, '#94a3b8')); [[11.5, 1.2, 7], [7, 1.2, 11.5], [10, 1.2, 10]].forEach(s => A('sauc', [0, 1, 0], s, '#cbd5e1')); A('sauc', [0, -1, 0], [9.5, 1.2, 9.5], '#64748b'); A('sauc', [0, -1.9, 0], [5.5, .8, 5.5], '#a3e635').gl = ck => 1 + Math.sin(ck * 6) * .3;
        for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, r = i % 2 ? 9.1 : 8.3; A('sauc', [Math.cos(a) * r, .05, Math.sin(a) * r], [1.3, 1.1, 1.3], ck => Math.floor(ck * 5 + i) % 3 ? ['#f43f5e', '#facc15', '#22d3ee', '#a3e635'][i % 4] : '#ffffff'); } },
      nodes: [['sauc', 'hips', [0, -1.2, 0], ck => ({ y: ck * 1.2 })], ['eyst', 'head', [0, 9, -.8], ck => ({ z: Math.sin(ck * 3) * .3, x: Math.sin(ck * 2.1) * .15 })]],
      back: (g, v, ck, at) => { const p = at('hips', 0, -3, 0), y1 = v.cy + v.sc * .6, gr = g.createLinearGradient(0, p[1], 0, y1); gr.addColorStop(0, 'rgba(190,242,100,.75)'); gr.addColorStop(1, 'rgba(190,242,100,.12)'); g.fillStyle = gr; const w = 6 + Math.sin(ck * 5) * .5; g.beginPath(); g.moveTo(p[0] - 2.6 * v.sc, p[1]); g.lineTo(p[0] + 2.6 * v.sc, p[1]); g.lineTo(p[0] + w * v.sc, y1); g.lineTo(p[0] - w * v.sc, y1); g.fill();
        for (let i = 0; i < 3; i++) { const u = (ck * .8 + i / 3) % 1, y = y1 + (p[1] - y1) * u, r = (w - (w - 2.6) * u) * v.sc; g.strokeStyle = `rgba(236,252,203,${(.8 * (1 - u)).toFixed(2)})`; g.lineWidth = v.sc * .3; g.beginPath(); g.ellipse(p[0], y, r, r * .22, 0, 0, 7); g.stroke(); } } },
    neonbot: { noEye: true, noTeeth: true, sk: 10, hs: 'bald', noHat: true,
      t: (g, w, h, s) => { fillAll('#0b0f1a')(g, w, h); g.strokeStyle = '#1e293b'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); if (s === 'b') { g.fillStyle = '#1e293b'; for (let y = 12; y < h - 10; y += 9) g.fillRect(14, y, w - 28, 4); } },
      sl: '#111827', fo: '#0b0f1a', ha: '#1e293b', sh: '#0b0f1a', kn: '#1e293b', so: '#111827', bo: '#0b0f1a',
      face: (g, l, w, h) => { g.fillStyle = '#0b0f1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e293b'; g.fillRect(4, 18, 56, 26); g.fillStyle = '#020617'; g.fillRect(6, 20, 52, 22); },
      xb: (A) => { const N = d => ck => hue(ck * .12 + d);
        for (const sd of [-1, 1]) { const a = sd < 0 ? 'armR' : 'armL', f = sd < 0 ? 'foreR' : 'foreL', L = sd < 0 ? 'legR' : 'legL'; A(a, [0, .3, 0], [3, .5, 3.1], N(.1)); A(a, [sd * 1.35, -1.6, 0], [.2, 2.6, .5], N(.2)); A(f, [0, -.4, 0], [2.4, .35, 2.5], N(.3)); A(f, [0, -3, 0], [2.4, .35, 2.5], N(.4)); A(L, [sd * 1.75, -1.3, 0], [.2, 2.4, .5], N(.5)); A(L, [0, -4.3, 0], [3.2, .35, 3.2], N(.6)); A(L, [0, -8.1, 0], [3.3, .35, 3.4], N(.7)); A('head', [sd * 3.9, 4, 0], [.7, 2.8, 2.8], '#1e293b'); A('head', [sd * 4.3, 4, 0], [.3, 1.6, 1.6], N(0)); }
        A('head', [0, 7.6, 0], [1, .8, 7.4], N(.15)); A('fin', [0, 1.2, 0], [.5, 2.6, 4.4], N(.25)); A('hips', [0, .7, 0], [7.8, .4, 4.3], N(.45)); A('torso', [0, 7.1, 0], [5.4, .4, 4.3], N(.05)); },
      nodes: [['fin', 'head', [0, 7.8, -.8], ck => ({ z: Math.sin(ck * 14) * .03 })]],
      back: (g, v, ck) => { const y0 = v.cy + v.sc * 1.2; g.lineWidth = Math.max(1, v.sc * .16); g.strokeStyle = hue(ck * .12 + .2); for (let i = 0; i < 4; i++) { const u = (i / 4 + ck * .25) % 1; g.globalAlpha = .6 * (1 - u); g.beginPath(); g.ellipse(v.cx, y0 - v.sc * 1.2, v.sc * (3 + u * 6.5), v.sc * (.8 + u * 1.6), 0, 0, 7); g.stroke(); } g.globalAlpha = 1; },
      fx: (g, c) => { const { ck, sc, at } = c; if (c.chestOn) for (let i = 0; i < 7; i++) { const hh = 1 + Math.abs(Math.sin(ck * (4 + i * .7) + i * 1.9)) * 3.4, x = -2.55 + i * .85; quad(g, at, 'torso', [[x - .3, 1.4 + hh], [x + .3, 1.4 + hh], [x + .3, 1.4], [x - .3, 1.4]], 2.15, hue(ck * .12 + i * .07)); }
        if (c.faceOn) { const blink = Math.sin(ck * 1.1) > .97 ? .15 : 1, look2 = Math.sin(ck * .9) * .5; for (const x of [-1.5, 1.5]) quad(g, at, 'head', [[x - .9 + look2, 3.75 + .75 * blink], [x + .9 + look2, 3.75 + .75 * blink], [x + .6 + look2, 3.75 - .75 * blink], [x - .6 + look2, 3.75 - .75 * blink]], 3.7, hue(ck * .12 + .5)); const e = at('head', 0, 3.7, 3.7); glow(g, e[0], e[1], sc * 4.5, '34,211,238', .22); } } },
    cactus: { hs: 'bald', noHat: true, hood: '#22a350', noLegs: true, wide: 19,
      t: (g, w, h) => { fillAll('#22a350')(g, w, h); g.fillStyle = '#167a3a'; for (let x = 4; x < w; x += 12) g.fillRect(x, 0, 4, h); g.fillStyle = '#fef9c3'; for (let i = 0; i < 14; i++) g.fillRect((i * 12 + 10) % w, (i * 19 + 5) % h, 2, 4); },
      sl: '#22a350', fo: '#22a350', ha: '#1c8f45', sh: '#22a350',
      xb: (A) => { hoodBoxes(A, '#22a350', .5); A('head', [0, 8.8, 0], [6.6, 1.2, 6.6], '#22a350'); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; A('head', [Math.cos(a) * 4.7, 1.4 + (i * 2.3) % 6, Math.sin(a) * 4.7], [.3, .3, .3], '#fef9c3'); } for (const n of ['armL', 'armR']) { A(n, [0, .3, 1.5], [.3, .3, .8], '#fef9c3'); A(n, [0, -1.6, 1.6], [.3, .3, .8], '#fef9c3'); }
        for (let i = 0; i < 5; i++) A('pt' + i, [0, 1, 0], [1.5, 2.2, .5], i % 2 ? '#f472b6' : '#ec4899'); A('head', [0, 9.9, 0], [1.4, 1, 1.4], '#facc15');
        A('hips', [0, -4.8, 0], [8.4, 8.4, 6.4], '#c2622d'); A('hips', [0, -1.2, 0], [9.6, 1.8, 7.6], '#d97742'); A('hips', [0, -.2, 0], [8.4, .3, 6.4], '#78431f'); A('hips', [0, -5.2, 3.25], [8.45, 1.2, .1], '#fde68a'); A('hips', [0, -9.2, 0], [7.2, .8, 5.4], '#a14e20'); },
      nodes: [0, 1, 2, 3, 4].map(i => ['pt' + i, 'head', [Math.sin(i * Math.PI * .4) * .6, 9.6, Math.cos(i * Math.PI * .4) * .6], ck => ({ y: i * PI * .4, x: .35 + .75 * (.5 + .5 * Math.sin(ck * 1.3)) })]),
      back: (g, v, ck) => { const x = v.cx - 5.6 * v.sc, y = v.cy - 25 * v.sc; glow(g, x, y, v.sc * 6, '251,191,36', .5); g.save(); g.translate(x, y); g.rotate(ck * .4); g.fillStyle = '#fbbf24'; for (let i = 0; i < 8; i++) { g.rotate(PI / 4); g.fillRect(-v.sc * .25, -v.sc * 3.9, v.sc * .5, v.sc * 1.1); } g.beginPath(); g.arc(0, 0, v.sc * 2.3, 0, 7); g.fill(); g.restore(); },
      fx: (g, c) => { const { ck, sc } = c, u = (ck * .22) % 1, x = c.gx + (u * 2 - 1) * 12 * sc, y = c.gy - sc * (1.2 + Math.abs(Math.sin(ck * 4)) * 1.8); g.save(); g.translate(x, y); g.rotate(ck * 5); g.strokeStyle = '#a16207'; g.lineWidth = sc * .22; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(0, 0, sc * 1.5, sc * (.4 + i * .25), i * .7, 0, 7); g.stroke(); } g.restore(); } }, // a tumbleweed rolls by
    snowman: { noNeck: true, noTeeth: true, hs: 'bald', noHat: true, hood: '#f8fafc', noLegs: true, sk: 11, wide: 19,
      t: (g, w, h, s) => { fillAll('#f8fafc')(g, w, h); g.fillStyle = '#dbeafe'; for (let i = 0; i < 10; i++) g.fillRect((i * 29) % w, (i * 17) % h, 5, 3); if (s === 'f') { g.fillStyle = '#111827'; for (const y of [.3, .55, .8]) { g.beginPath(); g.arc(w / 2, h * y, 4, 0, 7); g.fill(); } } },
      sl: '#f8fafc', fo: '#92400e', ha: '#dc2626', sh: '#f8fafc',
      face: (g, l, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827'; g.beginPath(); g.arc(18, 28, 5.5, 0, 7); g.arc(46, 28, 5.5, 0, 7); g.fill(); [[14, 47], [22, 52], [32, 54], [42, 52], [50, 47]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }); g.fillStyle = 'rgba(251,113,133,.35)'; g.fillRect(6, 38, 10, 6); g.fillRect(48, 38, 10, 6); },
      xb: (A) => { hoodBoxes(A, '#f8fafc', .3); A('nose', [0, 0, 1], [1.3, 1.3, 2], '#f97316'); A('nose', [0, 0, 2.6], [.8, .8, 1.6], '#fb923c'); A('hatp', [0, 0, 0], [9.6, .6, 9.6], '#1f2937'); A('hatp', [0, 2.4, 0], [6.4, 4.4, 6.4], '#1f2937'); A('hatp', [0, 1, 0], [6.6, 1.2, 6.6], '#dc2626'); A('hatp', [2.2, 1.4, 3.4], [1.8, 1.2, .3], '#16a34a');
        A('torso', [0, 7.2, 0], [8, 1.8, 5.4], '#dc2626'); A('scf', [0, -1.8, 0], [1.8, 3.8, .6], '#dc2626'); A('scf', [0, -2.6, .05], [1.85, .7, .6], '#f8fafc'); A('scf', [0, -4.1, 0], [1.8, .8, .6], '#f8fafc');
        A('hips', [0, -2.2, 0], [11, 3.6, 8.4], '#f8fafc'); A('hips', [0, -5.6, 0], [12.4, 4.4, 9.8], '#f1f5f9'); A('hips', [0, -8.8, 0], [10.8, 2.2, 8.6], '#e2e8f0'); A('hips', [0, -3, 4.3], [1.2, 1.2, .3], '#111827'); A('hips', [0, -5.8, 5], [1.2, 1.2, .3], '#111827'); },
      nodes: [['nose', 'head', [0, 3, 3.6], ck => ({ y: Math.sin(ck * 5) * .12 * (Math.sin(ck * .8) > .3 ? 1 : 0), x: Math.sin(ck * 1.4) * .05 })], ['hatp', 'head', [0, 7.9, 0], ck => ({ z: .12, x: -(Math.max(0, Math.sin(ck * 1.2)) ** 10) * .35 })], ['scf', 'torso', [2.4, 6.8, 2.7], ck => ({ z: .1 + Math.sin(ck * 2.8) * .22, x: -.1 - Math.abs(Math.sin(ck * 2)) * .2 })]],
      fx: (g, c) => { snow(g, c, 16); g.fillStyle = '#f8fafc'; for (let i = 0; i < 5; i++) dots(g, [[c.gx + (i - 2) * c.sc * 3.1, c.gy + c.sc * .5, .95]], c.sc * (1.3 + (i % 2) * .4), '#f8fafc'); } },
    golem: { noEye: true, noNeck: true, noTeeth: true, sk: 10, hs: 'bald', noHat: true, wide: 19,
      t: (g, w, h, s) => { fillAll('#292524')(g, w, h); g.fillStyle = '#1c1917'; for (let i = 0; i < 9; i++) g.fillRect((i * 27) % w, (i * 19) % h, 12, 8); lavaLines(g, w, h, s === 'f' ? [[[.5, 0], [.42, .25], [.58, .45], [.45, .7], [.52, 1]], [[.42, .25], [.15, .35], [0, .3]], [[.58, .45], [.85, .5], [1, .42]], [[.45, .7], [.2, .85]]] : [[[.3, 0], [.4, .4], [.25, .7], [.35, 1]], [[.4, .4], [.8, .55], [1, .5]]]); },
      sl: '#292524', fo: '#1c1917', ha: '#44403c', sh: '#1c1917', kn: '#292524', so: '#292524', bo: '#1c1917', bigBoot: 1.15,
      face: (g, l, w, h) => { g.fillStyle = '#292524'; g.fillRect(0, 0, w, h); lavaLines(g, w, h, [[[.1, 0], [.2, .2], [.08, .4]], [[.9, 1], [.8, .8], [1, .65]], [[.5, 0], [.55, .16], [.48, .28]]]); g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(10, 26); g.lineTo(26, 32); g.lineTo(24, 40); g.lineTo(12, 38); g.moveTo(54, 26); g.lineTo(38, 32); g.lineTo(40, 40); g.lineTo(52, 38); g.fill(); g.fillStyle = '#f97316'; g.fillRect(18, 50, 28, 6); g.fillStyle = '#292524'; for (let i = 0; i < 4; i++) g.fillRect(21 + i * 7, 50 + (i % 2) * 3, 4, 3); },
      xb: (A) => { const hot = i => ck => 1 + .45 * Math.sin(ck * 2.4 + i); for (const sd of [-1, 1]) { const a = sd < 0 ? 'armR' : 'armL', f = sd < 0 ? 'foreR' : 'foreL', L = sd < 0 ? 'legR' : 'legL'; A(a, [sd * .5, .3, 0], [4.4, 2.6, 4.2], '#44403c'); A(a, [sd * .7, 1.8, .3], [2.2, 1.2, 2], '#292524'); A(a, [sd * .5, -1.2, 0], [3, .4, 3], '#f97316').gl = hot(1); A(f, [0, -.1, 0], [2.3, .5, 2.4], '#fb923c').gl = hot(2); A(f, [0, -3, 0], [3.2, 2.2, 3.2], '#44403c'); A(L, [0, -4.4, 0], [3.1, .5, 3.1], '#f97316').gl = hot(3); A('head', [sd * 3, 8.2, -.4], [2, 2, 2.4], '#44403c'); A('head', [sd * 3.6, 9.8, -.4], [1, 1.6, 1.2], '#292524'); A('head', [sd * 3.7, 11, -.4], [.6, 1, .8], '#fb923c').gl = hot(4); }
        A('head', [0, 7.9, 0], [4, 1.2, 5], '#292524'); A('head', [0, 8.7, 0], [2, .7, 2.6], '#fb923c').gl = hot(0); A('torso', [0, 4.4, -2.6], [5.4, 4, 1.8], '#44403c'); A('hips', [0, .6, 0], [7.8, .5, 4.3], '#f97316').gl = hot(2.5); },
      back: (g, v, ck) => { glow(g, v.cx, v.cy - 11 * v.sc, v.sc * (12 + Math.sin(ck * 2.4)), '249,115,22', .38); g.fillStyle = '#ea580c'; g.beginPath(); g.ellipse(v.cx, v.cy, v.sc * (7.6 + .3 * Math.sin(ck * 2)), v.sc * 2.1, 0, 0, 7); g.fill(); g.fillStyle = '#fbbf24'; g.beginPath(); g.ellipse(v.cx, v.cy, v.sc * 5.8, v.sc * 1.5, 0, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { const u = (ck * .8 + i / 4) % 1; dots(g, [[v.cx + (i - 1.5) * 3.6 * v.sc, v.cy + v.sc * (.4 - u), 1 - u]], v.sc * (.3 + u * .9), '#fde047'); } },
      fx: (g, c) => { const { ck, sc } = c; for (let i = 0; i < 12; i++) { const u = (ck * .4 + rnd(i)) % 1; dots(g, [[c.gx + ((rnd(i + 5) - .5) * 15 + Math.sin(u * 8 + i) * 1.4) * sc, c.gy - u * 27 * sc, 1 - u]], sc * (.5 - u * .3), i % 3 ? '#fb923c' : '#fde047'); } if (c.faceOn) for (const x of [-1.6, 1.6]) { const e = c.at('head', x, 3.4, 3.8); glow(g, e[0], e[1], sc * 1.9, '253,224,71', .5 + .2 * Math.sin(ck * 3)); } } },
    jelly: { sk: 12, hs: 'bald', noHat: true, noLegs: true, wide: 19, float: ck => 3.4 + Math.abs(Math.sin(ck * 1.5)) * 1.5,
      t: (g, w, h, s) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f0abfc'); gr.addColorStop(1, '#818cf8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc((i * 23 + 8) % w, (i * 31 + 9) % h, 2 + (i % 3), 0, 7); g.fill(); } },
      sl: '#e9b0fd', fo: '#c4b5fd', ha: '#a5b4fc', sh: '#a78bfa',
      xb: (A) => { [[10.4, 1.4, 10.4, 6.8, '#f0abfc'], [9.6, 1.8, 9.6, 8.2, '#f5c2fe'], [7.6, 1.4, 7.6, 9.7, '#fad7ff'], [4.8, 1, 4.8, 10.8, '#fdf0ff']].forEach(([w, h, d, y, c]) => { A('head', [0, y, 0], [w, h, d], c).al = .78; }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; A('head', [Math.cos(a) * 4.9, 5.8, Math.sin(a) * 4.9], [1.5, 1, 1.5], i % 2 ? '#e879f9' : '#f5d0fe').al = .85; }
        for (let i = 0; i < 6; i++) { const c = ['#e879f9', '#a5b4fc', '#f0abfc'][i % 3]; A('ta' + i, [0, -1.7, 0], [1.1, 3.6, 1.1], c).al = .85; A('tb' + i, [0, -1.7, 0], [.8, 3.6, .8], c).al = .65; A('tb' + i, [0, -3.7, 0], [1, 1, 1], '#fef9c3').gl = ck => 1 + .3 * Math.sin(ck * 4 + i); } },
      nodes: [0, 1, 2, 3, 4, 5].flatMap(i => { const a = i / 6 * Math.PI * 2; return [['ta' + i, 'hips', [Math.cos(a) * 2.7, -.4, Math.sin(a) * 1.7], ck => ({ z: Math.cos(a) * .12 + Math.sin(ck * 3 + i) * .28, x: -Math.sin(a) * .12 + Math.sin(ck * 2.3 + i * 2) * .22 })], ['tb' + i, 'ta' + i, [0, -3.4, 0], ck => ({ z: Math.sin(ck * 3 + i - 1) * .5, x: Math.sin(ck * 2.3 + i * 2 - 1) * .35 })]]; }),
      back: (g, v, ck, at) => { const p = at('head', 0, 6, 0); glow(g, p[0], p[1], v.sc * (9 + Math.sin(ck * 3)), '232,121,249', .4); },
      fx: (g, c) => { const { ck, sc } = c; g.lineWidth = Math.max(1, sc * .18); for (let i = 0; i < 9; i++) { const u = (ck * .22 + rnd(i)) % 1, x = c.gx + ((rnd(i + 11) - .5) * 17 + Math.sin(u * 10 + i)) * sc, y = c.gy - u * 28 * sc, r = sc * (.4 + rnd(i + 2) * .7); g.globalAlpha = Math.sin(u * PI) * .9; g.strokeStyle = '#a5f3fc'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - r * .5, y - r * .5, r * .35, r * .35); } g.globalAlpha = 1; } },
    phoenix: { noNeck: true, hs: 'bald', noHat: true, hood: '#dc2626', wide: 25, float: ck => 1.8 + Math.sin(ck * 5) * .7,
      t: (g, w, h, s) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dc2626'); gr.addColorStop(.6, '#f97316'); gr.addColorStop(1, '#facc15'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,240,180,.5)'; g.lineWidth = 2; for (let r = 0; r < 6; r++) for (let x = (r % 2) * 6; x < w + 6; x += 12) { g.beginPath(); g.arc(x, r * 11, 6, 0, PI); g.stroke(); } },
      sl: '#dc2626', fo: '#f97316', ha: '#facc15', sh: '#f97316', kn: '#facc15', so: '#f59e0b', bo: '#b45309',
      xb: (A) => { hoodBoxes(A, '#dc2626', .2); A('head', [0, 7, 4.7], [2.4, 1, 1.8], '#fbbf24'); A('head', [0, 6.4, 5.3], [1.4, .7, 1.2], '#d97706'); for (let i = 0; i < 4; i++) { A('crst' + (i % 2), [(i - 1.5) * .9, 1.6 + (i === 1 || i === 2 ? .7 : 0), -i * .3], [.9, 3.4, 1.1], ['#f97316', '#facc15', '#fb923c', '#fde047'][i]).gl = GPULSE; }
        for (const sd of [-1, 1]) { const a = sd < 0 ? 'wAR' : 'wAL', b = sd < 0 ? 'wBR' : 'wBL'; A(a, [sd * 3, 0, 0], [6.4, 2.4, .9], '#dc2626'); for (let i = 0; i < 3; i++) A(a, [sd * (1.2 + i * 2.1), -3 - i * .5, 0], [2, 4.4 + i, .5], ['#f97316', '#fb923c', '#f97316'][i]); A(b, [sd * 2.5, .3, 0], [5.2, 1.7, .8], '#ef4444'); for (let i = 0; i < 4; i++) A(b, [sd * (.6 + i * 1.5), -3 + i * .5, 0], [1.45, 6 - i * .9, .45], ['#fbbf24', '#fde047', '#fbbf24', '#fff3b0'][i]).gl = GPULSE; }
        for (let i = 0; i < 3; i++) { A('tl' + i, [0, -2.6, 0], [1.3, 5.2, .5], ['#f97316', '#dc2626', '#f97316'][i]); A('tl' + i, [0, -5.6, 0], [1.7, 1.6, .5], '#fde047').gl = GPULSE; } },
      nodes: [['wAL', 'torso', [1.8, 6.2, -2.6], ck => ({ z: .55 + Math.sin(ck * 5) * .4, y: .15 })], ['wAR', 'torso', [-1.8, 6.2, -2.6], ck => ({ z: -.55 - Math.sin(ck * 5) * .4, y: -.15 })], ['wBL', 'wAL', [6, .2, 0], ck => ({ z: .1 + Math.sin(ck * 5 - .9) * .55 })], ['wBR', 'wAR', [-6, .2, 0], ck => ({ z: -.1 - Math.sin(ck * 5 - .9) * .55 })],
        ['crst0', 'head', [0, 7.8, -.4], ck => ({ x: -.35 + Math.sin(ck * 4) * .1 })], ['crst1', 'head', [0, 7.8, -.4], ck => ({ x: -.55 + Math.sin(ck * 4 + 1) * .12 })], ...[0, 1, 2].map(i => ['tl' + i, 'hips', [(i - 1) * 1.4, -.2, -2], ck => ({ x: .5 + Math.sin(ck * 2.5 + i) * .12, z: (i - 1) * .28 + Math.sin(ck * 2 + i) * .1 })])],
      back: (g, v, ck) => { glow(g, v.cx, v.cy - 15 * v.sc, v.sc * 13, '251,146,60', .45); },
      fx: (g, c) => { const { ck, sc } = c; for (let i = 0; i < 9; i++) { const u = (ck * .35 + rnd(i)) % 1, x = c.gx + ((rnd(i + 4) - .5) * 21 + Math.sin(u * 7 + i) * 1.6) * sc, y = c.gy - (19 - u * 19) * sc; g.save(); g.translate(x, y); g.rotate(Math.sin(u * 8 + i) * 1.1); g.globalAlpha = Math.sin(u * PI); g.fillStyle = i % 2 ? '#fbbf24' : '#f97316'; g.beginPath(); g.ellipse(0, 0, sc * .35, sc * 1.05, 0, 0, 7); g.fill(); g.restore(); } } },
  };
  const colOf = (v, l) => typeof v === 'function' ? v(l) : v;
  // A hood around the head: back, sides, top, a thin rim around the face
  function hoodBoxes(A, col, extra) {
    const e = extra || 0;
    A('head', [0, 7.7 + e / 2, 0], [8.2 + e, 1 + e, 8.2 + e], col); A('head', [0, 3.4, -3.95 - e / 2], [8.2 + e, 7.6, .8 + e], col);
    A('head', [3.95 + e / 2, 3.4, 0], [.8 + e, 7.6, 8.2 + e], col); A('head', [-3.95 - e / 2, 3.4, 0], [.8 + e, 7.6, 8.2 + e], col);
  }

  // Which accessories go with a costume (Dec 22, Lukas: allowed whenever it looks right, 🚫 in the Changing room otherwise).
  // Costume fields: noHat = it has its own headwear; noEye = no human eyes to put glasses on; noNeck = the chest is covered;
  // noEar = ears hidden (a hood hides them too); noWrist, noTeeth. hatUp = hats sit higher, on top of the hood.
  const NECK_ON = { earring: 'noEar', hoopear: 'noEar', studs: 'noEar', watch: 'noWrist', grillz: 'noTeeth' };
  function fits(of, slot, id) {
    const C = COSTUME[of]; if (!C || !id || id === 'none') return true;
    if (slot === 'hd') return !C.noHat;
    if (slot === 'ey') return !C.noEye;
    if (slot === 'nk') { const w = NECK_ON[id] || 'noNeck'; return !(C[w] || w === 'noEar' && C.hood); }
    return true;
  }

  // ---------- the model ----------
  // Units: 1 = one voxel-ish block. Ground at y = 0, the avatar faces +z.
  // Extra joints that move by themselves (ears, tails, capes, propellers...): [name, parent, pivot, ck => angles + dx, dy, dz (slide) + k (size)]
  function build(l) {
    l = fix(l);
    const own = COSTUME[l.of];
    for (const f of ['hd', 'ey', 'nk']) if (!fits(l.of, f, l[f])) l = { ...l, [f]: 'none' };
    if (own && own.fm && !l.fm) l = { ...l, fm: 1 }; // a female costume has her face, whoever wears it
    if (own && (own.sk != null || own.hs)) l = { ...l, ...(own.sk != null ? { sk: own.sk } : {}), ...(own.hs ? { hs: own.hs } : {}), ...(own.hc ? { hc: own.hc } : {}) };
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
    const A = (node, c, s, col, up) => { box(node, c, s, col); if (up) B[B.length - 1].up = up; return B[B.length - 1]; };
    const nd = (n, parent, pv, rot) => { if (!NODES.some(x => x[0] === n)) NODES.push([n, parent, pv, rot]); };
    // legs (pivot at the hip)
    const bb = C && C.bigBoot || 1;
    for (const sd of C && C.noLegs ? [] : [-1, 1]) {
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
    const hood = hoodOf(l), hat = HAT[l.hd], hideHair = !!hood || !!(hat && hat.cover);
    const top = hood || (l.hs === 'bald' || l.hs === 'mohawk' || l.hs === 'punk' ? skin : hc);
    box('head', [0, 3.7, 0], [7.2, 7.2, 7.2], skin, { f: face, b: hbk, l: hsd, r: hsd, t: top });
    const H = (c, s, col) => box('head', c, s, col || hc);
    if (!hideHair && !(C && C.noHair)) hairBoxes(l, H, A, nd, hc);
    // Her hair stays visible: two locks come out of a hood, and the free short styles are a bit longer on her
    const crop = ['bald', 'buzz', 'mohawk', 'punk', 'flattop'].includes(l.hs);
    if (l.fm && hood && C && !C.noHair && !own.hs && !crop && l.of !== 'sheet') for (const sd of [-1, 1]) { H([sd * 2.9, -.9, 3.5], [1.7, 4.6, 1.3]); H([sd * 2.9, -3.7, 3.4], [1.1, 1.2, 1]); }
    if (l.fm && !hideHair && !(C && C.noHair) && !(own && own.hs)) {
      if (l.hs === 'short') { H([0, 4, -3.9], [7.6, 7, .9]); for (const sd of [-1, 1]) { H([sd * 3.85, 4.6, -1], [.7, 6, 5.4]); H([sd * 3.8, 3.6, 2.9], [.6, 4, 1.3]); } }
      if (l.hs === 'curly') { H([0, 3.2, -4], [7.8, 8, 1.6]); for (const sd of [-1, 1]) [[6.2, .6, 2.6], [4.1, 0, 2.9], [2, .5, 2.6], [.2, -.2, 2.9], [3, -2.6, 3], [5.2, -2.4, 2.8], [.8, -2.8, 2.9]].forEach(([y, z, k]) => H([sd * 4.3, y, z], [k * .62, k * .8, k])); }
    }
    if (C) { if (C.xb) C.xb(A, l, H); (C.nodes || []).forEach(x => nd(...x)); }
    if (hat) { const up = C && C.hatUp || 0; // on a hood: a bit higher and wider
      hat.b(up ? (n, c, s, col) => n === 'head' ? A(n, [c[0] * 1.1, c[1] + up, c[2] * 1.1], [s[0] * 1.12, s[1], s[2] * 1.12], col) : A(n, c, s, col) : A, l, k1, k2);
      (hat.nodes || []).forEach(x => nd(x[0], x[1], up && x[1] === 'head' ? [x[2][0], x[2][1] + up, x[2][2]] : x[2], x[3])); }
    neckBoxes(l, A, nd);
    const her = !!l.fm && !(C && C.noShape); if (her) femShape(B);
    const fxOn = ['laser', 'googly', 'heartgl', 'stargl', 'cyber', 'pixel', 'monocle'].includes(l.ey) || ['antenna', 'unicorn', 'wizard', 'phones', 'crown'].includes(l.hd) || ['icechain', 'bling', 'cuban', 'studs', 'grillz', 'watch', 'medal'].includes(l.nk) || !!(C && (C.sparkle || C.blink || C.shine || C.sleepy || C.ghost || C.fx || l.of === 'astro'));
    // How far above a normal head the tallest hat or hair goes
    let topY = 7.5; const hy = { head: 0 }; for (const [n, par, pv] of NODES) if (hy[par] != null) hy[n] = hy[par] + pv[1];
    for (const b2 of B) if (hy[b2.node] != null) topY = Math.max(topY, hy[b2.node] + b2.c[1] + b2.s[1] / 2);
    if (C && C.ghostly) for (const b2 of B) if (b2.al == null) b2.al = C.ghostly;
    const tall = Math.max(0, topY - 9.2) + (C && C.float ? 4.5 : 0) + (C && C.fx ? 1 : 0) + (C && C.tall || 0) + (l.ob in OB_SIZE || l.ob in OB_IDLE ? OB_ROOM[l.ob] || 3 : 0);
    return { B, l, shoulder: her ? 4.15 : 5.15, headK: her ? .88 : 1, wide: Math.max(C && C.wide || 0, l.ob in OB_SIZE || l.ob in OB_IDLE ? 22 : 0), skin, NODES, fxOn, tall, hold: l.ob && l.ob !== 'noob' ? l.ob : '' };
  }
  // The female silhouette (Jan 2027): narrower shoulders, a marked waist, wider hips, slimmer arms and legs. Worked out from the finished
  // boxes, so a kit, a costume, a belt or a necklace all follow it. Wings and other things wider than the body keep their size.
  // A costume with noShape: 1 (a body that is an object) keeps its own shape. [from y, to y, width, depth], in the joint's own units
  const FEM = { torso: [[-9, .9, .96, .97], [.9, 3.7, .63, .78], [3.7, 99, .84, .92]], hips: [[-99, 99, 1.13, 1.08]], armL: [[-99, 99, .7, .78]], foreL: [[-99, 99, .7, .76]], legL: [[-99, -7.8, .88, .9], [-7.8, -4.2, .76, .82], [-4.2, -2.6, .78, .82], [-2.6, 99, 1.08, 1.04]] };
  FEM.armR = FEM.armL; FEM.foreR = FEM.foreL; FEM.legR = FEM.legL;
  function femShape(B) {
    for (const b of B.splice(0)) {
      const Z = FEM[b.node], y0 = b.c[1] - b.s[1] / 2, y1 = b.c[1] + b.s[1] / 2;
      if (!Z || Math.abs(b.c[0]) + b.s[0] / 2 > (b.node === 'torso' ? 5.4 : 5)) { B.push(b); continue; }
      const fit = (c, s, z, faces) => B.push({ ...b, c: [c[0] * z[2], c[1], c[2] * z[3]], s: [s[0] * z[2], s[1], s[2] * z[3]], faces });
      const cut = Z.filter(z => Math.min(z[1], y1) - Math.max(z[0], y0) > .3);
      if (b.node !== 'torso' || b.s[1] < 2.4 || cut.length < 2) { fit(b.c, b.s, Z.find(z => b.c[1] < z[1]), b.faces); continue; }
      // a tall piece of clothing: cut at the waist, each part with its own slice of the drawing
      cut.forEach((z, i) => { const a = i ? z[0] : y0, e = i === cut.length - 1 ? y1 : z[1], faces = {};
        for (const k in b.faces) { const f = b.faces[k]; faces[k] = !f || !f.getContext || k === 't' || k === 'u' ? f : tex(f.width, Math.max(1, Math.round(f.height * (e - a) / b.s[1])), (g, w, h) => g.drawImage(f, 0, f.height * (y1 - e) / b.s[1], f.width, f.height * (e - a) / b.s[1], 0, 0, w, h)); }
        // the little ledge where two parts meet takes the colour of the cloth
        const f = faces.f; if (f && f.getContext && i < cut.length - 1) { const q = f.getContext('2d').getImageData(Math.round(f.width * .12), 1, 1, 1).data; faces.t = '#' + [q[0], q[1], q[2]].map(v => v.toString(16).padStart(2, '0')).join(''); }
        fit([b.c[0], (a + e) / 2, b.c[2]], [b.s[0], e - a, b.s[2]], z, faces); });
    }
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
      // Dec 27: free styles that came with the female character
      case 'hpony': H([0, 7.6, -.2], [7.5, .9, 7.5]); H([0, 5.2, -3.8], [7.3, 5, .6]); for (const sd of [-1, 1]) H([sd * 3.75, 3.6, 2.7], [.5, 4.4, 1.2]); H([-.8, 7.6, -3.6], [2.6, 2, 1.6]); A('pony', [0, .1, -.3], [2.2, 1.2, 2.2], KC(l, 0)); A('pony', [0, -2.4, -.9], [3, 4.8, 2.7], hc); A('pony', [0, -6, -1], [2.5, 3, 2.2], hc); A('pony', [0, -8, -.9], [1.5, 1.4, 1.4], hc); nd('pony', 'head', [-1.2, 7.9, -4.6], ck => ({ x: .12 + Math.sin(ck * 2.6) * .1, z: -.42 + Math.sin(ck * 1.7) * .16 })); break;
      case 'bobcut': H([0, 7.65, -.1], [7.8, 1, 7.7]); H([0, 3.7, -3.95], [7.9, 7.6, .9]); for (const sd of [-1, 1]) { H([sd * 3.9, 3.8, -.7], [.8, 7.6, 6.4]); H([sd * 4.1, .4, -.4], [.9, 1.6, 5.8]); } break;
      case 'wavy': H([0, 7.65, -.2], [7.7, 1, 7.6]); H([0, 3.4, -4], [8, 8, 1.1]); H([0, -1.4, -4.2], [8.6, 3, 1.3]); H([0, -3.4, -4.1], [6.8, 1.6, 1.1]); for (const sd of [-1, 1]) { H([sd * 3.95, 4.4, -.6], [.8, 6.4, 6.2]); H([sd * 4.2, .8, 1.6], [1, 3.4, 2]); H([sd * 3.7, -1.4, 2.5], [1.5, 2.6, 1.2]); } break;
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
    buckethat: { b: A => { A('head', [0, 8.3, 0], [6.8, 2.2, 6.8], '#d6c7a1'); A('head', [0, 7.1, 0], [9.6, .5, 9.6], '#c8b78d'); A('head', [0, 7.6, 0], [7, .5, 7], '#92400e'); }, cover: 1 },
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
  const MOVES = {}; // name -> (P, t, k): fills the pose. Added by avatar3d-extra.js
  function pose(cel, t, hold) {
    // idle: breathing, arms slightly out
    const br = Math.sin(t * 2.2) * .04;
    const P = { root: { y: 0, x: 0, z: 0, rx: 0, ry: 0 }, torso: { x: br * .5 }, head: { x: -br, y: Math.sin(t * .7) * .12 },
      armL: { z: .12 + br, x: 0 }, armR: { z: -.12 - br, x: 0 }, foreL: { x: -.15 }, foreR: { x: -.15 }, legL: { x: 0, z: .02 }, legR: { x: 0, z: -.02 } };
    if (hold && (!cel || cel === 'ob')) { P.armL = { z: 2.5, x: -.2 }; P.foreL = { x: -.25 }; }
    if (!cel) { P.still = true; return P; } // still: a costume may add its own little habit (COSTUME.idle)
    const T1 = Math.max(0, t); // 0..~3 s (the first frame can come a few ms "before" the start)
    const k = ease(T1 / .25);
    if (MOVES[cel]) { MOVES[cel](P, T1, k); return P; } // celebrations and newer emotes (avatar3d-extra.js)
    switch (cel) {
      // Moves of the emotes that used to share a celebration (Dec 22: the celebrations have their own moves, in avatar3d-extra.js)
      case 'e_hot': { const j = Math.abs(Math.sin(T1 * 2 * PI * 1.1)); P.root.y = j * 2.2; P.armR = { z: -PI + .35 * k, x: -.2 }; P.foreR = { x: -.9 * (1 - j) }; P.armL = { z: .5, x: .2 }; P.foreL = { x: -1.5 }; P.head.x = -.2; break; }
      case 'e_shh': P.armR = { z: -.35 * k, x: -1.55 * k }; P.foreR = { x: -2.1 * k }; P.head = { x: .1, y: .2 * Math.sin(T1 * 3), z: 0 }; P.torso.x = .08; P.armL = { z: .2, x: 0 }; break;
      case 'e_alien': { const st = Math.floor(T1 * 4) % 4; const A = [[1.57, 0, 0, -1.57], [0, -1.57, 1.57, 0], [1.57, -1.57, 0, 0], [0, 0, 1.57, -1.57]][st];
        P.armL = { z: .1, x: -A[0] }; P.foreL = { x: -A[1] }; P.armR = { z: -.1, x: -A[2] }; P.foreR = { x: A[3] }; P.head = { x: 0, y: st % 2 ? .5 : -.5 }; P.root.y = st % 2 ? .3 : 0; break; }
      case 'e_starry': P.armL = { z: -.35 * k, x: -1.5 * k }; P.armR = { z: .35 * k, x: -1.5 * k }; P.foreL = { x: -1.1 * k }; P.foreR = { x: -1.1 * k }; P.head.z = Math.sin(T1 * 3) * .12; P.root.y = Math.abs(Math.sin(T1 * 4)) * .4; break;
      case 'e_rocket': { const c = T1 < .4 ? ease(T1 / .4) : 1 - ease((T1 - .4) / .2); const up = T1 < .5 ? 0 : Math.sin(Math.min(1, (T1 - .5) / 1.4) * PI) * 12;
        P.root.y = -1.5 * Math.max(0, c) + up; P.legL.x = P.legR.x = -.8 * Math.max(0, c); P.armL = { z: up ? 2.9 : .4, x: 0 }; P.armR = { z: up ? -2.9 : -.4, x: 0 }; P.foreL.x = P.foreR.x = 0; break; }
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
      // Dec 21: the loser at the end of a duel: head down, a little rain cloud above
      case 'sad': { const s = wave(T1, .45); P.head = { x: .34 * k, y: s * .22 * k, z: .06 * s }; P.torso.x = .2 * k; P.armL = { z: .04, x: -.12 * k + s * .05 }; P.armR = { z: -.04, x: -.12 * k - s * .05 }; P.foreL.x = P.foreR.x = -.05; P.root.y = -Math.abs(Math.sin(T1 * 1.6)) * .3;
        P.legR.x = -.3 * Math.max(0, wave(T1, .9)) * k;
        P.efx = (g, c) => { const x = c.top[0] + s * c.sc, y = c.top[1] - c.sc * 3.2; g.strokeStyle = '#7dd3fc'; g.lineWidth = c.sc * .35; g.lineCap = 'round';
          for (let i = 0; i < 7; i++) { const p = (T1 * 1.3 + rnd(i)) % 1, dx = (i - 3) * c.sc * 1.3; g.globalAlpha = k * (1 - p) * .9; g.beginPath(); g.moveTo(x + dx, y + c.sc + p * c.sc * 8); g.lineTo(x + dx - c.sc * .2, y + c.sc * 2 + p * c.sc * 8); g.stroke(); }
          g.globalAlpha = k; dots(g, [[x - c.sc * 2.6, y + c.sc * .3, k], [x + c.sc * 2.7, y + c.sc * .3, k]], c.sc * 1.7, '#94a3b8'); dots(g, [[x - c.sc * .8, y - c.sc * .7, k], [x + c.sc * 1.2, y - c.sc * .3, k]], c.sc * 2.1, '#cbd5e1'); g.globalAlpha = k; g.fillStyle = '#94a3b8'; g.fillRect(x - c.sc * 2.6, y + c.sc * .6, c.sc * 5.3, c.sc * 1.4); g.globalAlpha = 1; }; break; }
      // Dec 21: moonwalk. Glides backwards one way, spins, glides back, then stops on tiptoes under a spotlight.
      case 'moonwalk': { const spin = ease((T1 - 1.5) / .45), end = ease((T1 - 3.15) / .25), out = 1 - ease((T1 - 3.9) / .3), go = (1 - end) * out, d = spin < .5 ? 1 : -1, x = T1 < 1.5 ? 3.6 - 7.2 * ease(T1 / 1.5 * .96 + .02) : -3.6 + 3.6 * ease((T1 - 1.75) / 1.4), a = T1 * PI * 3.2, s = Math.sin(a), step = Math.max(0, Math.cos(a));
        P.root.x = x * out * Math.min(1, k); P.root.ry = (.95 * (1 - spin) + (2 * PI - 1.2) * spin) * (1 - end) + 2 * PI * end; P.root.rz = 0; P.root.y = .15 + .25 * step * go + 1.1 * end * out; P.legL = { x: .55 * s * go - .5 * end * out, z: .02 }; P.legR = { x: -.55 * s * go, z: -.02 }; P.torso.x = .14 * go - .1 * end * out;
        P.armL = { z: .14, x: .45 * s * go }; P.armR = { z: -.14 - .5 * end * out, x: -.45 * s * go - 1.1 * end * out }; P.foreL = { x: -.5 }; P.foreR = { x: -.5 - 1.6 * end * out }; P.head = { x: (.1 + .1 * Math.abs(s)) * go + .3 * end * out, y: 0, z: 0 };
        P.under = (g, c) => { const lx = c.gx + P.root.x * c.sc, gr = g.createLinearGradient(0, 0, 0, c.gy); gr.addColorStop(0, `rgba(253,230,138,${(.42 * k * out).toFixed(3)})`); gr.addColorStop(1, `rgba(253,230,138,${(.08 * k * out).toFixed(3)})`); g.fillStyle = gr; g.beginPath(); g.moveTo(c.gx - c.sc, 0); g.lineTo(c.gx + c.sc, 0); g.lineTo(lx + c.sc * 6, c.gy); g.lineTo(lx - c.sc * 6, c.gy); g.fill(); g.fillStyle = `rgba(253,230,138,${(.45 * k * out).toFixed(3)})`; g.beginPath(); g.ellipse(lx, c.gy, c.sc * 6, c.sc * 1.6, 0, 0, 7); g.fill(); };
        P.efx = (g, c) => { if (go > .3 && (spin < .05 || spin > .95)) { g.lineCap = 'round'; g.lineWidth = c.sc * .4; g.strokeStyle = '#fff'; for (let i = 0; i < 4; i++) { g.globalAlpha = (.75 - i * .17) * go; const x0 = c.ground[0] + d * c.sc * (3 + i * 1.1), y = c.ground[1] - i * c.sc * .55; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + d * c.sc * 2.6, y); g.stroke(); } g.globalAlpha = 1; } for (let i = 0; i < 6; i++) twinkle(g, [c.ground[0] + Math.sin(i * 2.4) * c.sc * 6, c.ground[1] - ((i * 3.7) % 12) * c.sc], c.sc * (.8 + end * .6) * out, T1 * 2, i * 1.2, i % 2 ? '#fde047' : '#fff'); }; break; }
      case 'boom': { const s = ease(T1 / .3); P.armL = { z: .3 * s, x: -1.9 * s }; P.armR = { z: -.3 * s, x: -1.9 * s }; P.foreL = { x: -1.9 * s }; P.foreR = { x: -1.9 * s }; P.head = { x: 0, y: wave(T1, 3) * .25, z: 0 }; P.root.y = T1 > .3 && T1 < .7 ? 1.5 : 0; break; }
    }
    if (cel === 'ob') obAct(P, hold, t);
    return P;
  }
  const CEL_LEN = { e_hot: 2.4, e_shh: 2.2, e_alien: 2.4, e_starry: 2.4, e_rocket: 2.4, wave: 2, win: 3,
    laugh: 2.2, thumbs: 2, cool: 2.4, shiver: 2.2, sleep: 2.6, cry: 2.4, point: 2, cross: 2.2, eat: 2.6, clown: 2.4, king: 2.2, ghost: 2.6, faint: 2.6, boom: 2.2, sad: 60,
    baby: 2.6, shake: 2.8, splits: 2.8, spit: 2.4, loser: 2.6, yawn: 2.6, chicken: 2.6, hear: 2.4,
    six7: 2.6, sign67: 3.2, dab: 2.6, swing: 2.6, facepalm: 2.4, shrug: 2.2, kiss: 2.6, flex: 2.6, rain: 2.8, salute: 2.2, rage: 2.6, bow: 2.6, scared: 2.4, think: 2.8, sus: 2.6, micdrop: 2.8, cook: 2.8, moonwalk: 4.3 };
  // Which body animation goes with each emote
  const EMOTE_POSE = { hi: 'wave', gg: 'thumbs', lol: 'laugh', hot: 'e_hot', cool: 'cool', cold: 'shiver', shh: 'e_shh', sleep: 'sleep', cry: 'cry', called: 'point', brick: 'cross', popcorn: 'eat', clown: 'clown', king: 'king', goat: 'win', ghost: 'ghost', skull: 'faint', rocket: 'e_rocket', alien: 'e_alien', crystal: 'crystal', starry: 'e_starry', mind: 'boom',
    baby: 'baby', shake: 'shake', splits: 'splits', spit: 'spit', loser: 'loser', easy: 'yawn', chicken: 'chicken', hear: 'hear',
    sx7: 'six7', sign67: 'sign67', dab: 'dab', swing: 'swing', facepalm: 'facepalm', shrug: 'shrug', kiss: 'kiss', flex: 'flex', rain: 'rain', salute: 'salute', rage: 'rage', bow: 'bow', scared: 'scared', think: 'think', sus: 'sus', micdrop: 'micdrop', cook: 'cook', moonwalk: 'moonwalk' };

  // ---------- held objects: each one has its own little animation (Dec 7) ----------
  // Sets the arm pose and P.ob: the object's turn (rot), shift from the hand (off, in blocks, y up), size (s),
  // hidden (hide), pulled toward the top of the head (toHead), bites (pizza) and extra effects drawn on top (fx).
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const env = (t, D, r) => Math.min(ease(t / (r || .3)), ease((D - t) / (r || .3)));
  const AT_MOUTH = (P, k) => { P.armL = { z: .4 * k + 2.5 * (1 - k), x: -1.5 * k - .2 * (1 - k) }; P.foreL = { x: -2.05 * k - .25 * (1 - k) }; };
  const IN_FRONT = (P, k) => { P.armL = { z: .25 * k + 2.5 * (1 - k), x: -.95 * k - .2 * (1 - k) }; P.foreL = { x: -.85 * k - .25 * (1 - k) }; };
  const OB_LEN = { flare: 3.6, scarf: 2.6, balloon: 3.2, pizza: 3, guitar: 3.2, trophy: 2.8, comet: 2.8, goldball: 2.8, sparkler: 2.8, orb: 2.8,
    surfb: 4.2, realball: 4.3, watergun: 3.8, bigpizza: 3.4, fishy: 2.9, umbrella: 4, skate: 3.6, yoyo: 3.3, bubbleg: 3.2, icecream: 4, boomer: 3.2, lasso: 3.3, jugballs: 3.6, cards: 3.4, drone: 3.8, boombox: 3.8, cloudpet: 4, carpet: 4.4, babydrag: 4, blackhole: 4, popsnake: 3.4, rubchick: 3.4 };
  const notes = (g, x, y, sc, t, col) => { g.fillStyle = col || '#fde68a'; g.font = `800 ${Math.round(sc * 3)}px Arial`; g.textAlign = 'center';
    for (let i = 0; i < 4; i++) { const p = ((t * .7 + i / 4) % 1); g.globalAlpha = Math.sin(p * PI); g.fillText(i % 2 ? '♫' : '♪', x + Math.sin(p * 6 + i) * sc * 2 + (i - 1.5) * sc * 1.5, y - p * sc * 9); } g.globalAlpha = 1; };
  const arcs = (g, x, y, sc, t, dir, col) => { g.strokeStyle = col || '#fff'; g.lineWidth = Math.max(1.5, sc * .35); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const p = (t * 1.8 + i / 3) % 1, r = sc * (1.5 + p * 5); g.globalAlpha = (1 - p) * .9; g.beginPath(); g.arc(x, y, r, dir - .6, dir + .6); g.stroke(); } g.globalAlpha = 1; };
  const dots = (g, pts, r, col) => { g.fillStyle = col; for (const [x, y, a] of pts) { g.globalAlpha = a == null ? 1 : Math.max(0, Math.min(1, a)); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; };
  const star = (g, x, y, r, col, a) => { g.fillStyle = col; g.globalAlpha = a == null ? 1 : a; g.beginPath(); for (let i = 0; i < 10; i++) { const ang = -PI / 2 + i * PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); } g.fill(); g.globalAlpha = 1; };
  const BURST = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c'];
  // Dec 21: base size of the bigger objects, and what an object does while the avatar just stands there
  const OB_SIZE = { surfb: 1.55, skate: 1.2, realball: 1.15, watergun: 1.25, fishy: 1.25, umbrella: 1.35, icecream: 1.25, boomer: 1.05, cards: 1.25, drone: 1.15, boombox: 1.25, cloudpet: 1.3, carpet: 1.2, popsnake: 1.25, rubchick: 1.3, lasso: 1.15, jugballs: 1.1, bubbleg: 1.15 };
  const dragon = (g, c, x, y, t, f, d, k) => { const a = .55 + .55 * Math.sin(t * f); c.spr('dragwing', x + d * c.sc * .3, y - c.sc * 1.9, { sx: d * .95, sy: a, k, cy: 0 }); c.spr('babydrag', x, y, { sx: d, k, cy: 0 }); c.spr('dragwing', x + d * c.sc * .5, y - c.sc * 1.6, { sx: d * 1.1, sy: a * 1.1, k, cy: 0 }); };
  const hole = (g, c, x, y, t, k) => { glow(g, x, y, c.sc * 4.4 * k, '168,85,247', .5); c.spr('blackhole', x, y, { spin: -t * 3, sy: .62, k, cy: -20 }); dots(g, [[x, y, 1]], c.sc * 1.15 * k, '#020617'); };
  const OB_IDLE = {
    realball: t => ({ rot: 0, hide: true, fx: (g, c) => c.spr('realball', c.grip[0], c.grip[1] - c.sc * 1.9, { spin: t * 2.2, cy: -13, k: 1.15 }) }),
    bigpizza: t => ({ hide: true, fx: (g, c) => c.spr('bigpizza', c.grip[0], c.grip[1] - c.sc * 1.6, { spin: t * 4, sy: .36, k: 1.35, cy: -24, rot: .07 * Math.sin(t * 5) }) }),
    fishy: t => ({ rot: .1 * Math.sin(t * 6) * (Math.sin(t * .9) > .2 ? 1 : .2) }),
    umbrella: t => ({ rot: .07 * Math.sin(t * 1.4) }),
    yoyo: t => ({ hide: true, fx: (g, c) => { const L = c.sc * (1.5 + 6 * Math.abs(Math.sin(t * 2.4))); g.strokeStyle = '#f8fafc'; g.lineWidth = Math.max(1, c.sc * .14); g.beginPath(); g.moveTo(c.grip[0], c.grip[1]); g.lineTo(c.grip[0] + c.sc * 1.2, c.grip[1] + L); g.stroke(); c.spr('yoyodisc', c.grip[0] + c.sc * 1.2, c.grip[1] + L, { spin: t * 14, cy: -30, k: .95 }); } }),
    drone: t => ({ off: [0, .8 + .4 * Math.sin(t * 3)], rot: .06 * Math.sin(t * 2.2) }),
    boombox: t => ({ off: [-1.4, 0], s: 1.25 + .05 * Math.abs(Math.sin(t * 5)) }),
    cloudpet: t => ({ off: [0, .9 + .4 * Math.sin(t * 1.9)], fx: (g, c) => { g.strokeStyle = '#7dd3fc'; g.lineWidth = c.sc * .28; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const u = (t * 1.3 + i / 4) % 1, x = c.hand[0] + (i - 1.5) * c.sc * 1.1; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(x, c.hand[1] - c.sc + u * c.sc * 4); g.lineTo(x, c.hand[1] + u * c.sc * 4); g.stroke(); } g.globalAlpha = 1; } }),
    babydrag: t => ({ hide: true, fx: (g, c) => { dragon(g, c, c.grip[0], c.grip[1] - c.sc * .6, t, 4, 1, 1.25); const u = (t * .5) % 1; if (u < .35) dots(g, [0, 1].map(i => [c.grip[0] - c.sc * (2.2 + u * 5 + i * .6), c.grip[1] - c.sc * (3.6 + u * 3), .7 - u * 2]), c.sc * (.4 + u), '#cbd5e1'); } }),
    blackhole: t => ({ hide: true, fx: (g, c) => { const x = c.grip[0], y = c.grip[1] - c.sc * 2.4; hole(g, c, x, y, t, 1); for (let i = 0; i < 6; i++) { const u = (t * .5 + i / 6) % 1, a = i * 1.7 + u * 5; dots(g, [[x + Math.cos(a) * (1 - u) * c.sc * 5, y + Math.sin(a) * (1 - u) * c.sc * 3.6, u]], c.sc * .3, i % 2 ? '#fde68a' : '#e9d5ff'); } } }),
    cards: () => ({ off: [-1, 0] }),
    popsnake: t => ({ rot: Math.sin(t * .8) > .5 ? .1 * Math.sin(t * 22) : 0 }),
    rubchick: t => ({ rot: .16 * Math.sin(t * 2.4) }),
    bubbleg: t => ({ fx: (g, c) => { g.lineWidth = Math.max(1, c.sc * .16); for (let i = 0; i < 3; i++) { const u = (t * .4 + i / 3) % 1; g.globalAlpha = 1 - u; g.strokeStyle = i % 2 ? '#f0abfc' : '#a5f3fc'; g.beginPath(); g.arc(c.hand[0] + Math.sin(t * 2 + i * 2) * c.sc * 1.6, c.hand[1] - c.sc * (6 + u * 6), c.sc * (.5 + u * .6), 0, 7); g.stroke(); } g.globalAlpha = 1; } }),
  };
  const OB_ROOM = { surfb: 6, umbrella: 12, skate: 8, babydrag: 9, boombox: 5, realball: 5, lasso: 5, bigpizza: 4, cloudpet: 4 }; // room above the head (3 by default for the Dec 21 objects)
  const OB_PARTS = { umbrella: ['umbrellac'], yoyo: ['yoyodisc'], icecream: ['cornet'], babydrag: ['dragwing'], blackhole: ['realball'], popsnake: ['opencan'] }; // extra drawings, loaded ahead
  const OB_ACT = {}; // newer objects: name -> (P, t, O, k). Added by avatar3d-extra.js
  function obAct(P, ob, t) {
    const D = OB_LEN[ob] || 2.6, k = env(t, D, .35), O = P.ob = { rot: 0, off: [0, 0], s: OB_SIZE[ob] || 1 };
    if (OB_ACT[ob]) { OB_ACT[ob](P, t, O, k); return; }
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
      // Dec 21: 22 new objects. Some leave the hand (O.hide) and are drawn by hand: c.spr(name, x, y, {rot, k, sx, sy, spin, cy}); O.back = behind the avatar.
      case 'surfb': { // Throws the board down, jumps on it and rides a wave
        const r = ease((t - .5) / .3) * (1 - ease((t - 3.7) / .3)), s = wave(t, .55); O.hide = r > .05; O.rot = -1.2 * ease(t / .5);
        P.root.ry = 1.15 * r; P.root.y = (3.4 + s * 1.2) * r + (t > .45 && t < .9 ? Math.sin((t - .45) / .45 * PI) * 3 : 0); P.root.rz = -.13 * s * r; P.legL = { x: -.55 * r, z: .3 * r }; P.legR = { x: .45 * r, z: -.3 * r }; P.torso.x = .28 * r;
        P.armL = { z: 2.5 - 1.05 * r + s * .25 * r, x: -.2 }; P.armR = { z: -.12 - 1.35 * r + s * .25 * r, x: 0 }; P.foreL.x = P.foreR.x = -.2; P.head = { x: -.1, y: -.8 * r, z: 0 };
        O.back = (g, c) => { if (r < .05) return; const y = c.gy - (3.1 + s * 1.2) * c.sc; g.fillStyle = 'rgba(14,165,233,.55)'; g.beginPath(); for (let i = 0; i <= 20; i++) { const x = i / 20, e = Math.min(1, Math.sin(x * PI) * 1.8) * r; g.lineTo(c.gx + (x * 2 - 1) * c.sc * 10.4, c.gy + c.sc * .8 - (3.8 + Math.sin(x * 5 - t * 4) * 1.1 + Math.max(0, x - .6) * 22) * c.sc * e); } g.quadraticCurveTo(c.gx, c.gy + c.sc * 3.2, c.gx - c.sc * 10.4, c.gy + c.sc * .8); g.fill(); c.spr('surfb', c.gx, y, { rot: PI / 2 - .1 * s, k: 1.55, sx: .5, cy: -24 }); };
        O.fx = (g, c) => { if (r < .05) return; g.fillStyle = 'rgba(56,189,248,.88)'; g.beginPath(); for (let i = 0; i <= 20; i++) { const x = i / 20, e = Math.min(1, Math.sin(x * PI) * 2) * r; g.lineTo(c.gx + (x * 2 - 1) * c.sc * 10.4, c.gy + c.sc * .8 - (2.3 + Math.sin(x * 9 - t * 6) * .7) * c.sc * e); } g.quadraticCurveTo(c.gx, c.gy + c.sc * 3.2, c.gx - c.sc * 10.4, c.gy + c.sc * .8); g.fill(); const pts = []; for (let i = 0; i < 14; i++) { const u = (t * 1.5 + rnd(i)) % 1; pts.push([c.gx - (5 + u * 5 * rnd(i + 3)) * c.sc, c.gy - (2 + Math.sin(u * PI) * 5 * rnd(i + 9)) * c.sc, r * (1 - u)]); } dots(g, pts, c.sc * .5, '#f0f9ff'); }; break; }
      case 'realball': { // Keep-ups: foot, foot, knee, head, head, back in the hand
        const K = [[.35, 'h'], [.95, 'L'], [1.55, 'R'], [2.15, 'k'], [2.75, 'n'], [3.35, 'n'], [4, 'h']], b = x => Math.max(0, 1 - Math.abs(t - x) / .26); O.hide = t > .35 && t < 4;
        const down = ease((t - .35) / .3) * (1 - ease((t - 3.6) / .35)); P.armL = { z: 2.5 - 1.6 * down, x: -.2 }; P.armR = { z: -.12 - .75 * down, x: 0 }; P.legL.x = -.75 * b(.95) ; P.legR.x = -.75 * b(1.55) - 1.25 * b(2.15); P.head.x = t < 2.3 ? .3 * down : -.45 * down + .4 * (b(2.75) + b(3.35)); P.root.y = .7 * (b(2.75) + b(3.35)); P.torso.x = t < 2.3 ? .1 * down : -.08 * down;
        O.fx = (g, c) => { if (!O.hide) return; const W2 = { h: [c.grip[0], c.grip[1]], L: [c.gx + c.sc * 2.6, c.gy - c.sc * 5], R: [c.gx - c.sc * 2.6, c.gy - c.sc * 5], k: [c.gx - c.sc * 2.2, c.gy - c.sc * 11], n: [c.top[0], c.top[1] - c.sc * 1.8] };
          let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]), a = W2[K[i][1]], z = W2[K[i + 1][1]], x = a[0] + (z[0] - a[0]) * u, y = a[1] + (z[1] - a[1]) * u - Math.sin(u * PI) * c.sc * (i < 1 ? 1 : 5); c.spr('realball', x, y, { spin: t * 7, cy: -13, k: 1.15 });
          for (const [tb, w] of K.slice(1, 6)) { const p = (t - tb) / .3; if (p > 0 && p < 1) { g.globalAlpha = 1 - p; g.strokeStyle = '#fde68a'; g.lineWidth = c.sc * .35; g.beginPath(); g.arc(W2[w][0], W2[w][1], c.sc * (2 + p * 3), 0, 7); g.stroke(); g.globalAlpha = 1; } } }; break; }
      case 'watergun': { // Three squirts across the pitch, then one in his own face
        const me2 = ease((t - 2.1) / .3) * (1 - ease((t - 3.3) / .3)), on = t < 2.05 ? t > .4 && t % .55 > .1 && t % .55 < .45 : t > 2.45 && t < 3.15; IN_FRONT(P, k); P.armR = { z: .15 * k, x: -1 * k }; P.foreR = { x: -.9 * k }; O.sx = t > .12 && t < 3.55 ? -1 : 1; O.off = [-2 * k, .4 * k]; O.rot = (.45 * (1 - me2) + 1.05 * me2) * k; O.s = 1.25;
        P.root.ry = -.35 * k * (1 - me2); P.head = { x: -.1 * k - .3 * me2, y: -.35 * k * (1 - me2) + (t > 3.2 ? wave(t, 6) * .3 * k : 0), z: 0 };
        O.fx = (g, c) => { const S = c.sc * 9 * 1.25 / 64, r = O.rot, nx = c.hand[0] + (-21 * Math.cos(r) + 14.5 * Math.sin(r)) * S, ny = c.hand[1] + (-21 * Math.sin(r) - 14.5 * Math.cos(r)) * S;
          if (on) { const pts = [], n = 16; for (let i = 0; i < n; i++) { const u = ((i + (t * 30) % 1) / n); if (me2 > .5) pts.push([nx + (c.mouth[0] - nx) * u, ny + (c.mouth[1] - c.sc * 2 - ny) * u - Math.sin(u * PI) * c.sc, 1]); else pts.push([nx - u * c.sc * 11, ny - u * c.sc * 7 + u * u * c.sc * 14, 1]); } dots(g, pts, c.sc * .5, '#7dd3fc'); dots(g, pts.filter((_, i) => i % 2), c.sc * .22, '#fff'); }
          if (t > 2.6 && t < 3.6) { const p = []; for (let i = 0; i < 12; i++) { const u = (t * 2 + rnd(i)) % 1, a = rnd(i + 4) * PI * 2; p.push([c.mouth[0] + Math.cos(a) * u * c.sc * 6, c.mouth[1] - c.sc * 2 + Math.sin(a) * u * c.sc * 4 + u * u * c.sc * 5, 1 - u]); } dots(g, p, c.sc * .5, '#bae6fd'); } }; break; }
      case 'bigpizza': { // Pizza chef: spins it on a finger, throws it up, catches it still spinning
        const up = t > 1 && t < 2.3 ? Math.sin((t - 1) / 1.3 * PI) : 0, dip = env(t - .7, .35, .15) + env(t - 2.25, .4, .15); P.armL = { z: 2.7 - .35 * dip, x: -.1 }; P.foreL = { x: -.5 * dip }; P.root.y = -.5 * dip + up * .6; P.head = { x: -.3 * Math.max(up, .4) * k, y: .3 * k, z: .08 * wave(t, 1.2) * k }; P.armR = { z: -.7 * k, x: -.2 * k }; P.foreR = { x: -1.6 * k };
        O.hide = true; O.fx = (g, c) => { const x = c.grip[0], y = c.grip[1] - c.sc * (1.6 + up * 7); c.spr('bigpizza', x - up * c.sc * 2, Math.max(c.sc * 2.5, y), { spin: t * (6 + 10 * k), sy: .36 + .5 * Math.abs(Math.sin(up * PI * 1.5)), k: 1.35, cy: -24, rot: .1 * wave(t, 2) }); if (up || t > 2.3) { const p = []; for (let i = 0; i < 8; i++) { const u = (t * 1.2 + rnd(i)) % 1; p.push([x + (rnd(i + 2) - .5) * c.sc * 9, y + u * c.sc * 6, .8 * (1 - u) * k]); } dots(g, p, c.sc * .3, '#fff7ed'); } }; break; }
      case 'fishy': { // The fish slaps him, left, right, left
        const ph = t > .4 && t < 2.5 ? (t - .4) / .7 : 0, h = ph ? Math.sin((ph % 1) * PI) : 0, sd = Math.floor(ph) % 2 ? -1 : 1; IN_FRONT(P, k); P.armL.x -= .35 * h; O.off = [-1.5 * k, 1.2 * k]; O.rot = (-.55 - .55 * h + (sd < 0 ? .3 * h : 0)) * k + .12 * wave(t, 5); O.s = 1.25; O.sx = sd; const hit = h > .85 ? 1 : 0; P.head = { x: 0, y: sd * -.55 * h * k, z: sd * .3 * h * k }; P.root.x = -sd * .5 * h; P.torso.z = sd * .08 * h;
        O.fx = (g, c) => { if (h > .6) { const p = (h - .6) / .4; for (let i = 0; i < 5; i++) star(g, c.mouth[0] + Math.cos(i * 1.3 + t) * c.sc * 4.5 * p, c.mouth[1] - c.sc * 2 + Math.sin(i * 1.3 + t) * c.sc * 4 * p, c.sc * 1.1, i % 2 ? '#fde047' : '#fff', p); } if (hit) { g.font = `900 ${Math.round(c.sc * 3.2)}px Arial`; g.textAlign = 'center'; g.lineWidth = c.sc * .6; g.strokeStyle = '#0b0f17'; g.fillStyle = '#fde047'; g.strokeText('SPLAT!', c.gx, Math.max(c.sc * 3, c.top[1] - c.sc)); g.fillText('SPLAT!', c.gx, Math.max(c.sc * 3, c.top[1] - c.sc)); } const w = []; for (let i = 0; i < 6; i++) { const u = (t * 1.6 + rnd(i)) % 1; w.push([c.hand[0] + (rnd(i + 5) - .7) * c.sc * 6, c.hand[1] - c.sc * 4 + u * c.sc * 7, (1 - u) * k]); } dots(g, w, c.sc * .35, '#7dd3fc'); }; break; }
      case 'umbrella': { // Opens it, the wind lifts him off the ground
        const op = ease((t - .35) / .15), f = ease((t - .7) / .8) * (1 - ease((t - 3) / .7)), s = wave(t, .45); O.art = op > .5 ? '' : 'umbrellac'; O.s = 1.35 * (op > 0 && op < 1 ? 1.15 : 1); P.armL = { z: 2.85, x: -.1 }; P.foreL.x = 0; P.root.y = 4 * f; P.root.x = s * 2 * f; P.root.rz = s * .16 * f; P.legL = { x: .35 * wave(t, 1.3) * f, z: .1 }; P.legR = { x: -.35 * wave(t, 1.3) * f, z: -.1 }; P.armR = { z: -.12 - 1.2 * f, x: 0 }; P.head.x = -.2 * f; O.rot = s * .1 * f;
        O.fx = (g, c) => { if (f > .1) { g.strokeStyle = '#e0f2fe'; g.lineWidth = c.sc * .3; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (t * .9 + rnd(i)) % 1, x = c.W * (.08 + .84 * rnd(i + 3)), y = c.gy - u * c.sc * 22; g.globalAlpha = Math.sin(u * PI) * f * .8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + c.sc * Math.sin(t * 5 + i), y - c.sc * 1.5, x, y - c.sc * 3); g.stroke(); } g.globalAlpha = 1; } }; break; }
      case 'skate': { // Rolls, then a kickflip
        const r = ease((t - .35) / .25) * (1 - ease((t - 3.2) / .25)), j = t > 1.5 && t < 2.3 ? Math.sin((t - 1.5) / .8 * PI) : 0, x = Math.sin((t - .5) * 1.9) * 2.6 * r; O.hide = r > .05; P.root.ry = 1.2 * r; P.root.x = x; P.root.y = 2.1 * r + j * 5.2; P.legL = { x: -.35 * r - .6 * j, z: .12 }; P.legR = { x: .35 * r - .3 * j, z: -.12 }; P.torso.x = .2 * r; P.armL = { z: 2.5 - 1.2 * r + .4 * j, x: -.2 }; P.armR = { z: -.12 - 1.2 * r - .4 * j, x: 0 }; P.foreL.x = P.foreR.x = -.2; P.head = { x: 0, y: -.7 * r, z: 0 };
        O.back = (g, c) => { if (r > .05) { const X = c.gx + x * c.sc, a = j ? Math.cos((t - 1.5) / .8 * PI * 4) : 1; c.spr('skate', X, c.gy - (2.3 + j * 5.2) * c.sc, { rot: PI / 2, k: 1.35, sx: a, cy: -23 }); if (!j) { g.strokeStyle = '#e2e8f0'; g.lineWidth = c.sc * .3; for (let i = 0; i < 3; i++) { g.globalAlpha = .7 - i * .2; g.beginPath(); g.moveTo(X - c.sc * (6 + i), c.gy - c.sc * (i * .8)); g.lineTo(X - c.sc * (8.5 + i), c.gy - c.sc * (i * .8)); g.stroke(); } g.globalAlpha = 1; } } };
        O.fx = (g, c) => { if (t > 2.3 && t < 2.8) { const p = (t - 2.3) / .5; for (let i = 0; i < 5; i++) star(g, c.gx + (i - 2) * c.sc * (2 + p * 1.6), c.gy - Math.sin(p * PI) * c.sc * 3, c.sc * .9, '#fde047', 1 - p); } }; break; }
      case 'yoyo': { // Up and down twice, then right round the world
        O.hide = true; const w = ease((t - 1.6) / .2) * (1 - ease((t - 2.9) / .2)), a = (t - 1.6) / 1.3 * PI * 4; P.armL = { z: 2.5 - 2.35 * k, x: -.2 - 1.1 * k }; P.foreL = { x: -.5 * k + .3 * (1 - w) * Math.sin(t * PI * 2.4) * k }; P.head = { x: .15 * (1 - w) * k - .15 * w, y: .3 * k, z: 0 };
        O.fx = (g, c) => { const L = c.sc * (1.5 + (1 - w) * 7 * Math.abs(Math.sin(t * PI * 1.25)) + w * 4.2), x = c.grip[0] - Math.sin(a) * L * w, y = c.grip[1] + (w ? Math.cos(a) * L * w + L * (1 - w) : L); g.strokeStyle = '#f8fafc'; g.lineWidth = Math.max(1, c.sc * .14); g.beginPath(); g.moveTo(c.grip[0], c.grip[1]); g.lineTo(x, y); g.stroke(); if (w > .5) for (let i = 1; i < 7; i++) dots(g, [[c.grip[0] - Math.sin(a - i * .16) * L, c.grip[1] + Math.cos(a - i * .16) * L, .45 - i * .06]], c.sc * 1.2, KIT[c.l.k1]); c.spr('yoyodisc', x, y, { spin: t * 16, cy: -30, k: .95 }); }; break; }
      case 'bubbleg': { // Blows a big bubble around himself, pop!
        const bl = env(t - .2, 1.6, .25), R = ease((t - .6) / 1.3), pop = t > 2.6; AT_MOUTH(P, bl); O.mouth = bl; O.bp = [0, -37]; O.mo = [2.2, 0]; P.head.x = -.08 * bl; P.root.y = t > 1.9 && !pop ? Math.sin((t - 1.9) / .7 * PI) * 3 : 0;
        O.fx = (g, c) => { const cy = c.gy - c.sc * 14 - P.root.y * c.sc; const bub = (x, y, r, a) => { g.globalAlpha = a; const gr = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.1)'); gr.addColorStop(.75, 'rgba(165,243,252,.14)'); gr.addColorStop(.92, 'rgba(240,171,252,.5)'); gr.addColorStop(1, 'rgba(103,232,249,.85)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * .06); g.beginPath(); g.arc(x, y, r * .75, 3.5, 4.3); g.stroke(); g.globalAlpha = 1; };
          for (let i = 0; i < 7; i++) { const u = (t * .45 + i / 7) % 1; bub(c.gx + (Math.sin(i * 2.6) * 7 + Math.sin(t * 2 + i)) * c.sc, c.gy - (4 + u * 23) * c.sc, c.sc * (.7 + rnd(i) * 1.1), Math.sin(u * PI) * k); }
          if (R > 0 && !pop) bub(c.mouth[0] + (c.gx - c.mouth[0]) * R + (1 - R) * c.sc * 3, c.mouth[1] + (cy - c.mouth[1]) * R, c.sc * (1 + 14.5 * R), 1); if (pop && t < 3) { const p = (t - 2.6) / .4; for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; dots(g, [[c.gx + Math.cos(a) * c.sc * (8 + p * 4), cy + Math.sin(a) * c.sc * (13 + p * 3), 1 - p]], c.sc * .6, i % 2 ? '#a5f3fc' : '#f0abfc'); } } }; break; }
      case 'icecream': { // Two licks... and the ice cream falls. A new one, please.
        const l1 = env(t - .2, 1.2, .25), fall = t > 1.5 && t < 3.3, d = (t - 1.5) / .45, sad = env(t - 1.8, 1.4, .25); AT_MOUTH(P, l1); O.mouth = l1; O.bp = [0, -30]; O.mo = [.8, 0]; P.head.x = -.12 * l1 + .12 * wave(t, 2) * l1 + .4 * sad; if (t > 1.45) { P.armL = { z: 2.5 - 1.9 * sad, x: -.2 - .7 * sad }; P.foreL.x = -.25 - .6 * sad; } P.torso.x = .12 * sad; O.art = fall ? 'cornet' : ''; O.s = 1.25; P.root.y = t > 3.3 ? Math.sin((t - 3.3) / .5 * PI) * 1.2 : 0;
        O.fx = (g, c) => { const x = c.gx + c.sc * 6.4; if (fall && d < 1) { const y = c.hand[1] - c.sc * 5 + (c.gy - c.hand[1] + c.sc * 5) * d * d; dots(g, [[x, y, 1]], c.sc * 1.5, '#f9a8d4'); dots(g, [[x, y - c.sc * 1.6, 1]], c.sc * 1.2, '#fef3c7'); } if (fall && d >= 1) { g.fillStyle = '#f9a8d4'; g.beginPath(); g.ellipse(x, c.gy, c.sc * 2.9, c.sc * .9, 0, 0, 7); g.fill(); dots(g, [[x - c.sc * .5, c.gy - c.sc * .5, 1]], c.sc * .9, '#fef3c7'); dots(g, [[x + c.sc * .5, c.gy - c.sc * .8, 1]], c.sc * .5, '#dc2626'); const p = Math.min(1, (d - 1) * 1.5); for (let i = 0; i < 6; i++) dots(g, [[x + (i - 2.5) * c.sc * p * 1.5, c.gy - Math.sin(p * PI) * c.sc * 2.5, 1 - p]], c.sc * .4, '#f472b6'); }
          if (t > 3.3) for (let i = 0; i < 3; i++) twinkle(g, [c.hand[0] + (i - 1) * c.sc * 2.5, c.hand[1] - c.sc * 5], c.sc, t * 2, i * 2, '#fde047'); }; break; }
      case 'boomer': { // Flies all the way round him and comes back
        const f = t > .5 && t < 2.7, u = (t - .5) / 2.2, a = -.2 + u * PI * 4, q = Math.sin(u * PI); O.hide = f; P.armL = { z: 2.5 + (t < .5 ? .4 * Math.sin(t / .5 * PI) : 0), x: -.2 - .4 * ease((t - .4) / .15) * (1 - ease((t - .7) / .2)) }; P.head = { x: -.1, y: f ? Math.cos(a) * .7 : 0, z: 0 }; P.root.y = t > 2.7 && t < 3 ? .5 : 0;
        const draw = front => (g, c) => { if (!f) return; for (let i = 5; i >= 0; i--) { const b = a - i * .13, z = Math.sin(b); if ((z > 0) !== front) continue; const x = c.gx + Math.cos(b) * c.sc * (3 + 5.4 * Math.min(1, q * 2)), y = c.grip[1] + (c.gy - c.sc * 13 - c.grip[1]) * Math.min(1, q * 1.6) + z * c.sc * 3; g.globalAlpha = i ? .22 : 1; c.spr('boomer', x, y, { spin: t * 24 - i * .4, k: 1.05 + z * .25, cy: -14, sy: .8, a: i ? .2 : 1 }); } }; O.back = draw(false); O.fx = draw(true); break; }
      case 'lasso': { // Spins a big loop over the head, then drops it down around himself
        O.hide = true; const lo = ease((t - 1.6) / .5) * (1 - ease((t - 2.7) / .4)), hy = 3.5 * (1 - lo) - 14 * lo; P.armL = { z: 2.8 - .5 * lo, x: .12 * Math.cos(t * 14) * k }; P.foreL = { x: -.3 + .25 * Math.sin(t * 14) * k }; P.head.x = -.15 * k; P.root.y = lo > .5 ? Math.abs(wave(t, 1.6)) * 1.6 : 0; P.armR = { z: -.6 * k, x: .1 }; P.foreR = { x: -1.2 * k };
        const half = front => (g, c) => { const cy = c.top[1] - hy * c.sc, rx = c.sc * (5.6 + 1.6 * lo + .5 * Math.sin(t * 9)), ry = rx * .3, a0 = t * 14; g.strokeStyle = '#d6a35c'; g.lineWidth = c.sc * .55; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = (front ? 0 : PI) + i / 16 * PI, w = Math.sin(a * 3 + a0) * c.sc * .35; g.lineTo(c.gx + Math.cos(a) * rx, cy + Math.sin(a) * ry + w); } g.stroke(); if (front) { g.beginPath(); g.moveTo(c.grip[0], c.grip[1]); const a = a0 % PI; g.quadraticCurveTo(c.grip[0] - c.sc, (c.grip[1] + cy) / 2 - c.sc * 2, c.gx + Math.cos(a) * rx, cy + Math.sin(a) * ry); g.stroke(); } }; O.back = half(false); O.fx = half(true); break; }
      case 'jugballs': { // Real three-ball juggling, faster and faster, last one on the head
        O.hide = true; const a = t * PI * 2.6; P.armL = { z: .35 * k + 2.5 * (1 - k), x: (-.75 - .2 * Math.sin(a)) * k }; P.foreL = { x: (-.95 + .3 * Math.sin(a)) * k }; P.armR = { z: -.35 * k, x: (-.75 + .2 * Math.sin(a)) * k }; P.foreR = { x: (-.95 - .3 * Math.sin(a)) * k }; P.head = { x: -.3 * k, y: .12 * Math.sin(a), z: 0 }; P.root.y = .2 * Math.abs(Math.sin(a));
        O.fx = (g, c) => { const hl = c.at('foreL', 0, -4.6, 1), hr = c.at('foreR', 0, -4.6, 1), end = ease((t - 2.8) / .4); for (let i = 0; i < 3; i++) { const u = t * .9 + i / 3 * 2, n = Math.floor(u), q = u - n, A = n % 2 ? hr : hl, B = n % 2 ? hl : hr; let x = A[0] + (B[0] - A[0]) * q, y = A[1] + (B[1] - A[1]) * q - Math.sin(q * PI) * c.sc * (13 - i); const ex = c.top[0], ey = c.top[1] - c.sc * (1.2 + i * 2.4); x += (ex - x) * end; y += (ey - y) * end; dots(g, [[x, y, 1]], c.sc * 1.35, ['#ef4444', '#3b82f6', '#facc15'][i]); dots(g, [[x - c.sc * .4, y - c.sc * .4, .7]], c.sc * .4, '#fff'); } }; break; }
      case 'cards': { // Shoots the whole deck from one hand to the other in an arc
        const f = env(t - .4, 1.7, .25); P.armL = { z: 2.5 - .7 * f, x: -.4 * f }; P.foreL = { x: -.4 * f }; P.armR = { z: -.12 - 1.1 * f, x: -.7 * f }; P.foreR = { x: -.6 * f }; P.head = { x: -.12 * f, y: .5 * Math.cos(t * 3) * f, z: 0 }; O.off = [-1, 0]; O.rot = .2 * wave(t, 1) * k; const bo = t - 2.1;
        O.fx = (g, c) => { const card = (x, y, r, i, al) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(Math.cos(t * 9 + i), 1); g.globalAlpha = al; g.fillStyle = i % 2 ? '#7c3aed' : '#f8fafc'; g.fillRect(-c.sc * .8, -c.sc * 1.15, c.sc * 1.6, c.sc * 2.3); g.fillStyle = i % 2 ? '#facc15' : '#dc2626'; g.fillRect(-c.sc * .3, -c.sc * .4, c.sc * .6, c.sc * .8); g.restore(); }; const R = c.at('foreR', 0, -4.6, .5);
          if (f > .3) for (let i = 0; i < 13; i++) { const u = (t * .9 + i / 13) % 1; card(c.grip[0] + (R[0] - c.grip[0]) * u, c.grip[1] + (R[1] - c.grip[1]) * u - Math.sin(u * PI) * c.sc * 7, u * 6, i, Math.min(1, f * 1.4)); } if (bo > 0 && bo < 1.1) for (let i = 0; i < 14; i++) { const p = bo / 1.1, a = i / 14 * PI * 2; card(c.gx + Math.cos(a) * c.sc * 10 * Math.sqrt(p), c.gy - c.sc * 15 + Math.sin(a) * c.sc * 9 * Math.sqrt(p) + p * p * c.sc * 9, a + t * 5, i, 1 - p); } }; break; }
      case 'drone': { // Takes off, circles the head and films him with a light
        const f = ease((t - .3) / .4) * (1 - ease((t - 3.3) / .4)), a = (t - .3) * 2.6; O.hide = true; P.armL = { z: 2.5 - 1.6 * f, x: -.2 - .8 * f }; P.foreL = { x: -.25 - .9 * f }; P.armR = { z: -.12 - .1 * f, x: -1 * f }; P.foreR = { x: -.9 * f }; P.head = { x: -.25 * f, y: Math.cos(a) * .6 * f, z: 0 }; P.root.y = t > 2.2 && t < 3 ? Math.abs(wave(t, 1.3)) * 1.2 : 0;
        const at = c => { const z = Math.sin(a), y = c.top[1] - c.sc * (.5 - z * 2.4); return [c.grip[0] + (c.gx + Math.cos(a) * c.sc * 6.6 - c.grip[0]) * f, c.grip[1] - c.sc * 1.5 + (y - c.grip[1] + c.sc * 1.5) * f, z]; };
        const draw = front => (g, c) => { const [x, y, z] = at(c); if ((z > 0 || f < .5) !== front) return; if (f > .6) { g.fillStyle = 'rgba(165,243,252,.22)'; g.beginPath(); g.moveTo(x, y + c.sc); g.lineTo(c.gx - c.sc * 5, c.gy); g.lineTo(c.gx + c.sc * 5, c.gy); g.fill(); } c.spr('drone', x, y, { rot: Math.sin(a) * .2 * f, k: 1.15 + z * .15, cy: -20 }); g.fillStyle = 'rgba(226,232,240,.65)'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(x + sd * c.sc * 2.25, y - c.sc * 1.1, c.sc * 1.5 * Math.abs(Math.cos(t * 40)), c.sc * .22, 0, 0, 7); g.fill(); } if (Math.sin(t * 8) > 0) dots(g, [[x, y + c.sc * .8, 1]], c.sc * .4, '#ef4444'); }; O.back = draw(false); O.fx = draw(true); break; }
      case 'boombox': { // Music on: he dances, the speakers jump
        const b = Math.abs(Math.sin(t * PI * 2.2)), s = wave(t, 1.1); P.armL = { z: 2.6, x: -.1 }; P.foreL.x = -.3 * b * k; O.off = [-1.4, 0]; O.s = 1.25 + .14 * b * k; O.rot = s * .12 * k; P.root.y = b * .9 * k; P.root.x = s * .9 * k; P.torso.z = -s * .12 * k; P.head = { x: .18 * b * k, y: 0, z: s * .18 * k }; P.armR = { z: (-1 - .6 * s) * k, x: -.4 * k }; P.foreR = { x: -1 * k }; P.legL.x = -.45 * Math.max(0, s) * k; P.legR.x = -.45 * Math.max(0, -s) * k;
        O.fx = (g, c) => { for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) { const p = (t * 2.2 + i / 2) % 1; g.globalAlpha = (1 - p) * .8 * k; g.strokeStyle = sd < 0 ? '#f0abfc' : '#67e8f9'; g.lineWidth = c.sc * .35; g.beginPath(); g.arc(c.hand[0] + sd * c.sc * 2.1, c.hand[1] - c.sc * 2, c.sc * (1.2 + p * 3.4), 0, 7); g.stroke(); } g.globalAlpha = 1; notes(g, c.top[0] - c.sc * 3, c.top[1] + c.sc * 3, c.sc, t, '#fde047'); for (let i = 0; i < 9; i++) { const h = (1 + Math.abs(Math.sin(t * (6 + i) + i)) * 3) * k; g.fillStyle = hue(i / 9 + t * .2); g.fillRect(c.gx + (i - 4.5) * c.sc * 1.7, c.gy + c.sc * 1.4 - h * c.sc, c.sc * 1.3, h * c.sc); } }; break; }
      case 'cloudpet': { // The little cloud floats over his head, rains, one flash, then a rainbow
        const f = ease((t - .3) / .5) * (1 - ease((t - 3.5) / .4)), zap = t > 1.9 && t < 2.25, bow = env(t - 2.4, 1.2, .3); O.toHead = f; O.off = [0, .8 * f + Math.sin(t * 3) * .4]; O.s = 1.3 + .4 * f; P.armL = { z: 2.5 - 2.1 * f, x: -.2 }; P.armR = { z: -.12 - .5 * f, x: 0 }; P.root.x = zap ? wave(t, 13) * .4 : 0; P.head = { x: t < 2.4 ? .2 * f : -.3 * bow, y: 0, z: 0 }; if (zap) { P.armL = { z: 1.7, x: 0 }; P.armR = { z: -1.7, x: 0 }; P.legL.z = .35; P.legR.z = -.35; }
        O.back = (g, c) => { if (bow > 0) ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'].forEach((q, i) => { g.globalAlpha = bow * .85; g.strokeStyle = q; g.lineWidth = c.sc * .75; g.beginPath(); g.arc(c.gx, c.gy - c.sc * 11, c.sc * (9 - i * .7), PI, PI + PI * ease((t - 2.4) / .5)); g.stroke(); }); g.globalAlpha = 1; };
        O.fx = (g, c) => { if (f > .6 && t < 2.5) { g.strokeStyle = '#7dd3fc'; g.lineWidth = c.sc * .3; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const u = (t * 1.6 + rnd(i)) % 1, x = c.gx + (rnd(i + 6) - .5) * c.sc * 10, y = c.top[1] + u * (c.gy - c.top[1]); g.globalAlpha = 1 - u * .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - c.sc * .2, y + c.sc * 1.3); g.stroke(); } g.globalAlpha = 1; } if (zap) { bolt(g, [[c.top[0], c.top[1] - c.sc * 2], [c.top[0] + c.sc * 1.6, c.top[1] + c.sc * 4], [c.top[0] - c.sc, c.top[1] + c.sc * 5], [c.top[0] + c.sc * 1.2, c.top[1] + c.sc * 12]], c.sc * .6, '#fde047'); glow(g, c.gx, c.gy - c.sc * 14, c.sc * 14, '253,224,71', .4); } }; break; }
      case 'carpet': { // Unrolls, sits down and flies
        const f = ease((t - .4) / .6) * (1 - ease((t - 3.7) / .5)), s = wave(t, .4); O.hide = f > .02; P.root.y = f * (1.6 + Math.sin(t * 2.4) * .8); P.root.x = s * 1.6 * f; P.root.rz = -s * .08 * f; P.root.ry = .3 * s * f; P.legL = { x: -1.5 * f, z: .2 * f }; P.legR = { x: -1.5 * f, z: -.2 * f }; P.armL = { z: 2.5 - 2.1 * f, x: -.2 - .5 * f }; P.foreL = { x: -.25 - .9 * f }; P.armR = { z: -.4 * f, x: -.7 * f }; P.foreR = { x: -1.1 * f }; P.head = { x: -.1 * f, y: .3 * s, z: 0 };
        O.back = (g, c) => { if (f < .03) return; const x0 = c.gx + P.root.x * c.sc, y0 = c.gy - (P.root.y + 8.3 * f) * c.sc, L = 9.4 * f, w = u => Math.sin(u * 5 - t * 7) * c.sc * .55, pt = (u, v) => [x0 + (u * L + v * 1.6) * c.sc, y0 + v * 2 * c.sc + w(u) - u * s * c.sc]; g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x0, c.gy, c.sc * 7 * f, c.sc * 1.3, 0, 0, 7); g.fill();
          for (let i = 0; i < 14; i++) { const u0 = i / 7 - 1, u1 = (i + 1) / 7 - 1 + .01; const strip = (v0, v1, col) => { g.fillStyle = col; g.beginPath(); [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(q => g.lineTo(...pt(...q))); g.fill(); }; strip(-1, 1, i % 13 ? '#9f1239' : '#facc15'); strip(-.8, -.62, '#facc15'); strip(.62, .8, '#facc15'); if (i % 3 === 1) strip(-.3, .3, '#22d3ee'); } g.strokeStyle = '#facc15'; g.lineWidth = c.sc * .3; for (const e of [-1, 1]) for (let v = -1; v <= 1; v += .5) { const p = pt(e, v); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + e * c.sc * 1.2, p[1] + Math.sin(t * 8 + v * 3) * c.sc * .5); g.stroke(); } };
        O.fx = (g, c) => { if (f > .4) for (let i = 0; i < 8; i++) { const u = (t * .7 + rnd(i)) % 1; star(g, c.gx + (rnd(i + 2) - .5) * c.sc * 18, c.gy - c.sc * (1 + rnd(i + 8) * 7 - u * 3), c.sc * .8 * (1 - u), i % 2 ? '#fde047' : '#e9d5ff', f * (1 - u)); } }; break; }
      case 'babydrag': { // Takes off, flies round and breathes fire
        const f = ease((t - .3) / .5) * (1 - ease((t - 3.4) / .4)), a = (t - .3) * 2.1, fire = t > 1.2 && t < 2.5; O.hide = true; P.head = { x: -.3 * f, y: Math.cos(a) * .45 * f, z: 0 }; P.armL = { z: 2.5 - .5 * f, x: -.3 }; P.armR = { z: -.12 - (fire ? 1.6 : .4) * f, x: -.3 * f }; P.foreR = { x: -.9 * f }; P.root.y = fire ? Math.abs(wave(t, 2)) * .5 : 0;
        O.fx = (g, c) => { const x = c.grip[0] + (c.gx + Math.cos(a) * c.sc * 5.5 - c.grip[0]) * f, y = c.grip[1] + (c.top[1] - c.sc * (1.4 + Math.sin(a * 2)) - c.grip[1]) * f, d = Math.sin(a) > 0 || f < .2 ? 1 : -1; dragon(g, c, x, y, t, 12, d, 1.25); if (fire) { for (let i = 0; i < 14; i++) { const u = (t * 2.2 + i / 14) % 1; dots(g, [[x - d * c.sc * (1.9 + u * 6.5), y - c.sc * 2.2 + (u * u * 2 + Math.sin(i * 3 + t * 14) * u * 1.3) * c.sc, 1 - u]], c.sc * (.5 + u * 1.5), ['#fff3b0', '#fde047', '#fb923c', '#ef4444'][Math.min(3, Math.floor(u * 4))]); } } }; break; }
      case 'blackhole': { // Grows, swallows everything around (he holds on!) and burps a football
        const G = env(t - .4, 2.5, .6), bp = t - 3; O.hide = true; P.armL = { z: 2.6, x: -.1 }; P.foreL.x = -.1; P.root.rz = -.2 * G; P.root.x = -.6 * G + wave(t, 7) * .15 * G; P.root.y = G * 1.4; P.legL = { x: 0, z: -.25 * G + wave(t, 3) * .1 * G }; P.legR = { x: 0, z: -.4 * G }; P.armR = { z: -.12 - .8 * G, x: 0 }; P.head = { x: -.1 * G, y: .5 * G, z: -.15 * G };
        O.fx = (g, c) => { const x = c.grip[0] - c.sc * 1.2 * G, y = c.grip[1] - c.sc * (2.4 + G), R = 1 + .75 * G; hole(g, c, x, y, t, R); for (let i = 0; i < 22; i++) { const u = (t * .8 + rnd(i)) % 1, r = (1 - u) * (8 + rnd(i + 4) * 10) * c.sc, a = rnd(i + 9) * 7 + u * u * 7; g.globalAlpha = G * Math.min(1, u * 4); g.save(); g.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); g.rotate(a * 3); g.fillStyle = BURST[i % 6]; const s = c.sc * (.9 - u * .6); if (i % 5) g.fillRect(-s / 2, -s / 2, s, s); else star(g, 0, 0, s, '#fde047', G); g.restore(); } g.globalAlpha = 1; if (bp > 0 && bp < .8) { const p = bp / .8; c.spr('realball', x - p * c.sc * 11, y - Math.sin(p * PI) * c.sc * 2 + p * p * c.sc * 14, { spin: -t * 9, cy: -13, k: .9 }); if (p < .5) dots(g, [0, 1, 2].map(i => [x - c.sc * (2 + i + p * 4), y + c.sc * (i - 1) * p * 3, .6 - p]), c.sc * (.8 + p * 2), '#c4b5fd'); } }; break; }
      case 'popsnake': { // "Peanuts"... snakes jump out of the can and scare him
        const open = t > 1 && t < 3, u = t - 1, look = env(t - .1, .95, .2), sc2 = env(t - 1, 1.2, .1); IN_FRONT(P, open ? 1 - ease((t - 2.4) / .4) : k); O.off = [-1 * look, 0]; O.art = open ? 'opencan' : ''; O.s = 1.25; O.rot = t < 1 ? .15 * wave(t, 5) * look : 0; P.armR = { z: -.3 * look - 1.9 * sc2, x: -1.1 * look }; P.foreR = { x: -1 * look }; P.head = { x: .3 * look - .35 * sc2, y: .15 * look, z: 0 }; P.root.y = u > 0 && u < .5 ? Math.sin(u / .5 * PI) * 3 : 0; P.root.x = -sc2 * .8; P.legL.z = .02 + .35 * sc2; P.legR.z = -.02 - .35 * sc2;
        O.fx = (g, c) => { if (!open) return; const x0 = c.hand[0], y0 = c.hand[1] - c.sc * 4; for (let i = 0; i < 3; i++) { const p = Math.min(1, u / 1.7), vx = (i - 1.1) * 7, hx = x0 + vx * p * c.sc, hy = y0 - (Math.sin(p * PI * .8) * (13 + i * 2) - p * p * 10) * c.sc; if (p >= 1) continue; const col = ['#22c55e', '#f43f5e', '#a855f7'][i]; g.strokeStyle = col; g.lineWidth = c.sc * 1.15; g.lineCap = 'round'; g.globalAlpha = Math.min(1, (1 - p) * 5); g.beginPath(); for (let j = 0; j <= 14; j++) g.lineTo(hx + Math.sin(j * 1.5 + t * 12) * c.sc * .8 - vx * j * .02 * c.sc, hy + j * c.sc * .5); g.stroke(); dots(g, [[hx, hy, 1]], c.sc * 1.15, col); dots(g, [[hx - c.sc * .4, hy - c.sc * .3, 1], [hx + c.sc * .4, hy - c.sc * .3, 1]], c.sc * .34, '#fff'); g.globalAlpha = 1; g.strokeStyle = '#ef4444'; g.lineWidth = c.sc * .25; g.beginPath(); g.moveTo(hx, hy - c.sc); g.lineTo(hx, hy - c.sc * 1.9); g.stroke(); } for (let i = 0; i < 14; i++) { const p = u / 1.4; if (p > 1) break; const a = -PI / 2 + (rnd(i) - .5) * 2; g.globalAlpha = 1 - p; g.fillStyle = BURST[i % 6]; g.fillRect(x0 + Math.cos(a) * p * c.sc * 12, y0 + Math.sin(a) * p * c.sc * 14 + p * p * c.sc * 12, c.sc * .7, c.sc * .7); } g.globalAlpha = 1; }; break; }
      case 'rubchick': { // Squeezes it: it screams. Then swings it round.
        const sq = t < 1.9 ? Math.max(0, Math.sin(t * PI * 2.6)) * k : 0, w = ease((t - 1.9) / .2) * (1 - ease((t - 3) / .25)); if (t < 1.9) { IN_FRONT(P, k); O.off = [-1.8 * k, 0]; P.armR = { z: .1 * k, x: -1 * k }; P.foreR = { x: -.95 * k }; } else { P.armL = { z: 2.6, x: .15 * Math.cos(t * 17) }; } O.sy = 1 - sq * .3; O.sx = 1 + sq * .35; O.rot = w * (t - 1.9) * 17; P.head = { x: .1 * sq, y: .15 * k, z: .12 * wave(t, 1.3) * k }; P.root.y = w * Math.abs(wave(t, 2)) * .8;
        O.fx = (g, c) => { if (sq > .4) { arcs(g, c.hand[0] + c.sc * 1.5, c.hand[1] - c.sc * 6.5, c.sc * .8, t, -.4, '#fde047'); g.save(); g.translate(c.gx + c.sc, Math.max(c.sc * 3.2, c.top[1] - c.sc)); g.rotate(-.08 + wave(t, 11) * .04); g.font = `900 ${Math.round(c.sc * (2.4 + sq))}px Arial`; g.textAlign = 'center'; g.lineWidth = c.sc * .55; g.strokeStyle = '#0b0f17'; g.fillStyle = '#fde047'; g.strokeText('BAAAWK!', 0, 0); g.fillText('BAAAWK!', 0, 0); g.restore(); } if (w > .2) { const p = []; for (let i = 0; i < 6; i++) { const u = (t * 1.3 + rnd(i)) % 1; p.push([c.grip[0] + (rnd(i + 2) - .5) * c.sc * 11, c.grip[1] + (u * 11 - 4) * c.sc, 1 - u]); } g.fillStyle = '#fef9c3'; p.forEach((q, i) => { g.globalAlpha = q[2]; g.save(); g.translate(q[0], q[1]); g.rotate(t * 3 + i); g.fillRect(-c.sc * .9, -c.sc * .2, c.sc * 1.8, c.sc * .4); g.restore(); }); g.globalAlpha = 1; } }; break; }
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
    let s = A.holdSvg(ob, l, 288).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    if (ob === 'scarf') s = s.replace(/(<svg[^>]*>)([\s\S]*)(<\/svg>)/, '$1<g transform="translate(0,-40)">$2</g>$3'); // held by its end, all of it above the hand
    const img = new Image(); sprites[key] = { img, ok: false };
    img.onload = () => { // drawn once on a canvas: drawing an SVG picture on every frame is slow on phones
      const c = document.createElement('canvas'); c.width = c.height = 288; c.getContext('2d').drawImage(img, 0, 0, 288, 288); c.key = key; sprites[key].img = c; sprites[key].ok = true; spriteVer++; refreshSnaps(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    return null;
  }

  // view: {yaw, pitch, cx, cy, sc} ; returns nothing, draws on g
  function render(g, M, P, view, opt) {
    const o = opt || {}, l = M.l;
    // o.gl (endscene.js): the boxes are drawn by the graphics chip with real light; only the flat effects are drawn here.
    // gl = {proj: turned point -> [x, y, depth], back: canvas behind the avatar, boxes(N, ck): where every joint is}
    const G3 = o.gl || null, gB = G3 ? G3.back : g;
    const V = mul(RX(view.pitch), RY(view.yaw));
    const CO = COSTUME[l.of]; if (CO && CO.idle && P.still) CO.idle(P, o.ck || 0);
    const R = P.root, fl = CO && CO.float ? CO.float(o.ck || 0) : 0; // fl: some costumes hover above the ground
    const root = mul(T(R.x, 12 + R.y + fl, R.z), mul(RY(R.ry), mul(RX(R.rx), mul(RZ(R.rz || 0), T(0, -12, 0)))));
    const torso = mul(root, joint(0, 10.4, 0, P.torso));
    const N = {
      hips: mul(root, T(0, 9.9, 0)), torso,
      head: mul(torso, joint(0, 7.8, 0, P.head)),
      armL: mul(torso, joint(M.shoulder, 6.2, 0, P.armL)), armR: mul(torso, joint(-M.shoulder, 6.2, 0, P.armR)),
      legL: mul(root, joint(1.85, 9.6, 0, P.legL)), legR: mul(root, joint(-1.85, 9.6, 0, P.legR)),
    };
    if (M.headK !== 1) N.head = mul(N.head, [M.headK, 0, 0, 0, 0, M.headK, 0, 0, 0, 0, M.headK, 0]);
    N.foreL = mul(N.armL, joint(0, -3, 0, P.foreL)); N.foreR = mul(N.armR, joint(0, -3, 0, P.foreR));
    // Dec 20: parts that move by themselves (ears, tails, capes, propellers...), on a clock that never restarts
    const ck = o.ck || 0;
    for (const [n, par, pv, rot] of M.NODES || []) if (N[par]) { const q = rot(ck, P.still) || {}; N[n] = mul(N[par], joint(pv[0] + (q.dx || 0), pv[1] + (q.dy || 0), pv[2] + (q.dz || 0), q)); if (q.k != null) N[n] = mul(N[n], [q.k, 0, 0, 0, 0, q.k, 0, 0, 0, 0, q.k, 0]); }
    const proj = G3 ? G3.proj : p => [view.cx + p[0] * view.sc, view.cy - p[1] * view.sc, p[2]];
    // Something behind the avatar (the General's flag)
    const atN = (n, x, y, z) => N[n] ? proj(ap(V, ...ap(N[n], x, y, z))) : [view.cx, view.cy, 0];
    if (CO && CO.back) { gB.save(); CO.back(gB, view, ck, atN); gB.restore(); }
    // ground: frame ring + soft shadow (stays on the ground)
    const ring = (r, z) => { const pts = []; for (let a = 0; a < 2 * PI; a += PI / 18) pts.push(proj(ap(V, Math.cos(a) * r, 0, Math.sin(a) * r * z))); return pts; };
    if (!o.noGround) {
      if (!G3) { const sh = ring(5.5 - Math.min(3, Math.max(0, R.y + fl) * .25), 1);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); sh.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill(); }
      if (FRC[l.fr]) { const r2 = ring(7, 1); gB.strokeStyle = FRC[l.fr]; gB.lineWidth = Math.max(1.5, view.sc * .35); gB.globalAlpha = .9; gB.beginPath(); r2.forEach((p, i) => i ? gB.lineTo(p[0], p[1]) : gB.moveTo(p[0], p[1])); gB.closePath(); gB.stroke(); gB.globalAlpha = 1;
        frameDeco(gB, l.fr, a => proj(ap(V, Math.cos(a) * 7, 0, Math.sin(a) * 7)), view.sc, ck, false); }
    }
    // What an object needs to draw itself away from the hand (Dec 21)
    const oc = { sc: view.sc, gx: view.cx, gy: view.cy - fl * view.sc, W: o.W || view.cx * 2, H: o.H || view.cy, l, at: atN, w: (x, y, z) => proj(ap(V, x, y, z || 0)),
      spr(name, x, y, q) { const im = sprite(name, l); if (!im) return; const s = 9 * view.sc * (q.k || 1); g.save(); if (q.a != null) g.globalAlpha = q.a; g.translate(x, y); if (q.rot) g.rotate(q.rot); g.scale(q.sx == null ? 1 : q.sx, q.sy == null ? 1 : q.sy); if (q.spin) g.rotate(q.spin); g.drawImage(im, -s / 2, -(56 + (q.cy || 0)) / 64 * s, s, s); g.restore(); } };
    const ob = M.hold ? P.ob || (OB_IDLE[M.hold] ? OB_IDLE[M.hold](ck) : {}) : null;
    if (ob) { (OB_PARTS[M.hold] || []).forEach(n => sprite(n, l)); oc.grip = oc.hand = atN('foreL', 0, -4.3, 0); oc.top = atN('head', 0, 8, 0); oc.mouth = atN('head', 0, 1.8, 3.6); if (ob.back) { gB.save(); ob.back(gB, oc); gB.restore(); } }
    if (P.under) { gB.save(); P.under(gB, oc); gB.restore(); }
    if (G3) G3.boxes(N, ck);
    const L = [-.45, .75, .55], ln = Math.hypot(...L); L[0] /= ln; L[1] /= ln; L[2] /= ln;
    const list = [];
    if (!G3) for (const b of M.B) {
      if (!N[b.node]) continue;
      const W = mul(V, mul(N[b.node], T(b.c[0], b.c[1], b.c[2])));
      const col = typeof b.all === 'function' ? b.all(ck) : b.all;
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
        list.push({ z: (p0[2] + p2[2]) / 2 + (b.up || 0), p: [p0, p1, p2, p3].map(proj), f: b.faces[fn] || col, all: col, lit: b.gl ? Math.max(.9, lit) * b.gl(ck) : lit, al: b.al });
      }
    }
    let fx = null;
    if (M.hold) {
      const O = ob, img = sprite(O.art || M.hold, l), S0 = OB_SIZE[M.hold] || 1;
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
        if (!O.hide && (O.s == null || O.s > .01)) list.push({ z: O.belly || O.mouth > .3 ? 1e9 : hp[2] + .5, img: O.bite ? bitten(img, M.hold, O.bite) : img, at, rot: O.rot || 0, k: O.s == null ? S0 : O.s, sx: O.sx || 1, sy: O.sy || 1 });
        if (O.fx) { const ang = O.rot || 0, tip = [at[0] + Math.sin(ang) * 8 * sc, at[1] - Math.cos(ang) * 8 * sc]; fx = () => O.fx(g, { ...oc, hand: at, grip, top, mouth, tip, fly, W, H }); }
      }
    }
    list.sort((a, b) => a.z - b.z);
    g.lineJoin = 'round';
    for (const it of list) {
      if (it.img) { const s = 9 * view.sc * it.k; g.save(); g.translate(it.at[0], it.at[1]); if (it.rot) g.rotate(it.rot); if (it.sx !== 1 || it.sy !== 1) g.scale(it.sx, it.sy); g.drawImage(it.img, -s / 2, -s * .86, s, s); g.restore(); continue; }
      const [a, b, c, d] = it.p;
      const base = typeof it.f === 'string' ? it.f : it.all;
      g.globalAlpha = it.al == null ? 1 : it.al;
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
    g.globalAlpha = 1;
    if (fx) { g.save(); fx(); g.restore(); }
    // Emote effects (Dec 16): points on the face, hands and ground for tears, spit, the L...
    if (P.efx) {
      const hd = (x, y, z) => proj(ap(V, ...ap(N.head, x, y, z)));
      const c = { sc: view.sc, top: hd(0, 8, 0), mouth: hd(0, 1.8, 3.7), nose: hd(0, 2.9, 3.8), brow: hd(0, 6, 3.7), eyeL: hd(1.5, 3.5, 3.7), eyeR: hd(-1.5, 3.5, 3.7),
        ground: proj(ap(V, R.x, 0, R.z + 1.5)), handR: proj(ap(V, ...ap(N.foreR, 0, -4.3, 0))), handL: proj(ap(V, ...ap(N.foreL, 0, -4.3, 0))), at: atN, w: oc.w, spr: oc.spr, gx: oc.gx, gy: oc.gy, l, W: o.W || view.cx * 2, H: o.H || view.cy };
      g.save(); try { P.efx(g, c); } catch (e) {} g.restore();
    }
    // Dec 20: glasses, jewellery, hats and costumes that sparkle, blink or glow
    if (M.fxOn) {
      const at = (n, x, y, z) => N[n] ? proj(ap(V, ...ap(N[n], x, y, z))) : null;
      const hc = at('head', 0, 3.7, 0), hf = at('head', 0, 3.7, 4), tc = at('torso', 0, 3.5, 0), tf = at('torso', 0, 3.5, 4);
      g.save(); try { accFx(g, M, { at, still: P.still, sc: view.sc, ck, gx: view.cx, gy: view.cy, faceOn: hf[2] - hc[2] > 1.2, chestOn: tf[2] - tc[2] > 1.2, W: o.W || view.cx * 2, H: o.H || view.cy }); } catch (e) {} g.restore();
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
      if (C.fx) C.fx(g, c, l);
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
    const key = img.key + ':' + n; if (bites[key] && bites[key].src === img) return bites[key].c;
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 96, 96);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    [[41, 30, 8], [55, 31, 7]].slice(0, n).forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + 6, y + 1, r * .8, 0, 7); g.fill(); });
    bites[key] = { src: img, c }; return c;
  }

  // ---------- framing ----------
  // full: whole body; bust: head and shoulders (round chips); close: big close-up for the winner screen
  // tall: how far a tall hat or hair goes above a normal head (Dec 20), so it is never cut off
  function frame(kind, W, H, face, dpr, room, tall, wide, cam, air) { // air: extra room above for a jump, a parachute...
    const yaw = face === -1 ? -.42 : face === 1 ? .42 : face === 0 ? 0 : face, x = tall || 0;
    if (kind === 'bust') { const sc = W / (15.5 + x * .9); return { yaw, pitch: .12, cx: W / 2, cy: H * .5 + (21.6 + x * .5) * sc, sc, dpr }; }
    // Dec 20: chest and face, for jewellery tiles
    if (kind === 'chest') { const sc = W / 11; return { yaw, pitch: .1, cx: W / 2, cy: H * .52 + 17.2 * sc, sc, dpr }; }
    // cam (0..1): the winner close-up steps back when the move happens near the ground or in the air
    if (kind === 'close') { const q = cam || 0, sc = Math.min(W / (16 + 8 * q), H / (25 + x + 11 * q)); return { yaw, pitch: .08 + .08 * q, cx: W / 2, cy: H + (4 - 8 * q) * sc, sc, dpr }; }
    const sc = Math.min(W / (wide || 18), H / Math.max((31 + x) / (1 - (room || 0)), 31 + x + (air || 0))); return { yaw, pitch: .16, cx: W / 2, cy: H - 3.2 * sc, sc, dpr };
  }

  // ---------- snapshots (cached pictures) ----------
  const models = new Map(), snaps = new Map();
  const keyOf = l => JSON.stringify([l.fm, l.bt, l.sk, l.hs, l.hc, l.kp, l.k1, l.k2, l.n, l.hd, l.ey, l.nk, l.of, l.fr, l.ob, l.mood]);
  function model(l) {
    const k = keyOf(l); let m = models.get(k);
    if (!m) { m = build(l); models.set(k, m); if (models.size > 40) models.delete(models.keys().next().value); }
    return m;
  }
  // Dec 28: a jump, a dive or a sign can leave the usual framing. Draws the pose once small with room all around,
  // looks where it really is, then moves and zooms the view so all of it fits in the picture.
  function fitView(m, P, v, ro, w, h) {
    const W = w * 3, H = h * 3, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    render(g, m, P, { ...v, cx: v.cx + w, cy: v.cy + h, dpr: 1 }, { ...ro, W, H });
    const d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return;
    const k = Math.min((w - 4) / (x1 - x0 + 1), (h - 4) / (y1 - y0 + 1), 1.5);
    if (k < .5) return; // an effect that fills the whole screen (money rain, moonbeam): the usual framing is the right one
    v.cx = w / 2 + (v.cx + w - (x0 + x1 + 1) / 2) * k; v.cy = h / 2 + (v.cy + h - (y0 + y1 + 1) / 2) * k; v.sc *= k;
  }
  function snap(look, opt) {
    const l = fix(look), o = opt || {}, kind = o.bust ? 'bust' : o.chest ? 'chest' : o.close ? 'close' : 'full';
    const w = o.w || o.size || 64, h = o.h || (kind === 'bust' || kind === 'chest' ? w : Math.round(w * 1.6));
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1)) * (o.hi ? 1 : 1);
    const k = keyOf(l) + kind + w + 'x' + h + ':' + (o.face || 1) + ':' + dpr + ':' + (o.pose || '') + ':' + (o.t || 0) + ':' + (o.fit ? 'f' : '') + ':' + spriteVer;
    let u = snaps.get(k); if (u) return u;
    const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const m = model(l);
    const P = pose(o.pose || '', o.t || 0, m.hold && kind !== 'bust' ? m.hold : '');
    const v = frame(kind, w, h, o.face || 1, dpr, o.room, m.tall, m.wide, P.cam, P.air), ro = { noGround: kind === 'bust' || kind === 'chest' || o.noGround || o.fit, W: w, H: h, ck: o.ck || 1.2 };
    if (o.fit) fitView(m, P, v, ro, w, h);
    render(g, m, P, v, ro);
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
    let big = !!window.FLD3D.hold; for (const a of live) if (a.big && a.el.isConnected) big = true;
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
    let l = fix(look), m = model(l), cel = o.cel || '', t0 = performance.now(), yaw0 = null, cam = 0, air = 0, drag = 0, dragV = 0, last = 0;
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
        const P = pose(cel, t, m.hold); cam += ((P.cam ? 1 : 0) - cam) * .14; air += ((P.air || 0) - air) * .14;
        const v = frame(o.kind || 'full', W, H, o.face == null ? 1 : o.face, dpr, o.room, Math.max(m.tall, o.tall || 0), Math.max(m.wide, o.wide || 0), cam, air);
        if (yaw0 == null) yaw0 = v.yaw;
        if (!(o.drag && drag)) dragV *= .93;
        yaw0 += dragV;
        if (o.spin) yaw0 += .004;
        v.yaw = yaw0 + (o.sway === false ? 0 : Math.sin(now / 2400) * .08);
        render(g, m, P, v, { noGround: o.kind === 'bust', W, H, ck: now / 1000 });
      },
      // play('ob') = the held object's animation (or the celebration when the hands are empty); play('em:lol') = an emote
      play(c2) { c2 = c2 || l.cel || 'pump'; if (c2.startsWith('em:')) c2 = EMOTE_POSE[c2.slice(3)] || 'wave'; if (c2 === 'ob' && !m.hold) c2 = l.cel || 'pump'; cel = c2; t0 = performance.now(); kick(); },
      set(look2) { l = fix(look2); m = model(l); kick(); },
      holding() { return !!m.hold; },
      stop() { live.delete(a); },
      resume() { live.add(a); kick(); }, // its element was taken out of the page and put back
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

  // endscene.js: a model with sharp textures, its pose at time t, and one frame of it (see o.gl in render)
  const scene = { mul, model(look) { texK = 4; try { return build(fix(look)); } finally { texK = 1; } }, pose: (cel, t, m) => pose(cel, t, m.hold), len: (cel, m) => cel === 'ob' ? OB_LEN[m.hold] || 2.6 : CEL_LEN[cel] || 2.4, FACES, hex,
    draw(g, m, P, view, W, H, ck, gl) { render(g, m, P, view, { W, H, ck, gl }); } };

  window.FLD3D = { scene, hold: false, wake: () => kick(), snap, mount, mountAll, fix, fits, size: l => { const m = build(fix(l)); return { tall: m.tall, wide: m.wide }; }, CEL_LEN, BOOT, EMOTE_POSE, OB_LEN,
    // for avatar3d-extra.js, which adds celebrations, emotes, objects and costumes to these tables
    kit: { COSTUME, MOVES, OB_ACT, OB_SIZE, OB_IDLE, OB_ROOM, OB_PARTS, SKIN, HC, KIT, KC, BURST, GPULSE, PI, ease, wave, env, rnd, dots, star, arcs, notes, twinkle, glow, bolt, hue, shadeOf, fillAll, hoodBoxes, AT_MOUTH, IN_FRONT } };
})();
