// The film's own sounds, one by one: glass, a bowed metal bar, a soft piano note, a stone touching stone. Off until the visitor turns them on.
const NAMES = ['glass', 'bow', 'touch', 'felt'], LOOP = 2.61373, BOW = 278.53, GLASS = 747.4, FELT = 261.1, hz = k => 440 * 2 ** ((k - 69) / 12);
export function sound(root, button, base = 'media/') {
  let ac = null, out, B = {}, on = false, roll, fall, fallG, gold = [], rollG, goldG, tone, loading = null;
  async function start() {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
    if (!loading) loading = Promise.all(NAMES.map(async n => { B[n] = await ac.decodeAudioData(await (await fetch(base + 'u-' + n + '.m4a')).arrayBuffer()); })).then(() => {
      out = ac.createGain(); out.gain.value = 0; const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; out.connect(c).connect(ac.destination);
      tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1400; tone.connect(out); rollG = ac.createGain(); rollG.gain.value = 0; rollG.connect(tone); fallG = ac.createGain(); fallG.gain.value = 0; fallG.connect(tone); goldG = ac.createGain(); goldG.gain.value = 0; goldG.connect(tone);
      const loop = (g, pan) => { const s = ac.createBufferSource(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = pan; s.buffer = B.bow; s.loop = true; s.loopStart = .6; s.loopEnd = .6 + LOOP; s.connect(p).connect(g); s.start(0, .6 + Math.random() * 2); return s; };
      roll = loop(rollG, .1); fall = loop(fallG, .2); gold = [-9, -4, 0, 5, 10].map((k, i) => ({ s: loop(goldG, (i - 2) * .3), k })); });
    await loading; out.gain.setTargetAtTime(1, ac.currentTime, .08);
  }
  const hit = (n, rate, vol, pan = 0, when = 0) => { if (!on || !out) return; const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = pan; s.buffer = B[n]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(p).connect(out); s.start(ac.currentTime + when); };
  const glass = (k, v = .3, p = 0, w = 0) => hit('glass', hz(k) / GLASS, v, p, w), felt = (k, v = .4, p = 0, w = 0) => hit('felt', hz(k) / FELT, v, p, w);
  const set = (p, v, t) => p.setTargetAtTime(v, ac.currentTime, t);
  let was = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  root.addEventListener('push:move', e => { if (!on || !out) return; const d = e.detail, v = Math.min(Math.abs(d.speed) / 90, 1), c = d.closed, turn = Math.min(Math.abs(c - was) * 24, 1); was = c; const lead = d.hand === 1 && c > .005 && d.speed < -1.5 ? 1 : 0; // the option falls while the hand still pulls: its voice leads
    set(rollG.gain, lead ? .17 + v * .16 : v * .16, lead ? .14 : .05); set(fallG.gain, lead * .11, .14); set(fall.playbackRate, hz(62 + (d.value - 190) / 62 * 12) / BOW, .05); set(roll.playbackRate, hz(50 + (d.value - 190) / 62 * 12) / BOW, .05); set(goldG.gain, .012 * (1 - c) * (d.hand ? 1 : 0) + turn * .055, .09); gold.forEach((g, i) => set(g.s.playbackRate, hz(62 + g.k * (1 - c) + (i - 2) * .05) / BOW, .06)); });
  root.addEventListener('push:day', e => { const d = Math.min(e.detail.day, 4), turned = e.detail.up && d > 2 && was > .005; glass((turned ? [62, 67, 69, 67, 62] : [62, 67, 69, 71, 74])[d] + 12, turned ? [0, 0, 0, .15, .11][d] : e.detail.up ? .30 : .14, -.4 + d * .1); }); // after the turn the bells step back and go down
  root.addEventListener('push:under', () => { hit('touch', .8, .55, .35); felt(50, .42, .3); }); root.addEventListener('push:over', () => { hit('touch', 1.15, .28, .1); glass(86, .14, .1); });
  // the chord lands with the second line; its upper notes are there for small speakers
  root.addEventListener('push:grab', () => hit('touch', 1.5, .16, -.2)); root.addEventListener('push:lost', () => { const t = calm ? 0 : .58, u = calm ? .2 : .9; felt(57, .34, .2, t); felt(69, .25, .2, t); felt(53, .30, .2, u); felt(65, .27, .2, u); felt(72, .135, .2, u); });
  root.addEventListener('push:kept', () => { glass(74, .2, -.3); glass(81, .16, 0, .09); glass(86, .13, .3, .18); });
  root.addEventListener('push:hide', () => { if (out) { set(rollG.gain, 0, .05); set(fallG.gain, 0, .05); set(goldG.gain, 0, .05); } });
  button.addEventListener('click', async () => { on = !on; button.setAttribute('aria-pressed', on); button.querySelector('span').textContent = on ? 'Turn off the sound' : 'Turn on the sound'; try { if (on) { await start(); glass(74, .2); } else if (out) out.gain.setTargetAtTime(0, ac.currentTime, .05); } catch (e) { on = false; loading = null; button.setAttribute('aria-pressed', false); button.querySelector('span').textContent = 'Turn on the sound'; } });
  return { get on() { return on; } };
}
