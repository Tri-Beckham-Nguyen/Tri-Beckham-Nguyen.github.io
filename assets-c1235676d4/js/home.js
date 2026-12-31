/* Picture scenes on the home page and the V10 page. Scroll position gives a place in a pre-rendered sequence; the place is eased by elapsed
   time (about 0.15 s to settle, the same on any screen) and neighbouring pictures are blended (reel.js), so a wheel notch glides instead of jumping.
   Runs at every window width; the layout is in scroll.css and switches while the page is open. Reduced motion, no script and print get the plain page.
   The wheel is never held. */
import { Reel } from './reel.js'; import { clamp01 } from './pace.js';
const root = document.documentElement, room = matchMedia('(max-width: 759px), (min-height: 480px)'), calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 899px)');
const two = (i) => String(i).padStart(2, '0'); let on = false, queued = false, last = 0;
const ask = () => { if (!queued && on) { queued = true; requestAnimationFrame(paint); } };
const list = [...document.querySelectorAll('.hs[data-kind="seq"]')].map((el) => { const d = el.dataset, hold = +(d.hold || 0), n = +d.n + hold;
  return { el, n, st: [...el.querySelectorAll('.sts li')], text: el.querySelector('.hs-t'), pane: el.querySelector('.hs-p'), now: -2,
    reel: new Reel({ n, canvas: el.querySelector('.hs-p canvas'), url: (i) => new URL(`${d.src}${two(i < hold ? d.lead : i - hold)}.webp`, location.href).href, width: () => (small.matches ? 1100 : 0), wake: ask }), get drawn() { return this.reel.drawn; } }; });
function paint(now) {
  queued = false; if (!on) return; const dt = last ? Math.min(50, now - last) : 16; last = now; let more = false;
  for (const s of list) {
    if (!s.pane.offsetHeight) { s.reel.free(); continue; }   // the live model has taken this scene's place
    const r = s.el.getBoundingClientRect(), span = r.height - innerHeight; if (r.top > innerHeight * 3 || r.bottom < -innerHeight * 2) { s.reel.free(); continue; }
    const lead = s.st.length ? 0 : innerHeight * 0.35, goal = clamp01((-r.top + lead) / (span + lead)) * (s.n - 1);   // a scene with steps starts at rest, so its first step can be read
    if (r.top > innerHeight * 1.2 || r.bottom < 0) { s.reel.near(goal); continue; }   // near, not on show: made ready
    if (s.reel.step(goal, dt)) more = true; if (s.reel.drawn >= 0) s.el.classList.add('seq-ready');
    let j = -1; s.st.forEach((x, q) => { if (Math.round(s.reel.at) >= +x.dataset.at) j = q; }); if (j !== s.now) { s.now = j; s.st.forEach((x, q) => x.classList.toggle('on', q === j)); }
  }
  if (more) ask(); else last = 0;
}
/* narrow windows: the picture gives up height where the words under it would not fit */
const fit = () => { for (const s of list) { s.el.style.removeProperty('--mh'); s.el.style.removeProperty('--th'); if (on && small.matches && s.pane.offsetHeight) { const room = innerHeight - 52 - s.text.offsetHeight - 10; if (room < s.pane.offsetHeight) s.el.style.setProperty('--mh', Math.max(170, Math.round(room)) + 'px'); s.el.style.setProperty('--th', s.text.offsetHeight + 'px'); } } };
/* files are fetched well before their section */
const soon = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting && on) { soon.unobserve(e.target); list.find((x) => x.el === e.target).reel.fetchAll(); } }, { rootMargin: '150% 0px 250% 0px' });
const mode = (v) => { if (v === on) return; on = v; root.classList.toggle('home-on', on); for (const s of list) { if (on) soon.observe(s.el); else s.reel.free(); } fit(); dispatchEvent(new Event('homemode')); ask(); };
const judge = () => mode(room.matches && !calm.matches && 'createImageBitmap' in window && !root.dataset.print);
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { judge(); fit(); ask(); });
for (const mq of [room, calm, small]) mq.addEventListener('change', () => { for (const s of list) s.reel.free(); judge(); fit(); ask(); });
addEventListener('beforeprint', () => { root.dataset.print = '1'; judge(); }); addEventListener('afterprint', () => { delete root.dataset.print; judge(); });
judge(); if (document.fonts) document.fonts.ready.then(fit);
window.__home = { list };
