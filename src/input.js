// Keyboard + mouse, touch and gamepad all fill the same small state object.
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'swing', ShiftRight: 'swing', KeyE: 'zip', KeyJ: 'strike', KeyF: 'yank', KeyQ: 'pulse', KeyC: 'dive', KeyX: 'dodge', KeyR: 'use', KeyH: 'mask', KeyG: 'place', KeyV: 'sling', KeyT: 'tie', KeyM: 'map', KeyB: 'phone', KeyN: 'ball', KeyL: 'lock', KeyP: 'pause', Escape: 'pause' };
export class Input {
  constructor(el, ui) {
    this.el = el; this.down = {}; this.hit = {}; this.lx = 0; this.ly = 0; this.sx = 0; this.sy = 0; this.sens = 1; this.touch = false; this.lookT = 9; this.enabled = false; this.pad = {};
    addEventListener('keydown', e => { const k = KEYS[e.code]; if (!k) return; if (this.enabled && e.code !== 'Escape') e.preventDefault(); if (!e.repeat) this.press(k); });
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) this.down[k] = false; });
    addEventListener('blur', () => { this.down = {}; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('mousedown', e => {
      if (!this.enabled) return; if (document.pointerLockElement !== el && !this.drag) { try { el.requestPointerLock()?.catch?.(() => { this.drag = true; }); } catch { this.drag = true; } if (e.button === 0 && !this.locked) { this.locked = true; return; } }
      if (e.button === 0) this.press('strike'); if (e.button === 2) this.press('swing'); this.dragging = true;
    });
    addEventListener('mouseup', e => { if (e.button === 2) this.down.swing = false; if (e.button === 0) this.down.strike = false; this.dragging = false; });
    addEventListener('mousemove', e => { if (this.enabled && (document.pointerLockElement === el || this.drag && this.dragging)) this.look(e.movementX, e.movementY, .0024); });
    document.addEventListener('pointerlockerror', () => { this.drag = true; });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== el && this.enabled && !this.drag && this.locked) { this.locked = false; ui.onUnlock?.(); } });
    // touch: left half moves, right half looks
    const st = {}; const root = document.getElementById('touch'), nub = document.getElementById('nub'), base = document.getElementById('stick');
    const onT = e => {
      if (!this.enabled) return; this.touch = true; document.body.classList.add('touch'); if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) {
        if (e.type === 'touchstart') { const left = t.clientX < innerWidth * .42; st[t.identifier] = { left, x: t.clientX, y: t.clientY }; if (left) { base.style.left = t.clientX + 'px'; base.style.top = t.clientY + 'px'; base.classList.add('on'); } }
        const s = st[t.identifier]; if (!s) continue;
        if (e.type === 'touchmove') { if (s.left) { let x = (t.clientX - s.x) / 52, y = (t.clientY - s.y) / 52; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } this.sx = x; this.sy = y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; } else { this.look(t.clientX - s.x, t.clientY - s.y, .0058); s.x = t.clientX; s.y = t.clientY; } }
        if (e.type === 'touchend' || e.type === 'touchcancel') { if (s.left) { this.sx = this.sy = 0; nub.style.transform = ''; base.classList.remove('on'); } delete st[t.identifier]; }
      }
    };
    for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) el.addEventListener(k, onT, { passive: false });
    root.querySelectorAll('button').forEach(b => {
      const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); this.press(k); b.classList.add('on'); });
      for (const v of ['pointerup', 'pointercancel']) b.addEventListener(v, () => { this.down[k] = false; b.classList.remove('on'); }); b.addEventListener('contextmenu', e => e.preventDefault());
    });
    if (matchMedia('(pointer:coarse)').matches) { this.touch = true; document.body.classList.add('touch'); }
  }
  press(k) { this.down[k] = true; this.hit[k] = true; }
  look(x, y, s) { this.lx += x * s * this.sens; this.ly += y * s * this.sens; this.lookT = 0; }
  take(k) { const h = this.hit[k]; this.hit[k] = false; return h; }
  poll(dt) {
    this.lookT += dt; const d = this.down; let x = (d.right ? 1 : 0) - (d.left ? 1 : 0) + this.sx, y = (d.down ? 1 : 0) - (d.up ? 1 : 0) + this.sy;
    const g = [...(navigator.getGamepads?.() || [])].find(g => g && g.mapping === 'standard'); 
    if (g) {
      const z = v => Math.abs(v) < .16 ? 0 : v; x += z(g.axes[0]); y += z(g.axes[1]); const a = z(g.axes[2]), b = z(g.axes[3]); if (a || b) this.look(a * Math.abs(a) * 3 * dt, b * Math.abs(b) * 2.2 * dt, 1);
      const map = { 0: 'jump', 1: 'dodge', 2: 'strike', 3: 'yank', 4: 'pulse', 5: 'dive', 6: 'zip', 7: 'swing', 9: 'pause', 8: 'map', 12: 'use', 11: 'mask', 10: 'sling', 13: 'place', 14: 'tie' };
      for (const [i, k] of Object.entries(map)) { const p = g.buttons[i]?.pressed; if (p && !this.pad[k]) this.press(k); if (!p && this.pad[k]) this.down[k] = false; this.pad[k] = p; }
    }
    const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } this.x = x; this.y = y;
    const L = [this.lx, this.ly]; this.lx = this.ly = 0; return L;
  }
  flush() { this.hit = {}; }
}
