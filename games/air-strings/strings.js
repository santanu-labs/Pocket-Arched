// Air Strings — the strings and what fingers do to them. No graphics and no sound here, so a test can play it.
// Lengths are CSS pixels; S is the shorter side of the screen, so everything feels the same on every phone.
import { SA, MAX } from './config.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), hyp = Math.hypot;
export class Harp {
  constructor() { this.s = []; this.f = new Map(); this.pull = null; this.id = 1; this.free = false; this.scale = [0, 2, 4, 7, 9]; this.S = 390; this.t = 0; }
  size(W, H) { const kx = W / (this.W || W), ky = H / (this.H || H); this.W = W; this.H = H; this.S = Math.min(W, H); if (kx !== 1 || ky !== 1) for (const q of this.s) { q.ax *= kx; q.bx *= kx; q.ay *= ky; q.by *= ky; } }
  clear() { this.s = []; this.pull = null; for (const f of this.f.values()) { f.grab = null; f.was = new Map(); } }
  add(ax, ay, bx, by, midi) { const q = { id: this.id++, ax, ay, bx, by, midi, amp: 0, at: -99, pos: 0.4, born: this.t, lit: 0, grab: null }; this.s.push(q); return q; }
  // long is low, short is high, and always a note of the mood
  tune(len) { const k = cl(Math.log(cl(len / (this.S * 0.95), 0.14, 1)) / Math.log(0.14)), notes = this.notes(48, 84); return notes[Math.round(k * (notes.length - 1))]; }
  notes(lo, hi) { const o = []; for (let m = lo; m <= hi; m++) if (this.scale.includes(((m - SA) % 12 + 12) % 12)) o.push(m); return o; }
  // n strings laid out to be easy to reach: stacked on a tall screen, side by side on a wide one; box in shares of the screen
  lay(midis, box = [0, 0, 1, 1]) {
    const n = midis.length, { W, H } = this, x0 = box[0] * W, y0 = box[1] * H, w = (box[2] - box[0]) * W, h = (box[3] - box[1]) * H, tall = H > W, half = box[2] - box[0] < 0.9;
    midis.forEach((m, i) => { const k = n > 1 ? i / (n - 1) : 0.5; if (tall || half) { const top = tall ? 0.24 : 0.25, y = y0 + h * ((tall ? 0.76 : 0.82) - (tall ? 0.52 : 0.57) * k), r = w * (0.43 - 0.13 * k), sl = Math.min(18, w * 0.03); void top; this.add(x0 + w / 2 - r, y + sl, x0 + w / 2 + r, y - sl, m); } else { const x = x0 + w * (0.17 + 0.66 * k), r = h * (0.33 - 0.09 * k), y = y0 + h * 0.53; this.add(x - 10, y + r, x + 10, y - r, m); } });
  }
  near(q, x, y) { const dx = q.bx - q.ax, dy = q.by - q.ay, L = hyp(dx, dy) || 1, u = ((x - q.ax) * dx + (y - q.ay) * dy) / (L * L), v = ((x - q.ax) * -dy + (y - q.ay) * dx) / L; return { u, v, L }; }
  // hands: [{ id, x, y (fingertip), px, py (between thumb and finger), pinch }]; returns what happened
  feed(hands, t) {
    const out = [], { S, f: F } = this; this.t = t; const here = new Set();
    for (const h of hands) {
      here.add(h.id); let f = F.get(h.id); if (!f) { f = { id: h.id, x: h.x, y: h.y, t, was: new Map(), pinch: false, grab: null }; F.set(h.id, f); }
      const dt = Math.max(0.004, t - f.t), fresh = dt > 0.22, x0 = f.x, y0 = f.y;
      if (!h.pinch && !f.pinch && !fresh) for (const q of this.s) {      // a fingertip going through a string plucks it
        const a = this.near(q, x0, y0), b = this.near(q, h.x, h.y); let w = f.was.get(q.id); if (!w) f.was.set(q.id, w = { at: -9, off: 9 }); w.off = Math.max(w.off, Math.abs(a.v));
        if (a.v === 0 || Math.sign(a.v) !== Math.sign(b.v)) { const k = Math.abs(a.v) / (Math.abs(a.v) + Math.abs(b.v) || 1), u = a.u + (b.u - a.u) * k, vn = Math.abs(b.v - a.v) / dt / S; if (u > 0.02 && u < 0.98 && vn > 0.14 && t - w.at > 0.07 && w.off > S * 0.012) { out.push(this.hit(q, cl(((vn - 0.1) / 4.2) ** 0.55, 0.16, 1), u, t, h.id, Math.sign(b.v - a.v) || 1)); w.at = t; w.off = 0; } }
      }
      f.x = h.x; f.y = h.y; f.t = t; f.px = h.px; f.py = h.py;
      if (h.pinch && !f.pinch) { f.pinch = true; this.take(f, h, out, t); } else if (!h.pinch && f.pinch) { f.pinch = false; this.drop(f, out, t); }
      if (f.grab) this.drag(f, h, out, t);
    }
    for (const [id, f] of F) if (!here.has(id) && t - f.t > 0.25) { if (f.pinch) { f.pinch = false; this.drop(f, out, t); } F.delete(id); }
    // two pinching hands with nothing in them pull a new string out of the air
    if (this.free) {
      const p = [...F.values()].filter(f => f.pinch && !f.grab && t - f.t < 0.25);
      if (this.pull) { const { a, b, q } = this.pull; if (a.pinch && b.pinch) { q.ax = a.px; q.ay = a.py; q.bx = b.px; q.by = b.py; const m = this.tune(hyp(q.bx - q.ax, q.by - q.ay)); if (m !== q.midi) { q.midi = m; out.push({ type: 'tune', q }); } } }
      else if (p.length > 1 && hyp(p[0].px - p[1].px, p[0].py - p[1].py) > S * 0.1) { const [a, b] = p[0].px < p[1].px ? p : [p[1], p[0]], q = this.add(a.px, a.py, b.px, b.py, this.tune(hyp(a.px - b.px, a.py - b.py))); q.held = true; this.pull = { a, b, q }; out.push({ type: 'make', q }); if (this.s.length > MAX) out.push({ type: 'gone', q: this.s.shift() }); }
    }
    return out;
  }
  tidy(q) { for (const e of ['a', 'b']) { q[e + 'x'] = cl(q[e + 'x'], 12, this.W - 12); q[e + 'y'] = cl(q[e + 'y'], 12, this.H - 12); } }   // both ends stay on the screen
  hit(q, vel, pos, t, by, dir = 1) { q.amp = Math.max(this.swing(q, t) * 0.5, vel); q.at = t; q.pos = cl(pos, 0.04, 0.96); q.dir = dir; return { type: 'pluck', q, vel, pos, by }; }
  // how wide it still swings, 0 to 1
  swing(q, t) { const d = t - q.at; return d < 0 ? 0 : q.amp * (0.45 * Math.exp(-d * 2.6) + 0.55 * Math.exp(-d * (0.42 + (q.midi - 48) * 0.016))); }
  take(f, h, out, t) {
    let best = null, d = this.S * 0.065; for (const q of this.s) { if (q.held || q.grab) continue; const n = this.near(q, h.px, h.py); if (this.free) for (const e of ['a', 'b']) { const r = hyp(q[e + 'x'] - h.px, q[e + 'y'] - h.py); if (r < this.S * 0.075 && r < d + 4) { d = r - 6; best = { q, end: e }; } } if (n.u > 0.1 && n.u < 0.9 && Math.abs(n.v) < d) { d = Math.abs(n.v); best = { q, u: n.u }; } }
    if (best) { f.grab = best; best.q.grab = best.end ? null : { u: best.u, v: 0 }; if (best.end) best.q.held = true; out.push({ type: 'hold', q: best.q, end: !!best.end }); } void t;
  }
  drag(f, h, out, t) {
    const g = f.grab, q = g.q; if (g.end) { q[g.end + 'x'] = h.px; q[g.end + 'y'] = h.py; const m = this.tune(hyp(q.bx - q.ax, q.by - q.ay)); if (m !== q.midi) { q.midi = m; out.push({ type: 'tune', q }); } return; }
    const n = this.near(q, h.px, h.py), lim = this.S * 0.3; q.grab = { u: cl(n.u, 0.08, 0.92), v: cl(n.v, -lim, lim) }; const bend = Math.min(4, (Math.abs(q.grab.v) / n.L) ** 1.2 * 16); out.push({ type: 'bend', q, bend }); if (Math.abs(n.v) > lim * 1.25) { f.grab = null; this.spring(q, out, t, f.id); }
  }
  spring(q, out, t, by) { const g = q.grab; q.grab = null; if (!g) return; const k = Math.abs(g.v) / this.S; if (k > 0.012) out.push(this.hit(q, cl((k * 5.5) ** 0.6, 0.2, 1), g.u, t, by, -Math.sign(g.v))); else out.push({ type: 'bend', q, bend: 0 }); }
  drop(f, out, t) {
    if (this.pull && (this.pull.a === f || this.pull.b === f)) { const q = this.pull.q, o = this.pull.a === f ? this.pull.b : this.pull.a; q.held = false; this.pull = null; if (hyp(q.bx - q.ax, q.by - q.ay) < this.S * 0.09) { this.s = this.s.filter(s => s !== q); out.push({ type: 'gone', q }); } else { this.tidy(q); this.hit(q, 0.55, 0.3, t, f.id); out.push({ type: 'placed', q, vel: 0.55 }); } o.grab = null; o.spent = true; }
    const g = f.grab; f.grab = null; if (!g) return; if (g.end) { g.q.held = false; this.tidy(g.q); this.hit(g.q, 0.5, 0.3, t, f.id); out.push({ type: 'placed', q: g.q, vel: 0.5 }); } else this.spring(g.q, out, t, f.id);
  }
}
