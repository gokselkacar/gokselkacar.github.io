(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // clips of the unused looks play while they are on screen
  const see = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !still) v.play().catch(() => {}); else v.pause(); }), { threshold: .35 });
  document.querySelectorAll('.look video').forEach(v => see.observe(v));

  // one video holds the four layers of the wave; the canvas shows two of them with a moving edge
  const box = document.querySelector('.layers'), cv = box.querySelector('canvas'), v = box.querySelector('video'), r = box.querySelector('input'), g = cv.getContext('2d'), tabs = [...box.querySelectorAll('button[data-k]')];
  let at = +r.value, goal = at, on = false, drag = false, toured = false, tour = 0;
  const cell = (k, x0, x1) => { const w = v.videoWidth / 2, h = v.videoHeight / 2; if (!w || x1 <= x0) return; const a = x0 / cv.width, b = x1 / cv.width; g.drawImage(v, (k % 2 + a) * w + 1, (k >> 1) * h + 1, (b - a) * w - 2, h - 2, x0, 0, x1 - x0, cv.height); };
  const draw = () => { const lo = Math.min(2, Math.floor(at)), f = at - lo, x = Math.round(f * cv.width); cell(lo, x, cv.width); cell(lo + 1, 0, x); if (f > .002 && f < .998) { g.fillStyle = '#fff'; g.fillRect(x - 1.5, 0, 3, cv.height); } const n = Math.round(at); tabs.forEach((t, i) => t.setAttribute('aria-pressed', i === n)); };
  const size = () => { const w = Math.min(2560, Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))); if (w && w !== cv.width) { cv.width = w; cv.height = Math.round(w * 9 / 16); } };
  const go = (n, soft) => { tour = 0; goal = n; if (!soft || still) at = n; r.value = n; if (!on || still) draw(); };
  let last = 0; const loop = t => { if (!on) return; const d = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (tour) { const s = (t - tour) / 1000, k = Math.min(3, Math.floor(s / 1.7)), q = Math.min(1, Math.max(0, (s - k * 1.7 - .7))); at = goal = Math.min(3, k + q * q * (3 - 2 * q)); r.value = at; if (at >= 3) tour = 0; }
    else if (at !== goal) { const m = goal - at; at = Math.abs(m) < .004 ? goal : at + m * (1 - Math.exp(-d * 7)); }
    draw(); requestAnimationFrame(loop); };
  const run = async () => { size(); if (!v.src) { v.src = innerWidth < 761 ? v.dataset.small : cv.clientWidth * (devicePixelRatio || 1) > 1700 && !/^Apple/.test(navigator.vendor) /* Safari draws the largest file too slowly */ ? v.dataset.huge : v.dataset.large; } if (still) { v.addEventListener('loadeddata', () => { v.currentTime = 2.7; }, { once: true }); v.addEventListener('seeked', draw); return; } on = true; v.play().catch(() => {}); if (!toured) { toured = true; await new Promise(f => v.readyState > 1 ? f() : v.addEventListener('loadeddata', f, { once: true })); if (goal === 0) tour = performance.now(); } requestAnimationFrame(loop); };
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) run(); else { on = false; v.pause(); } }), { threshold: .3 }).observe(cv);
  addEventListener('resize', () => { size(); draw(); });
  r.addEventListener('input', () => { tour = 0; at = goal = +r.value; if (!on || still) draw(); });
  r.addEventListener('change', () => { const n = Math.round(at); if (Math.abs(at - n) < .12) go(n, true); });
  tabs.forEach((t, i) => t.addEventListener('click', () => go(i, true)));
  const from = e => { const b = cv.getBoundingClientRect(); tour = 0; at = goal = Math.max(0, Math.min(3, (e.clientX - b.left) / b.width * 3)); r.value = at; if (!on || still) draw(); };
  cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); from(e); }); cv.addEventListener('pointermove', e => { if (drag) from(e); });
  ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { drag = false; }));

  // the ink to pull, with the film's own sounds: short pieces of each pull, denser and louder when the hand is faster. Off until the visitor switches it on.
  const ink = document.getElementById('ink'), sw = document.querySelector('.hear');
  if (ink && window.InkPull) { window.InkPull.mount(ink); let c, out, dull, B = {}, next = 0, lastPull = 0, lastLine = 1, lastBlack = false;
    const names = ['1', '2', '3', '4', 'set', 'up', 'stamp'];
    const load = async () => { const A = window.AudioContext || window.webkitAudioContext; c = new A(); const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 4; out = c.createGain(); out.gain.value = .9; out.connect(k); k.connect(c.destination); dull = c.createBiquadFilter(); dull.type = 'peaking'; dull.frequency.value = 3000; dull.Q.value = .8; dull.gain.value = 0; dull.connect(out); await Promise.all(names.map(async n => { const b = await (await fetch(`media/g-${n}.m4a`)).arrayBuffer(); B[n] = await new Promise((y, x) => c.decodeAudioData(b, y, x)); })); };
    const hit = (n, g, rate = 1) => { if (!c || sw.getAttribute('aria-pressed') !== 'true' || !B[n]) return; const s = c.createBufferSource(), v = c.createGain(); s.buffer = B[n]; s.playbackRate.value = rate; v.gain.value = g; s.connect(v); v.connect(out); s.start(); };
    const bow = Float32Array.from({ length: 33 }, (_, i) => Math.sin(Math.PI * i / 32));
    const grain = (n, when, g, rate, d, soft) => { const s = c.createBufferSource(), v = c.createGain(), b = B[n]; s.buffer = b; s.playbackRate.value = rate; v.gain.setValueAtTime(0, when); v.gain.setValueCurveAtTime(bow.map(x => x * g), when, d); s.connect(v); v.connect(soft); s.start(when, Math.random() * Math.max(0, b.duration - d * rate - .02) + .01, d * rate + .02); };
    sw.addEventListener('click', async () => { const on = sw.getAttribute('aria-pressed') !== 'true'; sw.setAttribute('aria-pressed', on); sw.querySelector('span').textContent = on ? 'Sound is on' : 'Turn on the sound'; if (on) { try { if (!c) await load(); await c.resume(); hit('set', .5); } catch { sw.hidden = true; } } else if (c) c.suspend(); });
    ink.addEventListener('ink:touch', () => { next = 0; hit('set', .6); });
    ink.addEventListener('ink:pull', e => { const { speed: v, line, black } = e.detail; lastLine = line; lastBlack = black; if (!c || c.state !== 'running' || sw.getAttribute('aria-pressed') !== 'true' || v < .012) return; const n = black ? '4' : String(Math.min(3, line)); if (!B[n]) return; const now = c.currentTime; if (next < now) next = now + .005; dull.gain.setTargetAtTime(line === 3 && !black ? -6 : -4 * Math.min(1, v), now, .04); while (next < now + .06) { const d = .18 + Math.random() * .06; grain(n, next, .1 + .68 * Math.sqrt(Math.min(1, v)), .88 + .2 * Math.min(1, v) + Math.random() * .06, d, dull); next += d * (.4 + Math.random() * .1); } });
    ink.addEventListener('ink:release', () => hit('up', lastBlack ? .8 : .55)); ink.addEventListener('ink:stamp', () => hit('stamp', .9)); }

  // the sounds, one by one: each button plays its moment of the film with only its own sound
  let now = null; const stop = () => { if (!now) return; const { b, m } = now; now = null; m.pause(); b.classList.remove('on'); b.style.setProperty('--p', 0); };
  document.querySelectorAll('.sound').forEach(b => { const m = b.querySelector('video'); const play = () => { const same = now && now.b === b && m.duration > 1.5; stop(); if (same) return; now = { b, m }; b.classList.add('on'); m.currentTime = 0; m.play().catch(() => { if (now && now.b === b) stop(); }); const tick = () => { if (!now || now.b !== b) return; b.style.setProperty('--p', m.duration ? Math.min(1, m.currentTime / m.duration) : 0); requestAnimationFrame(tick); }; tick(); };
    b.addEventListener('click', play); m.addEventListener('ended', () => { if (now && now.b === b) stop(); }); });
  document.querySelectorAll('.film video').forEach(f => f.addEventListener('play', stop));
})();
