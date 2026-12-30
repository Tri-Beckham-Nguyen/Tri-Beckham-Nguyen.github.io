/* Cylinder 1 or 6, cut open: the cut bodies made for that cylinder with the display model's own moving parts, in one small file. The charts send the crank angle.
   Motion: the display model's motion table, unchanged. One fixed distance, no zoom: the whole cylinder with its valves is always in the picture. */
import * as THREE from 'three';
import { loadGLB } from './unpack.js';
import { poser, table, takeOver, drop } from './v10model.js';
import { finisher, warmStudio } from './finishes.js';
import { studio, studioRoom } from './lab.js';
import { breather, nextFrame, steady } from './pace.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const CUT = 0xa8402b;   // every cut face, one colour
/* finish and light shared with the live-cut view of the nine others (v10cyl.js) */
export const soft = (m) => { if (!m.userData.soft) { m.userData.soft = 1; m.metalness *= 0.7; m.roughness = Math.min(0.62, m.roughness + 0.26); if (m.color.r > 0.55) m.color.multiplyScalar(0.72); } return m; };   // bare metal, a little matt: seen in a small picture, mirrors would hide the shapes
export const crownMat = () => new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: 0.75, roughness: 0.5, side: THREE.DoubleSide });
export const light = (r, scene) => { studio({ renderer: r, scene }); r.toneMappingExposure = 0.9; scene.environmentIntensity = 0.4; scene.environmentRotation.set(0, 0, 1.15); scene.traverse((o) => { if (o.isDirectionalLight) o.intensity *= 0.45; }); scene.add(new THREE.AmbientLight(0xffffff, 0.9)); };   // the room is turned so that its large ceiling light stands behind the engine: the piston's top keeps its shape
export async function open(box, dock, angle, closed, cyl = 1) {
  const canvas = box.querySelector('canvas'), air = breather(); let dead = false, busy = null, raf = 0, ready = false, seen = true, now = angle, ro = null, io = null;
  const [g, T] = await Promise.all([loadGLB(new URL(cyl === 6 ? '../models/glb/v10/v10_cylinder_6.glb' : '../models/glb/v10/v10_cylinder_1.glb', import.meta.url).href), table()]); await nextFrame();
  const r = steady(new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; takeOver(close);
  const close1 = () => { if (dead) return; dead = true; ready = false; if (ro) ro.disconnect(); if (io) io.disconnect(); cancelAnimationFrame(raf); box.classList.remove('ready'); dock.classList.remove('live'); drop(r, canvas, busy); };
  function close() { if (dead) return; close1(); closed(); }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.05, 20); await nextFrame(); await warmStudio(THREE, r, nextFrame, studioRoom(), 0.035).catch(() => {}); if (dead) return null;
  light(r, scene); scene.add(g.scene); g.scene.updateMatrixWorld(true);
  const byName = new Map(), fin = finisher(THREE, []), cutMat = new THREE.MeshStandardMaterial({ color: CUT, emissive: CUT, emissiveIntensity: 0.22, metalness: 0, roughness: 0.75, side: THREE.DoubleSide }), crown = crownMat();
  g.scene.traverse((o) => { const n = o.userData && o.userData.name; if (n && n.includes('/')) byName.set(n, o); });
  for (const [n, o] of byName) { await air(); o.traverse((m) => { if (m.isMesh) { const c = m.material.name; m.material = c === 'cut face' ? cutMat : /\/piston_/.test(n) ? crown : soft(fin(c, n)); m.frustumCulled = false; } }); } if (dead) return null;
  const { pose, sli, rod, info } = poser(T, byName, (n) => byName.has(n));
  const rodOf = (c) => T.rods.find((x) => x.cyl === c), k = rodOf(cyl), W = (x, y, z) => new THREE.Vector3(x, z, -y), X = new THREE.Vector3(1, 0, 0), bore = W(...rodOf(1).bore).normalize(), out = new THREE.Vector3().crossVectors(X, bore).normalize(), aim = bore.clone().multiplyScalar(0.119).add(new THREE.Vector3(k.S[0] * 0.001, 0, 0));
  { const w = new THREE.Group(); w.quaternion.setFromUnitVectors(W(...k.bore).normalize(), bore); scene.add(w); w.add(g.scene); w.updateMatrixWorld(true); }   // the camera stands upright on the bore, so bank B can stand where bank A does and has the same light
  let az = -0.42, el = 0.26; const HALF = 0.186, WIDE = 0.135;   // metres kept in the picture above, below and beside the aim, at every angle allowed
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; };
  const draw = () => { pose(now); const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(HALF / t, WIDE / t / cam.aspect) + 0.06; cam.position.copy(aim).addScaledVector(X, -d * Math.cos(el) * Math.cos(az)).addScaledVector(out, d * Math.cos(el) * Math.sin(az)).addScaledVector(bore, d * Math.sin(el)); cam.up.copy(bore); cam.lookAt(aim); cam.updateProjectionMatrix(); r.render(scene, cam); };
  const kick = () => { if (ready && !raf && seen) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }, lim = (x, a, b) => Math.min(b, Math.max(a, x)), turn = (a, e) => { az = lim(a, -0.8, 0.5); el = lim(e, -0.05, 0.4); kick(); };
  size(); { const all = []; const first = new Map(); g.scene.traverse((o) => { if (o.isMesh && !first.has(o.material)) first.set(o.material, o); }); for (const o of first.values()) { await air(); if (dead) return null; all.push(r.compileAsync(o, cam, scene)); busy = Promise.all(all); } busy = Promise.all(all); await busy; busy = null; if (dead) return null; }
  const parts = [...byName.values()]; for (const o of parts) o.visible = false; for (let i = 0; i < parts.length; i += 8) { for (const o of parts.slice(i, i + 8)) o.visible = true; draw(); await nextFrame(); if (dead) return null; }
  canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'Cylinder ' + cyl + ', cut open. Drag, or use the left and right arrow keys, to turn it.'); canvas.removeAttribute('aria-hidden');
  let px = 0, py = 0, drag = false; canvas.addEventListener('pointerdown', (e) => { drag = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = false; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; turn(az - (e.clientX - px) * 0.006, el + (e.clientY - py) * 0.004); px = e.clientX; py = e.clientY; });
  canvas.addEventListener('keydown', (e) => { const q = { ArrowLeft: 0.1, ArrowRight: -0.1 }[e.key]; if (!q) return; e.preventDefault(); turn(az + q, el); });
  ro = new ResizeObserver(() => { size(); kick(); }); io = new IntersectionObserver((es) => { seen = es[0].isIntersecting; kick(); }); ro.observe(box); io.observe(box);
  ready = true; draw(); box.classList.add('ready'); dock.classList.add('live');
  window.__one = { info, scene, r, sli, rod, parts: byName, look(a, e) { az = a; el = e; draw(); }, set(a) { now = a; draw(); }, calls: () => r.info.render,
    /* corners of every part on the picture, -1 to 1: nothing may leave the frame */
    reach() { let m = [0, 0]; const v = new THREE.Vector3(); for (const o of parts) { const b = new THREE.Box3().setFromObject(o, true); for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam); m = [Math.max(m[0], Math.abs(v.x)), Math.max(m[1], Math.abs(v.y))]; } } return m; },
    shot(w, h) { const pr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h; draw(); const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.fillStyle = '#10141a'; q.fillRect(0, 0, w, h); q.drawImage(canvas, 0, 0); r.setPixelRatio(pr); size(); draw(); return c; } };
  return { cyl, kick(a) { now = a; kick(); }, close: close1 };
}
