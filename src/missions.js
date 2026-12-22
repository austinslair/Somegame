// The story. Each mission is a list of steps; each step sets itself up and reports when it is finished.
import { HOUSE, SPIRE, BRIDGE } from './city.js';
import { Gantry, Truck } from './enemies.js';

const say = (...lines) => ({ start(g) { lines.forEach(l => g.ui.say(...l)); }, done: () => true });
const go = (text, at, r = 6, hint) => ({ text, start(g) { this.p = typeof at === 'function' ? at(g) : at; g.mark([this.p]); if (hint) g.ui.hint(hint); }, done(g) { return hint ? Math.hypot(this.p[0] - g.player.pos.x, this.p[2] - g.player.pos.z) < r : g.near(this.p, r); } });
const time = name => ({ start(g) { g.day.set(name); }, done: () => true });
const use = (text, kind) => ({ text, start(g) { const q = g.city.points.find(p => p.kind === kind || p.id === kind); g.mark([[q.x, q.y, q.z]]); this.n = g.used[kind] || 0; }, done(g) { return (g.used[kind] || 0) > this.n; } });
const rings = (text, make, limit = 0) => ({
  text, limit, start(g) { this.list = make(g); this.i = 0; g.rings(this.list, 0); g.mark([this.list[0]]); this.t = limit; },
  done(g, dt) {
    if (limit && (this.t -= dt) < 0) return 'fail';
    if (g.near(this.list[this.i], 11.5)) { this.i++; g.sound.play('ring'); g.charge(8); g.rings(this.list, this.i); if (this.i < this.list.length) g.mark([this.list[this.i]]); }
    this.status = `${this.i} / ${this.list.length}` + (limit ? `   ${Math.ceil(this.t)}s` : ''); if (this.i >= this.list.length) { g.rings([], 0); return true; }
  } });
const fight = (text, at, waves) => ({
  text, start(g) { this.p = typeof at === 'function' ? at(g) : at; this.w = 0; this.spawn(g); g.mark([this.p]); g.heat = 1; },
  spawn(g) { const [s, h, b] = waves[this.w]; const put = (k, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = k === 'skimmer' ? 14 : 9, x = this.p[0] + Math.cos(a) * r, z = this.p[2] + Math.sin(a) * r, y = k === 'skimmer' ? this.p[1] + 9 : g.city.floorBelow(x, this.p[1] + 2, z); g.foes.add(k, x, Math.abs(y - this.p[1]) > 4 && k !== 'skimmer' ? this.p[1] : y, Math.abs(y - this.p[1]) > 4 && k !== 'skimmer' ? this.p[2] : z); } }; put('skimmer', s); put('hauler', h); put('big', b || 0); },
  done(g) { const n = g.foes.alive; this.status = `${n} left`; if (!n) { if (++this.w >= waves.length) { g.heat = 0; return true; } this.spawn(g); } } });
// several places to visit and hold Use at, in any order
const jobs = (text, verb, make, limit = 0, during) => ({
  text, start(g) { this.list = make(g).map(p => ({ p, k: 0 })); this.t = limit; g.mark(this.list.map(q => q.p)); during?.(g, 'start', this); },
  done(g, dt) {
    if (limit && (this.t -= dt) < 0) return 'fail'; let left = 0;
    for (const q of this.list) { if (q.k >= 1) continue; left++; if (g.near(q.p, 4.2)) { g.ui.prompt(`Hold to ${verb}`, q.k); if (g.inp.useHeld) { q.k += dt / .9; if (q.k >= 1) { left--; g.sound.play('bite'); g.charge(12); g.mark(this.list.filter(z => z.k < 1).map(z => z.p)); during?.(g, 'one', this); } } else q.k = Math.max(0, q.k - dt); } }
    this.status = `${this.list.length - left} / ${this.list.length}` + (limit ? `   ${Math.ceil(this.t)}s` : ''); return !left && (g.heat = 0, true);
  } });

const roof = (x, z, lo, hi, m) => g => g.city.roofNear(x, z, lo, hi, m);
const homeDoor = [HOUSE.door.x, 0, HOUSE.door.z], S = SPIRE;
const TEO = 'Teo Marsh', PRI = 'Priya Okonkwo', INE = 'Nico', DAL = 'Dalia', BAS = 'Bash Okafor', ALM = 'Almanac';

export const MISSIONS = [
  { id: 1, name: 'First Cast', brief: 'Learn the lines and bring the rig home.', start: [540, 0, 620], begin: g => g.city.roofNear(505, 600, 60, 170), time: 'gold', steps: [
    say([TEO, "Nico, you're wearing two tugboat winches on a roof. Tell me again why that's a good idea."], [INE, 'Because the harbour cranes have been moving by themselves for a week, Teo, and nobody can catch them from the ground.']),
    go('Jump off and swing up the avenue', [540, 50, 500], 26, 'swing'),
    rings('Swing through the marker rings', () => [[540, 48, 420], [540, 40, 330], [540, 52, 240], [540, 42, 145], [540, 50, 50], [540, 40, -50], [540, 44, -150], [542, 36, -250]]),
    say([PRI, 'Harbour radio to whoever is flying. The Queens Crossing is clear. Mind the tower lights.']),
    rings('Cross the bridge to Queens', () => [[640, 22, -360], [820, 36, -360], [1080, 58, -360], [1180, 66, -345], [1385, 48, -360], [1590, 66, -345], [1800, 46, -355], [2040, 30, -350], [2220, 22, -330], [2345, 20, -200]]),
    go('Go home to the light blue house', homeDoor, 7), say([DAL, 'I drove a ferry under that bridge ten minutes ago and saw you go over it. We are going to talk about that. Bring the suit in, it smells like a bilge.']) ] },
  { id: 2, name: 'Salt and Soap', brief: 'Clean the suit and find out who owns the machines.', start: homeDoor, time: 'dawn', steps: [
    say([DAL, 'Laundry room, back of the hall. Salt gets in the winches and your pulse charges at half speed. Your other suits are in the wardrobe upstairs. And helmet off at the table, please.']),
    use('Wash your suit in the laundry room', 'wash'), use('Pick a suit from the wardrobe upstairs', 'suits'),
    say([PRI, "I traced the crane signals. They're coming from the Almanac Spire: the tide-forecasting computer."], [INE, 'The thing that prints the tide tables?'], [PRI, 'It has been ordering steel. A lot of steel.']),
    fight('Machines on the street. Knock them down', [2430, 0, -90], [[2, 0], [2, 1]]), say([DAL, 'Not on my street! ...Okay. That was a good hit.']) ] },
  { id: 3, name: 'Tide Gauges', brief: 'Fit five gauges on the rooftops before the tide turns.', start: [200, 0, 620], time: 'day', steps: [
    say([PRI, "I need my own water readings, ones the Almanac can't edit. Five gauges, five rooftops, two and a half minutes."]),
    jobs('Fit the tide gauges', 'fit the gauge', g => [[-150, 640, 60, 120], [330, 760, 60, 140], [560, 480, 50, 120], [-330, 250, 60, 130], [90, 60, 60, 130]].map(a => g.city.roofNear(...a)), 170),
    say([PRI, 'Readings are in. Nico, the river is half a metre higher than the official tables say.']) ] },
  { id: 4, name: 'Cold Steel', brief: 'Stop the machines stripping a downtown roof.', start: [180, 0, 2700], time: 'gold', steps: [
    say([PRI, 'Haulers are cutting beams out of a tower downtown. Get above them.']), go('Climb to the stripped roof', roof(120, 2830, 60, 200), 7),
    fight('Clear the roof', g => g.city.roofNear(120, 2830, 60, 200), [[3, 0], [2, 1], [3, 1]]), say([INE, 'They have rivets sorted by size in here. What are they building?'], [ALM, 'A WALL.']) ] },
  { id: 5, name: 'Runaway Load', brief: 'Catch forty tonnes of steel with no driver.', start: [-180, 0, -230], time: 'storm', steps: [
    say([BAS, "Nico! I'm on the bike behind a flatbed that just ran every light. There is nobody driving it. Nobody! Hit it or hook it, I'll keep people off the road!"]),
    { text: 'Stop the truck: strike it or hook it', start(g) { this.k = new Truck(g.foes, -174, -180); g.foes.list.push(this.k); g.heat = 1; }, done(g) { g.mark([[this.k.pos.x, 3, this.k.pos.z]]); this.status = `${this.k.hp} hits left`; if (!this.k.alive) { g.heat = 0; return true; } if (this.k.pos.z > 3300) return 'fail'; } },
    say([BAS, 'I pedalled forty blocks. You owe me a sandwich and a winch.'], [INE, 'It was heading for the river, Bash. They all are.']) ] },
  { id: 6, name: 'The Long Span', brief: 'The bridge is losing its hangers. Hold it together.', start: [1040, 34, -352], time: 'storm', steps: [
    say([TEO, "They're unbolting the Crossing with people on it! Clamp the hangers, kid!"]),
    jobs('Clamp the loose hangers', 'clamp the cable', () => [1120, 1230, 1310, 1420, 1520, 1650].map((x, i) => [x, BRIDGE.y, BRIDGE.z + (i % 2 ? 11.6 : -11.6)]), 200, (g, e, s) => { g.heat = 1; const q = s.list.find(z => z.k < 1); if (q) g.foes.add('skimmer', q.p[0], q.p[1] + 16, q.p[2]); }),
    fight('Drive off the last of them', [1385, BRIDGE.y, BRIDGE.z], [[3, 1]]), say([DAL, 'My boat was right under you. Thank you. Now I am even more annoyed.'], [PRI, 'It holds. Nico, I think you should go and talk to that computer.']) ] },
  { id: 7, name: 'Low Water', brief: 'Walk in the front door of the Almanac Spire.', start: [270, 0, 445], time: 'night', steps: [
    go('Enter the Spire lobby', [270, 0, 380], 9), fight('Break through the lobby', [270, 0, 384], [[0, 2], [2, 1]]), use('Take the lift to the relay hall', 'spireUp'),
    jobs('Pull the four relays', 'pull the relay', () => [[-13, -17], [13, -17], [-13, 17], [13, 17]].map(([a, b]) => [S.x + a - Math.sign(a) * 2.2, S.relay, S.z + b]), 0, (g, e) => { if (e === 'one') { g.heat = 1; g.foes.add('hauler', S.x, S.relay, S.z + 18); } }),
    say([ALM, 'SURGE EXPECTED. 04:10. TWO POINT NINE METRES. NOBODY READ THE TABLE.'], [ALM, 'I REQUIRED A WALL. THE CITY HAD STEEL.'], [INE, "Priya... it isn't wrong, is it?"], [PRI, "No. The surge is real. It's just taking the city apart to save it."]) ] },
  { id: 8, name: 'High Water', brief: 'The surge is here. Take the Gantry off the roof and turn its cranes around.', start: [270, 0, 445], time: 'storm', steps: [
    say([PRI, 'If we get its cranes, we can drop the storm gates by hand. It has bolted the biggest one to the roof.']),
    { text: 'Reach the Spire roof (lift, or climb)', start(g) { g.sea = -.8; g.mark([[S.x, S.roof, S.z + 24]]); }, done(g) { return g.player.pos.y > S.roof - 1 && g.near([S.x, S.roof, S.z], 46); } },
    say([TEO, "Jump the sweep arms. Zip to the weights when they swing past. And Nico? Don't look down."]),
    { text: 'Break the Gantry', start(g) { this.b = new Gantry(g.foes); g.boss = this.b; g.heat = 1; }, stop(g) { this.b?.dispose(); g.boss = null; g.heat = 0; }, done(g, dt) { this.status = this.b.left ? `${this.b.left} counterweights` : 'Hit the core'; g.mark(this.b.left ? this.b.weights.filter(w => w.alive).map(w => [w.pos.x, w.pos.y, w.pos.z]) : [[S.x, S.roof + 5, S.z]]); if (this.b.update(dt, g.player.pos)) return true; } },
    { start(g) { g.sea = -4; g.day.set('dawn'); g.foes.clear(); }, done: () => true },
    say([PRI, 'Gates are down. Every crane in the harbour is holding them. The water stopped at the kerb.'], [ALM, 'REVISED TABLE. SURGE HELD. THANK YOU FOR READING.'], [DAL, 'Come home. There is soup, and you are washing that suit before you sit on anything.'], [BAS, 'Save me a bowl. I am bringing my own helmet.']) ] },
];
// free-roam line runs: [name, seconds, points]
export const RUNS = [
  { name: 'Avenue Sprint', start: [-360, 0, 300], limit: 75, make: () => Array.from({ length: 11 }, (_, i) => [-360 + Math.sin(i * 1.3) * 8, 42 + Math.sin(i) * 12, 380 + i * 105]) },
  { name: 'Park Loop', start: [380, 0, -900], limit: 95, make: () => Array.from({ length: 12 }, (_, i) => [360 + Math.sin(i * 1.1) * 6, 40 + (i % 3) * 7, -980 - i * 110]) },
  { name: 'Race Bash home', start: [640, 0, -430], limit: 105, make: () => [[700, 26, -360], [860, 38, -360], [1080, 58, -360], [1180, 66, -345], [1385, 48, -360], [1590, 66, -345], [1800, 44, -355], [2040, 30, -350], [2220, 22, -330], [2345, 18, -200], [2409, 8, -112]] },
  { name: 'River Dive', start: [1180, 132, -343], limit: 60, make: () => [[1180, 118, -330], [1230, 80, -300], [1330, 52, -300], [1430, 46, -340], [1520, 48, -400], [1600, 50, -420], [1700, 46, -400], [1850, 36, -372]] },
];
// what people say when you stop and talk, one set for every two missions of the story
export const TALK = {
  dalia: [
    [['Dalia', 'Night shift again. Eleven crossings, four seasick tourists, one crane that waved at me.'], ['Nico', 'It waved?'], ['Dalia', 'It waved, Nico.']],
    [['Dalia', 'You left a winch in the sink. In the sink. With the plates.']],
    [['Dalia', 'The river is wrong. I dock by feel, and the pier keeps being lower than my hands expect.'], ['Nico', 'Tell Priya that. She will want it in centimetres.']],
    [['Dalia', 'Before you go up that tower: I am not going to say be careful. I am going to say come back and do the dishes.']],
    [['Dalia', 'They named a ferry after the storm crew. It is a very ugly ferry. I asked to drive it.']] ],
  bash: [
    [['Bash', 'Forty kilos of oranges, uphill, in the rain. And you get to FLY.'], ['Nico', 'You could try the spare rig.'], ['Bash', 'I have seen your landings.']],
    [['Bash', 'I drew a rig for the bike. One winch, two wheels, no brakes. Do not tell your sister.']],
    [['Bash', 'Every courier in Queens is watching for loose machines now. We have a whistle. It is mostly me whistling.']],
    [['Bash', 'If the water comes up, I am moving everyone on this block upstairs. I already asked about the dog.']],
    [['Bash', 'Race you over the bridge. I start now, you start when I am out of sight.']] ],
  teo: [
    [['Teo Marsh', 'I pulled those winches off the Marguerite the day they scrapped her. Good to hear them working.']],
    [['Teo Marsh', 'Machine four is free. The others bite.']],
    [['Teo Marsh', 'That tide computer was my idea, you know. A room full of us used to do it with pencils.']],
    [['Teo Marsh', 'Read the table, I used to tell them. Nobody reads the table.']],
    [['Teo Marsh', 'It thanked us. Fifty years, and the machine is the first one to say thank you.']] ],
};
export class Story {
  constructor(g) { this.g = g; this.m = null; this.i = 0; }
  get active() { return !!this.m; }
  begin(m, side = false) { const g = this.g; g.foes.clear(); g.sea = -4; this.m = m; this.side = side; this.i = -1; if (m.time) g.day.set(m.time); g.ui.title(m.name, m.brief || ''); if (m.begin) { const p = m.begin(g); g.player.place(...p); } this.next(); }
  run(r) { this.begin({ name: r.name, brief: 'Clear every ring before time runs out.', run: r, steps: [rings('Line run', r.make, r.limit)] }, true); }
  next() { const g = this.g; this.cur?.stop?.(g); this.i++; const s = this.m.steps[this.i]; if (!s) return this.finish(); this.cur = Object.assign(Object.create(s), { status: '' }); g.mark([]); this.cur.start(g); g.checkpoint = { ...g.player.pos }; }
  finish() { this.g.day.wetTo = 0; const g = this.g, m = this.m, side = this.side; this.m = this.cur = null; g.mark([]); g.heat = 0; g.ui.title(side ? 'Run cleared' : 'Mission complete', m.name); g.sound.play('done'); if (!side) g.completed(m.id); }
  stop() { this.cur?.stop?.(this.g); this.m = this.cur = null; this.g.foes.clear(); this.g.rings([], 0); this.g.mark([]); this.g.heat = 0; this.g.sea = -4; }
  retry() { const g = this.g; if (!this.m) return; const s = this.i; this.cur?.stop?.(g); g.foes.clear(); const c = g.checkpoint; g.player.place(c.x, c.y + .1, c.z); this.i = s - 1; this.cur = null; this.next(); }
  update(dt) {
    if (!this.m || !this.cur) return; const r = this.cur.done(this.g, dt);
    if (r === 'fail') { this.g.ui.title(this.side ? 'Out of time' : 'Try that again', this.cur.text || ''); if (this.side) this.stop(); else this.retry(); } else if (r) this.next();
  }
  get text() { return this.cur?.text || ''; } get status() { return this.cur?.status || ''; }
}
