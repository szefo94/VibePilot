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
 *   roomHold()           true between a world swap — entering a room or leaving it — and the next placement of the plane,
 *                        which meanwhile still stands at the other world's coordinates.
 *                        These functions ask the hold first and stand still while it is set:
 *                          updatePhysics             src/player/flight.js: no contact test of the room, no altitude
 *                                                    limit, no ground or MAP_BOUNDARY test
 *                          resolveCollisions         src/combat/collision.js: returns — no pickup, tube wall, obstacle,
 *                                                    unit, aircraft or enemy bullet against the plane, nor its own
 *                                                    shots against anything
 *                          updateCivilianCollisions  src/entities/civilians.js: returns
 *                          updateBasePerimeters      src/entities/fences.js: returns — no watchtower crash, no
 *                                                    perimeter alarm
 *                          updateArena               src/mp/ctf.js: returns with its warning line hidden — no wall
 *                                                    death, no TURN BACK or OUT OF BOUNDS read off the held pose; the
 *                                                    hologram wall is still drawn
 *                        and report() in src/mp/index.js sends no STATE meanwhile.
 *                        These readers, as known today, do NOT ask the hold:
 *                          the searchlight sweep in src/main.js. It reads the plane's x, z every frame and, after a room
 *                            is left (in a room the searchlights are parked), can alarm a base for 480 frames off the
 *                            held pose — that base's turrets fire faster meanwhile (src/ai.js). The sweep itself reads
 *                            no crash and no damage.
 *                          the camera and the HUD: they draw the held pose.
 *                          ace missiles (src/entities/rival.js), boss hits (src/entities/bosses.js) and minion bites
 *                            (src/entities/minions.js): they hurt the plane without asking the hold, and none of them
 *                            can act on a held pose in a mode a room can be swapped in. No ace flies where the server
 *                            flies the bots (src/mp/bots.js), and every such mode does (src/net/protocol.js MODES:
 *                            tdm, ctf, coop, rotation); a co-op run's boss is dismissed by its host when the run leaves
 *                            'live', before any MODE (src/mp/plot.js), and a room's park takes the air units
 *                            (src/world/bedroom/index.js); a latched minion's bite does not depend on where the plane
 *                            stands.
 *                        The arena data: every authored room's footprint also lies inside the islands' safe band
 *                        (tests/solids.mjs dataInsideIslandsSafe), so the islands' wall would read no room pose even
 *                        unheld; updateArena asks the hold all the same.
 *                        A new reader that can down or hurt the plane in a mode a room can be swapped in asks the hold
 *                        first and gets a reading with its control (bedroomHoldReaders in tests/browser-probes.mjs;
 *                        bedroomLeaveHold and bedroomLeaveHoldWall in tests/bedroom-browser.mjs).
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
