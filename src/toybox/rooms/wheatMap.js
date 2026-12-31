/**
 * The field on fire as data (see toybox/places.js for the fields): Grandpa's wheat in August, at noon, with a fire coming down from the
 * north. What the solids look like is in wheatLook.js; a tractor is 70 long.
 *
 *   north, z > 240        wheat that is lost, and the fire in it; the wind blows south, to the farm
 *   BELT                  a strip right across the wheat: mown and ploughed, it holds the fire
 *   south of it           the wheat that is to be saved, and in it PLOT, a green corner in which quails live
 *   east, beyond the road a meadow full of stones, where no plough gets through; the POND, and the old DITCH from it, along the front of the
 *                         fire and then down to the yard. It has silted up in five places (PLUGS)
 *   south, z < −300       the yard: the barn under its thatched roof (BARN), the cottage, the machines (PARKED)
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 *   newWheat(random), newMeadow(random)   the two halves as something that can burn (sim/grassFire.js). No fire crosses the road between them
 *   newEarth(), newWater(earth)           the meadow as earth that can be dug (sim/snow.js), BASE thick, and the pond's water (sim/water.js)
 *   onDitch(s)            a point of the ditch, s from the pond: { x, z }
 */
import { groundLevel } from '../../config.js';
import { createGrass } from '../../sim/grassFire.js';
import { createSnow } from '../../sim/snow.js';
import { HARD } from '../../sim/solids.js';
import { createWater } from '../../sim/water.js';

const F = groundLevel;
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const soft = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

export const LAND = Object.freeze({ x: 760, z: 820, h: 800 }), CELL = 20;
export const WHEAT = Object.freeze({ x0: -700, z0: -300, nx: 46, nz: 45 }), MEADOW = Object.freeze({ x0: 260, z0: -300, nx: 22, nz: 45 });
export const BELT = Object.freeze({ z0: 80, z1: 240 }), PLOT = Object.freeze({ x: -420, z: -110, r: 128, keep: 34 });
/** Who sits in the belt, right where the combine has to pass. */
export const QUAILS = Object.freeze([[-20, 122], [-450, 126], [-230, 198]].map(([x, z]) => Object.freeze({ x, z })));

export const DIG = 8, BASE = 46, LEVEL = BASE - 6; // the cells of the earth; how thick it is; the highest the water stands
export const POND = Object.freeze({ x: 640, z: 150, r: 62 });
const LEGS = [[POND.x, POND.z], [290, 150], [290, -250]], LONG = LEGS.slice(1).map(([x, z], i) => Math.hypot(x - LEGS[i][0], z - LEGS[i][1]));
export const DITCH = Object.freeze({ long: LONG[0] + LONG[1], corner: LONG[0], half: 24, from: POND.r - 4 });
export const onDitch = s => { const i = s > LONG[0] ? 1 : 0, k = Math.max(0, Math.min(1, (i ? s - LONG[0] : s) / LONG[i])), [a, b] = [LEGS[i], LEGS[i + 1]]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k }; };
/** Where it has silted up: how far along it, and how much higher than the ground. A high one takes two buckets. */
export const PLUGS = Object.freeze([[104, -2], [196, 14], [296, -2], [440, 14], [570, -2]].map(([s, up]) => Object.freeze({ s, up, ...onDitch(s) })));

export const BARN = Object.freeze({ x: 0, z: -590, w: 270, d: 150, wall: 66, top: 146 }), HOUSE = Object.freeze({ x: -430, z: -640, w: 220, d: 130, h: 96 }), WAGON = Object.freeze({ x: 330, z: -500, w: 56, d: 100 });
export const CROSS = Object.freeze({ x: 335, z: -352 }); // a wayside cross with a wreath of poppies
export const PARKED = Object.freeze({ combine: [-250, -470], tractor: [-190, -640], excavator: [205, -715], firetruck: [195, -455] });
export const TREES = Object.freeze([[-690, -520, 1.1], [-620, -740, 0.9], [540, -560, 1], [640, -700, 1.15], [470, -760, 0.8], [715, -420, 0.8]].map(Object.freeze));
/** How high the thatch lies there, 0 beside the barn. */
export const roofAt = (x, z) => (Math.abs(x - BARN.x) > BARN.w / 2 + 16 || Math.abs(z - BARN.z) > BARN.d / 2 + 16 ? 0 : BARN.top - (BARN.top - BARN.wall) * Math.abs(z - BARN.z) / (BARN.d / 2 + 16));

export const newWheat = (random = Math.random) => createGrass({ ...WHEAT, cell: CELL }, { fuel: (x, z) => (Math.hypot(x - PLOT.x, z - PLOT.z) < PLOT.r + 8 ? 0 : 1), wind: [0, -0.35], random });
export const newMeadow = (random = Math.random) => createGrass({ ...MEADOW, cell: CELL }, { fuel: (x, z) => (x < 280 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 12 ? 0 : 0.92), wind: [0, -0.35], random });

/** How far (x, z) is from the middle of the ditch, and how far along it that is. */
export function besideDitch(x, z) {
    let best = { d: Infinity, s: 0 }, gone = 0;
    for (let i = 0; i < 2; i++) { const [ax, az] = LEGS[i], [bx, bz] = LEGS[i + 1], l = LONG[i], k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l))), d = Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k); if (d < best.d) best = { d, s: gone + k * l }; gone += l; }
    return best;
}
function depth(x, z) {
    const { d, s } = besideDitch(x, z), p = Math.hypot(x - POND.x, z - POND.z); let y = BASE - 20 * (1 - soft(11, 26, d));
    for (const o of PLUGS) { const k = 1 - soft(24, 38, Math.abs(s - o.s)); y += (Math.max(y, BASE + o.up * (1 - soft(18, 44, d))) - y) * k; }
    return Math.min(y, BASE - 22 * (1 - soft(POND.r - 16, POND.r + 8, p)));
}
export const newEarth = () => createSnow({ x0: 256, z0: -304, nx: 56, nz: 114, cell: DIG }, { depth, slope: 1.5 });
export const newWater = earth => { const w = createWater(earth, { x: POND.x, z: POND.z, r: POND.r - 14, level: LEVEL, rate: 0.3 }); for (let i = 0; i < 400; i++) w.step(); return w; };

const up = list => list.map(([x, y, z, a]) => [x, F + y, z, a]), W = -Math.PI / 2;
export const WHEAT_MAP = {
    vehicle: 'combine', caps: { soft: 480, last: 720 },
    arena: {
        id: 'toybox-wheat', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [box('barn', BARN.x, BARN.z, BARN.w, BARN.top - 20, BARN.d), box('house', HOUSE.x, HOUSE.z, HOUSE.w, HOUSE.h, HOUSE.d), box('wagon', WAGON.x, WAGON.z, WAGON.w, 48, WAGON.d), cyl('cross', CROSS.x, CROSS.z, 14, 110), ...TREES.map(([x, z, s], i) => cyl(`tree.${i}`, x, z, 17 * s, 150 * s))],
    },
    sky: { dome: true, fogDensity: 0.00024, horizon: 0xf6deb0, background: 0xf6deb0, light: { fogDensity: 0.00024, zenith: 0x5aa0d6, horizon: 0xf8e0ae, haze: 0xeac088, mountain: 0xa8a070, cloud: 0xfff2dc, clouds: 0.18, stars: 0, disc: 0xffffff, glow: 0xffe0a0, discSize: 0.999, ambient: 0.26, hemi: [0xfff8ec, 0x9a8450, 0.52], sun: [0xfff4dc, 0.94], sunDir: [0.24, 0.9, -0.34] } },
    starts: up([[226, 40, 122, W]]),
    stages: [
        { kind: 'belt', points: 26, target: 85, rides: ['tractor'], why: 'Fire is coming through the wheat, and fire needs something to burn. First mow a belt right across the field, then plough it, from one end to the other.', starts: up([[226, 40, 160, W], [-722, 40, 160, -W]]) },
        { kind: 'ditch', points: 22, target: 75, vehicle: 'excavator', why: 'A plough gets nowhere in the stony meadow. But an old ditch leads there from the pond. Dig out the places where it has silted up, and the water will hold the fire.', starts: up([[520, 40, 40, 0]]) },
        { kind: 'barn', points: 24, target: 80, vehicle: 'firetruck', why: 'The wind carries burning straw over the belt, to the wheat and to the thatched roof of the barn. Fill the tank at the ditch and put out whatever catches fire.', starts: up([[140, 40, -330, 0]]) },
        { kind: 'boss', points: 28, target: 140, vehicle: 'firetruck', rides: ['combine'], why: 'Lady Midday guards the corn, and she is angry: nobody has rested at noon, and nobody has left her the last sheaf. Cool her down, and then give her what is hers.', starts: up([[-150, 40, -230, 0.9], [-420, 40, -300, 0]]),
            boss: { kind: 'midday', wait: { at: [0, F, 420], ry: Math.PI, r: 20, h: 90 } } },
    ],
    toys: up([[-735, 18, -780, 0], [735, 18, -260, 0], [-735, 18, 60, 0]]).map(([x, y, z]) => [x, y, z]),
};
