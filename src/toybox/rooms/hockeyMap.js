/**
 * The rink behind the school as data (see toybox/places.js for the fields): a winter night under floodlights, and nothing on the ice but four hovercraft and a puck.
 * The measures of the game itself are those of sim/hockey.js; what the place looks like is in hockeyLook.js. Every y is measured from the ice.
 *
 *   BOARD       the boards round the ice: how high, how thick       STAND   the two rows of the audience along each side: how far from the middle, how many in a row
 *   +x is where the player's side shoots; it lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { RINK, placeOf } from '../../sim/hockey.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel, { a, b, corner } = RINK, box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
export const BOARD = Object.freeze({ h: 26, w: 12 }), LAND = Object.freeze({ x: 1500, z: 1240 });
export const STAND = Object.freeze({ z: b + 64, gap: 58, row: 34, n: 5 });
/** The floodlights and the two score boards: [x, z]. */
export const MASTS = Object.freeze([[-520, b + 210], [520, b + 210], [-520, -b - 210], [520, -b - 210]].map(Object.freeze)), SCORES = Object.freeze([a + 300, -a - 300]);
const start = placeOf(0);

export const HOCKEY_MAP = {
    vehicle: 'hovercraft', caps: { soft: 350, last: 560 },
    arena: {
        id: 'toybox-hockey', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + 900, LAND.z] }, floor: F, ceiling: F + 900, flags: [],
        solids: [
            ...[-1, 1].flatMap(s => [box(`boards.z.${s}`, 0, s * (b + BOARD.w), 2 * (a - corner), BOARD.h, 2 * BOARD.w), box(`boards.x.${s}`, s * (a + RINK.deep + BOARD.w), 0, 2 * BOARD.w, BOARD.h, 2 * (b - corner)), box(`stand.${s}`, 0, s * (STAND.z + STAND.row), STAND.gap * (STAND.n + 2), 24, STAND.row * 2)]),
            ...MASTS.map(([x, z], i) => ({ k: 'cyl', id: `mast.${i}`, cx: x, cz: z, r: 9, y0: F, y1: F + 330, m: HARD, hidden: true })),
        ],
    },
    sky: { dome: true, fogDensity: 0.00022, horizon: 0x3a4674, background: 0x2a3560, light: { fogDensity: 0.00022, zenith: 0x081029, horizon: 0x5a6496, haze: 0x3c4878, mountain: 0x1a2444, cloud: 0x5a6590, clouds: 0.4, stars: 0.9, disc: 0xf4f0e0, glow: 0x8aa0e0, discSize: 0.9985, ambient: 0.26, hemi: [0xd4e2ff, 0x6474a4, 0.52], sun: [0xf4f6ff, 0.72], sunDir: [-0.32, 0.86, -0.4] } },
    starts: [[start.x, F + 34, start.z, start.heading]],
    stages: [{ kind: 'match', points: 100, target: 250, why: 'A match two against two: you and Iskra against Mrozek and Szron. Get the puck into the blue goal, and keep it out of the orange one.' }],
    toys: [[498, F + 18, 232], [498, F + 18, -232], [-498, F + 18, 232]],
};
