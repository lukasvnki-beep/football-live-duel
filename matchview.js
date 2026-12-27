// Stats of a match for everybody, with or without a duel (Dec 27, Lukas): the players of a match that has started, ranked by
// points or by form, and one player's sheet. The same sheet opens from the All players tab of a live duel.
// Mockups: /mnt/project-files/stats-match-direct. Points are the ones of score.js, before power-ups and ×2.
//
// Player stats arrive late and in chunks, so the minute of each point is an estimate (see tlPieces in score.js). That is why
// the sheet says up to which minute the stats were received.
(root=>{
const CSS=`
.mv{display:flex;flex-direction:column;gap:14px}
.mvh{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:start;background:#1e379f;border-radius:20px;padding:16px 8px 14px}
.mvh .t{display:flex;flex-direction:column;align-items:center;gap:7px;padding:0 6px;font-weight:650;font-size:.86rem;text-align:center;line-height:1.15;overflow-wrap:anywhere}
.mvh .t .crest{width:40px;height:46px}.mvh .t .crest b{font-size:.78rem}
.mvh .m{display:flex;flex-direction:column;align-items:center;gap:9px;padding-top:4px}
.mvh .m>b{font-family:var(--display);font-weight:800;font-stretch:96%;font-size:2.4rem;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}
.lvm{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;background:rgba(0,2,30,.45);color:#fff;font-weight:800;font-size:.8rem;line-height:1.3;font-variant-numeric:tabular-nums;white-space:nowrap}
.lvm.on{background:#d9363c}.lvm.on::before{content:"";width:6px;height:6px;border-radius:50%;background:#fff;animation:pulse 1.4s infinite}
.mvh .lvm{font-size:.95rem;padding:4px 12px}
.mvseg{display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:21px;background:#182a82}
.mvseg button{border:0;background:none;border-radius:17px;padding:9px;color:#ccd7f8;font:inherit;font-weight:700;font-size:.9rem;cursor:pointer}
.mvseg button[aria-pressed="true"]{background:#fff;color:#0a1a66}
.plh,.plrow{display:grid;grid-template-columns:38px minmax(0,1fr) 58px 48px;gap:11px;align-items:center}
.plh{padding:0 14px;margin-bottom:-6px;text-align:right;color:var(--muted);font-size:.74rem;font-weight:600}
.pls{display:flex;flex-direction:column;background:#182a82;border-radius:20px;padding:4px 14px}
.plrow{width:100%;padding:10px 0;border:0;border-bottom:1px solid rgba(255,255,255,.09);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.plrow:last-child{border-bottom:0}.plrow:active{opacity:.7}
.plrow .shirt{width:38px;height:34px}.plrow .nm{min-width:0}
.plrow .nm b{display:block;font-size:.96rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.plrow .nm small{color:var(--muted);font-size:.76rem}
.plrow .pt{font-family:var(--display);font-weight:800;font-size:1.25rem;text-align:right;font-variant-numeric:tabular-nums}
.plrow .fm{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-weight:700;font-size:.8rem;font-variant-numeric:tabular-nums}
.mvbar{display:block;width:100%;height:5px;border-radius:9px;background:rgba(255,255,255,.14);overflow:hidden}.mvbar i{display:block;height:100%;border-radius:9px;background:var(--c,#fff)}
.pd{display:flex;flex-direction:column;gap:18px;padding:4px 6px 0}
.pd-h{display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:13px;align-items:center}.pd-h .shirt{width:58px;height:51px}
.pd-h h3{margin:0;font-size:1.22rem;line-height:1.1;overflow-wrap:anywhere}.pd-h small{color:var(--muted);font-size:.84rem}
.pd-h .big{text-align:right;font-family:var(--display);font-weight:800;font-size:2.3rem;line-height:.95;font-variant-numeric:tabular-nums}.pd-h .big small{display:block;margin-top:4px;font-family:var(--body);font-weight:600;font-size:.78rem}
.pd-f{display:grid;grid-template-columns:104px minmax(0,1fr);gap:16px;align-items:center;background:rgba(255,255,255,.08);border-radius:20px;padding:14px 16px}
.pd-r{position:relative;width:104px;height:104px}.pd-r b{position:absolute;inset:0;display:grid;place-items:center;font-family:var(--display);font-weight:800;font-size:1.55rem}
.pd-f h4{margin:0 0 5px;font-size:1.02rem;font-weight:750}.pd-f p{margin:0;color:#d5defc;font-size:.86rem;line-height:1.35}
.pd-f .up{display:inline-block;margin-top:9px;font-weight:800;font-size:.95rem}.pd-f .up.p{color:#7be98c}.pd-f .up.n{color:#ff9a9a}
.pd-t{font-size:.86rem;font-weight:700;margin-bottom:24px}
.pd-b{position:relative;height:84px}.pd-b>i{position:absolute;left:0;right:0;height:1px;background:rgba(255,255,255,.22)}
.pd-b>div{position:absolute;background:#6f8bee;border-radius:4px 4px 0 0}.pd-b>div.lo{border-radius:0 0 4px 4px;background:#ff8a8a}.pd-b>div.n:not(.lo){background:#54cc66}
.pd-b em{position:absolute;transform:translateX(-50%);font-style:normal;font-size:.74rem;font-weight:750;white-space:nowrap;line-height:1}.pd-b em.l{transform:none}.pd-b em.r{transform:translateX(-100%)}
.pd-x{display:flex;justify-content:space-between;margin-top:5px;color:var(--muted);font-size:.72rem;font-variant-numeric:tabular-nums}
.pd-g{display:grid;grid-template-columns:1fr 1fr;gap:16px 20px}.pd-g .l{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:.86rem;color:#d5defc}.pd-g .l b{font-size:1.02rem;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}.pd-g .mvbar{height:6px;margin-top:7px}
.pd-more{border:0;border-radius:14px;padding:13px;background:rgba(255,255,255,.13);color:#fff;font:inherit;font-weight:700;font-size:.92rem;cursor:pointer}
.pd-foot{margin:-6px 0 0;text-align:center;color:var(--muted);font-size:.76rem}
.pd-d{display:flex;flex-direction:column}.pd-d h4{margin:12px 0 3px;font-size:.82rem;color:var(--muted);font-weight:650}.pd-d h4:first-child{margin-top:0}
.pd-d div{display:grid;grid-template-columns:minmax(0,1fr) auto 48px;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.09);font-size:.93rem}.pd-d div.m{grid-template-columns:44px minmax(0,1fr) 48px}
.pd-d i{font-style:normal;color:#d5defc;font-variant-numeric:tabular-nums}.pd-d div>b{text-align:right;font-variant-numeric:tabular-nums}.pd-d .neg{color:#ff9a9a}
`;
// ctx: the pieces of index.html and score.js this needs
root.FLDMatch=ctx=>{
const {PL,TEAMS,STATDEF,PTS_ROWS,LIVE,FINAL,readMatch,pitchState,tlPieces,statPoints,esc,shirt,nsign}=ctx;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
const WINDOW=10,BIN=5;
// One running clock: 45+2 counts as 45, 90+3 as 93
const at=(el,ex)=>el>=90?el+(ex||0):el;
const evAt=e=>at(e.el||0,Math.max(0,Math.round(((e.ord||e.el)-e.el)*100)));
const col=v=>v>=67?'#54cc66':v>=34?'#ffffff':'#8fa3ea';

// Everything the screens show, worked out once per answer of the server
const memo=new WeakMap();
function read(x){
  if(memo.has(x))return memo.get(x);
  const {evs,raw}=readMatch(x),{on}=pitchState(x),s=x.fixture.status,hasTl=!!(x.tl&&Object.keys(x.tl).length),src={};
  (x.players||[]).forEach(t=>(t.players||[]).forEach(p=>{if(p.player&&p.player.id)src['p'+p.player.id]=(p.statistics&&p.statistics[0])||{}}));
  let got=null;   // last minute at which stats came in, for anybody
  if(hasTl)Object.values(x.tl).forEach(l=>l.forEach(r=>{if(!got||r[0]>got[0]||(r[0]===got[0]&&r[1]>got[1]))got=[r[0],r[1]]}));
  const now=at(s.elapsed||0,Number(s.extra)||0),end=got?at(got[0],got[1]):now,from=end-WINDOW,P={};
  const ids=new Set(Object.keys(raw).filter(id=>raw[id].minutes||statPoints(raw[id])));on.forEach(id=>ids.add(id));
  evs.forEach(e=>Object.keys(e.pts||{}).forEach(id=>ids.add(id)));
  ids.forEach(id=>{if(!PL[id])return;
    const own=evs.filter(e=>e.pts&&e.pts[id]),lines=[...own.map(e=>({ord:e.ord,at:evAt(e),lbl:e.lbl,ev:e,v:e.pts[id]})),
      ...(hasTl?tlPieces(x,id,null,null).map(e=>({ord:e.ord,at:evAt(e),lbl:e.lbl,d:e.d,v:e.pts[id]})):[])].sort((a,b)=>a.ord-b.ord);
    P[id]={id,raw:raw[id]||{},src:src[id]||{},own,lines,on:on.has(id),pts:own.reduce((n,e)=>n+e.pts[id],0)+statPoints(raw[id]||{}),last:lines.reduce((n,l)=>n+(l.at>from?l.v:0),0)}});
  // Form: the share of the players on the pitch who earned fewer points in the last 10 minutes
  const field=Object.values(P).filter(p=>p.on);
  if(hasTl)field.forEach(p=>{p.form=Math.round(100*field.filter(q=>q.last<p.last).length/field.length)});
  const M={P,got,end,now,live:LIVE.has(s.short)};memo.set(x,M);return M}

function listHtml(x,by){
  const M=read(x),l=Object.values(M.P);if(!l.length)return '<div class="empty">Players show up here once the match has started.</div>';
  const f=p=>p.form==null?-1:p.form;l.sort((a,b)=>by==='form'&&(f(b)-f(a)||b.last-a.last)||b.pts-a.pts);
  return `<div class="plh"><span></span><span></span><span>10 min</span><span>Points</span></div><div class="pls">`+l.map(({id,form,pts})=>
    `<button class="plrow" data-pl="${id}">${shirt(id)}<span class="nm"><b data-noi18n>${esc(PL[id].name)}</b><small>${PL[id].pos||''}${PL[id].pos?' · ':''}<span data-noi18n>${esc(TEAMS[PL[id].team].short)}</span></small></span>`+
    (form==null?'<span class="fm">–</span>':`<span class="fm" style="--c:${col(form)}"><span data-noi18n>${form}%</span><span class="mvbar"><i style="width:${form}%"></i></span></span>`)+
    `<span class="pt" data-noi18n>${pts<0?'−'+-pts:pts}</span></button>`).join('')+'</div>'}

// Points every 5 minutes, counted back from the last stats so the two green bars are exactly the last 10 minutes
function bars(M,p){
  const n=Math.max(2,Math.ceil(M.end/BIN)),v=Array(n).fill(0),tag={};
  p.lines.forEach(l=>{const k=Math.max(0,Math.min(n-1,n-1-Math.floor((M.end-l.at)/BIN)));v[k]+=l.v;if(l.ev&&l.ev.type==='goal'&&!l.ev.voided)tag[k]=tag[k]||l});
  const hi=Math.max(1,...v),lo=Math.min(0,...v),H=84,u=H/(hi-lo),z=hi*u,w=100/n;let last=-9;
  return `<div class="pd-b">${v.map((y,k)=>{if(!y&&!tag[k])return '';const h=Math.max(2,Math.abs(y)*u),mid=(k+.5)*w;
    let t='';if(tag[k]&&k-last>=n*.3){last=k;t=`<em class="${mid<14?'l':mid>86?'r':''}" style="left:${mid<14?0:mid>86?100:mid}%;top:${(y>0?z-h:z)-16}px">${tag[k].ev.player===p.id?'Goal':'Assist'} <span data-noi18n>${esc(tag[k].lbl)}</span></em>`}
    return `<div class="${k>=n-2?'n':''}${y<0?' lo':''}" style="left:calc(${k*w}% + 1.5px);width:calc(${w}% - 3px);top:${y<0?z:z-h}px;height:${h}px"></div>${t}`}).join('')}<i style="top:${z}px"></i></div>
    <div class="pd-x" data-noi18n><span>0′</span><span>${Math.round(M.end/2)}′</span><span>${M.end>90?'90+'+(M.end-90):M.end}′</span></div>`}

// The 4 numbers of a player: [label, good, out of]. A total the provider doesn't give is left out.
function four(p){
  const r=p.raw,num=v=>{const n=parseInt(v,10);return isNaN(n)?0:n},s=p.src,gk=PL[p.id].pos==='GK',V=k=>r[k]||0;
  const pass=['Passes',V('passes'),V('passes')+V('passFail')],duel=['Duels won',V('duelsWon'),num(s.duels&&s.duels.total)||null];
  return gk?[['Saves',V('saves'),V('saves')+V('conceded')],pass,duel,['Goals conceded',V('conceded'),null]]
    :[pass,duel,['Shots on target',V('shotsOn'),V('shotsOn')+V('shotsOff')],['Dribbles',V('dribbles'),V('dribbles')+V('dribbleFail')]]}
const cell=([l,a,b])=>`<div><div class="l"><span>${l}</span><b data-noi18n>${b?a+'/'+b:a}</b></div>${b==null?'':`<span class="mvbar"><i style="width:${b?Math.min(100,100*a/b):0}%"></i></span>`}</div>`;

const evName=(e,id)=>e.type==='goal'?(e.player===id?'Goal':'Assist'):({yellow:'Yellow card',second:'Second yellow',red:'Red card',og:'Own goal',var:'VAR: goal cancelled',miss:'Penalty missed'})[e.type]||'';
const row=(l,n,v)=>`<div><span>${l}</span><i data-noi18n>${n}</i><b data-noi18n class="${v<0?'neg':''}">${nsign(v)}</b></div>`;
function details(p){
  // Same labels and groups as the points table. Goals, assists and cards come from the match events, the rest from his stats.
  const ev={goal:[0,0],assist:[0,0],yellow:[0,0],second:[0,0],red:[0,0],og:[0,0]};
  p.own.forEach(e=>{const g=e.type==='var'?e.ref:e,k=g.type==='goal'?(g.player===p.id?'goal':'assist'):g.type;if(ev[k]){ev[k][0]+=e.type==='var'?-1:1;ev[k][1]+=e.pts[p.id]}});
  const E=[['Goal','goal'],['Assist','assist'],['Yellow card','yellow'],['Second yellow','second'],['Red card','red'],['Own goal','og']].filter(([,k])=>ev[k][0]>0).map(([l,k])=>row(l,...ev[k]));
  const by=Object.fromEntries(STATDEF.map(d=>[d[0],d[3]])),done=new Set();
  let h=E.length?'<h4>Goals and cards</h4>'+E.join(''):'';
  PTS_ROWS.forEach(([g,rows])=>{const l=rows.filter(([,k])=>typeof k==='string'&&!done.has(k)&&p.raw[k]&&done.add(k)).map(([n,k])=>row(n,p.raw[k],p.raw[k]*by[k]));if(l.length)h+=`<h4>${g}</h4>`+l.join('')});
  h=h||'<div><span>No actions yet</span></div>';
  if(p.lines.length)h+='<h4>Minute by minute</h4>'+p.lines.slice().reverse().map(l=>`<div class="m"><i data-noi18n>${esc(l.lbl)}</i><span>${l.ev?evName(l.ev,p.id):esc(STATDEF.filter(([k])=>l.d[k]).map(([k,one,many])=>`${l.d[k]>0?'+':''}${l.d[k]} ${Math.abs(l.d[k])===1?one:many}`).join(', '))}</span><b data-noi18n class="${l.v<0?'neg':''}">${nsign(l.v)}</b></div>`).join('');
  return h}

// One player's sheet. more = all the details; held = "played by" chip of the duel (HTML)
function sheetHtml(x,id,more,held){
  const M=read(x),p=M.P[id],q=PL[id];if(!q)return '';
  const head=`<div class="pd-h">${shirt(id)}<div><h3 data-noi18n>${esc(q.name)}</h3><small>${q.pos||''}${q.pos?' · ':''}<span data-noi18n>${esc(TEAMS[q.team]?ctx.tn(q.team):'')}</span>${held||''}</small></div><div class="big"><span data-noi18n>${p?(p.pts<0?'−'+-p.pts:p.pts):0}</span><small>points</small></div></div>`;
  if(!p)return `<div class="pd">${head}<div class="empty">No actions yet</div></div>`;
  if(more)return `<div class="pd">${head}<div class="pd-d">${details(p)}</div><p class="pd-foot" style="margin:0">Match points before power-ups and ×2 bonuses.</p></div>`;
  const C=2*Math.PI*44,f=p.form;
  const form=f==null?'':`<div class="pd-f"><div class="pd-r"><svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="44" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="11"/>${f?`<circle cx="52" cy="52" r="44" fill="none" stroke="${col(f)}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C*f/100} ${C}" transform="rotate(-90 52 52)"/>`:''}</svg><b data-noi18n>${f}%</b></div><div><h4>Last 10 minutes</h4><p>Better than ${f}% of the players on the pitch</p><span class="up ${p.last>0?'p':p.last<0?'n':''}">${nsign(p.last)} <span>${Math.abs(p.last)===1?'point':'points'}</span></span></div></div>`;
  return `<div class="pd">${head}${form}${p.lines.length?`<div><div class="pd-t">Points through the match</div>${bars(M,p)}</div>`:''}<div class="pd-g">${four(p).map(cell).join('')}</div><button class="pd-more" data-det="1">All details</button>${M.got&&M.live?`<p class="pd-foot">Stats received at <span data-noi18n>${M.got[0]}${M.got[1]?'+'+M.got[1]:''}′</span></p>`:''}</div>`}
return {read,listHtml,sheetHtml}};
})(window);
