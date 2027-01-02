/**
 * The chestnut fort as data (see toybox/places.js for the fields). What it looks like is in hillfortLook.js, what happens in hillfortPlay.js.
 *
 *   One road winds from the gate in the south to the fort in the middle (ROADS): once round in the west, then a serpentine of four lanes in the
 *   north, then round again and in. Between the lanes are the PADS, so that most towers reach two or three lanes at once. WIDE apart: there is
 *   room between two lanes for a tower with its price tags and for the ballista to drive past.
 *
 *              ╭──────────────────────╮
 *              │ ╭──────────────────╮ │      `breach`: where the fence is broken, in the east; from the second stage on some
 *              │ ╰────────────────╮ │ │      come in there and have only half of the way
 *              │   ╭──── fort ──╮ │ ╰─╯      `sky`: the paper eagles do not need the road
 *              │   │     ╰──────┼─┼──── breach
 *              ╰─╮ ╰────────────┴─╯
 *               gate
 *
 *   TREES          two old apple trees: shoot the red disc, and a net full of apples comes down on the road
 *   FORGE, HORN    the smithy, where the ballista is made better, and the plate that calls the next wave
 *
 *   +x is east, and lies to the left of whoever looks north, along +z. Angles are from north towards east: x = sin a, z = cos a.
 */
import { groundLevel } from '../../config.js';
import { createRoads } from '../../sim/clinic.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel, RAD = Math.PI / 180;
const spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });
const polar = (deg, r) => [Math.round(Math.sin(deg * RAD) * r), Math.round(Math.cos(deg * RAD) * r)];
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });

/** How far apart the lanes lie: they are laid out below in small, and this is what every length of the road is multiplied by. */
const WIDE = 3.5;
/** Half the width of the road: three men abreast, and some grass trodden down on both sides. */
export const ROAD_HALF = 68;
export const LAND = Object.freeze({ x: 700 * WIDE, z: 690 * WIDE, h: 1400 });
/** What lies outside the fence was laid out round a field of 1400 by 1380: a place of that plan on the land as it is, as far beyond the fence as it was. */
const moved = (v, was, now) => (Math.abs(v) > was ? v + Math.sign(v) * (now - was) : v / was * now);
export const outside = (x, z) => [moved(x, 1400, LAND.x), moved(z, 1380, LAND.z)];
/** The fort: a round palisade with its opening where the road comes in. `size`: how much bigger it is than it is drawn in hillfortLook.js. */
export const FORT = spot(0, 0, { r: 131, gate: 204, size: 1.6 });

// --- The road ---
/** Points of the road between two angles, the radius going from r0 to r1. */
const bow = (a0, a1, r0, r1 = r0, by = 20) => { const n = Math.max(1, Math.round(Math.abs(a1 - a0) / by)); return Array.from({ length: n + 1 }, (_, i) => polar(a0 + (a1 - a0) * i / n, r0 + (r1 - r0) * i / n)); };
const SMALL = [522, 412, 302, 192], [A, B, C, D] = SMALL, wide = list => list.map(([x, z]) => [x * WIDE, z * WIDE]);
export const LANES = Object.freeze(SMALL.map(r => r * WIDE));
const first = [[-60, -585], ...bow(195, 426, A), polar(434, A - 26), polar(436, (A + B) / 2), polar(434, B + 26), ...bow(426, 300, B), polar(291, B - 24), polar(288, (B + C) / 2), polar(291, C + 24), ...bow(300, 428, C, C + 20)];
const then = [...bow(482, 560, C + 78, C + 72), ...bow(580, 640, C + 36, D + 20), ...bow(660, 860, D, D - 6)];
export const NODES = Object.freeze({ gate: [-60 * WIDE, -LAND.z], join: polar(462, (C + 62) * WIDE), breach: [LAND.x, -40 * WIDE], sky: [0, -LAND.z], fort: polar(FORT.gate, FORT.r - 8) });
export const EDGES = Object.freeze([
    { from: 'gate', to: 'join', via: wide(first) },
    { from: 'breach', to: 'join', via: wide([[560, -60], [450, -76]]) },
    { from: 'join', to: 'fort', via: wide(then) },
    { from: 'sky', to: 'fort', via: wide([[190, -560], [400, -330], [470, 20], [330, 330], [0, 440], [-290, 260], [-250, -60], [-110, -130]]) },
]);
export const ROADS = createRoads(NODES, EDGES);
/** The lanes one can see; the eagles' way is in the air. */
export const ROAD_EDGES = ROADS.edges.filter(e => e.from !== 'sky');

// --- Where one can build ---
const pad = (deg, r) => spot(...polar(deg, r * WIDE));
export const PADS = Object.freeze([
    pad(-44, (A + B) / 2), pad(-8, (A + B) / 2), pad(26, (A + B) / 2), pad(56, (A + B) / 2),
    pad(-52, (B + C) / 2), pad(-22, (B + C) / 2), pad(14, (B + C) / 2 + 6), pad(46, (B + C) / 2 + 13),
    pad(-36, (C + D) / 2), pad(4, (C + D) / 2), pad(44, (C + D) / 2),
    pad(106, 285), pad(150, 282), pad(190, 452), pad(222, 392), pad(256, 372), pad(128, 490),
    pad(-26, (A + B) / 2), pad(9, (A + B) / 2), pad(41, (A + B) / 2), pad(-37, (B + C) / 2), pad(30, (B + C) / 2 + 9),
]);
export const TAG = Object.freeze({ out: 92, r: 38, solid: 21 });

// --- What stands between the lanes ---
const tree = (deg, r, toward) => { const [x, z] = polar(deg, r), e = ROAD_EDGES.map(o => o.pts.map(p => ({ x: p[0], z: p[1] }))).flat().filter(p => Math.abs(Math.hypot(p.x, p.z) - toward) < 40).reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); return Object.freeze({ tree: spot(x, z), at: e }); };
/** Each tree: where it stands, the disc to shoot at, and where its net hangs over the road. */
export const TREES = Object.freeze([tree(-4, C * WIDE + 104, C * WIDE), tree(232, 288 * WIDE - 104, 288 * WIDE)].map(({ tree: t, at }) => { const dx = t.x - at.x, dz = t.z - at.z, d = Math.hypot(dx, dz); return Object.freeze({ x: t.x + dz / d * 42, z: t.z - dx / d * 42, tree: t, at }); }));
export const FORGE = spot(...polar(100, FORT.r + 58), { r: 26 });
/** The notice board stands outside the fence in the south, so that it hides nothing of the battle; it is w by h, leans back by `lean` and looks along `turn`. On the plate by the start one looks at it through a spyglass (hillfortBoard.js). */
const PLATE = { x: -190, z: -470 }, POST = { x: -660, z: -LAND.z - 300 };
export const BOARD = spot(PLATE.x, PLATE.z, { r: 34, post: spot(POST.x, POST.z), turn: Math.atan2(PLATE.x - POST.x, PLATE.z - POST.z), w: 560, h: 328, up: 226, lean: 0.06 });
export const HORN_PLATE = spot(...polar(285, FORT.r + 58), { r: 26 });

export const HILLFORT_MAP = {
    vehicle: 'ballista', caps: { soft: 770, last: 1150 },
    arena: {
        id: 'toybox-hillfort', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            cyl('fort', FORT.x, FORT.z, FORT.r, 140),
            ...TREES.map((o, i) => cyl(`tree.${i}`, o.tree.x, o.tree.z, 15, 240)),
        ],
    },
    sky: { fogDensity: 0.00017, horizon: 0xdcc38e, background: 0x8db0c4, light: { ambient: 0.24, hemi: [0xffe9c8, 0x6a5a3a, 0.62], sun: [0xffd090, 1.25], sunDir: [-0.55, 0.62, -0.5] } },
    starts: [[0, F + 40, -400, Math.PI], [250, F + 40, 90, 1.6], [-250, F + 40, 90, -1.6]],
    stages: [
        { kind: 'vanguard', points: 32, target: 230, why: 'Tin legionaries march along the winding road to your fort in the middle. Drive onto a price tag between two lanes to put up a tower with your acorns, and help with the ballista: [fire].' },
        { kind: 'breach', points: 36, target: 210, why: 'The legion has broken through the fence in the east, and has brought catapults and rams. A stone puts a tower out of work: drive near it and blow the horn with [flares].' },
        { kind: 'boss', points: 32, target: 165, why: 'The Great Tortoise rolls in on four thread reels. Shoot them off with [fire] where many of your towers reach it, because there it will stop.', boss: { kind: 'great' } },
    ],
    toys: [[-LAND.x + 100, F + 18, LAND.z - 120], [LAND.x - 100, F + 18, LAND.z - 240], [LAND.x - 140, F + 18, -LAND.z + 140]],
};
