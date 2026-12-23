# Longline for Quest, native

C++ with OpenXR and OpenGL ES: no browser and no engine. The web game in the folder above is still where the city, the models, the shaders and the sounds come from: `tools/bake.py` runs it once and writes everything down, and this draws it.

- `src/xr.cpp` the headset: picture, controllers, buzz, sound out
- `src/game.cpp` hands, webs, and what is near enough to draw
- `src/player.cpp` movement, the same rules as `../src/player.js`. `test/feel.mjs` plays one script through both and fails if they end up apart
- `src/play.cpp`, `things.cpp`, `doors.cpp`, `body.cpp` what your hands can do, loose things and strung webs, doors and windows, your own body
- `src/world.cpp`, `day.cpp`, `city.cpp`, `sound.cpp` drawing, light and clouds, what is solid, mixing
- `test/picture.cpp` draws it on an ordinary computer; `xr.cpp` also builds there against Monado

GitHub builds the APK on every push (`.github/workflows/quest.yml`) and puts it in Releases. It is signed with `debug.keystore`, a test key that is public on purpose, so that a new build installs over the last one. Use a private key before giving it to a store.
