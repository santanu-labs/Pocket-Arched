// Sky Ace — the shape of the land. One height function, used both to build the terrain and to
// tell the flight model where the ground is. Heights are in metres; the sea is at 0.

// 2D simplex noise (after Stefan Gustavson), seeded.
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const perm = new Uint8Array(512);
(function seed(s) {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
})(20261223);

export function noise(x, y) {
  const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s);
  const t = (i + j) * G2, x0 = x - i + t, y0 = y - j + t;
  const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let n = 0, tt;
  tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { const g = GRAD[perm[ii + perm[jj]] & 7]; tt *= tt; n += tt * tt * (g[0] * x0 + g[1] * y0); }
  tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { const g = GRAD[perm[ii + i1 + perm[jj + j1]] & 7]; tt *= tt; n += tt * tt * (g[0] * x1 + g[1] * y1); }
  tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { const g = GRAD[perm[ii + 1 + perm[jj + 1]] & 7]; tt *= tt; n += tt * tt * (g[0] * x2 + g[1] * y2); }
  return 70 * n;   // about −1..1
}

function fbm(x, y, oct) {
  let a = 1, f = 1, s = 0, w = 0;
  for (let o = 0; o < oct; o++) { s += a * noise(x * f, y * f); w += a; a *= 0.5; f *= 2.03; }
  return s / w;
}

// Sharp ridges: each octave is weighted by the one before, so peaks get detail and valleys stay smooth.
function ridged(x, y, oct) {
  let a = 1, f = 1, s = 0, w = 0, prev = 1;
  for (let o = 0; o < oct; o++) {
    let n = 1 - Math.abs(noise(x * f, y * f));
    n *= n;
    s += n * a * prev; w += a;
    prev = Math.min(1, n * 1.6);
    a *= 0.5; f *= 2.1;
  }
  return s / w;
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Land, coast and sea from a slow continent field; mountain ranges with ridges and valleys on top.
export function heightAt(x, z) {
  const wx = x + 2200 * noise(x * 0.00007 + 11.3, z * 0.00007 - 4.1);
  const wz = z + 2200 * noise(x * 0.00007 - 7.9, z * 0.00007 + 2.6);
  const cont = fbm(wx * 0.000032 + 0.37, wz * 0.000032 - 0.21, 4);
  const land = smooth(-0.12, 0.25, cont);
  const range = smooth(-0.22, 0.42, cont + 0.3 * noise(wx * 0.00006, wz * 0.00006));
  // broad main ridges with wide valleys between them, and smaller ridges down their flanks
  const r1 = 1 - Math.abs(noise(wx * 0.000072 + 5.2, wz * 0.000072 - 1.7));
  const r2 = ridged(wx * 0.00023, wz * 0.00023, 4);
  const mountains = range * (Math.pow(r1, 2.4) * 2250 + Math.pow(r1, 1.2) * r2 * 950);
  const hills = fbm(wx * 0.00055, wz * 0.00055, 4) * 140 * land;
  const base = cont * 1100 + 120;
  const detail = fbm(x * 0.0042, z * 0.0042, 2) * 10 * land;
  const crag = mountains > 260 ? (ridged(x * 0.00125, z * 0.00125, 3) - 0.35) * Math.min(1, (mountains - 260) / 900) * 330 : 0;
  return base + mountains + hills + detail + crag;
}

// What an aircraft can hit: the land, or the sea surface.
export const groundAt = (x, z) => Math.max(0, heightAt(x, z));
