/* Models travel packed: .../models/pk/X.glbz holds .../models/glb/X.glb, every byte the same after unpacking (tools/pack_models.py).
   A worker fetches and unpacks them, so the page keeps scrolling meanwhile. */
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
let hand = null, count = 0; const asked = new Map();
export const unpack = (url) => new Promise((ok, no) => {
  if (!hand) { hand = new Worker(new URL('./unpack_worker.js', import.meta.url)); hand.onmessage = ({ data: d }) => { const p = asked.get(d.id); asked.delete(d.id); if (d.error) p.no(new Error(d.error)); else p.ok(d.buffer); }; hand.onerror = (e) => { for (const p of asked.values()) p.no(new Error('unpacking did not start: ' + e.message)); asked.clear(); hand = null; }; }
  asked.set(++count, { ok, no }); hand.postMessage({ id: count, url: new URL(url, location.href).href }); });
export async function loadGLB(url) { const u = String(url), z = u.replace('/models/glb/', '/models/pk/').replace(/\.glb$/, '.glbz'); return new GLTFLoader().parseAsync(await unpack(z), u.slice(0, u.lastIndexOf('/') + 1)); }
