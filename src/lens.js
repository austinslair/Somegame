// The phone's camera. It renders the real scene from the lens, works out what is in the shot, and keeps the last few pictures.
import * as THREE from 'three';
import { BRIDGE, HOUSE, PARK, SPIRE, isLand } from './city.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), KEY = 'longline.photos', PW = 300, PH = 400;
export const placeName = p => p.x > SPIRE.x - 60 && p.x < SPIRE.x + 60 && Math.abs(p.z - SPIRE.z) < 60 ? 'Almanac Spire' : Math.abs(p.z - BRIDGE.z) < 40 && p.x > BRIDGE.x0 && p.x < BRIDGE.x3 ? 'Queens Crossing' : Math.hypot(p.x - 2410, p.z + 133) < 40 ? 'Home' : p.x > PARK.x0 && p.x < PARK.x1 && p.z > PARK.z0 && p.z < PARK.z1 ? 'The park' : !isLand(p.x, p.z) ? 'The harbour' : p.x > 1500 ? 'Queens' : p.z > 2300 ? 'Downtown' : 'Manhattan';
export class Lens {
  constructor(g) {
    this.g = g; this.cam = new THREE.PerspectiveCamera(58, PW / PH, .08, 6000); this.front = false; this.zoom = 1; this.orbit = [.35, .05]; this.t = 0; this.rt = null; this.imgs = new Map();
    try { this.roll = JSON.parse(localStorage.getItem(KEY)) || []; } catch { this.roll = []; } this.next = this.roll.reduce((a, p) => Math.max(a, p.id), 0) + 1;
    this.view = document.createElement('canvas'); this.view.width = PW; this.view.height = PH; this.vx = this.view.getContext('2d'); this.px = new Uint8Array(PW * PH * 4); this.im = this.vx.createImageData(PW, PH);
  }
  target() { if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(PW, PH, { depthBuffer: true, generateMipmaps: false }); this.rt.texture.colorSpace = THREE.SRGBColorSpace; this.rt.isXRRenderTarget = true; this.rt.texture.internalFormat = 'RGBA8'; } return this.rt; }   // written ready for display, like the screen is
  stop() { if (this.rt) { this.rt.dispose(); this.rt = null; } this.fresh = false; }
  #aim() {
    const g = this.g, c = this.cam, p = g.player.pos, f = g.phone; c.fov = this.front ? g.vr.on ? 82 : 52 : 58 / this.zoom; c.up.set(0, 1, 0);
    if (g.vr.on && f.hand) { f.mesh.updateWorldMatrix(true, false); f.mesh.getWorldPosition(c.position); const eye = g.camera.getWorldPosition(V()), n = c.position.clone().sub(eye).normalize().multiplyScalar(this.front ? -1 : 1); c.position.addScaledVector(n, .03);   // it photographs what the phone is covering, or for a selfie, you
      const u = V(0, 1, 0).applyQuaternion(f.mesh.getWorldQuaternion(new THREE.Quaternion())); c.up.copy(u); c.lookAt(V().copy(c.position).add(n)); }
    else if (this.front) { g.hero.root.updateWorldMatrix(true, true); const h = g.hero.head.getWorldPosition(V()); h.y += .06; const a = g.player.yaw + this.orbit[0], e = this.orbit[1], d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), k = g.city.ray(h.x, h.y, h.z, d.x, d.y, d.z, 1.2), L = k ? Math.max(.45, k.t - .15) : 1.05; c.position.copy(h).addScaledVector(d, L); h.y -= .07; c.lookAt(h); }
    else { const d = g.look(V()); c.position.set(p.x + d.x * .3, p.y + 1.55, p.z + d.z * .3); c.lookAt(V().copy(c.position).add(d)); }
    c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  render() { // the scene as the lens sees it, without markers, displays or the phone itself
    const g = this.g, r = g.renderer, rt = this.target(), hid = [], off = o => { if (o?.visible) { o.visible = false; hid.push(o); } }; this.#aim();
    [g.phone.mesh, ...g.beams, ...g.ringM, g.vr.hud, g.vr.tag?.mesh, g.vr.vig, g.vr.lid, ...g.vr.hands.map(h => h.aim)].forEach(off); const H = g.hero; for (const h of g.vr.hands) if (!this.front || h === g.phone.hand) off(h.gl); const root = H.root.visible, hm = H.headMesh.visible, bm = H.bareMesh.visible;
    if (this.front) { H.root.visible = true; H.headMesh.visible = g.mask; H.bareMesh.visible = !g.mask; } else H.root.visible = false;
    const xr = r.xr.enabled, was = r.getRenderTarget(); r.xr.enabled = false; r.setRenderTarget(rt); r.clear(); try { r.render(g.scene, this.cam); } finally { r.setRenderTarget(was); r.xr.enabled = xr; H.root.visible = root; H.headMesh.visible = hm; H.bareMesh.visible = bm; for (const o of hid) o.visible = true; } this.fresh = true;
  }
  read() { const r = this.g.renderer, a = this.px, o = this.im.data, w = PW * 4; r.readRenderTargetPixels(this.rt, 0, 0, PW, PH, a); for (let y = 0; y < PH; y++) o.set(a.subarray((PH - 1 - y) * w, (PH - y) * w), y * w); for (let i = 3; i < o.length; i += 4) o[i] = 255; this.vx.putImageData(this.im, 0, 0); }
  // what is actually in the picture: in frame, close enough, and not behind a wall
  sees(x, y, z, far, size = 1) { const c = this.cam, q = V(x, y, z), d = q.distanceTo(c.position); if (d > far * Math.max(1, this.front ? 1 : this.zoom)) return false; const n = q.clone().project(c); if (Math.abs(n.x) > .92 || Math.abs(n.y) > .92 || n.z > 1) return false; const u = q.sub(c.position).divideScalar(d), h = this.g.city.ray(c.position.x, c.position.y, c.position.z, u.x, u.y, u.z, d); return !h || h.t > d - size; }
  tags() {
    const g = this.g, p = g.player.pos, t = [], w = g.want, add = k => { if (!t.includes(k)) t.push(k); }; if (w?.p && w.tag !== 'machine' && [1, 2.2].some(h => this.sees(w.p[0], w.p[1] + h, w.p[2], 46, 3))) add(w.tag); if (this.front) add('selfie');
    if (g.foes.list.some(e => e.alive && this.sees(e.pos.x, e.pos.y, e.pos.z, 55, 2.2))) add('machine'); if ([60, 160, 260, 380].some(y => this.sees(SPIRE.x, y, SPIRE.z, 1500, 60))) add('spire'); if ([BRIDGE.t1, BRIDGE.t2].some(x => [60, 110].some(y => this.sees(x, y, BRIDGE.z + 17, 1300, 12))) || Math.abs(p.z - BRIDGE.z) < 18 && p.x > BRIDGE.x1 && p.x < BRIDGE.x2) add('bridge');
    if ([[2413.9, 1.4, -138], [2404.9, 1.4, -118.4], [2009, 1.4, -152.4]].some(q => this.sees(...q, 16, 1))) add('friend'); if (this.sees(HOUSE.door.x, 3, -126, 60, 2)) add('home'); if (p.y - Math.max(0, g.city.floorBelow(p.x, p.y - 3, p.z)) > 40 || p.y > 60) add('high');
    const h = g.day.hour, d = this.cam.getWorldDirection(V()); if (g.day.name === 'storm') add('storm'); else if (h > 17 && h < 19.7 || h > 5.6 && h < 7.4) add('sunset'); else if (h > 19.7 || h < 5.6) add('night'); const P = placeName(p); if (P === 'The park') add('park'); if (d.y < .2 && !isLand(this.cam.position.x + d.x * 220, this.cam.position.z + d.z * 220) && !g.city.ray(this.cam.position.x, this.cam.position.y, this.cam.position.z, d.x, d.y, d.z, 200)) add('water'); return t;
  }
  shoot() {
    const g = this.g; if (!this.fresh) this.render(); this.read();   // exactly the frame you were looking at
    const shot = { id: this.next++, src: this.view.toDataURL('image/jpeg', .74), tags: this.tags(), place: placeName(g.player.pos), clock: g.day.clock }; this.roll.unshift(shot); while (this.roll.length > 12) { const i = this.roll.findLastIndex(p => !g.save.ph?.feed.some(q => q.photo === p.id)); this.roll.splice(i < 1 ? this.roll.length - 1 : i, 1); } this.keep(); g.sound.play('shutter');
    g.shots ||= {}; for (const k of shot.tags) g.shots[k] = (g.shots[k] || 0) + 1; return shot;
  }
  keep() { const live = new Set(this.roll.map(p => p.id)); for (const k of this.imgs.keys()) if (!live.has(k)) this.imgs.delete(k); try { localStorage.setItem(KEY, JSON.stringify(this.roll)); } catch { /* full or private: pictures last until you close the page */ } }
  drop(id) { this.roll = this.roll.filter(p => p.id !== id); this.keep(); }
  get(id) { return this.roll.find(p => p.id === id); }
  img(id) { let i = this.imgs.get(id); if (!i) { const p = this.get(id); if (!p) return null; i = new Image(); i.onload = () => { this.g.phone.t = 0; }; i.src = p.src; this.imgs.set(id, i); } return i.complete && i.naturalWidth ? i : null; }
}
