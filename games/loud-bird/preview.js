// Loud Bird — a still for the arcade's tiles, rendered once and then kept as a picture.
const KEY = '/shots/loud-bird-1.jpg'; let shot = null;
async function render() {
  const [THREE, { World, LIGHT }, { Bird }, { Run }, { Course }, { COATS }] = await Promise.all([import('/vendor/three.min.js'), import('./world.js'), import('./bird.js'), import('./run.js'), import('./course.js'), import('./config.js')]);
  const S = 1200, H = 760, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(S, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const w = new World(r), b = new Bird(LIGHT), run = new Run(new Course().add('i5 g1.9 i7b4.6 g2 i6').finish()); w.scene.add(b.root); w.size(S, H); w.sky(true); w.tall = 5.6; b.coat(COATS[0]); Object.assign(run, { x: 3.4, y: 0.95, vy: 2.4, vx: 3.4, ground: null }); w.focus.x = 3.4; w.sync(run, 99);
  for (let i = 0; i < 40; i++) { b.look.set(0.5, 0.2); b.update(1 / 60, 3 + i / 60, { v: 0.95, speed: 3.4, air: true, vy: 2.4, flap: false, mood: '', yaw: 0.8 }); w.focus.x = 3.4 + 1.35; w.focus.y = 0.1; w.update(1 / 60, 3 + i / 60, run, b, 0.6); } b.root.position.set(run.x, run.y, 0.22);
  for (let i = 0; i < 4; i++) w.bits.add('arc', run.x + 0.95 + i * 0.36, run.y + 0.72, 0.7, { s: 0.45 + i * 0.2, a: 1 - i * 0.2, col: '#fff3c4' }); w.bits.update(0.001); for (const p of w.bits.p) p.t = 0.3; w.bits.update(0.001); r.render(w.scene, w.camera);
  const o = document.createElement('canvas'); o.width = S; o.height = H; o.getContext('2d').drawImage(r.domElement, 0, 0); r.dispose(); r.forceContextLoss();
  try { const q = await new Promise(f => o.toBlob(f, 'image/jpeg', 0.88)); await (await caches.open('shots')).put(KEY, new Response(q)); } catch { /* private mode: render again next time */ }
  return o;
}
async function kept() { try { const q = await (await caches.open('shots')).match(KEY); return q ? await createImageBitmap(await q.blob()) : null; } catch { return null; } }
export async function drawPreview(canvas) {
  shot ||= kept().then(k => k || render()); const s = await shot, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); const k = Math.max(canvas.width / s.width, canvas.height / s.height);
  canvas.getContext('2d').drawImage(s, (canvas.width - s.width * k) / 2, (canvas.height - s.height * k) / 2, s.width * k, s.height * k);
}
