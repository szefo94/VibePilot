/**
 * Grandpa's field as data (see toybox/places.js for the fields): a smallholding in late summer, worked with three machines.
 * What the solids look like is in fieldLook.js. Every y is measured from the ground; a tractor is 70 long.
 *
 *   south, z < -400   the yard: cottage, barn, the shed the machines stand in (PARKED), the wagon for the grain (WAGON)
 *   west              the strip to be ploughed, where three moles live (STRIP)
 *   east              the wheat, where three wild boars hide (WHEAT)
 *   between them      the lane after the rain, with whoever got stuck in it (STUCK)
 *   north             the vegetable patch (PATCH), and in its middle the Turnip, in sight from the start
 *
 *   a plot: { x0, z0, nx, nz }: its corner, and how many cells of CELL units it has each way
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true });
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });

export const LAND = Object.freeze({ x: 900, z: 920, h: 900 }), CELL = 14;
export const STRIP = Object.freeze({ x0: -800, z0: -360, nx: 42, nz: 40 }), WHEAT = Object.freeze({ x0: 212, z0: -360, nx: 42, nz: 40 }), PATCH = Object.freeze({ x0: -294, z0: 290, nx: 42, nz: 40 });
export const TURNIP = Object.freeze([0, 570]), ROOTS = Object.freeze([0.45, 1.55, 2.75, 3.9, 5.2]);
export const WAGON = Object.freeze({ x: 505, z: -440, w: 100, d: 56 }), CART = Object.freeze({ x: 430, z: 500, w: 56, d: 100 });
/** Who is stuck where, how big the puddle is, and where he goes to wait once he is out. */
export const STUCK = Object.freeze([
    { who: 'grandpa', x: -95, z: -190, r: 52, to: [-150, 250] }, { who: 'cow', x: 100, z: -40, r: 56, to: [130, 262] }, { who: 'car', x: -80, z: 110, r: 54, to: [-240, 300] },
].map(Object.freeze));
export const PARKED = Object.freeze({ tractor: [-330, -600], combine: [-215, -612], loader: [-105, -600] });
export const WOODS = Object.freeze([[-940, -700], [980, -250], [960, 260]]); // where boars go
export const HOUSE = Object.freeze({ x: 250, z: -700, w: 220, d: 130, h: 96 }), BARN = Object.freeze({ x: 620, z: -700, w: 260, d: 170, h: 120 }), SHED = Object.freeze({ x: -218, z: -612, w: 370, d: 150 });
export const TREES = Object.freeze([[-700, 420, 1], [-520, 560, 0.85], [-720, 700, 0.95], [-520, 780, 0.8], [-400, 420, 0.75], [760, 780, 1.1], [-640, -640, 1.15], [30, -800, 0.8]].map(Object.freeze));
export const POND = Object.freeze({ x: 680, z: 480, r: 120 });

export const FIELD_MAP = {
    vehicle: 'tractor', caps: { soft: 420, last: 620 },
    arena: {
        id: 'toybox-field', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            box('house', HOUSE.x, 0, HOUSE.z, HOUSE.w, HOUSE.h, HOUSE.d), box('barn', BARN.x, 0, BARN.z, BARN.w, BARN.h, BARN.d), box('shed', SHED.x, 0, SHED.z, SHED.w, 96, SHED.d),
            box('wagon', WAGON.x, 0, WAGON.z, WAGON.w, 48, WAGON.d), box('cart', CART.x, 0, CART.z, CART.w, 48, CART.d), cyl('pond', POND.x, POND.z, POND.r, 40), cyl('well', 90, -560, 26, 44),
            ...TREES.map(([x, z, s], i) => cyl(`tree.${i}`, x, z, 17 * s, 150 * s)),
        ],
    },
    sky: { dome: true, fogDensity: 0.0002, horizon: 0xf4dfb4, background: 0xf4dfb4, light: { fogDensity: 0.0002, zenith: 0x4f9bd8, horizon: 0xf4dfb4, haze: 0xe8c890, mountain: 0x8fa77a, cloud: 0xfff6e4, clouds: 0.5, stars: 0, disc: 0xfff4d0, glow: 0xffd08a, discSize: 0.9994, ambient: 0.24, hemi: [0xf4f6ff, 0x8a8a60, 0.5], sun: [0xfff0d8, 0.92], sunDir: [0.52, 0.62, -0.5] } },
    starts: [[-120, 40, -450, -0.6]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'plough', points: 26, target: 90, why: 'The field has to be ploughed, and moles live in it. A mole does not cross a fresh furrow: close each one in with furrows, and it moves out.', starts: [[-240, F + 40, -440, -1.2]] },
        { kind: 'harvest', points: 26, target: 85, vehicle: 'combine', why: 'Boars hide in the wheat. Mow it and bring the grain to the wagon. If a boar stands in your way, honk at him.', starts: [[270, F + 40, -440, 0]] },
        { kind: 'mud', points: 20, target: 45, why: 'There are neighbours stuck in the muddy lane. Pull each of them out with the rope. Whoever you help will pull with you later.', starts: [[0, F + 40, -330, 0]] },
        { kind: 'boss', points: 28, target: 95, vehicle: 'combine', rides: ['tractor', 'loader'], why: 'Grandpa sowed the turnip in the spring, and she has no wish to come out. First weaken her, then pull her out with the whole neighbourhood.', starts: [[0, F + 40, 215, 0], [-330, F + 40, 420, 1.14], [300, F + 40, 340, -0.92]],
            boss: { kind: 'turnip', wait: { at: [TURNIP[0], F, TURNIP[1]], ry: Math.PI, r: 58, h: 110 } } },
    ],
    toys: [[-860, 18, -860], [850, 18, 860], [-600, 18, 660]].map(([x, y, z]) => [x, F + y, z]),
};
