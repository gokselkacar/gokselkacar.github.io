(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = innerWidth < 761, $ = (s, b = document) => b.querySelector(s), $$ = (s, b = document) => [...b.querySelectorAll(s)];
  const near = (el, f, m = '900px 0px') => new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: m }).observe(el);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);

  // the three papers
  const box = $('#check'), flat = () => { const i = $('.still', box); if (!i.firstChild) { const q = new Image(); q.alt = ''; q.src = small ? i.dataset.small : i.dataset.src; i.append(q); } box.classList.add('is-still'); };
  if (still) near(box, flat); else near(box, () => window.Checker.mount(box).then(() => sound()).catch(e => { console.warn(String(e.message).slice(0, 400)); flat(); }));

  // the same result in words, for screen readers
  { const tell = $('.sr', box); box.addEventListener('hand:found', () => { tell.textContent = 'In pencil: 3 cartons crushed. Sent back with the driver.'; }); box.addEventListener('hand:end', () => { tell.textContent = $('.result p', box).textContent; const a = $('.again', box); if (document.activeElement && document.activeElement.dataset.paper) a.focus({ preventScroll: true }); }); }

  // edges that follow the mouse, a finger or the arrow keys
  function edges(el, n, first, change) {
    const at = first.slice(), hs = $$('.edge', el); let grip = -1, tour = 0, touched = false;
    const show = () => { at.forEach((v, i) => { el.style.setProperty(i ? '--b' : '--a', v); hs[i].setAttribute('aria-valuenow', Math.round(v)); }); change && change(at); };
    const set = (i, v) => { at[i] = clamp(v, i ? at[i - 1] + 2 : 0, i < n - 1 ? at[i + 1] - 2 : 100); show(); };
    const x = e => { const b = el.getBoundingClientRect(); return (e.clientX - b.left) / b.width * 100; };
    el.addEventListener('pointerdown', e => { if (e.button) return; touched = true; const p = x(e); grip = at.reduce((m, v, i) => Math.abs(v - p) < Math.abs(at[m] - p) ? i : m, 0); el.setPointerCapture(e.pointerId); set(grip, p); e.pointerType === 'mouse' && e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (grip >= 0) set(grip, x(e)); });
    ['pointerup', 'pointercancel'].forEach(k => el.addEventListener(k, () => { grip = -1; }));
    hs.forEach((h, i) => h.addEventListener('keydown', e => { const d = { ArrowLeft: -4, ArrowDown: -4, ArrowRight: 4, ArrowUp: 4, Home: -100, End: 100 }[e.key]; if (d) { e.preventDefault(); touched = true; set(i, at[i] + d); } }));
    show();
    // once, the edges move by themselves, so that it is clear they can move
    if (!still) new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting)) return; o.disconnect(); const goal = first.slice(), from = goal.map((_, i) => i ? 99 : 97); const go = t => { if (touched) return; tour = tour || t; let on = false; goal.forEach((g, i) => { const k = clamp((t - tour - 250 - i * 160) / 1500, 0, 1); at[i] = from[i] + (g - from[i]) * ease(k); if (k < 1) on = true; }); show(); if (on) requestAnimationFrame(go); }; requestAnimationFrame(go); }, { threshold: .4 }).observe(el);
  }
  const looks = $('.looks3 .wipe'), layers = $$('.layer', looks), name = (m, i) => `media/${m}-${i + 1}${small ? '-s' : ''}.webp`;
  // each name stands under the middle of its own strip; it fades out when the strip is narrower than the name
  const names = $$('.looks3 .names b'), row = names[0].parentNode; let wide = [], full = 0, cuts = [33.3, 66.6];
  const label = at => { cuts = at; if (!full) return; const e = [0, ...at, 100], col = (full - 32) / 3; names.forEach((n, i) => { n.style.transform = `translateX(${((e[i] + e[i + 1]) / 200 * full - (i + .5) * col - i * 16).toFixed(1)}px)`; n.style.opacity = (e[i + 1] - e[i]) / 100 * full < wide[i] + 12 ? 0 : 1; }); };
  new ResizeObserver(() => { full = row.clientWidth; wide = names.map(n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().width; }); label(cuts); }).observe(row);
  edges(looks, 2, [33.3, 66.6], label);
  near(looks, () => layers.forEach((l, i) => { l.style.backgroundImage = `url(${name('fall', i)})`; }));
  const said = { fall: layers.map(l => l.getAttribute('aria-label')), note: ['Realistic look: the delivery note with the pencil note.', 'Handmade look: the same delivery note on green board.', 'Two-ink look: the same delivery note as a print.'] };
  $$('[data-moment]').forEach(b => b.addEventListener('click', async () => { const m = b.dataset.moment; $$('[data-moment]').forEach(q => q.setAttribute('aria-pressed', q === b)); await Promise.all(layers.map((_, i) => { const p = new Image(); p.src = name(m, i); return p.decode().catch(() => {}); })); layers.forEach((l, i) => { l.style.backgroundImage = `url(${name(m, i)})`; l.setAttribute('aria-label', said[m][i]); }); }));

  const load = (v, whole) => { const u = small ? v.dataset.small : v.dataset.large; v.preload = 'auto'; if (v.src || v.busy) return; if (!whole) { v.src = u; return; } v.busy = true; fetch(u).then(a => a.ok ? a.blob() : Promise.reject()).then(b => { v.src = URL.createObjectURL(b); v.load(); }).catch(() => {}); }; // the whole clip first, so that the hand can move through it at once
  // the rough film over the finished film: two clips that always show the same moment, the edge is only a clip
  { const el = $('.run'), vs = $$('video', el), [a, b] = vs; let on = false;
    edges(el, 1, [50]);
    const both = () => vs.every(v => v.readyState > 2), go = () => { if (on && both()) vs.forEach(v => { if (v.paused) v.play().catch(() => {}); }); };
    const same = () => { if (!on || a.paused) return; const d = a.currentTime - b.currentTime; if (Math.abs(d) > .4) b.currentTime = a.currentTime; else b.playbackRate = Math.abs(d) > .012 ? 1 + clamp(d * 2, -.12, .12) : 1; };
    a.addEventListener('ended', () => { vs.forEach(v => { v.currentTime = 0; }); b.playbackRate = 1; go(); });
    vs.forEach(v => v.addEventListener('canplay', go)); setInterval(same, 120);
    near(el, () => vs.forEach(v => { load(v, still); if (still) v.addEventListener('loadeddata', () => { v.currentTime = 4.5; }); }));
    new IntersectionObserver(es => { on = es[es.length - 1].isIntersecting && !still; if (on) { vs.forEach(v => load(v)); go(); } else vs.forEach(v => v.pause()); }, { threshold: .15 }).observe(el); }

  // the same fall twice: the hand moves the time
  { const el = $('.crush'), v = $('video', el), r = $('.time input'); let want = 0, seeking = false, auto = 0, touched = false, x0 = 0, v0 = 0, grip = false;
    const seek = () => { if (seeking || !v.duration) return; const t = clamp(want, 0, 1) * (v.duration - .04); if (Math.abs(t - v.currentTime) < .012) return; seeking = true; v.currentTime = t; };
    v.addEventListener('seeked', () => { seeking = false; seek(); });
    const to = k => { want = clamp(k, 0, 1); r.value = want; seek(); };
    near(el, () => { load(v, true); v.addEventListener('loadeddata', () => to(still ? 1 : want)); });
    r.addEventListener('input', () => { touched = true; want = +r.value; seek(); });
    el.addEventListener('pointerdown', e => { if (e.button) return; touched = grip = true; x0 = e.clientX; v0 = want; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (grip) to(v0 + (e.clientX - x0) / Math.min(el.clientWidth, 900)); });
    ['pointerup', 'pointercancel'].forEach(k => el.addEventListener(k, () => { grip = false; }));
    if (!still) new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting)) return; o.disconnect(); const go = t => { if (touched) return; if (!v.duration) { requestAnimationFrame(go); return; } auto = auto || t; const k = clamp((t - auto - 500) / 3600, 0, 1); to(k); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }, { threshold: .5 }).observe(el); }

  // sounds of the film, off until somebody switches them on
  function sound() {
    const sw = $('.hear', box); let c, out, B = {}; const names = ['paper-1', 'paper-2', 'paper-3', 'click', 'lamp', 'stamp', 'dark', 'read', 'found'];
    const load = async () => { c = new (window.AudioContext || window.webkitAudioContext)(); const k = c.createDynamicsCompressor(); k.threshold.value = -12; out = c.createGain(); out.gain.value = .9; out.connect(k); k.connect(c.destination); await Promise.all(names.map(async n => { const b = await (await fetch(`media/h-${n}.m4a`)).arrayBuffer(); B[n] = await new Promise((y, x) => c.decodeAudioData(b, y, x)); })); };
    const on = () => c && c.state === 'running' && sw.getAttribute('aria-pressed') === 'true', hit = (n, g, rate = 1) => { if (!on() || !B[n]) return; const s = c.createBufferSource(), v = c.createGain(); s.buffer = B[n]; s.playbackRate.value = rate; v.gain.value = g; s.connect(v); v.connect(out); s.start(); };
    const way = $('.way', box); sw.addEventListener('click', async () => { const yes = sw.getAttribute('aria-pressed') !== 'true'; sw.setAttribute('aria-pressed', yes); $('span', sw).textContent = yes ? 'Sound is on' : 'Turn on the sound'; way.muted = !yes; if (yes) { try { if (!c) await load(); await c.resume(); hit('paper-2', .5); } catch { sw.hidden = true; } } else if (c) c.suspend(); });
    const sheet = { order: 'paper-1', note: 'paper-2', invoice: 'paper-3', pencil: 'click' };
    // the clip lights its last lamps unevenly (after .5 and then 2 s of clip time): the sound of the seventh to ninth waits, so that all ten keep one rhythm
    const machine = $('.machine video', box), late = { 6: 6.7, 7: 7.8, 8: 8.9 }, beat = i => { if (!late[i] || machine.currentTime >= late[i]) hit('click', .63); else if (box.classList.contains('is-machine')) requestAnimationFrame(() => beat(i)); };
    const ear = { slap: e => hit(sheet[e.name] || 'paper-1', e.name === 'pencil' ? .25 : .15 + .75 * e.v, .94 + Math.random() * .12), lift: e => hit(sheet[e.name] || 'paper-2', .16, 1.35), check: e => beat(e.i), lamp: () => hit('lamp', .8), stamp: () => hit('stamp', .71), found: () => hit('found', .6), word: e => hit('read', .30, .9 + e.i * .05), out: e => hit('dark', .07, 1 - e.i * .02) };
    Object.entries(ear).forEach(([k, f]) => box.addEventListener('hand:' + k, e => f(e.detail || {})));
  }
})();
