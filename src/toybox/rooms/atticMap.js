/**
 * The attic's map as data (see toybox/places.js for the fields). What the solids look like is in atticLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized. The roof is a gable along x: its boards are at
 * roofAt(z), and the collision engine, which knows no slopes, gets it as steps hidden among the rafters.
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const HALF = Object.freeze({ x: 700, z: 470 }), RIDGE = 660;
export const roofAt = z => RIDGE - Math.abs(z);
export const BEAMS = Object.freeze([-560, -240, 240, 560]);
/** What is switched, pulled, fetched or opened, and where. */
export const ATTIC = Object.freeze({
    fuse: [-560, 214, 170], fuseBox: [690, 290, -130], fuseRing: [636, 290, -130],
    lamps: [{ kind: 'bulb', at: [420, 392, 60], cord: [420, 300, 60] }, { kind: 'stand', at: [-60, 262, -230], cord: [-60, 206, -146] }, { kind: 'paper', at: [-450, 376, 130], cord: [-450, 280, 130] }],
    ball: [0, 478, 40], knot: [0, 402, 40], skylight: [120, roofAt(250), 250], latch: [120, 318, 250], stand: [40, 0, -110],
});

/** Half the skylight's opening in the boards: across, and along the slope. */
export const OPENING = Object.freeze({ x: 102, slope: 110 });

const STEP = 43, steps = Array.from({ length: 10 }, (_, i) => 40 + i * STEP);
export const ATTIC_MAP = {
    arena: {
        id: 'toybox-attic', room: { min: [-HALF.x, F, -HALF.z], max: [HALF.x, F + 640, HALF.z] }, floor: F, ceiling: F + 640, flags: [],
        solids: [
            ...steps.flatMap((a, i) => [-1, 1].map(s => box(`roof.${s < 0 ? 's' : 'n'}${i}`, 0, roofAt(a + STEP / 2) - 6, s * (a + STEP / 2), 1400, 640 - roofAt(a + STEP / 2) + 6, STEP, { plan: false }))),
            ...BEAMS.map((x, i) => box(`beam.${i}`, x, 430, 0, 20, 24, 440)),
            box('chimney', -310, 0, -70, 120, 640, 120),
            box('trunk', -560, 0, 170, 150, 176, 280), box('wardrobe', -640, 0, -170, 110, 330, 170), box('gramophone', -480, 0, -370, 100, 130, 90),
            cyl('lamp.pole', -60, 0, -230, 9, 230), cyl('lamp.shade', -60, 230, -230, 52, 64), cyl('lamp.bulb', 420, 372, 60, 15, 40), { k: 'sph', id: 'lamp.paper', c: [-450, F + 376, 130], r: 46, m: SOFT, hidden: true },
            cyl('form.pole', 210, 0, -260, 9, 130), cyl('form.body', 210, 130, -260, 44, 150), box('horse', 270, 0, 260, 66, 170, 190),
            box('carton.a', 580, 0, 230, 170, 120, 170), box('carton.b', 590, 120, 236, 110, 92, 116), box('carton.c', 430, 0, 340, 130, 96, 120),
            box('clock', 652, 0, 90, 84, 390, 84), box('armchair', -120, 0, 270, 180, 180, 160, { m: SOFT }), cyl('umbrellas', 40, 0, -110, 34, 112),
            box('books', 340, 0, -90, 84, 71, 64), box('cases', 130, 0, -400, 170, 95, 90), box('baubles', -300, 0, 380, 120, 70, 90),
            cyl('cage', 240, 280, -110, 42, 104), { k: 'sph', id: 'ball', c: [0, F + 478, 40], r: 44, m: HARD, hidden: true },
        ],
    },
    sky: { fogDensity: 0.00012, horizon: 0x0a0f1c, background: 0x0a0f1c, light: { ambient: 0.2, hemi: [0x7a96dc, 0x3a3850, 0.85], sun: [0x8fa8ff, 0.4], sunDir: [0.2, 0.75, 0.6] } },
    starts: [[60, 320, 90, -Math.PI / 2], [540, 300, -10, -Math.PI / 2], [-560, 330, 48, Math.PI / 2]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'fuses', points: 20, target: 45, why: 'The storm has blown the fuse, and there is no light. Find the spare fuse by the lightning and take it to the fuse box.' },
        { kind: 'lamps', points: 35, target: 75, why: 'Light the three lamps by flying through their pull cords. The light brings moths that smother it, so shoot them down.' },
        { extra: POOLS.attic },
        { kind: 'boss', points: 45, target: 105, why: 'In the dark nothing hurts Count Brolly. Lure him to a lamp, fly through its cord and shoot while the light is on him.', boss: { kind: 'bat' } },
    ],
    toys: [[-640, 356, -160], [-440, 50, -90], [600, 44, 400]].map(([x, y, z]) => [x, F + y, z]),
};
