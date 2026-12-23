import test from 'node:test'; import assert from 'node:assert/strict';
import { City, S, NEXT, SPIRE, BRIDGE, LOFT, HOUSE, isLand } from '../src/city.js'; import { Player } from '../src/player.js';
const city = new City(), idle = () => ({ mx: 0, mz: 0, jump: false, glide: false, dive: false });
const run = (p, s, f) => { for (let t = 0; t < s; t += 1 / 60) p.update(1 / 60, f(t)); };

test('the city is huge, repeatable and full of rooms', () => {
  assert.ok(city.buildings.length > 10000); assert.ok(city.stats.enterable > 500);
  assert.equal(new City().stats.boxes, city.stats.boxes);
  assert.ok(isLand(0, 0) && isLand(3000, 0) && !isLand(1400, 0));
});
test('landmarks stand where missions expect them', () => {
  assert.equal(Math.round(city.topAt(SPIRE.x + 15, SPIRE.z + 15)), SPIRE.roof);
  assert.ok(Math.abs(city.topAt(1300, BRIDGE.z) - BRIDGE.y) < .01);
});
test('a runner can cross the whole bridge to Queens', () => {
  const p = new Player(city); p.place(BRIDGE.x0 - 10, 0, BRIDGE.z + 4); run(p, 125, () => ({ ...idle(), mx: 1 }));
  assert.ok(p.pos.x > BRIDGE.x3, `stopped at ${p.pos.x},${p.pos.y}`); assert.ok(p.pos.y < 1);
});
test('the front door of the loft is open', () => {
  const p = new Player(city); p.place(LOFT.door.x, 0, LOFT.door.z); run(p, 1.2, () => ({ ...idle(), mz: -1 }));
  assert.ok(p.pos.z < LOFT.z1 - 3, `z ${p.pos.z}`); assert.ok(p.pos.y < 1);
});
test('swinging down an avenue makes ground and never enters a wall', () => {
  const p = new Player(city); p.place(180, 70, 1500); let held = 0, maxS = 0, swings = 0;
  run(p, 25, () => {
    if (!p.swinging && held <= 0 && p.pos.y < 75) { const a = p.findAnchor(0, -1); if (a) { p.attach(p.side, a); p.side ^= 1; swings++; held = 0; } }
    if (p.swinging) { held += 1 / 60; if (held > .5 && p.vel.y > 7 || held > 4) { p.release(0); p.release(1); held = 0; } }
    maxS = Math.max(maxS, p.speed); return { ...idle(), mz: -1, mx: Math.max(-1, Math.min(1, (180 - p.pos.x) / 8)) };
  });
  let inside = 0; city.query(p.pos.x - .2, p.pos.y + .5, p.pos.z - .2, p.pos.x + .2, p.pos.y + 1, p.pos.z + .2, () => inside++);
  assert.equal(inside, 0); assert.ok(swings > 4, `${swings} swings`); assert.ok(p.pos.z < 1500 - 350, `only reached ${p.pos.z}`); assert.ok(maxS > 24 && maxS < 80);
});
test('the loft window opens, and only then can you climb in', () => {
  const L = city.windows.findIndex(w => !w.sash), p = new Player(city), walk = () => { p.place(2014.5, 5.05, -138.6); run(p, .5, () => ({ ...idle(), mz: -1 })); };
  walk(); assert.ok(p.pos.z > -140.2, `closed: ${p.pos.z}`); city.setWindow(L, true); walk(); assert.ok(p.pos.z < -142 && Math.abs(p.pos.y - 5) < .2, `open: ${p.pos.z},${p.pos.y}`); city.setWindow(L, false);
});
test('the house: front door, stairs to the bedroom floor, and the bedroom window', () => {
  const p = new Player(city), go = (x, z, s = 6) => run(p, s, () => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); return d < .3 ? idle() : { ...idle(), mx: dx / d * .5, mz: dz / d * .5 }; });
  p.place(HOUSE.door.x, 0, HOUSE.door.z); go(2409.3, -128, 2); assert.ok(p.pos.z > -126.2, 'the door is shut'); city.setDoor(true); p.place(HOUSE.door.x, 0, HOUSE.door.z); go(2409.3, -128); assert.ok(p.pos.z < -127, `door ${p.pos.z}`); go(2409.3, -127.6, 1); go(2411, -127.7, 1.5); go(2411, -137); assert.ok(Math.abs(p.pos.y - HOUSE.up) < .1, `stairs ${JSON.stringify(p.pos)}`);
  go(2409.3, -137.5, 2); go(2409.3, -133.8, 2); go(2406.5, -133.8, 2); assert.ok(p.pos.x < 2407.5 && p.pos.y > 4, `bedroom ${JSON.stringify(p.pos)}`);
  const climb = () => { p.place(2405.1, 4.05, -124.6); go(2405.1, -128, 1.2); return p.pos.z; }; assert.ok(climb() > -126.2); city.setWindow(0, true); assert.ok(climb() < -127 && p.pos.y > 4, JSON.stringify(p.pos)); city.setWindow(0, false);
});
test('nothing grows or lies in the road, and lawns stop at the pavement', () => {
  let bad = []; for (const c of city.chunks.values()) { for (let k = 0; k < c.trees.length; k += 4) if (c.trees[k + 1] < .1 && Math.abs(c.trees[k + 2] - BRIDGE.z) > 30 && city.paved(c.trees[k], c.trees[k + 2])) bad.push(['tree', c.trees[k], c.trees[k + 2]]);
    for (const A of [c.main, c.near]) for (let k = 0; k < A.length; k += 11) if (A[k + 9] === S.GRASS) for (const sx of [-.5, .5]) for (const sz of [-.5, .5]) if (city.paved(A[k] + A[k + 3] * sx, A[k + 2] + A[k + 5] * sz, 3.9)) bad.push(['lawn', A[k], A[k + 2]]); }
  assert.deepEqual(bad.slice(0, 5), []);
});
test('the house next door: its own door, stairs and windows, and no other building in the way', () => {
  const p = new Player(city), X = NEXT, go = (x, z, s = 6) => run(p, s, () => { const dx = x + X - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); return d < .3 ? idle() : { ...idle(), mx: dx / d * .5, mz: dz / d * .5 }; });
  assert.equal(city.doors.length, 2); city.setDoor(false); p.place(HOUSE.door.x + X, 0, HOUSE.door.z); go(2409.3, -128, 2); assert.ok(p.pos.z > -126.2, 'shut'); city.setDoor(true, 1); assert.ok(!city.doors[0].open); p.place(HOUSE.door.x + X, 0, HOUSE.door.z); go(2409.3, -128); go(2409.3, -127.6, 1); go(2411, -127.7, 1.5); go(2411, -137); assert.ok(Math.abs(p.pos.y - HOUSE.up) < .1, JSON.stringify(p.pos)); go(2409.3, -137.5, 2); go(2409.3, -133.8, 2); go(2406.5, -133.8, 2); assert.ok(p.pos.x < 2407.5 + X && p.pos.y > 4); city.setDoor(false, 1);
  const lots = city.buildings.filter(b => b.z > -160 && b.z < -110 && b.x > 2355 && b.x < 2505 && b.z > -147).sort((a, b) => a.x - b.x); for (let k = 1; k < lots.length; k++) assert.ok(lots[k].x - lots[k].w / 2 > lots[k - 1].x + lots[k - 1].w / 2, `${lots[k - 1].x} ${lots[k].x}`);
});
test('every lift lands on open floor', () => {
  for (const q of city.points) if (q.to) { let n = 0; city.query(q.to[0] - .3, q.to[1] + .7, q.to[2] - .3, q.to[0] + .3, q.to[1] + 1.7, q.to[2] + .3, () => n++); assert.equal(n, 0, JSON.stringify(q)); }
});
test('the buildings of note stand, and you can cross the station hall and get over a ledge from below', () => {
  assert.deepEqual([...new Set(city.buildings.filter(b => b.mark).map(b => b.mark))].sort(), ['frame', 'museum', 'needle', 'square', 'stack', 'station', 'twins']); assert.ok(Math.abs(city.topAt(450, 225) - 401) < 1);
  const p = new Player(city); p.place(90, 0, 708); run(p, 6, () => ({ ...idle(), mz: -.8, mx: p.pos.z > 665 && p.pos.z < 690 && p.pos.x < 97 ? .8 : p.pos.z < 664 && p.pos.x > 91 ? -.8 : 0 })); assert.ok(p.pos.z < 640 && p.pos.y < 1, JSON.stringify(p.pos));
  const b = city.buildings.find(b => b.plain && b.side > 0 && b.h > 18 && b.h < 30 && b.w > 12 && Math.abs(b.x) < 800); const q = new Player(city); q.place(b.x + 2, b.h - 9, b.z + b.d / 2 + .6); q.grounded = false; run(q, 2.5, () => ({ ...idle(), mz: -1 })); assert.ok(q.pos.y > b.h - .5 && q.pos.z < b.z + b.d / 2, `${JSON.stringify(q.pos)} of ${b.h}`);
});
