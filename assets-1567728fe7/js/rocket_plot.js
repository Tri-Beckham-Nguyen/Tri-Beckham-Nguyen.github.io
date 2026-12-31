/* One line chart for all rocket studies: axes, lines, limits, a hand the visitor drags, and a slider tied to it. Drawn again when its size changes. */
import { el, nf, ticks } from './study.js';
export const at = (P, x) => { if (x <= P[0][0]) return P[0][1]; const n = P.length - 1; if (x >= P[n][0]) return P[n][1]; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (P[m][0] <= x) a = m; else b = m; } const [p, q] = [P[a], P[b]]; return q[0] === p[0] ? q[1] : p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); };
/* o: x [from, to], y [from, to], xl, yl (axis words), xf, yf (number to text), nx, ny (about how many ticks), draw(c), hand(c, x), slider, step, say(x) (words of the slider), move(x) */
export function plot(svg, o) {
  let c = null, v = o.at ?? o.x[0]; const box = o.slider && o.slider.closest('label'), out = box && box.querySelector('span:last-child');
  const clamp = (x) => Math.min(o.x[1], Math.max(o.x[0], x));
  const draw = () => { const w = svg.clientWidth, h = svg.clientHeight; if (!w || !h) return; const L = o.left ?? 46, R = o.right ?? 14, T = 26, B = 40, X = (x) => L + (x - o.x[0]) / (o.x[1] - o.x[0]) * (w - L - R), Y = (y) => h - B - (y - o.y[0]) / (o.y[1] - o.y[0]) * (h - T - B), xf = o.xf || ((n) => nf(n)), yf = o.yf || ((n) => nf(n));
    svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); const add = (...e) => { svg.append(...e); return e[0]; };
    c = { w, h, L, R, T, B, X, Y, svg, add, el, line: (P, cls, col) => add(el('path', { class: 'rz-l ' + (cls || ''), d: P.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(''), ...(col ? { style: 'stroke:' + col } : {}) })), text: (x, y, t, a = {}) => add(el('text', { x, y, ...a }, t)), level: (y, t, cls = 'lim', a = {}) => { add(el('line', { class: cls, x1: L, x2: w - R, y1: Y(y), y2: Y(y) })); if (t) add(el('text', { class: 'tl ' + cls + '-t', x: w - R - 2, y: Y(y) - 6, 'text-anchor': 'end', ...a }, t)); } };
    for (const y of ticks(o.y[0], o.y[1], o.ny || 5)) add(el('line', { class: y === o.y[0] ? 'z' : 'g', x1: L, x2: w - R, y1: Y(y), y2: Y(y) }), el('text', { x: L - 7, y: Y(y) + 4, 'text-anchor': 'end' }, yf(y)));
    for (const x of ticks(o.x[0], o.x[1], w < 420 ? Math.min(4, o.nx || 6) : o.nx || 6)) add(el('text', { x: X(x), y: h - B + 17, 'text-anchor': 'middle' }, xf(x)));
    add(el('text', { x: 0, y: 12 }, o.yl), el('text', { x: w - R, y: h - 4, 'text-anchor': 'end' }, o.xl));
    o.draw(c); c.g = add(el('g', { 'pointer-events': 'none' })); mark(); };
  const mark = () => { if (!c) return; c.g.replaceChildren(); if (o.hand) { c.g.append(el('line', { class: 'hd', x1: c.X(v), x2: c.X(v), y1: c.T, y2: c.h - c.B })); o.hand({ ...c, add: (...e) => c.g.append(...e) }, v); } };
  const set = (x, tell = true) => { v = clamp(x); if (o.slider) { o.slider.value = v; const s = o.say(v); o.slider.setAttribute('aria-valuetext', s); out.textContent = s; } mark(); if (tell && o.move) o.move(v); };
  if (o.slider) { Object.assign(o.slider, { min: o.x[0], max: o.x[1], step: o.step || (o.x[1] - o.x[0]) / 400 }); o.slider.addEventListener('input', () => { if (o.touch) o.touch(); set(+o.slider.value); }); }
  if (o.hand) { let on = false; const go = (e) => { const r = svg.getBoundingClientRect(); if (o.touch) o.touch(); set(o.x[0] + (e.clientX - r.left - c.L) / (c.w - c.L - c.R) * (o.x[1] - o.x[0])); }; svg.addEventListener('pointerdown', (e) => { if (!c) return; on = true; svg.setPointerCapture(e.pointerId); go(e); }); svg.addEventListener('pointermove', (e) => { if (on) go(e); }); for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, () => { on = false; }); }
  new ResizeObserver(draw).observe(svg); draw(); set(v, false); return { draw, set, get v() { return v; } };
}
export const dot = (c, x, y, col, r = 5) => c.add(el('circle', { cx: c.X(x), cy: c.Y(y), r, fill: col, stroke: '#0b0d10', 'stroke-width': 2 }));
/* the study's texts by key; {$name} in a text is a value known only while the page runs */
export const texts = (D) => (k, o = {}) => { if (D.words[k] === undefined) throw new Error('no text ' + k); return D.words[k].replace(/\{\$(\w+)\}/g, (_, n) => o[n]); };
/* the light of every solid part: same as the V10 rod's */
export const LIT = 'vec3 lit(vec3 b, vec3 n, vec3 e){ float k = 0.40 + 0.56 * clamp(dot(n, normalize(vec3(-0.35, 0.62, 0.7))), 0.0, 1.0) + 0.12 * abs(n.z); return b * k + 0.12 * pow(max(dot(n, normalize(e + vec3(-0.35, 0.75, 0.6))), 0.0), 30.0); }';
