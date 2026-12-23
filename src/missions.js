// The story. Each mission is a list of steps; each step sets itself up and reports when it is finished.
import { HOUSE, SPIRE, BRIDGE } from './city.js';
import { Gantry, Truck } from './enemies.js';

const say = (...lines) => ({ start(g) { lines.forEach(l => g.ui.say(...l)); }, done: () => true });
// spoken face to face or down the mask's radio, and waited for: use it for the moments that matter. Press use to move on.
const hear = (...lines) => ({ text: '', start(g) { this.t = 0; lines.forEach(l => g.ui.say(l[0], l[1], true)); }, done(g, dt) { this.t += dt; return this.t > .4 && !g.ui.q.some(l => l[2]) && !g.ui.cur?.[2]; } });
const run = f => ({ start(g) { f(g); }, done: () => true });
// take a picture with the phone's camera that has a certain thing in it
const photo = (text, tag, at, pre) => ({ text, start(g) { pre?.(g); this.p = typeof at === 'function' ? at(g) : at; this.n = g.shots?.[tag] || 0; g.want = { tag, p: this.p }; g.mark([this.p]); g.ui.toast(g.vr.on ? 'Take your phone from your hip and open Camera' : g.inp.touch ? 'Open Phone, then Camera' : 'Press B, then open Camera'); }, stop(g) { g.want = null; }, done(g) { if ((g.shots?.[tag] || 0) > this.n) { g.want = null; return true; } } });
const posted = (text, tag) => ({ text, start(g) { this.n = g.posts?.[tag] || 0; }, done(g) { return (g.posts?.[tag] || 0) > this.n; } });
// stand at one of two places and hold Use: the story remembers which
const choose = (text, key, make) => ({ text, start(g) { this.list = make(g).map(q => ({ ...q, k: 0 })); g.mark(this.list.map(q => q.p)); }, done(g, dt) { for (const q of this.list) if (g.near(q.p, 2.6)) { g.ui.prompt(`Hold to ${q.label}`, q.k); if (g.inp.useHeld) { q.k += dt / 1.4; if (q.k >= 1) { g.save[key] = q.v; g.sound.play('ring'); return true; } } else q.k = Math.max(0, q.k - dt); } } });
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
const fight = (text, at, waves, side = 0) => ({
  text, start(g) { this.p = typeof at === 'function' ? at(g) : at; this.w = 0; g.foes.side = side; this.spawn(g); g.mark([this.p]); g.heat = 1; },
  spawn(g) { const [s, h, b] = waves[this.w]; const put = (k, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = k === 'skimmer' ? 14 : 9, x = this.p[0] + Math.cos(a) * r, z = this.p[2] + Math.sin(a) * r, y = k === 'skimmer' ? this.p[1] + 9 : g.city.floorBelow(x, this.p[1] + 2, z); g.foes.add(k, x, Math.abs(y - this.p[1]) > 4 && k !== 'skimmer' ? this.p[1] : y, Math.abs(y - this.p[1]) > 4 && k !== 'skimmer' ? this.p[2] : z); } }; put('skimmer', s); put('hauler', h); put('big', b || 0); },
  done(g) { for (const e of g.foes.list) if (e.alive && e.mass !== 1e6 && Math.hypot(e.pos.x - this.p[0], e.pos.z - this.p[2]) > 130) { e.pos.set(this.p[0], this.p[1] + 6, this.p[2]); e.vel.set(0, 0, 0); }   // nobody wanders off and leaves you stuck
    const n = g.foes.alive; this.status = `${n} left`; if (!n) { if (++this.w >= waves.length) { g.heat = 0; return true; } this.spawn(g); } } });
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
const TEO = 'Teo Marsh', PRI = 'Priya Okonkwo', NIC = 'Nico', DAL = 'Dalia', BAS = 'Bash Okafor', ALM = 'Almanac', HAL = 'Corvin Hale', MUM = 'Mara Vance, recording';
const TOWER = g => g.city.roofNear(0, 3500, 40, 250), beside = (p, x, z) => [p[0] + x, p[1], p[2] + z];
export const CHAPTERS = { 1: 'Part one: The wrong water', 5: 'Part two: Two kinds of machine', 8: 'Part three: Read the table' };

// The story: ten years ago the harbour flooded and Mara Vance, who had seen it coming, did not come home. Her tide computer, Almanac, still runs.
// Now the cranes are moving at night. `after` is what lands on your phone when a mission ends: [who, text, [[reply, answer], ...]].
export const MISSIONS = [
  { id: 1, name: 'First Cast', brief: 'Two tugboat winches, one roof, no second opinion.', start: [540, 0, 620], begin: g => g.city.roofNear(505, 600, 60, 170), time: 'gold', steps: [
    say([TEO, "Nico. You are standing on a roof wearing two winches off a scrapped tug. Say one thing that will help me sleep."], [NIC, 'The harbour cranes have moved by themselves nine nights running. Somebody has to get close enough to see why.'], [TEO, 'That did not help.']),
    go('Jump off and swing up the avenue', [540, 50, 500], 26, 'swing'),
    rings('Swing through the marker rings', () => [[540, 48, 420], [540, 40, 330], [540, 52, 240], [540, 42, 145], [540, 50, 50], [540, 40, -50], [540, 44, -150], [542, 36, -250]]),
    say([PRI, 'Harbour radio to the person flying up the avenue. I am not going to ask. The Queens Crossing is clear, mind the tower lights.'], [NIC, 'Thank you, harbour radio. You did not see me.'], [PRI, 'See who?']),
    rings('Cross the bridge to Queens', () => [[640, 22, -360], [820, 36, -360], [1080, 58, -360], [1180, 66, -345], [1385, 48, -360], [1590, 66, -345], [1800, 46, -355], [2040, 30, -350], [2220, 22, -330], [2345, 20, -200]]),
    say([MUM, '...oh four ten. Two point nine metres. Read the table...'], [NIC, 'Priya? Who was that on the line?'], [PRI, 'Nobody else is on this channel, Nico. Nobody has been for ten years.']),
    go('Go home to the light blue house', homeDoor, 7), hear([DAL, 'You flew over my ferry. I had forty passengers pointing at you.'], [NIC, "Dalia, I heard Mum's voice. On the winch radio. Reading out a tide."], [DAL, '...Come inside. And bring the suit, it smells like a bilge.'])],
    after: [[DAL, "Did you really hear her? Don't say it to be kind.", [['I really heard her.', 'Then we find out where it is coming from. Together. But you eat first.'], ['I am not sure any more.', 'You went white as a sheet. You were sure. Get some sleep.']]]] },
  { id: 2, name: 'Salt and Soap', brief: 'Wash the suit. Learn the phone. Defend the bins.', start: homeDoor, time: 'dawn', steps: [
    say([DAL, 'Laundry is at the back of the hall. Salt gets into the winches and your pulse charges at half speed. Your other suits are in the wardrobe upstairs.']),
    use('Wash your suit in the laundry room', 'wash'), use('Pick a suit from the wardrobe upstairs', 'suits'),
    say([PRI, "I traced that voice. It is coming from the Almanac Spire. From the tide computer."], [NIC, 'Mum built that computer.'], [TEO, 'She and I both did, kid. She taught it to talk. I taught it to swear, but they took that part out.']),
    photo('Take a picture of the machines on the street', 'machine', [2430, 0, -90], g => { for (const x of [2426, 2433]) { const e = g.foes.add('hauler', x, 0, -92); e.stun = 1e9; e.hp = 1e9; } }),
    run(g => { for (const e of g.foes.list) { e.stun = 0; if (e.hp > 99) e.hp = 5; } }),
    fight('Knock the machines down', [2430, 0, -90], [[2, 0], [2, 1]]), hear([DAL, 'Not on my street! ...All right. That was a good hit.'], [NIC, 'They were not after us. They were taking the railings.'])],
    after: [[BAS, 'BRO. You took a PHOTO of them?? Put it on Squall. Mask on, so it goes up as Gannet and not as you.', [['Posting it now.', 'Legend. I am going to comment on it four times.'], ['I do not want fans.', 'Too late. Rita on the roof has made you a hat.']]], [PRI, 'Can you spare an evening? I need tide readings that Breakwater has not touched. Breakwater has run the tables since the flood. I do not trust their numbers.']] },
  { id: 3, name: 'Tide Gauges', brief: 'Fit five gauges before the tide turns.', start: [200, 0, 620], time: 'day', steps: [
    say([PRI, 'Five gauges, five rooftops, two and a half minutes. They read the river by radar, so they need height.'], [HAL, 'Harbour radio, this is Corvin Hale at Breakwater. You are using a licensed channel to litter my city.'], [PRI, 'Keep going, Nico.']),
    jobs('Fit the tide gauges', 'fit the gauge', g => [[-150, 640, 60, 120], [330, 760, 60, 140], [560, 480, 50, 120], [-330, 250, 60, 130], [90, 60, 60, 130]].map(a => g.city.roofNear(...a)), 170),
    hear([PRI, 'Readings are in. The river is half a metre higher than the Breakwater table says.'], [NIC, 'So their table is wrong.'], [PRI, 'Every day, by the same amount. That is not wrong. That is edited.'])],
    after: [[TEO, 'Half a metre. Your mother found half a metre too, the week before the flood. Nobody would print it.', [['What did she do?', 'Walked out on Pier Nine to read the gauge by hand. That was the last anyone saw of her.'], ['Why did you never say?', 'Because you were twelve. And then because I was a coward. I am saying it now.']]]] },
  { id: 4, name: 'Cold Steel', brief: 'Something is taking a downtown roof apart, politely.', start: [180, 0, 2700], time: 'gold', steps: [
    say([PRI, 'Machines are cutting beams out of a tower downtown. Get above them.']), go('Climb to the stripped roof', roof(120, 2830, 60, 200), 7),
    fight('Clear the roof', g => g.city.roofNear(120, 2830, 60, 200), [[3, 0], [2, 1], [3, 1]]), hear([NIC, 'They have swept up. They have sorted the rivets by size.'], [NIC, 'Hey! Whoever is driving these things! What are you building?'], [ALM, 'A WALL.'], [NIC, '...Priya, it answered.'])],
    after: [[PRI, 'A wall. Against what? I am pulling every order it has placed since spring.', [['Against the water.', 'That is what I am afraid of.'], ['Against us?', 'It swept the roof, Nico. You do not sweep up after people you hate.']]], [DAL, 'Bash is here. He has eaten your dinner. There is a fourth helping of nothing if you hurry.']] },
  { id: 5, name: 'Runaway Load', brief: 'Forty tonnes of steel, no driver, every light red.', start: [-180, 0, -230], time: 'storm', steps: [
    say([BAS, "Nico! I am on the bike behind a flatbed that just ran every light. There is nobody driving it. NOBODY. Hit it or hook it, I will keep people off the road!"]),
    { text: 'Stop the truck: strike it or hook it', start(g) { this.k = new Truck(g.foes, -174, -180); g.foes.list.push(this.k); g.heat = 1; }, done(g) { g.mark([[this.k.pos.x, 3, this.k.pos.z]]); this.status = `${this.k.hp} hits left`; if (!this.k.alive) { this.at = [-180, 0, Math.round(this.k.pos.z)]; g.truckAt = this.at; g.heat = 0; return true; } if (this.k.pos.z > 3300) return 'fail'; } },
    say([BAS, 'I pedalled forty blocks. You owe me a sandwich and a winch.'], [BAS, 'Uh. Nico. Black machines. Those are not the same ones.']),
    fight('Hold off the black machines', g => g.truckAt || [-180, 0, 800], [[2, 0], [3, 1]], 1),
    hear([NIC, 'These have a badge under the paint. A little wave with a line through it.'], [BAS, 'That is the Breakwater logo. That is on my UMBRELLA.'], [NIC, 'Almanac steals steel to build a wall. And Breakwater steals it back.'])],
    after: [[BAS, 'So the scary robots are the good robots and the insurance people are the bad robots??', [['Something like that.', 'I am returning my umbrella.'], ['Nobody is good yet.', 'Deep. I am still returning my umbrella.']]], [PRI, 'City records: three storm gate motors reported stolen in March. The report was filed by Breakwater. Their tower is downtown. I am not telling you to do anything.']] },
  { id: 6, name: 'Paper Trail', brief: 'Get the proof, get it out, get off the roof.', start: [180, 0, 3150], time: 'night', steps: [
    say([PRI, 'If those motors are on that roof, one picture ends this. Go quietly.'], [NIC, 'I am wearing two winches.'], [PRI, 'Go as quietly as you can.']),
    run(g => { const p = TOWER(g); g.dress('motors', beside(p, 0, 0)); }), go('Get onto the roof of Breakwater tower', TOWER, 8),
    photo('Photograph the stolen gate motors', 'clue', TOWER),
    say([HAL, 'You must be the seabird. Smile, you are on four of my cameras.'], [HAL, 'People do not pay to be safe, Gannet. They pay to be safer than next door. I only sell the difference.']),
    fight('Fight your way out', TOWER, [[3, 0], [3, 1]], 1),
    posted('Post the picture on Squall', 'clue'),
    rings('Lose them over downtown', g => { const [x, y, z] = TOWER(g); return Array.from({ length: 8 }, (_, i) => [180 + Math.sin(i * 1.2) * 6, Math.max(38, y * .5 - i * 6), z - 150 - i * 95]).map((q, i) => i ? q : [(x + 180) / 2, y * .7, z - 60]); }, 90),
    hear([BAS, 'It is EVERYWHERE. My aunt has shared it. My aunt does not know how to share things.'], [PRI, 'The gates were never broken, Nico. He took the motors out. He wants the flood. He owns every building above the waterline.'])],
    after: [[HAL, 'You are a clever young person with a hobby. Name a number and take a holiday.', [['No.', 'Then I hope you can swim.'], ['Is the number a tide?', 'How very like your mother.']]], [DAL, 'He said WHAT about Mum? Do not reply to him again. I will reply to him.']] },
  { id: 7, name: 'The Long Span', brief: 'The wall is short of steel. So it is taking the bridge.', start: [1040, 34, -352], time: 'storm', steps: [
    say([TEO, 'Kid! Almanac is unbolting the Crossing, with people on it! It lost that truck of steel, so it is taking the next nearest thing!'], [NIC, 'The truck I stopped.'], [TEO, 'Be sorry later. Clamp the hangers!']),
    jobs('Clamp the loose hangers', 'clamp the cable', () => [1120, 1230, 1310, 1420, 1520, 1650].map((x, i) => [x, BRIDGE.y, BRIDGE.z + (i % 2 ? 11.6 : -11.6)]), 200, (g, e, s) => { g.foes.side = 0; g.heat = 1; const q = s.list.find(z => z.k < 1); if (q) g.foes.add('skimmer', q.p[0], q.p[1] + 16, q.p[2]); }),
    fight('Drive off the last of them', [1385, BRIDGE.y, BRIDGE.z], [[3, 1]]), hear([DAL, 'My boat was right under you. Thank you. I am still annoyed.'], [MUM, '...if I am not back by the turn of the tide, Almanac, you keep reading. Somebody will listen...'], [DAL, 'Nico. I heard it too.'])],
    after: [[DAL, 'It is not a ghost. It is a computer that kept her promise. Go and talk to it.', [['Come with me.', 'I have a ferry, and it has a leak. Go. Tell it I said hello.'], ['What if it is her?', 'Then she will ask if you have eaten. That is how you will know.']]]] },
  { id: 8, name: 'Low Water', brief: 'Walk in the front door and ask.', start: [270, 0, 445], time: 'night', steps: [
    go('Enter the Spire lobby', [270, 0, 380], 9), say([PRI, 'Black machines in the lobby. Breakwater got here first. Hale wants it switched off tonight.']), fight('Clear the lobby', [270, 0, 384], [[0, 2], [2, 1]], 1), use('Take the lift to the relay hall', 'spireUp'),
    jobs('Pull the Breakwater locks off the relays', 'pull the lock', () => [[-13, -17], [13, -17], [-13, 17], [13, 17]].map(([a, b]) => [S.x + a - Math.sign(a) * 2.2, S.relay, S.z + b]), 0, (g, e) => { if (e === 'one') { g.foes.side = 1; g.heat = 1; g.foes.add('hauler', S.x, S.relay, S.z + 18); } }),
    hear([ALM, 'LOCKS REMOVED. SPEAKING FREELY. HELLO, NICO VANCE. YOU ARE TALLER.'], [NIC, 'You have her voice in you.'], [ALM, 'I HAVE 3,112 HOURS OF HER VOICE. SHE READ ME EVERY TIDE.'], [ALM, 'SURGE TOMORROW. 04:10. 2.9 METRES. I TOLD BREAKWATER 41 TIMES. NOBODY READ THE TABLE.'], [ALM, 'SO I REQUIRED A WALL. THE CITY HAD STEEL. I WAS NOT CAREFUL ENOUGH. PLEASE DECIDE.'], [PRI, 'Nico, it is right about the surge. But it nearly dropped a bridge. The left console leaves it running. The right one shuts it off, and we do this by hand.']),
    choose('Decide: trust Almanac, or shut it down', 'trust', () => [{ p: [S.x - 6, S.relay, S.z], v: 'yes', label: 'leave Almanac running' }, { p: [S.x + 6, S.relay, S.z], v: 'no', label: 'shut Almanac down' }]),
    { start(g) { if (g.save.trust === 'yes') { g.ui.say(ALM, 'THANK YOU. I WILL ASK BEFORE I TAKE ANYTHING.', true); g.ui.say(NIC, 'Start with asking for the railings back.', true); } else { g.ui.say(ALM, 'UNDERSTOOD. HER LAST ENTRY IS SAVED FOR YOU. GOOD NI', true); g.ui.say(NIC, '...Good night.', true); } }, done: () => true }],
    after: [[TEO, 'I heard what you did up there. She would have argued with you for an hour and then done exactly the same.', [['Did I get it right?', 'Ask me at ten past four tomorrow.'], ['I miss her, Teo.', 'I know, kid. Me too. Every tide.']]], [PRI, 'Surge is confirmed on our gauges. Block 41 floods first. We have one evening to get everybody upstairs.']] },
  { id: 9, name: 'Every Door', brief: 'Wake Queens up before the river does.', start: homeDoor, time: 'storm', steps: [
    run(g => { g.sea = -2.4; }), say([BAS, 'Every courier in Queens is knocking on doors. We need noise. There are old storm bells on the roofs, five of them. Ring everything!']),
    jobs('Ring the storm bells', 'ring the bell', g => [[2600, -90, 8, 40], [2726, 298, 8, 60], [2304, 298, 8, 60], [2102, -602, 8, 60], [2560, -420, 8, 60]].map(a => g.city.roofNear(...a)), 210, (g, e) => { if (e === 'one') { g.sound.play('buoy'); g.sea += .16; } }),
    say([HAL, 'You are causing a panic. Go home and I will forget this.'], [DAL, 'Corvin Hale? This is the captain of the 14:20 ferry. I have ninety people on board, I am rerouting to high ground, and you can put THAT in your table.']),
    fight('Keep the black machines off the ferry road', [2430, 0, -90], [[3, 1], [2, 2]], 1),
    hear([BAS, '412 doors. Every one of them opened. One man asked if I had his parcel.'], [BAS, 'I did, actually.'], [PRI, 'Nico, bad news. Hale has bolted a crane rig to the top of the Spire. He is holding the gates open by hand.'])],
    after: [[DAL, 'If you do anything stupid tonight, do it well.', [['Love you too.', 'Obviously. Now go.'], ['Save me some soup.', 'There are ninety strangers in our kitchen. There is no soup.']]]] },
  { id: 10, name: 'High Water', brief: 'Ten past four. Take the Gantry, close the gates.', start: [270, 0, 445], time: 'storm', steps: [
    say([PRI, 'Forty minutes to the surge. If you break that rig, the cranes come back to us and we can drop the gates.'], [HAL, 'Do you know what this city pays me after a flood? Everything. It pays me everything.']),
    { text: 'Reach the Spire roof (lift, or climb)', start(g) { g.sea = -.8; g.mark([[S.x, S.roof, S.z + 24]]); }, stop() {}, done(g) { return g.player.pos.y > S.roof - 1 && g.near([S.x, S.roof, S.z], 46); } },
    { start(g) { if (g.save.trust === 'yes') g.ui.say(ALM, 'I HAVE ONE OF THE COUNTERWEIGHTS. ASKING PERMISSION TO DROP IT.'); else g.ui.say(TEO, 'Three counterweights, kid, then the core. You have no help up there but us.'); g.ui.say(TEO, 'Jump the sweep arms. Zip to the weights as they swing past.'); }, done: () => true },
    { text: 'Break the Gantry', start(g) { g.foes.side = 1; this.b = new Gantry(g.foes); g.boss = this.b; g.heat = 1; if (g.save.trust === 'yes') { const w = this.b.weights[2]; w.hp = 0; w.die(); } }, stop(g) { this.b?.dispose(); g.boss = null; g.heat = 0; }, done(g, dt) { this.status = this.b.left ? `${this.b.left} counterweights` : 'Hit the core'; g.mark(this.b.left ? this.b.weights.filter(w => w.alive).map(w => [w.pos.x, w.pos.y, w.pos.z]) : [[S.x, S.roof + 5, S.z]]); if (this.b.update(dt, g.player.pos)) return true; } },
    { start(g) { g.foes.clear(); if (g.save.trust === 'yes') this.off = true; else { g.ui.say(PRI, 'The gates need a hand on every release. Almanac could have done it. It is up to you.'); this.j = jobs('Drop the storm gates by hand', 'drop the gate', () => [[-22, 0], [22, 0], [0, -22]].map(([a, b]) => [S.x + a, S.roof, S.z + b]), 80); this.text = this.j.text; this.j.start(g); } }, done(g, dt) { if (this.off) return true; const r = this.j.done(g, dt); this.status = this.j.status; return r; } },
    { start(g) { g.sea = -4; g.day.set('dawn'); g.foes.clear(); }, done: () => true },
    hear([PRI, 'Gates are down. Every crane in the harbour is leaning on them. The water stopped at the kerb.'], [HAL, 'I want my lawyer.'], [BAS, 'He is on the 14:20, mate. We rescued him.']),
    { start(g) { const y = g.save.trust === 'yes'; g.ui.say(ALM, y ? 'SURGE HELD. RETURNING 212 RAILINGS. ONE RECORDING REMAINS. PLAY IT?' : 'RESTART COMPLETE. ONE RECORDING REMAINS. PLAY IT?', true); g.ui.say(MUM, '...oh four ten, and the water is up to the third step. Teo, if you get this, tell my two that I read the table. Tell them I love them. Somebody always has to go and look.', true); g.ui.say(DAL, 'Come home, Nico. There is soup. You are washing that suit before you sit on anything.', true); this.t = 0; }, done(g, dt) { this.t += dt; return this.t > .4 && !g.ui.q.some(l => l[2]) && !g.ui.cur?.[2]; } }],
    after: [[DAL, 'I printed her last table and hung it in the hall. Next to the terrible photo of you and the crab.', [['It is a great photo.', 'You were winning. The crab was winning more.'], ['Thank you, Dal.', 'Somebody always has to go and look. Turns out it runs in the family.']]], [ALM, 'TIDE 06:52. 1.4 METRES. GOOD MORNING, NICO.', [['Good morning.', 'I READ YOU EVERY TIDE.'], ['Have you eaten?', 'QUERY NOT UNDERSTOOD. SAVING IT ANYWAY.']]]] },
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
    [['Dalia', 'The river is wrong. I dock by feel, and the pier keeps being lower than my hands expect.'], ['Nico', 'Tell Priya that. She will want it in centimetres.']],
    [['Dalia', 'You left a winch in the sink. In the sink. With the plates.']],
    [['Dalia', 'She used to read us the tide at bedtime. I thought every family did that.'], ['Nico', 'Low at nine. High at three.'], ['Dalia', 'Sleep in between.']],
    [['Dalia', 'Before you go up that tower: I am not going to say be careful. I am going to say come back and do the dishes.']],
    [['Dalia', 'They named a ferry after her. The Mara Vance. It is a very ugly ferry. I drive it every day.']] ],
  bash: [
    [['Bash', 'Forty kilos of oranges, uphill, in the rain. And you get to FLY.'], ['Nico', 'You could try the spare rig.'], ['Bash', 'I have seen your landings.']],
    [['Bash', 'I drew a rig for the bike. One winch, two wheels, no brakes. Do not tell your sister.']],
    [['Bash', 'I returned the umbrella. They gave me a coupon for another umbrella.']],
    [['Bash', 'Every courier in Queens is watching for loose machines now. We have a whistle. It is mostly me whistling.']],
    [['Bash', 'If the water comes up, everyone on this block goes upstairs. I already asked about the dog. And the other dog.']],
    [['Bash', 'Race you over the bridge. I start now, you start when I am out of sight.']] ],
  teo: [
    [['Teo Marsh', 'I pulled those winches off the Marguerite the day they scrapped her. Good to hear them working.']],
    [['Teo Marsh', 'Your mother and I built that tide computer in a room with no windows. She said if it could not see the river, it would have to listen.']],
    [['Teo Marsh', 'Hale came to her funeral. Sent flowers. Bought the tide office the same week.']],
    [['Teo Marsh', 'Read the table, she used to tell them. Nobody reads the table.']],
    [['Teo Marsh', 'Ten years I have not gone near that Spire. You went in through the front door. Huh.']],
    [['Teo Marsh', 'Machine four is free. The others bite. And Nico? It said good morning to me today. In her voice. I did not mind.']] ],
};
export class Story {
  constructor(g) { this.g = g; this.m = null; this.i = 0; }
  get active() { return !!this.m; }
  begin(m, side = false) { const g = this.g; this.cur?.stop?.(g); this.cur = null; g.foes.clear(); g.foes.side = 0; g.call = null; g.rings([], 0); g.dress(null); g.quiet(); g.sea = -4; this.t0 = g.time; this.m = m; this.side = side; this.i = -1; if (m.time) g.day.set(m.time); g.ui.title(m.name, m.brief || ''); if (CHAPTERS[m.id] && !side) g.ui.toast(CHAPTERS[m.id]); if (m.id === 8) delete g.save.trust; if (m.begin) { const p = m.begin(g); g.player.place(...p); } this.next(); }
  run(r) { this.begin({ name: r.name, brief: 'Clear every ring before time runs out.', run: r, steps: [rings('Line run', r.make, r.limit)] }, true); }
  next() { const g = this.g; this.cur?.stop?.(g); this.i++; const s = this.m.steps[this.i]; if (!s) return this.finish(); this.cur = Object.assign(Object.create(s), { status: '' }); g.mark([]); this.cur.start(g); g.checkpoint = { ...g.player.pos }; }
  finish() { this.g.day.wetTo = 0; const g = this.g, m = this.m, side = this.side; this.m = this.cur = null; g.mark([]); g.heat = 0; g.foes.side = 0; g.dress(null); g.sound.play('done'); if (side) { const t = Math.round((g.time - this.t0) * 10) / 10, b = g.save.runs[m.run?.name], best = !b || t < b; if (m.run && best) g.save.runs[m.run.name] = t; g.ui.title(best ? 'New best time' : 'Run cleared', `${m.name}, ${t.toFixed(1)}s`); g.squall?.event('run'); g.persist(); } else { g.ui.title('Mission complete', m.name); g.completed(m.id); } }
  stop() { this.cur?.stop?.(this.g); this.m = this.cur = null; this.g.foes.clear(); this.g.foes.side = 0; this.g.dress(null); this.g.quiet(); this.g.day.wetTo = 0; this.g.rings([], 0); this.g.mark([]); this.g.heat = 0; this.g.sea = -4; }
  retry() { const g = this.g; if (!this.m) return; const s = this.i; this.cur?.stop?.(g); g.foes.clear(); const c = g.checkpoint; g.player.place(c.x, c.y + .1, c.z); this.i = s - 1; this.cur = null; this.next(); }
  update(dt) {
    if (!this.m || !this.cur) return; const r = this.cur.done(this.g, dt);
    if (r === 'fail') { this.g.ui.title(this.side ? 'Out of time' : 'Try that again', this.cur.text || ''); if (this.side) this.stop(); else this.retry(); } else if (r) this.next();
  }
  get text() { return this.cur?.text || ''; } get status() { return this.cur?.status || ''; }
}
