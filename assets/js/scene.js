/* One project model on a scroll track: taken apart, cut open, working (preview, 27 Dec 2026).
   The page's scene file (assets/scenes/<name>.json) says which parts move, where the cut is and how the mechanism runs.
   Scroll position is the only state for the first two: the slider and the buttons move the page, so they never disagree.
   Motion is rigid parts at the ratios in the scene file. Nothing starts by itself. The wheel and the Tab key are never held.
   Runs at every window width: beside the text in a wide window, pinned above it in a narrow one. The chapters' stills are shown at the model's place
   until the model is loaded, compiled and drawn once out of sight; then it fades in. Reduced motion, no script, no WebGL and print get a plain page. */
import { breather, clamp01, curve, ease, nextFrame, watch } from './pace.js';
let THREE, loadGLB, finisher, studio, warmStudio;   // fetched only when the live scene will run, so reduced motion never downloads it

const sec = document.querySelector('.mech'), root = document.documentElement, rad = (d) => d * Math.PI / 180;
const room = matchMedia('(max-width: 759px), (min-height: 480px)'), small = matchMedia('(max-width: 899px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const webgl = () => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } };
/* where things happen on the track */
const AT = { apart: [0.12, 0.37], back: [0.43, 0.51], cut: [0.53, 0.67], work: [0.76, 0.99] };
const HOLD = { apart: 0.40, cut: 0.70, work: 0.80 };

async function start() {
  const url = new URL(sec.dataset.scene, location.href), S = await fetch(url).then((r) => { if (!r.ok) throw new Error('scene ' + r.status); return r.json(); });
  if (!S.motion) { AT.back = [0.46, 0.55]; AT.cut = [0.58, 0.82]; HOLD.cut = 0.88; }   // nothing in it runs: the track ends on the cut
  if (S.height_vh) sec.style.setProperty('--track', S.height_vh + 'vh');   // a longer movement gets a longer track
  const canvas = sec.querySelector('canvas'), stage = sec.querySelector('.mstage'), ctl = sec.querySelector('.mctl');
  const chapters = [...sec.querySelectorAll('.mch > li')].map((el) => ({ el, key: el.dataset.ch })), SHOW = { intro: [-1, 0.10], apart: [0.13, 0.49], cut: [0.53, 0.74], work: [0.77, 2] }; if (!S.motion) { SHOW.apart = [0.13, 0.53]; SHOW.cut = [0.58, 2]; }
  /* the stills, at the model's place, until the model is ready */
  const stills = document.createElement('div'); stills.className = 'mstills'; stills.setAttribute('aria-hidden', 'true'); for (const c of chapters) { const im = c.el.querySelector('picture, img'); if (!im) continue; c.im = im.cloneNode(true); c.im.dataset.ch = c.key; if (c.key === 'intro' && S.first) for (const q of c.im.querySelectorAll('source')) q.removeAttribute('media'); for (const q of [c.im, ...c.im.querySelectorAll('img')]) { if (q.tagName === 'IMG') { q.alt = ''; q.loading = 'eager'; } } stills.append(c.im); } canvas.after(stills);
  let p = 0, target = 0, live = false, last = 0, raf = 0, visible = true, on = false, forced = null, playing = false, sized = '', thr = 0, thrNow = 0;
  const progress = () => { const r = sec.getBoundingClientRect(), d = r.height - innerHeight; return d > 0 ? clamp01(-r.top / d) : 0; };
  const words = () => { const low = small.matches, room0 = low ? stage.clientHeight - canvas.offsetTop - canvas.offsetHeight - ctl.offsetHeight - 30 : 0;
    chapters.forEach((c, i) => { const [f, t] = SHOW[c.key], q = i ? (SHOW[chapters[i - 1].key][1] + f) / 2 : -9, n = chapters[i + 1] ? (t + SHOW[chapters[i + 1].key][0]) / 2 : 9;   // two texts never stand on each other: the new one starts when the old one is gone, in the same stretch of scroll; the pictures blend
      const pic = Math.min(smooth(f - 0.02, f + 0.015, p), 1 - smooth(t - 0.015, t + 0.02, p)), o = Math.min(smooth(Math.max(f - 0.02, q), f + 0.015, p), 1 - smooth(t - 0.015, Math.min(t + 0.02, n), p)); if (c.o === o && c.pic === pic && !low) return; c.o = o; c.pic = pic; c.el.style.setProperty('--o', o.toFixed(3)); c.el.classList.toggle('on', o > 0.02); if (c.im) c.im.style.opacity = pic.toFixed(3);
      if (low && o > 0.02) { const over = Math.max(0, c.el.offsetHeight - room0), a = Math.max(0, f), b = Math.min(1, t); c.el.style.setProperty('--up', (-over * smooth(a + (b - a) * 0.25, a + (b - a) * 0.8, p)).toFixed(1) + 'px'); } }); };   // words longer than the room under the model slide up behind it
  let paint3d = () => {};
  function frame(t) { raf = 0; const goal = forced === null ? target : forced, dt = last ? Math.min(50, t - last) : 16; p = Math.abs(goal - p) < 0.0002 ? goal : ease(p, goal, dt, 70, 0.9); last = t; words(); paint3d(t, dt); if (p !== goal || playing || thrNow !== thr) kick(); else { last = 0; pace.rest(); } }
  function kick() { if (!raf && visible && on) raf = requestAnimationFrame(frame); }
  let resized = () => {};
  const mode = () => { const v = room.matches && !calm.matches && !root.dataset.print && !gone; if (v !== on) { on = v; root.classList.toggle('mech-on', on); if (!on) for (const c of chapters) { c.o = null; c.el.style.removeProperty('--up'); } } firstStill(); if (on) { resized(); target = p = progress(); for (const c of chapters) c.o = null; words(); kick(); } };
  /* narrow windows: the first still is set by the camera's own rule, so nothing jumps when the model takes over. S.first holds the corners of the model's box in the first view, made with __mech.first() */
  const firstStill = () => { const c = chapters.find((x) => x.key === 'intro'), im = c && c.im && (c.im.tagName === 'IMG' ? c.im : c.im.querySelector('img')); if (!im || !S.first) return; const W = canvas.clientWidth, H = canvas.clientHeight; if (!on || !small.matches || !W || !H) { im.removeAttribute('style'); if (im === c.im) c.o = null; return; }
    const tan = Math.tan(rad(13)), need = (tx, ty) => S.first.reduce((d, [x, y, z]) => Math.max(d, x / tx + z, y / ty + z), 0), fit = S.fit || 0.84, k = need(tan * 1600 / 900 * 0.62 * 0.92, tan * 0.74) * fit / (need(tan * W / H * 0.97 * 0.92, tan * 0.88) * (S.fit_stacked || fit)), ih = H * k, iw = ih * 16 / 9;
    Object.assign(im.style, { width: iw + 'px', height: ih + 'px', maxWidth: 'none', left: 0.515 * W - 0.69 * iw + 'px', top: 0.47 * (H - ih) + 'px', transform: 'none', objectFit: 'fill', maskImage: 'linear-gradient(90deg, #000 96%, transparent)' }); };
  let gone = false, pace = { rest() {} };
  addEventListener('scroll', () => { target = progress(); kick(); }, { passive: true }); addEventListener('resize', mode); for (const mq of [room, small, calm]) mq.addEventListener('change', mode);
  addEventListener('beforeprint', () => { root.dataset.print = '1'; mode(); }); addEventListener('afterprint', () => { delete root.dataset.print; mode(); });
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; last = 0; pace.rest(); kick(); }).observe(sec);
  mode();
  [THREE, { loadGLB }, { finisher, studio, warmStudio }] = await Promise.all([import('three'), import('./unpack.js'), import('./finishes.js')]); const air = breather();
  const topRatio = Math.min(devicePixelRatio || 1, small.matches ? 1.5 : 2), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
  renderer.setPixelRatio(topRatio); renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.01, 50);

  const lights = warmStudio(THREE, renderer).catch(() => {}); performance.mark('scene:load'); const gltf = await loadGLB(new URL(S.model, url).href), turn = new THREE.Group();
  turn.rotation.set(...S.turn_to_y_up_deg.map(rad)); turn.add(gltf.scene); scene.add(turn); scene.updateMatrixWorld(true);
  const R = new THREE.Matrix3().setFromMatrix4(turn.matrixWorld), world = (v) => new THREE.Vector3(...v).multiplyScalar(0.001).applyMatrix3(R);

  performance.mark('scene:parts'); /* parts: every mesh under its own pivot, so a move and a turn can be applied in the model's own axes */
  const N = world(S.cut.keep_normal.map((v) => v * 1000)).normalize(), plane = new THREE.Plane(N.clone(), 0), whole = finisher(THREE, []), sliced = finisher(THREE, []), isCut = new RegExp(S.cut.parts), leaving = finisher(THREE, []), isLeft = S.leave_out ? new RegExp(S.leave_out.parts) : null, left = [], glass = finisher(THREE, []), isGlass = S.see_through ? new RegExp(S.see_through.parts) : null, clear = [];   // see_through: parts that fade to a ghost in the last views, so what is behind them can be seen
    // leave_out: parts not shown in the last views; the caption says so
  const fit = async (m) => { const b = new THREE.Box3(), a = m.geometry.attributes.position, v = new THREE.Vector3(); m.updateWorldMatrix(true, false); for (let i = 0; i < a.count; i++) { b.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld)); if (i % 8192 === 8191) await air(); } return b; };   // the exact box, a few thousand points at a time
  const parts = [], meshes = []; gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) { await air();
    let n = m; while (n.parent && n.parent !== gltf.scene && !n.name) n = n.parent;
    const box = await fit(m), pivot = new THREE.Group(); gltf.scene.add(pivot); pivot.attach(m);
    const nm = n.name || m.name, f = (S.finish || []).find(([re]) => new RegExp(re).test(nm));   // a finish by material, chosen for looks, not a result
    if (!f) throw new Error('no finish for the part ' + nm);
    m.material = (isLeft && isLeft.test(nm) ? leaving : isGlass && isGlass.test(nm) ? glass : isCut.test(nm) ? sliced : whole)(f[1], nm); if (isLeft && isLeft.test(nm)) left.push(m); if (isGlass && isGlass.test(nm)) clear.push(m);
    parts.push({ name: n.name || m.name, m, pivot, box, moves: [], turns: [], off: new THREE.Vector3(), capColor: '#' + (f[2] || 'c4472c') });
  }
  const pick = (re) => { const x = new RegExp(re), hit = parts.filter((p) => x.test(p.name)); if (!hit.length) throw new Error('no part matches ' + re); return hit; };
  for (const mv of S.apart.moves) for (const p of pick(mv.parts)) p.moves.push({ by: new THREE.Vector3(...mv.by).multiplyScalar(0.001), from: mv.from, to: mv.to });
  for (const t of S.motion ? S.motion.turn : []) for (const p of pick(t.parts)) p.turns.push({ c: new THREE.Vector3(...t.about).multiplyScalar(0.001), ax: new THREE.Vector3(...t.axis).normalize(), rpm: t.rpm, k: S.motion.turn.indexOf(t) });   // more than one: applied in the file's order (a rotor spins, then tilts with its ring)
  /* a part carried round a circle without turning: offset = ex (cos) + ey (sin), from its drawn phase */
  for (const t of S.motion && S.motion.carry ? S.motion.carry : []) for (const p of pick(t.parts)) p.carry = { ex: new THREE.Vector3(...t.ex).multiplyScalar(0.001), ey: new THREE.Vector3(...t.ey).multiplyScalar(0.001), f: rad(t.phase), rpm: t.rpm };
  /* a solved linkage: one cycle of rigid placements per part, from a motion table file; the shown values come from the same table */
  const table = S.motion && S.motion.table ? await (await fetch(new URL(S.motion.table, url))).json() : null;
  if (table) for (const n in table.parts) for (const p of pick('^' + n + '$')) p.table = table.parts[n].map((f) => [new THREE.Quaternion(f[0], f[1], f[2], f[3]), new THREE.Vector3(f[4], f[5], f[6])]);
  const q2 = new THREE.Quaternion(), v4 = new THREE.Vector3(), at = (n, a) => { const u = (((a / 2 / Math.PI) % 1) + 1) % 1 * n, i = Math.floor(u) % n; return [i, (i + 1) % n, u - Math.floor(u)]; };
  const lead = S.motion ? S.motion.rpm || S.motion.turn[0].rpm : 1, offAt = (p, E, out) => { out.set(0, 0, 0); for (const q of p.moves) out.addScaledVector(q.by, smooth(q.from, q.to, E)); return out; };

  performance.mark('scene:studio'); /* the cut: the plane sweeps in; cut parts are capped, each with its own stencil pass */
  let span = 2; await lights; await air();
  { const all = new THREE.Box3(); for (const p of parts) all.union(p.box); span = Math.max(2, 2.2 * all.getSize(new THREE.Vector3()).length()); await studio(THREE, renderer, scene, all, [], all.getSize(new THREE.Vector3()).length() / 1.25, air).soft; }
  /* an engine with a throttle: flame and jet, and shafts that follow the throttle. The curves only shape the motion, each from 0 at idle to 1 at take-off; they carry no number */
  const B = S.motion && S.motion.burn, burn = B ? (await import('./burn.js')).makeBurn(THREE, gltf.scene) : null, read = (k, v) => { const c = B.curves[k], u = clamp01(v) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(u)); return c[i] + (c[i + 1] - c[i]) * (u - i); };
  const SLATE = new THREE.Color('#2b5f8a');   // cut faces turn blue while the flame is lit: their red is too near the fire
  if (B) thr = thrNow = B.start; let fire = 0; const extra = [0, 0];
  performance.mark('scene:caps'); const caps = [];
  const pass = (side, op) => new THREE.MeshBasicMaterial({ side, alphaToCoverage: true, clippingPlanes: [plane], depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
  const back = pass(THREE.BackSide, THREE.IncrementWrapStencilOp), front = pass(THREE.FrontSide, THREE.DecrementWrapStencilOp), q0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), N.clone().negate());
  let order = 1;
  for (const p of pick(S.cut.parts)) {
    p.cut = true; p.m.material.clippingPlanes = [plane]; p.m.material.alphaToCoverage = true; const extra = [back, front].map((mt) => { const x = new THREE.Mesh(p.m.geometry, mt); x.renderOrder = order; p.m.add(x); return x; });
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshBasicMaterial({ color: p.capColor, toneMapped: false, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp }));
    cap.quaternion.copy(q0); cap.renderOrder = order + 0.5; cap.onAfterRender = (r) => r.clearStencil(); scene.add(cap); caps.push({ p, extra, cap }); order++;
  }
  let cutOn = null;
  const setCut = (k) => {
    const on = k > 0.001, d = lerp(S.cut.from, S.cut.to, k) * 0.001; plane.constant = on ? -d : 1e3;   // not cut: the plane is far away, so the same shader serves and nothing compiles on the way

    for (const c of caps) c.cap.position.copy(N).multiplyScalar(d);
    if (on !== cutOn) { cutOn = on; for (const c of caps) { c.cap.visible = on; c.extra.forEach((x) => { x.visible = on; }); } }
  };

  /* framing: the assembled box and the taken-apart box, fitted exactly into the clear part of the stage */
  const boxA = new THREE.Box3(), boxL = new THREE.Box3(), tmp = new THREE.Vector3(), ext = new THREE.Vector3(), look = new THREE.Vector3();
  for (const p of parts) { boxA.union(p.box); boxL.union(p.box.clone().translate(offAt(p, 1, tmp).clone().applyMatrix3(R))); }
  const boxF = S.focus ? pick(S.focus.parts).reduce((b, x) => b.union(x.box), new THREE.Box3()) : null, near = (v) => boxF ? smooth(S.focus.from, S.focus.to, v) : 0;   // the camera moves in on the mechanism
  const pathAt = curve(S.camera.map((k) => [k[0], k[1], k[2], k[3] || 1]));   // [progress, azimuth, elevation, distance factor]: one smooth path

  let slow = S.motion ? S.motion.slow[0][0] : 100, ran = 0, uaz = 0, uel = 0;
  let shooting = false;
  const angle = () => ran + (S.motion ? S.motion.scroll_turns * 2 * Math.PI * smooth(AT.work[0], AT.work[1], p) : 0);   // of the leading shaft
  const state = () => ({ E: smooth(...AT.apart, p) * (1 - smooth(...AT.back, p)), K: smooth(...AT.cut, p) * (S.cut.closes && S.motion ? 1 - smooth(0.725, 0.785, p) : 1) });   // closes: the model is whole again before it runs

  /* controls, always in view */
  const h = (t, a = {}, ...kids) => { const x = document.createElement(t); for (const k in a) x.setAttribute(k, a[k]); x.append(...kids); return x; };
  const go = (v, how = 'auto') => { const r = sec.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + v * (r.height - innerHeight), behavior: how }); };
  const NAMES = { apart: 'Taken apart', cut: 'Cut open', work: 'Working' }, btn = {}, bar = h('div', { class: 'seg', role: 'group', 'aria-label': 'View' });
  for (const k of ['apart', 'cut', ...(S.motion ? ['work'] : [])]) { btn[k] = h('button', { type: 'button', 'aria-pressed': 'false' }, NAMES[k]); btn[k].addEventListener('click', () => go(HOLD[k])); bar.append(btn[k]); }
  const range = (label, [a, b]) => { const i = h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': label }); i.addEventListener('input', () => { const t = i.value / 100; go(a + (b - a) * t); }); return i; };
  const rApart = range('How far apart', AT.apart), rCut = range('Depth of the cut', AT.cut);
  const play = h('button', { type: 'button', class: 'btn' }, 'Play'), sp = h('div', { class: 'seg', role: 'group', 'aria-label': 'Speed' }), out = h('p', { class: 'mout' });
  play.addEventListener('click', () => { playing = !playing; play.textContent = playing ? 'Pause' : 'Play'; kick(); });
  for (const [v, t] of S.motion ? S.motion.slow : []) { const b = h('button', { type: 'button', 'aria-pressed': String(v === slow) }, t); b.addEventListener('click', () => { slow = v; sp.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }); sp.append(b); }
  const reset = h('button', { type: 'button', class: 'btn', hidden: '' }, 'Reset view'); reset.addEventListener('click', () => { uaz = uel = 0; reset.hidden = true; canvas.focus({ preventScroll: true }); kick(); });
  const throttle = B ? h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(thr * 100), 'aria-label': 'Throttle, from idle to take-off' }) : null; if (B) { const say = () => throttle.setAttribute('aria-valuetext', +throttle.value < 2 ? 'idle' : +throttle.value > 98 ? 'take-off' : 'between idle and take-off'); say(); throttle.addEventListener('input', () => { thr = throttle.value / 100; say(); kick(); }); out.textContent = 'Flame, glow, idle speeds and throttle response are illustration.'; }
  const groups = { apart: h('label', {}, 'Apart ', rApart), cut: h('label', {}, 'Depth ', rCut), work: h('div', { class: 'mwork' }, play, ...(B ? [h('label', { class: 'mthr' }, 'Idle ', throttle, ' Take-off')] : []), sp, out) };
  ctl.append(bar, ...Object.values(groups), reset);

  /* drag or arrow keys turn the model; vertical touch still scrolls the page */
  const turned = () => { reset.hidden = !(uaz || uel); kick(); }; let px = 0, py = 0, drag = false;
  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; uaz += (e.clientX - px) * 0.35; uel = Math.max(-60, Math.min(60, uel + (e.clientY - py) * 0.3)); px = e.clientX; py = e.clientY; turned(); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = false; });
  canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-7, 0], ArrowRight: [7, 0] }[e.key]; if (!k) return; e.preventDefault(); uaz += k[0]; turned(); });

  const size = () => { const w = canvas.clientWidth, hh = canvas.clientHeight; if (!w || !hh || sized === w + 'x' + hh + 'x' + renderer.getPixelRatio()) return; sized = w + 'x' + hh + 'x' + renderer.getPixelRatio(); renderer.setSize(w, hh, false); camera.aspect = w / hh; };
  const q = new THREE.Quaternion(), v3 = new THREE.Vector3();
  function pose(E, a) {
    for (const x of parts) { offAt(x, E, x.off); x.pivot.quaternion.identity(); x.pivot.position.copy(x.off);
      if (a || extra[0]) for (const t of x.turns) { q.setFromAxisAngle(t.ax, a * t.rpm / lead + (B ? extra[t.k] : 0)); x.pivot.quaternion.premultiply(q); x.pivot.position.sub(v3.copy(t.c).add(x.off)).applyQuaternion(q).add(v3); }
      if (x.table && a) { const [i, j, f] = at(x.table.length, a), A = x.table[i], B = x.table[j]; q2.copy(A[0]).slerp(B[0], f); x.pivot.quaternion.premultiply(q2); x.pivot.position.applyQuaternion(q2).add(v4.copy(A[1]).lerp(B[1], f)); }
      if (x.carry && a) { const f = x.carry.f + a * x.carry.rpm / lead; x.pivot.position.addScaledVector(x.carry.ex, Math.cos(f) - Math.cos(x.carry.f)).addScaledVector(x.carry.ey, Math.sin(f) - Math.sin(x.carry.f)); } }
  }
  const setLeft = (o) => { if (o === leftAt) return; const fade = o > 0 && o < 1, was = leftAt > 0 && leftAt < 1; leftAt = o; for (const m of left) { m.visible = o > 0; m.material.opacity = o; if (fade !== was) { m.material.transparent = fade; m.material.needsUpdate = true; } } }; let leftAt = 1;
  const setClear = (o) => { if (o === clearAt) return; const was = clearAt < 1; clearAt = o; for (const m of clear) { m.material.opacity = o; if ((o < 1) !== was) { m.material.transparent = o < 1; m.material.depthWrite = o >= 1; m.material.needsUpdate = true; } } }; let clearAt = 1;
  let posed = '', fresh = true;
  function draw() {
    const { E, K } = state(), a = angle(); pose(E, a); setCut(K); if (burn) { const f = smooth(0.72, 0.8, p); for (const c of caps) c.cap.material.color.set(c.p.capColor).lerp(SLATE, f); } if (burn) burn.set(smooth(0.72, 0.8, p), read('burner_heat', thrNow), read('pressure', thrNow), fire + p * 6); if (left.length) setLeft(1 - smooth(S.leave_out.from, S.leave_out.to, p)); if (clear.length) setClear(1 - (1 - S.see_through.opacity) * smooth(S.see_through.from, S.see_through.to, p));
    let [az, el, far] = pathAt(p); az = rad(az - uaz); el = rad(Math.max(4, Math.min(86, el + uel)));
    const e = smooth(0, S.frame_by || 0.8, E); boxA.getCenter(look).lerp(boxL.getCenter(v3), e); boxA.getSize(ext).lerp(boxL.getSize(v3), e); if (boxF) { look.lerp(boxF.getCenter(v3), near(p)); ext.lerp(boxF.getSize(v3), near(p)); } ext.multiplyScalar(0.5);
    const cx = Math.cos(el) * Math.cos(az), cy = Math.sin(el), cz = Math.cos(el) * Math.sin(az), rx = Math.sin(az), rz = -Math.cos(az), ux = cy * rz, uy = cz * rx - cx * rz, uz = -cy * rx;
    const low = small.matches && !shooting, fw = low ? 0.97 : 0.62, W = canvas.clientWidth, H = canvas.clientHeight, tan = Math.tan(rad(13)), tx = tan * camera.aspect * fw * 0.92, ty = tan * (low ? 0.88 : 0.74); let d = 0;
    for (let c = 0; c < 8; c++) { const x = c & 1 ? ext.x : -ext.x, y = c & 2 ? ext.y : -ext.y, z = c & 4 ? ext.z : -ext.z, dep = x * cx + y * cy + z * cz; d = Math.max(d, Math.abs(x * rx + z * rz) / tx + dep, Math.abs(x * ux + y * uy + z * uz) / ty + dep); }
    d *= (low && S.fit_stacked || S.fit || 0.84) * far; camera.near = d / 30; camera.far = d * 6; camera.position.set(look.x + d * cx, look.y + d * cy, look.z + d * cz); camera.lookAt(look); if (W && H) camera.setViewOffset(W, H, -0.5 * (1 - fw) * W, 0.03 * H, W, H); camera.updateProjectionMatrix();
    { const was = [E, K, a, extra[0], p > 0.7 ? p : 0].map((x) => x.toFixed(4)).join(); if (was !== posed || fresh) { renderer.shadowMap.needsUpdate = true; posed = was; fresh = false; } }   // shadows are drawn again only when something moved
    if (W && H) renderer.render(scene, camera);   // a stage with no size gives the cut plane a NaN
    const now = p < 0.115 ? 'intro' : p < (S.motion ? 0.52 : 0.565) ? 'apart' : p < 0.755 || !S.motion ? 'cut' : 'work';
    for (const k in btn) btn[k].setAttribute('aria-pressed', String(k === now)); for (const k in groups) groups[k].hidden = k !== now;
    if (now === 'apart' && document.activeElement !== rApart) rApart.value = Math.round(100 * (p <= AT.back[0] ? clamp01((p - AT.apart[0]) / (AT.apart[1] - AT.apart[0])) : 1 - clamp01((p - AT.back[0]) / (AT.back[1] - AT.back[0]))));
    if (now === 'cut' && document.activeElement !== rCut) rCut.value = Math.round(100 * clamp01((p - AT.cut[0]) / (AT.cut[1] - AT.cut[0])));
    if (now === 'work' && table) out.textContent = table.read.map(([n, unit, d, v]) => { const [i, j, f] = at(v.length, a), x = v[i] + (v[j] - v[i]) * f, t = Math.abs(x).toFixed(d); return `${n} ${+t ? (x < 0 ? '\u2212' : '+') : ''}${t}${unit === '°' ? '' : ' '}${unit}`; }).join(' · ');
    else if (now === 'work' && !B) out.textContent = S.motion.count.map(([n, r]) => `${n} ${(a / 2 / Math.PI * r / lead).toFixed(2)} turns`).join(' · ');
    if (now !== 'work' && playing) { playing = false; play.textContent = 'Play'; }
  }
  resized = () => { size(); };
  const slowest = () => { gone = true; live = false; root.classList.remove('mech-ready'); mode(); renderer.dispose(); };   // measured, not guessed: this device cannot hold the live model, so it gets the plain page
  pace = watch({ top: topRatio, set: (v) => { renderer.setPixelRatio(v); size(); }, give: slowest });
  performance.mark('scene:warm'); /* made ready out of sight: shaders compiled in the background for every state, then each part sent to the graphics card a few at a time */
  const at0 = p; renderer.shadowMap.autoUpdate = false; size();
  /* three.js counts the cutting planes of the last thing drawn when it compiles ahead, so the parts that can be cut are asked for right after one tiny clipped draw; without it each of them stops the page at its first draw */
  const probe = new THREE.Scene(), dot = new THREE.Mesh(new THREE.PlaneGeometry(1e-4, 1e-4), new THREE.MeshBasicMaterial({ clippingPlanes: [plane], colorWrite: false, depthWrite: false })); dot.frustumCulled = false; probe.add(dot);
  const bare = new THREE.Scene(), plain = new THREE.Mesh(dot.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); plain.frustumCulled = false; bare.add(plain);
  const ready = async () => { renderer.render(bare, camera); const wait = [renderer.compileAsync(scene, camera)]; await air(); renderer.render(probe, camera); for (const c of caps) wait.push(renderer.compileAsync(c.p.m, camera, scene)); await Promise.all(wait); };
  for (const v of [0, S.motion ? 0.6 : 0.7, 0.75, 1]) { p = v; const { E, K } = state(); pose(E, angle()); setCut(K); if (left.length) { setLeft(0.5); } if (clear.length) setClear(0.5); await ready(); await nextFrame(); if (left.length) setLeft(1); if (clear.length) setClear(1); await ready(); await nextFrame(); p = at0; if (!S.motion && v > 0.7) break; }
  performance.mark('scene:upload'); { const vis = parts.map((x) => x.m.visible), cull = parts.map((x) => x.m.frustumCulled); for (const x of parts) { x.m.visible = false; x.m.frustumCulled = false; } setCut(1);
    for (const shade of [false, true]) for (const x of parts) { x.m.visible = true; if (shade) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); x.m.visible = false; await air(); }   // one part at a time, first its own shaders, then its shadow; a frame goes by whenever 7 ms are used
    parts.forEach((x, i) => { x.m.visible = vis[i]; x.m.frustumCulled = cull[i]; }); }
  performance.mark('scene:draws'); for (const v of [0, 0.25, 0.62, 0.78, 1]) { const keep = p; p = v; leftAt = clearAt = -1; draw(); p = keep; await nextFrame(); }
  paint3d = (t, dt) => { if (B) { thrNow = Math.abs(thr - thrNow) < 0.002 ? thr : thrNow + (thr - thrNow) * (1 - Math.exp(-dt / 650)); if (playing) { fire += dt / 1000; ['lp_speed', 'hp_speed'].forEach((k, i) => { extra[i] += dt / 1000 * S.motion.turn[i].rpm / 60 * 2 * Math.PI / slow * lerp(B.idle_turn[i], 1, read(k, thrNow)); }); } } else if (playing) ran += dt / 1000 * lead / 60 * 2 * Math.PI / slow; draw(); pace.frame(t); };
  performance.mark('scene:live'); live = true; draw(); root.classList.add('mech-ready'); setTimeout(() => { if (live) stills.hidden = true; }, 700); kick();

  /* for checks and for making the stills: set a place on the track without scrolling */
  window.__mech = { firstStill, burn, scene, throttle(v, f = 0) { thr = thrNow = v; fire = f; draw(); }, first() { const was = p; forced = p = 0; draw(); const { x, y, z } = ext, D = camera.position.clone().sub(look).normalize(), Rr = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), D).normalize(), Uu = new THREE.Vector3().crossVectors(D, Rr), o = []; for (let c = 0; c < 8; c++) { const v = new THREE.Vector3(c & 1 ? x : -x, c & 2 ? y : -y, c & 4 ? z : -z); o.push([Math.abs(v.dot(Rr)), Math.abs(v.dot(Uu)), v.dot(D)].map((n) => +n.toFixed(5))); } forced = null; p = was; return o; }, parts: parts.map((x) => x.name), go, HOLD, set(v, a = 0) { forced = p = v; ran = a; draw(); }, release() { forced = null; ran = 0; kick(); }, get ratio() { return pace.ratio; }, get live() { return live; }, state: () => ({ p, ...state(), angle: angle(), playing }),
    boxes(E = 1) { const b = parts.map((x) => [x.name, x.box.clone().translate(offAt(x, E, tmp).clone().applyMatrix3(R))]), hit = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const u = b[i][1].clone().intersect(b[j][1]); if (!u.isEmpty()) { const s = u.getSize(new THREE.Vector3()); if (Math.min(s.x, s.y, s.z) > 1e-4) hit.push(b[i][0] + ' x ' + b[j][0]); } } return hit; },
    shot(w, hh, v, a = 0, shift = true) { shooting = true; const pr = renderer.getPixelRatio(); forced = p = v; ran = a; renderer.setPixelRatio(1); const sw = stage.style.cssText; stage.style.cssText = `width:${w}px;height:${hh}px`; size(); draw(); if (!shift) { camera.clearViewOffset(); camera.updateProjectionMatrix(); renderer.render(scene, camera); }
      const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'); g.fillStyle = '#0b0d10'; g.fillRect(0, 0, w, hh); g.drawImage(canvas, 0, 0); stage.style.cssText = sw; shooting = false; renderer.setPixelRatio(pr); size(); forced = null; ran = 0; kick(); return c; } };
}
/* starts at once, or later, when a small window is enlarged or motion is allowed again */
let begun = false;
const begin = () => { if (begun || !sec || !room.matches || calm.matches || !webgl()) return; begun = true; start().catch((e) => { console.error(e); root.classList.remove('mech-on', 'mech-ready'); root.dataset.print = '1'; }); };
begin(); if (!begun) for (const mq of [room, calm]) mq.addEventListener('change', begin);
