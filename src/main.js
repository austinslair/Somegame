import * as THREE from 'three';
import { City, HOUSE, LOFT, WINDOW } from './city.js';
import { CityView } from './cityview.js';
import { Daylight, U, litMaterial, merge, M } from './shading.js';
import { Player } from './player.js';
import { Hero, SUITS } from './hero.js';
import { Machines } from './enemies.js';
import { Story, MISSIONS, RUNS, TALK } from './missions.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { carGeo } from './cars.js';
import { Bodies, Drape, Cord } from './bodies.js';
import { Web } from './web.js';
import { roofs } from './street.js';
import { Phone } from './phone.js';
import { Squall } from './social.js';
import { figure } from './people.js';
import { Props, LOOSE } from './props.js';
import { buildHome } from './home.js';
import { UI } from './ui.js';
import { VR } from './vr.js';

const $ = id => document.getElementById(id), KEY = 'longline.v1', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, put(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } } };
const phone = matchMedia('(pointer:coarse)').matches;

class Game {
  constructor() {
    const s = store.get(); this.set = { quality: phone ? 0 : 1, sens: 1, volume: .8, music: .5, comfort: true, smooth: false, vrAssist: .6, vrZip: 4.5, vrTilt: true, vrHand: 22, vrBody: true, vrCast: 0, vrDrones: true, dayMin: 24, vrHeight: 0, invert: false, vrScale: 1, ...s.set };
    this.save = { mission: 1, suit: 'gannet', buoys: [], runs: {}, ...s.save }; if (!this.save.story) { const m = this.save.mission; Object.assign(this.save, { story: 2, mission: 1, best: m > 8 ? 11 : m > 6 ? 8 : m > 4 ? 6 : m }); }   // a new story: start it from the top, keep the suits
    this.grime = s.save?.grime ?? .55;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !phone, powerPreference: 'high-performance' }); r.xr.enabled = true; r.info.autoReset = true;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(68, 1, .12, 9000); this.scene.add(this.camera);
    this.city = new City(); this.day = new Daylight(this.city); this.view = new CityView(this.scene, this.city, this.set.quality);
    this.player = new Player(this.city); this.bodies = new Bodies(this.city); this.day.minutes = this.set.dayMin; this.hero = new Hero(this.scene); this.foes = new Machines(this.scene, this.city); this.sound = new Sound(); this.ui = new UI(); this.ui.bake(this.city); this.inp = new Input($('view'), { onUnlock: () => { if (this.playing && !this.vr.on) this.menu('pause'); } });
    this.story = new Story(this); this.marks = []; this.used = {}; this.yaw = 0; this.pitch = .12; this.time = 0; this.heat = 0; this.sea = -4; this.playing = false; this.paused = true; this.fade = 0; this.mask = true; this.maskAt = 'on'; this.camD = 5; this.pr = Math.min(devicePixelRatio, phone ? 1.3 : 1.75); this.slow = 0; this.shake = 0; this.callT = 50;
    this.squall = new Squall(this); this.later = []; this.shots = {}; this.posts = {}; this.want = null; this.way = this.save.way || null;
    this.#props(); this.vr = new VR(this); this.phone = new Phone(this); this.#events(); this.#menus(); this.wear(this.save.suit); this.resize(); addEventListener('resize', () => this.resize()); this.#next();
    this.player.place(...this.city.roofNear(505, 600, 60, 170)); this.clock = performance.now(); r.setAnimationLoop(t => this.frame(t));
  }
  resize() { if (this.renderer.xr.isPresenting) return; this.renderer.setPixelRatio(this.pr); this.renderer.setSize(innerWidth, innerHeight, false); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  persist() { store.put({ set: this.set, save: { ...this.save, grime: this.grime } }); }

  // ---- world dressing that belongs to play: ropes, beacons, rings, harbour lights, the shop sign, Teo
  #props() {
    const S = this.scene; this.rope = Array.from({ length: 19 }, () => new Web(S)); this.cord = [new Cord(), new Cord()]; this.cut = Array.from({ length: 4 }, () => ({ d: new Drape(24), t: 9 }));   // 0-1 hands, 2 tow, 3-14 tied, 15-18 let go
    this.looseM = {}; for (const [k, [g, p]] of Object.entries(LOOSE)) { const m = new THREE.InstancedMesh(g(), litMaterial(p), 48); m.count = 0; m.frustumCulled = false; S.add(m); this.looseM[k] = m; }
    this.shot = null;
    { const dm = litMaterial([0xe9dcb8, 0x33413f, 0xd8622c, 0x7fe0d0], [0, 0, 0, 2]), dg = merge([{ g: new THREE.SphereGeometry(.34, 12, 8), m: M(0, .45, 0, 0, 0, 0, 1, .6, 1), s: 0 }, { g: new THREE.CylinderGeometry(.05, .05, .4, 6), m: M(0, .15, 0), s: 1 }, { g: new THREE.TorusGeometry(.12, .03, 5, 12), m: M(0, -.05, 0), s: 3 }, ...[0, 1, 2, 3].flatMap(k => { const x = Math.cos(k * 1.571 + .785) * .75, z = Math.sin(k * 1.571 + .785) * .75; return [{ g: new THREE.TorusGeometry(.32, .035, 5, 14), m: M(x, .55, z, Math.PI / 2), s: 2 }, { g: new THREE.BoxGeometry(.75, .05, .07), m: M(x / 2, .52, z / 2, 0, -(k * 1.571 + .785), 0), s: 1 }]; })]); this.lift = [0, 1].map(() => { const m = new THREE.Mesh(dg, dm); m.visible = false; m.frustumCulled = false; S.add(m); return m; }); }   // lift drones
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: U.uTime }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float a=pow(1.-u.y,1.7)*(.42+.12*sin(u.y*60.-t*5.));gl_FragColor=vec4(1.,.66,.2,1.)*a;}' });
    this.beams = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 150, 20, 1, true).translate(0, 75, 0), bm); m.visible = false; m.frustumCulled = false; S.add(m); return m; });
    const tg = new THREE.TorusGeometry(9, .3, 8, 48); this.ringM = [0xffc24a, 0x7fe0d0, 0x3f8f8a].map(c => { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .92 })); m.visible = false; S.add(m); return m; });
    // thirty unlit harbour lights on rooftops across the whole map
    const list = this.city.buildings.filter(b => b.h > 22 && b.h < 260), n = 30; this.buoys = Array.from({ length: n }, (_, i) => { const b = list[Math.floor((i + .37) / n * list.length + (i * 7919) % 97) % list.length], p = this.city.clearSpot(b.x, b.z); return { p: [p[0], p[1] + 1.6, p[2]], got: this.save.buoys.includes(i), i }; });
    const bg = merge([{ g: new THREE.CylinderGeometry(.16, .5, .7, 10), m: M(0, -.35, 0), s: 0 }, { g: new THREE.CylinderGeometry(.17, .17, .18, 10), m: M(0, -.1, 0), s: 1 }, { g: new THREE.SphereGeometry(.2, 12, 8), m: M(0, .28, 0), s: 2 }, { g: new THREE.TorusGeometry(.24, .02, 5, 14), m: M(0, .28, 0, Math.PI / 2), s: 1 }]);
    this.buoyM = this.buoys.map(b => { const o = new THREE.Mesh(bg, b.got ? this.bOn || (this.bOn = litMaterial([0xd8622c, 0xf2ead8, 0xffd98a], [0, 0, 2.4])) : this.bOff || (this.bOff = litMaterial([0xd8622c, 0xf2ead8, 0x7fe0d0], [0, 0, 1.2]))); o.position.set(...b.p); S.add(o); return o; }); this.bOn ||= litMaterial([0xd8622c, 0xf2ead8, 0xffd98a], [0, 0, 2.4]);
    // sign
    const c = document.createElement('canvas'); c.width = 1024; c.height = 220; const x = c.getContext('2d'); x.fillStyle = '#173c3c'; x.fillRect(0, 0, 1024, 220); x.fillStyle = '#f2ead8'; x.font = '700 118px "Saira Condensed","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.fillText("Marsh's Wash & Net", 512, 128, 940); x.fillStyle = '#ffb03a'; x.fillRect(60, 168, 904, 14); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), new THREE.MeshBasicMaterial({ map: t })); sg.position.set(2018, 12, LOFT.z1 - .35); S.add(sg);
    // windows that open: two casements each, swinging inward. Everything else is fixed glass.
    const glass = new THREE.MeshBasicMaterial({ color: 0x9fc8c8, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }), wm = litMaterial([0xe9dcb8, 0xb9a26a]), bx = (a, b, c) => new THREE.BoxGeometry(a, b, c); wm.uniforms.uIn.value = .6;
    // a small sash window: the lower half slides up behind the upper
    const sash = q => { const w = q.x1 - q.x0, h = (q.y1 - q.y0) / 2 + .03, part = (y, z, grip) => { const o = new THREE.Group(), b = [[w / 2, .035, w, .07], [w / 2, h - .035, w, .07], [.035, h / 2, .07, h], [w - .035, h / 2, .07, h], [w / 2, h / 2, .03, h]].map(([x, Y, a, c]) => ({ g: bx(a, c, .045), m: M(x, Y, 0), s: 0 })); if (grip) for (const x of [.3, w - .3]) b.push({ g: bx(.11, .025, .03), m: M(x, .05, .035), s: 1 }, { g: bx(.11, .025, .03), m: M(x, .05, -.035), s: 1 }); o.add(new THREE.Mesh(merge(b), wm)); const g = new THREE.Mesh(new THREE.PlaneGeometry(w - .1, h - .1), glass); g.position.set(w / 2, h / 2, 0); o.add(g); o.position.set(q.x0, y, q.z + z); S.add(o); return o; }; part((q.y0 + q.y1) / 2 - .03, .028); return { open: false, a: 0, sash: part(q.y0, -.028, true), y: q.y0, lift: h - .07 }; };
    this.win = this.city.windows.map(q => { if (q.sash) return sash(q); const w = (q.x1 - q.x0) / 2, wh = q.y1 - q.y0, leaf = [1, -1].map(d => { const h = new THREE.Group(); h.position.set(d > 0 ? q.x0 : q.x1, q.y0, q.z); const bars = [[w / 2, .07, w, .14], [w / 2, wh - .07, w, .14], [w / 2, wh * .36, w, .06], [w / 2, wh * .68, w, .06]].map(([x, y, a, b]) => ({ g: bx(a, b, .08), m: M(x * d, y, 0), s: 0 })); bars.push(...[.05, w / 2, w - .05].map((x, i) => ({ g: bx(i === 1 ? .05 : .1, wh, .08), m: M(x * d, wh / 2, 0), s: 0 })), { g: bx(.05, .24, .16), m: M((w - .06) * d, 1.15, 0), s: 1 }); h.add(new THREE.Mesh(merge(bars), wm)); const g = new THREE.Mesh(new THREE.PlaneGeometry(w, wh), glass); g.position.set(w / 2 * d, wh / 2, 0); h.add(g); S.add(h); return h; }); return { open: false, a: 0, leaf }; });
    const panes = [...this.city.panes, ...[[2003, 2010], [2011, WINDOW.x0], [WINDOW.x1, 2018], [2019, 2026], [2027, 2033]].map(([a, b]) => ['z', LOFT.z1 - .25, a, b, 7, 9.2])].map(([ax, p, a, b, lo, hi]) => ({ g: new THREE.PlaneGeometry(b - a, hi - lo), m: ax === 'z' ? M((a + b) / 2, (lo + hi) / 2, p) : M(p, (lo + hi) / 2, (a + b) / 2, 0, Math.PI / 2) })); S.add(new THREE.Mesh(merge(panes), glass));
    // pitched roofs on the home block, one mesh for the lot
    S.add(roofs(this.city.roofs));
    { const m = new THREE.Mesh(carGeo('suv'), litMaterial([0x2f5f66, 0x10181b, 0x0c0d0e, 0xf6ecd2, 0xa81d10, 0xa9adad], [0, 0, 0, .8, .7])); m.position.set(2415.8, .04, -112); S.add(m); }   // the family car
    { // the front door: four panels, an oval light, brass, and hinges on the left
      const d = this.city.door, w = d.x1 - d.x0 - .1, h = d.y1 - .33 - .02, o = this.doorM = new THREE.Group(), p = [{ g: bx(w, h, .05), m: M(w / 2, h / 2, 0), s: 0 }], E = (rx, ry, z, s, t) => ({ g: new THREE.CylinderGeometry(1, 1, t, 40), m: M(w / 2, 1.5, z, Math.PI / 2, 0, 0, rx, 1, ry), s }); for (const s of [-1, 1]) { p.push(E(.27, .53, s * .034, 1, .03), E(.215, .475, s * .045, 3, .03)); for (const x of [.42, w - .42]) p.push({ g: bx(.56, .56, .03), m: M(x, .45, s * .031), s: 1 }, { g: bx(.42, .42, .03), m: M(x, .45, s * .043), s: 0 }); p.push({ g: new THREE.SphereGeometry(.036, 14, 10), m: M(w - .09, .98, s * .1), s: 2 }, { g: new THREE.CylinderGeometry(.013, .013, .08, 8), m: M(w - .09, .98, s * .06, Math.PI / 2), s: 2 }, { g: bx(.07, .2, .02), m: M(w - .09, .99, s * .032), s: 2 }); } p.push({ g: bx(.3, .055, .024), m: M(w / 2, .84, .034), s: 2 }); const m = litMaterial([0x7d2f2a, 0x642320, 0xb9a26a, 0xffd9a0], [0, 0, 0, .7]); o.add(new THREE.Mesh(merge(p), m)); o.position.set(d.x0 + .05, .33, d.z); S.add(o); this.doorA = 0; }
    this.props = new Props(S, this.city.furniture); this.home = buildHome(S);
    this.maskM = new THREE.Mesh(this.hero.helmet, this.hero.mat); this.maskM.visible = false; this.maskM.frustumCulled = false; S.add(this.maskM); this.maskV = V();
    const folk = (c, o, x, y, z, a, sx, sy, inside = 1) => { const m = litMaterial(c); m.uniforms.uIn.value = inside; const f = new THREE.Mesh(figure(o), m); f.position.set(x, y, z); f.scale.set(sx, sy, sx); f.rotation.y = a; S.add(f); return f; };
    folk([0x243b5a, 0x22252b, 0xb07a52, 0x4a2418, 0x1c1a19, 0x7b3650, 0x14100e, 0x9a5348], { long: true }, 2413.9, .05, -138.45, .5, 1, .96);                 // Dalia at the counter, ferry jacket and dark red hair
    folk([0xb5552a, 0x3f4434, 0x5d3a26, 0x15110f, 0xb9b3a2, 0x2b3134, 0x0e0b0a, 0x7a4436], { bag: true, cap: true }, 2404.9, .03, -118.4, 1.4, 1.1, 1.05, 0);        // Bash with his cargo bike
    this.teo = folk([0x2f4a5c, 0x3b352c, 0xb07a56, 0xb9b6ac, 0x2a211a, 0x1d2a38, 0x14100e, 0x9a5b4c], { cap: true, coat: true }, 2009, .06, LOFT.z0 + 15.6, .5, 1.12, .98);
  }
  // things a mission puts in the world and takes away again
  dress(k, at) { if (this.set3) { this.scene.remove(this.set3); this.set3.geometry.dispose(); this.set3 = null; } if (!k) return; const cy = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), p = []; for (const [i, x] of [-2.1, 0, 2.1].entries()) p.push({ g: cy(.72, .72, 1.7), m: M(x, .95, 0, Math.PI / 2), s: 0 }, { g: cy(.8, .8, .14), m: M(x, .95, .82, Math.PI / 2), s: 1 }, { g: cy(.8, .8, .14), m: M(x, .95, -.82, Math.PI / 2), s: 1 }, { g: cy(.2, .2, 2.3, 14), m: M(x, .95, 0, Math.PI / 2), s: 3 }, { g: new THREE.BoxGeometry(1.5, .16, 2), m: M(x, .08, 0), s: 1 }, { g: new THREE.BoxGeometry(.5, .34, .5), m: M(x, 1.76, i % 2 * .2), s: 2 }, { g: new THREE.BoxGeometry(1.46, .22, .5), m: M(x, .95, 0, 0, 0, 0, 1.01), s: 2 }); this.set3 = new THREE.Mesh(merge(p), litMaterial([0x2f6b5e, 0x23292c, 0xe0a22c, 0x9aa3a3])); this.set3.position.set(at[0], at[1], at[2]); this.scene.add(this.set3); }
  quiet() { this.ui.quiet(); this.want = null; }
  setWay(p) { this.way = p; this.save.way = p; this.marks0 = null; this.persist(); }
  leavePhone() { if (!this.vr.on) this.menu(null); }
  goTo(s, f) { this.fadeTo(() => { this.player.drop?.(); this.player.stick = null; this.player.place(s[0], Math.max(0, this.city.floorBelow(s[0], s[1] + 4, s[2])) + .1, s[2]); f?.(); }); }
  goHome(t) { this.leavePhone(); this.story.stop(); this.goTo([HOUSE.door.x, 0, HOUSE.door.z], () => { this.yaw = Math.PI; if (t) this.ui.toast(t); }); }
  mark(l) { this.marks = l; this.beams.forEach((b, i) => { const m = l[i]; b.visible = !!m; if (m) b.position.set(m[0], m[1] - 1, m[2]); }); this.ui.dirty = true; }
  rings(l, i) { this.ringM.forEach((m, k) => { const a = l[i + k], n = l[i + k + 1]; m.visible = !!a; if (a) { m.position.set(...a); const f = n || l[i + k - 1]; if (f) m.lookAt(n ? f[0] : 2 * a[0] - f[0], a[1], n ? f[2] : 2 * a[2] - f[2]); } }); }
  near(p, r) { const q = this.player.pos; return Math.hypot(p[0] - q.x, (p[1] - q.y - .9) * .8, p[2] - q.z) < r + .9; }
  charge(n) { const p = this.player, f = p.charge >= 100; p.charge = Math.min(100, p.charge + n * (1 - .5 * this.grime)); if (!f && p.charge >= 100) this.ui.toast(this.vr.on ? 'Pulse ready: B button' : this.inp.touch ? 'Pulse ready' : 'Pulse ready: press Q'); }

  #events() {
    const p = this.player; this.foes.sfx = k => this.sound.play(k); this.foes.note = t => this.ui.toast(t); this.foes.onKill = () => this.charge(14);
    this.foes.hurt = (n, from, kick = 7) => { if (p.hurt(n)) { const dx = p.pos.x - from.x, dz = p.pos.z - from.z, d = Math.hypot(dx, dz) || 1; p.vel.x += dx / d * kick; p.vel.z += dz / d * kick; p.vel.y = Math.max(p.vel.y, 5); p.grounded = false; } };
    this.bodies.onHit = (b, v) => { if (this.time - (this.bh || 0) > .09) { this.bh = this.time; this.sound.play(b.kind === 'bin' || b.kind === 'barrel' ? 'clang' : 'land', v * .7); } };
    p.emit = (e, x) => {
      const s = this.sound; if (e === 'line') { s.play('line'); setTimeout(() => s.play('bite'), 90); } else if (e === 'land' || e === 'unstick') { /* landings are quiet */ } else if (e === 'stick') { s.play('grab'); if (this.vr.on) { this.vr.haptic(0, .5, 40); this.vr.haptic(1, .5, 40); } } else if (e === 'sling') { s.play('sling'); this.shake = .25; this.foes.sparks(V(p.pos.x, p.pos.y, p.pos.z), 10); if (this.vr.on) { this.vr.haptic(0, 1, 140); this.vr.haptic(1, 1, 140); } } else if (e === 'hurt') { s.play('hurt'); this.shake = .4; this.grime = Math.min(1, this.grime + .025); $('hurt').classList.add('on'); setTimeout(() => $('hurt').classList.remove('on'), 160); } else if (e === 'splash') { s.play('splash'); this.grime = Math.min(1, this.grime + .3); this.ui.toast('River water. That suit needs a wash.'); this.squall.event('splash'); } else if (e === 'down') { this.ui.title('Knocked down', 'Back to the last safe spot'); if (this.story.active) this.story.retry(); else { this.foes.clear(); this.call = null; p.place(p.safe.x, p.safe.y + .1, p.safe.z); } } else if (e === 'zipHit') { if (x?.alive) { x.hit(2, V()); this.hero.strike(); this.charge(8); } } else s.play(e);
    };
  }
  anchorFx(i, h) { this.foes.sparks(V(h.x, h.y, h.z), 4); }
  yank(e, hand = 1) { if (this.yankT > 0) return; this.yankT = .55; this.shot = { e, t: .22, hand }; this.sound.play('line'); const d = V(this.player.pos.x, this.player.pos.y + 1.2, this.player.pos.z).sub(e.pos).normalize(); e.hit(1); if (e.alive && e.mass !== 1e6) { e.vel.copy(d.multiplyScalar(e.kind === 'skimmer' ? 24 : 12)); e.stun = 1.5; } this.charge(5); }
  strike() {
    if (this.lunge || this.hitCool > 0) return; const p = this.player, o = V(p.pos.x, p.pos.y + 1.2, p.pos.z), e = this.foes.target(o, this.look(V()), 16, 1.15) || this.foes.target(o, this.look(V()), 5, 3.2); this.hero.strike(); this.hitCool = .24; if (e) { p.drop(); p.cling = null; this.lunge = { e, t: 0 }; } else this.sound.play('jump');
  }
  pulse() { const p = this.player; if (p.charge < 100) return; p.charge = 0; this.sound.play('pulse'); this.shake = .6; const o = V(p.pos.x, p.pos.y + 1, p.pos.z); for (const e of [...this.foes.list]) if (e.alive && e.pos.distanceTo(o) < 24) { e.hit(4, e.pos.clone().sub(o).normalize().multiplyScalar(2)); e.stun = 2.4; } this.foes.bolts.length = 0; this.wave = 0; if (!this.waveM) { this.waveM = new THREE.Mesh(new THREE.TorusGeometry(1, .05, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fe0d0, transparent: true })); this.scene.add(this.waveM); } this.waveM.position.copy(o); }
  look(v) { if (this.vr?.on) return this.camera.getWorldDirection(v); const c = Math.cos(this.pitch); return v.set(Math.sin(this.yaw) * c, -Math.sin(this.pitch), Math.cos(this.yaw) * c); }

  // The helmet is worn ('on'), hanging at the hip, in a hand, flying back, or sitting somewhere in the world.
  setMask(on, now = false) {
    if (on === this.mask) return; if (on && !now && (this.maskAt === 'world' || this.maskAt === 'fly') && this.maskM.position.distanceTo(this.player.pos) > 3.6) { if (this.maskAt === 'world') { this.maskAt = 'fly'; this.flyT = 0; this.flyA = this.maskM.position.clone(); this.sound.play('zip'); } return; }
    this.mask = on; this.maskAt = on ? 'on' : 'hip'; this.maskM.visible = false; this.hero.mask(on); document.body.classList.toggle('nomask', !on); document.body.classList.remove('maskdown'); $('b-mask').textContent = on ? 'Mask off' : 'Mask on'; this.sound.play(on ? 'maskOn' : 'maskOff'); this.ui.dirty = true;
  }
  holdMask() { this.maskAt = 'hand'; this.maskM.visible = false; this.hero.carry.visible = false; }
  dropMask(at, vel, yaw) { this.maskAt = 'world'; this.hero.carry.visible = false; const m = this.maskM; m.geometry = this.hero.helmet; m.position.copy(at); m.rotation.set(0, yaw, 0); this.maskV.copy(vel); this.maskRest = false; m.visible = true; document.body.classList.add('maskdown'); $('b-place').textContent = 'Pick up'; }
  placeMask() { // flat screen: set it down in front of you, or pick it back up
    const p = this.player, m = this.maskM; if (this.mask) this.setMask(false); if (this.maskAt === 'hip') { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), h = this.city.ray(p.pos.x, p.pos.y + 1.25, p.pos.z, s, 0, c, .9), d = h ? Math.max(.3, h.t - .2) : .85; this.dropMask(V(p.pos.x + s * d, p.pos.y + 1.25, p.pos.z + c * d), V(), p.yaw); }
    else if (this.maskAt === 'world' && m.position.distanceTo(p.pos) < 3.6) { this.maskAt = 'hip'; m.visible = false; this.hero.mask(false); document.body.classList.remove('maskdown'); $('b-place').textContent = 'Set down'; this.sound.play('jump'); }
  }
  #maskPhysics(dt) {
    const m = this.maskM, q = m.position, v = this.maskV; if (this.maskAt === 'fly') { this.flyT += dt / 1.1; const p = this.player.pos, k = Math.min(1, this.flyT), e = k * k * (3 - 2 * k); q.set(p.x, p.y + 1.7, p.z).sub(this.flyA).multiplyScalar(e).add(this.flyA); q.y += Math.sin(k * Math.PI) * 5; m.rotation.y += dt * 9; if (k >= 1) this.setMask(true, true); return; }
    if (this.maskAt !== 'world' || this.maskRest) return; v.y -= 13 * dt; const s = v.length(), L = s * dt; if (s > .001) { const n = v.clone().divideScalar(s), h = this.city.ray(q.x, q.y + .1, q.z, n.x, n.y, n.z, L + .16); if (h && h.t < L + .16) { if (h.ny > .5) { q.set(h.x, h.y + .055, h.z); if (Math.abs(v.y) < 1.6) { this.maskRest = true; v.set(0, 0, 0); } else { v.y *= -.28; v.x *= .5; v.z *= .5; } this.sound.play('land', Math.min(8, s)); return; } if (h.nx) v.x *= -.35; if (h.nz) v.z *= -.35; if (h.ny < 0) v.y = 0; return; } }
    q.addScaledVector(v, dt); m.rotation.y += v.x * dt * .6; if (q.y < U.uSea.value) { v.set(0, 0, 0); this.maskAt = 'fly'; this.flyT = 0; this.flyA = q.clone(); }
  }
  use(q) {
    if (q.kind === 'lift') { this.sound.play('lift'); this.fadeTo(() => { this.player.place(q.to[0], q.to[1] + .05, q.to[2]); this.used[q.id || 'lift'] = (this.used[q.id || 'lift'] || 0) + 1; }); }
    else if (q.kind === 'mask') this.setMask(true);
    else if (q.kind === 'wash') { this.sound.play('wash'); this.fadeTo(() => { this.grime = 0; this.used.wash = (this.used.wash || 0) + 1; this.ui.toast('Clean suit. Pulse charges at full speed.'); this.persist(); }, 1100); }
    else if (q.kind === 'window') { const w = this.win[q.win]; w.open = !w.open; this.city.setWindow(q.win, w.open); q.label = w.open ? 'Close the window' : 'Open the window'; this.sound.play('window'); }
    else if (q.kind === 'door') { const o = !this.city.door.open; this.city.setDoor(o); q.label = o ? 'Close the door' : 'Open the door'; this.sound.play('window'); }
    else if (q.kind === 'talk') { const l = TALK[q.who], n = Math.min(l.length - 1, Math.floor((this.save.mission - 1) / 2)); for (const [who, t] of l[n]) this.ui.say(who, t, true); }
    else if (q.kind === 'bed') { if (this.story.active) return this.ui.toast('No time to sleep during a mission.'); const o = ['dawn', 'day', 'gold', 'night'], n = o[(o.indexOf(this.day.name) + 1) % 4]; this.fadeTo(() => { this.day.set(n); this.player.hp = this.player.maxHp; this.ui.toast({ dawn: 'Early morning', day: 'Midday', gold: 'Late afternoon', night: 'Night' }[n]); }, 700); }
    else if (q.kind === 'suits') { if (this.vr.on) { const o = SUITS.filter(s => this.owns(s)), i = o.findIndex(s => s.id === this.save.suit); this.wear(o[(i + 1) % o.length].id); this.used.suits = (this.used.suits || 0) + 1; } else this.menu('suits'); }
    else if (q.kind === 'mission') this.story.begin(q.m); else if (q.kind === 'run') this.story.run(q.r);
  }
  fadeTo(f, ms = 260) { if (this.busy) return; this.busy = true; $('fade').classList.add('on'); setTimeout(() => { f(); setTimeout(() => { $('fade').classList.remove('on'); this.busy = false; }, 90); }, ms); }
  owns(s) { return s.need === 'buoys' ? this.save.buoys.length >= 15 : Math.max(this.save.mission, this.save.best || 1) > s.need || s.need === 0; }
  wear(id) { const s = SUITS.find(s => s.id === id) || SUITS[0]; this.save.suit = s.id; this.hero.suit(s); this.persist(); if (this.playing) this.ui.toast(`Wearing: ${s.name}`); }
  completed(id) { const first = id >= this.save.mission, n = first && !(this.save.best > id) && SUITS.find(s => s.need === id); if (first) { this.save.mission = id + 1; this.squall.chapter(id); (MISSIONS.find(m => m.id === id).after || []).forEach(([who, t, o], i) => this.later.push([4 + i * 7, () => this.phone.text(who, t, o)])); } if (n) this.ui.toast(`New suit on the rail at home: ${n.name}`); this.persist(); this.#next(); if (id === 10) this.ui.title('Longline', 'Somebody always has to go and look. The city is yours.'); }
  #next() { this.nextMission = MISSIONS.find(m => m.id === this.save.mission) || null; }

  // ---- frame
  frame(t) {
    const now = this.vr.on && t ? t : performance.now(), raw = Math.max(0, (now - this.clock) / 1000); this.clock = now; let dt = Math.min(.05, raw);
    if (this.vr.on) { const hz = this.renderer.xr.getSession()?.frameRate || 72; dt = Math.min(4, Math.max(1, Math.round(raw * hz))) / hz; }   // whole display frames only: no judder from timer noise
    this.#adapt(raw); this.step(dt); this.renderer.render(this.scene, this.camera);
  }
  #adapt(raw) { // hold the frame rate by trading resolution first, then detail
    if (this.vr.on && raw < .5) { this.vt = (this.vt || 1 / 72) * .97 + raw * .03; if ((this.va = (this.va || 0) + raw) > 2.5) { this.va = 0; if (this.vt > 1 / 62 && this.view.trimmed < 2) this.view.trim(this.view.trimmed + 1); } return; }
    if (this.vr.on || document.hidden || raw > .5) return; this.ft = (this.ft || 1 / 60) * .96 + raw * .04; if ((this.at = (this.at || 0) + raw) < 1.6) return; this.at = 0; const max = Math.min(devicePixelRatio, phone ? 1.3 : 1.75);
    if (this.ft > 1 / 46) { if (this.pr > .62) { this.pr = Math.max(.6, this.pr * .86); this.resize(); } else if (this.view.q > 0) this.view.quality(this.view.q - 1); } else if (this.ft < 1 / 57 && this.pr < max) { this.pr = Math.min(max, this.pr * 1.06); this.resize(); }
  }
  step(dt) {
    const p = this.player; this.time += dt; U.uTime.value = this.time; U.uSea.value += (this.sea - U.uSea.value) * Math.min(1, dt * .25); p.sea = U.uSea.value;
    this.day.update(dt); this.view.haloM.uniforms.uPx.value = this.vr.on ? 1500 : this.renderer.domElement.height * .9;
    if (!this.playing) { const a = this.time * .035 + 2.2; this.camera.position.set(270 + Math.cos(a) * 520, 190 + Math.sin(a * .7) * 40, 260 + Math.sin(a) * 620); this.camera.lookAt(300, 150, 200); if (innerWidth > 800) this.camera.setViewOffset(innerWidth, innerHeight, -innerWidth * .16, 0, innerWidth, innerHeight); this.hero.root.visible = this.hero.blob.visible = false; this.view.update(this.camera.position, dt); return; }
    const [lx, ly] = this.inp.poll(dt); if (this.inp.take('pause')) { if (this.paused) this.menu(null); else this.menu('pause'); } if (this.inp.take('map')) this.menu(this.open === 'map' ? null : 'map'); if (this.inp.take('phone')) this.menu(this.open === 'phone' ? null : 'phone'); this.phone.update(dt, this.open === 'phone' || !!this.phone.hand); this.squall.tick(dt); if (this.later.length) this.later = this.later.filter(q => (q[0] -= dt) > 0 || void q[1]()); this.#torch();
    if (!this.paused || this.vr.on) this.#play(this.slow > 0 ? (this.slow -= dt, dt * .35) : dt, lx, ly, dt); else this.inp.flush();
    this.sound.heat = this.heat || (this.foes.alive ? .7 : 0); this.sound.update(this.paused ? 0 : p.speed, !p.grounded, this.paused ? 0 : Math.max(...p.lines.map(l => l.on ? (l.tension || 0) : 0))); this.view.update(this.vr.on ? p.pos : this.camera.position, dt);
  }
  // the phone's lamp: a real light just ahead of whichever way it, or you, are pointing
  #torch() { const v = this.view, f = this.phone; if (!f.torch || !this.playing) { v.torch = null; return; } const d = this.tv ||= V(), o = this.to ||= V(); if (f.hand) { f.mesh.getWorldPosition(o); d.set(0, 0, -1).applyQuaternion(f.mesh.getWorldQuaternion(this.tq ||= new THREE.Quaternion())); } else { const p = this.player.pos; o.set(p.x, p.y + 1, p.z); d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); } const h = this.city.ray(o.x, o.y, o.z, d.x, d.y, d.z, 3.2), t = Math.max(.3, (h ? h.t : 3.2) - .9); v.torch = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, 1.5]; }
  #play(dt, lx, ly, real) {
    const p = this.player, I = this.inp, D = I.down; this.hitCool -= dt; this.yankT -= dt;
    this.yaw -= lx; this.pitch = Math.max(-1.25, Math.min(1.35, this.pitch + (this.set.invert ? -ly : ly)));
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)], i = { mx: -f[0] * I.y - f[1] * I.x, mz: -f[1] * I.y + f[0] * I.x, jump: I.take('jump'), glide: D.jump, dive: D.dive, use: I.take('use'), dodge: I.take('dodge'), pulse: I.take('pulse'), haul: null, look3: this.look(V()), sx: I.x, sy: -I.y, runOff: false };
    I.useHeld = D.use; if (this.vr.on) { this.vr.update(dt, Object.assign(I, { mx: 0, mz: 0, jump: false, glide: false, dive: false, use: false, dodge: false, pulse: false })); Object.assign(i, { mx: I.mx, mz: I.mz, jump: I.jump, glide: I.glide, dive: I.dive, use: I.use, dodge: I.dodge, pulse: I.pulse, haul: I.haul, look3: I.look3, up3: I.up3, sx: I.sx, sy: I.sy, runOff: I.runOff, hands: I.hands, climb: I.climb, press: I.press, slide: I.slide, flip: I.flip, look: I.look, assist: I.assist, arm: I.arm }); }
    else this.#lines(dt, i, D.swing);
    if (this.busy) i.mx = i.mz = 0; if (i.jump && p.swinging && !p.grounded && !p.stick && !p.wallNear(i)) { p.release(0); p.release(1); I.down.swing = false; i.jump = false; }
    if (i.dodge && p.dodge <= 0) { const m = Math.hypot(i.mx, i.mz), a = m > .1 ? [i.mx / m, i.mz / m] : [-f[0], -f[1]]; p.drop(); p.cling = null; p.dodge = .5; p.vel.x = a[0] * 25; p.vel.z = a[1] * 25; if (!p.grounded) p.vel.y = Math.max(p.vel.y, 2); this.sound.play('jump'); if (this.foes.bolts.some(b => b.p.distanceTo(V(p.pos.x, p.pos.y + 1, p.pos.z)) < 6) || this.foes.list.some(e => e.alive && (e.lunge > 0 || e.wind > 0 && e.wind < .3) && e.pos.distanceTo(p.pos) < 9)) { this.slow = .55; this.charge(10); this.ui.toast('Clean dodge'); } }
    if (i.pulse) this.pulse(); if (I.take('mask')) this.setMask(!this.mask); if (I.take('place')) this.placeMask(); this.#maskPhysics(dt); this.props.update(p.pos); this.home.userData.see(p.pos);
    if (I.take('strike')) { if (this.tow) this.throwTow(); else this.strike(); } if (I.take('yank')) this.toggleTow(); if (I.take('tie') && !this.vr.on) this.tieUp();
    if (this.lunge) { const L = this.lunge, d = L.e.pos.clone().sub(V(p.pos.x, p.pos.y + 1, p.pos.z)), n = d.length(); L.t += dt; if (!L.e.alive || L.t > .5) this.lunge = null; else if (n < L.e.r + 1.5) { this.combo = this.time - (this.comboT || 0) < 1.6 ? (this.combo || 0) + 1 : 1; this.comboT = this.time; const big = this.combo % 4 === 0; d.normalize(); L.e.hit(big ? 3 : 1, d); this.charge(big ? 12 : 7); this.shake = big ? .35 : .14; if (big) this.slow = .16; p.vel.x = -d.x * 2; p.vel.z = -d.z * 2; p.vel.y = p.grounded ? 0 : 5; this.lunge = null; } else { d.multiplyScalar(1 / n); const s = Math.min(46, n / .11); p.vel.x = d.x * s; p.vel.y = d.y * s; p.vel.z = d.z * s; p.grounded = false; p.dodge = Math.max(p.dodge, .3); } }
    p.update(dt, i); this.#tethers(dt); this.grime = Math.min(1, this.grime + dt * (.0009 + p.speed * .00004)); this.hero.mat.uniforms.uGrime.value = this.grime * .95; if (p.speed > 20) this.charge(dt * 1.6);
    // what is in reach?
    let best = null, bd = 3.1; const see = (q, x, y, z, r = 0) => { const d = Math.hypot(x - p.pos.x, z - p.pos.z) - r; if (Math.abs(y - p.pos.y) < 2.6 && d < bd) { bd = d; best = q; } };
    for (const q of this.city.points) see(q, q.x, q.y, q.z);
    if (!this.story.active) { const m = this.nextMission, l = []; if (m) { l.push(m.start); see({ kind: 'mission', label: `Start mission: ${m.name}`, m }, ...m.start, 3); } if (this.way) { if (Math.hypot(this.way[0] - p.pos.x, this.way[2] - p.pos.z) < 9) { this.setWay(null); this.ui.toast('You have reached your pin'); } else l.unshift(this.way); } if (this.call) l.push(this.call); if (this.save.mission > 1) for (const r of RUNS) { if (Math.hypot(r.start[0] - p.pos.x, r.start[2] - p.pos.z) < 500 || !m) l.push(r.start); see({ kind: 'run', label: `Line run: ${r.name}`, r }, ...r.start, 2); } if (l.length !== this.marks.length || l.some((q, i) => q !== this.marks[i])) this.mark(l); this.#calls(dt); }
    if (this.maskAt === 'world' && this.maskRest && !this.vr.on) see({ kind: 'mask', label: 'Put your mask on' }, this.maskM.position.x, this.maskM.position.y - .6, this.maskM.position.z, -.9);
    if (best) { this.ui.prompt(best.label); if (i.use) this.use(best); } else if (i.use && this.ui.cur) this.ui.skip();
    if (p.speed > 41) this.squall.event('fast'); if (p.grounded && p.pos.y > 400) this.squall.event('high');
    this.story.update(dt); this.foes.update(dt, { x: p.pos.x, y: p.pos.y, z: p.pos.z, vx: p.vel.x, vy: p.vel.y, vz: p.vel.z }, this.time);
    for (const b of this.buoys) { const o = this.buoyM[b.i]; o.rotation.y = this.time; o.position.y = b.p[1] + Math.sin(this.time * 1.6 + b.i) * .12; if (!b.got && this.near(b.p, 2.4)) { b.got = true; this.save.buoys.push(b.i); o.material = this.bOn; this.sound.play('buoy'); this.squall.event('light'); this.ui.toast(this.save.buoys.length === 15 ? 'Fifteen lights: Storm Glass suit unlocked' : `Harbour light ${this.save.buoys.length} of 30`); this.persist(); } }
    this.doorA += ((this.city.door.open ? 1.62 : 0) - this.doorA) * Math.min(1, dt * 5); this.doorM.rotation.y = this.doorA;
    for (const w of this.win) { if (w.sash) { w.a += ((w.open ? 1 : 0) - w.a) * Math.min(1, dt * 6); w.sash.position.y = w.y + w.a * w.lift; continue; } w.a += ((w.open ? 1.75 : 0) - w.a) * Math.min(1, dt * 7); w.leaf[0].rotation.y = w.a; w.leaf[1].rotation.y = -w.a; }
    if (this.waveM) { this.wave += dt * 2.4; this.waveM.visible = this.wave < 1; this.waveM.scale.setScalar(1 + this.wave * 24); this.waveM.material.opacity = 1 - this.wave; }
    this.hero.update(dt, p, this.city, this.time, this.yaw); if (this.vr.on) { this.hero.blob.visible = false; this.vr.after(dt); } else this.#camera(real); this.hero.root.updateMatrixWorld(true); this.#ropes(dt); this.ui.update(real, this); this.#overlay();
  }
  // hold Swing and Gannet keeps casting; let go to fly
  #lines(dt, i, held) {
    const p = this.player, I = this.inp; this.castT = (this.castT || 0) - dt;
    // Slingshot: hold to plant two lines and lean back, let go to launch where you look
    if (this.slg) { const S = this.slg, d = this.look(V()); S.c = Math.min(1, S.c + dt / 1.15); i.mx = i.mz = 0; i.jump = false; if (!p.grounded) { this.slg = null; p.drop(); return; } if (I.down.sling) { const h = Math.hypot(d.x, d.z) || 1, b = 1.9 * (1 - S.c); p.vel.x = -d.x / h * b; p.vel.z = -d.z / h * b; p.yaw = Math.atan2(d.x, d.z); this.ui.prompt(S.c < 1 ? 'Slingshot: hold to stretch' : 'Slingshot: let go!', S.c); } else { this.slg = null; if (S.c > .12) p.sling({ x: d.x, y: Math.min(.93, Math.max(0, d.y) * .8 + .46), z: d.z }, S.c); else p.drop(); } I.take('sling'); return; }
    if (I.take('sling') && p.grounded && !p.zip && !this.lunge) { p.drop(); for (const k of [0, 1]) { const a = this.yaw + (k ? -.62 : .62), o = { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z }, h = p.aim(o, { x: Math.sin(a) * .86, y: .5, z: Math.cos(a) * .86 }, .6, 90, true); if (h) { p.attach(k, h); p.lines[k].drone = !!h.drone; this.anchorFx(k, h); } } this.slg = { c: 0 }; return; }
    const on = p.swinging;
    if (p.stick && held) p.leave(p.stick.x * 5, 4, p.stick.z * 5);
    if (held && !on && this.castT < 0 && !p.zip && !this.lunge) { const m = Math.hypot(i.mx, i.mz), d = m > .3 ? [i.mx / m, i.mz / m] : [Math.sin(this.yaw), Math.cos(this.yaw)], h = p.findAnchor(...d); this.castT = .12; if (h) { p.side ^= 1; p.attach(p.side, h); p.lines[p.side].drone = false; this.anchorFx(p.side, h); this.noA = 0; } else if ((this.noA = (this.noA || 0) + 1) === 5) this.ui.toast('Nothing to hook here. Dive, glide or find taller buildings.'); }
    if (!held && on) { p.release(0); p.release(1); }
    if (held && on) { const l = p.lines[0].on ? p.lines[0] : p.lines[1], dx = p.pos.x - l.x, dz = p.pos.z - l.z, dy = l.y - p.pos.y; if (l.t > .55 && dx * p.vel.x + dz * p.vel.z > 0 && p.vel.y > 1 && Math.hypot(dx, dz) > dy * .95) { p.release(0); p.release(1); this.castT = .3; } 
      if (p.grounded && l.loose) { this.runT = Math.hypot(i.mx, i.mz) > .3 ? (this.runT || 0) + dt : 0; if (this.runT > .45) { this.runT = 0; p.liftOff(); } } }   // standing still: the line just hangs there
    // zip aim
    const o = this.camera.position, d = this.look(V()); this.aim = this.foes.target(V(p.pos.x, p.pos.y + 1.3, p.pos.z), d, 60, .13); this.aimH = null; if (!this.aim) { const s = this.camD + .4, h = this.city.ray(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s, d.x, d.y, d.z, 140); if (h && h.t > 5) this.aimH = h; }
    if (I.take('zip') && !p.zip) { if (this.aim) p.startZip({ ...this.aim.pos }, this.aim); else if (this.aimH) p.startZip(this.aimH); this.zipHand = 1; }
  }
  #calls(dt) {
    const p = this.player; if (this.call) { if (!this.call.on) { if (Math.hypot(this.call[0] - p.pos.x, this.call[2] - p.pos.z) < 110) { this.call.on = true; this.foes.add('skimmer', this.call[0], 12, this.call[2]); this.foes.add('skimmer', this.call[0] + 6, 14, this.call[2]); this.foes.add('hauler', this.call[0], 0, this.call[2] + 5); } } else if (!this.foes.alive) { this.call = null; this.callT = 70; this.save.calls = (this.save.calls || 0) + 1; this.ui.toast(`Street cleared. ${this.save.calls} calls answered`); this.squall.event('call'); this.sound.play('done'); this.persist(); } return; }
    if (this.save.mission < 3 || (this.callT -= dt) > 0) return; const a = Math.random() * 6.28, r = 200 + Math.random() * 160, x = Math.round((p.pos.x + Math.cos(a) * r) / 180) * 180, z = p.pos.z + Math.sin(a) * r; this.callT = 20; if (this.city.floorBelow(x, 900, z) === 0 && this.city.cell(Math.floor((x + 5) / 180), Math.floor(z / 90)) === 1) { this.call = [x, 0, z]; this.ui.say('Priya Okonkwo', 'Machines loose on the street near you. Marked it.'); }
  }
  #camera(dt) {
    const p = this.player, c = this.camera, s = p.speed; if ((this.inp.touch || this.inp.pad.swing !== undefined) && this.inp.lookT > .9 && Math.hypot(p.vel.x, p.vel.z) > 6) { let d = Math.atan2(p.vel.x, p.vel.z) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.4) this.yaw += d * Math.min(1, dt * 1.5); this.pitch += (.1 - this.pitch) * dt * .7; }
    const v = this.look(V()), h = p.stick ? V(p.pos.x + p.stick.x * 1.5, p.pos.y + p.stick.y * 1.5 + .3, p.pos.z + p.stick.z * 1.5) : V(p.pos.x, p.pos.y + 1.55, p.pos.z); this.ch = (this.ch || h.clone()); if (this.ch.distanceTo(h) > 12) this.ch.copy(h); this.ch.lerp(h, 1 - Math.exp(-dt * (16 + s * .7)));
    const r = V(-v.z, 0, v.x).normalize(), want = 4.6 + Math.min(2.8, s * .055), up = innerHeight > innerWidth ? .5 : .35; const T = this.ch.clone().addScaledVector(r, innerHeight > innerWidth ? .2 : .62); T.y += up; const hit = this.city.ray(T.x, T.y, T.z, -v.x, -v.y, -v.z, want + .4); const L = hit ? Math.max(.7, hit.t - .35) : want; this.camD += (L - this.camD) * (L < this.camD ? 1 : Math.min(1, dt * 4));
    c.position.copy(T).addScaledVector(v, -this.camD); this.shake = Math.max(0, this.shake - dt * 1.6); if (this.shake) { c.position.x += (Math.random() - .5) * this.shake * .3; c.position.y += (Math.random() - .5) * this.shake * .3; } if (c.position.y < U.uSea.value + .4) c.position.y = U.uSea.value + .4;
    c.lookAt(c.position.x + v.x, c.position.y + v.y, c.position.z + v.z); const fov = (innerHeight > innerWidth ? 78 : 66) + Math.min(18, s * .32); if (Math.abs(c.fov - fov) > .1) { c.fov += (fov - c.fov) * Math.min(1, dt * 4); c.updateProjectionMatrix(); } this.hero.root.visible = this.camD > 1.1;
  }
  #ropes(dt) {
    const p = this.player, A = V(), hand = i => { if (this.vr.on) { const h = this.vr.hands.find(h => h.side === i); if (h) return h.muzzle ? A.copy(h.muzzle) : h.gl.localToWorld(A.set(0, .0315, .073)); } return this.hero.hand(i, A); };
    for (let i = 0; i < 2; i++) {
      const l = p.lines[i], C = this.cord[i], R = this.rope[i];
      if (!l.on) { if (l.age > .12 && l.last) { const c = this.cut.reduce((a, b) => b.t > a.t ? b : a); c.d.from(l.last, p.vel, 1 / 72); c.len = 0; l.last.forEach((q, k) => { if (k) c.len += Math.hypot(q.x - l.last[k - 1].x, q.y - l.last[k - 1].y, q.z - l.last[k - 1].z); }); c.len *= .985; c.end = V().copy(l.last[l.last.length - 1]); c.n = l.drone || l.wasBody ? null : l.n; c.t = 0; } l.last = null; l.age = 0; R.visible = this.lift[i].visible = false; continue; }
      const a = hand(i).clone(), P = l.pts || [], e = P.length ? P[P.length - 1] : l, far = Math.hypot(l.x - a.x, l.y - a.y, l.z - a.z); if (!l.age) C.start(l.x - a.x, l.y - a.y, l.z - a.z, Math.min(.5, .12 + far * .008)); l.age = (l.age || 0) + dt; l.wasBody = !!l.body;
      // out it goes: quick at first, slowing as it lands
      const k = Math.min(1, l.age * 210 / Math.max(18, far) + .1), end = V(e.x, e.y, e.z).lerp(a, 1 - k), full = end.distanceTo(a) || .01, still = l.loose || p.grounded && !p.sl && !l.body, len = k < 1 ? full : still ? full * 1.02 + .1 : !l.vr && l.age > .35 ? full : Math.max(full, Math.min(l.len, full * 1.5)), h = this.vr.on && this.inp.hands?.[i];
      const N = C.step(a, end, { dt, len, soft: k < 1, load: l.vr ? Math.max(0, l.tension || 0) / 45 : l.age > .35 ? .35 + p.speed / 90 : 0, vel: p.vel, hand: h ? { x: h.vx, y: h.vy, z: h.vz } : null, floor: p.grounded ? p.pos.y + .03 : -1e9 }), pts = l.last = k < 1 || !P.length ? N.map(q => ({ ...q })) : [...N.map(q => ({ ...q })), ...[...P].reverse().slice(1), { x: l.x, y: l.y, z: l.z }], land = Math.min(1, Math.max(0, l.age - far / 210) / .09);
      this.#web(R, pts, 1 / Math.sqrt(1 + (l.stretch || 0) * 5), { loose: Math.max(0, 1 - l.age * 2.2) + (len > full * 1.01 ? .45 : .06), spray: k < 1 || l.drone || l.body ? 0 : land, n: l.n });
      this.lift[i].visible = !!l.drone; if (l.drone) { this.lift[i].position.set(l.x, l.y - Math.min(.5, (l.tension || 0) * .008), l.z); this.lift[i].rotation.y = this.time * .5; }
    }
    // a line you have let go stays on the wall, falls away and thins out to nothing
    this.cut.forEach((c, i) => { const R = this.rope[15 + i]; if ((c.t += dt) > 1.6) { R.visible = false; return; } this.#web(R, c.d.step(null, c.end, c.len, dt, c.t > .1 && this.view.q > 0 ? this.city : null), Math.min(1, (1.6 - c.t) / .9), { loose: .5 + c.t * .5, spray: c.n ? 1 : 0, n: c.n }); });
    const r = this.rope[2]; r.visible = false; const line = (a, b) => { const n = 8, q = []; for (let i = 0; i <= n; i++) { const f = i / n; q.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f - .25 * f * (1 - f), z: a.z + (b.z - a.z) * f }); } this.#web(r, q); };
    if (p.zip) line(hand(this.zipHand || 1), V(p.zip.x, p.zip.y + (p.zip.top ? 0 : 1), p.zip.z)); else if (this.tow) line(hand(1), this.tow.b.pos); else if (this.tieA) line(hand(1), this.bodies.end(this.tieA)); else if (this.shot) { if ((this.shot.t -= dt) < 0) this.shot = null; else line(hand(this.shot.hand), this.shot.e.pos); }
    const C = this.bodies.cables; for (let i = 0; i < 12; i++) { const m = this.rope[3 + i], c = C[i]; m.visible = !!c; if (!c) continue; const a = this.bodies.end(c.a), b = this.bodies.end(c.b), d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), ride = p.wire === c, sag = c.sag || Math.sqrt(Math.max(0, c.len - d) * d * .375), q = []; const L = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1, u = ride ? ((p.pos.x - a.x) * (b.x - a.x) + (p.pos.z - a.z) * (b.z - a.z)) / L : -1; for (let k = 0; k <= 18; k++) { const f = k / 18; q.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f - sag * 4 * f * (1 - f) - (ride ? .06 * Math.max(0, 1 - Math.abs(f - u) * 9) : 0), z: a.z + (b.z - a.z) * f }); } this.#web(m, q); }
  }
  #web(m, pts, thin = 1, o = {}) { const vr = this.vr.on; m.draw(pts, (vr ? .0042 : .011) * thin, { loose: .1, ...o, spray: (o.spray || 0) * (vr ? .26 : .42) }); }
  // ---- hooking, holding, throwing and tying
  hookOn(e, i, off) { // VR: put a line on a thing or a machine
    const p = this.player, q = { x: e.pos.x, y: e.pos.y, z: e.pos.z, ny: 0, top: 0 }; if (e.mass >= 1e6) { this.yank(e, i); p.cast(i, q, off); p.lines[i].track = e; p.lines[i].wall = false; return; } p.cast(i, { ...q, body: e }, off); p.lines[i].track = e; if (e.stun !== undefined) e.stun = .6; if (e.sleep) e.sleep = false;
  }
  #tethers(dt) {
    const p = this.player, B = this.bodies, I = this.inp; p.cables = B.cables;
    for (let i = 0; i < 2; i++) { const l = p.lines[i], e = l.track; if (!l.on) { l.track = null; continue; } if (!e) continue; if (!e.alive) { l.on = l.vr = false; l.track = l.body = null; continue; } l.x = l.ax = e.pos.x; l.y = l.ay = e.pos.y; l.z = l.az = e.pos.z; if (!l.body) continue; const h = I.hands?.[i]; if (!h) continue; if ((h.vx * (l.x - p.pos.x) + h.vy * (l.y - p.pos.y) + h.vz * (l.z - p.pos.z)) < -4) l.len = Math.max(1.1, l.len - 9 * dt); if (I.haul?.[i]) l.len = Math.max(.9, l.len - I.haul[i] * 1.6); l.tension = B.tug(e, { x: p.pos.x + h.x, y: p.pos.y + h.y, z: p.pos.z + h.z, vx: h.vx + p.vel.x * .2, vy: h.vy, vz: h.vz + p.vel.z * .2 }, l.len, dt, this.set.vrZip / 4.5) * .12; if (e.stun !== undefined) e.stun = Math.max(e.stun, .15); }
    if (this.tow) { const T = this.tow, b = T.b; T.t += dt; if (!b.alive || T.t > (b.stun !== undefined ? 6 : 1e9)) { this.tow = null; return; } const d = this.look(V()), g = V(p.pos.x, p.pos.y + 1.5, p.pos.z).addScaledVector(d, 3.4 + (b.r || 1)), k = Math.min(1, dt * 9 * Math.min(1, 30 / (b.m || 20))); g.y = Math.max(g.y, p.pos.y + (b.r || 1) + .1); b.sleep = false; for (const a of ['x', 'y', 'z']) b.vel[a] += (Math.max(-34, Math.min(34, (g[a] - b.pos[a]) * 7)) + p.vel[a] - b.vel[a]) * k; if (b.r && !b.kind.includes('m')) b.vel.y += 14 * dt; if (b.stun !== undefined) b.stun = .25; }
    B.update(dt, p, this.foes.list); const M = this.lm ||= new THREE.Matrix4(), Q = this.lq ||= new THREE.Quaternion(), W = this.lv ||= V(), O = this.lo ||= V(1, 1, 1), n = {}; for (const b of B.near) { if (!b.alive || !this.looseM[b.kind]) continue; const i = n[b.kind] || 0; if (i >= 48) continue; n[b.kind] = i + 1; this.looseM[b.kind].setMatrixAt(i, M.compose(W.copy(b.pos), Q.set(...b.q), O)); } for (const [k, m] of Object.entries(this.looseM)) { m.count = n[k] || 0; m.instanceMatrix.needsUpdate = true; }
  }
  #grab() { const p = this.player, o = V(p.pos.x, p.pos.y + 1.3, p.pos.z), d = this.look(V()); return this.foes.target(o, d, 48, .3) || this.bodies.target(o, d, 32, .2); }
  toggleTow() { if (this.tow) { this.tow = null; this.sound.play('release'); return; } const e = this.#grab(); if (!e) return this.ui.toast('Nothing to grab. Aim at a crate, barrel, bin or machine.'); if (e.mass >= 1e6) return this.yank(e); this.tow = { b: e, t: 0 }; this.sound.play('line'); if (!this.taught) { this.taught = true; this.ui.toast(this.inp.touch ? 'Got it. Strike throws it, Tie ties it down.' : 'Got it. Click to throw, T to tie it down, F to let go.'); } }
  throwTow() { const b = this.tow.b, d = this.look(V()), s = Math.min(36, 30 * Math.sqrt(24 / (b.m || 24)) + 8); b.vel.x = d.x * s + this.player.vel.x * .5; b.vel.y = d.y * s + 3.5; b.vel.z = d.z * s + this.player.vel.z * .5; if (b.stun !== undefined) { b.stun = 1.6; b.hit?.(1); } this.tow = null; this.hero.strike(); this.sound.play('sling'); this.shake = .15; }
  tieUp() { // flat screen: two presses join two points; if you are holding something, one press ties it where you aim
    const e = this.#grab(), P = this.aimH, end = e && e !== this.tow?.b && !(e.mass >= 1e6) ? { b: e } : P ? { x: P.x, y: P.y, z: P.z } : null; if (!end) return this.ui.toast('Aim at a wall, roof or object to tie the line.'); const from = this.tow ? { b: this.tow.b } : this.tieA;
    if (!from) { this.tieA = end; this.sound.play('bite'); this.ui.toast('One end tied. Aim somewhere else and tie again.'); return; } this.tieBetween(from, end); this.tieA = null; this.tow = null;
  }
  tieBetween(a, b) { const A = this.bodies.end(a), B = this.bodies.end(b); if (Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z) > 160) { this.ui.toast('Too far for one line.'); return; } this.bodies.tie(a, b); this.sound.play('bite'); this.sound.play('line'); this.ui.toast(a.b || b.b ? 'Tied' : 'Line strung. You can walk it, slide down it or climb it.'); }
  #overlay() {
    if (this.vr.on) return; const c = this.camera, m = this.marks, W = innerWidth, H = innerHeight, p = this.player.pos; let k = null, kd = 1e9; for (const q of m) { const d = q === this.way ? -1 : Math.hypot(q[0] - p.x, q[2] - p.z); if (d < kd) { kd = d; k = q; } } const e = $('way'); e.classList.toggle('on', !!k);
    if (k) { c.updateMatrixWorld(); const v = V(k[0], k[1] + 3, k[2]).project(c); let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1; const n = Math.max(Math.abs(x), .001); x = x / n * .9; } x = Math.max(-.84, Math.min(.84, x)); y = Math.max(-.55, Math.min(.68, y)); e.style.transform = `translate(${(x * .5 + .5) * W}px,${(-y * .5 + .5) * H}px)`; $('dist').textContent = `${Math.round(Math.hypot(k[0] - p.x, k[1] - p.y, k[2] - p.z))} m`; }
    const R = $('ret'); R.className = this.aim ? 'foe' : this.bodies.target(V(p.x, p.y + 1.3, p.z), this.look(V()), 32, .2) ? 'thing' : this.aimH ? 'ok' : ''; if ((this.mt = (this.mt || 0) - 1) < 0) { this.mt = 2; this.ui.mini(this); $('spd').textContent = `${Math.round(this.player.speed * 2.237)} mph   ${this.day.clock}`; }
    if (this.ui.wantHint === 'swing' && !this.hinted) { this.hinted = true; this.ui.toast(this.inp.touch ? 'Hold Swing to cast. Let go on the way up.' : 'Hold Shift or right mouse to swing. Let go on the way up.'); }
  }

  // ---- menus
  menu(name) {
    this.open = name; for (const id of ['home', 'pause', 'suits', 'map', 'help', 'settings', 'phone']) $(id).classList.toggle('on', id === name); this.paused = !!name; this.inp.enabled = !name; document.body.classList.toggle('playing', this.playing && !name); if (name && document.exitPointerLock) { this.inp.locked = false; document.exitPointerLock(); }
    this.inp.down = {}; if (name === 'settings') this.syncSet?.(); if (name === 'suits') this.#suits(); if (name === 'map') this.ui.big(this); if (name === 'phone') this.phone.open('home'); if (name === 'pause') { $('pm').textContent = this.story.active ? this.story.m.name : this.nextMission ? `Next mission: ${this.nextMission.name}` : 'Story complete'; $('quitm').hidden = $('retry').hidden = !this.story.active; } this.persist();
  }
  play(fresh) {
    this.sound.vol = this.set.volume; this.sound.music = this.set.music; this.sound.start(); this.playing = true; this.camera.clearViewOffset(); this.hero.root.visible = true; if (fresh) { if (this.story.active) this.story.stop(); this.save = { ...this.save, best: Math.max(this.save.best || 1, this.save.mission), mission: 1, runs: {}, ph: undefined, trust: undefined, way: null }; this.way = null; this.later = []; this.grime = .55; this.#next(); } this.menu(null); this.setMask(true, true); if (this.started && !fresh) return; this.started = true;
    if (this.save.mission === 1) this.story.begin(MISSIONS[0]); else { this.day.set('gold'); this.player.place(HOUSE.door.x, .05, HOUSE.door.z); this.yaw = Math.PI; this.ui.title('Welcome back', this.nextMission ? `Next: ${this.nextMission.name}` : 'The city is yours'); }
    if (this.save.mission === 1) { this.yaw = Math.PI; this.player.yaw = Math.PI; }
  }
  async #menus() {
    const on = (id, f) => $(id).addEventListener('click', f); on('go', () => this.play(false)); on('fresh', () => this.play(true)); $('fresh').hidden = this.save.mission === 1; $('go').textContent = this.save.mission === 1 ? 'Play' : 'Continue';
    on('resume', () => this.menu(null)); on('retry', () => { this.menu(null); this.story.retry(); }); on('quitm', () => { this.story.stop(); this.menu(null); }); on('homeward', () => { this.story.stop(); this.player.place(HOUSE.door.x, .05, HOUSE.door.z); this.menu(null); });
    on('tomap', () => this.menu('map')); for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => { this.back = this.open || (this.playing ? 'pause' : 'home'); this.menu(b.dataset.open); }); for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { if (this.open === 'suits') { this.used.suits = (this.used.suits || 0) + 1; this.menu(null); } else if (this.open === 'map' || this.open === 'phone') this.menu(null); else this.menu(this.playing ? 'pause' : 'home'); });
    on('b-mask', () => this.setMask(!this.mask)); on('b-place', () => this.placeMask()); on('b-pause', () => this.menu('pause')); on('b-phone', () => this.menu('phone')); $('ph').append(this.phone.c); { const c = this.phone.c, at = (f, e) => { const q = c.getBoundingClientRect(); this.phone[f]((e.clientX - q.left) / q.width, (e.clientY - q.top) / q.height); }; c.addEventListener('pointerdown', e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { /* pen lifted already */ } at('down', e); }); c.addEventListener('pointermove', e => { if (this.phone.f) at('drag', e); }); for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, () => this.phone.up()); c.addEventListener('wheel', e => { e.preventDefault(); this.phone.wheel(e.deltaY * .6); }, { passive: false }); } on('mini', () => this.menu('map')); on('say', () => this.ui.skip());
    const S = this.set, sync = [], bind = (id, k, f) => { const e = $(id), put = () => { if (e.type === 'checkbox') e.checked = S[k]; else e.value = S[k]; }; put(); sync.push(put); e.addEventListener('input', () => { S[k] = e.type === 'checkbox' ? e.checked : +e.value; f?.(S[k]); this.persist(); }); };
    bind('s-q', 'quality', q => this.view.quality(q)); bind('s-sens', 'sens', v => { this.inp.sens = v; }); bind('s-vol', 'volume', v => { this.sound.vol = v; }); bind('s-mus', 'music', v => { this.sound.music = v; }); bind('s-inv', 'invert'); bind('s-com', 'comfort'); bind('s-smo', 'smooth'); bind('s-day', 'dayMin', v => { this.day.minutes = v; }); bind('s-vr', 'vrScale'); bind('s-ht', 'vrHeight'); bind('s-as', 'vrAssist'); bind('s-zip', 'vrZip'); bind('s-tilt', 'vrTilt'); bind('s-hand', 'vrHand'); bind('s-body', 'vrBody'); bind('s-cb', 'vrCast'); bind('s-dr', 'vrDrones'); this.inp.sens = S.sens; this.syncSet = () => sync.forEach(f => f()); this.sound.mood = S.mood || 0; addEventListener('pagehide', () => this.persist()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist(); });
    const ok = await this.vr.supported(); for (const id of ['vr1', 'vr2']) { const b = $(id); b.disabled = !ok; b.textContent = ok ? 'Enter VR' : 'VR needs a headset browser'; b.addEventListener('click', async () => { try { const go = this.vr.enter(); if (!this.playing) this.play(false); this.menu(null); await go; } catch (e) { this.menu('pause'); this.ui.toast('The headset did not start: ' + e.message); } }); }
  }
  #suits() {
    const box = $('rail'); box.replaceChildren(); for (const s of SUITS) { const ok = this.owns(s), b = document.createElement('button'); b.className = 'suit' + (s.id === this.save.suit ? ' sel' : ''); b.disabled = !ok; const hx = c => '#' + c.toString(16).padStart(6, '0'), sw = document.createElement('i'); sw.style.background = `linear-gradient(160deg,${hx(s.c[3])} 0 26%,${hx(s.c[0])} 26% 66%,${hx(s.c[1])} 66% 88%,${hx(s.c[2])} 88%)`; const t = document.createElement('b'), n = document.createElement('span'); t.textContent = s.name; n.textContent = ok ? s.note : s.need === 'buoys' ? 'Relight 15 harbour lights' : `Finish mission ${s.need}`; b.append(sw, t, n); b.addEventListener('click', () => { this.wear(s.id); this.#suits(); }); box.append(b); }
  }
}
try { window.game = new Game(); $('load').remove(); $('home').classList.add('on'); } catch (e) { console.error(e); $('load').textContent = 'Longline could not start: ' + e.message + '. It needs a browser with WebGL 2.'; }
