// Each part loads when it comes near.
const near = (el, margin, go) => { const o = new IntersectionObserver(a => { if (a.some(e => e.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: margin }); o.observe(el); };
const small = Math.min(screen.width, screen.height) < 700, rock = 'world/' + (small ? 'rock-s.jpg' : 'rock.jpg'), push = document.getElementById('push');
const idle = () => new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 600 }));
const loaded = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })), close = new Promise(r => near(push, '900px 0px', r));
(async () => {
  await Promise.race([loaded, close]);
  const [{ mount }, { sound }, parts] = await Promise.all([import('./world/push.js'), import('./world/sound.js'), import('./world/live.js')]), hear = document.querySelector('.hear');
  let first; const prepared = new Promise(r => { first = r; });
  mount(push, { rock: 'world/rock.jpg', rockSmall: 'world/rock-s.jpg', close, prepared: first }).then(api => { if (api) sound(push, hear, 'media/'); else hear.hidden = true; window.pushed = api || 'none'; });
  await prepared; for (const [id, name] of [['land', 'land'], ['tie', 'strings'], ['glass', 'candle']]) { await idle(); await parts[name](document.getElementById(id), rock).prep; }
})();

// The chart of the app, much further down.
const box = document.getElementById('chart'); near(box, '1400px 0px', () => import('./chart.js').then(m => m.chart(box)).catch(() => box.classList.add('off')));
