/* From VOLT to U-VOLT: the scroll position alone turns red into blue, and only then does the name appear. No timer: the eased place follows the scroll and stops with it.
   Reduced motion, a very low window, no script: a plain red picture, then the plain blue part. */
import { clamp01, ease } from './pace.js';
const $ = (q) => document.querySelector(q), sec = $('.uv'), pin = $('.uv-pin'), red = $('.uv-red'), blue = $('.uv-blue'), say = $('.uv-say'), old = $('.uv-old'), rows = [...document.querySelectorAll('.uv-to')];
const okay = [matchMedia('(min-height: 560px)'), matchMedia('(prefers-reduced-motion: no-preference)')], ramp = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let on = false, p = 0, raf = 0, last = 0;
const place = () => { const r = sec.getBoundingClientRect(); return clamp01(-r.top / Math.max(1, r.height - innerHeight)); };
const paint = () => {
  sec.style.setProperty('--blue', (ramp(0.08, 0.5, p) * 100).toFixed(2) + '%');      // all blue at 0.50; the name begins at 0.56
  const w = ramp(0.52, 0.66, p), t = ramp(0.58, 0.7, p); old.style.opacity = (1 - ramp(0.5, 0.56, p)).toFixed(3); blue.style.opacity = ramp(0.5, 0.54, p).toFixed(3);
  for (const e of [red, blue]) e.style.setProperty('--w', w.toFixed(4));
  say.style.opacity = t.toFixed(3); say.style.visibility = t > 0.004 ? 'visible' : 'hidden'; say.style.setProperty('--y', Math.round((1 - t) * 20) + 'px');
  rows.forEach((g, k) => { const a = 0.64 + k * 0.045, u = ramp(a, a + 0.09, p), v = ramp(a + 0.06, a + 0.13, p); g.firstElementChild.style.strokeDashoffset = (1 - u).toFixed(4); g.firstElementChild.style.opacity = u > 0.002 ? 1 : 0; g.lastElementChild.style.opacity = v.toFixed(3); });
};
const frame = (t) => { raf = 0; if (!on) return; const goal = place(), dt = last ? Math.min(50, t - last) : 16; last = t; p = Math.abs(goal - p) < 0.0005 ? goal : ease(p, goal, dt, 85); paint(); if (p !== goal) kick(); else last = 0; }, kick = () => { if (!raf && on) raf = requestAnimationFrame(frame); };
const mode = () => { on = okay.every((m) => m.matches); document.documentElement.classList.toggle('uvjs', on); if (on) { p = place(); paint(); } else for (const e of [sec, red, blue, say, old, ...rows.flatMap((g) => [...g.children])]) e.removeAttribute('style'); };
for (const m of okay) m.addEventListener('change', mode); addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); mode();
window.__uvolt = { get p() { return p; } };
