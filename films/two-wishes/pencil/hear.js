// The sounds of the sharpener. Made by the film's own sound code, one by one. Silent until the visitor asks.
export function hearing(){
  const base=new URL('./',import.meta.url).href;let ac=null,buf=null,pos=null,out=null,on=false,last={},song=null;
  const any=n=>Math.floor(Math.random()*n),between=(a,b)=>a+Math.random()*(b-a),near=()=>between(.94,1.06);
  async function load(){const [a,p]=await Promise.all([fetch(base+'sounds.m4a').then(r=>r.arrayBuffer()),fetch(base+'sounds.json').then(r=>r.json())]);pos=p;buf=await ac.decodeAudioData(a);}
  function play(n,vol=1,rate=1,pan=0,wait=0){if(!on||!buf||!pos[n])return null;const t=ac.currentTime+wait,s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf;s.playbackRate.value=rate;g.gain.value=vol;let e=s.connect(g);if(ac.createStereoPanner){const q=ac.createStereoPanner();q.pan.value=Math.max(-1,Math.min(1,pan));e=e.connect(q);}e.connect(out);s.start(t,pos[n][0],pos[n][1]);return g;}
  const other=(k,n)=>{let i=any(n);if(i===last[k])i=(i+1)%n;last[k]=i;return k+i;};                       // never the same one twice in a row
  const fade=(t=1)=>{if(song&&ac){song.gain.cancelScheduledValues(ac.currentTime);song.gain.setTargetAtTime(0,ac.currentTime,t/3);song=null;}};
  // ---------- one push, one sound: its own piece of wood, its own start, bite and release. Speed and pressure come from the hand
  let push=null,v=0,hard=0,low=0,then=0,was=0,free=0;
  function bite(t){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),[a,l]=pos[other('rasp',3)];f.type='lowpass';f.Q.value=.3;f.frequency.value=1200;s.buffer=buf;s.loop=true;s.loopStart=a+.03;s.loopEnd=a+l-.03;g.gain.value=0;s.connect(f).connect(g).connect(out);s.start(t,a+between(.05,l-.1));
    return{s,f,g,t,top:0,low:9,soft:between(.07,.16),grab:between(.15,.5),at:between(.10,.22),rate:between(.86,1.12),open:between(.75,1.3)};}
  function release(t,k=.05){if(!push)return;push.g.gain.cancelScheduledValues(t);push.g.gain.setTargetAtTime(0,t,k);push.f.frequency.setTargetAtTime(900,t,k);push.s.stop(t+k*9);push=null;low=0;}
  function turn(d){const t=ac.currentTime,dt=Math.min(.1,Math.max(.001,t-then));then=t;
    v+=(Math.max(0,d.speed)-v)*(1-Math.exp(-dt/.045));hard+=(Math.min(1,Math.max(0,(d.press||0)/.045))-hard)*(1-Math.exp(-dt/.06));
    if(!push){if(v>.09&&t>free)push=bite(t);else{was=d.k;return;}}
    // slower, then faster again: the hand has started a new push
    if(v<push.low)push.low=v;if(v>push.top){push.top=v;push.low=v;}if(push.low<.5*push.top&&v>push.low+.3*push.top&&t-push.t>.2){release(t,.05);push=bite(t);}
    const a=Math.min(1,v/2.3),p=push,age=t-p.t,rise=Math.min(1,age/p.soft),shape=rise*rise*(3-2*rise)*(1+p.grab*Math.exp(-(((age-p.at)/.06)**2)));
    p.g.gain.setTargetAtTime((d.on?1.9:.25)*a**.85*(.62+.45*hard)*(.9+.1*d.k)*shape,t,.022);
    p.s.playbackRate.setTargetAtTime(p.rate*(.82+.3*a+.08*hard),t,.04);p.f.frequency.setTargetAtTime(Math.min(14000,(2400+8800*a+2400*hard)*p.open),t,.035);
    // an edge of the pencil passes the blade: six in a turn, each a little early or late
    if(d.on&&was<.35&&d.k>=.35)play(other('corner',4),(.16+.3*a)*between(.6,1.1),between(.86,1.12),between(-.1,.1),Math.min(.09,between(0,.4)/(6*Math.max(.3,v))));
    was=d.k;low=v<.05?low+dt:0;if(low>.07){release(t,.04);free=t+.03;}}
  return{
    async toggle(x){on=x;if(x){if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ac=new C();out=ac.createGain();const c=ac.createDynamicsCompressor(),m=ac.createGain();c.threshold.value=-14;c.knee.value=8;c.ratio.value=5;c.attack.value=.002;c.release.value=.16;m.gain.value=.5;out.connect(c).connect(m).connect(ac.destination);ac.resume();await load();}ac.resume();}else if(ac){release(ac.currentTime,.01);ac.suspend();}},
    event(n,d){if(!on||!buf)return;switch(n){
      case'turn':turn(d);break;
      case'release':release(ac.currentTime,between(.045,.08));free=ac.currentTime+.09;break;
      case'facet':play(other('facet',3),.5,near());break;
      case'snap':play('snap'+d.i%4,.8,near(),.1);break;
      case'land':play('land'+d.i%3,.8,near(),-.1);break;
      case'wake':play('wake',1,1,-.05);fade();song=play('music',1);break;
      case'flap':play(other('flap',4),.42*d.k,near(),(d.x+28)/45);break;
      case'rise':play('flap1',.6,.9);break;
      // the landing: the music changes to its last chord, and the small scratch of the feet belongs to it
      case'perch':play('perch',.8,1,-.1);play('sip',.55,1,-.05,.2);if(song){fade(.5);play('end',1);}break;
      case'seat':play('seat',.9,near());break;
      case'again':case'away':fade();release(ac.currentTime);}}
  };}
