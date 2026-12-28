// Stats of a match for everybody, with or without a duel (Dec 27, Lukas): the players of a match that has started, ranked by
// points, and one player's sheet. The same sheet opens from the All players tab of a live duel.
// In blocks, and points instead of a form % (Dec 28, Lukas). Mockups: /mnt/project-files/stats-match-direct/blocs. Points are the ones of score.js, before power-ups and ×2.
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
.pls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.plrow{display:grid;grid-template-columns:36px minmax(0,1fr);gap:9px 8px;align-items:center;min-width:0;padding:13px 11px 13px 12px;border:0;border-radius:20px;background:#1e379f;color:inherit;font:inherit;text-align:left;cursor:pointer}
.plrow:active{opacity:.7}
.plrow .shirt{width:36px;height:32px}.plrow .nm{min-width:0}
.plrow .nm b{display:block;font-size:.95rem;font-weight:750;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.plrow .nm small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted);font-size:.76rem}
.plrow .v{grid-column:1/3;display:flex;align-items:baseline;gap:5px;color:#d5defc;font-weight:600;font-size:.78rem}
.plrow .pt{color:#fff;font-family:var(--display);font-weight:800;font-size:1.85rem;line-height:1;font-variant-numeric:tabular-nums}
@media(max-width:350px){.plrow{grid-template-columns:28px minmax(0,1fr);gap:9px 7px;padding:12px 9px}.plrow .shirt{width:28px;height:25px}.plrow .nm b{font-size:.84rem}}
.pd{display:flex;flex-direction:column;gap:10px;padding:4px 0 0}
.pd-h{padding:0 6px 4px;display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:13px;align-items:center}.pd-h .shirt{width:58px;height:51px}
.pd-h h3{margin:0;font-size:1.22rem;line-height:1.1;overflow-wrap:anywhere}.pd-h small{color:var(--muted);font-size:.84rem}
.pd-h .big{text-align:right;font-family:var(--display);font-weight:800;font-size:2.3rem;line-height:.95;font-variant-numeric:tabular-nums}.pd-h .big small{display:block;margin-top:4px;font-family:var(--body);font-weight:600;font-size:.78rem}
.pd .p{color:#7be98c}.pd .n{color:#ff9a9a}.pd .z{color:var(--muted)}
.pd-f{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;background:#2847c6;border-radius:20px;padding:15px 16px}
.pd-f h4{margin:0;font-size:1rem;font-weight:750}.pd-f .up{font-weight:600;font-size:.78rem;white-space:nowrap}.pd-f .up b{margin-right:4px;font-family:var(--display);font-weight:800;font-size:1.75rem;line-height:1;font-variant-numeric:tabular-nums}
.pd-c{grid-column:1/3;display:flex;flex-wrap:wrap;gap:6px}.pd-c>span{background:rgba(255,255,255,.15);border-radius:99px;padding:5px 11px;font-size:.82rem;font-weight:650}
.pd-g{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.pd-g>div{grid-column:span 2;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;padding:12px 6px 11px;border-radius:18px;background:rgba(255,255,255,.1);text-align:center}.pd-g>.w3{grid-column:span 3}.pd-g>.w6{grid-column:span 6}
.pd-g strong{font-family:var(--display);font-weight:800;font-size:1.5rem;line-height:1;font-variant-numeric:tabular-nums}.pd-g strong i{font-style:normal;font-size:.95rem;color:#c3d0fa}
.pd-g .l{max-width:100%;font-size:.79rem;line-height:1.15;color:#e0e7fd;overflow-wrap:anywhere;hyphens:auto}.pd-g b{margin-top:auto;font-weight:800;font-size:.8rem;font-variant-numeric:tabular-nums}
.pd-w{padding:13px 16px 11px;border-radius:18px;background:rgba(255,255,255,.1)}
.pd-t{font-size:.86rem;font-weight:700;margin-bottom:24px}
.pd-b{position:relative;height:60px}.pd-b>i{position:absolute;left:0;right:0;height:1px;background:rgba(255,255,255,.22)}
.pd-b>div{position:absolute;background:#6f8bee;border-radius:4px 4px 0 0}.pd-b>div.lo{border-radius:0 0 4px 4px;background:#ff8a8a}.pd-b>div.now:not(.lo){background:#54cc66}
.pd-b em{position:absolute;transform:translateX(-50%);font-style:normal;font-size:.74rem;font-weight:750;white-space:nowrap;line-height:1}.pd-b em.l{transform:none}.pd-b em.r{transform:translateX(-100%)}
.pd-x{display:flex;justify-content:space-between;margin-top:5px;color:var(--muted);font-size:.72rem;font-variant-numeric:tabular-nums}
.pd-more{border:0;border-radius:14px;padding:13px;background:rgba(255,255,255,.13);color:#fff;font:inherit;font-weight:700;font-size:.92rem;cursor:pointer}
.pd-foot{margin:0;text-align:center;color:var(--muted);font-size:.76rem}
.pd-d{display:flex;flex-direction:column}.pd-d h4{margin:12px 0 3px;font-size:.82rem;color:var(--muted);font-weight:650}.pd-d h4:first-child{margin-top:0}
.pd-d div{display:grid;grid-template-columns:minmax(0,1fr) auto 48px;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.09);font-size:.93rem}.pd-d div.m{grid-template-columns:44px minmax(0,1fr) 48px}
.pd-d i{font-style:normal;color:#d5defc;font-variant-numeric:tabular-nums}.pd-d div>b{text-align:right;font-variant-numeric:tabular-nums}.pd-d .neg{color:#ff9a9a}
`;
// ctx: the pieces of index.html and score.js this needs
root.FLDMatch=ctx=>{
const {PL,TEAMS,STATDEF,PTS_ROWS,LIVE,readMatch,pitchState,tlPieces,statPoints,esc,shirt,nsign}=ctx;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
const WINDOW=10,BIN=5;
// One running clock: 45+2 counts as 45, 90+3 as 93
const at=(el,ex)=>el>=90?el+(ex||0):el;
const evAt=e=>at(e.el||0,Math.max(0,Math.round(((e.ord||e.el)-e.el)*100)));
const num=v=>v<0?'−'+-v:v,cls=v=>v>0?'p':v<0?'n':'z';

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
  const M={P,got,end,now,from,hasTl,live:LIVE.has(s.short)};memo.set(x,M);return M}

// A long name keeps its first letter only on a card (J. Bellingham). The sheet shows it in full.
const short=n=>n.length>11?n.replace(/^(\p{L})[^\s.]+\s+(?=\S)/u,'$1. '):n;
function listHtml(x){
  const l=Object.values(read(x).P);if(!l.length)return '<div class="empty">Players show up here once the match has started.</div>';
  return '<div class="pls">'+l.sort((a,b)=>b.pts-a.pts).map(({id,pts})=>
    `<button class="plrow" data-pl="${id}">${shirt(id)}<span class="nm"><b data-noi18n>${esc(short(PL[id].name))}</b><small>${PL[id].pos||''}${PL[id].pos?' · ':''}<span data-noi18n>${esc(TEAMS[PL[id].team].short)}</span></small></span>`+
    `<span class="v"><span class="pt" data-noi18n>${num(pts)}</span><span>${Math.abs(pts)===1?'point':'points'}</span></span></button>`).join('')+'</div>'}

// Points every 5 minutes, counted back from the last stats so the two green bars are exactly the last 10 minutes
function bars(M,p){
  const n=Math.max(2,Math.ceil(M.end/BIN)),v=Array(n).fill(0),tag={};
  p.lines.forEach(l=>{const k=Math.max(0,Math.min(n-1,n-1-Math.floor((M.end-l.at)/BIN)));v[k]+=l.v;if(l.ev&&l.ev.type==='goal'&&!l.ev.voided)tag[k]=tag[k]||l});
  const hi=Math.max(1,...v),lo=Math.min(0,...v),H=60,u=H/(hi-lo),z=hi*u,w=100/n;let last=-9;
  return `<div class="pd-b">${v.map((y,k)=>{if(!y&&!tag[k])return '';const h=Math.max(2,Math.abs(y)*u),mid=(k+.5)*w;
    let t='';if(tag[k]&&k-last>=n*.3){last=k;t=`<em class="${mid<14?'l':mid>86?'r':''}" style="left:${mid<14?0:mid>86?100:mid}%;top:${(y>0?z-h:z)-16}px">${tag[k].ev.player===p.id?'Goal':'Assist'} <span data-noi18n>${esc(tag[k].lbl)}</span></em>`}
    return `<div class="${k>=n-2?'now':''}${y<0?' lo':''}" style="left:calc(${k*w}% + 1.5px);width:calc(${w}% - 3px);top:${y<0?z:z-h}px;height:${h}px"></div>${t}`}).join('')}<i style="top:${z}px"></i></div>
    <div class="pd-x" data-noi18n><span>0′</span><span>${Math.round(M.end/2)}′</span><span>${M.end>90?'90+'+(M.end-90):M.end}′</span></div>`}

// What he did in the last 10 minutes, biggest points first
function lately(M,p){
  const n={},add=(k,l,c,v)=>{const o=n[k]=n[k]||{l,c:0,v:0};o.c+=c;o.v+=v};
  p.lines.filter(l=>l.at>M.from).forEach(l=>{if(l.ev)add('e'+l.ev.type+evName(l.ev,p.id),evName(l.ev,p.id),1,l.v);else STATDEF.forEach(([k,,,v])=>{if(l.d[k])add(k,k,l.d[k],l.d[k]*v)})});
  return Object.entries(n).filter(([,o])=>o.c>0&&o.l).sort((a,b)=>Math.abs(b[1].v)-Math.abs(a[1].v)).map(([k,o])=>{const d=STATDEF.find(d=>d[0]===k);
    return d?`<span>${o.c} ${o.c===1?d[1]:d[2]}</span>`:`<span><span>${o.l}</span>${o.c>1?`<span data-noi18n> ×${o.c}</span>`:''}</span>`}).join('')}

// Goals, assists and cards from the match events: {type: [how many, points]}
function tally(p){
  const ev={goal:[0,0],assist:[0,0],yellow:[0,0],second:[0,0],red:[0,0],og:[0,0],other:[0,0]};
  p.own.forEach(e=>{const g=e.type==='var'?e.ref:e,k=g.type==='goal'?(g.player===p.id?'goal':'assist'):ev[g.type]?g.type:'other';ev[k][0]+=e.type==='var'?-1:1;ev[k][1]+=e.pts[p.id]});
  return ev}

// The blocks of a player: [label, how many, out of, points]. Together they make his total. What he hasn't done is left out.
const WORTH=Object.fromEntries(STATDEF.map(d=>[d[0],d[3]]));
function tiles(p){
  const r=p.raw,V=k=>r[k]||0,P=(...k)=>k.reduce((n,i)=>n+V(i)*WORTH[i],0),N=(...k)=>k.reduce((n,i)=>n+V(i),0),e=tally(p),E=(i,...k)=>k.reduce((n,j)=>n+e[j][i],0);
  const duels=parseInt(p.src.duels&&p.src.duels.total,10)||0,bad=['fouls','offsides','dribbledPast','penCommitted','penMissed'];
  return [['Goals',...e.goal],['Assists',...e.assist],['Saves',V('saves'),P('saves')],['Penalties saved',V('penSaved'),P('penSaved')],['Goals conceded',V('conceded'),P('conceded')],
    ['Passes',V('passes'),P('passes','passFail'),N('passes','passFail')],['Key passes',V('keyPasses'),P('keyPasses')],
    ['Shots on target',V('shotsOn'),P('shotsOn','shotsOff'),N('shotsOn','shotsOff')],['Duels won',V('duelsWon'),P('duelsWon'),Math.max(duels,V('duelsWon'))],
    ['Tackles and interceptions',N('tackles','interceptions'),P('tackles','interceptions')],['Blocks',V('blocks'),P('blocks')],
    ['Dribbles',V('dribbles'),P('dribbles','dribbleFail'),N('dribbles','dribbleFail')],['Fouls won',N('foulsDrawn','penWon'),P('foulsDrawn','penWon')],
    ['Mistakes',N(...bad)+E(0,'og','other'),P(...bad)+E(1,'og','other')],['Cards',E(0,'yellow','second','red'),E(1,'yellow','second','red')]].filter(([,a,v,b])=>a||b||v)}
const ONE={Goals:'Goal',Assists:'Assist','Penalties saved':'Penalty saved','Goals conceded':'Goal conceded','Key passes':'Key pass','Fouls won':'Foul won',Mistakes:'Mistake',Cards:'Card'};
// Three blocks a row (two when there are four), and the last row always fills the width
function grid(l){
  const n=l.length,left=n===4?4:n%3;
  return `<div class="pd-g">${l.map(([t,a,v,b],i)=>`<div class="${i<n-left?'':left===1?'w6':'w3'}"><strong data-noi18n>${a}${b?`<i>/${b}</i>`:''}</strong><span class="l">${a===1&&ONE[t]||t}</span><b data-noi18n class="${cls(v)}">${nsign(v)}</b></div>`).join('')}</div>`}

const evName=(e,id)=>e.type==='goal'?(e.player===id?'Goal':'Assist'):({yellow:'Yellow card',second:'Second yellow',red:'Red card',og:'Own goal',var:'VAR: goal cancelled',miss:'Penalty missed'})[e.type]||'';
const row=(l,n,v)=>`<div><span>${l}</span><i data-noi18n>${n}</i><b data-noi18n class="${v<0?'neg':''}">${nsign(v)}</b></div>`;
function details(p){
  // Same labels and groups as the points table. Goals, assists and cards come from the match events, the rest from his stats.
  const ev=tally(p);
  const E=[['Goal','goal'],['Assist','assist'],['Yellow card','yellow'],['Second yellow','second'],['Red card','red'],['Own goal','og']].filter(([,k])=>ev[k][0]>0).map(([l,k])=>row(l,...ev[k]));
  const done=new Set();
  let h=E.length?'<h4>Goals and cards</h4>'+E.join(''):'';
  PTS_ROWS.forEach(([g,rows])=>{const l=rows.filter(([,k])=>typeof k==='string'&&!done.has(k)&&p.raw[k]&&done.add(k)).map(([n,k])=>row(n,p.raw[k],p.raw[k]*WORTH[k]));if(l.length)h+=`<h4>${g}</h4>`+l.join('')});
  if(p.lines.length)h='<h4>Minute by minute</h4>'+p.lines.slice().reverse().map(l=>`<div class="m"><i data-noi18n>${esc(l.lbl)}</i><span>${l.ev?evName(l.ev,p.id):esc(STATDEF.filter(([k])=>l.d[k]).map(([k,one,many])=>`${l.d[k]>0?'+':''}${l.d[k]} ${Math.abs(l.d[k])===1?one:many}`).join(', '))}</span><b data-noi18n class="${l.v<0?'neg':''}">${nsign(l.v)}</b></div>`).join('')+h;
  return h||'<div><span>No actions yet</span></div>'}

// One player's sheet. more = all the details; held = "played by" chip of the duel (HTML)
function sheetHtml(x,id,more,held){
  const M=read(x),p=M.P[id],q=PL[id];if(!q)return '';
  const head=`<div class="pd-h">${shirt(id)}<div><h3 data-noi18n>${esc(q.name)}</h3><small>${q.pos||''}${q.pos?' · ':''}<span data-noi18n>${esc(TEAMS[q.team]?ctx.tn(q.team):'')}</span>${held||''}</small></div><div class="big"><span data-noi18n>${p?num(p.pts):0}</span><small>points</small></div></div>`;
  if(!p)return `<div class="pd">${head}<div class="empty">No actions yet</div></div>`;
  if(more)return `<div class="pd">${head}<div class="pd-d">${details(p)}</div><p class="pd-foot" style="margin:0">Match points before power-ups and ×2 bonuses.</p></div>`;
  const form=!M.hasTl||!p.on?'':`<div class="pd-f"><h4>Last 10 minutes</h4><span class="up"><b data-noi18n class="${cls(p.last)}">${nsign(p.last)}</b><span>${Math.abs(p.last)===1?'point':'points'}</span></span>${(c=>c&&`<div class="pd-c">${c}</div>`)(lately(M,p))}</div>`,l=tiles(p);
  return `<div class="pd">${head}${form}${l.length?grid(l):'<div class="empty">No actions yet</div>'}${p.lines.length?`<div class="pd-w"><div class="pd-t">Points through the match</div>${bars(M,p)}</div>`:''}${l.length?`<button class="pd-more" data-det="1">${M.hasTl?'Minute by minute':'All details'}</button>`:''}${M.got&&M.live?`<p class="pd-foot">Stats received at <span data-noi18n>${M.got[0]}${M.got[1]?'+'+M.got[1]:''}′</span></p>`:''}</div>`}
return {read,listHtml,sheetHtml}};
})(window);
