// Timber — every sound made with Web Audio: wooden knocks, marimba, animals and the air of each place. No files.
const F = n => 440 * 2 ** ((n - 69) / 12), PENTA = [0, 2, 4, 7, 9];
export function createAudio(on) {
  let ac, out, fx, amb, noise, hall, bed = null, world = 0, next = 0, live = false;
  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ac = new AC();
      const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 4; c.connect(ac.destination); out = c;
      fx = ac.createGain(); fx.gain.value = on.sound ? 0.8 : 0; fx.connect(out); amb = ac.createGain(); amb.gain.value = on.ambience ? 0.55 : 0; amb.connect(out);
      const L = ac.sampleRate * 2; noise = ac.createBuffer(1, L, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1;
      const ir = ac.createBuffer(2, ac.sampleRate * 1.3, ac.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-i / ac.sampleRate * 5); }
      hall = ac.createConvolver(); hall.buffer = ir; const w = ac.createGain(); w.gain.value = 0.16; fx.connect(hall); amb.connect(hall); hall.connect(w); w.connect(out);
    }
    if (ac.state === 'suspended') ac.resume(); return true;
  }
  const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function tone(f0, f1, dur, vol, at = 0, type = 'sine', dest = fx, attack = 0.004, glide = dur) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + glide); env(g, t, vol, attack, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + attack + 0.05); return o; }
  function hiss(freq, q, dur, vol, at = 0, type = 'bandpass', dest = fx, attack = 0.002) { const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, t, vol, attack, dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + attack + 0.05); }
  const knock = (p, v, at = 0) => { tone(190 * p, 120 * p, 0.09, 0.5 * v, at); tone(530 * p, 470 * p, 0.05, 0.26 * v, at); hiss(1700 * p, 1.4, 0.035, 0.55 * v, at); };
  const bar = (n, v, at = 0, dest = fx) => { const f = F(n); tone(f, f, 0.75, 0.3 * v, at, 'sine', dest, 0.003); tone(f * 3.93, f * 3.93, 0.14, 0.10 * v, at, 'sine', dest, 0.002); tone(f * 9.2, f * 9.2, 0.04, 0.04 * v, at, 'sine', dest, 0.001); hiss(f * 3, 2, 0.02, 0.12 * v, at, 'bandpass', dest); };
  const chirps = (list, v, dest = fx) => { for (const [at, a, b, d] of list) tone(a, b, d, 0.13 * v, at, 'sine', dest, 0.012); };
  const buzz = (at, f, d, v, q, form) => { const t = ac.currentTime + at, o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + d); b.type = 'bandpass'; b.frequency.value = form; b.Q.value = q; env(g, t, v, 0.012, d); o.connect(b); b.connect(g); g.connect(fx); o.start(t); o.stop(t + d + 0.1); };
  const VOICE = {
    sparrow: () => chirps([[0, 4200, 3100, 0.07], [0.13, 4500, 3300, 0.06], [0.25, 4100, 3000, 0.08]], 1),
    robin: () => chirps([[0, 2600, 3500, 0.1], [0.14, 3700, 2900, 0.09], [0.26, 3100, 4100, 0.07], [0.36, 4200, 2700, 0.16], [0.56, 3300, 3700, 0.08]], 1),
    kingfisher: () => chirps([[0, 5200, 4300, 0.09], [0.13, 5300, 4300, 0.09], [0.26, 5200, 4200, 0.12]], 0.9),
    duck: () => { for (const [a, f] of [[0, 330], [0.2, 300], [0.38, 270]]) buzz(a, f, 0.15, 0.9, 3, 1150); },
    owl: () => { for (const [a, d] of [[0, 0.2], [0.42, 0.62]]) { tone(395, 350, d, 0.34, a, 'sine', fx, 0.06); tone(790, 700, d, 0.04, a, 'sine', fx, 0.06); } },
    bat: () => chirps([[0, 7400, 5200, 0.03], [0.06, 7800, 5400, 0.03], [0.12, 7500, 5000, 0.04], [0.24, 7900, 5600, 0.03]], 0.6),
    squirrel: () => { for (let i = 0; i < 6; i++) { hiss(2600 + i * 90, 5, 0.03, 0.5, i * 0.075); tone(1300, 900, 0.03, 0.08, i * 0.075); } },
    frog: () => { for (const s of [0, 0.42]) for (let i = 0; i < 7; i++) buzz(s + i * 0.032, 150 + i * 14, 0.028, 1.1, 4, 700 + i * 60); },
    hedgehog: () => { for (let i = 0; i < 4; i++) hiss(1500 + (i % 2) * 700, 2, 0.07, 0.35, i * 0.14, 'bandpass', fx, 0.03); tone(900, 1300, 0.08, 0.05, 0.6); },
    rabbit: () => { tone(880, 1250, 0.07, 0.10, 0); tone(1000, 1400, 0.07, 0.09, 0.14); hiss(240, 1, 0.05, 0.8, 0.34, 'lowpass'); hiss(240, 1, 0.05, 0.8, 0.46, 'lowpass'); },
    fox: () => { buzz(0, 620, 0.12, 0.7, 3, 1500); buzz(0.24, 680, 0.15, 0.7, 3, 1600); },
    deer: () => { buzz(0, 540, 0.34, 0.45, 4, 1250); },
    butterfly: () => { [84, 88, 91, 96].forEach((n, i) => tone(F(n), F(n), 0.5, 0.06, i * 0.07)); }, moth: () => { [79, 83, 86, 91].forEach((n, i) => tone(F(n), F(n), 0.7, 0.055, i * 0.1)); },
    dragonfly: () => { const o = tone(150, 210, 0.5, 0.10, 0, 'sawtooth', fx, 0.1); o.detune.value = 8; hiss(3800, 3, 0.4, 0.10, 0, 'bandpass', fx, 0.1); },
  };
  // the air of each place: a filtered hush, plus things that happen now and then
  function air(i) {
    if (bed) { const b = bed; b.g.gain.setTargetAtTime(0, ac.currentTime, 0.8); setTimeout(() => { try { b.s.stop(); b.l.stop(); } catch { /* already stopped */ } }, 4000); }
    const [f, q, v, r] = [[900, 0.4, 0.035, 0.07], [420, 0.5, 0.10, 0.16], [620, 0.4, 0.075, 0.09], [300, 0.5, 0.035, 0.05]][i], s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    s.buffer = noise; s.loop = true; b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; g.gain.setTargetAtTime(v, ac.currentTime, 1.2); l.frequency.value = r; lg.gain.value = v * 0.55; l.connect(lg); lg.connect(g.gain); s.connect(b); b.connect(g); g.connect(amb); s.start(); l.start(); bed = { s, g, l };
  }
  function happen() {
    const r = Math.random;
    if (r() < 0.42) { const root = [60, 62, 57, 57][world], a = Math.floor(r() * 5), n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) bar(root + PENTA[(a + i * (r() < 0.5 ? 1 : 2)) % 5] + (r() < 0.25 ? 12 : 0), 0.22, i * 0.36, amb); return; }
    if (world === 0) { const b = 2600 + r() * 1700; chirps([...Array(2 + Math.floor(r() * 4))].map((_, i) => [i * 0.13, b * (1 + r() * 0.2), b * (0.8 + r() * 0.3), 0.07]), 0.28, amb); }
    else if (world === 1) { hiss(500 + r() * 300, 1.5, 0.5, 0.16, 0, 'bandpass', amb, 0.12); if (r() < 0.4) tone(420, 900, 0.07, 0.10, 0.2, 'sine', amb); }
    else if (world === 2) { hiss(2600, 0.6, 1.4, 0.05, 0, 'bandpass', amb, 0.5); if (r() < 0.4) for (let i = 0; i < 6; i++) hiss(1100, 6, 0.02, 0.3, i * 0.06, 'bandpass', amb); }
    else { const f = 4300 + r() * 300; for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) tone(f, f, 0.03, 0.035, k * 0.5 + i * 0.05, 'sine', amb, 0.008); }
  }
  const api = {
    wake() { if (ensure() && !live) { live = true; air(world); } }, sleep() { ac?.suspend?.(); }, resume() { if (ac && live) ac.resume(); },
    set(k, v) { on[k] = v; if (!ac) return; (k === 'sound' ? fx : amb).gain.setTargetAtTime(v ? (k === 'sound' ? 0.8 : 0.55) : 0, ac.currentTime, 0.05); },
    world(i) { if (i === world && bed) return; world = i; if (live) air(i); },
    tick(t) { if (live && on.ambience && t > next) { next = t + 4 + Math.random() * 7; happen(); } },
    // for games that place sounds around the player: run fn with everything it plays sent to `node`
    context: () => (ensure() ? ac : null), via(node, fn) { const keep = fx; fx = node; try { fn({ tone, hiss, knock, bar, chirps, buzz, note: F }); } finally { fx = keep; } }, output: () => fx,
    lift() { ac && (hiss(2400, 1.2, 0.03, 0.22), tone(420, 520, 0.05, 0.10)); }, turn() { ac && knock(1.75, 0.35); }, back() { ac && knock(0.9, 0.4); }, deny() { ac && (knock(0.6, 0.45), knock(0.55, 0.35, 0.09)); },
    place(n) { if (ac) { const p = 1.25 - Math.min(n, 9) * 0.05; knock(p * (0.96 + Math.random() * 0.08), 0.95); if (n > 3) knock(p * 1.12, 0.35, 0.035); } },
    deal(i) { ac && knock(1.3 + i * 0.13, 0.28); },
    clear(lines, streak) { if (!ac) return; const root = 60 + Math.min(streak - 1, 7) * 2, n = 4 + Math.min(lines, 4) * 2; for (let i = 0; i < n; i++) bar(root + PENTA[i % 5] + 12 * Math.floor(i / 5), 0.85, i * 0.062); if (lines > 1) for (const k of [0, 4, 7]) bar(root + k + 12, 0.6, n * 0.062 + 0.05); for (let i = 0; i < 6; i++) knock(1 + Math.random() * 0.7, 0.2, 0.12 + i * 0.06 + Math.random() * 0.04); },
    pop() { ac && (tone(300, 900, 0.09, 0.28), hiss(1200, 1, 0.05, 0.3)); }, voice(id) { if (ac) VOICE[id]?.(); },
    unlock() { if (ac) [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => bar(n, 0.8, i * 0.09)); }, sweep() { if (ac) for (let i = 0; i < 15; i++) bar(60 + PENTA[i % 5] + 12 * Math.floor(i / 5), 0.7, i * 0.05); },
    over() { if (ac) [67, 64, 60, 55].forEach((n, i) => bar(n, 0.8, i * 0.24)); }, chapter() { if (ac) [60, 67, 72, 76].forEach((n, i) => bar(n, 0.55, i * 0.16)); },
  };
  return api;
}
