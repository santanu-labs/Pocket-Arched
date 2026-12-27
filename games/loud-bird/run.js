// Loud Bird — one run: the bird, driven by nothing but a voice level. No graphics here, so a test can play it.
import { VOICE, MOVE as M, WATER, R, CAT, HEARTS } from './config.js';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const liftY = (s, t) => s.base + s.range * Math.sin(t * 2 * Math.PI / s.period + s.phase) * 0.5;
export const bobY = (o, t) => 1.75 + 1.25 * cl(1.5 * Math.sin(t * 2 * Math.PI / o.period + o.phase), -1, 1);     // height over the ground: 0.5 to 3

export class Run {
  constructor(course, { hearts = 0 } = {}) {
    Object.assign(this, { course, t: 0, clock: 0, x: 0, y: 0, vx: 0, vy: 0, ground: null, state: 'run', falls: 0, notes: 0, hearts, endless: hearts > 0, glide: 0, flap: false, airT: 0, restT: 0, dead: 0, safe: 0, why: '', started: false, peak: 0, far: 0, hold: 0, got: new Set() });
    const s = course.segs[0]; this.home = { x: 0, y: s.y, seg: s }; this.y = s.y; this.ground = s; this.lastIsle = s;
  }
  top(s) { return s.k === 'lift' ? liftY(s, this.t) : s.y; }
  under(x, slack = 0.12) {                                             // what is below the feet at x
    for (const s of this.course.segs) if (x > s.x - slack && x < s.x + s.w + slack) { if (s.k === 'bridge') { const p = s.planks.find(q => x >= q.x - q.w / 2 - 0.01 && x <= q.x + q.w / 2 + 0.01); if (p && !p.down) return { s, p }; if (p) continue; continue; } return { s }; }
    return null;
  }
  step(dt, v) {
    const ev = [], say = (type, o = {}) => ev.push({ type, ...o }); if (this.endless) dt *= this.pace = 1 + Math.min(0.75, this.far / 420); this.t += dt; this.safe -= dt; this.v = v;
    if (this.state === 'done') { this.vx *= 0.9; return ev; }
    if (this.state === 'dead') {
      this.vy -= M.g * dt * (this.y < WATER ? 0 : 0.8); if (this.y < WATER) this.vy *= 0.9; this.y += this.vy * dt; this.clock += dt;
      if ((this.dead -= dt) <= 0) { if (this.endless && this.hearts <= 0) { this.state = 'done'; say('over'); } else this.revive(say); }
      return ev;
    }
    if (v >= VOICE.walk) this.started = true; if (this.started) this.clock += dt;
    // bridges crumble a moment after each plank is stepped on
    for (const s of this.course.segs) if (s.planks) for (const p of s.planks) if (p.t > 0 && !p.down) { p.t += dt; if (p.t > 0.5) { p.down = true; say('plank', { p, s }); } }

    this.hang = v >= VOICE.walk ? M.hang : v < 0.08 ? 0 : (this.hang || 0) - dt; const talk = this.hang > 0, k = cl((v - VOICE.walk) / (VOICE.jump - VOICE.walk), 0, 1);
    const want = this.ground ? (talk ? M.walk + (M.trot - M.walk) * k : 0) : talk ? M.air : M.drift;
    this.vx += cl(want - this.vx, -M.accel * dt * (this.ground ? 1.6 : 0.8), M.accel * dt);
    if (this.ground) {
      this.y = this.top(this.ground.s || this.ground); this.restT += dt;
      if (v >= VOICE.jump && this.restT > M.rest) { this.ground = null; this.airT = 0; this.peak = v; this.vy = M.low; this.glide = M.glide; this.flap = false; say('jump', { v }); }
    }
    if (!this.ground) {
      this.airT += dt;
      if (this.airT < M.push && !this.bounced) { this.peak = Math.max(this.peak, v); this.vy = Math.max(this.vy, M.low + (M.high - M.low) * cl((this.peak - VOICE.jump) / (0.95 - VOICE.jump), 0, 1) - M.g * this.airT); }
      this.vy -= M.g * dt; const was = this.flap; this.held = v >= 0.42 ? M.hang * 0.7 : (this.held || 0) - dt; this.flap = this.vy < -0.2 && this.held > 0 && this.glide > 0;       // a held note keeps the wings going
      if (this.flap) { this.glide -= dt; this.vy = Math.max(this.vy, -M.sink); if (!was) say('flap'); }
      this.vy = Math.max(this.vy, -14);
    }
    const py = this.y, px = this.x; this.x += this.vx * dt; if (!this.ground) this.y += this.vy * dt;

    // walls: the side of an island stops you, but a near miss scrambles up
    for (const s of this.course.segs) { if (s.k === 'bridge') continue; const top = this.top(s); if (px <= s.x - 0.2 && this.x > s.x - 0.2 && this.y < top - 0.02) { if (this.y > top - 0.42) { this.y = top; this.vy = Math.max(0, this.vy); say('scramble'); } else if (this.y > top - 3) { this.x = s.x - 0.2; this.vx = 0; } } }
    const u = this.under(this.x);
    if (this.ground) { if (!u) { this.ground = null; this.airT = 1; this.vy = 0; this.glide = M.glide; this.bounced = false; } else { this.ground = u.s; } }
    else if (u && this.vy <= 0) { const top = this.top(u.s); if (py >= top - 0.12 && this.y <= top) { this.y = top; const hard = this.vy; this.vy = 0; this.ground = u.s; this.restT = 0; this.bounced = false; this.flap = false; say('land', { hard: -hard }); } }
    if (this.ground) {
      const s = this.ground; if (u?.p && !u.p.t) { u.p.t = 0.001; say('creak', { p: u.p }); }
      if (s.k === 'isle' && s !== this.home.seg && this.x > s.x + 0.45) this.home = { x: s.x + 0.6, y: s.y, seg: s };
    }

    const cy = this.y + 0.45;
    for (const o of this.course.things) {
      const dx = o.x - this.x; if (dx < -4 || dx > 4) continue;
      if (o.k === 'note' || o.k === 'heart') { if (!this.got.has(o.id) && Math.hypot(dx, o.y - cy) < (o.k === 'note' ? 0.72 : 0.8)) { this.got.add(o.id); if (o.k === 'note') { this.notes++; say('note', { o, n: this.notes }); } else { this.hearts = Math.min(5, this.hearts + 1); say('heart', { o }); } } }
      else if (o.k === 'burr' || o.k === 'high' || o.k === 'bob') { const oy = o.y + (o.k === 'burr' ? 0.3 : o.k === 'high' ? 1.95 : bobY(o, this.t)); if (this.safe <= 0 && Math.hypot(dx, oy - cy) < R * 0.78 + (o.k === 'burr' ? 0.3 : 0.4)) { this.ouch('burr', say); return ev; } }
      else if (o.k === 'shroom') { if (this.vy <= 0 && Math.abs(dx) < 0.55 && this.y < o.y + 0.55 && this.y > o.y - 0.1) { this.ground = null; this.vy = 11.6; this.y = o.y + 0.56; this.airT = 0; this.glide = M.glide; this.bounced = true; say('bounce', { o }); } }
      else if (o.k === 'cat') { const near = Math.abs(dx) < CAT.zone; o.near = near; if (near && v > CAT.loud) o.dist += dt; else o.dist = Math.max(0, o.dist - dt * 0.4); if (o.dist > CAT.wake && !o.awake) { o.awake = this.t; this.ouch('cat', say, o); return ev; } }
    }
    this.far = Math.max(this.far, this.x);
    if (this.y < WATER + 0.1) { this.ouch('water', say); return ev; }
    if (this.x >= this.course.end && this.ground) { this.state = 'done'; say('finish'); }
    return ev;
  }
  ouch(why, say, o) { this.state = 'dead'; this.why = why; this.falls++; if (this.endless) this.hearts--; this.dead = why === 'water' ? 1 : 1.35; if (why !== 'water') { this.vy = 5; } this.ground = null; this.flap = false; this.vx = 0; say('ouch', { why, o }); }
  revive(say) {
    const h = this.home; Object.assign(this, { state: 'run', x: h.x, y: h.y, vx: 0, vy: 0, ground: h.seg, restT: -0.4, safe: 1, bounced: false, started: true });
    for (const s of this.course.segs) if (s.planks) for (const p of s.planks) { p.t = 0; p.down = false; } for (const o of this.course.things) if (o.k === 'cat') { o.awake = 0; o.dist = 0; } say('revive');
  }
}
