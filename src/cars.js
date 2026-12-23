// Everyday vehicles. The body is one curved skin: a cross-section swept from bumper to bumper, cut away over the wheels, with a separate
// glasshouse on top. Slots: 0 paint, 1 glass, 2 rubber and trim, 3 headlight, 4 tail light,
// 5 bright metal, 6 roof sign, 7 lamp housing, 8 number plate, 9 chrome, 10 indicator, 11 cut lines. Front faces +z.
import * as THREE from 'three';
import { merge, M, mat, END } from './shading.js';
import { letters } from './signs.js';
import { loft } from './shapes.js';
export const PLATE = [.41, .6];   // how high the plates sit, front and back
const lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const curve = (p, z) => { if (z <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (z <= p[i][0]) { const a = p[i - 1], b = p[i]; return lerp(a[1], b[1], ss(a[0], b[0], z) * .5 + (z - a[0]) / (b[0] - a[0]) * .5); } return p[p.length - 1][1]; };
const SPEC = {
  sedan: { L: 2.32, W: .91, wz: 1.4, wf: 1.42, r: .335, deck: [[-2.32, .85], [-2.22, .945], [-1.6, .985], [.9, .955], [1.65, .905], [2.06, .845], [2.24, .785], [2.32, .69]], cab: { z0: -1.72, z1: 1.06, w: .8, roof: [[-1.72, .97], [-1.32, 1.18], [-.85, 1.395], [-.35, 1.45], [.1, 1.43], [.42, 1.31], [.78, 1.12], [1.06, .95]], glassF: .2, glassR: -.92, posts: [-.38], side: [-1.28, .84] }, light: .665, tail: .755, grille: [.44, .19, .55] },
  suv: { L: 2.36, W: .96, wz: 1.42, wf: 1.46, r: .385, deck: [[-2.36, 1.04], [-2.27, 1.11], [-1.8, 1.12], [1.05, 1.09], [1.75, 1.065], [2.12, 1.0], [2.28, .93], [2.36, .81]], cab: { z0: -2.26, z1: 1.2, w: .85, roof: [[-2.26, 1.1], [-2.12, 1.36], [-1.92, 1.64], [-1.5, 1.72], [0, 1.735], [.32, 1.67], [.76, 1.38], [1.2, 1.08]], glassF: .24, glassR: -2, posts: [-.42, -1.32], side: [-2.02, .98] }, light: .83, tail: .87, grille: [.47, .27, .69], tall: true },
  van: { L: 2.8, W: 1, wz: 1.75, wf: 1.8, r: .375, deck: [[-2.8, 2.1], [-2.72, 2.42], [-2.5, 2.5], [.7, 2.5], [1.1, 2.42], [1.45, 2.02], [1.95, 1.42], [2.15, 1.24], [2.55, 1.13], [2.72, 1.04], [2.8, .9]], van: true, light: .87, tail: 1.05, grille: [.5, .24, .7] },
};
// The same car seen from down the street: right outline, right colours, a twentieth of the detail
function farGeo(c) {
  const v = [], G = [[], []], quad = (k, a, b, d, e) => G[k].push(...a, ...b, ...d, ...a, ...d, ...e), out = [];
  const strip = (P, w, base, bw, top, glass) => { for (let i = 0; i < P.length - 1; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; if (z1 - z0 < .01) continue; quad(top(z0, z1), [-w, y0, z0], [-w, y1, z1], [w, y1, z1], [w, y0, z0]); for (const s of [-1, 1]) { const a = [s * bw, base, z0], b = [s * bw, base, z1], d = [s * w, y1, z1], e = [s * w, y0, z0]; s > 0 ? quad(glass, a, e, d, b) : quad(glass, a, b, d, e); } } };
  strip(c.deck, c.W * .97, .27, c.W * .95, () => 0, 0); const F = c.deck.at(-1), B = c.deck[0], w = c.W * .96;
  quad(0, [-w, .27, F[0]], [w, .27, F[0]], [w, F[1], F[0]], [-w, F[1], F[0]]); quad(0, [w, .27, B[0]], [-w, .27, B[0]], [-w, B[1], B[0]], [w, B[1], B[0]]);
  if (c.cab) strip(c.cab.roof, c.cab.w * .8, c.tall ? 1.08 : .95, c.cab.w * 1.03, (a, b) => (a + b) / 2 > c.cab.glassF || (a + b) / 2 < c.cab.glassR ? 1 : 0, 1);
  G.forEach((q, s) => { if (!q.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); out.push({ g, s }); }); void v;
  const X = (x, y, z, a, b, d, s, ...r) => out.push({ g: new THREE.BoxGeometry(a, b, d), m: M(x, y, z, ...r), s }); if (c.van) { X(0, 1.78, 1.72, 1.72, .8, .04, 1, -.72); for (const s of [-1, 1]) X(s * .985, 1.68, 1.12, .05, .55, .7, 1); }
  for (const s of [-1, 1]) { for (const z of [c.wf, -c.wz]) out.push({ g: new THREE.CylinderGeometry(c.r, c.r, .24, 9), m: M(s * (c.W - .1), c.r, z, 0, 0, Math.PI / 2), s: 2 }); X(s * c.W * .68, c.light, c.L - .05, .34, .13, .14, 3); X(s * c.W * .72, c.tail, -c.L + .04, .3, .14, .12, 4); }
  return merge(out);
}
export function carGeo(kind, lite = false) {
  if (lite === 2) return farGeo(SPEC[kind === 'taxi' ? 'sedan' : kind]);
  const taxi = kind === 'taxi', c = SPEC[taxi ? 'sedan' : kind], { L, W, r } = c, p = [], R = r + .065, B = (x, y, z, a, b, d, s, ...q) => p.push({ g: new THREE.BoxGeometry(a, b, d), m: M(x, y, z, ...q), s });
  const deck = z => curve(c.deck, z), plan = z => { const a = Math.abs(z) / L, f = z > 0 ? .2 : .13; return W * (1 - f * ss(.72, 1.02, a) ** 1.4 - .012 * a); }, belt = c.van ? 1.32 : .7 * deck(0);
  // half width at a height: tucked at the sill, fullest just under the shoulder, drawn in above it
  const side = (y, z) => { const w = plan(z), t = deck(z), f = (y - .24) / Math.max(.2, Math.min(t, c.van ? 1.25 : t) - .24); return c.van && y > 1.25 ? w * (1 - .075 * (y - 1.25)) : w * (.955 + .05 * Math.sin(Math.min(1.15, Math.max(0, f)) * 2.2) - .03 * ss(.8, 1.15, f)); };
  const sill = z => { let y = .23; for (const q of [c.wf, -c.wz]) { const d = Math.abs(z - q); if (d < R) y = Math.max(y, r + Math.sqrt(R * R - d * d)); } return y; };
  // ---- skin: columns run from one sill over the bonnet to the other
  const zs = new Set([-L, L, -L + .02, L - .02, -L + .08, L - .08, -L + .2, L - .2]); for (const q of [c.wf, -c.wz]) for (let k = 0, n = lite ? 6 : 12; k <= n; k++) zs.add(q - Math.cos(k / n * Math.PI) * (R + 1e-4)); for (const [z] of c.deck) zs.add(z); for (let z = -L + .4; z < L - .3; z += lite ? .6 : .28) zs.add(z);
  const Z = [...zs].sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > .012), nS = lite ? 4 : 7, nC = lite ? 2 : 4, nD = lite ? 2 : 4, cr = c.van ? .1 : .085, col = nS + nC + nD, N = col * 2 - 1, v = [];
  for (const z of Z) { const e = ss(L - .1, L, Math.abs(z)), t = deck(z) - e * .05, b = sill(z), half = []; for (let i = 0; i < nS; i++) { const y = lerp(b, t - cr, i / (nS - 1)); half.push([side(y, z) * (1 - e * .06), y]); } const w0 = half[nS - 1][0]; for (let i = 1; i <= nC; i++) { const a = i / nC * Math.PI / 2; half.push([w0 - cr * 1.15 * (1 - Math.cos(a)), t - cr + Math.sin(a) * cr]); } const w1 = half[half.length - 1][0]; for (let i = 1; i <= nD; i++) half.push([w1 * (1 - i / nD), t + .035 * (1 - (1 - i / nD) ** 2)]); for (const [x, y] of half) v.push(-x, y, z); for (const [x, y] of half.slice(0, -1).reverse()) v.push(x, y, z); }
  const split = (v, N, rows, slot, capped) => { const ix = [], K = []; for (let i = 0; i < rows - 1; i++) for (let k = 0; k < N - 1; k++) { const a = i * N + k, b = a + 1, k0 = slot(i, k); if (k0 < 0) continue; ix.push(a, a + N, b, b, a + N, b + N); K.push(k0, k0); } if (capped) for (const i of [0, rows - 1]) { let m = [0, 0, 0]; for (let k = 0; k < N; k++) for (let q = 0; q < 3; q++) m[q] += v[(i * N + k) * 3 + q] / N; const o = v.length / 3; for (let k = 0; k < N; k++) v.push(v[(i * N + k) * 3], v[(i * N + k) * 3 + 1], v[(i * N + k) * 3 + 2]); v.push(...m); for (let k = 0; k < N; k++) { const a = o + k, b = o + (k + 1) % N; i ? ix.push(a, o + N, b) : ix.push(a, b, o + N); K.push(0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const q = g.toNonIndexed(), P = q.attributes.position.array, S = q.attributes.normal.array; for (const s of new Set(K)) { const a = [], b = []; K.forEach((k, t) => { if (k === s) for (let e = t * 9; e < t * 9 + 9; e++) { a.push(P[e]); b.push(S[e]); } }); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(b, 3)); p.push({ g: o, s }); } };
  split(v, N, Z.length, (i, k) => { const m = (Z[i] + Z[i + 1]) / 2, j = Math.min(k, N - 2 - k); if (c.van && m > 1.12 && m < 1.98 && j >= nS + nC - 1) return 1; return j === 0 && !lite && Math.abs(m) < c.wz - R ? 2 : 0; }, true);
  // a patch that follows the body side: windows, door gaps, trim
  const patch = (s, z0, z1, y0, y1, k, o = .004, n = 3) => { const a = [], nj = k === 11 ? 8 : 2; for (let i = 0; i <= n; i++) for (let j = 0; j <= nj; j++) { const z = lerp(z0, z1, i / n), y = lerp(typeof y0 === 'function' ? y0(z) : y0, typeof y1 === 'function' ? y1(z) : y1, j / nj); a.push(s * (side(y, z) + o), y, z); } const ix = []; for (let i = 0; i < n; i++) for (let j = 0; j < nj; j++) { const w = nj + 1, q = i * w + j; s > 0 ? ix.push(q, q + 1, q + w, q + 1, q + w + 1, q + w) : ix.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); g.computeVertexNormals(); p.push({ g, s: k }); };
  // ---- glasshouse
  if (c.cab) {
    const q = c.cab, H = z => curve(q.roof, z), low = z => deck(z) - .02, zz = new Set([q.z0, q.z1, q.glassF, q.glassR]); for (const [z] of q.roof) zz.add(z); for (const s of q.posts) zz.add(s - .045).add(s + .045); zz.add(q.side[0]).add(q.side[1]); for (let z = q.z0 + .2; z < q.z1 - .1; z += lite ? .7 : .2) zz.add(z);
    const G = [...zz].sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > .02), a = lite ? 2 : 4, e = lite ? 2 : 4, d = lite ? 2 : 4, NN = (a + 1 + e + d) * 2 - 1, w = [];
    for (const z of G) { const t = H(z), b = Math.min(low(z), t - .004), h = t - b, rr = Math.min(.1, h * .45), hw = q.w * (1 - .1 * ss(.55, 1.05, Math.abs(z - (q.z0 + q.z1) / 2) / ((q.z1 - q.z0) / 2))), X = y => hw - (y - b) * .3, half = [[X(b), b], [X(b), b + Math.min(.03, h * .2)]]; for (let i = 1; i < a; i++) { const y = lerp(half[1][1], t - rr, i / (a - 1)); half.push([X(y), y]); } const w0 = half[half.length - 1][0]; for (let i = 1; i <= e; i++) { const u = i / e * Math.PI / 2; half.push([w0 - rr * 1.1 * (1 - Math.cos(u)), t - rr + Math.sin(u) * rr]); } const w1 = half[half.length - 1][0]; for (let i = 1; i <= d; i++) half.push([w1 * (1 - i / d), t + .02 * Math.min(1, h * 3) * (1 - (1 - i / d) ** 2)]); while (half.length < (NN + 1) / 2) half.splice(1, 0, [...half[1]]); for (const [x, y] of half) w.push(-x, y, z); for (const [x, y] of half.slice(0, -1).reverse()) w.push(x, y, z); }
    const cc = (NN - 1) / 2; split(w, NN, G.length, (i, k) => { const m = (G[i] + G[i + 1]) / 2, j = Math.min(k, NN - 2 - k); if (j >= cc - d) return m > q.glassF || m < q.glassR ? 1 : 0; if (j >= cc - d - e) return 0; if (j === 0) return 2; if (q.posts.some(s => Math.abs(m - s) < .05)) return 2; return m > q.side[0] && m < q.side[1] ? 1 : 0; }, false);
    if (c.tall && !lite) for (const s of [-1, 1]) p.push({ g: new THREE.CapsuleGeometry(.016, 1.7, 3, 7), m: M(s * .66, 1.75, -.75, Math.PI / 2), s: 5 });
  } else for (const s of [-1, 1]) { patch(s, .5, 1.62, 1.4, z => Math.min(2.12, deck(z) - .2), 1, .005, 5); if (!lite) { patch(s, -2.6, .36, 1.62, 1.66, 2); patch(s, -.92, -.9, .5, 2.3, 2); patch(s, .42, .44, .45, 2.3, 2); } }
  // ---- under and inside
  B(0, r + .12, 0, W * 2 - .5, .42, L * 2 - .36, 2); if (!lite) for (const s of [-1, 1]) for (const q of [c.wf, -c.wz]) p.push({ g: new THREE.TorusGeometry(R + .004, c.tall ? .026 : .011, 5, 18, Math.PI), m: M(s * (side(r + .2, q) - .006), r, q, 0, Math.PI / 2), s: c.tall ? 2 : 0 });
  for (const s of [-1, 1]) {
    if (!lite) { const d = c.van ? [1.68] : c.tall ? [.98, c.cab.posts[0], c.cab.posts[1]] : [.86, c.cab.posts[0], -1.18]; for (const z of d) patch(s, z - .006, z + .006, Math.max(.3, sill(z) + .02), z => deck(z) - .1, 11, .006, 1); if (!c.van) { patch(s, -c.wz + R + .03, c.wf - R - .03, .31, .33, 2, .003, 4); patch(s, -c.wz - .2, c.wf + .2, z => deck(z) * .77, z => deck(z) * .77 + .008, 2, .002, 8); }
      for (const z of c.van ? [.62, -.8] : [c.cab.posts[0] + .16, c.cab.posts[c.cab.posts.length - 1] - (c.tall ? -.16 : .6)]) { const y = c.van ? 1.22 : deck(z) - .17; p.push({ g: new THREE.CapsuleGeometry(.013, .13, 3, 8), m: M(s * (side(y, z) + .014), y, z, Math.PI / 2), s: c.tall || c.van ? 2 : 5 }); } }
    // mirrors
    { const z = c.van ? 1.72 : .84, y = c.van ? 1.52 : deck(z) + .09, x = c.van ? side(1.4, z) : W - .03; p.push({ g: new THREE.SphereGeometry(1, lite ? 7 : 14, lite ? 5 : 10), m: M(s * (x + .1), y, z, 0, 0, 0, .1, c.van ? .15 : .07, .06), s: 0 }); if (!lite) p.push({ g: new THREE.CylinderGeometry(1, 1, .01, 14), m: M(s * (x + .1), y, z - .056, Math.PI / 2, 0, 0, .082, 1, c.van ? .13 : .054), s: 5 }); B(s * (x + .01), y - .04, z, .1, .025, .05, 2); }
    // wheels: rounded tyre, dished rim, five split spokes
    for (const z of [c.wf, -c.wz]) {
      const X = W - .015, w = .21, tn = lite ? 16 : 30, tyre = new THREE.LatheGeometry((lite ? [[.62, 0], [.94, 0], [1, .035], [1, .175], [.94, .21], [.62, .21]] : [[.62, .004], [.8, -.004], [.93, .004], [.985, .022], [1, .05], [1, .16], [.985, .188], [.93, .206], [.8, .214], [.62, .206]]).map(([a, b]) => new THREE.Vector2(a * r, b)), tn); p.push({ g: tyre, m: M(s * X, r, z, 0, 0, s * Math.PI / 2), s: 2 });
      const rim = new THREE.LatheGeometry([[.655, 0], [.64, -.012], [.6, -.004], [.585, .05]].map(([a, b]) => new THREE.Vector2(a * r, b)), tn); p.push({ g: rim, m: M(s * X, r, z, 0, 0, s * Math.PI / 2), s: 5 }, { g: new THREE.CylinderGeometry(r * .6, r * .6, .01, tn), m: M(s * (X - .06), r, z, 0, 0, Math.PI / 2), s: 2 }, { g: new THREE.CylinderGeometry(r * .15, r * .17, .03, 12), m: M(s * (X - .008), r, z, 0, 0, -s * Math.PI / 2), s: 5 }); void w;
      for (let k = 0; k < 5; k++) for (const e of lite ? [0] : [-.13, .13]) { const a = k * 1.2566 + e + .3; p.push({ g: new THREE.BoxGeometry(.02, r * .5, lite ? .06 : .03), m: M(s * (X - .016), r + Math.cos(a) * r * .36, z + Math.sin(a) * r * .36, a), s: 5 }); }
    }
  }
  // ---- face and tail. Every lamp, grille and plate is a panel laid on the body, so it follows the curve of the nose round the corner.
  const top = z => deck(z) - ss(L - .1, L, Math.abs(z)) * .05, wide = (y, z) => side(y, z) * (1 - .06 * ss(L - .1, L, Math.abs(z)));
  const skin = (x, y, f) => { let a = L - .95, b = L; const inn = z => Math.abs(x) <= wide(y, f * z) - .002 && y <= top(f * z) - .012; if (inn(b)) return b; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; inn(m) ? a = m : b = m; } return a; };
  // at(u, v) gives x and y; `o` lifts it off the paint
  const lay = (f, k, o, nu, nv, at) => { if (lite) { nu = Math.max(1, Math.ceil(nu / 2)); nv = Math.max(1, Math.ceil(nv / 2)); } const a = [], ix = [], q = (x, y) => skin(x, y, f); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y] = at(i / nu, j / nv), z = q(x, y), h = .012, gx = Math.max(-2, Math.min(2, (q(x + h, y) - q(x - h, y)) / (2 * h))), gy = Math.max(-2, Math.min(2, (q(x, y + h) - q(x, y - h)) / (2 * h))), n = Math.hypot(gx, gy, 1); a.push(x - gx / n * o, y - gy / n * o, f * (z + o / n)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = i * (nv + 1) + j, B1 = A + nv + 1; f > 0 ? ix.push(A, B1, A + 1, A + 1, B1, B1 + 1) : ix.push(A, A + 1, B1, A + 1, B1 + 1, B1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); g.computeVertexNormals(); const N1 = g.attributes.normal; if (N1.getZ(0) * f < 0) for (let i = 0; i < N1.count; i++) N1.setXYZ(i, -N1.getX(i), -N1.getY(i), -N1.getZ(i)); p.push({ g, s: k }); };
  const quad = (f, k, o, x0, x1, y0, y1, nu = 6, nv = 2) => lay(f, k, o, nu, nv, (u, v) => { const x = lerp(x0, x1, u); return [x, lerp(typeof y0 === 'function' ? y0(x, u) : y0, typeof y1 === 'function' ? y1(x, u) : y1, v)]; }), disc = (f, k, o, x, y, r0, r1, n = 14) => lay(f, k, o, lite ? 16 : n, 1, (u, v) => { const t = -u * Math.PI * 2 * f, q = lerp(r0, r1, v); return [x + Math.cos(t) * q, y + Math.sin(t) * q]; });
  const E = plan(L - .02), y0 = c.light, hh = c.van ? .12 : c.tall ? .088 : .062;
  for (const s of [-1, 1]) {
    // headlamp: a dark glass housing, slimmer at the inside, with a bright brow, two projectors and an amber corner
    const xa = c.grille[0] + .035, xb = E + (c.van ? .02 : .055), lo = (x, u) => y0 - hh + .045 * (1 - u) * (c.van ? .2 : 1), hi = (x, u) => y0 + hh * (.55 + .45 * Math.min(1, u * 1.6)), X = u => s * lerp(xa, xb, u), pan = (k, o, ua, ub, va, vb, nu, nv) => lay(1, k, o, nu, nv, (u, v) => { const w = lerp(ua, ub, s > 0 ? u : 1 - u), a = lo(0, w), b = hi(0, w); return [X(w), lerp(a, b, lerp(va, vb, v))]; });
    pan(7, .007, 0, 1, 0, 1, 12, 4); pan(3, .014, .03, .97, .82, .96, 12, 1); if (!lite) { pan(3, .014, .9, .97, .2, .82, 1, 4); pan(10, .013, .06, .5, .06, .15, 6, 1); } else pan(10, .013, .8, .95, .1, .3, 2, 1);
    for (const w of lite ? [.5] : [.33, .64]) { const x = Math.abs(X(w)), y = (lo(0, w) + hi(0, w)) / 2 - .008, q = hh * (c.van ? .5 : .56); disc(1, 9, .012, s * x, y, q * .74, q); disc(1, 3, .011, s * x, y, 0, q * .76); }
    // bumper corner: a vent with a fog lamp in it
    const cx = E - .2; lay(1, 2, .006, 5, 3, (u, v) => { const w = s > 0 ? u : 1 - u; return [s * lerp(cx - .09 + .05 * v, cx + .16, w), lerp(.33, .33 + (c.tall || c.van ? .13 : .1), v)]; }); if (!lite) { disc(1, 9, .012, s * cx, .385, .026, .036, 12); disc(1, 3, .011, s * cx, .385, 0, .028, 12); }
    // tail lamp: a red lens with a lit bar along the top, a dark lower edge, and a white reversing lamp
    const T = c.tail, th = c.van ? .26 : c.tall ? .12 : .07, tw = plan(-L + .02), ta = c.van ? tw - .19 : .46, tb = tw + (c.van ? .015 : .06), Y = (w, v) => T + th * (v * 2 - 1) * (c.van ? 1 : .72 + .28 * w), tp = (k, o, ua, ub, va, vb, nu, nv) => lay(-1, k, o, nu, nv, (u, v) => { const w = lerp(ua, ub, s < 0 ? 1 - u : u); return [s * lerp(ta, tb, w), Y(w, lerp(va, vb, v))]; });
    tp(7, .006, 0, 1, 0, 1, 10, 4); tp(4, .013, .04, .96, .62, .92, 10, 1); if (!lite) { tp(4, .012, .38, .96, .12, .52, 7, 1); tp(8.5, .012, .06, .33, .14, .5, 3, 1); } quad(-1, 4, .008, s > 0 ? tw - .34 : -(tw - .12), s > 0 ? tw - .12 : -(tw - .34), .4, .425, 3, 1);
    if (!lite) p.push({ g: new THREE.CylinderGeometry(.034, .036, .1, 14, 1, true), m: M(s * .52, .27, -L - .005, Math.PI / 2), s: 9 }, { g: new THREE.CylinderGeometry(.03, .03, .01, 14), m: M(s * .52, .27, -L + .01, Math.PI / 2), s: 2 });
    // bonnet creases and shut lines, a wiper
    if (!lite) { const bz = c.van ? 2.12 : c.cab.z1 - .02, w = z => plan(z) * .74, st = []; for (let i = 0; i <= 8; i++) { const z = lerp(bz, L - .13, i / 8); st.push([z, w(z)]); } const v = [], ix = []; st.forEach(([z, x], i) => { const h = deck(z) + .035 * (1 - (x / (plan(z) - .1)) ** 2) + .003; v.push(s * (x - .004), h, z, s * (x + .004), h, z); if (i) { const q = i * 2; s > 0 ? ix.push(q - 2, q, q - 1, q - 1, q, q + 1) : ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); p.push({ g, s: 11 });
      if (c.cab) { const q = c.cab, za = q.z1 - .06, zb = q.z1 - .3, H = z => curve(q.roof, z) + .028; const A = new THREE.Vector3(s > 0 ? .05 : -.62, H(za), za), Bv = new THREE.Vector3(s > 0 ? .58 : -.12, H(zb) + .004, zb); p.push({ g: new THREE.TubeGeometry(new THREE.LineCurve3(A, Bv), 1, .009, 5), s: 2 }); } }
  }
  // grille: a dark mesh in a bright frame, bars across it and a round badge
  { const [gw, gh, gy] = c.grille, a = gy - gh / 2, b = gy + gh / 2, W1 = y => lerp(gw * .86, gw, (y - a) / gh); lay(1, 2, .005, 8, 3, (u, v) => { const y = lerp(a, b, v); return [lerp(-W1(y), W1(y), u), y]; }); const n = lite ? 3 : c.tall ? 6 : 5; for (let k = 1; k <= n; k++) { const y = lerp(a, b, k / (n + 1)), w = W1(y) - .02; quad(1, 5, .012, -w, w, y - .006, y + .006, 8, 1); }
    quad(1, 9, .014, -gw - .008, gw + .008, b - .012, b + .008, 8, 1); if (!lite) { quad(1, 9, .013, -W1(a), W1(a), a - .008, a + .006, 8, 1); for (const s of [-1, 1]) lay(1, 9, .013, 1, 4, (u, v) => { const y = lerp(a, b, v); return [s * W1(y) + (u - .5) * .016, y]; }); disc(1, 2, .017, 0, gy + .01, 0, .05, 20); disc(1, 9, .019, 0, gy + .01, .04, .056, 20); disc(1, 9, .019, 0, gy + .01, 0, .02, 12); }
    // lower intake, lip, and the plates
    lay(1, 2, .006, 8, 2, (u, v) => { const w = lerp(.5, .42, v); return [lerp(-w, w, u), lerp(.265, a - .055, v)]; }); if (!lite) for (const y of [.3]) quad(1, 7, .011, -.47, .47, y - .005, y + .005, 8, 1); quad(1, 2, .014, -E + .1, E - .1, .228, .262, 12, 1); lay(1, 8, .024, 1, 1, (u, v) => [lerp(-.16, .16, u), lerp(PLATE[0] - .08, PLATE[0] + .08, v)]); if (!lite) quad(1, 11, .0045, -E + .16, E - .16, b + .024, b + .031, 12, 1);
    quad(-1, 2, .008, -E + .12, E - .12, .235, .345, 12, 2); lay(-1, 8, .024, 1, 1, (u, v) => [lerp(-.16, .16, u), lerp(PLATE[1] - .08, PLATE[1] + .08, v)]); if (!lite) { quad(-1, 11, .004, -E + .14, E - .14, .475, .482, 12, 1); if (!c.van) { quad(-1, 9, .014, -.24, .24, PLATE[1] + .1, PLATE[1] + .116, 4, 1); if (!c.tall) quad(-1, 4, .01, -.45, .45, c.tail + .03, c.tail + .042, 8, 1); } else { quad(-1, 11, .004, -.006, .006, .48, 2.3, 1, 8); for (const y of [.9, 1.3]) quad(-1, 5, .02, .03, .16, y, y + .03, 2, 1); } } }
  if (c.van) for (const s of [-1, 1]) lay(-1, 1, .006, 4, 4, (u, v) => [s * .42 + lerp(-.3, .3, u), lerp(1.52, 2.1, v)]);
  if (taxi) { p.push({ g: loft([[0, 1.45, -.12, .3, .05, .6], [0, 1.53, -.12, .32, .08, .6], [0, 1.6, -.12, .3, .06, .6]], { seg: 16 }), s: 6 }); if (!lite) for (const s of [-1, 1]) for (let k = 0; k < 16; k++) patch(s, -1.3 + k * .13, -1.17 + k * .13, .7 + (k % 2) * .045, .745 + (k % 2) * .045, 2, .004, 1); }
  return merge(p);
}

// ---- how a car is lit. Everything that draws one shares this: call carSlot() in the vertex shader with the paint and whether its lamps are on.
export const CAR_V = `varying vec3 vN,vP,vC,vO;varying vec2 vF;flat varying float vK,vI;
  void carSlot(float s,vec3 paint,vec3 q,vec2 f,float on,float stop,float id){vO=q;vF=f;vK=s;vI=id;
    vC=s<.5?paint:s<1.5?vec3(.02,.026,.03):s<2.5?vec3(.014,.0145,.015):s<3.5?mix(vec3(.62,.63,.62),vec3(1.,.9,.74),on):s<4.5?mix(vec3(.24,.012,.01),vec3(.9,.04,.015)*stop,on):s<5.5?vec3(.33,.34,.35):s<6.5?vec3(1.,.8,.4):s<7.5?vec3(.012,.013,.016):s<8.2?vec3(.8):s<8.7?vec3(.55):s<9.5?vec3(.62,.63,.64):s<10.5?vec3(.6,.2,.02):paint*.12+.003;
    vK+=on>.5?100.:0.;}`;
export const CAR_F = END => `varying vec3 vN,vP,vC,vO;varying vec2 vF;flat varying float vK,vI;uniform sampler2D uText;
  // through the glass: two rows of seats, a dash and a wheel, and daylight out of the far side
  float slab(vec3 o,vec3 iv,vec3 c,vec3 h){vec3 a=(c-h-o)*iv,b=(c+h-o)*iv,l=min(a,b),u=max(a,b);float n=max(max(l.x,l.y),l.z),f=min(min(u.x,u.y),u.z);return n<f&&f>0.?max(n,0.):1e3;}
  vec3 cabin(vec3 o,vec3 d,vec3 wd){bool van=o.z>1.05;float z1=van?.9:-.3,y=van?1.35:o.y>1.13||vO.y>1.45?.98:.86;vec3 lum=(uAmb*.6+uSunCol*.06)*.16+vec3(1.,.62,.32)*uLit*.012,iv=1./(d+1e-5);float far=smoothstep(-.12,.1,d.y);vec3 c=mix(lum*.35,uHor*.13+skyBase(vec3(wd.x,abs(wd.y)+.03,wd.z))*.12,far);float best=9.;
    for(int i=0;i<(van?1:2);i++)for(int k=0;k<2;k++){vec3 p=vec3(k==0?.36:-.36,y,z1-float(i)*.84);float t=slab(o,iv,p,vec3(.23,.3,.07)),u=slab(o,iv,p+vec3(0.,.4,0.),vec3(.12,.075,.045));t=min(t,u);if(t<best){best=t;vec3 q=o+d*t-p;c=lum*(.75+.7*smoothstep(-.3,.45,q.y))*vec3(1.08,1.,.9);}}
    float t=slab(o,iv,vec3(0.,y-.02,z1+1.02),vec3(.74,.11,.2));if(t<best){best=t;c=lum*(.35+.35*step(.08,(o+d*t).y-y));}float tw=(z1+.66-o.z)*iv.z;if(tw>0.&&tw<best){float r=length((o+d*tw).xy-vec2(.36,y+.09));if(abs(r-.165)<.013||r<.045)c=lum*.3;}return c;}
  void main(){float on=step(50.,vK),s=vK-on*100.;vec3 n=normalize(vN),V=normalize(vP-cameraPosition);if(!gl_FrontFacing)n=-n;vec3 r=reflect(V,n);float sh=sunLit(vP,vec3(0.,1.,0.)),nv=min(1.,abs(dot(V,n)));vec3 a=vC;
    if(s>7.5&&s<8.2){float bk=step(vO.z,0.);vec2 uv=vec2((vO.x*(bk>.5?-1.:1.)+.16)/.32,1.-(vO.y-mix(${PLATE[0].toFixed(3)},${PLATE[1].toFixed(3)},bk)+.08)/.16);float k=floor(vI*15.99);uv=(vec2(mod(k,8.),14.+floor(k/8.))+clamp(uv,.02,.98))*vec2(.125,.0625);a=texture2D(uText,uv).rgb*.55;}
    vec3 col=shadeO(a,n,vP,sh,.95)*mix(.45,1.,smoothstep(.05,.6,vP.y));float fr=.05+.95*pow(1.-nv,4.);float sk=smoothstep(-.1,.25,r.y);vec3 env=mix(vec3(.05)+uBounce*.5,skyBase(vec3(r.x,abs(r.y),r.z)),sk);float spec=pow(max(dot(r,uSun),0.),90.);
    if(s<.5)col+=env*(.1+fr*.5)+spec*uSunCol*1.1*sh;
    else if(s<1.5){vec3 d=vec3(dot(V.xz,vec2(vF.y,-vF.x)),V.y,dot(V.xz,vF));col=cabin(vO,d,V)*(1.-fr*.8)+env*(.05+fr*.75)+spec*uSunCol*2.*sh;}
    else if(s<2.5)col+=env*.025;
    else if(s<3.5){col=mix(col*.8+env*(.25+fr),vC*(2.6*max(uLit,.12)+.25),on);col+=spec*uSunCol*sh;}
    else if(s<4.5)col=mix(col+env*(.08+fr*.6),vC*(.35+1.9*uLit),on);
    else if(s<5.5)col+=env*(.25+fr*.6);
    else if(s<6.5)col=vC*(.3+1.9*uLit);
    else if(s<7.5)col+=env*(.08+fr*.9)+spec*uSunCol*1.5*sh;
    else if(s<8.7)col+=env*fr*.2;
    else if(s<9.5)col=col*.35+env*(.6+fr*.5)+spec*uSunCol*2.*sh;
    else if(s<10.5)col+=env*fr*.5;
    col=fogged(col,vP);float alpha=1.;${END}}`;
// one car on its own, placed like any other mesh
export const carMat = c => mat(`attribute float slot;uniform vec3 uPaint;${CAR_V}void main(){mat3 m=mat3(modelMatrix);vP=(modelMatrix*vec4(position,1.)).xyz;vN=m*normal;carSlot(slot,uPaint,position,normalize(m[2].xz),0.,0.,h11(uPaint.r*91.));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vP-cameraPosition),1.);}`, CAR_F(END), { uniforms: { uPaint: { value: new THREE.Color(c) }, uText: { value: letters() } } });
