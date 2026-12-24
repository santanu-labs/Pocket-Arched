// Timber — a little modelling kit. Parts are coloured, bent and stuck together into one mesh, so a whole
// tree or animal limb costs a single draw call.
import * as THREE from '/vendor/three.min.js';
import { noise } from './wood.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), T = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const ball = (seg = 16) => new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.7)));
const BALL = ball(18), BALL_LO = ball(9);
const cones = new Map(), tubes = new Map();
const memo = (m, k, f) => { if (!m.has(k)) m.set(k, f()); return m.get(k); };

export class Sculpt {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  // geo at pos, rot (radians), scale; col may be a function (x,y,z in part space, normal y) => colour
  add(geo, col, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], { jitter = 0, normalFrom = null, warp = null } = {}) {
    if (typeof scale === 'number') scale = [scale, scale, scale];
    Q.setFromEuler(E.set(...rot)); M.compose(T.set(...pos), Q, S.set(...scale));
    const P = geo.attributes.position, NR = geo.attributes.normal, UV = geo.attributes.uv, I = geo.index, n = I ? I.count : P.count;
    const inv = new THREE.Vector3(1 / (scale[0] || 1), 1 / (scale[1] || 1), 1 / (scale[2] || 1));
    const j = 1 + (Math.random() - 0.5) * jitter;
    for (let k = 0; k < n; k++) {
      const i = I ? I.getX(k) : k;
      T.fromBufferAttribute(P, i); if (warp) warp(T);
      C.set(typeof col === 'function' ? col(T.x, T.y, T.z) : col); if (jitter) C.multiplyScalar(j);
      T.applyMatrix4(M); this.p.push(T.x, T.y, T.z);
      if (normalFrom) S.copy(T).sub(normalFrom).normalize(); else S.fromBufferAttribute(NR, i).multiply(inv).applyQuaternion(Q).normalize();
      this.n.push(S.x, S.y, S.z); this.c.push(C.r, C.g, C.b); this.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0);
    }
    return this;
  }
  ball(col, pos, scale, rot, o) { return this.add(BALL, col, pos, rot, scale, o); }
  blob(col, pos, scale, rot, o) { return this.add(BALL_LO, col, pos, rot, scale, o); }
  cone(col, pos, r, h, rot, seg = 12) { return this.add(memo(cones, seg, () => new THREE.ConeGeometry(1, 1, seg)), col, pos, rot, [r, h, r]); }
  box(col, pos, size, rot, o) { return this.add(memo(cones, 'box', () => new THREE.BoxGeometry(1, 1, 1)), col, pos, rot, size, o); }
  // a round stick from a to b, r0 thick at a and r1 at b
  stick(col, a, b, r0, r1 = r0, seg = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), k = Math.round(r1 / r0 * 20) / 20;
    const g = memo(tubes, `${k}|${seg}`, () => new THREE.CylinderGeometry(k, 1, 1, seg));
    E.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    const rot = [E.x, E.y, E.z]; E.order = 'XYZ';
    return this.add(g, col, A.add(B).multiplyScalar(0.5).toArray(), rot, [r0, L, r0]);
  }
  // a run of balls along a curve: tails, necks, trunks
  chain(col, pts, radii, steps = 14, squash = [1, 1, 1]) {
    const cv = (t, a) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i, p0 = pts[Math.max(0, i - 1)][a], p1 = pts[i][a], p2 = pts[i + 1][a], p3 = pts[Math.min(pts.length - 1, i + 2)][a];
      return 0.5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k * k * k); };
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, f = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)), r = radii[i] + (radii[i + 1] - radii[i]) * (f - i);
      this.blob(typeof col === 'function' ? col(t) : col, [cv(t, 0), cv(t, 1), cv(t, 2)], [r * squash[0], r * squash[1], r * squash[2]]);
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat, shadow = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}

// shared paints
export const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.7 });
export const GLOSS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, envMapIntensity: 1.2 });
export const wobble = (amp, f = 2.3, seed = 0) => v => { const k = 1 + (noise(v.x * f + 9 + seed, v.y * f + v.z * f * 1.3 + 5) - 0.5) * amp; v.multiplyScalar(k); };
