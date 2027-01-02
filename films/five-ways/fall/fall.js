/* One fall, five tools, one moment. Five short clips of the same 99 pictures are decoded here one picture at a time,
   so every tool always shows the same picture number. The visitor moves the edges between the tools and holds the time. */
(() => {
  const NAMES = ['Manim', 'HyperFrames', 'Remotion', 'Three.js', 'Blender'], KEYS = ['manim', 'hyperframes', 'remotion', 'threejs', 'blender'];
  const LINES = ['Explains. Every line is placed by number.', 'The code sets every fall as a curve.', 'It has no physics to work out a fall.', 'The fall and the crushed cardboard are worked out point by point.', 'The cardboard shows its thickness along a tear.'];
  const A = 40, Z = 138, TIP = 71, HITS = [88, 94, 100], REST = 112, STILLS = [40, 74, 88, 94, 100, 135];
  const WORDS = ['First hit', 'Second hit', 'Third hit'];
  // middle of the top carton, every second picture from 44 on, as parts of the whole picture: the way the hand follows
  const PATH = [[.827, .412], [.827, .412], [.829, .411], [.832, .41], [.835, .407], [.84, .405], [.845, .402], [.85, .4], [.855, .398], [.859, .397], [.862, .396], [.864, .395], [.865, .395], [.867, .395], [.869, .395], [.871, .395], [.876, .396], [.885, .408], [.896, .435], [.905, .477], [.914, .533], [.921, .603], [.926, .688], [.927, .692], [.928, .695], [.929, .698], [.93, .7]];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  // the ruler gives the fall itself most of its length
  const SCALE = [[A, 0], [75, .22], [104, .86], [Z, 1]];
  const toRuler = t => { for (let i = 1; i < 4; i++) { const [a, p] = SCALE[i - 1], [b, q] = SCALE[i]; if (t <= b) return mix(p, q, clamp((t - a) / (b - a))); } return 1; };
  const toTime = u => { for (let i = 1; i < 4; i++) { const [a, p] = SCALE[i - 1], [b, q] = SCALE[i]; if (u <= q) return mix(a, b, (u - p) / (q - p)); } return Z; };

  // ---- one clip: groups of pictures are decoded when they are needed and closed when they are not
  class Reel {
    constructor(data, off, set) { this.data = data; this.off = off; this.set = set; this.have = new Map(); this.busy = null; this.next = []; this.fresh(); }
    fresh() {
      this.dec = new VideoDecoder({ output: f => { const i = Math.round(f.timestamp / 1e6), g = Math.floor(i / this.set.gop), b = this.have.get(g); if (!b || b[i % this.set.gop]) return f.close(); b[i % this.set.gop] = f; this.ready && this.ready(); }, error: () => { this.broken = (this.broken || 0) + 1; this.busy = null; if (this.broken < 4) setTimeout(() => { this.drop(); this.fresh(); this.pump(); }, 50); } });
      this.dec.configure({ codec: this.set.codec, codedWidth: this.set.w, codedHeight: this.set.h, hardwareAcceleration: 'no-preference', optimizeForLatency: true });
    }
    drop() { for (const b of this.have.values()) b.forEach(f => f && f.close()); this.have.clear(); }
    want(list) { // the groups worth having now, most urgent first
      for (const [g, b] of this.have) if (!list.includes(g) && g !== this.busy) { b.forEach(f => f && f.close()); this.have.delete(g); }
      this.next = list.filter(g => !this.have.has(g)); this.pump();
    }
    pump() {
      if (this.busy !== null || !this.next.length || this.dec.state !== 'configured') return;
      const g = this.busy = this.next.shift(), { gop, n } = this.set, a = g * gop, b = Math.min(n, a + gop); this.have.set(g, []);
      for (let i = a; i < b; i++) this.dec.decode(new EncodedVideoChunk({ type: i === a ? 'key' : 'delta', timestamp: i * 1e6, data: this.data.subarray(this.off[i], this.off[i + 1]) }));
      this.dec.flush().then(() => { this.busy = null; this.pump(); }, () => {});
    }
    get(i) { const b = this.have.get(Math.floor(i / this.set.gop)); return b && b[i % this.set.gop]; }
    close() { this.drop(); if (this.dec.state !== 'closed') this.dec.close(); }
  }

  function mount(root, { base = 'fall/' } = {}) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.classList.add('fall');
    root.innerHTML = `
      <div class="f-names" role="group" aria-label="Show one tool">${NAMES.map((n, k) => `<button type="button" data-k="${k}">${n}</button>`).join('')}</div>
      <div class="f-stage"><canvas role="img" aria-label="Five tools show the same fall: a measured drawing, a poster, paper cutouts, a live browser scene and cardboard made in 3D. The last of four stacks of cartons falls in all of them at the same moment."></canvas>
        ${[1, 2, 3, 4].map(i => `<div class="f-edge" role="slider" tabindex="0" data-i="${i}" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-label="Edge between ${NAMES[i - 1]} and ${NAMES[i]}"><i></i></div>`).join('')}
        <p class="f-hint" aria-hidden="true"><svg viewBox="0 0 64 24"><path d="M2 12c14-7 36-7 56 0M49 4l10 8-11 7"/></svg><span>Pull a stack</span></p></div>
      <div class="f-bar"><div class="f-main"><button type="button" class="f-go">Let it fall</button></div>
        <div class="f-time"><svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1000 30"></svg><input type="range" min="0" max="1000" value="0" step="1" aria-label="Time in the fall"><div class="f-marks">${HITS.map((h, i) => `<button type="button" data-h="${h}">${['1st', '2nd', '3rd'][i]}<span> hit</span></button>`).join('')}</div></div>
        <div class="f-view" role="group" aria-label="View"><button type="button" class="f-side" aria-pressed="true">Side by side</button><button type="button" class="f-one" aria-pressed="false">Whole scene</button></div></div>
      <p class="f-now"><b></b> <span></span></p><p class="f-say" aria-live="polite"></p>`;
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const stage = $('.f-stage'), cv = $('canvas'), g = cv.getContext('2d', { alpha: false }), names = $$('.f-names button'), edges = $$('.f-edge'), bar = $('input'), go = $('.f-go'), side = $('.f-side'), one = $('.f-one'), hint = $('.f-hint'), now = $('.f-now'), say = $('.f-say');
    $('.f-time svg').innerHTML = Array.from({ length: Z - A + 1 }, (_, i) => { const t = A + i, x = toRuler(t) * 1000, h = HITS.includes(t) ? 30 : t % 5 ? 7 : 13; return `<path class="${HITS.includes(t) ? 'h' : ''}" d="M${x.toFixed(1)} ${30 - h}V30"/>`; }).join('');

    const FIFTHS = [0, .2, .4, .6, .8, 1], START = A, WAIT = 4; let W = 1, H = 1, small = false, dpr = 1;
    let t = START, mode = 'rest', dir = 1, e = [...FIFTHS], te = [...FIFTHS], dragEdge = 0, m = 1, tm = 1, // m: 1 is five views of the falling stack, 0 is one whole scene
      open = -1, shock = 0, touched = false, live = false, asked = -1, shown = -1, target = null, speed = 1, world = -3, last = 0, dirty = true;
    let set = null, reels = null, pics = null, loadState = 0;
    const HOME = () => small ? [0, .075, .19, .315, .445, 1] : [0, .43, .5535, .6635, .7735, 1]; // one tool for the 12, then one for each column
    const emit = (n, d) => root.dispatchEvent(new CustomEvent('fall:' + n, { detail: d }));
    const gap = () => (small ? 7 : 10) / W;

    // ---- loading: one sheet of five still pictures first, then the clips
    const sheets = new Map();
    const sheet = f => { if (!sheets.has(f)) { const im = new Image(); im.onload = () => { dirty = true; }; im.src = `${base}still-${small ? 's' : 'l'}-${f}.webp`; sheets.set(f, im); } const im = sheets.get(f); return im.complete && im.naturalWidth ? im : null; };
    const near = f => STILLS.reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a);
    const load = async () => {
      if (loadState) return; loadState = 1; sheet(A);
      if (!('VideoDecoder' in window)) { loadState = 3; return; }
      try {
        const all = await (await fetch(base + 'reels.json')).json(), real = W * dpr; set = small ? all.s : real > 1700 ? all.l : all.m;
        const ok = await VideoDecoder.isConfigSupported({ codec: set.codec, codedWidth: set.w, codedHeight: set.h }); if (!ok.supported) throw 0;
        const r = await Promise.all(KEYS.map(async k => new Reel(new Uint8Array(await (await fetch(`${base}${k}-${set.size}.bin`)).arrayBuffer()), set.off[k], set)));
        r.forEach(x => { x.ready = () => { dirty = true; }; }); reels = r; loadState = 2; dirty = true; root.classList.add('f-ready'); emit('ready');
      } catch { loadState = 3; dirty = true; }
    };

    // ---- where every tool is drawn: strips of one picture, or five views of the falling stack
    const CUT = () => small ? [0, 1] : (v => [(1 - v) * .74, v])(Math.min(1, H / W * 2)); // a low window cuts the picture, mostly above the cartons
    const ROW = .42, CROP = [.59, .7], zoom = () => Math.min(.235, .1 * W / H); // how much of the picture one of the five views shows
    const place = k => { // where a tool is drawn, and which part of its picture
      const u = m * m * (3 - 2 * m), c = CUT(), d = { x: e[k], y: 0, w: e[k + 1] - e[k], h: 1 }, s = { x: d.x, y: c[0], w: d.w, h: c[1] }; if (m < .001) return [d, s];
      let b = d, q;
      if (small) { const top = k < 3, w = top ? 1 / 3 : .5, h = top ? ROW : 1 - ROW, z = CROP[top ? 0 : 1], qh = h * H * z / (1.25 * w * W); b = { x: (top ? k : k - 3) * w, y: top ? 0 : ROW, w, h }; q = { x: 1 - z, y: clamp(.86 - qh, 0, 1 - qh), w: z, h: qh }; }
      else { const z = zoom(), w = Math.min(1, z * d.w / .2), h = Math.min(1, z * 10 * H / W); q = { x: clamp(.8825 - w / 2, 0, 1 - w), y: (1 - h) * .74, w, h }; }
      const o = {}, p = {}; for (const i of 'xywh') { o[i] = mix(d[i], b[i], u); p[i] = mix(s[i], q[i], u); } return [o, p];
    };
    const draw = f => {
      const i = f - A, got = reels && reels.map((r, k) => e[k + 1] - e[k] < .0005 && m < .01 ? null : r.get(i)), full = got && got.every((x, k) => x || (e[k + 1] - e[k] < .0005 && m < .01));
      let im = null; if (!full) { if (shown >= 0 && reels) return false; im = sheet(near(f)) || (near(f) === A ? null : sheet(74) || sheet(A)); if (!im) return false; }
      const w = cv.width, h = cv.height, line = Math.round((small ? 2.5 : 3) * dpr); g.fillStyle = '#f4ebdd'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 5; k++) {
        const [d, s] = place(k), x0 = Math.round(d.x * w) + (d.x > .001 ? line >> 1 : 0), x1 = Math.round((d.x + d.w) * w) - (d.x + d.w < .999 ? line >> 1 : 0), y0 = Math.round(d.y * h) + (d.y > .001 ? line >> 1 : 0), y1 = Math.round((d.y + d.h) * h) - (d.y + d.h < .999 ? line >> 1 : 0);
        if (x1 - x0 < 1 || y1 - y0 < 1) continue;
        const src = full ? got[k] : im, sw = full ? src.displayWidth : im.naturalWidth, sh = full ? src.displayHeight : im.naturalHeight / 5, oy = full ? 0 : k * sh;
        const X = d.x * w, Y = d.y * h, kx = d.w * w / s.w, ky = d.h * h / s.h; // the whole picture, seen through a window: Safari draws only whole video pictures
        g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
        if (full) g.drawImage(src, X - s.x * kx, Y - s.y * ky, kx, ky); else g.drawImage(src, 0, oy, sw, sh, X - s.x * kx, Y - s.y * ky, kx, ky); g.restore();
      }
      if (full) shown = f; return true;
    };
    const ask = f => { // which groups of pictures are needed soon
      if (!reels) return; const i = f - A, G = set.gop, c = Math.floor(i / G), top = Math.floor((set.n - 1) / G), list = [c], n = c + dir; if (n >= 0 && n <= top) list.push(n);
      const key = c * 4 + dir; reels.forEach((r, k) => { const seen = e[k + 1] - e[k] > .0005 || te[k + 1] - te[k] > .0005 || m > 0 || warm; r.want(seen ? list : []); }); asked = key;
    };
    // all five clips are opened and drawn once, very small, before the first look starts
    let warm = false; const heat = () => { if (tour !== null || still) return true; warm = true; const f = reels.map(r => r.get(START - A)); if (!f.every(Boolean)) return false; f.forEach((x, k) => g.drawImage(x, k * 2, 0, 2, 2)); dirty = true; return true; };
    const has = f => !reels || reels.every((r, k) => (e[k + 1] - e[k] < .0005 && m < .01) || r.get(f - A));

    // ---- names, handles, ruler
    const lay = () => {
      const pad = small ? 8 : 14, w = names.map(n => n.offsetWidth), x = []; let end = -pad;
      for (let k = 0; k < 5; k++) { const [d] = place(k); x[k] = Math.max(d.x * W + (k ? 6 : Math.min(48, Math.max(20, W * .03))), end + pad); end = x[k] + w[k]; }
      end = W - 6; for (let k = 4; k >= 0; k--) { x[k] = Math.min(x[k], end - w[k]); end = x[k] - pad; }
      const wide = [0, 1, 2, 3, 4].reduce((a, k) => e[k + 1] - e[k] > e[a + 1] - e[a] ? k : a, 0);
      if (small) { const free = (W - 24 - w.reduce((a, b) => a + b)) / 4; let l = 12; for (let k = 0; k < 5; k++) { x[k] = l; l += w[k] + free; } } // a phone: one row, or the name on its own view
      names.forEach((n, k) => { let y = 0, X = x[k]; if (small) { const [d] = place(k), low = k > 2, u = m * m * (3 - 2 * m); X = mix(X, d.x * W + (low ? 12 : k ? 6 : 12), u); y = low ? u * (44 + ROW * H) : 0; n.classList.toggle('chip', low && m > .5); } n.style.transform = `translate(${X.toFixed(1)}px,${y.toFixed(1)}px)`; const on = open >= 0 && !tm ? k === open : false; n.setAttribute('aria-pressed', on); n.classList.toggle('thin', (e[k + 1] - e[k]) * W < 40 && m < .5); });
      edges.forEach((h, i) => { const x = e[i + 1] * W, z = x > W / 2 ? 9 - i : i + 1, lost = [1, 2, 3, 4].some(j => j !== i + 1 && Math.abs(e[j] * W - x) < 20 && (x > W / 2 ? j < i + 1 : j > i + 1)) && dragEdge !== i + 1; h.style.transform = `translateX(${clamp(x, 15, W - 15).toFixed(1)}px)`; h.style.zIndex = dragEdge === i + 1 ? 12 : z; h.classList.toggle('lost', lost); h.style.opacity = small ? 1 - Math.min(1, m * 3) : 1; h.style.pointerEvents = small && m > .1 ? 'none' : ''; h.setAttribute('aria-valuenow', Math.round(e[i + 1] * 100)); });
      const fx = small ? .72 : .885, shared = m <= .5 && HOME().every((x, i) => Math.abs(x - e[i]) < .01), k = m > .5 ? -1 : shared ? -2 : [0, 1, 2, 3, 4].find(k => fx < e[k + 1]) ?? 4;
      if (k !== world) { world = k; now.firstElementChild.textContent = k < 0 ? 'All five' : NAMES[k]; now.lastElementChild.textContent = k === -2 ? 'One scene, and all five tools share it.' : k < 0 ? 'The same moment of the fall in every picture.' : LINES[k]; emit('world', { k: shared ? 4 : k }); }
    };
    const clock = () => { const v = Math.round(toRuler(t) * 1000); bar.value = v; bar.style.setProperty('--p', v / 10 + '%'); bar.setAttribute('aria-valuetext', t < 46 ? 'The stack stands' : t < 75 ? 'The stack leans' : t < 88 ? 'The stack falls' : t < 94 ? 'After the first hit' : t < 100 ? 'After the second hit' : 'Three cartons are broken');
      const label = mode === 'go' || mode === 'back' ? 'Stop' : t >= Z - 1 ? 'Pull it back' : 'Let it fall'; if (go.textContent !== label) go.textContent = label; };
    const size = () => { const b = stage.getBoundingClientRect(), s = innerWidth < 700; W = b.width; if (s !== small) { small = s; te = tm && !s ? [...FIFTHS] : [...HOME()]; e = [...te]; open = -1; } root.classList.toggle('f-small', s); H = stage.clientHeight; dpr = Math.min(s ? 2 : 2, devicePixelRatio || 1); const w = Math.min(s ? 900 : 2560, Math.round(W * dpr)); if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); } dirty = true; lay(); };

    // ---- time
    const cross = (a, b) => HITS.forEach((h, i) => { if (a < h && b >= h) { shock = 1; emit('hit', { i, k: m > .5 || world === -2 ? 4 : world, all: m > .5 }); } });
    const move = n => { n = clamp(n, A, Z); if (n === t) return; dir = n > t ? 1 : -1; if (n - t < 9 && n > t) cross(t, n); t = n; dirty = true; };
    const tell = s => { say.textContent = ''; requestAnimationFrame(() => { say.textContent = s; }); };
    const where = () => { const k = m > .5 ? 'all five tools' : NAMES[world === -2 ? 4 : Math.max(0, world)]; return t < 46 ? `The stack stands. You see the fall in ${k}.` : t < 88 ? `The stack leans. You see the fall in ${k}.` : t < REST ? `${WORDS[t < 94 ? 0 : t < 100 ? 1 : 2]}. You see the fall in ${k}.` : `Three cartons are broken, nine still stand. You see the fall in ${k}.`; };
    const run = (to, how) => { target = to; mode = how; speed = 0; dirty = true; clock(); };
    const fall = () => { if (t >= Z - 1) return run(A, 'back'); run(Z, 'go'); emit('lean'); };
    const stop = () => { mode = t <= A ? 'rest' : 'hold'; target = null; t = Math.round(t); dirty = true; clock(); tell(where()); };
    const jump = h => { touch(); if (still) { move(h); stop(); return; } if (Math.abs(t - h) < .5) return; target = h; mode = h > t ? 'go' : 'back'; speed = 0; };
    const touch = () => { if (!touched) { touched = true; warm = false; root.classList.add('f-touched'); } tour = null; };

    // ---- the first look: the stacks stand and the sign is there. If nobody touches them they fall by themselves, once, and stand up again
    let tour = null;
    const begin = since => { if (touched || tour !== null || still) return; tour = Math.min(-1, (performance.now() - since) / 1000 - WAIT); };
    const guide = dt => { if (tour === null) return; if (tour < 0) { tour += dt; if (tour >= 0) { tour = 0; run(Z, 'go'); } return; } if (mode === 'hold' && t >= Z - 1) { tour += dt; if (tour > .9) run(A, 'back'); } if (mode === 'rest' && tour > .9) { tour = null; warm = false; } };
    const again = () => { if (touched || still) return; tour = null; t = START; mode = 'rest'; target = null; dirty = true; clock(); }; // out of sight and never touched: they stand when the visitor comes back

    const frame = ms => {
      if (!live) return; requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms;
      if (mode === 'go' || mode === 'back') {
        const s = mode === 'go' ? 1 : -1; speed = Math.min(1, speed + dt * 6); let n = t + s * dt * 30 * speed * (s < 0 ? clamp(Math.abs(t - target) / 16, .35, 2.4) : 1);
        if (reels && !has(clamp(Math.round(n), A, Z)) && Math.round(n) !== Math.round(t)) { ask(clamp(Math.round(n), A, Z)); n = Math.round(t) + s * .49; }
        if ((n - target) * s >= 0) { move(target); stop(); } else move(n); clock();
      }
      guide(dt);
      let moving = false; for (let i = 1; i < 5; i++) { const d = te[i] - e[i]; if (Math.abs(d) > .0003) { e[i] += i === dragEdge ? d : d * (1 - Math.exp(-dt * (dragEdge ? 26 : 7.5))); moving = true; } else e[i] = te[i]; }
      if (m !== tm) { m = still ? tm : tm > m ? Math.min(tm, m + dt * 2.2) : Math.max(tm, m - dt * 2.2); moving = true; }
      if (shock > .01) { shock *= Math.exp(-dt * 9); stage.style.setProperty('--k', (shock * Math.cos(ms * .07) * 5).toFixed(2) + 'px'); } else if (shock) { shock = 0; stage.style.setProperty('--k', '0px'); }
      if (moving) { dirty = true; lay(); }
      if (dirty) { const f = clamp(Math.round(t), A, Z); ask(f); if (draw(f)) dirty = moving || !!(reels && shown !== f); }
    };

    // ---- hands
    const pos = ev => { const b = stage.getBoundingClientRect(); return [(ev.clientX - b.left) / W, (ev.clientY - b.top) / H]; };
    const mark = () => { side.setAttribute('aria-pressed', !!tm); one.setAttribute('aria-pressed', !tm); root.classList.toggle('f-all', !!tm); dirty = true; };
    const leave = () => { if (tm) { tm = 0; mark(); } }, enter = () => { tm = 1; open = -1; te = small ? [...HOME()] : [...FIFTHS]; mark(); lay(); tell('Five views of the same fall, side by side.'); };
    const pair = i => { te = te.map((v, j) => j < i ? 0 : j > i ? 1 : e[i]); dirty = true; }; // an edge pulled out of the five views opens the scene of its two tools
    const opened = () => { open = [0, 1, 2, 3, 4].find(k => te[k + 1] - te[k] > .995) ?? -1; };
    const push = (i, x) => { const q = gap(); te[i] = x < .012 ? 0 : x > .988 ? 1 : x; for (let j = i - 1; j > 0; j--) te[j] = clamp(Math.min(te[j], te[j + 1] - q)); for (let j = i + 1; j < 5; j++) te[j] = clamp(Math.max(te[j], te[j - 1] + q)); opened(); dirty = true; };
    const slide = s => { te = [0, 1, 2, 3, 4, 5].map(j => j === 0 ? 0 : j === 5 ? 1 : clamp(j - s)); opened(); dirty = true; };
    edges.forEach((h, i0) => { const i = i0 + 1; let off = 0;
      h.addEventListener('pointerdown', ev => { touch(); const two = tm > 0; leave(); ev.preventDefault(); h.setPointerCapture(ev.pointerId); dragEdge = i; off = e[i] - pos(ev)[0]; if (two) pair(i); else te = [...e]; h.classList.add('on'); h.focus({ preventScroll: true }); emit('edge', { on: true }); });
      h.addEventListener('pointermove', ev => { if (dragEdge === i) { push(i, pos(ev)[0] + off); e[i] = te[i]; lay(); } });
      const up = () => { if (dragEdge !== i) return; dragEdge = 0; h.classList.remove('on'); tell(where()); }; h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      h.addEventListener('keydown', ev => { const s = { ArrowLeft: -.03, ArrowDown: -.03, ArrowRight: .03, ArrowUp: .03, PageDown: -.15, PageUp: .15, Home: -1, End: 1 }[ev.key]; if (!s) return; ev.preventDefault(); touch(); if (tm) { leave(); pair(i); } push(i, te[i] + s); });
    });
    const show = k => { touch(); if (open === k && !tm) return enter(); leave(); slide(k); lay(); tell(`${NAMES[k]} fills the picture.`); };
    // the row of names: a click opens one tool, a hand that moves along it slides through all five
    const row = $('.f-names'); let rub = null;
    row.addEventListener('pointerdown', ev => { if (ev.button) return; rub = { id: ev.pointerId, x: ev.clientX, on: false, s: 0 }; });
    row.addEventListener('pointermove', ev => { if (!rub || rub.id !== ev.pointerId) return; if (!rub.on && Math.abs(ev.clientX - rub.x) > 6) { rub.on = true; touch(); leave(); row.setPointerCapture(ev.pointerId); } if (rub.on) slide(clamp((ev.clientX - row.getBoundingClientRect().left) / W * 4.6 - .3, 0, 4)); });
    const rubbed = () => { if (rub && rub.on) { row.classList.add('rubbed'); setTimeout(() => row.classList.remove('rubbed'), 0); tell(where()); } rub = null; }; row.addEventListener('pointerup', rubbed); row.addEventListener('pointercancel', rubbed);
    names.forEach((n, k) => n.addEventListener('click', () => { if (!row.classList.contains('rubbed')) show(k); }));
    side.addEventListener('click', () => { touch(); enter(); }); one.addEventListener('click', () => { touch(); leave(); te = [...HOME()]; open = -1; dirty = true; tell('One scene, and all five tools share it.'); });

    // the picture itself is the time: the hand takes the stack and carries it along its way
    const at = f => { const q = clamp((f - 44) / 2, 0, PATH.length - 1.001), i = Math.floor(q), u = q - i, a = PATH[i], b = PATH[i + 1]; return [mix(a[0], b[0], u) * unit, mix(a[1], b[1], u) * .562 * unit]; };
    let hold = null, unit = 1; // unit: how wide the whole picture is where the hand is
    cv.addEventListener('pointerdown', ev => { if (ev.button) return; touch(); const [, py] = pos(ev); unit = small ? 2.5 * W * (m < .5 ? 1 : (py < ROW ? 1 / 3 / CROP[0] : .5 / CROP[1])) : m < .5 ? W : .2 * W / zoom(); hold = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, was: mode, down: t >= Z - 1, moved: false, at: ev.timeStamp }; cv.setPointerCapture(ev.pointerId); if (mode === 'go' || mode === 'back') { mode = 'hand'; clock(); } root.classList.add('f-hold'); });
    cv.addEventListener('pointermove', ev => { if (!hold || ev.pointerId !== hold.id) return; const dx = ev.clientX - hold.x, dy = ev.clientY - hold.y; if (!hold.moved && Math.hypot(ev.clientX - hold.x0, ev.clientY - hold.y0) < 5) return; if (!hold.moved) { hold.moved = true; mode = 'hand'; emit('grab'); }
      hold.x = ev.clientX; hold.y = ev.clientY; let left = null, n = t;
      for (let s = 0; s < 60; s++) { // along the way of the top carton: the direction looks a little ahead, the step is the real one
        const a = at(n), b = at(n + 1), c = at(n + 7), tx = c[0] - a[0], ty = c[1] - a[1], far = Math.hypot(tx, ty), len = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), W * (small ? .005 : .0016)), dot = far > 1 ? (dx * tx + dy * ty) / far : dx;
        if (left === null) left = Math.abs(dot) > Math.abs(dx) ? dot : dx;
        const step = Math.sign(left) * Math.min(1, Math.abs(left) / len); n += step; left -= step * len; if (Math.abs(left) < .01 || n <= A || n >= Z) break; }
      const was = t; move(n); clock(); if (t !== was) emit('pull', { d: Math.abs(t - was) }); });
    const let_go = ev => { if (!hold || ev.pointerId !== hold.id) return; const h = hold; hold = null; root.classList.remove('f-hold'); if (!h.moved) { if (h.was === 'go' || h.was === 'back') return stop(); return ev.type === 'pointerup' ? fall() : clock(); } root.classList.toggle('f-pulled', t > A + 1); if (ev.type === 'pointercancel' || still) return stop(); if (t <= A + 1) return stop(); if (t >= Z - 1) return h.down ? run(A, 'back') : stop(); if (t < TIP) run(A, 'back'); else run(Z, 'go'); };
    cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
    bar.addEventListener('input', () => { touch(); mode = 'hand'; target = null; let n = toTime(bar.value / 1000); const h = HITS.find(h => Math.abs(toRuler(h) - bar.value / 1000) < .012); move(h ?? n); clock(); }); bar.addEventListener('change', stop);
    bar.addEventListener('keydown', ev => { const s = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 6, PageDown: -6 }[ev.key]; if (!s) return; ev.preventDefault(); touch(); mode = 'hand'; move(Math.round(t) + s); stop(); });
    $$('.f-marks button').forEach(b => { b.style.left = toRuler(+b.dataset.h) * 100 + '%'; b.addEventListener('click', () => jump(+b.dataset.h)); });
    go.addEventListener('click', () => { touch(); if (mode === 'go' || mode === 'back') stop(); else if (still) { move(t >= Z - 1 ? A : Z); stop(); } else fall(); });

    mark(); size(); new ResizeObserver(size).observe(stage); root.classList.add('f-ask'); lay(); clock(); if (document.fonts) document.fonts.ready.then(lay);
    let close = false; const moved = () => { if (close && (scrollY > 0 || root.getBoundingClientRect().top < innerHeight)) { removeEventListener('scroll', moved); load(); } }; // nothing heavy for a visitor who only sees the film
    addEventListener('scroll', moved, { passive: true }); new IntersectionObserver(es => { close = es[es.length - 1].isIntersecting; moved(); }, { rootMargin: '900px' }).observe(root);
    new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on && !live) { live = true; last = performance.now(); dirty = true; requestAnimationFrame(frame); } else if (!on && live) { live = false; if (mode === 'go' || mode === 'back') { mode = 'hold'; clock(); } again(); if (reels) { reels.forEach(r => r.want([])); shown = -1; } } }, { threshold: 0 }).observe(stage);
    new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) { const since = performance.now(), k = () => { if (loadState < 2 || (reels && !touched && !heat())) setTimeout(k, 60); else begin(since); }; k(); } }, { threshold: .55 }).observe(stage);
    return { get state() { return { t, mode, e: [...e], m, world, shown, loadState }; }, move: f => { touch(); move(f); stop(); }, show };
  }
  window.FiveWays = { mount, Reel };
})();
