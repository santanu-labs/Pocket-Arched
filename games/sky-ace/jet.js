// Sky Ace — the jet: a single-engine fighter built from geometry, with moving control surfaces,
// speed brakes, an afterburner flame and navigation lights. Forward is −z, up is +y.
import * as THREE from '/vendor/three.min.js';

const D2R = Math.PI / 180;

// The skin: panels, seams, rivets, scratches, soot and markings, painted once onto two sheets
// (seen from above, and from the side) and wrapped onto the airframe.
function skin(side) {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let q = side ? 77 : 41; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#d6d6d2'; g.fillRect(0, 0, W, H);
  const X = v => side ? (v + 8.5) / 17 * W : (v + 5) / 10 * W, Y = v => side ? H - (v + 1.6) / 5.6 * H : (v + 8.5) / 17 * H;      // metres → pixels
  // panels of slightly different age
  const cuts = (lo, hi, step) => { const o = [lo]; while (o.at(-1) < hi) o.push(o.at(-1) + step * (0.6 + r() * 0.8)); return o; };
  const xs = side ? cuts(-8.5, 8.5, 1.25) : cuts(-5, 5, 0.82), ys = side ? cuts(-1.6, 4, 0.55) : cuts(-8.5, 8.5, 1.15);
  for (const x of xs) for (const y of ys) { const k = 196 + r() * 44 | 0, w = X(x + 1.4) - X(x), h = Math.abs(Y(y + 1.4) - Y(y)); g.fillStyle = `rgba(${k},${k},${k - 5},.55)`; g.fillRect(X(x), Math.min(Y(y), Y(y + 1.4)), w, h); }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,72,74' : '236,236,230'},${0.05 + r() * 0.10})`; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 60, 5 + r() * 22, r() * 3, 0, 7); g.fill(); }
  const line = (x0, y0, x1, y1) => { g.strokeStyle = 'rgba(30,31,34,.80)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(250,250,245,.30)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0 + 2, y0 + 2); g.lineTo(x1 + 2, y1 + 2); g.stroke(); const n = Math.hypot(x1 - x0, y1 - y0) / 11; g.fillStyle = 'rgba(40,40,44,.5)'; for (let i = 0; i < n; i++) { const t = i / n; g.fillRect(x0 + (x1 - x0) * t + 6, y0 + (y1 - y0) * t + 6, 1.8, 1.8); } };
  for (const x of xs) for (let i = 0; i < ys.length - 1; i++) if (r() < 0.75) line(X(x), Y(ys[i]), X(x), Y(ys[i + 1])); for (const y of ys) for (let i = 0; i < xs.length - 1; i++) if (r() < 0.75) line(X(xs[i]), Y(y), X(xs[i + 1]), Y(y));
  // grime streaming back from the seams, then scratches down to bare metal
  for (let i = 0; i < 190; i++) { const x = r() * W, y = r() * H, L = 30 + r() * 120, e = side ? g.createLinearGradient(x, 0, x + L, 0) : g.createLinearGradient(0, y, 0, y + L); e.addColorStop(0, `rgba(48,42,36,${0.16 + r() * 0.24})`); e.addColorStop(1, 'rgba(48,42,36,0)'); g.fillStyle = e; side ? g.fillRect(x, y, L, 2 + r() * 6) : g.fillRect(x, y, 2 + r() * 6, L); }
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, a = (side ? 0 : 1.57) + (r() - 0.5) * 1.1, L = 5 + r() * 34; g.strokeStyle = r() < 0.6 ? `rgba(250,250,250,${0.25 + r() * 0.5})` : `rgba(45,44,46,${0.25 + r() * 0.4})`; g.lineWidth = 0.7 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  const soot = side ? g.createLinearGradient(X(4.6), 0, X(7.6), 0) : g.createLinearGradient(0, Y(5.2), 0, Y(8), 0); soot.addColorStop(0, 'rgba(38,32,28,0)'); soot.addColorStop(1, 'rgba(38,32,28,.72)'); g.fillStyle = soot; side ? g.fillRect(X(4.6), Y(1.1), W, Y(-1.6) - Y(1.1)) : g.fillRect(X(-1), Y(5.2), X(1) - X(-1), H);
  // markings
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(26,28,33,.86)';
  if (side) { g.save(); g.translate(X(4.75), Y(2.1)); g.scale(1, 3.1); g.font = '800 74px ui-monospace, Menlo, monospace'; g.fillText('07', 0, 0); g.restore(); g.save(); g.translate(X(-5.2), Y(0.12)); g.scale(1, 3.0); g.font = '800 34px ui-monospace, Menlo, monospace'; g.fillText('07', 0, 0); g.restore(); g.fillStyle = 'rgba(204,74,24,.92)'; g.fillRect(X(3.2), Y(3.62), X(6.8) - X(3.2), Y(3.02) - Y(3.62)); }
  else { for (const s of [-1, 1]) { g.save(); g.translate(X(3.05 * s), Y(2.05)); g.scale(1.0, 0.59); g.font = '800 112px ui-monospace, Menlo, monospace'; g.fillText('07', 0, 0); g.restore(); g.fillStyle = 'rgba(204,74,24,.92)'; g.fillRect(Math.min(X(4.08 * s), X(4.8 * s)), Y(1.2), X(0.72) - X(0), Y(3.4) - Y(1.2)); g.fillStyle = 'rgba(26,28,33,.86)'; } g.fillStyle = 'rgba(30,31,34,.8)'; g.fillRect(X(-0.36), Y(-6.0), X(0.36) - X(-0.36), Y(-4.9) - Y(-6.0)); }
  g.globalAlpha = 0.5; for (let i = 0; i < 90; i++) { g.fillStyle = '#c9c9c4'; g.fillRect(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let skins = null;
function bodyMaterial() {
  skins ||= [skin(false), skin(true)];
  const m = new THREE.MeshStandardMaterial({ color: 0xd2d3cf, roughness: 0.5, metalness: 0.32, envMapIntensity: 0.9 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTopT = { value: skins[0] }; sh.uniforms.uSideT = { value: skins[1] };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec3 vLocN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = (vec4(position, 1.0)).xyz; vLocN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLoc; varying vec3 vLocN; uniform sampler2D uTopT, uSideT;
        vec3 paint(vec3 p, float up) { vec3 a = texture2D(uTopT, vec2((p.x + 5.0) / 10.0, 1.0 - (p.z + 8.5) / 17.0)).rgb; float z = p.x < 0.0 ? p.z : p.z; vec3 b = texture2D(uSideT, vec2((z + 8.5) / 17.0, (p.y + 1.6) / 5.6)).rgb; return mix(b, a, up); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float upw = smoothstep(0.45, 0.75, abs(normalize(vLocN).y)); vec3 pt = paint(vLoc, upw); float lum = dot(pt, vec3(0.33));
        float camo = sin(vLoc.z * 0.9 + sin(vLoc.x * 1.3) * 1.7) * cos(vLoc.x * 1.1 - vLoc.z * 0.37 + sin(vLoc.z * 0.5));
        diffuseColor.rgb *= pt * mix(1.0, 0.74, smoothstep(0.10, 0.45, camo)) * (0.86 + 0.14 * smoothstep(-0.2, 0.6, vLocN.y));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(0.62 - (lum - 0.55) * 0.75, 0.24, 0.85);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = dFdx(lum), hy = dFdy(lum); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gr * 0.022); }`);
  };
  return m;
}

const extrudeShape = (pts, depth, bevel = 0.03) => {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 4 });
};

// A flat part laid in the wing plane: points are [x, z]; it comes out `thick` thick, centred on y = 0.
function planform(pts, thick) {
  const g = extrudeShape(pts.map(([x, z]) => [x, -z]), thick, Math.min(0.04, thick * 0.3));
  g.rotateX(-Math.PI / 2);
  g.translate(0, -thick / 2, 0);
  g.computeVertexNormals();
  return g;
}

// A flat part standing upright: points are [z, y]; centred on x = 0.
function fin(pts, thick) {
  const g = extrudeShape(pts, thick, Math.min(0.04, thick * 0.3));
  g.rotateY(-Math.PI / 2);
  g.translate(thick / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}

function flameMaterial(inner) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vR; void main() { vUv = uv; vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uPower, uTime; varying vec2 vUv;
      void main() {
        float t = vUv.y;                              // 0 at the nozzle, 1 at the tip
        float diamonds = 0.55 + 0.45 * cos(t * ${inner ? '34.0' : '18.0'} - uTime * 3.0) * (1.0 - t);
        float edge = sin(vUv.x * 3.14159 * 2.0 * 3.0 + uTime * 40.0) * 0.06;
        float a = pow(1.0 - t, ${inner ? '1.4' : '2.2'}) * (0.75 + edge) * diamonds * uPower;
        vec3 hot = ${inner ? 'vec3(0.85, 0.9, 1.0)' : 'vec3(1.0, 0.55, 0.18)'};
        vec3 cool = vec3(1.0, 0.36, 0.08);
        vec3 col = mix(hot, cool, smoothstep(0.05, 0.8, t)) * ${inner ? '9.0' : '4.2'};
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Fold the fixed parts that share a material into one mesh each: far fewer draw calls.
function mergeStatic(root) {
  const groups = new Map();
  for (const o of [...root.children]) {
    if (!o.isMesh || o.userData.keep) continue;
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(o);
  }
  for (const [mat, list] of groups) {
    if (list.length < 2) continue;
    const parts = list.map(o => { o.updateMatrix(); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrix); return g; });
    const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
      k += c; g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const o of list) root.remove(o);
    root.add(new THREE.Mesh(merged, mat));
  }
}

export function createJet() {
  const root = new THREE.Group();
  const body = bodyMaterial();
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.85, metalness: 0.2 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x6d6863, roughness: 0.32, metalness: 0.88 });
  const white = new THREE.MeshStandardMaterial({ color: 0xd9dbd6, roughness: 0.45, metalness: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a1f0e, roughness: 0.04, metalness: 0.95, transparent: true, opacity: 0.78, envMapIntensity: 1.8 });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // fuselage: a lathe from the nozzle (−y) to the nose (+y), turned to point along −z
  const prof = [[-6.8, 0.6], [-6.2, 0.62], [-5.4, 0.7], [-4.0, 0.8], [-2.0, 0.86], [0, 0.84], [2.0, 0.8], [3.6, 0.72], [4.8, 0.62], [5.8, 0.5], [6.8, 0.33], [7.6, 0.15], [8.25, 0.02]];
  const fus = new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(r, y)), 32);
  fus.rotateX(-Math.PI / 2); fus.scale(1.16, 0.9, 1); fus.computeVertexNormals();
  add(fus, body);
  // radome tip, a touch darker
  const nose = new THREE.LatheGeometry([[6.2, 0.43], [6.8, 0.33], [7.6, 0.15], [8.27, 0.0]].map(([y, r]) => new THREE.Vector2(r * 1.01, y)), 24);
  nose.rotateX(-Math.PI / 2); nose.scale(1.16, 0.9, 1);
  add(nose, new THREE.MeshStandardMaterial({ color: 0x6f7880, roughness: 0.6, metalness: 0.15 }));

  // chin intake
  const intake = new THREE.Shape();
  const iw = 0.64, ih = 0.42, rr = 0.2;
  intake.moveTo(-iw + rr, -ih); intake.lineTo(iw - rr, -ih); intake.quadraticCurveTo(iw, -ih, iw, -ih + rr); intake.lineTo(iw, ih - rr);
  intake.quadraticCurveTo(iw, ih, iw - rr, ih); intake.lineTo(-iw + rr, ih); intake.quadraticCurveTo(-iw, ih, -iw, ih - rr); intake.lineTo(-iw, -ih + rr); intake.quadraticCurveTo(-iw, -ih, -iw + rr, -ih);
  const ig = new THREE.ExtrudeGeometry(intake, { depth: 4.2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
  ig.translate(0, 0, -4.2); ig.computeVertexNormals();
  add(ig, body, 0, -0.72, 1.6);
  add(new THREE.PlaneGeometry(iw * 1.8, ih * 1.7), dark, 0, -0.72, -2.66).rotation.y = Math.PI;

  // dorsal spine and canopy
  add(new THREE.SphereGeometry(1, 24, 12).scale(0.5, 0.38, 4.6), body, 0, 0.55, 1.4);
  const canopy = add(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.46, 0.5, 1.85), glass, 0, 0.56, -3.3);
  canopy.renderOrder = 2;
  add(new THREE.SphereGeometry(0.17, 12, 8), dark, 0, 0.76, -3.15);                    // the pilot's helmet
  add(new THREE.TorusGeometry(0.47, 0.035, 6, 24, Math.PI).scale(1, 1.06, 1), dark, 0, 0.56, -2.45);   // canopy bow

  // wings with leading-edge extensions
  const wing = [[0.8, -1.0], [4.6, 2.15], [4.6, 3.2], [3.3, 3.25], [3.3, 2.8], [0.8, 2.85]];
  const lex = [[0.5, -4.9], [1.05, -1.0], [0.6, 0.2]];
  for (const s of [1, -1]) {
    add(planform(wing.map(([x, z]) => [x * s, z]), 0.17), body, 0, -0.08, 0);
    add(planform(lex.map(([x, z]) => [x * s, z]), 0.09), body, 0, -0.05, 0);
  }

  // moving surfaces: each hangs from a pivot on its hinge line
  const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); root.add(g); return g; };
  const flapL = pivot(-2.1, -0.08, 2.82), flapR = pivot(2.1, -0.08, 2.82);
  for (const [g, s] of [[flapL, -1], [flapR, 1]]) add(planform([[-1.15 * s, 0], [1.15 * s, 0], [1.15 * s, 0.42], [-1.15 * s, 0.56]], 0.08), body, 0, 0, 0, g);
  const tailL = pivot(-0.6, -0.12, 5.7), tailR = pivot(0.6, -0.12, 5.7);
  for (const [g, s] of [[tailL, -1], [tailR, 1]]) add(planform([[0.05 * s, -1.2], [2.35 * s, 0.5], [2.35 * s, 1.2], [0.05 * s, 1.15]], 0.1), body, 0, 0, 0, g);
  add(fin([[2.7, 0.7], [5.3, 3.5], [6.1, 3.5], [6.0, 0.7]], 0.15), body, 0, 0, 0);
  const rudder = pivot(0, 0, 6.0);
  add(fin([[0, 1.0], [0, 3.35], [0.55, 3.35], [0.72, 1.0]], 0.1), body, 0, 0, 0, rudder);
  add(new THREE.BoxGeometry(0.18, 0.34, 0.5), body, 0, 3.5, 6.05);                     // fin-tip fairing
  // speed brakes beside the nozzle
  const brakeL = pivot(-0.66, 0, 6.1), brakeR = pivot(0.66, 0, 6.1);
  for (const [g, s] of [[brakeL, -1], [brakeR, 1]]) add(new THREE.BoxGeometry(0.06, 0.9, 1.0), body, 0.02 * s, 0, 0.5, g);

  // engine nozzle and its hot interior
  const noz = new THREE.CylinderGeometry(0.5, 0.64, 1.25, 24, 1, true); noz.rotateX(Math.PI / 2);
  add(noz, metal, 0, 0, 7.35);
  const inner = new THREE.CylinderGeometry(0.46, 0.5, 1.2, 20, 1, true); inner.rotateX(Math.PI / 2);
  add(inner, new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.9, side: THREE.BackSide }), 0, 0, 7.4);
  const heatMat = new THREE.MeshBasicMaterial({ color: 0x2a0c04 });
  add(new THREE.CircleGeometry(0.44, 20), heatMat, 0, 0, 7.05);

  // wingtip missiles on their rails
  for (const s of [1, -1]) {
    const x = 4.72 * s;
    add(new THREE.BoxGeometry(0.08, 0.1, 2.6), body, x - 0.02 * s, -0.05, 2.0);
    const m = new THREE.CylinderGeometry(0.064, 0.064, 2.9, 10); m.rotateX(Math.PI / 2);
    add(m, white, x, -0.16, 1.9);
    const c = new THREE.ConeGeometry(0.064, 0.32, 10); c.rotateX(-Math.PI / 2);
    add(c, white, x, -0.16, 0.29);
    for (const a of [0, Math.PI / 2]) {
      const f = add(new THREE.BoxGeometry(0.42, 0.012, 0.32), white, x, -0.16, 3.15);
      f.rotation.z = a + Math.PI / 4;
      const f2 = add(new THREE.BoxGeometry(0.3, 0.012, 0.2), white, x, -0.16, 0.85);
      f2.rotation.z = a + Math.PI / 4;
    }
  }

  // afterburner: an inner and an outer flame cone
  const flames = [];
  for (const [r, inner] of [[0.38, true], [0.55, false]]) {
    const g = new THREE.ConeGeometry(r, 1, 20, 1, true); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2);
    const mesh = add(g, flameMaterial(inner), 0, 0, 7.95);
    mesh.renderOrder = 6;
    flames.push(mesh);
  }

  const burn = new THREE.PointLight('#ff8a3a', 0, 26, 1.6); burn.position.set(0, 0.7, 8.6); root.add(burn);

  // navigation and anti-collision lights
  const glow = glowTexture();
  const light = (color, x, y, z, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z); s.scale.setScalar(size); root.add(s); return s;
  };
  const navL = light(0xff2a2a, -4.78, -0.05, 0.75, 0.55), navR = light(0x2aff5a, 4.78, -0.05, 0.75, 0.55);
  const strobe = light(0xffffff, 0, 3.75, 6.2, 1.6);

  canopy.userData.keep = true;
  mergeStatic(root);

  // ---- animation ----
  const S = { flap: 0, flapL: 0, flapR: 0, tail: 0, tailD: 0, rudder: 0, brake: 0 };
  const approach = (k, v, rate, dt) => { S[k] += (v - S[k]) * Math.min(1, dt * rate); };
  function animate(dt, t, a, ctl) {
    // stick inputs become surface angles; the flaps also droop at high angle of attack
    approach('tail', -(ctl.pitch || 0) * 20 - a.alpha * 0.25, 9, dt);
    approach('tailD', (a.rollRate || 0) * 3.2, 9, dt);
    approach('flap', Math.min(18, Math.max(0, a.alpha - 6) * 1.1), 4, dt);
    approach('flapL', (a.rollRate || 0) * 4.5, 10, dt);
    approach('rudder', -(ctl.yaw || 0) * 25, 8, dt);
    approach('brake', a.airbrake ? 55 : 0, 3, dt);
    tailL.rotation.x = (S.tail + S.tailD) * D2R; tailR.rotation.x = (S.tail - S.tailD) * D2R;
    flapL.rotation.x = -(S.flap + S.flapL) * D2R; flapR.rotation.x = -(S.flap - S.flapL) * D2R;
    rudder.rotation.y = S.rudder * D2R;
    brakeL.rotation.y = -S.brake * D2R; brakeR.rotation.y = S.brake * D2R;
    // engine glow and afterburner
    const hot = 0.03 * a.eng + 0.95 * a.ab;
    heatMat.color.setRGB(Math.min(4.0, 0.03 + hot * 4.0), 0.008 + hot * hot * 1.6, 0.003 + hot * hot * 0.4);
    const flick = 0.92 + 0.08 * Math.sin(t * 61) * Math.sin(t * 37);
    flames.forEach((f, i) => {
      f.material.uniforms.uPower.value = a.ab * flick + (i === 0 ? a.eng * 0.12 : 0);
      f.material.uniforms.uTime.value = t;
      f.scale.set(1, 1, (i === 0 ? 3.6 : 6.4) * (0.35 + a.ab * 0.75) * flick);
      f.visible = a.ab > 0.01 || (i === 0 && a.eng > 0.85);
    });
    burn.intensity = a.ab * 42 * flick;
    navL.material.opacity = navR.material.opacity = 0.9;
    const ph = t % 1.2;
    strobe.material.opacity = ph < 0.06 || (ph > 0.18 && ph < 0.24) ? 1 : 0;
  }

  return { root, animate };
}
