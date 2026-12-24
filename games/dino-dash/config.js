// Dino Dash — tuning, biomes and skins. Everything visual is drawn in code; this file is the data.

export const T = {
  STEP: 1 / 120,          // fixed physics step
  GRAVITY: 2500,          // units / s²
  JUMP_V: 720,            // take-off speed
  HOLD_GRAVITY: 0.5,      // gravity factor while the jump is held on the way up
  HOLD_MAX: 0.2,          // seconds the hold can lift
  FASTFALL: 3.2,          // gravity factor when ducking in the air
  COYOTE: 0.09,           // seconds you can still jump after leaving the ground
  BUFFER: 0.13,           // seconds a too-early jump press is remembered
  SPEED_START: 380,
  SPEED_MAX: 1060,
  SPEED_TAU: 100,         // seconds to reach ~63% of the way to max
  DINO_X: 110,            // dino position from the left edge of the view
  SCORE_RATE: 0.025,      // points per unit of distance
  MILESTONE: 500,
  NEAR_GROUND: 15,        // clearance for a near miss over a ground obstacle
  NEAR_AIR: 9,            // clearance for a near miss past a flyer
  COMBO_TIME: 7,          // seconds a combo lasts without another near miss
  COMBO_MAX: 5,
  VIEW_W: 720,            // the narrowest view in world units (keeps difficulty fair on phones)
  VIEW_W_PORTRAIT: 600,   // phones held upright zoom in a little; the world runs slower to match
  VIEW_H: 330,
};

// Score at which each biome starts. After the last one the cycle repeats.
export const BIOME_START = 600;
export const BIOME_LEN = 900;

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pal = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' && v[0] === '#' ? hex(v) : v]));

export const BIOMES = [
  {
    id: 'badlands', name: 'Sunbaked Badlands',
    c: pal({
      skyTop: '#5fb3dc', skyMid: '#a9d8ea', skyBot: '#f7e6c2', haze: '#f1d9b0',
      far: '#d9a57c', mid: '#c27f4c', near: '#d7a066', cap: '#ffffff',
      groundTop: '#e8bf84', ground: '#d39c5c', groundDeep: '#9c6535', line: '#8a5a2b', detail: '#b37b45', detail2: '#f3d6a3',
      ambient: '#ffffff', sun: '#fff4cf', sunGlow: '#ffe3a0',
    }),
    sun: { kind: 'sun', x: 0.78, y: 0.22, r: 30 }, stars: 0, aurora: 0, clouds: 0.9,
    shapes: { far: ['mesa', 125], mid: ['mesa', 80], near: ['dunes', 26] },
    weather: 'sand', ground: ['cactus', 'cactus', 'cactus', 'rock'], flyer: '#9a5a3c', boulders: true,
  },
  {
    id: 'jungle', name: 'Fern Jungle at Dusk',
    c: pal({
      skyTop: '#2c4a72', skyMid: '#e98b5a', skyBot: '#ffd59a', haze: '#f6b27a',
      far: '#7a7f95', mid: '#2f5a3b', near: '#1d3b25', cap: '#ffffff',
      groundTop: '#78953e', ground: '#4d6a2c', groundDeep: '#2a3d1a', line: '#2c4219', detail: '#3a5522', detail2: '#a9c25e',
      ambient: '#fff0dc', sun: '#ffd27a', sunGlow: '#ff9a52',
    }),
    sun: { kind: 'sun', x: 0.7, y: 0.66, r: 40 }, stars: 0.15, aurora: 0, clouds: 0.6,
    shapes: { far: ['peaks', 140], mid: ['canopy', 100], near: ['bushes', 42] },
    weather: 'pollen', ground: ['stump', 'stump', 'log', 'rock'], flyer: '#3f6f5f', boulders: false,
  },
  {
    id: 'tundra', name: 'Frost Tundra',
    c: pal({
      skyTop: '#060d24', skyMid: '#14284d', skyBot: '#33547e', haze: '#3d5f88',
      far: '#3c5577', mid: '#273a58', near: '#cfdcea', cap: '#eaf3ff',
      groundTop: '#f2f7fc', ground: '#d7e3ef', groundDeep: '#8ea6bf', line: '#7e95ad', detail: '#b4c6d8', detail2: '#ffffff',
      ambient: '#a9b8d8', sun: '#f4f1e6', sunGlow: '#9fc4ff',
    }),
    sun: { kind: 'moon', x: 0.22, y: 0.2, r: 24 }, stars: 1, aurora: 1, clouds: 0,
    shapes: { far: ['peaks', 165], mid: ['peaks', 92], near: ['banks', 30] },
    weather: 'snow', ground: ['spikes', 'spikes', 'rock'], flyer: '#8d9aae', boulders: false,
  },
  {
    id: 'volcano', name: 'Ember Volcano',
    c: pal({
      skyTop: '#12070b', skyMid: '#3a1012', skyBot: '#8a2c16', haze: '#6e2416',
      far: '#2c1417', mid: '#3b1b17', near: '#200f0d', cap: '#ffffff',
      groundTop: '#5a3f36', ground: '#3a2722', groundDeep: '#1c1210', line: '#140b09', detail: '#2a1a16', detail2: '#ff7a2e',
      ambient: '#e8a08e', sun: '#ff9b6a', sunGlow: '#ff4e1f',
    }),
    sun: { kind: 'moon', x: 0.84, y: 0.18, r: 20 }, stars: 0.35, aurora: 0, clouds: 0,
    shapes: { far: ['volcano', 175], mid: ['hills', 72], near: ['jagged', 34] },
    weather: 'embers', ground: ['lavarock', 'spikes', 'lavarock'], flyer: '#6b2a22', boulders: true,
  },
];

// Skins unlock by lifetime amber collected; nothing is ever spent.
export const SKINS = [
  { id: 'moss', name: 'Moss', need: 0, base: '#5c8f3e', belly: '#d2df98', stripe: '#3c6a2a', eye: '#f7d14a' },
  { id: 'ember', name: 'Ember', need: 20, base: '#c9562c', belly: '#f6c896', stripe: '#8c2e16', eye: '#ffe27a' },
  { id: 'glacier', name: 'Glacier', need: 60, base: '#4f97c2', belly: '#e2f3fb', stripe: '#2f6489', eye: '#b8f0ff' },
  { id: 'dusk', name: 'Dusk', need: 150, base: '#6e4fa3', belly: '#e6caf2', stripe: '#46306f', eye: '#ffd36b' },
  { id: 'obsidian', name: 'Obsidian', need: 300, base: '#2b2a31', belly: '#8f8676', stripe: '#d6a43a', eye: '#ff8a3d' },
  { id: 'aurum', name: 'Aurum', need: 600, base: '#d6a221', belly: '#fff0c0', stripe: '#9a6b0c', eye: '#5a2a00' },
];

export const rgb = (c, a = 1) => a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (c, k) => k >= 0 ? mix(c, [255, 255, 255], k) : mix(c, [0, 0, 0], -k);
export { hex };
