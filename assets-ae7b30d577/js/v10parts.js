/* Two small live models of the V10: all its moving parts turning together (cam drive not shown), and one crankpin's pistons and rods moved apart.
   Finish and light are those of the opened cylinders (v10one.js). The parts of one shape are drawn together, so 368 parts cost about as many calls as there are shapes. */
import * as THREE from 'three';
import { loadGLB } from './unpack.js';
import { poser, table, takeOver, drop } from './v10model.js';
import { finisher, warmStudio } from './finishes.js';
import { studioRoom } from './lab.js';
import { breather, nextFrame, steady } from './pace.js';
import { soft, light } from './v10one.js';
import { makeSmear } from './smear.js';
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), file = (n) => new URL(`../models/glb/v10/${n}.glb`, import.meta.url).href;
async function stage(box, dock, name, closed, { bright = 1, fov = 22 }) {
  const canvas = box.querySelector('canvas'), air = breather(), s = { dead: false, seen: true, ready: false }; let raf = 0; const g = await loadGLB(file(name)); await nextFrame();
  const r = steady(new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 0.05, 20); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; const seenBy = [];
  const end = () => { if (s.dead) return; s.dead = true; for (const o of seenBy) o.disconnect(); cancelAnimationFrame(raf); box.classList.remove('ready'); dock.classList.remove('live'); if (s.blur) s.blur.dispose(); drop(r, canvas, s.busy); }; takeOver(() => { if (!s.dead) { end(); closed(); } });
  await nextFrame(); await warmStudio(THREE, r, nextFrame, studioRoom(), 0.035).catch(() => {}); if (s.dead) return null; light(r, scene); g.scene.updateMatrixWorld(true);
  const byName = new Map(), fin = finisher(THREE, []), sets = new Map(), M = new THREE.Matrix4(), mats = new Map(); g.scene.traverse((o) => { const n = o.userData && o.userData.name; if (n && n.includes('/')) byName.set(n, o); });
  for (const [n, o] of byName) { await air(); o.traverse((m) => { if (!m.isMesh) return; const piston = /\/piston_/.test(n), key = m.geometry.uuid + m.material.name + piston; if (!sets.has(key)) { const k = m.material.name + piston; if (!mats.has(k)) { const mt = soft(fin(m.material.name, n)).clone(); if (piston) mt.color.multiplyScalar(bright); mats.set(k, mt); } sets.set(key, { geo: m.geometry, mt: mats.get(k), list: [] }); } sets.get(key).list.push(m); }); }
  const drawn = [...sets.values()].map((q) => { const e = new THREE.InstancedMesh(q.geo, q.mt, q.list.length); e.frustumCulled = false; e.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return Object.assign(e, { list: q.list }); }); if (s.dead) return null;
  const put = () => { g.scene.updateMatrixWorld(true); for (const e of drawn) { e.list.forEach((m, i) => e.setMatrixAt(i, m.matrixWorld)); e.instanceMatrix.needsUpdate = true; } };
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; }; size(); put(); for (const e of drawn) { await air(); s.busy = r.compileAsync(e, cam, scene); await s.busy; s.busy = null; if (s.dead) return null; }
  for (const e of drawn) { scene.add(e); if (drawn.indexOf(e) % 4 === 3) { r.render(scene, cam); await nextFrame(); if (s.dead) return null; } }
  /* near enough to fill the frame, nothing cut off: measured on the corners of every part, once for each view */
  const v = new THREE.Vector3(); let last = ''; const look = (dir, P) => { const key = [dir.x, dir.y, dir.z, cam.aspect].map((q) => q.toFixed(4)).join(); if (key === last) return; last = key; const c = P[0].clone(), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, dir).normalize(), tall = new THREE.Vector3().crossVectors(dir, right), tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect; let d = 0;
    for (let k = 0; k < 5; k++) { const l = [1e9, -1e9, 1e9, -1e9]; d = 0; for (const p of P) { v.copy(p).sub(c); d = Math.max(d, Math.abs(v.dot(right)) / (th * 0.94) + v.dot(dir), Math.abs(v.dot(tall)) / (tv * 0.94) + v.dot(dir)); } if (k === 4) break; for (const p of P) { v.copy(p).sub(c); const z = d - v.dot(dir), x = v.dot(right) / z, y = v.dot(tall) / z; l[0] = Math.min(l[0], x); l[1] = Math.max(l[1], x); l[2] = Math.min(l[2], y); l[3] = Math.max(l[3], y); } c.addScaledVector(right, (l[0] + l[1]) / 2 * d).addScaledVector(tall, (l[2] + l[3]) / 2 * d); }
    cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateProjectionMatrix(); };
  const corners = (P) => { g.scene.updateMatrixWorld(true); for (const e of drawn) { if (!e.geometry.boundingBox) e.geometry.computeBoundingBox(); const b = e.geometry.boundingBox; for (const m of e.list) for (let i = 0; i < 8; i++) P.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld)); } return P; };
  const api = { THREE, s, g, r, cam, scene, byName, put, look, corners, drawn, end, canvas, draw: () => {}, kick() { if (s.ready && !raf && s.seen && !s.dead) raf = requestAnimationFrame(() => { raf = 0; api.draw(); }); },
    turn(label, f) { canvas.tabIndex = 0; canvas.setAttribute('aria-label', label); canvas.removeAttribute('aria-hidden'); let px = 0, py = 0, on = false; canvas.addEventListener('pointerdown', (e) => { on = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { on = false; }); canvas.addEventListener('pointermove', (e) => { if (!on) return; f((e.clientX - px) * 0.006, (e.clientY - py) * 0.004); px = e.clientX; py = e.clientY; api.kick(); }); canvas.addEventListener('keydown', (e) => { const q = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key]; if (q) { e.preventDefault(); f(q, 0); api.kick(); } }); },
    start() { const a = new ResizeObserver(() => { size(); api.kick(); }), b = new IntersectionObserver((es) => { s.seen = es[es.length - 1].isIntersecting; api.kick(); }); a.observe(box); b.observe(box); seenBy.push(a, b); s.ready = true; api.draw(); box.classList.add('ready'); dock.classList.add('live'); } };
  return api;
}
/* crank, rods, pistons, valves, followers and camshafts, seen from the rear; turning stays at the rear, where the camshafts' open front ends are out of sight */
export async function moving(box, dock, angle, closed) {
  const [q, T] = await Promise.all([stage(box, dock, 'v10_moving_parts', closed, { bright: 0.8 }), table()]); if (!q || q.s.dead) return null; q.r.toneMappingExposure = 1.25; let now = angle, az = 0.62, el = 0.5;
  const { pose, info, rot, sli, fol, rod } = poser(T, q.byName, (n) => q.byName.has(n)), x = (c) => T.rods.find((k) => k.cyl === c).S[0], back = Math.sign(x(5) - x(1)), dir = new THREE.Vector3(), all = []; for (let a = 0; a < 720; a += 180) { pose(a); q.corners(all); }
  q.draw = () => { pose(now); q.put(); dir.set(back * Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)); q.look(dir, all); q.r.render(q.scene, q.cam); };
  /* real speed: the mean over one 720 degree cycle, a few pictures a frame; it does not depend on the angle, so once it is complete nothing is drawn until the view changes */
  let fast = false, runs = false, blur = null, key = ''; const slow = q.draw, sharp = () => { key = ''; slow(); };
  q.draw = () => { if (!fast || !runs) return sharp(); const k = [az, el, q.canvas.width, q.canvas.height].join(); if (k !== key) { key = k; blur.reset(); } else if (blur.done) return; pose(now); dir.set(back * Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)); q.look(dir, all); blur.size(q.canvas.width, q.canvas.height); const was = now; blur.step((u) => { pose(was + 720 * u); q.put(); q.r.render(q.scene, q.cam); }, 10); q.r.clear(); q.r.autoClear = false; blur.show(1); q.r.autoClear = true; if (!blur.done) q.kick(); };
  q.turn('The moving parts of the V10 from the rear. Drag, or use the left and right arrow keys, to turn them.', (a, e) => { az = lim(az + a * back, 0.2, 1.05); el = lim(el + e, 0.2, 0.8); }); q.start();
  window.__parts = { q, info, parts: q.byName.size, moved: rot.length + sli.length + fol.length + rod.reduce((n, k) => n + k.ms.length, 0), back, set(a) { now = a; q.draw(); }, view(a, e) { az = a; el = e; q.draw(); }, calls: () => q.r.info.render };
  return { still: () => !!(blur && blur.done), kick(a) { now = a; q.kick(); }, close: q.end, run(v) { if (v === runs) return; runs = v; key = ''; q.kick(); }, async real(v) { if (v && !blur) { blur = q.s.blur = makeSmear(THREE, q.r, q.cam, 87, { first: 29 }); blur.size(q.canvas.width, q.canvas.height); try { await blur.ready(q.scene, async () => { await nextFrame(); if (q.s.dead) throw new Error('closed'); }); } catch (e) { if (q.s.dead) return; throw e; } } fast = v; key = ''; q.kick(); } };
}
/* one crankpin: two pistons with their rods, moved apart along straight lines; P gives each part its way and its share of the slider */
export async function apart(box, dock, P, closed) {
  const q = await stage(box, dock, 'v10_throw_1', closed, { bright: 0.85 }); if (!q) return null; q.r.toneMappingExposure = 1.5; let s = 0, az = 0, el = 0; const share = (a, b) => lim((s - a) / (b - a), 0, 1), I = new THREE.Matrix4(), way = [...q.byName].map(([n, o]) => { if (!P[n]) throw new Error('no way for ' + n); o.updateMatrix(); o.matrixAutoUpdate = false; return { o, m: o.matrix.clone(), k: P[n], off: new THREE.Vector3(...P[n].offset_mm) }; });
  const place = (v) => { s = v; for (const { o, m, k, off } of way) { o.matrix.copy(m); if (k.size) { const h = Math.min(share(...k.size.changes), 1 - share(...k.size.returns)), e = k.size.matrix_rows.map((r, i) => r.map((x, j) => (i === j ? 1 : 0) + (x - (i === j ? 1 : 0)) * h)); o.matrix.premultiply(I.set(...e.flat())); } const f = share(k.from, k.to); o.matrix.premultiply(I.makeTranslation(off.x * f, off.y * f, off.z * f)); o.matrixWorldNeedsUpdate = true; } };
  place(0); const all = []; for (const v of [0, 0.3, 0.6, 1]) { place(v); q.corners(all); } place(0); const dir = new THREE.Vector3();
  q.draw = () => { q.put(); const a = 0.5 + az, e = 0.52 + el; dir.set(-Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); q.look(dir, all); q.r.render(q.scene, q.cam); };
  q.turn('Two pistons and rods of one crankpin. Drag, or use the left and right arrow keys, to turn them.', (a, e) => { az = lim(az + a, -0.6, 0.6); el = lim(el + e, -0.4, 0.4); }); q.start();
  window.__throw = { q, set(v) { place(v); q.draw(); }, view(a, e) { az = a; el = e; q.draw(); }, parts: way.length, calls: () => q.r.info.render };
  return { set(v) { place(v); q.kick(); }, close: q.end };
}
