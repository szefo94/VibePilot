/**
 * The restaurant's map as data (see toybox/places.js for the fields): an English place of orange brick, in which one vehicle is
 * not enough: a helicopter for the coffee, a tank for the sugar and the ants, the jet for the end of the boss. What the solids
 * look like is in cafeLook.js. Every y is measured from the floor; 1 m is about 330 units.
 *
 *   north, z > 470   the counter with the espresso machine on it, the shelves behind
 *   the middle       an aisle that is kept free from the counter to the door: the boss walks it (MARCH)
 *   south            the castle of sugar cubes, on its tray in front of the door
 *   west, east       round tables by the windows; booths of leather
 *
 *   ORDERS   { at, z… }: where the three trays go · BOWLS   the coffee the sugar monsters are after
 *   LANES    the ways of the ants: a hole in the skirting board, the points they pass, the castle
 *   PADS     where a turret can be built: { x, z }, its price tags stand round it at PLATE.out, turned by `turn`
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const turned = (id, x, y, z, w, h, d, yaw, more) => ({ k: 'ybox', id, c: [x, F + y + h / 2, z], half: [w / 2, h / 2, d / 2], yaw, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 720, z: 680, h: 660 });
export const COUNTER = Object.freeze({ x0: -330, x1: 450, z0: 470, z1: 600, h: 236 });
/** The espresso machine: it stands on the counter with its front to the room (−z) until it gets up. */
export const MACHINE = Object.freeze({ x: 60, y: COUNTER.h, z: 540, w: 300, h: 150, d: 116 });
export const TRAYS = Object.freeze([[268, COUNTER.h, 512], [334, COUNTER.h, 512], [400, COUNTER.h, 512]]);
export const TABLES = Object.freeze([{ x: -490, z: 170, r: 95, h: 200 }, { x: -480, z: -260, r: 95, h: 200 }]);
export const BOOTHS = Object.freeze([{ x: 560, z: -130 }, { x: 560, z: -470 }]); // each: a table between two benches
export const BOOTH = Object.freeze({ w: 230, table: [200, 200, 100], bench: [62, 112], back: 236, gap: 118 });
export const ORDERS = Object.freeze([[-490, 200, 170], [520, 200, -130], [-480, 200, -260]]);
export const CHAIRS = Object.freeze([[-490, 306, Math.PI], [-366, 190, -Math.PI / 2], [-600, -260, Math.PI / 2], [-480, -400, 0]]);
export const LAMPS = Object.freeze([[-240, 260], [-240, -200], [250, 230], [250, -230], [-490, 170], [-480, -260]]);
export const LAMP = Object.freeze({ y: 470, r: 44, h: 54 });
export const CARTON = Object.freeze({ x: -240, z: 372, w: 170, h: 84, d: 100, yaw: 0.16 });
export const BOWLS = Object.freeze([[-150, 150], [250, 90], [-40, -90]]), BOWL = Object.freeze({ r: 42, h: 32 });

/** The castle: 6 building stages of 16 cubes, `side` cubes wide (cafePlay.js has the plan). */
export const CASTLE = Object.freeze({ x: 0, z: -400, cube: 20, side: 7, r: 84 });
export const LANES = Object.freeze([
    [[-712, -50], [-560, -50], [-340, -56], [-170, -260], [-66, -350]],
    [[712, 130], [560, 130], [370, 90], [190, -200], [66, -350]],
    [[-20, 464], [-20, 380], [0, 160], [0, -80], [0, -322]],
]);
export const PADS = Object.freeze([{ x: -300, z: -205, turn: 0.4 }, { x: 330, z: -140, turn: -0.4 }, { x: -110, z: -70, turn: 0.2 }, { x: 112, z: -20, turn: -0.2 }]);
export const PLATE = Object.freeze({ out: 46, r: 16 });
/** The boss's way: from where he lands to the castle's gate. Within `reach` of its middle he has it. */
export const MARCH = Object.freeze({ x: 40, z0: 300, z1: -400, reach: 150 });

const chair = ([x, z], i) => cyl(`chair.${i}`, x, 0, z, 30, 116);
const booth = ({ x, z }, i) => [-1, 1].flatMap(s => [box(`bench.${i}.${s}`, x, 0, z + s * BOOTH.gap, BOOTH.w, BOOTH.bench[1], BOOTH.bench[0]), box(`back.${i}.${s}`, x, 0, z + s * (BOOTH.gap + 40), BOOTH.w, BOOTH.back, 18)])
    .concat([box(`table.b${i}`, x + 15, 188, z, ...[BOOTH.table[0], 12, BOOTH.table[2]]), box(`table.b${i}.leg`, x + 15, 0, z, 22, 188, 22)]);
export const machineSolid = box('machine', MACHINE.x, MACHINE.y, MACHINE.z, MACHINE.w, MACHINE.h, MACHINE.d);

const tank = [[130, 20, -260, 0], [-130, 20, -260, 0], [0, 20, 60, 0], [300, 20, 260, -2.4]].map(([x, y, z, a]) => [x, F + y, z, a]);
/** Where the jet comes in for the end of the boss. */
export const JET = Object.freeze([[-60, 330, -590, 0], [-560, 400, -30, 1.57], [560, 420, 10, -1.57]].map(([x, y, z, a]) => [x, F + y, z, a]));
export const CAFE_MAP = {
    vehicle: 'heli',
    caps: { soft: 540, last: 780 }, // a longer mission than the others
    arena: {
        id: 'toybox-cafe', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            box('counter', (COUNTER.x0 + COUNTER.x1) / 2, 0, (COUNTER.z0 + COUNTER.z1) / 2, COUNTER.x1 - COUNTER.x0, COUNTER.h, COUNTER.z1 - COUNTER.z0),
            box('counter.west', COUNTER.x0 + 20, 0, 640, 40, COUNTER.h, 80), box('counter.east', COUNTER.x1 - 20, 0, 640, 40, COUNTER.h, 80),
            box('backbar', 60, 0, 655, 690, 210, 50), box('shelf.low', 330, 380, 660, 300, 12, 40), box('shelf.high', 330, 470, 660, 300, 12, 40),
            box('pastry', -225, COUNTER.h, 536, 180, 112, 104),
            ...TABLES.flatMap(({ x, z, r, h }, i) => [cyl(`table.${i}`, x, h - 12, z, r, 12), cyl(`table.${i}.leg`, x, 0, z, 16, h - 12), cyl(`table.${i}.foot`, x, 0, z, 44, 10)]),
            ...CHAIRS.map(chair), ...BOOTHS.flatMap(booth),
            ...LAMPS.map(([x, z], i) => cyl(`lamp.${i}`, x, LAMP.y, z, LAMP.r, LAMP.h)),
            box('duct', 470, 580, 0, 70, 70, 2 * HALL.z), turned('carton', CARTON.x, 0, CARTON.z, CARTON.w, CARTON.h, CARTON.d, CARTON.yaw, { m: SOFT }),
            cyl('barrel', 620, 0, 330, 62, 170), cyl('plant', -640, 0, 560, 44, 120), cyl('stand', -640, 0, -600, 34, 230),
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0x5a3a26, background: 0x5a3a26, light: { ambient: 0.34, hemi: [0xffe6c4, 0x7a4a2c, 0.72], sun: [0xffd9a0, 1.15], sunDir: [-0.72, 0.6, 0.2] } },
    starts: [[60, 300, 40, 0], [-100, 330, -300, 0], [300, 300, -40, -0.6]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'coffee', points: 18, target: 75, why: 'Three orders are up. By air, on the hook, and do not bump the guests' },
        { kind: 'cubes', vehicle: 'tank', starts: tank, points: 22, target: 80, why: 'The sugar has come alive, and it wants into the coffee. Get it before it gets there' },
        { kind: 'ants', vehicle: 'tank', starts: tank, points: 26, target: 95, why: 'They smell sugar. If they get into the castle, it is lost' },
        { kind: 'boss', vehicle: 'tank', rides: [null], starts: tank, points: 34, target: 140, why: 'The ants have rebuilt the espresso machine. It wants the castle, and it must not get there', boss: { kind: 'barista' } },
    ],
    toys: [[-560, 610, 420], [640, 40, -470], [-60, COUNTER.h + 26, 640]].map(([x, y, z]) => [x, F + y, z]),
};
