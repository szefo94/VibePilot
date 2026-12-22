/**
 * Which generator makes the islands:
 *   single-player   world/landscape.js: relief shaped by simulated rivers on a 4-unit grid, its own ground shader and woods (docs/LANDSCAPE.md)
 *   multiplayer     world/terrain.js: noise hills, flat-shaded facets on a 12-unit grid; ?terrain=old gives them to single-player too
 *
 * Not in multiplayer yet: a multiplayer room's server rebuilds the 12-unit fields from the World Manifest, so with ?mp
 * every page keeps the old islands whatever the URL says.
 * Pages that fly in a room (?bedroom, ?toybox) keep them as well: nobody sees the islands there, and the old ones are built faster.
 */
const params = new URLSearchParams(location.search);
export const NEW_LAND = params.get('terrain') !== 'old' && !['mp', 'bedroom', 'toybox'].some(p => params.has(p));
