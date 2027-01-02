// Push the pencil. One scene, drawn live with WebGL2 over light rendered in Blender with the film's own models.
import * as X from './shaders.js';
import {sin,cos,PI,sat,mix,smooth,smooth5,gauss,mul,M,T,S,RX,RY,RZ,E,tp,V,quat,slerp,fromQ,bone,inv,program,ready,set} from './gl.js';
const H=5.63,CAP=.056,SLOPE=.211,ANG=Math.atan(SLOPE),FLAT=3.46,FULL=1.3383,TAU=PI*2;
const DIR=V.norm([-92,122,79]);
// the camera of the rendered plate: 104 mm wide, 150 mm away
const CAM=[0.9166139364,-0.3967226744,-0.0492952242,0,0.3139708638,0.6380582452,0.7030676603,0,-0.2474696040,-0.6599189043,0.7094123959,0,-60.120426178,-113.987800598,109.411888123,1],LENS=51.92307663,ASP=1.5;
const SPAN=128,DEPTH=170,OUT=-37;
const TEETH=[5,6,6,6],START=[0,5,11,17,23];            // in sixths of a turn
export async function pencil(root,opt={}){
  const cv=root.querySelector('canvas'),phone=Math.min(innerWidth,screen.width)<700,base=new URL('./',import.meta.url).href;
  const gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',depth:false});
  if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')))throw new Error('no webgl');
  gl.getExtension('OES_texture_float_linear');const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const emit=(n,d)=>opt.on&&opt.on(n,d);
  // ---------- load
  const unzip=async u=>{const r=await fetch(base+u);if(!r.ok)throw new Error(u);return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();};
  // every step gets a frame of its own; after a late frame it waits until the page runs evenly again (at most five frames)
  let tick=0;const beat=()=>new Promise(r=>{let d=0,n=0;const k=t=>{if(d)return;const late=t-tick>22&&t-tick<400;tick=t;if(late&&++n<6)return requestAnimationFrame(k);d=1;setTimeout(r);};requestAnimationFrame(k);setTimeout(()=>{if(!d){d=1;r();}},200);});
  let wk=null;const wait={};try{wk=new Worker(base+'load.js');wk.onmessage=({data:d})=>{wait[d.id][d.error?1:0](d.error?new Error(d.error):d);delete wait[d.id];};wk.onerror=()=>{wk=null;for(const k in wait){wait[k][1](new Error('worker'));delete wait[k];}};}catch(_){wk=null;}
  const plainPic=async u=>{const r=await fetch(base+u);if(!r.ok)throw new Error(u);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});};
  let ids=0;const pic=u=>wk&&typeof OffscreenCanvas!=='undefined'?new Promise((a,z)=>{const id=++ids;wait[id]=[a,z];wk.postMessage({id,url:base+u});}).catch(()=>plainPic(u)):plainPic(u);
  const s=phone?'-s':'';
  const [bin,idx,sh]=await Promise.all([unzip('shapes.bin'),fetch(base+'shapes.json').then(r=>r.json()),fetch(base+'light.json').then(r=>r.json())]);
  const tex=async(im,{mip=true,rep=false}={})=>{const t=gl.createTexture(),w=im.w||im.width,h=im.h||im.height,at=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);};at();
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,rep?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(mip&&aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);
    gl.texStorage2D(gl.TEXTURE_2D,mip?Math.floor(Math.log2(Math.max(w,h)))+1:1,gl.RGBA8,w,h);
    if(im.b){const px=new Uint8Array(im.b),n=Math.max(16,Math.floor(1048576/w));for(let y=0;y<h;y+=n){const k=Math.min(n,h-y);at();gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,w,k,gl.RGBA,gl.UNSIGNED_BYTE,px.subarray(y*w*4,(y+k)*w*4));gl.flush();await beat();}}
    else{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,im);im.close&&im.close();await beat();}
    if(mip){at();gl.generateMipmap(gl.TEXTURE_2D);gl.flush();await beat();}return t;};
  const tx={},M0={mip:false};
  // one picture after the other: unpacked in the worker, handed over in strips
  for(const [k,u,o] of [...(phone?[]:[['roomN','room-near.webp'],['sunN','sun-near.webp']]),['room','room'+s+'.webp'],['sun','sun'+s+'.webp'],['w0','wood0.webp'],['w1','wood1.webp'],['f0','fibre0.webp'],['f1','fibre1.webp'],['pc','pencil.webp'],['pn','pencil-n.webp'],['env','env.png',{mip:false,rep:true}],['tone','tone.png',M0],['leaf','leaves.png',M0]].map(([k,u,o])=>[k,pic(u),o])){
    let im;try{im=await u;}catch(e){if(k==='roomN'||k==='sunN')continue;throw e;}tx[k]=await tex(im,o);}
  if(!tx.sunN)tx.roomN=null;wk&&wk.terminate();
  // ---------- programs
  const def=src=>src.replace('SUNSPAN',SPAN.toFixed(1)).replace('SUNDEPTH',DEPTH.toFixed(1)).replace('RAD','1.9').replace(/BT/g,phone?6:10).replace(/ST/g,phone?8:16);
  const P={plate:[X.plateV,X.plateF],plateD:[X.depthV,X.depthF],sheet:[X.sheetV,X.sheetF],sheetD:[X.sheetD,X.sheetDF],pen:[X.penV,X.penF],penD:[X.penD,X.penDF],bod:[X.bodV,X.bodF],bodD:[X.bodD,X.bodDF],dust:[X.dustV,X.dustF],post:[X.postV,X.postF.replace(/DOF/g,phone?14:34)]};
  for(const k in P){P[k]=program(gl,P[k][0],def(P[k][1]));await beat();}
  const par=gl.getExtension('KHR_parallel_shader_compile');
  for(const k in P){if(par)while(!gl.getProgramParameter(P[k].p,par.COMPLETION_STATUS_KHR))await beat();ready(gl,P[k]);await beat();}
  // ---------- geometry
  const arr=k=>{const d=idx[k],C={i2:Int16Array,u2:Uint16Array,i1:Int8Array,u4:Uint32Array}[d.t];return new C(bin,d.o,d.n);};
  const buf=(d,t=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b;};
  const vao=(at,ix)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);at.forEach(([b,n,t,norm,st],i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,norm,st||0,0);});gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf(ix,gl.ELEMENT_ARRAY_BUFFER));const o={v,n:ix.length,t:ix instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};gl.bindVertexArray(null);return o;};
  const plain=k=>{const q=arr(k+'.p'),d=idx[k],p=new Float32Array(q.length/4*3);for(let i=0;i<q.length/4;i++)for(let c=0;c<3;c++)p[i*3+c]=q[i*4+c]*d.s+d.c[c];return vao([[buf(p),3,gl.FLOAT,false]],arr(k+'.i'));};
  const G={sharp:plain('sharp')};await beat();G.scrap=plain('scrap');await beat();Object.assign(G,{page:vao([[buf(new Float32Array([-400,-300,0,300,-300,0,300,400,0,-400,400,0])),3,gl.FLOAT,false]],new Uint16Array([0,1,2,0,2,3]))});
  for(const k of ['thorax','tail','head','coil','ant','femur','tibia','foot']){const d=idx[k];G[k]=vao([[buf(arr(k+'.p')),4,gl.SHORT,true],[buf(arr(k+'.n')),3,gl.BYTE,true,4]],arr(k+'.i'));G[k].box=[...d.c,d.s];await beat();}
  const grid=(nx,ny)=>{const a=new Uint16Array((nx-1)*(ny-1)*6);let k=0;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const p=j*nx+i;a.set([p,p+1,p+nx+1,p,p+nx+1,p+nx],k);k+=6;}return a;};
  const gi=grid(...idx.grid),sheets=[];for(const i of [0,1,2,3]){await beat();sheets.push(({...vao([[buf(arr('sh'+i+'.a')),4,gl.UNSIGNED_SHORT,true],[buf(arr('sh'+i+'.b')),2,gl.SHORT,true]],gi),...idx['sh'+i],tex:idx['sh'+i].kind==='aft'?1:0}));}await beat();
  {const ss=[];for(let i=0;i<=8;i++)ss.push(i*.02);for(let i=1;i<=14;i++)ss.push(.16+i*1.02);for(let i=1;i<=26;i++)ss.push(14.44+i*.17);for(const v of [22,30,44,60,80,110,140])ss.push(v);const na=180,p=new Float32Array(ss.length*(na+1)*2);ss.forEach((v,j)=>{for(let i=0;i<=na;i++){p[(j*(na+1)+i)*2]=v;p[(j*(na+1)+i)*2+1]=i/na*TAU;}});G.pen=vao([[buf(p),2,gl.FLOAT,false]],grid(na+1,ss.length));}await beat();
  // ---------- light
  const zc=DIR,xc=V.norm(V.cross([0,0,1],zc)),yc=V.cross(zc,xc),C=[-26,-14,8];
  const sunVP=new Float32Array([2*xc[0]/SPAN,2*yc[0]/SPAN,-2*zc[0]/DEPTH,0,2*xc[1]/SPAN,2*yc[1]/SPAN,-2*zc[1]/DEPTH,0,2*xc[2]/SPAN,2*yc[2]/SPAN,-2*zc[2]/DEPTH,0,-2*V.dot(C,xc)/SPAN,-2*V.dot(C,yc)/SPAN,2*V.dot(C,zc)/DEPTH,1]);
  const map=n=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,n,n);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);return{t,f,n};};
  const dyn=map(phone?1024:2048),stat=map(phone?1024:2048);
  const use=(p,o)=>{gl.useProgram(P[p].p);set(gl,P[p],o);return P[p];},draw=g=>{gl.bindVertexArray(g.v);gl.drawElements(gl.TRIANGLES,g.n,g.t,0);};
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,stat.f);gl.viewport(0,0,stat.n,stat.n);gl.clear(gl.DEPTH_BUFFER_BIT);use('plateD',{uSunVP:sunVP,uM:T(0,0,0)});draw(G.sharp);draw(G.scrap);gl.flush();await beat();
  const bind=(u,t)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);};
  // ---------- picture sizes
  let W=0,Hh=0,rt=null,quality=1,asp=1.6;
  function size(){const r=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,phone?2:2)*quality;let w=Math.round(r.width*d),h=Math.round(r.height*d);const k=Math.min(1,2576/w);w=Math.max(2,Math.round(w*k));h=Math.max(2,Math.round(h*k));asp=r.width/r.height;if(w===W&&h===Hh)return;W=w;Hh=h;cv.width=w;cv.height=h;
    if(rt){gl.deleteTexture(rt.t);gl.deleteFramebuffer(rt.a);gl.deleteFramebuffer(rt.b);gl.deleteRenderbuffer(rt.c);gl.deleteRenderbuffer(rt.d);}
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,7,gl.RGBA16F,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    const a=gl.createFramebuffer(),b=gl.createFramebuffer(),c=gl.createRenderbuffer(),e=gl.createRenderbuffer(),n=Math.min(w>1900?2:4,gl.getParameter(gl.MAX_SAMPLES));
    gl.bindFramebuffer(gl.FRAMEBUFFER,a);gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGBA16F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.bindRenderbuffer(gl.RENDERBUFFER,e);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,e);
    gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);rt={t,a,b,c,d:e};}
  // ---------- camera: the plate's camera, cropped and moved like a photograph, so nothing in it ever bends
  const plateP=(()=>{const f=LENS/18,n=40,r=400;return new Float32Array([f,0,0,0,0,f*ASP,0,0,0,0,-(r+n)/(r-n),-1,0,0,-2*r*n/(r-n),0]);})(),view=inv(CAM),plateVP=mul(plateP,view),eye=CAM.slice(12,15),fwd=V.mul(CAM.slice(8,11),-1);
  const cam={x:0,y:0,w:.8,tx:0,ty:0,tw:.8,vx:0,vy:0,vw:0,sx:0,sy:0,sz:0};let VP=plateVP,half=[1,1];
  const ndc=p=>{const q=plateVP,w=q[3]*p[0]+q[7]*p[1]+q[11]*p[2]+q[15];return[(q[0]*p[0]+q[4]*p[1]+q[8]*p[2]+q[12])/w,(q[1]*p[0]+q[5]*p[1]+q[9]*p[2]+q[13])/w];};
  // a wide picture frames by width, an upright one by height
  const shot=(p,h,wp)=>{let hw=asp>1.15?h*asp/ASP:wp,hh=hw*ASP/asp;if(hh>.985){hw*=.985/hh;hh=.985;}if(hw>.99){hh*=.99/hw;hw=.99;}const n=ndc(p),lx=.995-hw,ly=.995-hh;return[Math.max(-lx,Math.min(lx,n[0])),Math.max(-ly,Math.min(ly,n[1])),hw];};
  // ---------- state
  const pen={x:0,tx:0,A:0,h:0,v:0,A0:0,lift:0,push:0},hand={on:false,px:0,py:0,hx:0,hy:0,inside:false,moved:0,t:0};
  let time=0,mode='cut',mt=0,cut=0,still=!!opt.still,turned=0;
  const mount=M(T(0,0,H+CAP),RY(ANG));
  const sheetPt=(p,u,R)=>{const a=p.adv<1.5?-Math.max(0,p.adv-u)*p.span:(u-p.u0)*p.span,q=p.q,f=a/q,c=cos(f),s_=sin(f),k=Math.sqrt(1-q*q);let x=(1-q*q*(1-c))*R,y=q*s_*R,z=q*k*(1-c)*R+p.bend*(R/18)**2;const r=p.roll+p.twist*R/18,cr=cos(r),sr=sin(r);[y,z]=[y*cr-z*sr,y*sr+z*cr];const cl=cos(p.lead),sl=sin(p.lead);return[x*cl-y*sl,x*sl+y*cl,z];};
  const P0=i=>({adv:0,u0:1,span:TEETH[i]/6*FULL,q:.40,morph:0,lead:0,roll:0,bend:0,flex:0,twist:0,dir:sheets[i].side,shift:0,flare:0});
  // one wing of the insect, the numbers of the film's rig
  function wing(i,o,rootM){const d=sheets[i],j=d.kind==='aft'?1:0,sd=d.side,yr=o.lift+j*(o.lag-3)+sd*(o.side_lag||0),an=(j?.125:-.072)+(o.swept||0)+(j?.06:-.22)*(o.fold||0)-.047*(o.beat||0);
    const p={adv:2,u0:.5,span:d.span,q:mix(sin(.5*PI-o.curl*(1-.39*j)*1.367),.25+.03*j,(o.fold||0)),morph:1,lead:sd*(d.center+an),roll:sd*o.roll*(1-1.5*j)+(o.fold||0)*(o.side||0),bend:o.bend*(1-.23*j)-.26*j,flex:o.flex*(1-.28*j),twist:sd*.12*sin((o.beat||0)*1.5+.47*j),dir:sd,shift:d.shift,flare:j?-.165:.3};
    return{p,M:M(rootM,T(sd*(.55-.03*j),.64-.855*j,.51-.46*j),RY(-sd*yr*PI/180),RX((-2+3.6*j)*PI/180+.015*cos((o.t||0)*6+sd)),sd<0?RZ(PI):T(0,0,0))};}
  const LIE={lift:3,lag:-1.7,curl:.955,bend:-.09,roll:.17,flex:.155,swept:.09,fold:1,beat:0};
  const NEST=cv.clientWidth/Math.max(1,cv.clientHeight)<1.15?[-33.6,-27]:[-24,-22.6];
  const YAW=.2,rest=[[-7.5,-3.5,2.1,.3],[3.5,-7.5,-.95,-.35],[-6.6,6.2,1.15,-.3],[7.5,2.8,-1.75,.42]];
  const lowest=(w)=>{let z=1e9;for(let a=0;a<=12;a++)for(const R of [.3,6,12,18])z=Math.min(z,tp(w.M,sheetPt(w.p,a/12,R))[2]);return z;};
  const lying=rest.map(([x,y,r,sd],i)=>{const w=wing(i,{...LIE,side:sd},M(T(NEST[0]+x,NEST[1]+y,0),RZ(YAW+r)));const z=lowest(w);w.M[14]+=.12-z;return w;});
  let sh4;const fresh=()=>{sh4=[0,1,2,3].map(i=>({mode:'wait',t:0,p:P0(i),M:null,j:i}));};fresh();
  const cutM=(j,a=1)=>M(mount,T(0,.001,.034+j*.02),RX(.66+.3*a*a+.014*j),RZ(PI));
  const bug={on:false,pos:[0,0,0],vel:[0,0,0],yaw:0,bank:0,pitch:0,phase:0,age:0,perch:0,o:null,near:0,sip:0};
  // ---------- crumbs
  const ND=phone?70:150,dust=[],dP=new Float32Array(ND*4),dC=new Float32Array(ND*4),dv=gl.createVertexArray(),db=[gl.createBuffer(),gl.createBuffer()];gl.bindVertexArray(dv);db.forEach((b,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,ND*16,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,0,0);});gl.bindVertexArray(null);
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<ND;i++)dust.push({p:[0,0,-9],v:[0,0,0],r:.05,k:0,a:0,life:0,air:i<(phone?16:34)});
  for(const d of dust)if(d.air){d.p=[mix(-75,25,rnd()),mix(-45,20,rnd()),mix(4,40,rnd())];d.r=mix(.09,.26,rnd());d.a=mix(.05,.16,rnd());d.k=3;d.s=rnd()*9;}
  let dn=0;const crumb=(p,v,r,k)=>{for(let n=0;n<dust.length;n++){dn=(dn+1)%dust.length;if(!dust[dn].air)break;}Object.assign(dust[dn],{p:[...p],v:[...v],r,k,a:1,life:0});};
  const SCRAP=[.9,1,.78],DCOL=[[.05,.05,.052],[.62,.33,.13],[.95,.5,.03],[1.6,1.15,.6]];
  // ---------- the hand and the knife
  const end=()=>START[cut+1]/6;
  const corner=a=>{const x=Math.abs(((a*6)%1+1)%1-.5)*2;return x**4;};              // 1 where an edge of the hexagon meets the blade
  function wood(dt){
    const n=Math.max(1,Math.ceil(dt/.004)),d=dt/n,A1=pen.A;let slip=0;
    const biting=mode==='cut'&&pen.x>-.6&&cut<4;
    for(let i=0;i<n;i++){
      const x=pen.h-pen.A,hard=biting?1:.18,F=(.0125+.017*corner(pen.A))*hard,kin=.56;
      if(Math.abs(pen.v)<.02&&Math.abs(x)<F){pen.v=0;continue;}
      const s_=Math.sign(pen.v||x),acc=4200*(x-s_*F*kin)-78*pen.v;let v=pen.v+acc*d;if(pen.v&&Math.sign(v)!==Math.sign(pen.v)&&Math.abs(x)<F)v=0;if(pen.v===0)slip=1;pen.v=v;pen.A+=v*d;
      if(biting&&pen.A>=end()){pen.A=Math.max(pen.A,end());snap();}
    }
    const sp=(pen.A-A1)/Math.max(dt,.001);
    if(slip&&biting&&hand.on)emit('tick',{k:.5+corner(pen.A)*.5});
    emit('turn',{speed:biting?sp:sp*.25,k:corner(pen.A),on:biting,press:pen.h-pen.A});
    if(biting&&sp>.05){if(rnd()<dt*26*Math.min(2,sp*2)){const x=-rnd()*17,p=tp(mount,[x,.3,.1]);crumb(p,[mix(-6,6,rnd()),mix(-16,2,rnd()),mix(4,26,rnd())],mix(.04,.13,rnd()**3),x>-4.6?0:rnd()<.16?2:1);}}
    return sp;}
  function snap(){const s_=sh4[cut];s_.p.adv=2;s_.p.u0=1;s_.mode='fall';s_.t=0;s_.M=cutM(0);s_.M0=s_.M;s_.w=[pen.v];emit('snap',{i:cut});dropped=time;
    for(let i=0;i<9;i++)crumb(tp(mount,[-rnd()*12,0,.4]),[mix(-14,14,rnd()),mix(-26,6,rnd()),mix(10,46,rnd())],mix(.04,.12,rnd()),rnd()<.5?0:1);
    opt.say&&opt.say('fall',cut+1);cut++;if(cut===4){mode='wait';mt=0;pen.h=pen.A;}}
  const FALL=1.28;
  function shaving(s_,i,dt){
    if(s_.mode==='cut'){s_.p.adv=(pen.A*6-START[i])/TEETH[i];const ch=sin(TAU*6*pen.A)*Math.min(1,Math.abs(pen.v));s_.M=cutM(ch,s_.p.adv);s_.p.q=s_.q=.40+.15*s_.p.adv**2+.012*sin(s_.p.adv*9)+.02*Math.max(0,pen.h-pen.A)*10;return;}
    if(s_.mode==='fall'){s_.t+=dt;const t=s_.t,k=sat(t/FALL),L=lying[i],e=smooth5(.05,1,k),spring=Math.exp(-7*t)*sin(34*t);
      const a=P0(i);a.adv=2;a.q=s_.q||.55;const p={};for(const n in L.p)p[n]=n==='adv'?2:n==='dir'?L.p.dir:mix(a[n],L.p[n],e);p.q=mix(a.q,L.p.q,e)*(1+.2*spring)+.05*sin(t*13)*Math.exp(-2.5*t)*k;s_.p=p;
      const ca=sheetPt({...a,twist:0},.5,10.5),cb=sheetPt(L.p,.5,10.5),c=sheetPt(p,.5,10.5),p0=tp(s_.M0,ca),pT=tp(L.M,cb);
      // it springs up off the steel, sways like paper, and lands on one corner
      const up=slim()?10+i:i%2?2.5:7,x=mix(p0[0],pT[0],smooth(0,1,k))+4.2*sin(k*PI*2.1+i)*k*(1-k)*2.2,y=mix(p0[1],pT[1],k**1.25)-3*sin(k*PI),z=mix(p0[2],pT[2],k*k*(1.9-.9*k))+up*4*k*(1-k)*(1-.25*k);
      const q=slerp(quat(s_.M0),quat(L.M),smooth(0,1,k)),b=1-k,w=sin(PI*Math.min(1,k*1.02));
      const land=Math.max(0,t-FALL),wob=Math.exp(-5.5*land)*sin(21*land);
      const spin=M(RX((i%2?-1:1)*(1.15*w+.5*sin(k*PI*3)*b)+wob*.1),RY(.9*w*b*2-.07*wob),RZ((i%2?1:-1)*1.9*w*b));
      s_.M=M(T(x,y,z+Math.abs(wob)*.7),spin,fromQ(q),T(-c[0],-c[1],-c[2]));
      if(k>=1&&!s_.hit){s_.hit=1;emit('land',{i});for(let n=0;n<7;n++)crumb([pT[0]+mix(-9,9,rnd()),pT[1]+mix(-7,7,rnd()),.2],[mix(-9,9,rnd()),mix(-9,9,rnd()),mix(4,16,rnd())],mix(.03,.09,rnd()),rnd()<.6?0:1);}
      if(land>.9){s_.mode='lie';s_.M=L.M;s_.p=L.p;}return;}
  }
  // ---------- the insect: poses from the film
  const beatNow=()=>cos(TAU*bug.phase);
  function flying(pw,ret){const b=beatNow(),t=sin(TAU*bug.phase);return{lift:26+45*b*pw+10*(1-pw),lag:Math.min(3.8,(-3+6.1*t)*pw),curl:.162-.043*t,bend:-.17+1.94*t*pw,roll:-.05,flex:.73*t*pw,t:time,beat:b*pw,retract:ret,nod:-.16+.102*b,feel:-.19+.08*t,lean:.07*sin(time*3.8),side_lag:3.7*sin(time*3.8),swept:-.03,fold:0};}
  function birth(f){const aw=smooth(160,185,f),un=smooth5(196,229,f),sp=gauss(f,211,9),sit=smooth(153,201,f),qv=gauss(f,154,2.4)+.5*gauss(f,165,2),hop=smooth(258,269,f),tr=sin(f*1.21)*gauss(f,201,11);
    const o={lift:3+6*aw+25*sp+3.2*un+4.6*qv+6*gauss(f,239,6)+3.8*gauss(f,252,5.3),lag:-1.7,curl:mix(.955,.196,un),bend:-.09+.48*un,roll:.17-.221*un,flex:.155,t:time,beat:0,retract:1-sit,nod:-.51+.64*aw-.201*gauss(f,183,3),feel:-.46+.35*aw+.31*gauss(f,169,2.1)-.18*gauss(f,180,3.6),lean:.17*sin(f*.154),side_lag:1.14*tr+2.5*sp,swept:.09*(1-un),fold:1-un};
    if(hop){bug.phase=0;const a=flying(1,0);for(const k in a)o[k]=mix(o[k],a[k],hop);o.lift=mix(3+3.2,70,hop)+0;}
    o.retract=0;o.h=1.12+.898*sit-.26*gauss(f,265,2.5);return o;}
  function resting(t,near){const br=gauss(t%7,2.6,.45)+.6*gauss(t%11,8,.5);return{lift:79-34*br+2.3*sin(t*4.7)*.6+5.2*gauss(t,.38,.13)-16*near*(.5+.5*sin(t*9)),lag:-1.8-1.2*sin(t*5)*.5,curl:.236+.038*sin(t*2.1),bend:-.95-.41*sin(6*t)*.5,roll:.015,flex:.13*cos(t*3),t:time,beat:0,retract:0,nod:.035-.368*bug.sip-.13*gauss(t,.13,.11),feel:.036-.316*bug.sip+.142*gauss(t,.5,.1),lean:-.098+.135*sin(1.3*t),side_lag:1.3*sin(t*2.5),swept:-.052,fold:0};}
  const mixO=(a,b,t)=>{const o={};for(const k in b)o[k]=mix(a[k]??0,b[k],t);return o;};
  const legRest=(sd,i,pr)=>{const x=(pr?[.33,.62,.88]:[1.47,2.04,2.5])[i];let y=[1.69,.02,-2.51][i];if(pr&&sd<0)y+=[-.39,.38,.51][i];const z=(pr?[-2.025,-2.119,-2.101]:[-2.01,-2.01,-2.01])[i],r=[x*sd,y,z],pad=pr&&sd<0&&i===1?[.106*sd,-.21,.19]:[.096*sd,-.37+.294*i,.126],hip=[.48*sd,1.05-i*.83,-.43],kn=V.add(hip,[sd*(.51+i*.25)*(pr?.86:1),.42-i*.82,-.32-i*.052]);return{r,pad,hip,a:V.len(V.sub(kn,hip)),b:V.len(V.sub(V.sub(kn,r),pad))};};
  const LEG=[false,true].map(pr=>[-1,1].map(sd=>[0,1,2].map(i=>legRest(sd,i,pr))));
  function leg(sd,i,fold,height,pr,dt){const L=LEG[pr?1:0][sd<0?0:1][i];let toe=[...L.r];
    if(pr){const ph=smooth(.7+.12*sd,1.08+.12*sd,dt);let li=0;if(i===0){toe[1]+=.232*ph;toe[0]*=1-.17*ph;li=.238*sin(ph*PI);}if(i===1){toe[1]+=.144*ph;li=.152*sin(ph*PI);}const pt=-.18,x=-3.45+toe[1]*cos(pt)-toe[2]*sin(pt),R=CAP-SLOPE*x,z=FLAT+Math.sqrt(Math.max(0,R*R-toe[0]*toe[0]))+li;toe[2]=(z-6.13-toe[1]*sin(pt))/cos(pt);}
    else if(height!=null){toe[2]=-height+.008;toe[0]+=sd*(2.018-height)*.27;}
    const fly=[(1.04+.23*i)*sd,.07-i*1.356,-1.41+.125*i+.143*sin(time*12+sd+i*.81)],f=sat(fold+(.136*(i-1)+.064*sd)*sin(PI*fold));toe=V.mix(toe,fly,f);const pad=V.mix(L.pad,[.075*sd,.361,.094],f),an=V.add(toe,pad),de=V.sub(an,L.hip),d=Math.max(.01,V.len(de)),ax=V.mul(de,1/d),po=[.46*sd,1.29-.79*i,.839],no=V.norm(V.sub(po,V.mul(ax,V.dot(po,ax)))),al=Math.min(L.a*.97,Math.max(-.04,(L.a*L.a-L.b*L.b+d*d)/(2*d))),kn=V.add(V.add(L.hip,V.mul(ax,al)),V.mul(no,Math.sqrt(Math.max(.001,L.a*L.a-al*al))));return[[L.hip,kn],[kn,an],[an,toe]];}
  // parts of the insect with their matrices for this picture
  let parts=[];
  function body(rm,o,pr,dt){const t=time,hd=M(rm,T(0,1.87,.052),E(o.nod+.036*sin(5*t),-.051*cos(2*t),o.lean+.033*sin(t*3.64))),tl=M(rm,T(0,-1.04,.04),RX(.08*o.beat+.135*o.retract+.026*sin(5.8*t)));parts=[['thorax',rm],['tail',tl],['head',hd],['coil',M(hd,T(0,.55,-.33),RX(.9*bug.sip),S(1,1+.15*bug.sip,1+1.9*bug.sip))]];
    for(const s_ of [-1,1])parts.push(['ant',M(hd,T(s_*.29,.36,.49),E(.073*sin(4.8*t+s_)+o.feel,0,.082*sin(6.3*t+s_*.72)+.105*s_*o.feel-s_*(o.tuck||0)*1.9),S(s_,1,1))]);
    for(const s_ of [-1,1])for(let i=0;i<3;i++){const b=leg(s_,i,o.retract,o.h,pr,dt);['femur','tibia','foot'].forEach((n,k)=>parts.push([n,M(rm,bone(...b[k]))]));}}
  // ---------- where the hand is, in the air above the page
  const AIR=[-28,-15,15];
  function handAir(){const nx=(hand.hx*2-1)*half[0]+cam.x,ny=(1-hand.hy*2)*half[1]+cam.y,f=LENS/18,d=[CAM[0]*nx/f+CAM[4]*ny/(f*ASP)-CAM[8],CAM[1]*nx/f+CAM[5]*ny/(f*ASP)-CAM[9],CAM[2]*nx/f+CAM[6]*ny/(f*ASP)-CAM[10]],k=V.dot(V.sub(AIR,eye),fwd)/V.dot(d,fwd);return V.add(eye,V.mul(d,k));}
  const perchAt=()=>[pen.x-3.45,0,H+pen.lift-FLAT+6.13];
  let fly={t:0,idle:0,stage:0};
  const box=[0,0,0,0];                                   // how far the wings reach on the picture: left, right, down, up
  function reach(rm,dt){const c=ndc(bug.pos);let n=[0,0,0,0];for(let i=0;i<4;i++){const w=wing(i,bug.o,rm);for(const u of [0,.25,.5,.75,1]){const q=ndc(tp(w.M,sheetPt(w.p,u,20.5)));n=[Math.max(n[0],c[0]-q[0]),Math.max(n[1],q[0]-c[0]),Math.max(n[2],c[1]-q[1]),Math.max(n[3],q[1]-c[1])];}}
    for(let k=0;k<4;k++)box[k]=Math.max(n[k],box[k]-dt*.05);}
  const inside=p=>{const q=ndc(p),m=.035,lo=[cam.x-half0()[0]+box[0]+m,cam.y-half0()[1]+box[2]+m],hi=[cam.x+half0()[0]-box[1]-m,cam.y+half0()[1]-box[3]-m],c=[0,1].map(k=>lo[k]>hi[k]?(lo[k]+hi[k])/2:Math.max(lo[k],Math.min(hi[k],q[k]))),d=V.dot(V.sub(p,eye),fwd),f=LENS/18,dx=(c[0]-q[0])*d/f,dy=(c[1]-q[1])*d/(f*ASP);return V.add(p,V.add(V.mul(CAM.slice(0,3),dx),V.mul(CAM.slice(4,7),dy)));};
  const half0=()=>[cam.w,cam.w*ASP/asp];
  function flight(dt){
    bug.age+=dt;fly.t+=dt;fly.idle+=dt;const leave=mode==='leave';let to,sp=1;
    const pc=perchAt();
    if(leave){to=[20,-10,90];sp=1.5;}
    else if(fly.t<1.15)to=slim()?[-38,-17,18]:[-42,-16,20];
    else if(fly.t<2.1)to=slim()?[-24,-20,17]:[-9,-17,22];
    else if(hand.inside&&fly.stage===0&&(fly.idle<1.2||fly.t<3.2)&&fly.t<7.5){const h=handAir();to=V.add(h,[3.2*sin(time*2.3),2.4*cos(time*1.9),2.5*sin(time*3.1)]);}
    else{fly.stage=1;const k=smooth(0,1.1,fly.land=(fly.land||0)+dt);to=V.add(pc,V.mul([-7+3*k,-2,9],1-k));sp=mix(1,1.35,k);}
    if(!leave&&!(fly.stage===1&&fly.land>1.5)){to=inside(to);}
    const near=fly.stage===1?1-sat(V.len(V.sub(pc,bug.pos))/16):0,acc=V.sub(V.mul(V.sub(to,bug.pos),15*sp),V.mul(bug.vel,mix(4.6,8.2,near)));const am=V.len(acc),lim=leave?420:330;const a=am>lim?V.mul(acc,lim/am):acc;
    bug.vel=V.add(bug.vel,V.mul(a,dt));bug.pos=V.add(bug.pos,V.mul(bug.vel,dt));if(!leave&&!(fly.stage===1&&fly.land>1.5)){const q=inside(bug.pos);bug.pos=V.mix(bug.pos,q,Math.min(1,dt*14*smooth(0,.25,fly.t)));}if(bug.pos[2]<5&&!near)bug.pos[2]=mix(bug.pos[2],5,.1);
    bug.phase+=dt*(2.75+.012*Math.min(150,Math.max(0,a[2]+60))+.5*near);
    const v=bug.vel,sd=Math.hypot(v[0],v[1]),want=sd>4?Math.atan2(-v[0],v[1]):bug.yaw,wrap=x=>x-TAU*Math.round(x/TAU);
    const yt=fly.stage===1?bug.yaw+wrap(mix(0,wrap(-PI/2-bug.yaw),1)):want;const dy=wrap(yt-bug.yaw);bug.yaw+=dy*Math.min(1,dt*(fly.stage===1?4.5:4.2));bug.bank+=(Math.max(-.7,Math.min(.7,-dy*.55))*(1-near)-bug.bank)*Math.min(1,dt*6);bug.pitch+=(mix(.26+.3*sat(v[2]/60),-.18,near)-bug.pitch)*Math.min(1,dt*7);
    const pw=1-.55*near-.5*smooth(8,40,-v[2])*(1-near);bug.o=flying(pw,1-near**3);
    if(fly.stage===1&&!leave&&V.len(V.sub(pc,bug.pos))<.75&&V.len(bug.vel)<16){mode='perch';mt=0;bug.from={p:bug.pos,y:bug.yaw,b:bug.bank,i:bug.pitch,o:bug.o};bug.perch=0;emit('perch',{});opt.say&&opt.say('perch');}
    if(leave&&bug.pos[2]>62){bug.on=false;mode='cut';}
    const bob=.7*(1-cos(TAU*bug.phase))*(1-near);
    const rm=M(T(bug.pos[0],bug.pos[1],bug.pos[2]+bob),E(bug.pitch,bug.bank,bug.yaw));reach(rm,dt);return rm;}
  let wasDown=1;
  function beats(){const b=beatNow();if(b<0&&wasDown>=0)emit('flap',{k:mode==='perch'?.3:1,x:bug.pos[0]});wasDown=b;}
  // ---------- one step
  function step(dt){
    time+=dt;mt+=dt;
    if(cut<4&&sh4[cut].mode==='wait'&&mode==='cut'&&pen.A*6-START[cut]>1e-4){sh4[cut].mode='cut';}
    wood(dt);
    for(let i=0;i<4;i++)shaving(sh4[i],i,dt);
    parts=[];
    if(mode==='wait'&&sh4[3].hit&&sh4[3].t>FALL+.25){mode='open';mt=0;emit('wake',{});opt.say&&opt.say('open');bug.on=true;}
    if(mode==='open'){
      const g=smooth5(.15,1.15,mt),f=148+Math.max(0,mt-.35)*(mt<.35?0:34),o=birth(Math.min(f,270));
      o.tuck=1-smooth(1.0,1.75,mt);
      const up=smooth(.5,1.2,mt),rz=mix(-1.9,o.h,up);const rm=M(T(NEST[0],NEST[1],rz),RZ(YAW));
      for(let i=0;i<4;i++){const [x,y,r,sd]=rest[i],k=1-g,j=Math.exp(-(((mt-.22-i*.07)/.09)**2)),w=wing(i,{...o,side:sd*k},M(T(NEST[0]+x*k,NEST[1]+y*k,mix(0,o.h,g)),RZ(YAW+r*k+j*.06)));
        if(k>.001){const z=lying[i].M[14]-wing(i,{...LIE,side:sd},T(0,0,0)).M[14];w.M[14]+=z*k+j*.5;}sh4[i].p=w.p;sh4[i].M=w.M;sh4[i].mode='wing';}
      if(mt>.45)body(rm,o,false,0);
      if(f>=269){mode='fly';mt=0;fly={t:0,idle:hand.inside?0:9,stage:0,land:0};bug.pos=[NEST[0],NEST[1],o.h];bug.vel=[2,10,34];bug.yaw=YAW;bug.pitch=0;bug.bank=0;bug.phase=0;emit('rise',{});}
      if(mt>1.7)pen.tx=OUT;
    }else if(mode==='fly'||mode==='leave'){const rm=flight(dt);if(bug.on){body(rm,bug.o,false,0);for(let i=0;i<4;i++){const w=wing(i,bug.o,rm);sh4[i].p=w.p;sh4[i].M=w.M;sh4[i].mode='wing';}beats();}
      if(mode==='leave'&&mt>.15)pen.tx=0;if(!bug.on)begin();}
    else if(mode==='perch'){
      const k=smooth(0,.38,mt),pc=perchAt(),near=bug.near;const s0=bug.sip;bug.sip=smooth5(1.5,2.1,mt%9)*(1-smooth5(3.2,4.1,mt%9));if(s0<.8&&bug.sip>=.8)emit('sip',{});
      const o=mixO(bug.from.o,resting(mt,near),k);o.h=null;
      const P_=V.mix(bug.from.p,pc,smooth(0,.16,mt)),rm=M(T(P_[0],P_[1],P_[2]-.25*gauss(mt,.1,.07)),E(mix(bug.from.i,-.18,k),mix(bug.from.b,0,k),mix(bug.from.y,-PI/2+TAU*Math.round((bug.from.y+PI/2)/TAU),k)),RZ(0));
      body(rm,o,true,mt);for(let i=0;i<4;i++){const w=wing(i,o,rm);sh4[i].p=w.p;sh4[i].M=w.M;}
      if(Math.abs(pen.h-pen.A)>.02||hand.restart){scare();}
    }
    // pencil in and out
    const px0=pen.x;pen.x+=(pen.tx-pen.x)*(1-Math.exp(-dt*(pen.tx<pen.x?3.1:6.5)));if(Math.abs(pen.tx-pen.x)<.02)pen.x=pen.tx;const k=sat(-pen.x/36);pen.lift=2.2*sin(PI*k)*.6+.8*smooth(.7,1,k);if(pen.tx===0&&px0<-.9&&pen.x>=-.9)emit('seat',{});
    const ps=hand.on&&mode==='cut'?1:0;pen.push+=(ps-pen.push)*Math.min(1,dt*14);
    for(const d of dust){if(d.air){d.p[0]+=dt*(1.1+.8*sin(time*.5+d.s));d.p[2]+=dt*(.5*sin(time*.7+d.s*3)-.25);d.p[1]+=dt*.7*cos(time*.4+d.s*2);if(d.p[0]>28)d.p[0]=-76;if(d.p[2]<2)d.p[2]=38;continue;}
      if(d.a<=0)continue;d.life+=dt;if(d.p[2]>.03){d.v[2]-=300*dt;d.v[0]*=.985;d.v[1]*=.985;for(let c=0;c<3;c++)d.p[c]+=d.v[c]*dt;if(d.p[2]<.03){d.p[2]=.03;if(d.v[2]<-25){d.p[2]=.05;d.v[2]*=-.25;}}}if(d.life>7)d.a=Math.max(0,1-(d.life-7));}
    camera(dt);}
  function begin(){fresh();cut=0;const t=Math.ceil(pen.A*6-1e-4)/6;START.forEach((_,i)=>0);pen.A-=t;pen.h-=t;if(pen.A<0){pen.h-=pen.A;pen.A=0;}mode='cut';mt=0;bug.on=false;emit('again',{});}
  function scare(){hand.restart=false;if(mode!=='perch')return;mode='leave';mt=0;bug.vel=[-10,-14,52];bug.pos=perchAt();bug.yaw=-PI/2;bug.phase=.1;fly.stage=0;bug.sip=0;pen.h=pen.A;emit('rise',{});opt.say&&opt.say('again');}
  const slim=()=>asp<1.15;let dropped=-9,pile=0;
  function camera(dt,jump){let s_;if(mode==='cut'&&!bug.on||mode==='leave'){pile+=((mode==='leave'||cut>0?1:0)-pile)*Math.min(1,dt*(time-dropped<1.5?3.4:1.5));const q=smooth(0,1,pile);s_=shot([mix(slim()?-20:-27.5,slim()?-24:-25,q),mix(-4.2,slim()?-16.5:-10.9,q),mix(8,4,q)],mix(.57,.75,q),mix(.44,.47,q));}else if(mode==='wait')s_=shot([slim()?-27:-25,slim()?-17.5:-12,4],.75,.48);else if(mode==='open')s_=shot([slim()?-30.5:-25,slim()?-21.5:-18,6],mix(.75,.72,smooth(0,3,mt)),.48);else if(mode==='fly')s_=slim()&&fly.stage===1?shot([-45.5,-5,13],.8,.56):shot([slim()?-32:-28,-10,10],.84,.56);else s_=slim()?shot([-45.5,-4,14],.8,.5):shot([-41,-3,15],mix(.78,.56,smooth(.2,3.2,mt)),mix(.48,.36,smooth(.2,3.2,mt)));
    [cam.tx,cam.ty,cam.tw]=s_;if(jump){cam.x=cam.tx;cam.y=cam.ty;cam.w=cam.tw;cam.vx=cam.vy=cam.vw=0;}
    else for(const k of ['x','y','w']){const w=hand.on&&mode==='cut'?1.6:2.6;cam['v'+k]+=((cam['t'+k]-cam[k])*w*w-2*w*cam['v'+k])*dt;cam[k]+=cam['v'+k]*dt;}
    half=[cam.w,cam.w*ASP/asp];VP=mul(new Float32Array([1/half[0],0,0,0,0,1/half[1],0,0,0,0,1,0,-cam.x/half[0],-cam.y/half[1],0,1]),plateVP);}
  // ---------- draw
  const render=()=>{for(const _ of paint());};
  function* paint(){
    size();yield;half=[cam.w,cam.w*ASP/asp];
    const list=[];for(let i=0;i<4;i++){const s_=sh4[i];if(warm||s_.M&&(s_.mode!=='cut'||s_.p.adv>.002)&&(s_.mode!=='wing'||bug.on)){const p=s_.p,d=sheets[i];list.push([d,{uM:s_.M,uS0:[p.adv,p.u0,p.span,p.q],uS1:[p.morph,p.lead,p.roll,p.bend],uS2:[p.flex,p.twist,p.dir,0],uS3:[p.shift,d.teeth,0,p.flare]}]);}}
    const pm=M(T(pen.x+.12*pen.push-.1*(1-pen.push)*(mode==='cut'?1:0),0,H+pen.lift),RX(PI/6-TAU*pen.A)),shudder=sin(TAU*6*pen.A)*Math.min(.6,Math.abs(pen.v)*.35);
    gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER,dyn.f);gl.viewport(0,0,dyn.n,dyn.n);gl.clear(gl.DEPTH_BUFFER_BIT);
    use('penD',{uSunVP:sunVP,uM:pm});draw(G.pen);yield;use('sheetD',{uSunVP:sunVP});for(const [d,u] of list){set(gl,P.sheetD,u);draw(d);}
    yield;use('bodD',{uSunVP:sunVP});for(const [n,m] of parts){if(n==='foot')continue;set(gl,P.bodD,{uM:m,uBox:G[n].box});draw(G[n]);}
    yield;gl.bindFramebuffer(gl.FRAMEBUFFER,rt.a);gl.viewport(0,0,W,Hh);gl.clearColor(.02,.02,.02,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    [tx.env,dyn.t,stat.t,tx.leaf].forEach((t,i)=>bind(i,t));
    const px=W/(104*cam.w),focus=mode==='perch'||mode==='fly'?V.dot(V.sub(bug.on?bug.pos:[0,0,0],eye),fwd):150;foc+=((mode==='perch'?focus:153)-foc)*.06;
    const bl=[];for(const [d,u] of list){const p=sheetPt({adv:u.uS0[0],u0:u.uS0[1],span:u.uS0[2],q:u.uS0[3],lead:u.uS1[1],roll:u.uS1[2],bend:u.uS1[3],twist:0},.5,9);bl.push(...tp(u.uM,p),5.2*Math.min(1,u.uS0[0]));}if(bug.on)bl.push(...(mode==='open'?[NEST[0],NEST[1],1]:bug.pos),1.5);while(bl.length<20)bl.push(0,0,-99,.01);
    const c={uVP:VP,uSunVP:sunVP,uEye:eye,uSun:DIR,uTime:time,uFwd:fwd,uEnv:0,uDyn:1,uStat:2,uLeaf:3,uSH:sh.flat(),uPx:px*.5*1.5,uFocus:foc,uIris:1,uBend:[0,0],uPen:[pen.x-6,0,H+pen.lift,0],uBlob:bl,uPlate:plateVP};
    use('sheet',{...c,uC:4,uNm:5});for(const [d,u] of list){bind(4,tx['w'+d.tex]);bind(5,tx['f'+d.tex]);set(gl,P.sheet,{...u,uTex:d.side<0?[.97,-.96]:[0,1]});if(d.side<0&&u.uS0[0]>1.5)set(gl,P.sheet,{uTex:[0,1]});set(gl,P.sheet,{uTex:[0,1]});draw(d);}
    yield;bind(4,tx.pc);bind(5,tx.pn);use('pen',{...c,uM:pm,uC:4,uNm:5,uIn:1});draw(G.pen);yield;
    if(parts.length){use('bod',c);for(const [n,m] of parts){set(gl,P.bod,{uM:m,uBox:G[n].box});draw(G[n]);}}
    yield;bind(4,tx.room);bind(5,tx.sun);bind(6,tx.roomN||tx.room);bind(7,tx.sunN||tx.sun);use('plate',{...c,uAmb:4,uSunP:5,uAmbN:6,uSunN:7,uTint:[1,1,1],uOn:tx.roomN?1:0,uShift:[0,shudder*.035,shudder*.02]});draw(G.sharp);set(gl,P.plate,{uShift:[0,0,0],uTint:SCRAP});draw(G.scrap);set(gl,P.plate,{uTint:[1,1,1]});draw(G.page);yield;
    let n=0;for(const d of dust){if(d.a<=0)continue;const q=DCOL[d.k],j=n*4;dP[j]=d.p[0];dP[j+1]=d.p[1];dP[j+2]=d.p[2];dP[j+3]=d.r;const l=d.air?smooth(-.2,.7,sin(time*.8+d.s*5)):1;dC[j]=q[0]*l;dC[j+1]=q[1]*l;dC[j+2]=q[2]*l;dC[j+3]=d.a*(d.air?l:1);n++;}
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.bindBuffer(gl.ARRAY_BUFFER,db[0]);gl.bufferSubData(gl.ARRAY_BUFFER,0,dP);gl.bindBuffer(gl.ARRAY_BUFFER,db[1]);gl.bufferSubData(gl.ARRAY_BUFFER,0,dC);use('dust',{uVP:VP,uPx:px,uRes:[W,Hh]});gl.bindVertexArray(dv);gl.drawArrays(gl.POINTS,0,n);gl.disable(gl.BLEND);
    yield;gl.bindFramebuffer(gl.READ_FRAMEBUFFER,rt.a);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,rt.b);gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
    bind(0,rt.t);gl.generateMipmap(gl.TEXTURE_2D);yield;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);bind(1,tx.tone);use('post',{uH:0,uLut:1,uRes:[W,Hh],uTime:still?0:time,uGrain:1,uFade:1});gl.bindVertexArray(G.page.v);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
    place();}
  let foc=153,warm=false;
  // ---------- the piece of page that takes the finger: a strip that lies on the pencil
  const grip=root.querySelector('.grip');let gk='';
  function scr(p){const n=ndc(p);return[((n[0]-cam.x)/half[0]*.5+.5),(.5-(n[1]-cam.y)/half[1]*.5)];}
  function place(){root.classList.toggle('busy',!opt.still&&(mode==='wait'||mode==='open'||mode==='fly'));const r=[cv.clientWidth,cv.clientHeight],a=scr([pen.x-(pen.x<-10?0:22),0,H]),b=scr([-95,0,H]);const ax=a[0]*r[0],ay=a[1]*r[1];let bx=b[0]*r[0],by=b[1]*r[1];const k=(ax+30)/Math.max(1,ax-bx);if(k<1){bx=ax+(bx-ax)*k;by=ay+(by-ay)*k;}const L=Math.hypot(ax-bx,ay-by),th=Math.max(64,7.4*r[0]/(104*cam.w)*1.5),an=Math.atan2(ay-by,ax-bx),key=[bx|0,by|0,L|0,th|0,an.toFixed(2)].join();if(key===gk)return;gk=key;grip.style.cssText='width:'+L.toFixed(1)+'px;height:'+th.toFixed(1)+'px;transform:translate('+bx.toFixed(1)+'px,'+(by-th/2).toFixed(1)+'px) rotate('+an.toFixed(4)+'rad)';
    root.style.setProperty('--gx',((ax*.42+bx*.58)|0)+'px');root.style.setProperty('--gy',((ay*.42+by*.58)|0)+'px');}
  // ---------- hand
  const GAIN=1.3;let axis=[0,1];
  const where=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top,r];};
  function down(e){if(e.button)return;const [x,y]=where(e);hand.on=true;hand.px=x;hand.py=y;hand.moved=0;hand.back=0;hand.lost=0;const a=scr([0,0,H]),b=scr([-60,0,H]),d=[(a[0]-b[0])*cv.clientWidth,(a[1]-b[1])*cv.clientHeight],l=Math.hypot(...d);axis=[d[1]/l,-d[0]/l];try{grip.setPointerCapture(e.pointerId);}catch(_){}root.classList.add('held');if(mode==='perch')scare();emit('touch',{});}
  function move(e){const [x,y,r]=where(e);hand.hx=x/r.width;hand.hy=y/r.height;hand.inside=hand.hx>=0&&hand.hx<=1&&hand.hy>=0&&hand.hy<=1;if(mode==='fly'&&fly.t>2)fly.idle=0;
    bug.near=mode==='perch'&&bug.on?sat(1-Math.hypot((hand.hx-scr(bug.pos)[0])*r.width,(hand.hy-scr(bug.pos)[1])*r.height)/170):0;
    if(!hand.on)return;const mx=x-hand.px,my=y-hand.py,d=mx*axis[0]+my*axis[1];hand.px=x;hand.py=y;hand.moved+=Math.abs(d);const w=Math.hypot(mx,my);if(d>w*.4)hand.lost=0;else if((hand.lost+=w)>24)point();turn(d*104*cam.w/r.width*GAIN/(TAU*FLAT));}
  // a push that does nothing brings the arrow back
  const point=()=>{if(mode==='cut'&&pen.x>-4)root.classList.remove('turned');};
  // a mouse may push anywhere in the picture; when the butterfly sits, near the pencil and the sharpener. A finger has the strip and a wide edge around it, the rest of the picture scrolls.
  function close(e){const [x,y,r]=where(e),a=scr([8,0,H]),b=scr([-95,0,H]),ax=a[0]*r.width,ay=a[1]*r.height,dx=b[0]*r.width-ax,dy=b[1]*r.height-ay,k=sat(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));return Math.hypot(x-ax-dx*k,y-ay-dy*k)<130+grip.offsetHeight/2;}
  root.addEventListener('pointerdown',e=>{if(e.target===grip||e.button)return;if(e.pointerType!=='mouse')return point();if(mode==='cut'||mode==='leave'||opt.still&&mode==='wait'||mode==='perch'&&close(e)){e.preventDefault();down(e);}});
  let flat=0;
  function turn(a){if(mode!=='cut'||pen.x<-4)return;if(a>0){pen.h=Math.min(Math.max(pen.h,pen.A)+a,pen.A+.16);hand.back=0;if(!hand.lost)root.classList.add('turned');}
    else{pen.h=Math.max(pen.h+a,pen.A-.011);hand.back-=a;flat-=a;if(flat>1/6){flat=0;emit('facet',{});}}}
  function up(){if(!hand.on)return;hand.on=false;root.classList.remove('held');if(hand.moved<5)stroke();emit('release',{});}
  let strokeLeft=0;
  const stroke=(a=1/3)=>{if(mode==='perch'){scare();strokeLeft=a;return;}strokeLeft=Math.min(.5,strokeLeft+a);root.classList.add('turned');};
  grip.addEventListener('pointerdown',down);grip.addEventListener('pointermove',move);for(const n of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(n,up);
  root.addEventListener('pointermove',e=>{if(!hand.on&&e.pointerType!=='touch')move(e);});root.addEventListener('pointerleave',()=>{hand.inside=false;bug.near=0;});
  root.addEventListener('click',e=>{if(e.target===cv&&mode==='fly'){const [x,y,r]=where(e);hand.hx=x/r.width;hand.hy=y/r.height;hand.inside=true;fly.idle=0;fly.stage=0;fly.land=0;fly.t=Math.max(2.2,Math.min(fly.t,4));}});
  grip.addEventListener('click',e=>{if(e.detail===0)stroke();});
  grip.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowRight'){e.preventDefault();stroke(e.repeat?.1:1/6);}});
  // ---------- clock
  let raf=0,last=0,on=false,slow=.0167,good=0,back=0;
  function frame(now){raf=requestAnimationFrame(frame);let dt=(now-last)/1000;last=now;if(dt<=0)return;
    if(dt<.2){slow+=(Math.min(dt,.05)-slow)*.035;good++;if(good>80&&slow>.0197&&quality>.76){quality*=.86;good=0;slow=.0167;}else if(quality<1&&good>600&&slow<.0169&&mode==='perch'&&back<2){quality=Math.min(1,quality/.86);good=0;back++;}}
    dt=Math.min(dt,.05);
    if(strokeLeft>0&&mode==='cut'&&pen.x>-4){const a=Math.min(strokeLeft,dt*.95);strokeLeft-=a;pen.h=Math.min(Math.max(pen.h,pen.A)+a,pen.A+.16);}
    step(dt);render();}
  const go=()=>{if(on||still)return;on=true;last=performance.now();raf=requestAnimationFrame(frame);},stop=()=>{on=false;cancelAnimationFrame(raf);emit('away',{});};
  size();camera(0,true);
  const edges=()=>{let n=[9,9,-9,-9];for(const s_ of sh4)if(s_.M&&(s_.mode==='lie'||s_.mode==='fall'||s_.mode==='cut'||s_.mode==='wing'&&bug.on))for(const u of [0,.25,.5,.75,1])for(const R of [1,18]){const q=scr(tp(s_.M,sheetPt(s_.p,u,R)));n=[Math.min(n[0],q[0]),Math.min(n[1],q[1]),Math.max(n[2],q[0]),Math.max(n[3],q[1])];}return n.map(x=>+x.toFixed(3));};
  const api={go,stop,stroke,render,step,state:()=>({mode,cut,A:pen.A,h:pen.h,x:pen.x,q:quality,W,H:Hh,pos:[...bug.pos],mt,edge:edges()}),
    // jump to a moment, for the still page and for tests
    seek(name,k=0){const run=(n,d=1/60)=>{for(let i=0;i<n;i++)step(d);};still=false;if(name==='cut'){while(pen.A<k-1e-3&&cut<4){pen.h=pen.A+.045;step(1/120);}pen.h=pen.A;pen.v=0;}else if(name==='run')run(Math.round(k*60));else if(name==='again'){bug.on=false;pen.x=pen.tx=0;begin();}camera(0,true);still=!!opt.still;render();}};
  for(const s_ of sh4)s_.M=T(0,0,-400);warm=true;body(T(0,0,-400),flying(1,0),false,0);for(const _ of paint()){gl.flush();await beat();}warm=false;parts=[];for(const s_ of sh4)s_.M=null;
  for(const _ of paint()){gl.flush();await beat();}return api;
}
