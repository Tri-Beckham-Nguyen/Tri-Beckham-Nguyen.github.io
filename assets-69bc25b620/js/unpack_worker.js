/* Fetches and unpacks a packed model (tools/pack_models.py) away from the page. in {id, url}; out {id, buffer} or {id, error}. */
const U = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };
const get = async (u) => { try { const r = await fetch(u); if (r.ok) return r; } catch {} return fetch(u, { cache: 'reload' }); };      // a second time past the browser's store
onmessage = async ({ data: { id, url } }) => { try {
  const r = await get(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const raw = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new DataView(raw).getUint32(0, true);
  const spec = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, h))), src = new Uint8Array(raw, 4 + h), out = src.slice();
  for (const [o, n, st, w] of spec) {
    const row = new Uint8Array(n * st); for (let b = 0; b < st; b++) for (let i = 0, p = o + b * n, q = b; i < n; i++, q += st) row[q] = src[p + i];
    const a = new U[w](row.buffer), k = st / w; for (let i = k; i < a.length; i++) a[i] += a[i - k];   // whole numbers wrap round, as they did when packed
    out.set(row, o); }
  postMessage({ id, buffer: out.buffer }, [out.buffer]);
} catch (e) { postMessage({ id, error: String(e && e.message || e) }); } };
