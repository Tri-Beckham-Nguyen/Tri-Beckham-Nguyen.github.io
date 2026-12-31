/* Shared by the scroll scenes: easing by elapsed time, work cut into short pieces, and a watch on frame times.
   watch(): given the time of each drawn frame, lowers the drawing resolution when frames run long, and says so when even the lowest does not hold. */
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
/* moves v towards goal: settles in about 3 tau, never faster than cap a second */
export const ease = (v, goal, dt, tau = 70, cap = Infinity) => { const d = (goal - v) * (1 - Math.exp(-dt / tau)), m = cap * dt / 1000; return v + Math.max(-m, Math.min(m, d)); };
/* a renderer whose waiting for its programs always ends: three.js asks every material for its program until that is ready, and if the material or the whole renderer was thrown away meanwhile it throws and the promise never settles. Here a material without a program counts as done; the caller then looks whether its view was closed */
export const steady = (r) => { r.compileAsync = (s, cam, target = null) => { const left = r.compile(s, cam, target); return new Promise((done) => { const look = () => { for (const m of [...left]) { const p = r.properties.get(m).currentProgram; if (!p || !p.program || p.isReady()) left.delete(m); } if (left.size) setTimeout(look, 10); else done(s); }; if (r.extensions.get('KHR_parallel_shader_compile') !== null) look(); else setTimeout(look, 10); }); }; return r; };
export const nextFrame = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 120); });
/* let the page breathe: returns a function to await inside a long loop; it gives the page a frame once 7 ms are used */
export const breather = (ms = 7) => { let t = performance.now(); return async () => { if (performance.now() - t < ms) return; await nextFrame(); t = performance.now(); }; };
/* a smooth curve through keys [place, a, b, c...]: no stop at a key unless two neighbours are equal, and no overshoot */
export function curve(K) {
  const n = K.length, m = K[0].length - 1, T = K.map(() => new Array(m).fill(0));
  for (let c = 0; c < m; c++) { const d = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][c + 1] - K[i][c + 1]) / (K[i + 1][0] - K[i][0]));
    for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) continue; const a = K[i][0] - K[i - 1][0], b = K[i + 1][0] - K[i][0]; T[i][c] = 3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); } }
  return (p) => { if (p <= K[0][0]) return K[0].slice(1); if (p >= K[n - 1][0]) return K[n - 1].slice(1); let i = 0; while (p > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (p - K[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return T[i].map((_, c) => (2 * t3 - 3 * t2 + 1) * K[i][c + 1] + (t3 - 2 * t2 + t) * h * T[i][c] + (3 * t2 - 2 * t3) * K[i + 1][c + 1] + (t3 - t2) * h * T[i + 1][c]); };
}
export function watch({ top, set, give }) {
  const low = Math.min(0.75, top); let ratio = top, last = 0, buf = [], bad = 0;
  return { get ratio() { return ratio; }, rest() { last = 0; }, frame(t) {
    const d = last ? t - last : 0; last = t; if (d <= 0 || d > 250) return;                       // a page in the background is slowed by the browser: not counted
    buf.push(d); if (buf.length < 40) return; const s = buf.slice().sort((a, b) => a - b), mid = s[20]; buf = [];
    if (mid < 21) { bad = 0; return; } if (ratio > low) { ratio = Math.max(low, ratio * 0.8); set(ratio); } else if (mid > 45 && ++bad >= 3 && give) give(); } };
}
