/* The strips of the pit wall: what each one shows, its limits and what is said about it. No page, no 3D.
   A strip: { key, name, unit, pages, on: names of its data columns (its mark beside real cars hangs on them), lines: [{ name, short, get(q), from: a column of an extra file, dec, cls, own }], lo, hi, ticks, step, zero, low: one of the low strips, wt: its share of the height, limits: [{ at, text }], right: short words at the right, say: a line in the strip, warn: the part of it in amber, notes: [text] for the enlarged strip }.
   get reads a state of the lap (lapcharts.js); from reads the columns of lap_systems / lap_temperatures, which have one value for every row of the lap. own: known for the first car only.
   Words and sources of the extra columns come from their files. A strip whose columns are missing is not made. */
import { shareOf, known, spanOf, apart, text, gapTicks } from './lappit_sums.js';
export const PAGES = [['drive', 'Drive'], ['engine', 'Engine'], ['car', 'Car'], ['all', 'All']];
export const STATUS = ['A calculated lap.', "It's driven at my engine's target power.", "It's driven at my engine's target power."];
export const RUNS = '';
export const testOf = () => ({ full: '', long: '', brief: '' });
export const STEERING = '';
/* the gap, for someone who has never watched Formula One */
export const POLE = "The pole lap is the fastest lap of qualifying, hence it starts the race from the front. The gap is how many seconds I'm behind it (plus) or ahead of it (minus) at the same spot on the track, and it starts again from 0.0 s in each of the three sectors.", WAS_DRY = 'pole lap was dry';
/* what the gap strip says over its curve, the longest first: [words, in amber]. full: one race over the whole lap */
export const gapSays = (g, full = false) => { const out = g.atMost ? `up to ${g.atMost} s out` : '', at = full ? '0.0 s at the timing line.' : '0.0 s at each sector line.', up = "Up: I'm behind"; return [[`${up}. ${at}${out && ` Pale band: ${out}.`}`, g.limit], [`${up}. ${at}${out && ` Pale band: ${out}.`}`, g.brief], [`${up}.${out && ` Pale band: ${out}.`}`, g.brief], ...[g.brief, ''].map((x) => [`${up}.${out && ` Up${out.slice(2)}.`}`, x]), [`${up}.`, '']]; };
const FILL = '';
/* why the oil line is flat; falls: whether the likely case drops at all on this lap */
export const whyFlat = () => '';
/* where the 9 bar comes from; for any other limit, what the file says */
export const wanted = () => '';
/* the part of the lap's rows (even steps of time) under a limit, with 0.05 of room for rounding */
export const under = (V, at) => { const v = V.filter(known); return v.length ? v.filter((x) => x < at - 0.05).length / v.length : 0; };
/* systems, temps: the two files of the lap that drives, or null. ghosts: [{ k, name, speed(d), span: least and greatest gap in s, most: how far out a gap can be, atMost: the same as it is said, sure: that in words, limit, brief: what the file says about its fit }]. full: the gap runs over the whole lap. found(title start): a strip of lapcharts.js */
export function stripsOf({ systems = null, temps = null, ghosts = [], found, hilly = false, wet = false, full = false }) {
  const S = [], col = (f, c) => (f && f.columns[c]?.some(known) ? { ...(f.channels[c] || {}), span: spanOf(f.columns[c]) } : null), says = (c) => (c ? [c.matters, c.source && `Source: ${c.source}`].filter(Boolean) : []), add = (s) => { if (s.lines.length) S.push(s); }, L = (get, more = {}) => ({ name: '', get, dec: 0, cls: '', ...more });
  const old = (start, more) => { const p = found(start); if (!p) { console.error('pit wall: no strip ' + start); return; } const [name, unit] = p.title.split(', '), lines = p.pair ? p.pair.map(([n, get, cls]) => L(get, { name: n, cls, dec: p.dec || 0, own: !!p.own })) : [L(p.get, { cls: p.cls || '', dec: p.dec || 0, own: !!p.own })]; add({ name, unit: unit || '', lo: p.lo, hi: p.hi, ticks: p.ticks, step: p.step, zero: p.zero, wt: 1, notes: [p.note, hilly && p.hilly].filter(Boolean), ...more, lines }); };
  const mine = 'My car model on my line, with my target engine.';
  add({ key: 'speed', name: 'Speed', unit: 'km/h', pages: 'drive engine car all', on: ['speed_kmh'], wt: 1.9, lo: 80, hi: 330, notes: [mine, ...ghosts.map((g) => `${g.name}: a line through the mean speeds of each 20 m.`)], lines: [L((q) => q.v), ...ghosts.map((g) => L((q) => g.speed(q.d), { ghost: g.k, name: g.name, cls: 'g-' + g.k }))] });
  add({ key: 'rpm', name: 'Engine speed', unit: 'rpm', small: 'axis in 1,000 rpm', pages: 'drive engine all', on: ['engine_speed_rpm'], wt: 1.1, lo: 14000, hi: 19000, per: 1000, notes: ['From the speed and the gear.'], lines: [L((q) => q.r, { round: 10 })] });
  old('Gear', { key: 'gear', pages: 'drive all', on: ['gear'], wt: 0.82, notes: [] });
  old('Throttle', { key: 'throttle', pages: 'drive all', on: ['throttle_0_to_1'], wt: 0.82, notes: [mine] }); old('Brake, %', { key: 'brake', pages: 'drive all', on: ['brake_0_to_1'], wt: 0.82, notes: [mine] });
  /* the gaps: one strip, or one each when one line would press the other flat */
  const gapOf = (gs) => { const one = gs.length === 1; add({ key: 'gap' + (one && ghosts.length > 1 ? '_' + gs[0].k : ''), gap: true, name: one ? `Gap to ${gs[0].name}` : 'Gap to my car', brief: one ? `Gap to ${gs[0].name.replace(' now', '')}` : '', unit: 's', tiny: one && gs[0].k === 'pole' ? 'Gap to pole lap' : '', pages: 'drive all', on: ['gap_m'], wt: 1.75, zero: true, ticks: gapTicks(spanOf(gs.flatMap((g) => g.span || []))), sectors: gs[0].sectors, near: Math.max(...gs.map((g) => g.most)), says: one ? gapSays(gs[0], full) : [["Up: I'm behind.", '']], aside: wet ? WAS_DRY : '', notes: gs.flatMap((g) => [...(g.k === 'pole' ? [POLE, RUNS + ' The pole lap was dry, so in damp and rain the gap has the weather in it too.'] : []), g.sure, g.fit, 'Race the full lap lets the gap run on over all three sectors. S1, S2 and S3 stay the gaps of one sector each.'].filter(Boolean)), lines: gs.map((g) => L(null, { ghost: g.k, name: one ? '' : g.name, cls: 'g-' + g.k, gap: g })) }); };
  if (ghosts.length) { if (apart(ghosts.map((g) => g.span))) for (const g of ghosts) gapOf([g]); else gapOf(ghosts); }

  const fuel = col(systems, 'fuel_used_pct_of_lap'); if (fuel) add({ key: 'fuel', name: 'Fuel used', unit: '% of this lap', pages: 'engine all', on: ['fuel_used_pct_of_lap'], wt: 0.95, lo: 0, hi: 100, ticks: [0, 50, 100], notes: says(fuel), lines: [L(null, { from: 'fuel_used_pct_of_lap', hold: true, own: true })] });
  const press = col(systems, 'fuel_pressure_bar'); if (press) add({ key: 'fuelp', name: 'Fuel pressure', unit: 'bar', pages: 'engine all', on: ['fuel_pressure_bar'], low: true, lo: 40, hi: 60, ticks: [40, 60], limits: [], notes: says(press), lines: [L(null, { from: 'fuel_pressure_bar', dec: 1, own: true })] });

  old('Forwards', { key: 'forwards', pages: 'car all', on: ['forward_g'], wt: 1.1 }); old('Sideways', { key: 'sideways', pages: 'car all', on: ['sideways_g'], wt: 1.1 }); old('Downforce', { key: 'downforce', pages: 'car all', on: ['downforce_N'] });
  if (!hilly) { const wheels = found('Front wheels')?.note; old('Front wheels', { key: 'front', pages: 'car all', on: ['load_front_left_N', 'load_front_right_N'] }); old('Rear wheels', { key: 'rear', pages: 'car all', on: ['load_rear_left_N', 'load_rear_right_N'], notes: wheels ? [wheels] : [] }); }
  old('Braking force', { key: 'braking', pages: 'car all', on: ['brake_front_N', 'brake_rear_N'] });
  const disc = col(systems, 'brake_disc_front_C'); if (disc) add({ key: 'disc', name: 'Front brake disc', unit: '°C', pages: 'car all', on: ['brake_disc_front_C'], wt: 1, /* the range of real discs in the file comes from newer cars and is not for 2005: neither it nor the sentence and the line that name it are read */ notes: ['I calculate the whole disc as one mass.', disc.source && `Source: ${disc.source}`].filter(Boolean), lines: [L(null, { from: 'brake_disc_front_C', own: true })] });
  if (hilly) { old('Height', { key: 'height', brief: 'Height', pages: 'car all', on: ['height_m'], notes: ['From map heights.'] }); }
  return S;
}
export const pageOf = (S, page) => { const l = S.filter((s) => s.pages.split(' ').includes(page)); return page === 'drive' || page === 'all' ? l : l.map((s) => (s.key === 'speed' ? { ...s, wt: 1.4 } : s)); };
/* on a phone the gap comes right after the speed */
export const phoneOrder = (l) => { const g = l.filter((s) => s.gap); return g.length && l[0].key === 'speed' ? [l[0], ...g, ...l.slice(1).filter((s) => !s.gap)] : l; };
