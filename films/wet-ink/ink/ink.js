/* Pull the ink yourself. One piece for the page of the film "Wet ink". No libraries.
   InkPull.mount(element) draws it. Events on the element: ink:touch, ink:pull, ink:release, ink:stamp, ink:black. */
(() => {
  'use strict';
  const BASE = new URL('.', document.currentScript.src).href;
  // type of the film in atlas.png: x, y, width, height, left and bottom margin in cap heights, cap height, advance
  const AW = 2048, AH = 2208, S = {"a2850": [4, 4, 1557, 515, 0.0175, 0.1775, 400, 3.8375], "a950": [4, 523, 1281, 515, 0.0175, 0.1775, 400, 3.1512], "a600": [4, 1042, 1281, 515, 0.0175, 0.1775, 400, 3.1512], "code": [4, 1561, 973, 106, 0.2027, 0.2162, 74, 12.8079], "total": [981, 1561, 824, 133, 0.0946, 0.473, 74, 10.8528], "bag": [4, 1698, 346, 151, 0.0521, 0.4271, 96, 3.4383], "pads": [354, 1698, 425, 149, 0.125, 0.4063, 96, 4.1413], "pens": [783, 1698, 422, 149, 0.125, 0.4063, 96, 4.1161], "whole": [1209, 1698, 547, 96, 0.2121, 0.2424, 66, 7.8341], "o324": [4, 1853, 441, 98, 0.1667, 0.2424, 66, 6.2866], "o102": [449, 1853, 440, 98, 0.1667, 0.2424, 66, 6.2866], "first": [893, 1853, 395, 96, 0.1212, 0.2424, 66, 5.6326], "why1": [1292, 1853, 717, 123, 0.0946, 0.473, 74, 9.3962], "why2": [4, 1980, 1114, 121, 0.1892, 0.4459, 74, 14.7071], "stamp": [1122, 1980, 475, 222, 0.4545, 0.5455, 110, 3.4117]};
  /* ---------- pictures in GLSL ---------- */
  const NOISE = `
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float vp(vec2 p,vec2 w){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,w),b=mod(i+1.,w); return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y); }
float fp(vec2 p,vec2 w){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vp(p+float(i)*w*.37,w); p*=2.; w*=2.; a*=.5; } return s; }
`;
  const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';
  const QUAD = HEAD + 'in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }';
  // light, daylight window and the film's own tone curve, shared by everything that is seen
  const LOOK = `
uniform vec3 eye; uniform vec2 win; uniform vec2 res; uniform float seed;
const vec3 KEY=normalize(vec3(-.62,.62,.72));
const vec3 KC=vec3(1.165,1.005,.872), SC=vec3(.405,.408,.415);
vec3 lit(vec3 alb,vec3 n,float sh,float ao){ return alb*(KC*max(dot(n,KEY),0.)*sh+SC*(.98+.23*n.y)*ao); }
float bar(float x,float c,float w,float s){ return smoothstep(c-w-s,c-w+s,x)*(1.-smoothstep(c+w-s,c+w+s,x)); }
// what shiny ink sees: three tall windows behind the sheet, and one window that travels over the sheet with the light
vec3 room(vec3 r,float soft){ vec2 q=r.xy/max(r.z,.08); float s=.03+soft; vec3 c=vec3(.07,.073,.08);
  float w3=bar(q.x,-1.15,.24,s)+bar(q.x,-.6,.24,s)+bar(q.x,-.05,.24,s)+bar(q.x,.5,.24,s); c+=vec3(5.2,4.7,4.)*w3*bar(q.y,1.5,.62,s*1.5);
  vec2 k=q-win; float kx=fract(k.x*2.6+.5)-.5; float pane=bar(kx,0.,.060,s*.9); pane*=bar(k.y,0.,.060,s*.7)+.55*(bar(k.y,-.21,.02,s*.45)+bar(k.y,.22,.03,s*.45)); c+=vec3(13.,12.2,11.4)*pane;
  c+=vec3(.5,.56,.7)*bar(q.y,-1.3,.7,.3); return c; }
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec4 film(vec3 c){ vec2 q=gl_FragCoord.xy/res-.5; c*=1.-.17*smoothstep(.10,.55,dot(q,q)*1.5);
  vec3 s=max(c-.62,0.); c=min(c,.62)+.38*(1.-exp(-s/.38)); c=pow(max(c,0.),vec3(1./2.2)); c=clamp((c-.5)*1.08+.5,0.,1.);
  c+=(h1(gl_FragCoord.xy*.0137+seed)+h1(gl_FragCoord.xy*.0091+1.7)-1.)*.010; return vec4(c,1.); }
`;
  // the roll of ink: radius along the tool comes from the simulation
  const SKIN = `
uniform vec3 B[48]; uniform float turn,squash;
vec3 beadAt(float x){ float f=clamp((x+12.)/24.,0.,1.)*47.; int i=int(min(floor(f),46.)); float t=f-float(i); t=t*t*(3.-2.*t); return mix(B[i],B[i+1],t); }
vec3 skinR(float x,float a,vec3 b){ float rr=b.x, m=a+turn; float l=.50*sin(x*.83+1.2*sin(m+x*.31)+1.)+.30*sin(x*1.93+1.7*sin(m+x*.47+1.)+2.)+.20*sin(x*3.7-1.3*sin(m*2.+x*.3)+4.);
  float f1=sin(.5*m+.55*sin(x*.52)+.22*sin(x*1.9+1.)), f2=sin(.5*m+1.9+.5*sin(x*.71+2.)+.2*sin(x*2.3)); float fold=exp(-f1*f1/.012)*(.5+.5*sin(x*.9+2.))+.8*exp(-f2*f2/.02)*(.5+.5*sin(x*.63));
  float s=rr*(1.+.30*l+.05*sin(m*2.+x*.6+sin(x*1.3))-.11*fold); float c=cos(a); float y=c*s*(1.18+(c>0.?b.y:0.)), z=sin(a)*s*(1.-.35*b.y); z=z<0.?max(z,-rr*.6):z; return vec3(x,y,z); }
vec3 skin(float x,float a){ return skinR(x,a,beadAt(x)); }
`;
  const CAMV = `uniform vec3 eye,cu,cf; uniform vec3 pr; vec4 proj(vec3 w){ vec3 d=w-eye; float q=dot(d,cf); return vec4(d.x*pr.x, dot(d,cu)*pr.y+pr.z*q, (q-4.)/60.*q*2.-q, q); }\n`;
  const TOOLU = 'uniform vec4 tool; uniform float lean; /* tool = x, y, skew, lift */\n';

  // one tile of paper, once: slope x, slope y, tint, tooth
  const F_PAPER = HEAD + 'in vec2 v; out vec4 o;' + NOISE + `
const float S=6.;
float fib(vec2 p){ return fp(p*vec2(9.,13.),vec2(9.,13.)*S)*.5+vp(p*vec2(70.,31.),vec2(70.,31.)*S)*.28+vp(p*vec2(33.,95.),vec2(33.,95.)*S)*.28; }
void main(){ vec2 p=v*S; float e=.011,h=fib(p); vec2 g=vec2(fib(p+vec2(e,0.))-h,fib(p+vec2(0.,e))-h)*.012/e;
  float tint=.955+.07*fp(p*5.,vec2(5.*S))+.03*vp(p*vec2(60.,22.),vec2(60.,22.)*S); tint*=1.-.05*smoothstep(.79,.83,vp(p*vec2(21.,47.)+9.,vec2(21.,47.)*S));
  float tooth=vp(p*150.,vec2(150.*S))*.6+fp(p*19.,vec2(19.*S))*.55; o=vec4(g*1.3+.5,(tint-.8)*3.,tooth); }`;
  const F_WOOD = HEAD + 'in vec2 v; out vec4 o; uniform sampler2D atlas; uniform vec4 lab,src;' + NOISE + `
void main(){ vec2 p=vec2(v.x*24.-12.,v.y*4.); float y=p.y; float gr=fbm(vec2(p.x*.55,y*7.)+fbm(vec2(p.x*.3,y*2.))*2.2); float ln=vn(vec2(p.x*1.1,y*64.))*.6+vn(vec2(p.x*3.,y*130.))*.4; float pore=smoothstep(.74,.86,vn(vec2(p.x*4.5,y*110.)));
  float ring=sin(y*30.+fbm(vec2(p.x*.16,y*1.1))*26.); vec3 c=mix(vec3(.50,.285,.125),vec3(.80,.535,.27),gr)*(.72+.40*ln)*(1.-.30*pore)*(1.-.26*smoothstep(.55,1.,ring));
  float st=smoothstep(.70,.76,fbm(vec2(p.x*.8+3.,y*1.9))+.20*(1.-smoothstep(.05,.42,y))*fbm(vec2(p.x*1.7,2.))); st*=1.-smoothstep(5.2,4.2,abs(p.x-.3))*smoothstep(.16,.3,y)*(1.-smoothstep(1.4,1.5,y)); c=mix(c,vec3(.58,.05,.016),st*.82);
  vec2 q=(p-lab.xy)/lab.zw; float t=0.; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) t=texture(atlas,vec2(src.x+q.x*src.z,src.y+(1.-q.y)*src.w)).r; t=smoothstep(.36,.62,t+(vn(p*vec2(40.,90.))-.5)*.22);
  c=mix(c,c*vec3(.13,.10,.085),t*.97); o=vec4(pow(c,vec3(1./2.2)),t); }`;
  // type is set into the plates of one sheet on the graphics chip
  const V_SET = HEAD + 'in vec2 a; uniform vec4 dst,src,box; uniform vec2 rot; out vec2 v; void main(){ vec2 t=a*.5+.5; v=vec2(src.x+t.x*src.z,src.y+(1.-t.y)*src.w); vec2 p=dst.xy+mat2(rot.x,rot.y,-rot.y,rot.x)*vec2(dst.z*t.x,dst.w*t.y); gl_Position=vec4((p-box.xy)/box.zw*2.-1.,0.,1.); }';
  const F_SET = HEAD + 'in vec2 v; out vec4 o; uniform sampler2D atlas; uniform vec2 inv; void main(){ float t=inv.x>1.?1.:texture(atlas,v).r; o=vec4(inv.y>.5?1.-t:t); }';

  // ink that leaves the blade. Two passes over the strip the blade just crossed: cover, then height and time.
  const V_DEP = HEAD + 'in vec3 a; uniform vec4 box; out vec2 p; out float sp; void main(){ p=a.xy; sp=a.z; gl_Position=vec4((a.xy-box.xy)/box.zw*2.-1.,0.,1.); }';
  const F_DEP = HEAD + 'in vec2 p; in float sp; out vec4 o; uniform sampler2D plate; uniform vec4 box,sel; uniform float now,pass,blk; uniform vec3 B[48];' + NOISE + `
float mk(vec2 q){ return dot(texture(plate,(q-box.xy)/box.zw),sel); }
float wide(vec2 q){ vec2 u=(q-box.xy)/box.zw, e=vec2(.035)/box.zw; return (dot(textureLod(plate,u+e,3.),sel)+dot(textureLod(plate,u-e,3.),sel)+dot(textureLod(plate,u+vec2(e.x,-e.y),3.),sel)+dot(textureLod(plate,u+vec2(-e.x,e.y),3.),sel))*.25; }
void main(){ float f=clamp((p.x+12.)/24.,0.,1.)*47.; int i=int(min(floor(f),46.)); float load=mix(B[i].x,B[i+1].x,f-float(i));
  float dry=(.86*clamp((sp-13.)/22.,0.,1.)+.40*smoothstep(.24,.12,load))*mix(.34,1.,smoothstep(-3.85,-3.6,p.x)); float slow=1.-smoothstep(1.,8.,sp);
  float n=vn(p*34.)*.5+vn(p*90.)*.5, tooth=vn(p*150.+3.)*.6+fbm(p*19.)*.55;
  float s1=vn(vec2(p.x*22.,p.y*.35)), s2=vn(vec2(p.x*64.,p.y*.6)), s3=vn(vec2(p.x*120.,p.y*.8)); float streak=s1*.5+s2*.5;
  float m=smoothstep(.36,.64,mk(p)+(n-.5)*.34);
  float len=.42*clamp((sp-21.)/18.,0.,1.)*smoothstep(.45,.95,s2*.6+s3*.4+.25*s1); float tail=smoothstep(.4,.7,mk(p+vec2(0.,len)))*(1.-m)*(1.-blk)*step(.02,len); m=max(m,tail*.8);
  float gap=smoothstep(.84,.97,tooth)*mix(.85,.14,blk); float br=smoothstep(1.02-.62*dry,1.16-.62*dry,tooth*.42+(s2*.55+s3*.45)*.62); gap=max(gap,br*.93*step(.01,dry)*(1.-.55*blk));
  float thick=1.+.20*slow-.16*clamp((sp-9.)/20.,0.,1.); float c=m*(1.-gap)*thick;
  if(pass<.5){ float mott=fbm(p*3.3); o=vec4(c*mix(.86+.2*streak+.16*(mott-.5),1.,blk)); }
  else { float w=wide(p), rim=1.-.55*smoothstep(.55,1.,w); float drag=vn(vec2(p.x*26.,p.y*.55))*.6+vn(vec2(p.x*71.,p.y*.9))*.4; float ch=vn(vec2(p.x*.6,p.y*7.))*.5+vn(vec2(p.x*1.3,p.y*19.))*.5;
    float h=m*thick*(rim*mix(.021,.014,blk)+ch*.003*slow*(1.-.7*blk)); o=vec4(h,m*(1.-.25*gap)*thick*drag*mix(.0085,.0042,blk),0.,c>.05?now:0.); } }`;
  // small domes of ink left where a thread let go
  const V_DOT = HEAD + 'in vec2 a; uniform vec4 box,dst; out vec2 q; void main(){ q=a; gl_Position=vec4((dst.xy+a*dst.zw-box.xy)/box.zw*2.-1.,0.,1.); }';
  const F_DOT = HEAD + 'in vec2 q; out vec4 o; uniform float now,pass,hgt; void main(){ float d=length(vec2(q.x,q.y<0.?q.y:q.y*1.)); if(d>1.) discard; float t=sqrt(1.-d*d); o=pass<.5?vec4(smoothstep(0.,.35,t)*1.15):vec4(t*hgt,0.,0.,now); }';

  // the sheet
  const SHEET = `
uniform sampler2D tP,tM,tD,tH; uniform vec4 box; uniform vec2 texel; uniform float now,rise,stampOn,kind,bare;
uniform vec4 occ[4]; uniform float slideX; ${NOISE}`;
  const F_SHEET = HEAD + 'in vec2 v; in vec3 wpos; in vec3 gn; in vec2 sp2; out vec4 o; uniform vec3 cu,cf,pr; uniform float ray;' + LOOK + TOOLU + SHEET + `
uniform vec3 B[48];
float bR(float x){ float f=clamp((x+12.)/24.,0.,1.)*47.; int i=int(min(floor(f),46.)); return mix(B[i].x,B[i+1].x,f-float(i)); }
vec2 shade2(vec2 p){ float y=p.y-tool.z*p.x; const vec2 L=vec2(.6525,.7578); float s=0.,r0=bR(p.x), lob=1.+.26*(.50*sin(p.x*.83+1.)+.30*sin(p.x*1.93+2.)+.2*sin(p.x*3.7+4.));
  for(int i=0;i<4;i++){ vec4 c=occ[i]; float r=i==0?r0*1.08*lob:c.z; vec2 w=vec2(c.x-(i==0?r0*.8:0.)-y,c.y+(i==0?r0*.62:0.)); float al=dot(w,L), pe=abs(w.x*L.y-w.y*L.x), pen=.025+.17*max(al,0.); s=max(s,(1.-smoothstep(r-pen,r+pen,pe))*smoothstep(-.1,.1,al)*c.w); }
  float fr=max(occ[0].x-r0*1.9-y,0.), on=exp(-tool.w*1.1); float bh=exp(-max(y-tool.y-1.,0.)*1.5); float ao=1.-(.62*exp(-fr*3.2)+.16*exp(-fr*.9))*on*occ[0].w*bh; return vec2(1.-.93*s,ao); }
void main(){ vec3 W=wpos; vec2 p=sp2; vec3 g=gn;
  if(ray>.5){ vec2 x=v*2.-1.; vec3 d=cf+vec3(x.x/pr.x,0.,0.)+cu*((x.y-pr.z)/pr.y); W=eye-d*(eye.z/d.z); p=W.xy; g=vec3(0.,0.,1.); }
  vec2 uv=(p-box.xy)/box.zw; bool in1=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.; vec4 P=texture(tP,p/6.), M=in1?texture(tM,uv):vec4(0.), D=(in1&&bare<.5)?texture(tD,uv):vec4(0.), H=(in1&&bare<.5)?texture(tH,uv):vec4(0.);
  float age=max(now-H.a,0.), wet=exp(-age/mix(3.4,4.5,clamp(D.a,0.,1.)))*step(.001,H.a); D.rgb*=1.05+.25*wet; vec3 pap=vec3(.90,.868,.80)*(P.b/3.+.8); vec3 col=pap; float n=P.a-.58;
  col*=mix(vec3(1.),vec3(.016,.015,.018),smoothstep(.35,.65,M.r+n*.35)*.97);
  const vec3 T=vec3(.905,.155,.045); col*=pow(T,vec3(D.r))*pow(T*vec3(.86,.72,.9),vec3(D.g))*pow(T*vec3(.8,.62,.9),vec3(D.b));
  float blk=smoothstep(.12,.62,D.a); col=mix(col,vec3(.0075,.007,.009),blk*.985);
  if(kind<.5){ if(rise>0.&&M.b>.01){ float gq=fbm(p*2.6)*.55+vn(p*9.)*.3+vn(p*34.)*.15, rq=smoothstep(gq-.10,gq+.10,rise*1.25-.12); col=mix(col,pap,.97*rq*smoothstep(.62-.27*rq,.68-.05*rq,M.b+n*.3)); } }
  else { if(stampOn>.5&&M.g>.01){ float worn=smoothstep(.30,.62,fbm(p*7.)+.34*vn(p*55.)); col=mix(col,vec3(.03,.035,.05),.93*worn*smoothstep(.35,.65,M.g+n*.5)); }
    if(rise>0.&&M.b>.01){ float gq=fbm(p*2.6)*.55+vn(p*9.)*.3+vn(p*34.)*.15, rq=smoothstep(gq-.10,gq+.10,rise*1.25-.12); col=mix(col,vec3(.018,.017,.02),.97*rq*smoothstep(.62-.27*rq,.68-.05*rq,M.b+n*.3)); } }
  float any=clamp(D.r+D.g+D.b+D.a,0.,1.); wet*=any;
  vec2 gs=vec2(0.), gr=(P.rg-.5)/1.3*mix(1.,mix(mix(.34,.16,blk),.03,wet),any);
  if(any>.003){ vec2 st=texel*(1.+1.2*wet), hx=texture(tH,uv+vec2(st.x,0.)).rg-texture(tH,uv-vec2(st.x,0.)).rg, hy=texture(tH,uv+vec2(0.,st.y)).rg-texture(tH,uv-vec2(0.,st.y)).rg; vec2 kk=vec2(mix(1.-.5*blk,mix(1.9,.5,blk),wet),mix(1.-.35*blk,mix(.10,.55,blk),wet)); gs=vec2(hx.r,hy.r)*mix(1.,1.7-1.45*blk,wet)/(2.*st*box.zw); gr+=vec2(dot(hx,kk),dot(hy,kk))/(2.*st*box.zw); if(wet>.01){ float e=.04; vec2 a=p*vec2(1.25,.72)+vec2(0.,now*.03); float w0=vn(a)+.22*vn(a*2.3); vec2 wv=wet*.052*vec2(vn(a+vec2(e,0.))+.22*vn((a+vec2(e,0.))*2.3)-w0,vn(a+vec2(0.,e))+.22*vn((a+vec2(0.,e))*2.3)-w0)/e; gr+=wv; gs+=wv; } }
  vec3 N=normalize(vec3(g.xy/max(g.z,.15)-gr,1.)); vec2 sh=shade2(p); if(slideX<90.) { float d=p.x-slideX; sh*=1.-.5*exp(-max(d,0.)*.55); }
  if(bare<-.5) sh=vec2(1.);
  vec3 c=lit(col,normalize(vec3(N.xy*(1.-.45*wet),N.z)),sh.x,sh.y);
  c+=(1.-blk)*clamp(D.r+D.g+D.b,0.,1.)*vec3(.006,.011,.014)*(1.-wet);
  vec3 V=normalize(eye-W), Ns=normalize(vec3(g.xy/max(g.z,.15)-mix(gr,gs,smoothstep(.0,.25,wet)),1.)), R=reflect(-V,Ns); float F=.04+.96*pow(1.-max(dot(Ns,V),0.),5.);
  float gloss=mix(.10*any*(1.-.6*blk),mix(1.,.34,blk),wet); if(gloss>.01) c+=room(R,mix(.16,mix(.008,.30,blk),smoothstep(0.,.6,wet)))*F*gloss*(.25+.75*sh.x)*sh.y;
  o=film(c*1.02); }`;
  const V_SHEET = HEAD + CAMV + 'in vec2 a; uniform float ray; uniform vec3 mv; out vec2 v; out vec3 wpos,gn; out vec2 sp2; void main(){ v=a*.5+.5; wpos=vec3(0.); gn=vec3(0.,0.,1.); sp2=vec2(0.); if(ray>.5){ gl_Position=vec4(a,0.,1.); return; } ' +
    `vec2 b=a*vec2(17.,24.); float u=clamp(a.x*.5+.5,0.,1.); float c=mv.y; float z=.035+c*pow(1.-u,2.2)+c*.1*sin(u*9.+mv.x*.5)*sin(3.1416*u); float e=.01,u2=u+e; float z2=.035+c*pow(max(1.-u2,0.),2.2)+c*.1*sin(u2*9.+mv.x*.5)*sin(3.1416*u2); gn=normalize(vec3(-(z2-z)/(e*34.),0.,1.)); sp2=b; wpos=vec3(b.x+mv.x,b.y,z); gl_Position=proj(wpos); }`;

  // wood and rubber
  const V_TOOL = HEAD + CAMV + TOOLU + 'in vec4 a; in vec2 n; out vec3 w,nn; out vec3 k; void main(){ float c=cos(lean),s=sin(lean); float x=a.x; float y=a.y*c+a.z*s, z=a.z*c-a.y*s; w=vec3(x+tool.x,tool.y+y+tool.z*x,max(z,0.)+tool.w); nn=normalize(vec3(-tool.z*.5,n.x*c+n.y*s,n.y*c-n.x*s)); k=vec3(x,a.w,a.z); gl_Position=proj(w); }';
  const F_TOOL = HEAD + 'in vec3 w,nn,k; out vec4 o; uniform sampler2D tW; uniform float part,ink;' + LOOK + TOOLU + `
void main(){ vec3 N=normalize(nn), V=normalize(eye-w), c; float front=clamp(-N.y,0.,1.);
  if(part<.5){ c=vec3(.0075,.0085,.010)*(lit(vec3(1.),N,.35,.8)); vec3 R=reflect(-V,N); c+=room(R,.3)*.04*.35; c*=.5+.5*smoothstep(.0,1.,k.z); c+=vec3(.060,.008,.003)*(1.-ink)*(1.-smoothstep(.2,1.05,k.z))+vec3(.004,.005,.008); }
  else { vec4 t=texture(tW,vec2((k.x+12.)/24.,k.y/4.)); vec3 alb=pow(t.rgb,vec3(2.2)); // daylight comes back from the white sheet onto the face of the wood
    float low=smoothstep(.95,2.1,k.z); c=lit(alb,N,1.,1.)*mix(1.,.62,front); c+=alb*vec3(1.06,.98,.84)*front*mix(.34,.62,low); c*=mix(.72,1.,smoothstep(.9,1.25,k.z)); vec3 R=reflect(-V,N); float F=.04+.96*pow(1.-max(dot(N,V),0.),5.); c+=room(R,.25)*F*.28*(1.-.5*t.a); }
  o=film(c); }`;
  // the roll
  const V_BEAD = HEAD + CAMV + TOOLU + SKIN + 'in vec2 a; out vec2 xa; out vec3 w; void main(){ xa=a; vec3 b=beadAt(a.x), s=skinR(a.x,a.y,b); w=vec3(a.x+tool.x,tool.y-(.14+b.x*.8)-s.y+tool.z*a.x,s.z+b.x*.62+tool.w*.96); gl_Position=proj(w); }';
  const F_BEAD = HEAD + 'in vec2 xa; in vec3 w; out vec4 o; uniform float ink;' + LOOK + TOOLU + SKIN + NOISE + `
void main(){ float e=.006; vec3 s0=skin(xa.x,xa.y), su=skin(xa.x+e,xa.y)-s0, sv=skin(xa.x,xa.y+e*3.)-s0; su.y=-su.y; sv.y=-sv.y; vec3 N=normalize(cross(su,sv)); vec3 V=normalize(eye-w); if(dot(N,vec3(0.,-cos(xa.y),sin(xa.y)))<0.) N=-N; float nv=dot(N,V); if(nv<.05) N=normalize(N+V*(.05-nv));
  float R0=beadAt(xa.x).x; float h=clamp((w.z-tool.w)/(R0*1.6),0.,1.), front=clamp(-N.y,0.,1.);
  vec3 alb=mix(vec3(.80,.085,.014),vec3(.011,.011,.014),ink);
  float back=smoothstep(.1,.95,N.y); // the side that looks at the rubber is dark
  vec3 c=lit(alb,normalize(N+vec3(0.,-.15,.25)),.55+.45*h,1.)*(1.-.72*back)*(.50+.50*smoothstep(0.,.55,h));
  c+=alb*vec3(1.,.93,.82)*front*.30*(1.-.5*h); // light from the paper
  c+=mix(vec3(.95,.17,.02),vec3(.004),ink)*pow(1.-max(dot(N,V),0.),2.2)*.16*(1.-back)+mix(vec3(.55,.10,.008),vec3(0.),ink)*(1.-smoothstep(0.,.30,h))*.30; // thin ink lets light through
  vec3 R=reflect(-V,N); vec2 q=R.xy/max(R.z,.12); float F=(.045+.955*pow(1.-max(dot(N,V),.22),5.))*smoothstep(-.05,.22,R.z);
  float fx=fract(q.x*.62+.1+win.x*.5+w.x*.05); float top=bar(q.y,.80,.34,.035)*bar(fx,.5,.36,.02)*(1.-.75*bar(fx,.5,.012,.008))*(1.-.7*bar(q.y,.80,.014,.01)); float low=bar(q.y,-1.1,.42,.05)*(bar(fract(q.x*.8+w.x*.09),.5,.28,.04))*.42; c+=vec3(1.,.97,.92)*(top*13.*(1.-.45*ink)+low*3.)*F*(1.-.6*back)*smoothstep(.04,.20,h); c+=room(R,.05)*F*.8*(1.-back)*smoothstep(.04,.20,h);
  o=film(c); }`;
  // threads between sheet and blade
  const V_THR = HEAD + CAMV + 'in vec4 a; in vec3 b; out float s; out vec3 w; out vec2 k; void main(){ w=a.xyz; s=a.w; k=b.xy; gl_Position=proj(w); }';
  const F_THR = HEAD + 'in float s; in vec3 w; in vec2 k; out vec4 o;' + LOOK + `void main(){ vec3 N=normalize(vec3(s*.9*k.x,s*.9*k.y,sqrt(max(1.-s*s*.8,.05)))); vec3 V=normalize(eye-w); vec3 c=lit(vec3(.82,.10,.018),N,.9,1.)+vec3(.9,.16,.02)*.12; c+=vec3(1.,.97,.9)*smoothstep(.20,.0,abs(s+.35))*.38; o=film(c); }`;
  // stamp: block and handle
  const V_ST = HEAD + CAMV + 'in vec3 a,n; uniform vec4 at; uniform vec2 tw; out vec3 w,nn,k; void main(){ mat2 m=mat2(tw.x,tw.y,-tw.y,tw.x); w=vec3(at.xy+m*a.xy*at.w,a.z*at.w+at.z); nn=vec3(m*n.xy,n.z); k=a; gl_Position=proj(w); }';
  const F_ST = HEAD + 'in vec3 w,nn,k; out vec4 o; uniform sampler2D tW;' + LOOK + `void main(){ vec3 N=normalize(nn),V=normalize(eye-w); vec4 t=texture(tW,vec2(k.x*.05+.31+k.z*.01,(k.y*.9+k.z*.3)*.14+.70)); vec3 alb=pow(t.rgb,vec3(2.2)); float hn=smoothstep(1.,1.15,k.z); float ao=mix(smoothstep(.45,1.15,length(k.xy)),1.,hn); vec3 c=k.z<.2?vec3(.01):lit(alb,N,mix(.45,1.,ao),mix(.6,1.,ao)); vec3 R=reflect(-V,N); float F=.04+.96*pow(1.-max(dot(N,V),0.),5.); c+=room(R,.25)*F*.35; o=film(c); }`;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const rand = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const NB = 48, FOV = 1 / Math.tan(13 * Math.PI / 180), TILT = .228, RUN = { held: 1, set: 1, auto: 1, run: 1 };
  // two sheets: the film's own layout, and a taller one for narrow screens. Units are those of the film.
  const LAY = {
    wide: { cap: 3.6, sx: 1.06, nx: -3.45, rows: [1.15, -1.55, -4.25], lx: -8, line: [.86, 1.86], sub: [.51, 1.06, .35], flood: [4.1, .80, 1.75, -2.15], rect: [-13.4, -9.3, 14, 10.2], bot: -5.75, end: [[1.75, 7.3, 2.75, -4.5], [.3, 8.95, 5.9, -3.1]], total: [.62, -3.5], stamp: [5.1, -.95, 1], why: [-7.95, -1.05, -1.99, .62], park: 6.7, half: 8.95, cx: .3 },
    tall: { cap: 5.3, sx: .735, nx: -3.6, rows: [4.15, .1, -3.95], lx: -8.1, line: [.98, 3.3], sub: [.53, 2.1, 1.15], flood: [5.7, .59, 2.2, -.6], rect: [-10.4, -17, 11, 16], bot: -5.7, end: [[2.2, 6.75, 6.2, -4.1], [.3, 8.75, 10.8, -4.0]], total: [.62, -2.9], stamp: [4.3, 1.55, 1.15], why: [-8.1, -1.35, -2.6, .8], park: 11.1, half: 8.75, cx: .3 } };
  const WORDS = {
    324: [['Drag the tool down.', 'Order 324 has 3 lines. This is line 1.'],
      ['Right: the whole order.', 'But 2 lines are left. Pull again.'],
      ['The whole order again.', '1 line is left. Pull again.'],
      ['Now pull the total.', '3 lines, so the whole order is there 3 times.'],
      ['One order, added 3 times.', 'So why did the first test pass?']],
    102: [['The first test has 1 line.', 'Pull once.'], ['1 line, 1 pull.', 'The mistake was there. This test could not show it.']] };
  const SAY = { 324: ['Order 324. Printed: $9.50, the whole order. That is right. 2 lines are left.', 'Order 324. The whole $9.50 is printed again for line 2. 1 line is left.', 'Order 324. The whole $9.50 is printed again for line 3. The total comes next.', 'Order 324. The total says $28.50. Right total: $9.50.'], 102: ['Order 102, the first test. Printed: $6.00. Stamp: Right.'] };

  function mount(root, opt = {}) {
    const base = opt.assets || BASE, calm = matchMedia('(prefers-reduced-motion: reduce)'), el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };
    root.classList.add('inkpull'); root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Pull the ink yourself');
    const cv = el('canvas', 'ink-sheet', root), grip = el('div', 'ink-grip', root), bar = el('div', 'ink-bar', root), txt = el('div', 'ink-text', bar), h = el('p', 'ink-h', txt), s = el('p', 'ink-s', txt), btns = el('div', 'ink-btns', bar), b2 = el('button', 'ink-b ink-b2', btns), b1 = el('button', 'ink-b', btns), live = el('p', 'ink-live', root);
    cv.setAttribute('aria-hidden', 'true'); grip.setAttribute('aria-hidden', 'true'); live.setAttribute('aria-live', 'polite'); b1.type = b2.type = 'button';
    const fire = (n, d = {}) => root.dispatchEvent(new CustomEvent('ink:' + n, { bubbles: true, detail: d }));
    const gl = opt.still ? null : cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return still();

    function still() { root.classList.add('ink-nogl'); const i = el('img', 'ink-still'); i.src = base + 'still.jpg'; i.alt = 'Black ink with an open $28.50. Orange prints of the whole order show inside the numbers. Below: Right total: $9.50.'; root.insertBefore(i, bar); cv.remove(); grip.remove(); btns.remove();
      h.textContent = WORDS[324][4][0]; s.textContent = 'Order 324 has 3 lines. The whole order was added once for each line.'; root.dataset.ready = 'still'; return { root, still: true }; }

    /* graphics helpers */
    const prog = (v, f) => { const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, c]) => { const o = gl.createShader(t); gl.shaderSource(o, c); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return { p, sh, u: {} }; };
    const finish = (k, o) => { const p = o.p; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('ink ' + k + ': ' + o.sh.map(x => gl.getShaderInfoLog(x)).join(' ') + gl.getProgramInfoLog(p));
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); o.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; } };
    const SET = { [gl.FLOAT]: (l, v) => gl.uniform1f(l, v), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v) };
    let cur = null;
    const use = (o, set) => { gl.useProgram(o.p); cur = o; let unit = 0; for (const k in set) { const q = o.u[k]; if (!q) continue; if (q[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, set[k]); gl.uniform1i(q[0], unit++); } else SET[q[1]](q[0], set[k]); } gl.activeTexture(gl.TEXTURE15); };
    const tex = (w, hh, half, o = {}) => { const t = gl.createTexture(), G2 = gl.TEXTURE_2D; gl.bindTexture(G2, t); gl.texStorage2D(G2, o.mip ? Math.floor(Math.log2(Math.max(w, hh))) + 1 : 1, half ? gl.RGBA16F : gl.RGBA8, w, hh); gl.texParameteri(G2, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(G2, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(G2, q, o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(), r = { t, f, w, h: hh, del() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } }; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, G2, t, 0); blank(r); return r; };
    const to = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : cv.width, t ? t.h : cv.height); };
    const blank = t => { to(t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
    const mips = t => { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); };
    const buf = (data, dyn) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
    const vao = (o, b, list) => { const v = gl.createVertexArray(), stride = list.reduce((a, x) => a + x[1], 0) * 4; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); let off = 0; for (const [n, c] of list) { const l = gl.getAttribLocation(o.p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, stride, off * 4); } off += c; } return v; };
    const only = ch => gl.colorMask(ch === 0, ch === 1, ch === 2, ch === 3), all = () => gl.colorMask(true, true, true, true), quad = v => { gl.bindVertexArray(v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

    const P = { paper: prog(QUAD, F_PAPER), wood: prog(QUAD, F_WOOD), set: prog(V_SET, F_SET), dep: prog(V_DEP, F_DEP), dot: prog(V_DOT, F_DOT), sheet: prog(V_SHEET, F_SHEET), tool: prog(V_TOOL, F_TOOL), bead: prog(V_BEAD, F_BEAD), thr: prog(V_THR, F_THR), st: prog(V_ST, F_ST) };
    let ends = [], push = 0; let G = null, ready = false, dead = false, W = 0, H = 0, L = LAY.wide, lname = '', cam = null, dpr = 1, quality = 1, sheets = [], top = 0, atlas = null;

    /* state */
    const T = { y: 6.35, v: 0, skew: 0, skv: 0, lean: .34, lift: 0, turn: 0, mode: 'rest', t: 0, want: 6.35, wantSkew: 0, stuck: true, still: 0, squash: 0, sqv: 0, ink: 0, pv: 0, sp: 0, over: 0, cam: 0, from: 0 };
    const B = new Float32Array(NB * 3).fill(.42), Q = new Float32Array(NB), QV = new Float32Array(NB), R = new Float32Array(NB).fill(.42), D1 = new Float32Array(NB);
    let order = 324, step = 0, now = .01, clock = 0, ghost = -1, rise = -1, slide = null, thump = [], threads = [], stamp = -1, stampOn = 0, touched = false, wake = 0, raf = 0, last = 0, seen = false, hint = -1, done = false, hold = null;
    const light = [0, 0], lightTo = [0, 0], A = () => sheets[top], pulls = () => order === 324 ? 4 : 1, black = () => order === 324 && step === 3;
    const endOf = i => order === 324 && i === 3 ? L.rect[1] + .2 : L.rows[i] - L.cap * .145 - .42;

    /* load: picture, then programs, one small job at a time so that the page never stands still */
    const img = new Image(); img.src = base + 'atlas.png'; const src = c => [c[0] / AW, c[1] / AH, c[2] / AW, c[3] / AH], next = (ms = 0) => new Promise(r => setTimeout(r, ms));
    const start = (async () => {
      await img.decode(); const par = gl.getExtension('KHR_parallel_shader_compile');
      for (const k in P) { if (par) while (!gl.getProgramParameter(P[k].p, par.COMPLETION_STATUS_KHR)) await next(8); finish(k, P[k]); await next(); }
      atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      await next(); const q = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), g = { q }, an = gl.getExtension('EXT_texture_filter_anisotropic'); for (const k of ['paper', 'wood', 'set', 'dot']) g[k] = vao(P[k], q, [['a', 2]]);
      g.depB = buf(new Float32Array(12), true); g.dep = vao(P.dep, g.depB, [['a', 3]]); G = g;
      G.P = tex(1024, 1024, false, { mip: true, rep: true }); use(P.paper, {}); quad(G.paper); mips(G.P); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      await next(); const c = S.code, cap = .60, k = cap / c[6]; G.W = tex(innerWidth * (devicePixelRatio || 1) > 1400 ? 4096 : 2048, 512, false, { mip: true, rep: true }); use(P.wood, { atlas, lab: [.3 - c[7] * cap / 2 - c[4] * cap, .5 - c[5] * cap, c[2] * k, c[3] * k], src: src(c) }); quad(G.wood); mips(G.W); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      await next(); meshes(); await next(); words(); size(true); await next(); warm(); await next(40); ready = true; draw(); root.dataset.ready = '1'; kick(1200); })();
    start.catch(e => { console.error(e); if (!dead) { dead = true; still(); } });

    function meshes() {
      // sheet: one picture-filling face, and a strip that can curl
      const g = [], n = 72; for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1; g.push(a, -1, b, -1, a, 1, a, 1, b, -1, b, 1); } G.curl = vao(P.sheet, buf(new Float32Array(g)), [['a', 2]]); G.curlN = n * 6; G.full = vao(P.sheet, G.q, [['a', 2]]);
      // rubber and wood: a rounded outline, clockwise from the lower front corner, drawn long
      const ext = (pts, r) => { const o = [], m = pts.length, v = []; for (let i = 0; i < m; i++) { const p = pts[i], to1 = q => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y); return [p[0] + x / l * r, p[1] + y / l * r]; }, a = to1(pts[(i + m - 1) % m]), b = to1(pts[(i + 1) % m]); for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; o.push([0, 1].map(k => u * u * a[k] + 2 * u * t * p[k] + t * t * b[k])); } }
        const N = o.length, dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l, l]; }; let arc = 0; for (let i = 0; i < N; i++) { const a = o[i], b = o[(i + 1) % N], e = dir(a, b), flat = e[2] > .3, na = flat ? e : dir(o[(i + N - 1) % N], b), nb = flat ? e : dir(a, o[(i + 2) % N]), A0 = [a[0], a[1], arc, na[0], na[1]], B0 = [b[0], b[1], arc + e[2], nb[0], nb[1]]; arc += e[2]; for (const [x, q] of [[-16, A0], [16, A0], [-16, B0], [-16, B0], [16, A0], [16, B0]]) v.push(x, ...q); } return v; };
      const rb = ext([[-.13, .02], [-.13, 1.05], [.13, 1.05], [.13, 0]], .03), wd = ext([[-.29, .86], [-.29, 2.42], [.29, 2.42], [.29, .86]], .09); G.rn = rb.length / 6; G.wn = wd.length / 6; G.tool = vao(P.tool, buf(new Float32Array(rb.concat(wd))), [['a', 4], ['n', 2]]);
      // roll of ink
      const NX = 260, NA = 44, v = new Float32Array((NX + 1) * (NA + 1) * 2), ix = new Uint16Array(NX * NA * 6); let o = 0; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NA; j++) { v[o++] = (i / NX * 2 - 1) * 13.5; v[o++] = -.75 + j / NA * (Math.PI + 1.5); } o = 0; for (let i = 0; i < NX; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6; }
      G.bead = vao(P.bead, buf(v), [['a', 2]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); G.beadN = ix.length; gl.bindVertexArray(null);
      G.thrD = new Float32Array(20 * 2 * 14 * 6 * 7); G.thrB = buf(G.thrD, true); G.thr = vao(P.thr, G.thrB, [['a', 4], ['b', 3]]);
      // stamp: block with soft corners and a turned handle
      const sv = [], tri = (a, b, c, na, nb, nc) => sv.push(...a, ...na, ...b, ...nb, ...c, ...nc), face = (a, b, c, d, n1, n2, n3, n4) => { tri(a, b, c, n1, n2, n3); tri(a, c, d, n1, n3, n4); };
      const box = (x, y, z0, z1, r) => { const pt = [], e = .07, u = [0, 0, 1]; for (let c = 0; c < 4; c++) for (let j = 0; j <= 5; j++) { const a = (c + j / 5) * Math.PI / 2; pt.push([(c === 0 || c === 3 ? 1 : -1) * (x - r) + r * Math.cos(a), (c < 2 ? 1 : -1) * (y - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } pt.forEach((a, i) => { const b = pt[(i + 1) % pt.length], na = [a[2], a[3], 0], nb = [b[2], b[3], 0], ia = [a[0] - a[2] * e, a[1] - a[3] * e, z1], ib = [b[0] - b[2] * e, b[1] - b[3] * e, z1], hi = z1 - e; face([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], hi], [a[0], a[1], hi], na, nb, nb, na); face([a[0], a[1], hi], [b[0], b[1], hi], ib, ia, na, nb, u, u); tri([0, 0, z1], ia, ib, u, u, u); }); };
      box(2.15, .95, 0, .17, .05); box(2.25, 1.02, .16, 1.07, .09); const pf = [[.55, .9], [.5, 1.05], [.3, 1.4], [.36, 1.9], [.66, 2.3], [.72, 2.7], [.5, 3.02], [.25, 3.09], [0, 3.1]], E = pf.length - 1;
      const cr = t => { t = clamp(t, 0, E); const i = Math.min(E - 1, Math.floor(t)), f = t - i, a = pf[Math.max(0, i - 1)], b = pf[i], c = pf[i + 1], d = pf[Math.min(E, i + 2)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
      const M = 32, K = 30, at = (i, j) => { const t = i / M * E, p = cr(t), p2 = cr(t + .02), p1 = cr(t - .02), dx = p2[0] - p1[0], dz = p2[1] - p1[1], l = Math.hypot(dx, dz) || 1, a = j / K * Math.PI * 2, r = Math.max(0, p[0]); return [[r * Math.cos(a), r * Math.sin(a), p[1]], [dz / l * Math.cos(a), dz / l * Math.sin(a), -dx / l]]; }; for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); face(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1]); }
      G.stN = sv.length / 6; G.st = vao(P.st, buf(new Float32Array(sv)), [['a', 3], ['n', 3]]); gl.bindVertexArray(null);
    }

    /* one sheet: the plates with the type, and the ink that lies on it */
    const spr = (name, x, y, cap, sx = 1, al = 0) => { const c = S[name], k = cap / c[6]; return { c, d: [x - al * c[7] * cap * sx - c[4] * cap * sx, y - c[5] * cap, c[2] * k * sx, c[3] * k] }; };
    function setType(t, box, ch, o, { inv = 0, rect = 0, rot = 0 } = {}) { let d = o.d; const r = [Math.cos(rot), Math.sin(rot)]; if (rot) { const hx = d[2] / 2, hy = d[3] / 2; d = [d[0] - (r[0] * hx - r[1] * hy), d[1] - (r[1] * hx + r[0] * hy), d[2], d[3]]; }
      to(t); gl.enable(gl.BLEND); gl.blendEquation(inv ? gl.MIN : gl.MAX); only(ch); use(P.set, { atlas, dst: d, src: o.c ? src(o.c) : [0, 0, 1, 1], box, rot: r, inv: [rect ? 2 : 0, inv ? 1 : 0] }); quad(G.set); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); all(); }
    function sheet(kind) { const r = L.rect, box = [r[0] - .35, r[1] - .35, r[2] - r[0] + .7, r[3] - r[1] + .7], den = clamp(cam.unit * dpr * 1.12, 34, 120), w = Math.min(2900, Math.ceil(box[2] * den)), hh = Math.min(2900, Math.ceil(box[3] * den)), pl = tex(w, hh, false, { mip: true }), M = tex(w, hh, false, { mip: true }), [sc, d1, d2] = L.sub, big = kind === 324;
      for (let i = 0; i < (big ? 3 : 1); i++) { const y = L.rows[i]; setType(pl, box, i, spr(big ? 'a950' : 'a600', L.nx, y, L.cap, L.sx)); setType(pl, box, i, spr(big ? 'o324' : 'o102', L.lx + .05, y + d1, sc)); setType(pl, box, i, spr(big ? 'whole' : 'first', L.lx + .05, y + d2, sc)); setType(M, box, 0, spr(big ? ['bag', 'bag', 'pads'][i] : 'pens', L.lx, y + L.line[1], L.line[0])); }
      if (big) { const f = L.flood, hw = S.a2850[7] * f[0] * f[1] / 2; setType(pl, box, 3, { d: [r[0], r[1], r[2] - r[0], r[3] - r[1]] }, { rect: 1 }); setType(pl, box, 3, spr('a2850', f[2], f[3], f[0], f[1], .5), { inv: 1 }); setType(M, box, 2, spr('total', f[2] + hw - .1, L.total[1], L.total[0], 1, 1)); setType(M, box, 2, spr('o324', f[2] - hw + .1, L.total[1], L.total[0])); }
      else { const [sx, sy, sk] = L.stamp, c = S.stamp, u = 1.02 * sk / c[6], y = L.why; setType(M, box, 1, { c, d: [sx, sy, c[2] * u, c[3] * u] }, { rot: .105 }); setType(M, box, 2, spr('why1', y[0], y[1], y[3])); setType(M, box, 2, spr('why2', y[0], y[2], y[3])); }
      mips(pl); mips(M);
      // a small copy for the hand: where is there ink to leave, so the roll gets thinner there
      const sm = tex(NB, 128), map = new Uint8Array(NB * 128 * 4); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pl.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sm.f); gl.blitFramebuffer(0, 0, w, hh, 0, 0, NB, 128, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, sm.f); gl.readPixels(0, 0, NB, 128, gl.RGBA, gl.UNSIGNED_BYTE, map); sm.del();
      const D = tex(w, hh, true), Hh = tex(w, hh, true); return { kind, box, pl, M, D, H: Hh, map, texel: [1 / w, 1 / hh], front: null, del() { for (const t of [pl, M, D, Hh]) t.del(); } }; }
    const wipe = sh => { blank(sh.D); blank(sh.H); sh.front = null; };
    const cover = (sh, layer, x, y) => { const b = sh.box, i = Math.round((x - b[0]) / b[2] * NB - .5), j = Math.round((y - b[1]) / b[3] * 128 - .5); return i < 0 || j < 0 || i >= NB || j > 127 ? 0 : sh.map[(j * NB + i) * 4 + layer] / 255; };
    const two = (sh, layer, v) => { quadTo(sh.D, layer, v, 0); quadTo(sh.H, -1, v, 1); };
    function quadTo(t, layer, v, pass) { to(t); gl.uniform1f(cur.u.pass[0], pass); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); if (pass) gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX); else { gl.blendEquation(gl.MAX); only(layer); } quad(v); all(); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); }
    // leave ink between the last place of the blade and the new one
    function lay(sh, layer, y, skew, sp) { const b = sh.box, xl = b[0], xr = b[0] + b[2], t = b[1] + b[3], f = sh.front || (sh.front = [t, t, sp]), nl = Math.min(f[0], y + skew * xl), nr = Math.min(f[1], y + skew * xr); if (nl > f[0] - .002 && nr > f[1] - .002) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, G.depB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([xl, nl, sp, xr, nr, sp, xl, f[0], f[2], xr, f[1], f[2]])); const sel = [0, 0, 0, 0]; sel[layer] = 1; use(P.dep, { plate: sh.pl.t, box: b, sel, now, blk: layer === 3 ? 1 : 0, B }); two(sh, layer, G.dep); sh.front = [nl, nr, sp]; }
    function dot(sh, layer, x, y, rx, ry) { use(P.dot, { box: sh.box, dst: [x, y, rx, ry], now, hgt: .012 }); two(sh, layer, G.dot); }

    /* size and camera */
    function view(z, cy, hr, cx) { const P5 = FOV * hr / H, ti = TILT * z, l = Math.hypot(ti, z); return { eye: [cx, cy - ti, z], cf: [0, ti / l, -z / l], cu: [0, z / l, ti / l], pr: [P5 * H / W, P5, 1 - hr / H], z }; }
    const proj = (c, x, y, z) => { const d = [x - c.eye[0], y - c.eye[1], z - c.eye[2]], w = d[1] * c.cf[1] + d[2] * c.cf[2]; return [(d[0] * c.pr[0] / w * .5 + .5) * W, (.5 - .5 * ((d[1] * c.cu[1] + d[2] * c.cu[2]) * c.pr[1] / w + c.pr[2])) * H]; };
    const unproj = (c, py, z) => { const Y = (1 - 2 * py / H - c.pr[2]) / c.pr[1]; return c.eye[1] + (c.cf[1] + c.cu[1] * Y) * (z - c.eye[2]) / (c.cf[2] + c.cu[2] * Y); };
    function size(force) { const r = root.getBoundingClientRect(), nw = Math.round(r.width), nh = Math.round(r.height), nd = Math.min(2, devicePixelRatio || 1) * quality; if (!nw || !nh || !force && nw === W && nh === H && nd === dpr) return; W = nw; H = nh; dpr = nd; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const nm = W < 700 ? 'tall' : 'wide', hr = H - bar.offsetHeight; L = LAY[nm]; const fit = (cx, half, ty, tz, bot, edge) => { let a = 6, b = 90, c = null; for (let i = 0; i < 34; i++) { const z = (a + b) / 2; let lo = -20, hi = 20; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; c = view(z, m, hr, cx); if (proj(c, 0, ty, tz)[1] - edge > hr - proj(c, 0, bot, 0)[1]) hi = m; else lo = m; } if (proj(c, 0, ty, tz)[1] > edge && proj(c, cx + half, bot, 0)[0] < W - 2) b = z; else a = z; } return c; };
      cam = fit(L.cx, L.half, L.park + 1.05, 2.1, L.bot - .22, -5); ends = L.end.map(e => fit(e[0], e[1], e[2], 0, e[3], 0));
      cam.unit = W * .5 * cam.pr[0] / cam.z; const key = nm + Math.round(cam.unit * dpr / 6); if (key !== lname) { const old = sheets; lname = key; sheets = [sheet(324), sheet(102)]; old.forEach(o => o.del()); again(step); }
      if (T.mode === 'rest') T.y = T.want = L.park; if (ready) { draw(); kick(300); } }
    // put back what was already printed, after the sheet changed its size
    function again(n) { const sh = A(); T.y = T.want = L.park; T.mode = n < pulls() ? 'rest' : 'off'; T.lift = 0; threads = []; fillRoll(); now = .01; for (let i = 0; i < n; i++) { sh.front = null; lay(sh, i, endOf(i), 0, 9); } sh.front = null; now = n ? 40 : .01; if (rise >= 0) rise = 9; }
    const fillRoll = () => { const k = black(); T.ink = k ? 1 : 0; for (let i = 0; i < NB; i++) { R[i] = (k ? .47 : .43) * (1 + .16 * (rand(i >> 2) - .5)); Q[i] = QV[i] = 0; B[i * 3] = R[i]; B[i * 3 + 1] = 0; } };

    /* words */
    function words() { const w = WORDS[order][step]; done = step >= pulls(); h.textContent = w[0]; s.textContent = w[1]; b1.textContent = done ? (order === 324 ? 'Try the first test' : 'Pull Order 324 again') : 'Pull for me'; b2.textContent = 'Start again'; b2.hidden = !(done && order === 324); root.classList.toggle('ink-dark', done && order === 324); root.dataset.step = order + '-' + step; root.classList.toggle('ink-done', done); txt.classList.remove('ink-out'); root.classList.remove('ink-swap'); }

    /* the hand */
    const pick = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function down(e) { if (!ready || calm.matches || slide || e.button > 0 || hold || T.mode !== 'rest' && T.mode !== 'set' || step >= pulls()) return; const [px, py] = pick(e); hold = { id: e.pointerId, off: unproj(cam, py, .6) - T.y, x0: px }; T.mode = 'held'; T.want = T.y; T.stuck = true; T.still = 0; touched = true; hint = -1; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* a made-up pointer in a test */ } T.sqv -= 2.2; root.classList.add('ink-held'); fire('touch', { line: step + 1 }); e.preventDefault(); kick(); }
    function move(e) { const [px, py] = pick(e); lightTo[0] = px / W - .5; lightTo[1] = py / H - .5; if (!hold || e.pointerId !== hold.id) return; T.want = Math.min(L.park + .12, unproj(cam, py, .6) - hold.off); T.wantSkew = clamp((px - hold.x0) / W * .16, -.05, .05); kick(); }
    function up(e) { if (!hold || e.pointerId !== hold.id) return; letGo(); if (T.mode === 'held') T.mode = 'set'; T.wantSkew *= .4; kick(); }
    const letGo = () => { hold = null; root.classList.remove('ink-held'); fire('release', { line: step + 1 }); };
    for (const t of [grip, cv]) { t.addEventListener('pointerdown', e => { if (t === grip || e.pointerType === 'mouse') down(e); }); t.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) t.addEventListener(n, up); }
    function one() { if (!ready || slide || step >= pulls()) return; const sh = A(), n = { line: step + 1 };
      if (calm.matches) { touched = true; fire('touch', n); sh.front = null; lay(sh, step, endOf(step), 0, 9); sh.front = null; fire('pull', { speed: .4, progress: 1, black: black(), ...n }); fire('release', n); now += 40; finishPull(true); if (step < pulls()) fillRoll(); else T.mode = 'off'; draw(); return; }
      if (T.mode !== 'rest' && T.mode !== 'set') return; touched = true; hint = -1; T.mode = 'auto'; T.t = 0; T.from = T.y; fire('touch', n); kick(); }
    b1.addEventListener('click', () => { if (step < pulls()) one(); else change(order === 324 ? 102 : 324); }); b2.addEventListener('click', () => change(324));
    root.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && step < pulls()) { e.preventDefault(); if (!e.repeat) one(); } });

    // the printed sheet is pulled away to the left and a clean one lies under it
    function change(nx) { if (slide || !ready) return; stamp = -1; threads = [];
      if (calm.matches) { order = nx; top = nx === 324 ? 0 : 1; step = 0; stampOn = 0; rise = -1; now = .01; wipe(A()); T.mode = 'rest'; T.y = L.park; fillRoll(); words(); draw(); return; }
      slide = { t: 0, old: A(), rise, stampOn, oldNow: now + 40 }; if (nx !== order) { top = 1 - top; wipe(A()); } order = nx; step = 0; rise = -1; stampOn = 0; txt.classList.add('ink-out'); root.classList.add('ink-swap'); root.classList.remove('ink-dark'); T.mode = 'gone'; T.t = 0; kick(); }
    function finishPull(quick) { const was = step; step++; live.textContent = SAY[order][was]; if (order === 324 && was === 3) { rise = quick ? 9 : -.5; fire('black'); } if (order === 102) { if (quick) { stampOn = 1; rise = 9; fire('stamp'); } else stamp = -.62; } if (quick) words(); else txt.classList.add('ink-out'); }

    /* one small step of time for tool and ink */
    function tick(dt) {
      { const go = step >= pulls() && !slide && (T.mode === 'off' || T.mode === 'gone') ? 1 : 0; push = go ? Math.min(1, push + dt / 1.1) : slide ? push : Math.max(0, push - dt / .5); }
      const sh = A(), P1 = L.park, y0 = T.y, k0 = black(); clock += dt; now += dt; for (let i = 0; i < 2; i++) light[i] += (lightTo[i] - light[i]) * Math.min(1, dt * 3);
      if (T.mode === 'auto') { T.t += dt; const E = endOf(step) - .5, d = Math.max(.72, (T.from - E) / 11.5), u = clamp(T.t / d), W0 = .22, back = .22, go = x => x < .4 ? .4 * Math.pow(x / .4, 2.1) : 1 - .6 * Math.pow((1 - x) / .6, 2); T.want = u < W0 ? T.from - back * (1 - Math.pow(1 - u / W0, 3)) : lerp(T.from - back, E, go((u - W0) / (1 - W0))); T.wantSkew = .022 * Math.sin(Math.PI * u) * (1 - 1.5 * u) + .004 * Math.sin(u * 17); if (T.t > d) T.want = E - .3; }
      // the total: once it is past the numbers, the black runs on by itself and covers the sheet
      if (k0 && T.mode !== 'run' && RUN[T.mode] && T.y < L.bot + 1.6) { if (hold || T.mode === 'auto') letGo(); T.mode = 'run'; T.want = Math.min(T.want, T.y - .3); txt.classList.add('ink-out'); root.classList.add('ink-swap'); }
      if (T.mode === 'run') { T.want -= dt * Math.max(9, -T.v * .96); T.wantSkew *= .98; }
      if (RUN[T.mode]) {
        const gap = T.want - T.y, hv = k0 ? 1.25 : 1; let cv0 = 0; for (let i = 0; i < NB; i += 2) cv0 += cover(sh, step, -12 + i / (NB - 1) * 24, T.y); cv0 /= NB / 2;
        if (T.stuck) { T.v += (gap * 2.2 - T.v) * Math.min(1, dt * 30); if (Math.abs(gap) > .34 * hv) { T.stuck = false; T.sqv += 2.5; } } // the ink holds back: the tool leans and the roll swells before it gives way
        else { const tau = (.045 + .05 * cv0) * hv, vt = clamp((gap + (gap < 0 ? .05 : -.05)) / tau, -46, 30); T.v += (Math.abs(gap) < .05 ? -T.v : vt - T.v) * Math.min(1, dt * 34); if (Math.abs(T.v) < .25) { T.still += dt; if (T.still > .16) T.stuck = true; } else T.still = 0; }
        T.y = clamp(T.y + T.v * dt, endOf(step) - .55, P1 + .1); T.lean += (.34 + .13 * clamp(-gap / .5) + .05 * clamp(-T.v / 20) - T.lean) * Math.min(1, dt * 22);
        if (T.mode === 'set' && T.y > P1 - .02 && Math.abs(gap) < .1) T.mode = 'rest';
        if (T.y < endOf(step) + .02) { T.over += dt; if (!hold || T.over > .22) leave(); } else T.over = 0;
      } else if (T.mode === 'away') { T.t += dt; const a = clamp(T.t / .46); T.lift = 9 * Math.pow(a, 2.1); T.y = T.from - .25 * Math.sin(Math.min(1, a * 2) * Math.PI / 2) - 11 * a * a * a; T.v = 0; T.lean += (.2 - T.lean) * dt * 8; if (T.t >= .46) { T.mode = 'gone'; T.t = 0; if (step < pulls()) ghost = 0; } }
      else if (T.mode === 'gone') { T.t += dt; if (!slide && T.t > .25) { if (step < pulls()) come(); else if (order === 324 || T.t > 1.1) { words(); T.mode = 'off'; } } }
      else if (T.mode === 'come') { T.t += dt; const a = clamp(T.t / .44), far = 1 - smooth(0, 1, a); T.y = P1 + 9 * far; T.lift = 4 * (1 - Math.pow(a, 1.7)); T.lean = .30; T.v = 0; if (a >= 1) { T.mode = 'rest'; T.y = T.want = P1; T.lift = 0; T.sqv -= 5; T.stuck = true; T.wantSkew = 0; thump.push([clock, .05, 11, 36]); } }
      else if (T.mode === 'rest') { T.v = 0; T.wantSkew = 0; T.y += (P1 - T.y) * Math.min(1, dt * 10); T.lean += (.34 - T.lean) * Math.min(1, dt * 9); if (hint >= 0) { hint += dt / 1.1; const w = Math.pow(Math.sin(Math.PI * clamp(hint)), 2); T.y = P1 - .2 * w; T.lean = .34 + .1 * w; if (hint >= 1) { hint = -1; T.y = P1; } } }
      const on = RUN[T.mode]; T.skv += ((T.wantSkew - T.skew) * 260 - T.skv * 26) * dt; T.skew += T.skv * dt;
      // the roll: gives ink to the sheet, levels out, and swings behind the movement of the hand
      const near = T.lift < .01 && T.mode !== 'gone' && T.mode !== 'off', vy = near ? (T.y - y0) / dt : 0, acc = clamp((vy - T.pv) / dt, -900, 900), dy = near ? Math.max(0, y0 - T.y) : 0, low = k0 ? .25 : .17; T.pv = vy; T.sp = lerp(T.sp, Math.max(0, -vy), .25); let mean = 0; for (const r of R) mean += r; T.turn += Math.abs(vy) * dt / (mean / NB) * .8;
      for (let i = 0; i < NB; i++) { const x = -12 + i / (NB - 1) * 24, w = 13 + 9 * rand(i * 3 + 1); D1[i] = R[Math.max(0, i - 1)] + R[Math.min(NB - 1, i + 1)] - 2 * R[i]; if (on && dy > 0) R[i] = Math.max(low, R[i] - dy * (.006 + .034 * cover(sh, step, x, T.y + T.skew * x)) * (.7 + .6 * rand(i + 70))); QV[i] += ((clamp(-vy * .018, -.15, .5) - Q[i]) * w * w - QV[i] * (5 + 3 * rand(i)) - acc * .004 * (rand(i + 9) - .3)) * dt; Q[i] += QV[i] * dt; }
      T.sqv += (-T.squash * 420 - T.sqv * 17) * dt; T.squash += T.sqv * dt;
      for (let i = 0; i < NB; i++) { R[i] += D1[i] * Math.min(.45, dt * 5); const q = lerp(clamp(Q[i], -.3, .75), (Q[Math.max(0, i - 1)] + Q[Math.min(NB - 1, i + 1)]) * .5, .5); B[i * 3] = R[i] * (1 + .10 * q); B[i * 3 + 1] = q * .75 - T.squash * 2.2; }
      if (ghost >= 0) { ghost += dt / .62; if (ghost > 1) ghost = -1; }
      if (rise > -1 && rise < 9) { rise += dt / .5; if (rise > 1.05) rise = 9; }
      if (stamp > -1) { const a = stamp; stamp += dt; if (a < 0 && stamp >= 0) { stampOn = 1; thump.push([clock, .075, 10, 40]); fire('stamp'); } if (a < .8 && stamp >= .8) { rise = 0; stamp = -1; } }
      if (slide) { slide.t += dt; if (slide.t > .66) { if (slide.old === A()) wipe(A()); slide = null; push = 0; now = .01; come(); } }
      tickThreads(dt); if (thump.length && clock - thump[0][0] > 1.2) thump.shift();
    }
    function come() { T.mode = 'come'; T.t = 0; T.y = L.park + 9; T.lift = 4; fillRoll(); words(); }
    function leave() { const sh = A(), E = endOf(step), blk = black(); lay(sh, step, E - .05, T.skew, T.sp || 9); sh.front = null; T.over = 0;
      // threads hold on to the lower edges of the fresh print until the tool is too far away
      if (!blk) for (let i = 0, n = 0; i < 46 && n < 12; i++) { const x = L.lx + .4 + (i + rand(i + step * 50)) * (L.half * 2 - 1.4) / 46; let y = null; for (let yy = E; yy < E + 1.1; yy += .1) if (cover(sh, step, x, yy) > .6) { y = yy + .03; break; } if (y === null || rand(i * 7 + step) < .25) continue;  n++; threads.push({ x, y, dx: (rand(i + 31) - .5) * .5, w: .06 + .09 * rand(i + 5) ** 2, snap: 1.1 + 3.2 * rand(i + 77) ** 1.5, cut: -1, layer: step, len: 0, end: [x, T.y, 0] }); }
      else thump.push([clock, -.13, 7, 30]);
      const was = T.mode; T.mode = 'away'; T.t = 0; T.from = T.y; T.v = 0; if (hold || was === 'auto') letGo(); finishPull(false); }
    function tickThreads(dt) { for (const q of threads) { const bx = q.x + q.dx * Math.min(1, T.lift), by = T.y + T.skew * bx, bz = T.lift + .03; q.end = [bx, by, bz]; if (q.cut < 0) { q.len = Math.hypot(by - q.y, bz); if (q.len > q.snap || T.mode !== 'away') { q.cut = 0; q.at = .35 + .3 * rand(q.x * 9); } } else q.cut += dt / .17; } threads = threads.filter(q => q.cut < 1); }

    /* picture */
    function drawThreads(C) { let o = 0; const d = G.thrD, N = 14; for (const q of threads) { const a = [q.x, q.y, .02], e = q.end, c = Math.max(0, q.cut), parts = q.cut < 0 ? [[0, 1, 0]] : [[0, q.at * (1 - c), 1], [q.at + (1 - q.at) * c, 1, 2]], th = q.w * clamp(.55 / Math.sqrt(.3 + q.len), .22, 1), dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        for (const [u0, u1, kd] of parts) { if (u1 - u0 < .01) continue; let pv = null; for (let i = 0; i <= N; i++) { const f = i / N, u = lerp(u0, u1, f), sag = Math.sin(Math.PI * u) * q.len * .05; let w = th * (.62 + 1.9 * Math.pow(Math.abs(u - .5) * 2, 7)); if (kd === 1) w *= .6 + .9 * smooth(.6, 1, f) + .5 * (1 - f); if (kd === 2) w *= 1.5 - .9 * smooth(0, .4, f); const n = [lerp(a[0], e[0], u) + sag * .4 * (q.dx > 0 ? 1 : -1), lerp(a[1], e[1], u) - sag, lerp(a[2], e[2], u), w]; if (pv) for (const [g, sd] of [[pv, -1], [pv, 1], [n, -1], [n, -1], [pv, 1], [n, 1]]) { d[o++] = g[0] + nx * g[3] * sd; d[o++] = g[1] + ny * g[3] * sd; d[o++] = g[2]; d[o++] = sd; d[o++] = nx; d[o++] = ny; d[o++] = 0; } pv = n; } } }
      if (!o) return; gl.bindBuffer(gl.ARRAY_BUFFER, G.thrB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, o)); use(P.thr, C); gl.bindVertexArray(G.thr); gl.drawArrays(gl.TRIANGLES, 0, o / 7); }
    function draw() {
      if (!sheets.length || dead) return; let bump = 0; for (const [t0, a, k, w] of thump) bump += a * Math.exp(-(clock - t0) * k) * Math.sin((clock - t0) * w); T.cam = lerp(T.cam, RUN[T.mode] ? -.2 * Math.sin(Math.PI * clamp((L.park - T.y) / 9.6)) : 0, .12);
      const pe = ends[slide ? (slide.old.kind === 324 ? 0 : 1) : order === 324 ? 0 : 1].eye, pu = calm.matches ? (done ? 1 : 0) : smooth(0, 1, push) * (slide ? 1 - smooth(0, .6, slide.t) : 1), ey = cam.eye.map((v, i) => lerp(v, pe[i], pu)), c = { ...cam, eye: [ey[0], ey[1] + bump + T.cam, ey[2]] }, on = T.mode === 'off' || T.mode === 'gone' ? 0 : 1, s0 = Math.sin(T.lean), c0 = Math.cos(T.lean);
      const C = { eye: c.eye, cu: c.cu, cf: c.cf, pr: c.pr, win: [-.10 + .13 * Math.sin(clock * .42) + light[0] * .22 - T.skew, .30 + .05 * Math.sin(clock * .31 + 1) - light[1] * .12], res: [cv.width, cv.height], seed: 0, tool: [0, T.y, T.skew, T.lift], lean: T.lean, B, turn: T.turn };
      const oc = [[T.y - .14, T.lift, .3, on], [T.y + .5 * s0, T.lift + .5 * c0, .16, on], [T.y + 1.3 * s0, T.lift + 1.25 * c0, .48, on], [T.y + 2 * s0, T.lift + 2 * c0, .48, on]]; if (ghost >= 0) { const g = lerp(-15, 22, ghost * ghost * (3 - 2 * ghost)); oc[1] = [g, 7, .6, 1]; if (!on) oc[2] = [g + .5, 7.7, .6, 1]; }
      const face = (x, cfg, ray, v, n, mode) => { use(P.sheet, { ...C, ray, tP: G.P.t, tM: x.M.t, tD: x.D.t, tH: x.H.t, box: x.box, texel: x.texel, kind: x.kind === 324 ? 0 : 1, slideX: 99, mv: [0, 0, 0], bare: 0, rise: Math.max(0, rise), stampOn, now, occ: oc.flat(), ...cfg }); gl.bindVertexArray(v); gl.drawArrays(mode, 0, n); };
      to(null); gl.disable(gl.DEPTH_TEST);
      if (!slide) face(A(), {}, 1, G.full, 4, gl.TRIANGLE_STRIP);
      else { const u = clamp((slide.t - .04) / .6), dx = -36 * u * u * (1.6 - .6 * u), curl = 5.5 * smooth(0, .42, slide.t); face(A(), { bare: 1, rise: 0, stampOn: 0, slideX: 17 + dx }, 1, G.full, 4, gl.TRIANGLE_STRIP); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); face(slide.old, { mv: [dx, curl, 0], rise: Math.max(0, slide.rise), stampOn: slide.stampOn, now: slide.oldNow }, 0, G.curl, G.curlN, gl.TRIANGLES); }
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      if (on) { drawThreads(C); use(P.tool, { ...C, tW: G.W.t, part: 0, ink: T.ink }); gl.bindVertexArray(G.tool); gl.drawArrays(gl.TRIANGLES, 0, G.rn); gl.uniform1f(cur.u.part[0], 1); gl.drawArrays(gl.TRIANGLES, G.rn, G.wn); use(P.bead, { ...C, ink: T.ink }); gl.bindVertexArray(G.bead); gl.drawElements(gl.TRIANGLES, G.beadN, gl.UNSIGNED_SHORT, 0); }
      if (stamp > -.27 && stamp < .52) { const t = stamp, [sx, sy, k] = L.stamp, dn = clamp((t + .27) / .27), u2 = clamp((t - .2) / .32); use(P.st, { ...C, tW: G.W.t, at: [sx + 1.2 * u2 * u2 + (t < 0 ? 7 * (1 - dn) ** 1.5 : 0), sy - 4.5 * u2 * u2 - (t < 0 ? 2.2 * (1 - dn) : 0), t < 0 ? 13 * (1 - dn * dn) : 15 * Math.pow(u2, 2.1), k], tw: [Math.cos(.105), Math.sin(.105)] }); gl.bindVertexArray(G.st); gl.drawArrays(gl.TRIANGLES, 0, G.stN); }
      gl.bindVertexArray(null); place(c); }
    // draw everything once before the visitor can touch it, so no first time costs a picture later
    function warm() { const sh = A(), q = { x: 0, y: 0, dx: .1, w: .05, snap: 1, cut: -1, layer: 0, len: 1, end: [0, 1, 1] }; for (const i of [0, 1, 2, 3]) { sh.front = null; lay(sh, i, 5, 0, 9); } wipe(sh); threads = [q]; stamp = .1; ghost = .5; draw(); stamp = -1; ghost = -1; threads = []; slide = { t: .2, old: sheets[1 - top], rise: 9, stampOn: 1, oldNow: 1 }; draw(); slide = null; gl.finish(); }
    let gy = -1, gh = -1, shown = null;
    function place(c) { const vis = !done && !calm.matches && (T.mode === 'rest' || T.mode === 'held' || T.mode === 'set' || T.mode === 'come' && T.t > .3); if (vis !== shown) { shown = vis; grip.style.visibility = vis ? 'visible' : 'hidden'; } if (!vis) return; const a = proj(c, 0, T.y + 1.1, T.lift + 2)[1], b = proj(c, 0, T.y - 1.15, T.lift + .2)[1], hh = Math.max(64, b - a + 14), y = (a + b) / 2 - hh / 2; if (Math.abs(y - gy) > .4) { gy = y; grip.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; } if (Math.abs(hh - gh) > 1.5) { gh = hh; grip.style.height = hh.toFixed(0) + 'px'; } }

    /* time: runs only while something moves or the ink is wet, and only on screen */
    let slow = 0, cnt = 0;
    function kick(ms = 9000) { wake = Math.max(wake, performance.now() + ms); if (!raf && ready && seen && !document.hidden && !dead) { last = 0; raf = requestAnimationFrame(loop); } }
    function loop(t) { raf = 0; if (!seen || document.hidden || dead) return; if (calm.matches) { draw(); return; } const dt = last ? clamp((t - last) / 1000, .001, .05) : 1 / 60; if (last) { cnt++; if (t - last > 24) slow++; if (cnt >= 50) { if (slow > 30 && quality > .5 && !hold) { quality *= .8; size(); } cnt = slow = 0; } } last = t;
      const n = Math.max(1, Math.round(dt * 240)), y0 = T.y; for (let i = 0; i < n; i++) tick(dt / n);
      if (RUN[T.mode] && step < pulls()) { lay(A(), step, T.y, T.skew, T.sp); const v = Math.abs(T.y - y0) / dt; if (v > .4) fire('pull', { speed: clamp(v / 25), progress: clamp((L.park - T.y) / (L.park - endOf(step))), line: step + 1, black: black() }); }
      draw(); if (!(T.mode === 'rest' || T.mode === 'off' || T.mode === 'set' && T.stuck)) wake = Math.max(wake, t + 9000); if (t < wake || hold) raf = requestAnimationFrame(loop); }
    const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) kick(1500); else if (raf) { cancelAnimationFrame(raf); raf = 0; } }); io.observe(root);
    const ro = new ResizeObserver(() => { if (ready) size(); }); ro.observe(root); const vis = () => { if (!document.hidden) kick(1500); }; document.addEventListener('visibilitychange', vis);
    const nudge = setInterval(() => { if (!touched && ready && seen && !document.hidden && T.mode === 'rest' && step === 0 && !calm.matches) { hint = 0; kick(1600); } }, 4200);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; cancelAnimationFrame(raf); still(); } });
    return { root, ready: start, pull: one, state: () => ({ order, step, mode: T.mode, y: T.y, v: T.v, want: T.want, quality, running: !!raf, W, H, dpr, unit: cam && cam.unit, sheet: A() && [A().D.w, A().D.h] }), destroy() { dead = true; clearInterval(nudge); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); cancelAnimationFrame(raf); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
  }
  window.InkPull = { mount };
})();
