// Mounting for the nested V10 and turbofan cards (written by tools/build_nested.py). Uses the site's own viewer.
import * as THREE from 'three';
import { mountModel, MODELS } from './model-viewer.js?v=552513f2';
const rx = (s) => new RegExp(s);

// Motion: the released motion laws (nested-models/v10_motion.json, from each package's motion_form.json) drive the
// parts by crank angle. Programme frame (x, y, z) in mm -> model frame (x, z, -y) in m; every pose is relative to the
// released pose at crank angle 0, which is how each package's model was drawn.
const P = (v) => new THREE.Vector3(v[0], v[2], -v[1]);
const X = new THREE.Vector3(1, 0, 0);
const interp = (vals, cam) => { const c = ((cam % 360) + 360) % 360, n = vals.length, s = 360 / n, i = Math.floor(c / s), f = c / s - i;
  return vals[i % n] * (1 - f) + vals[(i + 1) % n] * f; };
function makeDriver(p) {
  const q = new THREE.Quaternion(), pos = new THREE.Vector3();
  if (p.type === 'rotate') {
    const ax = P(p.axis).normalize(), o = P(p.origin).multiplyScalar(1e-3);
    return (th) => { q.setFromAxisAngle(ax, THREE.MathUtils.degToRad(p.ratio * th)); pos.copy(o).sub(o.clone().applyQuaternion(q)); return [q, pos]; };
  }
  if (p.type === 'lift') {
    const ax = P(p.axis).normalize(), v0 = interp(p.vals, p.phase_deg);
    return (th) => { q.identity(); pos.copy(ax).multiplyScalar((interp(p.vals, p.ratio * th + p.phase_deg) - v0) * 1e-3); return [q, pos]; };
  }
  if (p.type === 'rock') {
    const ax = P(p.axis).normalize(), o = P(p.origin).multiplyScalar(1e-3), a0 = interp(p.vals, p.phase_deg);
    return (th) => { q.setFromAxisAngle(ax, THREE.MathUtils.degToRad(interp(p.vals, p.ratio * th + p.phase_deg) - a0));
                     pos.copy(o).sub(o.clone().applyQuaternion(q)); return [q, pos]; };
  }
  if (p.type === 'slider_crank') {
    const O = P(p.crank_origin).multiplyScalar(1e-3), b = P(p.bore_axis).normalize(), r = p.throw_mm * 1e-3, l = p.rod_mm * 1e-3;
    const big = (th) => b.clone().multiplyScalar(r).applyAxisAngle(X, THREE.MathUtils.degToRad((p.sense || 1) * (th - p.tdc_crank_deg)));
    const pinS = (B) => { const a = B.dot(b), perp = B.clone().sub(b.clone().multiplyScalar(a)); return a + Math.sqrt(l * l - perp.lengthSq()); };
    const B0 = big(0), s0 = pinS(B0), d0 = b.clone().multiplyScalar(s0).sub(B0);
    if (p.role === 'piston') return (th) => { q.identity(); pos.copy(b).multiplyScalar(pinS(big(th)) - s0); return [q, pos]; };
    return (th) => {
      const B = big(th), d = b.clone().multiplyScalar(pinS(B)).sub(B);
      q.setFromAxisAngle(X, Math.atan2(X.dot(d0.clone().cross(d)), d0.dot(d)));
      pos.copy(O).add(B).sub(O.clone().add(B0).applyQuaternion(q)); return [q, pos];
    };
  }
  return null;
}
async function setupMotion(api, stage, status) {
  const btn = stage.querySelector('[data-v="motion"]'), exp = stage.querySelector('[data-v="explode"]');
  const law = await fetch('../assets/models/nested/v10_motion.json').then((r) => r.json()).catch(() => null);
  if (!btn || !law) { if (btn) btn.hidden = true; return; }
  const nodes = new Map(); api.scene.traverse((n) => { if (n.name) nodes.set(n.name, n); });
  const root = (n) => { let p = law.parts[n], k = n; for (let i = 0; p && p.type === 'attached' && i < 8; i++) { k = p.to; p = law.parts[k]; } return p && p.type !== 'attached' ? k : null; };
  const drivers = new Map(), jobs = [];
  for (const [name, node] of nodes) {
    const k = law.parts[name] ? root(name) : null;
    if (!k) continue;
    if (!drivers.has(k)) drivers.set(k, makeDriver(law.parts[k]));
    if (drivers.get(k)) jobs.push([node, drivers.get(k)]);
  }
  if (!jobs.length) { btn.hidden = true; return; }
  let on = false, th = 0, last = 0;
  const reset = () => jobs.forEach(([n]) => { n.quaternion.identity(); n.position.set(0, 0, 0); });
  const step = (t) => {
    if (!on) return;
    th = (th + Math.min(0.05, (t - (last || t)) / 1000) * 90) % 720; last = t;   // one 720 degree cycle in 8 s
    const cache = new Map();
    for (const [n, f] of jobs) { let v = cache.get(f); if (!v) { const [q, p] = f(th); v = [q.clone(), p.clone()]; cache.set(f, v); }
                                 n.quaternion.copy(v[0]); n.position.copy(v[1]); }
    status.textContent = `Crank ${Math.round(th)} deg`;
    requestAnimationFrame(step);
  };
  btn.addEventListener('click', () => {
    on = !on; btn.setAttribute('aria-pressed', String(on));
    if (on) {
      if (exp && exp.getAttribute('aria-pressed') === 'true') { exp.click(); }
      if (exp) exp.disabled = true;
      setTimeout(() => { last = 0; requestAnimationFrame(step); }, 450);
    } else { reset(); if (exp) exp.disabled = false; status.textContent = 'Live 3D'; }
  });
}
// V10 render quality (Tri, 30 Nov: "why does the rendering look so bad compared to the turbine engine").
// 1. Supersampling: the canvas renders at 2x (or the screen's ratio, if higher) and is scaled down, which removes the
//    shimmer on gear teeth that the site's 1.5x cap leaves on these dense models.
// 2. Ghost housing: front faces only, very low opacity, no depth write and drawn after every opaque part, so the casings
//    no longer lay a grey haze of stacked back faces over the gears and cams.
// 3. Parts re-meshed from STEP (manifest "smooth"): their fine, irregular triangles shade blotchy under the site's
//    crease routine, so they get area-weighted normals on merged vertices, split back to the face normal at any corner
//    sharper than 40 degrees (box edges stay crisp, tubes and trumpets read smooth).
async function smoothParts(api, names) {
  if (!names.size) return;
  const U = await import('../vendor/three/examples/jsm/utils/BufferGeometryUtils.js');
  const cos = Math.cos(THREE.MathUtils.degToRad(40)), a = new THREE.Vector3(), b = new THREE.Vector3(), f = new THREE.Vector3(), v = new THREE.Vector3();
  api.scene.traverse((m) => {
    if (!m.isMesh) return;
    let p = m, hit = false; for (let i = 0; p && i < 4; i++, p = p.parent) if (names.has(p.name)) { hit = true; break; }
    if (!hit) return;
    const g0 = m.geometry.clone(); g0.deleteAttribute('normal');
    const g = U.mergeVertices(g0, 1e-6); g.computeVertexNormals();
    const out = g.toNonIndexed(), pos = out.attributes.position, nor = out.attributes.normal;
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i + 1).sub(v.fromBufferAttribute(pos, i)); b.fromBufferAttribute(pos, i + 2).sub(v);
      f.crossVectors(a, b).normalize();
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(nor, i + k); if (v.dot(f) < cos) nor.setXYZ(i + k, f.x, f.y, f.z); }
    }
    m.geometry = out;
  });
}
function quality(api, canvas, manifest) {
  smoothParts(api, new Set(manifest.smooth || []));
  api.renderer.setPixelRatio(Math.min(2.5, Math.max(2, devicePixelRatio)));
  api.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  const names = new Set((manifest.parts || []).filter((p) => p.role === 'housing').map((p) => p.name));
  const housing = []; api.scene.traverse((n) => { if (names.has(n.name)) housing.push(n); });
  const saved = new Map();
  api.setGhost = (on) => housing.forEach((h) => h.traverse((m) => {
    if (!m.isMesh) return;
    if (on) {
      if (!saved.has(m)) saved.set(m, m.material);
      m.material = Object.assign(saved.get(m).clone(), { transparent: true, opacity: 0.1, depthWrite: false, side: THREE.FrontSide });
      m.renderOrder = 10;
    } else if (saved.has(m)) { m.material = saved.get(m); m.renderOrder = 0; }
  }));
}
function wire(stage, api, o, status, manifest) {
  if (o.glb) quality(api, stage.querySelector('canvas'), manifest || {});
  for (const b of stage.querySelectorAll('[data-v]')) {
    const k = b.dataset.v;
    if (k === 'motion') continue;
    if ((k === 'ghost' && !api.hasHousing) || (k === 'explode' && !api.canExplode)) { b.hidden = true; continue; }
    b.addEventListener('click', () => {
      if (k === 'reset') return api.resetView();
      const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on));
      k === 'ghost' ? api.setGhost(on) : api.setExploded(on);
    });
  }
  if (o.motion) setupMotion(api, stage, status);
}
const io = new IntersectionObserver((es) => es.forEach((en) => {
  if (!en.isIntersecting) return; io.unobserve(en.target);
  const c = en.target, stage = c.parentElement, status = stage.querySelector('[data-status]'), o = JSON.parse(c.dataset.nest);
  const onProgress = (p) => { status.textContent = p < 1 ? `Loading ${Math.round(p * 100)}%` : 'Live 3D'; };
  const go = (manifest, opts) => mountModel(c, Object.assign(opts, { manifest, onProgress }))
    .then((api) => { c.viewer = api; wire(stage, api, o, status, manifest); }).catch((err) => { status.textContent = 'Could not load'; console.error(err); });
  if (o.preset) {  // turbofan: the live site's model and manifest (its spools turn by the preset); "keep" shows one module only
    const p = Object.assign({}, MODELS[o.preset], { fitAspect: 1.4, zoomOut: 1.2, zoom: true });
    // One module: the preset finds the engine axis from the fan blade ring (axisFrom). Without the fan blades that falls
    // back to the module box's thinnest side, which turned modules off the engine axis and spun their rotors about the
    // wrong line. The engine axis is GLB x (turbofan.json), so modules state it and centre on their own box.
    if (o.keep) { p.exclude = new RegExp(`^(?!(?:${o.keep.replace(/^\^/, '')}))|^accessories$`); delete p.axisFrom; p.axis = 'x';
                  p.fit = true; p.fitMargin = 0.9; p.section = false; p.view = [-1, 0.45, 1.25]; }
    p.src = '../' + p.src;
    fetch(o.keep ? '../assets/models/nested/tf_' + o.module + '.json' : '../assets/models/' + o.preset + '.json').then((r) => r.json()).catch(() => ({})).then((m) => {
      go(m, p);
    });
    return;
  }
  const dir = '../assets/models/nested/';
  fetch(dir + o.glb + '.json').then((r) => r.json()).then((m) => {
    // crease 35: crease-angle normals on every V10 mesh whatever its size (the site switches them off above 400k
    // triangles, and many package meshes carry no normals), so round parts read smooth and edges stay sharp.
    // fitMargin 0.82: the whole model, assembled, sits inside the frame with room to orbit.
    const opts = { src: dir + o.glb + '.glb', fit: true, fitMargin: 0.82, zoom: true, view: m.view || [-1, 0.55, 1.2], crease: 35,
                   families: (o.families || []).map(([s, f]) => [rx(s), f]), defaultFamily: 'core', axis: o.axis || 'y' };
    if (m.size_mb <= 4) return go(m, opts);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'v-load mono';
    b.textContent = `Load the 3D model · ${m.size_mb.toFixed(1)} MB`;
    b.addEventListener('click', () => { b.remove(); go(m, opts); }); stage.appendChild(b);
  });
}), { rootMargin: '300px' });
document.querySelectorAll('canvas[data-nest]').forEach((c) => io.observe(c));
