// Dino Dash — renderer. Draws the world each frame; owns purely visual things (weather, shake, flashes).
import { T, BIOMES, rgb, mix, shade, hex } from './config.js';
import { drawDino } from './dino.js';

const PI = Math.PI, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = t => t * t * (3 - 2 * t);
const sstep = (a, b, x) => smooth(clamp01((x - a) / (b - a)));

function hash(i, s) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(s | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; }
function fbm(x, s) { return vnoise(x, s) * 0.6 + vnoise(x * 2.1, s + 7) * 0.28 + vnoise(x * 4.3, s + 13) * 0.12; }

// silhouette profiles: layer coordinate → 0..1
const SHAPES = {
  mesa: (u, s) => { const t = clamp01((fbm(u / 210, s) - 0.42) / 0.12); return 0.16 + 0.84 * smooth(t) * (0.86 + 0.14 * vnoise(u / 37, s + 3)); },
  dunes: (u, s) => 0.5 + 0.5 * Math.sin(u / 150 + 1.4 * Math.sin(u / 410 + s)),
  peaks: (u, s) => Math.pow(1 - Math.abs(2 * fbm(u / 170, s) - 1), 1.8),
  canopy: (u, s) => 0.4 + 0.3 * fbm(u / 260, s) + 0.3 * Math.pow(Math.abs(Math.sin(u / 26 + fbm(u / 90, s + 5) * 6)), 0.6),
  bushes: (u, s) => 0.25 + 0.75 * Math.pow(Math.abs(Math.sin(u / 19 + s)), 0.7) * fbm(u / 70, s + 1),
  banks: (u, s) => 0.35 + 0.45 * fbm(u / 95, s),
  volcano: (u, s) => {
    const P = 980, v = Math.abs((((u + s * 97) % P) + P) % P - P / 2);
    let c = Math.pow(Math.max(0, 1 - v / 310), 1.5);
    if (v < 24) c -= (24 - v) / 24 * 0.07;
    return Math.max(0.14 + 0.14 * fbm(u / 120, s), c * 0.96);
  },
  hills: (u, s) => 0.25 + 0.75 * fbm(u / 150, s),
  jagged: (u, s) => 0.25 + 0.75 * Math.pow(1 - Math.abs(2 * fbm(u / 46, s) - 1), 1.6),
};
const LAYERS = [
  { key: 'far', p: 0.08, haze: 0.38, step: 10 },
  { key: 'mid', p: 0.22, haze: 0.16, step: 8 },
  { key: 'near', p: 0.5, haze: 0, step: 6 },
];

const glowCache = new Map();
function glowSprite(c) {
  const k = c.join();
  let g = glowCache.get(k);
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = 64;
    const x = g.getContext('2d'), rg = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, rgb(c, 1)); rg.addColorStop(0.25, rgb(c, 0.45)); rg.addColorStop(1, rgb(c, 0));
    x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
    glowCache.set(k, g);
  }
  return g;
}

function cloudSprite(seed) {
  const c = document.createElement('canvas'); c.width = 280; c.height = 110;
  const x = c.getContext('2d');
  const p = new Path2D();
  const n = 5 + Math.floor(hash(1, seed) * 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, cx = 30 + t * 220, r = 16 + Math.sin(t * PI) * 26 + hash(i, seed) * 10;
    p.moveTo(cx + r, 84 - r * 0.55); p.arc(cx, 84 - r * 0.55, r, 0, TAU);
  }
  x.save(); x.beginPath(); x.rect(0, 0, 280, 86); x.clip();
  const g = x.createLinearGradient(0, 20, 0, 86);
  g.addColorStop(0, 'rgba(255,255,255,0.96)'); g.addColorStop(0.7, 'rgba(255,252,246,0.92)'); g.addColorStop(1, 'rgba(232,226,222,0.9)');
  x.fillStyle = g; x.fill(p);
  x.restore();
  return c;
}

export function createRenderer(canvas, getSkin) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const R = {
    viewW: T.VIEW_W, viewH: T.VIEW_H, scale: 1, dpr: 1, groundY: 250,
    trauma: 0, flash: 0, flashColor: [255, 255, 255], reduced: false, debug: false,
  };
  const clouds = [0, 1, 2, 3].map(i => cloudSprite(i * 11 + 3));
  const stars = Array.from({ length: 140 }, (_, i) => ({ x: hash(i, 5), y: hash(i, 6), s: 0.5 + hash(i, 7) * 1.3, p: hash(i, 8) * TAU }));
  const weather = [];
  const lines = [];
  let vignette = null;
  let lastT = 0;

  R.resize = (cssW, cssH, dpr) => {
    R.dpr = Math.min(dpr, cssW * cssH > 1.6e6 ? 1.5 : 2.5);
    canvas.width = Math.round(cssW * R.dpr); canvas.height = Math.round(cssH * R.dpr);
    const portrait = cssW < cssH;
    R.scale = Math.min(cssW / (portrait ? T.VIEW_W_PORTRAIT : T.VIEW_W), cssH / T.VIEW_H);
    R.viewW = cssW / R.scale; R.viewH = cssH / R.scale;
    R.groundY = Math.round(portrait ? R.viewH * 0.62 : Math.min(R.viewH - 78, R.viewH * 0.5 + 150));
    vignette = document.createElement('canvas'); vignette.width = 256; vignette.height = 256;
    const v = vignette.getContext('2d'), g = v.createRadialGradient(128, 128, 60, 128, 128, 182);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,5,0,0.36)');
    v.fillStyle = g; v.fillRect(0, 0, 256, 256);
  };
  R.shake = k => { if (!R.reduced) R.trauma = Math.min(1, R.trauma + k); };
  R.flashOnce = (a, color = [255, 255, 255]) => { if (!R.reduced) { R.flash = a; R.flashColor = color; } };

  // ---------- helpers ----------
  const tintOf = (w) => {
    const A = BIOMES[w.biomePrev].c.ambient, B = BIOMES[w.biome].c.ambient;
    const m = mix(A, B, skyK(w)); return [Math.round(m[0]), Math.round(m[1]), Math.round(m[2])];
  };
  const skyK = w => sstep(0, 1, (w.t - w.biomeT0) / 7);
  const tint = (c, a) => [c[0] * a[0] / 255, c[1] * a[1] / 255, c[2] * a[2] / 255];

  function drawGlow(c, x, y, r, a) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(c), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- sky ----------
  function sky(w, time) {
    const k = skyK(w), A = BIOMES[w.biomePrev], B = BIOMES[w.biome];
    const c = key => mix(A.c[key], B.c[key], k);
    const gy = R.groundY;
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, rgb(c('skyTop'))); g.addColorStop(Math.max(0.05, 1 - 180 / gy), rgb(c('skyMid'))); g.addColorStop(1, rgb(c('skyBot')));
    ctx.fillStyle = g; ctx.fillRect(0, 0, R.viewW, gy + 2);

    const starA = lerp(A.stars, B.stars, k);
    if (starA > 0.01) {
      ctx.fillStyle = '#fff';
      for (const s of stars) {
        const tw = 0.55 + 0.45 * Math.sin(time * 2.2 + s.p);
        ctx.globalAlpha = starA * tw * (1 - s.y * 0.6);
        const x = ((s.x * R.viewW * 1.3 - w.cam * 0.006) % (R.viewW + 20) + R.viewW + 20) % (R.viewW + 20) - 10;
        ctx.fillRect(x, s.y * (gy - 120), s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }
    const aur = lerp(A.aurora, B.aurora, k);
    if (aur > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 3; b++) {
        const base = gy * (0.18 + b * 0.09), amp = 18 + b * 6;
        const ag = ctx.createLinearGradient(0, base - 60, 0, base + 40);
        const col = b === 1 ? [120, 90, 255] : [60, 255, 170];
        ag.addColorStop(0, rgb(col, 0)); ag.addColorStop(0.6, rgb(col, 0.32 * aur)); ag.addColorStop(1, rgb(col, 0));
        ctx.fillStyle = ag; ctx.beginPath();
        for (let x = -10; x <= R.viewW + 20; x += 20) {
          const y = base + Math.sin(x / 90 + time * 0.4 + b * 2) * amp + Math.sin(x / 37 + time * 0.9 + b) * 6;
          x === -10 ? ctx.moveTo(x, y - 60) : ctx.lineTo(x, y - 60);
        }
        for (let x = R.viewW + 20; x >= -10; x -= 20) {
          const y = base + Math.sin(x / 90 + time * 0.4 + b * 2) * amp + Math.sin(x / 37 + time * 0.9 + b) * 6;
          ctx.lineTo(x, y + 40);
        }
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // sun or moon
    const sx = lerp(A.sun.x, B.sun.x, k) * R.viewW, sy = lerp(A.sun.y, B.sun.y, k) * gy * 0.9 + 20;
    const sr = lerp(A.sun.r, B.sun.r, k);
    const moon = k > 0.5 ? B.sun.kind === 'moon' : A.sun.kind === 'moon';
    drawGlow(c('sunGlow'), sx, sy, sr * (moon ? 3.6 : 4), moon ? 0.45 : 0.5);
    ctx.fillStyle = rgb(c('sun')); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
    if (moon) {
      ctx.fillStyle = 'rgba(120,130,150,0.25)';
      [[-0.3, -0.2, 0.25], [0.25, 0.1, 0.18], [-0.05, 0.35, 0.14]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(sx + dx * sr, sy + dy * sr, r * sr, 0, TAU); ctx.fill(); });
    }
    // clouds
    const ca = lerp(A.clouds, B.clouds, k);
    if (ca > 0.01) {
      ctx.globalAlpha = ca * 0.85;
      for (let i = 0; i < 6; i++) {
        const span = R.viewW + 320;
        const x = ((hash(i, 21) * span * 3 - w.cam * 0.035 - time * (5 + i)) % span + span) % span - 260;
        const y = 30 + hash(i, 22) * (gy * 0.45);
        const s = 0.6 + hash(i, 23) * 0.7;
        ctx.drawImage(clouds[i % 4], x, y, 280 * s, 110 * s);
      }
      ctx.globalAlpha = 1;
    }
    // meteors over the volcano
    const vol = (A.id === 'volcano' ? 1 - k : 0) + (B.id === 'volcano' ? k : 0);
    if (vol > 0.05) {
      for (let i = 0; i < 3; i++) {
        const cyc = 3.1 + i * 1.7, ph = ((time + i * 1.3) % cyc) / cyc;
        if (ph > 0.25) continue;
        const q = ph / 0.25, x0 = hash(Math.floor((time + i * 1.3) / cyc), 40 + i) * R.viewW;
        const x = x0 - q * 160, y = 20 + q * 120;
        ctx.strokeStyle = `rgba(255,200,140,${0.7 * vol * (1 - q)})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40, y - 30); ctx.stroke();
        drawGlow([255, 150, 70], x, y, 10, vol * (1 - q));
      }
    }
  }

  // ---------- parallax silhouettes ----------
  function layer(w, L, li, time) {
    const A = BIOMES[w.biomePrev], B = BIOMES[w.biome];
    const [shA, ampA] = A.shapes[L.key], [shB, ampB] = B.shapes[L.key];
    const fa = SHAPES[shA], fb = SHAPES[shB];
    const sA = w.biomePrev * 31 + li * 7, sB = w.biome * 31 + li * 7;
    const bx = R.viewW + 40 + w.biomeCam0 * L.p - w.camI * L.p;
    const blend = 160;
    const off = w.camI * L.p;
    const base = R.groundY - (li === 2 ? 2 : li === 1 ? 6 : 12);
    const hk = mix(A.c.haze, B.c.haze, skyK(w));
    const colA = mix(A.c[L.key], hk, L.haze), colB = mix(B.c[L.key], hk, L.haze);
    const pts = [];
    ctx.beginPath(); ctx.moveTo(-10, R.groundY + 4);
    for (let x = -10; x <= R.viewW + L.step + 10; x += L.step) {
      const u = x + off, kk = sstep(bx - blend, bx + blend, x);
      const h = kk <= 0 ? fa(u, sA) * ampA : kk >= 1 ? fb(u, sB) * ampB : lerp(fa(u, sA) * ampA, fb(u, sB) * ampB, kk);
      const y = base - h; pts.push(x, y); ctx.lineTo(x, y);
    }
    ctx.lineTo(R.viewW + L.step + 10, R.groundY + 4); ctx.closePath();
    const blending = bx > -blend && bx < R.viewW + blend;
    if (blending) {
      const g = ctx.createLinearGradient(bx - blend, 0, bx + blend, 0);
      g.addColorStop(0, rgb(colA)); g.addColorStop(1, rgb(colB)); ctx.fillStyle = g;
    } else ctx.fillStyle = rgb(bx <= -blend ? colB : colA);
    ctx.fill();

    // snow caps on frozen peaks: the top of each peak, with a ragged lower edge
    const capA = A.id === 'tundra' && shA === 'peaks', capB = B.id === 'tundra' && shB === 'peaks';
    if (capA || capB) {
      const amp = capB ? ampB : ampA, top = [], bot = [];
      for (let i = 0; i < pts.length; i += 2) {
        const x = pts[i], y = pts[i + 1], kk = sstep(bx - blend, bx + blend, x);
        const wgt = (capA ? 1 - kk : 0) + (capB ? kk : 0);
        const line = base - amp * 0.68 + Math.sin((x + off) / 9) * 3 + (vnoise((x + off) / 14, li) - 0.5) * 10;
        const t = Math.min(y, line);
        top.push(x, t); bot.push(x, lerp(t, line, wgt));
      }
      ctx.beginPath(); ctx.moveTo(top[0], top[1]);
      for (let i = 2; i < top.length; i += 2) ctx.lineTo(top[i], top[i + 1]);
      for (let i = bot.length - 2; i >= 0; i -= 2) ctx.lineTo(bot[i], bot[i + 1]);
      ctx.closePath(); ctx.fillStyle = rgb(mix(A.c.cap, B.c.cap, 0.5), 0.9); ctx.fill();
    }
    // craters glow and smoke
    if ((shA === 'volcano' || shB === 'volcano')) {
      const P = 980, s = shB === 'volcano' ? sB : sA, amp = shB === 'volcano' ? ampB : ampA;
      const k0 = Math.floor((off - 400 + s * 97) / P) - 1;
      for (let k = k0; k < k0 + 4; k++) {
        const u = k * P + P / 2 - s * 97, x = u - off;
        if (x < -120 || x > R.viewW + 120) continue;
        const kk = sstep(bx - blend, bx + blend, x), wgt = (shA === 'volcano' ? 1 - kk : 0) + (shB === 'volcano' ? kk : 0);
        if (wgt < 0.05) continue;
        const top = base - amp * 0.93;
        drawGlow([255, 110, 40], x, top + 4, 46, 0.55 * wgt * (0.8 + 0.2 * Math.sin(time * 3 + k)));
        for (let i = 0; i < 5; i++) {
          const q = (time * 0.07 + i / 5 + k * 0.13) % 1;
          ctx.fillStyle = `rgba(40,24,24,${0.32 * (1 - q) * wgt})`;
          ctx.beginPath(); ctx.arc(x + q * 60 + Math.sin(q * 6 + i) * 6, top - q * 140, 10 + q * 34, 0, TAU); ctx.fill();
        }
      }
    }
  }

  function haze(w, y0, y1, a) {
    const hk = mix(BIOMES[w.biomePrev].c.haze, BIOMES[w.biome].c.haze, skyK(w));
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgb(hk, 0)); g.addColorStop(1, rgb(hk, a));
    ctx.fillStyle = g; ctx.fillRect(0, y0, R.viewW, y1 - y0);
  }

  // ---------- ground ----------
  function ground(w, amb, time) {
    const A = BIOMES[w.biomePrev], B = BIOMES[w.biome];
    const gy = R.groundY, bx = w.boundary - w.camI, blend = 120;
    const blending = bx > -blend && bx < R.viewW + blend;
    const fill = key => {
      const a = tint(A.c[key], amb), b = tint(B.c[key], amb);
      if (!blending) return rgb(bx <= -blend ? b : a);
      const g = ctx.createLinearGradient(bx - blend, 0, bx + blend, 0);
      g.addColorStop(0, rgb(a)); g.addColorStop(1, rgb(b)); return g;
    };
    const bottom = R.viewH + 20;
    ctx.fillStyle = fill('ground'); ctx.fillRect(-10, gy, R.viewW + 20, bottom - gy);
    // strata
    ctx.fillStyle = fill('groundDeep');
    for (let i = 0; i < 4; i++) {
      const y = gy + 34 + i * 46 + i * i * 10;
      if (y > bottom) break;
      ctx.globalAlpha = 0.18 + i * 0.05;
      ctx.beginPath(); ctx.moveTo(-10, y);
      for (let x = -10; x <= R.viewW + 30; x += 30) ctx.lineTo(x, y + Math.sin((x + w.camI) / 90 + i * 2) * 4);
      ctx.lineTo(R.viewW + 30, bottom); ctx.lineTo(-10, bottom); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const dg = ctx.createLinearGradient(0, gy, 0, Math.min(bottom, gy + 260));
    dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = dg; ctx.fillRect(-10, gy, R.viewW + 20, bottom - gy);
    ctx.fillStyle = fill('groundTop'); ctx.fillRect(-10, gy, R.viewW + 20, 7);
    ctx.fillStyle = fill('line'); ctx.fillRect(-10, gy + 7, R.viewW + 20, 1.6);

    // details per 48-unit tile
    const TW = 48, i0 = Math.floor(w.camI / TW) - 1, i1 = Math.floor((w.camI + R.viewW) / TW) + 1;
    for (let i = i0; i <= i1; i++) {
      const x = i * TW - w.camI, bi = BIOMES[w.biomeAt(i * TW)], c = bi.c, id = bi.id;
      const h1 = hash(i, 101), h2 = hash(i, 102), h3 = hash(i, 103);
      ctx.fillStyle = rgb(tint(c.detail, amb));
      for (let j = 0; j < 3; j++) {
        const px = x + hash(i, 110 + j) * TW, py = gy + 11 + hash(i, 120 + j) * 26, r = 1 + hash(i, 130 + j) * 2.2;
        ctx.beginPath(); ctx.ellipse(px, py, r * 1.4, r, 0, 0, TAU); ctx.fill();
      }
      if (id === 'badlands') {
        if (h1 < 0.3) { ctx.strokeStyle = rgb(tint(c.line, amb), 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 6, gy + 9); ctx.lineTo(x + 14, gy + 16); ctx.lineTo(x + 11, gy + 24); ctx.stroke(); }
        if (h2 < 0.22) tuft(x + h3 * TW, gy + 1, [150, 140, 80], amb, 5);
        if (h3 < 0.035 && bottom - gy > 140) fossil(x, gy + 70 + h1 * 40, amb);
      } else if (id === 'jungle') {
        if (h1 < 0.75) tuft(x + h2 * TW, gy + 1, c.detail2, amb, 7 + h3 * 5);
        if (h2 < 0.18) { ctx.fillStyle = h3 < 0.5 ? '#f4d35e' : '#f28fad'; ctx.beginPath(); ctx.arc(x + h1 * TW, gy - 5, 2, 0, TAU); ctx.fill(); }
      } else if (id === 'tundra') {
        if (h1 < 0.5) { ctx.fillStyle = rgb(tint([255, 255, 255], amb)); ctx.beginPath(); ctx.ellipse(x + h2 * TW, gy + 1, 7 + h3 * 8, 3.5, 0, PI, TAU); ctx.fill(); }
        if (h3 < 0.2) { ctx.strokeStyle = 'rgba(140,190,230,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 4, gy + 14); ctx.lineTo(x + 20, gy + 12); ctx.lineTo(x + 30, gy + 18); ctx.stroke(); }
      } else if (id === 'volcano') {
        if (h1 < 0.4) {
          const yy = gy + 12 + h2 * 22, a = 0.6 + 0.4 * Math.sin(time * 3 + i);
          ctx.strokeStyle = `rgba(255,${120 + (h3 * 60) | 0},40,${a})`; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x + 4, yy); ctx.lineTo(x + 16, yy + 4); ctx.lineTo(x + 26, yy - 2); ctx.lineTo(x + 38, yy + 3); ctx.stroke();
          drawGlow([255, 100, 30], x + 20, yy, 22, 0.35 * a);
        }
      }
    }
    if (A.id === 'volcano' || B.id === 'volcano') {
      const k = (A.id === 'volcano' ? 0 : 1);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, gy - 70, 0, gy + 10);
      g.addColorStop(0, 'rgba(255,80,20,0)'); g.addColorStop(1, `rgba(255,80,20,${0.12 + 0.04 * Math.sin(time * 2)})`);
      ctx.fillStyle = g;
      const x0 = blending ? (k ? bx - blend : -10) : -10, x1 = blending ? (k ? R.viewW + 10 : bx + blend) : R.viewW + 10;
      if (!blending && (bx <= -blend ? B.id : A.id) !== 'volcano') { /* none */ } else ctx.fillRect(x0, gy - 70, x1 - x0, 80);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function tuft(x, y, col, amb, h) {
    ctx.strokeStyle = rgb(tint(col, amb)); ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = -2; k <= 2; k++) { ctx.moveTo(x + k * 1.6, y); ctx.quadraticCurveTo(x + k * 2.2, y - h * 0.6, x + k * 3.4, y - h * (1 - Math.abs(k) * 0.15)); }
    ctx.stroke();
  }

  function fossil(x, y, amb) {
    ctx.strokeStyle = rgb(tint([238, 220, 186], amb), 0.55); ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 30, y + 6); ctx.quadraticCurveTo(x, y - 6, x + 34, y); ctx.stroke();
    for (let k = 0; k < 6; k++) { const rx = x - 18 + k * 7; ctx.beginPath(); ctx.moveTo(rx, y + 1 - k * 0.3); ctx.quadraticCurveTo(rx + 4, y + 10, rx + 1, y + 16 - k); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x + 34, y); ctx.lineTo(x + 50, y - 4); ctx.lineTo(x + 56, y + 2); ctx.lineTo(x + 42, y + 8); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 44, y, 1.6, 0, TAU); ctx.stroke();
  }

  // ---------- obstacles ----------
  function outlined(path, fillStyle, line, lw = 2) {
    ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.lineJoin = 'round'; ctx.stroke(path);
    ctx.fillStyle = fillStyle; ctx.fill(path);
  }

  function cactus(o, x, gy, amb) {
    const base = tint([82, 148, 78], amb), dark = tint([45, 98, 52], amb), light = tint([150, 200, 116], amb), line = rgb(tint([28, 64, 34], amb));
    for (const s of o.stems) {
      const sx = x + s.dx, w = s.w, h = s.h;
      const p = new Path2D();
      p.roundRect(sx, gy - h, w, h + 2, [w / 2, w / 2, 2, 2]);
      const aw = w * 0.56;
      for (const [arm, dir] of [[s.armL, -1], [s.armR, 1]]) {
        if (!arm) continue;
        const ax = dir < 0 ? sx - arm.len : sx + w + arm.len - aw, ay = gy - arm.y;
        p.roundRect(dir < 0 ? ax : sx + w - 2, ay - aw / 2, arm.len + 2, aw, aw / 2);
        p.roundRect(ax, ay - arm.up, aw, arm.up + aw / 2, [aw / 2, aw / 2, aw / 2, aw / 2]);
      }
      const g = ctx.createLinearGradient(sx - 12, 0, sx + w + 12, 0);
      g.addColorStop(0, rgb(dark)); g.addColorStop(0.42, rgb(base)); g.addColorStop(0.58, rgb(light)); g.addColorStop(0.75, rgb(base)); g.addColorStop(1, rgb(dark));
      outlined(p, g, line, 2);
      ctx.strokeStyle = rgb(dark, 0.6); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx + w * 0.33, gy - h + 5); ctx.lineTo(sx + w * 0.33, gy); ctx.moveTo(sx + w * 0.68, gy - h + 5); ctx.lineTo(sx + w * 0.68, gy); ctx.stroke();
      ctx.fillStyle = rgb(tint([250, 245, 210], amb), 0.85);
      for (let k = 0; k < h / 9; k++) { ctx.fillRect(sx + w * 0.33 - 0.5, gy - h + 7 + k * 9, 1.2, 1.2); ctx.fillRect(sx + w * 0.68 - 0.5, gy - h + 11 + k * 9, 1.2, 1.2); }
      if ((o.seed + s.dx) % 3 === 0) { ctx.fillStyle = '#f37aa4'; ctx.beginPath(); ctx.arc(sx + w / 2, gy - h + 1, 3, 0, TAU); ctx.fill(); }
    }
  }

  function rock(o, x, gy, amb, kind, biomeId) {
    const r = (k) => hash(o.seed, k);
    const w = o.w, h = o.h, n = 9;
    const p = new Path2D();
    p.moveTo(x, gy + 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = PI - t * PI;
      const rr = 0.82 + r(i) * 0.22;
      p.lineTo(x + w / 2 + Math.cos(a) * w / 2 * rr, gy - Math.sin(a) * h * rr * (0.9 + 0.1 * Math.sin(t * 9)));
    }
    p.lineTo(x + w, gy + 1); p.closePath();
    let col = { badlands: [160, 116, 80], jungle: [112, 112, 98], tundra: [118, 128, 146], volcano: [62, 44, 40] }[biomeId] || [140, 120, 100];
    if (kind === 'lavarock') col = [58, 40, 36];
    const c = tint(col, amb);
    const g = ctx.createLinearGradient(0, gy - h, 0, gy);
    g.addColorStop(0, rgb(shade(c, 0.25))); g.addColorStop(1, rgb(shade(c, -0.35)));
    outlined(p, g, rgb(shade(c, -0.6)), 2);
    ctx.save(); ctx.clip(p);
    ctx.fillStyle = rgb(shade(c, 0.35), 0.5); ctx.beginPath(); ctx.ellipse(x + w * 0.38, gy - h * 0.72, w * 0.22, h * 0.16, -0.3, 0, TAU); ctx.fill();
    if (biomeId === 'jungle') { ctx.fillStyle = rgb(tint([96, 140, 60], amb), 0.9); ctx.beginPath(); ctx.ellipse(x + w * 0.5, gy - h, w * 0.4, h * 0.2, 0, 0, TAU); ctx.fill(); }
    if (biomeId === 'tundra') { ctx.fillStyle = rgb(tint([250, 252, 255], amb)); ctx.beginPath(); ctx.ellipse(x + w * 0.5, gy - h * 0.98, w * 0.46, h * 0.24, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (kind === 'lavarock' || biomeId === 'volcano') {
      ctx.strokeStyle = '#ff8a2e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + w * 0.3, gy - h * 0.2); ctx.lineTo(x + w * 0.45, gy - h * 0.55); ctx.lineTo(x + w * 0.62, gy - h * 0.4); ctx.lineTo(x + w * 0.7, gy - h * 0.7); ctx.stroke();
      drawGlow([255, 110, 30], x + w * 0.5, gy - h * 0.45, w * 0.6, 0.45);
    } else {
      ctx.strokeStyle = rgb(shade(c, -0.5), 0.6); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + w * 0.55, gy - h * 0.85); ctx.lineTo(x + w * 0.6, gy - h * 0.5); ctx.lineTo(x + w * 0.52, gy - h * 0.3); ctx.stroke();
    }
  }

  function stump(o, x, gy, amb) {
    const w = o.w, h = o.h, c = tint([120, 82, 50], amb), d = tint([78, 50, 30], amb);
    const p = new Path2D();
    p.moveTo(x - 4, gy + 1); p.quadraticCurveTo(x + 1, gy - 4, x + 2, gy - h); p.lineTo(x + w - 2, gy - h); p.quadraticCurveTo(x + w - 1, gy - 4, x + w + 4, gy + 1); p.closePath();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, rgb(d)); g.addColorStop(0.45, rgb(c)); g.addColorStop(1, rgb(d));
    outlined(p, g, rgb(shade(d, -0.5)), 2);
    ctx.strokeStyle = rgb(shade(d, -0.3), 0.7); ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) { const bx = x + w * k / 4; ctx.beginPath(); ctx.moveTo(bx, gy - h + 4); ctx.lineTo(bx + 1, gy - 2); ctx.stroke(); }
    ctx.fillStyle = rgb(tint([196, 150, 98], amb)); ctx.beginPath(); ctx.ellipse(x + w / 2, gy - h, w / 2 - 2, 4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgb(tint([150, 104, 62], amb)); ctx.beginPath(); ctx.ellipse(x + w / 2, gy - h, w / 4, 2, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgb(tint([92, 140, 60], amb), 0.9); ctx.beginPath(); ctx.ellipse(x + w * 0.3, gy - h + 2, 6, 3, 0, 0, TAU); ctx.fill();
  }

  function log(o, x, gy, amb) {
    const w = o.w, h = o.h, c = tint([116, 80, 50], amb), d = tint([70, 46, 28], amb);
    const p = new Path2D(); p.roundRect(x, gy - h, w, h + 1, h / 2);
    const g = ctx.createLinearGradient(0, gy - h, 0, gy);
    g.addColorStop(0, rgb(shade(c, 0.15))); g.addColorStop(1, rgb(d));
    outlined(p, g, rgb(shade(d, -0.5)), 2);
    ctx.strokeStyle = rgb(shade(d, -0.2), 0.6); ctx.lineWidth = 1;
    for (let k = 0; k < w / 14; k++) { const bx = x + 10 + k * 14; ctx.beginPath(); ctx.moveTo(bx, gy - h + 4); ctx.lineTo(bx + 8, gy - h + 6); ctx.stroke(); }
    ctx.fillStyle = rgb(tint([200, 156, 104], amb)); ctx.beginPath(); ctx.ellipse(x + w - h / 2 + 2, gy - h / 2, h / 2 - 3, h / 2 - 2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgb(tint([150, 104, 62], amb)); ctx.beginPath(); ctx.ellipse(x + w - h / 2 + 2, gy - h / 2, h / 4, h / 4, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgb(tint([96, 146, 64], amb), 0.9); ctx.beginPath(); ctx.ellipse(x + w * 0.35, gy - h + 1, 10, 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e9d9b0'; ctx.beginPath(); ctx.ellipse(x + w * 0.6, gy - h - 3, 4, 2.4, 0, PI, TAU); ctx.fill(); ctx.fillRect(x + w * 0.6 - 1, gy - h - 3, 2, 3);
  }

  function spikes(o, x, gy, amb, biomeId, time) {
    const ice = biomeId !== 'volcano';
    for (const s of o.spikes) {
      const p = new Path2D();
      p.moveTo(x + s.dx, gy + 1); p.lineTo(x + s.dx + s.w * 0.55, gy - s.h); p.lineTo(x + s.dx + s.w, gy + 1); p.closePath();
      if (ice) {
        const g = ctx.createLinearGradient(x + s.dx, 0, x + s.dx + s.w, 0);
        g.addColorStop(0, rgb(tint([160, 210, 240], amb))); g.addColorStop(0.5, rgb(tint([236, 250, 255], amb))); g.addColorStop(1, rgb(tint([120, 175, 215], amb)));
        outlined(p, g, rgb(tint([70, 120, 160], amb)), 1.6);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + s.dx + s.w * 0.45, gy - s.h * 0.75); ctx.lineTo(x + s.dx + s.w * 0.35, gy - 3); ctx.stroke();
      } else {
        const g = ctx.createLinearGradient(x + s.dx, 0, x + s.dx + s.w, 0);
        g.addColorStop(0, '#120a14'); g.addColorStop(0.55, '#3a2c3e'); g.addColorStop(1, '#0c070d');
        outlined(p, g, '#ff7a2e', 1.4);
      }
    }
    if (!ice) drawGlow([255, 100, 30], x + o.w / 2, gy - 4, o.w * 0.7, 0.35 + 0.1 * Math.sin(time * 4));
  }

  function ptero(o, x, y, amb, time) {
    const c = tint(hex(o.color), amb), dark = shade(c, -0.4), wing = shade(c, 0.12);
    const f = Math.sin(time * 11 + o.seed % 7) * 0.9;
    const cx = x + o.w / 2, cy = y - o.h / 2;
    ctx.save(); ctx.translate(cx, cy);
    const wingP = (dir) => {
      const p = new Path2D();
      const tipY = -f * 22 * dir, tipX = 8;
      p.moveTo(-6, 0); p.quadraticCurveTo(tipX - 4, tipY * 0.6 - 6, tipX + 2, tipY - 2); p.quadraticCurveTo(tipX + 10, tipY * 0.5, 12, 2); p.closePath();
      return p;
    };
    ctx.save(); ctx.scale(1, -0.6); outlined(wingP(-1), rgb(dark), rgb(shade(dark, -0.5)), 1.6); ctx.restore();
    const body = new Path2D();
    body.ellipse(4, 0, 15, 5.5, 0.05, 0, TAU);
    body.moveTo(-9, -2); body.lineTo(-24, 0); body.lineTo(-9, 3); body.closePath();
    body.moveTo(-6, -3); body.lineTo(0, -12); body.lineTo(2, -3); body.closePath();
    body.moveTo(18, -1); body.lineTo(26, 1); body.lineTo(18, 3); body.closePath();
    outlined(body, rgb(c), rgb(shade(c, -0.6)), 1.8);
    ctx.fillStyle = '#fff3c0'; ctx.beginPath(); ctx.arc(-5, -1.6, 1.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1b120c'; ctx.beginPath(); ctx.arc(-5.4, -1.6, 0.8, 0, TAU); ctx.fill();
    outlined(wingP(1), rgb(wing), rgb(shade(c, -0.55)), 1.6);
    ctx.restore();
  }

  function boulder(o, x, gy, amb, time) {
    const r = o.rad, cx = x + r, cy = gy - r;
    const c = tint(o.lava ? [70, 44, 38] : [150, 118, 86], amb);
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.2, cx, cy, r);
    g.addColorStop(0, rgb(shade(c, 0.3))); g.addColorStop(1, rgb(shade(c, -0.45)));
    const p = new Path2D(); p.arc(cx, cy, r, 0, TAU);
    outlined(p, g, rgb(shade(c, -0.65)), 2);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-o.rot);
    ctx.fillStyle = rgb(shade(c, -0.3), 0.8);
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.4, d = r * (0.35 + 0.15 * (k % 2)); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.16, 0, TAU); ctx.fill(); }
    if (o.lava) { ctx.strokeStyle = '#ff8a2e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(0, r * 0.2); ctx.lineTo(r * 0.5, -r * 0.4); ctx.stroke(); }
    ctx.restore();
    if (o.lava) drawGlow([255, 110, 30], cx, cy, r * 2, 0.5);
    ctx.fillStyle = `rgba(0,0,0,0.18)`; ctx.beginPath(); ctx.ellipse(cx, gy + 1, r * 0.9, 3, 0, 0, TAU); ctx.fill();
  }

  function gem(g, x, y, time) {
    const s = 1 + Math.sin(time * 6 + g.ph) * 0.06;
    drawGlow([255, 170, 50], x, y, 18, 0.5 + 0.2 * Math.sin(time * 4 + g.ph));
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(g.ph) * 0.2);
    const p = new Path2D();
    p.moveTo(0, -9); p.quadraticCurveTo(7, -5, 6.5, 1.5); p.quadraticCurveTo(5, 8, 0, 8.5); p.quadraticCurveTo(-5, 8, -6.5, 1.5); p.quadraticCurveTo(-7, -5, 0, -9); p.closePath();
    const gr = ctx.createLinearGradient(-6, -8, 6, 8);
    gr.addColorStop(0, '#ffe08a'); gr.addColorStop(0.5, '#f2a23a'); gr.addColorStop(1, '#a5490c');
    outlined(p, gr, '#6e2f06', 1.4);
    ctx.fillStyle = 'rgba(70,30,5,0.55)'; ctx.beginPath(); ctx.ellipse(0.5, 2, 1.6, 1, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(-2.6, -3.6, 1.5, 2.6, 0.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- weather (screen space, purely visual) ----------
  function updateWeather(w, dt, time) {
    const b = BIOMES[w.biomeAt(w.dinoX())];
    const rate = { sand: 22, pollen: 5, snow: 46, embers: 22 }[b.weather] || 0;
    const n = rate * dt + (hash(Math.floor(time * 60), 77) < (rate * dt) % 1 ? 1 : 0);
    for (let i = 0; i < Math.floor(n) && weather.length < 160; i++) {
      const r1 = Math.random(), r2 = Math.random();
      const p = { kind: b.weather, life: 0, x: R.viewW + 20, y: 0, vx: 0, vy: 0, s: 1, max: 4 };
      if (b.weather === 'sand') { p.y = R.groundY - r1 * 150; p.vx = -(w.speed * 1.25 + 260); p.s = 20 + r2 * 50; p.max = 2; }
      else if (b.weather === 'pollen') { p.x = r1 * (R.viewW + 200); p.y = R.groundY - 20 - r2 * 220; p.vx = -(w.speed * 0.25 + 15); p.vy = -6; p.s = 1 + r2 * 1.6; p.max = 5; }
      else if (b.weather === 'snow') { p.x = r1 * (R.viewW + 300); p.y = -10; p.vx = -(w.speed * 0.45 + 50); p.vy = 50 + r2 * 60; p.s = 1 + r2 * 2.2; p.max = R.groundY / 40 + 2; }
      else if (b.weather === 'embers') { p.x = r1 * (R.viewW + 200); p.y = R.groundY + 10; p.vx = -(w.speed * 0.4 + 20); p.vy = -(40 + r2 * 70); p.s = 1 + r2 * 1.6; p.max = 4; p.ash = r2 < 0.35; if (p.ash) { p.y = -10; p.vy = 40; } }
      weather.push(p);
    }
    for (let i = weather.length - 1; i >= 0; i--) {
      const p = weather[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'pollen' || p.kind === 'embers') p.x += Math.sin(time * 2 + i) * 8 * dt;
      if (p.life > p.max || p.x < -80 || p.y > R.viewH + 10 || p.y < -20) weather.splice(i, 1);
    }
    if (w.speed > 740 && w.alive) {
      const k = (w.speed - 740) / 320;
      if (Math.random() < k * 0.9) lines.push({ x: R.viewW + 10, y: R.groundY - 30 - Math.random() * 200, l: 60 + Math.random() * 90, life: 0 });
    }
    for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; l.life += dt; l.x -= w.speed * 2.4 * dt; if (l.x + l.l < 0) lines.splice(i, 1); }
  }

  function drawWeather(w) {
    for (const p of weather) {
      const a = Math.min(1, p.life * 3) * Math.max(0, 1 - p.life / p.max);
      if (p.kind === 'sand') { ctx.strokeStyle = `rgba(240,210,160,${0.28 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.s, p.y); ctx.stroke(); }
      else if (p.kind === 'snow') { ctx.fillStyle = `rgba(255,255,255,${0.85 * a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); }
      else if (p.kind === 'pollen') drawGlow([255, 230, 140], p.x, p.y, p.s * 3.5, 0.55 * a);
      else if (p.kind === 'embers') {
        if (p.ash) { ctx.fillStyle = `rgba(90,80,80,${0.6 * a})`; ctx.fillRect(p.x, p.y, p.s * 1.4, p.s); }
        else drawGlow([255, 120, 40], p.x, p.y, p.s * 4, a);
      }
    }
    if (lines.length) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); for (const l of lines) { ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + l.l, l.y); } ctx.stroke();
    }
  }

  // ---------- frame ----------
  R.draw = (w, alpha, time, skin) => {
    const dt = Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
    w.camI = lerp(w.prevCam, w.cam, alpha);
    const dy = lerp(w.d.prevY, w.d.y, alpha);
    const amb = tintOf(w);

    R.trauma = Math.max(0, R.trauma - dt * 1.7);
    const sh = R.trauma * R.trauma * 10;
    const ox = sh ? (Math.random() * 2 - 1) * sh : 0, oy = sh ? (Math.random() * 2 - 1) * sh : 0;
    const k = R.dpr * R.scale;
    ctx.setTransform(k, 0, 0, k, ox * k, oy * k);

    updateWeather(w, dt, time);
    sky(w, time);
    for (let i = 0; i < LAYERS.length; i++) {
      layer(w, LAYERS[i], i, time);
      if (i === 0) haze(w, R.groundY - 70, R.groundY + 2, 0.55);
      if (i === 1) haze(w, R.groundY - 34, R.groundY + 2, 0.3);
    }
    ground(w, amb, time);
    const gy = R.groundY;

    for (const g of w.gems) { const x = g.x - w.camI; if (x > -20 && x < R.viewW + 20) gem(g, x, gy - g.y - Math.sin(g.ph) * 3, time); }
    for (const o of w.obstacles) {
      const x = o.x - w.camI;
      if (x > R.viewW + 60 || x + o.w < -60) continue;
      const bid = BIOMES[o.biome].id;
      if (o.kind === 'cactus') cactus(o, x, gy, amb);
      else if (o.kind === 'rock' || o.kind === 'lavarock') rock(o, x, gy, amb, o.kind, bid);
      else if (o.kind === 'stump') stump(o, x, gy, amb);
      else if (o.kind === 'log') log(o, x, gy, amb);
      else if (o.kind === 'spikes') spikes(o, x, gy, amb, bid, time);
      else if (o.kind === 'ptero') {
        const sx = x, sy = gy - o.y;
        ctx.fillStyle = `rgba(0,0,0,${0.12 * Math.max(0, 1 - o.y / 120)})`; ctx.beginPath(); ctx.ellipse(sx + o.w / 2, gy + 1, 16, 3, 0, 0, TAU); ctx.fill();
        ptero(o, sx, sy, amb, time);
      }
      else if (o.kind === 'boulder') boulder(o, x, gy, amb, time);
      if (R.debug) { ctx.strokeStyle = 'red'; ctx.lineWidth = 1; for (const b of o.boxes) ctx.strokeRect(x + b[0], gy - o.y - b[3], b[2] - b[0], b[3] - b[1]); }
    }

    // dino
    const d = w.d, dxs = T.DINO_X;
    const shadowK = Math.min(1, dy / 200);
    ctx.fillStyle = `rgba(0,0,0,${0.24 * (1 - shadowK * 0.7)})`;
    ctx.beginPath(); ctx.ellipse(dxs + 2, gy + 2, 28 * (1 - shadowK * 0.45), 4.5 * (1 - shadowK * 0.4), 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(dxs, gy - dy + 1);
    w.duckS = lerp(w.duckS || 0, d.duck ? 1 : 0, Math.min(1, dt * 22));
    drawDino(ctx, skin, { phase: d.phase, air: d.air, vy: d.vy, duck: w.duckS, dead: !w.alive, rot: d.rot, squash: d.squash, mouth: d.mouth, blink: d.blink, t: time }, amb);
    ctx.restore();
    if (R.debug) { ctx.strokeStyle = 'lime'; for (const b of w.dinoBoxes()) ctx.strokeRect(b[0] - w.camI, gy - b[3], b[2] - b[0], b[3] - b[1]); }

    // particles
    const dust = tint(mix(BIOMES[w.biomeAt(w.dinoX())].c.groundTop, [255, 255, 255], 0.25), amb);
    for (const p of w.particles) {
      const x = p.x - w.camI, y = gy - p.y, q = p.life / p.max;
      if (p.type === 'dust') { ctx.fillStyle = rgb(dust, 0.45 * (1 - q)); ctx.beginPath(); ctx.arc(x, y, p.size * (0.6 + q), 0, TAU); ctx.fill(); }
      else if (p.type === 'spark') drawGlow(p.color || [255, 200, 90], x, y, p.size * 4, 1 - q);
      else if (p.type === 'debris') { ctx.fillStyle = rgb(shade(dust, -0.45), 1 - q); ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size); }
    }
    for (const g of w.rings) {
      const q = g.life / g.max, x = g.x - w.camI, y = gy - g.y;
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; ctx.lineWidth = 3 * (1 - q) + 0.5;
      ctx.beginPath(); ctx.arc(x, y, 12 + q * 50, 0, TAU); ctx.stroke();
    }
    drawWeather(w);

    // popups
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of w.popups) {
      const q = p.life / p.max, a = q < 0.15 ? q / 0.15 : 1 - Math.max(0, (q - 0.6) / 0.4);
      const y = gy - p.y - q * 26, s = 1 + (q < 0.12 ? (0.12 - q) * 3 : 0);
      ctx.save(); ctx.translate(p.x, y); ctx.scale(s, s); ctx.globalAlpha = a;
      ctx.font = '800 17px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,14,0,0.55)'; ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.gold ? '#ffd56b' : '#ffffff'; ctx.fillText(p.text, 0, 0);
      if (p.sub) { ctx.font = '700 12px system-ui, sans-serif'; ctx.strokeText(p.sub, 0, 16); ctx.fillStyle = '#ffe9b0'; ctx.fillText(p.sub, 0, 16); }
      ctx.restore();
    }

    if (vignette) ctx.drawImage(vignette, -10, -10, R.viewW + 20, R.viewH + 20);
    if (R.flash > 0.01) { ctx.fillStyle = rgb(R.flashColor, R.flash); ctx.fillRect(-10, -10, R.viewW + 20, R.viewH + 20); R.flash *= Math.exp(-dt * 7); }
  };

  return R;
}
