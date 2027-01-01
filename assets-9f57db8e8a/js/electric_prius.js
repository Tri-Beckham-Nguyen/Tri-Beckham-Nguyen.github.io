/* The field program against the measured Prius motor. Numbers: data/electric/studies/electric_prius.json, read from the study's own files. */
import { json, near, nf, press } from './study.js';
import { drag, fit, plot, words } from './electric_chart.js';
const sec = document.querySelector('#electric-prius'), $ = (q) => sec.querySelector(q); await near(sec);
const D = await json('../data/electric/electric_prius.json'), box = $('[data-box]'), W = words(D), R = $('input'); let a = 5, k = 13, P = null, Q = null;
D.amps.forEach((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v + ' A'; b.addEventListener('click', () => { a = i; draw(); }); box.append(b); }); sec.classList.replace('off', 'ready');
const judged = (i, j) => D.measured[i][j] !== null && D.measured[i][j] >= 0.3 * D.peak[i][0], err = (i, j) => (D.own[i][j] / D.measured[i][j] - 1) * 100;
function draw() {
  const A = D.angle, m = D.measured[a], o = D.own[a], at = A[k], top = Math.ceil(D.peak[a][1] * 1.08 / 10) * 10, low = Math.min(0, ...o, ...m.filter((v) => v !== null));
  P = plot($('[data-torque]'), { title: W('axis_torque'), xl: W('axis_angle'), x: [0, 180], xt: [0, 30, 60, 90, 120, 150, 180], y: [low < -1 ? Math.floor(low / 10) * 10 : 0, top], lines: [...D.own.map((v, i) => i === a ? null : { p: A.map((x, j) => [x, v[j]]), thin: true }).filter((l) => l && Math.max(...l.p.map((q) => q[1])) <= top), { p: A.map((x, j) => [x, o[j]]), c: 'a' }], dots: [{ p: A.map((x, j) => [x, m[j]]) }], at, now: [{ y: o[k], c: 'a' }, { y: m[k] }] });
  Q = plot($('[data-err]'), { title: W('axis_error'), x: [0, 180], xt: [0, 60, 120, 180], y: [-12, 12], yt: [-10, -5, 0, 5, 10], bands: [{ y: [-10, 10] }], dots: D.amps.map((_, i) => ({ c: i === a ? 'a' : 'n', r: i === a ? 5 : 2.4, p: A.map((x, j) => [x, judged(i, j) ? err(i, j) : null]) })), at });
  press([...box.children], box.children[a]); R.value = k; $('[data-ang]').textContent = at + '°'; $('[data-m]').textContent = m[k] === null ? W('unreadable') : nf(m[k], 1); $('[data-o]').textContent = nf(o[k], 1);
  $('[data-say]').textContent = W(D.peak[a][2] < 0 ? 'say_low' : 'say_high', { amps: D.amps[a], peak_measured: nf(D.peak[a][0], 1), peak_own: nf(D.peak[a][1], 1), peak_error: nf(Math.abs(D.peak[a][2]), 1) }) + (judged(a, k) ? '' : ' ' + W('not_compared'));
}
const go = (v) => { const n = Math.max(0, Math.min(16, Math.round(v / 10) - 1)); if (n !== k) { k = n; draw(); } };
R.addEventListener('input', () => { k = +R.value; draw(); }); drag($('[data-torque]'), () => P, go); drag($('[data-err]'), () => Q, go); fit($('[data-torque]'), draw);
