// The front door and the sash windows: heavy things on real hardware. They move because a hand or a body moves them,
// keep going when you let go, and stop at their frames. No three.js here, so the tests can push them about too.
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Door {
  constructor(city, on = () => {}, i = 0) {
    const d = city.doors[i]; this.d = d; this.i = i; this.city = city; this.on = on; this.x = d.x0 + .05; this.z = d.z; this.w = d.x1 - d.x0 - .1; this.y0 = d.y0 + .33; this.y1 = d.y1 - .02;
    this.max = 1.62; this.a = 0; this.v = 0; this.shut = true; this.goal = null; this.held = null; this.want = 0; this.lever = 0; this.hy = this.y0 + .98; this.hs = this.w - .17; this.bs = this.w - .09; this.by = this.hy + .2; this.locked = false; this.bolt = 0; this.dir = 1;   // which way it is swinging: in when pushed, out when pulled
  }
  get open() { return this.goal !== null ? this.goal !== 0 : Math.abs(this.a) > .5; }
  // a spot on the leaf: s along it from the hinge, t out from its middle, + is the porch side
  at(s, t) { const c = Math.cos(this.a), n = Math.sin(this.a); return { x: this.x + s * c + t * n, z: this.z - s * n + t * c }; }
  // how far away the hinge is, and which leaf angle would point at this spot
  #polar(x, z) { const dx = x - this.x, dz = z - this.z; return { D: Math.hypot(dx, dz), f: Math.atan2(-dz, dx) }; }
  // the angle a round thing of radius r keeps between itself and the leaf's centre line
  #gap(D, r) { const g = r + .025, w = this.w; if (D * D <= w * w + g * g) return Math.asin(Math.min(1, g / Math.max(D, 1e-3))); return D < w + g ? Math.acos(cl((D * D + w * w - g * g) / (2 * D * w), -1, 1)) : 0; }
  // the deadbolt: it only throws into the frame with the door shut
  lock(on = !this.locked) { if (on && !this.shut || on === this.locked) return false; this.locked = on; this.goal = null; this.on('bolt', .9, on); return true; }
  unlatch() { if (this.locked) return; if (this.shut) { this.shut = false; this.on('latch', .7); } }
  toggle() { if (this.locked) return this.on('stuck', .6); const o = !this.open; if (o) this.dir = 1; this.unlatch(); this.goal = o ? 1.55 : 0; }
  // take hold: the lever on either face, or the free edge once it stands ajar
  grab(id, x, y, z, roll = 0) {
    const c = Math.cos(this.a), n = Math.sin(this.a), dx = x - this.x, dz = z - this.z, s = dx * c - dz * n, t = dx * n + dz * c, side = t >= 0 ? 1 : -1; let k = null; const L = Math.hypot(s - this.hs, y - this.hy, t - side * .085), T = Math.hypot(s - this.bs, y - this.by, t - side * .06);
    if (T < .13 && T < L && this.shut) { this.held = id; this.k = { kind: 'bolt', s: this.bs, t: side * .06, y: this.by }; this.roll = roll; this.kt = 0; this.done = false; return this; }
    if (L < .18) k = { kind: 'lever', s: this.hs, t: side * .085, y: this.hy };
    else if (!this.shut && Math.abs(this.a) > .12 && Math.abs(s - this.w) < .13 && Math.abs(t) < .13 && y > this.y0 && y < this.y1) k = { kind: 'edge', s: this.w, t: 0, y };
    if (!k) return null; if (this.locked) this.on('stuck', .6); this.unlatch(); this.goal = null; this.held = id; this.k = k; this.off = wrap(this.a - this.#polar(x, z).f); this.want = this.a; return this;
  }
  // the hand holding it has moved: false once it has been pulled clean off the handle
  hold(id, x, y, z, roll = 0) { if (this.held !== id) return false; if (this.k.kind === 'bolt') { if (!this.done && Math.abs(wrap(roll - this.roll)) > .5) { this.done = true; this.lock(); } return Math.hypot(x - this.x - this.k.s, y - this.k.y, z - this.z - this.k.t) < .35; } const g = this.at(this.k.s, this.k.t); if (Math.hypot(x - g.x, y - this.k.y, z - g.z) > .6) return false; { const w = wrap(this.#polar(x, z).f + this.off); if (Math.abs(this.a) < .03 && Math.abs(w) > .04) this.dir = Math.sign(w); this.want = this.dir * cl(w * this.dir, -.1, this.max + .1); } return true; }
  release(id) { if (this.held !== id) return; if (this.k.kind === 'bolt' && !this.done && this.kt < .6) this.lock(); this.held = null; }   // turn your wrist, or just give it a quick squeeze
  // where a glove closes on it
  grip() { const k = this.k, g = this.at(k.s, k.t), c = Math.cos(this.a), n = Math.sin(this.a), o = Math.sign(k.t); if (k.kind === 'bolt') { const q = this.bolt * 1.57; return { p: [g.x, k.y, g.z], dir: [Math.sin(q), Math.cos(q), 0], n: [0, 0, o] }; } return k.kind === 'edge' ? { p: [g.x, k.y, g.z], dir: [0, 1, 0], n: [c, 0, -n] } : { p: [g.x, k.y, g.z], dir: [c, 0, -n], n: [n * o, 0, c * o] }; }
  // an open palm against the leaf pushes it. m remembers which face the palm is on. Returns where the palm is stopped.
  touch(m, x, y, z, dt, vx = 0, vz = 0) {
    if (y < this.y0 || y > this.y1) { m.face = 0; return null; }
    if (this.shut) { m.face = 0; if (this.locked) return null; const s = x - this.x; if (s > .35 && s < this.w && z > this.z - .05 && z < this.z + .2 && vz < -1.5) { this.dir = 1; this.unlatch(); this.v = Math.min(2.6, -vz * .9); } return null; }
    const { D, f } = this.#polar(x, z), e = wrap(this.a - f), G = this.#gap(D, .045); if (!G || D < .12 || Math.abs(e) > .9) { m.face = 0; return null; }
    if (!m.face) m.face = e >= 0 ? 1 : -1; if (m.face * e >= G) return null; this.goal = null; this.palm = .25; this.#shove(f + m.face * G, dt, 7);
    const q = this.a - m.face * this.#gap(D, .045); return { x: this.x + D * Math.cos(q), z: this.z - D * Math.sin(q), n: [m.face * Math.sin(this.a), 0, m.face * Math.cos(this.a)] };
  }
  // somebody, or somebody's hand, in the way of it closing
  near(p) { if (this.palm > 0) return true; if (!p || p.pos.y > this.y1 || p.pos.y + p.body.L < this.y0 - .3) return false; const { D, f } = this.#polar(p.pos.x, p.pos.z); return D < this.w + .2 && Math.abs(wrap(this.a - f)) < this.#gap(D, .24); }
  #shove(to, dt, top) { const a = this.dir * cl(to * this.dir, 0, this.max), d = a - this.a; this.a = a; const v = cl(d / Math.max(dt, .004), -top, top); if (Math.abs(v) > Math.abs(this.v) || v * this.v < 0) this.v = v; }
  // you and the leaf can't share a spot: walk into it and it swings; stand in its way while it is being pulled and it moves you aside
  #body(p, dt) {
    if (this.shut || p.stick || p.pos.y > this.y1 || p.pos.y + p.body.L < this.y0 - .3) return; const r = .2, P = p.pos; let { D, f } = this.#polar(P.x, P.z); if (D < .05) return; let e = wrap(this.a - f), G = this.#gap(D, r); if (!G || Math.abs(e) >= G) return; const side = e >= 0 ? 1 : -1;
    const slide = most => { const q = this.a - side * G, x = this.x + D * Math.cos(q) - P.x, z = this.z - D * Math.sin(q) - P.z, L = Math.hypot(x, z); if (L < 1e-4) return; const k = Math.min(1, most / L); p.nudge(x * k, 0, z * k); ({ D, f } = this.#polar(P.x, P.z)); e = wrap(this.a - f); G = this.#gap(D, r); };
    if (this.held !== null || this.goal !== null) { slide(3.2 * dt); if (!G || side * e >= G - .004) return; }
    this.#shove(f + side * G, dt, 4); e = wrap(this.a - f); if (side * e < G - .004) slide(1);
  }
  update(dt, p) {
    const was = this.a; this.kt += dt; this.palm = Math.max(0, (this.palm || 0) - dt); this.bolt += ((this.locked ? 1 : 0) - this.bolt) * Math.min(1, dt * 18); if (this.shut && !this.locked && this.held !== null && this.k.kind === 'lever') this.unlatch(); if (!this.shut) {
      if (this.held !== null) this.v += (cl((this.want - this.a) * 20, -7, 7) - this.v) * Math.min(1, dt * 22);
      else if (this.goal !== null) { const d = this.goal - this.a; this.v += (cl(d * 5, -2.6, 2.6) - this.v) * Math.min(1, dt * 7); if (Math.abs(d) < .02 && this.goal !== 0) { this.goal = null; this.v = 0; } }
      else { this.v *= Math.exp(-dt * 1.5); this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), dt * .35); if (Math.abs(this.a) < .3 && Math.abs(this.v) < .9 && !this.near(p)) this.v -= this.dir * dt * 1.6; }   // nearly shut, it finishes the job
      this.a += this.v * dt;
      const q = this.dir; if (this.a * q > this.max) { if (this.v * q > 1.2) this.on('stop', Math.min(1, this.v * q / 5)); this.a = this.max * q; this.v *= -.22; }
      if (p) this.#body(p, dt);
      if (this.held === null && (this.a * q <= 0 || this.a * q < .035 && this.v * q <= .05 && !this.goal)) { const hit = Math.min(1, .35 + Math.abs(this.v) / 5); this.a = this.v = 0; this.goal = null; this.shut = true; this.on('shut', hit); } else if (this.a * q < 0) { this.a = 0; if (this.v * q < 0) this.v = 0; }
      if (Math.abs(this.a - was) > .001 && (this.creak = (this.creak || 0) - Math.abs(this.a - was)) < 0) { this.creak = .5; if (Math.abs(this.v) < 2.2) this.on('creak', .5); }
    }
    this.lever += ((this.held !== null && this.k.kind === 'lever' || this.goal && Math.abs(this.a) < .3 ? 1 : 0) - this.lever) * Math.min(1, dt * 16);
    if (this.d.open === this.shut) this.city.setDoor(!this.shut, this.i);
  }
}

// a sash hung on weights: it goes where you put it and stays there
export class Sash {
  constructor(city, i, on = () => {}) { const q = city.windows[i]; this.city = city; this.i = i; this.on = on; this.q = q; this.h = (q.y1 - q.y0) / 2 + .03; this.lift = this.h - .07; this.a = 0; this.v = 0; this.goal = null; this.held = null; this.others = 0; this.sent = 0; this.locked = false; this.bolt = 0; this.k = 'rail'; }
  // the catch where the two sashes meet, on the room side
  get cx() { return (this.q.x0 + this.q.x1) / 2; } get cy() { return this.q.y0 + this.h + .015; }
  lock(on = !this.locked) { if (on && this.a > .02 || on === this.locked) return false; this.locked = on; if (on) { this.a = this.v = 0; this.goal = null; } this.on('bolt', .6, on); return true; }
  get open() { return this.goal !== null ? this.goal > 0 : this.a > .5; }
  get bar() { return this.q.y0 + this.a * this.lift + .04; }
  toggle() { if (this.locked) return this.on('stuck', .5); this.goal = this.open ? 0 : 1; }
  near(x, y, z) { const q = this.q; return x > q.x0 - .04 && x < q.x1 + .04 && Math.abs(y - this.bar) < .15 && Math.abs(z - q.z) < .2; }
  grab(id, x, y, z, roll = 0) { const q = this.q; if (this.a < .02 && z < q.z + .02 && Math.hypot(x - this.cx, y - this.cy, z - q.z + .05) < .14) { this.held = id; this.k = 'catch'; this.roll = roll; this.kt = 0; this.done = false; return this; } if (!this.near(x, y, z)) return null; this.k = 'rail'; if (this.locked) this.on('stuck', .5); this.goal = null; this.held = id; this.off = y - this.a * this.lift; this.side = z >= q.z ? 1 : -1; this.gx = cl(x, q.x0 + .1, q.x1 - .1); this.want = this.a; return this; }
  hold(id, x, y, z, roll = 0) { if (this.held !== id) return false; if (this.k === 'catch') { if (!this.done && Math.abs(wrap(roll - this.roll)) > .5) { this.done = true; this.lock(); } return Math.hypot(x - this.cx, y - this.cy, z - this.q.z) < .35; } this.want = cl((y - this.off) / this.lift, -.05, 1.05); return Math.hypot(x - this.gx, y - this.off - this.a * this.lift, z - this.q.z) < .6; }
  release(id) { if (this.held !== id) return; if (this.k === 'catch' && !this.done && this.kt < .6) this.lock(); this.held = null; }
  grip() { if (this.k === 'catch') { const t = this.bolt * 1.57; return { p: [this.cx, this.cy + .012, this.q.z - .035], dir: [Math.cos(t), 0, Math.sin(t)], n: [0, .5, -.866] }; } return { p: [this.gx, this.bar + .01, this.q.z - .028 + this.side * .045], dir: [1, 0, 0], n: [0, 0, this.side] }; }
  update(dt, p) {
    const was = this.a; this.kt += dt; this.bolt += ((this.locked ? 1 : 0) - this.bolt) * Math.min(1, dt * 18); if (this.locked) { this.a = this.v = 0; this.goal = null; }
    else if (this.held !== null && this.k === 'rail') this.v += (cl((this.want - this.a) * 18, -5, 5) - this.v) * Math.min(1, dt * 24);
    else if (this.goal !== null) { const d = this.goal - this.a; this.v += (cl(d * 7, -2.4, 2.4) - this.v) * Math.min(1, dt * 9); if (Math.abs(d) < .008) { this.a = this.goal; this.goal = null; this.v = 0; } }
    else { this.v *= Math.exp(-dt * 7); if (Math.abs(this.v) < .03) this.v = 0; if (this.a > .88 && this.a < 1) this.goal = 1; }   // the last inch: the weights take it home
    this.a += this.v * dt; const q = this.q;
    if (p && this.a < was && Math.abs(p.pos.z - q.z) < .55 && p.pos.x > q.x0 - .3 && p.pos.x < q.x1 + .3 && p.pos.y + p.body.L > q.y0 + .05 && p.pos.y < q.y1 && was > .9) { this.a = Math.max(.9, this.a); this.v = 0; }   // not on your back
    if (this.a > 1) { if (this.v > .6) this.on('knock', Math.min(1, this.v / 3)); this.a = 1; this.v = 0; } if (this.a < 0) { if (this.v < -.6) this.on('knock', Math.min(1, -this.v / 3)); this.a = 0; this.v = 0; }
    if (Math.abs(this.a - was) > .0005 && (this.rub = (this.rub || 0) - Math.abs(this.a - was)) < 0) { this.rub = .16; this.on('rub', Math.min(1, .25 + Math.abs(this.v) * .3)); }
    if (Math.abs(this.a - this.sent) > .004 || (this.a === 0 || this.a === 1) && this.sent !== this.a) { this.sent = this.a; this.city.setSash(this.i, this.a); }
  }
}
