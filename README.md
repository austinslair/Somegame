# Longline

An original open-world line-swinging game that runs in a browser, on a phone, on a desktop, or in a VR headset.

You are **Nico Vance, call sign "Gannet"**, a harbour engineer wearing two tugboat winches. The city's cranes have started moving by themselves and stealing steel. Cast lines between skyscrapers, chase down the machines, and find out what the tide computer in the Almanac Spire is so afraid of.

## Play

There is nothing to install and nothing to build.

```
npm start          # then open http://localhost:8080
npm test           # city and movement tests
```

You need Node 20 or newer for the local server. Any static web server works too.

### Put it online (needed for a standalone headset)

WebXR only runs on `https://` or `localhost`. The simplest host is GitHub Pages: **Settings → Pages → Deploy from a branch → main, / (root)**. On a free GitHub plan the repository has to be public for that. Then open the page in your headset's browser and press **Enter VR**.

### Quest app (early test)
There is a native C++ version for Quest under [Releases](https://github.com/austinslair/Somegame/releases/tag/quest-latest). It has the city and the swinging but not the missions or the rest yet; the web game is still the full one. How it works is in [quest/README.md](quest/README.md).

## What is in it

- About 19,400 buildings of a dozen kinds, from brick rows and cast-iron arcades to stepped stone and glass towers, on an 8 km Manhattan and a stretch of Queens, joined by a bridge you can run, swing or glide across
- Buildings of note: Union Yard station (swing straight through the hall), the City Museum (walk in under the whale), the Meridian, the Halyard twins and their bridges, a stack of glass boxes, a tower still going up under its crane, and the lit screens of Crossway
- Over 1,200 buildings with open ground-floor rooms, lifts to the roofs
- Ten story missions in three parts, with a decision that changes the ending and a final boss, four timed line runs with best times, street calls, and thirty harbour lights to relight
- A working phone: Squall (an in-game social feed whose people are made up and answer what you post), a camera with selfies, texts and calls, a map with pins, jobs, music, suits, and a keyboard you can touch or type on. Nothing leaves the game
- Nico's two-storey house in Queens: porch, living room, kitchen, stairs, bedrooms, a front door on a real hinge with a handle you grip, three upstairs sash windows you pull up and down by hand (climb in from the porch roof), and a bed that changes the time of day
- People to talk to: his sister Dalia, a night-shift ferry pilot; his friend Bash, a cargo-bike courier; and Teo, the old tug captain
- Suits get visibly dirty, dirty suits charge your pulse more slowly, and the washing machine at home fixes both
- A polyester mask you can pull off, drop and throw, simulated as cloth. Its display (objective, minimap, health, radio captions) disappears with it
- Lines with real behaviour: they wrap around corners, drape on the ground, stretch under load, and can drag, swing, throw or tie objects and machines. String one between two points and walk it
- A moving sun and moon with dawn, dusk, night skies and street light; the length of a day is a setting
- Cafes, diners, bookshops, florists, galleries, arcades, grocers and lobbies, dressed as you come near
- Six polyester suits with a twill weave and sheen, five kinds of weather and light, sound and music generated in code

## Controls

| | Keyboard and mouse | Gamepad | VR |
|---|---|---|---|
| Swing | hold Shift or right mouse | right trigger | trigger, one line per hand |
| Bend your path in the air | W A S D | left stick | left stick |
| Zip along a line | | | yank your arm; strength is a setting |
| Zip to a point | E | left trigger | |
| Stand on a wall | Space facing it | A facing it | A beside it |
| Run along a wall | Swing into it, or hold Space as you reach it. Look up, along or down to steer. Let go of the web to jump off | Swing into it, or hold A | Swing into it, or hold A |
| Bounce on an awning | Land on it. Hold Space to go higher | Hold jump | Hold A |
| Ride a strung web | Use, when you are near it. C brakes, Space jumps off | Same | Grip it in the air. Trigger brakes, A jumps off. On your feet, pull it back like a bowstring |
| Sling with a strung web | Carry something onto the line with F, back away, F or click to let go | Same | Hold a thing against the line, step back, open your hand |
| Hold on and climb | | | grip the building |
| Jump, glide | Space, hold. Look down for speed, up to climb | A, hold | A, hold. Arms wide, tip them to turn |
| Reel a web, or a thing on the end of it, in or out | | | with a web out, right stick up or down |
| Dive | C | RB | right stick down, with no web out |
| Slide on the ground | | | only while flipping: press the right stick, lie down on the move |
| Climb over a roof edge | | | grip the edge, pull yourself up |
| Push off the floor | | | flipped or lying down, push with your hands |
| Strike | left mouse or J | X | punch |
| Grab a thing or machine | F, then click to throw | Y, then X | cast a line at it, or grip it in your hand |
| Flip | | | press right stick, push it any way; press again to come upright. Your whole body collides, so you can lie or stand on your head. Phone > Settings swaps the directions |
| Phone | B | | grip at your hip; touch it with the other hand, let go to put it away |
| Tie a line | T | D-pad left | press the left stick with a line out |
| Grab the web you shot | | | squeeze grip while the trigger is down; your fist keeps it |
| Two-handed lifting | | | grip a loose thing or the mask with both hands |
| Hold a line with both hands | | | make a fist round it with the other hand: it takes your weight, bends the line, and keeps it if the first hand lets go. Hand over hand climbs |
| Dodge | X | B | Y |
| Pulse | Q | LB | B |
| Use | R | D-pad up | X |
| Slingshot, on the ground or on a wall | hold V | hold left stick | a web from each hand, step or pull back, open both hands |
| Set the mask down | G | D-pad down | let go of it anywhere |
| Mask on or off | H | press right stick | grip beside your face, or press left stick |
| Map, pause | M, P | View, Menu | |

Phones get on-screen buttons. Turn the phone sideways for more room. VR has snap or smooth turning, aim assist, zip strength, hand angle, wall view, a visible body, a choice of cast button and a comfort vignette in Settings.

## How it stays fast

- Every building is one instanced box. A 540 m chunk is one draw call, plus one more for street detail when you are close.
- Windows, rooms behind the glass, roads and crossings are computed in shaders, so there are no textures to load.
- Sun and moon shadows for the whole city come from one height sweep, run in a worker as the sun moves, then cost two texture reads per pixel.
- Shop interiors are laid out from a seed and only built for the few rooms nearest you.
- Traffic and pedestrians are moved entirely on the GPU.
- Collision and line casting use a flat grid over about 100,000 boxes; 100,000 rays take roughly 50 ms.
- Flat screens lower their resolution, then detail, to hold the frame rate. VR uses the fast preset and fixed foveation.

## Code map

`src/city.js` layout, interiors, collisions · `src/cityview.js` drawing the city · `src/shading.js` light, sky, shadows · `src/player.js` movement and lines · `src/bodies.js` loose objects and tied lines · `src/shadow.js`, `src/shadow-worker.js` city shadows · `src/props.js` bicycles and furniture · `src/facade.js` building fronts and ground · `src/landmarks.js` station, museum, crane and spires · `src/detail.js` surface textures · `src/cars.js` vehicles, unpacked from `src/carmesh.js`, which `node tools/car.mjs` shapes · `src/hero.js` character, suits and IK · `src/people.js` everybody's bodies, faces and clothes, unpacked from `src/figures.js`, which `node tools/figure.mjs` sculpts · `src/shapes.js` lofting and jointed gloves · `src/enemies.js` machines and boss · `src/missions.js` story · `src/phone.js` the handset, `src/apps.js` its apps, `src/social.js` Squall, `src/lens.js` the camera · `src/vr.js` headset · `src/ui.js`, `src/input.js`, `src/audio.js` · `src/main.js` ties it together

To add a mission, add an entry to `MISSIONS` in `src/missions.js`. The step helpers at the top of that file (`go`, `rings`, `fight`, `jobs`, `use`, `say`, `hear`, `photo`, `posted`, `choose`) cover most ideas.

## Licence

MIT. [three.js](https://threejs.org) is included in `vendor/` under its own MIT licence.

## Playing together

On its Claude page the game uses the live room: people the owner has invited, signed in and pressing Play, share one city. You see each other's bodies, hands and lines; the doors, windows and clock are shared; the Friends app lists who is here, takes you to them and starts a game of tag. Story missions, machines, cars and passers-by are your own. Anywhere else the game falls back to linking tabs of one browser, which is only good for trying it out. Everything received is checked in `src/wire.js` before it is used.
