// Playing it all: takes from foley.js placed in the space round you, with the street or the room answering, wind that follows your speed, a city
// underneath, and your own feet. The old slow score is still here for anyone who turns it on in the phone.
import { recipes } from './foley.js';
import { HOUSE, NEXT } from './city.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
// what the game asks for: [recipe, loudness, how much echo]
const MAP = { line: ['shot', .5, .16], splat: ['splat', .55, .3], release: ['release', .2, .1], zip: ['zip', .42, .2], jump: ['jump', .2, .06], swish: ['swish', .2, .05], sling: ['sling', .55, .3], bite: ['grab', .3, .06], grab: ['grab', .26, .08], mantle: ['mantle', .32, .1], bend: ['rub', .1, .1], cloth: ['cloth', .22, .03], glide: ['cloth', .7, .1], stick: ['grab', .34, .1],
  land: ['rubber', .4, .1], crate: ['crate', .5, .18], clang: ['drum', .42, .3], hit: ['punch', .6, .16], break: ['smash', .6, .35], hurt: ['punch', .55, .1], aim: ['servo', .08, .1], bolt: ['zap', .35, .25], pulse: ['boom', .8, .5], splash: ['splash', .5, .2], ring: ['vibrate', .24, .03], key: ['tap', .3, .02], shutter: ['shutter', .4, .06], radio: ['squelch', .1, 0], knock: ['knock', .4, .2], stop: ['knock', .3, .15], latch: ['latch', .3, .15], shut: ['door', .55, .3], creak: ['creak', .12, .12], rub: ['rub', .06, .05], window: ['slide', .3, .15], wash: ['washer', .4, .2], lift: ['latch', .3, .3], buoy: ['bell', .34, .5], done: ['chime', .3, .5] };
const TAKES = { shot: 6, splat: 4, release: 3, cloth: 4, grab: 4, punch: 4, crate: 3, creak: 5, tap: 4, whoosh: 3, swish: 3, bird: 5, horn: 3 };
// what is under your feet
export function groundAt(city, p, indoors = false) {
  const { x, y, z } = p; if (indoors) { const h = x > HOUSE.x1 + .6 ? x - NEXT : x; return h > HOUSE.x0 && h < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1 ? y > 3 ? 'carpet' : 'wood' : x > 1990 && x < 2046 && z > -172 && z < -136 ? 'tile' : y > 8 ? 'wood' : 'tile'; }
  if (y > .5) { let t = null; city.query(x - .1, y - .12, z - .1, x + .1, y + .02, z + .1, o => { const B = city.cb; if (Math.abs(B[o + 4] - y) < .15) t = [B[o + 4] - B[o + 1], B[o + 3] - B[o], B[o + 5] - B[o + 2]]; });
    if (!t) return 'concrete'; if (t[0] < .14 || (y < 2.6 && Math.min(t[1], t[2]) < 2.2 && Math.max(t[1], t[2]) > 2.4) || (y > 2.4 && y < 2.8 && t[0] < .3)) return 'metal'; if (y > 3 && x > 2380 && x < 2440 && z < -110 && z > -150) return 'wood'; return y > 5 && Math.min(t[1], t[2]) > 6 ? 'gravel' : 'concrete'; }
  const c = city.cell(Math.floor(x / 180), Math.floor(z / 90)); if (city.paved(x, z)) return 'asphalt'; if (c === 2) return Math.min(Math.abs(Math.sin(x * .012 + z * .009)) * 70, Math.abs(Math.sin(x * .02 - z * .013 + 1)) * 50) < 3 ? 'gravel' : 'grass'; if (city.paved(x, z, 4.1) || c === 3) return 'concrete'; return c === 1 ? x > 1900 && !(Math.abs((x > HOUSE.x1 ? x - NEXT : x) - HOUSE.door.x) < 1.2 && z > -128) ? 'grass' : 'concrete' : c === 4 ? 'grass' : 'asphalt';
}
export class Sound {
  constructor() { this.on = false; this.vol = .8; this.music = 0; this.heat = 0; this.bank = {}; this.last = {}; this.live = 0; }
  start() {
    if (this.on) { this.c.resume?.(); return; }
    try { this.c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.c, G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }; this.on = true; this.cook = recipes(c.sampleRate);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .18; lim.connect(c.destination); this.out = G(this.vol, lim); this.dry = G(1, this.out);
    this.rooms = [this.cook.street(), this.cook.room()].map((x, i) => { const v = c.createConvolver(), a = c.createBuffer(2, x.length, c.sampleRate); a.copyToChannel(x, 0); a.copyToChannel((i ? this.cook.room() : this.cook.street()).subarray(0, x.length), 1); v.buffer = a; v.connect(this.out); return G(i ? 0 : 1, v); }); this.send = c.createGain(); for (const r of this.rooms) this.send.connect(r);
    // the things that never stop
    this.bed = {}; for (const k of ['city', 'air', 'gust', 'flap', 'room', 'rain']) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.#wave(this.cook.loop[k]()); s.loop = true; f.type = 'lowpass'; f.frequency.value = 9000; g.gain.value = 0; s.connect(f).connect(g).connect(this.dry); s.start(0, R() * 3); this.bed[k] = { g: g.gain, f: f.frequency, r: s.playbackRate }; }
    // make the takes a few at a time, what you need first at the front
    const first = ['shot', 'splat', 'release', 'step-concrete', 'step-asphalt', 'step-gravel', 'step-grass', 'step-wood', 'step-metal', 'step-tile', 'step-carpet', 'whoosh', 'taut', 'creak', 'cloth', 'grab', 'jump'], q = []; for (const k of [...first, ...Object.keys(this.cook.take).filter(k => !first.includes(k) && k !== 'siren')]) for (let i = 0, n = k.startsWith('step') ? 6 : TAKES[k] || 1; i < n; i++) q.push(k);
    const slow = () => setTimeout(go, 60); let n = 0; try { this.cooker = new Worker(new URL('./sound-worker.js', import.meta.url), { type: 'module' }); this.cooker.postMessage({ sr: c.sampleRate }); const more = () => { if (q.length) this.cooker?.postMessage({ k: q.shift() }); else if (this.cooker) { this.cooker.terminate(); this.cooker = null; } }; this.cooker.onmessage = e => { n++; (this.bank[e.data.k] ||= []).push(this.#wave(e.data.x)); more(); }; this.cooker.onerror = () => { this.cooker = null; if (!n) slow(); }; more(); } catch { this.cooker = null; slow(); }
    const go = () => { const t = performance.now(); while (q.length && performance.now() - t < 5) this.#make(q.shift()); if (q.length) setTimeout(go, 24); };
    this.mg = c.createGain(); this.mg.gain.value = 0; this.mg.connect(this.out); const dl = c.createDelay(1), fb = c.createGain(); dl.delayTime.value = .42; fb.gain.value = .38; this.echo = c.createGain(); this.echo.gain.value = .5; this.echo.connect(dl).connect(fb).connect(dl); dl.connect(this.mg); this.bar = 0; this.next = c.currentTime + .3;
  }
  #wave(x) { const b = this.c.createBuffer(1, x.length, this.c.sampleRate); b.copyToChannel(x, 0); return b; }
  #make(k) { const b = this.#wave(this.cook.take[k]()); (this.bank[k] ||= []).push(b); return b; }
  tone(f, len, type = 'sine', g = .2, slide = 0, when = 0, dest) { const c = this.c, t = when || c.currentTime, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(a).connect(dest || this.out); o.start(t); o.stop(t + len + .05); return a; }
  play(k, x = 1, o) { const m = MAP[k]; if (m) this.take(m[0], m[1] * clamp(x, 0, 1.6), { send: m[2], ...o }); }
  // one take. at: a place in the world; pan: -1 to 1 if it is part of you; wait: seconds from now
  take(k, vol, { at = null, pan = 0, send = .1, wait = 0, rate = 1, low = 0, near = 3 } = {}) {
    if (!this.on || vol < .002 || this.live > 26 || !this.cook.take[k] || this.cooker && !this.bank[k]) return; const c = this.c, B = this.bank[k]; let i = 0; if (B?.length > 1) { i = Math.floor(R() * (B.length - 1)); if (i >= (this.last[k] ?? 99)) i++; } this.last[k] = i;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = B?.[i] || this.#make(k); s.playbackRate.value = rate * (.95 + R() * .1); g.gain.value = vol * (.88 + R() * .24); let n = s; if (low) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; n = n.connect(f); } n = n.connect(g);
    if (at) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = near; p.rolloffFactor = .9; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); n.connect(p); n = p; } else if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(this.dry); if (send) { const q = c.createGain(); q.gain.value = send * 1.6; n.connect(q).connect(this.send); } this.live++; s.onended = () => { this.live--; n.disconnect(); }; s.start(c.currentTime + wait);
  }
  // a line leaves the hand now, and lands over there when it gets there
  shoot(side, l, from, fly = .15) { const d = Math.hypot(l.x - from.x, l.y - from.y, l.z - from.z) || 0, pan = side ? .28 : -.28; this.take('shot', .55, { pan, send: .16 }); this.take('payout', .3, { pan: pan * .7, send: .08, wait: .02, rate: clamp(.42 / Math.max(.1, fly), .8, 2.4) }); if (!l.body && !l.miss && Number.isFinite(l.x)) this.take('splat', .8, { at: { x: l.x, y: l.y, z: l.z }, send: .24, wait: fly + d / 700, near: 8, low: 9500 - Math.min(6500, d * 65) }); }
  // everything that follows from where you are and what you are doing
  hear(g, dt) {
    if (!this.on) return; const c = this.c, t = c.currentTime, p = g.player, P = p.pos, cam = g.camera, L = c.listener, e = cam.matrixWorld.elements, set = (a, v, k = .08) => a.setTargetAtTime(v, t, k); this.out.gain.setTargetAtTime(this.vol * 1.1, t, .1); this.mg.gain.setTargetAtTime(this.music * .55, t, .3);
    if (L.positionX) { L.positionX.value = e[12]; L.positionY.value = e[13]; L.positionZ.value = e[14]; L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; } else { L.setPosition(e[12], e[13], e[14]); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
    if (this.music > .01) while (this.next < t + .4) this.#bar(); else this.next = t + .3;
    const live = !g.paused || g.vr.on, sp = live ? p.speed : 0, air = !p.grounded && !p.stick && !p.climbing;
    if ((this.inT = (this.inT || 0) - dt) < 0) { this.inT = .25; const h = g.city.ray(P.x, P.y + 1.9, P.z, 0, 1, 0, 5); this.inside = !!h && (P.y > 1 || h.t < 4.5) && g.city.ray(P.x + .01, P.y + 1.2, P.z, 1, 0, 0, 14) && g.city.ray(P.x, P.y + 1.2, P.z, -1, 0, 0, 14) ? 1 : 0; set(this.rooms[0].gain, this.inside ? 0 : 1, .2); set(this.rooms[1].gain, this.inside ? 1 : 0, .2); }
    const I = this.inside, B = this.bed, day = g.day.hour > 6 && g.day.hour < 21 ? 1 : .55, H = Math.max(0, P.y), k = clamp(sp / 45, 0, 1), rain = g.day.wet ?? 0;
    set(B.city.g, (I ? .09 : .3 / (1 + H / 90)) * day, .5); set(B.city.f, I ? 260 : 5000 / (1 + H / 120), .5); set(B.room.g, I ? .05 : 0, .4); set(B.rain.g, rain > .3 ? (I ? .05 : .22) * rain : 0, .6); set(B.rain.f, I ? 900 : 9000, .4);
    set(B.air.g, I ? 0 : .012 + .05 * clamp(H / 120, 0, 1) + k ** 1.7 * .62, .12); set(B.air.f, 500 + k * 4800, .12); set(B.air.r, .8 + k * .75, .15); const blow = g.air ? g.air.at() : .3; set(B.gust.g, I ? 0 : .01 + .06 * blow * blow + (.05 + .06 * blow) * clamp(H / 100, 0, 1) + k * k * .3, .3); set(B.gust.f, 500 + blow * 500 + k * 3500, .3); set(B.flap.g, air ? clamp((sp - 13) / 30, 0, 1) ** 1.3 * .34 + (p.state === 'glide' ? .07 + .2 * k : 0) : 0, .12); set(B.flap.r, .8 + k * .6, .2);
    if (!live) return;
    // the bottom of a swing, and turning over in the air
    const vy = p.vel.y; if (air && this.vy < -1.5 && vy >= -1.5 && sp > 14) this.take('whoosh', clamp((sp - 10) / 32, .08, .55), { send: .06, rate: .85 + k * .35 }); this.vy = vy; if ((this.swT = (this.swT || 0) - dt) < 0 && g.vr.on && g.vr.spin.length() > 2.8) { this.swT = .5; this.take('swish', .14); }
    // line taking weight, and complaining about it
    p.lines.forEach((l, i) => { const T = l.on ? l.tension || 0 : 0, w = this['T' + i] || 0; if (w < 5 && T > 13 && (this.tT || 0) < t) { this.tT = t + .5; this.take('taut', clamp(T / 110, .08, .34), { pan: i ? .25 : -.25, send: .08, rate: 1.25 - Math.min(.45, (l.len || 20) / 90) }); } this['T' + i] = w + (T - w) * Math.min(1, dt * 14); if (T > 20 && R() < dt * 1.5) this.take('creak', clamp(T / 420, .03, .12), { pan: i ? .3 : -.3, send: .04 }); });
    this.#feet(g, dt, air, I, rain); this.#town(g, dt, I, day);
  }
  #feet(g, dt, air, I, rain) {
    const p = g.player, P = p.pos, q = this.was ||= { x: P.x, y: P.y, z: P.z }, d = Math.hypot(P.x - q.x, p.stick ? P.y - q.y : 0, P.z - q.z); q.x = P.x; q.y = P.y; q.z = P.z; const down = (p.grounded || p.stick) && !p.tilted, fell = Math.max(0, -(this.fall || 0)); if (d > 2) return;
    const on = () => p.stick ? 'concrete' : groundAt(g.city, P, !!I), foot = (v, pan) => { const s = on(); this.take('step-' + s, v * ({ grass: .8, carpet: .7, metal: .75, tile: .8 }[s] || 1), { pan, send: s === 'grass' || s === 'carpet' ? .02 : .1, low: s === 'concrete' ? 6500 : 0 }); if (rain > .4 && !I && P.y < 60) this.take('drip', v * .5, { pan }); };
    if (down && this.off > .18) { const v = clamp(.14 + fell / 60, .14, .42); foot(v, -.12); setTimeout(() => foot(v * .8, .12), 45); if (fell > 7) this.take('cloth', .12); this.gone = 0; } this.off = down ? 0 : (this.off || 0) + dt; this.fall = p.vel.y;
    if (p.state === 'slide' && p.grounded && p.speed > 1.5) { if ((this.scT = (this.scT || 0) - dt) < 0) { this.scT = .2; this.take('scuff', clamp(p.speed / 50, .06, .26), { low: 4200 }); } return; }
    if (!down) return; const v = d / Math.max(dt, .004), stride = v < 2.6 ? .72 : clamp(.62 + v * .13, .9, 1.75); this.gone = (this.gone || 0) + d; if (v < .25) this.gone = Math.min(this.gone, stride * .6); if (this.gone > stride) { this.gone = 0; this.leg = !this.leg; foot(clamp(.1 + v * .026, .11, .34), this.leg ? .14 : -.14); if (v > 5 && R() < .35) this.take('cloth', .05); }
  }
  // now and then: a horn two streets over, a car going by, a siren that never comes near, birds in the trees
  #town(g, dt, I, day) {
    if ((this.evT = (this.evT ?? 4) - dt) > 0) return; this.evT = 3 + R() * 8; const P = g.player.pos, a = R() * 6.28, far = (r, y = 2) => ({ x: P.x + Math.cos(a) * r, y: y, z: P.z + Math.sin(a) * r }), u = R(), hush = I ? .3 : 1, low = I ? 500 : 0, park = g.city.cell(Math.floor(P.x / 180), Math.floor(P.z / 90)) === 2 || P.x > 1900;
    if (park && day === 1 && u < .6) this.take('bird', .1 * hush, { at: far(9 + R() * 14, P.y + 5), send: .1, near: 6, low }); else if (u < .45 && P.y < 40) this.take('pass', .34 * hush, { at: far(12 + R() * 8), send: .12, near: 9, low: low || 3800 }); else if (u < .8 && P.x < 1900) { const n = R() < .3 ? 2 : 1, q = far(70 + R() * 80); for (let k = 0; k < n; k++) this.take('horn', .5 * hush, { at: q, send: .5, near: 14, low: low || 1500, wait: k * .55 }); } else if (u > .95) this.take('siren', .4 * hush, { at: far(220), send: .6, near: 30, low: low || 1000 });
  }
  #bar() {   // two-second bars over a slow, original four-chord drone in D
    const [K, sc, few] = [[1, [2, 2.25, 2.667, 3, 3.375, 4, 4.5], 4], [1.335, [2, 2.5, 3, 3.375, 4, 5, 6], 8], [.89, [2, 2.4, 2.667, 3, 3.6, 4, 4.8], 2]][this.mood || 0], t = this.next, b = this.bar++, roots = [73.4, 73.4, 98, 82.4, 65.4, 65.4, 87.3, 110], r = roots[b % 8] * K;
    const pad = (f, g, len) => { const c = this.c, o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), l = c.createBiquadFilter(); o.type = o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.004; l.type = 'lowpass'; l.frequency.value = 380 + this.heat * 900; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 1); a.gain.linearRampToValueAtTime(0, t + len); o.connect(l); o2.connect(l); l.connect(a).connect(this.mg); o.start(t); o2.start(t); o.stop(t + len); o2.stop(t + len); };
    pad(r, .16, 3); pad(r * 1.5, .09, 3); if (b % 2) pad(r * 2.25, .06, 3);
    const steps = this.heat > .4 ? 8 : few; for (let i = 0; i < steps; i++) if (Math.random() < .55) this.tone(r * sc[Math.floor(Math.random() * 7)] * 2, .8, 'triangle', .07, 0, t + i * 2 / steps, this.echo);
    if (this.heat > .4) for (let i = 0; i < 8; i++) { this.tone(i % 4 ? 58 : 48, .16, 'sine', i % 2 ? .12 : .3, .6, t + i * .25, this.mg); }
    this.next += 2;
  }
}
