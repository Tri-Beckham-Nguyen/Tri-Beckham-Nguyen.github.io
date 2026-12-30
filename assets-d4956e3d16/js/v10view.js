/* V10 engine, current design build (preview, DRAFT model): turnable, cut on the record's section plane, or drawn apart.
   Everything here comes from the display model and its record file; nothing is posed by hand. */
import { THREE, h, seg, studio, viewer, sectionCaps, guard, calm } from './lab.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';

const BASE = new URL('../models/glb/v10/', import.meta.url);
// engine frame (mm) to the file's world axes (m): the same turn the model's root node makes
const dir = (a) => new THREE.Vector3(a[0], a[2], -a[1]);
const pnt = (a) => dir(a).multiplyScalar(0.001);
// finish per material class of the record; the class names are the model's own
const FINISH = { 'cast aluminium': [0xb3aea6, 0.78, 0.55], 'machined aluminium': [0xdfe3e8, 0.24, 1], magnesium: [0xd2d1c6, 0.82, 0.25], steel: [0x6f7782, 0.32, 1], 'nickel alloy': [0xb39a7c, 0.46, 0.9], titanium: [0xa39b9c, 0.4, 1],
  'copper alloy': [0xc98f55, 0.38, 1], 'tungsten alloy': [0x585c66, 0.34, 1], 'carbon composite': [0x1d1f23, 0.5, 0.1], polymer: [0x6e4f3c, 0.72, 0], other: [0x55647e, 0.6, 0.1] };

// drawn apart, by sub-assembly. Each rule: [test on the part name, direction, distance in mm]. A direction 'bank' is the bore
// axis of the bank the part lies on; 'side' is straight out from that bank. First rule that matches wins.
const UP = [0, 0, 1], DOWN = [0, 0, -1], FRONT = [-1, 0, 0], REAR = [1, 0, 0];
const APART = [
  ['block', /^bh_block$/, UP, 0],
  ['bedplate', /^bh_bedplate$/, DOWN, 300],
  ['heads', /^bh_head_/, 'bank', 383],
  ['pistons and rods', /^(piston|pin|clip|ring\d|rod|cap|bolt|bush|be_shell)_/, 'bank', 275],
  ['crankshaft', /^(crankshaft|cw_|cwbolt_|main_shell_|thrust_|nose_plug|quill|seal_sleeve)/, DOWN, 150],
  ['valves and followers', /^vt_(c\d+_|pivot_gallery_)/, 'bank', 601],
  ['camshafts', /^vt_(camshaft|quill)_/, 'bank', 691],
  ['cam covers', /^cdp_cam_cover_/, 'bank', 834],
  ['plugs and coils', /^cfi_(plug|coil|loom)_/, 'bank', 1046],
  ['front gears', /^(vt_.*(gear|idler)|cdp_(idler|head_idler|gear_(?!case)|transfer_cap))/, FRONT, 250],
  ['gear case cover', /^cdp_gear_case_cover$/, FRONT, 420],
  ['airbox', /^ie_airbox_/, UP, 700],
  ['intake and fuel', /^(ie_(tb|tplate|runner|trumpet|tshaft|throttle|tps|carrier|post|actuator|actrod)|cfi_(injector|rail|regulator))/, UP, 400],
  ['exhausts', /^ie_(exflange|primary|collector|heat_shield)/, 'side', 430],
  ['clutch', /^cfi_/, REAR, 300],
];

// the crank angle the chart below is on; the model takes the same angle, so one control drives both
let cycleNow = null, onAngle = null;
window.addEventListener('v10-angle', (ev) => { cycleNow = ev.detail; if (onAngle) onAngle(ev.detail); });

/* Motion of the crank train, exactly as the record's motion block prescribes ("how"): every move is from the pose the model is drawn
   at. Crankshaft parts turn ratio x (a - rest) about the crank axis; piston parts slide along their bore by the piston table; each rod
   group keeps its big end on the crank pin and its small end on the piston. Valves, followers, cams and gears are not moved here. */
const motionOf = (rec, cyc, byName) => {
  const M = rec.motion, rest = M.rest_pose.cycle_deg, V = (a) => new THREE.Vector3(a[0], a[1], a[2]), R = Math.PI / 180;
  const tab = (name, a) => { const t = cyc[name], n = t.length; a = ((a % n) + n) % n; const i = Math.floor(a), u = a - i; return u < 1e-9 ? t[i] : t[i] * (1 - u) + t[(i + 1) % n] * u; };
  // what turns now: the nodes rigidly on the crank at ratio 1 (crankshaft group and the clutch). Gears, pump drives and cams are held.
  const rot = M.rotate.filter((r) => r.ratio === 1 && /^(crank_train|clutch_fuel_ignition)\//.test(r.node)).map((r) => ({ m: byName.get(r.node), c: V(r.point_mm), ax: V(r.direction).normalize(), ratio: r.ratio }));
  const sl = M.slide.filter((r) => r.table === 'piston_mm').map((r) => ({ m: byName.get(r.node), d: V(r.direction), off: r.table_offset_deg, rest: r.rest_mm, cyl: r.cylinder }));
  const rods = M.rods.map((r) => { const p = sl.find((x) => x.cyl === r.cylinder); return { ms: r.nodes.map((n) => byName.get(n)), B0: V(r.big_end_rest_mm), S0: V(r.small_end_rest_mm), c: V(r.crank_centre_mm), ax: V(r.crank_direction).normalize(), p, len: r.rod_length_mm }; });
  const missing = [...rot, ...sl].filter((x) => !x.m).length + rods.reduce((n, r) => n + r.ms.filter((m) => !m).length + (r.p ? 0 : 1), 0);
  const q = new THREE.Quaternion(), B = new THREE.Vector3(), S = new THREE.Vector3(), u0 = new THREE.Vector3(), u = new THREE.Vector3(), x = new THREE.Vector3();
  const turn = (m, c) => { m.mp.copy(m.base).sub(c).applyQuaternion(q).add(c); m.mq.copy(q).multiply(m.q0); };
  const rodAt = (r, a) => { q.setFromAxisAngle(r.ax, (a - rest) * R); B.copy(r.B0).sub(r.c).applyQuaternion(q).add(r.c); S.copy(r.S0).addScaledVector(r.p.d, tab('piston_mm', a - r.p.off) - r.p.rest); };
  const pose = (a) => {
    for (const r of rot) { q.setFromAxisAngle(r.ax, r.ratio * (a - rest) * R); turn(r.m, r.c); }
    for (const p of sl) p.m.mp.copy(p.m.base).addScaledVector(p.d, tab('piston_mm', a - p.off) - p.rest);
    for (const r of rods) { rodAt(r, a); u0.copy(r.S0).sub(r.B0); u.copy(S).sub(B); q.setFromAxisAngle(r.ax, Math.atan2(r.ax.dot(x.copy(u0).cross(u)), u0.dot(u)));
      for (const m of r.ms) { m.mp.copy(m.base).sub(r.B0).applyQuaternion(q).add(B); m.mq.copy(q).multiply(m.q0); } }
  };
  // largest difference between the posed centre distance of any rod and the record's rod length, over the whole cycle, mm
  const rodCheck = () => { let worst = 0; for (let a = 0; a < 720; a++) for (const r of rods) { rodAt(r, a); worst = Math.max(worst, Math.abs(S.distanceTo(B) - r.len)); } return worst; };
  return { pose, rodCheck, missing, moving: rot.length + sl.length + rods.reduce((n, r) => n + r.ms.length, 0), rest, status: M.status };
};

guard('fig-v10', async (fig) => {
  if (document.documentElement.dataset.v10model === 'off') return;   // build switch: this build ships the stills and the charts, not the model
  const box = fig.querySelector('.view'), ctl = fig.querySelector('.fig-ctl'), msg = box.querySelector('.view-msg');
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return;
  const dock = document.getElementById('v10-dock'), cyc = document.getElementById('cycle'), home = fig.querySelector('.stagebox');
  let docked = false, loaded = false, onDock = null, refit = null;
  const place = () => { if (!dock) return; const d = cyc.getBoundingClientRect().top < innerHeight * 0.6; if (d === docked) return; docked = d;
    (d ? dock.querySelector('.dock-stage') : home).append(box);
    if (loaded) { fig.classList.toggle('live', !d); dock.classList.toggle('live', d); }
    if (d && onDock) onDock(); if (refit) setTimeout(refit, 80); };
  addEventListener('scroll', place, { passive: true }); addEventListener('resize', place); place();
  const go = async () => {
    const rec = await fetch(new URL('v10_current_build_DRAFT.json', BASE)).then((r) => r.json());
    const wideMQ = matchMedia('(min-width: 900px)'), SHIFT = 0.36, inHero = () => wideMQ.matches && !docked && !!fig.closest('.pj-head');
    // the caption and the view buttons lie over the foot of the stage: the picture is drawn above that band
    const LIFT = () => { const hh = box.clientHeight || 1, st = box.querySelector('.stamp'); if (!st || getComputedStyle(st).position !== 'absolute') return 0; return Math.min(0.16, (hh - st.offsetTop) / hh / 2); };
    const v = viewer(box, { az: 2.2, el: 0.3, stencil: true, shift: () => (inHero() ? SHIFT : 0), lift: () => LIFT() }); studio(v); v.renderer.localClippingEnabled = true;
    // the file is fetched with its progress on screen, then parsed; the three times are kept for checking
    const T = { start: performance.now() }, note = h('p', { class: 'stamp load' }, 'Loading the model'); box.append(note);
    const res = await fetch(new URL('v10_current_build_DRAFT.glb', BASE)), total = +res.headers.get('content-length') || 0, rd = res.body && res.body.getReader ? res.body.getReader() : null;
    let buf;
    if (rd) { const chunks = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; note.textContent = total ? `Loading the model, ${Math.round(100 * got / total)} %` : `Loading the model, ${(got / 1048576).toFixed(1)} MB`; }
      const all8 = new Uint8Array(got); let at = 0; for (const c of chunks) { all8.set(c, at); at += c.length; } buf = all8.buffer; } else buf = await res.arrayBuffer();
    T.fetched = performance.now(); note.textContent = 'Preparing the model'; await new Promise((ok) => setTimeout(ok, 30));   // let the line draw before the parse holds the page
    const g = await new GLTFLoader().parseAsync(buf, new URL('.', new URL('v10_current_build_DRAFT.glb', BASE)).href); T.parsed = performance.now();
    const mats = new Map(), parts = [];
    g.scene.traverse((o) => {
      if (o.userData && o.userData.name && o.userData.name.includes('/')) parts.push(o);
      if (!o.isMesh) return;
      const n = o.material.name, f = FINISH[n] || [o.material.color.getHex(), o.material.roughness, o.material.metalness];
      if (!mats.has(n)) mats.set(n, { color: f[0], meshes: [], mat: new THREE.MeshStandardMaterial({ color: f[0], roughness: f[1], metalness: f[2], side: THREE.DoubleSide }) });
      const m = mats.get(n); o.material = m.mat; m.meshes.push(o);
    });
    v.scene.add(g.scene); g.scene.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(g.scene);
    const toEngine = (w) => [w.x * 1000, -w.z * 1000, w.y * 1000];                       // world (m) back to the engine frame (mm)
    const bankAxis = rec.section.bore_axis.direction, sy = bankAxis[1], sz = bankAxis[2];  // bank A bore axis; bank B mirrors it in y

    // sections: the record's planes. keep = +1 keeps the side the record's normal points to, -1 the other
    const plane = (S, keep) => { const N = dir(S.normal).normalize().multiplyScalar(keep); return new THREE.Plane(N, -N.dot(pnt(S.point_mm))); };
    const cuts = { cut: plane(rec.section.default, 1), across: plane(rec.section.across_the_crank, -1) }, capsFor = {};

    // drawn apart: every part goes with its sub-assembly; parts no rule names follow the group their record puts them in
    const recGroup = new Map(); for (const p of rec.packages) for (const gr of p.explode_groups || []) for (const n of gr.nodes) recGroup.set(n, gr);
    const groups = new Map(), moves = [], byName = new Map(), c = new THREE.Vector3(), bb = new THREE.Box3();
    for (const o of parts) {
      const name = o.userData.name.split('/')[1]; bb.setFromObject(o); const e = toEngine(bb.getCenter(c)), A = e[1] >= 0;
      let rule = APART.find((r) => r[1].test(name)), label, by;
      if (rule) { const d = rule[2] === 'bank' ? [0, A ? sy : -sy, sz] : rule[2] === 'side' ? [0, A ? 1 : -1, 0] : rule[2];
        label = rule[0] + (typeof rule[2] === 'string' ? (A ? ' A' : ' B') : ''); by = new THREE.Vector3(...d).multiplyScalar(rule[3]); }
      else { const gr = recGroup.get(o.userData.name) || { group: 'stays', axis: [0, 0, 1], distance_mm: 0 }; const side = /^side/.test(gr.group);
        label = 'pumps and bodies, ' + gr.group; by = new THREE.Vector3(...gr.axis).multiplyScalar(side ? 250 : /front/.test(gr.group) ? 600 : gr.distance_mm); if (side) by.z -= 170; }
      if (!groups.has(label)) groups.set(label, { label, by, pts: [] });
      const G = groups.get(label); for (let i = 0; i < 8; i++) G.pts.push(toEngine(c.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)));
      const mv = { o, base: o.position.clone(), q0: o.quaternion.clone(), mp: o.position.clone(), mq: o.quaternion.clone(), by }; moves.push(mv); byName.set(o.userData.name, mv);
    }
    // Overlaps between sub-assemblies when drawn apart by amount k: two groups are apart if some axis separates all their part boxes.
    // Axes tried: the engine's three, each bank's bore axis and the direction square to it. Zero pairs is the rule.
    const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, sy, sz], [0, -sy, sz], [0, sz, -sy], [0, sz, sy]];
    const overlaps = (k = 1) => { const G = [...groups.values()].map((gr) => ({ label: gr.label, span: AX.map((a) => { let lo = Infinity, hi = -Infinity; const off = (a[0] * gr.by.x + a[1] * gr.by.y + a[2] * gr.by.z) * k;
        for (const p of gr.pts) { const t = a[0] * p[0] + a[1] * p[1] + a[2] * p[2] + off; if (t < lo) lo = t; if (t > hi) hi = t; } return [lo, hi]; }) }));
      const pairs = []; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { let gap = -Infinity; AX.forEach((_, n) => { gap = Math.max(gap, G[i].span[n][0] - G[j].span[n][1], G[j].span[n][0] - G[i].span[n][1]); }); if (gap < 0.5) pairs.push(`${G[i].label} x ${G[j].label} (${gap.toFixed(0)} mm)`); }
      return { groups: G.length, count: pairs.length, pairs }; };

    const corners = [...groups.values()].flatMap((gr) => gr.pts.map((q) => ({ at: pnt(q), by: dir([gr.by.x, gr.by.y, gr.by.z]).multiplyScalar(0.001) })));
    const cloud = corners.map(() => new THREE.Vector3()), frame = (k, frac = 0.8, keep = null) => { corners.forEach((q, i) => cloud[i].copy(q.at).addScaledVector(q.by, k)); v.fitPoints(keep ? cloud.filter((q) => keep.distanceToPoint(q) > -0.02) : cloud, frac * (inHero() ? 0.74 : 1) * (1 - 2 * LIFT())); };
    let t = 0, target = 0, lastLift = 0;
    const apart = (k) => { for (const m of moves) { m.o.position.copy(m.mp).addScaledVector(m.by, k); m.o.quaternion.copy(m.mq); } };
    v.onframe = () => { if (t === target) return false; t = calm ? target : t + Math.sign(target - t) * Math.min(Math.abs(target - t), 0.03); const e = t * t * (3 - 2 * t); apart(e);
      frame(e); return t !== target; };
    const VIEW = { all: [2.2, 0.3], cut: [1.25, 0.5], across: [0.5, 0.12], apart: [2.35, 0.26] };
    let mode = 'all', repose = null;
    const airbox = parts.filter((o) => /\/ie_airbox_/.test(o.userData.name)), NOTE = () => (mode === 'across' && airbox.length ? ' · airbox not drawn in this view' : '');
    const fracFor = (m) => (cuts[m] ? (m === 'cut' && inHero() ? 0.72 : 0.86) : 0.8);   // in the hero the lengthwise section is drawn smaller, clear of the heading text
    const set = (m) => { const cut = cuts[m]; mode = m; if (repose) repose();
      if (cut) { t = target = 0; } apart(t * t * (3 - 2 * t)); g.scene.updateMatrixWorld(true);
      if (cut && !capsFor[m]) capsFor[m] = sectionCaps(v, [...mats.values()], cut, 3);
      for (const k in capsFor) capsFor[k].show(k === m);
      for (const x of mats.values()) { x.mat.clippingPlanes = cut ? [cut] : []; x.mat.needsUpdate = true; }
      for (const o of airbox) o.visible = m !== 'across';   // across the crank the hollow airbox shows only its dark inside wall: it is left out there, and the caption says so
      if (!repose) stamp.textContent = STAMP0 + NOTE();
      [v.az, v.el] = VIEW[m]; v.az0 = v.az; v.el0 = v.el; target = m === 'apart' ? 1 : 0;
      if (t === target) frame(t, fracFor(m), cut); v.invalidate(); };
    const show = seg(ctl, 'Show', [['all', 'Whole engine'], ['cut', 'Section along bank A'], ['across', 'Section across the crank'], ['apart', 'Drawn apart']], set);
    frame(0);
    const STAMP0 = 'Draft display model, 27 Dec 2026 · display mesh, not for measurement · ' + rec.parts + ' parts', stamp = h('p', { class: 'stamp' }, STAMP0); note.remove(); box.append(stamp); v.resize();
    // motion: needs the parts to sit directly in the engine frame (package nodes untouched), and every named node present
    refit = () => { frame(t * t * (3 - 2 * t), fracFor(mode), cuts[mode] || null); v.invalidate(); };
    onDock = () => { if (mode === 'all' || mode === 'apart') { const b = show.querySelectorAll('button')[1]; if (b) b.click(); } };   // beside the chart the engine is shown in section
    if (docked) onDock();
    let motion = null;
    if (rec.motion && parts.every((o) => o.parent.position.lengthSq() === 0 && o.parent.quaternion.w === 1)) {
      const cyc = await fetch(new URL('../../../data/v10/engine_cycle_current_build.json', BASE)).then((r) => r.json());
      const mo = motionOf(rec, cyc, byName);
      if (!mo.missing) { motion = mo;
        // The crank gear is held, so motion is shown only in the two sections, where the front gear train is out of sight.
        const BASE_STAMP = stamp.textContent; let lastA = mo.rest;
        repose = () => { const live = mode === 'cut' || mode === 'across'; mo.pose(live ? lastA : mo.rest);
          stamp.textContent = live ? `${BASE_STAMP} · crank angle ${lastA}° · crank, rods and pistons in motion; valve gear and drives not yet animated · calculated, not tested${NOTE()}` : BASE_STAMP; const L = LIFT(); if (Math.abs(L - lastLift) > 0.004) { lastLift = L; v.resize(); if (refit) refit(); } };
        onAngle = (d) => { lastA = d.cycle_deg;
          if (d.user && (mode === 'all' || mode === 'apart')) { const b = show.querySelectorAll('button')[1]; if (b) return b.click(); }
          repose(); if (t === target) apart(t * t * (3 - 2 * t)); v.invalidate(); };
        if (cycleNow) onAngle({ cycle_deg: cycleNow.cycle_deg });
      } else console.warn('V10 motion: nodes missing from the model', mo.missing);
    }
    // the still stays up until the live model is compiled and has been drawn twice; then the two cross-fade
    const shown = () => { T.ready = performance.now(); v.invalidate(); requestAnimationFrame(() => requestAnimationFrame(() => { if (msg) msg.remove(); box.classList.add('ready'); loaded = true; (docked ? dock : fig).classList.add('live'); })); };
    await (v.renderer.compileAsync ? v.renderer.compileAsync(v.scene, v.camera) : Promise.resolve()).then(shown, shown);
    window.__v10 = { timing: () => ({ fetch_s: +((T.fetched - T.start) / 1000).toFixed(2), parse_s: +((T.parsed - T.fetched) / 1000).toFixed(2), to_ready_s: +((T.ready - T.start) / 1000).toFixed(2) }), v, rec, set, overlaps, motion, mode: () => mode, parts: parts.length, mats: [...mats.keys()], groups: [...groups.values()].map((gr) => gr.label), info: () => v.renderer.info.render,
      still: (w = 1600, hh = 900, shifted = false) => v.still(w, hh, () => frame(0), shifted ? SHIFT : 0) };
  };
  if (matchMedia('(min-width: 720px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) await go();   // phones and reduced motion keep the still until asked
  else { const bs = [ctl, dock && dock.querySelector('.dock-ctl')].filter(Boolean).map((host) => { const b = h('button', { type: 'button', class: 'btn' }, 'Turn the model (15 MB)'); host.prepend(b); return b; });
    for (const b of bs) b.addEventListener('click', () => { bs.forEach((x) => x.remove()); go().catch((e) => { console.error(e); fig.classList.remove('live'); if (dock) dock.classList.remove('live'); }); }); }
});

/* ---------- one engine cycle: lift and piston position against crank angle ----------
   The scrubber stops on whole crank degrees, where the file's tables have their points. Another cylinder is the same
   tables shifted by the as-built phases the file gives (not whole degrees), linear between table points as the file prescribes. */
import { s, nf, frame, line, ticks } from './lab.js';
guard('fig-crank', async (fig) => {
  const d = await fetch(new URL('../data/v10/engine_cycle_current_build.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('cycle ' + r.status); return r.json(); });
  const ctl = fig.querySelector('.fig-ctl'), [hostL, hostP] = fig.querySelectorAll('.plot'), out = fig.querySelector('.readout');
  const N = 720, at = (arr, a) => { a = ((a % N) + N) % N; const i = Math.floor(a), u = a - i; return u < 1e-9 ? arr[i] : arr[i] * (1 - u) + arr[(i + 1) % N] * u; };
  const STROKES = ['Power', 'Exhaust', 'Intake', 'Compression'];
  const liftMax = Math.ceil(Math.max(d.valve_peaks.inlet.lift_mm, d.valve_peaks.exhaust.lift_mm) / 2) * 2, stroke = d.crank.stroke_mm, pMax = Math.ceil(stroke / 10) * 10;
  let cyl = '1', ang = 236, marks = [], playing = false, last = 0, speed = 1, acc = 0;
  const under = document.querySelector('#v10-dock .dock-ctl') || ctl;
  const series = () => { const ph = d.phasing, f0 = ph.firing_tdc_cycle_deg_by_cylinder[cyl], vp = ph.valve_phase_cycle_deg_by_cylinder[cyl];
    return { piston: (a) => at(d.piston_mm, a - f0), inlet: (a) => at(d.inlet_lift_mm, a - vp.inlet), exhaust: (a) => at(d.exhaust_lift_mm, a - vp.exhaust), f0 }; };
  const draw = () => {
    const S = series(), xs = d.cycle_deg, xt = ticks(0, 720, 8); marks = [];
    const panels = [[hostL, [0, liftMax], ticks(0, liftMax, 4), 'Lift set by the cam, mm', [['inlet', 1], ['exhaust', 2]]], [hostP, [pMax, 0], ticks(0, pMax, 4), 'Piston, mm below top centre', [['piston', 3]]]];
    for (const [host, yr, yt, yl, list] of panels) {
      const f = frame(host, { w: 760, h: 250, mt: 44, x: [0, 720], y: yr, xt, yt, xl: 'Crank angle, degrees from cylinder 1 firing top centre', yl, label: yl + ' against crank angle, cylinder ' + cyl });
      // the four strokes of this cylinder, counted from its own firing top centre
      for (let k = 0; k < 4; k++) { const a0 = (S.f0 + 180 * k) % 720, mid = (a0 + 90) % 720;
        f.svg.append(s('line', { class: 'gl', x1: f.X(a0), x2: f.X(a0), y1: f.m.t - 6, y2: f.H - f.m.b }));
        if (host === hostL && mid > 40 && mid < 680) f.svg.append(s('text', { x: f.X(mid), y: f.m.t - 12, 'text-anchor': 'middle' }, STROKES[k])); }
      for (const [key, slot] of list) { const p = line(f, xs.map((a) => [a, S[key](a)]), slot); p.classList.remove('draw'); }
      const hair = s('line', { class: 'hair', y1: f.m.t - 6, y2: f.H - f.m.b, style: 'visibility:visible' }); f.svg.append(hair);
      const dots = list.map(([key, slot]) => { const c = s('circle', { class: 'dot', 'data-slot': slot, r: 4.5 }); f.svg.append(c); return [key, c]; });
      marks.push({ f, hair, dots });
      const pick = (ev) => { const r = f.svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * f.W; set(Math.round((x - f.m.l) / (f.W - f.m.l - f.m.r) * 720), true); };
      host.onpointerdown = (ev) => { stop(); host.setPointerCapture(ev.pointerId); pick(ev); }; host.onpointermove = (ev) => { if (ev.buttons || ev.pointerType === 'mouse') { if (playing) return; pick(ev); } };
      host.tabIndex = 0; host.setAttribute('role', 'group'); host.setAttribute('aria-label', 'Chart. Left and right arrow keys turn the crank one degree, with Shift ten.');
      host.onkeydown = (ev) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!k) return; ev.preventDefault(); stop(); set((ang + k * (ev.shiftKey ? 10 : 1) + N) % N, true); };
    }
    set(ang);
  };
  const set = (a, user = false) => { ang = Math.max(0, Math.min(N - 1, a)); const S = series();
    for (const { f, hair, dots } of marks) { const x = f.X(ang); hair.setAttribute('x1', x); hair.setAttribute('x2', x); for (const [key, c] of dots) { c.setAttribute('cx', x); c.setAttribute('cy', f.Y(S[key](ang))); } }
    range.value = ang; const k = Math.floor((((ang - S.f0) % N) + N) % N / 180);
    out.replaceChildren(h('b', {}, `${ang}°`), ` · ${nf(ang * d.ms_per_deg, 3)} ms at ${nf(d.rpm, 1)} rpm, the structural design speed · cylinder ${cyl}, ${STROKES[k].toLowerCase()} stroke · lift set by the cam: inlet ${nf(S.inlet(ang), 2)} mm · exhaust ${nf(S.exhaust(ang), 2)} mm · piston ${nf(S.piston(ang), 2)} mm below top centre`);
    window.dispatchEvent(new CustomEvent('v10-angle', { detail: { cycle_deg: ang, cyl, user } })); };
  seg(ctl, 'Cylinder', Object.keys(d.phasing.firing_tdc_cycle_deg_by_cylinder).sort((a, b) => a - b).map((k) => [k, k]), (k) => { cyl = k; draw(); });
  const range = h('input', { type: 'range', min: 0, max: N - 1, step: 1, value: 0, 'aria-label': 'Crank angle in degrees' });
  const play = h('button', { type: 'button', class: 'btn' }, 'Play');
  const stop = () => { playing = false; play.textContent = 'Play'; };
  // Play: one cycle in 4 s at the first speed step, by the clock, on whole degrees
  const step = (dt) => { acc += Math.min(0.1, dt) * 180 * speed; const n = Math.floor(acc); if (n) { acc -= n; set((ang + n) % N, true); } };
  const tick = (now) => { if (!playing) return; step((now - last) / 1000); last = now; requestAnimationFrame(tick); };
  play.addEventListener('click', () => { if (playing) return stop(); playing = true; acc = 0; last = performance.now(); play.textContent = 'Pause'; requestAnimationFrame(tick); });
  range.addEventListener('input', () => { stop(); set(+range.value, true); });
  const pair = h('label', { class: 'pair wide' }, 'Crank angle'); pair.append(range); under.append(pair, play);
  const cy = h('span', { class: 'pair' }); under.append(cy);      // the words and their buttons go to a new line together
  seg(cy, 'One cycle in', [['1', '4 s'], ['0.5', '8 s'], ['0.25', '16 s'], ['2', '2 s']], (k) => { speed = +k; });
  draw();
  new ResizeObserver(() => { const w = hostL.clientWidth; if (w && Math.abs(w - (draw.w || w)) > 40) draw(); draw.w = w; }).observe(hostL);
  window.__crank = { set, step, get: () => ({ ang, cyl, speed, playing }), d };
});

/* ---------- intake model on a reference engine: the model's own torque values, one line per merge loss setting ---------- */
import { dot, reader } from './lab.js';
guard('fig-intake', async (fig) => {
  const D = JSON.parse(document.getElementById('intake-data').textContent), host = fig.querySelector('.plot');
  const all = D.keys.flatMap((k) => D.curves[k]), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.floor(Math.min(...ys) / 10) * 10, y1 = Math.ceil(Math.max(...ys) / 10) * 10;
  const draw = () => { const f = frame(host, { w: 760, h: 380, x: [x0, x1], y: [y0, y1], xt: ticks(x0, x1, 8).filter((t) => t >= x0 && t <= x1), yt: ticks(y0, y1, 5), xl: 'Engine speed, rpm', yl: 'Model brake torque, N m', label: 'Model brake torque against engine speed at three merge loss settings' });
    const stops = [];
    D.keys.forEach((k, i) => { line(f, D.curves[k].map((p) => [p[0], p[1]]), i + 1).classList.remove('draw');
      for (const p of D.curves[k]) { const c = dot(f, [p[0], p[1]], i + 1, 3.5); if (!p[2]) { c.setAttribute('fill', 'none'); c.setAttribute('stroke', 'currentColor'); c.setAttribute('r', 5.5); c.style.fill = 'none'; c.style.stroke = 'var(--ink)'; }
        stops.push({ x: p[0], y: p[1], head: `${nf(p[0])} rpm`, marks: [[p[0], p[1]]], rows: [{ slot: i + 1, text: `${nf(p[1], 1)} N m`, sub: `merge loss ${k}` + (p[2] ? '' : ', not converged') }] }); } });
    reader(f, stops, true); };
  draw();
});

export { FINISH };
