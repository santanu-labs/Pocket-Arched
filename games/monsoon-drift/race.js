// Monsoon Drift — how the cars drive and how a race runs. The player's car and the rivals obey the same rules. No graphics here.
import { CAR as C, FEELS, LEVELS, RACE, RIVALS } from './config.js';
import { WATER } from './track.js';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Car {
  constructor(track, s, d, o = {}) { const p = track.place(s, d); Object.assign(this, { track, x: p.x, z: p.z, h: p.h, v: 0, slip: 0, side: 0, driftT: 0, driftPts: 0, boost: 0.35, boosting: false, steer: 0, road: track.find(p.x, p.z, s), prog: 0, lap: 0, power: 1, hitT: 0, wheel: 0, revs: 0, yawV: 0, latG: 0, longG: 0, wetT: 0, vy: 0, done: 0, ...o }); this.last = this.road.s; }
  // input: { steer −1..1, drift, boost, brake }
  step(dt, q, say) {
    const Z = this.feel || FEELS.calm, T = this.track, r = this.road, off = Math.abs(r.d) - r.w / 2, grass = off > 0.2, wet = r.y < WATER - 0.05, v0 = this.v;
    this.steer += cl(q.steer - this.steer, -dt * Z.wheel, dt * Z.wheel); const st = this.steer, grip = (C.grip + this.v * C.aero) * (grass ? 0.72 : wet ? 0.86 : 1);
    // drifting: starts with a flick, lasts while held
    if (!this.side && q.drift && this.v > C.drift.min && Math.abs(q.steer) > 0.22) { this.side = Math.sign(q.steer); this.driftT = 0; this.driftPts = 0; say?.('drift'); }
    this.contra = this.side && q.steer * this.side < -0.72 ? (this.contra || 0) + dt : 0; if (this.side && (!q.drift || this.v < C.drift.min - 3 || this.contra > 0.38 || this.lean > 0.3)) { if (this.driftT > 0.9) { this.v = Math.min(C.boostTop, this.v + C.kick * Math.min(1, this.driftT / 2.2)); say?.('kick', { pts: Math.round(this.driftPts), t: this.driftT }); } this.side = 0; }
    let rate, want = 0;
    if (this.side) { const k = cl(st * this.side, -1, 1); rate = this.side * (0.52 + 0.56 * Math.max(-0.75, k)) * C.drift.grip * grip * (0.5 + 0.5 * Z.turn) / Math.max(this.v, 6); want = this.side * (C.drift.slip + C.drift.more * k); this.driftT += dt; const q2 = Math.abs(this.slip) * this.v / C.top; this.boost = Math.min(1, this.boost + dt * q2 * C.drift.fill); this.driftPts += dt * q2 * 260; }
    else { rate = st * Math.min(C.yaw, grip * Z.turn / Math.max(this.v, 5)); want = st * 0.05; }
    rate = cl(rate, -C.yaw * 1.25, C.yaw * 1.25); this.yawV += (rate - this.yawV) * Math.min(1, dt * Z.follow); this.h = wrap(this.h - this.yawV * dt); this.slip += (want - this.slip) * Math.min(1, dt * (this.side ? 5.2 : 6.5));
    // speed
    this.boosting = q.boost && this.boost > (this.boosting ? 0 : 0.06) && this.v > 5; if (this.boosting) this.boost = Math.max(0, this.boost - C.burn * dt);
    const top = (this.boosting ? C.boostTop : C.top) * this.power, go = this.boosting ? C.boostAccel : C.accel; let a = this.v < top ? go * (1 - Math.pow(this.v / top, 1.8)) + (this.v < 14 ? 3 : 0) : -(this.v - top) * 1.1;
    a -= 9.8 * r.pitch * Math.cos(wrap(this.h - r.h)) * 0.55; a -= Math.abs(this.yawV) * this.v * 0.10 + (this.side ? C.drift.scrub * Math.abs(this.slip) / 0.6 : 0); if (q.brake) a = -C.brake * q.brake; if (grass) a -= (this.v > 16 ? 13 : 0); if (wet) a -= this.v * 0.11; if (q.hold) a = -this.v * 8;
    this.v = Math.max(0, this.v + a * dt); this.longG += ((this.v - v0) / dt / 9.8 - this.longG) * Math.min(1, dt * 8); this.latG += (this.yawV * this.v / 9.8 - this.latG) * Math.min(1, dt * 8);
    this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; T.find(this.x, this.z, r.s, r); this.wall(say);
    let ds = r.s - this.last; if (ds > T.n / 2) ds -= T.n; if (ds < -T.n / 2) ds += T.n; this.prog += ds; this.last = r.s; this.hitT -= dt; this.wheel += this.v * dt / 0.34;
    if (wet && this.v > 6) { if (!this.wetT) say?.('splash', { v: this.v }); this.wetT += dt; } else this.wetT = 0;
    if (wrap(this.h - r.h) > 2.2 || wrap(this.h - r.h) < -2.2) this.h = r.h;                                                  // never end up driving backwards
  }
  wall(say) {
    const r = this.road, lim = r.w / 2 + C.barrier - C.half[0]; if (Math.abs(r.d) <= lim) { this.lean = Math.max(0, (this.lean || 0) - 0.03); return; } this.lean = Math.min(0.5, (this.lean || 0) + 1 / 120); const s = Math.sign(r.d), over = Math.abs(r.d) - lim, rx = -Math.cos(r.h), rz = Math.sin(r.h); this.x -= rx * s * over; this.z -= rz * s * over; r.d = s * lim;
    const into = -wrap(this.h - r.h) * s; if (into > 0) { const bang = Math.sin(Math.min(into, 1.5)) * this.v; this.h = wrap(r.h + s * Math.min(0.07, into * 0.35)); this.v *= 1 - Math.min(0.5, Math.max(0, Math.sin(into) - 0.05) * 0.62); if (this.side && bang > 7) this.side = 0; if (bang > 2.2 && this.hitT <= 0) { this.hitT = 0.35; say?.('wall', { bang, side: s }); } }
  }
}
export function bump(a, b, say) {                                        // two cars touching, measured along the road
  const T = a.track; let ds = (b.road.s - a.road.s); if (ds > T.n / 2) ds -= T.n; if (ds < -T.n / 2) ds += T.n; ds *= T.ds; const dd = b.road.d - a.road.d, L = C.half[1] * 2, W = C.half[0] * 2 + 0.05; if (Math.abs(ds) >= L || Math.abs(dd) >= W) return;
  const pl = L - Math.abs(ds), pw = W - Math.abs(dd), move = (c, u, w) => { const h = c.road.h; c.x += Math.sin(h) * u - Math.cos(h) * w; c.z += Math.cos(h) * u + Math.sin(h) * w; T.find(c.x, c.z, c.road.s, c.road); }; let bang;
  if (pw < pl * 0.6) { const s = Math.sign(dd) || 1; move(a, 0, -s * pw / 2); move(b, 0, s * pw / 2); const n = 0.035; a.h = wrap(a.h + s * n); b.h = wrap(b.h - s * n); bang = 3 + Math.abs(a.v - b.v) * 0.2; }
  else { const s = Math.sign(ds) || 1, back = s > 0 ? a : b, front = s > 0 ? b : a; move(back, -pl / 2, 0); move(front, pl / 2, 0); const dv = back.v - front.v; if (dv > 0) { back.v -= dv * 0.62; front.v += dv * 0.5; } bang = Math.max(2.5, dv); }
  if (a.hitT <= 0 && b.hitT <= 0) { a.hitT = b.hitT = 0.3; say?.('bump', { bang, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); }
}

// how fast a bend can be taken, looking ahead; slack > 1 trusts the driver to drift
export function cornerSpeed(car, slack) { const T = car.track, i = Math.floor(car.road.s); let best = 99; for (let k = 2; k < 46; k += 2) { const c = Math.abs(T.k[T.at(i + k)]); if (c < 0.004) continue; const g = (C.grip + car.v * C.aero) * slack, vc = Math.sqrt(g / c); best = Math.min(best, Math.sqrt(vc * vc + 2 * 17 * Math.max(0, k * T.ds - 6))); } return best; }

export class Driver {
  constructor(car, skill, rnd) { Object.assign(this, { car, skill, rnd, lane: car.road.d, want: 0, t: 0, q: { steer: 0, drift: false, boost: false, brake: 0 } }); }
  think(dt, cars, hold) {
    const c = this.car, T = c.track, r = c.road, q = this.q, i = Math.floor(r.s); q.hold = hold; if (hold) return q;
    if ((this.t -= dt) < 0) { this.t = 0.7 + this.rnd() * 1.6; const k = T.k[T.at(i + 24)]; this.want = cl(k * 190, -1, 1) * (r.w / 2 - 2.3) * 0.8 + (this.rnd() - 0.5) * 3.2; }
    let lane = this.want; for (const o of cars) { if (o === c) continue; let ds = o.road.s - r.s; if (ds > T.n / 2) ds -= T.n; if (ds < -T.n / 2) ds += T.n; ds *= T.ds; if (ds > 0 && ds < 9 + Math.max(0, c.v - o.v) * 1.4 && Math.abs(o.road.d - r.d) < 2.6) lane = o.road.d + (o.road.d > 0 ? -3.1 : 3.1); else if (Math.abs(ds) < 5 && Math.abs(o.road.d - lane) < 2.5) lane = o.road.d + Math.sign(r.d - o.road.d || 1) * 2.9; }
    const lim = r.w / 2 - 1.5; this.lane += cl(cl(lane, -lim, lim) - this.lane, -dt * 4.5, dt * 4.5);
    const look = 5 + c.v * 0.27, p = T.place(r.s + look / T.ds, this.lane), aim = -wrap(Math.atan2(p.x - c.x, p.z - c.z) - c.h), need = aim * 2.4 * c.v / look, grip = (C.grip + c.v * C.aero) / Math.max(c.v, 5);
    const vc = cornerSpeed(c, 1.22 * this.skill * this.skill); q.brake = c.v > vc ? cl((c.v - vc) * 0.16, 0, 0.9) : 0; if (!q.drift) q.drift = Math.abs(need) > grip * 1.04 && c.v > 17; else q.drift = need * c.side > grip * 0.42 || c.driftT < 0.45 && need * c.side > 0;
    if (c.side) q.steer = cl((need * c.side / (C.drift.grip * grip) - 0.52) / 0.56, -1, 1) * c.side; else q.steer = cl(need / Math.min(C.yaw, grip), -1, 1); if (q.drift && !c.side && Math.abs(q.steer) < 0.25) q.steer = 0.25 * Math.sign(need);
    q.boost = c.boost > (c.boosting ? 0.02 : 0.45) && Math.abs(T.k[T.at(i + 20)]) < 0.006 && Math.abs(T.k[T.at(i + 40)]) < 0.012 && !q.brake; return q;
  }
}

export class Race {
  constructor(track, { mode = 'race', level = 'normal', seed = 1, feel = 'quick' } = {}) {
    let z = seed | 0 || 1; const rnd = () => { z = Math.imul(z ^ (z >>> 15), 1 | z) + 0x6D2B79F5 | 0; let t = z ^ (z >>> 14); return ((t ^ (t >>> 12)) >>> 0) / 4294967296; };
    const L = LEVELS[level], solo = mode !== 'race'; Object.assign(this, { track, mode, level: L, laps: solo ? RACE.trialLaps : RACE.laps, t: 0, go: false, events: [], over: false, drift: 0, best: 0, rec: [], recT: 0, topV: 0 });
    const n = solo ? 0 : RACE.rivals, slot = i => [track.line - 5 - i * 4.2, i % 2 ? 2.7 : -2.7]; this.rivals = []; for (let i = 0; i < n; i++) { const [s, d] = slot(i), c = new Car(track, s, d, { name: RIVALS[i][0], paint: RIVALS[i][1] }); c.driver = new Driver(c, L.skill * (1.03 - i * 0.026), rnd); this.rivals.push(c); }
    const [s, d] = slot(n); this.me = new Car(track, s, solo ? 0 : d, { me: true, feel: FEELS[feel] }); this.cars = [...this.rivals, this.me]; for (const c of this.cars) c.start = c.prog0 = track.at(track.line - c.road.s); this.line = 0;
  }
  along(c) { return c.prog - c.start; }                                  // samples past the start line
  place(c = this.me) { return 1 + this.cars.filter(o => o !== c && (o.done && c.done ? o.done < c.done : o.done ? true : c.done ? false : this.along(o) > this.along(c))).length; }
  step(dt, input) {
    const say = (type, o = {}) => this.events.push({ type, ...o }), T = this.track, me = this.me; if (this.go) this.t += dt;
    // help for the player: a gentle pull along the road, and brakes for bends that no drift would save
    const L = this.level, r = me.road, q = { ...input, hold: !this.go }; if (this.go && !me.done) {
      const ahead = T.place(r.s + (6 + me.v * 0.32) / T.ds, r.d * 0.72), aim = -wrap(Math.atan2(ahead.x - me.x, ahead.z - me.z) - me.h); const quiet = 1 - Math.min(1, Math.abs(input.steer) * 1.3); if (!me.side) q.steer = cl(q.steer + cl(aim * 3.2, -1, 1) * L.assist * (0.5 + 0.5 * quiet) * (0.4 + 0.6 * quiet), -1, 1); const lim = r.w / 2 + C.barrier - C.half[0], out = r.d + Math.sin(-wrap(me.h - r.h)) * me.v * 0.6, over = Math.abs(out) - (lim - 0.9); if (over > 0) q.steer = cl(q.steer - Math.sign(out) * Math.min(1.5, over * 0.55) * L.cushion, -1, 1);      // a hand on the wheel before the wall
      const vc = cornerSpeed(me, input.drift ? 1.42 : 1.06); if (me.v > vc) q.brake = Math.max(q.brake || 0, cl((me.v - vc) * 0.10, 0, 0.62)); if (input.drift && !me.side && Math.abs(input.steer) < 0.22) q.brake = Math.max(q.brake || 0, 0.75); }
    if (me.done) { this.auto ||= new Driver(me, 0.8, () => 0.5); Object.assign(q, this.auto.think(dt, this.cars, false), { boost: false }); }
    const was = me.side; me.step(dt, q, say); if (was && !me.side && me.driftT > 0.9) this.drift += me.driftPts; this.topV = Math.max(this.topV, me.v);
    for (const c of this.rivals) { const gap = (this.along(c) - this.along(me)) * T.ds; c.power = c.driver.skill * cl(1 - gap / 1500 * L.band, 0.86, 1.075); c.step(dt, c.driver.think(dt, this.cars, !this.go), null); }
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) { const a = this.cars[i], b = this.cars[j]; if (Math.abs(a.x - b.x) < 5 && Math.abs(a.z - b.z) < 5) bump(a, b, a.me || b.me ? say : null); }
    for (const c of this.cars) { const lap = Math.floor(this.along(c) / T.n) + 1; if (lap > c.lap) { if (c.me && c.lap > 0) { const t = this.t - (this.lapT || 0); this.lapT = this.t; if (!this.best || t < this.best) this.best = t; if (lap <= this.laps) say('lap', { lap, t }); } c.lap = lap; if (lap > this.laps && !c.done) { c.done = this.t; if (c.me) { this.over = true; say('finish', { place: this.place(), t: this.t }); } } } }
    if (this.go && !me.done && (this.recT -= dt) <= 0) { this.recT += 0.1; this.rec.push(Math.round(me.x * 20), Math.round(me.z * 20), Math.round(me.h * 500), Math.round(me.slip * 500)); }
    const out = this.events; this.events = []; return out;
  }
}
