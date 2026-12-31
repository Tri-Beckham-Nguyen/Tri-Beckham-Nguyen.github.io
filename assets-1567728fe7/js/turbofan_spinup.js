/* Spin-up: the times run in real time, and time against compressor push. */
import { calm, dot, frame, line, reader, s } from './lab.js';
import { $, keepTap, lab, limitLine, row, study } from './turbofan_shared.js';
function race(fig, d, T) {
  const END = 8, list = $(fig, '.turbofan-rows'), R = [[T('r_ours'), T('e_ours'), d.ours.t, 1], [T('r_light'), T('e_light'), d.light.t, 1], [T('r_hot'), T('e_hot'), d.hot.t, 1], [T('r_mine'), '', d.agt[1].t], [T('r_nasa'), '', d.nasa]].map(([a, b, t, own]) => { const r = row('div', a, b, d.limit, END); if (!own) r.bar.classList.add('lo'); list.append(r.li); return { ...r, t }; });
  const rg = $(fig, 'input'), pb = $(fig, '[data-play]'), clock = $(fig, '.turbofan-clock'); let t = END, on = false, last = 0;
  const draw = () => { const c = t.toFixed(1); clock.textContent = T('clock', { v: c }); rg.value = t; rg.setAttribute('aria-valuetext', T('seconds', { v: c })); for (const r of R) r.set(Math.min(t, r.t), t >= r.t ? T('clock', { v: r.t.toFixed(1) }) : ''); pb.textContent = on ? T('pause') : t >= END ? T('again') : T('run'); };
  const tick = (n) => { if (!on) return; if (last) t = Math.min(END, t + Math.min(100, n - last) / 1000); last = n; if (t >= END) on = false; draw(); if (on) requestAnimationFrame(tick); };
  const run = () => { if (t >= END) t = 0; on = true; last = 0; draw(); requestAnimationFrame(tick); }; pb.addEventListener('click', () => { if (on) { on = false; draw(); } else run(); }); rg.addEventListener('input', () => { on = false; t = +rg.value; draw(); }); draw();
  if (!calm) new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); run(); } }, { threshold: 0.6 }).observe(list);
}
function load(fig, d, T) {
  const f = keepTap(frame($(fig, '.plot'), { w: 820, h: 440, mr: 24, x: [1.01, 1.075], y: [0, 8], xt: [1.01, 1.02, 1.03, 1.04, 1.05, 1.06, 1.07], yt: [0, 1, 2, 3, 4, 5, 6, 7, 8], xf: (v) => v.toFixed(2), xl: T('ax_x'), yl: T('ax_y'), label: T('ax_label') }));
  f.svg.append(s('rect', { class: 'turbofan-ok', x: f.X(1.01), y: f.Y(d.limit), width: f.X(d.load) - f.X(1.01), height: f.Y(0) - f.Y(d.limit) })); limitLine(f, 1.01, d.limit, 1.075, d.limit); limitLine(f, d.load, 0, d.load, 8); lab(f, 1.075, d.limit, T('l_rule'), -4, -7, 'end'); lab(f, d.load, 0, T('l_push'), 7, -10);
  line(f, d.agt.map((a) => [a.load, a.t]), 0); d.agt.forEach((a) => dot(f, [a.load, a.t], 0)); const O = [[d.ours, T('o_ours', { v: d.ours.t.toFixed(1) }), 200], [d.light, T('o_light', { v: d.light.t.toFixed(1) }), 200], [d.hot, T('o_hot', { v: d.hot.t.toFixed(1) }), 240]]; O.forEach(([o]) => dot(f, [o.load, o.t], 1, 6));
  const stop = (o, head, slot, text) => ({ x: o.load, y: o.t, head, marks: [[o.load, o.t]], rows: [{ slot, text, sub: T('tip_push', { v: o.load.toFixed(3) }) }] });
  reader(f, [...d.agt.map((a) => stop(a, T('tip_nasa', { h: a.heat }), 0, T('clock', { v: a.t.toFixed(2) }))), ...O.map(([o, t, k]) => stop(o, T('tip_ours', { h: k }), 1, t))].sort((a, b) => a.x - b.x), true);
}
study('turbofan-spinup', 'turbofan_spinup.json', [['turbofan-fig-spin', race], ['turbofan-fig-load', load]]);
