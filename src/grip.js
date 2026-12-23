// Finding something to hold, and shaping a hand to it. Fingers close until they meet the surface, so the same code
// grips a ledge, a flat wall, a cable or a crate. The finger maths matches the bending in the glove's vertex shader.
import * as THREE from 'three';
import { FING } from './shapes.js'; import { nearest, along } from './strand.js';
const V = (...a) => new THREE.Vector3(...a), hyp = Math.hypot;
const bend = (p, at, a) => { const c = Math.cos(a), s = Math.sin(a), z = p[2] + at, y = p[1]; p[1] = c * y + s * z; p[2] = -s * y + c * z - at; };
const ROT = FING.map(f => [1, -1].map(s => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, f[1] * s, -f[2] * s, 'YXZ'))));
// a point `u` of the way along finger f, on its pad, for a hand of side s curled by k. In the glove's own space.
export function fingerPoint(f, u, k, s, out) {
  const [b, , , L, t] = FING[f], th = f === 4, z = (L[0] + L[1] + L[2]) * u, p = [0, -t * .75, -z]; if (z > L[0] + L[1]) bend(p, L[0] + L[1], k * (th ? .9 : 1.15)); if (z > L[0]) bend(p, L[0], k * (th ? .75 : 1.65)); bend(p, 0, k * (th ? .45 : 1.4));
  return out.set(p[0], p[1], p[2]).applyMatrix4(ROT[f][s > 0 ? 0 : 1]).add(V0.set(b[0] * s, b[1], b[2]));
}
const V0 = V(), W = V();
// close each finger until its pad or knuckle meets something solid
export function conform(mesh, side, solid, lo = [-.12, -.12, -.12, -.12, 0], hi = 1.02) {
  return FING.map((_, f) => { let k = lo[f]; let met = false; for (; k < hi; k += .07) { let hit = false; for (const u of [1, .72, .45]) if (solid(mesh.localToWorld(fingerPoint(f, u, k, side, W)))) { hit = true; break; } if (hit) { met = true; break; } } return met ? Math.max(lo[f], k - .05) : f === 4 ? .3 : .42; });   // a finger that finds nothing just relaxes
}
// The nearest thing worth gripping round a hand. A usable top edge wins over a bare wall.
export function gripAt(city, cables, g, eye, R = .3) {
  const B = city.cb, free = (x, y, z) => { let n = 0; city.query(x - .02, y - .02, z - .02, x + .02, y + .02, z + .02, () => n++); return !n; }; let best = null, bs = R;
  city.query(g.x - R, g.y - R, g.z - R, g.x + R, g.y + R, g.z + R, o => {
    const lo = [B[o], B[o + 1], B[o + 2]], hi = [B[o + 3], B[o + 4], B[o + 5]], p = [g.x, g.y, g.z], c = p.map((v, i) => Math.max(lo[i], Math.min(hi[i], v)));
    { const S = hi.map((v, i) => v - lo[i]), a = S.indexOf(Math.max(...S)), o1 = (a + 1) % 3, o2 = (a + 2) % 3; if (S[a] > .3 && S[o1] < .13 && S[o2] < .13) { const m = lo.map((v, i) => (v + hi[i]) / 2); m[a] = Math.max(lo[a] + .05, Math.min(hi[a] - .05, p[a])); const D = hyp(p[0] - m[0], p[1] - m[1], p[2] - m[2]) - .07; if (D < bs) { const n = V(p[0] - m[0], p[1] - m[1], p[2] - m[2]), dir = V(+(a === 0), +(a === 1), +(a === 2)); if (a !== 1) n.y = Math.max(.15, n.y); if (n.lengthSq() < 1e-5) n.set(0, 1, .2); bs = D; best = { kind: 'bar', p: V(...m), n: n.normalize(), dir, rad: Math.max(S[o1], S[o2]) / 2 }; } return; } }
    // the four upright faces: is there an edge at the top to hook over?
    for (const [i, s] of [[0, -1], [0, 1], [2, -1], [2, 1]]) {
      const f = s > 0 ? hi[i] : lo[i], j = 2 - i, away = (p[i] - f) * s, e = i ? eye.z : eye.x; if (away < (R < .25 ? -.06 : -.24) || away > R || (e - f) * s < -.12 || hi[j] - lo[j] < .12) continue; const top = hi[1], dy = p[1] - top; if (dy < (R < .25 ? -.075 : -.26) || dy > (R < .25 ? .09 : .22) || p[j] < lo[j] - .06 || p[j] > hi[j] + .06) continue;
      const q = c.slice(); q[i] = f; q[1] = top; const at = d => { const v = q.slice(); v[i] += d * s; return v; }, a = at(-.05), b = at(.05); if (!free(a[0], top + .06, a[2]) || !free(b[0], top + .06, b[2]) || !free(b[0], top - .05, b[2])) continue;
      const d = hyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - (R < .25 ? .03 : .16); if (d < bs && (R > .25 || d < .08)) { bs = d; best = { kind: 'ledge', p: V(...q), n: V(i ? 0 : s, 0, i ? s : 0), top }; }
    }
    let n = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d = hyp(...n); if (d < 1e-4) { let m = 1e9, k = 0, s = 1; for (let i = 0; i < 3; i++) for (const [t, w] of [[p[i] - lo[i], -1], [hi[i] - p[i], 1]]) if (t < m) { m = t; k = i; s = w; } n = [0, 0, 0]; n[k] = s; c[k] = s > 0 ? hi[k] : lo[k]; d = m > .3 ? 9 : .001; } else { const k = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))); n = n.map((v, i) => i === k ? Math.sign(v) : 0); }
    if (d < bs) { bs = d; best = { kind: 'flat', p: V(...c), n: V(...n) }; }
  });
  for (const c of cables || []) { if (c.a.b || c.b.b) continue; const N = nearest(c, g), q = V(N.x, N.y, N.z), d = N.d - .12; if (d < bs) { const a = along(c, Math.max(0, N.u - .01)), b = along(c, Math.min(1, N.u + .01)); bs = d; best = { kind: 'bar', c, u: N.u, p: q, n: V(g.x - q.x, Math.max(.2, g.y - q.y), g.z - q.z).normalize(), dir: V(b.x - a.x, b.y - a.y, b.z - a.z).normalize() }; } }
  return best;
}
// Where the palm goes and how it is turned for a grip. `fwd` is which way the player's own fingers point.
const m4 = new THREE.Matrix4(), X = V(), Y = V(), Z = V();
export function seat(k, fwd, side, pos, rot) {
  if (k.kind === 'ledge') { // heel of the hand on the edge, fingers over the top
    Z.copy(k.n); const j = V(-k.n.z, 0, k.n.x), t = Math.max(-.6, Math.min(.6, fwd.dot(j))); Z.addScaledVector(j, -t).normalize(); Y.set(0, 1, 0); pos.copy(k.p).addScaledVector(k.n, -.012); pos.y += .024;
  } else if (k.kind === 'bar') { X.copy(k.dir); if (X.x * side < 0 && Math.abs(X.x) > .3) X.negate(); Y.copy(k.n).addScaledVector(X, -k.n.dot(X)).normalize(); Z.crossVectors(X, Y); if (k.hang ? Z.y > 0 : Z.dot(fwd) > 0) { X.negate(); Z.negate(); } pos.copy(k.p).addScaledVector(Y, .014 + (k.rad || .016)).addScaledVector(Z, .03); }
  else { Y.copy(k.n); Z.copy(fwd).addScaledVector(Y, -fwd.dot(Y)); if (Z.lengthSq() < .06) Z.set(0, 1, 0).addScaledVector(Y, -Y.y); if (Z.lengthSq() < .01) Z.copy(fwd); Z.normalize().negate(); pos.copy(k.p).addScaledVector(Y, .034); }
  X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize(); rot.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
}

// A fist round a strung web. The line slides through it, so where the glove goes is asked afresh each frame, as with a door handle
export class LineGrip {
  constructor(p, id, c, u, o) { this.p = p; this.id = id; this.q = p.hold(id, c, u, o); this.s = 0; }
  hold(id, x, y, z) { const q = this.p.holds?.[this.id]; if (q !== this.q) return false; const P = this.p.pos; q.o.x = x - P.x; q.o.y = y - P.y; q.o.z = z - P.z; return !(q.pull > 1.35); }
  release() { if (this.p.holds?.[this.id] === this.q) this.p.unhold(this.id); }
  grip() { const { c, u, o } = this.q, a = along(c, Math.max(0, u - .004)), b = along(c, Math.min(1, u + .004)), q = along(c, u), L = hyp(b.x - a.x, b.y - a.y, b.z - a.z) || 1, P = this.p.pos, x = P.x + o.x - q.x, y = P.y + o.y - q.y, z = P.z + o.z - q.z; return { p: [q.x, q.y, q.z], dir: [(b.x - a.x) / L, (b.y - a.y) / L, (b.z - a.z) / L], ...this.#way((b.x - a.x) / L, (b.z - a.z) / L) || { hang: false, n: [x * .3, Math.max(.2, y), z * .3] } }; }
  // over your head the wrist hangs below the line and the back of your hand is to you, or outward when the line runs the way you look
  #way(x, z) { const f = this.face, P = this.p; if (!f || !P.hang && P.pos.y + 1.5 > along(this.q.c, this.q.u).y) return null; const l = hyp(x, z); if (l < .2) return null; let nx = -z / l, nz = x / l; if (nx * f.x + nz * f.z < 0) { nx = -nx; nz = -nz; } return { hang: true, n: [nx, 0, nz] }; }
}
