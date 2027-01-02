// Films leave their frames. Real text and links stay in the page; this draws the same page again, as matter.
import { QUAD_VS, MAIN_FS, WING_VS, WING_FS, CHIP_VS, CHIP_FS } from './shaders.js';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const canvas = $('#stage'), ring = $('#ring'), links = $$('.all a'), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(hover: none)');
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
const Q = new URLSearchParams(location.search), stats = window.stageStats = { frames: [], dpr: 0 };
if (gl && !Q.has('nogl')) start().catch(e => { console.error(e); root.classList.remove('gl'); }); // without WebGL the page below stays what it is: a list with pictures, words and links

async function start() {
  // ---------- small helpers
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = (v, f) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); p.parts = [a, b]; return p; };
  const ready = p => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(p.parts.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p)); p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); p.u[k] = gl.getUniformLocation(p, a.name); } return p; };
  const P = { main: prog(QUAD_VS, MAIN_FS), wing: prog(WING_VS, WING_FS), chip: prog(CHIP_VS, CHIP_FS) };
  const ext = gl.getExtension('KHR_parallel_shader_compile'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const load = async u => { const r = await fetch(u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }); };
  const names = ['ink0', 'ink1', 'ink2', 'ink3', 'sea', 'twelve', 'five', 'dollar'];
  const [pics, sky, caustic, light, fly, chips, line] = await Promise.all([Promise.all(names.map(n => load(`assets/${n}.webp`))), load('assets/sky.webp'), load('assets/caustic.webp'), load('assets/sealight.png'), load('assets/butterfly.webp'), load('assets/shavings.webp'), fetch('assets/sealine.json').then(r => r.json())]);
  if (ext) while (!Object.values(P).every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 16));
  Object.values(P).forEach(ready);
  const tex = (unit, o = {}) => { const t = gl.createTexture(), T = o.target || gl.TEXTURE_2D; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(T, t); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, o.min || gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, o.wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, o.wrapT || o.wrap || gl.CLAMP_TO_EDGE); t.unit = unit; t.T = T; return t; };
  const bind = t => { gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(t.T, t); return t; };
  const img = (t, b, mip) => { bind(t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
  const MIP = gl.LINEAR_MIPMAP_LINEAR, U = { uText: 0, uRows: 1, uWater: 2, uSky: 3, uCaus: 4, uLight: 5, uClips: 6, uSeaVid: 7, uThings: 8, uFly: 9, uShade: 10, uPics: 11, uNoise: 12, uTex: 13, chip: 14, up: 15, uRock: 16, uGlass: 17, uFloor: 18 };
  const tText = tex(U.uText, { min: MIP }), tRows = tex(U.uRows, {}), tWater = tex(U.uWater), tClip = tex(U.uClips, { target: gl.TEXTURE_2D_ARRAY }), tSea = tex(U.uSeaVid);
  gl.activeTexture(gl.TEXTURE0 + U.uClips); gl.texStorage3D(tClip.T, 1, gl.RGBA8, 1280, 720, 3); for (const t of [tSea]) { bind(t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); }
  img(tex(U.uSky), sky); img(tex(U.uCaus, { min: MIP, wrap: gl.REPEAT }), caustic, 1); img(tex(U.uLight, { wrap: gl.REPEAT, wrapT: gl.CLAMP_TO_EDGE }), light); img(tex(U.uTex, { min: MIP }), fly, 1); img(tex(U.chip, { min: MIP }), chips, 1);
  { const t = tex(U.uPics, { target: gl.TEXTURE_2D_ARRAY, min: MIP }); gl.texStorage3D(t.T, 11, gl.RGBA8, 1280, 720, pics.length); pics.forEach((b, i) => gl.texSubImage3D(t.T, 0, 0, 0, i, 1280, 720, 1, gl.RGBA, gl.UNSIGNED_BYTE, b)); gl.generateMipmap(t.T); }
  { // noise that repeats: soft, cloudy, fine, fibre
    const N = 256, d = new Uint8Array(N * N * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const val = n => { const g = Float32Array.from({ length: n * n }, rnd); return (x, y) => { const X = x / N * n, Y = y / N * n, i = X | 0, j = Y | 0; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (p, q) => g[(q % n) * n + p % n]; return lerp(lerp(a(i, j), a(i + 1, j), u), lerp(a(i, j + 1), a(i + 1, j + 1), u), v); }; };
    const o = [4, 8, 16, 32, 64, 128].map(val), f = [val(97), val(41)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, v = o.map(k => k(x, y)); d[i] = 255 * (v[1] * .62 + v[2] * .38); d[i + 1] = 255 * clamp((v[0] * .42 + v[1] * .26 + v[2] * .16 + v[3] * .1 + v[4] * .06 - .5) * 1.5 + .5); d[i + 2] = 255 * v[5]; d[i + 3] = 255 * clamp(f[0](x, y) * .4 + f[1](y, x) * .3 + v[5] * .3); }
    bind(tex(U.uNoise, { min: MIP, wrap: gl.REPEAT })); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); }
  const tRock = tex(U.uRock, { min: MIP, wrap: gl.REPEAT }), tGlass = tex(U.uGlass, { min: MIP }), tFloor = tex(U.uFloor, { min: MIP, wrap: gl.REPEAT }); for (const t of [tRock, tGlass, tFloor]) { bind(t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 0])); }
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
  const vao = (d, n) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); buf(d); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); v.count = d.length / n; return v; };
  const quad = vao([-1, -1, 3, -1, -1, 3], 2), card = vao([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1], 2);
  const wing = (() => { const d = [], nx = 14, ny = 14, mid = 568 / 1100, strip = (a, b, s, m) => { for (let j = 0; j < ny; j++) for (let i = 0; i < m; i++) { const p = (i, j) => [lerp(a, b, i / m), j / ny, s]; for (const q of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) d.push(...p(i + q[0], j + q[1])); } }; strip(0, mid, -1, nx); strip(mid, 1, 1, nx); return vao(d, 3); })();
  const target = (unit, w, h, fmt = gl.RGBA8, f = gl.RGBA, mip, type = gl.UNSIGNED_BYTE) => { const t = tex(unit, { min: mip ? MIP : gl.LINEAR }); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, f, type, null); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b, w, h, mip }; };
  let fThings, fShade; const half = !!gl.getExtension('EXT_color_buffer_float'), fFly = half ? target(U.uFly, 900, 900, gl.RGBA16F, gl.RGBA, false, gl.HALF_FLOAT) : target(U.uFly, 900, 900);

  // ---------- the page, measured and printed as a mask
  let W = 0, H = 0, docH = 0, dpr = 1, k = 1, rowsN = 0, rows, films = [], ink, sea, wish, dust, glass, five, glassReady = false, byKind = {}, quality = 1;
  const doc = document.createElement('canvas'), g2 = doc.getContext('2d', { willReadFrequently: false });
  // the button of each film is part of the same mask: an outline at rest, a full shape with the words cut out when its film is pointed at
  let gos = [], tdNow = 1; const goDoc = document.createElement('canvas'), g3 = goDoc.getContext('2d');
  const drawGo = (g, o) => { const { x, y, w, h } = o, m = y + h / 2; g.save(); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 1, y + 1, w - 2, h - 2, h / 2 - 1); g.stroke(); if (o.full) { g.fill(); g.fillStyle = '#000'; }
    g.beginPath(); g.moveTo(o.tx - 23, m - 7); g.lineTo(o.tx - 11, m); g.lineTo(o.tx - 23, m + 7); g.fill(); g.font = o.font; g.letterSpacing = '0px'; g.textBaseline = 'alphabetic'; const c = g.measureText('H'); g.fillText(o.word, o.tx, m + c.actualBoundingBoxAscent / 2); g.restore(); };
  const lightGo = a => { let n = 0; for (const o of gos) { const full = o.a === a; if (o.full === full) continue; o.full = full; n++; const X = Math.floor((o.x - 2) * tdNow), Y = Math.floor((o.y - 2) * tdNow); goDoc.width = Math.ceil((o.w + 4) * tdNow); goDoc.height = Math.ceil((o.h + 4) * tdNow); g3.fillStyle = '#000'; g3.fillRect(0, 0, goDoc.width, goDoc.height); g3.setTransform(tdNow, 0, 0, tdNow, -X, -Y); drawGo(g3, o);
      bind(tText); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, X, Y, gl.RED, gl.UNSIGNED_BYTE, goDoc); } if (n) { gl.generateMipmap(gl.TEXTURE_2D); wake(); } };
  function layout() {
    W = root.clientWidth; H = canvas.clientHeight; docH = Math.max(root.scrollHeight, H); const sx = scrollX, sy = scrollY;
    dpr = Math.min(devicePixelRatio || 1, 2) * quality; stats.dpr = dpr; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    k = clamp(W / 1440, .62, 1.25);
    const td = Math.min(Math.min(devicePixelRatio || 1, 2), gl.getParameter(gl.MAX_TEXTURE_SIZE) / docH); doc.width = Math.round(W * td); doc.height = Math.round(docH * td);
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.fillStyle = '#000'; g2.fillRect(0, 0, doc.width, doc.height); g2.scale(td, td); g2.textBaseline = 'alphabetic';
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = document.createRange();
    for (let n; (n = walk.nextNode());) { const e = n.parentElement; if (!n.data.trim() || e.closest('script,style,.go')) continue; const c = getComputedStyle(e), soft = c.color.includes('185') ? .76 : 1;
      g2.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; g2.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing; g2.fillStyle = `rgba(255,255,255,${soft})`; const m = g2.measureText('x'), as = m.fontBoundingBoxAscent, de = m.fontBoundingBoxDescent;
      for (const w of n.data.matchAll(/\S+/g)) { r.setStart(n, w.index); r.setEnd(n, w.index + w[0].length); const b = r.getBoundingClientRect(); g2.fillText(w[0], b.left + sx, b.top + sy + (b.height - as - de) / 2 + as); }
      if (c.textDecorationLine.includes('underline')) { r.selectNodeContents(n); const b = r.getBoundingClientRect(); g2.fillRect(b.left + sx, b.top + sy + (b.height - as - de) / 2 + as + 4, b.width, 1); } }
    tdNow = td; gos = links.map(a => { const e = $('.go', a), b = e.getBoundingClientRect(), c = getComputedStyle(e); r.selectNodeContents(e); const t = r.getBoundingClientRect(); return { a, x: b.left + sx, y: b.top + sy, w: b.width, h: b.height, tx: t.left + sx, font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, word: e.textContent, full: false }; }); for (const o of gos) drawGo(g2, o);
    bind(tText); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, doc); gl.generateMipmap(gl.TEXTURE_2D);
    films = links.map((a, i) => { const b = $('.pic', a).getBoundingClientRect(), w = a.dataset.world || 'clip'; return { a, i, w, x: b.left + sx, y: b.top + sy, W: b.width, H: b.height, clip: a.dataset.clip, title: (() => { const t = $('h2', a), q = document.createRange(); q.selectNodeContents(t); const z = q.getBoundingClientRect(), y = $('.go', a).getBoundingClientRect(); return { r: z.right + sx, t: z.top + sy, b: z.bottom + sy, end: y.bottom + sy }; })() }; });
    byKind = Object.fromEntries(films.map(f => [f.w, f])); rowsN = Math.min(4096, Math.ceil(docH / 2)); rows = new Float32Array(rowsN * 8);
    if (fThings) for (const f of [fThings, fShade]) { gl.deleteFramebuffer(f.b); gl.deleteTexture(f.t); }
    fThings = target(U.uThings, canvas.width, canvas.height); fShade = target(U.uShade, 720, Math.round(720 * H / W), gl.R8, gl.RED, true);
    ink = newInk(); sea = newSea(); wish = newWish(); dust = newDust(); glass = newGlass(); five = newFive();
  }

  // ---------- wet ink: the tool is moved by strokes, every row of the page remembers what passed over it
  function newInk() { const f = byKind.ink, s = 1.18 * Math.max(.8, k); return { f, s, on: false, want: false, y: f.y - 2 * s, l: f.x - 12 * k, r: f.x + f.W + 12 * k, v: 0, turn: 0, black: 0, dir: 1, q: [], cur: null, lift: 0, full: 1, back: 0, rest: true, hold: 0, grown: false, gt: 0, phase: null }; }
  const pull = (o, to, col, v) => o.q.push({ to, col, v });
  // the part of the page below or above the window gets the same pass, so scrolling never shows a hole
  function beyond(o, id) { for (let i = 0; i < rowsN; i++) { const y = i * docH / rowsN, j = i * 4, m = rowsN * 4 + j; if ((o.dir > 0 ? y < o.y : y > o.y) || rows[j + 3] === id) continue; if (o.black) rows[j + 1] = 1; else { rows[j] = rows[j + 1] ? 1 : Math.min(2, rows[j] + 1); rows[j + 1] = 0; } rows[j + 2] = .4; rows[m] = -99; rows[m + 1] = W + 99; } }
  function stepInk(o, dt, vy) {
    const top = vy - 70 * o.s, bot = vy + H + 70 * o.s, f = o.f;
    if (o.want && o.rest && !o.q.length && !o.cur) { o.on = true; o.rest = false; o.back = 0; rows.fill(0); pull(o, 'bot', 'red', 1120); pull(o, 'top', 'red', 1350); o.phase = 'red'; }
    if (!o.want && o.phase === 'red') { o.phase = 'black'; o.q = o.cur ? [] : o.q; if (o.cur) { o.cur.v *= 1.5; } else o.q = []; pull(o, 'far', 'black', 2100); }
    if (o.want && o.phase === 'black' && !o.cur && !o.q.length) { o.phase = 'red'; pull(o, 'far', 'red', 1500); }
    if (!o.cur && o.q.length) { if (o.park) o.y = o.park === 'top' ? top : bot; o.cur = o.q.shift(); let to = o.cur.to; if (to === 'far') to = Math.abs(o.y - top) < Math.abs(o.y - bot) ? 'bot' : 'top'; o.cur.to = to; o.cur.from = o.y; o.dir = to === 'bot' ? 1 : -1; o.cur.t = 0; if (o.y < top || o.y > bot) { o.black = o.cur.col === 'black' ? 1 : 0; o.full = 1; } else if (!o.grown) { o.cur.slow = .22; } else o.black = o.cur.col === 'black' ? 1 : 0; }
    if (!o.rest && !o.cur && o.park) o.y = o.park === 'top' ? top : bot;
    const was = o.y, wl = o.l, wr = o.r;
    if (o.cur) { const c = o.cur, goal = c.to === 'bot' ? bot : top, left = Math.abs(goal - o.y); c.t += dt; const acc = 9000, vmax = c.v * Math.max(.75, H / 900), target = Math.min(vmax, Math.max(260, Math.sqrt(2 * 5200 * left + 1))); o.v += clamp(target - o.v, -acc * dt, acc * (c.slow ? .55 : 1) * dt);
      o.y += o.dir * o.v * dt; if ((o.dir > 0 && o.y >= goal) || (o.dir < 0 && o.y <= goal)) { o.y = goal; o.cur = null; o.v = 0; o.park = o.dir > 0 ? 'bot' : 'top'; beyond(o, c.id); }
      const g = ss(0, .42, o.gt = (o.gt || 0) + dt); if (!o.grown) { const e = g * g; o.l = lerp(f.x - 12 * k, -60, e); o.r = lerp(f.x + f.W + 12 * k, W + 60, e); if (g >= 1) o.grown = true; }
      const a = Math.min(was, o.y), b = Math.max(was, o.y), i0 = Math.max(0, Math.floor(a / docH * rowsN)), i1 = Math.min(rowsN - 1, Math.ceil(b / docH * rowsN)), blk = o.black;
      for (let i = i0; i <= i1; i++) { const j = i * 4, m = rowsN * 4 + j; if (c.id !== undefined && rows[j + 3] === c.id) continue; rows[j + 3] = c.id ??= Math.fround(Math.random()); if (blk) { rows[j + 1] = 1; } else { rows[j] = rows[j + 1] ? 1 : Math.min(2, rows[j] + 1); rows[j + 1] = 0; } rows[j + 2] = 0; const u = clamp((i * docH / rowsN - was) / ((o.y - was) || 1)); rows[m] = lerp(wl, o.l, u); rows[m + 1] = lerp(wr, o.r, u); }
      o.turn += (o.y - was) / (11 * o.s) * .8; }
    for (let i = 2; i < rowsN * 4; i += 4) rows[i] += dt;
    if (o.phase === 'black' && !o.cur && !o.q.length) { o.hold += dt; if (o.hold > .9) o.back = clamp((o.hold - .9) / .7); if (o.hold > 1.7) { Object.assign(ink, newInk()); rows.fill(0); ink.in = 0; } } else o.hold = 0;
    o.in = clamp((o.in ?? 1) + dt / .5);
  }

  // ---------- the sea: a row of water columns. The picture is the spring that feeds them.
  const NC = 300; function newSea() { return { f: byKind.sea, on: false, want: false, h: new Float32Array(NC + 2), u: new Float32Array(NC + 2), at: new Float32Array(NC + 2).fill(1e9), foam: new Float32Array(NC + 2), d: new Float32Array((NC) * 4), fall: 0, fv: 0, t: 0, clip: 0, sky: 0, ready: 0, churn: 0 }; }
  const lineAt = (o, side) => { const a = line[side ? 'r' : 'l'], x = o.clip * line.n, i = Math.floor(x) % line.n; return o.f.y + o.f.H * lerp(a[i], a[(i + 1) % line.n], x - Math.floor(x)); };
  const calm = (s, l) => { const a = l - s, m = 64 * k; return a > 0 ? l - m * Math.tanh(a / m) : s; }; // a swell, not a tower
  function stepSea(o, dt, vy) {
    if (o.want && !o.on) { const c = o.clip, r = o.ready; Object.assign(o, newSea(), { clip: c, ready: r, on: true, want: true }); o.floor = Math.max(vy + H, o.f.y + o.f.H) + 50; o.reach = o.f.y + o.f.H; }
    if (!o.on) return; const f = o.f, pad = o.pad = 260 * k, dx = (W + 2 * pad) / NC, a = Math.max(1, Math.round((f.x + pad) / dx)), b = Math.min(NC, Math.round((f.x + f.W + pad) / dx)), yl = lineAt(o, 0), yr = lineAt(o, 1), g = 3100 * Math.max(.7, H / 900);
    if (o.want) { if (o.fall > 0) { for (let i = 1; i <= NC; i++) { o.h[i] = Math.max(0, o.h[i] - o.fall); } o.fall = 0; o.fv = 0; } o.t += dt; o.sky = Math.min(1, o.sky + dt / .95); }
    else { o.fv += 5200 * dt; o.fall += o.fv * dt; o.sky = Math.max(0, o.sky - dt / .42); }
    const n = Math.max(2, Math.ceil(dt * Math.sqrt(g * 1000) / dx * 1.5)), h = dt / n;
    for (let s = 0; s < n; s++) {
      if (o.want) for (let i = a; i <= b; i++) o.h[i] = o.floor - lerp(yl, yr, (i - a) / Math.max(1, b - a));
      for (let i = 1; i < NC; i++) { o.u[i] = (o.u[i] - h * g * (o.h[i + 1] - o.h[i]) / dx) * (1 - 1.7 * h); } for (let i = 1; i < NC; i++) { o.u[i] += .22 * (o.u[i - 1] + o.u[i + 1] - 2 * o.u[i]); o.u[i] = clamp(o.u[i], -dx / h * .45, dx / h * .45); }
      o.u[0] = o.u[1] * .96; o.u[NC] = o.u[NC - 1] * .96; o.h[NC + 1] = o.h[NC]; o.h[0] = o.h[1]; let q0 = o.u[0] > 0 ? o.u[0] * o.h[0] : o.u[0] * o.h[1]; for (let i = 1; i <= NC; i++) { const q = o.u[i] > 0 ? o.u[i] * o.h[i] : o.u[i] * (o.h[i + 1] || 0); o.h[i] = Math.max(0, o.h[i] - h * (q - q0) / dx); q0 = q; } let hp = o.h[1]; for (let i = 2; i < NC; i++) { const c = o.h[i]; if (i < a - 1 || i > b + 1) o.h[i] += .10 * (hp + o.h[i + 1] - 2 * c); hp = c; } }
    for (let i = 1; i <= NC; i++) { if (i >= a && i <= b) { if (o.at[i] > 1e8) o.at[i] = .05 * Math.abs(Math.sin(i * 12.9)) ; } else if (o.h[i] > 30 && o.at[i] > 1e8) o.at[i] = o.t;
      const steep = Math.abs(o.h[Math.min(NC, i + 2)] - o.h[Math.max(1, i - 2)]) / (4 * dx), br = o.at[i] < 1e8 ? clamp(steep * 1.1 - .28) : 0; o.foam[i] = Math.max(o.foam[i] * Math.exp(-dt * 1.5), br * clamp(1.6 - o.t * .35)); }
    const sm = i => (o.h[Math.max(1, i - 1)] + 2 * o.h[i] + o.h[Math.min(NC, i + 1)]) / 4, d = o.d;
    for (let i = 1; i <= NC; i++) { const j = (i - 1) * 4, x = Math.max(0, o.t - o.at[i]); const low = o.at[i] > 1e8 ? -1e5 : o.reach - 30 * k + 90 * x + 2300 * x * x, top = calm(o.floor - sm(i), lerp(yl, yr, clamp((i - a) / (b - a)))), in_ = i >= a && i <= b ? 1 : ss(0, .34, x), nose = Math.max(top, lerp(Math.min(low, o.reach), top, .25)); d[j] = lerp(nose + 60 * k * (1 - in_), top, in_) + o.fall * (1 + .10 * Math.sin(i * .07 + 1)); d[j + 1] = o.t > 2.4 ? 1e5 : low; d[j + 2] = (o.foam[Math.max(1, i - 1)] + o.foam[i] + o.foam[Math.min(NC, i + 1)]) / 3; d[j + 3] = 0; }
    o.churn = clamp(1.4 - o.t * .8); if (!o.want && o.fall > H * 1.25 + Math.max(0, o.floor - vy - H)) o.on = false;
  }

  // ---------- the pencil film: sunlight, shavings, butterfly
  function newWish() { const f = byKind.wishes, s = f.W / 1920 * .86; const home = { x: f.x + f.W * .335, y: f.y + f.H * .50, z: 6, yaw: -.16 };
    return { f, s, home, pos: { ...home }, want: false, a: 0, front: 0, t: 0, flap: .2, state: 'rest', yaw: home.yaw, pitch: 0, roll: 0, path: null, ph: 0, hist: [], amp: 0,
      chips: [[1, .79, .30, .35, 0], [2, .84, .80, -.25, 0], [0, .085, .17, .2, 0], ...(W > 1100 ? [[1, 1.07, .62, 2.5, 1], [0, -.25, 1.04, -1.0, 1], [2, .30, -.30, .42, 1], [0, .96, 1.52, 1.9, 1], [1, .66, -.70, .6, 1], [0, .80, -1.04, 2.2, 1]] : [[1, .70, -.17, 1.9, 1], [2, .16, -.16, .3, 1], [0, 1.03, 1.02, .8, 1]])].map(([c, u, v, r, out]) => ({ c, x: f.x + u * f.W, y: f.y + v * f.H, r, out, vx: 0, vy: 0, vr: 0 })) }; }
  const CUT = [[0, 0, 326, 364], [338, 0, 141, 314], [491, 0, 438, 257]];
  const spline = (p, t) => { const n = p.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)); };
  function flyTo(o, pts, T, then) { o.path = { pts: [[o.pos.x, o.pos.y, o.pos.z], ...pts], T, t: 0, then }; o.state = 'fly'; }
  function stepWish(o, dt, vy) {
    const f = o.f; o.t += dt; const was = { ...o.pos };
    if (o.want) { o.a = Math.min(1, o.a + dt / 1.15); o.front = Math.min(1, o.front + dt / .85); } else { o.a = Math.max(0, o.a - dt / .5); o.front = Math.max(0, o.front - dt / .42); }
    if (o.want && o.state === 'rest' && o.a > .2) { const land = W <= 760 ? [f.x + f.W * .72, f.y + f.H * .40, 5] : [Math.min(W - 70 * k, Math.max(o.f.title.r + 120 * k, f.x + f.W - 105 * k)), Math.min((f.title.t + f.title.end) / 2 + 6, vy + H - 165 * k), 5];
      const i0 = byKind.ink, gx = (i0.x + i0.W + f.x) / 2, mid = W > 760 ? [[f.x + f.W * .55, f.y - 30 * k, 150], [f.x + f.W * .68, f.y - 130 * k, 220], [f.x + f.W * .26, f.y - 62 * k, 240], [gx - 150 * k, i0.y + i0.H * .30, 250], [i0.x + i0.W * .48, i0.y + i0.H * .62, 250], [gx - 60 * k, i0.y + i0.H * .66, 240], [f.x + f.W * .36, f.y + f.H * .46, 190], [land[0] - 110 * k, f.y + f.H * .62, 120]] : [[W * .74, f.y - 30, 110], [W * .52, f.y - 58, 150], [W * .26, f.y + f.H * .04, 160], [W * .34, f.y + f.H * .46, 130], [land[0] - 50, land[1] + 6, 80]];
      flyTo(o, [...mid, land], W > 760 ? 3.3 : 2.9, 'sit'); }
    if (!o.want && (o.state === 'sit' || (o.state === 'fly' && o.path.then !== 'rest'))) { const h = o.home; flyTo(o, [[lerp(o.pos.x, h.x, .5) + 40 * k, Math.min(o.pos.y, h.y) - 60 * k, 130], [h.x, h.y, h.z]], .95, 'rest'); }
    let tgt = 0, beat = 0;
    if (o.state === 'fly') { const p = o.path; p.t += dt / p.T; const u = p.t < 1 ? p.t : 1, e = lerp(u, u * u * (3 - 2 * u), .75), q = spline(p.pts, e); [o.pos.x, o.pos.y, o.pos.z] = q; const end = ss(.86, 1, u); o.ph += dt * lerp(6.1, 4.6, end) * 6.283 * (1 - .25 * Math.sin(o.t * 2.1)); beat = Math.min(1, u * 9) * (1 - end); o.pos.z = Math.max(4, q[2] + 16 * Math.sin(o.ph) * beat); if (u >= 1) { o.state = p.then; o.sat = 0; } }
    const near = ink.cur && o.state !== 'fly' ? Math.exp(-(((ink.y + ink.dir * 60 - o.pos.y) / (190 * k)) ** 2)) : 0; o.hop = (o.hop || 0) + (near - (o.hop || 0)) * Math.min(1, dt * (near > (o.hop || 0) ? 16 : 5)); if (o.state !== 'fly') { o.pos.z = 5 + 95 * k * o.hop; if (o.hop > .05) { o.ph += dt * 6.5 * 6.283; beat = o.hop; } }
    const vx = (o.pos.x - was.x) / Math.max(dt, .001), vyy = (o.pos.y - was.y) / Math.max(dt, .001), sp = Math.hypot(vx, vyy);
    if (o.state === 'fly') { const want = sp > 60 ? Math.atan2(vx, -vyy) : o.yaw; let d = ((want - o.yaw + 9.4248) % 6.2832) - 3.1416; const lim = ss(.8, 1, o.path.t); d = lerp(d, ((o.path.then === 'rest' ? o.home.yaw : .38) - o.yaw + 9.4248) % 6.2832 - 3.1416, lim); o.yaw += d * Math.min(1, dt * (5 + 6 * lim)); o.roll += (clamp(d * .55, -.55, .55) - o.roll) * Math.min(1, dt * 6); o.pitch += (clamp(-sp / 1600, -.45, 0) - o.pitch) * Math.min(1, dt * 5); }
    else { o.sat = (o.sat || 0) + dt; const g = o.state === 'rest' ? o.home.yaw : .38; o.yaw += (((g - o.yaw + 9.4248) % 6.2832) - 3.1416) * Math.min(1, dt * 5); o.roll *= Math.exp(-dt * 6); o.pitch *= Math.exp(-dt * 6); }
    const quiet = o.state === 'sit' ? 1.02 - .62 * ss(-.2, 1, Math.sin(o.sat * 1.5 - 1.6)) : .30 - .24 * Math.cos(o.t * 1.75) * ss(-.9, .6, Math.sin(o.t * .6));
    const b = .42 + .86 * Math.sin(o.ph); o.amp += (beat - o.amp) * Math.min(1, dt * 14); const goal = lerp(quiet, b, o.amp), prev = o.flap; o.flap += (goal - o.flap) * Math.min(1, dt * (o.state === 'fly' ? 60 : 9)); o.bend = clamp(-(o.flap - prev) / Math.max(dt, .001) * .035, -.55, .55);
    o.prev = { x: was.x, y: was.y, z: was.z, flap: prev };
    // the wind of the wings moves the shavings
    for (const c of o.chips) { const dx = c.x - o.pos.x, dy = c.y - o.pos.y, r = Math.hypot(dx, dy) + 1, w = o.amp * Math.exp(-r / (150 * k)) * 260 * k * Math.max(0, Math.cos(o.ph)) / (1 + o.pos.z / 160); c.vx += dx / r * w * dt * 9; c.vy += dy / r * w * dt * 9; c.vr += (c.c - 1.1) * w * dt * .03; const fr = Math.exp(-dt * 7); c.vx *= fr; c.vy *= fr; c.vr *= fr; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
  }


  // ---------- Twelve: the clip sets the time, the page follows it
  const curve = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return lerp(a[1], b[1], ss(a[0], b[0], x)); };
  const newDust = () => ({ f: byKind.dust, on: false, want: false, T: 0, F: 0, S: 0, front: -200, set: 0, zoom: 0, fv: 0, wait: 0, marks: [] });
  function clock(o, dt) { const v = clips[o.f.w]?.v; if (v && v.readyState > 1 && v.cued) { const c = v.currentTime; o.T = Math.max(o.T, c); if (v.paused || v.ended || c >= v.duration - .05 || Math.abs(c - o.T) > .3) o.T += dt; } else { o.wait += dt; if (o.wait > .5) o.T += dt; } } // the film keeps the time; without it the page goes on alone
  function marksFor(f, vy) { const s = 84 * k, two = W > 760, L = f.x + f.W * .5 < W / 2; return two ? [[f.x + f.W * .86, f.y - 150 * k, .0, s * .86], [L ? W - 120 * k : f.x - 190 * k, f.y - 110 * k, .06, s * .8], [f.x + f.W * .84, f.y + f.H + 168 * k, -.05, s]] : [[f.x + f.W * .78, f.y - 64, .12, s * .9], [f.x + f.W * .80, f.y + f.H + 210, -.14, s], [f.x + f.W * .16, f.y + f.H + 330, .2, s * .9]]; }
  function stepDust(o, dt, vy) {
    if (o.want && (!o.on || o.fv)) { if (!glassReady) return; Object.assign(o, newDust(), { on: true, want: true }); o.marks = marksFor(o.f, vy); }
    if (!o.on) return; const D = Math.hypot(W, H) * 1.25;
    if (o.want) { clock(o, dt); const T = o.T; o.S = curve([[.55, 0], [.85, 1.15], [1.12, .75], [1.32, .16], [1.68, .16], [1.86, 1.1], [2.12, .8], [2.6, 0]], T); o.front = T < .95 ? -200 : D * ((T - .95) / .42) ** 1.5; o.set = clamp((T - 1.9) / 1.05); o.zoom = .055 * ss(.15, .9, T) * (1 - ss(.9, 1.9, T)); }
    else { o.fv += dt; o.front = Math.min(o.front, D) - (1500 + 9000 * o.fv) * dt; o.S = -1.3 * ss(0, .12, o.fv); o.set = Math.max(0, o.set - dt / .22); o.zoom *= Math.exp(-dt * 12); if (o.front < -160) { Object.assign(o, newDust()); } }
    o.F += o.S * dt * 2.6;
  }

  // ---------- Up one dollar: bars climb, the option sinks
  const newGlass = () => ({ f: byKind.glass, on: false, want: false, T: 0, a: 0, line: 0, wall: 1, out: 0, wait: 0, red: 0, ball: [0, 0, 0, 0], from: [0, 0], blk: [] });
  function stairs(f, vy) { const w = 92 * k, two = W > 760; // on top of the next picture, then up along the free edge of the page
    if (two) { const R = Math.min(W - 58 * k, f.x + 2 * f.W + 90 * k), x0 = f.x + f.W + 54 * k, y = f.y + 26 * k; return [[x0, y + 6 * k, 1], [lerp(x0, R, .36), y - 4 * k, .95], [lerp(x0, R, .74), y - 20 * k, .92], [R, y - 128 * k, 0], [R + 2 * k, y - 296 * k, .84]].map(([x, y, s]) => ({ x, y, w: s ? w * s : -74 * k, L: 1 })); }
    return [0, 1, 2].map(i => ({ x: W - 138 + i * 50, y: f.y - 22 - i * 62, w: 58 - 3 * i, L: 1 })); }
  function stepGlass(o, dt, vy) {
    if (o.want && (!o.on || o.out)) { if (!glassReady) return; Object.assign(o, newGlass(), { on: true, want: true }); o.to = stairs(o.f, vy); o.blk = o.to.map(b => ({ ...b, L: 0 })); }
    if (!o.on) return; const f = o.f, two = W > 760;
    if (o.want) { clock(o, dt); const T = o.T; o.a = ss(.05, 1.25, T) ** 1.4; o.line = (W + H) * 1.1 * ss(.55, 2.2, T);
      o.to.forEach((b, i) => { const s = .62 + i * .30, u = ss(s, s + .46, T), p = i ? o.blk[i - 1] : { x: two ? f.x + f.W * .9 : b.x - 60, y: two ? f.y + f.H * .34 : f.y + 40 }, q = o.blk[i]; q.x = lerp(p.x, b.x, u); q.y = lerp(p.y, b.y, u) - Math.sin(Math.min(1, u) * Math.PI) * 10 * k; q.L = ss(s, s + .12, T) * (1 + .7 * Math.exp(-Math.max(0, T - s - .4) * 5) * ss(s + .3, s + .42, T)) * (.94 + .06 * Math.sin(time * 1.3 + i)); q.w = b.w; });
      // the option: up a little with the glass, then down through the line
      const a = ss(1.15, 1.9, T), c = ss(1.95, 3.7, T), e = c * c * (3 - 2 * c), px = two ? f.x + f.W + 34 * k : f.x + f.W * .86, py = two ? f.y + f.H * .30 : f.y + f.H - 20, qx = two ? f.x + f.W * .90 : f.x + f.W * .90, qy = f.y + f.H + (two ? 132 * k : 92), swing = Math.sin(Math.max(0, T - 3.7) * 2.1) * 7 * k * Math.exp(-Math.max(0, T - 3.7) * .25);
      const bx = lerp(px, qx, ss(.45, 1, e)) + swing + Math.sin(e * 3.14) * 6 * k, by = lerp(py + 26 * k * (1 - a), qy, e); o.ball = [bx, by, 15 * k, a]; o.from = [o.blk[0].x, o.blk[0].y]; o.red = ss(.55, .86, e); o.wall = 1 - .38 * o.red; }
    else { o.out += dt; const u = clamp(o.out / .42); o.a = Math.min(o.a, 1 - u * u); o.line = Math.min(o.line, (W + H) * (1 - u)); for (const b of o.blk) b.L *= Math.exp(-dt * 16); o.ball[3] *= Math.exp(-dt * 16); if (u >= 1) Object.assign(o, newGlass()); }
  }

  // ---------- five ways: strips grow out of the picture, cartons fall through them
  const newFive = () => ({ f: byKind.five, on: false, want: false, T: 0, out: 0, wait: 0, s: [], cars: [], ground: 0, drift: 0, launched: false, gone: false, t0: 0 });
  function bodies(o, dt) { // small rigid boxes: they fall, turn, hit the ground and each other
    const n = 4, h = dt / n, G = 2600 * k, cs = o.cars, corners = c => { const a = Math.cos(c.r), b = Math.sin(c.r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [c.x + i * c.w * a - j * c.h * b, c.y + i * c.w * b + j * c.h * a]); };
    const hit = (A, B, x, y, nx, ny, d) => { const ia = 1 / A.m, ja = 1 / A.i, ib = B ? 1 / B.m : 0, jb = B ? 1 / B.i : 0, ax = x - A.x, ay = y - A.y, bx = B ? x - B.x : 0, by = B ? y - B.y : 0, vx = A.vx - A.vr * ay - (B ? B.vx - B.vr * by : 0), vy = A.vy + A.vr * ax - (B ? B.vy + B.vr * bx : 0), vn = vx * nx + vy * ny; const ca = ax * ny - ay * nx, cb = bx * ny - by * nx, mn = ia + ib + ca * ca * ja + cb * cb * jb; const corr = Math.max(0, d - .4) * .22 / (ia + ib); A.x += nx * corr * ia; A.y += ny * corr * ia; if (B) { B.x -= nx * corr * ib; B.y -= ny * corr * ib; } if (vn > 0) return; const e = vn < -160 ? .22 : 0, j = -(1 + e) * vn / mn, tx = -ny, ty = nx, vt = vx * tx + vy * ty, ta = ax * ty - ay * tx, tb = bx * ty - by * tx, jt = clamp(-vt / (ia + ib + ta * ta * ja + tb * tb * jb), -.36 * j, .36 * j), X = nx * j + tx * jt, Y = ny * j + ty * jt; A.vx += X * ia; A.vy += Y * ia; A.vr += (ax * Y - ay * X) * ja; if (B) { B.vx -= X * ib; B.vy -= Y * ib; B.vr -= (bx * Y - by * X) * jb; } if (vn < -260 * k) { A.sv += Math.min(3.2, -vn / (430 * k)); } };
    for (let s = 0; s < n; s++) { for (const c of cs) { if (!c.go) continue; c.vy += G * h; c.x += c.vx * h; c.y += c.vy * h; c.r += c.vr * h; c.vr *= 1 - .25 * h; c.sq += c.sv * h; c.sv += (-420 * c.sq - 17 * c.sv) * h; if (!o.gone) for (const [x, y] of corners(c)) if (y > o.ground) hit(c, null, x, y, 0, -1, y - o.ground); }
      if (!o.gone) for (let i = 0; i < cs.length; i++) for (let j = 0; j < cs.length; j++) if (i !== j && cs[i].go && cs[j].go) { const B = cs[j], ca = Math.cos(B.r), sb = Math.sin(B.r); for (const [x, y] of corners(cs[i])) { const dx = x - B.x, dy = y - B.y, lx = dx * ca + dy * sb, ly = -dx * sb + dy * ca, px = B.w - Math.abs(lx), py = B.h - Math.abs(ly); if (px > 0 && py > 0) { const sx = px < py ? Math.sign(lx) : 0, sy = px < py ? 0 : Math.sign(ly); hit(cs[i], B, x, y, sx * ca - sy * sb, sx * sb + sy * ca, Math.min(px, py)); } } } }
  }
  function launch(o, vy) { const f = o.f, two = W > 760, dir = f.x + f.W / 2 > W / 2 ? -1 : 1, w = 47 * Math.max(k, .8); o.ground = vy + H + (two ? 40 : 46) * (two ? k : 1); const edge = dir < 0 ? f.x : f.x + f.W, y0 = Math.min(f.y + f.H * .55, o.ground - 260 * k);
    o.cars = [0, 1, 2].map(i => { const s = w * [1, .9, 1.06][i], q = s * [.84, .98, .8][i]; return { x: two ? edge - dir * (s + 20 + i * 64 * k) : f.x + f.W * [.72, .46, .2][i], y: two ? y0 - i * 46 * k : f.y + f.H - q - 8, r: dir * [.15, -.1, .3][i], vx: two ? dir * [300, 640, 1010][i] * k : [-60, 70, 150][i], vy: two ? [-120, -330, -470][i] * k : 60, vr: dir * [2.4, 3.3, 4.4][i], w: s, h: q, m: s * q / 2000, i: s * q / 2000 * (s * s + q * q) / 3, sq: 0, sv: 0, at: [.30, .12, 0][i], go: false }; }); }
  function stepFive(o, dt, vy) {
    if (o.want && (!o.on || o.out)) { Object.assign(o, newFive(), { on: true, want: true }); o.ground = vy + H + 40 * k; }
    if (!o.on) return; const f = o.f, top = Math.min(vy, f.y) - 60, bot = Math.max(vy + H, f.y + f.H) + 60;
    if (o.want) clock(o, dt); else { o.out += dt; o.gone = true; }
    const T = o.T, back = o.want ? 0 : ss(0, .42, o.out); o.drift += dt;
    o.s = [0, 1, 2, 3, 4].map(i => { const q = T - .06 - .05 * [1, 2, 0, 3, 1][i], dn = ss(0, .42, q) * (1 - back), up = ss(.10, .5, q) * (1 - back), wd = ss(.30, .86, q) * (1 - back), a = f.x + f.W * i / 5, b = f.x + f.W * (i + 1) / 5; return [lerp(a, W * i / 5, wd), lerp(b, W * (i + 1) / 5, wd), lerp(f.y + f.H * .27, docH > 0 ? Math.min(0, top) : 0, up), lerp(f.y + f.H, docH, dn)]; });
    if (!o.launched && T > .62) { o.launched = true; launch(o, vy); o.t0 = T; } for (const c of o.cars) if (T - o.t0 > c.at) c.go = true; if (o.cars.length) bodies(o, Math.min(dt, 1 / 30));
    if (!o.want && back >= 1) Object.assign(o, newFive());
  }

  // ---------- short clips of films
  const video = (src, hold) => { const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.want = !hold; fetch(src).then(r => r.blob()).then(b => { v.src = URL.createObjectURL(b); if (v.want) v.play().catch(() => { }); }); return v; };
  const newSeaVid = () => { const v = video('assets/sea.mp4'); v.loop = true; v.want = false; return v; };
  const clips = {}, LAYER = { dust: 0, glass: 1, five: 2 }; let seaVid = null;
  const clipOf = f => clips[f.w] ||= { v: video(f.clip, true), on: 0 };
  const put = (t, v) => { bind(t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); };
  const fresh = v => { if (v.readyState < 2) return false; const t = v.currentTime; if (t === v.seen) return false; v.seen = t; return true; };

  // ---------- without movement: the finished state of each world, as a still picture
  function freeze(f) {
    const old = document.createElement('canvas'); old.width = canvas.width / 2; old.height = canvas.height / 2; old.style.cssText = 'position:fixed;inset:0;width:100vw;height:' + H + 'px;z-index:2;pointer-events:none;transition:opacity .25s'; draw(); old.getContext('2d').drawImage(canvas, 0, 0, old.width, old.height); document.body.append(old);
    ink = newInk(); sea = newSea(); wish = newWish(); dust = newDust(); glass = newGlass(); five = newFive(); rows.fill(0); const vy = scrollY; time = 3; const run = { dust: [() => dust, stepDust], glass: [() => glass, stepGlass], five: [() => five, stepFive] }[f?.w];
    if (run && !glassReady) setTimeout(() => { if (active === f) freeze(f); }, 250); else if (run) { run[0]().want = true; for (let i = 0; i < 330; i++) run[1](run[0](), 1 / 60, vy); }
    if (f?.w === 'ink') { Object.assign(ink, { on: true, rest: false, y: -9999, phase: 'red', want: true }); for (let i = 0; i < rowsN; i++) { rows[i * 4] = 2; rows[i * 4 + 2] = .6; rows[(rowsN + i) * 4] = -99; rows[(rowsN + i) * 4 + 1] = W + 99; } }
    if (f?.w === 'sea') { sea.want = true; stepSea(sea, 0, vy); sea.h.fill(sea.floor - (lineAt(sea, 0) + lineAt(sea, 1)) / 2); sea.at.fill(0); sea.t = 9; sea.sky = 1.05; stepSea(sea, 0, vy); sea.sky = 1.05; sea.foam.fill(0); for (let i = 2; i < sea.d.length; i += 4) sea.d[i] = 0; sea.churn = 0; }
    if (f?.w === 'wishes') { Object.assign(wish, { a: 1, front: 1, state: 'sit', flap: .5, yaw: .3 }); wish.pos = W <= 760 ? { x: f.x + f.W * .70, y: f.y + f.H * .40, z: 5 } : { x: f.x + f.W * .80, y: f.y + f.H * .52, z: 5 }; }
    draw(); requestAnimationFrame(() => requestAnimationFrame(() => { old.style.opacity = 0; setTimeout(() => old.remove(), 300); }));
  }
  // ---------- what the reader points at
  let active = null, dwell = 0, pace = 0, px = 0, py = 0, pt = 0;
  // px per ms; a pointer on its way to another film must not start the ones it only crosses
  addEventListener('pointermove', e => { const n = performance.now(), d = Math.max(n - pt, 4), v = Math.hypot(e.clientX - px, e.clientY - py) / d; pace = d > 80 ? 0 : pace * .5 + v * .5; px = e.clientX; py = e.clientY; pt = n; }, { passive: true });
  const crossing = () => pace > .55 && performance.now() - pt < 50;
  const set = f => { if (f === active) return; active = f; lightGo(f?.a); clearTimeout(dwell); const go = () => { if (still.matches) return freeze(f); ink.want = f?.w === 'ink'; sea.want = f?.w === 'sea'; wish.want = f?.w === 'wishes'; dust.want = f?.w === 'dust'; glass.want = f?.w === 'glass'; five.want = f?.w === 'five'; if (sea.want && !still.matches) { seaVid ||= newSeaVid(); seaVid.want = true; seaVid.play().catch(() => { }); }
      if (f?.clip) { const c = clipOf(f); c.v.cued = false; c.v.want = true; c.v.currentTime = 0; c.v.__t = 0; c.v.cued = true; c.v.play().catch(() => { }); } wake(); };
    let tries = 0; const ask = () => { if (crossing() && tries++ < 8) dwell = setTimeout(ask, 40); else go(); };
    if (f) dwell = setTimeout(ask, still.matches ? 0 : 95); else go(); };
  const filmOf = e => films.find(f => f.a === e);
  $$('.bar a, footer a').forEach(a => { a.addEventListener('focus', () => { if (a.matches(':focus-visible')) showRing(a, 4); }); a.addEventListener('blur', () => { ring.className = ''; }); });
  links.forEach(a => { a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') set(filmOf(a)); }); a.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') set(filmOf(document.activeElement?.closest?.('.all a')) && document.activeElement.matches(':focus-visible') ? filmOf(document.activeElement) : null); });
    a.addEventListener('focus', () => { if (!a.matches(':focus-visible')) return; showRing(a); set(filmOf(a)); }); a.addEventListener('blur', () => { ring.className = ''; if (!a.matches(':hover')) set(null); }); });
  const showRing = (a, o = 8) => { const b = a.getBoundingClientRect(); ring.style.cssText = `left:${b.left + scrollX}px;top:${b.top + scrollY}px;width:${b.width}px;height:${b.height}px;--o:${o}px`; ring.className = 'on'; };
  let sTimer = 0, moved = false, intro = 0; const byScroll = () => { if (!touch.matches) return; const y = scrollY + innerHeight * .44; let best = null, d = 1e9; for (const f of films) { const q = Math.abs(f.y + f.H * .5 - y); if (q < d) { d = q; best = f; } } set(scrollY > 20 || moved ? (d < innerHeight * .36 ? best : null) : null); };
  addEventListener('scroll', () => { moved = true; wake(); clearTimeout(sTimer); sTimer = setTimeout(byScroll, 60); }, { passive: true });
  addEventListener('touchstart', () => { moved = true; }, { passive: true });
  let rz = 0, lastW = innerWidth; addEventListener('resize', () => { if (touch.matches && innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(again, 120); });
  // a new size ends every world and starts the one under the pointer once more
  const again = () => { const was = active; layout(); active = null; clearTimeout(dwell); if (touch.matches) byScroll(); else { const f = films.find(f => f.a.matches(':hover')) || films.find(f => f.a === document.activeElement && f.a.matches(':focus-visible')); if (f) set(f); else if (was) set(null); } if (still.matches) freeze(active); wake(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { seaVid?.pause(); for (const c of Object.values(clips)) c.v.pause(); } else { last = 0; if (sea.want) seaVid?.play(); const v = active && clips[active.w]?.v; if (v && !v.ended) v.play().catch(() => { }); wake(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.remove('gl'); dead = true; });

  // ---------- drawing
  const inView = (f, m = 0) => f.y + f.H + m > scrollY && f.y - m < scrollY + H;
  const u1 = (p, n, v) => gl.uniform1f(p.u[n], v), u2 = (p, n, a, b) => gl.uniform2f(p.u[n], a, b), u4 = (p, n, a, b, c, d) => gl.uniform4f(p.u[n], a, b, c, d);
  const SUN = [.80, .42];
  const common = p => { gl.useProgram(p); u2(p, 'uView', W, H); u2(p, 'uScroll', scrollX, scrollY); u2(p, 'uDoc', W, docH); u1(p, 'uDpr', dpr); u1(p, 'uTime', time); u1(p, 'uK', k); const f = wish.f, e = ss(0, 1, wish.a), s = f.W / 1920, far = Math.hypot(W, H) * 1.5; u4(p, 'uWish', f.x, f.y, f.W, f.H); u4(p, 'uBeam', -681 * s - e * e * far, 766 * s + e * e * far, Math.pow(wish.front, 1.7) * far * 1.1, e); gl.uniform1i(p.u.uNoise, U.uNoise); };
  const into = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
  function drawWish() {
    const o = wish, mx = scrollX + W / 2, my = scrollY + H / 2, box = [mx, my, W / 2, H / 2], p = P.chip;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(card);
    for (const shadow of [1, 0]) { shadow ? into(fShade.b, fShade.w, fShade.h) : into(fThings.b, fThings.w, fThings.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); common(p); gl.uniform1i(p.u.uTex, U.chip); u4(p, 'uBox', ...box); u1(p, 'uShadow', shadow);
      for (const c of o.chips) { if (c.out && !o.front) continue; const t = CUT[c.c]; u4(p, 'uPose', c.x, c.y, c.r, o.f.W / 1920 * .95); u4(p, 'uCut', ...t); gl.uniform3f(p.u.uLift, SUN[0], SUN[1], shadow ? 30 * k : 0); gl.drawArrays(gl.TRIANGLES, 0, 6); } }
    const w = P.wing, pose = (q, fl, sh) => { gl.uniform3f(w.u.uPos, q.x, q.y, q.z); u4(w, 'uRot', o.yaw, o.pitch, o.roll, o.s); u4(w, 'uFlap', fl, o.bend || 0, .10 + .12 * o.amp, sh); };
    gl.useProgram(w); gl.uniform1i(w.u.uTex, U.uTex); gl.bindVertexArray(wing); u2(w, 'uSunDir', ...SUN);
    into(fShade.b, fShade.w, fShade.h); u4(w, 'uBox', ...box); pose(o.pos, o.flap, 1); u4(w, 'uTint', 0, 0, 0, -1); gl.drawArrays(gl.TRIANGLES, 0, wing.count); bind(fShade.t); gl.generateMipmap(gl.TEXTURE_2D);
    const R = 330 * Math.max(k, .7); o.box = [o.pos.x, o.pos.y, R]; into(fFly.b, fFly.w, fFly.h); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE); u4(w, 'uBox', o.pos.x, o.pos.y, R, R);
    const r = o.prev || { ...o.pos, flap: o.flap }, n = Math.round(clamp((Math.hypot(r.x - o.pos.x, r.y - o.pos.y) * .6 + Math.abs(r.flap - o.flap) * 190 * k) / 3.2, 1, half ? 16 : 6)), lit = lerp(.93, 1, o.a); for (let i = 0; i < n; i++) { const t = n > 1 ? 1 - .60 * i / n : 1; pose({ x: lerp(r.x, o.pos.x, t), y: lerp(r.y, o.pos.y, t), z: lerp(r.z, o.pos.z, t) }, lerp(r.flap, o.flap, t), 0); u4(w, 'uTint', lit, lit, lit, 1 / n);
      // two wings may lie over each other, so each picture is drawn once with normal blending when the butterfly is still
      if (n === 1) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, wing.count); }
    gl.disable(gl.BLEND);
  }
  let leakT = 1, time = 0, last = 0, raf = 0, dead = false, slow = 0;
  function draw() {
    const wv = wish.a > 0 || wish.front > 0 || wish.state !== 'rest' || inView(wish.f, 160); if (wv) drawWish();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); const p = P.main; common(p); for (const n of ['uText', 'uRows', 'uWater', 'uSky', 'uCaus', 'uLight', 'uClips', 'uSeaVid', 'uThings', 'uFly', 'uShade', 'uPics', 'uRock', 'uGlass', 'uFloor']) gl.uniform1i(p.u[n], U[n]);
    const layer = { ink: 0, wishes: 0, sea: 4, dust: 5, five: 6, glass: 7 }, kind = { ink: 1, wishes: 2, sea: 3, dust: 4, glass: 5, five: 6 }, a = [], b = []; for (const f of films) { a.push(f.x, f.y, f.W, f.H); b.push(kind[f.w], layer[f.w], clips[f.w]?.on || 0, 0); }
    gl.uniform4fv(p.u.uPic, a); gl.uniform4fv(p.u.uInfo, b); gl.uniform1i(p.u.uN, films.length);
    const o = ink, f = o.f, g = o.in ?? 1; if (o.on) { bind(tRows); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, rowsN, 2, 0, gl.RGBA, gl.FLOAT, rows); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    u4(p, 'uInk', o.on ? 1 : 0, o.back, 0, ss(0, .5, wish.a)); const drop = o.rest ? (1 - ss(0, 1, g)) * 60 : 0; u4(p, 'uBar', o.y - drop, o.l, o.r, o.dir); u4(p, 'uBar2', o.turn, o.black, o.v, (o.rest ? inView(f, 90) : 1) ? 1 : 0); u4(p, 'uBarS', o.grown || o.cur ? .008 : 0.0, o.s, 1 - .12 * Math.min(1, o.v / 2000), drop / 40);
    const s = sea, q = s.f; u4(p, 'uSeaF', q.x, q.y, q.W, q.H); u4(p, 'uSea', s.on ? 1 : 0, s.clip, s.ready, s.sky); u4(p, 'uSea2', lineAt(s, 0), lineAt(s, 1), s.pad || 1, s.churn); if (s.on) { bind(tWater); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NC, 1, 0, gl.RGBA, gl.FLOAT, s.d); }
    leakT = clamp(leakT + (s.on ? -1 : .016)); u1(p, 'uLeak', still.matches ? 1 : ss(0, 1, leakT)); u1(p, 'uWishOn', wv ? 1 : 0); if (wish.box) u4(p, 'uFlyBox', ...wish.box, clamp(wish.pos.z / 90, 0, 2.6)); u2(p, 'uEye', scrollX + W * .5, scrollY + H * .42); u1(p, 'uFade', 1);
    { const o = dust, f = o.f; u4(p, 'uDuF', f.x, f.y, f.W, f.H); u4(p, 'uDu', o.on ? 1 : 0, o.F, o.S, o.T); u4(p, 'uDu2', o.front, o.set, 0, o.zoom); if (o.on) gl.uniform4fv(p.u.uDuM, o.marks.flat()); }
    { const o = glass, f = o.f; u4(p, 'uGlF', f.x, f.y, f.W, f.H); u4(p, 'uGl', o.on ? o.a : 0, o.line, o.wall, 0); u4(p, 'uGl2', o.red, o.from[0], o.from[1], ss(.2, .9, o.red)); u4(p, 'uBall', ...o.ball); if (o.on) gl.uniform4fv(p.u.uBlk, Array.from({ length: 6 }, (_, i) => o.blk[i] ? [o.blk[i].x, o.blk[i].y, o.blk[i].w, o.blk[i].L] : [0, 0, 1, 0]).flat()); }
    { const o = five, f = o.f, c = o.cars; u4(p, 'uFvF', f.x, f.y, f.W, f.H); u4(p, 'uFv', o.on && o.s.length ? 1 : 0, Math.sin(o.drift * .35), o.ground, c.length ? 1 : 0); if (o.on && o.s.length) { gl.uniform4fv(p.u.uFs, o.s.flat()); if (c.length) { gl.uniform4fv(p.u.uCar, c.flatMap(b => [b.x, b.y, b.r, b.go ? b.w : 0])); gl.uniform4fv(p.u.uCar2, c.flatMap(b => [b.h, clamp(b.sq * 3, -.4, 1), clamp((o.ground - b.y - b.h) / (260 * k)), 0])); } } }
    gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const busy = () => active || ink.on || sea.on || dust.on || glass.on || five.on || wish.a > 0 || wish.state !== 'rest' || (ink.in ?? 1) < 1;
  function tick(now) {
    raf = 0; if (dead || document.hidden) return; if (still.matches) return draw(); const ms = last ? now - last : 16.7; last = now; const dt = Math.min(ms / 1000, 1 / 24); if (stats.on) stats.frames.push(ms); time += dt; const vy = scrollY, t0 = performance.now();
    stepInk(ink, dt, vy); if (seaVid && fresh(seaVid)) { put(tSea, seaVid); sea.ready = Math.min(1, sea.ready + .12); } if (seaVid && seaVid.readyState > 1) sea.clip = (seaVid.currentTime * line.fps + .5) / line.n % 1; if (!sea.on && !sea.want && seaVid && !seaVid.paused) { seaVid.want = false; seaVid.pause(); }
    stepSea(sea, dt, vy); stepWish(wish, dt, vy);
    for (const f of films) { const c = clips[f.w]; if (!c) continue; const v = c.v, live = active === f && v.cued && v.readyState > 1; if ((live || c.on > 0) && fresh(v)) { bind(tClip); gl.texSubImage3D(tClip.T, 0, 0, 0, LAYER[f.w], 1280, 720, 1, gl.RGBA, gl.UNSIGNED_BYTE, v); c.has = true; } c.on = clamp(c.on + (live && c.has ? dt / .1 : active === f ? 0 : -dt / .32)); if (active !== f && !c.on && !v.paused) v.pause(); }
    stepDust(dust, dt, vy); stepGlass(glass, dt, vy); stepFive(five, dt, vy);
    draw(); if (stats.on) (stats.cpu ||= []).push(performance.now() - t0);
    // a slower graphics chip gets fewer points, never fewer pictures
    if (ms > 21 && ms < 200) slow++; else slow = Math.max(0, slow - .34); if (slow > 24 && quality > .5 && !Q.has('fix')) { quality = Math.max(.5, quality - .25); slow = -60; rescale(); }
    if (busy() || inView(wish.f, 200) || inView(sea.f, 60) || Object.values(clips).some(c => c.on > 0)) raf = requestAnimationFrame(tick); else last = 0;
  }
  function rescale() { dpr = Math.min(devicePixelRatio || 1, 2) * quality; stats.dpr = dpr; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.deleteFramebuffer(fThings.b); gl.deleteTexture(fThings.t); fThings = target(U.uThings, canvas.width, canvas.height); }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(tick); }
  await document.fonts.ready; layout(); draw(); root.classList.add('gl'); stats.ready = performance.now(); { const e = gl.getError(); if (e) console.log('gl error', e); } window.stage = { get ink() { return ink; }, get sea() { return sea; }, get wish() { return wish; }, get dust() { return dust; }, get glass() { return glass; }, get five() { return five; } };
  // rock and glass are not needed for the first view
  Promise.all([load('assets/rock.webp'), load('assets/glass.webp'), load('assets/floor.webp')]).then(([r, g, fl]) => { img(tFloor, fl, 1); img(tRock, r, 1); img(tGlass, g, 1); glassReady = true; }).catch(() => { });
  wake(); byScroll();
  { const a = document.activeElement; if (a?.matches?.('a:focus-visible')) { showRing(a, a.closest('.all') ? 8 : 4); if (a.closest('.all')) set(filmOf(a)); } } // someone pressed Tab before this was ready
  // once, before anyone has touched anything, the first film shows what this page does
  if (!still.matches && !Q.has('calm') && scrollY < 20) { const stop = () => { clearTimeout(intro); for (const e of EV) removeEventListener(e, stop); }, EV = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll']; for (const e of EV) addEventListener(e, stop, { passive: true }); intro = setTimeout(() => { if (active || !inView(ink.f, -60)) return; stop(); ink.want = true; wake(); setTimeout(() => { if (active?.w !== 'ink') ink.want = false; wake(); }, 1750); }, 1300); }
  still.addEventListener('change', () => { active = null; layout(); wake(); });
  // a clip is fetched when its film comes near, so its first picture is ready when it is needed
  let nT = 0; const near = () => { clearTimeout(nT); if (busy()) { nT = setTimeout(near, 300); return; } // one at a time, and only while nothing moves
    const f = films.find(f => inView(f, H * .8) && (f.w === 'sea' ? !seaVid : f.clip && !clips[f.w])); if (!f) return; if (f.w === 'sea') { seaVid = newSeaVid(); seaVid.onloadeddata = () => wake(); } else clipOf(f); nT = setTimeout(near, 250); };
  if (!still.matches && !navigator.connection?.saveData) setTimeout(() => { let t = 0; near(); addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(near, 90); }, { passive: true }); }, 1500);
  new ResizeObserver(() => { if (Math.abs(root.scrollHeight - docH) > 2 && root.scrollHeight > H) again(); }).observe($('main'));
}
