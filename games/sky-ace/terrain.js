// Sky Ace — terrain. A quadtree of square tiles: small, detailed tiles near the camera and
// large, coarse ones far away, each a 32×32 grid with a skirt that hides the seams between
// detail levels. Land below sea level is flattened into the sea surface, which the same shader
// draws as water. Tiles are built a few per frame, nearest first.
import * as THREE from '/vendor/three.min.js';
import { heightAt } from './land.js';
import { U, ATMOS_GLSL, sunDir, makeDetailTexture } from './sky.js';
import { COVER_GLSL } from './clouds.js';

const ROOT = 32768;        // largest tile (m)
const MIN = 512;           // smallest tile (m)
const RES = 32;            // grid cells per tile side
const SPLIT = 1.9;         // split a tile when the camera is closer than SPLIT × its size

const vert = /* glsl */`
  attribute float aDepth; attribute float aSun; varying float vSun;
  varying vec3 vWp; varying vec3 vN; varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWp = wp.xyz; vN = normal; vDepth = aDepth; vSun = aSun;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const frag = ATMOS_GLSL + /* glsl */`
  uniform sampler2D uNoise, uDetail; varying float vSun; uniform float uClouds;
` + COVER_GLSL + /* glsl */`
  uniform vec3 uShadow;      // ground point under the jet along the sun (w: strength in .y below)
  uniform vec4 uShadowAxis;  // xy: jet forward on the ground, z: size, w: strength
  varying vec3 vWp; varying vec3 vN; varying float vDepth;
  void main() {
    vec3 n = normalize(vN);
    vec2 p = vWp.xz;
    vec4 nA = texture2D(uNoise, p * 0.00045);
    vec4 nB = texture2D(uNoise, p * 0.0061);
    vec4 nC = texture2D(uNoise, p * 0.071);
    float dist = distance(uCam, vWp), near = 1.0 - smoothstep(500.0, 2600.0, dist), mid = 1.0 - smoothstep(3500.0, 14000.0, dist);
    float slope = 1.0 - n.y;
    float h = vWp.y + (nA.r - 0.5) * 260.0;

    // rock detail from three sides, so cliffs are not smeared; it bends the light like a normal map
    vec3 bl = pow(abs(n), vec3(5.0)); bl /= bl.x + bl.y + bl.z;
    vec4 dx = texture2D(uDetail, vWp.zy * 0.0034), dy = texture2D(uDetail, p * 0.0034), dz = texture2D(uDetail, vWp.xy * 0.0034);
    vec4 fy = texture2D(uDetail, p * 0.021), fx = bl.y > 0.8 ? fy : texture2D(uDetail, (bl.x > bl.z ? vWp.zy : vWp.xy) * 0.021);
    vec4 wide = texture2D(uDetail, (bl.y > 0.55 ? p : bl.x > bl.z ? vWp.zy * vec2(1.0, 0.6) : vWp.xy * vec2(1.0, 0.6)) * 0.00087 + nA.rg * 0.12);
    vec4 det = mix(dx * bl.x + dy * bl.y + dz * bl.z, wide, 0.38 + 0.42 * smoothstep(900.0, 5000.0, dist)), fine = mix(fx, fy, bl.y);
    float rocky = smoothstep(0.20, 0.36, slope + (nB.b - 0.5) * 0.18 + (det.b - 0.5) * 0.12);

    vec3 sand = vec3(0.42, 0.35, 0.23);
    vec3 grass = vec3(0.085, 0.125, 0.038);
    vec3 meadow = vec3(0.16, 0.17, 0.06);
    vec3 forest = vec3(0.024, 0.052, 0.020);
    vec3 dry = vec3(0.21, 0.18, 0.10);
    vec3 rock = mix(vec3(0.105, 0.098, 0.095), vec3(0.27, 0.235, 0.20), det.b * 0.75 + nB.r * 0.35);
    rock *= (0.80 + 0.34 * texture2D(uNoise, vec2(vWp.y * 0.0031 + nA.b * 0.5, nA.g * 0.6)).g) * (0.55 + 0.85 * smoothstep(0.25, 0.72, det.b));     // beds of lighter and darker stone
    vec3 snow = vec3(0.83, 0.87, 0.93);
    vec3 c = mix(grass, meadow, smoothstep(0.35, 0.7, nB.g));
    float woods = smoothstep(0.44, 0.58, nA.g + (nB.r - 0.5) * 0.5) * (1.0 - smoothstep(1500.0, 1950.0, h)) * smoothstep(9.0, 30.0, vWp.y);
    c = mix(c, forest * (0.55 + 1.1 * nC.g * mix(1.0, fine.b * 1.5, near)), woods * 0.95);
    c = mix(c, dry, smoothstep(700.0, 1500.0, h) * 0.6 * (1.0 - woods));
    c = mix(sand, c, smoothstep(4.0, 22.0, vWp.y + (nB.g - 0.5) * 14.0));
    c = mix(c, rock, rocky);
    c = mix(c, rock * 1.1, smoothstep(1700.0, 2300.0, h) * 0.75);
    float snowLine = 1950.0 + (nB.g - 0.5) * 420.0 + (det.b - 0.5) * 500.0;
    float snowy = smoothstep(snowLine, snowLine + 200.0, h) * (1.0 - smoothstep(0.34, 0.56, slope + (det.b - 0.45) * 0.35));
    c = mix(c, snow, snowy);
    c *= (0.80 + 0.40 * nC.r) * mix(1.0, 0.62 + 0.76 * fine.b, near * (1.0 - snowy * 0.7)) * (0.9 + 0.2 * det.a);

    vec2 bump = ((det.rg - 0.5) * mix(0.5, 3.2, rocky) * mid + (fine.rg - 0.5) * mix(0.4, 1.8, rocky) * near) * (1.0 - snowy * 0.55);
    // lay the bumps along the surface, whichever way it faces
    vec3 tg = normalize(cross(n, vec3(0.0, 0.0, 1.0))), bt = cross(tg, n);
    vec3 tn = normalize(n + tg * bump.x + bt * bump.y);
    float cloudy = 1.0 - 0.62 * uClouds * cloudCover(p + uSunDir.xz / uSunDir.y * (2100.0 - vWp.y)).x;
    float diff = max(dot(tn, uSunDir), 0.0) * vSun * cloudy;
    vec3 V0 = normalize(uCam - vWp), Hh = normalize(V0 + uSunDir);
    float spec = pow(max(dot(tn, Hh), 0.0), mix(18.0, 60.0, snowy)) * (0.05 * rocky + 0.22 * snowy) * vSun * cloudy;
    float through = pow(max(dot(-V0, uSunDir), 0.0), 4.0) * woods * 0.05 * vSun * cloudy;                 // leaves lit from behind
    vec3 amb = mix(uBounce, uSkyCol, tn.y * 0.5 + 0.5) * (0.72 + 0.28 * vSun) * mix(1.0, 0.45 + 1.0 * det.b, mid * (0.4 + 0.6 * rocky));
    amb += uSkyCol * 0.55 * max(dot(tn, normalize(vec3(uSunDir.x, 0.25, uSunDir.z))), 0.0);
    vec3 col = c * (uSunCol * diff + amb) + uSunCol * (spec + vec3(0.7, 1.0, 0.25) * through);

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
      vec2 w3 = (texture2D(uDetail, p * 0.016 + vec2(uTime * 0.012, uTime * 0.02)).rg - 0.5) * near + (texture2D(uDetail, p * 0.0043 - vec2(uTime * 0.004, 0.0)).rg - 0.5) * (1.0 - smoothstep(900.0, 4500.0, dist));
      vec3 wn = normalize(vec3((w1.x + w2.x * 0.7 * mid) * 0.24 + w3.x * 0.30, 1.0, (w1.y + w2.y * 0.7 * mid) * 0.24 + w3.y * 0.30));
      vec3 V = normalize(uCam - vWp);
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(wn, V), 0.0), 5.0);
      vec3 R = reflect(-V, wn); R.y = abs(R.y);
      float sp = max(dot(R, uSunDir), 0.0);
      float lit = vSun * cloudy;
      vec3 base = wc * (amb * 0.8 + uSunCol * 0.14 * lit);
      col = mix(base, skyColor(R) * 0.9, fres) + uSunCol * (pow(sp, 500.0) * 6.0 + pow(sp, 60.0) * 0.20) * lit;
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
    uniforms: { ...U, uNoise: { value: noiseTex }, uDetail: { value: makeDetailTexture() }, uClouds: { value: 1 }, uShadow: { value: new THREE.Vector3() }, uShadowAxis: { value: new THREE.Vector4() } },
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

  // Long mountain shadows: walk toward the sun over a coarse, cached copy of the land.
  const CG = 192, CN = 32, coarse = new Map();
  function block(bx, bz) { const k = bx * 65536 + bz; let g = coarse.get(k); if (!g) { if (coarse.size > 900) coarse.clear(); g = new Float32Array(CN * CN).fill(NaN); coarse.set(k, g); } return g; }
  function ch(i, j) { const bx = Math.floor(i / CN), bz = Math.floor(j / CN), g = block(bx, bz), o = (j - bz * CN) * CN + (i - bx * CN); let v = g[o]; if (v !== v) v = g[o] = heightAt(i * CG, j * CG); return v; }
  function low(x, z) { const X = x / CG, Z = z / CG, i = Math.floor(X), j = Math.floor(Z), u = X - i, v = Z - j; return (ch(i, j) * (1 - u) + ch(i + 1, j) * u) * (1 - v) + (ch(i, j + 1) * (1 - u) + ch(i + 1, j + 1) * u) * v; }
  function sunlit(x, y, z) { let s = 1; for (let k = 0, t = 170; k < 9 && s > 0; k++, t *= 1.55) { const c = y + 14 + sunDir.y * t - low(x + sunDir.x * t, z + sunDir.z * t); s = Math.min(s, 0.5 + c / (t * 0.09 + 26)); } return Math.max(0, Math.min(1, s)); }

  function build(x0, z0, size) {
    const step = size / RES;
    const H = new Float32Array((N + 2) * (N + 2));    // with a one-cell border for normals
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) H[(j + 1) * (N + 2) + (i + 1)] = heightAt(x0 + i * step, z0 + j * step);
    const pos = new Float32Array(nVerts * 3), nor = new Float32Array(nVerts * 3), dep = new Float32Array(nVerts), sun = new Float32Array(nVerts);
    const h = (i, j) => H[(j + 1) * (N + 2) + (i + 1)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = j * N + i, hv = h(i, j), land = Math.max(0, hv);
      pos[v * 3] = i * step; pos[v * 3 + 1] = land; pos[v * 3 + 2] = j * step;
      let nx = Math.max(0, h(i - 1, j)) - Math.max(0, h(i + 1, j)), nz = Math.max(0, h(i, j - 1)) - Math.max(0, h(i, j + 1)), ny = 2 * step;
      const l = Math.hypot(nx, ny, nz); nor[v * 3] = nx / l; nor[v * 3 + 1] = ny / l; nor[v * 3 + 2] = nz / l;
      dep[v] = hv; sun[v] = size > 9000 ? 1 : sunlit(x0 + i * step, land, z0 + j * step);
    }
    const drop = 30 + size * 0.012;
    for (let k = 0; k < edge.length; k++) {
      const s = S0 + k, e = edge[k];
      pos[s * 3] = pos[e * 3]; pos[s * 3 + 1] = pos[e * 3 + 1] - drop; pos[s * 3 + 2] = pos[e * 3 + 2];
      nor[s * 3] = nor[e * 3]; nor[s * 3 + 1] = nor[e * 3 + 1]; nor[s * 3 + 2] = nor[e * 3 + 2];
      dep[s] = dep[e]; sun[s] = sun[e];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
    g.setAttribute('aSun', new THREE.BufferAttribute(sun, 1));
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
    if (tiles.size > 620) {
      const old = [...tiles.entries()].filter(([, t]) => frameNo - t.used > 300).sort((a, b) => a[1].used - b[1].used);
      for (const [k, t] of old.slice(0, tiles.size - 520)) { group.remove(t.mesh); t.mesh.geometry.dispose(); tiles.delete(k); }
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
