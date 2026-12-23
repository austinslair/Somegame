import test from 'node:test'; import assert from 'node:assert/strict';
import { City } from '../src/city.js'; import { Player } from '../src/player.js'; import { Bodies } from '../src/bodies.js'; import { along, span } from '../src/strand.js';
const city = new City(), DT = 1 / 72, len = v => Math.hypot(v.x, v.y, v.z), idle = { mx: 0, mz: 0 };
const road = () => { const p = new Player(city), B = new Bodies(city); p.cables = B.cables; p.place(180, 0, 1465); p.grounded = true; return [p, B]; };
test('a strung line dips under your feet, bounces and settles, and a jump off it goes higher', () => {
  const [p, B] = road(), c = B.tie({ x: 165, y: 12, z: 1465 }, { x: 195, y: 12, z: 1465 }); p.place(180, 13.5, 1465); p.grounded = false; let lo = 99, hi = 0; for (let t = 0; t < 6; t += DT) { p.update(DT, { ...idle }); B.update(DT, p); lo = Math.min(lo, p.pos.y); if (t > 5) hi = Math.max(hi, p.pos.y); }
  assert.ok(p.grounded && p.ride, 'on it'); assert.ok(lo < hi - .15, `bounced ${lo} ${hi}`); assert.ok(p.pos.y < 11.2 && p.pos.y > 9.8, `dips ${p.pos.y}`); assert.ok(Math.abs(along(c, .5).y - p.pos.y) < .05); assert.ok(along(c, .25).y > p.pos.y + .3);
  for (let t = 0; t < 1.2; t += DT) { p.update(DT, { mx: .4, mz: 0 }); B.update(DT, p); } assert.ok(p.ride && p.pos.x > 183, `walked ${p.pos.x}`); p.update(DT, { ...idle, jump: true }); for (let t = 0; t < .3; t += DT) p.update(DT, { ...idle }); assert.ok(!p.ride && p.pos.y > 12); for (let t = 0; t < 4; t += DT) B.update(DT, { ...p, pos: { x: 0, y: 0, z: 0 }, vel: p.vel }); assert.equal(c.loads.length, 0, 'comes to rest');
});
for (const [kind, back, least] of [['web', 5, 28], ['crate', 5, 16], ['tyre', 3, 10]]) test(`a ${kind} drawn back on a line is thrown the other way`, () => {
  const [p, B] = road(); B.tie({ x: 172, y: 1.6, z: 1465 }, { x: 188, y: 1.6, z: 1465 }); const b = B.add(kind, 180, 1.6, 1464.3); b.held = true; p.place(180, 0, 1463.5); let q = 0; for (let t = 0; t < 2; t += DT) { q = Math.min(1, q + DT); b.pos.x = 180; b.pos.y = 1.35; b.pos.z = 1464 + (q < .3 ? q * 7 : 2.1 + (q - .3) / .7 * back); b.vel = { x: 0, y: 0, z: 0 }; p.pos.z = b.pos.z + .6; B.update(DT, p); }
  assert.ok(b.nock, 'caught on the line'); b.held = false; let v = 0, z0 = b.pos.z; for (let t = 0; t < .8; t += DT) { B.update(DT, p); v = Math.max(v, -b.vel.z); } assert.ok(!b.nock && v > least, `${kind} left at ${v}`); assert.ok(b.pos.z < z0 - 8 && !Number.isNaN(b.pos.x), `${b.pos.z}`); assert.ok(Math.abs(b.pos.x - 180) < 1.5, 'straight');
});
test('a ball thrown at a line comes back; one laid on it hangs there', () => {
  const [p, B] = road(); const c = B.tie({ x: 172, y: 3, z: 1465 }, { x: 188, y: 3, z: 1465 }); let b = B.add('web', 180, 2.9, 1462); b.vel.z = 12; p.place(180, 0, 1440); let back = false; for (let t = 0; t < 1.5; t += DT) { B.update(DT, p); if (b.vel.z < -3) back = true; } assert.ok(back, 'springs back');
  b = B.add('web', 178, 2.98, 1465); b.vel.y = -.4; for (let t = 0; t < 5; t += DT) B.update(DT, p); assert.ok(b.nock && b.pos.y > 2 && b.pos.y < 3.1, `hangs ${b.pos.y}`); assert.ok(span(c) === 16);
});
test('swing into a wall holding a web and you run on it, web still in hand, with no button', () => {
  const b = city.buildings.find(b => b.plain && b.side > 0 && b.h > 60 && !b.open && b.w > 24 && Math.abs(b.x) < 800), p = new Player(city), z = b.z + b.d / 2, L = { x: .9, y: 0, z: -.4 }; p.place(b.x - 8, 30, z + 3); p.grounded = false; p.air = 1; p.attach(0, { x: b.x + 4, y: 55, z, nx: 0, ny: 0, nz: 1, top: b.h }); for (let k = 0; k < 20; k++) p.update(DT, { ...idle, look3: L, up3: { x: 0, y: 1, z: 0 } }); Object.assign(p.vel, { x: 14, y: 0, z: -9 });
  let ran = 0; for (let t = 0; t < .8; t += DT) { p.update(DT, { ...idle, look3: L, up3: { x: 0, y: 1, z: 0 } }); if (p.running) { ran++; assert.ok(p.lines[0].on, 'web kept'); } } assert.ok(ran > 25, `ran ${ran}`); p.drop(); for (let k = 0; k < 4; k++) p.update(DT, { ...idle, look3: L, up3: { x: 0, y: 1, z: 0 } }); assert.ok(!p.stick, 'let go of the web and you leap off');
});
import { Door } from '../src/hinges.js';
test('hang from a sloping line and it carries you down; brake, and jump off', () => {
  const [p, B] = road(), c = B.tie({ x: 150, y: 30, z: 1465 }, { x: 210, y: 14, z: 1465 }), o = { x: 0, y: 1.98, z: 0 }; let q = along(c, .1); p.place(q.x, q.y - 2.1, q.z); p.grounded = false; const h = p.hold(0, c, .1, o); let top = 0;
  for (let t = 0; t < 2; t += DT) { p.update(DT, { ...idle }); B.update(DT, p); top = Math.max(top, p.speed); } assert.ok(p.hang && p.pos.x > 163 && top > 7, `${p.pos.x} ${top}`); q = along(c, h.u); assert.ok(Math.hypot(p.pos.x - q.x, p.pos.y + 1.98 - q.y) < .15, 'hand stays on it');
  h.brake = true; for (let t = 0; t < 1; t += DT) p.update(DT, { ...idle }); const x = p.pos.x; for (let t = 0; t < .5; t += DT) p.update(DT, { ...idle }); assert.ok(Math.abs(p.pos.x - x) < .05, 'brake holds'); h.brake = false; for (let t = 0; t < 1; t += DT) p.update(DT, { ...idle }); p.update(DT, { ...idle, jump: true }); assert.ok(!p.holds && p.vel.y > 4 && p.vel.x > 3); for (let t = 0; t < 4; t += DT) B.update(DT, p); assert.equal(c.loads.length, 0);
});
test('it stops at the wall it is tied to, and a line held on your feet is drawn and let go', () => {
  const [p, B] = road(), c = B.tie({ x: 150, y: 30, z: 1465 }, { x: 198, y: 14, z: 1465 }); p.place(186, 15.5, 1465); p.grounded = false; p.hold(0, c, .75, { x: 0, y: 1.98, z: 0 }); for (let t = 0; t < 5; t += DT) { p.update(DT, { ...idle }); B.update(DT, p); } assert.ok(p.pos.x < 197.6 && p.hang && Math.abs(p.hang.v) < .1, `${p.pos.x}`);
  const k = B.tie({ x: 172, y: 1.5, z: 1465 }, { x: 188, y: 1.5, z: 1465 }); p.cables = B.cables; p.place(180, 0, 1465.5); p.grounded = true; p.hold(1, k, .5, { x: 0, y: 1.2, z: -.4 }); for (let t = 0; t < .6; t += DT) { p.update(DT, { ...idle, mz: .5 }); B.update(DT, p); } assert.ok(p.grounded && k.loads[0].d[2] > .8, 'follows the hand'); p.unhold(1); for (let t = 0; t < 4; t += DT) B.update(DT, p); assert.equal(k.loads.length, 0);
});
test('no webbing things through a building, and a door left ajar shuts itself without shoving you', () => {
  const B = new Bodies(city), b = city.buildings.find(b => b.plain && b.side > 0 && b.h > 60 && !b.open && Math.abs(b.x) < 800), z = b.z + b.d / 2 + 1.5, it = B.add('crate', b.x, 40, b.z - b.d / 2 - 2), o = { x: b.x, y: 40.4, z }; assert.equal(B.target(o, { x: 0, y: 0, z: -1 }, 200, .3), null); it.pos.z = z + 8; assert.equal(B.target(o, { x: 0, y: 0, z: 1 }, 200, .3), it);
  const d = new Door(city), p = new Player(city); p.place(2409.35, .3, d.z - 1.9); d.unlatch(); d.a = .2; for (let t = 0; t < 2; t += DT) d.update(DT, p); assert.ok(d.shut); d.unlatch(); d.a = 1.5; d.dir = 1; const at = { ...p.pos }; p.place(2409.55, .3, d.z - .5); p.update(DT, { ...idle }); const x = p.pos.x; for (let t = 0; t < 1; t += DT) d.update(DT, p); assert.ok(Math.abs(p.pos.x - x) < .01 && Math.abs(d.a - 1.5) < .01, 'nothing pushes');
});
