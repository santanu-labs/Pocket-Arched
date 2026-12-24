// Timber — every tunable number in one place.
export const N = 9;                       // board is N x N, with 3x3 boxes
export const CELL_H = 0.6;                // block height, in cells

// Shapes as [x, y] cells, y pointing towards the player. `w` = [weight at the start, weight late in a game].
export const SHAPES = {
  dot:   { c: [[0, 0]], w: [3, 1.4] },
  duo:   { c: [[0, 0], [1, 0]], w: [5, 2.4] },
  diag2: { c: [[0, 0], [1, 1]], w: [1.5, 3] },
  tri:   { c: [[0, 0], [1, 0], [2, 0]], w: [7, 4.5] },
  bend:  { c: [[0, 0], [0, 1], [1, 1]], w: [7, 4.5] },
  diag3: { c: [[0, 0], [1, 1], [2, 2]], w: [0.6, 3] },
  bar4:  { c: [[0, 0], [1, 0], [2, 0], [3, 0]], w: [6, 5] },
  quad:  { c: [[0, 0], [1, 0], [0, 1], [1, 1]], w: [6, 5] },
  tee:   { c: [[0, 0], [1, 0], [2, 0], [1, 1]], w: [6, 5.5] },
  ell:   { c: [[0, 0], [0, 1], [0, 2], [1, 2]], w: [6, 5.5] },
  jay:   { c: [[1, 0], [1, 1], [1, 2], [0, 2]], w: [6, 5.5] },
  ess:   { c: [[1, 0], [2, 0], [0, 1], [1, 1]], w: [4, 5.5] },
  zed:   { c: [[0, 0], [1, 0], [1, 1], [2, 1]], w: [4, 5.5] },
  bar5:  { c: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], w: [2.5, 6] },
  vee:   { c: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], w: [2.5, 6] },
  pea:   { c: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], w: [2, 5] },
  cup:   { c: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], w: [1.5, 5.5] },
  tall:  { c: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], w: [1.5, 5.5] },
  plus:  { c: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], w: [0.8, 4.5] },
  stair: { c: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], w: [0.4, 4.5] },
  slab:  { c: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], w: [0.8, 4] },
  crate: { c: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], w: [0.4, 3] },
};
export const HARD_AT = 9000;              // score at which the late weights fully apply; it keeps climbing to HARD_MAX times that
export const HARD_MAX = 1.8;

export const SCORE = { line: 18, extra: 12, friend: 40, sweep: 300, keepStreak: 3, maxStreak: 5 };

// The scenes, and the score at which each arrives. After the last one the day starts again, every `cycle` points.
export const WORLDS = [
  { id: 'porch', name: 'Cabin porch', when: 'Morning', at: 0 },
  { id: 'lake', name: 'Lakeside dock', when: 'Midday', at: 1200 },
  { id: 'forest', name: 'Autumn forest', when: 'Sunset', at: 3200 },
  { id: 'night', name: 'Lantern night', when: 'Night', at: 6000 },
];
export const CYCLE = 5000;
export function worldFor(score) {
  let i = 0;
  while (i + 1 < WORLDS.length && score >= WORLDS[i + 1].at) i++;
  const last = WORLDS[WORLDS.length - 1].at;
  return score < last + CYCLE ? i : Math.floor((score - last) / CYCLE - 1) % WORLDS.length;
}

// Who can be asleep in a block. `r` = how often it turns up in its scene, `from` = score within reach.
export const SPECIES = {
  sparrow:    { name: 'Sparrow', world: 0, kind: 'bird', r: 10, from: 0 },
  butterfly:  { name: 'Butterfly', world: 0, kind: 'insect', r: 8, from: 0 },
  robin:      { name: 'Robin', world: 0, kind: 'bird', r: 6, from: 150 },
  squirrel:   { name: 'Squirrel', world: 0, kind: 'ground', r: 3.5, from: 400 },
  duck:       { name: 'Duck', world: 1, kind: 'bird', r: 10, from: 0 },
  frog:       { name: 'Frog', world: 1, kind: 'ground', r: 9, from: 0 },
  dragonfly:  { name: 'Dragonfly', world: 1, kind: 'insect', r: 6, from: 0 },
  kingfisher: { name: 'Kingfisher', world: 1, kind: 'bird', r: 3, from: 1700 },
  hedgehog:   { name: 'Hedgehog', world: 2, kind: 'ground', r: 10, from: 0 },
  rabbit:     { name: 'Rabbit', world: 2, kind: 'ground', r: 9, from: 0 },
  fox:        { name: 'Fox', world: 2, kind: 'ground', r: 4, from: 3800 },
  deer:       { name: 'Fawn', world: 2, kind: 'ground', r: 2.2, from: 4400 },
  moth:       { name: 'Moon moth', world: 3, kind: 'insect', r: 9, from: 0 },
  bat:        { name: 'Bat', world: 3, kind: 'bird', r: 8, from: 0 },
  owl:        { name: 'Owl', world: 3, kind: 'bird', r: 3.5, from: 6600 },
};
export const FRIEND_CHANCE = 0.42;        // per new set of three
export const MAX_ASLEEP = 3;
export const MAX_SETTLED = 6;

// Wood sets: four woods each. light/dark grain colours, ring density, waviness, gloss.
export const WOOD_SETS = [
  { id: 'classic', name: 'Workshop', note: 'Oak, walnut, cherry, maple', need: 0, woods: [
    { l: '#d3a062', d: '#9c6630', f: 7, w: 1.0 }, { l: '#7f5233', d: '#472813', f: 8, w: 1.3 },
    { l: '#bd6a3f', d: '#84381d', f: 6, w: 0.9 }, { l: '#edd2a2', d: '#cfa468', f: 6, w: 0.7 }] },
  { id: 'grove', name: 'Bright grove', note: 'Pine, bamboo, cedar, birch', need: 8, woods: [
    { l: '#efcb85', d: '#cb9244', f: 5, w: 1.5 }, { l: '#cfc06c', d: '#97893b', f: 13, w: 0.15 },
    { l: '#cf7f55', d: '#96482a', f: 7, w: 1.0 }, { l: '#f3e6cf', d: '#d2ba94', f: 5, w: 0.8 }] },
  { id: 'drift', name: 'Driftwood', note: 'Bleached by salt and sun', need: 20, woods: [
    { l: '#c9c3b6', d: '#948c7e', f: 9, w: 1.6 }, { l: '#8d8a86', d: '#5c5955', f: 9, w: 1.4 },
    { l: '#b6a58d', d: '#82705a', f: 8, w: 1.7 }, { l: '#93a3a4', d: '#627374', f: 8, w: 1.4 }] },
  { id: 'ebony', name: 'Cabinet', note: 'Ebony, rosewood, olive, boxwood', need: 40, woods: [
    { l: '#46352b', d: '#1e140f', f: 9, w: 0.8 }, { l: '#863a2a', d: '#451611', f: 8, w: 1.4 },
    { l: '#b9a05e', d: '#6f5829', f: 8, w: 2.0 }, { l: '#eed596', d: '#cda95e', f: 6, w: 0.6 }] },
  { id: 'toy', name: 'Toy box', note: 'Painted blocks, worn with love', need: 70, woods: [
    { l: '#d2513f', d: '#a63526', f: 6, w: 0.9 }, { l: '#4a80bd', d: '#2f5e93', f: 6, w: 0.9 },
    { l: '#ecbb4a', d: '#c8922a', f: 6, w: 0.9 }, { l: '#5fa764', d: '#3f7f46', f: 6, w: 0.9 }] },
];
