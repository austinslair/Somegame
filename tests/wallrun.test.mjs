import test from 'node:test'; import assert from 'node:assert/strict';
import { City } from '../src/city.js'; import { Player } from '../src/player.js';
const city = new City(), DT = 1 / 72, H = x => ({ x, y: 1.4, z: 0, vx: 0, vy: 0, vz: 0 }), b = city.buildings.find(b => b.plain && b.side > 0 && b.h > 60 && !b.open && b.w > 24 && Math.abs(b.x) < 800);
const look = (yaw, pitch) => ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
for (const vr of [true, false]) {
  const inp = (L, glide = true) => ({ mx: 0, mz: 0, sx: 0, sy: 0, jump: false, dive: false, glide, look3: L, look: L, arm: 2.2, assist: 0, ...(vr ? { hands: [H(-.25), H(.25)] } : {}) });
  const hit = (vx = 8) => { const p = new Player(city); p.place(b.x, 30, b.z + b.d / 2 + 6); p.grounded = false; Object.assign(p.vel, { x: vx, y: 0, z: -18 }); if (vr) p.cast(1, { x: b.x, y: 60, z: b.z + b.d / 2, nz: 1, ny: 0, top: 99 }, H(.25)); else p.attach(1, { x: b.x, y: 60, z: b.z + b.d / 2, nz: 1, nx: 0, ny: 0 }); for (let k = 0; k < 90 && !p.running; k++) p.update(DT, inp(look(0, 0))); return p; };
  const go = (p, L, s) => { const a = { ...p.pos }; for (let t = 0; t < s && p.running; t += DT) p.update(DT, inp(L)); return [p.pos.x - a.x, p.pos.y - a.y]; };
  test(`${vr ? 'VR' : 'desktop'}: swing into a wall holding the button and you run on it, steered by your look`, () => {
    let p = hit(); assert.ok(p.running, 'running'); assert.ok(p.lines[1].on, 'the web stays on'); let d = go(p, look(1.2, 0), .7); assert.ok(d[0] > 6 && Math.abs(d[1]) < 3.5, `along ${d}`);
    p = hit(0); d = go(p, look(0, .9), .8); assert.ok(d[1] > 7, `up ${d}`); p = hit(0); d = go(p, look(0, -.9), .8); assert.ok(d[1] < -6, `down ${d}`);
    p = hit(0); d = go(p, look(0, 0), .8); assert.ok(d[1] > 6, `square on goes up ${d}`); p = hit(0); d = go(p, look(-1.2, 0), .8); assert.ok(d[0] < -6, `left ${d}`);
  });
  test(`${vr ? 'VR' : 'desktop'}: the web you swung in on stays through the run and swings you out again`, () => { const p = hit(); go(p, look(1.2, 0), .35); assert.ok(p.running && p.lines[1].on, 'on through the run'); for (let k = 0; k < 20; k++) p.update(DT, inp(look(1.2, 0), false)); assert.ok(!p.stick && p.swinging && p.speed > 6 && p.speed < 40, `${p.speed}`); });
  test(`${vr ? 'VR' : 'desktop'}: letting go jumps off, a tap stands, the top carries you onto the roof`, () => {
    let p = hit(); go(p, look(1.2, 0), .5); p.update(DT, inp(look(1.2, 0), false)); assert.ok(!p.stick && p.vel.z > 3 && p.vel.x > 8, JSON.stringify(p.vel)); p = hit(); p.update(DT, inp(look(0, 0), false)); assert.ok(p.stick && !p.running);
    p = hit(0); go(p, look(0, 1), 30); assert.ok(p.pos.y > b.h - 3, `top ${p.pos.y} of ${b.h}`); for (let k = 0; k < 60; k++) p.update(DT, inp(look(0, 0), false)); assert.ok(p.pos.y > b.h - 3, `stays up ${p.pos.y} of ${b.h}`);
    p = hit(0); go(p, look(0, -1), 30); assert.ok(p.grounded && p.pos.y < 6, `foot of the wall ${p.pos.y}`);
  });
}
test('VR: a web fired in the middle of a run swings you off, with the button still down', () => {
  const L = look(1.2, .2), inp = o => ({ mx: 0, mz: 0, sx: 0, sy: 0, jump: false, dive: false, glide: true, look3: L, look: L, arm: 2.2, assist: 0, hands: [H(-.25), H(.25)], ...o }), p = new Player(city); p.place(b.x - 8, 30, b.z + b.d / 2 + 2); p.grounded = false; Object.assign(p.vel, { x: 12, y: 0, z: -10 });
  p.cast(0, { x: b.x, y: 60, z: b.z + b.d / 2, nz: 1, ny: 0, top: 99 }, H(-.25)); for (let k = 0; k < 60 && !p.running; k++) p.update(DT, inp({})); assert.ok(p.running); for (let k = 0; k < 20; k++) p.update(DT, inp({}));
  const z0 = b.z + b.d / 2; p.cast(1, { x: p.pos.x + 25, y: p.pos.y + 25, z: z0 + 12, nz: 1, ny: 0, top: 99 }, H(.25)); let off = 0, on = 0; for (let k = 0; k < 100; k++) { p.update(DT, inp({})); if (k > 15) { if (p.swinging && !p.stick) off++; else on++; } } assert.ok(off > 80, `${off} ${on}`); assert.ok(p.speed > 9 && p.pos.z > z0 + 1.5, `${p.speed} ${p.pos.z - z0}`);
});
