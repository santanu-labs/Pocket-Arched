// Loud Bird — a film of the run: your face, the game and your voice, put together on this phone and kept only in memory until you save it.
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const canFilm = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && TYPES.some(t => MediaRecorder.isTypeSupported(t));
export class Film {
  constructor() { this.c = document.createElement('canvas'); this.g = this.c.getContext('2d', { alpha: false }); this.on = false; this.blob = null; this.last = 0; }
  start(ac, voice, fx, W, H) {
    this.drop(); if (!canFilm()) return;
    const k = Math.min(1, 720 / Math.max(W, H) * (W < H ? 1.35 : 1.35)); this.c.width = Math.round(W * k / 2) * 2; this.c.height = Math.round(H * k / 2) * 2; this.k = this.c.width / W; this.W = W; this.H = H;
    try {
      const s = this.c.captureStream(30); if (ac) { this.mix = ac.createMediaStreamDestination(); if (voice.src && voice.srcAc === ac) voice.src.connect(this.mix); else if (voice.stream?.getAudioTracks().length) { try { ac.createMediaStreamSource(voice.stream).connect(this.mix); } catch { /* film without the voice */ } } fx?.connect(this.mix); this.voice = voice.src; this.fx = fx; for (const t of this.mix.stream.getAudioTracks()) s.addTrack(t); }
      const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)), bits = []; this.type = type.split(';')[0]; this.r = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 3.2e6, audioBitsPerSecond: 96e3 }); this.r.ondataavailable = e => e.data.size && bits.push(e.data); this.r.onerror = () => { this.on = false; };
      this.done = new Promise(f => { this.r.onstop = () => { this.blob = bits.length ? new Blob(bits, { type: this.type }) : null; f(this.blob); }; }); this.r.start(1000); this.on = true; this.t0 = performance.now(); this.s = s;
    } catch { this.on = false; this.r = null; }
  }
  // called right after the game is drawn, while its picture is still there
  frame(now, video, cam, gl, hud) {
    if (!this.on || now - this.last < 30) return; if (now - this.t0 > 90000) { this.stop(); return; } this.last = now;
    const { g, c } = this, w = c.width, h = c.height, k = this.k;
    if (cam && video.videoWidth) { const s = Math.max(w / video.videoWidth, h / video.videoHeight), vw = video.videoWidth * s, vh = video.videoHeight * s; g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(video, (w - vw) / 2, (h - vh) / 2, vw, vh); g.restore(); }
    g.drawImage(gl, 0, 0, w, h); g.save(); g.scale(k, k); g.textAlign = 'center'; g.lineJoin = 'round'; const say = (t, x, y, size, col = '#fff') => { g.font = `900 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.lineWidth = size * 0.2; g.strokeStyle = 'rgba(20,30,50,.55)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
    say(hud.big, this.W / 2, hud.top + 44, 40); if (hud.small) say(hud.small, this.W / 2, hud.top + 66, 15, '#ffe27a');
    const bw = Math.min(320, this.W * 0.72), x = (this.W - bw) / 2, y = this.H - 64; g.fillStyle = 'rgba(12,30,48,.6)'; g.beginPath(); g.roundRect(x, y, bw, 16, 8); g.fill(); g.fillStyle = hud.v >= 0.6 ? '#ff7a45' : hud.v >= 0.25 ? '#5fdc8c' : '#7fb8e8'; g.beginPath(); g.roundRect(x, y, Math.max(16, bw * hud.v), 16, 8); g.fill(); say('Loud Bird', this.W / 2, this.H - 24, 17); g.restore();
  }
  async stop() { if (!this.r) return this.blob; if (this.on) { this.on = false; try { this.r.stop(); } catch { /* already stopped */ } } const b = await Promise.race([this.done, new Promise(f => setTimeout(() => f(null), 3000))]); this.unplug(); return b; }
  unplug() { try { this.voice?.disconnect(this.mix); } catch { /* gone */ } try { this.fx?.disconnect(this.mix); } catch { /* gone */ } this.voice = this.fx = null; this.s?.getTracks().forEach(t => t.stop()); this.s = null; }
  drop() { if (this.on) { this.on = false; try { this.r.stop(); } catch { /* fine */ } } this.unplug(); this.blob = null; this.r = null; }
}
export async function shareFile(blob, name) { const f = new File([blob], `${name}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type }); try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
