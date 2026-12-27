// Loud Bird — the game: screens, modes, the voice check, and the loop that ties voice, bird, world and replay together.
import * as THREE from '/vendor/three.min.js';
import { store, scores, keepData, registerOffline } from '/shared/arcade.js';
import { LEVELS, COATS, HEARTS, PENALTY, VOICE, WATER } from './config.js';
import { level, seeded, endless, hash, today } from './course.js';
import { Run } from './run.js';
import { World, LIGHT } from './world.js';
import { Bird } from './bird.js';
import { Voice, FRESH } from './voice.js';
import { sounds } from './sound.js';
import { Film, canFilm, shareFile } from './replay.js';

const $ = id => document.getElementById(id), S = store('loud-bird'), body = document.body, wait = s => new Promise(f => setTimeout(f, s * 1000));
const set = S.get('settings', { camera: true, sound: true, film: true }); set.ambience = false; const stars = S.get('stars', {}), save = () => S.set('settings', set);
const total = () => Object.values(stars).reduce((a, s) => a + s.n, 0), mine = () => COATS[Math.min(S.get('coat', 0), COATS.length - 1)], num = n => Math.round(n).toLocaleString('en-US'), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ---------- picture ----------
const canvas = $('gl'), R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping;
const world = new World(R), bird = new Bird(LIGHT), voice = new Voice($('cam')), audio = sounds(set), film = new Film(); world.scene.add(bird.root); world.near = 1; world.close = true;
if (S.get('cal', null)) voice.cal = { ...FRESH, ...S.get('cal') };
let dpr = Math.min(2, devicePixelRatio || 1), W = 0, H = 0; function fit() { W = innerWidth; H = innerHeight; R.setPixelRatio(dpr); R.setSize(W, H, false); world.size(W, H); } fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300));
let coatNow = null; function wear(c) { if (c !== coatNow) { bird.coat(c); coatNow = c; } }
function face() { const on = voice.cam && !['title', 'map', 'coats', 'party'].includes(state); body.classList.toggle('face', on); world.sky(!on); }

// ---------- screens ----------
let state = 'title', G = null, run = null, token = 0, time = 0;
const SCREENS = ['title', 'map', 'coats', 'party', 'check', 'mic', 'pass', 'paused', 'result'];
function go(s) { state = s; body.dataset.state = s; for (const id of SCREENS) $(id).hidden = id !== s; world.close = !['play', 'paused', 'result'].includes(s); if (s !== 'play') { $('count').textContent = ''; } face(); }
let toastT; function say(t, s = 2.4) { clearTimeout(toastT); $('toast').textContent = t; $('toast').classList.add('on'); toastT = setTimeout(() => $('toast').classList.remove('on'), s * 1000); }
const button = (html, on, cls = '') => { const b = document.createElement('button'); b.innerHTML = html; b.className = cls; b.addEventListener('click', on); return b; };
const starText = n => [0, 1, 2].map(i => (i < n ? '<i>★</i>' : '★')).join('');

function stage() { world.clear(); run = new Run(level(LEVELS[0])); world.focus.x = 0; wear(mine()); }
function title() {
  token++; G = null; film.drop(); clearFilm(); go('title'); stage(); const next = nextLevel(), day = daily(), end = S.get('endless', 0), done = Object.keys(stars).length;
  $('play').textContent = done ? (next < LEVELS.length ? `Play level ${next + 1}` : 'Play endless') : 'Play'; $('mEndless').textContent = end ? `Best ${end} m` : 'How far can you go?'; $('mDaily').textContent = day.time ? `${day.time.toFixed(1)} s${day.streak > 1 ? ` · ${day.streak} days in a row` : ''}` : 'New every day'; $('mLevels').textContent = `${total()} of ${LEVELS.length * 3} stars`; $('mCoats').textContent = `${COATS.filter(c => c.stars <= total()).length}/${COATS.length}`; toggles();
}
const nextLevel = () => { const i = LEVELS.findIndex((_, n) => !stars[n]); return i < 0 ? LEVELS.length : i; };
function toggles() {
  for (const b of document.querySelectorAll('.toggle')) b.setAttribute('aria-pressed', !!set[b.dataset.set]); for (const b of document.querySelectorAll('[data-set="film"]')) b.hidden = !canFilm();
  $('setNote').textContent = set.camera ? 'Your voice and face never leave this phone. A replay is kept only if you save it.' : 'Your voice never leaves this phone.';
}
for (const b of document.querySelectorAll('.toggle')) b.addEventListener('click', () => { const k = b.dataset.set; set[k] = !set[k]; save(); if (k === 'sound') audio.set('sound', set.sound); if (k === 'camera') voice.close(); toggles(); face(); });
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => ({ map, coats, party: () => go('party') })[b.dataset.go]());
for (const b of document.querySelectorAll('[data-title]')) b.addEventListener('click', title);
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => begin({ mode: b.dataset.mode }));
for (const b of document.querySelectorAll('.players button')) b.addEventListener('click', () => begin({ mode: 'party', players: +b.dataset.n }));
$('play').addEventListener('click', () => { const n = nextLevel(); begin(n < LEVELS.length ? { mode: 'level', n } : { mode: 'endless' }); });
function map() {
  $('levels').replaceChildren(...LEVELS.map((l, n) => { const s = stars[n], b = button(`<span class="n">${n + 1}</span><span><b>${l.name}</b><small>${s ? `Best ${s.time.toFixed(1)} s` : l.tip}</small></span><span class="st" aria-label="${s ? s.n : 0} of 3 stars">${starText(s ? s.n : 0)}</span>`, () => begin({ mode: 'level', n })); b.disabled = n > nextLevel(); return b; })); go('map');
}
function coats() {
  $('coatList').replaceChildren(...COATS.map((c, i) => { const b = button(`<i style="background:radial-gradient(circle at 62% 68%, ${c.belly} 34%, ${c.back} 38%)"></i>${c.name}<small>${c.stars <= total() ? '' : `${c.stars} stars`}</small>`, () => { S.set('coat', i); wear(c); bird.bump(-3); audio.unmute(false); audio.chirp(); coats(); }, mine() === c ? 'on' : ''); b.disabled = c.stars > total(); return b; })); go('coats');
}

// ---------- daily ----------
function daily() { const d = S.get('daily', {}), t = today(); if (d.date === t) return d; const y = today(new Date(Date.now() - 864e5)); return { date: t, time: 0, falls: 0, streak: d.date === y && d.time ? d.streak : 0 }; }

// ---------- starting ----------
// Get the microphone (and camera) going. Android puts its own permission box over the game, which looks as if the player
// had left, so wait until the game is in front again and make sure the sound is still arriving.
const shown = async () => { while (document.hidden) await wait(0.1); }; let asking = false;
async function listen(me) {
  const good = () => voice.live && voice.mic && (voice.cam || !set.camera || voice.camWhy); asking = true;
  try { for (let i = 0; i < 3 && !(good() && await voice.alive()); i++) { await voice.open(audio.context(), { camera: set.camera }, i > 0); if (me !== token) { voice.close(); return false; } await shown(); await wait(0.15); audio.back(); audio.poke(); if (!voice.mic && /NotAllowed|Security|NotSupported/.test(voice.why)) break; } }
  finally { asking = false; }
  if (me !== token) return false; const ok = voice.mic && voice.live && await voice.alive(); if (me !== token) return false; body.classList.toggle('mic', ok); face(); if (ok && set.camera && !voice.cam) say('Playing without the camera. Allow it in the browser’s site settings.', 4); return ok;
}
async function noMic(me) {
  const off = await voice.blocked('microphone'), w = voice.why || 'Silent', denied = off || /NotAllowed|Security/.test(w), android = /Android/i.test(navigator.userAgent); if (me !== token) return; voice.close(); go('mic');
  $('mHead').textContent = denied ? 'Pip can’t hear you' : w === 'NotSupported' ? 'This browser has no microphone' : 'The microphone didn’t start';
  $('mNote').textContent = denied ? 'The microphone is blocked for this game. Turn it on once and you’re set:' : w === 'NotSupported' ? 'Open the game in Chrome or Safari:' : 'Another app may be using it:';
  const steps = denied ? (android ? ['Tap the icon left of the web address, then Permissions.', 'Switch on Microphone and Camera.', 'Not there, or using the installed app? Phone Settings › Apps › Chrome › Permissions › Microphone › Allow.'] : ['Open the browser’s settings for this website.', 'Set Microphone and Camera to Allow.']) : w === 'NotSupported' ? ['Copy the address pocket-arcadee.vercel.app', 'Paste it in Chrome or Safari.'] : ['Close calls, voice recorders and other apps that listen.', 'Check that the phone’s own microphone switch is on.', 'Come back and try again.'];
  $('mSteps').replaceChildren(...steps.map(t => Object.assign(document.createElement('li'), { textContent: t }))); $('mCode').textContent = `Code: ${w}`;
}
async function begin(o) {
  const me = ++token; audio.unmute(true); film.drop(); clearFilm(); G = { ...o }; if (o.mode === 'party') Object.assign(G, { turn: 0, seed: (Math.random() * 1e9) | 0, all: [], cals: [] });
  $('mGo').onclick = () => begin(o); if (!await listen(me)) { if (me === token) noMic(me); return; }
  if (G.mode === 'party') return pass(me);
  if (!S.get('cal', null)) { if (!await check(me)) return; }
  play(me);
}
let skip = false; $('cSkip').addEventListener('click', () => { skip = true; });
async function check(me, who) {
  skip = false; if (!run || state === 'play' || state === 'paused') { run = run || new Run(level(LEVELS[0])); } go('check'); $('cWho').textContent = who || 'Voice check'; const T = { quiet: ['Shh… stay quiet', 'Listening to your room.'], soft: ['Say “la la la”', 'Softly, like talking to a friend.'], loud: ['Now SHOUT!', 'As loud as you want to play.'], done: ['Got it!', ''] }; let at = '';
  const ok = await voice.check((s, k) => { if (s !== at) { at = s; [$('cHead').textContent, $('cNote').textContent] = T[s]; audio.tock?.(s !== 'quiet'); bird.bump(-2); } $('cBar').style.transform = `scaleX(${Math.min(1, k)})`; }, () => skip || me !== token || state !== 'check');
  if (me !== token) return false; if (ok) { if (!who) S.set('cal', voice.cal); if (!voice.heard) $('cNote').textContent = 'I could hardly hear you. Hold the phone closer if Pip won’t walk.'; bird.bump(4); audio.chirp(); await wait(voice.heard ? 0.8 : 2.4); } else voice.cal = { ...FRESH, ...S.get('cal', {}) }; return me === token;
}
const NAMES = i => `Player ${i + 1}`, tint = i => COATS[[0, 1, 2, 4][i]];
function pass(me) { stage(); wear(tint(G.turn)); go('pass'); $('pHead').textContent = NAMES(G.turn); $('pNote').textContent = G.turn ? `Pass the phone. ${NAMES(leader())} leads with ${best().toFixed(1)} s.` : 'You go first. We’ll check your voice, then sing!'; $('pGo').onclick = async () => { audio.poke(); if (!await listen(me)) { if (me === token) noMic(me); return; } if (!await check(me, NAMES(G.turn))) return; play(me); }; }
const best = () => Math.min(...G.all.map(a => a.score)), leader = () => G.all.reduce((a, b) => (b.score < a.score ? b : a)).i;

async function play(me = ++token) {
  const m = G.mode, c = m === 'level' ? level(LEVELS[G.n]) : m === 'daily' ? seeded(hash('loud' + today()), 105) : m === 'party' ? seeded(G.seed, 62, 0.05, 0.5) : endless((Math.random() * 1e9) | 0);
  film.drop(); clearFilm(); world.clear(); run = new Run(c, { hearts: m === 'endless' ? HEARTS : 0 }); world.focus.x = -1; world.sync(run, 99); wear(m === 'party' ? tint(G.turn) : mine()); G.live = false; G.tips = {}; go('play'); hud(); keepAwake();
  await wait(0.35);
  for (const n of ['3', '2', '1']) { if (me !== token) return; while (state === 'paused' && me === token) await wait(0.15); $('count').innerHTML = `<span>${n}</span><small>${m === 'level' ? LEVELS[G.n].tip : m === 'party' ? NAMES(G.turn) : m === 'daily' ? 'Today’s course' : 'Three hearts. Go far!'}</small>`; audio.tock(); await wait(0.72); }
  if (me !== token) return; $('count').innerHTML = `<span>Sing!</span>`; setTimeout(() => me === token && ($('count').textContent = ''), 700); audio.tock(true); G.live = true; acc = 0;
  if (set.film && canFilm() && !slow) film.start(audio.context(), voice, set.sound ? audio.output() : null, W, H);
}
function hud() {
  const big = run.endless ? `${Math.floor(run.far)} m` : run.clock.toFixed(1); if ($('big').textContent !== big) $('big').textContent = big; const small = G?.mode === 'party' ? NAMES(G.turn) : G?.mode === 'level' ? LEVELS[G.n].name : G?.mode === 'daily' && run.falls ? `+${run.falls * PENALTY} s` : ''; if ($('small').textContent !== small) $('small').textContent = small;
  const n = run.course.notes ? `♪ ${run.notes}/${run.course.notes}` : `♪ ${run.notes}`, h = run.endless ? '♥'.repeat(Math.max(0, run.hearts)) : ''; if ($('notes').textContent !== n) $('notes').textContent = n; if ($('hearts').textContent !== h) $('hearts').textContent = h;
}

// ---------- what happens on the way ----------
const TIP = { water: ['Get louder at the edge, and hold the note!', 'Splash! A longer note flies further.'], burr: ['Watch out for the burrs.', 'Ouch! Time that one.'], cat: ['Softly near the cat!', 'You woke the cat! Just hum past it.'] };
function happen(e) {
  const x = run.x, y = run.y, c = coatNow;
  if (e.type === 'jump') { audio.jump(); bird.bump(2.2 + e.v * 1.5); world.dust(x, y, 7); }
  else if (e.type === 'land') { bird.bump(-Math.min(5, e.hard * 0.6)); if (e.hard > 3) { world.dust(x, y, 6); audio.land(); } }
  else if (e.type === 'note') { audio.note(e.n); for (let i = 0; i < 7; i++) world.bits.add('star', e.o.x, e.o.y, 0.6, { vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.3) * 4, drag: 3, spin: 5, life: 0.5, s: 0.18, col: '#ffe27a' }); }
  else if (e.type === 'heart') { audio.heart(); world.party(e.o.x, e.o.y, 24); say('One more heart!'); }
  else if (e.type === 'flap') world.feathers(x, y + 0.5, [c.back, c.tip], 2);
  else if (e.type === 'bounce') { audio.bounce(); bird.bump(6); const g = world.things.get(e.o.id); if (g) g.userData.sv = -7; world.dust(x, y, 8, '#ffd9e6'); }
  else if (e.type === 'plank') { audio.plank(); world.plankFalls(e); } else if (e.type === 'scramble') { bird.bump(3); world.dust(x, y, 4); }
  else if (e.type === 'ouch') { navigator.vibrate?.(60); world.shake = e.why === 'water' ? 0.35 : 0.7; const n = G.tips[e.why] = (G.tips[e.why] || 0) + 1; say(TIP[e.why][n > 1 ? 1 : 0]); if (e.why === 'water') { audio.splash(); world.splash(x, 1.3); } else { e.why === 'cat' ? audio.cat() : audio.ouch(); world.feathers(x, y + 0.5, [c.back, c.belly, c.tip], 22); } }
  else if (e.type === 'revive') { world.dust(run.x, run.y, 12, '#ffffff'); bird.bump(4); }
  else if (e.type === 'finish' || e.type === 'over') end(e.type === 'finish');
}
async function end(won) {
  const me = token; G.live = false; if (won) { world.party(run.x + 0.4, run.y + 0.6); setTimeout(() => me === token && world.party(run.x + 0.8, run.y + 1.2, 60), 450); } else audio.over(); await wait(won ? 1.7 : 1.1); if (me !== token) return; const reel = film.r ? film.stop() : null; results(won, reel);
}
function results(won, reel) {
  const m = G.mode, sc = run.clock + run.falls * PENALTY, pts = Math.max(0, Math.round(run.far) * 10 + run.notes * 20 - (run.endless ? 0 : run.falls * 50)); let medal = '', again = 'Again'; go('result'); $('stars').hidden = $('ranks').hidden = $('tell').hidden = true; $('again').hidden = false; $('rBig').textContent = '';
  if (m !== 'party') scores.submit('loud-bird', pts, { mode: m });
  if (m === 'level') {
    const n = 1 + (run.falls === 0) + (run.notes >= run.course.notes * 0.8), old = stars[G.n], before = total(); stars[G.n] = { n: Math.max(n, old?.n || 0), time: Math.min(run.clock, old?.time || 1e9) }; S.set('stars', stars); const got = COATS.find(c => c.stars > before && c.stars <= total());
    $('rHead').textContent = ['You made it!', 'Lovely singing!', 'Perfect!'][n - 1]; $('stars').hidden = false; [...$('stars').children].forEach((s, i) => { s.className = ''; void s.offsetWidth; s.className = i < n ? 'on' : ''; }); $('rBig').textContent = `${run.clock.toFixed(1)} s`; $('rNote').textContent = `${run.notes} of ${run.course.notes} notes · ${run.falls ? plural(run.falls, 'fall') : 'no falls'}`; medal = got ? `New colour: ${got.name}` : old && run.clock < old.time ? 'Fastest yet' : ''; audio.win(n);
    const last = G.n + 1 >= LEVELS.length; $('next').textContent = last ? 'Play endless' : `Level ${G.n + 2}`; $('next').onclick = () => begin(last ? { mode: 'endless' } : { mode: 'level', n: G.n + 1 });
  } else if (m === 'endless') { const d = Math.floor(run.far), old = S.get('endless', 0); if (d > old) { S.set('endless', d); if (old) medal = 'New best'; } $('rHead').textContent = 'What a voice!'; $('rBig').textContent = `${num(d)} m`; $('rNote').textContent = `${plural(run.notes, 'note')} · ${num(pts)} points${old && d <= old ? ` · best ${num(old)} m` : ''}`; $('next').textContent = 'Sing again'; $('next').onclick = () => begin({ mode: 'endless' }); $('again').hidden = true; tell(`I sang my way ${num(d)} m in Loud Bird. Can you go further?`); }
  else if (m === 'daily') { const d = daily(), first = !d.time; if (first || sc < d.time) { S.set('daily', { date: d.date, time: sc, falls: run.falls, streak: first ? d.streak + 1 : d.streak }); if (!first) medal = 'Better than before'; } const now = daily(); $('rHead').textContent = 'Today’s course: done!'; $('rBig').textContent = `${sc.toFixed(1)} s`; $('rNote').textContent = `${run.falls ? `${plural(run.falls, 'fall')} added ${run.falls * PENALTY} s` : 'No falls!'} · best today ${now.time.toFixed(1)} s · ${plural(now.streak, 'day')} in a row`; audio.win(2); $('next').textContent = 'Try to beat it'; $('next').onclick = () => begin({ mode: 'daily' }); $('again').hidden = true; tell(`Loud Bird, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${sc.toFixed(1)} s with ${run.falls ? plural(run.falls, 'fall') : 'no falls'}. Same course for everyone today. Beat me!`); }
  else {
    G.all.push({ i: G.turn, score: sc, falls: run.falls }); const more = G.turn + 1 < G.players; $('rHead').textContent = more ? `${NAMES(G.turn)}: ${sc.toFixed(1)} s` : `${NAMES(leader())} wins!`; $('rNote').textContent = more ? `${run.falls ? plural(run.falls, 'fall') : 'No falls!'}` : 'Each fall added 3 seconds.'; $('ranks').hidden = more; $('ranks').innerHTML = [...G.all].sort((a, b) => a.score - b.score).map(a => `<li><i style="background:${tint(a.i).back}"></i>${NAMES(a.i)}<span>${a.score.toFixed(1)} s</span></li>`).join(''); audio.win(more ? 1 : 3); $('again').hidden = true;
    $('next').textContent = more ? `Pass to ${NAMES(G.turn + 1)}` : 'Play again'; $('next').onclick = () => { if (more) { G.turn++; film.drop(); clearFilm(); pass(++token); } else begin({ mode: 'party', players: G.players }); };
  }
  $('rBest').hidden = !medal; $('rBest').textContent = medal; $('again').textContent = again; $('again').onclick = () => begin({ mode: m, n: G.n });
  const me = token; reel?.then(b => { if (b && b.size > 20000 && me === token && state === 'result') { filmUrl = URL.createObjectURL(b); $('filmV').src = filmUrl; $('film').hidden = false; $('filmSave').onclick = () => shareFile(b, 'loud-bird'); } });
}
function tell(text) { $('tell').hidden = false; $('tell').onclick = async () => { const url = `${location.origin}/games/loud-bird/`; try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(`${text} ${url}`); say('Copied'); } catch { say(text, 5); } }; }
let filmUrl = ''; function clearFilm() { $('film').hidden = true; const v = $('filmV'); v.pause(); v.removeAttribute('src'); v.load(); if (filmUrl) URL.revokeObjectURL(filmUrl); filmUrl = ''; }

// ---------- pause ----------
function pause(why = '') { if (state !== 'play') return; $('zNote').textContent = why; toggles(); go('paused'); }
$('pauseBtn').addEventListener('click', () => pause()); $('resume').addEventListener('click', async () => { const me = token, cal = voice.cal; audio.back(); audio.poke(); if (!voice.live) { film.drop(); if (!await listen(me)) { if (me === token) noMic(me); return; } voice.cal = cal; } go('play'); keepAwake(); });
$('restart').addEventListener('click', () => { if (G.mode === 'party') play(++token); else begin({ mode: G.mode, n: G.n }); });
$('recheck').addEventListener('click', async () => { const keep = G, me = ++token; film.drop(); audio.back(); audio.poke(); if (!await listen(me)) { if (me === token) noMic(me); return; } if (await check(me)) { G = keep; play(me); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') { film.drop(); pause('We stopped listening while you were away.'); } else if (state === 'check' && !asking) title(); cancelAnimationFrame(raf); raf = 0; if (!asking) { voice.close(); face(); audio.quiet(); } lock?.release?.().catch(() => {}); lock = null; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); audio.back(); } }); addEventListener('pagehide', () => voice.close());
let lock = null; async function keepAwake() { try { lock ||= await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } catch { /* not allowed now */ } }

addEventListener('keydown', e => { if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (state === 'play') pause(); else if (state === 'paused') $('resume').click(); } });
for (const n of ['contextmenu', 'gesturestart']) document.addEventListener(n, e => e.preventDefault()); addEventListener('pointerdown', () => audio.poke(), { passive: true });

// ---------- the loop ----------
let raf = 0, last = performance.now(), acc = 0, avg = 16, slow = false, arcs = 0, warm = 0; const STEP = 1 / 120;
function advance(dt) {                                                 // one picture's worth of game
  time += dt; const v = voice.update(dt), playing = state === 'play' && G?.live;
  if (playing) { acc = Math.min(acc + dt, 0.25); while (acc >= STEP) { acc -= STEP; for (const e of run.step(STEP, v)) happen(e); if (!G?.live) break; } run.course.grow?.(run.x); hud(); }
  else if (state === 'play' || state === 'result') run.t += dt;
  const hurt = run.state === 'dead', cat = run.course.things.find(o => o.k === 'cat' && o.near && !o.awake), joy = run.state === 'done' && run.course.end < Infinity && state !== 'title'; const idle = !['play', 'paused'].includes(state);
  bird.look.set(idle ? Math.sin(time * 0.7) * 0.7 : cat ? -0.6 : 0.55, idle ? 0.15 : run.ground ? 0 : run.vy * 0.12);
  bird.root.position.set(run.x, run.y, 0.22); bird.root.visible = !(hurt && run.y < WATER - 0.35) && !(run.safe > 0 && run.state === 'run' && Math.floor(run.safe * 11) % 2); bird.update(dt, time, { v: idle && state !== 'check' ? 0 : v, speed: Math.abs(run.vx), air: !run.ground, vy: run.vy, flap: run.flap, mood: hurt ? 'hurt' : joy ? 'joy' : cat ? 'hush' : '', yaw: joy ? 0.25 : idle ? 0.42 : 0.98 });
  world.update(dt, time, run, bird, state === 'play' || state === 'check' ? v : 0);
  if ((state === 'play' || state === 'check') && v >= VOICE.walk && !hurt && (arcs -= dt * (0.6 + v)) < 0) { arcs = 0.13; const jump = v >= VOICE.jump, yaw = state === 'check' ? 0.35 : 0.8; world.bits.add(jump ? 'arc' : Math.random() < 0.5 ? 'note' : 'notes', run.x + 0.62 * yaw + 0.1, run.y + 0.68, 0.7, jump ? { vx: 3.6 + run.vx, life: 0.42, s: 0.3 + v * 0.35, grow: 1.7, a: 0.85, col: '#fff3c4' } : { vx: run.vx * 0.7 + 0.5 + Math.random() * 0.6, vy: 0.9 + Math.random() * 0.8, life: 1, s: 0.24, col: '#ffffff', r: (Math.random() - 0.5) * 0.6, a: 0.95 }); }
  if (body.dataset.state === 'play') { const f = $('fill'); f.style.transform = `scaleX(${v.toFixed(3)})`; const c = v >= VOICE.jump ? 'j' : v >= VOICE.walk ? 'w' : ''; if (f.className !== c) f.className = c; }
  return v;
}
function frame(now) {
  raf = requestAnimationFrame(frame); const ms = now - last; last = now; const dt = Math.min(0.05, ms / 1000), v = state === 'paused' ? 0 : advance(dt); if (state === 'paused') return;
  R.render(world.scene, world.camera);
  if (film.on) film.frame(now, $('cam'), voice.cam, canvas, { big: $('big').textContent + (run.endless ? '' : ' s'), small: $('small').textContent, v, top: 6 });
  // a phone that can't keep up gets a slightly softer picture, then no replay
  if (state === 'play' && ms < 200) { avg += (ms - avg) * 0.03; if ((warm += ms) > 2500 && avg > 23) { warm = 0; avg = 17; if (dpr > 1.05) { dpr = Math.max(1, dpr - 0.35); fit(); } else if (film.on) { film.drop(); slow = true; } } }
}
title(); raf = requestAnimationFrame(t => { last = t; frame(t); }); keepData(); registerOffline(undefined, { reloadOnUpdate: () => state === 'title' });
window.__bird = { world, bird, voice, audio, film, advance, begin, title, go, results, set, get run() { return run; }, get G() { return G; }, get state() { return state; }, get dpr() { return dpr; } };
