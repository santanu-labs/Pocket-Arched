// How each animal behaves. A behaviour is a script that runs a step, then waits: for seconds, or until something is true.
import * as THREE from '/vendor/three.min.js';
import { Critter } from '/games/timber/critters.js';
import { ANIMALS, FLOOR } from './config.js';
import { Prop, polar, facing, shade, sign } from './scenery.js';
import { wrap } from './look.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), R = Math.random;
const SECT = 14, recent = [];

export class Actor {
  constructor(id, stage) {
    this.id = id; this.S = stage; this.info = ANIMALS[id]; this.c = new Critter(id); this.size = this.c.size; this.out = 1; this.rise = 0; this.upside = 0; this.trick = null; this.props = []; this.signs = []; this.shot = 0; this.gone = false; this.t = 0; this.free = 0; this.seenFor = 0; this.lift = 0; stage.scene.add(this.c.root);
    this.ground = this.c.kind === 'ground' || id === 'duck'; this.shadow = shade(1.7 * this.size, 1.4 * this.size); this.shadow.visible = this.ground; stage.scene.add(this.shadow);
    this.pos.copy(stage.door.mouth); this.c.yaw = -stage.door.angle; this.c.root.scale.setScalar(0.01); this.sc = 0; this.run(this.main());
  }
  get pos() { return this.c.root.position; }
  get angle() { return Math.atan2(this.pos.x, -this.pos.z); }
  get middle() { return this.pos.clone().add(V(0, (this.upside ? -0.75 : this.c.kind === 'insect' ? 0.15 : 0.72) * this.size, 0)); }
  run(script) { this.script = script; this.wait = 0; this.until = null; }
  // ---------- helpers for scripts ----------
  // a free direction that nobody used lately; near = keep within this much of an angle
  spot({ d = [4.2, 6], y = null, near = null, range = Math.PI } = {}) {
    let best, bs = -1e9; const busy = this.S.actors.filter(a => a !== this).map(a => a.angle);
    for (let i = 0; i < 26; i++) { const a = near === null ? R() * Math.PI * 2 : near + (R() * 2 - 1) * range, k = ((Math.round(a / (2 * Math.PI) * SECT) % SECT) + SECT) % SECT, r = recent.lastIndexOf(k); let s = R() * 0.5 - (r < 0 ? 0 : (r + 1) * 0.35); for (const b of busy) s -= Math.max(0, 0.75 - Math.abs(wrap(a - b))) * 4; if (this.S.door.root.visible) s -= Math.max(0, 0.55 - Math.abs(wrap(a - this.S.door.angle))) * 5; if (s > bs) { bs = s; best = a; } }
    recent.push(((Math.round(best / (2 * Math.PI) * SECT) % SECT) + SECT) % SECT); if (recent.length > 9) recent.shift();
    return polar(best, d[0] + R() * (d[1] - d[0]), y ? y[0] + R() * (y[1] - y[0]) : FLOOR);
  }
  prop(kind, p) { const q = new Prop(kind, p); this.S.scene.add(q.root); this.props.push(q); this.S.fx.burst(p.clone().add(V(0, 0.4, 0)), 14, ['#ffe08a', '#c9f59a', '#fff'], { speed: 1.6, life: 0.7 }); return q; }
  clear() { for (const p of this.props) p.to = 0; }
  // travel: flyers curve round the player, walkers hop round them in short legs
  *move(p, quick = 1) {
    const a0 = this.angle, turn = wrap(Math.atan2(p.x, -p.z) - a0), c = this.c, d0 = Math.hypot(this.pos.x, this.pos.z), d1 = Math.hypot(p.x, p.z);
    if (c.kind !== 'ground' && !(this.id === 'duck' && this.pos.distanceTo(p) < 3)) { c.go({ p, yaw: facing(p) }); const L = Math.max(1.05, 1 + Math.abs(turn) * 0.16), h = Math.max(this.pos.y, p.y) + 0.8 + R() * 0.8, m = k => polar(a0 + turn * k, (d0 + (d1 - d0) * k) * L, h); c.path = [this.pos.clone(), m(0.33), m(0.67), p.clone()]; c.dur = (0.9 + Math.abs(turn) * 0.75 + Math.abs(d1 - d0) * 0.1) / quick; yield () => c.mode === 'idle'; return; }
    const n = Math.max(1, Math.ceil(Math.abs(turn) / 0.62)); for (let i = 1; i <= n; i++) { const q = i === n ? p.clone() : polar(a0 + turn * i / n, d0 + (d1 - d0) * i / n, FLOOR); c.go({ p: q, yaw: facing(q) }); if (this.id === 'duck') { c.path = [this.pos.clone(), this.pos.clone().lerp(q, 0.33), this.pos.clone().lerp(q, 0.67), q]; c.dur = 0.9; } c.dur /= quick; yield () => c.mode === 'idle'; }
  }
  do(kind, dur, ch) { this.trick = { kind, t: 0, dur }; if (ch) this.pop(ch, dur); return dur; }
  pop(ch, dur = 1.4) { const s = sign(ch); this.S.scene.add(s); this.signs.push({ s, t: 0, dur }); }
  call(vol) { this.S.audio.call(this.id, this.middle, vol); this.S.ripple(this); }
  still(t = 1.3) { return () => this.S.look.calm > t; }
  // a pause that a shy animal cuts short if you swing the phone at it
  *relax(sec) { const end = this.t + sec; yield () => this.t > end || (this.S.mode.shy && this.S.look.speed > 1.9 && this.onScreen); return this.t < end; }
  get stay() { return Math.min(this.S.mode.stay, 1e9) * (0.8 + R() * 0.4); }

  // ---------- the behaviours ----------
  *main() { yield 0.05; this.S.audio.poof(this.pos); const f = this[this.info.act]; for (;;) yield* f.call(this); }
  *perch() {
    const p = this.spot({ d: [4.5, 6.2], y: [-0.9, 1.5] }), b = this.prop('branch', p); yield* this.move(p.clone().add(V(0, 0.03, 0))); b.shake(); const end = this.t + this.stay * (this.id === 'kingfisher' ? 0.6 : 1);
    while (this.t < end) { this.call(); yield 1 + R(); const k = R(); if (this.id === 'owl' && k < 0.5) { this.S.audio.yawn(this.pos); yield this.do('yawn', 1.7, '…'); } else if (k < 0.55) { this.call(0.8); yield this.do('sing', 1.9, '♪'); } else { this.S.audio.dance(this.pos); yield this.do('dance', 2, '♪'); } yield 1.4 + R() * 1.4; }
    this.pop('!', 0.7); yield this.do('flap', 0.7); this.clear();
  }
  *peek() {
    const p = this.spot({ d: [4.6, 5.6] }), kind = ['bush', 'stump', 'gift', 'basket'][Math.floor(R() * 4)], b = this.prop(kind, p), n = p.clone().setY(0).normalize(), side = V(-n.z, 0, n.x), behind = p.clone().addScaledVector(n, 0.75), end = this.t + this.stay;
    yield* this.move(behind.clone().addScaledVector(side, 1.7)); yield* this.move(behind); this.rise = -1; yield 0.7;
    while (this.t < end) { b.shake(); this.S.audio.rustle(p); this.S.ripple(this); yield 0.8 + R(); this.rise = 0.1; if (R() < 0.6) this.call(0.8); yield this.do('peek', 1.7 + R() * 1.1, '!'); this.rise = -1; yield 0.7; if (R() < 0.45 && this.t < end) { this.rise = 0; yield* this.move(p.clone().addScaledVector(side, R() < 0.5 ? 1.9 : -1.9).addScaledVector(n, -0.3)); this.S.audio.dance(this.pos); yield this.do('dance', 2.2, '♪'); yield* this.move(behind); this.rise = -1; yield 0.8; } }
    this.rise = 0; yield 0.3; this.clear();
  }
  *snooze() {
    const p = this.spot({ d: [4.4, 5.4] }), b = this.prop(R() < 0.5 ? 'stump' : 'bush', p), n = p.clone().setY(0).normalize(), side = V(-n.z, 0, n.x).multiplyScalar(R() < 0.5 ? 1.75 : -1.75), end = this.t + this.stay * 1.4; yield* this.move(p.clone().add(side).addScaledVector(n, -0.2));
    while (this.t < end) { this.trick = { kind: 'sleep', t: 0, dur: 3.4, calm: true }; for (let i = 0; i < 3; i++) { this.pop('z', 1.2); this.S.audio.call(this.id, this.pos, 0.45); if (!i) this.S.ripple(this); yield 1.1; } this.S.audio.yawn(this.pos); yield this.do('yawn', 2, '!'); yield 0.6 + R(); }
    b.shake(); this.clear();
  }
  *shy() {
    const deer = this.id === 'deer', p = this.spot({ d: deer ? [7, 7.8] : [4.8, 6] }); let b = deer ? null : this.prop('bush', p.clone().add(p.clone().setY(0).normalize().multiplyScalar(1.2))); yield* this.move(p, 1.15); const end = this.t + this.stay * 1.3; let d = Math.hypot(p.x, p.z);
    while (this.t < end) { this.call(0.8); if (yield* this.relax(1.6 + R())) return yield* this.bolt(); if (deer && d > 4.6 && this.S.look.calm > 0.7) { d -= 1.1; yield* this.move(polar(this.angle, d, FLOOR), 0.7); } this.do(R() < 0.5 ? 'munch' : 'wiggle', 2, '♪'); if (yield* this.relax(2)) return yield* this.bolt(); if (yield* this.relax(0.8 + R())) return yield* this.bolt(); }
    b?.shake(); this.clear();
  }
  *bolt() { this.trick = null; this.pop('!', 0.7); this.S.say('Too fast! It got scared. Move gently.'); this.clear(); yield 0.15; }
  *sneak() {                                                     // always to where you are not looking
    const back = this.S.look.heading + Math.PI, p = this.spot({ d: [3.8, 4.6], near: back, range: 0.75 }); yield* this.move(p, 1.1); this.S.ripple(this); const end = this.t + this.stay; this.seenFor = 0;
    while (this.t < end && !(this.S.mode.shy && this.seenFor > 3.4)) { const k = R(); if (k < 0.4) { this.call(0.8); this.S.audio.dance(this.pos); yield this.do('dance', 2, '♪'); } else if (k < 0.75) { this.S.audio.yawn(this.pos); yield this.do('yawn', 1.8, '…'); } else { this.call(); yield this.do('wiggle', 1.5, '!'); } const w = this.t + 1.1 + R(); yield () => this.t > w; }
  }
  *hop() {
    const a0 = Math.atan2(...(q => [q.x, -q.z])(this.spot({ d: [4.6, 4.6] }))), s = R() < 0.5 ? -1 : 1, pads = []; for (let i = 0; i < 5; i++) { const p = polar(a0 + s * i * 0.36, 4.5 + (i % 2) * 0.5, FLOOR); pads.push(p); this.prop('pads', p); yield 0.12; }
    yield* this.move(pads[0]); const end = this.t + this.stay * 1.2; let i = 0, dir = 1; while (this.t < end) { this.call(0.75); yield 1.05; if (i + dir < 0 || i + dir > 4) dir = -dir; i += dir; const q = pads[i].clone().setY(FLOOR + 0.06); this.c.go({ p: q, yaw: facing(q) }); this.c.hops = 1; this.c.dur = 0.62; this.trick = { kind: 'leap', t: 0, dur: 0.62 }; yield () => this.c.mode === 'idle'; this.S.audio.splash(this.pos); this.S.fx.burst(this.pos.clone().add(V(0, 0.2, 0)), 8, ['#bfeefa', '#fff'], { speed: 1.6, grav: -5, life: 0.6 }); } this.clear();
  }
  *splash() {
    const p = this.spot({ d: [4.8, 5.8] }); this.prop('puddle', p); yield* this.move(p.clone().setY(FLOOR + 0.03)); this.S.audio.splash(this.pos); const end = this.t + this.stay * 1.2, n = p.clone().setY(0).normalize(), side = V(-n.z, 0, n.x);
    while (this.t < end) { this.call(); yield 1.2 + R(); if (R() < 0.65) { this.S.audio.splash(this.pos); this.wet = true; yield this.do('flap', 2, '♪'); this.wet = false; } else { yield* this.move(p.clone().addScaledVector(side, (R() - 0.5) * 1.6).setY(FLOOR + 0.03)); this.S.audio.dance(this.pos); yield this.do('dance', 1.8, '♪'); } yield 1 + R(); } this.clear();
  }
  *flutter() {
    const end = this.t + this.stay * 1.3; while (this.t < end) {
      yield* this.move(this.spot({ d: [3.8, 5.6], y: [-1.1, 1.3] }), this.id === 'dragonfly' ? 1.5 : 1); this.call(); const w = this.t + 2.6 + R() * 2; yield () => this.t > w || this.S.look.calm > 1.2;
      if (this.S.look.calm > 1.1) { const h = this.S.look.heading, p = polar(h + (R() - 0.5) * 0.3, 2.7, -0.25 + this.S.pitchY * 2.4); yield* this.move(p, 0.8); if (this.S.look.calm > 0.4) { this.S.audio.dance(this.pos); this.do('hover', 3.4, '♪'); const q = this.t + 3.4; yield () => this.t > q || this.S.look.speed > 0.9; this.trick = null; } } }
  }
  *hang() {
    const p = this.spot({ d: [4.6, 5.6], y: [2, 2.9] }); this.prop('hang', p); yield* this.move(p.clone().add(V(0, 0.1, 0))); this.upside = 1; const end = this.t + this.stay * 1.2; while (this.t < end) { this.call(); this.trick = { kind: 'sleep', t: 0, dur: 2.2, calm: true }; this.pop('z', 1.2); yield 2.2; this.S.audio.yawn(this.pos); yield this.do('yawn', 1.7, '!'); yield this.do('swing', 1.8, '♪'); yield 0.6 + R(); } this.upside = 0; yield 0.3; this.clear();
  }
  *legend() {
    this.S.say('A baby dragon!', true); this.call(1.3); yield* this.move(this.spot({ d: [6, 7], y: [1.4, 2.2], near: this.S.look.heading, range: 0.6 }), 0.8); yield* this.move(this.spot({ d: [5.4, 6], y: [0.2, 1] }), 0.75); const p = this.spot({ d: [4.8, 5.4] }); yield* this.move(p, 0.8); this.S.fx.burst(p.clone().add(V(0, 0.2, 0)), 30, ['#ffd35c', '#ff9d3c', '#fff'], { speed: 3 });
    for (let i = 0; i < 4; i++) { this.call(); yield 1; this.breath = true; yield this.do('sing', 1.8, '♪'); this.breath = false; this.S.audio.dance(this.pos); yield this.do('dance', 2.2, '♪'); yield this.do('flap', 1.6); yield 0.7; } if (this.S.mode.time) { yield* this.home(); } 
  }
  *home() { this.clear(); this.trick = null; this.rise = 0; this.upside = 0; const m = this.S.door.root.visible ? this.S.door.mouth : this.spot({ y: [2, 3], d: [9, 10] }); if (this.c.kind !== 'ground') m.y += 1; yield* this.move(m, 1.5); this.leaving = true; yield 0.35; this.gone = true; }
  *delight() { this.free = 1e9; yield 0.12; this.rise = 0; this.upside = 0; this.S.fx.burst(this.middle, 22, ['#ffd35c', '#ff9fc0', '#fff', '#9fe0ff'], { speed: 2.4 }); yield this.do('dance', 1.1, '♥'); this.trick = null; this.clear(); if (this.id === 'dragon' || R() < 0.75) { yield* this.home(); return; } this.free = this.t + 4; yield* this.main(); }

  update(dt, time) {
    this.t += dt; const c = this.c, S = this.S;
    if (!this.gone) { if (this.until) { if (this.until()) this.until = null; } else if ((this.wait -= dt) <= 0) { const n = this.script.next(); if (n.done) this.gone = true; else if (typeof n.value === 'function') this.until = n.value; else this.wait = n.value || 0; } }
    const hopping = c.mode === 'go' && c.kind === 'ground', step = hopping ? Math.floor(c.t / c.dur * c.hops) : -1; if (hopping && step !== this.step && step >= 0 && this.info.act !== 'hop') { S.audio.step(this.pos, this.id !== 'deer'); S.prints.add(this.pos, c.yaw); if (this.id === 'fox' && step % 3 === 0) S.ripple(this); } this.step = step;
    c.root.rotation.z = 0; c.update(dt, time); this.sc += ((this.leaving ? 0 : 1) - this.sc) * Math.min(1, dt * 7); c.root.scale.setScalar(Math.max(0.01, this.size * this.sc));
    this.out += ((this.rise >= 0 ? 1 : 0) - this.out) * Math.min(1, dt * 9); this.lift += ((this.rise < 0 ? -1.45 * this.size : this.rise) - this.lift) * Math.min(1, dt * 9);
    // tricks: posed on top of the animal's own breathing and looking about
    const B = c.body, T = this.trick; let bz = 0, by = 0, hy = this.lift, hx = null, fl = false; B.rotation.y = 0;
    if (T) { T.t += dt; const k = T.t, f = Math.min(1, k * 4) * Math.min(1, Math.max(0, T.dur - k) * 4); if (k > T.dur) this.trick = null; else switch (T.kind) {
      case 'dance': bz = Math.sin(k * 10.5) * 0.2 * f; by = Math.sin(k * 5.2) * 0.35 * f; hy += Math.abs(Math.sin(k * 10.5)) * 0.2 * f; break; case 'sing': hx = -0.42 * f + Math.sin(k * 16) * 0.07 * f; break; case 'yawn': hx = -0.5 * Math.sin(Math.min(1, k / T.dur) * Math.PI); bz = Math.sin(k * 3) * 0.05 * f; break; case 'sleep': hx = 0.42 * f; hy += Math.sin(k * 2.6) * 0.02; break; case 'munch': hx = 0.2 + Math.sin(k * 18) * 0.08; break; case 'wiggle': bz = Math.sin(k * 14) * 0.13 * f; break; case 'peek': bz = Math.sin(k * 3.4) * 0.09; break; case 'swing': bz = Math.sin(k * 4) * 0.3 * f; break; case 'hover': hy += Math.sin(k * 3) * 0.08; by = Math.sin(k * 1.6) * 0.5; break; case 'flap': fl = true; hy += Math.abs(Math.sin(k * 9)) * 0.12 * f; if (this.wet && R() < dt * 34) S.fx.burst(this.pos.clone().add(V((R() - 0.5) * 1.6, 0.3, (R() - 0.5) * 0.8)), 2, ['#bfeefa', '#fff'], { speed: 2, up: 2.4, grav: -7, life: 0.6 }); break; } }
    if (fl && c.kind === 'bird' && c.mode === 'idle') { c.fold = 0; c.pose(time); B.rotation.x = -0.1; if (c.legs) c.legs.scale.y = 1; } B.rotation.z = bz; B.rotation.y = by; if (c.kind === 'insect') B.rotation.x += 0.85; B.position.y = (c.kind === 'insect' ? 0.14 : c.mode === 'idle' ? B.position.y : 0) + hy / Math.max(0.3, this.size); if (hx !== null && c.head) c.head.rotation.x = hx;
    if (this.id === 'owl' && c.head && c.mode === 'idle') c.head.rotation.y = Math.sin(time * 0.5) * 0.25; if (this.breath && R() < dt * 40) { const p = this.pos.clone().add(V(0, 1.15 * this.size, 0)).addScaledVector(this.pos.clone().setY(0).normalize(), -0.7); S.fx.burst(p, 1, ['#ffd35c', '#ff7d3c', '#ff9fc0', '#9fe0ff'], { speed: 1, up: 1.5, grav: 0.6, life: 1.2, size: 0.24 }); }
    this.hangK = (this.hangK || 0) + ((this.upside ? 1 : 0) - (this.hangK || 0)) * Math.min(1, dt * 6); if (this.hangK > 0.01) c.root.rotation.z = Math.PI * this.hangK;
    this.shadow.position.set(this.pos.x, FLOOR + 0.015, this.pos.z); this.shadow.scale.setScalar(1).multiply(V(1.7 * this.size * this.sc * this.out, 1, 1.35 * this.size * this.sc * this.out)); this.shadow.visible = this.ground && !this.gone;
    this.signs = this.signs.filter(g => { g.t += dt; const k = g.t / g.dur; if (k >= 1) { S.scene.remove(g.s); g.s.material.dispose(); return false; } g.s.position.copy(this.pos).add(V(0.35 * this.size + Math.sin(k * 5) * 0.1, (this.upside ? 0.4 : c.kind === 'insect' ? 0.7 : 1.65) * this.size + k * 0.5 + Math.min(0, this.lift), 0)); g.s.scale.setScalar(0.62 * Math.min(1, k * 7) * this.sc); g.s.material.opacity = Math.min(1, (1 - k) * 3); return true; });
    // where is it on screen?
    const q = this.middle.setY(this.middle.y + Math.max(this.lift, -0.6)).project(S.look.camera), dist = this.pos.length(); this.x = q.x; this.y = q.y; this.tall = (c.kind === 'insect' ? 0.85 : 1.55) * this.size / (2 * dist * Math.tan(S.look.camera.fov * Math.PI / 360)); this.onScreen = q.z < 1 && Math.abs(q.x) < 0.92 && Math.abs(q.y) < 0.92; this.visible = this.onScreen && this.out > 0.45 && this.sc > 0.5 && !this.gone; if (this.visible) this.seenFor += dt;
    if (this.gone) this.sc = Math.max(0, this.sc - dt * 5); this.props = this.props.filter(p => { if (p.update(dt, time)) return true; S.scene.remove(p.root); return false; }); return !(this.gone && this.sc <= 0 && !this.props.length);
  }
  dispose() { const s = this.S.scene; s.remove(this.c.root, this.shadow); for (const p of this.props) s.remove(p.root); for (const g of this.signs) s.remove(g.s); }
}
