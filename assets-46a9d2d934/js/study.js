/* Shared by the two V10 study viewers: a 3D stage that draws only when something changes, the colours of the result fields, and small SVG helpers. */
import { clamp01, nextFrame, steady, watch } from './pace.js';
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, NS = 'http://www.w3.org/2000/svg';
export const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t !== undefined) e.textContent = t; return e; };
export const nf = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const press = (all, on) => all.forEach((x) => x.setAttribute('aria-pressed', String(x === on)));
export const json = async (u) => { const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
export const near = (e, margin = '600px') => new Promise((ok) => { const io = new IntersectionObserver((s) => { if (s.some((x) => x.isIntersecting)) { io.disconnect(); ok(); } }, { rootMargin: margin }); io.observe(e); });
export const nice = (span, n) => { const raw = span / n, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw - 1e-12); };
export const ticks = (a, b, n) => { const s = nice(b - a, n), o = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) o.push(+v.toFixed(9)); return o; };
/* the colours of the site's other result fields: one hue for size, two about a grey for sign */
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
export const SEQ = ['#33415a', '#2f63b3', '#58a6f5', '#dcefff'].map(hex), DIV = ['#1f4fbf', '#6f9be6', '#c8ccd2', '#f0a26b', '#d6402a'].map(hex);
export const css = (S, t) => { t = clamp01(t) * (S.length - 1); const i = Math.min(S.length - 2, Math.floor(t)), u = t - i; return `rgb(${S[i].map((v, k) => Math.round(255 * (v + (S[i + 1][k] - v) * u))).join(',')})`; };
/* a colour bar of flat pieces: the first gradient a page draws holds the browser up for 200 to 400 ms */
export const bar = (e, S, n = 48) => e.replaceChildren(...Array.from({ length: n }, (_, k) => { const p = document.createElement('i'); p.style.background = css(S, k / (n - 1)); return p; }));
export const rampGLSL = (S) => `vec3 ramp(float t){ t = clamp(t, 0.0, 1.0) * ${(S.length - 1).toFixed(1)}; ${S.slice(1).map((_, i) => `if (t <= ${(i + 1).toFixed(1)}) return mix(vec3(${S[i].map((v) => v.toFixed(5))}), vec3(${S[i + 1].map((v) => v.toFixed(5))}), t - ${i.toFixed(1)});`).join(' ')} return vec3(${S.at(-1).map((v) => v.toFixed(5))}); }`;

/* pts: points that must stay inside the frame at the home view; tick(dt) returns true while something moves */
export async function stage(cv, { az, el: tilt, fill = 0.86, fov = 24 }) {
  const THREE = await import('three'), small = matchMedia('(max-width: 760px)').matches, top = Math.min(devicePixelRatio || 1, small ? 1.5 : 2);
  const r = steady(new THREE.WebGLRenderer({ canvas: cv, antialias: true })); r.setPixelRatio(top); r.setClearColor(0x0b0d10, 1); r.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 1, 9000); cam.up.set(0, 0, 1);
  const v = { THREE, r, scene, cam, az, el: tilt, zoom: 1, d: 1, at: new THREE.Vector3(), pts: [], tick: null, live: false, seen: false, drag: false, frames: null }; let raf = 0, last = 0, home = [az, tilt], go = null;
  const dir = (a, e, o) => o.set(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)), D = new THREE.Vector3();
  v.toward = D; const place = () => { dir(v.az, v.el, D); cam.position.copy(v.at).addScaledVector(D, v.d * v.zoom); cam.lookAt(v.at); };
  const fit = () => { if (!v.pts.length || !cam.aspect) return; const f = dir(home[0], home[1], new THREE.Vector3()), x = new THREE.Vector3(0, 0, 1).cross(f).normalize(), y = f.clone().cross(x), q = new THREE.Vector3(), tv = Math.tan(cam.fov * Math.PI / 360) * fill, th = tv * cam.aspect; let d = 0; for (const p of v.pts) { q.copy(p).sub(v.at); const z = q.dot(f); d = Math.max(d, z + Math.abs(q.dot(x)) / th, z + Math.abs(q.dot(y)) / tv); } v.d = d; cam.near = d / 20; cam.far = d * 6; cam.updateProjectionMatrix(); };
  const pace = watch({ top, set: (k) => { r.setPixelRatio(k); size(); }, give: () => v.slow && v.slow() });
  const draw = () => { place(); if (v.before) v.before(); r.render(scene, cam); };
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; fit(); if (v.live) draw(); };
  const step = (t) => { raf = 0; const dt = last ? Math.min(60, t - last) : 16; last = t; let more = false;
    if (go) { go.u = Math.min(1, go.u + dt / 700); const e = go.u * go.u * (3 - 2 * go.u); v.az = go.a + (go.A - go.a) * e; v.el = go.e + (go.E - go.e) * e; v.zoom = go.z + (1 - go.z) * e; if (go.u >= 1) go = null; else more = true; }
    if (v.tick && v.tick(dt)) more = true; draw(); if (v.frames) v.frames.push(t); if (more && v.seen) { pace.frame(t); raf = requestAnimationFrame(step); } else { last = 0; pace.rest(); } };
  v.kick = () => { if (v.live && v.seen && !raf) raf = requestAnimationFrame(step); };
  v.turn = (a, e) => { home = [a, e]; fit(); a += Math.round((v.az - a) / (2 * Math.PI)) * 2 * Math.PI; if (calm) { v.az = a; v.el = e; v.zoom = 1; go = null; } else go = { u: 0, a: v.az, A: a, e: v.el, E: e, z: v.zoom }; v.kick(); };
  v.home = () => v.turn(...home); v.closer = (k) => { v.zoom = Math.min(1.5, Math.max(0.35, v.zoom * k)); v.kick(); };
  let px = 0, py = 0; cv.addEventListener('pointerdown', (e) => { v.drag = true; go = null; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!v.drag) return; v.az -= (e.clientX - px) * 0.008; v.el = Math.max(-1.45, Math.min(1.45, v.el + (e.clientY - py) * 0.006)); px = e.clientX; py = e.clientY; v.kick(); }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { v.drag = false; });
  cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!k) return; e.preventDefault(); go = null; v.az += k[0]; v.el = Math.max(-1.45, Math.min(1.45, v.el + k[1])); v.kick(); });
  new IntersectionObserver((s) => { v.seen = s.at(-1).isIntersecting; if (v.seen) v.kick(); }).observe(cv);
  document.addEventListener('visibilitychange', () => { last = 0; pace.rest(); });
  v.open = async () => { new ResizeObserver(size).observe(cv); size(); place(); if (v.before) v.before(); await r.compileAsync(scene, cam); await nextFrame(); v.live = true; draw(); await nextFrame(); };
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); v.live = false; if (v.lost) v.lost(); });
  return v;
}
export const can3D = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
/* the buttons every stage has */
export const viewKeys = (box, v) => { const f = { closer: () => v.closer(0.8), further: () => v.closer(1.25), home: v.home }; for (const b of box.querySelectorAll('[data-view]')) b.addEventListener('click', f[b.dataset.view]); };
