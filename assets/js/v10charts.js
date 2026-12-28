// Charts on the V10 package pages (28 Dec 2026). Plain SVG from the page's own data block; see lab.js for the frame and reader.
import { guard, nf, frame, line, dot, reader, ticks } from './lab.js';

/* ---------- valve on its air spring: the simulation's ten speeds, two panels. Every mark is a point of the record;
   a point that is not step-converged is an open mark and its number is not printed; no line passes through it. ---------- */
guard('fig-airspring', async (fig) => {
  const D = JSON.parse(document.getElementById('airspring-data').textContent), hosts = fig.querySelectorAll('.plot');
  const rpm = D.rpm, x0 = rpm[0], x1 = rpm[rpm.length - 1], sp = (r) => nf(r, r % 1 ? 1 : 0);
  const panels = [[hosts[0], D.force, 'Least cam contact force, N', 'N', 0], [hosts[1], D.seat, 'Seating speed, m/s', 'm/s', 2]];
  const draw = () => { for (const [host, S, yl, unit, dec] of panels) {
    const top = Math.max(...S.inlet.concat(S.exhaust).map((q) => q[0])), step = ticks(0, top, 4)[1], y1 = Math.ceil(top / step - 1e-9) * step, yt = []; for (let v = 0; v <= y1 + step / 2; v += step) yt.push(+v.toFixed(6));
    const f = frame(host, { w: 560, h: 340, mr: 26, x: [x0, x1], y: [0, y1], xt: ticks(x0, x1, 5).filter((t) => t >= x0 && t <= x1), yt, yf: (v) => nf(v, dec ? 1 : 0), xl: 'Engine speed, rpm', yl, label: `${yl.split(',')[0]} of the inlet and exhaust valves against engine speed, ten simulated speeds` });
    [['inlet', 1], ['exhaust', 2]].forEach(([key, slot]) => { let run = [];
      const flush = () => { if (run.length > 1) line(f, run, slot).classList.remove('draw'); run = []; };
      S[key].forEach((q, i) => { if (q[1]) run.push([rpm[i], q[0]]); else flush(); }); flush();
      S[key].forEach((q, i) => { const c = dot(f, [rpm[i], q[0]], slot, q[1] ? 4 : 5); if (!q[1]) { c.style.fill = 'var(--panel)'; c.style.stroke = 'var(--c)'; c.style.strokeWidth = '2'; } }); });
    const stops = rpm.map((r, i) => ({ x: r, y: S.inlet[i][0], head: `${sp(r)} rpm`, marks: [[r, S.inlet[i][0]], [r, S.exhaust[i][0]]],
      rows: [['inlet', 1], ['exhaust', 2]].map(([key, slot]) => ({ slot, text: S[key][i][1] ? `${nf(S[key][i][0], dec)} ${unit}` : 'not step-converged', sub: key })) }));
    reader(f, stops); } };
  draw();
  new ResizeObserver(() => { const w = hosts[0].clientWidth; if (w && Math.abs(w - (draw.w || w)) > 40) draw(); draw.w = w; }).observe(hosts[0]);
});
