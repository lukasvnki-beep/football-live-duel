// Match stats without a duel (Dec 27): live minute on the match list, players of the match, player sheet, the same sheet in a
// duel, a match ending while the list is on screen. For every player: total = blocks = details = minute by minute.
// Local only, under a minute per language: node tools/sim/matchstats.mjs [folder for screenshots] [languages=fr] [width=390]
import {createRequire} from 'node:module';import {execSync} from 'node:child_process';import fs from 'node:fs';
const req=createRequire(import.meta.url);let pw;try{pw=req('playwright')}catch(e){pw=req(execSync('npm root -g').toString().trim()+'/playwright')}const {chromium}=pw,DIR=process.argv[2]||'/tmp/matchstats';fs.mkdirSync(DIR,{recursive:true});
const {startRedis,startServer,addFixture,replayIds,FX,football}=await import('./server.mjs');
const rd=await startRedis(6841),srv=await startServer({port:8841,redisPort:6841}),ids=replayIds(),now=Date.now();
const A=addFixture(1,ids[2],1,now-80*6e4),B=addFixture(2,ids[5],2,now-170*6e4),C=addFixture(3,ids[8],3,now+40*6e4);C.noLu=true;const D=addFixture(4,ids[10],4,now-50*6e4);
for(let k=1;k<=80;k+=1){A.k=k;await football({path:'fixtures',id:'1'})}for(let k=1;k<=30;k++){D.k=k;await football({path:'fixtures',id:'4'})}for(let k=1;k<=B.P.FINAL;k++){B.k=k;await football({path:'fixtures',id:'2'})}
const br=await chromium.launch(),errs=[];let bad=0;const ok=(m,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'BUG ',m,x??'')};
for(const L of (process.argv[3]||'fr').split(',')){const W=+(process.argv[4]||390);A.k=80;
const ctx=await br.newContext({viewport:{width:W,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});await ctx.addInitScript(l=>{for(const[k,v]of[['fld.lang',l],['fld.onboarded',1],['fld.tutDone',1]])localStorage.setItem(k,JSON.stringify(v))},L);
const p=await ctx.newPage();await p.clock.install();p.on('pageerror',e=>errs.push(L+String(e.stack).slice(0,300)));const T=s=>p.textContent(s);
const calls=[];p.on('request',r=>{if(r.url().includes('/api/football'))calls.push(r.url().split('?')[1])});
const shot=async n=>{await p.waitForTimeout(350);await p.screenshot({path:`${DIR}/${L}${W}-${n}.png`});const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(w>0)ok(L+' '+n+' too wide',false,w)};
await p.goto('http://127.0.0.1:8841/');await p.waitForSelector('.mrow.st');await p.waitForTimeout(1500);await shot('1home');ok('three cards with stats, two live',await p.$$eval('.mrow.st',a=>a.length)===3&&await p.$$eval('.mrow .lvm.on',a=>a.length)===2);
A.k=82;await p.waitForTimeout(500);ok('one live call per minute',calls.filter(c=>c.includes('live=all')).length<=1,calls.length);
ok('Challenge kept on both live matches, faded after 60',await p.$$eval('.mrow.st .mcta',a=>a.length)===2&&await p.$('.mrow[data-f=r1] .mcta.late')&&await p.$('.mrow[data-f=r4] .mcta:not(.late)')&&await p.$('.mrow[data-f=r2] .mst'));
await p.click('.mrow[data-f=r1] .mcta');await p.waitForTimeout(900);await shot('1late');ok('too late: said why, no sheet',/60/.test(await p.evaluate(()=>[...document.querySelectorAll('[class*=toast],[id*=toast]')].map(e=>e.textContent).join()))&&!(await p.$('#mgo')));await p.clock.fastForward(6e3);
await p.click('.mrow[data-f=r1] .nm');await p.waitForSelector('.plrow');await shot('2match');
const pts=await p.$$eval('.plrow .pt',a=>a.map(x=>+x.textContent.replace('−','-')));ok('sorted',pts.every((v,i)=>!i||pts[i-1]>=v),pts.length);
const pick=async i=>{await p.click(`.plrow >> nth=${i}`);await p.waitForSelector('.pd')};
await pick(0);await shot('3player');ok('last 10 minutes and blocks',await p.$('.pd-f')&&await p.$$eval('.pd-g>div',a=>a.length)>5);ok('no tabs, no %',!(await p.$('.mvseg'))&&!/%/.test(await T('.pd')+await T('.pls')));await p.click('[data-det="1"]');await shot('4details');
await p.click('[data-close]');ok('closed',!(await p.$('#mvsheet')));
let wrong=0;for(let i=0;i<pts.length;i++){await pick(i);const n=x=>+x.replace('−','-').replace('+',''),blk=(await p.$$eval('.pd-g b',a=>a.map(e=>e.textContent))).reduce((t,x)=>t+n(x),0),more=await p.$('[data-det="1"]');if(!more){if(blk||pts[i]){wrong++;console.log(i,'no blocks')}await p.click('[data-close]');continue}await more.click();const r=await p.evaluate(()=>{const n=x=>+x.textContent.replace('−','-').replace('+','');const big=n(document.querySelector('.pd-h .big span'));let top=0,min=0,m=false;document.querySelectorAll('.pd-d>*').forEach(e=>{if(e.nodeName==='DIV'){const b=e.querySelector(':scope>b');if(!b)return;e.classList.contains('m')?min+=n(b):top+=n(b)}});return [big,top,min]});if(r.some(v=>v!==r[0])||blk!==r[0]){wrong++;console.log(i,blk,r)}await p.click('[data-close]')}
ok('totals = blocks = details = minutes',!wrong,wrong);
for(const[i,t]of(await p.$$eval('.plrow small',a=>a.map(x=>x.textContent))).entries())if(/^GK/.test(t)){await pick(i);await shot('6keeper');await p.click('[data-close]');break}
await p.click('#back');await p.waitForSelector('.mrow.st');await p.click('.mrow.st:has(.lvm:not(.on))');await p.waitForSelector('.plrow');await pick(1);await shot('7ended');await p.click('[data-close]');await p.click('#back');
// The match goes on, then ends, while the list is on screen
const min=()=>T('.mrow[data-f=r1] .lvm'),a0=await min();A.k=95;await p.clock.fastForward(61e3);await p.waitForTimeout(500);ok('minute moves',await min()!==a0,a0+' > '+await min());
const st=await p.evaluate(()=>FLDApp.S.fixtures.find(f=>f.apiId===1).goals);A.k=A.P.FINAL+1;await p.clock.fastForward(61e3);await p.waitForTimeout(700);ok('ended by itself',!(await p.$('.mrow[data-f=r1] .lvm.on'))&&!(await p.$('.mrow[data-f=r1] .mcta')),JSON.stringify(st));
// The sheet inside a duel against the computer
await p.evaluate(async()=>{const x=(await(await fetch('/api/football?path=fixtures&id=4')).json()).response[0],k=s=>'t'+x.teams[s].id,T=s=>({name:x.teams[s].name,short:x.teams[s].name.slice(0,3).toUpperCase(),color:'#334155'}),pl=[];
x.lineups.forEach((l,i)=>l.startXI.slice(6,8).forEach(({player:q})=>pl.push({id:'p'+q.id,team:k(i?'away':'home'),name:q.name,pos:'MID',num:q.number})));
const fx={id:'r4',apiId:4,kind:'real',home:k('home'),away:k('away'),kickoff:x.fixture.date,status:x.fixture.status.short,elapsed:x.fixture.status.elapsed,goals:x.goals,homeTeam:x.teams.home,awayTeam:x.teams.away};
localStorage.setItem('fld.active',JSON.stringify({title:'T',names:['You','Computer'],np:2,mode:'cpu',fx,teams:{[fx.home]:T('home'),[fx.away]:T('away')},picks:[[pl[0].id,pl[2].id],[pl[1].id,pl[3].id]],players:pl,start:{el:0,keys:[],base:{}}}))});
await p.reload();await p.waitForTimeout(1500);if(!(await p.$('#board')))await p.click('#resume');await p.waitForSelector('#board');await p.waitForTimeout(1500);await p.click('#taball');await p.click('.aprow.held');await p.waitForSelector('#sheet .pd');await shot('8duel');ok('same points as the list',await T('.aprow.held .ap')==='+'+await T('.pd-h .big span'));
await p.click('#sheet [data-det="1"]');ok('details in the duel',await p.$('#sheet .pd-d'));await p.click('#sheet [data-close]');ok('duel goes on',await p.$('#board'));
await ctx.close()}
console.log('BUGS FOUND:',bad+errs.length||'none',errs.join('\n'));await br.close();srv.close?.();rd.kill();process.exit(bad+errs.length?1:0)
