// Air Strings — sounds, moods, tunes and looks. Notes are MIDI numbers; 60 is middle C, which is also Sa.
export const SA = 60, MAX = 8;
export const SOUNDS = [
  { id: 'sitar', name: 'Sitar', note: 'Buzzing and golden' }, { id: 'santoor', name: 'Santoor', note: 'A hundred little hammers' }, { id: 'veena', name: 'Veena', note: 'Deep and singing' },
  { id: 'harp', name: 'Harp', note: 'Soft and round' }, { id: 'guitar', name: 'Guitar', note: 'Warm, twelve strings' }, { id: 'bells', name: 'Moon bells', note: 'Glass and moonlight' },
];
export const MOODS = [
  { id: 'bhoopali', name: 'Bhoopali', note: 'Bright and simple', scale: [0, 2, 4, 7, 9] }, { id: 'yaman', name: 'Yaman', note: 'Evening lamps', scale: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'malkauns', name: 'Malkauns', note: 'Deep night', scale: [0, 3, 5, 8, 10] }, { id: 'megh', name: 'Megh', note: 'Rain clouds', scale: [0, 2, 5, 7, 10] }, { id: 'kafi', name: 'Kafi', note: 'Folk and playful', scale: [0, 2, 3, 5, 7, 9, 10] },
];
// colours along the strings, low to high; `need` is stars
export const LIGHTS = [
  { name: 'Marigold', need: 0, c: ['#ff7a1f', '#ffb52e', '#ffe27a'] }, { name: 'Peacock', need: 3, c: ['#1f6bff', '#17c9b8', '#b6f36a'] }, { name: 'Rose', need: 7, c: ['#ff3d7f', '#ff8fb8', '#ffe0ec'] },
  { name: 'Moon', need: 11, c: ['#6f8cff', '#b9cbff', '#ffffff'] }, { name: 'Festival', need: 16, c: ['#ff4d5e', '#ffd23f', '#3fd8ff'] }, { name: 'Fireflies', need: 21, c: ['#3fbf5a', '#b8ff4d', '#fff7a0'] },
];
// a note is a letter, ' or , for the octave up or down, # for sharp, then its length in beats (1 if left out)
export const TUNES = [
  { id: 'twinkle', name: 'Twinkle, Twinkle', by: 'French tune, 1761', bpm: 96, notes: 'C C G G A A G2 F F E E D D C2 G G F F E E D2 G G F F E E D2 C C G G A A G2 F F E E D D C2' },
  { id: 'frere', name: 'Frère Jacques', by: 'Old French round', bpm: 100, notes: 'C D E C C D E C E F G2 E F G2 G.5 A.5 G.5 F.5 E C G.5 A.5 G.5 F.5 E C C G, C2 C G, C2' },
  { id: 'lamps', name: 'Evening Lamps', by: 'Made for this game, in raga Yaman', bpm: 76, raga: 'yaman', notes: "B, D E2 F# E D2 E F# G2 A G F#2 E F# G A B2 A G F#2 E D E F# E2 D E D B, D2 C4" },
  { id: 'ode', name: 'Ode to Joy', by: 'Beethoven, 1824', bpm: 112, notes: 'E E F G G F E D C C D E E1.5 D.5 D2 E E F G G F E D C C D E D1.5 C.5 C2 D D E C D E.5 F.5 E C D E.5 F.5 E D C D G,2 E E F G G F E D C C D E D1.5 C.5 C2' },
  { id: 'jingle', name: 'Jingle Bells', by: 'James Pierpont, 1857', bpm: 132, notes: 'E E E2 E E E2 E G C1.5 D.5 E4 F F F1.5 F.5 F E E E.5 E.5 E D D E D2 G2 E E E2 E E E2 E G C1.5 D.5 E4 F F F1.5 F.5 F E E E.5 E.5 G G F D C4' },
  { id: 'birthday', name: 'Happy Birthday', by: 'Hill sisters, 1893', bpm: 92, notes: 'G,.75 G,.25 A, G, C B,2 G,.75 G,.25 A, G, D C2 G,.75 G,.25 G E C B, A,2 F.75 F.25 E C D C3' },
  { id: 'rain', name: 'Rain Swing', by: 'Made for this game, in raga Megh', bpm: 108, raga: 'megh', notes: "D F G A# G F D2 F G A# C' A# G F2 G A#.5 C'.5 D' C' A# G F D F.5 G.5 F D C D4" },
  { id: 'auld', name: 'Auld Lang Syne', by: 'Scottish, for New Year', bpm: 88, notes: "G, C1.5 C.5 C E D1.5 C.5 D E C1.5 C.5 E G A3 A G1.5 E.5 E C D1.5 C.5 D E C1.5 A,.5 A, G, C3 A G1.5 E.5 E C D1.5 C.5 D A G1.5 E.5 E G A3 C' G1.5 E.5 E C D1.5 C.5 D E C1.5 A,.5 A, G, C3" },
  { id: 'grace', name: 'Amazing Grace', by: 'American hymn tune, 1829', bpm: 84, notes: 'G, C2 E.5 C.5 E2 D C2 A, G,2 G, C2 E.5 C.5 E2 D G5 E G2 E.5 C.5 E2 D C2 A, G,2 G, C2 E.5 C.5 E2 D C3' },
];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function parse(t) { let at = 0; return t.notes.split(/\s+/).map(w => { const m = w.match(/^([A-G])(#?)([',]*)([\d.]*)$/); if (!m) throw new Error(`note ${w}`); const n = { m: SA + STEP[m[1]] + (m[2] ? 1 : 0) + [...m[3]].reduce((a, c) => a + (c === "'" ? 12 : -12), 0), at, d: m[4] ? +m[4] : 1 }; at += n.d; return n; }); }
const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'ma', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
export const label = m => SARGAM[((m - SA) % 12 + 12) % 12];
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function seeded(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
