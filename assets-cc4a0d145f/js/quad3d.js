/* Quadcopter page: the arm's and the bottom plate's saved stress results on the part. Colours and values are the solver's own at the mesh points; between them the value is interpolated inside the element face. */
import { THREE, guard, h, nf, seg, viewer, whenWanted } from './lab.js';
import { SEQ, beside, fieldMaterial, gradient, ramp } from './turbofan3d.js';
import { loadGLB } from './unpack.js';
const at = (u) => new URL(u, import.meta.url).href;
const SAY = { arm: 'The arm tube, clamped at the frame, with 20.6 N upward at the motor mount. Stress is highest on the top and bottom, just outside the clamp.', plate: 'The bottom plate carrying the camera, 24.5 N, held at the four arm blocks. Stress is highest along the inner edges of the blocks.' };
guard('fig-quad', async (fig) => {
  const box = fig.querySelector('.view'), rec = await fetch(at('../data/quad/stress.json')).then((r) => { if (!r.ok) throw new Error('stress ' + r.status); return r.json(); });
  whenWanted(box, 'the arm and plate with their results, 0.5 MB', async () => {
    const g = await loadGLB(at('../models/glb/quad/quad_fields.glb')), v = viewer(box, { az: 0.6, el: 0.55 }), mat = fieldMaterial(), M = {};
    for (const n of ['arm', 'plate']) { const m = g.scene.getObjectByName(n), geo = m.geometry, f = geo.attributes._s, c = new Float32Array(f.count * 3); m.removeFromParent(); m.material = mat; m.frustumCulled = false; m.rotation.x = -Math.PI / 2; m.updateMatrixWorld(true); v.scene.add(m); M[n] = m;
      for (let i = 0; i < f.count; i++) ramp(SEQ, f.getX(i) / rec[n].largest_drawn_MPa, c, 3 * i); geo.setAttribute('acol', new THREE.BufferAttribute(c, 3)); m.box = new THREE.Box3().setFromObject(m); }
    let q = 'arm', timer = 0; const refit = () => v.fitBox(M[q].box, q === 'arm' ? 0.86 : 0.8); new ResizeObserver(refit).observe(box);
    const legend = h('div', { class: 'legend' }), stamp = h('div', { class: 'stamp' }), probe = h('div', { class: 'probe', hidden: '' }), out = fig.querySelector('.fig-s'); box.append(probe); beside(box, legend, stamp);
    const show = (n) => { q = n; v.az = n === 'arm' ? 1.2 : 0.6; v.el = n === 'arm' ? 0.42 : 0.72; M.arm.visible = n === 'arm'; M.plate.visible = n === 'plate'; probe.hidden = true; const tk = h('div', { class: 'tk' }); tk.append(h('span', {}, '0'), h('span', {}, nf(rec[n].largest_drawn_MPa, 1) + ' MPa'));
      legend.replaceChildren(h('p', {}, 'Von Mises stress'), Object.assign(h('div', { class: 'bar' }), { style: 'background:' + gradient(SEQ, 0, 1) }), tk); out.textContent = SAY[n] + ' Point at the part to read a value.';
      stamp.replaceChildren(h('b', {}, n === 'arm' ? 'Arm tube' : 'Bottom plate'), ` · finite element result, true shape · run of 31 Dec 2026, ${nf(rec[n].nodes)} mesh points · the scale ends at the largest value drawn`); refit(); v.invalidate(); };
    const ray = new THREE.Raycaster(), n2 = new THREE.Vector2(), bc = new THREE.Vector3(), p3 = [0, 1, 2].map(() => new THREE.Vector3()), loc = new THREE.Vector3();
    const read = (e) => { const r = v.canvas.getBoundingClientRect(), m = M[q], a = m.geometry.attributes; n2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(n2, v.camera); const hit = ray.intersectObject(m, false)[0]; if (!hit) { probe.hidden = true; return; }
      const f = [hit.face.a, hit.face.b, hit.face.c]; f.forEach((i, k) => p3[k].fromBufferAttribute(a.position, i)); THREE.Triangle.getBarycoord(m.worldToLocal(loc.copy(hit.point)), ...p3, bc); probe.hidden = false; probe.replaceChildren(h('b', {}, nf(a._s.getX(f[0]) * bc.x + a._s.getX(f[1]) * bc.y + a._s.getX(f[2]) * bc.z, 1) + ' MPa')); };
    for (const t of ['pointermove', 'pointerdown']) v.canvas.addEventListener(t, (e) => { if (v.dragging && t === 'pointermove') { probe.hidden = true; return; } clearTimeout(timer); timer = setTimeout(() => read(e), 45); });
    v.canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); probe.hidden = true; } });
    seg(fig.querySelector('.fig-ctl'), 'Part', [['arm', 'Arm'], ['plate', 'Bottom plate']], show); show('arm'); fig.classList.add('live3d'); window.__quad = { v, show, refit, read, M };
  });
});
