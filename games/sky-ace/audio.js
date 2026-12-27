// Sky Ace — sound, all made in the browser: turbine whine and core rumble that follow the
// engine, afterburner roar, wind that rises with airspeed, warning tones, ring chimes, the
// sonic boom and the crash.
export function createAudio() {
  let ctx = null, master, muffler, eng = {}, wind = {}, ab = {}, warn = {}, noiseBuf;
  let enabled = true;

  function noise(sec = 2) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3; }
    return b;
  }
  const loop = buf => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    muffler = ctx.createBiquadFilter(); muffler.type = 'lowpass'; muffler.frequency.value = 18000; muffler.Q.value = 0.5;
    master.connect(muffler).connect(comp).connect(ctx.destination);
    noiseBuf = noise();

    // turbine whine: two detuned saws through a resonant band-pass
    eng.bp = ctx.createBiquadFilter(); eng.bp.type = 'bandpass'; eng.bp.Q.value = 6;
    eng.g = ctx.createGain(); eng.g.gain.value = 0;
    eng.o1 = ctx.createOscillator(); eng.o1.type = 'sawtooth';
    eng.o2 = ctx.createOscillator(); eng.o2.type = 'sawtooth'; eng.o2.detune.value = 14;
    eng.o1.connect(eng.bp); eng.o2.connect(eng.bp); eng.bp.connect(eng.g).connect(master);
    eng.o1.start(); eng.o2.start();
    // core rumble
    eng.rs = loop(noiseBuf); eng.lp = ctx.createBiquadFilter(); eng.lp.type = 'lowpass'; eng.lp.Q.value = 0.7;
    eng.rg = ctx.createGain(); eng.rg.gain.value = 0;
    eng.rs.connect(eng.lp).connect(eng.rg).connect(master);
    // afterburner: rough, crackling low roar
    ab.s = loop(noiseBuf); ab.lp = ctx.createBiquadFilter(); ab.lp.type = 'lowpass'; ab.lp.frequency.value = 700;
    ab.g = ctx.createGain(); ab.g.gain.value = 0;
    ab.crack = ctx.createGain(); ab.crack.gain.value = 1;
    ab.s.connect(ab.lp).connect(ab.crack).connect(ab.g).connect(master);
    // wind
    wind.s = loop(noiseBuf); wind.bp = ctx.createBiquadFilter(); wind.bp.type = 'bandpass'; wind.bp.Q.value = 0.8;
    wind.g = ctx.createGain(); wind.g.gain.value = 0;
    wind.s.connect(wind.bp).connect(wind.g).connect(master);
    // warning tone generator
    warn.o = ctx.createOscillator(); warn.o.type = 'square'; warn.g = ctx.createGain(); warn.g.gain.value = 0;
    warn.f = ctx.createBiquadFilter(); warn.f.type = 'lowpass'; warn.f.frequency.value = 2400;
    warn.o.connect(warn.f).connect(warn.g).connect(master); warn.o.start();
  }

  const set = (param, v, t = 0.06) => { if (ctx) param.setTargetAtTime(v, ctx.currentTime, t); };

  // a: readout-ish values; view: 'chase' | 'cockpit'
  function update(a, view, warnState) {
    if (!ctx) return;
    const inside = view === 'cockpit';
    const rpm = 0.25 + 0.75 * a.eng;
    set(eng.o1.frequency, 180 + 520 * rpm); set(eng.o2.frequency, 181 + 522 * rpm);
    set(eng.bp.frequency, 900 + 2600 * rpm);
    set(eng.g.gain, (inside ? 0.025 : 0.05) * (0.3 + a.eng));
    set(eng.lp.frequency, 160 + 520 * a.eng + 300 * a.ab);
    set(eng.rg.gain, (inside ? 0.25 : 0.42) * (0.25 + 0.6 * a.eng + 0.7 * a.ab));
    set(ab.g.gain, a.ab * (inside ? 0.3 : 0.55));
    set(ab.crack.gain, 0.75 + Math.random() * 0.5, 0.01);
    const q = Math.min(1, (a.q || 0) / 70000);
    set(wind.g.gain, (inside ? 0.5 : 0.28) * q * (1 + a.buffet * 0.8));
    set(wind.bp.frequency, 300 + 1400 * Math.min(1.6, a.mach));
    // warnings: pull-up whoop, stall horn, lock-free low-speed beeps
    const t = ctx.currentTime;
    // the world goes quiet and dull as the pilot blacks out
    set(muffler.frequency, 18000 - 17500 * Math.min(1, warnState.muffle || 0), 0.15);
    if (warnState.pullUp) { const ph = (t * 2.2) % 1; set(warn.o.frequency, ph < 0.5 ? 620 + ph * 900 : 1070, 0.01); set(warn.g.gain, ph < 0.85 ? 0.07 : 0, 0.01); }
    else if (warnState.stall) { set(warn.o.frequency, 420, 0.01); set(warn.g.gain, (t * 6) % 1 < 0.5 ? 0.06 : 0, 0.01); }
    else if (warnState.overG) { set(warn.o.frequency, (t * 8) % 1 < 0.5 ? 1250 : 950, 0.005); set(warn.g.gain, 0.05, 0.01); }
    else if (warnState.lock) { const on = warnState.lock === 2; set(warn.o.frequency, on ? 1180 : 760, 0.005); set(warn.g.gain, on ? 0.022 : (t * 7) % 1 < 0.5 ? 0.02 : 0, 0.01); }   // the seeker: chirps, then a steady tone
    else set(warn.g.gain, 0, 0.02);
  }

  function blip(freq, dur, type = 'sine', vol = 0.2, slide = 1) {
    if (!ctx || !enabled) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(dur, freq, vol) {
    if (!ctx || !enabled) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(), t = ctx.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur);
  }

  return {
    start, update,
    set enabled(v) { enabled = v; if (master) set(master.gain, v ? 0.9 : 0, 0.05); },
    get enabled() { return enabled; },
    ring() { blip(880, 0.35, 'sine', 0.16); setTimeout(() => blip(1320, 0.5, 'sine', 0.13), 70); },
    miss() { blip(220, 0.35, 'square', 0.08, 0.6); },
    finish() { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => blip(f, 0.5, 'triangle', 0.14), i * 110)); },
    boom() { burst(1.2, 180, 0.9); blip(60, 0.8, 'sine', 0.5, 0.5); },
    crash() { burst(2.4, 400, 1.2); blip(90, 1.6, 'sawtooth', 0.4, 0.3); },
    launch() { burst(1.3, 1500, 0.55); burst(0.5, 4500, 0.25); blip(170, 0.7, 'sawtooth', 0.12, 0.45); },
    hit(big) { burst(big ? 1.6 : 1.1, 420, big ? 0.9 : 0.6); blip(95, 0.6, 'sine', 0.35, 0.45); },
    pop(n = 1) { burst(0.16, 3200, 0.6); blip(520 * (1 + n * 0.12), 0.22, 'triangle', 0.16, 1.8); },
    empty() { blip(180, 0.09, 'square', 0.06); },
    wave() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.13), i * 90)); },
    tick() { blip(980, 0.06, 'square', 0.06); },
    click() { blip(1400, 0.05, 'square', 0.05); },
    silence() { if (!ctx) return; [eng.g.gain, eng.rg.gain, ab.g.gain, wind.g.gain, warn.g.gain].forEach(p => set(p, 0, 0.15)); },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
  };
}
