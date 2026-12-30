/* The start of the lap: the coloured line, flat and from above, stands there as soon as the data have come and until the 3D view is ready; and work in short pieces that does not wait for frames a page is not given.
   A page in the background, or one drawn slowly, gets its frames late: the start waits for some 120 of them, 2 seconds on a quick machine and 16 in a background page. Once a frame came late, the next pieces only let the page answer in between, and every tenth asks for a frame again. */
import { nextFrame as framed } from './pace.js';
const port = new MessageChannel(), queue = []; port.port1.onmessage = () => queue.shift()(); const turn = () => new Promise((r) => { queue.push(r); port.port2.postMessage(0); });
let free = 0; export const nextFrame = async () => { if (free > 0) { free--; await turn(); return; } const t = performance.now(); await framed(); if (performance.now() - t > 40) free = 10; };
export const breather = (ms = 7) => { let t = performance.now(); return async () => { if (performance.now() - t < ms) return; await nextFrame(); t = performance.now(); }; };
/* x, y: metres east and north; color(i): the colour of a piece; gives back the function that takes the drawing away */
export function sketch(stage, x, y, color) {
  const cv = document.createElement('canvas'), n = x.length, lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; cv.className = 'lap-first'; cv.setAttribute('aria-hidden', 'true'); stage.querySelector('canvas').after(cv);
  for (let i = 0; i < n; i++) { lo[0] = Math.min(lo[0], x[i]); hi[0] = Math.max(hi[0], x[i]); lo[1] = Math.min(lo[1], y[i]); hi[1] = Math.max(hi[1], y[i]); }
  const W = stage.clientWidth, H = stage.clientHeight, k = Math.min(devicePixelRatio || 1, 2), g = cv.getContext('2d'), wide = hi[0] - lo[0], tall = hi[1] - lo[1], turned = (W > H) !== (wide > tall), a = turned ? tall : wide, b = turned ? wide : tall, q = Math.min(W * 0.86 / a, H * 0.78 / b); cv.width = Math.round(W * k); cv.height = Math.round(H * k); g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round';
  const at = (i) => { const u = x[i] - (lo[0] + hi[0]) / 2, v = y[i] - (lo[1] + hi[1]) / 2; return turned ? [W / 2 + v * q, H / 2 + u * q] : [W / 2 + u * q, H / 2 - v * q]; }, S = 6, piece = (i) => { const e = Math.min(n, i + S), p = at(i), r = at(e % n); g.beginPath(); g.moveTo(...p); for (let j = i + 1; j < e; j++) g.lineTo(...at(j)); g.lineTo(...r); };
  g.lineWidth = 11; g.strokeStyle = '#3a4450'; for (let i = 0; i < n; i += S) { piece(i); g.stroke(); } g.lineWidth = 7; for (let i = 0; i < n; i += S) { piece(i); g.strokeStyle = color(i); g.stroke(); }
  return () => { cv.classList.add('gone'); setTimeout(() => cv.remove(), 400); };
}
