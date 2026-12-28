// 3D home hero (preview branch, 27 Dec 2026; second pass after the coordinator's review).
// The released turbofan solid model (Rev D), taken apart by scroll position into an ordered stack and put back.
// Rules this file keeps:
//  - nothing drawn here is a result. Parts carry a finish chosen for their material of record (aluminium, titanium,
//    steel, nickel alloy); the only colour change is a plain brightening of the part a caption is about.
//    No stress or temperature colours are drawn.
//  - in the exploded state no part sits inside or through another: every part group has its own station along the
//    shaft with a gap, the nacelle shells in a second row above the core. __hero.overlaps() counts box overlaps.
//  - the page is complete without this file: it runs only on a wide screen, with WebGL, when motion is allowed.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices, toCreasedNormals } from '../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

// Display mesh from the turbofan lead (fine NX tessellation of the released Rev D solids, normals creased at 30 degrees).
const MODEL = new URL('../models/glb/turbofan_revD_display_fine.glb', import.meta.url).href;
const root = document.documentElement;
const hero = document.getElementById('hero');
const canvas = document.getElementById('engine');
const wide = matchMedia('(min-width: 720px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rad = THREE.MathUtils.degToRad;

// ---- the explode, as a plan -------------------------------------------------------------------------------------
// Shells slide off the core along the shaft (front ones forward, rear ones backward), lift into their own row,
// then both rows spread along the shaft. Blades leave their discs axially first and move out radially last.
const FRONT_SHELLS = ['inlet_cowl', 'fan_cowl', 'fan_case', 'accessories'];
const REAR_SHELLS = ['thrust_reverser', 'core_cowl', 'externals'];
const BLADE_OUT = { fan_blade: 0.16, hpt_blade_s1: 0.07, hpt_blade_s2: 0.07 };
const GAP_CORE = 0.13, GAP_SHELL = 0.22, ROW_CLEAR = 0.35;
const groupOf = (name) => name.replace(/_\d+$/, '').replace(/^(brg\d)_(inner|outer)$/, '$1');   // a bearing is one assembly

// ---- finishes by material of record (glTF material name) ---------------------------------------------------------
// [colour, roughness]; all metallic. Roughness is kept at 0.36 or above so the tessellation is not mirrored.
const FINISH = [
  [/Aluminum/, 0xc4c8cd, 0.46],
  [/Titanium/, 0x8d877e, 0.42],
  [/Steel_4340|Maraging/, 0x6c7077, 0.36],
  [/SS_304/, 0x9da1a6, 0.38],
  [/Inconel|Waspaloy/, 0x5f5a52, 0.48],
];
const PART_FINISH = { fan_case: [0x4a4744, 0.62], fan_frame: [0x77726a, 0.5], inlet_cowl: [0xc9cdd2, 0.58], fan_cowl: [0xc9cdd2, 0.52], core_cowl: [0xb9bdc2, 0.52], thrust_reverser: [0xbfc3c8, 0.52] };

// Camera: scroll position -> [azimuth from the nose, elevation] in degrees
const PATH = [
  [0.00, 40, 13],
  [0.20, 64, 16],
  [0.30, 74, 15],
  [0.39, 50, 12],
  [0.56, 46, 10],
  [0.73, 112, 14],
  [0.84, 70, 15],
  [1.00, 40, 13],
];
function pathAt(p) {
  for (let i = 1; i < PATH.length; i++) {
    if (p <= PATH[i][0]) { const a = PATH[i - 1], b = PATH[i], t = smooth(a[0], b[0], p); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  }
  return PATH[PATH.length - 1].slice(1);
}

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

function spot(inner, outer) {   // soft round texture, for the floor pool and the contact shadow
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let started = false;
function start() {
  if (started || !wide.matches || calm.matches || !webgl()) return;
  started = true;
  root.classList.add('js3d');
  // printing: the page prints in its static layout (the still and every chapter in order), then goes back
  addEventListener('beforeprint', () => { if (root.classList.contains('js3d')) { root.dataset.print = '1'; root.classList.remove('js3d'); } });
  addEventListener('afterprint', () => { if (root.dataset.print) { delete root.dataset.print; root.classList.add('js3d'); dispatchEvent(new Event('scroll')); } });

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 400);
  // A small studio of plain light panels, baked to an environment map, so the metal has something to reflect.
  {
    const studio = new THREE.Scene();
    studio.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), new THREE.MeshBasicMaterial({ color: 0x0a0c10, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, v, tint) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v).multiply(new THREE.Color(tint || 0xffffff)), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
    };
    panel(26, 9, 0, 20, 6, 7.0, 0xfff6ea);      // long overhead soft box
    panel(12, 18, 22, 5, 12, 3.2, 0xffffff);    // key side
    panel(8, 20, -24, 4, -10, 4.2, 0xbcd6ff);   // cool rim, behind and to the side
    panel(20, 6, 4, 6, -24, 2.6, 0xd6e4ff);     // back rim: separates the silhouette from the ground
    panel(30, 4, 0, -18, 8, 0.45, 0xffffff);    // floor bounce
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(studio, 0.035).texture;
    pm.dispose();
  }
  const key = new THREE.DirectionalLight(0xfff1de, 0.9); key.position.set(4, 7, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc0ff, 1.5); rim.position.set(-5, 4, -7); scene.add(rim);

  const engine = new THREE.Group();
  scene.add(engine);
  const floor = new THREE.Group();
  scene.add(floor);
  const parts = [];        // {mesh, unit, radial: Vector3, base: Color, home: Vector3}
  const units = new Map(); // name -> {name, box, c, len, r, row, station, parts[]}
  const lay = { A: new THREE.Box3(), L: new THREE.Box3(), D_F: 0, D_R: 0, LIFT: 0 };
  let ready = false;

  const captions = [...document.querySelectorAll('.cap, .end')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to, part: el.dataset.part || '' }));
  const title = document.querySelector('.title');
  const ghost = document.querySelector('.ghost');
  const bar = document.getElementById('bar');
  const stage = document.querySelector('.stage');

  const t0 = performance.now(); let tLoad = 0, tPrep = 0;
  new GLTFLoader().load(MODEL, (gltf) => {
    tLoad = performance.now() - t0;
    const mid = new THREE.Box3().setFromObject(gltf.scene).getCenter(new THREE.Vector3());
    gltf.scene.position.sub(mid);
    engine.add(gltf.scene);
    engine.updateMatrixWorld(true);
    const meshes = [];
    gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const mats = new Map(), inv = new THREE.Matrix3();
    for (const mesh of meshes) {
      // Shading: the display mesh carries creased normals from the export. A file without normals gets them here:
      // weld the vertices, crease every edge sharper than 40 degrees, smooth the rest.
      if (!mesh.geometry.attributes.normal) {
        let g = mesh.geometry;
        for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
        mesh.geometry = toCreasedNormals(mergeVertices(g, 2e-5), rad(40));
      }
      const wbox = new THREE.Box3().setFromObject(mesh, true);   // in engine coordinates (centred), vertex by vertex
      const name = mesh.name || '';
      const uname = groupOf(name);
      const srcName = (mesh.material && mesh.material.name) || '';
      const fin = PART_FINISH[uname] || (FINISH.find(([re]) => re.test(srcName)) || [0, 0x8f949a, 0.45]).slice(1);
      // one material per part group, so a caption can brighten a whole group at once
      if (!mats.has(uname)) mats.set(uname, new THREE.MeshStandardMaterial({ color: fin[0], metalness: 1, roughness: fin[1], envMapIntensity: 1.0, side: THREE.DoubleSide }));
      mesh.material = mats.get(uname);
      let u = units.get(uname);
      if (!u) { u = { name: uname, box: new THREE.Box3(), parts: [], mat: mesh.material, base: mesh.material.color.clone() }; units.set(uname, u); }
      u.box.union(wbox);
      const c = wbox.getCenter(new THREE.Vector3());
      const radial = new THREE.Vector3(0, c.y, c.z);
      if (BLADE_OUT[uname]) radial.normalize().multiplyScalar(BLADE_OUT[uname]); else radial.set(0, 0, 0);
      // offsets are worked out in engine coordinates and applied in the parent's frame
      inv.setFromMatrix4(mesh.parent.matrixWorld).invert();
      const part = { mesh, unit: u, radial, home: mesh.position.clone(), inv: inv.clone() };
      u.parts.push(part); parts.push(part);
    }

    // ---- stations: each row is laid out front to back with a gap between neighbours ----
    const rowOf = (n) => (FRONT_SHELLS.includes(n) ? 'F' : REAR_SHELLS.includes(n) ? 'R' : 'C');
    const core = [], shell = [];
    for (const u of units.values()) {
      u.row = rowOf(u.name); u.c = u.box.getCenter(new THREE.Vector3()); u.len = u.box.max.x - u.box.min.x;
      u.r = Math.max(Math.abs(u.box.min.y), u.box.max.y, Math.abs(u.box.min.z), u.box.max.z) + (BLADE_OUT[u.name] || 0);
      (u.row === 'C' ? core : shell).push(u);
    }
    const place = (list, gap) => {
      // front (+x) first; ties (a rotor inside its stator) put the outer part first so it clears forward
      list.sort((a, b) => (b.c.x - a.c.x) || (b.r - a.r));
      const total = list.reduce((s, u) => s + u.len, 0) + gap * (list.length - 1);
      let x = total / 2;
      for (const u of list) { u.station = x - u.len / 2; x -= u.len + gap; }
      return total;
    };
    const lenC = place(core, GAP_CORE), lenS = place(shell, GAP_SHELL);
    const rC = Math.max(...core.map((u) => u.r)), rS = Math.max(...shell.map((u) => u.r));
    lay.LIFT = rC + rS + ROW_CLEAR;
    const coreFront = Math.max(...core.map((u) => u.box.max.x)), coreRear = Math.min(...core.map((u) => u.box.min.x));
    lay.D_F = coreFront - Math.min(...shell.filter((u) => u.row === 'F').map((u) => u.box.min.x)) + 0.25;
    lay.D_R = Math.max(...shell.filter((u) => u.row === 'R').map((u) => u.box.max.x)) - coreRear + 0.25;
    lay.A.makeEmpty(); for (const u of units.values()) lay.A.union(u.box);
    const half = Math.max(lenC, lenS) / 2;
    lay.L.set(new THREE.Vector3(-half, -rC, -Math.max(rC, rS)), new THREE.Vector3(half, lay.LIFT + rS, Math.max(rC, rS)));

    // ---- floor: a faint pool of light and a soft contact shadow under the assembled engine ----
    const y0 = lay.A.min.y - 0.02, len = lay.A.max.x - lay.A.min.x;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: spot('rgba(120,134,152,0.30)', 'rgba(120,134,152,0)'), transparent: true, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.scale.set(len * 3.2, len * 2.2, 1); pool.position.y = y0 - 0.01;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: spot('rgba(0,0,0,0.85)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.scale.set(len * 1.25, 3.4, 1); shadow.position.y = y0;
    floor.add(pool, shadow);
    floor.userData = { pool, shadow };

    tPrep = performance.now() - t0 - tLoad;
    ready = true;
    size();
    draw(0);
    root.classList.add('js3d-ready');
    kick();
  }, undefined, () => {   // the model did not load: give the static page back
    root.classList.remove('js3d');
    renderer.dispose();
    started = false;
  });

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', () => { size(); kick(); });

  let target = 0, p = 0, visible = true, raf = 0, forced = null;
  const progress = () => {
    const r = hero.getBoundingClientRect(), span = r.height - innerHeight;
    return span > 0 ? clamp01(-r.top / span) : 0;
  };
  addEventListener('scroll', () => { target = progress(); kick(); }, { passive: true });
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(hero);

  // where a part group is at explode amount E (0 assembled, 1 fully apart), as an offset from its modelled place
  const off = new THREE.Vector3();
  function unitOffset(u, E) {
    if (u.row === 'C') return off.set((u.station - u.c.x) * smooth(0.42, 1, E), 0, 0);
    const dir = u.row === 'F' ? 1 : -1, D = u.row === 'F' ? lay.D_F : lay.D_R;
    const a = smooth(0, 0.26, E), b = smooth(0.26, 0.44, E), c = smooth(0.44, 1, E);
    const x0 = dir * D * a;                               // slid clear of the core along the shaft
    return off.set(lerp(x0, u.station - u.c.x, c), lay.LIFT * b, 0);
  }
  const pull = (u) => u.r + 1.05;   // how far the part in question comes out of the line, toward the viewer
  const explodeAt = (v) => smooth(0.06, 0.30, v) * (1 - smooth(0.84, 0.965, v));

  const hot = new THREE.Color(0xfff0d8), tmp = new THREE.Color();
  const look = new THREE.Vector3(), ext = new THREE.Vector3(), fc = new THREE.Vector3(), v3 = new THREE.Vector3();
  let stillMode = false;
  function draw(t) {
    const E = explodeAt(p);
    let focus = '', w = 0, text = 1 - smooth(0.02, 0.09, p);
    for (const c of captions) {
      const o = Math.min(smooth(c.from, c.from + 0.022, p), 1 - smooth(c.to - 0.022, c.to, p));   // short fades: full contrast for most of the hold
      c.el.style.setProperty('--o', o.toFixed(3));
      c.el.classList.toggle('on', o > 0.01);
      if (c.part && o > w) { w = o; focus = c.part; }
      text = Math.max(text, o);
    }
    title.style.setProperty('--o', (1 - smooth(0.02, 0.09, p)).toFixed(3));
    ghost.style.setProperty('--ghost', (1 - 0.8 * smooth(0.05, 0.25, p) + 0.8 * smooth(0.88, 1, p)).toFixed(3));
    stage.style.setProperty('--scrim', text.toFixed(3));
    bar.style.setProperty('--p', p.toFixed(4));

    const blades = smooth(0.78, 1, E);
    let fu = null;
    for (const u of units.values()) {
      const hit = focus && u.name === focus;
      const o = unitOffset(u, E), ox = o.x, oy = o.y, oz = hit ? pull(u) * w * E : 0;
      for (const q of u.parts) q.mesh.position.copy(v3.set(ox + q.radial.x * blades, oy + q.radial.y * blades, oz + q.radial.z * blades).applyMatrix3(q.inv)).add(q.home);
      if (hit) { fu = u; fc.set(u.c.x + ox, u.c.y + oy, u.c.z + oz); u.mat.color.copy(u.base).lerp(hot, 0.5 * w); u.mat.emissive.copy(hot).multiplyScalar(0.2 * w); }
      else { u.mat.color.copy(u.base).multiplyScalar(1 - 0.6 * w); u.mat.emissive.setScalar(0); }
    }
    floor.userData.pool.material.opacity = 1 - smooth(0, 0.2, E);
    floor.userData.shadow.material.opacity = 1 - smooth(0, 0.12, E);

    // camera: frame the assembled engine, then the whole layout, then the part a caption is about
    const [az0, el] = pathAt(p);
    const drift = forced === null ? Math.sin(t * 0.00022) * 4 * (1 - E) : 0;   // slow turn while assembled
    const az = rad(az0 + drift), e = rad(el);
    const Ec = smooth(0, 0.5, E);
    lay.A.getCenter(look).lerp(lay.L.getCenter(v3), Ec);
    lay.A.getSize(ext).lerp(lay.L.getSize(v3), Ec).multiplyScalar(0.5);
    if (fu) { const r = Math.max(0.95, fu.r * 1.45); look.lerp(fc, w); ext.lerp(v3.set(Math.max(r, fu.len * 0.7), r, r), w); }
    if (stillMode) text = 0;
    const fw = lerp(0.9, 0.5, text);                                                     // share of the width left for the model
    const tan = Math.tan(rad(camera.fov / 2));
    // exact fit: the nearest distance at which all eight corners of the framed box sit inside the clear area, at any aspect
    const cdx = Math.cos(e) * Math.cos(az), cdy = Math.sin(e), cdz = Math.cos(e) * Math.sin(az);   // from the target to the camera
    const rl = Math.hypot(cdz, cdx) || 1, rx = cdz / rl, rz = -cdx / rl;                             // screen right (horizontal)
    const ux = cdy * rz, uy = cdz * rx - cdx * rz, uz = -cdy * rx;                                    // screen up
    const tx = tan * camera.aspect * fw * 0.9, ty = tan * 0.8;
    let d = 0;
    for (let c = 0; c < 8; c++) {
      const x = c & 1 ? ext.x : -ext.x, y = c & 2 ? ext.y : -ext.y, z = c & 4 ? ext.z : -ext.z;
      const sx = Math.abs(x * rx + z * rz), sy = Math.abs(x * ux + y * uy + z * uz), dep = x * cdx + y * cdy + z * cdz;
      d = Math.max(d, sx / tx + dep, sy / ty + dep);
    }
    camera.near = d / 40; camera.far = d * 6; camera.updateProjectionMatrix();
    camera.position.set(look.x + d * Math.cos(e) * Math.cos(az), look.y + d * Math.sin(e), look.z + d * Math.cos(e) * Math.sin(az));
    camera.lookAt(look);
    const W = stillMode ? renderer.domElement.width : canvas.clientWidth, H = stillMode ? renderer.domElement.height : canvas.clientHeight;
    camera.setViewOffset(W, H, -0.5 * (1 - fw) * W * 0.96, 0.03 * H * text, W, H);     // the model sits in the clear right-hand area while text is up
    renderer.render(scene, camera);
  }

  function frame() {
    raf = 0;
    if (!ready) return;
    if (canvas.clientWidth !== Math.round(renderer.domElement.width / renderer.getPixelRatio())) size();
    const goal = forced === null ? target : forced;
    p = Math.abs(goal - p) < 0.0004 ? goal : lerp(p, goal, 0.14);
    draw(performance.now());
    if (p !== goal || (forced === null && explodeAt(p) < 0.999)) kick();   // keep the slow idle turn alive while assembled or moving
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  // Box overlaps between part groups at explode amount E (default: fully apart). Zero is the rule.
  function overlaps(E = 1, focus = '') {
    const boxes = [];
    for (const u of units.values()) {
      const o = unitOffset(u, E).clone(); if (u.name === focus) o.z += pull(u) * E;
      const b = u.box.clone().translate(o), k = (BLADE_OUT[u.name] || 0) * smooth(0.78, 1, E);
      b.min.y -= k; b.min.z -= k; b.max.y += k; b.max.z += k;
      boxes.push([u.name, b]);
    }
    const hits = [], eps = 1e-4;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i][1], b = boxes[j][1];
      if (a.min.x < b.max.x - eps && b.min.x < a.max.x - eps && a.min.y < b.max.y - eps && b.min.y < a.max.y - eps && a.min.z < b.max.z - eps && b.min.z < a.max.z - eps) hits.push(boxes[i][0] + ' x ' + boxes[j][0]);
    }
    return { groups: boxes.length, count: hits.length, pairs: hits };
  }

  // for checks only: put the scene at a scroll position without scrolling
  window.__hero = {
    get ready() { return ready; },
    get parts() { return parts.length; },
    get timing() { return { load_ms: Math.round(tLoad), shading_ms: Math.round(tPrep) }; },
    get layout() { return { lift: +lay.LIFT.toFixed(2), slideFront: +lay.D_F.toFixed(2), slideRear: +lay.D_R.toFixed(2), length: +(lay.L.max.x - lay.L.min.x).toFixed(2), order: [...units.values()].sort((a, b) => b.station - a.station).map((u) => u.row + ':' + u.name) }; },
    overlaps,
    still(w = 1200, h = 720, q = 0.8) { stillMode = true; const pr = renderer.getPixelRatio(), keep = p; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; p = 0; draw(0);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#0b0d10'; g.fillRect(0, 0, w, h); g.drawImage(renderer.domElement, 0, 0);
      stillMode = false; renderer.setPixelRatio(pr); p = keep; size(); draw(0); return c.toDataURL('image/webp', q); },
    bench(n = 20) { const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { p = 0.1 + 0.7 * i / n; draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const ms = (performance.now() - t) / n; draw(0); return { frame_ms: +ms.toFixed(1), triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, pixel_ratio: renderer.getPixelRatio() }; },
    show(name, on) { const u = units.get(name); if (u) for (const q of u.parts) q.mesh.visible = on; if (ready) draw(0); return !!u; },
    set(v) { forced = v; p = v; if (ready) draw(0); },
    release() { forced = null; kick(); },
  };
  target = progress();
  size();
}

start();
wide.addEventListener('change', () => { if (wide.matches) start(); else location.reload(); });
