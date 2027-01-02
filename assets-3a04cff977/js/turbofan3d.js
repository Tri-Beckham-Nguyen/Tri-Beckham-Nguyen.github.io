/* Turbofan project page (preview, 27 Dec 2026): figures drawn in the page from the result files.
   Own SVG charts and three.js views; no charting library.
   Rules kept here: a figure shows only what its result file holds; a reader can read a value only where the study
   computed one (charts snap to computed points; the 3D probe interpolates finite element nodal values inside an element,
   as any post-processor does); revision, mesh level, exaggeration and "calculated" stay on screen with the field.
   If anything goes wrong in a figure, its static table stays and the drawn part is hidden. */
import { breather } from './pace.js';
import { THREE, NS, calm, dot, frame, guard, h, line, nf, reader, s, sectionCaps, colourBar, seen, seg, studio, ticks, viewer, whenWanted } from './lab.js';
import { loadGLB } from './unpack.js';
// the colour bar and the caption lie on the view where there is room, and under it on a phone
export const beside = (box, ...parts) => { const thin = matchMedia('(max-width: 999px)'), put = () => { if (thin.matches) box.after(...parts); else box.append(...parts); for (const p of parts) p.classList.toggle('under', thin.matches); }; put(); thin.addEventListener('change', put); };

const DATA = new URL('../data/turbofan/', import.meta.url);
const GLB = new URL('../models/glb/turbofan/', import.meta.url);
const getJ = (u) => fetch(new URL(u, DATA)).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
/* ---------- 01 burner heat balance ---------- */
guard('fig-burner', async (fig) => {
  const b = (await getJ('turbofan_cycle.json')).burner_heat_balance, c = b.curve, cp = b.cycle_point;
  const S = [['T_equilibrium_chemistry_K', 1, 'equilibrium chemistry'], ['T_constant_cp_1148_K', 2, 'constant hot cp 1,148 J/kg K'], ['T_cycle_relation_K', 3, 'the earlier relation']];
  const xs = c.map((p) => p.fuel_air_ratio), ys = c.flatMap((p) => S.map((k) => p[k[0]]));
  const xt = ticks(Math.min(...xs), Math.max(...xs), 5), yt = ticks(Math.min(...ys) - 20, Math.max(...ys) + 20, 5);
  const xr = [Math.min(xt[0], Math.min(...xs)), Math.max(xt.at(-1), Math.max(...xs))], yr = [yt[0] - (yt[1] - yt[0]), yt.at(-1) + (yt[1] - yt[0]) * 0.5];
  const f = frame(fig.querySelector('.plot'), { w: 760, h: 420, mr: 26, x: [xr[0] - 0.0004, xr[1] + 0.0004], y: yr, xt, yt, xf: (v) => v.toFixed(3), xl: 'Fuel-air ratio at the burner', yl: 'Burner exit temperature, K', label: 'Burner exit temperature against fuel-air ratio, three heat balances' });
  for (const [k, slot] of S) { line(f, c.map((p) => [p.fuel_air_ratio, p[k]]), slot); c.forEach((p) => dot(f, [p.fuel_air_ratio, p[k]], slot, 3)); }
  const fx = cp.study_fuel_air_ratio;
  f.svg.append(s('line', { class: 'ax', x1: f.X(fx), x2: f.X(fx), y1: f.m.t, y2: f.H - f.m.b, 'stroke-dasharray': '2 4' }), s('text', { class: 'lab', x: f.X(fx) + 6, y: f.m.t + 10 }, 'Rev C design point, ' + fx.toFixed(4)));
  f.svg.append(s('circle', { class: 'ring', cx: f.X(fx), cy: f.Y(cp.T_jet_a_equal_heat_K), r: 5.5 }), s('text', { class: 'lab', x: f.X(fx) + 10, y: f.Y(cp.T_jet_a_equal_heat_K) + 16 }, 'At the Jet A'), s('text', { class: 'lab', x: f.X(fx) + 10, y: f.Y(cp.T_jet_a_equal_heat_K) + 31 }, `heating value, ${nf(cp.T_jet_a_equal_heat_K, 0)} K`));
  reader(f, c.map((p) => { const at = Math.abs(p.fuel_air_ratio - fx) < 1e-6; return { x: p.fuel_air_ratio, head: 'Fuel-air ratio ' + p.fuel_air_ratio.toFixed(4) + (at ? ' (the Rev C design point)' : ''), marks: S.map((k) => [p.fuel_air_ratio, p[k[0]]]),
    rows: [...S.map(([k, slot, name]) => ({ slot, text: nf(p[k], 1) + ' K', sub: name })), ...(at ? [{ text: nf(cp.T_jet_a_equal_heat_K, 1) + ' K', sub: 'At the Jet A heating value (adopted)' }] : [])] }; }));
});

/* ---------- 04 Campbell diagram ---------- */
guard('fig-campbell', async (fig) => {
  const c = await getJ('fan_blade_campbell.json'), sp = c.speeds_rpm, keys = Object.keys(sp), top = sp.redline;
  const fmax = Math.max(...keys.flatMap((k) => c.freq_Hz[k])), yt = ticks(0, fmax * 1.04, 6), yr = [0, yt.at(-1) + (yt[1] - yt[0]) * 0.4];
  const f = frame(fig.querySelector('.plot'), { w: 820, h: 500, mr: 64, mt: 62, x: [0, top], y: yr, xt: ticks(0, top, 5), yt, xl: 'Low-pressure shaft speed, rpm', yl: 'Frequency, Hz', label: 'Campbell diagram of the fan blade: six modes against engine orders' });
  const names = { idle: 'idle', design: 'design', redline: 'redline' };
  let row = 0, lastX = -99;
  for (const k of keys) { if (!sp[k]) continue; const px = f.X(sp[k]); row = px - lastX < 46 ? 1 - row : 0; lastX = px;
    f.svg.append(s('line', { class: 'gl', x1: px, x2: px, y1: f.m.t, y2: f.H - f.m.b }), s('text', { x: px > f.W * 0.8 ? px + 4 : px, y: f.m.t - 12 - row * 14, 'text-anchor': px > f.W * 0.8 ? 'end' : 'middle' }, `${names[k] || k} ${nf(sp[k])}`)); }
  for (const n of c.engine_orders) {            // engine order n: n times shaft speed, by definition
    const xe = Math.min(top, yr[1] * 60 / n), ye = n * xe / 60;
    line(f, [[0, 0], [xe, ye]], 0, 'thin');
    f.svg.append(s('text', { class: 'lab', 'data-slot': 0, x: f.X(xe) - (xe < top ? -9 : 30), y: f.Y(ye) + (xe < top ? 16 : -1), 'text-anchor': xe < top ? 'start' : 'end' }, n + 'E'));
  }
  const ends = [];
  c.southwell_fit.forEach((m, i) => {           // the fit of record between the four computed speeds
    const pts = []; for (let k = 0; k <= 60; k++) { const rpm = top * k / 60, w = rpm * 2 * Math.PI / 60; pts.push([rpm, Math.sqrt(m.a_Hz2 + m.b_Hz2_per_rad2s2 * w * w)]); }
    line(f, pts, 1); ends.push([i, f.Y(pts.at(-1)[1])]);
  });
  ends.sort((a, b) => a[1] - b[1]); for (let k = 1; k < ends.length; k++) if (ends[k][1] - ends[k - 1][1] < 13) ends[k][1] = ends[k - 1][1] + 13;
  for (const [i, y] of ends) f.svg.append(s('text', { class: 'lab', 'data-slot': 1, x: f.W - f.m.r + 8, y: y + 4 }, 'mode ' + (i + 1)));
  const stops = [];
  keys.forEach((k) => c.freq_Hz[k].forEach((v, i) => { dot(f, [sp[k], v], 1, 3.5);
    stops.push({ x: sp[k], y: v, head: `Mode ${i + 1} at ${k === '0' ? 'rest' : names[k] + ' speed, ' + nf(sp[k]) + ' rpm'}`, marks: [[sp[k], v]], rows: [{ slot: 1, text: nf(v, 2) + ' Hz', sub: 'computed' }, { text: c.mode_labels_0rpm[i] }] }); }));
  for (const x of c.crossings.filter((q) => q.N1_rpm <= top)) { f.svg.append(s('circle', { class: 'ring', 'data-slot': '0 1', cx: f.X(x.N1_rpm), cy: f.Y(x.freq_Hz), r: 4.5 }));
    stops.push({ on: [0, 1], x: x.N1_rpm, y: x.freq_Hz, head: `Mode ${x.mode} meets engine order ${x.EO}`, marks: [[x.N1_rpm, x.freq_Hz]], rows: [{ text: `${nf(x.N1_rpm)} rpm · ${nf(x.freq_Hz, 2)} Hz`, sub: 'from the fit of record' }] }); }
  reader(f, stops, true);
});

/* ---------- 3D result views ---------- */
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const DIV = ['#1f4fbf', '#6f9be6', '#c8ccd2', '#f0a26b', '#d6402a'].map(hex);     // two hues about a neutral grey: sign of the stress
const SEQ = ['#33415a', '#2f63b3', '#58a6f5', '#dcefff'].map(hex);                // one hue: magnitude
const ramp = (stops, t, out, o) => { t = Math.max(0, Math.min(1, t)) * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(t)), u = t - i; for (let k = 0; k < 3; k++) out[o + k] = stops[i][k] + (stops[i + 1][k] - stops[i][k]) * u; };
const css = (stops, t) => { const o = [0, 0, 0]; ramp(stops, t, o, 0); return `rgb(${o.map((v) => Math.round(v * 255)).join(',')})`; };
const gradient = (stops, a, b) => colourBar(Array.from({ length: 13 }, (_, i) => css(stops, a + (b - a) * i / 12)));

const fieldMaterial = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide,
  vertexShader: `attribute vec3 acol; varying vec3 vC; varying vec3 vN;
    void main() { vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
      vC = acol; vN = normalMatrix * n; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
  // the colour is the legend's colour, dimmed by at most a quarter with the surface angle so the shape reads
  fragmentShader: `varying vec3 vC; varying vec3 vN; void main() { float k = 0.76 + 0.24 * abs(normalize(vN).z); gl_FragColor = vec4(vC * k, 1.0); }` });

function loadMesh(file) {
  return new Promise((ok, bad) => loadGLB(new URL(file, GLB).href).then((g) => {
    let mesh = null; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    if (!mesh) return bad(new Error('no mesh in ' + file));
    const src = mesh.geometry, pos = src.attributes.position, n = pos.count, out = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); out[3 * i] = v.x; out[3 * i + 1] = v.y; out[3 * i + 2] = v.z; }
    const geo = new THREE.BufferGeometry(); geo.setIndex(src.index); geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
    geo.setAttribute('acol', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    ok({ geo, attr: (name) => src.attributes[name.toLowerCase()], n });
  }).catch(bad));
}

/* One sector is repeated about x. Its two cut faces meet their neighbours, so the surface normals there are averaged
   with the neighbour's: otherwise each joint shows as a line of light. Returns how many vertices were joined. */
async function weldCyclic(geo, N) {   // in short pieces, so the page keeps scrolling
  const air = breather();
  const p = geo.attributes.position.array, n = geo.attributes.normal.array, cnt = p.length / 3, th = 2 * Math.PI / N, c = Math.cos(th), s = Math.sin(th), cell = 2e-4, map = new Map();
  const K = (a, b, d) => a + ',' + b + ',' + d, R = (x) => Math.round(x / cell);
  for (let i = 0; i < cnt; i++) { if (i % 200 === 0) await air(); const k = K(R(p[3 * i]), R(p[3 * i + 1]), R(p[3 * i + 2])); let a = map.get(k); if (!a) map.set(k, a = []); a.push(i); }
  let joined = 0;
  for (let i = 0; i < cnt; i++) {
    if (i % 100 === 0) await air();
    const x = p[3 * i], y = p[3 * i + 1] * c - p[3 * i + 2] * s, z = p[3 * i + 1] * s + p[3 * i + 2] * c, cx = R(x), cy = R(y), cz = R(z); let j = -1, best = 3.6e-9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) for (const q of map.get(K(cx + a, cy + b, cz + d)) || []) { const e = (p[3 * q] - x) ** 2 + (p[3 * q + 1] - y) ** 2 + (p[3 * q + 2] - z) ** 2; if (e < best) { best = e; j = q; } }
    if (j < 0 || j === i) continue;
    let X = n[3 * i] + n[3 * j], Y = n[3 * i + 1] * c - n[3 * i + 2] * s + n[3 * j + 1], Z = n[3 * i + 1] * s + n[3 * i + 2] * c + n[3 * j + 2]; const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
    n[3 * j] = X; n[3 * j + 1] = Y; n[3 * j + 2] = Z; n[3 * i] = X; n[3 * i + 1] = Y * c + Z * s; n[3 * i + 2] = -Y * s + Z * c; joined++;
  }
  geo.attributes.normal.needsUpdate = true; return joined;
}

/* ---------- 03 fan disc stress field ---------- */
guard('fig-disc', async (fig) => {
  const rec = await getJ('fan_disc_field.json'), box = fig.querySelector('.view');
  const size = { 'H10.5': '0.9 MB', H7: '1.8 MB' };
  whenWanted(box, 'mesh level H10.5, ' + size['H10.5'], async () => {
    const v = viewer(box, { az: 0.62, el: 0.3 }), N = rec.loads.slots, mat = fieldMaterial(), cache = {};
    const state = { level: 'H10.5', q: 'hoop', live: false }, Q = { hoop: ['_HOOP_MPA', 'Hoop stress', 'hoop_range_surface_MPa'], vm: ['_VM_MPA', 'Von Mises stress', 'vm_range_surface_MPa'] }, low = { hoop: 'hoop stress', vm: 'von Mises stress' };
    const rot = Array.from({ length: N }, (_, k) => new THREE.Matrix4().makeRotationX(k * 2 * Math.PI / N)), inv = rot.map((m) => m.clone().invert());
    const legend = h('div', { class: 'legend' }), probe = h('div', { class: 'probe', hidden: '' }), stamp = h('div', { class: 'stamp' });
    box.append(probe); beside(box, legend, stamp);
    let inst = null;
    const paint = () => {
      const L = cache[state.level], [name, title, rk] = Q[state.q], a = L.attr(name), live = L.attr('_LIVE'), col = L.geo.attributes.acol, r = rec.levels[state.level][rk];
      const m = Math.max(Math.abs(r[0]), Math.abs(r[1]));
      for (let i = 0; i < L.n; i++) { const x = a.getX(i); if (state.q === 'hoop') ramp(DIV, 0.5 + 0.5 * x / m, col.array, 3 * i); else ramp(SEQ, (x - r[0]) / (r[1] - r[0]), col.array, 3 * i);
        if (state.live && live.getX(i) < 0.5) for (let k = 0; k < 3; k++) col.array[3 * i + k] = col.array[3 * i + k] * 0.22 + 0.05; }
      col.needsUpdate = true; probe.hidden = true;
      const bar = state.q === 'hoop' ? gradient(DIV, 0.5 + 0.5 * r[0] / m, 0.5 + 0.5 * r[1] / m) : gradient(SEQ, 0, 1);
      const zero = state.q === 'hoop' ? (0 - r[0]) / (r[1] - r[0]) * 100 : null;
      legend.replaceChildren(h('p', {}, title + ', MPa'), Object.assign(h('div', { class: 'bar' }), { style: 'background:' + bar }), (() => { const t = h('div', { class: 'tk', style: 'position:relative;height:1.2em' });
        t.append(h('span', {}, nf(r[0], 0))); if (zero != null) t.append(Object.assign(h('span', {}, '0'), { style: `position:absolute;left:${zero.toFixed(1)}%;transform:translateX(-50%)` })); t.append(h('span', {}, nf(r[1], 0))); return t; })());
      const lv = rec.levels[state.level];
      stamp.replaceChildren(h('b', {}, rec.revision), ` · finite element result · mesh level ${state.level}, ${nf(lv.nodes)} nodes · true shape, no exaggeration` + (state.live ? ' · lit: the live section the burst average is taken over' : ''));
      v.invalidate();
    };
    const use = async (level) => {
      if (!cache[level]) { const L = await loadMesh(`fan_disc_field_${level}.glb`); L.joined = await weldCyclic(L.geo, N); cache[level] = L; }
      if (inst) v.scene.remove(inst);
      inst = new THREE.InstancedMesh(cache[level].geo, mat, N); rot.forEach((m, k) => inst.setMatrixAt(k, m)); inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere();
      v.scene.add(inst); if (!v.fitted) { v.fit(inst.boundingSphere, 0.74); v.fitted = true; }
      state.level = level; paint();
    };
    await use('H10.5');
    const ctl = fig.querySelector('.fig-ctl'), msg = box.querySelector('.view-msg');
    seg(ctl, 'Stress', [['hoop', 'Hoop'], ['vm', 'Von Mises']], (k) => { state.q = k; paint(); });
    seg(ctl, 'Mesh level', Object.keys(rec.levels).map((k) => [k, `${k} · ${nf(rec.levels[k].nodes)} nodes`]), (k) => { if (!cache[k]) { box.classList.remove('ready'); msg.textContent = `Loading mesh level ${k}, ${size[k] || ''}`; } use(k).then(() => box.classList.add('ready')); });
    const lb = h('button', { type: 'button', class: 'btn', 'aria-pressed': 'false' }, 'Show the live section'); lb.addEventListener('click', () => { state.live = !state.live; lb.setAttribute('aria-pressed', String(state.live)); paint(); }); ctl.append(lb);
    // probe: the value under the pointer, interpolated inside the element face from its nodal values
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), bc = new THREE.Vector3(), P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], lp = new THREE.Vector3();
    let timer = 0;
    const read = (e) => {
      const r = v.canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); ray.setFromCamera(ndc, v.camera);
      const hit = ray.intersectObject(inst, false)[0]; if (!hit) { probe.hidden = true; return; }
      const L = cache[state.level], pos = L.geo.attributes.position, f = hit.face, a = L.attr(Q[state.q][0]);
      lp.copy(hit.point).applyMatrix4(inv[hit.instanceId]); [f.a, f.b, f.c].forEach((i, k) => P[k].fromBufferAttribute(pos, i)); THREE.Triangle.getBarycoord(lp, P[0], P[1], P[2], bc);
      const val = a.getX(f.a) * bc.x + a.getX(f.b) * bc.y + a.getX(f.c) * bc.z, rad = Math.hypot(lp.y, lp.z) * 1000, lv = L.attr('_LIVE').getX(f.a) > 0.5;
      probe.hidden = false; probe.replaceChildren(h('b', {}, `${nf(val, 0)} MPa`), ` ${low[state.q]} · radius ${nf(rad, 0)} mm` + (lv ? ' · live section' : ''));
    };
    v.canvas.addEventListener('pointermove', (e) => { if (v.dragging) { probe.hidden = true; return; } clearTimeout(timer); timer = setTimeout(() => read(e), 45); });
    v.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') read(e); });
    v.canvas.addEventListener('pointerleave', () => { clearTimeout(timer); probe.hidden = true; });
    window.__disc = { v, state, joined: () => cache[state.level].joined, levels: () => Object.keys(cache), tris: () => inst.count * cache[state.level].geo.index.count / 3 };
  });
});

/* ---------- 05 fan blade mode shapes ---------- */
guard('fig-modes', async (fig) => {
  const rec = await getJ('fan_blade_modes.json'), box = fig.querySelector('.view');
  whenWanted(box, 'the blade and eight mode shapes, 1.8 MB', async () => {
    const L = await loadMesh('fan_blade_modes.glb'), v = viewer(box, { up: 'z', az: -0.95, el: 0.12 });
    const base = L.geo.attributes.position.array.slice(), pos = L.geo.attributes.position, col = L.geo.attributes.acol, amp = 0.05 * rec.radial_span_m;
    const ghostGeo = new THREE.BufferGeometry(); ghostGeo.setIndex(L.geo.index); ghostGeo.setAttribute('position', new THREE.BufferAttribute(base, 3));
    const ghost = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ color: 0x2c333c, depthWrite: false, side: THREE.DoubleSide })); ghost.renderOrder = -1; v.scene.add(ghost);   // drawn first, behind: it never tints the result's colours
    v.scene.add(new THREE.Mesh(L.geo, fieldMaterial()));   // the legend's own colours
    ghostGeo.computeBoundingSphere(); v.fit(ghostGeo.boundingSphere, 1.0);
    const state = { mode: 1, speed: '0', phase: Math.PI / 2, play: !calm }; let shape = null, t0 = performance.now(), visible = true;
    const legend = h('div', { class: 'legend' }), stamp = h('div', { class: 'stamp' }), out = fig.querySelector('.fig-s');
    legend.append(h('p', {}, 'Relative displacement'), Object.assign(h('div', { class: 'bar' }), { style: 'background:' + gradient(SEQ, 0, 1) }), (() => { const t = h('div', { class: 'tk' }); t.append(h('span', {}, '0'), h('span', {}, '1 (largest)')); return t; })());
    beside(box, legend, stamp);
    // surface normals are worked out once per shape, at rest and at each extreme, and blended in between (cheap per frame)
    const nor = L.geo.attributes.normal, n0 = nor.array.slice(); let nPlus = n0, nMinus = n0;
    const extreme = (sign) => { const a = shape.array; for (let i = 0; i < base.length; i++) pos.array[i] = base[i] + sign * amp * a[i]; L.geo.computeVertexNormals(); return nor.array.slice(); };
    const pose = () => { const sn = Math.sin(state.phase), k = amp * sn, a = shape.array, to = sn >= 0 ? nPlus : nMinus, u = Math.abs(sn), n = nor.array;
      for (let i = 0; i < base.length; i++) { pos.array[i] = base[i] + k * a[i]; n[i] = n0[i] + (to[i] - n0[i]) * u; } pos.needsUpdate = true; nor.needsUpdate = true; };
    const pick = () => {
      const m = rec.modes.find((x) => x.mode === state.mode && x.speed === state.speed); shape = L.attr(m.attribute);
      for (let i = 0; i < L.n; i++) ramp(SEQ, Math.hypot(shape.getX(i), shape.getY(i), shape.getZ(i)), col.array, 3 * i);
      col.needsUpdate = true;
      nPlus = extreme(1); nMinus = extreme(-1);
      out.textContent = `Mode ${m.mode}: ${nf(m.freq_Hz, 2)} Hz ${state.speed === '0' ? 'at rest' : 'at redline'}. ${m.label_0rpm.replace(/^./, (c) => c.toUpperCase())} (label from the shape at rest).`;
      stamp.replaceChildren(h('b', {}, rec.revision), ` · finite element result, linear, dovetail flanks fixed · shape mesh, ${nf(rec.mesh.nodes)} nodes · exaggerated: the largest displacement is drawn as 5 % of the blade span (${nf(amp * 1000, 0)} mm); a mode shape has no physical amplitude · motion slowed to one cycle in 2.4 s`);
      pose(); v.invalidate();
    };
    v.onframe = () => { if (!(state.play && visible)) return false; state.phase = Math.PI / 2 + (performance.now() - t0) / 2400 * 2 * Math.PI; pose(); return true; };
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) v.invalidate(); }).observe(box);
    const ctl = fig.querySelector('.fig-ctl');
    seg(ctl, 'Mode', [1, 2, 3, 4].map((m) => [m, String(m)]), (m) => { state.mode = m; pick(); });
    seg(ctl, 'Speed', [['0', 'At rest'], ['redline', 'Redline']], (k) => { state.speed = k; pick(); });
    const pb = h('button', { type: 'button', class: 'btn' }, state.play ? 'Pause' : 'Play'), sl = h('input', { type: 'range', min: 0, max: 360, step: 5, value: 90, 'aria-label': 'Phase of the vibration cycle in degrees (pause first)' });
    sl.disabled = state.play;
    pb.addEventListener('click', () => { state.play = !state.play; pb.textContent = state.play ? 'Pause' : 'Play'; sl.disabled = state.play; if (state.play) t0 = performance.now(); else { state.phase = Math.PI / 2; sl.value = 90; pose(); } v.invalidate(); });
    sl.addEventListener('input', () => { state.phase = sl.value * Math.PI / 180; pose(); v.invalidate(); });
    const ph = h('label', { class: 'pair' }, 'Phase '); ph.append(sl); ctl.append(pb, ph);
    pick();
    window.__modes = { v, state };
  });
});

/* ---------- the engine itself, turnable, at the top of the page ---------- */
const FINISH = [[/Aluminum/, 0xc4c8cd, 0.46], [/Titanium/, 0x8d877e, 0.42], [/Steel_4340|Maraging/, 0x6c7077, 0.36], [/SS_304/, 0x9da1a6, 0.38], [/Inconel|Waspaloy/, 0x5f5a52, 0.48]];
const PART_FINISH = { fan_case: [0x4a4744, 0.62], fan_frame: [0x77726a, 0.5], inlet_cowl: [0xc9cdd2, 0.58], fan_cowl: [0xc9cdd2, 0.52], core_cowl: [0xb9bdc2, 0.52], thrust_reverser: [0xbfc3c8, 0.52] };
const SHELLS = ['inlet_cowl', 'fan_cowl', 'fan_case', 'accessories', 'thrust_reverser', 'core_cowl', 'externals'];
guard('fig-engine', async (fig) => {
  const box = fig.querySelector('.view'), ctl = fig.querySelector('.fig-ctl');
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return;
  const go = () => new Promise((ok, bad) => {
    const wideMQ = matchMedia('(min-width: 900px)'), SHIFT = 0.36; const v = viewer(box, { az: 0.72, el: 0.2, stencil: true, shift: () => (wideMQ.matches ? SHIFT : 0) }); studio(v); v.renderer.localClippingEnabled = true;
    loadGLB(new URL('../models/glb/turbofan_revD_display_fine.glb', import.meta.url).href).then((g) => {
      const units = new Map(), cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), shells = [];
      g.scene.traverse((o) => { if (!o.isMesh) return; const u = (o.name || '').replace(/_\d+$/, ''), src = (o.material && o.material.name) || '';
        const fin = PART_FINISH[u] || (FINISH.find(([re]) => re.test(src)) || [0, 0x8f949a, 0.45]).slice(1);
        if (!units.has(u)) units.set(u, { color: fin[0], meshes: [], mat: new THREE.MeshStandardMaterial({ color: fin[0], metalness: 1, roughness: fin[1], side: THREE.DoubleSide }) });
        const un = units.get(u); o.material = un.mat; un.meshes.push(o); if (SHELLS.includes(u)) shells.push(o); });
      v.scene.add(g.scene); g.scene.updateMatrixWorld(true);
      const all = new THREE.Box3().setFromObject(g.scene), core = new THREE.Box3(); for (const [u, un] of units) if (!SHELLS.includes(u)) un.meshes.forEach((o) => core.expandByObject(o));
      const frame = (b) => v.fitBox(b, 0.86);
      let caps = null;
      const set = (mode) => {
        if (mode === 'cut' && !caps) caps = sectionCaps(v, [...units.values()], cut, all.getSize(new THREE.Vector3()).length() * 1.2);
        if (caps) caps.show(mode === 'cut');
        for (const un of units.values()) { un.mat.clippingPlanes = mode === 'cut' ? [cut] : []; un.mat.needsUpdate = true; }
        shells.forEach((o) => { o.visible = mode !== 'core'; });
        v.az = mode === 'cut' ? 1.2 : v.az0; v.el = mode === 'cut' ? 0.16 : v.el0; frame(mode === 'core' ? core : all, mode === 'core' ? 0.6 : 0.66);
      };
      seg(ctl, 'Show', [['all', 'Whole engine'], ['cut', 'Cut in half'], ['core', 'Without the cowls']], set);
      frame(all, 0.66);
      // the still stays up until the live model is compiled and drawn; then the two cross-fade
      const shown = () => { v.invalidate(); requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('ready'); fig.classList.add('live'); })); window.__engine = { v, parts: units.size, set, still: (w = 1600, hh = 900, shifted = true) => v.still(w, hh, () => frame(all), shifted ? SHIFT : 0) }; ok(); };
      (v.renderer.compileAsync ? v.renderer.compileAsync(v.scene, v.camera) : Promise.resolve()).then(shown, shown);
    }).catch(bad);
  }).catch((e) => { console.error(e); fig.classList.remove('live'); });
  if (matchMedia('(min-width: 720px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) go();   // phones and reduced motion keep the still until asked
  else { const b = h('button', { type: 'button', class: 'btn' }, 'Turn the model (3 MB)'); b.addEventListener('click', () => { b.remove(); go(); }); ctl.append(b); }
});
export { FINISH, PART_FINISH, SEQ, ramp, gradient, fieldMaterial, loadMesh, getJ };
