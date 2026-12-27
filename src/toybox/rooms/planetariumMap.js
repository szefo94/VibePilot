/**
 * The planetarium as data (see toybox/places.js for the fields): a round hall with the orrery under the middle of its dome and the star
 * projector beneath that. What the solids look like is in planetariumLook.js.
 *
 * Every y is measured from the floor.
 *   ROUND     radius of the hall, height of its wall, where the dome begins to lean in, and the top of what can be flown in
 *   SUN       the orrery's lamp: height, radius
 *   PLANETS   from the Sun outward: orbit's radius, height, own radius, colour, where they stood still (an angle), `ring`: of Saturn
 *   HALL      `switches` of the house lights [angle, height], `plate` the projector stands on, `basket` with Pluto, `bench` rows of seats
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel, TAU = Math.PI * 2;
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const turned = (id, x, y, z, w, h, d, yaw, more) => ({ k: 'ybox', id, c: [x, F + y + h / 2, z], half: [w / 2, h / 2, d / 2], yaw, m: HARD, hidden: true, ...more });
/** Boxes side by side round the middle: `n` of them, their inner faces `r` away. */
const round = (id, n, r, y, h, d, skip = () => false, more) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * TAU; return skip(i) ? null : turned(`${id}.${i}`, Math.sin(a) * (r + d / 2), y, Math.cos(a) * (r + d / 2), 2 * (r + d) * Math.tan(Math.PI / n), h, d, a, more); }).filter(Boolean);

export const ROUND = Object.freeze({ r: 680, wall: 440, lean: 636, top: 600 });
export const SUN = Object.freeze({ y: 440, r: 56 });
export const PLANETS = Object.freeze([
    { id: 'Mercury', orbit: 135, y: 405, r: 12, color: 0xb8a48c, at: 0.6 }, { id: 'Venus', orbit: 195, y: 380, r: 17, color: 0xecc987, at: 1.3 }, { id: 'Earth', orbit: 262, y: 400, r: 20, color: 0x3f86d8, at: 2.2 },
    { id: 'Mars', orbit: 325, y: 368, r: 15, color: 0xd0583a, at: 3.0 }, { id: 'Jupiter', orbit: 405, y: 392, r: 42, color: 0xd9a878, at: 3.9 }, { id: 'Saturn', orbit: 500, y: 372, r: 32, color: 0xe8d094, at: 4.8, ring: 60 }, { id: 'Pluto', orbit: 575, y: 330, r: 11, color: 0xcdb8a8, at: 5.7 },
]);
/** Four gangways between the seats, on the axes. */
export const gangway = i => i % 6 === 0 || i % 6 === 5;
export const HALL = Object.freeze({ switches: [[Math.PI / 2, 190], [Math.PI / 2 + TAU / 3, 190], [Math.PI / 2 + 2 * TAU / 3, 190]], basket: [-612, 0, -36], desk: [-320, -554], rows: [[330, 0], [440, 14], [550, 28]], seats: 24 });

export const PLANETARIUM = {
    arena: {
        id: 'toybox-planetarium', room: { min: [-700, F, -700], max: [700, F + ROUND.top, 700] }, floor: F, ceiling: F + ROUND.top, flags: [],
        solids: [
            ...round('wall', 20, ROUND.r, 0, ROUND.wall, 40), ...round('dome', 20, ROUND.lean, ROUND.wall, ROUND.top - ROUND.wall, 60),
            { k: 'sph', id: 'sun', c: [0, F + SUN.y, 0], r: SUN.r, m: SOFT, hidden: true }, cyl('shaft', 0, SUN.y + 40, 0, 12, ROUND.top - SUN.y - 40),
            ...HALL.rows.flatMap(([r, y], k) => round(`row.${k}`, HALL.seats, r, 0, y + 74, 46, gangway, { m: SOFT })),
            turned('desk', HALL.desk[0], 0, HALL.desk[1], 170, 96, 70, 0.52), cyl('basket', HALL.basket[0], 0, HALL.basket[2], 34, 62), cyl('case', 540, 0, 344, 34, 150), cyl('suit', -586, 0, 262, 30, 210), cyl('rocket', -528, 0, -363, 28, 230),
        ],
    },
    sky: { fogDensity: 0.00008, horizon: 0x0a0e24, background: 0x0a0e24, light: { fogDensity: 0.00008, ambient: 0.36, hemi: [0xa8b4f0, 0x5a466a, 0.95], sun: [0xffe2b0, 0.75], sunDir: [0.25, 0.9, 0.2] } },
    starts: [[0, 240, -560, 0], [520, 250, 190, -1.92], [-520, 250, 190, 1.92]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'orrery', points: 25, target: 75, why: 'The planets have stopped. Light the Sun, then wake the planets one by one, from the inside out: fly through the ring under each.' },
        { extra: POOLS.planetarium },
        { kind: 'meteors', points: 30, target: 70, why: 'The show begins with meteors! Shoot them before they hit the planets. What they knock down will come back to trouble you later.' },
        { kind: 'boss', points: 45, target: 95, why: 'The comet has melted right into the old projector, and Professor Nova has gone mad. Put out the pictures he throws, and then shoot at him.', boss: { kind: 'nova' } },
    ],
    fightFrom: 200, passFrom: 420, // (the scripted pilot's height, and how far out it turns for another pass: the boss stands in the very middle)
    toys: [[-320, 128, -554], [540, 172, 344], [0, 40, 612]].map(([x, y, z]) => [x, F + y, z]),
};
