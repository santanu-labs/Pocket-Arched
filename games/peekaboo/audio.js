// Sounds that come from where things are. Built on Timber's voices, sent through a 3D panner.
import { createAudio } from '/games/timber/audio.js';
import * as THREE from '/vendor/three.min.js';
// Half a second of silence. Playing it in a normal <audio> tag tells older iPhones this page is media,
// so the ring/silent switch does not mute the game.
function silence() { const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), s = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); }); s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
export function sounds(on, camera) {
  const A = createAudio(on), Q = new THREE.Quaternion(), P = new THREE.Vector3(); let tag;
  function at(pos, fn, vol = 1) {
    const ac = A.context(); if (!ac || !on.sound) return;
    const p = ac.createPanner(), g = ac.createGain(); p.panningModel = 'HRTF'; p.refDistance = 4; p.rolloffFactor = 0.5; g.gain.value = 2.4 * vol; g.connect(p); p.connect(A.output());
    P.copy(pos).applyQuaternion(Q.copy(camera.quaternion).invert()); if (p.positionX) { p.positionX.value = P.x; p.positionY.value = P.y; p.positionZ.value = P.z; } else p.setPosition(P.x, P.y, P.z);
    A.via(g, fn); setTimeout(() => { p.disconnect(); g.disconnect(); }, 3500);
  }
  const X = {
    ...A, at,
    unmute() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browser */ } if (!tag) { tag = new Audio(silence()); tag.loop = true; tag.setAttribute('playsinline', ''); } tag.play().catch(() => {}); A.wake(); },
    quiet() { tag?.pause(); A.sleep(); }, back() { tag?.play().catch(() => {}); A.resume(); },
    // starting the camera can interrupt sound on iPhones, so check again on every touch
    check() { const ac = A.context(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); return ac?.state; },
    call(id, pos, vol = 1) { if (id === 'dragon') at(pos, k => { k.buzz(0, 170, 0.7, 1.1, 2, 520); k.buzz(0.1, 230, 0.55, 0.6, 3, 900); k.hiss(700, 0.8, 0.6, 0.35, 0.25, 'bandpass'); }, vol); else at(pos, () => A.voice(id), vol); },
    step(pos, soft) { at(pos, k => { k.hiss(420, 1.2, 0.05, soft ? 0.35 : 0.6, 0, 'lowpass'); k.hiss(2300, 1.5, 0.03, 0.12, 0.01); }); },
    rustle(pos) { at(pos, k => { for (let i = 0; i < 5; i++) k.hiss(2600 + Math.random() * 1800, 1.2, 0.06, 0.22, i * 0.07 + Math.random() * 0.03); }); },
    splash(pos) { at(pos, k => { for (let i = 0; i < 4; i++) { k.hiss(900 + i * 300, 1, 0.12, 0.3, i * 0.09); k.tone(500 + i * 90, 900, 0.06, 0.08, i * 0.09); } }); },
    poof(pos) { at(pos, k => { k.hiss(1500, 0.7, 0.18, 0.3); k.tone(320, 980, 0.14, 0.16); }); },
    yawn(pos) { at(pos, k => { k.tone(520, 900, 0.3, 0.12, 0, 'triangle'); k.tone(900, 380, 0.5, 0.12, 0.3, 'triangle'); }); },
    dance(pos) { at(pos, k => [72, 76, 79, 76].forEach((n, i) => k.bar(n, 0.5, i * 0.15))); },
    door(pos, open) { at(pos, k => { const s = open ? [60, 67, 72, 76, 79, 84] : [84, 79, 76, 72, 67, 60]; s.forEach((n, i) => k.bar(n, 0.8, i * 0.11)); k.hiss(600, 0.8, 0.9, 0.12, 0, 'bandpass'); }, 0.9); },
    shutter() { const ac = A.context(); if (ac && on.sound) A.via(A.output(), k => { k.hiss(3200, 1.2, 0.025, 0.7); k.knock(1.9, 0.5); k.hiss(2500, 1.2, 0.03, 0.55, 0.09); k.knock(1.5, 0.35, 0.09); }); },
    stars(n) { const ac = A.context(); if (ac && on.sound) A.via(A.output(), k => { for (let i = 0; i < n; i++) k.bar([72, 76, 79][i], 0.9, 0.16 + i * 0.13); if (n === 3) k.bar(84, 0.9, 0.58); }); },
    tock() { const ac = A.context(); if (ac && on.sound) A.via(A.output(), k => k.knock(2, 0.35)); },
  };
  return X;
}
