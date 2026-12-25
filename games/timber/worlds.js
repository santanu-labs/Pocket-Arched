// Timber — the places beyond the table. Each is a real 3D scene with its own camera, softly out of focus,
// shown in the band above the table edge. Units are metres; the viewer sits at the origin, eyes 1.6 m up.
import * as THREE from '/vendor/three.min.js';
import { Sculpt, wobble } from './sculpt.js';
import { noise, grain, tex } from './wood.js';

const rnd = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), col = h => new THREE.Color(h);
const mk = s => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };

const SKY = /* glsl */`
uniform vec3 uTop, uMid, uHor, uSun, uSunCol, uCloudCol; uniform float uDisc, uGlow, uCloud, uStars, uT;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 7.1; a *= .5; } return s; }
vec3 sky(vec3 d, float detail){
  float e = max(d.y, 0.);
  vec3 c = mix(uHor, uMid, smoothstep(0., .16, e)); c = mix(c, uTop, smoothstep(.1, .55, e));
  float s = max(dot(d, uSun), 0.);
  c += uSunCol * (pow(s, 900.) * uDisc * .6 + smoothstep(uDisc > 20. ? .9993 : .99955, uDisc > 20. ? .9995 : .99965, s) * uDisc + (pow(s, 48.) * .42 + pow(s, 7.) * .30) * uGlow);
  if (detail > 0. && uCloud > 0.) {
    vec2 p = d.xz / (d.y + .22) * 1.5 + vec2(uT * .006, 0.);
    float n = fbm(p + fbm(p * 1.7) * .5), m = smoothstep(1. - uCloud, 1. - uCloud + .3, n) * smoothstep(.0, .09, d.y);
    float lit = clamp((n - fbm(p + uSun.xz * .22)) * 2.6 + .62, 0., 1.);
    c = mix(c, mix(uCloudCol * .62 + uHor * .16, uCloudCol + uSunCol * pow(s, 5.) * .4, lit), m * .9);
  }
  if (detail > 0. && uStars > 0.) {
    vec2 g = vec2(atan(d.x, -d.z) * 46., d.y * 52.), id = floor(g); float r = h21(id);
    vec2 o = fract(g) - .5 - (vec2(h21(id + 3.), h21(id + 9.)) - .5) * .7;
    c += uStars * step(.80, r) * smoothstep(.09, .0, length(o)) * (.5 + .5 * sin(uT * (1. + r * 2.) + r * 90.)) * vec3(.85, .92, 1.1) * smoothstep(.02, .2, d.y);
  }
  return c;
}`;

function skyUniforms(s) {
  const u = { uT: { value: 0 } };
  for (const k of ['uTop', 'uMid', 'uHor', 'uSunCol', 'uCloudCol']) u[k] = { value: col(s[k]).multiplyScalar(s[k + 'X'] ?? 1) };
  for (const k of ['uDisc', 'uGlow', 'uCloud', 'uStars']) u[k] = { value: s[k] ?? 0 };
  u.uSun = { value: V(...s.uSun).normalize() };
  return u;
}
export function skyDome(u) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(vD), 1.), 1.); }` }));
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

// ---------- foliage ----------
let LEAF, BLADE;
function leafTexture() {
  const c = mk(256), g = c.getContext('2d'), R = rnd(5);
  for (let i = 0; i < 150; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, L = 11 + R() * 11, k = 150 + (i / 150) * 90 + R() * 15 | 0;
    g.save(); g.translate(x, y); g.rotate(R() * 6.28); g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * 0.75, L, 0); g.quadraticCurveTo(0, L * 0.75, -L, 0); g.fill(); g.restore();
  }
  return tex(c, { aniso: 4 });
}
function bladeTexture() {
  const c = mk(256), g = c.getContext('2d'), R = rnd(8);
  for (let i = 0; i < 46; i++) {
    const x = 14 + R() * 228, h = 110 + R() * 135, b = (R() - 0.5) * 80, w = 4 + R() * 4, k = 130 + R() * 120 | 0;
    g.fillStyle = `rgb(${k},${k},${k})`; g.beginPath(); g.moveTo(x - w, 256); g.quadraticCurveTo(x - w + b * 0.2, 256 - h * 0.6, x + b, 256 - h); g.quadraticCurveTo(x + w + b * 0.2, 256 - h * 0.6, x + w, 256); g.fill();
  }
  return tex(c, { aniso: 4 });
}
function leafMat(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  return m;
}
const CARD = new THREE.PlaneGeometry(1, 1);

class Flora {
  constructor(seed) { this.R = rnd(seed); this.leaves = new Sculpt(); this.wood = new Sculpt(); this.blades = new Sculpt(); }
  pick(p) { return p[Math.floor(this.R() * p.length)]; }
  // a cloud of leaf cards around a point
  crown(x, y, z, r, pal, n = 16, card = 1.15, flat = 0.8) {
    const c = V(x, y - r * 0.25, z), R = this.R;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, u = R() * 2 - 1, q = Math.sqrt(1 - u * u), k = r * (0.45 + 0.55 * R()), py = u * k * flat;
      const shade = 0.5 + 0.5 * Math.min(1, Math.max(0, (py / r + 0.75) / 1.4)), s = r * card * (0.75 + R() * 0.5);
      this.leaves.add(CARD, col(this.pick(pal)).multiplyScalar(shade * (0.85 + R() * 0.3)), [x + Math.cos(a) * q * k, y + py, z + Math.sin(a) * q * k], [(R() - 0.5) * 1.6, (R() - 0.5) * 2.2, R() * 6.28], s, { normalFrom: c });
    }
  }
  tree(x, z, h, r, pal, bark = '#5a4332', { y = 0, low = 0.42, blobs = 6, n = 13, lean = 0 } = {}) {
    const R = this.R, top = [x + lean, y + h * 0.72, z];
    this.wood.stick(bark, [x, y - 0.3, z], top, h * 0.034 + 0.03, h * 0.014, 7);
    for (let i = 0; i < blobs; i++) {
      const a = i * 2.4 + R(), t = i / blobs, q = r * 0.62 * (1 - t * 0.55), b = [x + lean * 0.6 + Math.cos(a) * q, y + h * (low + (0.92 - low) * t), z + Math.sin(a) * q];
      if (i < 5) this.wood.stick(bark, [x + lean * 0.5, b[1] - h * 0.13, z], b, h * 0.012 + 0.012, 0.012, 5);
      this.crown(...b, r * (0.62 - t * 0.12), pal, n);
    }
  }
  pine(x, z, h, pal, y = 0) {
    this.wood.stick('#4a382b', [x, y - 0.3, z], [x, y + h * 0.9, z], h * 0.022 + 0.03, 0.02, 6);
    const R = this.R, c = V(x, y + h * 0.3, z);
    for (let i = 0, n = 62; i < n; i++) {
      const t = i / n, a = i * 2.4, r = h * 0.2 * (1 - t) + 0.05, s = h * (0.17 * (1 - t) + 0.05);
      this.leaves.add(CARD, col(this.pick(pal)).multiplyScalar(0.62 + 0.45 * R()), [x + Math.cos(a) * r * 0.8, y + h * (0.13 + 0.86 * t), z + Math.sin(a) * r * 0.8], [-0.9 + R() * 0.5, a, R() * 0.6], [s * 1.5, s, s], { normalFrom: c });
    }
  }
  tuft(x, z, s, pal, y = 0, tall = 1) { this.blades.add(CARD, col(this.pick(pal)).multiplyScalar(0.75 + this.R() * 0.5), [x, y + s * tall * 0.46, z], [0, (this.R() - 0.5) * 1.4, 0], [s * 1.2, s * tall, 1], { normalFrom: V(x, y - 3, z + 1) }); }
  into(scene) {
    LEAF ||= leafMat(leafTexture()); BLADE ||= leafMat(bladeTexture());
    const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    for (const [s, m] of [[this.leaves, LEAF], [this.wood, bark], [this.blades, BLADE]]) if (s.p.length) { const q = s.mesh(m, false); q.frustumCulled = false; scene.add(q); }
  }
}

// a line of far hills, already the colour of the haze they stand in
function ridge(scene, z, base, amp, c, seed, freq = 0.02, sharp = 0) {
  const W = Math.abs(z) * 3.4, n = 150, pos = [], cl = [], idx = [], a = col(c), b = a.clone().lerp(scene.fog.color, 0.45);
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * W; let h = noise(x * freq + seed, seed) + 0.5 * noise(x * freq * 2.3 + seed, 3) + (sharp ? 0.16 : 0.10) * noise(x * freq * 11, seed);
    if (sharp) h = Math.pow(h / 1.6, 1.7) * 1.7;
    const y = base + h * amp;
    pos.push(x, y, z, x, -4, z); cl.push(a.r, a.g, a.b, b.r, b.g, b.b);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cl), 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m);
}

function ground(scene, colours, y = 0, scale = 3.2, dabs = 2600, long = 1) {
  const c = mk(512), g = c.getContext('2d'), R = rnd(31); g.fillStyle = colours[0]; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < dabs; i++) {
    const x = R() * 512, yy = R() * 512, L = 4 + R() * 7; g.fillStyle = colours[1 + Math.floor(R() * (colours.length - 1))]; g.globalAlpha = 0.4 + R() * 0.5;
    for (const ox of [0, 512, -512]) for (const oy of [0, 512, -512]) { if (x + ox < -20 || x + ox > 532 || yy + oy < -20 || yy + oy > 532) continue; g.save(); g.translate(x + ox, yy + oy); g.rotate(long > 1 ? 1.57 + (R() - 0.5) : R() * 6.28); g.beginPath(); g.ellipse(0, 0, L * long, L * 0.45, 0, 0, 7); g.fill(); g.restore(); }
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 500), new THREE.MeshStandardMaterial({ map: tex(c, { repeat: [700 / scale, 500 / scale] }), roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, y, -249); scene.add(m); return m;
}

function glow(size, inner, outer) {
  const c = mk(64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, inner); q.addColorStop(0.25, outer); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size); return s;
}

export function fireflies(n, box, size, seed = 4) {
  const R = rnd(seed), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = box[0] + R() * box[3]; p[i * 3 + 1] = box[1] + R() * box[4]; p[i * 3 + 2] = box[2] + R() * box[5]; s[i] = R() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: size }, uA: { value: 1 } },
    vertexShader: 'attribute float seed; uniform float uT, uS; varying float vA; void main(){ vec3 p = position + vec3(sin(uT*.5+seed), sin(uT*.7+seed*1.7)*.6, cos(uT*.4+seed*2.3)) * .5; vA = pow(max(sin(uT*(.6+fract(seed)*.7)+seed*3.),0.), 2.); vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = uS*projectionMatrix[1][1]/-q.z; }',
    fragmentShader: 'uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord-.5)*2.; float k = smoothstep(1.,0.,d); gl_FragColor = vec4(vec3(1.,.86,.34)*(k*k*1.2+smoothstep(.3,0.,d)*2.)*vA*uA, 1.); }' }));
  m.frustumCulled = false; return m;
}

function drifting(n, seed, pal, box, size) {
  const R = rnd(seed), g = new THREE.PlaneGeometry(size, size * 0.62, 2, 1), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, Math.abs(P.getX(i)) * 0.35);
  g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), n), s = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1);
  for (let i = 0; i < n; i++) { s.push([R(), R(), R(), R() * 6.28, 0.6 + R() * 0.8]); m.setColorAt(i, col(pal[Math.floor(R() * pal.length)])); }
  m.frustumCulled = false;
  m.userData.tick = t => { for (let i = 0; i < n; i++) { const [a, b, c, f, v] = s[i], y = 1 - ((b + t * v * 0.075) % 1);
    M.compose(V(box[0] + ((a + t * 0.012 * v) % 1) * box[3] + Math.sin(t * v + f) * size * 3, box[1] + y * box[4], box[2] + c * box[5]), q.setFromEuler(e.set(Math.sin(t * v * 1.7 + f) * 0.9, t * v + f, Math.cos(t * v * 1.3 + f) * 0.9)), one); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; };
  m.userData.tick(0); return m;
}
export { drifting, Flora, skyUniforms };

function base(def) {
  const scene = new THREE.Scene(), u = skyUniforms(def.sky);
  scene.fog = new THREE.Fog(def.fog[0], def.fog[1], def.fog[2]);
  scene.add(skyDome(u));
  const sun = new THREE.DirectionalLight(def.sun[0], def.sun[1]); sun.position.copy(u.uSun.value).multiplyScalar(50); if (def.sunFrom) sun.position.set(...def.sunFrom); scene.add(sun);
  scene.add(new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2]));
  return { scene, u, tick: [] };
}

// ---------- the four places ----------
export const DEFS = [
  { sky: { uTop: '#3f83c9', uMid: '#8fc0e6', uHor: '#f7e3c2', uSun: [-0.5, 0.42, -0.9], uSunCol: '#ffdca0', uDisc: 6, uGlow: 0.75, uCloud: 0.56, uCloudCol: '#ffffff' },
    fog: ['#d8dcd0', 22, 210], sun: ['#ffe2b0', 3.0], sunFrom: [-7, 8, 1], hemi: ['#cfe4ff', '#7d8a4e', 1.5],
    fg: { sun: '#ffe3b8', sunI: 3.1, dir: [-6, 11, -5], sky: '#d6e6ff', gnd: '#a87a4c', hemi: 0.75, env: 0.7, lamp: 0, expo: 1.0, ui: '#fff3dc' } },
  { sky: { uTop: '#1f69bb', uMid: '#6fb0e2', uHor: '#d8ecf2', uSun: [0.55, 0.6, -0.8], uSunCol: '#fff4d8', uDisc: 5, uGlow: 0.5, uCloud: 0.6, uCloudCol: '#ffffff' },
    fog: ['#c4dce4', 30, 420], sun: ['#fff3da', 3.2], sunFrom: [6, 9, 2], hemi: ['#d4ebff', '#64805a', 1.5],
    fg: { sun: '#fff6e4', sunI: 3.2, dir: [5, 13, -4], sky: '#d2eaff', gnd: '#8f8a6c', hemi: 0.85, env: 0.75, lamp: 0, expo: 1.0, ui: '#f2faff' } },
  { sky: { uTop: '#5a5f98', uMid: '#ef9d63', uHor: '#ffca78', uSun: [0.16, 0.10, -1], uSunCol: '#ffb055', uDisc: 9, uGlow: 1.25, uCloud: 0.5, uCloudCol: '#ffc48c' },
    fog: ['#f0a765', 9, 85], sun: ['#ffb468', 3.4], sunFrom: [3, 4, -2], hemi: ['#ffd9a8', '#7a4a2a', 1.7],
    fg: { sun: '#ffb978', sunI: 3.3, dir: [3.5, 7.5, -8], sky: '#ffd2a4', gnd: '#8a4f2e', hemi: 0.85, env: 0.65, lamp: 0, expo: 1.0, ui: '#fff0da' } },
  { sky: { uTop: '#070d26', uMid: '#15285a', uHor: '#3a5588', uSun: [0.12, 0.235, -1], uSunCol: '#dfe9ff', uDisc: 30, uGlow: 0.42, uCloud: 0.42, uCloudCol: '#4a6296', uStars: 1.3 },
    fog: ['#24385f', 12, 150], sun: ['#a8c2ff', 1.5], sunFrom: [4, 7, -3], hemi: ['#5b7ac4', '#1b2a30', 1.0],
    fg: { sun: '#9db9ff', sunI: 1.0, dir: [3, 11, -7], sky: '#6f8ed6', gnd: '#3a2a20', hemi: 0.75, env: 0.35, lamp: 1, expo: 1.12, ui: '#ffe9c0' } },
];

const BUILD = [
  function porch(w) {
    const { scene } = w, F = new Flora(21), R = F.R, green = ['#6d9a3c', '#85ad47', '#5b8a37', '#98b852'], deep = ['#4f7f35', '#6a963f', '#467433', '#7ea348'];
    ground(scene, ['#7fa546', '#8fb550', '#6d9539', '#a3c162', '#5f8a35'], -0.6, 3, 3200, 2);
    // porch floor and railing
    const plank = grain({ l: '#c2a07a', d: '#8d6c49', f: 5, w: 1 }, 256, 3, 0), floor = new Sculpt(), rail = new Sculpt();
    for (let i = -34; i <= 34; i++) floor.box('#ffffff', [i * 0.21, -0.03, -3.3], [0.195, 0.06, 6.3], [0, 0, 0], { jitter: 0.25 });
    scene.add(floor.mesh(new THREE.MeshStandardMaterial({ map: tex(plank), vertexColors: true, roughness: 0.75 }), false));
    const white = '#f4efe4', z = -6.2;
    rail.box(white, [0, 0.98, z], [16, 0.07, 0.17]).box(white, [0, 0.86, z], [16, 0.09, 0.06]).box(white, [0, 0.14, z], [16, 0.09, 0.06]);
    for (let x = -7.9; x < 8; x += 0.19) rail.box(white, [x, 0.5, z], [0.05, 0.68, 0.05]);
    for (const x of [-5.6, -1.95, 1.95, 5.6]) rail.box(white, [x, 1.6, z], [0.19, 3.8, 0.19]).box(white, [x, 1.06, z], [0.26, 0.07, 0.26]).box(white, [x, 0.05, z], [0.28, 0.2, 0.28]);
    scene.add(rail.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), false));
    // geraniums on the rail
    for (const x of [-1.05, 0.85, 3.7, -3.6]) { rail.p.length; const pot = new Sculpt().stick('#b4603a', [x, 1.02, z], [x, 1.25, z], 0.1, 0.14, 12); scene.add(pot.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), false));
      F.crown(x, 1.4, z, 0.24, green, 16); F.crown(x, 1.5, z, 0.22, x > 0 ? ['#e2473b', '#ee6a55', '#c93227'] : ['#f07fa6', '#ffd3df', '#e75b8d'], 10, 0.55); }
    // garden: flower beds, shrubs, trees
    for (let i = 0; i < 26; i++) { const x = -13 + i * 1.04 + R(), zz = -8.6 - R() * 2.6; F.crown(x, -0.25 + R() * 0.2, zz, 0.5 + R() * 0.3, green, 16); if (i % 2) F.crown(x, 0.1, zz + 0.2, 0.45, F.pick([['#ffffff', '#f3f0ff'], ['#f4a3c1', '#ee6f9f'], ['#ffd54a', '#ffbe2e'], ['#a58be0', '#8468cf']]), 9, 0.4); }
    for (let i = 0; i < 90; i++) F.tuft(-16 + R() * 32, -7.4 - R() * 9, 0.4 + R() * 0.25, green, -0.6);
    for (const [x, zz, h, r] of [[-6.2, -15, 7.2, 2.7], [5.4, -18, 8.2, 3.1], [-13, -20, 9, 3.4], [13.5, -16, 7.5, 3]]) F.tree(x, zz, h, r, deep, '#5d4735', { y: -0.6, blobs: 9, n: 20 });
    for (let i = 0; i < 26; i++) { const x = -46 + i * 3.7 + R() * 2; if (Math.abs(x + 1) < 4) continue; F.tree(x, -34 - R() * 16, 7 + R() * 4, 3 + R(), deep, '#5d4735', { y: -0.8, blobs: 6, n: 10 }); }
    F.into(scene);
    ridge(scene, -95, 0, 9, '#8aa878', 3, 0.03); ridge(scene, -170, 6, 22, '#9fbabb', 8, 0.013); ridge(scene, -300, 16, 52, '#b3cad8', 5, 0.007, 1);
  },
  function lake(w) {
    const { scene, u } = w, F = new Flora(9), R = F.R;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 800), new THREE.ShaderMaterial({ uniforms: { ...u, uFog: { value: col('#c4dce4') } },
      vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: `varying vec3 vW; uniform vec3 uFog; ${SKY}
        void main(){ vec3 v = normalize(vW - cameraPosition); float D = length(vW - cameraPosition); vec2 p = vW.xz; float k = 1. / (1. + D * .045);
          float a = vn(p*vec2(1.1,2.6)+vec2(uT*.35,uT*.5))-.5, b = vn(p*vec2(2.7,6.1)-vec2(uT*.5,uT*.3))-.5, c = vn(p*vec2(.35,1.)+uT*.12)-.5;
          vec3 n = normalize(vec3((a*.20+b*.13+c*.14)*k, 1., (a*.28+b*.18+c*.2)*k)); vec3 r = reflect(v, n); r.y = abs(r.y);
          vec3 s = sky(r, 0.); float az = atan(r.x, -r.z); float hill = .10 + .09*vn(vec2(az*3.+2.,1.)) + .05*vn(vec2(az*9.,4.));
          s = mix(mix(vec3(.10,.22,.13), vec3(.32,.45,.42), smoothstep(0.,hill,r.y)), s, smoothstep(hill-.02, hill+.03, r.y));
          float f = .04 + .96*pow(1. - max(dot(-v,n),0.), 5.); vec3 body = mix(vec3(.015,.16,.19), vec3(.03,.24,.25), c+.5);
          vec3 o = mix(body, s, clamp(f*1.15+.12,0.,1.)); o += uSunCol * pow(max(dot(r,uSun),0.), 260.) * 2.2;
          gl_FragColor = vec4(mix(o, uFog, smoothstep(60., 420., D)*.7), 1.); }` }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.55, -398); scene.add(water);
    // the dock
    const plank = grain({ l: '#c9b596', d: '#8f7a5c', f: 6, w: 1.2 }, 256, 5, 1), D = new Sculpt(), Pp = new Sculpt();
    for (let i = 0; i < 38; i++) D.box('#ffffff', [0, 0, -0.4 - i * 0.262], [2.7, 0.07, 0.245], [0, (R() - 0.5) * 0.012, 0], { jitter: 0.3 });
    const dm = D.mesh(new THREE.MeshStandardMaterial({ map: tex(plank), vertexColors: true, roughness: 0.8 }), false); scene.add(dm);
    for (const zz of [-3.4, -6.6, -10.1]) for (const s of [-1, 1]) { Pp.stick('#8a7455', [s * 1.42, -1.4, zz], [s * 1.42, 0.62, zz], 0.12, 0.115, 10).stick('#e8e2d2', [s * 1.42, 0.6, zz], [s * 1.42, 0.66, zz], 0.135, 0.12, 10); }
    for (const s of [-1, 1]) for (const [a, b] of [[-3.4, -6.6], [-6.6, -10.1]]) { let p = null; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [s * 1.42, 0.5 - Math.sin(t * Math.PI) * 0.26, a + (b - a) * t]; if (p) Pp.stick('#d9c79c', p, q, 0.025, 0.025, 6); p = q; } }
    // a rowing boat, tied up
    const B = new Sculpt(), bx = 3.1, bz = -9.6;
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const t = i / 8, q = Math.sin(Math.PI * (0.12 + t * 0.76)); if (i < 8) { const t2 = (i + 1) / 8, q2 = Math.sin(Math.PI * (0.12 + t2 * 0.76)); for (let k = 0; k < 4; k++) { const f = 0.45 + k * 0.17; B.stick(k === 3 ? '#f2e8d2' : '#b8493a', [bx + s * q * 0.62 * f, -0.62 + k * 0.13, bz + 1.6 - t * 3.2], [bx + s * q2 * 0.62 * f, -0.62 + k * 0.13, bz + 1.6 - t2 * 3.2], 0.075, 0.075, 5); } } }
    B.box('#c79a63', [bx, -0.3, bz + 0.5], [0.95, 0.05, 0.26]).box('#c79a63', [bx, -0.3, bz - 0.6], [0.95, 0.05, 0.26]).stick('#d9b57e', [bx - 0.7, -0.1, bz + 1.1], [bx + 0.9, -0.12, bz - 1.4], 0.03, 0.03, 6);
    const boat = B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), false); scene.add(boat);
    w.tick.push(t => { boat.position.y = Math.sin(t * 0.9) * 0.025; boat.rotation.z = Math.sin(t * 0.7) * 0.008; });
    scene.add(Pp.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), false));
    // reeds, lilies, banks
    const reed = ['#7d9a45', '#94ab55', '#6a8a3d', '#b3b266'];
    for (const [cx, cz, n, sp] of [[-3.4, -7.8, 34, 1.5], [-5.4, -11, 40, 2.4], [6, -12, 40, 2.4], [4.6, -7.2, 18, 1], [-9, -9, 40, 3], [10, -9, 40, 3]]) for (let i = 0; i < n; i++) { const x = cx + (R() - 0.5) * 2 * sp, zz = cz + (R() - 0.5) * sp; F.tuft(x, zz, 0.75 + R() * 0.4, reed, -0.6, 1.9); if (R() < 0.3) { const y = 0.65 + R() * 0.5; F.wood.stick('#6b8040', [x, -0.6, zz], [x, y, zz], 0.012, 0.012, 4).stick('#6d4527', [x, y, zz], [x, y + 0.22, zz], 0.035, 0.035, 7); } }
    const lily = new Sculpt(), disc = new THREE.CircleGeometry(1, 14, 0.25, 5.8);
    for (let i = 0; i < 34; i++) { const s = R() < 0.55 ? -1 : 1, x = s * (2.1 + R() * 2.6), zz = -6.2 - R() * 4.5; lily.add(disc, F.pick(['#5d9a4c', '#74ab55', '#4c8642']), [x, -0.535, zz], [-1.57, 0, R() * 6], 0.16 + R() * 0.13); if (R() < 0.35) for (let k = 0; k < 7; k++) lily.blob(k ? '#ffd9e8' : '#ffd65c', [x + Math.cos(k) * 0.05 * !!k, -0.46, zz + Math.sin(k) * 0.05 * !!k], [0.045, 0.06, 0.045]); }
    scene.add(lily.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), false));
    const pine = ['#3d6b43', '#4d7d4c', '#335e3d'], shore = new Sculpt();
    shore.blob('#6f8b4c', [-34, -2.2, -62], [26, 2.9, 9]).blob('#6f8b4c', [40, -2.6, -74], [30, 3.2, 10]); scene.add(shore.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), false));
    for (let i = 0; i < 15; i++) F.pine(-56 + R() * 42, -57 - R() * 9, 7 + R() * 6, pine, 0.1); for (let i = 0; i < 13; i++) F.pine(16 + R() * 46, -70 - R() * 8, 7 + R() * 6, pine, 0);
    F.into(scene);
    ridge(scene, -150, -1, 9, '#6f9583', 4, 0.05); ridge(scene, -230, 3, 34, '#8fb1b6', 11, 0.012); ridge(scene, -420, 8, 118, '#a9c3d6', 17, 0.0062, 1);
  },
  function forest(w) {
    const { scene } = w, F = new Flora(44), R = F.R, warm = ['#e08a2c', '#d9632a', '#efb23a', '#c2482a', '#f2c550'], gold = ['#f0b438', '#e79a2c', '#f6cf5e'];
    ground(scene, ['#8a4f26', '#c9702c', '#e0a03a', '#a94a22', '#6e3f22', '#d98b35', '#8f5a2c'], 0, 2.4, 3600);
    const bark = ['#4f3a2c', '#5e4534', '#43322a'];
    for (const [x, z, h, birch] of [[-2.35, -7.4, 9, 1], [2.75, -8.6, 10, 0], [-4.9, -10, 11, 0], [4.9, -11.5, 9, 1], [-1.1, -14, 10, 0], [1.75, -16, 11, 1], [-7.5, -8, 11, 0], [7.8, -8.4, 10, 1], [-3.6, -17, 12, 1]]) {
      F.tree(x, z, h, 2.5, birch ? gold : warm, birch ? '#ece4d6' : F.pick(bark), { low: 0.36, blobs: 8, n: 17, lean: (R() - 0.5) * 0.8 });
      if (birch) for (let k = 0; k < 16; k++) F.wood.box('#3a2f2a', [x + (R() - 0.5) * 0.18, 0.3 + k * 0.33, z + h * 0.034], [0.1 + R() * 0.14, 0.025, 0.05], [0, 0, (R() - 0.5) * 0.3]);
    }
    for (let i = 0; i < 70; i++) { const z = -19 - R() * 48, x = (R() - 0.5) * (20 - z * 1.3); if (Math.abs(x - 0.16 * -z) < 1.2) continue; F.tree(x, z, 8 + R() * 5, 2.8, R() < 0.35 ? gold : warm, R() < 0.3 ? '#dcd0bf' : F.pick(bark), { low: 0.3, blobs: 5, n: 9, lean: R() - 0.5 }); }
    for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 22, z = -7.6 - R() * 8; if (Math.abs(x) < 1) continue; F.crown(x, 0.3, z, 0.55 + R() * 0.35, R() < 0.3 ? ['#8b8f3a', '#a7a245', '#6f7a34'] : warm, 14); }
    for (let i = 0; i < 60; i++) F.tuft((R() - 0.5) * 20, -6.4 - R() * 7, 0.35 + R() * 0.2, ['#b98f3e', '#a5702e', '#c9a64d'], -0.02);
    // a mossy log and toadstools
    F.wood.stick('#5d4636', [-1.9, 0.2, -6.7], [0.2, 0.26, -7.5], 0.25, 0.2, 12).stick('#d8b483', [-1.9, 0.2, -6.7], [-1.93, 0.2, -6.69], 0.215, 0.215, 12); F.crown(-0.9, 0.42, -7.1, 0.3, ['#7d9340', '#92a54a'], 9, 0.8);
    for (const [x, z, s] of [[0.95, -6.6, 1], [1.2, -6.8, 0.7], [0.72, -6.85, 0.6], [-2.5, -6.8, 0.8]]) { F.wood.stick('#f3e8d2', [x, 0, z], [x, 0.2 * s, z], 0.04 * s, 0.03 * s, 8).ball('#cf3f2c', [x, 0.2 * s, z], [0.13 * s, 0.085 * s, 0.13 * s]); for (let k = 0; k < 6; k++) F.wood.blob('#fff6e6', [x + Math.cos(k * 1.05) * 0.075 * s, 0.262 * s, z + Math.sin(k * 1.05) * 0.075 * s], 0.017 * s); }
    F.into(scene);
    ridge(scene, -90, 2, 12, '#e39a5c', 6, 0.05); ridge(scene, -160, 6, 24, '#efb07a', 2, 0.02);
    const leaves = drifting(46, 6, warm, [-7, 0, -17, 14, 5, 11], 0.15); scene.add(leaves); w.tick.push(leaves.userData.tick);
  },
  function night(w) {
    const { scene } = w, F = new Flora(13), R = F.R, dark = ['#2f5a4a', '#3a6a52', '#274d44'], grass = ['#3d7058', '#4a8063', '#2f5c4c'];
    ground(scene, ['#26483d', '#305a48', '#1e3b35', '#3a6a52'], 0, 3, 2800, 2);
    for (let i = 0; i < 260; i++) F.tuft((R() - 0.5) * 24, -5.8 - R() * 12, 0.4 + R() * 0.35, grass, -0.03, 1.2);
    for (let i = 0; i < 40; i++) { const x = (R() - 0.5) * 14, z = -6 - R() * 5; F.wood.stick('#3a6a52', [x, 0, z], [x, 0.5, z], 0.008, 0.008, 4); F.crown(x, 0.52, z, 0.09, ['#c9d8ff', '#9fb8ff', '#e9e2ff'], 6, 0.9); }
    for (const [x, z, h] of [[6.4, -13, 8], [-9.5, -14, 9], [9, -17, 9], [-6, -27, 10]]) F.tree(x, z, h, 3, dark, '#2b2a30', { blobs: 9, n: 18 });
    for (let i = 0; i < 24; i++) F.pine((R() - 0.5) * 90, -36 - R() * 20, 8 + R() * 7, ['#24483f', '#2b5347', '#1d3c38']);
    // the cabin, windows lit
    const cx = -3.5, cz = -15.5, H = new Sculpt();
    for (let i = 0; i < 9; i++) H.stick(i & 1 ? '#5b4335' : '#6a4e3c', [cx - 1.9, 0.14 + i * 0.25, cz], [cx + 1.9, 0.14 + i * 0.25, cz], 0.14, 0.14, 8);
    H.box('#4a372c', [cx, 1.2, cz - 1.5], [3.7, 2.4, 2.9]).box('#3a3440', [cx, 2.85, cz - 0.45], [4.5, 0.12, 2.4], [0.62, 0, 0]).box('#33303a', [cx, 2.85, cz - 2.4], [4.5, 0.12, 2.4], [-0.62, 0, 0]).box('#5c5560', [cx + 1.2, 3.6, cz - 1.7], [0.45, 1.5, 0.45]).box('#33241c', [cx, 0.95, cz + 0.13], [0.72, 1.7, 0.08]);
    scene.add(H.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), false));
    const lit = new Sculpt(); for (const x of [-1.15, 1.15]) lit.box('#ffc569', [cx + x, 1.35, cz + 0.13], [0.72, 0.66, 0.06]); const lm = lit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), false); lm.material.color.setScalar(1.7); scene.add(lm);
    const bars = new Sculpt(); for (const x of [-1.15, 1.15]) bars.box('#3a2a20', [cx + x, 1.35, cz + 0.18], [0.05, 0.7, 0.04]).box('#3a2a20', [cx + x, 1.35, cz + 0.18], [0.76, 0.05, 0.04]); scene.add(bars.mesh(new THREE.MeshStandardMaterial({ vertexColors: true }), false));
    for (const x of [-1.15, 1.15]) { const g = glow(3.4, 'rgba(255,190,90,.55)', 'rgba(255,160,60,.16)'); g.position.set(cx + x, 1.35, cz + 0.4); scene.add(g); }
    const p = new THREE.PointLight('#ffb35a', 14, 9, 1.8); p.position.set(cx, 1.3, cz + 1.6); scene.add(p);
    F.into(scene);
    ridge(scene, -90, 1, 11, '#1d3450', 3, 0.04); ridge(scene, -190, 6, 36, '#28436c', 9, 0.012, 1);
    const ff = fireflies(60, [-7, 0.2, -16, 14, 2.2, 10], 62); scene.add(ff); w.tick.push(t => { ff.material.uniforms.uT.value = t; });
  },
];

const cache = [];
export function world(i) {
  if (!cache[i]) { const w = base(DEFS[i]); BUILD[i](w); w.def = DEFS[i]; w.update = t => { w.u.uT.value = t; for (const f of w.tick) f(t); }; cache[i] = w; }
  return cache[i];
}

// what the varnish reflects: the same sky, over a dark table
const envs = [];
export function environment(renderer, i) {
  if (envs[i]) return envs[i];
  const s = new THREE.Scene(), d = DEFS[i]; s.add(skyDome(skyUniforms({ ...d.sky, uDisc: Math.min(d.sky.uDisc, 6), uStars: 0 })));
  const f = new THREE.Mesh(new THREE.CircleGeometry(800, 24), new THREE.MeshBasicMaterial({ color: col(d.fg.gnd).multiplyScalar(i === 3 ? 0.25 : 0.55) })); f.rotation.x = -Math.PI / 2; f.position.y = -30; s.add(f);
  const g = new THREE.PMREMGenerator(renderer); envs[i] = g.fromScene(s, 0.03, 1, 2000).texture; g.dispose();
  return envs[i];
}

// ---------- the soft-focus backdrop ----------
export class Backdrop {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 1200); this.cam.position.set(0, 1.6, 0);
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.a = rt(); this.b = rt(); this.now = 0; this.next = -1; this.mix = 0; this.frame = 0;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { A: { value: this.a.texture }, B: { value: this.b.texture }, k: { value: 0 }, band: { value: 0.4 }, px: { value: new THREE.Vector2() } },
      vertexShader: 'uniform float band; varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.x, mix(1. - 2.*band, 1., uv.y), 0., 1.); }',
      fragmentShader: `uniform sampler2D A, B; uniform float k; uniform vec2 px; varying vec2 vUv;
        vec3 soft(sampler2D t){ vec3 s = texture2D(t, vUv).rgb; float w = 1.; for (int i = 1; i < 19; i++) { float f = float(i), r = sqrt(f / 18.); vec3 c = min(texture2D(t, vUv + vec2(cos(f*2.4), sin(f*2.4)) * r * px).rgb, vec3(6.)); float q = 1. + dot(c, vec3(.25)); s += c*q; w += q; } return s / w; }
        void main(){ vec3 c = soft(A); if (k > 0.) c = mix(c, soft(B), smoothstep(0., 1., k)); c *= mix(1., .86, smoothstep(.72, 1., vUv.y)); gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q);
  }
  // band = how much of the screen height, from the top, lies beyond the table
  resize(w, h, dpr, band) {
    band = Math.min(1, band + 0.012); const H = Math.max(8, h * band), s = Math.min(1, 0.72 * dpr) ;
    const W = Math.min(1500, Math.round(w * s)), k = W / w; for (const t of [this.a, this.b]) t.setSize(W, Math.max(8, Math.round(H * k)));
    const c = this.cam; c.aspect = w / H; c.fov = Math.min(36, 2 * Math.atan(1.05 / c.aspect) * 180 / Math.PI); c.updateProjectionMatrix(); c.projectionMatrix.elements[9] = -0.02; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.mat.uniforms.band.value = band; this.mat.uniforms.px.value.set(0.0042 / c.aspect * 1.3, 0.0055); this.frame = 0;
  }
  go(i, instant) { if (i === this.now && this.next < 0) return; if (instant) { this.now = i; this.next = -1; this.mix = 0; } else { if (this.next >= 0) this.now = this.next; this.next = i; this.mix = 0; } this.frame = 0; }
  render(t, dt) {
    const r = this.r, two = this.next >= 0;
    if (this.frame++ % 2 === 0 || two) {                 // far things move slowly: every other frame is plenty
      const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping ?? 0;
      const one = (i, rt) => { const w = world(i); w.update(t); r.setRenderTarget(rt); r.clear(); r.render(w.scene, this.cam); };
      one(this.now, this.a); if (two) one(this.next, this.b); r.setRenderTarget(null); r.toneMapping = tm;
    }
    if (two) { this.mix += dt / 2.6; if (this.mix >= 1) { this.now = this.next; this.next = -1; this.mix = 0; [this.a, this.b] = [this.b, this.a]; this.mat.uniforms.A.value = this.a.texture; this.mat.uniforms.B.value = this.b.texture; } }
    this.mat.uniforms.k.value = this.mix; r.render(this.scene, this.cam);
  }
}
