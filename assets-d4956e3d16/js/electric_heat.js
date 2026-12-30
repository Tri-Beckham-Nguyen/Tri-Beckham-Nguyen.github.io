/* Why 10 seconds: the winding's calculated temperature over the time at 200 N m, every stored point. The scroll carries the marker from 0 to 10 s; a pointer or the arrow keys then set it anywhere up to 40 s.
   The same number colours the winding in electric.js. With no 3D the chart stands by itself. */
import { clamp01 } from './pace.js';
const box = document.querySelector('.ht'), svg = box.querySelector('svg'), out = box.querySelector('.ht-v'), NS = 'http://www.w3.org/2000/svg', el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t !== undefined) e.textContent = t; return e; };
const D = await (await fetch(new URL('../data/electric/winding.json', import.meta.url))).json(), T = D.t_s, C = D.winding_C, END = T.at(-1), LO = 80, HI = 200, L = 46, R = 10, TOP = 12, B = 24;
/* one warm ramp, dark to light, over the range the chart shows */
const RAMP = [[95, 0x5a2432], [125, 0xa83a35], [150, 0xe0662f], [180, 0xffb347], [200, 0xffe6a3]].map(([c, x]) => [c, [x >> 16 & 255, x >> 8 & 255, x & 255]]);
const shade = (c) => { let i = 1; while (i < RAMP.length - 1 && c > RAMP[i][0]) i++; const [a, u] = RAMP[i - 1], [b, v] = RAMP[i], k = clamp01((c - a) / (b - a)); return u.map((q, n) => q + (v[n] - q) * k); };
const at = (t) => { let i = Math.min(T.length - 2, Math.max(0, T.findIndex((q) => q > t) - 1)); if (t >= END) i = T.length - 2; return C[i] + (C[i + 1] - C[i]) * (t - T[i]) / (T[i + 1] - T[i]); };
let now = 10, own = false, mark = null;
export const heat = { onchange: null, colour(c) { const [r, g, b] = shade(at(now)); return c.setRGB(r / 255, g / 255, b / 255, 'srgb'); }, scroll(k) { if (own) return; const t = 10 * k; if (Math.abs(t - now) < 0.001) return; now = t; tell(); } };
const tell = () => { const c = at(now); if (mark) mark(now, c); out.innerHTML = `<b>${now.toFixed(1)} s</b> <b>${Math.round(c)} °C</b>`; svg.setAttribute('aria-valuenow', now.toFixed(1)); svg.setAttribute('aria-valuetext', `${now.toFixed(1)} seconds, ${Math.round(c)} degrees Celsius`); };
const draw = () => { const W = svg.clientWidth, H = svg.clientHeight; if (!W) return; const X = (t) => L + t / END * (W - L - R), Y = (c) => TOP + (HI - c) / (HI - LO) * (H - TOP - B); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();
  for (const c of [100, 140, 180]) svg.append(el('line', { class: c === 180 ? 'lim' : 'g', x1: L, x2: W - R, y1: Y(c), y2: Y(c) }), el('text', { x: L - 8, y: Y(c) + 4, 'text-anchor': 'end' }, `${c}`)); svg.append(el('text', { class: 'lt', x: W - R, y: Y(180) + 16, 'text-anchor': 'end' }, 'Limit 180 °C'));
  for (const t of [0, 10, 20, 30, 40]) svg.append(el('text', { x: X(t), y: H - 6, 'text-anchor': t === 40 ? 'end' : 'middle' }, t === 40 ? '40 s' : t));
  for (let i = 0; i < T.length - 1; i += 2) { const k = [i, i + 1, i + 2].filter((q) => q < T.length); svg.append(el('path', { class: 'c', stroke: `rgb(${shade(C[k[1]]).map(Math.round)})`, d: k.map((q, n) => (n ? 'L' : 'M') + X(T[q]).toFixed(1) + ' ' + Y(C[q]).toFixed(1)).join('') })); }      // pieces of one colour: a gradient along the line stops Chromium for a third of a second when it is first drawn
  const h = el('line', { class: 'h', y1: TOP, y2: H - B }), d = el('circle', { class: 'd', r: 6 }); svg.append(h, d);
  mark = (t, c) => { h.setAttribute('x1', X(t)); h.setAttribute('x2', X(t)); d.setAttribute('cx', X(t)); d.setAttribute('cy', Y(c)); }; svg.at = (x) => Math.min(END, Math.max(0, (x - L) / (W - L - R) * END)); tell(); };
const set = (t) => { own = true; now = Math.min(END, Math.max(0, t)); tell(); heat.onchange?.(); };
const pick = (e) => set(svg.at(e.clientX - svg.getBoundingClientRect().left)); svg.addEventListener('pointerdown', (e) => { if (e.button) return; svg.setPointerCapture(e.pointerId); pick(e); }); svg.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') pick(e); });
svg.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.5, ArrowDown: -0.5, ArrowRight: 0.5, ArrowUp: 0.5, PageDown: -5, PageUp: 5 }[e.key]; if (e.key === 'Home') set(0); else if (e.key === 'End') set(END); else if (k) set(now + k); else return; e.preventDefault(); });
box.classList.add('live'); draw(); new ResizeObserver(draw).observe(svg);
