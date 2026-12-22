// Gannet: the hero model, six wash-worn suits, and procedural poses. Named for the seabird that dives from great height.
import * as THREE from 'three';
import { merge, M, litMaterial } from './shading.js';

// slots: 0 coat, 1 trousers, 2 dark trim, 3 accent, 4 lens, 5 metal, 6 fin tip
export const SUITS = [
  { id: 'gannet', name: 'Gannet', head: 'hood', need: 0, note: 'The first one. Cream polyester shell, saffron hood, ink-dipped fins.', c: [0xeee6d2, 0x4a5458, 0x17191c, 0xe9a93c, 0x6fd6c8, 0x8f9797, 0x17191c] },
  { id: 'dockhand', name: 'Dockhand', head: 'brim', need: 2, note: 'Hi-vis orange polyester with a wide storm brim.', c: [0xd9651f, 0x3c3a36, 0x26231f, 0xd9d5bd, 0xffd27a, 0xa7a294, 0xd9d5bd] },
  { id: 'nightwatch', name: 'Night Watch', head: 'hood', need: 4, note: 'Black polyester twill with teal piping. Made for after dark.', c: [0x1d2b30, 0x11181b, 0x0b0d0f, 0x37a596, 0xffb85a, 0x55656a, 0x37a596] },
  { id: 'brass', name: 'Hardhat Diver', head: 'dome', need: 6, note: "Teo's old salvage helmet over a tan polyester suit.", c: [0xa98a5a, 0x6f5b3f, 0x33291d, 0xc98f2e, 0xbdf3e6, 0xc99b3c, 0x33291d] },
  { id: 'tug', name: 'Tug Captain', head: 'brim', need: 8, note: 'Bottle green polyester, cream stack band.', c: [0x2f5c46, 0x2a2d30, 0x15191a, 0xe8dfc6, 0xffc766, 0xb08d4c, 0xe8dfc6] },
  { id: 'stormglass', name: 'Storm Glass', head: 'dome', need: 'buoys', note: 'Earned by relighting fifteen harbour lights.', c: [0x7d6a9a, 0x3a3550, 0x1d1a2b, 0xf0c27a, 0xfff0c4, 0xb9b2cc, 0xf0c27a] },
];
const cap = (r, l, a = 8) => new THREE.CapsuleGeometry(r, l, 3, a), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);

export function headGeo(kind) {
  // Nico without his helmet: short dark hair, square jaw, a radio bud in one ear
  if (kind === 'bare') return merge([{ g: sph(.118, 20, 16), m: M(0, .145, .005, 0, 0, 0, .92, 1.08, 1), s: 7 }, { g: new THREE.CapsuleGeometry(.062, .05, 4, 14), m: M(0, .062, .03, 0, 0, Math.PI / 2, .8, 1.02, 1.1), s: 7 }, { g: cyl(.064, .074, .14, 12), m: M(0, -.01, -.01), s: 7 },
    { g: new THREE.ConeGeometry(.02, .056, 6), m: M(0, .124, .128, -.35), s: 7 }, ...[-1, 1].flatMap(s => [{ g: sph(.013, 8, 6), m: M(s * .041, .152, .11), s: 2 }, { g: box(.05, .012, .014), m: M(s * .042, .18, .108, 0, 0, -s * .06), s: 2 }, { g: sph(.025, 8, 6), m: M(s * .109, .135, 0, 0, 0, 0, .5, 1.25, .9), s: 7 }, { g: box(.012, .06, .03), m: M(s * .106, .17, .012), s: 2 }]),
    { g: box(.05, .007, .01), m: M(0, .073, .1), s: 2 }, { g: cyl(.014, .014, .02, 8), m: M(.12, .135, .004, 0, 0, Math.PI / 2), s: 3 },
    { g: new THREE.SphereGeometry(.124, 20, 12, 0, 6.3, 0, 1.45), m: M(0, .165, -.012, -.32, 0, 0, .95, 1.02, 1), s: 2 }, ...Array.from({ length: 9 }, (_, i) => ({ g: new THREE.ConeGeometry(.026, .075, 5), m: M((i % 3 - 1) * .05 + (i > 2 ? .012 : 0), .272 - Math.floor(i / 3) * .004, .07 - Math.floor(i / 3) * .055, .95, 0, (i % 3 - 1) * -.35), s: 2 }))]);
  const lens = [{ g: cyl(.062, .062, .05, 14), m: M(-.062, .13, .125, Math.PI / 2 - .1, 0, .0), s: 4 }, { g: cyl(.062, .062, .05, 14), m: M(.062, .13, .125, Math.PI / 2 - .1, 0, 0), s: 4 }, { g: new THREE.TorusGeometry(.066, .014, 6, 16), m: M(-.062, .135, .148, -.1), s: 5 }, { g: new THREE.TorusGeometry(.066, .014, 6, 16), m: M(.062, .135, .148, -.1), s: 5 }];
  const face = [{ g: sph(.135), m: M(0, .13, 0, 0, 0, 0, .95, 1.12, 1), s: 2 }, { g: cyl(.055, .06, .12, 8), m: M(0, 0, 0), s: 2 }];
  if (kind === 'dome') return merge([{ g: sph(.2, 18, 14), m: M(0, .13, 0), s: 5 }, { g: cyl(.21, .23, .07, 18), m: M(0, -.03, 0), s: 3 }, { g: cyl(.1, .1, .08, 16), m: M(0, .15, .17, Math.PI / 2), s: 4 }, { g: new THREE.TorusGeometry(.105, .02, 6, 18), m: M(0, .15, .205), s: 3 }, ...[-1, 1].map(s => ({ g: cyl(.055, .055, .06, 12), m: M(s * .185, .15, .05, 0, 0, Math.PI / 2), s: 4 })), { g: cyl(.03, .04, .09, 8), m: M(0, .34, -.02), s: 5 }]);
  if (kind === 'brim') return merge([...face, ...lens, { g: sph(.155, 14, 8), m: M(0, .17, -.01, 0, 0, 0, 1, .95, 1.05), s: 0 }, { g: cyl(.15, .3, .07, 18), m: M(0, .225, -.05, -.16), s: 0 }, { g: cyl(.158, .158, .03, 16), m: M(0, .262, -.02, -.1), s: 3 }]);
  // hood with a swept, beak-like peak and a pale crest
  return merge([...face, ...lens, { g: sph(.165, 16, 12), m: M(0, .155, -.03, 0, 0, 0, 1, 1.08, 1.08), s: 3 }, { g: new THREE.ConeGeometry(.115, .2, 10), m: M(0, .235, .1, 1.25, 0, 0, 1.15, 1, .45), s: 3 }, { g: new THREE.ConeGeometry(.13, .3, 9), m: M(0, .11, -.2, -2.1, 0, 0, 1, 1, .7), s: 3 }, { g: cyl(.13, .17, .1, 14), m: M(0, -.01, -.01), s: 0 }]);
}

export class Hero {
  constructor(scene) {
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; scene.add(this.root); this.mat = litMaterial(SUITS[0].c, [0, 0, 0, 0, .75], { side: THREE.DoubleSide }); this.mat.uniforms.uFabric.value = 1; this.mat.uniforms.pal.value[7].set(0xa9714c);
    const J = (p, x, y, z, parts) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); if (parts) { const m = new THREE.Mesh(merge(parts), this.mat); m.frustumCulled = false; o.add(m); } return o; };
    this.body = J(this.root, 0, .95, 0);
    this.hips = J(this.body, 0, 0, 0, [{ g: cap(.135, .08), m: M(0, .02, 0, 0, 0, Math.PI / 2, 1, 1, .85), s: 1 }, { g: cyl(.165, .17, .07, 14), m: M(0, .09, 0, 0, 0, 0, 1, 1, .8), s: 2 }, { g: box(.09, .06, .04), m: M(0, .09, .14), s: 5 }, { g: cyl(.055, .055, .09, 10), m: M(-.17, .07, .02, 0, 0, Math.PI / 2), s: 5 }]);
    // split coat-tails
    this.tails = [-1, 1].map(s => J(this.hips, s * .075, .06, -.1, [{ g: box(.15, .44, .022), m: M(0, -.22, 0, 0, 0, s * .05), s: 0 }, { g: box(.15, .08, .026), m: M(-s * .01, -.43, 0, 0, 0, s * .05), s: 6 }]));
    this.chest = J(this.body, 0, .12, 0, [{ g: cap(.165, .24, 12), m: M(0, .22, 0, 0, 0, 0, 1.17, 1, .8), s: 0 }, { g: box(.014, .38, .02), m: M(0, .2, .13, -.03), s: 5 }, ...[-1, 1].map(q => ({ g: box(.022, .3, .02), m: M(q * .085, .25, .118, -.03, 0, q * .3), s: 3 })), { g: cyl(.12, .16, .08, 12), m: M(0, .43, 0), s: 2 }, { g: box(.27, .26, .11), m: M(0, .24, -.16), s: 2 }, { g: cyl(.07, .07, .24, 12), m: M(0, .28, -.22, 0, 0, Math.PI / 2), s: 5 }, { g: box(.38, .05, .3), m: M(0, .3, 0, 0, 0, .55), s: 2 }]);
    this.head = J(this.chest, 0, .5, 0); this.headMesh = new THREE.Mesh(headGeo('hood'), this.mat); this.headMesh.frustumCulled = false; this.head.add(this.headMesh); this.carry = new THREE.Mesh(this.headMesh.geometry, this.mat); this.carry.frustumCulled = false; this.carry.position.set(-.27, -.12, -.03); this.carry.rotation.set(.3, -1.2, .2); this.carry.scale.setScalar(.92); this.carry.visible = false; this.hips.add(this.carry); this.masked = true; this.bare = headGeo('bare');
    this.arm = []; this.fore = []; this.leg = []; this.shin = []; this.fin = [];
    for (const s of [-1, 1]) {
      const a = J(this.chest, s * .252, .37, 0, [{ g: cap(.068, .2), m: M(0, -.13, 0), s: 0 }, { g: box(.012, .26, .034), m: M(s * .068, -.13, 0), s: 3 }, { g: sph(.088), m: M(0, .0, 0), s: 0 }]); a.rotation.order = 'ZXY';
      const f = J(a, 0, -.29, 0, [{ g: cap(.055, .18), m: M(0, -.12, 0), s: 2 }, { g: cyl(.082, .082, .09, 14), m: M(s * .05, -.13, 0, 0, 0, Math.PI / 2), s: 5 }, { g: cyl(.06, .06, .1, 14), m: M(s * .055, -.13, 0, 0, 0, Math.PI / 2), s: 3 }, { g: sph(.06, 10, 8), m: M(0, -.29, 0, 0, 0, 0, .9, 1.25, 1), s: 2 }]);
      const fg = new THREE.BufferGeometry(), S = s; fg.setAttribute('position', new THREE.Float32BufferAttribute([0, .38, -.06, S * .72, .4, -.04, 0, -.32, -.1, S * .72, .4, -.04, S * .52, .02, -.1, 0, -.32, -.1], 3)); fg.setAttribute('slot', new THREE.Float32BufferAttribute([0, 0, 0, 6, 6, 6], 1)); fg.computeVertexNormals();
      const fin = new THREE.Mesh(fg, this.mat); fin.frustumCulled = false; this.chest.add(fin); fin.visible = false; this.fin.push(fin);
      const l = J(this.hips, s * .095, -.03, 0, [{ g: cap(.085, .27), m: M(0, -.2, 0), s: 1 }, { g: box(.012, .36, .036), m: M(s * .084, -.2, 0), s: 3 }]);
      const h = J(l, 0, -.43, 0, [{ g: cap(.062, .24), m: M(0, -.17, 0), s: 1 }, { g: cyl(.078, .07, .2, 10), m: M(0, -.3, 0), s: 2 }, { g: box(.12, .1, .27), m: M(0, -.43, .05), s: 2 }, { g: box(.125, .03, .28), m: M(0, -.475, .05), s: 3 }]);
      this.arm.push(a); this.fore.push(f); this.leg.push(l); this.shin.push(h);
    }
    this.cur = new Float32Array(16); this.phase = 0; this.strikeT = 0; this.suit(SUITS[0]);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.55, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); scene.add(this.blob);
  }
  suit(s) { const u = this.mat.uniforms.pal.value; s.c.forEach((c, i) => u[i].set(c)); this.helmet = headGeo(s.head); this.current = s; this.mask(this.masked); }
  mask(on) { this.masked = on; this.headMesh.geometry = on ? this.helmet : this.bare; this.carry.geometry = this.helmet; this.carry.visible = !on; }
  strike() { this.strikeT = .32; this.sn = (this.sn || 0) + 1; }
  // pose vector: spine, head, armLx, armLz, armRx, armRz, foreL, foreR, legL, legR, shinL, shinR, pitch, roll, lift, fin
  update(dt, p, city, time, look) {
    const v = p.vel, sp = Math.hypot(v.x, v.z), st = p.state, t = [0, 0, 0, .12, 0, -.12, -.25, -.25, 0, 0, 0, 0, 0, 0, 0, 0];
    this.phase += dt * (st === 'wall' || st === 'cling' ? 11 * Math.min(1, Math.abs(v.y) / 4) : 4.5 + sp * .62); const s = Math.sin(this.phase), c = Math.cos(this.phase);
    if (st === 'idle') { const b = Math.sin(time * 1.8) * .03; t[0] = .04 + b; t[3] = .2; t[5] = -.2; t[8] = -.06; t[9] = .1; t[10] = .08; t[11] = .06; }
    else if (st === 'run') { const a = Math.min(1, sp / 9); t[0] = .28 * a; t[1] = -.2 * a; t[2] = s * 1.05 * a; t[4] = -s * 1.05 * a; t[6] = t[7] = -1.25 * a; t[8] = -s * 1.05 * a - .15; t[9] = s * 1.05 * a - .15; t[10] = Math.max(0, c) * 1.6 * a + .2; t[11] = Math.max(0, -c) * 1.6 * a + .2; t[14] = Math.abs(c) * .05; }
    else if (st === 'wall' || st === 'cling') { t[2] = -2.4 + s * .6; t[4] = -2.4 - s * .6; t[6] = t[7] = -.6; t[8] = -1 + s * .7; t[9] = -1 - s * .7; t[10] = t[11] = 1.3; t[1] = -.5; t[12] = st === 'cling' ? .05 : -.1; }
    else if (st === 'swing') { const L = p.lines[0].on, Q = p.lines[1].on, fwd = Math.max(-1, Math.min(1, v.y / 18)); t[2] = L ? -3.02 : -.9; t[3] = L ? .1 : .7; t[4] = Q ? -3.02 : -.9; t[5] = Q ? -.1 : -.7; t[6] = L ? -.05 : -.7; t[7] = Q ? -.05 : -.7; t[8] = -.55 - fwd * .5; t[9] = -.15 - fwd * .3; t[10] = .7; t[11] = 1.15; t[0] = -.12; t[1] = .15; }
    else if (st === 'zip') { t[12] = 1.15; t[2] = t[4] = -2.95; t[6] = t[7] = -.05; t[8] = .1; t[9] = -.5; t[10] = .3; t[11] = 1.1; t[1] = -.8; }
    else if (st === 'dive') { t[12] = 2.5; t[2] = t[4] = .35; t[3] = .35; t[5] = -.35; t[6] = t[7] = 0; t[8] = .05; t[9] = -.05; t[1] = -.35; }
    else if (st === 'glide') { t[12] = 1.25; t[2] = t[4] = 0; t[3] = 1.5; t[5] = -1.5; t[6] = t[7] = 0; t[8] = t[9] = .1; t[10] = t[11] = .15; t[1] = -.9; t[13] = -(p.bank || 0) * .5; t[15] = 1; }
    else { const u = v.y > 0; t[0] = u ? -.05 : .15; t[2] = u ? -.5 : -1.3; t[4] = u ? .4 : -1; t[3] = u ? .4 : 1; t[5] = u ? -.4 : -1; t[6] = t[7] = -.7; t[8] = u ? -1.1 : -.5; t[9] = u ? -.1 : -.2; t[10] = u ? 1.5 : .8; t[11] = u ? .7 : .5; }
    if (this.strikeT > 0) { this.strikeT -= dt; const k = Math.sin(Math.min(1, (.32 - this.strikeT) / .2) * Math.PI * .9), m = this.sn % 3; if (m === 2) { t[8] = -1.75 * k; t[10] = .1; t[0] = -.45 * k; } else { const a = m ? 2 : 4; t[a] = -1.6 * k; t[a === 2 ? 6 : 7] = -.1; t[0] = .3 * k; } }
    const k = 1 - Math.exp(-dt * (this.strikeT > 0 ? 30 : 13)), q = this.cur; for (let i = 0; i < 16; i++) q[i] += (t[i] - q[i]) * k;
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z); this.body.position.y = .95 + q[14] - (st === 'idle' ? .02 : 0);
    let pitch = q[12], roll = q[13]; const l = p.lines.find(l => l.on);
    if (l && st === 'swing') { const dx = l.x - p.pos.x, dy = l.y - p.pos.y - 1, dz = l.z - p.pos.z, n = Math.hypot(dx, dy, dz), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw); pitch += Math.atan2((dx * sy + dz * cy) / n, dy / n + .35) * .75; roll += -Math.atan2((dx * cy - dz * sy) / n, dy / n + .35) * .75; }
    this.root.rotation.set(0, p.yaw, 0); this.rp = (this.rp || 0) + (pitch - (this.rp || 0)) * k; this.rr = (this.rr || 0) + (roll - (this.rr || 0)) * k; this.body.rotation.set(this.rp, 0, this.rr);
    this.chest.rotation.x = q[0]; this.head.rotation.x = q[1] - q[0] * .5;
    if (look !== undefined && st === 'idle') { let d = look - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.head.rotation.y = Math.max(-1, Math.min(1, d)) * .8; } else this.head.rotation.y *= .9;
    this.arm[0].rotation.set(q[2], 0, -q[3]); this.arm[1].rotation.set(q[4], 0, -q[5]); this.fore[0].rotation.x = q[6]; this.fore[1].rotation.x = q[7];
    this.leg[0].rotation.x = q[8]; this.leg[1].rotation.x = q[9]; this.shin[0].rotation.x = q[10]; this.shin[1].rotation.x = q[11];
    for (const f of this.fin) { f.visible = q[15] > .1; f.scale.set(q[15], 1, 1); }
    // Feet: find the floor under each sole, bend the knee where it is higher, and set the hips so nothing sinks or floats
    if (p.grounded || this.plant > .01) {
      this.plant = (this.plant || 0) + ((p.grounded ? 1 : 0) - (this.plant || 0)) * Math.min(1, dt * 16); const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), sole = i => { const a = q[8 + i] + this.rp, b = a + q[10 + i], x = (i ? 1 : -1) * .095, y1 = -.43 * Math.cos(a), z1 = -.43 * Math.sin(a), at = (dy, dz) => [z1 + dy * Math.sin(b) + dz * Math.cos(b), y1 + dy * Math.cos(b) - dz * Math.sin(b)], h = at(-.49, -.085), t = at(-.49, .185); return { x, y: Math.min(h[1], t[1]) - .03 + this.body.position.y, z: (h[0] + t[0]) / 2 }; };
      const S = [sole(0), sole(1)], G = S.map(o => { const wx = p.pos.x + o.x * cy + o.z * sy, wz = p.pos.z - o.x * sy + o.z * cy, f = city.floorBelow(wx, p.pos.y + .75, wz) - p.pos.y; return f > .62 || f < -.5 ? 0 : f; });
      let drop = Math.min(...G.map((g, i) => S[i].y - g)); if (st !== 'idle') drop = Math.min(drop, 0) + Math.max(0, drop) * .55; this.sink = (this.sink || 0) + (drop - (this.sink || 0)) * Math.min(1, dt * 22); this.body.position.y -= this.sink * this.plant;
      for (let i = 0; i < 2; i++) { const need = Math.max(0, Math.min(.5, G[i] - (S[i].y - this.sink))); this.lift ||= [0, 0]; this.lift[i] += (need - this.lift[i]) * Math.min(1, dt * 26); const u = this.lift[i] * this.plant; if (u > .003) { const e = Math.acos(Math.max(.2, 1 - u / .86)); this.leg[i].rotation.x -= e; this.shin[i].rotation.x += e * 2; } }
    }
    const fl = Math.min(1.3, (Math.max(0, -v.y) * .03 + sp * .03)); this.tails.forEach((o, i) => { o.rotation.x += (.12 + fl * (st === 'dive' || st === 'glide' ? .2 : 1) + Math.sin(time * 9 + i * 2) * .06 * fl - o.rotation.x) * Math.min(1, dt * 8); });
    const g = city.floorBelow(p.pos.x, p.pos.y + .5, p.pos.z), h = p.pos.y - g; this.blob.position.set(p.pos.x, g + .025, p.pos.z); this.blob.material.opacity = .38 * Math.max(0, 1 - h / 26); this.blob.scale.setScalar(1 + h * .05); this.blob.visible = this.root.visible && h < 26;
  }
  hand(i, out) { return out.set(0, -.3, 0).applyMatrix4(this.fore[i].matrixWorld); }
}
export function gloveGeo(s) { return merge([{ g: box(.075, .035, .1), m: M(0, 0, 0), s: 2 }, ...[-.028, 0, .028].map(x => ({ g: cap(.012, .05, 6), m: M(x, -.004, -.075, Math.PI / 2 - .5), s: 2 })), { g: cap(.013, .04, 6), m: M(-s * .05, .005, -.02, 1.2, 0, s * .7), s: 2 }, { g: cyl(.04, .052, .16, 12), m: M(0, 0, .13, Math.PI / 2), s: 0 }, { g: cyl(.045, .045, .05, 14), m: M(s * .05, .02, .14, 0, 0, Math.PI / 2), s: 5 }, { g: cyl(.032, .032, .056, 14), m: M(s * .052, .02, .14, 0, 0, Math.PI / 2), s: 3 }]); }
