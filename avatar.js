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
  const HC = { black: '#1b1b1f', brown: '#5b3a29', blonde: '#e2b65f', ginger: '#c2552b', grey: '#a3a3a3', platinum: '#eef2f7', pink: '#f472b6', blue: '#3b82f6', green: '#22c55e', purple: '#8b5cf6', red: '#dc2626', teal: '#14b8a6', white: '#f8fafc', goldh: '#f5c542', mint: '#6ee7b7', coral: '#fb7185', lilac: '#c4b5fd', navy: '#1e3a8a', copper: '#b45309', lime: '#a3e635', sky: '#7dd3fc', peach: '#fdba74' };
  const BOOT = ['#f1f5f9', '#111827', '#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#ec4899'];
  const DEF = { fm: 0, bt: 0, sk: 2, hs: 'short', hc: 'black', kp: 'plain', k1: 4, k2: 2, n: 10, ac: 'none', hd: 'none', ey: 'none', nk: 'none', of: 'nofit', fr: 'nofr', bd: 'rookie', cel: 'pump', ob: 'noob', em: '' };
  const CPU = { sk: 6, hs: 'bald', hc: 'grey', kp: 'neon', k1: 3, k2: 8, n: 0, ey: 'shades', hd: 'antenna', fr: 'neonfr', bd: 'tactician', cel: 'robot' };
  // Everybody starts with the same neutral character in a plain shirt (Dec 26, Lukas: no more choice of 4 characters).
  // Only the shirt colour is drawn at random, so two new players don't look identical. White shirts get blue shorts.
  function starter() { const k1 = Math.floor(Math.random() * KIT.length); return { ...DEF, k1, k2: k1 === 2 ? 1 : 2 }; }
  // First time on this phone, also through a friend's invite link: kept here, and given to the account when it is created
  if (!LS.get('fld.av', null) && !LS.get('fld.introLook', null) && !me() && !LS.get('fld.onboarded', 0) && !LS.get('fld.intro', 0)) { const l = starter(); LS.set('fld.av', l); LS.set('fld.introLook', l); }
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
    // Dec 6: pack items
    checker: 'Checkers', retro: 'Retro', dots: 'Polka dots', sunset: 'Sunset', ocean: 'Ocean', zebra: 'Zebra', toxic: 'Toxic', carbon: 'Carbon', tiger: 'Tiger', marble: 'Marble', holo: 'Hologram', aurora: 'Aurora',
    flattop: 'Flat top', quiff: 'Quiff', purple: 'Purple', red: 'Red', teal: 'Teal', white: 'White', goldh: 'Golden',
    cap: 'Cap', visor: 'Sport visor', horns: 'Horns', halo: 'Halo',
    noob: 'Empty hands', flag: 'Flag', scarf: 'Scarf', foam: 'Foam hand', balloon: 'Balloon', whistle: 'Whistle', bucket: 'Popcorn', bottle: 'Water bottle',
    mega: 'Megaphone', drum: 'Drum', camera: 'Camera', horn: 'Horn', pizza: 'Pizza', guitar: 'Guitar', duck: 'Rubber duck',
    flare: 'Flare', goldboot: 'Golden boot', sparkler: 'Sparkler', orb: 'Crystal ball', trophy: 'Trophy', goldball: 'Golden ball', wand: 'Magic wand', comet: 'Comet ball',
    emerald: 'Emerald', ruby: 'Ruby', shadow: 'Shadow', plasma: 'Plasma', rainbow: 'Rainbow',
    star: 'Rising star', rocketb: 'Rocket', ghostb: 'Ghost', beast: 'Beast', goatb: 'G.O.A.T.',
    heart: 'Giant heart', spin: 'Tornado', rocketc: 'Lift-off', dragon: 'Dragon',
    ghost: 'Ghost', skull: 'Dead', rocket: 'Rocket', alien: 'Alien', crystal: 'Prophecy',
    // Dec 7: 💎 gem exclusives
    royal: 'Royal', prism: 'Prism', gemfr: 'Gem', jewel: 'Jewel', starry: 'Starstruck', mind: 'Mind blown',
    // Dec 16: more common items
    mint: 'Mint', coral: 'Coral', lilac: 'Lilac', navy: 'Navy', copper: 'Copper', lime: 'Lime', sky: 'Sky blue', peach: 'Peach',
    copperfr: 'Copper', mintfr: 'Mint', skyfr: 'Sky', rosefr: 'Rose',
    bench: 'Bench warmer', earlyb: 'Early bird', owl: 'Night owl', pundit: 'Pundit', ultra: 'Ultra', nerd: 'Stat nerd', lucky: 'Lucky', grinder: 'Grinder',
    // Dec 16: cheeky emotes
    easy: 'Too easy', hear: "Can't hear you", chicken: 'Chicken', spit: 'Ptooey', baby: 'Cry baby', loser: 'Loser', splits: 'Splits', shake: 'Shake it',
    // Dec 20: hair
    pony: 'Ponytail', pigtails: 'Pigtails', dreads: 'Dreads', curtains: 'Curtains', topknot: 'Top knot', slick: 'Slicked back', puffs: 'Puffs', mullet: 'Mullet', bowl: 'Bowl cut', wild: 'Wild', spacebun: 'Space buns', emo: 'Emo fringe', pompa: 'Pompadour', punk: 'Punk spikes', beehive: 'Beehive',
    // headwear, glasses, jewellery
    beanie: 'Beanie', backcap: 'Backwards cap', buckethat: 'Bucket hat', santahat: 'Santa hat', phones: 'Headphones', tophat: 'Top hat', chef: 'Chef hat', party: 'Party hat', catear: 'Cat ears', flowers: 'Flower crown',
    cowboy: 'Cowboy hat', viking: 'Viking helmet', pirhat: 'Pirate hat', bunnyear: 'Bunny ears', propel: 'Propeller cap', antenna: 'Antennae', wizard: 'Wizard hat', cone: 'Traffic cone', chickhat: 'Pet chicken', unicorn: 'Unicorn horn',
    round: 'Round glasses', nerdgl: 'Nerd glasses', goggles: 'Ski goggles', gl3d: '3D glasses', patch: 'Eye patch', mask: 'Hero mask', heartgl: 'Heart glasses', stargl: 'Star glasses', monocle: 'Monocle', pixel: 'Pixel shades', cyber: 'Cyber visor', googly: 'Googly eyes', laser: 'Laser eyes',
    pearls: 'Pearls', bowtie: 'Bow tie', cuban: 'Big gold chain', dogtag: 'Dog tag', puka: 'Shell necklace', hoopear: 'Hoop earrings', medal: 'Medal', grillz: 'Gold grills', watch: 'Gold watch', studs: 'Diamond studs', icechain: 'Iced chain', bling: 'Dollar chain',
    // costumes
    nofit: 'My kit', tracksuit: 'Tracksuit', hawaii: 'Holiday shirt', pyjama: 'Pyjamas', tux: 'Tuxedo', ninja: 'Ninja', santa: 'Santa suit', astro: 'Astronaut', sheet: 'Ghost sheet', overalls: 'Dungarees', racer: 'Racing suit',
    gown: 'Ball gown', tutu: 'Tutu', mummy: 'Mummy', clownsuit: 'Clown', pirate: 'Pirate captain', bunny: 'Bunny suit', shark: 'Shark suit', hotdog: 'Hot dog', hero: 'Superhero', disco: 'Disco suit', robotsuit: 'Robot', knight: 'Knight',
    dino: 'Dino suit', banana: 'Banana', kingrobe: "King's robe", general: 'The General',
    // Dec 21: one-of-a-kind costumes and crazy objects
    goldwar: 'Super Warrior', popstar: 'Pop Superstar', darklord: 'Dark Overlord', genie: 'Genie', samurai: 'Samurai', ghostpir: 'Ghost pirate', vikingw: 'Viking chief', ufo: 'Alien in a UFO', neonbot: 'Neon cyborg', cactus: 'Cactus', snowman: 'Snowman', golem: 'Lava golem', jelly: 'Jellyfish', phoenix: 'Phoenix',
    surfb: 'Surfboard', realball: 'Match ball', watergun: 'Water pistol', bigpizza: 'Spinning pizza', fishy: 'Slapping fish', umbrella: 'Flying umbrella', skate: 'Skateboard', yoyo: 'Yo-yo', bubbleg: 'Bubble wand', icecream: 'Ice cream', boomer: 'Boomerang', lasso: 'Lasso', jugballs: 'Juggling balls', cards: 'Magic cards', drone: 'Drone', boombox: 'Boombox', cloudpet: 'Pet cloud', carpet: 'Flying carpet', babydrag: 'Baby dragon', blackhole: 'Pocket black hole', popsnake: 'Joke snake can', rubchick: 'Rubber chicken',
    // frames, badges, celebrations, emotes
    heartsfr: 'Hearts', bubblefr: 'Bubbles', starsfr: 'Stars', laurel: 'Laurel', boltfr: 'Thunder', cashfr: 'Cash',
    bruh: 'Bruh', npc: 'NPC', nocap: 'No cap', tryhard: 'Tryhard', cooked: 'Cooked', sigma: 'Sigma', aura: '+1000 Aura', lagking: 'Lag king', ratio: 'Ratio', delulu: 'Delulu', glazer: 'Glazer', mammamia: 'Mamma mia',
    rizz: 'Rizz king', maincha: 'Main character', pizzag: 'Pizza keeper', tortel: 'Turbo Tortellini', squalo: 'Squalo Spaghetto', bandito: 'Banana Bandito', croco: 'Croco Turbo', six7: '67 Master',
    cradle: 'Rock the baby', boxer: 'Boxer', phone: 'Call me', salsa: 'Salsa', plane: 'Airplane', airgtr: 'Guitar solo', surf: 'Crowd surf', heli: 'Windmill',
    salute: 'Salute', shrug: 'Whatever', think: 'Hmm', facepalm: 'Facepalm', bow: 'Bow', kiss: 'Kiss', flex: 'Flex', scared: 'Scared', dab: 'Dab', rage: 'Rage', sus: 'Sus', swing: 'Swing it', cook: 'Let him cook', sx7: '6-7', rain: 'Make it rain', micdrop: 'Mic drop', sign67: '67 sign', moonwalk: 'Moonwalk',
    // Dec 22: 8 objects, 7 characters, 3 celebrations, 7 teasing emotes (drawn in avatar3d-extra.js)
    candyfl: 'Candyfloss', claw: 'Claw machine', octopus: 'Juggling octopus', toaster: 'Toaster', discoball: 'Disco ball', dancact: 'Dancing cactus', stadium: 'Mini stadium', minigal: 'Mini galaxy',
    conductor: 'The Grand Maestro', diver: 'The Diver', mrvar: 'Mister VAR', furycoach: 'The Furious Coach', cyborg: 'The Cyborg Striker', sandking: 'The Sandpit King', grandpa: 'Grandpa Golden Ball',
    // Dec 27: 8 female characters (drawn in avatar3d-fem.js), 3 free hair styles
    tubmaid: 'Bathtub Mermaid', gorgon: 'The Gorgon', matryosh: 'Russian Doll', turbogran: 'Turbo Granny', cornwitch: 'The Corner Witch', weathgirl: 'Miss Weather', moonlady: 'Lady Moon', chessq: 'The Chess Queen',
    hpony: 'High ponytail', bobcut: 'Bob with fringe', wavy: 'Wavy',
    // Looks of the premium season pass (avatar3d-star.js)
    aurofox: 'The Aurora Fox', igloo: 'Walking Igloo', harlek: 'Four-Faced Harlequin', pinata: 'The Piñata', colospring: 'The Spring Colossus', flowerpot: 'The Flower Pot',
    crstream: 'The Streamer', crvlog: 'The Vlogger', crmic: 'The Commentator',
    // January 2027: 9 characters, 9 objects (drawn in avatar3d-jan.js)
    turfman: 'The Turf Master', snowglob: 'Snow Globe', vendmac: 'Vending Machine', bumble: 'Captain Bumble', windup: 'Wind-up Toy', lightho: 'The Lighthouse', statue: 'Stadium Statue', sixarms: 'Six-Armed Keeper', maki: 'Runaway Maki',
    lavalamp: 'Lava lamp', kite: 'Stunt kite', fishbowl: 'Goldfish bowl', cuckoo: 'Cuckoo clock', chamel: 'Chameleon', gumball: 'Gumball machine', volcano: 'Pocket volcano', fireflies: 'Jar of fireflies', flytrain: 'Flying toy train',
    nightowl: 'Stadium owl', floodlt: 'Floodlight', moonstr: 'Moon on a string',
    failflip: 'Failed flip', nap: 'Pitch nap', crowdpic: 'Photo with the crowd',
    donewt: 'Done already?', slowclap: 'Slow clap', snooze: 'So boring…', tissue: 'Need a tissue?', cinema: 'What a movie', tomorrow: 'Come back tomorrow', magnify: "Where's your score?", groove: 'Bench groove',
  };
  const EMO = { hi: '👋', gg: '🤝', lol: '😂', hot: '🔥', cool: '😎', cold: '🥶', shh: '🤫', sleep: '💤', cry: '😭', called: '🎯', brick: '🧱', popcorn: '🍿', clown: '🤡', king: '👑', goat: '🐐', ghost: '👻', skull: '💀', rocket: '🚀', alien: '👽', crystal: '🔮', starry: '🤩', mind: '🤯',
    easy: '🥱', hear: '👂', chicken: '🐔', spit: '💦', baby: '🍼', loser: '🫵', splits: '🤸', shake: '🕺',
    salute: '🫡', shrug: '🤷', think: '🤔', facepalm: '🤦', bow: '🙇', kiss: '😘', flex: '💪', scared: '😱', dab: '🙆', rage: '😡', sus: '🤨', swing: '💃', cook: '🧑‍🍳', sx7: '🤲', rain: '💸', micdrop: '🎤', sign67: '🪧', moonwalk: '🌙',
    donewt: '⌚', slowclap: '👏', snooze: '😪', tissue: '🤧', cinema: '🎬', tomorrow: '🚪', magnify: '🔍', groove: '🪩' };
  const EMO_TXT = { gg: 'GG', called: 'Called it', easy: 'EZ', loser: 'L', sx7: '6-7', sign67: '67' };
  // Dec 16: each emote makes its own little sound (Settings > Sound effects / Mute all turn it off)
  const emoSound = id => { try { window.FLDSettings && FLDSettings.sfx('em_' + id); } catch (e) {} };
  const BADGE = { rookie: '🌱', playmaker: '🎯', wallb: '🧱', sniper: '💥', clutch: '⏱', tactician: '🧠', maestro: '🎼', legend: '🏆', star: '⭐', rocketb: '🚀', ghostb: '👻', beast: '🦁', goatb: '🐐', jewel: '💎', bench: '🪑', earlyb: '⏰', owl: '🦉', pundit: '🎙️', ultra: '📣', nerd: '📊', lucky: '🍀', grinder: '⚙️',
    bruh: '😐', npc: '🤖', nocap: '🧢', tryhard: '😤', cooked: '🍳', sigma: '🗿', aura: '✨', lagking: '📶', ratio: '📉', delulu: '🦄', glazer: '🍩', mammamia: '🤌', rizz: '😏', maincha: '🎬', pizzag: '🍕', tortel: '🍝', squalo: '🦈', bandito: '🍌', croco: '🐊', six7: '🤲' };
  // Dec 20: every badge moves a little (CSS, costs nothing). Default: a soft bounce.
  const BADGE_ANIM = { six7: 'sx7', aura: 'glow', sigma: 'tilt', npc: 'blink', rizz: 'wink', croco: 'fly', bandito: 'spin', squalo: 'swim', tortel: 'wobble', pizzag: 'bounce', mammamia: 'shake', nocap: 'flip', cooked: 'shake', delulu: 'float', ratio: 'drop', glazer: 'spin', lagking: 'blink', tryhard: 'shake', maincha: 'glow', bruh: 'tilt', legend: 'glow', goatb: 'glow', jewel: 'glow', star: 'spin', rocketb: 'fly', ghostb: 'float', beast: 'shake' };
  const badgeTag = id => BADGE[id] ? `<i class="bdg b-${BADGE_ANIM[id] || 'bob'}">${BADGE[id]}</i> ${E(T(NAMES[id] || ''))}` : '';
  const CEL = { pump: '✊', shush: '🤫', slide: '💨', robot: '🤖', flip: '🤸', fireworks: '🎆', lightning: '⚡', heart: '💖', spin: '🌀', rocketc: '🚀', dragon: '🐉', cradle: '👶', boxer: '🥊', phone: '📞', salsa: '💃', plane: '✈️', airgtr: '🎸', surf: '🙌', heli: '🌪️', failflip: '🤕', nap: '😴', crowdpic: '🤳' };
  // The moment that shows each celebration best, for its picture in the Changing room
  const CEL_AT = { pump: 1.72, shush: 1.75, slide: 1, robot: .5, flip: .98, fireworks: 2.55, lightning: 1.1, heart: 1.45, spin: 1.1, rocketc: 1, dragon: 1.3, cradle: 1.3, boxer: 2, phone: 1.6, salsa: 1.35, plane: 1.4, airgtr: 1.6, surf: 1.5, heli: 1.3, failflip: 1.45, nap: 1.8, crowdpic: 1.3 };
  // width and height are needed: the picture is made 2 or 3 times bigger for sharp screens, and showed at that size without them
  const poseArt = (cls, w, h, o) => `<img class="${cls}" alt="" width="${w}" height="${h}" src="${FLD3D.snap({ ...draft, ob: 'noob', st: 0 }, { w, h, fit: true, ...o })}">`;
  const celArt = (id, h) => window.FLD3D ? poseArt('lk-cel', Math.round(h * .92), h, { pose: id, t: CEL_AT[id] || 1, face: .35 }) : `<span class="em">${CEL[id] || '✨'}</span>`;
  const FREE = new Set(['hpony', 'bobcut', 'wavy', 'plain', 'stripes', 'short', 'buzz', 'curly', 'bald', 'long', 'afro', 'black', 'brown', 'blonde', 'ginger', 'grey', 'none', 'nofr', 'rookie', 'pump', 'hi', 'gg', 'lol', 'hot', 'noob', 'easy', 'nofit']);
  const RAR = ['common', 'rare', 'epic', 'legendary'];
  const KIND = { kit: 'Kit', hair: 'Haircut', hc: 'Hair colour', head: 'Accessory', eyes: 'Accessory', neck: 'Accessory', outfit: 'Costume', frame: 'Frame', badge: 'Badge', cel: 'Celebration', hold: 'Object', emote: 'Emote' };
  const RARC = { common: '#9aa7b8', rare: '#3b82f6', epic: '#a855f7', legendary: '#f5b301' };
  const FIELD = { kit: 'kp', hair: 'hs', hc: 'hc', head: 'hd', eyes: 'ey', neck: 'nk', outfit: 'of', frame: 'fr', badge: 'bd', cel: 'cel', hold: 'ob', emote: '' };
  // Dec 20: the old single "extra" (ac) became 3 slots worn together
  const AC_TO = { headband: 'hd', cap: 'hd', crown: 'hd', horns: 'hd', halo: 'hd', shades: 'ey', visor: 'ey', chain: 'nk', earring: 'nk' };
  const slotOf = id => AC_TO[id] || '';

  // A stable look for someone without one (old duels, guests): from their name, so it is not the same for everybody
  function fromName(name) {
    let h = 7; for (const c of String(name || '?')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const hs = ['short', 'buzz', 'curly', 'bald', 'long', 'afro'], hc = ['black', 'brown', 'blonde', 'ginger', 'black', 'brown'];
    return { ...DEF, sk: h % 6, hs: hs[(h >> 3) % 6], hc: hc[(h >> 6) % 6], k1: (h >> 9) % 12, k2: [2, 3][(h >> 13) % 2], n: 1 + (h >> 14) % 30 };
  }
  const fix = l => { const r = l && typeof l === 'object' ? l : {}, o = { ...DEF, ...r }; const f = AC_TO[o.ac]; if (f && !r[f]) o[f] = o.ac; return o; };

  let uid = 0;

  // ---------- Objects held in one hand (Dec 6, from packs) ----------
  const clawBox = k1 => `<rect x="-17" y="-56" width="34" height="9" rx="3" fill="${k1}"/><rect x="-15" y="-48" width="30" height="30" fill="#bae6fd" opacity=".3"/><path d="M-15 -48V-18M15 -48V-18" stroke="${k1}" stroke-width="3"/><path d="M-11 -45L-11 -30M-7 -45V-38" stroke="#fff" stroke-width="1.4" opacity=".7"/><circle cx="-9" cy="-22" r="4.5" fill="#f472b6"/><circle cx="0" cy="-21.5" r="4.5" fill="#facc15"/><circle cx="9" cy="-22" r="4.5" fill="#4ade80"/><rect x="-17" y="-19" width="34" height="19" rx="3" fill="${k1}"/><rect x="-12" y="-14" width="11" height="10" rx="1.5" fill="#0f172a"/><circle cx="6" cy="-10" r="2.6" fill="#ef4444"/><path d="M11 -9V-15" stroke="#0f172a" stroke-width="1.6"/><circle cx="11" cy="-15" r="2" fill="#0f172a"/>`;
  const octoHead = `<path d="M-13 -20Q-16 -46 0 -46Q16 -46 13 -20Q6 -14 0 -17Q-6 -14 -13 -20Z" fill="#a855f7"/><path d="M-9 -36Q-7 -43 -1 -43" stroke="#e9d5ff" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="-5" cy="-29" r="4.2" fill="#fff"/><circle cx="6" cy="-29" r="4.2" fill="#fff"/><circle cx="-4.4" cy="-30.4" r="2" fill="#1e1b4b"/><circle cx="6.6" cy="-30.4" r="2" fill="#1e1b4b"/><path d="M-3 -22Q.5 -19 4 -22" stroke="#581c87" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="-10" cy="-24" r="1.7" fill="#f472b6"/><circle cx="11" cy="-24" r="1.7" fill="#f472b6"/>`;
  const toastBox = k1 => `<rect x="-17" y="-26" width="34" height="24" rx="7" fill="#e2e8f0"/><rect x="-17" y="-12" width="34" height="10" rx="4" fill="${k1}"/><rect x="-12" y="-27" width="11" height="3" rx="1.5" fill="#1f2937"/><rect x="1" y="-27" width="11" height="3" rx="1.5" fill="#1f2937"/><path d="M17 -20h4v5h-4z" fill="#1f2937"/><circle cx="-9" cy="-7" r="2.2" fill="#f8fafc"/><path d="M-13 -21Q-12 -23 -9 -23" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-10 -2v3M10 -2v3" stroke="#1f2937" stroke-width="3"/>`;
  const cactPot = k1 => `<path d="M-10 -12H10L7 4H-7Z" fill="${k1}"/><rect x="-12" y="-15" width="24" height="5" rx="1.5" fill="#92400e"/>`;
  const cactBody = `<path d="M-7 -28H-13Q-17 -28 -17 -33V-38" stroke="#16a34a" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 -24H13Q17 -24 17 -29V-34" stroke="#16a34a" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="-8.5" y="-50" width="17" height="38" rx="8.5" fill="#22c55e"/><path d="M-3 -47V-15M3 -47V-15" stroke="#15803d" stroke-width="1.1"/><path d="M-9 -41H9" stroke="#0f172a" stroke-width="1.4"/><rect x="-8" y="-42" width="7" height="5" rx="2" fill="#0f172a"/><rect x="1" y="-42" width="7" height="5" rx="2" fill="#0f172a"/><path d="M-3.5 -32Q0 -28.5 3.5 -32" stroke="#0f172a" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle cx="0" cy="-51" r="4" fill="#f472b6"/><circle cx="0" cy="-51" r="1.6" fill="#fde047"/>`;
  // Drawn around the hand: (0,0) is the grip, up is negative y. Original drawings only.
  function holdArt(ob, k1, k2, id) {
    const g = `<linearGradient id="${id}o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".5" stop-color="#e2a81f"/><stop offset="1" stop-color="#9a6200"/></linearGradient>`;
    const gold = `url(#${id}o)`;
    const kk2 = k2 === k1 ? '#fff' : k2;
    switch (ob) {
      case 'flag': return `<path d="M0 8V-40" stroke="#cbd5e1" stroke-width="2.2" stroke-linecap="round"/><path d="M1 -40Q11 -44 23 -39L23 -24Q11 -29 1 -25Z" fill="${k1}"/><path d="M1 -35Q11 -39 23 -34L23 -29Q11 -34 1 -30Z" fill="${k2}"/>`;
      case 'scarf': return `<g><rect x="-4" y="-6" width="8" height="40" rx="1.5" fill="${k1}"/>${[0, 1, 2, 3].map(n => `<rect x="-4" y="${-1 + n * 9}" width="8" height="4" fill="${k2}"/>`).join('')}<path d="M-4 34v4M-1.3 34v4M1.3 34v4M4 34v4" stroke="${k2}" stroke-width="1.2"/></g>`;
      case 'foam': return `<g fill="${k1}"><rect x="-10" y="-24" width="20" height="22" rx="6"/><rect x="-3.5" y="-46" width="8" height="26" rx="4"/><rect x="-14" y="-18" width="7" height="12" rx="3.5"/></g><text x="0" y="-8" text-anchor="middle" font-family="Arial" font-weight="900" font-size="11" fill="${k2 === k1 ? '#fff' : k2}">1</text>`;
      case 'balloon': return `<path d="M0 0Q-5 -12 0 -24" stroke="#e2e8f0" stroke-width="1" fill="none"/><ellipse cx="0" cy="-38" rx="11" ry="13" fill="${k1}"/><path d="M-2 -25l2 3 2-3z" fill="${k1}"/><ellipse cx="-4" cy="-43" rx="3" ry="4.5" fill="#fff" opacity=".45"/>`;
      case 'whistle': return `<path d="M0 0Q6 -8 4 -14" stroke="${k1}" stroke-width="1.6" fill="none"/><rect x="-6" y="-22" width="10" height="7" rx="2" fill="#cbd5e1"/><circle cx="-6" cy="-16" r="6" fill="#e2e8f0"/><circle cx="-6" cy="-16" r="2" fill="#64748b"/>`;
      case 'bucket': return `<path d="M-11 -22L11 -22L8 4L-8 4Z" fill="#fff"/><path d="M-6 -22L-4.5 4M0 -22V4M6 -22L4.5 4" stroke="#e63946" stroke-width="2.6"/><g fill="#fde68a"><circle cx="-7" cy="-24" r="4"/><circle cx="0" cy="-27" r="4.5"/><circle cx="7" cy="-24" r="4"/><circle cx="-3" cy="-30" r="3.5"/><circle cx="4" cy="-31" r="3.5"/></g>`;
      case 'bottle': return `<rect x="-5.5" y="-32" width="11" height="34" rx="4" fill="#7dd3fc" opacity=".85"/><rect x="-5.5" y="-18" width="11" height="9" fill="${k1}"/><rect x="-3" y="-37" width="6" height="6" rx="1.5" fill="#0f172a"/><rect x="-3.5" y="-29" width="2" height="9" rx="1" fill="#fff" opacity=".6"/>`;
      case 'mega': return `<rect x="-2.5" y="-8" width="5" height="10" rx="1.5" fill="#334155"/><path d="M-4 -8L4 -8L13 -36L-13 -36Z" fill="#f8fafc"/><path d="M-6.5 -16L6.5 -16L8 -21L-8 -21Z" fill="#e63946"/><ellipse cx="0" cy="-36" rx="13" ry="3.5" fill="#cbd5e1"/>`;
      case 'drum': return `<rect x="-15" y="-30" width="30" height="24" rx="3" fill="${k1}"/><path d="M-15 -28L-8 -8L0 -28L8 -8L15 -28" stroke="${k2 === k1 ? '#fff' : k2}" stroke-width="1.6" fill="none"/><ellipse cx="0" cy="-30" rx="15" ry="4.5" fill="#f1f5f9"/><path d="M10 -36L24 -50" stroke="#b45309" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="-50" r="2.6" fill="#f1f5f9"/>`;
      case 'camera': return `<rect x="-16" y="-24" width="30" height="20" rx="3.5" fill="#1f2937"/><rect x="-10" y="-28" width="10" height="5" rx="1.5" fill="#1f2937"/><circle cx="-1" cy="-14" r="7.5" fill="#64748b"/><circle cx="-1" cy="-14" r="5" fill="#0b0f17"/><circle cx="-3" cy="-16" r="1.6" fill="#fff" opacity=".7"/><circle cx="10" cy="-20" r="1.6" fill="#ef4444"/>`;
      case 'horn': return `<path d="M-1.5 4L1.5 4L9 -46L-9 -46Z" fill="${k1}"/><path d="M-5 -24L5 -24L6 -30L-6 -30Z" fill="${k2 === k1 ? '#fff' : k2}"/><ellipse cx="0" cy="-46" rx="9" ry="3" fill="#0b0f17" opacity=".5"/>`;
      case 'pizza': return `<path d="M0 4L-14 -34Q0 -40 14 -34Z" fill="#fbbf24"/><path d="M-14 -34Q0 -40 14 -34L12.5 -30Q0 -35 -12.5 -30Z" fill="#b45309"/><g fill="#dc2626"><circle cx="-3" cy="-22" r="3"/><circle cx="4" cy="-14" r="2.6"/><circle cx="-1" cy="-6" r="2"/><circle cx="6" cy="-27" r="2.4"/></g>`;
      case 'guitar': return `<rect x="-1.8" y="-26" width="3.6" height="30" fill="#78350f"/><rect x="-3" y="2" width="6" height="7" rx="1.5" fill="#1f2937"/><circle cx="0" cy="-32" r="9" fill="#d97706"/><circle cx="0" cy="-45" r="7" fill="#d97706"/><circle cx="0" cy="-34" r="3" fill="#451a03"/><rect x="-4" y="-27" width="8" height="2" fill="#451a03"/>`;
      case 'duck': return `<ellipse cx="0" cy="-10" rx="12" ry="8" fill="#facc15"/><circle cx="5" cy="-22" r="6.5" fill="#facc15"/><path d="M10 -22L16 -20L10 -18Z" fill="#f97316"/><circle cx="6.5" cy="-24" r="1.2" fill="#111827"/><path d="M-10 -12Q-4 -6 4 -10" stroke="#eab308" stroke-width="1.5" fill="none"/>`;
      case 'flare': return `<rect x="-2.5" y="-18" width="5" height="20" rx="1.5" fill="#b91c1c"/><g class="ob-fx"><circle cx="0" cy="-22" r="5" fill="#fde68a"/><circle cx="0" cy="-22" r="9" fill="#ef4444" opacity=".45"/><circle cx="-6" cy="-34" r="7" fill="#fca5a5" opacity=".45"/><circle cx="3" cy="-44" r="9" fill="#fecaca" opacity=".35"/><circle cx="-4" cy="-56" r="10" fill="#fee2e2" opacity=".25"/></g>`;
      case 'goldboot': return `<defs>${g}</defs><path d="M-9 -38L3 -38L3 -16L15 -11Q18 -3 13 0L-9 0Z" fill="${gold}"/><path d="M-9 -30H3M-9 -24H3" stroke="#9a6200" stroke-width="1.3"/><g fill="#9a6200"><rect x="-7" y="0" width="3" height="3"/><rect x="0" y="0" width="3" height="3"/><rect x="7" y="0" width="3" height="3"/></g>`;
      case 'sparkler': return `<path d="M0 4L0 -26" stroke="#94a3b8" stroke-width="1.4"/><g class="ob-spin" style="transform-origin:0 -30px"><path d="M0 -42V-18M-12 -30H12M-8.5 -38.5L8.5 -21.5M-8.5 -21.5L8.5 -38.5" stroke="#fde047" stroke-width="1.6"/><circle cx="0" cy="-30" r="3.5" fill="#fff"/></g>`;
      case 'orb': return `<defs><radialGradient id="${id}q" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e0e7ff"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#1e1b4b"/></radialGradient></defs><path d="M-7 0L7 0L5 -6L-5 -6Z" fill="#78350f"/><circle cx="0" cy="-17" r="12" fill="url(#${id}q)"/><circle cx="-4" cy="-21" r="3" fill="#fff" opacity=".7"/><circle class="ob-fx" cx="3" cy="-14" r="2" fill="#22d3ee"/>`;
      case 'trophy': return `<defs>${g}</defs><path d="M-12 -44L12 -44Q12 -24 0 -20Q-12 -24 -12 -44Z" fill="${gold}"/><path d="M-12 -40Q-20 -40 -18 -32Q-16 -26 -9 -26M12 -40Q20 -40 18 -32Q16 -26 9 -26" stroke="${gold}" stroke-width="2.6" fill="none"/><rect x="-2.5" y="-21" width="5" height="10" fill="${gold}"/><rect x="-9" y="-11" width="18" height="6" rx="1.5" fill="${gold}"/><rect x="-11" y="-5" width="22" height="5" rx="1.5" fill="#78350f"/><path d="M0 -38l1.6 3.4 3.6.4-2.7 2.4.8 3.6L0 -30l-3.3 1.8.8-3.6-2.7-2.4 3.6-.4z" fill="#fff8d6"/>`;
      case 'goldball': return `<defs>${g}</defs><circle cx="0" cy="-12" r="11" fill="${gold}"/><path d="M0 -16.5L4.2 -13.4 2.6 -8.6-2.6 -8.6-4.2 -13.4Z" fill="#9a6200"/><path d="M0 -16.5V-23M4.2 -13.4L10.4 -15.4M2.6 -8.6L6.4 -3.2M-2.6 -8.6L-6.4 -3.2M-4.2 -13.4L-10.4 -15.4" stroke="#9a6200" stroke-width="1.1"/><circle cx="-4" cy="-17" r="2.4" fill="#fff" opacity=".6"/>`;
      case 'wand': return `<path d="M0 4L7 -30" stroke="#1f2937" stroke-width="3" stroke-linecap="round"/><path d="M6 -26L7.4 -32" stroke="#e2e8f0" stroke-width="3"/><path class="ob-fx" d="M8 -44l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L8 -31.8l-5 2.8 1.2-5.6-4.2-3.8 5.6-.6z" fill="#fde047"/><g fill="#fff" class="ob-spin" style="transform-origin:8px -38px"><circle cx="-2" cy="-46" r="1.2"/><circle cx="18" cy="-44" r="1"/><circle cx="16" cy="-30" r="1.2"/></g>`;
      case 'comet': return `<g class="ob-fx"><path d="M-6 -18Q-20 -6 -22 12Q-12 0 -4 -6Z" fill="#f97316" opacity=".85"/><path d="M-4 -14Q-14 -4 -14 8Q-8 -2 -1 -6Z" fill="#fde047"/></g><circle cx="0" cy="-16" r="9" fill="#fff"/><path d="M0 -19.5L3.3 -17.1 2 -13.3-2 -13.3-3.3 -17.1Z" fill="#1b1b1f"/><path d="M0 -19.5V-25M3.3 -17.1L8.4 -18.8M2 -13.3L5 -8.8M-2 -13.3L-5 -8.8M-3.3 -17.1L-8.4 -18.8" stroke="#1b1b1f" stroke-width=".9"/>`;
      // Dec 21: 22 more objects (toys and silly things, all our own drawings)
      case 'surfb': return `<path d="M0 8Q-9 -8 -8.5 -26Q-7 -46 0 -56Q7 -46 8.5 -26Q9 -8 0 8Z" fill="#fef3c7"/><path d="M0 8Q-9 -8 -8.5 -26L8.5 -26Q9 -8 0 8Z" fill="${k1}"/><path d="M-8.4 -29L8.4 -29L8.3 -33L-8.3 -33ZM-8 -37L8 -37L7.5 -40L-7.5 -40Z" fill="#f97316"/><path d="M0 7V-55" stroke="#0f172a" stroke-width=".8" opacity=".5"/><path d="M0 -17l1.7 3.4 3.8.5-2.8 2.6.7 3.8L0 -8.5l-3.4 1.8.7-3.8-2.8-2.6 3.8-.5z" fill="#fff"/><path d="M-1.3 3L0 -3L3 4Z" fill="#0f172a"/>`;
      case 'realball': return `<circle cx="0" cy="-13" r="12" fill="#f8fafc"/><path d="M0 -18L4.7 -14.5L3 -9L-3 -9L-4.7 -14.5Z" fill="#111827"/><path d="M0 -18V-25M4.7 -14.5L11.5 -16.7M3 -9L7.1 -3.3M-3 -9L-7.1 -3.3M-4.7 -14.5L-11.5 -16.7" stroke="#111827" stroke-width="1.1"/><path d="M-3.5 -24.5L3.5 -24.5L0 -21.8ZM11.9 -14L10 -18.5L8.5 -14ZM-11.9 -14L-10 -18.5L-8.5 -14ZM8.5 -4.5L4 -1.7L5 -5.8ZM-8.5 -4.5L-4 -1.7L-5 -5.8Z" fill="#111827"/><path d="M-9 -18Q-6 -23 -1 -23.5" stroke="#fff" stroke-width="1.6" fill="none"/>`;
      case 'watergun': return `<path d="M-4 5L4 5L6 -10L-3 -10Z" fill="#f97316"/><rect x="-9" y="-19" width="26" height="10" rx="4" fill="#84cc16"/><rect x="16" y="-17" width="6" height="5" rx="1.5" fill="#f97316"/><rect x="-6" y="-30" width="13" height="12" rx="4" fill="#7dd3fc" opacity=".9"/><path d="M-6 -24Q0 -27 7 -24V-21Q7 -18 4 -18H-3Q-6 -18 -6 -21Z" fill="#0ea5e9"/><rect x="-2" y="-33" width="5" height="4" rx="1" fill="#ec4899"/><path d="M6 -9Q10 -3 5 -3" stroke="#ec4899" stroke-width="2" fill="none"/><path d="M-5 -14H12" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>`;
      case 'bigpizza': { let t = ''; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 4 + (i * 5.3) % 11; t += `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(-24 + Math.sin(a) * r).toFixed(1)}" r="3" fill="#dc2626"/>`; } for (let i = 0; i < 7; i++) { const a = i * 1.7 + 1, r = 6 + (i * 4.1) % 10; t += `<ellipse cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(-24 + Math.sin(a) * r).toFixed(1)}" rx="2.2" ry="1.1" fill="#16a34a" transform="rotate(${i * 50} ${(Math.cos(a) * r).toFixed(1)} ${(-24 + Math.sin(a) * r).toFixed(1)})"/>`; }
        return `<circle cx="0" cy="-24" r="22" fill="#b45309"/><circle cx="0" cy="-24" r="21" fill="#d97706"/><circle cx="0" cy="-24" r="18" fill="#ef4444"/><circle cx="0" cy="-24" r="17" fill="#fcd34d"/>${t}<path d="M0 -41V-7M-14.7 -32.5L14.7 -15.5M14.7 -32.5L-14.7 -15.5" stroke="#b45309" stroke-width=".7" opacity=".7"/>`; }
      case 'fishy': return `<path d="M0 -4L-8 6L0 3L8 6Z" fill="#0284c7"/><path d="M0 -2Q-12 -18 -8 -36Q-4 -48 0 -50Q4 -48 8 -36Q12 -18 0 -2Z" fill="#38bdf8"/><path d="M0 -3Q-1 -20 0 -49Q4 -48 8 -36Q12 -18 0 -3Z" fill="#bae6fd"/><path d="M-9 -30L-15 -20L-8 -18Z" fill="#0284c7"/><circle cx="-3" cy="-40" r="3.4" fill="#fff"/><circle cx="-3" cy="-41" r="1.7" fill="#0b0f17"/><path d="M-2 -49Q1 -46 4 -48" stroke="#0369a1" stroke-width="1.6" fill="none"/><path d="M-6 -30Q-3 -28 0 -30M-7 -24Q-3 -22 0 -24M-6 -18Q-3 -16 0 -18" stroke="#0284c7" stroke-width="1.2" fill="none"/>`;
      case 'umbrella': return `<path d="M0 0V-46" stroke="#78350f" stroke-width="2"/><path d="M0 0Q0 7 -5 6Q-8 5 -7 2" stroke="#78350f" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M-23 -30Q-20 -50 0 -51Q20 -50 23 -30Q19 -34 15.5 -30Q11.5 -34 7.7 -30Q4 -34 0 -30Q-4 -34 -7.7 -30Q-11.5 -34 -15.5 -30Q-19 -34 -23 -30Z" fill="${k1}"/><path d="M-7.7 -30Q-7 -46 0 -51Q7 -46 7.7 -30Q4 -34 0 -30Q-4 -34 -7.7 -30ZM-23 -30Q-20 -47 0 -51Q-14 -45 -15.5 -30Q-19 -34 -23 -30ZM23 -30Q20 -47 0 -51Q14 -45 15.5 -30Q19 -34 23 -30Z" fill="${k2 === k1 ? '#fff' : k2}"/><rect x="-1" y="-55" width="2" height="5" fill="#78350f"/>`;
      case 'umbrellac': return `<path d="M0 4V-10" stroke="#78350f" stroke-width="2.6"/><path d="M-2 -8L-5 -14L-1 -50L1 -50L5 -14L2 -8Z" fill="${k1}"/><path d="M-1 -8L0 -50L2 -14Z" fill="${k2 === k1 ? '#fff' : k2}"/>`;
      case 'skate': return `<rect x="-3" y="-50" width="5" height="54" rx="2.5" fill="#1f2937"/><rect x="0" y="-49" width="2.5" height="52" rx="1.2" fill="${k1}"/><g fill="#94a3b8"><rect x="2" y="-42" width="4" height="4"/><rect x="2" y="-9" width="4" height="4"/></g><g><circle cx="8" cy="-40" r="4" fill="#fde047"/><circle cx="8" cy="-7" r="4" fill="#fde047"/><circle cx="8" cy="-40" r="1.4" fill="#78350f"/><circle cx="8" cy="-7" r="1.4" fill="#78350f"/></g>`;
      case 'yoyo': return `<path d="M0 2V-22" stroke="#f8fafc" stroke-width="1"/><circle cx="0" cy="-30" r="10" fill="${k1}"/><circle cx="0" cy="-30" r="7" fill="${k2 === k1 ? '#fff' : k2}"/><path d="M0 -36l1.7 3.6 4 .5-3 2.7.8 4L0 -27.2l-3.5 2 .8-4-3-2.7 4-.5z" fill="${k1}"/>`;
      case 'bubbleg': return `<path d="M0 4V-28" stroke="#ec4899" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="-37" r="9" fill="#a5f3fc" fill-opacity=".45" stroke="#ec4899" stroke-width="3"/><path d="M-4 -41Q-2 -43 1 -43" stroke="#fff" stroke-width="1.6" fill="none"/>`;
      case 'icecream': return `<path d="M-8 -22L8 -22L0 5Z" fill="#d99a4e"/><path d="M-6 -16L4 -8M-3.5 -8L2 -3M6 -16L-4 -8" stroke="#92400e" stroke-width="1"/><circle cx="0" cy="-28" r="9.5" fill="#f9a8d4"/><path d="M-9 -26Q-7 -20 -4 -23Q-1 -18 2 -23Q6 -19 9 -26Z" fill="#f472b6"/><circle cx="0" cy="-40" r="7.5" fill="#fef3c7"/><circle cx="1" cy="-48" r="3" fill="#dc2626"/><path d="M1 -50Q3 -54 6 -54" stroke="#166534" stroke-width="1.2" fill="none"/>`;
      case 'cornet': return `<path d="M-8 -22L8 -22L0 5Z" fill="#d99a4e"/><path d="M-6 -16L4 -8M-3.5 -8L2 -3M6 -16L-4 -8" stroke="#92400e" stroke-width="1"/><ellipse cx="0" cy="-22" rx="8" ry="2.5" fill="#92400e"/>`;
      case 'boomer': return `<path d="M-2 2Q-6 -14 -20 -30Q-22 -36 -16 -36Q0 -24 5 -10Q14 -22 18 -24Q23 -23 20 -17Q12 -2 5 4Q0 6 -2 2Z" fill="#b45309"/><path d="M-14 -29L-10 -31M-9 -23L-5 -25M10 -13L13 -9M14 -18L17 -14" stroke="#fde68a" stroke-width="2.4"/><circle cx="1" cy="-3" r="2.5" fill="#fde68a"/>`;
      case 'lasso': return `<g fill="none" stroke="#d6a35c" stroke-width="2.4"><ellipse cx="0" cy="-14" rx="10" ry="14"/><ellipse cx="2" cy="-15" rx="10" ry="14"/><ellipse cx="-2" cy="-16" rx="9" ry="13"/></g><rect x="-4" y="-6" width="8" height="6" rx="2" fill="#92400e"/>`;
      case 'jugballs': return `<circle cx="-7" cy="-7" r="7" fill="#ef4444"/><circle cx="7" cy="-7" r="7" fill="#3b82f6"/><circle cx="0" cy="-19" r="7" fill="#facc15"/><g fill="#fff" opacity=".6"><circle cx="-9" cy="-10" r="2"/><circle cx="5" cy="-10" r="2"/><circle cx="-2" cy="-22" r="2"/></g>`;
      case 'cards': return `<g>${[-40, -20, 0, 20, 40].map((a, i) => `<g transform="rotate(${a} 0 2)"><rect x="-6" y="-34" width="12" height="19" rx="1.8" fill="${i % 2 ? '#7c3aed' : '#f8fafc'}" stroke="#0f172a" stroke-width=".6"/>${i % 2 ? '<path d="M0 -30L4 -24.5L0 -19L-4 -24.5Z" fill="#facc15"/>' : `<path d="M0 -29l1.3 2.7 3 .4-2.2 2 .6 3L0 -22.4l-2.7 1.5.6-3-2.2-2 3-.4z" fill="${i === 2 ? '#dc2626' : '#0f172a'}"/>`}</g>`).join('')}</g>`;
      case 'drone': return `<path d="M-14 -20L14 -20" stroke="#475569" stroke-width="3"/><rect x="-8" y="-25" width="16" height="10" rx="4" fill="#f8fafc"/><rect x="-8" y="-20" width="16" height="4" fill="${k1}"/><circle cx="0" cy="-14" r="4" fill="#0f172a"/><circle cx="-1" cy="-15" r="1.4" fill="#22d3ee"/><path d="M-14 -20V-26M14 -20V-26" stroke="#475569" stroke-width="2"/><g fill="#94a3b8" opacity=".7"><ellipse cx="-14" cy="-27" rx="8" ry="1.6"/><ellipse cx="14" cy="-27" rx="8" ry="1.6"/></g><path d="M-6 -14L-9 -8M6 -14L9 -8" stroke="#475569" stroke-width="1.6"/>`;
      case 'boombox': return `<path d="M-14 -26V-33H14V-26" stroke="#64748b" stroke-width="2.6" fill="none"/><rect x="-21" y="-27" width="42" height="25" rx="3" fill="#1f2937"/><rect x="-21" y="-27" width="42" height="6" fill="${k1}"/><circle cx="-12" cy="-11.5" r="7" fill="#94a3b8"/><circle cx="12" cy="-11.5" r="7" fill="#94a3b8"/><circle cx="-12" cy="-11.5" r="4.5" fill="#0b0f17"/><circle cx="12" cy="-11.5" r="4.5" fill="#0b0f17"/><rect x="-4" y="-17" width="8" height="8" rx="1" fill="#fde047"/><rect x="-2.5" y="-7" width="5" height="2.4" fill="#ef4444"/>`;
      case 'cloudpet': return `<g fill="#e2e8f0"><circle cx="-10" cy="-22" r="8"/><circle cx="10" cy="-22" r="8.5"/><circle cx="-2" cy="-29" r="10"/><rect x="-14" y="-24" width="29" height="10" rx="5"/></g><circle cx="-4" cy="-24" r="1.8" fill="#0f172a"/><circle cx="5" cy="-24" r="1.8" fill="#0f172a"/><path d="M-2 -20Q.5 -18 3 -20" stroke="#0f172a" stroke-width="1.2" fill="none"/><path d="M-9 -22h3M7.5 -22h3" stroke="#fda4af" stroke-width="2"/><g stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"><path d="M-8 -10L-9 -5M0 -9L-1 -3M8 -10L7 -5"/></g>`;
      case 'carpet': return `<rect x="-20" y="-20" width="40" height="13" rx="6" fill="#9f1239"/><path d="M-13 -20V-7M-6 -20V-7M6 -20V-7M13 -20V-7" stroke="#facc15" stroke-width="2.2"/><circle cx="20" cy="-13.5" r="6.5" fill="#be123c"/><circle cx="20" cy="-13.5" r="4" fill="none" stroke="#facc15" stroke-width="1.3"/><circle cx="20" cy="-13.5" r="1.5" fill="#facc15"/><path d="M-20 -18l-3 -1M-20 -13.5h-3.5M-20 -9l-3 1" stroke="#facc15" stroke-width="1.5"/>`;
      case 'babydrag': return `<path d="M8 -4Q18 -2 19 -12L22 -13L20 -17L16 -14Q15 -8 8 -10Z" fill="#16a34a"/><ellipse cx="0" cy="-10" rx="9.5" ry="10" fill="#22c55e"/><ellipse cx="-1" cy="-8" rx="5.5" ry="7" fill="#fef08a"/><circle cx="-2" cy="-27" r="10" fill="#22c55e"/><ellipse cx="-8" cy="-24" rx="5.5" ry="4" fill="#4ade80"/><circle cx="-4" cy="-30" r="3.2" fill="#fff"/><circle cx="-5" cy="-30" r="1.7" fill="#0b0f17"/><circle cx="-11" cy="-25" r=".8" fill="#14532d"/><path d="M0 -36L2 -43L5 -35ZM5 -33L10 -38L9 -30ZM8 -22L13 -22L9 -17Z" fill="#f97316"/><path d="M-6 0h4v3h-5zM2 0h4v3h-5z" fill="#15803d"/>`;
      case 'dragwing': return `<path d="M0 0Q4 -18 20 -24Q18 -18 21 -13Q16 -12 16 -6Q11 -8 8 -2Q4 -3 0 0Z" fill="#fb923c" stroke="#c2410c" stroke-width="1.2"/><path d="M0 0Q8 -14 20 -24M1 -1Q9 -10 21 -13" stroke="#c2410c" stroke-width="1" fill="none"/>`;
      case 'blackhole': return `<defs><radialGradient id="${id}h"><stop offset=".3" stop-color="#000"/><stop offset=".45" stop-color="#fb923c"/><stop offset=".7" stop-color="#a855f7" stop-opacity=".8"/><stop offset="1" stop-color="#4c1d95" stop-opacity="0"/></radialGradient></defs><ellipse cx="0" cy="-20" rx="24" ry="24" fill="url(#${id}h)"/><path d="M-20 -24Q-8 -44 14 -36M20 -16Q8 4 -14 -4M-16 -10Q-22 -26 -6 -36M16 -30Q22 -14 6 -4" stroke="#fde68a" stroke-width="1.5" fill="none" opacity=".8"/><circle cx="0" cy="-20" r="9" fill="#020617"/>`;
      case 'popsnake': return `<rect x="-8" y="-24" width="16" height="28" rx="2" fill="#b45309"/><rect x="-8" y="-19" width="16" height="16" fill="#fde68a"/><rect x="-9" y="-27" width="18" height="5" rx="1.5" fill="#94a3b8"/><g fill="#92400e"><ellipse cx="-3" cy="-12" rx="3" ry="4"/><ellipse cx="3" cy="-10" rx="3" ry="4"/></g>`;
      case 'opencan': return `<rect x="-8" y="-24" width="16" height="28" rx="2" fill="#b45309"/><rect x="-8" y="-19" width="16" height="16" fill="#fde68a"/><ellipse cx="0" cy="-24" rx="8" ry="2.5" fill="#451a03"/><g fill="#92400e"><ellipse cx="-3" cy="-12" rx="3" ry="4"/><ellipse cx="3" cy="-10" rx="3" ry="4"/></g>`;
      case 'rubchick': return `<path d="M-2 2L-5 7M2 2L5 7" stroke="#f97316" stroke-width="2"/><path d="M0 4Q-11 -4 -7 -18Q-4 -26 -4 -36Q-4 -46 2 -46Q8 -46 7 -36Q5 -26 7 -18Q10 -4 0 4Z" fill="#fde047"/><path d="M-7 -16Q-14 -10 -11 -3L-6 -8Z" fill="#facc15"/><path d="M-2 -45Q-4 -52 0 -50Q1 -55 4 -50Q8 -52 7 -45Z" fill="#dc2626"/><path d="M7 -41L15 -39L7 -36Z" fill="#f97316"/><path d="M6 -36Q9 -32 6 -30Z" fill="#dc2626"/><circle cx="3" cy="-41" r="2.2" fill="#fff"/><circle cx="3.6" cy="-41" r="1" fill="#111827"/>`;
      // January 2027: 9 objects. What moves (blobs, fish, bird, train smoke...) is drawn in avatar3d-jan.js
      case 'lavalamp': return `<path d="M-6 -12L-9.5 -26L-5 -47H5L9.5 -26L6 -12Z" fill="#7dd3fc" opacity=".35"/><path d="M-10 6L-6 -12H6L10 6Z" fill="${k1}"/><path d="M-8.3 -1H8.3" stroke="#f5c542" stroke-width="2"/><path d="M-5 -47L-3 -54H3L5 -47Z" fill="${k1}"/><ellipse cx="0" cy="-15" rx="6.5" ry="4" fill="#f97316"/><circle cx="-2" cy="-27" r="4" fill="#fb7185"/><circle cx="2" cy="-38" r="3" fill="#facc15"/>`;
      case 'kite': return `<path d="M0 6Q14 -4 2 -20" stroke="#e2e8f0" stroke-width="1.2" fill="none"/><path d="M0 -55L15 -36H0Z" fill="${k1}"/><path d="M0 -55L-15 -36H0Z" fill="${kk2}"/><path d="M0 -16L15 -36H0Z" fill="${kk2}"/><path d="M0 -16L-15 -36H0Z" fill="${k1}"/><path d="M0 -55V-16M-15 -36H15" stroke="#0f172a" stroke-width="1"/><path d="M0 -16Q-10 -8 -4 0T-10 7" stroke="#f8fafc" stroke-width="1.6" fill="none"/><circle cx="-6" cy="-6" r="2.5" fill="#facc15"/><circle cx="-8" cy="4" r="2.5" fill="#22d3ee"/>`;
      case 'fishbowl': case 'bowlopen': return `<circle cx="0" cy="-19" r="17" fill="#e0f2fe" opacity=".3"/>${ob === 'bowlopen' ? '' : `<g><path d="M-15.5 -25H15.500A16 16 0 0 1 -15.5 -25Z" fill="#38bdf8" opacity=".6"/><path d="M-6 -16L-14 -21L-12 -16L-14 -11Z" fill="#ea580c"/><ellipse cx="1" cy="-16" rx="8" ry="5" fill="#fb923c"/><circle cx="5" cy="-17" r="1.7" fill="#fff"/><circle cx="5.5" cy="-17" r=".9" fill="#111827"/></g>`}<circle cx="0" cy="-19" r="17" fill="none" stroke="#e0f2fe" stroke-width="1.6"/><ellipse cx="0" cy="-34" rx="9.5" ry="2.6" fill="none" stroke="#f0f9ff" stroke-width="2"/><path d="M-12 -24Q-11 -29 -7 -31" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M-9 -4H9L11 2H-11Z" fill="${k1}"/>`;
      case 'cuckoo': return `<path d="M0 -8V5" stroke="#78350f" stroke-width="1.4"/><circle cx="0" cy="5" r="3.4" fill="#f5c542"/><path d="M-13 -44H13V-6H-13Z" fill="#92400e"/><path d="M-19 -40L0 -56L19 -40L16 -36L0 -49L-16 -36Z" fill="${k1}"/><rect x="-15" y="-8" width="30" height="3.5" rx="1" fill="#78350f"/><circle cx="0" cy="-19" r="9.5" fill="#fef3c7" stroke="#f5c542" stroke-width="1.6"/><path d="M0 -27V-25M0 -13V-11M-8 -19H-6M8 -19H6" stroke="#78350f" stroke-width="1.4"/><path d="M0 -19V-25M0 -19L4 -17" stroke="#1f2937" stroke-width="1.5" stroke-linecap="round"/><rect x="-4.5" y="-41.5" width="9" height="9" rx="1" fill="#b45309"/><path d="M0 -41.500V-32.5" stroke="#78350f"/><circle cx="-10.5" cy="-31" r="1.5" fill="#f43f5e"/><circle cx="10.5" cy="-31" r="1.5" fill="#f43f5e"/>`;
      case 'chamel': return `<path d="M-22 1L23 -3" stroke="#92400e" stroke-width="3.4" stroke-linecap="round"/><path d="M14 -14Q26 -16 25 -7Q23 0 17 -3Q14 -7 19 -8" stroke="#15803d" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-7 -8L-9 -4L-6 -1M6 -8L4 -4L7 -1" stroke="#15803d" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="0" cy="-14" rx="14.5" ry="9.5" fill="#22c55e"/><path d="M-5 -21L-3 -7M1 -23L3 -5M7 -21L8 -8" stroke="#bef264" stroke-width="2"/><ellipse cx="-15" cy="-19" rx="9" ry="7.6" fill="#22c55e"/><path d="M-18 -24L-6 -30L-7 -20Z" fill="#15803d"/><path d="M-23 -16.500L-14 -15" stroke="#14532d" stroke-width="1.3"/><circle cx="-16" cy="-21.5" r="4.4" fill="#16a34a"/><circle cx="-17" cy="-21.5" r="2" fill="#fff"/><circle cx="-17.5" cy="-21.5" r="1.1" fill="#111827"/>`;
      case 'gumball': { const gc = ['#f472b6', '#facc15', '#22d3ee', '#a3e635', '#c084fc', '#fb923c']; let t = ''; for (let i = 0; i < 14; i++) { const r = Math.floor(i / 5); t += `<circle cx="${(-9 + (i % 5) * 4.5 + (r % 2) * 2).toFixed(1)}" cy="${(-24.5 - r * 4.2).toFixed(1)}" r="2.5" fill="${gc[(i * 5 + r) % 6]}"/>`; }
        return `<circle cx="0" cy="-34" r="14" fill="#e0f2fe" opacity=".35"/><g>${t}</g><circle cx="0" cy="-34" r="14" fill="none" stroke="#e0f2fe" stroke-width="1.2"/><rect x="-6" y="-52" width="12" height="5" rx="2" fill="${k1}"/><path d="M-10 -21H10L13 4H-13Z" fill="${k1}"/><rect x="-11" y="-23" width="22" height="4" rx="1.5" fill="#f5c542"/><circle cx="0" cy="-12" r="4.4" fill="#e2e8f0"/><path d="M-3 -12H3" stroke="#64748b" stroke-width="2"/><rect x="-4" y="-5" width="8" height="6" rx="1.5" fill="#1f2937"/>`; }
      case 'volcano': return `<path d="M-22 4Q-12 -6 -6 -30H6Q12 -6 22 4Z" fill="#57534e"/><path d="M6 -30Q12 -6 22 4H8Q6 -14 2 -30Z" fill="#44403c"/><path d="M-22 4Q0 -3 22 4Z" fill="#65a30d"/><g><path d="M-3 -29Q-7 -20 -9 -12M1 -28Q2 -20 0 -10M4 -29Q8 -20 10 -14" stroke="#dc2626" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-3 -29Q-7 -20 -9 -12M1 -28Q2 -20 0 -10M4 -29Q8 -20 10 -14" stroke="#fbbf24" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="-5" cy="-38" r="2.5" fill="#fb923c"/><circle cx="4" cy="-43" r="3" fill="#fde047"/><circle cx="9" cy="-36" r="2" fill="#ef4444"/></g><ellipse cx="0" cy="-30" rx="6" ry="2.2" fill="#fde047"/><path d="M-20 2L-20 -4M-23 -3Q-20 -8 -17 -3" stroke="#22c55e" stroke-width="2" fill="none"/>`;
      case 'fireflies': case 'jaropen': return `<path d="M-13 -38Q-13 -42 -9 -43H9Q13 -42 13 -38V0Q13 4 9 4H-9Q-13 4 -13 0Z" fill="#bef264" opacity=".22"/><path d="M-10 2Q-6 -9 -4 2M-2 2Q1 -12 3 2M5 2Q8 -8 10 2" fill="#22c55e"/>${ob === 'jaropen' ? '' : `<g fill="#fef9c3"><circle cx="-6" cy="-28" r="2.2"/><circle cx="5" cy="-33" r="1.8"/><circle cx="2" cy="-19" r="2.4"/><circle cx="-7" cy="-14" r="1.7"/><circle cx="8" cy="-23" r="1.6"/></g>`}<path d="M-13 -38Q-13 -42 -9 -43H9Q13 -42 13 -38V0Q13 4 9 4H-9Q-13 4 -13 0Z" fill="none" stroke="#ecfccb" stroke-width="1.6"/><path d="M-9 -36V-12" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>${ob === 'jaropen' ? '<ellipse cx="0" cy="-43" rx="9" ry="2" fill="none" stroke="#ecfccb" stroke-width="1.6"/>' : `<rect x="-10.5" y="-49" width="21" height="6.5" rx="2" fill="${k1}"/><path d="M-6 -46H-3M-1 -46H2M4 -46H7" stroke="#0f172a" stroke-width="1.2"/>`}`;
      case 'flytrain': return `<path d="M-22 5H22M-22 9H22" stroke="#94a3b8" stroke-width="1.8"/><g fill="#f8fafc"><circle cx="12" cy="-34" r="4" opacity=".9"/><circle cx="6" cy="-42" r="5" opacity=".7"/><circle cx="-3" cy="-48" r="6" opacity=".5"/></g><rect x="-15" y="-16" width="30" height="15" rx="4" fill="${k1}"/><rect x="-18" y="-27" width="15" height="27" rx="2" fill="#1f2937"/><rect x="-15" y="-23" width="8" height="8" rx="1" fill="#fde68a"/><rect x="8" y="-26" width="6" height="11" rx="1" fill="#f5c542"/><path d="M14 -4L22 3H13Z" fill="#f5c542"/><circle cx="15" cy="-9" r="2.6" fill="#fef9c3"/><g fill="#334155" stroke="#f5c542" stroke-width="1.2"><circle cx="-12" cy="1" r="4.5"/><circle cx="0" cy="1" r="4.5"/><circle cx="10" cy="1" r="4.5"/></g>`;
      // Dec 27: only won on big evenings (api/_late.js). The blinks, beams and twinkles are drawn in avatar3d-jan.js
      case 'nightowl': return `<path d="M-14 -1H14" stroke="#92400e" stroke-width="4" stroke-linecap="round"/><path d="M-12 -44L-7 -36H7L12 -44Q17 -34 15 -20Q13 -3 0 -3Q-13 -3 -15 -20Q-17 -34 -12 -44Z" fill="#4338ca"/><path d="M-15 -24Q-20 -12 -10 -5Q-9 -16 -15 -24ZM15 -24Q20 -12 10 -5Q9 -16 15 -24Z" fill="#312e81"/><path d="M0 -21Q9 -20 8 -10Q6 -4 0 -4Q-6 -4 -8 -10Q-9 -20 0 -21Z" fill="#c7d2fe"/><path d="M-4 -15l2 2 2-2M0 -15l2 2 2-2M-2 -10l2 2 2-2" stroke="#6366f1" stroke-width="1.3" fill="none"/><circle cx="-6" cy="-30" r="7" fill="#fef9c3"/><circle cx="6" cy="-30" r="7" fill="#fef9c3"/><circle cx="-5" cy="-30" r="3.6" fill="#111827"/><circle cx="5" cy="-30" r="3.6" fill="#111827"/><circle cx="-6.2" cy="-31.5" r="1.2" fill="#fff"/><circle cx="3.8" cy="-31.5" r="1.2" fill="#fff"/><path d="M-2.2 -25.5H2.2L0 -21Z" fill="#f59e0b"/><path d="M-6 -3V1M-3 -3V1M3 -3V1M6 -3V1" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>`;
      case 'floodlt': return `<path d="M-8 5L-3 -32H3L8 5" stroke="#94a3b8" stroke-width="2.2" fill="none"/><path d="M-6.5 -5L5 -14M6.5 -5L-5 -14M-4.5 -18L3.5 -27M4.5 -18L-3.5 -27" stroke="#64748b" stroke-width="1.4"/><rect x="-11" y="3" width="22" height="4" rx="1.5" fill="${k1}"/><rect x="-18" y="-54" width="36" height="23" rx="3" fill="#1f2937"/><g fill="#fef9c3">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${-12.6 + (i % 4) * 8.4}" cy="${i < 4 ? -48 : -37}" r="3.6"/>`).join('')}</g><g fill="#fff">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${-12.6 + (i % 4) * 8.4}" cy="${i < 4 ? -48 : -37}" r="1.7"/>`).join('')}</g>`;
      case 'moonstr': return `<path d="M0 2Q-6 -8 0 -17" stroke="#e2e8f0" stroke-width="1.2" fill="none"/><path d="M7 -54A19 19 0 1 0 17 -26A15.5 15.5 0 0 1 7 -54Z" fill="#fde68a"/><path d="M7 -54A19 19 0 0 0 -9 -21A21 21 0 0 1 7 -54Z" fill="#fff" opacity=".45"/><circle cx="-9" cy="-37" r="2.4" fill="#f5c542" opacity=".7"/><circle cx="-4" cy="-26" r="1.7" fill="#f5c542" opacity=".7"/><path d="M-7 -33Q-5 -31 -3 -33" stroke="#92400e" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M12 -44V-37M18 -50V-46" stroke="#e2e8f0" stroke-width=".9"/><circle cx="12" cy="-34.5" r="3" fill="#a5f3fc"/><circle cx="18" cy="-43.5" r="2.4" fill="#f9a8d4"/>`;
      // Dec 22: 8 more, each from its own little world. The moving parts (claw, tentacles, toasts, stars...) are drawn in avatar3d-extra.js
      case 'candyfl': return `<path d="M0 6V-20" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/><g fill="#f9a8d4"><circle cx="-9" cy="-24" r="8"/><circle cx="9" cy="-24" r="8"/><circle cx="-10" cy="-36" r="9"/><circle cx="10" cy="-36" r="9"/><circle cx="0" cy="-44" r="9"/></g><circle cx="0" cy="-31" r="12" fill="#fbcfe8"/><path d="M-7 -30Q0 -40 7 -31Q3 -23 -3 -28Q-1 -33 3 -31" stroke="#f472b6" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      case 'claw': return `${clawBox(k1)}<path d="M-2 -47V-36" stroke="#e2e8f0" stroke-width="1.4"/><path d="M-2 -36L-6 -32L-4 -28M-2 -36L2 -32L0 -28" stroke="#e2e8f0" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
      case 'clawbox': return clawBox(k1);
      case 'octopus': return `<path d="M-9 -20Q-20 -20 -18 -8M-5 -18Q-12 -6 -14 2M5 -18Q12 -6 14 2M9 -20Q20 -20 18 -8" stroke="#a855f7" stroke-width="4" fill="none" stroke-linecap="round"/>${octoHead}<circle cx="-19" cy="-46" r="4" fill="#facc15"/><circle cx="0" cy="-53" r="3" fill="#22d3ee"/><circle cx="19" cy="-46" r="4" fill="#ef4444"/>`;
      case 'octohead': return octoHead;
      case 'toaster': return `<rect x="-10" y="-40" width="8" height="16" rx="3" fill="#b45309"/><rect x="-8.6" y="-38.6" width="5.2" height="13" rx="2" fill="#fcd9a0"/><rect x="2" y="-44" width="8" height="20" rx="3" fill="#b45309"/><rect x="3.4" y="-42.6" width="5.2" height="17" rx="2" fill="#fcd9a0"/>${toastBox(k1)}`;
      case 'toastbox': return toastBox(k1);
      case 'toast': return `<path d="M-8 -16Q-13 -26 -4 -27H4Q13 -26 8 -16V-6H-8Z" fill="#b45309"/><path d="M-6 -17Q-10 -24.5 -3.6 -25H3.6Q10 -24.5 6 -17V-8H-6Z" fill="#fcd9a0"/><circle cx="-2.6" cy="-17" r="1.2" fill="#451a03"/><circle cx="2.6" cy="-17" r="1.2" fill="#451a03"/><path d="M-2.6 -13.5Q0 -11 2.6 -13.5" stroke="#451a03" stroke-width="1.2" fill="none"/>`;
      case 'discoball': return `<path d="M0 6V-16" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><path d="M-6 -15H6L3 -19H-3Z" fill="#64748b"/><circle cx="0" cy="-34" r="16" fill="#94a3b8"/><g stroke="#e2e8f0" stroke-width=".9" fill="none"><path d="M-14.5 -41H14.5M-16 -34H16M-14.5 -27H14.5M0 -50V-18"/><ellipse cx="0" cy="-34" rx="6" ry="16"/><ellipse cx="0" cy="-34" rx="11.5" ry="16"/></g><g fill="#fff"><rect x="-10" y="-41" width="5" height="6.5"/><rect x="1" y="-33.5" width="5" height="6"/></g><rect x="6.5" y="-41" width="4.5" height="6.5" fill="#f472b6"/><rect x="-5.5" y="-33.5" width="5" height="6" fill="#22d3ee"/><rect x="-11" y="-26.5" width="5" height="4" fill="#fde047"/>`;
      case 'dancact': return `${cactPot(k1)}${cactBody}`;
      case 'cactpot': return cactPot(k1);
      case 'cactbody': return cactBody;
      case 'stadium': return `<path d="M-22 -14Q-24 -4 0 0Q24 -4 22 -14L20 -8Q0 0 -20 -8Z" fill="#334155"/><ellipse cx="0" cy="-15" rx="23" ry="12" fill="#64748b"/><ellipse cx="0" cy="-15" rx="20.5" ry="10.2" fill="${k1}"/><ellipse cx="0" cy="-14.5" rx="16" ry="7.6" fill="${k2 === k1 ? '#f8fafc' : k2}"/><ellipse cx="0" cy="-14" rx="12.5" ry="5.6" fill="#16a34a"/><path d="M0 -19.5V-8.5" stroke="#fff" stroke-width=".7"/><ellipse cx="0" cy="-14" rx="3" ry="1.5" fill="none" stroke="#fff" stroke-width=".7"/><path d="M-20 -20V-38M20 -20V-38" stroke="#94a3b8" stroke-width="1.6"/><rect x="-24" y="-43" width="8" height="6" rx="1" fill="#fef9c3"/><rect x="16" y="-43" width="8" height="6" rx="1" fill="#fef9c3"/>`;
      case 'minigal': return `<defs><radialGradient id="${id}y"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#fde68a"/><stop offset=".6" stop-color="#c084fc" stop-opacity=".7"/><stop offset="1" stop-color="#1e3a8a" stop-opacity="0"/></radialGradient></defs><ellipse cx="0" cy="-26" rx="24" ry="13" fill="url(#${id}y)"/><path d="M0 -26Q12 -36 20 -28Q22 -20 8 -16M0 -26Q-12 -16 -20 -24Q-22 -32 -8 -36" stroke="#a5f3fc" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/><g fill="#fff"><circle cx="-14" cy="-40" r="1.3"/><circle cx="15" cy="-42" r="1.6"/><circle cx="17" cy="-12" r="1.2"/><circle cx="-16" cy="-11" r="1.5"/></g>`;
      case 'yoyodisc': return `<circle cx="0" cy="-30" r="10" fill="${k1}"/><circle cx="0" cy="-30" r="7" fill="${k2 === k1 ? '#fff' : k2}"/><path d="M0 -36l1.7 3.6 4 .5-3 2.7.8 4L0 -27.2l-3.5 2 .8-4-3-2.7 4-.5z" fill="${k1}"/>`;
    }
    return '';
  }
  // Just the object, for a tile in the Locker
  function holdSvg(ob, look, size) {
    const l = fix(look), id = 'ho' + (++uid);
    return `<svg class="avsvg" viewBox="-24 -56 48 64" width="${size}" height="${size}" style="border-radius:0;overflow:visible" aria-hidden="true">${holdArt(ob, KIT[l.k1] || KIT[4], KIT[l.k2] || KIT[2], id) || '<text x="0" y="-16" text-anchor="middle" font-size="26">✋</text>'}</svg>`;
  }

  // ---------- Win streak fire (Dec 6): 3 wins in a row red, 5 blue, 10 rainbow ----------
  const fireTier = l => { const st = Number(l && l.st) || 0; return st >= 10 ? 3 : st >= 5 ? 2 : st >= 3 ? 1 : 0; };
  const FIRE = { 1: ['#e11d48', '#ff7a1a', '#ffd54a'], 2: ['#1d4ed8', '#3b82f6', '#a5f3fc'] };
  const RAINBOW = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
  // Flame tongues around an ellipse (cx, cy, rx, ry), from angle a0 to a1 (degrees, 0 = right, -90 = up)
  function fireArt(tier, id, cx, cy, rx, ry, a0, a1, step, reach) {
    const pt = (a, k) => { const r = a * Math.PI / 180; return [(cx + rx * k * Math.cos(r)).toFixed(1), (cy + ry * k * Math.sin(r)).toFixed(1)]; };
    const tongue = (a, w, k1) => { const [x1, y1] = pt(a - w, 1), [x2, y2] = pt(a + w, 1), [tx, ty] = pt(a, k1), [c1x, c1y] = pt(a - w * .1, 1 + (k1 - 1) * .55), [c2x, c2y] = pt(a + w * 1.1, 1 + (k1 - 1) * .5);
      return `M${x1} ${y1}Q${c1x} ${c1y} ${tx} ${ty}Q${c2x} ${c2y} ${x2} ${y2}Z`; };
    const outer = [], inner = [];
    let n = 0;
    for (let a = a0; a <= a1 + .1; a += step, n++) {
      const k = reach * (n % 2 ? .82 : 1);
      outer.push([tongue(a, step * .75, 1 + k), tier === 3 ? RAINBOW[n % 6] : FIRE[tier][0]]);
      inner.push(tongue(a, step * .5, 1 + k * .55));
    }
    const c = tier === 3 ? ['', '#fde68a', '#ffffff'] : FIRE[tier];
    const glow = `<radialGradient id="${id}x" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="${tier === 3 ? '#f0abfc' : c[1]}" stop-opacity=".55"/><stop offset="1" stop-color="${tier === 3 ? '#f0abfc' : c[1]}" stop-opacity="0"/></radialGradient>`;
    return { defs: glow, art: `<g class="avfire t${tier}"><ellipse cx="${cx}" cy="${cy}" rx="${rx * (1 + reach * .6)}" ry="${ry * (1 + reach * .6)}" fill="url(#${id}x)"/>
      <g class="fl-a">${outer.map(([d, col]) => `<path d="${d}" fill="${col}"/>`).join('')}</g><g class="fl-b"><path d="${inner.join('')}" fill="${c[1]}" opacity=".95"/></g></g>` };
  }
  // Frames (Dec 20): each frame has its own little things going round it, so no two frames look alike
  const FRK = { emerald: ['gem', '#10b981', '#d1fae5'], ruby: ['gem', '#e11d48', '#ffe4e6'], gemfr: ['gem', '#a78bfa', '#ede9fe'], goldfr: ['shine', '#fff8d6'], silver: ['shine', '#ffffff'], neonfr: ['pulse', '#39ff88'],
    fire: ['flame', '#ff7a1a'], icefr: ['spike', '#e0f2fe'], diamond: ['star', '#ffffff'], shadow: ['smoke', '#4c1d95'], plasma: ['bolt', '#f0abfc'], rainbow: ['rainbow'], copperfr: ['dash', '#ea8a3e'], mintfr: ['leaf', '#34d399'],
    skyfr: ['bubble', '#e0f2fe'], rosefr: ['heart', '#fb7185'], heartsfr: ['heart', '#f43f5e'], starsfr: ['star', '#fde047'], boltfr: ['bolt', '#facc15'], laurel: ['leaf', '#f5c542'], cashfr: ['cash', '#22c55e'], bubblefr: ['bubble', '#a5f3fc'] };
  function frDeco(fr) {
    const d = FRK[fr]; if (!d) return '';
    const [k, c, c2] = d, n = k === 'dash' ? 14 : k === 'shine' ? 4 : 8, out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2, x = (50 + Math.cos(a) * 45).toFixed(1), y = (50 + Math.sin(a) * 45).toFixed(1), rot = (a * 180 / Math.PI + 90).toFixed(0);
      const shape = {
        gem: `<path d="M0 -6L4.5 0L0 6L-4.5 0Z" fill="${c}" stroke="${c2}" stroke-width="1"/>`,
        shine: '<path d="M0 -6l1.5 4.5L6 0l-4.5 1.5L0 6l-1.5-4.5L-6 0l4.5-1.5z" fill="' + c + '"/>',
        pulse: `<circle r="3" fill="${c}"/>`,
        flame: `<path d="M-4 3Q-4 -3 0 -9Q4 -3 4 3Z" fill="${c}"/><path d="M-2 3Q0 -2 2 3Z" fill="#fde68a"/>`,
        spike: `<path d="M-3 2L0 -8L3 2Z" fill="${c}" stroke="#7dd3fc" stroke-width=".8"/>`,
        star: `<path d="M0 -5.5l1.6 3.4 3.7.5-2.7 2.6.7 3.7L0 3 -3.3 4.7l.7-3.7-2.7-2.6 3.7-.5z" fill="${c}"/>`,
        smoke: `<circle r="${3.5 + (i % 2) * 1.5}" fill="${c}" opacity=".85"/>`,
        bolt: `<path d="M1 -7L-3 0L0 0L-1 7L3 -1L0 -1Z" fill="${c}"/>`,
        rainbow: `<circle r="3.4" fill="${['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6'][i]}"/>`,
        dash: `<rect x="-2" y="-3.5" width="4" height="5" fill="${i % 2 ? c : '#9a3412'}"/>`,
        leaf: `<ellipse rx="2.4" ry="5" fill="${c}" transform="rotate(40)"/>`,
        bubble: `<circle r="${2.5 + (i % 3)}" fill="none" stroke="${c}" stroke-width="1.4"/>`,
        heart: `<path d="M0 4C-6 0 -5 -6 0 -3C5 -6 6 0 0 4Z" fill="${c}"/>`,
        cash: `<rect x="-5" y="-3" width="10" height="6" rx="1" fill="${c}"/><text x="0" y="2" text-anchor="middle" font-size="5.5" font-weight="900" font-family="Arial" fill="#14532d">$</text>`,
      }[k];
      out.push(`<g transform="translate(${x} ${y}) rotate(${rot}) scale(1.45)">${shape}</g>`);
    }
    return `<g class="frdeco${k === 'pulse' || k === 'shine' ? ' pulse' : ''}">${out.join('')}</g>`;
  }
  // The avatar as an SVG. opt: {size, face: 1 looks right / -1 looks left, num: show the shirt number}
  function svg(look, opt) {
    const l = fix(look), o = opt || {}, s = o.size || 40, dir = o.face || 1;
    let hh = 5381; for (const ch of JSON.stringify([l, s, dir, !!o.full, o.num, o.fire])) hh = ((hh * 33) ^ ch.charCodeAt(0)) >>> 0;
    const id = 'av' + hh.toString(36);
    const D3 = window.FLD3D;
    // Dec 7: the 3D avatar (avatar3d.js) as a cached picture, with the frame, streak fire and celebrations from here
    if (D3 && o.full) {
      const fire = fireTier(l) ? fireArt(fireTier(l), id, 50, 102, 33, 56, -210, 30, 18, .55) : null;
      return `<svg class="avsvg avbody" viewBox="0 0 100 160" width="${s}" height="${Math.round(s * 1.6)}" aria-hidden="true" style="border-radius:0;overflow:visible"><defs>${fire ? fire.defs : ''}</defs>${fire ? fire.art : ''}<image href="${D3.snap(l, { size: s, face: dir })}" x="0" y="0" width="100" height="160"/></svg>`;
    }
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
      case 'checker': pat = [...Array(7)].map((_, r) => [...Array(13)].map((_, c) => (r + c) % 2 ? band(c * 8, 64 + r * 8, 8, 8) : '').join('')).join(''); num = '#ffffff'; break;
      case 'retro': pat = band(0, 84, 100, 9) + band(0, 96, 100, 2.5); num = k1 === '#ffffff' ? '#111827' : '#ffffff'; break;
      case 'dots': pat = [...Array(6)].map((_, r) => [...Array(12)].map((_, c) => `<circle cx="${c * 9 + (r % 2) * 4.5}" cy="${68 + r * 8}" r="2.4" fill="${k2}"/>`).join('')).join(''); break;
      case 'sunset': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset=".4" stop-color="#f97316"/><stop offset=".75" stop-color="#db2777"/><stop offset="1" stop-color="#6d28d9"/></linearGradient>`; fill = `url(#${id}f)`; num = '#ffffff'; break;
      case 'ocean': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0ea5e9"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<path d="M0 86q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0M0 98q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0" stroke="#fff" stroke-opacity=".4" stroke-width="2" fill="none"/>'; num = '#ffffff'; break;
      case 'zebra': fill = '#f8fafc'; pat = '<path d="M14 72q8 12 2 34M30 70q-6 14 4 36M48 80q8 10 0 26M64 72q-6 14 2 34M82 74q8 10 2 30" stroke="#111827" stroke-width="5" stroke-linecap="round" fill="none"/>'; num = '#e63946'; break;
      case 'toxic': fill = '#14240a'; pat = '<path d="M0 74h100v4q-6 0-6 8t-5 0-4-4-6 10-5-10-8 2-6-6-8 12-6-12-8 2-6-6-7 8-6-8-7 4-6-4z" fill="#a3e635"/><circle cx="30" cy="98" r="3" fill="#a3e635"/><circle cx="70" cy="100" r="2" fill="#a3e635"/>'; num = '#a3e635'; break;
      case 'carbon': fill = '#1f2937'; pat = [...Array(16)].map((_, n) => `<path d="M${n * 8 - 20} 112L${n * 8 + 20} 60" stroke="#0f172a" stroke-width="2.5"/>`).join('') + `<rect x="0" y="80" width="100" height="1.6" fill="${k1}"/>`; num = '#e5e7eb'; break;
      case 'tiger': fill = '#f97316'; pat = '<path d="M6 80l18 4-16 4zM94 80l-18 4 16 4zM8 96l20 2-18 5zM92 96l-20 2 18 5zM40 72l6 10-2-10zM60 72l-6 10 2-10z" fill="#111827"/>'; num = '#111827'; break;
      case 'marble': fill = '#f1f5f9'; pat = '<path d="M4 76q16 6 22 18t28 10M40 70q6 14 30 16t26 18M60 72q-10 8-6 20" stroke="#94a3b8" stroke-width="1.2" fill="none"/><path d="M20 100q14-4 20-14" stroke="#d4a017" stroke-width="1" fill="none"/>'; num = '#334155'; break;
      case 'holo': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a5f3fc"/><stop offset=".35" stop-color="#f0abfc"/><stop offset=".65" stop-color="#fde68a"/><stop offset="1" stop-color="#c4b5fd"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<path d="M10 110L44 66M24 110L58 66M70 110L96 76" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>'; num = '#1e1b4b'; break;
      // Dec 7: 💎 gem exclusives
      case 'royal': fill = '#3b0764'; pat = '<path d="M37 72L50 80L63 72L63 76L50 84L37 76Z" fill="#f5c542"/><path d="M6 100H94" stroke="#f5c542" stroke-width="2"/><path d="M44 90l3-5 3 4 3-4 3 5z" fill="#f5c542"/><rect x="14" y="66" width="3" height="40" fill="#6d28d9"/><rect x="83" y="66" width="3" height="40" fill="#6d28d9"/>'; num = '#f5c542'; break;
      case 'prism': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#818cf8"/><stop offset="1" stop-color="#f472b6"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<path d="M6 104L30 70L50 104ZM50 104L70 70L94 104Z" fill="#fff" opacity=".18"/><path d="M30 70L50 104L70 70" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" fill="none"/><path d="M50 80l3 6-3 6-3-6z" fill="#fff"/>'; num = '#ffffff'; break;
      case 'aurora': defs += `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#022c22"/><stop offset="1" stop-color="#0b1f3a"/></linearGradient>`; fill = `url(#${id}f)`; pat = '<path d="M0 84q25-14 50 0t50 0" stroke="#34d399" stroke-width="3.5" fill="none" opacity=".85"/><path d="M0 94q25-12 50 0t50 0" stroke="#a78bfa" stroke-width="3" fill="none" opacity=".8"/><circle cx="22" cy="76" r="1" fill="#fff"/><circle cx="76" cy="102" r="1" fill="#fff"/>'; num = '#d1fae5'; break;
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
      flattop: `<path d="M33 40L33 19Q50 16 67 19L67 40C64 33 58 31 50 31C42 31 36 33 33 40Z" fill="${hc}"/>`,
      quiff: `<path d="M32 42C31 28 38 22 46 21C50 12 62 9 71 15C64 15 62 19 66 25C68 30 68 36 68 42C66 34 60 30 50 30C41 30 35 33 32 42Z" fill="${hc}"/>`,
      braids: `<path d="M32 42C31 26 40 20 50 20C61 20 69 26 68 42C66 34 60 30 50 30C41 30 35 33 32 42Z" fill="${hc}"/><path d="M40 22L38 31M46 20L45 30M54 20L55 30M60 22L62 31" stroke="#000" stroke-opacity=".25" stroke-width="1.5"/><path d="M33 44L31 64M67 44L69 64" stroke="${hc}" stroke-width="4" stroke-linecap="round"/>`,
    }[{ hpony: 'bun', bobcut: 'long', wavy: 'long' }[l.hs] || l.hs] || '';
    // Accessories
    const A0 = {
      headband: `<path d="M32 36C38 32 62 32 68 36L68 40C62 36 38 36 32 40Z" fill="${k1 === '#ffffff' ? k2 : k1}"/>`,
      earring: '<circle cx="32" cy="52" r="1.8" fill="#ffd54a"/>',
      shades: '<rect x="36" y="40" width="12" height="7" rx="3" fill="#0b0f17"/><rect x="52" y="40" width="12" height="7" rx="3" fill="#0b0f17"/><path d="M48 42L52 42" stroke="#0b0f17" stroke-width="2"/><path d="M38 41.5L44 41.5" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>',
      chain: '<path d="M40 73C44 81 56 81 60 73" stroke="#ffd54a" stroke-width="2.2" fill="none"/><circle cx="50" cy="80" r="2.4" fill="#ffd54a"/>',
      cap: `<path d="M31 38C31 24 40 18 50 18C60 18 69 24 69 38C62 33 38 33 31 38Z" fill="${k1}"/><path d="M33 34L21 37L33 40Z" fill="${k2}"/><circle cx="50" cy="19" r="2" fill="${k2}"/>`,
      visor: '<path d="M33 40Q50 35 67 40L66 47Q50 43.5 34 47Z" fill="#0ea5e9" opacity=".92"/><path d="M37 40.5Q50 37.5 63 40.5" stroke="#fff" stroke-opacity=".6" stroke-width="1.2" fill="none"/>',
      horns: '<path d="M37 29Q29 19 33 10Q36 19 42 25Z" fill="#dc2626"/><path d="M63 29Q71 19 67 10Q64 19 58 25Z" fill="#dc2626"/>',
      halo: '<ellipse cx="50" cy="12" rx="14" ry="4" fill="none" stroke="#ffe14a" stroke-width="3"/>',
      crown: '<path d="M37 22L40 10L45 17L50 7L55 17L60 10L63 22Z" fill="#ffd54a" stroke="#b8860b" stroke-width="1"/><circle cx="50" cy="15" r="1.6" fill="#e63946"/>',
    }; const A = [l.hd, l.ey, l.nk].map(x => A0[x] || '').join('');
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
      emerald: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6ee7b7"/><stop offset="1" stop-color="#047857"/></linearGradient>`,
      ruby: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fda4af"/><stop offset="1" stop-color="#be123c"/></linearGradient>`,
      shadow: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset=".5" stop-color="#1e1b4b"/><stop offset="1" stop-color="#020617"/></linearGradient>`,
      plasma: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#a855f7"/><stop offset="1" stop-color="#ec4899"/></linearGradient>`,
      gemfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#f472b6"/></linearGradient>`,
      copperfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdba74"/><stop offset="1" stop-color="#9a3412"/></linearGradient>`,
      mintfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d1fae5"/><stop offset="1" stop-color="#10b981"/></linearGradient>`,
      skyfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#0284c7"/></linearGradient>`,
      rosefr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe4e6"/><stop offset="1" stop-color="#e11d48"/></linearGradient>`,
      heartsfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fecdd3"/><stop offset="1" stop-color="#e11d48"/></linearGradient>`,
      bubblefr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecfeff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>`,
      starsfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef9c3"/><stop offset="1" stop-color="#eab308"/></linearGradient>`,
      laurel: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#a16207"/></linearGradient>`,
      boltfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset=".5" stop-color="#facc15"/><stop offset="1" stop-color="#1e1b4b"/></linearGradient>`,
      cashfr: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bbf7d0"/><stop offset="1" stop-color="#15803d"/></linearGradient>`,
      rainbow: `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset=".2" stop-color="#f97316"/><stop offset=".4" stop-color="#facc15"/><stop offset=".6" stop-color="#22c55e"/><stop offset=".8" stop-color="#3b82f6"/><stop offset="1" stop-color="#a855f7"/></linearGradient>`,
    }[l.fr];
    if (FR) defs += FR;
    const ring = FR ? `<circle cx="50" cy="50" r="47" fill="none" stroke="url(#${id}r)" stroke-width="${['diamond', 'fire', 'rainbow', 'plasma', 'gemfr'].includes(l.fr) ? 5 : 4}"/>`
      + (l.fr === 'diamond' ? '<path d="M84 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/>' : '')
      + (l.fr === 'gemfr' ? '<path d="M50 -1l6 5-6 6-6-6z" fill="#a5f3fc" stroke="#7c3aed" stroke-width="1"/>' : '')
      + (l.fr === 'fire' ? '<path d="M18 86q-6-8 0-14q1 6 5 6q-4 4-5 8zM82 86q6-8 0-14q-1 6-5 6q4 4 5 8z" fill="#ff7a1a"/>' : '')
      + frDeco(l.fr)
      : '';
    const flip = dir < 0 ? ' transform="translate(100 0) scale(-1 1)"' : '';
    // Full body (Dec 5): chibi footballer with a big head, kit, shorts, socks, boots and a ball. 2D with light shading.
    function full() {
      const W = s, Hh = Math.round(s * 1.6);
      const torso = 'M28 93Q50 85 72 93L74 124L26 124Z';
      const shorts = l.kp === 'gold' || l.kp === 'galaxy' || l.kp === 'neon' || l.kp === 'lava' || l.kp === 'royal' ? '#111827' : (k2 === k1 ? '#ffffff' : k2);
      const sock = ['gold', 'galaxy', 'neon', 'lava', 'camo', 'ice'].includes(l.kp) ? (l.kp === 'ice' ? '#e0f6ff' : l.kp === 'camo' ? '#4d5b37' : '#111827') : k1;
      const fr = FR ? `url(#${id}r)` : 'rgba(69,193,88,.35)';
      // Kit pattern from the bust drawing, moved onto the body's shirt
      const shirtPat = `<g clip-path="url(#${id}t)"><rect x="20" y="80" width="60" height="50" fill="${fill}"/><g transform="translate(18 82) scale(.727 1.3) translate(-6 -72)">${pat}</g></g>`;
      const shade = `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>`;
      // Holding an object (Dec 6): the back arm is raised and holds it up
      const ob = l.ob && l.ob !== 'noob' ? holdArt(l.ob, k1, k2, id) : '';
      const limbs = ob ? `
        <path d="M21 82L14 70" stroke="${skin}" stroke-width="7" stroke-linecap="round"/><path d="M76 108L79 121" stroke="${skin}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="79" cy="122" r="4" fill="${skin}"/>
        <path d="M33 92L17 84L22 77L37 86Z" fill="${fill}"/><path d="M69 93L82 105L76 112L65 102Z" fill="${fill}"/>
        <path d="M33 92L17 84L22 77L37 86ZM69 93L82 105L76 112L65 102Z" fill="#000" opacity=".12"/>` : `
        <path d="M24 108L21 121" stroke="${skin}" stroke-width="7" stroke-linecap="round"/><path d="M76 108L79 121" stroke="${skin}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="21" cy="122" r="4" fill="${skin}"/><circle cx="79" cy="122" r="4" fill="${skin}"/>
        <path d="M31 93L18 105L24 112L35 102Z" fill="${fill}"/><path d="M69 93L82 105L76 112L65 102Z" fill="${fill}"/>
        <path d="M31 93L18 105L24 112L35 102ZM69 93L82 105L76 112L65 102Z" fill="#000" opacity=".12"/>`;
      const held = ob ? `<g transform="translate(13 68)">${ob}<circle cx="0" cy="0" r="4.2" fill="${skin}"/></g>` : '';
      const fire = fireTier(l) ? fireArt(fireTier(l), id, 50, 102, 33, 56, -210, 30, 18, .55) : null;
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
      return `<svg class="avsvg avbody" viewBox="0 0 100 160" width="${W}" height="${Hh}" aria-hidden="true" style="border-radius:0;overflow:visible"><defs>${fdefs}${fire ? fire.defs : ''}</defs>${fire ? fire.art : ''}
        <ellipse cx="50" cy="156" rx="30" ry="4.5" fill="none" stroke="${fr}" stroke-width="2.5"/><ellipse cx="50" cy="156" rx="26" ry="3" fill="#000" opacity=".3"/>
        <g${flip}>${legs}${shorty}<rect x="44.5" y="80" width="11" height="12" rx="3" fill="${skin}"/>${limbs}${shirtPat}<path d="${torso}" fill="url(#${id}g)"/>
        <path d="M41 89L50 97L59 89" stroke="${num}" stroke-opacity=".8" stroke-width="2.2" fill="none"/>${ball}
        <g transform="translate(50 55) scale(1.45) translate(-50 -44)">${head}${H}${A.replace(/<path d="M40 73[^>]*>|<circle cx="50" cy="80"[^>]*>/g, '')}</g>
        ${l.nk === 'chain' ? '<path d="M42 90C45 98 55 98 58 90" stroke="#ffd54a" stroke-width="2" fill="none"/><circle cx="50" cy="96.5" r="2.2" fill="#ffd54a"/>' : ''}${held}</g>${numTxt}</svg>`;
    }
    if (o.full) return full();
    const fire = o.fire !== false && fireTier(l) ? fireArt(fireTier(l), id, 50, 52, 46, 46, -200, 20, 20, .3) : null;
    if (fire) defs += fire.defs;
    return `<svg class="avsvg fr-${E(l.fr)}${fire ? ' onfire' : ''}" viewBox="0 0 100 100" width="${s}" height="${s}" aria-hidden="true"><defs><clipPath id="${id}c"><circle cx="50" cy="50" r="${FR ? 45 : 49}"/></clipPath><clipPath id="${id}s"><path d="${shirt}"/></clipPath>${defs}</defs>
      ${fire ? fire.art : ''}<g clip-path="url(#${id}c)"><rect width="100" height="100" fill="#1d3fae"/>${D3 ? `<image href="${D3.snap(l, { size: s, bust: true, face: dir })}" x="0" y="0" width="100" height="100"/>` : `<g${flip}>${body}${face}${H}${A}</g>${number}`}</g>${ring}</svg>`;
  }

  // ---------- My data (cached on this phone) ----------
  let data = null, every = []; // last answer from the shop, and its whole catalog (with the looks this player can't see yet)
  let skew = 0;    // server clock minus this phone's clock (countdowns use the server's time)
  const myLook = () => ({ ...((data && data.look) || LS.get('fld.av', null) || fromName((me() || {}).name)), st: data ? data.streak : LS.get('fld.st', 0) });
  const owned = () => new Set([...FREE, ...((data && data.own) || LS.get('fld.own', []))]);
  // Dec 23: the emotes shown in a duel are the ones picked in the Changing room (5 at most, saved in the look as 'hi,gg,lol').
  // Nothing picked yet: the first 5 the player owns.
  const EM_MAX = 5;
  function emPicks(l) {
    const own = owned(), ok = x => EMO[x] && own.has(x), p = [...new Set(String((l && l.em) || '').split(','))].filter(ok);
    return (p.length ? p : Object.keys(EMO).filter(ok)).slice(0, EM_MAX);
  }
  // Country hints for the paid-pack rule (Dec 7). They can only ADD a restriction on the server, never lift one:
  // app country, phone store country (once the store plugin gives it), language region and time zone.
  const TZC = { 'Europe/Brussels': 'BE', 'Asia/Shanghai': 'CN', 'Asia/Urumqi': 'CN', 'Europe/Amsterdam': 'NL' };
  function hints() {
    const out = [LS.get('fld.cc', '')];
    try { if (window.NATIVE && NATIVE.storeCountry) out.push(NATIVE.storeCountry); } catch (e) {}
    try { (navigator.languages || [navigator.language]).forEach(l => { const m = /[-_]([A-Za-z]{2})$/.exec(l || ''); if (m) out.push(m[1]); }); } catch (e) {}
    try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; if (TZC[tz]) out.push(TZC[tz]); else if (/^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Santarem|Noronha|Eirunepe)$/.test(tz)) out.push('BR'); } catch (e) {}
    return { hints: out.filter(x => /^[A-Za-z]{2}$/.test(x || '')).slice(0, 8) };
  }
  let askT = 0, asking = false; // a creator's code waiting to be used (askCreator)
  async function api(body) {
    const m = me() || {};
    const r = await fetch('/api/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'get', id: m.id, token: m.token, ...hints(), ...(body || {}) }) });
    const b = await r.json().catch(() => ({}));
    if (b.paused && window.FLDCtl) FLDCtl.refused(b.paused);
    if (!r.ok || b.error) { const e = new Error(b.error || 'Something went wrong.'); e.short = b.short; if (b.creatorNo) e.creatorNo = b; if (b.loot && data) data.loot = b.loot; throw e; }
    if (body && body.action === 'iapok') { if (data && b.loot) data.loot = b.loot; return b; } // a check only, not the shop state
    if (body && body.action === 'passgems') { if (data) { data.gems = b.gems; data.coins = b.coins; } LS.set('fld.gems', b.gems || 0); return b; }
    if (b.gift) giftPop(b.gift);
    // First sign-in after the first-launch screen (Dec 7): the account has no look yet, so it gets the character this phone started with
    // Welcome pack opened as a guest (Dec 22): the account gets the same object, before the look below puts it in its hand
    const wp = LS.get('fld.wpk', null);
    if (wp && wp.id && !wp.done && !(body && body.action === 'welcomepk')) { LS.set('fld.wpk', { ...wp, done: 1 }); try { return await api({ action: 'welcomepk', item: wp.id }); } catch (e) { LS.set('fld.wpk', wp); } }
    if (b.fresh && (!body || body.action !== 'look')) { const il = LS.get('fld.introLook', null); if (il) { const r = await api({ action: 'look', look: il }); if (b.got) r.got = b.got; return r; } }
    // Welcome back (Dec 16): first visit after a few days away
    if (b.back) setTimeout(() => rewardPop({ title: 'Welcome back', sub: b.back.days + ' ' + T('days away'), coins: b.back.coins, gems: b.back.gems }), 400);
    // Creators' skins (-3) and the season pass looks (-5) only show once you have them: never from packs or the shop
    if (b.catalog) { every = b.catalog; b.catalog = b.catalog.filter(x => x.price > -3 || (b.own || []).includes(x.id)); }
    clearTimeout(askT); askT = setTimeout(askCreator, 900);
    data = b; if (b.now) skew = b.now - Date.now(); LS.set('fld.fpk', { ready: !!b.freePack, next: b.shopNext || 0 }); setTimeout(shopDot, 0); LS.set('fld.av', b.look); LS.set('fld.own', b.own); LS.set('fld.coins', b.coins); LS.set('fld.gems', b.gems || 0); LS.set('fld.st', b.streak || 0); noteGot();
    return b;
  }
  const refresh = () => isIn() ? api().then(b => { card(); if (spRoot && spRoot.isConnected) spPaint(); if (b && b.iapOn && window.NATIVE && b.iapOn[NATIVE.platform]) deliverPending(); return b; }).catch(() => null) : Promise.resolve(null);
  // Money screens, codes and test ads are hidden in the iPhone / Android app until payments ship (native.js FLD_APP_PAYMENTS)
  const payUI = () => !window.FLDPayUI || window.FLDPayUI();
  const coinsTxt = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');

  // ---------- Styles ----------
  const css = document.createElement('style');
  css.textContent = `
/* Shop tab (Dec 20) */
.shop{gap:14px}
.sp-hd{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding-right:52px;width:100%;box-sizing:border-box;text-align:left;align-self:stretch}.sp-hd h2{font-size:2.4rem;text-transform:uppercase;margin:0;line-height:1}
.sp-hd{flex-direction:row;align-items:center;justify-content:space-between}.sp-hd h2{font-size:clamp(1.5rem,7.6vw,2.1rem)}.sp-hd .sp-wallet>button{white-space:nowrap;font-size:clamp(.78rem,3.6vw,.95rem);padding:4px 9px}
.sp-wallet{display:flex;gap:6px}
.sp-tabs{position:sticky;top:max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px));z-index:5;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:16px;background:var(--panel);border:1px solid var(--line);align-self:stretch}
.sp-tabs button{position:relative;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;border:0;border-radius:12px;background:none;color:var(--muted);font:inherit;font-weight:800;font-size:.95rem;cursor:pointer}
.sp-tabs button[aria-selected=true]{background:var(--accent);color:var(--accent-ink)}
.sp-dot{position:absolute;top:7px;right:9px;width:9px;height:9px;border-radius:50%;background:#ff6b6b;box-shadow:0 0 0 2px var(--panel)}
.sp-collb{display:flex;flex-direction:column;gap:8px;width:100%;padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--panel);color:inherit;font:inherit;text-align:left;cursor:pointer}.sp-collb .sp-coll{display:block;margin:0}
.sp-row2{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.sp-x15{display:flex;align-self:center;gap:4px;padding:4px;border-radius:999px;background:var(--panel);border:1px solid var(--line);margin:2px 0 4px}
.sp-x15 button{border:0;border-radius:999px;padding:9px 20px;background:none;color:var(--muted);font:inherit;font-weight:800;font-size:.88rem;cursor:pointer}.sp-x15 button[aria-pressed=true]{background:var(--panel2);color:var(--text)}
.sp-cd .sp-tm{display:inline-block;padding:6px 11px;border-radius:999px;background:rgba(255,215,124,.12);border:1px solid rgba(255,215,124,.3)}.sp-sec:has(.sp-cd){align-items:center}
.sp-it{position:relative}.sp-look{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}
.sp-exc{position:absolute;top:-9px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:.64rem;font-weight:900;text-transform:uppercase;letter-spacing:.04em;padding:3px 9px;border-radius:999px;background:#a78bfa;color:#160b33;z-index:1}
#sp-try{display:flex;flex-direction:column;gap:12px}#sp-try .rr{font-weight:900;text-transform:uppercase;letter-spacing:.08em;font-size:.8rem;color:var(--rc)}#sp-try .sp-try-buy{display:flex;justify-content:center}#sp-try .btn{width:100%}
.sp-try-av{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;width:100%;height:270px;padding:0;border:2px solid var(--rc);border-radius:20px;color:inherit;font:inherit;cursor:pointer;background:radial-gradient(90% 80% at 50% 55%,color-mix(in srgb,var(--rc) 36%,transparent),transparent 70%),#0a1650}
.sp-try-av .sp-rays{left:-10%;top:-60%;width:120%}.sp-try-3d{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%}.sp-try-3d canvas{width:100%!important;height:100%!important}.sp-try-3d .em{font-size:6rem;line-height:1}
.av-bub.sp-bub{position:absolute;left:50%;top:14px}
.sp-gemshop{display:flex;flex-direction:column;gap:12px}.sp-gemshop h4{display:none}.sp-gemshop .gm-offers{grid-template-columns:repeat(6,1fr)}.sp-gemshop .gm-of{grid-column:span 2}.sp-gemshop .gm-of:nth-child(n+4){grid-column:span 3}
.sp-body{display:flex;flex-direction:column;gap:12px}
.sp-msg{text-align:center;font-weight:800;color:var(--gold);min-height:1.2em}
.sp-tm{font-size:.78rem;color:var(--muted);font-weight:700;white-space:nowrap}.sp-tm b{color:#ffd77c;font-variant-numeric:tabular-nums}
@keyframes spFlame{50%{transform:scale(1.15) rotate(-6deg)}}
.sp-week{position:relative;overflow:hidden;display:flex;align-items:center;gap:6px;border-radius:22px;padding:12px 14px 12px 6px;min-height:200px;background:radial-gradient(120% 90% at 20% 60%,color-mix(in srgb,var(--rc) 38%,transparent),transparent 65%),linear-gradient(160deg,#16299b,#0a1650);border:2px solid var(--rc);box-shadow:0 0 30px -10px var(--rc)}
.sp-rays{position:absolute;left:-30%;top:-40%;width:110%;aspect-ratio:1;background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--rc) 16%,transparent) 0 8deg,transparent 8deg 22deg);animation:spSpin 24s linear infinite;pointer-events:none}
@keyframes spSpin{to{transform:rotate(360deg)}}
.sp-week-av{position:relative;flex:0 0 46%;display:flex;justify-content:center;align-items:center;min-height:190px}
.sp-3d{display:block;width:100%;height:200px}.sp-3d canvas{width:100%!important;height:100%!important}
.sp-week-m{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.sp-week-n{font-family:var(--display);text-transform:uppercase;font-size:1.7rem;line-height:1}
.sp-week .rr{font-size:.72rem;font-weight:900;text-transform:uppercase;letter-spacing:.08em}
.sp-week .btn{width:100%;padding:11px 10px}
.btn.gem.arm,.sp-buy.arm{background:var(--gold);color:#2a1c00}
.btn .eur{display:block;font-size:.62rem;opacity:.85;font-weight:700}
.sp-own{font-size:.8rem;font-weight:800;color:var(--accent)}
.sp-free{display:flex;align-items:center;gap:12px;border-radius:18px;padding:10px 12px;background:var(--panel);border:1px solid var(--line)}
.sp-free .pk-art{width:46px;height:60px;font-size:1.5rem;border-radius:10px;color:inherit}
.sp-free-m{flex:1;min-width:0;display:flex;flex-direction:column}.sp-free .btn{flex:none;width:auto;padding:10px 18px}
.sp-free.ready{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset,0 0 24px -8px var(--accent)}.sp-free.ready .btn{animation:spPulse 1.6s ease-in-out infinite}
.sp-sec{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-top:8px;scroll-margin-top:70px}.sp-sec h3{margin:0;font-family:var(--display);text-transform:uppercase;font-size:1.5rem}
.sp-coll{height:6px;border-radius:99px;background:var(--panel2,#1b2a3d);overflow:hidden;margin-top:-6px}.sp-coll i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),#f5b301)}
.sp-pks{display:flex;flex-direction:column;gap:12px}
.sp-pk{position:relative;display:flex;flex-direction:column;gap:8px;border-radius:20px;padding:12px;border:1px solid var(--line);background:var(--panel)}
.sp-pk.pk-goldpk{background:linear-gradient(150deg,rgba(245,179,1,.2),var(--panel) 55%);border-color:rgba(245,179,1,.55)}
.sp-pk.pk-silver{background:linear-gradient(150deg,rgba(199,208,220,.16),var(--panel) 55%)}
.sp-pk.pk-bronze{background:linear-gradient(150deg,rgba(208,138,76,.18),var(--panel) 55%)}
.sp-pk.sp-hot{box-shadow:0 0 0 2px #ff7a1f inset,0 0 26px -8px #ff7a1f}
.sp-rib{position:absolute;top:-9px;right:12px;font-size:.66rem;font-weight:900;text-transform:uppercase;letter-spacing:.04em;padding:3px 9px;border-radius:999px;background:linear-gradient(90deg,#ff5a1f,#f5b301);color:#fff}
.sp-pk-top{display:flex;gap:14px;align-items:center}.sp-pk .pk-art{width:84px;height:112px;font-size:2.4rem}
.sp-pk-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}.sp-pk-m b{font-family:var(--display);text-transform:uppercase;font-size:1.45rem;line-height:1}
.sp-odds-bar{display:flex;height:8px;border-radius:99px;overflow:hidden;gap:1px}.sp-odds-bar i{display:block;min-width:3px}
.sp-pk .pk-odds s{opacity:.55;font-weight:600}
.sp-pk .pk-btns .btn.arm{white-space:normal!important;line-height:1.15;text-wrap:balance}
.sp-pk .pk-btns .pk-miss,.sp-pk .pk-btns .pk-miss:active{display:flex;flex-direction:column;align-items:center;gap:1px;background:#33417c!important;color:#c3cdf0!important;box-shadow:none!important;transform:none;cursor:default}.pk-miss span{font-size:.76rem}.pk-miss small{font-size:.76rem;font-weight:700}.pk-miss.no{animation:pkno .3s}@keyframes pkno{25%,75%{transform:translateX(-5px)}50%{transform:translateX(5px)}}
.sp-pk .pk-btns .btn{padding:10px 6px;font-size:.86rem;white-space:nowrap}
.sp-colld{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:10px 12px}.sp-colld summary{cursor:pointer;font-weight:800}
.sp-daily{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sp-it{display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 8px 10px;border-radius:18px;text-align:center;background:linear-gradient(180deg,color-mix(in srgb,var(--rc) 34%,#0a1650),#0a1650 75%);border:2px solid color-mix(in srgb,var(--rc) 70%,transparent);font-size:.85rem}
.sp-it-art{height:86px;display:flex;align-items:center;justify-content:center}.sp-it .em{font-size:2.6rem;line-height:1}
.sp-it .rr{font-size:.62rem;font-weight:900;text-transform:uppercase;letter-spacing:.06em;color:var(--rc)}
.sp-it .btn{width:100%;padding:8px 6px;font-size:.85rem;margin-top:2px}
.sp-first{display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 12px;border-radius:14px;background:linear-gradient(90deg,rgba(167,139,250,.35),rgba(59,111,216,.35));font-weight:800}
.sp-list{flex:none;border-radius:20px;background:#1c3190;overflow:hidden}.sheet .sp-list{background:#2844b8}.sp-h4{margin:8px 4px -4px;font-size:.95rem}.sp-foot{margin-top:4px}.sp-none{margin:28px 0;text-align:center;color:var(--muted)}
.sp-e{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:56px;text-align:left;padding:9px 14px;border:0;background:none;color:inherit;font:inherit}button.sp-e{cursor:pointer}button.sp-e:disabled{cursor:default;opacity:1}
.sp-e+.sp-e:before{content:"";position:absolute;top:0;left:58px;right:0;height:1px;background:rgba(160,182,255,.2)}
.sp-e-ic{display:grid;place-items:center;font-size:1.5rem;line-height:1;width:32px;flex:none}.sp-e-ic svg{width:25px;height:25px;color:#bccaf5}.sp-e-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}.sp-e-m b{font-size:.95rem;line-height:1.25}.sp-e-m .small{color:var(--muted)}
.sp-e-x{font-size:.88rem;font-weight:800;white-space:nowrap}.sp-e-ar{flex:none;width:18px;height:18px;margin-right:-4px;color:#8fa4ea}.sp-e-n{font-weight:800;font-size:1.02rem;color:#6fe085;font-variant-numeric:tabular-nums;white-space:nowrap}.sp-e-n.neg{color:#e3e9ff}
.sp-e-go{font-weight:800;font-size:.85rem;padding:8px 14px;border-radius:999px;background:var(--accent);color:var(--accent-ink)}
.sp-load{display:flex;flex-direction:column;align-items:center;gap:10px;padding:40px 0}.sp-load .pk-art{background:linear-gradient(150deg,#fff1a8,#e2a81f 55%,#8a5a00)}
@media (prefers-reduced-motion:reduce){.sp-rays{animation:none}}

.avsvg{display:block;border-radius:50%;flex:none}
.oav{padding:0;border:0;background:none;border-radius:50%;cursor:pointer;flex:none;line-height:0;-webkit-tap-highlight-color:transparent}
.oav:active{transform:scale(.92)}
.ohn{display:flex;align-items:center;justify-content:center;gap:6px;min-width:0}
.ohn small{min-width:0}
.ohn.r{flex-direction:row-reverse}
.av-fly{position:fixed;z-index:40;pointer-events:none}
.av-bub{position:fixed;z-index:75;pointer-events:none;background:var(--text);color:#07103f;border-radius:16px;padding:4px 10px;font-weight:800;font-size:1.25rem;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.4);animation:avbub 2.4s ease-out forwards;transform-origin:50% 100%}
.av-bub small{font-size:.8rem;margin-left:4px}
.av-bub:after{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:var(--text)}
@keyframes avbub{0%{opacity:0;transform:translate(-50%,6px) scale(.4)}12%{opacity:1;transform:translate(-50%,0) scale(1.08)}20%{transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px) scale(1)}}
.av-pop{position:fixed;z-index:45;background:var(--panel2);border:1px solid var(--line);border-radius:16px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.5);display:flex;flex-wrap:wrap;gap:4px;max-width:232px}
.av-pop button{width:44px;height:44px;border-radius:12px;border:0;background:var(--panel);font-size:1.4rem;cursor:pointer;color:inherit}
.av-pop button:active{transform:scale(.9)}
.av-pop .avshop{width:auto;flex:1 1 100%;height:34px;font-size:.85rem;font-weight:700;color:var(--accent)}
.av-em{display:grid;grid-template-columns:repeat(var(--n,5),44px);max-width:none}.av-em .avshop{grid-column:1/-1;width:100%}
.av-card{flex-direction:column;align-items:center;text-align:center;gap:4px;padding:14px 18px;max-width:200px}
.av-card b{font-size:1rem}
.mtag{display:inline-block;padding:2px 8px;border-radius:999px;background:#ffd54a;color:#1c1400!important;font-size:.68rem;font-weight:900;line-height:1.35;white-space:nowrap}
.av-pop .addfr.big{width:auto;height:auto;min-height:40px;padding:9px 16px;margin-top:6px;border-radius:12px;background:var(--accent);color:var(--accent-ink);font-size:.9rem;font-weight:800;white-space:nowrap}.av-pop .addfr.big:disabled{background:var(--panel);color:var(--muted)}
.av-tag{display:inline-flex;align-items:center;gap:4px;font-size:.75rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--gold)}
.bdg{display:inline-block;font-style:normal;animation:b-bob 2.2s ease-in-out infinite;transform-origin:50% 70%}
.bdg.b-sx7{animation:b-sx7 .7s ease-in-out infinite}@keyframes b-sx7{0%,100%{transform:translateY(0) rotate(-8deg)}50%{transform:translateY(-22%) rotate(8deg)}}
@keyframes b-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-12%)}}
.bdg.b-glow{animation:b-glow 1.8s ease-in-out infinite}@keyframes b-glow{0%,100%{filter:drop-shadow(0 0 0 #ffd77c);transform:scale(1)}50%{filter:drop-shadow(0 0 6px #ffd77c);transform:scale(1.12)}}
.bdg.b-tilt{animation:b-tilt 2.4s ease-in-out infinite}@keyframes b-tilt{0%,60%,100%{transform:rotate(0)}70%{transform:rotate(-14deg)}85%{transform:rotate(10deg)}}
.bdg.b-blink{animation:b-blink 2s steps(1) infinite}@keyframes b-blink{0%,100%{opacity:1}45%{opacity:.25}55%{opacity:1}65%{opacity:.25}}
.bdg.b-wink{animation:b-wink 2.6s ease-in-out infinite}@keyframes b-wink{0%,70%,100%{transform:scale(1)}78%{transform:scale(1.25) rotate(-8deg)}88%{transform:scale(1)}}
.bdg.b-fly{animation:b-fly 2.4s ease-in-out infinite}@keyframes b-fly{0%,100%{transform:translate(0,0) rotate(-6deg)}50%{transform:translate(18%,-18%) rotate(6deg)}}
.bdg.b-spin{animation:b-spin 2.8s linear infinite}@keyframes b-spin{to{transform:rotate(360deg)}}
.bdg.b-swim{animation:b-swim 1.8s ease-in-out infinite}@keyframes b-swim{0%,100%{transform:translateX(-10%) scaleX(1)}49%{transform:translateX(10%) scaleX(1)}50%{transform:translateX(10%) scaleX(-1)}99%{transform:translateX(-10%) scaleX(-1)}}
.bdg.b-wobble{animation:b-wobble 1.4s ease-in-out infinite}@keyframes b-wobble{0%,100%{transform:rotate(0) scale(1)}25%{transform:rotate(10deg) scale(1.05,.95)}75%{transform:rotate(-10deg) scale(.95,1.05)}}
.bdg.b-bounce{animation:b-bounce 1s cubic-bezier(.3,0,.5,1) infinite}@keyframes b-bounce{0%,100%{transform:translateY(0) scale(1.1,.9)}50%{transform:translateY(-25%) scale(.95,1.05)}}
.bdg.b-shake{animation:b-shake 1.6s ease-in-out infinite}@keyframes b-shake{0%,70%,100%{transform:translateX(0)}75%,85%,95%{transform:translateX(-10%) rotate(-6deg)}80%,90%{transform:translateX(10%) rotate(6deg)}}
.bdg.b-flip{animation:b-flip 2.4s ease-in-out infinite}@keyframes b-flip{0%,60%{transform:rotateY(0)}100%{transform:rotateY(360deg)}}
.bdg.b-float{animation:b-float 3s ease-in-out infinite}@keyframes b-float{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-18%) rotate(4deg)}}
.bdg.b-drop{animation:b-drop 2s ease-in infinite}@keyframes b-drop{0%,50%{transform:translateY(0)}70%{transform:translateY(18%)}85%{transform:translateY(8%)}100%{transform:translateY(0)}}
.ds-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.ds-h h4{margin-bottom:6px}.ds-t{font-size:.78rem;color:var(--muted);font-weight:700}.ds-t b{color:var(--accent)}
.lk-fm{display:flex;gap:10px;margin:0 0 12px}.lk-fm button{flex:1;display:flex;justify-content:center;padding:8px;border-radius:14px;border:2px solid var(--line);background:var(--panel)}.lk-fm button[aria-pressed="true"]{border-color:var(--accent)}
.lk-sub{display:flex;gap:6px;margin:0 0 8px}.lk-sub button{flex:1;padding:8px 6px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font:inherit;font-weight:800;font-size:.85rem;cursor:pointer}
.lk-sub button[aria-pressed="true"]{background:var(--accent);color:var(--accent-ink,#04150c);border-color:var(--accent)}
.lk-chest{width:58px;height:58px;border-radius:50%;background:#1d3fae}
.lk-cnt{margin:-2px 0 8px;font-size:.75rem;color:var(--muted);font-weight:700}
.avsvg .frdeco{transform-origin:50px 50px;animation:frspin 14s linear infinite}.avsvg .frdeco.pulse{animation:frpulse 1.6s ease-in-out infinite}
@keyframes frspin{to{transform:rotate(360deg)}}@keyframes frpulse{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.bdg,.avsvg .frdeco{animation:none!important}}
.c-pump{animation:cpump .45s ease-in-out 3}@keyframes cpump{50%{transform:translateY(-18%) scale(1.06)}}
.c-shush{animation:cshush 1.6s ease-in-out}@keyframes cshush{20%,80%{transform:rotate(-10deg) scale(1.08)}}
.c-slide{animation:cslide 1.6s cubic-bezier(.2,.9,.3,1)}@keyframes cslide{0%{transform:translateX(-60%) rotate(-8deg)}60%{transform:translateX(10%) rotate(-12deg)}100%{transform:none}}
.c-robot{animation:crobot 1.6s steps(1)}@keyframes crobot{0%{transform:rotate(0)}20%{transform:rotate(-12deg)}40%{transform:rotate(12deg) translateY(-6%)}60%{transform:rotate(-12deg)}80%{transform:rotate(8deg) translateY(-6%)}}
.c-flip{animation:cflip 1.1s cubic-bezier(.3,.7,.4,1)}@keyframes cflip{40%{transform:translateY(-40%) rotate(-180deg)}80%{transform:translateY(0) rotate(-360deg)}100%{transform:rotate(-360deg)}}
.c-fireworks{animation:cpump .5s ease-in-out 3}
.c-lightning{animation:cshake .1s linear 10;filter:drop-shadow(0 0 10px #ffe14a)}@keyframes cshake{25%{transform:translate(3%,-2%)}75%{transform:translate(-3%,2%)}}
.av-spark{position:fixed;z-index:75;pointer-events:none;font-size:1.6rem;animation:avspark 1.3s ease-out forwards}
@keyframes avspark{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}20%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(1.2)}}
.av-win{display:flex;justify-content:center;line-height:0;margin-bottom:4px}
/* Dec 7: 3D avatar */
.a3{display:block}
/* Dec 26: characters a bit smaller in the duel, so the score and players stand out (it was 176px: put it back here) */
.lv3{--lv3h:140px;display:flex;align-items:flex-end;justify-content:space-around;padding:0;margin:-8px 0 -10px;height:var(--lv3h);background:radial-gradient(60% 70% at 50% 85%,rgba(69,193,88,.10),transparent)}
.lv3a{width:44%;max-width:200px;height:var(--lv3h);border-radius:0}
.lv3a:active{transform:none}
.lv3vs{font-family:var(--display);font-size:1.3rem;color:var(--gold);opacity:.8;align-self:center}
.a3win{align-items:flex-end}.a3win .a3{width:150px;height:200px}.a3win .a3lose{margin-left:-14px}.a3win .a3lose .a3{width:104px;height:150px}
/* Dec 21: goal / assist, face to face, loser */
.fx-av3{width:min(88vw,380px);height:min(48vh,420px)}body:has(.fx-av3) .lv3{opacity:0}.fx-goal:has(.fx-av3){background:radial-gradient(circle at 50% 45%,rgba(28,122,88,.75),rgba(5,10,18,.86) 70%)}.fx-goal.bad:has(.fx-av3){background:radial-gradient(circle at 50% 45%,rgba(130,40,52,.75),rgba(5,10,18,.86) 70%)}.fx-duo{display:flex;justify-content:center}.fx-av3.duo{width:46vw;max-width:240px;height:min(40vh,360px)}
.wcam.duo .wc-av{transform:translateX(-9vw)}
.wc-lose{position:absolute;right:2vw;bottom:calc(40px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));width:min(36vw,170px);display:flex;flex-direction:column;align-items:center;animation:wctx .5s .7s ease-out both}
.wc-lav{width:100%;height:min(30vh,250px)}.wc-lose b{font-size:.95rem;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 1px 6px #000}
.lk-3d{display:block;width:min(320px,86vw);height:250px;cursor:grab}
.vs3{position:relative;display:flex;align-items:flex-end;justify-content:center;padding:10px 0 14px;border-radius:22px;overflow:hidden;background:#0b1a2b}
.vs3:before,.vs3:after{content:'';position:absolute;inset:0}.vs3:before{background:radial-gradient(90% 60% at 25% 65%,#1c7a58,#0b2b2a 80%);clip-path:polygon(0 0,60% 0,40% 100%,0 100%)}.vs3:after{background:radial-gradient(90% 60% at 75% 65%,#2b52a8,#0e1a3a 80%);clip-path:polygon(60.6% 0,100% 0,100% 100%,40.6% 100%)}
.vs3-s{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;flex:1;max-width:260px;position:relative;z-index:1}
.vs3-s .a3{width:100%;height:clamp(220px,46vh,420px)}
.vs3-s b{font-family:var(--display);font-size:1.7rem;line-height:1.15;text-shadow:0 2px 10px rgba(0,0,0,.6);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vs3-vs{position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:2;font-family:var(--display);font-weight:900;font-size:4rem;line-height:1;color:var(--gold);text-shadow:0 2px 10px rgba(0,0,0,.5)}
.wcam{position:fixed;inset:0;z-index:70;background:radial-gradient(80% 60% at 50% 55%,#1b3a5c 0%,#07103f 70%);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;overflow:hidden;animation:wcin .35s ease-out;cursor:pointer}
/* the stadium scene covers the result page from its first picture (a fade let the final score show through) */
.wcam.es{background:#071020}.wcam.es:not(.out){animation:none}.wcam.es .es-st{animation:esin .35s ease-out}@keyframes esin{from{opacity:0}}
.wcam.out{animation:wcout .35s ease-in forwards}
@keyframes wcin{from{opacity:0;transform:scale(1.08)}}@keyframes wcout{to{opacity:0}}
.wc-rays{position:absolute;inset:-50%;background:repeating-conic-gradient(from 0deg,rgba(255,215,124,.09) 0 8deg,transparent 8deg 22deg);animation:wcspin 18s linear infinite}
@keyframes wcspin{to{transform:rotate(360deg)}}
.wc-av{position:relative;width:min(92vw,440px);height:min(68vh,560px)}
.wc-txt{position:absolute;left:0;right:0;top:calc(40px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;animation:wctx .6s .15s cubic-bezier(.2,1.4,.4,1) both}
@keyframes wctx{from{opacity:0;transform:translateY(-20px) scale(.8)}}
.wc-tag{font-family:var(--display);font-size:3.2rem;line-height:1;text-transform:uppercase;letter-spacing:.04em;color:var(--gold);text-shadow:0 4px 24px rgba(255,215,124,.45)}
.wc-txt b{font-size:1.4rem}
.wc-skip{position:absolute;bottom:calc(14px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));font-size:.8rem;color:var(--muted)}
@media (prefers-reduced-motion:reduce){.wc-rays{animation:none}}
.fx-av{animation:fxin .5s .1s ease-out both;line-height:0}
.avcard{display:flex;align-items:center;gap:14px;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:12px 14px}
.avcard.pfbig{flex-direction:column;align-items:stretch;gap:10px;padding:10px 12px 12px;background:radial-gradient(120% 80% at 50% 30%,rgba(69,193,88,.16),var(--panel) 70%)}
.pf-stage{position:relative;height:min(52vh,340px)}.pf-3d{position:absolute;inset:0;display:block;cursor:grab}
.pf-top{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;gap:8px;pointer-events:none}.pf-top>*{pointer-events:auto}
.avcard .avinfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.gempill{display:inline-flex;align-items:center;gap:5px;padding:4px 11px;border-radius:999px;background:rgba(167,139,250,.16);color:#c4b5fd;font-weight:800;font-variant-numeric:tabular-nums;border:0;font-size:.95rem;cursor:pointer}
.pf-pills{display:flex;gap:6px}
.lk-prev{position:relative}.lk-wallet{position:absolute;top:2px;right:16px;display:flex;flex-direction:column;align-items:flex-end;gap:6px;z-index:2;line-height:normal}
.lk-prev .lk-wallet button{line-height:normal;padding:4px 11px}.lk-prev .lk-wallet .lk-gift{background:var(--accent)}.lk-prev .lk-wallet .coinpill{background:rgba(255,215,124,.13)}.lk-prev .lk-wallet .gempill{background:rgba(167,139,250,.16)}
.lk-it .pr.g{color:#c4b5fd}
.gm-note{font-size:.8rem;color:var(--muted);text-align:center;margin:0}
.gm-offers{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.gm-of{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 4px 8px;border-radius:14px;border:1px solid var(--line);background:linear-gradient(160deg,rgba(167,139,250,.2),var(--panel));color:var(--ink);font:inherit;cursor:pointer}
.gm-of.tag-pop{border-color:#a78bfa;box-shadow:0 0 0 1px #a78bfa inset}.gm-of.tag-best{border-color:var(--gold,#fbbf24);box-shadow:0 0 0 1px var(--gold,#fbbf24) inset}
.gm-of .gm-em{line-height:1;height:2.7rem;display:flex;align-items:center}.gm-of b{font-size:1.05rem}
.gm-of .gm-bonus{font-size:.68rem;font-weight:800;color:#22c55e;min-height:1em}
.gm-of .gm-price{margin-top:4px;width:100%;border-radius:999px;background:var(--accent);color:var(--accent-ink);font-weight:800;font-size:.85rem;padding:5px 0}
.gm-of .gm-tag{position:absolute;top:-8px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:.6rem;font-weight:900;text-transform:uppercase;letter-spacing:.04em;padding:2px 7px;border-radius:999px;background:#a78bfa;color:#160b33}
.gm-of.tag-best .gm-tag{background:var(--gold,#fbbf24);color:#2a1c00}
.gm-of:disabled{opacity:.6}
.eur{display:block;font-size:.62rem;font-weight:600;opacity:.75}
.gm-pass{display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,rgba(167,139,250,.18),var(--panel));border:1px solid var(--line);border-radius:16px;padding:12px}
.gm-pass b{display:block}.gm-pass .btn{flex:none;width:auto;padding:10px 14px}
/* Dec 7: Packs card on Profile, under the season pass */
.pkcard{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:12px 14px;color:inherit;font:inherit;cursor:pointer}
.pkcard .pkc-art{flex:none;display:flex;gap:4px}
.pkcard .pk-art{width:24px;height:32px;border-radius:6px;font-size:.85rem;box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),0 3px 8px rgba(0,0,0,.3)}
.pkcard .pkc-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.pkcard .pkc-m b{font-family:var(--display);font-size:1.35rem;line-height:1}
.pkcard .pkc-go{flex:none;font-weight:800;font-size:.8rem;padding:7px 11px;border-radius:999px;background:var(--accent);color:var(--accent-ink)}
.coinpill{display:inline-flex;align-items:center;gap:5px;padding:4px 11px;border-radius:999px;background:rgba(255,215,124,.13);color:var(--gold);font-weight:800;font-variant-numeric:tabular-nums;border:0;font-size:.95rem;cursor:pointer}
.lk-ov{position:fixed;inset:0;z-index:60;background:var(--bg);display:flex;flex-direction:column;overflow:hidden}
.lk-hd{display:flex;align-items:center;gap:6px;padding:calc(12px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px))) 16px 8px}
.lk-hd h2{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--display);font-size:1.6rem;text-transform:uppercase;margin:0;line-height:1}
.lk-x{flex:none;background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:7px 11px;color:inherit;font:inherit;font-weight:700;cursor:pointer}
.lk-save{background:var(--accent);color:var(--accent-ink);border-color:transparent}.lk-save[disabled],.lk-save.locked{background:var(--panel2);color:var(--muted);border-color:var(--line);cursor:default}
.lk-blk{display:flex;align-items:center;gap:8px;padding:6px 16px 8px}.lk-uns{flex:1;min-width:0;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}
.lk-un{flex:none;display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--panel2);color:inherit;font:inherit;font-size:.82rem;font-weight:700;cursor:pointer}.lk-un i{font-style:normal;color:var(--muted)}
.lk-get{flex:none;min-height:36px;padding:0 15px;border:0;border-radius:999px;background:var(--gold);color:#241a00;font:inherit;font-size:.86rem;font-weight:800;cursor:pointer}
.nope{animation:nope .38s}@keyframes nope{15%,45%,75%{transform:translateX(-5px)}30%,60%,90%{transform:translateX(5px)}}
.lk-gift{white-space:nowrap;background:var(--accent);color:var(--accent-ink);border:0;border-radius:999px;padding:5px 11px;font:inherit;font-weight:800;cursor:pointer;animation:lkg 1.6s ease-in-out infinite}@keyframes lkg{50%{transform:scale(1.06)}}
.lk-prev{display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 0 10px;background:radial-gradient(60% 90% at 50% 40%,rgba(69,193,88,.12),transparent)}
.lk-prev button{border:0;background:none;padding:0;cursor:pointer;line-height:0}
.lk-tabs{display:flex;gap:6px;overflow-x:auto;padding:0 16px 10px;scrollbar-width:none}.lk-tabs::-webkit-scrollbar{display:none}
.lk-tabs button{flex:none;padding:8px 13px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font:inherit;font-weight:700;font-size:.9rem;cursor:pointer}
.lk-tabs button[aria-pressed="true"]{background:var(--text);color:var(--bg);border-color:var(--text)}
.lk-body{flex:1;overflow-y:auto;padding:0 16px calc(24px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));display:flex;flex-direction:column;gap:14px}
.lk-body>.btn{flex:none}
.lk-body h4{margin:0;font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.lk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px}
.lk-it{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px 7px;border-radius:14px;border:2px solid transparent;background:var(--panel);color:inherit;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;min-width:0;-webkit-hyphens:auto;hyphens:auto;overflow-wrap:anywhere;min-height:100px;justify-content:center}
.lk-it .em{font-size:2rem;line-height:1.2}
.lk-it.on{border-color:var(--accent)}
.lk-it.lock{color:var(--muted)}
.lk-it.lock:not(.on):not(.arm){background:rgba(255,255,255,.045);box-shadow:none}.lk-it.lock:not(.on) .avsvg,.lk-it.lock:not(.on) .em,.lk-it.lock:not(.on) .lk-chest,.lk-it.lock:not(.on) .lk-cel{opacity:.45;filter:grayscale(1)}
.lk-h{display:flex;align-items:baseline;gap:7px;margin:14px 0 8px;font-size:.95rem;font-weight:800;color:var(--muted)}.lk-h span{font-weight:700;opacity:.8}.lk-h.mine{color:var(--text)}.lk-grid+.lk-h{margin-top:20px;padding-top:16px;border-top:1px solid var(--line)}
.lk-it .pr{font-size:.75rem;color:var(--gold);font-weight:800}
.lk-it.arm{border-color:var(--gold);background:rgba(255,215,124,.12)}
.lk-it.arm .pr{color:var(--bg);background:var(--gold);border-radius:999px;padding:1px 8px}
.lk-it.no{animation:cshake .08s linear 4}
.lk-it.nofit>:not(.lk-nf){opacity:.32;filter:grayscale(1)}.lk-nf{position:absolute;top:50%;left:50%;transform:translate(-50%,-80%);font-style:normal;font-size:1.5rem;line-height:1;z-index:1}
.lk-pick{position:sticky;top:0;z-index:3;flex:none;display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:14px;border:1px solid var(--line);background:var(--panel2);box-shadow:0 8px 18px rgba(0,0,0,.35)}
.lk-pick p{margin:0;font-size:.78rem;color:var(--muted);line-height:1.3}.lk-pick b{font-size:.9rem}.lk-pick.em{flex-direction:column;align-items:stretch;gap:6px}
.lk-slots{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.lk-slots>*{position:relative;height:46px;border-radius:12px;border:2px solid var(--accent);background:var(--panel);font-size:1.5rem;line-height:1;padding:0;color:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center}
.lk-slots>i{border:2px dashed var(--line);background:none;cursor:default}
.lk-slots small{position:absolute;top:-6px;right:-5px;width:17px;height:17px;border-radius:50%;background:var(--panel2);border:1px solid var(--line);font-size:.6rem;font-weight:900;line-height:15px;text-align:center;color:var(--muted)}
.lk-cel{display:block;margin:-4px auto 0;max-width:100%;object-fit:contain}
.lk-sw{display:flex;flex-wrap:wrap;gap:8px}
.lk-sw button{width:38px;height:38px;border-radius:50%;border:3px solid var(--panel2);cursor:pointer;position:relative;padding:0}
.lk-sw button.on{border-color:var(--accent);box-shadow:0 0 0 2px var(--bg) inset}
.lk-sw button i{position:absolute;bottom:-14px;left:50%;transform:translateX(-50%);font-style:normal;font-size:.62rem;color:var(--gold);font-weight:800;white-space:nowrap}
.lk-num{display:flex;align-items:center;gap:12px}
.lk-num button{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:inherit;font-size:1.3rem;cursor:pointer}
.lk-num b{font-family:var(--display);font-size:2.2rem;min-width:54px;text-align:center}
.lk-nr{width:100%;height:36px;margin:0;accent-color:var(--accent);touch-action:pan-x}
.lk-code{display:flex;gap:8px}.lk-code input{flex:1;min-width:0;text-transform:uppercase;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:inherit;font:inherit}.lk-code .btn{flex:none;width:auto;padding:12px 16px}
.lk-msg{min-height:1.2em;text-align:center;font-size:.85rem;font-weight:700}
.lk-log{display:flex;flex-direction:column;gap:2px;font-size:.85rem}
.lk-log div{display:flex;justify-content:space-between;color:var(--muted)}
.lk-log b{color:var(--gold);font-variant-numeric:tabular-nums}
.lk-log b.neg{color:var(--muted)}
/* Dec 6: streak fire, held objects, rarity, packs */
.avsvg.onfire{overflow:visible}
.avfire .fl-a,.avfire .fl-b{transform-box:fill-box;transform-origin:50% 100%;animation:flk .55s ease-in-out infinite alternate}
.avfire .fl-b{animation-duration:.4s;animation-delay:-.2s}
@keyframes flk{from{transform:scale(1,.93)}to{transform:scale(1.03,1.07)}}
.avfire.t3 .fl-a{animation:flk .55s ease-in-out infinite alternate,rbw 2.4s linear infinite}
@keyframes rbw{0%,100%{opacity:1}50%{opacity:.8}}
.ob-fx{animation:obfx .7s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 50%}@keyframes obfx{to{opacity:.6;transform:scale(1.12)}}
.ob-spin{animation:obspin 1.6s linear infinite}@keyframes obspin{to{transform:rotate(360deg)}}
.c-heart{animation:cpump .5s ease-in-out 3}
.c-spin{animation:cspin 1.2s cubic-bezier(.4,.1,.3,1)}@keyframes cspin{to{transform:rotate(720deg)}}
.c-rocketc{animation:crocket 1.5s cubic-bezier(.5,0,.3,1)}@keyframes crocket{0%{transform:none}15%{transform:translateY(4%) scale(1.05,.92)}55%{transform:translateY(-70%)}100%{transform:none}}
.c-dragon{animation:cshake .1s linear 12;filter:drop-shadow(0 0 12px #ff7a1a)}
.lk-it[data-r]{box-shadow:inset 0 -3px 0 var(--rc)}
.lk-it .rr{font-size:.62rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--rc)}
.lk-streak{font-size:.8rem;font-weight:800;color:#ff8a3d}
.pk-list{display:flex;flex-direction:column;gap:12px}
.pk{display:flex;gap:14px;align-items:center;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:12px}
.pk-art{flex:none;width:70px;height:92px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:900;color:rgba(0,0,0,.45);box-shadow:inset 0 0 0 3px rgba(255,255,255,.35),0 6px 16px rgba(0,0,0,.35);position:relative;overflow:hidden}
.pk-art:after{content:"";position:absolute;inset:-40% -60%;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.45) 50%,transparent 60%);animation:pkshine 3.2s ease-in-out infinite}
@keyframes pkshine{0%,60%{transform:translateX(-60%)}100%{transform:translateX(60%)}}
.pk-bronze .pk-art{background:linear-gradient(150deg,#f3c79a,#b06a32 60%,#6b3a17)}
.pk-silver .pk-art{background:linear-gradient(150deg,#ffffff,#b7c2d0 55%,#6b7a8f)}
.tierb{display:inline-flex;align-items:center;gap:5px;padding:2px 9px 2px 7px;border-radius:999px;background:color-mix(in srgb,var(--tc) 16%,transparent);color:var(--tc);font-weight:800;font-size:.78rem;white-space:nowrap;line-height:1.5}
.tierb i{width:9px;height:9px;transform:rotate(45deg);border-radius:2px;background:linear-gradient(135deg,#fff,var(--tc) 55%);box-shadow:0 0 6px var(--tc)}
.lvlb{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:rgba(69,193,88,.14);color:var(--accent);font-weight:800;font-size:.78rem;white-space:nowrap;line-height:1.5;font-variant-numeric:tabular-nums}.lvlb.big{font-size:1.05rem;padding:4px 12px}
.rw-badges{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap}
.tierb.big{font-size:1.05rem;padding:4px 14px 4px 11px}.tierb.big i{width:13px;height:13px}
.rwp{position:fixed;inset:0;z-index:72;background:radial-gradient(70% 60% at 50% 45%,rgba(24,52,168,.99),rgba(4,10,40,1));display:flex;align-items:center;justify-content:center;padding:20px;animation:wcin .3s ease-out}
.rw-box{width:min(92vw,380px);display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}
.rw-box h2{margin:0;font-family:var(--display);text-transform:uppercase;font-size:2.1rem;line-height:1}
.rw-items{display:flex;gap:12px;justify-content:center}
.rw-it{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:110px;padding:14px 12px;border-radius:18px;background:rgba(255,215,124,.1);border:1px solid rgba(255,215,124,.4);animation:pkpop2 .45s cubic-bezier(.2,1.5,.4,1) both}
.rw-it.g{background:rgba(167,139,250,.12);border-color:rgba(167,139,250,.45);animation-delay:.15s}
.rw-it .rw-ic{font-size:2.2rem;line-height:1.1}.rw-it b{font-size:1.7rem;color:var(--gold)}.rw-it.g b{color:#c4b5fd}
.rw-lines{width:100%;display:flex;flex-direction:column;gap:4px;font-size:.85rem}.rw-lines div{display:flex;justify-content:space-between;gap:10px;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.05);text-align:left}
.rw-tier{width:100%;display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px;border-radius:16px;background:rgba(255,255,255,.05)}
.rw-bar{width:100%;height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.rw-bar i{display:block;height:100%;border-radius:99px;transition:width 1s cubic-bezier(.2,.8,.3,1)}
.rw-up{color:var(--accent);font-weight:800;font-size:.85rem;animation:lkg 1.2s ease-in-out infinite}.rw-dn{color:var(--red);font-weight:800;font-size:.85rem}
.rwp .btn{width:auto;min-width:200px}
.ccp-av{width:min(70vw,250px);height:min(38vh,290px)}#ccp .rw-box h2{overflow-wrap:anywhere}
.pk-free .pk-art{background:linear-gradient(150deg,#b8f0c2,#2f9e44 55%,#1b7a31)}
.pk-goldpk .pk-art{background:linear-gradient(150deg,#fff1a8,#e2a81f 55%,#8a5a00)}
.pk-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.pk-info b{font-size:1.05rem}
.pk-info .btn{padding:10px 12px}
.pk-info .btn.arm{background:var(--gold);color:#2a1c00}
.pk-odds{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:.75rem;font-weight:700}
.pk-odds span{color:var(--rc);white-space:nowrap}
.pk-note{font-size:.78rem;color:var(--muted);text-align:center;margin:0}
.pk-det{font-size:.72rem;color:var(--muted);margin:2px 0}.pk-det summary{cursor:pointer;font-weight:700}.pk-det div{margin-top:2px}
.pk-btns{display:flex;gap:6px;flex-wrap:wrap}.pk-btns .btn{flex:1;min-width:0}.btn.gem{background:#3b6fd8;color:#fff}.btn.gem[disabled]{opacity:.45}
.age-ask{z-index:9999}.age-box{background:var(--card,#10207c);border-radius:16px;padding:18px;max-width:320px;width:88%;display:flex;flex-direction:column;gap:10px;text-align:center}
.age-box h3{margin:0}.age-box select{font-size:1.1rem;padding:10px;border-radius:10px;background:#07103f;color:#fff;border:1px solid rgba(255,255,255,.2)}.age-btns{display:flex;gap:8px;align-items:stretch}.pko .age-btns .btn{flex:1 1 0;min-width:0;width:auto!important;box-sizing:border-box;margin:0;min-height:48px;padding:10px}.age-ck{display:flex;gap:8px;text-align:left;font-size:.8rem;align-items:flex-start}
.pko{position:fixed;inset:0;z-index:70;background:radial-gradient(70% 60% at 50% 45%,rgba(24,52,168,.96),rgba(4,10,40,.98));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:20px}
.wpk h2{margin:0;font-family:var(--display);text-transform:uppercase;font-size:2rem;line-height:1;text-align:center}
.wpk-av{width:min(74vw,290px);height:min(80vw,320px);display:flex;align-items:center;justify-content:center;border-radius:28px;background:radial-gradient(closest-side,var(--rc),transparent);animation:wpkin .45s cubic-bezier(.2,1.3,.4,1) both}.wpk-av>span{width:100%;height:100%;display:flex;align-items:center;justify-content:center}
@keyframes wpkin{from{transform:scale(.6);opacity:0}}
.wpk .rr{color:var(--rc);font-weight:900;text-transform:uppercase;letter-spacing:.08em;font-size:.85rem;margin-top:-10px}
.wpk .btns{display:flex;flex-direction:column;gap:8px;width:min(100%,340px)}.pko.wpk{background:radial-gradient(70% 60% at 50% 40%,#1a3ab4,#040a28)}.pko.wpk .btns .btn{width:100%;max-width:none;margin:0;font-size:1rem;padding:15px 10px}
.pko-cards{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.pkc{width:104px;min-height:150px;border-radius:16px;background:var(--panel);border:2px solid var(--rc);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px 4px;text-align:center;font-size:.78rem;font-weight:700;opacity:0;animation:pkcin .5s cubic-bezier(.2,1.4,.4,1) forwards;box-shadow:0 0 22px -4px var(--rc);color:inherit;font-family:inherit;cursor:pointer;position:relative}
.pkc .em{font-size:2.4rem;line-height:1.2}
.pkc .rr{font-size:.65rem;text-transform:uppercase;letter-spacing:.06em;color:var(--rc);font-weight:900}
.pkc .nw{position:absolute;top:-8px;right:-6px;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:1px 7px;font-size:.65rem;font-weight:900}
.pkc .dp{color:var(--gold);font-size:.7rem}
.pkc.legendary{background:radial-gradient(circle at 50% 30%,rgba(245,179,1,.28),var(--panel) 70%)}
.pkc.on{outline:3px solid var(--accent);outline-offset:2px}
@keyframes pkcin{from{opacity:0;transform:rotateY(90deg) scale(.6)}to{opacity:1;transform:none}}
.pkc.up{opacity:1;animation:none}
.pko-cards.many{gap:6px;max-width:440px}
.pko-cards.many .pkc{width:70px;min-height:96px;font-size:.6rem;padding:5px 2px;border-radius:12px}
.pko-cards.many .pkc .em{font-size:1.5rem}.pko-cards.many .pkc svg{max-width:44px;max-height:52px}
.pko-cards.many .pkc .dp,.pko-cards.many .pkc .rr{font-size:.55rem}
.pk-x5{margin-top:6px}.pk-x5 .btn{font-size:.82rem;padding:7px 8px;min-height:0}
.lk-it .nwi{position:absolute;top:-5px;right:-5px;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:0 6px;font-size:.58rem;font-weight:900;z-index:2}
.pk-coll{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:.78rem;margin:2px 0}
.pk-coll div{display:flex;flex-direction:column;gap:3px}.pk-coll span{display:flex;justify-content:space-between;color:var(--muted)}.pk-coll b{color:var(--text)}
.pk-coll i{display:block;height:5px;border-radius:9px;background:rgba(255,255,255,.1);overflow:hidden}.pk-coll i>i{height:100%;background:var(--accent)}
.pko .btn{flex:none;width:auto;min-width:200px;max-width:280px}
.pkc .dp{white-space:nowrap}.pkc .ty{font-size:.7rem;color:#c9d4ff}.pko-cards:not(.many) .ty{margin-top:4px}.pko-cards.many .pkc .ty{font-size:.55rem;margin:7px 0 0}
.adov{position:fixed;inset:0;z-index:80;background:#040a28;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center}
.adov .adbox{width:min(320px,90vw);aspect-ratio:9/12;border-radius:18px;background:linear-gradient(160deg,#1d3fae,#07103f);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border:1px solid var(--line)}
.adov .adtag{position:absolute;top:calc(14px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));left:16px;font-size:.75rem;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}
.adov .adx{position:absolute;top:calc(10px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));right:12px}
@media (prefers-reduced-motion:reduce){.av-bub{animation:none;transform:translateX(-50%)}.avfire .fl-a,.avfire .fl-b,.ob-fx,.ob-spin,.pk-art:after{animation:none}}`;
  document.head.appendChild(css);

  // ---------- Duel screen: who has which look ----------
  // side i -> look. Online: what the server keeps for that seat. Vs computer: mine and the computer's.
  function lookOfSide(i) {
    const S = St();
    try {
      if (S && S.mode === 'online' && S.online && S.online.state) {
        const p = S.online.state.players[i];
        const a = p && p.av, own = i === S.online.slot;
        if (a && !a.hs) return { ...(own ? myLook() : fromName(p.name)), st: a.st };
        if (own) return a || myLook();
        return a || fromName(p && p.name);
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
    if (el._a3) el._a3.play('em:' + emote); else flyCel(el, i, 'pump');
    emoSound(emote);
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
    if (window.FLD3D) return; // Dec 22: each celebration draws its own effects, no more flying emojis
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
  // Big avatar for the goal animation: the side whose player scored or assisted celebrates for about 2 seconds, on both
  // phones (Dec 21: big moving 3D avatar). duo: both players got points from this goal, so both avatars show, a bit smaller.
  function goalAv(i, left, duo) {
    const l = lookOfSide(i); if (!l) return null;
    const d = document.createElement('div'); d.className = 'fx-av';
    if (window.FLD3D) {
      d.className = 'fx-av fx-av3' + (duo ? ' duo' : '');
      d.dataset.ms = Math.min(3200, Math.round((FLD3D.CEL_LEN[fix(l).cel] || 2.4) * 1000));
      // mounted once it is on the page (it needs its size)
      setTimeout(() => { if (!d.isConnected) return; const lk = fix(l); FLD3D.mount(d, lk, { big: true, face: left ? .3 : -.3, cel: lk.cel, room: .14 }); setTimeout(() => d.isConnected && sparks(d, lk.cel), 250); }, 0);
      return d;
    }
    d.innerHTML = svg(l, { size: 84, face: left ? 1 : -1, full: true });
    const cel = fix(l).cel;
    setTimeout(() => { const s = d.firstElementChild; if (s) s.classList.add('c-' + cel); sparks(d, cel); }, 350);
    return d;
  }
  function celebrateSide(i) { const el = avEl(i), l = lookOfSide(i); if (el && l) { if (el._a3) el._a3.play(fix(l).cel); else flyCel(el, i, fix(l).cel); } }
  // Live duel (Dec 7): both 3D avatars above the players. They breathe and sway a little (30 fps, only while on screen),
  // celebrate when one of their players scores or assists, and now and then do a small emote by themselves.
  // Tap yours for emotes, tap the other one to see their look (same as the small avatars).
  // Same scale for both players (Dec 22): a tall hat or a big object on one side doesn't make that player look smaller
  const sameSize = (a, b) => { const x = FLD3D.size(a), y = FLD3D.size(b); return { tall: Math.max(x.tall, y.tall), wide: Math.max(x.wide, y.wide) }; };
  function liveStrip(el) {
    if (!el || !window.FLD3D) return;
    const S = St(); if (!S || !(S.mode === 'online' || S.mode === 'cpu')) { el.innerHTML = ''; return; }
    const L = S.mode === 'online' && S.online ? S.online.slot : 0, R = 1 - L, a = lookOfSide(L), b = lookOfSide(R);
    if (!a || !b) { el.innerHTML = ''; return; }
    el.className = 'lv3';
    el.innerHTML = `<button class="oav lv3a" data-av="${L}" aria-label="Emotes"></button><span class="lv3vs">VS</span><button class="oav lv3a" data-av="${R}" aria-label="Opponent"></button>`;
    const [bl, br] = el.querySelectorAll('.lv3a');
    const o = { fps: 30, room: .04, ...sameSize(a, b) };
    bl._a3 = FLD3D.mount(bl, fix(a), { face: .38, ...o }); br._a3 = FLD3D.mount(br, fix(b), { face: -.38, ...o });
    const idle = ['wave', 'e_hot', 'e_starry', 'e_shh'];
    const tick = () => { if (!el.isConnected || !bl.isConnected) return; if (!document.hidden) { const t = Math.random() < .5 ? bl : br; const ls = t._a3.holding() ? [...idle, 'ob', 'ob'] : idle; t._a3.play(ls[Math.floor(Math.random() * ls.length)]); } setTimeout(tick, 25000 + Math.random() * 20000); };
    setTimeout(tick, 9000 + Math.random() * 6000);
  }

  function closePop() { document.querySelectorAll('.av-pop').forEach(x => x.remove()); document.removeEventListener('pointerdown', outside, true); }
  function outside(ev) { if (!ev.target.closest('.av-pop')) closePop(); }
  function popAt(el, html, cls) {
    closePop();
    const r = el.getBoundingClientRect(), p = document.createElement('div');
    p.className = 'av-pop ' + (cls || ''); p.innerHTML = html; document.body.appendChild(p);
    const w = p.offsetWidth;
    p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    // Under the avatar, or above it when there is no room left at the bottom of the screen
    p.style.top = (r.bottom + 8 + p.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - p.offsetHeight - 8) : r.bottom + 8) + 'px';
    setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
    return p;
  }
  // Tap an avatar on the duel screen: yours = emote tray, theirs = their look
  document.addEventListener('click', ev => {
    const b = ev.target.closest('.oav[data-av]'); if (!b) return;
    const S = St(), i = Number(b.dataset.av);
    const mine = S && !S.watch && ((S.mode === 'online' && S.online && S.online.slot === i) || (S.mode === 'cpu' && i === 0));
    if (mine) {
      if (S.mode === 'online' && APP().chatBusy) APP().chatBusy();
      const list = emPicks(myLook());
      const p = popAt(b, list.map(x => `<button data-emo="${x}" aria-label="${E(T(NAMES[x]))}">${EMO[x]}</button>`).join('') + (isIn() ? '<button class="avshop">Change my emotes</button>' : ''), 'av-em');
      p.style.setProperty('--n', Math.max(4, list.length));
      p.onclick = e2 => {
        const t = e2.target.closest('button'); if (!t) return;
        if (t.classList.contains('avshop')) { closePop(); open('emote'); return; }
        closePop(); sendEmote(i, t.dataset.emo);
      };
    } else {
      const l = fix(lookOfSide(i)), nm = (APP().pname ? APP().pname(i) : '');
      const p = popAt(b, `${svg(l, { size: 80, face: -1, full: true })}<b data-noi18n>${E(nm)}</b><span class="av-tag">${badgeTag(l.bd)}</span>${monthTag(l.of)}${APP().addFrBig ? APP().addFrBig(i) : ''}`, 'av-card');
      p.onclick = e2 => { if (e2.target.closest('[data-addseat]')) APP().addFriendFromDuel(i); };
    }
  });
  let lastEmote = 0;
  async function sendEmote(i, em) {
    const S = St();
    if (window.FLDCtl && !FLDCtl.ok('emotes')) return;
    if (Date.now() - lastEmote < 1500) return; lastEmote = Date.now();
    bubble(i, em); try { APP().buzz && APP().buzz(15); } catch (e) {}
    if (S.mode === 'online') {
      try { await APP().onlinePost({ action: 'say', em }); APP().chatBusy && APP().chatBusy(); } catch (e) { APP().toast && APP().toast(e.message); }
    } else if (S.mode === 'cpu' && Math.random() < .5) {
      // The computer answers sometimes
      { const R = ['gg', 'lol', 'cool', 'sleep', 'king', 'easy', 'hear', 'chicken', 'loser']; setTimeout(() => bubble(1, R[Math.floor(Math.random() * R.length)]), 1400); }
    }
  }
  // An emote from the other player arrived (index.html calls this from the chat). False = not on the duel screen.
  const incoming = m => !!(m && m.em && bubble(m.s, m.em));

  // ---------- Profile card ----------
  // Dec 7: Profile opens on the big moving 3D avatar (drag to turn), with the Changing room button under it.
  let pf3 = null, pf3el = null, pfTap = 0;
  function card() {
    const el = document.getElementById('avcard'); if (!el) return;
    if (!isIn()) { el.innerHTML = ''; el.className = ''; if (pf3) pf3.stop(); pf3 = pf3el = null; return; }
    const l = fix(myLook()), c = data ? data.coins : LS.get('fld.coins', null), gm = data ? data.gems || 0 : LS.get('fld.gems', null);
    if (!window.FLD3D) {
      el.className = 'avcard';
      el.innerHTML = `<button class="oav" id="avme" aria-label="Locker">${svg(l, { size: 76 })}</button>
      <div class="avinfo"><span class="av-tag">${badgeTag(l.bd)}</span>
      <span class="pf-pills"><button class="coinpill" id="avcoins">🪙 <span data-noi18n>${c == null ? '…' : coinsTxt(c)}</span></button><button class="gempill" id="avgems">💎 <span data-noi18n>${gm == null ? '…' : coinsTxt(gm)}</span></button></span>
      <button class="btn ghost" id="avopen" style="padding:9px 14px;flex:none">${T('Changing room')}</button></div>`;
      el.querySelector('#avme').onclick = () => open();
    } else {
      // Keep the same moving avatar when the card is drawn again (only the look changes)
      const keep = pf3 && pf3el && el.contains(pf3el);
      if (!keep) {
        if (pf3) pf3.stop();
        el.className = 'avcard pfbig';
        el.innerHTML = `<div class="pf-stage"><span class="pf-3d" id="pf3d"></span>
          <span class="pf-top"><span style="display:flex;flex-direction:column;align-items:flex-start;gap:4px"><span class="av-tag">${badgeTag(l.bd)}</span>${data && data.level ? lvlBadge(data.level.lvl) : ''}</span><span class="pf-pills"><button class="coinpill" id="avcoins">🪙 <span data-noi18n>${c == null ? '…' : coinsTxt(c)}</span></button><button class="gempill" id="avgems">💎 <span data-noi18n>${gm == null ? '…' : coinsTxt(gm)}</span></button></span></span></div>
          <button class="btn" id="avopen">👕 ${T('Changing room')}</button>`;
        pf3el = el.querySelector('#pf3d');
        pf3 = window.FLD3D.mount(pf3el, l, { face: .35, drag: true, room: .12, auto: 10 });
        let t0 = 0, x0 = 0;
        pf3el.addEventListener('pointerdown', e => { t0 = Date.now(); x0 = e.clientX; });
        pf3el.addEventListener('pointerup', e => { if (Date.now() - t0 < 250 && Math.abs(e.clientX - x0) < 8) { const L2 = fix(myLook()); pf3.play(L2.ob && L2.ob !== 'noob' && (pfTap++ % 2 === 0) ? 'ob' : L2.cel); try { APP().buzz && APP().buzz(10); } catch (er) {} } });
      } else {
        pf3.set(l);
        el.querySelector('.av-tag').innerHTML = `${badgeTag(l.bd)}`;
        el.querySelector('#avcoins').innerHTML = `🪙 <span data-noi18n>${c == null ? '…' : coinsTxt(c)}</span>`;
        el.querySelector('#avgems').innerHTML = `💎 <span data-noi18n>${gm == null ? '…' : coinsTxt(gm)}</span>`;
      }
    }
    el.querySelector('#avopen').onclick = () => open();
    el.querySelector('#avcoins').onclick = () => toShop('earn');
    el.querySelector('#avgems').onclick = () => toShop('gems');
    packCard();
  }
  // Packs card on Profile (Dec 7), right under the season pass card: the 3 packs, one tap to the packs
  function packCard() {
    const el = document.getElementById('pkcard'); if (!el) return;
    if (!isIn()) { el.innerHTML = ''; return; }
    const boxes = (data && data.boxes) || [{ id: 'bronze', price: 100 }, { id: 'silver', price: 300 }, { id: 'goldpk', price: 600 }];
    const c = data ? data.coins : LS.get('fld.coins', 0) || 0, can = boxes.filter(b => c >= b.price).length;
    el.innerHTML = `<button class="pkcard" id="pkc-open"><span class="pkc-art">${boxes.map(b => `<span class="pk-${b.id}"><span class="pk-art">?</span></span>`).join('')}</span>
      <span class="pkc-m"><span class="eyebrow">${T('Packs')}</span><b>${T('Bronze')} · ${T('Silver')} · ${T('Gold')}</b><span class="small muted" data-noi18n>🪙 ${boxes.map(b => coinsTxt(b.price)).join(' · ')}</span></span>
      <span class="pkc-go">${data && data.freePack ? '🎁 ' + T('Free') : can ? T('Open') : T('See')}</span></button>`;
    el.querySelector('#pkc-open').onclick = () => { try { APP().buzz && APP().buzz(8); } catch (e) {} toShop('packs'); };
  }
  function howToEarn() { const p = (data && data.pay) || { daily: 10 }; APP().toast && APP().toast(`🪙 ${T('1 point = 1 coin in online duels')} · +${p.daily} ${T('daily bonus')}`); }

  // ---------- Locker / shop ----------
  // No Characters tab: everybody starts with the same neutral character (starter) and changes it piece by piece
  // Dec 20: packs, gems and coins moved to the Shop tab in the bottom bar (shopPage below)
  const TABS = [['face', 'Face'], ['kit', 'Outfit'], ['acc', 'Accessories'], ['hold', 'Objects'], ['frame', 'Frames'], ['badge', 'Badges'], ['cel', 'Celebrations'], ['emote', 'Emotes']];
  // Free daily pack (Jan 2): bronze, silver or gold, with the chance of each
  const FAN = '<span class="pk-fan" aria-hidden="true"><i class="f0"></i><i class="f1"></i><i class="f2"></i></span>';
  const dailyOdds = () => `<span class="pk-dd">${((data && data.dailyPacks) || []).map(p => `<span style="--pc:${{ bronze: '#d98a50', silver: '#dbe4f2', gold: '#ffc233' }[p.tier]}" data-noi18n><i></i>${T(cap(p.tier))} ${p.pct}%</span>`).join('')}</span>`;
  const PKN = { bronze: 'Bronze pack', silver: 'Silver pack', goldpk: 'Gold pack', free: 'Free daily pack' };
  const cap = r => r.charAt(0).toUpperCase() + r.slice(1);
  // tryOn: the locked items shown on your avatar before you own them, one per slot ({ of: 'dragon', ob: 'guitar' }), so an object
  // or an emote can be tried with a costume on (Dec 22). They never get saved.
  let tryOn = null, sub = 'head';
  const shown = () => tryOn ? { ...draft, ...tryOn } : draft;
  const inLocker = () => !!document.getElementById('lk-ov');
  // The look changed in the changing room and not saved yet (the win streak isn't part of it)
  const dirty = () => { if (!data || !draft) return false; const o = fix(myLook()); return Object.keys({ ...o, ...draft }).some(k => k !== 'st' && o[k] !== draft[k]); };
  let tapN = 0, tab = 'face', arm = null, lk3 = null, lk3el = null, draft = null, saveT = null, msg = '';
  // What the collection counts: not the free items, the gem exclusives, the objects of a big evening or the season pass looks
  const winnable = x => x.price !== 0 && x.price > -4 && !x.gems;
  function priceOf(id) { const it = data && data.catalog.find(x => x.id === id); return it ? it.price : 0; }
  // 💎 price of a gem exclusive (0 = not a gem item)
  function gemsOf(id) { const it = data && data.catalog.find(x => x.id === id), d = data && (data.shop || []).find(x => x.id === id); return it && it.gems || d && d.gems || 0; }
  function rarOf(id) { const it = data && data.catalog.find(x => x.id === id); return it && RARC[it.rar] ? it.rar : ''; }
  function open(t) {
    if (!isIn()) { if (APP().needAccount) APP().needAccount(() => open(t)); return; }
    if (t === 'packs' || t === 'gems' || t === 'coins') { toShop(t === 'coins' ? 'earn' : t); return; }
    if (!TABS.some(x => x[0] === (t || tab))) tab = 'face';
    tab = t || tab; arm = null; msg = ''; tryOn = null; closeLocker(); closePop();
    const ov = document.createElement('div'); ov.className = 'lk-ov'; ov.id = 'lk-ov'; ov.setAttribute('role', 'dialog');
    document.body.appendChild(ov);
    draft = fix(myLook()); draw();
    const was = JSON.stringify(draft); api().then(b => { if (JSON.stringify(draft) === was) draft = fix({ ...b.look, st: b.streak }); if (b.welcome) msg = '🎁 +' + b.pay.welcome + ' ' + T('welcome coins'); draw(); }).catch(e => { msg = e.message; draw(); });
  }
  // Closing without Save puts the last saved look back
  function closeLocker() { tryOn = null; const o = document.getElementById('lk-ov'); if (o) o.remove(); if (lk3) lk3.stop(); lk3 = lk3el = null; draft = fix(myLook()); card(); spPaint(); }
  function save() { if (!data) return Promise.resolve(); return api({ action: 'look', look: draft }).then(() => card()); }
  // Items tried on that you don't own: [slot, id], the last one tried first. While there is one, Save is locked (Dec 22, Lukas).
  const blockers = () => { const own = owned(); return Object.entries(tryOn || {}).filter(([, id]) => !own.has(id)).reverse(); };
  function takeOff(k) { const t = { ...tryOn }; delete t[k]; if (k === 'kp') delete t.of; tryOn = Object.keys(t).length ? t : null; arm = null; msg = ''; draw(); }
  // Tapping the locked Save: it shakes, buzzes and vibrates; nothing is saved and the look stays on
  function nope(ov) {
    msg = '🔒 ' + T('You do not own this item yet'); ov.querySelector('#lk-msg').textContent = msg;
    ov.querySelectorAll('#lk-save, .lk-un').forEach(el => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); });
    try { APP().sfx && APP().sfx('nope'); APP().buzz && APP().buzz([40, 30, 40, 30, 40]); } catch (e) {}
  }
  // "Get it": items sold for coins or gems are bought here (with the usual 2nd tap), or lead to where to earn them; the rest is in packs
  function getIt([k, id]) {
    const gp = gemsOf(id), pr = priceOf(id);
    if (gp <= 0 && pr <= 0) { closeLocker(); toShop('packs'); return; }
    if (gp > 0 ? (data.gems || 0) < gp : data.coins < pr) { closeLocker(); toShop(gp > 0 && appStoreOn() ? 'gems' : 'earn'); return; }
    if (arm !== id) { arm = id; msg = T('Tap again to buy'); draw(); return; }
    buyOrArm(id, k);
  }
  // The Save button: only when you own everything your avatar wears
  async function saveLook() {
    const ov = document.getElementById('lk-ov'); if (ov && blockers().length) return nope(ov);
    try { if (dirty()) { await save(); draft = fix(myLook()); } tryOn = null; msg = '✓ ' + T('Saved'); try { APP().buzz && APP().buzz(20); } catch (e) {} } catch (e) { msg = e.message; }
    draw();
  }
  function setLook(k, v, light) {
    // Wearing something won in a pack that the costume would hide: back to the kit, so it can be seen
    const hid = ['hd', 'ey', 'nk'].includes(k) && window.FLD3D && FLD3D.fits && !FLD3D.fits(draft.of, k, v);
    draft = { ...draft, [k]: v, ...(k === 'kp' || hid ? { of: 'nofit' } : {}) };
    if (tryOn) { const t = { ...tryOn }; delete t[k]; if (k === 'kp') delete t.of; if (k === 'of') delete t.kp; tryOn = Object.keys(t).length ? t : null; }
    // Outside the changing room (an item won in a pack, "Wear"): saved at once
    if (!inLocker()) { if (data) data.look = draft; LS.set('fld.av', draft); if (saveT) clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; save().catch(() => {}); }, 700); }
    if (light) lookOnly(); else draw();
  }
  // Small changes (the shirt number): update the avatar and the number in place, no redraw, so the list never jumps
  let lookRaf = 0;
  function lookOnly() {
    if (lookRaf) return;
    lookRaf = requestAnimationFrame(() => {
      lookRaf = 0;
      const ov = document.getElementById('lk-ov'); if (!ov) return;
      const n = ov.querySelector('#lk-n'), r = ov.querySelector('#lk-nr');
      if (n) n.textContent = draft.n; if (r && Number(r.value) !== draft.n) r.value = draft.n;
      saveBtn(ov); if (lk3) lk3.set(shown()); else { const a = ov.querySelector('#lk-av'); if (a) a.innerHTML = svg(shown(), { size: 128, full: true }); }
    });
  }
  function saveBtn(ov) { const b = ov.querySelector('#lk-save'); if (!b) return; const lock = blockers().length > 0;
    b.disabled = !lock && !dirty(); b.classList.toggle('locked', lock); b.toggleAttribute('data-nosfx', lock); b.textContent = (lock ? '🔒 ' : '') + T('Save');
    if (lock) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
  const clampN = v => Math.max(1, Math.min(99, Math.round(Number(v)) || 1));

  // The month a season pass look was given, never again after (same list as PASS_LOOKS in api/_season.js)
  const PASS_MONTH = { aurofox: '2027-01', igloo: '2027-01', harlek: '2027-02', pinata: '2027-02', colospring: '2027-03', flowerpot: '2027-03' };
  function monthTag(id) {
    const m = PASS_MONTH[id]; if (!m) return '';
    const s = new Date(m + '-15T12:00:00Z').toLocaleDateString(document.documentElement.lang || 'fr', { month: 'long', year: 'numeric' });
    return `<span class="mtag" data-noi18n>🎟️ ${E(cap(s))}</span>`;
  }
  function tile(id, inner, field) {
    const nf = !fitsNow(field, id), own = owned(), has = own.has(id), on = field ? shown()[field] === id : tab === 'emote' && emPicks(draft).includes(id), pr = priceOf(id), r = rarOf(id), gp = gemsOf(id);
    const tag = has ? monthTag(id) : gp ? `<span class="pr g" data-noi18n>${arm === id ? T('Buy') + ' · ' : ''}💎 ${coinsTxt(gp)}${appStoreOn() ? `<small class="eur">${gemEur(gp)}</small>` : ''}</span>` : pr < 0 ? `<span class="rr">📦 ${T(cap(r))}</span>` : `<span class="pr" data-noi18n>${arm === id ? T('Buy') + ' · ' : '🪙 '}${coinsTxt(pr)}</span>`;
    return `<button class="lk-it ${on ? 'on' : ''} ${has ? '' : 'lock'} ${arm === id ? 'arm' : ''}${nf ? ' nofit' : ''}"${nf ? ' data-nf aria-disabled="true"' : ''} data-it="${id}" data-f="${field || ''}"${r ? ` data-r="${r}" style="--rc:${RARC[r]}"` : ''}>${has && newSet().has(id) ? `<span class="nwi">${T('New')}</span>` : ''}${nf ? '<i class="lk-nf" aria-hidden="true">🚫</i>' : ''}${inner}<span>${E(T(NAMES[id] || id))}</span>${tag}</button>`;
  }
  // Dec 22: an accessory that doesn't go with the costume being worn (hat on a helmet, glasses on a screen...): greyed with 🚫
  const NOFIT = 'This doesn\'t go with your costume.';
  // The two base characters, free for everyone (Dec 27). Each has its own default hair; a hair style the player picked stays
  // Each remembers the hair it had (fld.fmhs); the first time she gets long wavy hair, so she never looks like him with lashes
  const HER = ['hpony', 'bobcut', 'wavy'], hairOf = k => { if ((draft.fm ? 1 : 0) === k) return draft.hs; const m = (LS.get('fld.fmhs', null) || [])[k]; return m && owned().has(m) ? m : k ? 'wavy' : HER.includes(draft.hs) ? 'short' : draft.hs; };
  const asFm = k => ({ ...draft, fm: k, of: 'nofit', ob: 'noob', st: 0, hs: hairOf(k) });
  const fitsNow = (f, id) => !window.FLD3D || !FLD3D.fits || !['hd', 'ey', 'nk'].includes(f) || FLD3D.fits(shown().of, f, id);
  // Accessories the look wears but its costume hides
  const hiddenBy = l => window.FLD3D && FLD3D.fits ? ['hd', 'ey', 'nk'].filter(f => l[f] && l[f] !== 'none' && !FLD3D.fits(l.of, f, l[f])).map(f => T(NAMES[l[f]] || l[f])) : [];
  const hidMsg = () => { const h = hiddenBy(shown()); return h.length ? '🚫 ' + T('Hidden by this costume') + ': ' + h.join(', ') : ''; };
  const ids = type => data ? data.catalog.filter(x => x.type === type).map(x => x.id) : [];
  // Dec 27 (Lukas): what you own comes first, the last thing you got at the very top; what you don't own is in its own part below, grey with a lock.
  // The order comes from fld.got (this phone): every item seen for the first time on the account, oldest first. Tapping an item doesn't move it.
  const BARE = ['none', 'nofit', 'noob'];
  function mineFirst(list) {
    const own = owned(), got = (LS.get('fld.got', null) || {}).got || [], rank = id => BARE.includes(id) ? 1e6 : got.includes(id) ? 1000 + got.indexOf(id) : priceOf(id) !== 0 || gemsOf(id) ? 1 : 0;
    return [...list.filter(id => own.has(id)).sort((a, b) => rank(b) - rank(a)), ...list.filter(id => !own.has(id))];
  }
  function noteGot() {
    if (!data || !data.catalog) return; const id = (LS.get('fld.me', null) || {}).id, old = LS.get('fld.got', null), own = [...owned()];
    if (!old || old.id !== id) return LS.set('fld.got', { id, seen: own, got: LS.get('fld.newIt', []).filter(x => own.includes(x)) });
    const seen = new Set(old.seen), add = own.filter(x => !seen.has(x)).sort((a, b) => RAR.indexOf(rarOf(a)) - RAR.indexOf(rarOf(b))); if (add.length) LS.set('fld.got', { id, seen: own, got: [...old.got, ...add] });
  }
  function lists(list, tl, cls, first) {
    const own = owned(), all = mineFirst(list), mine = all.filter(id => own.has(id)), rest = all.filter(id => !own.has(id)), n = mine.filter(id => !BARE.includes(id)).length, g = h => `<div class="lk-grid ${cls || ''}">${h}</div>`;
    return `<h5 class="lk-h mine">${T('Yours')} <span data-noi18n>${n}</span></h5>${g((first || '') + mine.map(tl).join(''))}${rest.length ? `<h5 class="lk-h">🔒 ${T('To unlock')} <span data-noi18n>${rest.length}</span></h5>${g(rest.map(tl).join(''))}` : ''}`;
  }
  // "12/30": how many of this kind you own (your collection)
  const count = type => { const all = ids(type), own = owned(); return all.length ? `<p class="lk-cnt" data-noi18n>${T('Collection')} ${all.filter(x => own.has(x)).length}/${all.length} · ${T('Tap to preview')}</p>` : ''; };
  const mini = (patch, size) => svg({ ...draft, ...patch }, { size: size || 56, num: false });
  function sw(field, list, colour) {
    return `<div class="lk-sw">${list.map((c, n) => { const v = colour ? n : c, has = colour || owned().has(c), pr = colour ? 0 : priceOf(c);
      return `<button class="${draft[field] === v ? 'on' : ''} ${arm === c ? 'arm' : ''}" style="background:${colour ? c : HC[c]}" data-sw="${field}" data-v="${v}" aria-label="${E(T(NAMES[c] || ('Colour ' + (n + 1))))}">${has ? '' : `<i data-noi18n>${pr < 0 ? '📦' : arm === c ? T('Buy') : '🪙' + pr}</i>`}</button>`; }).join('')}</div>`;
  }
  // Dec 20: how much of each kind you own, in %, so you want to complete it
  const COLL = [['outfit', 'Costumes'], ['kit', 'Kits'], ['hair', 'Hair', ['hair', 'hc']], ['acc', 'Accessories', ['head', 'eyes', 'neck']], ['hold', 'Objects'], ['frame', 'Frames'], ['badge', 'Badges'], ['cel', 'Celebrations'], ['emote', 'Emotes']];
  function collection(own, all) {
    return `<h4>${T('Collection')}</h4><div class="pk-coll">${COLL.map(([k, t, types]) => {
      const list = all.filter(x => (types || [k]).includes(x.type)), n = list.filter(x => own.has(x.id)).length, pc = Math.floor(n / Math.max(1, list.length) * 100);
      return list.length ? `<div><span>${T(t)} <b data-noi18n>${n}/${list.length}</b></span><i><i style="width:${pc}%"></i></i></div>` : '';
    }).join('')}</div>`;
  }
  function body() {
    if (!data) return '<p class="muted" style="text-align:center">…</p>';
    if (tab === 'packs') {
      const own = owned(), all = data.catalog.filter(winnable), mine = all.filter(x => own.has(x.id)).length;
      // Packs with gems (Dec 7): shown where the server says they may exist (flag on); greyed for minors and blocked countries
      const L = data.loot || { why: 'off' }, gemPk = L.why !== 'off';
      const pct = v => (Math.round(v * 1000) / 1000).toString().replace('.', (document.documentElement.lang || 'fr') === 'en' ? '.' : ',') + '%';
      const free = `<div class="pk pk-free">${FAN}<div class="pk-info"><b>${T('Free daily pack')}</b>${dailyOdds()}
        <div class="pk-btns">${data.freePack ? `<button class="btn" data-open="free" data-pay="free">${T('Open')} · ${T('Free')}</button>` : `<button class="btn ghost" disabled>${T('Come back tomorrow')}</button>`}</div></div></div>`;
      return `<div class="pk-list">${free}${(data.boxes || []).map(pk => `<div class="pk pk-${pk.id}"><div class="pk-art">?</div><div class="pk-info"><b>${T(PKN[pk.id] || pk.id)}</b>
        <span class="small muted">${pk.n} ${T(pk.n > 1 ? 'items' : 'item')} · ${T('chance per item')}</span>
        <div class="pk-odds">${RAR.filter(r => pk.odds[r] > 0).map(r => `<span style="--rc:${RARC[r]}" data-noi18n>${T(cap(r))} ${String(pk.odds[r]).replace('.', (document.documentElement.lang || 'fr') === 'en' ? '.' : ',')}%</span>`).join('')}</div>
        <details class="pk-det"><summary>${T('Chance of each item')}</summary>${RAR.filter(r => pk.odds[r] > 0).map(r => { const n = (data.poolN || {})[r] || 1; return `<div data-noi18n><span style="color:${RARC[r]}">${T(cap(r))}</span> ${pct(pk.odds[r])} · ${n} ${T('items')} · ${pct(pk.odds[r] / n)} ${T('each')}</div>`; }).join('')}<div>${T(pk.n > 1 ? 'Each item is drawn on its own, never the same one twice in a pack.' : 'One draw.')}</div></details>
        <div class="pk-btns"><button class="btn ${arm === 'pk:' + pk.id + ':coins' ? 'arm' : ''}" data-open="${pk.id}" data-pay="coins" data-noi18n>${arm === 'pk:' + pk.id + ':coins' ? T('Tap again to open') : T('Open')} · 🪙 ${coinsTxt(pk.price)}</button>
        ${gemPk ? `<button class="btn gem ${arm === 'pk:' + pk.id + ':gems' ? 'arm' : ''}" data-open="${pk.id}" data-pay="gems" data-noi18n ${L.ok || L.why === 'age?' ? '' : 'disabled'}>${arm === 'pk:' + pk.id + ':gems' ? T('Tap again to open') : T('Open')} · 💎 ${coinsTxt(pk.gems)}${appStoreOn() ? `<small class="eur">${gemEur(pk.gems)}</small>` : ''}</button>` : ''}</div>
        <div class="pk-btns pk-x5"><button class="btn ghost ${arm === 'pk:' + pk.id + ':coins:5' ? 'arm' : ''}" data-open="${pk.id}" data-pay="coins" data-x="5" data-noi18n>${arm === 'pk:' + pk.id + ':coins:5' ? T('Tap again to open') : T('Open') + ' ×5'} · 🪙 ${coinsTxt(pk.price * 5)}</button>
        ${gemPk ? `<button class="btn ghost ${arm === 'pk:' + pk.id + ':gems:5' ? 'arm' : ''}" data-open="${pk.id}" data-pay="gems" data-x="5" data-noi18n ${L.ok || L.why === 'age?' ? '' : 'disabled'}>${arm === 'pk:' + pk.id + ':gems:5' ? T('Tap again to open') : T('Open') + ' ×5'} · 💎 ${coinsTxt(pk.gems * 5)}</button>` : ''}</div></div></div>`).join('')}</div>
        ${collection(own, all)}
        <p class="pk-note" data-noi18n>${T('Collection')} ${mine}/${all.length} · ${Math.floor(mine / Math.max(1, all.length) * 100)}%<br>${T('Duplicates give coins back')}: ${RAR.map(r => `${T(cap(r))} +${(data.dupBack || {})[r] || 0}`).join(' · ')}</p>
        <p class="pk-note">${T('Looks only. No advantage in duels.')}</p>
        ${!gemPk ? `<p class="pk-note">${T('Packs open with coins you win by playing. They can never be bought with money or gems.')}</p>`
          : `<p class="pk-note">${T(L.why === 'minor' ? 'Packs with gems are for players aged 18 and over. Use coins.' : L.why === 'country' ? 'Packs with gems are not available in your country. Use coins.' : 'Packs open with coins won by playing, or with gems (18+).')}</p>`}
        <p class="pk-note">${T('Nothing from a pack can be sold, traded or turned into money.')}</p>`;
    }
    if (tab === 'gems') {
      // 💎 Gems (Dec 7): bought with money later (Apple / Google), a few from the season pass. Exclusive looks, shown with
      // their price, nothing random, and the season pass premium track. Never packs, never points or power-ups.
      const gl = data.catalog.filter(x => x.gems), art = x => x.type === 'kit' ? svg({ ...draft, kp: x.id }, { size: 56 }) : x.type === 'frame' ? mini({ fr: x.id }) : `<span class="em">${(x.type === 'badge' ? BADGE : EMO)[x.id] || '💎'}</span>`;
      const sp = LS.get('fld.sp', null), hrs = Math.max(1, Math.ceil(((data.shopNext || 0) - Date.now()) / 3600e3));
      const dsArt = x => { const f = FIELD[x.type] || ''; return x.type === 'outfit' ? svg({ ...draft, of: x.id, st: 0 }, { size: 52, full: true }) : x.type === 'hold' ? holdSvg(x.id, draft, 56) : x.type === 'kit' ? svg({ ...draft, kp: x.id, of: 'nofit' }, { size: 56 }) : x.type === 'frame' ? mini({ fr: x.id }) : x.type === 'badge' ? `<span class="em"><i class="bdg b-${BADGE_ANIM[x.id] || 'bob'}">${BADGE[x.id]}</i></span>` : x.type === 'emote' ? `<span class="em">${EMO[x.id]}</span>` : x.type === 'cel' ? celArt(x.id, 60) : f ? mini({ [f]: x.id, ...(['hs', 'hc', 'hd', 'ey'].includes(f) ? { of: 'nofit' } : {}) }) : `<span class="em">🎁</span>`; };
      const ds = (data.shop || []).map(d => ({ ...d, ...(data.catalog.find(x => x.id === d.id) || {}) }));
      const fOf = x => x.type === 'emote' ? '' : FIELD[x.type] || (window.FLDAvatar && FLDAvatar.slotOf ? FLDAvatar.slotOf(x.id) : '');
      return `${ds.length ? `<div class="ds-h"><h4>${T("Today's shop")}</h4><span class="ds-t">⏱ ${T('New items in')} <b data-noi18n>${hrs} h</b></span></div>
        <div class="lk-grid">${ds.map(x => tile(x.id, dsArt(x), fOf(x))).join('')}</div>
        <p class="gm-note">${T('Everything else comes from packs. Win gems by playing: duels, levels and ranks.')}</p>
        <h4>${T('Gem exclusives')}</h4>` : ''}<div class="lk-grid">${gl.map(x => tile(x.id, art(x), FIELD[x.type] || '')).join('')}</div>
        <div class="gm-pass"><span style="font-size:1.6rem">🎟️</span><span style="flex:1;min-width:0"><b>${T('Season pass premium')}</b><span class="small muted">${T('All premium rewards this season')}</span></span>${sp && sp.prem ? '<b style="color:var(--accent)">✓</b>' : `<button class="btn ${arm === 'gm:pass' ? 'arm' : ''}" id="gm-pass" data-noi18n>💎 ${coinsTxt(300)}${appStoreOn() ? `<small class="eur">${gemEur(300)}</small>` : ''}</button>`}</div>
        ${gemShop()}
        <p class="gm-note">${T(data.loot && data.loot.why !== 'off' ? 'Gems never buy points or power-ups.' : 'Gems never open packs and never buy points or power-ups.')}</p>
        ${(data.gemLog || []).length ? `<h4>${T('History')}</h4><div class="lk-log">${data.gemLog.map(x => `<div><span>${E(why(x.why))}</span><b class="${x.n < 0 ? 'neg' : ''}" data-noi18n>${x.n > 0 ? '+' : '−'}${coinsTxt(Math.abs(x.n))} 💎</b></div>`).join('')}</div>` : ''}`;
    }
    if (tab === 'hold') return `${count('hold')}${lists(ids('hold'), id => tile(id, holdSvg(id, draft, 56), 'ob'))}`;
    if (tab === 'face') return `<h4>${T('Character')}</h4><div class="lk-fm">${[0, 1].map(k => `<button data-fm="${k}" aria-pressed="${(draft.fm ? 1 : 0) === k}" aria-label="${E(T(k ? 'Female character' : 'Male character'))}">${svg(asFm(k), { size: 92, full: true })}</button>`).join('')}</div>
      <h4>Skin</h4>${sw('sk', SKIN.slice(0, 6), true)}
      <h4>Hair</h4>${count('hair')}${lists(ids('hair'), id => tile(id, mini({ hs: id, hd: 'none', of: 'nofit' }), 'hs'))}
      <h4>Hair colour</h4>${sw('hc', mineFirst(ids('hc')))}`;
    // Dec 20: Accessories = 3 slots you wear together: headwear, glasses, jewellery
    if (tab === 'acc') {
      const S = [['head', 'Headwear', 'hd'], ['eyes', 'Glasses', 'ey'], ['neck', 'Jewellery', 'nk']], cur = S.find(x => x[0] === sub) || S[0];
      const art = id => cur[0] === 'neck' && window.FLD3D ? `<img class="lk-chest" alt="" src="${FLD3D.snap({ ...draft, nk: id, of: 'nofit', st: 0 }, { size: 64, chest: true, face: .3 })}">` : mini({ [cur[2]]: id, of: cur[0] === 'head' || !fitsNow(cur[2], id) ? 'nofit' : shown().of });
      return `<div class="lk-sub">${S.map(([k, t]) => `<button aria-pressed="${k === cur[0]}" data-sub="${k}">${T(t)}</button>`).join('')}</div>${count(cur[0])}
        ${lists(ids(cur[0]), id => tile(id, art(id), cur[2]), '', tile('none', `<span class="em">🚫</span>`, cur[2]))}`;
    }
    if (tab === 'kit') return `<h4>${T('Costumes')}</h4>${count('outfit')}${lists(ids('outfit'), id => tile(id, id === 'nofit' ? svg({ ...draft, of: 'nofit', st: 0 }, { size: 52, full: true }) : svg({ ...draft, of: id, st: 0 }, { size: 52, full: true }), 'of'), 'lk-tall')}
      <h4>Kit</h4>${lists(ids('kit'), id => tile(id, svg({ ...draft, kp: id, of: 'nofit' }, { size: 56 }), 'kp'))}
      <h4>Main colour</h4>${sw('k1', KIT, true)}<h4>Second colour</h4>${sw('k2', KIT, true)}
      <h4>${T('Boots')}</h4>${sw('bt', BOOT, true)}
      <h4>Number</h4><div class="lk-num"><button data-num="-1" aria-label="−1">−</button><b id="lk-n" data-noi18n>${clampN(draft.n)}</b><button data-num="1" aria-label="+1">+</button></div>
      <input type="range" class="lk-nr" id="lk-nr" min="1" max="99" step="1" value="${clampN(draft.n)}" aria-label="Number">`;
    if (tab === 'frame') return `${count('frame')}${lists(ids('frame'), id => tile(id, mini({ fr: id }), 'fr'))}`;
    if (tab === 'badge') return `${count('badge')}${lists(ids('badge'), id => tile(id, `<span class="em"><i class="bdg b-${BADGE_ANIM[id] || 'bob'}">${BADGE[id]}</i></span>`, 'bd'))}`;
    if (tab === 'cel') return `<div class="lk-pick"><span><b>${T('My celebration')} · ${E(T(NAMES[draft.cel] || draft.cel))}</b><p>${T('Plays by itself when your players score or assist.')}</p></span></div>${count('cel')}${lists(ids('cel'), id => tile(id, celArt(id, 84), 'cel'))}`;
    if (tab === 'emote') { const em = emPicks(draft); return `<div class="lk-pick em"><b>${T('My emotes in duels')} <span data-noi18n>${em.length}/${EM_MAX}</span></b><div class="lk-slots">${em.map(x => `<button data-unem="${x}" aria-label="${E(T('Take off'))}: ${E(T(NAMES[x]))}">${EMO[x]}<small aria-hidden="true">✕</small></button>`).join('')}${'<i></i>'.repeat(EM_MAX - em.length)}</div></div>${count('emote')}${lists(ids('emote'), id => tile(id, `<span class="em">${EMO[id]}</span>`, ''))}`; }
    // Coins: earn, buy (only once Apple purchases are on), history
    const p = data.pay;
    return `<div class="lk-log"><div><span>${T('Each point you score in an online duel')}</span><b>+1</b></div><div><span>${T('Daily bonus')}</span><b>+${p.daily}</b></div>
      <div><span>${T('Tier bonus')} (${T('Silver')} → ${T('Diamond')})</span><b data-noi18n>+5% → +20%</b></div>${APP().DOTD ? `<div><span>🔥 ${T("Match of the week: Saturday's duel of the day")}</span><b>×2</b></div>` : ''}
      <div><span>💎 ${T('Gems per online duel (win 2, otherwise 1, max 6 a day)')}</span><b data-noi18n>+1/+2</b></div><div><span>🎁 ${T('Free daily pack')}</span><b>1</b></div><div><span>⭐ ${T('Each level up (gems every 5 levels, an item every 10)')}</span><b>+50</b></div></div>
      <p class="gm-note">${T('Coins are only won by playing, never bought.')}</p>
      ${window.NATIVE ? '' : `<h4>${T('Code')}</h4>
      <div class="lk-code"><input id="lk-code" placeholder="COIN-XXXX-XXXX" autocomplete="off" autocapitalize="characters" maxlength="20"><button class="btn" id="lk-use">${T('Use')}</button></div>`}
      ${data.canTest ? '<button class="btn ghost" id="lk-test">+1000 test coins</button>' : ''}
      ${data.log.length ? `<h4>${T('History')}</h4><div class="lk-log">${data.log.map(x => `<div><span>${E(why(x.why))}</span><b class="${x.n < 0 ? 'neg' : ''}" data-noi18n>${x.n > 0 ? '+' : '−'}${coinsTxt(Math.abs(x.n))}</b></div>`).join('')}</div>` : ''}`;
  }
  function why(w) {
    w = String(w || '');
    if (w.startsWith('shop:')) return T(NAMES[w.slice(5)] || 'Shop');
    if (w.startsWith('duel:')) return T('Online duel');
    if (w.startsWith('apple:') || w.startsWith('google:')) return T('Gems bought');
    if (w.startsWith('pass:')) return T('Season pass premium');
    if (w === 'Season pass') return T('Season pass');
    if (w.startsWith('pack:')) return T(PKN[w.slice(5)] || 'Pack');
    if (w.startsWith('ad:')) return T('Ad watched');
    if (w.startsWith('creator:')) return T('Creator code') + ' ' + w.slice(8);
    if (w === 'dup') return T('Duplicates');
    if (w === 'back') return T('Welcome back');
    if (w === 'gift') return T('Gift from Live Duel');
    if (w === 'giftback') return T('Correction');
    if (w.startsWith('level:')) return T('Level') + ' ' + w.slice(6);
    if (w.startsWith('tier:')) return T('Promotion') + ' · ' + T(cap(w.slice(5)));
    return T({ welcome: 'Welcome gift', daily: 'Daily bonus', test: 'Test', code: 'Code' }[w] || w.replace(/^\w+:/, '') || 'Coins');
  }
  function draw() { drawLk(); spPaint(); }
  function drawLk() {
    const ov = document.getElementById('lk-ov'); if (!ov) return;
    const sc = ov.querySelector('.lk-body') ? ov.querySelector('.lk-body').scrollTop : 0;
    const blk = blockers(), b0 = blk[0] && blk[0][1], cost = !b0 ? '' : gemsOf(b0) > 0 ? '💎 ' + coinsTxt(gemsOf(b0)) : priceOf(b0) > 0 ? '🪙 ' + coinsTxt(priceOf(b0)) : '';
    ov.innerHTML = `<div class="lk-hd"><h2>${T('Changing room')}</h2><button class="lk-x" id="lk-close">${T('Close')}</button><button class="lk-x lk-save" id="lk-save">${T('Save')}</button></div>
      <div class="lk-prev"><span class="lk-wallet"><button class="coinpill" id="lk-coins" aria-label="${E(T('Coins'))}">🪙 <span data-noi18n>${data ? coinsTxt(data.coins) : '…'}</span></button><button class="gempill" id="lk-gems" aria-label="${E(T('Gems'))}">💎 <span data-noi18n>${data ? coinsTxt(data.gems || 0) : '…'}</span></button>${data && data.daily ? `<button class="lk-gift" id="lk-gift">🎁 +${data.dailyN}</button>` : ''}</span><button id="lk-av" aria-label="${E(T('Celebrate'))}">${window.FLD3D ? '<span id="lk-3d"></span>' : svg(shown(), { size: 128, full: true })}</button><span class="av-tag" id="lk-tag">${badgeTag(shown().bd)}</span>${fireTier(draft) && !tryOn ? `<span class="lk-streak" data-noi18n>🔥 ${draft.st} ${T('wins in a row')}</span>` : ''}</div>
      <div class="lk-msg" id="lk-msg">${E(msg)}</div>
      ${blk.length ? `<div class="lk-blk"><span class="lk-uns">${blk.map(([k, id]) => `<button class="lk-un" data-un="${k}" aria-label="${E(T('Take off'))}: ${E(T(NAMES[id] || id))}">🔒 <span>${E(T(NAMES[id] || id))}</span> <i aria-hidden="true">✕</i></button>`).join('')}</span><button class="lk-get" id="lk-get">${T('Get it')}${cost ? ` · <span data-noi18n>${cost}</span>` : ''}</button></div>` : ''}
      <div class="lk-tabs">${TABS.map(([k, t]) => `<button aria-pressed="${tab === k}" data-tab="${k}">${T(t)}</button>`).join('')}</div>
      <div class="lk-body">${body()}</div>`;
    // Opened straight on a tab further right (Packs, Gems): bring that tab into view
    const tb = ov.querySelector('.lk-tabs [aria-pressed="true"]'), tr = ov.querySelector('.lk-tabs');
    if (tb && tr && (tb.offsetLeft + tb.offsetWidth > tr.scrollLeft + tr.clientWidth || tb.offsetLeft < tr.scrollLeft)) tr.scrollLeft = tb.offsetLeft - 16;
    // The 3D avatar keeps turning between redraws: same canvas, new look
    const ph = ov.querySelector('#lk-3d');
    if (ph) { if (lk3el && lk3 && lk3el.isConnected === false) { ph.replaceWith(lk3el); lk3.set(shown()); } else { lk3el = document.createElement('span'); lk3el.className = 'lk-3d'; ph.replaceWith(lk3el); lk3 = window.FLD3D.mount(lk3el, shown(), { face: .45, drag: true, room: .18, auto: 9 }); } }
    // Put the list back where it was, once the avatar is back in place (before that the list is taller and the position gets cut)
    const lb = ov.querySelector('.lk-body'); lb.scrollTop = sc; if (sc) requestAnimationFrame(() => { if (lb.isConnected && Math.abs(lb.scrollTop - sc) > 2) lb.scrollTop = sc; });
    ov.querySelector('#lk-close').onclick = closeLocker;
    ov.querySelector('#lk-save').onclick = saveLook; saveBtn(ov);
    ov.querySelectorAll('[data-unem]').forEach(b => b.onclick = () => { arm = null; msg = ''; pickEmote(b.dataset.unem); });
    ov.querySelectorAll('[data-un]').forEach(b => b.onclick = () => takeOff(b.dataset.un));
    const gi = ov.querySelector('#lk-get'); if (gi) gi.onclick = () => getIt(blk[0]);
    ov.querySelector('#lk-coins').onclick = () => { closeLocker(); toShop('earn'); };
    ov.querySelector('#lk-gems').onclick = () => { closeLocker(); toShop('gems'); };
    const gpb = ov.querySelector('#gm-pass'); if (gpb) gpb.onclick = passWithGems;
    const g = ov.querySelector('#lk-gift'); if (g) g.onclick = () => run({ action: 'daily' }, '🎁 +' + data.dailyN);
    const t = ov.querySelector('#lk-test'); if (t) t.onclick = () => run({ action: 'test' }, '+1000 🪙 · +100 💎');
    // Tap the avatar: with an object in hand, it takes turns: the object's animation, then the celebration
    ov.querySelector('#lk-av').onclick = () => { const l = shown(); if (lk3 && l.ob && l.ob !== 'noob' && (tapN++ % 2 === 0)) { lk3.play('ob'); return; } celebratePreview(ov.querySelector('#lk-av'), l.cel); };
    ov.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { sub = b.dataset.sub; arm = null; msg = ''; draw(); });
    ov.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; arm = null; msg = ''; draw(); ov.querySelector('.lk-body').scrollTop = 0; });
    ov.querySelectorAll('[data-num]').forEach(b => b.onclick = () => setLook('n', clampN(clampN(draft.n) + Number(b.dataset.num)), true));
    const nr = ov.querySelector('#lk-nr'); if (nr) nr.oninput = () => setLook('n', clampN(nr.value), true);
    ov.querySelectorAll('[data-gpack]').forEach(b => b.onclick = async () => {
      if (b.disabled) return; b.disabled = true;
      try { await buyGemsFlow(b.dataset.gpack); } catch (e) { msg = e.message || ''; draw(); } finally { b.disabled = false; }
    });
    ov.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openPack(b.dataset.open, b.dataset.pay || 'coins', Number(b.dataset.x) || 1));
    ov.querySelectorAll('[data-fm]').forEach(b => b.onclick = () => { const k = Number(b.dataset.fm); if ((draft.fm ? 1 : 0) === k) return; msg = ''; const hs = hairOf(k), m = LS.get('fld.fmhs', null) || []; m[1 - k] = draft.hs; LS.set('fld.fmhs', m); draft.hs = hs; setLook('fm', k); });
    ov.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => {
      const f = b.dataset.sw, v = f === 'hc' ? b.dataset.v : Number(b.dataset.v);
      if (f === 'hc' && !owned().has(v)) return preview(v, f);
      msg = ''; setLook(f, v);
    });
    ov.querySelectorAll('[data-it]').forEach(b => b.onclick = () => {
      const id = b.dataset.it, f = b.dataset.f; if (newSet().has(id)) { seenNew(id); const n = b.querySelector('.nwi'); if (n) n.remove(); }
      if (b.hasAttribute('data-nf')) { arm = null; msg = '🚫 ' + T(NOFIT); draw(); const t = ov.querySelector(`[data-it="${id}"]`); if (t) t.classList.add('no'); return; }
      if (!owned().has(id)) return preview(id, f, b);
      arm = null; msg = '';
      if (f === 'cel') { setLook(f, id); celebratePreview(ov.querySelector('#lk-av'), id); return; }
      if (!f) { pickEmote(id); return; }
      if (f === 'of') { draft = { ...draft, of: id }; if (tryOn) { tryOn = { ...tryOn }; delete tryOn.of; } msg = hidMsg(); }
      setLook(f, id);
      if (f === 'ob') playOb();
    });
  }
  // Dec 20: tap anything you don't own yet: your avatar wears it for a moment and plays its animation.
  // Shop items: a 2nd tap buys. Pack items: it says which pack rarity. Gem items: a 2nd tap buys with gems.
  function preview(id, f, b) {
    const gp = gemsOf(id), pr = priceOf(id);
    const sale = gp > 0 || pr > 0;
    if (arm === id && sale) return buyOrArm(id, f, b);
    arm = sale ? id : null;
    if (f) { tryOn = { ...(tryOn || {}), [f]: id }; if (f === 'kp') tryOn.of = 'nofit'; if (f === 'of') delete tryOn.kp; }
    msg = sale ? T('Tap again to buy') : '📦 ' + T('Only in packs') + ' · ' + T(cap(rarOf(id) || 'common')) + ' · ' + T('Shop tab');
    if (f === 'of' && hidMsg()) msg += ' · ' + hidMsg();
    draw();
    try { APP().buzz && APP().buzz(8); } catch (e) {}
    if (!f) previewEmote(id);
    else if (f === 'cel') celebratePreview(document.getElementById('lk-av'), id);
    else if (f === 'ob') playOb();
    else if (lk3 && lk3el && lk3el.isConnected) setTimeout(() => lk3 && lk3.play(f === 'bd' || f === 'fr' ? 'wave' : shown().cel || 'pump'), 60);
  }
  function celebratePreview(el, cel) { if (lk3 && lk3el && lk3el.isConnected) { lk3.play(cel); sparks(el, cel); return; } const s = el.firstElementChild; if (!s) return; s.classList.remove(...[...s.classList].filter(c => c.startsWith('c-'))); void s.getBoundingClientRect(); s.classList.add('c-' + cel); sparks(el, cel); setTimeout(() => s.classList.remove('c-' + cel), 1700); }
  // Dec 23: tap an emote you own to put it in your 5 for duels, tap it again to take it out (at least one stays)
  function pickEmote(id) {
    const em = emPicks(draft), has = em.includes(id), stop = has ? em.length < 2 : em.length >= EM_MAX;
    if (stop) { msg = T(has ? 'Keep at least one emote.' : '5 emotes at most. Take one off first.'); draw(); } else setLook('em', (has ? em.filter(x => x !== id) : [...em, id]).join(','));
    if (stop) { const t = document.querySelector('#lk-ov .lk-slots'); if (t) t.classList.add('nope'); }
    if (!has) previewEmote(id);
  }
  // Tap an emote (Dec 7): the avatar plays it, with the emoji bubble above its head. Locked ones play too, before you buy.
  function previewEmote(id) {
    const el = document.getElementById('lk-av'); if (!el) return;
    document.querySelectorAll('.av-bub.lkb').forEach(x => x.remove());
    const r = el.getBoundingClientRect(), b = document.createElement('div'); b.className = 'av-bub lkb';
    b.textContent = EMO[id]; if (EMO_TXT[id]) { const s = document.createElement('small'); s.textContent = EMO_TXT[id]; b.appendChild(s); }
    b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = Math.max(8, r.top + r.height * .02) + 'px'; if (!(id === 'sign67' && lk3)) { document.body.appendChild(b); setTimeout(() => b.remove(), 2400); }
    if (lk3 && lk3el && lk3el.isConnected) lk3.play('em:' + id);
    emoSound(id);
    try { APP().buzz && APP().buzz(8); } catch (e) {}
  }
  // The held object's own animation (guitar strums, firework flies off...), right after picking it
  function playOb() { if (lk3 && lk3el && lk3el.isConnected) setTimeout(() => lk3 && lk3.play('ob'), 60); }
  // First tap on a locked item: show "Buy · price". Second tap: buy it and put it on.
  async function buyOrArm(id, field, el) {
    if (arm !== id) { arm = id; msg = ''; draw(); if (!field) previewEmote(id); return; }
    arm = null;
    const gp = gemsOf(id);
    if (data && (gp ? (data.gems || 0) < gp : data.coins < priceOf(id))) { msg = T(gp ? 'Not enough gems yet.' : 'Not enough coins yet.'); draw(); const t = document.querySelector(`[data-it="${id}"]`); if (t) t.classList.add('no'); return; }
    try {
      await api({ action: 'buy', item: id }); msg = '✓ ' + T(NAMES[id] || id);
      try { APP().buzz && APP().buzz([30, 40, 60]); APP().sfx && APP().sfx('power'); } catch (e) {}
      if (field) { setLook(field, id); if (field === 'cel') celebratePreview(document.getElementById('lk-av'), id); if (field === 'ob') playOb(); } else { draw(); previewEmote(id); }
    } catch (e) { msg = e.message; draw(); }
  }
  function packOnly() { arm = null; msg = '📦 ' + T('Only in packs'); draw(); }
  // Season pass premium track for this season, paid with gems (first tap arms, second tap buys)
  async function passWithGems() {
    if (arm !== 'gm:pass') { arm = 'gm:pass'; msg = T('Tap again to unlock the premium track for this season'); draw(); return; }
    arm = null;
    try {
      const b = await api({ action: 'passgems' });
      msg = b.pass && b.pass.premium ? '⭐ ' + T('Premium track unlocked') : '';
      try { localStorage.removeItem('fld.sp'); } catch (e) {}
      if (window.FLDSeason) { FLDSeason.load(true); }
      try { APP().sfx && APP().sfx('win'); } catch (e) {}
    } catch (e) { msg = e.message; }
    draw(); card();
  }

  // ---------- Packs (Dec 6) ----------
  // First tap: "Tap again to open". Second tap: pay, then the opening (packopen.js).
  async function openPack(pid, pay, times) {
    if (window.FLDCtl && !FLDCtl.ok('packs')) return;
    times = times === 5 ? 5 : 1;
    const free = pid === 'free', pk = free ? { id: 'free', price: 0, gems: 0 } : data && (data.boxes || []).find(x => x.id === pid); if (!pk) return;
    const gem = pay === 'gems';
    if (gem && data.loot && data.loot.why === 'age?') { if (await askAge()) { arm = 'pk:' + pid + ':gems'; draw(); } return; }
    const ak = 'pk:' + pid + ':' + pay + (times > 1 ? ':5' : '');
    if (gem ? data.gems < pk.gems * times : data.coins < pk.price * times) { arm = null; msg = T(gem ? 'Not enough gems yet.' : 'Not enough coins yet.'); draw(); return; }
    const k = pid === 'goldpk' ? 'gold' : pid;
    if (!free && arm !== ak) { arm = ak; msg = ''; draw(); return; }
    arm = null;
    const ov = document.createElement('div'); ov.className = 'pko pk-' + pid; ov.setAttribute('role', 'dialog');
    document.body.appendChild(ov);
    // Dec 27: the pack is torn open by hand and the cards come one by one, worst first and the best one last (packopen.js).
    // Each picture is drawn once with the look worn when the pack was opened: "Wear" on one card must not change the others.
    const T0 = g => T(NAMES[g.id] || g.id);
    let b; const got = api(free ? { action: 'freepk' } : { action: 'open', pack: pid, ...(times > 1 ? { times } : {}), ...(gem ? { pay: 'gems' } : {}) }).then(r => {
      b = r; b.got = b.got.map((g, k) => ({ ...g, k })).sort((x, y) => RAR.indexOf(x.rar) - RAR.indexOf(y.rar) || x.k - y.k);
      b.got.forEach(g => { if (!g.dup) markNew(g.id); }); draw();
      return b.got.map(g => ({ lv: Math.max(0, RAR.indexOf(g.rar)), color: RARC[g.rar], art: () => art(g), type: T(KIND[g.type] || 'Object'), name: E(T0(g)), rar: T(cap(g.rar)), isNew: !g.dup, dup: g.dup ? `${T('Duplicate')} +${g.back} 🪙` : '' }));
    });
    const art = g => g.art || (g.art = `<span class="po-pic">${artOf(g, g.type === 'hold' ? 210 : 150)}</span>`);
    try { await FLDPack.run(ov, { k, n: times, got, ...(free ? { tier: got.then(() => b.tier || 'bronze') } : {}) }); }
    catch (e) { ov.remove(); msg = e.message; draw(); return; }
    const best = Math.max(...b.got.map(g => RAR.indexOf(g.rar)));
    // Everything together at the end, with "Wear"
    const paint = () => {
      ov.innerHTML = `<h2 class="pko-t" style="margin:0;font-family:var(--display);font-size:1.8rem;color:${best >= 3 ? RARC.legendary : 'var(--text)'}">${T(best >= 3 ? 'Legendary!' : best === 2 ? 'Epic!' : PKN[free ? { silver: 'silver', gold: 'goldpk' }[b.tier] || 'bronze' : pid])}${b.opened > 1 ? ' ×' + b.opened : ''}</h2>
        <div class="pko-cards ${b.got.length > 3 ? 'many' : ''}">${b.got.map((g, k) => { const f = FIELD[g.type], on = f && draft[f] === g.id;
        return `<button class="pkc up ${g.rar} ${on ? 'on' : ''}" style="--rc:${RARC[g.rar]}" data-g="${k}">${g.dup ? '' : `<span class="nw">${T('New')}</span>`}<span class="ty">${T(KIND[g.type] || 'Object')}</span>${art(g)}<span>${E(T0(g))}</span><span class="rr">${T(cap(g.rar))}</span>${g.dup ? `<span class="dp" data-noi18n>${T('Duplicate')} +${g.back} 🪙</span>` : f ? `<span class="dp">${on ? '✓' : T('Wear')}</span>` : ''}</button>`; }).join('')}</div>
        <button class="btn" id="pko-ok">${T('Continue')}</button>`;
      ov.querySelector('#pko-ok').onclick = () => { ov.remove(); draw(); };
      ov.querySelectorAll('[data-g]').forEach(c => c.onclick = () => {
        const g = b.got[Number(c.dataset.g)], f = FIELD[g.type]; seenNew(g.id);
        if (f) { setLook(f, g.id); paint(); } else if (g.type === 'emote') previewEmote(g.id);
      });
    };
    paint();
  }

  // ---------- Welcome pack (Dec 22) ----------
  // Right after the guided first duel: one object that moves, always the same small list (WELCOME_POOL in api/_coins.js), held at once.
  // Signed in: the server draws it (once per account). Guest: drawn here, kept in fld.wpk, and given to the account at sign-in (api() above).
  // done(create) is called when it closes: create = true when the guest wants an account now.
  const WPOOL = { bigpizza: 'epic', surfb: 'epic', skate: 'epic', boombox: 'epic', guitar: 'rare', lasso: 'rare', jugballs: 'rare', umbrella: 'epic' };
  async function welcomePack(done) {
    const guest = !isIn();
    if (LS.get('fld.wpk', null)) return done(false);
    const ask = guest ? null : api({ action: 'welcomepk' }).then(b => b.got || null, () => null);
    if (ask && !(await ask)) { LS.set('fld.wpk', { done: 1 }); return done(false); }
    const ov = document.createElement('div'); ov.className = 'pko wpk'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = `<h2>${T('Your welcome pack')}</h2><button class="btn" id="wp-open">${T('Open')}</button>`;
    document.body.appendChild(ov);
    const pk = FLDPack.pack({ k: 'free', trail: (x, y) => sp.trail(x, y), area: ov }), sp = FLDPack.sparks(ov); ov.insertBefore(pk.el, ov.querySelector('#wp-open'));
    const openIt = async () => {
      if (ov.classList.contains('go')) return; ov.classList.add('go'); ov.querySelector('#wp-open').style.visibility = 'hidden';
      const keys = Object.keys(WPOOL), id = guest ? keys[Math.floor(Math.random() * keys.length)] : (await ask).id, rar = WPOOL[id] || 'rare';
      if (guest) {
        LS.set('fld.wpk', { id, at: Date.now() }); LS.set('fld.own', [...new Set([...LS.get('fld.own', []), id])]);
        const l = { ...fix(myLook()), ob: id }; delete l.st; LS.set('fld.av', l); LS.set('fld.introLook', l);
      } else {
        LS.set('fld.wpk', { id, at: Date.now(), done: 1 });
        const l = fix(myLook()); if (l.ob !== id && (!l.ob || l.ob === 'noob')) { draft = { ...l, ob: id }; data.look = draft; save().catch(() => {}); } // an account with no saved look yet
      }
      await new Promise(r => setTimeout(r, 380)); if (!ov.isConnected) return;
      const look = { ...fix(myLook()), ob: id, st: 0 };
      ov.style.setProperty('--rc', RARC[rar]);
      ov.innerHTML = `<div class="wpk-av"><span></span></div><h2>${E(T(NAMES[id] || id))}</h2><span class="rr">${T(cap(rar))}</span>
        <div class="btns">${guest ? `<button class="btn" id="wp-acc">${T('Create my account to keep it')}</button><button class="btn ghost" id="wp-ok">${T('Later')}</button>` : `<button class="btn" id="wp-ok">${T('Play')}</button>`}</div>`;
      const box = ov.querySelector('.wpk-av>span'); let a3 = null;
      if (window.FLD3D) { a3 = FLD3D.mount(box, look, { face: .35, drag: true, room: .12, big: true }); setTimeout(() => ov.isConnected && a3.play('ob'), 350); box.onclick = () => a3.play('ob'); }
      else box.innerHTML = svg(look, { size: 220, full: true });
      FLDPack.sparks(ov).burst(RAR.indexOf(rar)); try { APP().sfx && APP().sfx('win'); APP().buzz && APP().buzz([40, 60, 120]); } catch (e) {}
      const bye = acc => { if (a3) a3.stop(); ov.remove(); card(); done(acc); };
      ov.querySelector('#wp-ok').onclick = () => bye(false);
      const ac = ov.querySelector('#wp-acc'); if (ac) ac.onclick = () => bye(true);
    };
    pk.torn.then(openIt); ov.querySelector('#wp-open').onclick = pk.open;
  }

  // "New!" on items won from packs until the player taps them (this phone only)
  const newSet = () => new Set(LS.get('fld.newIt', []));
  function markNew(id) { const s = newSet(); s.add(id); LS.set('fld.newIt', [...s].slice(-200)); }
  function seenNew(id) { const s = newSet(); if (s.delete(id)) LS.set('fld.newIt', [...s]); }


  // Birth year, asked once (Dec 7) before the first pack with gems or the first gem purchase. The server keeps the first answer.
  function askAge() {
    return new Promise(done => {
      const now = new Date().getFullYear(), d = document.createElement('div'); d.className = 'pko age-ask';
      d.innerHTML = `<div class="age-box"><h3>${T('Your birth year')}</h3><p class="small muted">${T('Asked once to protect younger players. You cannot change it later.')}</p>
        <select id="age-y"><option value="">—</option>${Array.from({ length: 96 }, (_, k) => now - 5 - k).map(y => `<option>${y}</option>`).join('')}</select>
        <div class="age-btns"><button class="btn ghost" id="age-no">${T('Cancel')}</button><button class="btn" id="age-ok">${T('Confirm')}</button></div></div>`;
      document.body.appendChild(d);
      d.querySelector('#age-no').onclick = () => { d.remove(); done(false); };
      d.querySelector('#age-ok').onclick = async () => {
        const y = Number(d.querySelector('#age-y').value); if (!y) return;
        try { await api({ action: 'age', by: y }); d.remove(); draw(); done(true); } catch (e) { d.remove(); msg = e.message; draw(); done(false); }
      };
    });
  }
  // ---------- Buying gems (Dec 20, store launch) ----------
  // In the app: the bundles, only when this build has the store plugin and the server has that store on.
  // On the website: no payment (Apple / Google only), the Shop shows the promo code field instead.
  const appStoreOn = () => !!(window.NATIVE && NATIVE.buyGems && data && data.iapOn && data.iapOn[NATIVE.platform]);
  let storePrice = {}, priceAsked = false;
  const eur = n => Number(n).toLocaleString(document.documentElement.lang || 'fr', { style: 'currency', currency: 'EUR' });
  // Euro value of a gem price, shown next to it (100 💎 = 0.99 €)
  const gemEur = g => '≈ ' + eur(Math.round(g * 0.99) / 100);
  function gemShop() {
    if (!payUI()) return '';
    if (window.NATIVE) {
      if (!appStoreOn()) return '';
      if (!priceAsked && NATIVE.gemPrices) { priceAsked = true; NATIVE.gemPrices((data.gemPacks || []).map(x => x.id)).then(p => { storePrice = p || {}; if (Object.keys(storePrice).length) draw(); }); }
      return `<div class="gm-offers">${(data.gemPacks || []).map(x => `<button class="gm-of ${x.tag ? 'tag-' + x.tag : ''}" data-gpack="${x.id}">
        ${x.tag ? `<span class="gm-tag">${T(x.tag === 'best' ? 'Best value' : 'Popular')}</span>` : ''}
        <span class="gm-em" style="font-size:${[1.3, 1.6, 1.9, 2.2, 2.6][Math.min(4, (data.gemPacks || []).indexOf(x))]}rem">💎</span><b data-noi18n>${coinsTxt(x.gems)}</b>
        ${x.bonus ? `<span class="gm-bonus" data-noi18n>+${x.bonus}%</span>` : '<span class="gm-bonus off"></span>'}
        <span class="gm-price" data-noi18n>${E(storePrice[x.id] || eur(x.eur))}</span></button>`).join('')}</div>
        <p class="gm-note">${T('Gems are for looks only, have no money value and cannot be refunded in money, sold or traded.')}</p>`;
    }
    return '';
  }
  async function buyGemsFlow(product) {
    if (!(data.loot && data.loot.age) && !(await askAge())) return;
    await api({ action: 'iapok', product });            // under 18: monthly limit, checked before any money moves
    if (!(await confirmBuy(product))) return;          // EU: immediate delivery + loss of the 14-day withdrawal right, ticked by the player
    const p = await NATIVE.buyGems(product, (me() || {}).id);
    if (!p) return;                                    // cancelled in the store sheet
    const b = await api({ action: 'iap', product: p.product || product, jws: p.jws, ptoken: p.ptoken });
    await NATIVE.doneGems(p);
    msg = '+' + coinsTxt(b.bought || 0) + ' 💎'; draw();
    if (b.bought) rewardPop({ title: 'Thank you!', gems: b.bought });
  }
  // A purchase paid but not delivered (app closed, no network): send it again once per launch. The server gives it once.
  let pendingDone = false;
  async function deliverPending() {
    if (pendingDone || !window.NATIVE || !NATIVE.pendingGems || !isIn()) return; pendingDone = true;
    for (const p of await NATIVE.pendingGems()) {
      try { const b = await api({ action: 'iap', product: p.product, jws: p.jws, ptoken: p.ptoken }); await NATIVE.doneGems(p); if (b.bought) rewardPop({ title: 'Thank you!', gems: b.bought }); } catch (e) {}
    }
  }

  // Before money moves (Dec 7): what you get, delivered at once, and the player ticks that the withdrawal right ends on delivery
  function confirmBuy(product) {
    return new Promise(done => {
      const o = (data.gemPacks || []).find(x => x.id === product) || {}, n = o.gems || 0, d = document.createElement('div'); d.className = 'pko age-ask';
      d.innerHTML = `<div class="age-box"><h3 data-noi18n>💎 ${coinsTxt(n)}${o.eur ? ` · ${E(storePrice[product] || eur(o.eur))}` : ''}</h3><p class="small muted">${T('Gems are for looks only, have no money value and cannot be refunded in money, sold or traded.')}</p>
        <label class="age-ck"><input type="checkbox" id="cb-ok"> <span>${T('I ask for the gems to be delivered now and I accept that I lose my 14-day right of withdrawal once they are delivered.')}</span></label>
        <div class="age-btns"><button class="btn ghost" id="cb-no">${T('Cancel')}</button><button class="btn" id="cb-go" disabled>${T('Continue')}</button></div></div>`;
      document.body.appendChild(d);
      const ck = d.querySelector('#cb-ok'), go = d.querySelector('#cb-go'); ck.onchange = () => { go.disabled = !ck.checked; };
      d.querySelector('#cb-no').onclick = () => { d.remove(); done(false); };
      go.onclick = () => { d.remove(); done(true); };
    });
  }

  async function run(body, ok) { try { await api(body); msg = ok; } catch (e) { msg = e.message; } draw(); }

  // What an online duel pays this player (same rule as the server), for the result screen
  function duelPay(mine) { return Math.max(0, Math.round(Number(mine) || 0)); }

  // Is side i me? (the avatar on the left)
  const isMine = i => { const S = St(); return !!S && ((S.mode === 'online' && S.online && S.online.slot === i) || (S.mode === 'cpu' && i === 0)); };
  const sideName = i => APP().pname ? APP().pname(i) : '';
  // Dec 21: the loser stands next to the winner, head down under a little rain cloud
  const SAD = { cel: 'sad', loop: true, mix: false, fps: 30, room: .2 };
  const sadLook = i => { const l = lookOfSide(i); return l ? { ...fix(l), mood: 'sad' } : null; };

  // Result screen: the winner, full body, plays their celebration (Dec 7: moving 3D avatar, on a loop)
  const a3 = (l, o) => `<div class="a3" data-a3="${E(JSON.stringify({ look: l, ...o }))}"></div>`;
  let winFor = null, winSeen = '';
  function winner(i, left) {
    const l = lookOfSide(i); if (!l) return '';
    winFor = { i, l: fix(l) };
    if (!window.FLD3D) return `<div class="av-win" data-cel="${E(fix(l).cel)}">${svg(l, { size: 120, face: left ? 1 : -1, full: true })}</div>`;
    const s = sadLook(1 - i);
    return `<div class="av-win a3win">${a3(fix(l), { face: .35, cel: fix(l).cel, loop: true, gap: 900 })}${s ? `<div class="a3lose">${a3(s, { ...SAD, face: -.35 })}</div>` : ''}</div>`;
  }
  // e (Dec 23): {tot(side), out() -> winning side or -1, snd} from the result page: the scene in the stadium.
  // Returns true when the scene plays the result sound itself, at the moment the winner is known.
  function playWinner(e) {
    if (window.FLD3D) { FLD3D.mountAll(document); return e ? endScene(e) : (winFor && winCam(winFor.i, winFor.l), false); }
    const d = document.querySelector('.av-win'); if (!d || d.dataset.done) return false; d.dataset.done = '1';
    setTimeout(() => { const s = d.firstElementChild; if (s) { s.classList.add('c-' + d.dataset.cel); sparks(d, d.dataset.cel); } }, 300);
    return false;
  }
  // The end of a duel in the stadium (endscene.js + one picture), fetched while the match runs so it opens at once
  let endLib = null;
  function preEnd() {
    if (!endLib) endLib = new Promise((ok, no) => {
      if (window.FLDEnd) return ok(FLDEnd);
      const s = document.createElement('script'); s.src = '/endscene.js'; s.onload = () => window.FLDEnd ? ok(FLDEnd) : no(new Error('endscene')); s.onerror = () => { s.remove(); no(new Error('endscene')); }; document.head.appendChild(s);
    }).then(L => L.preload().then(() => L)).catch(e => { endLib = null; throw e; });
    return endLib;
  }
  let preT = 0;
  const preSoon = () => { if (!preT && window.FLD3D) preT = setTimeout(() => preEnd().catch(() => { preT = 0; }), 6000); };
  // One duel = one key. Offline the same match can be played again (Rematch), so each game counts on its own
  const games = new WeakMap(); let gameN = 0;
  const gameNo = g => { if (!g) return 0; if (!games.has(g)) games.set(g, ++gameN); return games.get(g); };
  const seenKey = () => { const S = St(); return [S.mode, S.fixture && S.fixture.id, S.mode === 'online' ? S.online && S.online.code : gameNo(S.eng), (APP().pname ? APP().pname(0) + '|' + APP().pname(1) : '')].join(':'); };
  function endScene(e) {
    const S = St(), a = lookOfSide(0), b = lookOfSide(1); if (!S || !a || !b) return false;
    const key = seenKey(); if (winSeen === key || document.getElementById('wcam')) return false; winSeen = key;
    // Me on the left, like during the duel
    const l0 = S.mode === 'online' && S.online ? S.online.slot : 0, sides = l0 === 1 ? [1, 0] : [0, 1], lk = [fix(a), fix(b)];
    const who = i => ({ look: lk[i], joy: { ...lk[i], mood: 'joy' }, sad: { ...lk[i], mood: 'sad' }, name: sideName(i), tot: () => e.tot(i) });
    const sideOf = r => sides[r === 'L' ? 0 : 1], snd = r => { try { APP().sfx(e.snd(r === 'D' ? -1 : sideOf(r))); APP().buzz([30, 60, 90]); } catch (x) {} };
    const ov = document.createElement('div'); ov.className = 'wcam es'; ov.id = 'wcam'; ov.setAttribute('role', 'dialog'); document.body.appendChild(ov);
    let gone = false; const close = () => { if (gone) return; gone = true; ov.classList.add('out'); setTimeout(() => ov.remove(), 350); };
    ov.onclick = close; // not loaded yet: a tap goes to the result
    // Not there after 4 s (first time, bad network): the close-up from before
    const late = new Promise((_, no) => setTimeout(() => no(new Error('late')), 4000));
    Promise.race([preEnd(), late]).then(L => { if (gone) return null; return L.play({
      box: ov, L: who(sides[0]), R: who(sides[1]), skip: T('Tap to continue'),
      out: () => { const w = e.out(); return w < 0 ? 'D' : w === sides[0] ? 'L' : 'R'; },
      tag: r => T(r === 'D' ? 'Draw' : isMine(sideOf(r)) ? 'Victory' : 'Winner'),
      badge: r => { const x = r === 'D' ? null : lk[sideOf(r)]; return x && BADGE[x.bd] ? `<span class="av-tag">${badgeTag(x.bd)}</span>` : ''; },
      onReveal: snd, onClose: close }); })
      .catch(() => { if (gone) return; gone = true; ov.remove(); winSeen = ''; const w = e.out(); snd(w < 0 ? 'D' : w === sides[0] ? 'L' : 'R'); if (w >= 0) winCam(w, lk[w]); });
    return true;
  }
  // Winner close-up (Dec 7): full screen, the camera on the winner doing their celebration, once per duel. Tap to skip.
  function winCam(i, l) {
    const S = St(); if (!S) return;
    const key = seenKey();
    if (winSeen === key || document.getElementById('wcam')) return; winSeen = key;
    const mine = isMine(i), nm = sideName(i), lose = sadLook(1 - i);
    const ov = document.createElement('div'); ov.className = 'wcam'; ov.id = 'wcam'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = `<div class="wc-rays"></div><div class="wc-av"></div><div class="wc-txt"><span class="wc-tag">${T(mine ? 'Victory' : 'Winner')}</span><b data-noi18n>${E(nm)}</b>${BADGE[l.bd] ? `<span class="av-tag">${badgeTag(l.bd)}</span>` : ''}</div>${lose ? `<div class="wc-lose"><div class="wc-lav"></div><b data-noi18n>${E(sideName(1 - i))}</b></div>` : ''}<span class="wc-skip">${T('Tap to continue')}</span>`;
    if (lose) ov.classList.add('duo');
    document.body.appendChild(ov);
    const ctl = FLD3D.mount(ov.querySelector('.wc-av'), l, { big: true, kind: 'close', face: .25, cel: l.cel, loop: true, gap: 500, sway: true });
    const ctl2 = lose ? FLD3D.mount(ov.querySelector('.wc-lav'), lose, { ...SAD, big: true, face: -.4 }) : null;
    setTimeout(() => sparks(ov.querySelector('.wc-av'), l.cel), 500);
    try { APP().buzz && APP().buzz([30, 60, 90]); } catch (e) {}
    let t = null; const close = () => { clearTimeout(t); ctl.stop(); if (ctl2) ctl2.stop(); ov.classList.add('out'); setTimeout(() => ov.remove(), 350); };
    ov.onclick = close; t = setTimeout(close, 5200);
  }
  // Before kickoff (Dec 7): both avatars side by side, facing each other, so you see each other's look
  function versus() {
    const S = St(); if (!S || !window.FLD3D) return '';
    let a = lookOfSide(0), b = lookOfSide(1);
    if (S.mode === 'friend' && (S.np || 2) === 2) { a = myLook(); b = fromName(APP().pname ? APP().pname(1) : ''); }
    if (!a || !b) return '';
    const L = S.mode === 'online' && S.online ? S.online.slot : 0, R = 1 - L, lk = [a, b];
    const nm = i => E(APP().pname ? APP().pname(i) : '');
    const A = fix(lk[L]), B = fix(lk[R]), same = { room: .2, ...sameSize(A, B) };
    return `<div class="vs3" data-k="${E(JSON.stringify([lk, nm(0), nm(1)]))}"><div class="vs3-s">${a3(A, { face: .4, ...same })}<b data-noi18n>${nm(L)}</b></div><span class="vs3-vs">VS</span><div class="vs3-s">${a3(B, { face: -.4, ...same })}<b data-noi18n>${nm(R)}</b></div></div>`;
  }
  // The two of them take turns doing their own celebration (or the thing with the object they hold)
  // old: the versus block shown just before (the screen is redrawn at each sync): kept as it is, so the moves don't restart
  function faceOff(root, old) {
    if (!window.FLD3D) return;
    const now = (root || document).querySelector('.vs3');
    if (now && old && old.dataset.k === now.dataset.k) { now.replaceWith(old); return; }
    mountAll(root);
    const av = [...(root || document).querySelectorAll('.vs3 .a3')].map(x => x._a3).filter(Boolean); if (av.length < 2) return;
    let n = 0;
    const turn = () => { if (!av[0].el.isConnected) return; if (!document.hidden) { const a = av[n % 2]; a.play(n % 4 > 1 && a.holding() ? 'ob' : ''); n++; } setTimeout(turn, 2900); };
    setTimeout(turn, 700);
  }
  const mountAll = root => window.FLD3D && FLD3D.mountAll(root || document);
  // A held object's picture finished loading: draw the avatars that use it again
  function repaint() { card(); if (document.getElementById('lk-ov')) draw(); }
  // ---------- Optional videos (reward ads, Dec 6, off by default since Dec 27) ----------
  // Off until switched on in Admin > Urgence. Then only in the phone app with AdMob set up (native.js), because AdMob has no videos
  // for websites. Testers also get Google's test video, or our own 5-second screen on the website.
  function adsReady() {
    if (!isIn() || !data || !window.FLDCtl || !FLDCtl.on('ads')) return false;
    return window.NATIVE ? !!NATIVE.rewardedAd && (NATIVE.adReal || !!data.canTest) : !!data.canTest;
  }
  // Resolves true if the video was watched to the end
  async function watchAd() {
    if (!adsReady()) return false;
    if (!window.NATIVE) return testAd();
    const L = data.loot || {}, r = await NATIVE.rewardedAd(!L.age || L.minor);
    if (r === null && APP().toast) APP().toast('No video available right now. Try again later.');
    return r === true;
  }
  // The one in the shop: a few coins, a few times a day (the server counts)
  const adLeft = () => adsReady() && data.ad ? data.ad.left : 0;
  let adBusy = false;
  async function shopAd() {
    if (adBusy || !adLeft()) return; adBusy = true;
    try { if (await watchAd()) await run({ action: 'adshop' }, `🎬 +${data.ad.n} 🪙`); } finally { adBusy = false; }
  }
  function testAd() {
    return new Promise(done => {
      const ov = document.createElement('div'); ov.className = 'adov'; let left = 5, t = null;
      const paint = () => {
        ov.innerHTML = `<span class="adtag">${T('Test ad')}</span><button class="lk-x adx" id="adx">${left > 0 ? left : T('Close')}</button>
          <div class="adbox"><div style="line-height:0">${svg(myLook(), { size: 90, full: true })}</div><b style="font-size:1.2rem">Football Live Duel</b><span class="small muted">${T('The real ad will play here once the app is on the App Store.')}</span></div>
          <span class="small muted" data-noi18n>${left > 0 ? T('Reward in') + ' ' + left + ' s' : '🪙 ' + T('Reward ready')}</span>`;
        ov.querySelector('#adx').onclick = () => { clearInterval(t); ov.remove(); done(left <= 0); };
      };
      document.body.appendChild(ov); paint();
      t = setInterval(() => { left--; paint(); if (left <= 0) clearInterval(t); }, 1000);
    });
  }

  // ---------- Ranked tiers (Dec 16): same table as api/_tier.js. Bronze III at the start (Elo 1000), Diamond from 1600 ----------
  const TIER = [
    { id: 'bronze', min: 0, div: 50, bonus: 0, c: '#d08a4c' }, { id: 'silver', min: 1150, div: 50, bonus: 5, c: '#c7d0dc' },
    { id: 'gold', min: 1300, div: 50, bonus: 10, c: '#f5c542' }, { id: 'platinum', min: 1450, div: 50, bonus: 15, c: '#5eead4' },
    { id: 'diamond', min: 1600, div: 0, bonus: 20, c: '#93c5fd' }];
  function tierOf(elo) {
    elo = Math.round(Number(elo) || 1000);
    let i = 0; TIER.forEach((t, k) => { if (elo >= t.min) i = k; });
    const t = TIER[i];
    if (!t.div) return { i, id: t.id, d: 0, lo: t.min, hi: null, bonus: t.bonus, c: t.c, pct: 100 };
    const from = i === 0 ? 1000 : t.min, k = Math.max(0, Math.min(2, Math.floor((elo - from) / t.div))), lo = from + k * t.div;
    return { i, id: t.id, d: 3 - k, lo, hi: lo + t.div, bonus: t.bonus, c: t.c, pct: Math.max(0, Math.min(100, (elo - lo) / t.div * 100)) };
  }
  const ROMAN = ['', 'I', 'II', 'III'];
  const tierName = t => T(cap(t.id)) + (t.d ? ' ' + ROMAN[t.d] : '');
  // Small badge: a coloured gem + "Silver II". Used on the profile, rankings, player cards and the reward pop-up.
  // Player level (Dec 16): only goes up, from XP earned by playing (same XP as the season pass)
  function lvlBadge(n, big) { return `<span class="lvlb${big ? ' big' : ''}" data-noi18n>${E(T('Lv.'))} ${Math.max(1, n | 0)}</span>`; }
  function tierBadge(elo, big) { const t = tierOf(elo); return `<span class="tierb${big ? ' big' : ''}" style="--tc:${t.c};--ti:url(/img/look/${t.id}.webp)" data-noi18n><i></i>${E(tierName(t))}</span>`; }

  // ---------- Reward pop-up (Dec 16): "You won: X coins, X gems", like the end of a match in a football game ----------
  // o = {title, sub, coins, gems, lines:[[label, '+n 🪙']], elo0, elo} . Waits for the winner close-up to close first.
  function rewardPop(o) {
    const X = o.xp || null, lvUp = X && X.lvl > X.lvl0;
    if (document.getElementById('wcam')) { setTimeout(() => rewardPop(o), 600); return; }
    if (document.getElementById('rwp')) return;
    const ov = document.createElement('div'); ov.className = 'rwp'; ov.id = 'rwp'; ov.setAttribute('role', 'dialog');
    const hasT = o.elo != null, t0 = hasT ? tierOf(o.elo0 != null ? o.elo0 : o.elo) : null, t1 = hasT ? tierOf(o.elo) : null, up = hasT && t1.i * 3 + (3 - t1.d) > t0.i * 3 + (3 - t0.d), dn = hasT && t1.i * 3 + (3 - t1.d) < t0.i * 3 + (3 - t0.d);
    const ch = hasT && o.elo0 != null ? o.elo - o.elo0 : 0;
    ov.innerHTML = `<div class="rw-box"><span class="eyebrow" style="color:var(--gold)">${E(T(o.sub || 'Rewards'))}</span><h2>${E(T(o.title || 'You won'))}</h2>
      <div class="rw-items">${o.prem ? `<div class="rw-it"><span class="rw-ic">⭐</span><b>Premium</b><small>${T('Until')} <span data-noi18n>${E(o.prem)}</span></small></div>` : ''}${o.coins || (!o.gems && !o.prem) ? `<div class="rw-it"><span class="rw-ic">🪙</span><b class="num" data-n="${o.coins || 0}" data-noi18n>+0</b><small>${T('Coins')}</small></div>` : ''}${o.gems ? `<div class="rw-it g"><span class="rw-ic">💎</span><b class="num" data-n="${o.gems}" data-noi18n>+0</b><small>${T('Gems')}</small></div>` : ''}</div>
      ${(o.lines || []).length ? `<div class="rw-lines">${o.lines.map(([a, b]) => `<div><span>${a}</span><b data-noi18n>${b}</b></div>`).join('')}</div>` : ''}
      ${X ? `<div class="rw-tier">${lvUp ? `<span class="rw-up">▲ ${T('Level up!')}</span>` : ''}<div class="rw-badges">${lvlBadge(X.lvl, true)}</div>
        <div class="rw-bar"><i class="xpbar" style="width:${lvUp ? 0 : Math.max(0, (X.into - X.add) / X.need * 100)}%;background:var(--accent)"></i></div>
        <small class="muted" data-noi18n>+${X.add} XP · ${X.into}/${X.need} XP ${T('to level')} ${X.lvl + 1}</small></div>` : ''}
      ${hasT ? `<div class="rw-tier">${up ? `<span class="rw-up">▲ ${T('Promoted')}</span>` : dn ? `<span class="rw-dn">▼ ${T('Relegated')}</span>` : ''}${tierBadge(o.elo, true)}
        <div class="rw-bar"><i class="tbar" style="width:${up || dn ? 0 : t0.pct}%;background:${t1.c}"></i></div>
        <small class="muted" data-noi18n>${o.elo} Elo${ch ? ` (${ch > 0 ? '+' : ''}${ch})` : ''}${t1.hi ? ` · ${T('next')}: ${t1.hi}` : ''}${t1.bonus ? ` · 🪙 +${t1.bonus}% ${T('per duel')}` : ''}</small></div>` : ''}
      <button class="btn" id="rw-ok">${T('Continue')}</button></div>`;
    document.body.appendChild(ov);
    try { APP().sfx && APP().sfx(up ? 'win' : 'power'); APP().buzz && APP().buzz(up ? [30, 60, 120] : 30); } catch (e) {}
    // Count up, then fill the tier bar
    ov.querySelectorAll('[data-n]').forEach(b => { const n = Number(b.dataset.n) || 0, t0_ = performance.now(); const step = now => { const k = Math.min(1, (now - t0_) / 900); b.textContent = '+' + coinsTxt(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1 && b.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step); });
    if (hasT) setTimeout(() => { const i = ov.querySelector('.tbar'); if (i) i.style.width = t1.pct + '%'; }, 700);
    if (X) setTimeout(() => { const i = ov.querySelector('.xpbar'); if (i) i.style.width = (X.into / X.need * 100) + '%'; }, 500);
    if (window.FLDLook && (up || o.win)) setTimeout(() => ov.isConnected && FLDLook.confetti(), 350);
    // Promoted: the big rank-up screen comes right after the rewards
    ov.querySelector('#rw-ok').onclick = () => { ov.remove(); refresh(); if (up && window.FLDLook) FLDLook.rankUp({ elo: o.elo, coins: o.promo && o.promo.coins, gems: o.promo && o.promo.gems, look: fix(myLook()) }); };
  }
  // Coins or gems given from the admin page (Dec 25): said once, never in the middle of a duel or over another window
  function giftPop(g) {
    if (['live', 'draft', 'flip', 'reveal', 'wait', 'seek'].includes((APP().S || {}).view) || document.querySelector('.ito,.tuttip,.rwp,.wcam,.sheet,#unsheet')) return void setTimeout(() => giftPop(g), 3000);
    rewardPop({ title: '🎁 ' + T('A gift for you'), sub: 'Gift from Live Duel', coins: g.coins, gems: g.gems, prem: g.prem && monthEnd(g.prem) });
    if (g.prem && window.FLDSeason) FLDSeason.load(true);
  }
  // '2027-01' -> "31 janvier", the day a season ends
  function monthEnd(m) {
    const [y, k] = m.split('-').map(Number);
    return new Date(Date.UTC(y, k, 0, 12)).toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  }
  // Everything one duel paid: duel coins, promotion gift, level-up gift
  function duelTotal(r) { const G = r.xp && r.xp.gift; return { coins: r.coins + (r.promo ? r.promo.coins : 0) + (G ? G.coins : 0), gems: r.gems + (r.promo ? r.promo.gems : 0) + (G ? G.gems : 0) }; }
  // The object of a big evening, one after the other by Paris day: same list as NIGHT_ITEMS in api/_late.js
  const NIGHT = ['nightowl', 'floodlt', 'moonstr'];
  function nightItem(t) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t || Date.now()));
    const id = NIGHT[Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5) % NIGHT.length];
    return { id, name: NAMES[id], svg: holdSvg(id, myLook(), 44) };
  }
  // After an online duel: the reward the server worked out for this seat (api/duel.js 'final', api/_tier.js)
  function duelReward(r) {
    if (!r) return;
    const lines = [[T('Points scored'), '+' + coinsTxt(r.base) + ' 🪙']];
    if (r.tierB) lines.push([T('Tier bonus') + ' · ' + tierName(r.t0) + ' +' + Math.round(r.t0.bonus * 100) + '%', '+' + coinsTxt(r.tierB) + ' 🪙']);
    if (r.boostB) lines.push(['🔥 ' + T('Match of the week') + ' ×2', '+' + coinsTxt(r.boostB) + ' 🪙']);
    if (r.big) lines.push(['⭐ ' + T('Big match'), '+' + r.big + ' 🪙']);
    if (r.stake) lines.push(['🤝 ' + T('Coin challenge won'), '+' + r.stake + ' 🪙']);
    if (r.item && NAMES[r.item]) lines.push(['🎁 ' + T("Tonight's object"), T(NAMES[r.item])]);
    if (r.promo) lines.push(['🎉 ' + T('Promotion gift') + ' · ' + T(cap(r.promo.tier)), '+' + coinsTxt(r.promo.coins) + ' 🪙 +' + r.promo.gems + ' 💎']);
    const G = r.xp && r.xp.gift;
    if (G) lines.push(['⭐ ' + T('Level') + ' ' + r.xp.lvl, '+' + coinsTxt(G.coins) + ' 🪙' + (G.gems ? ' +' + G.gems + ' 💎' : '') + (G.items && G.items.length ? ' +' + G.items.length + ' 🎁' : '')]);
    rewardPop({ win: r.res === 'w', promo: r.promo, title: r.res === 'w' ? 'You won' : r.res === 'd' ? 'Draw' : 'Well played', sub: 'Rewards', coins: duelTotal(r).coins, gems: duelTotal(r).gems, lines, elo0: r.elo0, elo: r.elo, xp: r.xp });
  }

  // ---------- Shop tab (Dec 20, Lukas): a page of its own in the bottom bar ----------
  // What sells in big mobile games, in our own style: one big featured item with a real timer (Fortnite / EA FC),
  // a free gift first (Clash Royale / Brawl Stars), the packs with their odds, a daily shop that really changes at
  // midnight, gems last, and how to earn everything. Only real offers: real end times from the server, no fake
  // "was" prices, gem prices also shown in euros once purchases are on (EU CPC principles on virtual currency, 2025).
  let spRoot = null, spClock = null, sp3 = null, sp3el = null, spRefetch = 0;
  const now = () => Date.now() + skew;
  function fmtLeft(ms) {
    ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
    if (d >= 1) return d + T('d') + ' ' + h + T('h');
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
  }
  const timer = (end, label) => `<span class="sp-tm">⏱ ${T(label)} <b data-end="${end}" data-noi18n>${fmtLeft(end - now())}</b></span>`;
  // Go to the Shop tab (from Profile, the home free-pack row, the changing room...), optionally to one section
  function toShop(part) {
    closePop(); const o = document.getElementById('lk-ov'); if (o) closeLocker();
    if (!APP().go) return;
    if (part === 'gems' && !appStoreOn()) part = 'earn'; // gems are only sold in the app
    if (part === 'pass' || part === 'packs') spTab = part; else if (part === 'gems' || part === 'daily') spTab = 'shop';
    spJump = ['gems', 'daily', 'earn'].includes(part) ? part : ''; APP().go('shop');
  }
  let spJump = '', spTab = 'pass', spX = 1, spEarnRows = [];
  function fOfItem(x) { return x.type === 'emote' ? '' : FIELD[x.type] || (window.FLDAvatar && FLDAvatar.slotOf ? FLDAvatar.slotOf(x.id) : ''); }
  function artOf(x, size) {
    size = size || 64; const f = FIELD[x.type] || '';
    if (x.type === 'outfit') return svg({ ...draft, of: x.id, st: 0 }, { size: Math.round(size * .8), full: true });
    if (x.type === 'hold') return holdSvg(x.id, draft, size);
    if (x.type === 'kit') return svg({ ...draft, kp: x.id, of: 'nofit' }, { size });
    if (x.type === 'frame') return mini({ fr: x.id }, size);
    // Badges are shown on our own pin; an emote is your avatar doing it
    if (x.type === 'badge' && size > 60) return `<span class="lkpin" style="--s:${size}px"><i class="bdg b-${BADGE_ANIM[x.id] || 'bob'}">${BADGE[x.id] || '🏅'}</i></span>`;
    if (x.type === 'emote' && size > 60 && window.FLD3D && FLD3D.EMOTE_POSE[x.id]) return poseArt('lkobj', Math.round(size * 1.25), size, { face: .3, pose: FLD3D.EMOTE_POSE[x.id], t: 1.1 });
    if (x.type === 'badge') return `<span class="em"><i class="bdg b-${BADGE_ANIM[x.id] || 'bob'}">${BADGE[x.id] || '🏅'}</i></span>`;
    if (x.type === 'emote') return `<span class="em">${EMO[x.id] || '💬'}</span>`;
    if (x.type === 'cel') return celArt(x.id, Math.round(size * 1.1));
    if (x.type === 'neck' && window.FLD3D) return `<img class="lk-chest" alt="" src="${FLD3D.snap({ ...draft, nk: x.id, of: 'nofit', st: 0 }, { size, chest: true, face: .3 })}">`;
    if (f) return mini({ [f]: x.id, ...(['hs', 'hc', 'hd', 'ey'].includes(f) ? { of: 'nofit' } : {}) }, size);
    return '<span class="em">🎁</span>';
  }
  const eurTag = g => appStoreOn() ? `<small class="eur">${gemEur(g)}</small>` : '';
  // One item you can buy straight away with gems (daily shop, costume of the week, gem exclusives)
  function buyBtn(id, gems, cls) {
    const own = owned().has(id), f = fOfItem((data.catalog.find(x => x.id === id) || { type: '' }));
    if (own) return f && draft[f] === id ? `<span class="sp-own">✓ ${T('Worn')}</span>` : f ? `<button class="btn ghost sp-wear ${cls || ''}" data-wear="${id}" data-f="${f}">${T('Wear')}</button>` : `<span class="sp-own">✓ ${T('Owned')}</span>`;
    return `<button class="btn gem sp-buy ${cls || ''} ${arm === 'sp:' + id ? 'arm' : ''}" data-buy="${id}" data-noi18n>${arm === 'sp:' + id ? T('Tap again to buy') + ' · ' : ''}💎 ${coinsTxt(gems)}${eurTag(gems)}</button>`;
  }
  function packHtml(pk, L, gemPk) {
    const can = L.ok || L.why === 'age?', boosted = pk.boost && data.boost;
    const bar = RAR.filter(r => pk.odds[r] > 0).map(r => `<i style="flex:${pk.odds[r]};background:${RARC[r]}"></i>`).join('');
    const pct = v => (Math.round(v * 1000) / 1000).toString().replace('.', (document.documentElement.lang || 'fr') === 'en' ? '.' : ',') + '%';
    const b = (pay, x) => { const k = 'pk:' + pk.id + ':' + pay + (x > 1 ? ':5' : ''), on = arm === k, g = pay === 'gems';
      const miss = g ? pk.gems * x - data.gems : pk.price * x - data.coins, buy = g && appStoreOn(); // too few: grey, says how many are missing, and never asks for a 2nd tap
      if (miss > 0 && (!g || can)) return `<button class="btn ${g ? 'gem' : ''} pk-miss" data-miss="${pay}" data-n="${miss}" ${buy ? '' : 'aria-disabled="true"'} data-noi18n><span>${T(g ? 'Not enough gems' : 'Not enough coins')}</span><small>${T('You need {n} more').replace('{n}', coinsTxt(miss) + (g ? ' 💎' : ' 🪙'))}</small></button>`;
      return `<button class="btn ${g ? 'gem' : ''} ${on ? 'arm' : ''}" data-open="${pk.id}" data-pay="${pay}" data-x="${x}" data-noi18n ${g && !can ? 'disabled' : ''}>${on ? T('Tap again to open') : T('Open') + (x > 1 ? ' ×5' : '')} ${g ? '💎 ' + coinsTxt(pk.gems * x) : '🪙 ' + coinsTxt(pk.price * x)}${g ? eurTag(pk.gems * x) : ''}</button>`; };
    return `<div class="sp-pk pk-${pk.id} ${boosted ? 'sp-hot' : ''}">${boosted ? `<span class="sp-rib">🔥 ${T('Weekend')} · ${T('Legendary')} ×2</span>` : ''}
      <div class="sp-pk-top"><div class="pk-mv"><div class="pk-art">?</div><i class="pk-sh"></i></div><div class="sp-pk-m"><b>${T(PKN[pk.id] || pk.id)}</b>
        <span class="small muted">${pk.n} ${T(pk.n > 1 ? 'items' : 'item')}</span>
        <span class="sp-odds-bar">${bar}</span>
        <span class="pk-odds">${RAR.filter(r => pk.odds[r] > 0).map(r => `<span style="--rc:${RARC[r]}" data-noi18n>${T(cap(r))} ${pct(pk.odds[r])}${boosted && r === 'legendary' ? ` <s>${pct(data.boost.from)}</s>` : ''}</span>`).join('')}</span></div></div>
      <div class="pk-btns">${b('coins', spX)}${gemPk ? b('gems', spX) : ''}</div>
      <details class="pk-det"><summary>${T('Chance of each item')}</summary>${RAR.filter(r => pk.odds[r] > 0).map(r => { const n = (data.poolN || {})[r] || 1; return `<div data-noi18n><span style="color:${RARC[r]}">${T(cap(r))}</span> ${pct(pk.odds[r])} · ${n} ${T('items')} · ${pct(pk.odds[r] / n)} ${T('each')}</div>`; }).join('')}<div>${T(pk.n > 1 ? 'Each item is drawn on its own, never the same one twice in a pack.' : 'One draw.')}</div></details></div>`;
  }
  function spBody() {
    if (!data) return `<div class="sp-load"><div class="pk-art">?</div><p class="muted">…</p></div>`;
    const L = data.loot || { why: 'off' }, gemPk = L.why !== 'off', own = owned(), all = data.catalog.filter(winnable), mine = all.filter(x => own.has(x.id)).length, pc = Math.floor(mine / Math.max(1, all.length) * 100);
    const wk = data.week && data.catalog.find(x => x.id === data.week.id), bo = data.boost;
    const ds = (data.shop || []).map(d => ({ ...d, ...(data.catalog.find(x => x.id === d.id) || {}) }));
    const gl = data.catalog.filter(x => x.gems), sp = LS.get('fld.sp', null), lv = data.level || null;
    // [icon, name, small text, reward, where a tap goes], in three groups
    const daily = ['☀️', 'Daily bonus', '', '+' + ((data.pay || {}).daily || 10) + ' 🪙', data.daily ? 'daily' : ''], free = ['🎁', 'Free daily pack', '1 item every day', '', data.freePack ? 'free' : ''];
    const adRow = data.ad ? ['🎬', 'Watch an ad', adLeft() + ' ' + T('left today'), '+' + data.ad.n + ' 🪙', 'ad'] : null;
    const earn = [
      ['Ready to claim', [free, daily].filter(r => r[4]).concat(adLeft() ? [adRow] : [])],
      ['By playing', [
        ['⚔️', 'Online duel', '1 point = 1 coin', '+1 / +2 💎', 'home'],
        ...(APP().DOTD ? [['🔥', 'Match of the week', "Saturday's duel of the day: coins ×2", '', 'home']] : []),
        ['⚽', 'Keep-ups', 'Coins at 10, 25, 50, 100, 150', '', 'jug'],
        ['🏆', 'First win of the day', '', '+50 XP', 'home'],
        ['📋', 'Weekly missions', 'Up to +220 XP a week', '', 'pass']]],
      ['And also', [
        ['🤝', 'Invite a friend', '+500 🪙 each', '', 'ref'],
        ['🎟️', 'Season pass', 'Coins, gems and items', '', 'pass'],
        ['📈', 'Rank promotion', 'Up to +1,000 🪙 +25 💎', '', 'ranking'],
        ['⭐', 'Level up', '+50 🪙 · 💎 every 5 levels', '', ''],
        ...[free, daily].filter(r => !r[4])]],
    ];
    spEarnRows = earn;
    const note = msg ? `<div class="sp-msg">${E(msg)}</div>` : '';
    const foot = `<div class="sp-list sp-foot">${[['earn', '🪙', 'How to earn coins and gems'], ['log', CLOCK, 'History']].map(([k, ic, t]) => `<button class="sp-e" data-sheet="${k}"><span class="sp-e-ic">${ic}</span><span class="sp-e-m"><b>${T(t)}</b></span>${ARR}</button>`).join('')}</div>`;
    if (spTab === 'pass') return note + '<div id="sp-pass"></div>' + foot;
    if (spTab === 'packs') return `${note}
    <div class="sp-free ${data.freePack ? 'ready' : ''}">${FAN}<span class="sp-free-m"><b>${T('Free daily pack')}</b>${data.freePack ? '' : timer(data.shopNext, 'Next one in')}${dailyOdds()}</span>
      ${data.freePack ? `<button class="btn" data-open="free" data-pay="free">${T('Open')}</button>` : ''}</div>
    ${adLeft() ? `<div class="sp-list"><button class="sp-e" data-go="ad"><span class="sp-e-ic">${adRow[0]}</span><span class="sp-e-m"><b>${T(adRow[1])}</b><span class="small" data-noi18n>${adRow[2]}</span></span><span class="sp-e-x" data-noi18n>${adRow[3]}</span>${ARR}</button></div>` : ''}
    <button class="sp-collb" data-sheet="coll"><span class="sp-row2"><b>${T('My collection')}</b><span class="small muted" data-noi18n>${mine}/${all.length} · ${pc}% ›</span></span><span class="sp-coll"><i style="width:${pc}%"></i></span></button>
    <div class="sp-x15" role="group" aria-label="${E(T('How many packs'))}">${[1, 5].map(n => `<button data-x15="${n}" aria-pressed="${spX === n}" data-noi18n>${n} ${T(n > 1 ? 'packs' : 'pack')}</button>`).join('')}</div>
    <div class="sp-pks">${(data.boxes || []).slice().reverse().map(pk => packHtml(pk, L, gemPk)).join('')}</div>
    <p class="pk-note" data-noi18n>${T('Duplicates give coins back')}: ${RAR.map(r => `${T(cap(r))} +${(data.dupBack || {})[r] || 0}`).join(' · ')}</p>
    ${!gemPk ? '' : `<p class="pk-note">${T(L.why === 'minor' ? 'Packs with gems are for players aged 18 and over. Use coins.' : L.why === 'country' ? 'Packs with gems are not available in your country. Use coins.' : 'Packs open with coins won by playing, or with gems (18+).')} ${T('Nothing from a pack can be sold, traded or turned into money.')}</p>`}${foot}`;
    return `${note}
    ${wk ? `<div class="sp-week" style="--rc:${RARC[wk.rar] || RARC.legendary}"><div class="sp-rays"></div>
      <div class="sp-week-av">${window.FLD3D ? '<span id="sp3d"></span>' : svg({ ...draft, of: wk.id, st: 0 }, { size: 120, full: true })}</div>
      <div class="sp-week-m"><span class="eyebrow">${T('Costume of the week')}</span><b class="sp-week-n">${E(T(NAMES[wk.id] || wk.id))}</b><span class="rr" style="color:var(--rc)">${T(cap(wk.rar))}</span>
        ${timer(data.week.ends, 'Leaves in')}${buyBtn(wk.id, data.week.gems)}</div></div>` : ''}
    ${ds.length ? `<div class="sp-sec" id="sp-daily"><h3>${T("Today's items")}</h3><span class="sp-cd">${timer(data.shopNext, 'New items in')}</span></div>
      <div class="sp-daily">${ds.map(x => `<div class="sp-it" style="--rc:${RARC[x.rar] || RARC.common}">${x.price === -2 ? `<span class="sp-exc">💎 ${T('Exclusive')}</span>` : ''}<button class="sp-look" data-look="${x.id}" aria-label="${E(T('See it on your avatar'))}: ${E(T(NAMES[x.id] || x.id))}"><span class="sp-it-art">${artOf(x, 72)}</span><b>${E(T(NAMES[x.id] || x.id))}</b></button><span class="rr">${T(cap(x.rar || 'common'))}</span>${buyBtn(x.id, x.gems)}</div>`).join('')}</div>` : ''}
    ${window.NATIVE ? appStoreOn() ? `<div class="sp-sec" id="sp-gems"><h3>${T('Get gems')}</h3></div>
    ${data.firstX2 ? `<div class="sp-first">🎉 <span>${T('First purchase: double gems')}</span></div>` : ''}
    <div class="sp-gemshop">${gemShop()}</div>` : '' : `<div class="sp-sec" id="sp-code"><h3>${T('Promo or creator code')}</h3></div>
    <div class="lk-code"><input id="lk-code" aria-label="${E(T('Promo or creator code'))}" placeholder="${E(T('Your code'))}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24"><button class="btn" id="lk-use">${T('Use')}</button></div>`}
    ${data.canTest && !window.NATIVE ? '<button class="btn ghost" id="lk-test">+1000 test coins</button>' : ''}${foot}`;
  }
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>', ARR = '<svg class="sp-e-ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>';
  function earnHtml() {
    const row = ([ic, t, d, x, go]) => { const hot = go === 'free' || go === 'daily';
      return `<button class="sp-e" ${go ? `data-go="${go}"` : 'disabled'}><span class="sp-e-ic">${ic}</span><span class="sp-e-m"><b>${T(t)}</b>${d ? `<span class="small">${T(d)}</span>` : ''}</span>${x ? `<span class="sp-e-x" data-noi18n>${E(x)}</span>` : ''}${hot ? `<span class="sp-e-go">${T('Claim')}</span>` : go ? ARR : ''}</button>`; };
    return spEarnRows.filter(g => g[1].length).map(([t, rows]) => `<h4 class="sp-h4">${T(t)}</h4><div class="sp-list">${rows.map(row).join('')}</div>`).join('') + `<p class="gm-note">${T('Coins are only won by playing, never bought.')}</p>`;
  }
  // Coins and gems together, newest first, one block per day
  function logHtml() {
    const log = [...(data.log || []).map(x => ({ ...x, c: '🪙' })), ...(data.gemLog || []).map(x => ({ ...x, c: '💎' }))].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 40);
    if (!log.length) return `<p class="sp-none">${T('Nothing here yet.')}</p>`;
    const lang = document.documentElement.lang || 'fr', now = new Date(), days = [];
    log.forEach(x => {
      const d = new Date(x.at || 0), k = d.toDateString(), ago = Math.round((new Date(now.toDateString()) - new Date(k)) / 864e5);
      let g = days[days.length - 1]; if (!g || g.k !== k) days.push(g = { k, t: ago < 2 ? cap(new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-ago, 'day')) : cap(d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' })), l: [] }); g.l.push({ ...x, d });
    });
    return days.map(g => `<h4 class="sp-h4" data-noi18n>${E(g.t)}</h4><div class="sp-list sp-log">${g.l.map(x => `<div class="sp-e"><span class="sp-e-ic">${x.c}</span><span class="sp-e-m"><b>${E(why(x.why))}</b><span class="small" data-noi18n>${x.d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}</span></span><span class="sp-e-n${x.n < 0 ? ' neg' : ''}" data-noi18n>${x.n > 0 ? '+' : '−'}${coinsTxt(Math.abs(x.n))}</span></div>`).join('')}</div>`).join('');
  }
  // The two rows at the bottom of each tab open a sheet: how to earn, history, my collection
  function spSheet(k) {
    document.getElementById('sp-sheet')?.remove(); document.getElementById('sp-scrim')?.remove();
    if (!k || !data) return;
    const all = data.catalog.filter(winnable);
    const sc = document.createElement('div'); sc.id = 'sp-scrim'; sc.className = 'scrim'; sc.onclick = () => spSheet();
    const sh = document.createElement('div'); sh.id = 'sp-sheet'; sh.className = 'sheet'; sh.setAttribute('role', 'dialog');
    sh.innerHTML = `<div class="hd"><h3>${T(k === 'earn' ? 'How to earn coins and gems' : k === 'log' ? 'History' : 'My collection')}</h3><button class="x" id="sp-sx">${T('Close')}</button></div>
      ${k === 'earn' ? earnHtml() : k === 'log' ? logHtml()
        : collection(owned(), all)}`;
    document.body.append(sc, sh);
    sh.querySelector('#sp-sx').onclick = () => spSheet();
    spGo(sh);
  }
  // Tap one of today's items: your own avatar wears it (or plays it) in big, with the time left and the price
  let spTry = null, spTry3 = null;
  function tryClose() { if (spTry3) spTry3.stop(); spTry3 = null; spTry = null; document.getElementById('sp-try')?.remove(); document.getElementById('sp-tryscrim')?.remove(); }
  function tryOpen(id) {
    tryClose();
    const d = (data.shop || []).find(x => x.id === id), x = d && data.catalog.find(c => c.id === id); if (!x) return;
    spTry = id; arm = null;
    const sc = document.createElement('div'); sc.id = 'sp-tryscrim'; sc.className = 'scrim'; sc.onclick = tryClose;
    const sh = document.createElement('div'); sh.id = 'sp-try'; sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.style.setProperty('--rc', RARC[x.rar] || RARC.common);
    sh.innerHTML = `<div class="hd"><h3>${E(T(NAMES[id] || id))}</h3><button class="x">${T('Close')}</button></div>
      <button class="sp-try-av" aria-label="${E(T('Play it again'))}"><span class="sp-rays"></span><span class="sp-try-3d"></span></button>
      <div class="sp-row2"><span class="rr">${T(cap(x.rar))}</span>${timer(data.shopNext, 'Leaves in')}</div><div class="sp-try-buy"></div>`;
    document.body.append(sc, sh);
    sh.querySelector('.x').onclick = tryClose;
    const f = fOfItem(x), look = { ...fix(myLook()), st: 0, ...(f && x.type !== 'cel' ? { [f]: id } : {}), ...(['kit', 'hair', 'head', 'neck'].includes(x.type) ? { of: 'nofit' } : {}) };
    const box = sh.querySelector('.sp-try-3d'), flat = x.type === 'frame' || x.type === 'badge';
    const play = () => {
      if (x.type === 'emote') {
        sh.querySelectorAll('.av-bub').forEach(b => b.remove());
        if (id !== 'sign67' || !spTry3) { const b = document.createElement('div'); b.className = 'av-bub sp-bub'; b.textContent = EMO[id]; if (EMO_TXT[id]) { const t = document.createElement('small'); t.textContent = EMO_TXT[id]; b.appendChild(t); } sh.querySelector('.sp-try-av').appendChild(b); setTimeout(() => b.remove(), 2400); }
        emoSound(id);
      }
      if (spTry3) spTry3.play(x.type === 'emote' ? 'em:' + id : x.type === 'cel' ? id : x.type === 'hold' ? 'ob' : myLook().cel);
    };
    if (flat) box.innerHTML = artOf(x, 170); // a frame or a badge goes around / next to your picture, not on the 3D body
    else if (window.FLD3D) spTry3 = FLD3D.mount(box, look, { face: .35, drag: true, room: .12, big: true });
    else box.innerHTML = svg(look, { size: 170, full: true });
    sh.querySelector('.sp-try-av').onclick = play;
    if (['emote', 'cel', 'hold'].includes(x.type)) setTimeout(() => { if (spTry === id) play(); }, 450);
    tryBuy();
  }
  function tryBuy() {
    const b = document.querySelector('#sp-try .sp-try-buy'); if (!b || !spTry) return;
    const d = (data.shop || []).find(x => x.id === spTry); if (!d) { tryClose(); return; }
    b.innerHTML = buyBtn(spTry, d.gems);
    const y = b.querySelector('[data-buy]'), w = b.querySelector('[data-wear]');
    if (y) y.onclick = () => spBuy(y.dataset.buy); if (w) w.onclick = () => spWear(w.dataset.wear, w.dataset.f);
  }
  function spPaint() {
    if (!spRoot || !spRoot.isConnected) { spStop(); return; }
    if (document.getElementById('lk-ov')) return; // the changing room is on top: paint when it closes
    if (!document.getElementById('lk-ov')) draft = fix(myLook());
    tryBuy();
    const sc = window.scrollY;
    const pr = window.FLDSeason ? FLDSeason.ready() : 0;
    const tab = (k, ic, t, dot) => `<button role="tab" data-tab="${k}" aria-selected="${spTab === k}"><span aria-hidden="true">${ic}</span>${T(t)}${dot ? '<i class="sp-dot"></i>' : ''}</button>`;
    spRoot.innerHTML = `<div class="sp-hd"><h2>${T('Shop')}</h2><span class="sp-wallet"><button class="coinpill" data-sheet="earn" aria-label="${E(T('Coins'))}">🪙 <span data-noi18n>${data ? coinsTxt(data.coins) : '…'}</span></button><button class="gempill" data-jump="gems" aria-label="${E(T('Gems'))}">💎 <span data-noi18n>${data ? coinsTxt(data.gems || 0) : '…'}</span></button></span></div>
      <div class="sp-tabs" role="tablist">${tab('pass', '🎟️', 'Pass', pr)}${tab('packs', '🎁', 'Packs', data && data.freePack)}${tab('shop', '🛍️', 'Shop')}</div>
      <div class="sp-body">${spBody()}</div>`;
    const pe = spRoot.querySelector('#sp-pass'); if (pe && window.FLDSeason) FLDSeason.passTab(pe);
    // The costume of the week turns on your own avatar (a moving 3D model, only while this page is open)
    const ph = spRoot.querySelector('#sp3d'), wk = data && data.week;
    if (ph && wk) {
      const look = { ...draft, of: wk.id, st: 0 };
      if (sp3 && sp3el) { ph.replaceWith(sp3el); sp3.set(look); }
      else { sp3el = document.createElement('span'); sp3el.className = 'sp-3d'; ph.replaceWith(sp3el); sp3 = FLD3D.mount(sp3el, look, { face: .35, drag: true, room: .12, auto: 8 }); }
    }
    if (window.scrollY !== sc) window.scrollTo(0, sc);
    spBind();
    if (spJump && data) { const k = spJump; spJump = ''; if (k === 'earn') spSheet('earn'); else { const j = spRoot.querySelector('#sp-' + k); if (j) setTimeout(() => j.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); } }
  }
  function spBind() {
    const R = spRoot;
    R.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (spTab === b.dataset.tab) return; spTab = b.dataset.tab; arm = null; msg = ''; try { APP().buzz && APP().buzz(8); } catch (e) {} window.scrollTo(0, 0); spPaint(); });
    R.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { if (b.dataset.jump === 'gems' && !appStoreOn()) return spSheet('earn'); spTab = 'shop'; spJump = b.dataset.jump; spPaint(); });
    const ad = R.querySelector('[data-go="ad"]'); if (ad) ad.onclick = shopAd;
    R.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { try { APP().buzz && APP().buzz(8); } catch (e) {} tryOpen(b.dataset.look); });
    R.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => spSheet(b.dataset.sheet));
    R.querySelectorAll('[data-x15]').forEach(b => b.onclick = () => { spX = Number(b.dataset.x15); arm = null; spPaint(); });
    R.querySelectorAll('[data-miss]').forEach(b => b.onclick = () => {
      if (b.dataset.miss === 'gems' && appStoreOn()) return toShop('gems'); // gems can be bought there
      try { FLDSettings.sfx('nope'); APP().buzz(30); } catch (e) {} b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
    });
    R.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { if (!b.disabled) openPack(b.dataset.open, b.dataset.pay || 'coins', Number(b.dataset.x) || 1); });
    R.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => spBuy(b.dataset.buy));
    R.querySelectorAll('[data-wear]').forEach(b => b.onclick = () => spWear(b.dataset.wear, b.dataset.f));
    R.querySelectorAll('[data-gpack]').forEach(b => b.onclick = async () => { if (b.disabled) return; b.disabled = true; try { await buyGemsFlow(b.dataset.gpack); } catch (e) { msg = e.message || ''; spPaint(); } finally { b.disabled = false; } });
    const u = R.querySelector('#lk-use'); if (u) u.onclick = async () => {
      const c = R.querySelector('#lk-code').value.trim(); if (!c) return;
      try { const b = await api({ action: 'redeem', code: c }), g = b.redeemed || {}; if (g.creator) { spPaint(); card(); return creatorPop(g); } if ((g.pass || g.all) && window.FLDSeason) { FLDSeason.load(true); FLDSeason.firstLook(b.pass); } msg = g.all ? '🔓 ' + T('Everything is unlocked') : g.pass ? '⭐ ' + T('Premium track unlocked') : '🎉 +' + (g.gems ? coinsTxt(g.gems) + ' 💎' : coinsTxt(g.coins || 0) + ' 🪙'); } catch (e) { if (e.creatorNo) return creatorNo(e.creatorNo); msg = e.message; }
      spPaint(); window.scrollTo(0, 0); card();
    };
    const t = R.querySelector('#lk-test'); if (t) t.onclick = () => run({ action: 'test' }, '+1000 🪙 · +100 💎');
  }
  // ---------- Creator codes (Dec 22): website only, like every code field (Apple: no codes that give things inside the app) ----------
  // A creator's link (#code-NAME): kept 30 days on this phone, asked as soon as the player is signed in.
  const cm = location.hash.match(/^#code-([A-Za-z0-9]{3,16})$/);
  if (cm) { LS.set('fld.ccode', { code: cm[1].toUpperCase(), at: Date.now() }); history.replaceState(null, '', location.pathname + location.search); } // search: a tracking link (?from=) stays in the address
  function codeBox(html, look) {
    document.getElementById('ccp')?.remove();
    const ov = document.createElement('div'); ov.className = 'rwp'; ov.id = 'ccp'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = `<div class="rw-box">${html}</div>`; document.body.appendChild(ov);
    const el = ov.querySelector('.ccp-av'); let c3 = null;
    if (el && look) { if (window.FLD3D) c3 = FLD3D.mount(el, look, { face: .3, big: true, room: .2 }); else el.innerHTML = svg(look, { size: 170, full: true }); }
    const close = () => { if (c3) c3.stop(); ov.remove(); };
    ov.querySelectorAll('[data-x]').forEach(b => b.onclick = close);
    return { ov, close };
  }
  function creatorPop(g) {
    const it = g.skin, look = it ? { ...fix(myLook()), st: 0, of: it } : null;
    const { ov, close } = codeBox(`<span class="eyebrow" style="color:var(--gold)">${T('Creator code')}</span><h2 data-noi18n>${E(g.creator)}</h2>
      ${it ? `<div class="ccp-av"></div><b>${E(T(NAMES[it] || it))}</b><span class="small muted">${T(g.dup ? 'You already had this skin' : 'Exclusive skin, only with this code')}</span>` : ''}
      <div class="rw-items"><div class="rw-it"><span class="rw-ic">🪙</span><b class="num" data-noi18n>+${coinsTxt(g.coins)}</b><small>${T('Coins')}</small></div></div>
      ${it ? `<button class="btn" id="ccp-wear">${T('Wear it')}</button>` : ''}<button class="btn ghost" data-x>${T('Continue')}</button>`, look);
    try { APP().sfx && APP().sfx('win'); APP().buzz && APP().buzz([30, 60, 90]); } catch (e) {}
    const w = ov.querySelector('#ccp-wear'); if (w) w.onclick = () => { close(); draft = fix(myLook()); setLook('of', it); spPaint(); card(); };
  }
  // A look of the season pass just won: seen in big, with its month
  function passPop(id) {
    const { ov, close } = codeBox(`<span class="eyebrow" style="color:var(--gold)">⭐ ${T('Season pass')}</span><h2>${E(T(NAMES[id] || id))}</h2>${monthTag(id)}<div class="ccp-av"></div>
      <span class="small muted">${T('Only this month, only in this pass')}</span><button class="btn" id="ccp-wear">${T('Wear it')}</button><button class="btn ghost" data-x>${T('Continue')}</button>`, { ...fix(myLook()), st: 0, of: id });
    try { APP().sfx && APP().sfx('win'); APP().buzz && APP().buzz([30, 60, 90]); } catch (e) {}
    if (window.FLDLook) FLDLook.confetti();
    // The wardrobe has to know the new look before it can be worn
    ov.querySelector('#ccp-wear').onclick = async e => { e.currentTarget.disabled = true; await refresh(); close(); draft = fix(myLook()); setLook('of', id); spPaint(); card(); };
  }
  function creatorNo(b) {
    codeBox(`<span style="font-size:3rem;line-height:1">🎟️</span><h2>${T(b.title)}</h2><p style="margin:0">${T(b.error)}</p>
      ${b.days ? `<p class="muted" style="margin:0"><span>${T('Next code in')}</span> <b data-noi18n>${b.days} ${T(b.days > 1 ? 'days' : 'day')}</b></p>` : ''}<button class="btn" data-x>${T('Continue')}</button>`);
    try { APP().sfx && APP().sfx('nope'); APP().buzz && APP().buzz([40, 30, 40]); } catch (e) {}
  }
  function askCreator() {
    const c = LS.get('fld.ccode', null); if (!c || asking || !isIn() || window.NATIVE) return;
    if (Date.now() - (c.at || 0) > 30 * 86400e3) return LS.set('fld.ccode', null);
    // Never over a duel, the first launch or another pop-up
    if (['live', 'draft', 'flip', 'reveal', 'wait', 'seek'].includes((APP().S || {}).view) || document.querySelector('.ito,.tuttip,.rwp,.wcam,.sheet')) { clearTimeout(askT); askT = setTimeout(askCreator, 5000); return; }
    asking = true;
    const { ov, close } = codeBox(`<span class="eyebrow" style="color:var(--gold)">${T('Creator code')}</span><h2 data-noi18n>${E(c.code)}</h2><p style="margin:0">${T('Use this code? You get coins and an exclusive skin. One creator code per month.')}</p>
      <button class="btn" id="ccp-ok">${T('Use the code')}</button><button class="btn ghost" id="ccp-no">${T('Not now')}</button>`);
    ov.querySelector('#ccp-no').onclick = () => { LS.set('fld.ccode', null); asking = false; close(); };
    ov.querySelector('#ccp-ok').onclick = async e => {
      e.target.disabled = true; LS.set('fld.ccode', null);
      try { const b = await api({ action: 'redeem', code: c.code }); close(); card(); if ((b.redeemed || {}).creator) creatorPop(b.redeemed); }
      catch (x) { close(); if (x.creatorNo) creatorNo(x.creatorNo); else APP().toast && APP().toast(x.message); }
      asking = false;
    };
  }
  function spGo(R) {
    R.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
      const g = b.dataset.go; spSheet(); try { APP().buzz && APP().buzz(8); } catch (e) {}
      if (g === 'free') return openPack('free', 'free', 1);
      if (g === 'daily') return run({ action: 'daily' }, '☀️ +' + data.dailyN + ' 🪙');
      if (g === 'ad') return shopAd();
      if (g === 'pass' && window.FLDSeason) { spTab = 'pass'; window.scrollTo(0, 0); return spPaint(); }
      if (g === 'ref' && window.FLDSeason) return FLDSeason.openRef('shop');
      if (g === 'jug' && window.FLDJuggle) return FLDJuggle.open('shop');
      if (APP().go) { APP().S.backShop = g; APP().go(g); }
    });
  }
  async function spBuy(id) {
    const it = data.catalog.find(x => x.id === id) || {}, ds = (data.shop || []).find(x => x.id === id), gp = it.gems || (ds && ds.gems) || (data.week && data.week.id === id ? data.week.gems : 0);
    if (arm !== 'sp:' + id) { arm = 'sp:' + id; msg = ''; spPaint(); try { APP().buzz && APP().buzz(8); } catch (e) {} return; }
    arm = null;
    if ((data.gems || 0) < gp) { tryClose(); msg = T('Not enough gems yet.'); spTab = 'shop'; if (appStoreOn()) spJump = 'gems'; else window.scrollTo(0, 0); spPaint(); return; }
    try {
      await api({ action: 'buy', item: id }); msg = '✓ ' + T(NAMES[id] || id);
      try { APP().buzz && APP().buzz([30, 40, 60]); APP().sfx && APP().sfx('power'); } catch (e) {}
      const f = fOfItem(it);
      if (f) await spWear(id, f, true); else { spPaint(); if (it.type === 'emote') previewEmote(id); }
    } catch (e) { msg = e.message; spPaint(); }
  }
  async function spWear(id, f, quiet) {
    draft = { ...fix(myLook()), [f]: id }; if (f === 'kp' || window.FLD3D && FLD3D.fits && !FLD3D.fits(draft.of, f, id)) draft.of = 'nofit';
    if (data) data.look = draft;
    if (!quiet) msg = '✓ ' + T('Worn');
    spPaint(); card();
    try { await api({ action: 'look', look: draft }); } catch (e) {}
    spPaint();
  }
  function spStop() { tryClose(); spSheet(); if (spClock) { clearInterval(spClock); spClock = null; } if (sp3) { sp3.stop(); } sp3 = sp3el = null; spRoot = null; }
  function shopPage(root) {
    spSheet(); spRoot = root; arm = null; msg = '';
    spPaint();
    api().then(() => spPaint()).catch(e => { msg = e.message; spPaint(); });
    if (window.FLDSeason) FLDSeason.load(true).then(() => { if (spRoot === root && spTab === 'pass') spPaint(); });
    if (!spClock) spClock = setInterval(() => {
      if (!spRoot || !spRoot.isConnected) { spStop(); return; }
      let ended = false;
      document.querySelectorAll('#shoppage [data-end],#sp-try [data-end]').forEach(b => { const left = Number(b.dataset.end) - now(); if (left <= 0) ended = true; b.textContent = fmtLeft(left); });
      // A timer reached zero: the server has the new day / week. Ask again (at most once a minute).
      if (ended && Date.now() - spRefetch > 60e3) { spRefetch = Date.now(); api().then(() => spPaint()).catch(() => {}); }
    }, 1000);
  }
  // Red dot on the Shop tab when the free daily pack is ready (Clash Royale style: the free thing is always the first reason to open the shop)
  function shopDot() {
    const b = document.getElementById('tab-shop'); if (!b) return;
    const f = LS.get('fld.fpk', null), on = isIn() && !!((window.FLDSeason && FLDSeason.ready()) || (data ? data.freePack || (data.shopNext && Date.now() >= data.shopNext) : f && (f.ready || (f.next && Date.now() >= f.next))));
    let d = b.querySelector('.rdot');
    if (on && !d) { d = document.createElement('span'); d.className = 'rdot'; b.appendChild(d); } else if (!on && d) d.remove();
  }
  setInterval(shopDot, 60e3);

  // An item of the season pass: its name, picture and the part of the look it changes
  function passItem(id, size) { const c = every.find(x => x.id === id); return { name: NAMES[id] || id, art: c ? artOf(c, Math.round((size || 54) * (c.type === 'cel' ? .75 : 1))) : '', field: c && c.type !== 'emote' ? fOfItem(c) : '' }; }
  window.FLDAvatar = { nightItem, passPop, monthTag, passItem, preSoon, welcomePack, faceOff, shopPage, shopPaint: () => spPaint(), eurTag, shopDot, toShop, tierOf, tierBadge, lvlBadge, duelTotal, tierName, rewardPop, duelReward, liveStrip, slotOf, versus, mountAll, repaint, adsReady, watchAd, holdSvg, winner, playWinner, svg, chip, lookOfSide, myLook, fromName, open, card, refresh, incoming, celebrateSide, goalAv, duelPay, CPU };
})();
