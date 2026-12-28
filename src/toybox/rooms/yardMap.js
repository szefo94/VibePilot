/**
 * The yard of the tenement house as data (see toybox/places.js for the fields). What the solids look like is in yardLook.js; the garbage
 * truck is 74 long, and her arm reaches 62 to either side, measured from her middle.
 *
 *   north         the house, with the BALCONY; before it the skip (SKIP) the Sack sits on
 *   north-east    the shed with the padlocked GRATE
 *   east          the low WALL where the rats sit, and their HOLES in it
 *   west          the three coloured CONTAINERS
 *   south         the archway to the street (ARCH), and beside it the caretaker's DOOR and the SPOT he puts a bin on
 *   STAIRS        the way up into the house, in the north; in the story it leads under the roof
 *   BINS          six of them: { kind, x, z, lock }; lock: 'balcony' it stands up there, 'grate' behind it, 'rat' somebody sits on it
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });

export const LAND = Object.freeze({ x: 640, z: 540, h: 800 });
export const SKIP = Object.freeze({ x: 0, z: 330, w: 150, h: 46, d: 84 });
export const CONTAINERS = Object.freeze([spot(-560, -170, { kind: 'paper' }), spot(-560, 0, { kind: 'metal' }), spot(-560, 170, { kind: 'bio' })]), BOX = Object.freeze({ r: 38, h: 56 });
export const WALL = Object.freeze({ x: 590, z: 60, w: 18, h: 40, d: 320 }), HOLES = Object.freeze([spot(570, -20), spot(570, 140)]);
export const BALCONY = Object.freeze({ x: -330, z: 512, y: 128, w: 116, d: 62 });
export const SHED = Object.freeze({ x: 390, z: 500, w: 150, h: 84, d: 80 }), GRATE = Object.freeze({ x: 390, z: 456, w: 104, h: 66 });
export const ARCH = Object.freeze({ x: 0, w: 170 }), DOOR = Object.freeze({ x: 300, z: -548 }), STAIRS = Object.freeze({ x: -134, z: 570 }), SPOT = Object.freeze({ x: 300, z: -430 });
export const TREE = Object.freeze({ x: 160, z: 90, r: 30, h: 190 }), BEATER = Object.freeze({ x: -230, z: 210, w: 110, h: 84 }), CAR = Object.freeze({ x: -420, z: -420, w: 58, h: 46, d: 116 }), SANDPIT = Object.freeze({ x: -210, z: -120, r: 52, h: 10 });
export const BINS = Object.freeze([
    spot(-120, -290, { kind: 'paper' }), spot(330, -190, { kind: 'metal' }), spot(-390, 60, { kind: 'bio' }),
    spot(-330, 430, { kind: 'metal', lock: 'balcony' }), spot(390, 482, { kind: 'bio', lock: 'grate' }), spot(430, 230, { kind: 'paper', lock: 'rat' }),
]), BIN = Object.freeze({ r: 14, h: 38 });

export const YARD_MAP = {
    vehicle: 'bintruck', caps: { soft: 400, last: 620 },
    arena: {
        id: 'toybox-yard', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            box('skip', SKIP.x, SKIP.z, SKIP.w, SKIP.h, SKIP.d), ...CONTAINERS.map(o => cyl(`container.${o.kind}`, o.x, o.z, BOX.r, BOX.h)), box('wall', WALL.x, WALL.z, WALL.w, WALL.h, WALL.d),
            box('shed.w', SHED.x - 64, SHED.z, 22, SHED.h, SHED.d), box('shed.e', SHED.x + 64, SHED.z, 22, SHED.h, SHED.d), box('shed.n', SHED.x, 534, SHED.w, SHED.h, 12),
            cyl('tree', TREE.x, TREE.z, TREE.r, TREE.h), cyl('beater.w', BEATER.x - BEATER.w / 2, BEATER.z, 6, BEATER.h), cyl('beater.e', BEATER.x + BEATER.w / 2, BEATER.z, 6, BEATER.h), box('car', CAR.x, CAR.z, CAR.w, CAR.h, CAR.d), cyl('sandpit', SANDPIT.x, SANDPIT.z, SANDPIT.r, SANDPIT.h),
        ],
    },
    sky: { dome: true, fogDensity: 0.0002, horizon: 0xf2b8a0, background: 0xd8a0a8, light: { fogDensity: 0.0002, zenith: 0x4a6aa8, horizon: 0xffc8a0, haze: 0xd898a0, mountain: 0x7a7090, cloud: 0xffd0c0, clouds: 0.4, stars: 0.25, disc: 0xfff0c8, glow: 0xffb080, discSize: 0.9994, ambient: 0.34, hemi: [0xd8dcff, 0x7a6a62, 0.72], sun: [0xffd0a4, 1.05], sunDir: [0.5, 0.62, -0.5] } },
    starts: [[0, 40, -345, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'round', points: 30, target: 75, why: 'It is five in the morning, and six bins are waiting. Stop beside each: the arm picks it up by itself. Three of them are hard to get at, and you need the right cube.' },
        { kind: 'gang', points: 30, target: 75, why: 'The rats want their rubbish back, and pull cubes out of the back of the truck. Shake them off in sharp turns, and pick up their skateboards.' },
        { kind: 'boss', points: 40, target: 165, why: 'Nobody has taken the Sack out since Christmas, and he swallows whatever lies about. Beat him with your cubes: each kind does something else.', boss: { kind: 'sack', wait: { at: [SKIP.x, F + SKIP.h, SKIP.z], ry: Math.PI, r: 50, h: 120 } } },
    ],
    toys: [[600, 18, -480], [-600, 18, 490], [-590, 18, -330]].map(([x, y, z]) => [x, F + y, z]),
};
