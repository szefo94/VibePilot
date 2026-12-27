/**
 * Grandma's pastry board as data (see toybox/places.js for the fields). What the solids look like is in pastryLook.js. 1 cm is 8 units: the board is
 * a metre and a half wide, the roller a tin toy ten centimetres long.
 *
 *   north         the wall with the WINDOW; the FROST falls in before it, the SPOON sticks in its handle
 *   east          the little stove (beyond the board, WARM is where one feels it) and the BOWL with Zakwas in it
 *   south-west    the SACK of flour with the heap (HEAP) that fills the roller's shaker
 *   middle        the dough (CAKE), and over it, on a string, the largest cutter (BIG). The string ends at a clothes PEG in the south-east
 *   south         six cutters in a row (RACK); SPOTS is where they jump to
 *
 *   newDough()    the dough of the first minute: a thick, lumpy cake in the middle, with room to grow
 *   +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { createDough } from '../../sim/dough.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });

export const BOARD = Object.freeze({ x: 600, z: 470, drop: 620 }), HALL = Object.freeze({ x: 1500, z: 1400, h: 1250, north: 520 });
export const CAKE = Object.freeze({ x: -30, z: -10, a: 420, b: 310, first: 0.78 });
export const BOWL = Object.freeze({ x: 496, z: 190, r: 78, h: 74 }), STOVE = Object.freeze({ x: 830, z: 150, w: 330, d: 400 }), WARM = spot(560, 150, { r: 330 });
export const WINDOW = Object.freeze({ x: -110, z: 520, w: 560, y: 70, h: 640 }), FROST = spot(-110, 300, { r: 165 }), SPOON = spot(190, 418, { r: 24 });
export const SACK = Object.freeze({ x: -520, z: -372, r: 62, h: 150 }), HEAP = spot(-440, -340, { r: 105 });
export const BIG = spot(-30, -10, { r: 122, y: 330 }), PEG = spot(330, -412, { r: 22 });
export const PIN = Object.freeze({ x: -560, z: 90, r: 26, long: 330 }), MILK = Object.freeze({ x: 545, z: -390, r: 38, h: 150 }), SUGAR = Object.freeze({ x: -520, z: 390, r: 46, h: 110 }), EGGS = Object.freeze({ x: 545, z: -210, r: 48, h: 40 });
export const RACK = Object.freeze(Array.from({ length: 6 }, (_, i) => spot(-250 + i * 84, -452))), CUT = Object.freeze({ r: 34, ring: 88 });
export const SPOTS = Object.freeze([spot(-260, 70), spot(-60, 190), spot(190, 110), spot(230, -110), spot(20, -180), spot(-220, -140)]);

const wave = (x, z) => Math.sin(x * 0.021 + 1.3) * Math.sin(z * 0.026 + 0.4) + 0.6 * Math.sin(x * 0.047 - z * 0.034);
/** How far out in the cake: 0 in its middle, 1 at the edge it can reach. */
export const inCake = (x, z) => Math.hypot((x - CAKE.x) / CAKE.a, (z - CAKE.z) / CAKE.b);
export const warmth = (x, z) => 1 + 0.9 * Math.max(0, 1 - Math.hypot(x - WARM.x, z - WARM.z) / WARM.r);
export const newDough = () => createDough({ x0: -480, z0: -336, nx: 80, nz: 56, cell: 12 }, {
    room: (x, z) => inCake(x, z) < 1 + 0.03 * wave(x * 2, z * 2), warm: warmth, top: (x, z) => 23 + 4 * wave(x, z),
    depth(x, z) { const k = inCake(x, z) / (CAKE.first + 0.05 * wave(x * 1.4, z * 1.4)); return k > 1 ? 0 : (24 + 5 * wave(x, z)) * Math.min(1, 2.4 * Math.sqrt(1 - k)); },
});

export const PASTRY_MAP = {
    vehicle: 'roller', caps: { soft: 400, last: 620 },
    arena: {
        id: 'toybox-pastry', room: { min: [-860, F, -690], max: [655, F + 700, 510] }, floor: F, ceiling: F + 700, flags: [], deck: BOARD, // (the camera may leave the board, he may not)
        solids: [cyl('bowl', BOWL.x, BOWL.z, BOWL.r, BOWL.h), cyl('sack', SACK.x, SACK.z, SACK.r, SACK.h), box('pin', PIN.x, PIN.z, PIN.r * 2, PIN.r * 2, PIN.long), cyl('milk', MILK.x, MILK.z, MILK.r, MILK.h), cyl('sugar', SUGAR.x, SUGAR.z, SUGAR.r, SUGAR.h), cyl('eggs', EGGS.x, EGGS.z, EGGS.r, EGGS.h)],
    },
    sky: { fogDensity: 0.00006, horizon: 0xe8d9c0, background: 0x4a3a34, light: { fogDensity: 0.00006, ambient: 0.22, hemi: [0xf4eee6, 0x86705c, 0.5], sun: [0xffe6c4, 0.86], sunDir: [0.42, 0.8, -0.36] } },
    starts: [[-30, F + 40, -392, 0]],
    stages: [
        { kind: 'rollout', points: 30, target: 90, why: 'Yeast dough does not stay flat. Drive over the whole cake with the roller, before it has risen again.' },
        { kind: 'cutters', points: 30, target: 85, why: 'Six cutters lie on the dough. Roll it thin round each, and then drive over the cutter. Only a thin gingerbread man can stand, and he will help you later.' },
        { kind: 'boss', points: 40, target: 140, why: 'The sourdough has been standing by the warm stove for three days, and nobody has baked him. Push him to the cold window, and he will grow stiff.', boss: { kind: 'zakwas', wait: { at: [BOWL.x, F + BOWL.h, BOWL.z], ry: -2.2, r: 50, h: 90 } } },
    ],
    toys: [[-572, F + 18, 300], [572, F + 18, -300], [330, F + 18, 440]],
};
