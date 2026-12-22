/**
 * Which generator makes the islands:
 *   (default)       world/terrain.js: noise hills, flat-shaded facets on a 12-unit grid
 *   ?terrain=new    world/landscape.js: relief shaped by simulated rivers on a 4-unit grid, its own ground shader and woods (docs/LANDSCAPE.md)
 *
 * Single-player only for now: a multiplayer room's server rebuilds the 12-unit fields from the World Manifest, so with ?mp
 * every page keeps the default whatever the URL says.
 */
const params = new URLSearchParams(location.search);
export const NEW_LAND = params.get('terrain') === 'new' && !params.has('mp');
