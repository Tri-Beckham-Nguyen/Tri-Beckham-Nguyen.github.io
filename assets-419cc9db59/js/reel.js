/* A sequence of pictures shown at a fractional place: the two neighbours are blended. One worker fetches and decodes for every sequence on the page;
   only pictures near the place on show are kept. step() moves towards a goal without ever skipping a picture that is not decoded yet. */
import { ease } from './pace.js';
const KEEP = 26, asked = new Map(); let hand = null, count = 0;
const worker = () => { if (!hand) { hand = new Worker(new URL('./frames_worker.js', import.meta.url)); hand.onmessage = ({ data: { id, bitmap } }) => { const { r, i, era } = asked.get(id); asked.delete(id); r.got(i, era, bitmap); }; } return hand; };
export class Reel {
  constructor({ n, url, canvas, width, wake }) { Object.assign(this, { n, url, c: canvas, width, wake, g: canvas.getContext('2d', { alpha: false }), pic: new Map(), busy: new Set(), era: 0, at: -1, drawn: -1 }); }
  got(i, era, m) { if (era !== this.era) { if (m) m.close(); return; } this.busy.delete(i); if (!m) return; this.pic.set(i, m); if (this.pic.size > KEEP) { const mid = Math.max(0, this.at); for (const k of [...this.pic.keys()].sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid)).slice(0, this.pic.size - KEEP)) { this.pic.get(k).close(); this.pic.delete(k); } } this.wake(); }
  fetchAll() { for (let i = 0; i < this.n; i++) worker().postMessage({ url: this.url(i) }); }
  want(i) { if (i < 0 || i >= this.n || this.pic.has(i) || this.busy.has(i)) return; this.busy.add(i); asked.set(++count, { r: this, i, era: this.era }); worker().postMessage({ id: count, url: this.url(i), w: this.width() }); }
  free() { if (!this.pic.size && !this.busy.size) return; for (const m of this.pic.values()) m.close(); this.pic.clear(); this.busy.clear(); this.era++; this.drawn = -1; }
  ready(v) { return this.pic.has(Math.floor(v)) && (v % 1 < 0.02 || this.pic.has(Math.ceil(v))); }
  near(goal) { this.at = goal; this.want(Math.floor(goal)); this.want(Math.ceil(goal)); for (let k = 1; k < 6; k++) this.want(Math.round(goal) + k); }
  /* returns true while there is more to do and it can be done now */
  step(goal, dt, tau = 55) {
    if (this.at < 0) this.at = goal; let v = tau ? ease(this.at, goal, dt, tau) : goal; if (Math.abs(goal - v) < 0.01) v = goal; const dir = Math.sign(goal - this.at) || 1;
    for (let k = -2; k < 9; k++) this.want(Math.floor(v) + dir * k); this.want(Math.ceil(v));
    if (!this.ready(v)) { let q = -1; const a = this.at; for (let k = Math.ceil(Math.abs(v - a)) + 1; k >= 0 && q < 0; k--) { const i = Math.round(a) + dir * k; if ((i - a) * dir >= 0 && (v - i) * dir >= 0 && this.pic.has(i)) q = i; } v = q < 0 ? this.at : q; }
    this.at = v; if (!this.ready(v)) return false; if (v !== this.drawn) this.draw(v); return v !== goal;
  }
  draw(v) { const i = Math.floor(v), f = v - i, a = this.pic.get(i), { c, g } = this; if (c.width !== a.width) { c.width = a.width; c.height = a.height; } g.globalAlpha = 1; g.drawImage(a, 0, 0); if (f >= 0.02) { g.globalAlpha = f; g.drawImage(this.pic.get(i + 1), 0, 0); } this.drawn = v; }
}
