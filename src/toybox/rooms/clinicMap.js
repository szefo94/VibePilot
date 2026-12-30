/**
 * The plush clinic as data (see toybox/places.js for the fields). What it looks like is in clinicLook.js and clinicRoom.js; Pola the
 * ambulance is 75 long and turns in a circle of 30.
 *
 *   The floor is a patchwork quilt (LAND), and the germs walk on bandages unrolled across it (NODES, EDGES → ROADS):
 *
 *                 the clinic, a blanket over the edge of the bed
 *       armchair      │                       pharmacy
 *            ╭────────┼────────╮
 *      [tube]│   ╭────┴────╮   │[syrup]       at three forks a gate (GATES) closes one of the two ways; at the first, by the door,
 *            │   │  Baron  │   │              they take turns
 *            ╰─┬─┴────╮╭───┴─┬─╯
 *    window ───╯      ╰╯     ╰─── tissues
 *                    door
 *
 *   PADS           ten places for an aid station; the price tags stand round them (TAG)
 *   STATIONS       the care pads round the middle, for Baron Fever
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { createRoads } from '../../sim/clinic.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });

export const LAND = Object.freeze({ x: 760, z: 680, h: 900 });
/** The walls of the nursery: beyond the quilt there is floor, and furniture along the walls. */
export const ROOM = Object.freeze({ x: 1260, south: -1120, north: 1180 });
export const CLINIC = spot(0, 500, { tentZ: 640, r: 104, w: 300, d: 130 });
export const PHARMACY = spot(610, 470, { r: 78, shelfX: 722, shelfW: 60, shelfD: 260, h: 190 });
export const BED = spot(-620, 480, { r: 46 });
export const CENTER = spot(0, 20, { r: 44 });

/** Four sneezing plush patients waiting around the nursery in Stage 1. */
export const PATIENTS = Object.freeze([
    spot(610, -590, { id: 'teddy', name: 'Teddy', color: 0xb67b45 }),
    spot(-610, -560, { id: 'bunny', name: 'Bunny', color: 0xe6d6c8 }),
    spot(-690, 20, { id: 'giraffe', name: 'Giraffe', color: 0xf0be48 }),
    spot(700, -70, { id: 'doll', name: 'Doll', color: 0xe5849c }),
]);

// --- The bandages ---------------------------------------------------------------------------------------------------------------------
export const RING = 172;
export const NODES = Object.freeze({
    door: [0, -690], window: [-780, -330], tissues: [780, -340],
    south: [0, -500], east: [430, -330], west: [-430, -330],
    inE: [140, -80], inW: [-140, -80], top: [0, 20 + RING],
    outE: [575, 40], outW: [-575, 40], farE: [400, 330], farW: [-400, 330],
    clinic: [0, 500],
});
const arc = (a0, a1, n = 4) => Array.from({ length: n - 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i + 1) / n; return [Math.round(Math.sin(a) * RING), Math.round(20 + Math.cos(a) * RING)]; });
export const EDGES = Object.freeze([
    { from: 'door', to: 'south' },
    { from: 'window', to: 'west', via: [[-610, -370]] },
    { from: 'tissues', to: 'east', via: [[610, -385]] },
    { from: 'south', to: 'east', via: [[190, -455]] },
    { from: 'south', to: 'west', via: [[-190, -455]] },
    { from: 'east', to: 'inE', via: [[290, -200]] },
    { from: 'west', to: 'inW', via: [[-290, -200]] },
    { from: 'east', to: 'outE', via: [[545, -170]] },
    { from: 'west', to: 'outW', via: [[-540, -180]], hide: [0.36, 0.86] },
    { from: 'inE', to: 'top', via: arc(2.19, 0) },
    { from: 'inW', to: 'top', via: arc(-2.19, 0) },
    { from: 'outE', to: 'farE', via: [[545, 215]], sticky: [0.2, 0.8] },
    { from: 'outW', to: 'farW', via: [[-545, 215]] },
    { from: 'top', to: 'clinic', via: [[0, 345]] },
    { from: 'top', to: 'farW', via: [[-150, 262], [-275, 262]] },
    { from: 'farE', to: 'clinic', via: [[250, 448]] },
    { from: 'farW', to: 'clinic', via: [[-250, 448]] },
]);
export const ROADS = createRoads(NODES, EDGES);
/** Where the cardboard tube lies, and the syrup: the hidden and the sticky stretch. */
const stretch = (from, to, key) => { const e = ROADS.edges.find(o => o.from === from && o.to === to), [a, b] = e[key].map(k => ROADS.at(e, k * e.len, {})); return { a, b, edge: e, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, long: Math.hypot(b.x - a.x, b.z - a.z), yaw: Math.atan2(b.x - a.x, b.z - a.z) }; };
export const TUBE = Object.freeze({ ...stretch('west', 'outW', 'hide'), r: 34 });
export const SYRUP = Object.freeze(stretch('outE', 'farE', 'sticky'));

/** Gates: the lever's plate stands at (x, z); `ways` are the two roads out of the node, the first is shut at the start. */
export const GATES = Object.freeze([
    spot(345, -415, { node: 'east', ways: ['outE', 'inE'], r: 30 }),
    spot(-345, -415, { node: 'west', ways: ['outW', 'inW'], r: 30 }),
    spot(72, 238, { node: 'top', ways: ['farW', 'clinic'], r: 30 }),
]);

/** Where an aid station can stand. `turn`: which way its price tags begin. */
export const PADS = Object.freeze([
    spot(0, -335), spot(405, -95), spot(-405, -95), spot(385, 195), spot(-385, 190), spot(690, 235), spot(-690, 225), spot(255, -590), spot(-255, -590), spot(140, 365),
]);
export const TAG = Object.freeze({ out: 54, r: 23, solid: 20 });

/** Treatment pads for Baron Fever's non-combat sequences in Stage 3. */
export const STATIONS = Object.freeze({
    ice: spot(-275, 90, { id: 'ice', label: 'Ice pack', act: 'fire', color: 0x58c8f0, hz: 523.25, r: 44 }),
    ecg: spot(275, 90, { id: 'ecg', label: 'Monitor', act: 'missile', color: 0x4ad69a, hz: 659.25, r: 44 }),
    tea: spot(165, -265, { id: 'tea', label: 'Warm tea', act: 'flares', color: 0xf4b63c, hz: 783.99, r: 44 }),
    quilt: spot(-165, -265, { id: 'quilt', label: 'Blanket', act: 'fire', color: 0xc07ef2, hz: 880.00, r: 44 }),
    heart: spot(0, -118, { id: 'heart', label: 'Tuck in', act: 'fire', color: 0xff6b84, hz: 1046.50, r: 44 }),
});
export const STATION_LIST = Object.freeze(Object.values(STATIONS));

/** What stands on the quilt itself, out of everybody's way. */
export const PROPS = Object.freeze({
    syrup: spot(395, 575, { r: 40, h: 150 }),
    mug: spot(-395, 590, { r: 46, h: 92 }),
    yarn: spot(-640, -150, { r: 42, h: 80 }),
    vitamins: spot(420, -590, { r: 36, h: 116 }),
});

export const CLINIC_MAP = {
    vehicle: 'ambulance', caps: { soft: 520, last: 760 },
    arena: {
        id: 'toybox-clinic', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            box('clinic.tent', CLINIC.x, CLINIC.tentZ - 2.5, CLINIC.w, 150, 85),
            box('pharmacy.shelf', PHARMACY.shelfX, PHARMACY.z, PHARMACY.shelfW, PHARMACY.h, PHARMACY.shelfD),
            { k: 'ybox', id: 'tube', c: [TUBE.x, F + TUBE.r, TUBE.z], half: [TUBE.r, TUBE.r, TUBE.long / 2], yaw: TUBE.yaw, m: HARD, hidden: true },
            ...Object.entries(PROPS).map(([id, o]) => cyl(`prop.${id}`, o.x, o.z, o.r, o.h)),
        ],
    },
    sky: { fogDensity: 0.00008, horizon: 0x46527c, background: 0x46527c, light: { ambient: 0.2, hemi: [0xffe6cc, 0x565a80, 0.5], sun: [0xffd6a4, 0.82], sunDir: [0.5, 0.72, -0.46] } },
    starts: [[0, F + 40, -470, 0]],
    stages: [
        { kind: 'triage', points: 26, target: 75, why: 'Four plush toys have caught a cold around the nursery. Drive up to each and press [fire] to take them to the clinic tent.' },
        { kind: 'ward', points: 34, target: 215, why: 'Germs are coming for the clinic along the bandages, and never twice the same way! Drive onto a price tag to put up an aid station where it reaches most of their roads.', starts: [[0, F + 40, -200, 0], [0, F + 40, 330, Math.PI]] },
        { kind: 'boss', points: 40, target: 120, why: 'Baron Fever has 41 degrees, and no fighting will help. Drive onto the care pads in the right order, and on each of them use its own key.', boss: { kind: 'fever', wait: { at: [BED.x, F, BED.z], ry: Math.PI / 2, r: BED.r, h: 95 } } },
    ],
    toys: [[-700, F + 18, -640], [700, F + 18, 640], [-520, F + 18, 640]],
};
