// Sky Ace — tuning. Aircraft numbers follow a light, single-engine 4th-generation fighter.

export const STEP = 1 / 120;          // physics step (s)

export const JET = {
  massEmpty: 9200,                    // kg
  fuelMax: 3200,                      // kg internal
  wingArea: 28,                       // m²
  span: 9.6,                          // m
  // lift: linear to 14°, then flattening to CLmax at the stall angle, falling after it
  clAlpha: 0.075,                     // per degree
  alphaBend: 14,                      // deg
  clMax: 1.65,
  alphaStall: 26,                     // deg
  // drag
  cd0: 0.020,
  waveDrag: 0.036,                    // peak transonic rise
  kInduced: 0.12,
  airbrakeCd: 0.07,
  // engine (sea level, static)
  thrustMil: 76000,                   // N
  thrustAB: 128000,                   // N
  idle: 0.06,                         // share of mil thrust at idle
  fuelMil: 0.95,                      // kg/s at full mil
  fuelAB: 4.2,                        // kg/s at full afterburner
  // handling
  rollRateMax: 240,                   // deg/s
  pitchLag: 0.16,                     // s, AoA response
  alphaRate: 32,                      // deg/s, fastest AoA change
  gMax: 9, gMin: -3,
  betaMax: 7,                         // deg sideslip at full rudder
};

// How much the computer helps. "Pilot" is the default.
//   pitchLaw 'g': the stick asks for G and the fly-by-wire holds it inside gMax (like an F-16).
//   pitchLaw 'alpha': the stick moves the angle of attack directly, so G grows with airspeed
//   and nothing stops you over-stressing the airframe.
//   body: the pilot's G tolerance (G-stress builds above `from` G); null = no physiology.
//   structure: G where airframe damage starts and where it breaks; null = protected.
//   gcas: Auto-GCAS rolls level and pulls up if the pilot passes out heading for the ground.
export const REALISM = {
  arcade: {
    label: 'Arcade', note: 'Wings level themselves. No stalls, no blackouts.',
    alphaLimit: 20, gMax: 7.5, pitchLaw: 'g', rollMode: 'attitude', pitchNeutral: 'level',
    stall: false, body: null, structure: null, gcas: true, fuel: false, buffet: 0.3,
  },
  pilot: {
    label: 'Pilot', note: 'Real handling with a safety net: a 9 G and AoA limiter, and Auto-GCAS flies you clear if you pass out.',
    alphaLimit: 25, gMax: 9, pitchLaw: 'g', rollMode: 'rate', pitchNeutral: 'path',
    stall: false, body: { from: 5.5, rate: 0.009 }, structure: null, gcas: true, fuel: false, buffet: 0.7,
  },
  ace: {
    label: 'Ace', note: 'No limiter: pull too hard and you black out, pass out or break the jet. Stalls, wing drop, limited fuel.',
    alphaLimit: 40, gMax: null, pitchLaw: 'alpha', rollMode: 'rate', pitchNeutral: 'oneG',
    stall: true, body: { from: 5, rate: 0.011 }, structure: { limit: 9, damage: 10.5, ultimate: 13.5 }, gcas: false, fuel: true, buffet: 1,
  },
};

// Vision under G: grey from 0.3, tunnel from 0.6, black at BLACKOUT (still conscious, vision gone);
// keep pulling until G_LOC and the pilot passes out for GLOC_TIME s, then takes RECOVER_TIME s to come back.
export const BODY = { blackout: 1.0, gloc: 1.35, glocTime: 8, recoverTime: 5 };

export const START = { x: 0, y: 1500, z: 0, heading: 0, speed: 230, throttle: 0.72 };

export const SUN = { elevation: 17, azimuth: 218 };   // degrees; azimuth from north, clockwise

export const KT = 1.943844;   // m/s → knots
export const FT = 3.28084;    // m → feet
