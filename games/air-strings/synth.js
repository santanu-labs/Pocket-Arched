// Air Strings — the instruments, computed one note at a time from how a string really moves. No recordings.
// Every partial has its own pitch (stiffness), its own loss, and two directions of swing a hair apart in pitch, so a note
// slowly breathes. On sitar, veena and tanpura the flat bridge ("jawari") keeps feeding the upper partials: they bloom and
// slide down through the note while it rings.
// t60: seconds to fade at middle C · low: how much longer low notes ring · loss: how much sooner upper partials go
// pos: where the finger plucks · soft: roundness of the finger · B: stiffness · beat: cents between the two swings
export const INSTRUMENTS = {
  sitar: { t60: 13, low: 0.45, loss: 0.030, pos: 0.13, soft: 26, B: 0.00006, beat: 1.5, n: 46, jaw: 3.4, from: 21, slide: 1.5, wide: 4.2, nail: 0.10, body: [[210, 1.5, 0.9], [420, 1.8, 0.7], [1150, 1.4, 0.5]] },
  veena: { t60: 15, low: 0.5, loss: 0.045, pos: 0.2, soft: 15, B: 0.00005, beat: 1.1, n: 38, jaw: 1.9, from: 13, slide: 2.2, wide: 3.4, nail: 0.05, body: [[140, 1.4, 1.2], [300, 1.6, 1.0], [720, 1.6, 0.5]] },
  santoor: { t60: 9.5, low: 0.4, loss: 0.040, pos: 0.09, soft: 30, B: 0.00035, beat: 2.4, n: 34, jaw: 0, nail: 0.30, course: 2.6, body: [[330, 1.6, 0.7], [900, 1.5, 0.6], [2300, 1.3, 0.5]] },
  harp: { t60: 10, low: 0.55, loss: 0.085, pos: 0.36, soft: 9, B: 0.00003, beat: 0.9, n: 26, jaw: 0, nail: 0.03, body: [[180, 1.4, 0.8], [360, 1.6, 0.6]] },
  guitar: { t60: 10.5, low: 0.45, loss: 0.050, pos: 0.17, soft: 20, B: 0.00012, beat: 1.4, n: 36, jaw: 0, nail: 0.09, octave: 0.34, body: [[105, 1.6, 1.0], [205, 1.7, 1.1], [410, 1.6, 0.5]] },
  bells: { t60: 13, low: 0.3, loss: 0, beat: 1.8, nail: 0.02, bars: [[1, 1, 1], [2.756, 0.34, 0.52], [5.404, 0.13, 0.28], [8.933, 0.05, 0.14], [0.5, 0.10, 1.1]] },
  tanpura: { t60: 16, low: 0.4, loss: 0.022, pos: 0.4, soft: 12, B: 0.00003, beat: 1.0, n: 44, jaw: 5.2, from: 24, slide: 2.4, wide: 4.6, nail: 0, body: [[160, 1.4, 0.9], [480, 1.6, 0.7]] },
};
export const hz = m => 440 * 2 ** ((m - 69) / 12);
const cl = (v, a, b) => Math.min(b, Math.max(a, v));

export function render(name, midi, rate = 44100) {
  const I = INSTRUMENTS[name], f0 = hz(midi), t60 = I.t60 * (261.6 / f0) ** (I.low * (f0 > 261 ? 0.6 : 1)), secs = cl(t60 * 0.72, 3, 10.5), N = Math.round(secs * rate), L = new Float32Array(N), R = new Float32Array(N), H = 128, top = Math.min(rate * 0.44, 15500);
  let seed = midi * 977 + name.length * 31; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const body = f => { let g = 0.55; for (const [c, q, a] of I.body || []) g += a / (1 + (Math.log2(f / c) * q * 1.6) ** 2); return g; };
  const list = [];                                                       // [frequency, loudness, fade time, order]
  if (I.bars) for (const [r, a, d] of I.bars) list.push([f0 * r, a, t60 * d, 0]);
  else for (const [mul, vol] of I.octave ? [[1, 1], [2.0015, I.octave]] : [[1, 1]]) for (let n = 1; n <= I.n; n++) {
    const f = f0 * mul * n * Math.sqrt(1 + I.B * n * n) / Math.sqrt(1 + I.B); if (f > top) break;
    list.push([f, vol * (Math.abs(Math.sin(n * Math.PI * I.pos)) + 0.05) / n ** 0.92 * Math.exp(-((n / I.soft) ** 1.3)) * Math.exp(-((f / 6800) ** 2)) * body(f), t60 / (1 + I.loss * (n - 1) ** 1.25 * (f0 / 261.6) ** 0.35), n]);
  }
  const cents = c => 2 ** (c / 1200);
  for (const [f, a, d, n] of list) {
    const k = 6.908 / (d * rate), det = I.beat * (0.7 + 0.6 * rnd()), strings = I.course ? [-I.course, 0.4, I.course * 0.9] : [0];
    for (const c0 of strings) for (const side of [-1, 1]) {              // the two swings, one more to the left, one more to the right
      const w = 2 * Math.PI * f * cents(c0 + side * det * 0.5) / rate, cr = Math.cos(w), sr = Math.sin(w), hi = Math.exp(-((f / 5200) ** 2)), fade = k * (side < 0 ? 0.86 : 1.16), gl = (side < 0 ? 1 : 0.42) / strings.length, gr = (side < 0 ? 0.42 : 1) / strings.length; let ph = side < 0 ? 0 : 0.35 * rnd(), x = Math.sin(ph), y = Math.cos(ph), e0 = 0;
      for (let i = 0; i < N; i += H) {
        const t = (i + H) / rate; let e1 = a * Math.exp(-fade * (i + H));
        if (I.jaw && n > 1) { const c = 3 + (I.from - 3) * Math.exp(-t / I.slide), z = (n - c) / I.wide; e1 = e1 * (1 + I.jaw * Math.exp(-z * z) * hi) + (a > 0 ? 0.05 * I.jaw * hi / Math.sqrt(n) * Math.exp(-z * z) * Math.exp(-3.2 * t / d) * (1 - Math.exp(-t * 14)) : 0); }
        if (i === 0) e0 = e1; const m = Math.min(H, N - i), de = (e1 - e0) / H; let e = e0;
        for (let j = 0; j < m; j++) { const s = x * e, q = x * cr + y * sr; y = y * cr - x * sr; x = q; e += de; L[i + j] += s * gl; R[i + j] += s * gr; } e0 = e1; if (e1 < 1e-6) break;
      }
    }
  }
  if (I.nail) { const m = Math.round(rate * 0.03); let a = 0, b = 0; for (let i = 0; i < m; i++) { const v = (rnd() * 2 - 1) * Math.exp(-i / (rate * 0.0035)) * I.nail * 2.2; a += (v - a) * 0.45; b += (a - b) * 0.08; L[i] += a - b; R[i] += (a - b) * 0.9; } }
  // the same loudness for every note, a 1.5 ms start (no click), and a gentle end
  let s = 0; const m = Math.min(N, Math.round(rate * 0.6)); for (let i = 0; i < m; i++) s += L[i] * L[i] + R[i] * R[i]; let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const g = Math.min(0.17 / Math.sqrt(s / m / 2), 0.92 / pk), up = rate * 0.0015, end = rate * Math.min(1.6, secs * 0.25);
  for (let i = 0; i < N; i++) { const e = g * Math.min(1, i / up) * (i > N - end ? ((N - i) / end) ** 1.5 : 1); L[i] *= e; R[i] *= e; } return [L, R];
}
// The room, and the thin sympathetic strings under the played ones: they answer only to notes of the scale.
export function room(notes, rate = 44100, secs = 4.2) {
  const N = Math.round(secs * rate), out = [new Float32Array(N), new Float32Array(N)]; let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const [c, o] of out.entries()) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = i / rate, k = 0.55 * Math.exp(-t * 1.3) + 0.06; a += (rnd() * 2 - 1 - a) * k; b += (a - b) * 0.012; o[i] = (a - b) * Math.exp(-t * 2.3) * Math.min(1, t * 60) * 0.55; } for (const [t, g] of [[0.013, 0.5], [0.021, 0.4], [0.034, 0.32], [0.049, 0.22]]) o[Math.round((t + c * 0.004) * rate)] += g; }
  for (const m of notes) for (const [h, v] of [[1, 1], [2, 0.5], [3, 0.3]]) for (const [c, o] of out.entries()) { const w = 2 * Math.PI * hz(m) * h * 2 ** ((rnd() - 0.5) * 2 / 1200) / rate, cr = Math.cos(w), sr = Math.sin(w), p = rnd() * 6.28; let x = Math.sin(p), y = Math.cos(p); const g = 0.0075 * v / Math.sqrt(notes.length / 10), d = Math.exp(-6.908 / (secs * 1.05 * rate) * h ** 0.5); let e = g; void c; for (let i = 0; i < N; i++) { const q = x * cr + y * sr; y = y * cr - x * sr; x = q; e *= d; o[i] += x * e * Math.min(1, i / 2200); } }
  for (const o of out) for (let i = 1, end = rate * 0.5; i < end; i++) o[N - i] *= i / end; return out;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => { const m = e.data, r = m.room ? room(m.room, m.rate) : render(m.name, m.midi, m.rate); postMessage({ id: m.id, L: r[0], R: r[1] }, [r[0].buffer, r[1].buffer]); };
