/* Three notches with known answers: how far the model is off as the mesh gets finer. */
import { dot, frame, line, reader, s } from './lab.js';
import { $, keepTap, lab, limitLine, study } from './turbofan_shared.js';
study('turbofan-notches', 'turbofan_notches.json', [['turbofan-fig-notch', (fig, d, T) => {
  const R = d.rows, X = (n) => Math.log2(n), a = X(2.7), b = X(13.4), sg = (v, n) => (v > 0 ? '+' : '') + (n == null ? v : v.toFixed(n)), S = [['hollow', 1, T('k_h'), 'kh'], ['groove', 3, T('k_g'), 'kg'], ['step', 2, T('k_s'), 'ks']];
  const f = keepTap(frame($(fig, '.plot'), { w: 820, h: 420, mr: 30, x: [a, b], y: [-12, 16], xt: R.map((r) => X(r.n)), yt: [-10, -5, 0, 5, 10, 15], xf: (v) => String(Math.round(2 ** v)), yf: (v) => sg(v), xl: T('ax_x'), yl: T('ax_y'), label: T('ax_label') }));
  f.svg.append(s('rect', { class: 'turbofan-ok', x: f.m.l, y: f.Y(d.limit), width: f.W - f.m.l - f.m.r, height: f.Y(-d.limit) - f.Y(d.limit) })); for (const y of [d.limit, -d.limit]) limitLine(f, a, y, b, y); lab(f, b, d.limit, T('c_lim'), -4, 16, 'end');
  for (const [k, slot] of S) { line(f, R.map((r) => [X(r.n), r[k]]), slot); R.forEach((r) => dot(f, [X(r.n), r[k]], slot)); }
  reader(f, R.map((r) => ({ x: X(r.n), head: T('tip_head', { n: r.n }), marks: S.map(([k]) => [X(r.n), r[k]]), rows: S.map(([k, slot, t, q]) => ({ slot, text: T('tip_v', { t, a: r[q].toFixed(3), b: d.exact[k].toFixed(3) }), sub: T('tip_d', { v: sg(r[k], 2) }) })) })));
}]]);
