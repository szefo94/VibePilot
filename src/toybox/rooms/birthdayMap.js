/**
 * The birthday table as data (see toybox/places.js for the fields). What the solids look like is in birthdayLook.js; a soldier is 38 tall,
 * the catapult is 60 long and throws as far as HAND.far (player/vehicles/squad.js).
 *
 *   south         where the squad stands: the BISCUITS two of them are stranded on, the GLASS over three more
 *   middle        spilt raspberry juice (RIVER) from one edge of the table to the other, and the bar of chocolate (BAR) that could be a bridge
 *   then          the WALL of wafers with two TOWERS and a GATE of gingerbread, held by the jelly bears
 *   north         the CAKE on its turning stand, three layers (LAYERS), five candles on the lowest (CANDLES); the glass cover hangs over it by a ribbon
 *                 whose other end lies at ROPE; the slice of sponge with cream (BED)
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h, y = 0) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true });
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const at = list => Object.freeze(list.map(([x, z]) => Object.freeze({ x, z })));

export const LAND = Object.freeze({ x: 560, z: 700, h: 900 });
export const BISCUITS = Object.freeze({ x: -250, z: -430, r: 32, h: 78 }), GLASS = Object.freeze({ x: 250, z: -350, r: 44, h: 96 });
export const RIVER = Object.freeze({ z0: -150, z1: -78 }), BAR = Object.freeze({ x: 0, z: -168, half: 50, h: 118, thick: 16 });
export const WALL = Object.freeze({ z: 190, h: 70, thick: 26 }), GATE = Object.freeze({ half: 46, h: 84 }), TOWERS = at([[200, 190], [-200, 190]]), TOWER = Object.freeze({ r: 38, h: 104 }), BOLT = Object.freeze({ x: 0, z: 160 });
export const CAKE = Object.freeze({ x: 0, z: 455, r: 116, stand: 14 }), LAYERS = Object.freeze([[104, 42], [74, 38], [46, 32]].map(Object.freeze)), CANDLES = Object.freeze({ n: 5, r: 88, h: 34, y: 56 }), TOP = CAKE.stand + LAYERS.reduce((n, l) => n + l[1], 0);
export const ROPE = Object.freeze({ x: -230, z: 330 }), BED = Object.freeze({ x: 270, z: 330, r: 48, h: 30 }), BAG = Object.freeze({ x: -440, z: 612, r: 44 });
/** What stands about and is only in the way: sugar bowl, two cups, two cupcakes, a jug. */
export const THINGS = Object.freeze([['sugar', -430, -590, 48, 58], ['cup', 420, -560, 50, 62], ['cupcake', 420, 40, 34, 56], ['cupcake', -420, 30, 34, 56], ['cup', 440, 590, 50, 62], ['jug', -450, -250, 54, 150]].map(Object.freeze));
/** What nobody walks through: [x, z, r]. The biscuits, the glass and the gate are there only as long as they stand (birthdayPlay.js). */
export const SOLID = Object.freeze([...THINGS.map(([, x, z, r]) => [x, z, r]), ...TOWERS.map(o => [o.x, o.z, TOWER.r]), [CAKE.x, CAKE.z, CAKE.r], [BED.x, BED.z, BED.r], [BAG.x, BAG.z, BAG.r]].map(Object.freeze));

/** Is there juice at (x, z)? With the bridge down not on the chocolate. */
export const wet = (x, z, bridge) => z > RIVER.z0 && z < RIVER.z1 && !(bridge && Math.abs(x - BAR.x) < BAR.half);
/** Off the juice again, the shorter way; `r` is how wide it is. On the bridge it stays between its edges. */
export function dry(o, r, bridge) {
    if (o.z <= RIVER.z0 - r || o.z >= RIVER.z1 + r) return false; const free = BAR.half - r * 0.6;
    if (bridge && Math.abs(o.x - BAR.x) < BAR.half + r * 0.4) { o.x = Math.max(BAR.x - free, Math.min(BAR.x + free, o.x)); return false; }
    o.z = o.z < (RIVER.z0 + RIVER.z1) / 2 ? RIVER.z0 - r : RIVER.z1 + r; return true;
}

const side = (LAND.x - GATE.half) / 2;
export const BIRTHDAY_MAP = {
    vehicle: 'squad', caps: { soft: 390, last: 580 },
    arena: {
        id: 'toybox-birthday', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            ...[-1, 1].map(s => box(`wall.${s}`, s * (GATE.half + side), WALL.z, side * 2, WALL.h, WALL.thick)), ...TOWERS.map((o, i) => cyl(`tower.${i}`, o.x, o.z, TOWER.r, 40)),
            ...LAYERS.map(([r, h], i) => cyl(`cake.${i}`, CAKE.x, CAKE.z, i ? r : CAKE.r, h, CAKE.stand + LAYERS.slice(0, i).reduce((n, l) => n + l[1], 0))), cyl('cake.stand', CAKE.x, CAKE.z, CAKE.r, CAKE.stand),
            cyl('bed', BED.x, BED.z, BED.r, BED.h), cyl('bag', BAG.x, BAG.z, BAG.r, 110), ...THINGS.map(([k, x, z, r, h], i) => cyl(`${k}.${i}`, x, z, r, h)),
        ],
    },
    sky: { fogDensity: 0.00008, horizon: 0x3a3358, background: 0x3a3358, light: { ambient: 0.32, hemi: [0xffe6c8, 0x7a5a6a, 0.72], sun: [0xffd6a0, 1.1], sunDir: [-0.42, 0.78, -0.42] } },
    starts: [[0, 40, -600, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'muster', points: 26, target: 75, why: 'You have a catapult and three soldiers, and five more are stuck. Free them, for only all eight can push the bridge over.' },
        { kind: 'siege', points: 32, target: 85, why: 'Two towers that squirt cream guard the wafer wall. Knock them down with the catapult, then send the squad to pull the bolt out of the gate.', starts: [[0, F + 40, -30, 0]] },
        { kind: 'boss', points: 42, target: 130, why: 'Marshal Marzipan still guards the cake, though the party was a week ago. Put its candles out with sugar from the catapult.', starts: [[0, F + 40, 60, 0]], boss: { kind: 'marzipan', wait: { at: [CAKE.x, F + TOP, CAKE.z], ry: Math.PI, r: 18, h: 74 } } },
    ],
    toys: [[515, 18, -655], [-515, 18, 120], [510, 18, 440]].map(([x, y, z]) => [x, F + y, z]),
};
