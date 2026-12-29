/* Fetches and decodes the pictures of a sequence away from the page, so scrolling never waits for one. Files are kept packed; the page asks for the pictures it needs.
   in {id, url, w} : one picture, w pixels wide if given; in {url} : fetch only. out {id, bitmap} or {id} when it did not load. */
const files = new Map();
const file = (u) => { if (!files.has(u)) files.set(u, fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).catch((e) => { files.delete(u); throw e; })); return files.get(u); };
onmessage = async ({ data: { id, url, w } }) => { try { const b = await file(url); if (id == null) return; const m = await createImageBitmap(b, w ? { resizeWidth: w, resizeQuality: 'medium' } : {}); postMessage({ id, bitmap: m }, [m]); } catch (e) { if (id != null) postMessage({ id }); } };
