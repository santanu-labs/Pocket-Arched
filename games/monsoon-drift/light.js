// Monsoon Drift — light. One set of uniforms and shader code shared by everything in the world: sun and sky, two-step shadow maps
// (sharp near the car, soft far away), live reflections, wet-road reflections, and water ripples that are really simulated.
import * as THREE from '/vendor/three.min.js';
import { SKIES } from './config.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), u = value => ({ value });
export const NEAR = 34, FARS = 250, RIP = 30, RN = 192;

// a tile of road: r crack depth, g broad noise, b fine grain, a puddle map
export function roadTile(N = 512) {
  const d = new Uint8Array(N * N * 4), rnd = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const h = (a, b) => rnd(((a % p) + p) % p, ((b % p) + p) % p, s); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
  const fb = (x, y, p, s) => { let a = 0.5, t = 0; for (let o = 0; o < 5; o++) { t += a * vn(x * p, y * p, p, s + o); p *= 2; a *= 0.5; } return t; }, C = 5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const U = x / N, W = y / N, wx = U * C + (fb(U, W, 6, 3) - 0.5) * 0.9, wy = W * C + (fb(U, W, 6, 9) - 0.5) * 0.9; let a = 9, b = 9, ia = 0; const i = Math.floor(wx), j = Math.floor(wy);
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const I = ((i + p) % C + C) % C, J = ((j + q) % C + C) % C, dx = i + p + rnd(I, J, 1) - wx, dy = j + q + rnd(I, J, 2) - wy, l = Math.hypot(dx, dy); if (l < a) { b = a; a = l; ia = I + J * C; } else if (l < b) b = l; }
    const keep = fb(U, W, 3, 21), crack = Math.max(0, 1 - (b - a) / (0.05 + keep * 0.05)) * Math.min(1, Math.max(0, (keep - 0.52) * 8)), k = (y * N + x) * 4;
    d[k] = 255 * Math.min(1, crack); d[k + 1] = 255 * fb(U, W, 4, 5); d[k + 2] = 255 * (0.5 * vn(U * 128, W * 128, 128, 7) + 0.5 * rnd(x, y, 3)); d[k + 3] = 255 * fb(U, W, 3, 40);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export const U = {
  uTime: u(0), uCam: u(V3()), uSun: u(V3(0, 1, 0)), uSunCol: u(V3(1, 1, 1)), uSkyC: u(V3()), uLow: u(V3()), uGnd: u(V3()), uFog: u(0.001), uWet: u(0.5), uCloud: u(0.4), uRain: u(0),
  uS0: u(null), uS1: u(null), uM0: u(new THREE.Matrix4()), uM1: u(new THREE.Matrix4()), uEnv: u(null), uTile: u(null), uShot: u(null), uShotVP: u(new THREE.Matrix4()), uShotOn: u(0), uRip: u(null), uRipO: u(new THREE.Vector3(0, 0, 0)), uFine: u(1),
};
export const COMMON = `
  uniform float uTime, uFog, uWet, uCloud, uRain, uShotOn, uFine; uniform vec3 uCam, uSun, uSunCol, uSkyC, uLow, uGnd, uRipO; uniform highp sampler2D uS0, uS1; uniform sampler2D uTile, uShot, uRip; uniform mat4 uM0, uM1, uShotVP; uniform samplerCube uEnv;
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*vn(p); p = p*2.03 + 11.7; a *= .5; } return s; }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
  float pcf(highp sampler2D t, vec3 c, float r, float size, float j){ float s = 0., a = j*6.2832; for (int i = 0; i < 5; i++) { float q = a + float(i)*2.39996, l = sqrt((float(i) + .5)/5.)*r; vec2 o = c.xy + vec2(cos(q), sin(q))*l/size, g = o*size - .5, f = fract(g); vec2 b = (floor(g) + .5)/size, e = vec2(1./size, 0.); vec4 d = step(vec4(c.z), vec4(texture2D(t, b).r, texture2D(t, b + e.xy).r, texture2D(t, b + e.yx).r, texture2D(t, b + e.xx).r)); s += mix(mix(d.x, d.y, f.x), mix(d.z, d.w, f.x), f.y); } return s*.2; }
  // near map if the point is inside it, else the far one, blended at the seam
  float shade(vec3 p, vec3 n, vec2 fc){ float nl = 1. - clamp(dot(n, uSun), 0., 1.), j = ign(fc); vec3 a = (uM0*vec4(p + n*(.03 + .05*nl), 1.)).xyz; vec2 e = abs(a.xy - .5); float k = smoothstep(.49, .42, max(e.x, e.y)), s = 1.; if (k < 1.) { vec3 b = (uM1*vec4(p + n*(.25 + .45*nl), 1.)).xyz; vec2 g = abs(b.xy - .5); if (max(g.x, g.y) < .495 && b.z < 1.) s = pcf(uS1, b - vec3(0,0,.0012), 1.3, 1024., j); } if (k > 0. && a.z < 1.) s = mix(s, pcf(uS0, a - vec3(0,0,.0007), 1.5, 1024., j), k); return s; }
  float clouds(vec3 p){ vec2 q = p.xz + uSun.xz/max(uSun.y, .2)*300.; return 1. - uCloud*.75*smoothstep(.46, .66, fbm(q*.0052 + uTime*.006)); }
  vec3 skyCol(vec3 d){ float y = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 c = mix(uLow, uSkyC, pow(smoothstep(-.02, .55, y), .62)); c += uSunCol*(.045*pow(s, 5.) + .14*pow(s, 48.)); return c; }
  vec3 hemi(vec3 n){ return mix(uGnd, mix(uLow, uSkyC, .55), n.y*.5 + .5); }
  vec3 fogged(vec3 c, vec3 p){ vec3 d = p - uCam; float l = length(d); d /= l; float h = exp(-max(p.y + uCam.y, 0.)*.012), f = 1. - exp(-l*uFog*(.55 + h)); return mix(c, skyCol(vec3(d.x, max(d.y, .03), d.z))*.80, clamp(f, 0., 1.)); }
  // what a wet surface mirrors: last frame's picture where the ray finds something, else the sky and town around the car
  vec3 mirror(vec3 p, vec3 r, float rough, float j){ vec3 env = min(textureLod(uEnv, vec3(-r.x, r.yz), rough*5.).rgb, vec3(12.)); if (uShotOn < .5 || r.y < -.05) return env; float t = .4 + j*.14; vec3 q; vec2 v; float lost = 0.;
    for (int i = 0; i < 14; i++) { q = p + r*t; vec4 c = uShotVP*vec4(q, 1.); if (c.w < .3) break; v = c.xy/c.w*.5 + .5; if (v.x < 0. || v.x > 1. || v.y < 0. || v.y > 1.) break; float z = texture2D(uShot, v).a, dz = c.w - z; if (dz > .02 && dz < .35 + t*.42) { vec2 e = smoothstep(vec2(0.), vec2(.12), v)*smoothstep(vec2(1.), vec2(.88), v); return mix(env, min(texture2D(uShot, v).rgb, vec3(12.)), e.x*e.y); } t *= 1.42; } return env; }
  vec3 ripple(vec2 p){ vec2 q = (p - uRipO.xy)/${RIP}. + .5, e = vec2(1./${RN}., 0.); if (uRipO.z < .5 || q.x < .01 || q.x > .99 || q.y < .01 || q.y > .99) return vec3(0.); float f = smoothstep(.5, .4, max(abs(q.x - .5), abs(q.y - .5))); return vec3(texture2D(uRip, q + e.xy).r - texture2D(uRip, q - e.xy).r, texture2D(uRip, q + e.yx).r - texture2D(uRip, q - e.yx).r, texture2D(uRip, q).r)*f; }
  float ggx(float nh, float a){ float d = nh*nh*(a*a - 1.) + 1.; return a*a/(3.1416*d*d); }
`;
export const mat = (vertexShader, fragmentShader, o = {}) => { const { uniforms = {}, ...rest } = o; return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader, fragmentShader: COMMON + fragmentShader, ...rest }); };

export class Light {
  constructor(r, scene) {
    this.r = r; this.scene = scene; U.uTile.value = roadTile(); const dt = n => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; return t; };
    this.t = [dt(1024), dt(1024)]; U.uS0.value = this.t[0].depthTexture; U.uS1.value = this.t[1].depthTexture; this.c = [new THREE.OrthographicCamera(-NEAR / 2, NEAR / 2, NEAR / 2, -NEAR / 2, 1, 260), new THREE.OrthographicCamera(-FARS / 2, FARS / 2, FARS / 2, -FARS / 2, 1, 520)]; this.c[0].layers.enable(1); this.casters = []; this.farAt = V3(1e9);
    const leaf = u(null); this.leaf = leaf; const vs = (uv) => `${uv ? 'varying vec2 vU;' : ''} void main(){ ${uv ? 'vU = uv;' : ''} vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }`; this.flat = new THREE.ShaderMaterial({ vertexShader: vs(false), fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', side: THREE.DoubleSide, colorWrite: false }); this.leafy = new THREE.ShaderMaterial({ uniforms: { t: leaf }, vertexShader: vs(true), fragmentShader: 'varying vec2 vU; uniform sampler2D t; void main(){ if (texture2D(t, vU).a < .4) discard; gl_FragColor = vec4(1.); }', side: THREE.DoubleSide, colorWrite: false });
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eye = new THREE.CubeCamera(0.4, 330, this.cube); this.face = 0; U.uEnv.value = null; this.black = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType });
    const rt = () => new THREE.WebGLRenderTarget(RN, RN, { type: THREE.HalfFloatType, depthBuffer: false }); this.rip = [rt(), rt()]; this.drops = Array.from({ length: 16 }, () => new THREE.Vector4()); this.nd = 0; this.ro = new THREE.Vector2(); this.sim = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { A: u(null), o: u(new THREE.Vector2()), d: u(this.drops), n: u(0) }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D A; uniform vec2 o; uniform vec4 d[16]; uniform float n; varying vec2 v; vec2 g(vec2 p){ if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return vec2(0.); return texture2D(A, p).rg; } void main(){ vec2 q = v + o, e = vec2(1./${RN}., 0.); vec2 c = g(q); float l = g(q + e.xy).r + g(q - e.xy).r + g(q + e.yx).r + g(q - e.yx).r; float h = (l*.5 - c.g)*.982; h = mix(h, c.r, .06); for (int i = 0; i < 16; i++) { if (float(i) >= n) break; vec2 w = (v - d[i].xy)*${RIP}.; h += d[i].w*exp(-dot(w, w)/(d[i].z*d[i].z)); } vec2 b = smoothstep(vec2(0.), vec2(.05), v)*smoothstep(vec2(1.), vec2(.95), v); gl_FragColor = vec4(clamp(h, -.6, .6)*b.x*b.y, c.r*b.x*b.y, 0., 1.); }` });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sim); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.PerspectiveCamera(); this.simT = 0;
  }
  sky(k) { const s = SKIES[k]; U.uSun.value.set(...s.sun).normalize(); U.uSunCol.value.set(...s.light); U.uSkyC.value.set(...s.sky); U.uLow.value.set(...s.low); U.uGnd.value.set(...s.ground); U.uFog.value = s.fog; U.uWet.value = s.wet; U.uCloud.value = s.cloud; U.uRain.value = s.rain; this.farAt.set(1e9, 0, 0); this.warm = false; }
  cast(o, leafy) { o.userData.leafy = leafy; this.casters.push(o); }
  aim(i, p, size) {                                                      // follow the car in whole texels, so edges don't shimmer
    const c = this.c[i], s = U.uSun.value, x = V3().crossVectors(V3(0, 1, 0), s).normalize(), y = V3().crossVectors(s, x), k = size / 1024, a = Math.round(p.dot(x) / k) * k, b = Math.round(p.dot(y) / k) * k, d = p.dot(s); const at = x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(s, d);
    c.up.copy(y); c.position.copy(at).addScaledVector(s, i ? 260 : 130); c.lookAt(at); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); (i ? U.uM1 : U.uM0).value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
  shadows(car, fwd) {
    const r = this.r, all = this.scene.children, vis = all.map(o => o.visible), keep = this.casters.map(o => o.material), set = new Set(this.casters); all.forEach(o => { if (!set.has(o)) o.visible = false; }); this.casters.forEach(o => { o.material = o.userData.leafy ? this.leafy : this.flat; }); const ac = r.autoClear; r.autoClear = true;
    const p = car.clone().addScaledVector(fwd, 9); this.aim(0, p, NEAR); r.setRenderTarget(this.t[0]); r.render(this.scene, this.c[0]); const f = car.clone().addScaledVector(fwd, 82); if (f.distanceTo(this.farAt) > 16) { this.farAt.copy(f); this.aim(1, f, FARS); this.casters.forEach(o => { if (o.userData.small) o.visible = false; }); r.setRenderTarget(this.t[1]); r.render(this.scene, this.c[1]); }
    this.casters.forEach((o, i) => { o.material = keep[i]; }); all.forEach((o, i) => { o.visible = vis[i]; }); r.setRenderTarget(null); r.autoClear = ac;
  }
  // one side of the reflection cube per picture
  reflect(at, hide, faces = 1) { const r = this.r, e = this.eye, vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); U.uEnv.value = this.black.texture; const shot = U.uShotOn.value; U.uShotOn.value = 0; e.position.copy(at); e.position.y += 0.75; if (e.coordinateSystem !== r.coordinateSystem) { e.coordinateSystem = r.coordinateSystem; e.updateCoordinateSystem(); } e.updateMatrixWorld(true); if (!this.warm) { faces = 6; this.face = 0; this.warm = true; } const cam = U.uCam.value.clone(); U.uCam.value.copy(e.position); for (let i = 0; i < faces; i++) { this.cube.texture.generateMipmaps = this.face === 5; r.setRenderTarget(this.cube, this.face); r.clear(); r.render(this.scene, e.children[this.face]); this.face = (this.face + 1) % 6; } U.uCam.value.copy(cam); r.setRenderTarget(null); hide.forEach((o, i) => { o.visible = vis[i]; }); U.uEnv.value = this.cube.texture; U.uShotOn.value = shot; }
  drop(x, z, size, push) { if (this.nd < 16) this.drops[this.nd++].set(x, z, size, push); }
  ripples(dt, x, z, on) {
    if (!on) { U.uRipO.value.z = 0; this.nd = 0; return; } const fresh = !U.uRipO.value.z; this.simT += dt; let n = Math.min(3, Math.floor(this.simT * 60)); this.simT -= n / 60; if (this.simT > 0.05) this.simT = 0; if (!n && !fresh) return; const k = RIP / RN, nx = Math.round(x / k) * k, nz = Math.round(z / k) * k, S = this.sim.uniforms, r = this.r; if (fresh) for (const t of this.rip) { r.setRenderTarget(t); r.clear(); }
    for (let i = 0; i < n; i++) { S.A.value = this.rip[0].texture; S.o.value.set(i ? 0 : (nx - this.ro.x) / RIP, i ? 0 : (nz - this.ro.y) / RIP); for (let j = 0; j < this.nd && !i; j++) { const d = this.drops[j]; d.x = (d.x - nx) / RIP + 0.5; d.y = (d.y - nz) / RIP + 0.5; } S.n.value = i ? 0 : this.nd; r.setRenderTarget(this.rip[1]); r.render(this.qs, this.qc); this.rip.reverse(); if (!i) this.ro.set(nx, nz); }
    if (n) this.nd = 0; r.setRenderTarget(null); U.uRip.value = this.rip[0].texture; U.uRipO.value.set(this.ro.x, this.ro.y, 1);
  }
}
