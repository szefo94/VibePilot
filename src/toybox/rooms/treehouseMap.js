/**
 * The tree house's map as data (see toybox/places.js for the fields). What the solids look like is in treehouseLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized. The trunk goes up through the room, three
 * walls have a window with a shutter, the way in is a hatch in the floor.
 *   WINDOWS   { at, ry, out }: the middle of each window on its wall, turned to face the room; `out` is a point outside it
 *   HUT       what is used and where: hatch, winch and its crank, bell, the magpie's nest, the three pegs of the treasure
 *             shelf and the points before them, and the spots where a dropped treasure comes to lie
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 580, z: 560, h: 640 }), TRUNK = Object.freeze({ x: 150, z: 130, r: 68 }), OPEN = Object.freeze({ w: 250, h: 210, y: 380 });
export const WINDOWS = Object.freeze([{ at: [-HALL.x, OPEN.y, 60], ry: Math.PI / 2, out: [-560, 400, 60] }, { at: [-120, OPEN.y, HALL.z], ry: Math.PI, out: [-120, 400, 540] }, { at: [HALL.x, OPEN.y, -160], ry: -Math.PI / 2, out: [560, 400, -160] }]);
export const HUT = Object.freeze({ hatch: [-250, 0, -360], winch: [60, 0, -390], crank: [60, 190, -330], bell: [-30, 440, -190], nest: [330, 470, 330], shelf: [-420, 262, -520], pegs: [-500, -420, -340], drop: [-420, 330, -440], spots: [[-330, 200, 330], [400, 170, -120]] });

export const TREEHOUSE = {
    arena: {
        id: 'toybox-treehouse', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            cyl('trunk', TRUNK.x, 0, TRUNK.z, TRUNK.r, HALL.h), { k: 'ybox', id: 'branch', c: [262, F + 420, 242], half: [130, 20, 22], yaw: -Math.PI / 4, m: HARD, hidden: true }, cyl('nest', HUT.nest[0], 442, HUT.nest[2], 62, 40, { m: SOFT }),
            box('winch', HUT.winch[0], 0, HUT.winch[2], 110, 196, 70),
            box('shelf', HUT.shelf[0], HUT.shelf[1] - 12, -530, 260, 12, 56), box('shelf.crates', -420, 0, -520, 230, 130, 76),
            box('table', -330, 112, 230, 230, 16, 150), box('table.crate', -330, 0, 230, 150, 112, 100), cyl('jar', -390, 128, 250, 24, 56), box('cake', -290, 128, 220, 70, 34, 60, { m: SOFT }), cyl('stump.a', -470, 0, 90, 44, 84), cyl('stump.b', -170, 0, 330, 44, 84),
            box('bed', 430, 0, 430, 290, 60, 200, { m: SOFT }), box('pillow', 520, 60, 440, 80, 40, 150, { m: SOFT }), box('comics', 330, 0, -470, 130, 74, 100), box('chest', 480, 0, -430, 160, 116, 110), cyl('telescope', 440, 0, 60, 40, 60), cyl('telescope.foot', 440, 60, 60, 12, 150), box('telescope.tube', 455, 210, 60, 130, 34, 34),
            cyl('ball', -480, 0, 460, 58, 110), box('kite', 120, 330, 546, 150, 200, 14, { m: SOFT }),
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0xf7c88c, background: 0xf7c88c, light: { ambient: 0.26, hemi: [0xfff0d8, 0x7a7268, 0.62], sun: [0xffcf98, 0.9], sunDir: [-0.7, 0.42, 0.24] } },
    starts: [[-60, 420, -440, -0.2], [-430, 440, -160, 0.7], [380, 420, -330, -1.1]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'ladder', points: 25, target: 60, why: 'The ants climb up the rope ladder. Wind it up: shoot the crank of the winch, or fly through it, three times.' },
        { extra: POOLS.treehouse },
        { kind: 'waves', points: 35, target: 85, why: 'Ring the bell, and a shutter opens. Shoot down whatever flies in through it. There are three waves.' },
        { kind: 'boss', points: 40, target: 95, why: 'The magpie is afraid of the dark, so she carries everything that shines off to her nest: three of your treasures, too. Shoot at her until she drops one, and take it to the shelf. There it will help you.', boss: { kind: 'magpie' } },
    ],
    fightFrom: 300, // the scripted pilot of the tests keeps to the upper half of the room
    toys: [[330, 545, 250], [-250, 60, 100], [470, 160, -350]].map(([x, y, z]) => [x, F + y, z]),
};
