// Three sheets of paper on a desk, printed live in the two inks of the film.
// Nothing here is a picture of the result: light decides how much ink each dot carries.
(() => {
  const PW = 205, PH = 118, NX = 30, NY = 18, P = 1 / 430, HL = 88;
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  // delivery note, millimetres to pixels of the film's first picture of the way in
  const FILM = [7.725449, -0.61994127, 149.93249207, -0.96421505, 5.90296608, 195.33953851, -5.534e-05, -0.0013795, 1];
  // the eight words of the pencil note: left, right, top, bottom in millimetres
  const WORDS = [[28, 43, 65, 82], [45, 96, 69, 82], [101, 160, 64, 80], [26, 57, 91, 104], [60, 86, 89, 104], [91, 119, 90, 103], [122, 142, 89, 102], [147, 187, 88, 102]];
  const LINES = {
    checks: 'First the ten checks. Then it’s your turn.',
    found: '3 cartons crushed. Sent back with the driver.',
    dark: 'Move the papers. The light follows your hand.',
    one: 'The checks read only the printed numbers.',
    two: 'Look at the delivery note.',
    three: 'Someone wrote in pencil under the 12.'
  };

  const NOISE = `
float h1(vec2 p,float s){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+s*.0137);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float cellN(vec2 p,float d,float s){float n=max(1.,floor(1024./d+.5));vec2 q=p/1024.*n,i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 float a=h1(mod(i,n),s),b=h1(mod(i+vec2(1,0),n),s),c=h1(mod(i+vec2(0,1),n),s),e=h1(mod(i+1.,n),s);return (mix(mix(a,b,f.x),mix(c,e,f.x),f.y)-.5)*(d<1.5?3.4:5.2);}`;
  const HEAD = '#version 300 es\nprecision highp float;\n';
  const V_QUAD = HEAD + 'in vec2 a;out vec2 q;void main(){q=a*.5+.5;gl_Position=vec4(a,0,1);}';
  const F_NOISE = HEAD + NOISE + `out vec4 o;void main(){vec2 p=gl_FragCoord.xy-.5;
 float n=cellN(p,1.,3.),r=cellN(p,2.,9.),m=cellN(p,4.8,14.),low=cellN(p,16.,21.)*.6+cellN(p,42.,27.)*.6+cellN(p,85.,31.)*.4;
 float fib=cellN(p*vec2(1.,1.),3.,51.)*.5+cellN(p,7.,57.)*.35;
 float tooth=n*.55+r*.42+fib*.55;
 o=vec4(.5+tooth/8.,.5+(m*.8+low*.6)/8.,.5+(cellN(p,36.,37.)*.24+cellN(p,5.,41.)*.13)/2.,.5+(cellN(p,37.,43.)*.21+cellN(p,5.,47.)*.13)/2.);}`;
  // light shared by desk, paper and pencil
  const LIGHT = `
uniform vec2 res,hand;uniform float lampOn,handOn,amb,R,calm;uniform sampler2D noise;
vec2 pool(vec2 s){return (s/res-vec2(.33,.34))/vec2(.66,.86);}
float lampAt(vec2 s){float d=length(pool(s));return lampOn*exp2(.5-2.25*pow(d,1.7));}
float handAt(vec2 w){float d=length(w-hand)/R;return handOn*1.5*exp(-d*d*1.25-pow(d,4.)*.35);}
float lift(float v,float t,float w){return smoothstep(t-w,t+w,v);}
float tone(float L,vec4 k,vec4 c,vec4 w,float last,float lc,float lw){float v=k.x;v+=(k.y-v)*lift(L,c.x,w.x);v+=(k.z-v)*lift(L,c.y,w.y);v+=(k.w-v)*lift(L,c.z,w.z);return v+(last-v)*lift(L,lc,lw);}`;
  const V_ITEM = HEAD + `layout(location=0) in vec2 uv;layout(location=1) in vec3 W;layout(location=2) in vec2 N;
uniform vec2 res,cam,ctr,size,rot;uniform float s,shade,morph,dark;uniform vec2 hand;uniform mat3 film;
out vec2 u,w,n,scr;out float h,pad;
void main(){u=uv;w=W.xy;h=W.z;n=N;float z=h;pad=0.;
 if(shade>0.){pad=shade*.6+h*.42;vec2 e=(uv-.5)*2.*pad;w+=vec2(e.x*rot.x-e.y*rot.y,e.x*rot.y+e.y*rot.x);vec2 away=(w-hand)/90.;float l=length(away);away*=min(1.,2.2/max(l,.001));vec2 o=mix(vec2(.62,.8),away*.62+vec2(.12,.42),dark);w+=o*(h+shade);z=0.;}
 vec2 p=(w-cam)*s*(1.+z*${P.toFixed(6)})+ctr;
 if(morph>0.){vec3 q=film*vec3(uv*size,1.);p=mix(p,q.xy/q.z,morph);}
 scr=p;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0,1);}`;
  const F_DESK = HEAD + LIGHT + `in vec2 q;layout(location=0) out vec4 A;layout(location=1) out vec4 B;
uniform vec2 cam,ctr;uniform float s,unit,lampK;uniform sampler2D lampT;
void main(){vec2 p=vec2(q.x,1.-q.y)*res,w=(p-ctr)/s+cam,f=p/unit;
 float la=lampAt(p),ha=handAt(w),L=log2(amb*.35+la+ha*.55);
 vec4 g=texture(noise,f*1.5/1024.);float slip=(g.r-.5)*.06+(g.g-.5)*.05;
 float k=.985-.075*lift(L,-2.2,1.1)-.1*lift(L,-.8,.8)-.15*lift(L,.25,.6);
 k+=.05*cos(f.y*.67+f.x*.12+slip*120.)+.03*cos(f.y*.24+f.x*.03+slip*19.);
 float o=.34*lift(L,-.6,1.2);
 vec2 l=p/lampK;vec2 uv=l/vec2(460.8,604.8);
 if(uv.x<1.&&uv.y<1.){vec3 t=texture(lampT,uv).rgb;float c=smoothstep(.35,.65,t.b),on=clamp(la*1.1+ha*.7+.05,0.,1.);
  float sh=smoothstep(.0,1.,texture(lampT,uv-vec2(.05,.03)).b)*(1.-c);k+=sh*.16;
  k=mix(k,1.-(1.-t.r)*on,c);o=mix(o,t.g*min(1.,on*1.4+.12),c);}
 A=vec4(clamp(k,0.,1.),o,0.,1.);B=vec4(0,0,0,1);}`;
  const F_ITEM = HEAD + LIGHT + `in vec2 u,w,n,scr;in float h,pad;layout(location=0) out vec4 A;layout(location=1) out vec4 B;
uniform vec2 size;uniform vec3 pick;uniform float shade,dark,stamp,isNote,isPen,soft,film1,rd[8],s;uniform sampler2D inkT,markT,penT;
void main(){vec2 m=u*size;vec2 e=min(m,size-m);float d=min(e.x,e.y);
 float ha=handAt(w);
 if(shade>0.){float a;if(isPen>.5)a=texture(penT,u,2.).a*.9;else{vec2 mm=u*(size+2.*pad),f=smoothstep(vec2(0.),vec2(2.*pad),min(mm,size+2.*pad-mm));a=f.x*f.y;}
  a*=.5+.28*smoothstep(0.,16.,h);a*=mix(1.,min(1.,ha*1.1+.5),dark)*(1.-film1);A=vec4(a,a*.5,0,0);B=vec4(0);return;}
 vec3 N=normalize(vec3(-n*1.5,1.));
 float la=lampAt(scr)*clamp(dot(N,normalize(vec3(-.5,-.56,.72)))/.72,0.,1.6);
 vec3 v=vec3(hand-w,${HL.toFixed(1)}-h);ha*=clamp(dot(N,normalize(v))*length(v)/${HL.toFixed(1)},.72,1.7);
 float L=log2(amb*clamp(1.-n.x*1.1-n.y*1.5,.45,1.9)+la+ha);L=mix(L,1.-2.3*smoothstep(.06,-.06,(m.x-10.)*.0083+(m.y-60.)*.0125-.0),film1);
 vec4 g=texture(noise,m*5./1024.+pick.xy*.37);
 if(isPen>.5){vec4 t=texture(penT,u);if(t.a<.02)discard;float on=clamp((la+ha)*1.9+.16,0.,1.);
  float k=1.-(1.-t.r)*mix(.35,1.,on);A=vec4(mix(.72,k,smoothstep(0.,.35,on)),t.g,t.b*mix(.7,1.,on),1)*t.a;B=vec4(0,0,0,t.a);return;}
 float px=1.1/s;float cov=clamp((d-(g.r-.5)*.5)/px+.3,0.,1.);if(cov<=0.)discard;
 float k=.87;k+=(.42-k)*lift(L,-2.1,.6);k+=(.18-k)*lift(L,-1.0,.56);k+=(.056-k)*lift(L,-.35,.34);k+=(0.-k)*lift(L,.2,.41);
 k+=.05*(1.-smoothstep(0.,2.2,d))*(1.-film1);
 float o=.05+.30*lift(-L,.35,.8)-.16*lift(-L,1.9,.7);
 if(isNote>.5){float c1=abs(m.x-95.-.012*m.y),c2=abs(m.x-98.6+.006*m.y);k+=(.11*exp(-c1*c1*1.4)-.05*exp(-c2*c2*.9));o+=.12*exp(-c1*c1*.5);}
 k+=(g.g-.5)*.10;
 float ink=dot(texture(inkT,u).rgb,pick);vec2 mk=texture(markT,u).rg;
 float red=stamp*mk.g*(.93+(g.r-.5)*.5);
 float pen=0.;if(isNote>.5){float ln=step(85.5,m.y),x=m.x+(m.y-(ln>.5?103.:81.))*.2;int i=ln<.5?(x<44.?0:x<98.5?1:2):(x<57.8?3:x<88.?4:x<120.?5:x<144.5?6:7);
  float lit=max(clamp(ha*1.1,0.,1.),smoothstep(-1.2,.2,log2(la+.001)));pen=mk.r*min(1.06,mix(.17,.60,lit)+.46*rd[i]);}
 float thin=cov*(1.-.07*clamp(ha,0.,1.)*(1.-smoothstep(0.,.4,film1)));pen=mix(pen,min(1.12,mk.r*1.3),film1);
 A=vec4(clamp(k,0.,1.),clamp(o,0.,1.),red,1.)*cov;B=vec4(ink*thin,pen*thin,0.,thin);}`;
  // the press of the film: three screens at their own angles, dry spots, paper tooth
  const F_PRESS = HEAD + `uniform sampler2D plate,line,noise;uniform vec2 res;uniform float unit,crisp,grow;uniform vec2 pin;in vec2 q;out vec4 O;
float lift(float v,float t,float w){return smoothstep(t-w,t+w,v);}
float stip(float v,vec2 p,float ang,float pitch,float off,float dry,float amp){v=clamp(v,0.,1.);float a=6.2831853*cos(ang)/pitch,b=6.2831853*sin(ang)/pitch;
 float r=.5+.25*(cos(a*p.x+b*p.y)+cos(a*p.y-b*p.x))-off;
 float d=lift(v+.032*sin(v*6.2831853)-r,0.,crisp);d=(d+(1.-d)*lift(v,.93,.07))*lift(v,.053,.053);return (v+amp*(d-v))*dry;}
void main(){vec2 uv=q;vec4 A=texture(plate,uv),B=texture(line,uv);vec2 p=vec2(q.x,1.-q.y)*res;p=((p-pin)/grow+pin)/unit;
 vec4 g=texture(noise,p*1.5/1024.);float tooth=(g.r-.5)*8.,med=(g.g-.5)*8.;vec2 D=(g.ba-.5)*2.;
 vec4 g2=texture(noise,p*1.5/1024.*.71+.37);float n2=(g2.r-.5)*8.;
 vec2 P=p+.27*D;float off=tooth*.044+n2*.03+med*.008;
 float h1=lift(tooth*.55+med*.45+n2*.5,2.35,.46),h2=lift(tooth*.5+med*.4-n2*.55,2.3,.46);
 float k=clamp(stip(A.r,P,.7374,4.2,off,clamp(.987-.018*tooth-.014*med-.3*h1,0.,1.),.53)+B.r*clamp(.994+tooth*.014-med*.014,0.,1.),0.,1.);
 float o=stip(A.g,P,.3054,3.93,off,clamp(.987-.018*tooth-.3*h2,0.,1.),.40),r=stip(A.b,P,-.384,4.16,off,clamp(.987-.02*tooth-.3*h1,0.,1.),.45);
 vec3 page=vec3(1.,.906,.753),amber=vec3(.934,.604,.264),ruby=vec3(.928,.177,.062),key=vec3(.025,.086,.139),pig=vec3(2.28,1.31,.89);
 float pulp=tooth*.010+med*.007;
 vec3 base=(page+(amber-page)*o)*(1.+(ruby/page-1.)*r);
 vec3 c=base+(key*(1.-.147*o-.14*r)-base)*k/(k+(1.-k)/pig)+pulp*(1.-.5*k);
 float gr=.25+pulp*3.2+.03*n2;vec3 lead=vec3(gr+.02,gr+.003,gr-.012);
 float h=clamp(B.g*(1.+tooth*.10)-.10*max(0.,tooth-.5),0.,1.);c=mix(c,lead,h);
 O=vec4(clamp(c,0.,1.),1.);}`;

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p.s = (p.s || []).concat(s); }
    gl.linkProgram(p); return p;
  }
  function finish(gl, p) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(p.s.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u };
  }
  const picture = src => new Promise((y, n) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => y(i), () => y(i)); i.onerror = n; i.src = src; });

  async function mount(root, base = 'hand/') {
    const cv = root.querySelector('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.keepFrame });
    if (!gl) throw Error('no webgl2');
    const small = innerWidth < 700, line = root.querySelector('.line'), say = (k, d) => root.dispatchEvent(new CustomEvent('hand:' + k, { detail: d, bubbles: true }));
    const progs = [[V_QUAD, F_NOISE], [V_QUAD, F_DESK], [V_ITEM, F_ITEM], [V_QUAD, F_PRESS]].map(a => program(gl, ...a));
    const pics = await Promise.all([small ? 'ink-s.png' : 'ink.png', small ? 'marks-s.png' : 'marks.png', 'lamp.webp', 'pencil.webp'].map(f => picture(base + f)));
    const par = gl.getExtension('KHR_parallel_shader_compile'); if (par) for (let i = 0; i < 90 && !progs.every(p => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)); i++) await new Promise(f => setTimeout(f, 16));
    const [pNoise, pDesk, pItem, pPress] = progs.map(p => finish(gl, p));
    const wait = () => new Promise(f => requestAnimationFrame(f));
    const tex = (fill, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); fill(); const c = o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return t; };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const T = []; for (const i of pics) { T.push(tex(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i), { mip: true })); await wait(); }
    const quad = gl.createVertexArray(); gl.bindVertexArray(quad); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const grain = tex(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null), { wrap: true });
    { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, grain, 0); gl.viewport(0, 0, 1024, 1024); gl.useProgram(pNoise.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
    gl.bindTexture(gl.TEXTURE_2D, grain); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

    // one grid per sheet
    const count = (NX + 1) * (NY + 1), uvs = new Float32Array(count * 2), idx = new Uint16Array(NX * NY * 6);
    for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { uvs[k++] = i / NX; uvs[k++] = j / NY; }
    for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.set([a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1], k); k += 6; }
    const uvB = gl.createBuffer(), ixB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uvB); gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    const H = new Float32Array(count);
    const make = (name, w, h, pick) => { const it = { name, w, h, pick, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, lift: 0, vl: 0, gx: 0, gy: 0, px: 1, py: 0, peel: 0, ph: Math.random() * 6, held: false, shown: false, data: new Float32Array(count * 5), vao: gl.createVertexArray(), buf: gl.createBuffer(), moved: true, seed: pick[0] * 1.7 + pick[1] * 4.1 + pick[2] * 2.9 };
      gl.bindVertexArray(it.vao); gl.bindBuffer(gl.ARRAY_BUFFER, uvB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, it.buf); gl.bufferData(gl.ARRAY_BUFFER, it.data.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 20, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ixB); return it; };
    const order = make('order', PW, PH, [1, 0, 0]), note = make('note', PW, PH, [0, 1, 0]), bill = make('invoice', PW, PH, [0, 0, 1]), pencil = make('pencil', 164, 164 * .06424, [0, 0, 0]); pencil.pen = true;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const papers = [order, note, bill]; let stack = [order, note, bill, pencil];

    // size of the stage, and where things lie on it
    let W = 0, Hh = 0, dpr = 1, S = 1, unit = 1, quality = 1, fbo = null, plates = [], cam = { x: 0, y: 0 }, ctr = { x: 0, y: 0 }, zoom = 1, goalZoom = 1, dropY = 0, goalY = 0, phone = false, tall = false; // tall: upright tablets show the phone's tall clip too
    const size = () => {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false; W = w; Hh = h; phone = W < 700; { const v = root.querySelector('.way'); if (v && !v.src) { tall = phone || W < Hh * .95; root.classList.toggle('is-tall', tall); } }
      dpr = Math.min(2, devicePixelRatio || 1) * quality; const most = 5.4e6; if (W * Hh * dpr * dpr > most) dpr = Math.sqrt(most / (W * Hh));
      const a = Math.round(W * dpr), b = Math.round(Hh * dpr); S = Math.min(phone ? W * .84 : W * (W < 1000 ? .62 : .51), (Hh - 90) * (phone ? .58 : .73) * PW / PH) / PW; unit = clamp(W / 1280, .82, 1.7);
      if (cv.width === a && cv.height === b && fbo) return true; fitMachine(); cv.width = a; cv.height = b;
      plates.forEach(t => gl.deleteTexture(t)); if (fbo) gl.deleteFramebuffer(fbo); fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      plates = [0, 1].map(i => { const t = tex(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); dirty = true; return true;
    };
    // the machine stands right behind the papers and never over the question
    const fitMachine = () => { const m = root.querySelector('.machine'), q = root.querySelector('.head'); if (!m || !q) return; const z = S * (phone ? 1 : .86), top = homeY() + lowY() - 59 * z, w = phone ? W : Math.min(PW * z * 1.5, W * .8), h = clamp(top + 10 - q.offsetHeight - 2, w * .15, w * 610 / 1920); m.style.width = w + 'px'; m.style.height = h + 'px'; m.style.top = top + 10 - h + 'px'; };
    const s = () => S * zoom, toWorld = (x, y) => ({ x: (x - ctr.x) / s() + cam.x, y: (y - ctr.y) / s() + cam.y }), toScreen = (x, y) => ({ x: (x - cam.x) * s() + ctr.x, y: (y - cam.y) * s() + ctr.y });

    // state
    let state = 'wait', dirty = true, seen = false, running = false, last = 0, now = 0, t0 = 0, helped = 0, helpAt = 0, step = 0, read = new Float32Array(8), readAll = 0, blocked = 0, morph = 0, foundAt = 0, filmOn = false, auto = null, touched = false, lampOn = 1, lampGoal = 1, stamp = 0, stampAt = -1, jobs = [];
    const light = { x: -40, y: -20, gx: -40, gy: -20, on: 0, goal: 0, r: 1 }, pointer = { x: 0, y: 0, in: false };
    const later = (t, f) => jobs.push({ at: now + t, f });
    const speak = t => { if (line && line.textContent !== t) { line.textContent = t; line.classList.remove('new'); void line.offsetWidth; line.classList.add('new'); } };

    // a sheet held at one point: the corner follows the hand, the rest hangs behind it
    const cs = it => { it.c = Math.cos(it.a); it.s = Math.sin(it.a); };
    const local = (it, x, y) => { const dx = x - it.x, dy = y - it.y; return { x: dx * it.c + dy * it.s, y: -dx * it.s + dy * it.c }; };
    const world = (it, x, y) => ({ x: it.x + x * it.c - y * it.s, y: it.y + x * it.s + y * it.c });
    const hitItem = (it, x, y, pad = 0) => { if (!it.shown) return false; const q = local(it, x, y); return Math.abs(q.x) < it.w / 2 + pad && Math.abs(q.y) < it.h / 2 + (it.pen ? 4 : 0) + pad; };
    const pick = (x, y) => { for (let i = stack.length - 1; i >= 0; i--) if (hitItem(stack[i], x, y)) return stack[i]; return null; };
    const front = it => { stack = stack.filter(q => q !== it); stack.push(it); if (!it.pen && stack.includes(pencil) && !pencil.under) { /* the pencil stays where it lies, above or below */ } };
    const bounds = () => { const a = toWorld(0, 0), b = toWorld(W, Hh); return { l: a.x, t: a.y, r: b.x, b: b.y }; };

    function grab(it, x, y) { front(it); const q = local(it, x, y); it.gx = q.x; it.gy = q.y; it.held = true; it.tx = x; it.ty = y; it.vx = it.vy = 0; const l = Math.hypot(q.x, q.y) || 1; it.px = -q.x / l; it.py = -q.y / l; it.peel = clamp(Math.max(Math.abs(q.x) / (it.w / 2), Math.abs(q.y) / (it.h / 2)) * 1.5 - .5, 0, 1); it.edge = Math.abs(q.x * it.px) + Math.abs(q.y * it.py); it.level = false; say('lift', { v: 1, name: it.name }); }
    function drop(it) { it.held = false; it.fall = now; }
    function flatten(it, x, y, a = 0) { it.level = { x, y, a }; it.held = false; }

    function move(it, dt) {
      cs(it); let active = false;
      if (it.held) {
        const g = world(it, it.gx, it.gy), f = 1 - Math.exp(-dt * 42), dx = (it.tx - g.x) * f, dy = (it.ty - g.y) * f, rx = it.x - g.x, ry = it.y - g.y, rl = Math.hypot(rx, ry);
        let da = Math.atan2(rx * (ry - dy) - ry * (rx - dx), rx * (rx - dx) + ry * (ry - dy)) * (it.pen ? .8 : .5) * ease((rl - 6) / 48);
        if (!it.pen) { const lim = .42, out = clamp((Math.abs(it.a) - lim * .4) / (lim * .6), 0, 1); if (da * it.a > 0) da *= 1 - out; }
        it.va = mix(it.va, da / dt, 1 - Math.exp(-dt * 26)); it.a += it.va * dt; if (!it.pen && Math.abs(it.a) > .5) it.va *= .6; cs(it);
        const ox = it.gx * it.c - it.gy * it.s, oy = it.gx * it.s + it.gy * it.c, nx = g.x + dx - ox, ny = g.y + dy - oy, k = 1 - Math.exp(-dt * 24);
        it.vx = mix(it.vx, (nx - it.x) / dt, k); it.vy = mix(it.vy, (ny - it.y) / dt, k); it.x = nx; it.y = ny; active = true;
      } else if (it.level) {
        const g = it.level, f = 1 - Math.exp(-dt * 7.5); it.x += (g.x - it.x) * f; it.y += (g.y - it.y) * f; it.a += (g.a - it.a) * f; it.va = it.vx = it.vy = 0; active = true;
        if (Math.hypot(g.x - it.x, g.y - it.y) < .15 && Math.abs(g.a - it.a) < .002) { it.level = false; }
      } else {
        const v = Math.hypot(it.vx, it.vy), drag = Math.exp(-dt * (5.2 + 4 * (1 - it.lift))), stop = Math.max(0, 1 - 42 * dt / (v + 1)); it.vx *= drag * stop; it.vy *= drag * stop; it.va *= Math.exp(-dt * 7.5); if (Math.abs(it.va) < .01) it.va = 0;
        it.x += it.vx * dt; it.y += it.vy * dt; it.a += it.va * dt; const b = bounds(), m = it.pen ? 20 : 52, n = it.pen ? 8 : 26;
        const px = clamp(it.x, b.l + m, b.r - m), py = clamp(it.y, b.t + topMM() + (it.pen ? 8 : (Math.abs(it.c) * 59 + Math.abs(it.s) * 102) * .97), b.b - n), q = 1 - Math.exp(-dt * 9); if (px !== it.x || py !== it.y) { it.x += (px - it.x) * q; it.y += (py - it.y) * q; if (Math.hypot(px - it.x, py - it.y) > .1) active = true; }
        if (!it.pen && Math.abs(it.a) > .2) { it.a += (Math.sign(it.a) * .2 - it.a) * (1 - Math.exp(-dt * 5)); active = true; }
        if (v > .3 || it.va) active = true;
      }
      const goal = it.held ? 1 : it.level ? .28 * clamp(Math.hypot(it.level.x - it.x, it.level.y - it.y) / 20, 0, 1) : 0, k = it.held || it.level ? 210 : 120, c = it.held ? 21 : 15;
      const was = it.lift; it.vl += ((goal - it.lift) * k - it.vl * c) * dt; it.lift += it.vl * dt; if (it.lift < 0) { if (it.vl < -.9) { say('slap', { v: clamp(-it.vl / 5, .15, 1), name: it.name }); it.puff = now; } it.lift = 0; it.vl *= -.18; }
      if (Math.abs(it.lift - goal) > .002 || Math.abs(it.vl) > .01) active = true; if (was !== it.lift) active = true;
      it.ph += dt * (6 + Math.hypot(it.vx, it.vy) * .02); return active;
    }
    const topMM = () => { const h = root.querySelector('.head'); return state === 'dark' && h ? (headH || (headH = h.offsetHeight)) / s() : 0; }; let headH = 0, covered = false;

    function shape(it) {
      cs(it); const { w, h, data: D, lift, c, s: sn } = it, sp = Math.hypot(it.vx, it.vy), hx = sp > 1 ? -(it.vx * c + it.vy * sn) / sp : 0, hy = sp > 1 ? -(-it.vx * sn + it.vy * c) / sp : 0, air = clamp(sp / 900, 0, 1) * lift, dx = w / NX, dy = h / NY, flat = 1 - morph;
      for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
        const x = (i / NX - .5) * w, y = (j / NY - .5) * h, u = x / w * 2, v = y / h * 2; let z;
        if (it.pen) z = 1.6 + lift * 9;
        else {
          const ax = x - it.gx, ay = y - it.gy, d2 = ax * ax + ay * ay, al = Math.max(0, 1 - (ax * it.px + ay * it.py) / 104), back = clamp((ax * hx + ay * hy) / 150, 0, 1);
          z = lift * (3.5 + 13 * Math.exp(-d2 / 2000) + 40 * it.peel * al * al) + air * 26 * back * back * (1 + .4 * Math.sin(it.ph * 2.3 + back * 4));
          // a sheet is never quite flat
          z += .5 * (1 + Math.sin(x * .034 + it.seed) * Math.cos(y * .05 + it.seed * 2)) + 1.5 * Math.pow(Math.max(0, u * .55 + v * .45), 7) + 1.1 * Math.pow(Math.max(0, -u * .5 + v * .5), 6);
        }
        H[k] = z * flat;
      }
      for (let j = 0, k = 0, o = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) {
        const x = (i / NX - .5) * w, y = (j / NY - .5) * h, l = i ? k - 1 : k, r = i < NX ? k + 1 : k, t = j ? k - NX - 1 : k, b = j < NY ? k + NX + 1 : k, gx = (H[r] - H[l]) / (dx * (i && i < NX ? 2 : 1)), gy = (H[b] - H[t]) / (dy * (j && j < NY ? 2 : 1));
        D[o++] = it.x + x * c - y * sn; D[o++] = it.y + x * sn + y * c; D[o++] = H[k]; D[o++] = gx * c - gy * sn; D[o++] = gx * sn + gy * c;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, it.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
    }

    const filmRect = () => { if (tall) { const w = Math[phone ? 'min' : 'max'](W, Hh * 1080 / 1544), k = w / (.393 * 1920); return { k, x: (W - w) / 2 - .1485 * 1920 * k, y: (Hh - 1080 * k) / 2 }; } const k = Math.max(W / 1920, Hh / 1080); return { k, x: (W - 1920 * k) / 2, y: (Hh - 1080 * k) / 2 }; };
    function draw() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND);
      const dark = 1 - lampOn, amb = mix(.2, .25, dark) * (1 - .5 * ease(readAll)), R = (phone ? 66 : 70) * light.r, all = (p, u) => { gl.useProgram(p); gl.uniform2f(u.res, W, Hh); gl.uniform2f(u.hand, light.x, light.y); gl.uniform1f(u.lampOn, lampOn); gl.uniform1f(u.handOn, light.on); gl.uniform1f(u.amb, amb); gl.uniform1f(u.R, R); gl.uniform2f(u.cam, cam.x, cam.y); gl.uniform2f(u.ctr, ctr.x, ctr.y); gl.uniform1f(u.s, s()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, grain); gl.uniform1i(u.noise, 0); };
      let u = pDesk.u; all(pDesk.p, u); gl.uniform1f(u.unit, unit); gl.uniform1f(u.lampK, phone ? .001 : W / 1280 * .78); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T[2]); gl.uniform1i(u.lampT, 1); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = pItem.u; all(pItem.p, u); gl.uniform1f(u.dark, dark);
      [T[0], T[1], T[3]].forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(u.inkT, 1); gl.uniform1i(u.markT, 2); gl.uniform1i(u.penT, 3); gl.uniform1fv(u.rd, read);
      const r = filmRect(), F = FILM; gl.uniformMatrix3fv(u.film, false, [F[0] * r.k + F[6] * r.x, F[3] * r.k + F[6] * r.y, F[6], F[1] * r.k + F[7] * r.x, F[4] * r.k + F[7] * r.y, F[7], F[2] * r.k + r.x, F[5] * r.k + r.y, 1]);
      for (const it of stack) { if (!it.shown) continue; gl.bindVertexArray(it.vao); gl.uniform2f(u.size, it.w, it.h); gl.uniform2f(u.rot, it.c, it.s); gl.uniform3fv(u.pick, it.pick); gl.uniform1f(u.isNote, +(it === note)); gl.uniform1f(u.isPen, +!!it.pen); gl.uniform1f(u.stamp, it === bill ? stamp : 0); const m = it === note ? morph : 0; gl.uniform1f(u.morph, m); gl.uniform1f(u.film1, m);
        gl.uniform1f(u.soft, 1); gl.uniform1f(u.shade, it.pen ? 1.5 : 1.7); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        gl.uniform1f(u.shade, 0); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(pPress.p); u = pPress.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, plates[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, plates[1]); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, grain);
      gl.uniform1i(u.plate, 0); gl.uniform1i(u.line, 1); gl.uniform1i(u.noise, 2); gl.uniform2f(u.res, W, Hh); gl.uniform1f(u.unit, unit); gl.uniform1f(u.crisp, .2815 / clamp(unit * dpr / 1.5, .8, 1.6)); gl.uniform1f(u.grow, 1); gl.uniform2f(u.pin, W / 2, Hh / 2); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // is this word of the pencil note free, and is the light on it?
    const free = i => { const [l, r, t, b] = WORDS[i], above = stack.slice(stack.indexOf(note) + 1).filter(q => !q.pen); let ok = 0; for (let k = 0; k < 6; k++) { const q = world(note, mix(l, r, (k % 3) / 2) - PW / 2, mix(t, b, k < 3 ? .25 : .8) - PH / 2), z = toScreen(q.x, q.y); if (z.x > 0 && z.y > 0 && z.x < W && z.y < Hh && !above.some(p => hitItem(p, q.x, q.y))) ok++; } return ok >= 5; };
    const lit = i => { const [l, r, t, b] = WORDS[i]; let best = 0; for (let k = 0; k <= 2; k++) { const q = world(note, mix(l, r, k / 2) - PW / 2, (t + b) / 2 - PH / 2), d = Math.hypot(q.x - light.x, q.y - light.y) / (66 * light.r); best = Math.max(best, Math.exp(-d * d * 1.25)); } return best; };
    const openWords = () => WORDS.reduce((n, _, i) => n + free(i), 0);
    function reading(dt) {
      if (state !== 'dark' || !note.shown || note.lift > .9 && Math.hypot(note.vx, note.vy) > 260) return false; let n = 0, any = false;
      for (let i = 0; i < 8; i++) { if (read[i] >= 1) { n++; continue; } if (readAll > .9) { read[i] = Math.min(1, read[i] + dt * 3); any = true; continue; } const can = i === 0 || i === 3 || read[i - 1] > .5 || !free(i - 1), v = light.on > .4 && free(i) ? lit(i) : 0; if (v > .5 && (can || v > .9)) { const was = read[i]; read[i] = Math.min(1, was + dt * (2.1 + 2 * v)); any = true; if (was < .5 && read[i] >= .5) say('word', { i }); } }
      const open = openWords(); if (n >= 3 && open >= 7 && light.on > .4) { readAll += dt; any = true; } if (n >= 5 && open < 7) { blocked += dt; any = true; } if (n === 8 || blocked > 1.1) found(); return any;
    }

    function found(how) {
      if (state === 'found' || state === 'film' || state === 'end') return; state = 'found'; foundAt = now; papers.concat(pencil).forEach(p => p.held = false); hold = null; cv.style.cursor = ''; read.fill(1); auto = null; jobs = []; front(note); note.level = false; note.vx = note.vy = note.va = 0;
      stack = stack.filter(q => q !== pencil); stack.splice(stack.indexOf(note), 0, pencil);
      const c = world(note, 106 - PW / 2, 84 - PH / 2); light.gx = c.x; light.gy = c.y; root.classList.add('is-found'); root.classList.remove('is-checks'); say('found', { how }); if (line) line.setAttribute('aria-live', 'off'); speak(LINES.found); // the status line already tells screen readers
      if (film) { film.load && film.readyState < 2 && film.load(); }
    }

    // help comes by itself, one step at a time, only while the piece is on screen
    function help(dt) {
      if (state !== 'dark' || hold) return false; helped += dt; const go = (n, t) => { if (step < n && helped > t) { step = n; return true; } return false; };
      if (go(1, 12)) { speak(LINES.one); say('help', { n: 1 }); }
      if (go(2, 23)) { speak(LINES.two); say('help', { n: 2 }); if (openWords() < 7) { const b = bounds(); let side = (note.x < (b.l + b.r) / 2) ? 1 : -1; stack.slice(stack.indexOf(note) + 1).forEach(p => { if (!p.pen) flatten(p, p.x + side * (phone ? 26 : 42), p.y - 22, p.a * .5); }); } }
      if (go(3, 34)) { speak(LINES.three); say('help', { n: 3 }); part(); }
      if (go(4, 43)) { part(); auto = { t: 0 }; say('help', { n: 4 }); }
      if (auto) { auto.t += dt; const a = auto.t / 2.6, two = a > 1 ? 1 : 0, f = clamp(a - two, 0, 1), q = world(note, mix(34, 158, f) - PW / 2, (two ? 97 : 76) - PH / 2); light.gx = q.x; light.gy = q.y; if (a > 2.3) { readAll = 2; auto.t = 0; } return true; } return false;
    }
    function part() { const c = toWorld(W / 2, homeY()); front(note); if (stack.includes(pencil)) { stack = stack.filter(q => q !== pencil); stack.splice(0, 0, pencil); } flatten(note, c.x, c.y, -.03); flatten(order, c.x - (phone ? 30 : 128), c.y - (phone ? 78 : 30), .08); flatten(bill, c.x + (phone ? 30 : 128), c.y - (phone ? 78 : 26), -.07); }

    // pointer
    let hold = null, down = null, hurry = false; const at = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const aim = (p, touch) => { const q = toWorld(p.x, p.y - (touch ? 34 : 0)); light.gx = q.x; light.gy = q.y; };
    const busy = () => state === 'found' || state === 'film' || state === 'end' || state === 'wait';
    cv.addEventListener('pointermove', e => { const p = at(e), t = e.pointerType !== 'mouse'; if (busy() && state !== 'end') return; pointer.in = true; if (auto && !hold) { if (e.pointerType === 'mouse' && e.movementX === 0 && e.movementY === 0) return; } if (!auto) aim(p, t); touched = true;
      if (hold && e.pointerId === hold.id) { const q = toWorld(p.x, p.y); hold.it.tx = q.x + hold.ox; hold.it.ty = q.y + hold.oy; if (Math.hypot(p.x - down.x, p.y - down.y) > 5) down.far = true; } else if (!t) { const q = toWorld(p.x, p.y); cv.style.cursor = pick(q.x, q.y) ? 'grab' : ''; } dirty = true; wake(); });
    cv.addEventListener('pointerdown', e => { if (busy() || e.button) return; const p = at(e), q = toWorld(p.x, p.y), it = pick(q.x, q.y); touched = true; aim(p, e.pointerType !== 'mouse'); dirty = true; wake(); if (!it || hold) return; if (state === 'checks') { hurry = true; machine.playbackRate = 3.2; } auto = null; try { cv.setPointerCapture(e.pointerId); } catch {} down = { x: p.x, y: p.y, t: now, far: false, on: it === note && note === topAt(q) ? local(note, q.x, q.y) : null }; hold = { it, id: e.pointerId, ox: 0, oy: 0 }; grab(it, q.x, q.y); cv.style.cursor = 'grabbing'; });
    const topAt = q => pick(q.x, q.y);
    const up = e => { if (!hold || e.pointerId !== hold.id) return; const it = hold.it, g = world(it, it.gx, it.gy), lx = it.tx - g.x, ly = it.ty - g.y; hold = null; drop(it); cv.style.cursor = 'grab'; if (down.far && Math.hypot(lx, ly) > 14) flatten(it, it.x + lx, it.y + ly, it.a); /* a very quick throw: the paper still goes where the hand let go */ if (!down.far && e.type === 'pointerup') { const m = down.on && { x: down.on.x + PW / 2, y: down.on.y + PH / 2 }; if (state === 'dark' && m && m.x > 22 && m.x < 192 && m.y > 62 && m.y < 106) { readAll = 2; for (let i = 0; i < 8; i++) if (free(i)) read[i] = Math.max(read[i], .5); const c = world(note, 0, 24); light.gx = c.x; light.gy = c.y; } else if (!it.pen) flatten(it, it.x, it.y, 0); } wake(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, up));
    cv.addEventListener('pointerleave', () => { pointer.in = false; });
    // a finger on a paper moves the paper, a finger on the desk scrolls the page
    cv.addEventListener('touchstart', e => { if (busy() || e.touches.length > 1) return; const t = e.touches[0], p = at(t), q = toWorld(p.x, p.y); if (pick(q.x, q.y)) e.preventDefault(); }, { passive: false });
    // keyboard: one button for each paper
    root.querySelectorAll('[data-paper]').forEach(b => { const it = { order, note, invoice: bill }[b.dataset.paper]; const shine = () => { const q = world(it, 0, it === note ? 22 : 0); light.gx = q.x; light.gy = q.y; touched = true; wake(); };
      b.addEventListener('focus', () => { if (!busy()) shine(); });
      b.addEventListener('click', () => { if (busy()) return; auto = null; front(it); const c = toWorld(W / 2, homeY()); flatten(it, c.x, c.y, 0); light.gx = c.x; light.gy = c.y + 22; touched = true; if (it === note) { later(.5, () => { auto = { t: 0 }; step = 4; }); } wake(); });
      b.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || busy()) return; e.preventDefault(); const g = it.level || it; flatten(it, g.x + d[0] * 18, g.y + d[1] * 18, it.a); light.gx = g.x + d[0] * 18; light.gy = g.y + d[1] * 18; wake(); }); });

    // the running order
    const film = root.querySelector('.way'), machine = root.querySelector('.machine video'), lamps = [...root.querySelectorAll('.ten li')];
    const LAMPS = JSON.parse(root.dataset.lamps || '[]'), RATE = 1.25;
    const src = v => { if (v && !v.src) { v.src = (v === film ? tall : phone) ? v.dataset.small : v.dataset.large; v.preload = 'auto'; v.load(); } return v; };
    const homeY = () => phone ? Hh * .5 : (headPx() + Hh) / 2 - 4; const headPx = () => headH || (headH = root.querySelector('.head').offsetHeight); const lowY = () => phone ? 62 : Hh - 16 - 64 * S * .86 - homeY(); // while the machine works, the papers lie at the lower edge
    function place() { ctr.x = W / 2; ctr.y = homeY(); }
    function fly(it, from, to, at, a) { later(at, () => { it.shown = true; it.x = to[0] + from[0]; it.y = to[1] + from[1]; it.a = a + from[2]; it.gx = -it.w * .36; it.gy = -it.h * .3; it.px = .8; it.py = .6; it.peel = .7; it.lift = .9; it.vl = 0; it.level = false; it.air = { t: 0, x0: it.x, y0: it.y, a0: it.a, x: to[0], y: to[1], a }; front(it); stack = stack.filter(q => q !== pencil); stack.splice(0, 0, pencil); wake(); }); }
    function flying(it, dt) { const f = it.air; if (!f) return false; f.t += dt / .3; const k = 1 - Math.pow(1 - Math.min(1, f.t), 2.2), ox = it.x, oy = it.y; it.x = mix(f.x0, f.x, k); it.y = mix(f.y0, f.y, k); it.a = mix(f.a0, f.a, k); it.vx = (it.x - ox) / dt * .6; it.vy = (it.y - oy) / dt * .6; it.lift = Math.max(0, 1 - Math.pow(f.t, 2.4)); if (f.t >= 1) { it.air = null; it.lift = 0; it.vl = 0; it.vx = it.vy = 0; say('slap', { v: 1, name: it.name }); } return true; }
    function deal(first) {
      place(); const far = W / S; pencil.shown = true; pencil.x = phone ? 76 : Math.min(far * .41, 182); pencil.y = phone ? 88 : 10; pencil.a = phone ? -.42 : -1.79; pencil.lift = 0;
      const sh = first ? [[-4, 1, -.1], [5, 1, .077], [0, 0, 0]] : [[-9, -4, .05], [6, 5, -.09], [1, -2, .035]], who = first ? [order, note, bill] : [note, order, bill]; papers.forEach(p => { p.shown = false; p.held = false; p.level = false; p.air = null; });
      who.forEach((p, i) => fly(p, i === 1 ? [-far, 60, -.2] : [far * (i ? .9 : .6), 66, .2], sh[i], .25 + i * .36, sh[i][2]));
    }
    function begin() {
      state = 'checks'; t0 = now; deal(true); root.classList.add('is-checks'); speak(LINES.checks); src(machine); goalZoom = zoom = phone ? 1 : .86; goalY = dropY = lowY(); light.on = 0;
      const go = () => { if (state !== 'checks') return; root.classList.add('is-machine'); machine.playbackRate = hurry ? 3.2 : RATE; const p = machine.play(); if (p) p.catch(() => later(.5, lampOut)); };
      later(1.25, () => { if (machine.readyState > 2) go(); else { let ok = false; machine.addEventListener('canplay', () => { if (!ok) { ok = true; go(); } }, { once: true }); later(5, () => { if (!ok) { ok = true; lampOut(); } }); } });
      machine.addEventListener('ended', () => { if (state !== 'checks') return; stampDown(); }, { once: true });
    }
    function stampDown() { stampAt = now; later(.16, () => { bill.vl += 3.2; bill.gx = 0; bill.gy = 20; bill.peel = 0; }); later(hurry ? .6 : .95, lampOut); }
    function lampOut() { if (state !== 'checks') return; state = 'dark'; if (stampAt < 0) { stamp = 1; stampAt = now - 1; } lamps.forEach(l => l.classList.add('lit')); lampGoal = 0; say('lamp', {}); root.classList.remove('is-machine', 'is-checks'); root.classList.add('is-dark'); goalZoom = 1; goalY = 0; helped = 0; step = 0; if (!touched) { const c = toWorld(W * .5, ctr.y - 30); light.x = light.gx = c.x - 60; light.y = light.gy = c.y; } later(.65, () => { light.goal = 1; speak(LINES.dark); say('light', {}); src(film); film.preload = 'auto'; }); }
    // The last picture of the clip cuts the title line above the bill. While the camera closes in, the crop moves down until that line is out.
    // Measured in the clip at 1280 x 720: the line above the table ends at 70, the 9 at 1185. Phones have a clip of their own that shows the whole line.
    function crop() {
      const k = tall ? 0 : ease((film.currentTime - 9.27) / .36), s = film.style; if (k <= 0) { if (s.transform) s.transform = s.objectPosition = ''; return; }
      const s0 = Math.max(W / 1280, Hh / 720), x0 = (1280 - W / s0) / 2, y0 = (720 - Hh / s0) / 2, y1 = Math.max(70, y0), s1 = Math.max(s0, Hh / (720 - y1)), x1 = Math.max((1280 - W / s1) / 2, 1185 - W / s1, 0);
      s.objectPosition = `${-mix(x0, x1, k) * s0}px ${-mix(y0, y1, k) * s0}px`; s.transform = `scale(${mix(1, s1 / s0, k)})`;
    }
    function again() {
      film.pause(); film.currentTime = 0; film.style.transform = film.style.objectPosition = ''; if (line) line.setAttribute('aria-live', 'polite'); root.classList.remove('is-found', 'is-film', 'is-end'); root.classList.add('is-dark'); filmOn = false; morph = 0; read.fill(0); readAll = blocked = 0; light.goal = 1; light.on = .2; state = 'dark'; helped = 0; step = 0; stamp = 1; lampOn = lampGoal = 0; lamps.forEach(l => l.classList.add('lit')); deal(false); speak(LINES.dark); last = 0; wake();
    }
    root.querySelectorAll('.again').forEach(b => b.addEventListener('click', again));

    function script(dt) {
      for (const j of jobs.slice()) if (now >= j.at) { jobs.splice(jobs.indexOf(j), 1); j.f(); }
      let busyNow = jobs.length > 0;
      if (root.classList.contains('is-machine') && state === 'checks') { const t = machine.currentTime; lamps.forEach((l, i) => { if (t >= LAMPS[i] && !l.classList.contains('lit')) { l.classList.add('lit'); say('check', { i }); } }); busyNow = true; }
      if (stampAt >= 0 && stamp < 1) { const a = (now - stampAt) / .16; if (a >= 1) { stamp = 1; say('stamp', {}); } busyNow = true; }
      if (lampOn !== lampGoal) { lampOn += clamp(lampGoal - lampOn, -dt / .09, dt / .3); busyNow = true; }
      const ze = 1 - Math.exp(-dt * 3.2); if (Math.abs(zoom - goalZoom) > .0005 || Math.abs(dropY - goalY) > .05) { zoom += (goalZoom - zoom) * ze; dropY += (goalY - dropY) * ze; busyNow = true; } ctr.x = W / 2; ctr.y = homeY() + dropY;
      if (state === 'dark' && !touched && !auto) { const c = toWorld(W / 2, homeY()); light.gx = c.x + Math.sin(now * .55) * 92 - 10; light.gy = c.y - 22 + Math.sin(now * .83) * 24; busyNow = true; }
      const f = 1 - Math.exp(-dt * (auto || state === 'found' ? 7 : 26)), dx = light.gx - light.x, dy = light.gy - light.y; if (Math.hypot(dx, dy) > .05) { light.x += dx * f; light.y += dy * f; busyNow = true; }
      if (Math.abs(light.goal - light.on) > .002) { light.on += (light.goal - light.on) * (1 - Math.exp(-dt * 5)); busyNow = true; }
      { const p = hold && hold.it, over = !!p && state !== 'wait' && toScreen(0, p.y - Math.abs(p.c) * p.h / 2 - Math.abs(p.s) * p.w / 2).y < (headH || (headH = root.querySelector('.head').offsetHeight)) - 8; if (over !== covered) { covered = over; root.classList.toggle('is-over', over); } }
      if (state === 'found') {
        const t = now - foundAt; busyNow = true; light.r = 1 + .5 * ease(t / 1.2); lamps.forEach((l, i) => { if (t > .25 + i * .075 && l.classList.contains('lit')) { l.classList.remove('lit'); say('out', { i }); } });
        const rest = tall ? 1 : .55; morph = ease((t - rest) / 1.15); // on a phone the whole line can be read before the picture goes into the 3
        if (t > rest + .9 && !filmOn && film.readyState >= 2) { filmOn = true; root.classList.add('is-film'); later(.6, () => { film.play().catch(() => {}); say('way', {}); }); }
        if (filmOn && film.currentTime > .25) { state = 'film'; }
        if (t > 9 && !filmOn) { root.classList.add('is-film'); state = 'film'; film.play().catch(() => {}); }
      }
      if (state === 'film') { busyNow = true; crop(); if (film.ended) { state = 'end'; root.classList.add('is-end'); light.on = light.goal = 0; say('end', {}); } }
      return busyNow;
    }

    let slow = 0, frames = 0;
    function tick(ms) {
      if (!running) return; const real = Math.min(.1, (ms - last) / 1000 || .016), dt = Math.min(.034, real); last = ms; now += dt; if (!size()) { requestAnimationFrame(tick); return; }
      let a = script(dt); if (state !== 'film' && state !== 'end') { const n = dt > .02 ? 2 : 1; for (const it of stack) { if (!it.shown) continue; let m = flying(it, dt); if (!m) for (let i = 0; i < n; i++) m = move(it, dt / n) || m; if (m || dirty || morph > 0) { shape(it); a = true; } } if (reading(dt)) a = true; if (help(dt)) a = true; }
      if ((a || dirty) && state !== 'end' && !(state === 'film' && film.currentTime > .6)) { draw(); dirty = false; quietF = 0;
        if (real < .09) { frames++; slow += real; if (frames === 90) { if (slow / 90 > .0215 && quality > .55) { quality *= .8; fbo && (dirty = true); } frames = slow = 0; } } }
      requestAnimationFrame(tick);
    }
    let quietF = 0; function wake() { dirty = true; }
    const start = () => { if (running) return; running = true; last = 0; requestAnimationFrame(t => { last = t; tick(t); }); }, stop = () => { running = false; };
    size(); place(); papers.concat(pencil).forEach(shape); draw();
    new IntersectionObserver(es => { const e = es[es.length - 1]; if (e.isIntersecting) { start(); if (state === 'film' && filmOn && !film.ended) film.play().catch(() => {}); if (state === 'checks' && root.classList.contains('is-machine') && machine.paused && !machine.ended) machine.play().catch(() => {}); } else { stop(); machine.pause(); film.pause(); } }, { threshold: .12 }).observe(cv);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); const go = () => { if (running && size()) begin(); else setTimeout(go, 60); }; go(); } }, { threshold: Math.min(.5, .5) }).observe(cv);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else { const b = cv.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) start(); } });
    addEventListener('resize', () => { headH = 0; size(); place(); dirty = true; if (state === 'film' || state === 'end') crop(); });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); root.classList.add('is-still'); });
    root.classList.add('is-live');
    return root.hand = { openWords, papers: { order, note, bill, pencil }, light, toScreen, toWorld, world, found, again, get state() { return state; }, get read() { return read; }, skip: () => { machine.pause(); stampDown(); }, get helped() { return helped; }, set helped(v) { helped = v; }, get quality() { return quality; } };
  }
  window.Checker = { mount };
})();
