/* What the turbofan studies share: start when near, rows with bars, a point picker. Charts and the 3D view come from lab.js. */
import { dot, guard, h, s } from './lab.js';
export const ROOT = new URL('../data/turbofan/', import.meta.url), $ = (f, q) => f.querySelector(q);
export const limitLine = (f, x1, y1, x2, y2) => { const l = s('line', { class: 'turbofan-lm', x1: f.X(x1), y1: f.Y(y1), x2: f.X(x2), y2: f.Y(y2) }); f.svg.append(l); return l; };
export const lab = (f, x, y, t, dx = 6, dy = -6, a = 'start') => { const e = s('text', { class: 'lab', x: f.X(x) + dx, y: f.Y(y) + dy, 'text-anchor': a }, t); f.svg.append(e); return e; };
/* starts a study once it is near the screen. figs: [[figure id, function(figure, data, T)]]. Ends in class "ready" or "flat". */
export function study(id, file, figs) {
  const sec = document.getElementById(id); if (!sec) return;
  const tables = [...sec.querySelectorAll('details.fb')]; tables.forEach((d) => { d.open = false; });
  const go = async () => {
    try {
      const r = await fetch(new URL(file, ROOT)); if (!r.ok) throw new Error(file + ' ' + r.status);
      const d = await r.json(), T = (k, v = {}) => { if (!(k in d.words)) throw new Error('no text ' + k); return d.words[k].replace(/\[([a-z]+)\]/g, (m, n) => (n in v ? v[n] : m)); };
      await Promise.all(figs.map(([f, fn]) => new Promise((ok, no) => guard(f, async (fig) => { try { await fn(fig, d, T); ok(); } catch (e) { no(e); throw e; } }))));
      sec.classList.add('ready');
    } catch (e) { console.error(id, e); tables.forEach((d) => { d.open = true; }); sec.classList.add('flat'); }
  };
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '300px' }); io.observe(sec);
}
/* a tapped value stays when the finger lifts: lab.js hides it on pointerleave, which is right for a mouse only. Call before reader(). */
export const keepTap = (f) => { f.host.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') e.stopImmediatePropagation(); }, true); return f; };
/* one row: name, bar from zero with the limit marked, value */
export function row(tag, name, note, limit, max) {
  const li = h('li'), r = h(tag, { class: 'turbofan-row', ...(tag === 'button' ? { type: 'button', 'aria-pressed': 'false' } : {}) }), n = h('span', {}, name), b = h('span', { class: 'turbofan-bar', 'aria-hidden': 'true' }), i = h('i'), v = h('span', { class: 'turbofan-val' }), t = h('b');
  if (note) n.append(h('em', {}, note)); b.append(i); if (limit) { const u = h('u'); u.style.left = limit / max * 100 + '%'; b.append(u); } v.append(t); r.append(n, b, v); li.append(r);
  return { li, r, bar: i, set: (w, text) => { i.style.width = Math.max(0, Math.min(1, w / max)) * 100 + '%'; t.textContent = text; } };
}
/* picks a point on hover, tap or arrow keys; keeps the choice shown */
export function picker(f, pts, slot, help, onpick) {
  const ring = s('circle', { class: 'turbofan-pick', r: 8 }), dots = pts.map((p) => { const c = dot(f, p, slot, 5); c.classList.add('turbofan-pt'); return c; }); f.svg.append(ring); let cur = 0;
  const near = (e) => { const r = f.svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * f.W, y = (e.clientY - r.top) / r.height * f.H; let b = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(f.X(p[0]) - x, f.Y(p[1]) - y); if (d < bd) { bd = d; b = i; } }); if (bd < 40 && b !== cur) onpick(b); };
  f.host.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') near(e); }); f.host.addEventListener('pointerdown', near);
  f.host.tabIndex = 0; f.host.setAttribute('role', 'group'); f.host.setAttribute('aria-label', help);
  f.host.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); onpick((cur + d + pts.length) % pts.length); } });
  return { dots, show: (i) => { cur = i; ring.setAttribute('cx', f.X(pts[i][0])); ring.setAttribute('cy', f.Y(pts[i][1])); } };
}
