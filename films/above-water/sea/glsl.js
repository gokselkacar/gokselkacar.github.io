// The sea of the film "Above water", made light enough to run while you touch it.
(() => {
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const VS = HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const WAVE = HEAD + `in vec2 uv; out vec4 o; uniform float uL,uTime,uAmp,uChop; uniform int uN; uniform vec4 uW[96];
void main(){ vec2 p=uv*uL; vec3 s=vec3(0); for(int n=0;n<uN;n++){ vec4 w=uW[n]; vec2 k=w.xy*6.2831853/uL; float K=length(k); float a=dot(k,p)-sqrt(9.81*K+.000074*K*K*K)*uTime+w.w; s+=vec3(-k/K*sin(a)*uChop,cos(a))*w.z*uAmp; } o=vec4(s,1); }`;
const CHOP = HEAD + `in vec2 uv; layout(location=0) out vec4 o; layout(location=1) out vec4 f; uniform sampler2D uD; uniform float uL;
vec3 at(vec2 x){ vec2 p=x; for(int i=0;i<4;i++) p=x-textureLod(uD,p,0.).xy/uL; return vec3(textureLod(uD,p,0.).z,p); }
void main(){ float e=1./float(textureSize(uD,0).x); vec3 c=at(uv),r=at(uv+vec2(e,0)),l=at(uv-vec2(e,0)),u=at(uv+vec2(0,e)),d=at(uv-vec2(0,e)); vec2 s=vec2(r.x-l.x,u.x-d.x)/(2.*e*uL);
 float J=((r.y-l.y)*(u.z-d.z)-(u.y-d.y)*(r.z-l.z))/(4.*e*e); o=vec4(c.x,s,dot(s,s)); f=vec4(J,0,0,1); }`;
const RIP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec4 uWin; uniform float uDt; uniform vec4 uSrc[6];
void main(){ vec2 e=1./vec2(textureSize(uS,0)); vec4 c=texture(uS,uv); float dx=uWin.z*e.x; float L=(texture(uS,uv+vec2(e.x,0)).x+texture(uS,uv-vec2(e.x,0)).x+texture(uS,uv+vec2(0,e.y)).x+texture(uS,uv-vec2(0,e.y)).x-4.*c.x)/(dx*dx);
 float v=c.y+uDt*.75*L; v*=exp(-uDt*.9); vec2 p=uWin.xy+uv*uWin.z; for(int i=0;i<6;i++){ vec4 s=uSrc[i]; if(s.w==0.) continue; vec2 q=p-s.xy; float g=dot(q,q)/(s.z*s.z); v+=uDt*s.w*(1.-g)*exp(-g); }
 float h=c.x+uDt*v; vec2 m=min(uv,1.-uv); float b=smoothstep(0.,.08,min(m.x,m.y)); h*=mix(.9,1.,b); v*=mix(.9,1.,b); o=vec4(h,v,0,1); }`;
const RIPS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec4 uWin; void main(){ vec2 e=1./vec2(textureSize(uS,0)); float dx=uWin.z*e.x; vec2 s=vec2(texture(uS,uv+vec2(e.x,0)).x-texture(uS,uv-vec2(e.x,0)).x,texture(uS,uv+vec2(0,e.y)).x-texture(uS,uv-vec2(0,e.y)).x)/(2.*dx); o=vec4(texture(uS,uv).x,s,dot(s,s)); }`;

// light through the surface: a fine net is pushed along the bent sun rays; where it bunches up, it is bright
const CAU_V = HEAD + `uniform sampler2D uC1,uC2,uC3,uRip; uniform vec4 uWin,uMap; uniform vec3 uSun,uL; uniform int uG; out vec2 a; out vec2 b; out float w;
const mat2 R2=mat2(.8,.6,-.6,.8),R3=mat2(.28,-.96,.96,.28);
void main(){ int cell=gl_VertexID/6,k=gl_VertexID%6; ivec2 g=ivec2(cell%uG,cell/uG)+ivec2(k==1||k==2||k==4?1:0,k==2||k==4||k==5?1:0); vec2 p=uMap.xy-.6+vec2(g)/float(uG)*(uMap.zw+1.2);
 vec2 q=(p-uWin.xy)/uWin.z; vec4 r=(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)?textureLod(uRip,q,0.):vec4(0);
 vec2 s=textureLod(uC1,p/uL.x,0.).yz+textureLod(uC2,R2*p/uL.y,0.).yz*R2+textureLod(uC3,R3*p/uL.z,1.).yz*R3*.7+r.yz; vec3 n=normalize(vec3(-s.x,1,-s.y)); vec3 T=refract(-uSun,n,.75),T0=refract(-uSun,vec3(0,1,0),.75);
 vec2 m=p+(T.xz/max(-T.y,.05)-T0.xz/max(-T0.y,.05))*.75; a=p; b=m; w=max(dot(n,uSun),0.)/n.y; gl_Position=vec4((m-uMap.xy)/uMap.zw*2.-1.,0,1); }`;
const CAU_F = HEAD + `in vec2 a; in vec2 b; in float w; out vec4 o; void main(){ float A=abs(dFdx(a.x)*dFdy(a.y)-dFdx(a.y)*dFdy(a.x)),B=abs(dFdx(b.x)*dFdy(b.y)-dFdx(b.y)*dFdy(b.x)); o=vec4(min(A/max(B,1e-9),14.)*w); }`;

const ATM = `const float RP=6.371e6,RA=6.451e6; const vec3 bR=vec3(5.8,13.5,33.1)*1e-6,bO=vec3(.65,1.88,.085)*1e-6; const float bM=5e-6;
float rs(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
`;
const TRA = HEAD + ATM + `in vec2 uv; out vec4 o; void main(){ float h=uv.x*uv.x*80000.,mu=uv.y*1.35-.35; vec3 p=vec3(0,RP+h,0),d=vec3(sqrt(max(0.,1.-mu*mu)),mu,0); float b=dot(p,d); if(b<0.&&dot(p,p)-b*b<RP*RP*.9999){ o=vec4(0,0,0,1); return; } float t=rs(p,d,RA),s=t/48.; vec3 r=vec3(0); for(int i=0;i<48;i++){ float q=max(length(p+d*(float(i)+.5)*s)-RP,0.); r+=vec3(exp(-q/8000.),exp(-q/1200.),max(0.,1.-abs(q-25000.)/15000.))*s; } o=vec4(exp(-(bR*r.x+bM*1.1*r.y+bO*r.z)),1); }`;
const SKYF = `const float AZ=1.92; vec2 skyUV(vec3 d){ return vec2(clamp(atan(d.x,-d.z)/(2.*AZ)+.5,.001,.999), sqrt(max(asin(clamp(d.y,0.,1.)),0.)/1.5707963)); }
vec3 skyDir(vec2 u){ float a=(u.x-.5)*2.*AZ,e=u.y*u.y*1.5707963; return vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e)); }
`;
const NOISE = `uniform sampler2D uNoise; float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uNoise,(i+f+.5)/256.,0.).x; }
float fbn(vec2 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
`;
const SKY = HEAD + SKYF + ATM + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uTra; uniform vec3 uSun; uniform vec4 uCl;
vec3 tr(vec3 p,vec3 d){ float l=length(p); return textureLod(uTra,vec2(sqrt(clamp((l-RP)/80000.,0.,1.)),(dot(p,d)/l+.35)/1.35),0.).rgb; }
float cl(vec2 p,int n){ vec2 w=vec2(fbn(p*.7+3.,2),fbn(p*.7+11.,2))*1.15; float f=fbn(p+w*.9,n); return smoothstep(1.-uCl.x,1.-uCl.x+.34,f*1.12); }
void main(){ vec3 d=skyDir(uv); vec3 O=vec3(0,RP+30.,0); float t=rs(O,d,RA); vec3 L=vec3(0); float mu=dot(d,uSun),pR=.0596831*(1.+mu*mu),g=.78,pM=.0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5); vec3 acc=vec3(0); float t0=0.;
 for(int i=0;i<16;i++){ float f=pow((float(i)+1.)/16.,2.2)*t,s=f-t0; vec3 p=O+d*(t0+s*.5); t0=f; float h=length(p)-RP; vec3 q=vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.))*s; acc+=q; vec3 tv=exp(-(bR*acc.x+bM*1.1*acc.y+bO*acc.z)); L+=tv*(tr(p,uSun)*(bR*q.x*(pR+.035)+bM*q.y*(pM+.02))); }
 vec3 col=L*22.+vec3(.0011,.0022,.0052)*(1.-.5*d.y)*uCl.w;
 if(d.y>.004){ float hz=smoothstep(.004,.06,d.y); for(int k=1;k>=0;k--){ float H=k==1?8200.:2100.; float tc=(sqrt(RP*RP*d.y*d.y+2.*RP*H+H*H)-RP*d.y); vec2 p=d.xz*tc; vec3 sl=tr(vec3(0,RP+H,0)+vec3(p.x,0,p.y),uSun)*20.; float den,sh; vec2 sd=normalize(uSun.xz+1e-4);
   if(k==1){ vec2 q=vec2(p.x*.00005+uCl.y*.5,p.y*.00016); den=smoothstep(.42,.95,fbn(q*1.3+fbn(q*2.,3)*1.2,5)*1.25)*uCl.z; sh=1.; }
   else { vec2 q=p*.00023+vec2(uCl.y,uCl.y*.35); den=cl(q,6); float a=cl(q+sd*.14,3)*1.7; sh=exp(-1.7*a)+.05; }
   float ph=.55*(.0795775*(1.-.36)/pow(1.36-1.2*mu,1.5))*6.+.34+1.6*pow(max(mu,0.),24.)*(1.-den)*den; vec3 amb=col*.55+vec3(.0008,.0014,.0026)*uCl.w; vec3 c=sl*sh*ph*.16+amb*mix(1.2,.75,den);
   c=mix(col,c,exp(-tc*(k==1?.0000075:.000028))); col=mix(col,c,clamp(den*(k==1?.75:.96),0.,1.)*hz); } }
 o=vec4(col,1); }`;

// ---- what stands in the sea: the line of the trade, its dot, its sign, the two sentences, the hand
const ART = `
uniform sampler2D uCurve,uGlyph,uWords; uniform vec4 uDom;      // price range on x, metres for 1 dollar of price, metres for 1 dollar of profit
uniform vec4 uDot,uSign; uniform vec4 uTxt[10],uTx2[14]; uniform vec4 uHand; uniform vec4 uTone; uniform float uShow,uTime,uStk;  // tone: colour, loss 0..1
struct Art{ vec3 c; float a; vec3 n; float e; };
float cap(vec2 p,vec2 a,vec2 b,float r){ vec2 e=b-a,q=p-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r; }
float rbox(vec2 p,vec2 h,float r){ vec2 d=abs(p)-h+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float curveY(float x){ return textureLod(uCurve,vec2((x-uDom.x)/(uDom.y-uDom.x),.5),0.).x; }
const vec3 GREEN=vec3(.012,.30,.145), RED=vec3(.66,.045,.018);
vec2 handS(vec2 p){ float d=min(min(cap(p,vec2(0,.105),vec2(.01,.75),.105),cap(p,vec2(.205,.475),vec2(.205,.85),.103)),min(cap(p,vec2(.40,.515),vec2(.40,.85),.10),cap(p,vec2(.58,.59),vec2(.575,.9),.092))); float pa=rbox(p-vec2(.285,.93),vec2(.385,.27),.2); d=min(d,smn(pa,cap(p,vec2(-.275,.70),vec2(-.02,.985),.092),.10)); d=smn(d,rbox(p-vec2(.30,1.22),vec2(.285,.17),.07),.05);
 float k=min(min(cap(p,vec2(.103,.50),vec2(.105,.83),0.),cap(p,vec2(.303,.56),vec2(.303,.83),0.)),cap(p,vec2(.492,.62),vec2(.49,.83),0.)); return vec2(d,k); }
void over(inout Art A,vec3 c,float a,vec3 n,float e){ a=clamp(a,0.,1.); A.c=mix(A.c,c,a); A.n=mix(A.n,n,a); A.e=mix(A.e,e,a); A.a=A.a+(1.-A.a)*a; }
float glyph(vec4 g,vec2 p,float px,float h){ // g: x, y, glyph cell, advance. cells are square, 8 in a row
 vec2 q=(p-g.xy)/h; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 0.; vec2 c=vec2(mod(g.z,8.),floor(g.z/8.)); return textureLod(uGlyph,(c+vec2(q.x,1.-q.y))/vec2(8.,4.),log2(max(1.,px/h*256.))).r; }
void tag(inout Art A,vec2 p,float px,float w){
 // sign
 { vec2 c=uSign.xy; float h=uSign.w; vec2 hs=vec2(h*1.90+uTone.w*.0,h*.5); float d=rbox(p-c,hs,h*.20); if(d<h*.7){ over(A,vec3(0),.34*exp(-max(rbox(p-c-vec2(.004,-.016),hs,h*.2),0.)*max(rbox(p-c-vec2(.004,-.016),hs,h*.2),0.)/.0006),vec3(0,0,1),0.); } if(d<w){ float b=clamp(1.+d/.022,0.,1.); vec2 e=vec2(.002,0); vec2 g=vec2(rbox(p-c+e.xy,hs,h*.2)-rbox(p-c-e.xy,hs,h*.2),rbox(p-c+e.yx,hs,h*.2)-rbox(p-c-e.yx,hs,h*.2))/.004; over(A,uTone.rgb,smoothstep(w,-w,d),normalize(vec3(g*b*b*1.5,1.)),.62);
   float t=0.; for(int i=0;i<10;i++){ if(uTxt[i].w<=0.) break; t=max(t,glyph(uTxt[i],p,px,h*1.02)); } over(A,vec3(.93,.92,.88),t,vec3(0,0,1),1.); } }
 { float t=0.,h=uSign.w*.60; if(abs(p.y-uSign.z-h*.5)<h) for(int i=0;i<14;i++){ if(uTx2[i].w<=0.) break; t=max(t,glyph(uTx2[i],p,px,h)); } over(A,vec3(.95,.94,.90),t*uStk,vec3(0,0,1),1.); }
}
Art art(vec2 p,float px,bool tg){ Art A=Art(vec3(0),0.,vec3(0,0,1),0.); if(uShow<=0.) return A; float w=px*.75;
 if(p.x>uDom.x-.03&&p.x<uDom.y+.03){ float x=clamp(p.x,uDom.x,uDom.y),y=curveY(x),e=.012,sl=(curveY(min(x+e,uDom.y))-curveY(max(x-e,uDom.x)))/(min(x+e,uDom.y)-max(x-e,uDom.x)); float ends=smoothstep(uDom.x,uDom.x+.35,p.x)*smoothstep(uDom.y,uDom.y-.9,p.x);
  if(p.y>0.&&p.y<y) over(A,vec3(.30,.74,.55),.30*ends,vec3(0,0,1),.40);
  if(p.y<0.&&p.y>y){ float s=abs(fract((p.x*.94-p.y*.34)/.050)-.5)*.050,hw=.0045; float hk=smoothstep(hw+w,hw-w,s); over(A,mix(vec3(.80,.56,.50),vec3(.80,.10,.05),hk),mix(.34,.60,hk)*ends,vec3(0,0,1),mix(.20,.5,hk)); }
  float q=(p.y-y)/sqrt(1.+sl*sl),d=abs(q); if(p.x<uDom.x||p.x>uDom.y) d=length(vec2(d,p.x-x)); float R=.0165; if(d<R+w){ float z=clamp(q/R,-1.,1.); vec3 n=normalize(vec3(-sl,1.,0.))*z+vec3(0,0,sqrt(1.-z*z*.96)); over(A,mix(RED,GREEN,smoothstep(-.012,.012,y)),smoothstep(R+w,R-w,d),normalize(n),.55); } }
 // the stem from the dot to the price of the stock
 { vec2 a=uDot.xy; float d=abs(p.x-a.x); if(p.y>a.y&&p.y<uSign.z&&uSign.y>a.y) over(A,vec3(.02),.85*smoothstep(.0035+w,.0035-w,d),vec3(0,0,1),.0); }
 if(tg) tag(A,p,px,w);
 // dot
 { float r=length(p-uDot.xy),R=uDot.z; if(r<R+w){ vec2 q=(p-uDot.xy)/R; float z=sqrt(max(0.,1.-dot(q,q)*.97)); over(A,vec3(.86,.86,.82),smoothstep(R+w,R-w,r),vec3(q*.9,z),.55); float R2=R*.60; if(r<R2+w){ vec2 q2=(p-uDot.xy)/R2; over(A,uTone.rgb*1.25,smoothstep(R2+w,R2-w,r),vec3(q2,sqrt(max(0.,1.-dot(q2,q2)*.97))),.6); } }
   float rr=abs(r-R*uDot.w); if(uDot.w>1.) over(A,vec3(.95),.85*smoothstep(.006+w,.006-w,rr)*clamp(2.6-uDot.w,0.,1.),vec3(0,0,1),.9); }
 if(uHand.w>0.){ float S=uHand.z; vec2 q=(p-uHand.xy)/S; q.y=-q.y; if(q.x>-.5&&q.x<.8&&q.y>-.1&&q.y<1.5){ vec2 h=handS(q); float ww=w/S; vec2 qs=q-vec2(.05,.07); over(A,vec3(0),.35*uHand.w*smoothstep(.10,-.12,handS(qs).x),vec3(0,0,1),0.); float bev=clamp(h.x/.055+1.,0.,1.); vec2 g=vec2(handS(q+vec2(.004,0)).x-h.x,handS(q+vec2(0,.004)).x-h.x)/.004; float ink=max(smoothstep(-.050-ww,-.034+ww,h.x),smoothstep(.022,.010,h.y)); over(A,mix(vec3(.90,.88,.83),vec3(.012,.035,.03),ink),uHand.w*smoothstep(ww,-ww,h.x),normalize(vec3(g.x*bev*bev*1.3,-g.y*bev*bev*1.3,1.)),.55*(1.-ink)); } }
 return A; }
`;
const ARTP = HEAD + ART + `in vec2 uv; out vec4 o; uniform vec4 uArtR; void main(){ vec2 p=uArtR.xy+uv*uArtR.zw; Art A=art(p,uArtR.z/2048.,true); o=vec4(A.c*A.a,A.a); }`;

// ---- shared by the picture and the sharp layer on top of it
const WATER = `
uniform sampler2D uSky,uCau; uniform vec3 uSun,uSunE,uAmb; uniform vec4 uMap; uniform float uTurb,uInvE;
const vec3 CW=vec3(.028,.265,.335);
vec3 sky(vec3 d,float l){ return textureLod(uSky,skyUV(d),l).rgb; }
vec3 sigT(){ return vec3(.40,.085,.068)*uTurb; }
vec3 sunW;
void sunInit(){ sunW=-refract(-uSun,vec3(0,1,0),.75); if(uSun.y<.001) sunW=normalize(vec3(uSun.x,1.,uSun.z)); }
float hg(float m,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5); }
float shaft(vec3 p,float l){ float t=(p.y+.75)/max(sunW.y,.05); vec2 m=p.xz-sunW.xz*t; vec2 q=(m-uMap.xy)/uMap.zw; float s=textureLod(uCau,q,l).x; vec2 e=min(q,1.-q); return mix(1.,s,smoothstep(0.,.10,min(e.x,e.y))); }
vec3 inJ(vec3 p,vec3 d,float sh){ float dep=max(-p.y,0.); vec3 s=sigT(); float up=d.y*.5+.5; vec3 A=uAmb*.26*exp(-s*dep*.9)*mix(.30,1.55,up*up); float mu=dot(d,sunW); vec3 sw=mix(uSunE,vec3(dot(uSunE,vec3(.3,.5,.2))),.55); vec3 S=sw*(hg(mu,.72)*.8+.035)*exp(-s*dep/max(sunW.y,.3))*sh; return CW*(A+S*1.6); }
vec3 deepL(vec3 p,vec3 d,float L){ vec3 s=sigT(); vec3 q=p+d*min(min(L,6.)*.35,1.5); return inJ(q,d,1.)*(1.-exp(-s*L)); }
`;
// light on a thing that stands in the sea: some of it is its own, so an amount can always be read
const LIT = `
vec3 litArt(Art A,vec3 wp,vec3 V,bool under){ vec3 L=normalize(vec3(uSun.x*.8,max(uSun.y,.15)+.35,.55)); float nl=max(dot(A.n,L),0.); float dep=max(-wp.y,0.); vec3 c;
 if(under){ float cs=uSun.y>-.01?shaft(wp,mix(2.2,.6,clamp(dep*1.4,0.,1.))):0.; vec3 at=exp(-sigT()*dep*.9); c=A.c*(uSunE*(.06+1.1*pow(cs,1.5))*nl*at/3.1416*vec3(.8,1.,1.)+uAmb*.42*at*vec3(.55,.95,1.)); c+=A.c*A.e*uInvE*(1.+1.6*pow(min(A.c.r,min(A.c.g,A.c.b)),2.))*(1.25+.45*min(cs,2.6)*smoothstep(-.02,.1,uSun.y)); }
 else { vec3 N=A.n; vec3 R=reflect(-V,N); float F=.03+.6*pow(1.-max(dot(N,V),0.),5.); c=A.c*(uSunE*nl*.55+uAmb*2.0*(.6+.4*N.y))/3.1416+A.c*A.e*uInvE*1.05*(1.+1.6*pow(min(A.c.r,min(A.c.g,A.c.b)),2.))+F*sky(normalize(vec3(R.x,abs(R.y)+.05,-abs(R.z))),2.5)*.5; vec3 H=normalize(L+V); c+=.35*uSunE*pow(max(dot(N,H),0.),90.)*.25; } return c; }
`;
window.SEA_GLSL = { HEAD, VS, WAVE, CHOP, RIP, RIPS, CAU_V, CAU_F, TRA, SKYF, NOISE, SKY, ART, ARTP, WATER, LIT };
})();
