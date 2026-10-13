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
 *   roomHold()           true between a world swap — entering a room or leaving it — and the next placement of the plane.
 *                        The plane still stands at the other world's coordinates, so the functions that can take a crash
 *                        or a collision off its pose ask the hold first and stand still while it is set:
 *                          updatePhysics             src/player/flight.js: no contact test of the room, no altitude
 *                                                    limit, no ground or MAP_BOUNDARY test
 *                          resolveCollisions         src/combat/collision.js: returns — no pickup, tube wall, obstacle,
 *                                                    unit, aircraft or enemy bullet against the plane, nor its own
 *                                                    shots against anything
 *                          updateCivilianCollisions  src/entities/civilians.js: returns
 *                          updateBasePerimeters      src/entities/fences.js: returns — no watchtower crash, no
 *                                                    perimeter alarm
 *                        and report() in src/mp/index.js sends no STATE meanwhile.
 *                        NOT held: the searchlight sweep in src/main.js. It reads the plane's x, z every frame and, after
 *                        a room is left (in a room the searchlights are parked), can alarm a base for 480 frames off the
 *                        held pose — that base's turrets fire faster meanwhile (src/ai.js). The sweep itself reads no
 *                        crash and no damage. The camera and the HUD read the held pose as well.
 *                        A new reader that can down or hurt the plane asks the hold first.
 *   setRoomHold(v)       set by the room module on entering a room and on leaving it; cleared by whoever places the plane
 *                        next (respawnPlayer, src/game/respawn.js)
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
