/* One repeating sector of a solved impeller: positions packed in 16 bits, stress in 8 (make/export_stress.py). */
export async function sector(THREE, id, d) {
  const r = await fetch(new URL(`../models/pk/rocket/${id}.bin`, import.meta.url)); if (!r.ok) throw new Error(id + ' ' + r.status); const a = await r.arrayBuffer(), n = d.nodes, q = new Uint16Array(a, 0, n * 3), s8 = new Uint8Array(a, n * 6, n), ix = new Uint16Array(a, Math.ceil(n * 7 / 4) * 4), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) p[3 * i + j] = d.lo[j] + (d.hi[j] - d.lo[j]) * q[3 * i + j] / 65535; s[i] = s8[i] * d.stress_per_step; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
