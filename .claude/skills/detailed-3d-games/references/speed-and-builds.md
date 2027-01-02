# Speed, memory, builds

## Where the time goes
- Read the overlay: frame rate, application time, processor and graphics use, clock levels, stale frames. High graphics use with low processor use means pixels or shaders; the reverse means draw calls, physics or game code.
- A steady 72 is better than an unsteady 90. Leave some room: a scene at 95 % use will drop frames when something happens.
- Compare the same spot, same time of day, same direction, before and after.

## Standalone headsets (tiled mobile graphics)
- Overdraw and full-screen effects cost the most. Keep see-through layers few and small.
- Draw near things first. Do not switch render targets more than needed.
- Fewer texture reads per dot; compressed textures (ASTC) with mipmaps; medium precision where it is enough, high precision for positions and texture coordinates over large worlds.
- Separate programs for near and far are quicker than one that branches.
- Instance repeated props. Group the world in cells and skip those out of sight or too far.
- Fixed foveation helps; offer a switch if edges look soft.
- Do big one-time work in pieces while loading, and spread the rest over frames.

## Memory
Know the size of every large picture and buffer (width × height × bytes). Temporary buffers count: four float layers the size of a city map are a quarter of a gigabyte. Work in strips.

## Builds
- Make the slow parts cacheable and run what is independent at the same time, but not so much that memory runs out.
- Before pushing: compile with the target's compiler or its strict flags, run the tests that cover what changed, and read their results.
- After the build: download the package you published and check that the data files inside are the ones you meant.
- Keep the user's own files. If a tool regenerates a file they have edited, do not run it.

## Tests that pay off
- A program that loads the game without a headset, puts the camera anywhere and writes pictures.
- Walks: stand on, walk into, grab, climb everything new.
- Placement: nothing on the road, in the water, inside something else, or in front of a door.
- A flight through the whole world that times the slowest frames.
- Each mini-game opened, played, left and reopened by a scripted finger.

## Telling the user
What is new, in their words. What is not perfect. What you could not test. The full link. One short question.
