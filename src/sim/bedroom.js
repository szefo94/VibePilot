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
 *   the desk     against the north wall: a slab on an end panel that reaches the floor (east) and one that hangs from the
 *                slab on two feet (west), 90 u of air under it — so the space under the desk is a tunnel: in at the open
 *                south face, out under the west panel, past the PC under the slab's east half (D-05). On it the monitor
 *                (35 u from the wall), the keyboard and the mouse
 * The door beside the bed and the posters lie flat on the walls: the wall is their solid.
 * Authoring rules the tests hold this file to (tests/solids.mjs data*): everything inside the room; nothing thinner than
 * 8 u; each flag's y the surface under it, its pickup cylinder clear of anything hard; the starts and respawn disks in
 * open air for a bot's 19 u wing reach; the fan's blades at least 100 u under the ceiling; the under-bed and under-desk
 * gaps free; every route node, loop node, hold circle and passage exit in open air and reached by a bot-sized flood fill
 * from both starts; the routed passages at least 60 × 40 clear; the same count of attack routes for each team (D-03);
 * every landing spot flat and open to the ceiling over its whole disk, its approach chain in open air and reached.
 * Where a number and a rule disagree, the number moves.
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
/** A route node: a point, and what a bot does on the leg to it (`passage`, `gate`). */
const at = (x, y, z, more) => ({ x, y, z, ...more });
/** n directions round a circle, the first along +z: [sin, cos, angle] — a yaw box turned by `angle` points its own +z that way. */
const spokes = n => Array.from({ length: n }, (_, k) => { const a = k * 2 * Math.PI / n; return [Math.sin(a), Math.cos(a), a]; });

/**
 * The desk against the north wall: a slab on its east end panel and, at its west end, a panel that hangs from the slab on
 * two feet — 90 u of air under it between the feet, the under-desk tunnel's west opening (D-05, D-10: a pocket with one
 * opening could carry no route through it). The PC stands under the slab's east half; on the slab the monitor, keyboard
 * and mouse. Hard (D-06).
 */
const desk = [
    box('desk.top', [-231, 231, 594], [231, 247, 825]),
    box('desk.leftPanel', [-231, 40, 594], [-215, 231, 825]), // hangs from the slab: open under it from the floor to y 40
    box('desk.foot.sw', [-231, groundLevel, 594], [-215, 40, 610]),
    box('desk.foot.nw', [-231, groundLevel, 809], [-215, 40, 825]),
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
 *   routes    the bots' roles (server/sim/roles.mjs). The islands keys stay — attack.lanes and commitR, defend.radius and
 *             leash, hunt.center and radius — and the room adds its own (D-10):
 *     paths         hand-laid routes, { id, team, role, nodes } with role attack or carry: a bot flies them node to node. Three
 *                   attack routes a team, in this order — the open route over the fan (D-23's normal way), the blade route
 *                   through the fan's disc, and the route through the team's passage (Red under the desk, Blue under the
 *                   bed) — and one carry route home, the straightest way there is: down the middle, past the chair on
 *                   the carrier's own side of it. A route's last node is in the flag's pickup cylinder at the height of
 *                   the cloth, the middle of it — a node near the cylinder's top is missed by half the bots that reach
 *                   it. A node is { x, y, z } and may carry
 *                     passage  the id of the passage this leg flies: the bot fights nothing there
 *                     gate     { fan: true, arc, hold: { x, y, z, r } }: the node lies in the fan's blade plane. A bot
 *                              crosses the plane at the node or up to `arc` radians either side of it round the hub —
 *                              wherever no blade is due when it gets there — and waits round the hold circle beside
 *                              the disc when its line is not free (D-11, D-23). Both teams climb through: the run at
 *                              the gate starts low outside the disc and ends high over it
 *                   Attackers keep right, as on the islands: northbound west of the middle, southbound east of it, and
 *                   each flag is crossed from the attackers' left — eastbound over the desk, westbound over the bed — so
 *                   nothing is flown at the monitor or the headboard behind a flag
 *     attack.commitR  the islands' key (inside it an attacker fights nobody and takes the flag), here the whole room: an
 *                   attacker on its route to a flag that is home never leaves it for a fight. Measured (128 seeds off
 *                   the spike's own): 0.63 captures a match at 160, 0.79 at 250, 0.99 at 600, 1.23 at 1500
 *     hunt.nodes    the hunters' loop round the middle, under the chandelier's trinkets and over the chair's back
 *     defend.nodes  by team: four points round the own flag, defend.radius from it, 190 over its surface
 *   passages  the room's gaps, { id, routed, box: { min, max }, exits: [a, b] }: `routed` ones carry a bot route; the
 *             others are a human's shortcut only (D-10). A human inside a box is cut off at its two exits (D-13)
 *   landings  where a parachuting flag may settle (D-12; server/sim/flags.mjs), { id, x, z, r, y, approach }: a flat disk
 *             of radius r round (x, z) on one surface, y its height — the bedding round the Red pole and at the bed's
 *             north-east corner, the bare desk top round the Blue pole and left of the keyboard, the chair's seat, and
 *             six areas of bare floor: two along the west wall, two in the strip along the east wall, one between the
 *             bed and the chandelier, one between the chair and the desk. A flag let go over a disk falls onto it, one
 *             let go within the engine's SLIDE_MAX of a disk's edge slides to it, and one with no disk in reach goes
 *             home — the room's corners, the air over both groups of toys, under the bed and under the desk. The disks
 *             do not overlap; each centre is at least 100 u from every toy.
 *             `approach` is the bots' marked way down to a flag that lies there (server/sim/roles.mjs), [x, y, z] nodes
 *             from open air to 35 u or so over the surface, each lower than the one before, the last 75 to 110 u short of the
 *             centre: the pass through the flag is flown along the line from that node on — westbound over the bed's
 *             pole and eastbound over the desk's, as the attackers cross them, into the chair's seat from its open
 *             north side, and along the wall in both strips — so that what stands beyond the flag is open air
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
    routes: {
        attack: { lanes: [120, 160], commitR: 1500 },
        defend: {
            radius: 170, leash: 300,
            nodes: [
                [at(-120, 305, -530), at(120, 305, -530), at(120, 305, -770), at(-120, 305, -770)],
                [at(-120, 437, 770), at(120, 437, 770), at(120, 437, 530), at(-120, 437, 530)],
            ],
        },
        hunt: { center: { x: 0, z: 0 }, radius: 140, nodes: [at(-260, 450, 330), at(260, 450, 330), at(260, 450, -330), at(-260, 450, -330)] },
        paths: [
            // Red (team 0) flies north, west of the middle, and crosses the desk eastbound
            { id: 'red.open', team: 0, role: 'attack', nodes: [
                at(-100, 470, -560), at(-170, 600, -320), at(-150, 705, -120), at(-140, 705, 120), at(-250, 560, 380), at(-270, 450, 480),
                at(-190, 370, 570), at(0, 350, 650),
            ] },
            { id: 'red.blade', team: 0, role: 'attack', nodes: [
                at(-110, 470, -550), at(-170, 440, -300),
                at(-130, 660, 0, { gate: { fan: true, arc: 0.6, hold: { x: -300, y: 453, z: -400, r: 60 } } }),
                at(-110, 720, 170), at(-200, 600, 380), at(-270, 450, 480), at(-190, 370, 570), at(0, 350, 650),
            ] },
            { id: 'red.underDesk', team: 0, role: 'attack', nodes: [
                at(-120, 430, -540), at(-230, 330, -250), at(-140, 200, 60), at(-40, 80, 330), at(10, 20, 500),
                at(-60, -5, 640, { passage: 'underDesk' }), at(-150, -5, 705, { passage: 'underDesk' }), at(-275, -5, 715, { passage: 'underDesk' }),
                at(-310, 50, 620), at(-310, 220, 430), at(-240, 340, 290), at(-200, 393, 420), at(-190, 370, 570), at(0, 350, 650),
            ] },
            { id: 'red.carry', team: 0, role: 'carry', nodes: [
                at(-60, 330, 450), at(-80, 310, 250), at(-80, 290, 50), at(-70, 265, -200), at(-50, 240, -450), at(0, 218, -650),
            ] },
            // Blue (team 1) flies south, east of the middle, and crosses the bed westbound
            { id: 'blue.open', team: 1, role: 'attack', nodes: [
                at(100, 470, 560), at(170, 600, 320), at(150, 705, 120), at(140, 705, -120), at(250, 520, -380), at(270, 360, -480),
                at(190, 240, -570), at(0, 218, -650),
            ] },
            { id: 'blue.blade', team: 1, role: 'attack', nodes: [
                at(110, 470, 550), at(170, 440, 300),
                at(130, 660, 0, { gate: { fan: true, arc: 0.6, hold: { x: 300, y: 453, z: 400, r: 60 } } }),
                at(110, 720, -170), at(200, 580, -380), at(270, 400, -470), at(190, 240, -570), at(0, 218, -650),
            ] },
            { id: 'blue.underBed', team: 1, role: 'attack', nodes: [
                at(120, 430, 540), at(250, 330, 250), at(230, 180, -20), at(90, 40, -180), at(40, -9, -300),
                at(30, -9, -420, { passage: 'underBed' }), at(110, -9, -540, { passage: 'underBed' }), at(215, -9, -590, { passage: 'underBed' }),
                at(305, -9, -590, { passage: 'underBed' }),
                at(315, 70, -470), at(315, 200, -300), at(250, 261, -170), at(195, 270, -330), at(190, 240, -570), at(0, 218, -650),
            ] },
            { id: 'blue.carry', team: 1, role: 'carry', nodes: [
                at(150, 260, -400), at(220, 290, -180), at(240, 320, 30), at(210, 335, 260), at(150, 350, 480), at(0, 350, 650),
            ] },
        ],
    },
    passages: [
        { id: 'underBed', routed: true, box: { min: [-412, groundLevel, -800], max: [248, 32, -363] }, exits: [[30, -9, -315], [295, -9, -590]] },
        { id: 'underDesk', routed: true, box: { min: [-231, groundLevel, 594], max: [100, 231, 825] }, exits: [[-40, 20, 560], [-275, -5, 712]] },
        { id: 'behindMonitor', routed: false, box: { min: [-80, 247, 790], max: [80, 400, 825] }, exits: [[-112, 320, 800], [112, 320, 800]] },
        { id: 'chandelier', routed: false, box: { min: [-130, 500, -130], max: [130, 600, 130] }, exits: [[-185, 540, 0], [185, 540, 0]] },
        { id: 'chairBase', routed: false, box: { min: [-20, groundLevel, 50], max: [180, 160, 250] }, exits: [[-65, 60, 150], [225, 60, 150]] },
    ],
    landings: [
        { id: 'bed.flag', x: 0, z: -650, r: 140, y: 115, approach: [[330, 300, -470], [230, 200, -590], [110, 150, -640]] }, // 10 u short of the headboard; the plush is 155 u north-west of its edge
        { id: 'bed.east', x: 150, z: -470, r: 90, y: 115, approach: [[160, 300, -130], [155, 200, -280], [150, 150, -385]] },
        { id: 'desk.flag', x: 0, z: 648, r: 50, y: 247, approach: [[-290, 400, 560], [-170, 320, 640], [-75, 285, 662]] }, // between the desk's south edge and the keyboard
        { id: 'desk.left', x: -175, z: 680, r: 50, y: 247, approach: [[-350, 400, 470], [-330, 320, 600], [-265, 285, 675]] },
        { id: 'chair.seat', x: 80, z: 150, r: 60, y: 190, approach: [[80, 330, 480], [80, 260, 360], [80, 225, 245]] }, // between the armrests, in at the open north side
        { id: 'floor.west.south', x: -220, z: -170, r: 80, y: groundLevel, approach: [[-250, 260, 330], [-235, 40, 60], [-225, -15, -70]] },
        { id: 'floor.west.north', x: -220, z: 120, r: 80, y: groundLevel, approach: [[-250, 260, -330], [-235, 40, -110], [-225, -15, 30]] },
        { id: 'floor.middle', x: -60, z: -250, r: 60, y: groundLevel, approach: [[-300, 240, 60], [-270, 60, -150], [-160, -15, -240]] },
        { id: 'floor.north', x: 130, z: 460, r: 80, y: groundLevel, approach: [[330, 220, 180], [310, 60, 360], [230, -15, 440]] },
        { id: 'floor.east.north', x: 320, z: 150, r: 50, y: groundLevel, approach: [[320, 260, 560], [320, 40, 360], [320, -15, 240]] },
        { id: 'floor.east.south', x: 320, z: -240, r: 50, y: groundLevel, approach: [[330, 260, -640], [325, 40, -450], [320, -15, -330]] },
    ],
});
