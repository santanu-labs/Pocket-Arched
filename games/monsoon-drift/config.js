// Monsoon Drift — every number worth tuning. Metres, seconds, radians.
export const CAR = {
  top: 57, accel: 15.5, boostTop: 73, boostAccel: 24, brake: 26,       // m/s, m/s²
  grip: 13.5, aero: 0.13, yaw: 2.1,                                    // cornering m/s², extra per m/s, tightest turn rad/s
  drift: { grip: 1.5, min: 13, slip: 0.34, more: 0.30, scrub: 2.6, fill: 0.72 },   // how much tighter a drift turns, slowest drift, body angle, speed lost, boost earned
  burn: 0.36, kick: 5, half: [0.98, 2.2], barrier: 1.7,                // boost used per s, m/s from letting go of a long drift, half width and length, barrier beyond the road's edge
};
// how the player's wheel answers: how fast it turns, how fast the car follows, how tightly it bends, thumb travel in px, tilt for full lock in rad
export const FEELS = { calm: { wheel: 7.5, follow: 9, turn: 1, thumb: 62, tilt: 0.52 }, quick: { wheel: 16, follow: 16, turn: 1.28, thumb: 44, tilt: 0.36 }, sharp: { wheel: 26, follow: 22, turn: 1.5, thumb: 34, tilt: 0.27 } };
export const LEVELS = { easy: { name: 'Easy', skill: 0.8, assist: 0.7, cushion: 2.6, band: 1.6 }, normal: { name: 'Normal', skill: 0.9, assist: 0.4, cushion: 1.7, band: 1.0 }, hard: { name: 'Hard', skill: 0.945, assist: 0.15, cushion: 0.8, band: 0.45 } };
export const RACE = { laps: 2, rivals: 5, trialLaps: 1 };
export const SKIES = {
  golden: { name: 'Golden hour', sun: [-0.62, 0.36, 0.70], light: [3.9, 2.6, 1.5], sky: [0.24, 0.40, 0.74], low: [0.80, 0.52, 0.33], ground: [0.27, 0.22, 0.17], fog: 0.0011, wet: 0.55, rain: 0, cloud: 0.48 },
  clear: { name: 'After the rain', sun: [-0.45, 0.66, 0.60], light: [3.6, 3.2, 2.55], sky: [0.22, 0.46, 0.92], low: [0.62, 0.74, 0.86], ground: [0.30, 0.29, 0.24], fog: 0.0011, wet: 0.72, rain: 0, cloud: 0.40 },
  monsoon: { name: 'Monsoon', sun: [-0.5, 0.55, 0.66], light: [1.55, 1.5, 1.42], sky: [0.42, 0.50, 0.58], low: [0.66, 0.70, 0.72], ground: [0.24, 0.25, 0.23], fog: 0.0034, wet: 1, rain: 1, cloud: 0.80 },
};
// paint, flake, trim · unlocked by trophies
export const PAINTS = [
  { name: 'Marigold', need: 0, base: '#e8730c', deep: '#7a1d02', flake: '#ffd36b', trim: '#14161a' },
  { name: 'Peacock', need: 1, base: '#0a6f8c', deep: '#062b5c', flake: '#4bf0d8', trim: '#14161a' },
  { name: 'Jamun', need: 4, base: '#5a189a', deep: '#1d0547', flake: '#e08bff', trim: '#101014' },
  { name: 'Tea leaf', need: 8, base: '#2f7d32', deep: '#07301c', flake: '#d8ff7a', trim: '#17130d' },
  { name: 'Pearl', need: 14, base: '#dfe6ea', deep: '#8fa4b8', flake: '#ffffff', trim: '#1a1d22' },
  { name: 'Chilli', need: 22, base: '#c4121c', deep: '#470207', flake: '#ff9a5c', trim: '#0e0e10' },
];
export const RIVALS = [['Arjun', 1], ['Meera', 2], ['Kabir', 4], ['Tara', 5], ['Dev', 3], ['Isha', 0]];
