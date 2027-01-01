/**
 * The road rug's map as data (see toybox/places.js for the fields): a children's room seen from the floor, driven through in a
 * toy tank. What the solids look like is in rugLook.js. Every y is measured from the floor; 1 m is 330 units, the tank is 44 long.
 *
 *   south, z < -40   the yard: a polished floor on which tracks slide, a round mat where they hold, things too heavy to move
 *   the wall         books in a row from wall to wall; the atlas in the middle is the gate (GATE)
 *   north, z > 0     the rug with its painted streets, and a town of building blocks on it
 *
 *   STREETS   { x, z }: where they run; crossings are every pair, which is what the wind-up tanks drive by
 *   RAMPS     rulers and wedges { x, z, yaw, w, l, h }: rising by h over l towards yaw, (x, z) the middle of the low edge
 *   LOOSE     stacks of foam blocks { x, z, n } that a shell or a charge scatters · the other names say what stands where
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const turned = (id, x, y, z, w, h, d, yaw, more) => ({ k: 'ybox', id, c: [x, F + y + h / 2, z], half: [w / 2, h / 2, d / 2], yaw, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 700, z: 700, h: 640 });
export const STREETS = Object.freeze({ x: [-480, -160, 160, 480], z: [90, 330, 570], w: 104 });
export const RUG = Object.freeze({ x: 640, z0: 6, z1: 660 }), MAT = Object.freeze({ x: 0, z: -330, r: 150 });
export const WALL = Object.freeze({ z: -20, d: 40, h: 92, gate: 64 });
const atlas = { w: 122, h: 156, t: 12 };
export const GATE = Object.freeze({ ...atlas, z: -26, stands: box('gate', 0, 0, -26, atlas.w, atlas.h, 14), lies: box('gate.down', 0, 0, -26 + atlas.h / 2, atlas.w, atlas.t, atlas.h) });
/** What holds the gate: a button to shoot at, one round the corner, and a clothes peg behind the book. */
export const HOLDS = Object.freeze({ west: [-600, 0, -66], east: [610, 0, -96], peg: [0, 0, 28] });
/** The way round the corner, as chalked on the floor: from the cross to the room's wall and off it to the second bullseye. */
export const BANK = Object.freeze([[430, -255], [697, -142], [634, -115]].map(Object.freeze));
export const REMOTE = Object.freeze({ x: 540, z: -520, yaw: 0.5, w: 62, d: 170, h: 12 });
export const BOX = Object.freeze({ x: 0, z: 210 }), SOFA = Object.freeze({ x: -60, w: 860, z: -640, d: 120, gap: 60 });
export const PARKED = Object.freeze([SOFA.x + 60, SOFA.z + 50]); // the Crusher, half under the sofa
export const FLAGS = Object.freeze([[-480, 330], [480, 330], [0, 570]]);

const house = (id, x, z, w, h, d) => box(`house.${id}`, x, 0, z, w, h, d);
export const HOUSES = [
    house('bakery', -375, 178, 84, 92, 62), house('post', -375, 246, 84, 66, 50), house('school', -268, 210, 76, 124, 116),
    house('cinema', 372, 210, 80, 106, 118), house('kiosk', 262, 180, 70, 58, 56), house('flat', 262, 246, 70, 132, 48),
    house('fire', -370, 450, 92, 84, 116), house('shop', -258, 424, 76, 70, 62), house('stairs', -258, 484, 76, 112, 46),
    house('station', 0, 474, 196, 78, 60), house('ticket', -66, 414, 58, 60, 46),
    house('hotel', 268, 450, 78, 140, 112), house('garage', 374, 420, 88, 62, 54), house('mill', 374, 482, 74, 96, 54),
];
export const LOOSE = Object.freeze([[-160, 210, 2], [160, 210, 2], [-60, 330, 2], [320, 330, 3], [-320, 90, 2], [-480, 470, 2], [480, 200, 3], [300, 570, 2]].map(([x, z, n]) => Object.freeze({ x, z, n })));
export const RAMPS = Object.freeze([
    { x: -270, z: -190, yaw: -Math.PI / 2, w: 62, l: 104, h: 46 },   // to the pile of comics, over a gap
    { x: 250, z: -330, yaw: Math.PI / 2, w: 66, l: 96, h: 34 },
    { x: 440, z: -150, yaw: -Math.PI / 2, w: 62, l: 96, h: 34 },
].map(Object.freeze));
export const PILE = Object.freeze({ x: -478, z: -190, w: 116, h: 50, d: 100 });
const props = RAMPS.map((r, i) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); return turned(`ramp.${i}`, r.x + s * (r.l - 7), 0, r.z + c * (r.l - 7), r.w - 8, r.h - 6, 14, r.yaw); });

/** The height of the ramps at (x, z), for a tank whose tracks are at `y`: one too high to climb on is not there. */
export function rampAt(x, z, y) {
    let top = -Infinity;
    for (const r of RAMPS) { const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw), u = dx * s + dz * c, v = dx * c - dz * s; if (u < 0 || u > r.l || Math.abs(v) > r.w / 2) continue; const h = F + r.h * u / r.l; if (h <= y && h > top) top = h; }
    return top;
}
export const grip = (x, z) => ((Math.abs(x) < RUG.x && z > RUG.z0 && z < RUG.z1) || Math.hypot(x - MAT.x, z - MAT.z) < MAT.r ? 1 : 0.12);

const side = (HALL.x - WALL.gate) / 2;
export const RUG_MAP = {
    vehicle: 'tank',
    arena: {
        id: 'toybox-rug', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            ...[-1, 1].map(s => box(`books.${s}`, s * (WALL.gate + side), 0, WALL.z, side * 2, WALL.h, WALL.d)),
            // Round the corner: a den of books, its door towards the room's wall, a beam across the way in
            box('den.south', 612, 0, -140, 92, 62, 16), box('den.west', 566, 0, -92, 16, 62, 104), box('den.roof', 610, 62, -92, 104, 12, 112), box('den.beam', 680, 0, -146, 40, 18, 14),
            ...HOUSES, ...props,
            box('pile', PILE.x, 0, PILE.z, PILE.w, PILE.h, PILE.d),
            cyl('drum', -400, 0, -400, 62, 92), turned('chest', -590, 0, -560, 150, 110, 100, 0.5), turned('encyclopedia', 330, 0, -480, 100, 86, 84, 0.3), cyl('basket', 560, 0, -290, 62, 130),
            box('sofa', SOFA.x, SOFA.gap, SOFA.z, SOFA.w, 190, SOFA.d), ...[-1, 1].map(s => cyl(`sofa.leg.${s}`, SOFA.x + s * (SOFA.w / 2 - 26), 0, SOFA.z + 34, 14, SOFA.gap)),
            turned('teddy', -600, 0, 640, 120, 120, 90, 2.4, { m: SOFT }), cyl('tower', 610, 0, 620, 44, 210),
        ],
    },
    sky: { fogDensity: 0.00012, horizon: 0xf0dfc4, background: 0xf0dfc4, light: { ambient: 0.28, hemi: [0xf4f2ea, 0x9a8468, 0.56], sun: [0xffe4bc, 0.84], sunDir: [-0.58, 0.68, -0.3] } },
    starts: [[0, 20, -440, 0], [-300, 20, -300, 0.6], [420, 20, -380, -0.6], [-480, 20, 90, 1.57], [480, 20, 90, -1.57], [0, 20, 330, 3.14]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'dominoes', points: 22, target: 50, why: 'Two rows of dominoes and a clothes peg hold the atlas up, which is to be your bridge. Knock them over with shells, and it falls.' },
        { extra: [
            { id: 'pins', step: 'Bowl them over', kind: 'pins', points: 14, target: 35, why: 'Three racks of six pins stand on the rug. Knock over sixteen of the eighteen.' },
            { id: 'jumps', step: 'Jump the rulers', kind: 'jumps', points: 14, target: 45, why: 'Drive up each ramp at full speed, and at the top jump with the spring, to get across.' },
        ], n: 1 },
        { from: [
            { id: 'town', step: 'Take the town back', kind: 'town', points: 38, target: 90, why: 'As long as the music box plays, every tank you stop is wound up again. Stop the tanks, and then the music box on the square.' },
            { id: 'flags', step: 'Raise the three flags', kind: 'flags', points: 38, target: 80, why: 'Raise three flags: stand by each until it is all the way up. The enemy will try to pull them down, so drive him off.' },
        ] },
        { from: [
            { id: 'crusher', step: 'Turn the Crusher over', kind: 'boss', points: 40, target: 100, why: 'The Crusher sees nothing but you. Stand in front of something hard and get out of the way when he charges.', boss: { kind: 'crusher', wait: { at: [PARKED[0], F, PARKED[1]], r: 48, h: 60 } } },
            { id: 'nutcracker', step: 'Crack the Nutcracker', kind: 'boss', points: 40, target: 100, why: 'The Nutcracker\'s drum stops everything from the front. Shoot the key in his back: make him turn round first.', boss: { kind: 'nutcracker', wait: { at: [0, F, 655], ry: Math.PI, r: 30, h: 180, to: [0, F, 110], hop: 120 } } },
        ] },
    ],
    toys: [[PILE.x, PILE.h + 18, PILE.z], [600, 18, -64], [-60, 20, -650]].map(([x, y, z]) => [x, F + y, z]),
};
