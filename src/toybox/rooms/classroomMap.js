/**
 * The classroom's map as data (see toybox/places.js for the fields). What the solids look like is in classroomLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized. The blackboard is on the wall at -z, the windows
 * at +x; between the pupils' two desks there is just room for a pile of books.
 *   COURSE   { gates, short, high }: the race's hoops in order, [x, y, z]; `short` takes the place of gates 3 and 4 when the pile
 *            between the desks is down, `high` that of gate 6 when the other pile has fallen on it. `ry` of each is worked out
 *   PILES    the two piles of books: where they stand, how many books, which way they fall; `away`: where the heap comes to lie if it is shot over
 *   CLASS    where the bell hangs, the clock, the globe's place on the teacher's desk, and where the race's time leads:
 *            `plates` of the globe's crust by seconds needed
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { ALT, POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 610, z: 530, h: 600 }), DESK = Object.freeze({ w: 330, d: 160, y: 204, z: 30, at: [-315, 315] }), TEACHER = Object.freeze({ x: 0, z: -390, w: 400, d: 130, y: 200 });
export const COURSE = Object.freeze({ gates: [[270, 330, -230], [440, 370, 40], [220, 110, 350], [-190, 400, 330], [-440, 330, 60], [-220, 380, -230]], short: [0, 300, 70], high: [-470, 520, -330] });
export const PILES = Object.freeze([{ at: [0, 70], books: 14, fall: [0.1, 1] }, { at: [-330, -330], books: 15, fall: [1, 0.8], away: [-50, -112] }]);
export const CLASS = Object.freeze({ bell: [0, 512, -500], ring: [0, 440, -430], clock: [330, 500, -522], globe: [120, 318, -390], plates: [[105, 4], [135, 6], [Infinity, 8]] });
const desks = DESK.at.flatMap((x, i) => [box(`desk.${i}`, x, DESK.y - 16, DESK.z, DESK.w, 16, DESK.d), box(`desk.${i}.l`, x - 148, 0, DESK.z, 14, DESK.y - 16, 130), box(`desk.${i}.r`, x + 148, 0, DESK.z, 14, DESK.y - 16, 130), box(`chair.${i}`, x, 104, 170, 116, 12, 108), box(`chair.${i}.back`, x, 160, 222, 116, 70, 10), ...[-50, 50].flatMap((u, k) => [-46, 46].map((v, j) => cyl(`chair.${i}.${k}${j}`, x + u, 0, 170 + v, 5, 104)))]);

export const CLASSROOM = {
    arena: {
        id: 'toybox-classroom', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            ...desks, box('teacher', TEACHER.x, 0, TEACHER.z, TEACHER.w, TEACHER.y, TEACHER.d), box('teacher.books', -130, TEACHER.y, -390, 100, 62, 80), box('case.0', -385, DESK.y, 20, 90, 24, 40, { m: SOFT }), box('books.1', 380, DESK.y, 40, 100, 46, 76),
            box('cabinet', -568, 0, -200, 84, 350, 250), box('radiator', 588, 0, 0, 44, 130, 640), ...[-210, 20, 230].map((z, i) => cyl(`pot.${i}`, 576, 138, z, 25, 46)), box('bench', -60, 0, 494, 520, 84, 60), cyl('bones', 520, 0, -440, 46, 420, { m: SOFT }), cyl('bones.foot', 520, 0, -440, 60, 14),
            box('abacus', -520, 0, 410, 40, 230, 170), cyl('bin', 262, 0, -450, 38, 84), ...[-300, 300].map((x, i) => box(`lamp.${i}`, x, 548, 40, 46, 16, 420)), box('satchel', 90, 0, 440, 100, 110, 60, { m: SOFT }), cyl('ball', 330, 0, 440, 52, 100, { m: SOFT }),
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0xdcecf5, background: 0xdcecf5, light: { ambient: 0.27, hemi: [0xf4f8fc, 0x8c8272, 0.66], sun: [0xfff0d4, 0.7], sunDir: [0.72, 0.5, 0.1] } },
    starts: [[0, 400, 60, Math.PI], [-470, 440, 330, 2.4], [470, 440, 300, -2.4]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { extra: POOLS.classroom },
        { kind: 'race', points: 45, target: 115, why: 'Ring the bell and fly two laps through the hoops. The faster you are, the thinner the crust of the Globe will be later on.' },
        { from: [{ id: 'globe', kind: 'boss', points: 55, target: 115, why: 'The Globe has come alive. Shoot at the plates of its crust first, to get through to its core.', boss: { kind: 'globe' } }, ALT.classroom.stapler] },
    ],
    fightFrom: 280, // the scripted pilot of the tests keeps to the upper half of the room
    toys: [[-315, 80, 40], [-560, 420, -200], [500, 60, 380]].map(([x, y, z]) => [x, F + y, z]),
};
