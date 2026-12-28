/* The turbofan module by module (preview, 27 Dec 2026): one live model; the picked module is drawn in metal and the
   rest of the engine as a faint outline. The module lists come from the page (written from the model's own part
   names), so the view shows nothing the model does not hold. */
import { THREE, dot, frame, guard, h, line, nf, reader, s, seg, studio, ticks, viewer } from './lab.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { FINISH, PART_FINISH, getJ } from './turbofan3d.js';

const MODS = JSON.parse(document.getElementById('mods').textContent);   // [key, label, [part names]]

guard('fig-mods', async (fig) => {
  const box = fig.querySelector('.view'), ctl = fig.querySelector('.fig-ctl');
  const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) return;
  const go = () => new Promise((ok, bad) => {
    const wideMQ = matchMedia('(min-width: 900px)'), SHIFT = 0.36;
    const v = viewer(box, { az: 0.72, el: 0.2, stencil: true, shift: () => (wideMQ.matches ? SHIFT : 0) }); studio(v);
    new GLTFLoader().load(new URL('../models/glb/turbofan_revD_display_fine.glb', import.meta.url).href, (g) => {
      const units = new Map();
      const faint = new THREE.MeshBasicMaterial({ color: 0x9aa7b6, transparent: true, opacity: 0.018, depthWrite: false, side: THREE.DoubleSide,
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });   // the outline is never drawn over the picked module
      g.scene.traverse((o) => { if (!o.isMesh) return; const u = (o.name || '').replace(/_\d+$/, ''), src = (o.material && o.material.name) || '';
        const fin = PART_FINISH[u] || (FINISH.find(([re]) => re.test(src)) || [0, 0x8f949a, 0.45]).slice(1);
        if (!units.has(u)) units.set(u, { meshes: [], mat: new THREE.MeshStandardMaterial({ color: fin[0], metalness: 1, roughness: fin[1], side: THREE.DoubleSide,
          stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }) });
        units.get(u).meshes.push(o); o.material = units.get(u).mat; });
      v.scene.add(g.scene); g.scene.updateMatrixWorld(true);
      const all = new THREE.Box3().setFromObject(g.scene);
      const boxOf = (names) => { const b = new THREE.Box3(); names.forEach((n) => units.get(n).meshes.forEach((o) => b.expandByObject(o))); return b; };
      const set = (key) => {
        const m = MODS.find((x) => x[0] === key), on = m ? new Set(m[2]) : null;
        for (const [u, un] of units) { const sel = !on || on.has(u); un.meshes.forEach((o) => { o.material = sel ? un.mat : faint; o.renderOrder = sel ? 0 : 1; }); }
        v.az = v.az0; v.el = v.el0; v.fitBox(on ? boxOf(m[2]) : all, on ? 0.62 : 0.86); v.invalidate();
        document.querySelectorAll('.mod').forEach((s) => s.classList.toggle('on', s.id === 'mod-' + key));
      };
      const picker = seg(ctl, 'Module', [['all', 'Whole engine'], ...MODS.map((m) => [m[0], m[1]])], set);
      v.fitBox(all, 0.86);
      // each module's section gets a button that picks it in the model and brings the model into view
      document.querySelectorAll('button.show[data-mod]').forEach((b) => { b.hidden = false; b.addEventListener('click', () => {
        const i = MODS.findIndex((m) => m[0] === b.dataset.mod); picker.querySelectorAll('button')[i + 1].click();
        fig.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); });
      const shown = () => { v.invalidate(); requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('ready'); fig.classList.add('live'); })); window.__mods = { v, units: units.size, set, boxOf }; ok(); };
      (v.renderer.compileAsync ? v.renderer.compileAsync(v.scene, v.camera) : Promise.resolve()).then(shown, shown);
    }, undefined, bad);
  }).catch((e) => { console.error(e); fig.classList.remove('live'); });
  if (matchMedia('(min-width: 720px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) go();   // phones and reduced motion keep the still until asked
  else { const b = h('button', { type: 'button', class: 'btn' }, 'Turn the model (15 MB)'); b.addEventListener('click', () => { b.remove(); go(); }); ctl.append(b); }
});

/* ---------- coupled rotor: the damped critical speeds, as points on the 1x line of the shaft that excites each ---------- */
guard('fig-crit', async (fig) => {
  const c = await getJ('shaft_critical_speeds.json'), S = c.speed_schedule_rpm, cs = c.critical_speeds.concat((c.critical_speeds_later_run || []).map((q) => ({ ...q, later: true })));
  const n2 = (n1) => { const a = S.N1, b = S.N2; for (let i = 1; i < a.length; i++) if (n1 <= a[i]) return b[i - 1] + (b[i] - b[i - 1]) * (n1 - a[i - 1]) / (a[i] - a[i - 1]);
    const k = a.length - 1; return b[k] + (b[k] - b[k - 1]) * (n1 - a[k]) / (a[k] - a[k - 1]); };   // past redline: the last segment carried on, as in the record
  const xmax = 3400, ymax = Math.ceil(Math.max(...cs.map((q) => q.freq_Hz)) / 20) * 20;
  const f = frame(fig.querySelector('.plot'), { w: 820, h: 460, mr: 24, mt: 62, x: [0, xmax], y: [0, ymax], xt: ticks(0, xmax, 6).filter((t) => t <= xmax), yt: ticks(0, ymax, 5), xl: 'LP shaft speed, rpm', yl: 'Frequency, Hz', label: 'Damped critical speeds of the coupled rotor on the once-per-revolution lines of the two shafts' });
  [['idle', S.N1[1]], ['design', S.N1[2]], ['redline', S.N1[3]]].forEach(([k, x], i) => { const px = f.X(x);
    f.svg.append(s('line', { class: 'gl', x1: px, x2: px, y1: f.m.t, y2: f.H - f.m.b }), s('text', { x: px, y: f.m.t - 12 - (i === 2 ? 14 : 0), 'text-anchor': i === 2 ? 'start' : 'middle' }, `${k} ${nf(x)}`)); });
  line(f, [[0, 0], [xmax, xmax / 60]], 1);
  const hp = []; for (let k = 0; k <= 200; k++) { const x = xmax * k / 200, y = n2(x) / 60; if (y > ymax) { const x0 = xmax * (k - 1) / 200, y0 = n2(x0) / 60; hp.push([x0 + (x - x0) * (ymax - y0) / (y - y0), ymax]); break; } hp.push([x, y]); }
  line(f, hp, 2);
  const stops = cs.map((q) => { const slot = q.excitation === '1xN1' ? 1 : 2; dot(f, [q.N1_rpm, q.freq_Hz], slot, 4.5);
    if (q.later) f.svg.append(s('text', { x: f.X(q.N1_rpm) - 9, y: f.Y(q.freq_Hz) - 7, 'text-anchor': 'end' }, 'later run'));
    return { x: q.N1_rpm, y: q.freq_Hz, head: `${/BENDING/.test(q.mode_type) ? 'Bending mode' : 'Rigid-body / support mode'}, ${q.rotor} rotor${q.later ? ' · later run' : ''}`, marks: [[q.N1_rpm, q.freq_Hz]],
      rows: [{ slot, text: `${nf(q.freq_Hz, 1)} Hz`, sub: `once per revolution of the ${slot === 1 ? 'LP' : 'HP'} shaft` }, { text: `LP ${nf(q.N1_rpm)} rpm · HP ${nf(q.N2_rpm)} rpm` }] }; });
  reader(f, stops, true);
});
