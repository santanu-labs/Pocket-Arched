// Timber — turn, place, clear, and let the animals out.
import * as THREE from '/vendor/three.min.js';
import { store, scores, keepData, registerOffline } from '/shared/arcade.js';
import { N, CELL_H, SPECIES, WORLDS, WOOD_SETS, MAX_SETTLED, worldFor } from './config.js';
import { Game, cellsOf, sizeOf } from './game.js';
import { Stage, FRIEND_SPOTS, TRAY_Y, TRAY_Z, SLOT, TABLE_Y } from './stage.js';
import { Backdrop, world as prepare } from './worlds.js';
import { Critter, portrait } from './critters.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id), db = store('timber'), V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const set = { sound: true, ambience: true, wood: 'classic', ...db.get('settings', {}) }, saveSet = () => db.set('settings', set);
const audio = createAudio(set);

// ---------- drawing ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false; renderer.setClearColor('#2a1a10');
const stage = new Stage(renderer), back = new Backdrop(renderer);
let W = 1, H = 1, dpr = Math.min(2, devicePixelRatio || 1);
function resize() {
  W = innerWidth; H = innerHeight; const cs = getComputedStyle($('safe'));
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  back.resize(W, H, dpr, stage.fit(W, H, parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingBottom) || 0));
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---------- state ----------
let state = 'loading', game = null, blocks = Array(N * N).fill(null), hand = [null, null, null], held = null, friends = [], shown = 0, time = 0, busy = 0;
const tweens = [];
const tween = (dur, fn, done, delay = 0) => { tweens.push({ t: -delay, dur, fn, done }); };
const out3 = k => 1 - (1 - k) ** 3, back2 = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const slot = i => V((i - 1) * SLOT, TRAY_Y, TRAY_Z);

function go(s) {
  state = s; document.body.dataset.state = s;
  $('title').hidden = s !== 'title'; $('paused').hidden = s !== 'pause'; $('result').hidden = s !== 'result'; $('album').hidden = s !== 'album';
}
const persist = () => { if (game && !game.over) db.set('save', { g: game.toJSON(), f: friends.map(f => [f.c.id, f.spot]) }); else db.remove('save'); };

function clearTable() {
  for (const m of blocks) if (m) stage.scene.remove(m); blocks.fill(null);
  for (const h of hand) if (h) stage.scene.remove(h.g); hand = [null, null, null];
  for (const f of friends) stage.scene.remove(f.c.root); friends = [];
  for (const f of stage.free) stage.scene.remove(f.m); stage.free = []; tweens.length = 0; held = null; busy = 0; stage.showGhost(null); stage.showGlow([], () => 0);
}
function makePiece(i, delay = 0) {
  const p = game.tray[i]; if (!p) return;
  const base = cellsOf(p, 0), [w, h] = sizeOf(base), g = new THREE.Group(), ms = base.map(([x, y], k) => { const m = stage.block(p.w, p.s && p.si === k ? p.s : null); m.position.set(x - (w - 1) / 2, CELL_H / 2, y - (h - 1) / 2); g.add(m); return m; });
  const s = slot(i); g.position.copy(s); g.scale.setScalar(0.001); stage.scene.add(g);
  hand[i] = { g, ms, i, rot: p.rot, ang: p.rot, s: Math.min(0.74, 2.86 / Math.max(w, h)), home: s, dead: false }; spin(hand[i]);
  tween(0.38, k => { if (held?.h?.g !== g) { g.scale.setScalar(Math.max(0.001, hand[i]?.g === g ? hand[i].s * back2(k) : g.scale.x)); g.position.y = s.y + (1 - out3(k)) * 1.4; } }, null, delay);
  if (state === 'play') setTimeout(() => audio.deal(i), delay * 1000 + 120);
}
function spin(h) { h.g.rotation.y = -h.ang * Math.PI / 2; for (const m of h.ms) if (m.userData.friend) m.userData.friend.group.rotation.y = h.ang * Math.PI / 2; }

function start(saved) {
  clearTable(); game = new Game(saved?.g); shown = game.score; $('score').textContent = shown.toLocaleString(); best(); streak(false);
  const w = worldFor(game.score); stage.setWorld(w, true); back.go(w, true); audio.world(w);
  game.board.forEach((b, a) => { if (b) { const m = stage.block(b.w, b.s); m.position.set(a % N - 4, CELL_H / 2, Math.floor(a / N) - 4); stage.scene.add(m); blocks[a] = m; } });
  for (const [id, spot] of saved?.f || []) if (SPECIES[id] && FRIEND_SPOTS[spot]) { const c = new Critter(id); c.settle(FRIEND_SPOTS[spot]); stage.scene.add(c.root); friends.push({ c, spot }); }
  for (let i = 0; i < 3; i++) makePiece(i, 0.12 + i * 0.1); mark(); count(); go('play'); persist(); teach();
}
const best = () => { const b = Math.max(scores.best('timber'), 0); $('best').textContent = b ? `Best ${b.toLocaleString()}` : ''; };
function count(bump) { const n = game?.friends.length || 0, e = $('friendCount'); e.hidden = !n; e.textContent = n; if (bump) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
function streak(on) { $('streak').classList.toggle('on', on); if (on) $('streak').textContent = `Streak ×${Math.min(5, game.streak)}`; }
// pieces that fit nowhere at the moment are dimmed
function mark() { for (let i = 0; i < 3; i++) if (hand[i]) { const d = !game.findSpot(game.tray[i]); if (d !== hand[i].dead) { hand[i].dead = d; for (const m of hand[i].ms) { m.material = d ? dim(m.userData.w) : stage.woods[m.userData.w]; } } } }
const dims = new Map(); function dim(w) { const k = stage.woods[w]; if (!dims.has(k)) { const m = k.clone(); m.color.set('#6f655d'); dims.set(k, m); } return dims.get(k); }

// ---------- first-time help ----------
let lessons = db.get('lessons', 0);
function teach() { const t = ['Drag a piece onto the board', 'Tap a piece to turn it', 'Fill a row, column or 3×3 square'][lessons]; $('hint').textContent = t || ''; $('hint').classList.toggle('on', !!t && state === 'play'); }
function learned(n) { if (lessons === n) { lessons = db.set('lessons', n + 1); $('hint').classList.remove('on'); setTimeout(teach, 700); } }

// ---------- words that float ----------
function float(text, cls, at, delay = 0) { setTimeout(() => { const [x, y] = stage.screen(at, W, H), e = document.createElement('span'); e.className = cls; e.textContent = text; e.style.left = `${Math.min(W - 70, Math.max(70, x))}px`; e.style.top = `${y}px`; $('fx').append(e); setTimeout(() => e.remove(), 1700); }, delay * 1000); }
let bannerT, queue = [];
function banner(b, s) { queue.push([b, s]); if (queue.length === 1) nextBanner(); }
function nextBanner() { if (!queue.length) return; const [b, s] = queue[0], e = $('banner'); e.innerHTML = ''; const x = document.createElement('b'), y = document.createElement('span'); x.textContent = b; y.textContent = s; e.append(x, y); e.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => { e.classList.remove('on'); setTimeout(() => { queue.shift(); nextBanner(); }, 450); }, 2300); }
const buzz = p => { try { if (set.sound) navigator.vibrate?.(p); } catch { /* not allowed */ } };

// ---------- picking up, turning, placing ----------
const pt = V(0, 0, 0);
function spotUnder(h, x, z) {                              // the nearest legal place for a piece whose middle is at x, z
  const p = game.tray[h.i], cells = cellsOf(p), [w, d] = sizeOf(cells), fc = x + 4 - (w - 1) / 2, fr = z + 4 - (d - 1) / 2; let b = null;
  for (let r = Math.floor(fr) - 1; r <= fr + 2; r++) for (let c = Math.floor(fc) - 1; c <= fc + 2; c++) { const q = Math.hypot(c - fc, r - fr); if (q < 0.95 && (!b || q < b.q) && game.fits(cells, c, r)) b = { c, r, q, cells, w, d }; }
  return b;
}
function preview() {
  const h = held.h, s = held.target ? spotUnder(h, held.target.x, held.target.z) : null, key = s ? `${s.c},${s.r},${h.rot}` : '';
  if (key === held.key) return; held.key = key; held.spot = s;
  if (!s) { stage.showGhost(null); stage.showGlow([], () => 0); return; }
  stage.showGhost(s.cells.map(([x, y]) => [x + s.c, y + s.r]), game.tray[h.i].w); const { hit } = game.linesFor(s.cells, s.c, s.r); stage.showGlow(hit, a => !!game.board[a]);
}
function turn(i) {
  const h = hand[i]; if (!h || state !== 'play') return; game.turn(i); h.rot++; audio.turn(); buzz(6);
  const a = h.ang, b = h.rot; h.turnId = (h.turnId || 0) + 1; const id = h.turnId; tween(0.2, k => { if (h.turnId === id) { h.ang = a + (b - a) * back2(k); spin(h); } }); if (held?.h === h) { held.key = null; } learned(1); persist();
}
function grab(i, kb) { const h = hand[i]; if (!h || busy) return; held = { h, key: null, spot: null, target: null, kb }; audio.lift(); buzz(5); }
function aim(x, y, touch) {
  stage.ray(x, y, W, H, 0.3, pt); const d = sizeOf(cellsOf(game.tray[held.h.i]))[1]; held.target = V(pt.x, 0, pt.z - (touch ? d / 2 + 1.35 : 0));
  held.target.x = Math.min(6, Math.max(-6, held.target.x)); held.target.z = Math.max(-6, held.target.z); held.tilt = pt.x;
}
function drop() {
  const { h, spot } = held; held = null; stage.showGhost(null); stage.showGlow([], () => 0);
  if (spot && state === 'play') return commit(h, spot);
  const a = h.g.position.clone(), s0 = h.g.scale.x; audio.back();
  tween(0.26, k => { if (held?.h === h) return; const e = out3(k); h.g.position.lerpVectors(a, h.home, e); h.g.position.y += Math.sin(k * Math.PI) * 0.4; h.g.scale.setScalar(s0 + (h.s - s0) * e); h.g.rotation.z *= 1 - e; h.g.rotation.x *= 1 - e; });
}

function commit(h, s) {
  const old = best0(), res = game.place(h.i, s.c, s.r); hand[h.i] = null; learned(0);
  h.turnId = -1; h.ang = h.rot; h.g.rotation.x = h.g.rotation.z = 0; spin(h); h.g.updateMatrixWorld();
  // hand the blocks over to the board, then let them drop the last bit
  const from = h.g.position.clone(), s0 = h.g.scale.x, mid = V(s.c - 4 + (s.w - 1) / 2, 0, s.r - 4 + (s.d - 1) / 2), ms = h.ms, turn = -h.rot * Math.PI / 2;
  ms.forEach((m, k) => { const at = res.placed[k], home = V(at % N - 4, CELL_H / 2, Math.floor(at / N) - 4), off = home.clone().sub(mid); h.g.remove(m); stage.scene.add(m); m.rotation.y = turn; m.position.copy(from).addScaledVector(off, s0); m.userData.home = home; m.userData.p0 = m.position.clone(); if (!res.cleared.includes(at)) blocks[at] = m; });
  const gone = res.cleared.map(a => { const k = res.placed.indexOf(a), m = k < 0 ? blocks[a] : ms[k]; if (k < 0) blocks[a] = null; return [a, m]; });
  stage.scene.remove(h.g); busy++;
  tween(0.13, k => { const e = k * k; for (const m of ms) { m.position.lerpVectors(m.userData.p0, m.userData.home, 1 - (1 - k) ** 2); m.position.y = m.userData.p0.y + (m.userData.home.y - m.userData.p0.y) * e; m.scale.setScalar(s0 + (1 - s0) * k); } }, () => {
    for (const m of ms) { m.position.copy(m.userData.home); m.scale.setScalar(1); if (Math.random() < 0.6) stage.dust(V(m.position.x, 0.15, m.position.z + 0.3), 1.1); }
    audio.place(ms.length); buzz(12); tween(0.16, k => { const q = 1 - Math.sin(k * Math.PI) * 0.12; for (const m of ms) { m.scale.y = q; m.position.y = CELL_H / 2 * q; } });
    busy--; if (res.lines.length) clear(res, gone, mid); else { float(`+${res.points}`, 'small', V(mid.x, 0.8, mid.z)); if (!game.streak) streak(false); }
    after(res, old);
  });
  persist();
}
const best0 = () => scores.best('timber');

function clear(res, gone, mid) {
  const c = V(0, 0, 0), g0 = game;
  for (const [a, m] of gone) {
    if (!m) continue; const p = m.position.clone(); c.add(p); const d = Math.hypot(p.x - mid.x, p.z - mid.z) * 0.035, f = m.userData.friend;
    if (f) { m.remove(f.group); m.userData.friend = null; const who = res.freed.find(x => x.at === a); setTimeout(() => { if (game === g0) free(who.s, p); }, d * 1000 + 160); }
    stage.toss(m, d + 0.05, mid);
  }
  const n = res.lines.length, col = {}; stage.onToss = m => { const k = WOOD_SETS.find(w => w.id === set.wood).woods[m.userData.w]; stage.burst(m.position, 5, col[m.userData.w] ||= k.l); if (Math.random() < 0.5) stage.dust(m.position, 1.7); };
  c.divideScalar(res.cleared.length || 1); c.y = 1; audio.clear(n, res.streak); buzz(n > 1 ? [18, 30, 24] : 20); stage.kick = 0.16 * Math.min(3, n);
  float(`+${res.points.toLocaleString()}`, 'pts', c, 0.1); const word = res.sweep ? 'Board cleared!' : n > 1 ? ['', '', 'Double', 'Triple', 'Splendid', 'Magnificent'][Math.min(n, 5)] : ''; if (word) float(word, 'word', V(c.x, 1, c.z - 1.5), 0.18); if (res.sweep) audio.sweep();
  streak(res.streak > 1); learned(2);
}
function after(res, old) {
  if (res.dealt) for (let i = 0; i < 3; i++) makePiece(i, 0.16 + i * 0.09); mark();
  if (res.worldChanged) setTimeout(() => { if (state === 'title') return; stage.setWorld(res.world); back.go(res.world); audio.world(res.world); audio.chapter(); banner(WORLDS[res.world].name, WORLDS[res.world].when); }, 700);
  if (old && game.score > old && !game.passed) { game.passed = true; setTimeout(() => banner('New best!', 'Every point from here is a record'), 900); }
  if (res.over) finish();
}

// ---------- animals ----------
function free(id, p) {
  if (!game) return; audio.pop(); setTimeout(() => audio.voice(id), 260); stage.burst(p, 9, '#e9c48c', 1.1);
  if (friends.length >= MAX_SETTLED) { const o = friends.shift(); leaving.push(o.c); o.c.leave(() => { stage.scene.remove(o.c.root); leaving.splice(leaving.indexOf(o.c), 1); }); friends.push({ c: null, spot: o.spot }); }
  const taken = new Set(friends.filter(f => f.c).map(f => f.spot)), spot = FRIEND_SPOTS.findIndex((_, i) => !taken.has(i)); friends = friends.filter(f => f.c);
  const c = new Critter(id); stage.scene.add(c.root); friends.push({ c, spot }); c.wake(V(p.x, 0.35, p.z), FRIEND_SPOTS[spot], () => persist()); float(SPECIES[id].name, 'small', V(p.x, 2.6, p.z), 0.25);
  const album = db.get('album', {}), total = Object.values(album).reduce((a, b) => a + b, 0); album[id] = (album[id] || 0) + 1; db.set('album', album); count(true); persist();
  if (album[id] === 1) setTimeout(() => banner(`New visitor: ${SPECIES[id].name}`, `${Object.keys(album).length} of ${Object.keys(SPECIES).length} found`), 1100);
  const w = WOOD_SETS.find(x => x.need === total + 1); if (w) setTimeout(() => { audio.unlock(); banner(`New wood: ${w.name}`, 'Choose it in the Timber menu'); }, 2000);
}
const leaving = [];

function finish() {
  const g = game, res = scores.submit('timber', g.score, { friends: g.friends.length, lines: g.lines }); db.remove('save'); state = 'over'; document.body.dataset.state = 'over'; $('hint').classList.remove('on');
  setTimeout(() => { audio.over(); blocks.forEach((m, a) => { if (m) tween(0.4, k => { m.position.y = CELL_H / 2 + Math.sin(k * Math.PI) * 0.45; }, null, (8 - Math.floor(a / N)) * 0.06 + (a % N) * 0.02); }); }, 450);
  setTimeout(() => { if (game !== g || state !== 'over') return; $('rScore').textContent = g.score.toLocaleString(); $('rBest').hidden = !res.isBest;
    $('rLine').textContent = `${g.lines} ${g.lines === 1 ? 'line' : 'lines'} cleared · longest streak ${g.bestStreak}${res.isBest || !res.best ? '' : ` · best ${res.best.toLocaleString()}`}`;
    const n = {}; for (const f of g.friends) n[f] = (n[f] || 0) + 1; const pics = Object.keys(n).length ? portrait(Object.keys(SPECIES)) : {}; $('rFriends').innerHTML = Object.entries(n).map(([k, v]) => `<div title="${SPECIES[k].name}"><img alt="${SPECIES[k].name}" src="${pics[k]}">${v > 1 ? `<i>×${v}</i>` : ''}</div>`).join(''); go('result'); }, 2100);
}

// ---------- menus ----------
function title() {
  const s = db.get('save', null), al = db.get('album', {}), total = Object.values(al).reduce((a, b) => a + b, 0); $('play').textContent = s ? 'Continue' : 'Play'; $('fresh').hidden = !s; $('sBest').textContent = scores.best('timber').toLocaleString(); $('sFriends').textContent = total; $('sKinds').textContent = `${Object.keys(al).length}/${Object.keys(SPECIES).length}`;
  $('woods').innerHTML = WOOD_SETS.map(w => `<button data-wood="${w.id}" class="${w.id === set.wood ? 'on' : ''} ${total < w.need ? 'locked' : ''}" aria-label="${w.name}${total < w.need ? `, unlocks after freeing ${w.need} animals` : ''}">${w.woods.map(k => `<i style="background:linear-gradient(100deg,${k.l},${k.d} 45%,${k.l} 60%,${k.d})"></i>`).join('')}${total < w.need ? `<em>${w.need}</em>` : ''}</button>`).join('');
  const w = WOOD_SETS.find(x => x.id === set.wood); $('woodNote').textContent = `${w.name}: ${w.note}`; toggles(); $('hint').classList.remove('on'); go('title');
}
$('woods').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const w = WOOD_SETS.find(x => x.id === b.dataset.wood), total = Object.values(db.get('album', {})).reduce((a, c) => a + c, 0);
  if (total < w.need) { $('woodNote').textContent = `${w.name} unlocks after freeing ${w.need} animals. ${w.need - total} to go.`; audio.deny(); return; }
  set.wood = w.id; saveSet(); wood(); audio.place(3); title();
};
function wood() { stage.woods = stage.woodsFor(set.wood); const all = [...blocks, ...hand.flatMap(h => h?.ms || [])]; for (const m of all) if (m) m.material = stage.woods[m.userData.w]; for (const h of hand) if (h) h.dead = false; if (game) mark(); }
const toggles = () => document.querySelectorAll('[data-set]').forEach(b => { b.classList.toggle('on', !!set[b.dataset.set]); b.setAttribute('aria-pressed', !!set[b.dataset.set]); });
document.querySelectorAll('[data-set]').forEach(b => { b.onclick = () => { const k = b.dataset.set; audio.set(k, !set[k]); saveSet(); toggles(); }; });
let albumFrom = 'title';
function album() {
  albumFrom = state; const al = db.get('album', {}), pics = portrait(Object.keys(SPECIES)), total = Object.values(al).reduce((a, b) => a + b, 0), next = WOOD_SETS.find(w => w.need > total); $('albumNote').textContent = `${total} freed so far.${next ? ` ${next.need - total} more for the ${next.name} wood.` : ' Every wood is yours.'}`;
  $('albumList').innerHTML = WORLDS.map((w, i) => `<h3>${w.name}</h3><div class="grid">${Object.entries(SPECIES).filter(([, s]) => s.world === i).map(([k, s]) => `<div class="pal ${al[k] ? '' : 'unseen'}"><img alt="" src="${pics[k]}">${al[k] ? `${s.name}<span>×${al[k]}</span>` : '?<span>Not met yet</span>'}</div>`).join('')}</div>`).join(''); go('album');
}
$('play').onclick = () => { audio.wake(); const s = db.get('save', null); start(s); };
$('fresh').onclick = $('again').onclick = $('restart').onclick = () => { audio.wake(); db.remove('save'); start(null); };
$('resume').onclick = () => { audio.wake(); go('play'); teach(); }; $('pauseBtn').onclick = () => { if (state === 'play') { toggles(); go('pause'); } };
$('albumBtn').onclick = $('openAlbum').onclick = album; $('closeAlbum').onclick = () => { if (albumFrom === 'title') title(); else go('play'); };
$('look').onclick = () => { go('over'); $('hint').textContent = 'Tap to go back'; $('hint').classList.add('on'); peek = true; };
document.querySelectorAll('[data-title]').forEach(b => { b.onclick = () => { persist(); title(); }; }); document.querySelectorAll('[data-home]').forEach(b => { b.onclick = () => { persist(); location.href = '/'; }; });
let peek = false;

// ---------- fingers, mouse, keys ----------
const gl = $('gl'); let press = null, quiet = 0;
const slotAt = (x, y) => { stage.ray(x, y, W, H, TRAY_Y + 0.3, pt); return pt.z > 5.0 ? Math.min(2, Math.max(0, Math.round(pt.x / SLOT) + 1)) : -1; };
gl.addEventListener('pointerdown', e => {
  quiet = 0; audio.wake(); e.preventDefault(); if (peek) { peek = false; $('hint').classList.remove('on'); go('result'); return; } if (state !== 'play') return;
  if (press) { if (held) turn(held.h.i); return; }        // a second finger turns the piece you hold
  if (e.button === 2) { const i = slotAt(e.clientX, e.clientY); if (i >= 0) turn(i); return; }
  if (held?.kb) { drop(); return; }
  const i = slotAt(e.clientX, e.clientY); if (i < 0 || !hand[i]) return; press = { id: e.pointerId, i, x: e.clientX, y: e.clientY, t: performance.now(), touch: e.pointerType !== 'mouse' }; try { gl.setPointerCapture(e.pointerId); } catch { /* fine */ }
});
gl.addEventListener('pointermove', e => { quiet = 0; if (!press || e.pointerId !== press.id) return; if (!held) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 9) return; grab(press.i); if (!held) return; } aim(e.clientX, e.clientY, press.touch); });
const up = (e, cancel) => { if (!press || e.pointerId !== press.id) return; const p = press; press = null; if (held) { if (cancel) held.spot = null; else preview(); drop(); } else if (!cancel) turn(p.i); };
gl.addEventListener('pointerup', e => up(e)); gl.addEventListener('pointercancel', e => up(e, true)); gl.addEventListener('contextmenu', e => { e.preventDefault(); if (held && press) turn(held.h.i); });
gl.addEventListener('wheel', e => { if (held && Math.abs(e.deltaY) > 4 && time - (held.wheel || 0) > 0.18) { held.wheel = time; turn(held.h.i); } }, { passive: true });
addEventListener('keydown', e => {
  quiet = 0; const k = e.key.toLowerCase(); if (state === 'pause' && k === 'escape') return $('resume').click(); if (state === 'album' && k === 'escape') return $('closeAlbum').click(); if (state !== 'play' || press) return; audio.wake();
  if ('123'.includes(k) && k) { const i = +k - 1; if (hand[i]) { if (held) { held.spot = null; drop(); } grab(i, true); if (held) held.target = V(0, 0, 0); } }
  else if (k === 'r' || k === ' ') { const i = held ? held.h.i : hand.findIndex(Boolean); turn(i); e.preventDefault(); }
  else if (k.startsWith('arrow') && held) { const t = held.target; t.x = Math.min(4, Math.max(-4, t.x + (k === 'arrowright') - (k === 'arrowleft'))); t.z = Math.min(4, Math.max(-4, t.z + (k === 'arrowdown') - (k === 'arrowup'))); e.preventDefault(); }
  else if (k === 'enter' && held) { preview(); if (held.spot) drop(); else audio.deny(); e.preventDefault(); }
  else if (k === 'escape') { if (held) { held.spot = null; drop(); } else $('pauseBtn').click(); }
});

// ---------- the loop ----------
let last = 0, slow = 0, seen = 0, odd = 0, raf = 0;
function frame(now) {
  raf = requestAnimationFrame(frame); const raw = (now - last) / 1000; quiet += Math.min(raw, 0.1);
  if (quiet > 12 && !stage.free.length && !tweens.length && (odd ^= 1)) return;          // resting: half the frames, half the battery
  last = now; const dt = Math.min(0.05, raw); time += dt;
  if (raw < 0.2 && quiet < 12 && state === 'play') { slow += raw; if (++seen === 100) { if (slow / seen > 0.024 && dpr > 1) { dpr = Math.max(1, dpr - 0.34); resize(); } slow = seen = 0; } }
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; if (!w) continue; w.t += dt; if (w.t < 0) continue; const k = Math.min(1, w.t / w.dur); w.fn(k); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done?.(); } }
  if (held) {
    const g = held.h.g, s = g.scale.x + (1 - g.scale.x) * Math.min(1, dt * 18); g.scale.setScalar(s); if (held.target) { const f = Math.min(1, dt * 28), x0 = g.position.x, z0 = g.position.z; g.position.x += (held.target.x - x0) * f; g.position.z += (held.target.z - z0) * f; g.position.y += (1.15 - g.position.y) * Math.min(1, dt * 16); const lx = (g.position.x - x0) / dt, lz = (g.position.z - z0) / dt; g.rotation.order = 'ZXY'; g.rotation.z += (Math.max(-0.22, Math.min(0.22, -lx * 0.014)) - g.rotation.z) * Math.min(1, dt * 10); g.rotation.x += (Math.max(-0.22, Math.min(0.22, lz * 0.014)) - g.rotation.x) * Math.min(1, dt * 10); preview(); }
  }
  for (const m of blocks) if (m) stage.breathe(m, time); for (const h of hand) if (h) for (const m of h.ms) stage.breathe(m, time);
  for (const f of friends) f.c.update(dt, time); for (const c of leaving) c.update(dt, time);
  if (game && shown !== game.score) { shown += Math.ceil((game.score - shown) * Math.min(1, dt * 9)); $('score').textContent = shown.toLocaleString(); }
  stage.update(dt, time); audio.tick(time);
  renderer.setRenderTarget(null); renderer.clear(); back.render(time, dt); renderer.clearDepth?.(); renderer.render(stage.scene, stage.camera);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; persist(); audio.sleep(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); audio.resume(); } });
addEventListener('pagehide', persist);

// ---------- opening scene ----------
{ const total = Object.values(db.get('album', {})).reduce((a, b) => a + b, 0); if ((WOOD_SETS.find(w => w.id === set.wood)?.need ?? 1e9) > total) set.wood = 'classic'; }
stage.woods = stage.woodsFor(set.wood); resize();
{ const s = db.get('save', null), w = s ? worldFor(s.g.score) : 0; stage.setWorld(w, true); back.go(w, true); }
title(); raf = requestAnimationFrame(t => { last = t; frame(t); document.body.classList.add('ready'); });
const later = window.requestIdleCallback || (f => setTimeout(f, 1500)); setTimeout(() => [0, 1, 2, 3].forEach(i => later(() => prepare(i))), 2500);   // have the other places ready before they are needed
keepData(); registerOffline(undefined, { reloadOnUpdate: () => state === 'title' });
window.__timber = { get game() { return game; }, get state() { return state; }, get friends() { return friends; }, get held() { return held; }, stage, back, hand: () => hand, start, commit: (i, c, r) => { const s = { c, r, cells: cellsOf(game.tray[i]) }; [s.w, s.d] = sizeOf(s.cells); commit(hand[i], s); }, free, slotPx: i => stage.screen(slot(i).setY(TRAY_Y + 0.2), W, H), cellPx: (c, r) => stage.screen(V(c - 4, 0.3, r - 4), W, H), renderer };
