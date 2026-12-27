// Sky Ace — what Drone Hunt looks like: striped balloons with a bullseye, orange target drones, missiles and their smoke.
import * as THREE from '/vendor/three.min.js';
import { U, ATMOS_GLSL } from './sky.js';
import { KIND } from './particles.js';
import { createRibbon } from './effects.js';

const ORANGE = [1.0, 0.20, 0.025], WHITE = [0.86, 0.86, 0.84], DARK = [0.035, 0.038, 0.045], GOLD = [1.0, 0.56, 0.08], GREY = [0.42, 0.44, 0.47], RED = [0.85, 0.045, 0.03];
const PARTY = [[RED, WHITE], [[0.03, 0.20, 0.75], [1, 0.62, 0.05]], [[0.02, 0.45, 0.36], WHITE], [[0.50, 0.06, 0.55], [1, 0.42, 0.10]]];

// Join coloured parts into one mesh. A part: [geometry, colour or fn(x, y, z of the face) → colour, x, y, z, rx, ry, rz, glow]
function bake(parts) {
  const P = [], N = [], C = [], m = new THREE.Matrix4(), e = new THREE.Euler();
  for (const [geo, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, glow = 0] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p0 = g.getAttribute('position'), mid = [];
    for (let i = 0; i < p0.count; i += 3) mid.push([0, 1, 2].map(k => (p0.array[i * 3 + k] + p0.array[i * 3 + 3 + k] + p0.array[i * 3 + 6 + k]) / 3));
    m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z); g.applyMatrix4(m);
    P.push(...p0.array); N.push(...g.getAttribute('normal').array);
    for (let i = 0; i < p0.count; i++) { const c = typeof col === 'function' ? col(...mid[Math.floor(i / 3)]) : col; C.push(c[0], c[1], c[2], glow); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(C), 4));
  return g;
}
const V2 = (r, y) => new THREE.Vector2(r, y), lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => V2(...p)), n);

// a flat fin: outline in x–z, given a little thickness
function fin(pts, t = 0.08) { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.rotateX(Math.PI / 2); return g; }

function balloonGeo([a, b]) {
  const n = 24, prof = []; for (let i = 0; i <= 22; i++) { const k = i / 22, th = k * Math.PI; prof.push([Math.max(0.01, Math.sin(th) * 15 * (1 - 0.13 * Math.cos(th))), Math.cos(th) * -17 - (k < 0.12 ? (0.12 - k) * 30 : 0)]); }
  const gore = (x, y, z) => { const i = Math.floor((Math.atan2(x, z) / 6.2832 + 1) * 12 + 1e-4) % 12; return Math.abs(y) < 2.4 ? b : i % 2 ? a : b; };
  const parts = [[lathe(prof, n), gore], [new THREE.CylinderGeometry(0.12, 0.12, 12, 5), DARK, 0, -24, 0]];
  [[7, RED], [5.2, WHITE], [3.4, RED], [1.6, WHITE]].forEach(([r, c], i) => parts.push([new THREE.CylinderGeometry(r, r, 0.4 + i * 0.12, 32), c, 0, -36, 0, Math.PI / 2, 0, 0, 0.12]));
  return bake(parts);
}
function droneGeo(main) {
  const body = lathe([[0.02, -5.2], [0.28, -4.7], [0.52, -3.7], [0.66, -2.2], [0.68, 1.2], [0.6, 3.2], [0.42, 4.6], [0.36, 4.7]].reverse(), 18); body.rotateX(Math.PI / 2);     // nose to −z
  const wing = s => fin([[0, -0.9], [s * 4.4, 1.5], [s * 4.4, 2.5], [0, 1.9]].sort(() => 0), 0.13), tail = s => fin([[0, 0], [s * 1.9, 1.1], [s * 1.9, 1.8], [0, 1.6]], 0.1);
  const band = (x, y, z) => (z < -4.2 ? DARK : Math.abs(z + 1.4) < 0.5 || Math.abs(z - 2.9) < 0.45 ? WHITE : main);
  const tip = (x, y, z) => (Math.abs(x) > 3.1 ? WHITE : main);
  return bake([[body, band], [wing(1), tip, 0.4], [wing(-1), tip, -0.4], [tail(1), main, 0.25, 0.3, 2.9, 0, 0, 0.75], [tail(-1), main, -0.25, 0.3, 2.9, 0, 0, -0.75],
    [new THREE.CylinderGeometry(0.42, 0.5, 2.6, 14), main, 0, 0.72, 0.9, Math.PI / 2], [new THREE.CylinderGeometry(0.34, 0.34, 0.1, 14), DARK, 0, 0.74, -0.42, Math.PI / 2],
    [new THREE.CylinderGeometry(0.3, 0.3, 0.08, 14), [3.4, 1.1, 0.25], 0, 0, 4.74, Math.PI / 2, 0, 0, 1]]);
}
function missileGeo() {
  const parts = [[new THREE.CylinderGeometry(0.075, 0.075, 2.5, 10), (x, y) => (Math.abs(y + 0.55) < 0.09 ? [0.75, 0.55, 0.05] : WHITE), 0, 0, 0, Math.PI / 2], [new THREE.SphereGeometry(0.075, 10, 6), GREY, 0, 0, -1.25]];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; parts.push([fin([[0, 0], [0.3, 0.3], [0.3, 0.5], [0, 0.5]], 0.025), GREY, Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.72, 0, 0, a], [fin([[0, 0], [0.2, 0.2], [0, 0.26]], 0.025), GREY, Math.cos(a) * 0.07, Math.sin(a) * 0.07, -0.85, 0, 0, a]); }
  return bake(parts);
}

export function createTargets(dust) {
  const group = new THREE.Group(), rails = new THREE.Group();
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec4 aC; varying vec4 vC; varying vec3 vN, vWp; void main(){ vC = aC; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: ATMOS_GLSL + `varying vec4 vC; varying vec3 vN, vWp;
      void main(){ vec3 N = normalize(vN), V = normalize(uCam - vWp); if (dot(N, V) < 0.) N = -N;
        float d = dot(N, uSunDir), lit = clamp(d * .8 + .2, 0., 1.), rim = pow(1. - max(dot(N, V), 0.), 3.);
        vec3 light = uSunCol * lit * .55 + mix(uBounce, uSkyCol, N.y * .5 + .5) * 1.5;
        vec3 col = vC.rgb * light + uSunCol * pow(max(dot(N, normalize(uSunDir + V)), 0.), 60.) * .35 + uSkyCol * rim * .35 + vC.rgb * vC.a * 1.2;
        gl_FragColor = vec4(applyFog(col, vWp), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const geos = { balloon: PARTY.map(balloonGeo), drone: droneGeo(ORANGE), gold: droneGeo(GOLD), missile: missileGeo() };
  const live = new Map(), trails = Array.from({ length: 6 }, () => { const r = createRibbon({ max: 150, width: 0.5, spread: 6, life: 4.5, opacity: 0.8, every: 0.035 }); group.add(r.mesh); return { r, owner: 0 }; });
  for (const x of [-3.4, -2.2, 2.2, 3.4]) { const m = new THREE.Mesh(geos.missile, mat); m.position.set(x, -0.55, 1.3); rails.add(m); }
  const order = [1, 2, 0, 3], pos = new THREE.Vector3(), v = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, -1), roll = new THREE.Quaternion(), yaw = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  const UP = new THREE.Vector3(0, 9, 0), R = Math.random, put = (o, geo) => { let m = live.get(o.id); if (!m) { m = new THREE.Mesh(geo, mat); live.set(o.id, m); group.add(m); } m.userData.seen = true; return m; };
  let spark = 0, puff = 0, trailI = 0;

  return { group, rails,
    clear() { for (const m of live.values()) group.remove(m); live.clear(); for (const t of trails) { t.r.clear(); t.owner = 0; } },
    // hunt: the rules' state · k: how far between the last two steps the picture is
    sync(hunt, k, cam, t, dt) {
      for (const m of live.values()) m.userData.seen = false;
      const at = o => pos.set(o.prev[0] + (o.pos[0] - o.prev[0]) * k, o.prev[1] + (o.pos[1] - o.prev[1]) * k, o.prev[2] + (o.pos[2] - o.prev[2]) * k);
      for (const o of hunt.targets) {
        if (!o.alive) continue;
        const b = o.kind === 'balloon', m = put(o, b ? geos.balloon[Math.floor(o.seed * PARTY.length)] : geos[o.kind]); m.position.copy(at(o));
        if (b) { m.rotation.set(Math.sin(t * 0.7 + o.seed * 9) * 0.05, Math.atan2(cam.x - m.position.x, cam.z - m.position.z), Math.cos(t * 0.6 + o.seed * 5) * 0.05); m.scale.setScalar(1.15); }
        else { m.quaternion.setFromAxisAngle(Y, -o.hdg).multiply(yaw.setFromAxisAngle(X, o.gamma)).multiply(roll.setFromAxisAngle(Z, o.bank)); m.scale.setScalar(1.7); }
      }
      spark += dt * 90; puff += dt * 14; const ns = Math.floor(spark), np = Math.floor(puff); spark -= ns; puff -= np;
      for (const o of hunt.missiles) {
        const m = put(o, geos.missile); m.position.copy(at(o)); v.fromArray(o.vel); dir.copy(v).normalize(); m.quaternion.setFromUnitVectors(Z, dir); m.scale.setScalar(1.5);
        let tr = trails.find(x => x.owner === o.id); if (!tr) { tr = trails[trailI++ % trails.length]; tr.r.clear(); tr.owner = o.id; }
        q.copy(m.position).addScaledVector(dir, -2.2); tr.r.push(q, o.motor ? 1 : 0, t);
        if (o.motor) {
          for (let i = 0; i < ns; i++) dust.emit(KIND.SPARK, q, pos.copy(v).multiplyScalar(0.75 + R() * 0.1).add(dir.set((R() - 0.5) * 9, (R() - 0.5) * 9, (R() - 0.5) * 9)), { life: 0.12 + R() * 0.25, size: 0.14 + R() * 0.16, grow: 0, drag: 1 });
          for (let i = 0; i < np; i++) dust.emit(KIND.FIRE, q, pos.copy(v).multiplyScalar(0.97), { life: 0.16, size: 1.3, grow: 0.4, drag: 0.4 });
        }
      }
      for (const [id, m] of live) if (!m.userData.seen) { group.remove(m); live.delete(id); }
      for (const tr of trails) tr.r.update(cam, t);
      rails.children.forEach((m, i) => (m.visible = order.indexOf(i) < hunt.ammo));
    },
    // a hit: confetti for a balloon, fire and wreckage for a drone
    bust(e) {
      const at = new THREE.Vector3(...e.at), vel = new THREE.Vector3(...e.vel), V = new THREE.Vector3(), P = new THREE.Vector3();
      const ball = s => { const a = R() * 6.2832, u = R() * 2 - 1, w = Math.sqrt(1 - u * u), k = s * (0.3 + 0.7 * R()); return V.set(Math.cos(a) * w * k, u * k, Math.sin(a) * w * k); };
      if (e.kind === 'balloon') {
        const c = PARTY[Math.floor(e.seed * PARTY.length)];
        for (let i = 0; i < 130; i++) dust.emit(KIND.CHUNK, P.copy(at).add(ball(13)), ball(48).add(UP), { life: 2.2 + R() * 2.4, size: 2 + R() * 4, grow: 0, drag: 1.7, grav: -6, c: c[i % 2].map(x => x * 1.3) });
        for (let i = 0; i < 40; i++) dust.emit(KIND.SMOKE, P.copy(at).add(ball(12)), ball(34), { life: 1 + R() * 1.1, size: 13 + R() * 12, grow: 1.2, drag: 2, c: c[i % 2].map((x, k) => Math.max(k ? 0.05 : 0.31, x * 1.25)) });      // puffs in its own colours
        for (let i = 0; i < 60; i++) dust.emit(KIND.SPARK, at, ball(110), { life: 0.4 + R() * 0.7, size: 0.9 + R() * 0.7, grow: 0, drag: 1.4, grav: -9 });
      } else {
        dust.explode(at, vel, e.kind === 'gold' ? 0.8 : 0.5);
        for (let i = 0; i < 24; i++) dust.emit(KIND.CHUNK, at, ball(65).addScaledVector(vel, 0.4), { life: 2.5 + R() * 2, size: 0.7 + R() * 1.6, grow: 0, drag: 0.35, grav: -12, c: e.kind === 'gold' ? GOLD : ORANGE });
      }
    },
    flares(e) { const at = new THREE.Vector3(...e.at), vel = new THREE.Vector3(...e.vel); for (let i = 0; i < 9; i++) { const d = i * 0.09, p = at.clone().addScaledVector(vel, d); dust.emit(KIND.FIRE, p, vel.clone().multiplyScalar(0.5).add(q.set((R() - 0.5) * 50, -6 - R() * 16, (R() - 0.5) * 50)), { life: 2.4, size: 5, grow: 0.3, drag: 0.9, grav: -9, delay: d }); } },
  };
}
