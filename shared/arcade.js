// Pocket Arcade — shared browser storage, scores and offline support for every game.
// Everything lives in this browser's localStorage under "arcade:v1:<namespace>:<key>". No accounts, no server.
const PREFIX = 'arcade:v1:';
const mem = new Map();
let ok = false;
try { const k = PREFIX + '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); ok = true; } catch { ok = false; }

function raw(key) { try { return ok ? localStorage.getItem(key) : mem.get(key) ?? null; } catch { return mem.get(key) ?? null; } }
function write(key, v) { try { ok ? localStorage.setItem(key, v) : mem.set(key, v); } catch { mem.set(key, v); } }

export function store(ns) {
  const full = k => `${PREFIX}${ns}:${k}`;
  return {
    get(key, fallback) {
      const v = raw(full(key));
      if (v == null) return fallback;
      try { return JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) { write(full(key), JSON.stringify(value)); return value; },
    update(key, fn, fallback) { return this.set(key, fn(this.get(key, fallback))); },
    remove(key) { try { ok ? localStorage.removeItem(full(key)) : mem.delete(full(key)); } catch { mem.delete(full(key)); } },
  };
}

// Top-10 table per game: [{ score, at, ...meta }], best first.
export const scores = {
  top(gameId) { return store(gameId).get('scores', []); },
  best(gameId) { const t = this.top(gameId); return t.length ? t[0].score : 0; },
  submit(gameId, score, meta = {}) {
    score = Math.floor(score);
    const list = this.top(gameId), prev = list.length ? list[0].score : 0;
    const entry = { score, at: Date.now(), ...meta };
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const kept = list.slice(0, 10);
    store(gameId).set('scores', kept);
    store(gameId).update('plays', n => n + 1, 0);
    return { best: kept[0].score, isBest: score > prev && score > 0, rank: kept.indexOf(entry) + 1, previous: prev };
  },
  plays(gameId) { return store(gameId).get('plays', 0); },
};

export const settings = store('arcade');

// Wipe one game's data, or everything this arcade saved.
export function clearData(gameId) {
  const keys = [];
  try { for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)); } catch { /* private mode */ }
  for (const k of keys) if (k && k.startsWith(PREFIX) && (!gameId || k.startsWith(`${PREFIX}${gameId}:`))) localStorage.removeItem(k);
  for (const k of [...mem.keys()]) if (!gameId || k.startsWith(`${PREFIX}${gameId}:`)) mem.delete(k);
}

// Ask the browser to keep this data even when space runs low.
export async function keepData() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* not supported */ }
}

// Offline support: one service worker for the whole arcade.
// It also looks for a new version whenever the app comes back to the front, and when a new
// version takes over it reloads the page, unless reloadOnUpdate says now is a bad moment
// (in the middle of a run); the next page you open then has the new version.
export function registerOffline(onReady, { reloadOnUpdate = true } = {}) {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const sw = navigator.serviceWorker;
  let hadController = !!sw.controller, reloading = false;
  sw.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }       // first install: nothing to refresh
    const ok = typeof reloadOnUpdate === 'function' ? reloadOnUpdate() : reloadOnUpdate;
    if (ok && !reloading) { reloading = true; location.reload(); }
    else window.__arcadeUpdateReady = true;
  });
  const go = () => sw.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 20 * 60 * 1000);
    if (onReady) sw.ready.then(() => onReady(reg));
  }).catch(() => { /* offline mode unavailable */ });
  document.readyState === 'complete' ? go() : window.addEventListener('load', go, { once: true });
}

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
