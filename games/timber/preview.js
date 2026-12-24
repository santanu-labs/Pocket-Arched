// Timber — a still for the arcade's tiles: the game's own table on the porch, rendered once and then kept as a picture.
const KEY = '/shots/timber-1.jpg';
let shot = null;
async function render() {
  const [THREE, { Stage, FRIEND_SPOTS }, { Backdrop }, { Critter }] = await Promise.all([import('/vendor/three.min.js'), import('./stage.js'), import('./worlds.js'), import('./critters.js')]);
  const S = 1200, H = 760, c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(S, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false;
  const st = new Stage(r), b = new Backdrop(r); st.fit(S, H); st.setWorld(0, true); st.props.forEach(p => { p.visible = true; });
  // come in closer than the game does, so the wood and the animals read at tile size
  const cam = st.camera; cam.fov = 27; cam.aspect = S / H; cam.near = 1; cam.far = 90; cam.position.set(0, 14.5, 13.5); cam.lookAt(0, 0, -2.6); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = 0.3; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  const e = new THREE.Vector3(0, -0.42, -7.7).project(cam); b.resize(S, H, 1.4, (1 - e.y) / 2);
  const rows = ['011.22333', '01..2.0.3', '.1322100.', '33.2.1.02', '3..00.122', '.311.0.12'], who = { 13: 'squirrel', 30: 'robin' };
  rows.forEach((q, y) => [...q].forEach((v, x) => { if (v === '.') return; const m = st.block(+v, who[y * 9 + x], (x * 3 + y * 5) % 8); m.position.set(x - 4, 0.3, y - 4); st.scene.add(m); }));
  [['robin', 0, 0.35], ['squirrel', 1, -0.3], ['hedgehog', 2, 0.4], ['fox', 3, -0.4]].forEach(([id, k, yaw]) => { const x = new Critter(id); x.settle({ p: FRIEND_SPOTS[k].p, yaw }); x.update(0.016, 1); st.scene.add(x.root); });
  r.clear(); b.render(3, 0); r.clearDepth(); r.render(st.scene, cam);
  const o = document.createElement('canvas'); o.width = S; o.height = H; o.getContext('2d').drawImage(c, 0, 0); r.dispose(); r.forceContextLoss();
  try { const blob = await new Promise(f => o.toBlob(f, 'image/jpeg', 0.88)); await (await caches.open('shots')).put(KEY, new Response(blob)); } catch { /* private mode: render again next time */ }
  return o;
}
async function kept() { try { const q = await (await caches.open('shots')).match(KEY); return q ? await createImageBitmap(await q.blob()) : null; } catch { return null; } }
export async function drawPreview(canvas) {
  shot ||= kept().then(k => k || render()); const s = await shot, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); const k = Math.max(canvas.width / s.width, canvas.height / s.height);
  canvas.getContext('2d').drawImage(s, (canvas.width - s.width * k) / 2, (canvas.height - s.height * k) * 0.35, s.width * k, s.height * k);
}
