// Air Strings — the hand finder itself. The same file runs in a worker (so the picture and the sound never wait for it) or, where that fails, on the page.
self.HandFinder = class {
  static async make(gpu) {
    const base = '/vendor/hands/', files = { wasmLoaderPath: base + 'vision_wasm_internal.js', wasmBinaryPath: base + 'vision_wasm_internal.wasm' }, canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : undefined;
    const f = new self.HandFinder(); f.lm = await self.Hands.HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate: gpu ? 'GPU' : 'CPU' }, canvas, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.45, minTrackingConfidence: 0.4 }); f.t = 0; return f;
  }
  find(image, t) { this.t = Math.max(this.t + 1, Math.round(t)); const r = this.lm.detectForVideo(image, this.t); return r.landmarks.map(h => { const a = new Float32Array(63); h.forEach((p, i) => { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; }); return a; }); }
};
if (typeof importScripts === 'function') {
  let finder = null; importScripts('/vendor/hands/hands.js');
  onmessage = async e => {
    const m = e.data;
    if (m.start) { try { finder = await self.HandFinder.make(m.gpu); postMessage({ ready: true }); } catch (err) { postMessage({ failed: String(err?.message || err) }); } return; }
    const t0 = performance.now(); let hands = [], bad = ''; try { hands = finder.find(m.frame, m.t); } catch (err) { bad = String(err?.message || err); } m.frame.close(); postMessage({ hands, bad, n: m.n, ms: performance.now() - t0 }, hands.map(h => h.buffer));
  };
}
