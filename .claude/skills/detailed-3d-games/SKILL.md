---
name: detailed-3d-games
description: How to build, debug and polish detailed 3D and VR games (standalone headsets such as Quest, native engines, Unity, Unreal, Godot, three.js/WebXR) so that models, light, textures and interactions look finished instead of like placeholders. Use this skill whenever the user is making or changing a 3D game, VR game, open world, city, level, prop, weapon, vehicle or in-game phone; asks for something to be "more detailed", "realistic", "not low poly" or "better lighting"; sends a screenshot of something wrong (flickering, overlapping, floating, clipping, blurry, too dark); asks to fix a game bug or a low frame rate; or wants a build they can install and test. Use it even if they only say "make it better" or "this looks bad" about a game.
---

# Detailed 3D games

What makes a game look finished is rarely one big feature. It is that nothing floats, nothing flickers, every material fits what the thing is, and light reaches everything. This skill is a way of working that gets there and keeps it.

## The loop

1. **Read the request as a player would.** "The windows are bad" usually means model, texture, light and placement together. If there is a screenshot, study all of it: the thing pointed at, what stands behind it, and any numbers in a performance overlay.
2. **Find out what is there** before designing anything. Which file makes it, what else uses it, how it is lit, how far away it is still drawn.
3. **Look at the "before".** Render the view the user described. If you cannot reproduce it, you do not understand it yet.
4. **Make the change at its cause** (see "Bugs").
5. **Look at the "after"**: close up, from the side, from far away, by day and at night. Most mistakes show in only one of these.
6. **Check it by measurement** as well as by eye: overlaps, collisions, frame cost.
7. **Ship a build the user can try**, say what changed, what you could not test, and ask one question.

Do the user's newest request first when messages arrive while you work, but keep a list so that nothing they asked for is dropped. When a request can mean two things, build the likelier one and say which you chose.

## Detail that counts

Work from real things. Before modelling, write down what the object is made of, how it is fastened, what it stands on and how it wears. That list is the model.

- **Big shape first, then edges, then small parts.** Correct proportions in metres beat any texture. Then bevels and lips, because edges are what catches light. Then bolts, seams, hinges, labels.
- **Everything touches something.** A lamp has a foot plate and bolts; a sign has brackets; a window has a sill, frame, depth and a lintel.
- **Contents must fit the place.** Behind a stairwell window there is a stair, not a living room. Copper goes green, it does not rust. Ask of each part: would this exist here?
- **Variety from rules, not randomness.** Give each district, building type or shelf its own rule (materials, heights, colours, props), then vary inside the rule. The same random mix everywhere looks the same everywhere.
- **Wear where wear happens:** under sills, at the foot of walls, on edges hands touch. Not evenly all over.
- **Text and brands:** invent them. Do not use real company names, logos or characters.

Read `references/models-and-light.md` when you make or remake a model, texture, mural, window, road or light.

## Bugs

Ask why it happens until the answer explains everything you see, then change that. A fix that only hides the symptom (an extra plate over a gap, a bigger tolerance, a try/catch, a loosened test) leaves the bug and adds a second thing to maintain. A useful test: can you say in one sentence what was wrong, and does undoing your change bring it back?

Read `references/bugs.md` for a table from symptom to usual cause (flicker, ragged edges, floating, light through walls, stutter, works-here-fails-on-device) and for how to hunt one.

**Overlapping surfaces** are the most common visual bug in built worlds. `scripts/find_overlaps.py scene.obj` lists every pair of visible faces that lie in the same place. Export the scene or one model as OBJ, one object per part. Run it after adding geometry, and first confirm that it finds an overlap you put there on purpose: a checker that reports nothing may simply not be working.

## Speed

A frame has a budget (72 Hz: 13.9 ms, 90 Hz: 11.1 ms, 120 Hz: 8.3 ms). Know whether the processor or the graphics chip is the limit before changing anything. Prefer removing waste to lowering quality: work done for things nobody can see, many texture reads where one would do, overdraw, detail kept at distances where it is smaller than a dot.

Read `references/speed-and-builds.md` for standalone headsets, level of detail, memory, and for building, testing and releasing.

## Hands and VR

- The view belongs to the player's head. Do not turn, shake or tilt it.
- Things are held where a real hand would hold them; fingers close on the surface and stop at it.
- Give each contact a short vibration and a quiet, real sound.
- Read text at arm's length in a render before calling it readable.
- Do not add controls nobody asked for, and do not reuse a button without saying so.

## Being honest with the user

- Say which tests ran and what they said. "Published" and "passed" are different claims: read the results before making the second one.
- A render on a computer is not a headset. Say what is untested on the real device.
- If you break or delete something, say so and put it right.
- Only delete files you know you made. Generated game data can look like scratch files.
- Keep answers short and plain, with a picture and the full download link when there is a build.
