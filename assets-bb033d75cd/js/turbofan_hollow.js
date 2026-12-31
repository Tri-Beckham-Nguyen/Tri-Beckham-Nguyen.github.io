/* Hollow cores: a slider, a side view, and the two vibrations of each. */
import { frame, h, s } from './lab.js';
import { $, lab, limitLine, picker, study } from './turbofan_shared.js';
study('turbofan-hollow', 'turbofan_hollow.json', [['turbofan-fig-hollow', (fig, d, T) => {
  const R = d.rows, out = $(fig, '.turbofan-read'), W = 300, H = 380, Y = (u) => 350 - u * 326, x0 = (u) => 62 - 14 * u, x1 = (u) => 212 + 26 * u, DARK = '#0b0d10', P = (v) => Math.round(v * 100);
  const sv = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': T('side') }), pg = (a, b, l, r, c) => s('polygon', { points: [[a, l], [a, r], [b, r], [b, l]].map(([u, k]) => `${(x0(u) + (x1(u) - x0(u)) * k).toFixed(1)},${Y(u).toFixed(1)}`).join(' '), ...c }), core = s('g');
  const df = s('defs'), gr = s('linearGradient', { id: 'turbofan-core', x1: 0, y1: 1, x2: 0, y2: 0 }), g0 = s('stop', { offset: 0, 'stop-color': DARK }), g1 = s('stop', { offset: 1, 'stop-color': DARK }); gr.append(g0, g1); df.append(gr);
  sv.append(df, pg(0, 1, 0, 1, { class: 'turbofan-metal' }), core, s('text', { x: 244, y: Y(1) + 8 }, T('tip')), s('text', { x: 222, y: Y(0) + 4 }, T('foot')), s('text', { x: 40, y: H - 6 }, T('sketch'))); $(fig, '.turbofan-side').append(sv);
  const f = frame($(fig, '.plot'), { w: 640, h: 420, mr: 20, x: [108, 124], y: [138, 156], xt: [108, 112, 116, 120, 124], yt: [140, 145, 150, 155], xl: T('ax_x'), yl: T('ax_y'), label: T('ax_label') });
  f.svg.append(s('rect', { class: 'turbofan-ok', x: f.X(108), y: f.Y(156), width: f.X(d.m2) - f.X(108), height: f.Y(d.m3) - f.Y(156) })); limitLine(f, d.m2, d.m3, d.m2, 156); limitLine(f, 108, d.m3, d.m2, d.m3); lab(f, d.m2, 155, T('clear'), 8, 4);
  const say = (r) => { const g = r.seg, b = r.k === 'c_band' ? [g[0][1], g[1][0]] : r.k === 'c_thin' ? [g[1][0], g[1][1]] : [g[0][0], g[0][1]]; return T(r.k, { a: P(b[0]), b: P(b[1]), c: Math.max(g[0][2], g[0][3]), d: g[1] ? g[1][2] : '' }) + (r.chord[0] !== 0.15 || r.chord[1] !== 0.85 ? T('c_width', { a: P(r.chord[0]), b: P(r.chord[1]) }) : ''); };
  const rg = $(fig, 'input'); rg.max = R.length - 1;
  const p = picker(f, R.map((r) => [r.m2, r.m3]), 1, T('chart_help'), (i) => pick(i)), pick = (i) => { const r = R[i]; p.show(i); rg.value = i;
    core.replaceChildren(...r.seg.map(([a, b, k0, k1]) => { if (k0 !== k1) { g0.setAttribute('stop-opacity', k0 / 60); g1.setAttribute('stop-opacity', k1 / 60); } return pg(a, b, ...r.chord, { fill: k0 === k1 ? DARK : 'url(#turbofan-core)', 'fill-opacity': k0 === k1 ? 0.25 + k0 / 80 : 1 }); }));
    out.replaceChildren(h('b', {}, T('read_b', { i: i + 1, n: R.length })), say(r) + T('read_v', { a: r.m2.toFixed(1), b: r.m3.toFixed(1) })); rg.setAttribute('aria-valuetext', out.textContent); };
  rg.addEventListener('input', () => pick(+rg.value)); pick(0);
}]]);
