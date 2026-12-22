// WebXR. Point and squeeze to cast from either hand, pull to zip, let go to fly. Grip a building to hold on to it.
// A beside a wall stands you on it. The physics lives in player.js (#vr, #spring, #onWall); the body you see is hero.first().
import * as THREE from 'three';
import { headGeo } from './hero.js';
import { gloveGeometry } from './shapes.js';
import { Panel } from './ui.js';
const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), q = new THREE.Quaternion();
export class VR {
  constructor(g) {
    this.g = g; this.on = false; this.rig = new THREE.Group(); g.scene.add(this.rig); this.turn = 0; this.snap = 0; this.wallQ = new THREE.Quaternion(); this.q = new THREE.Quaternion(); this.slide = V(); this.eye = V(); this.stood = 0; this.head = V(); this.lastHead = null; this.hands = [];
    for (let i = 0; i < 2; i++) { const c = g.renderer.xr.getController(i), gl = new THREE.Mesh(gloveGeometry(1), g.hero.gloveM[1]), aim = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc24a, transparent: true, opacity: .9, depthTest: false })); gl.frustumCulled = false; c.add(gl); aim.visible = false; g.scene.add(aim); this.rig.add(c); const h = { c, gl, aim, side: i, p: V(), v: V(), b: {}, src: null, hitT: 0 }; c.addEventListener('connected', e => { h.src = e.data; h.side = e.data.handedness === 'left' ? 0 : 1; gl.geometry = g.hero.gloveG[h.side]; gl.material = g.hero.gloveM[h.side]; gl.visible = true; }); c.addEventListener('disconnected', () => { h.src = null; gl.visible = false; g.player.release(h.side, false); }); this.hands.push(h); }
    // The helmet display rides on the camera. It exists only while the helmet is on; `tag` is the bare-headed "press X" note.
    this.hud = new THREE.Group(); this.hud.position.z = -1.25; g.camera.add(this.hud); this.info = new Panel(1024, 680, 1.3); this.radar = new Panel(256, 256, .29); this.radar.mesh.position.set(.48, .29, .02);
    this.tag = new Panel(720, 190, .72); this.tag.mesh.position.set(0, -.3, -1.25); g.camera.add(this.tag.mesh); for (const p of [this.info, this.radar]) this.hud.add(p.mesh);
    this.rim = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*1.9/1.3,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){vec2 q=abs(u)/vec2(.66,.6);float d=pow(pow(q.x,4.)+pow(q.y,4.),.25);float e=smoothstep(1.,1.12,d);float l=smoothstep(.012,.0,abs(d-.995));gl_FragColor=vec4(mix(vec3(.02,.05,.055),vec3(.92,.66,.24),l*.8),max(e*.93,l*.5)*k);}' })); this.rim.frustumCulled = false; this.hud.add(this.rim);
    [this.rim, this.info.mesh, this.radar.mesh, this.tag.mesh].forEach((m, i) => { m.renderOrder = 94 + i; }); this.hud.visible = this.tag.mesh.visible = false; this.boot = 0;
    this.lid = new THREE.Mesh(headGeo('hood'), g.hero.mat); this.lid.frustumCulled = false; this.lid.visible = false; this.lid.position.set(0, -.12, -.1); this.held = null;
    this.vig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*.55-vec3(0.,0.,.3),1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){gl_FragColor=vec4(.01,.03,.035,smoothstep(1.05-k*.72,1.3-k*.62,length(u)*1.25)*step(.01,k));}' })); this.vig.renderOrder = 90; this.vig.frustumCulled = false; this.vig.visible = false; g.camera.add(this.vig);
  }
  async supported() { try { return !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { return false; } }
  async enter() {
    const g = this.g, s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    g.renderer.xr.setReferenceSpaceType('local-floor'); g.renderer.xr.setFramebufferScaleFactor(g.set.vrScale); await g.renderer.xr.setSession(s); g.renderer.xr.setFoveation(1);
    this.on = true; this.lastHead = null; this.turn = g.yaw + Math.PI; this.rig.add(g.camera); g.camera.position.set(0, 1.6, 0); g.camera.quaternion.identity(); this.oldQ = g.view.q; g.view.quality(0); g.hero.vr = true; g.hero.mask(g.mask); g.hero.wrist.forEach(w => { w.visible = false; }); this.wallQ.identity(); this.slide.set(0, 0, 0); this.stood = g.player.turnN || 0; this.vig.visible = true; this.boot = 0; g.ui.dirty = true;
    try { if (s.updateTargetFrameRate && s.supportedFrameRates) { const f = [...s.supportedFrameRates].filter(x => x <= 90).pop(); if (f) s.updateTargetFrameRate(f).catch(() => {}); } } catch { /* optional */ }
    s.addEventListener('end', () => { this.on = false; g.scene.add(g.camera); g.view.quality(this.oldQ); g.hero.vr = false; g.hero.mask(g.mask); g.hero.wrist.forEach(w => { w.visible = true; }); g.hero.root.visible = true; this.hud.visible = this.tag.mesh.visible = this.vig.visible = this.lid.visible = false; if (this.held) { this.held = null; g.maskAt = 'hip'; g.hero.mask(false); } this.rig.position.set(0, 0, 0); this.rig.quaternion.identity(); g.yaw = this.turn + Math.PI; this.hands.forEach(h => { h.aim.visible = false; }); g.resize(); g.paused = true; g.menu('pause'); });
  }
  haptic(side, s, ms) { const h = this.hands.find(h => h.side === side); try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(s, ms); } catch { /* optional */ } }
  // exactly along the pointer, lightly steadied, with aim assist only when the shot would miss
  cast(h) {
    const g = this.g; h.c.getWorldPosition(a); h.c.getWorldQuaternion(q); d.set(0, 0, -1).applyQuaternion(q); h.dir = h.dir || d.clone(); h.dir.lerp(d, h.dir.angleTo(d) > .25 ? 1 : .45).normalize();
    const e = g.foes.target(a, h.dir, 45, .1) || g.bodies.target(a, h.dir, 30, .07); if (e) return { foe: e }; return g.player.aim(a, h.dir, g.set.vrAssist, 170, g.set.vrDrones);
  }
  // the hand relative to the body, in world directions, and how fast it is moving
  #track(h, dt) {
    const c = this.g.camera.position, L = this.lastHead || c, k = 1 / Math.max(dt, .004); a.copy(h.c.position).sub(h.p); a.x -= c.x - L.x; a.z -= c.z - L.z; a.multiplyScalar(k); if (a.length() > 9) a.set(0, 0, 0); a.applyQuaternion(this.q); h.raw = (h.raw || V()).copy(a); h.w = h.w || V(); h.w.lerp(a, .6); h.p.copy(h.c.position);
    b.set(h.p.x - c.x, h.p.y, h.p.z - c.z).applyQuaternion(this.q); h.off = { x: b.x, y: b.y, z: b.z, vx: h.w.x, vy: h.w.y, vz: h.w.z }; h.v.copy(h.w);
  }
  // what is this hand on? the other hand's line first, then a loose thing, then a wall or a strung line
  #take(h) {
    const g = this.g, p = g.player, o = h.off, x = p.pos.x + o.x, y = p.pos.y + o.y, z = p.pos.z + o.z, other = this.hands.find(q => q !== h), l = other && p.lines[other.side];
    if (l?.on && other.off) { const A = [p.pos.x + other.off.x, p.pos.y + other.off.y, p.pos.z + other.off.z], D = [l.ax - A[0], l.ay - A[1], l.az - A[2]], n = Math.hypot(...D) || 1, t = ((x - A[0]) * D[0] + (y - A[1]) * D[1] + (z - A[2]) * D[2]) / n, d = Math.hypot(A[0] + D[0] / n * t - x, A[1] + D[1] / n * t - y, A[2] + D[2] / n * t - z); if (t > .05 && t < 1.7 && d < .2) { h.haul = other.side; return; } }
    const b = g.bodies.near.find(b => b.alive && !b.held && Math.hypot(b.pos.x - x, b.pos.y - y, b.pos.z - z) < b.r + .24); if (b) { h.hold = b; b.held = true; b.sleep = false; return; }
    if (this.#touching(h)) h.climb = true;
  }
  #hold(h, dt) { // carry something, then throw it with your arm
    const g = this.g, p = g.player, b = h.hold; h.c.getWorldPosition(a); h.c.getWorldQuaternion(q); d.set(0, 0, -1).applyQuaternion(q); b.pos.x = a.x + d.x * (b.r + .06); b.pos.y = a.y + d.y * (b.r + .06); b.pos.z = a.z + d.z * (b.r + .06); const k = Math.min(1.9, 1 + 8 / (b.m + 4)); h.toss ||= V(); h.toss.lerp(h.w, Math.min(1, dt * 22)); b.vel.x = h.toss.x * k + p.vel.x; b.vel.y = h.toss.y * k + p.vel.y; b.vel.z = h.toss.z * k + p.vel.z;
  }
  #tie(h) { // press the stick with a line out: tie its far end to whatever this hand points at
    const g = this.g, l = g.player.lines[h.side], r = this.cast(h); if (!r || r.drone) return; const from = l.track && l.body ? { b: l.track } : { x: l.x, y: l.y, z: l.z }, to = r.foe ? (r.foe.mass >= 1e6 || r.foe === l.track ? null : { b: r.foe }) : { x: r.x, y: r.y, z: r.z }; if (!to || l.drone) return; g.tieBetween(from, to); l.on = l.vr = false; l.track = l.body = null; h.want = 0; this.haptic(h.side, 1, 90);
  }
  #touching(h) { const p = this.g.player.pos, o = h.off, R = .3; let n = 0; const x = p.x + o.x, y = p.y + o.y, z = p.z + o.z; this.g.city.query(x - R, y - R, z - R, x + R, y + R, z + R, () => n++); for (const c of this.g.bodies.cables) { if (c.a.b || c.b.b) continue; const A = c.a, B = c.b, L = (B.x - A.x) ** 2 + (B.z - A.z) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - A.x) * (B.x - A.x) + (z - A.z) * (B.z - A.z)) / L)); if (Math.hypot(A.x + (B.x - A.x) * t - x, A.y + (B.y - A.y) * t - c.sag * 4 * t * (1 - t) - y, A.z + (B.z - A.z) * t - z) < .28) n++; } return n > 0; }
  update(dt, inp) {
    const g = this.g, p = g.player, cam = g.camera; let mx = 0, my = 0; const haul = [0, 0], hs = [null, null], fwd = cam.getWorldDirection(V()); inp.useHeld = false; let climb = null; const swap = g.set.vrCast === 1;
    for (const h of this.hands) {
      const gp = h.src?.gamepad; if (!gp) continue; const B = i => !!gp.buttons[i]?.pressed, E = (k, v) => { const o = h.b[k]; h.b[k] = v; return v && !o; }, ax = gp.axes.length > 2 ? gp.axes[2] : gp.axes[0] || 0, ay = gp.axes.length > 2 ? gp.axes[3] : gp.axes[1] || 0, i = h.side;
      const trigger = B(0), rawGrip = B(1), Gr = E('g', rawGrip); this.#helmet(h, rawGrip, Gr); const grip = rawGrip && !h.grab; this.#track(h, dt); hs[i] = h.off; h.hitT -= dt;
      if (Gr) h.used = false; if (rawGrip && !h.grab && !h.climb && !h.hold && h.haul === undefined && !h.used && (Gr || this.#touching(h)) && !(swap && p.lines[i].on)) { if (Gr) this.#take(h); else h.climb = true; if (h.climb && p.lines[i].on) p.letGo(i, 0); if (h.climb || h.hold || h.haul !== undefined) { this.haptic(i, .7, 50); g.sound.play('bite'); } }
      if (!rawGrip) { if (h.hold) { h.hold.held = false; h.hold = null; this.haptic(i, .4, 30); } h.haul = undefined; } if (h.hold) this.#hold(h, dt);
      if (h.haul !== undefined) { const o = p.lines[h.haul]; if (!o.on) h.haul = undefined; else { const x = o.ax - p.pos.x - h.off.x, y = o.ay - p.pos.y - h.off.y, z = o.az - p.pos.z - h.off.z, n = Math.hypot(x, y, z) || 1, m = -(h.raw.x * x + h.raw.y * y + h.raw.z * z) / n * dt; if (m > 0) { haul[h.haul] += m; if ((h.buzz = (h.buzz || 0) - dt) < 0) { h.buzz = .06; this.haptic(i, Math.min(.6, m * 25), 40); } } } } if (!rawGrip && h.climb) { h.climb = false; if (!this.hands.some(o => o.climb)) { p.vel.x *= 1.35; p.vel.y *= 1.35; p.vel.z *= 1.35; } }
      const cast = (swap ? grip : trigger) && !h.climb && !h.hold && h.haul === undefined, T = E('t', cast);
      if (i === 0) { mx = ax; my = ay; if (B(4)) inp.useHeld = true; if (E('x', B(4))) inp.use = true; if (E('y', B(5))) inp.dodge = true; }
     
      else { if (Math.abs(ax) > .7) { if (!this.snap) { this.snap = 1; this.turn -= Math.sign(ax) * (g.set.smooth ? 0 : Math.PI / 6); } if (g.set.smooth) this.turn -= ax * 2.2 * dt; } else this.snap = 0; if (ay > .7) inp.dive = true; if (E('a', B(4))) inp.jump = true; if (B(4)) inp.glide = true; if (E('b', B(5))) inp.pulse = true; }
      if (E('st', B(3))) { if (p.lines[i].on) this.#tie(h); else if (i === 0) g.setMask(!g.mask); }
      const r = this.cast(h); h.aim.visible = !p.lines[i].on && !!r; if (r) { const o = r.foe ? r.foe.pos : r; h.aim.position.set(o.x, o.y, o.z); h.c.getWorldPosition(a); h.aim.scale.setScalar(Math.max(1, h.aim.position.distanceTo(a) * .9)); h.aim.material.color.set(r.foe ? 0xff5a30 : r.drone ? 0x7fe0d0 : 0xffc24a); }
      if (T) h.want = .45; h.want = cast ? Math.max(0, (h.want || 0) - dt) : 0;
      if (h.want && r && !p.lines[i].on) { h.want = 0; if (r.foe) { g.hookOn(r.foe, i, h.off); this.haptic(i, .8, 45); } else { p.cast(i, r, h.off); g.anchorFx(i, r); this.haptic(i, .8, 45); } }
      const l = p.lines[i]; if (!cast && l.on) { p.letGo(i, g.set.vrAssist); this.haptic(i, .3, 30); }
      if (l.on) { if ((h.buzz = (h.buzz || 0) - dt) < 0 && l.tension > 4) { h.buzz = .05; this.haptic(i, Math.min(.55, .05 + l.tension * .006 + Math.max(0, l.pull || 0) * .06), 55); } }   // feel the weight on the line
      if (h.climb) climb = h;
      if (h.hitT < 0 && h.v.length() > 1.7) { h.c.getWorldPosition(a); for (const e of g.foes.list) if (e.alive && e.pos.distanceTo(a) < e.r + .75) { e.hit(h.v.length() > 3 ? 2 : 1, b.copy(e.pos).sub(a).normalize()); h.hitT = .28; this.haptic(i, 1, 90); g.charge(9); break; } }
    }
    fwd.y = 0; fwd.normalize(); const dz = v => Math.abs(v) < .15 ? 0 : v; mx = dz(mx); my = dz(my); inp.mx = fwd.x * -my - fwd.z * mx; inp.mz = fwd.z * -my + fwd.x * mx; inp.haul = haul; inp.hands = hs; inp.climb = climb ? { x: -climb.raw.x, y: -climb.raw.y, z: -climb.raw.z } : null; inp.look = fwd; inp.assist = g.set.vrAssist; inp.arm = g.set.vrZip; inp.look3 = cam.getWorldDirection(V()); inp.up3 = V().set(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(q)); inp.sx = mx; inp.sy = -my; inp.runOff = true;
    for (const h of this.hands) { const gp = h.src?.gamepad; if (!gp) continue; const u = g.hero.gloveM[h.side].uniforms.uCurl.value, tr = gp.buttons[0]?.value || 0, gr = gp.buttons[1]?.value || 0, th = gp.buttons.slice(3, 6).some(b => b?.touched || b?.pressed) ? .55 : .12, w = [.14 + tr * .74, .16 + gr * .74, .2 + gr * .72, .24 + gr * .7, Math.max(th, gr * .62)]; for (let k = 0; k < 5; k++) u[k] += ((h.hold ? .5 + .2 * (k > 2) : w[k]) - u[k]) * Math.min(1, dt * 24); }
    // physical steps move the player, so walls still stop you
    a.copy(cam.position); if (this.lastHead) { b.set(a.x - this.lastHead.x, 0, a.z - this.lastHead.z).applyQuaternion(this.q); if (b.length() < .5) { p.pos.x += b.x; p.pos.y += b.y; p.pos.z += b.z; } } this.lastHead = (this.lastHead || V()).copy(a);
  }
  after(dt) {
    const g = this.g, p = g.player, c = g.camera, n = p.stick, tilt = n && g.set.vrTilt; p.step = Math.min(.4, p.step || 0) * Math.exp(-dt * 11);
    // Which way is up? On a wall the surface becomes the floor, and the view glides there instead of snapping.
    if (tilt) { b.set(0, 1, 0).applyQuaternion(this.wallQ); a.set(n.x, n.y, n.z); q.setFromUnitVectors(b, a).multiply(this.wallQ); } else q.identity(); const fresh = (p.turnN || 0) !== this.stood; this.stood = p.turnN || 0; if (fresh) c.getWorldPosition(this.eye);
    this.wallQ.slerp(q, 1 - Math.exp(-dt * 6.5)); if (!tilt && this.wallQ.angleTo(q) < .01) this.wallQ.identity(); this.q.copy(this.wallQ).multiply(q.setFromAxisAngle(b.set(0, 1, 0), this.turn)); this.rig.quaternion.copy(this.q);
    a.set(c.position.x, 0, c.position.z).applyQuaternion(this.q); this.rig.position.set(p.pos.x - a.x, p.pos.y - a.y - p.step + g.set.vrHeight, p.pos.z - a.z); if (n && !tilt) { this.rig.position.x += n.x * .45; this.rig.position.z += n.z * .45; this.rig.position.y -= 1.1; }
    if (fresh) { a.copy(c.position).applyQuaternion(this.q).add(this.rig.position); this.slide.copy(this.eye).sub(a); if (this.slide.length() > 4) this.slide.set(0, 0, 0); } this.slide.multiplyScalar(Math.exp(-dt * 7)); this.rig.position.add(this.slide); this.rig.updateMatrixWorld(true); g.yaw = Math.atan2(c.getWorldDirection(a).x, a.z);
    // your own body
    const H = g.hero, show = g.set.vrBody; H.root.visible = show; if (show) { H.root.position.copy(this.rig.position).add(a.set(c.position.x, 0, c.position.z).applyQuaternion(this.q)); const W = this.hands.reduce((o, h) => { if (h.src) o[h.side] = h.c.localToWorld(V().set(0, 0, .088)); return o; }, [null, null]); H.first(p, c.getWorldPosition(V()), c.getWorldQuaternion(new THREE.Quaternion()), this.wallQ, W, dt); }
    const want = g.set.comfort ? Math.min(1, Math.max(0, (p.speed - 18) / 40)) * .7 : 0, k = this.vig.material.uniforms.k; k.value += (want - k.value) * Math.min(1, dt * 5);
    this.boot = Math.max(0, Math.min(1, this.boot + (g.mask ? dt * 2.6 : -dt * 6))); const e = this.boot; this.hud.visible = e > .01; this.hud.scale.set(1.3, 1.3 * (.25 + .75 * Math.min(1, e * 1.4)), 1); const f = e < 1 && Math.sin(e * 60) < -.4 ? .35 : e; this.info.mesh.material.opacity = this.radar.mesh.material.opacity = f; this.rim.material.uniforms.k.value = e; this.tag.mesh.visible = !g.mask && (g.ui.prOn || !!g.ui.cur?.[2]);
    if ((this.mt = (this.mt || 0) - dt) < 0 && g.mask) { this.mt = .2; this.#map(); }
    // repaint the display only when something on it changed: texture uploads cost frames
    if ((this.ut = (this.ut || 0) - dt) < 0) { this.ut = .25; const u = g.ui, m = g.marks[0], key = [g.mask, u.obj, u.stat, m && Math.round(Math.hypot(m[0] - p.pos.x, m[2] - p.pos.z) / 10), Math.round(p.speed / 2), g.day.clock, Math.round(p.hp / 4), Math.round(p.charge / 4), Math.round(g.grime * 25), g.boss?.frac, u.cur?.[1], u.vrTitle, u.vrToast, u.prOn && u.pr].join('|'); if (key !== this.key) { this.key = key; this.draw(); } }
    if (p.sl) { g.ui.prompt(p.sl.c > .12 ? `Slingshot ${Math.round(p.sl.c * 100)}%: let go of both` : 'Slingshot: step back or pull both hands back', p.sl.c); }
    if (g.ui.wantHint === 'swing' && !this.hinted) { this.hinted = true; g.ui.say('Teo Marsh', `Point up at a building and hold ${g.set.vrCast ? 'grip' : 'trigger'}. Pull your arm down hard. Let go as you start to rise, then cast with the other hand.`); }
  }
  // Squeeze grip beside your face to lift the helmet off. Let go anywhere to set it down (or throw it); grip it to pick it up again.
  // Let go beside your face to wear it.
  #helmet(h, grip, pressed) {
    const g = this.g, d = h.c.position.distanceTo(g.camera.position), busy = g.player.lines[h.side].on, take = () => { this.held = h; h.grab = true; h.far = false; g.holdMask(); this.lid.geometry = g.hero.helmet; h.c.add(this.lid); this.lid.visible = true; this.haptic(h.side, .7, 60); };
    if (pressed && !busy && !this.held) { h.c.getWorldPosition(a); a.y -= .1; if (g.maskAt === 'world' && a.distanceTo(g.maskM.position) < .42) take(); else if (d < .27) { if (g.mask) { g.setMask(false); take(); } else if (g.maskAt === 'hip') { h.grab = true; g.setMask(true); this.haptic(h.side, .7, 60); } } }
    if (this.held === h && d > .36) h.far = true;
    if (!grip) { if (this.held === h) { this.held = null; this.lid.visible = false; if (h.far && d < .3) { g.setMask(true); this.haptic(h.side, .7, 60); } else { this.lid.getWorldPosition(a); g.dropMask(a, h.w || b.set(0, 0, 0), this.turn + Math.atan2(2 * (h.c.quaternion.y * h.c.quaternion.w), 1 - 2 * h.c.quaternion.y ** 2)); } } h.grab = false; }
    if (g.mask && this.held) { this.held = null; this.lid.visible = false; }
  }
  #map() { const g = this.g, x = this.radar.x; g.ui.mini(g); x.clearRect(0, 0, 256, 256); x.save(); x.beginPath(); x.arc(128, 128, 118, 0, 7); x.clip(); x.globalAlpha = .9; x.drawImage(document.getElementById('mini'), 0, 0, 256, 256); x.restore(); x.lineWidth = 5; x.strokeStyle = '#e9a93c'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.stroke(); this.radar.tex.needsUpdate = true; }
  draw() {
    const g = this.g, u = g.ui, I = this.info, x = I.x;
    if (!g.mask) { const t = this.tag.x; t.clearRect(0, 0, 720, 190); const f = u.cur?.[2] ? u.cur : null; if (f || u.prOn) { t.fillStyle = 'rgba(15,47,51,.88)'; t.fillRect(0, 0, 720, f ? 190 : 80); if (f) { const n = this.tag.text(f[0], 24, 42, 670, 30, '#ffc766'); this.tag.text(f[1], 24, n - 2, 670, 29); } else this.tag.text((g.player.sl ? '' : 'X  ') + u.pr, 24, 52, 670, 34); } this.tag.tex.needsUpdate = true; return; }
    x.clearRect(0, 0, 1024, 680); x.textAlign = 'left'; x.shadowColor = 'rgba(0,20,22,.95)'; x.shadowBlur = 7;
    let y = I.text(u.obj, 92, 92, 400, 38); if (u.stat) y = I.text(u.stat, 92, y - 4, 400, 34, '#ffc766'); const m = g.marks[0], p = g.player.pos; if (m) I.text(`${Math.round(Math.hypot(m[0] - p.x, m[1] - p.y, m[2] - p.z))} m to marker`, 92, y - 2, 400, 28, '#9fd8cf');
    I.text(`${Math.round(g.player.speed * 2.237)} mph`, 820, 330, 190, 34); I.text(g.day.clock, 820, 366, 190, 28, '#9fd8cf');
    [['Health', '#e2552b', g.player.hp], ['Pulse', '#ffc24a', g.player.charge], ['Suit', '#f2ead8', (1 - g.grime) * 100]].forEach(([n, c, v], i) => { const q = 448 + i * 32; I.text(n, 92, q, 90, 25); x.fillStyle = 'rgba(0,20,22,.6)'; x.fillRect(172, q - 15, 170, 13); x.fillStyle = c; x.fillRect(172, q - 15, 1.7 * v, 13); });
    if (g.boss) { x.fillStyle = 'rgba(0,20,22,.6)'; x.fillRect(342, 40, 340, 14); x.fillStyle = '#e2552b'; x.fillRect(342, 40, 340 * g.boss.frac, 14); }
    const t = u.cur || (u.vrTitle ? [u.vrTitle, ''] : u.vrToast ? [u.vrToast, ''] : u.prOn ? [g.player.sl ? 'Both lines' : 'X button', u.pr] : null);
    if (t) { x.shadowBlur = 0; x.fillStyle = 'rgba(15,47,51,.8)'; x.fillRect(372, 432, 500, t[1] ? 170 : 104); const n = I.text(t[0], 392, 470, 460, 30, '#ffc766'); if (t[1]) I.text(t[1], 392, n - 2, 460, 28); }
    I.tex.needsUpdate = true;
  }
}
