/* The V10 display model and its motion, shared by the views on the V10 page: fetched once, each view works on its own copy of the tree.
   Motion comes only from the motion table made for this model. Part nodes stand in the table's own frame (mm: x along the crank,
   y to bank A, z up); the file's top node turns and scales it. */
import * as THREE from 'three';
import { loadGLB } from './unpack.js';
import { nextFrame } from './pace.js';
let got = null, open = null;
/* one live V10 view at a time: opening a view closes the one before it and frees its graphics memory */
export function takeOver(close) { const was = open; open = close; if (was && was !== close) was(); }
export function drop(r, canvas, busy) { r.setAnimationLoop(null); const end = () => { r.dispose(); r.forceContextLoss(); }; if (busy) busy.then(end, end); else end(); const c = canvas.cloneNode(false); c.setAttribute('aria-hidden', 'true'); c.removeAttribute('tabindex'); canvas.replaceWith(c); }
export const table = () => fetch(new URL('../data/v10/motion_table_draft.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('motion table ' + r.status); return r.json(); });
export async function v10model() {
  got = got || Promise.all([loadGLB(new URL('../models/glb/v10/v10_display_draft.glb', import.meta.url).href), table()]).catch((e) => { got = null; throw e; });
  const [g, T] = await got; await nextFrame(); const scene = g.scene.clone(true), byName = new Map(); await nextFrame(); scene.updateMatrixWorld(true);
  scene.traverse((o) => { const n = o.userData && o.userData.name; if (n && n.includes('/')) byName.set(n, o); });
  return { T, scene, byName };
}
/* sets every named moving part for a crank angle; keep(name) limits it to the parts a view draws */
export function poser(T, byName, keep = () => true) {
  const V = (a) => new THREE.Vector3(...a), rad = Math.PI / 180;
  const node = (n) => { const o = byName.get(n); if (!o) throw new Error('not in the model: ' + n); if (o.parent.position.lengthSq() || Math.abs(o.parent.quaternion.w) !== 1) throw new Error('parent moved: ' + n); return { o, p: o.position.clone(), q: o.quaternion.clone() }; };
  const at = (t, a) => { a = ((a % 720) + 720) % 720; const i = Math.floor(a), u = a - i; return t[i] * (1 - u) + t[(i + 1) % 720] * u; };
  const look1 = ([xs, ys], x) => { let i = 1; while (i < xs.length - 1 && xs[i] < x) i++; return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); };
  const mine = (x) => keep(x[0]), rot = T.rotate.filter(mine).map(([n, p, d, k]) => ({ ...node(n), c: V(p), ax: V(d).normalize(), k })), sli = T.slide.filter(mine).map(([n, t, d, z]) => ({ ...node(n), t: T.tables[t], d: V(d), z }));
  const fol = T.followers.filter(mine).map(([n, t, p, d, ft, z]) => ({ ...node(n), t: T.tables[t], c: V(p), ax: V(d).normalize(), ft: T.follower_tables[ft], z }));
  const rod = T.rods.map((x) => ({ ms: x.n.filter(keep).map(node), t: T.tables['piston_' + x.cyl], z: T.piston_rest['piston_' + x.cyl], B: V(x.B), S: V(x.S), C: V(x.C), ax: V(x.ax).normalize(), bore: V(x.bore), len: x.len })).filter((x) => x.ms.length);
  const Q = new THREE.Quaternion(), v = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3(), w0 = new THREE.Vector3(), w1 = new THREE.Vector3(), cr = new THREE.Vector3(), info = { rodWorst: 0 };
  const turn = (m, c0, c1) => { m.o.position.copy(v.copy(m.p).sub(c0).applyQuaternion(Q).add(c1)); m.o.quaternion.copy(Q).multiply(m.q); };
  const pose = (a) => { const da = (a - T.drawn) * rad;
    for (const m of rot) { Q.setFromAxisAngle(m.ax, m.k * da); turn(m, m.c, m.c); }
    for (const m of sli) m.o.position.copy(m.p).addScaledVector(m.d, at(m.t, a) - m.z);
    for (const m of fol) { Q.setFromAxisAngle(m.ax, (look1(m.ft, at(m.t, a)) - m.z) * rad); turn(m, m.c, m.c); }
    for (const k of rod) { b.copy(k.B).sub(k.C).applyAxisAngle(k.ax, da).add(k.C); s.copy(k.S).addScaledVector(k.bore, -(at(k.t, a) - k.z)); info.rodWorst = Math.max(info.rodWorst, Math.abs(s.distanceTo(b) - k.len));
      w0.copy(k.S).sub(k.B); w1.copy(s).sub(b); Q.setFromAxisAngle(k.ax, Math.atan2(cr.crossVectors(w0, w1).dot(k.ax), w0.dot(w1))); for (const m of k.ms) turn(m, k.B, b); } };
  return { pose, at, rot, sli, fol, rod, info };
}
