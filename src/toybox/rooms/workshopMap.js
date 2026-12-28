/**
 * The workshop's map as data (see toybox/places.js for the fields), its railway included. What the solids look like is in
 * workshopLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized. The railway lies on the big table: one loop,
 * and three sidings that leave it straight on where it bends.
 *   LOOP           the points of the loop, as toys.js along() takes them
 *   LINE           s of the station at the charger, of the three points (`points`), and of the stop under the crane, along the loop
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 720, z: 600, h: 700 }), TOP = 200, RAIL = TOP + 8; // the table's top, the rails'
const A = 330, B = 180, R = 110, QUARTER = R * Math.PI / 2;
/** Round the table: from the middle of the west side north, east, south and back. */
function loop() {
    const out = [[-A, 0, 0]], bend = (cx, cz, from) => { for (let i = 0; i <= 8; i++) { const a = from + i / 8 * Math.PI / 2; out.push([cx - Math.cos(a) * R, 0, cz + Math.sin(a) * R]); } };
    bend(-A + R, B - R, 0); bend(A - R, B - R, Math.PI / 2); bend(A - R, -B + R, Math.PI); bend(-A + R, -B + R, Math.PI * 1.5);
    return out;
}
export const LOOP = loop();
const side = B - R, front = 2 * (A - R), bend = QUARTER * 0.9984; // (the bends are eight chords each)
export const LINE = Object.freeze({
    length: 4 * side + 2 * front + 4 * bend, start: 0,
    points: [{ s: side + bend + front, to: [1, 0], name: 'saw' }, { s: side + 2 * bend + front + 2 * side, to: [0, -1], name: 'paint' }, { s: side + 3 * bend + 2 * front + 2 * side, to: [-1, 0], name: 'vice' }],
    siding: [165, 130, 165], stop: 4 * side + 4 * bend + 2 * front - 45,
});
/** What is switched and where: the fuses and their box, the knife switch on the west wall, the signal beside each of the points, the crane's push-button. */
export const SHOP = Object.freeze({
    knife: [-706, 330, 195], knifeRing: [-664, 330, 195], charger: [-415, TOP, 0], fuseBox: [-710, 330, 350], fuseRing: [-655, 330, 350], fuses: [[330, 385, 520], [270, 140, -490], [648, 440, -40]], signals: [[212, TOP, 232], [388, TOP, -62], [-212, TOP, -232]], button: [150, 330, -330], magnet: [-150, 548, 0],
    irons: [['weight', -225, 326, 522], ['weight', -35, 326, 522], ['plate', -130, 400, 470]], bin: [-600, 222, -460], // what the Driller hides behind, by the point the magnet takes it at; the scrap barrel's rim
});

const T = 26;
export const WORKSHOP = {
    arena: {
        id: 'toybox-workshop', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            box('table', 0, TOP - T, 0, 1000, T, 540), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(`table.leg${a}${b}`, a * 400, 0, b * 200, 30, TOP - T, 30))),
            box('charger', -420, TOP, 0, 70, 62, 80), box('saw.foot', 440, TOP, 180, 74, 60, 90), box('saw.neck', 474, TOP + 60, 180, 24, 70, 40), box('saw.head', 440, TOP + 110, 180, 90, 46, 50),
            box('vice', -442, TOP, -180, 80, 78, 84), cyl('tin.a', 330, TOP, -245, 24, 54), cyl('tin.b', 280, TOP, -246, 20, 40), cyl('mug', 60, TOP, -40, 20, 44), box('blocks', -60, TOP, 40, 90, 40, 60), cyl('glue', 120, TOP, 60, 16, 70),
            box('bench', -120, 0, 545, 1100, 250, 110), box('bench.box', -480, 250, 555, 150, 90, 80), box('bench.radio', 120, 250, 560, 120, 76, 60), box('bench.grinder', 330, 250, 545, 120, 84, 70),
            box('shelf.low', 672, 170, -40, 96, 14, 520), box('shelf.high', 672, 380, -40, 96, 14, 520), box('shelf.north', 672, 0, 226, 96, 480, 14), box('shelf.south', 672, 0, -306, 96, 480, 14),
            box('shelf.crate', 668, 184, 110, 84, 90, 130), cyl('shelf.tin', 668, 184, -40, 34, 80), box('shelf.case', 668, 184, -190, 80, 100, 160), cyl('shelf.oil', 668, 394, 60, 30, 90), box('shelf.toolbox', 668, 394, -160, 74, 70, 150),
            cyl('tyres', 560, 0, -480, 100, 170), cyl('barrel', -600, 0, -460, 74, 222), box('stove', -640, 0, -230, 130, 200, 130), cyl('stove.pipe', -650, 200, -230, 17, 500),
            box('horse', -100, 0, -460, 300, 130, 60), box('plank', -100, 130, -460, 420, 14, 46), box('mower', 270, 0, -500, 130, 90, 130), cyl('stool', -560, 0, 330, 46, 160), box('rope', 712 - 24, 300, 420, 40, 120, 110, { m: SOFT }),
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0xe8d9bc, background: 0xe8d9bc, light: { ambient: 0.2, hemi: [0xffefd2, 0x7a6248, 0.5], sun: [0xffd9a0, 0.95], sunDir: [-0.62, 0.62, 0.2] } },
    starts: [[-150, 400, -480, 0.3], [-560, 440, 420, 2.2], [420, 440, 430, -2]].map(([x, y, z, a]) => [x, F + y, z, a]),
    caps: { soft: 530, last: 700 }, // five stages
    stages: [
        { from: [{ id: 'fuses', kind: 'fuses', points: 15, target: 85, why: 'There is no power in the workshop: the śrubodrons have unscrewed the fuses. Fly to a fuse to pick it up, and take all three to the fuse box beside the big switch.' }, ...POOLS.workshop] },
        { kind: 'charge', points: 15, target: 45, why: 'The crane needs its battery, and the battery needs power. Shoot the big switch on the wall, and then guard the battery while it charges.' },
        { kind: 'convoy', points: 25, target: 65, why: 'A train brings the battery to the crane, but all three points are set wrong. Shoot each red signal before the train gets there.' },
        { kind: 'hoist', points: 15, target: 95, why: 'The Driller hides behind two weights and a steel plate. The crane has power now, and its magnet follows you: fly over each piece of iron to lift it, and then over the blue barrel to drop it in.' },
        { kind: 'boss', points: 30, target: 110, why: 'The robot\'s shell is steel, and shots bounce off. The red battery at its foot is not: shoot it.', boss: { kind: 'drill', wait: { at: [-130, F + 251, 525], ry: Math.PI / 2, r: 45, h: 200, to: [A, F + RAIL, 0], turn: Math.PI, hop: 130 } } },
    ],
    fightFrom: 300, // the scripted pilot of the tests keeps above the table: what it hunts is on it
    toys: [[0, 60, 60], [668, 440, -30], [-640, 260, -350]].map(([x, y, z]) => [x, F + y, z]),
};
