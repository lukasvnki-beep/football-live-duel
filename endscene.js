// End of a duel (Dec 23, Lukas): both players' avatars on the wet asphalt of a small stadium at night, in the snow.
// The winner plays their celebration, the loser freezes and looks down, the points climb to the final score.
// - The place is ONE picture (/img/stadium-night.webp) loaded during the match, with everything else drawn live on top:
//   so every skin works and there is no video to download.
// - The avatars are the same boxes as everywhere (avatar3d.js), drawn here by the graphics chip (WebGL2, no library) with
//   floodlights, real shadows, cloth, metal and their reflection in the puddle. Only this screen does that.
// - Slow phones: quality 2 (all) > 1 (less sharp, no reflection) > 0 (the app's usual flat avatars on the same picture).
//   Measured while it plays, then remembered 4 days on the phone.
// Loaded by avatar.js (preEnd) once a duel is live.
(function () {
  'use strict';
  const PLATE = '/img/stadium-night.webp', MASK = '/img/stadium-puddle.webp';
  // The camera that took the picture. All in parts of the picture's height: horizon, focal length; D = distance to the avatars (in blocks)
  const HOR = .567, F = 1.42, D = 106, CAMH = 15.7, RATIO = 1080 / 1912;
  const X = 8.2, COUNT = 1900, HOLD = 500, LIFE = 9500; // ms: points climbing, silence before the result, closes by itself
  const FL = norm([-.62, .50, -.60]), FR = norm([.62, .46, -.62]), KEY = norm([.30, .72, .62]);
  function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }

  // ---------- quality ----------
  const saved = () => { try { const r = JSON.parse(localStorage.getItem('fld.es')); return r && Date.now() - r.at < 4 * 864e5 ? r.q : 2; } catch (e) { return 2; } };
  const save = q => { try { localStorage.setItem('fld.es', JSON.stringify({ q, at: Date.now() })); } catch (e) {} };

  // ---------- the pictures ----------
  let pics = null;
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src; });
  function preload() {
    if (!pics) { const S = window.FLDEnd.src || {}; pics = Promise.all([img(S.plate || PLATE), img(S.mask || MASK)]); pics.catch(() => { pics = null; }); }
    return pics;
  }

  // ---------- shaders ----------
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
  const LIGHTS = `const vec3 KEY=vec3(${KEY.map(f).join()}),FL=vec3(${FL.map(f).join()}),FR=vec3(${FR.map(f).join()});
`;
  function f(x) { return x.toFixed(5); }
  const VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUv; layout(location=3) in vec3 aHalf;
layout(location=4) in vec3 aLoc; layout(location=5) in vec4 aInf; layout(location=6) in vec4 aCol;
uniform vec4 uN[96]; uniform float uFlip; uniform vec4 uP; uniform mat4 uL; uniform mat4 uK; uniform mat4 uB; uniform int uPass;
out vec3 vW,vN,vH,vLoc,vX,vY,vZ; out vec2 vUv; out vec4 vCol,vInf; out vec4 vSk,vSb;
void main(){
  int n=int(aInf.x)*3; vec4 p=vec4(aPos,1.), a=uN[n],b=uN[n+1],c=uN[n+2];
  vec3 w=vec3(dot(a,p),dot(b,p),dot(c,p)); vW=w;
  vX=vec3(a.x,b.x,c.x); vY=vec3(a.y,b.y,c.y); vZ=vec3(a.z,b.z,c.z);
  vN=aNrm; vH=aHalf; vLoc=aLoc; vUv=aUv; vCol=aCol; vInf=aInf; vSk=uK*vec4(w,1.); vSb=uB*vec4(w,1.);
  if(uPass==1){ gl_Position=uL*vec4(w,1.); return; }
  w.y*=uFlip; float d=${f(D)}-w.z;
  // uP: x = how wide the screen part is compared to its height
  gl_Position=vec4(${f(F)}*w.x*2./uP.x, ${f(F)}*(w.y-${f(CAMH)})*2.+(1.-2.*${f(HOR)})*d, (d-60.)/80.*d*2.-d, d);
}`;
  const FS = HEAD + LIGHTS + `
in vec3 vW,vN,vH,vLoc,vX,vY,vZ; in vec2 vUv; in vec4 vCol,vInf; in vec4 vSk,vSb;
uniform sampler2D uT; uniform sampler2DShadow uSk,uSb; uniform int uPass; uniform float uQ,uFlash; out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.-2.*q); return mix(mix(h2(i),h2(i+vec2(1,0)),q.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),q.x),q.y); }
float sh(sampler2DShadow s, vec4 p, float r){ vec3 q=p.xyz*.5+.5; q.z-=.0022; if(uQ<1.5) return texture(s,q);
  float a=0.; for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*2.-1.; a+=texture(s,q+vec3(k*r,0.)); a+=texture(s,q+vec3(k.y*r*.85,0.,0.)); } return a/8.; }
// What a shiny surface mirrors: dark blue sky, the two floodlights, the light stand, the dark ground
vec3 env(vec3 r,float g){ float u=r.y; vec3 c=mix(vec3(.030,.034,.040),vec3(.10,.16,.27),smoothstep(-.15,.12,u)); c=mix(c,vec3(.025,.05,.12),smoothstep(.15,.9,u));
  float e=mix(18.,260.,g); c+=vec3(1.,1.05,1.15)*(pow(max(dot(r,FL),0.),e)+pow(max(dot(r,FR),0.),e))*mix(1.2,9.,g); c+=vec3(1.,.96,.9)*pow(max(dot(r,KEY),0.),mix(6.,40.,g))*mix(.25,1.1,g); return c; }
void main(){
  if(uPass==1) return;
  // rounded edges: they catch the floodlights, like a real toy
  float r=min(.24,min(vH.x,min(vH.y,vH.z))*.6); vec3 q=max(abs(vLoc)-(vH-r),0.)*sign(vLoc); vec3 nl=normalize(q+vN*.02);
  vec3 alb=vCol.rgb; if(vUv.x>=0.) alb=texture(uT,vUv).rgb; alb=pow(alb,vec3(2.2));
  float m=vInf.y; // 0 cloth, 1 skin, 2 metal, 3 leather and plastic
  float rough=.82,met=0.,sheen=.35;
  vec2 c=abs(vN.x)>.5?vLoc.zy:abs(vN.y)>.5?vLoc.xz:vLoc.xy;
  if(m<.5){ vec2 w=c*9.; float t=sin(w.x*3.14159)*sin(w.y*3.14159); float fd=fwidth(w.x)+fwidth(w.y); t*=clamp(1.3-fd*1.1,0.,1.); float big=ns(c*1.1+vH.xy*7.);
    alb*=1.+t*.06+(big-.5)*.10; vec2 b=vec2(cos(w.x*3.14159),cos(w.y*3.14159))*.07*clamp(1.3-fd*1.1,0.,1.)+(vec2(ns(c*1.7),ns(c*1.7+9.))-.5)*.16;
    nl=normalize(nl+(abs(vN.x)>.5?vec3(0.,b.y,b.x):abs(vN.y)>.5?vec3(b.x,0.,b.y):vec3(b,0.))); }
  else if(m<1.5){ rough=.56; sheen=.15; alb*=1.+(ns(c*2.3)-.5)*.05; }
  else if(m<2.5){ rough=.24; met=1.; sheen=0.; float s=ns(vec2(c.x*14.,c.y*1.2)); rough+=s*.10; }
  else { rough=.34; sheen=0.; }
  vec3 N=normalize(vX*nl.x+vY*nl.y+vZ*nl.z), V=normalize(vec3(0.,${f(CAMH)},${f(D)})-vW), R=reflect(-V,N);
  float sk=sh(uSk,vSk,1.6/1024.), sb=uQ>1.5?sh(uSb,vSb,1.2/1024.):1.;
  float nk=max(dot(N,KEY),0.), na=max(dot(N,FL),0.), nb=max(dot(N,FR),0.), nv=max(dot(N,V),.001);
  float wrap=m>.5&&m<1.5?.25:.08; float kd=max((dot(N,KEY)+wrap)/(1.+wrap),0.)*mix(1.,sk,smoothstep(0.,.25,nk));
  vec3 fl=vec3(.86,.95,1.12);
  vec3 lit=vec3(1.,.95,.88)*1.06*kd + fl*(na*sb*3.1+nb*2.5);
  float ao=mix(.62,1.,smoothstep(0.,15.,vW.y));
  vec3 amb=(mix(vec3(.085,.10,.10),vec3(.17,.235,.36),N.y*.5+.5)+vec3(.10,.10,.105)*max(N.z,0.)*mix(.72,1.,sk))*ao*1.25;
  vec3 col=alb*(1.-met)*(lit+amb);
  float sp=0.; float e=2./(rough*rough*rough*rough)-2.; vec3 S=vec3(0.);
  { float ks=(e+8.)/25.*.35; S+=vec3(1.,.95,.88)*pow(max(dot(N,normalize(KEY+V)),0.),e)*ks*nk*sk; S+=fl*2.*pow(max(dot(N,normalize(FL+V)),0.),e)*ks*na*sb; S+=fl*1.7*pow(max(dot(N,normalize(FR+V)),0.),e)*ks*nb; }
  float fr=pow(1.-nv,5.); vec3 f0=mix(vec3(.04),alb*1.05,met), Fr=f0+(1.-f0)*fr*(1.-rough*.7);
  col+=S*mix(vec3(.04),f0,1.)*1.6*(1.-rough*.5)+env(R,1.-rough)*Fr*(met>.5?2.6:1.1)*ao;
  col+=alb*met*(lit*.30+amb*.5);
  col+=(alb*.7+.06)*pow(1.-nv,3.)*sheen*(fl*(sb*.5+.5)*.9);
  col+=alb*vCol.a*1.15; col*=1.+uFlash*.35;
  col=1.-exp(-col*1.32); col=pow(col,vec3(1./2.2)); o=vec4(col,1.)*vInf.z;
}`;
  // Everything the avatars do to the ground: shadows, reflection in the puddle, rings when somebody lands
  const GVS = HEAD + `out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,.9999,1.); }`;
  const GFS = HEAD + LIGHTS + `in vec2 v; out vec4 o; uniform vec4 uP; uniform sampler2D uR,uM; uniform sampler2DShadow uSk,uSb; uniform mat4 uK,uB; uniform float uQ,uT; uniform vec4 uFeet[2]; uniform vec4 uRip;
float sm(sampler2DShadow s,mat4 M,vec3 w,float r){ vec4 p=M*vec4(w,1.); vec3 q=p.xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; q.z-=.002; float a=0.; for(int i=0;i<12;i++){ float t=float(i)*2.4,k=sqrt((float(i)+.5)/12.)*r; a+=texture(s,q+vec3(cos(t)*k,sin(t)*k,0.)); } return a/12.; }
void main(){
  float y=1.-v.y; if(y<${f(HOR)}+.035) discard;
  float sx=(v.x-.5)*uP.x, d=${f(F * CAMH)}/(y-${f(HOR)}); vec3 w=vec3(sx*d/${f(F)},0.,${f(D)}-d);
  float pud=texture(uM,vec2(.5+sx/${f(RATIO)},y)).r;
  float k=1.-sm(uSk,uK,w,.022), b=uQ>1.5?1.-sm(uSb,uB,w,.012):0.;
  float c=0.; for(int i=0;i<2;i++){ vec2 e=(w.xz-uFeet[i].xy)/vec2(6.2,4.6); c+=exp(-dot(e,e)*1.6)*uFeet[i].z; }
  float dark=clamp(k*.42+b*.40+c*.62,0.,.86)*mix(1.,.62,pud);
  vec3 col=vec3(0.); float ra=0.;
  if(uQ>1.5){
    vec2 rp=w.xz-uRip.xy; float rd=length(rp), rt=uRip.z; float ring=rt>0.&&rt<1.6?sin((rd-rt*16.)*1.5)*exp(-abs(rd-rt*16.)*.35)*exp(-rt*2.2):0.;
    vec2 off=vec2(sin(y*620.+uT*1.7)+sin(y*237.-uT*1.1+v.x*9.),0.)*.0011*mix(5.,1.,pud); off+=vec2(rp.x/(rd+.1),.6)*ring*.012;
    float blur=mix(.020,.0022,pud); vec4 s=vec4(0.); for(int i=0;i<7;i++){ float t=(float(i)-3.)/3.; s+=texture(uR,v+off+vec2((fract(sin(y*913.+v.x*477.)*43.)-.5)*blur*.25,t*blur)); } s/=7.;
    float fade=mix(.17,.66,pud); s*=fade; col=pow(max(s.rgb,0.),vec3(1.))*.86; ra=s.a; col+=vec3(.5,.62,.8)*max(ring,0.)*.16*(.3+pud);
  }
  o=vec4(col, clamp(ra*.92+dark*(1.-ra*.92),0.,1.));
}`;

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader ' + gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  }
  // A light far away: where a point falls in its shadow picture
  function lightMat(L) {
    const r = norm([L[2], 0, -L[0]]), u = [L[1] * r[2] - 0, L[2] * r[0] - L[0] * r[2], -L[1] * r[0]], C = [0, 15, 0], S = 29, Z = 60, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const row = (a, s) => [a[0] / s, a[1] / s, a[2] / s, -dot(a, C) / s], m = [row(r, S), row(u, S), row(L.map(x => -x), Z), [0, 0, 0, 1]];
    return new Float32Array([0, 1, 2, 3].flatMap(c => m.map(x => x[c])));
  }
  const KM = lightMat(KEY), BM = lightMat(FL);

  // ---------- an avatar's boxes, ready for the graphics chip ----------
  const GOLD = new Set(['#ffd54a', '#f5c542', '#ffe14a', '#d4a017', '#cbd5e1', '#94a3b8', '#e2e8f0', '#c0c7d1', '#a16207', '#fbbf24']);
  const AT = 256, AW = 1024, AH = 2048;
  function mesh(gl, M) {
    const K = window.FLD3D.scene, id = {}, stat = [], idx = [], dyn = [], cells = new Map(), solid = [], ghost = [];
    const at = document.createElement('canvas'); at.width = AW; at.height = AH; const ag = at.getContext('2d');
    const cell = (c, base) => { const k = c; if (!cells.has(k)) { const n = cells.size; if (n >= 32) return null; const x = n % 4 * AT, y = (n >> 2) * AT; ag.fillStyle = base; ag.fillRect(x, y, AT, AT); ag.drawImage(c, x, y, AT, AT); cells.set(k, [x, y]); } return cells.get(k); };
    let v = 0;
    M.B.forEach((b, bi) => {
      const nd = id[b.node] == null ? id[b.node] = Object.keys(id).length : id[b.node]; if (nd > 31) return;
      const eps = bi * .0007 + (b.up ? .02 : 0), h = b.s.map(x => x / 2 + eps), col = typeof b.all === 'function' ? b.all(0) : b.all, vol = b.s[0] * b.s[1] * b.s[2];
      const small = vol < 26, foot = /^leg/.test(b.node) && b.c[1] < -8;
      const matOf = c => c === M.skin ? 1 : GOLD.has(c) && small ? 2 : foot ? 3 : 0;
      const al = b.al == null ? 1 : b.al, list = al < .999 ? ghost : solid;
      for (const [fn, a, bb, c] of K.FACES) {
        const fc = b.faces[fn], cn = fc && typeof fc !== 'string' ? cell(fc, typeof col === 'string' && col[0] === '#' ? col : '#888888') : null, own = typeof fc === 'string' ? fc : null;
        const n = [0, 0, 0], ax = fn === 'f' || fn === 'b' ? 2 : fn === 'l' || fn === 'r' ? 0 : 1; n[ax] = fn === 'f' || fn === 'r' || fn === 't' ? 1 : -1;
        const mt = b.node === 'head' && vol > 300 ? (fn === 't' && fc ? 0 : 1) : matOf(own || col), br = a.map((x, i) => bb[i] + c[i] - x);
        [[a, 0, 0], [bb, 1, 0], [c, 0, 1], [br, 1, 1]].forEach(([s, uu, vv]) => {
          const q = s.map((x, i) => x * h[i]);
          stat.push(q[0] + b.c[0], q[1] + b.c[1], q[2] + b.c[2], ...n, ...(cn ? [(cn[0] + 1 + uu * (AT - 2)) / AW, (cn[1] + 1 + vv * (AT - 2)) / AH] : [-1, -1]), ...h, ...q, nd, mt, al, 0);
        });
        dyn.push({ b, own }); list.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4;
      }
    });
    idx.push(...solid, ...ghost);
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), cb = gl.createBuffer(), ib = gl.createBuffer(), T = gl.createTexture();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(stat), gl.STATIC_DRAW);
    let o = 0; [3, 3, 2, 3, 3, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 72, o); o += n * 4; });
    const cols = new Float32Array(v * 4); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, cols.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, T); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, at);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const moving = M.B.some(b => b.gl || typeof b.all === 'function'), N = new Float32Array(96 * 4); let first = true;
    return {
      M, vao, T, N, ns: solid.length, ng: ghost.length,
      place(nodes, W) { for (const n in id) if (nodes[n]) N.set(K.mul(W, nodes[n]), id[n] * 12); else N.fill(0, id[n] * 12, id[n] * 12 + 12); },
      paint(ck) { // colours, and the light of the parts that glow
        if (!first && !moving) return; first = false; let i = 0;
        for (const { b, own } of dyn) { const c = K.hex(own || (typeof b.all === 'function' ? b.all(ck) : b.all)), g = b.gl ? Math.max(0, b.gl(ck)) : 0; for (let k = 0; k < 4; k++) { cols[i++] = c[0] / 255; cols[i++] = c[1] / 255; cols[i++] = c[2] / 255; cols[i++] = g; } }
        gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cols);
      },
      free() { gl.deleteBuffer(vb); gl.deleteBuffer(cb); gl.deleteBuffer(ib); gl.deleteTexture(T); gl.deleteVertexArray(vao); },
    };
  }

  // ---------- the 3D picture ----------
  function stage3d(cv, mask, q) {
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.FLDEnd.keep }); if (!gl) throw new Error('no webgl2');
    const A = program(gl, VS, FS), G = program(gl, GVS, GFS), ev = gl.createVertexArray();
    const depth = n => { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, fb, n }; };
    const SK = depth(q > 1 ? 1024 : 512), SB = q > 1 ? depth(1024) : SK;
    const MT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, MT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    let W = 0, H = 0, RF = null;
    const size = (w, h) => { cv.width = W = w; cv.height = H = h; if (q < 2) return; const rw = w >> 1, rh = h >> 1, t = gl.createTexture(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, rw, rh); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); RF = { t, fb, w: rw, h: rh }; };
    const bind = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    function boxes(ms, pass) {
      for (const m of ms) {
        gl.uniform4fv(A.u.uN, m.N); bind(0, m.T); gl.bindVertexArray(m.vao);
        if (m.ns) gl.drawElements(gl.TRIANGLES, m.ns, gl.UNSIGNED_SHORT, 0);
        if (m.ng) { const at = m.ns * 2; if (pass === 1) { gl.drawElements(gl.TRIANGLES, m.ng, gl.UNSIGNED_SHORT, at); continue; } // see-through: depth first, so inner boxes don't show
          gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, m.ng, gl.UNSIGNED_SHORT, at); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.drawElements(gl.TRIANGLES, m.ng, gl.UNSIGNED_SHORT, at); gl.disable(gl.BLEND); }
      }
    }
    return {
      gl, size, mesh: M => mesh(gl, M),
      draw(ms, s) { // s: {t, flash, feet, rip}
        const wide = W / H; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.disable(gl.CULL_FACE);
        gl.useProgram(A.p); const u = A.u; gl.uniform1i(u.uT, 0); gl.uniform1i(u.uSk, 1); gl.uniform1i(u.uSb, 2); gl.uniform1f(u.uQ, q); gl.uniform4f(u.uP, wide, 0, 0, 0); gl.uniformMatrix4fv(u.uK, false, KM); gl.uniformMatrix4fv(u.uB, false, BM); gl.uniform1f(u.uFlash, s.flash || 0); gl.uniform1f(u.uFlip, 1);
        bind(1, null); bind(2, null); gl.uniform1i(u.uPass, 1);
        for (const [S, L] of q > 1 ? [[SK, KM], [SB, BM]] : [[SK, KM]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.viewport(0, 0, S.n, S.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.uL, false, L); boxes(ms, 1); }
        bind(1, SK.t); bind(2, SB.t); gl.uniform1i(u.uPass, 0);
        if (RF) { gl.bindFramebuffer(gl.FRAMEBUFFER, RF.fb); gl.viewport(0, 0, RF.w, RF.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.uFlip, -1); boxes(ms, 0); gl.uniform1f(u.uFlip, 1); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(G.p); const w = G.u; gl.depthMask(false); gl.bindVertexArray(ev); bind(0, RF ? RF.t : null); bind(3, MT); gl.uniform1i(w.uR, 0); gl.uniform1i(w.uM, 3); gl.uniform1i(w.uSk, 1); gl.uniform1i(w.uSb, 2); gl.uniformMatrix4fv(w.uK, false, KM); gl.uniformMatrix4fv(w.uB, false, BM); gl.uniform1f(w.uQ, q); gl.uniform1f(w.uT, s.t); gl.uniform4f(w.uP, wide, 0, 0, 0); gl.uniform4fv(w.uFeet, s.feet); gl.uniform4fv(w.uRip, s.rip);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
        gl.useProgram(A.p); boxes(ms, 0); gl.bindVertexArray(null);
      },
      stop() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
    };
  }

  // ---------- the whole moment ----------
  const CSS = `.es{padding:0;background:#071020;justify-content:center}.es-st{position:absolute;top:0;bottom:0;left:50%;width:min(100vw,${(RATIO * 100).toFixed(2)}vh);width:min(100vw,${(RATIO * 100).toFixed(2)}dvh);transform:translateX(-50%);overflow:hidden}
.es-zm{position:absolute;inset:0;transform-origin:50% 62%;will-change:transform}.es-zm>*{position:absolute}.es-zm>canvas{inset:0;width:100%;height:100%}.es3 [data-c=b]{filter:brightness(.72) saturate(.85)}.es-bg{top:0;left:50%;height:100%;transform:translateX(-50%);max-width:none}
.es-vg{inset:0;background:radial-gradient(85% 60% at 50% 55%,transparent 55%,rgba(3,8,18,.55)),linear-gradient(rgba(4,10,22,.55),transparent 26%)}
.es-top{position:absolute;left:0;right:0;top:calc(18px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));display:flex;justify-content:center;pointer-events:none}
.es-bd{display:grid;grid-template-columns:1fr 1fr;gap:0 6px;min-width:min(74vw,300px);max-width:min(90vw,380px);padding:10px 14px 8px;border-radius:16px;background:rgba(5,14,30,.82);box-shadow:0 8px 30px rgba(0,0,0,.45),inset 0 0 0 1px rgba(160,200,255,.12);text-align:center;animation:wctx .5s .15s cubic-bezier(.2,1.3,.4,1) both}
.es-bd div{min-width:0}.es-bd small{display:block;font-family:var(--display,sans-serif);font-weight:700;font-size:1.02rem;letter-spacing:.05em;text-transform:uppercase;color:#dbe6f5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.es-bd b{display:block;font-family:var(--display,sans-serif);font-weight:900;font-size:3.1rem;line-height:1;color:#fff;font-variant-numeric:tabular-nums;transition:color .25s}.es-bd .w b{color:#6ee7b0;animation:espop .5s cubic-bezier(.2,1.8,.4,1)}.es-bd .l b{color:#b9c4d3}
.es-tag{left:0;right:0;top:23.5%;text-align:center;opacity:0}.es-tag.on{opacity:1;animation:estag .55s cubic-bezier(.2,1.7,.4,1) both}
.es-tag b{display:inline-block;font-family:var(--display,sans-serif);font-weight:900;font-size:min(21vw,12vh,6.4rem);line-height:.95;text-transform:uppercase;letter-spacing:.01em;color:#f1d79a;text-shadow:0 .03em 0 #8f7135,0 .07em .16em rgba(0,0,0,.6),0 0 .5em rgba(255,214,130,.35);max-width:96vw}
.es-tag b.lg{font-size:min(15vw,9vh,4.6rem)}.es-tag span{display:block;margin-top:6px}
.es .wc-skip{left:0;right:0;text-align:center;color:#d5deea;text-shadow:0 1px 6px #000}
@keyframes espop{40%{transform:scale(1.28)}}@keyframes estag{from{opacity:0;transform:scale(2.1)}}`;
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3), rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  // o: {box, L, R: {look, joy, sad, name, tot()}, out() -> 'L'|'R'|'D', tag(out), badge(out), skip, onReveal(out), onTick, onClose, still}
  async function play(o) {
    const [plate, mask] = await preload(), K = window.FLD3D.scene;
    if (!document.getElementById('es-css')) { const c = document.createElement('style'); c.id = 'es-css'; c.textContent = CSS; document.head.appendChild(c); }
    const ov = o.box; ov.classList.add('es');
    const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    ov.innerHTML = `<div class="es-st"><div class="es-zm"><canvas data-c="b"></canvas><div class="es-vg"></div><div class="es-tag"></div><canvas data-c="g"></canvas><canvas data-c="f"></canvas></div></div>
      <div class="es-top"><div class="es-bd"><div><small data-noi18n>${E(o.L.name)}</small><b data-noi18n>0</b></div><div><small data-noi18n>${E(o.R.name)}</small><b data-noi18n>0</b></div></div></div><span class="wc-skip">${E(o.skip)}</span>`;
    const st = ov.querySelector('.es-st'), zm = ov.querySelector('.es-zm'), tag = ov.querySelector('.es-tag'), cell = [...ov.querySelectorAll('.es-bd>div')], cB = ov.querySelector('[data-c=b]'), cF = ov.querySelector('[data-c=f]'); let cG = ov.querySelector('[data-c=g]');
    const bg = plate.cloneNode(); bg.className = 'es-bg'; bg.alt = ''; zm.prepend(bg);
    let q = window.FLDEnd.force != null ? window.FLDEnd.force : saved(), S3 = null, W = 0, H = 0, dpr = 1;
    const P = [o.L, o.R].map((p, i) => ({ ...p, i, x: i ? X : -X, z: 0, yaw: i ? -.27 : .27, cel: '', t0: 0, M: null, ms: null, y: 0 }));
    const dress = (p, look) => { if (p.ms) p.ms.free(); p.M = K.model(look); p.ms = S3 ? S3.mesh(p.M) : null; };
    function setup() {
      W = st.clientWidth || 390; H = st.clientHeight || 844; dpr = Math.min(q > 1 ? 2 : 1.3, window.devicePixelRatio || 1);
      for (const c of [cB, cF]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      if (S3) { S3.stop(); S3 = null; const n = document.createElement('canvas'); cG.replaceWith(n); cG = n; P.forEach(p => { p.ms = null; }); }
      if (q > 0) try { S3 = stage3d(cG, mask, q); S3.size(Math.round(W * dpr), Math.round(H * dpr)); } catch (e) { console.warn('endscene', e.message); S3 = null; q = 0; }
      cG.style.display = S3 ? '' : 'none'; zm.classList.toggle('es3', !!S3); P.forEach(p => dress(p, p.face || p.look));
    }
    setup();
    const flakes = Array.from({ length: 90 }, (_, i) => ({ x: rnd(i), y: rnd(i + 50), s: i % 15 === 0 ? 3.4 + rnd(i) * 3 : .7 + rnd(i + 9) * 1.5, v: .05 + rnd(i + 20) * .06, a: rnd(i + 70) * 7 }));
    const blob = document.createElement('canvas'); blob.width = blob.height = 32; { const g = blob.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(235,243,255,1)'); r.addColorStop(.45, 'rgba(225,236,255,.75)'); r.addColorStop(1, 'rgba(215,230,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }
    let t0 = 0, out = null, flash = 0, rip = [0, 0, -1, 0], shown = [null, null], raf = 0, dead = false, lastT = 0, since = 0, seen = 0, tick = 0;
    const place = p => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [c, 0, s, p.x, 0, 1, 0, 0, -s, 0, c, p.z]; };
    const put = (g, on) => { g.setTransform(dpr, 0, 0, dpr, 0, 0); if (on) g.clearRect(0, 0, W, H); };
    function avatar(p, ms, gb, gf) {
      // the celebration starts again after a short pause; with something in the hands, the object gets its turn too
      let t = (ms - p.t0) / 1000; const len = p.cel ? K.len(p.cel, p.M) : 0;
      if (p.cel && p.cel !== 'sad' && t > len + .35) { p.cel = p.M.hold && p.cel !== 'ob' ? 'ob' : p.main; p.t0 = ms; t = 0; }
      if (p.cel && p.cel !== 'sad' && t > len) t = len;
      const pose = K.pose(p.cel, t, p.M), ck = ms / 1000; if (p.cel === 'sad') pose.efx = null; // no cartoon cloud here: the loser just freezes and looks down
      const kx = H * F, d0 = D - p.z, sc = kx / d0, gy = H * HOR + kx * CAMH / d0, gx = W / 2 + kx * p.x / d0;
      if (p.y > 1.2 && pose.root.y <= .35 && S3) rip = [p.x + pose.root.x, p.z, 0, ms]; p.y = pose.root.y;
      p.rx = pose.root.x; const proj = v => { const d = D - p.z - v[2]; return [W / 2 + kx * (p.x + v[0]) / d, H * HOR - kx * (v[1] - CAMH) / d, v[2]]; };
      const gl3 = S3 ? { proj, back: gb, boxes: N => { p.ms.place(N, place(p)); p.ms.paint(ck); } } : null;
      gf.save(); gb.save();
      K.draw(gf, p.M, pose, { yaw: p.yaw, pitch: S3 ? 0 : .05, cx: gx, cy: gy, sc, dpr }, W, H, ck, gl3);
      gf.restore(); gb.restore();
    }
    function reveal(ms) {
      out = o.out(); const win = out === 'D' ? P : [P[out === 'L' ? 0 : 1]], lose = out === 'D' ? null : P[out === 'L' ? 1 : 0];
      win.forEach(p => { dress(p, p.face = p.joy); p.main = p.look.cel || 'pump'; p.cel = p.main; p.t0 = ms; });
      if (lose) { dress(lose, lose.face = lose.sad); lose.cel = 'sad'; lose.t0 = ms; win[0].z = 1.5; }
      flash = 1; const tx = o.tag(out); tag.innerHTML = `<b class="${tx.length > 9 ? 'lg' : ''}">${E(tx)}</b>${o.badge && o.badge(out) || ''}`; tag.classList.add('on');
      if (lose) { cell[P.indexOf(win[0])].classList.add('w'); cell[P.indexOf(lose)].classList.add('l'); }
      if (o.onReveal) o.onReveal(out);
    }
    function frame(ms) { // ms since the beginning
      const u = ease(ms / COUNT), dt = Math.max(0, ms - lastT); lastT = ms;
      P.forEach((p, i) => { const n = Math.round(p.tot() * u), s = n < 0 ? '−' + -n : String(n); if (shown[i] !== s) { shown[i] = s; cell[i].lastElementChild.textContent = s; if (ms - tick > 90 && u < 1 && o.onTick) { tick = ms; o.onTick(); } } });
      if (!out && ms > COUNT + HOLD) reveal(ms);
      flash = Math.max(0, flash - dt / 700);
      const back = ms - COUNT - HOLD, z = o.still ? 1 : 1.12 - .12 * ease(ms / 2300) + (back > 0 ? .05 * Math.min(1, back / 5000) + .035 * Math.sin(Math.min(1, back / 380) * Math.PI) : 0); zm.style.transform = `scale(${z.toFixed(4)})`;
      const gb = cB.getContext('2d'), gf = cF.getContext('2d'); put(gb, true); put(gf, true);
      const order = P.slice().sort((a, b) => a.z - b.z);
      if (rip[3]) rip[2] = (ms - rip[3]) / 1000;
      order.forEach(p => avatar(p, ms, S3 ? gb : gf, gf));
      if (S3) S3.draw(order.map(p => p.ms), { t: ms / 1000, flash, rip: new Float32Array(rip), feet: new Float32Array(P.flatMap(p => [p.x + (p.rx || 0), p.z, Math.max(.12, 1 - Math.max(0, p.y) / 7), 0])) });
      // snow, and the floodlights' halo in front of the avatars
      if (!o.still) { const sw = W / 390; for (let i = 0, n = q > 0 ? flakes.length : 40; i < n; i++) { const k = flakes[i], y = (k.y + ms / 1000 * k.v * (1 + k.s * .12)) % 1.05 - .02, x = k.x * W + Math.sin(ms / 1400 + k.a) * 9 * sw + y * 26 * sw, r = k.s * 2.1 * sw; gf.globalAlpha = k.s > 3 ? .34 : .8; gf.drawImage(blob, (x % (W + 20)) - 10 - r, y * H - r, r * 2, r * 2); } gf.globalAlpha = 1; }
    }
    function loop(now) {
      if (dead) return; if (!ov.isConnected) { stop(); return; }
      if (!t0) t0 = now; const prev = lastT, ms = now - t0; frame(ms);
      // Too slow? Fewer than 24 pictures a second during 0.9 s: simpler version, from now on (very slow: straight to the flat one)
      if (window.FLDEnd.force == null && ms > 300 && prev) {
        if (!since || ms - prev > 700) { since = ms; seen = 0; } else seen++; // a long gap: the app was in the background
        if (ms - since > 900) { const fps = seen / (ms - since) * 1000; if (fps < 24 && q > 0) { q = fps < 8 ? 0 : q - 1; save(q); setup(); frame(ms); } since = 0; }
      }
      if (ms > LIFE) { close(); return; } raf = requestAnimationFrame(loop);
    }
    function stop() { dead = true; window.FLD3D.hold = false; if (window.FLD3D.wake) window.FLD3D.wake(); cancelAnimationFrame(raf); if (S3) { S3.stop(); S3 = null; } }
    function close() { if (dead) return; stop(); if (o.onClose) o.onClose(); }
    // A tap during the count goes straight to the result; the next one closes
    ov.onclick = () => { if (!out && t0) { t0 -= COUNT + HOLD - lastT + 1; return; } close(); };
    window.FLD3D.hold = true; // the avatars of the result page behind wait, so all the power goes here
    if (!window.FLDEnd.manual) raf = requestAnimationFrame(loop);
    return { frame, close, stop, quality: () => q };
  }

  window.FLDEnd = { preload, play, src: null, force: null, manual: false, keep: false };
})();
