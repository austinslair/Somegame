// The mask as cloth. A coarse net of points shaped like a head, held together by threads: it hangs, folds, slides and crumples.
// Plain numbers, so it runs in Node. mask.js draws it.
import { isLand } from './city.js';
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z) || 1e-9, TAU = Math.PI * 2, ex = (x, s) => Math.exp(-x * x / (s * s));
// ---- the shape of it on a head: height, half width, depth in front, depth behind. Head joint at the origin, facing +z.
const RING = [[.302, 0, 0, 0], [.298, .026, .03, .033], [.284, .053, .061, .069], [.258, .073, .085, .098], [.226, .084, .098, .114], [.192, .087, .1025, .119], [.16, .0855, .102, .115], [.13, .08, .1, .104], [.103, .0725, .098, .09], [.08, .062, .09, .078], [.064, .054, .066, .069], [.045, .0535, .05, .064], [.02, .057, .048, .065], [-.004, .063, .052, .069]];
const AT = [0]; for (let i = 1; i < RING.length; i++) { const a = RING[i - 1], b = RING[i]; AT.push(AT[i - 1] + Math.hypot(a[0] - b[0], (a[1] - b[1]) * .7 + (a[2] - b[2]) * .3)); } for (let i = 0; i < AT.length; i++) AT[i] /= AT[RING.length - 1] || 1; { const L = AT[AT.length - 1]; for (let i = 0; i < AT.length; i++) AT[i] /= L; }
export const EYE = [.0365, .1745];
// v: 0 at the crown to 1 at the hem. u: once round, 0 in the middle of the face.
export function surface(v, u) {
  let i = 0; while (i < AT.length - 2 && AT[i + 1] < v) i++; const t = Math.max(0, Math.min(1, (v - AT[i]) / (AT[i + 1] - AT[i]))), q = k => RING[Math.max(0, Math.min(RING.length - 1, k))], cr = j => { const a = i ? q(i - 1)[j] : j ? -q(1)[j] : q(1)[0], b = q(i)[j], c = q(i + 1)[j], d = q(i + 2)[j]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  const s = Math.sin(u * TAU), c = Math.cos(u * TAU), y = cr(0); let x = Math.max(0, cr(1)) * s, z = c > 0 ? cr(2) * c : cr(3) * c; if (c > 0) { const e = Math.abs(x) - EYE[0];
    z += .017 * ex(x, .0125) * ex(y - .1445, y > .1445 ? .026 : .013) + .0045 * ex(y - .197, .011) * ex(x, .055) - .0085 * ex(e, .019) * ex(y - EYE[1], .013) + .004 * ex(x, .02) * ex(y - .107, .008) + .006 * ex(x, .02) * ex(y - .077, .012) + .004 * ex(Math.abs(x) - .046, .016) * ex(y - .142, .016); }
  return [x, y, z];
}
export const COLS = 18, ROWS = 13, N = 1 + (ROWS - 1) * COLS, at = (r, c) => r <= 0 ? 0 : 1 + (Math.min(r, ROWS - 1) - 1) * COLS + ((c % COLS) + COLS) % COLS;
export const REST = new Float64Array(N * 3); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) REST.set(surface(r / (ROWS - 1), c / COLS), at(r, c) * 3);
const THREADS = [], FAR = []; {
  const add = (a, b, k, slack = 0) => { if (a !== b) THREADS.push([a, b, len3(REST[a * 3] - REST[b * 3], REST[a * 3 + 1] - REST[b * 3 + 1], REST[a * 3 + 2] - REST[b * 3 + 2]), k, slack]); };
  for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) { add(at(r, c), at(r, c + 1), 1); add(at(r - 1, c), at(r, c), 1); if (r > 1) { add(at(r - 1, c), at(r, c + 1), .35); add(at(r - 1, c + 1), at(r, c), .35); add(at(r - 2, c), at(r, c), .05, 1); } if (r > 2) add(at(r, c), at(r, c + 2), .05, 1); }
  // the eye panels are stiffer than the cloth round them
  for (const s of [-1, 1]) { const E = []; for (let i = 1; i < N; i++) if (REST[i * 3 + 2] > .03 && Math.hypot(REST[i * 3] - s * EYE[0], REST[i * 3 + 1] - EYE[1]) < .036) E.push(i); for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) add(E[a], E[b], .8); }
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) if (len3(REST[a * 3] - REST[b * 3], REST[a * 3 + 1] - REST[b * 3 + 1], REST[a * 3 + 2] - REST[b * 3 + 2]) > .05) FAR.push(a, b);
}
const TH = new Float64Array(THREADS.length * 5); THREADS.forEach((t, i) => TH.set(t, i * 5)); const FP = new Uint16Array(FAR), THICK = .014, SKIN = .006;
export class Cloth {
  constructor() { this.p = Float64Array.from(REST); this.o = Float64Array.from(REST); this.pins = []; this.still = 0; this.asleep = false; this.mid = { x: 0, y: 0, z: 0 }; this.h = 1 / 120; }
  // lay it out in its worn shape; f moves a point in place
  shape(f) { const v = [0, 0, 0]; for (let i = 0; i < N * 3; i += 3) { v[0] = REST[i]; v[1] = REST[i + 1]; v[2] = REST[i + 2]; f(v); this.p.set(v, i); this.o.set(v, i); } this.wake(); this.#mid(); }
  wake() { this.still = 0; this.asleep = false; }
  move(x, y, z) { for (let i = 0; i < N * 3; i += 3) { this.p[i] += x; this.p[i + 1] += y; this.p[i + 2] += z; this.o[i] += x; this.o[i + 1] += y; this.o[i + 2] += z; } this.#mid(); }
  // add speed to all of it; `keep` is how much of its own it keeps
  push(x, y, z, keep = 1) { const h = this.h; for (let i = 0; i < N * 3; i += 3) { this.o[i] = this.p[i] - (this.p[i] - this.o[i]) * keep - x * h; this.o[i + 1] = this.p[i + 1] - (this.p[i + 1] - this.o[i + 1]) * keep - y * h; this.o[i + 2] = this.p[i + 2] - (this.p[i + 2] - this.o[i + 2]) * keep - z * h; } this.wake(); }
  // pinch it at a point: the k nearest threads come together there
  pinch(x, y, z, k = 6) { const p = this.p, L = []; for (let i = 0; i < N; i++) L.push([len3(p[i * 3] - x, p[i * 3 + 1] - y, p[i * 3 + 2] - z), i]); L.sort((a, b) => a[0] - b[0]); this.hold(L.slice(0, k).map(q => q[1])); return L[0][0]; }
  hold(ids) { const c = ids[0] * 3; this.pins = ids.map(i => ({ i, x: (REST[i * 3] - REST[c]) * .4, y: (REST[i * 3 + 1] - REST[c + 1]) * .4, z: (REST[i * 3 + 2] - REST[c + 2]) * .4 })); this.t = 0; this.wake(); }
  // a second hand takes hold as well, and lets go again
  pinch2(x, y, z, k = 6) { const A = this.pins.map(q => ({ ...q })), t = this.t, d = this.pinch(x, y, z, k), B = this.pins.map(q => ({ ...q, two: true })), a = A[0].i * 3, b = B[0].i * 3; this.pins = [...A.filter(q => !B.some(e => e.i === q.i)), ...B]; this.t = t; this.t2 = 0; this.reach = len3(REST[a] - REST[b], REST[a + 1] - REST[b + 1], REST[a + 2] - REST[b + 2]) * 1.35 + .05; return d; }
  drop1(second) { this.pins = this.pins.filter(q => !!q.two !== second).map(q => ({ ...q, two: false })); this.t = 1; this.wake(); }
  free() { this.pins = []; this.wake(); }
  near(x, y, z) { let d = 9; const p = this.p; for (let i = 0; i < N * 3; i += 3) d = Math.min(d, len3(p[i] - x, p[i + 1] - y, p[i + 2] - z)); return d; }
  // hand: where the pinch is. balls: things that push it, {x,y,z,r}. wind: the air going by.
  step(dt, { city = null, hand = null, hand2 = null, balls = [], wind = null, ground = true } = {}) {
    if (this.asleep) { for (const b of balls) if (len3(b.x - this.mid.x, b.y - this.mid.y, b.z - this.mid.z) < b.r + .22) { this.wake(); break; } if (this.asleep) return false; }
    dt = Math.min(dt, .034); const p = this.p, o = this.o; let sp = 0; for (let i = 0; i < N * 3; i += 9) sp = Math.max(sp, len3(p[i] - o[i], p[i + 1] - o[i + 1], p[i + 2] - o[i + 2])); sp /= this.h;
    const n = Math.max(1, Math.min(7, Math.max(Math.ceil(dt * 115), Math.ceil(sp * dt / .07)))), h = dt / n, ratio = Math.min(2, h / this.h), D = Math.exp(-h * 1.5) * ratio, g = 11 * h * h; this.h = h; let moved = 0;
    const box = []; if (city) { const m = this.mid, R = .32 + sp * dt; city.query(m.x - R, m.y - R, m.z - R, m.x + R, m.y + R, m.z + R, q => { for (let k = 0; k < 6; k++) box.push(city.cb[q + k]); }); }
    this.t = (this.t || 0) + dt; const pull = hand ? 1 - Math.exp(-(this.t > .3 ? 400 : 14) * h) : 0; this.t2 = (this.t2 || 0) + dt; const pull2 = 1 - Math.exp(-(this.t2 > .3 ? 400 : 14) * h); (this.was ||= new Float64Array(N * 3)).set(p);
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < N * 3; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; let vx = (x - o[i]) * D, vy = (y - o[i + 1]) * D, vz = (z - o[i + 2]) * D; if (wind) { vx += wind.x * h * h; vy += wind.y * h * h; vz += wind.z * h * h; } o[i] = x; o[i + 1] = y; o[i + 2] = z; p[i] = x + vx; p[i + 1] = y + vy - g; p[i + 2] = z + vz; }
      if (s === n - 1) for (let k = 0; k < FP.length; k += 2) { const a = FP[k] * 3, b = FP[k + 1] * 3, x = p[b] - p[a]; if (x > THICK || x < -THICK) continue; const y = p[b + 1] - p[a + 1]; if (y > THICK || y < -THICK) continue; const z = p[b + 2] - p[a + 2], q = x * x + y * y + z * z; if (q >= THICK * THICK) continue; const d = Math.sqrt(q) || 1e-6, e = (THICK - d) / d * .3, X = x * e, Y = y * e, Z = z * e; p[a] -= X; p[a + 1] -= Y; p[a + 2] -= Z; p[b] += X; p[b + 1] += Y; p[b + 2] += Z; o[a] -= X * .8; o[a + 1] -= Y * .8; o[a + 2] -= Z * .8; o[b] += X * .8; o[b + 1] += Y * .8; o[b + 2] += Z * .8; }
      for (let it = 0; it < 5; it++) {
        for (let k = 0; k < TH.length; k += 5) { const a = TH[k] * 3, b = TH[k + 1] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (TH[k + 4] && d > TH[k + 2]) continue; const e = (d - TH[k + 2]) / d * .5 * (d < TH[k + 2] && TH[k + 3] < .5 ? TH[k + 3] * .5 : TH[k + 3]); p[a] += x * e; p[a + 1] += y * e; p[a + 2] += z * e; p[b] -= x * e; p[b + 1] -= y * e; p[b + 2] -= z * e; }
        if (hand) for (const q of this.pins) { const i = q.i * 3, H = q.two && hand2 || hand, w = q.two ? pull2 : pull; p[i] += (H.x + q.x - p[i]) * w; p[i + 1] += (H.y + q.y - p[i + 1]) * w; p[i + 2] += (H.z + q.z - p[i + 2]) * w; }
      }
      for (let i = 0; i < N * 3; i += 3) {
        for (const b of balls) { const x = p[i] - b.x, y = p[i + 1] - b.y, z = p[i + 2] - b.z, d = x * x + y * y + z * z; if (d < b.r * b.r) { const l = Math.sqrt(d) || 1e-6, e = (b.r - l) / l; p[i] += x * e; p[i + 1] += y * e; p[i + 2] += z * e; o[i] += (p[i] - o[i]) * .3; o[i + 1] += (p[i + 1] - o[i + 1]) * .3; o[i + 2] += (p[i + 2] - o[i + 2]) * .3; } }
        for (let k = 0; k < box.length; k += 6) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < box[k] - SKIN || x > box[k + 3] + SKIN || y < box[k + 1] - SKIN || y > box[k + 4] + SKIN || z < box[k + 2] - SKIN || z > box[k + 5] + SKIN) continue;
          // leave by the side it came in from, or the nearest one
          let best = 9, j = 4; const P = [x, y, z], O = [o[i], o[i + 1], o[i + 2]]; for (let a = 0; a < 3; a++) { let lo = P[a] - box[k + a] + SKIN, hi = box[k + 3 + a] + SKIN - P[a]; if (O[a] <= box[k + a] - SKIN * .5) lo -= 1; if (O[a] >= box[k + 3 + a] + SKIN * .5) hi -= 1; if (lo < best) { best = lo; j = a; } if (hi < best) { best = hi; j = a + 3; } }
          const a = j % 3; p[i + a] = j < 3 ? box[k + a] - SKIN : box[k + 3 + a] + SKIN; this.#rub(i, a); }
        if (ground && p[i + 1] < SKIN && p[i + 1] > -1.5 && isLand(p[i], p[i + 2])) { p[i + 1] = SKIN; this.#rub(i, 1); }
      }
    }
    for (let i = 0; i < N * 3; i += 3) moved = Math.max(moved, len3(p[i] - this.was[i], p[i + 1] - this.was[i + 1], p[i + 2] - this.was[i + 2]) / dt); this.#mid(); this.still = moved < .06 ? this.still + dt : 0; this.life = (this.life || 0) + dt; if (this.still > .4 && !hand) { this.asleep = true; o.set(p); } return true;
  }
  // cloth on a surface: no bounce, and it soon stops sliding
  #rub(i, a) { const p = this.p, o = this.o; for (let k = 0; k < 3; k++) if (k !== a) o[i + k] += (p[i + k] - o[i + k]) * .28; else o[i + k] = p[i + k]; }
  #mid() { let x = 0, y = 0, z = 0; const p = this.p; for (let i = 0; i < N * 3; i += 3) { x += p[i]; y += p[i + 1]; z += p[i + 2]; } this.mid.x = x / N; this.mid.y = y / N; this.mid.z = z / N; }
}
