// Taking, judging and keeping photos. Pictures live in this browser's own storage and are never sent anywhere.
import { ANIMALS, SCORE, PAIR } from './config.js';

// ---------- judging ----------
export function judge(actors) {
  const seen = actors.filter(a => a.visible && a.t >= a.free).map(a => ({ a, off: Math.hypot(a.x * 0.8, a.y) })).sort((p, q) => p.off - q.off); if (!seen.length) return null;
  const { a, off } = seen[0], big = a.tall > 0.17 && a.tall < 0.95, near = off < 0.42, pair = seen.length > 1 && seen[1].off < 0.95, moment = !!a.trick && !a.trick.calm;
  const stars = 1 + (big && near ? 1 : 0) + (moment || pair ? 1 : 0);
  return { id: a.id, a, stars, pair, moment, near, big, second: pair ? seen[1].a : null, points: Math.round((SCORE[stars] * ANIMALS[a.id].x + (pair ? PAIR : 0)) / 10) * 10, tip: !near ? 'Put it in the middle' : !big ? (a.tall >= 0.95 ? 'Zoom out a little' : 'Get closer: pinch to zoom') : !(moment || pair) ? 'Wait for a yawn, a dance or a friend' : '' };
}

// ---------- the picture: the room, with the animals in front ----------
export function snap(video, gl, live, zoom) {
  const W = innerWidth, H = innerHeight, side = Math.min(W * 0.92, H * 0.62), w = Math.round(side), h = Math.round(Math.min(H * 0.8, side * 1.18)), k = Math.min(3, 1000 / w), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(-(W - w) / 2, -(H - h) / 2);
  if (live && video.videoWidth) { const s = Math.max(W / video.videoWidth, H / video.videoHeight) * zoom, vw = video.videoWidth * s, vh = video.videoHeight * s; g.drawImage(video, (W - vw) / 2, (H - vh) / 2, vw, vh); }
  g.drawImage(gl, 0, 0, W, H); return c;
}
export function card(shot, text, stars, who) {                  // a print with a white border, for sharing
  const p = 44, c = document.createElement('canvas'); c.width = shot.width + p * 2; c.height = shot.height + p + 190; const g = c.getContext('2d'); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, c.width, c.height); g.drawImage(shot, p, p); g.fillStyle = '#3a2413'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(c.width * 0.062)}px ui-rounded, system-ui, sans-serif`; const y = shot.height + p + 72; g.fillText(text, p + 4, y); g.textAlign = 'right'; g.fillStyle = '#f0a02c'; g.fillText('★'.repeat(stars), c.width - p, y); g.textAlign = 'left'; g.fillStyle = '#a58a6d'; g.font = `600 ${Math.round(c.width * 0.03)}px system-ui, sans-serif`; g.fillText(who ? `Photo by ${who} · Peekaboo Safari` : 'Peekaboo Safari · Pocket Arcade', p + 4, y + 62); return c;
}
export const blobOf = (c, q = 0.86) => new Promise(f => c.toBlob(f, 'image/jpeg', q));

// ---------- the album (IndexedDB; falls back to memory in private mode) ----------
const mem = new Map(); let dbp;
const open = () => dbp ||= new Promise(f => { try { const r = indexedDB.open('peekaboo', 1); r.onupgradeneeded = () => r.result.createObjectStore('best'); r.onsuccess = () => f(r.result); r.onerror = r.onblocked = () => f(null); } catch { f(null); } });
export const album = {
  async all() { const d = await open(); if (!d) return new Map(mem); return new Promise(f => { const o = new Map(), r = d.transaction('best').objectStore('best').openCursor(); r.onsuccess = () => { const c = r.result; if (c) { o.set(c.key, c.value); c.continue(); } else f(o); }; r.onerror = () => f(new Map(mem)); }); },
  async put(id, v) { mem.set(id, v); const d = await open(); if (d) await new Promise(f => { try { const t = d.transaction('best', 'readwrite'); t.objectStore('best').put(v, id); t.oncomplete = t.onerror = t.onabort = f; } catch { f(); } }); },
};
export async function share(blob, name) {
  const f = new File([blob], `${name.replace(/[^\p{L}\d]+/gu, '-')}.jpg`, { type: 'image/jpeg' });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return true; } } catch (e) { if (e.name === 'AbortError') return true; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
}
