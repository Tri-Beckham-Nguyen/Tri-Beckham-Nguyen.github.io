/* Shared figure layer for the project pages (preview, 27 Dec 2026): the small SVG chart layer, the 3D viewer with its
   studio light, and section caps. No library but three.js. */
import * as THREE from 'three';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';
const s = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const h = (n, a = {}, t) => { const e = document.createElement(n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const nf = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });


document.documentElement.classList.add('js-figs');
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.25 });

// printing: the tables stand in for the plots, so open every one for the print and put them back after
addEventListener('beforeprint', () => document.querySelectorAll('details.fb').forEach((d) => { d.dataset.was = d.open ? '1' : ''; d.open = true; }));
addEventListener('afterprint', () => document.querySelectorAll('details.fb').forEach((d) => { if ('was' in d.dataset) { d.open = !!d.dataset.was; delete d.dataset.was; } }));

function guard(id, fn) {
  const fig = document.getElementById(id);
  if (!fig) return;
  const fb = fig.querySelector('details.fb');
  if (fb) fb.open = false;
  Promise.resolve().then(() => fn(fig)).catch((err) => { console.error(id, err); fig.classList.add('broken'); if (fb) fb.open = true; });
}

/* ---------- small chart layer ---------- */
function ticks(a, b, n = 5) {
  const raw = (b - a) / n, p = 10 ** Math.floor(Math.log10(raw)), c = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw - 1e-12);
  const out = []; for (let v = Math.ceil(a / c - 1e-9) * c; v <= b + c * 1e-6; v += c) out.push(+v.toFixed(10));
  return out;
}
function frame(host, o) {
  // drawn at the width it is shown at, so the text keeps its size on a phone
  const W = Math.max(330, Math.min(o.w || 720, Math.round(host.clientWidth || o.w || 720))), H = Math.round((o.h || 400) * (W < 520 ? 0.82 : 1)), m = { l: W < 520 ? 46 : (o.ml ?? 58), r: o.mr ?? 20, t: o.mt ?? 30, b: 46 };
  if (W < 520) { o = { ...o, xt: o.xt.filter((_, i) => i % 2 === 0) }; }
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label });
  const X = (v) => m.l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - m.l - m.r);
  const Y = (v) => H - m.b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - m.t - m.b);
  for (const t of o.yt) svg.append(s('line', { class: 'gl', x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t) }), s('text', { x: m.l - 8, y: Y(t) + 4, 'text-anchor': 'end' }, (o.yf || nf)(t)));
  for (const t of o.xt) svg.append(s('text', { x: X(t), y: H - m.b + 18, 'text-anchor': 'middle' }, (o.xf || nf)(t)));
  svg.append(s('line', { class: 'ax', x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }));
  svg.append(s('text', { class: 'pt', x: m.l, y: 13 }, o.yl), s('text', { x: (m.l + W - m.r) / 2, y: H - 6, 'text-anchor': 'middle' }, o.xl));
  host.replaceChildren(svg);
  seen.observe(host);
  return { svg, X, Y, W, H, m, host };
}
const line = (f, pts, slot, cls = '') => { const p = s('path', { class: 'ln draw ' + cls, 'data-slot': slot, pathLength: 1, d: pts.map((q, i) => (i ? 'L' : 'M') + f.X(q[0]).toFixed(1) + ' ' + f.Y(q[1]).toFixed(1)).join('') }); f.svg.append(p); return p; };
const dot = (f, q, slot, r = 4) => { const c = s('circle', { class: 'dot', 'data-slot': slot, cx: f.X(q[0]), cy: f.Y(q[1]), r }); f.svg.append(c); return c; };

/* Reading layer: the pointer (or the arrow keys) snaps to the nearest stop. A stop is a point the study computed. */
function reader(f, stops, twoD = false) {
  const hair = s('line', { class: 'hair', y1: f.m.t, y2: f.H - f.m.b }), rings = s('g');
  f.svg.append(hair, rings);
  const tip = h('div', { class: 'tip', role: 'status' }); f.host.append(tip);
  let cur = -1;
  const show = (i) => {
    cur = i; const st = stops[i], px = f.X(st.x);
    hair.setAttribute('x1', px); hair.setAttribute('x2', px); hair.style.visibility = 'visible';
    rings.replaceChildren(...(st.marks || []).map((q) => s('circle', { class: 'hot', cx: f.X(q[0]), cy: f.Y(q[1]), r: 7, style: 'visibility:visible' })));
    tip.replaceChildren(h('b', {}, st.head), ...st.rows.map((r) => { const e = h('span', r.slot != null ? { 'data-slot': r.slot } : {}); if (r.slot != null) e.append(h('i')); e.append(r.text); if (r.sub) e.append(h('em', {}, ' ' + r.sub)); return e; }));
    const fr = px / f.W; tip.style.visibility = 'visible';
    tip.style.left = fr < 0.55 ? `calc(${(fr * 100).toFixed(1)}% + 14px)` : 'auto'; tip.style.right = fr < 0.55 ? 'auto' : `calc(${((1 - fr) * 100).toFixed(1)}% + 14px)`;
  };
  const hide = () => { cur = -1; hair.style.visibility = 'hidden'; rings.replaceChildren(); tip.style.visibility = 'hidden'; };
  const near = (ev) => {
    const r = f.svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * f.W, y = (ev.clientY - r.top) / r.height * f.H;
    let b = 0, bd = Infinity;
    stops.forEach((st, i) => { const dx = f.X(st.x) - x, dy = twoD ? f.Y(st.y) - y : 0, d = dx * dx + dy * dy; if (d < bd) { bd = d; b = i; } });
    show(b);
  };
  f.host.addEventListener('pointermove', near); f.host.addEventListener('pointerdown', near); f.host.addEventListener('pointerleave', hide);
  f.host.tabIndex = 0;
  f.host.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); show(Math.max(0, Math.min(stops.length - 1, cur < 0 ? 0 : cur + (ev.key === 'ArrowRight' ? 1 : -1)))); }
    else if (ev.key === 'Escape') hide();
  });
  f.host.addEventListener('blur', hide);
}
function seg(parent, label, opts, onpick) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  opts.forEach(([key, text], i) => { const b = h('button', { type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false' }, text); b.addEventListener('click', () => { wrap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); onpick(key); }); wrap.append(b); });
  parent.append(h('span', {}, label), wrap);
  return wrap;
}


/* The hero's studio: plain light panels baked to an environment map, so metal has something to reflect. */
function studio(v) {
  const r = v.renderer, sc = new THREE.Scene();
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  sc.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), new THREE.MeshBasicMaterial({ color: 0x0a0c10, side: THREE.BackSide })));
  const panel = (w, hh, x, y, z, k, tint) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k).multiply(new THREE.Color(tint)), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
  panel(26, 9, 0, 20, 6, 7.0, 0xfff6ea); panel(12, 18, 22, 5, 12, 3.2, 0xffffff); panel(8, 20, -24, 4, -10, 4.2, 0xbcd6ff); panel(20, 6, 4, 6, -24, 2.6, 0xd6e4ff); panel(30, 4, 0, -18, 8, 0.45, 0xffffff);
  const pm = new THREE.PMREMGenerator(r); v.scene.environment = pm.fromScene(sc, 0.035).texture; pm.dispose();
  const key = new THREE.DirectionalLight(0xfff1de, 0.9); key.position.set(4, 7, 6); const rim = new THREE.DirectionalLight(0x9cc0ff, 1.5); rim.position.set(-5, 4, -7); v.scene.add(key, rim);
}

function viewer(box, { up = 'y', az = 0.7, el = 0.25, stencil = false, shift = null } = {}) {
  // shift: a function giving how far the picture sits to the right of centre, in frame heights (room for a title on the left)
  const canvas = box.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1.6, 0.01, 60);
  if (up === 'z') camera.up.set(0, 0, 1);
  const v = { az, el, d: 3, d0: 3, t: new THREE.Vector3(), az0: az, el0: el, onframe: null, dragging: false };
  let queued = false;
  const place = () => { const c = Math.cos(v.el), a = v.d * c * Math.cos(v.az), b = v.d * c * Math.sin(v.az), u = v.d * Math.sin(v.el);
    if (up === 'z') camera.position.set(v.t.x + a, v.t.y + b, v.t.z + u); else camera.position.set(v.t.x + a, v.t.y + u, v.t.z + b); camera.lookAt(v.t); };
  const draw = () => { queued = false; const again = v.onframe && v.onframe(); place(); renderer.render(scene, camera); if (again) v.invalidate(); };
  v.invalidate = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const offset = (w, hh, k) => { if (k) camera.setViewOffset(w, hh, -k * hh, 0, w, hh); else camera.clearViewOffset(); };
  const size = () => { const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh, false); camera.aspect = w / hh; offset(w, hh, shift ? shift() : 0); camera.updateProjectionMatrix(); v.invalidate(); };
  new ResizeObserver(size).observe(box); size();
  v.fit = (sphere, k = 1.08) => { v.t.copy(sphere.center); const half = THREE.MathUtils.degToRad(camera.fov / 2), fh = Math.atan(Math.tan(half) * Math.min(1, camera.aspect)); v.d0 = v.d = sphere.radius / Math.sin(fh) * k; v.invalidate(); };
  // set the distance so that a cloud of points fills the given share of the frame from the present direction of view
  v.fitPoints = (pts, frac = 0.8) => { const q = new THREE.Vector3(), bx = new THREE.Box3().setFromPoints(pts); bx.getCenter(v.t);
    const measure = () => { place(); camera.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { q.copy(p).project(camera); if (q.z > 1) return null; if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y; } return [x0, x1, y0, y1]; };
    let lo = 0.02, hi = 55;
    for (let k = 0; k < 26; k++) { v.d = (lo + hi) / 2; const m = measure(); if (!m || Math.max(m[1] - m[0], m[3] - m[2]) / 2 > frac || Math.max(-m[0], m[1], -m[2], m[3]) > 0.94) lo = v.d; else hi = v.d; }   // the share asked for, and nothing past the frame's edge
    v.d0 = v.d = hi; v.invalidate(); };
  v.fitBox = (box, frac = 0.8) => { const c = []; for (let i = 0; i < 8; i++) c.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)); v.fitPoints(c, frac); };
  // a still of the present view at a given size, on a clear ground (for the picture shown before the model is ready)
  v.still = (w, hh, refit, k = 0) => { const old = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, hh, false); camera.aspect = w / hh; offset(w, hh, k); camera.updateProjectionMatrix(); if (refit) refit(); place(); renderer.render(scene, camera);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; cv.getContext('2d').drawImage(renderer.domElement, 0, 0); renderer.setPixelRatio(old); size(); if (refit) refit(); return cv; };
  let px = 0, py = 0;
  canvas.addEventListener('pointerdown', (e) => { v.dragging = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!v.dragging) return; v.az -= (e.clientX - px) * 0.008; v.el = Math.max(-1.45, Math.min(1.45, v.el + (e.clientY - py) * 0.006)); px = e.clientX; py = e.clientY; v.invalidate(); });
  const up_ = () => { v.dragging = false; }; canvas.addEventListener('pointerup', up_); canvas.addEventListener('pointercancel', up_);
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!k) return; e.preventDefault(); v.az += k[0]; v.el = Math.max(-1.45, Math.min(1.45, v.el + k[1])); v.invalidate(); });
  const zoom = h('div', { class: 'zoom' });
  for (const [t, lab, fn] of [['+', 'Closer', () => { v.d = Math.max(v.d0 * 0.35, v.d * 0.8); }], ['−', 'Further', () => { v.d = Math.min(v.d0 * 1.6, v.d * 1.25); }], ['Reset', 'Reset the view', () => { v.d = v.d0; v.az = v.az0; v.el = v.el0; }]]) {
    const b = h('button', { type: 'button', class: 'btn', 'aria-label': lab }, t); b.addEventListener('click', () => { fn(); v.invalidate(); }); zoom.append(b); }
  box.append(zoom);
  Object.assign(v, { scene, camera, renderer, canvas });
  return v;
}

/* Start a 3D view when it nears the screen on a wide display; on a small one, on request (the files are megabytes). */
function whenWanted(box, text, start) {
  const msg = box.querySelector('.view-msg');
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) { msg.textContent = 'This browser cannot draw 3D here. The values are in the table below.'; return; }
  const go = () => { msg.textContent = 'Loading ' + text; start().then(() => box.classList.add('ready')).catch((e) => { console.error(e); msg.textContent = 'The 3D view could not be loaded. The values are in the table below.'; }); };
  if (matchMedia('(min-width: 720px)').matches) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '400px' }); io.observe(box); }
  else { msg.replaceChildren('This figure is a 3D view. ', h('br')); const b = h('button', { type: 'button', class: 'btn' }, 'Load it (' + text + ')'); b.addEventListener('click', go); msg.append(b); }
}


/* Section caps: where the cutting plane passes through a solid part, the cut face is filled in the part's own colour.
   Per part group: its back faces add one to the stencil and its front faces take one away (both clipped by the plane),
   so the stencil is non-zero exactly where the plane is inside the solid; a plane drawn there is the cap. */
function sectionCaps(v, groups, plane, size) {
  const caps = new THREE.Group(), extra = [], ball = new THREE.Sphere(); let order = 1;
  const pass = (side, op) => new THREE.MeshBasicMaterial({ side, clippingPlanes: [plane], depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
  const back = pass(THREE.BackSide, THREE.IncrementWrapStencilOp), front = pass(THREE.FrontSide, THREE.DecrementWrapStencilOp);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), plane.normal.clone().negate()), at = plane.normal.clone().multiplyScalar(-plane.constant);
  for (const { meshes, color } of groups) {
    for (const o of meshes) {   // a closed solid the plane does not reach adds nothing to the count: leave it out
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const sp = ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (Math.abs(plane.distanceToPoint(sp.center)) > sp.radius) continue;
      for (const mt of [back, front]) { const m = new THREE.Mesh(o.geometry, mt); m.renderOrder = order; o.add(m); extra.push(m); } }
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2, metalness: 0.25, roughness: 0.62, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }));
    cap.quaternion.copy(q); cap.position.copy(at); cap.renderOrder = order + 0.5; cap.onAfterRender = (r) => r.clearStencil(); caps.add(cap); order++;
  }
  v.scene.add(caps);
  return { show(on) { caps.visible = on; extra.forEach((m) => { m.visible = on; }); }, drop() { v.scene.remove(caps); extra.forEach((m) => m.removeFromParent()); } };
}


export { THREE, NS, calm, dot, frame, guard, h, line, nf, reader, s, sectionCaps, seen, seg, studio, ticks, viewer, whenWanted };
