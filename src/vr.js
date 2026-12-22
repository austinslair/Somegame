// WebXR: each hand fires its own line. Trigger casts, grip reels in, a fast fist hits, both arms pull you along.
import * as THREE from 'three';
import { gloveGeo, headGeo } from './hero.js';
import { Panel } from './ui.js';
const V = () => new THREE.Vector3(), a = V(), b = V(), d = V(), q = new THREE.Quaternion();
export class VR {
  constructor(g) {
    this.g = g; this.on = false; this.rig = new THREE.Group(); g.scene.add(this.rig); this.turn = 0; this.snap = 0; this.head = V(); this.lastHead = null; this.hands = [];
    for (let i = 0; i < 2; i++) { const c = g.renderer.xr.getController(i), gl = new THREE.Mesh(gloveGeo(1), g.hero.mat), aim = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc24a, transparent: true, opacity: .9, depthTest: false })); gl.frustumCulled = false; c.add(gl); aim.visible = false; g.scene.add(aim); this.rig.add(c); const h = { c, gl, aim, side: i, p: V(), v: V(), b: {}, src: null, hitT: 0 }; c.addEventListener('connected', e => { h.src = e.data; h.side = e.data.handedness === 'left' ? 0 : 1; gl.geometry = gloveGeo(h.side ? 1 : -1); gl.visible = true; }); c.addEventListener('disconnected', () => { h.src = null; gl.visible = false; g.player.release(h.side, false); }); this.hands.push(h); }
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
    this.on = true; this.lastHead = null; this.turn = g.yaw + Math.PI; this.rig.add(g.camera); g.camera.position.set(0, 1.6, 0); g.camera.quaternion.identity(); this.oldQ = g.view.q; g.view.quality(0); g.hero.root.visible = false; this.vig.visible = true; this.boot = 0; g.ui.dirty = true;
    try { if (s.updateTargetFrameRate && s.supportedFrameRates) { const f = [...s.supportedFrameRates].filter(x => x <= 90).pop(); if (f) s.updateTargetFrameRate(f).catch(() => {}); } } catch { /* optional */ }
    s.addEventListener('end', () => { this.on = false; g.scene.add(g.camera); g.view.quality(this.oldQ); g.hero.root.visible = true; this.hud.visible = this.tag.mesh.visible = this.vig.visible = this.lid.visible = false; this.held = null; this.rig.position.set(0, 0, 0); this.rig.rotation.y = 0; g.yaw = this.turn + Math.PI; this.hands.forEach(h => { h.aim.visible = false; }); g.resize(); g.paused = true; g.menu('pause'); });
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
      const trig = B(0), rawGrip = B(1), T = E('t', trig), Gr = E('g', rawGrip); this.#helmet(h, rawGrip, Gr); const grip = rawGrip && !h.grab, Gp = Gr && !h.grab; h.v.lerp(a.copy(h.c.position).sub(h.p).divideScalar(Math.max(dt, .004)), .5); h.p.copy(h.c.position); h.hitT -= dt;
      if (i === 0) { mx = ax; my = ay; if (B(4)) inp.useHeld = true; if (E('x', B(4))) inp.use = true; if (E('y', B(5))) inp.dodge = true; if (E('ls', B(3))) g.setMask(!g.mask); }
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
    this.boot = Math.max(0, Math.min(1, this.boot + (g.mask ? dt * 2.6 : -dt * 6))); const e = this.boot; this.hud.visible = e > .01; this.hud.scale.set(1.3, 1.3 * (.25 + .75 * Math.min(1, e * 1.4)), 1); const f = e < 1 && Math.sin(e * 60) < -.4 ? .35 : e; this.info.mesh.material.opacity = this.radar.mesh.material.opacity = f; this.rim.material.uniforms.k.value = e; this.tag.mesh.visible = !g.mask && (g.ui.prOn || !!g.ui.cur?.[2]);
    if ((this.mt = (this.mt || 0) - dt) < 0 && g.mask) { this.mt = .1; this.#map(); }
    if ((this.ut = (this.ut || 0) - dt) < 0 || g.ui.dirty) { this.ut = .25; g.ui.dirty = false; this.draw(); }
  }
  // Squeeze grip beside your face to lift the helmet off. Bring it back up and let go, or squeeze there again, to wear it.
  #helmet(h, grip, pressed) {
    const g = this.g, d = h.c.position.distanceTo(g.camera.position);
    if (pressed && d < .27 && !g.player.lines[h.side].on) { h.grab = true; this.haptic(h.side, .7, 60); if (g.mask) { g.setMask(false); this.held = h; h.far = false; this.lid.geometry = g.hero.helmet; h.c.add(this.lid); this.lid.visible = true; } else g.setMask(true); }
    if (this.held === h && d > .36) h.far = true;
    if (!grip) { if (this.held === h) { if (h.far && d < .3) { g.setMask(true); this.haptic(h.side, .7, 60); } this.held = null; this.lid.visible = false; } h.grab = false; }
    if (g.mask && this.held) { this.held = null; this.lid.visible = false; }
  }
  #map() { const g = this.g, x = this.radar.x; g.ui.mini(g); x.clearRect(0, 0, 256, 256); x.save(); x.beginPath(); x.arc(128, 128, 118, 0, 7); x.clip(); x.globalAlpha = .9; x.drawImage(document.getElementById('mini'), 0, 0, 256, 256); x.restore(); x.lineWidth = 5; x.strokeStyle = '#e9a93c'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.stroke(); this.radar.tex.needsUpdate = true; }
  draw() {
    const g = this.g, u = g.ui, I = this.info, x = I.x;
    if (!g.mask) { const t = this.tag.x; t.clearRect(0, 0, 720, 190); const f = u.cur?.[2] ? u.cur : null; if (f || u.prOn) { t.fillStyle = 'rgba(15,47,51,.88)'; t.fillRect(0, 0, 720, f ? 190 : 80); if (f) { const n = this.tag.text(f[0], 24, 42, 670, 30, '#ffc766'); this.tag.text(f[1], 24, n - 2, 670, 29); } else this.tag.text('X  ' + u.pr, 24, 52, 670, 34); } this.tag.tex.needsUpdate = true; return; }
    x.clearRect(0, 0, 1024, 680); x.textAlign = 'left'; x.shadowColor = 'rgba(0,20,22,.95)'; x.shadowBlur = 7;
    let y = I.text(u.obj, 92, 92, 400, 38); if (u.stat) y = I.text(u.stat, 92, y - 4, 400, 34, '#ffc766'); const m = g.marks[0], p = g.player.pos; if (m) I.text(`${Math.round(Math.hypot(m[0] - p.x, m[1] - p.y, m[2] - p.z))} m to marker`, 92, y - 2, 400, 28, '#9fd8cf');
    I.text(`${Math.round(g.player.speed * 2.237)} mph`, 820, 330, 190, 34);
    [['Health', '#e2552b', g.player.hp], ['Pulse', '#ffc24a', g.player.charge], ['Suit', '#f2ead8', (1 - g.grime) * 100]].forEach(([n, c, v], i) => { const q = 448 + i * 32; I.text(n, 92, q, 90, 25); x.fillStyle = 'rgba(0,20,22,.6)'; x.fillRect(172, q - 15, 170, 13); x.fillStyle = c; x.fillRect(172, q - 15, 1.7 * v, 13); });
    if (g.boss) { x.fillStyle = 'rgba(0,20,22,.6)'; x.fillRect(342, 40, 340, 14); x.fillStyle = '#e2552b'; x.fillRect(342, 40, 340 * g.boss.frac, 14); }
    const t = u.cur || (u.vrTitle ? [u.vrTitle, ''] : u.vrToast ? [u.vrToast, ''] : u.prOn ? ['X button', u.pr] : null);
    if (t) { x.shadowBlur = 0; x.fillStyle = 'rgba(15,47,51,.8)'; x.fillRect(372, 432, 500, t[1] ? 170 : 104); const n = I.text(t[0], 392, 470, 460, 30, '#ffc766'); if (t[1]) I.text(t[1], 392, n - 2, 460, 28); }
    I.tex.needsUpdate = true;
  }
}
