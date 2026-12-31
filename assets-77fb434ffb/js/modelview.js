/* "The model" on a project page (31 Dec 2026): a solid model to look at, with the movements that kind of model has.
   One figure, #fig-m3: data-kind (wind | arm | octa | fan), data-model (file name in assets/models/glb, served packed from models/pk), data-size (shown on the phone button).
   The still stays until the live model is drawn. Frames are drawn only when something changes or turns, and never off screen. */
import { THREE, calm, guard, h, studio, viewer } from './lab.js';
import { loadGLB } from './unpack.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), RAD = Math.PI / 180, TURN = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const url = (p) => new URL(p, import.meta.url).href;   // the model's address, from this script
const meshesOf = (o) => { const out = []; o.traverse((c) => { if (c.isMesh) out.push(c); }); return out; };
const named = (root, name) => { const o = root.getObjectByName(name); if (!o) throw new Error('no node ' + name); return o; };

/* a spread of world points of what is shown: the camera distance is set from these */
function cloud(objects, n = 2600) {
  const list = objects.flatMap(meshesOf), total = list.reduce((a, m) => a + m.geometry.attributes.position.count, 0), step = Math.max(1, Math.floor(total / n)), pts = [];
  for (const m of list) {
    m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
    for (let i = 0; i < 8; i++) pts.push(V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(m.matrixWorld));
    if (p.count > 200) for (let i = 0; i < p.count; i += step) pts.push(V().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  }
  return pts;
}
/* as above, without the box corners: tighter for round things */
function tight(objects, n = 2600) {
  const list = objects.flatMap(meshesOf), total = list.reduce((a, m) => a + m.geometry.attributes.position.count, 0), step = Math.max(1, Math.floor(total / n)), pts = [];
  for (const m of list) { m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += step) pts.push(V().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }
  return pts;
}

/* ---------- controls ---------- */
function slider(ctl, text, min, max, value, step, on) {
  const input = h('input', { type: 'range', min, max, step }); input.value = value;
  const label = h('label', { class: 'm3-sl' }); label.append(h('span', {}, text), input); ctl.append(label);
  input.addEventListener('input', () => on(+input.value, input));
  return input;
}
function button(ctl, text, on) { const b = h('button', { type: 'button', class: 'btn' }, text); b.addEventListener('click', () => on(b)); ctl.append(b); return b; }
const message = (ctl) => { const p = h('p', { class: 'm3-msg', role: 'status' }); ctl.append(p); return p; };
function turner(ctl, m, redraw) {
  m.turning = !calm;
  const b = button(ctl, m.turning ? 'Pause' : 'Turn', () => { m.turning = !m.turning; b.textContent = m.turning ? 'Pause' : 'Turn'; redraw(); });
  b.classList.add('m3-turn');
  return b;
}

/* copied from the models' own motion.json (wind turbine) and joints.json (arm): copy them again if a model changes */
const MOTION = {"nodes":{"rotating":{"rate":1.0},"ball_carrier":{"rate":0.4047},"ball_01 .. ball_13":{"rate_in_parent":-2.528}},"explode_lift_m":{"top_pin":0.95,"bearing_disc":0.85,"bearing_inner_race":0.8,"ball_*":0.745,"bearing_outer_race":0.65,"cover_ring":0.59,"fan":0.54,"magnet_top_*":0.495,"rotor_top":0.47,"coil_*":0.43,"stator":0.4,"rotor_bottom":0.345,"magnet_bottom_*":0.31,"stator_post_*":0.3},"explode_outward_m":{"door_*":0.095,"hinge_pin_*":0.035}};
const TABLE = {"joints":[{"node":"joint_1_base_yaw","range_deg":[-90,90]},{"node":"joint_2_shoulder","range_deg":[-90,55]},{"node":"joint_3_elbow","range_deg":[-60,120]},{"node":"joint_4_wrist_pitch","range_deg":[-105,75]},{"node":"joint_5_wrist_roll","range_deg":[-90,90]}],"gripper":{"range_deg":[0,45]}};

/* ---------- wind turbine: the fan turns inside the doors; the slider takes it apart ---------- */
async function wind(root, ctl, api) {
  const motion = MOTION;
  const N = motion.nodes, rotating = named(root, 'rotating'), carrier = named(root, 'ball_carrier'), balls = [];
  root.traverse((o) => { if (/^ball_\d+$/.test(o.name)) balls.push(o); });
  const ballRate = N['ball_01 .. ball_13'].rate_in_parent, speed = 0.35 * TURN;   // turns a second: the figure motion.json suggests
  const match = (name, key) => (key.endsWith('*') ? name === key.slice(0, -1) || new RegExp('^' + key.slice(0, -1) + '\\d+$').test(name) : name === key);
  const moves = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.name) return;
    for (const [key, d] of Object.entries(motion.explode_lift_m)) if (match(o.name, key)) moves.push([o, o.position.clone(), V(0, d, 0)]);
    for (const [key, d] of Object.entries(motion.explode_outward_m)) if (match(o.name, key)) {
      const c = new THREE.Box3().setFromObject(o).getCenter(V()); c.y = 0; moves.push([o, o.position.clone(), c.normalize().multiplyScalar(d)]);
    }
  });
  let angle = 0;
  slider(ctl, 'Take it apart', 0, 1, 0, 0.01, (s) => { for (const [o, at, d] of moves) o.position.copy(at).addScaledVector(d, s); api.frame(); });
  const m = {
    az: 1.0, el: 0.5, fill: 0.9, exposure: 0.62,
    points: () => cloud([root]),
    tick(dt) {
      angle += speed * dt; rotating.rotation.y = angle * N.rotating.rate; carrier.rotation.y = angle * N.ball_carrier.rate;
      for (const b of balls) b.rotation.y = angle * ballRate;
    },
  };
  turner(ctl, m, api.redraw);
  // the doors hide the fan: they are drawn see-through until asked to be solid
  const skins = [];
  root.traverse((o) => { if (o.isMesh && /^door_\d+$/.test(o.name)) { o.material = o.material.clone(); skins.push(o); } });
  const sheer = (on) => { for (const o of skins) { const t = o.material; t.transparent = on; t.opacity = on ? 0.18 : 1; t.depthWrite = !on; t.needsUpdate = true; } };
  sheer(true);
  button(ctl, 'See through the doors', (b) => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); sheer(on); api.redraw(); }).setAttribute('aria-pressed', 'true');
  return m;
}

/* ---------- robot arm: one slider a joint, the leads follow, and a joint stops where solid parts would meet ---------- */
/* node, label, axis in the file (0 everywhere is the arm straight up). The ranges are in TABLE, above. */
const JOINTS = [
  ['joint_1_base_yaw', 'Base', Y], ['joint_2_shoulder', 'Shoulder', V(0, 0, -1)], ['joint_3_elbow', 'Elbow', V(0, 0, -1)],
  ['joint_4_wrist_pitch', 'Wrist tilt', V(0, 0, -1)], ['joint_5_wrist_roll', 'Wrist turn', Y]];
/* narrower than the parts allow: past these a lead, which only bends between its two ends, would pass through a solid part */
const LEAD_LIMIT = { joint_2_shoulder: [-65, 0], joint_4_wrist_pitch: [-105, 15], joint_5_wrist_roll: [-60, 60] };
const GEARS = { gear_left: 1, bar_left: 1, finger_left: -1, gear_right: -1, bar_right: -1, finger_right: 1 };
/* the leads: which joint each end is fixed to (place along the lead 0..1, node). Those not listed stay where they are. */
const LEADS = [
  [/^lead_gripper/, [[0, 'joint_5_wrist_roll'], [0.38, 'joint_4_wrist_pitch'], [1, 'joint_3_elbow']]],
  [/^lead_wrist_roll/, [[0, 'joint_4_wrist_pitch'], [1, 'joint_3_elbow']]],
  [/^lead_wrist_pitch/, [[0, 'joint_3_elbow']]],
  [/^lead_elbow/, [[0, 'joint_2_shoulder']]],
  [/^lead_shoulder/, [[0, 'joint_1_base_yaw'], [0.15, 'joint_1_base_yaw'], [0.9, 'joint_2_shoulder']]],
  [/^bundle/, [[0, 'joint_2_shoulder'], [0.12, 'joint_2_shoulder'], [0.72, 'electronics']]]];
const RING = 7;   // each lead wire is a row of rings of seven points, then two end caps

function rig(root) {
  const cables = named(root, 'cables'), parts = [], rest = new Map();
  root.updateMatrixWorld(true);
  const anchor = (name) => { if (!rest.has(name)) { const o = named(root, name); rest.set(name, { o, inv: o.matrixWorld.clone().invert(), now: new THREE.Matrix4(), turn: new THREE.Matrix3() }); } return rest.get(name); };
  const bundles = [];
  for (const mesh of meshesOf(cables)) {
    const name = mesh.name, lead = LEADS.find(([re]) => re.test(name)), tie = /^zip_tie/.test(name);
    if (!lead && !tie) continue;
    const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count, p0 = new Float32Array(n * 3), n0 = new Float32Array(n * 3), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld), q = V();
    for (let i = 0; i < n; i++) { q.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld).toArray(p0, i * 3); q.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(n0, i * 3); }
    parts.push({ mesh, tie, keys: lead && lead[1], p0, n0, n });
    if (/^bundle_1/.test(name)) bundles.push(parts[parts.length - 1]);
  }
  for (const c of parts) {
    let t;
    if (c.tie) {   // a tie goes with the place of the loom it holds; the first one sits on the lower link
      const mid = new THREE.Box3().setFromArray(c.p0).getCenter(V()), b = bundles[0], rings = Math.floor(b.n / RING) - 2; let best = 1e9, at = 0;
      for (let r = 0; r < rings; r++) { const d = mid.distanceTo(V().fromArray(b.p0, r * RING * 3)); if (d < best) { best = d; at = r / (rings - 1); } }
      c.keys = b.keys; t = () => at;
    } else {
      const rings = Math.floor(c.n / RING) - 2;
      t = (i) => (i < rings * RING ? Math.floor(i / RING) : i < (rings + 1) * RING ? 0 : rings - 1) / (rings - 1);
    }
    c.a = []; c.b = []; c.w = new Float32Array(c.n);
    for (let i = 0; i < c.n; i++) {
      const s = t(i), k = c.keys; let j = 0; while (j < k.length - 2 && s > k[j + 1][0]) j++;
      const from = k[j], to = k[Math.min(j + 1, k.length - 1)];
      c.a[i] = anchor(from[1]); c.b[i] = anchor(to[1]); c.w[i] = to === from ? 0 : smooth(from[0], to[0], s);
    }
    const geo = new THREE.BufferGeometry(); geo.setIndex(c.mesh.geometry.index);
    geo.setAttribute('position', new THREE.BufferAttribute(c.p0.slice(), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(c.n0.slice(), 3));
    c.out = new THREE.Mesh(geo, c.mesh.material); c.out.name = c.mesh.name; c.out.frustumCulled = false;
  }
  const loose = new THREE.Group(); loose.name = 'leads';
  for (const c of parts) { c.mesh.removeFromParent(); loose.add(c.out); }
  root.add(loose);   // the root node is never moved, so world places can be written straight in
  const back = root.matrixWorld.clone().invert(), a = V(), b = V();
  return function follow() {
    root.updateMatrixWorld(true);
    for (const r of rest.values()) { r.now.multiplyMatrices(back, r.o.matrixWorld).multiply(r.inv); r.turn.setFromMatrix4(r.now); }
    for (const c of parts) {
      const P = c.out.geometry.attributes.position, N = c.out.geometry.attributes.normal;
      for (let i = 0; i < c.n; i++) {
        const w = c.w[i], A = c.a[i], B = c.b[i];
        a.fromArray(c.p0, i * 3).applyMatrix4(A.now); if (w > 0) a.lerp(b.fromArray(c.p0, i * 3).applyMatrix4(B.now), w); P.setXYZ(i, a.x, a.y, a.z);
        a.fromArray(c.n0, i * 3).applyMatrix3(A.turn); if (w > 0) a.lerp(b.fromArray(c.n0, i * 3).applyMatrix3(B.turn), w); a.normalize(); N.setXYZ(i, a.x, a.y, a.z);
      }
      P.needsUpdate = N.needsUpdate = true; c.out.geometry.computeBoundingSphere();
    }
  };
}

/* would two solid parts meet? Points spread over the surface of each moving part are tested for being inside a part it can reach. */
function solidGuard(root) {
  const nodes = ['joint_1_base_yaw', 'joint_2_shoulder', 'joint_3_elbow', 'joint_4_wrist_pitch', 'joint_5_wrist_roll'].map((n) => named(root, n));
  const cables = named(root, 'cables'), inCables = (o) => { for (; o; o = o.parent) if (o === cables || o.name === 'leads') return true; return false; };
  const level = (o) => { for (; o; o = o.parent) { const i = nodes.indexOf(o); if (i >= 0) return i + 1; } return 0; };   // 0 base and tray, 1 turntable, 2 lower, 3 upper, 4 wrist, 5 gripper
  const parts = meshesOf(root).filter((m) => !inCables(m)).map((mesh) => {
    const P = mesh.geometry.attributes.position, I = mesh.geometry.index, tri = new Float32Array(I.count * 3), v = V();
    for (let i = 0; i < I.count; i++) v.fromBufferAttribute(P, I.getX(i)).toArray(tri, i * 3);
    return { mesh, level: level(mesh), tri, box: new THREE.Box3().setFromArray(tri), world: new THREE.Box3(), inv: new THREE.Matrix4(), pts: null };
  });
  // points on the surface of the parts that move, one for about every 16 square millimetres, in the part's own frame
  for (const p of parts) {
    if (p.level < 2) continue;
    p.mesh.updateWorldMatrix(true, false); const scale = p.mesh.getWorldScale(V()).x, t = p.tri, a = V(), b = V(), c = V(), out = [];
    let owed = 0.5, k = 0;
    for (let i = 0; i < t.length; i += 9) {
      a.fromArray(t, i); b.fromArray(t, i + 3); c.fromArray(t, i + 6);
      owed += new THREE.Triangle(a, b, c).getArea() * scale * scale / 16e-6;
      for (; owed >= 1; owed--) { let u = (++k * 0.7548776662) % 1, w = (k * 0.5698402909) % 1; if (u + w > 1) { u = 1 - u; w = 1 - w; } out.push(a.x + (b.x - a.x) * u + (c.x - a.x) * w, a.y + (b.y - a.y) * u + (c.y - a.y) * w, a.z + (b.z - a.z) * u + (c.z - a.z) * w); }
    }
    p.pts = new Float32Array(out);
  }
  // which pairs can meet: parts two or more joints apart, and the lower link against the tray
  const reach = (a, b) => (a.level >= 2 && b.level <= a.level - 2) || (a.level === 2 && b.level === 0);
  const pairs = []; for (const a of parts) for (const b of parts) if (reach(a, b)) pairs.push([a, b]);
  const d = V(0.5377, 0.6839, 0.4929).normalize();
  function inside(tri, p) {
    let hits = 0;
    for (let i = 0; i < tri.length; i += 9) {
      const e1x = tri[i + 3] - tri[i], e1y = tri[i + 4] - tri[i + 1], e1z = tri[i + 5] - tri[i + 2], e2x = tri[i + 6] - tri[i], e2y = tri[i + 7] - tri[i + 1], e2z = tri[i + 8] - tri[i + 2];
      const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-12 && det < 1e-12) continue;
      const tx = p.x - tri[i], ty = p.y - tri[i + 1], tz = p.z - tri[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < 0 || u + v > 1) continue;
      if ((e2x * qx + e2y * qy + e2z * qz) / det > 0) hits++;
    }
    return hits % 2 === 1;
  }
  const q = V(), w = V(), ignore = new Set();
  function hits(all) {
    root.updateMatrixWorld(true);
    for (const p of parts) { p.world.copy(p.box).applyMatrix4(p.mesh.matrixWorld); p.inv.copy(p.mesh.matrixWorld).invert(); }
    const found = [];
    for (const p of parts) if (p.pts && p.world.min.y < -0.002) { found.push('table'); if (!all) return found; }
    for (let k = 0; k < pairs.length; k++) {
      if (ignore.has(k)) continue;
      const [a, b] = pairs[k]; if (!a.world.intersectsBox(b.world)) continue;
      let n = 0;
      for (let i = 0; i < a.pts.length && n < 3; i += 3) { w.fromArray(a.pts, i).applyMatrix4(a.mesh.matrixWorld); if (!b.world.containsPoint(w)) continue; q.copy(w).applyMatrix4(b.inv); if (b.box.containsPoint(q) && inside(b.tri, q)) n++; }
      if (n >= 3) { found.push(k); if (!all) return found; }
    }
    return found;
  }
  /* for the tests: how many points of each lead lie inside a solid part */
  function buried() {
    hits(false); const out = {};
    for (const o of meshesOf(named(root, 'leads'))) {
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i += 3) { w.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
        for (const b of parts) { if (!b.world.containsPoint(w)) continue; q.copy(w).applyMatrix4(b.inv); if (b.box.containsPoint(q) && inside(b.tri, q)) { const k = o.name.replace(/_[a-z]+$/, '') + ' in ' + b.mesh.name; out[k] = (out[k] || 0) + 1; break; } } }
    }
    return out;
  }
  return { buried, hits, allowHere() { for (const k of hits(true)) if (k !== 'table') ignore.add(k); }, names: (k) => (k === 'table' ? k : pairs[k][0].mesh.name + ' / ' + pairs[k][1].mesh.name) };
}

async function arm(root, ctl, api) {
  const table = TABLE;
  const J = JOINTS.map(([name, text, axis]) => { const clear = table.joints.find((x) => x.node === name).range_deg, keep = LEAD_LIMIT[name] || clear, lo = Math.max(clear[0], keep[0]), hi = Math.min(clear[1], keep[1]); const o = named(root, name), q = o.quaternion; const a = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w) / RAD; return { name, text, lo, hi, axis, o, rest: a, now: a }; });
  const gears = Object.entries(GEARS).map(([name, k]) => [named(root, name), k]);
  const follow = rig(root), guardParts = solidGuard(root);
  const set = (j, a) => { j.now = a; j.o.quaternion.setFromAxisAngle(j.axis, a * RAD); };
  let grip = 0;
  const setGrip = (g) => { grip = g; for (const [o, k] of gears) o.quaternion.setFromAxisAngle(X, k * g * RAD); };
  guardParts.allowHere();   // parts that touch as photographed may go on touching
  const note = message(ctl);
  const list = [...J, { text: 'Gripper', lo: table.gripper.range_deg[0], hi: table.gripper.range_deg[1], rest: 0, grip: true }];
  const row = h('div', { class: 'm3-joints' }); ctl.prepend(row);
  /* go towards the asked angle in small steps and stop at the last clear one */
  function move(j, want) {
    const from = j.grip ? grip : j.now, apply = (a) => (j.grip ? setGrip(a) : set(j, a)), n = Math.max(1, Math.ceil(Math.abs(want - from) / 2.5));
    let good = from, met = null;
    for (let i = 1; i <= n; i++) { const a = from + (want - from) * i / n; apply(a); const hit = guardParts.hits(false); if (hit.length) { met = guardParts.names(hit[0]); break; } good = a; }
    apply(good);
    return met;
  }
  for (const j of list) {
    j.input = slider(row, j.text, j.lo, j.hi, j.rest, 'any', (want, input) => {
      const met = move(j, want);
      if (met) input.value = j.grip ? grip : j.now;
      note.textContent = met ? 'It stops here: two parts would touch.' : '';
      api.last = met; follow(); api.frame();
    });
    j.input.addEventListener('keydown', (e) => {   // with a free step the arrow keys need their own stride
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key]; if (!d) return;
      e.preventDefault(); j.input.value = +j.input.value + d * (j.hi - j.lo) / 40; j.input.dispatchEvent(new Event('input'));
    });
  }
  button(ctl, 'Rest', () => { for (const j of J) set(j, j.rest); setGrip(0); for (const j of list) j.input.value = j.rest; note.textContent = ''; follow(); api.frame(); });
  follow();
  return {
    az: 1.25, el: 0.3, fill: 0.9, exposure: 0.95, points: () => cloud([root]),
    probe: { J, move: (name, a) => { const j = list.find((x) => x.name === name || x.text === name); const met = move(j, a); j.input.value = j.grip ? grip : j.now; follow(); api.frame(); return met; }, angles: () => ({ ...Object.fromEntries(J.map((j) => [j.name, j.now])), gripper: grip }), hits: () => guardParts.hits(true).map(guardParts.names), buried: guardParts.buried },
  };
}

/* ---------- eight-rotor drone: rotors at one speed; with the arms folding, the rotors stop and the propellers are taken off (how they pack is not known) ---------- */
async function octa(root, ctl, api) {
  const arms = [], rotors = [], blades = [], PIVOT = V(0.024, 0, 0);   // a folding blade turns on a screw this far out in the hub
  for (let i = 1; i <= 8; i++) {
    const a = named(root, 'arm_' + i), r = named(root, 'rotor_' + i); arms.push([a, a.quaternion.clone()]);
    rotors.push([r, r.quaternion.clone(), i % 2 ? -1 : 1]);   // odd arms turn clockwise seen from above
    for (const [side, sign] of [['a', 1], ['b', -1]]) { const b = named(root, 'blade_' + i + side), q = b.quaternion.clone(); blades.push([b, q, b.position.clone(), PIVOT.clone().applyQuaternion(q).add(b.position), sign]); }
  }
  // carbon weave: the studio's top panel on a full clear coat turns the plates white on screen
  root.traverse((o) => { if (o.isMesh && /^carbon/.test(o.material.name)) { o.material.clearcoat = 0.12; o.material.envMapIntensity = 0.3; } });
  const parked = Q(Y, Math.PI / 2), spun = new THREE.Quaternion(), q = new THREE.Quaternion(), speed = 0.5 * TURN;
  let angle = 0, fold = 0, turn = null;
  const pose = () => {
    const s = smooth(0, 12, fold);
    for (const [r, r0, dir] of rotors) { spun.copy(r0).multiply(q.setFromAxisAngle(Y, dir * angle)); r.quaternion.copy(spun).slerp(parked, s); }
    for (const [b, q0, at, pin, sign] of blades) { b.quaternion.copy(q0).multiply(q.setFromAxisAngle(Y, sign * s * Math.PI / 2)); if (s > 0) b.position.copy(PIVOT).applyQuaternion(b.quaternion).negate().add(pin); else b.position.copy(at); }
  };
  const m = {
    az: 0.95, el: 0.42, fill: 0.92, exposure: 0.9, points: () => tight([root]),
    tick(dt) { angle += speed * dt; pose(); },
    held: () => fold > 0,
  };
  let note;
  slider(ctl, 'Fold the arms', 0, 60, 0, 1, (f) => {
    fold = f; for (const [a, a0] of arms) a.quaternion.copy(a0).multiply(q.setFromAxisAngle(Z, -f * RAD)); pose();
    for (const [b] of blades) b.visible = f === 0; turn.disabled = f > 0; note.textContent = f > 0 ? 'The propellers are off while the arms are folded.' : ''; api.frame();
  });
  turn = turner(ctl, m, api.redraw); note = message(ctl);
  return m;
}

/* ---------- hovercraft fan: turns counter-clockwise seen from the hub face shown ---------- */
async function fan(root, ctl, api) {
  const stand = new THREE.Group(); stand.rotation.x = -Math.PI / 2; api.scene.add(stand); stand.add(root);   // the axis lies level, towards the reader
  const wheel = named(root, 'fan');
  const m = { az: Math.PI / 2 - 0.55, el: 0.14, fill: 0.92, exposure: 0.55, object: stand, points: () => tight([stand]), tick(dt) { wheel.rotation.y -= 0.08 * TURN * dt; } };
  turner(ctl, m, api.redraw);
  return m;
}

const KINDS = { wind, arm, octa, fan };

guard('fig-m3', async (fig) => {
  const box = fig.querySelector('.view'), ctl = fig.querySelector('.m3-ctl');
  if (!document.createElement('canvas').getContext('webgl2')) { document.querySelector('.m3-lede')?.remove(); return; }   // the still stays
  const load = () => new Promise((ok, bad) => {
    let v = null, m = null, visible = true, last = 0;
    const api = { name: fig.dataset.model, redraw: () => v && v.invalidate(), frame: () => {}, last: null };
    (async () => {
      const gltf = await loadGLB(url('../models/glb/' + api.name + '.glb'));   // travels packed (models/pk)
      const root = gltf.scene;
      v = viewer(box); studio(v); api.scene = v.scene;
      // painted, plastic and carbon parts are not mirrors: they need direct light as well as the studio's reflections
      const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 5, 4); const rim = new THREE.DirectionalLight(0xbfd4ff, 2.0); rim.position.set(4, 2.5, -4); const back = new THREE.DirectionalLight(0xffffff, 1.2); back.position.set(-2, 1.5, -5);
      v.scene.add(new THREE.HemisphereLight(0xffffff, 0x6a7280, 1.8), key, rim, back);
      v.scene.add(root);
      const ui = h('div', { class: 'm3-ui' });
      m = await KINDS[fig.dataset.kind](root, ui, api);
      v.renderer.toneMappingExposure = m.exposure;
      v.az = v.az0 = m.az; v.el = v.el0 = m.el;
      api.frame = () => { const zoom = v.d / v.d0; v.fitPoints(m.points(), m.fill * (v.camera.aspect < 1.2 ? 0.89 : 1)); v.d = v.d0 * zoom; v.invalidate(); };   // a square stage leaves room for the zoom buttons
      api.frame();
      new ResizeObserver(() => api.frame()).observe(box);
      v.onframe = () => {
        const now = performance.now(), on = m.tick && m.turning && visible && !(m.held && m.held());
        if (!on) { last = 0; return false; }
        m.tick(last ? Math.min(0.05, (now - last) / 1000) : 0); last = now; return true;
      };
      new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) v.invalidate(); }).observe(box);
      await v.renderer.compileAsync(v.scene, v.camera).catch(() => {});
      ctl.append(ui); v.invalidate();
      // the materials finish a little after the first frame: draw again
      for (const ms of [80, 300, 900]) setTimeout(() => v.invalidate(), ms);
      requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('ready'); fig.classList.add('live'); ok(); }));
      window.__m3 = { v, m, api, fig, visible: () => visible,
        /* the still picture at a given size, from the live view */
        still(w, hh) { const was = m.turning; m.turning = false; const c = v.still(w, hh, () => api.frame()); m.turning = was; api.frame(); return c.toDataURL('image/webp', 0.86); } };
    })().catch(bad);
  }).catch((e) => { console.error(e); fig.classList.remove('live'); box.classList.remove('ready'); ctl.replaceChildren(h('p', { class: 'm3-msg' }, 'The model did not load.')); });

  if (matchMedia('(min-width: 720px)').matches) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '400px' });
    io.observe(fig);
  } else {
    const b = button(ctl, `Turn the model (${fig.dataset.size})`, () => { b.disabled = true; b.textContent = 'Loading'; load().then(() => { const had = document.activeElement === b || document.activeElement === document.body; b.remove(); if (had) box.querySelector('canvas').focus({ preventScroll: true }); }); });
  }
});
