// Air Strings — everything you see over the camera picture: strings that blur as they swing, golden hands, petals and sparks,
// an evening palace for when the room is hidden, and Pip, who came over from Loud Bird to listen.
import * as THREE from '/vendor/three.min.js';
import { Bird } from '/games/loud-bird/bird.js';
import { COATS } from '/games/loud-bird/config.js';
import { label } from './config.js';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), C = c => new THREE.Color(c), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const PRE = { blending: 5, blendEquation: 100, blendSrc: 201, blendDst: 205, transparent: true, depthTest: false, depthWrite: false };   // colours arrive already multiplied, so one pass can both cover and glow
const PAD = 74;
const STRING = {
  v: `varying vec2 vP; uniform vec2 uA, uB; uniform float uPad; void main(){ vec2 d = uB - uA; float L = max(length(d), 1.); vec2 t = d/L, n = vec2(-t.y, t.x); vP = vec2(position.x*(L + 2.*uPad) - uPad, position.y*2.*uPad - uPad); gl_Position = projectionMatrix * vec4(uA + t*vP.x + n*vP.y, 0., 1.); }`,
  f: `precision highp float; varying vec2 vP; uniform vec2 uA, uB; uniform float uTime, uAmp, uPos, uLit, uPad, uAge, uSeed, uDim, uDir, uSince; uniform vec2 uGrab; uniform vec3 uCol, uHot;
  float shape(float u, float s){ float r = sin(3.14159*u)*cos(s) * .82; r += sin(6.28318*u)*cos(2.*s + .4) * .30*cos(3.14159*uPos); r += sin(9.42478*u)*cos(3.*s + 1.1) * .17*(1. - 2.*abs(uPos - .5)); r += sin(15.708*u)*cos(5.*s) * .07; return r; }
  void main(){
    float L = max(length(uB - uA), 1.), x = vP.x, y = vP.y, u = clamp(x/L, 0., 1.), over = max(-x, x - L);
    float grow = clamp(uAge*3.2, 0., 1.); float bow = 0.; if (uGrab.x > 0.) bow = uGrab.y * (u < uGrab.x ? u/uGrab.x : (1. - u)/(1. - uGrab.x));
    float line = 0., glow = 0., A = uAmp; const int N = 9; float ph = uTime*37. + uSeed;
    for (int i = 0; i < N; i++) { float q = float(i)/float(N)*6.28318 + ph*.21, d = y - bow - A*shape(u, q); float w = 1.05 + .55*uLit; line += exp(-d*d/(w*w)); glow += 1./(1. + d*d/42.); }
    line /= mix(float(N), 3.2, clamp(A*.5, 0., 1.)); glow /= float(N);
    float cap = over > 0. ? exp(-over*over/18.) : 1.; float mid = smoothstep(0., .04, u)*smoothstep(1., .96, u);
    // a bright bead runs along the string from where it was plucked
    float run = 0.; if (uSince < .5) { float r = uSince*1700./L; run = exp(-pow((abs(u - uPos) - r)*L/34., 2.)) * (1. - uSince*2.); }
    float pulse = uLit*(.65 + .35*sin(uTime*6.)), e = clamp(A/11., 0., 1.2);
    vec3 metal = mix(uCol, vec3(1., .95, .84), .72);
    vec3 col = metal*line*(.92 + 1.1*pulse + run*1.4 + e*.5) + uCol*glow*(.16 + .75*pulse + .75*e + run*1.5)*mid + uHot*glow*glow*(e*.55 + pulse*.5)*mid;
    float a = clamp(line*.9 + glow*(.10 + .16*pulse)*mid, 0., 1.);
    col *= cap*grow*uDim; a *= cap*grow*uDim;
    // a little brass peg with a red stone at each end
    vec2 p = vec2(x < L*.5 ? x : x - L, y); float r = length(p); if (r < 15.) { float disc = smoothstep(8.6, 7.6, r), rim = smoothstep(8.6, 7.6, r) - smoothstep(6.2, 5.2, r), gem = smoothstep(4.4, 3.4, r); vec2 n = p/8.; float li = .62 + .5*dot(n, normalize(vec2(-.5, .8))); vec3 brass = mix(vec3(.45, .24, .05), vec3(1., .82, .42), clamp(li, 0., 1.)); vec3 b = mix(brass*(.75 + .5*rim), mix(vec3(.55, .02, .10), vec3(1., .42, .40), clamp(li*1.2 - .2, 0., 1.)), gem); b += vec3(1.) * smoothstep(2., .6, length(p - vec2(-1.4, 1.5))) * .8; col = mix(col, b*min(1., uDim + .35), disc*grow); a = mix(a, 1., disc*grow); float sh = smoothstep(14., 7., r)*(1. - disc)*.35*grow; a += sh*(1. - a); }
    gl_FragColor = vec4(col, clamp(a, 0., 1.));
  }`,
};
// one instanced quad for all the small things: 0 soft light, 1 petal, 2 ring, 3 bar (finger bones), 4 star, 5 jewel dot
const INK = {
  v: `attribute vec4 iP, iC; attribute vec4 iK; varying vec2 vQ; varying vec4 vC; varying float vK, vR; void main(){ vQ = position.xy*2.; vC = iC; vK = iK.x; vR = iP.z/max(iP.w, .001); float c = cos(iK.y), s = sin(iK.y); vec2 q = position.xy*2.*iP.zw; gl_Position = projectionMatrix * vec4(iP.xy + vec2(q.x*c - q.y*s, q.x*s + q.y*c), 0., 1.); }`,
  f: `precision highp float; varying vec2 vQ; varying vec4 vC; varying float vK, vR; void main(){ float r = length(vQ), a = 0.; vec3 c = vC.rgb; float k = floor(vK + .5), solid = 0.;
    if (k < .5) { a = pow(max(0., 1. - r), 2.2); }
    else if (k < 1.5) { vec2 q = vQ; float w = .62*(1. - q.y*q.y*.75)*(1. - .35*q.y); float e = abs(q.x)/max(w, .001); a = smoothstep(1., .86, max(e, abs(q.y)*1.02)); solid = 1.; c *= .72 + .4*(1. - e) + .18*q.y; }
    else if (k < 2.5) { a = smoothstep(.13, 0., abs(r - .86)) + .25*smoothstep(.45, 0., abs(r - .8)); }
    else if (k < 3.5) { vec2 q = vec2(max(abs(vQ.x)*vR - vR + 1., 0.), vQ.y); float d = length(q); a = smoothstep(1., .1, d); a *= .5 + .5*a; }
    else if (k < 4.5) { vec2 q = abs(vQ); a = pow(max(0., 1. - r), 3.) + .9*smoothstep(.09, 0., q.x*q.y*3. + max(q.x, q.y)*.05)*pow(max(0., 1. - r), 1.4); }
    else { a = smoothstep(1., .82, r); solid = 1.; c = mix(c*.55, c*1.25, smoothstep(1., .1, length(vQ - vec2(-.25, .3)))); c += .7*smoothstep(.35, .05, length(vQ - vec2(-.3, .35))); }
    a *= vC.a; gl_FragColor = vec4(c*a, mix(a*.12, a, solid)); }`,
};
const SKY = {
  v: `varying vec2 vU; void main(){ vU = position.xy + .5; gl_Position = vec4(position.xy*2., .999, 1.); }`,
  f: `precision highp float; varying vec2 vU; uniform vec2 uRes; uniform float uTime, uBeat; float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } float fbm(vec2 p){ return n(p)*.5 + n(p*2.1 + 7.)*.27 + n(p*4.3 + 3.)*.14 + n(p*8.7)*.07; }
  // a pointed many-lobed arch: 1 inside the opening
  float arch(vec2 p, float w, float hh){ float y = p.y, x = abs(p.x); float open = step(y, hh) * step(x, w); if (y > hh) { float k = (y - hh)/(w*1.15); float r = w*sqrt(max(0., 1. - k*k)) * (1. - .10*k); r -= w*.055*abs(sin(k*9.4)); open = k < 1. ? smoothstep(-.002, .002, r - x) : 0.; } return open; }
  float dome(vec2 p, float r){ float y = p.y/r, x = abs(p.x)/r; float w = y < 0. ? 0. : y < 1.25 ? sqrt(max(0., 1. - pow((y - .35)/.9, 2.)))*1.04 : 0.; float spire = step(1.2, y)*step(y, 1.75)*step(x, .05*(1.8 - y)*2.); return max(step(x, w)*step(0., y), spire); }
  vec3 heaven(vec2 p){ vec3 c = mix(vec3(1., .50, .27), vec3(.68, .20, .38), smoothstep(-.02, .22, p.y)); c = mix(c, vec3(.24, .09, .33), smoothstep(.14, .52, p.y)); c = mix(c, vec3(.055, .035, .16), smoothstep(.42, 1.05, p.y)); float cl = fbm(vec2(p.x*2.2 + uTime*.006, p.y*7.)); c = mix(c, vec3(1., .58, .42), smoothstep(.5, .85, cl)*smoothstep(.55, .08, p.y)*.6); vec2 m = p - vec2(.095, .47); float d = length(m); c += vec3(1., .86, .66)*(.035/(d*d*9. + .06)); c = mix(c, vec3(1., .95, .84)*(.93 + .1*fbm(m*28.)), smoothstep(.071, .068, d)); vec2 g = p*62.; float s = h(floor(g)); c += step(.965, s)*smoothstep(.35, .0, length(fract(g) - .5))*smoothstep(.25, .6, p.y)*(.5 + .5*sin(uTime*(1. + s*3.) + s*90.))*step(.09, d); return c; }
  void main(){ float as = uRes.x/uRes.y; float k = as > 1. ? 1.25 : 1.; vec2 p = vec2((vU.x - .5)*as, vU.y - .30)*k; vec3 c; float wy = -.015;
    vec2 q = p; float refl = 0.; if (p.y < wy) { refl = 1.; float dep = wy - p.y; q.y = wy + dep*1.25; q.x += (n(vec2(p.x*9., dep*70./(dep*3. + .25) - uTime*.7)) - .5)*.05*(dep*3. + .15); }
    c = heaven(q); vec3 sil = mix(vec3(.30, .09, .24), vec3(.13, .05, .17), smoothstep(0., .25, q.y));
    float b = 0.; for (int i = 0; i < 5; i++) { float f = float(i) - 2.; vec2 o = q - vec2(f*.155, abs(f) < .5 ? .125 : abs(f) < 1.5 ? .085 : .055); b = max(b, dome(o, abs(f) < .5 ? .062 : .034)); } b = max(b, step(q.y, .06 + .067*step(abs(q.x), .085) + .028*step(abs(q.x), .205))*step(abs(q.x), .37)); b = max(b, step(abs(abs(q.x) - .40), .013)*step(q.y, .2)); b = max(b, dome(q - vec2(sign(q.x)*.40, .2), .022)); b = max(b, step(q.y, .03 + .02*fbm(vec2(q.x*9., 1.))*step(.36, abs(q.x)))); c = mix(c, sil, b);
    vec2 w = vec2(mod(q.x + .02, .04) - .02, mod(q.y - .008, .036) - .018); float win = b*step(abs(w.x), .0065)*step(abs(w.y), .010)*step(abs(q.x), .36)*step(.012, q.y)*step(q.y, .115); float on = step(.35, h(floor(vec2((q.x + .02)/.04, (q.y - .008)/.036)))); c += win*on*vec3(1., .62, .22)*(1. + .25*sin(uTime*2. + q.x*90.) + uBeat*.8);
    if (refl > .5) { float dep = wy - p.y; c = mix(c*vec3(.72, .66, .85), vec3(.10, .05, .17), clamp(dep*1.6, 0., .7)); c += vec3(1., .72, .45)*pow(n(vec2(p.x*30., dep*160. - uTime*1.4)), 9.)*.8*exp(-abs(p.x - .095)*9.);
      for (int i = 0; i < 9; i++) { float f = float(i), dd = .05 + .038*f; vec2 lp = vec2(sin(f*2.4 + .7)*(.16 + .05*f)*max(as, .6)*1.1 + .012*sin(uTime*.35 + f), wy - dd + .002*sin(uTime*1.1 + f*2.)); float sc = .35 + dd*2.4; vec2 o = (p - lp)/sc; float bowl = step(length(o*vec2(1., 1.7) - vec2(0., -.006)), .022)*step(o.y, .002); c = mix(c, vec3(.42, .15, .07), bowl); float fl = exp(-pow(length((o - vec2(0., .016))*vec2(2.1, 1.))/.013, 2.)); float fk = .85 + .15*sin(uTime*11. + f*5.) + uBeat*.5; c += vec3(1., .74, .32)*fl*2.*fk + vec3(1., .42, .12)*.0011/(dot(o, o) + .0016)*fk*.75; vec2 r2 = (p - lp + vec2(0., .03*sc)); c += vec3(1., .5, .16)*exp(-pow(r2.x/(.012*sc), 2.) - pow((r2.y)/(.035*sc), 2.))*.32*fk; } }
    // the window we look through
    vec2 a = vec2((vU.x - .5)*as, vU.y); float hw = as*.5 - min(.022, as*.03), hh = as > 1. ? .52 : .985 - hw*1.15; float wa = as > 1. ? 1. : arch(a, hw, hh); float edge = as > 1. ? 1. : arch(a, hw - .011, hh); vec3 stone = mix(vec3(.17, .07, .15), vec3(.09, .035, .11), vU.y); vec2 tl = a*34.; float lace = smoothstep(.36, .30, length(fract(tl + vec2(.5*mod(floor(tl.y), 2.), 0.)) - .5)); stone *= 1. - .35*lace; c = mix(c, vec3(.95, .62, .24)*(.6 + .3*uBeat), (wa - edge)); c = mix(c, stone, 1. - wa);
    c *= 1. - .35*pow(length(vU - .5)*1.25, 3.); c += (h(vU*uRes + fract(uTime)) - .5)*.012; gl_FragColor = vec4(pow(max(c, 0.), vec3(.92)), 1.); }`,
};
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]], CAP = 700;

export class Stage {
  constructor(canvas) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10); this.back = new THREE.Scene(); this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: SKY.v, fragmentShader: SKY.f, uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uBeat: { value: 0 } }, depthTest: false, depthWrite: false })); this.sky.frustumCulled = false; this.back.add(this.sky);
    this.pool = []; this.quad = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0); this.view = new Map(); this.p = []; this.colors = ['#ff7a1f', '#ffb52e', '#ffe27a'].map(C); this.beat = 0; this.t = 0; this.tags = new Map();
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); for (const n of ['iP', 'iC', 'iK']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } this.ink = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: INK.v, fragmentShader: INK.f, side: THREE.DoubleSide, ...PRE })); this.ink.frustumCulled = false; this.ink.renderOrder = 5; this.scene.add(this.ink); this.n = 0;
    // Pip, in a small world of his own
    const V = (x, y, z) => new THREE.Vector3(x, y, z); this.light = { uSun: { value: V(-0.45, 0.6, 0.66).normalize() }, uSunCol: { value: C('#ffcf96').multiplyScalar(1.6) }, uSky: { value: C('#b9a2e0').multiplyScalar(0.95) }, uGround: { value: C('#8a4a52').multiplyScalar(0.7) } }; this.pipScene = new THREE.Scene(); this.pipCam = new THREE.PerspectiveCamera(26, 1, 0.1, 30); this.bird = new Bird(this.light); this.bird.coat(COATS[0]); this.pipScene.add(this.bird.root, new THREE.HemisphereLight('#d9c6ff', '#7a4038', 1.7)); const s = new THREE.DirectionalLight('#ffd7a0', 2.4); s.position.set(-2, 3, 3); this.pipScene.add(s);
    const cush = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18), new THREE.MeshStandardMaterial({ color: '#b3164f', roughness: 0.75 })), band = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.03, 10, 48), new THREE.MeshStandardMaterial({ color: '#ffbe3d', roughness: 0.35, metalness: 0.3 })); cush.scale.set(0.68, 0.15, 0.6); cush.position.y = -0.13; band.scale.set(1, 0.88, 1); band.rotation.x = Math.PI / 2; band.position.y = -0.13; this.pipScene.add(cush, band); this.pipCam.position.set(0, 0.95, 5.2); this.pipCam.lookAt(0, 0.5, 0); this.sing = 0; this.pipLook = 0; this.pip = true;
  }
  size(W, H, dpr) { this.W = W; this.H = H; this.dpr = dpr; this.R.setPixelRatio(dpr); this.R.setSize(W, H, false); const c = this.cam; c.left = 0; c.right = W; c.top = 0; c.bottom = H; c.updateProjectionMatrix(); this.sky.material.uniforms.uRes.value.set(W * dpr, H * dpr); }
  paint(light) { this.colors = light.c.map(C); this.view.forEach(v => { v.m = -1; }); }
  tint(m) { const k = cl((m - 50) / 32), a = this.colors; return k < 0.5 ? a[0].clone().lerp(a[1], k * 2) : a[1].clone().lerp(a[2], k * 2 - 1); }
  tag(text) { if (!this.tags.has(text)) { const c = document.createElement('canvas'); c.width = 192; c.height = 96; const g = c.getContext('2d'); g.font = '900 54px ui-rounded, "SF Pro Rounded", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = 'rgba(38,12,42,.72)'; g.strokeText(text, 96, 50); g.fillStyle = '#fff6e2'; g.fillText(text, 96, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; this.tags.set(text, new THREE.SpriteMaterial({ map: t, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); } return this.tags.get(text); }
  strings(harp, t, names) {
    const live = new Set(); for (const q of harp.s) {
      live.add(q.id); let v = this.view.get(q.id); if (!v) { v = this.pool.pop() || this.fresh(); v.m = -1; this.view.set(q.id, v); this.scene.add(v.o, v.tag); }
      const u = v.o.material.uniforms, L = Math.hypot(q.bx - q.ax, q.by - q.ay); if (v.m !== q.midi) { v.m = q.midi; const c = this.tint(q.midi); u.uCol.value.copy(c); u.uHot.value.copy(c).lerp(C('#ffffff'), 0.4); v.tag.material = this.tag(label(q.midi)); u.uSeed.value = q.id * 1.7; }
      const sw = harp.swing(q, t), wide = cl(L * 0.045, 7, 15); u.uA.value.set(q.ax, q.ay); u.uB.value.set(q.bx, q.by); u.uTime.value = t; u.uAmp.value = q.grab ? sw * 3 : sw * wide * Math.min(1, (t - q.at) * 22 + 0.35); u.uPos.value = q.pos; v.lit = ease(v.lit, q.lit, 14, 0.016); u.uLit.value = v.lit; u.uAge.value = t - q.born; u.uSince.value = t - q.at; v.dim = ease(v.dim, q.dim ?? 1, 10, 0.016); u.uDim.value = v.dim; u.uDir.value = q.dir || 1; u.uGrab.value.set(q.grab ? cl(q.grab.u, 0.05, 0.95) : 0, q.grab ? q.grab.v : 0); u.uPad.value = q.grab ? Math.max(PAD, Math.abs(q.grab.v) + 30) : PAD;
      const tall = Math.abs(q.by - q.ay) > Math.abs(q.bx - q.ax); v.tag.visible = names && t - q.born > 0.1; const s = 23; v.tag.scale.set(s * 2, s, 1); if (tall) v.tag.position.set(q.by > q.ay ? q.bx : q.ax, Math.max(q.ay, q.by) + 24, 1); else { const lx = q.ax < q.bx ? [q.ax, q.ay] : [q.bx, q.by]; v.tag.position.set(Math.max(20, lx[0] - 4), lx[1] + 23, 1); } v.tag.material.opacity = 1;
    }
    for (const [id, v] of this.view) if (!live.has(id)) { this.scene.remove(v.o, v.tag); this.pool.push(v); this.view.delete(id); }
  }
  fresh() { const o = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({ vertexShader: STRING.v, fragmentShader: STRING.f, side: THREE.DoubleSide, ...PRE, uniforms: { uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uGrab: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAmp: { value: 0 }, uPos: { value: 0.4 }, uLit: { value: 0 }, uPad: { value: PAD }, uAge: { value: 0 }, uSeed: { value: 0 }, uDim: { value: 1 }, uDir: { value: 1 }, uSince: { value: 99 }, uCol: { value: C('#fff') }, uHot: { value: C('#fff') } } })); o.frustumCulled = false; const tag = new THREE.Sprite(this.tag('Sa')); tag.renderOrder = 4; return { o, tag, lit: 0, dim: 1, m: -1 }; }
  draw(kind, x, y, w, h, rot, c, a) { if (this.n >= CAP || a <= 0.003) return; const i = this.n++ * 4, g = this.ink.geometry.attributes, P = g.iP.array, K = g.iK.array, D = g.iC.array; P[i] = x; P[i + 1] = y; P[i + 2] = w; P[i + 3] = h; K[i] = kind; K[i + 1] = rot; D[i] = c.r; D[i + 1] = c.g; D[i + 2] = c.b; D[i + 3] = a; }
  add(o) { if (this.p.length < 420) this.p.push({ kind: 0, x: 0, y: 0, vx: 0, vy: 0, s: 6, life: 1, t: 0, rot: 0, vr: 0, g: 0, drag: 0.5, a: 1, grow: 0, c: GOLD, ...o }); }
  // what a plucked string throws into the air
  burst(q, vel, pos, dir = 1) {
    const x = q.ax + (q.bx - q.ax) * pos, y = q.ay + (q.by - q.ay) * pos, L = Math.hypot(q.bx - q.ax, q.by - q.ay) || 1, nx = -(q.by - q.ay) / L * dir, ny = (q.bx - q.ax) / L * dir, c = this.tint(q.midi), hot = c.clone().lerp(C('#fff'), 0.55); this.beat = Math.max(this.beat, vel); this.sing = Math.max(this.sing, 0.35 + vel * 0.6); this.pipLook = (x / this.W - 0.5) * 1.6; if (vel > 0.55) this.bird.bump(vel * 1.6);
    const n = Math.round(6 + vel * 16); for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 2.4, sp = (60 + Math.random() * 260) * (0.4 + vel), cs = Math.cos(a), sn = Math.sin(a); this.add({ kind: Math.random() < 0.25 ? 4 : 0, x, y, vx: (nx * cs - ny * sn) * sp, vy: (nx * sn + ny * cs) * sp, s: 3 + Math.random() * 6 * (0.5 + vel), life: 0.4 + Math.random() * 0.8, drag: 2.4, g: 60, c: hot, a: 1 }); }
    this.add({ kind: 2, x, y, s: 10, grow: 130 * (0.5 + vel), life: 0.55, c, a: 0.75 }); for (let i = 0, m = Math.round(vel * 3.4); i < m; i++) this.petal(x + (Math.random() - 0.5) * L * 0.4, y, nx, ny, vel);
  }
  petal(x, y, nx = 0, ny = -1, v = 0.5) { this.add({ kind: 1, x, y, vx: nx * 60 * v + (Math.random() - 0.5) * 90, vy: ny * 60 * v - 40 - Math.random() * 60, s: 5 + Math.random() * 4.5, life: 2.6 + Math.random() * 1.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 5, g: 95, drag: 1.5, c: PETALS[Math.floor(Math.random() * PETALS.length)], a: 0.95 }); }
  shower(n = 60) { for (let i = 0; i < n; i++) this.add({ kind: Math.random() < 0.72 ? 1 : 4, x: Math.random() * this.W, y: -20 - Math.random() * this.H * 0.6, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 60, s: 6 + Math.random() * 6, life: 5 + Math.random() * 2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4, g: 26, drag: 0.4, c: PETALS[Math.floor(Math.random() * PETALS.length)], a: 0.95 }); }
  hand(h, lead) {
    const S = h.size, dx = cl(h.vx * lead, -30, 30), dy = cl(h.vy * lead, -30, 30), P = h.p, k = cl(S / 90, 0.6, 1.7), fade = cl((this.t - h.seen) * 5 + 0.2, 0.2, 1); for (const [a, b] of BONES) { const A = P[a], B = P[b], x = (A[0] + B[0]) / 2 + dx, y = (A[1] + B[1]) / 2 + dy, L = Math.hypot(A[0] - B[0], A[1] - B[1]); this.draw(3, x, y, L / 2 + 2 * k, 2.6 * k, Math.atan2(B[1] - A[1], B[0] - A[0]), GOLD, 0.62 * fade); }
    for (let i = 0; i < 21; i++) this.draw(5, P[i][0] + dx, P[i][1] + dy, 3.3 * k, 3.3 * k, 0, i % 4 === 0 && i ? RUBY : BRASS, 0.95 * fade); const x = P[8][0] + dx, y = P[8][1] + dy; if (h.pinch) { const px = h.px + dx, py = h.py + dy, z = 1 + 0.12 * Math.sin(this.t * 16); this.draw(0, px, py, 34 * k * z, 34 * k * z, 0, HOT, 0.85); this.draw(4, px, py, 22 * k * z, 22 * k * z, this.t * 1.5, WHITE, 0.95); } else { this.draw(0, x, y, 25 * k, 25 * k, 0, GOLD, 0.7 * fade); this.draw(2, x, y, 9 * k, 9 * k, 0, WHITE, 0.7 * fade); }
  }
  // o: { room (camera picture is showing), hands, lead, names, cues, mood, idle }
  frame(dt, t, harp, o) {
    this.t = t; this.n = 0; this.beat = ease(this.beat, 0, 3.4, dt); this.strings(harp, t, o.names);
    if (!o.room && this.p.length < 70 && Math.random() < dt * 5) this.add({ kind: 0, x: Math.random() * this.W, y: this.H * (0.35 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 16, vy: -5 - Math.random() * 12, s: 2.6 + Math.random() * 3, life: 5, drag: 0, c: FLY, a: 0.8, glow: true });
    for (const c of o.cues || []) { const q = c.q, x = (q.ax + q.bx) / 2, y = (q.ay + q.by) / 2, col = this.tint(q.midi); this.draw(2, x, y, 15 + 74 * c.k, 15 + 74 * c.k, 0, c.k < 0.16 ? WHITE : col, cl(1.25 - c.k) * 0.95); if (c.k < 0.5) this.draw(0, x, y, 30, 30, 0, col, (0.5 - c.k) * 1.4); }
    for (const p of this.p) { p.t += dt; const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; if (p.kind === 1) p.vx += Math.sin(p.t * 3.1 + p.rot) * 46 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.s += p.grow * dt; const k = p.t / p.life, a = p.glow ? Math.sin(k * 3.14) * (0.6 + 0.4 * Math.sin(p.t * 4 + p.x)) : cl((1 - k) * (p.kind === 1 ? 3 : 1.6)); this.draw(p.kind, p.x, p.y, p.s * (p.kind === 1 ? Math.abs(Math.cos(p.t * 2.3 + p.rot)) * 0.75 + 0.25 : 1), p.s, p.rot, p.c, a * p.a); } this.p = this.p.filter(p => p.t < p.life && p.y < this.H + 40);
    for (const h of o.hands || []) { h.seen ??= t; this.hand(h, o.lead || 0); } const g = this.ink.geometry; g.instanceCount = this.n; for (const n of ['iP', 'iC', 'iK']) { g.attributes[n].clearUpdateRanges(); g.attributes[n].addUpdateRange(0, this.n * 4); g.attributes[n].needsUpdate = true; }
    const R = this.R; R.setViewport(0, 0, this.W, this.H); R.clear(); this.sky.visible = !o.room; if (!o.room) { const u = this.sky.material.uniforms; u.uTime.value = t; u.uBeat.value = this.beat; R.render(this.back, this.cam); }
    this.sing = ease(this.sing, 0, 2.1, dt); this.pipLook = ease(this.pipLook, 0, 0.7, dt); const b = this.bird; b.look.set(cl(this.pipLook, -0.8, 0.8) + Math.sin(t * 0.6) * 0.15, o.idle ? 0.1 : 0.45); b.root.rotation.z = Math.sin(t * 2.1) * 0.05 * (0.4 + this.sing * 2); b.root.position.y = 0; b.update(dt, t, { v: this.sing * 0.72, speed: 0, air: false, vy: 0, flap: false, mood: o.mood || '', yaw: cl(this.pipLook * 0.5, -0.5, 0.5) + 0.1 });
    if (o.pip) { const s = Math.round(o.pip.s), x = Math.round(o.pip.x - s / 2), y = Math.round(this.H - o.pip.y); R.setViewport(x, y, s, s); R.setScissor(x, y, s, s); R.setScissorTest(true); R.clearDepth(); R.render(this.pipScene, this.pipCam); R.setScissorTest(false); R.setViewport(0, 0, this.W, this.H); }
    R.render(this.scene, this.cam);
  }
}
const GOLD = C('#ffc45a'), BRASS = C('#ffd58a'), RUBY = C('#ff4d5a'), HOT = C('#ffb03a'), WHITE = C('#fffaf0'), FLY = C('#e8ff8a'), PETALS = ['#ff8a1f', '#ffb21e', '#ff6a2b', '#ffd23f', '#f2487a'].map(C);
