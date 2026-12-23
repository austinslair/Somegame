// Loose things and tied lines. Everything here can be hooked, dragged, swung, thrown, or tied to something else. Plain numbers, so it runs in Node.
import { isLand } from './city.js';
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z) || 1e-6;
export const KINDS = { crate: { r: .42, m: 22, b: .15 }, barrel: { r: .4, m: 26, b: .2 }, bin: { r: .36, m: 12, b: .25 }, cone: { r: .24, m: 4, b: .35 }, ball: { r: .17, m: 1.5, b: .72 }, tyre: { r: .34, m: 10, b: .5 }, web: { r: .115, m: .8, b: .5 } };
export class Bodies {
  constructor(city) {
    this.city = city; this.all = city.loose.map(([kind, x, z, y = 0, yaw = 0]) => this.#make(kind, x, y + KINDS[kind].r, z, yaw)); this.near = []; this.cables = []; this.t = 0; this.onHit = () => {};
  }
  #make(kind, x, y, z, yaw = 0) { return { kind, ...KINDS[kind], mass: KINDS[kind].m, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, q: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], w: [0, 0, 0], sleep: true, alive: true, held: false }; }
  add(kind, x, y, z) { const b = this.#make(kind, x, y, z); b.sleep = false; this.all.push(b); this.near.push(b); return b; }
  // somebody else's hand, or yours, let it go: gone for good
  remove(b) { b.alive = false; b.held = false; for (const k of ['all', 'near']) { const i = this[k].indexOf(b); if (i >= 0) this[k].splice(i, 1); } }
  // the loose web ball nearest a hand, close enough to close your fingers on
  ballAt(x, y, z, reach) { let best = null, m = reach; for (const b of this.near) { if (b.kind !== 'web' || !b.alive || b.held) continue; const d = len3(b.pos.x - x, b.pos.y - y, b.pos.z - z) - b.r; if (d < m) { m = d; best = b; } } return best; }
  target(o, d, range, cone) { let best = null, s = 1e9; for (const b of this.near) { if (b.held) continue; const x = b.pos.x - o.x, y = b.pos.y - o.y, z = b.pos.z - o.z, l = len3(x, y, z); if (l > range) continue; const a = Math.acos(Math.min(1, (x * d.x + y * d.y + z * d.z) / l)) - b.r / l; if (a < cone && a * 3 + l * .02 < s) { s = a * 3 + l * .02; best = b; } } return best; }
  // One end of a line pulling on a thing: spring, damping, and the hand's own motion carried down the line
  tug(b, end, len, dt, gain = 1) {
    const p = b.pos, v = b.vel, x = end.x - p.x, y = end.y - p.y, z = end.z - p.z, d = len3(x, y, z), n = [x / d, y / d, z / d], e = d - len, hv = [end.vx || 0, end.vy || 0, end.vz || 0], pull = hv[0] * n[0] + hv[1] * n[1] + hv[2] * n[2], light = Math.min(1, 40 / (b.mass || 20)); b.sleep = false; if (e <= 0) return 0;
    const r = v.x * n[0] + v.y * n[1] + v.z * n[2], a = (Math.min(4, e) * 60 - Math.min(0, r) * 9) * dt * light; let k = a; if (pull > .8) k += Math.max(0, Math.min(26, pull * 5 * gain) - r) * Math.min(1, dt * 12) * light;
    v.x += n[0] * k + (hv[0] - pull * n[0]) * 7 * gain * dt * light; v.y += n[1] * k + (hv[1] - pull * n[1]) * 7 * gain * dt * light; v.z += n[2] * k + (hv[2] - pull * n[2]) * 7 * gain * dt * light;
    if (e > 1.5) { const o = (e - 1.5) * .3; p.x += n[0] * o; p.y += n[1] * o; p.z += n[2] * o; } return k * (b.mass || 20) / dt;
  }
  // ends are {x,y,z} for a fixed point or {b} for a thing
  tie(a, b) { const A = this.end(a), B = this.end(b), c = { a, b, len: len3(A.x - B.x, A.y - B.y, A.z - B.z) }; c.sag = c.a.b || c.b.b ? 0 : Math.min(1.1, .12 + c.len * .012); this.cables.push(c); if (this.cables.length > 12) this.cables.shift(); return c; }
  end(e) { return e.b ? e.b.pos : e; }
  update(dt, p, foes = []) {
    if ((this.t -= dt) < 0) { this.t = .5; this.near = this.all.filter(b => b.alive && Math.abs(b.pos.x - p.pos.x) < 110 && Math.abs(b.pos.z - p.pos.z) < 110 || b.held); this.cables = this.cables.filter(c => (!c.a.b || c.a.b.alive) && (!c.b.b || c.b.b.alive)); }
    for (const c of this.cables) { if (c.a.b) this.tug(c.a.b, this.end(c.b), c.len, dt); if (c.b.b) this.tug(c.b.b, this.end(c.a), c.len, dt); for (const e of [c.a.b, c.b.b]) if (e?.kind && e.stun !== undefined) e.stun = Math.max(e.stun, .1); }
    for (const b of this.near) {
      if (b.held || !b.alive) continue; const q = b.pos, v = b.vel; let dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = len3(dx, 0, dz);
      if (b.kind === 'web' && !b.sleep && b.rest === 0 && q.y > p.pos.y + .45) d = 9;   // it is coming to your hands: your chest does not bat it away
      if (d < b.r + .38 && q.y > p.pos.y - b.r && q.y < p.pos.y + 1.9) { const push = Math.max(1.2, p.speed * (b.m < 6 ? 1.25 : .7)); dx /= d; dz /= d; if (v.x * dx + v.z * dz < push) { v.x += dx * push * .6; v.z += dz * push * .6; if (b.m < 6) v.y += push * .22; b.sleep = false; } }
      if (b.sleep) continue; const n = Math.max(1, Math.min(8, Math.ceil(len3(v.x, v.y, v.z) * dt / (b.r * .7)))), h = dt / n; let touch = false, sp = len3(v.x, v.y, v.z);
      for (let k = 0; k < n; k++) {
        v.y -= (b.kind === 'web' ? 9.8 : 14) * h; q.x += v.x * h; q.y += v.y * h; q.z += v.z * h;
        const hit = (nx, ny, nz, pen) => { q.x += nx * pen; q.y += ny * pen; q.z += nz * pen; const r = v.x * nx + v.y * ny + v.z * nz; if (r < 0) { const j = -r * (1 + (r < -1.4 ? b.b : 0)); v.x += nx * j; v.y += ny * j; v.z += nz * j; if (r < -3) this.onHit(b, -r); } if (ny > .5) { touch = true; const f = Math.exp(-h * (b.kind === 'ball' || b.kind === 'tyre' ? .5 : b.kind === 'web' ? 1.4 : 3.2)); v.x *= f; v.z *= f; } };
        if (q.y < b.r && q.y > -1.5 && isLand(q.x, q.z)) hit(0, 1, 0, b.r - q.y);
        const B = this.city.cb; this.city.query(q.x - b.r, q.y - b.r, q.z - b.r, q.x + b.r, q.y + b.r, q.z + b.r, o => { const cx = Math.max(B[o], Math.min(q.x, B[o + 3])), cy = Math.max(B[o + 1], Math.min(q.y, B[o + 4])), cz = Math.max(B[o + 2], Math.min(q.z, B[o + 5])), x = q.x - cx, y = q.y - cy, z = q.z - cz, l = Math.sqrt(x * x + y * y + z * z); if (l > 1e-4) { if (l < b.r) hit(x / l, y / l, z / l, b.r - l); } else { const up = B[o + 4] - q.y; if (up < 1) hit(0, 1, 0, up + b.r); else { q.x -= v.x * h * 2; q.z -= v.z * h * 2; v.x *= -.3; v.z *= -.3; } } });
      }
      for (const f of foes) { if (!f.alive || f === b) continue; const x = f.pos.x - q.x, y = f.pos.y - q.y, z = f.pos.z - q.z; if (len3(x, y, z) < f.r + b.r + .15 && sp > 7 && (b.cd || 0) <= 0) { b.cd = .5; const l = len3(x, y, z); f.hit(Math.min(6, Math.ceil(sp * b.m / 160) + (sp > 18 ? 1 : 0)), { x: x / l, y: y / l, z: z / l }); v.x *= -.35; v.z *= -.35; v.y = Math.abs(v.y) * .4 + 2; } } b.cd = (b.cd || 0) - dt;
      if (q.y < -6) { b.alive = false; continue; }
      if (touch) { b.w[0] = v.z / b.r; b.w[2] = -v.x / b.r; b.w[1] *= .96; } const s = len3(...b.w); if (s > .05) { const a = s * dt / 2, k = Math.sin(a) / s, [x, y, z, w] = [b.w[0] * k, b.w[1] * k, b.w[2] * k, Math.cos(a)], [X, Y, Z, W] = b.q; b.q = [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z]; }
      sp = len3(v.x, v.y, v.z); if (touch && sp < 1.6 && b.kind !== 'ball' && b.kind !== 'web') { const [X, Y, Z, W] = b.q, yaw = Math.atan2(2 * (W * Y + X * Z), 1 - 2 * (Y * Y + X * X)), t = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], g = (t[1] * Y + t[3] * W < 0 ? -1 : 1), m = Math.min(1, dt * 7); b.q = b.q.map((c, i) => c + (t[i] * g - c) * m); const L = Math.hypot(...b.q); b.q = b.q.map(c => c / L); }
      b.rest = touch && sp < .35 ? (b.rest || 0) + dt : 0; if (b.rest > .9 && !b.line) { b.sleep = true; v.x = v.y = v.z = 0; }
    }
  }
}
// A cut line: particles, gravity, and the ground and walls they drape over. Give no `a` and the near end hangs free.
export class Drape {
  constructor(n = 15) { this.n = n; this.p = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0 })); this.live = false; }
  start(a) { for (const q of this.p) Object.assign(q, { x: a.x, y: a.y, z: a.z, ox: a.x, oy: a.y, oz: a.z }); this.live = true; }
  // pick up the shape a line had when it was let go; the near end leaves with velocity v
  from(pts, v, dt = 1 / 72) { this.p.forEach((q, i) => { const f = i / (this.n - 1) * (pts.length - 1), k = Math.min(pts.length - 2, f | 0), u = f - k, a = pts[k], b = pts[k + 1], w = (1 - i / (this.n - 1)) ** 2 * dt; q.x = a.x + (b.x - a.x) * u; q.y = a.y + (b.y - a.y) * u; q.z = a.z + (b.z - a.z) * u; q.ox = q.x - v.x * w; q.oy = q.y - v.y * w; q.oz = q.z - v.z * w; }); this.live = true; }
  step(a, b, length, dt, city) {
    if (!this.live) this.start(a || b); const P = this.p, n = this.n, seg = length / (n - 1), damp = .985; dt = Math.min(dt, .03);
    for (let i = a ? 1 : 0; i < n - 1; i++) { const q = P[i], vx = (q.x - q.ox) * damp, vy = (q.y - q.oy) * damp, vz = (q.z - q.oz) * damp; q.ox = q.x; q.oy = q.y; q.oz = q.z; q.x += vx; q.y += vy - 16 * dt * dt; q.z += vz; }
    for (let k = 0; k < 14; k++) { if (a) { P[0].x = a.x; P[0].y = a.y; P[0].z = a.z; } const e = P[n - 1]; e.x = b.x; e.y = b.y; e.z = b.z; for (let i = 1; i < n; i++) { const u = P[i - 1], w = P[i], x = w.x - u.x, y = w.y - u.y, z = w.z - u.z, d = len3(x, y, z), f = (d - seg) / d * .5, held = i === 1 && a, A = held ? 0 : i === n - 1 ? 2 : 1, B = i === n - 1 ? 0 : held ? 2 : 1; if (d < seg && k > 3) continue; u.x += x * f * A; u.y += y * f * A; u.z += z * f * A; w.x -= x * f * B; w.y -= y * f * B; w.z -= z * f * B; } }
    if (city) for (let i = a ? 1 : 0; i < n - 1; i++) { const q = P[i]; if (q.y < .04 && isLand(q.x, q.z)) q.y = .04; city.query(q.x - .03, q.y - .03, q.z - .03, q.x + .03, q.y + .03, q.z + .03, o => { const B = city.cb, m = [q.x - B[o], B[o + 3] - q.x, q.z - B[o + 2], B[o + 5] - q.z, B[o + 4] - q.y], j = m.indexOf(Math.min(...m)); if (j === 0) q.x = B[o] - .03; else if (j === 1) q.x = B[o + 3] + .03; else if (j === 2) q.z = B[o + 2] - .03; else if (j === 3) q.z = B[o + 5] + .03; else q.y = B[o + 4] + .03; }); }
    return P;
  }
}
// A line under way, drawn as a plucked string. Each point carries a sideways offset from the straight path between its ends; waves run along
// it, faster the harder it is loaded. It leaves the wrist as a loose coil, snaps straight as it takes weight, bows in the wind and hums.
export class Cord {
  constructor(n = 24) { this.n = n; this.u = new Float64Array(n * 3); this.v = new Float64Array(n * 3); this.p = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0 })); this.load = 0; }
  start(dx, dy, dz, size = .3) { // a corkscrew, wide in the middle
    const n = this.n, L = len3(dx, dy, dz), h = Math.hypot(dx, dz) || 1, r = [-dz / h, 0, dx / h], q = [r[1] * dz / L - r[2] * dy / L, r[2] * dx / L - r[0] * dz / L, r[0] * dy / L - r[1] * dx / L]; this.v.fill(0); this.load = 0;
    for (let j = 0; j < n; j++) { const t = j / (n - 1), e = Math.sin(Math.PI * t) ** .7 * size, c = Math.cos(j * 1.05), s = Math.sin(j * 1.05); for (let k = 0; k < 3; k++) this.u[j * 3 + k] = (r[k] * c + q[k] * s) * e; }
  }
  // len: how much line is out. soft: still in flight. load: 0 slack to 1 hard. vel: how fast you travel. hand: how fast the hand moves. floor: height it lies on.
  step(a, b, { dt, len = 0, load = 0, vel = null, hand = null, floor = -1e9, soft = false }) {
    const n = this.n, u = this.u, v = this.v, X = b.x - a.x, Y = b.y - a.y, Z = b.z - a.z, L = len3(X, Y, Z), d = [X / L, Y / L, Z / L]; dt = Math.min(dt, .03); load = Math.min(1, load);
    const perp = (x, y, z) => { const k = x * d[0] + y * d[1] + z * d[2]; return [x - d[0] * k, y - d[1] * k, z - d[2] * k]; }, slack = Math.max(0, len / L - 1), g = perp(0, -1, 0), sag = L * Math.min(.32, Math.sqrt(slack * .375) + .004), V = vel ? perp(vel.x, vel.y, vel.z) : [0, 0, 0], sp = len3(...V), bow = -Math.min(1, sp / 35) * L * .011 * (1 - load * .7) / sp, m = [g[0] * sag + V[0] * bow, g[1] * sag + V[1] * bow, g[2] * sag + V[2] * bow];
    if (hand) { const h = perp(hand.x, hand.y, hand.z); for (let j = 1; j < n - 1; j++) { const w = (1 - j / (n - 1)) ** 3 * .45 * dt; for (let k = 0; k < 3; k++) u[j * 3 + k] -= h[k] * w; } }
    const jump = load - this.load; this.load += jump * Math.min(1, dt * 18); if (jump > .12) for (let j = 1; j < n - 1; j++) { const w = Math.sin(Math.PI * 2 * j / (n - 1)) * jump * 34 * dt; for (let k = 0; k < 3; k++) v[j * 3 + k] += (g[k] + V[(k + 1) % 3] / sp * .5) * w; }
    const c = soft ? 32 : slack > .004 ? 45 : 110 + 130 * load, N = Math.max(1, Math.ceil(c * dt / .75)), h = dt / N, D = Math.exp(-h * (slack > .004 ? 4.2 : 5.5)), C = c * c;
    for (let q = 0; q < N; q++) { for (let j = 1; j < n - 1; j++) { const t = j / (n - 1), e = -8 / (n - 1) ** 2; for (let k = 0; k < 3; k++) { const i = j * 3 + k; v[i] = (v[i] + (C * (u[i - 3] - 2 * u[i] + u[i + 3] - m[k] * e) - 10 * (u[i] - m[k] * 4 * t * (1 - t))) * h) * D; } } for (let i = 3; i < (n - 1) * 3; i++) { v[i] += .05 * (v[i - 3] - 2 * v[i] + v[i + 3]); u[i] += v[i] * h; } }
    const cap = L * (soft ? .035 : .4); for (let j = 0; j < n; j++) { const t = j / (n - 1), i = j * 3, P = this.p[j]; if (j && j < n - 1) { const s = u[i] * d[0] + u[i + 1] * d[1] + u[i + 2] * d[2]; u[i] -= d[0] * s; u[i + 1] -= d[1] * s; u[i + 2] -= d[2] * s; const w = v[i] * d[0] + v[i + 1] * d[1] + v[i + 2] * d[2]; v[i] -= d[0] * w; v[i + 1] -= d[1] * w; v[i + 2] -= d[2] * w; const l = Math.hypot(u[i], u[i + 1], u[i + 2]); if (l > cap) { u[i] *= cap / l; u[i + 1] *= cap / l; u[i + 2] *= cap / l; } } else u[i] = u[i + 1] = u[i + 2] = 0; P.x = a.x + X * t + u[i]; P.y = a.y + Y * t + u[i + 1]; P.z = a.z + Z * t + u[i + 2]; if (P.y < floor && a.y + Y * t > floor) { P.y = floor; if (v[i + 1] < 0) v[i + 1] = 0; } }
    return this.p;
  }
}
