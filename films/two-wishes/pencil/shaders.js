// Everything here is lit the way the film is lit: one low sun, the light of the room around it, thin wood that lets light through.
const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
#define PI 3.14159265
uniform mat4 uVP,uSunVP;uniform vec3 uEye,uSun;uniform float uTime;
`;
const LIGHT = `
uniform sampler2D uEnv,uDyn,uStat,uLeaf;uniform vec3 uSH[9];uniform float uPx,uFocus,uIris,uBend;uniform vec4 uPen;uniform vec4 uBlob[5];
const vec3 SUNC=vec3(8.2)*vec3(1.,.737,.413)/PI;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 sunUV(vec3 p){vec4 q=uSunVP*vec4(p,1.);return q.xyz*.5+.5;}
const float MM=${'SUNSPAN'},DEP=${'SUNDEPTH'};
float shadow(sampler2D m,vec3 p,float bias){
  vec3 s=sunUV(p);if(any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998))))return 1.;
  float a=ign(gl_FragCoord.xy)*6.2831853,z=s.z-bias/DEP,bl=0.,n=0.;
  float R=${'RAD'}/MM;
  for(int i=0;i<BT;i++){float k=(float(i)+.5)/float(BT),r=sqrt(k)*R,t=a+float(i)*2.39996;float d=texture(m,s.xy+r*vec2(cos(t),sin(t))).r;if(d<z){bl+=d;n+=1.;}}
  if(n<.5)return 1.;
  float pen=clamp((z-bl/n)*DEP*.0318,.05,2.2)/MM,o=0.;
  for(int i=0;i<ST;i++){float k=(float(i)+.5)/float(ST),r=sqrt(k)*pen,t=a+float(i)*2.39996;o+=step(z,texture(m,s.xy+r*vec2(cos(t),sin(t))).r);}
  return o/float(ST);}
// window jambs: the same two cards as in the plate, worked out exactly
float jamb(vec3 p){vec2 q=p.xy+uSun.xy/uSun.z*(54.-p.z)-(vec2(-20.,-12.)+uSun.xy/uSun.z*54.);float e=dot(q,vec2(.5234,.8521)),w=max(.3,.069*(54.-p.z));
  return smoothstep(-34.-w,-34.+w,e)*(1.-smoothstep(30.-w,30.+w,e));}
// leaves outside the window, moving slowly
float leaves(vec3 p){vec2 q=p.xy-uSun.xy/uSun.z*p.z;vec2 o=vec2(sin(uTime*.52)*1.7+sin(uTime*1.31)*.5,cos(uTime*.43)*1.3);
  vec2 a=(q+o+uBend)/150.+.5;return 1.-.8*texture(uLeaf,a).r;}
vec3 sh(vec3 n){return max(vec3(0.),uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*n.x*n.z+uSH[8]*(n.x*n.x-n.y*n.y));}
vec3 env(vec3 d,float r){float u=atan(d.y,d.x)/6.2831853+.5,v=acos(clamp(d.z,-1.,1.))/PI;float L=clamp(r*7.,0.,5.),a=floor(L),f=L-a;v=clamp(v,.5/64.,1.-.5/64.);
  vec3 A=texture(uEnv,vec2(u,(a+v)/6.)).rgb,B=texture(uEnv,vec2(u,(min(a+1.,5.)+v)/6.)).rgb;vec3 c=mix(A,B,f);return 12.*c*c*c;}
vec3 spec(vec3 N,vec3 V,float r,vec3 F0,float vis,float ao){float nv=clamp(dot(N,V),.02,1.);vec3 R=reflect(-V,N);
  vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a4=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a4+q.zw;
  vec3 o=env(R,r)*(F0*ab.x+ab.y)*ao;
  vec3 H=normalize(V+uSun);float nl=max(dot(N,uSun),0.),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),al=max(r*r,.02),a2=al*al;a2+=.0006;
  float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)),k=al*.5,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
  return o+SUNC*PI*vis*nl*min(D*G,60.)*(F0+(1.-F0)*pow(1.-vh,5.));}
float coc(vec3 p){float z=dot(p-uEye,uFwd);return clamp(abs(z-uFocus)/z*uIris*uPx,0.,26.);}
float floorAO(vec3 p,vec3 n){return mix(.55,1.,clamp(p.z*.12+max(n.z,0.)*.5+.25,0.,1.));}
`;
// ---- plate: two rendered pictures (room light, sun) on the real shapes, live shadows on top
export const plateV = COMMON+`layout(location=0)in vec3 aP;uniform mat4 uPlate;uniform vec3 uShift;out vec3 vP;out vec4 vQ;
void main(){vP=aP+uShift;vQ=uPlate*vec4(aP,1.);gl_Position=uVP*vec4(vP,1.);}`;
export const plateF = COMMON+`uniform vec3 uFwd;`+LIGHT+`in vec3 vP;in vec4 vQ;out vec4 o;uniform sampler2D uAmb,uSunP,uAmbN,uSunN;uniform float uOn;uniform vec3 uTint;
void main(){vec2 q=vQ.xy/vQ.w*.5+.5;vec3 a=texture(uAmb,vec2(q.x,1.-q.y)).rgb,s=texture(uSunP,vec2(q.x,1.-q.y)).rgb;
  // a second pair of pictures, closer, for the sharpener
  if(uOn>0.){vec2 k=(q*2.-1.-vec2(-.14,.22))/vec2(.62,.6),e=1.-smoothstep(.9,.985,abs(k));float w=e.x*e.y*uOn;if(w>0.){k=k*.5+.5;k.y=1.-k.y;a=mix(a,texture(uAmbN,k).rgb,w);s=mix(s,texture(uSunN,k).rgb,w);}}
  a=8.*pow(a,vec3(2.4));s=8.*pow(s,vec3(2.4));
  float v=shadow(uDyn,vP,.06)*leaves(vP);
  // the round pencil and the light things hide a part of the sky
  vec2 d=vec2(vP.y-uPen.y,max(0.,vP.x-uPen.x));float h=max(uPen.z-vP.z,1.2),ao=3.46*h/(h*h+d.x*d.x+d.y*d.y*1.6);ao=1.-.62*min(ao,1.);
  if(vP.z>.6)ao=mix(ao,1.,.8);
  for(int i=0;i<5;i++){vec3 b=uBlob[i].xyz-vP;float r=uBlob[i].w,l=dot(b,b)+r*r*.35;ao*=1.-.42*clamp(r*r*max(b.z+.6,0.)/(l*sqrt(l))*1.2,0.,1.);}
  o=vec4((a*ao+s*v)*uTint,0.);}`;
export const depthV = COMMON+`layout(location=0)in vec3 aP;uniform mat4 uM;void main(){gl_Position=uSunVP*uM*vec4(aP,1.);}`;
export const depthF = COMMON+`void main(){}`;
// ---- one shaving: a piece of a cone. The same sheet is cut, falls, lies there and becomes a wing
const SHEET = `
layout(location=0)in vec4 aA;layout(location=1)in vec2 aB;
uniform mat4 uM;uniform vec4 uS0; // adv(or 2), u0, span, q
uniform vec4 uS1; // morph radius, lead, roll, bend
uniform vec4 uS2; // flex, twist, dir, lift
uniform vec4 uS3; // shift, tooth, tear, flare
out vec3 vP,vN,vT;out vec2 vU;out float vO;
void main(){float u=aA.x,v=aA.y,uo=aB.y,fl=aB.x*.5,q=uS0.w,dir=uS2.z;
  float R=mix(aA.z,aA.w,uS1.x)*24.;
  float a=uS0.x<1.5?-max(0.,uS0.x-u)*uS0.z:(u-uS0.y)*uS0.z;
  a+=dir*uS3.x*(uo-.4)*pow(max(1.-v,0.),1.5);
  float f=a/q,c=cos(f),s=sin(f),p=sqrt(1.-q*q);
  vec3 er=vec3(1.-q*q*(1.-c),q*s,q*p*(1.-c)),ef=vec3(-q*s,c,p*s);
  float near=uS0.x<1.5?min(1.,-f*1.6):1.;fl*=near;
  vec3 P=er*R;
  float w=dir*uS3.w*sin(PI*v);P.y+=w;P.z+=uS3.w*sin(PI*uo)*v;
  float bd=uS1.w*v*v+uS2.x*(1.-uo)*pow(v,1.6);P.z+=bd+fl;
  float t=uS3.y*6.2831853;
  vec3 dv=er*max(R,1.)+vec3(0.,0.,2.*uS1.w*v+uS2.x*(1.-uo)*1.6*pow(v,.6)),du=ef*uS0.z*max(R,.3)+vec3(0.,0.,near*v*(.072*t*cos(t*u+.5)+.023*145.*cos(6.2831853*(23.*u+.5*v))*.6));
  float r=uS1.z+uS2.y*v,cr=cos(r),sr=sin(r);
  #define RO(Q) Q=vec3(Q.x,Q.y*cr-Q.z*sr,Q.y*sr+Q.z*cr)
  RO(P);RO(dv);RO(du);
  float cl=cos(uS1.y),sl=sin(uS1.y);
  #define RL(Q) Q=vec3(Q.x*cl-Q.y*sl,Q.x*sl+Q.y*cl,Q.z)
  RL(P);RL(dv);RL(du);
  mat3 m=mat3(uM);vP=(uM*vec4(P,1.)).xyz;vN=m*normalize(cross(dv,du));vT=m*normalize(dv);vU=vec2(u,v);vO=uS0.x<1.5?step(uS0.x,u):0.;
`;
export const sheetV = COMMON+SHEET+`gl_Position=uVP*vec4(vP,1.);}`;
export const sheetD = COMMON+SHEET+`gl_Position=uSunVP*vec4(vP,1.);}`;
export const sheetDF = COMMON+`in float vO;in vec3 vP,vN,vT;in vec2 vU;void main(){if(vO>.5)discard;}`;
export const sheetF = COMMON+`uniform vec3 uFwd;`+LIGHT+`in vec3 vP,vN,vT;in vec2 vU;in float vO;out vec4 o;uniform sampler2D uC,uNm;uniform vec4 uS0,uS3;uniform vec2 uTex;
void main(){if(vO>.5)discard;
  vec2 t=vec2(uTex.x+vU.x*uTex.y,1.-vU.y);vec3 c=texture(uC,t).rgb;c=c*c*(c*.305+.695);c*=vec3(.9,1.0,.78);vec3 m=texture(uNm,t).rgb;
  float gold=smoothstep(.72,.86,m.b),coal=1.-smoothstep(.14,.3,m.b);
  vec3 V=normalize(uEye-vP),N=normalize(vN),T=normalize(vT-N*dot(N,vT)),B=cross(N,T);
  vec2 b=(m.rg-.5)*2.;float sd=sign(dot(N,V)+1e-5);
  N=normalize(N+(T*b.y*-1.+B*b.x)*.75*(1.-.5*gold));if(sd<0.)N=-N;if(dot(N,V)<.05)N=normalize(N+V*(.06-dot(N,V)));
  float vis=shadow(uDyn,vP+uSun*.10,.16)*shadow(uStat,vP+uSun*.10,.12)*jamb(vP)*leaves(vP);
  float ao=mix(.6,1.,clamp(vP.z*.11+.2+max(N.z,0.)*.3,0.,1.));ao*=mix(.62,1.,smoothstep(0.,.35,vU.y));
  float kt=.53-.46*max(gold,coal);
  vec3 am=c*mix(vec3(1.),vec3(1.,.423,.087),.72);
  float nl=dot(N,uSun);
  vec3 L=c*(1.-kt)*(sh(N)*ao+SUNC*max(nl,0.)*vis)*(1.-.35*coal)+am*kt*(sh(-N)*ao*.95+SUNC*max(-nl,0.)*vis*1.02);
  L+=spec(N,V,mix(.54,.3,gold),mix(vec3(.022),vec3(.06),coal),vis,ao*.8);
  o=vec4(L,coc(vP));}`;
// ---- pencil: a cone meets a hexagon
const PENV = `layout(location=0)in vec2 aP;uniform mat4 uM;out vec3 vP,vL;out float vTh;
void main(){float s=aP.x,t=aP.y,a=abs(mod(t,1.0471976)-.5235988),b=.5235988-a;float d=3.22/.8660254,tg=atan(.12/(d+.2078));
  float hx=b<tg?d*cos(b)+sqrt(max(0.,.0576-d*d*sin(b)*sin(b))):3.46/cos(a);float r=min(.03+s*.211,hx);vec3 L=vec3(-s,r*cos(t),r*sin(t));vL=vec3(s,t,hx);vTh=t;vP=(uM*vec4(L,1.)).xyz;`;
export const penV = COMMON+PENV+`gl_Position=uVP*vec4(vP,1.);}`;
export const penD = COMMON+PENV+`gl_Position=uSunVP*vec4(vP,1.);}`;
export const penDF = COMMON+`in vec3 vP,vL;in float vTh;void main(){}`;
export const penF = COMMON+`uniform vec3 uFwd;`+LIGHT+`in vec3 vP,vL;in float vTh;out vec4 o;uniform mat4 uM;uniform sampler2D uC,uNm;uniform float uIn;
void main(){float s=vL.x,t=vTh,lim=(vL.z-.056)/.211;bool cone=s<lim-.02;
  float k=t/1.0471976,fc=(floor(k)+.5)*1.0471976,off=t-fc,ab=abs(off);float rn=mix(fc,t+(sign(off)*.5235988-off)*0.,0.);
  float e=smoothstep(.5235988-.075,.5235988,ab);float an=fc+sign(off)*e*.5235988;
  vec3 n=cone?normalize(vec3(.211,cos(t),sin(t))):vec3(0.,cos(an),sin(an)),ta=vec3(0.,-sin(t),cos(t)),al=cone?normalize(vec3(-1.,.211*cos(t),.211*sin(t))):vec3(-1.,0.,0.);
  float x=s<40.?s/44.:(40.-abs(mod(s-40.,40.)-20.)+0.)/44.;if(s>=40.)x=(20.+abs(mod(s-40.,40.)-20.))/44.;
  vec2 uv=vec2(x,1.-t/6.2831853);vec2 gx=vec2(dFdx(s),dFdy(s))/44.;vec2 gy=vec2(dFdx(t),dFdy(t))/6.2831853;
  vec2 dx=vec2(gx.x,-gy.x),dy=vec2(gx.y,-gy.y);if(abs(dx.y)>.4)dx.y=0.;if(abs(dy.y)>.4)dy.y=0.;
  vec3 c=textureGrad(uC,uv,dx,dy).rgb;c=c*c*(c*.305+.695);c*=cone?vec3(.94,1.,.86):vec3(.95,1.02,.6);vec3 m=textureGrad(uNm,uv,dx,dy).rgb;vec2 b=(m.rg-.5)*2.;
  n=normalize(n+al*b.x*.9+ta*b.y*.9);
  vec3 N=normalize(mat3(uM)*n),V=normalize(uEye-vP);float ro=m.b;
  bool lead=s<4.56+.1*sin(t*9.)&&c.r<.3;bool pnt=!cone;
  float vis=shadow(uDyn,vP+N*.07,.1)*shadow(uStat,vP+N*.07,.1)*jamb(vP)*leaves(vP);
  float in_=smoothstep(-25.4,-23.6,vP.x)*uIn;float ao=mix(mix(.22,1.,smoothstep(-.75,.45,N.z+.25*N.y)),clamp(.16+.62*max(N.z,0.)+.25*max(-N.y,0.),0.,1.),in_);
  // light thrown back by the sunny page and by the brass
  vec3 bn=sh(N)*ao+vec3(1.,.62,.25)*in_*.35*max(-N.z+.2,0.);
  vec3 F0=lead?vec3(.22,.22,.225):vec3(.028);
  vec3 L=c*(lead?.45:1.)*(bn+SUNC*max(dot(N,uSun),0.)*vis)+spec(N,V,lead?.36:ro,F0,vis,ao);
  if(pnt)L+=.27*spec(N,V,.2,vec3(.04),vis,ao);
  o=vec4(L,coc(vP));}`;
// ---- body
const BODV=`layout(location=0)in vec4 aP;layout(location=1)in vec3 aN;uniform mat4 uM;uniform vec4 uBox;out vec3 vP,vN,vO;flat out float vM;
void main(){vO=aP.xyz*uBox.w*32767.+uBox.xyz;vP=(uM*vec4(vO,1.)).xyz;vN=mat3(uM)*aN;vM=floor(aP.w*32767.+.5);`;
export const bodV = COMMON+BODV+`gl_Position=uVP*vec4(vP,1.);}`;
export const bodD = COMMON+BODV+`gl_Position=uSunVP*vec4(vP,1.);}`;
export const bodDF = COMMON+`in vec3 vP,vN,vO;flat in float vM;void main(){}`;
export const bodF = COMMON+`uniform vec3 uFwd;`+LIGHT+`in vec3 vP,vN,vO;flat in float vM;out vec4 o;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=normalize(N-1.02*dot(N,V)*V);
  float g=h3(floor(vO*22.));vec3 c;float r=.4,mt=.45;
  if(vM<.5){c=mix(vec3(.010),vec3(.075,.07,.066),g*g);r=.38;}else if(vM<1.5){c=vec3(.018,.0165,.0175);r=.43;mt=.25;}else if(vM<2.5){c=vec3(.138,.084,.054);r=.35;mt=.49;}else if(vM<3.5){c=vec3(1.,.386,.0086);r=.41;mt=.14;}else{c=vec3(.011,.009,.010);r=.17;mt=.3;}
  float vis=shadow(uDyn,vP+N*.06,.09)*shadow(uStat,vP+N*.06,.1)*jamb(vP)*leaves(vP),ao=floorAO(vP,N)*(.55+.45*smoothstep(-.8,.6,N.z));
  vec3 F0=mix(vec3(.04),c*1.6+.03,mt);
  vec3 L=c*(1.-mt*.6)*(sh(N)*ao+SUNC*max(dot(N,uSun),0.)*vis)+spec(N,V,r,F0,vis,ao);if(vM>3.5)L+=.25*spec(N,V,.1,vec3(.05),vis,1.);
  o=vec4(L,coc(vP));}`;
// ---- crumbs and dust
export const dustV = COMMON+`layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform float uPx;uniform vec2 uRes;out vec4 vC;void main(){gl_Position=uVP*vec4(aP.xyz,1.);float z=gl_Position.w;gl_PointSize=max(3.,aP.w*uPx*2.6);float k=aP.w*uPx*2.6/3.;vC=vec4(aC.rgb,aC.a*min(1.,k*k));}`;
export const dustF = COMMON+`in vec4 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p),a=vC.a*(1.-smoothstep(vC.a<.2?0.:.45,1.,d));if(a<.002)discard;o=vec4(vC.rgb*a,0.)*1.;o.a=0.;gl_FragDepth=gl_FragCoord.z;}`;
// ---- the last pass: blur by distance, glow, the film's own tone table
export const postV = `#version 300 es
out vec2 u;void main(){u=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(u*2.-1.,0.,1.);}`;
export const postF = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;uniform sampler2D uH,uLut;uniform vec2 uRes;uniform float uTime,uGrain,uFade;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 lut(vec3 c){vec3 x=clamp((log2(max(c,1e-5))+10.)/16.,0.,1.)*31.;float b=floor(x.b),f=x.b-b;vec2 p=vec2((x.r+.5)/1024.,1.-(x.g+.5)/32.);
  return mix(texture(uLut,p+vec2(b*32./1024.,0.)).rgb,texture(uLut,p+vec2(min(b+1.,31.)*32./1024.,0.)).rgb,f);}
void main(){vec2 px=1./uRes;vec4 c0=textureLod(uH,u,0.);vec3 c=c0.rgb;
  float big=textureLod(uH,u,4.).a;
#if DOF>0
  if(big>.25||c0.a>.8){float a=ign(gl_FragCoord.xy)*6.2831853,w=1.,R=min(26.,max(c0.a,big*3.+2.));c=min(c,vec3(14.));
    for(int i=1;i<DOF;i++){float r=sqrt(float(i)/float(DOF))*R,t=a+float(i)*2.39996;vec4 s=textureLod(uH,u+r*vec2(cos(t),sin(t))*px,0.);
      float k=s.a>.6||c0.a>.6?smoothstep(r-1.,r+.6,max(s.a,min(c0.a,s.a*1.2+.5*c0.a))):0.;c+=min(s.rgb,vec3(14.))*k;w+=k;}c/=w;}
#endif
  vec3 g=textureLod(uH,u,3.).rgb,g2=textureLod(uH,u,5.).rgb;
  c=lut(c);vec3 b1=smoothstep(.6,1.,lut(g)),b2=smoothstep(.6,1.,lut(g2));
  float l=dot(c,vec3(.256,.665,.079));vec2 n=u*2.-1.;float d=n.x*n.x+.74*n.y*n.y;
  float dim=(1.-.075*d*d)*(1.+.115*(.48-l)),sh=1.-smoothstep(.08,.59,l),wh=smoothstep(.52,.955,l);vec3 gl=(b1*.09+b2*.058)*(1.-l);
  c=c*dim+vec3(.009,.015,.023)*sh+gl*vec3(1.13,.84,.58)+wh*.026;
  vec2 gp=floor(gl_FragCoord.xy*.75);float gr=h(gp+fract(uTime*7.)*311.)+h(gp*1.7+fract(uTime*5.)*97.)-1.;
  c+=gr*uGrain*(.012+.012*(1.-abs(l-.49)*2.));o=vec4(c*uFade,1.);}`;
export {COMMON};
