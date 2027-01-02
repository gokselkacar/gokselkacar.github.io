// Puts the sea on the page: pointer, keys, dials, the small instructions and the results as text.
(() => {
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const html = `<div class="stage"><img class="still" src="sea/still.webp" alt=""><canvas class="sea" aria-hidden="true"></canvas><canvas class="ghost" width="1" height="1" aria-hidden="true"></canvas><div class="grab g-dot"></div><div class="grab g-sign"></div><p class="ask"></p></div>
<div class="dials"><p class="sum"><span>Result</span><b></b></p>
<label class="d"><span>Stock price</span><output></output><input type="range" min="96" max="104" step="0.01"></label>
<label class="d"><span>Days</span><output></output><input type="range" min="1" max="57" step="1"></label>
<label class="d"><span>Expected swings</span><output></output><input type="range" min="1" max="21.6" step="0.01"></label>
<button type="button" class="again">Start again</button></div><p class="told" role="status"></p>`;
window.mountTrade = (el, o = {}) => {
  const base = o.base || 'sea/'; el.classList.add('trade'); el.innerHTML = html.replace('sea/still.webp', base + 'still.webp'); const $ = q => el.querySelector(q), stage = $('.stage'), cv = $('canvas.sea'), ghost = $('.ghost'), gd = $('.g-dot'), gs = $('.g-sign'), ask = $('.ask'), told = $('.told'), sum = $('.sum b'), [iS, iD, iV] = el.querySelectorAll('input'), [oS, oD, oV] = el.querySelectorAll('output');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), small = Math.min(innerWidth, innerHeight) < 600, curve = new Float32Array(256), T = new Trade(el, { curve }); let sea = null, state = 'idle', on = false, raf = 0, last = 0, scale = 1, seen = false, quiet = 0, lastText = '', W = 0, H = 0, D = 1;
  T.still = calm.matches; const P = Trade.profit, M = Trade.money, C = Trade.chance;
  const price = () => '$' + T.S.toFixed(2), cents = x => Math.round(x * 100) / 100, HOME = 10.62;
  // the sentence is made again for every picture, from the same amount as the tag. stage: what the visitor is asked to try. lead: what was moved last
  let stage0 = 'pull', lead = 'price', been = false, gone = false, didR = false, didW = false, kind = '', slid = null;
  const from = { day: 1 };
  let high = false, aw = 0, ah = 0; const rise = () => { ask.classList.remove('in'); void ask.offsetWidth; ask.classList.add('in'); };
  const say = (k, t, w = '') => { if (k !== kind) { kind = k; rise(); } if (ask.textContent !== t + w) { ask.textContent = t; if (w) { const i = document.createElement('span'); i.textContent = w; ask.append(i); } aw = ask.offsetWidth; ah = ask.offsetHeight; } };
  // deep in a loss the amount comes down to the sentence: then the sentence stands at the top until the next one
  const clear = lost => { const h = T.tag ? T.s.sign[3] * T.dist / T.mpp / T.cz : 0, hit = h && T.tag[0] - 1.9 * h < aw + 60 && T.tag[1] + 1.75 * h > H - ah - 48, up = /later|last|big/.test(kind) && lost && (high || hit); if (up !== high) { high = up; ask.classList.toggle('high', high); rise(); } };
  const coach = () => { const S = +T.S.toFixed(2), d = Math.round(T.day), iv = T.iv, v = cents(P(S, iv, d)), lost = v < 0, big = iv > HOME + 3;
    if ((!gone && lead === 'price') || d < from.day) from.day = d; const N = d - from.day, a = cents(P(S, iv, from.day));
    if (lost && a < 0) been = true; if (stage0 === 'pull' && been && !lost) stage0 = 'sun'; if (gone && N < 1) gone = false; if (!gone && N > 0 && ((lost && a >= 0) || d >= 57)) gone = true;
    // time is the reason only if the trade lost value and a good part of the loss is the smaller chance of a rise
    const why = v < a && (C(S, iv, from.day) - C(S, iv, d)) * 3 >= a - v ? `\n${d < 57 ? 'Less' : 'No'} time is left for a big rise,\nso the trade is worth less.` : '';
    if (lead === 'swings' && d >= 57) { if (big) didW = true; if (big && stage0 === 'swings') stage0 = 'free'; say('last', (big ? 'Bigger swings, higher waves.\n' : '') + 'On the last day only the stock price counts.'); }
    else if (big && lead === 'swings') { didW = true; if (stage0 === 'swings') stage0 = 'free'; say('big', 'Bigger swings, higher waves.' + (!lost && v - cents(P(S, HOME, d)) > 5 ? '\nThe trade is worth more.' : '')); }
    else if (gone || (lead === 'days' && N > 0)) { if (gone) didR = true; say('later', `Same price, ${N} day${N === 1 ? '' : 's'} later:\n${M(a) === M(v) ? `still ${M(v)}` : `${M(a)} became ${M(v)}`}.`, why); }
    else if (lost) say('lose', 'Here you lose money. Pull the dot back up.');
    else if (stage0 === 'swings' && !big) say('raise', 'Now move “Expected swings” to the right.');
    else if (stage0 === 'pull') say('pull', 'Pull the dot under the water.');
    else if ((stage0 === 'sun' || lead === 'days') && d < 57) say('sun', 'Now leave the price. Drag the sun to the right.');
    else say('', '');
    clear(lost);
    el.classList.toggle('done', (kind === 'later' || kind === 'last') && !T.held && d >= 57); el.classList.toggle('turn', kind === 'sun' && !T.held); el.classList.toggle('wave', kind === 'raise'); };
  const show = () => { const pl = cents(P(+T.S.toFixed(2), T.iv, Math.round(T.day))); sum.textContent = M(pl); sum.parentNode.classList.toggle('neg', pl < 0); oS.textContent = price(); oD.textContent = `${Math.round(T.day)} of 57`; oV.textContent = (T.iv).toFixed(2).replace(/\.?0+$/, '') + '%'; iS.value = slid === iS ? T.Sg : T.S; iD.value = Math.round(slid === iD ? T.dayG : T.day); iV.value = slid === iV ? T.ivG : T.iv; for (const i of [iS, iD, iV]) i.style.setProperty('--p', (i.value - i.min) / (i.max - i.min)); iS.setAttribute('aria-valuetext', price()); iD.setAttribute('aria-valuetext', `day ${Math.round(T.day)} of 57`); iV.setAttribute('aria-valuetext', oV.textContent);
    const t = `Stock price ${price()}, day ${Math.round(T.day)} of 57, expected swings ${oV.textContent}. ${pl === 0 ? 'No profit or loss. At the surface.' : `Estimated ${pl < 0 ? 'loss' : 'profit'} $${Math.abs(pl).toFixed(2)}. ${pl < 0 ? 'Under water.' : 'Above water.'}`}`; if (t !== lastText) { lastText = t; clearTimeout(quiet); quiet = setTimeout(() => { if (T.used) told.textContent = t; }, 700); } if (state === 'none') { const u = pl < 0; if (u !== el.classList.contains('under')) { el.classList.toggle('under', u); $('.still').src = base + (u ? 'under.webp' : 'over.webp'); } } };
  const place = () => { const a = T.screen(T.s.dot[0], T.s.dot[1]), b = T.screen(T.s.sign[0], T.s.sign[1]); gd.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)`; gs.style.transform = `translate(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px)`; T.at = a; T.tag = b; };
  const size = () => { const r = stage.getBoundingClientRect(); W = r.width; H = r.height; D = Math.min(2, devicePixelRatio || 1); if (W * D > 2600) D = 2600 / W; if (o.dpr) D = o.dpr; T.layout(W, H); if (sea) sea.size(W * D, H * D, scale); };
  const paint = dt => { curve.length && sea.curveF.set(curve); sea.draw(T.s, dt); };
  let slow = 0, good = 0, n = 0;
  const tick = now => { raf = 0; if (!on || state !== 'ready') return; let dt = last ? (now - last) / 1000 : 1 / 60; last = now; if (o.rec) o.rec.push(dt * 1000); n++;
    if (n > 30 && dt < .2 && !o.fixed) { if (dt > .0195) slow++; else good++; if (slow + good > 45) { if (slow > 11 && scale * D > .8) { scale = Math.max(.8 / D, scale * .86); size(); } slow = good = 0; } }
    dt = Math.min(dt, .05); demo(now); T.step(dt); paint(dt); place(); coach(); show(); raf = requestAnimationFrame(tick); };
  const wake = () => { if (o.manual) return; if (state === 'ready' && on && !raf && !T.still) { last = 0; raf = requestAnimationFrame(tick); } };
  // without movement: every choice shows its finished state
  let shownAt = 0, later = 0; const settle = () => { clearTimeout(later); shownAt = performance.now(); T.S = T.Sg; T.day = T.dayG; T.pace = T.race = 0; T.iv = T.ivG; T.hint = 0; if (state === 'ready' && T.still) { for (let i = 0; i < 160; i++) { T.step(1 / 30); } T.balls = []; T.s.nb = 0; T.s.drops = T.drops = 0; for (let i = 0; i < 2; i++) paint(1 / 60); place(); } coach(); show(); };
  const changed = () => { T.used = true; if (state === 'none') settle(); else if (T.still) { const w = lead === 'days' ? shownAt + 400 - performance.now() : 0; clearTimeout(later); if (w > 0) later = setTimeout(settle, w); else settle(); } }; // days: at most a new picture every 0.4 s, so day and night do not flicker
  // before the first touch, the hand of the film shows once what can be done
  let d0 = 0; const demo = now => { if (T.used || stage0 !== 'pull') { T.demo = false; return; } if (!d0) d0 = now + 1600; const t = (now - d0) / 1000; T.demo = t > -.3 && t < 2.5; if (t > 0 && t < 2.4) { const k = Math.sin(Math.PI * Math.min(1, t / 2.2)) ** 2; T.Sg = 101.92 - .75 * k; } else if (t > 2.4) { T.Sg = 101.92; if (t > 7) d0 = now; } };
  const load = async () => { if (state !== 'idle') return; state = 'loading'; try { sea = new Sea(cv, { small, keep: o.keep }); await sea.load(base); curve.fill(0); T.sink = sea; scale = small ? .55 : .62; if (o.scale) scale = o.scale; size(); T.step(1 / 60); paint(1 / 60); state = 'ready'; el.classList.add('live'); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); state = 'none'; el.classList.remove('live'); (el.classList.add('flat'), $('.still').src = base + (T.pl < 0 ? 'under.webp' : 'over.webp')); }); if (T.still) settle(); wake(); } catch (e) { console.log('sea', e.message); state = 'none'; (el.classList.add('flat'), $('.still').src = base + (T.pl < 0 ? 'under.webp' : 'over.webp')); } };
  // ---- hands
  let id = null, px = 0, py = 0, vt = 0, v = 0, side = false;
  const down = what => e => { if (e.button || id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; vt = e.timeStamp; v = 0; side = e.pointerType === 'mouse'; T.touch = e.pointerType !== 'mouse'; T.demo = false; if (!T.used) T.Sg = T.S; T.dayV = 0; T.halt(); if (what === 'dot' || side) { T.held = what; (what === 'dot' ? e.currentTarget : stage).setPointerCapture(id); } el.classList.toggle('held', what === 'dot'); T.emit('touch', { what }); if (what === 'dot') { lead = 'price'; slid = null; } e.stopPropagation(); if (what === 'dot') e.preventDefault(); start = what; };
  let start = '';
  const move = e => { if (e.pointerId !== id) return; const dx = e.clientX - px, dy = e.clientY - py; if (start === 'sky' && !side) { if (Math.abs(dx) < 7) return; side = true; T.held = 'sky'; try { stage.setPointerCapture(id); } catch {} } px = e.clientX; py = e.clientY; if (T.held === 'dot') T.pull(dx, dy); else if (T.held === 'sky') { lead = 'days'; slid = null; const d = T.turn(dx), q = Math.max(.004, (e.timeStamp - vt) / 1000); v = v * .6 + d / q * .4; } vt = e.timeStamp; changed(); };
  const up = e => { if (e.pointerId !== id) return; if (T.held === 'sky' && e.type !== 'pointercancel' && !T.still && e.timeStamp - vt < 90) T.dayV = clamp(v * .35, -34, 34); const w = T.held; id = null; T.held = null; el.classList.remove('held'); T.Sg = Math.round(T.Sg * 100) / 100; if (T.still) { T.dayG = Math.round(T.dayG); settle(); } if (w) T.emit('release', { what: w }); };
  gd.addEventListener('pointerdown', down('dot')); gs.addEventListener('pointerdown', down('dot')); stage.addEventListener('pointerdown', down('sky')); for (const x of [stage, gd, gs]) { x.addEventListener('pointermove', move); x.addEventListener('pointerup', up); x.addEventListener('pointercancel', up); }
  gd.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); gs.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  iS.addEventListener('input', () => { lead = 'price'; slid = iS; T.halt(); T.Sg = +iS.value; changed(); }); iD.addEventListener('input', () => { lead = 'days'; slid = iD; T.dayV = 0; T.run = false; T.dayG = +iD.value; changed(); }); iV.addEventListener('input', () => { lead = 'swings'; slid = iV; T.halt(); T.ivG = +iV.value; changed(); });
  const keys = (i, small, big, set) => i.addEventListener('keydown', e => { const k = { ArrowRight: small, ArrowUp: small, ArrowLeft: -small, ArrowDown: -small, PageUp: big, PageDown: -big }[e.key]; if (!k) return; e.preventDefault(); set(clamp(Math.round((+i.value + k) * 100) / 100, +i.min, +i.max)); i.value = clamp(+i.value + k, +i.min, +i.max); changed(); });
  keys(iS, .1, 1, x => { lead = 'price'; slid = iS; T.halt(); T.Sg = x; }); keys(iD, 1, 7, x => { lead = 'days'; slid = iD; T.dayV = 0; T.run = false; T.dayG = x; }); keys(iV, .5, 3, x => { lead = 'swings'; slid = iV; T.halt(); T.ivG = x; });
  // start again: the last picture melts into the first one, so it never goes dark and the sun does not flicker back
  $('.again').addEventListener('click', () => { if (state === 'ready' && !T.still) { paint(1 / 600); ghost.width = cv.width; ghost.height = cv.height; ghost.getContext('2d').drawImage(cv, 0, 0); const a = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'both' }); a.onfinish = () => { a.cancel(); ghost.width = ghost.height = 1; }; }
    stage0 = didR && !didW ? 'swings' : 'pull'; if (stage0 === 'pull') didR = didW = false; been = gone = false; lead = 'price'; slid = null; from.day = 1; T.used = true; T.reset(); if (T.still || state === 'none') settle(); T.emit('again', {}); });
  new IntersectionObserver(es => es.forEach(e => { on = e.isIntersecting; if (on) { wake(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } T.emit(on ? 'seen' : 'gone', {}); }), { threshold: .02 }).observe(stage);
  new IntersectionObserver((es, ob) => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); load(); } }, { rootMargin: '900px 0px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) T.emit('gone', {}); else if (on) T.emit('seen', {}); }); new ResizeObserver(() => { size(); if (state === 'ready' && T.still) settle(); }).observe(stage); calm.addEventListener('change', () => { T.still = calm.matches; if (T.still) settle(); else wake(); });
  size(); coach(); show(); return Object.assign(T, { info: () => ({ state, scale, D, W, H, step: kind, stage: stage0, lead, from: from.day }), eng: () => sea, frame: (dt, now) => { demo(now); T.step(dt); paint(dt); place(); coach(); show(); }, place, paint, coach, show });
};
})();
