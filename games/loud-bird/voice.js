// Loud Bird — the microphone, turned into one number from 0 (silent) to 1 (your loudest). Nothing is recorded or sent from here:
// it only measures loudness. Levels are kept in decibels relative to your own quiet, soft and loud voice.
import { VOICE } from './config.js';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), mid = a => { a = [...a].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : -60; };
export const FRESH = { floor: -58, soft: -38, loud: -18 };

export class Voice {
  constructor(video) { this.video = video; this.level = 0; this.db = -90; this.cal = { ...FRESH }; this.stream = null; this.mic = this.cam = false; this.why = ''; this.fake = null; }
  // One request for both, because a second request can switch the first one off on iPhones. Phones differ in what they accept,
  // so if the exact request fails, ask again more simply; the microphone matters most, the camera is extra.
  async open(ac, { camera }, plain = false) {
    this.close(); this.why = this.camWhy = ''; if (!navigator.mediaDevices?.getUserMedia) { this.why = 'NotSupported'; return; }
    const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, big = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, both = [[raw, big], [true, { facingMode: 'user' }], [true, true]], alone = [[raw, false], [true, false]];
    for (const [audio, video] of [...(camera ? both : []), ...alone].slice(plain ? 1 : 0)) {
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio, video }); break; }
      catch (e) { this.why = e.name || 'Error'; if (video) this.camWhy = this.why; if (video && /NotAllowed|Security/.test(this.why) && !(await this.blocked('camera')) && await this.blocked('microphone')) return; await new Promise(f => setTimeout(f, 150)); }
    }
    const s = this.stream; if (!s) return; this.why = '';
    if (s.getVideoTracks().length) { this.video.srcObject = new MediaStream(s.getVideoTracks()); this.video.play().catch(() => {}); this.cam = true; }
    try { this.listen(ac, s); } catch { try { this.own ||= new (window.AudioContext || window.webkitAudioContext)(); await this.own.resume?.(); this.listen(this.own, s); } catch (e) { this.why = e.name || 'NoSound'; } }   // some phones run the microphone at another rate than the game's sound
  }
  async blocked(name) { try { return (await navigator.permissions.query({ name })).state === 'denied'; } catch { return false; } }
  listen(ac, s) {
    if (!ac || !s.getAudioTracks().length) throw Object.assign(new Error('no sound'), { name: 'NoSound' });
    this.src = ac.createMediaStreamSource(s); this.srcAc = ac; const f = (type, hz) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = 0.7; return b; }, chain = [this.src, f('highpass', 110), f('lowpass', 1500), f('lowpass', 1500)];   // the band of a voice; the game's own little sounds sit above it
    this.an = ac.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = 0; this.buf = new Float32Array(1024); chain.push(this.an); chain.reduce((a, b) => (a.connect(b), b)); this.mic = true; this.heardAny = false;
  }
  // a microphone that is really on always hisses a little; perfect silence means the phone is giving us nothing
  async alive(s = 1.6) { const t = performance.now(); while (performance.now() - t < s * 1000) { if (this.srcAc && this.srcAc.state !== 'running') this.srcAc.resume().catch(() => {}); if (this.fake != null) return true; if (!this.an) return false; this.an.getFloatTimeDomainData(this.buf); if (this.buf.some(v => v !== 0)) return true; await new Promise(f => setTimeout(f, 60)); } return false; }
  get live() { return !!this.stream && this.stream.getTracks().every(t => t.readyState === 'live'); }
  close() { this.stream?.getTracks().forEach(t => t.stop()); try { this.src?.disconnect(); } catch { /* gone already */ } this.stream = this.src = this.an = null; this.video.srcObject = null; this.mic = this.cam = false; this.db = -90; }
  get marks() { const c = this.cal, soft = Math.max(c.soft, c.floor + 9), loud = Math.max(c.loud, soft + 9); return { walk: c.floor + (soft - c.floor) * 0.45, jump: soft + (loud - soft) * 0.42, loud }; }
  map(db) { const { walk, jump, loud } = this.marks, f = this.cal.floor; return cl(db < walk ? VOICE.walk * (db - f) / (walk - f) : db < jump ? VOICE.walk + (VOICE.jump - VOICE.walk) * (db - walk) / (jump - walk) : VOICE.jump + (1 - VOICE.jump) * (db - jump) / (loud - jump), 0, 1); }
  update(dt) {
    let want = 0;
    if (this.fake != null) { this.db = this.fake; want = this.map(this.db); }
    else if (this.an) { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; this.db = 10 * Math.log10(s / this.buf.length + 1e-10); want = this.map(this.db); const m = this.marks.walk; if (this.db < m) this.cal.floor += cl(this.db - this.cal.floor, -8, 3) * Math.min(1, dt * 0.35); }   // follow the room as it gets quieter or a fan comes on
    this.level += (want - this.level) * (1 - Math.exp(-dt / (want > this.level ? 0.014 : 0.055))); return this.level;
  }
  // the voice check: quiet room, soft voice, loud voice. tell(step, progress) keeps the screen up to date; stop() ends it early
  async check(tell, stop) {
    const wait = () => new Promise(f => setTimeout(f, 33)), q = [], a = [], b = []; let t0 = performance.now(), n = 0; const secs = () => (performance.now() - t0) / 1000;
    tell('quiet', 0); await new Promise(f => setTimeout(f, 700)); t0 = performance.now(); while (secs() < 1.5) { if (stop()) return false; q.push(this.db); tell('quiet', secs() / 1.5); await wait(); }
    const floor = cl(mid(q), -85, -22); this.cal = { floor, soft: floor + 18, loud: floor + 36 }; t0 = performance.now(); tell('soft', 0);
    while (n < 1.3 && secs() < 9) { if (stop()) return false; if (this.db > floor + 6) { a.push(this.db); n += 0.036; } tell('soft', n / 1.3); await wait(); }
    const soft = Math.max(floor + 9, a.length > 6 ? mid(a) : floor + 14); this.cal = { floor, soft, loud: soft + 14 }; t0 = performance.now(); n = 0; tell('loud', 0); await new Promise(f => setTimeout(f, 350));
    while (n < 0.55 && secs() < 9) { if (stop()) return false; if (this.db > soft + 6) { b.push(this.db); n += 0.036; } tell('loud', n / 0.55); await wait(); }
    b.sort((x, y) => x - y); const loud = Math.max(soft + 9, b.length > 4 ? b[Math.floor(b.length * 0.7)] : soft + 13); this.cal = { floor, soft, loud }; this.heard = a.length > 6; tell('done', 1); return true;
  }
}
