// Movement: running, wall-running, two-line swinging, zipping, gliding, diving. Plain numbers only, so it is testable in Node.
import { strung, rest, along, dip, put, free, span, reachOf as pullOf } from './strand.js';
import { isLand } from './city.js';
const G = 18.5, R = .4, H = 1.78, STEP = .65, BR = .17, UP = { x: 0, y: 1, z: 0 };
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export class Player {
  constructor(city) {
    this.city = city; this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 }; this.safe = { x: 0, y: 0, z: 0 };
    this.lines = [{ on: false }, { on: false }]; this.side = 0; this.yaw = 0; this.state = 'air';
    this.grounded = false; this.wall = null; this.wallT = 0; this.zip = null; this.cling = null; this.air = 0; this.dodge = 0; this.sea = -4;
    this.hp = 100; this.maxHp = 100; this.charge = 0; this.hurtT = 9; this.emit = () => {}; this.body = { u: { ...UP }, L: H }; this.rad = R;
  }
  get speed() { return len3(this.vel.x, this.vel.y, this.vel.z); }
  get swinging() { return this.lines.some(l => l.on && !l.body); }
  place(x, y, z) { if (this.holds) for (const k of Object.keys(this.holds)) this.unhold(k); Object.assign(this.pos, { x, y, z }); Object.assign(this.vel, { x: 0, y: 0, z: 0 }); Object.assign(this.safe, { x, y, z }); this.drop(); this.zip = this.cling = this.stick = this.keepN = null; }
  drop() { this.sl = this.fl = null; for (const l of this.lines) { l.on = l.vr = l.kept = l.going = false; l.by = null; } }
  // ---- the shape that touches things. Upright it is a box; leaning, flipped or lying down it is a row of spheres from boots to head.
  // `pos` is always the lowest point of the body, below its middle. `reachOf` is how far the body sticks out from its middle along an axis.
  reachOf(c, L = this.body.L) { return Math.abs(c) * (L / 2 - BR) + BR; }
  get tilted() { return this.body.u.y < .985; }
  // u: which way the body's head points. L: how tall it stands. In the air you turn about your middle; on the floor the floor holds you up.
  tilt(u, L) {
    const b = this.body, p = this.pos, o = b.u, c0 = this.#mid(), d = (L - b.L) / 2, y0 = this.reachOf(o.y), was = this.tilted, turned = Math.abs(o.x - u.x) + Math.abs(o.y - u.y) + Math.abs(o.z - u.z) > 1e-5; b.L = L;
    if (!this.stick) { p.x += o.x * d; p.z += o.z * d; if (!this.grounded) p.y += y0 + o.y * d - this.reachOf(u.y); }
    b.u = { x: u.x, y: u.y, z: u.z }; if (!this.stick && turned && (was || this.tilted)) { const g = this.grounded; this.#limbs(g); this.#whole(c0, null); this.grounded ||= g; }
  }
  // Only while you are free-flipping: hardly any grip, and the stick only leans you round. Drop into it off a fall and some of the fall becomes speed.
  #slide(dt, i, W) {
    const v = this.vel; let s = Math.hypot(v.x, v.z); if (!this.sliding) { this.sliding = true; const add = Math.min(9, Math.max(0, this.fell || 0) * .4) + (s > 2 && s < 9 ? 3 : 0); if (s > .8) { const k = (s + add) / s; v.x *= k; v.z *= k; s += add; } }
    if (W && s > 1) { let d = Math.atan2(i.mx, i.mz) - Math.atan2(v.x, v.z); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.2) { const t = Math.sign(d) * Math.min(Math.abs(d), 1.3 * dt), c = Math.cos(t), n = Math.sin(t), x = v.x; v.x = x * c + v.z * n; v.z = v.z * c - x * n; } }
    const k = Math.exp(-dt * (s > 4 ? .28 : 1.1)); v.x *= k; v.z *= k; this.state = 'slide';
  }
  // Hands flat on something and pushing: your body goes the other way, one to one, and whatever speed your arms gave it is yours to keep.
  #press(dt, q) {
    const v = this.vel, p = this.pos, n = q.n, out = -(q.vx * n.x + q.vy * n.y + q.vz * n.z), r = v.x * n.x + v.y * n.y + v.z * n.z, want = Math.max(-.2, Math.min(13, out * 1.35)); if (r < want) { const a = want - r; v.x += n.x * a; v.y += n.y * a; v.z += n.z * a; }
    const g = Math.min(1, dt * 14); for (const k of ['x', 'y', 'z']) { const t = -q['v' + k] * 1.2 + n[k] * out * 1.2, c = v[k] - n[k] * (v.x * n.x + v.y * n.y + v.z * n.z); v[k] += (t - c) * g * (Math.abs(n[k]) > .9 ? 0 : 1); }
    const e = Math.min(.2, Math.max(0, q.deep - .01)) * Math.min(1, dt * 16); p.x += n.x * e; p.y += n.y * e; p.z += n.z * e; if (v.y > .6) this.grounded = false; this.air = Math.max(this.air, .2);
  }
  // over the top: up past the edge you are hanging from, then a step in
  vault(n, top) { this.over = { n, top, t: 1.1 }; const h = Math.max(.1, top + .3 - this.pos.y); this.vel.y = Math.max(this.vel.y, Math.sqrt(2 * 12.5 * h)); this.vel.x = -n.x * 1.5; this.vel.z = -n.z * 1.5; this.grounded = false; this.climbing = false; this.emit('mantle'); }
  #limbs(was) {
    const { u, L } = this.body, p = this.pos, v = this.vel, B = this.city.cb, n = Math.max(3, Math.ceil(L / .3)), half = L / 2 - BR;
    for (let it = 0; it < 4; it++) {
      let hit = false; for (let k = 0; k < n; k++) {
        const s = half * (k / (n - 1) * 2 - 1), ox = u.x * s, oy = this.reachOf(u.y) + u.y * s, oz = u.z * s, X = () => p.x + ox, Y = () => p.y + oy, Z = () => p.z + oz;
        this.city.query(X() - BR, Y() - BR, Z() - BR, X() + BR, Y() + BR, Z() + BR, o => {
          const x = X(), y = Y(), z = Z(), dx = x - Math.max(B[o], Math.min(x, B[o + 3])), dy = y - Math.max(B[o + 1], Math.min(y, B[o + 4])), dz = z - Math.max(B[o + 2], Math.min(z, B[o + 5])), d = len3(dx, dy, dz); let nx, ny, nz, e;
          if (d > 1e-5) { e = BR - d; if (e <= 1e-5) return; nx = dx / d; ny = dy / d; nz = dz / d; }
          else { const m = [x - B[o], B[o + 3] - x, 1e9, B[o + 4] - y, z - B[o + 2], B[o + 5] - z], j = m.indexOf(Math.min(...m)); e = m[j] + BR; nx = j === 0 ? -1 : j === 1 ? 1 : 0; ny = j === 3 ? 1 : 0; nz = j === 4 ? -1 : j === 5 ? 1 : 0; }
          hit = true; p.x += nx * e; p.y += ny * e; p.z += nz * e; const r = v.x * nx + v.y * ny + v.z * nz; if (r < 0) { v.x -= nx * r; v.y -= ny * r; v.z -= nz * r; } if (ny > .6 && v.y <= .5) this.grounded = true;
        });
      }
      if (!hit) break;
    }
  }

  // A swing needs something overhead. Sample a fan of rays ahead and score what they hit.
  findAnchor(dx, dz) {
    const p = this.pos, c = this.city; let best = null, bs = -1e9; const base = Math.atan2(dx, dz), sp = Math.hypot(this.vel.x, this.vel.z), want = 26 + sp * .75;
    for (const s of [this.side ? 1 : -1, this.side ? -1 : 1]) for (const yo of [.2, .5, .85, 1.25]) for (const pi of [.42, .68, .95, 1.2]) {
      const a = base + yo * s, cp = Math.cos(pi), h = c.ray(p.x, p.y + 1.5, p.z, Math.sin(a) * cp, Math.sin(pi), Math.cos(a) * cp, 130);
      if (!h || h.y < p.y + 9 || h.y < 13) continue;
      const score = -Math.abs(h.t - want) * .05 - Math.abs(yo - .4) * 1.5 - Math.abs(pi - .8) * 1.1 + (s === (this.side ? 1 : -1) ? .6 : 0);
      if (score > bs) { bs = score; best = h; }
    }
    return best;
  }
  // Bending. A line that meets a building wraps the corner: the corner becomes the point you swing from, and it unwraps when you come back.
  // Lines go round things. Each corner remembers which way the line turned there, so it can be wound round and round a beam, over the top and under
  // again, and comes off only by going back the other way.
  #bend(l, x, y, z) {
    if (l.body) { l.pts.length = 0; return; }
    const c = this.city, P = [x, y, z], arr = q => [q.x, q.y, q.z], side = (q, a, f) => { const u = (f + 1) % 3, v = (f + 2) % 3, Q = arr(q), A = arr(a); return (A[u] - Q[u]) * (P[v] - A[v]) - (A[v] - Q[v]) * (P[u] - A[u]); };
    const see = (q, slack) => { const dx = q.x - x, dy = q.y - y, dz = q.z - z, d = len3(dx, dy, dz); if (d < .6) return { clear: true, d }; const h = c.ray(x, y, z, dx / d, dy / d, dz / d, d); return { clear: !h || h.t > d - slack || h.o < 0, h, d }; };
    for (let k = 0; k < 3 && l.pts.length; k++) {
      const a = l.pts[l.pts.length - 1], q = l.pts[l.pts.length - 2] || l, w = len3(q.x - a.x, q.y - a.y, q.z - a.z), e = len3(x - a.x, y - a.y, z - a.z) || 1, back = side(q, a, a.f) * a.s < -.004 * w * e, turn = ((a.x - q.x) * (x - a.x) + (a.y - q.y) * (y - a.y) + (a.z - q.z) * (z - a.z)) / (w * e || 1);
      if (!back && !(turn > -.8 && see(q, .35).clear)) break; l.pts.pop(); l.len += w; if (l.max != null) l.max += w; l.min = Math.max(l.min || 0, l.len * .8);
    }
    for (let k = 0; k < 2 && l.pts.length < 24; k++) {
      const A = l.pts[l.pts.length - 1] || l, s = see(A, k || l.pts.length ? .12 : .5); if (s.clear) break;
      const b = c.cb, o = s.h.o, lo = [b[o], b[o + 1], b[o + 2]], hi = [b[o + 3], b[o + 4], b[o + 5]], Q = arr(A), ax = s.h.nx ? 0 : s.h.ny ? 1 : 2, sg = [s.h.nx, s.h.ny, s.h.nz][ax], hit = [s.h.x, s.h.y, s.h.z]; let best = null, bd = 1e9;
      // the edges round the face it ran into: the shortest way past, but never back the way it came round this same thing
      for (let e = 0; e < 3; e++) if (e !== ax) for (const u of [-1, 1]) {
        if ((e === 1 && u < 0 || ax === 1 && sg < 0) && lo[1] < 1) continue; const q = hit.slice(); q[ax] = sg > 0 ? hi[ax] + .05 : lo[ax] - .05; q[e] = u > 0 ? hi[e] + .05 : lo[e] - .05; const f = 3 - ax - e, t = len3(P[0] - q[0], P[1] - q[1], P[2] - q[2]), w = len3(Q[0] - q[0], Q[1] - q[1], Q[2] - q[2]); q[f] = P[f] + (Q[f] - P[f]) * t / (t + w || 1);
        if (e === 1 && u < 0) { let n = 0; c.query(q[0] - .01, q[1] - .01, q[2] - .01, q[0] + .01, q[1] + .01, q[2] + .01, () => n++); if (n) continue; }
        const L = len3(P[0] - q[0], P[1] - q[1], P[2] - q[2]) + len3(Q[0] - q[0], Q[1] - q[1], Q[2] - q[2]); if (L >= bd) continue; const g = { x: q[0], y: q[1], z: q[2], nx: ax === 0 ? sg : e === 0 ? u : 0, ny: ax === 1 ? sg : e === 1 ? u : 0, nz: ax === 2 ? sg : e === 2 ? u : 0, f, o, lo, hi }; g.s = Math.sign(side(A, g, f)) || 1;
        const near = i => A.lo && A.lo[i] < hi[i] + .3 && A.hi[i] > lo[i] - .3; if (A.f === f && A.s !== g.s && (A.o === o || near((f + 1) % 3) && near((f + 2) % 3))) continue; bd = L; best = g; }
      if (!best) break; const w = len3(best.x - A.x, best.y - A.y, best.z - A.z); if (w < .08 || bd > s.d * 1.6 + 6 || l.pts.length > 5 && l.len - w < 1.6) break;
      l.pts.push(best); l.len = Math.max(1.2, l.len - w); if (l.max != null) l.max = Math.max(1.2, l.max - w); l.min = Math.min(l.min ?? 6, l.len); this.emit('bend');
    }
    const e = l.pts[l.pts.length - 1] || l; l.ax = e.x; l.ay = e.y; l.az = e.z;
  }
  // Over the top: swinging fast on a tight line, the last of the way up is made a little easier, so a good run takes you right round
  #loop(dt) {
    if (this.grounded) return; const p = this.pos, v = this.vel; for (const l of this.lines) { if (!l.on || l.body || !l.bond) continue; const x = p.x - l.ax, y = p.y + 1.4 - l.ay, z = p.z - l.az, d = len3(x, y, z); if (d < 1 || d < l.len * .9 || y < -d * .35) continue; const s = this.speed, r = (v.x * x + v.y * y + v.z * z) / d, t = Math.sqrt(Math.max(0, s * s - r * r)); if (t < 6) continue; const k = Math.min(1, (t - 6) / 5) * Math.min(1, (y / d + .35) * 1.8) * 12.5 * dt; v.y += k; return; }
  }
  attach(i, h, stay = false) {
    if (this.stick && !stay) this.leave(this.stick.x * 5, 5, this.stick.z * 5);
    const p = this.pos, l = this.lines[i], d = len3(h.x - p.x, h.y - p.y - 1.4, h.z - p.z);
    Object.assign(l, { on: true, pts: [], body: null, ax: h.x, ay: h.y, az: h.z, x: h.x, y: h.y, z: h.z, n: { x: h.nx || 0, y: h.ny || 0, z: h.nz || 0 }, len: d, min: Math.max(6, d * .86), t: 0, ft: 0, fly: 0, bond: false, kept: false, going: false, tail: 0, cl: 0, by: null, low: 0 }); this.cling = null; this.zip = null; this.emit('line', i);
    l.loose = this.grounded;   // cast from the ground: the line hangs slack until you jump or run
  }
  liftOff() { this.vel.y = Math.max(this.vel.y, 8.5); this.grounded = false; this.pos.y += .05; }
  // Let fly. The two webs haul you through the gap, faster and faster, and come off your hands as you pass between them.
  sling(dir, c, free = false) {
    const y = free ? Math.max(-.96, Math.min(.96, dir.y)) : Math.max(.3, Math.min(.96, dir.y)), h = Math.hypot(dir.x, dir.z) || 1e-3, k = Math.sqrt(1 - y * y) / h; this.sl = null; this.webbed = null; this.fl = { t: 0, T: .14 + .12 * c, x: dir.x * k, y, z: dir.z * k, s: 15 + 41 * c, c }; for (const l of this.lines) { l.going = false; l.hauled = 0; }
    this.grounded = this.onG = false; this.pos.y += .06; this.air = 0; this.emit('sling', c);
  }
  #fling(dt) {
    const f = this.fl, v = this.vel; f.t += dt; const u = Math.min(1, f.t / f.T), s = f.s * (.22 + .78 * u * u * (3 - 2 * u)); v.x = f.x * s; v.y = f.y * s; v.z = f.z * s; this.state = 'air'; this.air += dt; for (const l of this.lines) if (l.on) { l.t += dt; l.tension = 90 * f.c * (1 - u); l.stretch = f.c * .5 * (1 - u); } this.move(dt); if (u < 1 && this.speed > s * .4 && !this.grounded) return;
    this.fl = null; for (let i = 0; i < 2; i++) { const l = this.lines[i]; if (l.on) { l.on = l.vr = false; l.by = null; this.emit('snap', i); } }
  }
  // The thumb winch: the web winds in and takes you, or whatever is on its end, along with it; or pays out and lets you down.
  reel(l, k, dt, dx, dy, dz, d) {
    const v = this.vel; if (k > 0) { if (d < 1.7) { l.len = l.max = Math.max(l.len, d); return; }
      if (this.grounded) { if (dy / d < .22) { const w = 9 * k, r = (v.x * dx + v.z * dz) / d; if (r < w) { const a = Math.min(w - r, dt * 60); v.x += dx / d * a; v.z += dz / d * a; } l.len = l.max = Math.max(1.5, Math.min(l.len, d)); return; } this.grounded = this.onG = false; this.pos.y += .03; l.loose = false; }
      const s = 14 * k, r = (v.x * dx + v.y * dy + v.z * dz) / d; l.len = l.max = Math.max(1.5, Math.min(l.len, d + .4) - s * dt); if (r < s * .9) { const a = Math.min(s * .9 - r, dt * 55); v.x += dx / d * a; v.y += dy / d * a; v.z += dz / d * a; } l.armed = false; l.tail = (l.tail || 0) * .98;
    } else { if (d > 1 && !this.grounded) { const r = (v.x * dx + v.y * dy + v.z * dz) / d; if (r > 0) { const a = r * Math.min(1, dt * 7); v.x -= dx / d * a; v.y -= dy / d * a; v.z -= dz / d * a; } } l.len = Math.min(170, Math.max(l.len, d - .5) - 12 * k * dt); l.max = Math.max(l.max ?? 0, l.len); }
  }
  // One fist takes a line from the other hand. `t` is how much of it is left hanging between the two.
  grasp(q, by, t) { const l = this.lines[q]; l.by = by; l.low = t; l.cl = 1.5; if (!l.body) { l.max = Math.max(1, (l.max ?? l.len) - t); l.len = Math.max(1, l.len - t); l.min = Math.min(l.min ?? 6, l.len); } }
  // it opens again and the first hand has the weight; what you climbed you keep
  ungrasp(q, h) { const l = this.lines[q]; if (!l.on || l.by == null) return; l.by = null; if (!l.body && h) l.max = (l.max ?? l.len) + (l.low || 0); if (!l.body && h) l.len = Math.max(1.5, Math.min(l.len + (l.low || 0), len3(l.ax - this.pos.x - h.x, l.ay - this.pos.y - h.y, l.az - this.pos.z - h.z))); l.low = 0; }
  // the first hand lets go and the fist keeps the line
  pass(q) { const o = 1 - q; [this.lines[0], this.lines[1]] = [this.lines[1], this.lines[0]]; const l = this.lines[o]; l.by = null; if (!l.body) l.tail += l.low || 0; l.low = 0; l.cl = 1.5; }   // what was between the hands now hangs below
  release(i, boost = true) {
    const l = this.lines[i]; if (!l.on) return; l.on = false;
    if (boost && !this.swinging) { if (this.vel.y > -3) this.vel.y += 4.2; const s = Math.hypot(this.vel.x, this.vel.z); if (s > 2) { const k = Math.min(1.09, 64 / s); this.vel.x *= k; this.vel.z *= k; } this.emit('release', i); }
  }
  startZip(h, obj = null) {
    if (this.stick) this.leave(0, 0, 0);
    this.drop(); this.cling = null; const p = this.pos; let { x, y, z } = h;
    if (!obj && h.ny === 0) { if (h.top - h.y < 4.5) { y = h.top + .1; x -= h.nx * 1; z -= h.nz * 1; } else { x += h.nx * (R + .06); z += h.nz * (R + .06); y -= 1; } }
    this.zip = { x, y, z, obj, n: h, t: 0, top: !obj && (h.ny > 0 || h.top - h.y < 4.5) }; if (this.grounded) this.pos.y += .1; this.grounded = false; this.emit('zip');
  }

  // ---- standing on walls. `stick` is the surface normal; pos is where the feet touch.
  wallNear(i, reach = 1.35) {
    const p = this.pos; if (this.city.ray(p.x, p.y + 1, p.z, 0, 1, 0, 4.2)) return null;   // under a ceiling, jump is just jump: no standing on the furniture or the living-room wall
    let best = null, bs = 1e9; for (const y of [1, .3]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = Math.sin(a), z = Math.cos(a), h = this.city.ray(p.x, p.y + y, p.z, x, 0, z, reach); if (!h || h.ny || h.top < p.y + 2.4) continue; const s = h.t - .45 * (x * (i.look3?.x ?? 0) + z * (i.look3?.z ?? 0)) + (y < 1 ? .3 : 0); if (s < bs) { bs = s; best = h; } } return best;
  }
  // drifting off a wall you keep facing the way you stood, until you land, stick somewhere else or right yourself
  upright() { if (this.keepN) { this.keepN = null; this.turnN = (this.turnN || 0) + 1; } }
  stickTo(h, keep = false) { if (keep) for (const l of this.lines) l.kept = l.on; else this.drop(); this.wr = this.webbed = null; this.keepN = null; this.zip = this.cling = this.sl = null; this.stick = { x: h.nx, y: h.ny, z: h.nz }; Object.assign(this.pos, { x: h.x, y: h.y, z: h.z }); const k = this.vel, d = k.x * h.nx + k.y * h.ny + k.z * h.nz; this.wv = { x: (k.x - d * h.nx) * .5, y: (k.y - d * h.ny) * .5, z: (k.z - d * h.nz) * .5 }; this.wf ||= { x: 0, y: 1, z: 0 }; this.wf = { x: 0, y: h.ny ? 0 : 1, z: h.ny ? 1 : 0 }; this.grounded = false; this.turnN = (this.turnN || 0) + 1; this.emit('stick'); }
  // Going up a wall and there is a cornice or a balcony over your head: reach out round its edge and pull up over it.
  #lip(n) {
    const p = this.pos, c = this.city, B = c.cb, a = c.ray(p.x, p.y + 1, p.z, 0, 1, 0, H - .1); if (!a || a.ny >= 0 || a.o < 0) return false;
    const o = a.o, edge = n.x ? (n.x > 0 ? B[o + 3] : B[o]) : n.z > 0 ? B[o + 5] : B[o + 2], out = (edge - (n.x ? p.x : p.z)) * (n.x || n.z); let top = B[o + 4]; if (out < 0 || out > 1.9 || top - a.y > 1.6) return false;
    const x = n.x ? edge - n.x * .03 : p.x, z = n.z ? edge - n.z * .03 : p.z; for (let k = 0; k < 3; k++) { let t = top; c.query(x - .02, top - .02, z - .02, x + .02, top + .3, z + .02, q => { if (B[q + 4] < top + 1.4) t = Math.max(t, B[q + 4]); }); if (t === top) break; top = t; }
    const X = n.x ? edge + n.x * (R + .03) : p.x, Z = n.z ? edge + n.z * (R + .03) : p.z; let n2 = 0; c.query(X - R * .9, p.y + .1, Z - R * .9, X + R * .9, top + .2, Z + R * .9, () => n2++); if (n2) return false;
    if (n.x) p.x = X; else p.z = Z; this.wallT = 0; this.vault(n, top); return true;
  }
  // ---- running along a wall, for as long as the button is held. Your speed comes with you, and where you look is where you go
  get running() { return !!(this.stick && this.wr); }
  #runOn(i, dt, auto = false) {
    const v = this.vel, sw = this.swinging, s = this.speed; if (this.webbed) { this.webbed.t += dt; if (!sw || this.grounded) this.webbed = null; else if (this.webbed.t < .5) return false; } if (this.wrT > 0 || this.wrOff || this.grounded || i.climb || i.flip || !i.look3 || !sw && (s < 3 || this.air < .2)) return false;
    const h = this.wallNear(i, auto ? .95 : 1.35); if (!h || auto && v.x * h.nx + v.z * h.nz > -1 || this.webbed && v.x * h.nx + v.z * h.nz > -2) return false; const L = i.look3; if (!sw && v.x * h.nx + v.z * h.nz > -.5 && L.x * h.nx + L.z * h.nz > -.3) return false;
    const tx = -h.nz, tz = h.nx, t = v.x * tx + v.z * tz; this.stickTo(h, true); this.wr = { t: 0, s: Math.max(11, Math.min(26, s)), side: Math.abs(t) > 3 ? Math.sign(t) : 0, auto };
    const q = Math.hypot(t, v.y) || 1; this.wv = { x: tx * t, y: v.y, z: tz * t }; if (q < this.wr.s * .5) this.wv.y = this.wr.s * .6; return true;
  }
  #steer(dt, i, n) { // look along the wall to run along it, up to climb it, down to come down it; square on to it, you carry on the way you were going, or up
    const r = this.wr, w = this.wv, L = i.look3, tx = -n.z, tz = n.x, t = L.x * tx + L.z * tz, flat = Math.hypot(L.x, L.z) || 1e-3, turned = Math.abs(t) / flat, go = w.x * tx + w.z * tz; r.t += dt;
    if (turned > .3) r.side = Math.sign(t); else if (Math.abs(go) > 2) r.side = Math.sign(go);
    const p = Math.asin(Math.max(-1, Math.min(1, L.y))), e = Math.sign(p) * Math.min(Math.PI / 2, Math.max(0, Math.abs(p) - .14) * 1.7), along = r.side * Math.cos(e) * Math.max(Math.min(1, Math.max(0, turned - .15) / .3), 1 - Math.min(1, Math.abs(Math.sin(e)) * 2.5)); let y = Math.sin(e); if (!r.side && Math.abs(y) < .2) y = 1;
    const m = Math.hypot(along, y) || 1, a = along / m, b = y / m, top = b > 0 ? 16 - 2.5 * b : 16 - 4 * b; r.s += (top - r.s) * (1 - Math.exp(-dt * (r.s > top ? .7 : 3))); const k = 1 - Math.exp(-dt * 6); w.x += (tx * a * r.s - w.x) * k; w.y += (b * r.s - w.y) * k; w.z += (tz * a * r.s - w.z) * k;
  }
  leave(vx, vy, vz, keep = false) { this.wr = null; this.wrT = .35; const n = this.stick, p = this.pos; if (!n) return; if (keep) { this.keepN = n; const q = this.body.L / 2; p.x += n.x * q; p.y += n.y * q - this.reachOf(this.body.u.y); p.z += n.z * q; this.stick = null; this.wall = null; this.wallT = 0; Object.assign(this.vel, { x: vx, y: vy, z: vz }); this.air = .3; this.emit('unstick'); return; } p.x += n.x * (R + .08); p.z += n.z * (R + .08); { const f = this.city.floorBelow(p.x, p.y + .2, p.z); p.y += n.y < 0 ? -H - .1 : n.y > 0 ? .02 : -.7; if (p.y < f && f < p.y + 1) p.y = f; } this.stick = null; this.wall = null; this.wallT = 0; Object.assign(this.vel, { x: vx, y: vy, z: vz }); this.air = .3; this.turnN++; this.emit('unstick'); }
  #onWall(dt, i) {
    let n = this.stick; const w = this.wv, p = this.pos, L = i.look3, U = i.up3 || { x: 0, y: 1, z: 0 }, c = this.city, face = -(L.x * n.x + L.y * n.y + L.z * n.z);
    let fx = L.x + U.x * face, fy = L.y + U.y * face, fz = L.z + U.z * face, d = fx * n.x + fy * n.y + fz * n.z; fx -= n.x * d; fy -= n.y * d; fz -= n.z * d; d = len3(fx, fy, fz) || 1; fx /= d; fy /= d; fz /= d; const rx = fy * n.z - fz * n.y, ry = fz * n.x - fx * n.z, rz = fx * n.y - fy * n.x;
    if (this.wr && i.climb) { this.wr = null; this.turnN++; }
    if (this.wr && i.glide) this.wr.auto = false; if (this.wr && !i.glide && !(this.wr.auto && this.swinging)) { if (this.wr.t < .22 && !this.wr.auto) { this.wr = null; this.turnN++; } else { this.emit('jump'); return this.leave(n.x * 5.5 + w.x, w.y * .8 + 4.5, n.z * 5.5 + w.z); } }   // a tap still just stands you on the wall
    if (this.wr) this.#steer(dt, i, n); else {
    const mag = Math.min(1, Math.hypot(i.sx, i.sy)), top = 12.5, k = 1 - Math.exp(-dt * (mag > .1 ? 8 : 13)); w.x += ((fx * i.sy + rx * i.sx) * top - w.x) * k; w.y += ((fy * i.sy + ry * i.sx) * top - w.y) * k; w.z += ((fz * i.sy + rz * i.sx) * top - w.z) * k; }
    if (i.climb) { const q = i.climb, e = q.x * n.x + q.y * n.y + q.z * n.z; w.x = q.x - n.x * e; w.y = q.y - n.y * e; w.z = q.z - n.z * e; }   // hand over hand along the wall
    if (i.jump) { i.jump = false; this.wrOff = true; this.emit('jump'); return this.leave(n.x * 6.5 + L.x * 6 + w.x * .9, n.y * 6.5 + Math.max(2, L.y * 6 + 4) + w.y * .9, n.z * 6.5 + L.z * 6 + w.z * .9); }
    if (i.dive || this.dodge > .28) return this.leave(n.x * 3 + w.x, w.y, n.z * 3 + w.z);
    for (const l of this.lines) if (l.on && !l.vr && !l.body) { l.t += dt; this.#bend(l, p.x + n.x, p.y + n.y, p.z + n.z); l.len = len3(l.ax - p.x, l.ay - p.y - 1.4, l.az - p.z); l.min = Math.max(6, l.len * .86); }   // a web you came in on runs out behind you, and has you again when you leave
    if (i.hands && i.wind > 0) { const L = this.lines.find((l, q) => l.on && l.bond && !l.body && i.hands[q]); if (L) { const x = L.ax - p.x, y = L.ay - p.y - 1, z = L.az - p.z, D = len3(x, y, z) || 1; this.webbed = { t: 0 }; return this.leave(x / D * 7 + n.x * 4, y / D * 7 + 1.5, z / D * 7 + n.z * 4); } }   // wind in and the web lifts you off the wall
    // a web from each hand and you are the stone, on a wall as on the ground
    const pair = i.hands && !this.wr && this.lines.every((l, q) => l.on && l.bond && !l.body && i.hands[l.by ?? q]); if (pair) { for (let q = 0; q < 2; q++) { const l = this.lines[q], h = i.hands[l.by ?? q]; l.t += dt; this.#bend(l, p.x + h.x, p.y + h.y, p.z + h.z); l.len = l.max = len3(l.ax - p.x - h.x, l.ay - p.y - h.y, l.az - p.z - h.z); } this.#draw(dt, i); if (!this.stick) return; const k = 1 - .8 * (this.sl?.c || 0); w.x *= k ** (dt * 9); w.y *= k ** (dt * 9); w.z *= k ** (dt * 9); } else if (this.sl) this.sl = null;
    if (i.hands && !pair) for (let q = 0; q < 2; q++) { const l = this.lines[q], h = i.hands[l.by ?? q]; if (!l.on || !h || l.body) continue; l.t += dt; if (i.wind < 0) this.reel(l, i.wind, dt, 0, 0, 0, l.len); if (this.wr && l.bond && !l.kept && l.t > .12) { this.webbed = { t: 0 }; this.emit('jump'); this.leave(n.x * 6 + w.x, Math.max(2, w.y * .8 + 3), n.z * 6 + w.z); l.len = l.max = Math.max(3, len3(l.ax - p.x - h.x, l.ay - p.y - h.y, l.az - p.z - h.z)); return; } this.#bend(l, p.x + h.x, p.y + h.y, p.z + h.z); const x = l.ax - p.x - h.x, y = l.ay - p.y - h.y, z = l.az - p.z - h.z, D = len3(x, y, z) || 1, pull = -(h.vx * x + h.vy * y + h.vz * z) / D; l.len = l.max = D; l.tension = l.kept ? 5 : 0; if (pull < .6 && l.t > .2) l.armed = true; if (l.armed && pull > (l.kept ? 2.8 : 1.6)) { const s = Math.min(38, pull * i.arm); return this.leave(x / D * s + n.x * 2 + w.x, y / D * s + 1, z / D * s + n.z * 2 + w.z); } }
    let left = len3(w.x, w.y, w.z) * dt; const steps = Math.max(1, Math.ceil(left / .14)); left /= steps;
    for (let q = 0; q < steps; q++) {
      n = this.stick; const s = len3(w.x, w.y, w.z); if (s > .02) {
        const dx = w.x / s, dy = w.y / s, dz = w.z / s, a = c.ray(p.x + n.x * .5, p.y + n.y * .5, p.z + n.z * .5, dx, dy, dz, left + .38);
        if (a && a.ny < 0 && dy > .3 && Math.abs(n.y) < .5 && a.o >= 0) { const B = c.cb, o = a.o, f = n.x ? (n.x > 0 ? B[o + 3] : B[o]) : n.z > 0 ? B[o + 5] : B[o + 2], over = Math.abs(f - (n.x ? p.x : p.z)); if (over < 1.7) { if (n.x) p.x = f; else p.z = f; p.y = B[o + 1] + .08; this.step = .3; continue; } }
        if (a && a.ny < 0 && this.wr) return this.leave(n.x * 4 + w.x * .5, -1, n.z * 4 + w.z * .5);
        if (a) { // an inside corner, or the pavement: carry on up the next surface
          Object.assign(p, { x: a.x, y: a.y, z: a.z }); if (a.ny > 0) { this.stick = null; this.turnN++; this.grounded = true; p.x += n.x * (R + .05); p.z += n.z * (R + .05); Object.assign(this.vel, { x: n.x * s * .6, y: 0, z: n.z * s * .6 }); this.emit('unstick'); return; }
          Object.assign(w, { x: n.x * s, y: n.y * s, z: n.z * s }); this.stick = { x: a.nx, y: a.ny, z: a.nz }; this.turnN++; continue;
        }
        p.x += dx * left; p.y += dy * left; p.z += dz * left;
        const g = c.ray(p.x + n.x * .4, p.y + n.y * .4, p.z + n.z * .4, -n.x, -n.y, -n.z, .75); if (g) { Object.assign(p, { x: g.x, y: g.y, z: g.z }); continue; }
        if (dy < -.3 && Math.abs(n.y) < .5) { const b = c.ray(p.x + n.x * .1, p.y - .1, p.z + n.z * .1, -n.x, 0, -n.z, 1); if (b && Math.abs(b.ny) < .5) { Object.assign(p, { x: b.x, y: b.y, z: b.z }); continue; } }
        // past an edge. Running takes you off it; walking takes you round it.
        if ((this.wr ? dy < .6 : i.runOff) && s > 6.5 && !i.climb) { const v = { ...w }; return this.leave(v.x * 1.05 + n.x * 1.5, v.y * 1.05 + (dy > .5 ? 2.5 : 1), v.z * 1.05 + n.z * 1.5, !this.wr); }
        const e = c.ray(p.x - n.x * .22 + dx * .12, p.y - n.y * .22 + dy * .12, p.z - n.z * .22 + dz * .12, -dx, -dy, -dz, 1.1);
        if (e) { Object.assign(p, { x: e.x, y: e.y, z: e.z }); if (e.ny > 0) { this.stick = null; this.turnN++; this.grounded = true; p.x -= n.x * (R + .1); p.z -= n.z * (R + .1); Object.assign(this.vel, { x: -n.x * s * .7, y: 0, z: -n.z * s * .7 }); this.emit('unstick'); return; } Object.assign(w, { x: -n.x * s, y: -n.y * s, z: -n.z * s }); this.stick = { x: e.nx, y: e.ny, z: e.nz }; this.turnN++; }
        else { p.x -= dx * left; p.y -= dy * left; p.z -= dz * left; w.x = w.y = w.z = 0; }
      }
    }
    Object.assign(this.vel, w); const s = len3(w.x, w.y, w.z); n = this.stick; this.state = s > .8 ? 'run' : 'idle'; if (s > .6) { const f = this.wf, k = 1 - Math.exp(-dt * 10); f.x += (w.x / s - f.x) * k; f.y += (w.y / s - f.y) * k; f.z += (w.z / s - f.z) * k; } const f = this.wf, e = f.x * n.x + f.y * n.y + f.z * n.z; f.x -= n.x * e; f.y -= n.y * e; f.z -= n.z * e; const m = len3(f.x, f.y, f.z); if (m > .05) { f.x /= m; f.y /= m; f.z /= m; } this.yaw = Math.abs(n.y) > .5 ? this.yaw : Math.atan2(-n.x, -n.z);
  }

  // a web in flight holds nothing yet: it pays out as it goes, and bites when it gets there
  #fly(dt) { for (let q = 0; q < 2; q++) { const l = this.lines[q]; if (l.on && l.by == null && l.cl > 0) l.cl -= dt; if (!l.on || l.bond) continue; l.ft += dt; if (l.ft >= l.fly) { l.bond = true; if (l.fly) this.emit('bond', q); } } }
  update(dt, i) {
    this.hop = !!(i.glide || i.jump); this.#fly(dt); this.#sway(dt); if (this.holds) { if (this.#onLine(dt, i)) return; }
    this.crawling = !this.stick && this.city.crawl(this.pos); if (!i.hands) { if (this.crawling) { if (this.body.L > .73) this.tilt(UP, .72); } else if (this.body.L < .9) this.tilt(UP, H); }
    this.hurtT += dt; this.dodge = Math.max(0, this.dodge - dt); this.wallT -= dt; this.wrT = Math.max(0, (this.wrT || 0) - dt); if (!i.glide) this.wrOff = false;
    if (this.hurtT > 5) this.hp = Math.min(this.maxHp, this.hp + dt * 14);
    const swung = !i.glide && this.speed > 7.5 && this.air > .12 && this.lines.some(l => l.on && l.bond && !l.loose && !l.body);   // swing into a wall with a web in your hand and your feet take over
    if ((i.glide || swung) && !this.stick && !this.zip && !this.fl && this.#runOn(i, dt, swung)) { i.jump = false; return; }
    if (i.jump && !this.stick && !this.zip && !this.fl && i.look3) { const h = this.wallNear(i, i.hands ? 1.35 : .85); if (h && (i.hands || -(h.nx * (i.mx || i.look3.x) + h.nz * (i.mz || i.look3.z)) > .35)) { i.jump = false; this.stickTo(h, true); return; } }
    if (this.fl) { this.hands = i.hands || this.hands; return this.#fling(dt); }
    if (this.keepN && (this.grounded || this.zip)) this.upright();
    if (this.stick) return this.#onWall(dt, i);   // gripping keeps you standing as you are
    const v = this.vel, p = this.pos, mag = Math.hypot(i.mx, i.mz), W = mag > .1;
    if (i.hands) return this.#vr(dt, i, W);
    if (this.zip) return this.#zip(dt);
    if (i.jump && this.cling) { v.x = this.cling.x * 8; v.z = this.cling.z * 8; v.y = 11; this.cling = null; this.emit('jump'); i.jump = false; }
    if (this.cling) {
      const n = this.cling, into = -(i.mx * n.x + i.mz * n.z);
      if (i.dive || into < -.55 && W) { this.cling = null; v.x = n.x * 3; v.z = n.z * 3; }
      else { v.x = -n.x * 2 + (n.x ? 0 : i.mx * 5); v.z = -n.z * 2 + (n.z ? 0 : i.mz * 5); v.y = into > .3 ? 8 : 0; this.state = 'cling'; this.move(dt); if (this.wallT < -.05 || this.grounded) { if (v.y > 1) v.y = 6; this.cling = null; } return; }
    }
    if (this.dodge > .28) { /* keep dash velocity */ }
    else if (this.grounded) {
      this.sliding = false; if (this.body.L < 1.7 && !this.crawling) this.tilt(UP, H); const top = 15 * mag * (this.stair ? .45 : 1), k = 1 - Math.exp(-dt * (W ? 7 : 11)); v.x += (i.mx * (this.stair ? 6.8 : 15) - v.x) * k; v.z += (i.mz * (this.stair ? 6.8 : 15) - v.z) * k; this.state = W && top > 1 ? 'run' : 'idle';
      if (i.jump) { v.y = 12.2 + this.pop; this.grounded = false; this.emit('jump'); }
    } else {
      this.air += dt;
      const wallrun = this.wallT > 0 && this.wall && -(i.mx * this.wall.x + i.mz * this.wall.z) > .3 && !(i.reel && (i.reel[0] || i.reel[1]));
      if (wallrun && this.swinging) { this.release(0, false); this.release(1, false); v.y = Math.max(v.y, Math.min(16, this.speed * .5)); }
      if (wallrun) {
        v.y += (12.5 - v.y) * Math.min(1, dt * 7); v.x += (-this.wall.x * 3 + (this.wall.x ? 0 : i.mx * 9) - v.x) * Math.min(1, dt * 9); v.z += (-this.wall.z * 3 + (this.wall.z ? 0 : i.mz * 9) - v.z) * Math.min(1, dt * 9); this.state = 'wall'; if (this.#lip(this.wall)) return this.move(dt);
        if (i.jump) { v.x = this.wall.x * 11; v.z = this.wall.z * 11; v.y = 12; this.wallT = 0; this.emit('jump'); }
      } else if (this.swinging) this.#swingForces(dt, i, W);
      else if (i.glide && this.air > .22) this.#glide(dt, i, W);
      else {
        v.y -= G * (i.dive ? 1.7 : 1) * dt; this.state = i.dive ? 'dive' : 'air';
        const a = i.dive ? 8 : 16; if (W) { const s = Math.hypot(v.x, v.z); v.x += i.mx * a * dt; v.z += i.mz * a * dt; const n = Math.hypot(v.x, v.z), cap = Math.max(17, s); if (n > cap) { v.x *= cap / n; v.z *= cap / n; } }
        const lim = i.dive ? 74 : 56; if (v.y < -lim) v.y = -lim;
      }
      const d = 1 - (this.swinging ? .02 : .05) * dt; v.x *= d; v.z *= d;
    }
    this.move(dt);
    const s = Math.hypot(v.x, v.z); if (s > 1.2) { let d = Math.atan2(v.x, v.z) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 10); }
  }
  // ---- VR. Every line ends at the real hand, so moving the hand moves the body.
  // Where a hand is pointing, or the nearest sensible hook if it just misses. Assist never drags the aim down to the street.
  aim(o, d, assist = .6, max = 170) {
    const c = this.city, hit = c.ray(o.x, o.y, o.z, d.x, d.y, d.z, max); if (hit && hit.t > 1.2) return hit;
    if (assist > 0) { const near = this.#nearMiss(o, d, assist, max); if (near) return near; }
    return null;
  }
  #nearMiss(o, d, assist, max) {
    const c = this.city;
    const h = Math.hypot(d.x, d.z) || 1e-3, r = [-d.z / h, 0, d.x / h], u = [r[1] * d.z - r[2] * d.y, r[2] * d.x - r[0] * d.z, r[0] * d.y - r[1] * d.x], s = u[1] < 0 ? -1 : 1;
    max = Math.min(max, 105); for (const [a, n] of [[.07, 6], [.15, 8], [.25, 10], [.36, 12]]) { if (a > .1 + assist * .3) break; let best = null; for (let k = 0; k < n; k++) { const t = k / n * 6.283, x = Math.cos(t) * a, y = Math.sin(t) * a * s, vx = d.x + r[0] * x + u[0] * y, vy = d.y + u[1] * y, vz = d.z + r[2] * x + u[2] * y, l = len3(vx, vy, vz), q = c.ray(o.x, o.y, o.z, vx / l, vy / l, vz / l, max); if (q && q.t > 4 && q.y > o.y + 2 && (!best || q.t < best.t)) best = q; } if (best) return best; }
    return null;
  }
  cast(i, h, hand) {
    const p = this.pos, d = len3(p.x + hand.x - h.x, p.y + hand.y - h.y, p.z + hand.z - h.z);
    Object.assign(this.lines[i], { on: true, vr: true, loose: false, armed: false, pts: [], body: h.body || null, ax: h.x, ay: h.y, az: h.z, x: h.x, y: h.y, z: h.z, top: h.top, n: { x: h.nx || 0, y: h.ny || 0, z: h.nz || 0 }, wall: h.ny === 0, len: d, t: 0, ft: 0, fly: 0, bond: false, kept: false, going: false, tail: 0, cl: 0, tension: 0, pull: 0, by: null, low: 0, max: d, f: null }); this.emit('line', i);
  }
  letGo(i) {   // you keep exactly the speed you had
    const l = this.lines[i]; if (!l.on) return false; if (this.fl) return false; if (this.sl && this.sl.c > .1 && (this.grounded || this.stick)) { if (l.going) return false; l.going = true; this.sl.wait = .3; return true; }   // loaded: wait for the other hand
    l.on = l.vr = l.going = false; l.by = null; this.emit('release', i); return true;
  }
  #vr(dt, i, W) {
    const v = this.vel; this.hands = i.hands; this.arm = i.arm; this.zip = this.cling = null;
    if (i.climb) { const m = this.climbing ? 1 : .3; v.x += (i.climb.x - v.x) * m; v.y += (i.climb.y - v.y) * m; v.z += (i.climb.z - v.z) * m; this.climbing = true; this.state = 'climb'; this.grounded = false; this.air = 1; return this.move(dt); }
    this.climbing = false; const sw = this.swinging; if (!this.grounded) this.sliding = false;
    if (this.over) { const o = this.over; o.t -= dt; if (this.pos.y > o.top + .02) { v.x = -o.n.x * 3.4; v.z = -o.n.z * 3.4; this.over = null; } else { v.x = -o.n.x * 1.5; v.z = -o.n.z * 1.5; if (o.t < 0) this.over = null; } }
    if (this.dodge > .28) { /* keep dash velocity */ }
    else if (this.grounded && !i.jump && i.flip && (this.body.u.y < .85 || i.slide)) this.#slide(dt, i, W);
    else if (this.grounded) {
      this.sliding = false; const s = Math.hypot(v.x, v.z), k = 1 - Math.exp(-dt * (s > 9 ? 1.5 : W ? 9 : 12)); const go = this.stair ? 3.6 : 6.5; v.x += (i.mx * go - v.x) * k; v.z += (i.mz * go - v.z) * k; this.state = W ? 'run' : 'idle'; // fast landings slide
      if (i.jump) { v.y = 9.5 + this.pop; this.grounded = false; this.emit('jump'); }
    } else if (i.glide && !sw && this.air > .22) { this.air += dt; this.#glide(dt, i, W); }
    else {
      this.air += dt; this.state = sw ? 'swing' : i.dive ? 'dive' : 'air'; v.y -= (i.dive && !sw ? 24 : sw ? 14.5 : v.y > 0 ? 12.5 : 11) * dt; if (!i.dive && v.y < -38) v.y += (-38 - v.y) * Math.min(1, dt * 1.5);   // light on the way up, lighter on the way down
      if (W) { // the stick steers: it bends your path, builds a little speed, and brakes when held against you
        const mag = Math.min(1, Math.hypot(i.mx, i.mz)), s = Math.hypot(v.x, v.z), dir = Math.atan2(i.mx, i.mz), along = s > .5 ? (v.x * i.mx + v.z * i.mz) / s : mag; if (s > 3) { let d = dir - Math.atan2(v.x, v.z); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.2) { const t = Math.sign(d) * Math.min(Math.abs(d), (sw ? .75 : 1.25) * mag * dt), c = Math.cos(t), n = Math.sin(t), x = v.x; v.x = x * c + v.z * n; v.z = v.z * c - x * n; } }
        const a = along < -.2 ? 9 : (sw ? 3.5 : 9) * Math.max(0, Math.min(1, ((sw ? 26 : 15) - s) / 8)); v.x += i.mx * a * dt; v.z += i.mz * a * dt;
      }
      const sp = this.speed; if (sp > 42) { const k = 1 - Math.min(.5, (sp - 42) * .02 * dt); v.x *= k; v.y *= k; v.z *= k; }
    }
    if (i.press) for (const q of i.press) this.#press(dt, q);
    this.#draw(dt, i);
    // whichever fist is nearest the wall carries the weight
    for (let q = 0; q < 2; q++) {
      const l = this.lines[q], h = i.hands[l.by ?? q]; if (!l.on || !h) continue; l.t += dt; if (l.body) continue; if (!l.bond) { l.len = l.max = len3(l.ax - this.pos.x - h.x, l.ay - this.pos.y - h.y, l.az - this.pos.z - h.z); l.f = null; continue; }
      // turning over swings your hand round you. That is not a pull: pay the line out and take it in to match, so it hangs from your middle
      const f = l.f, w = l.by ?? q; if (f && f.w === w && (i.flip || this.tilted)) { const X = l.ax - this.pos.x - h.x, Y = l.ay - this.pos.y - h.y, Z = l.az - this.pos.z - h.z, n = len3(X, Y, Z) || 1, k = ((h.x - f.x - h.vx * dt) * X + (h.y - f.y - h.vy * dt) * Y + (h.z - f.z - h.vz * dt) * Z) / n; if (Math.abs(k) < 1) { l.len = Math.max(1.5, l.len - k); l.max = Math.max(1.5, l.max - k); } } l.f = { x: h.x, y: h.y, z: h.z, w };
      this.#bend(l, this.pos.x + h.x, this.pos.y + h.y, this.pos.z + h.z); const dx = l.ax - this.pos.x - h.x, dy = l.ay - this.pos.y - h.y, dz = l.az - this.pos.z - h.z, d = len3(dx, dy, dz) || 1; if (i.wind) this.reel(l, i.wind, dt, dx, dy, dz, d);
      if (i.haul?.[q] && l.by != null) { const m = i.haul[q], was = l.len, G = this.grounded; l.len = Math.max(1.2, Math.min(l.len, d) - m * (G ? 1.5 : 1.25)); if (!G) { const w = Math.min(3, m * 5.5); v.x += dx / d * w; v.y += dy / d * w; v.z += dz / d * w; } l.max = Math.min(l.max, Math.max(l.len, 1.5)); l.tail += Math.max(0, was - l.len); if (G && dy > 1.5 && m > .01) { this.grounded = this.onG = false; this.pos.y += .02; } if (G) { v.x += dx / d * m * 7; v.y += dy / d * m * 9; v.z += dz / d * m * 7; } }   // the web comes in through your fist and hangs down behind
      // a sharp tug with the second fist: off you go, up the line
      if (i.yank?.[q]) { const s = Math.min(20, 4 + i.yank[q] * this.arm * .7), r = (v.x * dx + v.y * dy + v.z * dz) / d, e = Math.max(s * .45, s - Math.max(0, r) * .5) - Math.min(0, r) * .6; v.x += dx / d * e; v.y += dy / d * e + 1.5; v.z += dz / d * e; if (this.grounded) { this.grounded = this.onG = false; this.pos.y += .02; } }
      // a hard pull near the top of a wall carries you over the edge
      if (l.wall && !l.pts.length && d < 4.5 && (l.pull || 0) > 1.5 && l.top - l.y < 5 && l.top > this.pos.y) { v.y = Math.max(v.y, Math.sqrt(27 * (l.top - this.pos.y + .9))); this.letGo(q, 0); this.emit('mantle', q); continue; }
    }
    this.move(dt);
  }
  // Slingshot. Standing, with a web from each hand to something ahead, you are the stone: back away or haul your arms in and the webs stretch, pull
  // harder and drag at your feet. Open both hands together and they throw you. You fly from your hands to the middle of the two webs, so low hands go high.
  #draw(dt, i) {
    const L = this.lines, p = this.pos, v = this.vel, h = i.hands, both = L.every(l => l.on && l.bond && !l.body) && h[0] && h[1], end = () => { this.sl = null; for (let q = 0; q < 2; q++) { const l = L[q]; l.stretch = 0; if (l.on && l.going) { l.on = l.vr = l.going = false; l.by = null; this.emit('release', q); } } };
    const W = this.stick; if (!this.grounded && !W || !both) { if (this.sl) end(); return; }
    const m = k => (h[0][k] + h[1][k]) / 2, x = (L[0].x + L[1].x) / 2 - p.x - m('x'), y = (L[0].y + L[1].y) / 2 - p.y - m('y'), z = (L[0].z + L[1].z) / 2 - p.z - m('z'), D = len3(x, y, z), f = Math.hypot(x, z); if (D < 3 || f < 1.5 && !W) { if (this.sl) end(); return; }
    const d = { x: x / D, y: y / D, z: z / D }, X = x / f, Z = z / f, s = this.sl ||= { x: p.x, y: p.y, z: p.z, h: h.map(q => ({ x: q.x, y: q.y, z: q.z })), c: 0, d }, arm = [0, 1].reduce((t, k) => t + (s.h[k].x - h[k].x) * d.x + (s.h[k].y - h[k].y) * d.y + (s.h[k].z - h[k].z) * d.z, 0) / 2;
    let back = W ? (s.x - p.x) * d.x + (s.y - p.y) * d.y + (s.z - p.z) * d.z : (s.x - p.x) * X + (s.z - p.z) * Z; if (back < 0) { s.x = p.x; s.y = p.y; s.z = p.z; back = 0; } if (arm < -.05) for (let k = 0; k < 2; k++) for (const q of ['x', 'y', 'z']) s.h[k][q] += (h[k][q] - s.h[k][q]) * Math.min(1, dt * 6);   // step up or reach out and it starts afresh from there
    if (L.every(l => l.going)) { if (!W) return this.sling(s.d, s.c); // off a wall you may go any way but into it
      const q = { ...s.d }, k = q.x * W.x + q.y * W.y + q.z * W.z; if (k < .3) { q.x += W.x * (.3 - k); q.y += W.y * (.3 - k); q.z += W.z * (.3 - k); } const n = len3(q.x, q.y, q.z) || 1, c = s.c; this.leave(0, 0, 0); return this.sling({ x: q.x / n, y: q.y / n, z: q.z / n }, c, true); } if (L.some(l => l.going)) { if ((s.wait -= dt) < 0) return end(); return; }
    const want = Math.min(1, back / 4.2 + Math.max(0, arm - .04) / .5 * .6); s.c += (want - s.c) * (1 - Math.exp(-dt * (want > s.c ? 14 : 9))); s.d = d; const c = s.c, o = W ? 0 : -(v.x * X + v.z * Z); if (o > 0) { const k = back > 4.2 ? 1 : 1 - Math.exp(-dt * 11 * c * c); v.x += X * o * k; v.z += Z * o * k; }   // the further back, the harder each step
    for (const l of L) { l.tension = c * 90; l.stretch = c * .6; }
  }
  // A springy line. It stretches as it takes your weight instead of stopping you dead, and turns your fall into forward speed.
  #spring(l, q, h) {
    const f = this.hands[l.by ?? q], p = this.pos, v = this.vel; if (!f) return; const dx = p.x + f.x - l.ax, dy = p.y + f.y - l.ay, dz = p.z + f.z - l.az, d = len3(dx, dy, dz) || 1, nx = dx / d, ny = dy / d, nz = dz / d, ho = f.vx * nx + f.vy * ny + f.vz * nz; l.pull = ho;
    let r = v.x * nx + v.y * ny + v.z * nz; const add = a => { v.x += nx * a; v.y += ny * a; v.z += nz * a; r += a; };
    if (ho < .7 && l.t > .2) l.armed = true; l.hauled = Math.max(0, (l.hauled || 0) - h);   // the flick of the cast is not a pull
    const up = l.by != null || l.cl > 0 || l.tail > .1; if (!this.sl && l.armed && ho > (up ? 3.4 : this.onG ? 1.7 : 1.9)) {   // hand over hand you climb at the pace of your arms; only a real snatch throws you
      l.hauled = .45;   // a deliberate yank, and the line winds in behind it
      const want = -Math.min(6 + this.arm * 5, ho * this.arm); if (r > want) { add(Math.max(-(this.onG ? 200 : 25 + this.arm * 12) * h, (want - r) * Math.min(1, h * 10)));   // it builds over the stroke, so you feel the effort
        if (this.onG && v.y > 1.2) { this.onG = false; p.y += .02; } } }   // arm strength
    if (this.onG) { // standing: closer in, the line is taken up; walk away and it runs out at the length you shot it, with a little give
      const over = d - l.max, H = len3(dx, 0, dz), give = this.sl ? 6.5 : .9; l.len = Math.min(d, l.max); if (over <= 0 || H < .3) { if (!this.sl) l.tension = 0; return; }
      const X = dx / H, Z = dz / H, o = v.x * X + v.z * Z; if (o > 0 && !this.sl) { const k = Math.min(1, over / give); v.x -= X * o * k; v.z -= Z * o * k; } if (!this.sl) { l.tension = Math.min(45, over * 50); v.x -= X * over * 26 * h; v.z -= Z * over * 26 * h; }
      const top = l.max + give; if (d > top && Math.abs(dy) < top) { const e = H - Math.sqrt(top * top - dy * dy); p.x -= X * e; p.z -= Z * e; } return; }
    l.max = Math.max(l.len, 1.5);
    if (d < l.len) { if (l.hauled > 0) l.len = Math.max(d, l.len - 24 * h); l.tension = l.stretch = 0; return; }   // slack is slack
    // Elastic by length, like real cord: a long line gives metres, a short one bites. Lightly damped, so it stretches, holds, and gives the energy back.
    const e = d - l.len, K = Math.max(up ? 95 : 8, Math.min(70, 560 / Math.max(6, l.len))), cap = 85 * h, back = Math.min(cap, K * e * h), r0 = r; add(-back); add(-Math.max(-cap, Math.min(cap - back, (up ? 1.3 : .42) * Math.sqrt(K) * r0 * h))); l.stretch = e / Math.max(6, l.len);
    const lim = 4 + l.len * .2; if (e > lim) { const o = e - lim; p.x -= nx * o; p.y -= ny * o; p.z -= nz * o; if (r > 0) add(-r); } l.tension = K * e;   // metres per second squared: about 16 is your own weight
  }
  #swingForces(dt, i, W) {
    const v = this.vel, s = this.speed; this.state = 'swing'; v.y -= G * (v.y < 0 ? 1.18 : .92) * dt;
    if (W) { const a = 10; v.x += i.mx * a * dt; v.z += i.mz * a * dt; }
    if (s > 3 && s < 40 && W) { const k = 1 + dt * .22; v.x *= k; v.z *= k; }
    if (this.speed > 64) { const k = 64 / this.speed; v.x *= k; v.y *= k; v.z *= k; }
    for (let q = 0; q < 2; q++) {
      const l = this.lines[q]; if (!l.on) continue; l.t += dt; this.#bend(l, this.pos.x, this.pos.y + 1.4, this.pos.z); const reel = i.reel?.[q] || 0;
      if (reel) { const dx = l.ax - this.pos.x, dy = l.ay - this.pos.y - 1.4, dz = l.az - this.pos.z, n = len3(dx, dy, dz) || 1; v.x += dx / n * 34 * reel * dt; v.y += dy / n * 40 * reel * dt; v.z += dz / n * 34 * reel * dt; l.len = Math.max(3, Math.min(l.len, n)); }
      else { const floor = Math.max(0, this.pos.y > 30 ? 0 : 0); if (l.len > l.min && l.t < .8) l.len -= dt * 18; if (l.ay - l.len < floor + 4.5) l.len = Math.max(l.ay - floor - 4.5, l.len - dt * 26, 5); }
    }
  }
  // Gliding on the cloth under your arms. Speed is what holds you up: look down and you trade height for it, look up and you trade it back, run
  // out of it and the wings drop you. Hold your arms wide for lift, and tip them like an aeroplane to turn.
  #glide(dt, i, W) {
    const v = this.vel, L = i.look3 || i.look || { x: Math.sin(this.yaw), y: 0, z: Math.cos(this.yaw) }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), cl = (x, a, b) => Math.max(a, Math.min(b, x)), h = i.hands, ly = Math.atan2(L.x, L.z), flat = Math.hypot(v.x, v.z); if (this.state !== 'glide') { this.bank = 0; this.span = .4; this.emit('glide'); } this.state = 'glide';
    let s = Math.max(1, len3(v.x, v.y, v.z)), a = flat > 1 ? Math.atan2(v.x, v.z) : ly, g = Math.asin(cl(v.y / s, -1, 1)), bank = 0, span = 1;
    if (h?.[0] && h[1]) { const m = Math.hypot(L.x, L.z) || 1, x = Math.abs(((h[1].x - h[0].x) * -L.z + (h[1].z - h[0].z) * L.x) / m); bank = Math.atan2(h[0].y - h[1].y, Math.max(.4, x)); bank = Math.sign(bank) * Math.max(0, Math.abs(bank) - .09); span = cl((x - .3) / .75, 0, 1); }
    else bank = -cl(wrap((W ? Math.atan2(i.mx, i.mz) : ly) - a) * 1.3, -.95, .95);
    const e = 1 - Math.exp(-dt * 7); this.bank += (cl(bank, -1.15, 1.15) - this.bank) * e; this.span += (span - this.span) * e; bank = this.bank; const o = this.span, tb = Math.tan(bank);
    a -= cl(tb * 15 / Math.max(9, s) * 1.35, -1.9, 1.9) * dt;
    if (h) { const c = Math.max(0, 1 - Math.abs(bank) / .2); a += cl(wrap(ly - a), -1, 1) * .8 * c * dt; if (W) a += cl(wrap(Math.atan2(i.mx, i.mz) - a) * 2, -1.3, 1.3) * dt; }   // arms level: you drift round to where you look
    const p = Math.asin(cl(L.y, -1, 1)); let t = (p > 0 ? p * .95 : p * 1.2) - .1 - (1 - o) * .28 - Math.abs(tb) * .05; const hold = cl((s - 8) / 7, 0, 1); t = Math.min(t, -.75) * (1 - hold) + t * hold;   // too slow to fly: the nose drops
    const q = Math.min(2.6, .5 + s * .085) * (.55 + .45 * o); g += cl((cl(t, -1.45, 1.1) - g) * 4, -q, q) * dt;
    s += (-12.5 * Math.sin(g) - s * s * (.0026 + .0016 * o) - 120 / Math.max(49, s * s) - Math.abs(tb) * .9) * dt; s = cl(s, 3, 60); v.x = Math.sin(a) * Math.cos(g) * s; v.y = Math.sin(g) * s; v.z = Math.cos(a) * Math.cos(g) * s;
  }
  #zip(dt) {
    const z = this.zip, p = this.pos, v = this.vel; z.t += dt; this.state = 'zip';
    if (z.obj) { if (!z.obj.alive) { this.zip = null; return; } z.x = z.obj.pos.x; z.y = z.obj.pos.y - 1; z.z = z.obj.pos.z; }
    const dx = z.x - p.x, dy = z.y - p.y, dz = z.z - p.z, d = len3(dx, dy, dz), sp = Math.min(62, 26 + z.t * 90);
    this.yaw = Math.atan2(dx, dz);
    const near = z.obj ? 2.4 : sp * dt + .3;
    if (d < near) {
      this.zip = null; if (z.obj) { v.x *= .1; v.z *= .1; v.y = 6; this.emit('zipHit', z.obj); return; }
      if (z.top) { p.x = z.x; p.z = z.z; p.y = Math.max(p.y, z.y); v.x = dx / (d || 1) * 7; v.z = dz / (d || 1) * 7; v.y = 5; this.emit('land', 6); }
      else if (z.n.ny === 0) { p.x = z.x; p.y = z.y; p.z = z.z; v.x = v.y = v.z = 0; this.stickTo(z.n); }
      else v.y = Math.min(v.y, 0); return;
    }
    v.x = dx / d * sp; v.y = dy / d * sp; v.z = dz / d * sp; const bx = p.x, by = p.y, bz = p.z; this.move(dt);
    const gone = len3(p.x - bx, p.y - by, p.z - bz); if (z.t > .15 && gone < sp * dt * .25 || z.t > 5) { this.zip = null; v.x *= .2; v.z *= .2; v.y = 9; if (this.wallT > 0 && !z.obj) { this.wallT = .1; } }
  }

  move(dt) {
    this.#loop(dt);
    const v = this.vel, p = this.pos, dist = this.speed * dt, n = Math.max(1, Math.ceil(dist / (this.tilted ? .13 : .3))), h = dt / n, was = this.grounded;
    this.rad = this.tilted || this.climbing || this.city.narrow(p) ? BR : Math.min(R, this.rad + dt * .9);   // room to stand up again beside a wall
    this.grounded = false; this.onG = was && v.y <= 1.2; let fall = v.y;
    this.stair = Math.max(0, (this.stair || 0) - dt); for (let k = 0; k < n; k++) {
      const c0 = this.#mid(), at = { x: p.x, y: p.y, z: p.z }; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
      for (let q = 0; q < 2; q++) { const l = this.lines[q]; if (l.on && l.vr && !l.body && l.bond && !this.fl) this.#spring(l, q, h); }
      for (const l of this.lines) if (l.on && !l.vr) {
        if (!l.bond || this.fl) { l.len = len3(p.x - l.ax, p.y + 1.4 - l.ay, p.z - l.az); continue; }
        if (l.loose) { if (this.onG) { l.len = len3(p.x - l.x, p.y + 1.4 - l.y, p.z - l.z); continue; } l.loose = false; l.t = 0; l.min = Math.max(6, l.len * .86); }
        const dx = p.x - l.ax, dy = p.y + 1.4 - l.ay, dz = p.z - l.az, d = len3(dx, dy, dz);
        if (d > l.len) { const nx = dx / d, ny = dy / d, nz = dz / d, e = d - l.len; p.x -= nx * e; p.y -= ny * e; p.z -= nz * e; const o = v.x * nx + v.y * ny + v.z * nz; if (o > 0) { const s0 = this.speed; v.x -= nx * o; v.y -= ny * o; v.z -= nz * o; const s1 = this.speed; if (s1 > 1) { const f = Math.min(s0 / s1, 1 + .9 * h); v.x *= f; v.y *= f; v.z *= f; } } }
      }
      this.#canvas(h, at.y); fall = Math.min(fall, v.y); this.#collide(was); this.#whole(c0, at);
    }
    if (was && !this.grounded && this.tilted && v.y <= .1 && !this.swinging) { const c = this.#mid(), at = { x: p.x, y: p.y, z: p.z }; p.y -= .06; this.#collide(was); this.#whole(c, at); if (!this.grounded) p.y = at.y; }   // still lying on it?
    if (was && !this.grounded && !this.tilted && v.y <= .1 && (!this.swinging || this.onG)) { const g = this.city.ray(p.x, p.y + .5, p.z, 0, -1, 0, 1.1); if (g) { const d = p.y - g.y; if (d > .02) this.step = Math.max(-.3, (this.step || 0) - d); p.y = g.y; this.grounded = true; v.y = 0; } }
    if (this.grounded) { if (!was) { this.fell = -fall; this.emit('land', -fall); this.air = 0; } if (p.y > -1) { this.safeT = (this.safeT || 0) + dt; if (this.safeT > 1) { this.safeT = 0; Object.assign(this.safe, p); } } }
    if (p.y < this.sea - .6) { this.emit('splash'); const s = this.safe; this.place(s.x, s.y + .1, s.z); }
  }
  // the middle of you
  #mid() { const p = this.pos; return { x: p.x, y: p.y + (this.tilted ? this.reachOf(this.body.u.y) : this.body.L / 2), z: p.z }; }
  // Whatever the push-out decided, your middle may never end up on the far side of something solid: not a floor, not a wall.
  #whole(a, at) {
    const b = this.#mid(), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = len3(dx, dy, dz); if (d < 1e-4) return; const h = this.city.ray(a.x, a.y, a.z, dx / d, dy / d, dz / d, d); if (!h || h.t >= d - 1e-4 || h.t < 1e-4) return;
    if (at) Object.assign(this.pos, at); else { this.pos.x += a.x - b.x; this.pos.y += a.y - b.y; this.pos.z += a.z - b.z; } const v = this.vel, r = v.x * h.nx + v.y * h.ny + v.z * h.nz; if (r < 0) { v.x -= h.nx * r; v.y -= h.ny * r; v.z -= h.nz * r; } if (h.ny > .6) this.grounded = true;
  }
  // a real step across your room, taken in small pieces so that it stops at walls
  nudge(x, y, z) { const p = this.pos, L = len3(x, y, z), n = Math.ceil(L / .1), was = this.grounded; for (let k = 0; k < n; k++) { const c = this.#mid(), at = { x: p.x, y: p.y, z: p.z }; p.x += x / n; p.y += y / n; p.z += z / n; this.#collide(was); this.#whole(c, at); } this.grounded ||= was; }
  // An awning is a trampoline: the canvas gives under you, further the harder you land, and throws you back up and a little out over the street
  #canvas(h, y0) {
    const p = this.pos, v = this.vel, c = v.y < 0 || this.sag ? this.city.canvas(p.x, p.y, p.z, .25) : null; if (!c || this.stick || this.hang) { this.sag = null; return; } const deep = c.y - p.y; if (!this.sag) { if (v.y >= 0 || y0 < c.y - .06 || deep <= 0) return; this.sag = { v: -v.y, d: 0 }; this.emit('canvas', -v.y); }
    const S = this.sag; if (deep <= 0 && v.y > 0) { v.y = Math.min(31, Math.max(S.v * .9, 9) * (this.hop ? 1.3 : 1)); v.z += c.side * 2.2; this.sag = null; this.grounded = false; this.air = .3; return; }
    S.d = Math.max(0, deep); S.x = p.x; S.z = p.z; if (deep > 0) { v.y += (330 * deep * (1 + 5 * deep * deep) + 18.5) * h; if (deep > .85 && v.y < 0) v.y *= .5; } this.grounded = false; if (this.climbing) this.sag = null;
  }
  #collide(was) {
    const p = this.pos, v = this.vel, b = this.city.cb, R = this.rad, H = this.body.L;
    if (this.tilted) this.#limbs(was); else for (let it = 0; it < 3; it++) {
      let hit = false;
      this.city.query(p.x - R, p.y, p.z - R, p.x + R, p.y + H, p.z + R, o => {
        const l = p.x + R - b[o], r = b[o + 3] - p.x + R, f = p.z + R - b[o + 2], k = b[o + 5] - p.z + R, up = b[o + 4] - p.y, dn = p.y + H - b[o + 1];
        if (l <= 0 || r <= 0 || f <= 0 || k <= 0 || up <= 0 || dn <= 0) return; hit = true;
        const mx = Math.min(l, r), mz = Math.min(f, k), m = Math.min(mx, mz);
        if (v.y <= .5 && (up <= (this.crawling ? .95 : was || this.grounded ? STEP : .4) || up < m)) { if (was && up > .02) { this.step = Math.min(.3, (this.step || 0) + up); const q = this.trod ||= { x: 1e9, z: 0 }; if (up > .12 && Math.hypot(p.x - q.x, p.z - q.z) < .75) this.stair = .3; q.x = p.x; q.z = p.z; } p.y = b[o + 4]; if (v.y < 0) v.y = 0; this.grounded = true; return; }
        if (dn < m && dn < .8 && b[o + 1] - H > this.city.floorBelow(p.x, p.y + .3, p.z) - .02) { p.y = b[o + 1] - H - .001; if (v.y > 0) v.y = 0; return; }
        const w = { x: 0, z: 0 };
        if (mx < mz) { w.x = l < r ? -1 : 1; p.x += w.x * (mx + 1e-4); if (v.x * w.x < 0) v.x = 0; } else { w.z = f < k ? -1 : 1; p.z += w.z * (mz + 1e-4); if (v.z * w.z < 0) v.z = 0; }
        if (up > 1.2) { this.wall = w; this.wallT = .12; }
      });
      if (!hit) break;
    }
    this.#line();
    if (p.y < 0 && p.y > -2.5 && isLand(p.x, p.z)) { p.y = 0; if (v.y < 0) v.y = 0; this.grounded = true; }
  }
  // ---- standing on a strung web. It takes your weight: it dips under you, dips again at every step, sways, and gives back a hard landing
  #line() {
    const p = this.pos, v = this.vel; this.wire = null; if (v.y > .5 || !this.cables) return; const at = c => { const A = c.a, x = c.b.x - A.x, z = c.b.z - A.z, L = x * x + z * z; return L < 1 ? null : { t: ((p.x - A.x) * x + (p.z - A.z) * z) / L, x, z, L }; };
    let R = this.ride, h = null; if (R && this.cables.includes(R.c)) { h = at(R.c); const q = h && rest(R.c, h.t); if (!h || h.t < .01 || h.t > .99 || Math.hypot(p.x - q.x - R.l.d[0], p.z - q.z - R.l.d[2]) > .6 || this.grounded && p.y > q.y + R.l.d[1] + .02) h = null; }
    if (!h) { this.#off(); R = null; for (const c of this.cables) { if (!strung(c)) continue; const o = at(c); if (!o || o.t < .01 || o.t > .99) continue; const q = along(c, o.t); if (Math.hypot(p.x - q.x, p.z - q.z) > .45 || p.y > q.y + .02 || p.y < q.y - (this.grounded ? .3 : .75)) continue; h = o; const y = rest(c, o.t).y; R = this.ride = { c, l: put(c, { u: o.t, d: [0, p.y - y, 0], v: [0, Math.max(-13, v.y), 0], who: this }), s: 0, n: 1 }; if (v.y < -3) this.emit('wire', -v.y); break; } }
    if (!R) return; const { c, l } = R, q = rest(c, h.t); l.u = h.t; p.y = q.y + l.d[1]; v.y = 0; p.x += (q.x + l.d[0] - p.x) * .25; p.z += (q.z + l.d[2] - p.z) * .25; this.grounded = true; this.wire = c; const H = Math.sqrt(h.L), g = (c.b.y - c.a.y) / H; if (Math.abs(g) > .14) { v.x -= h.x / H * g * .28; v.z -= h.z / H * g * .28; }
  }
  // ---- your hand round a strung web. On your feet you can draw it back and let it go like a bowstring. Off them you hang from it, and if it
  // runs downhill you ride it: it is a zip line. Squeeze to brake. o: the hand, measured from your feet
  hold(id, c, u, o) { const q = along(c, u), e = {}; e.x = q.x - this.pos.x - o.x; e.y = q.y - this.pos.y - o.y; e.z = q.z - this.pos.z - o.z; return (this.holds ||= {})[id] = { c, u, o: { ...o }, e, l: null, brake: false }; }
  unhold(id) { const h = this.holds?.[id]; if (!h) return; if (h.l) free(h.l, [0, 0, 0]); delete this.holds[id]; if (!Object.keys(this.holds).length) { this.holds = null; this.#unhang(); } }
  #unhang() { const h = this.hang; if (!h) return; this.hang = null; this.climbing = false; free(h.l); if (this.state === 'hang') this.state = 'air'; }
  #onLine(dt, i) {
    const p = this.pos, v = this.vel; for (const [k, h] of Object.entries(this.holds)) { if (!this.cables?.includes(h.c)) this.unhold(k); else { const f = Math.exp(-dt * 9); h.e.x *= f; h.e.y *= f; h.e.z *= f; } } if (!this.holds) return false;
    const H = Object.values(this.holds), c = H[H.length - 1].c, L = H.filter(h => h.c === c); if (this.zip || this.fl) { for (const k of Object.keys(this.holds)) this.unhold(k); return false; }
    if ((this.grounded || this.stick) && !this.hang) { // standing: the line comes with your hand, and pulls back
      for (const h of H) { const q = rest(h.c, h.u), d = [p.x + h.o.x + h.e.x - q.x, p.y + h.o.y + h.e.y - q.y, p.z + h.o.z + h.e.z - q.z], D = len3(...d), lim = pullOf(h.c), x = d[0] / D, z = d[2] / D; h.pull = D / lim; h.l ||= put(h.c, { u: h.u, d, v: [0, 0, 0], who: h }); h.l.d = d; if (h.pull > .3 && !this.stick) { const w = v.x * x + v.z * z, cap = 9 * Math.max(0, 1 - h.pull); if (w > cap) { v.x -= x * (w - cap); v.z -= z * (w - cap); } if (D > lim) { const o = Math.min(.25, D - lim); this.nudge(-x * o, 0, -z * o); } }
        if (this.grounded && h.o.y > 1.15 && d[1] < -dip(h.c, h.u) - .3 && Math.hypot(d[0], d[2]) < 1.5) { this.grounded = false; v.y = Math.max(v.y, 0); } }   // pull down on it hard enough and it takes your weight
      if (this.grounded || this.stick) return false; }
    this.#off(); this.stick = this.keepN = this.wr = null; const A = c.a, B = c.b, S = span(c), T = [(B.x - A.x) / S, (B.y - A.y) / S, (B.z - A.z) / S]; let u = 0; for (const h of L) { if (h.l) { free(h.l, [0, 0, 0]); h.l = null; } u += h.u / L.length; }
    if (this.hang && this.hang.c !== c) this.#unhang(); const g = this.hang ||= (() => { const w = v.x * T[0] + v.y * T[1] + v.z * T[2], q = along(c, u), r = rest(c, u); this.emit('hang', len3(v.x, v.y, v.z)); return { c, v: Math.abs(T[1]) > .07 && -w * T[1] < 0 ? w * .5 : w * .96 - (Math.abs(T[1]) > .07 ? Math.sign(T[1]) * 1.5 : 0), s: 0, l: put(c, { u, d: [q.x - r.x, q.y - r.y, q.z - r.z], v: [0, Math.max(-9, Math.min(2, v.y * .7)), 0], who: this }) }; })(), l = g.l;
    const brake = L.some(h => h.brake); if (brake) g.v -= Math.sign(g.v) * Math.min(Math.abs(g.v), 30 * dt); else { if (Math.abs(T[1]) > .07) g.v -= 26 * T[1] * dt; else g.v -= Math.sign(g.v) * Math.min(Math.abs(g.v), 1.1 * dt); g.v -= g.v * (.05 + .0035 * Math.abs(g.v)) * dt; } g.v = Math.max(-36, Math.min(36, g.v));
    let du = g.v * dt / S; const room = Math.min(.2, .75 / S), U = L.map(h => h.u), lo = Math.min(...U), hi = Math.max(...U); if (lo + du < room && du < 0 || hi + du > 1 - room && du > 0) { if (Math.abs(g.v) > 3) this.emit('hung', Math.abs(g.v)); g.v = 0; du = 0; } for (const h of L) h.u += du; u += du;
    const D = dip(c, u) * 1.1, w = Math.max(4.2, Math.min(9, Math.sqrt(15 / D))), n = Math.max(1, Math.ceil(dt / .01)), k = dt / n; l.u = u; for (let q = 0; q < n; q++) { l.v[1] += (w * w * (-D - l.d[1]) - .7 * w * l.v[1]) * k; l.d[1] += l.v[1] * k; for (const j of [0, 2]) { l.v[j] += (-30 * l.d[j] - 5 * l.v[j]) * k; l.d[j] += l.v[j] * k; } }
    const t = { x: 0, y: 0, z: 0 }; for (const h of L) { const q = along(c, h.u); t.x += (q.x - h.o.x - h.e.x) / L.length; t.y += (q.y - h.o.y - h.e.y) / L.length; t.z += (q.z - h.o.z - h.e.z) / L.length; }
    let x = (t.x - p.x) / dt, y = (t.y - p.y) / dt, z = (t.z - p.z) / dt; { const m = len3(x, y, z), top = Math.abs(g.v) + 14; if (m > top) { x *= top / m; y *= top / m; z *= top / m; } } const jump = i.jump; i.jump = false; if (jump) { for (const q of Object.keys(this.holds)) this.unhold(q); Object.assign(v, { x: T[0] * g.v, y: Math.max(0, T[1] * g.v) + 8, z: T[2] * g.v }); this.emit('jump'); this.move(dt); return true; }
    Object.assign(v, { x, y, z }); for (const q of this.lines) if (q.on && !q.body) { q.t += dt; q.len = q.max = 999; } this.climbing = true; this.grounded = false; this.air = 1; this.move(dt); for (const q of this.lines) if (q.on && !q.body) q.len = q.max = len3(q.ax - p.x, q.ay - p.y - 1.4, q.az - p.z);
    const off = len3(t.x - p.x, t.y - p.y, t.z - p.z); if (off > .35) g.v *= Math.exp(-dt * 14); if (off > 1.5) { for (const q of Object.keys(this.holds)) this.unhold(q); return true; }
    const e = Math.min(1, 9 / (len3(v.x, v.y, v.z) || 1)); Object.assign(v, Math.abs(g.v) > 4 ? { x: T[0] * g.v, y: T[1] * g.v + l.v[1] * .5, z: T[2] * g.v } : { x: x * e, y: y * e, z: z * e }); this.state = 'hang'; if (Math.abs(g.v) > 2 && !i.hands) this.yaw = Math.atan2(v.x, v.z);
    if (this.grounded) this.#unhang(); return true;
  }
  #off() { const R = this.ride; if (R) { free(R.l); this.ride = null; } }
  // what the line has ready to give you if you jump now
  get pop() { return this.ride ? Math.max(0, this.ride.l.v[1]) * .9 : 0; }
  #sway(dt) {
    const R = this.ride; if (!R) return; if (this.wire !== R.c || !R.c.loads?.includes(R.l)) return this.#off(); const { c, l } = R, s = Math.hypot(this.vel.x, this.vel.z), D = dip(c, l.u), w = Math.max(4.2, Math.min(9, Math.sqrt(15 / D))), n = Math.max(1, Math.ceil(dt / .01)), h = dt / n, x = c.b.x - c.a.x, z = c.b.z - c.a.z, L = Math.hypot(x, z), nx = -z / L, nz = x / L, room = Math.min(1, D * 3);
    if (s > .5) { R.s += s * dt / .8; if (R.s > 1) { R.s %= 1; R.n = -R.n; l.v[1] -= Math.min(.9, .25 + s * .07) * room; l.v[0] += nx * R.n * .3 * room; l.v[2] += nz * R.n * .3 * room; c.hit = { u: l.u, v: [0, -1.5, 0] }; } }
    for (let k = 0; k < n; k++) { l.v[1] += (w * w * (-D - l.d[1]) - .44 * w * l.v[1]) * h; l.d[1] += l.v[1] * h; for (const i of [0, 2]) { l.v[i] += (-15 * l.d[i] - 1.1 * l.v[i]) * h; l.d[i] = Math.max(-.16, Math.min(.16, l.d[i] + l.v[i] * h)); } }
    if (l.v[1] > 2.6 && l.d[1] > -.03) { this.vel.y = l.v[1]; this.grounded = false; this.wire = null; this.emit('wire', l.v[1]); this.#off(); }   // thrown clear
  }
  hurt(n) { if (this.dodge > 0 || this.hurtT < .35) return false; this.hp -= n; this.hurtT = 0; this.emit('hurt', n); if (this.hp <= 0) { this.hp = this.maxHp; this.emit('down'); } return true; }
}
