// The loose thread. The hand moves the film's own pictures, one by one, in two or three pulls: let go, grab again, pull on.
// The last stitch gets tight and needs a tug of its own. Then it gives, and the film plays on by itself until the wings are open.
// One clip, so there is no seam.
const FPS = 24, LAST = 62, CATCH = 63, OPEN = 276, END = 339;      // pictures of the clip: moth gone, last stitch, wings open, last one
const mid = n => (n + .5) / FPS, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), settled = s => 1 + .024 * (1 - Math.exp(-s / .35));
// the sound file: the finish (it starts while the stitch still holds), then a rustle for the moving thread
// the whole thread is as long as WAY pictures are wide; it comes loose at FAST per second at most, and waits REST ms for the next pull
const WAY = .8, FAST = .72, LEAD = .09, REST = 1700, TUG = .085;
const FIN = .1, FIN_LEN = 12.006, HOLD = .465, RUSTLE = 12.2567, RUSTLE_LEN = 1.9, LEVEL = .58;

export function thread(box, { still, when }) {
  const t = box.querySelector('.thread'), v = t.querySelector('video'), skin = t.querySelector('canvas'), again = box.querySelector('.again'), sr = box.querySelector('.sr');
  let state = 'pull', p = 0, want = 0, vel = 0, held = false, hx = 0, hy = 0, way = 1, mouse = true, free = 0, tug = 0, slack = 0, raf = 0, last = 0, shown = -1, busy = false, seen = true, strain = 0, t0 = 0, gave = 0;

  // ---------- sound: silent until the visitor asks
  let ac = null, buf = null, out = null, on = false, fin = null, rub = null;
  const wire = (from, loop) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.connect(g).connect(out); g.gain.value = 0; if (loop) { s.loop = true; s.loopStart = RUSTLE; s.loopEnd = RUSTLE + RUSTLE_LEN; s.start(0, from); } return { s, g }; };
  const drop = (x, k) => { if (x) { x.g.gain.cancelScheduledValues(ac.currentTime); x.g.gain.setTargetAtTime(0, ac.currentTime, k); x.s.stop(ac.currentTime + k * 7); } return null; };
  // where in the sound the ear is now
  const heard = now => { if (!fin) return null; const wall = (now - performance.now()) / 1000, rough = ac.currentTime - (ac.outputLatency || ac.baseLatency || 0) + wall, o = ac.getOutputTimestamp && ac.getOutputTimestamp(), fine = o && o.performanceTime ? o.contextTime + (now - o.performanceTime) / 1000 : rough;
    return (Math.abs(fine - rough) < .06 ? fine : rough) - fin.at + fin.from; }; // some browsers give a stale time stamp just after the start
  const finish = from => { if (!on || !buf || ac.state !== 'running' || from > FIN + FIN_LEN) return; fin = drop(fin, .03); const x = wire(), at = ac.currentTime + .01; x.g.gain.setValueAtTime(0, at); x.g.gain.linearRampToValueAtTime(1, at + (from > FIN ? .08 : .004)); x.s.start(at, from, FIN + FIN_LEN - from); fin = { ...x, at, from }; };
  const rustle = speed => { if (!on || !buf) return; if (!rub) { if (speed < .05) return; rub = wire(RUSTLE + Math.random() * RUSTLE_LEN, true); } rub.g.gain.setTargetAtTime(Math.min(1, speed / 1.5) ** .8, ac.currentTime, .035); };
  async function sound(x) { on = x; if (!x) { if (ac) { fin = drop(fin, .03); rub = drop(rub, .03); ac.suspend(); } return; }
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = LEVEL; out.connect(ac.destination); const z = ac.createConstantSource(); z.offset.value = 0; z.connect(out); z.start(); } // the silent source keeps the clock running
    ac.resume(); if (!buf) buf = await fetch(new URL('media/moth-sound.m4a', import.meta.url)).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b));
    if (!v.paused) finish(inSound(v.currentTime)); }
  const inSound = time => time - CATCH / FPS + HOLD + FIN;

  // ---------- pictures
  const seek = n => { if (n === shown || busy || !v.duration) return; shown = n; busy = true; v.currentTime = mid(n); };
  v.addEventListener('seeked', () => { busy = false; });
  // the foot of the last stitch stays where it is, everything above it follows the thread
  const pose = s => { const k = Math.abs(s); v.style.transform = s ? `scale(${(1 + .075 * k).toFixed(4)},${(1 + .09 * k).toFixed(4)}) skewX(${(-5 * s).toFixed(3)}deg)` : ''; };
  // the picture on screen stays for a moment and fades, while the clip goes somewhere else underneath
  const dissolve = (n, then) => { const c = skin.getContext('2d'); skin.width = v.videoWidth; skin.height = v.videoHeight; c.drawImage(v, 0, 0); skin.style.transition = 'none'; skin.style.transform = v.style.transform; skin.style.opacity = 1; v.pause(); ended = 0;
    shown = n; busy = true; v.addEventListener('seeked', () => { const go = () => { skin.style.transition = 'opacity .7s ease-in-out'; skin.style.opacity = 0; }; v.requestVideoFrameCallback ? setTimeout(go, 60) : setTimeout(go, 120); then(); }, { once: true });
    // the clip moves only after the copy is really on the screen, or its new picture shows for a moment
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { v.style.transform = v.style.transformOrigin = ''; v.currentTime = mid(n); }, 30))); };

  // the film's last picture: its slow move forward comes to rest instead of stopping
  let ended = 0; v.addEventListener('ended', () => { if (state !== 'done') return; ended = performance.now(); v.style.transformOrigin = skin.style.transformOrigin = '50% 50%'; const f = now => { if (!ended || state !== 'done') return; const s = Math.max(0, now - ended) / 1000; v.style.transform = `scale(${settled(s).toFixed(5)})`; if (s < 2) requestAnimationFrame(f); }; f(ended); });

  const words = k => k < .04 ? 'The moth is stitched on the cloth' : k < .55 ? 'The moth comes apart' : k < .96 ? 'Only its body is left' : 'The last stitch holds. Pull once more';
  const tell = () => { t.setAttribute('aria-valuenow', Math.round(want * 100)); t.setAttribute('aria-valuetext', words(want)); };
  const open = () => { state = 'done'; again.hidden = false; t.classList.remove('busy'); t.setAttribute('aria-valuetext', 'The moth is awake and its wings are open'); sr.textContent = 'One stitch is left. It parts into two feelers. The moth stands up, looks at us and opens its wings.'; };

  // ---------- one step of time
  const tick = now => { raf = 0; const d = Math.min(.04, (now - last) / 1000); last = now; let go = true;
    if (state === 'pull') {
      if (held) { // the thread gives a little, then a row of stitches comes loose; the last rows are tighter
        const ask = want - p, grip = (.006 + .014 * Math.sin(p * 46) ** 2) * Math.min(1, 8 * (1 - p)); vel += ((ask > grip ? ask - grip * .6 : 0) * 620 - vel * 42) * d; vel = clamp(vel, 0, FAST * (p > .8 ? 1 - 2.4 * (p - .8) : 1)); }
      else if (now - free < REST) vel *= Math.exp(-d * 14); // the hand may grab again
      else vel += ((-.14 - .5 * p) * (p > 0 ? 1 : 0) - vel) * Math.min(1, d * 2.5);
      p += vel * d; if (p <= 0) { p = 0; vel = Math.max(0, vel); } if (p >= 1) { p = 1; vel = Math.min(0, vel); }
      seek(Math.round(p * LAST)); rustle(Math.abs(vel));
      if (held && p > .985 && v.readyState > 1 && !busy) {
        if (still) { held = false; t.classList.remove('held'); state = 'wait'; rub = drop(rub, .05); dissolve(END, open); } else { state = 'tight'; tug = slack = 0; tell(); } }
      if (!held && p === 0 && shown === 0 && !busy) { rub = drop(rub, .05); t.setAttribute('aria-valuenow', 0); t.setAttribute('aria-valuetext', words(0)); go = false; }
    } else if (state === 'tight') { // one stitch is left: it leans with the hand and comes back when the hand lets go
      seek(CATCH); rustle(0); if (!held) tug *= Math.exp(-d * 7); slack += (tug - slack) * Math.min(1, d * 16); if (shown === CATCH && !busy) pose(.62 * slack);
      if (tug >= 1 && shown === CATCH && !busy) { held = false; t.classList.remove('held'); t.classList.add('busy'); state = 'hold'; t0 = now; rub = drop(rub, .02); finish(FIN); } // the hand has done its part
      else if (!held && now - free > 2 * REST) { pose(0); state = 'pull'; p = .97; vel = 0; } }
    else if (state === 'hold') { // the thread is tight and the whole cloth comes with it
      const s = (now - t0) / 1000; strain = (.6 * (slack + (1 - slack) * (1 - Math.exp(-s / .08))) + .4 * Math.min(1.2, s / HOLD) ** 2) * (1 + .05 * Math.min(1, s / .2) * Math.sin(s * 140)); pose(strain);
      const ear = heard(now); if ((ear !== null && ear > FIN + HOLD - .004) || s > (ear === null ? HOLD : HOLD + .4)) { state = 'play'; gave = now; v.play().catch(() => {}); follow(); look(); } }
    else { // it gave: the cloth springs back, the film plays on
      const s = (now - gave) / 1000; pose(s < .5 ? Math.exp(-s / .085) * Math.cos(s * 26) : 0); if (state === 'play' && v.currentTime >= OPEN / FPS) open(); go = state === 'play'; }
    if (go) raf = requestAnimationFrame(tick); };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  // ---------- picture and sound stay together: if they are ever more than a picture apart, the sound moves over softly
  let asked = 0, off = [];
  function follow() { if (!v.requestVideoFrameCallback) return; quit(); off = []; asked = v.requestVideoFrameCallback(function f(now, m) {
    const ear = heard(m.expectedDisplayTime || now); if (ear !== null && !v.paused) { off.push(api.drift = inSound(m.mediaTime) - ear);
      if (off.length === 12) { const e = off.sort((x, y) => x - y)[6]; off = []; if (Math.abs(e) > .04) finish(ac.currentTime + .01 - fin.at + fin.from + e); } }
    asked = v.paused || v.ended ? 0 : v.requestVideoFrameCallback(f); }); }
  function quit() { if (asked) v.cancelVideoFrameCallback(asked); asked = 0; }

  // ---------- back to the stitched moth
  const back = () => { if (state !== 'done') return; state = 'wait'; quit(); if (ac) fin = drop(fin, .12); again.hidden = true; sr.textContent = ''; p = vel = want = tug = slack = 0; tell(); if (!held) t.classList.remove('pulled');
    dissolve(0, () => { state = 'pull'; wake(); }); };
  again.addEventListener('click', e => { back(); if (!e.detail) t.focus(); });

  // it waits until the pencil is ready, so the two never load at the same moment; a hand on the picture does not wait
  let got = false; const get = () => { if (got) return; got = true; fetch(innerWidth < 761 ? v.dataset.small : v.dataset.large).then(r => r.blob()).then(b => { v.src = URL.createObjectURL(b); v.preload = 'auto'; v.load(); }).catch(() => { got = false; }); };
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); when().then(get); } }, { rootMargin: '700px 0px' }).observe(t);
  // out of sight, it waits
  const look = () => { const see = seen && !document.hidden; if (see) { if (v.paused && !v.ended && gave && (state === 'play' || state === 'done')) { v.play().catch(() => {}); finish(inSound(v.currentTime)); follow(); wake(); } } else { if (!v.paused) v.pause(); if (ac) { fin = drop(fin, .05); rub = drop(rub, .05); } } };
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; look(); }).observe(t); document.addEventListener('visibilitychange', look);

  // ---------- the hand
  ['pointerenter', 'pointerdown', 'focus'].forEach(n => t.addEventListener(n, get));
  const grab = e => { want = p; hx = e.clientX; hy = e.clientY; way = t.getBoundingClientRect().width; };
  t.addEventListener('pointerdown', e => { if (e.button || state === 'hold' || state === 'play') return; held = true; mouse = e.pointerType === 'mouse'; grab(e); t.setPointerCapture(e.pointerId); t.classList.add('held'); if (state === 'pull' || state === 'tight') wake(); });
  t.addEventListener('pointermove', e => { if (!held) return; const dx = e.clientX - hx, dy = e.clientY - hy;
    if (state === 'done') { if (dx > 8) { back(); grab(e); } return; } hx = e.clientX; hy = e.clientY;
    const by = (dx + (mouse && dx > 0 ? .4 * Math.max(0, dy) : 0)) / way;
    if (state === 'tight') { tug = clamp(tug + by / TUG, 0, 1); return; }
    // the way back is free, so a hand can also saw; a hand that is faster than the thread slips along it
    want = clamp(want + by / WAY, p, Math.min(1, p + LEAD)); t.classList.toggle('pulled', p > .03 || want > .03); tell(); });
  const let_go = () => { if (!held) return; held = false; free = performance.now(); want = p; t.classList.remove('held', 'pulled'); if (state === 'pull' || state === 'tight') wake(); }; // the arrow comes back and asks for the next pull
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => t.addEventListener(n, let_go));
  let rest = 0; t.addEventListener('keydown', e => { if (state === 'done' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return back(); } const k = { ArrowRight: .12, ArrowUp: .12, ArrowLeft: -.12, ArrowDown: -.12, End: 1, Home: -1 }[e.key]; if (!k) return; e.preventDefault(); if (state === 'done') return back(); if (state === 'tight') { held = true; tug = clamp(tug + (k > 0 ? .5 : -.5), 0, 1); } else { if (state !== 'pull') return; held = k > 0; want = clamp(Math.max(want, p) + k, 0, 1); if (k < 0) { free = 0; want = p; } t.classList.toggle('pulled', want > .03); tell(); } wake(); clearTimeout(rest); rest = setTimeout(let_go, 1600); });
  const api = { sound, drift: 0, state: () => ({ state, p, want, tug, shown, strain, heard: heard(performance.now()), time: v.currentTime }), get ac() { return ac; }, get out() { return out; } };
  return api;
}
