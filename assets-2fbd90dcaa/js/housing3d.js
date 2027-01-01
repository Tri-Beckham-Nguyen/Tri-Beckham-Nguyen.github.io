/* Gearbox page: the housing's saved results drawn on the part. Modes 1 and 2 move; temperature can be read under the pointer.
   Colours and values are the solver's own at the mesh points; between them the value is interpolated inside the element face. */
import { THREE, calm, guard, h, nf, seg, viewer, whenWanted } from './lab.js';
import { SEQ, beside, fieldMaterial, gradient, ramp } from './turbofan3d.js';
import { loadGLB } from './unpack.js';
const at = (u) => new URL(u, import.meta.url).href;

guard('fig-housing', async (fig) => {
  const box = fig.querySelector('.view'), rec = await fetch(at('../data/gearbox/housing.json')).then((r) => { if (!r.ok) throw new Error('housing ' + r.status); return r.json(); });
  whenWanted(box, 'the housing and its three results, 0.3 MB', async () => {
    const g = await loadGLB(at('../models/glb/gearbox/housing_fields.glb')), v = viewer(box, { az: 0.95, el: 0.42 });
    const mat = fieldMaterial(), M = {};   // the legend's own colours, dimmed only with the surface angle
    for (const n of ['mode1', 'temperature']) { const m = g.scene.getObjectByName(n), geo = m.geometry; m.removeFromParent(); m.material = mat; m.frustumCulled = false; v.scene.add(m); M[n] = m;
      const f = geo.attributes._disp || geo.attributes._t, c = new Float32Array(f.count * 3), lo = rec.T_min_K, hi = rec.T_max_K;
      if (n === 'temperature') for (let i = 0; i < f.count; i++) ramp(SEQ, (f.getX(i) - lo) / (hi - lo), c, 3 * i);
      geo.setAttribute('acol', new THREE.BufferAttribute(c, 3)); geo.computeBoundingBox(); }
    const geo = M.mode1.geometry, pos = geo.attributes.position, base = pos.array.slice(), D = { mode1: geo.attributes._disp.array, mode2: geo.attributes._disp2.array }, tint = geo.attributes.acol, amp = 0.05 * rec.height_mm / 1000;
    const rest = new THREE.BufferGeometry(); rest.setIndex(geo.index); rest.setAttribute('position', new THREE.BufferAttribute(base, 3));
    const ghost = new THREE.Mesh(rest, new THREE.MeshBasicMaterial({ color: 0x2c333c, depthWrite: false, side: THREE.DoubleSide })); ghost.renderOrder = -1;   /* the shape at rest is drawn first, behind: it never tints the result's colours */ v.scene.add(ghost);
    const refit = () => v.fitBox(geo.boundingBox, 0.74); refit(); new ResizeObserver(refit).observe(box);
    const st = { q: 'mode1', phase: Math.PI / 2, play: !calm }; let t0 = performance.now(), visible = true, dis = D.mode1;
    const legend = h('div', { class: 'legend' }), stamp = h('div', { class: 'stamp' }), probe = h('div', { class: 'probe', hidden: '' }), out = fig.querySelector('.fig-s'); box.append(probe); beside(box, legend, stamp);
    const pose = () => { const k = amp * Math.sin(st.phase); for (let i = 0; i < base.length; i++) pos.array[i] = base[i] + k * dis[i]; pos.needsUpdate = true; };
    const pb = h('button', { type: 'button', class: 'btn' }, st.play ? 'Pause' : 'Play'), sl = h('input', { type: 'range', min: 0, max: 360, step: 5, value: 90, 'aria-label': 'Phase of the vibration cycle in degrees (pause first)' }), ph = h('label', { class: 'pair' }, 'Phase '); ph.append(sl); sl.disabled = st.play;
    pb.addEventListener('click', () => { st.play = !st.play; pb.textContent = st.play ? 'Pause' : 'Play'; sl.disabled = st.play; if (st.play) t0 = performance.now(); else { st.phase = Math.PI / 2; sl.value = 90; pose(); } v.invalidate(); });
    sl.addEventListener('input', () => { st.phase = sl.value * Math.PI / 180; pose(); v.invalidate(); });
    const show = (q) => { st.q = q; const mode = q !== 'temperature'; if (mode) { dis = D[q]; for (let i = 0; i < dis.length; i += 3) ramp(SEQ, Math.hypot(dis[i], dis[i + 1], dis[i + 2]), tint.array, i); tint.needsUpdate = true; pose(); } M.mode1.visible = ghost.visible = mode; M.temperature.visible = !mode; pb.hidden = ph.hidden = !mode; probe.hidden = true;
      const tk = h('div', { class: 'tk' }); tk.append(...(mode ? ['0', '1 (largest)'] : [nf(rec.T_min_K, 1) + ' K', nf(rec.T_max_K, 1) + ' K']).map((t) => h('span', {}, t)));
      legend.replaceChildren(h('p', {}, mode ? 'Relative movement' : 'Temperature'), Object.assign(h('div', { class: 'bar' }), { style: 'background:' + gradient(SEQ, 0, 1) }), tk);
      out.textContent = mode ? `${q === 'mode1' ? 'Mode 1' : 'Mode 2'}, ${nf(rec[q + '_Hz'], 2)} Hz: the ${q === 'mode1' ? 'front' : 'back'} wall swings most, the ${q === 'mode1' ? 'back' : 'front'} wall much less. The two walls are nearly alike, so their modes come as a pair at almost the same frequency.` : `Hottest at the bearing bores, ${nf(rec.T_max_K, 1)} K; coolest ${nf(rec.T_min_K, 1)} K. Point at the housing to read a value.`;
      stamp.replaceChildren(h('b', {}, `Housing, ${rec.wall_mm} mm wall`), mode ? ` · finite element result, underside held · one mesh, ${nf(rec.mode_nodes)} nodes · movement enlarged for viewing: the largest is drawn as ${nf(amp * 1000, 0)} mm, and a mode shape has no real size · slowed to one cycle in 2.4 s`
        : ` · finite element result, true shape · one mesh, ${nf(rec.thermal_nodes)} nodes · inputs: ${rec.heat_W_per_bore_pair} W at each of the three bearing bore pairs, outside air at ${rec.air_K} K, film coefficient ${rec.film_W_m2K} W/m²K`); v.invalidate(); };
    v.onframe = () => { if (!(st.play && visible && st.q !== 'temperature')) return false; st.phase = Math.PI / 2 + (performance.now() - t0) / 2400 * 2 * Math.PI; pose(); return true; };
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) v.invalidate(); }).observe(box);
    const ray = new THREE.Raycaster(), n2 = new THREE.Vector2(), bc = new THREE.Vector3(), p3 = [0, 1, 2].map(() => new THREE.Vector3()), T = M.temperature.geometry.attributes._t, TP = M.temperature.geometry.attributes.position; let timer = 0;
    const read = (e) => { const r = v.canvas.getBoundingClientRect(); n2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(n2, v.camera);
      const hit = ray.intersectObject(M.temperature, false)[0]; if (!hit) { probe.hidden = true; return; } const f = [hit.face.a, hit.face.b, hit.face.c]; f.forEach((i, k) => p3[k].fromBufferAttribute(TP, i)); THREE.Triangle.getBarycoord(hit.point, ...p3, bc);
      probe.hidden = false; probe.replaceChildren(h('b', {}, nf(T.getX(f[0]) * bc.x + T.getX(f[1]) * bc.y + T.getX(f[2]) * bc.z, 1) + ' K')); };
    const ask = (e) => { if (st.q !== 'temperature' || (v.dragging && e.type === 'pointermove')) { probe.hidden = true; return; } clearTimeout(timer); timer = setTimeout(() => read(e), 45); };
    for (const t of ['pointermove', 'pointerdown']) v.canvas.addEventListener(t, ask);
    v.canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); probe.hidden = true; } });
    const ctl = fig.querySelector('.fig-ctl'); seg(ctl, 'Result', [['mode1', 'Mode 1'], ['mode2', 'Mode 2'], ['temperature', 'Temperature']], show); ctl.append(pb, ph); pose(); show('mode1'); fig.classList.add('live3d');
    window.__housing = { v, st, show, pose, refit, read };
  });
});
