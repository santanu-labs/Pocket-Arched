// Timber — the table: board, tray, blocks, lamp light and loose chips. One unit is one board cell; y = 0 is the board's surface.
import * as THREE from '/vendor/three.min.js';
import { N, CELL_H, WOOD_SETS } from './config.js';
import { blockMaterial, blockGeometry, boardTexture, tableTexture, grain, tex } from './wood.js';
import { Sculpt, PAINT, GLOSS } from './sculpt.js';
import { DEFS, environment, fireflies, drifting } from './worlds.js';
import { sleeper } from './critters.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TABLE_Y = -0.42, EDGE = -7.5, TRAY_Z = 7.15, TRAY_Y = TABLE_Y + 0.16, SLOT = 3.08;
export const FRIEND_SPOTS = [-0.65, 0.65, -1.95, 1.95, -3.22, 3.22].map((x, i) => ({ p: V(x, TABLE_Y, -6.25 - (i % 2) * 0.25), yaw: -x * 0.07 }));

export class Stage {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(28, 1, 1, 120); this.v = V(0, 0, 0);
    const s = this.scene;
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(2048, 2048); Object.assign(c.camera, { left: -11, right: 11, top: 11, bottom: -13, near: 1, far: 50 }); c.bias = -0.0006; c.normalBias = 0.025; c.radius = 3.2;
    this.hemi = new THREE.HemisphereLight('#fff', '#a86', 0.8); this.lamp = new THREE.PointLight('#ffac52', 0, 40, 1.15); this.lamp.position.set(4.6, 2.3, -5.7); this.fill = new THREE.PointLight('#ffbd72', 0, 60, 1.0); this.fill.position.set(-1, 9, 6);
    s.add(this.sun, this.sun.target, this.hemi, this.lamp, this.fill);
    // table
    const T = tableTexture(), tm = new THREE.MeshStandardMaterial({ map: T.map, bumpMap: T.bump, bumpScale: 2, roughness: 0.52, envMapIntensity: 0.6 });
    const g = new THREE.PlaneGeometry(90, 40); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 14.5 + 0.5, P.getZ(i) / 26);
    const top = new THREE.Mesh(g, tm); top.position.set(0, TABLE_Y, EDGE + 20); top.receiveShadow = true; s.add(top);
    const lip = new THREE.CylinderGeometry(0.22, 0.22, 90, 12, 1), lu = lip.attributes.uv; for (let i = 0; i < lu.count; i++) lu.setXY(i, lu.getY(i) * 90 / 14.5, 0.13 + lu.getX(i) * 0.02);
    const L = new THREE.Mesh(lip, tm); L.rotation.z = Math.PI / 2; L.position.set(0, TABLE_Y - 0.22, EDGE); s.add(L);
    // board: carved top, raised frame, soft corners
    const B = boardTexture(), bg = new THREE.PlaneGeometry(N, N); bg.rotateX(-Math.PI / 2);
    const board = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: B.map, bumpMap: B.bump, bumpScale: 3, roughness: 0.52, envMapIntensity: 0.55 })); board.receiveShadow = true; s.add(board);
    const fm = blockMaterial({ l: '#8a5733', d: '#4b2a14', f: 5, w: 0.9 }, 9), bar = (w, d, x, z, k) => { const m = new THREE.Mesh(blockGeometry(k, w, 0.62, d, 0.11), fm); m.position.set(x, -0.13, z); m.castShadow = m.receiveShadow = true; s.add(m); };
    const o = N / 2 + 0.24; bar(N + 0.96, 0.48, 0, -o, 1); bar(N + 0.96, 0.48, 0, o, 2); bar(0.48, N + 0.02, -o, 0, 3); bar(0.48, N + 0.02, o, 0, 4);
    // the tray the pieces wait on
    const tray = new THREE.Mesh(blockGeometry(5, 9.6, 0.2, 3.5, 0.09), blockMaterial({ l: '#6f4629', d: '#3f2411', f: 4, w: 1.1 }, 12)); tray.position.set(0, TABLE_Y + 0.06, TRAY_Z); tray.receiveShadow = tray.castShadow = true; s.add(tray);
    const felt = document.createElement('canvas'); felt.width = 768; felt.height = 256; const fg = felt.getContext('2d'); fg.filter = 'blur(5px)'; fg.fillStyle = 'rgba(18,8,2,.42)'; for (let i = 0; i < 3; i++) { fg.beginPath(); fg.roundRect(18 + i * 250, 16, 232, 224, 30); fg.fill(); }
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.3), new THREE.MeshStandardMaterial({ map: tex(felt), transparent: true, roughness: 0.9, depthWrite: false })); fp.rotation.x = -Math.PI / 2; fp.position.set(0, TRAY_Y + 0.004, TRAY_Z); fp.receiveShadow = true; s.add(fp);

    this.geos = [...Array(8).keys()].map(k => blockGeometry(k)); this.sets = {}; this.woods = this.woodsFor('classic');
    // hollows for sleepers
    const h = document.createElement('canvas'); h.width = h.height = 128; const hg = h.getContext('2d'); let q = hg.createRadialGradient(64, 64, 20, 64, 64, 62); q.addColorStop(0, '#120903'); q.addColorStop(0.72, '#2c1709'); q.addColorStop(0.8, '#5b3418'); q.addColorStop(0.92, 'rgba(120,72,34,.85)'); q.addColorStop(1, 'rgba(120,72,34,0)'); hg.fillStyle = q; hg.fillRect(0, 0, 128, 128);
    this.hollowMat = new THREE.MeshStandardMaterial({ map: tex(h), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }); this.hollowGeo = new THREE.PlaneGeometry(0.84, 0.84); this.hollowGeo.rotateX(-Math.PI / 2);

    // where a piece would land, and the lines that would clear
    this.ghosts = [...Array(9)].map((_, k) => { const m = new THREE.Mesh(this.geos[k % 8], new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5, roughness: 0.6, depthWrite: false })); m.scale.set(0.96, 0.5, 0.96); m.visible = false; s.add(m); return m; });
    const gl = document.createElement('canvas'); gl.width = gl.height = 64; const gg = gl.getContext('2d'); q = gg.createRadialGradient(32, 32, 4, 32, 32, 44); q.addColorStop(0, '#fff'); q.addColorStop(1, '#8a8a8a'); gg.fillStyle = q; gg.beginPath(); gg.roundRect(3, 3, 58, 58, 10); gg.fill();
    const pg = new THREE.PlaneGeometry(0.98, 0.98); pg.rotateX(-Math.PI / 2); this.glow = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: tex(gl), color: '#ffb040', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 81); this.glow.count = 0; this.glow.frustumCulled = false; s.add(this.glow);

    // chips and dust
    this.chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.045, 0.075), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 260); this.chips.frustumCulled = false; this.chips.castShadow = true; s.add(this.chips); this.bits = []; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler();
    for (let i = 0; i < 260; i++) { this.bits.push({ life: 0, p: V(0, -9, 0), v: V(0, 0, 0), r: V(0, 0, 0), w: V(0, 0, 0) }); this.chips.setColorAt(i, new THREE.Color('#fff')); this.chips.setMatrixAt(i, this.M.makeScale(0, 0, 0)); } this.bit = 0;
    const pc = document.createElement('canvas'); pc.width = pc.height = 64; const pp = pc.getContext('2d'); q = pp.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,236,205,.7)'); q.addColorStop(1, 'rgba(255,236,205,0)'); pp.fillStyle = q; pp.fillRect(0, 0, 64, 64);
    const pt = tex(pc); this.puffs = [...Array(16)].map(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, opacity: 0 })); m.userData = { life: 0 }; s.add(m); return m; }); this.puff = 0;
    this.free = []; this.world = -1; this.props = []; this.lampOn = 0; this.kick = 0;
    this.leaves = drifting(16, 3, ['#e08a2c', '#d9632a', '#efb23a', '#c2482a'], [-7, TABLE_Y, -7, 14, 9, 15], 0.42); this.leaves.castShadow = true; this.leaves.visible = false; s.add(this.leaves);
    this.flies = fireflies(22, [-6.5, 0.6, -7, 13, 3, 15], 420, 9); this.flies.visible = false; s.add(this.flies);
  }
  woodsFor(id) { return this.sets[id] ||= WOOD_SETS.find(w => w.id === id).woods.map((w, i) => blockMaterial(w, i)); }

  block(w, friend, seed = Math.floor(Math.random() * 8)) {
    const m = new THREE.Mesh(this.geos[seed], this.woods[w]); m.castShadow = m.receiveShadow = true; m.userData = { w };
    if (friend) {
      const g = new THREE.Group(), d = new THREE.Mesh(this.hollowGeo, this.hollowMat), h = sleeper(friend); d.position.y = CELL_H / 2 + 0.003; d.receiveShadow = true;
      h.position.set(0, CELL_H / 2 - 0.02, 0.03); h.rotation.x = -0.95; h.scale.setScalar(Math.min(1.25, 0.31 / h.userData.r)); g.add(d, h); m.add(g); m.userData.friend = { id: friend, group: g, head: h, s: h.scale.x, ph: Math.random() * 9 };
    }
    return m;
  }

  // small things on the table corners, one pair per scene
  makeProps(i) {
    const A = new Sculpt(), G = new Sculpt(), g = new THREE.Group(), R = Math.random;
    if (i === 0) {
      A.stick('#c96f45', [-4.95, 0, -6.5], [-4.95, 0.85, -6.5], 0.42, 0.56, 20).stick('#d67d52', [-4.95, 0.78, -6.5], [-4.95, 0.98, -6.5], 0.62, 0.62, 20).stick('#3f2a1c', [-4.95, 0.97, -6.5], [-4.95, 0.99, -6.5], 0.55, 0.55, 16);
      for (let k = 0; k < 34; k++) { const a = k * 2.4, t = k / 34, r = 0.62 * (1 - t); A.ball(k % 5 ? '#6fa35a' : '#8bbd70', [-4.95 + Math.cos(a) * r, 1.05 + t * 0.42, -6.5 + Math.sin(a) * r], [0.12, 0.05, 0.24], [-0.5 - t * 0.7, Math.PI / 2 - a, 0]); }
      G.stick('#f2ede2', [4.95, 0, -6.4], [4.95, 0.95, -6.4], 0.44, 0.48, 24); for (let k = 0; k <= 12; k++) { const a = -1.4 + k / 12 * 2.8; G.ball('#f2ede2', [5.35 + Math.cos(a) * 0.32, 0.5 + Math.sin(a) * 0.3, -6.4], 0.065); } G.stick('#4c7fa8', [4.95, 0.62, -6.4], [4.95, 0.74, -6.4], 0.468, 0.474, 24).stick('#3b2013', [4.95, 0.94, -6.4], [4.95, 0.955, -6.4], 0.41, 0.41, 20);
    } else if (i === 1) {
      let y = 0; for (const [r, h, c] of [[0.58, 0.4, '#7d8186'], [0.47, 0.36, '#b3a78f'], [0.4, 0.34, '#5f666e'], [0.27, 0.26, '#c9bfae']]) { A.ball(c, [4.85 + (R() - 0.5) * 0.2, y + h / 2, -6.5 + (R() - 0.5) * 0.12], [r, h / 2 + 0.02, r * 0.86], [0, R() * 3, 0]); y += h - 0.07; }
      G.stick('#5e8fb5', [-4.95, 0, -6.5], [-4.95, 0.7, -6.5], 0.4, 0.44, 20).stick('#7fadcf', [-4.95, 0.66, -6.5], [-4.95, 0.76, -6.5], 0.48, 0.48, 20);
      for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.15 + (k % 4) * 0.16, x = -4.95 + Math.cos(a) * r, z = -6.5 + Math.sin(a) * r, y2 = 1.15 + (k % 3) * 0.24; A.stick('#5b8a3f', [-4.95, 0.7, -6.5], [x, y2, z], 0.022, 0.018, 5); const c = ['#ffffff', '#ffd45a', '#8fb3f2'][k % 3]; for (let j = 0; j < 7; j++) A.ball(c, [x + Math.cos(j * 0.9) * 0.1, y2 + 0.02, z + Math.sin(j * 0.9) * 0.1], [0.075, 0.03, 0.045], [0, -j * 0.9, 0]); A.ball('#f2a52c', [x, y2 + 0.035, z], 0.052); }
    } else if (i === 2) {
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; A.ball('#e2741f', [-4.95 + Math.cos(a) * 0.32, 0.45, -6.45 + Math.sin(a) * 0.32], [0.33, 0.46, 0.27], [0, -a, 0]); } A.stick('#6d7a35', [-4.95, 0.8, -6.45], [-4.87, 1.15, -6.4], 0.09, 0.06, 8);
      for (let k = 0; k < 60; k++) { const t = k / 60, a = k * 2.4, r = 0.36 * Math.sin(Math.PI * (0.14 + t * 0.8)); A.ball(k % 2 ? '#7a4f30' : '#8f6340', [4.95 + Math.cos(a) * r, 0.08 + t * 0.78, -6.45 + Math.sin(a) * r], [0.1, 0.035, 0.13], [-0.5, Math.PI / 2 - a, 0]); }
      for (const [x, z] of [[4.3, -6.05], [4.55, -5.8]]) A.ball('#b87a3d', [x, 0.13, z], [0.13, 0.16, 0.13], [1.2, 0, 0.4]).ball('#6b4526', [x + 0.03, 0.15, z - 0.12], [0.145, 0.07, 0.145], [1.2, 0, 0.4]);
    } else {
      const x = 4.95, z = -6.35; A.stick('#3b3330', [x, 0, z], [x, 0.14, z], 0.52, 0.48, 20).stick('#3b3330', [x, 1.32, z], [x, 1.62, z], 0.5, 0.2, 20).ball('#3b3330', [x, 1.68, z], 0.1); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.785; A.stick('#4a403b', [x + Math.cos(a) * 0.42, 0.12, z + Math.sin(a) * 0.42], [x + Math.cos(a) * 0.42, 1.34, z + Math.sin(a) * 0.42], 0.035, 0.035, 6); } for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI; A.ball('#4a403b', [x + Math.cos(a) * 0.36, 1.62 + Math.sin(a) * 0.42, z], 0.03); }
      A.stick('#f3e6c8', [x, 0.14, z], [x, 0.55, z], 0.17, 0.16, 12); const f = new Sculpt().ball('#ffdf8a', [x, 0.76, z], [0.075, 0.17, 0.075]); const fm = new THREE.Mesh(f.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })); fm.material.color.setScalar(2.4); g.add(fm);
      const gc = document.createElement('canvas'); gc.width = gc.height = 64; const q = gc.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,205,110,.8)'); gr.addColorStop(0.3, 'rgba(255,160,60,.25)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(gc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sp.position.set(x, 0.8, z); sp.scale.setScalar(3.4); g.add(sp); g.userData.glow = sp;
      for (const [y, c, a, w] of [[0.13, '#7a3b34', 0.25, 1.25], [0.38, '#2f5a5e', -0.12, 1.12]]) A.box(c, [-4.95, y, -6.4], [w, 0.25, 0.86], [0, a, 0]).box('#efe3cb', [-4.95 + 0.03, y, -6.4 + 0.02], [w - 0.02, 0.18, 0.86], [0, a, 0]);
    }
    if (A.p.length) g.add(A.mesh(PAINT)); if (G.p.length) g.add(G.mesh(GLOSS)); g.position.y = TABLE_Y; g.visible = false; this.scene.add(g); return g;
  }
  setWorld(i, instant) {
    if (i === this.world) return; const from = this.world; this.world = i; this.props[i] ||= this.makeProps(i);
    const d = DEFS[i].fg, c = h => new THREE.Color(h); this.goal = { sun: c(d.sun), sunI: d.sunI, dir: V(...d.dir).normalize().multiplyScalar(22), sky: c(d.sky), gnd: c(d.gnd), hemi: d.hemi, env: d.env, lamp: d.lamp, expo: d.expo };
    this.from = instant || from < 0 ? null : { sun: this.sun.color.clone(), sunI: this.sun.intensity, dir: this.sun.position.clone(), sky: this.hemi.color.clone(), gnd: this.hemi.groundColor.clone(), hemi: this.hemi.intensity, env: this.scene.environmentIntensity, lamp: this.lampOn, expo: this.r.toneMappingExposure };
    this.old = from; this.k = instant || from < 0 ? 1 : 0; this.swapped = false; this.light(this.k);
  }
  light(k) {
    const g = this.goal, f = this.from || g, m = (a, b) => a + (b - a) * k, e = k * k * (3 - 2 * k);
    this.sun.color.copy(f.sun).lerp(g.sun, e); this.sun.intensity = m(f.sunI, g.sunI); this.sun.position.copy(f.dir).lerp(g.dir, e); this.hemi.color.copy(f.sky).lerp(g.sky, e); this.hemi.groundColor.copy(f.gnd).lerp(g.gnd, e); this.hemi.intensity = m(f.hemi, g.hemi); this.lampOn = m(f.lamp, g.lamp); this.r.toneMappingExposure = m(f.expo, g.expo);
    if (k >= 0.5 && !this.swapped) { this.swapped = true; this.scene.environment = environment(this.r, this.world); } this.scene.environmentIntensity = k < 0.5 ? m(f.env, 0) : g.env * Math.min(1, k * 2 - 1 + (k >= 1 ? 1 : 0));
    this.props.forEach((p, i) => { const a = i === this.world ? Math.max(0, e * 2 - 1) : i === this.old ? Math.max(0, 1 - e * 2) : 0; p.visible = a > 0; p.scale.set(1, Math.max(0.001, a), 1); });
    this.leaves.visible = this.world === 2; this.flies.visible = this.world === 3; this.flies.material.uniforms.uA.value = k;
  }

  // Frame the board and tray; whatever height is left goes to the view. Returns how much of the screen lies beyond the table.
  fit(w, h, safeTop = 0, safeBottom = 0) {
    const c = this.camera, asp = w / h, wide = asp > 0.8, pitch = (wide ? 58 : 60) * Math.PI / 180; c.aspect = asp; c.fov = wide ? 24 : 31;
    const dir = V(0, Math.sin(pitch), Math.cos(pitch)), at = V(0, 0, 1.6), top = wide ? (h > 600 ? 0.27 : 0.2) : 0.24, bot = (safeBottom + 10) / h; c.up.set(0, 1, 0);
    const corners = [[-5.12, 0.2, -5], [5.12, 0.2, -5], [-4.8, TRAY_Y, 8.95], [4.8, TRAY_Y, 8.95]], q = V(0, 0, 0); let lo = 14, hi = 140, y0, y1, x1;
    for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2; c.near = d * 0.35; c.far = d * 2.6; c.position.copy(at).addScaledVector(dir, d); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld(); y0 = 9; y1 = -9; x1 = 0;
      for (const k of corners) { q.set(...k).project(c); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); x1 = Math.max(x1, Math.abs(q.x)); } (x1 <= 0.975 && y1 - y0 <= 2 * (1 - top - bot)) ? hi = d : lo = d; }
    const spare = Math.max(0, 2 - 2 * bot - (y1 - y0) - 2 * top), want = -1 + 2 * bot + Math.min(spare * 0.3, 0.16); this.shift = y0 - want;
    c.projectionMatrix.elements[9] = this.shift; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); this.base = c.position.clone(); this.wide = wide;
    q.set(0, TABLE_Y, EDGE - 0.2).project(c); this.band = (1 - q.y) / 2; return this.band;
  }
  // screen pixel -> a point on the plane at height y
  ray(px, py, w, h, y, out) { const c = this.camera; out.set(px / w * 2 - 1, 1 - py / h * 2, 0.5).unproject(c).sub(c.position); const t = (y - c.position.y) / out.y; return out.multiplyScalar(t).add(c.position); }
  screen(v, w, h) { this.v.copy(v).project(this.camera); return [(this.v.x + 1) / 2 * w, (1 - this.v.y) / 2 * h]; }

  showGhost(cells, w) { this.ghosts.forEach((m, i) => { m.visible = !!cells && i < cells.length; if (m.visible) { m.position.set(cells[i][0] - 4, 0.155, cells[i][1] - 4); m.material.map = this.woods[w].map; } }); }
  showGlow(idx, tall) { this.glow.count = idx.length; idx.forEach((a, i) => { this.M.makeTranslation(a % N - 4, tall(a) ? CELL_H + 0.012 : 0.02, Math.floor(a / N) - 4); this.glow.setMatrixAt(i, this.M); }); this.glow.instanceMatrix.needsUpdate = true; }

  burst(p, n, colour, power = 1) {
    const c = new THREE.Color(colour), k = new THREE.Color();
    for (let i = 0; i < n; i++) { const j = this.bit++ % 260, b = this.bits[j], a = Math.random() * 6.28, s = (1 + Math.random() * 2.6) * power; b.life = 0.7 + Math.random() * 0.7; b.p.set(p.x + (Math.random() - 0.5) * 0.7, p.y + Math.random() * 0.4, p.z + (Math.random() - 0.5) * 0.7); b.v.set(Math.cos(a) * s, 3 + Math.random() * 4.5 * power, Math.sin(a) * s); b.w.set(Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10); b.s = 0.6 + Math.random() * 0.9; this.chips.setColorAt(j, k.copy(c).multiplyScalar(0.75 + Math.random() * 0.5)); }
    this.chips.instanceColor.needsUpdate = true;
  }
  dust(p, size = 2) { const m = this.puffs[this.puff++ % 16]; m.userData = { life: 0.7, size }; m.position.copy(p); }
  // let go of a block: it tumbles off the board
  toss(m, delay, from) { this.free.push({ m, delay, t: 0, v: V((m.position.x - from.x) * 0.55 + (Math.random() - 0.5) * 2, 6.5 + Math.random() * 3, (m.position.z - from.z) * 0.4 + (Math.random() - 0.35) * 2), w: V(Math.random() * 9 - 4.5, Math.random() * 6 - 3, Math.random() * 9 - 4.5) }); }

  update(dt, t) {
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / 2.6); this.light(this.k); }
    const fl = this.lampOn * (0.9 + Math.sin(t * 9.1) * 0.03 + Math.sin(t * 17.7) * 0.03 + Math.sin(t * 3.3) * 0.04); this.lamp.intensity = 30 * fl; this.fill.intensity = 17 * this.lampOn; const gl = this.props[3]?.userData.glow; if (gl) gl.material.opacity = 0.75 * fl;
    if (this.leaves.visible) this.leaves.userData.tick(t); if (this.flies.visible) this.flies.material.uniforms.uT.value = t;
    this.glow.material.opacity = 0.42 + Math.sin(t * 7) * 0.13;
    this.kick *= Math.exp(-dt * 9); if (this.base) { this.camera.position.copy(this.base); this.camera.position.y += this.kick; }
    let live = false;
    this.bits.forEach((b, j) => { if (b.life <= 0) return; live = true; b.life -= dt; b.v.y -= 19 * dt; b.p.addScaledVector(b.v, dt); const fl = Math.abs(b.p.x) < 4.5 && Math.abs(b.p.z) < 4.5 ? 0.03 : TABLE_Y + 0.03; if (b.p.y < fl && b.v.y < 0 && b.p.z > EDGE) { b.p.y = fl; b.v.multiplyScalar(0.4); b.v.y *= -0.7; b.w.multiplyScalar(0.4); } b.r.addScaledVector(b.w, dt);
      const s = b.s * Math.min(1, Math.max(0, b.life) * 4); this.M.compose(b.p, this.Q.setFromEuler(this.E.set(b.r.x, b.r.y, b.r.z)), this.v.set(s, s, s)); this.chips.setMatrixAt(j, this.M); }); if (live) this.chips.instanceMatrix.needsUpdate = true;
    for (const m of this.puffs) { const u = m.userData; if (u.life > 0) { u.life -= dt; const k = 1 - Math.max(0, u.life) / 0.7; m.scale.setScalar(u.size * (0.5 + k)); m.material.opacity = 0.5 * (1 - k) * (1 - k); m.position.y += dt * 0.5; } }
    this.free = this.free.filter(f => { f.delay -= dt; if (f.delay > 0) { f.m.scale.setScalar(1 + 0.05 * Math.sin(f.delay * 40)); return true; } if (!f.t) this.onToss?.(f.m); f.t += dt; f.v.y -= 21 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt; f.m.scale.setScalar(Math.max(0, 1 - Math.max(0, f.t - 0.42) * 2.6)); if (f.t > 0.8) { this.scene.remove(f.m); return false; } return true; });
  }
  breathe(m, t) { const f = m.userData.friend; if (f) { const k = Math.sin(t * 2.1 + f.ph); f.head.scale.setScalar(f.s * (1 + k * 0.045)); f.head.position.y = CELL_H / 2 - 0.02 + k * 0.018; } }
}
