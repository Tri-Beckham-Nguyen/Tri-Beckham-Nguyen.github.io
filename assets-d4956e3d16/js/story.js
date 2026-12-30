/* A project told on a scroll track with its own photos, drawings and logged data (28 Dec 2026). Same place and type as the model scenes.
   Scroll position is the only state, eased by elapsed time. Runs at every window width: words beside the picture, or below it in a narrow window.
   Without this file, with reduced motion and in print, the chapters are a plain page. The wheel is never held. */
import { Reel } from './reel.js'; import { ease } from './pace.js';
const sec = document.querySelector('.mech.story'), root = document.documentElement;
const room = matchMedia('(max-width: 759px), (min-height: 480px)'), small = matchMedia('(max-width: 899px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg', s = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const clamp = (v) => Math.min(1, Math.max(0, v)), li = [...sec.querySelectorAll('.mch li')], share = li.map((e) => +(e.dataset.len || 1)), sum = share.reduce((a, b) => a + b, 0);
let chart = null, on = false, queued = false;
/* frames made from a real model or a real run: fetched when the chapter before comes up, drawn at the scroll position */
const seqs = li.map((e) => { const im = e.querySelector('img[data-n]'); if (!im) return null; const c = document.createElement('canvas'), lo = +im.dataset.from, hi = +im.dataset.to; c.setAttribute('role', 'img'); c.setAttribute('aria-label', im.alt); c.width = 1600; c.height = 900;
  return { im, c, hi: hi - lo, asked: false, reel: new Reel({ n: hi - lo + 1, canvas: c, url: (k) => new URL(`${im.dataset.src}${String(lo + k).padStart(2, '0')}.webp`, location.href).href, width: () => (small.matches ? 1100 : 0), wake: () => ask() }) }; });
const play = (q, u, dt) => { if (!q.asked) { q.asked = true; q.reel.fetchAll(); } const more = q.reel.step(u * q.hi, dt, 0); if (q.reel.drawn >= 0 && !q.c.isConnected) { q.im.after(q.c); q.im.hidden = true; } return more; };

/* the log: what the coils gave while the rotor stood and while it turned. Drawn up to the point the scroll has reached. */
async function log(box) {
  const D = await fetch(new URL('../data/windturbine/coil_voltage.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('log ' + r.status); return r.json(); });
  const read = box.querySelector('.log-read'), host = box.querySelector('.log-plot'), T = D.channels[0].t_s, end = 143; let W = 0, X, clip, hair, at = 1, own = false;
  const nf = (v) => (v < 0 ? '−' : '') + Math.abs(Math.round(v));
  const draw = () => { W = Math.max(300, host.clientWidth); const sm = W < 560, l = 46, r = 10, ph = sm ? 130 : Math.max(120, Math.min(210, (innerHeight - 330) / 2)), gap = 34, H = 22 + 2 * ph + gap + 34;
    X = (t) => l + t / end * (W - l - r); const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Voltage of two generator coils over 143 seconds, between about 100 and minus 690 microvolts. Both signals spread out in the three periods when the rotor was spinning.' }), g = clip = s('svg', { x: 0, y: 0, width: W, height: H, overflow: 'hidden' });   // an inner drawing cut at its own edge: a clip path here held the page for 0.3 s
    D.channels.forEach((c, k) => { const top = 22 + k * (ph + gap), Y = (v) => top + (120 - v) / 830 * ph;
      for (const [a, b] of D.spinning_s) svg.append(s('rect', { class: 'spin', x: X(a), width: X(b) - X(a), y: top, height: ph }));
      for (const v of [0, -200, -400, -600]) svg.append(s('line', { class: 'gl', x1: l, x2: W - r, y1: Y(v), y2: Y(v) }), s('text', { x: l - 7, y: Y(v) + 4, 'text-anchor': 'end' }, nf(v)));
      svg.append(s('text', { class: 'pt', x: l, y: top - 7 }, `Coil ${k + 1}, microvolts`)); if (!k) { const [a, b] = D.spinning_s[1]; svg.append(s('text', { x: X((a + b) / 2), y: top + 14, 'text-anchor': 'middle' }, sm ? 'spinning' : 'rotor spinning')); }
      const p = (q) => c.t_s.map((t, i) => X(t).toFixed(1) + ' ' + Y(q[i]).toFixed(1)); g.append(s('path', { class: 'raw', d: 'M' + p(c.high_uV).join('L') + 'L' + p(c.low_uV).reverse().join('L') + 'Z' }), s('path', { class: 'sm', d: 'M' + p(c.smooth_uV).join('L') })); });
    for (let t = 0; t <= 140; t += sm ? 40 : 20) svg.append(s('text', { x: X(t), y: H - 18, 'text-anchor': 'middle' }, t)); svg.append(s('text', { x: (l + W - r) / 2, y: H - 3, 'text-anchor': 'middle' }, 'Time, seconds'));
    hair = s('line', { class: 'hair', y1: 22, y2: 22 + 2 * ph + gap }); svg.append(g, hair); host.replaceChildren(svg); set(at); };
  const set = (u) => { at = u; const t = u * end; const x = Math.round(X(t)); clip.setAttribute('width', x); hair.setAttribute('x1', x); hair.setAttribute('x2', x); let i = T.findIndex((q) => q >= t); if (i < 0) i = T.length - 1; const spin = D.spinning_s.some(([a, b]) => T[i] >= a && T[i] <= b);
    read.textContent = `${T[i].toFixed(1)} s · rotor ${spin ? 'spinning' : 'still'} · smoothed: coil 1 ${nf(D.channels[0].smooth_uV[i])} µV, coil 2 ${nf(D.channels[1].smooth_uV[i])} µV`; };
  draw(); box.classList.add('live'); new ResizeObserver(() => { if (host.clientWidth && Math.max(300, host.clientWidth) !== W) draw(); }).observe(host);
  host.tabIndex = 0; host.setAttribute('role', 'group'); host.setAttribute('aria-label', 'Logged voltage. Left and right arrow keys move through the log.');
  /* a reader can move along the log by hand; the next scroll takes it back */
  const hand = (e) => { const b = host.getBoundingClientRect(); own = true; set(clamp(((e.clientX - b.left) / b.width * W - X(0)) / (X(end) - X(0)))); };
  host.addEventListener('pointerdown', hand); host.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' ? e.buttons : true) hand(e); });
  host.addEventListener('keydown', (e) => { const d = { ArrowRight: 0.01, ArrowLeft: -0.01 }[e.key]; if (d) { e.preventDefault(); own = true; set(clamp(at + d)); } });
  return { scroll(u) { own = false; set(u); }, get own() { return own; } };
}

let p = 0, last = 0;
const goalNow = () => { const r = sec.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) * sum; };
function paint(now) { queued = false; if (!on) return; const goal = goalNow(), dt = last ? Math.min(50, now - last) : 16; last = now; p = Math.abs(goal - p) < 0.0008 ? goal : ease(p, goal, dt, 65, 6); let a = 0; const low = small.matches;
  li.forEach((e, i) => { const u = p - a, n = share[i], first = i === 0, end = i === li.length - 1; a += n; const k = Math.min(first ? 1 : clamp((u + 0.14) / 0.28), end ? 1 : clamp((n + 0.14 - u) / 0.28));   // neighbours cross over a short stretch
    const im = e.querySelector('img'); if (im && u > -1.2) { im.loading = 'eager'; if (!im.ahead) { im.ahead = 1; im.decode().catch(() => {}); } }   // one chapter ahead, unpacked before it is shown. No slow zoom: it held the page for 0.3 s at the first scroll
    if (k > 0 || e.k !== 0) { e.k = k; e.style.setProperty('--o', (k * k * (3 - 2 * k)).toFixed(3)); e.style.setProperty('--w', clamp(2 * k - 1).toFixed(3)); e.classList.toggle('on', k > 0); e.inert = k < 0.5;
      if (low && k > 0) { const over = Math.max(0, e.scrollHeight - e.clientHeight + 10); e.style.setProperty('--up', (-(e.over = Math.max(e.over || 0, over)) * clamp((u / n - 0.2) / 0.55)).toFixed(1) + 'px'); } }
    if (seqs[i]) { if (u > -1 && u < n + 1) play(seqs[i], clamp(u / (n * 0.86)), dt); else if (u < -2 || u > n + 2) seqs[i].reel.free(); }
    if (chart && e.dataset.ch === 'log' && k > 0) chart.scroll(clamp((u - 0.1) / (n - 0.45))); });
  if (p !== goal) ask(); else last = 0; }
const ask = () => { if (!queued && on) { queued = true; requestAnimationFrame(paint); } };
let live = null;   // the log chart, once loaded
const mode = () => { const v = room.matches && !calm.matches && !root.dataset.print; for (const e of li) { e.over = 0; e.k = null; e.style.removeProperty('--up'); }
  if (v !== on) { on = v; chart = on ? live : null; root.classList.toggle('story-on', on); if (!on) li.forEach((e, i) => { e.inert = false; const q = seqs[i]; if (q) { q.c.remove(); q.im.hidden = false; q.reel.free(); } }); } if (on) { p = goalNow(); ask(); } };
sec.style.setProperty('--track', Math.round(sum * 90 + 100) + 'vh'); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', mode);
for (const mq of [room, small, calm]) mq.addEventListener('change', () => { for (const q of seqs) if (q) q.reel.free(); mode(); });
addEventListener('beforeprint', () => { root.dataset.print = '1'; mode(); }); addEventListener('afterprint', () => { delete root.dataset.print; mode(); }); mode();
window.__story = { get p() { return p; }, sum };
const box = sec.querySelector('.log'); if (box) log(box).then((c) => { live = c; chart = on ? c : null; ask(); }).catch((e) => { console.error(e); box.querySelector('details').open = true; });
