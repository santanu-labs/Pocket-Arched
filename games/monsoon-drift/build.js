// Monsoon Drift — a small modelling kit: coloured parts joined into one mesh per stretch of road.
// Each corner carries a colour, how glossy it is, and how much it glows.
import * as THREE from '/vendor/three.min.js';
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), cache = {};
const unit = { rod: () => new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).toNonIndexed(), box: () => new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl: () => new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed(), cone: () => new THREE.ConeGeometry(1, 1, 8).toNonIndexed(), low: () => new THREE.SphereGeometry(1, 6, 4).toNonIndexed(), ball: () => new THREE.SphereGeometry(1, 8, 6).toNonIndexed(), pyr: () => new THREE.ConeGeometry(0.7071, 1, 4).toNonIndexed().rotateY(Math.PI / 4) };
export const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k))).getHexString();
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.base = new THREE.Matrix4(); }
  at(x, y, z, yaw = 0) { this.base.makeRotationY(yaw).setPosition(x, y, z); return this; }
  put(kind, col, x, y, z, sx, sy, sz, o = {}) { const g = cache[kind] ||= unit[kind](); return this.geo(g, col, x, y, z, sx, sy, sz, o); }
  geo(g, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, { rx = 0, ry = 0, rz = 0, gloss = 0, glow = 0 } = {}) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base); const e = M.elements, a = g.attributes.position.array, b = g.attributes.normal.array, f = typeof col === 'function'; if (!f) C.set(col);
    for (let i = 0; i < a.length; i += 3) { const X = a[i], Y = a[i + 1], Z = a[i + 2]; this.p.push(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]); const q = b[i] / (sx * sx), r = b[i + 1] / (sy * sy), t = b[i + 2] / (sz * sz), vx = e[0] * q + e[4] * r + e[8] * t, vy = e[1] * q + e[5] * r + e[9] * t, vz = e[2] * q + e[6] * r + e[10] * t, l = Math.hypot(vx, vy, vz) || 1; this.n.push(vx / l, vy / l, vz / l); if (f) C.set(col(X, Y, Z)); this.c.push(C.r, C.g, C.b); this.m.push(gloss, glow); }
    return this;
  }
  box(col, x, y, z, sx, sy, sz, o) { return this.put('box', col, x, y, z, sx, sy, sz, o); }
  cyl(col, x, y, z, r, h, o) { return this.put('cyl', col, x, y, z, r, h, r, o); }
  rod(col, x, y, z, r, h, o) { return this.put('rod', col, x, y, z, r, h, r, o); }
  cone(col, x, y, z, r, h, o) { return this.put('cone', col, x, y, z, r, h, r, o); }
  ball(col, x, y, z, r, o) { return this.put('ball', col, x, y, z, ...(typeof r === 'number' ? [r, r, r] : r), o); }
  // a triangle or a quad straight from corner points
  tri(col, a, b, c, o = {}) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, e = this.base.elements; C.set(col); for (const q of [a, b, c]) { this.p.push(e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]); this.n.push((e[0] * n[0] + e[4] * n[1] + e[8] * n[2]) / l, (e[1] * n[0] + e[5] * n[1] + e[9] * n[2]) / l, (e[2] * n[0] + e[6] * n[1] + e[10] * n[2]) / l); this.c.push(C.r, C.g, C.b); this.m.push(o.gloss || 0, o.glow || 0); } return this; }
  quad(col, a, b, c, d, o) { return this.tri(col, a, b, c, o).tri(col, a, c, d, o); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(this.m), 2)); g.computeBoundingSphere(); return g; }
}
