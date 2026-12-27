// Loud Bird — Pip: a round bird with real plumage (sixteen thin shells of strands), a beak that opens as wide as you do,
// and a face that shows how loud you are. Built facing +z.
import * as THREE from '/vendor/three.min.js';
import { Sculpt, PAINT, GLOSS } from '/games/timber/sculpt.js';

const SHELLS = 18, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), C = c => new THREE.Color(c);
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function plumage(U) {
  const s = new THREE.SphereGeometry(1, 44, 32), g = new THREE.InstancedBufferGeometry(); g.index = s.index; g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal);
  g.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(SHELLS).map((_, i) => i / (SHELLS - 1)), 1)); g.instanceCount = SHELLS;
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `
      attribute float aH; uniform float uLen, uTime, uShake; uniform vec3 uBlow; varying float vH; varying vec3 vP, vN, vW;
      void main(){ vH = aH; vP = position; vec3 n = normal; float L = uLen * (1. + .35*smoothstep(.2, -.8, position.z)) * (1. - .75*smoothstep(.55, .95, position.z));   // short on the face, long behind
        vec3 p = position * vec3(.47, .455, .49); p.y += .02*position.z*position.z; p.xz *= 1. - .10*position.y;
        vec3 lay = vec3(0., -.55, -.65) + uBlow + uShake * vec3(sin(uTime*60. + position.y*9.), cos(uTime*71. + position.x*8.), 0.) * .5;
        p += (n * aH + lay * aH*aH * .75) * L; vN = normalize(mat3(modelMatrix) * n); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec3 uBack, uBelly, uTip, uSun, uSunCol, uSky, uGround; uniform float uFlash; varying float vH; varying vec3 vP, vN, vW;
      vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      void main(){
        vec3 q = vP * vec3(27., 27., 17.), id = floor(q); float best = 9.; vec3 rid = id;
        for (int i = 0; i < 8; i++) { vec3 o = vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)) - step(fract(q), vec3(.5)); vec3 c = id + o, r = h3(c + 7.); float d = length(q - (c + .5 + (r - .5) * .7)); if (d < best) { best = d; rid = r; } }
        float len = .55 + .45 * rid.x; if (vH > .01 && (vH > len || best > .74 * (1. - vH / len * .82))) discard;
        float face = smoothstep(.02, .26, vP.z * .92 - vP.y * .52 - .14 + (rid.y - .5) * .12);
        vec3 col = mix(uBack * (.82 + .36 * rid.z), uBelly * (.93 + .12 * rid.z), face);
        col = mix(col, uTip, smoothstep(.74, .92, vP.y - vP.z * .25 + rid.y * .08) * .85);
        vec3 ck = vec3(abs(vP.x) - .60, vP.y + .10, vP.z - .74); col = mix(col, vec3(.95, .33, .33), (1. - smoothstep(.10, .24, length(ck))) * .6);
        float ao = mix(.42, 1.12, pow(vH, .7)); vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float d = dot(N, uSun);
        vec3 light = uSunCol * smoothstep(-.35, 1., d) * 1.15 + mix(uGround, uSky, N.y*.5 + .5); float rim = pow(1. - max(dot(N, V), 0.), 2.6);
        col = col * light * ao + (uSunCol * .35 + uSky * .5) * rim * vH * .55 * mix(vec3(1.), col * 1.6, .6); col = mix(col, vec3(1.), uFlash * .55);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

export class Bird {
  constructor(light) {
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); this.body = new THREE.Group(); this.body.position.y = 0.6; this.tilt.add(this.body);
    this.U = { uLen: { value: 0.11 }, uTime: { value: 0 }, uShake: { value: 0 }, uBlow: { value: new THREE.Vector3() }, uFlash: { value: 0 }, uBack: { value: C('#fff') }, uBelly: { value: C('#fff') }, uTip: { value: C('#fff') }, ...light };
    this.body.add(plumage(this.U)); this.part = {}; this.k = { mouth: 0, wide: 0, walk: 0, step: 0, flap: 0, blink: 1, squash: 0, sv: 0, yaw: 0.98, pitch: 0, puff: 0 }; this.next = 1.5; this.look = new THREE.Vector2();
    const eye = s => { const g = new THREE.Group(); g.position.set(s * 0.185, 0.135, 0.405); g.rotation.set(-0.12, s * 0.36, 0);
      const w = new Sculpt().ball('#ffffff', [0, 0, 0], [0.128, 0.142, 0.075]).mesh(GLOSS, false), p = new Sculpt().ball('#1a1218', [0, 0, 0], [0.078, 0.09, 0.035]).ball('#ffffff', [0.026, 0.036, 0.028], 0.022).blob('#ffffff', [-0.025, -0.03, 0.027], 0.011).mesh(GLOSS, false); p.position.z = 0.055; g.add(w, p); g.userData = { p }; this.body.add(g); return g; };
    this.eyes = [eye(-1), eye(1)]; this.lids = []; this.legs = [];
  }
  coat(c) {
    this.U.uBack.value.set(c.back); this.U.uBelly.value.set(c.belly); this.U.uTip.value.set(c.tip); for (const m of [...Object.values(this.part), ...this.lids, ...this.legs]) { m.parent?.remove(m); m.geometry?.dispose(); } this.lids = []; this.legs = [];
    const dark = '#' + C(c.back).multiplyScalar(0.72).getHexString(), add = (n, S, x, y, z, mat = PAINT) => { const m = S.mesh(mat, false); m.position.set(x, y, z); this.body.add(m); this.part[n] = m; return m; };
    // beak: two halves on a hinge, a mouth behind them
    add('mouth', new Sculpt().ball('#6d1a2c', [0, 0, 0.02], [0.1, 0.075, 0.07]).ball('#ff7d92', [0, -0.03, 0.055], [0.055, 0.03, 0.055]), 0, -0.03, 0.44);
    const horn = (S, k) => S.ball((x, y, z) => (z > 0.5 ? '#' + C(c.beak).lerp(C('#fff2c0'), 0.25).getHexString() : c.beak), [0, 0.012 * k, 0.085], [0.118 * (k > 0 ? 1 : 0.86), k > 0 ? 0.062 : 0.042, k > 0 ? 0.165 : 0.135], [k > 0 ? 0.16 : -0.05, 0, 0]); 
    add('top', horn(new Sculpt(), 1).blob(dark, [-0.035, 0.06, 0.13], 0.011).blob(dark, [0.035, 0.06, 0.13], 0.011), 0, -0.015, 0.43); add('low', horn(new Sculpt(), -1), 0, -0.05, 0.43);
    // a crest, a tail, wings
    const t = new Sculpt(); for (const [a, l, z] of [[-0.42, 0.15, 0.02], [0, 0.23, 0.03], [0.4, 0.16, 0], [0.12, 0.14, -0.09]]) t.ball(c.tip, [Math.sin(a) * l * 0.9, Math.cos(a) * l * 0.8, z - l * 0.25], [0.038, l * 0.62, 0.05], [-0.35, 0, -a]); add('crest', t, 0, 0.47, 0.03);
    const q = new Sculpt(); for (const a of [-0.38, -0.13, 0.13, 0.38]) q.ball(Math.abs(a) > 0.2 ? dark : c.tip, [Math.sin(a) * 0.26, 0.05, -Math.cos(a) * 0.24], [0.062, 0.022, 0.24], [0.28, -a, 0]); add('tail', q, 0, -0.02, -0.46);
    for (const s of [-1, 1]) {
      const w = new Sculpt(); for (let i = 0; i < 6; i++) { const k = i / 5, a = 0.25 + k * 1.15, l = 0.52 - k * 0.17; w.ball(i < 3 ? c.tip : dark, [s * Math.cos(a) * l * 0.55, -0.012 * i, -Math.sin(a) * l * 0.6], [l * 0.5, 0.02, 0.062], [0, s * a, 0]); }
      for (let i = 0; i < 5; i++) { const k = i / 4, a = 0.2 + k * 1.1, l = 0.33 - k * 0.07; w.ball(c.back, [s * Math.cos(a) * l * 0.5, 0.022, -Math.sin(a) * l * 0.55], [l * 0.5, 0.026, 0.058], [0, s * a, 0]); }
      w.ball(c.back, [s * 0.07, 0.015, -0.03], [0.15, 0.055, 0.12]); add(s < 0 ? 'wl' : 'wr', w, s * 0.45, 0.05, 0.02);
      const lid = new Sculpt().add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), c.back, [0, 0, 0], [0, 0, 0], [0.142, 0.158, 0.102]).mesh(PAINT, false); this.eyes[(s + 1) / 2].add(lid); this.lids.push(lid);
      const L = new Sculpt().stick(c.beak, [0, 0, 0], [0, -0.17, 0.02], 0.026, 0.022, 7); for (const a of [-0.55, 0, 0.55]) L.stick(c.beak, [0, -0.17, 0.0], [Math.sin(a) * 0.15, -0.182, 0.02 + Math.cos(a) * 0.15], 0.024, 0.017, 6).blob(c.beak, [Math.sin(a) * 0.15, -0.182, 0.02 + Math.cos(a) * 0.15], 0.02); L.stick(c.beak, [0, -0.17, 0], [0, -0.182, -0.07], 0.02, 0.014, 6);
      const leg = L.mesh(PAINT, false); leg.position.set(s * 0.15, 0.2, 0); this.tilt.add(leg); this.legs.push(leg);
    }
  }
  bump(v) { this.k.sv += v; }
  // s: { v: voice, speed, air, vy, flap, mood: ''|'hurt'|'hush'|'joy', yaw }
  update(dt, t, s) {
    const k = this.k, P = this.part, U = this.U, hurt = s.mood === 'hurt', joy = s.mood === 'joy', hush = s.mood === 'hush'; U.uTime.value = t;
    k.mouth = ease(k.mouth, hurt ? 1 : joy ? 0.55 + 0.4 * Math.sin(t * 9) : cl((s.v - 0.12) * 1.25), 32, dt); k.wide = ease(k.wide, hurt ? 1 : hush ? 0.75 : s.air ? 0.6 : cl((s.v - 0.4) * 1.6), 14, dt); k.puff = ease(k.puff, s.v, 9, dt);
    P.top.rotation.x = -0.06 - k.mouth * 0.42; P.low.rotation.x = 0.03 + k.mouth * 0.72; P.mouth.scale.setScalar(0.5 + 0.55 * k.mouth); P.mouth.position.z = 0.42 + 0.02 * k.mouth;
    U.uLen.value = 0.105 + 0.075 * k.puff + (hurt ? 0.1 : 0) - (s.vy > 2 ? 0.02 : 0); U.uShake.value = ease(U.uShake.value, s.v > 0.6 || hurt ? 0.25 : 0, 12, dt); U.uBlow.value.set(0, cl(-s.vy * 0.09, -0.5, 0.75), -cl(s.speed * 0.13));
    // a springy squash and stretch
    k.sv += (-k.squash * 190 - k.sv * 13) * dt; k.squash += k.sv * dt; const st = cl(s.air ? s.vy * 0.016 : 0, -0.12, 0.16) + cl(k.squash, -0.3, 0.3), sing = k.mouth * 0.05;
    k.walk = ease(k.walk, s.air ? 0 : cl(s.speed / 2.4), 14, dt); k.step += dt * (6 + s.speed * 3.6) * (k.walk > 0.02 ? 1 : 0); const a = k.step, bob = Math.abs(Math.sin(a)) * 0.05 * k.walk;
    this.body.scale.set(1 - st * 0.55 + sing, 1 + st + sing * 0.4, 1 - st * 0.55 + sing); this.body.position.y = 0.6 + bob + st * 0.35 + Math.sin(t * 2.2) * 0.008; this.body.rotation.z = Math.sin(a) * 0.075 * k.walk;
    this.body.rotation.x = -k.mouth * 0.2 + (hush ? 0.18 : 0) + 0.1 * k.walk; this.tilt.rotation.x = k.pitch = ease(k.pitch, hurt ? k.pitch - dt * 60 : s.air ? cl(-s.vy * 0.045, -0.35, 0.4) : 0, hurt ? 20 : 10, dt); if (!hurt) k.pitch = cl(k.pitch, -0.6, 0.6);
    this.legs.forEach((l, i) => { const p = a + i * Math.PI; l.rotation.x = s.air ? (hurt ? Math.sin(t * 30 + i * 3) * 0.9 : ease(l.rotation.x, 0.75, 12, dt)) : Math.sin(p) * 0.85 * k.walk; l.position.y = 0.19 + Math.max(0, Math.cos(p)) * 0.085 * k.walk; });
    const beat = s.flap || hurt ? Math.sin(t * 46) * 0.95 + 0.25 : s.air ? 0.75 + Math.sin(t * 18) * 0.12 : joy ? 0.5 + Math.sin(t * 20) * 0.6 : -0.95 + k.mouth * 0.75 + Math.sin(a * 2) * 0.08 * k.walk; k.flap = ease(k.flap, beat, 38, dt); P.wl.rotation.z = -k.flap; P.wr.rotation.z = k.flap; P.wl.rotation.y = -0.15; P.wr.rotation.y = 0.15;
    P.crest.rotation.x = -0.15 + k.puff * 0.45 + cl(s.vy * 0.05, -0.5, 0.4) + Math.sin(a * 2) * 0.1 * k.walk; P.crest.scale.setScalar(1 + k.puff * 0.35); P.tail.rotation.x = 0.35 - k.puff * 0.5 + Math.sin(a * 2 + 1) * 0.1 * k.walk;
    if ((this.next -= dt) < 0) this.next = 1.6 + Math.random() * 3; const bl = this.next < 0.13 && !hurt ? 0 : 1; k.blink = ease(k.blink, bl, 45, dt); const open = k.blink * (joy ? 0.62 : hush ? 1 : 0.8 + 0.2 * k.wide);
    this.eyes.forEach((e, i) => { const w = 1 + 0.2 * k.wide; e.scale.set(w, w, 1); this.lids[i].rotation.x = -1.7 + (1 - open) * 1.75; const p = e.userData.p, z = hurt ? 0.55 : 1 - 0.18 * k.wide; p.scale.set(z, z, 1); p.position.x = ease(p.position.x, cl(this.look.x, -1, 1) * 0.036, 10, dt); p.position.y = ease(p.position.y, cl(this.look.y, -1, 1) * 0.036, 10, dt); });
    this.root.rotation.y = k.yaw = ease(k.yaw, s.yaw ?? 0.98, 7, dt);
  }
}
