import { test } from 'node:test'; import assert from 'node:assert/strict';
import { City } from '../src/city.js'; import { Bodies } from '../src/bodies.js'; import { SOLID, touching, feet, basis } from '../src/solid.js';
const city = new City(), DT = 1 / 72, me = { pos: { x: 0, y: -500, z: 0 }, speed: 0 }, land = () => true, near = { pos: { x: 180, y: 60, z: 1465 }, speed: 0 };
const run = (B, s, f) => { for (let t = 0; t < s; t += DT) { B.update(DT, near); f?.(t); } }, fresh = () => { const B = new Bodies(city); B.all = []; B.near = []; return B; };
const low = b => { basis(b); return Math.min(...feet(b, 0, -1, 0).map(r => b.pos.y + r[1])); }, tilt = (b, x, z) => { const l = Math.hypot(x, z, 1); b.q = [x / l, 0, z / l, 1 / l]; };
test('dropped crooked, each thing tips over and lies on the ground, not in it', () => {
  for (const kind of Object.keys(SOLID)) for (const [x, z] of [[.3, .2], [.5, -.1], [.05, .7], [1, 0]]) { const B = fresh(), b = B.add(kind, 180, 2, 1450); tilt(b, x, z); let sink = 0; run(B, 6, () => { sink = Math.min(sink, low(b)); }); assert.ok(sink > -.06, `${kind} sinks ${sink}`); assert.ok(b.sleep, `${kind} never rests ${JSON.stringify([b.vel, b.w])}`); assert.ok(Math.abs(low(b)) < .012, `${kind} floats ${low(b)}`); if (kind === 'crate') { const up = Math.max(Math.abs(b.R[3]), Math.abs(b.R[4]), Math.abs(b.R[5])); assert.ok(up > .999, `crate stands on an edge ${up}`); } }
});
test('crates stack and stay stacked, and a hard throw knocks them down', () => {
  const B = fresh(), s = [0, 1, 2].map(k => B.add('crate', 180, .43 + k * .86, 1450)); run(B, 4); s.forEach((b, k) => assert.ok(Math.abs(b.pos.y - .424 - k * .848) < .03 && b.sleep, `${k} at ${b.pos.y}`)); const t = B.add('barrel', 180, 1.6, 1455); t.vel.z = -16; run(B, 5); assert.ok(s[2].pos.y < 1.5, `top still at ${s[2].pos.y}`); for (const b of B.all) assert.ok(low(b) > -.02 && Number.isFinite(b.q[0]));
});
test('a barrel on its side rolls, and turns as far as it travels', () => {
  const B = fresh(), b = B.add('barrel', 180, .32, 1450); b.q = [0, 0, Math.SQRT1_2, Math.SQRT1_2]; run(B, .4); b.vel.z = 3; let a = 0, z = b.pos.z; run(B, .3); a = 0; z = b.pos.z; run(B, .6, () => { a += b.w[0] * DT; }); assert.ok(Math.abs((b.pos.z - z) - a * .295) < .15, `${b.pos.z - z} against ${a * .295}`); assert.ok(b.pos.z - z > .5);
});
test('thrown at a wall it bounces off with no corner through', () => {
  const w = city.buildings.find(q => q.plain && q.h > 60 && !q.open && q.w > 24), face = w.z + w.d / 2; near.pos.x = w.x; near.pos.z = face; for (const v of [6, 14, 28]) { const B = fresh(), b = B.add('crate', w.x, 12, face + 2.8); tilt(b, .3, .4); b.vel.z = -v; let deep = 0; run(B, 1.2, () => { for (const c of touching(b, city, land)) if (Math.abs(c[5]) > .5) deep = Math.max(deep, c[6]); }); assert.ok(deep < .12, `${v}: ${deep}`); assert.ok(b.pos.z > face); } near.pos.x = 180; near.pos.z = 1465;
});
test('left half over an edge it tips off', () => {
  const B = fresh(), under = B.add('crate', 180, .424, 1450), b = B.add('crate', 180.6, 1.28, 1450); run(B, 4); assert.ok(b.pos.y < .9, `still up at ${b.pos.y}`); assert.ok(under.pos.y < .45);
});
