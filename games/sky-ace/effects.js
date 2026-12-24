// Sky Ace — visual effects: wingtip vortices and contrails (ribbons), the transonic vapour
// cone, and the explosion when it all goes wrong.
import * as THREE from '/vendor/three.min.js';
import { U, ATMOS_GLSL } from './sky.js';

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), side = new THREE.Vector3();

// A camera-facing ribbon through recent points. Each point remembers when it was laid down and how
// strong it was, so the trail fades with age and fades in and out with the conditions that make it.
export function createRibbon({ max = 90, width = 0.5, spread = 0, life = 1.2, color = [1, 1, 1], opacity = 0.5, every = 0 }) {
  const pts = [];                      // { p: Vector3, t, s }
  const pos = new Float32Array(max * 2 * 3), alp = new Float32Array(max * 2), age = new Float32Array(max * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage));
  const idx = [];
  for (let i = 0; i < max - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(...color) }, uOpacity: { value: opacity } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float aAlpha; attribute float aAge; varying float vA; varying vec3 vWp; varying float vAge;
      void main() { vA = aAlpha; vAge = aAge; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: ATMOS_GLSL + `uniform vec3 uColor; uniform float uOpacity; varying float vA; varying vec3 vWp; varying float vAge;
      void main() {
        vec3 col = uColor * (uSkyCol * 1.1 + uSunCol * 0.35);
        col = applyFog(col, vWp);
        float near = smoothstep(6.0, 40.0, distance(vWp, uCam));     // never smear across the lens
        gl_FragColor = vec4(col, vA * uOpacity * near);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  let lastT = -1;

  return {
    mesh,
    push(p, strength, t) {
      if (every && t - lastT < every && pts.length) { pts[pts.length - 1].p.copy(p); pts[pts.length - 1].s = Math.max(pts[pts.length - 1].s * 0.5, strength); return; }
      lastT = t;
      if (strength <= 0.001 && (!pts.length || pts[pts.length - 1].s <= 0.001)) { if (pts.length) pts[pts.length - 1].t = Math.min(pts[pts.length - 1].t, t); }
      pts.push({ p: p.clone(), t, s: strength });
      while (pts.length > max) pts.shift();
    },
    clear() { pts.length = 0; geo.setDrawRange(0, 0); },
    update(cam, t) {
      while (pts.length && t - pts[0].t > life) pts.shift();
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n - 1, i + 1)].p, p = pts[i].p;
        tmp.subVectors(b, a); if (tmp.lengthSq() < 1e-6) tmp.set(0, 0, 1);
        tmp2.subVectors(p, cam);
        side.crossVectors(tmp, tmp2).normalize();
        const k = (t - pts[i].t) / life;
        const w = width * (1 + k * spread);
        side.multiplyScalar(w);
        const o = i * 6;
        pos[o] = p.x - side.x; pos[o + 1] = p.y - side.y; pos[o + 2] = p.z - side.z;
        pos[o + 3] = p.x + side.x; pos[o + 4] = p.y + side.y; pos[o + 5] = p.z + side.z;
        const fadeIn = Math.min(1, (n - 1 - i) / 3);        // soften the newest end
        const al = pts[i].s * (1 - k) * (1 - k) * fadeIn;
        alp[i * 2] = alp[i * 2 + 1] = al;
        age[i * 2] = age[i * 2 + 1] = k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aAlpha.needsUpdate = true; geo.attributes.aAge.needsUpdate = true;
      geo.setDrawRange(0, Math.max(0, n - 1) * 6);
    },
  };
}

// The cloud that forms around a jet just below the speed of sound.
export function createVaporCone() {
  const g = new THREE.ConeGeometry(2.6, 6.5, 32, 6, true);
  g.translate(0, -3.25, 0); g.rotateX(-Math.PI / 2);       // tip at the jet's middle, opening aft
  const mat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uA, uTime; varying vec2 vUv;
      void main() {
        float along = vUv.y;                       // 1 at the tip, 0 at the open end
        float streak = 0.6 + 0.4 * sin(vUv.x * 80.0 + sin(vUv.x * 13.0 + uTime * 9.0) * 3.0);
        float a = smoothstep(0.0, 0.45, along) * smoothstep(1.0, 0.75, along) * streak * uA;
        gl_FragColor = vec4(vec3(0.95), a * 0.55);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.set(0, 0.1, -1.2);
  mesh.renderOrder = 7;
  mesh.visible = false;
  return mesh;
}

function blobTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(0.45, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createExplosion() {
  const group = new THREE.Group();
  const fireTex = blobTexture('rgba(255,250,220,1)', 'rgba(255,130,30,0.7)');
  const smokeTex = blobTexture('rgba(60,58,55,0.9)', 'rgba(40,38,36,0.5)');
  const parts = [];
  for (let i = 0; i < 46; i++) {
    const fire = i < 22;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire ? fireTex : smokeTex, transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.visible = false; group.add(s);
    parts.push({ s, fire, v: new THREE.Vector3(), t0: 0, life: 1, size: 1 });
  }
  let active = false, t0 = 0;
  return {
    group,
    fire(at, vel, t) {
      active = true; t0 = t;
      group.position.copy(at);
      let k = 1;
      for (const p of parts) {
        k = (k * 16807) % 2147483647; const r1 = k / 2147483647; k = (k * 16807) % 2147483647; const r2 = k / 2147483647; k = (k * 16807) % 2147483647; const r3 = k / 2147483647;
        const dir = new THREE.Vector3(r1 - 0.5, Math.abs(r2) * 0.8 + 0.2, r3 - 0.5).normalize();
        p.v.copy(dir).multiplyScalar(p.fire ? 18 + r2 * 30 : 6 + r1 * 10).addScaledVector(vel, p.fire ? 0.06 : 0.02);
        p.s.position.set(0, 0, 0);
        p.t0 = (p.fire ? 0 : 0.15 + r3 * 0.5); p.life = p.fire ? 1.1 + r1 * 0.8 : 3.5 + r2 * 2.5; p.size = p.fire ? 14 + r3 * 16 : 18 + r1 * 22;
        p.s.visible = true; p.s.material.opacity = 0;
      }
    },
    update(t, dt) {
      if (!active) return;
      let any = false;
      for (const p of parts) {
        const a = t - t0 - p.t0;
        if (a < 0) { p.s.visible = false; any = true; continue; }
        const k = a / p.life;
        if (k >= 1) { p.s.visible = false; continue; }
        any = true; p.s.visible = true;
        p.s.position.addScaledVector(p.v, dt);
        if (!p.fire) p.v.y += dt * 3; else p.v.multiplyScalar(1 - dt * 1.8);
        p.s.scale.setScalar(p.size * (0.4 + k * (p.fire ? 1.4 : 2.6)));
        p.s.material.opacity = p.fire ? (1 - k) * (1 - k) : Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k) * 0.85;
      }
      active = any;
    },
    reset() { active = false; parts.forEach(p => { p.s.visible = false; }); },
  };
}
