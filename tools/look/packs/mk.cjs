// Renders the packs of the opening (packopen.js) with three.js. In a folder /tmp/m: npm i three@0.188.0, copy this folder's files there, then
//   node mk.cjs jobs.json 7788   (jobs = [{ n: 'gold-body', a: ['gold','body',0,1240,2000] }, { n: 'gold-s00', a: ['gold','strip',q,1240,2000] }, ...], q = the 24 steps below)
//   python3 pack_sheets.py out <repo>/img/look
// q: 0 .07 .14, .2 to .36 by .02, then .412 to .984 by .052
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const M={'.js':'text/javascript','.html':'text/html'};http.createServer((q,r)=>{fs.readFile('/tmp/m'+q.url.split('?')[0],(e,d)=>{r.writeHead(e?404:200,{'content-type':M[path.extname(q.url)]||'x'});r.end(d||'')})}).listen(+process.argv[3]);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,300)));
await p.goto('http://127.0.0.1:'+process.argv[3]+'/pack.html');await p.waitForFunction('window.ready');const jobs=JSON.parse(fs.readFileSync(process.argv[2]));fs.mkdirSync('/tmp/m/out',{recursive:true});
for(const j of jobs){const u=await p.evaluate(a=>shot(...a),j.a);fs.writeFileSync('/tmp/m/out/'+j.n+'.png',Buffer.from(u.split(',')[1],'base64'))}
fs.writeFileSync('/tmp/m/out/seam.json',JSON.stringify(await p.evaluate(()=>seam(1240,2000))));process.exit()})()
