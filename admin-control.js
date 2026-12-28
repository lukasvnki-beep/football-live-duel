// Admin page tabs (Dec 25): Liens (tracking links), Santé (match health), Urgence (switches), Message (to the players),
// and the Donner button of the Joueurs tab. Server: api/_links.js, api/_health.js, api/_control.js, api/_gifts.js. Opened by admin.html with the same helpers as admin-kpi.js.
(function () {
  'use strict';
  const css = document.createElement('style');
  css.textContent = `.ghost{background:var(--panel);color:var(--text);border:1px solid var(--line)}.danger{background:var(--red);color:#26060a}
.fld{display:grid;gap:8px;margin-top:8px}.fld select,.fld textarea{font:inherit;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--text);width:100%}.fld input{background:var(--bg);width:100%}.fld textarea{min-height:76px;resize:vertical}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:10px 0 8px}.steps div{background:var(--bg);border-radius:10px;padding:8px 10px}.steps b{display:block;font-size:1.45rem;line-height:1.1;font-variant-numeric:tabular-nums}.steps span{display:block;font-size:.8rem;color:var(--muted);line-height:1.3}
.lnk{display:flex;gap:8px;align-items:center}.lnk code{flex:1;min-width:0;overflow-wrap:anywhere;font-size:.84rem;color:var(--text);user-select:all}.lnk button{flex:none}
.st{display:flex;gap:10px;align-items:flex-start}.st i{flex:none;width:12px;height:12px;border-radius:50%;margin-top:6px;background:var(--accent)}.st i.r{background:var(--red)}.st i.y{background:var(--gold)}.st i.g{background:var(--muted)}
.sw{flex:none;min-width:104px;min-height:44px}.off{border-color:var(--red)}
.pv{display:flex;gap:10px;background:#12344a;border:1px solid var(--accent);border-radius:16px;padding:12px 14px;margin-top:8px}.pv[hidden]{display:none}.pv p{margin:0;overflow-wrap:anywhere}
label.ck{display:flex;gap:10px;align-items:center;min-height:44px}label.ck input{width:20px;height:20px;flex:none}
.card>.row>div{min-width:0}`;
  document.head.appendChild(css);
  const ago = ms => ms < 60e3 ? Math.max(0, Math.round(ms / 1000)) + ' s' : ms < 3600e3 ? Math.round(ms / 60e3) + ' min' : Math.round(ms / 3600e3) + ' h';
  // First tap: asks to confirm. Second tap within 5 s: does it.
  function twice(btn, ask, run) {
    btn.onclick = async () => {
      if (!btn.dataset.arm) { const t = btn.textContent; btn.dataset.arm = 1; btn.textContent = ask; setTimeout(() => { if (btn.isConnected && btn.dataset.arm) { delete btn.dataset.arm; btn.textContent = t; } }, 5000); return; }
      delete btn.dataset.arm; btn.disabled = true; await run(); btn.disabled = false;
    };
  }
  const guard = (c, f) => async (...a) => { try { await f(...a); } catch (e) { const x = document.getElementById('ac-err'); if (x) x.textContent = e.message; } };
  const pct = (a, b) => b ? Math.round(100 * a / b) + '\u00a0%' : '', n = (v, one, many) => fmt(v) + ' ' + (v > 1 ? many : one);

  // ---------- Liens ----------
  async function links(c) {
    const b = await c.api('/api/admin', { action: 'links' }); if (!c.alive()) return;
    const { esc, fmt } = c;
    c.sum.textContent = 'Un lien par endroit (bio TikTok, bio Insta, story, créateur). Tu vois lequel ramène des joueurs.';
    const url = l => location.origin + '/l/' + l.slug + (l.code ? '#code-' + l.code : '');
    c.out.innerHTML = `<form class="card" id="lf"><b>Créer un lien</b><div class="fld"><input id="ln" placeholder="Nom (ex. TikTok bio)" aria-label="Nom du lien" maxlength="40" required>
      ${b.creators.length ? `<select id="lc" aria-label="Code créateur"><option value="">Sans code créateur</option>${b.creators.map(x => `<option value="${esc(x.code)}">Avec le code ${esc(x.code)} (${esc(x.name)})</option>`).join('')}</select>` : ''}
      <button>Créer le lien</button><span class="small bad" id="ac-err" role="alert"></span></div></form>`
      + b.list.map(l => `<div class="card"><div class="row"><b>${esc(l.name)}</b><button class="ghost" data-del="${esc(l.slug)}">Supprimer</button></div>
        <div class="steps">${[['clic', 'clics'], ['compte créé', 'comptes créés'], ['a joué son 1er duel', 'ont joué leur 1er duel']].map((w, i) => [w[l.all[i] > 1 ? 1 : 0], i]).map(([t, i]) => `<div><b>${fmt(l.all[i])}</b><span>${t}${i && l.all[i - 1] ? ' · ' + pct(l.all[i], l.all[i - 1]) : ''}</span></div>`).join('')}</div>
        <p class="small muted" style="margin:0 0 8px">7 derniers jours : ${n(l.week[0], 'clic', 'clics')}, ${n(l.week[1], 'compte', 'comptes')}, ${n(l.week[2], 'premier duel', 'premiers duels')}.</p>
        <div class="lnk"><code>${esc(url(l))}</code><button data-copy="${esc(url(l))}">Copier</button></div></div>`).join('')
      + (b.list.length ? '' : '<p class="muted">Aucun lien pour l\'instant. Crée le premier juste au-dessus.</p>')
      + '<p class="small muted">Un compte est compté s\'il est créé pendant la même visite que le clic. Quelqu\'un qui clique, puis revient s\'inscrire un autre jour ou dans un autre navigateur, n\'est pas compté : le vrai chiffre est donc un peu plus haut. Les liens marchent sur le site, pas encore vers l\'App Store.</p>';
    const again = () => links(c), v = i => (document.getElementById(i) || {}).value || '';
    document.getElementById('lf').onsubmit = guard(c, async e => { e.preventDefault(); await c.api('/api/admin', { action: 'link', name: v('ln'), code: v('lc') }); await again(); });
    c.out.querySelectorAll('[data-copy]').forEach(x => x.onclick = async () => { try { await navigator.clipboard.writeText(x.dataset.copy); x.textContent = 'Copié ✓'; } catch (e) { x.textContent = 'Sélectionne-le'; } setTimeout(() => { x.textContent = 'Copier'; }, 2000); });
    c.out.querySelectorAll('[data-del]').forEach(x => twice(x, 'Effacer aussi ses chiffres ?', guard(c, async () => { await c.api('/api/admin', { action: 'link', slug: x.dataset.del, del: true }); await again(); })));
  }

  // ---------- Santé ----------
  let timer = 0;
  const ST = { NS: 'pas commencé', HT: 'mi-temps', FT: 'terminé', AET: 'terminé', PEN: 'terminé', P: 'tirs au but', BT: 'pause', SUSP: 'suspendu', INT: 'interrompu', PST: 'reporté' };
  async function health(c) {
    clearTimeout(timer);
    const b = await c.api('/api/admin', { action: 'health' }); if (!c.alive()) return;
    const { esc, when } = c, row = (cls, t, s) => `<div class="card st"><i class="${cls}"></i><div><b>${t}</b><br><span class="small muted">${s}</span></div></div>`;
    const play = b.matches.filter(m => m.play), bad = play.filter(m => m.bad).length + (b.line && !b.line.ok ? 1 : 0);
    c.sum.textContent = bad ? `${bad} problème${bad > 1 ? 's' : ''} en ce moment.` : 'Rien d\'anormal en ce moment.';
    c.out.innerHTML = '<h2>Maintenant</h2>'
      + (!b.line ? row('g', 'Chat instantané', 'Pas branché ici.') : b.line.ok ? row('', 'Chat instantané : ça marche', `${b.line.n} téléphone${b.line.n > 1 ? 's' : ''} connecté${b.line.n > 1 ? 's' : ''}.`) : row('r', 'Chat instantané : coupé', 'Le serveur Hetzner ne répond pas. Les messages passent encore, avec quelques secondes de retard.'))
      + (!b.col ? row('g', 'Relevé des stats : pas encore lancé', 'Les stats arrivent seulement quand un joueur a son duel ouvert.') : b.now - b.col.at < 180e3 ? row('', 'Relevé des stats : ça marche', `Même téléphones éteints, chaque minute. ${b.col.n} match${b.col.n > 1 ? 's' : ''} avec un duel en ce moment.`) : row('r', 'Relevé des stats : arrêté', `Dernier passage il y a ${ago(b.now - b.col.at)}. Sans lui, les stats arrivent seulement quand un joueur a son duel ouvert.`))
      + row(b.db > 1500 ? 'y' : '', 'Base de données : ' + (b.db > 1500 ? 'lente' : 'ça marche'), `Réponse en ${b.db} ms.`)
      + b.matches.map(m => { const fresh = b.now - m.seen < 180e3; return row(!m.play || !fresh ? 'g' : m.bad ? 'r' : '', esc(m.t) + (m.play ? ` · ${m.el}${m.ex ? '+' + m.ex : ''}′` : ' · ' + (ST[m.st] || esc(m.st))),
        !fresh ? `Personne ne le regarde depuis ${ago(b.now - m.seen)} : pas surveillé.` : m.play ? `${m.bad === 'clock' ? 'Minute arrêtée. ' : m.bad === 'stats' ? 'Stats arrêtées. ' : ''}Dernier changement de stats il y a ${ago(b.now - m.sigAt)}.` : 'Rien à surveiller pour le moment.'); }).join('')
      + (b.matches.length ? '' : '<p class="muted">Aucun match suivi. Un match apparaît ici dès qu\'un joueur le regarde.</p>')
      + '<h2>Dernières alertes</h2>' + (b.log.map(l => `<div class="card"><div class="row"><b class="${l.ok ? 'free' : 'bad'}">${esc(l.title)}</b><span class="who">${when(l.at)}</span></div><p class="small muted" style="margin:4px 0 0;white-space:pre-line">${esc(l.text)}</p></div>`).join('') || '<p class="muted">Aucune alerte.</p>')
      + `<h2>Par email</h2><div class="card"><p class="small muted" style="margin:0 0 8px">Tu reçois un mail si, pendant un match regardé par au moins un joueur : la minute s'arrête 8 min, aucune stat ne bouge pendant 12 min, API-Football ne répond plus pendant 3 min, ou si le chat ou les duels font 3 erreurs en 5 min. Puis un autre mail quand les stats reviennent.${b.mail ? '' : ' <b class="bad">Les emails ne sont pas réglés ici.</b>'}</p><button id="hm" class="ghost">M'envoyer un mail de test</button> <span class="small" id="ac-err" role="alert"></span></div>`;
    document.getElementById('hm').onclick = guard(c, async () => { const x = document.getElementById('hm'); x.disabled = true; try { await c.api('/api/admin', { action: 'healthmail' }); x.textContent = 'Envoyé ✓ Regarde la boîte Gmail de Live Duel'; } finally { x.disabled = false; } });
    timer = setTimeout(() => { if (c.alive() && !document.hidden) health(c).catch(() => {}); }, 30e3);
  }

  // ---------- Urgence ----------
  const SW = [['chat', '💬 Chat', 'Messages écrits et emojis entre joueurs. Le bouton du chat disparaît.'], ['emotes', '🕺 Emotes', 'Les animations envoyées pendant un duel.'],
    ['seek', '🎲 Trouver un adversaire', 'La recherche d\'un inconnu. Inviter un ami marche toujours.'], ['duels', '📲 Nouveaux duels en ligne', 'Plus de nouveaux duels. Ceux en cours continuent, l\'ordinateur marche toujours.'],
    ['packs', '🎁 Ouverture des packs', 'Le pack de bienvenue du premier duel marche toujours.'], ['shop', '🛒 Achats dans la boutique', 'Objets, pass premium et achat de gemmes.'], ['keep', '⚽ Jongles', 'Le mini-jeu et ses pièces.']];
  // Off until switched on (the other way round from SW)
  const OPT = [['ads', '🎬 Vidéos facultatives', 'Le joueur choisit de regarder une pub pour des pièces : après un duel en ligne, après les jongles, et 3 par jour dans la boutique. Jamais imposé. À allumer seulement quand AdMob est branché.']];
  async function control(c, got) {
    const b = got || await c.api('/api/admin', { action: 'control' }); if (!c.alive()) return;
    const n = SW.filter(([k]) => b.sw[k]).length;
    c.sum.textContent = n ? `${n} fonction${n > 1 ? 's' : ''} coupée${n > 1 ? 's' : ''}. N'oublie pas de rallumer.` : 'Tout est allumé. Coupe une fonction si elle bug, puis rallume-la quand c\'est réparé.';
    c.out.innerHTML = '<p class="small bad" id="ac-err" role="alert"></p>' + SW.map(([k, t, d]) => `<div class="card row ${b.sw[k] ? 'off' : ''}"><div><b>${t}</b><br><span class="small muted">${d}</span>${b.sw[k] ? `<br><span class="small bad">Coupé depuis le ${c.when(b.sw[k])}</span>` : ''}</div><button class="sw ${b.sw[k] ? '' : 'ghost'}" data-k="${k}">${b.sw[k] ? 'Rallumer' : 'Couper'}</button></div>`).join('')
      + '<h2>Éteint pour l\'instant, à allumer plus tard</h2>'
      + OPT.map(([k, t, d]) => { const at = b.sw['+' + k]; return `<div class="card row"><div><b>${t}</b><br><span class="small muted">${d}</span>${at ? `<br><span class="small free">Allumé depuis le ${c.when(at)}</span>` : ''}</div><button class="sw ghost" data-o="${k}">${at ? 'Éteindre' : 'Allumer'}</button></div>`; }).join('')
      + '<p class="small muted">Effet en 10 secondes environ côté serveur. Les joueurs voient « C\'est en pause pour le moment ». Personne ne perd rien.</p>';
    c.out.querySelectorAll('[data-k]').forEach(x => { const k = x.dataset.k, run = guard(c, async () => control(c, await c.api('/api/admin', { action: 'switch', k, off: !b.sw[k] }))); if (b.sw[k]) x.onclick = run; else twice(x, 'Couper ?', run); });
    c.out.querySelectorAll('[data-o]').forEach(x => { const k = x.dataset.o, on = !!b.sw['+' + k], run = guard(c, async () => control(c, await c.api('/api/admin', { action: 'switch', k, off: on }))); if (on) x.onclick = run; else twice(x, 'Allumer ?', run); });
  }

  // ---------- Message ----------
  const LG = [['en', 'Anglais'], ['es', 'Espagnol'], ['de', 'Allemand'], ['it', 'Italien']];
  async function message(c, got) {
    const b = got || await c.api('/api/admin', { action: 'control' }); if (!c.alive()) return;
    const { esc, when } = c, m = b.msg && !(b.msg.until && b.msg.until < b.now) ? b.msg : null;
    c.sum.textContent = 'Une annonce en haut de l\'app. Chaque joueur peut la fermer.';
    c.out.innerHTML = (m ? `<div class="card"><div class="row"><b class="free">En ligne depuis le ${when(m.at)}</b><button class="danger" id="ms">Retirer</button></div><div class="pv"><span>📣</span><p>${esc(m.t.fr || m.t.en)}</p></div>
        <p class="small muted" style="margin:8px 0 0">${m.until ? 'Disparaît le ' + when(m.until) : 'Reste jusqu\'à ce que tu la retires'}${m.live ? ' · aussi pendant les duels' : ''} · langues : ${Object.keys(m.t).join(', ').toUpperCase()}</p></div>` : '')
      + `<form class="card" id="mf"><b>${m ? 'Remplacer par un nouveau message' : 'Nouveau message'}</b><div class="fld">
        <textarea id="m-fr" aria-label="Message en français" placeholder="Ton message en français" maxlength="240"></textarea>
        <details><summary>Autres langues (conseillé : l'anglais)</summary><div class="fld">${LG.map(([k, n]) => `<textarea id="m-${k}" aria-label="Message en ${n.toLowerCase()}" placeholder="${n}" maxlength="240"></textarea>`).join('')}</div></details>
        <select id="mh" aria-label="Durée"><option value="6">Pendant 6 heures</option><option value="24" selected>Pendant 24 heures</option><option value="72">Pendant 3 jours</option><option value="0">Jusqu'à ce que je le retire</option></select>
        <label class="ck"><input type="checkbox" id="ml"> Afficher aussi pendant les duels en direct</label>
        <div class="pv" id="mp" hidden><span>📣</span><p></p></div>
        <button id="mgo" type="button">Publier</button><span class="small bad" id="ac-err" role="alert"></span></div></form>
      <p class="small muted">Un joueur dont la langue n'est pas remplie voit l'anglais, sinon le français. Le message arrive en 5 minutes au plus chez ceux qui ont déjà l'app ouverte.</p>`;
    const v = i => document.getElementById(i).value.trim(), mp = document.getElementById('mp'), show = () => { const t = v('m-fr') || v('m-en'); mp.hidden = !t; mp.querySelector('p').textContent = t; };
    document.getElementById('mf').oninput = show; document.getElementById('mf').onsubmit = e => e.preventDefault();
    twice(document.getElementById('mgo'), 'Envoyer à tous les joueurs ?', guard(c, async () => message(c, await c.api('/api/admin', { action: 'message', t: Object.fromEntries(['fr', ...LG.map(x => x[0])].map(k => [k, v('m-' + k)])), live: document.getElementById('ml').checked, hours: Number(v('mh')) }))));
    const ms = document.getElementById('ms'); if (ms) ms.onclick = guard(c, async () => message(c, await c.api('/api/admin', { action: 'message', stop: true })));
  }
  // ---------- Joueurs > Donner ----------
  const CUR = { coins: ['🪙', 'pièces', [100, 500, 1000, 5000]], gems: ['💎', 'gemmes', [10, 50, 100, 500]] };
  const monthFr = m => new Date(m + '-01T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', timeZone: 'UTC' });
  const dayFr = m => { const [y, k] = m.split('-').map(Number); return new Date(Date.UTC(y, k, 0, 12)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); };
  // box: where to draw. p: the player's line, its balance is updated. after(): the list must be drawn again
  function give(c, box, p, after) {
    const { esc, fmt } = c; let cur = 'coins', rid = '', said = '';
    const seg = () => `<div class="seg">${[...Object.entries(CUR), ['prem', ['⭐', 'premium']]].map(([k, x]) => `<button data-c="${k}" aria-pressed="${k === cur}">${x[0]} ${x[1][0].toUpperCase() + x[1].slice(1)}</button>`).join('')}</div>`;
    const top = () => `<div class="row"><div><b>${esc(p.name || '(sans nom)')}</b><br><span class="small muted">${esc(p.email || p.id)}</span></div><button class="ghost" data-x>Fermer</button></div>`;
    const nav = () => { box.querySelector('[data-x]').onclick = () => { box.innerHTML = ''; }; box.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { cur = b.dataset.c; rid = said = ''; draw(); }; }); };
    const draw = () => {
      if (cur === 'prem') return premium();
      const [ic, word, quick] = CUR[cur];
      box.innerHTML = `<div class="card gv">${top()}
        <p style="margin:8px 0">Solde : <b>${fmt(p.coins)} 🪙</b> et <b>${fmt(p.gems)} 💎</b></p>
        ${seg()}
        <div class="fld"><input id="gn" inputmode="numeric" autocomplete="off" placeholder="Combien de ${word} ?" aria-label="Combien de ${word} ?"><div class="seg" style="margin:0">${quick.map(q => `<button data-q="${q}">${fmt(q)}</button>`).join('')}</div>
        <button id="gy">Donner</button><button id="gr" class="ghost">Retirer</button><span class="small" id="gs" role="status">${said}</span></div></div>`;
      const inp = box.querySelector('#gn'), y = box.querySelector('#gy'), r = box.querySelector('#gr'), st = box.querySelector('#gs'), val = () => Number(inp.value.replace(/[\s\u00a0\u202f]/g, ''));
      const rest = () => { delete y.dataset.arm; delete r.dataset.arm; y.textContent = 'Donner'; r.textContent = 'Retirer'; rid = ''; };
      const say = (t, bad) => { st.className = 'small ' + (bad ? 'bad' : 'free'); st.textContent = t; };
      if (said) st.className = 'small free';
      inp.oninput = () => { rest(); say(''); };
      nav();
      box.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { inp.value = b.dataset.q; rest(); say(''); }; });
      // First tap shows the exact amount and the name, second tap does it. rid stays the same if the network cuts: no double gift
      const act = (btn, sign) => { btn.onclick = async () => {
        const v = val(); if (!Number.isInteger(v) || v < 1) return say('Écris un nombre entier, plus grand que zéro.', true);
        if (!btn.dataset.arm) { rest(); btn.dataset.arm = 1; btn.textContent = `Confirmer : ${sign > 0 ? 'donner' : 'retirer'} ${fmt(v)} ${ic} à ${p.name || 'ce joueur'}`; return; }
        rid = rid || Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');
        y.disabled = r.disabled = inp.disabled = true;
        try { const b = await c.api('/api/admin', { action: 'gift', pid: p.id, cur, n: sign * v, rid }); p[cur] = b.bal; rid = ''; said = esc(`✓ ${sign > 0 ? 'Donné' : 'Retiré'} : ${fmt(Math.abs(b.n))} ${ic}. Nouveau solde : ${fmt(b.bal)} ${ic}`); if (box.isConnected) draw(); after(); }
        catch (e) { y.disabled = r.disabled = inp.disabled = false; say(e.status ? e.message : 'Pas de réponse. Touche encore pour réessayer : rien ne sera compté deux fois.', true); }
      }; };
      act(y, 1); act(r, -1);
    };
    // The premium pass of the season. A season = a month, so near the end of a month the next one is proposed too
    async function premium() {
      box.innerHTML = `<div class="card gv">${top()}<div style="margin-top:8px">${seg()}</div><p class="small muted">Chargement…</p></div>`; nav();
      const who = p.name || 'ce joueur', call = x => c.api('/api/admin', { action: 'prem', pid: p.id, ...x });
      let b, n = 0; try { b = await call({ op: 'get' }); } catch (e) { const x = box.querySelector('p'); if (x && cur === 'prem') { x.className = 'small bad'; x.textContent = e.message; } return; }
      const show = (msg, bad) => {
        if (cur !== 'prem' || !box.querySelector('.gv')) return;
        const on = b.months.filter(x => x.on), mine = b.months.filter(x => x.given), last = on.length ? on[on.length - 1].m : '', free = b.months.map((x, i) => [x, i + 1]).filter(([, k]) => b.months.slice(0, k).some(x => !x.on));
        if (!free.some(([, k]) => k === n)) n = free.length ? free[0][1] : 0;
        box.innerHTML = `<div class="card gv">${top()}<div style="margin-top:8px">${seg()}</div>
          <p style="margin:8px 0">${b.always ? '⭐ Premium pour toujours (compte de test).' : on.length ? `⭐ Premium en ${on.map(x => monthFr(x.m)).join(', ')}.` : 'Pas premium.'}${on.length > mine.length ? '<br><span class="small muted">Un mois acheté ou eu avec un code ne peut pas être retiré ici.</span>' : ''}</p>
          <div class="fld">${free.length ? `<div class="seg" style="margin:0" role="group" aria-label="Durée">${free.map(([x, k]) => `<button data-n="${k}" aria-pressed="${k === n}">Jusqu'au ${dayFr(x.m)}</button>`).join('')}</div><button id="gy">Donner le premium</button>` : ''}
          ${mine.length ? '<button id="gr" class="ghost">Retirer le premium</button>' : ''}<span class="small ${bad ? 'bad' : 'free'}" id="gs" role="status">${esc(msg || '')}</span></div></div>`;
        nav(); const y = box.querySelector('#gy'), r = box.querySelector('#gr');
        box.querySelectorAll('[data-n]').forEach(x => { x.onclick = () => { n = Number(x.dataset.n); show(); }; });
        const act = (x, op, ask, done) => { if (x) x.onclick = async () => {
          if (!x.dataset.arm) { x.dataset.arm = 1; x.textContent = ask; return; }
          box.querySelectorAll('button').forEach(z => { z.disabled = true; });
          try { b = await call({ op, n }); show(done()); after(); } catch (e) { show(e.status ? e.message : 'Pas de réponse. Touche encore pour réessayer : rien ne sera compté deux fois.', true); }
        }; };
        act(y, 'give', `Confirmer : premium jusqu'au ${n ? dayFr(b.months[n - 1].m) : ''} à ${who}`, () => `✓ Donné. Premium jusqu'au ${dayFr(b.until)}.`);
        act(r, 'take', `Confirmer : retirer le premium à ${who}`, () => '✓ Premium retiré.');
      };
      show();
    }
    draw(); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function gifts(c, box) {
    const b = await c.api('/api/admin', { action: 'gifts' }); if (!box.isConnected) return;
    box.innerHTML = b.list.map(x => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><div><b>${c.esc(x.name || 'Compte supprimé')}</b><br><span class="small muted">${c.when(x.at)}</span></div><b class="${x.n > 0 ? 'free' : 'bad'}" style="white-space:nowrap">${x.c === 'prem' ? (x.n > 0 ? `⭐ jusqu'au ${dayFr(x.until)}` : '⭐ retiré') : `${x.n > 0 ? '+' : '−'}${c.fmt(Math.abs(x.n))} ${CUR[x.c][0]}`}</b></div>`).join('') || '<p class="small muted">Rien pour l\'instant.</p>';
  }
  window.FLDCTRL = { give, gifts, links, health, control, message };
})();
