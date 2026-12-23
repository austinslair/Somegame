import test from 'node:test'; import assert from 'node:assert/strict';
import { City, HOUSE } from '../src/city.js'; import { Player } from '../src/player.js'; import { Door, Sash } from '../src/hinges.js';
const city = new City(), dt = 1 / 72, idle = () => ({ mx: 0, mz: 0, jump: false, glide: false, dive: false });
const steps = (d, p, s, f = idle, each) => { for (let t = 0; t < s; t += dt) { each?.(t); p.update(dt, f(t)); d.update(dt, p); } };

test('the door: latched until you take the handle, then it follows your hand and keeps swinging', () => {
  const d = new Door(city), p = new Player(city); p.place(2409.6, .35, -125.2); steps(d, p, .5, () => ({ ...idle(), mz: -.4 })); assert.ok(d.shut && p.pos.z > -125.95, 'shut and solid');
  p.place(2409.3, .35, -125.3); assert.equal(d.grab(0, 2409, 1.3, -126), null, 'the bare panel is not a handle'); const g = d.at(d.hs, .085); assert.ok(d.grab(0, g.x, d.hy, g.z)); assert.ok(!d.shut);
  steps(d, p, 1, idle, t => { const w = Math.min(.8, t * 1.2), c = Math.cos(w), n = Math.sin(w), s = d.hs, q = .085; assert.ok(d.hold(0, d.x + s * c + q * n, d.hy, d.z - s * n + q * c)); }); assert.ok(Math.abs(d.a - .8) < .06, `follows: ${d.a}`);
  d.v = 1.5; d.release(0); steps(d, p, .6); assert.ok(d.a > 1.2 && !d.shut, `carries on: ${d.a}`); assert.ok(!d.hold(0, 0, 0, 0));
});
test('the door: walk into it from either side and it swings; from inside it clicks shut and stays shut', () => {
  const d = new Door(city), p = new Player(city); d.unlatch(); d.a = .3; p.place(2409.7, .35, -124.9); steps(d, p, 2.2, () => ({ ...idle(), mz: -.25 })); assert.ok(p.pos.z < -127 && d.a > .9, `through: ${p.pos.z} ${d.a}`);
  p.place(2409.5, .1, -128); steps(d, p, 1.2, () => ({ ...idle(), mz: .2 })); d.goal = 0; p.place(2411, .1, -128); steps(d, p, 3); assert.ok(d.shut && !city.door.open);
});
test('the door: it moves you aside rather than passing through you', () => {
  const d = new Door(city), p = new Player(city); p.place(2409.4, .1, -126.75); d.toggle(); let worst = 9; steps(d, p, 3, idle, () => { if (d.shut) return; const x = p.pos.x - d.x, z = p.pos.z - d.z, s = Math.max(0, Math.min(d.w, x * Math.cos(d.a) - z * Math.sin(d.a))), q = d.at(s, 0); worst = Math.min(worst, Math.hypot(p.pos.x - q.x, p.pos.z - q.z)); });
  assert.ok(worst > .18, `gap ${worst}`); assert.ok(d.a > .8, `opens to ${d.a}`); d.goal = 0; p.place(2411, .1, -128); steps(d, p, 3);
});
test('a palm on the leaf pushes it, from both faces, and never ends up behind it', () => {
  const d = new Door(city), p = new Player(city), m = {}; p.place(2409.3, .35, -124); d.unlatch(); d.a = .4; let z = d.z + .1; for (let k = 0; k < 60; k++) { z -= .012; d.touch(m, d.x + 1.1, 1.3, z, dt); d.update(dt, p); } assert.ok(d.a > .5, `pushed ${d.a}`);
  const n = {}, a0 = d.a; d.v = 0; p.place(2411, .1, -128.2); for (let k = 0; k < 60; k++) { const w = a0 + .35 - k * .012; d.touch(n, d.x + 1.2 * Math.cos(w), 1.3, d.z - 1.2 * Math.sin(w), dt); d.update(dt, p); } assert.ok(d.a < a0 - .15, `pulled back ${a0} ${d.a}`); d.goal = 0; steps(d, p, 3); assert.ok(d.shut);
});
test('the sashes: up and down with your hand, stay where they are left, and open far enough to climb in', () => {
  assert.equal(city.windows.filter(w => w.sash).length, 6);
  for (const [i, q] of city.windows.entries()) { if (!q.sash) continue; const w = new Sash(city, i), p = new Player(city); p.place(2409.4, 4.3, -130); const x = (q.x0 + q.x1) / 2; assert.equal(w.grab(1, x, q.y1, q.z), null); let y = w.bar; assert.ok(w.grab(1, x, y, q.z - .06));
    steps(w, p, .6, idle, t => w.hold(1, x, y + Math.min(.35, t), q.z - .06)); w.release(1); const a = w.a; assert.ok(Math.abs(a * w.lift - .35) < .05, `up ${a * w.lift}`); steps(w, p, 2); assert.ok(Math.abs(w.a - a) < .05, 'stays put'); assert.ok(!q.open);
    y = w.bar; assert.ok(w.grab(1, x, y, q.z)); steps(w, p, 1, idle, t => w.hold(1, x, y + t, q.z)); w.release(1); steps(w, p, .5); assert.equal(w.a, 1); assert.ok(q.open);
    y = w.bar; w.grab(1, x, y, q.z); steps(w, p, 1, idle, t => w.hold(1, x, y - t, q.z)); w.release(1); steps(w, p, .5); assert.equal(w.a, 0); assert.ok(!q.open); }
});
test('locked is locked: the handle, a shove and the use key all fail until the bolt is turned back', () => {
  const said = [], d = new Door(city, k => said.push(k)), p = new Player(city), b = [d.x + d.bs, d.by, d.z + .06]; p.place(2409.3, .35, -125); assert.ok(d.grab(0, ...b, 0)); d.update(.05, p); d.release(0); assert.ok(d.locked, 'a quick squeeze');
  d.toggle(); const g = d.at(d.hs, .085); assert.ok(d.grab(0, g.x, d.hy, g.z)); steps(d, p, .3, idle, () => d.hold(0, g.x, d.hy, g.z - .3)); d.release(0); d.touch({}, d.x + 1, 1.3, d.z + .1, dt, 0, -3); assert.ok(d.shut && d.a === 0 && said.filter(k => k === 'stuck').length === 2);
  d.grab(0, ...b, .1); assert.ok(d.hold(0, ...b, .9)); assert.ok(!d.locked, 'a turn of the wrist'); d.update(dt, p); d.release(0); assert.ok(!d.locked); d.toggle(); steps(d, p, .5); assert.ok(!d.shut && !d.lock(true), 'no bolting an open door'); d.goal = 0; steps(d, p, 3); assert.ok(d.shut);
  const i = city.windows.findIndex(w => w.sash), w = new Sash(city, i); assert.equal(w.grab(0, w.cx, w.cy, w.q.z + .1), null, 'not from outside'); assert.ok(w.grab(0, w.cx, w.cy, w.q.z - .05)); w.update(dt); w.release(0); assert.ok(w.locked); w.toggle(); steps(w, p, .5); assert.equal(w.a, 0); w.lock(false); w.toggle(); steps(w, p, 2); assert.equal(w.a, 1); w.goal = 0; steps(w, p, 2);
});
test('pulled from the porch the door comes out to you, and still shuts', () => {
  const d = new Door(city), p = new Player(city); p.place(2409.3, .35, -124.4); const g = d.at(d.hs, .085); assert.ok(d.grab(0, g.x, d.hy, g.z)); steps(d, p, 1, idle, t => d.hold(0, g.x - t * .15, d.hy, g.z + t * .5)); assert.ok(d.a < -.25, `out ${d.a}`); d.release(0); d.toggle(); steps(d, p, 3); assert.ok(d.shut && d.a === 0, `shut ${d.a}`);
});
