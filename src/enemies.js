// Almanac's machines. Skimmers hover and shoot, Haulers walk and charge. The Gantry is the last fight.
import * as THREE from 'three';
import { merge, M, litMaterial } from './shading.js';
import { SPIRE } from './city.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V();
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const PAL = [0xc9c3b1, 0x35474a, 0x1b2022, 0xd8622c, 0xff8a3c, 0x7fe0d0], GLOW = [0, 0, 0, 0, 2.4, 1.7], BLACK = [0x23272b, 0x14181a, 0x0c0e0f, 0x6e1f1a, 0xff3a2a, 0xff6a4a];   // cream belongs to Almanac, black to Breakwater

class Machine {
  constructor(w, pos) { this.w = w; this.pos = pos.clone(); this.vel = V(); this.obj = new THREE.Group(); this.mat = litMaterial(w.side ? BLACK : PAL, GLOW); this.alive = true; this.flash = 0; this.stun = 0; this.cool = 1 + Math.random() * 2; this.wind = 0; this.seed = Math.random() * 9; w.scene.add(this.obj); }
  mesh(parts, p = this.obj) { const m = new THREE.Mesh(merge(parts), this.mat); p.add(m); return m; }
  hit(n, dir) { if (!this.alive) return; this.hp -= n; this.flash = 1; this.stun = Math.max(this.stun, .45); this.wind = 0; if (dir) this.vel.addScaledVector(dir, 9 / (this.mass || 1)); this.w.sfx('hit'); this.w.sparks(this.pos, 8); if (this.hp <= 0) this.die(); }
  die() { this.alive = false; this.w.sfx('break'); this.w.sparks(this.pos, 26); this.w.scene.remove(this.obj); this.w.onKill?.(this); }
  tick(dt) { this.flash = Math.max(0, this.flash - dt * 6); this.mat.uniforms.uFlash.value = this.flash * .7; this.stun -= dt; this.cool -= dt; }
}

class Skimmer extends Machine {
  constructor(w, p) {
    super(w, p); this.hp = 2; this.r = .9; this.kind = 'skimmer';
    this.mesh([{ g: new THREE.SphereGeometry(.42, 12, 8), m: M(0, 0, 0, 0, 0, 0, 1, .62, 1.25), s: 0 }, { g: cyl(.2, .2, .1, 12), m: M(0, -.02, .5, Math.PI / 2), s: 4 }, { g: box(1.7, .07, .3), m: M(0, .1, -.05), s: 1 }, { g: box(.08, .4, .5), m: M(0, .22, -.42), s: 3 }, { g: box(.3, .12, .5), m: M(0, -.28, 0), s: 2 }]);
    this.rot = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * .92, .12, -.05); this.obj.add(g); this.mesh([{ g: new THREE.TorusGeometry(.4, .045, 6, 18), m: M(0, 0, 0, Math.PI / 2), s: 3 }, { g: box(.74, .03, .09), s: 2 }, { g: cyl(.07, .07, .14), s: 5 }], g); return g; });
    this.orb = Math.random() * 6.28; this.dist = 9 + Math.random() * 5;
  }
  tick(dt, p, t) {
    super.tick(dt); this.orb += dt * .45 * (this.seed > 4 ? 1 : -1);
    const want = t1.set(p.x + Math.cos(this.orb) * this.dist, p.y + 3.2 + Math.sin(t * 1.3 + this.seed) * 1.2, p.z + Math.sin(this.orb) * this.dist);
    if (this.stun > 0) this.vel.multiplyScalar(1 - dt * 3), this.vel.y -= dt * 5; else { t2.copy(want).sub(this.pos); const d = t2.length(); this.vel.lerp(t2.multiplyScalar(Math.min(30, d * 1.6) / (d || 1)), Math.min(1, dt * 2.6)); }
    const s = this.vel.length(); if (s > .5) { t2.copy(this.vel).divideScalar(s); const h = this.w.city.ray(this.pos.x, this.pos.y, this.pos.z, t2.x, t2.y, t2.z, s * dt + 1.2); if (h) { if (this.stun > 0 && s > 13) this.hit(Math.min(4, Math.round(s / 9)));  this.vel.addScaledVector(t2.set(h.nx, h.ny, h.nz), s * 1.2 + 2); this.orb += 1; } }
    this.pos.addScaledVector(this.vel, dt); this.obj.position.copy(this.pos); this.obj.lookAt(p.x, p.y + 1.1, p.z); this.obj.rotateZ(Math.sin(t * 2 + this.seed) * .12 + (this.stun > 0 ? t * 12 : 0)); this.rot.forEach(r => { r.rotation.y += dt * 30; });
    const d = this.pos.distanceTo(t2.set(p.x, p.y + 1, p.z));
    if (this.wind > 0) { this.wind -= dt; this.mat.uniforms.uFlash.value = .35 + .35 * Math.sin(t * 40); if (this.wind <= 0) { this.w.shoot(this.pos, t2.set(p.x + p.vx * d / 34, p.y + 1 + p.vy * d / 60, p.z + p.vz * d / 34)); this.cool = 2.4 + Math.random() * 2; } }
    else if (this.cool < 0 && d < 34 && this.stun < 0 && this.w.mayAttack()) { this.wind = .75; this.w.sfx('aim'); }
  }
}

class Hauler extends Machine {
  constructor(w, p, big = false) {
    super(w, p); this.hp = big ? 9 : 5; this.r = big ? 1.8 : 1.3; this.mass = big ? 3 : 1.7; this.kind = 'hauler'; this.k = big ? 1.45 : 1; this.obj.scale.setScalar(this.k);
    this.mesh([{ g: box(1.7, .8, 1.2), m: M(0, 1.5, 0), s: 0 }, { g: box(1.74, .2, 1.24), m: M(0, 1.35, 0), s: 3 }, { g: cyl(.32, .42, .5, 10), m: M(0, 2.1, -.1), s: 1 }, { g: box(.7, .16, .1), m: M(0, 2.12, .3), s: 4 }, { g: cyl(.2, .2, 1.9, 10), m: M(0, 1.6, -.62, 0, 0, Math.PI / 2), s: 2 }]);
    this.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const g = new THREE.Group(); g.position.set(x * .8, 1.4, z * .5); this.obj.add(g); this.mesh([{ g: box(.22, .9, .26), m: M(x * .25, -.3, z * .12, 0, 0, x * .5), s: 1 }, { g: box(.18, .8, .2), m: M(x * .42, -.98, z * .16), s: 2 }, { g: box(.4, .1, .42), m: M(x * .42, -1.36, z * .16), s: 3 }], g); return g; });
    this.claw = [-1, 1].map(x => { const g = new THREE.Group(); g.position.set(x * .75, 1.7, .6); this.obj.add(g); this.mesh([{ g: box(.24, .24, 1), m: M(0, 0, .4), s: 1 }, { g: box(.12, .5, .5), m: M(-x * .12, 0, 1.05), s: 3 }], g); return g; });
  }
  get pos2() { return this.pos; }
  tick(dt, p, t) {
    super.tick(dt); const dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.obj.rotation.y += Math.atan2(Math.sin(Math.atan2(dx, dz) - this.obj.rotation.y), Math.cos(Math.atan2(dx, dz) - this.obj.rotation.y)) * Math.min(1, dt * 4);
    let sp = 0; if (this.lunge > 0) { this.lunge -= dt; sp = -1; if (d < 2.6 * this.k && Math.abs(p.y - this.pos.y + 1) < 3) { this.w.hurt(18, this.pos); this.lunge = 0; } }
    else if (this.stun > 0) sp = -1; else if (this.wind > 0) { this.wind -= dt; this.mat.uniforms.uFlash.value = .35 + .35 * Math.sin(t * 40); if (this.wind <= 0) { this.vel.set(dx / d * 21, 0, dz / d * 21); this.lunge = .55; this.cool = 2.5 + Math.random(); } }
    else if (d < 9 && this.cool < 0 && Math.abs(p.y - this.pos.y) < 5 && this.w.mayAttack()) { this.wind = .7; this.w.sfx('aim'); } else sp = d > 4 ? 5.5 : 0;
    if (sp >= 0) { this.vel.x += (dx / d * sp - this.vel.x) * Math.min(1, dt * 6); this.vel.z += (dz / d * sp - this.vel.z) * Math.min(1, dt * 6); } else { this.vel.x *= 1 - dt * 2.4; this.vel.z *= 1 - dt * 2.4; }
    const s = Math.hypot(this.vel.x, this.vel.z), o = this.pos.y; if (s > .1) { const h = this.w.city.ray(this.pos.x, o, this.pos.z, this.vel.x / s, 0, this.vel.z / s, s * dt + 1.3 * this.k); if (h) { if (this.stun > 0 && s > 11) this.hit(2); this.vel.multiplyScalar(-.3); } else { const f = this.w.city.floorBelow(this.pos.x + this.vel.x * dt, o + .5, this.pos.z + this.vel.z * dt); if (f > o - 4) { this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; } } }
    const f = this.w.city.floorBelow(this.pos.x, o + .6, this.pos.z) + 1.4 * this.k; this.pos.y += (f - this.pos.y) * Math.min(1, dt * 10); this.obj.position.set(this.pos.x, this.pos.y - 1.4 * this.k, this.pos.z);
    this.ph = (this.ph || 0) + s * dt * 2.2; this.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.ph + (i % 3 ? Math.PI : 0)) * Math.min(.5, s * .1); }); this.claw.forEach((c, i) => { c.rotation.y = (i ? 1 : -1) * (this.wind > 0 ? .7 : .15); c.rotation.x = this.wind > 0 ? -.5 : 0; });
  }
}

// The Gantry: a slewing crane bolted to the Spire roof. Break three counterweights, then the core.
class Weight extends Machine { constructor(w, g, i) { super(w, V()); this.g = g; this.i = i; this.hp = 4; this.r = 2; this.mass = 1e6; this.kind = 'weight'; this.mesh([{ g: box(2.6, 2.6, 2.6), s: 1 }, { g: box(2.7, .5, 2.7), s: 3 }, { g: box(1.2, 1.2, 2.8), s: 4 }, { g: cyl(.1, .1, 12, 6), m: M(0, 7, 0), s: 2 }]); }
  tick(dt, p, t) { super.tick(dt); const a = this.g.ang + 2.2 + this.i * 1.35; this.pos.set(this.g.x + Math.cos(a) * 21, this.g.y + 9 + Math.sin(t * .9 + this.i * 2) * 2.4, this.g.z + Math.sin(a) * 21); this.obj.position.copy(this.pos); this.obj.rotation.y = -a; } }
class Core extends Machine {
  constructor(w, g) { super(w, V(g.x, g.y + 3, g.z)); this.g = g; this.hp = 14; this.max = 14; this.r = 3; this.mass = 1e6; this.kind = 'core'; this.mesh([{ g: cyl(2.8, 3.4, 5, 8), s: 0 }, { g: cyl(3, 3, .5, 8), m: M(0, 1.4, 0), s: 3 }, { g: cyl(1.4, 1.4, 6.2, 12), s: 1 }]); this.eye = this.mesh([{ g: new THREE.TorusGeometry(2.95, .35, 6, 28), m: M(0, 0, 0, Math.PI / 2), s: 4 }]); this.obj.position.copy(this.pos); this.shut = true; }
  hit(n, d) { if (this.shut) { this.w.sfx('hit'); this.w.note?.('Its core is sealed. Break the counterweights first.'); return; } super.hit(n, d); }
  tick(dt, p, t) { super.tick(dt); this.eye.visible = !this.shut || Math.sin(t * 6) > 0; this.eye.scale.setScalar(this.shut ? 1 : 1 + Math.sin(t * 8) * .06); }
}
export class Gantry {
  constructor(w) {
    this.w = w; this.x = SPIRE.x; this.y = SPIRE.roof; this.z = SPIRE.z; this.ang = 0; this.spin = .5; this.phase = 0; this.t = 0; this.spawn = 6;
    this.core = new Core(w, this); this.weights = [0, 1, 2].map(i => new Weight(w, this, i)); w.list.push(this.core, ...this.weights);
    this.mat = litMaterial(w.side ? BLACK : PAL, GLOW); this.arm = new THREE.Group(); this.arm.position.set(this.x, this.y, this.z); w.scene.add(this.arm);
    const p = [{ g: cyl(1, 1.6, 20, 8), m: M(0, 14, 0), s: 1 }, { g: box(5, 3, 5), m: M(0, 24, 0), s: 0 }, { g: box(5.1, .6, 5.1), m: M(0, 23, 0), s: 3 }];
    for (const a of [0, 1]) p.push({ g: box(29, .5, .5), m: M(a ? -17 : 17, 1.2, 0), s: 3 }, { g: box(29, .18, .7), m: M(a ? -17 : 17, 1.2, 0), s: 4 });
    for (let i = 0; i < 3; i++) { const a = 2.2 + i * 1.35; p.push({ g: box(22, .8, .8), m: M(Math.cos(a) * 11, 22, Math.sin(a) * 11, 0, -a), s: 1 }); }
    this.arm.add(new THREE.Mesh(merge(p), this.mat));
  }
  get left() { return this.weights.filter(w => w.alive).length; }
  get frac() { return this.left ? .5 + .5 * this.weights.reduce((a, w) => a + Math.max(0, w.hp), 0) / 12 : .5 * Math.max(0, this.core.hp) / 14; }
  update(dt, p) {
    this.t += dt; const n = this.left; this.core.shut = n > 0; this.spin += ((.55 + (3 - n) * .22) - this.spin) * dt; this.ang += this.spin * dt; this.arm.rotation.y = -this.ang;
    const dx = p.x - this.x, dz = p.z - this.z, r = Math.hypot(dx, dz); if (r > 3 && r < 31.5 && p.y - this.y < 1.35 && p.y - this.y > -1) { const a = Math.atan2(dz, dx) - this.ang, off = Math.abs(Math.sin(a)) * r; if (off < .8) this.w.hurt(16, t1.set(this.x, this.y, this.z), 15); }
    if ((this.spawn -= dt) < 0) { this.spawn = 11; const live = this.w.list.filter(e => e.alive && e.kind === 'skimmer').length; for (let i = live; i < 2 + (3 - n) * .7; i++) this.w.add('skimmer', this.x + (Math.random() - .5) * 40, this.y + 16, this.z + (Math.random() - .5) * 40); }
    return !this.core.alive;
  }
  dispose() { this.w.scene.remove(this.arm); }
}

// The runaway steel truck
export class Truck extends Machine {
  constructor(w, x, z) { super(w, V(x, 1.6, z)); this.hp = 6; this.r = 3.4; this.mass = 1e6; this.kind = 'truck'; this.sp = 18; this.mesh([{ g: box(2.7, 2.5, 2.4), m: M(0, .2, 4.4), s: 0 }, { g: box(2.5, .8, .1), m: M(0, .7, 5.62), s: 2 }, { g: box(2.8, .4, 12), m: M(0, -.7, -1), s: 1 }, ...[-.9, 0, .9].map(a => ({ g: box(.6, .7, 9.6), m: M(a, -.1, -2.2), s: 3 })), { g: box(1.8, .5, 8.8), m: M(0, .55, -2.2), s: 3 }, { g: box(2.2, .12, .12), m: M(0, 1.5, 4), s: 4 }, ...[-5.6, -4.2, 0, 4.2].flatMap(z => [-1.2, 1.2].map(x => ({ g: cyl(.6, .6, .5, 12), m: M(x, -1, z, 0, 0, Math.PI / 2), s: 2 })))]); }
  hit(n) { super.hit(Math.min(n, 1)); this.sp = 7 + this.hp * 1.6; }
  tick(dt) { super.tick(dt); this.v = (this.v ?? 18) + (this.sp - (this.v ?? 18)) * dt; this.pos.z += this.v * dt; this.obj.position.copy(this.pos); }
}

export class Machines {
  constructor(scene, city) {
    this.scene = scene; this.city = city; this.list = []; this.side = 0; this.sfx = () => {}; this.hurt = () => {}; this.atk = 0;
    this.bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060 }), 40); this.bm.frustumCulled = false; this.bm.count = 0; scene.add(this.bm); this.bolts = [];
    this.pm = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .09, .09), new THREE.MeshBasicMaterial({ color: 0xffcf8a }), 160); this.pm.frustumCulled = false; this.pm.count = 0; scene.add(this.pm); this.bits = [];
  }
  add(kind, x, y, z) { const e = kind === 'skimmer' ? new Skimmer(this, V(x, y, z)) : new Hauler(this, V(x, y + 1.4, z), kind === 'big'); this.list.push(e); return e; }
  mayAttack() { if (this.atk > 0) return false; this.atk = .55; return true; }
  shoot(from, to) { const d = to.clone().sub(from).normalize(); this.bolts.push({ p: from.clone().addScaledVector(d, .9), v: d.multiplyScalar(27), t: 0 }); if (this.bolts.length > 40) this.bolts.shift(); this.sfx('bolt'); }
  sparks(p, n) { for (let i = 0; i < n; i++) { this.bits.push({ p: p.clone(), v: V(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(14), t: .5 + Math.random() * .4 }); } if (this.bits.length > 160) this.bits.splice(0, this.bits.length - 160); }
  get alive() { let n = 0; for (const e of this.list) if (e.alive) n++; return n; }
  clear() { for (const e of this.list) if (e.alive) { e.alive = false; this.scene.remove(e.obj); } this.list.length = 0; this.bolts.length = 0; }
  // best target in a cone around the view direction
  target(o, d, range, cone) { const city = this.city; let b = null, bs = 1e9; for (const e of this.list) { if (!e.alive || e.shut) continue; t1.copy(e.pos).sub(o); const l = t1.length(); if (l > range + e.r) continue; const a = t1.angleTo(d) - e.r / Math.max(l, 1); if (a > cone) continue; const s = l * .05 + a * 3; if (s < bs && (!city || city.sees(o, e.pos, e.r + .4))) { bs = s; b = e; } } return b; }
  update(dt, p, t) {
    this.atk -= dt; for (const e of this.list) if (e.alive) e.tick(dt, p, t); if (this.list.length > 30) this.list = this.list.filter(e => e.alive);
    const m = new THREE.Matrix4(); let n = 0;
    this.bolts = this.bolts.filter(b => { b.t += dt; const l = b.v.length() * dt; t1.copy(b.v).normalize(); if (b.t > 3 || this.city.ray(b.p.x, b.p.y, b.p.z, t1.x, t1.y, t1.z, l)) { this.sparks(b.p, 3); return false; } b.p.addScaledVector(b.v, dt); if (t2.set(p.x, p.y + 1, p.z).distanceTo(b.p) < .95) { this.hurt(11, b.p); return false; } m.makeTranslation(b.p.x, b.p.y, b.p.z); if (n < 40) this.bm.setMatrixAt(n++, m); return true; }); this.bm.count = n; this.bm.instanceMatrix.needsUpdate = true;
    n = 0; this.bits = this.bits.filter(b => { b.t -= dt; if (b.t < 0) return false; b.v.y -= 20 * dt; b.p.addScaledVector(b.v, dt); m.makeTranslation(b.p.x, b.p.y, b.p.z); this.pm.setMatrixAt(n++, m); return true; }); this.pm.count = n; this.pm.instanceMatrix.needsUpdate = true;
  }
}
