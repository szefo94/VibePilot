# The islands shaped by rivers

The single-player islands. Multiplayer keeps the older generator, which `?terrain=old` also gives to single-player: same seed, same coastlines, same bases;
other relief, ground, streams and woods. To compare one map: `/?seed=4242` and `/?seed=4242&terrain=old`.

## How the two differ

Neither is made of voxels: both are height fields, one height per grid point.

| | Old, multiplayer (`world/terrain.js`) | New, single-player (`world/landscape.js`) |
|---|---|---|
| Relief | layered noise × distance to the coast | uplift worn down by simulated rivers, then gullies, ledges, sea cliffs, stream beds |
| Grid | 12 units, one flat-shaded facet per triangle | 8 units for the rivers, 4 for the finished land, 4 levels of detail |
| Islets that touch | overlapping fields, a seam between them | one landmass |
| Ground colour | per facet, by height and slope | per pixel, by slope, damp, height, woods, distance to the sea (`world/landMesh.js`) |
| Light | sun, shadow map near the player | also the relief's own shadow everywhere, darker hollows, drifting cloud shadows |
| Woods | noise clumps | by damp, slope and height (`world/groves.js`), two models per kind |

## What it changes for the game

- **Bases** stand at the same coordinates and height. Villages, ruins and lighthouses may stand elsewhere: they look for low ground.
- **Collisions** read `heightAt()`, which samples the 4-unit field (`cell` on a field, `sim/heightField.js`). The mesh nearest the camera is that field.
  Trees stay scenery without collisions, as before.
- **Multiplayer** always has the old islands. The server rebuilds 12-unit fields from the World Manifest; the new land would need `cell` in the manifest and
  about nine times the heights, or a coarser copy for the server that then differs from what players see by up to a few units on crags.
- **Not possible with either**: overhangs, caves, arches. Those need a volume (voxels with surface nets) or solid models on top, and `heightAt()` would
  no longer be enough for collisions, bots and the minimap.

## Known limits

- On the level Low the ground uses a plain-light material without grain and cloud shadows (about 12% more frame time than the old islands, software renderer).
- Building the land takes longer than the old generator (`?perf` lists `init.raiseLand`, `init.finishLand`, `init.drawLand`); a worker could take it over.
- Its textures take about 14 MB of GPU memory, mipmaps included.
- Streams stop at the edge of a base; they do not cross it.
- Checked by the probe `newLand` (`npm run test:browser -- newLand`).
