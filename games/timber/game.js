// Timber — the rules. No drawing here, so it can be tested on its own and saved as plain JSON.
import { N, SHAPES, HARD_AT, HARD_MAX, SCORE, SPECIES, FRIEND_CHANCE, MAX_ASLEEP, worldFor } from './config.js';

const NAMES = Object.keys(SHAPES);

export function rotated(cells, rot) {
  let c = cells;
  for (let i = 0; i < (rot & 3); i++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
  return c.map(([x, y]) => [x - mx, y - my]);           // same order as the shape, so a sleeper keeps its block
}
export const cellsOf = (p, rot = p.rot) => rotated(SHAPES[p.shape].c, rot);
export const sizeOf = cells => [1 + Math.max(...cells.map(c => c[0])), 1 + Math.max(...cells.map(c => c[1]))];

export class Game {
  constructor(saved, random = Math.random) {
    this.rnd = random;
    if (saved) Object.assign(this, structuredClone(saved));
    else {
      Object.assign(this, { v: 1, board: Array(N * N).fill(null), tray: [null, null, null], score: 0, streak: 0, dry: 0, moves: 0, lines: 0, bestStreak: 0, friends: [], over: false });
      this.deal();
    }
  }
  toJSON() { const { rnd, ...s } = this; return s; }

  fits(cells, c, r) {
    for (const [x, y] of cells) {
      const cx = c + x, cy = r + y;
      if (cx < 0 || cy < 0 || cx >= N || cy >= N || this.board[cy * N + cx]) return false;
    }
    return true;
  }
  // the first place a piece fits, in any rotation (its current one first)
  findSpot(p) {
    for (let k = 0; k < 4; k++) {
      const rot = (p.rot + k) & 3, cells = cellsOf(p, rot);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.fits(cells, c, r)) return { rot, c, r };
    }
    return null;
  }
  asleep() { return this.board.filter(b => b?.s).length + this.tray.filter(p => p?.s).length; }

  pick(list, weight) {
    let t = this.rnd() * list.reduce((a, x) => a + weight(x), 0);
    for (const x of list) if ((t -= weight(x)) <= 0) return x;
    return list[list.length - 1];
  }
  deal() {
    const hard = Math.min(HARD_MAX, this.score / HARD_AT);
    const draw = () => ({ shape: this.pick(NAMES, n => Math.max(0.35, SHAPES[n].w[0] + (SHAPES[n].w[1] - SHAPES[n].w[0]) * hard)), rot: Math.floor(this.rnd() * 4), w: 0, s: null, si: 0 });
    let set;
    for (let tries = 0; tries < 40; tries++) {
      set = [draw(), draw(), draw()];
      const big = set.filter(p => SHAPES[p.shape].c.length > 5).length;
      const same = set[0].shape === set[1].shape && set[1].shape === set[2].shape;
      const ok = set.filter(p => this.findSpot(p)).length;
      if (big < (hard > 1.2 ? 3 : 2) && !same && ok >= (tries < 15 && hard < 0.5 ? 3 : 1)) break;   // never deal a hand that can't be started, if there is one
    }
    const woods = [0, 1, 2, 3].sort(() => this.rnd() - 0.5);
    set.forEach((p, i) => { p.w = woods[i]; });
    if (this.moves > 2 && this.asleep() < MAX_ASLEEP && this.rnd() < FRIEND_CHANCE) {
      const world = worldFor(this.score);
      const who = Object.keys(SPECIES).filter(k => SPECIES[k].world === world && this.score >= SPECIES[k].from);
      const p = set[Math.floor(this.rnd() * 3)];
      p.s = this.pick(who, k => SPECIES[k].r);
      p.si = Math.floor(this.rnd() * SHAPES[p.shape].c.length);
    }
    this.tray = set;
  }

  // what placing these cells would complete: the lines and every board index in them
  linesFor(cells, c, r) {
    const now = new Set(cells.map(([x, y]) => (r + y) * N + c + x));
    const full = i => this.board[i] || now.has(i);
    const lines = [], hit = new Set();
    const test = (kind, k, idx) => { if (idx.every(full)) { lines.push({ kind, k }); idx.forEach(i => hit.add(i)); } };
    const span = [...Array(N).keys()];
    for (let k = 0; k < N; k++) {
      test('row', k, span.map(j => k * N + j));
      test('col', k, span.map(j => j * N + k));
      const bx = (k % 3) * 3, by = Math.floor(k / 3) * 3;
      test('box', k, span.map(j => (by + Math.floor(j / 3)) * N + bx + (j % 3)));
    }
    return { lines, hit: [...hit] };
  }

  turn(i) { const p = this.tray[i]; if (p && !this.over) p.rot = (p.rot + 1) & 3; return p; }

  place(i, c, r) {
    const p = this.tray[i];
    if (!p || this.over) return null;
    const cells = cellsOf(p);
    if (!this.fits(cells, c, r)) return null;
    const before = worldFor(this.score);
    const { lines, hit } = this.linesFor(cells, c, r);
    const placed = cells.map(([x, y], k) => {
      const at = (r + y) * N + c + x;
      this.board[at] = { w: p.w, s: p.s && p.si === k ? p.s : null };
      return at;
    });
    this.tray[i] = null; this.moves++;
    let points = cells.length;
    const freed = [];
    let sweep = false, mult = 1;
    if (lines.length) {
      this.streak++; this.dry = 0; this.lines += lines.length;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      mult = Math.min(SCORE.maxStreak, this.streak);
      for (const at of hit) { if (this.board[at].s) freed.push({ at, s: this.board[at].s }); this.board[at] = null; }
      const n = lines.length;
      points += (SCORE.line * n + SCORE.extra * n * (n - 1) + SCORE.friend * freed.length) * mult;
      sweep = this.board.every(b => !b);
      if (sweep) points += SCORE.sweep;
      this.friends.push(...freed.map(f => f.s));
    } else if (++this.dry >= SCORE.keepStreak) this.streak = 0;
    this.score += points;
    let dealt = false;
    if (this.tray.every(t => !t)) { this.deal(); dealt = true; }
    this.over = !this.tray.some(t => t && this.findSpot(t));
    const world = worldFor(this.score);
    return { placed, lines, cleared: hit, freed, points, mult, streak: this.streak, sweep, dealt, over: this.over, world, worldChanged: world !== before };
  }
}
