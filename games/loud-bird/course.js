// Loud Bird — turns the letters in config.js, or a seed, into islands, bridges and things to look out for.
export const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const KIND = { b: 'burr', h: 'high', s: 'bob', c: 'cat', m: 'shroom' };

export class Course {
  constructor() { this.segs = []; this.things = []; this.x = -2.5; this.y = 0; this.lastGap = 0; this.end = Infinity; this.id = 0; }
  note(x, y) { this.things.push({ id: ++this.id, k: 'note', x, y }); }
  add(words) {
    for (const w of words.trim().split(/\s+/)) {
      const [, k, num, rest] = w.match(/^([a-z^])(-?[\d.]+)(.*)$/), n = +num;
      if (k === '^') { this.y = Math.max(-0.9, Math.min(2.6, this.y + n)); continue; }
      if (k === 'g') { this.gap = n; this.gapX = this.x; this.gapY = this.y; this.x += n; continue; }
      const seg = { id: ++this.id, k: k === 'r' ? 'bridge' : k === 'l' ? 'lift' : 'isle', x: this.x, w: n, y: this.y };
      if (this.gap) {                                                   // notes trace the jump that gets you there
        const top = Math.max(this.lastY ?? 0, seg.y), prev = this.segs[this.segs.length - 1], far = this.gap > 2.2, bounce = this.things.some(t => t.k === 'shroom' && prev && t.x > prev.x && t.x < prev.x + prev.w);
        if (k === 'i' && prev?.k !== 'lift' && !bounce) for (let i = 1; i <= (far ? 3 : 2); i++) { const f = i / (far ? 4 : 3); this.note(this.gapX + this.gap * f, top + 1.15 + Math.sin(f * Math.PI) * (far ? 0.55 : 0.4)); }
        this.gap = 0;
      }
      if (k === 'r') { seg.planks = []; const c = Math.round(n / 0.62); for (let i = 0; i < c; i++) seg.planks.push({ x: this.x + (i + 0.5) * n / c, w: n / c, t: 0, down: false }); this.note(this.x + n * 0.35, this.y + 0.75); this.note(this.x + n * 0.7, this.y + 0.75); }
      if (k === 'l') { seg.range = 1.15; seg.period = 4.6; seg.phase = this.segs.length * 1.7; seg.base = this.y; }
      const mine = [...rest.matchAll(/([a-z])([\d.]+)/g)];
      for (const [, c, off] of mine) {
        const t = { id: ++this.id, k: KIND[c], x: this.x + +off, y: seg.y }; if (c === 's') { t.period = 3.3; t.phase = this.things.length * 1.3; } if (c === 'c') t.dist = 0;
        this.things.push(t); if (c === 'b') this.note(t.x, seg.y + 1.75); if (c === 'c') { this.note(t.x - 0.7, seg.y + 0.65); this.note(t.x + 0.7, seg.y + 0.65); } if (c === 'm') { this.note(t.x + 0.5, seg.y + 3); this.note(t.x + 1.3, seg.y + 3.3); }
      }
      if (k === 'i' && n >= 5 && !mine.length && this.segs.length) this.note(this.x + n * 0.55, this.y + 0.65);
      this.segs.push(seg); this.x += n; this.lastY = seg.y;
    }
    return this;
  }
  finish() { const s = this.segs[this.segs.length - 1]; this.end = s.x + s.w - 2.2; this.things.push({ id: ++this.id, k: 'nest', x: this.end + 0.35, y: s.y }); this.notes = this.things.filter(t => t.k === 'note').length; return this; }
}

// one stretch of a random course; hard runs from 0 to 1
export function stretch(r, hard) {
  const f = (a, b) => (a + r() * (b - a)).toFixed(1), step = () => (r() < 0.5 ? `^${f(-0.5, 0.5)} ` : ''), gap = () => `g${f(1.2 + hard * 0.4, 1.8 + hard * 0.9)} `;
  const all = [
    [0, () => step() + gap() + `i${f(4, 6)}`], [0, () => step() + gap() + 'i7b3.6'], [0.05, () => step() + `g${f(2.4, 3.2 + hard * 1.1)} i${f(5, 6.5)}`],
    [0.12, () => gap() + 'i8.6c4.4'], [0.15, () => `r${f(4.5, 5.5 + hard * 3)} i5`], [0.22, () => step() + gap() + 'i8.5s4.6'], [0.3, () => gap() + 'i6.6m5 ^1.8 g1.7 i6 ^-1.3'],
    [0.34, () => gap() + 'i8.5h3.4h5'], [0.4, () => 'g1.3 l2.6 g1.3 ^0.4 i6'], [0.5, () => step() + gap() + 'i9.5b3.2s7'], [0.55, () => gap() + 'i9b3.2h6.4'], [0.65, () => `r${f(5, 7)} i7b4`], [0.7, () => 'g1.3 l2.4 g1.3 l2.4 g1.3 i7.5b4'],
  ].filter(a => a[0] <= hard);
  return all[Math.floor(Math.pow(r(), 0.8) * all.length)][1]();
}
export function level(def) { return new Course().add(def.w).finish(); }
export function seeded(seed, metres, from = 0.1, to = 0.7) { const c = new Course(), r = random(seed); c.add('i8'); let last = ''; while (c.x < metres) { let s = stretch(r, from + (to - from) * c.x / metres); if (s.replace(/[\d.^ -]/g, '') === last) s = stretch(r, 0.6); last = s.replace(/[\d.^ -]/g, ''); c.add(s); } return c.add('g1.5 i8').finish(); }
export function endless(seed) {
  const c = new Course(), r = random(seed); c.add('i8'); let heart = 90;
  c.grow = x => { while (c.x < x + 45) { c.add(stretch(r, Math.min(1, c.x / 260))); if (c.x > heart) { heart += 130; const s = c.segs[c.segs.length - 1]; c.things.push({ id: ++c.id, k: 'heart', x: s.x + s.w - 0.8, y: s.y + 0.7 }); } } c.segs = c.segs.filter(s => s.x + s.w > x - 16); c.things = c.things.filter(t => t.x > x - 16); };
  c.grow(0); return c;
}
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
