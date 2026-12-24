// Timber — wood, made from maths: grain textures, the carved board, table planks, and bevelled block geometry.
import * as THREE from '/vendor/three.min.js';
import { N, CELL_H } from './config.js';

// ---------- noise ----------
const P = new Float32Array(65536);
{ let s = 1234567; for (let i = 0; i < P.length; i++) { s = (s * 1664525 + 1013904223) | 0; P[i] = (s >>> 8) / 16777216; } }
const at = (x, y) => P[((x & 255) + (y & 255) * 256)];
export function noise(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Side grain: rings seen along the log, bent by slow noise, with fibres and pores on top.
export function grain({ l, d, f, w }, size = 256, seed = 0, knots = 1) {
  const c = mk(size), g = c.getContext('2d'), im = g.createImageData(size, size), a = hex(l), b = hex(d), D = im.data;
  const kn = [];
  for (let i = 0; i < knots; i++) kn.push([at(seed + i, 7) * 0.8 + 0.1, at(seed + i, 9) * 0.8 + 0.1, 0.03 + at(seed + i, 11) * 0.03]);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const u = x / size, v = y / size;
    let bend = (noise(u * 2.2 + seed, v * 1.1 + seed * 3) - 0.5) * w * 0.34 + (noise(u * 6 + seed, v * 2.5) - 0.5) * w * 0.07, dark = 0;
    for (const [kx, ky, r] of kn) {                       // the grain flows around a knot
      const dx = u - kx, dy = (v - ky) * 0.55, q = Math.hypot(dx, dy);
      bend += Math.sign(dx || 1) * r * 0.9 * Math.exp(-q * q / (r * r * 5)) * -1;
      dark += Math.exp(-q * q / (r * r * 0.32)) * 0.85;
    }
    const ring = (u + bend) * f, s = ring - Math.floor(ring);
    let k = 0.12 + 0.62 * s * s * s * (s > 0.93 ? (1 - s) / 0.07 : 1);
    k += (noise(u * size * 0.42, v * 5 + seed) - 0.5) * 0.24 + (noise(u * 3 + seed * 2, v * 3) - 0.5) * 0.28;
    if (noise(u * size * 0.5 + 40, v * size * 0.07 + seed) > 0.86) k += 0.2;
    k = Math.min(1.12, Math.max(-0.1, k + dark));
    for (let j = 0; j < 3; j++) D[i + j] = a[j] + (b[j] - a[j]) * k;
    D[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}
export function tex(canvas, { srgb = true, aniso = 8, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function blockMaterial(spec, i) {
  const c = grain(spec, 256, 11 + i * 17, 1), map = tex(c);
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: tex(c, { srgb: false }), bumpScale: 1.1, roughness: 0.56, clearcoat: 0.35, clearcoatRoughness: 0.38, envMapIntensity: 0.75 });
}

// A box with rounded edges; several versions, each showing another part of the plank.
export function blockGeometry(k = 0, w = 0.95, h = CELL_H, d = 0.95, r = 0.085) {
  const s = 3, g = new THREE.BoxGeometry(1, 1, 1, 2 * s + 1, 2 * s + 1, 2 * s + 1), p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv;
  const H = [w / 2, h / 2, d / 2], v = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const raw = [p.getX(i), p.getY(i), p.getZ(i)], q = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const step = Math.round((raw[a] + 0.5) * (2 * s + 1)), side = step <= s ? -1 : 1, m = step <= s ? (s - step) / s : (step - s - 1) / s;
      q[a] = side * (H[a] - r); n[a] = side * Math.tan(m * Math.PI / 4);
    }
    const L = Math.hypot(...n);
    for (let a = 0; a < 3; a++) v[a] = q[a] + n[a] / L * r;
    p.setXYZ(i, ...v); nr.setXYZ(i, n[0] / L, n[1] / L, n[2] / L);
    // project the plank straight onto the block, so grain runs on over the edges
    const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i));
    let U = v[0], V = v[2];
    if (ax > ay && ax > az) { U = v[1] + H[0]; } else if (az > ay) { V = v[1] + H[2]; }
    const sc = 0.42, ox = 0.27 + 0.46 * at(k, 3), oy = 0.27 + 0.46 * at(k, 5);
    k & 1 ? uv.setXY(i, ox + U * sc, oy + V * sc) : uv.setXY(i, ox - U * sc, oy - V * sc);
  }
  return g;
}

// The playing surface: 81 shallow pockets, every other 3x3 box a shade darker, a deeper groove between boxes.
export function boardTexture() {
  const S = 1152, q = S / N, base = grain({ l: '#c39763', d: '#94653a', f: 9, w: 0.8 }, 512, 71, 0);
  const c = mk(S), g = c.getContext('2d'), b = mk(S), h = b.getContext('2d');
  g.drawImage(base, 0, 0, S, S); h.fillStyle = '#b8b8b8'; h.fillRect(0, 0, S, S);
  for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) {
    const x = k * q + 5, y = r * q + 5, w = q - 10, alt = (Math.floor(r / 3) + Math.floor(k / 3)) & 1;
    g.save(); g.beginPath(); g.roundRect(x, y, w, w, 15); g.clip();
    g.fillStyle = alt ? 'rgba(52,26,8,.50)' : 'rgba(60,32,12,.27)'; g.fillRect(x, y, w, w);
    g.shadowColor = 'rgba(20,8,0,.75)'; g.shadowBlur = 15; g.shadowOffsetX = 3; g.shadowOffsetY = 8;
    g.lineWidth = 12; g.strokeStyle = 'rgba(20,8,0,.6)'; g.beginPath(); g.roundRect(x - 6, y - 6, w + 12, w + 12, 20); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,226,180,.30)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 13, y + w + 1.5); g.lineTo(x + w - 13, y + w + 1.5); g.stroke();
    h.fillStyle = '#6a6a6a'; h.beginPath(); h.roundRect(x, y, w, w, 15); h.fill();
  }
  for (const k of [3, 6]) for (const v of [0, 1]) {
    const line = (o, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); v ? (g.moveTo(k * q + o, 0), g.lineTo(k * q + o, S)) : (g.moveTo(0, k * q + o), g.lineTo(S, k * q + o)); g.stroke(); };
    line(0, 6, 'rgba(34,15,3,.85)'); line(4, 2, 'rgba(255,224,176,.35)');
    h.fillStyle = '#222'; v ? h.fillRect(k * q - 3, 0, 6, S) : h.fillRect(0, k * q - 3, S, 6);
  }
  return { map: tex(c, { aniso: 16 }), bump: tex(b, { srgb: false }) };
}

// Weathered table planks, running away from the player.
export function tableTexture() {
  const S = 1024, c = mk(S), g = c.getContext('2d'), b = mk(S / 2), h = b.getContext('2d'), n = 5, w = S / n;
  h.fillStyle = '#999'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) {
    const t = grain({ l: ['#8d6036', '#80552f', '#97693d', '#784f2b', '#885a32'][i], d: ['#4d321e', '#452c19', '#543721', '#40291a', '#4a301c'][i], f: 5, w: 1.5 }, 384, 100 + i * 31, i % 2 ? 2 : 1);
    g.drawImage(t, i * w, 0, w, S);
    h.globalAlpha = 0.55; h.drawImage(t, i * w / 2, 0, w / 2, S / 2); h.globalAlpha = 1;
    const e = g.createLinearGradient(i * w, 0, i * w + w, 0);
    e.addColorStop(0, 'rgba(12,5,0,.95)'); e.addColorStop(0.018, 'rgba(12,5,0,.55)'); e.addColorStop(0.04, 'rgba(255,220,170,.10)'); e.addColorStop(0.1, 'rgba(0,0,0,0)'); e.addColorStop(0.96, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(12,5,0,.6)');
    g.fillStyle = e; g.fillRect(i * w, 0, w, S);
    h.fillStyle = '#000'; h.fillRect(i * w / 2 - 1, 0, 3, S / 2);
  }
  return { map: tex(c, { repeat: [1, 1], aniso: 16 }), bump: tex(b, { srgb: false, repeat: [1, 1] }) };
}
