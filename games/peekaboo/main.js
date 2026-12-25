// Peekaboo Safari — a door opens in your room, animals tumble out, and you photograph them.
import * as THREE from '/vendor/three.min.js';
import { store, scores, keepData, registerOffline } from '/shared/arcade.js';
import { ANIMALS, DOORS, MODES, DRAGON, FLOOR } from './config.js';
import { Look, wrap } from './look.js';
import { sounds } from './audio.js';
import { Door, Sparkle, Prints, Meadow, polar } from './scenery.js';
import { Actor } from './actors.js';
import { judge, snap, card, blobOf, album, share } from './photo.js';
import { portrait } from '/games/timber/critters.js';
import { environment } from '/games/timber/worlds.js';

const $ = id => document.getElementById(id), db = store('peekaboo'), V = (x, y, z) => new THREE.Vector3(x, y, z), KINDS = Object.keys(ANIMALS), evening = (h => h >= 18 || h < 5)(new Date().getHours());
const set = { sound: true, ambience: true, camera: true, mode: 'ranger', players: 2, door: evening ? 3 : 0, ...db.get('settings', {}) }, save = () => db.set('settings', set);

// ---------- drawing ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), alpha: true, antialias: true, powerPreference: 'high-performance' }); renderer.setClearColor('#000', 0); renderer.autoClear = false; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), look = new Look($('cam'), $('gl')), audio = sounds(set, look.camera), meadow = new Meadow();
const sun = new THREE.DirectionalLight('#fff1da', 2.7), hemi = new THREE.HemisphereLight('#f2f5ff', '#a58a70', 1.7); sun.position.set(3, 7, 4); scene.add(sun, hemi); scene.environment = environment(renderer, 0); scene.environmentIntensity = 0.6;
// an unseen floor: it hides whatever ducks below it, so animals can really crouch behind things
{ const f = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({ colorWrite: false })); f.rotation.x = -Math.PI / 2; f.position.y = FLOOR; f.renderOrder = -10; scene.add(f); }
const door = new Door(renderer, scene), fx = new Sparkle(scene), prints = new Prints(scene);
let W = 1, H = 1, dpr = Math.min(2, devicePixelRatio || 1);
function resize() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); look.resize(W, H); door.resize(Math.round(W * dpr), Math.round(H * dpr)); }
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300)); resize();

// ---------- words on screen ----------
let toastT; function say(text, big) { const e = $('toast'); e.textContent = text; e.className = big ? 'on big' : 'on'; clearTimeout(toastT); toastT = setTimeout(() => { e.className = big ? 'big' : ''; }, big ? 2600 : 2200); }
const edge = a => {                                              // where on the rim an unseen animal would be
  const c = look.camera, q = a.middle.applyQuaternion(c.quaternion.clone().invert()), t = Math.tan(c.fov * Math.PI / 360), f = Math.max(0.1, -q.z); let x = q.x / (f * t * c.aspect), y = q.y / (f * t); if (q.z > 0) { x = Math.sign(q.x || 1) * 9; y = q.y / Math.max(1, Math.hypot(q.x, q.z)); } const k = Math.max(1, Math.abs(x), Math.abs(y)); return [x / k, y / k];
};
const stage = { scene, door, fx, prints, look, audio, actors: [], mode: MODES.ranger, say, get pitchY() { return look.camera.getWorldDirection(V(0, 0, 0)).y; },
  ripple(a) { if (state !== 'play' || a.onScreen) return; const [x, y] = edge(a), s = document.createElement('span'); s.style.left = `${50 + x * 50}%`; s.style.top = `${50 - y * 44}%`; $('ripples').append(s); setTimeout(() => s.remove(), 1300); } };

// ---------- state ----------
let state = 'title', G = null, time = 0, prev = 'title', viewing = null;
const SCREENS = ['title', 'paused', 'pass', 'result', 'album'];
function go(s) { state = s; document.body.dataset.state = s; for (const k of SCREENS) $(k).hidden = k !== s; if (s !== 'play') { $('arrow').hidden = true; $('tip').className = ''; } }
const wait = s => new Promise(f => { const end = time + s; waits.push([end, f]); }); const waits = [];
function sweep() { for (const a of stage.actors) a.dispose(); stage.actors.length = 0; }

async function begin() {
  const b = $('play'); if (b.disabled) return; b.disabled = true; b.textContent = 'Opening…'; audio.unmute();
  await look.start(set.camera); audio.unmute(); audio.check(); b.disabled = false; b.textContent = 'Open the door';
  G = { mode: set.mode, players: set.mode === 'family' ? set.players : 1, turn: 0, results: [], shots: [] }; if (G.players > 1) pass(); else round();
}
function pass() { $('passHead').textContent = `Player ${G.turn + 1}`; $('passNote').textContent = G.turn ? 'Pass the phone. Stand where they stood, then press the button.' : 'You go first. One minute to take your best photos.'; sweep(); door.root.visible = false; go('pass'); }

async function round() {
  const M = stage.mode = MODES[G.mode], g = G; sweep(); Object.assign(G, { score: 0, left: M.time, taken: [], next: 0, open: false, over: false, dragon: false, lonely: 0, id: Math.random() }); const id = G.id, on = () => G === g && G.id === id && !G.over;
  look.zoomTo = 1; $('score').firstElementChild.textContent = '0'; $('who').textContent = G.players > 1 ? `Player ${G.turn + 1}` : M.time ? '' : `0 of ${M.goal} photos`; $('clock').style.visibility = M.time ? '' : 'hidden'; $('lastBtn').innerHTML = LAST; clock(); audio.world(DOORS[set.door].world); go('play');
  if (set.camera && !look.live) say(look.why === 'NotAllowedError' ? 'No camera? No problem. Playing in the meadow.' : 'Camera not available. Playing in the meadow.'); else say(look.motion ? 'Hold the phone up…' : 'Swipe to look around'); look.camera.updateMatrixWorld();
  await wait(1.1); if (!on()) return; door.place(look.heading, DOORS[set.door].world); audio.door(door.mouth, true); fx.burst(door.mouth.add(V(0, 1.6, 0)), 60, ['#ffe08a', '#fff', '#ffb0cc'], { speed: 3, spread: 2, life: 1.4 });
  await wait(1.2); if (!on()) return; door.to = 1; say('The door is opening!', true); await wait(1.5); if (!on()) return; G.open = true; G.next = 0;
  await wait(4.5); if (on()) say(look.motion ? 'They ran and hid. Listen and turn around!' : 'They ran and hid. Swipe to find them!');
}
function choose() {
  const here = new Set(stage.actors.map(a => a.id)), seen = kinds, w = DOORS[set.door].world, L = KINDS.filter(k => k !== 'dragon' && !here.has(k) && !G.recent?.includes(k)), wt = k => (ANIMALS[k].door === w ? 5 : 1) * (seen.has(k) ? 1 : 1.6); let t = Math.random() * L.reduce((a, k) => a + wt(k), 0); for (const k of L) if ((t -= wt(k)) <= 0) { G.recent = [...(G.recent || []), k].slice(-3); return k; } return L[0];
}
function flow(dt) {
  const M = stage.mode; if (!G.open || G.over) return; const live = stage.actors.filter(a => !a.gone).length;
  if ((G.next -= dt) < 0 && live < M.crowd) { stage.actors.push(new Actor(choose(), stage)); fx.burst(door.mouth.add(V(0, 0.8, 0)), 16, ['#ffe08a', '#fff'], { speed: 2 }); G.next = live < 2 ? 0.8 : 3.5; }
  if (M.time) { const was = G.left; G.left -= dt; if (Math.ceil(was) !== Math.ceil(G.left)) { clock(); if (G.left < 10 && G.left > 0) audio.tock(); }
    if (was > 20 && G.left <= 20) say('The door closes in 20 seconds!');
    if (!G.dragon && G.mode === 'ranger' && G.left < DRAGON.left && G.left > 22) { G.dragon = true; if (G.score >= DRAGON.score && (kinds.size >= DRAGON.kinds || Math.random() < DRAGON.chance)) dragon(); }
    if (G.left <= 0) end(); }
  else if (G.taken.length >= M.goal && !G.ending) { G.ending = true; say('All the photos taken! Well done!', true); wait(3).then(() => { if (G && !G.over && state === 'play') end(); }); }
  else if (!G.dragon && G.mode === 'little' && G.taken.length === M.goal - 1) { G.dragon = true; if (kinds.size >= DRAGON.kinds || Math.random() < 0.35) dragon(); }
}
async function dragon() { say('Something big is coming…', true); audio.call('dragon', door.mouth, 0.7); fx.burst(door.mouth.add(V(0, 1.6, 0)), 70, ['#ff9d3c', '#ffd35c', '#9fe0ff'], { speed: 3.4, spread: 2 }); await wait(2.4); if (G && !G.over && state === 'play') stage.actors.push(new Actor('dragon', stage)); }
function clock() { const M = stage.mode, l = Math.max(0, Math.ceil(G?.left || 0)); $('clock').lastElementChild.textContent = l >= 60 ? `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` : l; $('ring').style.strokeDashoffset = M.time ? 100 - 100 * l / M.time : 0; $('clock').classList.toggle('low', !!M.time && l <= 10); }

async function end() {
  if (!G || G.over) return; const g = G; G.over = true; say('Home time!', true); for (const a of stage.actors) if (!a.gone) a.run(a.home()); await wait(2.4); if (G !== g) return; door.to = 0; audio.door(door.mouth, false); await wait(1.5); if (G !== g) return; door.growTo = 0; fx.burst(door.mouth.add(V(0, 1.6, 0)), 70, ['#ffe08a', '#fff'], { speed: 3, spread: 2 }); await wait(0.9); if (G !== g) return; sweep();
  await Promise.all(pending); G.results.push({ who: `Player ${G.turn + 1}`, score: G.score, taken: G.taken }); if (++G.turn < G.players) return pass(); results();
}
async function results() {
  const R = [...G.results].sort((a, b) => b.score - a.score), top = R[0], fam = G.players > 1, T = R.flatMap(r => r.taken).sort((a, b) => b.points - a.points), rec = fam ? null : scores.submit('peekaboo', G.score, { mode: G.mode, photos: G.taken.length }), three = T.filter(t => t.stars === 3).length;
  $('rHead').textContent = fam ? (R[1] && R[1].score === top.score ? 'It’s a tie!' : `${top.who} wins!`) : T.length ? (G.mode === 'little' ? 'What lovely photos!' : 'Home from safari') : 'They were too quick!'; $('rScore').hidden = fam; $('rScore').textContent = G.score.toLocaleString(); $('rBest').hidden = !rec?.isBest;
  $('ranks').hidden = !fam; $('ranks').innerHTML = fam ? R.map(r => { const b = [...r.taken].sort((a, c) => c.points - a.points)[0]; return `<li>${b ? `<img alt="" src="${b.url}">` : ''}${r.who}<b>${r.score.toLocaleString()}</b></li>`; }).join('') : '';
  $('strip').replaceChildren(...T.slice(0, 14).map(t => print(t))); $('rNote').textContent = T.length ? `${T.length} ${T.length === 1 ? 'photo' : 'photos'}${three ? `, ${three} with three stars` : ''}. Tap one to save or share it.` : 'Turn slowly, follow the sounds, and press the big button when you see one.'; go('result'); audio.unlock();
}
const print = t => { const b = document.createElement('button'); b.className = 'shot'; const i = new Image(); i.src = t.url; i.alt = `Photo of ${ANIMALS[t.id].name}`; const s = document.createElement('i'); s.textContent = '★'.repeat(t.stars); b.append(i, ANIMALS[t.id].name, s); b.onclick = () => view(t.blob, ANIMALS[t.id].name); return b; };

// ---------- the shutter ----------
let kinds = new Set(db.get('kinds', [])), cool = 0, pending = [], want = false; const LAST = $('lastBtn').innerHTML;
function shoot() { if (state !== 'play' || cool > 0 || !G || G.over) return; cool = 0.75; want = true; }
function expose() {                                                // called right after a frame is drawn, while the picture is still there
  want = false; const j = judge(stage.actors), c = snap($('cam'), $('gl'), look.live, look.zoom); audio.shutter(); try { navigator.vibrate?.(25); } catch { /* fine */ }
  $('flash').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 320 }); if (!j) { say(G.open ? 'Nobody in the photo. Try again!' : 'Wait for the animals…'); return; }
  const A = ANIMALS[j.id], again = G.taken.filter(t => t.id === j.id && t.stars >= 2).length; if (again) j.points = Math.round(j.points * (again > 1 ? 0.25 : 0.5) / 10) * 10; G.score += j.points; $('score').firstElementChild.textContent = G.score.toLocaleString(); audio.stars(j.stars); fx.burst(j.a.middle, 12 * j.stars, ['#ffd35c', '#fff'], { speed: 2 + j.stars * 0.5 });
  const fresh = !kinds.has(j.id); if (fresh) { kinds.add(j.id); db.set('kinds', [...kinds]); wait(1.6).then(() => { if (state === 'play') say(`New in your album: ${A.name}!`, true); }); }
  const p = document.createElement('div'); p.className = 'print'; p.innerHTML = `<div class="st">${[1, 2, 3].map(i => i <= j.stars ? `<i style="animation-delay:${0.15 + i * 0.13}s">★</i>` : '★').join('')}</div><b>${A.name}</b><span>+${j.points}${again ? ' · again! Look for others' : j.pair ? ' · with a friend!' : j.stars === 3 ? ' · perfect moment!' : j.tip ? ` · ${j.tip}` : ''}</span>`; p.prepend(c); $('fly').replaceChildren(p); setTimeout(() => p.remove(), 2300);
  j.a.run(j.a.delight()); if (j.second) j.second.run(j.second.delight()); if (!stage.mode.time) $('who').textContent = `${Math.min(stage.mode.goal, G.taken.length + 1)} of ${stage.mode.goal} photos`;
  const g = G, who = G.players > 1 ? `Player ${G.turn + 1}` : '', shot = { id: j.id, stars: j.stars, points: j.points, url: '', blob: null }; G.taken.push(shot);
  pending.push((async () => { shot.blob = await blobOf(card(c, A.name, j.stars, who)); const raw = await blobOf(c, 0.8); shot.url = URL.createObjectURL(raw); if (G === g) $('lastBtn').innerHTML = `<img alt="" src="${shot.url}">`; const old = (await album.all()).get(j.id); if (!old || j.points >= old.points) await album.put(j.id, { stars: j.stars, points: j.points, at: Date.now(), n: (old?.n || 0) + 1, buf: await shot.blob.arrayBuffer(), pic: await raw.arrayBuffer() }); else await album.put(j.id, { ...old, n: (old.n || 1) + 1 }); })().catch(() => {}));
}

// ---------- album ----------
async function openAlbum() {
  prev = state; const all = await album.all(), pics = portrait(KINDS), found = KINDS.filter(k => kinds.has(k)).length; $('albumNote').textContent = found < KINDS.length ? `${found} of ${KINDS.length} animals photographed. Your best photo of each is kept here.` : 'You have photographed every animal. Amazing!';
  $('grid').replaceChildren(...KINDS.map(k => { const v = all.get(k), b = document.createElement(v ? 'button' : 'div'); b.className = v ? 'shot' : 'shot none'; const i = new Image(), s = document.createElement('i'), A = ANIMALS[k]; if (v) { const blob = new Blob([v.buf], { type: 'image/jpeg' }); i.src = URL.createObjectURL(new Blob([v.pic || v.buf], { type: 'image/jpeg' })); i.onload = () => URL.revokeObjectURL(i.src); s.textContent = '★'.repeat(v.stars); b.onclick = () => view(blob, A.name); } else { i.src = pics[k]; s.textContent = k === 'dragon' && !kinds.has(k) ? A.tip : kinds.has(k) ? '' : A.tip; } i.alt = ''; b.append(i, v || kinds.has(k) ? A.name : '?', s); return b; })); go('album');
}
function view(blob, name) { if (!blob) return; viewing = { blob, name }; $('vImg').src = URL.createObjectURL(blob); $('vImg').alt = `Photo of ${name}`; $('viewer').hidden = false; }
$('vClose').onclick = () => { $('viewer').hidden = true; URL.revokeObjectURL($('vImg').src); }; $('vShare').onclick = () => share(viewing.blob, viewing.name);

// ---------- menus ----------
function title() {
  G = null; sweep(); waits.length = 0; look.stop(); look.zoomTo = 1; const pics = portrait(KINDS); $('modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button role="radio" aria-checked="${k === set.mode}" class="${k === set.mode ? 'on' : ''}" data-mode="${k}">${m.name}</button>`).join(''); $('modeNote').textContent = MODES[set.mode].note; $('players').hidden = set.mode !== 'family'; document.querySelectorAll('#players button').forEach(b => b.classList.toggle('on', +b.dataset.n === set.players));
  const sky = ['linear-gradient(#7db9e8,#cfe6c0 60%,#7fa546 61%)', 'linear-gradient(#5aa3dc,#d8ecf2 60%,#3b7f95 61%)', 'linear-gradient(#ef9d63,#ffca78 60%,#a9562a 61%)', 'linear-gradient(#0c1638,#3a5588 60%,#26483d 61%)']; $('doors').innerHTML = DOORS.map((d, i) => `<button role="radio" aria-checked="${i === set.door}" class="${i === set.door ? 'on' : ''}" data-door="${i}"><span style="--g:${sky[i]}"><img alt="" src="${pics[d.icon]}"></span>${d.name}</button>`).join('');
  $('kinds').textContent = `${KINDS.filter(k => kinds.has(k)).length}/${KINDS.length}`; toggles(); door.place(look.heading, DOORS[set.door].world); door.grow = 1; door.to = 1; go('title');
}
$('modes').onclick = e => { const b = e.target.closest('button'); if (b) { set.mode = b.dataset.mode; save(); title(); } }; $('doors').onclick = e => { const b = e.target.closest('button'); if (b) { set.door = +b.dataset.door; save(); title(); } }; $('players').onclick = e => { const b = e.target.closest('button'); if (b) { set.players = +b.dataset.n; save(); title(); } };
const toggles = () => document.querySelectorAll('[data-set]').forEach(b => { b.classList.toggle('on', !!set[b.dataset.set]); b.setAttribute('aria-pressed', !!set[b.dataset.set]); }); document.querySelectorAll('[data-set]').forEach(b => { b.onclick = () => { const k = b.dataset.set, v = !set[k]; if (k === 'sound') { set.ambience = v; audio.set('ambience', v); audio.set('sound', v); } set[k] = v; save(); toggles(); }; });
$('play').onclick = begin; $('again').onclick = begin; $('passGo').onclick = () => { audio.check(); round(); }; $('albumBtn').onclick = $('rAlbum').onclick = openAlbum; $('closeAlbum').onclick = () => go(prev);
$('pauseBtn').onclick = () => { if (state === 'play') { toggles(); go('paused'); } }; $('resume').onclick = () => { audio.unmute(); go('play'); }; $('finish').onclick = () => { go('play'); if (G.open) end(); else title(); }; document.querySelectorAll('[data-title]').forEach(b => { b.onclick = title; });
$('shutter').onclick = shoot; $('zoomBtn').onclick = () => { look.zoomTo = look.zoomTo < 1.5 ? 2 : look.zoomTo < 2.5 ? 3 : 1; }; $('lastBtn').onclick = () => { const t = G?.taken.at(-1); if (t?.blob) { go('paused'); view(t.blob, ANIMALS[t.id].name); } };
addEventListener('pointerdown', () => { if (state === 'play') audio.check(); }); addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && state === 'play') { e.preventDefault(); shoot(); } else if (e.key === 'Escape') { if (!$('viewer').hidden) $('vClose').click(); else if (state === 'play') $('pauseBtn').click(); else if (state === 'paused') $('resume').click(); else if (state === 'album') $('closeAlbum').click(); } });

// ---------- the loop ----------
let last = 0, raf = 0, slow = 0, seen = 0, hint = 0;
function step(dt, now) {
  const run = state === 'play' || state === 'title' || state === 'pass';
  look.update(dt, now / 1000); cool -= dt;
  if (run) {
    time += dt; for (let i = waits.length - 1; i >= 0; i--) if (time >= waits[i][0]) waits.splice(i, 1)[0][1]();
    if (state === 'title' && !look.live) { if (!look.motion && !look.keys.size) look.yaw = Math.sin(time * 0.13) * 0.16; }
    if (state === 'play' && G) flow(dt); door.update(dt, time); for (let i = stage.actors.length - 1; i >= 0; i--) { const a = stage.actors[i]; if (!a.update(dt, time)) { a.dispose(); stage.actors.splice(i, 1); } } fx.update(dt, H * dpr); prints.update(dt); if (state === 'play') { finder(dt); audio.tick(time); }
    if (door.root.visible && door.open > 0.5 && Math.random() < dt * 7) fx.burst(door.mouth.add(V((Math.random() - 0.5) * 2.4, Math.random() * 3, 0)), 1, ['#ffe08a', '#fff'], { speed: 0.4, up: 0.5, grav: 0, life: 2, size: 0.12 });
  }
}
function frame(now) {
  raf = requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(0.05, raw);
  if (state === 'play' && raw < 0.25) { slow += raw; if (++seen === 90) { if (slow / seen > 0.025 && dpr > 1) { dpr = Math.max(1, dpr - 0.34); resize(); } slow = seen = 0; } }
  step(dt, now);
  draw();
}
function draw() {
  const b = look.live ? look.bright : 1, night = !look.live && DOORS[set.door].world === 3; sun.intensity = 2.7 * b * (night ? 0.55 : 1); hemi.intensity = 1.7 * b * (night ? 0.7 : 1); sun.color.set('#fff1da').multiply(look.tint); hemi.color.set(night ? '#a9bfff' : '#f2f5ff').multiply(look.tint); scene.environmentIntensity = 0.6 * b * (night ? 0.4 : 1);
  door.peer(look.camera, time); renderer.setRenderTarget(null); renderer.clear(); if (!look.live) { renderer.toneMappingExposure = night ? 2.1 : 1; meadow.render(renderer, DOORS[set.door].world, look.camera, time); renderer.toneMappingExposure = 1; renderer.clearDepth(); } renderer.render(scene, look.camera); if (want) expose();
}
function finder(dt) {
  const j = G?.open ? judge(stage.actors) : null, n = j ? j.stars : 0; $('finder').dataset.n = n; $('shutter').classList.toggle('hot', n === 3); const T = $('tip'); if (j && n < 3 && j.a.seenFor > 1) { T.textContent = j.tip; T.className = 'on'; } else T.className = ''; const z = `${look.zoom.toFixed(look.zoom % 1 > 0.05 && look.zoom % 1 < 0.95 ? 1 : 0)}×`; if ($('zoomBtn').textContent !== z) $('zoomBtn').textContent = z;
  const out = stage.actors.filter(a => !a.gone && a.sc > 0.5); if (j || !G?.open || G.over) hint = 0; else hint += dt; const A = $('arrow'), show = hint > stage.mode.arrows && out.length; A.hidden = !show; if (show) { const a = out.sort((p, q) => Math.abs(wrap(p.angle - look.heading)) - Math.abs(wrap(q.angle - look.heading)))[0]; const [x, y] = a.onScreen ? [a.x * 0.6, a.y * 0.6] : edge(a); A.style.left = `${50 + x * 40}%`; A.style.top = `${50 - y * 34}%`; A.style.transform = `rotate(${Math.atan2(-y, x)}rad) scale(${1 + Math.sin(time * 6) * 0.08})`; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; if (state === 'play') { toggles(); go('paused'); } audio.quiet(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); look.wake(); audio.back(); } }); addEventListener('pagehide', () => look.stop());

title(); raf = requestAnimationFrame(t => { last = t; frame(t); }); keepData(); registerOffline(undefined, { reloadOnUpdate: () => state === 'title' });
window.__peek = { look, stage, door, fx, THREE, polar, get G() { return G; }, get state() { return state; }, get time() { return time; }, spawn: id => { const a = new Actor(id, stage); stage.actors.push(a); return a; }, judge: () => judge(stage.actors), end, results, title, set, kinds: () => kinds, skip: (s, f) => { for (let i = 0; i < s * 40; i++) { step(0.025, performance.now()); f?.(i / 40); } }, shoot, want: () => { if (want) draw(); } };
