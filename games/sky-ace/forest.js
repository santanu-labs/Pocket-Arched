// Sky Ace — forests. Thousands of trees stand where the ground is painted as woodland, streamed in square
// plots around the jet and all drawn in one call.
import * as THREE from '/vendor/three.min.js';
import { heightAt } from './land.js';
import { U, ATMOS_GLSL } from './sky.js';
const CELL = 220, PER = 52, R = 9, SLOTS = 340;

export function createForest(noiseTex) {
  const N = noiseTex.image.data, ns = noiseTex.image.width, tx = (u, v, c) => N[((Math.floor(v * ns) % ns + ns) % ns * ns + (Math.floor(u * ns) % ns + ns) % ns) * 4 + c] / 255, S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // one conifer: three skirts of branches
  const P = [], K = [], seg = 6; for (const [y0, y1, r] of [[0.10, 0.55, 0.25], [0.34, 0.78, 0.19], [0.60, 1.0, 0.12]]) for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832 + y0 * 3, b = (i + 1) / seg * 6.2832 + y0 * 3; P.push(Math.cos(a) * r, y0, Math.sin(a) * r, 0, y1, 0, Math.cos(b) * r, y0, Math.sin(b) * r); K.push(0.35 + y0 * 0.4, 0.7 + y1 * 0.45, 0.35 + y0 * 0.4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 1));
  const data = new Float32Array(SLOTS * PER * 4), at = new THREE.InstancedBufferAttribute(data, 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', at); g.instanceCount = SLOTS * PER;
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aT; attribute float aK; uniform vec3 uCam; varying vec3 vWp, vN; varying float vK, vS;
      void main(){ float far = ${(CELL * (R - 0.6)).toFixed(1)}, d = distance(aT.xz, uCam.xz), s = aT.w * smoothstep(far, far * .72, d); float h = fract(sin(dot(aT.xz, vec2(12.99, 78.2))) * 4375.5); float c = cos(h*6.28), n = sin(h*6.28);
        vec3 p = position; p.xz = mat2(c, n, -n, c) * p.xz * (.85 + h*.5); vN = normalize(vec3(p.x, .13, p.z)); vWp = aT.xyz + p * s; vK = aK; vS = h; gl_Position = s < .5 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
    fragmentShader: ATMOS_GLSL + `varying vec3 vWp, vN; varying float vK, vS; void main(){ vec3 V = normalize(uCam - vWp); vec3 c = mix(vec3(.022,.050,.018), vec3(.060,.085,.024), vS) * vK * 1.5; float d = max(dot(normalize(vN), uSunDir), 0.); vec3 col = c * (uSunCol * d + uSkyCol * .75) + uSunCol * vec3(.10,.13,.03) * pow(max(dot(-V, uSunDir), 0.), 3.) * .16 * vK; gl_FragColor = vec4(applyFog(col, vWp), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; const plots = new Map(), free = [...Array(SLOTS).keys()];
  function plant(i, j, slot) {
    let q = Math.abs((i * 73856093) ^ (j * 19349663)) % 2147483646 + 1, any = false; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const x0 = i * CELL, z0 = j * CELL, cx = x0 + CELL / 2, cz = z0 + CELL / 2, mid = heightAt(cx, cz), skip = mid < -60 || mid > 2300;
    for (let k = 0; k < PER; k++) { const o = (slot * PER + k) * 4; data[o + 3] = 0; if (skip) continue; const x = x0 + rnd() * CELL, z = z0 + rnd() * CELL, big = rnd(), A = tx(x * 0.00045, z * 0.00045, 1), B = tx(x * 0.0061, z * 0.0061, 0); if (S(0.44, 0.58, A + (B - 0.5) * 0.5) < 0.35 + big * 0.3) continue;
      const y = heightAt(x, z); if (y < 14 || y > 1750) continue; const s = Math.hypot(heightAt(x + 9, z) - y, heightAt(x, z + 9) - y) / 9; if (s > 0.85) continue; data[o] = x; data[o + 1] = y - 1.5; data[o + 2] = z; data[o + 3] = 17 + big * 15; any = true; }
    return any;
  }
  return { mesh,
    update(cam, ms = 2) {
      mesh.visible = cam.y < 5200; if (!mesh.visible) return; const ci = Math.floor(cam.x / CELL), cj = Math.floor(cam.z / CELL), t = performance.now(), want = [];
      for (const [k, p] of plots) if (Math.max(Math.abs(p.i - ci), Math.abs(p.j - cj)) > R + 1) { if (p.slot >= 0) { for (let n = 0; n < PER; n++) data[(p.slot * PER + n) * 4 + 3] = 0; at.addUpdateRange(p.slot * PER * 4, PER * 4); at.needsUpdate = true; free.push(p.slot); } plots.delete(k); }
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = i * i + j * j; if (d < R * R && !plots.has(`${ci + i},${cj + j}`)) want.push([d, ci + i, cj + j]); } want.sort((a, b) => a[0] - b[0]);
      for (const [, i, j] of want) { if (!free.length || performance.now() - t > ms) break; const slot = free.pop(), any = plant(i, j, slot); if (any) { at.addUpdateRange(slot * PER * 4, PER * 4); at.needsUpdate = true; plots.set(`${i},${j}`, { i, j, slot }); } else { free.push(slot); plots.set(`${i},${j}`, { i, j, slot: -1 }); } }
    } };
}
