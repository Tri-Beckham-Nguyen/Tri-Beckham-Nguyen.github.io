/* "Pick a group" of the V10's exploded view: one cutout per group, chosen by name or on the picture. Nothing moves. Complete without this file. */
const sec = document.getElementById('groups');
if (sec) {
  const fig = sec.querySelector('.xp-p'), one = fig.querySelector('.one'), phone = matchMedia('(max-width: 759px)'), B = new URL('../img/scenes/v10_groups/', import.meta.url).href, v = () => (phone.matches ? 'p' : 'w');
  const btns = [...sec.querySelectorAll('.xp-l span')].map((s) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.g = s.dataset.g; b.textContent = s.textContent; b.setAttribute('aria-pressed', 'false'); s.replaceWith(b); return b; });
  sec.classList.add('on'); let sel = -1, map = null, ids = null;
  const pick = (g) => { sel = g; for (const b of btns) b.setAttribute('aria-pressed', String(+b.dataset.g === g)); for (const l of fig.querySelectorAll('g[data-g]')) l.classList.toggle('sel', +l.dataset.g === g);
    if (g < 0) { sec.classList.remove('is-one'); return; }
    const u = `${B}g${String(g).padStart(2, '0')}_${v()}.webp`, im = new Image(); im.onload = () => { if (sel !== g) return; one.src = u; one.hidden = false; sec.classList.add('is-one'); }; im.src = u; };
  const hint = (g) => { for (const l of fig.querySelectorAll('g[data-g]')) l.classList.toggle('hot', +l.dataset.g === g); for (const b of btns) b.classList.toggle('hot', +b.dataset.g === g); };
  for (const b of btns) { b.addEventListener('click', () => { const g = +b.dataset.g; pick(g === sel ? -1 : g); }); for (const [t, on] of [['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]]) b.addEventListener(t, () => hint(on ? +b.dataset.g : -1)); }
  /* which group is under the pointer: a small map of the picture, fetched when first needed */
  const need = async () => { const k = v(); if (map === k) return; map = k; ids = null; const m = await fetch(new URL(`../data/v10/groups_map_${k}.json`, import.meta.url)).then((r) => r.json()), a = new Uint8Array(m.w * m.h); let i = 0; for (let j = 0; j < m.run.length; j += 2) { a.fill(m.run[j], i, i + m.run[j + 1]); i += m.run[j + 1]; } if (map === k) ids = { ...m, a }; };
  const under = (e) => { if (!ids) return -1; const r = fig.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * ids.w), y = Math.floor((e.clientY - r.top) / r.height * ids.h); return x < 0 || y < 0 || x >= ids.w || y >= ids.h ? -1 : ids.a[y * ids.w + x] - 1; };
  fig.addEventListener('pointermove', (e) => { need().catch(() => { map = null; }); const g = under(e); fig.style.cursor = g < 0 ? '' : 'pointer'; if (e.pointerType === 'mouse') hint(g); }); fig.addEventListener('pointerleave', () => hint(-1));
  fig.addEventListener('click', async (e) => { try { await need(); } catch { map = null; return; } const g = under(e); pick(g === sel ? -1 : g); });
  phone.addEventListener('change', () => pick(sel)); addEventListener('beforeprint', () => pick(-1));
  window.__xp = { pick, under, need, get state() { return sel; } };
}
