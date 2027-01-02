// The "Profit and loss" chart: real pictures of the app, one for every 0.03 points of expected swings, moved by the hand.
// One file per width. Its head says what each picture shows, so the words below and the picture are always the same moment.
const SIZES = [[541, 'c'], [814, 'd'], [1159, 'b'], [1e9, 'a']];           // the same borders as the still pictures in the page
const still = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const usd = c => '$' + (Math.abs(c) / 100).toFixed(2), ease = t => t * t * (3 - 2 * t);

export function chart(box) {
  const view = box.querySelector('.pl-view'), canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d'), input = box.querySelector('input'), shown = box.querySelector('.pl-now'), say = box.querySelector('.pl-say'), hint = box.querySelector('.pl-hint');
  let set = null, name = '', want = 0, at = -1, busy = 0, glide = 0, over = 0, played = false, touched = false;
  const ready = new Map();                                              // decoded pictures, only the ones around the hand
  const last = () => +input.max;

  async function load() {
    const next = SIZES.find(s => innerWidth <= s[0])[1]; if (next === name) return; name = next;
    const b = await fetch('media/chart-' + next + '.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); if (next !== name) return;
    const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
    head.pics = head.size.map(s => { const p = new Blob([new Uint8Array(b, o, s)], { type: 'image/webp' }); o += s; return p; });
    ready.forEach(p => p.close()); ready.clear(); set = head; at = -1; fit(); ask();
  }
  function fit() {
    if (!set) return; const w = Math.min(set.w, Math.round(view.clientWidth * devicePixelRatio)), h = Math.round(w * set.h / set.w);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; at = -1; draw(); }
  }
  // The picture under the hand comes first, then its neighbours. Two at a time, so a fast hand never waits for a queue.
  function ask() {
    if (!set) return;
    let i = -1; for (let d = 0; d < 9 && i < 0; d++) for (const k of [want + d, want - d]) if (k >= 0 && k <= last() && !ready.has(k)) { i = k; break; }
    if (i < 0 || busy > 1) return; busy++;
    const from = set; ready.set(i, null);
    createImageBitmap(set.pics[i]).then(p => { busy--; if (from !== set) return p.close(); ready.set(i, p);
      for (const [k, q] of ready) if (q && Math.abs(k - want) > 11 && k !== at) { q.close(); ready.delete(k); }
      draw(); ask(); }, () => { busy--; ready.delete(i); });
    ask();
  }
  function draw() {
    if (!set) return; let k = -1; for (const [i, p] of ready) if (p && (k < 0 || Math.abs(i - want) < Math.abs(k - want))) k = i;
    if (k < 0 || k === at || (at >= 0 && Math.abs(k - want) >= Math.abs(at - want))) return;
    at = k; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(ready.get(k), 0, 0, canvas.width, canvas.height); box.classList.add('lit'); words(k);
  }
  function words(k) {
    const r = set.result[k], e = set.even[k], iv = ((600 + 3 * k) / 100).toFixed(2) + '%', win = r > 0;
    shown.textContent = iv;
    const how = e === 10100 ? 'That is right at the break-even price.' : win ? `People expect bigger swings, so the break-even price falls to ${usd(e)} and you gain ` : `People expect small swings, so the break-even price is ${usd(e)} and you lose `;
    const fix = document.createElement('b'); fix.textContent = 'The stock stays at $101.'; say.replaceChildren(fix, ' ' + how); if (e !== 10100) { const b = document.createElement('b'); b.className = win ? 'win' : 'loss'; b.textContent = usd(r); say.append(b, '.'); }
    input.setAttribute('aria-valuetext', `${iv}. ${say.textContent}`);
  }
  function go(v) { want = clamp(Math.round(v), 0, last()); input.value = want; box.style.setProperty('--at', want / last()); draw(); ask(); }
  function stop() { cancelAnimationFrame(glide); glide = 0; }
  function run(stops) {                                                 // [[place, ms], ...]
    stop(); let from = want, i = 0, t0 = 0;
    const step = t => { t0 ||= t; const [to, ms] = stops[i], x = clamp((t - t0) / ms, 0, 1); go(from + (to - from) * ease(x)); if (x === 1) { from = to; t0 = t; if (++i === stops.length) { glide = 0; return; } } glide = requestAnimationFrame(step); };
    glide = requestAnimationFrame(step);
  }
  const hand = () => { stop(); played = touched = true; box.classList.add('used'); };

  input.addEventListener('input', () => { const v = +input.value; hand(); go(v); });
  input.addEventListener('pointerdown', stop);
  input.addEventListener('keydown', e => { const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 25, PageDown: -25 }[e.key]; if (d) { e.preventDefault(); hand(); go(want + d); } });

  // On the picture: the break-even point follows the hand. Anywhere else, to the right or up means bigger swings.
  let hold = null;
  const spot = e => { const r = view.getBoundingClientRect(), s = set.w / r.width; return [(e.clientX - r.left) * s, (e.clientY - r.top) * s, s]; };
  const onEven = ([x, y, s]) => { const m = set.mark[want]; return Math.hypot(x - set.ring[want], y - set.zero) < 30 * s || (x > m[0] && x < m[0] + m[2] && y > m[1] && y < m[1] + m[3]); };
  const place = x => { const a = set.ring; let i = 0; while (i < last() && a[i + 1] > x) i++; return i >= last() ? last() : i + clamp((a[i] - x) / (a[i] - a[i + 1]), 0, 1); };
  view.addEventListener('pointerdown', e => { if (e.button || !set) return; stop(); const p = spot(e); hold = { id: e.pointerId, p, from: want, even: onEven(p), axis: '', mouse: e.pointerType === 'mouse' }; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', e => {
    if (!set) return; if (!hold) { if (e.pointerType === 'mouse') view.classList.toggle('even', onEven(spot(e))); return; }
    if (e.pointerId !== hold.id) return;
    const p = spot(e), dx = p[0] - hold.p[0], dy = p[1] - hold.p[1];
    if (!hold.axis) { if (Math.hypot(dx, dy) < 5 * p[2]) return; hold.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'; hold.p = p; hand(); view.classList.add('held'); return; }
    let v, pull = 0;
    if (hold.axis === 'y') v = hold.from - dy / (set.dot[0] - set.dot[1]) * last();
    else if (hold.even) { const x = set.ring[hold.from] + dx; v = place(x); pull = Math.max(0, x - set.ring[0]) + Math.min(0, x - set.ring[last()]); }
    else v = hold.from + dx / (set.w * .42) * last();
    if (!pull && hold.axis === 'x') { const o = v < 0 ? v : Math.max(0, v - last()); pull = o / last() * set.w * .42; }
    over = Math.sign(pull) * 14 * (1 - Math.exp(-Math.abs(pull) / p[2] / 60)); canvas.style.transform = over ? `translateX(${over.toFixed(1)}px)` : ''; go(v);
  });
  const end = e => { if (!hold || e.pointerId !== hold.id) return; const click = !hold.axis && e.type === 'pointerup'; hold = null; view.classList.remove('held'); canvas.style.transform = '';
    if (click) { hand(); const to = want > last() / 2 ? 0 : last(); still.matches ? go(to) : run([[to, 1100]]); } };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);

  const show = new IntersectionObserver(a => { if (!a.some(e => e.isIntersecting && e.intersectionRatio > .7)) return; if (!set) { setTimeout(() => { show.unobserve(view); show.observe(view); }, 300); return; }
    show.disconnect(); if (played) return; played = true; if (still.matches) return box.classList.add('wait');
    setTimeout(() => { if (touched || hold) return; run([[0, 300], [last(), 2400], [last(), 900], [0, 2000], [0, 1]]); setTimeout(() => box.classList.add('wait'), 5700); }, 350); }, { threshold: [.72] });
  new ResizeObserver(fit).observe(view); addEventListener('resize', () => load().catch(() => 0));
  return load().then(() => { box.classList.add('on'); show.observe(view); });
}
