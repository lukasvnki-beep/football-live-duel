// Admin page, tabs "En direct" (world map) and "Chiffres" (Dec 23, Lukas). Numbers: api/_kpi.js and api/ping.js. Map: admin-map.js.
// admin.html calls FLDKPI.live / FLDKPI.stats with { api, out, sum, fmt, esc, cache, alive, VIEW, STEPS }.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const css = document.createElement('style');
  css.textContent = `
main.wide{max-width:1120px}
.demo{background:#4a3500;border:1px solid #ffd166;color:#ffe7ad;border-radius:12px;padding:8px 12px;margin:0 0 10px;font-weight:700}
.k-h{display:flex;flex-wrap:wrap;gap:6px 28px;align-items:flex-end;margin:4px 0 10px}
.k-hero{font-size:3.6rem;font-weight:750;line-height:1;letter-spacing:-.02em}
.k-hero small{display:block;line-height:1.35;font-size:.95rem;font-weight:500;letter-spacing:0;color:var(--muted);margin-top:6px}
.k-side{font-size:1.5rem;font-weight:700;line-height:1.1}.k-side small{display:block;font-size:.86rem;font-weight:500;color:var(--muted);margin-top:4px}
.k-map{position:relative;background:#0b1728;border:1px solid var(--line);border-radius:16px;overflow:hidden}
.k-map svg{display:block;width:100%;height:auto;aspect-ratio:1000/436}
@media(max-width:640px){.k-map svg{aspect-ratio:860/436}.k-hero{font-size:3rem}}
.k-on{display:inline-block;width:.36em;height:.36em;border-radius:50%;background:var(--accent);vertical-align:.18em;margin-right:.06em}
.k-map path{fill:#1f3650;stroke:#0b1728;stroke-width:.6;vector-effect:non-scaling-stroke}.k-map path.on{fill:#2c5672}
.k-dot{fill:var(--c);stroke:#0b1728;stroke-width:1.5;vector-effect:non-scaling-stroke;cursor:default}
.k-pulse{fill:var(--c);opacity:0;transform-box:fill-box;transform-origin:center;animation:kp 2.4s ease-out infinite;pointer-events:none}
@keyframes kp{0%{transform:scale(1);opacity:.5}100%{transform:scale(2.4);opacity:0}}
@media(prefers-reduced-motion:reduce){.k-pulse{animation:none;opacity:.18;transform:scale(1.5)}}
.k-map text{fill:#edf5ff;font-weight:700;text-anchor:middle;pointer-events:none;paint-order:stroke;stroke:#0b1728;stroke-width:.2em;stroke-linejoin:round}
.k-two{display:grid;gap:12px}@media(min-width:900px){.k-two{grid-template-columns:1fr 1fr}.k-live{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(260px,1fr);gap:14px;align-items:start}}
.k-bar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:6px 0;align-items:baseline}
.k-bar i{grid-column:1/-1;display:block;height:8px;border-radius:0 4px 4px 0;background:var(--c,#338ced);min-width:2px}
.k-who{display:flex;flex-wrap:wrap;gap:4px 6px;margin:2px 0 10px}.k-who span{background:#1b3148;border-radius:8px;padding:2px 8px;font-size:.86rem;overflow-wrap:anywhere}.k-who .no{background:none;padding-left:2px;color:var(--muted)}
.k-bar b{font-variant-numeric:tabular-nums}
.k-card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:12px 0;min-width:0}
.k-two .k-card{margin:0}.k-cols{align-items:start}.k-cols>div{display:grid;gap:12px;min-width:0}
.k-card h2{margin:0 0 2px}.k-card p{margin:0 0 10px}
.k-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:12px 0}
.k-tile{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.k-tile b{display:block;font-size:1.8rem;line-height:1.15}.k-tile span{font-weight:600}.k-tile small{display:block;color:var(--muted);margin-top:2px}
.k-time{grid-template-columns:repeat(3,1fr)}@media(max-width:640px){.k-time{grid-template-columns:1fr 1fr}.k-time>:first-child{grid-column:1/-1}}
.k-up{color:var(--accent)}.k-down{color:var(--red)}
.k-plot{position:relative}.k-plot svg{display:block;width:100%;height:auto;overflow:visible}.k-plot text{fill:var(--muted);font-size:11px}
.k-tip{position:fixed;z-index:9;background:#edf5ff;color:#08111e;border-radius:8px;padding:6px 9px;font-size:.84rem;font-weight:600;pointer-events:none;white-space:pre-line;box-shadow:0 4px 18px #0008}
.k-leg{display:flex;gap:14px;font-size:.84rem;color:var(--muted);margin-bottom:6px}.k-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.k-say{border-left:3px solid var(--gold);padding:6px 10px;margin:10px 0 0;background:#1a2a3e;border-radius:0 8px 8px 0}
details.k-card summary{cursor:pointer;font-weight:700}
.k-four{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}@media(min-width:900px){.k-four{grid-template-columns:repeat(4,1fr)}}
.k-one{background:var(--panel);border:1px solid var(--line);border-top:4px solid var(--c,var(--line));border-radius:16px;padding:12px 14px;min-width:0}
.k-one h2{font-size:.95rem;font-weight:600;margin:0;color:var(--muted)}.k-one b{display:block;white-space:nowrap;font-size:clamp(1.65rem,7.4vw,2.1rem);line-height:1.3;letter-spacing:-.01em}.k-one b.txt{font-size:1.5rem;line-height:1.7}.k-one p{margin:2px 0 0;line-height:1.35}.k-one em{display:inline-block;font-style:normal;font-weight:700;font-size:.86rem;color:var(--c);margin-top:6px}
.k-do{border-left:4px solid var(--gold);background:#1a2a3e;border-radius:0 14px 14px 0;padding:12px 16px;margin:12px 0}.k-do b{display:block}.k-do p{margin:2px 0 0}
#out .k-card .tw+h2{margin-top:18px}.k-days td:first-child{white-space:nowrap}
details.k-sec{background:var(--panel);border:1px solid var(--line);border-radius:16px;margin:10px 0}
.k-sec>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:12px;padding:13px 16px}.k-sec>summary::-webkit-details-marker{display:none}.k-sec>summary span{flex:1;min-width:0}.k-sec>summary b{display:block}.k-sec>summary small{color:var(--muted);font-size:.86rem}
.k-sec>summary::after{content:'';width:9px;height:9px;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(45deg);flex:none;margin:-4px 4px 0}.k-sec[open]>summary::after{transform:rotate(-135deg);margin-top:4px}
.k-sec>div{padding:0 12px 12px}.k-sec .k-card,.k-sec .k-tile{background:#0d1a2b}`;
  document.head.appendChild(css);

  const RED = '#ff6b7a', BLUE = '#338ced', ORANGE = '#e76624', GREEN = '#64efb0', GOLD = '#ffd166';
  let names; try { names = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  const okcc = c => /^[A-Z]{2}$/.test(c);
  const cname = c => { if (!okcc(c)) return 'Pays inconnu'; try { return (names && names.of(c)) || c; } catch (e) { return c; } };
  const flag = c => okcc(c) ? String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt(0))) : '🌐';
  const pct = (a, b) => b > 0 ? Math.round(100 * a / b) : 0;
  const dec = n => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const dshort = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const total = o => Object.values(o || {}).reduce((s, n) => s + n, 0);
  const sumOf = list => list.reduce((a, o) => { for (const k in o) a[k] = (a[k] || 0) + o[k]; return a; }, {});

  // ---------- Tooltip: any element with data-tip ----------
  const tip = document.createElement('div'); tip.className = 'k-tip'; tip.hidden = true; document.body.appendChild(tip);
  const showTip = e => {
    const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { tip.hidden = true; return; }
    tip.textContent = t.dataset.tip; tip.hidden = false;
    const r = tip.getBoundingClientRect(); tip.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, e.clientX - r.width / 2)) + 'px'; tip.style.top = Math.max(6, e.clientY - r.height - 14) + 'px';
  };
  document.addEventListener('pointermove', showTip); document.addEventListener('pointerdown', showTip); document.addEventListener('scroll', () => { tip.hidden = true; }, true);

  // ---------- Small charts ----------
  const nice = m => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 5, 10].map(x => x * p).find(x => x >= m && (x / 4) % 1 === 0) || Math.ceil(m / p / 4) * 4 * p; };
  // series = [{ name, color, v: [] }] : one series = line with a light area, several = stacked columns
  function plot(C, labels, series, o = {}) {
    const W = innerWidth < 640 ? 360 : o.wide && innerWidth > 900 ? 1060 : 640, H = o.h || 170, L = 42, R = 14, T = 12, B = 22, n = labels.length, tot = labels.map((_, i) => series.reduce((s, x) => s + x.v[i], 0));
    const top = nice(Math.max(1, ...tot)), y = v => T + (H - T - B) * (1 - v / top), step = (W - L - R) / (o.col ? n : Math.max(1, n - 1)), x = i => L + step * (o.col ? i + .5 : i);
    let g = [0, .5, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(top * f)}" y2="${y(top * f)}" stroke="#294056"/><text x="${L - 7}" y="${y(top * f) + 4}" text-anchor="end">${C.fmt(top * f)}</text>`).join('');
    const every = Math.max(1, Math.ceil(n / (W < 640 ? 4 : 6)));
    g += labels.map((l, i) => (n - 1 - i) % every === 0 ? `<text x="${Math.min(W - R - 12, Math.max(L + 12, x(i)))}" y="${H - 5}" text-anchor="middle">${C.esc(l)}</text>` : '').join('');
    if (o.col) {
      const w = Math.min(24, step * .68);
      labels.forEach((_, i) => { let b = 0; const on = series.filter(s => s.v[i] > 0); on.forEach((s, j) => { const y0 = y(b), y1 = y(b + s.v[i]), last = j === on.length - 1, h = Math.max(1, y0 - y1 - (j ? 2 : 0)), r = last ? Math.min(4, h, w / 2) : 0, a = x(i) - w / 2, q = y0 - (j ? 2 : 0);
        g += `<path fill="${s.color}" d="M${a} ${q}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`; b += s.v[i]; }); });
    } else {
      const s = series[0], pts = s.v.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1));
      g += `<path d="M${L} ${y(0)}L${pts.join('L')}L${x(n - 1)} ${y(0)}z" fill="${s.color}" opacity=".12"/><path d="M${pts.join('L')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(n - 1)}" cy="${y(s.v[n - 1])}" r="4.5" fill="${s.color}" stroke="#111f31" stroke-width="2"/>`;
    }
    g += labels.map((l, i) => `<rect x="${x(i) - step / 2}" y="0" width="${step}" height="${H}" fill="transparent" data-tip="${C.esc((o.tips ? o.tips[i] : l) + '\n' + series.map(s => `${s.name} : ${C.fmt(s.v[i])}`).join('\n'))}"/>`).join('');
    return (series.length > 1 ? `<div class="k-leg">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` : '') + `<div class="k-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${C.esc(o.label || '')}">${g}</svg></div>`;
  }
  const bars = (C, rows, color, max) => { const m = max || Math.max(1, ...rows.map(r => r[1])); return rows.map(([l, n, t, x]) => `<div class="k-bar"><span>${l}</span><b>${t || C.fmt(n)}</b><i style="width:${100 * n / m}%;--c:${color || BLUE}${n ? '' : ';visibility:hidden'}"></i></div>${x || ''}`).join('') || '<p class="muted small">Rien encore.</p>'; };

  // ---------- World map ----------
  const VIEWS = { w: [0, 0, 1000, 436], e: [418, 38, 190, 98] };
  function mapSvg(C, cc, color, live, zoom) {
    const W = window.FLDWORLD, wide = innerWidth > 640, v = zoom === 'e' ? VIEWS.e : wide ? VIEWS.w : [110, 0, 860, 436], px = v[2] / 1000 * (wide ? 1 : zoom === 'e' ? 2.1 : 2.4);
    const land = Object.entries(W.s).map(([k, d]) => `<path d="${d}"${cc[k] ? ' class="on"' : ''}/>`).join('');
    const max = Math.max(1, ...Object.values(cc)), list = Object.entries(cc).filter(([k, n]) => n > 0 && W.c[k]).sort((a, b) => b[1] - a[1]);
    const r = n => (6 + 18 * Math.sqrt(n / max)) * px * (zoom === 'e' ? 1.25 : wide ? 1 : .8);
    // Numbers only where they fit: biggest first, skipped when another numbered dot is too close
    const put = [], lab = list.filter(([k, n]) => { if (r(n) < 8.5 * px) return false; const c = W.c[k]; if (put.length >= (zoom === 'e' ? 14 : 8) || put.some(p => Math.hypot(p[0] - c[0], p[1] - c[1]) < 34 * px)) return false; put.push(c); return true; }).map(x => x[0]);
    return `<svg viewBox="${v.join(' ')}" preserveAspectRatio="xMidYMid ${zoom === 'e' ? 'slice' : 'meet'}" role="img" aria-label="Carte du monde des joueurs" style="--c:${color}"><g>${land}</g>` +
      list.map(([k, n], i) => { const [x, y] = W.c[k]; return (live ? `<circle class="k-pulse" cx="${x}" cy="${y}" r="${r(n)}" style="animation-delay:-${(i * .37 % 2.4).toFixed(2)}s"/>` : '') + `<circle class="k-dot" cx="${x}" cy="${y}" r="${r(n)}" fill-opacity=".85" data-tip="${C.esc(cname(k) + ' : ' + C.fmt(n))}"/>`; }).join('') +
      list.filter(([k]) => lab.includes(k)).map(([k, n]) => { const [x, y] = W.c[k], f = 13 * px; return `<text x="${x}" y="${y + f * .35}" font-size="${f}">${C.fmt(n)}</text>`; }).join('') + '</svg>';
  }

  // ---------- Tab: En direct ----------
  async function live(C) {
    const on0 = C.api('/api/admin', { action: 'online' }), kp = C.cache.kpi ? Promise.resolve(C.cache.kpi) : C.api('/api/admin', { action: 'kpi', days: 60 });
    let [L, on, K] = await Promise.all([C.api('/api/admin', { action: 'live' }), on0, kp]); C.cache.kpi = K;
    if (!C.alive()) return;
    const st = C.cache.lv || (C.cache.lv = { p: 'now', z: 'w' });
    C.sum.textContent = 'La page se met à jour toute seule toutes les 15 secondes. On voit le pays et le pseudo, jamais la ville.';
    C.out.innerHTML = `<div class="k-h"><div class="k-hero"><span class="k-on"></span> <span id="lv-n"></span><small>joueurs sur l'app maintenant</small></div>
      <div class="k-side"><span id="lv-d"></span><small>en plein duel</small></div><div class="k-side"><span id="lv-c"></span><small>pays en ce moment</small></div><div class="k-side"><span id="lv-p"></span><small>record du jour</small></div></div>
      <div class="row" style="flex-wrap:wrap;gap:4px 14px"><div class="seg" id="lv-per">${[['now', 'Maintenant'], ['day', 'Aujourd\'hui'], ['week', '7 jours']].map(([k, t]) => `<button data-p="${k}">${t}</button>`).join('')}</div><div class="seg" id="lv-zoom"><button data-z="w">Monde</button><button data-z="e">Europe</button></div></div>
      <div class="k-live"><div><div class="k-map" id="lv-map"></div><p class="small muted" id="lv-note" style="margin:8px 2px"></p>
      <div class="k-card"><h2>Joueurs en même temps, aujourd'hui</h2><p class="small muted">Pour voir à quelle heure les gens viennent. Il y aura des pics avant et pendant les matchs.</p><div id="lv-h"></div></div></div><div class="k-card" style="margin-top:0"><h2>Pays</h2><div id="lv-list"></div></div></div>`;
    const counts = () => st.p === 'now' ? Object.fromEntries(Object.entries(L.cc).map(([k, x]) => [k, x.n])) : sumOf(K.days.slice(0, st.p === 'day' ? 1 : 7).map(d => d.cc));
    // Usernames under a country. No account = no username
    const who = k => { const x = L.cc[k] || { n: 0 }, w = x.who || [], cut = w.slice(0, 20), no = Math.max(0, x.n - w.length); return `<div class="k-who">${cut.map(p => `<span>${C.esc(p.name)}${p.duel ? ' <b title="en plein duel">⚔️</b>' : ''}</span>`).join('')}${w.length > 20 ? `<span class="no">+ ${C.fmt(w.length - 20)} autres</span>` : ''}${no ? `<span class="no">${w.length ? '+ ' : ''}${C.fmt(no)} sans compte</span>` : ''}</div>`; };
    const paint = () => {
      const cc = counts(), now = st.p === 'now', rows = Object.entries(cc).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), t = total(cc);
      $('lv-n').textContent = C.fmt(L.now); $('lv-d').textContent = C.fmt(L.duel); $('lv-c').textContent = C.fmt(Object.keys(L.cc).filter(okcc).length); $('lv-p').textContent = C.fmt(Math.max(on.peak, L.now));
      C.out.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === st.p)); C.out.querySelectorAll('[data-z]').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === st.z));
      $('lv-map').innerHTML = mapSvg(C, cc, now ? GREEN : BLUE, now, st.z);
      $('lv-note').textContent = now ? 'Plus le point est gros, plus il y a de joueurs. Quand quelqu\'un ferme l\'app, son point disparaît en 5 minutes au plus. ⚔️ = en plein duel.' : 'Nombre d\'ouvertures de l\'app par pays. Une même personne peut ouvrir l\'app plusieurs fois.';
      $('lv-list').innerHTML = rows.length ? bars(C, rows.slice(0, 12).map(([k, n]) => [`${flag(k)} ${C.esc(cname(k))}`, n, `${C.fmt(n)} <span class="muted small">${pct(n, t)} %</span>`, now ? who(k) : '']), now ? GREEN : BLUE) + (rows.length > 12 ? `<p class="small muted" style="margin:6px 0 0">+ ${rows.length - 12} autres pays</p>` : '') : '<p class="muted">Personne pour l\'instant.</p>';
    };
    const hours = () => { // the last value of each half hour would hide peaks: keep the highest one
      const s = on.slots || [], per = 6, v = [], lab = []; const t0 = on.end - s.length * 300e3;
      for (let i = 0; i < s.length; i += per) { v.push(Math.max(...s.slice(i, i + per))); lab.push(new Date(t0 + i * 300e3).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })); }
      $('lv-h').innerHTML = v.length > 1 ? plot(C, lab, [{ name: 'Joueurs en ligne', color: BLUE, v }], { label: 'Joueurs en ligne par demi-heure' }) : '<p class="muted small">La courbe se dessine au fil de la journée.</p>';
    };
    C.out.onclick = e => { const p = e.target.closest('[data-p]'), z = e.target.closest('[data-z]'); if (p) st.p = p.dataset.p; else if (z) st.z = z.dataset.z; else return; paint(); };
    paint(); hours();
    let n = 0; clearTimeout(live.t);
    const tick = async () => {
      if (!C.alive() || !$('lv-map')) return;
      if (!document.hidden) try {
        const r = await C.api('/api/admin', { action: 'live' }), slow = ++n % 20 === 0; let o2, k2;
        if (slow) [o2, k2] = await Promise.all([C.api('/api/admin', { action: 'online' }), C.api('/api/admin', { action: 'kpi', days: 60 })]);
        if (!C.alive() || !$('lv-map')) return;
        const same = JSON.stringify(r) === JSON.stringify(L); L = r; if (slow) { on = o2; K = C.cache.kpi = k2; hours(); }
        if (!same || slow) paint();
      } catch (e) {}
      live.t = setTimeout(tick, 15e3);
    };
    live.t = setTimeout(tick, 15e3);
  }

  // ---------- Tab: Chiffres ----------
  // Dec 26, Lukas: "I don't understand anything on this page". On arrival: 4 cards, one curve, one thing to do. Everything else is folded.
  const MIN = 20; // below this many players a percentage means nothing yet
  async function stats(C) {
    const [b, K, cr] = await Promise.all([C.cache.stats || C.api('/api/admin', { action: 'overview', days: 30 }), C.cache.kpi || C.api('/api/admin', { action: 'kpi', days: 60 }), C.cache.cr || C.api('/api/admin', { action: 'creators' }).catch(() => ({ list: [] }))]);
    C.cache.stats = b; C.cache.kpi = K; C.cache.cr = cr; if (!C.alive()) return;
    C.sum.textContent = 'L\'essentiel en 4 chiffres. Le reste est rangé en dessous, à ouvrir si tu veux.';
    const N = C.cache.per || 7, per = N === 7 ? '7 derniers jours' : '30 derniers jours', d = b.days.slice(0, N), kd = K.days.slice(0, N), k = sumOf(kd.map(x => x.k)), kp = sumOf(K.days.slice(N, 2 * N).map(x => x.k)), v = f => k[f] || 0;
    const fun = sumOf(d.map(x => x.funnel)), plat = sumOf(d.map(x => x.opens)), lang = sumOf(d.map(x => x.lang)), views = sumOf(d.map(x => x.views)), cc = sumOf(kd.map(x => x.cc));
    const co = (a, z) => K.cohorts.filter(c => c.age >= a && c.age < z), add = (l, f) => l.reduce((s, c) => s + (c[f] || 0), 0), nw = add(co(0, N), 'n'), nwp = add(co(N, 2 * N), 'n');
    const delta = (a, p) => p >= 5 ? `<span class="${a >= p ? 'k-up' : 'k-down'}">${a >= p ? '▲' : '▼'} ${Math.abs(pct(a - p, p))} %</span> par rapport à avant` : '';

    // 1. The number that matters most: who plays again the next weekend
    const w0 = K.weeks.find(w => w.done && w.n), cur = K.weeks.find(w => w.open && !w.done && w.n), rate = w0 ? w0.back / w0.n : 0, few = !w0 || w0.n < MIN;
    const [hc, word] = few ? ['#8fa5bc', ''] : rate >= .3 ? [GREEN, '✓ C\'est bien'] : rate >= .15 ? [GOLD, 'À améliorer'] : [RED, 'Trop peu'];
    const wk = K.weeks.filter(w => w.done && w.n).slice(0, 8).reverse();
    const hero = `<div class="k-card"><h2>Est-ce qu'ils rejouent le week-end suivant ?</h2>${w0 ? `<p class="small muted">Du ${dshort(w0.fri)} au ${dshort(plus(w0.fri, 6))}, ${C.fmt(w0.n)} ${w0.n > 1 ? 'personnes ont' : 'personne a'} joué. ${C.fmt(w0.back)} ${w0.back > 1 ? 'ont' : 'a'} rejoué le week-end d'après. Objectif : 3 sur 10.</p>` : '<p class="small muted">Premier résultat dès qu\'un week-end suivant est passé.</p>'}
      ${wk.length > 1 ? weeksPlot(C, wk) : ''}${cur ? `<p class="small muted" style="margin:6px 0 0">Week-end en cours : déjà ${C.fmt(cur.back)} sur ${C.fmt(cur.n)} ont rejoué.</p>` : ''}</div>`;

    // 2. How many players
    const T = (n, l, s) => `<div class="k-tile"><b>${n}</b><span>${l}</span><small>${s}</small></div>`;
    const tiles = `<div class="k-tiles">${T(C.fmt(K.wau[0]), 'Joueurs sur 7 jours', delta(K.wau[0], K.wau[1]) || 'chacun compté une fois')}${T(C.fmt(K.mau[0]), 'Joueurs sur 30 jours', delta(K.mau[0], K.mau[1]) || 'chacun compté une fois')}${T(C.fmt(nw), 'Nouveaux inscrits', delta(nw, nwp) || per)}${T(C.fmt(b.days[0].visitors), 'Visiteurs aujourd\'hui', 'même sans compte')}</div>`;
    const dd = K.days.slice(0, 30).reverse(), lb = dd.map(x => dshort(x.day)), byDay = Object.fromEntries(K.cohorts.map(c => [c.day, c.n]));
    const news = `<div class="k-card"><h2>Nouveaux inscrits par jour</h2><p class="small muted">Un pic après une vidéo ou un créateur = ça marche.</p>${plot(C, lb, [{ name: 'Inscrits', color: BLUE, v: dd.map(x => byDay[x.day] || 0) }], { col: 1, label: 'Nouveaux inscrits par jour' })}</div>`;

    // Time on screen (stats.js). The curve starts on the first day it was measured
    const PT = { 't:live': '⚔️ Duel en direct', 't:shop': '🛍️ Boutique', 't:locker': '👕 Vestiaire', 't:keep': '⚽ Jongles', 't:other': '📋 Le reste (matchs, classement, profil…)' };
    const secs = x => Object.keys(PT).reduce((s, f) => s + (x[f] || 0), 0), dur = s => { s = Math.round(s); const m = Math.floor(s / 60), h = Math.floor(m / 60), z = n => String(n).padStart(2, '0'); return h ? `${h} h ${z(m % 60)}` : m ? `${m} min${s % 60 ? ' ' + z(s % 60) : ''}` : s + ' s'; };
    const use = l => { const x = sumOf(l.map(d => d.k)), p = l.reduce((s, d) => s + (d.ppl || 0), 0); return { s: secs(x), vis: x['t:vis'] || 0, p, x }; }, u = use(kd), up = use(K.days.slice(N, 2 * N));
    const cmp = (a, b, p) => p >= MIN ? delta(a, b) : '', td = kd.slice().reverse(), t0 = td.findIndex(d => d.ppl > 0), tc = t0 < 0 ? [] : td.slice(t0);
    const time = `<div><p class="small muted" style="margin-top:0">Compté seulement quand l'app est à l'écran, avec ou sans compte, ${per}.</p>${!u.p ? '<p class="muted">Pas encore de temps mesuré. Les premiers chiffres arrivent avec les prochaines visites.</p>' : `
      <div class="k-tiles k-time">${T(dur(u.s / u.p), 'Par joueur et par jour', cmp(u.s / u.p, up.s / Math.max(1, up.p), up.p) || 'en moyenne')}${T(u.vis ? dur(u.s / u.vis) : '–', 'Durée d\'une visite', 'en moyenne')}${T(dec(u.vis / u.p), 'Ouvertures par jour', 'par joueur ; revenir après 5 min compte')}</div>
      ${u.p < MIN ? `<p class="small muted">⏳ Encore peu de monde : ces moyennes vont beaucoup bouger.</p>` : ''}
      <div class="k-two"><div><b class="small">Minutes par joueur, jour par jour</b>${tc.length > 1 ? plot(C, tc.map(d => dshort(d.day)), [{ name: 'Minutes par joueur', color: BLUE, v: tc.map(d => d.ppl ? Math.round(secs(d.k) / d.ppl / 6) / 10 : 0) }], { label: 'Minutes par joueur et par jour' }) : '<p class="small muted">La courbe commence dès le deuxième jour.</p>'}</div>
      <div><b class="small">Où ils passent leur temps</b>${bars(C, Object.entries(PT).map(([f, l]) => [l, u.x[f] || 0]).sort((a, z) => z[1] - a[1]).map(([l, n]) => [l, n, `${dur(n / u.p)} <span class="muted small">${pct(n, u.s)} %</span>`]))}<p class="small muted" style="margin:8px 0 0">Temps moyen par joueur et par jour dans chaque partie.</p></div></div>`}</div>`;

    // 3. Coming back after 1, 7, 30 days: only sign-ups old enough to have had the time
    const back = (m, wait, l) => { const c = co(wait, 90), n = add(c, 'n'), r = add(c, 'r' + m); return [l, n >= MIN ? pct(r, n) : 0, n >= MIN ? `${pct(r, n)} sur 100` : '<span class="muted small">pas assez d\'inscrits</span>']; };
    const ret = `<div class="k-card"><h2>Est-ce qu'ils reviennent ?</h2><p class="small muted">Sur 100 nouveaux inscrits, combien ont rouvert l'app plus tard.</p>${bars(C, [back(1, 2, 'Au moins 1 jour après'), back(7, 14, 'Au moins 7 jours après'), back(30, 37, 'Au moins 30 jours après')], BLUE, 100)}<p class="small muted" style="margin:8px 0 0">C'est normal que ça baisse. Si « 1 jour » est bas, c'est le premier duel qu'il faut améliorer. Si « 30 jours » est bas, il manque une raison de rester.</p></div>`;

    // 4. Where new players stop
    const path = n => { // the way of a new player over n days, and the step where most people leave
      const f = sumOf(b.days.slice(0, n).map(x => x.funnel)), c = co(0, n), F = [['A ouvert l\'app pour la première fois', f.intro || 0], ['A choisi son personnage', f.intro_done || 0], ['A commencé le duel guidé', f.tut_start || 0], ['A fini le duel guidé', f.tut_done || 0], ['A créé un compte', add(c, 'n')], ['A joué son premier vrai duel', add(c, 'p')]];
      let worst = null; F.forEach(([l, n], i) => { if (i && F[i - 1][1] >= MIN && n < F[i - 1][1]) { const loss = 1 - n / F[i - 1][1]; if (!worst || loss > worst.loss) worst = { loss, i, b: l }; } });
      return { F, worst, ok: F[0][1] >= MIN };
    };
    const { F, worst } = path(N), low = s => s.charAt(0).toLowerCase() + s.slice(1);
    const stop = `<div class="k-card"><h2>Où est-ce qu'ils s'arrêtent ?</h2><p class="small muted">Le chemin d'un nouveau joueur, ${per}.</p>${bars(C, F, BLUE, Math.max(1, F[0][1], ...F.map(x => x[1])))}${worst ? `<div class="k-say">Le plus gros arrêt : sur 100 personnes, <b>${Math.round(worst.loss * 100)} partent</b> avant « ${low(worst.b)} ». C'est l'étape à améliorer en premier.</div>` : ''}</div>`;

    // 5. Duels and invites
    const dn = kd.slice().reverse(), started = v('start'), over = v('end') + v('gave');
    const duel = `<div class="k-card"><h2>Duels</h2><p class="small muted">Duels joués par jour, ${per}.</p>${plot(C, dn.map(x => dshort(x.day)), [{ name: 'En ligne', color: BLUE, v: dn.map(x => x.k.start || 0) }, { name: 'Contre l\'ordinateur', color: ORANGE, v: dn.map(x => x.k.cpu || 0) }], { col: 1, label: 'Duels par jour' })}
      <table style="margin-top:8px"><tr><td>Duels en ligne commencés</td><td class="n"><b>${C.fmt(started)}</b></td></tr><tr><td>Joués jusqu'au bout</td><td class="n"><b>${C.fmt(v('end'))}</b></td></tr><tr><td>Abandonnés</td><td class="n"><b>${C.fmt(v('gave'))}</b>${over ? ` <span class="muted small">${pct(v('gave'), over)} %</span>` : ''}</td></tr><tr><td>Adversaire trouvé par l'app</td><td class="n"><b>${C.fmt(v('mm'))}</b></td></tr><tr><td>Contre l'ordinateur, finis</td><td class="n"><b>${C.fmt(v('cpu'))}</b></td></tr></table></div>`;
    const inv = `<div class="k-card"><h2>Invitations à un duel</h2><p class="small muted">Plus les joueurs invitent leurs potes, moins tu dépenses en pub.</p>${bars(C, [['Envoyées', v('inv')], ['Acceptées', v('join')]], BLUE)}${v('inv') >= MIN ? `<div class="k-say">${pct(v('join'), v('inv'))} invitations sur 100 sont acceptées.</div>` : ''}</div>`;

    // 6. Where players come from
    const LG = { fr: '🇫🇷 Français', en: '🇬🇧 Anglais', es: '🇪🇸 Espagnol', de: '🇩🇪 Allemand', it: '🇮🇹 Italien', other: '🌐 Autre' }, PL = { ios: 'App iPhone', android: 'App Android', pwa: 'Site ajouté à l\'écran d\'accueil', web: 'Site dans le navigateur' };
    const rows = (o, f) => { const t = total(o); return Object.entries(o).filter(x => x[1] > 0).sort((a, z) => z[1] - a[1]).slice(0, 8).map(([x, n]) => [f(x), n, `${C.fmt(n)} <span class="muted small">${pct(n, t)} %</span>`]); };
    const from = `<p class="small muted" style="margin-top:0">Ouvertures de l'app, ${per}.</p><div class="k-two"><div class="k-card"><h2>Pays</h2>${bars(C, rows(cc, x => `${flag(x)} ${C.esc(cname(x))}`))}</div><div class="k-card"><h2>Langue</h2>${bars(C, rows(lang, x => LG[x] || x))}</div>
      <div class="k-card"><h2>Téléphone ou site</h2>${bars(C, rows(plat, x => PL[x] || x))}</div><div class="k-card"><h2>Codes créateurs</h2><p class="small muted">Joueurs qui ont entré le code, depuis le début.</p>${cr.list.length ? bars(C, cr.list.slice(0, 8).map(c => [`${C.esc(c.name)} <span class="muted small">${C.esc(c.code)} · ${C.fmt(c.fresh)} nouveaux</span>`, c.all])) : '<p class="muted small">Aucun créateur pour l\'instant. Tu peux en ajouter dans l\'onglet Créateurs.</p>'}</div></div>`;

    // 7. Coins and gems
    const EUR = { 'fld.gems.100': .99, 'fld.gems.550': 4.99, 'fld.gems.1200': 9.99, 'fld.gems.2500': 19.99, 'fld.gems.6500': 49.99 }, buys = Object.entries(k).filter(([f]) => f.startsWith('buy:')), nb = buys.reduce((s, x) => s + x[1], 0), eur = buys.reduce((s, [f, n]) => s + n * (EUR[f.slice(4)] || 0), 0);
    const money = `<div class="k-two"><div class="k-card"><h2>🪙 Pièces</h2><p class="small muted">Gagnées en jouant, dépensées dans les packs.</p>${bars(C, [['Gagnées', v('cin')], ['Dépensées', v('cout')]])}<p class="small muted" style="margin:8px 0 0">Si presque rien n'est dépensé, les packs ne donnent pas assez envie.</p></div>
      <div class="k-card"><h2>💎 Gemmes</h2><p class="small muted">Offertes par le jeu, achetées, et dépensées.</p>${bars(C, [['Offertes', v('gin')], ['Achetées', v('gbuy')], ['Dépensées', v('gout')]])}<p class="small muted" style="margin:8px 0 0">${nb ? `<b>${C.fmt(nb)} achat(s)</b>, environ ${eur.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} avant la part d'Apple et Google.` : 'Les achats ne sont pas encore ouverts.'}</p></div></div>`;

    // 8. Day by day, steps, screens
    const top = Math.max(1, fun.open || 0), old = C.STEPS.map(([x, l]) => `<tr><td>${l}</td><td class="n">${C.fmt(fun[x])}</td><td class="n muted">${pct(fun[x] || 0, top)} %</td></tr>`).join('');
    const more = `<div class="k-card"><h2>Jour par jour</h2><div class="tw k-days"><table><tr><th>Jour</th><th class="n">Visiteurs</th><th class="n">Joueurs</th><th class="n">Inscrits</th><th class="n">Ouvertures</th><th class="n">Temps / joueur</th><th class="n">Duels en ligne</th><th class="n">Ordinateur</th><th class="n">Invitations</th><th class="n">Bugs</th></tr>${b.days.map((x, i) => { const q = K.days[i] || { k: {} }; return `<tr><td>${dshort(x.day)}</td><td class="n">${C.fmt(x.visitors)}</td><td class="n">${C.fmt(q.active)}</td><td class="n">${C.fmt(byDay[x.day])}</td><td class="n">${C.fmt(total(x.opens))}</td><td class="n">${q.ppl ? dur(secs(q.k) / q.ppl) : '–'}</td><td class="n">${C.fmt(q.k.start)}</td><td class="n">${C.fmt(q.k.cpu)}</td><td class="n">${C.fmt(q.k.inv)}</td><td class="n ${total(x.errors) ? 'bad' : ''}">${C.fmt(total(x.errors))}</td></tr>`; }).join('')}</table></div>
      <h2>Étapes, tous les joueurs</h2><p class="small muted">Sur toutes les ouvertures de l'app, ${per}.</p><div class="tw"><table>${old}</table></div>
      <h2>Écrans les plus vus</h2><p class="small muted">Une fois par écran et par ouverture, ${per}.</p>${bars(C, Object.entries(views).sort((a, z) => z[1] - a[1]).map(([x, n]) => [C.esc(C.VIEW[x] || x), n]))}</div>`;

    // On arrival: 4 cards. "This week" = the last 7 days, whatever is chosen below
    const [t0d, y0d] = [K.days[0].active, (K.days[1] || { active: 0 }).active], n7 = add(co(0, 7), 'n'), p7 = add(co(7, 14), 'n'), k7 = sumOf(K.days.slice(0, 7).map(x => x.k)), on7 = k7.start || 0, cpu7 = k7.cpu || 0;
    const one = (t, n, p, o = {}) => `<div class="k-one"${o.c ? ` style="--c:${o.c}"` : ''}><h2>${t}</h2><b${o.txt ? ' class="txt"' : ''}>${n}</b><p>${p}</p>${o.w ? `<em>${o.w}</em>` : ''}</div>`;
    const cards = `<div class="k-four">${one('Joueurs aujourd\'hui', C.fmt(t0d), t0d > y0d ? `${C.fmt(t0d - y0d)} de plus qu'hier` : t0d && t0d === y0d ? 'autant qu\'hier' : `hier, journée entière\u00a0: ${C.fmt(y0d)}`) // today isn't over: never "fewer than yesterday"
    }${one('Nouveaux cette semaine', C.fmt(n7), `${n7 > 1 ? 'nouveaux comptes' : 'nouveau compte'}, ${C.fmt(p7)} la semaine d'avant`)
    }${few ? one('Ils reviennent ?', 'Trop tôt', w0 ? `pas assez de monde pour savoir : ${C.fmt(w0.n)} ${w0.n > 1 ? 'joueurs' : 'joueur'}, il en faut ${MIN}` : 'pas assez de monde pour savoir', { c: hc, txt: 1 }) : one('Ils reviennent ?', `${dec(rate * 10)} sur 10`, 'rejouent le week-end d\'après', { c: hc, w: word })
    }${one('Duels cette semaine', C.fmt(on7 + cpu7), `${C.fmt(on7)} en ligne, ${C.fmt(cpu7)} contre l'ordi`)}</div>`;
    // The curve starts on the first day with a player
    const a0 = dd.findIndex(x => x.active), da = a0 < 0 ? [] : dd.slice(a0);
    const curve = `<div class="k-card"><h2>Joueurs par jour</h2><p class="small muted">Ceux qui ont un compte et ont ouvert l'app. Aujourd'hui n'est pas fini.</p>${da.length > 1 ? plot(C, da.map(x => dshort(x.day)), [{ name: 'Joueurs', color: BLUE, v: da.map(x => x.active) }], { wide: 1, label: 'Joueurs par jour' }) : '<p class="muted">La courbe commence dès le deuxième jour.</p>'}</div>`;
    // One thing to do: the biggest leak of the last 7 days (30 if too few people), then coming back, then bringing people in
    const FIX = [, ['Beaucoup partent dès le premier écran.', 'C\'est le choix du personnage à rendre plus rapide.'], ['Beaucoup s\'arrêtent avant le duel guidé.', 'C\'est le passage entre le personnage et le duel guidé à améliorer.'], ['Beaucoup quittent le duel guidé avant la fin.', 'C\'est lui à raccourcir ou à rendre plus drôle.'], ['Beaucoup s\'arrêtent avant de créer un compte.', 'C\'est ça à améliorer : leur donner une bonne raison de s\'inscrire.'], ['Beaucoup créent un compte mais ne jouent pas de vrai duel.', 'C\'est ça à améliorer : les amener plus vite sur un match.']];
    const pa = [path(7), path(30)].find(x => x.ok), bad = pa && pa.worst && pa.worst.loss >= .4 ? pa.worst : null;
    const [say, how] = bad ? [FIX[bad.i][0], `${Math.round(bad.loss * 10) === 10 ? 'Presque tous' : `Environ ${Math.round(bad.loss * 10)} sur 10`} partent à cette étape. ${FIX[bad.i][1]}`]
      : !few && rate < .3 ? ['Ils essaient, mais ne reviennent pas assez.', 'Demande à 5 joueurs pourquoi, avant de faire de la pub.']
      : !few ? ['Ça marche : ils reviennent.', 'C\'est le bon moment pour faire venir plus de monde.']
      : pa ? ['Les nouveaux vont presque tous au bout.', 'Attends de voir s\'ils reviennent le week-end d\'après.']
      : ['Fais venir du monde.', 'Il n\'y a pas encore assez de joueurs pour savoir quoi améliorer dans l\'app.'];
    const todo = `<div class="k-do"><span class="small muted">Quoi faire maintenant</span><b>${say}</b><p>${how}</p></div>`;

    const open = C.cache.open || (C.cache.open = {});
    const sec = (id, ic, t, s, h) => `<details class="k-sec" data-s="${id}"${open[id] ? ' open' : ''}><summary>${ic}<span><b>${t}</b><small>${s}</small></span></summary><div>${h}</div></details>`;
    C.out.innerHTML = cards + todo + curve + `<div class="row" style="flex-wrap:wrap;gap:4px 14px;margin-top:22px"><h2 style="margin:0">Pour aller plus loin</h2><div class="seg" style="margin:0"><button data-n="7" aria-pressed="${N === 7}">7 jours</button><button data-n="30" aria-pressed="${N === 30}">30 jours</button></div></div>`
      + sec('path', '🧭', 'Le parcours', 'Où les nouveaux s\'arrêtent, s\'ils reviennent, les invitations', `<div class="k-two k-cols"><div>${stop}${inv}</div><div>${hero}${ret}</div></div>`)
      + sec('from', '🌍', 'D\'où ils viennent', 'Pays, langue, téléphone, créateurs', from)
      + sec('money', '🪙', 'Pièces et gemmes', 'Gagnées, achetées, dépensées', money)
      + sec('time', '⏱️', 'Temps sur l\'app', 'Combien de temps ils restent, et où', time)
      + sec('more', '📋', 'Tous les détails', 'Duels, inscrits, jour par jour, écrans', tiles + `<div class="k-two k-cols"><div>${duel}</div><div>${news}</div></div>` + more);
    C.out.querySelectorAll('[data-s]').forEach(x => { x.ontoggle = () => { open[x.dataset.s] = x.open; }; });
    C.out.onclick = e => { const x = e.target.closest('[data-n]'); if (!x) return; const y = scrollY; C.cache.per = Number(x.dataset.n); stats(C).then(() => scrollTo(0, y)); };
  }
  // Share of players that came back, one column per week, with the "3 in 10" line
  function weeksPlot(C, wk) {
    const W = innerWidth < 640 ? 340 : 460, H = 190, L = 34, R = 10, T = 14, B = 24, top = Math.max(.6, ...wk.map(w => w.back / w.n)), y = x => T + (H - T - B) * (1 - x / top), st = (W - L - R) / wk.length, w = Math.min(24, st * .6);
    return `<div class="k-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Part des joueurs qui rejouent, par semaine"><line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#294056"/>` +
      wk.map((x, i) => { const r = x.back / x.n, a = L + st * (i + .5) - w / 2, h = Math.max(1, y(0) - y(r)), q = Math.min(4, h); return `<path fill="${BLUE}" d="M${a} ${y(0)}v${-(h - q)}q0 ${-q} ${q} ${-q}h${w - 2 * q}q${q} 0 ${q} ${q}v${h - q}z"/>${wk.length < (W < 460 ? 5 : 7) || (wk.length - 1 - i) % 2 === 0 ? `<text x="${a + w / 2}" y="${H - 6}" text-anchor="middle">${dshort(x.fri)}</text>` : ''}<rect x="${L + st * i}" y="0" width="${st}" height="${H}" fill="transparent" data-tip="${C.esc(`Semaine du ${dshort(x.fri)}\n${C.fmt(x.back)} sur ${C.fmt(x.n)} ont rejoué`)}"/>`; }).join('') +
      `<line x1="${L}" x2="${W - R}" y1="${y(.3)}" y2="${y(.3)}" stroke="#a9bbcf" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L - 4}" y="${y(.3) + 4}" text-anchor="end">3</text>` +
      wk.map((x, i) => { const r = x.back / x.n, a = L + st * (i + .5) - w / 2; return `<text x="${a + w / 2}" y="${y(r) - 5}" text-anchor="middle" style="fill:var(--text);font-weight:700;paint-order:stroke;stroke:var(--panel);stroke-width:4px">${dec(r * 10)}</text>`; }).join('') + '</svg></div>';
  }
  window.FLDKPI = { live, stats };
})();
