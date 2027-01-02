(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = innerWidth < 700, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const near = (el, fn, margin = '700px') => { const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); fn(); } }, { rootMargin: margin }); o.observe(el); };
  const KEYS = ['manim', 'hyperframes', 'remotion', 'threejs', 'blender'];

  // ---- the fall
  const fall = $('#fall'); window.fall = FiveWays.mount(fall);

  // ---- sound, off until the visitor switches it on: the film's own sounds, one for each hit and each tool
  const sw = $('.hear'), B = {}, ONE = [1.12, 1.13, 1.3, 1.33, 1.12], CREAK = .066; let c = null, out = null, rub = null;
  const load = async () => { const A = window.AudioContext || window.webkitAudioContext; c = new A(); const k = c.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 4; out = c.createGain(); out.gain.value = .57; out.connect(k); k.connect(c.destination); rub = c.createGain(); rub.gain.value = 0; rub.connect(out); await Promise.all([...KEYS.flatMap(n => [1, 2, 3].map(i => `${n}-${i}`)), 'lean'].map(async n => { const b = await (await fetch(`sound/${n}.m4a`)).arrayBuffer(); B[n] = await new Promise((y, x) => c.decodeAudioData(b, y, x)); })); };
  const ready = n => c && c.state === 'running' && sw.getAttribute('aria-pressed') === 'true' && B[n];
  const hit = (n, g = 1, pan = 0) => { if (!ready(n)) return; const s = c.createBufferSource(), v = c.createGain(); s.buffer = B[n]; v.gain.value = g;
    if (n.endsWith('-3')) { const q = c.createBiquadFilter(); q.type = 'peaking'; q.frequency.value = 440; q.Q.value = 5; q.gain.setValueAtTime(-1, c.currentTime); q.gain.linearRampToValueAtTime(-5, c.currentTime + .12); s.connect(q); q.connect(v); } else s.connect(v); // the last hit rings at 440 Hz: softer while it fades
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; v.connect(p); p.connect(out); } else v.connect(out); s.start(); };
  sw.addEventListener('click', async () => { const on = sw.getAttribute('aria-pressed') !== 'true'; sw.setAttribute('aria-pressed', on); $('span', sw).textContent = on ? 'Sound is on' : 'Turn on the sound'; if (on) { try { if (!c) await load(); await c.resume(); hit('manim-1', .6); } catch { sw.hidden = true; } } else if (c) c.suspend(); });
  fall.addEventListener('fall:hit', e => { const { i, k, all } = e.detail; if (all) KEYS.forEach((n, j) => hit(`${n}-${i + 1}`, .5, (j - 2) * .4)); else hit(`${KEYS[k]}-${i + 1}`, ONE[k], .25); });
  fall.addEventListener('fall:lean', () => hit('lean', .7, .2));
  // the hand on the stack: short pieces from the first third of the lean sound, one for each bit of way, never the same place twice in a row
  let way = 0, next = 0, spot = 0, piece = 0, moved = 0, quiet = 0, beat = .02;
  const creak = d => { if (!ready('lean')) return; const now = c.currentTime, gap = Math.max(.008, now - moved), v = gap > .2 ? 0 : d / gap; moved = now; way += d;
    rub.gain.setTargetAtTime(Math.min(1, .65 + v / 120), now, .02); clearTimeout(quiet); beat += (Math.min(.1, gap) - beat) * .4; quiet = setTimeout(() => rub.gain.setTargetAtTime(0, c.currentTime, .014), Math.max(45, beat * 1800)); // still: gone in 50 ms
    if (way < next || now - piece < .03) return; way = 0; next = .35 + Math.random() * .95; piece = now; spot = (spot + .05 + Math.random() * .17) % .24;
    const b = B.lean, r = .75 + Math.random() * .5, len = .07 + Math.random() * .08, a = b.getChannelData(0), i = Math.floor(spot * b.sampleRate), j = i + Math.floor(len * b.sampleRate); let top = .001; for (let k = i; k < j; k++) top = Math.max(top, Math.abs(a[k]));
    const s = c.createBufferSource(), g = c.createGain(), end = now + len / r; s.buffer = b; s.playbackRate.value = r; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(CREAK * (.5 + Math.random() * .5) / top, now + .008); g.gain.linearRampToValueAtTime(0, end); s.connect(g); g.connect(rub); s.start(now, spot, len); };
  fall.addEventListener('fall:pull', e => creak(e.detail.d));

  // ---- one clip under the hand: the place of the pointer is the time
  let index = null; const proofs = () => index || (index = fetch('tools/reels.json').then(r => r.json()));
  $$('[data-reel]').forEach(box => {
    const cv = $('canvas', box), bar = $('input', box), g = cv.getContext('2d', { alpha: false }), name = box.dataset.reel; let reel = null, set = null, t = 0, goal = 0, live = false, shown = -1, last = 0, tour = still ? null : -1, drag = false, dirty = true, got = 0, have = 0; // have: how many pictures have arrived, the hand can use them while the rest is still loading
    const arrived = () => { const G = set.gop; while (have < set.n && set.off[Math.min(set.n, have + G)] <= got) have = Math.min(set.n, have + G); };
    const put = (f, w, h) => { const y = cv.width * h / w; g.drawImage(f, 0, (cv.height - y) * (+cv.dataset.top || 0), cv.width, y); }; // a taller picture is cut to the same frame as the others
    const im = new Image(); const poster = () => { im.onload = () => { if (shown < 0) put(im, im.naturalWidth, im.naturalHeight); }; im.src = `tools/${name}.webp`; };
    const frame = now => {
      if (!live) return; requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!reel || !have) return; const end = (have - 1) / (set.n - 1);
      if (tour !== null) { if (tour < 0) tour = 0; if (tour / (set.n / 30) < end || end === 1) tour += dt; const u = clamp(tour / (set.n / 30)); goal = Math.min(u, end); if (u >= 1) tour = null; }
      const aim = Math.min(goal, end); if (t !== aim) { t += tour !== null || still || Math.abs(aim - t) < .002 ? aim - t : (aim - t) * (1 - Math.exp(-dt * 11)); dirty = true; if (document.activeElement !== bar || tour !== null || drag) bar.value = Math.round(t * 1000); }
      const i = Math.round(t * (set.n - 1)), G = set.gop, k = Math.floor(i / G), top = Math.floor((set.n - 1) / G), n = k + (aim < t ? -1 : 1); reel.want([k, n].filter(v => v >= 0 && v <= top && v * G < have));
      if (dirty || shown !== i) { const f = reel.get(i); if (f) { put(f, f.displayWidth, f.displayHeight); shown = i; dirty = false; } }
    };
    near(box, async () => { poster(); if (!('VideoDecoder' in window)) return; try { set = (await proofs())[phone ? 's' : 'l'][name]; cv.width = set.w; cv.height = Math.round(set.w * 9 / 16); if (im.complete && im.naturalWidth) put(im, im.naturalWidth, im.naturalHeight); if (!(await VideoDecoder.isConfigSupported({ codec: set.codec, codedWidth: set.w, codedHeight: set.h })).supported) return; const data = new Uint8Array(set.off[set.n]), from = (await fetch(`tools/${set.file}`)).body.getReader(); reel = new FiveWays.Reel(data, set.off, set); dirty = true; for (;;) { const { done, value } = await from.read(); if (done) break; data.set(value, got); got += value.length; arrived(); } } catch { /* the picture stays */ } });
    new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on && !live) { live = true; last = performance.now(); requestAnimationFrame(frame); } else if (!on && live) { live = false; if (reel) reel.want([]); dirty = true; } }, { threshold: .25 }).observe(cv);
    const to = e => { const b = cv.getBoundingClientRect(); tour = null; goal = clamp(((e.clientX - b.left) / b.width - .06) / .88); };
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || drag) to(e); });
    cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); to(e); }); ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { drag = false; }));
    bar.addEventListener('input', () => { tour = null; goal = bar.value / 1000; });
  });

  // ---- the list: every picture was drawn by the same component
  $$('[data-list]').forEach(box => {
    const img = $('img', box), v = { cartons: 12, broken: 3 }, lim = { cartons: [6, 15], broken: [0, 3] }, x = phone ? '-s' : '', src = () => `tools/list-${v.cartons}-${v.broken}${x}.webp`, keep = []; let job = 0;
    const warm = () => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = { cartons: v.cartons + a, broken: v.broken + b }; if (Object.keys(n).every(k => n[k] >= lim[k][0] && n[k] <= lim[k][1])) { const i = new Image(); i.src = `tools/list-${n.cartons}-${n.broken}${x}.webp`; keep.push(i); if (keep.length > 12) keep.shift(); } } };
    near(box, warm);
    $$('button', box).forEach(b => b.addEventListener('click', async () => { const k = b.dataset.n, n = v[k] + +b.dataset.d; if (n < lim[k][0] || n > lim[k][1]) return; v[k] = n; $('output', b.parentNode).textContent = n; $$('button', box).forEach(q => { const m = v[q.dataset.n] + +q.dataset.d; q.setAttribute('aria-disabled', m < lim[q.dataset.n][0] || m > lim[q.dataset.n][1]); }); const me = ++job, i = new Image(); i.src = src(); try { await i.decode(); } catch { return; } if (me !== job) return; img.removeAttribute("srcset"); img.src = i.src; img.alt = `${v.cartons} paper cartons, ${v.broken} of them broken.`; hit('remotion-' + (1 + n % 3), .5); warm(); }));
    $$('button', box).forEach(q => { const m = v[q.dataset.n] + +q.dataset.d; q.setAttribute('aria-disabled', m < lim[q.dataset.n][0] || m > lim[q.dataset.n][1]); });
  });

  // ---- the live scene
  $$('[data-live]').forEach(box => {
    const cv = $('canvas', box), pull = $('.b-pull', box), again = $('.b-again', box), say = $('.sr', box); let L = null, seen = false, held = false, ready = false;
    const fail = () => { const i = new Image(); i.src = 'tools/threejs.webp'; i.alt = cv.getAttribute('aria-label'); cv.replaceWith(i); $('.t-row', box).remove(); $('.t-do', box).remove(); };
    const on = m => { if (m.failed) return fail(); if (m.ready) { ready = true; cv.classList.add('ready'); if (seen) L.start(); } if (m.blow) hit('threejs-' + (1 + Math.floor(Math.random() * 3)), clamp(m.blow / 7.6, .19, .8)); if ('over' in m) cv.classList.toggle('over', m.over); if (m.info) window.liveInfo = m.info;
      if (m.state) { cv.classList.toggle('held', m.state === 'held'); const f = m.state === 'fell'; if (f !== !again.hidden) { const had = document.activeElement === pull || document.activeElement === again; again.hidden = !f; pull.hidden = f; if (had) (f ? again : pull).focus(); } say.textContent = f ? `Cartons have fallen. Broken cartons: ${m.broken}.` : m.state === 'stands' ? 'All twelve cartons stand.' : ''; } };
    const gl = () => { try { const t = document.createElement('canvas'); return !!t.getContext('webgl2'); } catch { return false; } };
    near(box, () => { if (!gl()) return fail(); const s = document.createElement('script'); s.src = 'live/live.js'; s.onload = () => { try { L = LiveStack.mount(cv, { phone, still, on, src: s.src }); window.live = L; } catch { fail(); } }; s.onerror = fail; document.head.append(s); }, '900px');
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (L && ready) seen ? L.start() : L.stop(); }, { threshold: .15 }).observe(cv);
    const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
    cv.addEventListener('pointerdown', e => { if (!L || e.button) return; held = true; cv.setPointerCapture(e.pointerId); L.grab(...at(e)); });
    cv.addEventListener('pointermove', e => { if (!L) return; held ? L.drag(...at(e)) : L.look(...at(e)); });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { if (held) { held = false; L.drop(); } }));
    pull.addEventListener('click', () => L && L.pull()); again.addEventListener('click', () => L && L.again());
  });

  // ---- render times: five lines start together and grow at the same speed
  const ol = $('.times ol'); $$('li', ol).forEach(l => l.style.setProperty('--s', l.dataset.s)); if (!still) { ol.classList.add('anim'); const o = new IntersectionObserver(es => { if (es[0].isIntersecting) { o.disconnect(); ol.classList.add('run'); } }, { threshold: .5 }); o.observe(ol); }
  // ---- clips of what was thrown away
  const see = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !still) v.play().catch(() => {}); else v.pause(); }), { threshold: .3 }); $$('.three video').forEach(v => see.observe(v));
})();
