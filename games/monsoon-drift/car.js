// Monsoon Drift — the car. A lofted body with real wheel arches, a glass canopy, lamps, wheels and exhausts, all from numbers,
// and paint in three layers: a colour that shifts with the angle, metal flakes inside it, and a clear coat that mirrors the world.
import * as THREE from '/vendor/three.min.js';
import { mat, U } from './light.js';
const curve = (X, Y) => { const n = X.length, m = X.map((_, i) => (i === 0 ? (Y[1] - Y[0]) / (X[1] - X[0]) : i === n - 1 ? (Y[i] - Y[i - 1]) / (X[i] - X[i - 1]) : (Y[i + 1] - Y[i - 1]) / (X[i + 1] - X[i - 1]))); return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h * m[i + 1]; }; };
export const WHEEL = { r: 0.345, x: 0.83, zf: 1.37, zr: -1.33 };
const PART = { paint: 0, glass: 1, trim: 2, lamp: 3, metal: 4, tail: 5 };

class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; }
  add(geo, part, col = '#111', at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) { const g = geo.index ? geo.toNonIndexed() : geo, m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc)); g.applyMatrix4(m); const c = new THREE.Color(col); this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { this.c.push(c.r, c.g, c.b); this.k.push(PART[part]); } return this; }
  box(part, col, at, s, rot) { return this.add(new THREE.BoxGeometry(...s), part, col, at, rot); }
  tube(part, col, at, r, h, rot = [Math.PI / 2, 0, 0], n = 20, r2 = r, open = false) { return this.add(new THREE.CylinderGeometry(r2, r, h, n, 1, open), part, col, at, rot); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(this.k), 1)); g.computeBoundingSphere(); return g; }
}
function loft(Z, ring) { const rows = Z.map(ring), m = rows[0].length, P = [], I = []; rows.forEach((r, i) => r.forEach(([x, y]) => P.push(x, y, Z[i]))); for (let i = 0; i < Z.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; I.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; }

function shell() {
  const B = new Build(), z = [-2.26, -2.16, -1.9, -1.33, -0.6, 0.35, 1.0, 1.42, 1.85, 2.12, 2.27];
  const w = curve(z, [0.80, 0.905, 0.955, 0.995, 0.925, 0.905, 0.945, 0.975, 0.93, 0.80, 0.56]), sh = curve(z, [0.78, 0.86, 0.885, 0.895, 0.79, 0.735, 0.775, 0.77, 0.655, 0.55, 0.47]), tp = curve(z, [0.80, 0.905, 0.915, 0.90, 0.88, 0.85, 0.79, 0.735, 0.645, 0.555, 0.475]), bt = curve(z, [0.42, 0.33, 0.24, 0.18, 0.16, 0.16, 0.16, 0.17, 0.19, 0.24, 0.33]), waist = curve(z, [0, 0, 0.01, 0.0, 0.075, 0.055, 0.02, 0, 0, 0, 0]);
  const Z = []; for (let i = 0; i <= 74; i++) Z.push(-2.26 + 4.53 * i / 74);
  B.add(loft(Z, q => { const W = w(q), S = sh(q), T = tp(q), b = bt(q), K = waist(q), half = curve([0, 0.12, 0.2, 0.34, 0.52, 0.66, 0.74, 0.86, 1], [0, W * 0.9, W * 0.975, W - K, W * 0.995 - K * 0.4, W * 0.955, W * 0.83, W * 0.42, 0]), hy = curve([0, 0.12, 0.2, 0.34, 0.52, 0.66, 0.74, 0.86, 1], [b, b, b + 0.05, b + (S - b) * 0.42, b + (S - b) * 0.78, S - 0.025, S + 0.012, T - 0.006, T]), out = []; for (let i = 0; i <= 30; i++) out.push([half(i / 30), hy(i / 30)]); for (let i = 29; i >= 0; i--) out.push([-half(i / 30), hy(i / 30)]); return out; }), 'paint', '#fff');
  // canopy
  const cz = [-1.86, -1.45, -0.95, -0.45, -0.05, 0.35, 0.75, 1.08], roof = curve(cz, [0.89, 1.005, 1.115, 1.175, 1.18, 1.115, 0.955, 0.79]), cw = curve(cz, [0.50, 0.66, 0.745, 0.765, 0.765, 0.755, 0.72, 0.60]), ZC = []; for (let i = 0; i <= 44; i++) ZC.push(-1.86 + 2.94 * i / 44);
  B.add(loft(ZC, q => { const R = roof(q), W = cw(q), b = 0.74, out = []; for (let i = 0; i <= 28; i++) { const a = Math.PI * i / 28, c = Math.cos(a), s = Math.sin(a), e = 0.62; out.push([Math.sign(c) * Math.pow(Math.abs(c), e) * (W - 0.20 * Math.pow(s, 0.8)), b + (R - b) * Math.pow(s, 0.72)]); } return out; }), 'glass', '#05070a');
  const R = new Build(), A = new Build(); B.add(loft(ZC.filter(q => q > -1.3 && q < 0.2), q => { const r = roof(q) + 0.009, W = 0.56 - Math.max(0, -q - 0.8) * 0.34 - Math.max(0, q + 0.05) * 0.3, out = []; for (let i = 0; i <= 14; i++) { const x = W * (1 - i / 7); out.push([x, r - 0.085 * Math.pow(Math.abs(x) / 0.56, 2.5)]); } return out; }), 'paint', '#fff');
  // nose, tail, sills
  B.box('trim', '#0b0c0e', [0, 0.185, 2.0], [1.42, 0.03, 0.42]).box('trim', '#050506', [0, 0.36, 2.19], [0.92, 0.13, 0.12], [-0.25, 0, 0]); for (const s of [-1, 1]) {
    B.box('trim', '#050506', [s * 0.66, 0.35, 2.06], [0.27, 0.15, 0.13], [-0.15, s * 0.5, 0]).box('lamp', '#eef6ff', [s * 0.62, 0.612, 1.985], [0.42, 0.042, 0.07], [-0.42, s * 0.5, s * -0.07]).box('lamp', '#eef6ff', [s * 0.795, 0.545, 1.925], [0.045, 0.13, 0.10], [-0.42, s * 0.65, 0]).box('trim', '#0b0c0e', [s * 0.90, 0.175, 0], [0.13, 0.05, 1.95]);
    B.box('trim', '#111215', [s * 0.86, 0.865, 0.52], [0.13, 0.025, 0.04]).add(new THREE.SphereGeometry(1, 14, 10), 'paint', '#fff', [s * 0.965, 0.885, 0.50], [0, s * -0.15, 0], [0.095, 0.058, 0.07]); B.tube('metal', '#c9ccd2', [s * 0.36, 0.335, -2.24], 0.062, 0.16, [Math.PI / 2, 0, 0], 20, 0.062, true).tube('trim', '#020202', [s * 0.36, 0.335, -2.20], 0.055, 0.02);
    for (const q of [WHEEL.zf, WHEEL.zr]) B.tube('trim', '#030303', [s * 0.72, WHEEL.r, q], 0.40, 0.40, [0, 0, Math.PI / 2], 26, 0.40, true).add(new THREE.CircleGeometry(0.4, 26), 'trim', '#030303', [s * 0.53, WHEEL.r, q], [0, s * Math.PI / 2, 0]);
  }
  B.box('trim', '#0a0a0c', [0, 0.33, -2.17], [1.30, 0.20, 0.16]).box('trim', '#050506', [0, 0.70, -2.235], [1.46, 0.085, 0.06]).box('tail', '#ff1a12', [0, 0.715, -2.262], [1.42, 0.026, 0.03]); for (let i = -3; i <= 3; i++) B.box('trim', '#0a0a0c', [i * 0.14, 0.24, -2.16], [0.014, 0.12, 0.26]);
  B.add(loft([-2.28, -2.2, -2.08], q => { const y = q < -2.25 ? 0.975 : q < -2.1 ? 0.945 : 0.905, o = []; for (let i = 0; i <= 16; i++) { const x = 0.80 * (1 - i / 8); o.push([x, y - 0.03 * x * x]); } return o; }), 'paint', '#fff'); B.box('trim', '#e9e6da', [0, 0.505, -2.262], [0.44, 0.11, 0.012]); void R; void A; return B.geometry();
}
function wheel() { const B = new Build(), r = WHEEL.r; const tyre = new THREE.LatheGeometry([[0.235, -0.12], [0.30, -0.125], [0.335, -0.105], [r, -0.07], [r, 0.07], [0.335, 0.105], [0.30, 0.125], [0.235, 0.12]].map(p => new THREE.Vector2(...p)), 36); B.add(tyre, 'trim', '#0c0c0d', [0, 0, 0], [0, 0, Math.PI / 2]); B.tube('metal', '#3b3d42', [0, 0, 0], 0.245, 0.20, [0, 0, Math.PI / 2], 36, 0.245, true).tube('trim', '#0a0a0a', [-0.04, 0, 0], 0.24, 0.02, [0, 0, Math.PI / 2]).tube('metal', '#8d9095', [0.0, 0, 0], 0.165, 0.025, [0, 0, Math.PI / 2], 30).box('lamp', '#c98a10', [0.0, 0.14, 0.05], [0.07, 0.07, 0.13]);
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; B.box('metal', '#b9bdc6', [0.082, Math.cos(a) * 0.13, Math.sin(a) * 0.13], [0.026, 0.225, 0.024], [a, 0, 0.09]); } B.add(new THREE.TorusGeometry(0.238, 0.012, 8, 40), 'metal', '#d7dae0', [0.105, 0, 0], [0, Math.PI / 2, 0]).tube('metal', '#d7dae0', [0.09, 0, 0], 0.045, 0.05, [0, 0, Math.PI / 2], 16); return B.geometry(); }

const VS = `attribute vec3 aC; attribute float aK; varying vec3 vC, vN, vW, vL, vO; varying float vK; void main(){ vC = aC; vK = aK; vL = position; vO = normal; mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\n m = m * instanceMatrix;\n#endif\n vN = mat3(m) * normal; vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `varying vec3 vC, vN, vW, vL, vO; varying float vK; uniform vec3 uBase, uDeep, uFlake; uniform float uBrake, uHead, uTun, uStripe, uMud, uGhost;
  vec3 env(vec3 r, float l){ return min(textureLod(uEnv, vec3(-r.x, r.yz), l).rgb, vec3(14.)); }
  void main(){ if (uGhost > .5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < 1.) discard; float k = floor(vK + .5); bool body = k < .5;
    #ifndef WHEELS
    if (body && abs(vL.x) > .5) { vec2 a = vec2(abs(vL.z - ${((WHEEL.zf + WHEEL.zr) / 2).toFixed(3)}) - ${((WHEEL.zf - WHEEL.zr) / 2).toFixed(3)}, vL.y - ${WHEEL.r}); if (dot(a, a) < .1560 || (abs(a.x) < .395 && vL.y < ${WHEEL.r})) discard; }
    #endif
    vec3 N = normalize(vN), V = normalize(uCam - vW); if (!gl_FrontFacing) N = -N; if (dot(N, V) < 0.) N = normalize(N - V*dot(N, V)*1.02); float nv = max(dot(N, V), .001), sh = shade(vW, N, gl_FragCoord.xy)*clouds(vW)*(1. - uTun), nl = max(dot(N, uSun), 0.); vec3 H = normalize(V + uSun), R = reflect(-V, N), amb = hemi(N)*mix(1., .16, uTun), sun = uSunCol*sh; float nh = max(dot(N, H), 0.), under = smoothstep(.0, .5, vL.y), fr = pow(1. - nv, 5.); vec3 col; float occ = mix(.35, 1., under)*mix(1., .75, smoothstep(.2, -1., N.y));
    vec3 lamps = vec3(1., .72, .42)*uTun*(.35 + .9*pow(max(0., sin(vW.x*.35 + vW.z*.35)*.5 + .5), 2.))*max(0., N.y*.6 + .4);
    if (body) {
      float edge = 0.; 
      #ifndef WHEELS
      vec3 L = vL; float side = smoothstep(.60, .80, abs(vO.x)); float px = fwidth(L.z)*.8 + .0035; float door = min(abs(L.z - .62), abs(L.z + .66 + (L.y - .5)*.22)); edge = side*step(.24, L.y)*step(L.y, .80)*smoothstep(px*1.8, px*.4, door); edge = max(edge, side*step(-.66, L.z)*step(L.z, .62)*smoothstep(px*1.6, px*.4, abs(L.y - .25))); float bon = abs(abs(L.x) - (.66 - max(0., L.z - 1.)*.17)); edge = max(edge, step(.78, vO.y)*step(1.02, L.z)*step(L.z, 1.93)*smoothstep(px*1.8, px*.4, bon)); edge = max(edge, step(.55, vO.y)*step(abs(L.x), .70)*smoothstep(px*1.7, px*.4, abs(L.z + 1.90)));
      #endif
      #ifndef WHEELS
      { vec2 s = vec2(L.z + .72, L.y - .56); s.x -= s.y*.55; float w = .115 + s.x*.55; float sc = side*smoothstep(.012, -.012, abs(s.y) - w*.8)*smoothstep(-.20, -.17, s.x)*smoothstep(.13, .10, s.x); edge = max(edge, sc*1.18); }
      #endif
      float face = pow(nv, 1.35); vec3 base = mix(uDeep, uBase, face); float st = 0.;
      #ifndef WHEELS
      st = uStripe*step(.4, vO.y)*smoothstep(.012, .0, abs(abs(vL.x) - .16) - .055); base = mix(base, uFlake*.8, st);
      #endif
      vec3 q = vL*260., id = floor(q); vec3 rn = fract(sin(vec3(dot(id, vec3(12.9, 78.2, 37.7)), dot(id, vec3(39.3, 11.1, 83.1)), dot(id, vec3(73.1, 52.2, 9.1))))*43758.5) - .5; float far = clamp(1.6 - length(fwidth(q))*.8, 0., 1.); vec3 fn = normalize(N + rn*.75); float gl = pow(max(dot(fn, H), 0.), 260.)*nl*sh*9. + pow(max(dot(reflect(-V, fn), vec3(0,1,0)), 0.), 24.)*.30*(1. - uTun); 
      col = base*(amb*.95*occ + sun*nl*.78); col += uFlake*mix(.02, gl*.30, far)*sun*.34*step(.45, fract(rn.x*7.)) + mix(uBase, uFlake, .22)*sun*ggx(nh, .30)*nl*.11; col += base*env(R, 4.2)*.36*occ;                      // colour, flakes, satin metal
      float F = .045 + .955*fr; col = mix(col, env(R, .3), F*occ*.96) + env(R, .3)*.028*occ; col += sun*ggx(nh, .045)*nl*F*1.2; col *= 1. - min(.97, .80*edge);                                                    // clear coat
      float mud = uMud*smoothstep(.62, .15, vL.y)*smoothstep(.35, .75, vn(vL.zy*9.) + .25); col = mix(col, vec3(.16, .10, .06)*(amb + sun*nl), mud*.75);
    } else if (k < 1.5) { float F = .06 + .94*fr; col = vC*(amb + sun*nl) + env(R, .4)*F*1.05 + sun*ggx(nh, .05)*nl*F; }
    else if (k < 2.5) { if (vL.y < .12 && abs(vL.x) > .5) { 
#ifndef WHEELS
 discard;
#endif
 } col = vC*(amb*occ + sun*nl) + env(R, 4.)*.03*occ*(1. + 2.*fr) + sun*ggx(nh, .45)*nl*.04; }
    else if (k < 3.5) { 
      #ifdef WHEELS
      col = vC*(amb + sun*nl);
      #else
      col = vec3(.9, .96, 1.)*mix(2.4, 7.5, uHead);
      #endif
    } else if (k < 4.5) { col = vC*(amb*.35 + sun*nl*.5) + vC*env(R, 1.6)*.85 + vC*sun*ggx(nh, .2)*nl*.5; }
    else col = vec3(1., .035, .02)*mix(2.2, 9., uBrake);
    if (uGhost > .5) col = mix(col, vec3(.35, .85, 1.3), .65); col += lamps*(body ? mix(uDeep, uBase, .7) : vC)*.8; gl_FragColor = vec4(fogged(col, vW), .12); }`;                                    // alpha: how much the world's motion blur may touch it

let SHELL, WH;
export class CarModel {
  constructor(scene, light) { this.scene = scene; this.light = light; SHELL ||= shell(); WH ||= wheel(); this.list = []; const wu = { uBase: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Vector3() }, uFlake: { value: new THREE.Vector3() }, uBrake: { value: 0 }, uHead: { value: 0 }, uTun: { value: 0 }, uStripe: { value: 0 }, uMud: { value: 0 }, uGhost: { value: 0 } }; this.wm = mat(VS, FS, { uniforms: wu, defines: { WHEELS: '' }, side: THREE.DoubleSide }); this.wheels = new THREE.InstancedMesh(WH, this.wm, 24); this.wheels.frustumCulled = false; this.wheels.count = 0; scene.add(this.wheels); light.cast(this.wheels); this.wheels.layers.set(0); }
  paint(m, p) { const c = s => { const q = new THREE.Color(s); return new THREE.Vector3(q.r, q.g, q.b); }; m.uniforms.uBase.value = c(p.base); m.uniforms.uDeep.value = c(p.deep); m.uniforms.uFlake.value = c(p.flake); }
  make(p, stripe = 0, ghost = false) { const m = mat(VS, FS, { side: THREE.DoubleSide, uniforms: { uBase: { value: null }, uDeep: { value: null }, uFlake: { value: null }, uBrake: { value: 0 }, uHead: { value: 1 }, uTun: { value: 0 }, uStripe: { value: stripe }, uMud: { value: 0 }, uGhost: { value: ghost ? 1 : 0 } } }); this.paint(m, p); const o = new THREE.Mesh(SHELL, m); this.scene.add(o); if (!ghost) this.light.cast(o); const c = { ghost, o, m, roll: 0, pit: 0, rv: 0, pv: 0, y: 0, w: [] }; this.list.push(c); return c; }
  clear() { for (const c of this.list) { this.scene.remove(c.o); c.m.dispose(); } this.light.casters = this.light.casters.filter(o => !this.list.some(c => c.o === o)); this.list = []; this.wheels.count = 0; }
  // place every car: on the road's slope, leaning on its springs, wheels turned and spinning
  pose(states, dt) {
    let n = 0; const e = new THREE.Euler(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(), Y = new THREE.Vector3(), Zz = new THREE.Vector3();
    states.forEach((s, i) => { const c = this.list[i]; if (!c) return; const h = s.h - s.slip, rel = h - s.rh, sl = Math.sin(rel), co = Math.cos(rel), sp = 90, dm = 11; c.rv += ((s.latG * 0.040 - c.roll) * sp - c.rv * dm) * dt; c.roll += c.rv * dt; c.pv += ((-s.longG * 0.016 - c.pit) * sp - c.pv * dm) * dt; c.pit += c.pv * dt;
      // up vector of the road under the car
      Zz.set(Math.sin(h), s.pitch * co - Math.tan(s.bank) * -sl, Math.cos(h)).normalize(); X.set(Math.cos(h), s.pitch * -sl * -1 * -1 + Math.tan(s.bank) * co, -Math.sin(h)); X.addScaledVector(Zz, -X.dot(Zz)).normalize(); Y.crossVectors(Zz, X); M.makeBasis(X, Y, Zz).setPosition(s.x, s.y, s.z);
      W.makeRotationFromEuler(e.set(c.pit, 0, c.roll)); W.setPosition(0, Math.sin(s.wheel * 1.7) * 0.0025 * Math.min(1, s.v / 20), 0); c.o.matrixAutoUpdate = false; c.o.matrix.multiplyMatrices(M, W); c.o.matrixWorldNeedsUpdate = true; c.at = c.o.matrix; c.m.uniforms.uBrake.value = s.brake ? 1 : 0; c.m.uniforms.uTun.value = s.tun || 0; c.m.uniforms.uMud.value = s.mud || 0; c.o.visible = !s.hide;
      if (!s.hide && !c.ghost) for (const [x, zz, f] of [[1, WHEEL.zf, 1], [-1, WHEEL.zf, 1], [1, WHEEL.zr, 0], [-1, WHEEL.zr, 0]]) { q.setFromEuler(e.set(s.wheel * (x > 0 ? 1 : 1), f ? -(s.steer || 0) * 0.42 - s.slip * 0.8 : 0, 0, 'YXZ')); if (x < 0) { q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0))); } W.compose(v.set(x * WHEEL.x, WHEEL.r - 0.005, zz), q, one); W.premultiply(M); this.wheels.setMatrixAt(n++, W); } });
    this.wheels.count = n; this.wheels.instanceMatrix.needsUpdate = true;
  }
}
