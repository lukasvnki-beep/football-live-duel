// The foil pack of the opening, drawn live by the graphics chip (WebGL2, no library, no picture to download), so it is as sharp as the screen
// and the top strip rolls off smoothly under the finger. Used by packopen.js only; without WebGL2 it answers null and a plain picture is shown.
// The pack is a sheet 2 wide and 2.86 high. Edges, teeth and holes are cut in the pixel shader, which keeps them clean at any size.
(() => {
  'use strict';
  const COL = { gold: ['#ffcb42', '#b06600', '#fff3c4'], silver: ['#e9eff7', '#6b7a94', '#ffffff'], bronze: ['#eaa06a', '#7a3414', '#ffe2ca'], free: ['#4fcb5b', '#0d6a2b', '#d8ffd6'] };
  const CUT = 1.144, TILT = .3, R0 = .19, NX = Math.cos(TILT), NY = Math.sin(TILT);
  // Studio light: soft boxes around the pack [centre, width, height, colour]
  const BOX = [[[0, 9, 3], 10, 5, [7, 7, 7]], [[-8, 2, 4], 3, 9, [4, 4, 4]], [[8, 1, 3], 2, 8, [2.1, 2.7, 4]], [[0, -7, 4], 12, 3, [.12, .22, .8]], [[3, 3, 9], 3, 3, [2.5, 2.5, 2.5]]];
  const f = x => { const s = x.toFixed(4); return s; }, v3 = a => `vec3(${a.map(f)})`, unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const LIGHT = BOX.map(([c, w, h, col]) => { const n = unit(c), x = unit(cross([0, 1, 0], n)), y = cross(n, x); return `l+=bx(d,${v3(n)},${v3(x)},${v3(y)},${f(Math.hypot(...c))},vec2(${f(w / 2)},${f(h / 2)}),k)*${v3(col)};`; }).join('\n');
  const HEAD = `#version 300 es
precision highp float;
const float CUT=${f(CUT)},R0=${f(R0)};const vec2 ND=vec2(${f(NX)},${f(NY)});
uniform float uC,uStrip;
// How far a point is rolled: x = angle, y = radius, z = distance behind the fold
vec3 roll(vec2 p){float s=uC-dot(p,ND);if(uStrip<.5||s<=0.)return vec3(0.,R0,s);float t=s/R0,a=t<3.6?t:3.6+(t-3.6)*.8;return vec3(a,R0+.02*max(0.,a-3.1416),s);}
float height(vec2 p){
  float u=abs(p.x),v=abs(p.y)/1.43,t=p.y>0.?.765:.86;
  float a=1.-u*u*u*u,b=1.-pow(min(1.1,v/t),6.);a=.5*(a+sqrt(a*a+.002));b=.5*(b+sqrt(b*b+.006));float e=a*b;
  float z=.33*(pow(e+.012,.62)-.0644);
  z+=.010*sin(p.x*7.+p.y*3.)*e;
  float c=smoothstep(.872,.925,v);
  z+=c*.0062*cos(p.x*${f(Math.PI * 30)});
  float w=exp(-pow((v-t+.05)/.07,2.));z+=.006*w*sin(p.x*19.+2.*sin(p.x*7.));
  float g=(p.y-CUT)/.026;z-=.012*exp(-g*g);
  return z;}
`;
  const VS = HEAD + `in vec2 aP;uniform mat3 uR;uniform vec2 uHalf;uniform vec3 uMove;out vec2 vP;out vec3 vW;
void main(){vP=aP;vec3 q=vec3(aP,height(aP));vec3 r=roll(aP);
  if(r.x>0.){vec3 T=vec3(ND,0.),M=vec3(-ND.y,ND.x,0.),Z=vec3(0.,0.,1.);q=T*(uC-r.y*sin(r.x))+M*dot(aP,M.xy)+Z*(R0-r.y*cos(r.x))+(Z*cos(r.x)+T*sin(r.x))*q.z;}
  vec3 w=uR*q+uMove;vW=w;float k=(8.-w.z)/8.;gl_Position=vec4(w.xy/uHalf,-w.z*.2*k,k);}`;
  const FS = HEAD + `in vec2 vP;in vec3 vW;out vec4 o;uniform mat3 uR;uniform vec3 uA,uB,uD;uniform sampler2D uT;uniform float uGleam,uHot;
float bx(vec3 d,vec3 n,vec3 x,vec3 y,float r,vec2 h,float k){float c=dot(d,n);if(c<.05)return 0.;vec3 p=d*(r/c);vec2 q=abs(vec2(dot(p,x),dot(p,y)));float s=k*r;vec2 m=1.-smoothstep(h-s,h+s,q);return m.x*m.y*smoothstep(.05,.2,c);}
vec3 env(vec3 d,float k){vec3 l=vec3(.012,.016,.03);
${LIGHT}
return l;}
float caps(vec2 p,float h,float r){p.x=max(0.,abs(p.x)-h);return length(p)-r;}
void main(){
  vec2 p=vP;
  // Shape: straight sides with small round corners, a row of teeth at both ends, the punched holes
  float tw=2./30.,x=abs(fract(p.x/tw)-.5)*2.,edge=1.43-.05*x-abs(p.y);
  float d=min(edge*.55,1.-abs(p.x));
  vec2 h=vec2((fract((p.x+1.)/2.*24.)-.5)*2./24.,p.y-CUT);d=min(d,caps(h,.0165,.0098));
  float a=smoothstep(-.7,.7,d/max(fwidth(d),1e-5));if(a<.02)discard;
  vec2 e=vec2(.0016,0.);float hx=(height(p+e)-height(p-e))/.0032,hy=(height(p+e.yx)-height(p-e.yx))/.0032;
  vec2 uv=vec2(p.x*.5+.5,.5-p.y/2.86),t2=vec2(.0022,0.);vec4 tx=texture(uT,uv);
  hx+=(texture(uT,uv+t2).r-texture(uT,uv-t2).r)*.10;hy-=(texture(uT,uv+t2.yx).r-texture(uT,uv-t2.yx).r)*.10;
  vec3 n=vec3(-hx,-hy,1.),r=roll(p);
  if(r.x>0.){vec3 T=vec3(ND,0.),M=vec3(-ND.y,ND.x,0.),Z=vec3(0.,0.,1.);n=dot(n,T)*(cos(r.x)*T-sin(r.x)*Z)+dot(n,M)*M+n.z*(cos(r.x)*Z+sin(r.x)*T);}
  n=normalize(uR*n);bool back=!gl_FrontFacing;if(back)n=-n;
  vec3 V=normalize(vec3(0.,0.,8.)-vW);float nv=max(.02,dot(n,V));vec3 R=reflect(-V,n);
  vec3 c=mix(uA,uB,clamp(uv.x*.33+uv.y*.67,0.,1.));c=mix(c,uD,tx.g*.13);c=mix(c,uD,tx.r*.85);
  if(back)c=vec3(.80,.83,.90);
  float m=back?.7:.74,F=pow(1.-nv,5.);
  vec3 f0=mix(vec3(.04),c,m);
  vec3 L=normalize(vec3(-3.,5.,6.)),H=normalize(L+V);
  vec3 col=env(R,back?.62:.36)*(f0*.96+.03*F)+c*(1.-m)*(.35+.75*(n.y*.5+.5)+.6*max(0.,dot(n,L)));
  col+=(f0*1.5+.05)*pow(max(0.,dot(n,H)),90.)*.9;
  float fc=(.04+.96*F)*(back?.25:.75);col=col*(1.-fc)+env(R,.10)*fc;
  if(!back)col=mix(col,(col*.6+uD*(.30+.35*n.y+.25*max(0.,dot(n,L)))),tx.r*.62); // the ball catches the light like polished foil
  // Soft shade where the strip folds over itself
  if(uStrip>.5&&!back)col*=mix(.66,1.,smoothstep(0.,r.z<0.?.45:.25,abs(r.z)));
  // Light that runs along the tear line, and the glow where it tears
  float line=exp(-pow((p.y-CUT)/.05,2.)),g=exp(-pow((p.x-uGleam)/.2,2.));col+=vec3(1.,.97,.9)*line*g*1.5;
  if(uHot>0.){float k=uC/ND.x-CUT*ND.y/ND.x;col+=vec3(1.)*uHot*exp(-pow(length(p-vec2(k,CUT))/.13,2.))*1.6;}
  col*=.86;col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(1./2.2));
  o=vec4(col*a,a);}`;

  // Drawn once for all packs: red = the ball and the thin frame, green = the slanted bands
  let art = null;
  function mask() {
    if (art) return art; const c = document.createElement('canvas'), W = 1024, H = 1464; c.width = W; c.height = H; const x = c.getContext('2d'); x.scale(W / 600, H / 858);
    x.fillStyle = '#000'; x.fillRect(0, 0, 600, 858); x.globalCompositeOperation = 'lighter';
    x.fillStyle = '#0f0'; for (let i = -2; i < 14; i += 2) { x.beginPath(); x.moveTo(i * 80, 0); x.lineTo(i * 80 + 80, 0); x.lineTo(i * 80 - 90, 858); x.lineTo(i * 80 - 170, 858); x.fill(); }
    const P = (r, y) => Array.from({ length: 5 }, (_, i) => [300 + Math.cos(i * 1.25664 - 1.5708) * r, y + Math.sin(i * 1.25664 - 1.5708) * r]), cy = 440, a = P(72, cy), b = P(168, cy);
    x.strokeStyle = x.fillStyle = '#f00'; x.lineWidth = 9; x.lineJoin = x.lineCap = 'round'; x.beginPath(); x.arc(300, cy, 168, 0, 7); x.stroke();
    x.beginPath(); a.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill(); x.stroke();
    x.globalCompositeOperation = 'lighten'; a.forEach((p, i) => { x.beginPath(); x.moveTo(...p); x.lineTo(...b[i]); x.stroke(); });
    return art = c;
  }
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const grid = (nx, ny, y0, y1) => { // right to left, so the part rolled over is drawn after what is under it
    const v = [], t = [], X = i => 1 - i / nx * 2, Y = j => y0 + (y1 - y0) * j / ny; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) v.push(X(i), Y(j));
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; t.push(a, a + 1, b, b, a + 1, b + 1); } return [new Float32Array(v), new Uint16Array(t)];
  };

  // host: the .po-pack element. -> { canvas, at (0 closed - 1 off), hot, gleam(), tilt(x, y), spot() on screen where it tears, seam(), strip() a canvas with the strip alone, or null }
  const CW = 3.2, CH = 4.4, UNIT = 2.98; // size of the canvas and of the pack element, in pack units
  function make(host, k) {
    const cv = document.createElement('canvas'); cv.className = 'po-gl'; cv.setAttribute('aria-hidden', 'true');
    let gl = null; try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true }); } catch (e) {} if (!gl) return null;
    const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(pr, h); }
    gl.bindAttribLocation(pr, 0, 'aP'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (window.console) console.warn('pack3d', gl.getShaderInfoLog(gl.getAttachedShaders(pr)[1]) || gl.getProgramInfoLog(pr)); return null; }
    gl.useProgram(pr); const U = n => gl.getUniformLocation(pr, n), u = {}; ['uC', 'uStrip', 'uR', 'uHalf', 'uMove', 'uA', 'uB', 'uD', 'uGleam', 'uHot'].forEach(n => { u[n] = U(n); });
    const part = g => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, g[0], gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g[1], gl.STATIC_DRAW); return { a, n: g[1].length }; };
    const body = part(grid(64, 90, -1.43, CUT)), strip = part(grid(240, 10, CUT, 1.43));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask()); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // q from 0 to 1 = from the colours of pack a to those of pack b (the daily pack turning silver, then gold)
    const paint = (a, b, q) => { const A = COL[a] || COL.gold, B = COL[b] || A; ['uA', 'uB', 'uD'].forEach((n, i) => { const x = lin(A[i]), y = lin(B[i]); gl.uniform3fv(u[n], x.map((v, j) => v + (y[j] - v) * q)); }); };
    paint(k, k, 0); gl.uniform2f(u.uHalf, CW / 2, CH / 2);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    const c0 = -NX + CUT * NY, c1 = NX + 1.43 * NY + .05; let M = [], dpr = Math.min(3, window.devicePixelRatio || 1), rx = 0, ry = 0;
    const o = { canvas: cv, paint, at: 0, hot: 0, gleamAt: -9, whole: true,
      // Turned a little, like the packs of the shop, plus the slow sway and the finger
      draw(tx, ty) {
        rx = .06 + tx; ry = -.26 + ty; const rz = .045, [a, b, c, d, e, g] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
        M = [[c * e, -c * g, d], [a * g + b * d * e, a * e - b * d * g, -b * c], [b * g - a * d * e, b * e + a * d * g, a * c]];
        const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, cv.width, cv.height); gl.uniformMatrix3fv(u.uR, false, [M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]);
        gl.uniform3f(u.uMove, 0, 0, 0); gl.uniform1f(u.uC, c0 + (c1 - c0) * o.at); gl.uniform1f(u.uGleam, o.gleamAt); gl.uniform1f(u.uHot, o.hot);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (o.only !== 'strip') part1(body, 0); if (o.whole || o.only === 'strip') part1(strip, 1);
      },
      // Where a point of the flat pack is on screen
      point(x, y) { const X = M[0][0] * x + M[0][1] * y, Y = M[1][0] * x + M[1][1] * y, Z = M[2][0] * x + M[2][1] * y, q = 8 / (8 - Z), r = cv.getBoundingClientRect(); return [r.left + r.width * (.5 + X * q / CW), r.top + r.height * (.5 - Y * q / CH)]; },
      spot() { return o.point(Math.max(-1, Math.min(1, (c0 + (c1 - c0) * o.at - CUT * NY) / NX)), CUT); },
      // The strip alone, as a picture that can fly away while the pack drops
      strip(tx, ty) { o.only = 'strip'; o.draw(tx, ty); const s = document.createElement('canvas'); s.width = cv.width; s.height = cv.height; s.className = 'po-gl'; s.getContext('2d').drawImage(cv, 0, 0); o.only = ''; o.whole = false; o.draw(tx, ty); return s; },
      lighter() { dpr = Math.min(dpr, Math.max(1.5, dpr - .75)); },
      free() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
    const part1 = (p, s) => { gl.uniform1f(u.uStrip, s); gl.bindVertexArray(p.a); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0); };
    return o;
  }
  window.FLDFoil = { make, CUT, size: [CW / UNIT, CH / UNIT] };
})();
