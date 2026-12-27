/**
 * The restaurant's map as data (see toybox/places.js for the fields): an English place of orange brick, in which one vehicle is
 * not enough: a helicopter for the coffee, a tank for the sugar and the ants, the jet for the end of the boss. What the solids
 * look like is in cafeLook.js. Every y is measured from the floor; 1 m is about 330 units.
 *
 *   north, z > 600   the counter with the espresso machine on it, behind it the barman's walk and the shelves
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

export const HALL = Object.freeze({ x: 960, z: 1000, h: 780 });
export const COUNTER = Object.freeze({ x0: -440, x1: 580, z0: 600, z1: 740, h: 236 });
/** The bar at the wall behind it. Between the two is where the barman walks: 210 units, as wide as a door. */
export const BACKBAR = Object.freeze({ x: 70, w: 980, h: 210, d: 50 });
/** The espresso machine: it stands on the counter with its front to the room (−z) until it gets up. */
export const MACHINE = Object.freeze({ x: 70, y: COUNTER.h, z: 670, w: 300, h: 150, d: 116 });
export const TRAYS = Object.freeze([[330, COUNTER.h, 642], [410, COUNTER.h, 642], [490, COUNTER.h, 642]]);
export const TABLES = Object.freeze([{ x: -660, z: 230, r: 150, h: 200 }, { x: -650, z: -330, r: 150, h: 200 }, { x: -640, z: -800, r: 150, h: 200 }]);
export const BOOTHS = Object.freeze([{ x: 780, z: -240 }, { x: 780, z: -740 }]); // each: a table between two benches
export const BOOTH = Object.freeze({ w: 330, table: [290, 200, 170], bench: [120, 112], back: 236, gap: 158 });
export const ORDERS = Object.freeze([[-660, 200, 230], [740, 200, -240], [-650, 200, -330]]);
export const CHAIRS = Object.freeze([[-660, 436, Math.PI], [-452, 255, -Math.PI / 2], [-858, -330, Math.PI / 2], [-650, -536, 0], [-440, -810, -Math.PI / 2], [-846, -790, Math.PI / 2]]), CHAIR = Object.freeze({ seat: 112, r: 58 });
export const STOOLS = Object.freeze([[390, 530], [530, 530]]), STOOL = Object.freeze({ r: 44, h: 156 });
/** [x, y of the rim, z]: every wire has its own length. Four over the aisle, one over each round table, two over the counter. */
export const LAMPS = Object.freeze([[-320, 600, 330], [-320, 530, -300], [330, 560, 330], [330, 620, -300], [-660, 500, 230], [-650, 540, -330], [-640, 480, -800], [-250, 590, 610], [430, 545, 600]]);
export const LAMP = Object.freeze({ r: 64, h: 80 });
export const CARTON = Object.freeze({ x: -330, z: 470, w: 170, h: 84, d: 100, yaw: 0.16 });
export const BOWLS = Object.freeze([[-200, 220], [330, 150], [-60, -130]]), BOWL = Object.freeze({ r: 42, h: 32 });

/** The castle: 6 building stages of 16 cubes, `side` cubes wide (cafePlay.js has the plan). */
export const CASTLE = Object.freeze({ x: 0, z: -600, cube: 20, side: 7, r: 84 });
export const LANES = Object.freeze([
    [[-952, -60], [-740, -60], [-450, -70], [-230, -390], [-66, -550]],
    [[952, 180], [740, 180], [480, 130], [250, -310], [66, -550]],
    [[-20, 594], [-20, 500], [0, 220], [0, -130], [0, -522]],
]);
export const PADS = Object.freeze([{ x: -360, z: -330, turn: 0.4 }, { x: 390, z: -250, turn: -0.4 }, { x: -170, z: -170, turn: 0.2 }, { x: 150, z: -90, turn: -0.2 }]);
export const PLATE = Object.freeze({ out: 46, r: 16 });
/** The boss's way: from where he lands to the castle's gate. Within `reach` of its middle he has it. */
export const MARCH = Object.freeze({ x: 40, z0: 400, z1: -600, reach: 150 });

const chair = ([x, z], i) => cyl(`chair.${i}`, x, 0, z, CHAIR.r, 118);
const booth = ({ x, z }, i) => [-1, 1].flatMap(s => [box(`bench.${i}.${s}`, x, 0, z + s * BOOTH.gap, BOOTH.w, BOOTH.bench[1], BOOTH.bench[0]), box(`back.${i}.${s}`, x, 0, z + s * (BOOTH.gap + BOOTH.bench[0] / 2 + 9), BOOTH.w, BOOTH.back, 18)])
    .concat([box(`table.b${i}`, x + 15, 188, z, ...[BOOTH.table[0], 12, BOOTH.table[2]]), box(`table.b${i}.leg`, x + 15, 0, z, 22, 188, 22)]);
export const machineSolid = box('machine', MACHINE.x, MACHINE.y, MACHINE.z, MACHINE.w, MACHINE.h, MACHINE.d);

const tank = [[150, 20, -430, 0], [-150, 20, -430, 0], [0, 20, 80, 0], [400, 20, 340, -2.4]].map(([x, y, z, a]) => [x, F + y, z, a]);
/** Where the jet comes in for the end of the boss. */
export const JET = Object.freeze([[-80, 380, -880, 0], [-760, 460, -40, 1.57], [760, 460, 60, -1.57]].map(([x, y, z, a]) => [x, F + y, z, a]));
export const CAFE_MAP = {
    vehicle: 'heli',
    caps: { soft: 600, last: 840 }, // a longer mission than the others
    arena: {
        id: 'toybox-cafe', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            box('counter', (COUNTER.x0 + COUNTER.x1) / 2, 0, (COUNTER.z0 + COUNTER.z1) / 2, COUNTER.x1 - COUNTER.x0, COUNTER.h, COUNTER.z1 - COUNTER.z0),
            box('counter.east', COUNTER.x1 - 20, 0, (COUNTER.z1 + HALL.z) / 2, 40, COUNTER.h, HALL.z - COUNTER.z1), // (at its west end the way in is open)
            box('backbar', BACKBAR.x, 0, HALL.z - BACKBAR.d / 2, BACKBAR.w, BACKBAR.h, BACKBAR.d), box('shelf.low', 400, 380, HALL.z - 20, 360, 12, 40), box('shelf.high', 400, 470, HALL.z - 20, 360, 12, 40),
            box('pastry', -340, COUNTER.h, 666, 180, 112, 104),
            ...TABLES.flatMap(({ x, z, r, h }, i) => [cyl(`table.${i}`, x, h - 12, z, r, 12), cyl(`table.${i}.leg`, x, 0, z, 16, h - 12), cyl(`table.${i}.foot`, x, 0, z, 60, 10)]),
            ...CHAIRS.map(chair), ...STOOLS.map(([x, z], i) => cyl(`stool.${i}`, x, 0, z, STOOL.r, STOOL.h)), ...BOOTHS.flatMap(booth),
            ...LAMPS.map(([x, y, z], i) => cyl(`lamp.${i}`, x, y, z, LAMP.r, LAMP.h)),
            box('duct', 640, HALL.h - 80, 0, 70, 70, 2 * HALL.z), turned('carton', CARTON.x, 0, CARTON.z, CARTON.w, CARTON.h, CARTON.d, CARTON.yaw, { m: SOFT }),
            cyl('barrel', 830, 0, 470, 62, 170), cyl('plant', -870, 0, 640, 44, 120), cyl('stand', -890, 0, -930, 34, 230),
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0x5a3a26, background: 0x5a3a26, light: { ambient: 0.27, hemi: [0xe9e6e2, 0x6a412a, 0.62], sun: [0xf4efe6, 1.05], sunDir: [-0.72, 0.6, 0.2] } },
    starts: [[60, 320, 60, 0], [-140, 360, -440, 0], [400, 320, -60, -0.6]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'coffee', points: 18, target: 100, why: 'Three coffees are ready. Pick each tray up with the hook and take it to its table, without bumping into the guests.' },
        { kind: 'cubes', vehicle: 'tank', starts: tank, points: 22, target: 90, why: 'The sugar has come alive and wants to jump into the coffee. Shoot the sugar monsters before they get to the cups.' },
        { kind: 'ants', vehicle: 'tank', starts: tank, points: 26, target: 100, why: 'Ants have smelt the sugar and are marching on the castle. Build turrets and shoot. If they get in, the castle is lost.' },
        { kind: 'boss', vehicle: 'tank', rides: [null], starts: tank, points: 34, target: 150, why: 'The ants have turned the espresso machine into a walking robot. Shoot at the glowing valves on its knees before it reaches the castle.', boss: { kind: 'barista' } },
    ],
    toys: [[-750, 720, 560], [870, 40, -740], [-60, 60, 845]].map(([x, y, z]) => [x, F + y, z]),
};
