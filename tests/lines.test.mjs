import test from 'node:test'; import assert from 'node:assert/strict';
import { City } from '../src/city.js'; import { Player } from '../src/player.js'; import { Bodies, Drape, Cord } from '../src/bodies.js';
const city = new City(), DT = 1 / 72, H = (x = 0, y = 1.4, z = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0 }), inp = o => ({ mx: 0, mz: 0, hands: [H(-.25), H(.25)], climb: null, look3: { x: 0, y: 0, z: -1 }, sx: 0, sy: 0, look: { x: 0, z: -1 }, assist: 0, arm: 2.2, ...o });
test('a line bends round a corner and straightens again', () => {
  const b = city.buildings.find(b => b.plain && b.h > 60 && b.w > 15 && Math.abs(b.x) < 900 && !b.open && city.topAt(b.x + b.w / 2 + 5, b.z) < 5), p = new Player(city), y = 30, x1 = b.x + b.w / 2, z1 = b.z + b.d / 2;
  const at = (x, z) => { p.pos.x = x; p.pos.y = y; p.pos.z = z; p.vel.x = p.vel.y = p.vel.z = 0; p.grounded = false; }; at(x1 + 6, b.z - 2); p.cast(1, { x: x1 + .05, y: 38, z: b.z - 6, ny: 0, top: b.h }, H(.25)); p.update(DT, inp()); assert.equal(p.lines[1].pts.length, 0);
  const L = p.lines[1].len; at(x1 - 5, z1 + 6); p.update(DT, inp()); const l = p.lines[1]; assert.ok(l.pts.length >= 1, 'no bend'); assert.ok(Math.abs(l.pts[0].x - x1) < .3 && Math.abs(l.pts[0].z - z1) < .3, JSON.stringify(l.pts)); assert.ok(l.len < L + 30); at(x1 + 6, b.z - 2); for (let k = 0; k < 6; k++) { p.update(DT, inp()); at(x1 + 6, b.z - 2); } assert.equal(l.pts.length, 0);
});
test('things can be dragged, thrown and tied, and come to rest on the ground', () => {
  const B = new Bodies(city), p = new Player(city); p.place(180, 0, 1465); const b = B.add('crate', 180, .5, 1450), sim = (s, f) => { for (let t = 0; t < s; t += DT) { f?.(t); B.update(DT, p); } };
  sim(2); assert.ok(Math.abs(b.pos.y - b.r) < .03 && b.sleep, `rest ${b.pos.y}`); const z = b.pos.z; sim(1, () => B.tug(b, { x: 180, y: 1.4, z: 1465 }, 6, DT)); assert.ok(b.pos.z > z + 3, 'dragged'); B.tie({ x: 180, y: 14, z: 1455 }, { b }); B.cables[0].len = 8; sim(6); assert.ok(b.pos.y > 4, `hangs ${b.pos.y}`); assert.ok(!Number.isNaN(b.q[0]));
});
test('you can walk a line strung across a street', () => {
  const B = new Bodies(city), p = new Player(city); p.cables = B.cables; B.tie({ x: 160, y: 20, z: 1465 }, { x: 200, y: 20, z: 1465 }); p.place(175, 20.4, 1465); p.grounded = false; for (let t = 0; t < 2; t += DT) p.update(DT, { mx: .4, mz: 0 }); assert.ok(p.grounded && p.pos.y > 18.5 && p.pos.x > 178, JSON.stringify(p.pos));
});
test('a slack line drapes on the ground instead of going through it', () => { const d = new Drape(15); let P; for (let k = 0; k < 200; k++) P = d.step({ x: 180, y: 1.4, z: 1460 }, { x: 188, y: 1.4, z: 1460 }, 14, DT, city); assert.ok(P.every(q => q.y > 0) && Math.min(...P.map(q => q.y)) < .3); });

test('a cast line uncoils, pulls straight, and stays calm however fast you travel', () => {
  const c = new Cord(24), a = { x: 0, y: 0, z: 0 }, b = { x: 20, y: 45, z: -30 }; c.start(20, 45, -30, .4); const off = P => Math.max(...P.map((q, i) => { const t = i / 23; return Math.hypot(q.x - a.x - (b.x - a.x) * t, q.y - a.y - (b.y - a.y) * t, q.z - a.z - (b.z - a.z) * t); })), first = off(c.step(a, b, { dt: DT, load: 0, soft: true })); assert.ok(first > .2, `${first}`);
  let last, m = 0; for (let t = 0; t < 3; t += DT) { a.z -= 30 * DT; const P = c.step(a, b, { dt: DT, load: t > .5 ? .6 : 0, vel: { x: 0, y: 0, z: -30 }, hand: { x: 0, y: Math.sin(t * 9) * 2, z: 0 } }); assert.ok(P.every(q => Number.isFinite(q.x + q.y + q.z))); if (t > 1) m = Math.max(m, off(P)); last = P; } assert.ok(m < 1.6, `${m}`); assert.ok(Math.hypot(last[0].x - a.x, last[0].z - a.z) < 1e-6);
});
test('a line let go hangs from its far end', () => { const d = new Drape(24), pts = [{ x: 180, y: 20, z: 1460 }, { x: 180, y: 50, z: 1430 }]; d.from(pts, { x: 0, y: 0, z: -10 }); let P; for (let k = 0; k < 130; k++) P = d.step(null, pts[1], 42, DT, null); assert.ok(P[0].y < 20 && Math.hypot(P[23].x - 180, P[23].y - 50) < 1e-6); });

test('a second fist on a line takes the weight, climbs it, and keeps it when the first hand lets go', () => {
  const b = city.buildings.find(b => b.plain && b.h > 60 && b.w > 15 && Math.abs(b.x) < 900 && !b.open && city.topAt(b.x + b.w / 2 + 5, b.z) < 5), p = new Player(city), x = b.x + b.w / 2; p.pos.x = x + 3; p.pos.y = 30; p.pos.z = b.z; p.grounded = false; p.vel.x = p.vel.y = p.vel.z = 0;
  p.cast(0, { x: x + .05, y: 52, z: b.z, ny: 0, nx: 1, top: b.h }, H(-.25)); const l = p.lines[0], I = (a, c, haul) => ({ ...inp(), hands: [a, c], haul }); for (let t = 0; t < 3; t += DT) p.update(DT, I(H(-.2, 1.3), H(.2, 1.3)));
  const L = l.len, y0 = p.pos.y; p.grasp(0, 1, .5); assert.equal(l.by, 1); assert.ok(Math.abs(l.len - (L - .5)) < .02); let y = 1.8; for (let t = 0; t < 2; t += DT) { y = Math.max(1.2, y - DT * .4); p.update(DT, I(H(-.2, 1.3), H(-.1, y), [y > 1.2 ? DT * .4 : 0, 0])); }
  assert.ok(p.pos.y > y0 + .3, `pulled up ${p.pos.y - y0}`); assert.ok(p.speed < 6, 'no jerk ' + p.speed); p.pass(0); assert.ok(!p.lines[0].on && p.lines[1].on && p.lines[1].by == null, 'the line changed hands'); const y1 = p.pos.y; for (let t = 0; t < 1; t += DT) p.update(DT, I(H(-.2, .8), H(-.1, 1.2))); assert.ok(Math.abs(p.pos.y - y1) < .8, 'still hanging ' + (p.pos.y - y1));
  p.grasp(1, 0, .4); p.ungrasp(1, H(-.1, 1.2)); assert.equal(p.lines[1].by, null); assert.ok(Number.isFinite(p.lines[1].len)); p.letGo(1); assert.ok(!p.lines[1].on);
});
test('a sharp tug with the second fist sends you up the line', () => {
  const b = city.buildings.find(b => b.plain && b.h > 60 && b.w > 15 && Math.abs(b.x) < 900 && !b.open && city.topAt(b.x + b.w / 2 + 5, b.z) < 5), p = new Player(city), x = b.x + b.w / 2; p.pos.x = x + 3; p.pos.y = 25; p.pos.z = b.z; p.grounded = false; p.vel.x = p.vel.y = p.vel.z = 0;
  p.cast(0, { x: x + .05, y: 55, z: b.z, ny: 0, nx: 1, top: b.h }, H(-.25)); const I = y => ({ ...inp(), arm: 4.5, hands: [H(-.2, 1.3), H(.2, 1.7)], yank: y }); for (let t = 0; t < 3; t += DT) p.update(DT, I());
  p.grasp(0, 1, .4); const y0 = p.pos.y; p.update(DT, I([2, 0])); assert.ok(p.vel.y > 6 && p.vel.y < 24, 'boost ' + p.vel.y); let top = 0; for (let t = 0; t < 1; t += DT) { p.update(DT, I()); top = Math.max(top, p.pos.y - y0); } assert.ok(top > 2, 'rose ' + top);
});

test('on foot a line runs out at the length you shot it, and a flip does not tug it', () => {
  const p = new Player(city); p.place(180, 0, 1465); for (let t = 0; t < .5; t += DT) p.update(DT, inp()); p.cast(1, { x: 180, y: 6, z: 1445, nx: 0, ny: 0, nz: 1, top: 20 }, H(.25)); const L = p.lines[1].max; for (let t = 0; t < 4; t += DT) p.update(DT, { ...inp(), mz: 1 }); const d = Math.hypot(p.pos.x + .25 - 180, p.pos.y + 1.4 - 6, p.pos.z - 1445); assert.ok(d < L + 1 && p.pos.z > 1465, `${d} of ${L}`);
  const run = r => { const q = new Player(city); q.pos.x = 1400; q.pos.y = 330; q.pos.z = 1500; q.grounded = false; q.cast(1, { x: 1400, y: 360, z: 1500, ny: 0, top: 999 }, H(0, 1.2)); let m = 0, t = 0; for (; t < 5; t += DT) { const a = r * t; q.update(DT, { ...inp(), flip: true, hands: [H(0, .9), H(0, .9 + .5 * Math.cos(a), .5 * Math.sin(a))] }); if (t > 1) m = Math.max(m, q.speed); } return m; }; const a = run(0), b = run(6); assert.ok(b < a + 1.5, `flip adds speed ${a} ${b}`);
});
test('hand over hand up a web: it gets shorter above you and longer below', () => {
  const p = new Player(city); p.place(1400, 300, 1500); p.grounded = false; p.cast(0, { x: 1400, y: 330, z: 1500, ny: 0, top: 999 }, { x: 0, y: 1.6, z: -.3 }); const D = 1 / 72, step = (a, b, h, n) => { for (let k = 0; k < n; k++) p.update(D, { mx: 0, mz: 0, jump: false, glide: false, dive: false, climb: null, look: { x: 0, z: -1 }, look3: { x: 0, y: 0, z: -1 }, sx: 0, sy: 0, assist: 0, arm: 4.5, hands: [a, b], haul: h, yank: [0, 0] }); };
  const H = (y, v = 0) => ({ x: 0, y, z: -.3, vx: 0, vy: v, vz: 0 }); step(H(1.6), H(1), [0, 0], 150); const y0 = p.pos.y, L0 = p.lines[0].len; let who = 0, top = 0;
  for (let n = 0; n < 8; n++) { const q = who, o = 1 - q, low = 1.25; p.grasp(q, o, 1.95 - low); for (let k = 0; k < 40; k++) { const y = 1.95 - .7 * k / 40, v = -.7 / 40 / D, a = []; a[q] = H(low - .5 * k / 40); a[o] = H(y, v); const h = [0, 0]; h[q] = .7 / 40; step(a[0], a[1], h, 1); top = Math.max(top, p.speed); } p.pass(q); who = o; }
  const l = p.lines[who]; assert.ok(l.on && l.tail > 6, `tail ${l.tail}`); assert.ok(p.pos.y > y0 + 6, `climbed ${p.pos.y - y0}`); assert.ok(L0 - l.len > 6, `shorter ${L0 - l.len}`); assert.ok(top < 9, `steady ${top}`); assert.ok(p.pos.y < 331);
});
test('the thumb winch takes you up the line and lets you down again', () => {
  const b = city.buildings.find(b => b.plain && b.side > 0 && b.h > 60 && b.w > 15 && Math.abs(b.x) < 900 && !b.open), p = new Player(city), z = b.z + b.d / 2; p.place(b.x, 24, z + 6); p.grounded = false; p.cast(1, { x: b.x, y: 54, z, ny: 0, nz: 1, top: b.h }, H(.25)); for (let t = 0; t < 2; t += DT) p.update(DT, inp());
  const y0 = p.pos.y, L = p.lines[1].len; for (let t = 0; t < 1; t += DT) p.update(DT, { ...inp(), wind: 1 }); assert.ok(p.pos.y > y0 + 6 && p.lines[1].len < L - 8, `up ${p.pos.y - y0}`); const y1 = p.pos.y; for (let t = 0; t < 1.6; t += DT) p.update(DT, { ...inp(), wind: -1 }); assert.ok(p.pos.y < y1 - 4 && p.lines[1].on, `down ${y1 - p.pos.y}`);
});
test('two webs drawn back on a wall throw you off it', () => {
  const b = city.buildings.find(b => b.plain && b.side > 0 && b.h > 60 && b.w > 15 && Math.abs(b.x) < 900 && !b.open), p = new Player(city), z = b.z + b.d / 2; p.stickTo({ x: b.x, y: 30, z, nx: 0, ny: 0, nz: 1, top: b.h }); const w = k => [{ ...H(-.25), z: .5 - k * .28, y: 1 - k * .28 }, { ...H(.25), z: .5 - k * .28, y: 1 - k * .28 }];
  for (const [q, x] of [[0, -14], [1, 14]]) p.cast(q, { x: b.x + x, y: 52, z: z + 18, ny: 0, nz: 1, top: 99 }, H(q ? .25 : -.25)); for (let t = 0; t < .3; t += DT) p.update(DT, { ...inp(), hands: w(0), sx: 0, sy: 0, look3: { x: 0, y: 1, z: 0 } }); for (let t = 0; t < 1; t += DT) p.update(DT, { ...inp(), hands: w(t), sx: 0, sy: 0, look3: { x: 0, y: 1, z: 0 } });
  assert.ok(p.stick && p.sl?.c > .3, `drawn ${p.sl?.c}`); p.letGo(0); p.letGo(1); for (let t = 0; t < .3; t += DT) p.update(DT, { ...inp(), hands: w(1), sx: 0, sy: 0, look3: { x: 0, y: 1, z: 0 } }); assert.ok(!p.stick && p.speed > 20 && p.vel.z > 5, `${p.speed} ${p.vel.z}`);
});
