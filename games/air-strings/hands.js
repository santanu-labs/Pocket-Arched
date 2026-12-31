// Air Strings — from the camera to steady hands on the screen. The camera picture is looked at on this phone and never sent.
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(f => setTimeout(f, ms));
const FILES = [['/vendor/hands/hand_landmarker.task', 7819105], ['/vendor/hands/vision_wasm_internal.wasm', 9574032], ['/vendor/hands/vision_wasm_internal.js', 204284], ['/vendor/hands/hands.js', 136000]];
export async function download(tell) { const all = FILES.reduce((a, f) => a + f[1], 0), got = FILES.map(() => 0); await Promise.all(FILES.map(async ([u, n], i) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); if (!r.body?.getReader) { await r.arrayBuffer(); got[i] = n; tell(got.reduce((a, b) => a + b) / all); return; } const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; got[i] = Math.min(n, got[i] + value.length); tell(got.reduce((a, b) => a + b) / all); } got[i] = n; })); tell(1); }

// A filter that is calm when the finger is still and quick when it moves (the "1 euro" filter).
class Calm { constructor() { this.v = null; this.d = 0; } put(x, dt, S) { if (this.v === null) { this.v = x; return x; } const raw = (x - this.v) / dt, a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)); this.d += (raw - this.d) * a(3); this.v += (x - this.v) * a(3.2 + 26 * Math.abs(this.d) / S); return this.v; } }

export class Hands {
  constructor(video) { this.video = video; this.hands = []; this.next = 1; this.live = false; this.why = ''; this.ms = 0; this.fps = 0; this.busy = false; this.n = 0; this.onhands = null; this.pic = { w: 640, h: 480 }; }
  size(W, H) { this.W = W; this.H = H; }
  async camera() {
    if (this.live) return true; this.why = ''; try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 24 } } }).catch(e => { if (e.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user' } }); throw e; });
      this.stream = s; const v = this.video; v.srcObject = s; v.muted = true; v.playsInline = true; await v.play(); for (let i = 0; i < 40 && !v.videoWidth; i++) await wait(50); s.getVideoTracks()[0].onended = () => this.close(); this.live = v.videoWidth > 0; if (!this.live) this.why = 'NoPicture'; } catch (e) { this.why = e?.name || 'Error'; } return this.live;
  }
  close() { this.live = false; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video.srcObject = null; this.hands = []; }
  // the finder: in a worker if this browser can, or on the page
  async start(gpu = false) {
    if (this.ready) return true; const tryWorker = () => new Promise(done => { let w; try { w = new Worker(new URL('./finder.js', import.meta.url)); } catch { done(false); return; } const end = ok => { clearTimeout(t); if (!ok) w.terminate(); done(ok && w); }, t = setTimeout(() => end(false), 25000); w.onerror = e => { this.note = e.message || 'worker'; end(false); }; w.onmessage = e => { if (e.data.failed) this.note = e.data.failed; end(!!e.data.ready); }; w.postMessage({ start: true, gpu }); });
    const w = await tryWorker();
    if (w) { this.w = w; w.onmessage = e => this.got(e.data); this.kind = 'worker'; } else { const add = u => new Promise((f, r) => { const s = document.createElement('script'); s.src = u; s.onload = f; s.onerror = () => r(new Error(u)); document.head.append(s); }); try { if (!window.Hands) await add('/vendor/hands/hands.js'); if (!window.HandFinder) await add(new URL('./finder.js', import.meta.url).href); this.finder = await window.HandFinder.make(gpu); this.kind = 'page'; } catch (e) { this.note = String(e?.message || e); return false; } }
    this.gpu = gpu; this.ready = true; this.watch(); return true;
  }
  watch() { const v = this.video, go = () => { this.look(); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go); }; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go); else { let was = -1; const tick = () => { if (v.currentTime !== was) { was = v.currentTime; this.look(); } requestAnimationFrame(tick); }; tick(); } }
  async look() {
    if (!this.live || !this.on || !this.ready || document.hidden) return; const v = this.video, t = performance.now(); if (this.busy && t - this.sent < 1500) return; if (!v.videoWidth) return; this.busy = true; this.sent = t;
    try { if (this.w) { const f = await createImageBitmap(v); this.w.postMessage({ frame: f, t, n: ++this.n }, [f]); } else { const t0 = performance.now(), h = this.finder.find(v, t); this.got({ hands: h, ms: performance.now() - t0, n: ++this.n }); } } catch (e) { this.busy = false; this.note = String(e?.message || e); }
  }
  got(m) {
    if (!m.hands) return; if (m.n < this.n) return; this.busy = false; if (m.bad) this.note = m.bad; const t = this.sent / 1000, dt = cl(t - (this.last || t - 0.033), 0.008, 0.12); this.last = t; this.ms += (m.ms - this.ms) * (this.ms ? 0.08 : 1); this.fps += (1 / dt - this.fps) * 0.08; this.count = (this.count || 0) + 1; this.place(m.hands, t, dt); this.onhands?.(this.hands, t);
  }
  // match the found hands to the ones we already follow, steady them, and see who is pinching
  place(found, t, dt) {
    const { W, H } = this, vw = this.video.videoWidth || this.pic.w, vh = this.video.videoHeight || this.pic.h, k = Math.max(W / vw, H / vh), ox = (W - vw * k) / 2, oy = (H - vh * k) / 2, S = Math.min(W, H);
    const list = found.map(a => { const p = []; for (let i = 0; i < 21; i++) p.push([W - (a[i * 3] * vw * k + ox), a[i * 3 + 1] * vh * k + oy, a[i * 3 + 2] * vw * k]); return p; }), pairs = [];
    list.forEach((p, i) => this.hands.forEach((h, j) => pairs.push([Math.hypot(p[9][0] - h.raw[9][0] - h.vx * 0.03, p[9][1] - h.raw[9][1] - h.vy * 0.03), i, j]))); pairs.sort((a, b) => a[0] - b[0]); const ui = new Set(), uj = new Set();
    for (const [d, i, j] of pairs) { if (ui.has(i) || uj.has(j) || d > S * 0.75) continue; ui.add(i); uj.add(j); this.set(this.hands[j], list[i], t, dt, S); }
    list.forEach((p, i) => { if (ui.has(i)) return; if (this.hands.some(h => uj.has(this.hands.indexOf(h)) && Math.hypot(h.raw[9][0] - p[9][0], h.raw[9][1] - p[9][1]) < S * 0.05)) return; const h = { id: 'h' + this.next++, f: Array.from({ length: 42 }, () => new Calm()), p: p.map(q => [...q]), raw: p, vx: 0, vy: 0, born: t, pinch: false, off: 0 }; this.set(h, p, t, dt, S); this.hands.push(h); });
    this.hands = this.hands.filter(h => t - h.t < 0.2);
  }
  set(h, p, t, dt, S) {
    const d3 = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]), size = Math.max(d3(0, 9), d3(5, 17) * 1.5, 1), gap = Math.hypot(p[4][0] - p[8][0], p[4][1] - p[8][1], (p[4][2] - p[8][2]) * 0.5) / size; const x0 = h.p[8][0], y0 = h.p[8][1], step = h.t ? cl(t - h.t, 0.008, 0.2) : dt;
    for (let i = 0; i < 21; i++) { h.p[i][0] = h.f[i * 2].put(p[i][0], step, S); h.p[i][1] = h.f[i * 2 + 1].put(p[i][1], step, S); } h.vx = h.t ? (h.p[8][0] - x0) / step : 0; h.vy = h.t ? (h.p[8][1] - y0) / step : 0; h.raw = p; h.gap = gap; h.size = size; h.t = t;
    if (h.pinch) { h.off = gap > 0.42 ? h.off + 1 : 0; if (gap > 0.62 || h.off > 1) { h.pinch = false; h.on = 0; } } else { h.on = gap < 0.25 ? (h.on || 0) + 1 : 0; if (h.on > 1 || gap < 0.16) { h.pinch = true; h.off = 0; } }
    h.x = h.p[8][0]; h.y = h.p[8][1]; h.px = (h.p[4][0] + h.p[8][0]) / 2; h.py = (h.p[4][1] + h.p[8][1]) / 2;
  }
}
