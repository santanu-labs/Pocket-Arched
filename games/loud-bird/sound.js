// Loud Bird — game sounds, built on Timber's instruments. While the microphone is on they stay soft, short and higher
// than a voice, so the bird never hears the game and thinks it is you.
import { createAudio } from '/games/timber/audio.js';
function silence() { const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), s = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); }); s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
export function sounds(on) {
  const A = createAudio(on); let tag, soft, mic = false; const P = [0, 2, 4, 7, 9];
  const full = fn => { const ac = A.context(); if (ac && on.sound) A.via(A.output(), fn); }, low = fn => { const ac = A.context(); if (!ac || !on.sound) return; if (!soft) { soft = ac.createGain(); const h = ac.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 10; soft.connect(h); h.connect(A.output()); soft.hp = h; } soft.gain.value = mic ? 0.3 : 0.9; soft.hp.frequency.value = mic ? 2100 : 10; A.via(soft, fn); };
  return {
    context: () => A.context(), output: () => (A.context(), A.output()), set: (k, v) => A.set(k, v),
    unmute(withMic) { mic = withMic; try { if (navigator.audioSession) navigator.audioSession.type = withMic ? 'play-and-record' : 'playback'; } catch { /* older browser */ } if (!withMic) { if (!tag) { tag = new Audio(silence()); tag.loop = true; tag.setAttribute('playsinline', ''); } tag.play().catch(() => {}); } else tag?.pause(); A.context(); },
    quiet() { tag?.pause(); A.context()?.suspend?.(); }, back() { A.context()?.resume?.().catch(() => {}); if (!mic) tag?.play().catch(() => {}); }, poke() { const ac = A.context(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); },
    note(n) { low(k => { const m = (mic ? 96 : 72) + P[n % 5] + 12 * (Math.floor(n / 5) % (mic ? 1 : 3)); k.tone(k.note(m), k.note(m), 0.28, 0.34); k.tone(k.note(m + 7), k.note(m + 7), 0.2, 0.14, 0.05); }); },
    land() { if (!mic) low(k => k.hiss(500, 1, 0.05, 0.4, 0, 'lowpass')); }, jump() { if (!mic) low(k => k.tone(420, 980, 0.13, 0.2)); }, bounce() { low(k => k.tone(mic ? 2400 : 200, mic ? 4200 : 760, 0.2, 0.4, 0, 'triangle')); }, plank() { low(k => { k.knock(mic ? 5 : 1.2, 0.5); k.hiss(mic ? 3400 : 1500, 2, 0.05, 0.3); }); },
    heart() { low(k => [84, 88, 91].forEach((n, i) => k.tone(k.note(n + (mic ? 12 : 0)), k.note(n + (mic ? 12 : 0)), 0.25, 0.25, i * 0.07))); }, tock(hi) { full(k => k.knock(hi ? 2.6 : 1.8, 0.45)); },
    ouch() { full(k => { k.buzz(0, 760, 0.16, 0.7, 3, 1700); k.buzz(0.15, 560, 0.24, 0.6, 3, 1400); k.hiss(1900, 1, 0.12, 0.3); }); }, splash() { full(k => { k.hiss(700, 0.7, 0.4, 0.8); k.hiss(2200, 0.8, 0.3, 0.35, 0.05); for (let i = 0; i < 6; i++) k.tone(400 + Math.random() * 500, 1100, 0.07, 0.12, 0.2 + i * 0.07); }); }, cat() { full(k => { k.buzz(0, 520, 0.12, 0.9, 3, 1300); k.buzz(0.1, 880, 0.42, 1, 2, 1700); k.hiss(4200, 0.8, 0.35, 0.4, 0.42); }); },
    chirp() { full(k => k.chirps([[0, 2600, 3500, 0.08], [0.11, 3300, 2500, 0.08], [0.22, 2900, 4100, 0.1]], 1)); }, step(i) { full(k => k.bar([67, 72, 79][i], 0.7)); },
    win(stars) { full(k => { [60, 64, 67, 72].forEach((n, i) => k.bar(n, 0.8, i * 0.09)); for (let i = 0; i < stars; i++) { k.bar([76, 79, 84][i], 1, 0.6 + i * 0.32); k.bar([72, 76, 79][i], 0.5, 0.6 + i * 0.32); } }); }, over() { full(k => [67, 64, 60, 55].forEach((n, i) => k.bar(n, 0.8, i * 0.2))); },
  };
}
