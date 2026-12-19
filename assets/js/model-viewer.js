// Generic CAD viewer for the portfolio.
// Loads one merged GLB (tools/merge_glb.py: one top-level node per NX
// component, named after the part), colours parts by family, optionally cuts a
// half-section facing the camera and spins named rotor groups.
// Pages declare an import map for the bare "three" specifier.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from '../vendor/three/examples/jsm/controls/OrbitControls.js';
import { toCreasedNormals } from '../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

const PALETTE = {
  casing: 0x4a4f57, hot: 0xb06a35, bright: 0xd4d7dc, shaft: 0x8d9399, core: 0x9ba1a8,
  dark: 0x2c3036, accent: 0xd9a35b, carbon: 0x50565f, rubber: 0x2b2e33,
};

// The CAD look (Tri, 26 Nov 2026: the turbofan hero is the standard for every viewer, poster and hero).
// Written out as look.json in the shared CAD hand-off folder; keep the two in step.
export const LOOK = {
  exposure: 1.0,                                      // ACES filmic tone mapping, sRGB output
  hemi: { sky: 0x9fb0c8, ground: 0x15171b, intensity: 0.45 },
  key: { color: 0xffffff, intensity: 1.7 },           // at the camera, raised by 2 x model radius
  rim: { color: 0xd9a35b, intensity: 1.0 },           // warm, opposite the camera, raised the same
  // Dark parts (carbon, battery wraps, rubber) must read on the dark stage: near-black base colours are lifted to a
  // dark grey floor and made a little glossier so the softboxes and the warm rim outline them.
  dark: { floor: 0.045, tint: 0x4a5059, roughnessMax: 0.45, envMin: 1.4 },
  // Metals read like the turbofan's (metalness 0.7, roughness 0.34): pure mirrors would only reflect the dark stage.
  metal: { metalnessMax: 0.7, roughnessMin: 0.3 },
  // Material classes by GLB material name, first match wins (Tri, 27 Nov 2026: the turbofan's darker metallic greys,
  // with materials still separating). Colours are sRGB. Unnamed metals fall back by brightness (aluminium if bright).
  metals: [
    { name: 'tungsten heavy alloy', match: /tungsten|wolfram|densimet|inermet|heavy[\s_-]?alloy|\bw[\s_-]?ni(?:fe|cu)?\b/i, color: 0x5f6369, roughness: 0.36 },
    { name: 'aluminium', match: /alumin|\bal[\s_-]?\d|^m_al|6061|7075|5052|a356|\b2014\b/i, color: 0x9ba1a8, roughness: 0.42 },
    { name: 'steel', match: /steel|4130|4140|4340|maraging|stainless|\bss[\s_-]?\d|zinc/i, color: 0x858d96, roughness: 0.34 },
    { name: 'titanium', match: /titan|ti-6al/i, color: 0x8a8780, roughness: 0.36 },
    { name: 'nickel alloy', match: /inconel|waspaloy|nimonic/i, color: 0x6f6a62, roughness: 0.38 },
    { name: 'gold', match: /gold/i, color: 0xc9a55e, roughness: 0.3 },
    { name: 'brass or bronze', match: /brass|bronze|copper/i, color: 0xb8935a, roughness: 0.32 },
  ],
};

// A soft studio "HDRI" made in code: a vertical gradient dome plus two
// softboxes, prefiltered with PMREM. Gives metals something to reflect.
// bright: a light studio (pale dome, stronger softboxes) for models that bring
// their own polished-metal PBR materials, so aluminium reads as aluminium.
function studioEnvironment(renderer, bright = false) {
  const env = new THREE.Scene();
  const dome = new THREE.SphereGeometry(1, 48, 24);
  const cols = []; const c = new THREE.Color();
  const top = new THREE.Color(bright ? 0xf4f6f8 : 0x8f98a3), bottom = new THREE.Color(bright ? 0x7d838b : 0x0b0d10);
  const pos = dome.attributes.position;
  for (let i = 0; i < pos.count; i++) { const t = Math.pow((pos.getY(i) + 1) / 2, 1.6); c.copy(bottom).lerp(top, t); cols.push(c.r, c.g, c.b); }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  env.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  box(0.9, 0.5, 0.3, 0.85, 0.4, bright ? 6.0 : 3.0);      // overhead key softbox
  box(0.35, 0.9, -0.95, 0.2, -0.2, bright ? 3.0 : 1.4);   // side strip for edge highlights
  if (bright) box(0.6, 0.6, 0.9, 0.3, -0.6, 2.2);         // back-right fill so far faces are not black
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.035).texture; pm.dispose();
  return tex;
}

// Soft contact shadow: a radial gradient on a plane under the model.
// LOOK.dark: lift a near-black PBR material to the floor luminance (linear), tinted towards LOOK.dark.tint.
const darkTint = new THREE.Color(LOOK.dark.tint);
function liftDark(mt) {
  if (!mt || !mt.color) return;
  // Metal class: by material name, else (an unnamed metal) by how bright its base colour is.
  if ((mt.metalness ?? 0) >= 0.5) {
    const lum0 = 0.2126 * mt.color.r + 0.7152 * mt.color.g + 0.0722 * mt.color.b;
    const sat = Math.max(mt.color.r, mt.color.g, mt.color.b) - Math.min(mt.color.r, mt.color.g, mt.color.b);
    const cls = LOOK.metals.find((m) => m.match.test(mt.name || ''))
      || (sat < 0.08 ? LOOK.metals.find((m) => m.name === (lum0 > 0.45 ? 'aluminium' : 'steel')) : null);
    if (cls) { mt.color.setHex(cls.color); mt.roughness = cls.roughness; }
  }
  if ('metalness' in mt) mt.metalness = Math.min(mt.metalness ?? 0, LOOK.metal.metalnessMax);
  if ('roughness' in mt) mt.roughness = Math.max(mt.roughness ?? 1, LOOK.metal.roughnessMin);
  const c = mt.color, lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;  // three keeps colours linear
  if (lum >= LOOK.dark.floor) return;
  const tl = 0.2126 * darkTint.r + 0.7152 * darkTint.g + 0.0722 * darkTint.b;
  c.lerp(darkTint, Math.min(1, (LOOK.dark.floor - lum) / Math.max(1e-6, tl - lum)));
  if ('roughness' in mt) mt.roughness = Math.min(mt.roughness ?? 1, LOOK.dark.roughnessMax);
  mt.envMapIntensity = Math.max(mt.envMapIntensity ?? 1, LOOK.dark.envMin);
}

function contactShadow(w, d, strength = 1) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'); const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, `rgba(0,0,0,${0.55 * strength})`); grd.addColorStop(0.6, `rgba(0,0,0,${0.18 * strength})`); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = -1;
  return m;
}

// Fetch a .glb or a gzip-wrapped .glb.gz. Hosts that already send
// Content-Encoding: gzip hand back plain GLB bytes, so sniff the magic first.
async function fetchGLB(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const total = +res.headers.get('content-length') || 0;
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    if (onProgress && total) onProgress(Math.min(0.95, got / total));
  }
  let buf = await new Blob(chunks).arrayBuffer();
  const head = new Uint8Array(buf, 0, 4);
  if (head[0] === 0x1f && head[1] === 0x8b) {
    const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    buf = await new Response(ds).arrayBuffer();
  }
  return buf;
}

export async function mountModel(canvas, opts) {
  const o = Object.assign({ families: [], spin: [], section: false, distance: 2.6, view: [-1, 0.5, 1.2],
    autoRotate: true, zoom: false, exposure: 1.0 }, opts);
  o.distance *= o.zoomOut || 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure * LOOK.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 100000);
  // Every model uses the turbofan's dark studio (the bright one was for the retired light plate).
  scene.environment = studioEnvironment(renderer, false);
  scene.add(new THREE.HemisphereLight(LOOK.hemi.sky, LOOK.hemi.ground, LOOK.hemi.intensity));
  const key = new THREE.DirectionalLight(LOOK.key.color, LOOK.key.intensity); scene.add(key);
  const rim = new THREE.DirectionalLight(LOOK.rim.color, LOOK.rim.intensity); scene.add(rim);

  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const mats = {};
  const matFor = (fam) => mats[fam] || (mats[fam] = new THREE.MeshStandardMaterial({
    color: PALETTE[fam] ?? PALETTE.core,
    metalness: ['casing', 'carbon', 'rubber'].includes(fam) ? 0.25 : 0.7,
    roughness: ['casing', 'carbon', 'rubber'].includes(fam) ? 0.62 : 0.34,
    envMapIntensity: ['casing', 'carbon', 'rubber'].includes(fam) ? 0.5 : 0.9,
    side: THREE.DoubleSide, clippingPlanes: o.section ? [clip] : [], flatShading: !!o.flat,
  }));
  const familyOf = (n) => (o.families.find(([re]) => re.test(n)) || [0, o.defaultFamily || 'core'])[1];

  const buf = await fetchGLB(o.src, o.onProgress);
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  const root = new THREE.Group(); root.add(gltf.scene);
  // exclude: parts hidden from the web view (e.g. a part an audit found not
  // yet attached), so nothing on the site visibly floats.
  if (o.exclude) [...gltf.scene.children].filter((p) => o.exclude.test(p.name)).forEach((p) => p.removeFromParent());
  const parts = [...gltf.scene.children];
  // pbr: the GLB brings its own materials (Blender pipeline), so keep them and
  // only add the studio reflections and the section plane. Otherwise colour by family.
  let tris = 0;
  gltf.scene.traverse((m) => { if (m.isMesh) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; });
  const crease = o.crease ?? (tris < 400000 ? 35 : 0);
  for (const part of parts) {
    const fam = familyOf(part.name);
    part.traverse((m) => {
      if (!m.isMesh) return;
      if (o.pbr) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mt) => {
          mt.envMapIntensity = mt.envMapIntensity ?? 1; if (o.section) mt.clippingPlanes = [clip]; mt.side = THREE.DoubleSide;
          liftDark(mt);
        });
        if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
        return;
      }
      m.material = matFor(fam);
      // Normals: crease-angle normals (smooth across curves, sharp at real edges)
      // for anything up to ~400k triangles; plain smooth normals above that.
      if (crease && !o.flat) m.geometry = toCreasedNormals(m.geometry, THREE.MathUtils.degToRad(crease));
      else if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    });
  }
  gltf.scene.updateMatrixWorld(true);

  // Manifest (<name>.json next to the GLB): which nodes are housing (ghost toggle)
  // and how far each part moves when exploded. Names match a node exactly or a
  // Blender duplicate of it ("gear2" also matches "gear2.001").
  const man = o.manifest || {};
  // Outermost matches only: some GLBs (e.g. the turbofan) repeat a name on a group and its mesh, and moving both
  // would apply an explode offset twice.
  const byName = (n) => {
    const out = []; gltf.scene.traverse((x) => { if (x.name === n || x.name.startsWith(n + '.')) out.push(x); });
    const set = new Set(out), nested = (x) => { for (let p = x.parent; p; p = p.parent) if (set.has(p)) return true; return false; };
    return out.filter((x) => !nested(x));
  };
  const housingNames = [...(man.housing || []), ...(man.parts || []).filter((p) => p.role === 'housing').map((p) => p.name)];
  const housing = housingNames.flatMap(byName);
  const explodeMap = Object.assign({}, man.explode || {}, Object.fromEntries((man.parts || []).filter((p) => p.explode).map((p) => [p.name, p.explode])));
  const movers = Object.entries(explodeMap).flatMap(([n, d]) => byName(n).map((node) => ({ node, from: node.position.clone(), to: node.position.clone().add(new THREE.Vector3(...d)) })));
  // Subsystems (a manifest part may carry "subsystem": "<key>"): the page's subsystem buttons show or hide each group,
  // so a whole machine made of several assemblies can sit in one viewer.
  const subsystems = new Map();
  for (const p of man.parts || []) if (p.subsystem) subsystems.set(p.subsystem, [...(subsystems.get(p.subsystem) || []), ...byName(p.name)]);
  const setSubsystem = (key, on) => { for (const node of subsystems.get(key) || []) node.visible = on; };

  // Axis + centre. If axisFrom is given, the matching parts form an
  // axisymmetric ring: thinnest dimension = axis, centre on the centreline.
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  let ref = box;
  if (o.axisFrom) {
    const ring = new THREE.Box3();
    parts.filter((p) => o.axisFrom.test(p.name)).forEach((p) => ring.expandByObject(p));
    if (!ring.isEmpty()) ref = ring;
  }
  const rs = ref.getSize(new THREE.Vector3());
  const axisKey = o.axisFrom ? (rs.x <= rs.y && rs.x <= rs.z ? 'x' : rs.y <= rs.z ? 'y' : 'z') : (o.axis || 'y');
  const centre = ref.getCenter(new THREE.Vector3());
  centre[axisKey] = box.getCenter(new THREE.Vector3())[axisKey];
  if (!o.axisFrom) centre.copy(box.getCenter(new THREE.Vector3()));
  const axis = new THREE.Vector3(); axis[axisKey] = 1;

  // Spinning groups pivot about the centreline.
  const spinners = o.spin.map(({ match, speed }) => {
    const g = new THREE.Group(); g.position.copy(centre); gltf.scene.add(g);
    parts.filter((p) => match.test(p.name)).forEach((p) => { g.attach(p); });
    return { g, speed };
  });
  // attach() rewrote spinning parts' positions relative to their group (placed at the centre), so re-read each mover's
  // start after it; the groups only translate, so the offset keeps its direction (axial offsets stay axial as they spin).
  movers.forEach((m) => { const d = m.to.clone().sub(m.from); m.from.copy(m.node.position); m.to.copy(m.node.position).add(d); });

  gltf.scene.position.copy(centre).negate();
  const holder = new THREE.Group(); holder.add(root); scene.add(holder);
  // Turn the model so its main axis reads well: engines along X, others upright.
  if (o.axisFrom) {
    if (axisKey === 'y') holder.rotation.z = -Math.PI / 2;
    if (axisKey === 'z') holder.rotation.y = Math.PI / 2;
  } else if (o.up === 'z') holder.rotation.x = -Math.PI / 2;
  if (o.flip) holder.rotation.y += Math.PI;
  const radius = Math.max(size.x, size.y, size.z) / 2;
  holder.updateMatrixWorld(true);
  const world = new THREE.Box3().setFromObject(holder);
  // Frame for both states: also measure the exploded layout, so no part leaves the view when exploding.
  const framing = world.clone();
  if (movers.length) {
    movers.forEach((m) => m.node.position.copy(m.to)); holder.updateMatrixWorld(true);
    framing.union(new THREE.Box3().setFromObject(holder));
    movers.forEach((m) => m.node.position.copy(m.from)); holder.updateMatrixWorld(true);
  }
  const sphere = framing.getBoundingSphere(new THREE.Sphere());
  // Each state is framed for itself: the assembled model fills and centres the view, and while parts glide out the
  // camera eases to the assembled + exploded extents (one-sided explodes, e.g. bolts lifted off a housing, stay centred).
  const sphA = world.getBoundingSphere(new THREE.Sphere()), sphE = sphere;
  const frameAt = (k) => ({ c: sphA.center.clone().lerp(sphE.center, k), r: sphA.radius + (sphE.radius - sphA.radius) * k });
  let frameK = 0;
  if (o.shadow !== false) {
    const ws = world.getSize(new THREE.Vector3());
    const sh = contactShadow(ws.x * 1.5, ws.z * 1.5);
    sh.position.set(sphA.center.x, world.min.y - radius * 0.01, sphA.center.z);  // under the assembled model
    scene.add(sh);
  }

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.06; controls.rotateSpeed = 0.7;
  controls.enablePan = false; controls.enableZoom = o.zoom;
  // Zoom limits: never inside the part, never so far it becomes a dot.
  controls.minDistance = sphere.radius * 1.1; controls.maxDistance = sphere.radius * 6;
  controls.autoRotate = o.autoRotate && !reduce; controls.autoRotateSpeed = o.rotateSpeed || 0.35;
  // Auto-rotate until the visitor takes over; then the model stays where they leave it.
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  camera.position.copy(new THREE.Vector3(...o.view).normalize().multiplyScalar(radius * o.distance));
  camera.near = radius / 50; camera.far = radius * 40; camera.updateProjectionMatrix();
  if (o.offsetY) controls.target.y = radius * o.offsetY;
  // Fitted models orbit the centre of the assembled model; frameAt() moves that centre as the model explodes.
  if (o.fit) { controls.target.copy(sphA.center); camera.position.add(sphA.center); }
  controls.update();

  // fitAspect: below this width/height ratio, pull the camera back so the
  // model still fits horizontally (portrait phones, narrow panes).
  // Camera distance that fits a sphere of radius r in whichever field of view is tighter.
  const fitLen = (r, margin = o.fitMargin || 0.78) => {
    const v = THREE.MathUtils.degToRad(camera.fov) / 2, hh = Math.atan(Math.tan(v) * camera.aspect);
    return r / Math.sin(Math.min(v, hh)) * margin;
  };
  // Camera for frame k (0 assembled, 1 exploded), for every viewer. Fitted models: the frame's centre and fit distance.
  // Unfitted presets (the turbofan) keep their own close starting crop, then ease to the whole exploded sphere, fitted
  // with no margin so the full exploded length stays in view at any orbit (its 9.5 m stack would otherwise leave the
  // frame as auto-rotate swings it across the screen); the target moves with the frame centre.
  const startTarget = controls.target.clone();
  const freeLen = () => radius * o.distance * (o.fitAspect ? Math.max(1, o.fitAspect / camera.aspect) : 1);
  const lenAt = (k) => {
    if (o.fit) return fitLen(frameAt(k).r);
    const a = freeLen(), b = Math.max(a * sphE.radius / sphA.radius, fitLen(sphE.radius, 1));
    return a + (b - a) * k;
  };
  const targetAt = (k) => (o.fit ? frameAt(k).c : startTarget.clone().add(frameAt(k).c.sub(sphA.center)));
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    // A narrow phone needs the exploded frame farther out than the usual zoom-out limit.
    controls.maxDistance = Math.max(sphere.radius * 6, lenAt(1) * 1.25);
    // Fitted: the bounding sphere fits whichever field of view is tighter. fitAspect: below that width/height ratio,
    // pull back so the model still fits across.
    if (o.fit || o.fitAspect) camera.position.sub(controls.target).setLength(lenAt(frameK)).add(controls.target);
  };
  new ResizeObserver(resize).observe(canvas); resize();

  // The starting view, kept for "Reset view" (fit-to-view).
  const home = { pos: camera.position.clone(), target: controls.target.clone() };

  // Ghost housing: housing nodes turn see-through so the parts inside show.
  const ghostMats = new Map();
  const setGhost = (on) => {
    for (const h of housing) h.traverse((m) => {
      if (!m.isMesh) return;
      if (on) {
        if (!ghostMats.has(m)) ghostMats.set(m, m.material);
        const g = (Array.isArray(m.material) ? m.material[0] : m.material).clone();
        Object.assign(g, { transparent: true, opacity: 0.16, depthWrite: false });
        m.material = g;
      } else if (ghostMats.has(m)) m.material = ghostMats.get(m);
    });
  };
  // Exploded view: parts glide to their offsets (instant with reduced motion).
  let explodeT = 0, explodeGoal = 0;
  const setExploded = (on) => { explodeGoal = on ? 1 : 0; if (reduce) explodeT = explodeGoal; };
  // Reset to the starting direction, framed for the current state (assembled or exploded).
  const resetView = () => {
    const c = targetAt(frameK), dir = home.pos.clone().sub(home.target).setLength(lenAt(frameK));
    controls.target.copy(c); camera.position.copy(c).add(dir); controls.autoRotate = false; resize(); controls.update();
  };

  let visible = true, last = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const q = new THREE.Quaternion(); const yz = new THREE.Vector3(); const up = new THREE.Vector3(0, radius * 2, 0);
  // One frame: lights follow the camera; the section removes the half nearest the viewer.
  const draw = () => {
    controls.update();
    key.position.copy(camera.position).add(up);
    rim.position.copy(camera.position).multiplyScalar(-1).add(up);
    if (o.section) { yz.set(0, camera.position.y * 0.35, camera.position.z).normalize().negate(); clip.normal.copy(yz); }
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop((t) => {
    if (!visible || document.hidden) { last = t; return; }
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!reduce) for (const s of spinners) { q.setFromAxisAngle(axis, dt * s.speed); s.g.quaternion.premultiply(q); }
    if (movers.length && explodeT !== explodeGoal) {
      explodeT = explodeGoal > explodeT ? Math.min(1, explodeT + dt * 2.5) : Math.max(0, explodeT - dt * 2.5);
      const k = explodeT * explodeT * (3 - 2 * explodeT);
      for (const m of movers) m.node.position.lerpVectors(m.from, m.to, k);
      {  // ease the framing with the parts, keeping the visitor's orbit direction and zoom ratio (every viewer)
        const off = camera.position.clone().sub(controls.target), ratio = off.length() / lenAt(frameK), c = targetAt(k);
        controls.target.copy(c); camera.position.copy(c).add(off.setLength(lenAt(k) * ratio));
        frameK = k;
      }
    }
    draw();
  });
  o.onProgress && o.onProgress(1);
  canvas.dataset.ready = '1';
  canvas.parentElement && canvas.parentElement.setAttribute('data-ready', '');
  // Dev helper: render one frame and return it as a PNG blob (used to make
  // the poster images shown while the model loads).
  canvas.capture = () => new Promise((res) => { draw(); canvas.toBlob(res, 'image/png'); });
  return { renderer, scene, camera, controls, setGhost, setExploded, resetView, setSubsystem,
           hasHousing: housing.length > 0, canExplode: movers.length > 0, subsystems: [...subsystems.keys()] };
}

// Live 3D only when it will help: WebGL works, the visitor has not asked for
// reduced motion and is not saving data. Otherwise the poster render stays.
function liveAllowed() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (navigator.connection && navigator.connection.saveData) return false;
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// The manifest's default camera ({position, target}) becomes a view direction;
// the viewer then fits the model to the screen along it. "view" ([x,y,z]) also works.
function viewOf(m) {
  if (Array.isArray(m.view)) return m.view;
  const c = m.camera;
  if (c && c.position && c.target) return c.position.map((v, i) => v - c.target[i]);
  return [-1, 0.55, 1.2];
}

// Wire the viewer's toolbar buttons (Ghost housing / Exploded / Reset view).
function wireTools(stage, api) {
  for (const b of stage.querySelectorAll('[data-v]')) {
    const kind = b.dataset.v;
    if ((kind === 'ghost' && !api.hasHousing) || (kind === 'explode' && !api.canExplode)
        || (kind === 'sub' && !api.subsystems.includes(b.dataset.sub))) { b.hidden = true; continue; }
    b.addEventListener('click', () => {
      if (kind === 'reset') return api.resetView();
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      if (kind === 'sub') return api.setSubsystem(b.dataset.sub, on);  // pressed = shown
      if (kind === 'ghost') api.setGhost(on); else api.setExploded(on);
    });
  }
}

// Presets for the models on this site (family colours, spin groups, framing).
export const MODELS = {
  turbofan: {
    src: 'assets/models/turbofan.glb.gz', section: true, axisFrom: /^fan_blade_\d+$/,
    // Accessory gearbox lugs sit ~117 mm off the fan case (connectivity audit,
    // 26 Nov 2026); hidden until its mounts are fixed.
    exclude: /^accessories$/,
    families: [
      [/cowl|fan_case|nozzle|combustor_case|accessories|externals|nacelle|inlet/, 'casing'],
      [/hpt|lpt|combustor|turbine/, 'hot'],
      [/fan_blade|fan_disc|centre_cone|spinner/, 'bright'],
      [/shaft|brg/, 'shaft'],
    ],
    spin: [
      { match: /fan_blade|fan_disc|centre_cone|booster_rotor|lp_shaft|lpt_rotor|lpt_blade|lpt_disc/, speed: 0.5 },
      { match: /hp_shaft|hpc_rotor|hpt_blade|hpt_disc|hpt_rotor/, speed: 1.3 },
    ],
  },
  gearbox: {
    src: 'assets/models/gearbox.glb.gz', section: true, axis: 'y', fit: true, fitMargin: 0.92, view: [-1, 0.55, 1.25],
    families: [[/housing/, 'casing'], [/gear|pinion/, 'bright'], [/shaft/, 'shaft'], [/brg/, 'accent']],
  },
  quadcopter: {
    src: 'assets/models/quadcopter.glb.gz', up: 'z', fit: true, fitMargin: 0.68, view: [-1, 0.75, 1.1],
    families: [[/plate|arm/, 'carbon'], [/motor/, 'shaft'], [/prop/, 'bright'], [/camera/, 'accent'], [/battery|avionics/, 'dark'], [/clamp|mount/, 'core']],
  },
  fsae_corner: {
    src: 'assets/models/fsae_corner.glb', up: 'z', fit: true, fitMargin: 0.8, view: [1.1, 0.45, 1.2],
    families: [[/wheel/, 'rubber'], [/upright/, 'accent'], [/uca|lca|pushrod/, 'bright'], [/rocker|damper/, 'shaft'], [/chassis/, 'dark']],
  },
  fsae_steering: {
    src: 'assets/models/fsae_steering.glb', up: 'z', fit: true, fitMargin: 0.6, view: [0.6, 0.55, 1.3],
    families: [[/housing/, 'casing'], [/rack/, 'bright'], [/tie_rod/, 'accent'], [/column/, 'shaft']],
  },
  evc_hovercraft: {
    // Meshed from the Fusion 360 STEP (tools/step_to_glb.py, stray parts dropped).
    src: 'assets/models/evc_hovercraft.glb', fit: true, fitMargin: 0.75, view: [-1.1, 0.7, 1.1],
    families: [[/skirt/i, 'accent'], [/fan|blade|prop/i, 'bright'], [/motor/i, 'shaft'], [/plate|base|deck/i, 'casing'],
               [/80.?20|extrusion|frame|bar/i, 'dark'], [/rudder/i, 'core'], [/seat/i, 'rubber']],
  },
};

// Mount every <canvas data-model="name"> on the page, lazily (when it nears
// the viewport). data-base points at the site root for nested pages.
export function autoMount(root = document) {
  const canvases = [...root.querySelectorAll('canvas[data-model], canvas[data-glb]')];
  const live = liveAllowed();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const c = e.target;
      const base = c.dataset.base || '';
      const stage = c.parentElement;
      const status = stage.querySelector('[data-status]');
      if (!live) { if (status) status.textContent = 'Studio render'; continue; }  // poster stays
      const onProgress = (p) => { if (status) status.textContent = p < 1 ? `Loading ${Math.round(p * 100)}%` : 'Live 3D'; };
      const onLoadError = (err) => { if (status) status.textContent = 'Studio render'; console.error(err); };  // poster stays
      if (c.dataset.glb) {
        // Blender-pipeline model: assets/models/glb/<name>.glb + <name>.json (parts, housing, explode, camera).
        const name = c.dataset.glb, dir = base + 'assets/models/glb/';
        // 0.95: the assembled model is framed on its own (no longer with its exploded extents), so allow a little more room.
        const load = (manifest) => mountModel(c, Object.assign({ pbr: true, fit: true, fitMargin: 0.95, zoom: true, view: viewOf(manifest) },
          JSON.parse(c.dataset.opts || '{}'), { src: dir + name + '.glb', manifest, onProgress }))
          .then((api) => { c.viewer = api; wireTools(stage, api); }).catch(onLoadError);
        fetch(dir + name + '.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((manifest) => {
          // Heavy models (over 4 MB) never load by themselves: the poster stays until the visitor asks.
          const mb = +manifest.size_mb || 0;
          if (mb <= 4) return load(manifest);
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'v-load mono'; b.textContent = `Load the 3D model · ${mb.toFixed(1)} MB`;
          b.addEventListener('click', () => { b.remove(); load(manifest); });
          stage.appendChild(b);
        });
        continue;
      }
      const preset = MODELS[c.dataset.model];
      if (!preset) continue;
      // Optional manifest (assets/models/<name>.json, same format as the GLB pages: explode, housing). The page marks
      // the canvas with data-manifest only when the file exists, so nothing 404s and buttons without data stay hidden.
      const man = c.dataset.manifest ? fetch(base + 'assets/models/' + c.dataset.model + '.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
                                     : Promise.resolve({});
      man.then((manifest) => mountModel(c, Object.assign({}, preset, JSON.parse(c.dataset.opts || '{}'), { src: base + preset.src, manifest, onProgress })))
        .then((api) => { c.viewer = api; wireTools(stage, api); }).catch(onLoadError);
    }
  }, { rootMargin: '300px' });
  canvases.forEach((c) => io.observe(c));
}
