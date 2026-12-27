// Sky Ace — the game: world, jet, cameras, modes, screens and the main loop.
import * as THREE from '/vendor/three.min.js';
import { STEP, START, REALISM, KT } from './config.js';
import { Aircraft } from './flight.js';
import { groundAt } from './land.js';
import { U, sunDir, LIGHT, createSky, createClouds, createEnvironment, makeNoiseTexture } from './sky.js';
import { createTerrain } from './terrain.js';
import { createJet } from './jet.js';
import { createRibbon, createVaporCone } from './effects.js';
import { createVolumetric } from './clouds.js';
import { createForest } from './forest.js';
import { createParticles, KIND } from './particles.js';
import { createPost } from './post.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createCourse } from './course.js';
import { createHunt, HUNT } from './hunt.js';
import { createTargets } from './targets.js';
import { store, scores, registerOffline } from '/shared/arcade.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------- saved settings and records ----------------
const S = store('sky-ace');
const isTouch = matchMedia('(pointer: coarse)').matches;
const settings = Object.assign({ realism: 'pilot', control: null, invert: false, sens: 1, sound: true, view: 'chase', gfx: 'auto', auto: 2 }, S.get('settings', {}));
if (!settings.control) settings.control = isTouch ? ('DeviceOrientationEvent' in window ? 'tilt' : 'touch') : 'keys';
const best = S.get('best', {});            // per realism: { time, rings, medal }
const bestHunt = S.get('hunt', {});       // per realism: { score, wave, medal }
const stats = S.get('stats', { flights: 0, seconds: 0, km: 0 });
const saveSettings = () => S.set('settings', settings);

// ---------------- renderer, scene, world ----------------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const maxDpr = Math.min(2, devicePixelRatio || 1);
let dpr = isTouch ? Math.min(maxDpr, 1.6) : maxDpr;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 90000);
const noiseTex = makeNoiseTexture();
scene.add(createSky());
const terrain = createTerrain(noiseTex); scene.add(terrain.group);
const clouds = createClouds(); scene.add(clouds);
scene.environment = createEnvironment(renderer);
const sunLight = new THREE.DirectionalLight(LIGHT.sun.clone().multiplyScalar(1 / 2.6), 2.6);
sunLight.position.copy(sunDir); scene.add(sunLight);
scene.add(new THREE.HemisphereLight(LIGHT.sky, LIGHT.bounce, 1.1));

const jet = createJet(); scene.add(jet.root);
const vapor = createVaporCone(); jet.root.add(vapor);
const tipL = createRibbon({ max: 80, width: 0.2, spread: 2, life: 0.8, opacity: 0.8 });
const tipR = createRibbon({ max: 80, width: 0.2, spread: 2, life: 0.8, opacity: 0.8 });
const contrail = createRibbon({ max: 220, width: 1.1, spread: 7, life: 11, opacity: 0.7, every: 0.05 });
scene.add(tipL.mesh, tipR.mesh, contrail.mesh);
const forest = createForest(noiseTex); scene.add(forest.mesh);
const dust = createParticles(noiseTex); scene.add(dust.group);
const volumetric = createVolumetric(noiseTex), post = createPost(renderer, volumetric);
// 2 = everything, 1 = lighter clouds, 0 = flat clouds and no film effects
const LEVEL = [null, { steps: 24, div: 4 }, { steps: 40, div: 3 }];
const level = () => settings.gfx === 'auto' ? settings.auto : settings.gfx === 'high' ? 2 : 0;
const course = createCourse(20); scene.add(course.group); course.group.visible = false;

const hunt = createHunt(groundAt), targets = createTargets(dust); scene.add(targets.group); jet.root.add(targets.rails); targets.group.visible = targets.rails.visible = false;

const ac = new Aircraft('arcade');
const input = createInput(settings);
const audio = createAudio(); audio.enabled = settings.sound;
const hud = createHud($('hud'));

// ---------------- state ----------------
let state = 'title';          // title | flying | paused | over
let mode = 'rings';           // rings | hunt | free
let view = settings.view;
let tSim = 0, flightT = 0, acc = 0, lastNow = performance.now();
let crashAt = 0, overReason = null, penalty = 0, missCount = 0;
let flash = null, flashUntil = 0, flashColor = null, message = null, messageUntil = 0;
let shake = 0, wakeLock = null, flashSub = null, simK = 1;

const prevPos = new THREE.Vector3(), curPos = new THREE.Vector3(), prevQ = new THREE.Quaternion(), curQ = new THREE.Quaternion();
const jetPos = new THREE.Vector3(), jetQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const m4 = new THREE.Matrix4(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3();
function acQuat(q) { ax.fromArray(ac.rb); ay.fromArray(ac.ub); az.fromArray(ac.fb).negate(); m4.makeBasis(ax, ay, az); return q.setFromRotationMatrix(m4); }

function startPose() {
  if (mode === 'rings') {
    const y = Math.max(650, groundAt(0, 2600) + 380);
    return { x: 0, y, z: 2600, heading: 0, speed: 215, throttle: 0.72 };
  }
  if (mode === 'hunt') { const y = Math.max(1400, groundAt(0, 2600) + 600); return { x: 0, y, z: 2600, heading: 0, speed: 225, throttle: 0.76 }; }
  return { ...START };
}

function place(pose) {
  ac.reset(pose);
  input.reset(pose.throttle);
  prevPos.fromArray(ac.pos); curPos.copy(prevPos); acQuat(prevQ); curQ.copy(prevQ);
  tipL.clear(); tipR.clear(); contrail.clear(); dust.clear(); post.cut();
  jet.root.visible = true; acc = 0;
  camLag.copy(prevQ); camInit = true;
}

// ---------------- the title screen flies itself ----------------
function autopilot() {
  const p = ac.pos, v = ac.vel;
  let need = 0;
  for (let t = 2; t <= 10; t += 2) need = Math.max(need, groundAt(p[0] + v[0] * t, p[2] + v[2] * t) + 520);
  const target = Math.max(need, 1250);
  const pitch = clamp((target - p[1]) * 0.0025 - v[1] * 0.025, -0.45, 0.6);
  const roll = Math.sin(tSim * 0.055) * 0.42 + Math.sin(tSim * 0.13) * 0.12;
  return { pitch, roll, yaw: 0, throttle: 0.74, airbrake: false };
}

// ---------------- simulation ----------------
const stepPrev = new THREE.Vector3(), stepCur = new THREE.Vector3();
function simulate(dt) {
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 30) {
    prevPos.fromArray(ac.pos); acQuat(prevQ);
    const flying = state === 'flying';
    const ctl = flying ? input.st : autopilot();
    const m0 = ac.mach || 0;
    stepPrev.fromArray(ac.pos);
    ac.step(STEP, ctl, groundAt);
    tSim += STEP;
    if (flying) {
      flightT += STEP;
      if (m0 < 1 && ac.mach >= 1) { audio.boom(); shake = Math.max(shake, 0.5); }
      if (mode === 'rings') { const at = course.next?.pos; const r = course.check(stepPrev, stepCur.fromArray(ac.pos)); if (r === 'hit' && at) dust.ring(at); if (r) onRing(r); }
      if (mode === 'hunt' && !ac.crashed) for (const e of hunt.step(STEP, ac)) onHunt(e);
      if (ac.crashed) { onCrash(); break; }
    } else if (ac.crashed && state === 'title') { place({ ...START, y: 1800 }); }
    acc -= STEP; n++;
  }
  if (n >= 30) acc = 0;
  curPos.fromArray(ac.pos); acQuat(curQ);
  return clamp(acc / STEP, 0, 1);
}

function onRing(r) {
  if (r === 'hit') { audio.ring(); showFlash(`${course.index}/${course.count}`, '#ffc24a'); }
  else { audio.miss(); penalty += 5; missCount++; showFlash('MISSED  +5 s', '#ff5a4e'); }
  if (course.done) finishCourse();
}
function showFlash(t, c, sub = null, sec = 1.4) { flash = t; flashColor = c; flashSub = sub; flashUntil = tSim + sec; }

const KNOCK = { drone: 'DRONE DOWN', gold: 'GOLDEN DRONE', balloon: 'POP' }, buzz = p => { try { navigator.vibrate?.(p); } catch {} };
function onHunt(e) {
  if (e.type === 'fire') { audio.launch(); shake = Math.max(shake, 0.25); buzz(30); }
  else if (e.type === 'nolock') { audio.empty(); showFlash('NO LOCK', '#ffc24a', 'Hold a target inside the circle', 1); }
  else if (e.type === 'empty') { audio.empty(); showFlash('RELOADING', '#ffc24a', null, 0.8); }
  else if (e.type === 'bust') {
    targets.bust(e); const near = 1 - smooth(60, 700, jetPos.distanceTo(tmpV.fromArray(e.at)));
    e.kind === 'balloon' ? audio.pop(e.mult) : audio.hit(e.kind === 'gold'); shake = Math.max(shake, near * 0.8); buzz(e.kind === 'balloon' ? 20 : 45);
    showFlash(`${e.how === 'pop' ? 'FLEW THROUGH IT' : e.how === 'bump' ? 'RAMMED' : e.long ? 'LONG SHOT' : KNOCK[e.kind]}  +${e.pts}`, e.kind === 'gold' ? '#ffd84a' : '#8affb6', `+${e.time} s${e.mult > 1 ? `  ·  ×${e.mult} chain` : ''}`);
  }
  else if (e.type === 'ground') { const at = new THREE.Vector3(...e.at); dust.explode(at, tmpV.set(0, 0, 0), 0.22); }
  else if (e.type === 'flare') { targets.flares(e); showFlash('DECOY FLARES', '#ff5a4e', 'It shook off your missile', 1.2); }
  else if (e.type === 'cleared') { audio.wave(); showFlash(`WAVE ${e.n} CLEAR  +${e.pts}`, '#ffd84a', `+${e.time} s`, 1.8); }
  else if (e.type === 'wave') showFlash(`WAVE ${e.n}`, '#ffc24a', e.n % 3 === 0 ? 'A golden drone is out there' : e.n === 2 ? 'Drones move: keep them in the circle' : e.n === 5 ? 'Drones now carry decoy flares' : null, 2.2);
  else if (e.type === 'over') { state = 'over'; overReason = 'time'; crashAt = tSim + 0.8; audio.finish(); }
}
function fire() { if (state === 'flying' && mode === 'hunt' && !ac.crashed && ac.glocT <= 0) hunt.fire(ac); }
function showMessage(t, sec = 4) { message = t; messageUntil = tSim + sec; }

// ---------------- cameras ----------------
const camLag = new THREE.Quaternion();
let camInit = true, orbitA = 0, crashCam = null;
const fwd = new THREE.Vector3(), upv = new THREE.Vector3(), offs = new THREE.Vector3(), look = new THREE.Vector3();

function updateCamera(dt) {
  if (state === 'title') {
    orbitA += dt * 0.11;
    const r = 30;
    offs.set(Math.sin(orbitA) * r, 5 + Math.sin(orbitA * 0.7) * 3, Math.cos(orbitA) * r).applyQuaternion(jetQ);
    camera.position.copy(jetPos).add(offs);
    camera.up.set(0, 1, 0);
    camera.lookAt(jetPos);
    camera.fov = 50;
  } else if (view === 'cockpit' && !ac.crashed) {
    camera.position.copy(jetPos).add(offs.set(0, 0.92, -3.3).applyQuaternion(jetQ));
    camera.quaternion.copy(jetQ);
    const g = ac.n - 1;
    camera.rotateX(-clamp(g * 0.004, -0.02, 0.04));      // the head sags under G
    camera.fov = 72;
  } else {
    if (camInit) { camLag.copy(jetQ); camInit = false; }
    camLag.slerp(jetQ, 1 - Math.exp(-dt / 0.14));
    const g = clamp(ac.n - 1, -3, 8);
    offs.set(0, 4.4 - g * 0.18, 20 + g * 0.3).applyQuaternion(camLag);
    if (ac.crashed) {
      // hold the camera where it was and watch the fireball, drifting back a little
      if (!crashCam) crashCam = camera.position.clone().addScaledVector(tmpV.subVectors(camera.position, jetPos).normalize(), 40).add(tmpV2.set(0, 25, 0));
      camera.position.copy(crashCam); camera.up.set(0, 1, 0); camera.lookAt(jetPos);
      camera.fov = 55; camera.updateProjectionMatrix();
      return;
    }
    crashCam = null;
    camera.position.copy(jetPos).add(offs);
    fwd.set(0, 0, -1).applyQuaternion(camLag); upv.set(0, 1, 0).applyQuaternion(camLag);
    look.copy(jetPos).addScaledVector(fwd, 40).addScaledVector(upv, 3.4);
    camera.up.copy(upv);
    camera.lookAt(look);
    camera.fov = 58 + 10 * smooth(0.5, 1.4, ac.mach || 0) + 3 * ac.ab;
  }
  // keep the camera out of the ground
  const gy = groundAt(camera.position.x, camera.position.z) + 2;
  if (camera.position.y < gy) camera.position.y = gy;
  // shake: buffet, afterburner rumble, sonic boom, crash
  const k = (ac.buffet || 0) * 0.006 + (ac.ab || 0) * 0.0012 + shake * 0.02;
  if (k > 0) camera.rotateZ((Math.random() - 0.5) * k * 2), camera.rotateX((Math.random() - 0.5) * k);
  shake = Math.max(0, shake - dt * 1.2);
  camera.updateProjectionMatrix();
}

// ---------------- HUD numbers ----------------
const proj = new THREE.Vector3();
function project(p) {
  proj.copy(p).project(camera);
  const vis = proj.z < 1 && tmpV2.subVectors(p, camera.position).dot(fwd.set(0, 0, -1).applyQuaternion(camera.quaternion)) > 0;
  return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, vis, onScreen: vis && Math.abs(proj.x) < 0.98 && Math.abs(proj.y) < 0.98 };
}
const fmtTime = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

function warnings() {
  const p = ac.pos, v = ac.vel, w = { pullUp: false, stall: false, slow: false, bingo: false, overG: false, damage: 0, gcas: false, muffle: 0 };
  if (state !== 'flying' || ac.crashed) return w;
  for (let t = 1; t <= 6; t += 1) {
    const x = p[0] + v[0] * t, y = p[1] + v[1] * t, z = p[2] + v[2] * t;
    if (y < groundAt(x, z) + 25) { w.pullUp = t <= Math.max(3, 6 - ac.V / 120); break; }
  }
  const r = ac.readout;
  w.stall = ac.stalled || (ac.R.stall && r.kias < 115);
  w.slow = !w.stall && r.kias < 140;
  w.bingo = ac.R.fuel && ac.fuel < 600;
  w.overG = ac.overG;
  w.damage = ac.damage > 0.04 ? Math.min(99, Math.round(ac.damage * 100)) : 0;
  w.gcas = ac.gcasOn && ac.glocT <= 0;
  w.muffle = smooth(0.85, 1.0, ac.gStress) || (ac.glocT > 0 ? 1 : 0);
  return w;
}

function hudFrame() {
  const r = ac.readout;
  const cf = fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const cu = tmpV.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const cr = tmpV2.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const camPitch = Math.asin(clamp(cf.y, -1, 1)), camRoll = Math.atan2(-cr.y, cu.y);
  const ppd = (innerHeight / 2) / Math.tan(camera.fov * Math.PI / 360) * Math.PI / 180;
  const fpm = project(look.copy(jetPos).addScaledVector(new THREE.Vector3().fromArray(ac.vh), 3000));
  const nose = project(look.copy(jetPos).addScaledVector(new THREE.Vector3().fromArray(ac.fb), 3000));
  let ring = null;
  if (mode === 'rings' && state === 'flying') {
    const nr = course.next;
    const time = flightT + penalty;
    ring = { time: fmtTime(time), idx: course.index + (nr ? 1 : 0), total: course.count, flash: tSim < flashUntil ? flash : null, flashColor };
    if (nr) {
      const pr = project(nr.pos);
      const d = camera.position.distanceTo(nr.pos);
      Object.assign(ring, pr, { dist: d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m', rad: course.RADIUS * (innerHeight / 2) / (Math.tan(camera.fov * Math.PI / 360) * d) });
      if (!pr.vis) { const c = tmpV.copy(nr.pos).project(camera); ring.x = innerWidth / 2 - c.x * innerWidth * 10; ring.y = innerHeight / 2 + c.y * innerHeight * 10; }
    }
  }
  let hg = null;
  if (mode === 'hunt' && state === 'flying') {
    const px = (innerHeight / 2) / Math.tan(camera.fov * Math.PI / 360), km = m => (m > 950 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m');
    const mark = t => { const p = look.set(t.prev[0] + (t.pos[0] - t.prev[0]) * simK, t.prev[1] + (t.pos[1] - t.prev[1]) * simK, t.prev[2] + (t.pos[2] - t.prev[2]) * simK), d = camera.position.distanceTo(p), o = project(p); if (!o.vis) { o.x = innerWidth - o.x; o.y = innerHeight - o.y; o.x = innerWidth / 2 + (o.x - innerWidth / 2) * 10; o.y = innerHeight / 2 + (o.y - innerHeight / 2) * 10; } return Object.assign(o, { d, dist: km(d), rad: (t.kind === 'balloon' ? 17 : 7) * px / d, kind: t.kind, inbound: !!t.hunted?.live, locking: t === hunt.lock.target }); };
    const list = hunt.targets.filter(t => t.alive).map(mark), L = hunt.lock, lm = L.target && list.find(t => t.locking), free = list.filter(t => !t.inbound);
    hg = { targets: list, lock: lm ? { ...lm, k: L.k, locked: L.locked } : null, arrow: free.length && !free.some(t => t.onScreen) ? free.reduce((a, b) => (a.d < b.d ? a : b)) : null, cone: HUNT.cone * ppd,
      time: hunt.time, clock: hunt.time < 15 ? hunt.time.toFixed(1) : fmtTime(hunt.time).replace(/\.\d$/, ''), score: hunt.score, wave: hunt.wave, left: hunt.left, mult: hunt.mult, chainK: hunt.chainK, ammo: hunt.ammo, reload: hunt.reload ? 1 - hunt.reload / HUNT.reload : 0, flash: tSim < flashUntil ? flash : null, sub: flashSub, flashColor };
    const b = $('fireBtn'), cls = L.locked && hunt.ammo ? 'locked' : hunt.ammo ? '' : 'none'; if (b.className !== cls) b.className = cls; if ($('ammo').textContent !== String(hunt.ammo)) $('ammo').textContent = hunt.ammo;
    const sec = Math.ceil(hunt.time); if (sec !== lastSec) { lastSec = sec; if (sec > 0 && sec <= 10) audio.tick(); }
  }
  const w = warnings(); if (hg) w.lock = hg.lock ? (hg.lock.locked ? 2 : 1) : 0;
  hud.draw({ hunt: hg, topRight: settings.control === 'tilt' ? 122 : 70,
    t: tSim, r, cockpit: view === 'cockpit' && state === 'flying' && !ac.crashed,
    camPitch, camRoll, ppd, fpm, nose, ring, warn: w,
    fuel: ac.R.fuel ? ac.fuel : null,
    gStress: ac.gStress, red: ac.red, ...vision(),
    cloud: cloudFog, message: tSim < messageUntil ? message : null, safe: safeArea(), touchUI: settings.control !== 'keys',
  });
  return w;
}

// What the pilot can see: colour drains, the tunnel closes, then black (still conscious);
// staying there ends in G-LOC, and coming round takes a few seconds.
let lastFilter = '', lastSec = 0;
function vision() {
  const st = ac.gStress;
  let black = smooth(0.93, 1.0, st), blackText = null, subText = null;
  let grey = smooth(0.3, 0.8, st);
  if (ac.glocT > 0) { black = 1; blackText = 'G-LOC'; subText = ac.gcasOn ? 'Pilot unconscious · Auto-GCAS is flying' : 'Pilot unconscious'; }
  else if (ac.glocRec > 0) {
    black = Math.max(black, clamp((ac.glocRec - 2) / 3, 0, 1)); grey = Math.max(grey, ac.glocRec / 5);
    if (black > 0.35) blackText = 'Coming round…';
  } else if (black > 0.9) { blackText = 'BLACKOUT'; subText = 'Ease off the stick'; }
  const f = grey > 0.02 ? `saturate(${(1 - 0.9 * grey).toFixed(2)}) brightness(${(1 - 0.3 * grey).toFixed(2)})` : '';
  if (f !== lastFilter) { canvas.style.filter = f; lastFilter = f; }
  return { black, blackText, subText, hideHud: black > 0.97 };
}

let safe = { t: 0, l: 0, r: 0 };
function safeArea() { return safe; }
function readSafe() {
  const cs = getComputedStyle($('safe'));
  safe = { t: parseFloat(cs.paddingTop) || 0, l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0 };
}

// ---------------- the frame ----------------
let cloudFog = 0, ftAvg = 16, lastTune = 0;
const tipPos = new THREE.Vector3(), nozPos = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - lastNow) / 1000; lastNow = now;
  const dt = Math.min(0.1, Math.max(0, rawDt));
  if (rawDt < 0.25) ftAvg += (rawDt * 1000 - ftAvg) * 0.05;     // a pause or a switch of app is not a slow frame
  if (state === 'flying') input.update(dt);
  const running = state === 'flying' || state === 'title' || state === 'over';
  const alpha = simK = running ? simulate(dt) : 1;
  jetPos.lerpVectors(prevPos, curPos, alpha); jetQ.slerpQuaternions(prevQ, curQ, alpha);
  jet.root.position.copy(jetPos); jet.root.quaternion.copy(jetQ);
  jet.root.visible = !ac.crashed && !(view === 'cockpit' && state === 'flying');
  const ctl = state === 'flying' ? input.st : { pitch: 0, yaw: 0 };
  jet.animate(dt, tSim, { alpha: ac.alpha, rollRate: ac.rollRate, eng: ac.eng, ab: ac.ab, airbrake: ac.airbrake }, ctl);

  updateCamera(dt);
  U.uCam.value.copy(camera.position);
  U.uTime.value = now / 1000;
  terrain.update(camera.position, state === 'title' ? 6 : 4);
  jet.root.updateMatrixWorld();
  fwd.fromArray(ac.fb);
  terrain.setShadow(jetPos, fwd, sunDir, groundAt);
  const lv = level(); clouds.visible = lv === 0; terrain.material.uniforms.uClouds.value = lv ? 1 : 0;
  forest.update(camera.position, state === 'title' ? 3 : 2);
  cloudFog = lv ? volumetric.inside(camera.position) * 0.5 : clouds.userData.inside(camera.position);

  // vapour: wingtip vortices under G, contrails up high, the cone at the sound barrier
  if (!ac.crashed) {
    const humid = 1 - smooth(7000, 9500, ac.pos[1]);
    const vs = Math.max(smooth(4.2, 7.5, ac.n), smooth(12, 22, ac.alpha)) * humid;
    tipL.push(tipPos.set(-4.75, -0.05, 3.1).applyMatrix4(jet.root.matrixWorld), vs, tSim);
    tipR.push(tipPos.set(4.75, -0.05, 3.1).applyMatrix4(jet.root.matrixWorld), vs, tSim);
    contrail.push(nozPos.set(0, 0, 9).applyMatrix4(jet.root.matrixWorld), smooth(8000, 9400, ac.pos[1]) * 0.9, tSim);
    const M = ac.mach || 0;
    const vc = smooth(0.93, 0.985, M) * (1 - smooth(0.995, 1.035, M)) * (1 - smooth(5000, 8000, ac.pos[1]) * 0.7);
    vapor.visible = vc > 0.01; vapor.material.uniforms.uA.value = vc; vapor.material.uniforms.uTime.value = tSim;
  }
  tipL.update(camera.position, tSim); tipR.update(camera.position, tSim); contrail.update(camera.position, tSim);
  dust.tick(tSim); if (running) effects(dt); if (mode === 'hunt' && state !== 'title') targets.sync(hunt, state === 'flying' ? alpha : 1, camera.position, tSim, running ? dt : 0); dust.flush();
  course.pulse(tSim);

  if (lv) { const calm = state === 'title' ? 0.35 : 1; post.render(scene, camera, dt, { ...LEVEL[lv], blur: running ? calm : 0, heat: ac.ab || 0 }); }
  else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
  const w = state === 'title' || state === 'over' ? (hud.clear(), {}) : hudFrame();
  audio.update({ eng: ac.eng, ab: ac.ab, q: ac.q, mach: ac.mach || 0, buffet: ac.buffet }, view, state === 'flying' ? w : {});

  if (state === 'over' && overReason && tSim > crashAt && $('result').hidden) showResult();
  // keep the frame rate up on slower phones by trading resolution
  if (now - lastTune > 1500) {
    lastTune = now;
    if (ftAvg > 21 && settings.gfx === 'auto' && settings.auto > 0 && dpr < (settings.auto === 2 ? 1.15 : 0.95) && now - boot > 6000) { settings.auto--; saveSettings(); setDpr(Math.min(maxDpr, 1.3)); ftAvg = 16; }
    else if (ftAvg > 21 && dpr > 0.8) setDpr(dpr - 0.15);
    else if (ftAvg < 14.5 && dpr < maxDpr - 0.05) setDpr(Math.min(maxDpr, dpr + 0.1));
  }
}

// sparks from the burner, spray and dust when low, and vapour torn off the wings in a hard turn
const eP = new THREE.Vector3(), eV = new THREE.Vector3(), owe = [0, 0, 0], boot = performance.now();
const due = (i, rate, dt) => { owe[i] = Math.min(8, owe[i] + rate * dt); const n = Math.floor(owe[i]); owe[i] -= n; return n; };
function effects(dt) {
  if (ac.crashed) return; const R = Math.random, v = tmpV2.fromArray(ac.vel), M = jet.root.matrixWorld;
  for (let n = due(0, ac.ab > 0.1 ? 70 * ac.ab : 0, dt); n > 0; n--) { eP.set((R() - 0.5) * 0.5, (R() - 0.5) * 0.5, 9 + R() * 3).applyMatrix4(M); eV.copy(v).multiplyScalar(0.80 + R() * 0.12).add(tmpV.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(14)); dust.emit(KIND.SPARK, eP, eV, { life: 0.3 + R() * 0.55, size: 0.05 + R() * 0.07, grow: 0, drag: 0.6, grav: -5 }); }
  const gy = groundAt(jetPos.x, jetPos.z), agl = jetPos.y - gy, low = smooth(75, 14, agl) * smooth(60, 160, ac.V), sea = gy <= 0;
  for (let n = due(1, 95 * low, dt); n > 0; n--) { const s = R() < 0.5 ? -1 : 1; eP.set(s * (2 + R() * 4), 0, 10 + R() * 10).applyMatrix4(M); eP.y = (sea ? 0 : groundAt(eP.x, eP.z)) + 1; eV.copy(v).multiplyScalar(0.22).add(tmpV.set(s * 7 + (R() - 0.5) * 9, 9 + R() * 13, (R() - 0.5) * 9)); dust.emit(KIND.MIST, eP, eV, { life: 1.1 + R() * 1.4, size: 3 + R() * 4, grow: 3, drag: 1.1, grav: sea ? -9 : -2, c: sea ? [1, 1.02, 1.05] : [0.62, 0.5, 0.36] }); }
  const pull = Math.max(smooth(5.5, 8.5, ac.n), smooth(15, 24, ac.alpha)) * (1 - smooth(6000, 9000, ac.pos[1]));
  for (let n = due(2, 80 * pull, dt); n > 0; n--) { const s = R() < 0.5 ? -1 : 1; eP.set(s * (0.9 + R() * 2.4), 0.25, 0.4 + R() * 2.2).applyMatrix4(M); eV.copy(v).multiplyScalar(0.93); dust.emit(KIND.MIST, eP, eV, { life: 0.22 + R() * 0.25, size: 1.5 + R() * 1.3, grow: 1.2, drag: 0.9, c: [1.1, 1.1, 1.15] }); }
}
function setDpr(v) { dpr = v; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); }
function resize() {
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  hud.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  readSafe();
  document.body.classList.toggle('portrait', innerHeight > innerWidth);
}
addEventListener('resize', resize);

// ---------------- flow ----------------
async function fly(m) {
  mode = m;
  audio.start(); audio.click();
  if (settings.control === 'tilt' && !input.tiltReady) {
    try { await input.enableTilt(); }
    catch (e) {
      settings.control = 'touch'; saveSettings(); refreshTitle();
      toast(e.message === 'denied' ? 'Motion access was not allowed, so touch controls are on. You can allow it in Settings › Safari › Motion & Orientation Access.' : 'This device has no tilt sensor here, so touch controls are on.');
    }
  }
  ac.setRealism(settings.realism);
  course.group.visible = mode === 'rings'; targets.group.visible = targets.rails.visible = mode === 'hunt'; targets.clear(); document.body.dataset.mode = mode;
  if (mode === 'rings') { const p = startPose(); course.build({ x: p.x, y: p.y, z: p.z }, p.heading, 7); }
  place(startPose());
  if (mode === 'hunt') { hunt.start(ac, settings.realism); flashUntil = 0; }
  flightT = 0; penalty = 0; missCount = 0; overReason = null;
  state = 'flying';
  show(null);
  document.body.classList.add('flying');
  document.body.dataset.control = settings.control;
  if (settings.control === 'tilt') input.recenter();
  if (mode === 'hunt') showMessage(`Hold a target in the circle until it turns red, then ${settings.control === 'keys' ? 'press Space' : settings.control === 'tilt' ? 'tap FIRE or the left side' : 'tap FIRE'}`, 7);
  else showMessage(settings.control === 'tilt' ? 'Tilt to bank · tip the top toward you to climb' : settings.control === 'touch' ? 'Drag on the left to steer · right edge is the throttle' : 'S / ↓ climbs · W / ↑ dives · A D roll · Shift Ctrl throttle', 5);
  stats.flights++; S.set('stats', stats);
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}

function pause() {
  if (state !== 'flying') return;
  state = 'paused'; audio.silence(); show('paused');
}
function resume() {
  if (state !== 'paused') return;
  state = 'flying'; show(null); lastNow = performance.now();
  if (settings.control === 'tilt') input.recenter();
}
function toMenu() {
  state = 'title'; show('title');
  document.body.classList.remove('flying');
  course.group.visible = targets.group.visible = targets.rails.visible = false; targets.clear(); document.body.dataset.mode = '';
  ac.setRealism('arcade');
  place({ ...START, y: 1800 });
  audio.silence();
  saveStats();
  refreshTitle();
  try { wakeLock?.release(); } catch {}
}
function saveStats() {
  stats.seconds += Math.round(flightT); stats.km += Math.round(ac.distance / 100) / 10;
  S.set('stats', stats); flightT = 0;
}

function onCrash() {
  const c = ac.crashed;
  state = 'over';
  const at = new THREE.Vector3(...c.at), vel = new THREE.Vector3().fromArray(ac.vel); dust.tick(tSim); if (c.into === 'sea') { dust.splash(at, vel); dust.explode(at, vel.clone().setY(0), 0.35); } else dust.explode(at, c.into === 'breakup' ? vel : vel.setY(Math.abs(vel.y) * 0.2));
  audio.crash(); audio.silence(); shake = 1.4;
  overReason = 'crash'; crashAt = tSim + 1.8;
  vapor.visible = false;
}
function finishCourse() {
  state = 'over'; overReason = 'done'; crashAt = tSim + 0.6;
  audio.finish();
}

function medalFor(time, par) { return time <= par ? 'gold' : time <= par * 1.15 ? 'silver' : time <= par * 1.35 ? 'bronze' : null; }

// Drone Hunt keeps its score however the flight ended
function huntResult() {
  const M = HUNT.medals, sc = hunt.score, medal = sc >= M.gold ? 'gold' : sc >= M.silver ? 'silver' : sc >= M.bronze ? 'bronze' : null, key = settings.realism, prev = bestHunt[key], isBest = sc > 0 && (!prev || sc > prev.score);
  if (sc > 0) scores.submit('sky-ace', sc, { mode: 'hunt', wave: hunt.wave, realism: key });
  if (isBest) { bestHunt[key] = { score: sc, wave: hunt.wave, medal }; S.set('hunt', bestHunt); }
  const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  $('rLine').textContent = `${$('rLine').textContent} ${sc.toLocaleString('en-US')} points · wave ${hunt.wave} · ${n(hunt.drones, 'drone')}, ${n(hunt.balloons, 'balloon')}${hunt.shots ? ` · ${Math.round(100 * hunt.hits / hunt.shots)}% of missiles hit` : ''}`.trim();
  $('rMedal').hidden = !medal; $('rMedal').className = 'medal ' + (medal || ''); $('rMedal').textContent = medal ? medal[0].toUpperCase() + medal.slice(1) : '';
  const next = !medal ? ['Bronze', M.bronze] : medal === 'bronze' ? ['Silver', M.silver] : medal === 'silver' ? ['Gold', M.gold] : null;
  $('rBest').hidden = false; $('rBest').textContent = [isBest ? `New best on ${REALISM[key].label}` : prev ? `Best on ${REALISM[key].label}: ${prev.score.toLocaleString('en-US')}` : '', next ? `${next[0]} at ${next[1].toLocaleString('en-US')}` : ''].filter(Boolean).join(' · ');
}

function showResult() {
  const r = $('result');
  const kias = Math.round((ac.crashed?.speed || ac.V) * KT);
  saveStats();
  if (overReason === 'crash') {
    const c = ac.crashed, rings = mode === 'rings' ? `, ${course.index} of ${course.count} rings` : '';
    if (c.into === 'breakup') {
      $('rTitle').textContent = 'The airframe broke up';
      $('rLine').textContent = `You pulled ${c.g.toFixed(1)} G at ${kias} knots. The jet is built for 9 G and breaks at about 13.5.`;
    } else if (c.gloc) {
      $('rTitle').textContent = 'You passed out';
      $('rLine').textContent = `G-LOC: the pilot blacked out under G and the jet flew into the ${c.into === 'sea' ? 'sea' : 'ground'} at ${kias} knots${rings}.`;
    } else {
      $('rTitle').textContent = c.into === 'sea' ? 'Into the sea' : 'You hit the ground';
      $('rLine').textContent = `at ${kias} knots${rings}.`;
    }
    $('rMedal').hidden = true; $('rBest').textContent = ''; $('rBest').hidden = true;
    if (mode === 'hunt') huntResult();
  } else if (overReason === 'time') { $('rTitle').textContent = 'Time’s up'; $('rLine').textContent = ''; huntResult(); }
  else {
    const time = flightT + penalty;
    const par = course.length / 235 + 8;
    const medal = missCount ? (medalFor(time, par) === 'gold' ? 'silver' : medalFor(time, par)) : medalFor(time, par);
    const hits = course.count - missCount;
    const points = Math.round(hits * 100 + Math.max(0, par * 1.6 - time) * 20 + (missCount ? 0 : 500));
    scores.submit('sky-ace', points, { time: +time.toFixed(1), realism: settings.realism });
    const key = settings.realism, prev = best[key];
    const isBest = !prev || time < prev.time;
    if (isBest) { best[key] = { time: +time.toFixed(1), medal, misses: missCount }; S.set('best', best); }
    $('rTitle').textContent = 'Course complete';
    $('rLine').textContent = `${fmtTime(time)} · ${hits}/${course.count} rings${penalty ? ` (incl. +${penalty} s)` : ''}`;
    $('rMedal').hidden = !medal; $('rMedal').className = 'medal ' + (medal || ''); $('rMedal').textContent = medal ? medal[0].toUpperCase() + medal.slice(1) : '';
    $('rBest').hidden = false;
    $('rBest').textContent = isBest ? `New best on ${REALISM[key].label}` : `Best on ${REALISM[key].label}: ${fmtTime(prev.time)}`;
  }
  show('result');
  try { wakeLock?.release(); } catch {}
}

// ---------------- screens and settings ----------------
function show(id) { for (const s of ['title', 'paused', 'result']) $(s).hidden = s !== id; }
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 5200); }

function refreshTitle() {
  for (const b of $('realism').children) b.classList.toggle('on', b.dataset.v === settings.realism);
  for (const b of $('control').children) b.classList.toggle('on', b.dataset.v === settings.control);
  for (const b of $('gfx').children) b.classList.toggle('on', b.dataset.v === settings.gfx);
  $('realismNote').textContent = REALISM[settings.realism].note;
  $('invert').classList.toggle('on', settings.invert); $('invert').setAttribute('aria-pressed', settings.invert);
  $('sound').classList.toggle('on', settings.sound); $('sound').setAttribute('aria-pressed', settings.sound);
  $('sens').value = settings.sens;
  $('sensRow').hidden = settings.control !== 'tilt';
  const help = {
    tilt: 'Hold the phone sideways like a control stick. Tilt it to bank; tip the top toward you to climb, away to dive. Slide the right edge for throttle.',
    touch: 'Drag on the left side to steer: down to climb, up to dive. Slide the right edge for throttle.',
    keys: 'S / ↓ climb · W / ↑ dive · A D / ← → roll · Q E rudder · Shift / Ctrl throttle (or 1–9, 0 = afterburner) · Space fire · B air brake · C view · P pause',
  };
  $('help').textContent = help[settings.control];
  const b = best[settings.realism];
  $('bestRing').textContent = b ? `Best ${fmtTime(b.time)}${b.medal ? ' · ' + b.medal : ''}` : 'No time yet';
  const bh = bestHunt[settings.realism]; $('bestHunt').textContent = bh ? `Best ${bh.score.toLocaleString('en-US')} · wave ${bh.wave}${bh.medal ? ' · ' + bh.medal : ''}` : 'New';
  $('statLine').textContent = stats.flights ? `${stats.flights} flights · ${Math.round(stats.seconds / 60)} min · ${Math.round(stats.km)} km flown` : '';
}

function bindSeg(id, key) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    settings[key] = b.dataset.v; saveSettings(); audio.click(); refreshTitle();
  });
}
bindSeg('realism', 'realism'); bindSeg('control', 'control'); bindSeg('gfx', 'gfx');
$('gfx').addEventListener('click', () => { settings.auto = 2; saveSettings(); post.cut(); });
$('invert').addEventListener('click', () => { settings.invert = !settings.invert; saveSettings(); refreshTitle(); });
$('sound').addEventListener('click', () => { settings.sound = !settings.sound; audio.enabled = settings.sound; saveSettings(); refreshTitle(); });
$('sens').addEventListener('input', e => { settings.sens = +e.target.value; saveSettings(); });
for (const b of document.querySelectorAll('[data-fly]')) b.addEventListener('click', () => fly(b.dataset.fly));
$('pauseBtn').addEventListener('click', pause);
$('camBtn').addEventListener('click', toggleView);
$('centerBtn').addEventListener('click', () => { input.recenter(); showMessage('Level: centred', 1.5); });
$('resume').addEventListener('click', resume);
$('recenter').addEventListener('click', () => { input.recenter(); resume(); });
$('restart').addEventListener('click', () => fly(mode));
$('menu').addEventListener('click', toMenu);
for (const b of document.querySelectorAll('[data-home]')) b.addEventListener('click', () => { saveStats(); location.href = '/'; });
$('again').addEventListener('click', () => fly(mode));
$('toTitle').addEventListener('click', toMenu);
input.on('pause', () => (state === 'flying' ? pause() : state === 'paused' ? resume() : null));
input.on('camera', toggleView);
input.on('fire', fire);
$('fireBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fire(); });
input.on('recenter', () => input.recenter());
function toggleView() { if (state !== 'flying') return; view = view === 'chase' ? 'cockpit' : 'chase'; settings.view = view; saveSettings(); camInit = true; }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); audio.suspend(); }
  else { audio.resume(); if (state === 'flying' || state === 'paused') navigator.wakeLock?.request('screen').then(l => (wakeLock = l)).catch(() => {}); }
});
input.bindTouch({ area: $('touch'), stickEl: $('stick'), knobEl: $('knob'), thrEl: $('thr'), thrFill: $('thrFill') });
const brk = $('brakeBtn');
brk.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); input.st.airbrakeTouch = true; brk.classList.add('on'); });
const brkUp = () => { input.st.airbrakeTouch = false; brk.classList.remove('on'); };
brk.addEventListener('pointerup', brkUp); brk.addEventListener('pointercancel', brkUp); brk.addEventListener('pointerleave', brkUp);

// ---------------- go ----------------
resize();
ac.setRealism('arcade');
place({ ...START, y: 1800 });
terrain.prime(new THREE.Vector3(START.x, START.y, START.z + 30));
refreshTitle();
show('title');
requestAnimationFrame(t => { lastNow = t; document.body.classList.add('ready'); frame(t); });
registerOffline(undefined, { reloadOnUpdate: () => state === 'title' });

window.__sky = { ac, input, course, terrain, get state() { return state; }, fly, pause, resume, toMenu, settings, renderer, camera, get dpr() { return dpr; }, setView: v => (view = v), place, groundAt, dust, post, volumetric, forest, hunt, targets, fire };
