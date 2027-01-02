// Three live parts of the page: the land built from amounts, two string tests, one glass candle. Each starts when it comes near and stops off screen.
import { World } from './world.js';
import * as M from './model.js';
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, near = (a, b, r, dt) => Math.abs(b - a) < 3e-4 ? b : a + (b - a) * (1 - Math.exp(-r * dt));
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, small = Math.min(screen.width, screen.height) < 700, FILM = { eye: [-17.8, 2.35, 8.4], aim: [-.6, 3.08, 2.38], k: 43 / 36 };
function live(box, rock, make) {
  const canvas = box.querySelector('canvas'), P = { box, canvas, W: 0, H: 0, D: 1, q: 1, t: 0, busy: true }; let world = null, started = false, seen = false, raf = 0, last = 0, slow = 0, rest = 0;
  const size = () => { const r = canvas.getBoundingClientRect(); P.W = r.width; P.H = r.height; P.D = Math.min(devicePixelRatio || 1, 2) * P.q; P.tall = P.W / P.H < 1.1; if (world) { world.size(P.W * P.D, P.H * P.D); P.busy = true; } };
  const frame = t => { raf = 0; if (!seen || !world) return; const now = t / 1000, gap = last ? now - last : .016, dt = Math.min(gap, .05); last = now; P.t += still ? 0 : dt; P.busy = false; const go = part.step(dt); rest = go ? 0 : rest + gap; if (go || rest < .6 || (part.idle && !still && (raf & 1))) part.draw(world, P.t); if (gap < .2 && gap > .0235) slow++; else slow = Math.max(0, slow - .25); if (slow > 14 && P.q > .55) { P.q = Math.max(.55, P.q * .8); slow = 0; size(); } if (!still || go || rest < .6) raf = requestAnimationFrame(frame); else last = 0; };
  P.wake = () => { rest = 0; if (seen && world && !raf) raf = requestAnimationFrame(frame); };
  const part = make(P); part.prep = (async () => new World(canvas, { small }).ready())().catch(e => { console.warn(String(e.message || e)); return null; });
  new IntersectionObserver(async a => { if (!a.at(-1).isIntersecting || started) return; started = true; try { const w = await part.prep; if (!w) throw Error('no webgl'); await w.skin(rock); const next = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); }); world = w; await next(); size(); await next(); if (!seen) part.draw(world, 0); await next(); // the first large picture is drawn before it can be seen
     new ResizeObserver(() => { size(); P.wake(); }).observe(canvas); part.start && part.start(w); P.wake(); requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('lit'))); } catch (e) { console.warn(String(e.message || e)); box.classList.add('no-gl'); } }, { rootMargin: '160% 0px' }).observe(box);
  new IntersectionObserver(a => { const s = a.at(-1).isIntersecting; if (s && !seen) { last = 0; seen = true; part.seen && part.seen(); P.wake(); } seen = s; }, { threshold: .25 }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) P.wake(); });
  return part;
}
/** sideways drag on a picture, the page still scrolls */
function turn(canvas, fn, end) { let g = null; canvas.addEventListener('pointerdown', e => { if (e.button > 0) return; g = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); }); canvas.addEventListener('pointermove', e => { if (!g) return; fn(e.clientX - g[0], e.clientY - g[1]); g = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { if (g) end && end(); g = null; canvas.classList.remove('held'); }); }
const press = (B, k) => B.forEach(b => b.setAttribute('aria-pressed', +b.dataset.k === k));

/* ------------------------------------------------------------ the land, from amounts to light */
export const land = (box, rock) => live(box, rock, P => {
  const I = box.querySelector('input'), B = [...box.querySelectorAll('[data-k]')], top = box.querySelector('canvas.nums'), c2 = top.getContext('2d'), S = { x: still ? 3 : 0, X: still ? 3 : 0, auto: still ? 0 : -1, yaw: 0, Y: 0 };
  P.canvas = box.querySelector('canvas'); const set = (x, byHand) => { S.x = clamp(x, 0, 3); if (byHand) S.auto = 0; I.value = S.x; press(B, Math.round(S.x)); P.wake(); };
  I.addEventListener('input', () => set(+I.value, 1)); B.forEach(b => b.addEventListener('click', () => set(+b.dataset.k, 1))); turn(P.canvas, dx => set(S.x + dx / P.W * 4, 1)); set(S.x);
  const PTS = []; for (let s = 96; s <= 102; s += .5) for (let v = 4; v <= 17; v += 1) PTS.push([s, v, M.gain(s, v, 4)]);
  let cw = 0, ch = 0;
  return { idle: false, seen() { if (S.auto < 0) S.auto = .01; },
    step(dt) { if (S.auto > 0) { S.auto += dt; const a = S.auto - 1.4; S.x = clamp(a < 0 ? 0 : a * .62, 0, 3); I.value = S.x; press(B, Math.round(S.x)); if (S.x >= 3) S.auto = 0; } const o = S.X; S.X = still ? S.x : near(S.X, S.x, 7, dt); return o !== S.X || S.auto !== 0; },
    draw(w, t) { const x = S.X, rise = sm(x), mat = sm((x - .45) / 1.45), lit = sm(x - 2), u = sm(x / 1.9), T = P.tall; // the lens goes from far above to the place it has in the film
      const e0 = T ? [-21, 2.5, 21] : [-14.5, 1.5, 15], a0 = T ? [-3.6, 5.2, -1] : [-3.3, 5.0, -1.2], eye = e0.map((q, i) => mix(q, FILM.eye[i] + (T && i === 2 ? 1 : 0), u)), aim = a0.map((q, i) => mix(q, [-.6, T ? 2.9 : 3.3, T ? 2.0 : 2.1][i], u)); w.look({ eye, aim, k: mix(T ? 1.9 : 1.12, T ? 1.9 : 1.16, u), x: 0, y: 0 });
      const pos = M.rest(101, 8.4, 4), g = M.gain(101, 8.4, 4); w.begin({ day: 4, rise: Math.max(rise, .004), top: T ? 103.6 : 102.3, rock: mat, make: [1, .0 + sm(x * 1.6 - 1), mat, lit], wire: 1 - sm((x - .7) / 1.1), open: rise < .9, ball: lit > .01 ? pos : [0, 0, -99], ballC: [.06, 1, .36], ballK: [lit, lit], time: still ? 0 : t, shore: 1.1 });
      if (lit > .02) { const p = w.see(pos); w.ball(p[0], p[1], p[2] * M.RB * sm(lit * 1.4), [.06, 1, .36], lit, 0); } w.end({ light: 1 });
      const op = (1 - sm((x - .75) / .7)) * 1, W = Math.round(P.W * P.D), H = Math.round(P.H * P.D); top.style.opacity = op > .01 ? 1 : 0; if (op <= .01) return; if (cw !== W || ch !== H) { cw = top.width = W; ch = top.height = H; } c2.clearRect(0, 0, W, H); c2.textAlign = 'center'; c2.textBaseline = 'alphabetic';
      for (const [s, v, q] of PTS) { if (s % 1 || (v - 4) % (T ? 3 : 2)) continue; const p = w.see([M.px(s), M.py(v), q * M.K * rise]), z0 = 44 * P.D; if (p[0] < z0 || p[0] > W - z0 || p[1] < z0 * .7 || p[1] > H || p[0] < 270 * P.D && p[1] > H - 84 * P.D) continue; const z = clamp(p[2] * (T ? .62 : .40), 22 * P.D, 64 * P.D), n = (q < 0 ? '\u2212$' : '+$') + Math.abs(q).toFixed(0), pop = sm(S.auto > 0 ? (S.auto - .1 - (v - 4) * .05 - (102 - s) * .03) / .4 : 1); c2.globalAlpha = op * pop; c2.font = `700 ${z.toFixed(1)}px "Avenir Next","Segoe UI","Helvetica Neue",Arial,sans-serif`; c2.lineWidth = z * .28; c2.strokeStyle = 'rgba(3,8,9,.85)'; c2.strokeText(n, p[0], p[1] - z * .2); c2.fillStyle = q < 0 ? '#ff9b80' : '#86f5b6'; c2.fillText(n, p[0], p[1] - z * .2); }
      c2.globalAlpha = op; c2.textAlign = 'left'; c2.font = `600 ${18 * P.D}px "Avenir Next","Segoe UI",Arial,sans-serif`; c2.lineWidth = 7 * P.D; c2.strokeStyle = 'rgba(3,8,9,.9)'; c2.fillStyle = '#f0e9da'; ['\u2191 Higher stock price', '\u2190 Bigger expected moves'].forEach((q, i) => { const y = H - (50 - i * 27) * P.D; c2.strokeText(q, 20 * P.D, y); c2.fillText(q, 20 * P.D, y); }); c2.globalAlpha = 1; } };
});

/* ------------------------------------------------------------ strings that were tried, and the one in the film */
export const strings = (box, rock) => live(box, rock, P => {
  const I = box.querySelector('input'), B = [...box.querySelectorAll('[data-k]')], lab = box.querySelector('.amount'), num = lab.querySelector('b'), S = { kind: 0, k: 0, x: 0, X: 0, dir: still ? 0 : 1, wait: .8, fade: 1 };
  P.canvas = box.querySelector('canvas'); const hand = x => { S.x = clamp(x); S.dir = 0; I.value = S.x; P.wake(); };
  I.addEventListener('input', () => hand(+I.value)); turn(P.canvas, dx => hand(S.x + dx / P.W * 1.5)); B.forEach(b => b.addEventListener('click', () => { S.kind = +b.dataset.k; press(B, S.kind); S.x = S.X = 0; I.value = 0; S.fade = 0; if (!still) { S.dir = 1; S.wait = .9; } P.wake(); })); press(B, 0);
  const rnd = (s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), (s ^ s >>> 14) >>> 0) / 4294967296))(614), N = 24, STR = Array.from({ length: N }, (_, i) => { const q = -1 + 2 * i / (N - 1); return { q: q + (rnd() - .5) * .14, end: .82 + .18 * rnd(), w: [1.3, 2.3, 3.6, 5.1].map(k => ({ k, a: (.5 + rnd()) * (rnd() < .5 ? -1 : 1) / k * .55, p: rnd() - .5 })), l: .45 + .7 * Math.exp(-q * q * 2) }; });
  const C = [-5, 6.3, 4.4], root = [-5, 6.1, 4.5];
  return { idle: true, step(dt) { if (S.dir) { if (S.wait > 0) S.wait -= dt; else { S.x = clamp(S.x + S.dir * dt / 3.2); if (S.x >= 1 || S.x <= 0) { S.dir = -S.dir; S.wait = 1.6; } I.value = S.x; } } S.X = still ? S.x : near(S.X, S.x, 9, dt); S.fade = near(S.fade, 1, 7, dt); return true; },
    draw(w, t) { const c = S.X, old = S.kind < 2, iv = mix(M.IV0, M.IV1, c), v = M.call(101, iv, 4), pos = M.rest(101, iv, 4), T = P.tall; w.look({ ...FILM, k: FILM.k * (T ? 1.42 : 1), x: T ? .10 : 0, y: T ? .06 : 0 });
      const e = sm((v - 205) / 12 + .5), col = [mix(1, .06, e), mix(.085, 1, e), mix(.035, .36, e)]; w.begin({ day: 4, ball: pos, ballC: col, ballK: [1, 1], time: still ? 0 : t, steps: old ? 1 : 0, top: T ? 103.4 : 102.3, shore: 1.1 });
      const s = w.see(C), b = w.see(pos), W = w.w, hw = s[2] * .185 * (T ? 1.2 : 1), th = (T ? .0017 : .0010) * W, R0 = w.see(root), on = (u, way) => { const a = way[0], d = way[1]; return [mix(a[0], d[0], u), mix(a[1], d[1], u)]; };
      const wave = (q, u, k = 1) => { let y = q.q * Math.sqrt(u) * 1.02; for (const a of q.w) y += a.a * k * (Math.sin(Math.PI * (a.k * u + a.p) + (still ? 0 : Math.sin(t * .4 + a.p * 9) * .2 * u)) - Math.sin(Math.PI * a.p)) * Math.sqrt(u); return y; };
      const line = (A, l, r, red = 0) => w.ribbon(A.map((p, i) => [p[0], p[1], r, l * S.fade, red]));
      const top_ = w.see(M.rest(101, M.IV0, 4)), end_ = w.see(M.rest(101, M.IV1, 4));
      if (S.kind === 0) { // first film: the strings stay with the candle, the ball falls somewhere else
        for (const q of STR) { const A = []; for (let i = 0; i < 90; i++) { const u = i / 89; A.push([R0[0] + u * W * (T ? .62 : .68), R0[1] - wave(q, u, 1.25) * W * .155 * mix(1, .50, c) + u * W * .012, Math.max(th * 1.05 * (1.2 - .6 * u), .6), 1.9 * q.l * S.fade * (1 - sm((u / q.end - .7) / .3)), 0]); } w.ribbon(A); }
        const A = []; for (let i = 0; i <= 30; i++) { const q = w.see(M.rest(101, mix(M.IV0, iv, i / 30), 4)); A.push([q[0], q[1], th * 2, 1.5 * S.fade, .92]); } if (c > .01) w.ribbon(A);
      } else if (S.kind === 1) { // tied to the ball
        for (const q of STR) { const A = []; for (let i = 0; i < 90; i++) { const u = i / 89; A.push([b[0] + u * W * (T ? .42 : .34), b[1] - wave(q, u, 1.1) * W * .105 * mix(1, .56, c), Math.max(th * (1.2 - .6 * u), .6), 1.9 * q.l * S.fade * (1 - sm((u / q.end - .7) / .3)), 0]); } w.ribbon(A); }
        if (c > .01) line([[top_[0], top_[1]], [b[0], b[1]]], 1.3, th * 2, .92);
      } else { // the film: they become the path
        const way = [], D = [0]; for (let i = 0; i <= 30; i++) { const u = i / 30; if (u < .3) way.push([mix(R0[0], top_[0], u / .3), mix(R0[1], top_[1], u / .3)]); else { const p = w.see(M.rest(101, mix(M.IV0, M.IV1, (u - .3) / .7), 4)); way.push([p[0], p[1]]); } } for (let i = 1; i < way.length; i++) D.push(D[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
        const at = u => { const a = u * D[30]; let i = 1; while (i < 30 && D[i] < a) i++; const k = clamp((a - D[i - 1]) / (D[i] - D[i - 1])); return [mix(way[i - 1][0], way[i][0], k), mix(way[i - 1][1], way[i][1], k)]; }, z = clamp(c * 1.12), G = sm(z / .15), E = 1 - sm((z - .4) / .5);
        for (const q of STR) { if (z >= 1) break; const A = []; for (let i = 0; i < 90; i++) { const u = i / 89, p = at(u), x = Math.pow(clamp((u - z) / Math.max(1 - z, 1e-4)), 1.3), sw = sm((c * 2.3 - .2 * (1 - Math.abs(q.q)))), h = (1 - G * (1 - x)) * (1 - .78 * sw) * E; A.push([mix(p[0], R0[0] + u * W * .42, h), mix(p[1], R0[1] - wave(q, u) * W * .10, h), Math.max(th * (1.2 - .6 * u), .6), 1.9 * q.l * S.fade * (1 - sm((u / q.end - .66) / .34)), 0]); } w.ribbon(A); }
        const A = []; for (let i = 0; i < 60; i++) { const u = i / 59, p = at(u), h = sm((z * 1.02 - u) / .03); A.push([p[0], p[1], th * 2.6 * Math.max(h, .2), 1.7 * h * S.fade, sm((u - .80) / .1) * .9]); } w.ribbon(A); }
      w.ribbons(); w.ball(b[0], b[1], b[2] * M.RB, col, 1, 0); w.behind(); w.candle(s[0], s[1] + hw * .2, hw, .82, { yaw: .95, pitch: .35, pin: .5, pinLow: .5, k: 3.2 }); w.end();
      const n = M.money(v); if (num._s !== n) { num.textContent = n; num._s = n; } const lw = lab.offsetWidth, r = b[2] * M.RB / P.D; const lh = lab.offsetHeight, bx = b[0] / P.D, by = b[1] / P.D, at = S.kind === 1 ? [bx - r - lw - 14, by - lh * .5] : S.kind === 0 ? T ? [bx - lw * .5, by + r + 10] : [bx + r + 16, by - lh * .5] : [bx - lw * .5, by - r - lh - 12]; lab.style.transform = `translate3d(${clamp(at[0], 12, P.W - lw - 12).toFixed(1)}px,${clamp(at[1], 8, P.H - lh - 8).toFixed(1)}px,0)`; } };
});

/* ------------------------------------------------------------ one glass candle, close */
export const candle = (box, rock) => live(box, rock, P => {
  const B = [...box.querySelectorAll('[data-k]')], S = { yaw: -.9, pitch: .34, vy: 0, vp: 0, held: 0, k: 2, d: 1, l: 1 }; P.canvas = box.querySelector('canvas');
  const go = k => { S.k = k; press(B, k); P.wake(); }; B.forEach(b => b.addEventListener('click', () => go(+b.dataset.k))); go(2);
  turn(P.canvas, (dx, dy) => { S.held = 1; S.vy = -dx * .0062; S.vp = dy * .004; S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -.2, .85); P.wake(); }, () => { S.held = 0; });
  P.canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (!k) return; e.preventDefault(); S.yaw += k[0]; S.pitch = clamp(S.pitch + k[1], -.2, .85); P.wake(); });
  return { idle: true, step(dt) { if (!S.held) { S.yaw += S.vy + (still ? 0 : dt * .16); S.vy *= Math.exp(-3.2 * dt); if (!still) S.pitch = near(S.pitch, .30 + Math.sin(P.t * .31) * .10, .25, dt); } S.d = still ? +(S.k > 0) : near(S.d, S.k > 0 ? 1 : 0, 5, dt); S.l = still ? +(S.k > 1) : near(S.l, S.k > 1 ? 1 : 0, 5, dt); return true; },
    draw(w, t) { const T = P.tall; w.look({ eye: [-12.5, 3.2, 6.4], aim: [-.6, 5.6, 2.9], k: T ? 1.9 : 1.2, x: 0, y: 0 }); const at = M.rest(101, 7.6, 4); w.begin({ day: 4, ball: at, ballC: [.06, 1, .36], ballK: [.5 * S.l + .1, 1], time: still ? 0 : t, top: 103.4, shore: 1.2 }); w.behind(); w.soft(4);
      const hw = T ? w.w * .225 : w.h * .24, hh = 1.72; w.candle(w.w * .5, w.h * .5, hw, hh, { yaw: S.yaw, pitch: S.pitch, pin: 3, pinLow: 3, k: mix(.0, 1.55, S.l), dens: mix(.12, 2.7, S.d), air: 1.2 * S.l }); w.end({ light: 1.08 }); } };
});
