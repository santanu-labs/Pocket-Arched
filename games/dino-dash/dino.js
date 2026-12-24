// Dino Dash — the dinosaur, drawn from a small rig (no images). Canvas y goes down; feet at (0, 0).
import { hex, mix, shade, rgb } from './config.js';

const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// tapered capsule from a to b
function limb(ctx, a, b, wa, wb) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
  ctx.moveTo(a[0] + nx * wa / 2, a[1] + ny * wa / 2);
  ctx.lineTo(b[0] + nx * wb / 2, b[1] + ny * wb / 2);
  ctx.arc(b[0], b[1], wb / 2, ang + PI / 2, ang - PI / 2, true);
  ctx.lineTo(a[0] - nx * wa / 2, a[1] - ny * wa / 2);
  ctx.arc(a[0], a[1], wa / 2, ang - PI / 2, ang + PI / 2, true);
  ctx.closePath();
}

function legPath(ctx, hip, ball) {
  const ankle = [ball[0] - 5, ball[1] - 9];
  const L1 = 15, L2 = 14;
  const dx = ankle[0] - hip[0], dy = ankle[1] - hip[1];
  const d = clamp(Math.hypot(dx, dy), 3, L1 + L2 - 0.4);
  const th = Math.atan2(dy, dx), al = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const knee = [hip[0] + Math.cos(th - al) * L1, hip[1] + Math.sin(th - al) * L1];
  limb(ctx, hip, knee, 13, 7.5);
  limb(ctx, knee, ankle, 7.5, 4.6);
  limb(ctx, ankle, ball, 4.6, 3.6);
  limb(ctx, ball, [ball[0] + 7, ball[1] + 0.2], 3.4, 1.6);
  limb(ctx, [ball[0] - 1, ball[1]], [ball[0] + 4.5, ball[1] + 1.2], 3, 1.4);
}

function tailPath(ctx, sway) {
  const pts = [[-6, -8, 18], [-20, -11, 14], [-33, -12 + sway * 0.5, 9], [-45, -10 + sway, 4.5], [-55, -6 + sway * 1.5, 1.2]];
  const top = [], bot = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const ang = Math.atan2(q[1] - o[1], q[0] - o[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
    top.push([p[0] - nx * p[2] / 2, p[1] - ny * p[2] / 2]);
    bot.push([p[0] + nx * p[2] / 2, p[1] + ny * p[2] / 2]);
  }
  ctx.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i < top.length; i++) { const m = [(top[i - 1][0] + top[i][0]) / 2, (top[i - 1][1] + top[i][1]) / 2]; ctx.quadraticCurveTo(top[i - 1][0], top[i - 1][1], m[0], m[1]); }
  ctx.lineTo(top[top.length - 1][0], top[top.length - 1][1]);
  ctx.lineTo(bot[bot.length - 1][0], bot[bot.length - 1][1]);
  for (let i = bot.length - 2; i >= 0; i--) { const m = [(bot[i + 1][0] + bot[i][0]) / 2, (bot[i + 1][1] + bot[i][1]) / 2]; ctx.quadraticCurveTo(bot[i + 1][0], bot[i + 1][1], m[0], m[1]); }
  ctx.lineTo(bot[0][0], bot[0][1]);
  ctx.closePath();
}

function skullPath(ctx) {
  ctx.moveTo(-7, -1);
  ctx.quadraticCurveTo(-6, -9, 3, -9.5);
  ctx.quadraticCurveTo(11, -10, 16, -6.5);
  ctx.quadraticCurveTo(22, -4.5, 23, -1);
  ctx.lineTo(22.5, 1.2);
  ctx.quadraticCurveTo(12, 2.4, 4, 2.2);
  ctx.quadraticCurveTo(-5, 3, -7, -1);
  ctx.closePath();
}
function jawPath(ctx) {
  ctx.moveTo(-3, 1);
  ctx.quadraticCurveTo(9, 1.5, 19, 2);
  ctx.quadraticCurveTo(19.5, 5, 11, 6.2);
  ctx.quadraticCurveTo(2, 7.2, -4, 4);
  ctx.closePath();
}

const cache = new Map();
function colors(skin, amb) {
  const k = skin.id + (amb ? amb.join() : '');
  let c = cache.get(k);
  if (c) return c;
  const t = a => amb ? [a[0] * amb[0] / 255, a[1] * amb[1] / 255, a[2] * amb[2] / 255] : a;
  const base = t(hex(skin.base)), belly = t(hex(skin.belly)), stripe = t(hex(skin.stripe));
  c = {
    base: rgb(base), top: rgb(shade(base, -0.16)), low: rgb(mix(base, belly, 0.45)),
    belly: rgb(mix(base, belly, 0.78), 0.95), stripe: rgb(stripe, 0.55), far: rgb(shade(base, -0.3)), farLine: rgb(shade(base, -0.62)),
    line: rgb(shade(base, -0.62)), claw: rgb(shade(belly, -0.55)), eye: rgb(hex(skin.eye)), mouth: rgb(shade(base, -0.7)),
    rim: rgb(shade(base, 0.35), 0.5),
  };
  if (cache.size > 64) cache.clear();
  cache.set(k, c);
  return c;
}

/**
 * pose: { phase, air (0..1), vy, duck (0..1), dead, rot, squash, mouth (0..1), blink (<0 = shut), t }
 * amb: optional [r,g,b] light that tints the dino (night, dusk)
 */
export function drawDino(ctx, skin, pose, amb) {
  const C = colors(skin, amb);
  const duck = pose.duck || 0, air = pose.air || 0, run = pose.phase || 0, t = pose.t || 0;
  ctx.save();
  const sq = pose.squash || 0;
  ctx.scale(1 + sq * 0.15, 1 - sq * 0.15);
  if (pose.dead) { ctx.translate(0, -26); ctx.rotate(Math.min(pose.rot, 1.2) * 0.55); ctx.translate(0, 26); }

  const bob = (1 - air) * (1 - duck) * Math.abs(Math.cos(run)) * 2.4;
  const hip = [0, lerp(-28 + bob, -17, duck)];
  const lean = pose.dead ? -0.2 : lerp(air ? clamp(-(pose.vy || 0) / 4000, -0.12, 0.14) : 0.03, 0.27, duck);

  const foot = ph => {
    if (pose.dead) return [6 + Math.cos(ph) * 6, -14];
    if (air > 0) {
      const rising = (pose.vy || 0) > 0;
      const tuck = rising ? [Math.cos(ph) * 5 - 3, -12] : [Math.cos(ph) * 9 + 3, -4];
      const g = [Math.cos(ph) * 15, -Math.max(0, -Math.sin(ph)) * 10];
      return [lerp(g[0], tuck[0], air), lerp(g[1], tuck[1], air)];
    }
    const s = 15 * (1 - duck * 0.25);
    return [Math.cos(ph) * s + duck * 4, -Math.max(0, -Math.sin(ph)) * (10 - duck * 4)];
  };

  // far leg
  ctx.beginPath(); legPath(ctx, [hip[0] - 2, hip[1] - 1], foot(run + PI));
  ctx.lineWidth = 2.2; ctx.strokeStyle = C.farLine; ctx.stroke(); ctx.fillStyle = C.far; ctx.fill();

  // upper body
  ctx.save();
  ctx.translate(hip[0], hip[1]);
  ctx.rotate(lean);
  const sway = Math.sin(run * 0.5 + t * 2) * 3 * (1 - duck * 0.5) + (pose.dead ? 6 : 0) - duck * 3;
  const headY = -25 + duck * 6, headX = 28 + duck * 4;
  const headTilt = pose.dead ? 0.3 : (Math.sin(run) * 0.03 - duck * 0.12 + air * -0.05);
  const mouth = pose.dead ? 0.35 : (pose.mouth || 0) * 0.38;

  const body = new Path2D();
  tailPath(body, sway);
  body.ellipse(6, -7, 20.5, 12, -0.1, 0, PI * 2);
  limb(body, [17, -10], [headX - 1, headY + 2], 13.5, 10.5);
  const head = new Path2D();
  skullPath(head);
  const jaw = new Path2D();
  jawPath(jaw);

  const grad = ctx.createLinearGradient(0, -38, 0, 6);
  grad.addColorStop(0, C.top); grad.addColorStop(0.55, C.base); grad.addColorStop(1, C.low);

  // outline: stroke everything first, the fill then hides the inner edges
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4; ctx.strokeStyle = C.line;
  ctx.stroke(body);
  ctx.save(); ctx.translate(headX, headY); ctx.rotate(headTilt);
  ctx.save(); ctx.translate(-3, 2); ctx.rotate(mouth); ctx.translate(3, -2); ctx.stroke(jaw); ctx.restore();
  ctx.stroke(head);
  ctx.restore();

  ctx.fillStyle = grad;
  ctx.fill(body);
  // belly and stripes, clipped to the body
  ctx.save(); ctx.clip(body);
  ctx.fillStyle = C.belly; ctx.beginPath(); ctx.ellipse(9, 4.5, 23, 7.5, -0.1, 0, PI * 2); ctx.fill();
  ctx.beginPath(); limb(ctx, [22, -6], [headX + 3, headY + 5], 6, 4); ctx.fill();
  ctx.strokeStyle = C.stripe; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const x = -46 + i * 9.5;
    ctx.beginPath(); ctx.moveTo(x, -26); ctx.quadraticCurveTo(x + 4, -16, x + 1, -8); ctx.stroke();
  }
  ctx.strokeStyle = C.rim; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(6, -8, 19, 10.5, -0.1, PI * 1.1, PI * 1.85); ctx.stroke();
  ctx.restore();

  // head
  ctx.save(); ctx.translate(headX, headY); ctx.rotate(headTilt);
  ctx.save(); ctx.translate(-3, 2); ctx.rotate(mouth); ctx.translate(3, -2);
  ctx.fillStyle = C.low; ctx.fill(jaw);
  if (mouth > 0.06) {
    ctx.fillStyle = '#fff8ea';
    for (let i = 0; i < 4; i++) { const x = 4 + i * 4; ctx.beginPath(); ctx.moveTo(x, 1.6); ctx.lineTo(x + 1.3, -0.6); ctx.lineTo(x + 2.6, 1.6); ctx.fill(); }
  }
  ctx.restore();
  if (mouth > 0.06) {
    ctx.fillStyle = C.mouth; ctx.beginPath(); ctx.moveTo(-1, 1.6); ctx.lineTo(20, 1.4); ctx.lineTo(4, 4 + mouth * 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    for (let i = 0; i < 5; i++) { const x = 5 + i * 3.4; ctx.beginPath(); ctx.moveTo(x, 1.2); ctx.lineTo(x + 1.1, 3.4); ctx.lineTo(x + 2.2, 1.2); ctx.fill(); }
  }
  const hg = ctx.createLinearGradient(0, -10, 0, 3);
  hg.addColorStop(0, C.top); hg.addColorStop(0.7, C.base); hg.addColorStop(1, C.low);
  ctx.fillStyle = hg; ctx.fill(head);
  ctx.strokeStyle = C.stripe; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(2, -8.6); ctx.quadraticCurveTo(7, -9.6, 11, -8.2); ctx.stroke();
  // eye
  if (pose.dead) {
    ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(5.4, -6); ctx.lineTo(9, -2.6); ctx.moveTo(9, -6); ctx.lineTo(5.4, -2.6); ctx.stroke();
  } else if ((pose.blink ?? 1) < 0) {
    ctx.strokeStyle = C.line; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(4.6, -4.2); ctx.quadraticCurveTo(7.2, -3, 9.6, -4.2); ctx.stroke();
  } else {
    ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(7.2, -4.3, 2.7, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#16110c'; ctx.beginPath(); ctx.ellipse(7.8, -4.3, 1.05, 2.1, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(8.3, -5.3, 0.65, 0, PI * 2); ctx.fill();
  }
  ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(4, -7.4); ctx.quadraticCurveTo(7.5, -8.6, 10.5, -6.8); ctx.stroke();
  ctx.fillStyle = C.line; ctx.beginPath(); ctx.arc(19.4, -3.6, 0.7, 0, PI * 2); ctx.fill();
  ctx.restore();

  // near arm
  const sw = Math.sin(run) * 0.25 * (1 - air) * (1 - duck);
  ctx.save(); ctx.translate(18, -5); ctx.rotate(sw + duck * 0.3 + (pose.dead ? -0.8 : 0));
  ctx.beginPath(); limb(ctx, [0, 0], [4, 6], 4.6, 3.6); limb(ctx, [4, 6], [9, 5], 3.6, 2.4);
  limb(ctx, [9, 5], [11.5, 6.6], 1.8, 0.8);
  ctx.lineWidth = 1.7; ctx.strokeStyle = C.line; ctx.stroke(); ctx.fillStyle = C.base; ctx.fill();
  ctx.restore();
  ctx.restore();

  // near leg
  const g2 = ctx.createLinearGradient(0, hip[1] - 8, 0, 0);
  g2.addColorStop(0, C.base); g2.addColorStop(1, C.top);
  ctx.beginPath(); legPath(ctx, hip, foot(run));
  ctx.lineWidth = 2.4; ctx.strokeStyle = C.line; ctx.stroke(); ctx.fillStyle = g2; ctx.fill();
  ctx.restore();
}

// a still dino for menus and the landing page
export function drawDinoPreview(canvas, skin, opts = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const s = Math.min(w / 120, h / 80) * (opts.scale || 1);
  ctx.save();
  ctx.translate(w / 2 + 4 * s, h * 0.86);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 28, 4, 0, 0, PI * 2); ctx.fill();
  if (opts.locked) ctx.filter = 'grayscale(1) brightness(0.55)';
  drawDino(ctx, skin, { phase: opts.phase ?? 0.6, t: opts.t || 0, blink: 1, mouth: opts.mouth || 0 });
  ctx.restore();
}
