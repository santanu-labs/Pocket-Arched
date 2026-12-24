// Dino Dash — game loop, input, menus and saving.
import { T, BIOMES, SKINS } from './config.js';
import { World } from './world.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { drawDinoPreview } from './dino.js';
import { store, scores, registerOffline, keepData } from '/shared/arcade.js';

const GAME = 'dino-dash';
const S = store(GAME);
const prog = Object.assign({ amber: 0, runs: 0, nearMisses: 0, bestCombo: 0, distance: 0, skin: 'moss', hints: 0 }, S.get('progress', {}));
const settings = Object.assign({ sfx: true, music: true }, S.get('settings', {}));
const save = () => S.set('progress', prog);

const $ = id => document.getElementById(id);
const canvas = $('game');
const world = new World();
const R = createRenderer(canvas);
const audio = createAudio(settings);
R.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
R.debug = new URLSearchParams(location.search).has('boxes');

const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
const unlocked = s => prog.amber >= s.need;
if (!unlocked(skinById(prog.skin))) prog.skin = 'moss';

let state = 'title';
let runAmber0 = prog.amber;   // lifetime amber when this run began
let acc = 0, last = performance.now() / 1000, hitstop = 0, slow = { t: 0, k: 1 }, dieT = 0;
const input = { jumpPressed: false, jumpHeld: false, duckHeld: false };
const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);

// ---------- layout ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  R.resize(w, h, window.devicePixelRatio || 1);
  world.viewW = R.viewW;
  world.speedScale = Math.min(1, Math.max(0.82, R.viewW / T.VIEW_W));
}
window.addEventListener('resize', resize);
resize();

// ---------- HUD ----------
const hud = { score: $('score'), hi: $('hi'), amber: $('amberN'), combo: $('combo') };
let shown = { score: -1, amber: -1, combo: -1 };
const pad = n => String(Math.floor(n)).padStart(5, '0');
function updateHud() {
  const sc = Math.floor(world.score);
  if (sc !== shown.score) { hud.score.textContent = pad(sc); shown.score = sc; }
  const best = Math.max(scores.best(GAME), state === 'playing' ? sc : 0);
  hud.hi.textContent = 'HI ' + pad(best);
  const am = state === 'title' ? prog.amber : world.amber;
  if (am !== shown.amber) { hud.amber.textContent = am; shown.amber = am; }
  const cb = state === 'playing' ? world.combo : 0;
  if (cb !== shown.combo) {
    shown.combo = cb; hud.combo.hidden = cb === 0;
    if (cb) { hud.combo.textContent = `×${world.mult.toFixed(1)} combo`; hud.combo.classList.remove('pop'); void hud.combo.offsetWidth; hud.combo.classList.add('pop'); }
  }
  if (cb) hud.combo.style.setProperty('--left', Math.max(0, world.comboT / T.COMBO_TIME));
}

let bannerTimer = 0;
function banner(text, kind = '') {
  const b = $('banner');
  b.textContent = text; b.className = 'banner show ' + kind;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { b.className = 'banner'; }, 2200);
}

// ---------- screens ----------
function show(id) {
  for (const s of ['title', 'paused', 'over']) $(s).hidden = s !== id;
  document.body.dataset.state = state;
}

function buildSkins() {
  const wrap = $('skins'); wrap.innerHTML = '';
  for (const s of SKINS) {
    const open = unlocked(s);
    const b = document.createElement('button');
    b.className = 'skin' + (prog.skin === s.id ? ' on' : '') + (open ? '' : ' locked');
    b.setAttribute('aria-label', open ? `${s.name} skin${prog.skin === s.id ? ', selected' : ''}` : `${s.name} skin, locked: collect ${s.need} amber`);
    b.innerHTML = `<canvas></canvas><span class="name">${s.name}</span>` + (open ? '' : `<span class="need"><i class="gem"></i>${s.need}</span>`);
    b.addEventListener('click', () => {
      if (!open) { audio.unlock(); banner(`${s.need - prog.amber} more amber unlocks ${s.name}`); return; }
      prog.skin = s.id; save(); audio.unlock(); audio.click(); buildSkins();
    });
    wrap.appendChild(b);
    requestAnimationFrame(() => drawDinoPreview(b.querySelector('canvas'), s, { locked: !open }));
  }
}

function refreshTitle() {
  $('tBest').textContent = scores.best(GAME).toLocaleString();
  $('tRuns').textContent = prog.runs.toLocaleString();
  $('tAmber').textContent = prog.amber.toLocaleString();
  buildSkins();
  syncSound();
}

function syncSound() {
  for (const k of ['sfx', 'music']) {
    const b = document.querySelectorAll(`[data-sound="${k}"]`);
    b.forEach(el => { el.setAttribute('aria-pressed', String(settings[k])); el.classList.toggle('off', !settings[k]); });
  }
}
document.querySelectorAll('[data-sound]').forEach(el => el.addEventListener('click', e => {
  e.stopPropagation();
  const k = el.dataset.sound; settings[k] = !settings[k]; S.set('settings', settings);
  audio.unlock(); audio.set(k, settings[k]);
  if (k === 'music' && settings.music && state === 'playing') audio.startMusic();
  syncSound();
}));

function toTitle() {
  state = 'title';
  world.reset(7, true);
  refreshTitle(); show('title');
  audio.stopMusic();
}

function start() {
  audio.unlock();
  world.reset(undefined, false);
  acc = 0; hitstop = 0; slow = { t: 0, k: 1 }; dieT = 0;
  input.jumpPressed = input.jumpHeld = input.duckHeld = false;
  runAmber0 = prog.amber;
  state = 'playing'; show(null);
  shown = { score: -1, amber: -1, combo: -1 };
  if (settings.music) audio.startMusic();
  if (prog.hints < 3) { $('hints').classList.add('show'); setTimeout(() => $('hints').classList.remove('show'), 5200); }
  keepData();
}

function pause() { if (state !== 'playing') return; state = 'paused'; show('paused'); audio.stopMusic(); }
function resume() { if (state !== 'paused') return; state = 'playing'; show(null); last = performance.now() / 1000; if (settings.music) audio.startMusic(); }

function gameOver() {
  state = 'over';
  const sc = Math.floor(world.score);
  const before = SKINS.filter(sk => runAmber0 >= sk.need).length;   // amber itself is banked as it is picked up
  prog.runs++; prog.nearMisses += world.nearMisses;
  prog.bestCombo = Math.max(prog.bestCombo, world.bestCombo); prog.distance += Math.round(world.cam / 10);
  prog.hints++;
  save();
  const res = scores.submit(GAME, sc, { amber: world.amber, biome: BIOMES[world.biome].id });
  const newly = SKINS.filter(unlocked).slice(before);
  $('oScore').textContent = sc.toLocaleString();
  $('oBest').textContent = res.best.toLocaleString();
  $('oNew').hidden = !res.isBest;
  $('oAmber').textContent = '+' + world.amber;
  $('oNear').textContent = world.nearMisses;
  $('oCombo').textContent = world.bestCombo ? '×' + (1 + world.bestCombo * 0.2).toFixed(1) : '—';
  $('oBiome').textContent = BIOMES[world.biome].name;
  const un = $('oUnlock');
  un.hidden = newly.length === 0;
  if (newly.length) un.textContent = `New skin unlocked: ${newly.map(s => s.name).join(', ')}! Pick it on the start screen.`;
  else {
    const next = SKINS.find(s => !unlocked(s));
    un.hidden = !next;
    if (next) { un.textContent = `${next.need - prog.amber} more amber unlocks ${next.name}`; un.classList.add('soft'); }
  }
  if (newly.length) un.classList.remove('soft');
  show('over');
  if (res.isBest) { setTimeout(() => audio.best(), 250); }
  overAt = performance.now();
}
let overAt = 0;

// ---------- events from the world ----------
function handle(events) {
  for (const e of events) {
    switch (e.type) {
      case 'jump': audio.jump(); break;
      case 'land': { const k = Math.min(1, e.impact / 1300); audio.land(k); if (k > 0.75) R.shake(0.12); break; }
      case 'gem': {
        // bank every piece at once, so leaving mid-run never loses it
        const had = SKINS.filter(unlocked).length;
        prog.amber++; save();
        const open = SKINS.filter(unlocked);
        if (open.length > had) banner(`${open[open.length - 1].name} unlocked!`, 'big');
        audio.gem(e.streak); $('amber').classList.remove('bump'); void $('amber').offsetWidth; $('amber').classList.add('bump');
        break;
      }
      case 'nearMiss':
        audio.nearMiss(e.combo); slow = { t: 0.13, k: 0.45 }; R.shake(0.14);
        navigator.vibrate?.(8);
        break;
      case 'milestone':
        audio.milestone(); R.flashOnce(0.16, [255, 236, 190]); banner(e.value.toLocaleString() + '!', 'big');
        world.d.mouth = 1; setTimeout(() => { world.d.mouth = 0; }, 700);
        break;
      case 'biome': if (!world.attract) banner('Entering ' + BIOMES[e.biome].name); break;
      case 'die':
        audio.die(); hitstop = 0.07; slow = { t: 0.8, k: 0.35 }; R.shake(0.85); R.flashOnce(0.22, [255, 80, 60]);
        navigator.vibrate?.([30, 40, 30]);
        state = 'dying'; dieT = 0;
        break;
    }
  }
}

// ---------- loop ----------
function frame(ms) {
  const now = ms / 1000;
  const dt = Math.min(0.1, Math.max(0, now - last)); last = now;
  if (state !== 'paused') {
    let k = 1;
    if (hitstop > 0) { hitstop -= dt; k = 0; }
    else if (slow.t > 0) { slow.t -= dt; k = slow.k; }
    acc += dt * k;
    let n = 0;
    while (acc >= T.STEP && n < 14) {
      world.update(T.STEP, input);
      input.jumpPressed = false;
      handle(world.events);
      acc -= T.STEP; n++;
    }
    if (n === 14) acc = 0;
    if (state === 'dying' && (dieT += dt) > 1.0) gameOver();
    if (state === 'playing') audio.setIntensity(world.difficulty, world.biome);
  }
  R.draw(world, acc / T.STEP, now, skinById(prog.skin));
  updateHud();
  requestAnimationFrame(frame);
}

// ---------- input ----------
const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK_KEYS = new Set(['ArrowDown', 'KeyS']);
function press() { if (!input.jumpHeld) input.jumpPressed = true; input.jumpHeld = true; }
window.addEventListener('keydown', e => {
  if (e.repeat && JUMP_KEYS.has(e.code)) { e.preventDefault(); return; }
  if (state === 'title' && (JUMP_KEYS.has(e.code) || e.code === 'Enter')) { e.preventDefault(); start(); press(); return; }
  if (state === 'over' && (JUMP_KEYS.has(e.code) || e.code === 'Enter') && performance.now() - overAt > 450) { e.preventDefault(); start(); return; }
  if (state === 'paused' && (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Space')) { e.preventDefault(); resume(); return; }
  if (state !== 'playing') return;
  if (JUMP_KEYS.has(e.code)) { e.preventDefault(); press(); }
  else if (DUCK_KEYS.has(e.code)) { e.preventDefault(); input.duckHeld = true; }
  else if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
window.addEventListener('keyup', e => {
  if (JUMP_KEYS.has(e.code)) input.jumpHeld = false;
  if (DUCK_KEYS.has(e.code)) input.duckHeld = false;
});

// touch & mouse: tap = jump (hold = higher); hold the lower-left pad or swipe down = duck
const pointers = new Map();
function inDuckZone(x, y) { return touch && x < window.innerWidth * 0.3 && y > window.innerHeight * 0.45; }
canvas.addEventListener('pointerdown', e => {
  if (state !== 'playing') return;
  e.preventDefault();
  audio.unlock();
  const duck = inDuckZone(e.clientX, e.clientY);
  pointers.set(e.pointerId, { y: e.clientY, t: performance.now(), duck });
  if (duck) input.duckHeld = true; else press();
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p || p.duck) return;
  if (e.clientY - p.y > 34 && performance.now() - p.t < 400) { p.duck = true; input.jumpHeld = false; input.duckHeld = true; }
});
function release(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  const any = [...pointers.values()];
  if (!any.some(q => q.duck)) input.duckHeld = false;
  if (!any.some(q => !q.duck)) input.jumpHeld = false;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', e => e.preventDefault());
$('over').addEventListener('pointerdown', e => {
  if (e.target.closest('button, a')) return;
  if (performance.now() - overAt > 450) start();
});

$('play').addEventListener('click', start);
$('again').addEventListener('click', start);
$('toSkins').addEventListener('click', toTitle);
$('pause').addEventListener('click', e => { e.stopPropagation(); state === 'playing' ? pause() : resume(); });
$('resume').addEventListener('click', resume);
$('restart').addEventListener('click', start);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); save(); } });
window.addEventListener('pagehide', save);
window.addEventListener('blur', pause);

registerOffline(undefined, { reloadOnUpdate: () => state !== 'playing' && state !== 'dying' && state !== 'paused' });
toTitle();
requestAnimationFrame(frame);

// for automated checks
window.__dino = { world, R, start, get state() { return state; }, input, prog };
