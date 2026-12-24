// Dino Dash — simulation. Pure game state: no drawing, no DOM, no audio.
import { T, BIOMES, BIOME_START, BIOME_LEN } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// Flight paths of a full held jump and a quick tap, so the spawner only builds groups
// that can be cleared and lays amber along the path a real jump takes.
function profile(holdMax) {
  const pts = []; let y = 0, vy = T.JUMP_V, t = 0, hold = 0;
  for (;;) {
    let g = T.GRAVITY;
    if (vy > 0 && hold < holdMax) { g *= T.HOLD_GRAVITY; hold += T.STEP; }
    vy -= g * T.STEP; y += vy * T.STEP; t += T.STEP;
    if (y <= 0) break;
    pts.push([t, y]);
  }
  const apex = pts.reduce((a, p) => (p[1] > a[1] ? p : a));
  return { pts, air: t, apexT: apex[0] };
}
const JUMP = profile(T.HOLD_MAX);
const HOP = profile(0.08);
function timeAbove(h, P = JUMP) {
  let a = -1, b = -1;
  for (const [t, y] of P.pts) if (y > h) { if (a < 0) a = t; b = t; }
  return a < 0 ? 0 : b - a;
}
const heightAt = (P, t) => P.pts[Math.max(0, Math.min(P.pts.length - 1, Math.round(t / T.STEP) - 1))][1];

const speedAt = t => T.SPEED_START + (T.SPEED_MAX - T.SPEED_START) * (1 - Math.exp(-t / T.SPEED_TAU));
export const biomeForScore = s => s < BIOME_START ? 0 : (1 + Math.floor((s - BIOME_START) / BIOME_LEN)) % BIOMES.length;

// Dino hit boxes in world units, relative to the feet; y goes up. The tail never counts.
const BOX_STAND = [[20, 44, 50, 61], [-13, 21, 26, 46], [-9, 0, 16, 22]];
const BOX_DUCK = [[28, 17, 55, 35], [-12, 8, 34, 33], [-6, 0, 16, 12]];
const BOX_AIR = [[20, 44, 50, 61], [-13, 19, 26, 46], [-8, 6, 16, 21]];

function gap(a, b) {
  const dx = Math.max(0, a[0] - b[2], b[0] - a[2]);
  const dy = Math.max(0, a[1] - b[3], b[1] - a[3]);
  return Math.hypot(dx, dy);
}

export class World {
  constructor() {
    this.viewW = T.VIEW_W;
    this.speedScale = 1;
    this.particles = [];
    this.reset(1, true);
  }

  reset(seed = (Math.random() * 2 ** 32) >>> 0, attract = false) {
    this.r = makeRng(seed);
    this.attract = attract;
    this.t = 0; this.cam = 0; this.prevCam = 0;
    this.speed = T.SPEED_START * this.speedScale;
    this.score = 0; this.bonus = 0; this.amber = 0; this.nearMisses = 0; this.bestCombo = 0;
    this.combo = 0; this.comboT = 0;
    this.alive = true; this.deadT = 0;
    this.milestone = 0;
    this.biome = 0; this.biomePrev = 0; this.biomeT0 = -99; this.biomeCam0 = -1e9; this.boundary = -1e9;
    this.obstacles = []; this.gems = []; this.popups = []; this.rings = [];
    this.particles.length = 0;
    this.nextX = this.viewW * (attract ? 0.9 : 1.25);
    this.gemStreak = 0; this.gemStreakT = 0;
    this.d = { y: 0, prevY: 0, vy: 0, onGround: true, duck: false, hold: 0, coyote: 0, buffer: 0,
      phase: 0, squash: 0, mouth: 0, blink: 0, rot: 0, air: 0, stepAcc: 0 };
    this.events = [];
    this.attractBiomeT = 0;
  }

  get mult() { return 1 + this.combo * 0.2; }
  get difficulty() { return Math.max(0, (this.speed / this.speedScale - T.SPEED_START) / (T.SPEED_MAX - T.SPEED_START)); }
  biomeAt(x) { return x >= this.boundary ? this.biome : this.biomePrev; }
  dinoX() { return this.cam + T.DINO_X; }

  setBiome(i) {
    if (i === this.biome) return;
    this.biomePrev = this.biome; this.biome = i;
    this.biomeT0 = this.t; this.biomeCam0 = this.cam;
    this.boundary = this.cam + this.viewW + 40;
    this.events.push({ type: 'biome', biome: i });
  }

  // ---------- spawning ----------
  ground(kind, d, maxW) {
    const r = this.r, o = { kind, y: 0, vx: 0, seed: (r() * 1e9) | 0, minClear: 1e9, passed: false };
    if (kind === 'cactus') {
      let n = 1 + (r() < 0.3 + d * 0.35 ? 1 : 0) + (r() < 0.1 + d * 0.3 ? 1 : 0);
      for (;;) {
        const stems = []; let x = 0, h = 0;
        for (let i = 0; i < n; i++) {
          const w = 13 + ((r() * 5) | 0), sh = 34 + r() * (24 + d * 14);
          stems.push({ dx: x, w, h: sh,
            armL: r() < 0.7 ? { y: sh * (0.32 + r() * 0.22), len: 8 + r() * 4, up: 9 + r() * 9 } : null,
            armR: r() < 0.7 ? { y: sh * (0.42 + r() * 0.22), len: 8 + r() * 4, up: 8 + r() * 9 } : null });
          x += w + 6 + r() * 6; h = Math.max(h, sh);
        }
        const w = x - 6;
        if (n === 1 || this.clearable(w, h, maxW)) {
          o.stems = stems; o.w = w; o.h = h;
          o.boxes = stems.map(s => [s.dx - 1, 0, s.dx + s.w + 1, s.h - 2]);
          return o;
        }
        n--;
      }
    }
    if (kind === 'rock' || kind === 'lavarock') {
      o.w = 34 + r() * 18; o.h = 22 + r() * (kind === 'lavarock' ? 18 : 12);
      o.boxes = [[4, 0, o.w - 4, o.h - 4]];
    } else if (kind === 'stump') {
      o.w = 28 + r() * 9; o.h = 32 + r() * 16;
      o.boxes = [[3, 0, o.w - 3, o.h - 2]];
    } else if (kind === 'log') {
      o.w = 70 + r() * (20 + d * 20); o.h = 22 + r() * 7;
      if (!this.clearable(o.w, o.h, maxW)) o.w = 70;
      o.boxes = [[5, 0, o.w - 5, o.h - 3]];
    } else if (kind === 'spikes') {
      const n = 3 + ((r() * (2 + d * 2)) | 0); o.spikes = [];
      let x = 0, h = 0;
      for (let i = 0; i < n; i++) { const w = 11 + r() * 7, sh = 22 + r() * (22 + d * 14); o.spikes.push({ dx: x, w, h: sh }); x += w * 0.72; h = Math.max(h, sh); }
      o.w = x + 4; o.h = h;
      if (!this.clearable(o.w, o.h, maxW)) { o.spikes.length = 3; o.w = o.spikes[2].dx + o.spikes[2].w; o.h = Math.max(...o.spikes.map(s => s.h)); }
      o.boxes = [[o.w * 0.14, 0, o.w * 0.86, o.h * 0.74]];
    }
    return o;
  }

  clearable(w, h, maxW) { return w <= maxW && (w + 58) <= this.speed * timeAbove(h + 5) * 0.86; }

  spawn() {
    const r = this.r, d = this.difficulty, x = this.nextX;
    const b = BIOMES[this.biomeAt(x)];
    const sc = this.attract ? 400 + this.t * 10 : this.score;
    const roll = r();
    let o;
    if (sc > 260 && roll < 0.18 + d * 0.14) {
      const a = r(), alt = a < 0.36 ? 6 : a < 0.78 ? 47 : 86;
      o = { kind: 'ptero', y: alt, w: 48, h: 22, vx: 20 + r() * 50, seed: (r() * 1e9) | 0, color: b.flyer,
        boxes: [[8, 3, 42, 19]], minClear: 1e9, passed: false, air: true };
    } else if (b.boulders && sc > 900 && roll < 0.3 + d * 0.06) {
      const rad = 20 + r() * 8;
      o = { kind: 'boulder', y: 0, w: rad * 2, h: rad * 2, rad, vx: 110 + r() * 80, seed: (r() * 1e9) | 0, rot: 0,
        boxes: [[6, 0, rad * 2 - 6, rad * 2 - 7]], minClear: 1e9, passed: false, lava: b.id === 'volcano' };
    } else {
      o = this.ground(b.ground[(r() * b.ground.length) | 0], d, 150);
    }
    o.biome = this.biomeAt(x);
    // a faster mover closes the gap to what came before it: start it further out
    const ahead = Math.max(0, x - this.dinoX());
    o.x = x + (o.vx ? o.vx * ahead / this.speed : 0);
    this.obstacles.push(o);

    // amber: an arc along the jump over this obstacle, a line under a flyer, or a row in the next gap
    const minGap = this.speed * (JUMP.air * 0.92 + 0.2);
    const g = r();
    if (!o.air && o.kind !== 'boulder' && g < 0.5) {
      const P = (o.w + 58) <= this.speed * timeAbove(o.h + 5, HOP) * 0.86 ? HOP : JUMP;
      const step = P.air * 0.16, cx = o.x + o.w / 2;
      for (let i = -2; i <= 2; i++) this.gem(cx + i * step * this.speed, heightAt(P, P.apexT + i * step) + 26);
    } else if (o.air && o.y > 40 && o.y < 60 && g < 0.6) {
      for (let i = 0; i < 3; i++) this.gem(o.x + i * 20 + 4, 14);
    } else if (g > 0.78) {
      const n = 3 + ((r() * 3) | 0), high = r() < 0.4, x0 = o.x + o.w + minGap * 0.3;
      for (let i = 0; i < n; i++) this.gem(x0 + i * 26, high ? 100 : 16);
    }

    const extra = this.speed * (0.22 + r() * (1.25 - d * 0.55));
    const double = sc > 420 && !o.air && r() < 0.12 + d * 0.12;
    this.nextX = o.x + o.w + (double ? minGap * 1.02 : minGap + extra);
  }

  gem(x, y) { this.gems.push({ x, y, ph: (x * 0.05) % 6.28, got: false }); }

  // ---------- update ----------
  update(dt, inp) {
    this.events.length = 0;
    const d = this.d;
    if (this.alive) {
      this.t += dt;
      this.speed = speedAt(this.attract ? Math.min(this.t, 40) : this.t) * this.speedScale;
    } else {
      this.deadT += dt;
      this.speed *= Math.exp(-dt * 3.4);
    }
    this.prevCam = this.cam;
    this.cam += this.speed * dt;
    d.prevY = d.y;

    if (this.attract) {
      inp = this.autopilot();
      this.attractBiomeT += dt;
      if (this.attractBiomeT > 11) { this.attractBiomeT = 0; this.setBiome((this.biome + 1) % BIOMES.length); }
    } else if (this.alive) {
      const pts = this.speed / this.speedScale * dt * T.SCORE_RATE * this.mult;
      this.score += pts;
      const m = Math.floor(this.score / T.MILESTONE);
      if (m > this.milestone) { this.milestone = m; this.events.push({ type: 'milestone', value: m * T.MILESTONE }); }
      this.setBiome(biomeForScore(this.score));
      if (this.combo > 0 && (this.comboT -= dt) <= 0) { this.combo = 0; this.events.push({ type: 'comboEnd' }); }
    }

    this.updateDino(dt, inp);

    // obstacles
    const dx = this.dinoX();
    const boxes = this.dinoBoxes();
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.x -= o.vx * dt;
      if (o.kind === 'boulder') o.rot += (this.speed + o.vx) * dt / o.rad;
      if (o.x + o.w < this.cam - 120) { this.obstacles.splice(i, 1); continue; }
      if (o.passed || !this.alive) continue;
      if (o.x > dx + 70 || o.x + o.w < dx - 30) {
        if (o.x + o.w < dx - 30) {
          o.passed = true;
          const lim = o.air ? T.NEAR_AIR : T.NEAR_GROUND;
          if (!this.attract && o.minClear > 0 && o.minClear < lim) this.nearMiss(o);
        }
        continue;
      }
      for (const ob of o.boxes) {
        const ab = [o.x + ob[0], o.y + ob[1], o.x + ob[2], o.y + ob[3]];
        for (const db of boxes) {
          const g = gap(db, ab);
          if (g <= 0 && !this.attract) this.die(o);
          if (g < o.minClear) o.minClear = g;
        }
      }
    }
    while (this.nextX < this.cam + this.viewW + 180) this.spawn();

    // amber
    this.gemStreakT -= dt;
    if (this.gemStreakT <= 0) this.gemStreak = 0;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.ph += dt * 3;
      if (g.x < this.cam - 40) { this.gems.splice(i, 1); continue; }
      if (!this.alive || g.got) continue;
      const gx = g.x - dx, gy = g.y + Math.sin(g.ph) * 3;
      for (const b of boxes) {
        const bx = b[0] - dx;
        if (gx > bx - 14 && gx < bx + (b[2] - b[0]) + 14 && gy > b[1] - 14 && gy < b[3] + 14) {
          g.got = true; this.gems.splice(i, 1);
          if (!this.attract) {
            this.amber++; this.gemStreak++; this.gemStreakT = 0.9;
            this.bonus += 5; this.score += 5;
            this.events.push({ type: 'gem', streak: this.gemStreak });
          }
          this.burst(g.x, gy, 10, 'spark', [255, 190, 70]);
          break;
        }
      }
    }

    this.updateFx(dt);
  }

  updateDino(dt, inp) {
    const d = this.d;
    if (!this.alive) {
      d.vy -= T.GRAVITY * 0.9 * dt; d.y += d.vy * dt; d.rot += dt * 5.5 * Math.max(0, 1 - this.deadT * 0.8);
      if (d.y <= 0) { d.y = 0; if (d.vy < -200) { d.vy = -d.vy * 0.28; this.burst(this.dinoX(), 0, 8, 'dust'); } else d.vy = 0; }
      d.squash *= Math.exp(-dt * 10);
      return;
    }
    if (inp.jumpPressed) d.buffer = T.BUFFER;
    d.buffer -= dt;
    d.coyote = d.onGround ? T.COYOTE : d.coyote - dt;
    if (d.buffer > 0 && d.coyote > 0) {
      d.vy = T.JUMP_V; d.onGround = false; d.coyote = 0; d.buffer = 0; d.hold = 0;
      this.events.push({ type: 'jump' });
      this.burst(this.dinoX() - 6, 0, 6, 'dust');
    }
    if (!d.onGround) {
      let g = T.GRAVITY;
      if (d.vy > 0 && inp.jumpHeld && d.hold < T.HOLD_MAX) { g *= T.HOLD_GRAVITY; d.hold += dt; }
      if (inp.duckHeld) g *= T.FASTFALL;
      d.vy -= g * dt; d.y += d.vy * dt;
      if (d.y <= 0) {
        const impact = -d.vy; d.y = 0; d.vy = 0; d.onGround = true;
        d.squash = Math.min(1, impact / 1100);
        this.events.push({ type: 'land', impact });
        this.burst(this.dinoX() + 4, 0, 5 + ((impact / 220) | 0), 'dust');
      }
    }
    d.duck = inp.duckHeld && d.onGround;
    d.air = d.onGround ? Math.max(0, d.air - dt * 8) : Math.min(1, d.air + dt * 10);
    const cyc = this.speed * 0.0102;
    d.phase += dt * Math.min(cyc, 9.5) * Math.PI * 2;
    d.squash *= Math.exp(-dt * 12);
    d.mouth *= Math.exp(-dt * 2.2);
    if ((d.blink -= dt) < -0.12) d.blink = 2 + this.r() * 3;
    if (d.onGround && !d.duck) {
      d.stepAcc += dt * Math.min(cyc, 9.5) * 2;
      if (d.stepAcc >= 1) { d.stepAcc -= 1; if (this.r() < 0.55) this.burst(this.dinoX() - 8, 0, 1, 'dust', null, 0.5); }
    }
  }

  dinoBoxes() {
    const d = this.d, x = this.dinoX();
    const set = d.duck ? BOX_DUCK : d.onGround ? BOX_STAND : BOX_AIR;
    return set.map(b => [x + b[0], d.y + b[1], x + b[2], d.y + b[3]]);
  }

  nearMiss(o) {
    this.nearMisses++;
    this.combo = Math.min(T.COMBO_MAX, this.combo + 1); this.comboT = T.COMBO_TIME;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const pts = 10 * this.combo;
    this.score += pts; this.bonus += pts;
    this.events.push({ type: 'nearMiss', combo: this.combo, pts });
    this.rings.push({ x: o.x + o.w / 2, y: o.y + o.h * 0.6, life: 0, max: 0.45 });
    this.popups.push({ text: this.combo > 1 ? `CLOSE! ×${this.combo}` : 'CLOSE!', sub: `+${pts}`, x: T.DINO_X + 30, y: this.d.y + 92, life: 0, max: 1.1, gold: this.combo > 2 });
  }

  die(o) {
    if (!this.alive) return;
    this.alive = false; this.deadT = 0;
    const d = this.d; d.vy = 560; d.onGround = false; d.duck = false;
    this.events.push({ type: 'die', kind: o.kind });
    this.burst(this.dinoX() + 30, d.y + 30, 18, 'debris');
    this.burst(this.dinoX() + 20, d.y + 10, 12, 'dust');
  }

  autopilot() {
    const d = this.d, x = this.dinoX();
    let jump = false, duck = false, hold = false;
    for (const o of this.obstacles) {
      const dist = o.x - (x + 50);
      if (o.x + o.w < x - 10) continue;
      const lead = this.speed * 0.17 + o.vx * 0.17;
      if (o.kind === 'ptero') {
        if (o.y > 70) continue;
        if (o.y < 30) { if (dist < lead && dist > -20) { jump = true; hold = true; } }
        else if (dist < this.speed * 0.25 && o.x + o.w > x - 20) duck = true;
      } else if (dist < lead && dist > -30) { jump = true; hold = o.w > 60 || o.h > 52; }
      break;
    }
    if (jump && d.onGround) this.autoHold = hold;
    return { jumpPressed: jump && d.onGround, jumpHeld: !d.onGround && d.vy > 0 && this.autoHold, duckHeld: duck };
  }

  // ---------- particles & effects ----------
  burst(x, y, n, type, color, scale = 1) {
    const r = this.r;
    for (let i = 0; i < n; i++) {
      if (this.particles.length > 280) this.particles.shift();
      const p = { x, y, vx: 0, vy: 0, life: 0, max: 0.6, size: 3, type, color, g: 0, drag: 2 };
      if (type === 'dust') { p.vx = -60 - r() * 120; p.vy = 20 + r() * 70; p.max = 0.45 + r() * 0.35; p.size = (4 + r() * 6) * scale; p.g = -40; p.drag = 3; }
      else if (type === 'spark') { const a = r() * Math.PI * 2, s = 80 + r() * 160; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; p.max = 0.35 + r() * 0.3; p.size = 1.6 + r() * 1.8; p.g = 300; p.drag = 2.5; }
      else if (type === 'debris') { p.vx = -80 + r() * 260; p.vy = 120 + r() * 300; p.max = 0.8 + r() * 0.5; p.size = 2 + r() * 3; p.g = 1400; p.drag = 0.6; p.rot = r() * 6; }
      this.particles.push(p);
    }
  }

  updateFx(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.max) { this.particles.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'debris' && p.y < 0) { p.y = 0; p.vy *= -0.35; p.vx *= 0.6; }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) { const g = this.rings[i]; if ((g.life += dt) > g.max) this.rings.splice(i, 1); }
    for (let i = this.popups.length - 1; i >= 0; i--) { const p = this.popups[i]; if ((p.life += dt) > p.max) this.popups.splice(i, 1); }
  }
}
