// Movement: running, wall-running, two-line swinging, zipping, gliding, diving. Plain numbers only, so it is testable in Node.
import { isLand } from './city.js';
const G = 23, R = .4, H = 1.78, STEP = .65;
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export class Player {
  constructor(city) {
    this.city = city; this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 }; this.safe = { x: 0, y: 0, z: 0 };
    this.lines = [{ on: false }, { on: false }]; this.side = 0; this.yaw = 0; this.state = 'air';
    this.grounded = false; this.wall = null; this.wallT = 0; this.zip = null; this.cling = null; this.air = 0; this.dodge = 0; this.sea = -4;
    this.hp = 100; this.maxHp = 100; this.charge = 0; this.hurtT = 9; this.emit = () => {};
  }
  get speed() { return len3(this.vel.x, this.vel.y, this.vel.z); }
  get swinging() { return this.lines[0].on || this.lines[1].on; }
  place(x, y, z) { Object.assign(this.pos, { x, y, z }); Object.assign(this.vel, { x: 0, y: 0, z: 0 }); Object.assign(this.safe, { x, y, z }); this.drop(); this.zip = this.cling = null; }
  drop() { this.lines[0].on = this.lines[1].on = false; }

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
  attach(i, h) {
    const p = this.pos, l = this.lines[i], d = len3(h.x - p.x, h.y - p.y - 1.4, h.z - p.z);
    Object.assign(l, { on: true, x: h.x, y: h.y, z: h.z, len: d, min: Math.max(6, d * .86), t: 0 }); this.cling = null; this.zip = null; this.emit('line', i);
    if (this.grounded) { this.vel.y = 8.5; this.grounded = false; this.pos.y += .05; }
  }
  release(i, boost = true) {
    const l = this.lines[i]; if (!l.on) return; l.on = false;
    if (boost && !this.swinging) { if (this.vel.y > -3) this.vel.y += 4.2; const s = Math.hypot(this.vel.x, this.vel.z); if (s > 2) { const k = Math.min(1.09, 64 / s); this.vel.x *= k; this.vel.z *= k; } this.emit('release', i); }
  }
  startZip(h, obj = null) {
    this.drop(); this.cling = null; const p = this.pos; let { x, y, z } = h;
    if (!obj && h.ny === 0) { if (h.top - h.y < 4.5) { y = h.top + .1; x -= h.nx * 1; z -= h.nz * 1; } else { x += h.nx * (R + .06); z += h.nz * (R + .06); y -= 1; } }
    this.zip = { x, y, z, obj, n: h, t: 0, top: !obj && (h.ny > 0 || h.top - h.y < 4.5) }; if (this.grounded) this.pos.y += .1; this.grounded = false; this.emit('zip');
  }

  update(dt, i) {
    this.hurtT += dt; this.dodge = Math.max(0, this.dodge - dt); this.wallT -= dt;
    if (this.hurtT > 5) this.hp = Math.min(this.maxHp, this.hp + dt * 14);
    const v = this.vel, p = this.pos, mag = Math.hypot(i.mx, i.mz), W = mag > .1;
    if (this.zip) return this.#zip(dt);
    if (i.jump && this.cling) { v.x = this.cling.x * 8; v.z = this.cling.z * 8; v.y = 11; this.cling = null; this.emit('jump'); i.jump = false; }
    if (this.cling) {
      const n = this.cling, into = -(i.mx * n.x + i.mz * n.z);
      if (i.dive || into < -.55 && W) { this.cling = null; v.x = n.x * 3; v.z = n.z * 3; }
      else { v.x = -n.x * 2 + (n.x ? 0 : i.mx * 5); v.z = -n.z * 2 + (n.z ? 0 : i.mz * 5); v.y = into > .3 ? 8 : 0; this.state = 'cling'; this.move(dt); if (this.wallT < -.05 || this.grounded) { if (v.y > 1) v.y = 6; this.cling = null; } return; }
    }
    if (this.dodge > .28) { /* keep dash velocity */ }
    else if (this.grounded) {
      const top = 15 * mag, k = 1 - Math.exp(-dt * (W ? 7 : 11)); v.x += (i.mx * 15 - v.x) * k; v.z += (i.mz * 15 - v.z) * k; this.state = W && top > 1 ? 'run' : 'idle';
      if (i.jump) { v.y = 12.2; this.grounded = false; this.emit('jump'); }
    } else {
      this.air += dt;
      const wallrun = this.wallT > 0 && this.wall && -(i.mx * this.wall.x + i.mz * this.wall.z) > .3 && !(i.reel && (i.reel[0] || i.reel[1]));
      if (wallrun && this.swinging) { this.release(0, false); this.release(1, false); v.y = Math.max(v.y, Math.min(16, this.speed * .5)); }
      if (wallrun) {
        v.y += (12.5 - v.y) * Math.min(1, dt * 7); v.x += (-this.wall.x * 3 + (this.wall.x ? 0 : i.mx * 9) - v.x) * Math.min(1, dt * 9); v.z += (-this.wall.z * 3 + (this.wall.z ? 0 : i.mz * 9) - v.z) * Math.min(1, dt * 9); this.state = 'wall';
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
  #swingForces(dt, i, W) {
    const v = this.vel, s = this.speed; this.state = 'swing'; v.y -= G * (v.y < 0 ? 1.18 : .92) * dt;
    if (W) { const a = 10; v.x += i.mx * a * dt; v.z += i.mz * a * dt; }
    if (s > 3 && s < 40 && W) { const k = 1 + dt * .22; v.x *= k; v.z *= k; }
    if (this.speed > 64) { const k = 64 / this.speed; v.x *= k; v.y *= k; v.z *= k; }
    for (let q = 0; q < 2; q++) {
      const l = this.lines[q]; if (!l.on) continue; l.t += dt; const reel = i.reel?.[q] || 0;
      if (reel) { const dx = l.x - this.pos.x, dy = l.y - this.pos.y - 1.4, dz = l.z - this.pos.z, n = len3(dx, dy, dz) || 1; v.x += dx / n * 34 * reel * dt; v.y += dy / n * 40 * reel * dt; v.z += dz / n * 34 * reel * dt; l.len = Math.max(3, Math.min(l.len, n)); }
      else { const floor = Math.max(0, this.pos.y > 30 ? 0 : 0); if (l.len > l.min && l.t < .8) l.len -= dt * 18; if (l.y - l.len < floor + 4.5) l.len = Math.max(l.y - floor - 4.5, l.len - dt * 26, 5); }
    }
  }
  #glide(dt, i, W) {
    const v = this.vel; this.state = 'glide'; let s = Math.hypot(v.x, v.z);
    if (v.y < -4) { const c = Math.min(-4 - v.y, (30 + s * .6) * dt); v.y += c; s += c * .78; } else v.y -= Math.max(0, 9 - s * .28) * dt * .6 + (v.y > -3.4 ? 4.5 * dt : 0);
    s = Math.min(58, s); s += (19 - s) * dt * .16;
    let a = s > .5 ? Math.atan2(v.x, v.z) : this.yaw; if (W) { let d = Math.atan2(i.mx, i.mz) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); a += Math.max(-1.7, Math.min(1.7, d * 3)) * dt; this.bank = d; } else this.bank = 0;
    v.x = Math.sin(a) * s; v.z = Math.cos(a) * s;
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
      else if (z.n.ny === 0) { p.x = z.x; p.y = z.y; p.z = z.z; v.x = v.y = v.z = 0; this.cling = { x: z.n.nx, z: z.n.nz }; this.wall = this.cling; this.wallT = .1; this.yaw = Math.atan2(-z.n.nx, -z.n.nz); this.emit('land', 4); }
      else v.y = Math.min(v.y, 0); return;
    }
    v.x = dx / d * sp; v.y = dy / d * sp; v.z = dz / d * sp; const bx = p.x, by = p.y, bz = p.z; this.move(dt);
    const gone = len3(p.x - bx, p.y - by, p.z - bz); if (z.t > .15 && gone < sp * dt * .25 || z.t > 5) { this.zip = null; v.x *= .2; v.z *= .2; v.y = 9; if (this.wallT > 0 && !z.obj) { this.wallT = .1; } }
  }

  move(dt) {
    const v = this.vel, p = this.pos, dist = this.speed * dt, n = Math.max(1, Math.ceil(dist / .32)), h = dt / n, was = this.grounded;
    this.grounded = false; let fall = v.y;
    for (let k = 0; k < n; k++) {
      p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
      for (const l of this.lines) if (l.on) {
        const dx = p.x - l.x, dy = p.y + 1.4 - l.y, dz = p.z - l.z, d = len3(dx, dy, dz);
        if (d > l.len) { const nx = dx / d, ny = dy / d, nz = dz / d, e = d - l.len; p.x -= nx * e; p.y -= ny * e; p.z -= nz * e; const o = v.x * nx + v.y * ny + v.z * nz; if (o > 0) { const s0 = this.speed; v.x -= nx * o; v.y -= ny * o; v.z -= nz * o; const s1 = this.speed; if (s1 > 1) { const f = Math.min(s0 / s1, 1 + .9 * h); v.x *= f; v.y *= f; v.z *= f; } } }
      }
      fall = Math.min(fall, v.y); this.#collide(was);
    }
    if (was && !this.grounded && v.y <= .1 && !this.swinging) { const g = this.city.ray(p.x, p.y + .5, p.z, 0, -1, 0, 1.1); if (g) { p.y = g.y; this.grounded = true; v.y = 0; } }
    if (this.grounded) { if (!was) { this.emit('land', -fall); this.air = 0; } if (p.y > -1) { this.safeT = (this.safeT || 0) + dt; if (this.safeT > 1) { this.safeT = 0; Object.assign(this.safe, p); } } }
    if (p.y < this.sea - .6) { this.emit('splash'); const s = this.safe; this.place(s.x, s.y + .1, s.z); }
  }
  #collide(was) {
    const p = this.pos, v = this.vel, b = this.city.cb;
    for (let it = 0; it < 3; it++) {
      let hit = false;
      this.city.query(p.x - R, p.y, p.z - R, p.x + R, p.y + H, p.z + R, o => {
        const l = p.x + R - b[o], r = b[o + 3] - p.x + R, f = p.z + R - b[o + 2], k = b[o + 5] - p.z + R, up = b[o + 4] - p.y, dn = p.y + H - b[o + 1];
        if (l <= 0 || r <= 0 || f <= 0 || k <= 0 || up <= 0 || dn <= 0) return; hit = true;
        const mx = Math.min(l, r), mz = Math.min(f, k), m = Math.min(mx, mz);
        if (v.y <= .5 && (up <= (was || this.grounded ? STEP : .4) || up < m)) { p.y = b[o + 4]; if (v.y < 0) v.y = 0; this.grounded = true; return; }
        if (dn < m && dn < .8) { p.y = b[o + 1] - H - .001; if (v.y > 0) v.y = 0; return; }
        const w = { x: 0, z: 0 };
        if (mx < mz) { w.x = l < r ? -1 : 1; p.x += w.x * (mx + 1e-4); if (v.x * w.x < 0) v.x = 0; } else { w.z = f < k ? -1 : 1; p.z += w.z * (mz + 1e-4); if (v.z * w.z < 0) v.z = 0; }
        if (up > 1.2) { this.wall = w; this.wallT = .12; }
      });
      if (!hit) break;
    }
    if (p.y < 0 && p.y > -2.5 && isLand(p.x, p.z)) { p.y = 0; if (v.y < 0) v.y = 0; this.grounded = true; }
  }
  hurt(n) { if (this.dodge > 0 || this.hurtT < .35) return false; this.hp -= n; this.hurtT = 0; this.emit('hurt', n); if (this.hp <= 0) { this.hp = this.maxHp; this.emit('down'); } return true; }
}
