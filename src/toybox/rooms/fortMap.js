/**
 * The living room with the blanket fort as data (see toybox/places.js for the fields). What the solids look like is in fortLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized. The television is on the wall at -z, the sofa with
 * the fort before it at +z, the bookcase at +x, the cat's armchair at -x; the rug in the middle is the launch pad.
 *   FORT     where things are: `pad` the rocket's foot, `parts` the three pieces of the rocket where they are found (the can falls from
 *            `balloon` to its place), `knob` and `aerial` of the television, `box` the robot's box on the bookcase, `lamp` the paper lantern
 *   FUSE     its string's way, from the pad to where it is lit
 *   ROCKET   half heights of tube, can and hat
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const LIVING = Object.freeze({ x: 620, z: 540, h: 620 });
export const ROCKET = Object.freeze({ r: 34, half: [60, 45, 42] });
export const FORT = Object.freeze({
    pad: [0, 14, 20], parts: [[0, 110, 285], [385, 56, 235], [-430, 246, -52]], balloon: [385, 520, 235],
    knob: [74, 182, -420], aerial: [0, 366, -478], screen: [-22, 202, -423], box: [548, 340, -60], lamp: [0, 548, 20], cat: [-485, 132, -52],
});
/** The fuse, from under the rocket to where it is lit. */
export const FUSE = Object.freeze([[0, 16, -40], [-10, 4, -72], [-50, 3, -100], [-20, 3, -140], [40, 3, -150], [90, 3, -130], [128, 4, -160], [150, 40, -186], [150, 66, -190]]);
const chair = (id, x) => [box(`${id}.seat`, x, 146, 150, 92, 12, 92), box(`${id}.back`, x, 200, 200, 92, 128, 10), ...[-40, 40].flatMap((u, i) => [cyl(`${id}.f${i}`, x + u, 0, 110, 5, 146), cyl(`${id}.b${i}`, x + u, 0, 200, 5, 200)])];

export const LIVING_ROOM = {
    arena: {
        id: 'toybox-fort', room: { min: [-LIVING.x, F, -LIVING.z], max: [LIVING.x, F + LIVING.h, LIVING.z] }, floor: F, ceiling: F + LIVING.h, flags: [],
        solids: [
            box('sofa.seat', 0, 0, 455, 430, 138, 170), box('sofa.back', 0, 138, 507, 480, 140, 66), ...[-1, 1].map(s => box(`sofa.arm${s}`, s * 237, 0, 452, 46, 200, 176)),
            ...chair('chair.l', -190), ...chair('chair.r', 190), box('blanket.0', 0, 306, 262, 470, 14, 130, { m: SOFT }), box('blanket.1', 0, 284, 405, 470, 14, 176, { m: SOFT }),
            box('tv.cabinet', 0, 0, -478, 460, 118, 124), box('tv', 0, 118, -480, 206, 166, 112), box('speaker', -178, 118, -484, 56, 110, 60),
            box('case', 555, 0, -60, 130, 340, 440), cyl('pot', 540, 0, -440, 44, 90), cyl('palm', 540, 90, -440, 34, 210, { m: SOFT }),
            box('armchair.seat', -490, 0, -52, 170, 130, 150), box('armchair.back', -590, 0, -52, 56, 310, 220), ...[-1, 1].map(s => box(`armchair.arm${s}`, -500, 0, -52 + s * 94, 200, 190, 40)), cyl('cat', -485, 130, -52, 50, 62, { m: SOFT }),
            box('table', -410, 92, -410, 220, 14, 130), ...[-1, 1].flatMap(a => [-1, 1].map(b => cyl(`table.${a}${b}`, -410 + a * 98, 0, -410 + b * 54, 6, 92))), cyl('bowl', -440, 106, -410, 34, 34, { m: SOFT }),
            cyl('lamp.pole', -545, 0, 430, 7, 400), cyl('lamp.shade', -545, 392, 430, 62, 96, { m: SOFT }), cyl('pad', 0, 0, 20, 78, 14), { k: 'sph', id: 'lantern', c: [0, F + 548, 20], r: 60, m: SOFT, hidden: true },
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0x2a2f55, background: 0x1c2145, light: { ambient: 0.32, hemi: [0xb8b4e0, 0x8a6a4c, 0.62], sun: [0xffd6a0, 0.85], sunDir: [-0.5, 0.75, 0.35] } },
    starts: [[0, 390, -330, 0], [-360, 420, 330, 2.3], [400, 440, -330, -0.8]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'build', points: 25, target: 65, why: 'The rocket is made of a cardboard tube, a can and a party hat. Find them in the room and bring them to the launch pad, bottom part first.' },
        { extra: POOLS.fort },
        { kind: 'launch', points: 30, target: 70, why: 'Switch the television on: it counts down to the start. Keep the Martians off the rocket until then, for tonight\'s film is about them.' },
        { kind: 'boss', points: 45, target: 95, why: 'The rocket has knocked a box off the bookcase, and somebody lived in it. Fight him: he can be hurt only while his chest is open.', boss: { kind: 'titan' } },
    ],
    fightFrom: 250,
    toys: [[-370, 44, 470], [556, 372, 126], [-410, 48, -410]].map(([x, y, z]) => [x, F + y, z]),
};
