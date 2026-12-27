/**
 * The kitchen's map as data (see toybox/places.js for the fields). What the solids look like is in kitchenLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized. The stove stands in the middle of the counter
 * along the north wall with the hood over it, the round table in the middle of the room.
 *   POTS       x of the four pots on their burners, in the order in which they boil; `seconds` each has
 *   SPOT       what is switched and where: the kettle's knob, the window's latch, the hood's cord, the knobs, the socket
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { ALT, POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 640, z: 600, h: 700 }), COUNTER = Object.freeze({ y: 300, front: 470 }), TABLE = Object.freeze({ x: 0, z: -110, r: 235, y: 250 }), HOOD = Object.freeze({ x: 0, y: 540, w: 420, d: 130 });
export const POTS = Object.freeze([{ x: 60, seconds: 17, soup: 0xc2342a, name: 'red' }, { x: -168, seconds: 30, soup: 0xe0a526, name: 'blue' }, { x: 170, seconds: 42, soup: 0x6f9a3a, name: 'green' }, { x: -56, seconds: 54, soup: 0xf0e2c0, name: 'steel' }]);
export const SPOT = Object.freeze({ kettle: [470, COUNTER.y + 24, 448], latch: [-600, 420, 60], cord: [226, 470, 510], knobY: 262, knobZ: 446, socket: [330, 400, 562] });

const chair = (n, x, z, back) => [box(`chair${n}`, x, 0, z, 90, 146, 90), box(`chair${n}.back`, x + back[0] * 40, 146, z + back[1] * 40, back[0] ? 12 : 90, 150, back[0] ? 90 : 12)];
export const KITCHEN = {
    arena: {
        id: 'toybox-kitchen', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            box('counter.west', -430, 0, 535, 420, COUNTER.y, 130), box('stove', 0, 0, 535, 440, COUNTER.y, 130), box('counter.east', 395, 0, 535, 350, COUNTER.y, 130),
            ...POTS.map((p, i) => cyl(`pot${i}`, p.x, COUNTER.y, 540, 44, 70)), box('hood', HOOD.x, HOOD.y, 535, HOOD.w, 50, HOOD.d), box('hood.neck', 0, HOOD.y + 50, 560, 150, HALL.h - HOOD.y - 50, 80),
            box('cupboard.west', -430, 480, 560, 410, 170, 80), box('cupboard.east', 400, 480, 560, 300, 170, 80), cyl('kettle', 470, COUNTER.y, 530, 38, 84), box('bread', -560, COUNTER.y, 545, 120, 74, 80), box('tap', -400, COUNTER.y, 572, 16, 96, 30), cyl('jars', -260, COUNTER.y, 560, 24, 66),
            box('fridge', 550, 0, 160, 180, 540, 190), box('fridge.crate', 560, 540, 160, 110, 60, 130),
            cyl('table', TABLE.x, TABLE.y - 16, TABLE.z, TABLE.r, 16), cyl('table.leg', TABLE.x, 0, TABLE.z, 34, TABLE.y - 16), cyl('table.foot', TABLE.x, 0, TABLE.z, 110, 24),
            ...chair(0, -330, -110, [-1, 0]), ...chair(1, 330, -160, [1, 0]), ...chair(2, 40, -420, [0, -1]),
            box('dresser', -560, 0, -430, 160, 280, 300), box('dresser.top', -600, 280, -430, 80, 270, 300), cyl('churn', -560, 0, -180, 56, 170), box('tiles.stove', 560, 0, -440, 160, 420, 280), cyl('basket', 560, 0, -210, 60, 90, { m: SOFT }),
            box('sill', -616, 330, 60, 48, 14, 416), cyl('herb.a', -612, 344, -122, 22, 60, { m: SOFT }), cyl('herb.b', -612, 344, 242, 22, 60, { m: SOFT }), box('garlic', 250, 360, -574, 50, 180, 50, { m: SOFT }),
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0xf2ead8, background: 0xf2ead8, light: { ambient: 0.24, hemi: [0xfff3da, 0x9a8a70, 0.52], sun: [0xffe6b8, 0.9], sunDir: [-0.66, 0.6, -0.12] } },
    starts: [[300, 420, -420, -0.6], [-420, 440, 240, 1.7], [380, 430, 330, -2]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'steam', points: 20, target: 45, why: 'You can hardly see the walls for steam. Shoot the knob of the kettle, the latch of the window and the cord of the hood, to clear it.' },
        { extra: POOLS.kitchen },
        { kind: 'soup', points: 40, target: 75, why: 'The pots are about to boil over, first the one whose lid jumps most. Shoot its knob on the stove to turn it off.' },
        { from: [{ id: 'mixer', kind: 'boss', points: 40, target: 95, why: 'The mixer has woken up, and it swings three tools. Shoot them off, one after the other.', boss: { kind: 'mixer', wait: { at: [534, F + 425, -440], r: 72, h: 250, to: [TABLE.x, F + TABLE.y, TABLE.z], hop: 130 } } }, ALT.kitchen.toaster] },
    ],
    fightFrom: 340, // the scripted pilot of the tests keeps above the table and the counter
    toys: [[120, 90, -60], [-430, 666, 555], [-600, 590, -430]].map(([x, y, z]) => [x, F + y, z]),
};
