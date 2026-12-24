// Sky Ace — terrain. A quadtree of square tiles: small, detailed tiles near the camera and
// large, coarse ones far away, each a 32×32 grid with a skirt that hides the seams between
// detail levels. Land below sea level is flattened into the sea surface, which the same shader
// draws as water. Tiles are built a few per frame, nearest first.
import * as THREE from '/vendor/three.min.js';
import { heightAt } from './land.js';
import { U, ATMOS_GLSL } from './sky.js';

const ROOT = 32768;        // largest tile (m)
const MIN = 1024;          // smallest tile (m)
const RES = 32;            // grid cells per tile side
const SPLIT = 1.9;         // split a tile when the camera is closer than SPLIT × its size

const vert = /* glsl */`
  attribute float aDepth;
  varying vec3 vWp; varying vec3 vN; varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWp = wp.xyz; vN = normal; vDepth = aDepth;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const frag = ATMOS_GLSL + /* glsl */`
  uniform sampler2D uNoise;
  uniform vec3 uShadow;      // ground point under the jet along the sun (w: strength in .y below)
  uniform vec4 uShadowAxis;  // xy: jet forward on the ground, z: size, w: strength
  varying vec3 vWp; varying vec3 vN; varying float vDepth;
  void main() {
    vec3 n = normalize(vN);
    vec2 p = vWp.xz;
    vec4 nA = texture2D(uNoise, p * 0.00045);
    vec4 nB = texture2D(uNoise, p * 0.0061);
    vec4 nC = texture2D(uNoise, p * 0.071);
    float slope = 1.0 - n.y;
    float h = vWp.y + (nA.r - 0.5) * 260.0;

    vec3 sand = vec3(0.36, 0.31, 0.21);
    vec3 grass = vec3(0.085, 0.13, 0.045);
    vec3 meadow = vec3(0.13, 0.16, 0.06);
    vec3 forest = vec3(0.04, 0.075, 0.03);
    vec3 dry = vec3(0.20, 0.18, 0.10);
    vec3 rock = vec3(0.15, 0.135, 0.12);
    vec3 snow = vec3(0.80, 0.83, 0.88);
    vec3 c = mix(grass, meadow, smoothstep(0.35, 0.7, nB.g));
    c = mix(c, forest, smoothstep(0.5, 0.66, nA.g + (nB.r - 0.5) * 0.5) * 0.85);
    c = mix(c, dry, smoothstep(500.0, 1300.0, h) * 0.7);
    c = mix(sand, c, smoothstep(5.0, 26.0, vWp.y + (nB.g - 0.5) * 14.0));
    float rocky = smoothstep(0.22, 0.4, slope + (nB.b - 0.5) * 0.18);
    c = mix(c, rock * (0.75 + 0.5 * nB.r), rocky);
    c = mix(c, rock * 1.1, smoothstep(1800.0, 2400.0, h) * 0.7);
    float snowLine = 2450.0 + (nB.g - 0.5) * 420.0;
    c = mix(c, snow, smoothstep(snowLine, snowLine + 240.0, h) * (1.0 - smoothstep(0.36, 0.58, slope)));
    c *= 0.82 + 0.36 * nC.r;

    float diff = max(dot(n, uSunDir), 0.0);
    vec3 amb = mix(uBounce, uSkyCol, n.y * 0.5 + 0.5);
    vec3 col = c * (uSunCol * diff + amb);

    // the jet's shadow: a soft cross shape on the ground under it, along the sun
    if (uShadowAxis.w > 0.0) {
      vec2 d = vWp.xz - uShadow.xz;
      vec2 f = uShadowAxis.xy, r = vec2(-f.y, f.x);
      float along = dot(d, f) / uShadowAxis.z, across = dot(d, r) / uShadowAxis.z;
      float body = smoothstep(1.0, 0.6, length(vec2(along * 0.55, across * 3.2)));
      float wing = smoothstep(1.0, 0.55, length(vec2((along - 0.05) * 2.6, across * 0.95)));
      col *= 1.0 - max(body, wing) * uShadowAxis.w * 0.6;
    }

    if (vDepth < 0.5) {   // the sea
      float d = clamp(-vDepth / 140.0, 0.0, 1.0);
      vec3 wc = mix(vec3(0.03, 0.20, 0.22), vec3(0.006, 0.035, 0.075), d);
      vec2 w1 = texture2D(uNoise, p * 0.0032 + vec2(uTime * 0.004, uTime * 0.002)).rg - 0.5;
      vec2 w2 = texture2D(uNoise, p * 0.021 - vec2(uTime * 0.011, -uTime * 0.007)).gb - 0.5;
      vec3 wn = normalize(vec3((w1.x + w2.x * 0.7) * 0.28, 1.0, (w1.y + w2.y * 0.7) * 0.28));
      vec3 V = normalize(uCam - vWp);
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(wn, V), 0.0), 5.0);
      vec3 R = reflect(-V, wn); R.y = abs(R.y);
      float sp = max(dot(R, uSunDir), 0.0);
      vec3 base = wc * (amb * 0.7 + uSunCol * 0.12);
      col = mix(base, skyColor(R) * 0.9, fres) + uSunCol * (pow(sp, 600.0) * 5.0 + pow(sp, 60.0) * 0.12);
      col += vec3(0.5) * smoothstep(-5.0, -0.2, vDepth) * (0.35 + 0.35 * sin(uTime * 1.3 + nB.r * 30.0));   // surf
    }

    col = applyFog(col, vWp);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createTerrain(noiseTex) {
  const group = new THREE.Group();
  const material = new THREE.ShaderMaterial({
    uniforms: { ...U, uNoise: { value: noiseTex }, uShadow: { value: new THREE.Vector3() }, uShadowAxis: { value: new THREE.Vector4() } },
    vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide,
  });
  const tiles = new Map();    // key → { mesh, size, x0, z0, used }
  const queue = new Map();    // key → { x0, z0, size, pri }
  let frameNo = 0;

  // shared index buffer: grid + skirt
  const N = RES + 1;
  const idx = [];
  for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
    const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // skirt: a ring of extra vertices dropped below each edge vertex
  const edge = [];
  for (let i = 0; i < N; i++) edge.push(i);                       // north edge, west → east
  for (let j = 1; j < N; j++) edge.push(j * N + RES);             // east edge
  for (let i = RES - 1; i >= 0; i--) edge.push(RES * N + i);      // south edge
  for (let j = RES - 1; j >= 1; j--) edge.push(j * N);            // west edge
  const S0 = N * N;
  for (let k = 0; k < edge.length; k++) {
    const a = edge[k], b = edge[(k + 1) % edge.length], sa = S0 + k, sb = S0 + (k + 1) % edge.length;
    idx.push(a, sa, b, b, sa, sb);
  }
  const index = new THREE.BufferAttribute(new Uint32Array(idx), 1);
  const nVerts = S0 + edge.length;

  function build(x0, z0, size) {
    const step = size / RES;
    const H = new Float32Array((N + 2) * (N + 2));    // with a one-cell border for normals
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) H[(j + 1) * (N + 2) + (i + 1)] = heightAt(x0 + i * step, z0 + j * step);
    const pos = new Float32Array(nVerts * 3), nor = new Float32Array(nVerts * 3), dep = new Float32Array(nVerts);
    const h = (i, j) => H[(j + 1) * (N + 2) + (i + 1)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = j * N + i, hv = h(i, j), land = Math.max(0, hv);
      pos[v * 3] = i * step; pos[v * 3 + 1] = land; pos[v * 3 + 2] = j * step;
      let nx = Math.max(0, h(i - 1, j)) - Math.max(0, h(i + 1, j)), nz = Math.max(0, h(i, j - 1)) - Math.max(0, h(i, j + 1)), ny = 2 * step;
      const l = Math.hypot(nx, ny, nz); nor[v * 3] = nx / l; nor[v * 3 + 1] = ny / l; nor[v * 3 + 2] = nz / l;
      dep[v] = hv;
    }
    const drop = 30 + size * 0.012;
    for (let k = 0; k < edge.length; k++) {
      const s = S0 + k, e = edge[k];
      pos[s * 3] = pos[e * 3]; pos[s * 3 + 1] = pos[e * 3 + 1] - drop; pos[s * 3 + 2] = pos[e * 3 + 2];
      nor[s * 3] = nor[e * 3]; nor[s * 3 + 1] = nor[e * 3 + 1]; nor[s * 3 + 2] = nor[e * 3 + 2];
      dep[s] = dep[e];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
    g.setIndex(index);
    let lo = 1e9, hi = -1e9;
    for (let v = 0; v < S0; v++) { lo = Math.min(lo, pos[v * 3 + 1]); hi = Math.max(hi, pos[v * 3 + 1]); }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, lo - drop, 0), new THREE.Vector3(size, hi, size));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(x0, 0, z0);
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  }

  const keyOf = (x0, z0, size) => `${size}:${x0}:${z0}`;
  const ready = k => tiles.has(k);
  const request = (x0, z0, size, pri) => {
    const k = keyOf(x0, z0, size);
    if (tiles.has(k)) return;
    const q = queue.get(k);
    if (!q || q.pri > pri) queue.set(k, { x0, z0, size, pri, k });
  };

  // Decide what to draw for a tile: itself, or its four children if close enough.
  function cover(x0, z0, size, cam, out) {
    const k = keyOf(x0, z0, size);
    const cx = x0 + size / 2, cz = z0 + size / 2;
    const dx = Math.max(Math.abs(cam.x - cx) - size / 2, 0), dz = Math.max(Math.abs(cam.z - cz) - size / 2, 0);
    const dist = Math.hypot(dx, dz, Math.max(0, cam.y - 1500) * 0.6);
    const wantSplit = size > MIN && dist < size * SPLIT;
    if (!wantSplit) {
      if (ready(k)) { out.push(k); return true; }
      request(x0, z0, size, dist / size); return false;
    }
    const h = size / 2, sub = [];
    let ok = true;
    for (const [ox, oz] of [[0, 0], [h, 0], [0, h], [h, h]]) if (!cover(x0 + ox, z0 + oz, h, cam, sub)) ok = false;
    if (ok) { out.push(...sub); return true; }
    if (ready(k)) { out.push(k); return true; }     // children not ready yet: draw this tile meanwhile
    out.push(...sub);
    return false;
  }

  function update(cam, budgetMs = 5) {
    frameNo++;
    const out = [];
    const rx = Math.floor(cam.x / ROOT), rz = Math.floor(cam.z / ROOT);
    for (let j = rz - 1; j <= rz + 1; j++) for (let i = rx - 1; i <= rx + 1; i++) {
      const x0 = i * ROOT, z0 = j * ROOT;
      if (!cover(x0, z0, ROOT, cam, out)) request(x0, z0, ROOT, -1);   // roots first: there is always something to draw
    }
    // build the most wanted tiles within the time budget
    const t0 = performance.now();
    if (queue.size) {
      const list = [...queue.values()].sort((a, b) => a.pri - b.pri || b.size - a.size);
      for (const q of list) {
        tiles.set(q.k, { mesh: build(q.x0, q.z0, q.size), used: frameNo });
        queue.delete(q.k);
        if (performance.now() - t0 > budgetMs) break;
      }
      queue.clear();   // rebuilt from scratch next frame
    }
    const show = new Set(out);
    for (const [k, t] of tiles) {
      const on = show.has(k);
      t.mesh.visible = on;
      if (on) t.used = frameNo;
    }
    // forget tiles not used for a while
    if (tiles.size > 420) {
      const old = [...tiles.entries()].filter(([, t]) => frameNo - t.used > 300).sort((a, b) => a[1].used - b[1].used);
      for (const [k, t] of old.slice(0, tiles.size - 360)) { group.remove(t.mesh); t.mesh.geometry.dispose(); tiles.delete(k); }
    }
    return { tiles: tiles.size, drawn: show.size, pending: queue.size };
  }

  function setShadow(jetPos, fwd, sunDir, ground) {
    // where the sun's ray through the jet meets the ground (one refinement is plenty)
    let gy = ground(jetPos.x, jetPos.z);
    let t = (jetPos.y - gy) / Math.max(0.15, sunDir.y);
    gy = ground(jetPos.x - sunDir.x * t, jetPos.z - sunDir.z * t);
    t = (jetPos.y - gy) / Math.max(0.15, sunDir.y);
    const agl = jetPos.y - gy;
    const strength = Math.max(0, 1 - agl / 420);
    const u = material.uniforms;
    u.uShadow.value.set(jetPos.x - sunDir.x * t, gy, jetPos.z - sunDir.z * t);
    const f = Math.hypot(fwd.x, fwd.z) || 1;
    u.uShadowAxis.value.set(fwd.x / f, fwd.z / f, 8 + agl * 0.012, strength);
  }

  // Build everything near the start before the first frame.
  function prime(cam) { for (let i = 0; i < 12; i++) update(cam, 60); }

  return { group, update, prime, setShadow, material };
}
