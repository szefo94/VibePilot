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
 * The room, south to north (a greybox: looks come later, the collision is final in kind):
 *   the bed      against the south wall and the west one: a frame on four legs with 82 u of air under it, the mattress
 *                (soft), the headboard along the wall, the curtain of the window above it (soft) and a plush toy (soft)
 *   floor toys   a car, blocks and a ball east of the middle between the bed and the chair; blocks and a ball west of it
 *                between the chair and the desk — the strips along both long walls and the middle of the floor stay bare
 *   the chair    a giant office chair east of the room's middle: a star base of five arms with a wheel at each end, a
 *                column, the seat, the back (south, as it faces the desk) and two armrests
 *   overhead     the ceiling fan in the middle, 115 u under the ceiling, and under it the chandelier: a stem, six arms
 *                and a trinket hanging from each arm's end
 *   the desk     against the north wall: a slab on two end panels that reach the floor — the space under it is a pocket,
 *                open to the south only — with the PC under its east half, and on it the monitor (35 u from the wall),
 *                the keyboard and the mouse
 * The door beside the bed and the posters lie flat on the walls: the wall is their solid.
 * Authoring rules the tests hold this file to (tests/solids.mjs data*): everything inside the room; nothing thinner than
 * 8 u; each flag's y the surface under it, its pickup cylinder clear of anything hard; the starts and respawn disks in
 * open air for a bot's 19 u wing reach; the fan's blades at least 100 u under the ceiling; the under-bed and under-desk
 * gaps free. Where a number and a rule disagree, the number moves.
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

const r2 = v => +v.toFixed(2);
/** n directions round a circle, the first along +z: [sin, cos, angle] — a yaw box turned by `angle` points its own +z that way. */
const spokes = n => Array.from({ length: n }, (_, k) => { const a = k * 2 * Math.PI / n; return [Math.sin(a), Math.cos(a), a]; });

/** The desk against the north wall: a slab on two end panels, the PC under its east half; on it the monitor, keyboard and mouse. Hard (D-06). */
const desk = [
    box('desk.top', [-231, 231, 594], [231, 247, 825]),
    box('desk.leftPanel', [-231, groundLevel, 594], [-215, 231, 825]),
    box('desk.rightPanel', [215, groundLevel, 594], [231, 231, 825]),
    box('pc', [100, groundLevel, 620], [200, 150, 800]), // the under-desk gap x −215 … 100 stays open (D-05)
    box('monitor', [-80, 247, 760], [80, 400, 790]),      // 35 u between it and the wall: a human-only gap
    box('keyboard', [-120, 247, 700], [120, 257, 750]),   // north of the flag site at z 650: the pole stands on the bare desk top
    box('mouse', [160, 247, 650], [190, 262, 690]),
];

/**
 * The bed against the south wall: a frame on four legs — 82 u of air under it (D-05) — the mattress, soft (D-06), the
 * headboard along the wall, the curtain above it flush with the wall (soft) and a plush toy on the bedding (soft), away
 * from the flag and the starts.
 */
const bed = [
    box('bed.frame', [-412, 32, -825], [248, 60, -363]),
    box('bed.leg.sw', [-412, groundLevel, -825], [-382, 32, -795]),
    box('bed.leg.se', [218, groundLevel, -825], [248, 32, -795]),
    box('bed.leg.nw', [-412, groundLevel, -393], [-382, 32, -363]),
    box('bed.leg.ne', [218, groundLevel, -393], [248, 32, -363]),
    box('bed.mattress', [-412, 60, -825], [248, 115, -363], SOFT),
    box('bed.headboard', [-412, groundLevel, -825], [248, 300, -800]),
    box('curtain', [-350, 300, -825], [200, 600, -812], SOFT),
    sph('plush', [-300, 155, -500], 40, SOFT),
];

/**
 * The office chair, its column at (80, 150): five arms 160 long, 24 wide and 20 high on the floor with a wheel at each
 * end, the column up to the seat, the seat, the back behind it and an armrest on a post either side. The gaps between
 * the arms and the space under the seat round the column are flyable (D-05).
 */
const CHAIR = { x: 80, z: 150 };
const chair = [
    cyl('chair.column', CHAIR.x, CHAIR.z, 14, -30, 160),
    ...spokes(5).flatMap(([sin, cos, a], k) => [
        ybox(`chair.arm.${k}`, [r2(CHAIR.x + sin * 80), groundLevel + 10, r2(CHAIR.z + cos * 80)], [12, 10, 80], a),
        sph(`chair.wheel.${k}`, [r2(CHAIR.x + sin * 160), groundLevel + 18, r2(CHAIR.z + cos * 160)], 18),
    ]),
    box('chair.seat', [CHAIR.x - 100, 160, CHAIR.z - 100], [CHAIR.x + 100, 190, CHAIR.z + 100]),
    box('chair.back', [CHAIR.x - 100, 160, CHAIR.z - 130], [CHAIR.x + 100, 420, CHAIR.z - 100]), // 260 tall, 30 under the bots' patrol height
    box('chair.armrest.w', [CHAIR.x - 100, 230, CHAIR.z - 70], [CHAIR.x - 80, 250, CHAIR.z + 70]),
    box('chair.armrest.e', [CHAIR.x + 80, 230, CHAIR.z - 70], [CHAIR.x + 100, 250, CHAIR.z + 70]),
    box('chair.armpost.w', [CHAIR.x - 100, 190, CHAIR.z - 20], [CHAIR.x - 80, 230, CHAIR.z + 20]),
    box('chair.armpost.e', [CHAIR.x + 80, 190, CHAIR.z - 20], [CHAIR.x + 100, 230, CHAIR.z + 20]),
];

/**
 * The chandelier under the fan: a stem down from the fan's hub, six arms radiating 120 u at y 560–575 (the first along +z,
 * so none hangs over the chair's seat) and a trinket hanging at y 520 from each arm's end. Between two arms' ends there
 * are 104 u of air.
 */
const chandelier = [
    cyl('chandelier.stem', 0, 0, 10, 560, 657),
    ...spokes(6).flatMap(([sin, cos, a], k) => [
        ybox(`chandelier.arm.${k}`, [r2(sin * 60), 567.5, r2(cos * 60)], [8, 7.5, 60], a),
        sph(`chandelier.trinket.${k}`, [r2(sin * 120), 520, r2(cos * 120)], 12),
    ]),
];

/** Toys on the floor: one group east of the middle between the bed and the chair, one west of it between the chair and the desk. */
const toys = [
    box('toy.car', [100, groundLevel, -250], [160, groundLevel + 30, -220]),
    box('toy.block.a', [180, groundLevel, -215], [220, groundLevel + 40, -175]),
    ybox('toy.block.b', [130, groundLevel + 20, -150], [20, 20, 20], 0.6),
    sph('toy.ball.a', [215, groundLevel + 25, -125], 25),
    box('toy.block.c', [-160, groundLevel, 440], [-120, groundLevel + 40, 480]),
    ybox('toy.block.d', [-200, groundLevel + 20, 500], [20, 20, 20], -0.4),
    sph('toy.ball.b', [-110, groundLevel + 25, 400], 25),
];

/**
 * bedroom — the room and the arena numbers (the islands keys of src/net/arena.js, so the flag engine and the bots' roles
 * read it as they read the islands row):
 *   room      the inner faces of the walls, floor and ceiling: the room shell is the arena's edge (D-04)
 *   floor     the floor's height (groundLevel, so every "below the ground" rule keeps meaning the floor) · ceiling
 *   fan       the ceiling fan (src/sim/solids.js): a disc at c, blades from the hub out to `tip`, one turn per periodMs
 *             (D-07). The blade plane is 115 u under the ceiling: there is a flyable gap above it (D-23)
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
    fan: { c: [0, 660, 0], hub: 14, tip: 165, blades: 4, width: 14, thick: 6, periodMs: 9000, phase: 0 },
    solids: [...desk, ...bed, ...chair, ...chandelier, ...toys],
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
