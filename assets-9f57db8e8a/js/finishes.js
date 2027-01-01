/* Finishes and studio light for the V10 display model. Everything is made in code: no texture, picture or light file is loaded.
   The finish follows the material class stored in the model; the class names are never changed. Colours are those of clean, bare
   material: no heat colour on the exhaust, because no record gives one. Grain is drawn on the surface only and is not geometry. */
import { nextFrame } from './pace.js';
const GROUND = /^shaft|camshaft|crankshaft|journal|_pin_|pivot_gallery|lash_cap|follower|quill|seal_sleeve/;
/* class: [colour, metalness, roughness, grain height mm, grain size mm, extra] */
const F = {
  'cast aluminium': ['#d0d2d4', 1, 0.48, 0.035, 1.3], 'machined aluminium': ['#dcdee0', 1, 0.27, 0, 0], magnesium: ['#b0b4b9', 0.9, 0.56, 0.035, 1.3],
  steel: ['#b4b7bb', 1, 0.34, 0, 0], ground: ['#cdd0d4', 1, 0.17, 0, 0], 'nickel alloy': ['#b3b3b2', 1, 0.3, 0.012, 2.4], titanium: ['#9d9893', 1, 0.36, 0, 0],
  'copper alloy': ['#c08a58', 1, 0.32, 0, 0], 'tungsten alloy': ['#767a80', 1, 0.42, 0, 0], 'carbon composite': ['#121416', 0, 0.46, 0.02, 1.2, { clearcoat: 0.45, clearcoatRoughness: 0.38 }],
  /* gearbox: large flat faces, so less mirror and more body, or they reflect only the dark side of the room */
  'housing aluminium': ['#cfd2d5', 0.5, 0.5, 0.035, 1.3], 'gear steel': ['#b9bdc2', 0.7, 0.36, 0, 0], 'bearing steel': ['#dfe2e5', 0.35, 0.38, 0, 0],
  poplar: ['#c9b48a', 0, 0.68, 0.02, 1.8], 'handle wood': ['#a9794a', 0, 0.55, 0.015, 1.5], 'brushed bell': ['#d9dbde', 1, 0.22, 0, 0], 'circuit board': ['#1f4a3a', 0, 0.45, 0, 0],
  rubber: ['#565a60', 0, 0.78, 0, 0], 'tyre rubber': ['#1d1f22', 0, 0.72, 0.02, 1.6], 'painted steel': ['#50607a', 0.25, 0.45, 0, 0], gold: ['#dcb04e', 1, 0.28, 0, 0], brass: ['#c9a45a', 1, 0.3, 0, 0], polymer: ['#2a2d31', 0, 0.5, 0, 0], other: ['#33383e', 0.2, 0.5, 0, 0],
};
const NOISE = `varying vec3 vFin;
float fH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fH(i),fH(i+vec3(1,0,0)),f.x),mix(fH(i+vec3(0,1,0)),fH(i+vec3(1,1,0)),f.x),f.y),mix(mix(fH(i+vec3(0,0,1)),fH(i+vec3(1,0,1)),f.x),mix(fH(i+vec3(0,1,1)),fH(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function finisher(THREE, planes) {
  const made = new Map();
  return (cls, part) => {
    const k = cls === 'steel' && GROUND.test(part) ? 'ground' : cls; if (!F[k]) throw new Error('no finish for the material: ' + cls); if (made.has(k)) return made.get(k);
    const [color, metalness, roughness, hgt, per, extra] = F[k], m = new (extra ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color, metalness, roughness, side: THREE.DoubleSide, clippingPlanes: planes, clipShadows: true, ...extra });
    if (hgt) { m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_BATCHING\nvFin = position * length(batchingMatrix[0].xyz) * 1000.0;\n#else\nvFin = position * length(modelMatrix[0].xyz) * 1000.0;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor *= 0.96 + 0.08 * fN(vFin / ${(per * 2.3).toFixed(2)});`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q = vFin / ${per.toFixed(2)}; float keep = 1.0 - smoothstep(0.35, 1.1, length(fwidth(q)));   // too fine for the pixels: fade it out, no shimmer
  if (keep > 0.0) { float hh = (fN(q) + 0.5 * fN(q * 2.1)) * ${(hgt * 0.001).toFixed(7)} * keep; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection;
    normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2)); } }`);
    }; m.customProgramCacheKey = () => 'fin-' + k; }
    made.set(k, m); return m;
  };
}
/* studio: softboxes in a dark room for the reflections, one key light with shadows, a floor pool and a soft contact shadow */
/* the lighting's blur shader takes about half a second to build; asked for ahead, it is built off the page's own thread. Uses two inner steps of the vendored three.js r170; if they are not there it is simply built later */
/* the dark room with its softboxes, seen only in the reflections */
function softRoom(THREE) {
  const s = new THREE.Scene(), grad = (inner) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d', { willReadFrequently: true }), g = x.createRadialGradient(64, 64, inner * 64, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }, soft = grad(0.45);
  s.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), new THREE.MeshBasicMaterial({ color: 0x4d545c, side: THREE.BackSide })));
  for (const [w, h, x, y, z, lum, t] of [[38, 26, 6, 22, 2, 7, 0xfffdfa], [16, 28, 24, 4, 12, 4.6, 0xffffff], [10, 28, 22, 3, -18, 3.6, 0xdfe9ff], [5, 24, -10, 5, 25, 2.6, 0xffffff], [5, 24, -10, 5, -25, 2.6, 0xe8eeff], [40, 8, 14, -16, 0, 0.7, 0xffffff]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color(lum, lum, lum).multiply(new THREE.Color(t)), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  return s;
}
/* The reflections, made ahead: the blur program is compiled in the background, then the room is drawn and blurred one step at a time with frames in between, so the page keeps scrolling.
   Without the generator's inner functions (another three.js version) studio() makes them in one go. */
export async function warmStudio(THREE, r, air = nextFrame, room = softRoom(THREE), sigma = 0.02) {
  const p = new THREE.PMREMGenerator(r); if (!['_setSize', '_allocateTargets', '_blur', '_cleanup'].every((n) => typeof p[n] === 'function')) return;
  p._setSize(256); const t = p._allocateTargets(), was = r.getRenderTarget(), one = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), p._blurMaterial), cam = new THREE.PerspectiveCamera();
  r.setRenderTarget(t); const wait = [r.compileAsync(one, cam), r.compileAsync(room, cam)]; r.setRenderTarget(was); await Promise.all(wait); t.dispose(); one.geometry.dispose(); await air();
  const steps = [], blur = p._blur; p._blur = (...a) => { steps.push(a); }; const out = p.fromScene(room, sigma); p._blur = blur;
  for (const a of steps) { await air(); const auto = r.autoClear; r.autoClear = false; p._blur(...a); r.autoClear = auto; p._cleanup(out); }
  p.dispose(); r.madeLight = out.texture; await air();
}
export function studio(THREE, r, scene, box, planes, k = 1, air = null) {   // k: size of the subject against the V10 (1.25 m across its box)
  if (r.madeLight) { scene.environment = r.madeLight; r.madeLight = null; } else { const p = new THREE.PMREMGenerator(r); scene.environment = p.fromScene(softRoom(THREE), 0.02).texture; p.dispose(); }
  const c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2, key = new THREE.DirectionalLight(0xfffaf4, 2.1);
  key.position.set(c.x + 1.5 * k, c.y + 2.2 * k, c.z + 0.9 * k); key.target.position.copy(c); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.5 * k, far: 6 * k }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.0012 * k; key.shadow.radius = 5; key.shadow.intensity = 0.75;
  scene.add(key, key.target); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.traverse((o) => { if (o.isMesh && !o.userData.out) o.castShadow = o.receiveShadow = true; });
  /* contact shadow: how near the engine's underside is to the floor, seen from below, then blurred */
  const N = 512, S = 1.5 * k, y0 = box.min.y - 0.004 * k, cam = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 0, 0.22 * k), rt = new THREE.WebGLRenderTarget(N, N), was = [scene.background, scene.environment], hidden = [];
  cam.position.set(c.x, y0, c.z); cam.up.set(0, 0, 1); cam.lookAt(c.x, y0 + 1, c.z);
  const near = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, clippingPlanes: planes }); near.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace(/gl_FragColor = vec4\( vec3\( 1\.0 - fragCoordZ \), opacity \);/, 'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), 1.0 );'); };
  const cc = new THREE.Color(), a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = N; let ca, sh, auto;
  const into = (fn) => { r.getClearColor(cc); ca = r.getClearAlpha(); sh = r.shadowMap.autoUpdate; auto = r.autoClear; scene.overrideMaterial = near; r.shadowMap.autoUpdate = false; r.autoClear = false; r.setClearColor(0x000000, 0); r.setRenderTarget(rt); fn(); r.setRenderTarget(null); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sh; r.autoClear = auto; scene.overrideMaterial = null; };
  const paint = (px) => { rt.dispose(); near.dispose(); const im = a.getContext('2d', { willReadFrequently: true }).createImageData(N, N); let lit = 0; for (let i = 0; i < N * N; i++) { im.data[i * 4 + 3] = px[i * 4]; lit += px[i * 4] > 0; } a.getContext('2d').putImageData(im, 0, 0);
    const bx = b.getContext('2d', { willReadFrequently: true }); bx.filter = 'blur(14px)'; bx.drawImage(a, 0, 0); bx.filter = 'blur(5px)'; bx.globalAlpha = 0.6; bx.drawImage(a, 0, 0); return lit / N / N; };
  const px = new Uint8Array(N * N * 4); let contact = 0, soft = null; if (!air) { into(() => { r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, px); }); contact = paint(px); }
  const sT = new THREE.CanvasTexture(b); sT.flipY = false;
  const pool = document.createElement('canvas'); pool.width = pool.height = 256; { const x = pool.getContext('2d', { willReadFrequently: true }), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [t, o] of [[0, 0.55], [0.35, 0.4], [0.7, 0.12], [1, 0]]) g.addColorStop(t, `rgba(74,82,92,${o})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const flat = (tex, sz, y, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.position.set(c.x, y, c.z); m.renderOrder = o; m.userData.floor = true; scene.add(m); return m; };
  const pT = new THREE.CanvasTexture(pool); pT.colorSpace = THREE.SRGBColorSpace; flat(pT, 1.7 * k, y0 - 0.002 * k, 100).rotation.x = -Math.PI / 2;
  const sm = flat(sT, S, y0 - 0.001 * k, 101); sm.quaternion.copy(cam.quaternion);
  /* with air: the same picture, one mesh at a time with frames in between; wait for .soft before anything else is drawn */
  if (air) soft = (async () => { const own = []; scene.traverse((o) => { if (o.isMesh && o.visible && !o.userData.floor) own.push(o); }); into(() => r.clear()); const only = (o, v) => { for (const q of own) q.layers.disable(0); if (v) o.layers.enable(0); };
    for (const o of own) { await air(); only(o, true); into(() => r.render(scene, cam)); } for (const q of own) q.layers.enable(0); await air();
    if (r.readRenderTargetPixelsAsync) await r.readRenderTargetPixelsAsync(rt, 0, 0, N, N, px); else r.readRenderTargetPixels(rt, 0, 0, N, N, px); await air(); const v = paint(px); sT.needsUpdate = true; return v; })();
  return { key, contact, soft };
}
