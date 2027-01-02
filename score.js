// The points of a duel (Dec 22, Lukas: stop cheating on duel scores).
// One calculation for everybody: the phones use it for the live points (index.html), and the server uses the very same
// file to work out the official final score (api/_score.js). Change a rule here and both change together.
//
// FLDScore(ctx) needs: S {picks, powers, swaps, eng}, PL (players by id), regPlayer, teamKey, ALL() (the sides),
// multi() (3-4 players) and penWin() (side that won the half-time shootout, or null).
(root=>{
// Length (match minutes), multiplier and group of actions of each power-up. The texts and icons are in index.html.
// 'shot' (Sniper) can't be used any more (Jan 2, Lukas: too strong). It stays here so duels where it was already used keep their points.
const POWER={double:{dur:5,m:2},freeze:{dur:3},passer:{dur:5,m:3,cat:'pass'},wall:{dur:5,m:3,cat:'def'},shot:{dur:3,m:3,cat:'shot'}};
// The winner of the half-time shootout scores ×2 from 46′ to 50′
const PEN_FROM=46,PEN_DUR=5;
// Order of the numbers in the stat timeline (api/_tl.js). Only add at the end: saved timelines use it.
const TL_KEYS=['passes','passFail','keyPasses','shotsOn','shotsOff','dribbles','dribbleFail','tackles','interceptions','blocks','duelsWon','dribbledPast','foulsDrawn','fouls','offsides','saves','conceded','penWon','penCommitted','penMissed','penSaved'];
root.FLDScore=ctx=>{
const {S,PL,regPlayer,teamKey,ALL,multi,penWin}=ctx;
const POINTS={goal:40,assist:25,og:-15,yellow:-10,second:-15,red:-25};
// Stat points: from each player's running match totals (API-Football player statistics, updated about once a minute).
// [key, one, many, points, group]. Groups: pass / def / shot are what the boost power-ups multiply.
// Only stats API-Football really gives per player during a match. It has no "last-man tackle", hit post,
// corners per player, headers or pitch zones, so those can't score.
const STATDEF=[
  ['passes','completed pass','completed passes',1,'pass'],
  ['passFail','missed pass','missed passes',-1,'pass'],
  ['keyPasses','key pass','key passes',5,'pass'],
  ['shotsOn','shot on target','shots on target',6,'shot'],
  ['shotsOff','shot off target','shots off target',2,'shot'],
  ['dribbles','successful dribble','successful dribbles',4,''],
  ['dribbleFail','failed dribble','failed dribbles',-1,''],
  ['tackles','tackle','tackles',4,'def'],
  ['interceptions','interception','interceptions',4,'def'],
  ['blocks','block','blocks',4,'def'],
  ['duelsWon','duel won','duels won',2,'def'],
  ['dribbledPast','time dribbled past','times dribbled past',-2,''],
  ['foulsDrawn','foul won','fouls won',2,''],
  ['fouls','foul committed','fouls committed',-3,''],
  ['offsides','offside','offsides',-2,''],
  // Keepers (Dec 18, Lukas: nobody picked them). Simulator, 149 real matches, starters: keeper average 29 -> 56 pts
  // (outfield average ~61: DEF 65, MID 64, FWD 48). Was save +6, goal conceded -4.
  ['saves','save','saves',14,'def'],
  ['conceded','goal conceded (keeper)','goals conceded (keeper)',-2,''],
  ['penWon','penalty won','penalties won',10,''],
  ['penCommitted','penalty conceded','penalties conceded',-10,''],
  ['penMissed','penalty missed','penalties missed',-15,''],
  ['penSaved','penalty saved','penalties saved',20,'def']];
const STATBY=Object.fromEntries(STATDEF.map(x=>[x[0],x]));
const LIVE=new Set(['1H','HT','2H','ET','BT','P','LIVE','INT','SUSP']);
const FINAL=new Set(['FT','AET','PEN']);
// From the 80th minute every point counts double, and no power-up can be started any more.
const F10=80;
const matchMin=e=>e.min!=null?e.min:(e.el||0);
const CAPTAIN=false; // Lukas: no captain for now
const isBoost=t=>!!(POWER[t]&&POWER[t].m);
// Points of one event for player id that belong to a group (pass / def / shot). Goals count for 'shot', assists for 'pass'.
function catPts(e,id,cat){
  if(!cat)return e.pts[id]||0;
  if(e.type==='stats'&&e.d){let v=0;for(const k in e.d){const sd=STATBY[k];if(sd&&sd[4]===cat&&sd[3]>0)v+=sd[3]*e.d[k]}return v}
  const g=e.type==='var'&&e.ref?e.ref:e.type==='goal'?e:null;if(!g)return 0;const sg=e.type==='var'?-1:1;
  if(cat==='shot'&&g.player===id)return sg*POINTS.goal;
  if(cat==='pass'&&g.assist===id)return sg*POINTS.assist;
  return 0}
// ---- Real match (live polling or replay of a finished match) ----
function statsOf(raw){const s=(raw&&raw[0])||{};const n=v=>{const x=parseInt(v,10);return isNaN(x)?0:x};
  // API-Football gives passes.accuracy as the number of accurate passes for a single match (checked on a live match).
  // If it ever comes back as a percentage, convert using the total.
  const tot=n(s.passes&&s.passes.total);let acc=n(s.passes&&s.passes.accuracy);
  if(typeof (s.passes&&s.passes.accuracy)==='string'&&String(s.passes.accuracy).includes('%'))acc=Math.round(tot*acc/100);
  return {goals:n(s.goals&&s.goals.total),assists:n(s.goals&&s.goals.assists),yellow:n(s.cards&&s.cards.yellow),red:n(s.cards&&s.cards.red),
    tackles:n(s.tackles&&s.tackles.total),interceptions:n(s.tackles&&s.tackles.interceptions),shotsOn:n(s.shots&&s.shots.on),shotsOff:Math.max(0,n(s.shots&&s.shots.total)-n(s.shots&&s.shots.on)),
    keyPasses:n(s.passes&&s.passes.key),dribbles:n(s.dribbles&&s.dribbles.success),duelsWon:n(s.duels&&s.duels.won),foulsDrawn:n(s.fouls&&s.fouls.drawn),
    penWon:n(s.penalty&&s.penalty.won),penMissed:n(s.penalty&&s.penalty.missed),penSaved:n(s.penalty&&s.penalty.saved),penCommitted:n(s.penalty&&(s.penalty.commited??s.penalty.committed)),
    blocks:n(s.tackles&&s.tackles.blocks),offsides:n(s.offsides),dribbleFail:Math.max(0,n(s.dribbles&&s.dribbles.attempts)-n(s.dribbles&&s.dribbles.success)),dribbledPast:n(s.dribbles&&s.dribbles.past),
    conceded:/^G/i.test(String((s.games&&s.games.position)||''))?n(s.goals&&s.goals.conceded):0,
    saves:n(s.goals&&s.goals.saves),fouls:n(s.fouls&&s.fouls.committed),passes:Math.min(acc,tot||acc),passFail:Math.max(0,tot-acc),minutes:n(s.games&&s.games.minutes)}}
function statText(d){return STATDEF.map(([k,one,many])=>{const v=d[k]||0;return v?`${v>0?'+':''}${v} ${Math.abs(v)===1?one:many}`:''}).filter(Boolean).join(', ')}
function statParts(st,cat){return STATDEF.filter(x=>!cat||x[4]===cat).map(([k,one,many,p])=>[(st[k]||0)===1?one:many,st[k]||0,(st[k]||0)*p]).filter(x=>x[1])}
const statPoints=st=>statParts(st).reduce((s,x)=>s+x[2],0);
function eventPointsFromTotals(st){return st.goals*POINTS.goal+st.assists*POINTS.assist+(st.red?POINTS.red:st.yellow*POINTS.yellow)}
function parseEvents(raw,f){
  const out=[];const lastGoalBy={};
  (raw||[]).forEach((e,i)=>{
    // Cup matches: the kicks of the shootout after extra time come as goals too, and they are not match goals
    if(/shoot-?out/i.test(e.comments||''))return;
    const el=(e.time&&e.time.elapsed)||0,ex=(e.time&&e.time.extra)||0;
    const lbl=ex?`${el}+${ex}′`:`${el}′`;const ord=el+ex/100+i/100000;
    const team=teamKey(e.team);const pid=regPlayer(e.player,team);const aid=regPlayer(e.assist,team);
    const type=String(e.type||'').toLowerCase(),det=String(e.detail||'');
    if(type==='goal'){
      if(/missed/i.test(det))out.push({ord,el,lbl,type:'miss',team,player:pid,pts:{}});
      else if(/own/i.test(det))out.push({ord,el,lbl,type:'og',team,player:pid,pts:pid?{[pid]:POINTS.og}:{}});
      else{const pts={};if(pid)pts[pid]=POINTS.goal;if(aid)pts[aid]=POINTS.assist;const ev={ord,el,lbl,type:'goal',team,player:pid,assist:aid,pts,pen:/penalty/i.test(det)};out.push(ev);if(pid)lastGoalBy[pid]=ev}
    }else if(type==='card'){
      if(/second/i.test(det))out.push({ord,el,lbl,type:'second',team,player:pid,pts:pid?{[pid]:POINTS.second}:{}});
      else if(/red/i.test(det))out.push({ord,el,lbl,type:'red',team,player:pid,pts:pid?{[pid]:POINTS.red}:{}});
      else out.push({ord,el,lbl,type:'yellow',team,player:pid,pts:pid?{[pid]:POINTS.yellow}:{}});
    }else if(type==='var'){
      if(/goal (cancelled|disallowed)/i.test(det)&&pid&&lastGoalBy[pid]&&!lastGoalBy[pid].voided){const g=lastGoalBy[pid];g.voided=true;const pts={};for(const k in g.pts)pts[k]=-g.pts[k];out.push({ord,el,lbl,type:'var',team,player:pid,ref:g,pts})}
      else out.push({ord,el,lbl,type:'varinfo',team,player:pid,text:det,pts:{}});
    }else if(type==='subst'){
      out.push({ord,el,lbl,type:'sub',team,player:pid,assist:aid,pts:{}});
    }
  });
  return out.sort((a,b)=>a.ord-b.ord);
}
// Who is on the pitch, and when each player left it (sub off, red card). x = API-Football fixture by id.
function pitchState(x){const on=new Set();
  (x.lineups||[]).forEach(t=>{const k=teamKey(t.team);(t.startXI||[]).forEach(p=>{const id=regPlayer(p.player,k);if(id){on.add(id);PL[id].starter=true}})});
  return pitchFrom(parseEvents(x.events,null),on)}
function pitchFrom(evs,on){const known=on.size>0,exit={};
  evs.forEach(e=>{
    if(e.type==='sub'&&e.player&&e.assist){let out=e.player,inn=e.assist;if(known&&!on.has(out)&&on.has(inn)){out=e.assist;inn=e.player}on.delete(out);on.add(inn);if(!exit[out])exit[out]=e}
    else if((e.type==='red'||e.type==='second')&&e.player){on.delete(e.player);if(!exit[e.player])exit[e.player]=e}});
  return {on,exit}}
// Joining a match already in progress: only what happens from that moment counts.
// The duel's start = {el, keys (events already shown), base (picked players' stats at that moment)}.
const evKey=e=>e.type+'|'+(e.player||'')+'|'+e.lbl;
function statDiff(cur,base){if(!base)return cur;const o={};for(const k in cur)o[k]=Math.max(0,(cur[k]||0)-(base[k]||0));if(cur.red&&base.red)o.red=0;return o}
// ---- Stat timeline (Lukas, Dec 7): no more big chunks of points ----
// API-Football sends passes, tackles, saves… as running totals that arrive late and in chunks. The server notes the
// minute each player's totals changed (api/_tl.js) and sends that list with the match, the same for every phone.
// Each chunk is spread evenly over the minutes since that player's previous change (or since he came on), so a
// power-up, the Final 10′ ×2 and the shootout ×2 only multiply the share inside their minutes.
// Goals, assists, cards and subs keep their exact minute. api/_tl.js uses the same TL_KEYS.
const tlCmp=(a,b)=>a[0]-b[0]||a[1]-b[1];
// The minutes after a (exclusive) up to b (inclusive), as [el, extra]; added time is 45+1, 45+2…, 90+1…
function tlSlots(a,b){if(tlCmp(b,a)<=0)return [b];const out=[];
  if(b[0]===a[0]){for(let x=a[1]+1;x<=b[1];x++)out.push([b[0],x]);return out.length?out:[b]}
  for(let m=a[0]+1;m<=b[0];m++)out.push([m,0]);for(let x=1;x<=b[1];x++)out.push([b[0],x]);return out}
const evAt=e=>[e.el||0,Math.max(0,Math.round(((e.ord||0)-(e.el||0))*100))];
// Lines for player id from timeline x.tl. base = his totals when the duel started (only what comes after counts).
function tlPieces(x,id,base,startEl){
  const num=String(id).startsWith('p')?id.slice(1):null,log=num&&x.tl&&x.tl[num];if(!log||!log.length||!PL[id])return [];
  const evs=parseEvents(x.events,null);
  const on=(x.lineups||[]).some(t=>(t.startXI||[]).some(p=>p.player&&'p'+p.player.id===id));
  const subOn=on?null:evs.find(e=>e.type==='sub'&&(e.player===id||e.assist===id));
  const exitE=pitchFrom(evs,new Set((x.lineups||[]).flatMap(t=>(t.startXI||[]).map(p=>p.player&&p.player.id?'p'+p.player.id:null)).filter(Boolean))).exit[id];
  const exitAt=exitE?evAt(exitE):null;
  let prev=subOn?evAt(subOn):[0,0];if(base&&startEl!=null&&tlCmp([startEl,0],prev)>0)prev=[startEl,0];
  const cum=TL_KEYS.map(()=>0),line=TL_KEYS.map(k=>base?base[k]||0:0),fromLog=TL_KEYS.map(()=>!base),out=[];
  // Dec 15 (Lukas): a goal is always a shot on target, at the goal's exact minute. Pin it there; only the rest is spread.
  const goals=evs.filter(e=>e.type==='goal'&&e.player===id&&tlCmp(evAt(e),prev)>0),pinned=new Set();
  log.forEach(r=>{
    for(let j=2;j+1<r.length;j+=2)cum[r[j]]+=r[j+1];
    let at=[r[0],r[1]];const late=exitAt&&tlCmp(at,exitAt)>0;if(late)at=exitAt;
    const up={},down={};let any=false;
    TL_KEYS.forEach((k,j)=>{const v=cum[j]-line[j];if(v>0){up[k]=v;line[j]=cum[j];fromLog[j]=true;any=true}
      else if(v<0&&fromLog[j]){down[k]=v;line[j]=cum[j];any=true}});
    if(!any)return;
    if(up.shotsOn)for(const g of goals){if(!up.shotsOn)break;if(pinned.has(g)||tlCmp(evAt(g),at)>0)continue;pinned.add(g);up.shotsOn--;
      const [gel,gex]=evAt(g),d1={shotsOn:1};out.push({ord:gel+gex/100+0.009,el:gel,lbl:gel+(gex?'+'+gex:'')+'′',type:'stats',tl:1,team:PL[id].team,player:id,text:statText(d1),d:d1,pts:{[id]:statPoints(d1)}})}
    if(up.shotsOn===0)delete up.shotsOn;
    if(!Object.keys(up).length&&!Object.keys(down).length){prev=tlCmp(at,prev)>0?at:prev;return}
    const sl=tlSlots(prev,at),n=sl.length;prev=tlCmp(at,prev)>0?at:prev;
    const parts=sl.map(()=>({}));
    for(const k in up){const v=up[k];sl.forEach((_,i)=>{const q=Math.floor(v*(i+1)/n)-Math.floor(v*i/n);if(q)parts[i][k]=q})}
    for(const k in down)parts[n-1][k]=(parts[n-1][k]||0)+down[k];
    sl.forEach(([el,ex],i)=>{const d=parts[i];if(!Object.keys(d).length)return;
      const atExit=exitAt&&tlCmp([el,ex],exitAt)===0;
      out.push({ord:atExit?exitE.ord-0.00001:el+ex/100+0.009,el,lbl:el+(ex?'+'+ex:'')+'′',type:'stats',tl:1,team:PL[id].team,player:id,text:statText(d),d,pts:{[id]:statPoints(d)}})})});
  return out}
function holderOf(id){return ALL().find(j=>segsOf(j).some(g=>g.id===id))}
// Each side has 2 slots. A slot changes hands when its player is subbed off (the player coming on takes over)
// or when its owner uses the one swap per game. Each spell in a slot is a "seg".
function segsOf(i){
  const E=S.eng,segs=S.picks[i].map((id,k)=>({id,k,how:'pick'})),cur=segs.slice();
  if(!E||!E.shown)return segs;
  if(E.memo&&E.memo[i])return E.memo[i]; // server: nothing changes during the calculation, so work it out once
  const shown=E.shown();
  const onPitch=new Set(Object.values(PL).filter(p=>p.starter).map(p=>p.id));const known=onPitch.size>0;
  const changes=[...shown.filter(e=>e.type==='sub').map(e=>({ord:e.ord,sub:e})),...(S.swaps||[]).filter(w=>w.owner===i).map(w=>({ord:w.ord,sw:w}))].sort((a,b)=>a.ord-b.ord);
  changes.forEach(c=>{
    if(c.sub){const e=c.sub;if(!e.player||!e.assist)return;
      // Who went off? API-Football normally lists the player going off first; the lineup confirms it when known.
      let out=e.player,inn=e.assist;if(known&&!onPitch.has(out)&&onPitch.has(inn)){out=e.assist;inn=e.player}
      onPitch.delete(out);onPitch.add(inn);
      const k=cur.findIndex(x=>x.id===out);if(k<0||cur.some(x=>x.id===inn))return;
      const old=cur[k];old.to=e.lbl;old.endHow='sub';const n={id:inn,k,how:'sub',fromLbl:e.lbl,prev:old.id};segs.push(n);cur[k]=n}
    else{const w=c.sw,old=cur[w.k];if(w.pend||!old||old.id!==w.out)return;
      old.to=w.lbl;old.endHow='swap';old.endKeys=new Set(w.keys);old.endSnap=w.snapOut;old.endAt=w.from;if(old.swapAt==null)old.swapAt=w.from;
      const n={id:w.in,k:w.k,how:'swap',fromLbl:w.lbl,prev:old.id,startKeys:new Set(w.keys),startSnap:w.snapIn,swapAt:w.from,startAt:w.from};segs.push(n);cur[w.k]=n}
  });
  if(E.memo)E.memo[i]=segs;
  return segs;
}
// A timeline stat line belongs to whoever held the player at that minute (before or after a trade)
// Dec 15 (Lukas): a trade splits points by the real minute, not by what had arrived when the trade started.
// Goals, assists, cards: the exact minute of the event (an assist is at the goal's minute), even when the API sends
// it late. Passes, tackles, shots…: the minute from the server's stat timeline (an estimate, see api/_tl.js).
// Match minute of an event or timeline line, counted like nowMin(): added time after 90 goes on (90+3 = 93).
const evMin=e=>{const el=e.el||0;return el>=90?el+Math.max(0,Math.floor(((e.ord||el)-el)*100+1e-6)):el};
const byMin=(g,e)=>g.swapAt!=null&&!e.spread&&e.el!=null&&(e.tl||e.type!=='stats')&&S.eng&&S.eng.kind==='real'&&!S.eng.replay;
// A spell can start with one trade and end with another: its own start and end minutes
const sAt=g=>g.startAt!=null?g.startAt:g.startKeys?g.swapAt:null,eAt=g=>g.endAt!=null?g.endAt:g.endKeys?g.swapAt:null;
const segHas=(g,e)=>byMin(g,e)?(g.startKeys?evMin(e)>=sAt(g):true)&&(g.endKeys?evMin(e)<eAt(g):true):(!g.startKeys||!g.startKeys.has(evKey(e)))&&(!g.endKeys||g.endKeys.has(evKey(e)));
function segPts(g,t){
  const E=S.eng;if(!g.startKeys&&!g.endKeys)return t.pp[g.id]||0;
  // With the server timeline, stat lines are counted by minute too; without it (timeline down, or nothing in it for this
  // player), the stats snapshot taken when the trade started
  const tl=E.kind==='real'&&!E.replay&&g.swapAt!=null&&!!(E.tlX&&E.tlX.tl&&(E.tlX.tl[String(g.id).slice(1)]||[]).length);
  let v=0,lines=0;E.shown().forEach(e=>{if(!e.pts[g.id])return;if(e.tl)lines+=e.pts[g.id];if((e.type!=='stats'||E.kind==='sim'||(tl&&e.tl))&&segHas(g,e))v+=e.pts[g.id]});
  if(E.kind==='real'){
    const all=E.stats[g.id];
    if(E.final&&all){
      // Official totals. The timeline lines are already counted above: only a late correction is left, for whoever holds
      // him at the end (Dec 23: the whole total used to be shared out a second time). No timeline: shared by minutes held.
      if(tl)v+=g.endKeys?0:statPoints(all)-lines;
      else{const max=Math.max(90,E.maxMin),fr=((g.endKeys?Math.min(max,eAt(g)||0):max)-(g.startKeys?Math.min(max,sAt(g)||0):0))/max;v+=Math.round(statPoints(all)*fr)}
    }else if(!E.replay&&!tl)v+=statPoints(statDiff(g.endSnap||all||{},g.startSnap||null));
  }
  return v;
}
// Negative Points and Shield are gone (Nov 27, Dec 1), so nothing is ever blocked any more. Kept so old code paths stay inert.
function blockedNegs(){return new Set()}
// Freeze: is player id of side i frozen by an opponent at the time of event e?
const isFrozen=(side,id,e)=>!e.spread&&e.el!=null&&S.powers.some(p=>p.type==='freeze'&&p.target===id&&p.owner!==side&&e.el>=p.from&&e.el<p.from+POWER.freeze.dur&&!p.seen.includes(e.ord));
// Points of event e for side i, without the plus points of frozen players (used by the Final 10′ and penalty ×2)
function liveEvPts(i,e){if(!e.pts)return 0;return segsOf(i).reduce((x,g)=>{const v=e.pts[g.id];if(!v||!segHas(g,e))return x;return x+(v>0&&isFrozen(i,g.id,e)?0:v)},0)}
function powerAdjust(){
  const E=S.eng,adj=ALL().map(()=>({})),per=S.powers.map(()=>0);
  if(!E||!S.powers.length)return {adj,per};
  const blk=blockedNegs();
  E.shown().filter(e=>!e.spread&&e.el!=null).forEach(e=>{for(const id in e.pts){const v=e.pts[id];if(!v)continue;
    ALL().forEach(side=>{
      const act=S.powers.map((p,k)=>[p,k]).filter(([p])=>POWER[p.type]&&p.target===id&&!blk.has(p)&&(isBoost(p.type)?p.owner===side:p.owner!==side)&&e.el>=p.from&&e.el<p.from+POWER[p.type].dur&&!p.seen.includes(e.ord));
      if(!act.length)return;
      let val=v;const neg=act.find(([p])=>p.type==='neg');
      act.forEach(([p,k])=>{if(!isBoost(p.type))return;const P=POWER[p.type],x=(P.m-1)*catPts(e,id,P.cat);if(x){val+=x;per[k]+=x}});
      if(neg&&val>0){per[neg[1]]-=2*val;val=-val}
      const frz=act.find(([p])=>p.type==='freeze');
      if(frz&&val>0){per[frz[1]]-=val;val=0}
      adj[side][id]=(adj[side][id]||0)+val-v;
    })}});
  // Replays get full-match stats only at the end, so spread them evenly over the minutes the player was on the pitch
  if(E.kind==='real'&&E.replay&&E.final){
    S.powers.forEach((p,k)=>{if(!p.target||blk.has(p)||!POWER[p.type])return;const st=E.stats[p.target];if(!st||!st.minutes)return;const P=POWER[p.type];
      const sp=P.cat?statParts(st,P.cat).filter(r=>r[2]>0).reduce((x,r)=>x+r[2],0)*(P.m-1):isBoost(p.type)?statPoints(st)*(P.m-1):statPoints(st);if(!sp)return;
      const sub=E.events.find(e=>e.type==='sub'&&(e.assist===p.target||e.player===p.target));
      const start=sub&&Math.abs((90-sub.el)-st.minutes)<Math.abs(sub.el-st.minutes)?sub.el:0,end=start+st.minutes;
      const ov=Math.max(0,Math.min(end,p.from+POWER[p.type].dur)-Math.max(start,p.from));if(!ov)return;
      const v=Math.round(sp*ov/st.minutes);
      const d=isBoost(p.type)?v:(v>0?(p.type==='freeze'?-v:-2*v):0);if(!d)return;
      const side=isBoost(p.type)?p.owner:multi()?holderOf(p.target):1-p.owner;if(side==null)return;per[k]+=d;adj[side][p.target]=(adj[side][p.target]||0)+d});
  }
  return {adj,per};
}
function f10Bonus(i){const E=S.eng;if(!E||!E.shown)return 0;let v=0;
  E.shown().forEach(e=>{if(e.type==='power'||e.type==='swap')return;const p=liveEvPts(i,e);if(!p)return;
    if(e.spread){v+=Math.round(p*Math.max(0,(E.maxMin||90)-F10)/(E.maxMin||90))}else if(matchMin(e)>=F10)v+=p});
  return v}
const inBoost=e=>!e.spread&&(e.half==null||e.half===2)&&matchMin(e)>=PEN_FROM&&matchMin(e)<PEN_FROM+PEN_DUR&&matchMin(e)<F10;
function penBonus(i){if(penWin()!==i)return 0;const E=S.eng;if(!E||!E.shown)return 0;let v=0;
  E.shown().forEach(e=>{if(e.type==='power'||e.type==='swap')return;const p=liveEvPts(i,e);if(!p)return;
    if(e.spread)v+=Math.round(p*PEN_DUR/(E.maxMin||90));else if(inBoost(e))v+=p});
  return v}
// Score for one side: every spell in its slots, power-ups, and the captain bonus (captain slot counts ×1.5)
function sideScore(i,t,a){
  t=t||S.eng.tally();a=a||powerAdjust();
  const rows=segsOf(i).map(g=>({...g,pts:segPts(g,t)}));
  const ids=[...new Set(rows.map(r=>r.id))];
  const adjOf=id=>a.adj[i][id]||0;
  let total=rows.reduce((x,r)=>x+r.pts,0)+ids.reduce((x,id)=>x+adjOf(id),0);
  const ck=CAPTAIN&&S.capt?S.capt[i]:null;let cap=0;
  if(ck!=null){const cs=rows.filter(r=>r.k===ck);const base=cs.reduce((x,r)=>x+r.pts,0)+[...new Set(cs.map(r=>r.id))].reduce((x,id)=>x+adjOf(id),0);cap=Math.round(base*0.5)}
  const f10=f10Bonus(i),pen=penBonus(i);
  return {rows,adjOf,cap,f10,pen,total:total+cap+f10+pen};
}

// ================= What a duel counts from one match update =================
// x = API-Football fixture by id (+ x.tl, the server's stat timeline). Everything in it: events and players' totals
function readMatch(x){
  const evs=parseEvents(x.events,null),raw={};
  (x.players||[]).forEach(t=>{const k=teamKey(t.team);(t.players||[]).forEach(pp=>{const id=regPlayer(pp.player,k);if(id)raw[id]=statsOf(pp.statistics)})});
  return {evs,raw}}
// Only what comes after the duel's start (kick) counts
// Duel started during the match (kick.late, Dec 27): stats and events arrive minutes late, so what was already known at the
// start says nothing. Only the real minute counts: after [kick.el, kick.ex]. Goals and stats from before never score.
const lateAt=e=>[e.el||0,Math.max(0,Math.floor(((e.ord||0)-(e.el||0))*100+1e-6))];
const afterKick=(e,kick)=>tlCmp(lateAt(e),[kick.el,kick.ex||0])>0;
const sumLines=l=>l.reduce((o,e)=>{for(const k in e.d)o[k]=(o[k]||0)+e.d[k];return o},{});
function sinceKick(evs,raw,kick,x){
  if(kick&&kick.late){const known=new Set(kick.keys||[]);
    // A sub that happened before but arrives now still counts: the player coming on takes over the slot
    evs=evs.filter(e=>e.type==='sub'?!known.has(evKey(e)):afterKick(e,kick)&&!(e.type==='var'&&e.ref&&!afterKick(e.ref,kick)));
    const st={};for(const id in raw){const l=x&&x.tl&&x.tl[id.slice(1)];
      st[id]=l&&l.length?{minutes:raw[id].minutes,...sumLines(tlPieces(x,id,null,null).filter(e=>afterKick(e,kick)))}:statDiff(raw[id],kick.base&&kick.base[id]);
      const o=st[id];o.goals=o.assists=o.yellow=o.red=0;
      evs.forEach(e=>{const g=e.type==='var'?e.ref:e,n=e.type==='var'?-1:1;if(!g)return;
        if(g.type==='goal'){if(g.player===id)o.goals+=n;if(g.assist===id)o.assists+=n}
        else if(g.player===id&&g.type==='yellow')o.yellow+=n;else if(g.player===id&&(g.type==='red'||g.type==='second'))o.red+=n})}
    return {evs,st,maxMin:Math.max(90,...evs.map(e=>e.el+1))}}
  if(kick){const skip=new Set(kick.keys||[]);evs=evs.filter(e=>!skip.has(evKey(e))&&!(e.type==='var'&&e.ref&&skip.has(evKey(e.ref))))}
  const st={};for(const id in raw)st[id]=kick?statDiff(raw[id],kick.base&&kick.base[id]):raw[id];
  return {evs,st,maxMin:Math.max(90,...evs.map(e=>e.el+1))}}
// One stat line per minute for every player held by someone in this duel (picks, trades, and the subs who took their place)
function tlFeed(x,kick){
  const held=new Set(ALL().flatMap(i=>S.picks[i]));(S.swaps||[]).forEach(w=>{held.add(w.in);held.add(w.out)});
  parseEvents(x.events,null).forEach(e=>{if(e.type==='sub'&&e.player&&e.assist){if(held.has(e.player))held.add(e.assist);else if(held.has(e.assist))held.add(e.player)}});
  if(kick&&kick.late)return [...held].flatMap(id=>tlPieces(x,id,null,null).filter(e=>afterKick(e,kick)));
  const kb=kick&&kick.base||{};
  return [...held].flatMap(id=>tlPieces(x,id,kb[id]||null,kick&&kb[id]?kick.el:null))}
// Points of every player, power-ups and ×2 not included
function playerPts(E){
  const pp={};
  if(E.final&&Object.keys(E.stats).length&&!(E.kick&&E.kick.late)){
    // Full-time reconciliation from official player totals
    E.events.forEach(e=>{for(const k in e.pts)pp[k]=(pp[k]||0)+e.pts[k]}); // fallback for players without stats
    for(const id in E.stats){pp[id]=eventPointsFromTotals(E.stats[id])+statPoints(E.stats[id])+E.events.filter(e=>e.type==='og'&&e.player===id).reduce((x,e)=>x+(e.pts[id]||0),0)}
  }else{
    E.shown().filter(e=>e.type!=='stats').forEach(e=>{for(const k in e.pts)pp[k]=(pp[k]||0)+e.pts[k]});
    if(!E.replay)for(const id in E.stats)pp[id]=(pp[id]||0)+statPoints(E.stats[id]);
  }
  return pp}
return {POWER,PEN_FROM,PEN_DUR,TL_KEYS,POINTS,STATDEF,STATBY,LIVE,FINAL,F10,matchMin,CAPTAIN,isBoost,catPts,statsOf,statText,statParts,statPoints,eventPointsFromTotals,parseEvents,pitchState,pitchFrom,evKey,statDiff,tlCmp,tlSlots,evAt,tlPieces,holderOf,segsOf,evMin,byMin,sAt,segHas,segPts,blockedNegs,isFrozen,liveEvPts,powerAdjust,f10Bonus,inBoost,penBonus,sideScore,readMatch,sinceKick,tlFeed,playerPts,eAt};
};
Object.assign(root.FLDScore,{POWER,TL_KEYS,PEN_FROM,PEN_DUR});
})(globalThis);
