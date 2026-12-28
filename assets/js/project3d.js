/* A project page's stage (preview, 27 Dec 2026): the released solid model of the project, in the studio light, to turn.
   The figure names its models in data-models as [[file, label], ...]; with two, a control switches between them.
   The still stays up until the live model is drawn; then the two cross-fade. */
import { THREE, guard, h, seg, studio, viewer } from './lab.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';

guard('fig-model', async (fig) => {
  const box = fig.querySelector('.view'), ctl = fig.querySelector('.fig-ctl'), models = JSON.parse(fig.dataset.models);
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return;
  const go = () => new Promise((ok, bad) => {
    const wideMQ = matchMedia('(min-width: 900px)'), SHIFT = +fig.dataset.shift || 0.3;
    const v = viewer(box, { up: fig.dataset.up || 'y', az: +fig.dataset.az || 0.75, el: +fig.dataset.el || 0.38, shift: () => (wideMQ.matches ? SHIFT : 0) }); studio(v);
    // painted, plastic and carbon parts are not mirrors: they need direct light as well as the studio's reflections
    const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(-3, 5, 4); const rim = new THREE.DirectionalLight(0xbfd4ff, 1.5); rim.position.set(4, 2.5, -4);
    v.scene.add(new THREE.HemisphereLight(0xffffff, 0x5a6470, 1.5), key, rim);
    const cache = {}; let shown = null, box3 = null;
    const frame = () => v.fitBox(box3, +fig.dataset.fit || 0.8);
    // the model's own materials finish compiling a little after the first frame: draw again until they have
    const settle = () => [60, 250, 700, 1600].forEach((ms) => setTimeout(() => v.invalidate(), ms));
    const use = async (file) => {
      if (!cache[file]) { const g = await new GLTFLoader().loadAsync(new URL('../models/glb/' + file + '.glb', import.meta.url).href); g.scene.updateMatrixWorld(true); cache[file] = g.scene; }
      if (shown) v.scene.remove(shown);
      shown = cache[file]; v.scene.add(shown); box3 = new THREE.Box3().setFromObject(shown); v.az = v.az0; v.el = v.el0; frame(); v.invalidate(); settle();
    };
    use(models[0][0]).then(() => {
      if (models.length > 1) seg(ctl, 'Model', models, (k) => { use(k); });
      const done = () => { v.invalidate(); settle(); requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('ready'); fig.classList.add('live'); }));
        window.__model = { v, use, still: (w = 1760, hh = 800, shifted = true) => v.still(w, hh, frame, shifted ? SHIFT : 0) }; ok(); };
      (v.renderer.compileAsync ? v.renderer.compileAsync(v.scene, v.camera) : Promise.resolve()).then(done, done);
    }, bad);
  }).catch((e) => { console.error(e); fig.classList.remove('live'); });
  if (matchMedia('(min-width: 720px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) go();   // phones and reduced motion keep the still until asked
  else { const b = h('button', { type: 'button', class: 'btn' }, `Turn the model (${fig.dataset.size})`); b.addEventListener('click', () => { b.remove(); go(); }); ctl.append(b); }
});
