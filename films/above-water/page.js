(() => {
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, $$ = (q, e = document) => [...e.querySelectorAll(q)];
// the two live seas
const box = document.getElementById('trade'), trade = mountTrade(box, window.seaTest || {}), part = mountApart(document.getElementById('apart'), { ...window.seaTest, wait: () => trade.info().state === 'loading' }); if (window.seaTest) { window.T = trade; window.A = part; }
const sound = seaSound(box, document.querySelector('.hear'));
// the garden plays while it is on the screen
const g = document.querySelector('.garden video'); new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { if (!g.src) g.src = innerWidth < 761 ? g.dataset.small : g.dataset.large; if (!still) g.play().catch(() => {}); else g.controls = true; } else g.pause(); }), { threshold: .3 }).observe(g);
// the sounds, one by one: each button plays its moment of the film with only its own sound
let now = null; const stop = () => { if (!now) return; const { b, m } = now; now = null; m.pause(); b.classList.remove('on'); b.style.setProperty('--p', 0); };
$$('.sound').forEach(b => { const m = b.querySelector('video'); b.addEventListener('click', () => { const same = now && now.b === b; stop(); if (same) return; sound.off(); film.pause(); now = { b, m }; b.classList.add('on'); m.currentTime = 0; m.play().catch(() => { if (now && now.b === b) stop(); }); const tick = () => { if (!now || now.b !== b) return; b.style.setProperty('--p', m.duration ? Math.min(1, m.currentTime / m.duration) : 0); requestAnimationFrame(tick); }; tick(); }); m.addEventListener('ended', () => { if (now && now.b === b) stop(); }); });
const film = document.querySelector('.film video'); film.addEventListener('play', () => { stop(); sound.off(); }); document.querySelector('.hear').addEventListener('click', () => { stop(); film.pause(); });
})();
