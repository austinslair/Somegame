// All sound is synthesised here: wind, winches, hits, and a slow generative score that thickens with danger.
export class Sound {
  constructor() { this.on = false; this.vol = .8; this.music = .5; this.heat = 0; }
  start() {
    if (this.on) { this.c.resume?.(); return; }
    try { this.c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.c; this.on = true; this.out = c.createGain(); this.out.gain.value = this.vol; const lim = c.createDynamicsCompressor(); this.out.connect(lim).connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const w = c.createBufferSource(); w.buffer = n; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.Q.value = .7; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.out); w.start();
    const sn = c.createBufferSource(); sn.buffer = n; sn.loop = true; sn.playbackRate.value = .5; this.sf = c.createBiquadFilter(); this.sf.type = 'bandpass'; this.sf.Q.value = 7; this.sg = c.createGain(); this.sg.gain.value = 0; sn.connect(this.sf).connect(this.sg).connect(this.out); sn.start();   // cord under load
    this.mg = c.createGain(); this.mg.gain.value = this.music * .3; this.mg.connect(this.out); const dl = c.createDelay(1), fb = c.createGain(); dl.delayTime.value = .42; fb.gain.value = .38; this.echo = c.createGain(); this.echo.gain.value = .5; this.echo.connect(dl).connect(fb).connect(dl); dl.connect(this.mg);
    this.bar = 0; this.next = c.currentTime + .3;
  }
  tone(f, len, type = 'sine', g = .2, slide = 0, when = 0, dest) { if (!this.on) return; const c = this.c, t = when || c.currentTime, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(a).connect(dest || this.out); o.start(t); o.stop(t + len + .05); return a; }
  hiss(f, len, g = .2, q = 1, type = 'bandpass', slide = 1) { if (!this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * slide, t + len); b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(b).connect(a).connect(this.out); s.start(t, Math.random()); s.stop(t + len + .05); }
  play(k, x = 1) {
    if (!this.on) return;
    if (k === 'line') { this.tone(150, .16, 'sawtooth', .07, 2.6); for (let i = 0; i < 4; i++) this.tone(900 - i * 90, .03, 'square', .025, 0, this.c.currentTime + i * .028); }   // winch ratchet
    else if (k === 'bite') { this.tone(620, .12, 'triangle', .14, .6); this.hiss(2600, .06, .12); }
    else if (k === 'release') this.tone(320, .18, 'triangle', .08, .5);
    else if (k === 'zip') { this.tone(110, .45, 'sawtooth', .09, 3.4); this.hiss(900, .4, .1, 1, 'bandpass', 3); }
    else if (k === 'jump') this.hiss(500, .14, .1, .8, 'bandpass', 2);
    else if (k === 'land') { this.tone(90, .16, 'sine', Math.min(.4, .05 * x * .3), .5); this.hiss(260, .12, Math.min(.3, .02 * x)); }
    else if (k === 'hit') { this.tone(190, .14, 'square', .14, .35); this.hiss(1700, .09, .28, .8); }
    else if (k === 'break') { this.hiss(800, .5, .34, .6, 'lowpass', .2); this.tone(420, .4, 'sawtooth', .1, .12); }
    else if (k === 'hurt') { this.tone(140, .25, 'sawtooth', .16, .5); }
    else if (k === 'aim') this.tone(1250, .1, 'square', .035);
    else if (k === 'bolt') this.tone(700, .22, 'sawtooth', .06, .3);
    else if (k === 'pulse') { this.tone(60, .7, 'sine', .4, .5); this.hiss(400, .6, .25, .6, 'bandpass', 4); }
    else if (k === 'ring') { this.tone(660, .25, 'triangle', .12); this.tone(990, .35, 'triangle', .1, 0, this.c.currentTime + .07); }
    else if (k === 'buoy') [440, 554, 659, 880].forEach((f, i) => this.tone(f, .7, 'sine', .1, 0, this.c.currentTime + i * .09));
    else if (k === 'done') [294, 370, 440, 587, 740].forEach((f, i) => this.tone(f, .9, 'triangle', .12, 0, this.c.currentTime + i * .13));
    else if (k === 'radio') { this.hiss(2100, .07, .06, 4); this.tone(1050, .05, 'square', .02); }
    else if (k === 'wash') this.hiss(500, 2.2, .18, .8, 'bandpass', 1.8);
    else if (k === 'splash') this.hiss(700, .8, .35, .5, 'lowpass', .3);
    else if (k === 'sling') { this.tone(95, .5, 'sawtooth', .16, 4); this.tone(210, .35, 'triangle', .2, .4); this.hiss(700, .6, .22, .7, 'bandpass', 3); }
    else if (k === 'clang') { this.tone(310, .22, 'square', Math.min(.12, .012 * x), .8); this.tone(733, .3, 'triangle', Math.min(.12, .012 * x), .97); this.hiss(1900, .08, Math.min(.2, .02 * x)); }
    else if (k === 'key') this.hiss(3200, .025, .05, 2);
    else if (k === 'shutter') { this.hiss(4200, .04, .16, 1.5); setTimeout(() => this.hiss(2600, .05, .14, 1.5), 70); }
    else if (k === 'bend') this.tone(240, .07, 'triangle', .06, .7);
    else if (k === 'grab') this.hiss(360, .09, .09, 1.2);
    else if (k === 'mantle') this.hiss(500, .2, .12, .8, 'bandpass', 2);
    else if (k === 'latch') { this.hiss(3200, .03, .1 * x); this.tone(1150, .035, 'square', .035 * x, .7); }
    else if (k === 'shut') { this.hiss(260, .13, .3 * x, 1.2, 'lowpass', .6); this.tone(96, .14, 'sine', .3 * x, .6); this.hiss(3000, .03, .08 * x); }
    else if (k === 'stop' || k === 'knock') { this.hiss(420, .07, .16 * x, 1.2, 'lowpass', .6); this.tone(150, .07, 'triangle', .1 * x, .6); }
    else if (k === 'creak') this.tone(310 + Math.random() * 90, .16, 'sawtooth', .008 * x, 1.18);
    else if (k === 'rub') this.hiss(760 + Math.random() * 160, .13, .055 * x, 2, 'bandpass', 1.1);
    else if (k === 'window') { this.hiss(420, .32, .12, 3, 'bandpass', 1.6); this.tone(170, .1, 'triangle', .12, .6); }
    else if (k === 'maskOn') { this.hiss(900, .16, .14, 1); this.tone(520, .1, 'sine', .06, 1.5, this.c.currentTime + .1); this.tone(1040, .16, 'sine', .05, 0, this.c.currentTime + .2); }
    else if (k === 'maskOff') { this.hiss(1500, .3, .13, .8, 'bandpass', .35); this.tone(700, .16, 'sine', .05, .5); }
    else if (k === 'lift') { this.tone(520, .3, 'sine', .1); this.tone(660, .4, 'sine', .1, 0, this.c.currentTime + .18); }
  }
  update(speed, air, load = 0) {
    if (!this.on) return; const c = this.c, t = c.currentTime; this.out.gain.setTargetAtTime(this.vol, t, .1); this.mg.gain.setTargetAtTime(this.music * .55, t, .3);
    this.wg.gain.setTargetAtTime(Math.min(.32, (speed / 62) ** 2 * .42) + (air ? .015 : .004), t, .15); this.wf.frequency.setTargetAtTime(260 + speed * 19, t, .12);
    { const k = Math.min(1, load / 70); this.sg.gain.setTargetAtTime(k * k * .5, t, .06); this.sf.frequency.setTargetAtTime(170 + k * 420, t, .05); }
    while (this.next < t + .4) this.#bar();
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
