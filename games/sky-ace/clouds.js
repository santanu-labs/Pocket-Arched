// Sky Ace — volumetric clouds. Rays are marched through a slab of 3D noise, lit by the sun and stopped by
// the mountains and the jet, so you can fly into, between and out of real clouds.
import * as THREE from '/vendor/three.min.js';
import { U, ATMOS_GLSL } from './sky.js';

export const BASE = 1250, TOP = 2950;
// Where clouds gather (x) seen from above. The ground uses the same function for cloud shadows.
export const COVER_GLSL = /* glsl */`
vec2 cloudCover(vec2 p) {
  p += vec2(uTime * 9.0, uTime * 4.0);
  float a = texture2D(uNoise, p * 0.0000215 + 0.13).g, b = texture2D(uNoise, p * 0.000074).r;
  float w = a * 0.62 + b * 0.38;
  return vec2(smoothstep(0.485, 0.60, w), w);
}`;

const S3 = 64;
function volume() {                          // billows: inverted Worley cells over soft noise, tileable
  const n = S3, d = new Uint8Array(n * n * n); let q = 99; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const cells = c => { const P = new Float32Array(c * c * c * 3); for (let i = 0; i < P.length; i++) P[i] = r(); return (x, y, z) => { const X = x * c, Y = y * c, Z = z * c, a = Math.floor(X), b = Math.floor(Y), e = Math.floor(Z); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = ((((e + k + c) % c) * c + (b + j + c) % c) * c + (a + i + c) % c) * 3, u = a + i + P[o] - X, v = b + j + P[o + 1] - Y, w = e + k + P[o + 2] - Z, s = u * u + v * v + w * w; if (s < m) m = s; } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const A = cells(4), B = cells(9), C = cells(18);
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[o++] = Math.min(255, (A(x / n, y / n, z / n) * 0.60 + B(x / n, y / n, z / n) * 0.27 + C(x / n, y / n, z / n) * 0.13) * 300);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export function createVolumetric(noiseTex) {
  const vol = volume();
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { STEPS: 40 },
    uniforms: { ...U, uNoise: { value: noiseTex }, uVol: { value: vol }, uDepth: { value: null }, uInvP: { value: new THREE.Matrix4() }, uCamM: { value: new THREE.Matrix4() }, uFrame: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'precision highp sampler3D;\n' + ATMOS_GLSL + 'uniform sampler2D uNoise, uDepth; uniform sampler3D uVol; uniform mat4 uInvP, uCamM; uniform float uFrame; varying vec2 vUv;\n' + COVER_GLSL + /* glsl */`
      const float B = ${BASE.toFixed(1)}, T = ${TOP.toFixed(1)};
      float density(vec3 p, bool fine) {
        float h = (p.y - B) / (T - B); if (h <= 0.0 || h >= 1.0) return 0.0;
        vec2 c = cloudCover(p.xz); if (c.x < 0.01) return 0.0;
        vec3 q = p + vec3(uTime * 9.0, 0.0, uTime * 4.0);
        float shape = smoothstep(0.0, 0.10, h) * smoothstep(1.0, 0.30, h / (0.35 + 0.65 * c.x));
        float n = texture(uVol, q * vec3(0.00021, 0.00034, 0.00021)).r;
        float d = n * shape - (0.86 - 0.56 * c.x);
        if (fine && d > -0.12) d -= (1.0 - texture(uVol, q * 0.00118 + 0.37).r) * 0.17 * (1.2 - h * 0.6);
        return clamp(d * 4.2, 0.0, 1.0);
      }
      float hg(float mu, float g) { return 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5); }
      void main() {
        float z = texture2D(uDepth, vUv).r;
        vec4 v = uInvP * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); v.xyz /= v.w;
        float hit = z >= 0.99999 ? 1e6 : length(v.xyz);
        vec3 dir = mat3(uCamM) * normalize(v.xyz);
        float a = (B - uCam.y) / dir.y, b = (T - uCam.y) / dir.y, t0 = max(0.0, min(a, b)), t1 = max(a, b);
        if (uCam.y > B && uCam.y < T) t0 = 0.0;
        t1 = min(min(t1, hit), 30000.0);
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
        if (t1 <= t0) return;
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float mu = dot(dir, uSunDir), phase = mix(hg(mu, 0.72), hg(mu, -0.18), 0.45) * 4.6 + 0.13;
        vec3 sum = vec3(0.0); float tr = 1.0, wd = 0.0, ws = 0.0, last = t0;
        for (int i = 0; i < STEPS; i++) {
          float x = (float(i) + j) / float(STEPS), t = t0 + (t1 - t0) * (0.22 * x + 0.78 * x * x), dt = t - last + 1.0; last = t;
          vec3 p = uCam + dir * t; float d = density(p, t < 14000.0); if (d < 0.004) continue;
          float s = density(p + uSunDir * 90.0, false) * 130.0 + density(p + uSunDir * 270.0, false) * 260.0 + density(p + uSunDir * 640.0, false) * 460.0;
          float h = (p.y - B) / (T - B), light = max(exp(-s * 0.0115), exp(-s * 0.0026) * 0.42);
          float od = d * dt * 0.0105, step = exp(-od);
          vec3 lit = uSunCol * light * phase * (1.0 - 0.55 * exp(-d * 7.0)) + uSkyCol * (0.32 + 0.62 * h) + uBounce * 0.4 * (1.0 - h);
          sum += tr * (1.0 - step) * lit; wd += tr * (1.0 - step) * t; ws += tr * (1.0 - step); tr *= step; if (tr < 0.02) { tr = 0.0; break; }
        }
        if (ws > 0.0) { vec3 at = uCam + dir * (wd / ws); sum = applyFog(sum / ws, at) * ws; }
        float edge = smoothstep(30000.0, 21000.0, t0); gl_FragColor = vec4(sum, 1.0 - tr) * edge;
      }` });
  // the same clouds on the CPU, for the white-out and the bumps when the jet is inside one
  const N = noiseTex.image.data, ns = noiseTex.image.width, V = vol.image.data, S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, tx = (u, v, c) => N[((Math.floor(v * ns) % ns + ns) % ns * ns + (Math.floor(u * ns) % ns + ns) % ns) * 4 + c] / 255, f = x => Math.floor((x - Math.floor(x)) * S3);
  function inside(p) {
    const h = (p.y - BASE) / (TOP - BASE); if (h <= 0 || h >= 1) return 0; const t = U.uTime.value, x = p.x + t * 9, z = p.z + t * 4, w = tx(x * 0.0000215 + 0.13, z * 0.0000215 + 0.13, 1) * 0.62 + tx(x * 0.000074, z * 0.000074, 0) * 0.38, c = S(0.485, 0.6, w); if (c < 0.01) return 0;
    const n = V[(f(z * 0.00021) * S3 + f(p.y * 0.00034)) * S3 + f(x * 0.00021)] / 255; return Math.min(1, Math.max(0, (n * S(0, 0.1, h) * S(1, 0.3, h / (0.35 + 0.65 * c)) - (0.86 - 0.56 * c)) * 3));
  }
  return { mat, inside };
}
