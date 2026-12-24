// Dino Dash — a still frame of the game for the arcade's tiles, drawn by the game's own renderer.
import { World } from './world.js';
import { createRenderer } from './render.js';
import { SKINS } from './config.js';

export function drawPreview(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const off = document.createElement('canvas');
  const R = createRenderer(off);
  R.resize(w / 0.72, h / 0.72, dpr);   // draw wider, then keep the left 72% so the dino is bigger
  const world = new World();
  world.viewW = R.viewW;
  world.reset(1236, true);
  Object.assign(world, { biome: 1, biomePrev: 1, biomeT0: -99, boundary: -1e9, biomeCam0: -1e9, attractBiomeT: -999 });
  const none = { jumpPressed: false, jumpHeld: false, duckHeld: false };
  for (let i = 0; i < 240; i++) world.update(1 / 120, none);
  const x = world.dinoX();
  world.obstacles.length = 0; world.gems.length = 0; world.particles.length = 0;
  const stump = world.ground('stump', 0.2, 150); stump.x = x - 22; stump.biome = 1; world.obstacles.push(stump);
  const log = world.ground('log', 0.2, 150); log.x = x + 470; log.biome = 1; world.obstacles.push(log);
  for (let i = 0; i < 5; i++) { const t = i / 4; world.gem(x + 120 + t * 170, 70 + Math.sin(t * Math.PI) * 40); }
  Object.assign(world.d, { y: 92, prevY: 92, vy: 40, air: 1, onGround: false, phase: 0.9, blink: 1 });
  world.prevCam = world.cam;
  R.draw(world, 1, 3.2, SKINS[0]);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.getContext('2d').drawImage(off, 0, off.height * 0.2, off.width * 0.72, off.height * 0.72, 0, 0, canvas.width, canvas.height);
}
