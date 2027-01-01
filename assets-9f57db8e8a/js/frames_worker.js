/* Fetches and decodes the pictures of a sequence away from the page, so scrolling never waits for one. Files are kept packed; the page asks for the pictures it needs.
   in {id, url, w} : one picture, w pixels wide if given; in {url} : fetch only. out {id, bitmap} or {id} when it did not load. */
const get = async (u) => { try { const r = await fetch(u); if (r.ok) return r; } catch {} return fetch(u, { cache: 'reload' }); };      // a second time past the browser's store
const files = new Map();
const file = (u) => { if (!files.has(u)) files.set(u, get(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).catch((e) => { files.delete(u); throw e; })); return files.get(u); };
/* what is only fetched ahead waits: never more than two at once, and none while a picture that is wanted now is on its way. Otherwise the pictures of every scene passed on a jump would come first */
const later = []; let now = 0, ahead = 0;
const next = () => { while (later.length && !now && ahead < 2) { const u = later.shift(); if (files.has(u)) continue; ahead++; file(u).catch(() => 0).then(() => { ahead--; next(); }); } };
onmessage = async ({ data: { id, url, w } }) => { if (id == null) { later.push(url); next(); return; }
  now++; try { const b = await file(url), m = await createImageBitmap(b, w ? { resizeWidth: w, resizeQuality: 'medium' } : {}); postMessage({ id, bitmap: m }, [m]); } catch (e) { postMessage({ id }); } now--; next(); };
