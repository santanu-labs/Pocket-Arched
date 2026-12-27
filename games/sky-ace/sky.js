// Sky Ace — sky, light, haze and clouds. One atmosphere function in GLSL is shared by the sky,
// the terrain, the sea and the clouds, so the horizon always matches.
import * as THREE from '/vendor/three.min.js';
import { SUN } from './config.js';

const D2R = Math.PI / 180;
export const sunDir = new THREE.Vector3(
  Math.sin(SUN.azimuth * D2R) * Math.cos(SUN.elevation * D2R),
  Math.sin(SUN.elevation * D2R),
  -Math.cos(SUN.azimuth * D2R) * Math.cos(SUN.elevation * D2R)).normalize();

// Light, in linear colour (ACES tone mapping brings it to the screen).
export const LIGHT = {
  sun: new THREE.Color(1.0, 0.80, 0.56).multiplyScalar(3.3),
  sky: new THREE.Color(0.25, 0.36, 0.56),
  bounce: new THREE.Color(0.16, 0.14, 0.10),
  zenith: new THREE.Color(0.10, 0.26, 0.62),
  horizon: new THREE.Color(0.78, 0.74, 0.70),
  glow: new THREE.Color(1.0, 0.62, 0.32),
};

// Shared uniforms: every material that uses the atmosphere reads these same objects.
export const U = {
  uSunDir: { value: sunDir },
  uSunCol: { value: LIGHT.sun },
  uSkyCol: { value: LIGHT.sky },
  uBounce: { value: LIGHT.bounce },
  uZenith: { value: LIGHT.zenith },
  uHorizon: { value: LIGHT.horizon },
  uGlow: { value: LIGHT.glow },
  uCam: { value: new THREE.Vector3() },
  uFog: { value: 1 / 17000 },
  uTime: { value: 0 },
};

export const ATMOS_GLSL = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSkyCol, uBounce, uZenith, uHorizon, uGlow, uCam;
uniform float uFog, uTime;
// Sunlight scattered by air (Rayleigh: blue, all round) and by haze (Mie: warm, around the sun).
const vec3 AIR = vec3(0.052, 0.118, 0.275);     // how much each colour scatters, straight up
const float HAZE = 0.022;
vec3 scatter(float mu, vec3 tau, float mass) {
  float pr = 0.0597 * (1.0 + mu * mu);
  float g = 0.78, pm = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  vec3 sunT = exp(-(AIR + HAZE) * 2.7);          // the low sun is already warm when it gets here
  vec3 through = exp(-tau);
  vec3 single = (AIR * pr + HAZE * pm) / (AIR + HAZE) * sunT * 12.0;
  vec3 multi = vec3(0.15, 0.27, 0.52) * 0.55;    // light bounced around many times
  return single * (1.0 - through) + multi * (1.0 - exp(-tau * 0.85));
}
vec3 skyColor(vec3 dir) {
  float h = max(dir.y, 0.0), mass = 1.0 / (h + 0.11);
  vec3 col = scatter(dot(dir, uSunDir), (AIR + HAZE) * mass, mass);
  return dir.y < 0.0 ? mix(col, col * 0.8, min(1.0, -dir.y * 5.0)) : col;
}
// Aerial perspective: blue light is lost first and scattered in first, so far mountains turn blue,
// and gold toward the sun. A second, thin layer of mist lies in the valleys.
vec3 applyFog(vec3 col, vec3 wp) {
  vec3 d = wp - uCam;
  float dist = length(d);
  vec3 dir = d / max(dist, 1.0);
  float hAvg = max(0.0, mix(uCam.y, wp.y, 0.5));
  vec3 tau = (AIR * 1.5 + HAZE) * dist * uFog * 3.1 * exp(-hAvg / 3400.0);
  float k = dir.y / 260.0, low = 1.7e-5 * exp(-max(uCam.y, 0.0) / 260.0) * (abs(k) > 1e-7 ? (1.0 - exp(-dist * k)) / k : dist);
  tau += clamp(low, 0.0, 1.6) * 0.8;
  vec3 inn = scatter(dot(normalize(vec3(dir.x, max(dir.y, 0.0) * 0.3, dir.z)), uSunDir), tau, 1.0);
  return col * exp(-tau) + inn;
}
`;

// A tileable noise texture: three octaves of value noise in R, G and B at different scales.
export function makeNoiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const layer = (cells, seed) => {
    const g = new Float32Array(cells * cells);
    let s = seed;
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    return (x, y) => {
      const fx = x * cells / size, fy = y * cells / size;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => g[((j % cells + cells) % cells) * cells + ((i % cells + cells) % cells)];
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
  };
  const chans = [[8, 16, 32, 64], [16, 32, 64, 128], [32, 64, 128, 256]].map((cs, k) => cs.map((c, i) => layer(c, 1000 + k * 97 + i * 13)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4;
    for (let k = 0; k < 3; k++) {
      let v = 0, a = 0.5, w = 0;
      for (const f of chans[k]) { v += f(x, y) * a; w += a; a *= 0.5; }
      data[o + k] = Math.round(v / w * 255);
    }
    data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

export function makeDetailTexture(size = 512) {
  const lat = (cells, seed) => { const g = new Float32Array(cells * cells); let q = seed; for (let i = 0; i < g.length; i++) { q = (q * 16807) % 2147483647; g[i] = q / 2147483647; }
    return (x, y) => { const X = x * cells, Y = y * cells, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), at = (m, n) => g[((n % cells + cells) % cells) * cells + ((m % cells + cells) % cells)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const L = [6, 13, 27, 55, 111, 223].map((c, i) => lat(c, 4001 + i * 71)), H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, wx = u + (L[0](u, v) - 0.5) * 0.09, wy = v + (L[0](v, u) - 0.5) * 0.09; let h = 0, a = 0.5;
    for (let o = 0; o < 6; o++) { const n = L[o](wx, wy), r = 1 - Math.abs(2 * n - 1); h += a * (o < 4 ? r * r : n); a *= 0.55; }
    H[y * size + x] = h;
  }
  const d = new Uint8Array(size * size * 4), at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)], cl = q => Math.max(0, Math.min(255, Math.round(q)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = (y * size + x) * 4; d[o] = cl(127.5 - (at(x + 1, y) - at(x - 1, y)) * 700); d[o + 1] = cl(127.5 - (at(x, y + 1) - at(x, y - 1)) * 700); d[o + 2] = cl(at(x, y) * 235); d[o + 3] = cl((L[2](x / size, y / size) * 0.6 + L[4](x / size, y / size) * 0.4) * 255); }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function createSky() {
  const geo = new THREE.SphereGeometry(1, 48, 24);
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: ATMOS_GLSL + `
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 col = skyColor(dir);
        float sd = dot(dir, uSunDir);
        col += uSunCol * 9.0 * smoothstep(0.99955, 0.99985, sd) * smoothstep(-0.02, 0.01, dir.y);   // the sun's disc
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(1000);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
  return mesh;
}

// A reflection map for the jet's paint and canopy, rendered once from the sky.
export function createEnvironment(renderer) {
  const scene = new THREE.Scene();
  const sky = createSky(); sky.onBeforeRender = () => {};
  sky.scale.setScalar(60);
  scene.add(sky);
  // a dark ground below the horizon so the belly reflects land, not sky
  const ground = new THREE.Mesh(new THREE.CircleGeometry(50, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.06, 0.04) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -4;
  scene.add(ground);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.02);
  pm.dispose();
  return rt.texture;
}

// ---------- clouds: soft billboards, scattered in a tile that wraps around the camera ----------
const TILE = 30000;

function puffTexture() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  const nz = (x, y, f) => Math.sin(x * f * 1.7 + Math.sin(y * f * 1.3) * 1.9) * Math.cos(y * f * 1.1 - Math.sin(x * f * 0.7) * 2.1);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (x - s / 2) / (s / 2), dy = (y - s / 2) / (s / 2);
    const r = Math.sqrt(dx * dx + dy * dy);
    let a = Math.max(0, 1 - r); a = a * a * (3 - 2 * a);
    const n = 0.55 + 0.25 * nz(dx, dy, 4) + 0.2 * nz(dx + 3, dy - 1, 9);
    a *= Math.min(1, Math.max(0, n * 1.25));
    const o = (y * s + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
    img.data[o + 3] = Math.round(Math.min(1, a * 1.15) * 255);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function createClouds(count = 70) {
  const puffs = [];
  let s = 4242;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const cx = (rnd() - 0.5) * TILE, cz = (rnd() - 0.5) * TILE, cy = 1900 + rnd() * 900;
    const big = 0.7 + rnd() * 0.9, n = 5 + Math.floor(rnd() * 7);
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, d = rnd() * 420 * big;
      const sz = (260 + rnd() * 320) * big;
      const up = rnd();
      puffs.push({ x: cx + Math.cos(a) * d * 1.4, y: cy + up * 220 * big, z: cz + Math.sin(a) * d, size: sz, top: 0.25 + up * 0.75 });
    }
  }
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  const off = new Float32Array(puffs.length * 4);
  puffs.forEach((p, i) => { off[i * 4] = p.x; off[i * 4 + 1] = p.y; off[i * 4 + 2] = p.z; off[i * 4 + 3] = p.size; });
  const top = new Float32Array(puffs.map(p => p.top));
  geo.setAttribute('aPuff', new THREE.InstancedBufferAttribute(off, 4));
  geo.setAttribute('aTop', new THREE.InstancedBufferAttribute(top, 1));
  geo.instanceCount = puffs.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uTex: { value: puffTexture() }, uTile: { value: TILE } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 aPuff; attribute float aTop;
      uniform vec3 uCam; uniform float uTile;
      varying vec2 vUv; varying float vTop; varying vec3 vWp; varying float vNear;
      void main() {
        vec3 c = aPuff.xyz;
        c.xz = uCam.xz + mod(c.xz - uCam.xz + uTile * 0.5, uTile) - uTile * 0.5;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = c + (right * position.x + up * position.y) * aPuff.w;
        vWp = wp; vUv = uv; vTop = aTop;
        float dist = distance(c, uCam);
        vNear = smoothstep(aPuff.w * 0.35, aPuff.w * 1.1, dist);   // fade puffs the camera is inside
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: ATMOS_GLSL + `
      uniform sampler2D uTex;
      varying vec2 vUv; varying float vTop; varying vec3 vWp; varying float vNear;
      void main() {
        float a = texture2D(uTex, vUv).a;
        if (a < 0.02) discard;
        vec3 view = normalize(vWp - uCam);
        float toSun = max(dot(view, uSunDir), 0.0);
        float lit = mix(0.55, 1.0, vTop) * (0.75 + 0.25 * (vUv.y));
        vec3 col = mix(uSkyCol * 1.4 + uBounce, uSunCol * 0.42 + uSkyCol * 0.5, lit);
        col += uGlow * pow(toSun, 10.0) * 0.9 * (1.0 - a);          // bright rims toward the sun
        col = applyFog(col, vWp);
        gl_FragColor = vec4(col, a * 0.92 * vNear);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  // How deep the camera is inside a cloud (0..1), for the white-out effect.
  mesh.userData.inside = cam => {
    let best = 0;
    for (const p of puffs) {
      let dx = p.x - cam.x, dz = p.z - cam.z;
      dx -= Math.round(dx / TILE) * TILE; dz -= Math.round(dz / TILE) * TILE;
      const dy = p.y - cam.y;
      const r = p.size * 0.42, d2 = dx * dx + dy * dy * 2.2 + dz * dz;
      if (d2 < r * r) best = Math.max(best, 1 - Math.sqrt(d2) / r);
    }
    return best;
  };
  return mesh;
}
