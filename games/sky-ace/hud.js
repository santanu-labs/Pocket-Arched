// Sky Ace — head-up display, drawn on a 2D canvas over the 3D view: pitch ladder, flight-path
// marker, heading tape, speed and altitude, G and angle of attack, warnings, the ring course,
// and what the pilot's body feels (grey-out, red-out, black-out).
import { FT } from './config.js';

const GREEN = '#8affb6', SHADOW = 'rgba(0,18,8,0.55)', RED = '#ff5a4e', AMBER = '#ffc24a';
const D2R = Math.PI / 180;

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const font = (px, w = 600) => `${w} ${px}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

  function resize(w, h, ratio) {
    W = w; H = h; dpr = Math.min(2, ratio);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  }

  // draw a path twice: a dark halo for contrast, then the HUD colour
  function stroke(color = GREEN, width = 1.6) {
    ctx.strokeStyle = SHADOW; ctx.lineWidth = width + 2.4; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  function text(s, x, y, size = 15, align = 'center', color = GREEN, weight = 600) {
    ctx.font = font(size, weight); ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.2; ctx.lineJoin = 'round'; ctx.strokeStyle = SHADOW; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function box(x, y, w, h, color = GREEN) { ctx.beginPath(); ctx.rect(x, y, w, h); stroke(color, 1.4); }

  function ladder(cx, cy, camPitch, camRoll, ppd, scale, light) {
    ctx.save();
    if (light) ctx.globalAlpha = 0.7;
    ctx.translate(cx, cy); ctx.rotate(-camRoll);
    const span = Math.min(W, H) * (light ? 0.42 : 0.3);
    ctx.beginPath(); ctx.rect(-span * 1.6, -span, span * 3.2, span * 2); ctx.clip();
    const p0 = camPitch * 180 / Math.PI;
    const stepD = light ? 10 : 5, range = light ? 22 : 20;
    for (let d = Math.ceil((p0 - range) / stepD) * stepD; d <= p0 + range; d += stepD) {
      if (d < -90 || d > 90) continue;
      const y = -(d - p0) * ppd;
      const gap = 34 * scale, L = (d === 0 ? 150 : 52) * scale;
      ctx.beginPath();
      if (d === 0) { ctx.moveTo(-gap - L, y); ctx.lineTo(-gap, y); ctx.moveTo(gap, y); ctx.lineTo(gap + L, y); stroke(GREEN, 1.8); continue; }
      ctx.setLineDash(d < 0 ? [7 * scale, 5 * scale] : []);
      const tick = (d > 0 ? 7 : -7) * scale;
      ctx.moveTo(-gap - L, y + tick); ctx.lineTo(-gap - L, y); ctx.lineTo(-gap, y);
      ctx.moveTo(gap, y); ctx.lineTo(gap + L, y); ctx.lineTo(gap + L, y + tick);
      stroke(GREEN, 1.4);
      ctx.setLineDash([]);
      const lab = String(Math.abs(d));
      text(lab, -gap - L - 16 * scale, y, 12 * scale); text(lab, gap + L + 16 * scale, y, 12 * scale);
    }
    ctx.restore();
  }

  function fpm(x, y, s) {
    ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, Math.PI * 2);
    ctx.moveTo(x - 7 * s, y); ctx.lineTo(x - 19 * s, y); ctx.moveTo(x + 7 * s, y); ctx.lineTo(x + 19 * s, y);
    ctx.moveTo(x, y - 7 * s); ctx.lineTo(x, y - 14 * s);
    stroke(GREEN, 1.8);
  }
  function boresight(x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, y); ctx.lineTo(x - 9 * s, y); ctx.lineTo(x - 4.5 * s, y + 6 * s); ctx.lineTo(x, y);
    ctx.lineTo(x + 4.5 * s, y + 6 * s); ctx.lineTo(x + 9 * s, y); ctx.lineTo(x + 16 * s, y);
    stroke(GREEN, 1.3);
  }

  function headingTape(hdg, cx, y, s) {
    const half = 26, ppd = 5.2 * s;
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - half * ppd, y - 22 * s, half * 2 * ppd, 44 * s); ctx.clip();
    ctx.beginPath();
    for (let d = Math.ceil((hdg - half) / 5) * 5; d <= hdg + half; d += 5) {
      const x = cx + (d - hdg) * ppd, big = d % 10 === 0;
      ctx.moveTo(x, y + 8 * s); ctx.lineTo(x, y + (big ? 1 : 4) * s);
      if (big) {
        const v = ((d % 360) + 360) % 360;
        const lab = v === 0 ? 'N' : v === 90 ? 'E' : v === 180 ? 'S' : v === 270 ? 'W' : String(v / 10).padStart(2, '0');
        text(lab, x, y - 7 * s, 12 * s);
      }
    }
    stroke(GREEN, 1.3);
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(cx, y + 10 * s); ctx.lineTo(cx - 5 * s, y + 17 * s); ctx.lineTo(cx + 5 * s, y + 17 * s); ctx.closePath(); stroke(GREEN, 1.4);
    text(String(Math.round(hdg) % 360).padStart(3, '0'), cx, y + 28 * s, 13 * s);
  }

  function edgeArrow(x, y, cx, cy, color, label) {
    const a = Math.atan2(y - cy, x - cx);
    const rx = W * 0.5 - 46, ry = H * 0.5 - 46;
    const k = Math.min(Math.abs(rx / Math.cos(a)), Math.abs(ry / Math.sin(a)));
    const px = cx + Math.cos(a) * k, py = cy + Math.sin(a) * k;
    ctx.save(); ctx.translate(px, py); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.closePath();
    ctx.fillStyle = color; ctx.strokeStyle = SHADOW; ctx.lineWidth = 3; ctx.stroke(); ctx.fill();
    ctx.restore();
    if (label) text(label, px - Math.cos(a) * 30, py - Math.sin(a) * 26, 12, 'center', color);
  }

  // a message, on as many lines as it needs, clear of the buttons
  function note(s, x, y, room, size) {
    ctx.font = font(size, 700); const lines = ['']; for (const w of s.split(' ')) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (ctx.measureText(t).width > room && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
    lines.forEach((l, i) => text(l, x, y - (lines.length - 1 - i) * size * 1.35, size, 'center', GREEN, 700));
  }
  function diamond(x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }

  // Drone Hunt: the seeker's circle, a mark on every target, the lock, missiles left, score and clock
  function huntHud(g, d, s, cx, cy, tx, ty) {
    if (d.nose.vis) { ctx.beginPath(); ctx.arc(d.nose.x, d.nose.y, g.cone, 0, 7); ctx.setLineDash([3, 9]); stroke(g.lock?.locked ? RED : GREEN, 1.3); ctx.setLineDash([]); }
    for (const t of g.targets) {
      if (!t.onScreen || t.locking) continue;
      const c = t.kind === 'gold' ? '#ffd84a' : t.inbound ? RED : AMBER;
      if (t.inbound) { ctx.beginPath(); ctx.arc(t.x, t.y, 11 * s, 0, 7); } else if (t.kind === 'balloon') { ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(8, t.rad), 0, 7); } else diamond(t.x, t.y, Math.max(10 * s, t.rad * 1.2));
      stroke(c, 1.5); text(t.dist, t.x, t.y + Math.max(11, t.rad) + 11 * s, 11 * s, 'center', c);
    }
    const L = g.lock;
    if (L) {
      const col = L.locked ? RED : AMBER, r = (L.locked ? 17 : 17 + 34 * (1 - L.k)) * s + L.rad * 0.8, q = r * 0.45;
      ctx.save(); ctx.translate(L.x, L.y); if (!L.locked) ctx.rotate((1 - L.k) * 0.9);
      ctx.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(a * r, b * (r - q)); ctx.lineTo(a * r, b * r); ctx.lineTo(a * (r - q), b * r); }
      stroke(col, L.locked ? 2.6 : 1.8); ctx.restore();
      if (L.locked) { diamond(L.x, L.y, r * 0.62); stroke(RED, 1.6); }
      text(L.locked ? 'LOCK  ' + L.dist : L.dist, L.x, L.y + r + 13 * s, 13 * s, 'center', col, 800);
    }
    if (g.arrow) edgeArrow(g.arrow.x, g.arrow.y, cx, cy, AMBER, g.arrow.dist);
    const low = g.time <= 15;
    text(g.clock, tx, ty, 20 * s, 'right', low && (d.t * 2) % 1 < 0.35 ? '#ffffff' : low ? RED : AMBER, 800);
    text(g.score.toLocaleString('en-US'), tx, ty + 23 * s, 16 * s, 'right', GREEN);
    text(`WAVE ${g.wave} · ${g.left} LEFT`, tx, ty + 42 * s, 11 * s, 'right', AMBER);
    if (g.mult > 1) { text('×' + g.mult, tx, ty + 64 * s, 20 * s, 'right', '#ffd84a', 800); ctx.fillStyle = SHADOW; ctx.fillRect(tx - 46 * s, ty + 77 * s, 46 * s, 4); ctx.fillStyle = '#ffd84a'; ctx.fillRect(tx - 46 * s * g.chainK, ty + 77 * s, 46 * s * g.chainK, 4); }
    if (!d.touchUI) for (let i = 0; i < 4; i++) { const x = cx + (i - 1.5) * 20 * s, y = H - 58; ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + 3.5, y - 5); ctx.lineTo(x + 3.5, y + 6); ctx.lineTo(x + 7, y + 11); ctx.lineTo(x - 7, y + 11); ctx.lineTo(x - 3.5, y + 6); ctx.lineTo(x - 3.5, y - 5); ctx.closePath(); if (i < g.ammo) { ctx.fillStyle = GREEN; ctx.fill(); } else if (i === g.ammo) { ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(138,255,182,.45)'; ctx.fillRect(x - 8, y + 11 - 22 * g.reload, 16, 22); ctx.restore(); } stroke(GREEN, 1.1); }
    if (g.flash) { text(g.flash, cx, cy - H * 0.25, 22 * s, 'center', g.flashColor, 800); if (g.sub) text(g.sub, cx, cy - H * 0.25 + 22 * s, 13 * s, 'center', '#ffffff', 700); }
  }

  function draw(d) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const s = Math.max(0.78, Math.min(1.15, Math.min(W, H) / 560));
    const cx = W / 2, cy = H / 2;
    const r = d.r;
    const safeT = d.safe?.t || 0, safeL = d.safe?.l || 0, safeR = d.safe?.r || 0;

    if (d.cockpit) cockpitFrame(s);
    if (!d.hideHud) {
      ladder(cx, cy, d.camPitch, d.camRoll, d.ppd, s, !d.cockpit);
      if (d.nose.vis) boresight(d.nose.x, d.nose.y, s);
      if (d.fpm.vis) fpm(d.fpm.x, d.fpm.y, s);
      headingTape(r.heading, cx, Math.max(26, safeT + 22) * 1, s);

      // speed (left) and altitude (right)
      const off = Math.min(W * 0.32, 300 * s);
      const lx = Math.max(cx - off, safeL + 56 * s), rx = Math.min(cx + off, W - safeR - 56 * s - (d.touchUI && H > W ? 62 : 0));
      box(lx - 44 * s, cy - 15 * s, 88 * s, 30 * s);
      text(String(Math.round(r.kias)), lx + 34 * s, cy + 1, 19 * s, 'right');
      text('KTS', lx - 40 * s, cy - 27 * s, 10 * s, 'left');
      text('M ' + r.mach.toFixed(2), lx - 40 * s, cy + 30 * s, 13 * s, 'left');
      const gCol = r.g > 8.5 || r.g < -2.5 ? AMBER : GREEN;
      text('G ' + r.g.toFixed(1), lx - 40 * s, cy + 48 * s, 13 * s, 'left', gCol);
      text(r.maxG.toFixed(1), lx + 40 * s, cy + 48 * s, 11 * s, 'right');
      text('α ' + r.alpha.toFixed(1), lx - 40 * s, cy + 66 * s, 13 * s, 'left', r.alpha > 22 ? AMBER : GREEN);
      const thr = r.ab > 0.05 ? 'AB ' + '▮'.repeat(Math.max(1, Math.round(r.ab * 5))) : 'THR ' + Math.round(Math.min(1, r.throttle / 0.8) * 100);
      text(thr, lx - 40 * s, cy + 84 * s, 12 * s, 'left', r.ab > 0.05 ? AMBER : GREEN);

      const altFt = r.alt * FT;
      box(rx - 48 * s, cy - 15 * s, 96 * s, 30 * s);
      text(Math.round(altFt / 10) * 10 >= 1000 ? (Math.round(altFt / 10) * 10).toLocaleString('en-US') : String(Math.round(altFt / 10) * 10), rx + 42 * s, cy + 1, 19 * s, 'right');
      text('FT', rx + 44 * s, cy - 27 * s, 10 * s, 'right');
      const vs = Math.round(r.vs * FT * 60 / 100) * 100;
      text((vs > 0 ? '↑ ' : vs < 0 ? '↓ ' : '') + Math.abs(vs).toLocaleString('en-US'), rx + 44 * s, cy + 30 * s, 12 * s, 'right');
      if (r.agl * FT < 5000) text('R ' + Math.max(0, Math.round(r.agl * FT / 10) * 10), rx + 44 * s, cy + 48 * s, 13 * s, 'right', r.agl * FT < 500 ? AMBER : GREEN);
      if (d.fuel != null) text('FUEL ' + Math.round(d.fuel), rx + 44 * s, cy + 66 * s, 12 * s, 'right', d.fuel < 600 ? AMBER : GREEN);

      const tx = W - safeR - 16 * s - (d.touchUI ? d.topRight : 0), ty = safeT + (d.touchUI ? (H > W ? 74 : 30) : 82);
      if (d.hunt) huntHud(d.hunt, d, s, cx, cy, tx, ty);
      // ring course
      if (d.ring) {
        const g = d.ring;
        if (g.onScreen) {
          const rr = Math.max(9, g.rad);
          ctx.beginPath();
          ctx.moveTo(g.x - rr, g.y - rr + 8); ctx.lineTo(g.x - rr, g.y - rr); ctx.lineTo(g.x - rr + 8, g.y - rr);
          ctx.moveTo(g.x + rr - 8, g.y - rr); ctx.lineTo(g.x + rr, g.y - rr); ctx.lineTo(g.x + rr, g.y - rr + 8);
          ctx.moveTo(g.x - rr, g.y + rr - 8); ctx.lineTo(g.x - rr, g.y + rr); ctx.lineTo(g.x - rr + 8, g.y + rr);
          ctx.moveTo(g.x + rr - 8, g.y + rr); ctx.lineTo(g.x + rr, g.y + rr); ctx.lineTo(g.x + rr, g.y + rr - 8);
          stroke(AMBER, 1.8);
          text(g.dist, g.x, g.y + rr + 13, 12, 'center', AMBER);
        } else edgeArrow(g.x, g.y, cx, cy, AMBER, g.dist);
        text(g.time, tx, ty, 18 * s, 'right', AMBER);
        text(`RING ${g.idx}/${g.total}`, tx, ty + 22 * s, 12 * s, 'right', AMBER);
        if (g.flash) text(g.flash, cx, cy - H * 0.22, 20 * s, 'center', g.flashColor || AMBER, 800);
      }

      // warnings
      const blink = (d.t * 3) % 1 < 0.62;
      let wy = cy + Math.min(H * 0.28, 150 * s);
      if (d.warn.pullUp && blink) { text('PULL UP', cx, wy, 26 * s, 'center', RED, 800); wy -= 30 * s; }
      if (d.warn.stall && blink) { text('STALL', cx, wy, 22 * s, 'center', RED, 800); wy -= 28 * s; }
      else if (d.warn.slow) { text('SPEED', cx, wy, 18 * s, 'center', AMBER, 800); wy -= 24 * s; }
      if (d.warn.bingo) { text('BINGO FUEL', cx, wy, 16 * s, 'center', AMBER, 800); wy -= 24 * s; }
      if (d.warn.overG && blink) { text('OVER G', cx, wy, 20 * s, 'center', AMBER, 800); wy -= 26 * s; }
      if (d.warn.damage) { text('AIRFRAME ' + d.warn.damage + '%', cx, wy, 15 * s, 'center', RED, 800); wy -= 22 * s; }
      if (d.warn.gcas && blink) text('AUTO-GCAS', cx, wy, 18 * s, 'center', GREEN, 800);
      if (d.message) {
        const tall = H > W, right = d.touchUI && !tall ? (d.hunt ? 244 : 150) + safeR : 16;
        note(d.message, (W - right + 16) / 2, H - (d.touchUI && tall ? 128 : 26), W - right - 48, 14 * s);
      }
    }

    // white-out inside cloud
    if (d.cloud > 0.01) { ctx.fillStyle = `rgba(235,238,242,${Math.min(0.85, d.cloud * 1.1).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    // vision under G: colour drains first (done on the 3D canvas), then the tunnel closes, then black
    const tunnel = Math.min(1, Math.max(0, (d.gStress - 0.55) / 0.42));
    if (tunnel > 0) {
      const R0 = Math.hypot(W, H) / 2, k = tunnel * tunnel * (3 - 2 * tunnel);
      const inner = R0 * (0.95 - 0.9 * k);
      const grad = ctx.createRadialGradient(cx, cy, Math.max(1, inner * 0.55), cx, cy, Math.max(inner + 2, R0 * (1.1 - 0.75 * k)));
      grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    }
    if (d.red > 0.02) { ctx.fillStyle = `rgba(150,0,0,${Math.min(0.6, d.red * 0.6).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (d.black > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, d.black).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (d.blackText) {
      text(d.blackText, cx, cy - 8, 16 * s, 'center', 'rgba(185,185,185,0.6)', 800);
      if (d.subText) text(d.subText, cx, cy + 16 * s, 12 * s, 'center', 'rgba(160,160,160,0.5)', 600);
    }
  }

  function cockpitFrame(s) {
    ctx.save();
    ctx.fillStyle = 'rgba(14,16,19,0.92)';
    // glare shield along the bottom
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, H * 0.86); ctx.quadraticCurveTo(W / 2, H * 0.74, W, H * 0.86); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    // canopy bow, rails
    ctx.strokeStyle = 'rgba(14,16,19,0.88)'; ctx.lineCap = 'round';
    ctx.lineWidth = 16 * s; ctx.beginPath(); ctx.moveTo(W * 0.02, H * 0.86); ctx.quadraticCurveTo(W * 0.05, H * 0.2, W * 0.24, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.98, H * 0.86); ctx.quadraticCurveTo(W * 0.95, H * 0.2, W * 0.76, -10); ctx.stroke();
    ctx.restore();
  }

  function clear() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  return { resize, draw, clear };
}
