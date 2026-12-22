// WebXR: each hand fires its own line. Trigger casts, grip reels in, a fast fist hits, both arms pull you along.
import * as THREE from 'three';
import { gloveGeo } from './hero.js';
import { Panel } from './ui.js';
const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), q = new THREE.Quaternion();
export class VR {
  constructor(g) {
    this.g = g; this.on = false; this.rig = new THREE.Group(); g.scene.add(this.rig); this.turn = 0; this.snap = 0; this.head = V(); this.lastHead = null; this.hands = [];
    for (let i = 0; i < 2; i++) { const c = g.renderer.xr.getController(i), gl = new THREE.Mesh(gloveGeo(1), g.hero.mat), aim = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc24a, transparent: true, opacity: .9, depthTest: false })); gl.frustumCulled = false; c.add(gl); aim.visible = false; g.scene.add(aim); this.rig.add(c); const h = { c, gl, aim, side: i, p: V(), v: V(), b: {}, src: null, hitT: 0 }; c.addEventListener('connected', e => { h.src = e.data; h.side = e.data.handedness === 'left' ? 0 : 1; gl.geometry = gloveGeo(h.side ? 1 : -1); gl.visible = true; }); c.addEventListener('disconnected', () => { h.src = null; gl.visible = false; g.player.release(h.side, false); }); this.hands.push(h); }
    this.wrist = new Panel(512, 300, .2); this.board = new Panel(900, 260, 1.15); this.board.mesh.position.set(0, -.55, -1.7); this.board.mesh.rotation.x = -.3; this.rig.add(this.board.mesh); this.wrist.mesh.visible = this.board.mesh.visible = false;
    this.vig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*.55-vec3(0.,0.,.3),1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){gl_FragColor=vec4(.01,.03,.035,smoothstep(1.05-k*.72,1.3-k*.62,length(u)*1.25)*step(.01,k));}' })); this.vig.renderOrder = 90; this.vig.frustumCulled = false; this.vig.visible = false; g.camera.add(this.vig);
  }
  async supported() { try { return !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { return false; } }
  async enter() {
    const g = this.g, s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    g.renderer.xr.setReferenceSpaceType('local-floor'); g.renderer.xr.setFramebufferScaleFactor(g.set.vrScale); await g.renderer.xr.setSession(s); g.renderer.xr.setFoveation(1);
    this.on = true; this.lastHead = null; this.turn = g.yaw + Math.PI; this.rig.add(g.camera); g.camera.position.set(0, 1.6, 0); g.camera.quaternion.identity(); this.oldQ = g.view.q; g.view.quality(0); g.hero.root.visible = false; this.wrist.mesh.visible = this.board.mesh.visible = this.vig.visible = true; g.ui.dirty = true;
    try { if (s.updateTargetFrameRate && s.supportedFrameRates) { const f = [...s.supportedFrameRates].filter(x => x <= 90).pop(); if (f) s.updateTargetFrameRate(f).catch(() => {}); } } catch { /* optional */ }
    s.addEventListener('end', () => { this.on = false; g.scene.add(g.camera); g.view.quality(this.oldQ); g.hero.root.visible = true; this.wrist.mesh.visible = this.board.mesh.visible = this.vig.visible = false; this.rig.position.set(0, 0, 0); this.rig.rotation.y = 0; g.yaw = this.turn + Math.PI; this.hands.forEach(h => { h.aim.visible = false; }); g.resize(); g.paused = true; g.menu('pause'); });
  }
  haptic(side, s, ms) { const h = this.hands.find(h => h.side === side); try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(s, ms); } catch { /* optional */ } }
  cast(h) {   // ray from the hand, widening upward if it misses
    const g = this.g; h.c.getWorldPosition(a); h.c.getWorldQuaternion(q); d.set(0, -.25, -1).normalize().applyQuaternion(q); const e = g.foes.target(a, d, 45, .13); if (e) return { foe: e };
    for (const [x, y] of [[0, 0], [0, .06], [.07, .03], [-.07, .03], [0, .14], [.14, .1], [-.14, .1], [0, .24]]) { b.set(x, -.25 + y, -1).normalize().applyQuaternion(q); const r = g.city.ray(a.x, a.y, a.z, b.x, b.y, b.z, 130); if (r && r.t > 1.5) return r; } return null;
  }
  update(dt, inp) {
    const g = this.g, p = g.player, cam = g.camera; let mx = 0, my = 0; const reel = [0, 0], fwd = cam.getWorldDirection(V()); inp.useHeld = false;
    for (const h of this.hands) {
      const gp = h.src?.gamepad; if (!gp) continue; const B = i => !!gp.buttons[i]?.pressed, E = (k, v) => { const o = h.b[k]; h.b[k] = v; return v && !o; }, ax = gp.axes.length > 2 ? gp.axes[2] : gp.axes[0] || 0, ay = gp.axes.length > 2 ? gp.axes[3] : gp.axes[1] || 0, i = h.side;
      const trig = B(0), grip = B(1), T = E('t', trig), Gp = E('g', grip); h.v.lerp(a.copy(h.c.position).sub(h.p).divideScalar(Math.max(dt, .004)), .5); h.p.copy(h.c.position); h.hitT -= dt;
      if (i === 0) { mx = ax; my = ay; if (B(4)) inp.useHeld = true; if (E('x', B(4))) inp.use = true; if (E('y', B(5))) inp.dodge = true; }
      else { if (Math.abs(ax) > .7) { if (!this.snap) { this.snap = 1; this.turn -= Math.sign(ax) * (g.set.smooth ? 0 : Math.PI / 6); } if (g.set.smooth) this.turn -= ax * 2.2 * dt; } else this.snap = 0; if (ay > .7) inp.dive = true; if (E('a', B(4))) inp.jump = true; if (B(4)) inp.glide = true; if (E('b', B(5))) inp.pulse = true; }
      const r = this.cast(h); h.aim.visible = !p.lines[i].on && !!r; if (r) { const o = r.foe ? r.foe.pos : r; h.aim.position.set(o.x, o.y, o.z); h.c.getWorldPosition(a); h.aim.scale.setScalar(Math.max(1, h.aim.position.distanceTo(a) * .9)); h.aim.material.color.set(r.foe ? 0xff5a30 : 0xffc24a); }
      if (T) h.want = true; if (!trig) h.want = false;
      if (h.want && r && !p.lines[i].on) { h.want = false; if (r.foe) g.yank(r.foe, i); else { p.attach(i, r); g.anchorFx(i, r); this.haptic(i, .6, 40); } } if (!trig && p.lines[i].on) { p.release(i); this.haptic(i, .25, 25); }
      if (grip) { if (p.lines[i].on) reel[i] = 1; else if (Gp && r) { p.startZip(r.foe ? { ...r.foe.pos } : r, r.foe || null); g.zipHand = i; } }
      if (p.lines[i].on) { a.copy(h.v).applyAxisAngle(b.set(0, 1, 0), this.turn); const l = p.lines[i]; b.set(l.x - p.pos.x, l.y - p.pos.y, l.z - p.pos.z).normalize(); const pull = -a.dot(b); if (pull > 1.4) { p.vel.x += b.x * pull * dt * 26; p.vel.y += b.y * pull * dt * 26; p.vel.z += b.z * pull * dt * 26; } }
      if (h.hitT < 0 && h.v.length() > 1.7) { h.c.getWorldPosition(a); for (const e of g.foes.list) if (e.alive && e.pos.distanceTo(a) < e.r + .75) { e.hit(h.v.length() > 3 ? 2 : 1, b.copy(e.pos).sub(a).normalize()); h.hitT = .28; this.haptic(i, 1, 90); g.charge(9); break; } }
    }
    fwd.y = 0; fwd.normalize(); const dz = v => Math.abs(v) < .15 ? 0 : v; mx = dz(mx); my = dz(my); inp.mx = fwd.x * -my - fwd.z * mx; inp.mz = fwd.z * -my + fwd.x * mx; inp.reel = reel;
    // physical steps move the player, so walls still stop you
    a.copy(cam.position); if (this.lastHead) { b.set(a.x - this.lastHead.x, 0, a.z - this.lastHead.z).applyAxisAngle(d.set(0, 1, 0), this.turn); if (b.length() < .5) { p.pos.x += b.x; p.pos.z += b.z; } } this.lastHead = (this.lastHead || V()).copy(a);
  }
  after(dt) {
    const g = this.g, p = g.player, c = g.camera; a.set(c.position.x, 0, c.position.z).applyAxisAngle(b.set(0, 1, 0), this.turn); this.rig.rotation.y = this.turn; this.rig.position.set(p.pos.x - a.x, p.pos.y, p.pos.z - a.z); this.rig.updateMatrixWorld(true); g.yaw = Math.atan2(c.getWorldDirection(a).x, a.z);
    const want = g.set.comfort ? Math.min(1, Math.max(0, (p.speed - 9) / 26)) : 0, k = this.vig.material.uniforms.k; k.value += (want - k.value) * Math.min(1, dt * 5);
    const L = this.hands.find(h => h.side === 0); if (L && this.wrist.mesh.parent !== L.c) { L.c.add(this.wrist.mesh); this.wrist.mesh.position.set(.0, .075, .16); this.wrist.mesh.rotation.set(-1.0, 0, 0); }
    const B = this.board.mesh, o = Math.atan2(-2 * (c.quaternion.y * c.quaternion.w), 1 - 2 * c.quaternion.y ** 2); this.by = this.by ?? 0; let e = -o - this.by; e = Math.atan2(Math.sin(e), Math.cos(e)); if (Math.abs(e) > .5) this.by += e * Math.min(1, dt * 3); B.rotation.set(-.25, this.by, 0, 'YXZ'); B.position.set(c.position.x - Math.sin(this.by) * 1.7, c.position.y - .62, c.position.z - Math.cos(this.by) * 1.7);
    if ((this.ut = (this.ut || 0) - dt) < 0 || g.ui.dirty) { this.ut = .4; g.ui.dirty = false; this.draw(); }
  }
  draw() {
    const g = this.g, u = g.ui, W = this.wrist, w = W.x; w.clearRect(0, 0, 512, 300); w.fillStyle = 'rgba(15,47,51,.93)'; w.fillRect(0, 0, 512, 300); let y = W.text(u.obj, 22, 48, 470, 38); if (u.stat) W.text(u.stat, 22, y, 470, 34, '#ffc24a'); const m = g.marks[0]; if (m) W.text(`${Math.round(Math.hypot(m[0] - g.player.pos.x, m[1] - g.player.pos.y, m[2] - g.player.pos.z))} m to marker`, 22, 206, 470, 28, '#9fd8cf');
    [['#e2552b', g.player.hp], ['#ffc24a', g.player.charge], ['#f2ead8', (1 - g.grime) * 100]].forEach(([c, v], i) => { w.fillStyle = 'rgba(255,255,255,.14)'; w.fillRect(22, 226 + i * 22, 468, 14); w.fillStyle = c; w.fillRect(22, 226 + i * 22, 4.68 * v, 14); }); W.tex.needsUpdate = true;
    const B = this.board, x = B.x; x.clearRect(0, 0, 900, 260); const t = u.cur ? u.cur : u.vrTitle ? [u.vrTitle, ''] : u.vrToast ? [u.vrToast, ''] : u.prOn ? ['X button', u.pr] : null; if (t) { x.fillStyle = 'rgba(15,47,51,.86)'; x.fillRect(0, 0, 900, 260); const n = B.text(t[0], 30, 56, 840, 40, '#ffc24a'); B.text(t[1], 30, n + 4, 840, 40); } B.tex.needsUpdate = true;
  }
}
