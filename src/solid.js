// The true shape of a loose thing: flat faces, corners, round rims. Contacts, friction and tipping all come from here. Plain numbers, so it runs in Node.
// `box` is half sizes. `rings` are [height, radius] pairs round the local y axis. Neither: a ball of radius b.r.
export const SOLID = {
  crate: { box: [.424, .424, .424], mu: .55 }, cone: { box: [.19, .24, .19], pts: [[-.19, -.24, -.19], [.19, -.24, -.19], [-.19, -.24, .19], [.19, -.24, .19], [0, .22, 0]], rings: [[-.21, .135], [.22, .03]], mu: .8 },
  barrel: { rings: [[-.42, .245], [-.14, .285], [.14, .295], [.42, .255]], mu: .45 }, bin: { rings: [[-.367, .238], [.235, .285], [.27, .285], [.385, .07]], mu: .4 },
  tyre: { rings: [[-.09, .26], [-.065, .345], [.065, .345], [.09, .26]], mu: .85 },
};
export function basis(b) { const [x, y, z, w] = b.q, R = b.R ||= new Float64Array(9); R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); return R; }
export const out = (R, x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
export const into = (R, x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
// one over the moment of inertia about each local axis
export function inertia(b) { const S = SOLID[b.kind], m = b.mass; if (!S) { const i = 1 / (.45 * m * b.r * b.r); return [i, i, i]; } if (S.box && !S.rings) { const [x, y, z] = S.box; return [3 / (m * (y * y + z * z)), 3 / (m * (x * x + z * z)), 3 / (m * (x * x + y * y))]; } const r = Math.max(...S.rings.map(q => q[1])), h = Math.max(...S.rings.map(q => Math.abs(q[0]))), k = b.kind === 'tyre' ? .8 : .55, s = 1 / (m * (k / 2 * r * r + h * h / 3)); return [s, 1 / (m * k * r * r), s]; }
// how far it reaches from its middle along a world direction
export function reach(b, x, y, z) {
  const S = SOLID[b.kind]; if (!S) return b.r; const [u, v, w] = into(b.R, x, y, z); let m = -1e9;
  if (S.pts) for (const p of S.pts) m = Math.max(m, p[0] * u + p[1] * v + p[2] * w); else if (S.box) return Math.abs(u) * S.box[0] + Math.abs(v) * S.box[1] + Math.abs(w) * S.box[2];
  if (S.rings && !S.pts) { const s = Math.sqrt(u * u + w * w); for (const [h, r] of S.rings) m = Math.max(m, h * v + r * s); } return m;
}
// the points of it that lie furthest along a world direction, as offsets from its middle
const CUBE = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]];
export function feet(b, x, y, z) {
  const S = SOLID[b.kind]; if (!S) return [[x * b.r, y * b.r, z * b.r]]; const R = b.R; if (S.pts) return S.pts.map(p => out(R, ...p)); if (S.box) return CUBE.map(c => out(R, c[0] * S.box[0], c[1] * S.box[1], c[2] * S.box[2]));
  let [u, , w] = into(R, x, y, z); const s = Math.sqrt(u * u + w * w), P = []; if (s < 1e-4) { u = 1; w = 0; } else { u /= s; w /= s; } for (const [h, r] of S.rings) P.push(out(R, u * r, h, w * r), out(R, -w * r, h, u * r), out(R, w * r, h, -u * r), out(R, -u * r, h, -w * r)); return P;
}
// signed distance from a world point to its surface, and which way is out: [distance, nx, ny, nz]
export function surface(b, x, y, z) {
  const S = SOLID[b.kind], q = b.pos; x -= q.x; y -= q.y; z -= q.z; if (!S) { const l = Math.sqrt(x * x + y * y + z * z) || 1e-6; return [l - b.r, x / l, y / l, z / l]; } const R = b.R || basis(b), [u, v, w] = into(R, x, y, z);
  if (S.rings) { // round: work in the (radius, height) plane, narrowing or widening with the side
    const G = S.rings, lo = G[0][0], hi = G[G.length - 1][0], s = Math.sqrt(u * u + w * w) || 1e-6, h = Math.max(lo, Math.min(hi, v)); let i = 0; while (i < G.length - 2 && h > G[i + 1][0]) i++; const r = G[i][1] + (G[i + 1][1] - G[i][1]) * (h - G[i][0]) / (G[i + 1][0] - G[i][0]), a = s - r, c = v > (lo + hi) / 2 ? v - hi : lo - v, up = v > (lo + hi) / 2 ? 1 : -1; let d, nr, ny; if (a > 0 && c > 0) { d = Math.sqrt(a * a + c * c); nr = a / d; ny = c / d; } else if (a > c) { d = a; nr = 1; ny = 0; } else { d = c; nr = 0; ny = 1; } return [d, ...out(R, u / s * nr, ny * up, w / s * nr)];
  }
  const B = S.box, p = [u, v, w], e = p.map((c, i) => Math.abs(c) - B[i]), k = e[0] > e[1] ? e[0] > e[2] ? 0 : 2 : e[1] > e[2] ? 1 : 2, n = [0, 0, 0]; if (e[k] <= 0) { n[k] = Math.sign(p[k]) || 1; return [e[k], ...out(R, ...n)]; } let d = 0; for (let i = 0; i < 3; i++) if (e[i] > 0) { n[i] = e[i] * Math.sign(p[i]); d += e[i] * e[i]; } d = Math.sqrt(d); return [d, ...out(R, n[0] / d, n[1] / d, n[2] / d)];
}
// where a line from `from` towards its middle meets its surface, in its own axes, so a web stays on the same plank as it turns
export function spot(b, from) { basis(b); let lo = 0, hi = 1; const d = [from.x - b.pos.x, from.y - b.pos.y, from.z - b.pos.z]; if (surface(b, from.x, from.y, from.z)[0] > 0) for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (surface(b, b.pos.x + d[0] * m, b.pos.y + d[1] * m, b.pos.z + d[2] * m)[0] > 0) hi = m; else lo = m; } else lo = 1; return into(b.R, d[0] * lo, d[1] * lo, d[2] * lo); }
export function where(b, l) { const o = out(basis(b), ...l); return { x: b.pos.x + o[0], y: b.pos.y + o[1], z: b.pos.z + o[2] }; }
// a push at an offset r from its middle
export function shove(b, r, x, y, z) { const m = 1 / b.mass, I = b.I ||= inertia(b), R = b.R || basis(b), t = into(R, r[1] * z - r[2] * y, r[2] * x - r[0] * z, r[0] * y - r[1] * x), w = out(R, t[0] * I[0], t[1] * I[1], t[2] * I[2]); b.vel.x += x * m; b.vel.y += y * m; b.vel.z += z * m; b.w[0] += w[0]; b.w[1] += w[1]; b.w[2] += w[2]; }
// how easily that point moves along n
export function give(b, r, x, y, z) { const I = b.I ||= inertia(b), t = into(b.R || basis(b), r[1] * z - r[2] * y, r[2] * x - r[0] * z, r[0] * y - r[1] * x); return 1 / b.mass + t[0] * t[0] * I[0] + t[1] * t[1] * I[1] + t[2] * t[2] * I[2]; }
export const pace = (b, r) => [b.vel.x + b.w[1] * r[2] - b.w[2] * r[1], b.vel.y + b.w[2] * r[0] - b.w[0] * r[2], b.vel.z + b.w[0] * r[1] - b.w[1] * r[0]];
export function turn(b, h) { const w = b.w, s = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]); if (s > 1e-3) { const a = s * h / 2, k = Math.sin(a) / s, x = w[0] * k, y = w[1] * k, z = w[2] * k, c = Math.cos(a), [X, Y, Z, W] = b.q, n = [c * X + x * W + y * Z - z * Y, c * Y - x * Z + y * W + z * X, c * Z + x * Y - y * X + z * W, c * W - x * X - y * Y - z * Z], l = Math.hypot(...n); b.q = n.map(v => v / l); } return basis(b); }

const SLOP = .004, AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// every place it touches the ground and the city: [rx,ry,rz, nx,ny,nz, depth, other]
export function touching(b, city, land, C = []) {
  const q = b.pos, E = b.E ||= new Float64Array(6); for (let i = 0; i < 6; i++) E[i] = reach(b, ...AX[i]);
  if (q.y > -1.5 && q.y - E[3] < SLOP && land(q.x, q.z)) for (const r of feet(b, 0, -1, 0)) { const d = -(q.y + r[1]); if (d > -SLOP) C.push([...r, 0, 1, 0, d, null]); }
  const B = city.cb, hits = []; city.query(q.x - E[1], q.y - E[3], q.z - E[5], q.x + E[0], q.y + E[2], q.z + E[4], o => { hits.push(o); });
  for (const o of hits) {
    const c = [q.x, q.y, q.z], pen = [B[o + 3] - c[0] + E[1], c[0] + E[0] - B[o], B[o + 4] - c[1] + E[3], c[1] + E[2] - B[o + 1], B[o + 5] - c[2] + E[5], c[2] + E[4] - B[o + 2]]; let k = 2, s = pen[2] - .06;
    for (let i = 0; i < 6; i++) if (i !== 2 && pen[i] < s) { s = pen[i]; k = i; } const a = k >> 1, g = k & 1 ? -1 : 1, f = B[o + a + (k & 1 ? 0 : 3)], n = AX[k], u = (a + 1) % 3, v = (a + 2) % 3;
    for (const r of feet(b, -n[0], -n[1], -n[2])) {
      const p = [c[0] + r[0], c[1] + r[1], c[2] + r[2]]; let d = (f - p[a]) * g; if (d < -SLOP) continue; const x = Math.max(B[o + u], Math.min(p[u], B[o + u + 3])), y = Math.max(B[o + v], Math.min(p[v], B[o + v + 3]));
      if (x !== p[u] || y !== p[v]) { p[a] = f; p[u] = x; p[v] = y; const t = surface(b, ...p)[0]; if (t > SLOP) continue; d = Math.min(d, -t); } C.push([p[0] - c[0], p[1] - c[1], p[2] - c[2], ...n, d, null]);
    }
  }
  return C;
}
// two loose things: find the direction they overlap least, then the corners that are past each other's face
export function against(b, a, C) {
  const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, S = SOLID[b.kind], T = SOLID[a.kind]; a.R || basis(a);
  if (!S) { const s = surface(a, b.pos.x, b.pos.y, b.pos.z), d = b.r - s[0]; if (d > 0) C.push([-s[1] * b.r, -s[2] * b.r, -s[3] * b.r, s[1], s[2], s[3], d, a]); return; }
  if (!T) { const s = surface(b, a.pos.x, a.pos.y, a.pos.z), d = a.r - s[0]; if (d > 0) C.push([a.pos.x - b.pos.x - s[1] * s[0], a.pos.y - b.pos.y - s[2] * s[0], a.pos.z - b.pos.z - s[3] * s[0], -s[1], -s[2], -s[3], d, a]); return; }
  let best = 1e9, n = null; const D = [dx, dy, dz], test = (x, y, z) => { const s = x * dx + y * dy + z * dz, g = s < 0 ? -1 : 1; x *= g; y *= g; z *= g; const p = reach(a, x, y, z) + reach(b, -x, -y, -z) - s * g; if (p < best) { best = p; n = [x, y, z]; } return p > 0; };
  for (const [o, Q] of [[a, T], [b, S]]) { const R = o.R; if (!test(R[1], R[4], R[7])) return; if (Q.box && !Q.rings) { if (!test(R[0], R[3], R[6]) || !test(R[2], R[5], R[8])) return; } else { const s = D[0] * R[1] + D[1] * R[4] + D[2] * R[7], x = D[0] - R[1] * s, y = D[1] - R[4] * s, z = D[2] - R[7] * s, m = Math.sqrt(x * x + y * y + z * z); if (m > .02 && !test(x / m, y / m, z / m)) return; } }
  const A = reach(a, ...n), Bb = reach(b, -n[0], -n[1], -n[2]), dn = dx * n[0] + dy * n[1] + dz * n[2]; let c = 0;
  for (const r of feet(b, -n[0], -n[1], -n[2])) { const d = A - dn - (r[0] * n[0] + r[1] * n[1] + r[2] * n[2]); if (d > -SLOP && surface(a, b.pos.x + r[0], b.pos.y + r[1], b.pos.z + r[2])[0] < .012) { C.push([...r, ...n, d, a]); c++; } }
  for (const r of feet(a, ...n)) { const d = r[0] * n[0] + r[1] * n[1] + r[2] * n[2] - dn + Bb; if (d > -SLOP && surface(b, a.pos.x + r[0], a.pos.y + r[1], a.pos.z + r[2])[0] < .012) { C.push([r[0] - dx, r[1] - dy, r[2] - dz, ...n, d, a]); c++; } }
  if (!c) { const s = Bb; C.push([-n[0] * s, -n[1] * s, -n[2] * s, ...n, best, a]); }   // edge across edge
}
// push it out of whatever it is in, without turning it: for things in your hands
export function clear(b, city, land) { basis(b); for (let k = 0; k < 3; k++) { let m = 0, h = null; for (const c of touching(b, city, land)) if (c[6] > m) { m = c[6]; h = c; } if (m < .002) return; b.pos.x += h[3] * m; b.pos.y += h[4] * m; b.pos.z += h[5] * m; } }
// Stop what is pressing in, with friction, turning it as real corners would. Returns the hardest knock.
export function settle(b, C, mu, bounce) {
  let hard = 0; const still = o => !o || o.sleep || o.held;
  for (const c of C) {
    const a = c[7], r = [c[0], c[1], c[2]], v = pace(b, r); let ra = null; if (a) { ra = c[11] = [b.pos.x + r[0] - a.pos.x, b.pos.y + r[1] - a.pos.y, b.pos.z + r[2] - a.pos.z]; const w = a.sleep ? [0, 0, 0] : pace(a, ra); v[0] -= w[0]; v[1] -= w[1]; v[2] -= w[2]; } const vn = v[0] * c[3] + v[1] * c[4] + v[2] * c[5];
    if (a?.sleep && vn < -.4) { a.sleep = false; a.rest = 0; } hard = Math.max(hard, -vn); c[8] = vn < -1.2 ? -vn * bounce : 0; c[9] = 0; c[10] = give(b, r, c[3], c[4], c[5]) + (still(a) ? 0 : give(a, ra, c[3], c[4], c[5])); c[12] = r;
  }
  for (let k = 0; k < 8; k++) for (const c of C) {
    const a = c[7], r = c[12], ra = c[11], live = !still(a), nx = c[3], ny = c[4], nz = c[5], v = pace(b, r); if (a && !a.sleep) { const w = pace(a, ra); v[0] -= w[0]; v[1] -= w[1]; v[2] -= w[2]; } const vn = v[0] * nx + v[1] * ny + v[2] * nz, old = c[9], j = (c[9] = Math.max(0, old + (c[8] - vn) / c[10])) - old; shove(b, r, nx * j, ny * j, nz * j); if (live) shove(a, ra, -nx * j, -ny * j, -nz * j);
    const u = pace(b, r); if (a && !a.sleep) { const w = pace(a, ra); u[0] -= w[0]; u[1] -= w[1]; u[2] -= w[2]; } const un = u[0] * nx + u[1] * ny + u[2] * nz, x = u[0] - nx * un, y = u[1] - ny * un, z = u[2] - nz * un, s = Math.sqrt(x * x + y * y + z * z); if (s < 1e-5) continue; const tx = x / s, ty = y / s, tz = z / s, T = c[13] ||= [0, 0, 0], g = s / (give(b, r, tx, ty, tz) + (live ? give(a, ra, tx, ty, tz) : 0)); let X = T[0] - tx * g, Y = T[1] - ty * g, Z = T[2] - tz * g; const L = Math.sqrt(X * X + Y * Y + Z * Z), M = mu * c[9]; if (L > M) { const q = M / L; X *= q; Y *= q; Z *= q; } const jx = X - T[0], jy = Y - T[1], jz = Z - T[2]; T[0] = X; T[1] = Y; T[2] = Z; shove(b, r, jx, jy, jz); if (live) shove(a, ra, -jx, -jy, -jz);
  }
  const P = [0, 0, 0, 0, 0, 0]; for (const c of C) { const e = (c[6] - SLOP / 2) * .7; if (e <= 0) continue; const a = c[7], k = still(a) ? 1 : a.mass / (a.mass + b.mass); for (let i = 0; i < 3; i++) { const d = c[3 + i] * e, s = i * 2 + (d < 0 ? 1 : 0); P[s] = Math.max(P[s], Math.abs(d) * k); } if (k < 1 && !a.pp) { a.pp = true; a.pos.x -= c[3] * e * (1 - k); a.pos.y -= c[4] * e * (1 - k); a.pos.z -= c[5] * e * (1 - k); } }
  for (const c of C) if (c[7]) c[7].pp = false; b.pos.x += P[0] - P[1]; b.pos.y += P[2] - P[3]; b.pos.z += P[4] - P[5]; return hard;
}
