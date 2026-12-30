/* One open cylinder beside the cycle charts. The charts send the crank angle and the cylinder ('v10-angle'); this view sets the parts to it.
   Motion: the motion table of the display model, which holds the cycle record's piston and valve values for each cylinder.
   Cylinders 1, shown first, and 6 have their own cut bodies and files (v10one.js); this part draws the eight others, cut live.
   Block, head and bedplate are cut on the plane through the bore, the crank just past the rod, the camshafts just past the nearer valves. */
const dock = document.getElementById('v10-dock'), box = dock && dock.querySelector('.dock-stage'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let now = { cycle_deg: 0, cyl: '1' }, view = null;
const OPEN = new Set([1, 6]); let one = null, busy = false; const others = dock && dock.querySelector('.fig-note span'), label = () => { if (others) others.hidden = OPEN.has(+now.cyl); };
addEventListener('v10-angle', (e) => { now = e.detail; label(); if (one) { if (+now.cyl === one.cyl) one.kick(now.cycle_deg); else { one.close(); one = null; go(); } } else if (view) { if (OPEN.has(+now.cyl)) { view.close(); go(); } else view.kick(); } });

async function start() {
  if (busy) return; busy = true; try { for (let c; OPEN.has(c = +now.cyl);) { const m = await import('./v10one.js'); one = await m.open(box, dock, now.cycle_deg, () => { one = null; arm('-35% 0px'); }, c); if (!one) return; if (+now.cyl === c) return one.kick(now.cycle_deg); one.close(); one = null; } } finally { busy = false; }
  const [THREE, { v10model, poser, takeOver, drop }, { finisher, warmStudio }, { studioRoom }, { breather, nextFrame, steady }, { soft, crownMat, light, CUT }] = await Promise.all([import('three'), import('./v10model.js'), import('./finishes.js'), import('./lab.js'), import('./pace.js'), import('./v10one.js')]);
  const { T, scene: g, byName } = await v10model(), canvas = box.querySelector('canvas'), air = breather(); await nextFrame(); let dead = false, built = false;
  const r = steady(new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true })); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.localClippingEnabled = true; takeOver(close);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.05, 20); r.outputColorSpace = THREE.SRGBColorSpace; await nextFrame(); await warmStudio(THREE, r, nextFrame, studioRoom(), 0.035).catch(() => {}); if (dead) return; light(r, scene); scene.add(g);
  const W = (x, y, z) => new THREE.Vector3(x, z, -y);
  const id = (c) => String(c).padStart(2, '0'), bank = (c) => (c <= 5 ? 'a' : 'b'), rods = new Map(T.rods.map((x) => [x.cyl, x]));

  /* what is drawn: castings, crankshaft and weights, camshafts, and each cylinder's own moving parts */
  const OWN = /\/(?:piston|pin|clip|ring\d|rod|cap|bolt|bush|be_shell)_(\d\d)|\/vt_c(\d\d)_(?:in|ex)\d_(?:valve|follower|lash_cap|pvrs_piston)$/, CAST = /\/bh_/, CRANK = /\/(?:crankshaft|cw_\w+)$/, CAMS = /\/vt_camshaft_([ab])_(?:in|ex)$/;
  const own = new Map(), cast = [], crank = [], cams = [];
  for (const [n, o] of byName) { const m = n.match(OWN), k = m && +(m[1] || m[2]); if (k) (own.get(k) || own.set(k, []).get(k)).push([n, o]); else if (CAST.test(n)) cast.push([n, o]); else if (CRANK.test(n)) crank.push([n, o]); else if (CAMS.test(n)) cams.push([n, o]); else o.visible = false; }
  const { pose, sli, info } = poser(T, byName, (n) => OWN.test(n) || CRANK.test(n) || CAMS.test(n));

  /* cutting planes, moved to the cylinder shown; three.js keeps the side the normal points to */
  const P = () => new THREE.Plane(), cut = { x: P(), back: P(), side: P(), crank: P(), cam: P(), camBack: P() };
  const fin = { cast: finisher(THREE, [cut.x, cut.back, cut.side]), crank: finisher(THREE, [cut.crank, cut.back]), cam: finisher(THREE, [cut.cam, cut.camBack]), own: finisher(THREE, []) };
  const meshes = (o) => { const a = []; o.traverse((q) => { if (q.isMesh) a.push(q); }); return a; };
  const crown = crownMat();
  const slotOf = (n) => (/\/piston_/.test(n) ? 3 : 0);
  const ghost = new THREE.MeshStandardMaterial({ color: 0x2d353e, metalness: 0.1, roughness: 0.9, envMapIntensity: 0.35, side: THREE.DoubleSide });
  const wipe = new THREE.Mesh(new THREE.PlaneGeometry(1e-6, 1e-6), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); wipe.frustumCulled = false; wipe.renderOrder = -0.5; wipe.onBeforeRender = (q) => q.clearDepth(); scene.add(wipe);   // the nine others are drawn first and never cover the open one
  for (const [n, o] of cast) { await air(); for (const m of meshes(o)) m.material = soft(fin.cast(m.material.name, n)); }
  for (const [n, o] of crank) for (const m of meshes(o)) m.material = soft(fin.crank(m.material.name, n));
  for (const [n, o] of cams) for (const m of meshes(o)) m.material = soft(fin.cam(m.material.name, n));
  for (const l of own.values()) for (const [n, o] of l) { await air(); for (const m of meshes(o)) { const s = slotOf(n); m.userData.full = s === 3 ? crown : soft(fin.own(m.material.name, n)); m.renderOrder = 0; } } if (dead) return;

  /* cut faces: a plane drawn wherever it lies inside a solid, counted in the stencil; the other planes only trim the face itself */
  let caps = []; const capMat = new Map();
  const cap = (list, plane, trim, color, order) => { const pass = (side, op) => new THREE.MeshBasicMaterial({ side, clippingPlanes: [plane], depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
    const back = pass(THREE.BackSide, THREE.IncrementWrapStencilOp), front = pass(THREE.FrontSide, THREE.DecrementWrapStencilOp);
    for (const [, o] of list) for (const q of meshes(o)) for (const mt of [back, front]) { const m = new THREE.Mesh(q.geometry, mt); m.renderOrder = order; q.add(m); caps.push(m); }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, metalness: 0, roughness: 0.75, clippingPlanes: trim, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }));
    f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), plane.normal.clone().negate()); f.position.copy(plane.normal).multiplyScalar(-plane.constant); f.renderOrder = order + 0.5; f.onAfterRender = (q) => q.clearStencil(); scene.add(f); caps.push(f); };

  const X = new THREE.Vector3(1, 0, 0), aim = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), eye = { at: new THREE.Vector3(), up: new THREE.Vector3(), t: 1, a0: new THREE.Vector3(), u0: new THREE.Vector3() };
  let cyl = 0, az = -0.42, el = 0.1, raf = 0, seen = true;
  const pick = (c, glide) => { glide = glide && cyl && bank(c) === bank(cyl); cyl = c;   // to the other bank: straight there, or the new cylinder is out of the frame on the way
    const k = rods.get(c), xc = k.S[0] * 0.001, bore = W(...k.bore).normalize(), out = new THREE.Vector3().crossVectors(bore, X).normalize(); if (out.y > 0) out.negate();   // out: square to the bore, away from the other bank
    const near = (p, x) => p.set(new THREE.Vector3(-1, 0, 0), x), far = (p, x) => p.set(new THREE.Vector3(1, 0, 0), -x);
    near(cut.x, xc); far(cut.back, xc - 0.0515); cut.side.set(out.clone(), 0.066); near(cut.crank, xc + 0.0092); near(cut.cam, xc + 0.027); far(cut.camBack, xc - 0.034);
    for (const m of caps) { m.removeFromParent(); if (m.geometry.type === 'PlaneGeometry') m.geometry.dispose(); m.material.dispose(); } caps = [];
    const b = bank(c), head = new RegExp('_head_' + b + '$'); for (const [n, o] of cast) o.visible = !/_head_/.test(n) || head.test(n); for (const [n, o] of cams) o.visible = n.includes('_camshaft_' + b + '_');
    cap(cast.filter(([, o]) => o.visible), cut.x, [cut.back, cut.side], CUT, 1); cap(crank.filter(([n]) => /crankshaft/.test(n)), cut.crank, [cut.back], CUT, 2);
    cams.filter(([, o]) => o.visible).forEach((q, i) => cap([q], cut.cam, [cut.camBack], CUT, 3 + i));
    for (const [n, l] of own) for (const [name, o] of l) for (const m of meshes(o)) { if (!m.userData.full) continue; m.material = n === c ? m.userData.full : ghost; m.renderOrder = n === c ? 0 : -1; o.visible = n === c || !/_(lash_cap|pvrs_piston|follower)$/.test(name); }
    aim.copy(bore).multiplyScalar(0.128).addScaledVector(out, 0.004).add(new THREE.Vector3(xc, 0, 0)); up.copy(bore); side.copy(out); eye.a0.copy(eye.at); eye.u0.copy(eye.up); eye.t = glide && !calm.matches ? 0 : 1; };

  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; };
  const draw = () => { pose(now.cycle_deg); const e = eye.t * eye.t * (3 - 2 * eye.t); eye.at.lerpVectors(eye.a0, aim, e); eye.up.lerpVectors(eye.u0, up, e).normalize();
    const o = new THREE.Vector3().crossVectors(X, eye.up).normalize(), d = 0.207 / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect / 0.72);
    cam.position.copy(eye.at).addScaledVector(X, d * Math.cos(el) * Math.cos(az)).addScaledVector(o, d * Math.cos(el) * Math.sin(az)).addScaledVector(eye.up, d * Math.sin(el)); cam.up.copy(eye.up); cam.lookAt(eye.at); cam.updateProjectionMatrix(); r.render(scene, cam); };
  let last = 0; const tick = (t) => { raf = 0; if (+now.cyl !== cyl) pick(+now.cyl, true); if (eye.t < 1) { eye.t = Math.min(1, eye.t + (last ? (t - last) / 1000 : 0.016) / 0.7); last = t; } else last = 0; draw(); if (eye.t < 1) kick(); };
  let ready = false; const kick = () => { if (ready && !raf && seen) raf = requestAnimationFrame(tick); }, lim = (x, a, b) => Math.min(b, Math.max(a, x));
  canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'One cylinder, cut open. Drag, or use the left and right arrow keys, to turn it.'); canvas.removeAttribute('aria-hidden');
  let px = 0, py = 0, drag = false; canvas.addEventListener('pointerdown', (e) => { drag = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = false; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; az = lim(az - (e.clientX - px) * 0.006, -0.95, 0.12); el = lim(el + (e.clientY - py) * 0.004, -0.15, 0.5); px = e.clientX; py = e.clientY; kick(); });
  canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: 0.1, ArrowRight: -0.1 }[e.key]; if (!k) return; e.preventDefault(); az = lim(az + k, -0.95, 0.12); kick(); });
  const ro = new ResizeObserver(() => { if (dead) return; size(); kick(); }), io = new IntersectionObserver((es) => { if (dead) return; seen = es[0].isIntersecting; kick(); }); ro.observe(box); io.observe(box);
  function close(quiet) { if (dead) return; dead = true; if (quiet === true) { view = null; ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); raf = 1; box.classList.remove('ready'); dock.classList.remove('live'); drop(r, canvas); return; } if (!built) { drop(r, canvas); arm('-35% 0px'); return; } view = null; ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); raf = 1; box.classList.remove('ready'); dock.classList.remove('live'); drop(r, canvas); arm('-35% 0px'); }
  /* made ready out of sight, a little per frame: programs in the background (once for every number of cutting planes in use, see scene.js), then a few parts at a time to the graphics card */
  built = true; await nextFrame(); if (dead) return; pick(+now.cyl, false); size();
  { const dot = new THREE.Mesh(new THREE.PlaneGeometry(1e-4, 1e-4)), one = new THREE.Scene(), all = [], first = new Map(); scene.traverse((o) => { if (o.isMesh && !first.has(o.material)) first.set(o.material, o); }); dot.frustumCulled = false; one.add(dot); for (const planes of [[], [cut.crank], [cut.cam, cut.camBack], [cut.x, cut.back, cut.side]]) { await nextFrame(); if (dead) return; dot.material = new THREE.MeshBasicMaterial({ clippingPlanes: planes, colorWrite: false, depthWrite: false }); for (const [m, o] of first) { if ((m.clippingPlanes || []).length !== planes.length) continue; await air(); if (dead) return; r.render(one, cam); const kids = o.children; o.children = []; all.push(r.compileAsync(o, cam, scene)); o.children = kids; } } await Promise.all(all); if (dead) return;
    const shown = []; scene.traverse((o) => { if (o.isMesh && o.visible) shown.push(o); }); for (const o of shown) o.visible = false; for (let i = 0; i < shown.length; i += 10) { for (const o of shown.slice(i, i + 10)) o.visible = true; draw(); await nextFrame(); if (dead) { return; } } }
  if (OPEN.has(+now.cyl)) { close(true); return start(); }   // picked while this view was loading
  ready = true; draw(); view = { kick, close: () => close(true) }; box.classList.add('ready'); dock.classList.add('live');
  /* for checks: how far a part has been moved, against the record's own numbers */
  window.__cyl = { info, get cyl() { return cyl; }, look(a, e) { az = a; el = e; draw(); }, set(c, a) { now = { cycle_deg: a, cyl: String(c) }; if (c !== cyl) pick(c, false); draw(); }, moved(n) { const m = sli.find((x) => x.o.userData.name.endsWith(n)); return m.o.position.clone().sub(m.p).dot(m.d) + m.z; },
    shot(w, h) { const pr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h; draw(); const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.fillStyle = '#0d1014'; q.fillRect(0, 0, w, h); q.drawImage(canvas, 0, 0); r.setPixelRatio(pr); size(); draw(); return c; }, ms(n = 20) { const t = performance.now(); for (let i = 0; i < n; i++) { now = { ...now, cycle_deg: (now.cycle_deg + 5) % 720 }; draw(); r.getContext().finish(); } return (performance.now() - t) / n; }, calls: () => r.info.render };
}

if (box && document.createElement('canvas').getContext('webgl2')) {
  if (matchMedia('(min-width: 720px)').matches && !calm.matches) arm('500px'); else ask();
}
function go(b) { if (b) { b.disabled = true; b.textContent = 'Loading the model'; } return start().then(() => b && b.remove()).catch(async (e) => { console.error(e); if (await window.__again?.()) return; if (b) { b.disabled = false; b.textContent = 'The model did not load. Try again'; } }); }
function arm(rootMargin) { if (!matchMedia('(min-width: 720px)').matches || calm.matches) return ask(); const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin }); io.observe(box); }
function ask() { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn dock-go'; b.textContent = 'Move the parts in 3D (1 MB)'; b.addEventListener('click', () => go(b)); box.append(b); }
