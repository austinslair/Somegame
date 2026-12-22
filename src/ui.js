// Flat-screen HUD in the DOM, and the same information on a wrist panel and caption board in VR.
import * as THREE from 'three';
import { HOUSE, isLand, PARK, AV, ST } from './city.js';
const $ = id => document.getElementById(id);
export class UI {
  constructor() { this.q = []; this.cur = null; this.t = 0; this.obj = ''; this.stat = ''; this.toastT = 0; this.titleT = 0; this.pr = ''; this.dirty = true; this.line = ''; }
  say(who, text, face = false) { // face to face talk jumps ahead of the radio and works without the helmet
    if (!face) return void this.q.push([who, text]); if (!this.cur?.[2]) this.t = 0; const i = this.q.findIndex(l => !l[2]); this.q.splice(i < 0 ? this.q.length : i, 0, [who, text, true]); }
  skip() { this.t = 0; }
  quiet() { this.q.length = 0; this.t = 0; }   // whoever was on the radio about a job you have left stops talking
  title(a, b) { $('ttl').textContent = a; $('sub').textContent = b; $('banner').classList.add('on'); this.titleT = 3.6; this.vrTitle = a; this.dirty = true; }
  toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); this.toastT = 3.2; this.vrToast = t; this.dirty = true; }
  hint(k) { this.wantHint = k; }
  prompt(t, k = 0) { this.pr = t; this.pk = k; this.prT = .12; }
  update(dt, g) {
    if ((g.mask || (this.t > 0 ? this.cur?.[2] : this.q[0]?.[2] || this.cur)) && (this.t -= dt) <= 0) {   // the radio is in the helmet: calls wait until it is back on
      const n = g.mask || this.q[0]?.[2] ? this.q.shift() : null; if (n) { $('say').classList.toggle('face', !!n[2]); this.cur = n; this.t = 1.7 + n[1].length * .052; $('who').textContent = n[0]; $('txt').textContent = n[1]; $('say').classList.add('on'); g.sound.play('radio'); this.dirty = true; } else if (this.cur) { this.cur = null; $('say').classList.remove('on'); this.dirty = true; } }
    if (this.titleT > 0 && (this.titleT -= dt) <= 0) { $('banner').classList.remove('on'); this.vrTitle = ''; this.dirty = true; }
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) { $('toast').classList.remove('on'); this.vrToast = ''; this.dirty = true; }
    this.prT -= dt; const on = this.prT > 0; if (on !== this.prOn || on && this.pr !== this.prL) { this.prOn = on; this.prL = this.pr; $('prompt').classList.toggle('on', on); $('ptxt').textContent = this.pr; $('prompt').classList.toggle('nokey', this.pr.startsWith('Slingshot')); this.dirty = true; } if (on) $('pbar').style.width = (this.pk || 0) * 100 + '%';
    const o = g.story.text || (g.nextMission ? `Next: ${g.nextMission.name}` : 'The city is yours'), s = g.story.status; if (o !== this.obj) { this.obj = o; $('obj').textContent = o; this.dirty = true; } if (s !== this.stat) { this.stat = s; $('stat').textContent = s; this.dirty = true; }
    $('hp').style.width = g.player.hp + '%'; $('ch').style.width = g.player.charge + '%'; $('ch').parentNode.classList.toggle('full', g.player.charge >= 100); $('gr').style.width = (1 - g.grime) * 100 + '%';
    const b = g.boss; $('boss').classList.toggle('on', !!b); if (b) $('bb').style.width = b.frac * 100 + '%';
  }
  // ---- map
  bake(city) {
    const s = 10, W = 560, H = 840, x0 = -1300, z0 = -4200, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), hm = city.raster();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const wx = x0 + (i + .5) * s, wz = z0 + (j + .5) * s, h = hm.H[(j * 2) * hm.w + i * 2]; let c = [28, 74, 80];
      if (isLand(wx, wz)) { const rx = Math.abs(((wx + 90) % AV + AV) % AV - 90), rz = Math.abs(((wz + 45) % ST + ST) % ST - 45), pk = wx > PARK.x0 && wx < PARK.x1 && wz > PARK.z0 && wz < PARK.z1; c = pk ? [96, 128, 78] : rx < 15 || rz < 6 ? [226, 214, 186] : [168, 160, 140]; }
      if (h > 0) { const k = Math.min(1, h / 260); c = [150 - k * 95, 146 - k * 72, 128 - k * 50]; }
      const o = (j * W + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); this.map = c; this.mx = $('mini').getContext('2d');
  }
  px(x, z) { return [(x + 1300) / 10, (z + 4200) / 10]; }
  mini(g) {
    const c = this.mx, S = 176, k = 2.3, [px, pz] = this.px(g.player.pos.x, g.player.pos.z); c.save(); c.fillStyle = '#1c4a50'; c.fillRect(0, 0, S, S); c.translate(S / 2, S / 2); c.rotate(g.yaw - Math.PI); c.scale(k, k); c.translate(-px, -pz); c.imageSmoothingEnabled = true; c.drawImage(this.map, 0, 0); c.restore();
    const dot = (x, z, col, r) => { let [a, b] = this.px(x, z); a = (a - px) * k; b = (b - pz) * k; const q = g.yaw - Math.PI; let u = a * Math.cos(q) - b * Math.sin(q), v = a * Math.sin(q) + b * Math.cos(q); const n = Math.hypot(u, v), m = S / 2 - 9; if (n > m) { u *= m / n; v *= m / n; } c.fillStyle = col; c.strokeStyle = '#10282b'; c.lineWidth = 2; c.beginPath(); c.arc(S / 2 + u, S / 2 + v, r, 0, 7); c.fill(); c.stroke(); };
    for (const b of g.buoys) if (!b.got && Math.hypot(b.p[0] - g.player.pos.x, b.p[2] - g.player.pos.z) < 420) dot(b.p[0], b.p[2], '#7fe0d0', 3.5); for (const e of g.foes.list) if (e.alive) dot(e.pos.x, e.pos.z, '#e2552b', 4); for (const f of g.net.list) dot(f.pos.x, f.pos.z, f.peer === g.net.it ? '#ff4a2e' : f.color, 5.5); for (const m of g.marks) dot(m[0], m[2], '#ffc24a', 6);
    // home is always on the dial, pinned to the edge when it is far away
    { let a = (HOUSE.door.x - g.player.pos.x) / 10 * k, b = (-133 - g.player.pos.z) / 10 * k; const q = g.yaw - Math.PI; let u = a * Math.cos(q) - b * Math.sin(q), v = a * Math.sin(q) + b * Math.cos(q); const n = Math.hypot(u, v), m = S / 2 - 15; if (n > m) { u *= m / n; v *= m / n; } this.house(c, S / 2 + u, S / 2 + v, 9); }
    c.fillStyle = '#fff8e6'; c.strokeStyle = '#10282b'; c.lineWidth = 2; c.beginPath(); c.moveTo(S / 2, S / 2 - 9); c.lineTo(S / 2 + 6.5, S / 2 + 7); c.lineTo(S / 2, S / 2 + 3.5); c.lineTo(S / 2 - 6.5, S / 2 + 7); c.closePath(); c.fill(); c.stroke();
  }
  house(c, x, y, s) { c.save(); c.translate(x, y); c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 1.1, -s * .05); c.lineTo(s * .72, -s * .05); c.lineTo(s * .72, s * .85); c.lineTo(-s * .72, s * .85); c.lineTo(-s * .72, -s * .05); c.lineTo(-s * 1.1, -s * .05); c.closePath(); c.lineWidth = s * .42; c.strokeStyle = '#10282b'; c.stroke(); c.fillStyle = '#9fd4f5'; c.fill(); c.fillStyle = '#10282b'; c.fillRect(-s * .2, s * .2, s * .4, s * .65); c.restore(); }
  big(g) {
    const e = $('mapc'), c = e.getContext('2d'); e.width = 560; e.height = 840; c.drawImage(this.map, 0, 0); c.font = '700 25px "Saira Condensed",sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
    const lab = (t, x, z, col = '#fff8e6') => { const [a, b] = this.px(x, z); c.lineWidth = 4; c.strokeStyle = '#10282b'; c.strokeText(t, a, b); c.fillStyle = col; c.fillText(t, a, b); }, dot = (x, z, col, r) => { const [a, b] = this.px(x, z); c.fillStyle = col; c.strokeStyle = '#10282b'; c.lineWidth = 2; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); c.stroke(); };
    for (const b of g.buoys) dot(b.p[0], b.p[2], b.got ? '#7fe0d0' : '#3f6d6d', b.got ? 4.5 : 3); lab('Manhattan', -20, 1500); lab('Queens', 3100, 800); lab('The park', 0, -1330); lab('Queens Crossing', 1390, -560); lab('Downtown', 40, 3250);
    this.house(c, ...this.px(2410, -133), 17); lab('Home', 2430, 220, '#bfe4fb'); dot(2018, -154, '#7a8f8a', 5); lab('Laundry', 1500, 260); dot(270, 360, '#1d3a3d', 7); lab('Almanac Spire', 270, 290); for (const m of g.marks) dot(m[0], m[2], '#ffc24a', 9); dot(g.player.pos.x, g.player.pos.z, '#ffffff', 7); for (const f of g.net.list) { dot(f.pos.x, f.pos.z, f.color, 8); lab(f.name, f.pos.x, f.pos.z - 120, f.color); } if (Math.hypot(g.player.pos.x - 2410, g.player.pos.z + 133) > 420) lab('You', g.player.pos.x, g.player.pos.z - 110);
  }
}
// canvas panels used inside the headset
export class Panel {
  constructor(w, h, mw) { this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mw * h / w), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, toneMapped: false })); this.mesh.renderOrder = 60; }
  text(t, x, y, w, size, col = '#f2ead8', weight = 600) { const c = this.x; c.font = `${weight} ${size}px "Saira Condensed",sans-serif`; c.fillStyle = col; let l = ''; for (const k of String(t).split(' ')) { if (c.measureText(l + k).width > w && l) { c.fillText(l, x, y); y += size * 1.15; l = ''; } l += k + ' '; } c.fillText(l, x, y); return y + size * 1.2; }
}
