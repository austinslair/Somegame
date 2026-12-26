# Longline for Quest, native

C++ with OpenXR and OpenGL ES: no browser and no engine. The city is a prototype: plain boxes laid out by `src/proto.cpp`. The hero (body, mask, hands and suit) is sculpted by `tools/sculpt.py` (needs numpy, scipy, scikit-image and fast-simplification) into `model/gannet.bin` and painted by `src/suit.cpp`. The webs, the loose things and the sounds still come from the web game in the folder above: `tools/bake.py` runs it once and writes them down.

- `src/xr.cpp` the headset: picture, controllers, buzz, sound out
- `src/game.cpp` hands and webs
- `src/player.cpp` movement, the same rules as `../src/player.js`. `test/feel.mjs` plays one script through both and fails if they end up apart
- `src/proto.cpp` the prototype city: where the boxes go, how they look, light and shadow
- `src/house.cpp` the Halloran, the first real building: its shape, what is solid for hands (`City::HAND`) and for a body that runs along it (`City::WALL`), its brick, its glass and what it mirrors
- `src/kin.cpp` its four neighbours: a stepped stone tower, a glass office tower, a cast-iron loft and a row of brownstones, each drawn for real close by and from its photograph further off
- `src/loose.cpp` how the things you can pick up look; `tools/things/things.py` paints them into `model/things.bin` (photographs Wood048, PaintedWood009C, Metal032, Plastic007 and Rubber004 by [ambientCG](https://ambientcg.com), CC0 1.0)
- `src/mesh.h` the tools and materials all of them are built with
- `src/play.cpp`, `things.cpp`, `body.cpp` what your hands can do, loose things and strung webs, your own body
- `src/world.cpp`, `city.cpp`, `sound.cpp` drawing, what is solid, mixing
- `src/town.cpp`, `front.cpp` the houses of the city: their fronts (painted by `tools/city/facades.py` into `model/city.bin` and `src/facades.inc`), the streets, and how deep each front is where you touch it
- `src/map.cpp` the plan of the city: the shores, what the ground is made of at every spot, and where the bridges are; `src/shore.cpp` lays that ground and what stands on the lawns and along the water. `src/shadow.cpp` keeps sharp shadows round the player (repainted a strip a frame as they move) and coarse ones of the whole city, and picks which boxes are drawn from where they stand. `HANDS=50` in `test/picture.cpp` flies through the whole city and times both.
- `src/square.cpp` Times Square, the billboards and the outer blocks; `src/ads.cpp` draws every screen and billboard in one go. `tools/ads/ads.py` paints them into `model/ads.bin`: every brand is made up. `tools/ads/murals.py`, run after it, adds the murals and the faded painted signs.
- `src/sea.cpp` the water: waves, the city and the sky lying in it, foam, and the small map of shores and roofs it reads; `Proto::banks()` in `src/shore.cpp` puts walls, rocks, railings and the beach along every shore and piles under the piers, `src/banks.inc` (part of `street.cpp`) has their shapes; `src/parks.inc` the benches, stone troughs and the rooms and coolers on the roofs. `Proto::gym` puts back the posts and bars that the tests of the hands need: the game itself has a square with lawns there
- `src/wheel.*` the big wheel by the beach: how it looks (`wheel.inc`), where its cabins are and what is solid of them (`wheel.cpp`, `wheel.h`); `Game::wheelRide` in `src/ride.cpp` takes you along
- `src/guns.cpp` the web shooters coming off your wrists and going back on
- `src/parks.inc` the benches; `src/stands.inc` what stands on the pavements (bus shelters, newspaper stands, food carts, bicycles, boxes, gratings), with pictures by `tools/queens/stands.py` (run after `station.py`; every title and name is made up), put down by `Proto::pavement()` in `src/quarters.cpp`; `src/wind.inc` what else the wind moves: steam, streaks of dust, leaves going round, washing on lines over the yards; and the pigeons (`HANDS=52` in the picture tool checks them).
- `src/quarters.cpp` what makes the parts of Manhattan different (what they built there, colours, lanterns, murals); `Map::area` says which part a spot is in, `queens()` and `works()` in `src/proto.cpp` do the same for the boroughs. `src/marks.inc` (part of `street.cpp`) has the billboard steel, the rails of the red steps, roof doors, loading docks, the Ferris wheel, tanks, chimneys, lanterns, the gate and the fire escapes (`Proto::escapes` in `quarters.cpp` hangs them on the houses, `Proto::tidy` takes down flags that would fly into something).
- `src/street.cpp` lamps, traffic lights, trees, the bridge, the houses of Queens and the papers in the wind: their shapes, what is solid of them, how they are drawn; `src/shape.h` is what they and the loose things are built with. `tools/queens/station.py` (run after `queens.py`) adds the steel of the elevated line, its signs and the bins; `tools/queens/queens.py` paints them into `model/queens.bin` (photographs Bricks060 and Concrete034 by [ambientCG](https://ambientcg.com), leafy_grass by [Poly Haven](https://polyhaven.com), CC0 1.0)
- `test/picture.cpp` draws it on an ordinary computer; `xr.cpp` also builds there against Monado

GitHub builds the APK on every push (`.github/workflows/quest.yml`) and puts it in Releases. It is signed with `debug.keystore`, a test key that is public on purpose, so that a new build installs over the last one. Use a private key before giving it to a store.

The stars are real: `tools/stars.py` makes `model/stars.bin` from the star list in [d3-celestial](https://github.com/ofrohn/d3-celestial) (Copyright (c) 2015, Olaf Frohn, BSD 3-Clause licence), which comes from the XHIP catalogue.

The surfaces of the real building are photographs, all CC0 1.0: Bricks051, Concrete034, PaintedPlaster004 and Wood048 by [ambientCG](https://ambientcg.com), plaster_grey_04, clean_asphalt and concrete_pavement_02 by [Poly Haven](https://polyhaven.com). `tools/walls/walls.py` cleans, tints and packs them into `model/walls.bin` (ASTC, 1024 dots, eight surfaces).
