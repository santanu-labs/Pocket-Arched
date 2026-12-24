// Pocket Arcade — landing page: game tiles from the registry, install prompt, offline badge.
import { scores, registerOffline, clearData, isStandalone } from '/shared/arcade.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function loadGames() {
  try {
    const res = await fetch('/games/registry.json');
    return (await res.json()).games || [];
  } catch { return []; }
}

function bestLine(g) {
  const best = scores.best(g.id), plays = scores.plays(g.id);
  if (!plays) return '<span class="best new">New</span>';
  return `<span class="best">Best <b>${best.toLocaleString()}</b></span>`;
}

// a game shows a live frame from its own renderer (preview module) or a cover image
const art = (g, cls) => g.preview
  ? `<canvas class="preview ${cls}" data-preview="${esc(g.preview)}" role="img" aria-label="${esc(g.title)} preview"></canvas>`
  : `<img class="${cls}" src="${esc(g.cover)}" alt="" width="1200" height="675" loading="lazy">`;

function paintPreviews() {
  for (const c of document.querySelectorAll('canvas[data-preview]')) {
    import(c.dataset.preview).then(m => m.drawPreview(c)).catch(() => { /* leave the dark tile */ });
  }
}
let resizeT = 0;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(paintPreviews, 250); });

function render(games) {
  const feat = games.find(g => g.featured) || games[0];
  if (feat) {
    const plays = scores.plays(feat.id);
    $('featured').innerHTML = `
      <a class="hero" href="${esc(feat.path)}" style="--accent:${esc(feat.accent || '#f4902c')}">
        ${art(feat, 'hero-art')}
        <div class="hero-body">
          <p class="eyebrow">Featured</p>
          <h2>${esc(feat.title)}</h2>
          <p class="desc">${esc(feat.description)}</p>
          <div class="meta">${(feat.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}${bestLine(feat)}</div>
          <span class="cta"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>${plays ? 'Play again' : 'Play now'}</span>
        </div>
      </a>`;
  }
  const rest = games.filter(g => g !== feat);
  $('grid').innerHTML = rest.map(g => `
    <a class="tile" href="${esc(g.path)}" style="--accent:${esc(g.accent || '#f4902c')}">
      <div class="art">${art(g, '')}</div>
      <div class="tile-body">
        <h3>${esc(g.title)}</h3>
        <p>${esc(g.tagline)}</p>
        <div class="meta">${(g.tags || []).slice(0, 2).map(t => `<span class="tag">${esc(t)}</span>`).join('')}${bestLine(g)}</div>
      </div>
    </a>`).join('') + `
    <div class="tile soon" aria-label="More games coming soon">
      <div class="soon-art" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="tile-body"><h3>More games on the way</h3><p>New ones appear here automatically.</p></div>
    </div>`;
  requestAnimationFrame(paintPreviews);
}

// install as an app
// Chromium browsers hand over an install prompt (caught early by the inline script in index.html).
// Everywhere else, Install opens short steps for this browser.
const ua = navigator.userAgent;
const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /android/i.test(ua);
const inApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(ua) || (ios && !/Safari\//.test(ua));
const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4l4 4M6 11v8h12v-8" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function installSteps() {
  if (inApp) return {
    title: ios ? 'Open in Safari first' : 'Open in your browser first',
    steps: ['This page is open inside another app, which can\'t add it to your Home Screen.',
      `Tap <b>Copy link</b>, then paste it into <b>${ios ? 'Safari' : 'Chrome'}</b>.`, 'Tap <b>Install</b> there.'],
    copy: true };
  if (ios) return {
    title: 'Add to your Home Screen',
    steps: [/CriOS|FxiOS|EdgiOS/.test(ua) ? `Tap ${SHARE} <b>Share</b> next to the address bar.` : `Tap ${SHARE} <b>Share</b>. If you don't see it, tap <b>•••</b> first.`,
      'Scroll down and tap <b>Add to Home Screen</b>.', 'Keep <b>Open as Web App</b> on, then tap <b>Add</b>.'],
    note: 'Opened this from a link in another app? Tap the Safari compass icon to open the page in Safari, then follow these steps.',
    copy: true };
  if (android) {
    if (/SamsungBrowser/.test(ua)) return { title: 'Add to your Home screen', steps: ['Tap the menu <b>☰</b>.', 'Tap <b>Add page to</b>, then <b>Home screen</b>.'] };
    if (/Firefox/.test(ua)) return { title: 'Add to your Home screen', steps: ['Tap the menu <b>⋮</b>.', 'Tap <b>Install</b> or <b>Add to Home screen</b>.'] };
    return { title: 'Add to your Home screen', steps: ['Tap the menu <b>⋮</b> at the top right.', 'Tap <b>Install app</b> or <b>Add to Home screen</b>, then confirm.'] };
  }
  if (/Edg\//.test(ua)) return { title: 'Install the arcade', steps: ['Open the menu <b>…</b>.', 'Choose <b>Apps</b>, then <b>Install this site as an app</b>.'] };
  if (/Chrome\//.test(ua)) return { title: 'Install the arcade', steps: ['Click the install icon at the right end of the address bar.', 'Or open the menu <b>⋮</b> and choose the <b>Install</b> option.'] };
  if (/Safari\//.test(ua)) return { title: 'Add to your Dock', steps: ['In the menu bar, choose <b>File</b>, then <b>Add to Dock</b>.'] };
  return { title: 'Install isn\'t available here', steps: ['This browser can\'t install web apps. Chrome, Edge and Safari can.', 'The games still work right here, offline too.'] };
}

function openInstallHelp() {
  const h = installSteps();
  $('ihTitle').textContent = h.title;
  $('ihSteps').innerHTML = h.steps.map(t => `<li>${t}</li>`).join('');
  $('ihNote').hidden = !h.note; $('ihNote').textContent = h.note || '';
  $('ihCopy').hidden = !h.copy; $('ihCopy').textContent = 'Copy link';
  $('installHelp').showModal();
}
$('ihCopy').addEventListener('click', async () => {
  const url = location.origin + '/';
  try { await navigator.clipboard.writeText(url); $('ihCopy').textContent = 'Copied'; }
  catch { prompt('Copy this link:', url); }
});

$('install').hidden = isStandalone();
$('install').addEventListener('click', async () => {
  const p = window.__installPrompt;
  if (!p) return openInstallHelp();
  window.__installPrompt = null;
  p.prompt();
  const choice = await p.userChoice.catch(() => null);
  if (choice && choice.outcome === 'accepted') $('install').hidden = true;
});
window.addEventListener('appinstalled', () => {
  $('install').hidden = true;
  if ($('installHelp').open) $('installHelp').close();
});

// reset
$('reset').addEventListener('click', () => $('confirm').showModal());
$('confirm').addEventListener('close', async () => {
  if ($('confirm').returnValue !== 'ok') return;
  clearData();
  render(await loadGames());
});

registerOffline(() => { $('offline').hidden = false; }, { reloadOnUpdate: true });
if (navigator.serviceWorker?.controller) $('offline').hidden = false;

render(await loadGames());
window.addEventListener('pageshow', async e => { if (e.persisted) render(await loadGames()); });
