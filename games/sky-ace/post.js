// Sky Ace — the picture after the 3D scene: clouds are laid in, then bloom, motion blur from the camera's own
// movement (the jet stays sharp), and a colour grade.
import * as THREE from '/vendor/three.min.js';
import { U } from './sky.js';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function createPost(renderer, volumetric) {
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const main = rt({ depthBuffer: true, samples: 4 }), mix = rt(), cloud = rt(), cloud2 = rt(), b1 = rt(), b2 = rt(), b3 = rt(), b4 = rt();
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false });
  const nf = { value: new THREE.Vector2(0.5, 90000) };
  const LIN = 'uniform vec2 uNF; float lin(float z){ z = z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }\n';
  const lay = pass({ A: { value: main.texture }, D: { value: main.depthTexture }, C: { value: cloud2.texture }, cs: { value: new THREE.Vector2() }, on: { value: 1 }, uNF: nf }, LIN + `uniform sampler2D A, C, D; uniform vec2 cs; uniform float on; varying vec2 vUv;
    void main(){ vec3 c = texture2D(A, vUv).rgb; if (on > .5) { float z = lin(texture2D(D, vUv).r); vec2 g = vUv*cs - .5, i = floor(g), f = g - i; vec4 s = vec4(0.); float w = 1e-5;
      for (int k = 0; k < 4; k++) { vec2 o = vec2(float(k&1), float(k>>1)), u = (i + o + .5)/cs; float q = lin(texture2D(D, u).r), v = mix(1.-f.x, f.x, o.x)*mix(1.-f.y, f.y, o.y) + .02; v /= .03 + abs(q - z)/min(z, q); s += texture2D(C, u)*v; w += v; }
      s /= w; c = c*(1. - s.a) + s.rgb; } gl_FragColor = vec4(min(c, vec3(40.)), 1.); }`);
  // the cloud rays are jittered in a pattern that a 3 × 3 average cancels exactly
  const soften = pass({ C: { value: cloud.texture }, D: { value: main.depthTexture }, cs: { value: new THREE.Vector2() }, uNF: nf }, LIN + `uniform sampler2D C, D; uniform vec2 cs; varying vec2 vUv; void main(){ float z = lin(texture2D(D, vUv).r), w = 0.; vec4 s = vec4(0.); for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 u = vUv + vec2(i, j)/cs; float q = lin(texture2D(D, u).r), k = step(abs(q - z), .25*z) + .001; s += texture2D(C, u)*k; w += k; } gl_FragColor = s/w; }`);
  const bright = pass({ A: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 1 } }, `uniform sampler2D A; uniform vec2 px; uniform float cut; varying vec2 vUv; void main(){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec3 c = min(texture2D(A, vUv + (vec2(float(i&1), float(i>>1)) - .5)*px*2.).rgb, vec3(14.)); if (cut > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.5, 4.0, l); } s += c; } gl_FragColor = vec4(s*.25, 1.); }`);
  const blur = pass({ A: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D A; uniform vec2 d; varying vec2 vUv; void main(){ vec3 s = texture2D(A, vUv).rgb*.227; s += (texture2D(A, vUv + d*1.385).rgb + texture2D(A, vUv - d*1.385).rgb)*.316; s += (texture2D(A, vUv + d*3.231).rgb + texture2D(A, vUv - d*3.231).rgb)*.0703; gl_FragColor = vec4(s, 1.); }`);
  const end = pass({ A: { value: mix.texture }, D: { value: main.depthTexture }, B1: { value: b1.texture }, B2: { value: b3.texture }, uNF: nf, uInvP: { value: new THREE.Matrix4() }, uCamR: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uMove: { value: new THREE.Vector3() }, uBlur: { value: 0 }, uHeat: { value: 0 }, uSun2: { value: new THREE.Vector3() } }, LIN + `uniform sampler2D A, D, B1, B2; uniform mat4 uInvP, uCamR, uPrev; uniform vec3 uMove, uSun2; uniform float uBlur, uHeat; varying vec2 vUv;
    void main(){ float z = texture2D(D, vUv).r, L = lin(z); vec3 c = texture2D(A, vUv).rgb;
      if (uBlur > 0. && L > 60.) {
        vec4 v = uInvP*vec4(vUv*2.-1., min(z, .999999)*2.-1., 1.); v.xyz /= v.w; vec3 rel = mat3(uCamR)*v.xyz; vec4 q = uPrev*vec4(rel + uMove, 1.); vec2 vel = (vUv - (q.xy/q.w*.5+.5))*uBlur; float m = length(vel); vel *= min(1., .05/max(m, 1e-5));
        if (m > .0008) { float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))), w = 1.; for (int i = 0; i < 8; i++) { vec2 u = vUv + vel*((float(i)+j)/8. - .5); float ok = step(60., lin(texture2D(D, u).r)); c += texture2D(A, u).rgb*ok; w += ok; } c /= w; }
      }
      vec3 g1 = texture2D(B1, vUv).rgb, g2 = texture2D(B2, vUv).rgb; c += g1*.20 + g2*.26;
      if (uSun2.z > 0.) { vec2 d = (vUv - uSun2.xy); c += vec3(1., .62, .3)*exp(-dot(d,d)*5.)*.05*uSun2.z; }     // light spilling into the lens
      vec2 e = vUv - .5; c *= 1. - dot(e, e)*.62; gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      vec3 k = gl_FragColor.rgb; float y = dot(k, vec3(.2126,.7152,.0722));                                      // teal shadows, warm lights
      k = mix(vec3(y), k, 1.10); k += vec3(-.010, .004, .014)*(1.-smoothstep(0., .35, y)) + vec3(.022, .006, -.020)*smoothstep(.3, .9, y); k = mix(k, k*k*(3.-2.*k), .38); k *= 1. + uHeat*vec3(.05,.01,-.02);
      gl_FragColor = vec4(max(k, 0.), 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453) - .5)/255.; }`);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), end), S = new THREE.Scene(), cam0 = new THREE.PerspectiveCamera(); quad.frustumCulled = false; S.add(quad);
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(S, cam0); };
  const prevVP = new THREE.Matrix4(), prevPos = new THREE.Vector3(), R = new THREE.Matrix4(), RI = new THREE.Matrix4(), v = new THREE.Vector3(); let fresh = true, w0 = 0, h0 = 0, k0 = 0;
  function size(w, h, k) {
    if (w === w0 && h === h0 && k === k0) return; w0 = w; h0 = h; k0 = k; main.setSize(w, h); mix.setSize(w, h); const c = [Math.ceil(w / k), Math.ceil(h / k)]; cloud.setSize(...c); cloud2.setSize(...c); soften.uniforms.cs.value.set(...c); lay.uniforms.cs.value.set(...c); b1.setSize(w >> 2, h >> 2); b2.setSize(w >> 2, h >> 2); b3.setSize(w >> 4, h >> 4); b4.setSize(w >> 4, h >> 4); fresh = true;
  }
  const q = new THREE.Vector2();
  return {
    cut() { fresh = true; }, reflow() { w0 = 0; },
    // Q: { steps, div } cloud quality; blur 0..1; heat 0..1
    render(scene, cam, dt, { steps = 40, div = 3, blur: amount = 1, heat = 0, sun = null } = {}) {
      renderer.getDrawingBufferSize(q); size(q.x, q.y, div); if (volumetric.mat.defines.STEPS !== steps) { volumetric.mat.defines.STEPS = steps; volumetric.mat.needsUpdate = true; }
      cam.updateMatrixWorld(); nf.value.set(cam.near, cam.far); renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, cam);
      const u = volumetric.mat.uniforms; u.uDepth.value = main.depthTexture; u.uInvP.value.copy(cam.projectionMatrixInverse); u.uCamM.value.copy(cam.matrixWorld); draw(volumetric.mat, cloud); draw(soften, cloud2); draw(lay, mix);
      const B = bright.uniforms; B.A.value = mix.texture; B.px.value.set(1 / w0, 1 / h0); B.cut.value = 1; draw(bright, b1); const bl = (a, b, w, h) => { blur.uniforms.A.value = a.texture; blur.uniforms.d.value.set(1 / w, 0); draw(blur, b); blur.uniforms.A.value = b.texture; blur.uniforms.d.value.set(0, 1 / h); draw(blur, a); };
      bl(b1, b2, w0 >> 2, h0 >> 2); B.A.value = b1.texture; B.px.value.set(8 / w0, 8 / h0); B.cut.value = 0; draw(bright, b3); bl(b3, b4, w0 >> 4, h0 >> 4); bl(b3, b4, (w0 >> 4) / 2, (h0 >> 4) / 2);
      const e = end.uniforms; R.extractRotation(cam.matrixWorld); RI.copy(R).invert(); e.uInvP.value.copy(cam.projectionMatrixInverse); e.uCamR.value.copy(R); e.uMove.value.subVectors(cam.position, prevPos); e.uPrev.value.copy(prevVP);
      e.uBlur.value = fresh || e.uMove.value.length() > 200 ? 0 : amount * Math.min(1.6, 0.0105 / Math.max(0.004, dt)); e.uHeat.value = heat; prevVP.multiplyMatrices(cam.projectionMatrix, RI); prevPos.copy(cam.position); fresh = false;
      v.copy(U.uSunDir.value).multiplyScalar(1000).add(cam.position).project(cam); const vis = v.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(v.x, v.y) - 0.8) * 1.5) : 0; e.uSun2.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, vis);
      draw(end, null);
    },
  };
}
