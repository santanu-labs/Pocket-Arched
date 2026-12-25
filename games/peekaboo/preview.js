// Peekaboo Safari — a still for the arcade's tiles, rendered once and then kept as a picture.
const KEY = '/shots/peekaboo-1.jpg'; let shot = null;
async function render() {
  const [THREE, { Door, Meadow, Prop, polar, facing }, { Critter }, { environment }] = await Promise.all([import('/vendor/three.min.js'), import('./scenery.js'), import('/games/timber/critters.js'), import('/games/timber/worlds.js')]);
  const S = 1200, H = 760, c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(S, H, false); r.autoClear = false; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(44, S / H, 0.12, 1200); cam.rotation.x = -0.1; cam.updateMatrixWorld(); const sun = new THREE.DirectionalLight('#fff1da', 2.7); sun.position.set(3, 7, 4); s.add(sun, new THREE.HemisphereLight('#f2f5ff', '#a58a70', 1.7)); s.environment = environment(r, 0); s.environmentIntensity = 0.6;
  const d = new Door(r, s); d.resize(S, H); d.place(0, 2); d.grow = d.growTo = 1; d.open = d.to = 1; d.update(0, 1);
  const put = (id, a, dist, y, yaw = 0) => { const x = new Critter(id), p = polar(a, dist, y); x.settle({ p, yaw: facing(p) + yaw }); x.update(0.016, 1.2); s.add(x.root); };
  const prop = (k, a, dist, y) => { const p = new Prop(k, polar(a, dist, y)); p.k = 1; p.update(0, 0); s.add(p.root); };
  prop('stump', -0.44, 5, -2.5); put('squirrel', -0.44, 5.7, -2.5 + 0.95); prop('branch', 0.46, 5.2, -0.3); put('owl', 0.46, 5.2, -0.27); put('fox', 0.27, 4.4, -2.5, -0.3); put('dragon', -0.13, 4.9, -2.5, 0.25); put('rabbit', -0.62, 5.4, -2.5, 0.4);
  d.peer(cam, 3); r.setRenderTarget(null); r.clear(); new Meadow().render(r, 0, cam, 3); r.clearDepth(); r.render(s, cam);
  const o = document.createElement('canvas'); o.width = S; o.height = H; const g = o.getContext('2d'); g.drawImage(c, 0, 0); r.dispose(); r.forceContextLoss();
  try { const b = await new Promise(f => o.toBlob(f, 'image/jpeg', 0.88)); await (await caches.open('shots')).put(KEY, new Response(b)); } catch { /* private mode: render again next time */ }
  return o;
}
async function kept() { try { const q = await (await caches.open('shots')).match(KEY); return q ? await createImageBitmap(await q.blob()) : null; } catch { return null; } }
export async function drawPreview(canvas) {
  shot ||= kept().then(k => k || render()); const s = await shot, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); const k = Math.max(canvas.width / s.width, canvas.height / s.height);
  canvas.getContext('2d').drawImage(s, (canvas.width - s.width * k) / 2, (canvas.height - s.height * k) / 2, s.width * k, s.height * k);
}
