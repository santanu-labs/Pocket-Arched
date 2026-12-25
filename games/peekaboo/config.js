// Peekaboo Safari — who comes through the door, and every number worth tuning.
// Units: roughly 40 cm. The player stays at the origin with their eyes at y = 0.
export const FLOOR = -2.5;
export const DOOR_DIST = 6.2;
export const DOORS = [
  { id: 'porch', name: 'Garden', world: 0, icon: 'sparrow' },
  { id: 'lake', name: 'Lake', world: 1, icon: 'frog' },
  { id: 'forest', name: 'Forest', world: 2, icon: 'fox' },
  { id: 'night', name: 'Night', world: 3, icon: 'owl' },
];
// act = how it behaves (see actors.js), door = home door, x = score multiplier, tip = shown in the album
export const ANIMALS = {
  sparrow:    { name: 'Sparrow', act: 'perch', door: 0, x: 1, tip: 'Sings from a branch. Catch it with its beak up.' },
  butterfly:  { name: 'Butterfly', act: 'flutter', door: 0, x: 1.2, tip: 'Hold very still and it comes to you.' },
  robin:      { name: 'Robin', act: 'perch', door: 0, x: 1.2, tip: 'Dances when it thinks nobody is looking.' },
  squirrel:   { name: 'Squirrel', act: 'peek', door: 0, x: 1.5, tip: 'Peeks, ducks, then pops up somewhere else.' },
  duck:       { name: 'Duck', act: 'splash', door: 1, x: 1, tip: 'Finds a puddle and flaps in it.' },
  frog:       { name: 'Frog', act: 'hop', door: 1, x: 1.2, tip: 'Hops to a beat. Snap it in mid-air.' },
  dragonfly:  { name: 'Dragonfly', act: 'flutter', door: 1, x: 1.5, tip: 'Darts about, but likes a calm hand.' },
  kingfisher: { name: 'Kingfisher', act: 'perch', door: 1, x: 2, tip: 'Never sits for long.' },
  hedgehog:   { name: 'Hedgehog', act: 'snooze', door: 2, x: 1, tip: 'Sleeps behind things. Wait for the yawn.' },
  rabbit:     { name: 'Rabbit', act: 'shy', door: 2, x: 1.2, tip: 'Bolts if you turn too fast.' },
  fox:        { name: 'Fox', act: 'sneak', door: 2, x: 2, tip: 'Creeps up behind you. Listen for its steps.' },
  deer:       { name: 'Fawn', act: 'shy', door: 2, x: 2.2, tip: 'Comes closer when you hold still.' },
  moth:       { name: 'Moon moth', act: 'flutter', door: 3, x: 1.2, tip: 'Hold very still and it comes to you.' },
  bat:        { name: 'Bat', act: 'hang', door: 3, x: 1.5, tip: 'Look up. It sleeps upside down.' },
  owl:        { name: 'Owl', act: 'perch', door: 3, x: 1.8, tip: 'Watches you all the time.' },
  dragon:     { name: 'Baby dragon', act: 'legend', door: -1, x: 5, tip: 'Only shows itself to good photographers.' },
};
export const MODES = {
  little: { name: 'Little Explorer', note: 'No timer, big arrows, animals wait for you', time: 0, goal: 8, crowd: 2, stay: 1e9, arrows: 2.5, shy: false },
  ranger: { name: 'Ranger', note: 'Two minutes, quick animals, three-star photos', time: 120, crowd: 4, stay: 11, arrows: 12, shy: true },
  family: { name: 'Family', note: 'One minute each, then pass the phone', time: 60, crowd: 4, stay: 13, arrows: 8, shy: true },
};
export const SCORE = [0, 100, 220, 400];     // for 1, 2 and 3 stars
export const PAIR = 150;                      // two animals in one photo
export const DRAGON = { score: 2500, left: 45, chance: 0.6, kinds: 6 };
