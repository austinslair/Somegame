# Models, materials and light

Contents: Models · Windows and rooms · Walls, signs and murals · Roads and ground · Materials · Light · Screens and small games · Looking at the result

## Models
- Work in metres and look up real sizes: door 2.1 m, sill 0.9 m, street lamp 6 to 9 m, kerb 0.15 m, parapet 1 m.
- Round things need enough sides for the distance they are seen from: about 24 to 32 close up, 8 to 12 further away, plus smooth normals. Flat facets on a pipe read as "low poly" at once.
- Turned shapes (lathe), swept tubes and skinned rings make most street furniture. Build small helpers for these and reuse them.
- Two or three levels of detail. The far one keeps the silhouette and the colours; it must not change size or jump.
- Collision follows the visible shape, simplified. Test standing on it, walking into it and grabbing it.
- Placement is part of the model. Check for room, for the road, for doors, for trees above and for other props before putting it down. Leave people space to walk.

## Windows and rooms
- A window is a hole with depth: reveal, frame, sashes at slightly different depths, glass, sill, lintel.
- Rooms behind glass can be pictures with depth ("interior mapping"): render a few furnished rooms once, store colour and depth, and find where the look meets them in the shader. One read is enough for bare walls and ceilings; search only where something stands in the way. The allowed error must grow with depth, because one texel covers more depth the further in it lies. A fixed error makes ragged edges and wastes reads.
- Choose the room by what the building is. Light some at night, not all, with varied colour.

## Walls, signs and murals
- A painted wall has no windows behind it. Make one real wall there and paint on that; do not hang a panel in front of a front with windows.
- Paint takes the relief of its wall: let the wall's own bricks show through, and let paint be missing where it has flaked. Do not bake a second set of bricks into the picture.
- Art needs shading, light and depth. Flat clip-art looks unfinished at building size.
- Decals need a small pull towards the eye that grows with distance, or they flicker.

## Roads and ground
- Layer it: base, large soft variation, stones close up, wheel tracks, seams, sealed cracks, patches with clean edges, paint worn off the high spots.
- Holes and covers need depth and a rim, not a dark blot. Water lies in the low parts only.

## Materials
- Each has a colour, a roughness and either is metal or is not. Wet, polished and painted differ mainly in roughness.
- Break up large surfaces at two scales: metres and centimetres. Fade the small one out before it turns to noise.

## Light
- Every thing you add must react to every light in the scene: sun, sky, lamps, shop windows. Something lit by only one of them looks pasted in.
- Store the direction of lamp light as well as its strength, or everything near a lamp looks equally flat.
- Darken where things meet: under props, in corners, below sills. A soft contact shadow stops things from floating.
- Lamps make pools with darker road between them. If the whole street is equally bright, lower the reach before the strength.
- Check bright surfaces near lamps for burnt-out white.
- Paint is mixed over a surface, light is added to it. A decal that glows is using the wrong blend mode.

## Screens and small games
- Draw them at the device's real pixel size and look at them at the size they have in the world.
- Give each a start, pause and end, save the best score, pause when put away, and let every game be played with the input the player really has (one finger, not a keyboard).

## Looking at the result
Take the same four views each time: at arm's length, from the side at a steep angle, from across the street, and from far off. Then repeat at night. Put old and new next to each other when judging a remake.
