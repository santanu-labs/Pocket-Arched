// The camera picture and the phone's motion sensors. The picture is only ever drawn on this screen.
import * as THREE from '/vendor/three.min.js';
const RAD = Math.PI / 180, ZZ = new THREE.Vector3(0, 0, 1), E = new THREE.Euler(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), D = new THREE.Vector3();
export const wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export class Look {
  constructor(video, surface) {
    this.video = video; this.camera = new THREE.PerspectiveCamera(62, 1, 0.12, 1200); this.want = new THREE.Quaternion(); this.motion = false; this.live = false; this.why = ''; this.yaw = this.pitch = 0; this.zoom = this.zoomTo = 1; this.speed = 0; this.calm = 0; this.bright = 1; this.tint = new THREE.Color('#fff'); this.prev = new THREE.Quaternion(); this.sampled = 0;
    const c = document.createElement('canvas'); c.width = c.height = 8; this.probe = c.getContext('2d', { willReadFrequently: true });
    this.onTilt = e => { if (e.beta == null || e.gamma == null) return; if (!this.motion) { this.motion = true; this.fresh = true; }
      this.want.setFromEuler(E.set(e.beta * RAD, (e.alpha || 0) * RAD, -e.gamma * RAD, 'YXZ')).multiply(Q1).multiply(Q0.setFromAxisAngle(ZZ, -(screen.orientation?.angle ?? window.orientation ?? 0) * RAD)); };
    // fingers: swipe to look (when there are no sensors), pinch to zoom
    const P = new Map(); let gap = 0, z0 = 1;
    surface.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = this.zoomTo; } });
    surface.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()]; this.zoomTo = Math.min(3, Math.max(1, z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(20, gap))); } else if (!this.motion) { const k = 0.0052 / this.zoom; this.yaw += dx * k; this.pitch = Math.min(1.2, Math.max(-1, this.pitch + dy * k)); } });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => P.delete(e.pointerId));
    this.keys = new Set(); addEventListener('keydown', e => this.keys.add(e.key)); addEventListener('keyup', e => this.keys.delete(e.key)); addEventListener('blur', () => this.keys.clear());
  }
  // must be called straight from a tap: iPhones only show the motion question then
  async start(wantCamera) {
    try { const O = window.DeviceOrientationEvent; if (O?.requestPermission) await O.requestPermission(); } catch { /* swiping still works */ }
    addEventListener('deviceorientation', this.onTilt);
    if (wantCamera) await this.open(); else this.stop();
    if (!this.motion) await new Promise(f => setTimeout(f, 450));
  }
  async open() {
    if (this.live && this.stream?.getVideoTracks()[0]?.readyState === 'live') return;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      this.video.srcObject = this.stream; await this.video.play(); this.live = true; this.why = '';
    } catch (e) { this.live = false; this.why = e.name || 'none'; }
    this.video.hidden = !this.live;
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video.srcObject = null; this.video.hidden = true; this.live = false; this.bright = 1; this.tint.set('#fff'); }
  async wake() { if (!this.live) return; if (this.stream?.getVideoTracks()[0]?.readyState !== 'live') { this.live = false; await this.open(); } else this.video.play().catch(() => {}); }
  resize(w, h) { this.camera.aspect = w / h; this.base = w < h ? 62 : 42; this.lens(); }
  lens() { const c = this.camera; c.fov = 2 * Math.atan(Math.tan(this.base * RAD / 2) / this.zoom) / RAD; c.updateProjectionMatrix(); this.video.style.transform = `scale(${this.zoom})`; }
  get heading() { this.camera.getWorldDirection(D); return Math.atan2(D.x, -D.z); }
  update(dt, t) {
    const c = this.camera;
    if (this.motion) { if (this.fresh) { this.fresh = false; c.quaternion.copy(this.want); } else c.quaternion.slerp(this.want, 1 - Math.exp(-dt * 20)); }
    else { const K = this.keys, s = dt * 1.6 / this.zoom; this.yaw += ((K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0)) * s; this.pitch = Math.min(1.2, Math.max(-1, this.pitch + ((K.has('ArrowUp') ? 1 : 0) - (K.has('ArrowDown') ? 1 : 0)) * s)); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }
    if (Math.abs(this.zoomTo - this.zoom) > 0.002) { this.zoom += (this.zoomTo - this.zoom) * Math.min(1, dt * 10); this.lens(); }
    c.updateMatrixWorld(); const w = c.quaternion.angleTo(this.prev) / Math.max(dt, 0.004); this.prev.copy(c.quaternion); this.speed += (w - this.speed) * Math.min(1, dt * 7); this.calm = this.speed < 0.22 ? this.calm + dt : 0;
    if (this.live && t - this.sampled > 1 && this.video.videoWidth) {        // borrow the room's light
      this.sampled = t; try { const p = this.probe; p.drawImage(this.video, 0, 0, 8, 8); const d = p.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        r /= 16320; g /= 16320; b /= 16320; const m = Math.max(0.05, (r + g + b) / 3); this.brightTo = Math.min(1.12, 0.5 + m * 1.15); this.tintTo = [0.65 + 0.35 * r / m, 0.65 + 0.35 * g / m, 0.65 + 0.35 * b / m]; } catch { /* keep the last reading */ }
    }
    if (this.live && this.tintTo) { const k = Math.min(1, dt * 1.5); this.bright += (this.brightTo - this.bright) * k; this.tint.r += (this.tintTo[0] - this.tint.r) * k; this.tint.g += (this.tintTo[1] - this.tint.g) * k; this.tint.b += (this.tintTo[2] - this.tint.b) * k; }
  }
}
