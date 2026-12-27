// Loud Bird — every number worth tuning. Lengths are metres, times are seconds, voice runs from 0 (silent) to 1 (your loudest).
export const VOICE = { walk: 0.25, jump: 0.6 };
export const MOVE = {
  walk: 2.5, trot: 3.5, air: 3.7, drift: 1.2, accel: 16,          // speed when humming, nearly shouting, voiced in the air, silent in the air
  g: 20, low: 5.6, high: 9.3, push: 0.2,                            // gravity, softest and loudest jump, s in which getting louder still adds height
  glide: 1.5, sink: 1.15, rest: 0.1, hang: 0.16,                                // s of flapping per jump, sinking speed while flapping, s on the ground before the next jump, s of silence between syllables that still counts as singing
};
export const WATER = -3.1, R = 0.4;                                // sea level, how big the bird is when it bumps into things
export const CAT = { zone: 1.7, loud: 0.58, wake: 0.32 };          // m either side, voice that disturbs it, s of that before it wakes
export const HEARTS = 3, PENALTY = 3;

// A course in letters: i island(width) · g gap · r rope bridge · l lift(width) · ^ step up or down before the next piece
// On an island, at metres from its left edge: b burr to jump · h burr hanging high (stay low) · s burr that bobs up and down · c sleeping cat · m bouncy mushroom
export const LEVELS = [
  { name: 'First words', tip: 'Hum or talk to walk. Get louder to jump.', w: 'i8 g1 i6 g1.3 i6 g1.5 ^0.3 i6 g1.5 i7 g1.7 ^-0.3 i7 g1.5 i9' },
  { name: 'Prickly path', tip: 'Jump over the prickly burrs.', w: 'i7 g1.3 i7b3.5 g1.5 ^0.3 i6 g1.6 i8b4 g1.4 ^-0.4 i5 g1.7 i8b4 g1.6 i8' },
  { name: 'Hold that note', tip: 'Shout, then hold the note to flap across.', w: 'i7 g2.4 i6 g3 ^-0.3 i6 g3.6 i7b3.6 g3.8 ^0.2 i6 g4.2 ^-0.4 i6 g3.4 i8' },
  { name: 'Shh!', tip: 'Cats are asleep. Only soft sounds near them.', w: 'i7 g1.5 i8c4 g1.6 ^0.4 i6b3 g2.2 i9c4.5 g1.8 ^-0.4 i6 g2.8 i9c4.5 g1.6 i8' },
  { name: 'Rope bridge', tip: 'Bridges fall apart behind you. Keep talking!', w: 'i7 r5 i5 g1.8 i6b3 r6.5 ^0.0 i4 g2.6 ^0.4 i5 r5.5 i6b3 g2 i5 r8 i8' },
  { name: 'Wait for it', tip: 'Go quiet and wait until the burr swings up.', w: 'i9s5 g1.6 i8s4.5 g2 ^0.3 i6b3 g1.8 i10s3.5s7.5 g2.8 ^-0.3 i9s5 r5 i8' },
  { name: 'Bounce', tip: 'Mushrooms throw you high. Steer with your voice.', w: 'i7m5 ^2.1 g1.6 i6 ^-1.2 g2 i6b3 g1.8 i7m5 g3.6 ^1.6 i7 ^-1.4 g2.4 i7c4 g1.6 i6m4.4 ^2 g1.8 i8' },
  { name: 'Going up', tip: 'Stay silent on a lift, then jump at the right height.', w: 'i7 g1.2 l2.6 g1.2 ^0.7 i6b3 g1.4 l2.6 g1.4 ^0.3 i8s4.5 g2.6 ^-0.9 i6 g1.3 l2.4 g1.2 l2.4 g1.3 ^0.6 i8' },
  { name: 'Low ceiling', tip: 'Burrs above and below. Small jumps, soft voice.', w: 'i9h3.5h5.2 g1.6 i10b3.2h6.8 g2 ^0.3 i9c4.5 g3.4 i9s4.2b7 r5.5 i8h3h4.6h6.2 g2.2 i8' },
  { name: 'Grand tour', tip: 'Everything you know. Sing!', w: 'i8b4 g3.2 ^0.4 i9c4.5 g1.8 i9s4.6 r7 i6b3 g4 ^-0.4 i7m5 ^1.8 g2 i7h3.6 ^-1.2 g2.2 l2.6 g1.6 ^0.4 i9c4.5 g3.6 i10' },
];

// Colours for Pip: back, belly, tuft and wing tips, beak. Unlocked by stars.
export const COATS = [
  { name: 'Lagoon', stars: 0, back: '#17a6ad', belly: '#fff1d2', tip: '#ff5b7f', beak: '#ffa62b' },
  { name: 'Mango', stars: 5, back: '#ff9d1e', belly: '#fff3c9', tip: '#e2447a', beak: '#d9542b' },
  { name: 'Berry', stars: 10, back: '#b44ad0', belly: '#ffe3f2', tip: '#ffd23c', beak: '#ff9a3c' },
  { name: 'Snow', stars: 15, back: '#eef4fa', belly: '#ffffff', tip: '#49b8f2', beak: '#ffb02e' },
  { name: 'Midnight', stars: 21, back: '#27336f', belly: '#aebcff', tip: '#53f0c5', beak: '#ffcf4d' },
  { name: 'Golden', stars: 28, back: '#f3bd2f', belly: '#fff8dc', tip: '#ffffff', beak: '#e8662a' },
];
