/**
 * The solid-world seam: which authored room, if any, this page is flying in.
 *
 * A page has the seeded islands as its base world, always built at load. A solid room (the bedroom: src/sim/bedroom.js)
 * is entered over them (src/world/bedroom/index.js enterRoom), and every consumer that asks "where is the ground, the
 * ceiling, the edge?" asks this module first:
 *
 *   solidWorld()         the room in force — { solids, arena, floor, ceiling, now } — or null. null means the islands:
 *                        the height field, the altitude limit and MAP_BOUNDARY decide, exactly as before the seam existed.
 *                          solids    the collision engine over the arena (src/sim/solids.js createSolids): hit, segment, …
 *                          arena     the authored row it was built from (src/net/arena.js ARENAS[id])
 *                          floor     the floor's height · ceiling  the ceiling's
 *                          now()     epoch milliseconds, the fan's clock (D-07): the server's in a room, the page's own
 *                                    in the debug fly-through
 *   setSolidWorld(w)     the room module puts a room in force, or null to give the islands back
 *   ceilingNow(fallback) the ceiling in force: the room's, else `fallback` (the islands' ceilingLevel)
 *   roomHold()           true between entering a room and the next placement of the plane: the plane still stands at the
 *                        old world's coordinates, so nothing may read a crash off it (src/player/flight.js)
 *   setRoomHold(v)       set by the room module on entry, cleared by whoever places the plane next
 *
 * This module has no dependencies and must keep none: it is part of the single-player graph (src/player/flight.js reads
 * it every frame), where it stays null, so anything it pulled in would be loaded by every page.
 */
let world = null, hold = false;

export function setSolidWorld(w) { world = w ?? null; }
export function solidWorld() { return world; }
export function ceilingNow(fallback) { return world?.ceiling ?? fallback; }
export function setRoomHold(v) { hold = !!v; }
export function roomHold() { return hold; }
