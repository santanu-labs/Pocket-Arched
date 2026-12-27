// Sky Ace — GPU particles. Each one is written once, when it is born; the graphics chip works out its whole
// flight from that, so hundreds of sparks, flames and puffs of smoke cost almost nothing.
import * as THREE from '/vendor/three.min.js';
import { U, ATMOS_GLSL } from './sky.js';
export const KIND = { SPARK: 0, FIRE: 1, SMOKE: 2, MIST: 3, CHUNK: 4 };

export function createParticles(noiseTex, max = 1500) {
  const group = new THREE.Group(), T = { value: 0 }, quad = new THREE.PlaneGeometry(1, 1);
  const layer = (add, n) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position')); g.setAttribute('uv', quad.getAttribute('uv'));
    const mk = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, A = mk('aP'), B = mk('aV'), C = mk('aK'), D = mk('aC'); A.array.fill(-1e3); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...U, uT: T, uNoise: { value: noiseTex } },
      // aP: start, birth · aV: velocity, life · aK: size, growth, kind, drag · aC: colour, gravity
      vertexShader: `attribute vec4 aP, aV, aK, aC; uniform float uT; uniform vec3 uCam; varying vec2 vUv; varying float vA, vKind, vSeed; varying vec3 vC, vWp;
        void main(){ float t = uT - aP.w, k = t / aV.w; vUv = uv; vKind = aK.z; vSeed = fract(aP.w * 7.31 + aP.x * .013); vC = aC.rgb; vA = k;
          if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float dr = max(aK.w, .01), e = (1. - exp(-dr * t)) / dr; vec3 c = aP.xyz + aV.xyz * e + vec3(0., aC.w * t * t * .5, 0.), vel = aV.xyz * exp(-dr * t) + vec3(0., aC.w * t, 0.);
          float s = aK.x * (1. + aK.y * sqrt(k)); vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec2 q = position.xy;
          if (aK.z < .5) { vec3 d = normalize(vel + 1e-4), sd = normalize(cross(d, normalize(uCam - c) + 1e-4)); vWp = c + sd * q.x * s + d * q.y * (s * 2. + length(vel) * .03); }
          else { float a = vSeed * 6.28 + t * (vSeed - .5) * 1.6; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; vWp = c + (right * q.x + up * q.y) * s; }
          gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.); }`,
      fragmentShader: ATMOS_GLSL + `uniform sampler2D uNoise; varying vec2 vUv; varying float vA, vKind, vSeed; varying vec3 vC, vWp;
        void main(){ vec2 p = vUv * 2. - 1.; float r = length(p), f = 1. - vA, near = smoothstep(3., 16., distance(vWp, uCam)); vec3 col; float a;
          if (vKind < .5) { a = max(0., 1. - abs(p.x)) * max(0., 1. - p.y * p.y); col = mix(vC * vec3(1., .45, .2), vC * 4., f * f) * a * f; gl_FragColor = vec4(col, a * f); }
          else if (vKind > 3.5) { a = step(abs(p.x) + abs(p.y) * (.6 + vSeed), .8); gl_FragColor = vec4(applyFog(vC, vWp), a * min(1., f * 4.)); }
          else { float n = texture2D(uNoise, vUv * .33 + vSeed * 3.7 + vA * .05).g * .65 + texture2D(uNoise, vUv * .9 + vSeed * 9.1).b * .35; a = smoothstep(1., .15, r + (n - .5) * 1.1);
            if (vKind < 1.5) { a *= smoothstep(vA * .95, vA * .95 + .35, n + .25); col = mix(vec3(1.5, .20, .03), vec3(5., 2.2, .7), clamp(f * 1.3 - r * .5, 0., 1.)) * vC; a *= f; gl_FragColor = vec4(col * a * near, a * near); }
            else { float up = clamp(p.y * .5 + .5 + (n - .5) * .6, 0., 1.); vec3 V = normalize(vWp - uCam); col = vC * (uSkyCol * 1.1 + uBounce * .6 + uSunCol * (.10 + .30 * up) + uSunCol * pow(max(dot(V, uSunDir), 0.), 6.) * .35 * (1. - a)); if (vKind < 2.5) col += vec3(2.2, .55, .10) * max(0., .30 - vA) * n * step(vC.r, .3) * 2.; a *= f * smoothstep(0., .08, vA) * (vKind > 2.5 ? .30 : .80); gl_FragColor = vec4(applyFog(col, vWp), a * near); } }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = add ? 8 : 7; group.add(m); let i = 0, lo = 1e9, hi = -1;
    return { put(p, v, life, size, grow, kind, drag, c, grav, delay) { const o = i * 4; A.array.set([p.x, p.y, p.z, T.value + delay], o); B.array.set([v.x, v.y, v.z, life], o); C.array.set([size, grow, kind, drag], o); D.array.set([c[0], c[1], c[2], grav], o); lo = Math.min(lo, i); hi = Math.max(hi, i); i = (i + 1) % n; }, flush() { if (hi < 0) return; for (const a of [A, B, C, D]) { a.addUpdateRange(lo * 4, (hi - lo + 1) * 4); a.needsUpdate = true; } lo = 1e9; hi = -1; }, clear() { A.array.fill(-1e3); lo = 0; hi = n - 1; } };
  };
  const hot = layer(true, max), soft = layer(false, max >> 1), r = Math.random, V = new THREE.Vector3(), P = new THREE.Vector3(); 
  const emit = (kind, p, v, o = {}) => (kind < 1.5 ? hot : soft).put(p, v, o.life ?? 1, o.size ?? 1, o.grow ?? 1, kind, o.drag ?? 1, o.c ?? [1, 0.6, 0.25], o.grav ?? 0, o.delay ?? 0);
  const ball = (speed, up = 0) => { const a = r() * 6.2832, u = r() * 2 - 1, q = Math.sqrt(1 - u * u), s = speed * (0.25 + 0.75 * r()); return V.set(Math.cos(a) * q * s, u * s + up, Math.sin(a) * q * s); };
  return { group, emit, tick(t) { T.value = t; }, flush() { hot.flush(); soft.flush(); }, clear() { hot.clear(); soft.clear(); },
    explode(at, vel, k = 1) {
      for (let i = 0; i < 60 * k; i++) emit(KIND.FIRE, P.copy(at).add(ball(6)), ball(46, 14).addScaledVector(vel, 0.10), { life: 0.7 + r() * 1.1, size: 9 + r() * 13, grow: 1.6, drag: 2.2, delay: r() * 0.25 });
      for (let i = 0; i < 170 * k; i++) emit(KIND.SPARK, at, ball(150, 40).addScaledVector(vel, 0.2), { life: 1 + r() * 1.8, size: 0.35 + r() * 0.5, grow: 0, drag: 0.7, grav: -22 });
      for (let i = 0; i < 70 * k; i++) emit(KIND.SMOKE, P.copy(at).add(ball(8)), ball(20, 12).addScaledVector(vel, 0.05), { life: 3.5 + r() * 4, size: 13 + r() * 16, grow: 2.6, drag: 0.9, grav: 1.4, c: [0.10, 0.095, 0.09], delay: r() * 0.7 });
      for (let i = 0; i < 40 * k; i++) emit(KIND.CHUNK, at, ball(80, 36).addScaledVector(vel, 0.25), { life: 2.5 + r() * 2, size: 0.8 + r() * 1.8, grow: 0, drag: 0.25, grav: -14, c: [0.05, 0.05, 0.05] });
    },
    splash(at, vel) { for (let i = 0; i < 160; i++) emit(KIND.MIST, P.copy(at).add(ball(9)), ball(26, 44).addScaledVector(vel, 0.12), { life: 2 + r() * 2.4, size: 9 + r() * 12, grow: 1.8, drag: 0.9, grav: -13, c: [1, 1, 1] }); },
    ring(at) { for (let i = 0; i < 90; i++) emit(KIND.SPARK, at, ball(70), { life: 0.7 + r() * 0.8, size: 0.5, grow: 0, drag: 1.2, grav: -6, c: [1, 0.72, 0.25] }); },
  };
}
