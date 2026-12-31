/* Twenty blade shapes, and blade C in 3D. The model loads when its figure comes near. */
import { THREE, calm, frame, h, nf, s, seg, viewer } from './lab.js';
import { $, ROOT, lab, limitLine, picker, row, study } from './turbofan_shared.js';
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), SEQ = ['#33415a', '#2f63b3', '#58a6f5', '#dcefff'].map(hex), OVER = hex('#ff7a4d'), BAR = 'linear-gradient(90deg,#33415a,#2f63b3,#58a6f5,#dcefff)';
const ramp = (t, o, k) => { t = Math.max(0, Math.min(1, t)) * 3; const i = Math.min(2, Math.floor(t)), u = t - i; for (let j = 0; j < 3; j++) o[k + j] = SEQ[i][j] + (SEQ[i + 1][j] - SEQ[i][j]) * u; };
function shapes(fig, d, T) {
  const R = d.rows, max = 1200, list = $(fig, '.turbofan-rows'), out = $(fig, '.turbofan-read'), name = (r) => T('s_' + r.k), rows = R.map((r) => { const q = row('button', name(r), '', d.limit, max); q.set(r.mpa, T('mpa', { v: nf(r.mpa) })); if (!r.ok) q.bar.classList.add('lo'); list.append(q.li); return q; });
  const f = frame($(fig, '.plot'), { w: 640, h: 440, mr: 20, x: [95, 118], y: [120, 150], xt: [95, 100, 105, 110, 115], yt: [120, 125, 130, 135, 140, 145, 150], xl: T('ax_x'), yl: T('ax_y'), label: T('ax_label') });
  f.svg.append(s('rect', { class: 'turbofan-ok', x: f.X(95), y: f.Y(150), width: f.X(d.m2) - f.X(95), height: f.Y(d.m3) - f.Y(150) })); limitLine(f, d.m2, d.m3, d.m2, 150); limitLine(f, 95, d.m3, d.m2, d.m3); lab(f, 95, 150, T('clear'), 8, 18);
  const p = picker(f, R.map((r) => [r.m2, r.m3]), 1, T('chart_help'), (i) => pick(i)), pick = (i) => { const r = R[i]; p.show(i); rows.forEach((q, k) => q.r.setAttribute('aria-pressed', String(k === i)));
    out.replaceChildren(h('b', {}, name(r) + '.'), r.note ? ' ' + T('n_' + r.k) : '', T('pick', { v: nf(r.mpa), w: T(r.where), a: r.m2.toFixed(1), b: r.m3.toFixed(1) }), r.ok ? T('pick_ok') : T('pick_no')); };
  p.dots.forEach((c, i) => { if (!R[i].ok) c.setAttribute('data-slot', 0); }); rows.forEach((q, i) => q.r.addEventListener('click', () => pick(i))); pick(R.length - 1);
}
async function blade(fig, all, T) {
  const d = all.blade, LIM = all.limit, box = $(fig, '.view'), msg = $(box, '.view-msg');
  msg.textContent = T('loading'); box.dataset.hold = '1';
  const r0 = await fetch(new URL('turbofan_blade_c.bin', ROOT)); if (!r0.ok) { msg.textContent = T('no_gl'); throw new Error('blade ' + r0.status); }
  const buf = await r0.arrayBuffer(), n = d.n; let o = 0; const cut = (K, k) => { const a = new K(buf.slice(o, o + k * K.BYTES_PER_ELEMENT)); o += k * K.BYTES_PER_ELEMENT; return a; };
  const base = cut(Float32Array, 3 * n), vm = [cut(Uint16Array, n), cut(Uint16Array, n)], modes = [0, 1, 2].map(() => cut(Int16Array, 3 * n)), tri = cut(Uint16Array, 3 * d.tri);
  const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(base.slice(), 3), col = new THREE.BufferAttribute(new Float32Array(3 * n), 3); geo.setIndex(new THREE.BufferAttribute(tri, 1)); geo.setAttribute('position', pos); geo.setAttribute('acol', col); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 acol; varying vec3 c; varying vec3 q; void main() { c = acol; q = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 c; varying vec3 q; void main() { gl_FragColor = vec4(c * (0.7 + 0.3 * abs(normalize(q).z)), 1.0); }' });
  let v; try { v = viewer(box, { up: 'z', az: -1.05, el: 0.1 }); } catch (e) { msg.textContent = T('no_gl'); throw e; }   // no 3D here: the picture and the table stay
  const mesh = new THREE.Mesh(geo, mat); v.scene.add(mesh); v.fit(geo.boundingSphere.clone(), 1.0);
  const st = { k: 'pull', t: 0, play: !calm, seen: true }, legend = h('div', { class: 'legend' }), stamp = h('div', { class: 'stamp' }), probe = h('div', { class: 'probe', hidden: '' }), thin = matchMedia('(max-width: 999px)'); box.append(probe);
  const put = () => { if (thin.matches) box.after(legend, stamp); else box.append(legend, stamp); for (const p of [legend, stamp]) p.classList.toggle('under', thin.matches); }; put(); thin.addEventListener('change', put);
  const pb = h('button', { type: 'button', class: 'btn', hidden: '' }, calm ? T('play') : T('pause')), mode = () => ({ s1: 0, s2: 1, s3: 2 })[st.k], tk = (...t) => { const e = h('div', { class: 'tk' }); t.forEach((x) => e.append(h('span', {}, x))); return e; };
  const pose = (a) => { const m = modes[mode() ?? 0]; for (let i = 0; i < 3 * n; i++) pos.array[i] = base[i] + a * m[i] / 32000; pos.needsUpdate = true; geo.computeVertexNormals(); };
  const paint = () => { const m = mode(), bar = h('div', { class: 'bar' }); bar.style.background = BAR; probe.hidden = true; pb.hidden = m == null; legend.replaceChildren(h('p', {}, m == null ? T('lg_mpa') : T('lg_move')), bar, tk('0', m == null ? String(LIM) : '1'));
    if (m == null) { const pull = st.k === 'pull', a = vm[pull ? 0 : 1]; for (let i = 0; i < n; i++) { const x = a[i] / 10; if (x > LIM) col.array.set(OVER, 3 * i); else ramp(x / LIM, col.array, 3 * i); } legend.append(tk(T('lg_over'))); pose(0); stamp.replaceChildren(h('b', {}, T('st_b', { v: nf(d.max[pull ? 0 : 1]) })), pull ? T('st_pull') : T('st_gas')); }
    else { const a = modes[m]; for (let i = 0; i < n; i++) ramp(Math.hypot(a[3 * i], a[3 * i + 1], a[3 * i + 2]) / 32000, col.array, 3 * i); stamp.replaceChildren(h('b', {}, T('st_hz', { v: d.hz[m] })), T('st_move')); if (!st.play) pose(0.06); }
    col.needsUpdate = true; v.invalidate(); };
  let last = 0; v.onframe = () => { if (mode() == null || !st.play || !st.seen || document.hidden) { last = 0; return false; } const now = performance.now(); if (last) st.t += Math.min(60, now - last) / 1000; last = now; pose(0.06 * Math.sin(st.t * 3.2)); return true; };
  new IntersectionObserver((e) => { st.seen = e.at(-1).isIntersecting; if (st.seen) v.invalidate(); }).observe(box); document.addEventListener('visibilitychange', () => v.invalidate());
  seg($(fig, '.fig-ctl'), T('show'), [['pull', T('v_pull')], ['gas', T('v_gas')], ['s1', T('v_one')], ['s2', T('v_two')], ['s3', T('v_three')]], (k) => { st.k = k; paint(); }).classList.add('turbofan-wrap'); pb.addEventListener('click', () => { st.play = !st.play; pb.textContent = st.play ? T('pause') : T('play'); v.invalidate(); }); $(fig, '.fig-ctl').append(pb);
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), P = [0, 1, 2].map(() => new THREE.Vector3()), bc = new THREE.Vector3(); let tm = 0, dn = null;
  const read = (e) => { if (mode() != null) return; const r = v.canvas.getBoundingClientRect(); nd.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(nd, v.camera); const t = ray.intersectObject(mesh, false)[0]; if (!t) { probe.hidden = true; return; }
    const q = [t.face.a, t.face.b, t.face.c], a = vm[st.k === 'pull' ? 0 : 1]; q.forEach((i, k) => P[k].fromBufferAttribute(pos, i)); THREE.Triangle.getBarycoord(t.point, ...P, bc); const x = (a[q[0]] * bc.x + a[q[1]] * bc.y + a[q[2]] * bc.z) / 10; probe.hidden = false; probe.replaceChildren(h('b', {}, T('mpa', { v: nf(x) })), T('probe', { r: nf(Math.hypot(t.point.y, t.point.z) * 1000) })); };
  const mouse = (e) => e.pointerType === 'mouse';
  v.canvas.addEventListener('pointerdown', (e) => { dn = [e.clientX, e.clientY]; });
  v.canvas.addEventListener('pointerup', (e) => { if (!mouse(e) && dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 10) read(e); });   // a tap, not a turn
  v.canvas.addEventListener('pointermove', (e) => { if (v.dragging) { if (mouse(e) || (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) >= 10)) probe.hidden = true; return; } if (!mouse(e)) return; clearTimeout(tm); tm = setTimeout(() => read(e), 45); });
  v.canvas.addEventListener('pointerleave', (e) => { clearTimeout(tm); if (mouse(e)) probe.hidden = true; });
  paint(); if (box.release) await box.release(); box.classList.add('ready');
}
study('turbofan-shapes', 'turbofan_shapes.json', [['turbofan-fig-shapes', shapes], ['turbofan-fig-blade', (fig, d, T) => new Promise((ok, no) => { const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); blade(fig, d, T).then(ok, no); } }, { rootMargin: '300px' }); io.observe($(fig, '.view')); })]]);
