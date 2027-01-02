// Pull the stock up one dollar: one pull, one surprise, one second try.
import { World } from './world.js';
import * as M from './model.js';
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, near = (a, b, rate, dt) => Math.abs(b - a) < 2e-4 ? b : a + (b - a) * (1 - Math.exp(-rate * dt));
const CLOSE = [100, 100.25, 100.45, 100.65, 101];                   // the four made-up days of the film
const HIST = [99.06, 99.3, 99.48, 99.7, 100];                          // made-up days before today
const PAID_IV = (() => { let a = M.IV0, b = 12; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (M.call(100, m, 0) < 205) a = m; else b = m; } return a - M.IV0; })();
const fresh = p => PAID_IV * (1 - sm(p / .16));                       // at the start the option is worth what was paid; the formula alone takes over after the first cents
const fallen = p => clamp((p - .42) / .58) ** 1.3;   // how far expected moves have fallen while the stock climbs
const dayOf = s => { let k = 0; while (k < 3 && s >= CLOSE[k + 1]) k++; return k + clamp((s - CLOSE[k]) / (CLOSE[k + 1] - CLOSE[k])); };
// strings: the same dice on every visit
const SN = 27, REACH = 1.06, rnd = (s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), (s ^ s >>> 14) >>> 0) / 4294967296))(1705);
const STR = Array.from({ length: SN }, (_, i) => { const q = -REACH + 2 * REACH * i / (SN - 1); return { q, end: .84 + .16 * rnd(), w: [1.5, 2.4, 3.3].map((k, j) => ({ k, a: (.6 + .65 * rnd()) * (rnd() < .5 ? -1 : 1) / k ** .8 * .55 * (1 - .55 * Math.abs(q) / REACH), p: rnd() - .5 })), light: .28 + .95 * Math.exp(-.5 * (q / .95) ** 2), t: rnd() * 6.28 }; });
const TEXT = {
  start: ['Take the green ring and pull the stock up to $101.'],
  way: ['Keep pulling.'],
  lost: ['The stock went up, but people now expect smaller moves. A big win looks less likely, so your option is worth less.', 'Now pull the gold ring up and spread the strings.'],
  none: [],
  part: ['The bigger the moves people expect, the more your option is worth.'],
  kept: ['Same stock price. Two results.', 'The stock is at $101 in both. Only the expected moves are different. If people still expected big moves, your option would be worth $252.89.']
};
export async function mount(root, { rock, rockSmall, onfail, close, prepared } = {}) {
  const $ = s => root.querySelector(s), stage = $('.stage'), canvas = $('canvas'), still = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, small = Math.min(screen.width, screen.height) < 700;
  const el = { stock: $('.l-stock'), day: $('.l-stock i'), price: $('.l-stock b'), opt: $('.l-opt'), optName: $('.l-opt span'), val: $('.l-opt b'), ghost: $('.l-ghost'), paid: $('.l-paid'), big: $('.big'), big1: $('.big p:nth-child(1)'), big2: $('.big p:nth-child(2)'), gold: $('.l-gold'), gold1: $('.l-gold .g1'), gold2: $('.l-gold .g2'), h1: $('.ring.up'), h2: $('.ring.apart'), say: $('.saying'), again: $('.again'), live: $('.live') };
  let world; try { world = new World(canvas, { small }); await world.ready(); prepared && prepared(); await close; await world.skin(small ? rockSmall : rock); } catch (e) { console.warn(String(e.message || e)); root.classList.add('no-gl'); prepared && prepared(); onfail && onfail(e); return null; }
  const S = { stage: 0, p: 0, P: 0, iv: M.IV0, IV: M.IV0, open: 0, side: 1, grab: 0, t: 0, flash: 0, roll: 0, lit: 0, kx: 0, ky: 0, mx: 0, my: 0, since: 0, k2: 0, ghost: 0, day: 0, bounce: 0, tug: 0 };
  let W = 0, H = 0, D = 1, Q = 1, L = null, B = null, visible = false, raf = 0, last = 0, idle = 0, dirty = true, strand = null, handle = [0, 0], handle2 = [0, 0];
  const say = (k, n = 99) => { const t = TEXT[k].slice(0, n); el.say.innerHTML = ''; t.forEach((s, i) => { const p = document.createElement((i && k === 'lost') || (!i && k === 'kept') ? 'strong' : 'p'); p.textContent = s; el.say.append(p); }); };
  const tell = s => { el.live.textContent = s; };
  const emit = (n, d) => root.dispatchEvent(new CustomEvent('push:' + n, { detail: d }));
  const big = (a, b) => { el.big1.textContent = a || ''; el.big2.textContent = b || ''; el.big1.classList.toggle('on', !!a); el.big2.classList.toggle('on', !!b); };
  // ---------------------------------------------------------------- where things stand, for every size
  function layout() {
    const r = stage.getBoundingClientRect(); W = r.width; H = r.height; D = Math.min(devicePixelRatio || 1, small ? 2 : 2) * Q; world.size(W * D, H * D); const tall = W / H < 1.05;
    L = tall ? { tall, ball0: .50, ball1: .83, endY: .79, xl: .33, dx: .088, hw: .037, y0: .635, y1: .325, fanX: .62, fanY: .135, pad: 16, top: 104.4, br: 2.0 } : { tall, ball0: .53, ball1: .785, endY: .77, xl: .30, dx: .074, hw: .0300, y0: .665, y1: .285, fanX: .52, fanY: .235, top: 102.3, pad: Math.max(20, W * .03), br: 1.6 };
    const eye = [-17.8, 2.35, tall ? 7.2 : 8.4], aim = [-.6, 3.08, 2.38]; world.look({ eye, aim, k: 1 }); const a = world.see(M.rest(100, M.IV0, 0)), b = world.see(M.rest(101, M.IV1, 4)), w = world.w, k = (L.ball1 - L.ball0) * w / (b[0] - a[0]);
    L.cam = { eye, aim, k, x: L.ball0 - .5 - (a[0] / w - .5) * k, y: (L.endY - .5) * world.h / w - (b[1] / w - .5 * world.h / w) * k }; dirty = true;
  }
  const priceY = s => mix(L.y0, L.y1, s - 100) * H;
  const valueAt = () => { const s = 100 + S.P, d = S.stage > 1 ? 4 : dayOf(s); const iv = S.IV + (S.stage > 1 ? 0 : fresh(S.P)); return { s, d, iv, v: M.call(s, iv, d) }; };
  const BEND = 12;
  function bend(P) { // the way from the candle to the ball leaves no corner at the ball
    const a = P[0], b = P[1], e = P[Math.min(5, P.length - 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), ex = e[0] - b[0], ey = e[1] - b[1], m = Math.hypot(ex, ey), f = sm(m / (l * .25)); let tx = mix(x / l, ex / (m || 1), .6 * f), ty = mix(y / l, ey / (m || 1), .6 * f); const q = Math.hypot(tx, ty); tx *= l / q; ty *= l / q; const R = [];
    for (let i = 0; i < BEND - 1; i++) { const t = i / (BEND - 1), h = t * t * (3 - 2 * t), g = t * (1 - t) ** 2, j = t * t * (t - 1); R.push([a[0] + x * h + x * g + tx * j, a[1] + y * h + y * g + ty * j]); } P.splice(0, 1, ...R); }
  // ---------------------------------------------------------------- one picture
  function strings(root_, ball, now) {
    const w = world.w, n = small ? 56 : 84, c = clamp((M.IV0 - S.IV) / (M.IV0 - M.IV1)), P = []; P.push(root_, ball);   // the strand: candle, ball, and the way that is still ahead
    if (S.stage > 1) for (let i = 1; i <= 14; i++) { const q = world.see(M.rest(101, mix(S.IV, M.IV1, i / 14), 4)); P.push([q[0], q[1]]); }
    else for (let i = 1; i <= 14; i++) { const p = mix(S.P, 1, i / 14), q = world.see(M.rest(100 + p, mix(M.IV0, M.IV1, Math.max(fallen(p), c)) + fresh(p), dayOf(100 + p))); P.push([q[0], q[1]]); }
    bend(P); const A = [0]; for (let i = 1; i < P.length; i++) A.push(A[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const all = A[A.length - 1], ab = A[BEND - 1];
    const on = u => { const a = u * all; let i = 1; while (i < P.length - 1 && A[i] < a) i++; const t = clamp((a - A[i - 1]) / Math.max(A[i] - A[i - 1], 1e-6)); return [mix(P[i - 1][0], P[i][0], t), mix(P[i - 1][1], P[i][1], t)]; };
    const fx = Math.min(L.fanX, .945 - root_[0] / w) * w, fy = L.fanY * world.h * S.IV / M.IV0, z = c, swing = q => sm((c - .10 * (1 - Math.abs(q) / REACH)) / .86), G = sm((z - .06) / .62), E = 1 - sm((z - .38) / .60), pull = S.stage > 1 ? 1 - c : 0;
    const keep = (u, q) => { if (S.stage > 1) return pull; if (L.tall) return 1 - sm((c - .08 * (1 - Math.abs(q) / REACH)) / .78); const x = Math.pow(clamp((u - z) / Math.max(1 - z, 1e-6)), 1.3); return (1 - G * (1 - x)) * (1 - .9 * swing(q)) * E; };
    const grown = sm(S.born || 0) * 1.3;
    const point = (T, u) => { let y = T.q * Math.sqrt(u); for (const a of T.w) y += a.a * (Math.sin(Math.PI * (a.k * u + a.p) + (still ? 0 : Math.sin(now * .35 + T.t) * .22 * u)) - Math.sin(Math.PI * a.p)) * Math.sqrt(u); const s = on(u), k = keep(u, T.q); return [mix(s[0], root_[0] + fx * u, k), mix(s[1], root_[1] - fy * y, k)]; };
    const thick = W * D * (L.tall ? .0021 : .00092), dim = .55 + .45 * (S.stage === 2 ? 1 : 1);
    if (c < .999) for (const T of STR) { const R = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), p = point(T, u), tip = 1 - sm((u / T.end - .66) / .34), head = sm((grown - u) / .3), near_ = clamp(1.3 - u / T.end, .35, 1.2); R.push([p[0], p[1], Math.max(thick * near_, .55), 2.1 * T.light * tip * head * dim * mix(1, .55, c * (S.stage > 1 ? 0 : 1)), 0]); } world.ribbon(R); }
    const sk = sm(c * 1.6 - .25) ; if (sk > 0) { const R = [], red = clamp(-(M.call(101, M.IV1, 4) - 205) / 14); for (let i = 0; i < 70; i++) { const u = i / 69, p = on(u), h = clamp((u - ab / all) * 6 + .15 + (S.v < 205 ? .5 : -.4)); R.push([p[0], p[1], thick * 3.0 * sk, 1.7 * sk * (1 - .6 * sm((u - .97) / .03)), red * h * .8]); } world.ribbon(R); }
    world.ribbons(); strand = { on, point, c, all, A };
    return strand;
  }
  function draw(now) {
    const w = world, v = valueAt(), pos = M.rest(v.s, v.iv, v.d), g = v.v - 205, e = Math.abs(g) < .02 ? 0 : sm(Math.abs(g) / 4), T = g < 0 ? [1, .085, .035] : [.06, 1, .36], col = [1, .80, .52].map((q, i) => mix(q, T[i], e)); S.v = v.v; B = v;
    const c = L.cam, sway = still ? 0 : 1; w.look({ ...c, eye: [c.eye[0], c.eye[1] + S.mx * .28 * sway, c.eye[2] - S.my * .16 * sway] });
    const s = w.see(pos), r = s[2] * M.RB * L.br, b = [s[0], s[1] - S.bounce * s[2] - r * (1 - 1.1 / L.br) * .85], k = 1 + 1.6 * S.flash;
    w.begin({ day: v.d, top: L.top, ball: pos, ballC: col, ballK: [(1 + 1.8 * S.flash) * (L.tall ? 1.15 : 1), 1], time: still ? 0 : now, shore: L.tall ? 1.5 : 1.15 });
    // the candles stand near the lens
    const Yp = p => priceY(p) * D, hw = L.hw * W * D, dd = dayOf(100 + S.P), cur = Math.min(Math.floor(dd), 3), past = cur ? sm((dd - cur) / .34) : 1, hx = L.xl * W * D, X = i => i === cur ? hx : hx - L.dx * W * D * (cur - 1 - i + past), hy = Yp(100 + S.P), pinTop = hw * 1.0; // today stays under the hand, the days before move left
    handle = [hx / D, (hy - pinTop - hw * .55) / D];
    const rootP = [hx + hw * .72, hy + hw * .22];
    strings(rootP, b, now);
    if (S.ghost > .01) { const q = w.see(M.rest(101, M.IV1, 4)), h = q[2] * M.RB * L.br; w.ball(q[0], q[1] - h * (1 - 1.1 / L.br) * .85, h * .92, [1, .085, .035], .34, 0, S.ghost); }
    w.ball(b[0], b[1], r, col, k, S.roll);
    w.behind();
    const turn = (x, y) => ({ yaw: .62 + (x / w.w - .2) * .7 + S.mx * .10 * sway, pitch: Math.min(.30 - (.5 - y / w.h) * .30, .33) - S.my * .05 * sway });
    for (let i = 0; i < 4; i++) { const x = X(i - 4); if (x < -hw * 1.5) continue; const y0 = Yp(HIST[i]), y1 = Yp(HIST[i + 1]), m = (y0 + y1) / 2; w.candle(x, m, hw, (y0 - y1) / 2 / hw, { ...turn(x, m), pin: .42, pinLow: .42, k: 1.0 }); }
    for (let i = 0; i <= cur; i++) { const a = CLOSE[i], top = i < cur ? CLOSE[i + 1] : Math.max(100 + S.P, a), y0 = Yp(a), y1 = Yp(top), m = (y0 + y1) / 2, live = i === cur, full = i < cur || S.P >= 1; if (live && i && dd - i < .004) continue; w.candle(X(i), m, hw, (y0 - y1) / 2 / hw, { ...turn(X(i), m), pin: live && !full ? 1.0 : .42, pinLow: .42, k: full ? 1.35 + (i === 3 ? 1.5 * S.lit : 0) : 1.35 + 1.1 * (S.grab === 1 ? 1 : .35) }); }
    w.end({ bloom: 1, light: 1 });
    labels(b, r, hx, hy);
  }
  const put = (n, x, y, o = 1) => { n.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; if (n._o !== o) { n.style.opacity = o; n._o = o; } };
  const text = (n, s) => { if (n._s !== s) { n.textContent = s; n._s = s; } };
  function labels(b, r, hx, hy) {
    const bx = b[0] / D, by = b[1] / D, br = r / D, num = el.val.offsetWidth || 120;
    text(el.price, M.dollars(Math.round((100 + S.P) * 100) / 100)); const dy = S.P > 0 ? Math.min(Math.floor(dayOf(100 + S.P) - 1e-6) + 1, 4) : 0; text(el.day, dy ? 'Day ' + dy : 'Today');
    const sw = el.stock.offsetWidth, hwc = L.hw * W; const away = Math.max(hwc * 1.3, 38), over = L.pad + sw + away > hx / D ? 1 : 0, zero = S.P <= 0 && !S.stage; put(el.stock, Math.max(over ? hx / D - sw * .5 : hx / D - sw - away, L.pad), Math.max(hy / D - hwc * 1.15 - el.stock.offsetHeight - over * (S.gap = still || S.gap === undefined ? (S.stage > 1 ? 6 : zero ? 60 : 34) : mix(S.gap, S.stage > 1 ? 6 : zero ? 60 : 34, zero ? .16 : .05)), 8)); if (zero !== S.zero) { S.zero = zero; root.classList.toggle('zero', zero); }
    { const two = S.stage === 3 && S.IV > M.IV0 - .05; if (two !== S.two) { S.two = two; root.classList.toggle('two', two); } text(el.optName, two ? 'With big expected moves' : 'Your option'); } // the name follows the strings
    text(el.val, Math.abs(S.v - 205) < .02 ? '$205' : M.money(S.v)); const ow = el.opt.offsetWidth, oh = el.opt.offsetHeight;
    const red = clamp((S.IV - M.IV0) / (M.IV1 - M.IV0)); let ox = bx - ow * mix(L.tall && S.stage > 1 ? .36 : .5, L.tall ? .55 : .12, red), oy = by - br - oh - (L.tall ? 10 : 16); put(el.opt, clamp(ox, L.pad, W - ow - L.pad), oy);
    if (S.ghost > 0) { const q = world.see(M.rest(101, M.IV1, 4)), gw = el.ghost.offsetWidth; put(el.ghost, clamp(L.tall ? q[0] / D - gw * .5 : q[0] / D + br + 12, L.pad, W - gw - L.pad), L.tall ? q[1] / D + br + 6 : q[1] / D - el.ghost.offsetHeight * .5, sm(S.ghost)); } else if (el.ghost._o !== 0) put(el.ghost, 0, 0, 0);
    { const c = clamp((M.IV0 - S.IV) / (M.IV0 - M.IV1)), q = sm((c - .32) / .2); const again = S.stage > 1, o = 1 - c; el.gold1.style.opacity = again ? sm((o - .966) / .022) : sm(1 - q * 2); el.gold2.style.opacity = again ? 1 - sm(o / .018) : sm(q * 2 - 1);
      if (again) { const k = S.two ? 'kept' : o > .015 ? 'part' : S.told ? 'lost' : 'none'; if (k !== S.word) { S.word = k; say(k); } } // both texts follow the strings
      const way = !again ? '' : S.open <= 0 ? 'shut' : S.open >= 1 ? 'full' : ''; if (way !== S.way) { S.way = way; el.h2.classList.toggle('shut', way === 'shut'); el.h2.classList.toggle('full', way === 'full'); } }
    const low = S.stage === 2 && S.open <= .2; if (low !== S.low) { S.low = low; root.classList.toggle('low', low); }
    const wide = S.stage > 1 && S.open > .2; if (wide !== S.wide) { S.wide = wide; if (wide) big(); }
    // what was paid lies along the line of light
    const day = S.stage > 1 ? 4 : dayOf(100 + S.P), P = y => { const iv = y / M.Y + 6, q = world.see([M.px(M.even(iv, day)), y, 0]); return [q[0] / D, q[1] / D]; }, yy = L.tall ? W < 350 ? 8.3 : 8.0 : 7.5, a = P(yy + .8), c = P(yy - .8), m = P(yy), t = Math.atan2(c[1] - a[1], c[0] - a[0]); el.paid.style.transform = `translate3d(${m[0].toFixed(1)}px,${m[1].toFixed(1)}px,0) rotate(${t.toFixed(4)}rad) translate(-50%,10px)`;
    const h1 = S.stage < 2, h2 = S.stage === 2 || S.stage === 3; el.h1.hidden = !h1; el.h2.hidden = !h2 || S.k2 <= 0; if (h1) el.h1.style.transform = `translate3d(${handle[0].toFixed(1)}px,${handle[1].toFixed(1)}px,0)`;
    if (h2) { const p = ringAt(); handle2 = p; el.h2.style.transform = `translate3d(${p[0].toFixed(1)}px,${(p[1] + S.tug).toFixed(1)}px,0)`; el.h2.style.opacity = S.k2; }
  }
  const HU = .46; // the place on the outer string that the hand holds
  const ringAt = () => { const T = S.side > 0 ? STR[SN - 1] : STR[0], p = strand.point(T, HU); return [p[0] / D, p[1] / D]; };
  // ---------------------------------------------------------------- time
  function step(dt, now) {
    const P0 = S.P, v0 = S.v; S.P = near(S.P, S.p, still ? 1e4 : 20, dt); const want = S.stage > 1 ? mix(M.IV1, M.IV0, S.open) : mix(M.IV0, M.IV1, fallen(S.P)); S.IV = near(S.IV, want, still ? 1e4 : S.stage > 1 ? 14 : 16, dt); S.born = Math.min((S.born || 0) + dt / 1.1, 1); if (still) S.born = 1;
    S.flash = still ? 0 : Math.max(0, S.flash - dt * 2.2); S.lit = near(S.lit, S.P >= 1 ? 1 : 0, still ? 1e4 : 5, dt); S.k2 = still ? +(S.stage > 1) : near(S.k2, S.stage > 1 && S.since > .2 ? 1 : 0, 6, dt); S.ghost = near(S.ghost, S.stage > 1 && S.open > .25 ? 1 : 0, still ? 1e4 : 6, dt); S.tug = near(S.tug, g && g.tug || 0, still ? 1e4 : g ? 30 : 14, dt); S.mx = near(S.mx, S.kx, 3, dt); S.my = near(S.my, S.ky, 3, dt); S.since += dt;
    if (S.vel) { S.bounce += S.vel * dt; S.vel -= 9.5 * dt; if (S.bounce <= 0) { S.bounce = 0; S.vel = S.vel < -.55 ? -S.vel * .34 : 0; } }
    const moving = Math.abs(S.P - S.p) > 1e-4 || Math.abs(S.IV - want) > 1e-3; const v = valueAt().v; S.roll += (S.v ? (v - S.v) * .05 : 0);
    const d = S.P > 0 ? Math.floor(dayOf(100 + S.P) + 1e-6) : 0; if (d !== S.day) { emit('day', { day: Math.max(d, S.day), up: d > S.day }); S.day = d; }
    if (v0 && S.stage && (v0 - 205) * (v - 205) < 0) { S.flash = 1; emit(v > 205 ? 'over' : 'under', { v }); }
    emit('move', { stock: S.P, iv: S.IV, value: v, speed: v0 ? (v - v0) / Math.max(dt, .001) : 0, closed: (M.IV0 - S.IV) / (M.IV0 - M.IV1), hand: S.grab });
    if (S.stage === 0 && S.p > .02) { S.stage = 1; say('way'); }
    if (S.stage === 1 && S.p >= 1 && S.P >= 1 && Math.abs(S.IV - M.IV1) < .012) lost();
    return moving || S.flash > 0 || S.vel || S.tug > 0 || S.k2 > 0 && S.k2 < 1;
  }
  function lost() { S.IV = M.IV1; S.stage = 2; S.since = -1.6; S.open = 0; S.side = 1; S.vel = still ? 0 : .9; release(); if (still) wake(); big('You were right.', ''); emit('lost', {}); el.again.hidden = false;
    tell('The stock is at $101. You were right. Your option is worth $191.25. You paid $205, so you lost $13.75. ' + TEXT.lost.join(' '));
    say('none'); S.word = 'none'; S.told = 0; const go = () => { if (S.stage === 2 && el.big1.textContent === 'You were right.') big('You were right.', 'You still lost $13.75.'); }; if (still) go(); else setTimeout(go, 900); setTimeout(() => { if (S.stage === 2) { S.told = 1; wake(); } }, still ? 0 : 1700); }
  function kept() { S.open = 1; if (S.stage === 2) { S.stage = 3; S.told = 1; big(); tell('The stock is still at $101. If people still expected big moves, your option would be worth $252.89, $47.89 more than you paid. What happened: people expected smaller moves, so it was worth $191.25.'); } S.flash = Math.max(S.flash, .7); emit('kept', {}); }
  function reset() { release(); Object.assign(S, { stage: 0, p: 0, open: 0, since: 0, side: 1, day: 0, vel: 0, bounce: 0, tug: 0 }); root.classList.remove('touched'); el.h2.classList.remove('no'); big(); say('start'); el.again.hidden = true; value1(); value2(); tell('Back to $100. ' + TEXT.start[0]); el.h1.classList.remove('used'); el.h2.classList.remove('used'); el.h1.hidden = false; el.h1.focus({ preventScroll: true }); emit('reset', {}); wake(); }
  const value1 = () => { el.h1.setAttribute('aria-valuenow', (100 + S.p).toFixed(2)); el.h1.setAttribute('aria-valuetext', `Stock price ${M.dollars(100 + S.p)}. Your option: ${M.money(M.call(100 + S.p, mix(M.IV0, M.IV1, fallen(S.p)) + fresh(S.p), dayOf(100 + S.p)))}`); };
  const value2 = () => { const iv = mix(M.IV1, M.IV0, S.open); el.h2.setAttribute('aria-valuenow', iv.toFixed(2)); el.h2.setAttribute('aria-valuetext', `Expected moves ${iv.toFixed(2)} percent. Your option: ${M.money(M.call(101, iv, 4))}`); };
  function setP(p) { S.p = p > .975 ? 1 : clamp(p); value1(); wake(); }
  function setOpen(o) { const was = S.open; S.open = o > .965 ? 1 : o < .02 ? 0 : clamp(o); value2(); if (S.open === 1 && was < 1) kept(); if (S.open) el.h2.classList.remove('no'); wake(); }
  const no = () => { el.h2.classList.add('no'); el.h2.classList.remove('used'); }; // closed strings do not open downwards: the hint shows again
  // ---------------------------------------------------------------- the hand
  let g = null;
  function release() { if (g) { try { g.el.releasePointerCapture(g.id); } catch {} g.el.classList.remove('held'); emit('release', { hand: S.grab }); } g = null; S.grab = 0; root.classList.remove('grabbing'); }
  function hold(ev, hand, el_) { root.classList.remove('kb'); if (g || ev.button > 0) return; ev.preventDefault(); el_.focus({ preventScroll: true }); const r = stage.getBoundingClientRect(), y = ev.clientY - r.top; g = { id: ev.pointerId, hand, el: el_, y, p: S.p, off: hand === 1 ? y - priceY(100 + S.p) : 0, open: S.open, y2: handle2[1] }; S.grab = hand; if (hand === 2) big(); el_.setPointerCapture(ev.pointerId); el_.classList.add('held', 'used'); root.classList.add('grabbing', 'touched'); emit('grab', { hand }); wake(); }
  el.h1.addEventListener('pointerdown', e => S.stage < 2 && hold(e, 1, el.h1)); el.h2.addEventListener('pointerdown', e => S.stage > 1 && hold(e, 2, el.h2));
  function drag(ev) { if (!g || ev.pointerId !== g.id) return; const r = stage.getBoundingClientRect(), y = ev.clientY - r.top;
    if (g.hand === 1) setP((priceY(100) - (y - g.off)) / (priceY(100) - priceY(101)));
    else { const dy = y - g.y, w = g.y2 + dy; const T = S.side > 0 ? STR[SN - 1] : STR[0]; let a = 0, b = 1; const keepIV = S.IV, at = o => { S.IV = mix(M.IV1, M.IV0, o); const ball = world.see(M.rest(101, S.IV, 4)), save = strand; const p = probe(T, ball, o); S.IV = keepIV; strand = save; return p; }; const up = S.side > 0; for (let i = 0; i < 11; i++) { const m = (a + b) / 2, yy = at(m); if (up ? yy > w : yy < w) a = m; else b = m; } setOpen((a + b) / 2); const over = S.open ? 0 : w - at(0); g.tug = over > 0 ? 9 * (1 - Math.exp(-over / 30)) : 0; if (over > 6) no(); } }
  function probe(T, ball, o) { // where the held string would be if the strings were open by o
    const dd = X4(), root_ = dd, P = [root_, [ball[0], ball[1]]]; for (let i = 1; i <= 6; i++) { const q = world.see(M.rest(101, mix(S.IV, M.IV1, i / 6), 4)); P.push([q[0], q[1]]); } bend(P); let A = [0]; for (let i = 1; i < P.length; i++) A.push(A[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const a = HU * A[A.length - 1]; let i = 1; while (i < P.length - 1 && A[i] < a) i++; const t = clamp((a - A[i - 1]) / Math.max(A[i] - A[i - 1], 1e-6)), sy = mix(P[i - 1][1], P[i][1], t); let y = T.q * Math.sqrt(HU); for (const q of T.w) y += q.a * (Math.sin(Math.PI * (q.k * HU + q.p)) - Math.sin(Math.PI * q.p)) * Math.sqrt(HU); return mix(sy, root_[1] - L.fanY * world.h * S.IV / M.IV0 * y, o) / D; }
  const X4 = () => [L.xl * W * D + L.hw * W * D * .72, priceY(101) * D + L.hw * W * D * .22];
  addEventListener('pointermove', e => { if (g) drag(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (g && e.pointerId === g.id) { const h = g.hand; release(); if (h === 1 && S.stage === 1 && S.p < 1) say('way'); wake(); } });
  for (const h of [el.h1, el.h2]) { h.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); h.addEventListener('keydown', e => { root.classList.add('kb'); const k = e.key, one = h === el.h1, up = ['ArrowUp', 'ArrowRight', 'PageUp', 'Enter', ' '].includes(k), dn = ['ArrowDown', 'ArrowLeft', 'PageDown'].includes(k); if (!up && !dn && k !== 'Home' && k !== 'End') return; e.preventDefault(); root.classList.add('touched'); if (one && S.stage < 2) { let t = S.p; if (k === 'Home') t = 0; else if (k === 'End') t = 1; else { const c = CLOSE.map(q => q - 100); t = up ? c.find(q => q > S.p + .001) ?? 1 : [...c].reverse().find(q => q < S.p - .001) ?? 0; } setP(t); } else if (!one && S.stage > 1) { if (dn && !S.open) { no(); if (!still) S.tug = 6; } setOpen(k === 'Home' ? 0 : k === 'End' ? 1 : S.open + (up ? .25 : -.25)); } }); }
  el.again.addEventListener('click', reset);
  if (!touch && !still) stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); S.kx = (e.clientX - r.left) / W * 2 - 1; S.ky = (e.clientY - r.top) / H * 2 - 1; });
  // ---------------------------------------------------------------- the clock: nothing runs off screen
  let slow = 0, seen = 0;
  function frame(t) { raf = 0; if (!visible) return; const now = t / 1000, gap = last ? now - last : .016; last = now; const busy = step(Math.min(gap, .05), now); idle = busy || g ? 0 : idle + gap;
    const rest_ = idle > 2.5 && (++seen & 1); if (!(still && idle > .3 && !dirty) && !rest_) { draw(now); dirty = false; }
    if (gap < .2 && gap > (idle > 2.5 ? 1 : .0235)) slow++; else slow = Math.max(0, slow - .25); if (slow > 14 && Q > .55) { Q = Math.max(.55, Q * .8); slow = 0; layout(); }
    if (!still || busy || g) raf = requestAnimationFrame(frame); else last = 0; }
  function wake() { dirty = true; if (!raf && visible) { raf = requestAnimationFrame(frame); } }
  new IntersectionObserver(a => { visible = a[a.length - 1].isIntersecting; last = 0; if (visible) wake(); else { emit('hide', {}); } }, { rootMargin: '40px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) emit('hide', {}); else wake(); });
  new ResizeObserver(() => { layout(); wake(); }).observe(stage); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; root.classList.add('no-gl'); });
  // the text area is as high as its longest text, so nothing jumps when the text changes
  let fitted = 0; const foot = $('.foot'), fit = () => { if (fitted === innerWidth) return; fitted = innerWidth; const now_ = [...el.say.childNodes], off = el.again.hidden; foot.style.minHeight = ''; el.again.hidden = false; const h = Math.max(...Object.keys(TEXT).map(k => { say(k); return foot.offsetHeight; })); foot.style.minHeight = h + 'px'; el.say.replaceChildren(...now_); el.again.hidden = off; }; addEventListener('resize', fit);
  say('start'); fit(); value1(); value2(); layout(); if (!visible) { await new Promise(r => setTimeout(r, 30)); step(.001, 0); draw(0); } root.classList.add('ready'); wake();
  return { S, setP, setOpen, reset, world, state: () => ({ ...S, q: Q, W, H, D }), pos: () => ({ h1: handle, h2: handle2 }) };
}
