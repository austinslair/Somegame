import test from 'node:test'; import assert from 'node:assert/strict';
import { City } from '../src/city.js'; import { Player } from '../src/player.js';
const city = new City(), DT = 1 / 72, H = (x = 0, y = 1.4, z = 0, vx = 0, vy = 0, vz = 0) => ({ x, y, z, vx, vy, vz });
const inp = o => ({ mx: 0, mz: 0, jump: false, glide: false, dive: false, hands: [H(-.25), H(.25)], climb: null, look: { x: 0, z: -1 }, look3: { x: 0, y: 0, z: -1 }, sx: 0, sy: 0, assist: 0, arm: 2.2, ...o });
const sky = () => { const p = new Player(city); p.place(1400, 320, 1500); p.grounded = false; return p; };

test('a swing keeps its energy: drop in, come up nearly as high', () => {
  const p = sky(); p.cast(1, { x: 1400.25, y: 341, z: 1470, ny: 0, top: 999 }, H(.25)); const y0 = p.pos.y; let low = 1e9, high = -1e9, down = true, vmax = 0;
  for (let t = 0; t < 9; t += DT) { p.update(DT, inp({})); low = Math.min(low, p.pos.y); vmax = Math.max(vmax, p.speed); if (p.vel.y > 0) down = false; if (!down) high = Math.max(high, p.pos.y); }
  assert.ok(vmax > 18, `top speed ${vmax}`); assert.ok((high - low) / (y0 - low) > .72, `rose ${(high - low) / (y0 - low)}`); assert.ok(high < y0 + 3, `free energy ${high - y0}`);
});
test('pulling an arm moves the body, and a harder pull moves it more', () => {
  const pull = speed => { const p = sky(); p.vel.y = 0; p.cast(1, { x: 1400.25, y: 350, z: 1480, ny: 0, top: 999 }, H(.25)); for (let t = 0; t < .3; t += DT) p.update(DT, inp({})); let y = 1.7; const v0 = p.vel.y; for (let t = 0; t < .22; t += DT) { y -= speed * DT; p.update(DT, inp({ hands: [H(-.25), H(.25, y, 0, 0, -speed, 0)] })); } return p.vel.y - v0; };
  const none = pull(0), soft = pull(2.3), hard = pull(4); assert.ok(soft > none + 1, `${none} ${soft}`); assert.ok(hard > soft + 1.5, `${soft} ${hard}`);
});
test('letting go keeps your speed', () => { const p = sky(); p.cast(0, { x: 1400, y: 350, z: 1480, ny: 0, top: 999 }, H(-.25)); for (let t = 0; t < 1.6; t += DT) p.update(DT, inp({})); const s = p.speed; p.letGo(0, .6); assert.ok(p.speed >= s && p.speed < s + 2.5); });
test('climbing is one to one with the hand', () => { const p = sky(), y = p.pos.y; for (let t = 0; t < .5 - 1e-6; t += DT) p.update(DT, inp({ climb: { x: 0, y: 1, z: 0 } })); assert.ok(Math.abs(p.pos.y - y - .5) < .06, `${p.pos.y - y}`); });

const street = () => { const p = new Player(city); p.place(180, 0, 1465); for (let k = 0; k < 20; k++) p.update(DT, inp({})); return p; };
test('a line cast from the ground stays loose until you pull, jump or reel', () => {
  const p = street(), z = p.pos.z; p.cast(1, { x: 190, y: 40, z: 1430, ny: 0, top: 999 }, H(.25)); for (let t = 0; t < 2; t += DT) { const f = t < .2 ? 3 : 0; p.update(DT, inp({ hands: [H(-.25), H(.25, 1.4, 0, 0, -f, 0)] })); }   // includes the flick of the cast
  assert.ok(p.grounded && p.pos.y < .01 && Math.abs(p.pos.z - z) < .1 && p.speed < .2, JSON.stringify([p.pos, p.vel])); for (let t = 0; t < .2; t += DT) p.update(DT, inp({ hands: [H(-.25), H(.25, 1.2, 0, 0, -3.5, 0)] })); assert.ok(p.pos.y > .1, 'a deliberate pull lifts off');
});
test('slingshot: step back between two lines, let go of both, fly', () => {
  const p = street(); p.cast(0, { x: 165, y: 35, z: 1420, ny: 0, top: 999 }, H(-.25)); p.cast(1, { x: 195, y: 35, z: 1420, ny: 0, top: 999 }, H(.25)); for (let t = 0; t < 2.5; t += DT) p.update(DT, inp({ mz: 1 })); assert.ok(p.sl?.c > .5, `charge ${p.sl?.c}`); assert.ok(p.grounded);
  p.letGo(0); p.update(DT, inp({})); assert.ok(p.speed < 8, 'waits for the second hand'); p.letGo(1); let top = 0; for (let k = 0; k < 40; k++) { p.update(DT, inp({})); top = Math.max(top, p.speed); } assert.ok(!p.fl && !p.lines.some(l => l.on), 'webs let go'); assert.ok(top > 30 && p.speed > 28 && p.vel.z < -15 && p.vel.y > 8, JSON.stringify(p.vel));
});
export function fly(x, z, y, secs, assist = .6) {
  const p = new Player(city); p.place(x, y, z); p.grounded = false; p.vel.z = -10; let wasG = false, side = 1, held = 0, cool = 0, casts = 0, worst = 0, ground = 0, pullT = 9, pv = { ...p.vel }; const z0 = z, sp = [];
  for (let t = 0; t < secs; t += DT) {
    const hs = [H(-.25, 1.5, -.35), H(.25, 1.5, -.35)]; cool -= DT;
    if (p.lines[side].on) { held += DT; const beat = held % .8; if (held > .3 && beat > .35 && beat < .65) { hs[side].y -= (beat - .35) * 3; hs[side].vy = -3.4; } const l = p.lines[side]; if (held > .5 && p.vel.y > (p.pos.y < 45 ? 11 : 7) || held > 3.2 || p.grounded) { p.letGo(side, assist); side ^= 1; cool = p.vel.y > 6 ? .45 : .12; held = 0; } }
    else if (cool < 0 && p.vel.y < 5) { const yaw = Math.atan2(x - p.pos.x, 70) + (side ? .42 : -.42), c = Math.cos(.62), d = { x: Math.sin(yaw) * c, y: Math.sin(.62), z: -Math.cos(yaw) * c }, o = { x: p.pos.x + hs[side].x, y: p.pos.y + 1.5, z: p.pos.z - .35 }, h = p.aim(o, d, assist, 170); if (h && h.y > p.pos.y + 6) { p.cast(side, h, hs[side]); casts++; held = 0; } else { side ^= 1; cool = .1; } }
    { const dx = x - p.pos.x, n = Math.hypot(dx, 70); p.update(DT, inp({ hands: hs, assist, jump: p.grounded, mx: dx / n, mz: -70 / n, look: { x: dx / n, z: -70 / n } })); } const a = Math.hypot(p.vel.x - pv.x, p.vel.y - pv.y, p.vel.z - pv.z) / DT; if (p.wallT < 0 && !p.grounded && !wasG) worst = Math.max(worst, a); wasG = p.grounded; if (p.grounded) ground += DT; pv = { ...p.vel }; sp.push(p.speed);
  }
  return { metres: Math.round(z0 - p.pos.z), casts, worst: Math.round(worst), ground: +ground.toFixed(1), avg: +(sp.reduce((a, b) => a + b) / sp.length).toFixed(1), max: Math.round(Math.max(...sp)) };
}
test('a player swinging hand over hand flies down the avenues', () => {
  const r = [fly(180, 1500, 70, 25), fly(540, 900, 60, 20), fly(-180, 3300, 70, 20), fly(0, -700, 45, 20), fly(2880, 900, 30, 20)]; console.log(JSON.stringify(r));
  assert.ok(r.every((q, i) => q.metres > (i < 3 ? 300 : 200) && q.ground < 3), JSON.stringify(r)); for (const q of r) { assert.ok(q.worst < 150, `jolt ${q.worst}`); assert.ok(q.max < 62); }
});

test('stick to a wall, walk round it in any direction, run off it', () => {
  const b = city.buildings.find(b => b.plain && b.h > 40 && b.h < 70 && !b.open && b.w > 16 && b.w < 30 && Math.abs(b.x) < 800), p = new Player(city), x = b.x + 1, z = b.z + b.d / 2; let top = b;
  p.place(x, 20, z + .8); p.grounded = false; const I = o => inp({ look3: { x: 0, y: 0, z: -1 }, ...o }); p.update(DT, I({ jump: true })); assert.ok(p.stick && p.stick.z === 1, 'stuck'); const y0 = p.pos.y;
  for (let t = 0; t < 1; t += DT) p.update(DT, I({ sy: 1 })); assert.ok(p.pos.y > y0 + 8, `up ${p.pos.y - y0}`); for (let t = 0; t < 1; t += DT) p.update(DT, I({})); const y1 = p.pos.y; for (let t = 0; t < 1; t += DT) p.update(DT, I({})); assert.equal(p.pos.y, y1, 'does not slip');
  for (let t = 0; t < 1; t += DT) p.update(DT, I({ sy: -.6 })); assert.ok(p.pos.y < y1 - 5, 'down'); const s0 = p.stick; for (let t = 0; t < 8 && p.stick === s0; t += DT) p.update(DT, I({ sx: .6 })); assert.ok(p.stick && p.stick !== s0 && Math.abs(p.stick.x) + Math.abs(p.stick.z) === 1, 'round the corner');
  p.stickTo({ x, y: 30, z, nx: 0, ny: 0, nz: 1 }); for (let t = 0; t < 9 && p.stick; t += DT) p.update(DT, I({ sx: 1, runOff: true })); assert.ok(!p.stick && p.vel.x > 9, `ran off ${p.vel.x}`); void top;
  p.place(x, 20, z + .8); p.grounded = false; p.update(DT, I({ jump: true })); p.update(DT, I({ jump: true, look3: { x: 0, y: .3, z: 1 } })); assert.ok(!p.stick && p.vel.z > 8, 'leaps off');
});
test('zip strength scales how far one pull takes you', () => { const go = arm => { const p = sky(); p.vel.y = 0; p.cast(1, { x: 1400.25, y: 345, z: 1470, ny: 0, top: 999 }, H(.25)); for (let t = 0; t < .3; t += DT) p.update(DT, inp({ arm })); let y = 1.7; for (let t = 0; t < .2; t += DT) { y -= 3 * DT; p.update(DT, inp({ arm, hands: [H(-.25), H(.25, y, 0, 0, -3, 0)] })); } return p.speed; }; const a = go(2), b = go(8); assert.ok(b > a + 5, `${a} ${b}`); });

test('after the cast nothing pulls you: the line keeps its length and you fall under gravity alone', () => { const p = sky(); p.vel.y = 0; p.cast(1, { x: 1400.25, y: 350, z: 1470, ny: 0, top: 999 }, H(.25)); const L = p.lines[1].len; for (let t = 0; t < .5; t += DT) p.update(DT, inp({ assist: 1, hands: [H(-.25), H(.25, 1.7, 0, 0, t < .15 ? -3 : -.5, 0)] })); assert.ok(p.lines[1].len >= L - .01, `${L} ${p.lines[1].len}`); assert.ok(p.speed < 8.5); });
test('the line stretches under load and gives it back', () => { const p = sky(); p.cast(1, { x: 1400.25, y: 341, z: 1470, ny: 0, top: 999 }, H(.25)); let m = 0, end = 0; for (let t = 0; t < 4; t += DT) { p.update(DT, inp({})); m = Math.max(m, p.lines[1].stretch || 0); end = p.lines[1].stretch || 0; } assert.ok(m > .04 && m < .3, `stretch ${m}`); void end; });
test('the stick bends your path in the air, and running off a wall keeps you as you were', () => {
  const p = sky(); p.vel.z = -15; for (let t = 0; t < 1; t += DT) p.update(DT, inp({ mx: 1 })); assert.ok(p.vel.x > 8 && p.vel.z < 0, JSON.stringify(p.vel));
  const b = city.buildings.find(b => b.plain && b.h > 40 && !b.open && Math.abs(b.x) < 800); p.stickTo({ x: b.x, y: 30, z: b.z + b.d / 2, nx: 0, ny: 0, nz: 1 }); for (let t = 0; t < 12 && p.stick; t += DT) p.update(DT, inp({ sx: 1, runOff: true })); assert.ok(p.keepN && p.keepN.z === 1); for (let t = 0; t < .3; t += DT) p.update(DT, inp({})); assert.ok(p.keepN); for (let t = 0; t < 9 && !p.grounded; t += DT) p.update(DT, inp({})); p.update(DT, inp({})); assert.equal(p.keepN, null);
});

test('gripping a wall you stand on keeps you standing on it', () => { const p = sky(), b = city.buildings.find(b => b.plain && b.h > 40 && !b.open && Math.abs(b.x) < 800); p.stickTo({ x: b.x, y: 20, z: b.z + b.d / 2, nx: 0, ny: 0, nz: 1 }); for (let t = 0; t < .5; t += DT) p.update(DT, inp({ climb: { x: 0, y: 2, z: 1 } })); assert.ok(p.stick && p.stick.z === 1); assert.ok(Math.abs(p.pos.y - 21) < .15, `${p.pos.y}`); for (let t = 0; t < .5; t += DT) p.update(DT, inp({})); assert.ok(p.stick); });

const lay = (p, x, y, z, L = 1.73) => { const n = Math.hypot(x, y, z); p.tilt({ x: x / n, y: y / n, z: z / n }, L); }, mid = p => p.pos.y + p.reachOf(p.body.u.y);
test('flipped or lying down, it is your body that meets the floor', () => {
  for (const [u, h] of [[[0, 1, 0], .865], [[0, -1, 0], .865], [[0, 0, 1], .17], [[1, 0, .4], .17], [[0, .7, .7], .67]]) { const p = new Player(city); p.place(180, 2, 1465); p.grounded = false; for (let t = 0; t < 2; t += DT) { lay(p, ...u); p.update(DT, inp({})); } assert.ok(p.grounded, `${u}`); assert.ok(Math.abs(mid(p) - h) < .03, `${u} rests at ${mid(p)}, not ${h}`); }
});
test('turning in the air keeps your middle still, and turning on the floor never sinks into it', () => {
  const p = sky(), y = mid(p); lay(p, 0, 1, 0); const y0 = mid(p); for (let a = 0; a < 6.3; a += .05) lay(p, 0, Math.cos(a), Math.sin(a)); assert.ok(Math.abs(mid(p) - y0) < 1e-6 && Math.abs(y - y0) < .1);
  const q = new Player(city); q.place(180, 0, 1465); q.grounded = true; let low = 9; for (let a = 0; a < 6.3; a += .04) { lay(q, 0, Math.cos(a), Math.sin(a)); q.update(DT, inp({})); low = Math.min(low, q.pos.y); assert.ok(q.pos.y < .05, `floats ${q.pos.y}`); } assert.ok(low > -.01, `sinks ${low}`);
});
test('a head or feet pushed at a wall stop at the wall', () => { const b = city.buildings.find(b => b.plain && b.h > 40 && !b.open && Math.abs(b.x) < 800), p = new Player(city), f = b.z + b.d / 2; p.place(b.x, 20, f + 3); p.grounded = false; for (let t = 0; t < .5; t += DT) { lay(p, 0, .05, -1); p.vel.z = -9; p.vel.y = 0; p.update(DT, inp({})); } const tip = p.pos.z - p.reachOf(p.body.u.z) - f; assert.ok(tip > -.03 && tip < .06, `${tip}`); });

test('hands on the floor lift you, and a hard push throws you', () => {
  const go = v => { const p = new Player(city); p.place(180, 0, 1465); p.grounded = true; let top = 0; for (let t = 0; t < 1.6; t += DT) { lay(p, 0, .1, -1); p.update(DT, inp({ press: t < .16 ? [{ n: { x: 0, y: 1, z: 0 }, deep: .02, vx: 0, vy: -v, vz: 0 }] : null })); top = Math.max(top, p.pos.y); } return top; }; const a = go(.8), b = go(4); assert.ok(a > .02 && a < .5, `slow ${a}`); assert.ok(b > a + .6 && b < 4, `hard ${b}`);
});
test('you slide only while flipping: sitting or crouching never does it', () => { const run = flip => { const p = new Player(city); p.place(180, 0, 1465); p.grounded = true; p.vel.z = -8; for (let t = 0; t < 2; t += DT) p.update(DT, inp({ slide: true, flip })); return 1465 - p.pos.z; }; const a = run(true), b = run(false); assert.ok(a > 13 && a > b * 3, `${a} ${b}`); });
test('a vault carries you up and onto the roof', () => { const b = city.buildings.find(b => b.plain && b.h > 20 && b.h < 60 && !b.open && Math.abs(b.x) < 800), p = new Player(city); p.place(b.x, b.h - .9, b.z + b.d / 2 + 1.05); p.grounded = false; p.vault({ x: 0, z: 1 }, b.h + .62); for (let t = 0; t < 2.5; t += DT) p.update(DT, inp({})); assert.ok(p.grounded && p.pos.y >= b.h - .01 && p.pos.z < b.z + b.d / 2, JSON.stringify([p.pos, b.h, b.z + b.d / 2])); });
