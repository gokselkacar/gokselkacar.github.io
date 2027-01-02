// The film's sounds, played live: the line sings higher with profit and lower with loss, and everything is muffled while the amount on the tag is a loss. Off until the visitor switches it on.
window.seaSound = (el, button, base = 'media/') => {
  const names = ['calm', 'storm', 'deep', 'dive', 'out', 'note', 'grab', 'day'], B = {}; let c = null, on = false, here = true, G = {}, osc = [], last = 0, lp = null, lastDay = 0, under = 0, wantOut = false, notePl = 0, free = 0;
  const near = (v, set) => { const o = Math.floor(v / 12), r = v - o * 12; let b = set[0]; for (const s of [...set, set[0] + 12]) if (Math.abs(s - r) < Math.abs(b - r)) b = s; return o * 12 + b; };
  const pitch = (pl, low) => { const x = pl > 160 ? 160 + (pl - 160) * .35 : pl, v = x * .125, n = near(v, !low ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10]); return [v + .72 * (n - v), n]; };
  const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const hit = (n, v, rate = 1, to = G.air) => { if (!on || !c || !B[n]) return; const s = c.createBufferSource(); s.buffer = B[n]; s.playbackRate.value = rate; s.connect(gain(v, to)); s.start(); };
  const build = async () => {
    c = new (window.AudioContext || window.webkitAudioContext)(); const k = c.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 5; k.connect(c.destination); G.out = gain(0, k); G.mu = c.createBiquadFilter(); G.mu.type = 'lowpass'; G.mu.frequency.value = 18000; G.mu.Q.value = .4; G.mu.connect(G.out); G.air = gain(1, G.mu);
    const bq = (type, f, q, g, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; b.connect(to); return b; };
    G.wet = bq('highshelf', 2600, 1, -5.5, G.out); G.s2 = bq('lowpass', 18000, .5, 0, G.air); G.s1 = bq('lowpass', 18000, .5, 0, G.s2); G.sing = gain(1, G.s1); // splashes a little softer on top; the singing line has its own way out
    G.tick = gain(1, G.out); G.echo = gain(0, G.out); const d = c.createDelay(.2), fb = gain(.74, d); d.delayTime.value = .085; d.connect(fb); d.connect(G.echo); G.send = gain(0, d); // the days: after the hand lets go, the trill dwindles
    await Promise.all(names.map(async n => { const b = await (await fetch(`${base}sea-${n}.m4a`)).arrayBuffer(); B[n] = await new Promise((y, x) => c.decodeAudioData(b, y, x)); }));
    for (const n of ['calm', 'storm', 'deep']) { const s = c.createBufferSource(); s.buffer = B[n]; s.loop = true; s.loopStart = .12; s.loopEnd = .12 + 8; G[n] = gain(0, n === 'deep' ? G.out : G.air); s.connect(G[n]); s.start(); }
    G.voice = gain(0, G.sing); for (const [m, v, d] of [[1, 1, 0], [2, .32, 0], [3, .10, 0], [1, .5, 6], [.5, .25, 0]]) { const o = c.createOscillator(); o.type = 'sine'; o.detune.value = d; o.connect(gain(v, G.voice)); o.start(); osc.push([o, m]); }
    const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.1; vg.gain.value = 9; v.connect(vg); osc.forEach(([o]) => vg.connect(o.detune)); v.start();
  };
  const go = (p, v, t) => p.setTargetAtTime(v, c.currentTime, t), live = () => { if (!c) return; go(G.out.gain, on && here ? 1.08 : 0, .08); if (on && here) c.resume(); else setTimeout(() => { if (!(on && here)) c.suspend(); }, 500); };
  button.addEventListener('click', async () => { on = !on; button.setAttribute('aria-pressed', on); button.querySelector('span').textContent = on ? 'Sound is on' : 'Turn on the sound'; try { if (on && !c) await build(); live(); } catch { button.hidden = true; on = false; } });
  // under water means: the tag shows a loss. It starts below -$3 and ends at $0, so neither waves nor a few cents around zero can set it off
  const side = v => { const u = under ? (v < 0 ? 1 : 0) : (v < -3 ? 1 : 0); if (u === under) return false; under = u; return true; };
  el.addEventListener('sea:move', e => { const m = e.detail; if (!on || !c || !osc.length) { lp = null; return; } const now = c.currentTime, s = Math.min(1, Math.max(0, (m.sea - 2) / 18)), rise = Math.min(1, Math.max(0, (m.sea - 1.2) / 1.5)); if (lp === null) { under = m.shown < -3 ? 1 : 0; notePl = m.pl; wantOut = false; } else if (side(m.shown)) { if (under) { hit('dive', .5 + Math.min(.4, m.speed / 65 * .12), 1, G.wet); wantOut = false; } else if (wantOut) { wantOut = false; hit('out', .5, 1, G.wet); } } const u = under; if (m.depth < -.12) wantOut = false;
    go(G.calm.gain, .34 * Math.min(1, m.sea) * (1 - .5 * s), .2); go(G.storm.gain, .9 * s ** .75, .25); go(G.deep.gain, u ? .2 : 0, .12); go(G.mu.frequency, u ? 480 : 18000, .035); go(G.sing.gain, 1 - .3 * rise, .05); go(G.s1.frequency, rise > 0 ? 2100 : 18000, .05); go(G.s2.frequency, rise > 0 ? 2100 : 18000, .05);
    if (m.held === 'sky') free = now; const k = Math.exp(-Math.max(0, now - free - .1) / .5); go(G.tick.gain, k, .03); go(G.send.gain, m.held === 'sky' ? 0 : .5 * k, .03); go(G.echo.gain, .55, .05);
    const [v, n] = pitch(m.pl, u), f = 293.66 * 2 ** (v / 12), rub = Math.min(1, m.speed / 70) ** .6; osc.forEach(([o, k]) => go(o.frequency, f * k, .02)); go(G.voice.gain, (m.held || m.speed > 2 ? .16 + .84 * rub : 0) * .11 * (m.held ? 1 : .7) * (u ? .95 : 1.25), .06);
    if (Math.floor(m.pl / 10) !== Math.floor(notePl / 10) && Math.abs(m.pl - notePl) > 4 && now - last > .05) { last = now; notePl = m.pl; hit('note', m.held === 'dot' ? .20 : .12, 2 ** (n / 12), G.sing); } lp = m.pl; });
  el.addEventListener('sea:touch', () => hit('grab', .35, 1, G.out)); el.addEventListener('sea:release', () => hit('grab', .2, .8, G.out)); el.addEventListener('sea:out', () => { if (under) wantOut = true; else hit('out', .5, 1, G.wet); });
  el.addEventListener('sea:again', () => { lp = null; free = 0; });
  el.addEventListener('sea:day', e => { const n = performance.now(); if (n - lastDay < 45 || !c || !G.tick) return; lastDay = n; const v = e.detail.day % 7 ? .22 : .4, r = e.detail.day % 7 ? 1 : 1.3; hit('day', v, r, G.tick); hit('day', v, r, G.send); });
  el.addEventListener('sea:seen', () => { here = true; live(); }); el.addEventListener('sea:gone', () => { here = false; live(); });
  return { off() { if (on) button.click(); } };
};
