// Monsoon Drift — the circuit: one closed ribbon through a seaside town, a river, tea hills, a tunnel and a forest,
// and the land it lies in. No graphics here.
const POINTS = [   // x, z, height, road width
  [-160, 0, 2, 13], [-50, 0, 2, 13], [70, 3, 2, 13], [165, 6, 2, 12.5], [240, -28, 1.8, 12.5], [286, -98, 0.6, 13.5], [300, -180, 0.15, 14], [282, -262, 2.4, 13], [216, -318, 9, 12.5], [130, -306, 15.5, 12.5],
  [72, -246, 21, 13], [6, -212, 25.5, 13], [-46, -262, 29.5, 13], [-14, -346, 34, 13], [-40, -424, 38.5, 13], [-122, -446, 41.5, 12.5], [-204, -410, 41, 12.5], [-262, -340, 37, 12.5], [-300, -258, 31, 12.5],
  [-338, -178, 23.5, 12.5], [-322, -96, 15.5, 12.5], [-372, -26, 8.5, 13], [-342, 46, 4, 13], [-258, 44, 2.3, 13],
];
export const STEP = 2, WATER = 0.42;
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const fbm = (x, z) => vn(x, z) * 0.5 + vn(x * 2.1 + 5, z * 2.1) * 0.27 + vn(x * 4.3, z * 4.3 + 9) * 0.15 + vn(x * 8.9 + 3, z * 8.9) * 0.08;

export function buildTrack() {
  const P = POINTS, n = P.length, raw = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]]; for (let k = 0; k < 60; k++) { const t = k / 60, t2 = t * t, t3 = t2 * t; raw.push(a.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  const L = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = L[raw.length], N = Math.round(len / STEP), T = { n: N, len, ds: len / N }; for (const k of ['x', 'z', 'y', 'w', 'h', 'k', 'bank', 'pitch']) T[k] = new Float32Array(N);
  for (let i = 0, j = 0; i < N; i++) { const s = i * len / N; while (L[j + 1] < s) j++; const f = (s - L[j]) / (L[j + 1] - L[j]), a = raw[j], b = raw[(j + 1) % raw.length]; T.x[i] = a[0] + (b[0] - a[0]) * f; T.z[i] = a[1] + (b[1] - a[1]) * f; T.y[i] = a[2] + (b[2] - a[2]) * f; T.w[i] = a[3] + (b[3] - a[3]) * f; }
  const at = i => (i % N + N) % N, smooth = (A, r, times) => { for (let q = 0; q < times; q++) { const B = Float32Array.from(A); for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += B[at(i + k)]; A[i] = s / (2 * r + 1); } } };
  smooth(T.x, 3, 2); smooth(T.z, 3, 2); smooth(T.y, 8, 3);
  for (let i = 0; i < N; i++) T.h[i] = Math.atan2(T.x[at(i + 1)] - T.x[at(i - 1)], T.z[at(i + 1)] - T.z[at(i - 1)]);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); for (let i = 0; i < N; i++) { T.k[i] = -wrap(T.h[at(i + 1)] - T.h[at(i - 1)]) / (2 * T.ds); T.pitch[i] = (T.y[at(i + 1)] - T.y[at(i - 1)]) / (2 * T.ds); }      // k > 0 bends right
  smooth(T.k, 3, 2); for (let i = 0; i < N; i++) T.bank[i] = cl(T.k[i] * 3.2, -0.085, 0.085) * (T.y[i] < 3 ? 0.25 : 1); smooth(T.bank, 8, 2);
  T.at = at; const near = (x, z) => { let b = 0, d = 1e9; for (let i = 0; i < N; i++) { const q = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (q < d) { d = q; b = i; } } return b; };
  // where things are along the lap, as sample numbers
  T.line = near(-62, 0); T.zones = { town: [near(-190, 14), near(205, -8)], ford: [near(292, -120), near(296, -226)], tea: [near(240, -302), near(-165, -434)], tunnel: [near(-196, -414), near(-284, -298)], forest: [near(-300, -258), near(-300, 50)] };
  T.inside = (i, z, pad = 0) => { const [a, b] = T.zones[z], q = at(i - a + pad), l = at(b - a); return q <= l + 2 * pad; };
  // nearest place on the road, looking only around where you were
  T.find = (x, z, hint, out = {}) => {
    let b = at(Math.round(hint)), d = 1e12; for (let k = -14; k <= 14; k++) { const i = at(Math.round(hint) + k), q = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (q < d) { d = q; b = i; } }
    const hx = Math.sin(T.h[b]), hz = Math.cos(T.h[b]), dx = x - T.x[b], dz = z - T.z[b], f = cl((dx * hx + dz * hz) / T.ds, -1, 1), j = at(b + (f < 0 ? -1 : 1)), g = Math.abs(f), m = A => A[b] + (A[j] - A[b]) * g; const h = T.h[b] + wrap(T.h[j] - T.h[b]) * g;
    const rx = -Math.cos(h), rz = Math.sin(h); out.s = b + f; out.d = (x - m(T.x)) * rx + (z - m(T.z)) * rz; out.h = h; out.w = m(T.w); out.k = m(T.k); out.bank = m(T.bank); out.pitch = m(T.pitch); out.y = m(T.y) - out.d * Math.tan(out.bank); return out;
  };
  T.place = (s, d) => { const i = at(Math.floor(s)), j = at(i + 1), f = s - Math.floor(s), h = T.h[i] + wrap(T.h[j] - T.h[i]) * f, y = T.y[i] + (T.y[j] - T.y[i]) * f, b = T.bank[i]; return { x: T.x[i] + (T.x[j] - T.x[i]) * f - Math.cos(h) * d, z: T.z[i] + (T.z[j] - T.z[i]) * f + Math.sin(h) * d, y: y - d * Math.tan(b), h }; };
  return T;
}

// ---------- the land ----------
const X0 = -640, Z0 = -760, SIZE = 1200, CELL = 5;
export function buildLand(T) {
  const M = SIZE / CELL + 1, H = new Float32Array(M * M), R = new Float32Array(M * M), I = new Int16Array(M * M);
  const base = (x, z) => {                                              // sea to the south and east, hills to the north
    const coast = 62 + Math.sin(x * 0.013) * 16 + (fbm(x * 0.02, 3) - 0.5) * 26, inland = Math.min(coast - z, 395 - x + (fbm(7, z * 0.02) - 0.5) * 40), hill = sm(20, 330, -z - 20) * 46 * (0.55 + 0.9 * fbm(x * 0.0062 + 4, z * 0.0062)) * sm(360, 180, x) + sm(-300, -520, x) * 34 * fbm(x * 0.008, z * 0.008) + sm(-420, -640, z) * 60 * fbm(x * 0.007 + 2, z * 0.007);
    return inland < 0 ? Math.max(-9, inland * 0.16 - 0.4) : Math.min(2.2, inland * 0.09) + hill + (fbm(x * 0.03, z * 0.03) - 0.5) * 5 * sm(20, 120, inland);
  };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = X0 + i * CELL, z = Z0 + j * CELL; let d0 = 1e9, k0 = 0, sw = 0, sy = 0;
    for (let q = 0; q < T.n; q += 3) { const d = (T.x[q] - x) ** 2 + (T.z[q] - z) ** 2; if (d < d0) { d0 = d; k0 = q; } if (d < 14400) { const w = 1 / (d * d + 40); sw += w; sy += w * T.y[q]; } }
    const d = Math.sqrt(d0), id = j * M + i, b = base(x, z); let h = b; if (sw) { const road = sy / sw; h = road + (b - road) * sm(13, 78, d) + (fbm(x * 0.05, z * 0.05) - 0.45) * 5 * sm(12, 30, d) * sm(3, 14, road); }
    const q = T.at(k0), river = Math.abs(z + 178 + Math.sin(x * 0.02) * 10); if (x > 150) h = Math.min(h, -0.7 + Math.max(0, river - 22) * 0.32 + sm(250, 150, x) * 30);          // the river the road crosses
    if (T.inside(q, 'tunnel') && d < 46) { const e = Math.min(T.at(q - T.zones.tunnel[0]), T.at(T.zones.tunnel[1] - q)) * T.ds; h = Math.max(h, T.y[q] + sm(0, 9, e) * (12.5 - d * 0.12)); }
    H[id] = h; R[id] = d; I[id] = q;
  }
  const at = (x, z) => { const u = cl((x - X0) / CELL, 0, M - 1.001), v = cl((z - Z0) / CELL, 0, M - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = j * M + i; return (H[a] * (1 - f) + H[a + 1] * f) * (1 - g) + (H[a + M] * (1 - f) + H[a + M + 1] * f) * g; };
  const dist = (x, z) => { const i = Math.round(cl((x - X0) / CELL, 0, M - 1)), j = Math.round(cl((z - Z0) / CELL, 0, M - 1)); return R[j * M + i]; };
  return { M, CELL, X0, Z0, H, R, I, at, dist };
}
