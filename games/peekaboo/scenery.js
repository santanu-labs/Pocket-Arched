// The magic door, the hiding places, sparkles and prints, and the meadow used when there is no camera.
import * as THREE from '/vendor/three.min.js';
import { Sculpt, PAINT } from '/games/timber/sculpt.js';
import { grain, tex } from '/games/timber/wood.js';
import { world, DEFS, skyDome, skyUniforms, Flora } from '/games/timber/worlds.js';
import { FLOOR, DOOR_DIST } from './config.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), R = Math.random, TAU = Math.PI * 2;
export const polar = (a, d, y) => V(Math.sin(a) * d, y, -Math.cos(a) * d);
export const facing = p => Math.atan2(-p.x, -p.z);
const canvas = (s, f) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); return tex(c, { aniso: 4 }); };
const glowTex = (a, b) => canvas(128, (g, s) => { const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, a); q.addColorStop(0.35, b); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });
const shadeMat = new THREE.MeshBasicMaterial({ map: glowTex('rgba(10,6,14,.62)', 'rgba(10,6,14,.34)'), transparent: true, depthWrite: false }), shadeGeo = new THREE.PlaneGeometry(1, 1); shadeGeo.rotateX(-Math.PI / 2);
export function shade(w, d = w * 0.8) { const m = new THREE.Mesh(shadeGeo, shadeMat); m.scale.set(w, 1, d); m.renderOrder = -2; return m; }

// ---------- hiding places ----------
const leaves = (S, pal, n, rx, ry, rz, y, s) => { for (let i = 0; i < n; i++) { const u = 1 - 1.5 * (i / n), q = Math.sqrt(Math.max(0, 1 - u * u)), a = i * 2.4; S.blob(pal[Math.floor(R() * pal.length)], [Math.cos(a) * q * rx, y + u * ry, Math.sin(a) * q * rz], [s * (0.8 + R() * 0.5), s * 0.22, s * (0.5 + R() * 0.3)], [(R() - 0.5) * 1.4 + 0.5 * Math.sin(a), -a, (R() - 0.5) * 1.2], { jitter: 0.3 }); } };
const G = ['#5f9a45', '#75b152', '#4d8640', '#8cc25f'];
const MAKE = {
  bush(S) { S.ball('#3c6b35', [0, 0.62, 0], [1.05, 0.72, 0.62]); leaves(S, G, 170, 1.18, 0.86, 0.76, 0.66, 0.2); for (let i = 0; i < 9; i++) { const a = i * 0.7 - 2.6; S.ball(['#ff9fc0', '#ffd35c', '#ffffff'][i % 3], [Math.sin(a) * 0.95, 0.62 + Math.cos(i * 2.1) * 0.5, 0.62 - Math.abs(Math.sin(a)) * 0.25], 0.075); } },
  stump(S) { S.stick('#7a563a', [0, 0, 0], [0, 1.15, 0], 0.82, 0.66, 18).stick('#e0b57e', [0, 1.14, 0], [0, 1.17, 0], 0.62, 0.6, 18); for (const r of [0.46, 0.3, 0.14]) S.stick('#c08f58', [0, 1.165, 0], [0, 1.172 + (0.5 - r) * 0.02, 0], r, r, 18).stick('#e0b57e', [0, 1.166, 0], [0, 1.176 + (0.5 - r) * 0.02, 0], r - 0.05, r - 0.05, 18); for (let i = 0; i < 7; i++) S.ball('#6b4a31', [Math.cos(i * 0.9) * 0.76, 0.12, Math.sin(i * 0.9) * 0.76], [0.2, 0.2, 0.2]); for (const [x, z, s] of [[-0.55, 0.62, 1], [-0.32, 0.75, 0.7]]) S.stick('#f7ecd8', [x, 0, z], [x, 0.34 * s, z], 0.07 * s, 0.055 * s, 8).ball('#dd4a36', [x, 0.34 * s, z], [0.2 * s, 0.13 * s, 0.2 * s]).ball('#fff', [x + 0.05, 0.43 * s, z + 0.09 * s], 0.03); leaves(S, G, 26, 0.95, 0.12, 0.85, 0.1, 0.18); },
  gift(S) { S.box('#e35d5b', [0, 0.52, 0], [1.55, 1.04, 0.95], [0, 0.18, 0]).box('#c94a4d', [0, 1.1, 0], [1.68, 0.2, 1.06], [0, 0.18, 0]).box('#ffd35c', [0, 0.6, 0], [0.26, 1.23, 1.1], [0, 0.18, 0]); for (const s of [-1, 1]) S.ball('#ffd35c', [s * 0.24, 1.32, 0], [0.27, 0.15, 0.13], [0, 0, s * 0.5]); S.ball('#f2b93a', [0, 1.27, 0], 0.11); },
  basket(S) { for (let k = 0; k < 6; k++) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = 0.7 + k * 0.05 + ((i + k) & 1 ? 0.035 : 0); S.blob((i + k) & 1 ? '#c8924f' : '#a97438', [Math.cos(a) * r, 0.1 + k * 0.17, Math.sin(a) * r * 0.72], [0.12, 0.09, 0.1]); } leaves(S, ['#ff9d3c', '#e8632d', '#f7c23f'], 40, 0.85, 0.14, 0.6, 1.02, 0.16); },
  branch(S) { S.stick('#6f4e35', [-1.5, -0.2, -0.1], [0.2, -0.09, 0], 0.13, 0.1, 9).stick('#6f4e35', [0.2, -0.09, 0], [1.35, 0.1, -0.1], 0.1, 0.05, 9).stick('#6f4e35', [-0.7, -0.14, 0], [-1.05, 0.45, 0.1], 0.06, 0.03, 7).stick('#6f4e35', [0.75, 0, 0], [1.05, -0.42, 0.1], 0.05, 0.025, 7); for (const [x, y] of [[-1.5, -0.12], [-1.08, 0.5], [1.35, 0.16], [1.06, -0.44], [-1.25, 0.2]]) for (let i = 0; i < 9; i++) S.blob(G[i % 4], [x + (R() - 0.5) * 0.5, y + (R() - 0.5) * 0.36, (R() - 0.4) * 0.4], [0.2, 0.04, 0.1], [R() - 0.5, R() * 6, R() - 0.5]); },
  hang(S) { S.stick('#54423a', [-1.4, 0.2, 0], [1.4, 0.12, 0], 0.13, 0.08, 9).stick('#54423a', [-0.8, 0.18, 0], [-1.1, 0.7, 0], 0.06, 0.03, 7); for (const x of [-1.35, -1, 1.1, 1.4]) for (let i = 0; i < 8; i++) S.blob(['#4f7f5c', '#3f6b52'][i & 1], [x + (R() - 0.5) * 0.4, 0.1 - R() * 0.4, (R() - 0.5) * 0.3], [0.17, 0.04, 0.09], [R(), R() * 6, R()]); },
  puddle(S) { S.ball('#4fa7c9', [0, 0.01, 0], [1.6, 0.03, 1.15]).ball('#8ad3e6', [-0.2, 0.025, 0.1], [1.1, 0.025, 0.7]).ball('#c9f0f7', [-0.55, 0.045, 0.35], [0.3, 0.012, 0.12]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + R() * 0.3; S.ball(['#9a9aa0', '#b7ab99', '#7f858c'][i % 3], [Math.cos(a) * 1.62, 0.06, Math.sin(a) * 1.17], [0.2 + R() * 0.12, 0.11, 0.16]); } for (let i = 0; i < 9; i++) S.stick('#6d9a45', [-1.5 + R() * 0.4, 0, -0.5 + R() * 0.4], [-1.6 + R() * 0.6, 0.9 + R() * 0.5, -0.5 + R() * 0.3], 0.035, 0.012, 5); },
  pads(S) { S.ball('#4e9a4a', [0, 0.03, 0], [0.75, 0.045, 0.6]).ball('#64b257', [0, 0.05, 0], [0.62, 0.04, 0.48]); for (let i = 0; i < 6; i++) S.blob('#ffc4dc', [0.55 + Math.cos(i) * 0.09, 0.14, 0.3 + Math.sin(i) * 0.09], [0.06, 0.09, 0.06]); S.ball('#ffd95c', [0.55, 0.17, 0.3], 0.05); },
};
const geos = {};
export class Prop {
  constructor(kind, pos) {
    if (!geos[kind]) { const S = new Sculpt(); MAKE[kind](S); geos[kind] = S.geometry(); }
    this.kind = kind; this.root = new THREE.Group(); this.mesh = new THREE.Mesh(geos[kind], PAINT); this.root.add(this.mesh); this.root.position.copy(pos); this.root.rotation.y = facing(pos); this.k = 0; this.to = 1; this.wob = 0;
    if (!['branch', 'hang', 'pads', 'puddle'].includes(kind)) { const s = shade(3.4, 2.4); s.position.y = 0.012; this.root.add(s); } this.root.scale.setScalar(0.001);
  }
  shake() { this.wob = 0.55; }
  update(dt, t) { this.k += Math.sign(this.to - this.k) * Math.min(Math.abs(this.to - this.k), dt * 2.8); const k = this.k, e = this.to ? 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2 : k * k; this.root.scale.setScalar(Math.max(0.001, e)); this.wob = Math.max(0, this.wob - dt); this.mesh.rotation.z = Math.sin(t * 38) * 0.07 * this.wob; return this.to || k > 0; }
}

// ---------- sparkles ----------
export class Sparkle {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.b = [...Array(n)].map(() => ({ l: 0, p: V(0, 0, 0), v: V(0, 0, 0), c: new THREE.Color(), s: 0, g: 0, m: 1 }));
    const g = this.g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['col', 3], ['size', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { H: { value: 800 } },
      vertexShader: 'attribute vec3 col; attribute float size; uniform float H; varying vec3 c; void main(){ c = col; vec4 q = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q; gl_PointSize = size*H*projectionMatrix[1][1]/max(.3,-q.z); }',
      fragmentShader: 'varying vec3 c; void main(){ vec2 p = abs(gl_PointCoord-.5)*2.; float d = length(p), s = max(smoothstep(.55,0.,d), smoothstep(.22,0.,min(p.x,p.y))*smoothstep(1.,.1,d)); if (s < .02) discard; gl_FragColor = vec4(c, s); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m);
  }
  burst(p, n, cols, { speed = 2, size = 0.16, up = 1.2, grav = -1.6, life = 1, spread = 0.3 } = {}) { for (let i = 0; i < n; i++) { const b = this.b[this.i++ % this.n], a = R() * TAU, u = R() * 2 - 1, q = Math.sqrt(1 - u * u) * speed * (0.4 + R() * 0.6); b.l = b.m = life * (0.6 + R() * 0.7); b.p.set(p.x + (R() - 0.5) * spread, p.y + (R() - 0.5) * spread, p.z + (R() - 0.5) * spread); b.v.set(Math.cos(a) * q, u * speed * 0.6 + up, Math.sin(a) * q); b.c.set(cols[Math.floor(R() * cols.length)]); b.s = size * (0.5 + R()); b.g = grav; } }
  update(dt, H) { const P = this.g.attributes.position, C = this.g.attributes.col, S = this.g.attributes.size; this.b.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y += b.g * dt; b.v.multiplyScalar(1 - dt * 1.2); b.p.addScaledVector(b.v, dt); } P.setXYZ(i, b.p.x, b.p.y, b.p.z); C.setXYZ(i, b.c.r, b.c.g, b.c.b); S.setX(i, b.l > 0 ? b.s * Math.min(1, b.l / b.m * 2.5) : 0); }); P.needsUpdate = C.needsUpdate = S.needsUpdate = true; this.m.material.uniforms.H.value = H / 2; }
}

// ---------- paw prints ----------
const paw = canvas(64, g => { g.fillStyle = 'rgba(255,214,120,.95)'; g.shadowColor = 'rgba(255,170,60,.9)'; g.shadowBlur = 7; for (const [x, y, r, q] of [[32, 41, 12, 10], [16, 26, 6, 7], [27, 17, 6, 7], [40, 18, 6, 7], [50, 28, 6, 7]]) { g.beginPath(); g.ellipse(x, y, r, q, 0, 0, 7); g.fill(); } });
export class Prints {
  constructor(scene) { this.i = 0; this.m = [...Array(36)].map(() => { const m = new THREE.Mesh(shadeGeo, new THREE.MeshBasicMaterial({ map: paw, transparent: true, opacity: 0, depthWrite: false })); m.scale.setScalar(0.42); m.renderOrder = -1; m.visible = false; scene.add(m); return m; }); }
  add(p, yaw) { const m = this.m[this.i++ % 36]; m.position.set(p.x + (this.i & 1 ? 0.13 : -0.13) * Math.cos(yaw), FLOOR + 0.02, p.z - (this.i & 1 ? 0.13 : -0.13) * Math.sin(yaw)); m.rotation.y = yaw + Math.PI; m.material.opacity = 1; m.visible = true; }
  update(dt) { for (const m of this.m) if (m.visible) { m.material.opacity -= dt / 9; if (m.material.opacity <= 0) m.visible = false; } }
}

// little signs over an animal's head
const signTex = {}; export function sign(ch) { signTex[ch] ||= canvas(96, (g, s) => { g.font = '800 70px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#3a2413'; g.strokeText(ch, s / 2, s / 2); g.fillStyle = '#ffe08a'; g.fillText(ch, s / 2, s / 2); }); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex[ch], transparent: true, depthWrite: false, depthTest: false })); m.renderOrder = 15; return m; }

// ---------- the door ----------
export class Door {
  constructor(renderer, scene) {
    this.r = renderer; this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.open = 0; this.grow = 0; this.to = 0; this.growTo = 0;
    const W = 1.22, H = 2.35, arch = (w, h, half) => { const s = new THREE.Shape(); if (half) { s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h + w); s.absarc(w, h, w, Math.PI / 2, Math.PI, false); s.lineTo(0, 0); } else { s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h); s.absarc(0, h, w, 0, Math.PI, false); s.lineTo(-w, 0); } return s; };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.cam = new THREE.PerspectiveCamera(62, 1, 0.1, 1200); this.cam.position.set(0, 1.6, 0);
    this.glass = new THREE.Mesh(new THREE.ExtrudeGeometry(arch(W, H), { depth: 0.01, bevelEnabled: false, curveSegments: 24 }), new THREE.ShaderMaterial({ uniforms: { T: { value: this.rt.texture }, S: { value: new THREE.Vector2(1, 1) }, k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D T; uniform vec2 S; uniform float k, t; varying vec2 p; void main(){ vec3 c = texture2D(T, gl_FragCoord.xy / S).rgb; float e = ${W.toFixed(2)} - (p.y > ${H.toFixed(2)} ? length(vec2(p.x, p.y - ${H.toFixed(2)})) : abs(p.x)); e = min(e, p.y); float g = exp(-e * 7.) * (1. + .25 * sin(p.y * 5. + t * 3.)); c = mix(vec3(1.6, 1.15, .55), c, k) + vec3(1.5, .85, .3) * g; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.glass.position.z = -0.12; this.root.add(this.glass);
    const wood = tex(grain({ l: '#c98a50', d: '#8a5227', f: 6, w: 1 }, 256, 41, 1), { repeat: [0.7, 0.5] }), lm = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5, envMapIntensity: 0.8 }), brass = new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.25, metalness: 0.6 });
    this.leaf = [-1, 1].map(s => { const h = new THREE.Group(), m = new THREE.Mesh(new THREE.ExtrudeGeometry(arch(W, H, true), { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 16 }), lm); h.position.x = s * W; if (s > 0) { h.scale.x = -1; } const k = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), brass); k.position.set(W - 0.2, 1.45, 0.2); h.add(m, k); this.root.add(h); return h; }); lm.side = THREE.DoubleSide; brass.side = THREE.DoubleSide;
    const S = new Sculpt(), n = 34; let prev = null; for (let i = 0; i <= n; i++) { const L = H * 2 + Math.PI * (W + 0.16), d = i / n * L, x0 = W + 0.16, q = d < H ? [-x0, d] : d < H + Math.PI * x0 ? [-Math.cos((d - H) / x0) * x0, H + Math.sin((d - H) / x0) * x0] : [x0, Math.max(0, H - (d - H - Math.PI * x0))]; const p = [q[0], q[1], 0.02]; if (prev) S.stick('#8d5d38', prev, p, 0.17, 0.17, 9); prev = p; if (i % 2) for (let j = 0; j < 5; j++) S.blob(G[(i + j) % 4], [p[0] + (R() - 0.5) * 0.42, p[1] + (R() - 0.5) * 0.3, 0.12 + R() * 0.16], [0.17, 0.045, 0.095], [R() - 0.5, R() * 6, R() - 0.5]); if (i % 3 === 1) { const c = ['#ff8fb4', '#ffd35c', '#fff4e6', '#a98bea'][i % 4]; for (let j = 0; j < 5; j++) S.blob(c, [p[0] + Math.cos(j * 1.26) * 0.09, p[1] + Math.sin(j * 1.26) * 0.09, 0.3], [0.075, 0.075, 0.04]); S.ball('#ffb52e', [p[0], p[1], 0.33], 0.05); } }
    S.ball('#a5a0a0', [0, 0.02, 0.35], [1.75, 0.09, 0.62]).ball('#c4bdb6', [0, 0.06, 0.35], [1.6, 0.07, 0.52]); this.root.add(new THREE.Mesh(S.geometry(), PAINT)); const sh = shade(5, 2.6); sh.position.set(0, 0.01, 0.3); this.root.add(sh);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,214,130,.75)', 'rgba(255,170,70,.25)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.halo.scale.set(8.5, 9.5, 1); this.halo.position.set(0, 1.9, -0.5); this.halo.renderOrder = -3; this.root.add(this.halo);
  }
  place(a, w) { this.angle = a; this.world = w; this.root.position.copy(polar(a, DOOR_DIST, FLOOR)); this.root.rotation.y = -a; this.root.visible = true; this.root.scale.setScalar(0.001); this.grow = this.open = this.to = 0; this.growTo = 1; }
  get mouth() { return polar(this.angle, DOOR_DIST - 0.4, FLOOR); }
  resize(w, h) { const k = Math.min(1, 900 / Math.max(w, h)); this.rt.setSize(Math.round(w * k), Math.round(h * k)); this.glass.material.uniforms.S.value.set(w, h); }
  update(dt, t) {
    this.grow += Math.sign(this.growTo - this.grow) * Math.min(Math.abs(this.growTo - this.grow), dt * 1.3); this.open += Math.sign(this.to - this.open) * Math.min(Math.abs(this.to - this.open), dt * 0.85); if (this.grow <= 0 && !this.growTo) this.root.visible = false;
    const g = this.grow, e = 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2; this.root.scale.set(Math.max(0.001, e), Math.max(0.001, this.growTo ? e : g * g), Math.max(0.001, e)); const o = this.open * this.open * (3 - 2 * this.open), u = this.glass.material.uniforms;
    this.leaf[0].rotation.y = -o * 1.95; this.leaf[1].rotation.y = o * 1.95; u.k.value = Math.min(1, o * 1.4); u.t.value = t; this.halo.material.opacity = (0.25 + 0.6 * o) * (0.9 + Math.sin(t * 2.3) * 0.1);
  }
  // draw the place beyond, seen from where the player looks
  peer(cam, t) {
    if (!this.root.visible || this.open < 0.02) return; const c = this.cam; c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix(); c.quaternion.setFromAxisAngle(V(0, 1, 0), this.angle).multiply(cam.quaternion);
    const d = cam.getWorldDirection(V(0, 0, 0)), f = d.dot(polar(this.angle, 1, 0)); if (f < 0.35) return; const r = this.r, w = world(this.world), tm = r.toneMapping, a = r.getClearAlpha(); w.update(t); r.toneMapping = THREE.NoToneMapping; r.setClearAlpha(1); r.setRenderTarget(this.rt); r.clear(); r.render(w.scene, c); r.setRenderTarget(null); r.toneMapping = tm; r.setClearAlpha(a);
  }
}

// ---------- a clearing all around you, for playing without the camera ----------
export class Meadow {
  constructor() { this.s = {}; }
  build(i) {
    const night = i === 3, d = DEFS[i], s = new THREE.Scene(), u = skyUniforms({ ...d.sky, uCloud: 0.5 }), warm = i === 2; const dome = skyDome(u); dome.material.fragmentShader = dome.material.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'); s.add(dome); s.fog = new THREE.Fog(d.fog[0], 18, warm ? 95 : 150);
    const sun = new THREE.DirectionalLight(d.sun[0], d.sun[1] * (night ? 1.9 : 1)); sun.position.set(5, 9, 4); s.add(sun, new THREE.HemisphereLight(d.hemi[0], d.hemi[1], d.hemi[2] * (night ? 3.2 : 1.15)));
    const gc = document.createElement('canvas'); gc.width = gc.height = 512; const g = gc.getContext('2d'), pal = night ? ['#26483d', '#305a48', '#1e3b35', '#3a6a52'] : warm ? ['#8f7a3a', '#c9702c', '#e0a03a', '#7c8a3c', '#a94a22'] : ['#7fa546', '#8fb550', '#6d9539', '#a3c162']; g.fillStyle = pal[0]; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 3000; k++) { g.fillStyle = pal[1 + Math.floor(R() * (pal.length - 1))]; g.globalAlpha = 0.5; const x = R() * 512, y = R() * 512; for (const o of [0, 512, -512]) { g.beginPath(); g.ellipse(x + o, y, 3 + R() * 5, 2, R() * 6, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + o, 3 + R() * 5, 2, R() * 6, 0, 7); g.fill(); } }
    const fl = new THREE.Mesh(new THREE.CircleGeometry(200, 40), new THREE.MeshStandardMaterial({ map: tex(gc, { repeat: [70, 70] }), roughness: 1 })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    const green = night ? ['#2f5a4a', '#3a6a52', '#274d44'] : warm ? ['#e08a2c', '#d9632a', '#efb23a', '#c2482a'] : ['#6d9a3c', '#85ad47', '#5b8a37', '#98b852'], grass = night ? ['#3d7058', '#4a8063'] : warm ? ['#b98f3e', '#8f9a45', '#c9a64d'] : green;
    for (let w = 0; w < 2; w++) { const F = new Flora(60 + w * 7 + i), q = F.R, wedge = new THREE.Group(), at = (lo, hi) => { const a = (q() - 0.5) * 1.57, r = lo + q() * (hi - lo); return [Math.sin(a) * r, -Math.cos(a) * r]; };
      for (let k = 0; k < 46; k++) { const [x, z] = at(9, 19); F.tuft(x, z, 0.8 + q() * 0.5, grass, 0, 1); } for (let k = 0; k < 9; k++) { const [x, z] = at(12, 19); F.crown(x, 0.5, z, 1 + q() * 0.5, green, 15); if (!warm) F.crown(x, 0.9, z + 0.3, 0.8, night ? ['#c9d8ff', '#9fb8ff'] : [['#fff', '#f3f0ff'], ['#f4a3c1', '#ee6f9f'], ['#ffd54a', '#ffbe2e']][k % 3], 8, 0.35); }
      for (let k = 0; k < 5; k++) { const [x, z] = at(20, 30); F.tree(x, z, 11 + q() * 5, 4.4, green, warm && k % 2 ? '#e8dfd0' : '#5d4735', { blobs: 7, n: 13 }); } for (let k = 0; k < 9; k++) { const [x, z] = at(34, 62); F.tree(x, z, 13 + q() * 6, 5.5, green, '#5d4735', { blobs: 5, n: 8 }); }
      F.into(wedge); wedge.rotation.y = w * Math.PI / 2; const c = wedge.clone(); c.rotation.y += Math.PI; s.add(wedge, c); }
    for (const [r, h, c, k] of [[92, 9, green[0], 5], [135, 19, green[2], 3]]) { const P = [], C = [], I = [], a = new THREE.Color(c).lerp(s.fog.color, r > 100 ? 0.72 : 0.5), n = 120; for (let j = 0; j <= n; j++) { const t = j / n * TAU, y = h * (0.62 + 0.24 * Math.sin(t * k + r) + 0.14 * Math.sin(t * k * 2.6 + 1)); for (const [yy, m] of [[y, 1], [-1, 0.55]]) { P.push(Math.cos(t) * r, yy, Math.sin(t) * r); const q = a.clone().lerp(s.fog.color, 1 - m); C.push(q.r, q.g, q.b); } if (j < n) { const q = j * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g2.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g2.setIndex(I); s.add(new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }))); }
    s.position.y = FLOOR; return { s, u };
  }
  render(r, i, cam, t) { const m = this.s[i] ||= this.build(i); m.u.uT.value = t; r.render(m.s, cam); }
}
