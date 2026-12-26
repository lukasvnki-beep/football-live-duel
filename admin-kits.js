// Admin page, tab "Maillots" (Dec 26, Lukas): the matches of a day with the two shirts the players see, and a tap to change a colour
// for that match when it is not the one worn on TV. Rules and clubs: kits.js. Server: setKits in api/_control.js.
(function () {
  'use strict';
  const css = document.createElement('style');
  css.textContent = `.km{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:center;width:100%;min-height:60px;text-align:left;font-weight:400;color:var(--text)}.km>span:last-child{text-align:right}.km .c{text-align:center}.km b{display:block;overflow-wrap:anywhere}
.ks2{display:flex;gap:6px;justify-content:center}.ks2 svg{width:38px;height:34px;display:block}
.sw2{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 4px}.sw2 button{padding:4px;min-width:52px;min-height:50px;background:var(--bg);border:2px solid var(--line);display:grid;place-items:center;color:var(--text);font-weight:600;font-size:.8rem}.sw2 button[aria-pressed=true]{border-color:var(--accent)}.sw2 svg{width:38px;height:34px;display:block}
.sw2 input{width:52px;height:50px;padding:4px;background:var(--bg)}.kn{display:flex;gap:10px;align-items:center;margin-top:12px}`;
  document.head.appendChild(css);
  const LG = { 39: 'Premier League', 140: 'La Liga', 135: 'Serie A', 78: 'Bundesliga', 61: 'Ligue 1', 2: 'Ligue des champions', 3: 'Ligue Europa', 848: 'Conference League', 531: 'Supercoupe d\'Europe', 45: 'FA Cup', 48: 'League Cup', 528: 'Community Shield', 143: 'Coupe du Roi', 556: 'Supercoupe d\'Espagne', 137: 'Coupe d\'Italie', 547: 'Supercoupe d\'Italie', 81: 'Coupe d\'Allemagne', 529: 'Supercoupe d\'Allemagne', 66: 'Coupe de France', 526: 'Trophée des champions' };
  const PLAIN = [['Blanc', '#ffffff'], ['Noir', '#111111'], ['Gris', '#8b95a1'], ['Rouge', '#d8202a'], ['Bordeaux', '#7a1f33'], ['Rose', '#f29ac0'], ['Orange', '#f37021'], ['Jaune', '#fbdc1c'], ['Vert', '#00843d'], ['Bleu ciel', '#7cc3ea'], ['Bleu', '#1f5fbf'], ['Bleu marine', '#14213d'], ['Violet', '#6b3fa0'], ['Beige', '#f1ead7']];
  const K = () => window.FLDKits;
  const svg = ([c, n]) => `<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M21 3 9 9 2 22l10 5 3-5v32h34V22l3 5 10-5-7-13-12-6c-2 5-6 8-11 8s-9-3-11-8z" fill="${c}" stroke="rgba(226,236,250,.6)" stroke-width="1.6" stroke-linejoin="round"/><text x="32" y="41" text-anchor="middle" font-size="18" font-weight="800" fill="${n}">9</text></svg>`;
  const day = d => new Date(Date.now() + d * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
  const hm = t => new Date(t).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  const DEMO = () => /^#demo\b/.test(location.hash);
  async function football(q) {
    if (DEMO()) return window.FLDDEMO({ action: 'football', ...q });
    const b = await (await fetch('/api/football?' + new URLSearchParams(q))).json(), e = b.errors && Object.values(b.errors)[0];
    if (e) throw new Error('Les matchs ne répondent pas. Réessaie dans une minute.');
    return b.response || [];
  }
  let at = 0, turn = 0;
  async function kits(c) {
    const { esc } = c, me = ++turn, on = () => c.alive() && me === turn;
    c.sum.textContent = 'Les maillots que voient les joueurs. Si une couleur n\'est pas la bonne, touche le match.';
    const seg = `<div class="seg">${[['-1', 'Hier'], ['0', 'Aujourd\'hui'], ['1', 'Demain']].map(([d, t]) => `<button data-d="${d}" aria-pressed="${Number(d) === at}">${t}</button>`).join('')}</div>`;
    const days = () => c.out.querySelectorAll('[data-d]').forEach(x => { x.onclick = () => { at = Number(x.dataset.d); kits(c).catch(e => { c.sum.textContent = e.message; }); }; });
    c.out.innerHTML = seg + '<p class="muted">Chargement…</p>'; days();
    let list, set;
    try { [list, set] = await Promise.all([football({ path: 'fixtures', date: day(at), timezone: 'Europe/Paris' }), c.api('/api/admin', { action: 'kits' })]); }
    catch (e) { if (on()) c.out.querySelector('p').textContent = e.message; return; }
    if (!on()) return;
    const order = Object.keys(LG), rank = x => ['39', '140', '135', '78', '61', '2', '3', '848'].indexOf(String(x.league.id));
    const ms = list.filter(x => order.includes(String(x.league.id))).sort((a, b) => (rank(a) < 0 ? 99 : rank(a)) - (rank(b) < 0 ? 99 : rank(b)) || a.league.id - b.league.id || Date.parse(a.fixture.date) - Date.parse(b.fixture.date));
    const known = {}; // match id -> colours sent with its lineups, once opened
    const look = (x, k) => { const l = known[x.fixture.id] || []; return K().match({ name: x.teams.home.name, kit: l[0] }, { name: x.teams.away.name, kit: l[1] }, k === undefined ? (set.kits[x.fixture.id] || {}).k : k); };
    function draw() {
      let last = 0;
      c.out.innerHTML = seg + ms.map(x => { const k = look(x), h = x.league.id !== last ? `<h2>${LG[last = x.league.id]}</h2>` : '';
        return h + `<button class="card km" data-m="${x.fixture.id}"><span><b>${esc(x.teams.home.name)}</b></span><span class="c"><span class="ks2">${svg(k[0])}${svg(k[1])}</span><span class="small muted">${hm(x.fixture.date)}${set.kits[x.fixture.id] ? ' · <span class="free">choisi</span>' : ''}</span></span><span><b>${esc(x.teams.away.name)}</b></span></button>`; }).join('')
        + (ms.length ? '' : '<p class="muted">Aucun match de l\'app ce jour-là.</p>');
      days(); c.out.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => open(ms.find(x => String(x.fixture.id) === b.dataset.m)); });
    }
    function open(x) {
      const id = x.fixture.id, now = (set.kits[id] || {}).k || [null, null]; let k = [...now], sm = null; const mine = ++turn, here = () => c.alive() && mine === turn;
      const names = [x.teams.home.name, x.teams.away.name];
      // The club's own shirts first, then plain colours
      const own = i => { const q = K().club(names[i]); return q ? [['Domicile', q.home], ['Extérieur', q.away], ['Troisième', q.third]].filter(o => o[1]) : []; };
      const same = (a, b) => a && b && a[0] === b[0] && (a[1] || '') === (b[1] || ''), btn = (i, t, col, note) => `<button data-s="${i}" data-c="${col.join(' ')}" aria-pressed="${same(k[i], col)}" aria-label="${esc(t)}">${svg(K().ink(col))}${note ? `<span>${esc(t)}</span>` : ''}</button>`;
      function sheet(msg, bad) {
        const v = look(x, k), auto = look(x, null), changed = JSON.stringify(k) !== JSON.stringify(now);
        c.out.innerHTML = `<button class="ghost" id="kb">‹ Tous les matchs</button><div class="card"><div class="km"><span><b>${esc(names[0])}</b></span><span class="c"><span class="ks2">${svg(v[0])}${svg(v[1])}</span></span><span><b>${esc(names[1])}</b></span></div>
          ${K().alike(v[0][0], v[1][0]) ? '<p class="small bad" style="margin:8px 0 0">Les deux couleurs se ressemblent beaucoup.</p>' : ''}
          ${sm === 0 ? '' : !sm ? '<div class="kn"><button class="ghost" id="kq">Demander à Sportmonks</button></div>' : `<div class="kn"><span class="ks2">${svg(K().ink(sm[0]))}${svg(K().ink(sm[1]))}</span><button class="ghost" id="ku">Prendre les couleurs de Sportmonks</button></div>`}
          <div class="row" style="margin-top:12px"><button id="kg" ${changed ? '' : 'disabled style="opacity:.4"'}>Enregistrer</button><span class="small ${bad ? 'bad' : 'free'}" role="status">${esc(msg || '')}</span></div></div>`
          + names.map((n, i) => `<div class="card"><b>${esc(n)}</b><div class="sw2"><button data-s="${i}" data-c="" aria-pressed="${!k[i]}">${svg(auto[i])}<span>Auto</span></button>${own(i).map(o => btn(i, o[0], o[1], true)).join('')}</div>
            <div class="sw2">${PLAIN.map(o => btn(i, o[0], [o[1]])).join('')}<input type="color" data-s="${i}" value="${v[i][0]}" aria-label="Autre couleur"></div></div>`).join('')
          + '<p class="small muted">Les joueurs voient le changement en 5 minutes au plus, ou tout de suite en rouvrant l\'app. Cela ne change que ce match.</p>';
        const $ = q => c.out.querySelector(q);
        $('#kb').onclick = () => { turn++; kits(c).catch(e => { c.sum.textContent = e.message; }); };
        if ($('#ku')) $('#ku').onclick = () => { k = [...sm]; sheet(); };
        // On a tap only: Sportmonks' free plan gives few questions an hour, and the recorder of the Sources tab needs them
        if ($('#kq')) $('#kq').onclick = async () => { $('#kq').disabled = true; let b = {}; try { b = await c.api('/api/admin', { action: 'kitsm', id: String(id) }); } catch (e) { /* same as no answer */ } if (!here()) return; sm = b.k || 0; sheet(b.k ? '' : 'Sportmonks n\'a pas de couleurs pour ce match.', true); };
        c.out.querySelectorAll('button[data-s]').forEach(b => { b.onclick = () => { k[b.dataset.s] = b.dataset.c ? b.dataset.c.split(' ') : null; sheet(); }; });
        c.out.querySelectorAll('input[data-s]').forEach(b => { b.onchange = () => { k[b.dataset.s] = [b.value]; sheet(); }; });
        $('#kg').onclick = async () => {
          $('#kg').disabled = true;
          try { set = await c.api('/api/admin', { action: 'kit', id: String(id), ko: Date.parse(x.fixture.date), k }); const s = (set.kits[id] || {}).k || [null, null]; now[0] = s[0]; now[1] = s[1]; k = [...now]; if (here()) sheet('✓ Enregistré'); }
          catch (e) { if (here()) sheet(e.status ? e.message : 'Pas de réponse. Réessaie.', true); }
        };
      }
      scrollTo(0, 0); sheet();
      if (!known[id]) football({ path: 'fixtures/lineups', fixture: id }).then(l => { if (l.length < 2) return; known[id] = ['home', 'away'].map(s => { const t = l.find(y => y.team && y.team.id === x.teams[s].id); return t ? K().fromLineup(t.team.colors) : null; }); if (here()) sheet(); }).catch(() => {});
    }
    draw();
  }
  window.FLDKITS = kits;
})();
