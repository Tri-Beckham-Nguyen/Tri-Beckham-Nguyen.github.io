/* Surface against buried magnets. Numbers copied from sim/s1/s1_verdict.json and s1_final.json (lines in HANDOVER.md). */
import { calm, json, near, nf, press } from './study.js';
import { bars, brush, fit, loop, words } from './electric_chart.js';
const sec = document.querySelector('#electric-magnet-choice'), $ = (q) => sec.querySelector(q), $$ = (q) => [...sec.querySelectorAll(q)]; await near(sec);
const D = await json('../data/electric/electric_magnet_choice.json'), W = words(D), M = D.motors.map((m, i) => ({ ...m, n: W(['surface', 'buried'][i]), c: ['#4d9bf0', '#b795f3'][i] })), K = D.compare.map((c) => ({ ...c, s: W('say_' + c.key) })); sec.classList.replace('off', 'ready');
let k = 0, t = calm ? 3 : 0; const T = 5;
const cmp = () => { const q = K[k]; bars($('[data-cmp]'), M.map((m, i) => ({ n: m.n, v: q.v[i], t: q.t[i], c: 'ad'[i] })), Math.max(...q.v) * 1.05, 0, -1, q.u); $('[data-say]').textContent = q.s; press($$('[data-k]'), $(`[data-k="${k}"]`)); };
$$('[data-k]').forEach((b) => b.addEventListener('click', () => { k = +b.dataset.k; cmp(); })); cmp();
bars($('[data-volt]'), D.volt.map((v, i) => ({ n: W(['volt_hot_first', 'volt_cold_first', 'volt_hot_changed', 'volt_cold_changed'][i]), v, c: ['', 'b', '', 'a'][i] })), 1100, D.volt_limit, -1, ' V');
const cv = $('canvas');
function draw() { const B = brush(cv); if (!B) return; const { g, w, h } = B, s = Math.min(w * 0.46 / 194.3, h * 0.36 / 194.3) , gap = 26; g.font = '600 15px "Source Sans 3", sans-serif';
  M.forEach((m, i) => { const y = h * (0.27 + 0.47 * i), r = m.od / 2 * s, total = 194.3 * s + gap + 145 * s, x = (w - total) / 2 + 97.15 * s, a = 0.5 * (4.2 / (m.J / 0.0127)) * t * t;
    g.fillStyle = '#1a2028'; g.strokeStyle = m.c; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.strokeStyle = m.c; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 1.57) * r * 0.62, y + Math.sin(a - 1.57) * r * 0.62); g.stroke(); g.fillStyle = '#dfe4e9'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
    const X = x + 97.15 * s + gap, W = m.len * s; g.fillStyle = '#1a2028'; g.lineWidth = 2; g.fillRect(X, y - r, W, 2 * r); g.strokeRect(X, y - r, W, 2 * r); g.fillStyle = '#eef0ee'; g.textAlign = 'center'; g.fillText(m.n, X + W / 2, y - 4); g.fillStyle = '#b4bac1'; g.font = '14px "Source Sans 3", sans-serif'; (W > 84 ? [`${nf(m.od)} × ${nf(m.len)} mm`] : [`${nf(m.od)} ×`, `${nf(m.len)} mm`]).forEach((q, j) => g.fillText(q, X + W / 2, y + 15 + 17 * j)); g.font = '600 15px "Source Sans 3", sans-serif'; }); }
fit(cv, draw); if (!calm) { const L = loop(cv, (dt) => { t += dt / 1000; if (t > T) { t = T; L.set(false); } draw(); }); $('[data-play]').addEventListener('click', () => { t = 0; L.set(true); }); } else $('[data-play]').hidden = true;
