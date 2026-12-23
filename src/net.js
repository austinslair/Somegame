// Playing together. Everyone with the page open shares one live "presence": where they are, how they are posed, what their lines hold.
// Nothing here trusts what arrives: every number is checked before it moves anything, and the game runs the same with nobody else in it.
import * as THREE from 'three';
import { Hero, SUITS } from './hero.js';
import { Web } from './web.js';
import { coarse } from './shading.js';
import { readPose, readBalls, newer, num, STATES } from './wire.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), now = () => performance.now();
const COLORS = ['#7fe0d0', '#ff8a5c', '#ffc24a', '#9fd4f5', '#d7a0ff', '#b5e27a', '#ff9fc0', '#e9dcb8'];
const DELAY = 115, DRAWN = 6;

// two tabs of one browser, for trying it out where there is no live room
class Tabs {
  constructor() { this.id = 't' + Math.random().toString(36).slice(2, 10); this.me = {}; this.map = new Map(); this.f = []; const c = this.c = new BroadcastChannel('longline'); c.onmessage = e => { const m = e.data; if (!m || m.id === this.id) return; if (m.bye) this.map.delete(m.id); else { if (!this.map.has(m.id)) this.push(); this.map.set(m.id, { peer: m.id, by: null, sameTab: false, kind: 'viewer', presence: m.p, seen: now() }); } this.tell(); }; this.timer = setInterval(() => { this.push(); for (const [k, q] of this.map) if (now() - q.seen > 6000) { this.map.delete(k); this.tell(); } }, 1500); addEventListener('pagehide', () => c.postMessage({ id: this.id, bye: 1 })); }
  push() { this.c.postMessage({ id: this.id, p: this.me }); }
  tell() { for (const f of this.f) f({ peers: this.peers() }); }
  peers() { return [{ peer: this.id, by: null, sameTab: true, kind: 'viewer', presence: this.me }, ...this.map.values()]; }
  async presence(p) { for (const [k, v] of Object.entries(p)) if (v === null) delete this.me[k]; else this.me[k] = v; this.push(); }
  onPeers(f) { this.f.push(f); queueMicrotask(() => f({ peers: this.peers() })); }
  connected() { return true; }
}

let LITE = null;
class Friend {
  constructor(net, peer) {
    const S = net.g.scene; this.net = net; this.peer = peer; this.buf = []; this.off = null; this.color = COLORS[[...peer].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % COLORS.length]; this.name = ''; this.pos = V(); this.has = false; this.suit = -1;
    this.lines = [0, 1].map(() => ({ on: false, vr: false, x: 0, y: 0, z: 0 })); this.body = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, lines: this.lines, state: 'idle', yaw: 0, speed: 0, grounded: true, stick: null, keepN: null, strikeT: 0, bank: 0 };
    const c = document.createElement('canvas'); c.width = 384; c.height = 96; this.tagC = c; this.tagT = new THREE.CanvasTexture(c); this.tagT.colorSpace = THREE.SRGBColorSpace; this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tagT, transparent: true, depthWrite: false })); this.tag.renderOrder = 40; this.tag.visible = false; S.add(this.tag);
  }
  // the model is only built once somebody is near enough to be seen
  #build() {
    const S = this.net.g.scene, H = this.H = new Hero(S); let k = 0; LITE ||= []; H.root.traverse(m => { if (!m.isMesh || m.material !== H.mat || m === H.headMesh || m === H.carry) return; m.geometry = LITE[k] ||= coarse(m.geometry, .0095); k++; }); this.webs = [new Web(S), new Web(S)]; this.suit = -1;
  }
  label(it) { const t = this.name + (it ? '  IT' : ''); if (t === this.shown) return; this.shown = t; const x = this.tagC.getContext('2d'); x.clearRect(0, 0, 384, 96); x.font = '700 46px "Saira Condensed","Arial Narrow",sans-serif'; const w = Math.min(330, x.measureText(t).width); x.fillStyle = it ? 'rgba(168,40,24,.92)' : 'rgba(12,26,30,.78)'; x.beginPath(); x.roundRect(192 - w / 2 - 22, 14, w + 44, 66, 33); x.fill(); x.fillStyle = it ? '#fff3e0' : this.color; x.textAlign = 'center'; x.fillText(t, 192, 63, 330); this.tagT.needsUpdate = true; }
  hear(p) {
    const o = readPose(p.g, SUITS.length); this.playing = !!p.pl; if (!o || o.t === this.last) return; this.last = o.t; const lag = now() - o.t; if (this.off === null || Math.abs(lag - this.off) > 3000) { this.off = lag; this.buf.length = 0; } else this.off = Math.min(this.off + .4, lag); this.buf.push(o); if (this.buf.length > 14) this.buf.shift(); this.now = o; if (!this.has) { this.has = true; this.pos.set(...o.p); }
  }
  #at() { // where they were a moment ago, between two things we were told
    const t = now() - this.off - DELAY, B = this.buf; let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1]; if (!b) { const h = Math.max(0, Math.min(.18, (t - a.t) / 1000)); return { a, b: a, k: 0, h }; } return { a, b, k: Math.max(0, Math.min(1, (t - a.t) / Math.max(1, b.t - a.t))), h: 0 };
  }
  update(dt, draw, it) {
    if (!this.has || !this.playing) { this.show(false); return; }
    const { a, b, k, h } = this.#at(), P = this.pos, far = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) > 60, m = i => far ? b.p[i] : a.p[i] + (b.p[i] - a.p[i]) * k + a.v[i] * h; P.set(m(0), m(1), m(2)); const eye = this.net.g.camera.getWorldPosition(this.e ||= V()), d = this.d = P.distanceTo(eye);
    this.tag.visible = !!this.net.g.set.netNames && d < 900 && d > 1.2; if (this.tag.visible) { this.label(it); const s = Math.max(.8, d * .11); this.tag.scale.set(s * 4 * .5, s * .5, 1); this.tag.position.set(P.x, P.y + 2.05 + s * .2, P.z); }
    if (!draw || d > 420) { this.show(false, true); return; } if (!this.H) this.#build(); const H = this.H, f = this.body, B = k > .5 ? b : a; H.root.visible = true;
    if (B.u !== this.suit) { this.suit = B.u; H.suit(SUITS[B.u]); } if (H.masked !== B.m) H.mask(B.m); if (this.k !== undefined && B.k !== this.k) H.strike(); this.k = B.k;
    f.pos.x = P.x; f.pos.y = P.y; f.pos.z = P.z; f.vel.x = B.v[0]; f.vel.y = B.v[1]; f.vel.z = B.v[2]; f.speed = Math.hypot(...B.v); f.state = B.s; f.yaw = B.y; f.grounded = B.on; const vr = !!B.r;
    for (let i = 0; i < 2; i++) { const l = this.lines[i], q = B.l[i]; l.on = !!q; l.vr = vr; if (q) { l.two = q.length > 3; l.x = q[0]; l.y = q[1]; l.z = q[2]; } }
    H.update(dt, f, this.net.g.city, this.net.g.time); H.root.position.copy(P); H.root.quaternion.set(...a.q).slerp((this.q ||= Q()).set(...b.q), k);
    if (vr) { const R = a.r && b.r ? [a.r, b.r, k] : [B.r, B.r, 0], mix = (x, y) => x + (y - x) * R[2]; H.body.position.set(...[0, 1, 2].map(i => mix(R[0].b[i], R[1].b[i]))); H.body.rotation.set(0, 0, 0); H.root.updateMatrixWorld(true);
      const hq = (this.hq ||= Q()).set(...R[0].h).slerp(this.q.set(...R[1].h), R[2]); H.head.quaternion.copy(H.chest.getWorldQuaternion(this.cq ||= Q())).invert().multiply(hq).multiply((this.half ||= Q()).set(0, 1, 0, 0));
      for (let i = 0; i < 2; i++) { const u = R[0].w[i], w = R[1].w[i] || u; if (!u) continue; const g = (this.gp ||= [V(), V()])[i].set(P.x + mix(u[0], w[0]), P.y + mix(u[1], w[1]), P.z + mix(u[2], w[2])), gq = (this.gq ||= [Q(), Q()])[i].set(...u.slice(3)).slerp(this.q.set(...w.slice(3)), R[2]); H.reach(1 - i, g, 1, gq, dt); } }
    H.root.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) { const l = this.lines[i], W = this.webs[i]; if (!l.on) { W.visible = false; continue; } const A = H.hand(vr ? 1 - i : i, this.ha ||= V()), n = 10, pts = []; if (l.two) { const m = H.hand(vr ? i : 1 - i, this.hb ||= V()); for (let j = 0; j < 4; j++) { const e = j / 4; pts.push({ x: A.x + (m.x - A.x) * e, y: A.y + (m.y - A.y) * e - .3 * e * (1 - e), z: A.z + (m.z - A.z) * e }); } A.copy(m); } const L = Math.hypot(l.x - A.x, l.y - A.y, l.z - A.z), sag = Math.min(.6, L * .008); for (let j = 0; j <= n; j++) { const e = j / n; pts.push({ x: A.x + (l.x - A.x) * e, y: A.y + (l.y - A.y) * e - sag * 4 * e * (1 - e), z: A.z + (l.z - A.z) * e }); } W.draw(pts, .009, { loose: .08, spray: .3 }); }
  }
  show(on, tag) { if (this.H) { this.H.root.visible = on; this.H.blob.visible = on; for (const w of this.webs) w.visible = false; } if (!tag) this.tag.visible = false; }
  leave() { const S = this.net.g.scene; S.remove(this.tag); this.tagT.dispose(); if (this.H) { S.remove(this.H.root, this.H.blob); for (const w of this.webs) S.remove(w.mesh); } }
}

const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
export class Net {
  constructor(g) { this.g = g; this.friends = new Map(); this.me = ''; this.status = 'joining'; this.acc = 0; this.tagS = { n: 0, it: '' }; this.clock = { n: 0, mine: false }; this.hinges = []; this.balls = new Map(); this.fives = 0; this.t0 = now(); this.#join(); }
  get list() { return [...this.friends.values()].filter(f => f.has && f.playing); }
  async #join() {
    let room = null, user = null; try { if (window.claude?.use) { room = await window.claude.use('room'); user = await window.claude.use('user'); } } catch { /* alone, then */ }
    this.user = user; if (!room && typeof BroadcastChannel !== 'undefined' && !window.claude) { room = new Tabs(); this.local = true; } if (!room) { this.status = 'off'; return; }
    this.room = room; this.status = 'on'; try { room.onPeers(c => this.#peers(c.peers), () => { this.status = 'off'; this.room = null; for (const k of [...this.friends.keys()]) this.#gone(k); }); } catch { this.status = 'off'; this.room = null; }
  }
  #peers(list) {
    const here = new Set(); let ask = false; for (const q of list) { if (q.sameTab) { this.me = q.peer; continue; } if (q.kind === 'agent' || !this.g.set.online) continue; here.add(q.peer); let f = this.friends.get(q.peer); if (!f) { f = new Friend(this, q.peer); f.by = typeof q.by === 'string' ? q.by : null; f.no = (this.nos ||= new Map()).get(q.peer) || this.nos.size + 2; this.nos.set(q.peer, f.no); f.name = `Player ${f.no}`; this.friends.set(q.peer, f); ask = true; } if (f.pres === q.presence) continue; f.pres = q.presence; const was = f.playing; f.hear(q.presence || {}); if (f.playing && f.has && !was) f.hello = .8; this.#shared(f, q.presence || {}); }
    for (const k of [...this.friends.keys()]) if (!here.has(k)) this.#gone(k); if (ask) this.#names();
  }
  #gone(k) { const f = this.friends.get(k); if (f.greeted) this.g.ui.toast(`${f.name} left`); for (const [id, q] of this.balls) if (q.by === k) this.#burst(id); f.leave(); this.friends.delete(k); }
  async #names() { try { const ids = [...this.friends.values()].map(f => f.by).filter(Boolean); if (!ids.length || !this.user?.profiles) return; const p = await this.user.profiles(ids); for (const f of this.friends.values()) { const n = f.by && p[f.by]?.name; if (n) f.name = String(n).replace(/[^\p{L}\p{N} .'_-]/gu, '').trim().split(' ')[0].slice(0, 14) || f.name; } } catch { /* numbers will do */ } }
  setOnline(on) { this.g.set.online = on; this.g.persist(); if (!on) { for (const k of [...this.friends.keys()]) this.#gone(k); this.room?.presence({ g: null, pl: null, d: null, c: null, tag: null, b: null }).catch(() => {}); } else if (this.room) this.#peers(this.room.peers()); }

  // ---- web balls. Whoever last held one looks after it and says where it is; catch it and it is yours to look after. In the air everybody works out the
  // same flight from the same throw, so it leaves one hand and arrives in the other without waiting on the line.
  ball(b, id = null) { b.id = id || `${this.me || 'me'}-${this.bn = (this.bn || 0) + 1}-${Math.random().toString(36).slice(2, 6)}`; const q = { b, n: 1, by: this.me, was: false }; this.balls.set(b.id, q); this.soon = true; return q; }
  // your hand is on it now
  claim(b) { const q = this.balls.get(b.id); if (!q) return; if (q.by !== this.me) { q.n++; q.by = this.me; } this.soon = true; }
  #burst(id) { const q = this.balls.get(id); if (!q) return; this.balls.delete(id); this.g.letBall(q.b); this.g.bodies.remove(q.b); }
  #hearBalls(f, a) {
    const seen = new Set(); for (const e of readBalls(a)) { seen.add(e.id); let q = this.balls.get(e.id); if (q && !(newer(e.n, f.peer, q.n, q.by) || e.n === q.n && q.by === f.peer)) continue; const fresh = !q; if (!q) { if (this.balls.size > 24) continue; const b = this.g.bodies.add('web', ...e.p); b.held = e.held; q = this.ball(b, e.id); this.soon = false; } const b = q.b, taken = q.by !== f.peer; if (taken && !fresh) this.g.letBall(b); q.by = f.peer; q.n = e.n; this.g.sizeBall(b, e.r);
      if (e.held) { b.held = true; b.goal = e.p; } else if (b.goal || b.held || fresh) { const w = f.H?.root.visible ? .05 : .02; b.held = false; b.goal = null; b.sleep = false; b.rest = 0; b.pos.x = e.p[0] + e.v[0] * w; b.pos.y = e.p[1] + e.v[1] * w; b.pos.z = e.p[2] + e.v[2] * w; b.vel.x = e.v[0]; b.vel.y = e.v[1]; b.vel.z = e.v[2]; b.w = [e.v[2] * 2, 0, -e.v[0] * 2]; if (!fresh && Math.hypot(...e.v) > 4) this.g.sound.play('swish', 1, { at: { ...b.pos } }); }
      else { const D = Math.hypot(b.pos.x - e.p[0], b.pos.y - e.p[1], b.pos.z - e.p[2]), k = D > 6 ? 1 : D > .5 ? .2 : 0; ['x', 'y', 'z'].forEach((c, i) => { b.pos[c] += (e.p[i] - b.pos[c]) * k; b.vel[c] += (e.v[i] - b.vel[c]) * k; }); if (k) b.sleep = false; } }
    for (const [id, q] of this.balls) if (q.by === f.peer && !seen.has(id)) this.#burst(id);
  }
  #ballSync(dt) {
    let busy = false; for (const [id, q] of this.balls) { const b = q.b; if (!b.alive) { this.#burst(id); this.soon = true; continue; } if (q.by !== this.me) { if (b.goal) { const k = 1 - Math.exp(-dt * 16); ['x', 'y', 'z'].forEach((c, i) => { b.pos[c] += (b.goal[i] - b.pos[c]) * k; }); } continue; } const h = !!b.held || this.g.tow?.b === b; if (h !== q.was) { q.was = h; this.soon = true; } if (h || !b.sleep) busy = true; } return busy;
  }
  #ballList() { const out = [], B = b => !!b.held || this.g.tow?.b === b; for (const [id, q] of this.balls) if (q.by === this.me && out.length < 5) out.push([id, q.n, B(q.b) ? 1 : 0, r2(q.b.pos.x), r2(q.b.pos.y), r2(q.b.pos.z), r2(q.b.vel.x), r2(q.b.vel.y), r2(q.b.vel.z), r3(q.b.r)]); return out; }

  // ---- doors, windows, the clock and tag
  #shared(f, p) {
    this.#hearBalls(f, p.b);
    if (Array.isArray(p.d)) p.d.slice(0, 16).forEach(e => { if (!Array.isArray(e)) return; const [i, n, a, k] = e, h = this.hinges[i]; if (!h || !Number.isInteger(n) || n < 1 || n > 1e9 || !num(a, 2)) return; const held = h.o.held !== null; if (newer(n, f.peer, h.n, h.by) || n === h.n && f.peer === h.by) { if (held) { h.n = Math.max(h.n, n); return; } if (n !== h.n || h.a !== a) h.t = .6; h.n = n; h.by = f.peer; h.a = Math.max(0, Math.min(h.max, a)); if (k === 0 || k === 1) { h.o.locked = h.k = !!(k && h.a < .02); if (h.k && h.o.goal) h.o.goal = null; } } });
    const c = p.c; if (Array.isArray(c) && Number.isInteger(c[0]) && c[0] < 1e9 && num(c[1], 24) && c[1] >= 0 && (newer(c[0], f.peer, this.clock.n, this.clock.by || '') || c[0] === this.clock.n && f.peer === this.clock.by)) { this.clock.n = c[0]; this.clock.by = f.peer; if (!this.g.story.active && Math.abs(this.g.day.hour - c[1]) > .12) this.g.day.hour = c[1]; this.hour = this.g.day.hour; }
    const t = p.tag; if (t && Number.isInteger(t.n) && t.n < 1e9 && typeof t.it === 'string' && t.it.length < 40 && newer(t.n, f.peer, this.tagS.n, this.tagS.by || '')) this.#tagged({ n: t.n, it: t.it, by: f.peer });
  }
  #hingeSync(dt) {
    if (!this.hinges.length) this.hinges = [...this.g.doors.map(o => ({ o, max: 1.62 })), ...this.g.win.filter(w => w.sash).map(w => ({ o: w.sash, max: 1 }))].map(h => ({ ...h, n: 0, by: '', a: 0, last: 0, t: 0, k: h.o.locked }));
    let send = false; for (const h of this.hinges) { const o = h.o, mine = o.held !== null || o.goal !== null; if (mine) h.t = 0;
      if (h.t > 0) { h.t -= dt; o.goal = null; if (o.shut && h.a > .02) o.unlatch(); const v = (h.a - o.a) * Math.min(1, dt * 14); if (!o.shut) { o.a += v; o.v = 0; } if (h.a < .02 && o.a < .03) { o.a = 0; h.t = 0; } h.last = o.a; continue; }
      if (o.locked !== h.k || Math.abs(o.a - h.last) > .012 || h.last !== o.a && (o.a === 0 || o.a === h.max)) { if (h.by !== this.me) { h.n++; h.by = this.me; } h.last = h.a = o.a; h.k = o.locked; send = true; } }
    if (send) this.dirtyD = true;
  }
  #clockSync() {
    const c = this.clock, H = this.g.day.hour; if (this.g.story.active || !this.friends.size) { this.hour = H; return; } const jump = this.hour !== undefined && Math.abs(H - this.hour) > .2 && Math.abs(H - this.hour) < 23.8; this.hour = H;
    if (jump || !c.n && now() - this.t0 > 4000 && [...this.friends.keys()].every(k => k > this.me)) { c.n++; c.by = this.me; } if (c.n && c.by === this.me && (jump || now() - (c.at || 0) > 4000)) { c.at = now(); this.room.presence({ c: [c.n, r3(H % 24)] }).catch(() => {}); }
  }
  get it() { return this.tagS.it; }
  startTag() { this.#tag(this.me); } stopTag() { this.#tag(''); }
  #tag(it) { this.#tagged({ n: this.tagS.n + 1, it, by: this.me }); this.room?.presence({ tag: { n: this.tagS.n, it } }).catch(() => {}); }
  #tagged(t) { const was = this.tagS.it; this.tagS = { ...t, at: now() }; if (was === t.it) return; const g = this.g, f = this.friends.get(t.it); if (t.it === this.me && this.me) { g.ui.toast("You're it! Catch someone"); g.sound.play('pulse'); g.vr.on && [0, 1].forEach(i => g.vr.haptic(i, .9, 180)); } else if (f) g.ui.toast(`${f.name} is it. Run!`); else if (!t.it && was) g.ui.toast('Tag is over'); }

  // ---- what we send
  #pose() {
    const g = this.g, p = g.player, H = g.hero, vr = g.vr.on, P = vr && !g.set.vrBody ? g.vr.rig.position : H.root.position, q = vr && !g.set.vrBody ? g.vr.rig.quaternion : H.root.quaternion, o = { t: Math.round(now()), p: [r2(P.x), r3(P.y), r2(P.z)], q: q.toArray().map(r3), v: [r2(p.vel.x), r2(p.vel.y), r2(p.vel.z)], y: r3(p.yaw % 6.2832), s: STATES.includes(p.state) ? p.state : 'air', on: p.grounded ? 1 : 0, k: H.sn || 0, u: Math.max(0, SUITS.indexOf(H.current)), m: g.mask ? 1 : 0, l: p.lines.map(l => l.on ? [r2(l.ax ?? l.x), r2(l.ay ?? l.y), r2(l.az ?? l.z), ...l.by != null ? [1] : []] : 0) };
    if (vr) { const c = g.camera.getWorldQuaternion(this.wq ||= Q()), W = g.vr.wrists || []; o.r = { b: H.body.position.toArray().map(r3), h: c.toArray().map(r3), w: [0, 1].map(i => W[i] ? [r3(W[i].p.x - P.x), r3(W[i].p.y - P.y), r3(W[i].p.z - P.z), ...W[i].q.toArray().map(r3)] : 0) }; } return o;
  }
  update(dt) {
    const g = this.g, busy = this.#ballSync(dt); if (!this.room || !g.set.online) { this.soon = false; return; } this.#hingeSync(dt); this.#clockSync(); const F = [...this.friends.values()], p = g.player.pos;
    F.sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)); F.forEach((f, i) => { f.update(dt, i < DRAWN, f.peer === this.it); if (f.hello > 0 && (f.hello -= dt) <= 0 && !f.greeted) { f.greeted = true; g.ui.toast(`${f.name} is here`); g.sound.play('buoy'); } });
    // tag, and a palm against a palm
    if (this.it === this.me && this.me && now() - this.tagS.at > 2500) for (const f of F) if (f.has && f.playing && Math.hypot(f.pos.x - p.x, f.pos.y - p.y, f.pos.z - p.z) < 2.3) { if (f.peer === this.tagS.by && now() - this.tagS.at < 9000) continue; this.#tag(f.peer); break; }
    if ((this.fives -= dt) < 0 && g.vr.on) for (const f of F) if (f.H?.root.visible && f.d < 4) for (const [i, w] of (g.vr.wrists || []).entries()) if (w) for (const j of [0, 1]) if (f.H.hand(j, this.hv ||= V()).distanceTo(w.p) < .17) { this.fives = .8; g.vr.haptic(i, .9, 70); g.sound.play('knock', .8); }
    // twenty times a second on the move, twice when nothing happens
    const still = p.x === this.px && p.z === this.pz && p.y === this.py && !g.vr.on && !busy; if (this.soon) this.acc = 9; this.acc += dt; if (this.acc < (F.length ? still ? .5 : .05 : 1.5)) return; this.acc = 0; this.px = p.x; this.py = p.y; this.pz = p.z; const o = { g: this.#pose(), pl: g.playing ? 1 : 0 }; if (busy || this.soon || (this.bt = (this.bt || 0) + 1) % 8 === 0) o.b = this.#ballList(); this.soon = false; if (this.dirtyD) { this.dirtyD = false; o.d = this.hinges.map((h, i) => [i, h.n, r3(h.a), h.o.locked ? 1 : 0, h.by]).filter(e => e[1] > 0 && e[4] === this.me).map(e => e.slice(0, 4)); } this.room.presence(o).catch(() => {});
  }
  visit(f) { const g = this.g, c = g.city, y = c.floorBelow(f.pos.x, f.pos.y + .6, f.pos.z), s = [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [0, 0]].find(([a, b]) => { let n = 0; c.query(f.pos.x + a - .4, y + .3, f.pos.z + b - .4, f.pos.x + a + .4, y + 1.8, f.pos.z + b + .4, () => n++); return !n && Math.abs(c.floorBelow(f.pos.x + a, y + 1, f.pos.z + b) - y) < .4; }) || [0, 0]; g.leavePhone(); g.goTo([f.pos.x + s[0], y, f.pos.z + s[1]], () => {}); }
}
