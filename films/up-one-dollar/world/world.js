// The film's world, live: the landscape of the option, the line of light, the ball, gold strings and glass candles. Plain WebGL 2.
import { X, Y, K, RB, PAID, TERM, RATE, px, py } from './model.js';
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const HEAD = `#version 300 es
precision highp float; precision highp int;
#define st(x,a,b) smoothstep(0.,1.,clamp(((x)-(a))/((b)-(a)),0.,1.))
const vec3 GREEN=vec3(.06,1.,.36), RED=vec3(1.,.085,.035), WARM=vec3(1.,.74,.42), GOLD=vec3(1.,.58,.20);
`;
const FULL = HEAD + `out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const LAND_V = HEAD + `
in vec2 g; uniform vec3 eye,R,U,F; uniform vec4 lens; uniform float day,rise,top; out vec3 P; out float q,dist; out vec2 sl; out vec2 sv;
float N(float x){ float a=abs(x)/1.41421356, t=1./(1.+.3275911*a); float e=1.-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-a*a); return .5*(1.+sign(x)*e); }
void main(){
  float s=mix(88.,top,g.x), v=mix(1.4,26.,g.y*g.y*.45+g.y*.55), T=(${TERM}.-day)/365., r=v*.01*sqrt(T), d=(log(s/100.)+(${RATE}+v*v*.00005)*T)/r, n=N(d);
  q=100.*(s*n-100.*exp(-${RATE}*T)*N(d-r))-${PAID}.; sl=vec2(100.*n,s*exp(-.5*d*d)*.3989423*sqrt(T)); sv=vec2(s,v);
  P=vec3((s-101.)*${X},(v-6.)*${Y},q*${K}*rise); vec3 c=P-eye; dist=dot(c,F);
  gl_Position=vec4(dot(c,R)*lens.x+lens.z*dist,dot(c,U)*lens.y+lens.w*dist,dist-.2,dist);
}`;
const LAND_F = HEAD + `
in vec3 P; in float q,dist; in vec2 sl,sv; out vec4 o;
uniform sampler2D rock; uniform vec3 eye,ball,ballC; uniform vec2 ballK; uniform vec4 make; uniform float shore,steps,rise,wire,top; uniform vec2 rockOn;
vec3 pointL(vec3 at,vec3 n,float soft){ vec3 d=at-P; float r2=dot(d,d); return vec3(max(dot(n,d)/sqrt(r2),0.)/(r2+soft)); }
void main(){
  vec2 z=sl*${K}/vec2(${X},${Y})*rise; vec3 Pu=vec3(1,0,z.x), Pv=vec3(0,1,z.y), n=normalize(vec3(-z,1.));
  vec3 t=texture(rock,vec2((P.y+6.5)/23.,(P.x+9.5)/13.)).xyz; vec2 h=(t.xy-.5019)*2.; h=h*abs(h)*4.; t.z=mix(.5,t.z,rockOn.x);
  float side=st(q,-.5,1.5), end=st(P.y,-5.8,-2.8), slope=max(length(sl/vec2(${X},${Y})),6.);
  h*=side*rockOn.x*(1.-steps);
  float rs=fract(q/5.); if(steps>0.){ float a=fwidth(q/5.); float lip=-.34*rs*rs*rs*steps/(1.+a*6.); h+=lip*sl/vec2(${X},${Y})/5.*.9; h+=(t.xy-.5)*.5*steps; }
  vec3 gs=(cross(Pv,n)*h.x+cross(n,Pu)*h.y)/dot(n,cross(Pu,Pv)); vec3 m=normalize(mix(n,normalize(n-gs),.9));
  vec3 hi=mix(vec3(.01276,.04292,.03712),vec3(.0464,.1148,.0916),t.z), lo=mix(vec3(.120,.030,.020),vec3(.016,.005,.006),st(q,-1.,-55.));
  if(steps>0.){ float ly=fract(sin(floor(q/5.)*12.9898)*43758.5453), w=.45*ly+.55*t.z; hi=mix(hi,mix(vec3(.003,.030,.025),vec3(.012,.120,.080),w),steps); lo=mix(lo,mix(vec3(.036,.0045,.004),vec3(.150,.014,.009),w)*mix(1.,.25,st(q,-14.,-88.)),steps); }
  hi=mix(vec3(.10,.115,.115),hi,make.z); lo=mix(vec3(.10,.115,.115)*.55,lo,make.z);
  float f25=abs(fract(q/25.+.5)-.5)*25./slope, aa=fwidth(q)/slope; float line=(1.-smoothstep(.006,.015+aa,f25))*min(1.,.022/aa)*st(abs(q),5.,8.);
  vec3 col=mix(lo,hi,st(q,-.8,.8)); col=mix(col,mix(vec3(.62,.60,.52),vec3(.74,.47,.21),steps),line*mix(side*.42,.9,steps)*make.z)*end;
  vec3 v=eye-P; float cam=length(v); v/=cam;
  // light: one low sun, one warm lamp, the red lamp under the line, the ball
  vec3 L=vec3(.80,.90,1.)*.668*max(dot(m,normalize(vec3(-4.5,11.,5.6))),0.);
  vec3 a=vec3(-9,9,11)-P; float ar=length(a); a/=ar; vec3 ax=normalize(vec3(-9,3.456,8.7285)); L+=vec3(1.,.86,.66)*38.*.318*max(dot(m,a),0.)/(ar*ar)*3.14*smoothstep(cos(.4189),1.,dot(a,ax))*1.;
  vec3 b=vec3(-3,-7,7)-P; float br=length(b); b/=br; L+=vec3(1.,.42,.26)*10.6*max(dot(m,b),0.)/(br*br)*smoothstep(cos(.541),1.,dot(b,normalize(vec3(1,-6.5,11.))));
  L*=make.w; L+=vec3(.5,.56,.58)*(1.-make.w)*(.25+.75*max(dot(m,normalize(vec3(-6,3,6))),0.));
  vec3 bl=pointL(ball+vec3(-.5,0,.9),m,.12)*3.04*ballK.x+pointL(ball,m,.02)*.50*ballK.x; L+=ballC*bl;
  float under=.85*exp(-length(P-ball+vec3(0,0,${RB}))/.55*2.2)*ballK.y;
  vec3 c=col*L*(1.-under); vec3 hv=normalize(v+normalize(ball+vec3(-.5,0,.9)-P)); c+=ballC*bl.x*.012*pow(max(dot(m,hv),0.),18.)*end*mix(2.5,1.,side);
  float deep=st(q,0.,-150.), fog=1.-exp(-cam*deep*.085); fog+=(1.-fog)*st(cam,9.,30.)*.42; fog*=make.w*make.z;
  c=mix(c,mix(vec3(.014,.0045,.0040),vec3(.013,.024,.030),st(q,-6.,6.))*end,fog);
  // the making of: grid lines of price and expected moves
  if(wire>0.){ vec2 gq=vec2((sv.x-88.)*2.,sv.y), fw=fwidth(gq); vec2 w=abs(fract(gq+.5)-.5)/max(fw,1e-5); float gl=(1.-smoothstep(.5,1.6,w.x))*clamp(.5/fw.x,0.,1.)+(1.-smoothstep(.5,1.6,w.y))*clamp(.5/fw.y,0.,1.); vec3 wc=mix(vec3(1.,.17,.09),vec3(.12,.85,.42),st(q,-.5,.5)); c=mix(c,c*.25+wc*min(gl,1.)*(.18+.5*exp(-cam*.06))*end,wire); }
  // the line of light
  float w=max(abs(dFdx(q)),1e-6), wy=max(abs(dFdy(q)),1e-6), pxd=abs(q)/length(vec2(w,wy)), need=shore/dist; float on=st(P.y,-5.9,-3.2)*make.y;
  float core=1.-smoothstep(need-.7,need+.7,pxd); c=mix(c,WARM*6.5*on,core*on); c+=WARM*on*.10*exp(-pxd/(need*3.2));
  float edge=smoothstep(0.,1.5,(top-sv.x)/fwidth(sv.x)); c=max(c,0.); o=vec4(c*edge,1.)*1.; o.a=edge; }`;
const SKY_F = HEAD + `in vec2 uv; out vec4 o; uniform vec3 R,U,F; uniform vec4 lens; uniform float k;
void main(){ vec2 p=uv*2.-1.; vec3 d=normalize(F+R*(p.x-lens.z)/lens.x+U*(p.y-lens.w)/lens.y); vec3 c=mix(vec3(.007,.018,.032),vec3(.0012,.0035,.009),st(d.z,-.05,.42)); c=mix(vec3(.0008,.0012,.002),c,st(d.z,-.16,-.01)); c=mix(vec3(.0004,.0006,.001),c,st(d.y,-.40,-.12)); o=vec4(c*.75*k,1.); }`;
const RIB_V = HEAD + `in vec4 a; in vec4 b; uniform vec2 res; out vec4 v; void main(){ v=b; gl_Position=vec4(a.x/res.x*2.-1.,1.-a.y/res.y*2.,0.,1.); }`;
// b = (across in pixels, half width in pixels, light, redness)
const RIB_F = HEAD + `in vec4 v; out vec4 o; uniform vec3 tone; void main(){ float c=1.-smoothstep(v.y-.6,v.y+.6,abs(v.x)); float g=exp(-abs(v.x)/(v.y*1.6+1.5))*.16*(1.-smoothstep(.55,1.,abs(v.x)/(v.y*3.2+5.))); float r=1.-.45*pow(min(abs(v.x)/max(v.y,.5),1.),2.); vec3 col=mix(tone,RED,v.w)*abs(v.z); o=vec4(col*(c*r+g),c*min(abs(v.z),1.)*.92); }`;
const DOT_V = HEAD + `uniform vec4 at; uniform vec2 res; uniform float grow; out vec2 q; void main(){ q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; q*=grow; vec2 p=at.xy+q*at.z*vec2(1.,-1.); gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.); }`;
const BALL_F = HEAD + `in vec2 q; out vec4 o; uniform vec4 at; uniform vec3 col; uniform float k,roll,fade;
void main(){ float r=length(q), e=1.2/at.z, cov=1.-smoothstep(1.-e,1.+e,r); float z=sqrt(max(1.-r*r,0.)); vec3 n=vec3(q,z);
  float f=1.-z; vec3 hot=mix(col,vec3(1.,.86,.66),.30); vec3 c=mix(hot,col,st(f,0.,.42))*mix(2.2,.42,st(f,.05,.75))*k;
  float bands=.5+.5*sin(atan(n.z,n.x)*3.+roll*3.+n.y*2.); c*=.90+.16*bands*z;
  float rim=pow(f,2.6); c+=vec3(.55,.72,.80)*rim*.25*max(q.y*.8+.2,0.); c+=vec3(1.)*.9*exp(-dot(q-vec2(-.34,.44),q-vec2(-.34,.44))*60.);
  o=vec4(c*cov+col*k*.045*exp(-max(r-1.,0.)*3.2)*(1.-cov),cov)*fade; }`;
// one glass candle: the ray goes through a thick glass box with a light inside, up to five reflections
const GLASS_F = HEAD + `in vec2 q; out vec4 o; uniform vec4 at; uniform vec3 half_,core; uniform vec4 turn; uniform vec3 tint,fire; uniform float k,dens,glass,lampR; uniform vec2 res; uniform sampler2D back; uniform vec2 pins;
const float IOR=1.47;
mat3 rot;
vec3 bevelN(vec3 p,vec3 h,vec3 n){ float r=min(.034,min(h.x,h.y)*.5); vec3 d=max(abs(p)-(h-r),0.)*sign(p); return dot(d,d)>1e-9?normalize(d+n*1e-3):n; }
float panel(vec3 d,vec3 c,vec3 a,vec3 b){ vec3 n=cross(a,b); float t=dot(c,n)/dot(d,n); if(t<0.) return 0.; vec3 p=d*t-c; float x=abs(dot(p,a)/dot(a,a)), y=abs(dot(p,b)/dot(b,b)); return (1.-smoothstep(.80,1.05,x))*(1.-smoothstep(.85,1.03,y)); }
vec3 env(vec3 d){ // world: x right, y up, z to the viewer. Three long windows and the dark green land
  vec3 c=mix(vec3(.004,.010,.011),vec3(.018,.040,.036),st(d.y,-.7,.5))*(.7+.3*d.z);
  c+=vec3(.66,.82,1.)*7.5*panel(d,vec3(-3.4,3.0,3.2),vec3(.42,0,.42),vec3(0,2.6,-.6));
  c+=vec3(1.,.88,.72)*6.5*panel(d,vec3(4.6,2.6,2.6),vec3(.30,0,-.5),vec3(0,2.5,-.6));
  c+=vec3(.75,.92,1.)*6.*panel(d,vec3(1.2,3.6,-3.4),vec3(2.2,0,.2),vec3(0,.35,.3));
  c+=vec3(1.,.50,.25)*.55*panel(d,vec3(.8,-3.2,1.2),vec3(3.4,0,0),vec3(0,.3,.9));
  return c; }
float boxIn(vec3 o_,vec3 d,vec3 h,out vec3 n){ vec3 i=1./d, a=-i*o_, b=abs(i)*h, t1=a-b, t2=a+b; float n0=max(max(t1.x,t1.y),t1.z), f=min(min(t2.x,t2.y),t2.z); if(n0>f||f<0.) return -1.; n=-sign(d)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz); return n0; }
float boxOut(vec3 o_,vec3 d,vec3 h,out vec3 n){ vec3 t2=-o_/d+abs(1./d)*h; float f=min(min(t2.x,t2.y),t2.z); n=-sign(d)*step(t2.xyz,t2.yzx)*step(t2.xyz,t2.zxy); return f; }
float capsule(vec3 o_,vec3 d,vec3 c,out float face){ // the light inside: an upright rounded rod
  float r=c.x, h=max(c.y-r,0.); float a=dot(d.xz,d.xz), b=dot(o_.xz,d.xz), e=dot(o_.xz,o_.xz)-r*r, D=b*b-a*e; face=0.; float best=1e9;
  if(D>0.){ float t=(-b-sqrt(D))/a; float y=o_.y+d.y*t; if(t>0.&&abs(y)<h){ vec3 p=o_+d*t; face=-dot(normalize(vec3(p.x,0,p.z)),d); return t; } }
  for(int s=-1;s<2;s+=2){ vec3 g=o_-vec3(0,h*float(s),0); float bb=dot(g,d), cc=dot(g,g)-r*r, DD=bb*bb-cc; if(DD>0.){ float t=-bb-sqrt(DD); if(t>0.&&t<best){ best=t; face=-dot(normalize(g+d*t),d); } } }
  return best; }
float fres(float c,float eta){ float g=eta*eta-1.+c*c; if(g<0.) return 1.; g=sqrt(g); float A=(g-c)/(g+c), B=(c*(g+c)-1.)/(c*(g-c)+1.); return .5*A*A*(1.+B*B); }
vec3 glow(float f){ return mix(mix(fire,vec3(1.,.95,.8),.45),fire,st(1.-f,0.,.6))*k+vec3(.34,.38,.36)*(.25+.75*f)*max(1.-k,0.); }
float cover(vec3 ro,vec3 rd,vec3 h,float e){ float r=min(.030,h.y*.5), m=1e9; vec3 n_; float t=boxIn(ro,rd,h+e*2.,n_); if(t<0.) return 0.; for(int i=0;i<30;i++){ vec3 p=ro+rd*t, w=abs(p)-(h-r); float d=length(max(w,0.))+min(max(w.x,max(w.y,w.z)),0.)-r; m=min(m,d); if(d<-e) break; t+=max(d*.9,.004); } return 1.-smoothstep(-e,e,m); }
vec4 shade(vec2 q,float e0){
  float cy=cos(turn.x), sy=sin(turn.x), cx=cos(turn.y), sx=sin(turn.y); rot=mat3(cy,0,-sy, 0,1,0, sy,0,cy)*mat3(1,0,0, 0,cx,-sx, 0,sx,cx); // view to candle
  float u=.185/at.z; vec3 h=half_; float D=5.5; vec3 tv=vec3(q*at.z*u,0.), ev=vec3(turn.z,turn.w,D), dv=normalize(tv-ev); vec3 ro=rot*ev, rd=rot*dv; float e=u*e0;
  // the steel pin above and below
  vec4 pin=vec4(0); { float a=dot(rd.xz,rd.xz), b=dot(ro.xz,rd.xz), c=dot(ro.xz,ro.xz)-.0004, dd=b*b-a*c, m=sqrt(max(dot(ro.xz,ro.xz)-b*b/a,0.)); float t=-b/a; float y=ro.y+rd.y*t; float cov=(1.-smoothstep(.02-e,.02+e,m))*smoothstep(pins.x-e,pins.x+e,y)*(1.-smoothstep(pins.y-e,pins.y+e,y)); vec3 pn=normalize(vec3((ro+rd*(t-sqrt(max(dd,0.))/a)).xz,0.).xzy); vec3 rr=transpose(rot)*reflect(rd,pn); vec3 c0=vec3(.66,.63,.58)*(env(rr)*.8+.03)+fire*k*.02; pin=vec4(c0*cov,cov); }
  float cov=cover(ro,rd,h,e); vec4 res_=pin;
  if(cov>0.){
    vec3 n; float t=boxIn(ro,rd,h,n); vec3 p; if(t<0.){ float tt=dot(-ro,rd); p=ro+rd*tt; p=clamp(p,-h,h); n=-rd; } else p=ro+rd*t;
    n=bevelN(p,h,n); float ci=max(dot(-rd,n),0.); float Fr=fres(ci,IOR); vec3 col=Fr*env(transpose(rot)*reflect(rd,n)); vec3 T=vec3(1.-Fr); vec3 d=refract(rd,n,1./IOR); vec3 x=p; vec3 ab=(1.-tint)*dens; bool hit=false;
    p-=n*.0005; p=clamp(p,-h*.9999,h*.9999);
    for(int i=0;i<6;i++){ vec3 m; float f=boxOut(p,d,h,m), fc, tc=capsule(p,d,core,fc); if(tc<f){ T*=exp(-ab*tc); col+=T*glow(fc); hit=true; break; }
      T*=exp(-ab*f); p+=d*f; vec3 mi=-bevelN(p,h,-m); if(dot(mi,d)>-.02) mi=m; float c=-dot(mi,d), F2=fres(c,1./IOR); if(F2<1.){ vec3 od=refract(d,mi,IOR); vec3 w=transpose(rot)*od; vec3 b=env(w); if(w.z<-.1){ vec2 s=vec2(gl_FragCoord.xy)/res+w.xy*.10; b+=textureLod(back,clamp(s,0.,1.),0.).rgb*(.9+.0*w.z); } col+=T*(1.-F2)*b; }
      T*=F2; if(max(T.r,max(T.g,T.b))<.01) break; d=reflect(d,mi); p+=mi*.0004; p=clamp(p,-h*.9999,h*.9999); }
    vec3 flat_=mix(vec3(.03,.045,.045),vec3(.22,.28,.27),max(dot(n,rot*normalize(vec3(-.5,.8,.6))),0.)*.8+.2*abs(n.y)); col=mix(flat_,col,glass);
    res_=mix(pin,vec4(col,1.),cov); }
  // a little of its light in the air
  float r=length(max(abs(q*at.z*u)-vec2(h.x*.6,h.y*.8),0.)); res_.rgb+=fire*k*.014*exp(-r*9.)*lampR*(1.-res_.a*.5);
  return res_; }
uniform float fine; void main(){ float s=1./at.z; o=fine>0.?.25*(shade(q+vec2(-.125,-.375)*s,.6)+shade(q+vec2(.375,-.125)*s,.6)+shade(q+vec2(.125,.375)*s,.6)+shade(q+vec2(-.375,.125)*s,.6)):shade(q,.9); }`;
const DOWN_F = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 d){ vec3 c=texture(t,uv+d*px).rgb; return first>0.?clamp((c*1.7-1.1),0.,12.):c; }
void main(){ vec3 c=s(vec2(0))*4.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); o=vec4(c/8.,1.); }`;
const UP_F = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float w; void main(){ vec3 c=(texture(t,uv+vec2(-2,0)*px)+texture(t,uv+vec2(2,0)*px)+texture(t,uv+vec2(0,2)*px)+texture(t,uv+vec2(0,-2)*px)).rgb+2.*(texture(t,uv+vec2(-1,1)*px)+texture(t,uv+vec2(1,1)*px)+texture(t,uv+vec2(-1,-1)*px)+texture(t,uv+vec2(1,-1)*px)).rgb; o=vec4(c/12.*w,1.); }`;
const COPY_F = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D t; void main(){ o=texture(t,uv); }`;
const LAST_F = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D a,b; uniform float time,bloom,light; uniform vec2 res;
const mat3 A=mat3(.842479,.0784336,.0792237,.0423282,.8784686,.0791661,.0423757,.0784336,.8791430), B=mat3(1.196879,-.0980209,-.0990297,-.0528969,1.1519031,-.0989612,-.0529716,-.0980435,1.1510737);
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 x=texture(a,uv).rgb*1.7*light+texture(b,uv).rgb*bloom*light; vec2 v=(uv-.5)*vec2(1.7,1.25); float r=clamp(dot(v,v),0.,1.3); x*=1.-.20*pow(r,1.35);
  vec3 y=max(A*x,1e-10); y=clamp((log2(y)+12.47393)/16.5,0.,1.); y=((((15.5*y-40.14)*y+31.96)*y-6.868)*y+.4298)*y*y+.1191*y-.00232; y=pow(clamp(y,0.,1.),vec3(1.2)); float l=dot(y,vec3(.2126,.7152,.0722)); y=clamp(B*(l+1.1*(y-l)),0.,1.);
  vec3 f=1.-exp(-1.25*max(x,0.)); f=mix(f*12.92,1.055*pow(max(f,1e-9),vec3(1./2.4))-.055,step(.0031308,f)); vec3 c=.6*y+.4*pow(clamp(f,0.,1.),vec3(1.09)); c*=1.05; c=mix(c,.82+.18*tanh((c-.82)/.18),step(.82,c));
  float g=hash(gl_FragCoord.xy+floor(time*24.)*17.)+hash(gl_FragCoord.yx+floor(time*24.)*31.+7.)-1.; c+=g*(.3+1.1*sin(3.14159*clamp(l,0.,1.)))*1.5/255.; o=vec4(c,1.); }`;

const ROCK = {};
const rock = url => ROCK[url] || (ROCK[url] = new Promise((ok, no) => { const w = new Worker(new URL('rock.js', import.meta.url)); w.onmessage = e => { w.terminate(); typeof e.data === 'string' ? no(Error(e.data)) : ok(e.data); }; w.onerror = e => { e.preventDefault(); no(Error('worker')); }; w.postMessage(new URL(url, location.href).href); }));
export class World {
  constructor(canvas, opt = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw Error('no webgl');
    gl.getExtension('OES_texture_float_linear');
    this.canvas = canvas; this.opt = opt; this.small = !!opt.small; this.progs = {}; this.w = this.h = 0; this.time = 0;
    const P = this.P = {}; for (const [n, v, f] of [['land', LAND_V, LAND_F], ['sky', FULL, SKY_F], ['rib', RIB_V, RIB_F], ['ball', DOT_V, BALL_F], ['glass', DOT_V, GLASS_F], ['down', FULL, DOWN_F], ['up', FULL, UP_F], ['copy', FULL, COPY_F], ['last', FULL, LAST_F]]) P[n] = this.start(v, f);
    this.none = gl.createVertexArray();
    // the ground
    const nx = this.small ? 90 : 180, ny = this.small ? 110 : 220, V = new Float32Array(nx * ny * 2), I = new Uint32Array((nx - 1) * (ny - 1) * 6); let k = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { V[k++] = i / (nx - 1); V[k++] = j / (ny - 1); } k = 0;
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I.set([a, a + 1, a + nx, a + 1, a + nx + 1, a + nx], k); k += 6; }
    this.landN = I.length; this.landA = gl.createVertexArray(); gl.bindVertexArray(this.landA); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    // ribbons: strings, strands, dashes
    this.ribMax = 30000; this.ribD = new Float32Array(this.ribMax * 8); this.ribA = gl.createVertexArray(); gl.bindVertexArray(this.ribA); this.ribB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ribB); gl.bufferData(gl.ARRAY_BUFFER, this.ribD.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);
    this.rock = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.rock); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255])); this.rockOn = 0;
  }
  start(v, f) { // compile without waiting, look at the result later
    const gl = this.gl, p = gl.createProgram(), S = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; });
    gl.bindAttribLocation(p, 0, v === LAND_V ? 'g' : 'a'); if (v === RIB_V) gl.bindAttribLocation(p, 1, 'b'); gl.linkProgram(p); return { p, S, u: null };
  }
  /** the programs first, while the page loads; the large picture of the rock later, when the place is near */
  async ready() {
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile'), wait = ms => new Promise(r => setTimeout(r, ms));
    for (const o of Object.values(this.P)) { if (ext) while (!gl.getProgramParameter(o.p, ext.COMPLETION_STATUS_KHR)) await wait(16); else await wait(0);
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw Error(o.S.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(o.p)); o.u = {}; const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(o.p, i); o.u[a.name] = { l: gl.getUniformLocation(o.p, a.name), t: a.type }; } }
    await this.warm(); return this;
  }
  async skin(url) { // opened once by a worker, then sent to this picture in small pieces, one per frame
    const gl = this.gl; let L = null; if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') L = await rock(url).catch(() => null); if (!L) return this.skinHere(url);
    const next = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); }), t = gl.createTexture(), P = 1.2e6; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, L.length, gl.RGBA8, L[0].w, L[0].h); let sent = 0;
    for (let l = 0; l < L.length; l++) { const { w, h, d } = L[l], n = Math.max(1, Math.floor(P / (w * 4))); for (let y = 0; y < h; y += n) { const q = Math.min(n, h - y); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, l, 0, y, w, q, gl.RGBA, gl.UNSIGNED_BYTE, d, y * w * 4); sent += w * q * 4; if (sent >= P) { sent = 0; await next(); } } }
    gl.bindTexture(gl.TEXTURE_2D, t); this.edges(); this.rock = t; this.rockOn = 1; return this;
  }
  edges() { const gl = this.gl; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, this.small ? 2 : 8); }
  async skinHere(url) { const gl = this.gl, wait = ms => new Promise(r => setTimeout(r, ms)); { const b = await (await fetch(url)).blob(), m = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b)), h = m.height, n = this.small ? 8 : 24, W = m.width;
      const L = Math.floor(Math.log2(Math.max(W, h))) + 1, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, L, gl.RGBA8, W, h);
      const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, Math.ceil(h / n)) : Object.assign(document.createElement('canvas'), { width: W, height: Math.ceil(h / n) }), c = cv.getContext('2d', { willReadFrequently: false, colorSpace: 'srgb' });
      for (let i = 0, s = cv.height; i * s < h; i++) { const y = i * s, q = Math.min(s, h - y); c.drawImage(m, 0, y, W, q, 0, 0, W, q); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); if (q === s) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, cv); else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, W, q, gl.RGBA, gl.UNSIGNED_BYTE, c.getImageData(0, 0, W, q).data); await wait(0); } // in strips, so no frame waits
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); this.edges(); this.rock = t; this.rockOn = 1; m.close && m.close(); }
    return this;
  }
  async warm() { // draw every kind of thing once, very small and one per frame, so nothing has to be prepared while the page moves
    const gl = this.gl, next = () => new Promise(r => { gl.flush(); const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); }), w = this.canvas.width, h = this.canvas.height; this.size(64, 64); this.look({ eye: [-17.8, 2.35, 8.4], aim: [-.6, 3.08, 2.38], k: 1.2 });
    const L = [[5, 5, 2, 1], [50, 50, 2, 1]]; for (const f of [() => this.begin({ land: false }), () => this.begin({}), () => this.begin({ open: 1, wire: 1 }), () => { this.ribbon(L); this.ribbons(); }, () => this.ball(32, 32, 6, [1, 1, 1]), () => this.behind(), () => this.soft(4), () => this.candle(32, 32, 8, 1.5, {}), () => this.end()]) { f(); await next(); } this.canvas.width = w; this.canvas.height = h; this.w = this.h = 0;
  }
  set(n, o) { const gl = this.gl, P = this.P[n]; gl.useProgram(P.p); let tx = 0; for (const k in o) { const u = P.u[k]; if (!u) continue; const v = o[k]; switch (u.t) { case gl.FLOAT: gl.uniform1f(u.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + tx); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, tx++); } } gl.activeTexture(gl.TEXTURE0); }
  target(w, h) { const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  size(w, h) { w = Math.round(w); h = Math.round(h); if (w === this.w && h === this.h) return; const gl = this.gl; this.w = this.canvas.width = w; this.h = this.canvas.height = h; for (const t of this.T || []) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } this.T = [this.target(w, h)]; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(a >> 1, 2); b = Math.max(b >> 1, 2); this.T.push(this.target(a, b)); } }
  /** c = {eye, aim, k: lens length over picture width, x, y: where the middle goes, in parts of the width (right, down)} */
  look(c) { const f = c.aim.map((q, i) => q - c.eye[i]), l = Math.hypot(...f); for (let i = 0; i < 3; i++) f[i] /= l; const r = [f[1], -f[0], 0], m = Math.hypot(r[0], r[1]); r[0] /= m; r[1] /= m; const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], A = this.w / this.h; this.c = { ...c, r, u, f, lens: [2 * c.k, 2 * c.k * A, 2 * (c.x || 0), -2 * (c.y || 0) * A] }; }
  /** a point of the world in pixels of the picture: [x, y, size of one unit] */
  see(p) { const { eye, r, u, f, k } = this.c, a = p[0] - eye[0], b = p[1] - eye[1], d = p[2] - eye[2], z = a * f[0] + b * f[1] + d * f[2], s = k * this.w / z; return [this.w * (.5 + (this.c.x || 0)) + (a * r[0] + b * r[1] + d * r[2]) * s, this.h * .5 + this.w * (this.c.y || 0) - (a * u[0] + b * u[1] + d * u[2]) * s, s]; }
  begin(o = {}) { // sky and ground
    const gl = this.gl, c = this.c, T = this.T[0], cam = { eye: c.eye, R: c.r, U: c.u, F: c.f, lens: c.lens }; this.o = o; this.time = o.time || 0; gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, T.w, T.h); gl.disable(gl.BLEND); gl.bindVertexArray(this.none); this.set('sky', { ...cam, k: o.sky ?? 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (o.land !== false) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.set('land', { ...cam, day: o.day || 0, top: o.top || 102.3, rise: o.rise ?? 1, rock: this.rock, rockOn: [this.rockOn * (o.rock ?? 1), 0], ball: o.ball || [0, 0, -99], ballC: o.ballC || [0, 0, 0], ballK: o.ballK || [0, 0], make: o.make || [1, 1, 1, 1], shore: .026 * c.k * this.w * (o.shore ?? 1), steps: o.steps || 0, wire: o.wire || 0 }); gl.bindVertexArray(this.landA); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); if (o.open) gl.disable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE); }
    this.ribN = 0; }
  /** L = [[x, y, half width, light, redness], ...] in pixels */
  ribbon(L) { const D = this.ribD; let n = this.ribN; const m = L.length; if (m < 2 || n + m * 2 + 2 > this.ribMax) return; for (let i = 0; i < m; i++) { const p = L[i], a = L[Math.max(i - 1, 0)], b = L[Math.min(i + 1, m - 1)]; let x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; x /= l; y /= l; const g = p[2] * 3.2 + 5; if (!i && n) { D.copyWithin(n * 8, n * 8 - 8, n * 8); n++; } for (let s = -1; s < 2; s += 2) { const o = n * 8; D[o] = p[0] - y * g * s; D[o + 1] = p[1] + x * g * s; D[o + 2] = 0; D[o + 3] = 0; D[o + 4] = g * s; D[o + 5] = p[2]; D[o + 6] = p[3]; D[o + 7] = p[4] || 0; n++; if (!i && s < 0 && this.ribN) { D.copyWithin(n * 8, o, o + 8); n++; } } } this.ribN = n; }
  ribbons(tone = [1, .58, .20]) { if (!this.ribN) return; const gl = this.gl; gl.bindVertexArray(this.ribA); gl.bindBuffer(gl.ARRAY_BUFFER, this.ribB); gl.bufferData(gl.ARRAY_BUFFER, this.ribD.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribD, 0, this.ribN * 8); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.set('rib', { res: [this.w, this.h], tone }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.ribN); this.ribN = 0; }
  ball(x, y, r, col, k = 1, roll = 0, fade = 1) { const gl = this.gl; gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.set('ball', { at: [x, y, r, 0], res: [this.w, this.h], grow: 2.6, col, k, roll, fade }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  /** a soft copy of what is behind the glass */
  behind() { const gl = this.gl; gl.disable(gl.BLEND); gl.bindVertexArray(this.none); for (let i = 0; i < 3; i++) { const T = this.T[i + 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, T.w, T.h); this.set('down', { t: this.T[i].t, px: [1 / this.T[i].w, 1 / this.T[i].h], first: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); } this.back = this.target2 || (this.target2 = null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.T[0].f); gl.viewport(0, 0, this.w, this.h); }
  /** the picture so far out of focus: i = how soft */
  soft(i) { const gl = this.gl, T = this.T, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(this.none); for (let k = 3; k < i; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, T[k + 1].f); gl.viewport(0, 0, T[k + 1].w, T[k + 1].h); this.set('down', { t: T[k].t, px: [1 / T[k].w, 1 / T[k].h], first: 0 }); tri(); } for (let k = i; k > 0; k--) { gl.bindFramebuffer(gl.FRAMEBUFFER, T[k - 1].f); gl.viewport(0, 0, T[k - 1].w, T[k - 1].h); this.set('up', { t: T[k].t, px: [1 / T[k].w, 1 / T[k].h], w: 1 }); tri(); } }
  /** one candle: middle and half width in pixels, half height in half widths */
  candle(x, y, hw, hh, o) { const gl = this.gl, H = Math.max(hh * .185, .0425), up = o.good !== false, core = o.core ?? .30; gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); const ex = hw * (2.3 + (o.air ?? 1) * .8), ey = H / .185 * hw + hw * 2.2 + Math.max(o.pin || 0, o.pinLow || 0) * hw; gl.scissor(Math.floor(x - ex), Math.floor(this.h - y - ey), Math.ceil(ex * 2), Math.ceil(ey * 2)); this.set('glass', { at: [x, y, hw, 0], grow: Math.max(ex, ey) / hw, res: [this.w, this.h], half_: [.185, H, .185], core: [.185 * core, Math.max(H - .035, .012), 0], turn: [o.yaw ?? .7, o.pitch ?? .2, o.sx || 0, o.sy || 0], tint: up ? [.10, .93, .50] : [.96, .12, .08], fire: up ? [.06, 1, .36] : [1, .085, .035], k: o.k ?? 1.1, dens: o.dens ?? 2.6, glass: o.glass ?? 1, lampR: o.air ?? 1, fine: this.small || this.coarse ? 0 : 1, pins: [-H - (o.pinLow || 0) * .185, H + (o.pin || 0) * .185], back: this.T[3].t }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST); }
  end(o = {}) { const gl = this.gl, T = this.T, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3), to = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); }; gl.bindVertexArray(this.none); gl.disable(gl.BLEND);
    for (let i = 0; i < 6; i++) { to(T[i + 1]); this.set('down', { t: T[i].t, px: [1 / T[i].w, 1 / T[i].h], first: i ? 0 : 1 }); tri(); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 6; i > 1; i--) { to(T[i - 1]); this.set('up', { t: T[i].t, px: [.5 / T[i].w, .5 / T[i].h], w: i > 4 ? .62 : .72 }); tri(); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); this.set('last', { a: T[0].t, b: T[1].t, time: this.time, bloom: .043 * (o.bloom ?? 1), light: o.light ?? 1, res: [this.w, this.h] }); tri(); }
  free() { const e = this.gl.getExtension('WEBGL_lose_context'); e && e.loseContext(); }
}
