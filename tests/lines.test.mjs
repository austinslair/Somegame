import test from 'node:test'; import assert from 'node:assert/strict';
import { City } from '../src/city.js'; import { Player } from '../src/player.js'; import { Bodies, Drape } from '../src/bodies.js';
const city = new City(), DT = 1 / 72, H = (x = 0, y = 1.4, z = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0 }), inp = o => ({ mx: 0, mz: 0, hands: [H(-.25), H(.25)], climb: null, look3: { x: 0, y: 0, z: -1 }, sx: 0, sy: 0, look: { x: 0, z: -1 }, assist: 0, arm: 2.2, ...o });
test('a line bends round a corner and straightens again', () => {
  const b = city.buildings.find(b => b.h > 60 && b.w > 15 && Math.abs(b.x) < 900 && !b.open), p = new Player(city), y = 30, x1 = b.x + b.w / 2, z1 = b.z + b.d / 2;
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
