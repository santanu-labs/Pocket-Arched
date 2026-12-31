// Air Strings — the game: screens, modes, and the loop that ties hands, strings, sound and picture together.
import { store, scores, keepData, registerOffline } from '/shared/arcade.js';
import { SOUNDS, MOODS, LIGHTS, TUNES, parse, label, today, seeded } from './config.js';
import { Harp } from './strings.js';
import { Hands, download } from './hands.js';
import { Sound } from './audio.js';
import { Stage } from './stage.js';
import { Film, canFilm, shareFile } from './film.js';

const $ = id => document.getElementById(id), S = store('air-strings'), body = document.body, wait = s => new Promise(f => setTimeout(f, s * 1000)), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), now = () => performance.now() / 1000;
const set = { room: true, sound: true, film: true, tone: 'sitar', mood: 'bhoopali', drone: true, light: 0, pace: 'wait', ...S.get('settings', {}) }, save = () => S.set('settings', set), stars = S.get('stars', {}), total = () => Object.values(stars).reduce((a, n) => a + n, 0), mood = () => MOODS.find(m => m.id === set.mood) || MOODS[0], light = () => LIGHTS[LIGHTS[set.light]?.need <= total() ? set.light : 0], plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const canvas = $('gl'), stage = new Stage(canvas), harp = new Harp(), hands = new Hands($('cam')), snd = new Sound(set), film = new Film(); stage.paint(light());
let dpr = Math.min(2, devicePixelRatio || 1), W = 0, H = 0; function fit() { W = innerWidth; H = innerHeight; stage.size(W, H, dpr); hands.size(W, H); const tall = harp.H > harp.W; harp.size(W, H); if (G?.lay && tall !== H > W) G.lay(); if (state === 'title') deco(); }
let state = 'title', G = null, token = 0, touch = false, time = 0; const SCREENS = ['title', 'tunes', 'tone', 'check', 'nocam', 'paused', 'result'];
function go(s) { state = s; body.dataset.state = s; for (const id of SCREENS) $(id).hidden = id !== s; if (s !== 'play') { $('count').textContent = ''; $('toast').classList.remove('on'); } room(); }
const room = () => body.classList.toggle('room', set.room && hands.live && !touch && !['title', 'tunes', 'tone'].includes(state));
let toastT; function say(t, s = 2.6) { clearTimeout(toastT); $('toast').textContent = t; $('toast').classList.add('on'); toastT = setTimeout(() => $('toast').classList.remove('on'), s * 1000); }
const button = (html, on, cls = '') => { const b = document.createElement('button'); b.innerHTML = html; b.className = cls; b.addEventListener('click', on); return b; };
const starText = n => [0, 1, 2].map(i => (i < n ? '<i>★</i>' : '★')).join('');

// ---------- menus ----------
let rest = 0; function deco() { harp.clear(); const r = $('title').querySelector('.card').getBoundingClientRect(), tall = H > W; harp.free = false; if (tall) { if (r.top > 150) harp.lay([55, 60, 64, 67, 72], [0.04, 0, 0.96, Math.max(0.2, (r.top - 100) / H)]); } else harp.lay([55, 60, 64, 67, 72], [0, 0.02, Math.max(0.3, r.left / W), 0.8]); }
function title() {
  token++; G = null; touch = false; film.drop(); clearFilm(); snd.drone(false); snd.hush(); hands.on = false; clearTimeout(rest); rest = setTimeout(() => { if (['title', 'tunes', 'tone'].includes(state)) hands.close(); }, 20000); go('title'); deco(); const d = daily(), n = TUNES.filter(t => stars[t.id]).length;
  $('mTunes').textContent = `${total()} of ${TUNES.length * 3} stars`; $('mEcho').textContent = S.get('echo', 0) ? `Best ${S.get('echo')} notes` : 'He plays, you follow'; $('mDaily').textContent = d.best ? `${plural(d.best, 'note')}${d.streak > 1 ? ` · ${d.streak} days` : ''}` : 'New every day'; $('mTone').textContent = `${SOUNDS.find(s => s.id === set.tone).name}, ${mood().name}`; void n; toggles();
}
function toggles() { for (const b of document.querySelectorAll('.toggle')) { b.setAttribute('aria-pressed', !!set[b.dataset.set]); if (b.dataset.set === 'film') b.hidden = !canFilm(); } }
for (const b of document.querySelectorAll('.toggle')) b.addEventListener('click', () => { const k = b.dataset.set; set[k] = !set[k]; save(); if (k === 'sound') { snd.unlock(); snd.on(set.sound); } toggles(); room(); });
for (const b of document.querySelectorAll('[data-title]')) b.addEventListener('click', title);
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => ({ tunes, tone })[b.dataset.go]());
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => begin({ mode: b.dataset.mode })); $('play').addEventListener('click', () => begin({ mode: 'free' }));
function seg(id, value, pick) { for (const b of $(id).children) { b.setAttribute('aria-pressed', b.dataset.v === value()); b.onclick = () => { pick(b.dataset.v); save(); seg(id, value, pick); }; } }
function tunes() {
  const note = () => { $('paceN').textContent = set.pace === 'wait' ? 'The next string glows and waits for you. Up to 2 stars.' : 'Flick each string when its ring closes. Up to 3 stars.'; }; seg('pace', () => set.pace, v => { set.pace = v; note(); }); note();
  $('tuneList').replaceChildren(...TUNES.map((t, i) => button(`<span class="n">${i + 1}</span><span><b>${t.name}</b><small>${t.by}</small></span><span class="st" aria-label="${stars[t.id] || 0} of 3 stars">${starText(stars[t.id] || 0)}</span>`, () => begin({ mode: 'tune', n: i })))); harp.clear(); go('tunes');
}
let hearing = 0; async function hear() { const me = ++hearing; snd.unlock(); const sc = mood().scale, n = [0, 2, 4].map(i => 60 + (sc[i % sc.length])); await Promise.all([snd.load(set.tone, n), snd.space(sc)]); for (const m of n) { if (me !== hearing || state !== 'tone') return; snd.pluck({ midi: m, vel: 0.62, pos: 0.25, key: 'try' + m }); stage.sing = 0.8; await wait(0.42); } }
function tone() {
  const list = (id, items, on, pick, art = () => '') => $(id).replaceChildren(...items.map((x, i) => { const b = button(`${art(x)}<b>${x.name}</b><span>${x.need > total() ? plural(x.need, 'star') : x.note || ''}</span>`, () => { pick(x, i); save(); tone(); }, on(x, i) ? 'on' : ''); b.disabled = x.need > total(); return b; }));
  list('sounds', SOUNDS, x => x.id === set.tone, x => { set.tone = x.id; hear(); }); list('moods', MOODS, x => x.id === set.mood, x => { set.mood = x.id; hear(); }); list('lights', LIGHTS, x => x === light(), (x, i) => { set.light = i; stage.paint(x); }, x => `<i style="background:linear-gradient(90deg, ${x.c.join(', ')})"></i>`); seg('drone', () => (set.drone ? 'on' : 'off'), v => { set.drone = v === 'on'; }); if (state !== 'tone') { harp.clear(); go('tone'); }
}
function daily() { const d = S.get('daily', {}), t = today(); if (d.date === t) return d; return { date: t, best: 0, streak: d.date === today(new Date(Date.now() - 864e5)) && d.best ? d.streak : 0 }; }

// ---------- getting ready: camera, hand finder, sound, and a look at your hands ----------
const NOCAM = { NotAllowedError: 'The camera is blocked for this site. On iPhone: Settings › Apps › Safari › Camera › Allow (Chrome: Settings › Apps › Chrome › Camera). On Android: the lock next to the address › Permissions › Camera.', NotFoundError: 'This device has no front camera.', NotReadableError: 'Another app is using the camera. Close it and try again.' };
const needs = o => (o.mode === 'tune' ? parse(TUNES[o.n]).map(n => n.m) : o.mode === 'free' ? harp.notes(48, 84) : o.mode === 'duel' ? DUEL : ECHO), scaleOf = o => (o.mode === 'tune' ? MOODS.find(m => m.id === TUNES[o.n].raga)?.scale || [0, 2, 4, 5, 7, 9, 11] : o.mode === 'free' ? mood().scale : MOODS[0].scale);
const ECHO = [60, 62, 64, 67, 69], DUEL = [60, 64, 67, 72];
async function begin(o) {
  const me = ++token; film.drop(); clearFilm(); snd.unlock(); snd.hush(); snd.drone(false); harp.clear(); harp.scale = scaleOf(o); keepAwake(); G = null; const calm = q => q.catch(e => console.warn('sound:', e?.message || e)), tone = Promise.race([Promise.all([calm(snd.load(set.tone, needs(o))), calm(snd.space(harp.scale))]), wait(12)]);   // trouble with the sound never stops the game
  if (o.touch) touch = true; if (!touch) { $('cBar').style.transform = 'scaleX(0)'; if (!hands.live || !hands.ready) { $('cHead').textContent = 'Getting ready'; $('cNote').textContent = S.get('got', 0) ? 'One moment…' : 'Fetching the hand finder. Only the first time, about 17 MB.'; $('hands').hidden = true; go('check'); } $('cTouch').onclick = () => begin({ ...o, touch: true });
    const cam = await hands.camera(); if (me !== token) return; if (!cam) { $('nNote').textContent = NOCAM[hands.why] || 'The camera didn’t start. Close other apps that use it and try again.'; $('nCode').textContent = hands.why; $('nGo').onclick = () => begin(o); $('nTouch').onclick = () => begin({ ...o, touch: true }); go('nocam'); return; } room();
    if (!hands.ready) { let ok = false; try { await download(k => { if (me === token) $('cBar').style.transform = `scaleX(${(k * 0.85).toFixed(3)})`; }); ok = await hands.start(!!S.get('gpu', 0)); } catch (e) { hands.note = String(e?.message || e); } if (me !== token) return; if (!ok) { $('nHead').textContent = 'Hands not found'; $('nNote').textContent = navigator.onLine ? 'This browser couldn’t start the hand finder. You can still play by touch.' : 'The first time needs internet, to fetch the hand finder. You can play by touch now.'; $('nCode').textContent = (hands.note || '').slice(0, 120); $('nGo').onclick = () => begin(o); $('nTouch').onclick = () => begin({ ...o, touch: true }); go('nocam'); return; } S.set('got', 1); }
    hands.on = true; if (!await meet(me)) return; }
  if (state === 'check') { $('cHead').textContent = 'Tuning the strings'; $('cNote').textContent = 'One moment…'; } await tone; if (me !== token) return; play(o);
}
// both hands in the picture for a moment
async function meet(me) {
  if (hands.hands.length > 1) return true; $('cHead').textContent = 'Show me your hands'; $('cNote').textContent = 'Stand the phone up against something, sit an arm’s length away, and hold up both hands.'; $('hands').hidden = false; $('cBar').style.transform = 'scaleX(0)'; go('check'); let good = 0, one = 0; const t0 = now(), box = $('hands').children;
  while (good < 1) { await wait(0.05); if (me !== token) return false; if (state !== 'check') continue; const h = hands.hands, L = h.some(q => q.p[9][0] < W / 2), R = h.some(q => q.p[9][0] >= W / 2), n = h.length; box[0].classList.toggle('on', n > 1 || L); box[1].classList.toggle('on', n > 1 || R); good = n > 1 ? good + 0.09 : Math.max(0, good - 0.03); one = n === 1 ? one + 0.05 : one; if (one > 1.2) $('cNote').textContent = 'I see one hand. Show the other one too, or wait a moment to start with one.'; if (one > 3.5) good = 1; $('cBar').style.transform = `scaleX(${cl(good)})`; if (now() - t0 > 9 && !n) $('cNote').textContent = 'I can’t see your hands yet. More light helps, and a little more distance.'; } return true;
}

// ---------- playing ----------
const find = (m, side) => harp.s.find(q => q.midi === m && (side === undefined || q.side === side)), hud = (a, b) => { if ($('big').textContent !== a) $('big').textContent = a; if ($('small').textContent !== b) $('small').textContent = b; }, count = (t, small = '') => { $('count').innerHTML = `<span>${t}${small ? `<small>${small}</small>` : ''}</span>`; };
function ring(q, vel, pos, gain = 1) { snd.pluck({ midi: q.midi, vel, pos, x: (q.ax + (q.bx - q.ax) * pos) / W, key: q.id, gain }); }
function auto(q, vel = 0.55) { harp.hit(q, vel, 0.32, now(), 'pip', Math.random() < 0.5 ? 1 : -1); ring(q, vel, 0.32); stage.burst(q, vel * 0.7, 0.4, 1); }
function side(text, on) { const b = $('sideBtn'); b.hidden = !text; b.textContent = text || ''; b.onclick = on; }
function play(o) {
  const me = token; harp.clear(); harp.free = o.mode === 'free'; harp.scale = scaleOf(o); G = { ...o, live: true, me, t0: now(), plucks: 0, cues: [] }; $('pips').textContent = ''; side(''); hud('', ''); go('play'); const m = o.mode; if (set.film && canFilm() && !slow) film.begin(snd.ac, snd.out, W, H);
  if (m === 'free') { hud('', `${mood().name} · ${SOUNDS.find(s => s.id === set.tone).name}`); if (set.drone) snd.drone(true, mood().scale.includes(7) ? 7 : 5); const flip = () => { if (harp.s.length) { for (const q of harp.s) snd.stop(q.id, 0.2); harp.clear(); side('Ready strings', flip); } else { ready(); side('Clear', flip); } }; G.flip = () => side(harp.s.length ? 'Clear' : 'Ready strings', flip); if (touch) ready(); G.flip(); teach(me); }
  else if (m === 'tune') tune(me); else if (m === 'duel') duel(me); else echo(me);
}
function ready() { const n = harp.notes(55, 79), k = n.length > 8 ? n.slice(0, 8) : n; harp.lay(k); }
// a first lesson, one step at a time, only until each thing has been done once
async function teach(me) {
  const did = G.did = { make: false, placed: false, pluck: false, hold: false }; if (touch) { say('Swipe across the strings. Hold a finger still, then drag, to make a new one.', 5); return; } if (S.get('taught', 0)) { say('Pinch with both hands and pull', 3); return; }
  const until = async (k, text) => { let t = -9; while (!did[k]) { if (me !== token || !G) return false; if (state === 'play' && now() - t > 7) { say(text, 6.4); t = now(); } await wait(0.1); } return true; };
  if (!await until('make', 'Pinch with both hands, close together, then pull apart')) return; if (!await until('placed', 'Long is low, short is high. Open your fingers to let go')) return; await wait(0.5); if (!await until('pluck', 'Now flick the string with one finger')) return; await wait(1.4); if (!await until('hold', 'Pinch a string in the middle, pull, and let go')) return; say('Beautiful. Now make more strings!', 3.4); S.set('taught', 1);
}
// events from the strings
let lastTick = 0; function happen(list) {
  for (const e of list) {
    const q = e.q; if (state !== 'play' || !G?.live) continue; if (G.did) { if (e.type in G.did) G.did[e.type] = true; }
    if (e.type === 'pluck') { G.plucks++; plucked(q, e.vel, e.pos, e.by); if (navigator.vibrate && touch) navigator.vibrate(8); }
    else if (e.type === 'placed') { ring(q, e.vel, 0.3); stage.burst(q, 0.6, 0.5); G.flip?.(); } else if (e.type === 'tune') { const t = now(); if (t - lastTick > 0.09) { lastTick = t; snd.pluck({ midi: q.midi, vel: 0.24, pos: 0.4, key: 'pull', gain: 0.7 }); } }
    else if (e.type === 'bend') snd.bend(q.id, e.bend); else if (e.type === 'gone') { snd.stop(q.id, 0.2); G.flip?.(); }
  }
}
function plucked(q, vel, pos, by) {
  if (G.mode === 'free') { ring(q, vel, pos); stage.burst(q, vel, pos, q.dir); return; }
  G.hit?.(q, vel, pos, by);
}

// ---------- a tune ----------
async function tune(me) {
  const T = TUNES[G.n], notes = parse(T), midis = [...new Set(notes.map(n => n.m))].sort((a, b) => a - b); G.lay = () => { const lit = harp.s.filter(q => q.lit).map(q => q.midi); harp.clear(); harp.lay(midis); for (const m of lit) find(m).lit = 1; }; G.lay(); if (T.raga && set.drone) snd.drone(true);
  Object.assign(G, { good: 0, wrong: 0, all: notes.length }); const show = () => hud(`${G.good}/${G.all}`, T.name);
  if (set.pace === 'wait') {
    let i = 0, open = false; const next = async () => { if (i >= notes.length) return ended(); await wait(i ? 0.13 : 0.6); if (me !== token) return; const q = find(notes[i].m); q.lit = 1; open = true; G.since = now(); show(); };
    G.hit = (q, vel, pos) => { if (open && q.midi === notes[i].m) { open = false; q.lit = 0; ring(q, Math.max(0.42, vel), pos); stage.burst(q, Math.max(0.5, vel), pos, q.dir); i++; G.good++; show(); next(); } else { ring(q, vel * 0.5, pos, 0.32); if (now() - (G.bad || 0) > 0.35 && now() - G.since > 0.25) { G.wrong++; G.bad = now(); } } };
    const ended = async () => { G.hit = null; stage.shower(); await wait(2.2); if (me === token) results(G.wrong <= notes.length * 0.15 ? 2 : 1); }; say('Flick the glowing string', 3); next();
  } else {
    const beat = 60 / (T.bpm * 0.82), LEAD = 1.35; show(); say('Flick when the ring closes', 2.6); for (const n of [3, 2, 1]) { count(n); auto(harp.s[0], 0.25); await wait(Math.max(0.6, beat)); while (state === 'paused' && me === token) await wait(0.1); if (me !== token) return; } $('count').textContent = ''; G.clock = -LEAD; let k = 0; for (const n of notes) { n.t = n.at * beat; n.len = n.d * beat; }
    const WIN = Math.min(0.34, beat * 0.62); G.hit = (q, vel, pos) => { const c = G.clock - 0.05, n = notes.find(a => !a.done && !a.lost && a.m === q.midi && Math.abs(a.t - c) < WIN); if (n) { n.done = true; const off = Math.abs(n.t - c); G.good++; ring(q, Math.max(0.45, vel), pos); stage.burst(q, off < 0.12 ? 1 : 0.55, pos, q.dir); show(); } else ring(q, vel * 0.5, pos, 0.25); };
    G.tick = dt => { G.clock += dt; const c = G.clock; for (const q of harp.s) q.lit = 0; G.cues = []; for (const n of notes) { const d = n.t - c; if (n.done || d > LEAD) continue; if (d < -WIN) { n.lost = true; continue; } if (!n.lost) { const q = find(n.m); G.cues.push({ q, k: cl(d / LEAD) }); if (d < 0.5) q.lit = Math.max(q.lit, 1 - Math.abs(d) * 1.6); } if (d < 0 && !n.soft) { n.soft = true; if (!n.done) snd.pluck({ midi: n.m, vel: 0.2, pos: 0.4, key: 'soft', gain: 0.5 }); } } if (!k && c > notes.at(-1).t + WIN + 0.05) { k = 1; G.tick = null; G.hit = null; G.cues = []; for (const q of harp.s) q.lit = 0; const r = G.good / G.all; if (r >= 0.4) stage.shower(); wait(2).then(() => me === token && results(r >= 0.85 ? 3 : r >= 0.65 ? 2 : r >= 0.4 ? 1 : 0)); } };
  }
}
// ---------- copy Pip ----------
async function echo(me) {
  G.lay = () => { harp.clear(); harp.lay(ECHO); }; G.lay(); const rnd = seeded(G.mode === 'daily' ? `echo ${today()}` : Math.random()), seq = []; const more = () => { let m; do m = ECHO[Math.floor(rnd() * ECHO.length)]; while (seq.length > 1 && m === seq.at(-1) && m === seq.at(-2)); seq.push(m); }; more(); more(); more(); G.lives = 3; G.best = 0; G.mood = ''; const hearts = () => { $('pips').textContent = '♥'.repeat(G.lives) + '♡'.repeat(3 - G.lives); }; hearts(); let i = 0, mine = false, turn = null; const held = async s => { let t = 0; while (t < s) { await wait(0.05); if (me !== token) return false; if (state === 'play') t += 0.05; } return true; };
  G.hit = (q, vel, pos) => { if (!mine) return; ring(q, Math.max(0.4, vel), pos); if (q.midi === seq[i]) { stage.burst(q, Math.max(0.5, vel), pos, q.dir); i++; hud(`${i}/${seq.length}`, 'Your turn'); if (i === seq.length) { mine = false; turn(true); } } else { mine = false; snd.tap(); turn(false); } };
  if (!await held(0.8)) return;
  while (G.lives > 0) {
    hud(String(seq.length), 'Listen'); say(seq.length === 3 && G.lives === 3 ? 'Listen to Pip, then copy him' : 'Listen', 1.6); if (!await held(0.9)) return; const gap = Math.max(0.36, 0.68 - seq.length * 0.022); for (const m of seq) { const q = find(m); q.lit = 1; auto(q, 0.6); if (!await held(gap * 0.7)) return; const r = find(m); r.lit = 0; if (!await held(gap * 0.3)) return; }
    i = 0; hud(`0/${seq.length}`, 'Your turn'); say('Your turn', 1.3); const done = new Promise(f => { turn = f; }); mine = true; const ok = await done; if (me !== token) return;
    if (ok) { G.best = seq.length; G.mood = 'joy'; hud(String(seq.length), 'Yes!'); stage.shower(16); more(); if (!await held(1.15)) return; } else { G.lives--; hearts(); G.mood = 'hush'; hud(String(seq.length), ''); say(G.lives ? 'Not quite. Once more' : `That was ${label(seq[i])}`, 1.7); if (!await held(1.3)) return; } G.mood = '';
  } results();
}
// ---------- two players ----------
async function duel(me) {
  G.lay = () => { harp.clear(); for (const k of [0, 1]) { harp.lay(DUEL, [k * 0.5, 0, k * 0.5 + 0.5, 1]); for (const q of harp.s) q.side ??= k; } }; G.lay(); G.pts = [0, 0]; const show = t => hud(`${G.pts[0]} : ${G.pts[1]}`, t); show('Left and right'); say('One player on each side. Flick your glowing string first!', 3.6); let on = null, turn = null, lastM = 0; const held = async s => { let t = 0; while (t < s) { await wait(0.04); if (me !== token) return false; if (state === 'play') t += 0.04; } return true; };
  G.hit = (q, vel, pos) => { if (on && q.midi === on) { on = null; ring(q, Math.max(0.55, vel), pos); stage.burst(q, 1, pos, q.dir); turn(q.side); } else ring(q, vel * 0.4, pos, 0.2); }; if (!await held(3.4)) return; for (const n of [3, 2, 1]) { count(n); if (!await held(0.7)) return; } $('count').textContent = '';
  while (Math.max(...G.pts) < 10) { if (!await held(0.45 + Math.random() * 1.1)) return; let m; do m = DUEL[Math.floor(Math.random() * 4)]; while (m === lastM); lastM = m; const done = new Promise(f => { turn = f; }); on = m; for (const q of harp.s) q.lit = q.midi === m ? 1 : 0; const w = await done; if (me !== token) return; for (const q of harp.s) q.lit = 0; G.pts[w]++; show(w ? 'Right!' : 'Left!'); }
  stage.shower(); if (await held(1.6)) results();
}

// ---------- the end ----------
async function results(n = 0) {
  const me = token, m = G.mode, o = G; G.live = false; snd.drone(false); const reel = film.on ? film.stop() : Promise.resolve(null); let medal = ''; $('stars').hidden = true; $('tell').hidden = true; $('again').hidden = false; $('rNote').textContent = ''; $('again').onclick = () => begin({ mode: m, n: o.n, touch }); $('next').textContent = 'Play again'; $('next').onclick = $('again').onclick;
  if (m === 'free') { $('rHead').textContent = 'Lovely playing'; $('rBig').textContent = plural(o.plucks, 'note'); $('rNote').textContent = `${mood().name} on ${SOUNDS.find(s => s.id === set.tone).name.toLowerCase()}`; $('again').hidden = true; $('next').textContent = 'Play more'; if (o.plucks) scores.submit('air-strings', o.plucks, { mode: m }); }
  else if (m === 'tune') { const T = TUNES[o.n], was = total(), old = stars[T.id] || 0; if (n > old) { stars[T.id] = n; S.set('stars', stars); if (old) medal = 'New best'; } const got = LIGHTS.find(l => l.need > was && l.need <= total()); if (got) medal = `New string lights: ${got.name}`; $('rHead').textContent = T.name; $('stars').hidden = false; [...$('stars').children].forEach((e, i) => { e.className = ''; void e.offsetWidth; e.className = i < n ? 'on' : ''; }); $('rBig').textContent = set.pace === 'time' ? `${Math.round(o.good / o.all * 100)}%` : ''; $('rNote').textContent = set.pace === 'time' ? `${o.good} of ${o.all} notes in time` : n > 1 ? 'Almost no wrong strings. Try “In time” for the third star.' : `${plural(o.wrong, 'wrong string')}. Fewer gives a second star.`; scores.submit('air-strings', o.good * 10 + n * 100, { mode: m }); const k = o.n + 1; $('next').textContent = k < TUNES.length ? `Next: ${TUNES[k].name}` : 'All tunes'; $('next').onclick = () => (k < TUNES.length ? begin({ mode: 'tune', n: k, touch }) : tunes()); tell(`I played ${T.name} on air with my bare hands. Try Air Strings!`); }
  else if (m === 'duel') { const w = o.pts[1] > o.pts[0]; $('rHead').textContent = `${w ? 'Right' : 'Left'} player wins!`; $('rBig').textContent = `${o.pts[0]} : ${o.pts[1]}`; $('again').hidden = true; $('next').textContent = 'Rematch'; }
  else { const b = o.best; if (m === 'daily') { const d = daily(), first = !d.best; if (first || b > d.best) { S.set('daily', { date: d.date, best: b, streak: first ? d.streak + 1 : d.streak }); if (!first) medal = 'Better than before'; } const q = daily(); $('rHead').textContent = 'Today’s echo'; $('rNote').textContent = `Best today ${q.best} · ${plural(q.streak || 1, 'day')} in a row`; tell(`Air Strings, today’s echo: I copied ${plural(b, 'note')}. Same tune for everyone today. Beat me!`); } else { const old = S.get('echo', 0); if (b > old) { S.set('echo', b); if (old) medal = 'New best'; } $('rHead').textContent = b > 7 ? 'What an ear!' : 'Well copied'; $('rNote').textContent = `Best ${Math.max(b, old)}`; tell(`I copied ${plural(b, 'note')} in Air Strings. Can you?`); } $('rBig').textContent = plural(b, 'note'); $('again').hidden = true; $('next').textContent = 'Try again'; scores.submit('air-strings', b * 50, { mode: m }); }
  $('rBest').hidden = !medal; $('rBest').textContent = medal; harp.clear(); go('result'); reel.then(b => { if (b && b.size > 20000 && me === token && state === 'result') { filmUrl = URL.createObjectURL(b); $('filmV').src = filmUrl; $('film').hidden = false; $('filmSave').onclick = () => shareFile(b, 'air-strings'); } });
}
function tell(text) { $('tell').hidden = false; $('tell').onclick = async () => { const url = `${location.origin}/games/air-strings/`; try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(`${text} ${url}`); say('Copied'); } catch { say(text, 5); } }; }
let filmUrl = ''; function clearFilm() { $('film').hidden = true; const v = $('filmV'); v.pause(); v.removeAttribute('src'); v.load(); if (filmUrl) URL.revokeObjectURL(filmUrl); filmUrl = ''; }

// ---------- pause ----------
function pause(why = '') { if (state !== 'play' || !G?.live) return; $('zNote').textContent = why; $('finish').hidden = G.mode !== 'free'; toggles(); snd.drone(false); go('paused'); }
$('pauseBtn').addEventListener('click', () => pause()); $('resume').addEventListener('click', async () => { snd.back(); snd.unlock(); const me = token, o = G; if (!touch && !hands.live) { if (!await hands.camera()) { if (me === token) begin({ mode: o.mode, n: o.n }); return; } if (me !== token) return; } if (o.mode === 'free' && set.drone) snd.drone(true, mood().scale.includes(7) ? 7 : 5); go('play'); keepAwake(); });
$('restart').addEventListener('click', () => { snd.back(); begin({ mode: G.mode, n: G.n, touch }); }); $('finish').addEventListener('click', () => { snd.back(); results(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { film.drop(); if (state === 'play') pause('The camera was off while you were away.'); cancelAnimationFrame(raf); raf = 0; if (state !== 'check') { hands.close(); snd.quiet(); } room(); lock?.release?.().catch(() => {}); lock = null; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); snd.back(); } }); addEventListener('pagehide', () => hands.close());
let lock = null; async function keepAwake() { try { lock ||= await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } catch { /* not allowed now */ } }
addEventListener('keydown', e => { if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (state === 'play') pause(); else if (state === 'paused') $('resume').click(); } const n = '12345678'.indexOf(e.key); if (n >= 0 && e.key && state === 'play' && harp.s[n] && !e.repeat) happen([harp.hit(harp.s[n], 0.7, 0.3, now(), 'key')]); });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault()); addEventListener('pointerdown', () => { if (snd.ac && snd.ac.state !== 'running') snd.back(); }, { passive: true });

// ---------- hands and fingers ----------
hands.onhands = (list, t) => { if (state === 'play') happen(harp.feed(list.map(h => ({ id: h.id, x: h.x + h.vx * 0.018, y: h.y + h.vy * 0.018, px: h.px, py: h.py, pinch: h.pinch })), t)); };
const fingers = new Map(); canvas.addEventListener('pointerdown', e => {
  if (state !== 'play') return; canvas.setPointerCapture?.(e.pointerId); const id = 'p' + e.pointerId, x = e.clientX, y = e.clientY, f = { id, x, y, x0: x, y0: y, t: now(), q: null }; fingers.set(e.pointerId, f); harp.feed([{ id, x, y, px: x, py: y, pinch: false }], now()); let best = null, d = harp.S * 0.045; for (const q of harp.s) { const n = harp.near(q, x, y); if (n.u > 0.02 && n.u < 0.98 && Math.abs(n.v) < d) { d = Math.abs(n.v); best = [q, n.u]; } } if (best) { happen([harp.hit(best[0], 0.62, best[1], now(), id)]); harp.f.get(id).was.set(best[0].id, { at: now() + 0.05, off: 0 }); }
  else if (harp.free) f.hold = setTimeout(() => { if (Math.hypot(f.x - f.x0, f.y - f.y0) < 10 && state === 'play' && fingers.has(e.pointerId)) { f.q = harp.add(f.x, f.y, f.x + 1, f.y, harp.tune(1)); f.q.held = true; if (navigator.vibrate) navigator.vibrate(15); } }, 280);
});
canvas.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f || state !== 'play') return; for (const c of e.getCoalescedEvents?.() || [e]) { f.x = c.clientX; f.y = c.clientY; } if (f.q) { f.q.bx = f.x; f.q.by = f.y; const m = harp.tune(Math.hypot(f.q.bx - f.q.ax, f.q.by - f.q.ay)); if (m !== f.q.midi) { f.q.midi = m; happen([{ type: 'tune', q: f.q }]); } } else happen(harp.feed([{ id: f.id, x: f.x, y: f.y, px: f.x, py: f.y, pinch: false }], now())); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { const f = fingers.get(e.pointerId); if (!f) return; clearTimeout(f.hold); fingers.delete(e.pointerId); harp.f.delete(f.id); if (f.q) { const q = f.q; q.held = false; if (Math.hypot(q.bx - q.ax, q.by - q.ay) < harp.S * 0.12) harp.s = harp.s.filter(s => s !== q); else { harp.hit(q, 0.55, 0.3, now(), f.id); happen([{ type: 'placed', q, vel: 0.55 }]); if (harp.s.length > 8) happen([{ type: 'gone', q: harp.s.shift() }]); } } });

// ---------- the loop ----------
let raf = 0, last = performance.now(), avg = 16, warm = 0, idle = 2, perf = 0, slow = false;
function advance(dt) {
  time += dt; const t = now(), menu = ['title', 'tunes', 'tone'].includes(state), tall = H > W; if (state === 'play') G?.tick?.(dt); if (state === 'title' && harp.s.length && (idle -= dt) < 0) { idle = 0.7 + Math.random() * 1.5; const q = harp.s[Math.floor(Math.random() * harp.s.length)]; harp.hit(q, 0.4 + Math.random() * 0.4, 0.25 + Math.random() * 0.5, t, 'pip'); stage.burst(q, 0.35, q.pos); }
  let pip = null; if (state === 'title') { const r = $('title').querySelector('.card').getBoundingClientRect(); pip = tall ? (r.top > 90 ? { x: W * 0.5, y: r.top + 16, s: Math.min(150, r.top * 0.62) } : null) : { x: r.left / 2, y: H - 2, s: Math.min(130, H * 0.32) }; } else if (state === 'play' && G?.mode !== 'duel') pip = tall ? { x: W / 2, y: H - 14, s: Math.min(134, H * 0.155) } : { x: 62, y: H - 4, s: Math.min(112, H * 0.29) };
  const lead = hands.hands.length ? cl(t - hands.last, 0, 0.05) + 0.018 : 0; stage.frame(dt, t, harp, { room: body.classList.contains('room'), hands: menu || touch ? [] : hands.hands, lead, names: state === 'play' && G?.mode !== 'duel', cues: G?.cues, mood: G?.mood || '', idle: menu, pip });
}
function frame(n) {
  raf = requestAnimationFrame(frame); const ms = n - last; last = n; if (state === 'paused') return; advance(Math.min(0.05, ms / 1000)); if (film.on) film.frame(n, $('cam'), body.classList.contains('room'), canvas, { big: $('big').textContent });
  if (state === 'play' && ms < 200 && !window.__air.keep) { avg += (ms - avg) * 0.03; if ((warm += ms) > 3000 && avg > 24) { warm = 0; avg = 17; if (dpr > 1.05) { dpr = Math.max(1, dpr - 0.35); stage.size(W, H, dpr); } else if (film.on) { film.drop(); slow = true; } } }
  // remember which way of finding hands is quicker on this phone
  if (!perf && hands.count > 90) { perf = 1; const p = S.get('perf', {}); p[hands.gpu ? 'gpu' : 'cpu'] = hands.ms; S.set('perf', p); if (p.cpu > 42 && p.gpu === undefined) S.set('gpu', 1); else if (p.gpu !== undefined) S.set('gpu', p.gpu < p.cpu * 0.8 ? 1 : 0); }
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
W = innerWidth; H = innerHeight; harp.size(W, H); fit(); title(); raf = requestAnimationFrame(t => { last = t; frame(t); }); keepData(); registerOffline(undefined, { reloadOnUpdate: () => state === 'title' });
window.__air = { harp, hands, snd, stage, film, set, stars, begin, title, happen, results, advance, now, get G() { return G; }, get state() { return state; }, stop() { cancelAnimationFrame(raf); raf = 0; } };
