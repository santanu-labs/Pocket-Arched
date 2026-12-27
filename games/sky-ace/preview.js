// Sky Ace — a still frame for the arcade's tiles, rendered once by the game's own world and jet,
// then kept as a picture so resizing the page never rebuilds the 3D scene.
import * as THREE from '/vendor/three.min.js';
import { U, LIGHT, sunDir, createSky, createEnvironment, makeNoiseTexture } from './sky.js';
import { createTerrain } from './terrain.js';
import { createJet } from './jet.js';
import { groundAt } from './land.js';
import { createVolumetric } from './clouds.js';
import { createForest } from './forest.js';
import { createPost } from './post.js';

const KEY = '/shots/sky-ace-2.jpg';

let shot = null;

function render() {
  const W = 1280, H = 720;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(W, H, false);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(createSky());
  const nt = makeNoiseTexture(), terrain = createTerrain(nt), forest = createForest(nt), post = createPost(r, createVolumetric(nt)); scene.add(terrain.group, forest.mesh);
  scene.environment = createEnvironment(r);
  const sun = new THREE.DirectionalLight(LIGHT.sun.clone().multiplyScalar(1 / 2.6), 2.6); sun.position.copy(sunDir); scene.add(sun);
  scene.add(new THREE.HemisphereLight(LIGHT.sky, LIGHT.bounce, 1.1));

  // the jet banking over the first valley, seen from behind and to the left
  const jet = createJet();
  const p = new THREE.Vector3(300, 1500, -700);
  jet.root.position.copy(p);
  jet.root.quaternion.setFromEuler(new THREE.Euler(0.06, 0.12, 0.62, 'YXZ'));
  jet.animate(1, 0.3, { alpha: 6, rollRate: 0, eng: 0.95, ab: 0.75, airbrake: false }, { pitch: 0.2, yaw: 0 });
  scene.add(jet.root);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.5, 90000);
  cam.position.copy(p).add(new THREE.Vector3(-5, 7.5, 20).applyQuaternion(jet.root.quaternion));
  cam.lookAt(p.clone().add(new THREE.Vector3(2.5, 0.5, -6).applyQuaternion(jet.root.quaternion)));
  U.uCam.value.copy(cam.position);
  for (let i = 0; i < 8; i++) { terrain.update(cam.position, 60); forest.update(cam.position, 60); }
  post.render(scene, cam, 0.016, { steps: 40, div: 3, blur: 0, heat: 0.7 });
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  out.getContext('2d').drawImage(c, 0, 0);
  r.dispose(); r.forceContextLoss();
  out.toBlob(async b => { try { await (await caches.open('shots')).put(KEY, new Response(b)); } catch { /* private mode */ } }, 'image/jpeg', 0.88);
  return out;
}

async function kept() { try { const q = await (await caches.open('shots')).match(KEY); return q ? await createImageBitmap(await q.blob()) : null; } catch { return null; } }
export async function drawPreview(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  shot ||= kept().then(k => k || render()); const pic = await shot;
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  // cover-fit the 16:9 picture
  const s = Math.max(canvas.width / pic.width, canvas.height / pic.height);
  const dw = pic.width * s, dh = pic.height * s;
  canvas.getContext('2d').drawImage(pic, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
}
