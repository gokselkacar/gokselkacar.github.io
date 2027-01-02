import { thread } from './moth.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the pencil: loaded when it comes near, drawn only while it is on screen
const box = $('#turnit'), tell = $('.tell', box), sr = $('.sr', box), sw = $('.do .hear'), sws = $$('.hear');
const lines = { fall: n => [n < 4 ? '' : '', `Shaving ${n} of 4 falls on the paper.`], open: () => ['', 'The four shavings come together and open. They are the wings of a butterfly.'], perch: () => ['Push the pencil to start again', 'The butterfly lands on the freshly cut wood. Push the pencil to start again.'], again: () => ['', 'The butterfly flies away. The pencil is back in the sharpener.'] };
let piece = null, asked = null, ear = null, seen = false;
const say = (k, n) => { const [a, b] = lines[k](n); tell.textContent = a; sr.textContent = b; };
const start = () => asked ||= prepare();
async function prepare() {
  try {
    const [{ pencil }, { hearing }] = await Promise.all([import('./pencil/pencil.js'), import('./pencil/hear.js')]);
    ear = hearing(); piece = await pencil(box, { still, on: ear.event, say }); window.P = piece; box.classList.add('live');
    if (still) stills(); else if (seen) piece.go();
  } catch (e) { console.warn('The pencil could not start', e); sw.hidden = true; $('.say', box.closest('section')).textContent = 'Four shavings fall on the paper. They open as wings, and a butterfly lands on the freshly cut wood.'; box.classList.add('flat'); }
}
// without movement: one press, one finished picture
function stills() { let n = 0; const g = $('.grip', box); const next = () => { n = n % 5 + 1; if (n === 1) { if (piece.state().mode === 'perch') piece.seek('again'); tell.textContent = ''; } if (n < 5) { piece.seek('cut', [0, 5, 11, 17, 23][n] / 6 + .004); piece.seek('run', n < 4 ? 1.45 : 1.5); say('fall', n); } else { piece.seek('run', 12); say('perch'); } }; g.addEventListener('click', next); }
// it gets ready early, in small steps: when the visitor first moves, or when it is less than a window away
let near = false, moved = false; const early = () => { if (near && moved) start(); };
['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart'].forEach(n => addEventListener(n, () => { moved = true; early(); }, { once: true, passive: true }));
new IntersectionObserver(es => { near = es[0].isIntersecting; early(); }, { rootMargin: '2600px 0px' }).observe(box);
new IntersectionObserver(es => { if (es[0].isIntersecting) start(); }, { rootMargin: '500px 0px' }).observe(box);
new IntersectionObserver(es => { seen = es[0].isIntersecting && !document.hidden; if (!piece || still) return; seen ? piece.go() : piece.stop(); }, { threshold: .05 }).observe(box);
document.addEventListener('visibilitychange', () => { if (!piece || still) return; document.hidden ? piece.stop() : seen && piece.go(); });
// one sound for the page, with a switch at both pieces
let loud = false; sws.forEach(s => s.addEventListener('click', async () => { loud = !loud; sws.forEach(x => { x.setAttribute('aria-pressed', loud); $('span', x).textContent = loud ? 'Sound is on' : 'Turn on the sound'; });
  const on = loud; moth.sound(on).catch(() => {}); await start(); if (!ear) return; try { await ear.toggle(on); } catch { sw.hidden = true; } }));

// clips play while they are on screen
const see = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting && !still) v.play().catch(() => {}); else v.pause(); }), { threshold: .3 });
$$('video[data-play]').forEach(v => see.observe(v));

// the thread: it waits with loading until the pencil is ready
const moth = thread($('.pull'), { still, when: () => Promise.race([asked, new Promise(r => setTimeout(r, 6000))]) }); window.M = moth;

// from shape to sunlight: two edges follow the hand
const peel = $('.peel'), steps = $$('.steps button'); let at = 2, goal = 2, run = 0, toured = false, held = false;
const put = () => { peel.style.setProperty('--a', Math.min(1, Math.max(0, at)) * 100 + '%'); peel.style.setProperty('--b', Math.min(1, Math.max(0, at - 1)) * 100 + '%'); steps.forEach((b, i) => b.setAttribute('aria-pressed', i === Math.round(at))); };
const glide = () => { run = 0; const d = goal - at; at = Math.abs(d) < .002 || still ? goal : at + d * .11; put(); if (at !== goal) run = requestAnimationFrame(glide); };
const aim = v => { goal = v; if (!run) run = requestAnimationFrame(glide); };
steps.forEach((b, i) => b.addEventListener('click', () => aim(i)));
const hand = e => { const r = peel.getBoundingClientRect(); aim(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 2); };
peel.addEventListener('pointerdown', e => { held = true; peel.setPointerCapture(e.pointerId); hand(e); });
peel.addEventListener('pointermove', e => { if (held || e.pointerType === 'mouse') hand(e); });
['pointerup', 'pointercancel'].forEach(n => peel.addEventListener(n, () => { held = false; }));
if (!still) { at = goal = 0; put(); new IntersectionObserver(es => { if (!es[0].isIntersecting || toured) return; toured = true; setTimeout(() => { if (goal === 0) aim(1); }, 700); setTimeout(() => { if (goal === 1) aim(2); }, 2300); }, { threshold: .5 }).observe(peel); } else put();

// first and final ending in one frame
const ends = $('.ends'), ev = $$('video', ends), eb = $$('.pick button', ends); let which = 1, endsOn = false;
const show = k => { which = k; ev.forEach((v, i) => { v.hidden = i !== k; if (i === k && endsOn && !still) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); }); eb.forEach((b, i) => b.setAttribute('aria-pressed', i === k)); };
eb.forEach((b, i) => b.addEventListener('click', () => show(i)));
new IntersectionObserver(es => { endsOn = es[0].isIntersecting; if (endsOn) ev.forEach(v => { v.preload = 'auto'; }); show(which); }, { threshold: .3 }).observe($('.screen', ends));

// the sounds, one by one
let now = null; const hush = () => { if (!now) return; const { b, v } = now; now = null; v.pause(); b.classList.remove('on'); b.style.setProperty('--p', 0); };
$$('.sound').forEach(b => { const v = $('video', b); b.addEventListener('click', () => { const same = now && now.b === b; hush(); if (same) return; now = { b, v }; b.classList.add('on'); v.currentTime = 0; v.play().catch(hush); const f = () => { if (!now || now.b !== b) return; b.style.setProperty('--p', v.duration ? v.currentTime / v.duration : 0); requestAnimationFrame(f); }; f(); }); v.addEventListener('ended', () => { if (now && now.b === b) hush(); }); });
