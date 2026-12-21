// Season pass, referrals and lineup alerts (Dec 5).
// - Season pass: one season a month, XP from playing, 20 tiers with a free and a premium reward (coins and looks only)
// - Invite friends: link #ref-<your id>; the friend creates an account and plays a first online duel: 500 coins each
// - Lineup alert: a bell on a match that is not open yet; a notification when both starting XIs are out
// Server: api/shop.js (pass, claim, cpuxp), api/_season.js, api/account.js (ref at sign-in), api/push.js (follow).
(function () {
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const me = () => LS.get('fld.me', null);
  const isIn = () => !!(LS.get('fld.acct', null) && me());
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const APP = () => window.FLDApp || {};
  const T = s => (window.FLDSettings && FLDSettings.t ? FLDSettings.t(s) : s);
  const toast = m => APP().toast && APP().toast(m);
  const buzz = n => APP().buzz && APP().buzz(n || 8);
  const num = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');

  // A friend's invite link: keep who invited (7 days) until this phone signs in
  const rm = location.hash.match(/^#ref-([a-z0-9]{8})$/);
  if (rm) { if (!isIn()) LS.set('fld.ref', { id: rm[1], at: Date.now() }); history.replaceState(null, '', location.pathname); }
  function refId() { const r = LS.get('fld.ref', null); if (!r || Date.now() - (r.at || 0) > 7 * 86400e3) return null; return r.id; }

  async function shop(body) {
    const m = me() || {};
    const r = await fetch('/api/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: m.id, token: m.token, ...body }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.error) throw new Error(b.error || 'Something went wrong.');
    if (b.coins != null) LS.set('fld.coins', b.coins);
    return b;
  }

  const css = document.createElement('style');
  css.textContent = `
.sp-ov{position:fixed;inset:0;z-index:60;background:var(--bg);display:flex;flex-direction:column;overflow:hidden}
.spp-hd{display:flex;align-items:center;gap:8px;padding:calc(12px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px))) 16px 8px}
.spp-hd h2{flex:1;min-width:0;font-family:var(--display);font-size:1.6rem;text-transform:uppercase;margin:0;line-height:1}
.sp-x{flex:none;background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:7px 11px;color:inherit;font:inherit;font-weight:700;cursor:pointer}
.spp-body{flex:1;overflow-y:auto;padding:0 16px calc(24px + max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)));display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch}
.sp-top{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px}
.sp-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.sp-row b{font-family:var(--display);font-size:1.9rem;line-height:1}
.spp-bar{height:10px;border-radius:10px;background:var(--panel2);overflow:hidden}.sp-fill{display:block;height:100%;background:var(--accent);border-radius:10px;transition:width .4s}
.sp-xp{display:flex;flex-wrap:wrap;gap:6px}.sp-xp span{font-size:.75rem;padding:3px 8px;border-radius:999px;background:var(--panel2);color:var(--muted);font-weight:700}
.sp-cols{display:grid;grid-template-columns:34px 1fr 1fr;gap:6px;align-items:center;font-size:.75rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;padding:0 2px}
.sp-list{display:flex;flex-direction:column;gap:6px}
.sp-t{display:grid;grid-template-columns:34px 1fr 1fr;gap:6px;align-items:stretch}
.sp-n{display:flex;align-items:center;justify-content:center;border-radius:12px;background:var(--panel2);font-weight:800;color:var(--muted)}
.sp-t.on .sp-n{background:var(--accent);color:var(--accent-ink)}
.sp-c{position:relative;display:flex;align-items:center;gap:8px;min-height:54px;padding:6px 8px;border-radius:12px;background:var(--panel);border:2px solid transparent;font-weight:700;font-size:.82rem;line-height:1.15}
.sp-c .ic{flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center;font-size:1.5rem;line-height:1;overflow:hidden;border-radius:50%}
.sp-c.pr{background:linear-gradient(135deg,rgba(255,213,74,.13),var(--panel))}
.sp-c.lock{opacity:.5}
.sp-c.go{border-color:var(--accent)}
.sp-c.done::after{content:'✓';position:absolute;top:4px;right:7px;color:var(--accent);font-weight:900}
.sp-c.done{opacity:.65}
.sp-cta{position:sticky;bottom:0}
.sp-unlock{display:grid;grid-template-columns:1fr 1fr;gap:8px}.sp-unlock .btn{padding:12px 8px;font-size:.9rem}
.rf-big{font-family:var(--display);font-size:2.6rem;line-height:1;text-align:center;margin:4px 0 0;color:var(--gold,#ffd54a)}
.rf-link{display:flex;gap:8px}.rf-link .btn{flex:none}.rf-link input{flex:1;min-width:0;padding:12px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:inherit;font:inherit;font-size:.85rem}
.rf-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rf-stats div{background:var(--panel2);border-radius:14px;padding:10px;text-align:center}.rf-stats b{display:block;font-family:var(--display);font-size:1.6rem}
.lu-bell{display:flex;align-items:center;justify-content:center;gap:8px;width:100%}
.lu-bell[aria-pressed="true"]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
/* Shop > Pass tab */
.pt-hero{display:flex;gap:10px;align-items:stretch;border-radius:22px;padding:16px 10px 14px 16px;background:radial-gradient(90% 120% at 88% 40%,rgba(255,213,74,.28),transparent 62%),linear-gradient(150deg,#1b2a48,#0d1626);border:1px solid rgba(255,213,74,.38)}
.pt-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px;justify-content:center}.pt-m .eyebrow{white-space:nowrap}
.pt-tier{font-family:var(--display);text-transform:uppercase;font-size:2.6rem;line-height:.95}.pt-tier small{font-size:.5em;color:var(--muted)}
.pt-time{font-size:.8rem;font-weight:800;color:#ffd77c}
.pt-prize{flex:none;width:112px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;font-size:.72rem;font-weight:800;color:#ffd77c;text-align:center}
#sp-pass{display:flex;flex-direction:column;gap:12px;min-width:0}.pt-all{width:100%}
.pt-wrap{display:flex;gap:8px;margin-right:calc(50% - 50vw);min-width:0}
.pt-side{flex:none;width:22px;display:grid;grid-template-rows:122px 34px 122px}
.pt-side span{writing-mode:vertical-rl;transform:rotate(180deg);display:flex;align-items:center;justify-content:center;font-size:.72rem;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}.pt-side .pr{color:#ffd54a}
.pt-track{flex:1;min-width:0;display:flex;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-right:16px;overscroll-behavior-x:contain}.pt-track::-webkit-scrollbar{display:none}
.pt-col{flex:none;width:98px;display:grid;grid-template-rows:122px 34px 122px}
.pt-c{position:relative;margin:0 4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px 4px;border-radius:16px;border:2px solid var(--line);background:var(--panel);color:inherit;font:inherit;text-align:center;overflow:hidden}
.pt-c .ic{height:54px;display:flex;align-items:center;justify-content:center;font-size:2.1rem;line-height:1}.pt-c .lb{font-size:.76rem;font-weight:800;line-height:1.1}
.pt-c.pr{background:linear-gradient(170deg,rgba(255,213,74,.2),var(--panel) 75%);border-color:rgba(255,213,74,.35)}
.pt-c.lock .ic{opacity:.62}.pt-c.done{opacity:.5}
.pt-c.go{border-color:var(--accent);cursor:pointer;padding-bottom:28px;box-shadow:0 0 18px -6px var(--accent)}.pt-c.go .ic{height:46px}
.pt-c em{position:absolute;font-style:normal}.pt-c .ok{top:4px;right:7px;color:var(--accent);font-weight:900}.pt-c .lk{top:5px;right:6px;font-size:.7rem}
.pt-c .cl{left:0;right:0;bottom:0;padding:4px 0;background:var(--accent);color:var(--accent-ink);font-size:.74rem;font-weight:900}
.pt-n{position:relative;display:flex;align-items:center;justify-content:center}.pt-n::before{content:'';position:absolute;left:0;right:0;height:6px;background:linear-gradient(90deg,var(--accent) var(--w),var(--panel2) var(--w))}
.pt-n b{position:relative;min-width:26px;height:26px;display:grid;place-items:center;border-radius:999px;background:var(--panel2);color:var(--muted);font-size:.8rem;border:2px solid var(--bg)}
.pt-col.on .pt-n b{background:var(--accent);color:var(--accent-ink)}.pt-col.nx .pt-n b{color:var(--text);box-shadow:0 0 0 2px var(--accent)}
.pt-unlock{width:100%}.pt-ok{margin:0;text-align:center;font-weight:800;color:#ffd54a}
/* Dec 7: season pass entry on Profile (card) and on the home header (pill) */
.spc{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:12px 14px;color:inherit;font:inherit;cursor:pointer}
.spc .spc-ic{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-size:1.4rem;background:linear-gradient(135deg,rgba(255,213,74,.25),var(--panel2))}
.spc .spc-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.spc .spc-m .sp-row b{font-size:1.35rem}
.spc .spc-go{flex:none;font-weight:800;font-size:.8rem;padding:7px 11px;border-radius:999px;background:var(--panel2)}
.sp-ms{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;gap:9px}
.sp-ms h3{margin:0;font-size:1rem;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.sp-m{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;font-size:.85rem;font-weight:700}
.sp-m .spp-bar{grid-column:1/-1;height:6px}.sp-m .xp{font-size:.75rem;color:var(--accent);font-weight:800}
.sp-m.done{opacity:.6}.sp-m.done .xp::before{content:'✓ '}
.spc.ready{border-color:var(--accent)}.spc.ready .spc-go{background:var(--accent);color:var(--accent-ink);animation:spPulse 1.6s ease-in-out infinite}
.sppill{flex:none;height:38px;display:flex;align-items:center;gap:6px;padding:0 10px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--text);font:inherit;font-weight:800;font-size:.85rem;cursor:pointer;position:relative}
.sppill .pp-bar{width:26px;height:5px;border-radius:5px;background:var(--panel2);overflow:hidden}.sppill .pp-bar i{display:block;height:100%;background:var(--accent)}
.sppill.ready{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);animation:spPulse 1.6s ease-in-out infinite}
@keyframes spPulse{0%,100%{box-shadow:0 0 0 0 rgba(47,212,141,.5)}50%{box-shadow:0 0 0 6px rgba(47,212,141,0)}}
@media (prefers-reduced-motion:reduce){.spc.ready .spc-go,.sppill.ready{animation:none}}
`;
  document.head.appendChild(css);

  // ---------- Rewards ----------
  const R = { headband: ['Headband', 'acc', '🎽'], popcorn: ['Popcorn', 'emote', '🍿'], hoops: ['Hoops', 'kit', '👕'], camo: ['Camo', 'kit', '👕'], shades: ['Shades', 'acc', '🕶️'],
    shush: ['Shush', 'cel', '🤫'], robot: ['Robot', 'cel', '🤖'], platinum: ['Platinum', 'hc', '🎨'], neon: ['Neon', 'kit', '👕'], silver: ['Silver', 'frame', '🖼️'],
    fire: ['Fire', 'frame', '🔥'], clown: ['Clown', 'emote', '🤡'], cool: ['Cool', 'emote', '😎'], chain: ['Gold chain', 'acc', '⛓️'], sash: ['Sash', 'kit', '👕'],
    lava: ['Lava', 'kit', '🌋'], goat: ['GOAT', 'emote', '🐐'], playmaker: ['Playmaker', 'badge', '🎯'], lightning: ['Lightning', 'cel', '⚡'], spiky: ['Spiky', 'hair', '💇'],
    galaxy: ['Galaxy', 'kit', '🌌'], goldfr: ['Gold frame', 'frame', '🖼️'], crown: ['Crown', 'acc', '👑'] };
  const FIELD = { kit: 'kp', hair: 'hs', hc: 'hc', acc: 'ac', frame: 'fr' };
  const gemN = r => typeof r === 'string' && r.startsWith('gem:') ? Number(r.slice(4)) || 0 : 0;
  function icon(r, size) {
    if (typeof r === 'number') return '🪙';
    if (gemN(r)) return '💎';
    const x = R[r] || [r, '', '🎁'], A = window.FLDAvatar, f = x[1] === 'acc' && A && A.slotOf ? A.slotOf(r) : FIELD[x[1]];
    if (f && A && A.svg && A.myLook) { try { return A.svg({ ...A.myLook(), [f]: r }, { size: size || 40, num: false }); } catch (e) {} }
    return x[2];
  }
  const label = r => typeof r === 'number' ? '<span data-noi18n>' + num(r) + '</span> ' + T('coins') : gemN(r) ? '<span data-noi18n>' + num(gemN(r)) + '</span> ' + T('gems') : E(T((R[r] || [r])[0]));

  let pass = null, ref = null, busy = false;
  function daysLeft(t) { return Math.max(1, Math.ceil((t - Date.now()) / 86400e3)); }
  function monthName(s) { try { return new Date(s + '-15T12:00:00Z').toLocaleString(document.documentElement.lang || 'fr', { month: 'long' }); } catch (e) { return s; } }
  function canTake(p) { return p ? p.tiers.filter(t => t.n <= p.tier && (!t.cf || (p.premium && !t.cp))).length : 0; }

  function drawPass() {
    const ov = document.getElementById('sp-ov'); if (!ov) { if (document.getElementById('sp-pass') && window.FLDAvatar) FLDAvatar.shopPaint(); return; }
    const b = ov.querySelector('.spp-body'), sc = b ? b.scrollTop : 0, p = pass;
    let html;
    if (!p) html = '<p class="muted" style="text-align:center">…</p>';
    else {
      const inTier = p.tier >= p.tiers.length ? p.tierXp : p.xp % p.tierXp, n = canTake(p), x = p.xpRules;
      html = `<div class="sp-top"><div class="sp-row"><span class="muted small"><span data-noi18n>${E(monthName(p.season))}</span> · <span data-noi18n>${daysLeft(p.ends)}</span> ${T('days left')}</span><span class="muted small" data-noi18n>${num(p.xp)} XP</span></div>
        <div class="sp-row"><b>${T('Tier')} <span data-noi18n>${p.tier}/${p.tiers.length}</span></b><span class="muted small" data-noi18n>${inTier}/${p.tierXp}</span></div>
        <div class="spp-bar"><span class="sp-fill" style="width:${Math.round(inTier / p.tierXp * 100)}%"></span></div>
        <div class="sp-xp"><span>${T('Online duel')} +${x.finish}</span><span>${T('Win')} +${x.win}</span>${x.firstWin ? `<span>${T('First win of the day')} +${x.firstWin}</span>` : ''}<span>${T('Daily bonus')} +${x.daily}</span><span>${T('Vs computer')} +${x.cpu}</span>${x.jugDay ? `<span>${T('Keep-ups')} ≤ +${x.jugDay}</span>` : ''}</div></div>
        ${missionsHtml(p.missions)}
        ${p.premium ? '' : `<div class="sp-unlock">${!window.NATIVE && (!window.FLDPayUI || FLDPayUI()) ? `<button class="btn ghost" id="sp-prem">⭐ ${T('Go premium')}</button>` : ''}<button class="btn" id="sp-gems">${T('Unlock this season')} · <span data-noi18n>💎 ${num(p.passGems || 300)}</span></button></div>`}
        <div class="sp-cols"><span></span><span>${T('Free')}</span><span>⭐ ${T('Premium')}</span></div>
        <div class="sp-list">${p.tiers.map(t => {
          const open = t.n <= p.tier;
          const cell = (r, done, prem) => `<div class="sp-c ${prem ? 'pr' : ''} ${done ? 'done' : open && (!prem || p.premium) ? 'go' : 'lock'}"><span class="ic">${icon(r)}</span><span>${label(r)}</span></div>`;
          return `<div class="sp-t ${open ? 'on' : ''}"><span class="sp-n" data-noi18n>${t.n}</span>${cell(t.f, t.cf, false)}${cell(t.p, t.cp, true)}</div>`;
        }).join('')}</div>
        ${n ? `<button class="btn sp-cta" id="sp-take" ${busy ? 'disabled' : ''}>🎁 ${T('Collect')} (<span data-noi18n>${n}</span>)</button>` : ''}`;
    }
    ov.innerHTML = `<div class="spp-hd">${from === 'shop' ? `<button class="sp-x" id="sp-close">‹ ${T('Shop')}</button><h2>${T('Season pass')}</h2>` : `<h2>${T('Season pass')}</h2><button class="sp-x" id="sp-close">${T('Close')}</button>`}</div><div class="spp-body">${html}</div>`;
    ov.querySelector('.spp-body').scrollTop = sc;
    ov.querySelector('#sp-close').onclick = closePass;
    const pr = ov.querySelector('#sp-prem'); if (pr) pr.onclick = () => { closePass(); if (window.FLDPremium) FLDPremium.open(); };
    const tk = ov.querySelector('#sp-take'); if (tk) tk.onclick = take;
    const gb = ov.querySelector('#sp-gems'); if (gb) gb.onclick = unlockGems;
  }
  // ---------- Shop > Pass tab: the season as a sideways track, free row on top, premium row below ----------
  let trackX = null;
  const passShow = k => (R[k] || [])[1] === 'acc' && window.FLDAvatar && FLDAvatar.slotOf ? FLDAvatar.slotOf(k) : FIELD[(R[k] || [])[1]];
  function passTab(el) {
    const p = pass;
    if (!p) { el.innerHTML = '<p class="muted" style="text-align:center;padding:40px 0">…</p>'; load(true).then(() => { if (el.isConnected && pass && window.FLDAvatar) FLDAvatar.shopPaint(); }); return; }
    const max = p.tier >= p.tiers.length, inTier = max ? p.tierXp : p.xp % p.tierXp, n = canTake(p), x = p.xpRules, A = window.FLDAvatar;
    const last = p.tiers[p.tiers.length - 1].p, f = passShow(last);
    let art = ''; try { art = A.svg({ ...A.myLook(), ...(f ? { [f]: last } : {}), st: 0 }, { size: 104, full: true }); } catch (e) {}
    const cell = (t, k) => {
      const r = t[k], done = k === 'f' ? t.cf : t.cp, open = t.n <= p.tier, can = open && !done && (k === 'f' || p.premium);
      return `<${can ? 'button data-take="1"' : 'div'} class="pt-c ${k === 'p' ? 'pr' : ''} ${done ? 'done' : can ? 'go' : 'lock'}"><span class="ic">${icon(r, 54)}</span><span class="lb">${label(r)}</span>${done ? '<em class="ok">✓</em>' : k === 'p' && !p.premium ? '<em class="lk">🔒</em>' : ''}${can ? `<em class="cl">${T('Claim')}</em>` : ''}</${can ? 'button' : 'div'}>`;
    };
    el.innerHTML = `<div class="pt-hero"><div class="pt-m"><span class="eyebrow">${T('Season pass')} · <span data-noi18n>${E(monthName(p.season))}</span></span>
        <b class="pt-tier">${T('Tier')} <span data-noi18n>${p.tier}<small>/${p.tiers.length}</small></span></b>
        <span class="spp-bar"><span class="sp-fill" style="width:${Math.round(inTier / p.tierXp * 100)}%"></span></span>
        <span class="small muted" data-noi18n>${max ? T('Pass complete') : `${p.tierXp - inTier} XP ${T('to tier')} ${p.tier + 1}`}</span>
        <span class="pt-time" data-noi18n>⏱ ${daysLeft(p.ends)} ${T('days left')}</span></div>
        <div class="pt-prize">${art}<span>${T('Tier')} <span data-noi18n>${p.tiers.length}</span> · ${label(last)}</span></div></div>
      ${n ? `<button class="btn pt-all" data-take="1" ${busy ? 'disabled' : ''}>${T('Claim')} <span data-noi18n>${n}</span> ${T(n > 1 ? 'rewards' : 'reward')}</button>` : ''}
      <div class="pt-wrap"><div class="pt-side"><span>${T('Free')}</span><i></i><span class="pr">⭐ ${T('Premium')}</span></div>
        <div class="pt-track" tabindex="0" aria-label="${E(T('Season pass'))}">${p.tiers.map(t => `<div class="pt-col ${t.n <= p.tier ? 'on' : ''} ${t.n === p.tier + 1 ? 'nx' : ''}">${cell(t, 'f')}<span class="pt-n" style="--w:${t.n <= p.tier ? 100 : t.n === p.tier + 1 ? Math.round(inTier / p.tierXp * 50) : 0}%"><b data-noi18n>${t.n}</b></span>${cell(t, 'p')}</div>`).join('')}</div></div>
      ${p.premium ? `<p class="pt-ok">⭐ ${T('Premium track unlocked')}</p>` : `<button class="btn gem pt-unlock" id="sp-gems">⭐ ${T('Unlock premium')} · <span data-noi18n>💎 ${num(p.passGems || 300)}</span></button>
        <p class="gm-note">${T('Gets you the whole premium row this season, including the tiers you already passed.')}</p>`}
      ${missionsHtml(p.missions)}
      <details class="sp-colld"><summary>${T('How to earn XP')}</summary><div class="sp-xp" style="margin-top:10px"><span>${T('Online duel')} +${x.finish}</span><span>${T('Win')} +${x.win}</span>${x.firstWin ? `<span>${T('First win of the day')} +${x.firstWin}</span>` : ''}<span>${T('Daily bonus')} +${x.daily}</span><span>${T('Vs computer')} +${x.cpu}</span>${x.jugDay ? `<span>${T('Keep-ups')} ≤ +${x.jugDay}</span>` : ''}</div></details>`;
    const tr = el.querySelector('.pt-track');
    const at = tr.children[Math.max(0, p.tier - 1)];
    tr.scrollLeft = trackX != null ? trackX : Math.max(0, at.offsetLeft - tr.offsetLeft - 8);
    tr.onscroll = () => { trackX = tr.scrollLeft; };
    el.querySelectorAll('[data-take]').forEach(b => b.onclick = take);
    const gb = el.querySelector('#sp-gems'); if (gb) gb.onclick = unlockGems;
  }
  // Weekly missions (Dec 20): 4 missions, same every week, XP paid as soon as one is done
  const MS = { play: 'Play 3 online duels', win: 'Win 2 online duels', cpu: 'Finish 2 duels against the computer', jug: 'Do 25 keep-ups in one run' };
  function missionsHtml(m) {
    if (!m || !m.list) return '';
    return `<div class="sp-ms"><h3><span>${T('Weekly missions')}</span><span class="muted small" data-noi18n>${daysLeft(m.ends) > 1 ? daysLeft(m.ends) + ' ' + T('days left') : T('Last day')}</span></h3>
      ${m.list.map(x => `<div class="sp-m ${x.done ? 'done' : ''}"><span>${T(MS[x.id] || x.id)}</span><span class="xp" data-noi18n>+${x.xp} XP</span>
        <span class="spp-bar"><span class="sp-fill" style="width:${Math.round(x.have / x.n * 100)}%"></span></span></div>`).join('')}</div>`;
  }
  // Premium track for this season with gems (Dec 7): first tap asks, second tap pays
  let gemArm = 0;
  async function unlockGems() {
    const gb = document.getElementById('sp-gems'); if (!gb || busy) return;
    if (Date.now() - gemArm > 4000) { gemArm = Date.now(); gb.innerHTML = T('Tap again to confirm') + ` · <span data-noi18n>💎 ${num(pass.passGems || 300)}</span>`; buzz(8); return; }
    gemArm = 0; busy = true;
    try {
      const b = await shop({ action: 'passgems' }); pass = b.pass; ref = b.ref; remember(pass);
      toast('⭐ ' + T('Premium track unlocked')); if (APP().sfx) try { APP().sfx('win'); } catch (e) {}
      if (window.FLDAvatar && FLDAvatar.refresh) FLDAvatar.refresh();
    } catch (e) {
      toast(e.message);
      if (/gems/i.test(e.message) && window.FLDAvatar) { closePass(); FLDAvatar.toShop('gems'); busy = false; return; }
    }
    busy = false; drawPass();
  }
  async function take() {
    if (busy) return; busy = true; drawPass(); buzz(15);
    try {
      const b = await shop({ action: 'claim' }); pass = b.pass; ref = b.ref; remember(pass);
      const coins = (b.got || []).reduce((s, g) => s + (g.coins || 0), 0), gems = (b.got || []).reduce((s, g) => s + (g.gems || 0), 0), items = (b.got || []).filter(g => g.item).length;
      toast('🎁 ' + [coins ? '+' + num(coins) + ' 🪙' : '', gems ? '+' + num(gems) + ' 💎' : '', items ? '+' + items + ' ' + T('new looks') : ''].filter(Boolean).join(' · '));
      if (APP().sfx) try { APP().sfx('win'); } catch (e) {}
      if (window.FLDAvatar && FLDAvatar.refresh) FLDAvatar.refresh();
    } catch (e) { toast(e.message); }
    busy = false; drawPass();
  }
  let from = ''; // 'shop' when opened from the Shop tab: the header then has a "‹ Shop" button instead of Close
  function openPass(src) {
    if (!isIn()) { if (APP().needAccount) APP().needAccount(openPass); return; }
    buzz(8); trackX = null; if (window.FLDAvatar) { FLDAvatar.toShop('pass'); load(true); }
    return;
    from = src === 'shop' ? src : '';
    if (!isIn()) { if (APP().needAccount) APP().needAccount(openPass); return; }
    closePass(); buzz(8);
    const ov = document.createElement('div'); ov.className = 'sp-ov'; ov.id = 'sp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Season pass');
    document.body.appendChild(ov); drawPass();
    shop({ action: 'pass' }).then(b => {
      pass = b.pass; ref = b.ref; remember(pass); loadedAt = Date.now(); drawPass();
      // Start at the current tier
      const row = ov.querySelectorAll('.sp-t')[Math.max(0, pass.tier - 2)], body = ov.querySelector('.spp-body');
      if (row && body && pass.tier > 6) body.scrollTop = row.offsetTop - body.offsetTop - 8;
    }).catch(e => { toast(e.message); });
  }
  function closePass() { const o = document.getElementById('sp-ov'); if (o) o.remove(); paint(true); }


  // ---------- Entry points: Profile card + home pill (Dec 7) ----------
  // A small summary is kept on the phone so both draw at once; the server is asked again at most once a minute.
  let loadedAt = 0, loading = null;
  function remember(p) {
    if (!p) return;
    const inTier = p.tier >= p.tiers.length ? p.tierXp : p.xp % p.tierXp;
    LS.set('fld.sp', { season: p.season, tier: p.tier, of: p.tiers.length, inTier, tierXp: p.tierXp, ready: canTake(p), ends: p.ends, prem: !!p.premium });
  }
  function sum() { const s = LS.get('fld.sp', null); return s && s.ends > Date.now() ? s : null; }
  // Free daily pack on home (Dec 20): ready = open it now, else a countdown to the next one (Paris midnight)
  let fp = LS.get('fld.fpk', null), fpT = null;
  function fpPaint() {
    const el = document.getElementById('fpk');
    if (!el || !isIn() || !fp) { if (el) el.innerHTML = ''; if (!el && fpT) { clearInterval(fpT); fpT = null; } return; }
    const ready = fp.ready || Date.now() >= fp.next, left = Math.max(0, fp.next - Date.now());
    const hms = [Math.floor(left / 3600e3), Math.floor(left / 60e3) % 60, Math.floor(left / 1e3) % 60].map(n => String(n).padStart(2, '0')).join(':');
    const b = el.querySelector('.fpk');
    if (b && b.classList.contains('ready') === ready) { if (!ready) b.querySelector('.fpk-go').textContent = hms; return; }
    el.innerHTML = `<button class="fpk ${ready ? 'ready' : ''}" id="fpk-open"><span class="fpk-ic">🎁</span><b>${T(ready ? 'Free pack ready' : 'Next free pack')}</b><span class="fpk-go" data-noi18n>${ready ? E(T('Open')) : hms}</span></button>`;
    el.querySelector('#fpk-open').onclick = () => { buzz(10); loadedAt = 0; if (window.FLDAvatar) FLDAvatar.toShop('packs'); };
    if (ready && Date.now() >= fp.next && !fp.ready) { fp.ready = true; }
  }
  function fpStart() { fpPaint(); if (!fpT) fpT = setInterval(fpPaint, 1000); }
  function load(force) {
    if (!isIn()) return Promise.resolve();
    if (loading) return loading;
    if (!force && Date.now() - loadedAt < 60e3) return Promise.resolve();
    loadedAt = Date.now();
    loading = shop({ action: 'pass' }).then(b => { pass = b.pass; ref = b.ref; remember(pass); if (b.freePack) { fp = b.freePack; LS.set('fld.fpk', fp); } paint(true); }).catch(() => {}).finally(() => { loading = null; });
    return loading;
  }
  function paint(noLoad) {
    const s = sum(), on = isIn();
    const c = document.getElementById('spcard');
    if (c) {
      if (!on) c.innerHTML = '';
      else {
        const pct = s ? Math.round(s.inTier / s.tierXp * 100) : 0;
        c.innerHTML = `<button class="spc ${s && s.ready ? 'ready' : ''}" id="spc-open"><span class="spc-ic">🎟️</span><span class="spc-m">
          <span class="sp-row"><span class="eyebrow">${T('Season pass')}</span><span class="muted small" data-noi18n>${s ? s.inTier + '/' + s.tierXp + ' XP' : ''}</span></span>
          <span class="sp-row"><b>${T('Tier')} <span data-noi18n>${s ? s.tier + '/' + s.of : '…'}</span></b></span>
          <span class="spp-bar"><span class="sp-fill" style="width:${pct}%"></span></span></span>
          <span class="spc-go">${s && s.ready ? '🎁 <span data-noi18n>' + s.ready + '</span>' : T('Open')}</span></button>`;
        c.querySelector('#spc-open').onclick = openPass;
      }
    }
    const h = document.getElementById('sppill');
    if (h) {
      if (!on || !s) h.hidden = true;
      else {
        h.hidden = false; h.className = 'sppill' + (s.ready ? ' ready' : '');
        h.setAttribute('aria-label', T(s.ready ? 'Reward ready' : 'Season pass'));
        h.innerHTML = s.ready ? `🎁 <span data-noi18n>${s.ready}</span>` : `🎟️ <span data-noi18n>${s.tier}</span><span class="pp-bar"><i style="width:${Math.round(s.inTier / s.tierXp * 100)}%"></i></span>`;
        h.onclick = openPass;
      }
    }
    if (document.getElementById('fpk')) fpStart();
    if (!noLoad && (c || h || document.getElementById('fpk'))) load();
  }

  // ---------- Invite friends ----------
  function inviteUrl() { return location.origin + '/#ref-' + (me() || {}).id; }
  async function share() {
    const url = inviteUrl(), msg = T('Join me on Football Live Duel: we both get 500 coins after your first online duel ⚽') + ' ' + url;
    buzz(8);
    if (window.NATIVE) { try { await NATIVE.share({ text: msg }); } catch (e) {} return; }
    try { if (navigator.share) { await navigator.share({ text: msg }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(msg); toast(T('Invite copied')); } catch (e) { toast(url); }
  }
  function drawRef() {
    const sh = document.getElementById('rf-sheet'); if (!sh) return;
    sh.innerHTML = `<div class="hd">${from === 'shop' ? `<button class="x" data-close="1">‹ ${T('Shop')}</button><h3 style="flex:1;margin-left:10px">${T('Invite friends')}</h3>` : `<h3>${T('Invite friends')}</h3><button class="x" data-close="1">${T('Close')}</button>`}</div>
      <p class="rf-big">+500 🪙</p><p class="small muted" style="text-align:center;margin:0">${T('For you and your friend, after their first online duel.')}</p>
      <div class="rf-link"><input readonly value="${E(inviteUrl())}" data-noi18n aria-label="Link"><button class="btn" id="rf-share">${T('Share')}</button></div>
      <div class="rf-stats"><div><b data-noi18n>${ref ? ref.invited : '…'}</b><span class="small muted">${T('Invited')}</span></div><div><b data-noi18n>${ref ? num(ref.paid * ref.n) : '…'}</b><span class="small muted">${T('Coins won')}</span></div></div>`;
    sh.querySelector('[data-close]').onclick = closeRef;
    sh.querySelector('#rf-share').onclick = share;
  }
  function openRef(src) {
    from = src === 'shop' ? src : '';
    if (!isIn()) { if (APP().needAccount) APP().needAccount(openRef); return; }
    closeRef(); buzz(8);
    const sc = document.createElement('div'); sc.id = 'rf-scrim'; sc.className = 'scrim'; sc.onclick = closeRef;
    const sh = document.createElement('div'); sh.id = 'rf-sheet'; sh.className = 'sheet'; sh.setAttribute('role', 'dialog');
    document.body.append(sc, sh); drawRef();
    shop({ action: 'pass' }).then(b => { pass = b.pass; ref = b.ref; drawRef(); }).catch(() => {});
  }
  function closeRef() { document.getElementById('rf-sheet')?.remove(); document.getElementById('rf-scrim')?.remove(); }

  // ---------- Lineup alert ----------
  let follows = new Set(LS.get('fld.lu', []).map(String)), followsAt = 0;
  async function pushApi(body) {
    const m = me() || {};
    const r = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: m.id, token: m.token, ...body }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok || b.error) throw new Error(b.error || 'Something went wrong.');
    if (b.follows) { follows = new Set(b.follows.map(String)); LS.set('fld.lu', [...follows]); }
    return b;
  }
  function loadFollows() { if (!isIn() || Date.now() - followsAt < 60e3) return; followsAt = Date.now(); pushApi({ action: 'follows' }).catch(() => {}); }
  // The bell button for the "not open yet" sheet. f = the app's fixture {apiId, kickoff}, title = "Home – Away"
  function bell(f) {
    if (!f || !f.apiId || !Date.parse(f.kickoff || '')) return '';
    loadFollows();
    const on = follows.has(String(f.apiId));
    return `<button class="btn ghost lu-bell" id="lu-bell" aria-pressed="${on}">${on ? '🔔 ' + T('Lineup alert on') : '🔕 ' + T('Alert me when lineups are out')}</button>`;
  }
  function bindBell(f, title) {
    const b = document.getElementById('lu-bell'); if (!b) return;
    b.onclick = () => {
      const go = async () => {
        const id = String(f.apiId), on = !follows.has(id);
        buzz(10); if (on) follows.add(id); else follows.delete(id); LS.set('fld.lu', [...follows]);
        b.setAttribute('aria-pressed', on); b.textContent = on ? '🔔 ' + T('Lineup alert on') : '🔕 ' + T('Alert me when lineups are out');
        if (on && window.NATIVE && NATIVE.pushSetup) { try { NATIVE.pushSetup(true); } catch (e) {} }
        try { await pushApi({ action: 'follow', fx: id, ko: Date.parse(f.kickoff), title, on }); } catch (e) { toast(e.message); }
      };
      if (!isIn()) { if (APP().needAccount) APP().needAccount(go); return; }
      go();
    };
  }

  // A finished duel against the computer on a real match: a little season XP and half the points in coins (the server allows 2 a day)
  function cpuDone(pts, fx) { if (!isIn()) return Promise.resolve(null); return shop({ action: 'cpuxp', pts, fx }).then(r => { loadedAt = 0; return r; }).catch(() => null); }
  // After a sign-in created a new account through a friend's link
  function signedIn(b) { LS.del('fld.ref'); LS.del('fld.sp'); loadedAt = 0; if (b && b.refBy != null) toast('🎁 ' + T('Play your first online duel: you and your friend get 500 coins')); }

  window.FLDSeason = { passTab, ready: () => (sum() || {}).ready || 0, openPass, openRef, bell, bindBell, cpuDone, refId, signedIn, paint, load };
})();
