// Timber — the friends asleep in the wood. Each is modelled from painted, carved-looking parts, facing the player (+z).
import * as THREE from '/vendor/three.min.js';
import { Sculpt, PAINT, ball } from './sculpt.js';
import { tex } from './wood.js';
import { SPECIES } from './config.js';

const FINE = ball(30), V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k))).getHexString();
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const big = (S, col, pos, scale, rot) => S.add(FINE, col, pos, rot, scale);

function eyes(S, x, y, z, r, asleep, ring) {
  for (const s of [-1, 1]) {
    if (asleep) { for (let i = -2; i <= 2; i++) S.blob('#1d120c', [s * x + i * r * 0.42, y - (4 - i * i) * r * 0.10, z + r * 0.45 - Math.abs(i) * r * 0.1], [r * 0.3, r * 0.2, r * 0.25]); continue; }
    if (ring) S.ball(ring, [s * x, y, z - r * 0.35], [r * 1.5, r * 1.5, r * 0.8], [0, s * 0.35, 0]);
    S.ball('#15100d', [s * x, y, z], r); S.blob('#ffffff', [s * x + r * 0.3, y + r * 0.4, z + r * 0.78], r * 0.28);
  }
}
const feet = (S, col, x, z, h, r = 0.02) => { for (const s of [-1, 1]) { S.stick(col, [s * x, h, z], [s * x, 0.03, z], r, r, 6); for (const a of [-0.5, 0, 0.5]) S.stick(col, [s * x, 0.025, z], [s * x + Math.sin(a) * 0.13, 0.02, z + Math.cos(a) * 0.13], r * 0.9, r * 0.6, 5); } };

// a feathered wing reaching along +x from the shoulder
function wing(S, base, tip, bar, L = 0.72, w = 0.3) {
  for (let i = 0; i < 7; i++) { const t = i / 6, a = 0.12 + t * 1.25, l = L * (1 - t * 0.42); S.ball(t < 0.65 ? mix(tip, base, t) : base, [Math.cos(a) * l * 0.5, -0.012 * i, -Math.sin(a) * l * 0.5], [l * 0.52, 0.022, w * 0.24], [0, a, 0]); }
  for (let i = 0; i < 5; i++) { const t = i / 4, a = 0.1 + t * 1.2, l = L * 0.62 * (1 - t * 0.3); S.ball(bar || mix(base, '#ffffff', 0.14), [Math.cos(a) * l * 0.45, 0.02, -Math.sin(a) * l * 0.45], [l * 0.46, 0.024, w * 0.24], [0, a, 0]); }
  S.ball(base, [L * 0.2, 0.03, 0], [L * 0.3, 0.05, w * 0.32]);
}
const songbird = o => ({
  body(S) {
    big(S, (x, y, z) => { const k = step(-0.15, 0.25, z * 0.9 - y * 0.75 + 0.05); return mix(o.back, z > 0.35 && y > -0.45 && o.breast ? o.breast : o.belly, k); }, [0, 0.47, 0], [0.31, 0.31, 0.43], [-0.55, 0, 0]);
    S.ball(o.belly, [0, 0.36, 0.06], [0.24, 0.2, 0.28]);
    if (o.breast) big(S, o.breast, [0, 0.53, 0.17], [0.25, 0.25, 0.235]);
    if (o.streak) for (let i = 0; i < 14; i++) S.blob(o.streak, [(i % 5 - 2) * 0.085, 0.36 + Math.floor(i / 5) * 0.09, 0.355 - Math.abs(i % 5 - 2) * 0.03], [0.014, 0.034, 0.012]);
  },
  legs(S) { feet(S, o.leg || '#7a5238', 0.1, 0.05, 0.24); },
  head(S, z) {
    big(S, (x, y, q) => y > (o.capY ?? 0.35) - q * 0.25 ? (o.cap || o.back) : (o.face && q > 0.05 ? o.face : o.back), [0, 0, 0], [0.235, 0.225, 0.235]);
    if (o.cheek) for (const s of [-1, 1]) S.ball(o.cheek, [s * 0.15, -0.055, 0.1], [0.085, 0.08, 0.1]);
    if (o.bib) S.ball(o.bib, [0, -0.135, 0.14], [0.075, 0.075, 0.075]);
    const L = o.beakL || 0.13; S.cone(o.beak || '#5a4a3c', [0, -0.02, 0.21 + L / 2], o.beakR || 0.052, L, [Math.PI / 2, 0, 0], 10);
    eyes(S, 0.135, 0.045, 0.165, 0.043, z);
  },
  wing(S) { wing(S, o.wing || o.back, o.tip || '#3a2b20', o.bar); },
  tail(S) { for (const a of [-0.16, 0, 0.16]) S.ball(o.tip || o.back, [Math.sin(a) * 0.2, 0, -0.2], [0.05, 0.022, (o.tailL || 0.26)], [0, a, 0]); },
  at: { head: [0, 0.83, 0.21], wing: [0.29, 0.62, 0.12], tail: [0, 0.35, -0.32], tilt: -0.25 },
});

const MODEL = {
  sparrow: songbird({ back: '#9a6a40', cap: '#7e4d2b', belly: '#eadcc4', face: '#d9c5a4', cheek: '#f4ead8', bib: '#2b211b', wing: '#8d5c36', bar: '#c08a56', tip: '#4b3222', streak: '#b69a78' }),
  robin: songbird({ back: '#74614e', belly: '#f1e8da', breast: '#e4662c', face: '#e4662c', cap: '#74614e', capY: 0.3, tip: '#4f4237', beak: '#4a3b30' }),
  kingfisher: songbird({ back: '#1583c4', cap: '#0f6dad', belly: '#ee8a3a', breast: '#f0893a', face: '#ee8a3a', cheek: '#fff3e2', capY: 0.05, wing: '#1274b4', bar: '#38c0ea', tip: '#0d568c', beak: '#23211f', beakL: 0.4, beakR: 0.055, tailL: 0.17, leg: '#d9502e' }),
  duck: {
    body(S) {
      big(S, (x, y, z) => z > 0.55 ? '#8a4c2c' : y > 0.35 ? '#a99d8d' : '#dcd4c6', [0, 0.34, -0.05], [0.36, 0.29, 0.52], [-0.12, 0, 0]);
      S.chain(t => t > 0.62 ? '#ffffff' : '#8a4c2c', [[0, 0.44, 0.25], [0, 0.6, 0.35], [0, 0.76, 0.34]], [0.2, 0.15, 0.125], 9);
      for (const a of [-0.3, 0, 0.3]) S.ball('#2b2826', [Math.sin(a) * 0.12, 0.5, -0.55], [0.045, 0.03, 0.12], [0.5, a, 0]);
    },
    legs(S) { for (const s of [-1, 1]) { S.stick('#ee8a2c', [s * 0.14, 0.2, 0.02], [s * 0.14, 0.03, 0.05], 0.03); S.ball('#ee8a2c', [s * 0.14, 0.025, 0.13], [0.09, 0.02, 0.12]); } },
    head(S, z) { big(S, (x, y) => mix('#0f6a48', '#1f9a63', y), [0, 0.04, 0], [0.205, 0.215, 0.235]); S.ball('#f2b52c', [0, -0.02, 0.29], [0.095, 0.035, 0.16], [0.1, 0, 0]).ball('#dd9a1c', [0, -0.055, 0.26], [0.08, 0.025, 0.13]); eyes(S, 0.135, 0.09, 0.135, 0.04, z); },
    wing(S) { wing(S, '#9d8f7d', '#5e5145', '#c9bcaa', 0.8, 0.34); S.ball('#2f66c4', [0.42, 0.035, -0.17], [0.13, 0.02, 0.06], [0, 0.7, 0]); },
    tail(S) { S.ball('#f3efe6', [0, 0, -0.08], [0.13, 0.05, 0.16], [0.35, 0, 0]); },
    at: { head: [0, 0.89, 0.37], wing: [0.35, 0.5, 0.2], tail: [0, 0.4, -0.5], tilt: -0.05 },
  },
  owl: {
    body(S) {
      big(S, (x, y, z) => mix('#7c5b3f', '#e9d7b8', step(0.1, 0.5, z)), [0, 0.47, 0], [0.37, 0.45, 0.33]);
      for (let r = 0; r < 5; r++) for (let i = -2; i <= 2; i++) S.blob('#8d6845', [(i + (r % 2) * 0.5) * 0.1, 0.24 + r * 0.095, 0.318 - Math.abs(i + (r % 2) * 0.5) * 0.028 - Math.abs(r - 2) * 0.016], [0.026, 0.034, 0.014]);
    },
    legs(S) { for (const s of [-1, 1]) for (const a of [-0.5, 0, 0.5]) S.ball('#d9a441', [s * 0.14 + a * 0.09, 0.035, 0.24], [0.028, 0.035, 0.07]); },
    head(S, z) {
      big(S, '#7c5b3f', [0, 0, 0], [0.33, 0.27, 0.29]);
      for (const s of [-1, 1]) { S.ball('#efe0c4', [s * 0.13, 0, 0.17], [0.155, 0.165, 0.12]).cone('#6b4d35', [s * 0.21, 0.27, 0.02], 0.07, 0.2, [0, 0, -s * 0.35], 8); if (!z) S.ball('#f6b62c', [s * 0.13, 0.015, 0.265], [0.092, 0.092, 0.045]); }
      if (z) eyes(S, 0.13, 0.02, 0.255, 0.07, true); else eyes(S, 0.13, 0.015, 0.285, 0.055);
      S.cone('#4a3a2a', [0, -0.07, 0.31], 0.035, 0.1, [2.7, 0, 0], 8);
    },
    wing(S) { wing(S, '#6e5038', '#4b3626', '#a17c56', 0.78, 0.36); },
    tail(S) { S.ball('#5d4430', [0, -0.05, -0.05], [0.13, 0.03, 0.2], [-0.6, 0, 0]); },
    at: { head: [0, 0.98, 0.04], wing: [0.36, 0.7, 0.04], tail: [0, 0.22, -0.26], tilt: 0 },
  },
  bat: {
    body(S) { big(S, (x, y, z) => mix('#4a3a52', '#8a6d7c', step(0.1, 0.7, z)), [0, 0.36, 0], [0.23, 0.3, 0.21]); },
    legs(S) { for (const s of [-1, 1]) S.ball('#2f2537', [s * 0.09, 0.05, 0.08], [0.05, 0.05, 0.08]); },
    head(S, z) {
      big(S, '#54425d', [0, 0, 0], [0.215, 0.2, 0.2]); S.ball('#8a6d7c', [0, -0.05, 0.14], [0.11, 0.085, 0.1]).blob('#2a1c26', [0, -0.02, 0.235], [0.035, 0.026, 0.02]);
      for (const s of [-1, 1]) S.ball('#4a3a52', [s * 0.17, 0.22, -0.02], [0.1, 0.18, 0.045], [0, 0, -s * 0.4]).ball('#c98d9c', [s * 0.17, 0.21, 0.015], [0.065, 0.13, 0.03], [0, 0, -s * 0.4]);
      if (!z) for (const s of [-1, 1]) S.cone('#ffffff', [s * 0.035, -0.115, 0.2], 0.013, 0.045, [Math.PI, 0, 0], 6);
      eyes(S, 0.095, 0.05, 0.165, 0.045, z);
    },
    wing(S, skin = '#5f4468', bone = '#3b2d44') {
      const g = new THREE.BufferGeometry(), F = [[0, 0.12], [0.32, 0.26], [0.86, 0.16], [0.8, -0.1], [0.62, -0.13], [0.52, -0.3], [0.36, -0.2], [0.2, -0.34], [0.08, -0.2], [0, -0.16]], p = [];
      for (let i = 1; i < F.length - 1; i++) for (const q of [F[0], F[i], F[i + 1]]) p.push(q[0], 0, -q[1] * -1);
      const all = [...p]; for (let i = 0; i < p.length; i += 9) all.push(...p.slice(i + 3, i + 6), ...p.slice(i, i + 3), ...p.slice(i + 6, i + 9));
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(all), 3)); g.computeVertexNormals(); S.add(g, skin);
      S.stick(bone, [0, 0, 0.12], [0.32, 0, 0.26], 0.028, 0.02).stick(bone, [0.32, 0, 0.26], [0.86, 0, 0.16], 0.02, 0.008);
      for (const q of [[0.62, -0.13], [0.52, -0.3], [0.2, -0.34]]) S.stick(bone, [0.32, 0, 0.26], [q[0], 0, q[1]], 0.012, 0.006, 5);
    },
    at: { head: [0, 0.73, 0.03], wing: [0.15, 0.48, 0], tilt: 0 },
  },
  squirrel: {
    body(S) {
      big(S, (x, y, z) => mix('#b5582a', '#f6e6cf', step(0.35, 0.65, z)), [0, 0.4, -0.02], [0.27, 0.38, 0.27], [0.1, 0, 0]);
      for (const s of [-1, 1]) { S.ball('#a94f25', [s * 0.21, 0.22, 0.02], [0.13, 0.2, 0.2]).ball('#8f401d', [s * 0.19, 0.05, 0.2], [0.075, 0.05, 0.15]).stick('#a94f25', [s * 0.2, 0.55, 0.12], [s * 0.07, 0.45, 0.31], 0.055, 0.04); }
      S.ball('#8a5a30', [0, 0.45, 0.35], [0.085, 0.1, 0.085]).ball('#5a3a20', [0, 0.53, 0.35], [0.095, 0.045, 0.095]).stick('#4a3020', [0, 0.55, 0.35], [0, 0.61, 0.35], 0.015);
    },
    head(S, z) {
      big(S, '#b5582a', [0, 0, 0], [0.215, 0.2, 0.225]); S.ball('#f6e6cf', [0, -0.07, 0.14], [0.125, 0.09, 0.12]).blob('#2b1a12', [0, -0.025, 0.262], [0.032, 0.024, 0.022]);
      for (const s of [-1, 1]) S.ball('#a94f25', [s * 0.13, 0.2, -0.02], [0.055, 0.12, 0.045], [0, 0, -s * 0.2]).cone('#8f401d', [s * 0.15, 0.34, -0.02], 0.03, 0.12, [0, 0, -s * 0.2], 7);
      eyes(S, 0.13, 0.045, 0.155, 0.046, z);
    },
    tail(S) { S.chain(t => mix('#a14a20', '#d98a4e', t), [[0, 0, 0], [0, 0.22, -0.26], [0, 0.62, -0.32], [0, 0.95, -0.14], [0, 0.94, -0.42]], [0.1, 0.19, 0.24, 0.21, 0.1], 20, [0.8, 1, 1]); },
    at: { head: [0, 0.86, 0.09], tail: [0, 0.14, -0.2] },
  },
  frog: {
    body(S) {
      big(S, (x, y, z) => mix('#5fae3e', '#e9efb4', step(0.15, 0.5, z * 0.6 - y * 0.7)), [0, 0.3, -0.04], [0.36, 0.27, 0.4], [-0.35, 0, 0]);
      for (const s of [-1, 1]) { S.ball('#56a038', [s * 0.32, 0.19, -0.12], [0.13, 0.17, 0.26], [0, s * 0.3, 0]).ball('#4c9132', [s * 0.4, 0.045, 0.1], [0.1, 0.04, 0.17], [0, s * 0.4, 0]).stick('#5fae3e', [s * 0.22, 0.28, 0.24], [s * 0.25, 0.05, 0.34], 0.065, 0.05).ball('#4c9132', [s * 0.25, 0.035, 0.4], [0.085, 0.03, 0.09]); }
      for (const [x, z, r] of [[0.1, -0.2, 0.07], [-0.13, -0.1, 0.06], [0.02, -0.34, 0.05], [0.2, -0.02, 0.045]]) S.ball('#3f7f2b', [x, 0.545 + z * 0.42, z], [r, 0.02, r], [-0.35, 0, 0]);
    },
    head(S, z) {
      big(S, (x, y, q) => mix('#66b843', '#eef3bd', step(0.1, -0.35, y) * step(-0.1, 0.3, q)), [0, 0, 0], [0.33, 0.2, 0.27]);
      for (const s of [-1, 1]) { S.ball('#66b843', [s * 0.17, 0.17, 0.05], 0.115); if (z) for (let i = -2; i <= 2; i++) S.blob('#24421a', [s * 0.17 + i * 0.03, 0.17 - (4 - i * i) * 0.006, 0.165 - Math.abs(i) * 0.006], 0.016); else { S.ball('#f7d84a', [s * 0.175, 0.185, 0.095], 0.088).ball('#17130c', [s * 0.18, 0.19, 0.145], [0.055, 0.045, 0.045]).blob('#ffffff', [s * 0.18 + 0.02, 0.215, 0.183], 0.015); } }
      for (let i = -6; i <= 6; i++) S.blob('#2f5e20', [i * 0.036, -0.05 + i * i * 0.0011, 0.262 - i * i * 0.0021], [0.022, 0.009, 0.012]);
      for (const s of [-1, 1]) S.ball('#f0a08a', [s * 0.24, -0.02, 0.17], [0.04, 0.028, 0.025]);
    },
    at: { head: [0, 0.52, 0.24] },
  },
  hedgehog: {
    body(S) {
      big(S, '#cda77a', [0, 0.27, 0.04], [0.31, 0.24, 0.4]);
      for (let i = 0; i < 230; i++) { const y = 1 - i / 230 * 1.25, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963, x = Math.cos(a) * q, z = Math.sin(a) * q; if (z > 0.62) continue;
        const d = V(x, y * 0.95 + 0.12, z - 0.35).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d));
        S.cone(i % 3 ? '#5d4431' : '#e0c79c', [x * 0.36, 0.3 + y * 0.32, -0.05 + z * 0.42], 0.036, 0.2, [e.x, e.y, e.z], 5); }
      for (const [s, z] of [[-1, 0.27], [1, 0.27], [-1, -0.2], [1, -0.2]]) S.ball('#b98f63', [s * 0.18, 0.05, z], [0.07, 0.05, 0.1]);
    },
    head(S, z) { big(S, '#d9b88c', [0, 0, 0], [0.2, 0.18, 0.2]); S.cone('#d9b88c', [0, -0.03, 0.22], 0.115, 0.26, [Math.PI / 2, 0, 0], 14).ball('#1f1511', [0, -0.03, 0.355], 0.042); for (const s of [-1, 1]) S.ball('#b98f63', [s * 0.155, 0.12, 0], [0.06, 0.07, 0.03]).ball('#efa99a', [s * 0.14, -0.05, 0.15], [0.04, 0.03, 0.03]); eyes(S, 0.095, 0.045, 0.165, 0.04, z); },
    at: { head: [0, 0.31, 0.4] },
  },
  rabbit: {
    body(S) {
      big(S, (x, y, z) => mix('#b39a7e', '#f7efe2', step(0.3, 0.6, z)), [0, 0.35, -0.05], [0.29, 0.34, 0.35], [-0.15, 0, 0]);
      for (const s of [-1, 1]) S.ball('#a98f73', [s * 0.23, 0.22, -0.08], [0.13, 0.2, 0.23]).ball('#f1e6d6', [s * 0.2, 0.05, 0.18], [0.08, 0.05, 0.19]).ball('#c4ad92', [s * 0.09, 0.22, 0.28], [0.06, 0.17, 0.07], [-0.15, 0, 0]);
      S.blob('#ffffff', [0, 0.24, -0.41], [0.12, 0.12, 0.1]);
    },
    head(S, z) {
      big(S, '#b8a084', [0, 0, 0], [0.22, 0.21, 0.23]); S.ball('#f7efe2', [0, -0.07, 0.15], [0.13, 0.09, 0.105]).blob('#e58d8d', [0, -0.025, 0.25], [0.034, 0.024, 0.02]);
      for (const s of [-1, 1]) S.ball('#b39a7e', [s * 0.1, 0.36, -0.05], [0.068, 0.25, 0.045], [-0.15, 0, -s * 0.16]).ball('#eeb4ac', [s * 0.1, 0.35, -0.012], [0.04, 0.19, 0.02], [-0.15, 0, -s * 0.16]);
      if (!z) S.box('#ffffff', [0, -0.13, 0.235], [0.05, 0.05, 0.02]);
      eyes(S, 0.135, 0.045, 0.16, 0.048, z);
    },
    at: { head: [0, 0.76, 0.14] },
  },
  fox: {
    body(S) {
      big(S, (x, y, z) => mix('#dd6a22', '#fbf2e4', step(0.45, 0.75, z)), [0, 0.42, 0], [0.24, 0.38, 0.28], [0.12, 0, 0]);
      for (const s of [-1, 1]) S.ball('#cf5f1c', [s * 0.18, 0.2, -0.04], [0.12, 0.19, 0.2]).stick('#dd6a22', [s * 0.1, 0.42, 0.2], [s * 0.1, 0.16, 0.25], 0.06, 0.05).stick('#3a2620', [s * 0.1, 0.18, 0.25], [s * 0.1, 0.04, 0.26], 0.05, 0.052).ball('#3a2620', [s * 0.1, 0.035, 0.29], [0.058, 0.035, 0.085]).ball('#3a2620', [s * 0.2, 0.04, 0.12], [0.065, 0.04, 0.11]);
    },
    head(S, z) {
      big(S, (x, y, q) => mix('#dd6a22', '#fbf2e4', step(-0.05, -0.35, y - Math.abs(x) * 0.55) * step(0, 0.3, q)), [0, 0, 0], [0.24, 0.2, 0.21]);
      S.cone('#dd6a22', [0, -0.03, 0.25], 0.105, 0.26, [Math.PI / 2, 0, 0], 14).cone('#fbf2e4', [0, -0.06, 0.24], 0.095, 0.25, [Math.PI / 2, 0, 0], 14).ball('#1c1310', [0, -0.03, 0.375], [0.042, 0.036, 0.036]);
      for (const s of [-1, 1]) S.cone('#dd6a22', [s * 0.15, 0.24, -0.02], 0.09, 0.24, [0, 0, -s * 0.22], 10).cone('#3a2620', [s * 0.165, 0.315, -0.02], 0.047, 0.11, [0, 0, -s * 0.22], 10).cone('#fbe3cf', [s * 0.148, 0.215, 0.035], 0.055, 0.15, [-0.1, 0, -s * 0.22], 8);
      eyes(S, 0.112, 0.045, 0.16, 0.042, z);
    },
    tail(S) { S.chain(t => t > 0.74 ? '#fff6ea' : mix('#d5621e', '#e8803a', t), [[0, 0, 0], [0.26, -0.02, -0.12], [0.47, 0.06, 0.08], [0.46, 0.22, 0.3]], [0.07, 0.14, 0.17, 0.05], 18); },
    at: { head: [0, 0.89, 0.1], tail: [0.02, 0.16, -0.22] },
  },
  deer: {
    body(S) {
      big(S, (x, y, z) => mix('#b87843', '#f2e2c8', step(-0.35, -0.7, y)), [0, 0.62, -0.08], [0.21, 0.21, 0.37]);
      S.chain(t => mix('#b87843', '#c48650', t), [[0, 0.68, 0.18], [0, 0.88, 0.3], [0, 1.05, 0.33]], [0.15, 0.105, 0.09], 9);
      for (const s of [-1, 1]) for (const z of [0.17, -0.3]) S.stick('#ad6f3c', [s * 0.12, 0.6, z], [s * 0.12, 0.3, z + (z < 0 ? -0.05 : 0.01)], 0.065, 0.034).stick('#a06535', [s * 0.12, 0.31, z + (z < 0 ? -0.05 : 0.01)], [s * 0.12, 0.06, z], 0.034, 0.028).stick('#33231b', [s * 0.12, 0.07, z], [s * 0.12, 0, z + 0.01], 0.034, 0.04);
      for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, a = 0.35 + (i % 4) * 0.23, z = -0.34 + Math.floor(i / 4) * 0.12; const q = Math.sqrt(1 - ((z + 0.08) / 0.37) ** 2); S.blob('#fff4e2', [s * Math.sin(a) * 0.212 * q, 0.62 + Math.cos(a) * 0.212 * q, z], 0.022); }
      S.ball('#fbf2e2', [0, 0.7, -0.45], [0.055, 0.1, 0.06], [-0.4, 0, 0]);
    },
    head(S, z) {
      big(S, '#c48650', [0, 0, 0], [0.165, 0.155, 0.18]); S.ball('#d9a877', [0, -0.05, 0.16], [0.09, 0.075, 0.13]).ball('#fbf0de', [0, -0.085, 0.14], [0.08, 0.055, 0.12]).ball('#1f1511', [0, -0.025, 0.275], [0.042, 0.032, 0.03]);
      for (const s of [-1, 1]) S.ball('#b87843', [s * 0.21, 0.1, -0.04], [0.14, 0.065, 0.035], [0, -s * 0.25, s * 0.35]).ball('#f3cdb8', [s * 0.21, 0.1, -0.012], [0.095, 0.038, 0.02], [0, -s * 0.25, s * 0.35]);
      eyes(S, 0.108, 0.035, 0.112, 0.045, z);
    },
    at: { head: [0, 1.15, 0.36] }, scale: 0.92,
  },
  // the legendary one: only Peekaboo Safari knows it
  dragon: {
    body(S) {
      big(S, (x, y, z) => mix('#2fa08a', '#ffe3a3', step(0.3, 0.6, z)), [0, 0.46, 0], [0.33, 0.42, 0.33], [0.08, 0, 0]);
      for (let i = 0; i < 5; i++) S.ball('#f5c874', [0, 0.24 + i * 0.11, 0.315 - Math.abs(i - 2) * 0.022], [0.17 - Math.abs(i - 2) * 0.02, 0.018, 0.03]);
      for (const s of [-1, 1]) { S.ball('#2a917d', [s * 0.25, 0.2, 0.05], [0.14, 0.2, 0.2]).ball('#23806e', [s * 0.24, 0.05, 0.22], [0.11, 0.055, 0.16]); for (const a of [-0.06, 0, 0.06]) S.cone('#fff3d6', [s * 0.24 + a, 0.045, 0.385], 0.02, 0.06, [Math.PI / 2, 0, 0], 6); S.stick('#2fa08a', [s * 0.27, 0.6, 0.16], [s * 0.16, 0.47, 0.35], 0.065, 0.05); }
      for (let i = 0; i < 4; i++) S.cone('#ff9d3c', [0, 0.78 - i * 0.16, -0.25 - Math.sin(i * 0.9) * 0.08], 0.055, 0.16, [-0.9 - i * 0.2, 0, 0], 6);
    },
    head(S, z) {
      big(S, '#35ab93', [0, 0.03, 0], [0.29, 0.26, 0.27]); S.ball('#3fb89f', [0, -0.05, 0.22], [0.19, 0.13, 0.17]).ball('#ffe3a3', [0, -0.11, 0.2], [0.165, 0.09, 0.165]);
      for (const s of [-1, 1]) S.blob('#1c6b5c', [s * 0.065, 0.0, 0.375], [0.022, 0.016, 0.014]).cone('#ffe9bf', [s * 0.15, 0.33, -0.05], 0.05, 0.24, [-0.35, 0, -s * 0.25], 9).ball('#2a917d', [s * 0.3, 0.1, -0.05], [0.13, 0.055, 0.03], [0, -s * 0.4, s * 0.5]).ball('#ff9b86', [s * 0.2, -0.04, 0.21], [0.045, 0.03, 0.025]);
      for (let i = 0; i < 3; i++) S.cone('#ff9d3c', [0, 0.3 - i * 0.07, 0.02 - i * 0.12], 0.045, 0.14, [-0.3 - i * 0.55, 0, 0], 6);
      eyes(S, 0.15, 0.09, 0.2, 0.072, z);
    },
    wing(S) { MODEL.bat.wing(S, '#ffb75e', '#2a917d'); },
    tail(S) { S.chain(t => mix('#2fa08a', '#37b59b', t), [[0, 0, 0], [0.22, -0.1, -0.2], [0.52, -0.06, -0.12], [0.62, 0.14, 0.1]], [0.17, 0.12, 0.08, 0.04], 16).cone('#ff9d3c', [0.63, 0.27, 0.13], 0.09, 0.22, [0.2, 0, -0.1], 8); },
    at: { head: [0, 1.03, 0.08], wing: [0.24, 0.66, -0.1], tail: [0, 0.2, -0.22], tilt: -0.1 }, scale: 1.3,
  },
};

// insects: a carved body and painted paper-thin wings
const WING = {
  butterfly: { col: ['#2c1a12', '#f08a24'], draw(g) {
    const wingPath = up => { g.beginPath(); g.moveTo(0, 128); up ? (g.bezierCurveTo(30, 40, 150, -10, 238, 18), g.bezierCurveTo(262, 60, 190, 128, 0, 132)) : (g.bezierCurveTo(120, 112, 215, 140, 196, 200), g.bezierCurveTo(170, 262, 70, 246, 0, 134)); };
    for (const up of [0, 1]) { wingPath(up); g.fillStyle = '#231510'; g.fill(); g.save(); g.clip(); const q = g.createRadialGradient(20, 128, 10, 60, 128, 200); q.addColorStop(0, '#ffc04a'); q.addColorStop(0.6, '#f27f1e'); q.addColorStop(1, '#d6531a'); g.fillStyle = q; g.translate(4, up ? 7 : -5); g.scale(0.87, up ? 0.9 : 0.93); g.translate(4, up ? 6 : 12); wingPath(up); g.fill(); g.strokeStyle = '#231510'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 128); g.quadraticCurveTo(80, up ? 100 - i * 14 : 146 + i * 12, up ? 230 - i * 6 : 200 - i * 30, up ? 20 + i * 24 : 170 + i * 20); g.stroke(); } g.restore();
      g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { g.beginPath(); up ? g.arc(228 - i * 5, 28 + i * 12, 4, 0, 7) : g.arc(192 - i * i * 2.6, 172 + i * 10, 3.6, 0, 7); g.fill(); } } } },
  moth: { col: ['#f2f3e6', '#e9e4d0'], draw(g) {
    const q = g.createLinearGradient(0, 0, 240, 200); q.addColorStop(0, '#d5f2c8'); q.addColorStop(1, '#9ad6b0'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 104); g.bezierCurveTo(40, 30, 150, -4, 244, 30); g.bezierCurveTo(230, 90, 150, 122, 100, 128); g.bezierCurveTo(150, 160, 110, 196, 96, 250); g.bezierCurveTo(76, 262, 74, 236, 66, 206); g.bezierCurveTo(50, 176, 14, 160, 0, 134); g.fill();
    g.strokeStyle = '#8c4a6a'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 104); g.bezierCurveTo(40, 30, 150, -4, 244, 30); g.stroke();
    for (const [x, y, r] of [[134, 58, 13], [70, 156, 11]]) { g.fillStyle = '#f7e08a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#7d3f5c'; g.beginPath(); g.arc(x, y, r * 0.55, 0, 7); g.fill(); } } },
  dragonfly: { col: ['#1b7f9e', '#38c5d8'], draw(g) {
    for (const [y, a, L] of [[96, -0.12, 246], [146, 0.13, 232]]) { g.save(); g.translate(0, y); g.rotate(a); g.fillStyle = '#bfeaf2'; g.beginPath(); g.ellipse(L / 2, 0, L / 2, 25, 0, 0, 7); g.fill(); g.strokeStyle = '#2a6f86'; g.lineWidth = 3; g.stroke(); g.lineWidth = 1.6; for (let i = 1; i < 14; i++) { g.beginPath(); g.moveTo(i * L / 14, -22); g.lineTo(i * L / 14 + 9, 22); g.stroke(); } g.beginPath(); g.moveTo(0, -4); g.lineTo(L, -4); g.stroke(); g.fillStyle = '#123f52'; g.fillRect(L - 44, -21, 22, 8); g.restore(); } } },
};
const wingMats = {};
function wingMat(id) {
  if (!wingMats[id]) { const c = document.createElement('canvas'); c.width = c.height = 256; WING[id].draw(c.getContext('2d')); wingMats[id] = new THREE.MeshStandardMaterial({ map: tex(c, { aniso: 4 }), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, transparent: id === 'dragonfly', opacity: id === 'dragonfly' ? 0.72 : 1, emissive: id === 'moth' ? '#3d5a48' : '#000000' }); }
  return wingMats[id];
}
const WGEO = new THREE.PlaneGeometry(1, 1); WGEO.rotateX(Math.PI / 2); WGEO.translate(0.5, 0, 0);
function insectParts(id) {
  const [d, l] = WING[id].col, S = new Sculpt(), fly = id === 'dragonfly';
  if (fly) S.chain(t => Math.round(t * 13) % 2 ? l : d, [[0, 0, 0.02], [0, 0.01, -0.35], [0, 0, -0.8]], [0.07, 0.042, 0.035], 14); else S.chain(t => Math.round(t * 9) % 2 ? l : d, [[0, 0, 0], [0, -0.02, -0.34]], [0.075, 0.035], 9);
  S.ball(id === 'moth' ? '#fbfbf2' : d, [0, 0.02, 0.09], [0.085, 0.085, 0.12]).ball(d, [0, 0.03, 0.24], 0.075);
  for (const s of [-1, 1]) { S.ball(fly ? '#1ea05c' : '#15100d', [s * 0.05, 0.05, 0.28], fly ? 0.055 : 0.03); if (!fly) { S.stick(id === 'moth' ? '#c99a6a' : d, [s * 0.03, 0.08, 0.28], [s * 0.15, 0.22, 0.44], id === 'moth' ? 0.022 : 0.009, 0.009, 5); if (id !== 'moth') S.blob(d, [s * 0.15, 0.22, 0.44], 0.02); } for (const z of [0.03, 0.1, 0.17]) S.stick(d, [s * 0.05, -0.02, z], [s * 0.13, -0.12, z + 0.03], 0.009, 0.006, 4); }
  return S;
}
function cocoon(S, id) { const c = id === 'moth' ? ['#f0eada', '#d9cfb4'] : id === 'dragonfly' ? ['#7ec3c9', '#4f9da8'] : ['#b7cf6a', '#93b049']; S.chain(t => Math.round(t * 11) % 2 ? c[0] : c[1], [[0, -0.2, 0], [0, 0, 0.03], [0, 0.2, 0]], [0.12, 0.23, 0.13], 11); eyes(S, 0.085, 0.06, 0.205, 0.042, true); S.ball('#f0a08a', [0.14, -0.01, 0.19], [0.03, 0.02, 0.02]).ball('#f0a08a', [-0.14, -0.01, 0.19], [0.03, 0.02, 0.02]); }

const geoCache = new Map();
function part(id, name, asleep) {
  const k = `${id}|${name}|${asleep ? 1 : 0}`;
  if (!geoCache.has(k)) { const S = new Sculpt(); if (WING[id]) name === 'cocoon' ? cocoon(S, id) : Object.assign(S, insectParts(id)); else MODEL[id][name](S, asleep); geoCache.set(k, S.geometry()); }
  const m = new THREE.Mesh(geoCache.get(k), PAINT); m.castShadow = true; m.receiveShadow = true; return m;
}
// the face that shows in a block's hollow
export function sleeper(id) {
  const g = new THREE.Group(), h = part(id, WING[id] ? 'cocoon' : 'head', true); g.add(h);
  h.geometry.computeBoundingBox(); const b = h.geometry.boundingBox; g.userData.r = Math.max(b.max.x - b.min.x, 0.4) / 2; return g;
}

const qY = new THREE.Quaternion(), qX = new THREE.Quaternion(), qZ = new THREE.Quaternion(), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
const bez = (p, t) => { const u = 1 - t; return V(0, 0, 0).addScaledVector(p[0], u * u * u).addScaledVector(p[1], 3 * u * u * t).addScaledVector(p[2], 3 * u * t * t).addScaledVector(p[3], t * t * t); };

export class Critter {
  constructor(id) {
    this.id = id; this.kind = SPECIES[id]?.kind || 'bird'; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.phase = Math.random() * 100; this.fold = 1; this.flap = 0; this.look = [0, 0]; this.lookTo = [0, 0]; this.nextLook = 1; this.mode = 'idle'; this.yaw = 0; this.t = 0; this.size = 1;
    if (this.kind === 'insect') {
      const b = part(id, 'body'); this.body.add(b); this.wings = [];
      for (const s of [1, -1]) { const p = new THREE.Group(), w = new THREE.Mesh(WGEO, wingMat(id)); w.castShadow = true; const L = id === 'dragonfly' ? 0.85 : 0.72; w.scale.set(L, 1, L); w.position.z = id === 'dragonfly' ? 0.02 : -0.02; w.position.y = 0.03; p.scale.x = s; const h = new THREE.Group(); h.add(w); p.add(h); this.body.add(p); this.wings.push(h); }
      this.body.position.y = 0.14; this.size = 1.3;
    } else {
      const M = MODEL[id], a = M.at; this.size = (M.scale || 1) * 1.36;
      this.body.add(part(id, 'body')); if (M.legs) this.body.add(this.legs = part(id, 'legs'));
      this.head = part(id, 'head'); this.head.position.set(...a.head); this.body.add(this.head);
      if (M.tail) { this.tail = part(id, 'tail'); this.tail.position.set(...a.tail); this.body.add(this.tail); }
      if (M.wing) { this.wings = []; for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(s * a.wing[0], a.wing[1], a.wing[2]); p.scale.x = s; const w = part(id, 'wing'); p.add(w); this.body.add(p); this.wings.push(w); } this.tilt = a.tilt; }
    }
    this.root.scale.setScalar(this.size); this.pose(0);
  }
  get pos() { return this.root.position; }
  // burst out of a block: hop up, look round, then set off
  wake(from, dest, done) { this.pos.copy(from); this.from = from.clone(); this.mode = 'pop'; this.t = 0; this.dest = dest; this.done = done; }
  settle(dest) { this.pos.copy(dest.p); this.yaw = dest.yaw; this.mode = 'idle'; }
  leave(done) { const s = this.pos.x >= 0 ? 1 : -1; this.go(this.kind === 'ground' ? { p: V(s * 15, this.pos.y, this.pos.z + 1.5), yaw: 0 } : { p: V(s * (3 + Math.random() * 4), 9, -19), yaw: 0, away: true }, done); }
  go(dest, done) {
    this.mode = 'go'; this.t = 0; this.dest = dest; this.done = done; const a = this.pos.clone(), b = dest.p, D = a.distanceTo(b); this.last = a.clone();
    if (this.kind === 'ground') { this.hops = Math.max(2, Math.round(D / 1.5)); this.dur = this.hops * 0.3; this.path = [a, b]; }
    else { const s = Math.random() < 0.5 ? -1 : 1, up = this.kind === 'insect' ? 2.4 : 4; this.dur = (this.kind === 'insect' ? 1.5 : 0.85) + D * (this.kind === 'insect' ? 0.2 : 0.11);
      this.path = dest.away ? [a, a.clone().add(V(-s * 2, 2.5, 1.5)), V(b.x * 0.2, 5, -4), b] : [a, a.clone().add(V(s * 4.5, up, 2.2)), b.clone().add(V(s * 3.4, up * 0.9, 0.5)), b]; }
  }
  update(dt, time) {
    this.t += dt; const P = this.pos; let sq = 0, target = this.yaw, flying = 0;
    if (this.mode === 'pop') {
      const k = Math.min(1, this.t / 0.6), up = Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5);
      P.copy(this.from); P.y += up * (this.kind === 'ground' ? 1.0 : 1.35); this.root.scale.setScalar(this.size * (0.35 + 0.65 * Math.min(1, k * 1.6)) * (1 + Math.sin(k * Math.PI) * 0.16)); this.yaw = (1 - k) * 5; target = this.yaw; flying = this.kind === 'ground' ? 0 : Math.min(1, k * 2);
      if (this.t > 0.95) { this.root.scale.setScalar(this.size); this.go(this.dest, this.done); }
    } else if (this.mode === 'go') {
      const k = Math.min(1, this.t / this.dur);
      if (this.kind === 'ground') {
        const h = k * this.hops, i = Math.min(this.hops - 1, Math.floor(h)), f = h - i, e = (i + step(0.12, 0.92, f)) / this.hops, [a, b] = this.path;
        P.lerpVectors(a, b, e); P.y += Math.sin(Math.min(1, Math.max(0, (f - 0.1) / 0.82)) * Math.PI) * 0.95 * (i === 0 ? 1.15 : 1); sq = f < 0.12 || f > 0.92 ? 0.17 : -0.08; target = Math.atan2(b.x - a.x, b.z - a.z);
      } else {
        const e = this.kind === 'insect' ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 1.7); this.last.copy(P); P.copy(bez(this.path, e));
        if (this.kind === 'insect') { const q = Math.sin(k * Math.PI); P.x += Math.sin(this.t * 5 + this.phase) * 0.35 * q; P.y += Math.sin(this.t * 7.3 + this.phase) * 0.35 * q; }
        const dx = P.x - this.last.x, dz = P.z - this.last.z; if (Math.hypot(dx, dz) > 1e-4) target = Math.atan2(dx, dz); flying = this.dest.away ? 1 : k > 0.93 ? (1 - k) / 0.07 : 1;
      }
      if (k >= 1) { this.mode = 'idle'; this.t = 0; P.copy(this.dest.p); this.yaw = target; this.rest = this.dest.yaw; const d = this.done; this.done = null; d?.(this); }
    } else {
      if (this.rest !== undefined) target = this.rest;
      if (time > this.nextLook) { this.nextLook = time + 0.8 + Math.random() * 2.6; this.lookTo = [(Math.random() - 0.5) * 1.3, (Math.random() - 0.4) * 0.4]; if (Math.random() < 0.16 && this.kind !== 'insect') this.jig = 0.36; }
      if (this.jig > 0) { this.jig -= dt; const q = Math.max(0, this.jig / 0.36); this.body.position.y = Math.sin(q * Math.PI) * 0.22; sq = q > 0.85 || q < 0.1 ? 0.12 : -0.06; } else if (this.kind !== 'insect') this.body.position.y = 0;
    }
    let d = target - this.yaw; d -= Math.round(d / TAU) * TAU; this.yaw += d * Math.min(1, dt * 9); this.root.rotation.y = this.yaw;
    this.fold += ((1 - flying) - this.fold) * Math.min(1, dt * 14);
    for (const i of [0, 1]) this.look[i] += (this.lookTo[i] - this.look[i]) * Math.min(1, dt * 7);
    const br = 1 + Math.sin(time * 2.6 + this.phase) * 0.014; this.body.scale.set(br * (1 + sq * 0.7), (2 - br) * (1 - sq), br * (1 + sq * 0.7));
    this.pose(time);
  }
  pose(time) {
    const f = this.fold, fly = 1 - f;
    if (this.kind === 'insect') { const slow = 0.55 + 0.5 * Math.sin(time * 1.7 + this.phase) * (this.id === 'dragonfly' ? 0.12 : 1), fast = Math.sin(time * (this.id === 'dragonfly' ? 60 : 26)) * 0.95 + 0.25, a = (this.id === 'dragonfly' ? 0.08 : slow) * f + fast * fly; for (const w of this.wings) w.rotation.z = a; this.body.rotation.x = -0.25 * fly; return; }
    if (this.head) { this.head.rotation.set(this.look[1] * f - 0.1 * f, this.look[0] * f, 0); }
    if (this.wings) {
      const rate = { duck: 24, owl: 13, bat: 21, dragon: 10 }[this.id] || 29, beat = Math.sin(time * rate + this.phase), bat = this.id === 'bat' || this.id === 'dragon';
      for (const w of this.wings) {
        w.quaternion.setFromAxisAngle(AZ, 0.18 + beat * 0.95); if (f > 0.01) { qY.setFromAxisAngle(AY, bat ? 0.35 : 1.42); qX.setFromAxisAngle(AX, bat ? 1.25 : -1.28); qZ.setFromAxisAngle(AZ, bat ? -1.25 : -0.42); qY.multiply(qZ).multiply(qX); w.quaternion.slerp(qY, f); }
        w.scale.setScalar(bat ? 1 - 0.3 * f : 1 - 0.1 * f);
      }
      this.body.rotation.x = (this.tilt + 0.75) * fly; if (this.legs) this.legs.scale.y = 1 - 0.7 * fly;
      if (this.tail) this.tail.rotation.x = Math.sin(time * 2 + this.phase) * 0.06 + 0.15 * fly;
    } else if (this.tail) this.tail.rotation.set(Math.sin(time * 2.1 + this.phase) * 0.05, this.id === 'fox' ? Math.sin(time * 1.6 + this.phase) * 0.1 : 0, Math.sin(time * 1.5 + this.phase) * 0.06);
  }
}

// small pictures for the album
let portraits;
export function portrait(ids, size = 176) {
  if (portraits) return portraits; portraits = {};
  const c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(size, size, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Scene(), k = new THREE.DirectionalLight('#fff0d8', 3.4); k.position.set(-3, 5, 5); s.add(k, new THREE.HemisphereLight('#e4eeff', '#9a7a58', 2.1)); const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  for (const id of ids) { const x = new Critter(id); x.root.rotation.y = 0.5; if (x.kind === 'insect') { x.wings.forEach(w => { w.rotation.z = 0.38; }); x.root.rotation.set(1.0, 0.35, 0); } s.add(x.root);
    const b = new THREE.Box3().setFromObject(x.root), m = b.getCenter(V(0, 0, 0)), q = b.getSize(V(0, 0, 0)), D = Math.max(q.x, q.y) * 2.35 + 0.5; cam.position.set(m.x, m.y + D * 0.2, m.z + D); cam.lookAt(m); r.render(s, cam); portraits[id] = c.toDataURL(); s.remove(x.root); }
  r.dispose(); r.forceContextLoss(); return portraits;
}
