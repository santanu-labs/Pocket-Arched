// Sky Ace — Drone Hunt: the rules. Unmanned target drones and balloons, a seeker that needs a moment to lock,
// homing missiles that fly by proportional navigation, and a clock that every hit winds back up.
// No graphics here, so the whole mode can be played by a test.
const D2R = Math.PI / 180, G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const HUNT = {
  start: 90, rails: 4, reload: 2.2,                                  // s, missiles, s each
  cone: 16, range: 6500, lock: { arcade: 0.55, pilot: 0.85, ace: 1.2 },  // seeker: degrees, m, s to lock
  boost: 230, burn: 2.6, drag: 7.5e-5, maxG: 34, life: 14, nav: 4,    // missile: m/s², s, 1/m, G, s, navigation gain
  chain: 10,                                                         // s between hits to keep the multiplier
  kinds: {
    balloon: { points: 100, time: 4, r: 21 },
    drone: { points: 200, time: 8, r: 13 },
    gold: { points: 500, time: 15, r: 13 },
  },
  medals: { bronze: 2500, silver: 8000, gold: 20000 },
};

export function createHunt(ground, rnd = Math.random) {
  const h = { targets: [], missiles: [], lock: { target: null, k: 0, locked: false }, wave: 0, left: 0, time: 0, score: 0, mult: 1, ammo: HUNT.rails, reload: 0, shots: 0, hits: 0, drones: 0, balloons: 0, done: false };
  let ev = [], chainT = 0, gap = 0, realism = 'pilot', side = 1, seen = 0, id = 0;
  const say = (type, o = {}) => ev.push({ type, ...o });

  // Can a see b over the mountains?
  function clear(a, b) { for (let i = 1; i < 10; i++) { const k = i / 10, x = a[0] + (b[0] - a[0]) * k, z = a[2] + (b[2] - a[2]) * k; if (ground(x, z) > a[1] + (b[1] - a[1]) * k) return false; } return true; }

  // Somewhere ahead of the jet, in sight, clear of the land.
  function spot(jet, kind, spread = 42) {
    const hd = Math.atan2(jet.vel[0], -jet.vel[2]); let best = null;
    for (let i = 0; i < 14; i++) {
      const a = hd + (rnd() * 2 - 1) * spread * D2R * (1 + i * 0.06), d = 2600 + rnd() * 2600, x = jet.pos[0] + Math.sin(a) * d, z = jet.pos[2] - Math.cos(a) * d, g = Math.max(0, ground(x, z), ground(x + 700, z), ground(x - 700, z), ground(x, z + 700), ground(x, z - 700));
      const y = clamp(jet.pos[1] + (rnd() - 0.45) * 700, Math.max(700, g + 260), g + 2400), p = [x, y, z], bad = (clear(jet.pos, p) ? 0 : 5000) + Math.abs(y - jet.pos[1]) + (h.targets.some(t => t.alive && len(sub(t.pos, p)) < 350) ? 3000 : 0);
      if (!best || bad < best.bad) best = { p, bad, a };
    }
    return best;
  }
  function add(jet, kind) {
    const s = spot(jet, kind), n = h.wave, v = kind === 'gold' ? 205 : Math.min(190, 118 + n * 8);
    h.targets.push({ id: ++id, kind, pos: s.p, prev: [...s.p], hdg: s.a + (rnd() - 0.5) * 2, speed: kind === 'balloon' ? 0 : v, gamma: 0, bank: 0, turn: 0, turnT: 0, vel: [0, 0, 0], alive: true, r: HUNT.kinds[kind].r, seed: rnd(), hunted: null });
  }
  function nextWave(jet) {
    const n = ++h.wave; h.targets = h.targets.filter(t => t.alive);
    const drones = Math.min(6, n - 1), balloons = n === 1 ? 3 : Math.min(4, 1 + (n % 3));
    for (let i = 0; i < balloons; i++) add(jet, 'balloon');
    for (let i = 0; i < drones; i++) add(jet, 'drone');
    if (n % 3 === 0) add(jet, 'gold');
    say('wave', { n });
  }

  function moveTarget(t, dt, jet) {
    t.prev = [...t.pos];
    if (t.kind === 'balloon') {
      const a = t.seed * 6.28 + h.age * 0.05; t.vel = [Math.sin(a) * 5, Math.sin(h.age * 0.5 + t.seed * 9) * 1.5, Math.cos(a) * 5];
    } else {
      const lvl = h.wave, m = t.hunted && t.hunted.live ? t.hunted : null, off = sub(jet.pos, t.pos), far = Math.hypot(off[0], off[2]);
      if ((t.turnT -= dt) <= 0) { t.turnT = 3 + rnd() * 5; t.turn = (rnd() * 2 - 1) * 0.10; t.dy = (rnd() - 0.5) * 500; }
      let turn = t.turn, climb = 0;
      if (far > 4500) turn = clamp(wrap(Math.atan2(off[0], -off[2]) - t.hdg), -0.16, 0.16);        // stay in the player's sky
      if (m && lvl > 2) {                                                                           // break across the missile's path
        const d = sub(t.pos, m.pos), r = len(d);
        if (r < 1100 && !m.tried) { m.tried = true; if (rnd() < (t.kind === 'gold' ? 0.35 : clamp((lvl - 4) * 0.07, 0, 0.35))) { m.target = null; t.hunted = null; say('flare', { at: [...t.pos], vel: [...t.vel] }); } }
        if (r < 2400) { const gs = Math.min(6.5, 1.5 + lvl * 0.55), away = Math.atan2(d[0], -d[2]), s = wrap(t.hdg - away) >= 0 ? 1 : -1; turn = clamp(wrap(away + s * Math.PI / 2 - t.hdg) * 2, -1, 1) * gs * G / t.speed; climb = s * 0.18; }
      }
      let floor = 0; for (let k = 1; k <= 5; k++) floor = Math.max(floor, ground(t.pos[0] + t.vel[0] * k * 1.5, t.pos[2] + t.vel[2] * k * 1.5));
      const want = Math.max(floor + 230, Math.min(jet.pos[1] + (t.dy || 0), floor + 2600)), g = clamp((want - t.pos[1]) * 0.0022, -0.25, 0.6) + (t.pos[1] > floor + 300 ? climb : 0);
      t.gamma += clamp(g - t.gamma, -0.5 * dt, 0.7 * dt); t.hdg += turn * dt;
      t.bank += (clamp(Math.atan(turn * t.speed / G), -1.45, 1.45) - t.bank) * Math.min(1, dt * 4);
      const c = Math.cos(t.gamma) * t.speed; t.vel = [Math.sin(t.hdg) * c, Math.sin(t.gamma) * t.speed, -Math.cos(t.hdg) * c];
    }
    for (let i = 0; i < 3; i++) t.pos[i] += t.vel[i] * dt;
    t.pos[1] = Math.max(t.pos[1], ground(t.pos[0], t.pos[2]) + 60);
    // left far behind: bring it round to the front again, too far away to be seen doing it
    const o = sub(t.pos, jet.pos), d = len(o), behind = dot(o, jet.vel) < 0;
    if (!(t.hunted && t.hunted.live) && (d > 9500 || (behind && d > (t.kind === 'balloon' ? 2200 : 5000)))) { const s = spot(jet, t.kind, 30); t.pos = s.p; t.prev = [...s.p]; t.vel = [0, 0, 0]; t.hdg = s.a + (rnd() - 0.5) * 2; }
  }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  function seek(dt, jet) {
    const L = h.lock; let best = null;
    seen -= dt; const look = seen <= 0; if (look) seen = 0.12;
    for (const t of h.targets) {
      if (!t.alive) continue;
      const o = sub(t.pos, jet.pos), d = len(o), ang = Math.acos(clamp(dot(o, jet.fb) / d, -1, 1)) / D2R;
      if (look) t.sight = clear(jet.pos, t.pos);
      if (d > HUNT.range || ang > HUNT.cone * (t === L.target ? 1.35 : 1) || !t.sight || (t.hunted && t.hunted.live)) continue;   // one missile each
      const cost = ang + d / 700 - (t === L.target ? 5 : 0);
      if (!best || cost < best.cost) best = { t, cost };
    }
    if (!best) { L.target = null; L.k = 0; L.locked = false; return; }
    if (best.t !== L.target) { L.target = best.t; L.k = 0; L.locked = false; }
    L.k = Math.min(1, L.k + dt / HUNT.lock[realism]);
    if (L.k >= 1 && !L.locked) { L.locked = true; say('locked'); }
  }

  const ease = () => Math.max(0.35, 1.07 - 0.07 * h.wave);          // later waves give less time back
  function bust(t, how, m) {
    t.alive = false; const K = HUNT.kinds[t.kind];
    h.mult = chainT > 0 ? Math.min(5, h.mult + 1) : 1; chainT = HUNT.chain;
    const long = m && m.from > 3500, pts = Math.round((K.points + (how === 'pop' ? 100 : 0) + (long ? 100 : 0)) * h.mult);
    h.score += pts; h.time += K.time * ease(); h.hits += m ? 1 : 0; t.kind === 'balloon' ? h.balloons++ : h.drones++;
    say('bust', { kind: t.kind, how, long, pts, mult: h.mult, time: Math.round(K.time * ease()), at: [...t.pos], vel: [...t.vel], seed: t.seed });
  }

  function fly(m, dt) {
    m.prev = [...m.pos]; m.t += dt;
    const lose = () => { if (m.target && m.target.hunted === m) m.target.hunted = null; m.target = null; };
    let v = len(m.vel); const u = m.vel.map(x => x / v);
    if (m.target && !m.target.alive) m.target = null;
    if (m.target && m.t > 0.25) {
      const R = sub(m.target.pos, m.pos), r2 = dot(R, R), Vr = sub(m.target.vel, m.vel), om = cross(R, Vr).map(x => x / r2), Vc = -dot(R, Vr) / Math.sqrt(r2);
      if (Vc < -50 && m.t > 1.5) lose();                              // it went past: gone for good
      else {
        let a = cross(om, u).map(x => x * HUNT.nav * Math.max(Vc, 150)); const al = len(a), max = HUNT.maxG * G * clamp(v / 500, 0.4, 1); if (al > max) a = a.map(x => x * max / al);
        for (let i = 0; i < 3; i++) m.vel[i] += a[i] * dt;
        const n = len(m.vel); for (let i = 0; i < 3; i++) m.vel[i] *= v / n;       // steering turns it, the motor and the air change its speed
      }
    }
    const dv = ((m.t > 0.15 && m.t < HUNT.burn ? HUNT.boost : 0) - HUNT.drag * v * v) * dt; m.motor = m.t > 0.15 && m.t < HUNT.burn;
    for (let i = 0; i < 3; i++) { m.vel[i] *= 1 + dv / v; m.pos[i] += m.vel[i] * dt; }
    for (const t of h.targets) {
      if (!t.alive) continue;
      const a = sub(m.prev, t.pos), b = sub(m.pos, m.prev), k = clamp(-dot(a, b) / dot(b, b), 0, 1);
      if (Math.hypot(a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k) < t.r) { m.live = false; bust(t, 'missile', m); return; }
    }
    const g = ground(m.pos[0], m.pos[2]);
    if (m.pos[1] <= g) { m.live = false; m.pos[1] = g; say('ground', { at: [...m.pos], sea: g <= 0 }); }
    else if (m.t > HUNT.life) { m.live = false; say('fizzle', { at: [...m.pos], vel: [...m.vel] }); }
  }

  return Object.assign(h, {
    start(jet, mode) {
      Object.assign(h, { targets: [], missiles: [], lock: { target: null, k: 0, locked: false }, wave: 0, time: HUNT.start, score: 0, mult: 1, ammo: HUNT.rails, reload: 0, shots: 0, hits: 0, drones: 0, balloons: 0, done: false, age: 0, chainK: 0 });
      realism = mode; chainT = 0; gap = 0; side = 1; ev = []; nextWave(jet); ev = [];
    },
    fire(jet) {
      if (h.done || h.time <= 0) return;
      if (h.ammo < 1) return say('empty');
      if (!h.lock.locked) return say('nolock');
      const t = h.lock.target; side = -side; h.ammo--; h.shots++; if (!h.reload) h.reload = HUNT.reload;
      const m = { id: ++id, pos: jet.pos.map((p, i) => p + jet.rb[i] * 2.8 * side - jet.ub[i] * 1.6), prev: null, vel: jet.vel.map((v, i) => v - jet.ub[i] * 6), target: t, t: 0, live: true, motor: false, from: len(sub(t.pos, jet.pos)) };
      m.prev = [...m.pos]; t.hunted = m; h.missiles.push(m); h.lock = { target: null, k: 0, locked: false }; say('fire', { m });
    },
    // jet: { pos, vel, fb (nose), ub (up), rb (right) } as arrays. Returns what happened in this step.
    step(dt, jet) {
      if (h.done) return [];
      h.age += dt; const had = h.time; h.time = Math.max(0, h.time - dt); if (had > 0 && h.time === 0) say('last');
      if (h.reload > 0 && (h.reload -= dt) <= 0) { h.ammo++; h.reload = h.ammo < HUNT.rails ? HUNT.reload : 0; say('reload'); }
      if (chainT > 0 && (chainT -= dt) <= 0) h.mult = 1; h.chainK = Math.max(0, chainT / HUNT.chain);
      for (const t of h.targets) {
        if (!t.alive) continue; moveTarget(t, dt, jet);
        if (h.time > 0 && len(sub(t.pos, jet.pos)) < (t.kind === 'balloon' ? 20 : 11)) bust(t, t.kind === 'balloon' ? 'pop' : 'bump');
      }
      for (const m of h.missiles) if (m.live) fly(m, dt);
      h.missiles = h.missiles.filter(m => m.live);
      if (h.time > 0) seek(dt, jet); else h.lock = { target: null, k: 0, locked: false };
      h.left = h.targets.reduce((n, t) => n + (t.alive ? 1 : 0), 0);
      if (!h.left && h.time > 0) { if (gap <= 0) { gap = 1.6; const b = Math.max(6, 22 - h.wave * 2), pts = 100 * h.wave; h.time += b; h.score += pts; say('cleared', { n: h.wave, time: b, pts }); } else if ((gap -= dt) <= 0) nextWave(jet); }
      if (h.time === 0 && !h.missiles.length) { h.done = true; say('over'); }
      const out = ev; ev = []; return out;
    },
  });
}
