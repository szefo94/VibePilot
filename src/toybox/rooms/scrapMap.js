/**
 * The scrapyard as data (see toybox/places.js for the fields). What the solids look like is in scrapLook.js; the crane is 70 long, and her
 * magnet hangs 104 ahead of her middle.
 *
 *   north         the GATE, and before it the weighbridge (SCALE) with its big display (BOARD): it opens at FULL kilos
 *   east          the PRESS, open at the top: `rim` is how high its wall is, `mouth` how wide it is inside; what it has pressed comes out at `out`
 *   west          the stack of tyres Klamot sleeps against; there are three of them (TYRES)
 *   south-west    the HEAP of spare parts, which he thinks is his
 *   round about   the three heavy things of the first stage (LOADS), three hedgehogs of nails, curled up (HOGS)
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 *   KINDS[kind]    what can hang on the magnet: kilos, how wide (r) and how high (h) it is
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const at = list => Object.freeze(list.map(([x, z]) => Object.freeze({ x, z })));

export const LAND = Object.freeze({ x: 600, z: 520, h: 800 }), FULL = 300, ENOUGH = 200;
export const GATE = Object.freeze({ x: 0, z: 524, w: 190 });
export const SCALE = Object.freeze({ x: 0, z: 330, half: 64, slots: at([[-32, 302], [32, 302], [-32, 360], [32, 360]]) });
export const BOARD = Object.freeze({ x: 172, z: 470, r: 9, y: 104, w: 150, h: 62 });
export const PRESS = Object.freeze({ x: 330, z: 60, r: 62, mouth: 45, rim: 46, out: Object.freeze({ x: 214, z: 60 }) });
export const TYRES = at([[-330, 60], [-120, -60], [170, -270]]), TYRE = Object.freeze({ r: 42, h: 74 });
export const HEAP = Object.freeze({ x: -410, z: -340, r: 74, h: 70 }), HUT = Object.freeze({ x: 470, z: 430, w: 130, h: 96, d: 90 });
export const NAP = Object.freeze({ x: -330, z: -42, r: 34 });
export const KINDS = Object.freeze(Object.fromEntries(Object.entries({
    fridge: { kg: 90, r: 20, h: 62 }, cooker: { kg: 60, r: 19, h: 42 }, tub: { kg: 50, r: 27, h: 28 }, hog: { kg: 20, r: 15, h: 26 },
    bonnet: { kg: 25, r: 24, h: 12 }, lid: { kg: 25, r: 24, h: 12 }, arm: { kg: 30, r: 16, h: 14 }, klamot: { kg: 100, r: 19, h: 36 },
}).map(([k, v]) => [k, Object.freeze(v)])));
export const LOADS = Object.freeze([['cooker', -190, -230, 0.7], ['fridge', 230, -110, -0.4], ['tub', -170, 170, 1.9]].map(Object.freeze));
export const HOGS = at([[430, -340], [-490, 260], [300, 300]]);

export const SCRAP_MAP = {
    vehicle: 'crane', caps: { soft: 320, last: 500 },
    arena: {
        id: 'toybox-scrap', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [cyl('press', PRESS.x, PRESS.z, PRESS.r, PRESS.rim), ...TYRES.map((o, i) => cyl(`tyres.${i}`, o.x, o.z, TYRE.r, TYRE.h)), cyl('heap', HEAP.x, HEAP.z, HEAP.r, HEAP.h), cyl('board', BOARD.x, BOARD.z, BOARD.r, 80), box('hut', HUT.x, HUT.z, HUT.w, HUT.h, HUT.d)],
    },
    sky: { dome: true, fogDensity: 0.00022, horizon: 0xf2c79a, background: 0xf2c79a, light: { fogDensity: 0.00022, zenith: 0x5b93b8, horizon: 0xf5cf9e, haze: 0xe0b48c, mountain: 0x9a8a80, cloud: 0xfff0da, clouds: 0.45, stars: 0, disc: 0xfff0c8, glow: 0xffc070, discSize: 0.9994, ambient: 0.26, hemi: [0xffeedd, 0x7a6a58, 0.6], sun: [0xffdfb0, 1.15], sunDir: [-0.55, 0.5, -0.5] } },
    starts: [[0, 40, -420, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'weigh', points: 28, target: 58, why: 'The gate opens at three hundred kilos on the scale, but in the yard lie only two hundred. Carry all the scrap onto it with the magnet. The rest walks about on two legs.' },
        { kind: 'hogs', points: 30, target: 54, why: 'Nails love a magnet. Catch the nail hedgehogs with it and drop them into the press. Every cube becomes a counterweight for the crane.' },
        { kind: 'boss', points: 42, target: 120, why: 'A hundred kilos are still missing, and Klamot has them. He does not want to be weighed: lure him into the tyres and take him apart with the magnet.', boss: { kind: 'klamot', wait: { at: [NAP.x, F, NAP.z], ry: Math.PI, r: NAP.r, h: 90 } } },
    ],
    toys: [[548, 18, -470], [-550, 18, 470], [-552, 18, -130]].map(([x, y, z]) => [x, F + y, z]),
};
