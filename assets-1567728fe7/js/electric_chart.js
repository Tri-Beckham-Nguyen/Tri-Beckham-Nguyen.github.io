/* One small SVG chart for all electric drive studies: axes, lines, bands, dots, limits and one marker. Uses the site's helpers and colours. */
import { el, nf, ticks } from './study.js';
export const el2 = el;
export function plot(s, o) {
  const w = s.clientWidth, h = s.clientHeight; if (!w || !h) return null;
  const L = o.left || 48, R = o.right || 14, T = o.title ? 28 : 10, B = o.xl ? 42 : 24, [xa, xb] = o.x, [ya, yb] = o.y;
  const X = (v) => L + (v - xa) / (xb - xa) * (w - L - R), Y = (v) => h - B - (v - ya) / (yb - ya) * (h - T - B), put = (n, a, t) => { const e = el(n, a, t); s.append(e); return e; };
  s.replaceChildren(); s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  for (const v of o.yt || ticks(ya, yb, 5)) { put('line', { class: v === 0 ? 'z' : 'g', x1: L, x2: w - R, y1: Y(v), y2: Y(v) }); put('text', { x: L - 7, y: Y(v) + 4, 'text-anchor': 'end' }, nf(v, o.yd || 0)); }
  const xt = o.xt || ticks(xa, xb, w < 420 ? 4 : 7); xt.forEach((v) => { const at = X(v), n = Array.isArray(o.names) ? o.names[xt.indexOf(v)] : nf(v, o.xd || 0); put('text', { x: at, y: h - B + 18, 'text-anchor': at > w - R - 14 ? 'end' : at < L + 6 && !o.names ? 'start' : 'middle' }, n); });
  if (o.title) put('text', { x: 0, y: 13, class: 'ti' }, o.title);
  if (o.xl) put('text', { x: (L + w - R) / 2, y: h - 4, 'text-anchor': 'middle' }, o.xl);
  const d = (p) => { let on = false, q = ''; for (const [x, y] of p) { if (y === null || Number.isNaN(y)) { on = false; continue; } q += (on ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); on = true; } return q; };
  for (const b of o.bands || []) put('rect', { class: 'electric-band', x: X(b.x ? b.x[0] : xa), width: Math.max(0, X(b.x ? b.x[1] : xb) - X(b.x ? b.x[0] : xa)), y: Y(b.y[1]), height: Y(b.y[0]) - Y(b.y[1]) });
  for (const l of o.lines || []) put('path', { class: 'electric-l ' + (l.c || 'n') + (l.thin ? ' thin' : '') + (l.dash ? ' dash' : ''), d: d(l.p) });
  for (const l of o.limits || []) { put('line', { class: 'electric-lim', x1: L, x2: w - R, y1: Y(l.y), y2: Y(l.y) }); put('text', { class: 'electric-limt', x: l.at === 'left' ? L + 5 : w - R - 3, y: Y(l.y) + (l.below ? 16 : -6), 'text-anchor': l.at === 'left' ? 'start' : 'end' }, l.t); }
  for (const c of o.dots || []) for (const [x, y] of c.p) if (y !== null) put('circle', { class: 'electric-d ' + (c.c || 'n') + (c.open ? ' open' : ''), cx: X(x), cy: Y(y), r: c.r || 4 });
  if (o.at !== undefined) put('line', { class: 'electric-at', x1: X(o.at), x2: X(o.at), y1: T, y2: h - B });
  for (const c of o.now || []) if (c.y !== null) put('circle', { class: 'electric-d now ' + (c.c || 'n'), cx: X(o.at), cy: Y(c.y), r: 6 });
  for (const t of o.tags || []) put('text', { class: 'electric-tag ' + (t.c || ''), x: X(t.x) + (t.dx || 0), y: Y(t.y) + (t.dy || 0), 'text-anchor': t.a || 'start' }, t.t);
  return { X, Y, L, R, T, B, w, h, back: (px) => xa + (px - L) / (w - L - R) * (xb - xa), put };
}
/* drag or tap anywhere on a chart to move its marker */
export const drag = (s, inv, go) => { let on = false; const f = (e) => { const P = inv(); if (P) go(P.back(e.clientX - s.getBoundingClientRect().left)); }; s.addEventListener('pointerdown', (e) => { on = true; s.setPointerCapture(e.pointerId); f(e); }); s.addEventListener('pointermove', (e) => { if (on || e.pointerType === 'mouse') f(e); }); for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, () => { on = false; }); };
/* draw now and again whenever the element changes size */
export const fit = (e, f) => { new ResizeObserver(() => f()).observe(e); f(); };
/* rows of bars with a limit mark: [{n, v, t, c}] */
export function bars(box, rows, top, limit, on, unit = '') { box.replaceChildren(...rows.map((r, i) => { const d = document.createElement('div'); d.className = 'electric-row' + (i === on ? ' on' : ''); const n = document.createElement('span'), t = document.createElement('div'), b = document.createElement('i'), v = document.createElement('b'); n.textContent = r.n; b.style.width = Math.min(100, r.v / top * 100) + '%'; b.className = r.c || ''; t.append(b); if (limit) { const u = document.createElement('u'); u.style.left = limit / top * 100 + '%'; t.append(u); } v.textContent = (r.t || nf(r.v)) + unit; d.append(n, t, v); return d; })); }
/* a picture on a plain 2D canvas, sharp on every screen */
export const brush = (cv) => { const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (!w || !h) return null; if (cv.width !== Math.round(w * k)) cv.width = Math.round(w * k); if (cv.height !== Math.round(h * k)) cv.height = Math.round(h * k); const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h }; };
/* a loop that runs only while its box is on screen and switched on */
export const loop = (box, tick) => { let seen = false, want = true, raf = 0, last = 0; const step = (t) => { raf = 0; const dt = last ? Math.min(60, t - last) : 16; last = t; tick(dt); if (seen && want) raf = requestAnimationFrame(step); else last = 0; }, kick = () => { if (seen && want && !raf) raf = requestAnimationFrame(step); }; new IntersectionObserver((s) => { seen = s.at(-1).isIntersecting; kick(); }).observe(box); return { set: (v) => { want = v; kick(); } }; };
/* the sentences of a study, from the words part of its data file; a live number stands as {name} and is put in here */
export const words = (D) => (k, v = {}) => { if (!(k in D.words)) throw new Error('no text ' + k); return D.words[k].replace(/\{(\w+)\}/g, (m, n) => { if (!(n in v)) throw new Error('no number ' + n); return v[n]; }); };
