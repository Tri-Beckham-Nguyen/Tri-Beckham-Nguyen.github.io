/* The sums of the pit wall (lappit.js): no page, no 3D, so a plain script can check them (test_pit.mjs).
   A row is a state of the lap as lapcharts.js takes it: { d, t, v, g, r, ... }. A value that is not there is null and leaves a gap. */
export const known = Number.isFinite, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const text = (v, dec = 0) => { if (!known(v)) return ''; const t = Math.abs(v).toFixed(dec), s = dec || Math.abs(v) < 1000 ? t : Number(t).toLocaleString('en-US'); return (+t === 0 || v >= 0 ? '' : '−') + s; };

/* which arrangement: the whole wall on one screen, or one strip under the other with car and map held at the top (not on very low windows) */
export const modeOf = (w, h) => (w >= 1280 && h >= 680 ? 'wide' : 'slim');
export const canAll = (w, h) => w >= 1700 && h >= 860;
/* every length of the whole wall in pixels. w, h: the room it has under the page's header; low: number of low strips and list of the page's strips come later (heights) */
export function wallOf(w, h, all = false, hilly = false, marks = false) {
  const big = w >= 1600 && h >= 780, bar = big ? 48 : 44, side = big ? 16 : 12, col = 16, gap = 8, left = Math.round(w * (big ? 0.3276 : 0.322)), nums = big ? 108 : 92; let view = Math.round(left * 0.507), map = h - 2 * bar - view - nums - 3 * gap; const least = hilly ? 286 : 210; /* height and slope stand beside the map too */ if (map < least) { const x = Math.min(least - map, view - 150); view -= x; map += x; }
  const cols = all ? 2 : 1, right = w - 2 * side - left - col, wide = Math.floor((right - (cols - 1) * col) / cols), name = all ? 128 : big ? 154 : 132, scale = 34, rest = all ? (marks ? 80 : 30) : big ? 124 : 114, band = big && !all ? 40 : 54, axis = 20, credit = 18, strips = h - 2 * bar - band - axis - credit - gap;
  return { big, bar, side, col, gap, left, nums, view, map, cols, right, wide, name, scale, rest, band, axis, credit, strips, plot: wide - name - scale - rest, space: big && !all ? 6 : 4, low: big && !all ? 56 : 48 };
}

/* the least and the greatest of some values */
export const spanOf = (vs) => { let a = Infinity, b = -Infinity; for (const v of vs) if (known(v)) { if (v < a) a = v; if (v > b) b = v; } return a <= b ? [a, b] : null; };
/* the axis: at least from lo to hi, further where the data go further, with a little air, and round marks inside */
export function axisOf(span, { lo = Infinity, hi = -Infinity, ticks = null, air = 0.06 } = {}, most = 4) {
  let a = Math.min(lo, span ? span[0] : Infinity), b = Math.max(hi, span ? span[1] : -Infinity); if (!(a <= b)) { a = 0; b = 1; } if (b - a < 1e-9) { a -= 1; b += 1; }
  const w = b - a; if (span && span[0] < lo + 1e-9) a -= w * air; if (span && span[1] > hi - 1e-9) b += w * air;
  if (ticks) { const t = ticks.filter((v) => v >= a && v <= b); if (t.length > 1) return { a, b, ticks: t }; }
  const raw = (b - a) / Math.max(1, most), p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].find((k) => k * p >= raw - 1e-9) * p, t = []; const fill = (q) => { t.length = 0; for (let v = Math.ceil(a / q - 1e-6) * q; v <= b + q * 1e-6; v += q) t.push(+v.toFixed(6) || 0); }; fill(st); for (const k of [2, 2.5, 4, 5]) if (t.length < 2) { fill(st / k); if (t.length > most + 2) { fill(st); break; } } return { a, b, ticks: t };
}
/* two gaps in one strip, unless one would press the other flat: when the smaller range is under a fifth of the common axis, each gets a strip of its own */
export const apart = (spans, part = 0.2) => { const s = spans.filter(Boolean); if (s.length < 2) return false; const all = Math.max(...s.map((q) => q[1])) - Math.min(...s.map((q) => q[0])); return all > 0 && Math.min(...s.map((q) => q[1] - q[0])) < part * all; };

/* the heights of the strips of a page: the low ones get their fixed height, the rest is shared by weight; whole pixels, together exactly the room there is */
export function heights(list, room, gap, low, least = 40) {
  if (!list.length) return []; const free = Math.max(0, room - gap * (list.length - 1)), nLow = list.filter((p) => p.low).length, sum = list.reduce((s, p) => s + (p.low ? 0 : p.wt || 1), 0), l = sum ? Math.min(low, free / list.length) : free / list.length, plus = list.reduce((s, p) => s + (p.low ? p.plus || 0 : 0), 0), rest = free - nLow * l - plus;
  const h = list.map((p) => Math.floor(p.low ? l + (p.plus || 0) : rest * (p.wt || 1) / sum)); let left = Math.floor(free) - h.reduce((a, b) => a + b, 0); for (let i = 0; left > 0; i = (i + 1) % h.length, left--) h[i]++; return h.map((x) => Math.max(least, x));
}
/* a line through the rows; of the rows on one pixel column the lowest and the highest are kept, so a short peak never gets lost. breaks: places where the line starts anew (the sector lines of a gap) */
export function pathOf(D, V, X, Y, { step = false, end = null, breaks = [] } = {}) {
  let o = '', was = null, held = null; const put = (x, v) => { const y = Y(v).toFixed(1); o += was === null ? `M${x.toFixed(1)} ${y}` : step ? `H${x.toFixed(1)}V${y}` : `L${x.toFixed(1)} ${y}`; was = v; };
  const flush = () => { if (!held) return; const [p, q] = held.lo[0] <= held.hi[0] ? [held.lo, held.hi] : [held.hi, held.lo]; put(p[1], p[2]); if (q[0] !== p[0]) put(q[1], q[2]); held = null; };
  for (let i = 0; i < D.length; i++) { const v = V[i], x = X(D[i]); if (i && breaks.some((b) => D[i - 1] < b && b <= D[i])) { flush(); was = null; } if (!known(v)) { flush(); was = null; continue; } if (step) { if (v !== was) put(x, v); continue; }
    if (held && x - held.x > 0.8) flush(); if (!held) held = { x, lo: [i, x, v], hi: [i, x, v] }; else { if (v < held.lo[2]) held.lo = [i, x, v]; if (v > held.hi[2]) held.hi = [i, x, v]; } } flush(); if (step && was !== null && end !== null) o += `H${X(end).toFixed(1)}`; return o;
}
/* a column that has one value for every row of the lap, read at a moment. hold: it does not run back to its start over the last step (fuel used) */
export const atRow = (A, u, hold = false) => { const N = A.length; u = ((u % N) + N) % N; const i = Math.min(N - 1, Math.floor(u + 1e-6)), f = clamp(u - i, 0, 1), j = (i + 1) % N, a = A[i], b = A[j]; if (f < 1e-3 || (hold && !j)) return a ?? null; if (f > 0.999) return b ?? null; return known(a) && known(b) ? a + (b - a) * f : null; };

/* corner names over the strips: one row up where a name would cover the one before; null where no row is free */
export function rowsOfNames(C, X, width, x0, x1, rows, here = null, gap = 6) { const put = []; const at = new Map(), order = here ? [here, ...C.filter((c) => c !== here)] : C; for (const c of order) { const w = width(c), x = clamp((X(c.from) + X(c.to)) / 2, x0 + w / 2, Math.max(x0 + w / 2, x1 - w / 2)); let r = 0; while (r < rows && put.some((p) => p.r === r && Math.abs(p.x - x) < (p.w + w) / 2 + gap)) r++; if (r < rows) { put.push({ r, x, w }); at.set(c, { r, x }); } else at.set(c, null); } return at; }
/* the corner a place lies in, or the last one before it */
export const cornerAt = (C, d) => { const c = C.find((q) => d >= q.from && d <= q.to); if (c) return { c, inside: true }; const l = C.filter((q) => q.to < d).sort((a, b) => b.to - a.to)[0] || [...C].sort((a, b) => b.to - a.to)[0]; return { c: l || null, inside: false }; };
/* the corner before and the corner after a place */
export const stepCorner = (C, d, dir) => { const P = C.map((c) => c.d).sort((a, b) => a - b); return dir > 0 ? P.find((x) => x > d + 2) ?? P[0] : P.findLast((x) => x < d - 2) ?? P[P.length - 1]; };

/* the small map: turned so that it stands largest in the room it has. pts: [x east, y north]. Gives the points on the page and how it was turned */
export function mapOf(pts, w, h, side, top) { let best = null; for (let a = 0; a < 360; a += 5) { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < pts.length; i += 6) { const x = pts[i][0] * c - pts[i][1] * s, y = pts[i][0] * s + pts[i][1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const k = Math.min(Math.max(20, w - side) / (x1 - x0), Math.max(20, h - top) / (y1 - y0)); if (!best || k > best.k * 1.001) best = { k, c, s, mx: (x0 + x1) / 2, my: (y0 + y1) / 2, a }; } const { k, c, s, mx, my } = best; return { turned: best.a, k, P: pts.map(([x, y]) => [w / 2 + (x * c - y * s - mx) * k, h / 2 - (x * s + y * c - my) * k]) }; }
/* names beside the map's line: never on it, never on each other; null where no place is free. boxes: what is already there */
export function besideLine(P, list, w, h, boxes = []) { const put = boxes.slice(), out = new Map(), n = P.length; for (const t of list) { const [x, y] = P[t.i], a = P[(t.i - 4 + n) % n], b = P[(t.i + 4) % n], n0 = Math.atan2(b[0] - a[0], a[1] - b[1]) + 0; let hit = null; for (const r of [13, 19, 26, 35, 46, 58]) { for (let k = 0; k < 16 && !hit; k++) { const an = n0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8, cx = x + Math.cos(an) * (r + t.w / 2), cy = y + Math.sin(an) * (r + 6), B = [cx - t.w / 2 - 3, cy - 8, cx + t.w / 2 + 3, cy + 8]; if (B[0] < 2 || B[2] > w - 2 || B[1] < 2 || B[3] > h - 2) continue; if (put.some((q) => B[0] < q[2] && B[2] > q[0] && B[1] < q[3] && B[3] > q[1]) || P.some((p) => p[0] > B[0] - 4 && p[0] < B[2] + 4 && p[1] > B[1] - 4 && p[1] < B[3] + 4)) continue; hit = { x: cx, y: cy, B, line: r > 26 ? [x + Math.cos(an) * 6, y + Math.sin(an) * 6, x + Math.cos(an) * (r - 2), y + Math.sin(an) * (r + 6 - 9)] : null }; } if (hit) break; } if (hit) put.push(hit.B); out.set(t, hit); } return out; }

/* the pole lap's speed as a line: through the middles of its steps, closed over the start */
export const middles = (E, V, LEN) => { const m = V.map((_, i) => (E[i] + E[i + 1]) / 2), D = [m[m.length - 1] - LEN, ...m, m[0] + LEN], U = [V[V.length - 1], ...V, V[0]]; return (d) => { let a = 0, b = D.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (D[c] <= d) a = c; else b = c; } return U[a] + (U[b] - U[a]) * clamp((d - D[a]) / (D[b] - D[a]), 0, 1); }; };
/* of the file's words on how well the real lap fits: every sentence that names a limit of mine */
const limits = (fit) => (fit || '').split(/(?<=[.%]\.|[a-z]\.)\s+/).filter((s) => /my limit/.test(s)); export const limitOf = (fit) => limits(fit).join(' ');
/* the same, short; '' when a sentence is built another way, so that none gets lost unseen */
export const limitBrief = (fit) => { const l = limits(fit).map((s) => { const m = /(\d[\d.]* %)[^;]*?\b(?:too )?(short|long)[^;]*; my limit was (\d[\d.]* %)/.exec(s); return m && `${/length/i.test(s) ? 'length' : 'time'} ${m[1]} ${m[2]}, limit ${m[3]}`; }); return l.length && l.every(Boolean) ? l.join('; ').replace(/^./, (c) => c.toUpperCase()) + '.' : ''; };
/* marks of an axis for a gap in s, never finer than the one decimal it is said with */
export const gapTicks = (span, most = 4) => { if (!span) return null; const a = Math.min(0, span[0]), b = Math.max(0, span[1]), q = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((k) => (b - a) / k <= most) || 100, t = []; for (let n = Math.ceil(a / q - 1); n <= b / q + 1; n++) t.push(+(n * q).toFixed(1) || 0); return t; };

/* how each graph stands beside a real car (graphs_table_public.json of the V10 lead): { laps, engine, rows: [{ graph, channels, result: "met" | "not met" | null, on: { v10, spa: { state, line, source } }, name, note }], strips: { channel: { v10, spa: { line, source } } } }.
   state: one of these; [its word on the strip, its words in the list]. A graph can hold several rows; its one short line then stands in strips */
export const STATES = { fits: ['fits', 'Fits'], 'too high': ['too high', 'Too high'], 'too low': ['too low', 'Too low'], 'too slow': ['too slow', 'Too slow'], partly: ['partly', 'Fits partly'], off: ['off', 'Too high in places, too low in others'], 'my own input': ['input', 'My own input'], 'no public data': ['no data', 'No public data'], 'nothing to compare': ['no check', 'Nothing to compare'], 'not judged': ['no limit', 'Not judged'], 'dry only': ['dry only', 'Dry lap only'], 'not compared': ['no check', 'Not compared'] };
/* what must never reach the page: how long a lap takes, a mass, a claim that it is validated, a long dash; and a line that is not whole */
const NEVER = /\u2014|validated|lap\s+time|\bseconds?\b|\d\s?s\b|\bkg\b|\bmass\b|66\s?%/i, said = (t) => typeof t === 'string' && !!t.trim() && plain(t) && !NEVER.test(t), FREE = ['no public data', 'nothing to compare', 'not compared'];
export const realOf = (f, { test = false } = {}, say = () => {}) => { if (!f || !Array.isArray(f.rows)) return null; if (f.test && !test) { say('graphs_table_public.json: a test file, left out'); return null; } const rows = [], broken = new Set(); let whole = true; const good = (o) => o && STATES[o.state] && said(o.line) && (o.source ? said(o.source) : FREE.includes(o.state));
  for (const q of f.rows) { const on = Object.values(q?.on || {}), ok = q && said(q.graph) && Array.isArray(q.channels) && ['met', 'not met', null].includes(q.result) && on.length && on.every(good) && (q.result !== 'met' || on.some((o) => o.state === 'fits')) && (q.result !== 'not met' || on.some((o) => /^(too|partly|off)/.test(o.state))) && (!q.note || said(q.note)) && (!q.result || said(q.name)); if (ok) { rows.push(q); continue; } whole = false; for (const c of q?.channels || []) broken.add(c); say('graphs_table_public.json: a line does not fit: ' + JSON.stringify(q)?.slice(0, 300)); }
  const j = rows.filter((q) => q.result); return { rows, broken, strips: f.strips || {}, engine: f.engine, count: whole && j.length ? { met: j.filter((q) => q.result === 'met').length, of: j.length } : null }; };
/* a number keeps its unit on the same line */
export const tied = (t) => t.replace(/(\d) (?=(?:%|°C|km\/h|rpm|kN|kPa|bar|g)(?![\w/]))/g, '$1\u00a0').replace(/(papers?|EVER) (?=\d)/g, '$1\u00a0');
/* one state for a strip from its rows: an input stays an input, whatever else fits; "fits" only when all of it fits */
export const stateOf = (rows) => { const all = rows.map((o) => o.state), has = (s) => all.includes(s), j = all.filter((s) => ['fits', 'too high', 'too low', 'partly', 'off'].includes(s)), one = new Set(j); if (has('my own input')) return 'my own input'; if (!j.length) return all.find((s) => s !== 'not judged') || all[0]; return one.size === 1 ? j[0] : has('fits') || has('partly') ? 'partly' : 'off'; };
export const markOf = (f, channels, track) => { if (!f || channels.some((c) => f.broken.has(c))) return null; const rows = f.rows.filter((q) => q.on[track] && q.channels.some((c) => channels.includes(c))).map((q) => q.on[track]); if (!rows.length) return null; const s = channels.map((c) => f.strips[c]?.[track]).find((o) => o && said(o.line) && said(o.source)), state = stateOf(rows), main = rows.filter((o) => o.state !== 'not judged' && (rows.length < 2 || state === 'no public data' || o.state !== 'no public data')); return { state, line: s ? s.line : main.map((o) => o.line).join(' '), source: s ? s.source : [...new Set(main.map((o) => o.source).filter(Boolean))].join('; ') }; };
/* a share as it is said: whole per cent, "under 1" for less */
export const shareOf = (x) => (x * 100 < 1 ? 'under 1' : String(Math.round(x * 100)));
/* words that hold a power, a torque or a lap's time are not shown */
export const plain = (t) => !/\bk\s?W\b|\bhp\b|\bPS\b|\bN\s?m\b|\b67[1]\b|lap\s+time/i.test(t);
export const dayOf = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); return m ? `${+m[3]} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m[2] - 1]} ${m[1]}` : d; };
