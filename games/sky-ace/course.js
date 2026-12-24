// Sky Ace — Ring Run: a line of rings laid through the valleys, flown against the clock.
import * as THREE from '/vendor/three.min.js';
import { groundAt } from './land.js';

const RADIUS = 45;            // m, inside of a ring
const D2R = Math.PI / 180;

export function createCourse(count = 20) {
  const group = new THREE.Group();
  const geo = new THREE.TorusGeometry(RADIUS + 2.2, 2.2, 10, 48);
  const mats = {
    next: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.9, 0.2), transparent: true, opacity: 0.95 }),
    after: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.55, 0.15), transparent: true, opacity: 0.55 }),
    later: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.45, 0.2), transparent: true, opacity: 0.22 }),
  };
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.8, 0.2), transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  beacon.geometry.translate(0, -0.5, 0);
  group.add(beacon);
  let rings = [], next = 0;

  // Lay the course from a start pose: each ring 1.4–2.2 km on, choosing the lowest way through
  // the land ahead, high enough that a straight line between rings clears the ground.
  function build(start, headingDeg, seed = 7) {
    for (const r of rings) group.remove(r.mesh);
    rings = []; next = 0;
    let s = seed;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let x = start.x, z = start.z, y = start.y, hd = headingDeg;
    for (let i = 0; i < count; i++) {
      const dist = i === 0 ? 2200 : 1500 + rnd() * 800;
      let best = null;
      for (let c = 0; c < 7; c++) {
        const h = hd + (c - 3) * (i === 0 ? 4 : 12) + (rnd() - 0.5) * 6;
        const nx = x + Math.sin(h * D2R) * dist, nz = z - Math.cos(h * D2R) * dist;
        let peak = 0;
        for (let k = 1; k <= 8; k++) peak = Math.max(peak, groundAt(x + (nx - x) * k / 8, z + (nz - z) * k / 8));
        const score = peak + Math.abs(h - hd) * 2;
        if (!best || score < best.score) best = { h, nx, nz, peak, score };
      }
      hd = best.h;
      const floor = best.peak + 110 + rnd() * 120;
      const ny = Math.max(floor, Math.min(y + dist * 0.22, Math.max(y - dist * 0.09, floor)));   // follow the land: climb when it rises, ease down when it falls
      const pos = new THREE.Vector3(best.nx, ny, best.nz);
      const dir = new THREE.Vector3(best.nx - x, ny - y, best.nz - z).normalize();
      const mesh = new THREE.Mesh(geo, mats.later);
      mesh.position.copy(pos);
      mesh.lookAt(pos.clone().add(dir));
      group.add(mesh);
      rings.push({ pos, dir, mesh, hit: null });
      x = best.nx; z = best.nz; y = ny;
    }
    paint();
    return rings;
  }

  function paint() {
    rings.forEach((r, i) => {
      r.mesh.visible = r.hit === null && i >= next;
      r.mesh.material = i === next ? mats.next : i === next + 1 ? mats.after : mats.later;
    });
    const r = rings[next];
    beacon.visible = !!r;
    if (r) { beacon.position.copy(r.pos).y -= RADIUS + 4; beacon.scale.set(1, Math.max(1, r.pos.y - RADIUS - groundAt(r.pos.x, r.pos.z)), 1); }
  }

  // Called each step with where the jet was and is. Returns 'hit', 'miss' or null.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), cross = new THREE.Vector3();
  function check(prev, cur) {
    const r = rings[next];
    if (!r) return null;
    a.subVectors(prev, r.pos); b.subVectors(cur, r.pos);
    const da = a.dot(r.dir), db = b.dot(r.dir);
    if (!(da < 0 && db >= 0)) return null;           // not through the ring's plane this step
    const t = da / (da - db);
    cross.lerpVectors(prev, cur, t);
    const off = cross.distanceTo(r.pos);
    if (off > RADIUS * 12) return null;              // crossed the plane far away: not an attempt, come back for it
    r.hit = off <= RADIUS + 1.5;
    next++;
    paint();
    return r.hit ? 'hit' : 'miss';
  }

  return {
    group, build, check,
    get next() { return rings[next] || null; },
    get index() { return next; },
    get count() { return rings.length; },
    get done() { return next >= rings.length; },
    get length() { let L = 0; for (let i = 1; i < rings.length; i++) L += rings[i].pos.distanceTo(rings[i - 1].pos); return L; },
    pulse(t) { mats.next.opacity = 0.75 + 0.25 * Math.sin(t * 6); },
    RADIUS,
  };
}
