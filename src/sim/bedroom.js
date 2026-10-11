/**
 * The bedroom: the authored data of the Bedroom capture-the-flag arena — a teenager's room flown by toy-scale planes.
 * Plain numbers and arrays only (nothing from three.js, nothing built from a seed), shared by the server
 * (server/world.mjs createAuthoredWorld) and, from Phase 8.1, the client. src/net/arena.js makes it the ARENAS.bedroom row.
 *
 *   box(id, min, max, m)            an axis-aligned box primitive (src/sim/solids.js reads these)
 *   ybox(id, c, half, yaw, m)       a box of half-extents `half` around centre c, turned by `yaw` about the vertical
 *   cyl(id, cx, cz, r, y0, y1, m)   a vertical cylinder
 *   sph(id, c, r, m)                a sphere
 *   BEDROOM                         the room: every number a mode or the engine needs (D-06 of Phase 4: data, never mode code)
 *
 * Scale: 1 m of real room = 330 world units, so the room is 825 (x) × 1650 (z) × 825 (y) and a plane is fly-sized next
 * to the furniture (D-01). +z is north: the bed stands against the south wall, the desk against the north one. Every
 * number here is a starting value: later plans tune them by the bot-vs-bot balance run, never by eye.
 *
 * src/sim is DOM-free (ESLint enforces it): no browser globals, imports only ./*.js, ../config.js and
 * ../../three.module.min.js, so plain Node can import it.
 */
import { groundLevel } from '../config.js';
import { HARD, SOFT } from './solids.js';

/** An axis-aligned box from corner `min` to corner `max` ([x, y, z] each). */
export const box = (id, min, max, m = HARD) => ({ k: 'box', id, min, max, m });
/** A box of half-extents `half` around centre `c`, turned by `yaw` radians about the vertical (+z towards +x, as a plane's heading). */
export const ybox = (id, c, half, yaw, m = HARD) => ({ k: 'ybox', id, c, half, yaw, m });
/** A vertical cylinder of radius r around (cx, cz), from height y0 to y1. */
export const cyl = (id, cx, cz, r, y0, y1, m = HARD) => ({ k: 'cyl', id, cx, cz, r, y0, y1, m });
/** A sphere of radius r around centre `c`. */
export const sph = (id, c, r, m = HARD) => ({ k: 'sph', id, c, r, m });

/** The desk against the north wall: a slab on two end panels, the PC under its right half. Hard (D-06). */
const desk = [
    box('desk.top', [-231, 231, 594], [231, 247, 825]),
    box('desk.leftPanel', [-231, groundLevel, 594], [-215, 231, 825]),
    box('desk.rightPanel', [215, groundLevel, 594], [231, 231, 825]),
    box('pc', [100, groundLevel, 620], [200, 150, 800]), // the under-desk gap x −215 … 100 stays open (D-05)
];

/** The bed against the south wall: a frame on four legs — 82 u of air under it (D-05) — and the mattress, soft (D-06). */
const bed = [
    box('bed.frame', [-412, 32, -825], [248, 60, -363]),
    box('bed.leg.sw', [-412, groundLevel, -825], [-382, 32, -795]),
    box('bed.leg.se', [218, groundLevel, -825], [248, 32, -795]),
    box('bed.leg.nw', [-412, groundLevel, -393], [-382, 32, -363]),
    box('bed.leg.ne', [218, groundLevel, -393], [248, 32, -363]),
    box('bed.mattress', [-412, 60, -825], [248, 115, -363], SOFT),
];

/**
 * bedroom — the room and the arena numbers (the islands keys of src/net/arena.js, so the flag engine and the bots' roles
 * read it as they read the islands row):
 *   room      the inner faces of the walls, floor and ceiling: the room shell is the arena's edge (D-04)
 *   floor     the floor's height (groundLevel, so every "below the ground" rule keeps meaning the floor) · ceiling
 *   solids    the furniture: every primitive with an id and a material, hard or soft
 *   flags     the flag sites, by team: Red (0) on the bed in the south, Blue (1) on the desk in the north, 1300 apart —
 *             27.1 s at full speed (D-01, D-02); y is the surface each pole stands on (the engine's floorAt there)
 *   starts    team starts `back` behind the own flag, `abreast` between neighbours, at height y: open air over the furniture
 *   respawn   a disk of `radius` around the start's centre, up to dy higher, heading towards the centre ± yaw
 *   bounds    the half-widths zoneOf reads: just inside the shell, so the shell is always met first
 *   caution   0: no warning band, no hologram wall — the walls are solid (D-04)
 *   softInset how far from the bounds the bots turn back (the islands use half their caution band)
 *   groundMargin  how close to the floor a bot flies (the islands' 45 would forbid the 82 u under-bed gap)
 *   patrolY   the height the bots' patrol legs are drawn around
 *   pickup    the flag's pickup cylinder, as on the islands
 *   routes    the bots' roles: the islands keys, so the objective layer runs unchanged until the room's own paths exist
 */
export const BEDROOM = Object.freeze({
    id: 'bedroom',
    room: { min: [-412.5, groundLevel, -825], max: [412.5, 775, 825] },
    floor: groundLevel,
    ceiling: 775,
    solids: [...desk, ...bed],
    flags: [{ x: 0, z: -650, y: 115 }, { x: 0, z: 650, y: 247 }],
    starts: { back: 70, abreast: 30, y: 450 },
    respawn: { radius: 60, dy: 30, yaw: 0.4 },
    bounds: { x: 412, z: 825 },
    caution: 0,
    softInset: 40,
    groundMargin: 18,
    patrolY: 450,
    pickup: { r: 40, above: 40 },
    routes: { attack: { lanes: [120, 160], commitR: 160 }, defend: { radius: 130, leash: 300 }, hunt: { center: { x: 0, z: 0 }, radius: 140 } },
});
