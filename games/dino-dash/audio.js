// Dino Dash — every sound is synthesized with Web Audio; no files.
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
// one scale per biome (MIDI notes), and the bass pattern steps that play
const SCALES = [
  [45, 48, 50, 52, 55, 57, 60],      // badlands: A minor pentatonic
  [50, 53, 55, 57, 60, 62, 65],      // jungle: D dorian-ish
  [40, 43, 47, 50, 52, 55, 59],      // tundra: E minor
  [48, 49, 51, 53, 55, 56, 58],      // volcano: C phrygian
];
const BASS = [0, -1, -1, 2, -1, -1, 4, -1, 0, -1, 3, -1, 1, -1, 4, 2];

export function createAudio(settings) {
  let ac = null, master, sfx, music, delay, noise;
  let on = { sfx: settings.sfx !== false, music: settings.music !== false };
  let seq = null, step = 0, nextT = 0, tempo = 100, biome = 0, intensity = 0, playing = false;

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
      sfx = ac.createGain(); sfx.gain.value = on.sfx ? 0.55 : 0; sfx.connect(comp);
      music = ac.createGain(); music.gain.value = on.music ? 0.16 : 0; music.connect(comp);
      delay = ac.createDelay(1); delay.delayTime.value = 0.27;
      const fb = ac.createGain(); fb.gain.value = 0.28; const wet = ac.createGain(); wet.gain.value = 0.22;
      delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(music);
      const len = ac.sampleRate * 1.5; noise = ac.createBuffer(1, len, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }

  function tone({ type = 'sine', f0, f1 = f0, dur = 0.15, vol = 0.3, at = 0, attack = 0.004, dest = sfx, glide = 'exp' }) {
    if (!ac) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) glide === 'exp' ? o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur) : o.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss({ dur = 0.2, vol = 0.3, type = 'lowpass', f0 = 800, f1 = f0, q = 1, at = 0, dest = sfx }) {
    if (!ac) return;
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  const A = {
    unlock: ensure,
    get on() { return on; },
    set(kind, val) {
      on[kind] = val;
      if (!ac) return;
      const g = kind === 'sfx' ? sfx : music, v = kind === 'sfx' ? 0.55 : 0.16;
      g.gain.setTargetAtTime(val ? v : 0, ac.currentTime, 0.05);
    },
    jump() { tone({ type: 'triangle', f0: 330, f1: 720, dur: 0.13, vol: 0.22 }); hiss({ dur: 0.07, vol: 0.05, type: 'highpass', f0: 3000 }); },
    land(k) { hiss({ dur: 0.09 + k * 0.08, vol: 0.12 + k * 0.25, f0: 500, f1: 120 }); tone({ f0: 120, f1: 60, dur: 0.1, vol: 0.12 + k * 0.2 }); },
    gem(streak) { const f = NOTE(76 + Math.min(streak - 1, 7) * 2); tone({ f0: f, dur: 0.18, vol: 0.18 }); tone({ type: 'triangle', f0: f * 2, dur: 0.12, vol: 0.06, at: 0.02 }); },
    nearMiss(combo) { hiss({ dur: 0.28, vol: 0.22, type: 'bandpass', f0: 600, f1: 3200, q: 2 }); tone({ type: 'square', f0: NOTE(79 + combo * 2), dur: 0.1, vol: 0.05, at: 0.05 }); },
    milestone() { [72, 76, 79, 84].forEach((n, i) => tone({ type: 'square', f0: NOTE(n), dur: 0.12, vol: 0.07, at: i * 0.07 })); A.roar(0.12); },
    roar(at = 0) {
      if (!ac) return;
      const t = ac.currentTime + at, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.8);
      lfo.frequency.value = 28; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
      f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1400, t + 0.25); f.frequency.exponentialRampToValueAtTime(200, t + 0.85);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(f); f.connect(g); g.connect(sfx); o.start(t); lfo.start(t); o.stop(t + 0.95); lfo.stop(t + 0.95);
      hiss({ dur: 0.7, vol: 0.08, type: 'bandpass', f0: 500, f1: 260, q: 3, at });
    },
    die() { tone({ type: 'sawtooth', f0: 180, f1: 40, dur: 0.5, vol: 0.18 }); hiss({ dur: 0.35, vol: 0.3, f0: 1400, f1: 120 }); A.stopMusic(); },
    best() { [67, 71, 74, 79, 83].forEach((n, i) => tone({ type: 'triangle', f0: NOTE(n), dur: 0.22, vol: 0.12, at: i * 0.09 })); },
    click() { tone({ type: 'triangle', f0: 660, dur: 0.05, vol: 0.08 }); },

    // ---------- adaptive music ----------
    startMusic() {
      if (!ensure()) return;
      playing = true; step = 0; nextT = ac.currentTime + 0.1;
      if (!seq) seq = setInterval(schedule, 25);
    },
    stopMusic() { playing = false; },
    setIntensity(speedK, b) { tempo = 96 + speedK * 40; intensity = speedK; biome = b; },
  };

  function schedule() {
    if (!ac || !playing) return;
    const spb = 60 / tempo / 4;
    while (nextT < ac.currentTime + 0.12) {
      const s = step % 16, sc = SCALES[biome] || SCALES[0], at = Math.max(0, nextT - ac.currentTime);
      if (s % 8 === 0 || (intensity > 0.45 && s % 4 === 0)) tone({ f0: 130, f1: 42, dur: 0.16, vol: 0.5, at, dest: music });
      if (s % 4 === 2) hiss({ dur: 0.04, vol: 0.12, type: 'highpass', f0: 7000, at, dest: music });
      if (intensity > 0.25 && s % 2 === 1) hiss({ dur: 0.025, vol: 0.05, type: 'highpass', f0: 9000, at, dest: music });
      const bn = BASS[s];
      if (bn >= 0) tone({ type: 'triangle', f0: NOTE(sc[bn] - 12), dur: spb * 1.8, vol: 0.32, at, dest: music, attack: 0.01 });
      if (intensity > 0.15 && (s % 2 === 0)) {
        const n = sc[(s * 3 + (step >> 4)) % sc.length] + 12;
        const t0 = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
        o.type = 'square'; o.frequency.value = NOTE(n); f.type = 'lowpass'; f.frequency.value = 1200 + intensity * 1800;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + spb * 0.9);
        o.connect(f); f.connect(g); g.connect(music); g.connect(delay); o.start(t0); o.stop(t0 + spb);
      }
      nextT += spb; step++;
    }
  }
  return A;
}
