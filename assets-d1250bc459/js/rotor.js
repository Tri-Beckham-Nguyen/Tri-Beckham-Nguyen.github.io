/* Hydrogen pump rotor, draft concept: the rocket lead's draft package of 30 Dec 2026 (rotor.glb, rotor_cut.glb, the taking-apart path and the turning rule), drawn whole, cut open, taken apart and turning.
   Nothing here is a result: no stress, margin, life or stability figure belongs to this view. The camera does not go close: blade roots and tooth flanks are drawn without their radii. */
import { calm, can3D, json, near, nf, press, stage, viewKeys } from './study.js';
import { breather, nextFrame } from './pace.js';
import { loadGLB } from './unpack.js';
const sec = document.querySelector('.rr'), $ = (q) => sec.querySelector(q), $$ = (q) => [...sec.querySelectorAll(q)];
await near(sec);
const D = await json('../data/rocket/rotor.json'), S = { apart: 0, cut: false, turn: false, pick: null, angle: 0 }; let paint = () => {};
const shown = D.parts.reduce((a, p) => { const n = p.name === 'Sleeve' ? 'Sleeves' : p.name; (a[n] ||= []).push(p.file); return a; }, {}), ORDER = ['Inducer', 'First impeller', 'Second impeller', 'Sleeves', 'Shaft', 'First turbine disc', 'Second turbine disc', 'Spacer', 'Nut'];
$('.rr-p').append(...ORDER.map((n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.part = n; b.setAttribute('aria-pressed', 'false'); return b; }));
const say = () => { $('[data-say]').textContent = `Draft concept${S.pick ? `: ${S.pick.toLowerCase()} lit` : ''}. ${S.turn ? `Turning about ${nf(D.slower)} times slower than the design speed.` : 'Standing still.'}`; };
const set = () => { press($$('[data-cut]'), $(`[data-cut="${S.cut ? 1 : 0}"]`)); $('[data-turn]').setAttribute('aria-pressed', String(S.turn)); $('[data-turn]').textContent = S.turn ? 'Stop' : 'Turn'; $$('[data-part]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === S.pick))); say(); paint(); };
$$('[data-cut]').forEach((b) => b.addEventListener('click', () => { S.cut = b.dataset.cut === '1'; set(); })); $('[data-turn]').addEventListener('click', () => { S.turn = !S.turn; set(); });
$('[data-apart]').addEventListener('input', (e) => { S.apart = +e.target.value / 100; set(); }); $$('[data-part]').forEach((b) => b.addEventListener('click', () => { S.pick = S.pick === b.dataset.part ? null : b.dataset.part; set(); }));
$('[data-rpm]').textContent = nf(Math.round(D.rpm / 100) * 100); $('[data-slow]').textContent = `In the picture it turns about ${nf(D.slower)} times slower.`;
$('[data-basis]').textContent = `${D.basis} Not drawn: ${D.left_out.join(', ')}. Drawn in Siemens NX. The colours of the cut faces only tell the pump side (blue) from the turbine side (orange).`;
if (calm) sec.classList.add('still'); set();

async function start() {
  const cv = $('canvas'), HOME = [-1.05, 0.3], v = await stage(cv, { az: HOME[0], el: HOME[1], fill: 0.9, fov: 24 }), { THREE } = v, air = breather(6);
  const VERT = 'varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vV = p.xyz; gl_Position = projectionMatrix * p; }',
    /* the files carry points only: each facet is lit by its own direction. A plain metal look, two lights and a floor-to-sky tint in the mirror direction */
    FRAG = 'varying vec3 vV; uniform vec3 col; uniform float flat0, rough, dim; void main(){ vec3 n = normalize(cross(dFdx(vV), dFdy(vV))); vec3 e = normalize(-vV); if (dot(n, e) < 0.0) n = -n; if (flat0 > 0.5) { gl_FragColor = vec4(col * (0.72 + 0.28 * n.z) * dim, 1.0); return; } vec3 r = reflect(-e, n); float sky = smoothstep(-0.5, 0.9, r.y); vec3 env = mix(vec3(0.16, 0.17, 0.19), vec3(1.0, 1.0, 1.0), sky); float d = 0.3 + 0.62 * max(dot(n, normalize(vec3(-0.4, 0.7, 0.6))), 0.0) + 0.16 * max(dot(n, normalize(vec3(0.7, 0.1, 0.5))), 0.0); float sp = pow(max(dot(r, normalize(vec3(-0.4, 0.7, 0.6))), 0.0), mix(60.0, 14.0, rough)); vec3 c = col * (d * 0.62 + env * 0.8) + sp * 0.55; gl_FragColor = vec4(c * dim, 1.0); }',
    look = (c, rough, flat0 = 0) => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color().setRGB(...c) }, flat0: { value: flat0 }, rough: { value: rough }, dim: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }),
    LOOK = { titanium: [[0.60, 0.60, 0.62], 0.26], nickel: [[0.56, 0.49, 0.40], 0.30], polished: [[0.72, 0.73, 0.75], 0.18] }, CUT = { pump: [0.145, 0.49, 0.878], turbine: [0.957, 0.447, 0.188], shaft: [0.5, 0.5, 0.5] };
  const spin = new THREE.Group(); v.scene.add(spin); const P = new Map(D.parts.map((p) => { const g = new THREE.Group(); spin.add(g); return [p.file, { p, g, whole: null, cut: [], mats: [] }]; }));
  const load = async (file) => (await loadGLB(new URL('../models/glb/rocket/' + file, import.meta.url))).scene   /* the models travel packed, byte for byte the same when unpacked */, mm = (m) => { m.geometry.scale(1000, 1000, 1000); m.frustumCulled = false; return m; };
  const take = async (scene, cut) => { const list = []; scene.traverse((o) => { if (o.isMesh) list.push(o); }); for (const m of list) { const face = m.name.endsWith('__cut'), q = P.get(face ? m.name.slice(0, -5) : m.name); if (!q) throw new Error('part not in the list: ' + m.name);
    if (cut && q.p.file === 'h2_shaft') continue;      /* the shaft stays whole in the cut file: the one from the whole file is kept */
    const [c, r] = LOOK[q.p.look]; m.material = face ? look(CUT[q.p.side], 1, 1) : look(c, r); q.mats.push(m.material); mm(m); q.g.add(m); if (cut) q.cut.push(m); else q.whole = m; await air(); } };
  await take(await load('rotor.glb'), false); let cutThere = false, cutComing = null;
  const needCut = () => (cutComing ||= load('rotor_cut.glb').then((s) => take(s, true)).then(() => { cutThere = true; paint(); }).catch((e) => { console.error(e); S.cut = false; set(); }));
  /* the frame holds what is shown now: together the rotor fills it, apart the whole row of parts does */
  const R = 72, at = (q, k) => { const t = k * (D.samples - 1), i = Math.min(D.samples - 2, Math.floor(t)), a = q.p.x_mm; return a[i] + (a[i + 1] - a[i]) * (t - i); }, box = new Map(); for (const q of P.values()) { q.whole.geometry.computeBoundingBox(); box.set(q, q.whole.geometry.boundingBox); }
  const f = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), w = new THREE.Vector3(), UP = new THREE.Vector3(0, 0, 1);
  const fit = () => { let lo = Infinity, hi = -Infinity; for (const q of P.values()) { const o = at(q, S.apart), b = box.get(q); lo = Math.min(lo, b.min.x + o); hi = Math.max(hi, b.max.x + o); } v.at.set((lo + hi) / 2, 0, 0); if (!v.cam.aspect) return;
    f.set(Math.cos(HOME[1]) * Math.cos(HOME[0]), Math.cos(HOME[1]) * Math.sin(HOME[0]), Math.sin(HOME[1])); x.crossVectors(UP, f).normalize(); y.crossVectors(f, x); const tv = Math.tan(v.cam.fov * Math.PI / 360) * 0.9, th = tv * v.cam.aspect; let d = 0;
    for (const px of [lo, hi]) for (const py of [-R, R]) for (const pz of [-R, R]) { w.set(px, py, pz).sub(v.at); const z = w.dot(f); d = Math.max(d, z + Math.abs(w.dot(x)) / th, z + Math.abs(w.dot(y)) / tv); } v.d = d; v.cam.near = d / 20; v.cam.far = d * 6; v.cam.updateProjectionMatrix(); };
  paint = () => { if (S.cut && !cutThere) needCut(); const cut = S.cut && cutThere, lit = S.pick ? shown[S.pick] : null;
    for (const q of P.values()) { q.g.position.x = at(q, S.apart); q.whole.visible = !cut || q.p.file === 'h2_shaft'; for (const m of q.cut) m.visible = cut; const k = !lit || lit.includes(q.p.file) ? 1 : 0.28; for (const m of q.mats) m.uniforms.dim.value = k; }
    spin.rotation.x = S.angle; fit(); v.kick(); };
  for (const px of [-10, 270]) for (const py of [-R, R]) for (const pz of [-R, R]) v.pts.push(new THREE.Vector3(px, py, pz)); viewKeys(sec, v);
  v.tick = (dt) => { if (!S.turn) return false; S.angle = (S.angle + Math.min(dt, 100) / 1000 * 2 * Math.PI * D.rpm / 60 / D.slower) % (2 * Math.PI); spin.rotation.x = S.angle; return true; };       /* right hand about +x: the direction the blades are made for */
  v.before = () => { if (v.zoom < 0.62) v.zoom = 0.62; fit(); };       /* not close enough to show what is drawn without its radii */
  new ResizeObserver(() => { fit(); v.kick(); }).observe(cv);
  paint(); await nextFrame(); await v.open(); sec.classList.add('ready'); v.kick(); v.lost = () => sec.classList.add('flat'); if (!calm) near(cv, '0px').then(() => { S.turn = true; set(); });
  Object.assign(window.__rotor, { v, P, spin, at, fit, cutReady: () => cutThere });
}
window.__rotor = { D, S, set };
const flat = (e) => { if (e) console.error(e); sec.classList.add('flat'); }; if (can3D()) near($('.vs-v'), '300px').then(start).catch(flat); else flat();
