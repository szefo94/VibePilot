/**
 * The aquarium in the living room as data (see toybox/places.js for the fields). What the solids look like is in aquariumLook.js.
 *
 * Every y is measured from the gravel; the water stands at AQUA.water. The room of the arena is the tank itself: its walls are the
 * glass, and what lies beyond it is only looked at (aquariumHome.js). The back wall (+z) wears a printed reef.
 *   AQUA   `x`, `z` half the tank; `hose` the air hose from the pump's corner to the filter, `snails` which of its points they sit on;
 *          `filter` its canister, `intake` the cage it sucks at and `mouth` the point before it; `castle` with its `towers`, `gate`,
 *          the `locks` above it and `door`, where pearls are handed in; `pearls`; `chest`; `springs` where bubbles rise;
 *          `nets` the weed the fish are caught in; `glass` where Mr Pleco sits; `lamp` and the ring on its `cord`
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const ball = (id, x, y, z, r, more) => ({ k: 'sph', id, c: [x, F + y, z], r, m: HARD, hidden: true, ...more });
const up = list => list.map(([x, y, z, ...rest]) => [x, F + y, z, ...rest]);

export const AQUA = Object.freeze({
    x: 820, z: 460, water: 620,
    hose: [[-790, 650, 425], [-778, 330, 428], [-764, 40, 412], [-690, 9, 350], [-540, 9, 330], [-330, 9, 300], [-110, 9, 352], [130, 9, 285], [320, 9, 350], [480, 9, 318], [610, 24, 372], [660, 70, 372]], snails: [5, 7, 9],
    filter: { x: 690, z: 332, r: 64, y: 40, h: 400 }, intake: [600, 214, 244], mouth: [536, 214, 178],
    castle: [-470, -30], towers: [[-604, -150, 46, 330], [-604, 92, 42, 220], [-342, -150, 40, 256], [-342, 92, 38, 186]], gate: [-324, 0, -30], locks: [[-300, 131, -66], [-300, 131, -30], [-300, 131, 6]], door: [-268, 92, -30],
    pearls: [[-604, 368, -150], [475, 44, -190], [90, 74, 0]], chest: [90, 0], cave: [475, -190], diver: [430, 130], jug: [-120, -345], root: [-20, 215], jet: [660, -70],
    springs: [[90, 70, 0], [430, 128, 130], [-190, 40, -345]],
    crab: [[-215, 0, -195], [30, 0, -235], [270, 0, -120], [250, 0, 130], [10, 0, 120], [-205, 0, 60]],
    nets: [[-170, 330, -290], [330, 410, 30], [-610, 420, 250]],
    glass: [130, 320, -426], lamp: { y: 592, z: 60, half: 520 }, cord: [0, 462, 60],
});
const { chest, cave, diver, jug, root, jet, filter, lamp, castle } = AQUA;

const pearls = { id: 'pearls', kind: 'pearls', points: 25, target: 70, step: 'Find the pearls of the castle', why: 'Sir Swordtail is locked up in the castle. Find three pearls and take them to the gate to open it.' };
const crab = { id: 'crab', kind: 'crab', points: 25, target: 35, step: 'Free the crab from the key', why: 'Sir Swordtail is locked up in the castle, and its key has stuck in the thimble of a hermit crab. Swim close to the crab and stay there until the key comes loose.', path: up(AQUA.crab) };
const bubbles = { id: 'bubbles', kind: 'bubbles', points: 25, target: 60, step: 'Lift the gate with bubbles', why: 'Sir Swordtail is locked up in the castle, and air lifts his gate. Swim into the big bubbles before they reach the surface.' };

export const AQUARIUM = {
    vehicle: 'sub',
    arena: {
        id: 'toybox-aquarium', room: { min: [-AQUA.x, F, -AQUA.z], max: [AQUA.x, F + 900, AQUA.z] }, floor: F, ceiling: F + 900, flags: [],
        solids: [
            box('keep', castle[0] - 4, 0, castle[1] + 1, 262, 152, 242), ...AQUA.towers.map(([x, z, r, h], i) => cyl(`tower.${i}`, x, 0, z, r, h)),
            box('lintel', -324, 112, -30, 40, 38, 128), box('chest', chest[0], 0, chest[1], 104, 46, 66), ball('cave.0', cave[0] - 98, 26, cave[1], 62), ball('cave.1', cave[0] + 98, 22, cave[1] + 6, 64), box('cave.roof', cave[0], 84, cave[1], 250, 40, 116),
            cyl('diver', diver[0], 0, diver[1], 24, 104), box('jug', jug[0], 0, jug[1], 136, 62, 62, { m: SOFT }), box('jet', jet[0], 0, jet[1], 86, 36, 128),
            cyl('filter', filter.x, 0, filter.z, filter.r, filter.y + filter.h), box('lamp', 0, lamp.y, lamp.z, lamp.half * 2, 26, 44),
            ...[[-150, 30], [-104, 112], [-20, 152], [70, 120], [116, 34]].map(([x, y], i) => ball(`root.${i}`, root[0] + x, y, root[1] + i * 6, 24)),
        ],
    },
    sky: { fogDensity: 0.001, horizon: 0x7fc4d0, background: 0x2a3a40, light: { ambient: 0.3, hemi: [0xf4f8ff, 0x8a7a60, 0.72], sun: [0xfff2dc, 0.72], sunDir: [0.22, 0.93, -0.28] } },
    starts: up([[230, 230, 290, Math.PI], [-250, 300, 150, 2.6], [300, 330, 250, -2.4], [560, 300, 20, -1.6]]),
    stages: [
        { kind: 'air', points: 20, target: 40, why: 'The water has gone green, for the filter gets no air. Swim along the hose and shoot down the three snails that block it.' },
        { from: [pearls, crab, bubbles] },
        { kind: 'nets', points: 20, target: 45, why: 'Mr Pleco has shut the fish away behind nets of weed. Swim up to a net and use the sonar ([bomb]), and Sir Swordtail will cut it.' },
        { kind: 'boss', points: 35, target: 85, why: 'Mr Pleco grows algae and calls it cleaning. Swim close to him and use the sonar ([bomb]): the fish will tickle him, then shoot.', boss: { kind: 'pleco' } },
    ],
    fightFrom: 260,
    toys: up([[-745, 60, -395], [660, 60, -360], [470, 540, 380]]),
};
