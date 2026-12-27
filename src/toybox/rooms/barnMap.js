/**
 * The barn at harvest as data (see toybox/places.js for the fields): a farmyard on the last evening of the harvest, driven
 * through in a toy tank. What the solids look like is in barnLook.js. Every y is measured from the ground; 1 m is 60 units,
 * the tank is 44 long.
 *
 *   south, z < -250   the pen: three walls of straw bales from fence to fence (WALLS), and round bales to roll through them (ROUND)
 *   the yard          the barn, a drive through it from door to door (BARN), and the granary with three hatches in its roof (GRANARY)
 *   the meadow, east  the hens and their coop (COOP), chalk rings (RINGS): the additional tasks
 *   north, z > 420    the stubble, where the combine waits from the start (FIELD, WAITS)
 *
 *   WALLS   { z, thin: [x0, x1] | null, rows }: where a wall stands. It is two bales thick, but for the thin place with a flag on it
 *   STUBS   short walls { x, z0, z1 } that make a labyrinth of the pen
 *   ROAD    the way of the tractor with the grain, from the granary through the barn to where it tips it out
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const turned = (id, x, y, z, w, h, d, yaw, more) => ({ k: 'ybox', id, c: [x, F + y + h / 2, z], half: [w / 2, h / 2, d / 2], yaw, m: HARD, hidden: true, ...more });

export const YARD = Object.freeze({ x: 900, z: 1100, h: 900 });
export const PEN = Object.freeze({ x: 434, z0: -1080, z1: -250 });
export const BALE = Object.freeze({ w: 62, h: 34, d: 40 }), ROLL = Object.freeze({ r: 36, w: 64 });
export const WALLS = Object.freeze([
    { z: -810, rows: 1, thin: null },
    { z: -560, rows: 2, thin: [186, 310] },
    { z: -270, rows: 2, thin: [-62, 62] },
].map(Object.freeze));
/** Two wheel ruts lead up to each thin place: [x, z0, z1]. */
export const RUTS = Object.freeze(WALLS.flatMap(({ z, thin }, i) => (thin ? [[(thin[0] + thin[1]) / 2, WALLS[i - 1].z + 20, z]] : [])));
export const STUBS = Object.freeze([{ x: -120, z0: -1036, z1: -912 }, { x: 120, z0: -1036, z1: -912 }, { x: 96, z0: -790, z1: -728 }, { x: -170, z0: -372, z1: -310 }, { x: 180, z0: -520, z1: -458 }].map(Object.freeze));
/** Where the round bales lie: one for each wall and one to spare, on the road, in the field. */
export const ROUND = Object.freeze({
    pen: [[0, -888], [-300, -690], [-320, -430], [330, -412], [300, -950]],
    road: [[-286, -10], [-262, 170], [-292, 400]],
    field: [[-420, 700], [-60, 860], [180, 520], [640, 800]],
    rings: [[600, -130], [710, -160], [800, -100]],
});
export const BARN = Object.freeze({ x: -280, z0: -100, z1: 380, w: 480, h: 196, door: 210, doorH: 158, t: 14, loft: 146, side: 118 });
export const GRANARY = Object.freeze({ x: 250, z: 70, w: 340, d: 200, floor: 26, h: 150, ridge: 206, hatches: [[132, 197, 38], [250, 197, 38], [368, 197, 38]], chute: [250, 118, -34], cock: [250, 196, -50] });
export const ROAD = Object.freeze([[250, -96], [90, -120], [-120, -186], [-240, -186], [-280, -100], [-280, 380], [-250, 500], [-110, 610], [60, 650]].map(Object.freeze));
export const TRACTOR = Object.freeze({ from: [110, -180, -1.57] }); // where Ciapek is found: the way out of the pen ends at him
export const HEAP = Object.freeze([-20, 636]);
export const MEADOW = Object.freeze({ x0: 540, x1: 860, z0: -230, z1: 330 }), COOP = Object.freeze({ x: 800, z: 250, w: 110, d: 90, mouth: [700, 250], r: 62 });
export const RINGS = Object.freeze([[600, 110], [730, 30], [610, 290]].map(Object.freeze));
export const FIELD = Object.freeze({ x: 760, z0: 480, z1: 980 }), WAITS = Object.freeze([430, 640]);
export const CROWS = Object.freeze([[-820, 300, 560], [820, 340, -420], [-640, 320, 960]].map(Object.freeze)); // the poplars they come from

const { x: bx, z0, z1, w, h, door, t } = BARN, wing = (w - door) / 2, zm = (z0 + z1) / 2;
const fence = (id, x, z, fw, fd) => box(`fence.${id}`, x, 0, z, fw, 54, fd);
export const LOFT_POSTS = [-1, 1].flatMap(s => [z0 + 110, zm, z1 - 110].map(z => [bx + s * (w / 2 - BARN.side), z]));

export const BARN_MAP = {
    vehicle: 'tank',
    arena: {
        id: 'toybox-barn', room: { min: [-YARD.x, F, -YARD.z], max: [YARD.x, F + YARD.h, YARD.z] }, floor: F, ceiling: F + YARD.h, flags: [],
        solids: [
            fence('west', -PEN.x - 6, (PEN.z0 + PEN.z1) / 2, 10, PEN.z1 - PEN.z0), fence('east', PEN.x + 6, (PEN.z0 + PEN.z1) / 2, 10, PEN.z1 - PEN.z0), fence('south', 0, PEN.z0 - 6, PEN.x * 2 + 22, 10),
            ...[-1, 1].flatMap(s => [box(`barn.side.${s}`, bx + s * (w / 2 - t / 2), 0, zm, t, h, z1 - z0), ...[[z0, 'south'], [z1, 'north']].map(([z, n]) => box(`barn.${n}.${s}`, bx + s * (door / 2 + wing / 2), 0, z, wing, h, t))]),
            ...[-1, 1].map(s => box(`barn.loft.${s}`, bx + s * (w / 2 - BARN.side / 2), BARN.loft, zm, BARN.side, 10, z1 - z0 - 30)),
            ...LOFT_POSTS.map(([x, z], i) => box(`barn.post.${i}`, x, 0, z, 12, BARN.loft, 12)),
            box('stall.west', bx - w / 2 + 60, 0, zm - 60, 92, 48, 10), box('stall.east', bx + w / 2 - 60, 0, zm + 70, 92, 48, 10),
            box('granary', GRANARY.x, 0, GRANARY.z, GRANARY.w, GRANARY.floor + GRANARY.h, GRANARY.d),
            cyl('silo', 470, 0, 110, 46, 330), turned('coop', COOP.x, 0, COOP.z, COOP.w, 92, COOP.d, 0),
            cyl('well', -700, 0, -120, 40, 52), turned('plough', -720, 0, 180, 150, 44, 60, 0.5), cyl('churns', -560, 0, 330, 20, 46), turned('woodpile', -600, 0, -20, 40, 60, 150, 0),
            cyl('trough', 560, 0, -300, 30, 30), turned('cart', -640, 0, -560, 160, 116, 92, 0.4), cyl('oak', 700, 0, -640, 34, 420), cyl('tyres', -560, 0, -820, 44, 56),
        ],
    },
    sky: { dome: true, fogDensity: 0.00022, horizon: 0xf6d9a4, background: 0xf6d9a4, light: { fogDensity: 0.00022, zenith: 0x5b93c9, horizon: 0xf6d9a4, haze: 0xe9b87a, mountain: 0x8b9a72, cloud: 0xffeccb, clouds: 0.62, stars: 0, disc: 0xfff0c4, glow: 0xffc06a, discSize: 0.9994, ambient: 0.27, hemi: [0xfff3e0, 0x9a8458, 0.62], sun: [0xffe9c4, 1.12], sunDir: [-0.62, 0.52, -0.44] } },
    starts: [[0, 20, -970, 0], [-640, 20, -250, 0], [655, 20, -280, 0], [-640, 20, 560, 1.57], [500, 20, 440, -1.57], [0, 20, 980, Math.PI]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'maze', points: 26, target: 60, why: 'You are in a maze of straw, and straw swallows shells. Break the thin walls with round bales that you shoot at them.', starts: [[0, F + 20, -970, 0]] },
        { extra: [
            { id: 'hens', step: 'Hens to the coop', kind: 'hens', points: 14, target: 45, why: 'The hens have run away. They flee from the tank, so drive up behind them and herd them into the coop.' },
            { id: 'billiards', step: 'Bales into the rings', kind: 'billiards', points: 14, target: 45, why: 'Play billiards with bales of straw: shoot at them or push them, until there is one in every ring.' },
        ], n: 1 },
        { kind: 'grain', points: 34, target: 90, why: 'The hungry combine comes to the smell of grain. Fill the wagon with it, and guard Ciapek on his way to the barn.' },
        { kind: 'boss', points: 40, target: 90, why: 'The Bison looks for you with his lamps and eats everything on his way. Shoot the lamps out first.', boss: { kind: 'bison', wait: { at: [WAITS[0], F, WAITS[1]], ry: Math.PI, r: 96, h: 190 } } },
    ],
    toys: [[-484, 18, 330], [-396, 18, -1040], [840, 18, 1040]].map(([x, y, z]) => [x, F + y, z]),
};
