// Made-up numbers for /admin.html#demo, so the page can be seen full before there are players. Never mixed with the real ones.
(function () {
  'use strict';
  const FEW = /^#demo-stats-peu/.test(location.hash) ? .02 : 1; // #demo-stats-peu: the numbers page with very few players
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, near = (n, q = .2) => Math.max(0, Math.round(n * (1 - q + 2 * q * rnd())));
  const day = i => new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
  const CC = { FR: 100, BE: 21, CH: 14, ES: 17, GB: 13, DE: 11, IT: 10, MA: 9, DZ: 6, SN: 5, CI: 4, CA: 7, US: 6, BR: 5, PT: 4, NL: 3, TN: 3, MX: 3, AR: 2, RE: 2, JP: 1, AU: 1, SE: 1, PL: 2, TR: 2 };
  const split = (n, o) => { const t = Object.values(o).reduce((a, b) => a + b, 0), r = {}; for (const k in o) { const v = Math.round(near(n * o[k] / t, .25)); if (v) r[k] = v; } return r; };
  const DAYS = Array.from({ length: 60 }, (_, i) => {
    const d = day(i), wd = new Date(d + 'T12:00').getDay(), we = [5, 6, 0].includes(wd) ? 1.7 : wd === 2 || wd === 3 ? 1.25 : 1, g = FEW * (FEW < 1 && i > 12 ? 0 : 1) * we * Math.max(.12, 1 - i / 62), act = near(410 * g, .08), nw = near((i === 9 || i === 10 ? 160 : 62) * g, .15);
    return { d, act, nw, opens: near(act * 2.6, .1), start: near(170 * g, .12), cpu: near(110 * g, .12), i };
  });
  const over = DAYS.slice(0, 30).map(x => ({ day: x.d, visitors: Math.round(x.act * 1.45), opens: split(x.opens, { ios: 46, android: 21, pwa: 14, web: 19 }), lang: split(x.opens, { fr: 62, en: 15, es: 11, de: 6, it: 5, other: 1 }),
    views: split(x.opens * 3, { home: 40, live: 22, draft: 14, result: 12, shop: 10, profile: 8, ranking: 7, duels: 6, friends: 4, settings: 2 }),
    funnel: { open: x.opens, intro: near(x.nw * 2.3, .05), intro_done: near(x.nw * 2.1, .04), tut_start: near(x.nw * 1.95, .04), tut_done: near(x.nw * 1.7, .04), match: near(x.opens * .7), draft: near(x.start * 2), live: near(x.start * 3), result: near(x.start * 1.8), online: near(x.start * 1.4), seek: near(x.start * .5), signin: near(x.nw * 1.1) }, errors: x.i % 6 === 2 ? { a: 2 } : {} }));
  const fri = (() => { let n = Math.round(Date.parse(day(0) + 'T00:00:00Z') / 864e5); return n - (n + 6) % 7; })(), dn = n => new Date(n * 864e5).toISOString().slice(0, 10), today = Math.round(Date.parse(day(0) + 'T00:00:00Z') / 864e5);
  const time = x => { const s = x.act * 1.3 * 60, r = n => Math.round(near(s * n, .1)); return { 't:live': r(13 + 2 * (x.start / Math.max(1, x.act))), 't:shop': r(1.6), 't:locker': r(2.1), 't:keep': r(2.8), 't:other': r(3.4), 't:vis': near(x.act * 1.3 * 3.4, .08) }; };
  const kpi = {
    days: DAYS.map(x => ({ day: x.d, active: x.act, cc: split(x.opens, CC), k: { start: x.start, end: Math.round(x.start * .9), gave: Math.round(x.start * .06), cpu: x.cpu, inv: near(x.start * .95, .1), join: near(x.start * .62, .1), mm: near(x.start * .38, .1), cin: x.start * 260, cout: x.start * 188, gin: x.start * 9, gout: x.start * 5, ...(x.i < 45 ? time(x) : {}) }, ppl: x.i < 45 ? Math.round(x.act * 1.3) : 0 })),
    weeks: Array.from({ length: 9 }, (_, i) => { const f = fri - 7 * i, n = Math.round([640, 905, 861, 742, 655, 520, 410, 300, 190][i] * FEW * (FEW < 1 && i > 1 ? 0 : 1)), r = [0, .36, .34, .31, .32, .28, .26, .22, .24][i]; const open = today >= f + 7; return { fri: dn(f), n, back: open ? Math.round(n * (today > f + 10 ? r : r * .4)) : 0, done: today > f + 10, open }; }),
    cohorts: DAYS.map(x => ({ day: x.d, age: x.i, n: x.nw, r1: x.i ? Math.round(x.nw * .47) : 0, r7: x.i > 7 ? Math.round(x.nw * .29) : 0, r30: x.i > 30 ? Math.round(x.nw * .16) : 0, p: Math.round(x.nw * .58) })),
    wau: FEW < 1 ? [19, 11] : [1340, 1190], mau: FEW < 1 ? [27, 0] : [3620, 2480]
  };
  const base = { FR: 61, BE: 13, CH: 9, ES: 8, GB: 6, DE: 5, IT: 5, MA: 6, DZ: 3, SN: 3, CI: 2, CA: 4, US: 3, BR: 3, PT: 2, TN: 2, RE: 1, MX: 1, NL: 1, JP: 1, AU: 1 };
  const online = () => { const h = new Date().getTime(), n = 200, slots = Array.from({ length: n }, (_, i) => Math.round(12 + 128 * Math.exp(-(((i - 172) / 20) ** 2)) + 46 * Math.exp(-(((i - 96) / 24) ** 2)) + 6 * rnd())); return { now: 142, peak: 163, slots, end: h }; };
  const NM = ['Exemple_Leo', 'Exemple_Ines', 'Exemple_Tom', 'Exemple_Sam', 'Exemple_Nora', 'Exemple_Max', 'Exemple_Lina', 'Exemple_Hugo'];
  window.FLDDEMO = async b => {
    if (b.action === 'live') { const cc = {}; let now = 0, duel = 0; for (const k in base) { const n = Math.max(1, base[k] + Math.round((rnd() - .5) * 3)), d = Math.round(n * .6); cc[k] = { n, duel: d, who: Array.from({ length: Math.round(n * .7) }, (_, i) => ({ name: NM[i % 8] + (k.charCodeAt(0) + i), duel: i < d * .7 })) }; now += n; duel += d; } return { now, duel, cc }; }
    if (b.action === 'online') return online();
    if (b.action === 'kpi') return kpi;
    if (b.action === 'overview') return { days: over, errs: [] };
    if (b.action === 'creators') return { list: [{ name: 'Créateur A', code: 'EXEMPLE1', all: 212, fresh: 171, month: 90, on: 1 }, { name: 'Créateur B', code: 'EXEMPLE2', all: 134, fresh: 98, month: 60, on: 1 }, { name: 'Créateur C', code: 'EXEMPLE3', all: 47, fresh: 31, month: 47, on: 1 }] };
    if (b.action === 'reports') return { reports: [] };
    if (b.action === 'players') { const ps = NM.map((name, i) => ({ id: 'exemple' + i, name, email: '', via: i < 6 ? 'google' : 'guest', coins: 240 * (i + 1), gems: 15 * i, elo: 1000 + 23 * i, games: 9, w: 5, d: 1, l: 3, at: Date.now() - i * 864e5, country: 'FR' })); return { total: 8, accounts: 6, coins: 8640, gems: 420, players: ps }; }
    if (b.action === 'kits' || b.action === 'kit') { const k = window.FLDDEMOKITS = window.FLDDEMOKITS || { 3: { k: [null, ['#ffffff', '#c8102e']], at: Date.now() } }; if (b.id) { if (b.k[0] || b.k[1]) k[b.id] = { k: b.k, at: b.ko }; else delete k[b.id]; } return { kits: JSON.parse(JSON.stringify(k)) }; }
    if (b.action === 'kitsm') return { k: null };
    if (b.action === 'football') { if (b.path !== 'fixtures') return []; // real fixture names: only colours are shown here, no score
      return [[1, 39, 'Newcastle', 'Manchester City', 20], [2, 39, 'Tottenham', 'Bournemouth', 15], [3, 39, 'Hull City', 'Liverpool', 15], [4, 39, 'Aston Villa', 'Leeds', 12], [5, 39, 'Manchester United', 'Sunderland', 12], [6, 66, 'Sablé', 'Lannion', 14]].map(([id, l, h, a, t]) => ({ fixture: { id, date: new Date(new Date().setHours(t, 0, 0, 0)).toISOString() }, league: { id: l }, teams: { home: { id: id * 10, name: h }, away: { id: id * 10 + 1, name: a } } })); }
    if (b.action === 'prem') { const on = b.op !== 'take', d = new Date(), M = i => new Date(Date.UTC(d.getFullYear(), d.getMonth() + i, 1)).toISOString().slice(0, 7), k = b.n || 1; return { ok: true, moved: 1, until: on ? M(k - 1) : '', months: [0, 1, 2].map(i => ({ m: M(i), on: on && i < k, given: on && i < k })) }; }
    if (b.action === 'gifts') return { max: { coins: 100000, gems: 5000 }, list: [{ pid: 'exemple0', name: NM[0], c: 'coins', n: 500, bal: 740, at: Date.now() - 36e5 }, { pid: 'exemple1', name: NM[1], c: 'gems', n: -50, bal: 15, at: Date.now() - 72e5 }] };
    if (b.action === 'links') return { creators: [{ code: 'EXEMPLE1', name: 'Créateur A' }], list: [{ slug: 'tiktok-bio', name: 'TikTok bio', all: [1840, 212, 131], week: [620, 74, 45] }, { slug: 'createur-a', name: 'Créateur A', code: 'EXEMPLE1', all: [960, 171, 118], week: [310, 52, 37] }] };
    if (b.action === 'health') { const n = Date.now(), m = (id, t, el, sig, bad) => ({ id, t, st: '2H', el, ex: 0, seen: n - 9e3, sigAt: n - sig, clkAt: n - 2e4, play: true, bad }); return { now: n, db: 12, mail: true, line: { ok: true, n: 87 }, matches: [m(1, 'Redhill – Bluewater', 63, 5e4, ''), m(2, 'Oakfield – Marlow', 58, 78e4, 'stats')], log: [{ at: n - 6e4, ok: 0, title: 'Stats bloquées : Oakfield – Marlow', text: 'Exemple d\'alerte.' }] }; }
    if (b.action === 'duels' || b.action === 'matchduels') { const n = Date.now();
      const ms = [{ k: '1', title: 'Redhill – Bluewater', ko: n - 72 * 6e4, st: '2H', min: 57, goals: [2, 1], seen: n - 12e3, people: 2486, cpu: 1870, n: { live: 1243, ready: 0, draft: 0, wait: 0 } }, { k: '2', title: 'Oakfield – Marlow', ko: n - 60 * 6e4, st: 'HT', min: 45, goals: [0, 0], seen: n - 25e3, people: 614, cpu: 452, n: { live: 307, ready: 0, draft: 0, wait: 0 } },
        { k: '3', title: 'Northport – Valecrest', ko: n + 20 * 6e4, st: 'NS', min: null, goals: null, seen: 0, people: 0, cpu: 36, n: { live: 0, ready: 58, draft: 9, wait: 14 } }];
      if (b.action === 'duels') return { now: n, live: 1550, people: 3100, cpu: 2358, before: 81, matches: ms };
      const m = ms.find(x => x.k === b.k), qq = String(b.q || '').toLowerCase();
      if (b.st === 'cpu') { const g = Math.round(m.cpu / 4), f = Array.from({ length: m.cpu - g }, (_, i) => NM[i % 8] + (i + 2000)).filter(x => x.toLowerCase().includes(qq)), pages = Math.max(1, Math.ceil(f.length / 50)), page = Math.min(pages - 1, b.page || 0); return { now: n, match: m, st: 'cpu', total: f.length, page, pages, duels: [], names: f.slice(page * 50, page * 50 + 50), guests: g }; }
      const N = ['T. Moreau', 'J. Hale', 'K. Brandt', 'L. Silva', 'N. Okafor', 'M. Rossi', 'O. Berg', 'I. Novak'], all = [];
      for (const st of ['live', 'ready', 'draft', 'wait']) for (let i = 0; i < m.n[st]; i++) { const p = q => st === 'wait' || (st === 'draft' && q > 1) ? [] : [N[(i + q) % 8], N[(i + q + 3) % 8]].slice(0, st === 'draft' ? 1 : 2), a = NM[i % 8] + i, c = NM[(i + 3) % 8] + i;
        all.push({ code: 'exemple' + st + i, st, at: n - i * 6e4, mm: st === 'live' && i % 2 ? 1 : 0, tot: st === 'live' ? [60 + (i * 37) % 110, 60 + (i * 53) % 110] : null, sides: [{ name: a, on: i % 5 ? 1 : 0, players: p(0) }, st === 'wait' ? null : { name: c, on: 1, players: p(4) }],
          acts: st === 'live' ? [{ s: 0, t: 'double', m: 23, a: N[i % 8] }, { s: 1, t: 'freeze', m: 31, a: N[i % 8] }, { s: 1, t: 'swap', m: 46, a: 'S. Duarte', b: N[(i + 4) % 8] }] : [] }); }
      const q = String(b.q || '').toLowerCase(), f = all.filter(d => (!b.st || d.st === b.st) && (!q || d.sides.some(s => s && s.name.toLowerCase().includes(q)))), pages = Math.max(1, Math.ceil(f.length / 50)), page = Math.min(pages - 1, b.page || 0);
      return { now: n, match: m, total: f.length, page, pages, duels: f.slice(page * 50, page * 50 + 50) }; }
    if (b.action === 'duelsay') return { ok: true, n: b.k ? { 1: 1243, 2: 307, 3: 67 }[b.k] : 1 };
    if (b.action === 'control') return { now: Date.now(), sw: { keep: Date.now() - 36e5 }, msg: null };
    throw new Error('Cet onglet n\'a pas d\'exemple.');
  };
})();
