// Sky Ace — flight model. A point-mass aircraft flown in its wind axes, with the lift, drag,
// thrust and gravity of a real light fighter, plus the fly-by-wire layer a real one has.
// No drawing, no DOM: state in, state out, so it can be tested on its own.
import { JET, REALISM, BODY } from './config.js';

export const G = 9.80665;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, ca, cb) => [a[0] * ca + b[0] * cb, a[1] * ca + b[1] * cb, a[2] * ca + b[2] * cb];

// International Standard Atmosphere.
export function atmosphere(h) {
  h = clamp(h, -500, 30000);
  let T, rho;
  if (h < 11000) { T = 288.15 - 0.0065 * h; rho = 1.225 * Math.pow(T / 288.15, 4.2559); }
  else { T = 216.65; rho = 0.36392 * Math.exp(-(h - 11000) / 6341.6); }
  return { T, rho, a: Math.sqrt(1.4 * 287.053 * T), sigma: rho / 1.225 };
}

// Lift coefficient for an angle of attack in degrees.
export function liftCoef(aDeg) {
  const J = JET, x = Math.abs(aDeg), c0 = J.clAlpha * J.alphaBend;
  let cl;
  if (x <= J.alphaBend) cl = J.clAlpha * x;
  else if (x <= J.alphaStall) { const t = (x - J.alphaBend) / (J.alphaStall - J.alphaBend); cl = c0 + (J.clMax - c0) * (1 - (1 - t) * (1 - t)); }
  else cl = J.clMax * (1 - 0.45 * smooth(J.alphaStall, J.alphaStall + 16, x));
  return aDeg < 0 ? -cl : cl;
}

// The angle of attack that gives a lift coefficient. Asking for more than the wing can give
// returns an angle past the stall; the limiter decides whether the jet is allowed to go there.
export function alphaFor(cl) {
  const J = JET, c = Math.abs(cl), c0 = J.clAlpha * J.alphaBend;
  let a;
  if (c <= c0) a = c / J.clAlpha;
  else if (c < J.clMax) a = J.alphaBend + (1 - Math.sqrt(1 - (c - c0) / (J.clMax - c0))) * (J.alphaStall - J.alphaBend);
  else a = J.alphaStall + (c - J.clMax) * 20;
  return cl < 0 ? -a : a;
}

export function dragCoef(cl, aDeg, M, airbrake) {
  const J = JET;
  const wave = J.waveDrag * smooth(0.85, 1.0, M) - 0.012 * smooth(1.15, 2.0, M);
  const k = J.kInduced * (1 + smooth(0.9, 1.4, M));
  const post = 0.9 * smooth(J.alphaStall - 2, J.alphaStall + 18, Math.abs(aDeg));
  return J.cd0 + wave + k * cl * cl + post + (airbrake ? J.airbrakeCd : 0);
}

export function thrust(eng, ab, sigma, M) {
  const J = JET;
  const lapse = Math.pow(sigma, 0.7) * (1 - 0.5 * smooth(1.8, 2.3, M));
  return lapse * (J.thrustMil * (J.idle + (1 - J.idle) * eng) * (1 + 0.05 * M) + (J.thrustAB - J.thrustMil) * ab * (1 + 0.45 * M));
}

// Stick shaping: fine near the centre, full authority at the ends.
const expo = x => Math.sign(x) * (0.4 * Math.abs(x) + 0.6 * Math.abs(x) ** 3);

export class Aircraft {
  constructor(realism = 'pilot') { this.setRealism(realism); this.reset(); }

  setRealism(id) { this.mode = REALISM[id] ? id : 'pilot'; this.R = REALISM[this.mode]; }

  get mass() { return JET.massEmpty + this.fuel; }

  reset(o = {}) {
    const hd = (o.heading ?? 0) * D2R;                  // 0 = north (−z), clockwise
    const f = [Math.sin(hd), 0, -Math.cos(hd)];
    const speed = o.speed ?? 230;
    this.pos = [o.x ?? 0, o.y ?? 1500, o.z ?? 0];
    this.vel = mul(f, speed);
    this.up = [0, 1, 0];
    this.fuel = JET.fuelMax;
    this.throttle = o.throttle ?? 0.7;
    this.eng = Math.min(1, this.throttle / 0.8); this.ab = 0;
    const atm = atmosphere(this.pos[1]);
    this.alpha = alphaFor(this.mass * G / (0.5 * atm.rho * speed * speed * JET.wingArea));
    this.beta = 0; this.rollRate = 0; this.pitchRate = 0; this.turnRate = 0;
    this.n = 1; this.maxG = 1; this.gStress = 0; this.red = 0; this.glocT = 0; this.glocRec = 0; this.hadGloc = false;
    this.damage = 0; this.overG = false; this.gcasOn = false;
    this.buffet = 0; this.stalled = false; this.stallT = 0;
    this.airbrake = false; this.crashed = null; this.t = 0;
    this.distance = 0;
    this.frame();
  }

  // Wind axes (velocity, up, right) and body axes (forward, up, right).
  frame() {
    const V = Math.max(1, len(this.vel));
    const v = mul(this.vel, 1 / V), u = this.up, r = cross(v, u);
    const a = this.alpha * D2R, b = this.beta * D2R;
    const f1 = mix(v, u, Math.cos(a), Math.sin(a));
    const ub = mix(u, v, Math.cos(a), -Math.sin(a));
    const fb = mix(f1, r, Math.cos(b), Math.sin(b));
    const rb = mix(r, f1, Math.cos(b), -Math.sin(b));
    this.V = V; this.vh = v; this.right = r; this.fb = fb; this.ub = ub; this.rb = rb;
    // bank: the up axis measured around the velocity from the vertical
    const upProj = sub([0, 1, 0], mul(v, v[1])), ul = len(upProj);
    if (ul > 0.04) { const w = mul(upProj, 1 / ul); this.bank = Math.atan2(dot(u, cross(v, w)), dot(u, w)); }
    this.gamma = Math.asin(clamp(v[1], -1, 1));
    return this;
  }

  // One physics step. c: { pitch, roll, yaw (−1..1), throttle (0..1), airbrake }.
  // ground(x, z) gives the surface height there (sea is 0).
  step(dt, c, ground) {
    if (this.crashed) return;
    const J = JET, R = this.R;
    this.t += dt;
    const m = this.mass, W = m * G;
    const atm = atmosphere(this.pos[1]);
    const V = this.V, v = this.vh, u = this.up, r = this.right;
    const q = 0.5 * atm.rho * V * V, qS = q * J.wingArea, M = V / atm.a;
    this.q = q; this.mach = M; this.atm = atm;

    let pitch = clamp(c.pitch || 0, -1, 1), roll = clamp(c.roll || 0, -1, 1), yaw = clamp(c.yaw || 0, -1, 1);
    // an unconscious pilot lets go of the stick; coming round, control returns gradually
    const auth = this.glocT > 0 ? 0 : this.glocRec > 0 ? 1 - 0.85 * this.glocRec / BODY.recoverTime : 1;
    pitch *= auth; roll *= auth; yaw *= auth;
    // Auto-GCAS: with the pilot out, roll wings level and pull clear if the ground is coming.
    // Once it takes over it stays on until the jet is climbing away, or a conscious pilot moves the stick.
    if (R.gcas) {
      let conflict = this.pos[1] - ground(this.pos[0], this.pos[2]) < 300 && this.vel[1] < 0;
      for (let t = 1; t <= 7 && !conflict; t++) {
        const x = this.pos[0] + this.vel[0] * t, y = this.pos[1] + this.vel[1] * t, z = this.pos[2] + this.vel[2] * t;
        if (y < ground(x, z) + 180) conflict = true;
      }
      if (!this.gcasOn && auth < 0.5 && conflict) this.gcasOn = true;
      else if (this.gcasOn && !conflict && this.gamma > 0.08) this.gcasOn = false;
      else if (this.gcasOn && auth > 0.9 && Math.abs(c.pitch || 0) + Math.abs(c.roll || 0) > 0.3) this.gcasOn = false;
    } else this.gcasOn = false;

    // --- roll: rate command, or bank-angle command in Arcade
    const pMax = J.rollRateMax * D2R * clamp(q / 14000, 0.18, 1);
    let pCmd;
    if (R.rollMode === 'attitude' && Math.abs(v[1]) < 0.97) {
      pCmd = clamp((roll * 70 * D2R - this.bank) * 2.6, -pMax, pMax);
    } else pCmd = expo(roll) * pMax;
    if (this.gcasOn) pCmd = clamp(-(this.bank || 0) * 3, -pMax, pMax);
    // a stalled wing drops: an uncommanded roll the pilot has to fight
    const aAbs = Math.abs(this.alpha);
    this.stalled = R.stall && aAbs > J.alphaStall;
    if (this.stalled) {
      this.stallT += dt;
      const s = smooth(J.alphaStall, J.alphaStall + 8, aAbs);
      pCmd += s * 2.4 * Math.sin(this.stallT * 1.7 + Math.sin(this.stallT * 0.63) * 2.2);
    } else this.stallT = 0;
    this.rollRate += (pCmd - this.rollRate) * ease(dt, 0.11);

    // --- pitch: the stick asks for G; the computer turns that into angle of attack
    let nNeutral;
    if (R.pitchNeutral === 'oneG') nNeutral = 1;
    else {
      const k = Math.cos(this.bank || 0), cg = Math.cos(this.gamma);
      const w = smooth(0.15, 0.35, k);
      nNeutral = w * Math.min(3, cg / Math.max(k, 0.15)) + (1 - w) * cg * k;   // hold the flight path, also in a bank
      if (R.pitchNeutral === 'level') nNeutral -= 1.1 * Math.sin(this.gamma) * Math.max(0, k);
    }
    const st = expo(pitch);
    let aCmd;
    if (R.pitchLaw === 'alpha') {
      // no computer in the loop: stick position is angle of attack, G is whatever the air gives
      const aTrim = clamp(alphaFor(nNeutral * W / Math.max(qS, 1)), -12, R.alphaLimit);
      aCmd = st >= 0 ? aTrim + st * (R.alphaLimit - aTrim) : aTrim + st * (aTrim + 12);
    } else {
      let nCmd = st >= 0 ? nNeutral + st * (R.gMax - nNeutral) : nNeutral + st * (nNeutral - J.gMin);
      if (this.gcasOn) nCmd = Math.abs(this.bank || 0) < 0.6 ? 5 : 1.2;
      nCmd = clamp(nCmd, J.gMin, R.gMax);
      aCmd = alphaFor(nCmd * W / Math.max(qS, 1));
    }
    const aTop = R.stall ? R.alphaLimit : Math.min(R.alphaLimit, J.alphaStall - 1);
    aCmd = clamp(aCmd, -12, aTop);
    const da = (aCmd - this.alpha) * ease(dt, J.pitchLag);
    this.alpha += clamp(da, -J.alphaRate * dt, J.alphaRate * dt);
    this.alphaCmd = aCmd;

    // --- rudder: sideslip, a slow flat turn
    const bCmd = yaw * J.betaMax * clamp(q / 15000, 0.15, 1);
    this.beta += (bCmd - this.beta) * ease(dt, 0.35);

    // --- engine: spool-up lag, afterburner light-off, fuel
    const thr = clamp(c.throttle ?? this.throttle, 0, 1);
    this.throttle = thr;
    const dry = R.fuel && this.fuel <= 0;
    const milCmd = dry ? 0 : Math.min(1, thr / 0.8), abCmd = !dry && thr > 0.82 ? (thr - 0.82) / 0.18 : 0;
    this.eng += (milCmd - this.eng) * ease(dt, milCmd > this.eng ? 0.9 + 2.2 * (1 - this.eng) : 0.8);
    const abTarget = this.eng > 0.93 ? abCmd : 0;
    this.ab += (abTarget - this.ab) * ease(dt, abTarget > this.ab ? 0.45 : 0.25);
    if (R.fuel) this.fuel = Math.max(0, this.fuel - dt * (J.fuelMil * (0.08 + 0.92 * this.eng) * Math.sqrt(atm.sigma) + J.fuelAB * this.ab));
    const T = dry ? 0 : thrust(this.eng, this.ab, atm.sigma, M);
    this.thrustN = T;

    // --- forces
    this.airbrake = !!c.airbrake;
    const a = this.alpha * D2R, b = this.beta * D2R;
    const CL = liftCoef(this.alpha);
    const CD = dragCoef(CL, this.alpha, M, this.airbrake) + 0.6 * b * b;
    const L = qS * CL, D = qS * CD, Y = qS * 0.9 * b;
    const fb = this.fb;
    const Fng = add(add(mul(u, L), mul(v, -D)), add(mul(r, Y), mul(fb, T)));   // everything but gravity
    const acc = mul(Fng, 1 / m); acc[1] -= G;
    this.n = dot(Fng, this.ub) / W;
    this.maxG = Math.max(this.maxG, this.n);
    this.cl = CL; this.cd = CD;

    // --- integrate
    this.vel = add(this.vel, mul(acc, dt));
    const step = mul(this.vel, dt);
    this.pos = add(this.pos, step);
    this.distance += len(step);
    const V2 = Math.max(1, len(this.vel)), v2 = mul(this.vel, 1 / V2);
    const u2 = norm(sub(u, mul(v2, dot(u, v2)))), r2 = cross(v2, u2);
    const ph = this.rollRate * dt;
    this.up = norm(mix(u2, r2, Math.cos(ph), Math.sin(ph)));
    this.pitchRate = dot(sub(v2, v), u) / dt + da / dt * D2R;
    this.turnRate = Math.hypot(v2[0] - v[0], v2[2] - v[2]) / dt;
    this.frame();

    // --- buffet: near the stall, and in the transonic shock region
    const tb = smooth(0.92, 0.99, M) * (1 - smooth(1.0, 1.06, M));
    this.buffet = clamp(smooth(J.alphaStall - 7, J.alphaStall + 4, aAbs) * R.buffet + tb * 0.35 + this.ab * 0.08, 0, 1);

    this.body(dt);

    // --- the airframe: rated to the design limit, damaged past it, broken at the ultimate load
    const SX = R.structure;
    this.overG = !!SX && this.n > SX.limit;
    if (SX) {
      if (this.n > SX.damage) this.damage += dt * (this.n - SX.damage) * 0.35;
      if (this.n >= SX.ultimate || this.damage >= 1) {
        this.crashed = { speed: this.V, into: 'breakup', g: this.n, at: this.pos.slice(), gloc: this.glocT > 0 };
        return;
      }
    }

    // --- ground and sea
    const g = ground(this.pos[0], this.pos[2]);
    this.agl = this.pos[1] - g;
    const wx = this.rb[0] * 4.7, wy = this.rb[1] * 4.7, wz = this.rb[2] * 4.7;
    const hitL = this.pos[1] - wy - ground(this.pos[0] - wx, this.pos[2] - wz) < 0.4;
    const hitR = this.pos[1] + wy - ground(this.pos[0] + wx, this.pos[2] + wz) < 0.4;
    if (this.agl < 1.6 || hitL || hitR) this.crashed = { speed: this.V, into: g <= 0.5 ? 'sea' : 'ground', at: this.pos.slice(), gloc: this.glocT > 0 };
  }

  // The pilot's body: grey-out, tunnel vision, black-out and finally G-LOC under positive G;
  // red-out under negative G. Staying blacked out is what makes a pilot pass out.
  body(dt) {
    const B = this.R.body;
    if (B) {
      const n = this.n;
      if (this.glocT <= 0) {
        if (n > B.from) this.gStress += dt * (n - B.from) * (n - B.from) * B.rate;
        else this.gStress -= dt * (n < 3.5 ? 0.3 : 0.1);
      } else this.gStress -= dt * 0.12;
      if (n < -2) this.red += dt * (-n - 2) * 0.45; else this.red -= dt * 0.5;
      this.gStress = clamp(this.gStress, 0, BODY.gloc); this.red = clamp(this.red, 0, 1);
      if (this.gStress >= BODY.gloc && this.glocT <= 0) { this.glocT = BODY.glocTime; this.hadGloc = true; }
    } else { this.gStress = 0; this.red = 0; }
    if (this.glocT > 0) {
      this.glocT -= dt;
      if (this.glocT <= 0) { this.glocT = 0; this.glocRec = BODY.recoverTime; this.gStress = Math.min(this.gStress, 0.75); }
    } else if (this.glocRec > 0) this.glocRec = Math.max(0, this.glocRec - dt);

  }

  // Numbers for the HUD.
  get readout() {
    const atm = this.atm || atmosphere(this.pos[1]);
    const fb = this.fb;
    let hdg = Math.atan2(fb[0], -fb[2]) * R2D; if (hdg < 0) hdg += 360;
    return {
      kias: this.V * Math.sqrt(atm.sigma) * 1.943844,
      mach: this.V / atm.a,
      alt: this.pos[1], agl: this.agl ?? this.pos[1], vs: this.vel[1],
      heading: hdg, pitch: Math.asin(clamp(fb[1], -1, 1)) * R2D, bank: (this.bank || 0) * R2D,
      alpha: this.alpha, g: this.n, maxG: this.maxG,
      throttle: this.throttle, ab: this.ab, eng: this.eng, fuel: this.fuel,
    };
  }
}
