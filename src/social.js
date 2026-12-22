// Squall: the city's social app. Everyone on it is made up and it all stays inside the game.
// People post about what you really did, answer what you post, and answer back when you comment.
export const WHO = {
  '@gannet': ['Gannet', '#b5822f'], '@nico.vance': ['Nico Vance', '#3f7f86'],
  '@dalia.docks': ['Dalia Vance', '#8d4b55'], '@bash_hauls': ['Bash Okafor', '#b5632f'], '@teo.marsh': ['Teo Marsh', '#3c6480'], '@priya_radio': ['Priya Okonkwo', '#2f6b5e'],
  '@breakwater_hq': ['Breakwater', '#a8332c', true], '@almanac': ['ALMANAC', '#4f8f88', true], '@harbour_news': ['Harbour News', '#39507a', true],
  '@rooftop_rita': ['Rita Calloway', '#7a5a9a'], '@pigeonfacts': ['Pigeon Facts', '#6d7780'], '@ferrynerd': ['Ferry Nerd', '#2f7a9a'], '@noodle_omar': ["Omar's Noodles", '#b04a34'], '@nightbus_nel': ['Nel', '#4d5a8f'], '@cranespotter': ['Crane Spotter', '#8a7430'], '@lorna_lately': ['Lorna Lately', '#a5527a'], '@block41': ['Block 41 Tenants', '#4c7a4a'],
};
const CIT = ['@rooftop_rita', '@pigeonfacts', '@ferrynerd', '@noodle_omar', '@nightbus_nel', '@cranespotter', '@lorna_lately', '@block41'];
const pick = a => a[Math.floor(Math.random() * a.length)], some = (a, n) => { const q = [...a], o = []; while (q.length && o.length < n) o.push(q.splice(Math.floor(Math.random() * q.length), 1)[0]); return o; };

// what the city says about each chapter of the story, once it is done
const NEWS = {
  1: [['@rooftop_rita', 'Someone just swung past my window on what I can only describe as fishing gear.'], ['@ferrynerd', 'A person crossed the Queens Crossing WITHOUT USING THE CROSSING.'], ['@pigeonfacts', 'Fact: a gannet is a seabird that dives at 100 km/h. No reason.']],
  2: [['@block41', 'Two machines wrecked on our street, one person in a hood, zero bins knocked over. We will allow it.'], ['@lorna_lately', 'The hood person has a freshly washed suit. You can tell. Respect.']],
  3: [['@priya_radio', 'Independent tide readings are now public. Compare them with the Breakwater table. Please actually compare them.'], ['@breakwater_hq', 'Our tables are accurate. Unlicensed gauges are litter.'], ['@ferrynerd', 'My ferry ramp is steeper than it was in spring. Just saying.']],
  4: [['@cranespotter', 'Machines were stripping a downtown roof and sorting the rivets BY SIZE. That is not vandalism. That is a plan.'], ['@breakwater_hq', 'Breakwater is monitoring the crane situation and offers a premium protection plan.']],
  5: [['@noodle_omar', 'A truck with no driver went past my shop. Then a person riding it. Free noodles for the second one.'], ['@bash_hauls', 'Forty blocks. On a cargo bike. In the rain. You are welcome.'], ['@nightbus_nel', 'The black machines took the steel after. Not the cream ones. Has anyone else noticed there are two kinds?']],
  6: [['@harbour_news', 'Leaked photo: storm gate motors, reported stolen, are on the roof of Breakwater tower.'], ['@breakwater_hq', 'The image is misleading. We are storing the motors for safety. #GroundTheGannet'], ['@block41', 'We paid for those gates. Every household on this street paid for those gates.'], ['@lorna_lately', '#GroundTheGannet is ninety percent accounts made this morning.']],
  7: [['@ferrynerd', 'I was ON the Crossing. A hanger came loose and then it just... was not loose any more. Thank you, whoever you are.'], ['@cranespotter', 'They only took bolts from the empty lane. They were being careful. That is what scares me.']],
  8: [['@almanac', 'SURGE EXPECTED TOMORROW 04:10. 2.9 METRES. PLEASE READ THIS ONE.'], ['@harbour_news', 'The Almanac has an account now. It has posted one thing. It is a tide table.'], ['@nightbus_nel', 'I read it. I am reading it again.']],
  9: [['@block41', 'Everyone on Block 41 is upstairs. Including the dog. Including the other dog.'], ['@bash_hauls', 'Couriers knocked on 412 doors. One man asked if we had his parcel. We did.'], ['@pigeonfacts', 'Fact: pigeons moved uphill an hour ago.']],
  10: [['@harbour_news', 'The gates held. The water stopped at the kerb.'], ['@almanac', 'TIDE 06:52. 1.4 METRES. GOOD MORNING.'], ['@noodle_omar', 'FREE NOODLES. I mean it. One day only. Bring a bowl.'], ['@rooftop_rita', 'I watched the whole city read a tide table at breakfast. I cried into my toast.']],
};
const EVENT = {
  splash: [['@ferrynerd', 'Someone in a hood just went into the river. It was not graceful.'], ['@pigeonfacts', 'Fact: gannets fold their wings before they hit the water. That one did not.']],
  run: [['@bash_hauls', 'New line run time on the board. Fine. FINE. I am oiling my chain.'], ['@rooftop_rita', 'Whoever just flew down the avenue: my washing says hello.']],
  call: [['@lorna_lately', 'Street is clear again. Took under a minute. I had not even finished screaming.'], ['@block41', 'Machines gone from the corner. Somebody sweep up the springs, please.']],
  light: [['@nightbus_nel', 'Another of the old harbour lights is on. I forgot they were ever lit.'], ['@teo.marsh', 'I used to steer by those lights. Keep going, kid.']],
  fast: [['@cranespotter', 'Clocked a person at over ninety miles an hour between two buildings. No vehicle.'], ['@nightbus_nel', 'Overtaken by a hoodie. On the bus. In the AIR.']],
  high: [['@rooftop_rita', 'There is somebody standing on top of the Almanac Spire. Just standing there. Like it is a kerb.']],
};
const CHAT = [
  ['@pigeonfacts', 'Fact: pigeons can recognise a face for years. Be nice.'], ['@pigeonfacts', 'Fact: a group of pigeons is called a kit.'], ['@noodle_omar', 'Broth is on. The queue is four people and one of them is a mime.'], ['@ferrynerd', 'The 14:20 left at 14:20. Dalia Vance is on shift. You can always tell.'], ['@lorna_lately', 'My neighbour is playing the same four notes on a trombone. I have started to like them.'], ['@cranespotter', 'Crane 6 turned to face the sunrise again. Nobody told it to.'], ['@block41', 'Whoever left soup in the lobby: it was very good and it is gone.'], ['@nightbus_nel', 'Best seat on the night bus is upstairs, front left. I will not be taking questions.'], ['@rooftop_rita', 'Tomatoes are up. If you swing past, mind the canes.'], ['@breakwater_hq', 'Is your home ready for high water? Ask about Breakwater Gold.'],
];
const REPLY = {
  selfie: ['Okay, the suit photographs really well.', 'HOW are you holding the phone.', 'Main character behaviour.', 'You look tired. Drink some water.'],
  high: ['My palms are sweating.', 'Absolutely not.', 'Please sit down. Please sit down on something lower.', 'I can see my flat from there!'],
  bridge: ['Best bridge. I will not debate this.', 'The cables look like harp strings.', 'I cross that every day and never look up. I will today.'],
  spire: ['That building gives me the creeps.', 'It hums at night. Tell me I am not the only one who hears it.', 'Fifty years of tide tables and I never read one.'],
  machine: ['Too close. TOO CLOSE.', 'Is that thing looking at you?', 'Kick it.', 'The cream ones never chase me. Only the black ones.'],
  water: ['It is higher than last week. Look at the steps.', 'The river looks calm. I do not like that.'],
  sunset: ['This light should be illegal.', 'New wallpaper, thank you.', 'I stopped washing up to look at this.'],
  night: ['The city is so quiet from up there.', 'I can hear this picture.', 'Go to bed. Also, wow.'],
  storm: ['Go INSIDE.', 'You are holding two metal winches in a thunderstorm.', 'Moody. I love it.'],
  friend: ['Tell them we said hi!', 'Friends who let you film them at work are real friends.'],
  home: ['Is that a sash window? Beautiful.', 'Nice street. We are not telling anyone where it is.'],
  park: ['I was under that tree an hour ago!', 'The park looks like a rug from up there.'],
  clue: ['Wait. Are those the GATE MOTORS?', 'Sharing this everywhere.', 'Screenshotted before it disappears.', 'My street paid for those.'],
  words: ['Same.', 'Say more.', 'Printing this out.', 'This is the content I am here for.', 'Reading this on the bus and nodding.'],
};
// quiet matching on what you typed, so an answer feels like an answer
const SENSE = [
  [/\b(hi|hey|hello|yo|morning|evening)\b/i, ['Hey you.', 'Hello! Look up more often, you are up there.', 'Oh! You answered. Hi.']],
  [/\b(thanks|thank you|thx|ty)\b/i, ['Any time.', 'No, thank YOU.', 'You are welcome, bird.']],
  [/\b(sorry|my bad)\b/i, ['Forgiven.', 'It was only a flowerpot.', 'All good.']],
  [/\b(breakwater|hale)\b/i, ['Do not get me started on Breakwater.', 'Their tide app wants my location, my contacts and four dollars.']],
  [/\b(almanac|spire|machine|crane)s?\b/i, ['It is trying to tell us something, I swear.', 'My crane waved. I waved back.']],
  [/\b(love|cute|great|cool|nice|beautiful|amazing|good)\b/i, ['Stop, I am blushing.', 'You have excellent taste.', 'Right?!']],
  [/\b(hate|bad|ugly|stupid|dumb|shut up|boring)\b/i, ['Rude, but noted.', 'Have a snack and come back.', 'My mother follows this account.']],
  [/\b(noodle|soup|food|hungry|eat|pizza|coffee)s?\b/i, ["Omar's. Corner table. Tell him Lorna sent you.", 'Now I am hungry. Thanks for that.']],
  [/\b(pigeon|bird)s?\b/i, ['Fact: correct.', 'They are watching you too, you know.']],
  [/\b(ferry|boat|river|water|tide)s?\b/i, ['Check the table before you go. Both tables.', 'The river has opinions this week.']],
  [/\?\s*$/, ['Good question. No idea.', 'Yes. Probably. Ask me tomorrow.', 'I was hoping YOU knew.']],
];
export const answer = (t, fall) => { for (const [r, a] of SENSE) if (r.test(t)) return pick(a); return pick(fall || REPLY.words); };

export class Squall {
  constructor(g) { this.g = g; this.idle = 40; this.cool = {}; }
  get s() { const S = this.g.save; if (!S.ph) { S.ph = { feed: [], fol: 12, friends: 46, seq: 1, notes: [], new: 0 }; for (const q of [['@pigeonfacts', 'Fact: a gannet can see a fish from thirty metres up.'], ['@cranespotter', 'Crane 6 moved again last night. The harbour office says it was the wind. There was no wind.'], ['@dalia.docks', 'If you are my brother and you are on a roof: dinner is at eight.'], ['@breakwater_hq', 'High water is a choice. Choose Breakwater.']]) this.put(...q, { quiet: true, old: true }); } return S.ph; }
  get me() { return this.g.mask ? '@gannet' : '@nico.vance'; }
  mine(u) { return u === '@gannet' || u === '@nico.vance'; }
  put(u, text, o = {}) { // a new post at the top of the feed
    const s = this.s, base = u === '@breakwater_hq' ? 40 : WHO[u]?.[2] ? 900 : 60, p = { id: s.seq++, u, text, t: this.g.day.clock, likes: 0, goal: Math.round(base * (.4 + Math.random())), re: [], q: [], ...o }; if (o.old) p.likes = p.goal; delete p.quiet; delete p.old;
    s.feed.unshift(p); while (s.feed.length > 40) { const i = s.feed.findLastIndex(q => !this.mine(q.u)); s.feed.splice(i < 0 ? s.feed.length - 1 : i, 1); } if (!o.quiet) s.new++; return p;
  }
  post(text, shot) { // yours. What is in the picture, who you are being and what you say decide how far it goes.
    const s = this.s, bird = this.g.mask, tags = shot?.tags || [], last = s.feed.filter(p => this.mine(p.u)).slice(0, 3), stale = last.some(p => p.text === text && !!text) ? .25 : 1, score = (shot ? 1.4 : .6) + tags.reduce((a, k) => a + ({ high: .8, machine: 1.1, bridge: .5, spire: .6, sunset: .7, storm: .7, selfie: .8, clue: 9, friend: .4 }[k] || .2), 0) + (/[?!#]/.test(text) ? .2 : 0);
    const p = this.put(this.me, text, { goal: Math.round((bird ? 30 + s.fol * .55 : 14) * score * stale * (.8 + Math.random() * .4)) + 2, photo: shot?.id, tags, quiet: true }), pool = tags.flatMap(k => REPLY[k] || []), n = Math.min(5, 1 + Math.round(score * (bird ? 1 : .5)));
    const say = some(pool.length ? pool : [answer(text), ...REPLY.words], n), by = some(bird ? CIT : ['@dalia.docks', '@bash_hauls', '@teo.marsh', '@priya_radio'], n); say.forEach((t, i) => by[i] && p.q.push([2.5 + i * 4 + Math.random() * 3, by[i], t]));
    if (bird) { const k = Math.random(); if (tags.includes('selfie') && tags.includes('high')) p.q.push([9, '@dalia.docks', 'We are going to talk about this at dinner.']); else if (k < .3) p.q.push([12, '@bash_hauls', 'I taught this person everything. Not the flying. Everything else.']); }
    if (tags.includes('clue')) p.q.push([16, '@breakwater_hq', 'This image has been taken out of context.']); s.fol += bird ? Math.round(score * 6) : 0; this.g.persist(); return p;
  }
  like(p) { p.mine = !p.mine; p.likes += p.mine ? 1 : -1; p.goal += p.mine ? 1 : -1; this.g.persist(); }
  comment(p, text) { p.re.push([this.me, text]); const u = this.mine(p.u) ? (p.re.findLast(r => !this.mine(r[0]))?.[0] || pick(CIT)) : p.u; if (p.re.filter(r => this.mine(r[0])).length < 9) p.q.push([2 + Math.random() * 2.5, u, u === '@almanac' ? pick(['NOTED.', 'THANK YOU FOR READING.', 'CORRECT.']) : u === '@breakwater_hq' ? 'Thank you for your feedback. Your feedback is number 4,117 in the queue.' : answer(text)]); this.g.persist(); }
  chapter(id) { for (const [u, t] of [...(NEWS[id] || [])].reverse()) this.put(u, t); this.s.fol += 90 * id; }
  event(k) { const t = this.g.time, w = { splash: 90, run: 30, call: 60, light: 100, fast: 240, high: 400 }[k]; if (!EVENT[k] || t < (this.cool[k] ?? -1)) return; this.cool[k] = t + w; void this.s; this.put(...pick(EVENT[k])); this.s.fol += 4; }
  tick(dt) {
    const s = this.s; for (const p of s.feed) {
      if (p.likes < p.goal && (p.a = (p.a || 0) + dt * Math.max(.8, (p.goal - p.likes) * .09)) >= 1) { const n = Math.min(Math.floor(p.a), p.goal - p.likes); p.likes += n; p.a = 0; }
      if (p.q.length) p.q = p.q.filter(r => { if ((r[0] -= dt) > 0) return true; p.re.push([r[1], r[2]]); if (p.re.length > 24) p.re.shift(); if (this.mine(p.u) || p.re.some(x => this.mine(x[0]))) { s.notes.unshift([p.id, r[1], r[2]]); s.notes.length = Math.min(s.notes.length, 20); s.bell = (s.bell || 0) + 1; this.g.phone?.note(`${WHO[r[1]][0]} replied: ${r[2]}`, 'squall'); } return false; });
    }
    if ((this.idle -= dt) < 0) { this.idle = 70 + Math.random() * 60; const q = pick(CHAT); if (!s.feed.slice(0, 14).some(p => p.text === q[1])) this.put(...q); }
  }
}
// lines offered above the keyboard when you are about to post a picture
export const captions = (shot, g) => { const t = shot?.tags || [], o = []; const C = { clue: ['Found the missing gate motors.', 'Ask Breakwater why these are on their roof.'], selfie: ['Proof I was up here.', 'New suit, who dis.'], high: ['Do not look down.', 'Good morning from way too high.'], bridge: ['Queens Crossing, still standing.'], spire: ['What are you building?'], machine: ['It started it.'], sunset: ['This light.'], storm: ['Weather: yes.'], night: ['City of a million windows.'], friend: ['Best people I know.'], home: ['Home.'], park: ['Biggest rug in the city.'], water: ['Read the table.'] }; for (const k of t) if (C[k]) o.push(...C[k]); if (!shot) o.push(g.day.name === 'storm' ? 'Stay dry out there.' : 'Quiet up here tonight.', 'Read the table.', 'Has anyone seen my other glove?'); return some([...new Set(o)], 3); };
