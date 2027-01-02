// All matter on the page: paper, ink, tool, water, light. Lengths are CSS pixels, positions are page positions.
export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec2 uView, uScroll, uDoc; uniform float uDpr, uTime, uK;
uniform vec4 uWish;                 // frame of the pencil film
uniform vec4 uBeam;                 // lit range along n, how far light has left the frame, amount
uniform sampler2D uNoise;           // r soft, g cloudy, b fine, a paper fibre
const vec2 SUNN = vec2(.878,-.479);
float rectD(vec2 p, vec4 r){ vec2 c=r.xy+r.zw*.5, q=abs(p-c)-r.zw*.5; return length(max(q,0.))+min(max(q.x,q.y),0.); }
// light of the window on the sheet: x = is it paper here, y = how much sun falls on it
vec2 sunAt(vec2 p){
  float d=dot(p-(uWish.xy+uWish.zw*.5),SUNN), rd=rectD(p,uWish), pen=(16.+.035*abs(d))*uK*1.6;
  float in1=smoothstep(uBeam.x-pen,uBeam.x+pen,d)*(1.-smoothstep(uBeam.y-pen,uBeam.y+pen,d));
  float far=smoothstep(200.,1100.,abs(d)), bars=1.-.55*far*smoothstep(.86,.97,sin(d/uK*.0092+1.1+.05*sin(uTime*.5)));
  float lit=in1*mix(1.,bars,uBeam.w);
  float page=rd<=0.?1.:in1*smoothstep(0.,70.,uBeam.z-rd);
  return vec2(page,lit);
}`;

export const QUAD_VS = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0,1); }`;

// ---------- butterfly, cut from the film and hinged at its body
export const WING_VS = `#version 300 es
precision highp float;
in vec3 a;                                // u, v, side (-1, 0 body, 1)
uniform vec2 uView, uScroll; uniform vec4 uBox; // box: centre and half size in page pixels of the target
uniform vec3 uPos; uniform vec4 uRot;     // yaw, pitch, roll, scale
uniform vec4 uFlap;                       // angle, bend, lag of the hind wing, shadow pass
uniform vec2 uSunDir; out vec2 uv; out float vz; out float face;
void main(){
  vec2 ax=vec2(568.,520.), s=vec2(1100.,970.); vec2 q=vec2(a.x,a.y)*s-ax; uv=a.xy;
  float r=max(abs(q.x)-22.,0.), R=540.; float hind=smoothstep(-40.,90.,q.y);
  float th=uFlap.x-hind*uFlap.z+sign(a.z)*uRot.z*.35; float t2=th+uFlap.y*(r/R)*(r/R)+.26*sin(3.14*clamp(r/R,0.,1.))*(1.-.5*hind);
  vec3 p=vec3(q,0.); vec3 n=vec3(0,0,1);
  if(a.z!=0.){ float m=.5*(th+t2); p.x=sign(a.z)*(min(abs(q.x),22.)+r*cos(m)); p.z=r*sin(m); n=vec3(-sign(a.z)*sin(t2),0.,cos(t2)); }
  else p.z=7.; p.z+=(a.z==0.?0.:1.)*26.*(r/R)*sin(q.y*.011+.6)*(.4+min(abs(uFlap.y)*2.,1.));
  p*=uRot.w;
  float c=cos(uRot.z), d=sin(uRot.z); p.xz=mat2(c,-d,d,c)*p.xz; n.xz=mat2(c,-d,d,c)*n.xz;
  c=cos(uRot.y); d=sin(uRot.y); p.yz=mat2(c,-d,d,c)*p.yz; n.yz=mat2(c,-d,d,c)*n.yz;
  c=cos(uRot.x); d=sin(uRot.x); p.xy=mat2(c,d,-d,c)*p.xy; n.xy=mat2(c,d,-d,c)*n.xy;
  p+=uPos; vz=p.z;
  vec2 o;
  if(uFlap.w>.5) o=p.xy+uSunDir*max(p.z,0.);                 // flat shadow along the sun
  else { float k=1300./(1300.-p.z); o=uPos.xy+(p.xy-uPos.xy)*k; }
  vec3 sun=normalize(vec3(-uSunDir,1.)); face=dot(n,sun)/sun.z;
  vec2 g=(o-uBox.xy)/uBox.zw; gl_Position=vec4(g.x,-g.y,0,1);
}`;
export const WING_FS = `#version 300 es
precision highp float; in vec2 uv; in float vz; in float face; uniform sampler2D uTex; uniform vec4 uTint; out vec4 o;
void main(){ vec4 c=texture(uTex,uv); if(uTint.w<0.){ o=vec4(c.a*-uTint.w); return; }
  float l=mix(.66,1.,clamp(face,0.,1.25)); vec3 col=c.rgb*l; col=mix(col,col*vec3(1.05,.86,.66),clamp(1.-face,0.,1.)*.55); // light shines through thin wood
  o=vec4(col*uTint.rgb*c.a,c.a)*uTint.w; }`;

// shavings: flat pieces on the sheet
export const CHIP_VS = `#version 300 es
precision highp float; in vec2 a; uniform vec4 uBox, uPose, uCut; uniform vec3 uLift; out vec2 uv; out vec2 wp; // pose: x y angle scale, cut: atlas x y w h
void main(){ vec2 q=(a-.5)*uCut.zw*uPose.w; float c=cos(uPose.z), s=sin(uPose.z); vec2 p=uPose.xy+mat2(c,s,-s,c)*q+uLift.xy*uLift.z*(.35+.65*(1.-a.y)); uv=(uCut.xy+a*uCut.zw)/vec2(940.,370.); wp=p; vec2 g=(p-uBox.xy)/uBox.zw; gl_Position=vec4(g.x,-g.y,0,1); }`;
export const CHIP_FS = COMMON + `
in vec2 uv; in vec2 wp; uniform sampler2D uTex; uniform float uShadow; out vec4 o;
void main(){ vec4 c=texture(uTex,uv); vec2 s=sunAt(wp); float a=c.a*s.x; if(uShadow>.5){ o=vec4(a*.9); return; } o=vec4(c.rgb*mix(vec3(.33,.34,.36),vec3(1.06,1.03,1.),s.y)*a,a); }`;

// ---------- the page
export const MAIN_FS = COMMON + `
uniform sampler2D uText, uRows, uWater, uSky, uCaus, uLight, uSeaVid, uThings, uFly, uShade;
uniform sampler2DArray uPics, uClips;
uniform vec4 uPic[12]; uniform vec4 uInfo[12]; uniform int uN;   // info: kind (1 ink, 2 wishes, 3 sea, 4 twelve, 5 dollar, 6 five ways), layer, clip on, -
uniform vec4 uInkF; uniform vec4 uInk;                            // frame; on, picture back to start, zoom
uniform vec4 uBar; uniform vec4 uBar2;                            // y, left, right, direction ; turn, black, speed, on
uniform vec4 uBarS;                                               // skew, scale, thickness of the ink, lift
uniform vec4 uSeaF, uSea, uSea2;                                  // frame ; on, clip time 0..1, video ready, sky ; left line, right line, fall, churn
uniform vec4 uFlyBox; uniform float uWishOn, uFade; uniform vec2 uEye;
out vec4 o;
const vec3 BG=vec3(.0549,.0588,.0549), FG=vec3(.957,.933,.882);
vec3 L(vec3 c){ return c*c*(c*.305+.682)+c*.0125; } vec3 G(vec3 c){ return pow(max(c,0.),vec3(.4545)); }
float nz(vec2 p,float s){ return texture(uNoise,p/s).r; }
vec4 N4(vec2 p,float s){ return texture(uNoise,p/s); }
struct Page{ float t; float pm; vec3 pc; int id; vec2 puv; };
Page page(vec2 p){ Page g; g.t=texture(uText,p/uDoc).r; g.pm=0.; g.pc=vec3(0); g.id=-1; g.puv=vec2(0);
  for(int i=0;i<uN;i++){ vec4 r=uPic[i]; vec2 q=(p-r.xy)/r.zw; if(q.x>=0.&&q.y>=0.&&q.x<=1.&&q.y<=1.){ g.id=i; g.puv=q; g.pm=1.; } }
  return g; }

// ---------- wet ink. rows: orange passes, black pass, seconds since the tool, - ; left and right end of the tool
vec3 softbox(vec2 p, vec3 n, float rough, vec3 tint){ // three long lamps above the table, seen in the ink
  vec3 v=normalize(vec3((p-uEye)/1500.,-1.)); vec3 r=reflect(v,n); vec2 h=(p-uEye)+r.xy/max(r.z,.2)*900.; h/=uView.x*.5; float s=.04+rough*.9; float a=0.;
  vec2 q=vec2(h.x+h.y*.55,h.y);
  a+=smoothstep(-.95-s,-.95+s,q.x)*(1.-smoothstep(-.45-s,-.45+s,q.x))*.9;
  a+=smoothstep(.12-s,.12+s,q.x)*(1.-smoothstep(.42-s,.42+s,q.x))*.65;
  a+=smoothstep(1.10-s,1.10+s,q.x)*(1.-smoothstep(1.8-s,1.8+s,q.x))*.8;
  return tint*a*smoothstep(-1.5,-.3,-q.y+.6); }
float relief(vec2 p){ return textureLod(uText,p/uDoc,2.6).r; }
vec3 inkOn(vec3 base, vec2 p, Page g, float keep){
  float sy=p.y-uBarS.x*(p.x-uView.x*.5); vec2 ru=vec2((sy)/uDoc.y,.25); vec4 r=texture(uRows,ru); ivec2 rs=textureSize(uRows,0); float ry=clamp(ru.x*float(rs.x)-.5,0.,float(rs.x-1)); int ri=clamp(int(floor(ry)),0,rs.x-2); vec4 e=mix(texelFetch(uRows,ivec2(ri,1),0),texelFetch(uRows,ivec2(min(ri+1,rs.x-1),1),0),fract(ry)); if(e.y<.5) e=texelFetch(uRows,ivec2(ri+1,1),0);
  if(r.x+r.y<.004) return base;
  float wob=(nz(vec2(p.y*.4,p.y),180.)-.5)*5.; float inx=smoothstep(e.x-1.,e.x+1.,p.x+wob)*(1.-smoothstep(e.y-1.,e.y+1.,p.x+wob)); if(inx<=0.) return base;
  vec4 a=N4(p,420.), b=N4(p*vec2(1.,.035),150.), c=N4(p*vec2(1.,.05),46.);
  float t=clamp(g.t/.72,0.,1.); float rough=(a.b-.5)*.0;
  float open=(1.-keep)*t;
  float streak=b.r*.55+c.r*.45, n1=min(r.x,1.), n2=clamp(r.x-1.,0.,1.);
  // height of the wet film: streaks of the blade, a raised rim around every letter, slow orange peel
  float d=1.6; float hx=relief(p+vec2(d,0.))-relief(p-vec2(d,0.)), hy=relief(p+vec2(0.,d))-relief(p-vec2(0.,d));
  float sx=texture(uNoise,(p+vec2(.8,0.))*vec2(1.,.035)/150.).r-texture(uNoise,(p-vec2(.8,0.))*vec2(1.,.035)/150.).r;
  vec2 peel=vec2(nz(p+vec2(3.,0.),300.)-nz(p-vec2(3.,0.),300.),nz(p+vec2(0.,3.),300.)-nz(p-vec2(0.,3.),300.));
  float wet=exp(-r.z*.16); vec3 n=normalize(vec3(vec2(hx,hy)*.50*(1.-keep)+vec2(sx*.22,0.)+peel*.035+.9*vec2(nz(p+vec2(6.,0.),1900.)-nz(p-vec2(6.,0.),1900.),nz(p+vec2(0.,6.),1900.)-nz(p-vec2(0.,6.),1900.)),1.));
  float gl=mix(.26,.07,wet);
  vec3 spec=softbox(p,n,gl,vec3(1.,.95,.88));
  vec3 T=vec3(.905,.155,.045); float dens=(1.38+.26*streak+.22*(a.g-.5))*(1.+.34*n2);
  vec3 under=mix(vec3(.79,.755,.68),L(g.pc),keep);                       // paper, or the printed picture
  vec3 red=under*pow(T,vec3(dens*mix(1.,.92,keep)));
  float pin=smoothstep(.90,.985,N4(p,173.).b*.62+N4(p+40.,61.).a*.55)*(1.-.7*n2); red=mix(red,vec3(.80,.42,.26),pin*.55*(1.-keep));
  float rim=clamp((relief(p)-.02)*3.,0.,1.)*(1.-open); red*=1.-.22*rim*(1.-keep);
  red+=spec*vec3(1.,.66,.50)*(.045+.075*wet)*(.15+1.7*streak*streak);
  vec3 B=L(base); float m=inx*n1;
  B=mix(B,mix(red,L(vec3(1.,.988,.962))*(.97+.03*a.a),open),m);
  float k=r.y*inx; vec3 blk=vec3(.0042,.0044,.0043)+spec*vec3(.9,.95,1.)*(.05*wet*(.4+.9*streak)); blk+=vec3(.006,.0008,0.)*rim*wet;
  B=mix(B,keep>.5?L(g.pc):mix(mix(blk,L(FG),open),L(base),uInk.w),k);
  return G(B); }

// the tool: pine bar, rubber blade, a roll of ink. q = distance from the blade, positive in front
float lump(float x,float a){ float m=a+uBar2.x; x/=34.*uBarS.y; float l=.50*sin(x*.83+1.2*sin(m+x*.31)+1.)+.30*sin(x*1.93+1.7*sin(m+x*.47+1.)+2.)+.20*sin(x*3.7-1.3*sin(m*2.+x*.3)+4.);
  float f1=sin(.5*m+.55*sin(x*.52)+.22*sin(x*1.9+1.)), f2=sin(.5*m+1.9+.5*sin(x*.71+2.)+.2*sin(x*2.3));
  float fold=exp(-f1*f1/.012)*(.5+.5*sin(x*.9+2.))+.8*exp(-f2*f2/.02)*(.5+.5*sin(x*.63)); return 1.+.20*l+.05*sin(m*2.+x*.6)-.15*fold; }
vec3 studio(vec3 n,vec3 tint){ vec3 r=reflect(vec3(0,0,-1.),n); float a=smoothstep(.15,.35,r.y*-1.+.15*r.x)*(1.-smoothstep(.62,.80,r.y*-1.))*step(0.,r.z+.3); float b=smoothstep(.55,.7,r.y)*(1.-smoothstep(.85,.95,r.y)); return tint*(a*.95+b*.25); }
vec4 tool(vec2 p, out float shade){ shade=1.; if(uBar2.w<.5) return vec4(0);
  float s=uBarS.y, y=(p.y-uBar.x-uBarS.x*(p.x-uView.x*.5))*uBar.w, x=p.x; float R=10.5*s*uBarS.z; // y: in front of the blade positive
  float ends=min(x-uBar.y,uBar.z-x); float lift=uBarS.w;
  float sh=0.; { float yy=y*uBar.w-4.*s-16.*lift; float side=smoothstep(-26.*s-20.*lift,8.*s,ends);  // soft shadow, lamp is above the page
    sh=side*(smoothstep(-62.*s-24.*lift,-26.*s,y-10.*s*uBar.w-22.*lift)*(1.-smoothstep(8.*s,(46.+40.*lift)*s,y-10.*s*uBar.w-22.*lift))); shade=1.-.62*sh*(1.-.4*lift); }
  if(ends<-R||y<-52.*s||y>34.*s) return vec4(0);
  vec4 c=vec4(0);
  // wood: lies behind the blade
  float w0=-47.*s, w1=-9.*s; float we=min(ends,1e3);
  if(y>w0-1.&&y<w1+1.){ float h=(y-w0)/(w1-w0), e=smoothstep(0.,1.4,y-w0)*smoothstep(0.,1.4,w1-y)*smoothstep(-.7,.7,we);
    vec2 g=vec2(x*.55,y*4.)/s; vec4 a=N4(g,260.), b=N4(vec2(x*.9,y*26.)/s,170.), f=N4(vec2(x*2.2,y*60.)/s,90.);
    vec3 wood=mix(vec3(.30,.135,.046),vec3(.62,.345,.142),smoothstep(.2,.85,a.g+.25*(a.r-.5)))*(.60+.34*b.r+.24*f.r); wood*=1.-.4*smoothstep(.74,.86,f.g);
    float st=smoothstep(.655,.70,N4(vec2(x*.8+y*.3,y*2.2)/s+70.,1730.).g*.55+.28*N4(vec2(x,y*2.)/s,211.).g+.17*N4(vec2(x,y*2.)/s,83.).g+.14*(h-.5)+.07*sin(x*.0041+2.)); wood=mix(wood,vec3(.50,.035,.012),st*.75*(1.-uBar2.y*.0));
    float up=uBar.w>0.?h:1.-h;                                    // lamp from above: top edge bright, lower edge falls away
    float rnd=smoothstep(0.,.16,up)*(1.-smoothstep(.70,1.,up)); float shd=mix(.34,1.12,rnd)+.35*exp(-pow((up-.15)/.05,2.));
    wood*=shd; wood+=vec3(1.,.93,.82)*.05*exp(-pow((up-.20)/.09,2.));
    c=mix(c,vec4(wood,1.),e); }
  // rubber
  { float e=smoothstep(w1-1.,w1+.5,y)*(1.-smoothstep(1.*s,2.5*s,y))*smoothstep(-.7,.7,ends); float h=(y-w1)/(-w1); vec3 ru=vec3(.0085,.009,.010)+vec3(.05)*exp(-pow((h-.25)/.09,2.)); c=mix(c,vec4(ru,1.),e); }
  // roll of ink
  { float yc=R*.95, r0=R; float cap=clamp(ends/(R*1.6),0.,1.); cap=sqrt(1.-pow(1.-cap,2.)); float yy=(y-yc)/(r0*max(cap,.02));
    float a0=asin(clamp(yy,-1.,1.)); float rr=lump(x,a0); float q=yy/rr; float al=(1.-smoothstep(1.-1.6/(r0*rr),1.,abs(q)))*step(.01,cap);
    if(al>0.){ float a=asin(clamp(q,-1.,1.)); float e=.02; float la=lump(x,a), lx=(lump(x+2.,a)-la)/2.*r0*.95, ly=(lump(x,a+.06)-la)/.06;
      vec3 n=normalize(vec3(-lx*1.0, sin(a)-ly*cos(a)*.9, cos(a)+ly*sin(a)*.5)); n.y*=uBar.w; // back to page axes, y down
      vec3 dif=vec3(.56,.045,.016); dif=mix(dif,vec3(.0075,.0078,.0088),uBar2.y);
      float lam=clamp(dot(n,normalize(vec3(-.35,-.75,.62))),0.,1.); vec3 ink=dif*(.22+1.05*lam); vec3 m=vec3(n.x,n.y,n.z);
      ink+=studio(m,vec3(1.,.95,.9))*mix(.30,.17,uBar2.y)*(.25+.75*pow(1.-max(n.z,0.),1.2)+.2); ink+=dif*vec3(1.,.5,.3)*.35*pow(1.-max(n.z,0.),3.);
      c=mix(c,vec4(ink,1.),al); } }
  c.rgb=G(c.rgb/max(c.a,1e-4)); return c; }

// ---------- water
vec3 lightAt(float side, float row){ float n=uSea.y; vec2 k=vec2(n,0.); float a=(row+.5)/32.; return mix(texture(uLight,vec2(n,a)).rgb,texture(uLight,vec2(n,a+.5)).rgb,side); }
vec3 skyCol(vec2 p, float side, float hor){ float v=(p.y-uSeaF.y)/(hor-uSeaF.y); float far=max(-v,0.); v=clamp(v,0.,1.); vec3 c=lightAt(side,clamp(v*8.-.5,0.,7.));
  float h=(hor-p.y)/(uSeaF.w*1.9); vec2 u=vec2((p.x-uSeaF.x)/(uSeaF.z*1.25),1.-h); u=abs(fract(u*.5+.25)*2.-1.); u=clamp(u,.012,.988); vec3 d=texture(uSky,vec2(u.x,u.y*.8889)).rgb*2.;
  float rd=rectD(p,uSeaF); float det=smoothstep(0.,90.*uK,rd); c*=mix(vec3(1.),d,det); return c*(1.-.28*smoothstep(0.,1.6,far))*(1.-.16*smoothstep(60.,500.,rd)); }
float caus(vec2 p){ float t=uTime*.022; vec2 w=vec2(nz(p+uTime*9.,520.),nz(p.yx-uTime*7.,610.))*34.; float a=texture(uCaus,(p+w)/vec2(330.,300.)/uK+vec2(t,t*.6)).r, b=texture(uCaus,(p.yx*vec2(1.,-1.)-w)/vec2(410.,370.)/uK+vec2(-t*.8,t)).r; return min(a,b)*1.1+.5*a*b; }
vec3 paperCol(vec2 p, float lit, float sh, float warm){ vec4 a=N4(p,256.), b=N4(p,900.); vec3 hi=vec3(.882,.812,.716), lo=vec3(.262,.262,.248), wm=vec3(.49,.355,.27); lo=mix(lo,wm,warm);
  float l=lit*(1.-sh); vec3 c=mix(lo,hi,l); return c*(.955+.055*a.a+.05*(b.g-.5)); }

// at rest the sea already hangs over the edge of its picture
uniform float uLeak;
float gs(float x,float c,float w){ x=(x-c)/w; return exp(-x*x); }
vec3 leak(vec2 p, vec3 col){ float rd=rectD(p,uSeaF); if(rd<-3.||p.y<uSeaF.y||p.y>uSeaF.y+uSeaF.w+900.*uK||p.x<uSeaF.x-30.||p.x>uSeaF.x+uSeaF.z+30.) return col;
  float k=uK, side=p.x<uSeaF.x+uSeaF.z*.5?0.:1., ln=mix(uSea2.x,uSea2.y,smoothstep(uSeaF.x,uSeaF.x+uSeaF.z,p.x)), bot=uSeaF.y+uSeaF.w, x=(p.x-uSeaF.x)/k, w=uSeaF.z/k, y=(p.y-bot)/k;
  float ph=fract(uTime/5.2), gr=smoothstep(0.,.80,ph)*(1.-step(.80,ph)), c0=w*.68;
  float e; if(y>-1.){ float corner=smoothstep(-9.,10.,min(x+9.,w+9.-x)); e=5.+1.5*sin(x*.021+uTime*.4)+1.2*sin(x*.047-uTime*.3)+13.*gs(x,w*.115,17.)+7.*gs(x,w*.15,24.)+9.*gs(x,w*.43,21.)+17.*gs(x,w*.905,15.)+6.*gs(x,w*.88,30.)+22.*gr*gs(x,c0,10.+5.*(1.-gr))+5.*gs(x,c0,34.); e*=corner; }
  else e=(4.+1.8*sin(p.y*.045/k+side*2.+uTime*.35)+5.*smoothstep(70.,0.,-y))*smoothstep(ln-4.,ln+40.*k,p.y);
  e*=k*uLeak; float d=y>-1.&&x>-1.&&x<w+1.?p.y-bot:rd;
  // one drop lets go and falls down the page
  float ft=(ph-.80)*5.2; if(ft>0.&&uLeak>.9){ vec2 q=vec2(x-c0,y-14.-620.*ft*ft-20.*ft)/vec2(4.6,6.4+6.*min(ft*3.,1.)); float r=length(q); vec3 dp=lightAt(1.,12.); vec3 c=dp*(.7+.5*r*r)+vec3(.02,.05,.05)+vec3(.75,.86,.88)*smoothstep(.5,.1,length(q-vec2(-.3,-.35)))*.8; col=mix(col,c,1.-smoothstep(.82,1.,r)); }
  if(e<.6) return col; col*=1.-.50*smoothstep(e+8.*k,e-3.*k,d-5.*k)*step(0.,rd);
  float a=smoothstep(e,e-1.,d)*step(0.,rd); if(a<=0.) return col; float h=clamp(d/e,0.,1.), fat=smoothstep(5.,18.,e/k);
  vec3 dp=lightAt(side,14.); vec3 c=dp*(.92+.35*h*h)+vec3(0.,.03,.035)*h; c*=1.-.35*smoothstep(.72,1.,h); c+=vec3(.62,.74,.76)*gs(h,.62,.10)*(.10+.42*fat)*smoothstep(.2,.8,nz(vec2(p.x+p.y+uTime*9.,3.),90.)); return mix(col,c,a); }

// ---------- Twelve: grain of a pencil line, streaming out of the picture, settles as dust on a warehouse floor
uniform vec4 uDuF, uDu, uDu2; uniform vec4 uDuM[3];                // frame ; on, distance flown, speed, film second ; front, settled, leave, - ; clean squares: x y angle half size
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*97.); }
vec3 grain(vec2 p, vec3 bg, float warm, float fade){ vec2 v=p-(uDuF.xy+uDuF.zw*vec2(.5,.48)); float r=length(v)+1., a=atan(v.y,v.x); vec3 c=bg; float S=uDu.z;
  for(int k=0;k<2;k++){ float n=k==0?104.:226.; float u=(a/6.2831853+.5)*n, w=log(r)*n/6.2831853-uDu.y*n*(k==0?1.:.82)*.16; float st=clamp(abs(S)*(k==0?1.5:2.1),0.,3.2);
    for(int j=-2;j<=2;j++){ float row=floor(w)+float(j); float sh=mod(row,2.)*.5; float cu=floor(u+sh); vec2 id=vec2(mod(cu,n),row); float q=h1(id+float(k)*17.), q2=h1(id+91.); vec2 d=vec2(u+sh-cu-.5-(q-.5)*.34, w-row-.5-(q2-.5)*.3); d.y=max(abs(d.y)-st,0.);
      float R=(k==0?.27:.17)*(.55+.75*q2); float m=(1.-smoothstep(R*.72,R*1.08,length(d)))/(1.+st*.9); m*=step(.24,q)*fade*(k==0?1.:.75);
      vec3 g1=mix(vec3(.34,.40,.37),vec3(.78,.86,.80),q*q2+.25); vec3 g2=q<.22?vec3(.30,.37,.46):q<.5?vec3(.80,.66,.50):q<.62?vec3(.78,.43,.19):q<.8?vec3(.52,.40,.31):vec3(.87,.79,.68);
      c=mix(c,mix(g1,g2,warm),clamp(m*(k==0?.95:.8),0.,1.)); } }
  return c; }
uniform sampler2D uFloor, uGlass;
float sunFloor(vec2 p){ vec2 q=(p-uDuF.xy)/uK; float d=q.y+q.x*.335; float j=(nz(p,900.)-.5)*16.; d+=j; float a=smoothstep(-470.,-420.,d)*(1.-smoothstep(-170.,-135.,d)); a+=smoothstep(40.,80.,d)*(1.-smoothstep(610.,690.,d)); a+=smoothstep(900.,960.,d)*(1.-smoothstep(1420.,1520.,d)); a+=smoothstep(1700.,1780.,d); return clamp(a,0.,1.); }
vec3 floorCol(vec2 p, out float sun){ sun=sunFloor(p); vec4 a=N4(p,1300.*uK), c=N4(p,210.*uK), d=N4(p,9.*uK);  // real floor from the film, laid twice so that it does not repeat
  float l=max(0.,log2(1./(uK*uDpr))); vec2 q=p/(1024.*uK); vec3 A=textureLod(uFloor,q,l).rgb, B=textureLod(uFloor,vec2(-q.y,q.x)*vec2(1.,1.)*.0+q.xy*vec2(-1.,-1.)+vec2(.37,.61),l).rgb; vec3 col=mix(A,B,smoothstep(.44,.56,a.g+.25*(c.r-.5)));
  float la=dot(col,vec3(.3,.5,.2)); col=vec3(.325,.262,.232)+(col-vec3(.335,.262,.225))*1.3; col=mix(col,vec3(la*1.05),.18)*(.88+.24*d.b); col*=.84+.32*smoothstep(.25,.75,a.b); vec2 qq=p/uK; vec2 j=abs(fract((qq+vec2(qq.y*.06,qq.x*.02)-vec2(210.,90.))/vec2(840.,560.))-.5)*vec2(840.,560.); col*=1.-.5*(1.-smoothstep(.5,1.9,min(420.-j.x,280.-j.y)));
  col*=mix(vec3(.36,.42,.56),vec3(1.24,1.10,1.01),sun); return col; }
vec3 dustWorld(vec2 p, vec2 pc, vec3 dry, Page g, float t, bool own){
  float rd=rectD(p,uDuF), T=uDu.w; float ang=nz(vec2(atan(p.y-uDuF.y-uDuF.w*.5,p.x-uDuF.x-uDuF.z*.5)*90.,T*30.),130.);
  float cov=1.-smoothstep(-90.*uK,30.*uK,rd-uDu2.x*(1.+.35*(ang-.5))); if(cov<=0.) return dry;
  float warm=smoothstep(.35,.65,(T-1.28)*1.9+.55*(ang-.5)+.22); vec3 bg=mix(vec3(.050,.060,.056)*(1.+.9*ang),mix(vec3(.17,.115,.085),vec3(.44,.315,.21),smoothstep(.25,.75,nz(p,260.*uK)))*(.72+.56*N4(p/(1.+rd/uK*.002),17.*uK).b),warm);
  float s=uDu2.y; float gone=smoothstep(0.,.55,s); vec3 gr=grain(p,bg,warm,1.);
  float sun; vec3 fl=floorCol(p,sun);
  // dust: thin haze in drifts, thick and bright around the clean squares
  float dd=0.; vec3 dc=vec3(0); vec3 lit=mix(vec3(.40,.46,.60),vec3(1.16,1.05,.96),sun);
  for(int i=0;i<3;i++){ vec4 m=uDuM[i]; vec2 q=p-m.xy; float c=cos(m.z), z=sin(m.z); q=vec2(c*q.x+z*q.y,c*q.y-z*q.x)/(m.w/80.); if(abs(q.x)>166.||abs(q.y)>184.) continue;
    vec4 k=textureLod(uGlass,(vec2(168.+340.*float(i),588.+186.)+q)/vec2(1020.,960.),max(0.,log2(80./(m.w*uDpr)))); float a=k.a*smoothstep(0.,1.,s*2.2-.9*N4(p,26.*uK).b-.1); vec3 kc=k.rgb*lit*(.94+.12*N4(p,7.*uK).b); fl=mix(fl,kc,a); if(a>dd){ dd=a; dc=kc; } }
  vec3 c=mix(gr,fl,smoothstep(.0,1.,s*1.35-.35*N4(p,210.*uK).g));
  // stray dust still in the air while the film slows down
  float air=(1.-s)*s*4.; if(air>.02) c=mix(c,grain(p,c,1.,1.),air*.5);
  if(g.pm>0.&&!own){ vec3 pc2=g.pc*mix(vec3(.50,.54,.66),vec3(1.06,.98,.90),sun); c=mix(mix(g.pc,gr,.55*(1.-gone)*.6),pc2,s); }
  else { float wear=smoothstep(.30,.42,N4(p,17.*uK).b*.55+N4(p,70.*uK).g*.45); vec3 pt=FG*mix(vec3(1.),mix(vec3(.90,.92,1.),vec3(1.05,1.,.95),sun),s)*(1.-.10*(1.-wear)*s); c*=1.-.62*(1.-.72*s)*smoothstep(.03,.22,textureLod(uText,p/uDoc,log2(max(uDpr*uK*18.,1.))).r)*(1.-t); c=mix(c,c*.55,smoothstep(.05,.9,textureLod(uText,(p-vec2(1.5,1.5)*uK)/uDoc,1.5).r)*(1.-t)*.7); c=mix(c,pt,t); }
  return mix(dry,c,cov); }

// ---------- Up one dollar: a wall of rock, one line, glass that climbs and a light that sinks
uniform vec4 uGlF, uGl, uGl2, uBall; uniform vec4 uBlk[6]; uniform sampler2D uRock;   // frame ; on, line length, light of the wall, leave ; ball colour, thread start, - ; ball x y r on ; bars: x y width light (negative: tall)
vec2 lineY(float x){ float a=uGlF.x+uGlF.z*.60, b=.33*uGlF.z, e=exp(-(x-a)/b); float y=uGlF.y+uGlF.w*(.47+.53*e); return vec2(y,-uGlF.w*.53*e/b); }
vec4 bar(vec2 p, vec4 k){ vec2 at=vec2(795./1020.,585./960.); vec2 c=at*(k.z<0.?vec2(.776,.50):vec2(.255,.265)), s=at*(k.z<0.?vec2(.235,.495):vec2(.25,.27)); float w=abs(k.z); vec2 asp=k.z<0.?vec2(1.,1.55):vec2(1.,.795); vec2 q=(p-k.xy)/(w*asp); if(abs(q.x)>.5||abs(q.y)>.5) return vec4(0); return textureLod(uGlass,c+q*2.*s*vec2(.98,.98),max(0.,log2(375./(w*uDpr))-.3)); }
vec3 glassWorld(vec2 p, vec3 dry, Page g, float t, bool own, float refr){
  float rd=rectD(p,uGlF); float cov=1.-smoothstep(-160.*uK,60.*uK,rd-uGl.x*(length(uView)+500.*uK)-200.*uK*(nz(p,500.*uK)-.5)); if(cov<=0.) return dry;
  vec3 r=textureLod(uRock,p/(560.*uK),max(0.,log2(768./(560.*uK*uDpr)))).rgb; vec3 n=vec3(r.rg*2.-1.,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy))); float ao=.35+.9*r.b; vec3 r2=textureLod(uRock,p.yx/(1900.*uK)+.3,0.).rgb; n=normalize(n+vec3((r2.rg*2.-1.)*.35,0.));
  vec2 ly=lineY(p.x); float sg=(p.y-ly.x)/sqrt(1.+ly.y*ly.y); float loss=smoothstep(-.8,.8,sg);
  vec3 key=normalize(vec3(-.62,-.58,.42)); float kd=max(dot(n,key),0.); vec3 wall=vec3(.034,.078,.072)*(.20+2.0*kd)*ao; vec2 far=(p-uScroll)/uView; wall*=mix(1.,.30,smoothstep(.45,1.15,far.x*.8+.5*(1.-far.y)))*uGl.z;
  // faint lines of other prices on the rock
  vec3 red=mix(vec3(.060,.0085,.0055),vec3(.014,.0022,.0024),smoothstep(0.,520.*uK,sg))*(.9+.2*N4(p,90.*uK).b); vec3 flat3=vec3(0,0,1.); float im=g.pm>0.?1.:0.; vec3 nn=mix(n,flat3,max(loss,im)); vec3 alb=mix(vec3(.16,.27,.25)*ao,vec3(.20,.035,.03),loss); if(im>.5) alb=vec3(.16);
  vec3 c=mix(wall,red,loss);
  for(int i=0;i<6;i++){ vec4 k=uBlk[i]; if(abs(k.w)<.01) continue; vec3 l=vec3(k.xy-p,70.*uK); float d2=dot(l,l); float R=120.*uK; c+=alb*vec3(.10,1.,.42)*k.w*1.45*max(dot(nn,normalize(l)),0.)*R*R/(d2+R*R*.6); }
  if(uBall.w>0.){ vec3 l=vec3(uBall.xy-p,62.*uK); float d2=dot(l,l), R=230.*uK; vec3 bc=mix(vec3(.16,1.,.46),vec3(1.,.13,.08),uGl2.x); c+=(alb*max(dot(nn,normalize(l)),0.)*2.6+vec3(.012))*bc*uBall.w*.55*R*R/(d2+R*R*.35); }
  // glow of the line on both sides, then the line
  float ext=uGl.y; float dx=max(uGlF.x+uGlF.z*.60-p.x,p.x-uGlF.x-uGlF.z); float on=1.-smoothstep(ext-90.*uK,ext,max(dx,0.)+.6*max(p.y-uGlF.y-uGlF.w,0.)); float near=smoothstep(260.*uK,0.,rd); on*=1.-.88*smoothstep(.02,.20,textureLod(uText,p/uDoc,log2(max(uDpr*uK*9.,1.))).r); float w=mix(2.1,8.5,near*near)*uK, bl=mix(.9,5.,near*near)*uK;
  c+=vec3(1.,.55,.30)*(.10*exp(-abs(sg)/(16.*uK))+.045*exp(-abs(sg)/(70.*uK)))*on*mix(.7,1.,loss);
  // text and pictures stand in front of the wall and take its light
  vec3 add=max(c-mix(wall,red,loss),0.);
  if(g.pm>0.&&!own) c=L(g.pc)*(.34*uGl.z+.10)+L(g.pc)*add*7.;
  else { float sh=textureLod(uText,(p-vec2(3.,4.)*uK)/uDoc,2.2).r; c*=1.-.75*sh*(1.-t); c=mix(c,L(FG)*.97+add*.35,t); }
  c=mix(c,vec3(1.,.80,.55)*1.05,(1.-smoothstep(w-bl,w+bl,abs(sg)))*on*(own?0.:1.)*(1.-.75*t)*(g.pm>0.?.0:1.));
  return mix(dry,G(c),cov); }
vec3 glassThings(vec2 p, vec3 col){ // thread, ball, bars
  if(uBall.w>0.){ vec3 bc=mix(vec3(.62,1.,.74),vec3(1.,.70,.60),uGl2.x), gc=mix(vec3(.10,.9,.38),vec3(1.,.10,.06),uGl2.x); vec2 a=uGl2.yz, b=uBall.xy-a; float h=clamp(dot(p-a,b)/max(dot(b,b),1.),0.,1.); float d=length(p-a-b*h-vec2(0.,1.)*sin(h*3.14159)*9.*uK*(1.-uGl2.w)); float w=.95*uK; col=mix(col,mix(vec3(1.,.86,.62),bc,h),(1.-smoothstep(w-.6,w+.7,d))*.9*uBall.w);
    float r=length(p-uBall.xy), R=uBall.z; col+=gc*(.30*exp(-max(r-R,0.)/(R*1.3)))*uBall.w*step(R-1.,r); vec2 q=(p-uBall.xy)/R; vec3 s=mix(bc*1.04,bc*.80,smoothstep(.2,1.,length(q-vec2(-.18,-.22)))); col=mix(col,s,(1.-smoothstep(R-.9,R+.5,r))*clamp(uBall.w*2.,0.,1.)); }
  for(int i=0;i<6;i++){ vec4 k=uBlk[i]; if(abs(k.w)<.01) continue; vec2 q=p-k.xy; float w=abs(k.z); float r=length(q)/w; if(r<2.2){ col+=vec3(.05,.55,.24)*exp(-r*r*3.2)*.38*k.w; } vec4 s=bar(p,k); if(s.a>0.){ float l=dot(s.rgb,vec3(.3,.5,.2)); vec3 body=col*vec3(.22,.62,.36)*(.55); col=mix(col,body+s.rgb*mix(.42,1.06,k.w),s.a); } }
  return col; }
vec2 glassBend(vec2 p){ vec2 o=vec2(0); for(int i=0;i<6;i++){ vec4 k=uBlk[i]; if(abs(k.w)<.01) continue; float w=abs(k.z); vec2 q=(p-k.xy)/(w*(k.z<0.?vec2(.82,1.2):vec2(.9,.58))*.5); if(abs(q.x)<1.&&abs(q.y)<1.){ o-=(p-k.xy)*.38*smoothstep(1.,.6,max(abs(q.x),abs(q.y))); } } return o; }

// ---------- five ways to draw this page
uniform vec4 uFvF, uFv; uniform vec4 uFs[5]; uniform vec4 uCar[3]; uniform vec4 uCar2[3];      // frame ; on, sun drift, ground line, cartons on ; strips: left right top bottom ; cartons: x y angle half width ; half height, squeeze, lift, kind
const vec3 INK5=vec3(.082,.135,.160), CREAM=vec3(.953,.930,.870), KRAFT=vec3(.770,.610,.425), NAVY=vec3(.085,.150,.185);
float dotS(vec2 p, float s, float v){ p=mat2(.866,.5,-.5,.866)*p; vec2 q=(fract(p/s)-.5)*s; return 1.-smoothstep(-.7,.7,length(q)-s*.72*sqrt(clamp(v,0.,1.))); }
float leaves(vec2 p){ float a=0.; for(int i=0;i<4;i++){ float f=float(i); vec2 c=vec2(uView.x*(.62+.13*f),uView.y*(.10+.06*sin(f*2.))); vec2 q=p-uScroll-c; float an=.5+.55*f+.06*sin(uTime*.7+f); q=mat2(cos(an),sin(an),-sin(an),cos(an))*q/uK; float w=smoothstep(-260.,0.,q.x)*smoothstep(150.,20.,q.x); a=max(a,w*(1.-smoothstep(12.,58.,abs(q.y+.0009*q.x*q.x)))); } return a; }
float panes(vec2 p){ vec2 q=(p-uScroll-vec2(uView.x*.52+uFv.y*40.*uK,uView.y*.40))/uK; q=vec2(q.x+q.y*.42,q.y-q.x*.16); vec2 c=vec2(230.,250.); vec2 f=abs(fract(q/c)-.5)*c; float bars=smoothstep(4.,17.,min(c.x*.5-f.x,c.y*.5-f.y)); vec2 o=smoothstep(vec2(-c.x*1.02,-c.y*1.02)-10.,vec2(-c.x*1.02,-c.y*1.02)+14.,q)*(1.-smoothstep(vec2(c.x*2.,c.y*2.)-14.,vec2(c.x*2.,c.y*2.)+10.,q)); return bars*o.x*o.y; }
int stripAt(vec2 p){ for(int i=0;i<5;i++){ vec4 s=uFs[i]; if(p.x>=s.x&&p.x<s.y&&p.y>=s.z&&p.y<s.w) return i; } return -1; }
vec3 picFive(vec2 p, Page g, float lay, float lod, int s, float lit){ vec3 c=g.pc; float l=dot(c,vec3(.3,.55,.15));
  if(s==0){ vec2 e=vec2(1.1,0.)/vec2(textureSize(uPics,0).xy)*exp2(lod)*1.3; float a=dot(textureLod(uPics,vec3(g.puv+e.xy,lay),lod+.6).rgb-textureLod(uPics,vec3(g.puv-e.xy,lay),lod+.6).rgb,vec3(.33)), b=dot(textureLod(uPics,vec3(g.puv+e.yx,lay),lod+.6).rgb-textureLod(uPics,vec3(g.puv-e.yx,lay),lod+.6).rgb,vec3(.33)); float ed=smoothstep(.035,.16,length(vec2(a,b))); float h=abs(fract((p.x+p.y)/(6.5*uK))-.5)*6.5*uK; float ha=(1.-smoothstep(.35,1.1,h))*smoothstep(.42,.16,l)*.55; return mix(CREAM*.985,INK5,max(ed,ha)); }
  if(s==1){ float v=1.-smoothstep(.02,.92,l); float d=dotS(p,5.2*uK,v); vec3 hue=mix(CREAM,KRAFT,smoothstep(.10,.40,c.r-c.b)); return mix(hue,NAVY,d); }
  if(s==2){ float q=floor(l*5.+.5)/5.; vec3 h=c/max(l,.04); return mix(mix(vec3(.20,.21,.20),CREAM,q)*mix(vec3(1.),clamp(h,.4,1.7),.62),c,.18)*(.96+.06*N4(p,22.*uK).b); }
  if(s==3) return c*mix(vec3(.62,.62,.61),vec3(1.10,1.05,.93),lit);
  return c*mix(vec3(.70,.60,.50),vec3(1.06,1.0,.92),lit); }
float erode(vec2 p){ return textureLod(uText,p/uDoc,log2(max(uDpr*uK*5.,1.))).r; }
// one way: the sheet, its light, the text on it
vec3 way(int s, vec2 p, vec2 raw, Page g, float t, bool own, vec3 pc, out float lit){ lit=1.; vec3 c; float y=p.y-uScroll.y, gy=uFv.z; vec4 st=uFs[s]; vec2 uv=(p-st.xz)/(st.yw-st.xz); float fine=N4(p,42.*uK).b, big=.22+.78*smoothstep(.16,.42,textureLod(uText,p/uDoc,log2(max(uDpr*uK*22.,1.))).r);
  if(s==0){ c=CREAM*(.985+.02*fine); float gl=1.-smoothstep(.5,1.3,abs(p.y-gy)); c=mix(c,INK5,gl*.9); // ground line
    float in2=smoothstep(.62,.86,erode(p)); float h=abs(fract((p.x-p.y)/(5.2*uK))-.5)*5.2*uK; float fillv=mix(1.,(1.-smoothstep(1.0,1.9,h))*.92,in2); c=mix(c,INK5,t*fillv); }
  else if(s==1){ c=NAVY*(.95+.10*N4(p*vec2(1.,14.),300.*uK).r); vec2 q=p-uScroll; float v=smoothstep(uView.y*.55,0.,q.y+.35*(st.y-p.x))*.72; float nt=1.-smoothstep(.02,.12,textureLod(uText,p/uDoc,log2(max(uDpr*uK*26.,1.))).r); c=mix(c,CREAM,dotS(p,9.5*uK,v*v*mix(.10,1.,nt))*.95*mix(.55,1.,nt)); float v2=smoothstep(gy-30.*uK,gy+190.*uK,p.y); c=mix(c,CREAM,dotS(p,9.5*uK,v2*1.5)*step(.02,v2));
    float sh=texture(uText,(p-vec2(3.2,3.2)*uK)/uDoc).r; c=mix(c,vec3(.045,.085,.108),max(sh,textureLod(uText,p/uDoc,log2(7.*uDpr)).r*1.3)*(1.-t)); c=mix(c,CREAM,t); }
  else if(s==2){ float w=panes(p*vec2(1.,1.)+vec2(0.,0.)); vec2 u=vec2(nz(p,23.*uK),fine); c=vec3(.865,.800,.712)*(.94+.05*u.x+.05*u.y); float e=N4(p+vec2(-1.2,-1.2),30.*uK).b-N4(p,30.*uK).b; c*=1.+.11*e; lit=.5+.5*smoothstep(.3,.7,nz(vec2(p.x*.9+p.y*.5,uTime*3.),520.*uK)); c*=mix(.93,1.05,lit); if(p.y>gy){ c=mix(c,vec3(.77,.66,.52)*(.95+.08*fine),.85); c*=.80+.20*smoothstep(0.,7.*uK,p.y-gy); }
    float sh=textureLod(uText,(p-vec2(2.6,3.4)*uK)/uDoc,2.0).r; c*=1.-.46*sh*big*(1.-t); float ed=clamp(texture(uText,(p+vec2(.9,1.1))/uDoc).r-t,-1.,1.); c=mix(c,INK5*(1.+.35*fine)+.10*max(-ed,0.),t); }
  else if(s==3){ lit=panes(p); vec3 w=mix(vec3(.575,.560,.520),vec3(.945,.915,.800),lit); if(p.y>gy) w*=mix(.90,1.,smoothstep(0.,120.*uK,p.y-gy)); c=w*(.985+.03*fine); float sh=textureLod(uText,(p-vec2(5.,6.)*uK)/uDoc,2.6).r; c*=1.-.40*sh*big*lit*(1.-t); c=mix(c,INK5*.8,t); }
  else { float lf=leaves(p); lit=1.-lf*.75; float gr=clamp((p.x-uScroll.x)/uView.x*.5+(1.-y/uView.y)*.5,0.,1.); c=mix(vec3(.93,.795,.625),vec3(.995,.915,.775),gr); vec4 pl=N4(p,520.*uK); c*=.955+.07*pl.g+.02*fine; c*=mix(vec3(.70,.60,.50),vec3(1.),lit); if(p.y>gy) c*=mix(vec3(.86,.80,.74),vec3(1.),smoothstep(0.,160.*uK,p.y-gy)); float sh=textureLod(uText,(p-vec2(4.,5.5)*uK)/uDoc,2.9).r*.7+textureLod(uText,(p-vec2(1.6,2.2)*uK)/uDoc,1.4).r*.3; c*=1.-.44*sh*big*(1.-t); c=mix(c,INK5*vec3(1.05,1.,.95),t); }
  if(g.pm>0.&&!own) c=pc;
  return c; }
float boxD(vec2 q, vec2 h){ q=abs(q)-h; return length(max(q,0.))+min(max(q.x,q.y),0.); }
float arrowD(vec2 q){ float a=max(abs(q.x)-.11,abs(q.y-.14)-.20); vec2 r=vec2(abs(q.x),q.y+.30); float b=max(r.x-.30*clamp((r.y+.0)/.30,0.,1.)-.0,max(-r.y,r.y-.30)); return min(min(a,b),max(abs(q.x)-.27,abs(q.y-.43)-.035)); }
vec3 carton(int s, vec2 p, vec3 col, vec4 k, vec4 k2, float lit){ vec2 h=vec2(k.w,k2.x); float c=cos(k.z), z=sin(k.z); mat2 R=mat2(c,-z,z,c); vec2 D=vec2(.40,-.30)*k.w*(s==1?.0:1.)*(s==0?.72:1.); vec2 q=R*(p-k.xy), d=R*D;
  q.x+=k2.y*q.y*.16; q.y*=1.+.10*k2.y;                                                              // gives way where it hits
  // shadow
  vec2 so=R*(p-k.xy-vec2(s==1?0.:mix(14.,38.,clamp(k2.z,0.,1.)),s==1?0.:mix(12.,40.,clamp(k2.z,0.,1.)))*uK*(s==0?0.:1.)); float sb=(s==2?7.:16.+30.*clamp(k2.z,0.,1.))*uK; if(s>1){ float sh=1.-smoothstep(-sb*.6,sb,boxD(so,h)); col*=1.-sh*(s==2?.42:.5)*mix(.55,1.,lit)*(1.-.45*clamp(k2.z,0.,1.)); }
  float aa=.8; float f=boxD(q,h); vec3 kr=s==0?vec3(.84,.70,.52):s==1?KRAFT:s==2?vec3(.79,.62,.44):s==3?vec3(.66,.43,.22):vec3(.80,.53,.26); vec3 L1=mix(vec3(.72,.66,.62),vec3(1.10,1.05,.98),lit); if(s<3) L1=vec3(1.);
  vec3 cc=vec3(0); float a=0.; float edgeL=9.;
  // two visible sides
  for(int i=0;i<2;i++){ vec2 e=i==0?vec2(sign(d.x),0.):vec2(0.,sign(d.y)); float n=dot(e,d), hh=i==0?h.x:h.y, ho=i==0?h.y:h.x; float u=(dot(q,e)-hh)/max(n,.001); vec2 m=q-d*u; float v=i==0?m.y:m.x; float in1=min(min(u,1.-u)*n,ho-abs(v)); float al=smoothstep(-aa,aa,in1); if(al>0.&&n>.5){ vec2 wn=vec2(c*e.x-z*e.y,z*e.x+c*e.y); float sh=s==0?.86:s==2?.80:clamp(.62+.46*dot(wn,normalize(vec2(-.5,-.86))),.32,1.15); vec3 sc=kr*sh*L1; if(s==0){ float ha=abs(fract((u*9.))-.5)*2.; sc=mix(sc,INK5,smoothstep(.72,.95,ha)*.55); } if(s>2) sc*=.96+.07*N4(m*1.3,60.*uK).a; if(i==1&&s>2) sc=mix(sc,kr*sh*.72*L1,1.-smoothstep(.06,.08,abs(v)/ho)); cc=mix(cc,sc,al); a=max(a,al); edgeL=min(edgeL,mix(9.,abs(in1),al)); } }
  // front
  { float al=1.-smoothstep(-aa,aa,f); vec2 u=q/h.x; vec2 wn=vec2(0.,1.); float sh=s<3?1.:clamp(.93-.18*sin(k.z),.66,1.1); vec3 fc=kr*sh*L1; if(s>2){ fc*=.95+.08*N4(q*vec2(.5,2.),80.*uK).a; fc*=1.-.16*smoothstep(-.2,1.,u.y); }
    if(s==0){ float bx=abs(fract(u.x*5.5)-.5)/5.5*h.x; float in3=step(abs(u.x),.66)*step(-.10,u.y)*step(u.y,.62); fc=mix(fc,INK5,(1.-smoothstep(.4*uK,1.3*uK,abs(bx-.0)*1.))*in3); fc=mix(fc,CREAM,step(abs(u.x),.10)*step(u.y,-.48)); }
    else if(s==1){ float v=smoothstep(.1,-1.05,u.x); fc=mix(fc,NAVY,dotS(q,5.*uK,v*.9)); fc=mix(fc,NAVY*.7,1.-smoothstep(-.01,.012,arrowD(u*.78))); }
    else if(s==2){ float zz=abs(fract(q.x/(7.*uK))-.5)*2.; float ty=(q.y+h.y)/uK; fc=mix(fc,kr*.70,step(ty,8.)*smoothstep(.0,.3,abs(ty/8.-zz)*-1.+.3)); fc=mix(fc,CREAM,step(boxD(u-vec2(-.34,.22),vec2(.27,.20)),0.)); float bc=step(.5,fract(u.x*23.+.7*sin(u.x*61.)));  fc=mix(fc,INK5,bc*step(boxD(u-vec2(-.34,.20),vec2(.20,.12)),0.)); fc*=.96+.07*N4(q,25.*uK).b; fc=mix(fc,fc*1.14,smoothstep(-2.2*uK,-.6*uK,f)*(1.-smoothstep(-.6*uK,0.,f))); }
    else { fc=mix(fc,fc*vec3(.80,.74,.68),1.-smoothstep(.085,.10,abs(u.x))); float ar=min(arrowD((u-vec2(-.52,.50))*2.3),arrowD((u-vec2(-.24,.50))*2.3)); fc=mix(fc,fc*.24,(1.-smoothstep(-.02,.03,ar))*.9); fc*=1.+.16*exp(-pow((f+2.*uK)/(1.6*uK),2.)); }
    cc=mix(cc,fc,al); a=max(a,al); edgeL=al>.5?abs(f):min(edgeL,abs(f)+(a>.5?0.:9.)); }
  if(s==0){ float ln=1.-smoothstep(.55*uK+.3,1.5*uK+.3,edgeL); cc=mix(cc,INK5,ln*step(.3,a)); float o=1.-smoothstep(.2,1.3,abs(a-.5)*3.); cc=mix(cc,INK5,o*.8); }
  if(s==1){ float w=1.-smoothstep(1.2*uK,2.4*uK,f); col=mix(col,CREAM,w); }
  return mix(col,cc,a); }

void main(){
  vec2 p=vec2(gl_FragCoord.x,uView.y*uDpr-gl_FragCoord.y)/uDpr+uScroll; vec2 p0=p;
  // where is the water line here
  float s=1e6, yb=-1e6, foam=0., wetTop=1e6, side=0., rdS=1e5, hor=0., under=0., churn=0., fallD=9., fallS=0.; bool sea=uSea.x>.5;
  if(sea){ float wx=(p.x+uSea2.z)/(uView.x+2.*uSea2.z), wt=.9/float(textureSize(uWater,0).x); vec4 w=.25*(texture(uWater,vec2(wx-wt,.5))+2.*texture(uWater,vec2(wx,.5))+texture(uWater,vec2(wx+wt,.5))); side=smoothstep(uSeaF.x,uSeaF.x+uSeaF.z,p.x); rdS=rectD(p,uSeaF); hor=uSeaF.y+uSeaF.w*.4583;
    float ox=max(max(uSeaF.x-p.x,p.x-uSeaF.x-uSeaF.z),0.); float e=smoothstep(0.,140.,ox); float tt=uTime;
    s=w.x+e*uK*(3.6*sin(p.x*.0105/uK-tt*1.35)+2.2*sin(p.x*.023/uK+tt*1.9+1.)+1.1*sin(p.x*.051/uK-tt*3.1)+.5*sin(p.x*.13/uK+tt*4.3));
    float l1=nz(vec2(p.x,uTime*22.),760.*uK), l2=nz(vec2(p.x+300.,uTime*30.),300.*uK); float fing=smoothstep(.30,.78,l1)*150.+smoothstep(.35,.8,l2)*52.-90.; yb=w.y+fing*uK*smoothstep(-40.,260.,w.y-uSeaF.y-uSeaF.w); fallD=(yb-p.y)/uK; fallS=nz(vec2(p.x+14.*sin(p.y*.012/uK),p.y*.34-uTime*240.),330.*uK); foam=w.z; wetTop=w.w;
    if(rdS>0.) under=smoothstep(-.8,.8,p.y-s)*smoothstep(-.6,1.0,fallD); }
  // under water everything bends
  if(under>0.){ float dd=max(p.y-s,0.); vec2 q=p*vec2(1.,1.25); float t=uTime;
    vec2 w=vec2(nz(q+vec2(0.,-t*26.),330.*uK)-.5, nz(q.yx+vec2(t*21.,40.),290.*uK)-.5)+.45*vec2(nz(q+vec2(t*33.,0.),120.*uK)-.5,nz(q.yx-vec2(0.,t*29.),130.*uK)-.5);
    float amp=uK*(6.5+46.*exp(-dd/(15.*uK))+6.*foam*exp(-dd/(60.*uK))); amp*=smoothstep(0.,26.,rdS); p+=w*amp*under; }
  if(uGl.x>0.) p+=glassBend(p);
  if(uDu.x>.5&&uDu2.w!=0.){ vec2 c=uDuF.xy+uDuF.zw*.5; p=c+(p-c)/(1.+uDu2.w); }
  Page g=page(p);
  // pictures
  int kind=-1; vec4 inf=vec4(0); float ownInk=0., ownWish=0., ownSea=0.;
  if(g.id>=0){ inf=uInfo[g.id]; kind=int(inf.x+.5); float lod=max(0.,log2(1280./(uPic[g.id].z*uDpr)));
    if(kind>3){ g.pc=textureLod(uPics,vec3(g.puv,inf.y),lod).rgb; if(inf.z>0.) g.pc=mix(g.pc,texture(uClips,vec3(g.puv,float(kind-4))).rgb,inf.z); }
    else if(kind==1){ ownInk=1.; float sy=p.y-uBarS.x*(p.x-uView.x*.5); vec4 r=texture(uRows,vec2(sy/uDoc.y,.25)); vec2 z=mix(g.puv,(g.puv-vec2(.62,.42))/1.06+vec2(.62,.42),uInk.z*0.);
      vec3 a=textureLod(uPics,vec3(z,inf.y),lod).rgb; if(uInk.x>.5){ float n=r.x; if(n>.01) a=mix(a,textureLod(uPics,vec3(z,inf.y+1.),lod).rgb,clamp(n,0.,1.)); if(n>1.01) a=mix(a,textureLod(uPics,vec3(z,inf.y+2.),lod).rgb,clamp(n-1.,0.,1.)); if(r.y>.01) a=mix(a,textureLod(uPics,vec3(g.puv,inf.y+3.),lod).rgb,r.y); if(uInk.y>0.) a=mix(a,textureLod(uPics,vec3(g.puv,inf.y),lod).rgb,uInk.y); }
      g.pc=a; }
    else if(kind==2) ownWish=1.;
    else { ownSea=1.; g.pc=textureLod(uPics,vec3(g.puv,inf.y),lod).rgb; if(uSea.z>0.) g.pc=mix(g.pc,texture(uSeaVid,g.puv).rgb,uSea.z); }
  }
  // dry page: black print with open letters
  vec4 n4=N4(p*vec2(1.,.05),60.); float t=g.t; vec3 bgc=BG+(n4.r-.5)*.010;
  vec3 col=mix(bgc,FG,t); if(g.pm>0.&&ownWish<.5) col=g.pc;

  // three worlds that change the sheet itself
  if(uFv.x>.5){ int s=stripAt(p0); if(s>=0){ bool own=kind==6; float lit=1.; vec3 pcc=vec3(0); if(s==3) lit=panes(p); else if(s==4) lit=1.-leaves(p)*.75; if(g.pm>0.&&!own){ pcc=picFive(p,g,inf.y+(kind==2?0.:0.),max(0.,log2(1280./(uPic[g.id].z*uDpr))),s,lit); }
      bool mine=g.pm>0.&&kind==6; vec3 w=way(s,p,p0,g,1.-pow(1.-t,1.4),mine,pcc,lit); float ed=min(p.x-uFs[s].x,uFs[s].y-p.x); if(!mine) col=mix(w,CREAM,(1.-smoothstep(.6,1.6,ed))*step(1.,uFs[s].x)*step(uFs[s].y,uView.x-1.)*.9);
      if(uFv.w>.5&&!mine) for(int i=0;i<3;i++) if(uCar[i].w>0.) col=carton(s,p,col,uCar[i],uCar2[i],lit); } }
  if(uDu.x>.5) { bool mine=g.pm>0.&&kind==4; if(!mine) col=dustWorld(p,p0,col,g,t,mine); }
  if(uGl.x>0.) { bool mine=g.pm>0.&&kind==5; if(!mine) col=glassWorld(p,col,g,t,mine,0.); }
  // sunlit sheet
  if(uWishOn>.5){ vec2 sn=sunAt(p); if(sn.x>0.){ vec2 su=(p-uScroll)/uView; su.y=1.-su.y; float z=uFlyBox.w; float sh=textureLod(uShade,su,1.2+z).r*.5+textureLod(uShade,su,2.4+z).r*.5; float warm=textureLod(uShade,su,4.6).r*.9;
      vec3 pap=paperCol(p,sn.y,clamp(sh,0.,1.)*.93,clamp(warm,0.,1.)); float tt=clamp(t,0.,1.); vec3 ink=mix(pap*.16,vec3(.085,.07,.06),.6);
      float fl=smoothstep(.30,.62,sn.y); vec3 tx=mix(FG,ink,mix(fl,1.,smoothstep(.55,1.,uBeam.w))); vec3 pg=mix(pap,tx,tt*(t>.01?mix(1.,.5+.5/.72*1.,0.):1.));
      if(g.pm>0.&&ownWish<.5) pg=mix(g.pc,g.pc*mix(vec3(.62,.60,.58),vec3(1.04,1.,.95),sn.y),sn.x)*(1.-.55*clamp(sh,0.,1.));
      col=mix(col,pg,sn.x); } }
  if(ownWish>.5) g.pc=col; if(uInk.x>.5) col=inkOn(col,p,g,g.pm);
  if(ownInk>.5||(ownSea>.5&&sea)) col=g.pc;
  // things that lie on the sheet or fly over it
  if(uWishOn>.5){ vec2 su=(p-uScroll)/uView; su.y=1.-su.y; vec4 th=texture(uThings,su); col=col*(1.-th.a)+th.rgb; }
  if(uGl.x>0.&&!(g.pm>0.&&kind==5)) col=glassThings(p0,col);
  float shade; vec4 tl=tool(p,shade); if(uBar2.w>.5){ col*=mix(1.,shade,1.); float bs=0.; if(uWishOn>.5){ vec2 su=(p-uScroll)/uView; su.y=1.-su.y; bs=textureLod(uShade,su,1.5+uFlyBox.w).r; } col=mix(col,tl.rgb*(1.-.6*clamp(bs,0.,1.)),tl.a); }
  if(uWishOn>.5){ vec2 q=(p-uFlyBox.xy)/uFlyBox.z; if(abs(q.x)<1.&&abs(q.y)<1.){ vec4 f=texture(uFly,vec2(q.x,-q.y)*.5+.5); col=col*(1.-f.a)+f.rgb; } }

  if(!sea&&uLeak>.01) col=leak(p,col);
  if(sea&&rdS>0.){
    vec3 deep0; float K=uSea.w; vec3 dry=col;
    // air
    float maxD=length(uView)*1.1, sk=smoothstep(0.,240.*uK,K*(maxD+240.)-rdS-60.*nz(p0,500.));
    sk*=1.-smoothstep(-1.,1.,p0.y-s);
    if(sk>0.&&under<1.){ vec3 a=skyCol(p0,side,hor);
      if(p0.y>hor&&p0.y<s){ float bd=min(max(s-hor,8.),62.*uK), v=clamp((p0.y-hor)/bd,0.,1.); vec3 b=mix(lightAt(side,8.),lightAt(side,9.),v); vec3 d=texture(uSky,vec2(abs(fract((p0.x/uSeaF.z+uTime*.004*(1.+v))*.5)*2.-1.),.895+.1*v)).rgb*2.; a=mix(a,b*mix(vec3(1.),d,.8*smoothstep(0.,60.,rdS)),smoothstep(0.,3.,p0.y-hor)); a*=1.-.72*smoothstep(50.*uK,230.*uK,p0.y-hor); }
      vec3 w=mix(a,FG,clamp(t/.72,0.,1.)); if(t>.003) { float glow=textureLod(uText,p/uDoc,3.5).r; } float dark=textureLod(uText,p/uDoc,5.6).r; vec3 a2=a*(1.-.20*smoothstep(0.,.2,dark)); w=mix(a2,FG,clamp(t/.72,0.,1.));
      vec3 above=g.pm>0.?dry*mix(vec3(1.),vec3(.86,.93,1.02),.6):mix(w,dry,clamp(distance(dry,mix(BG,FG,t))*3.-.25,0.,1.)); col=mix(col,above,sk); }
    // water
    if(under>0.){ float h0=mix(uSea2.x,uSea2.y,side), dpt=(p0.y-s)/max(uSeaF.y+uSeaF.w-h0,1.); float v=clamp(dpt,0.,1.); vec3 dp=lightAt(side,10.+clamp(v*6.-.5,0.,5.)); dp*=1.-.42*smoothstep(1.,3.2,dpt);
      float lum=clamp(dot(dp,vec3(.2,1.6,1.4)),0.,1.); float c=caus(p0), day=smoothstep(.06,.40,lum);
      float ray=nz(vec2(p0.x*1.-p0.y*.42,uTime*16.),240.*uK)*.6+nz(vec2(p0.x-p0.y*.36,90.-uTime*23.),95.*uK)*.4; dp*=1.+.55*day*(ray-.45)*exp(-max(dpt,0.)*.7)*smoothstep(0.,120.,rdS);
      vec3 body=max(dry-BG*1.25,0.); float m=max(max(body.r,body.g),body.b); vec3 tint=(g.pm>0.?vec3(.47,.70,.75):vec3(.62,.90,.90))*exp(-max(dpt,0.)*vec3(.16,.03,.03));
      float tb=g.pm>0.?0.:1.; body*=mix(1.,1./max(.76,min(1.,m+.24)),tb); vec3 lit=body*tint*(.74+.20*tb+day*(.62*c*exp(-max(dpt,0.)*.25)-.04)); float solid=g.pm>0.?1.:clamp(m*1.3,0.,1.);
      vec3 w=dp*(1.-.80*solid)+lit+(g.pm>0.?dp*.25:vec3(0));
      // white water and bubbles where it breaks
      float dd=p0.y-s; float fz=N4(p0+vec2(0.,uTime*60.),150.*uK).g*.6+N4(p0+vec2(uTime*35.,uTime*90.),48.*uK).r*.4; float fo=foam*exp(-max(dd,0.)/(90.*uK));  fo*=smoothstep(.36-.4*fo,1.0-.2*fo,fz+.2*fo)*(.75+.5*N4(p0+vec2(0.,uTime*80.),26.*uK).b);
      w=mix(w,(lightAt(side,7.)*.55+vec3(.35,.42,.42)*day+.04),clamp(fo,0.,.85)*(1.-.6*t)); if(fallD<420.){ float e=clamp(fallD/34.,0.,1.), nx=(nz(vec2(p.x+6.,uTime*22.),760.*uK)-nz(vec2(p.x-6.,uTime*22.),760.*uK)); w*=1.-.45*exp(-fallD/9.); w+=lightAt(side,7.)*(.60*exp(-pow((fallD-17.)/6.5,2.))*smoothstep(.2,.8,.5+nx*3.5)+.10*exp(-fallD/90.)); w=mix(w,dp*1.25+lightAt(side,7.)*.18,smoothstep(.56,.70,fallS)*(1.-smoothstep(.70,.86,fallS))*.34*exp(-fallD/240.)*(1.-.7*t)); }
      // the skin: dark bend, then a bright thread of sky
      float th=5.*uK; w=mix(w,dp*.55,exp(-pow((dd-th*1.3)/(th*1.1),2.))*.75);
      col=mix(col,w,under);
      float br=exp(-pow((dd-.8)/(1.5*uK+.6),2.)); col=mix(col,lightAt(side,7.)*1.02+.03,br*(.30+.45*nz(vec2(p0.x-uTime*30.,2.),210.)));
    }
  }
  float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; col+=gr*.008;
  o=vec4(col,uFade);
}`;
