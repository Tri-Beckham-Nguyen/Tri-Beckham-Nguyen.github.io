/* The foot of the drawn blade: stress against mesh size, with the allowed stress. */
import { frame, line, dot, nf, reader, seg, h } from './lab.js';
import { $, keepTap, lab, limitLine, study } from './turbofan_shared.js';
study('turbofan-foot', 'turbofan_foot.json', [['turbofan-fig-foot', (fig, d, T) => {
  const R = d.rows, x = (v) => -Math.log2(v), S = [['pads', 1, T('tip_pads')], ['held', 0, T('tip_held')]];
  const f = keepTap(frame($(fig, '.plot'), { w: 820, h: 440, mr: 30, x: [x(10.6), x(2.6)], y: [400, 700], xt: R.map((r) => x(r.h)), yt: [400, 450, 500, 550, 600, 650, 700], xf: (v) => String(R.reduce((a, r) => (Math.abs(x(r.h) - v) < Math.abs(x(a.h) - v) ? r : a)).h), xl: T('ax_x'), yl: T('ax_y'), label: T('ax_label') }));
  for (const [k, slot] of S) { line(f, R.map((r) => [x(r.h), r[k]]), slot); R.forEach((r) => dot(f, [x(r.h), r[k]], slot)); }
  const lim = limitLine(f, x(10.6), 551, x(2.6), 551), lt = lab(f, x(10.6), 551, '', 8, -8), out = $(fig, '.turbofan-read'), top = R.at(-1).pads;
  const set = (k) => { const Y = d.yields[k], a = Y / d.need; for (const n of ['y1', 'y2']) lim.setAttribute(n, f.Y(a)); lt.setAttribute('y', f.Y(a) - 8); lt.textContent = T('allowed', { v: nf(a) });
    out.replaceChildren(h('b', {}, T('read_b', { f: (Y / top).toFixed(2) })), k === 'min' ? T('read_min', { s: nf(top, 1) }) : T('read_typ', { s: nf(top, 1) })); };
  seg($(fig, '.fig-ctl'), T('yield_l'), [['min', T('y_min')], ['typ', T('y_typ')]], set).classList.add('turbofan-wrap'); set('min');
  reader(f, R.map((r) => ({ x: x(r.h), head: T('tip_head', { h: r.h, n: nf(r.nodes) }), marks: S.map(([k]) => [x(r.h), r[k]]), rows: S.map(([k, slot, t]) => ({ slot, text: T('tip_v', { v: nf(r[k], 1) }), sub: t })) })));
}]]);
