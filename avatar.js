// Avatar, coins and cosmetics shop (Dec 5).
// - draws the avatar (original art: no real players, clubs or logos) as a small SVG bust
// - the Locker screen: change your look, buy kits, hair, frames, badges, celebrations and emotes with coins
// - small avatars on the duel screen: tap yours for emotes, tap your opponent's to see their look
// Coins and items live on the server (api/shop.js, api/_coins.js). Coins never buy points or power-ups.
(function () {
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const me = () => LS.get('fld.me', null);
  const isIn = () => !!(LS.get('fld.acct', null) && me());
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const APP = () => window.FLDApp || {};
  const St = () => APP().S || null;
  const T = s => (window.FLDSettings && FLDSettings.t ? FLDSettings.t(s) : s);

  // ---------- Looks ----------
  const SKIN = ['#f6d7c3', '#eac09f', '#d39b72', '#b07a52', '#8a5a3b', '#5e3b26', '#b9c3cf'];
  const KIT = ['#e63946', '#1d4ed8', '#ffffff', '#111827', '#16a34a', '#facc15', '#7c3aed', '#f97316', '#0ea5e9', '#9f1239', '#64748b', '#ec4899'];
  const HC = { black: '#1b1b1f', brown: '#5b3a29', blonde: '#e2b65f', ginger: '#c2552b', grey: '#a3a3a3', platinum: '#eef2f7', pink: '#f472b6', blue: '#3b82f6', green: '#22c55e' };
  const DEF = { sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, ac: 'none', fr: 'nofr', bd: 'rookie', cel: 'pump' };
  const CPU = { sk: 6, hs: 'bald', hc: 'grey', kp: 'neon', k1: 3, k2: 8, n: 0, ac: 'shades', fr: 'neonfr', bd: 'tactician', cel: 'robot' };
  const NAMES = {
    plain: 'Plain', stripes: 'Stripes', hoops: 'Hoops', half: 'Halves', sash: 'Sash', pin: 'Pinstripes', chevron: 'Chevron', fade: 'Fade',
    camo: 'Camo', neon: 'Neon', lava: 'Lava', ice: 'Ice', gold: 'Gold', galaxy: 'Galaxy',
    short: 'Short', buzz: 'Buzz cut', curly: 'Curly', bald: 'Bald', long: 'Long', afro: 'Afro', mohawk: 'Mohawk', bun: 'Bun', spiky: 'Spiky', braids: 'Braids',
    black: 'Black', brown: 'Brown', blonde: 'Blonde', ginger: 'Ginger', grey: 'Grey', platinum: 'Platinum', pink: 'Pink', blue: 'Blue', green: 'Green',
    none: 'Nothing', headband: 'Headband', earring: 'Earring', shades: 'Shades', chain: 'Gold chain', crown: 'Crown',
    nofr: 'No frame', silver: 'Silver', goldfr: 'Gold', neonfr: 'Neon', fire: 'Fire', icefr: 'Ice', diamond: 'Diamond',
    rookie: 'Rookie', playmaker: 'Playmaker', wallb: 'The Wall', sniper: 'Sniper', clutch: 'Clutch', tactician: 'Tactician', maestro: 'Maestro', legend: 'Legend',
    pump: 'Fist pump', shush: 'Shush', slide: 'Knee slide', robot: 'Robot', flip: 'Backflip', fireworks: 'Fireworks', lightning: 'Lightning',
    hi: 'Hi', gg: 'GG', lol: 'LOL', hot: 'On fire', cool: 'Cool', cold: 'Ice cold', shh: 'Shh', sleep: 'Boring', cry: 'Tears', called: 'Called it', brick: 'Brick wall', popcorn: 'Popcorn', clown: 'Clown', king: 'King', goat: 'GOAT',
  };
  const EMO = { hi: '👋', gg: '🤝', lol: '😂', hot: '🔥', cool: '😎', cold: '🥶', shh: '🤫', sleep: '💤', cry: '😭', called: '🎯', brick: '🧱', popcorn: '🍿', clown: '🤡', king: '👑', goat: '🐐' };
  const EMO_TXT = { gg: 'GG', called: 'Called it' };
  const BADGE = { rookie: '🌱', playmaker: '🎯', wallb: '🧱', sniper: '💥', clutch: '⏱', tactician: '🧠', maestro: '🎼', legend: '🏆' };
  const CEL = { pump: '✊', shush: '🤫', slide: '💨', robot: '🤖', flip: '🤸', fireworks: '🎆', lightning: '⚡' };
  const FREE = new Set(['plain', 'stripes', 'short', 'buzz', 'curly', 'bald', 'long', 'afro', 'black', 'brown', 'blonde', 'ginger', 'grey', 'none', 'nofr', 'rookie', 'pump', 'hi', 'gg', 'lol', 'hot']);

  // A stable look for someone without one (old duels, guests): from their name, so it is not the same for everybody
  function fromName(name) {
    let h = 7; for (const c of String(name || '?')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const hs = ['short', 'buzz', 'curly', 'bald', 'long', 'afro'], hc = ['black', 'brown', 'blonde', 'ginger', 'black', 'brown'];
    return { ...DEF, sk: h % 6, hs: hs[(h >> 3) % 6], hc: hc[(h >> 6) % 6], k1: (h >> 9) % 12, k2: [2, 3][(h >> 13) % 2], n: 1 + (h >> 14) % 30 };
  }
  const fix = l => ({ ...DEF, ...(l && typeof l === 'object' ? l : {}) });

  let uid = 0;
  // The avatar as an SVG. opt: {size, face: 1 looks right / -1 looks left, num: show the shirt number}
  function svg(look, opt) {
    const l = fix(look), o = opt || {}, s = o.size || 40, id = 'av' + (++uid), dir = o.face || 1;
    const skin = SKIN[l.sk] || SKIN[2], hc = HC[l.hc] || HC.black, k1 = KIT[l.k1] || KIT[4], k2 = KIT[l.k2] || KIT[2];
    const shirt = 'M6 104C8 84 22 75 37 72L50 80L63 72C78 75 92 84 94 104Z';
    // Shirt colours and pattern
    let fill = k1, pat = '', defs = '', num = k2;
    const band = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${k2}"/>`;
    switch (l.kp) {
      case 'stripes': pat = [20, 36, 52, 68].map(x => band(x, 60, 8, 50)).join(''); num = k1 === '#ffffff' ? '#111827' : '#ffffff'; break;
      case 'hoops': pat = [78, 90].map(y => band(0, y, 100, 6)).join(''); break;
      case 'half': pat = band(50, 60, 50, 50); num = '#ffffff'; break;
      case 'sash': pat = `<path d="M18 70L32 70L86 110L70 110Z" fill="${k2}"/>`; break;
      case 'pin': pat = [22, 30, 38, 46, 54, 62, 70, 78].map(x => band(x, 60, 1.6, 50)).join(''); break;
      case 'chevron': pat = `<path d="M10 82L50 98L90 82L90 89L50 105L10 89Z" fill="${k2}"/>`; break;
      case 'fade': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k1}"/><stop offset="1" stop-color="${k2}"/></linearGradient>`; fill = `url(#${id}f)`; num = '#ffffff'; break;
      case 'camo': fill = '#4d5b37'; pat = '<circle cx="28" cy="88" r="8" fill="#2f3a22"/><circle cx="62" cy="96" r="9" fill="#7a6a45"/><circle cx="76" cy="82" r="6" fill="#2f3a22"/><circle cx="44" cy="100" r="6" fill="#8b9a64"/>'; num = '#e8e2c9'; break;
      case 'neon': fill = '#0b0f17'; pat = '<path d="M14 92L40 82M60 82L86 92" stroke="#39ff88" stroke-width="2.5"/><path d="M37 72L50 80L63 72" stroke="#39ff88" stroke-width="2" fill="none"/>'; num = '#39ff88'; break;
      case 'lava': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0a05"/><stop offset="1" stop-color="#8a1c06"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<path d="M20 100L30 88L26 80M58 104L66 90L78 86M44 92L50 84" stroke="#ff8a1f" stroke-width="2" fill="none"/>'; num = '#ffb347'; break;
      case 'ice': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0f6ff"/><stop offset="1" stop-color="#6cc6f0"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<path d="M24 84L34 98M66 80L74 92M48 94L54 104" stroke="#ffffff" stroke-width="2"/>'; num = '#0b4a6b'; break;
      case 'gold': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#e2a81f"/><stop offset="1" stop-color="#a86d00"/></linearGradient>`; fill = `url(#${id}f)`; num = '#3b2500'; break;
      case 'galaxy': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset=".6" stop-color="#6d28d9"/><stop offset="1" stop-color="#db2777"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<circle cx="26" cy="90" r="1.2" fill="#fff"/><circle cx="70" cy="84" r="1" fill="#fff"/><circle cx="58" cy="100" r="1.4" fill="#fff"/><circle cx="36" cy="80" r=".9" fill="#fff"/><circle cx="80" cy="96" r="1" fill="#fff"/>'; num = '#ffffff'; break;
    }
    if (num === fill) num = fill === '#ffffff' ? '#111827' : '#ffffff';
    // Hair (drawn over the head)
    const H = {
      short: `<path d="M32 42C31 26 40 20 50 20C61 20 69 26 68 42C66 34 60 30 50 30C41 30 35 33 32 42Z" fill="${hc}"/>`,
      buzz: `<path d="M33 40C33 28 41 23 50 23C59 23 67 28 67 40C64 33 58 30 50 30C42 30 36 33 33 40Z" fill="${hc}" opacity=".85"/>`,
      curly: `<g fill="${hc}"><circle cx="36" cy="32" r="7"/><circle cx="45" cy="25" r="7"/><circle cx="55" cy="25" r="7"/><circle cx="64" cy="32" r="7"/><circle cx="50" cy="29" r="7"/></g>`,
      bald: '',
      long: `<path d="M31 46C29 24 40 19 50 19C60 19 71 24 69 46L70 66L63 64L64 40C60 32 40 32 36 40L37 64L30 66Z" fill="${hc}"/>`,
      afro: `<g fill="${hc}"><circle cx="50" cy="25" r="15"/><circle cx="35" cy="31" r="10"/><circle cx="65" cy="31" r="10"/><circle cx="40" cy="20" r="10"/><circle cx="60" cy="20" r="10"/></g>`,
      mohawk: `<path d="M45 34L47 12L53 12L55 34Z" fill="${hc}"/><path d="M33 40C34 32 38 29 44 28M67 40C66 32 62 29 56 28" stroke="${hc}" stroke-width="2" opacity=".5" fill="none"/>`,
      bun: `<circle cx="50" cy="14" r="7" fill="${hc}"/><path d="M32 42C31 26 40 20 50 20C61 20 69 26 68 42C66 34 60 30 50 30C41 30 35 33 32 42Z" fill="${hc}"/>`,
      spiky: `<path d="M32 40L34 26L40 30L42 18L48 27L52 15L56 27L61 18L63 30L68 26L68 40C64 33 58 31 50 31C42 31 36 33 32 40Z" fill="${hc}"/>`,
      braids: `<path d="M32 42C31 26 40 20 50 20C61 20 69 26 68 42C66 34 60 30 50 30C41 30 35 33 32 42Z" fill="${hc}"/><path d="M40 22L38 31M46 20L45 30M54 20L55 30M60 22L62 31" stroke="#000" stroke-opacity=".25" stroke-width="1.5"/><path d="M33 44L31 64M67 44L69 64" stroke="${hc}" stroke-width="4" stroke-linecap="round"/>`,
    }[l.hs] || '';
    // Accessories
    const A = {
      headband: `<path d="M32 36C38 32 62 32 68 36L68 40C62 36 38 36 32 40Z" fill="${k1 === '#ffffff' ? k2 : k1}"/>`,
      earring: '<circle cx="32" cy="52" r="1.8" fill="#ffd54a"/>',
      shades: '<rect x="36" y="40" width="12" height="7" rx="3" fill="#0b0f17"/><rect x="52" y="40" width="12" height="7" rx="3" fill="#0b0f17"/><path d="M48 42L52 42" stroke="#0b0f17" stroke-width="2"/><path d="M38 41.5L44 41.5" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>',
      chain: '<path d="M40 73C44 81 56 81 60 73" stroke="#ffd54a" stroke-width="2.2" fill="none"/><circle cx="50" cy="80" r="2.4" fill="#ffd54a"/>',
      crown: '<path d="M37 22L40 10L45 17L50 7L55 17L60 10L63 22Z" fill="#ffd54a" stroke="#b8860b" stroke-width="1"/><circle cx="50" cy="15" r="1.6" fill="#e63946"/>',
    }[l.ac] || '';
    const px = 1.3 * dir; // eyes look towards the opponent
    const neck = `<rect x="44" y="58" width="12" height="16" rx="4" fill="${skin}"/><path d="M44 66L50 70L56 66" fill="#000" opacity=".12"/>`;
    defs += `<radialGradient id="${id}h" cx=".42" cy=".38" r=".7"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>`;
    const head = `
      <circle cx="31.5" cy="47" r="4" fill="${skin}"/><circle cx="68.5" cy="47" r="4" fill="${skin}"/>
      <ellipse cx="50" cy="44" rx="18" ry="20" fill="${skin}"/><ellipse cx="50" cy="44" rx="18" ry="20" fill="url(#${id}h)"/>
      ${l.sk === 6 ? '<path d="M36 52L64 52" stroke="#7b8796" stroke-width="1.2"/><circle cx="50" cy="60" r="1.5" fill="#39ff88"/>' : ''}
      <g fill="#fff"><ellipse cx="43" cy="44" rx="3.2" ry="3.4"/><ellipse cx="57" cy="44" rx="3.2" ry="3.4"/></g>
      <g fill="#1b1b1f"><circle cx="${43 + px}" cy="44.3" r="2.1"/><circle cx="${57 + px}" cy="44.3" r="2.1"/></g>
      <g fill="#fff"><circle cx="${43.7 + px}" cy="43.4" r=".7"/><circle cx="${57.7 + px}" cy="43.4" r=".7"/></g>
      <path d="M39 38.5Q43 36.5 47 38M53 38Q57 36.5 61 38.5" stroke="${l.hs === 'bald' ? '#5b3a29' : hc}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <path d="M${45 + px} 54Q${50 + px} 57.5 ${55 + px} 54" stroke="#7a3b2e" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
    const face = neck + head;
    const body = `<path d="${shirt}" fill="${fill}"/><g clip-path="url(#${id}s)">${pat}</g>
      <path d="M38 72L50 81L62 72" stroke="${num}" stroke-opacity=".8" stroke-width="2.2" fill="none"/>`;
    const number = o.num !== false && s >= 44 ? `<text x="50" y="98" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="15" fill="${num}">${Math.max(0, Math.min(99, l.n | 0))}</text>` : '';
    // Frame around the avatar
    const FR = {
      silver: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f5f9"/><stop offset="1" stop-color="#7b8796"/></linearGradient>`,
      goldfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#e2a81f"/><stop offset="1" stop-color="#9a6200"/></linearGradient>`,
      neonfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#39ff88"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>`,
      fire: `<linearGradient id="${id}r" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd54a"/><stop offset=".5" stop-color="#ff7a1a"/><stop offset="1" stop-color="#e11d48"/></linearGradient>`,
      icefr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#38bdf8"/></linearGradient>`,
      diamond: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a5f3fc"/><stop offset=".35" stop-color="#ffffff"/><stop offset=".65" stop-color="#f0abfc"/><stop offset="1" stop-color="#93c5fd"/></linearGradient>`,
    }[l.fr];
    if (FR) defs += FR;
    const ring = FR ? `<circle cx="50" cy="50" r="47" fill="none" stroke="url(#${id}r)" stroke-width="${l.fr === 'diamond' || l.fr === 'fire' ? 5 : 4}"/>`
      + (l.fr === 'diamond' ? '<path d="M84 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/>' : '')
      + (l.fr === 'fire' ? '<path d="M18 86q-6-8 0-14q1 6 5 6q-4 4-5 8zM82 86q6-8 0-14q-1 6-5 6q4 4 5 8z" fill="#ff7a1a"/>' : '')
      : '';
    const flip = dir < 0 ? ' transform="translate(100 0) scale(-1 1)"' : '';
    // Full body (Dec 5): chibi footballer with a big head, kit, shorts, socks, boots and a ball. 2D with light shading.
    function full() {
      const W = s, Hh = Math.round(s * 1.6);
      const torso = 'M28 93Q50 85 72 93L74 124L26 124Z';
      const shorts = l.kp === 'gold' || l.kp === 'galaxy' || l.kp === 'neon' || l.kp === 'lava' ? '#111827' : (k2 === k1 ? '#ffffff' : k2);
      const sock = ['gold', 'galaxy', 'neon', 'lava', 'camo', 'ice'].includes(l.kp) ? (l.kp === 'ice' ? '#e0f6ff' : l.kp === 'camo' ? '#4d5b37' : '#111827') : k1;
      const fr = FR ? `url(#${id}r)` : 'rgba(100,239,176,.35)';
      // Kit pattern from the bust drawing, moved onto the body's shirt
      const shirtPat = `<g clip-path="url(#${id}t)"><rect x="20" y="80" width="60" height="50" fill="${fill}"/><g transform="translate(18 82) scale(.727 1.3) translate(-6 -72)">${pat}</g></g>`;
      const shade = `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>`;
      const limbs = `
        <path d="M24 108L21 121" stroke="${skin}" stroke-width="7" stroke-linecap="round"/><path d="M76 108L79 121" stroke="${skin}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="21" cy="122" r="4" fill="${skin}"/><circle cx="79" cy="122" r="4" fill="${skin}"/>
        <path d="M31 93L18 105L24 112L35 102Z" fill="${fill}"/><path d="M69 93L82 105L76 112L65 102Z" fill="${fill}"/>
        <path d="M31 93L18 105L24 112L35 102ZM69 93L82 105L76 112L65 102Z" fill="#000" opacity=".12"/>`;
      const legs = `
        <rect x="35" y="134" width="10" height="9" fill="${skin}"/><rect x="56" y="132" width="10" height="8" fill="${skin}"/>
        <rect x="35" y="142" width="10" height="12" rx="2" fill="${sock}"/><rect x="35" y="144" width="10" height="2" fill="${k2}" opacity=".9"/>
        <rect x="56" y="139" width="10" height="11" rx="2" fill="${sock}"/><rect x="56" y="141" width="10" height="2" fill="${k2}" opacity=".9"/>
        <path d="M34 152h11a4 4 0 0 1 4 4v1.5H32.5v-2a3.5 3.5 0 0 1 1.5-3.5z" fill="#f1f5f9"/><path d="M32.5 157.5H49" stroke="#0b0f17" stroke-width="1.6"/><path d="M36 154.5l5 0" stroke="${k1}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M55 148h11a4 4 0 0 1 4 4v1.5H53.5v-2a3.5 3.5 0 0 1 1.5-3.5z" fill="#f1f5f9"/><path d="M53.5 153.5H70" stroke="#0b0f17" stroke-width="1.6"/><path d="M57 150.5l5 0" stroke="${k1}" stroke-width="1.6" stroke-linecap="round"/>`;
      const ball = `<g transform="translate(73 150)"><circle r="8.5" fill="#fff"/><path d="M0-3.2L3 -1 2 2.6-2 2.6-3-1Z" fill="#1b1b1f"/><path d="M0-3.2V-8.3M3-1L8-2.6M2 2.6L5 6.8M-2 2.6L-5 6.8M-3-1L-8-2.6" stroke="#1b1b1f" stroke-width=".9"/><circle r="8.5" fill="url(#${id}b)"/></g>`;
      const shorty = `<path d="M28 122L72 122L74 136L53 136L50 129L47 136L26 136Z" fill="${shorts}"/><path d="M28 122L72 122L74 136L53 136L50 129L47 136L26 136Z" fill="url(#${id}g)"/>`;
      const numTxt = s >= 60 ? `<text x="50" y="117" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="14" fill="${num}" stroke="#000" stroke-opacity=".35" stroke-width="1.4" paint-order="stroke">${Math.max(0, Math.min(99, l.n | 0))}</text>` : '';
      const fdefs = defs + shade + `<radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient><clipPath id="${id}t"><path d="${torso}"/></clipPath>`;
      return `<svg class="avsvg avbody" viewBox="0 0 100 160" width="${W}" height="${Hh}" aria-hidden="true" style="border-radius:0;overflow:visible"><defs>${fdefs}</defs>
        <ellipse cx="50" cy="156" rx="30" ry="4.5" fill="none" stroke="${fr}" stroke-width="2.5"/><ellipse cx="50" cy="156" rx="26" ry="3" fill="#000" opacity=".3"/>
        <g${flip}>${legs}${shorty}<rect x="44.5" y="80" width="11" height="12" rx="3" fill="${skin}"/>${limbs}${shirtPat}<path d="${torso}" fill="url(#${id}g)"/>
        <path d="M41 89L50 97L59 89" stroke="${num}" stroke-opacity=".8" stroke-width="2.2" fill="none"/>${ball}
        <g transform="translate(50 55) scale(1.45) translate(-50 -44)">${head}${H}${A.replace(/<path d="M40 73[^>]*>|<circle cx="50" cy="80"[^>]*>/g, '')}</g>
        ${l.ac === 'chain' ? '<path d="M42 90C45 98 55 98 58 90" stroke="#ffd54a" stroke-width="2" fill="none"/><circle cx="50" cy="96.5" r="2.2" fill="#ffd54a"/>' : ''}</g>${numTxt}</svg>`;
    }
    if (o.full) return full();
    return `<svg class="avsvg fr-${E(l.fr)}" viewBox="0 0 100 100" width="${s}" height="${s}" aria-hidden="true"><defs><clipPath id="${id}c"><circle cx="50" cy="50" r="${FR ? 45 : 49}"/></clipPath><clipPath id="${id}s"><path d="${shirt}"/></clipPath>${defs}</defs>
      <g clip-path="url(#${id}c)"><rect width="100" height="100" fill="#1d3550"/><g${flip}>${body}${face}${H}${A}</g>${number}</g>${ring}</svg>`;
  }

  // ---------- My data (cached on this phone) ----------
  let data = null; // last answer from the shop
  const myLook = () => (data && data.look) || LS.get('fld.av', null) || fromName((me() || {}).name);
  const owned = () => new Set([...FREE, ...((data && data.own) || LS.get('fld.own', []))]);
  async function api(body) {
    const m = me() || {};
    const r = await fetch('/api/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'get', id: m.id, token: m.token, ...(body || {}) }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.error) { const e = new Error(b.error || 'Something went wrong.'); e.short = b.short; throw e; }
    data = b; LS.set('fld.av', b.look); LS.set('fld.own', b.own); LS.set('fld.coins', b.coins);
    return b;
  }
  const refresh = () => isIn() ? api().then(b => { card(); return b; }).catch(() => null) : Promise.resolve(null);
  const coinsTxt = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');

  // ---------- Styles ----------
  const css = document.createElement('style');
  css.textContent = `
.avsvg{display:block;border-radius:50%;flex:none}
.oav{padding:0;border:0;background:none;border-radius:50%;cursor:pointer;flex:none;line-height:0;-webkit-tap-highlight-color:transparent}
.oav:active{transform:scale(.92)}
.ohn{display:flex;align-items:center;justify-content:center;gap:6px;min-width:0}
.ohn small{min-width:0}
.ohn.r{flex-direction:row-reverse}
.av-fly{position:fixed;z-index:40;pointer-events:none}
.av-bub{position:fixed;z-index:41;pointer-events:none;background:var(--text);color:#08111e;border-radius:16px;padding:4px 10px;font-weight:800;font-size:1.25rem;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.4);animation:avbub 2.4s ease-out forwards;transform-origin:50% 100%}
.av-bub small{font-size:.8rem;margin-left:4px}
.av-bub:after{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:var(--text)}
@keyframes avbub{0%{opacity:0;transform:translate(-50%,6px) scale(.4)}12%{opacity:1;transform:translate(-50%,0) scale(1.08)}20%{transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px) scale(1)}}
.av-pop{position:fixed;z-index:45;background:var(--panel2);border:1px solid var(--line);border-radius:16px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);display:flex;flex-wrap:wrap;gap:4px;max-width:232px}
.av-pop button{width:44px;height:44px;border-radius:12px;border:0;background:var(--panel);font-size:1.4rem;cursor:pointer;color:inherit}
.av-pop button:active{transform:scale(.9)}
.av-pop .avshop{width:auto;flex:1 1 100%;height:34px;font-size:.85rem;font-weight:700;color:var(--accent)}
.av-card{flex-direction:column;align-items:center;text-align:center;gap:4px;padding:14px 18px;max-width:200px}
.av-card b{font-size:1rem}
.av-tag{display:inline-flex;align-items:center;gap:4px;font-size:.75rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--gold)}
.c-pump{animation:cpump .45s ease-in-out 3}@keyframes cpump{50%{transform:translateY(-18%) scale(1.06)}}
.c-shush{animation:cshush 1.6s ease-in-out}@keyframes cshush{20%,80%{transform:rotate(-10deg) scale(1.08)}}
.c-slide{animation:cslide 1.6s cubic-bezier(.2,.9,.3,1)}@keyframes cslide{0%{transform:translateX(-60%) rotate(-8deg)}60%{transform:translateX(10%) rotate(-12deg)}100%{transform:none}}
.c-robot{animation:crobot 1.6s steps(1)}@keyframes crobot{0%{transform:rotate(0)}20%{transform:rotate(-12deg)}40%{transform:rotate(12deg) translateY(-6%)}60%{transform:rotate(-12deg)}80%{transform:rotate(8deg) translateY(-6%)}}
.c-flip{animation:cflip 1.1s cubic-bezier(.3,.7,.4,1)}@keyframes cflip{40%{transform:translateY(-40%) rotate(-180deg)}80%{transform:translateY(0) rotate(-360deg)}100%{transform:rotate(-360deg)}}
.c-fireworks{animation:cpump .5s ease-in-out 3}
.c-lightning{animation:cshake .1s linear 10;filter:drop-shadow(0 0 10px #ffe14a)}@keyframes cshake{25%{transform:translate(3%,-2%)}75%{transform:translate(-3%,2%)}}
.av-spark{position:fixed;z-index:41;pointer-events:none;font-size:1.6rem;animation:avspark 1.3s ease-out forwards}
@keyframes avspark{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}20%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(1.2)}}
.av-win{display:flex;justify-content:center;line-height:0;margin-bottom:4px}
.fx-av{animation:fxin .5s .1s ease-out both;line-height:0}
.avcard{display:flex;align-items:center;gap:14px;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:12px 14px}
.avcard .avinfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.coinpill{display:inline-flex;align-items:center;gap:5px;padding:4px 11px;border-radius:999px;background:rgba(255,215,124,.13);color:var(--gold);font-weight:800;font-variant-numeric:tabular-nums;border:0;font-size:.95rem;cursor:pointer}
.lk-ov{position:fixed;inset:0;z-index:60;background:var(--bg);display:flex;flex-direction:column;overflow:hidden}
.lk-hd{display:flex;align-items:center;gap:6px;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 8px}
.lk-hd h2{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--display);font-size:1.6rem;text-transform:uppercase;margin:0;line-height:1}
.lk-x{flex:none;background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:7px 11px;color:inherit;font:inherit;font-weight:700;cursor:pointer}
.lk-gift{white-space:nowrap;background:var(--accent);color:var(--accent-ink);border:0;border-radius:999px;padding:5px 11px;font:inherit;font-weight:800;cursor:pointer;animation:lkg 1.6s ease-in-out infinite}@keyframes lkg{50%{transform:scale(1.06)}}
.lk-prev{display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 0 10px;background:radial-gradient(60% 90% at 50% 40%,rgba(100,239,176,.12),transparent)}
.lk-prev button{border:0;background:none;padding:0;cursor:pointer;line-height:0}
.lk-tabs{display:flex;gap:6px;overflow-x:auto;padding:0 16px 10px;scrollbar-width:none}.lk-tabs::-webkit-scrollbar{display:none}
.lk-tabs button{flex:none;padding:8px 13px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font:inherit;font-weight:700;font-size:.9rem;cursor:pointer}
.lk-tabs button[aria-pressed="true"]{background:var(--text);color:var(--bg);border-color:var(--text)}
.lk-body{flex:1;overflow-y:auto;padding:0 16px calc(24px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:14px}
.lk-body>.btn{flex:none}
.lk-body h4{margin:0;font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.lk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}
.lk-it{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px 7px;border-radius:14px;border:2px solid transparent;background:var(--panel);color:inherit;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;min-height:100px;justify-content:center}
.lk-it .em{font-size:2rem;line-height:1.2}
.lk-it.on{border-color:var(--accent)}
.lk-it.lock{color:var(--muted)}
.lk-it.lock .avsvg,.lk-it.lock .em{opacity:.55}
.lk-it .pr{font-size:.75rem;color:var(--gold);font-weight:800}
.lk-it.arm{border-color:var(--gold);background:rgba(255,215,124,.12)}
.lk-it.arm .pr{color:var(--bg);background:var(--gold);border-radius:999px;padding:1px 8px}
.lk-it.no{animation:cshake .08s linear 4}
.lk-sw{display:flex;flex-wrap:wrap;gap:8px}
.lk-sw button{width:38px;height:38px;border-radius:50%;border:3px solid var(--panel2);cursor:pointer;position:relative;padding:0}
.lk-sw button.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--bg) inset}
.lk-sw button i{position:absolute;bottom:-14px;left:50%;transform:translateX(-50%);font-style:normal;font-size:.62rem;color:var(--gold);font-weight:800;white-space:nowrap}
.lk-num{display:flex;align-items:center;gap:12px}
.lk-num button{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:inherit;font-size:1.3rem;cursor:pointer}
.lk-num b{font-family:var(--display);font-size:2.2rem;min-width:54px;text-align:center}
.lk-code{display:flex;gap:8px}.lk-code input{flex:1;min-width:0;text-transform:uppercase;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:inherit;font:inherit}.lk-code .btn{flex:none;width:auto;padding:12px 16px}
.lk-msg{min-height:1.2em;text-align:center;font-size:.85rem;font-weight:700}
.lk-log{display:flex;flex-direction:column;gap:2px;font-size:.85rem}
.lk-log div{display:flex;justify-content:space-between;color:var(--muted)}
.lk-log b{color:var(--gold);font-variant-numeric:tabular-nums}
.lk-log b.neg{color:var(--muted)}
@media (prefers-reduced-motion:reduce){.av-bub{animation:none;transform:translateX(-50%)}}`;
  document.head.appendChild(css);

  // ---------- Duel screen: who has which look ----------
  // side i -> look. Online: what the server keeps for that seat. Vs computer: mine and the computer's.
  function lookOfSide(i) {
    const S = St();
    try {
      if (S && S.mode === 'online' && S.online && S.online.state) {
        const p = S.online.state.players[i];
        if (i === S.online.slot) return (p && p.av) || myLook();
        return (p && p.av) || fromName(p && p.name);
      }
      if (S && S.mode === 'cpu') return i === 0 ? myLook() : CPU;
    } catch (e) {}
    return null;
  }
  // Small avatar for the duel header. left = your side (looks right), otherwise looks left.
  function chip(i, left) { const l = lookOfSide(i); return l ? `<button class="oav" data-av="${i}" aria-label="${left ? 'Emotes' : 'Opponent'}">${svg(l, { size: 28, face: left ? 1 : -1, num: false })}</button>` : ''; }

  const avEl = i => document.querySelector(`.oav[data-av="${i}"]`);
  function bubble(i, emote) {
    const el = avEl(i), sym = EMO[emote] || emote;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (!r.width) return false;
    const b = document.createElement('div'); b.className = 'av-bub';
    b.textContent = sym; if (EMO_TXT[emote]) { const s = document.createElement('small'); s.textContent = EMO_TXT[emote]; b.appendChild(s); }
    b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top - 44) + 'px';
    document.body.appendChild(b); setTimeout(() => b.remove(), 2400);
    flyCel(el, i, 'pump');
    return true;
  }
  // Play a celebration on a copy of the avatar at its place (the live screen redraws often)
  function flyCel(el, i, cel) {
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const f = document.createElement('div'); f.className = 'av-fly'; f.style.left = r.left + 'px'; f.style.top = r.top + 'px';
    const S = St(), left = S && ((S.mode === 'online' && S.online && S.online.slot === i) || (S.mode === 'cpu' && i === 0));
    f.innerHTML = svg(lookOfSide(i) || DEF, { size: r.width, face: left ? 1 : -1, num: false });
    document.body.appendChild(f);
    const svgEl = f.firstElementChild; if (svgEl) svgEl.classList.add('c-' + cel);
    el.style.visibility = 'hidden';
    setTimeout(() => { f.remove(); el.style.visibility = ''; }, 1700);
  }
  function sparks(el, cel) {
    const r = el.getBoundingClientRect(), sym = CEL[cel] || '✨';
    const n = cel === 'fireworks' ? 9 : cel === 'lightning' ? 6 : 4;
    for (let k = 0; k < n; k++) {
      const s = document.createElement('i'); s.className = 'av-spark'; s.textContent = cel === 'fireworks' ? ['🎆', '✨', '🎇'][k % 3] : sym;
      const a = (k / n) * Math.PI * 2, d = r.width * .9;
      s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px';
      s.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px'); s.style.setProperty('--dy', Math.round(Math.sin(a) * d) + 'px');
      s.style.animationDelay = (k * 60) + 'ms';
      document.body.appendChild(s); setTimeout(() => s.remove(), 1600);
    }
  }
  // Big avatar for the goal animation: the side that scored celebrates
  function goalAv(i, left) {
    const l = lookOfSide(i); if (!l) return null;
    const d = document.createElement('div'); d.className = 'fx-av';
    d.innerHTML = svg(l, { size: 84, face: left ? 1 : -1, full: true });
    const cel = fix(l).cel;
    setTimeout(() => { const s = d.firstElementChild; if (s) s.classList.add('c-' + cel); sparks(d, cel); }, 350);
    return d;
  }
  function celebrateSide(i) { const el = avEl(i), l = lookOfSide(i); if (el && l) { flyCel(el, i, fix(l).cel); } }

  function closePop() { document.querySelectorAll('.av-pop').forEach(x => x.remove()); document.removeEventListener('pointerdown', outside, true); }
  function outside(ev) { if (!ev.target.closest('.av-pop')) closePop(); }
  function popAt(el, html, cls) {
    closePop();
    const r = el.getBoundingClientRect(), p = document.createElement('div');
    p.className = 'av-pop ' + (cls || ''); p.innerHTML = html; document.body.appendChild(p);
    const w = p.offsetWidth;
    p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    p.style.top = (r.bottom + 8) + 'px';
    setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
    return p;
  }
  // Tap an avatar on the duel screen: yours = emote tray, theirs = their look
  document.addEventListener('click', ev => {
    const b = ev.target.closest('.oav[data-av]'); if (!b) return;
    const S = St(), i = Number(b.dataset.av);
    const mine = S && !S.watch && ((S.mode === 'online' && S.online && S.online.slot === i) || (S.mode === 'cpu' && i === 0));
    if (mine) {
      const own = owned(), list = Object.keys(EMO).filter(x => own.has(x));
      const p = popAt(b, list.map(x => `<button data-emo="${x}" aria-label="${E(T(NAMES[x]))}">${EMO[x]}</button>`).join('') + (isIn() ? '<button class="avshop">More emotes</button>' : ''));
      p.onclick = e2 => {
        const t = e2.target.closest('button'); if (!t) return;
        if (t.classList.contains('avshop')) { closePop(); open('emote'); return; }
        closePop(); sendEmote(i, t.dataset.emo);
      };
    } else {
      const l = fix(lookOfSide(i)), nm = (APP().pname ? APP().pname(i) : '');
      popAt(b, `${svg(l, { size: 80, face: -1, full: true })}<b data-noi18n>${E(nm)}</b><span class="av-tag">${BADGE[l.bd] || ''} ${E(T(NAMES[l.bd] || ''))}</span>`, 'av-card');
    }
  });
  let lastEmote = 0;
  async function sendEmote(i, em) {
    const S = St();
    if (Date.now() - lastEmote < 1500) return; lastEmote = Date.now();
    bubble(i, em); try { APP().buzz && APP().buzz(15); } catch (e) {}
    if (S.mode === 'online') {
      try { await APP().onlinePost({ action: 'say', em }); } catch (e) { APP().toast && APP().toast(e.message); }
    } else if (S.mode === 'cpu' && Math.random() < .5) {
      // The computer answers sometimes
      setTimeout(() => bubble(1, ['gg', 'lol', 'cool', 'sleep', 'king'][Math.floor(Math.random() * 5)]), 1400);
    }
  }
  // An emote from the other player arrived (index.html calls this from the chat). False = not on the duel screen.
  const incoming = m => !!(m && m.em && bubble(m.s, m.em));

  // ---------- Profile card ----------
  function card() {
    const el = document.getElementById('avcard'); if (!el) return;
    if (!isIn()) { el.innerHTML = ''; el.className = ''; return; }
    const l = fix(myLook()), c = data ? data.coins : LS.get('fld.coins', null);
    el.className = 'avcard';
    el.innerHTML = `<button class="oav" id="avme" aria-label="Locker">${svg(l, { size: 76 })}</button>
      <div class="avinfo"><span class="av-tag">${BADGE[l.bd] || ''} ${E(T(NAMES[l.bd] || ''))}</span>
      <button class="coinpill" id="avcoins">🪙 <span data-noi18n>${c == null ? '…' : coinsTxt(c)}</span></button>
      <button class="btn ghost" id="avopen" style="padding:9px 14px;flex:none">${T('Avatar & shop')}</button></div>`;
    el.querySelector('#avme').onclick = () => open();
    el.querySelector('#avopen').onclick = () => open();
    el.querySelector('#avcoins').onclick = howToEarn;
  }
  function howToEarn() { const p = (data && data.pay) || { finish: 20, win: 30, daily: 10 }; APP().toast && APP().toast(`🪙 +${p.finish} ${T('per online duel')} · +${p.win} ${T('for a win')} · +${p.daily} ${T('daily bonus')}`); }

  // ---------- Locker / shop ----------
  const TABS = [['face', 'Face'], ['kit', 'Kit'], ['frame', 'Frames'], ['badge', 'Badges'], ['cel', 'Celebrations'], ['emote', 'Emotes'], ['coins', 'Coins']];
  let tab = 'face', arm = null, draft = null, saveT = null, msg = '';
  function priceOf(id) { const it = data && data.catalog.find(x => x.id === id); return it ? it.price : 0; }
  function open(t) {
    if (!isIn()) { if (APP().needAccount) APP().needAccount(() => open(t)); return; }
    tab = t || tab; arm = null; msg = ''; closeLocker(); closePop();
    const ov = document.createElement('div'); ov.className = 'lk-ov'; ov.id = 'lk-ov'; ov.setAttribute('role', 'dialog');
    document.body.appendChild(ov);
    draft = fix(myLook()); draw();
    api().then(b => { draft = fix(b.look); if (b.welcome) msg = '🎁 +' + b.pay.welcome + ' ' + T('welcome coins'); draw(); }).catch(e => { msg = e.message; draw(); });
  }
  function closeLocker() { const o = document.getElementById('lk-ov'); if (o) o.remove(); if (saveT) { clearTimeout(saveT); saveT = null; save(); } card(); }
  function save() { if (!data) return; api({ action: 'look', look: draft }).then(() => card()).catch(() => {}); }
  function setLook(k, v) { draft = { ...draft, [k]: v }; if (saveT) clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; save(); }, 700); draw(); }

  function tile(id, inner, field) {
    const own = owned(), has = own.has(id), on = field && draft[field] === id, pr = priceOf(id);
    return `<button class="lk-it ${on ? 'on' : ''} ${has ? '' : 'lock'} ${arm === id ? 'arm' : ''}" data-it="${id}" data-f="${field || ''}">${inner}<span>${E(T(NAMES[id] || id))}</span>${has ? '' : `<span class="pr" data-noi18n>${arm === id ? T('Buy') + ' · ' : '🪙 '}${coinsTxt(pr)}</span>`}</button>`;
  }
  const ids = type => data ? data.catalog.filter(x => x.type === type).map(x => x.id) : [];
  const mini = (patch, size) => svg({ ...draft, ...patch }, { size: size || 56, num: false });
  function sw(field, list, colour) {
    return `<div class="lk-sw">${list.map((c, n) => { const v = colour ? n : c, has = colour || owned().has(c), pr = colour ? 0 : priceOf(c);
      return `<button class="${draft[field] === v ? 'on' : ''} ${arm === c ? 'arm' : ''}" style="background:${colour ? c : HC[c]}" data-sw="${field}" data-v="${v}" aria-label="${E(T(NAMES[c] || ('Colour ' + (n + 1))))}">${has ? '' : `<i data-noi18n>${arm === c ? T('Buy') : '🪙' + pr}</i>`}</button>`; }).join('')}</div>`;
  }
  function body() {
    if (!data) return '<p class="muted" style="text-align:center">…</p>';
    if (tab === 'face') return `<h4>Skin</h4>${sw('sk', SKIN.slice(0, 6), true)}
      <h4>Hair</h4><div class="lk-grid">${ids('hair').map(id => tile(id, mini({ hs: id }), 'hs')).join('')}</div>
      <h4>Hair colour</h4>${sw('hc', ids('hc'))}
      <h4>Extras</h4><div class="lk-grid">${ids('acc').map(id => tile(id, mini({ ac: id }), 'ac')).join('')}</div>`;
    if (tab === 'kit') return `<h4>Kit</h4><div class="lk-grid">${ids('kit').map(id => tile(id, svg({ ...draft, kp: id }, { size: 56 }), 'kp')).join('')}</div>
      <h4>Main colour</h4>${sw('k1', KIT, true)}<h4>Second colour</h4>${sw('k2', KIT, true)}
      <h4>Number</h4><div class="lk-num"><button data-num="-1" aria-label="−">−</button><b data-noi18n>${draft.n}</b><button data-num="1" aria-label="+">+</button></div>`;
    if (tab === 'frame') return `<div class="lk-grid">${ids('frame').map(id => tile(id, mini({ fr: id }), 'fr')).join('')}</div>`;
    if (tab === 'badge') return `<div class="lk-grid">${ids('badge').map(id => tile(id, `<span class="em">${BADGE[id]}</span>`, 'bd')).join('')}</div>`;
    if (tab === 'cel') return `<div class="lk-grid">${ids('cel').map(id => tile(id, `<span class="em">${CEL[id]}</span>`, 'cel')).join('')}</div>`;
    if (tab === 'emote') return `<div class="lk-grid">${ids('emote').map(id => tile(id, `<span class="em">${EMO[id]}</span>`, '')).join('')}</div>`;
    // Coins: earn, buy (only once Apple purchases are on), history
    const p = data.pay;
    return `<div class="lk-log"><div><span>${T('Every online duel')}</span><b>+${p.finish}</b></div><div><span>${T('Win bonus')}</span><b>+${p.win}</b></div><div><span>${T('Draw bonus')}</span><b>+${p.draw}</b></div><div><span>${T('Daily bonus')}</span><b>+${p.daily}</b></div></div>
      <h4>${T('Add coins')}</h4>
      ${data.iap && window.NATIVE && NATIVE.buyCoins ? `<div class="lk-grid">${data.packs.map(x => `<button class="lk-it" data-pack="${x.id}"><span class="em">🪙</span><span data-noi18n>${coinsTxt(x.coins)}</span></button>`).join('')}</div>`
        : `<button class="btn ghost" disabled>🪙 ${T('Buy coins')} · ${T('Coming soon')}</button>`}
      <div class="lk-code"><input id="lk-code" placeholder="COIN-XXXX-XXXX" autocomplete="off" autocapitalize="characters" maxlength="20"><button class="btn" id="lk-use">${T('Use')}</button></div>
      ${data.canTest ? '<button class="btn ghost" id="lk-test">+1000 test coins</button>' : ''}
      ${data.log.length ? `<h4>${T('History')}</h4><div class="lk-log">${data.log.map(x => `<div><span>${E(why(x.why))}</span><b class="${x.n < 0 ? 'neg' : ''}" data-noi18n>${x.n > 0 ? '+' : '−'}${coinsTxt(Math.abs(x.n))}</b></div>`).join('')}</div>` : ''}`;
  }
  function why(w) {
    w = String(w || '');
    if (w.startsWith('shop:')) return T(NAMES[w.slice(5)] || 'Shop');
    if (w.startsWith('duel:')) return T('Online duel');
    if (w.startsWith('apple:')) return T('Coins bought');
    return T({ welcome: 'Welcome gift', daily: 'Daily bonus', test: 'Test coins', code: 'Coin code' }[w] || w.replace(/^\w+:/, '') || 'Coins');
  }
  function draw() {
    const ov = document.getElementById('lk-ov'); if (!ov) return;
    const sc = ov.querySelector('.lk-body') ? ov.querySelector('.lk-body').scrollTop : 0;
    ov.innerHTML = `<div class="lk-hd"><h2>${T('Locker')}</h2>${data && data.daily ? `<button class="lk-gift" id="lk-gift">🎁 +${data.dailyN}</button>` : ''}<button class="coinpill" id="lk-coins" aria-label="${E(T('Add coins'))}">🪙 <span data-noi18n>${data ? coinsTxt(data.coins) : '…'}</span> ＋</button><button class="lk-x" id="lk-close">${T('Close')}</button></div>
      <div class="lk-prev"><button id="lk-av" aria-label="${E(T('Celebrate'))}">${svg(draft, { size: 128, full: true })}</button><span class="av-tag">${BADGE[draft.bd] || ''} ${E(T(NAMES[draft.bd] || ''))}</span></div>
      <div class="lk-msg" id="lk-msg">${E(msg)}</div>
      <div class="lk-tabs">${TABS.map(([k, t]) => `<button aria-pressed="${tab === k}" data-tab="${k}">${T(t)}</button>`).join('')}</div>
      <div class="lk-body">${body()}</div>`;
    ov.querySelector('.lk-body').scrollTop = sc;
    ov.querySelector('#lk-close').onclick = closeLocker;
    ov.querySelector('#lk-coins').onclick = () => { tab = 'coins'; draw(); };
    const g = ov.querySelector('#lk-gift'); if (g) g.onclick = () => run({ action: 'daily' }, '🎁 +' + data.dailyN);
    const u = ov.querySelector('#lk-use'); if (u) u.onclick = () => { const c = ov.querySelector('#lk-code').value.trim(); if (c) run({ action: 'redeem', code: c }, '🎉 +' + coinsTxt(100000)); };
    const t = ov.querySelector('#lk-test'); if (t) t.onclick = () => run({ action: 'test' }, '+1000');
    ov.querySelector('#lk-av').onclick = () => celebratePreview(ov.querySelector('#lk-av'), draft.cel);
    ov.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; arm = null; msg = ''; draw(); ov.querySelector('.lk-body').scrollTop = 0; });
    ov.querySelectorAll('[data-num]').forEach(b => b.onclick = () => setLook('n', (draft.n + Number(b.dataset.num) + 100) % 100));
    ov.querySelectorAll('[data-pack]').forEach(b => b.onclick = async () => {
      try { const jws = await NATIVE.buyCoins(b.dataset.pack); if (jws) run({ action: 'iap', product: b.dataset.pack, jws }, '🪙'); } catch (e) { msg = e.message || ''; draw(); }
    });
    ov.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => {
      const f = b.dataset.sw, v = f === 'hc' ? b.dataset.v : Number(b.dataset.v);
      if (f === 'hc' && !owned().has(v)) return buyOrArm(v, f);
      setLook(f, v);
    });
    ov.querySelectorAll('[data-it]').forEach(b => b.onclick = () => {
      const id = b.dataset.it, f = b.dataset.f;
      if (!owned().has(id)) return buyOrArm(id, f, b);
      arm = null;
      if (f === 'cel') { setLook(f, id); celebratePreview(ov.querySelector('#lk-av'), id); return; }
      if (!f) { previewEmote(id); return; }
      setLook(f, id);
    });
  }
  function celebratePreview(el, cel) { const s = el.firstElementChild; if (!s) return; s.classList.remove(...[...s.classList].filter(c => c.startsWith('c-'))); void s.getBoundingClientRect(); s.classList.add('c-' + cel); sparks(el, cel); setTimeout(() => s.classList.remove('c-' + cel), 1700); }
  function previewEmote(id) {
    const el = document.getElementById('lk-av'); if (!el) return;
    const r = el.getBoundingClientRect(), b = document.createElement('div'); b.className = 'av-bub';
    b.textContent = EMO[id]; if (EMO_TXT[id]) { const s = document.createElement('small'); s.textContent = EMO_TXT[id]; b.appendChild(s); }
    b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top - 30) + 'px'; document.body.appendChild(b); setTimeout(() => b.remove(), 2400);
  }
  // First tap on a locked item: show "Buy · price". Second tap: buy it and put it on.
  async function buyOrArm(id, field, el) {
    if (arm !== id) { arm = id; msg = ''; draw(); if (!field) previewEmote(id); return; }
    arm = null;
    if (data && data.coins < priceOf(id)) { msg = T('Not enough coins yet.'); draw(); const t = document.querySelector(`[data-it="${id}"]`); if (t) t.classList.add('no'); return; }
    try {
      await api({ action: 'buy', item: id }); msg = '✓ ' + T(NAMES[id] || id);
      try { APP().buzz && APP().buzz([30, 40, 60]); APP().sfx && APP().sfx('power'); } catch (e) {}
      if (field) { setLook(field, id); if (field === 'cel') celebratePreview(document.getElementById('lk-av'), id); } else { draw(); previewEmote(id); }
    } catch (e) { msg = e.message; draw(); }
  }
  async function run(body, ok) { try { await api(body); msg = ok; } catch (e) { msg = e.message; } draw(); }

  // What an online duel pays this player (same rule as the server), for the result screen
  function duelPay(mine, theirs) { const p = (data && data.pay) || { finish: 20, win: 30, draw: 10 }; return p.finish + (mine > theirs ? p.win : mine === theirs ? p.draw : 0); }

  // Result screen (Dec 5): the winner, full body, plays their celebration
  function winner(i, left) {
    const l = lookOfSide(i); if (!l) return '';
    return `<div class="av-win" data-cel="${E(fix(l).cel)}">${svg(l, { size: 120, face: left ? 1 : -1, full: true })}</div>`;
  }
  function playWinner() {
    const d = document.querySelector('.av-win'); if (!d || d.dataset.done) return; d.dataset.done = '1';
    setTimeout(() => { const s = d.firstElementChild; if (s) { s.classList.add('c-' + d.dataset.cel); sparks(d, d.dataset.cel); } }, 300);
  }
  window.FLDAvatar = { winner, playWinner, svg, chip, lookOfSide, myLook, fromName, open, card, refresh, incoming, celebrateSide, goalAv, duelPay, CPU };
})();
