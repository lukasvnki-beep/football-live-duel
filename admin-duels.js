// Admin page, tab "Duels en direct" (Dec 26): the online duels going on, by match, with points and who leads, and a message from
// Lukas in the chat of one duel or of every duel of a match. Server: api/_duels.js. Refreshed every 30 s while the tab is open.
(function () {
  'use strict';
  const css = document.createElement('style');
  css.textContent = `.dl{border-top:1px solid var(--line);padding:10px 0 4px;margin-top:10px}
.dv{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:start}.dv>div:last-child{text-align:right}
.dv b{display:flex;align-items:baseline;gap:6px;min-width:0}.dv b span{min-width:0;overflow-wrap:anywhere}.dv>div:last-child b{justify-content:flex-end}.dv .pl{display:block;font-size:.84rem;color:var(--muted);line-height:1.4}
.dv .sc{font-size:1.25rem;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:center;line-height:1.2}.dv .sc span{color:var(--muted)}.dv .sc span.up{color:var(--accent)}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent);flex:none}
.dl .row{margin-top:6px}.dl button,.mh button{padding:9px 14px;min-height:44px;flex:none}
.k3{grid-template-columns:repeat(3,1fr)}.k3 .kpi{font-size:.88rem;line-height:1.3}`;
  document.head.appendChild(css);
  const ST = { HT: 'Mi-temps', P: 'Tirs au but', BT: 'Pause', SUSP: 'Suspendu', INT: 'Interrompu' };
  let timer = 0;

  async function duels(c) {
    c.out.innerHTML = '<div id="dw"></div><div id="dls"></div>';
    const load = async () => {
      clearTimeout(timer);
      if (!document.hidden) { const b = await c.api('/api/admin', { action: 'duels' }); if (!c.alive() || !document.getElementById('dls')) return; draw(c, b); }
      timer = setTimeout(() => { if (c.alive()) load().catch(e => { if (c.alive()) { c.sum.textContent = 'Pas de réponse (' + e.message + '). Nouvel essai dans 30 s.'; timer = setTimeout(() => { if (c.alive()) load().catch(() => {}); }, 30e3); } }); }, 30e3);
    };
    await load();
  }
  function draw(c, b) {
    const { esc, fmt } = c, box = document.getElementById('dls'), s = (n, one, many) => `${fmt(n)} ${n > 1 ? many : one}`;
    const hm = t => new Date(t).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
    c.sum.textContent = `Duels en ligne seulement (pas ceux contre l'ordi). Mis à jour à ${hm(b.now)}, puis toutes les 30 secondes.`;
    const side = p => p ? `<div><b>${p.on ? '<i class="dot" title="Sur l\'app en ce moment"></i>' : ''}<span>${esc(p.name)}</span></b>${p.players.map(x => `<span class="pl">${esc(x)}</span>`).join('')}</div>` : '<div class="muted">personne</div>';
    const lead = d => { const g = d.tot[0] - d.tot[1]; return g ? `${esc(d.sides[g > 0 ? 0 : 1].name)} mène de ${fmt(Math.abs(g))}` : 'Égalité'; };
    const WORD = { ready: 'Prêts, le match n\'a pas commencé', draft: 'En train de choisir les joueurs', wait: 'Attend que son ami accepte' };
    const duel = d => { const [x, y] = d.sides, t = d.tot;
      const mid = t ? `<div class="sc"><span class="${t[0] > t[1] ? 'up' : ''}">${fmt(t[0])}</span> – <span class="${t[1] > t[0] ? 'up' : ''}">${fmt(t[1])}</span></div>` : '<div class="muted">contre</div>';
      return `<div class="dl"><div class="dv">${side(x)}${mid}${side(y)}</div><div class="row"><span class="small muted">${t ? lead(d) : WORD[d.st] || 'En attente des premières stats'}${d.mm ? ' · adversaire trouvé au hasard' : ''}</span>${d.st === 'wait' ? '' : `<button class="ghost" data-one="${esc(d.code)}">Écrire</button>`}</div></div>`; };
    const clock = m => m.min != null ? (ST[m.st] || m.min + '′') + (m.goals ? ` · ${m.goals.join(' – ')}` : '') : m.ko > b.now ? 'à ' + hm(m.ko) : 'commence';
    // Points stop moving when no phone asks for this match: say so
    const old = m => m.min != null && b.now - m.seen > 180e3 ? `<p class="small muted" style="margin:4px 0 0">Personne ne regarde ce match depuis ${Math.round((b.now - m.seen) / 60e3)} min : les points datent de ce moment-là.</p>` : '';
    const group = (title, ok) => { const ms = b.matches.map(m => ({ ...m, duels: m.duels.filter(ok) })).filter(m => m.duels.length); if (!ms.length) return '';
      return `<h2>${title}</h2>` + ms.map(m => { const all = b.matches.find(x => x.k === m.k).duels.filter(d => d.st !== 'wait').length;
        return `<section class="card"><div class="row mh"><div><b>${esc(m.title)}</b><br><span class="small muted">${clock(m)} · ${s(m.duels.length, 'duel', 'duels')}</span></div>${all > 1 ? `<button class="ghost" data-all="${esc(m.k)}">Écrire à tous (${all})</button>` : ''}</div>${old(m)}${m.duels.map(duel).join('')}</section>`; }).join(''); };
    box.innerHTML = `<div class="kpis k3"><div class="kpi"><b>${fmt(b.live)}</b>${b.live > 1 ? 'duels en cours' : 'duel en cours'}</div><div class="kpi"><b>${fmt(b.people)}</b>${b.people > 1 ? 'personnes jouent' : 'personne joue'}</div><div class="kpi"><b>${fmt(b.ready + b.draft + b.wait)}</b>pas encore commencés</div></div>`
      + (b.matches.length ? group('En cours', d => d.st === 'live') + group('Avant le match', d => d.st !== 'live') + '<p class="small muted"><i class="dot"></i> = sur l\'app dans les 5 dernières minutes.</p>' : '<p class="muted">Aucun duel en ligne pour le moment. Ils apparaissent ici dès qu\'un joueur en crée un, à partir de 45 min avant un match.</p>');
    const find = code => { for (const m of b.matches) { const d = m.duels.find(x => x.code === code); if (d) return d; } };
    box.querySelectorAll('[data-one]').forEach(x => { x.onclick = () => { const d = find(x.dataset.one); write(c, { code: d.code }, d.sides.map(p => p.name).join(' et '), 'Envoyer aux 2 joueurs ?'); }; });
    box.querySelectorAll('[data-all]').forEach(x => { x.onclick = () => { const m = b.matches.find(y => y.k === x.dataset.all), n = m.duels.filter(d => d.st !== 'wait').length; write(c, { k: m.k }, `les ${n} duels de ${m.title}`, `Envoyer aux ${n} duels ?`); }; });
  }
  // The writing box stays at the top: the list below can refresh without touching what is being typed
  function write(c, to, name, ask) {
    const w = document.getElementById('dw'); let rid = '', arm = 0;
    w.innerHTML = `<form class="card"><div class="row"><b>Message pour ${c.esc(name)}</b><button type="button" class="ghost" data-x>Fermer</button></div><div class="fld">
      <textarea aria-label="Ton message" maxlength="240" placeholder="Ex. Les stats ont du retard, vos points arrivent."></textarea>
      <button data-go>Envoyer</button><span class="small" role="status"></span></div>
      <p class="small muted" style="margin:8px 0 0">Il arrive dans le chat du duel, signé « Live Duel · Admin ». Il n'est pas traduit, et les joueurs ne peuvent pas te répondre.</p></form>`;
    const f = w.firstChild, t = f.querySelector('textarea'), go = f.querySelector('[data-go]'), st = f.querySelector('[role=status]');
    const say = (m, bad) => { st.className = 'small ' + (bad ? 'bad' : 'free'); st.textContent = m; }, rest = () => { arm = 0; go.textContent = 'Envoyer'; };
    f.querySelector('[data-x]').onclick = () => { w.innerHTML = ''; };
    t.oninput = () => { rest(); rid = ''; say(''); };
    f.onsubmit = async e => {
      e.preventDefault();
      if (!t.value.trim()) return say('Écris un message.', true);
      if (!arm) { arm = 1; go.textContent = ask; return; }
      // Same number if the network cuts and it is sent again: the players get it once
      rid = rid || Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');
      go.disabled = t.disabled = true;
      try { const b = await c.api('/api/admin', { action: 'duelsay', ...to, t: t.value, rid }); t.value = ''; rid = ''; say(`✓ Envoyé à ${b.n} duel${b.n > 1 ? 's' : ''}.`); rest(); }
      catch (x) { say(x.status ? x.message : 'Pas de réponse. Touche encore pour réessayer : il ne partira pas deux fois.', true); }
      go.disabled = t.disabled = false;
    };
    w.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.focus({ preventScroll: true });
  }
  window.FLDDUELS = duels;
})();
