/* The V10 working: the accepted cut at cylinder 3 with the mechanism turning (preview, 27 Dec 2026; DRAFT, not for release).
   Rigid-part motion from the V10 lead's table: no forces, no contact. The angle runs on and is never reset at 720 degrees, because
   idlers and pump gears do not repeat there. The 4 MB model is fetched only when asked for, on wide screens. No zoom, on purpose. */
const sec = document.getElementById('working'), wide = matchMedia('(min-width: 760px) and (min-height: 480px)');
const LEFT_OUT = /\/ie_airbox_/, RPM = 19250;
async function run() {
  const [{ THREE, sectionCaps }, { finisher, studio }, { v10model, poser, takeOver, drop }] = await Promise.all([import('./lab.js'), import('./finishes.js'), import('./v10model.js')]);
  const { T, scene: g, byName } = await v10model(), stage = sec.querySelector('.hs-p'), cv = stage.querySelector('canvas'), quit = new AbortController(); let dead = false; takeOver(close);
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, stencil: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.localClippingEnabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.82;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.01, 60);
  scene.add(g); g.updateMatrixWorld(true);

  const X = T.cut_x_mm * 0.001, plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), X), box = new THREE.Box3(), mats = new Map(); let drawn = 0;
  g.traverse((o) => { const n = o.userData && o.userData.name; if (!n || !n.includes('/')) return; if (LEFT_OUT.test(n)) { o.visible = false; o.traverse((q) => { q.userData.out = 1; }); } else { drawn++; box.union(new THREE.Box3().setFromObject(o)); } });
  const fin = finisher(THREE, [plane]), partOf = (o) => { for (let q = o; q; q = q.parent) if (q.userData.name && q.userData.name.includes('/')) return q.userData.name; return ''; };
  g.traverse((o) => { if (!o.isMesh || o.userData.out) return; const n = o.material.name; if (!mats.has(n)) mats.set(n, { color: fin(n, '').color.getHex(), meshes: [] }); o.material = fin(n, partOf(o)); mats.get(n).meshes.push(o); });
  studio(THREE, r, scene, box, [plane]);
  sectionCaps({ scene, renderer: r }, [...mats].map(([n, e]) => ({ meshes: e.meshes, color: /aluminium|magnesium/.test(n) ? 0xc4472c : e.color })), plane, 3).show(true);

  const { pose, at, rot, sli, fol, rod, info } = poser(T, byName), s = new THREE.Vector3(), b = new THREE.Vector3();

  const c = box.getCenter(new THREE.Vector3()); c.x = X; const D = 1.52; let az = 0.42, el = 0.13, a = T.drawn, playing = false, slow = 1000, last = 0, raf = 0, seen = true;
  const size = () => { r.setSize(stage.clientWidth, stage.clientHeight, false); cam.aspect = stage.clientWidth / stage.clientHeight; };
  const h = (t, at2 = {}, ...k) => { const x = document.createElement(t); for (const n in at2) x.setAttribute(n, at2[n]); x.append(...k); return x; };
  const play = h('button', { type: 'button', class: 'btn' }, 'Play'), sp = h('div', { class: 'seg', role: 'group', 'aria-label': 'Speed' }), sl = h('input', { type: 'range', min: 0, max: 719, step: 1, 'aria-label': 'Crank angle from cylinder 1 firing, degrees' }), out = h('p', { class: 'mout' }), STROKE = ['power', 'exhaust', 'intake', 'compression'];
  const draw = () => { pose(a); const W = stage.clientWidth, H = stage.clientHeight, off = Math.max(0.19 * W, 205), d = D * Math.max(1, 0.484 * H / (W / 2 + off - 385));   // narrow windows: step back so the engine's left side (0.484 of the height from its centre) stays right of 385 px, clear of the text
    cam.position.set(c.x + d * Math.cos(el) * Math.cos(az), c.y + d * Math.sin(el), c.z + d * Math.cos(el) * Math.sin(az)); cam.lookAt(c); cam.setViewOffset(W, H, -off, -0.02 * H, W, H); cam.updateProjectionMatrix(); r.render(scene, cam);
    const m = ((a % 720) + 720) % 720; if (document.activeElement !== sl || playing) sl.value = Math.floor(m); out.textContent = `${Math.floor(m)}°. Cylinder 3 is on its ${STROKE[Math.floor((((a - T.firing[3]) % 720) + 720) % 720 / 180)]} stroke`; };
  const tick = (t) => { raf = 0; if (playing) { if (last) a += Math.min(0.05, (t - last) / 1000) * RPM / 60 * 360 / slow; last = t; } draw(); if (playing) kick(); }, kick = () => { if (!raf && seen) raf = requestAnimationFrame(tick); };
  const setPlay = (on) => { playing = on; last = 0; play.textContent = on ? 'Pause' : 'Play'; kick(); };
  play.addEventListener('click', () => setPlay(!playing));
  sl.addEventListener('input', () => { if (playing) setPlay(false); a += +sl.value - Math.floor(((a % 720) + 720) % 720); a = Math.floor(a + 1e-6); kick(); });   // moves within this cycle; the count of cycles is kept
  for (const n of [1000, 4000]) { const x = h('button', { type: 'button', 'aria-pressed': String(n === slow) }, `${n.toLocaleString('en-US')} times slower`); x.addEventListener('click', () => { slow = n; sp.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', String(y === x))); }); sp.append(x); }
  sec.querySelector('.v10w-ctl').replaceChildren(play, sp, h('label', {}, 'Crank angle from cylinder 1 firing ', sl), out);
  let px = 0, py = 0, drag = false; const lim = (x, lo, hi) => Math.min(hi, Math.max(lo, x)); cv.tabIndex = 0; cv.setAttribute('aria-label', 'The V10 cut at cylinder 3. Drag, or use the left and right arrow keys, to turn it.'); cv.removeAttribute('aria-hidden');
  cv.addEventListener('pointerdown', (e) => { drag = true; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { drag = false; });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; az = lim(az + (e.clientX - px) * 0.005, 0, 0.9); el = lim(el + (e.clientY - py) * 0.004, 0.08, 0.6); px = e.clientX; py = e.clientY; kick(); });
  cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key]; if (!k) return; e.preventDefault(); az = lim(az + k, 0, 0.9); kick(); });
  addEventListener('resize', () => { size(); kick(); }, { signal: quit.signal }); const io = new IntersectionObserver((es) => { if (dead) return; seen = es[0].isIntersecting; last = 0; kick(); }); io.observe(sec);
  function close() { dead = true; playing = false; quit.abort(); io.disconnect(); cancelAnimationFrame(raf); raf = 1; sec.classList.remove('live'); sec.querySelector('.v10w-ctl').replaceChildren(); drop(r, cv); offer(); }
  sec.classList.add('live'); size(); draw(); play.focus({ preventScroll: true }); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setPlay(true);
  window.__work = { drawn, moving: rot.length + sli.length + fol.length + rod.reduce((n, k) => n + k.ms.length, 0), set(x) { playing = false; a = x; draw(); }, get a() { return a; }, rodWorst: () => info.rodWorst, err: () => r.getContext().getError(), stop: () => setPlay(false),
    shift() { let w = 0; for (const m of [...rot, ...sli, ...fol, ...rod.flatMap((k) => k.ms)]) w = Math.max(w, m.o.position.distanceTo(m.p)); return w; }, twice: () => { const u = {}; for (const m of [...rot, ...sli, ...fol, ...rod.flatMap((k) => k.ms)]) u[m.o.userData.name] = (u[m.o.userData.name] || 0) + 1; return Object.keys(u).filter((n) => u[n] > 1); },
    orbit() { let w = 0; const bx = new THREE.Box3(), q = new THREE.Vector3(), R0 = new Map(), top = byName.values().next().value.parent;   // distance of each turning part's box centre from its axis: a gear or shaft must stay on it
      const dist = (m) => { m.o.updateWorldMatrix(true, true); const c = top.worldToLocal(m.o.getWorldPosition(q).clone()); return Math.hypot(c.y - m.c.y, c.z - m.c.z); }; for (const m of rot) R0.set(m, dist(m)); for (const x of [90, 233, 576, 1000]) { pose(x); for (const m of rot) w = Math.max(w, Math.abs(dist(m) - R0.get(m))); } return w; },
    meet() { const z = []; for (const k of rod) { let w = 0; for (let x = 0; x < 720; x += 5) { pose(x); const o = byName.get('crank_train/piston_' + String(k.ms[0].o.userData.name.match(/_(\d\d)/)[1])); if (!o) return 'piston node?'; const p0 = sli.find((m) => m.o === o); w = Math.max(w, s.copy(o.position).sub(p0.p).distanceTo(b.copy(k.bore).multiplyScalar(-(at(k.t, x) - k.z)))); } z.push(+w.toFixed(5)); } return z; },
    y: (n) => byName.get(n).position.toArray(), ms(n = 20) { const t = performance.now(); for (let i = 0; i < n; i++) { a += 5; draw(); r.getContext().finish(); } return (performance.now() - t) / n; } };
}
if (sec && wide.matches && document.createElement('canvas').getContext('webgl2')) offer();
function offer() {
  const host = sec.querySelector('.v10w-ctl'), b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Run the engine (4 MB)'; host.append(b);
  b.addEventListener('click', () => { b.disabled = true; b.textContent = 'Loading the model'; run().catch(async (e) => { console.error(e); if (await window.__again?.()) return; b.disabled = false; b.textContent = 'The model did not load. Try again'; }); });
}
