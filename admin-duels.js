// Admin page, tab "Duels en direct" (Dec 26): the matches with online duels going on, then the duels of one match (50 at a time, search
// by username), then one duel in detail. And a message from Lukas in the chat of one duel or of every duel of a match.
// Server: api/_duels.js. The screen on show is refreshed every 30 s.
(function () {
  'use strict';
  const css = document.createElement('style');
  css.textContent = `.mt{display:flex;width:100%;justify-content:space-between;align-items:center;gap:12px;text-align:left;font-weight:400;color:var(--text)}.mt>span>*{display:block}.mt>span{min-width:0}.mt i{font-style:normal;font-size:1.5rem;color:var(--muted)}
.dl+.dl{border-top:1px solid var(--line)}.ls{padding:2px 14px}
.dr{width:100%;background:none;color:inherit;border:0;border-radius:0;text-align:left;font-weight:400;padding:11px 0;min-height:48px;align-items:center!important}.dr.dv{gap:6px}.dr b{font-size:.84rem}.dr.dv .sc{font-size:1.05rem}
.dm{padding:0 0 12px}.dm p{margin:6px 0}.dm ul{margin:0 0 10px;padding-left:18px}.dm button,.mh button,.pg button,#bk{min-height:44px;flex:none}
.pg button:disabled{opacity:.35}#dq{width:100%;margin:8px 0;min-height:44px}#ks:empty{display:none}#mh h2{margin:10px 0 0}#dw:empty{display:none}
.dv{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:start}.dv>div:last-child{text-align:right}
.dv b{display:flex;align-items:baseline;gap:6px;min-width:0}.dv b span{min-width:0;overflow-wrap:anywhere}.dv>div:last-child b{justify-content:flex-end}.dv .pl{display:block;font-size:.84rem;color:var(--muted);line-height:1.4}
.dv .sc{font-size:1.25rem;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:center;line-height:1.2}.dv .sc span{color:var(--muted)}.dv .sc span.up{color:var(--accent)}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent);flex:none}
.k3{grid-template-columns:repeat(2,1fr)}@media(min-width:640px){.k3{grid-template-columns:repeat(4,1fr)}}.nm{padding:11px 0;font-size:.84rem;font-weight:700;overflow-wrap:anywhere}.nm+.nm{border-top:1px solid var(--line)}.k3 .kpi{font-size:.88rem;line-height:1.3}`;
  document.head.appendChild(css);
  const ST = { HT: 'Mi-temps', P: 'Tirs au but', BT: 'Pause', SUSP: 'Suspendu', INT: 'Interrompu' };
  const KIND = [['live', 'En cours'], ['ready', 'Prêts'], ['draft', 'Choix des joueurs'], ['wait', 'Attend un ami']];
  const WORD = { ready: 'Prêts, le match n\'a pas commencé', draft: 'En train de choisir les joueurs', wait: 'Attend que son ami accepte', live: 'En attente des premières stats' };
  const ACT = { double: '⚡ Points doublés', freeze: '🧊 Gel', passer: '🎯 Métronome', wall: '🧱 Le Mur', shot: '💥 Sniper' };
  const hm = t => new Date(t).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
  const clock = (m, now) => (m.min != null ? (ST[m.st] || m.min + '′') + (m.goals ? ` · ${m.goals.join(' – ')}` : '') : m.ko > now ? 'à ' + hm(m.ko) : 'commence');
  // Points stop moving when no phone asks for this match: say so
  const old = (m, now) => m.min != null && now - m.seen > 180e3 ? `<p class="small muted" style="margin:4px 0 0">Personne ne regarde ce match depuis ${Math.round((now - m.seen) / 60e3)} min : les points datent de ce moment-là.</p>` : '';
  let timer = 0, turn = 0; // turn: an answer that comes back after another screen was opened is ignored

  // Runs f now, then every 30 s while this screen is the one on show
  async function every30(c, f) {
    const me = ++turn, on = () => c.alive() && me === turn;
    const next = () => { clearTimeout(timer); timer = setTimeout(async () => { if (!on()) return; if (!document.hidden) try { await f(on); } catch (e) { if (on()) c.sum.textContent = 'Pas de réponse (' + e.message + '). Nouvel essai dans 30 s.'; } if (on()) next(); }, 30e3); };
    await f(on); if (on()) next();
  }
  const upd = (c, now) => { c.sum.textContent = `Mis à jour à ${hm(now)}, puis toutes les 30 secondes.`; };

  // ---------- 1. The matches ----------
  async function duels(c) {
    const { esc, fmt } = c;
    c.out.innerHTML = '<div id="dls"></div>';
    await every30(c, async on => {
      const b = await c.api('/api/admin', { action: 'duels' }); if (!on()) return; upd(c, b.now);
      const line = m => [m.n.live && `${fmt(m.n.live)} ${m.n.live > 1 ? 'duels en cours' : 'duel en cours'}`, m.n.live && `${fmt(m.people)} ${m.people > 1 ? 'personnes' : 'personne'}`, m.n.ready && `${fmt(m.n.ready)} ${m.n.ready > 1 ? 'prêts' : 'prêt'}`, m.n.draft && `${fmt(m.n.draft)} en plein choix`, m.n.wait && `${fmt(m.n.wait)} en attente d'un ami`, m.cpu && `${fmt(m.cpu)} contre l'ordi`].filter(Boolean).join(' · ');
      const on_ = m => m.n.live || m.min != null, box = document.getElementById('dls'), group = (t, ms) => ms.length ? `<h2>${t}</h2>` + ms.map(m => `<button class="card mt" data-m="${esc(m.k)}"><span><b>${esc(m.title)}</b><span class="small">${clock(m, b.now)}</span><span class="small muted">${line(m)}</span></span><i aria-hidden="true">›</i></button>`).join('') : '';
      box.innerHTML = `<div class="kpis k3"><div class="kpi"><b>${fmt(b.live)}</b>${b.live > 1 ? 'duels en ligne en cours' : 'duel en ligne en cours'}</div><div class="kpi"><b>${fmt(b.people)}</b>${b.people > 1 ? 'personnes dans ces duels' : 'personne dans ces duels'}</div><div class="kpi"><b>${fmt(b.cpu)}</b>${b.cpu > 1 ? 'jouent' : 'joue'} contre l'ordi</div><div class="kpi"><b>${fmt(b.before)}</b>pas encore ${b.before > 1 ? 'commencés' : 'commencé'}</div></div><p class="small muted">Contre l'ordi : ceux qui ont ouvert l'app dans les 15 dernières minutes.</p>`
        + (b.matches.length ? group('En cours', b.matches.filter(on_)) + group('Avant le match', b.matches.filter(m => !on_(m))) : '<p class="muted">Aucun duel pour le moment. Ils apparaissent ici dès qu\'un joueur en crée un, à partir de 45 min avant un match.</p>');
      box.querySelectorAll('[data-m]').forEach(x => { x.onclick = () => match(c, x.dataset.m).catch(e => { c.sum.textContent = 'Erreur : ' + e.message; }); });
    });
  }

  // ---------- 2. The duels of a match, and 3. one duel opened under its line ----------
  async function match(c, k) {
    const { esc, fmt } = c, open = new Set(); let st = '', q = '', page = 0, last = null, wait = 0;
    c.out.innerHTML = `<button class="ghost" id="bk">‹ Tous les matchs</button><div id="mh"></div><div id="dw"></div>
      <div id="tools" hidden><input id="dq" type="search" placeholder="Chercher un pseudo" aria-label="Chercher un pseudo" autocomplete="off" autocapitalize="off" maxlength="30"><div class="seg" id="ks"></div></div><div id="dls"></div>`;
    const $ = i => document.getElementById(i), fail = e => { c.sum.textContent = 'Erreur : ' + e.message; };
    $('bk').onclick = () => { scrollTo(0, 0); duels(c).catch(fail); };
    scrollTo(0, 0);
    const show = () => every30(c, async on => { const b = await c.api('/api/admin', { action: 'matchduels', k, st, q, page }); if (!on()) return; last = b; page = b.page || 0; if (b.st) st = b.st; else if (st === 'cpu') st = ''; upd(c, b.now); draw(); }).catch(fail);
    $('dq').oninput = () => { clearTimeout(wait); wait = setTimeout(() => { if ($('dq')) { q = $('dq').value.trim(); page = 0; show(); } }, 300); };
    $('ks').onclick = e => { const x = e.target.closest('[data-k]'); if (x) { st = x.dataset.k; page = 0; show(); } };
    const side = p => p ? `<div><b>${p.on ? '<i class="dot" title="Sur l\'app en ce moment"></i>' : ''}<span>${esc(p.name)}</span></b></div>` : '<div class="muted">personne</div>';
    const pls = p => `<div>${p ? p.players.map(x => `<span class="pl">${esc(x)}</span>`).join('') : ''}</div>`;
    const more = d => { const t = d.tot, g = t && t[0] - t[1], [x, y] = d.sides;
      return `<div class="dm"><div class="dv">${pls(x)}<span class="small muted">joueurs</span>${pls(y)}</div>
        <p class="small muted">${t ? (g ? `${esc(d.sides[g > 0 ? 0 : 1].name)} mène de ${fmt(Math.abs(g))}` : 'Égalité') : WORD[d.st]}${d.mm ? ' · adversaire trouvé au hasard' : ''} · créé à ${hm(d.at)}</p>
        ${d.acts.length ? `<ul class="small">${d.acts.map(a => `<li>${a.m}′ · <b>${esc((d.sides[a.s] || {}).name)}</b> : ${a.t === 'swap' ? `🔁 échange ${esc(a.a)} contre ${esc(a.b)}` : (ACT[a.t] || esc(a.t)) + (a.a ? ' sur ' + esc(a.a) : '')}</li>`).join('')}</ul>` : ''}
        ${d.st === 'wait' ? '' : `<button class="ghost" data-one="${esc(d.code)}">Écrire à ces 2 joueurs</button>`}</div>`; };
    const row = d => { const [x, y] = d.sides, t = d.tot, o = open.has(d.code);
      const mid = t ? `<div class="sc"><span class="${t[0] > t[1] ? 'up' : ''}">${fmt(t[0])}</span> – <span class="${t[1] > t[0] ? 'up' : ''}">${fmt(t[1])}</span></div>` : '<div class="muted">contre</div>';
      return `<div class="dl"><button class="dr dv" data-d="${esc(d.code)}" aria-expanded="${o}">${side(x)}${mid}${side(y)}</button>${o ? more(d) : ''}</div>`; };
    function draw() {
      const b = last, m = b.match, box = $('dls'); if (!box) return;
      if (!m) { $('mh').innerHTML = ''; $('tools').hidden = true; box.innerHTML = '<p class="muted">Plus aucun duel en cours sur ce match.</p>'; return; }
      const solo = b.st === 'cpu', n = KIND.reduce((s, [x]) => s + m.n[x], 0), to = n - m.n.wait, kinds = KIND.filter(([x]) => m.n[x]);
      $('mh').innerHTML = `<div class="row mh"><div><h2>${esc(m.title)}</h2><span class="small muted">${clock(m, b.now)} · ${[(n || !m.cpu) && `${fmt(n)} ${n > 1 ? 'duels' : 'duel'} en ligne`, m.cpu && `${fmt(m.cpu)} contre l'ordi`].filter(Boolean).join(' · ')}</span></div>${to > 1 && !solo ? `<button class="ghost" id="all">Écrire à tous</button>` : ''}</div>${old(m, b.now)}`;
      if ($('all')) $('all').onclick = () => write(c, { k }, `les ${fmt(to)} duels en ligne de ${m.title}`, `Envoyer aux ${fmt(to)} duels ?`);
      $('tools').hidden = false;
      $('ks').innerHTML = [...(kinds.length > 1 || (n && m.cpu) ? [['', 'En ligne', n]] : []), ...(kinds.length > 1 ? kinds.map(([x, t]) => [x, t, m.n[x]]) : []), ...(n && m.cpu ? [['cpu', "Contre l'ordi", m.cpu]] : [])].map(([x, t, c]) => `<button data-k="${x}" aria-pressed="${x === st}">${t} · ${fmt(c)}</button>`).join('');
      const pager = c => b.pages > 1 ? `<div class="row pg"><button class="ghost" data-p="-1" ${page ? '' : 'disabled'}>‹ Avant</button><span class="small muted">${fmt(page * 50 + 1)} à ${fmt(page * 50 + c)} sur ${fmt(b.total)}</span><button class="ghost" data-p="1" ${page < b.pages - 1 ? '' : 'disabled'}>Suite ›</button></div>` : '';
      if (solo) { box.innerHTML = (b.names.length ? `<section class="card ls">${b.names.map(x => `<div class="nm">${esc(x)}</div>`).join('')}</section>` : q ? '<p class="muted">Aucun pseudo trouvé contre l\'ordi.</p>' : '') + pager(b.names.length)
        + (b.guests && !q ? `<p class="muted">${b.names.length ? '+ ' : ''}${fmt(b.guests)} ${b.guests > 1 ? 'personnes' : 'personne'} sans compte</p>` : '') + '<p class="small muted">App ouverte dans les 15 dernières minutes. Ces duels se jouent sur leur téléphone : pas de points ni de chat ici.</p>'; return; }
      box.innerHTML = b.duels.length ? `<section class="card ls">${b.duels.map(row).join('')}</section>`
        + pager(b.duels.length)
        + '<p class="small muted"><i class="dot"></i> = sur l\'app dans les 5 dernières minutes. Touche un duel pour voir le détail.</p>' : `<p class="muted">${q ? 'Aucun pseudo trouvé dans les duels en ligne.' : 'Aucun duel ici.'}</p>`;
    }
    $('dls').onclick = e => {
      const r = e.target.closest('[data-d]'), w = e.target.closest('[data-one]'), p = e.target.closest('[data-p]');
      if (r) { const x = r.dataset.d; if (open.has(x)) open.delete(x); else open.add(x); draw(); const again = [...$('dls').querySelectorAll('[data-d]')].find(y => y.dataset.d === x); if (again) again.focus({ preventScroll: true }); }
      else if (w) { const d = last.duels.find(x => x.code === w.dataset.one); if (d) write(c, { code: d.code }, d.sides.map(x => x.name).join(' et '), 'Envoyer aux 2 joueurs ?'); }
      else if (p) { page += Number(p.dataset.p); show().then(() => { const t = $('tools'); if (t) t.scrollIntoView({ block: 'start' }); }); }
    };
    await show();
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
