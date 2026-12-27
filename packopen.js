// Pack opening (Dec 27, Lukas): the pack floats, you swipe across the top to tear it, then the cards come one by one,
// the best one last, with sparks that get stronger with the rarity. Used by avatar.js (openPack and welcomePack).
// Kept light: only transforms and opacity move, one small canvas for the sparks that stops as soon as they are gone.
(() => {
  'use strict';
  const T = s => window.FLDSettings ? FLDSettings.t(s) : s;
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const sfx = (n, v) => { try { FLDSettings.sfx(n, v); } catch (e) {} };
  const buzz = p => { try { FLDApp.buzz(p); } catch (e) {} };
  const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; return d; };
  // Moves an element and answers when it is there. With "reduce motion" on, it jumps to the end.
  const move = (e, frames, ms, o) => {
    if (!e.animate) { Object.assign(e.style, frames[frames.length - 1]); return Promise.resolve(); }
    const t = calm() ? 1 : ms; e.animate(frames, { duration: t, fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)', ...o }); return wait(t + (!calm() && o && o.delay || 0));
  };

  const css = `
.po{position:relative;width:100%;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;cursor:pointer;outline:0}
.pko.po-on{padding:0;gap:0;overflow:hidden}
.po-pack{position:relative;width:min(62vw,250px,38vh);aspect-ratio:27/40;flex:none;touch-action:none;cursor:pointer;outline:0;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.po-pack:focus-visible{outline:3px solid #fff;outline-offset:10px;border-radius:12px}
.po-fl{position:absolute;inset:0;animation:pofl 3.6s ease-in-out infinite}
@keyframes pofl{0%,100%{transform:translateY(5px) rotate(-1deg)}50%{transform:translateY(-7px) rotate(1deg)}}
.po-half{position:absolute;inset:0;background:var(--pk) center/100% 100% no-repeat;will-change:transform}
.po-seam{position:absolute;left:0;width:100%;top:12.25%;height:0;transform:rotate(-3.8deg);z-index:3;pointer-events:none}
.po-line{position:absolute;left:0;right:0;top:-2px;height:4px;border-radius:4px;background:#fff;box-shadow:0 0 12px 3px rgba(170,205,255,.9);transform:scaleX(0)}
.po-head{position:absolute;left:-34px;top:-34px;width:68px;height:68px;background:radial-gradient(closest-side,#fff,rgba(170,205,255,.55) 35%,transparent);opacity:0}
.po-guide{position:absolute;left:-9%;right:-9%;top:0;transition:opacity .15s}
.po-cut{position:absolute;left:0;right:0;top:-7px;height:14px;border-radius:9px;background:#07103f;box-shadow:0 0 0 2px rgba(255,255,255,.25)}
.po-cut:before{content:"";position:absolute;left:9px;right:9px;top:5px;height:4px;background:repeating-linear-gradient(90deg,#fff 0 11px,transparent 11px 19px)}
.po-go{position:absolute;left:9px;right:9px;top:-2.5px;height:5px;border-radius:5px;background:#5fe07a;transform-origin:0 50%;transform:scaleX(0);animation:pogo 2.1s cubic-bezier(.45,.05,.4,1) infinite}
.po-hand{position:absolute;left:0;top:-8px;width:100%;animation:pohd 2.1s cubic-bezier(.45,.05,.4,1) infinite}
.po-hand svg{display:block;width:62px;height:62px;margin-left:-14px;overflow:visible;transform:rotate(-8deg)}
@keyframes pogo{0%,12%{transform:scaleX(0);opacity:1}72%{transform:scaleX(1);opacity:1}88%,100%{transform:scaleX(1);opacity:0}}
@keyframes pohd{0%{transform:translateX(0) translateY(8px);opacity:0}12%{transform:none;opacity:1}72%{transform:translateX(94%);opacity:1}88%,100%{transform:translateX(94%) translateY(8px);opacity:0}}
.po-pack.busy .po-guide{opacity:0}.po-pack.torn .po-fl{animation:none}
.po-flash{position:absolute;left:50%;top:50%;width:120vw;height:120vw;max-width:620px;max-height:620px;margin:0;translate:-50% -50%;background:radial-gradient(closest-side,#fff,var(--rc,#9cc2ff) 28%,transparent);opacity:0;pointer-events:none}
.po-how{margin:0 0 30px;min-height:1.2em;font-family:var(--display);font-size:1.5rem;font-weight:800;color:#fff;text-align:center;padding:0 20px}
.po-tip{margin:26px 0 0;min-height:1.4em;font-weight:700;font-size:1rem;color:#dce5ff;text-align:center}
.po-n{position:absolute;top:calc(max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)) + 18px);left:0;right:0;text-align:center;font-weight:800;color:#dce5ff;font-variant-numeric:tabular-nums}
.po-skip{position:absolute;right:16px;bottom:calc(max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)) + 18px);z-index:6;border:0;border-radius:999px;padding:12px 20px;background:#1d3399;color:#f3f6ff;font:inherit;font-weight:800;font-size:.95rem;cursor:pointer}
.po-deck{position:relative;width:min(68vw,272px,40vh);aspect-ratio:5/7;flex:none}
.po-deck>i{position:absolute;inset:0;border-radius:22px;background:url(/icon.svg) center/38% no-repeat,linear-gradient(165deg,#2546c4,#0d1c70);border:3px solid #6f8bee;box-sizing:border-box;box-shadow:0 4px 12px rgba(0,3,30,.45);transition:transform .22s}
.po-deck>i:nth-last-of-type(1){transform:translate(11px,9px) rotate(3deg)}.po-deck>i:nth-last-of-type(2){transform:translate(21px,17px) rotate(6deg)}.po-deck>i:nth-last-of-type(3){transform:translate(30px,24px) rotate(9deg)}
.po-card .po-ty{position:absolute;top:12px;left:12px;background:rgba(3,8,40,.42);color:#fff;border-radius:999px;padding:3px 11px;font-size:.78rem;font-weight:800}
.po-next{position:absolute;z-index:5;left:58%;top:62%;pointer-events:none;opacity:0;animation:ponx 1.9s .5s cubic-bezier(.45,.05,.4,1) infinite}.po-next svg{display:block;width:62px;height:62px;overflow:visible}
@keyframes ponx{0%{transform:translateX(20px);opacity:0}15%{opacity:1}65%{transform:translateX(-150px) rotate(-10deg);opacity:1}82%,100%{transform:translateX(-150px) rotate(-10deg);opacity:0}}
.po-card{position:absolute;inset:0;z-index:2;box-sizing:border-box;border-radius:22px;border:3px solid var(--rc);background:linear-gradient(165deg,var(--c1),var(--c2));color:#fff;overflow:hidden;will-change:transform}
.po-card.r0{--c1:#4c5f95;--c2:#1c2a63}.po-card.r1{--c1:#2f6bf0;--c2:#12267f}.po-card.r2{--c1:#9a45ea;--c2:#33157d}.po-card.r3{--c1:#f0ad12;--c2:#7b3d05}
.po-face{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:8% 7%;box-sizing:border-box;text-align:center}
.po-art{flex:1;min-height:0;width:100%;display:grid;place-items:center}
.po-pic{width:190px;height:170px;display:flex;align-items:center;justify-content:center;flex:none}
.po-pic .em{font-size:5.6rem;line-height:1}.po-pic img{max-width:100%;max-height:100%;opacity:1}.po-pic svg{max-width:none;opacity:1}.po-pic .lk-cel{margin:0}.po-pic .lk-chest{width:150px;height:150px}
.po-art .lkobj{transform:scale(1.35)}
.po-face b{font-size:1.3rem;line-height:1.15;font-weight:800}
.po-face .rr{margin-top:6px;font-weight:800;font-size:.9rem;color:#fff}
.po-face .dp{margin-top:4px;font-weight:700;font-size:.85rem;color:#fff}
.po-face .nw{position:absolute;top:12px;right:12px;background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:3px 11px;font-size:.78rem;font-weight:900}
.po-card.po-dn{background:linear-gradient(165deg,#2546c4,#0d1c70)}.po-card.po-dn .po-face,.po-card.po-dn .po-shine{visibility:hidden}
.po-card.po-dn:before{content:"";position:absolute;inset:0;background:url(/icon.svg) center/38% no-repeat;opacity:.9}
.po-card.po-dn:not(.po-tr){border-color:#6f8bee}
.po-shine{position:absolute;top:-20%;left:0;width:45%;height:140%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);transform:translateX(-160%) rotate(18deg);pointer-events:none}
.po-rays{position:absolute;left:50%;top:50%;width:640px;height:640px;margin:-320px 0 0 -320px;opacity:0;transition:opacity .35s;pointer-events:none}
.po-rays>i{position:absolute;inset:0;background:repeating-conic-gradient(var(--rc) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(closest-side,#000 25%,transparent);mask:radial-gradient(closest-side,#000 25%,transparent);animation:pory 26s linear infinite}
@keyframes pory{to{transform:rotate(360deg)}}
.po-rays.r2{opacity:.3}.po-rays.r3{opacity:.55}
.po-ring{position:absolute;left:50%;top:50%;width:300px;height:300px;margin:-150px 0 0 -150px;border-radius:50%;border:5px solid var(--rc);box-sizing:border-box;opacity:0;pointer-events:none}
.po-sp{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4}
.pko .pkc .po-pic{transform-origin:50% 50%;transform:scale(.46);margin:-46px -51px}
.pko-cards.many .pkc .po-pic{transform:scale(.3);margin:-60px -66px}
.pko-cards.many .pkc .po-pic .em{font-size:5.6rem}.pko-cards.many .pkc .po-pic svg{max-width:none;max-height:none}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- Sparks ----------
  // One canvas per opening. burst(level): 0 common = a few pale dots, 1 rare = blue shards, 2 epic = more, with stars, 3 legendary = the most, in 2 waves.
  const HUE = [['#dfe6f5', '#ffffff'], ['#6fa5ff', '#d5e5ff', '#ffffff'], ['#c77dff', '#ff8be4', '#f3dcff'], ['#ffd24a', '#fff3c0', '#ff9d2e', '#ffffff']];
  const COUNT = [12, 30, 52, 80], SPEED = [190, 360, 500, 640], SIZE = [4, 7, 9, 11];
  function sparks(host) {
    let c = null, g, raf = 0, last = 0, P = [], W, H; const R = Math.random;
    const size = () => {
      if (!c) { c = document.createElement('canvas'); c.className = 'po-sp'; c.setAttribute('aria-hidden', 'true'); host.appendChild(c); g = c.getContext('2d'); }
      const k = Math.min(2, devicePixelRatio || 1); W = host.clientWidth; H = host.clientHeight;
      if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); g.setTransform(k, 0, 0, k, 0, 0); }
    };
    const step = now => {
      raf = 0; if (!c.isConnected) return; const dt = Math.min(.034, (now - last) / 1000 || .016); last = now; g.clearRect(0, 0, W, H);
      P = P.filter(p => (p.t += dt) < p.life);
      for (const p of P) {
        if (p.t < 0) continue;
        const d = Math.exp(-2.6 * dt); p.vx *= d; p.vy = p.vy * d + 210 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        const q = p.t / p.life, s = p.s * (q < .15 ? q / .15 : 1 - (q - .15) / .85);
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.beginPath();
        if (p.k === 0) g.arc(0, 0, s * .5, 0, 6.3);                                                        // dot
        else if (p.k === 1) { g.moveTo(0, -s * 1.5); g.lineTo(s * .5, 0); g.lineTo(0, s); g.lineTo(-s * .4, 0); } // piece of foil
        else for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .32 : s * 1.5, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } // star
        g.fill(); g.restore();
      }
      if (P.length) raf = requestAnimationFrame(step); else g.clearRect(0, 0, W, H);
    };
    const run = () => { if (!raf && P.length) { last = performance.now(); raf = requestAnimationFrame(step); } };
    const add = (x, y, n, lv, sp, late) => {
      if (calm()) return; size();
      for (let i = 0; i < n && P.length < 170; i++) {
        const a = R() * 6.283, v = sp * (.35 + R() * .85);
        P.push({ x: x + Math.cos(a) * 40 * (lv ? 1 : .6), y: y + Math.sin(a) * 50 * (lv ? 1 : .6), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a: R() * 6.3, va: R() * 10 - 5, s: SIZE[lv] * (.5 + R() * .8),
          c: HUE[lv][R() * HUE[lv].length | 0], k: lv === 0 ? 0 : lv === 1 ? 1 : R() < .35 ? 2 : 1, t: -(late || 0), life: .7 + R() * (.5 + lv * .3) });
      }
      run();
    };
    return {
      burst(lv) { size(); const x = W / 2, y = H / 2; add(x, y, COUNT[lv], lv, SPEED[lv]); if (lv === 3) add(x, y, 60, 3, 420, .4); },
      trail(cx, cy) { const r = host.getBoundingClientRect(); if (P.length < 60) { size(); add(cx - r.left, cy - r.top, 2, 0, 130); } }
    };
  }

  // ---------- The pack you tear ----------
  // Torn along a line under the crimped top edge (the packs lean a little, so does the line). Any swipe or tap on o.area (default: the pack) opens it: the finger only leads the light.
  const HAND = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 6.5a3.7 3.7 0 0 1 7.4 0V21l1.2-.1c.3-2 2-3.1 3.7-2.8 1.500.3 2.500 1.400 2.700 2.800 2.500-1.100 5.200.2 5.700 2.800 2.700-.5 4.800 1.300 4.800 4V33c0 7-4.600 12-11.500 12h-3.200c-4 0-7-1.700-9.200-5L9 28.800c-1.200-1.900-.7-4 .9-5 1.700-1 3.600-.6 5.100 1.100z" fill="#fff" stroke="#07103f" stroke-width="2.600" stroke-linejoin="round"/><path d="M23.600 22v6M30 22v6M35.700 24.500V29" stroke="#07103f" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
  const LINE = [14.5, 10], JAG = Array.from({ length: 23 }, (_, i) => [i / 22 * 100, LINE[0] + (LINE[1] - LINE[0]) * i / 22 + (i % 2 ? .55 : -.55) + Math.sin(i * 2.3) * .3]);
  const pt = (p, dy) => `${p[0].toFixed(2)}% ${(p[1] + (dy || 0)).toFixed(2)}%`;
  const LOW = `polygon(${JAG.map(p => pt(p)).join(',')},100% 100%,0 100%)`, TOP = `polygon(0 0,100% 0,${JAG.slice().reverse().map(p => pt(p, .3)).join(',')})`;
  // o = { pic, ready: promise the opening waits for (the server's answer), area, color: x => colour of the light once it is known, trail(x, y) }
  // -> { el, open(), torn: promise, low: the bottom half }
  function pack(o) {
    const e = el('po-pack', `<div class="po-fl"><div class="po-half lo" style="clip-path:${LOW};-webkit-clip-path:${LOW}"></div><div class="po-half hi" style="clip-path:${TOP};-webkit-clip-path:${TOP}"></div>
      <div class="po-seam"><div class="po-line"></div><div class="po-head"></div><div class="po-guide"><div class="po-cut"></div><div class="po-go"></div><div class="po-hand">${HAND}</div></div></div></div>`);
    e.style.setProperty('--pk', `url(${o.pic})`); e.setAttribute('role', 'button'); e.tabIndex = 0; e.setAttribute('aria-label', T('Open'));
    const hi = e.querySelector('.hi'), low = e.querySelector('.lo'), line = e.querySelector('.po-line'), head = e.querySelector('.po-head');
    let x0 = null, dir = 1, p = 0, tick = 0, state = '', dragged = false, raf = 0, done; const torn = new Promise(r => { done = r; });
    const show = v => {
      p = Math.max(0, Math.min(1, v)); const w = e.clientWidth;
      line.style.transformOrigin = dir > 0 ? '0 50%' : '100% 50%'; line.style.transform = `scaleX(${p})`;
      head.style.opacity = p > 0 && p < 1 ? 1 : 0; head.style.transform = `translateX(${dir > 0 ? p * w : (1 - p) * w}px)`;
      hi.style.transformOrigin = dir > 0 ? '100% 12%' : '0 12%'; hi.style.transform = `rotate(${dir * p * 5}deg) translateY(${-p * 3}px)`;
      const k = Math.floor(p * 9); if (k > tick) { buzz(6); sfx('rip'); const r = head.getBoundingClientRect(); if (o.trail && p < 1) o.trail(r.left + 34, r.top + 34); } tick = k;
    };
    const glide = (to, ms) => new Promise(ok => {
      cancelAnimationFrame(raf); const from = p, t0 = performance.now(); if (calm()) { show(to); return ok(); }
      const f = now => { const q = Math.min(1, Math.max(0, now - t0) / ms); show(from + (to - from) * (1 - (1 - q) * (1 - q))); if (q < 1) raf = requestAnimationFrame(f); else ok(); }; raf = requestAnimationFrame(f);
    });
    async function open() {
      if (state) return; state = 'open'; e.classList.add('busy');
      await glide(1, 90 + 420 * (1 - p));
      const r = await o.ready; if (!e.isConnected) return;
      e.classList.add('torn'); if (o.color) { const c = o.color(r); if (c) line.style.background = c; }
      sfx('tear'); buzz([15, 30, 45]);
      line.animate && line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' });
      done(r);
      move(hi, [{ transform: hi.style.transform, opacity: 1 }, { transform: `translate(${dir * 70}%,-75%) rotate(${dir * 48}deg)`, opacity: 0 }], 520, { easing: 'cubic-bezier(.3,.5,.6,1)' });
    }
    const A = o.area || e, btn = ev => ev.target.closest && ev.target.closest('button'); let y0 = 0;
    A.addEventListener('pointerdown', ev => { if (state || x0 != null || btn(ev)) return; x0 = ev.clientX; y0 = ev.clientY; dragged = false; try { A.setPointerCapture(ev.pointerId); } catch (x) {} });
    A.addEventListener('pointermove', ev => {
      if (state || x0 == null) return; const dx = ev.clientX - x0, dy = ev.clientY - y0, d = Math.max(Math.abs(dx), Math.abs(dy)); if (!dragged && d < 8) return;
      if (!dragged) { dragged = true; dir = dx < 0 && Math.abs(dx) >= Math.abs(dy) ? -1 : 1; tick = 0; e.classList.add('busy'); }
      show(d / (e.clientWidth * .6)); if (p >= .97) { x0 = null; open(); }
    });
    const up = () => { if (x0 == null) return; x0 = null; if (dragged) open(); };
    A.addEventListener('pointerup', up); A.addEventListener('pointercancel', up);
    A.addEventListener('click', ev => { if (!btn(ev)) open(); });
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
    return { el: e, low, torn, open };
  }

  // ---------- The whole opening ----------
  // o = { pic, n: how many packs, got: promise of the cards [{ lv: 0-3, color, art, type, name, rar, isNew, dup }] in the order they are shown }
  // Fills ov and answers when the last card was tapped, or right after "Skip". Throws what got throws.
  async function run(ov, o) {
    ov.classList.add('po-on');
    const st = el('po', `<div class="po-flash"></div>`), sp = sparks(st), skip = document.createElement('button');
    skip.className = 'po-skip'; skip.textContent = T('Skip');
    const top = el('po-n'), tip = el('po-tip'); tip.textContent = T('or tap the pack'); const how = el('po-how'); how.textContent = T('Swipe here to open'); top.dataset.noi18n = ''; if (o.n > 1) top.textContent = '×' + o.n;
    let over = false, quit; const skipped = new Promise(r => { quit = r; });
    skip.onclick = ev => { ev.stopPropagation(); over = true; skip.disabled = true; quit(); };
    const best = l => l.reduce((a, b) => b.lv > a.lv ? b : a), pk = pack({ pic: o.pic, ready: o.got, color: l => best(l).color, trail: sp.trail, area: st });
    pk.torn.then(() => { how.style.visibility = 'hidden'; });
    st.append(how, pk.el, tip, top); ov.append(st, skip);
    move(pk.el, [{ transform: 'translateY(60px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480, { easing: 'cubic-bezier(.2,1.3,.4,1)' });
    const fail = new Promise((_, ko) => o.got.catch(ko)), flash = st.querySelector('.po-flash');
    const light = (color, max, ms) => { st.style.setProperty('--rc', color); return move(flash, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.8)', opacity: max, offset: .25 }, { transform: 'scale(1.1)', opacity: 0 }], ms); };

    const show = async () => {
      const L = await pk.torn; if (over) return;
      tip.textContent = ''; const lead = best(L); light(lead.color, .35 + lead.lv * .15, 700);
      const deck = el('po-deck'), rays = el('po-rays', '<i></i>'); let next = null, free = false;
      const f = pk.el.getBoundingClientRect(), s = st.getBoundingClientRect(); pk.el.style.cssText += `;position:absolute;z-index:3;left:${f.left - s.left}px;top:${f.top - s.top}px`;
      how.remove(); st.insertBefore(rays, flash); st.insertBefore(deck, tip);
      const card = i => {
        const x = L[i], c = el(`po-card r${x.lv} po-dn`, `<div class="po-face"><span class="po-ty">${x.type}</span>${x.isNew ? `<span class="nw">${T('New')}</span>` : ''}<div class="po-art">${x.art()}</div><b>${x.name}</b><span class="rr">${x.rar}</span>${x.dup ? `<span class="dp" data-noi18n>${x.dup}</span>` : ''}</div><div class="po-shine"></div>`);
        c.style.setProperty('--rc', x.color); return c;
      };
      const under = i => { deck.querySelectorAll('i').forEach(b => b.remove()); for (let k = Math.min(3, L.length - 1 - i); k > 0; k--) deck.prepend(document.createElement('i')); };
      const reveal = async (c, x) => {
        st.style.setProperty('--rc', x.color);
        const turn = async (a, b) => { // every card comes face down, so the stack never tells what is next
          await move(c, [{ transform: 'rotateY(0) scale(1.03)' }, { transform: 'rotateY(90deg) scale(1.06)' }], a, { easing: 'ease-in' }); if (over) return;
          c.classList.remove('po-dn'); move(c, [{ transform: 'rotateY(-90deg) scale(1.06)' }, { transform: 'none' }], b, { easing: 'cubic-bezier(.2,1.5,.4,1)' });
        };
        if (x.lv < 2) { await turn(100, 240); if (over) return; }
        else { // Epic and legendary tremble first, with their colour around
          c.classList.add('po-tr'); const j = x.lv === 3 ? 9 : 5, f = []; for (let k = 0; k <= j; k++) f.push({ transform: `rotate(${k === j ? 0 : (k % 2 ? 1 : -1) * (.6 + k * .28)}deg) scale(${1 + k * .006})` });
          sfx('charge', x.lv); buzz(x.lv === 3 ? [15, 90, 20, 80, 30, 60, 40] : [15, 90, 25]);
          await move(c, f, x.lv === 3 ? 950 : 480, { easing: 'linear' }); if (over) return;
          await turn(130, 340); if (over) return;
          light(x.color, x.lv === 3 ? .95 : .55, x.lv === 3 ? 900 : 600); rays.className = 'po-rays r' + x.lv;
          if (x.lv === 3 && window.FLDLook) FLDLook.confetti(110);
        }
        if (x.lv) { const r = el('po-ring'); st.insertBefore(r, deck); move(r, [{ transform: 'scale(.5)', opacity: .9 }, { transform: `scale(${1.4 + x.lv * .35})`, opacity: 0 }], 620).then(() => r.remove()); }
        sp.burst(x.lv); sfx('spark', x.lv); buzz([8, 18, [40, 50, 90], [50, 50, 60, 50, 160]][x.lv]);
        if (x.lv && !calm()) c.querySelector('.po-shine').animate([{ transform: 'translateX(-160%) rotate(18deg)' }, { transform: 'translateX(380%) rotate(18deg)' }], { duration: 850, delay: 220, iterations: x.lv === 3 ? 3 : 1, easing: 'ease-in-out' });
      };
      // Next card: the top one follows the finger and flies off the way you push it. A tap works too.
      let top1 = null, from = null, dragged = false; const go = v => { if (free && next) { free = false; next(v); } };
      const off = (x, y) => `translate(${x}px,${y}px) rotate(${Math.max(-16, Math.min(16, x * .06))}deg)`;
      st.addEventListener('pointerdown', ev => { dragged = false; from = free && top1 ? { x: ev.clientX, y: ev.clientY, t: ev.timeStamp } : null; if (from) try { st.setPointerCapture(ev.pointerId); } catch (x) {} });
      st.addEventListener('pointermove', ev => {
        if (!from || !free) return; const x = ev.clientX - from.x, y = ev.clientY - from.y; if (!dragged && Math.hypot(x, y) < 8) return;
        if (!dragged) { dragged = true; if (top1.getAnimations) top1.getAnimations().forEach(a => a.cancel()); }
        top1.style.transform = off(x, y * .6);
      });
      const drop = ev => {
        if (!from) return; const x = ev.clientX - from.x, y = (ev.clientY - from.y) * .6, f = from; from = null; if (!dragged || !free) return;
        const d = Math.hypot(x, y); if (ev.type === 'pointerup' && (d > 55 || (d > 22 && d / (ev.timeStamp - f.t || 1) > .35))) return go([x, y]);
        const c = top1; c.style.transform = ''; move(c, [{ transform: off(x, y) }, { transform: 'none' }], 220);
      };
      st.addEventListener('pointerup', drop); st.addEventListener('pointercancel', drop);
      st.addEventListener('click', () => { if (!dragged) go(); });
      let soon = null;
      for (let i = 0; i < L.length; i++) {
        const c = soon || card(i); soon = null; under(i); deck.append(c); top1 = c; top.textContent = L.length > 1 ? `${i + 1} / ${L.length}` : '';
        if (!i) { // the first card rises out of the pack while the pack drops away
          
          move(deck, [{ transform: 'translateY(4%) scale(.74)' }, { transform: 'translateY(-24%) scale(.78)', offset: .5 }, { transform: 'none' }], 820, { easing: 'linear' });
          move(pk.low, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(26%)', opacity: 1, offset: .5 }, { transform: 'translateY(170%) rotate(5deg)', opacity: 1 }], 820, { easing: 'linear' }).then(() => pk.el.remove());
          await wait(calm() ? 0 : 780);
        } else await move(c, [{ transform: 'translate(11px,9px) rotate(3deg)' }, { transform: 'none' }], 170);
        if (over) return; await reveal(c, L[i]); if (over) return;
        // The next picture is drawn now, while this card is looked at, so the tap answers at once
        setTimeout(() => { if (!over && !soon && L[i + 1] && deck.contains(c)) soon = card(i + 1); }, 420);
        const more = i < L.length - 1; tip.textContent = T(more ? 'Swipe for the next card' : 'Tap to continue');
        const hand = !i && more ? el('po-next', HAND) : null; if (hand) deck.append(hand); // shown on the first card only
        const v = await new Promise(r => { next = r; setTimeout(() => { free = true; }, L[i].lv > 1 ? 450 : 120); }); if (over) return;
        if (hand) hand.remove(); tip.textContent = ''; rays.className = 'po-rays'; sfx('swish');
        const [x, y] = v || [0, 0], far = 460 / Math.max(1, Math.hypot(x, y));
        const out = move(c, [{ transform: v ? off(x, y) : 'none', opacity: 1 }, { transform: v ? off(x * far, y * far) : off(-430, -20), opacity: 0 }], 240, { easing: 'ease-in' }).then(() => c.remove());
        if (i === L.length - 1) await out;
      }
    };
    try { await Promise.race([show(), skipped, fail]); if (over) await o.got; } finally { over = true; st.remove(); skip.remove(); ov.classList.remove('po-on'); }
  }

  window.FLDPack = { run, pack, sparks };
})();
