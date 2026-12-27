/**
 * The dig behind the shed as data (see toybox/places.js for the fields): a corner of the garden where a dig-out-a-dinosaur kit has lain all
 * summer. What the solids look like is in fossilLook.js; the excavator is 60 long.
 *
 *   middle        the lump of plaster (BLOCK) with the Gypsosaur in it: his head looks south, his tail north. Round it a gutter (MOAT) with
 *                 two sills, so that water gets round to five of the eight SLABS, and to the other three only if one digs the sills away
 *   north-west    the tipped rain barrel (BARREL) and its puddle (BASIN); between it and the plaster LINE, staked out with string: two humps on it
 *   round about   three funnels in the sand (PITS), an ant lion with a bone in each
 *   north         the shed; west and east the fence. A tree in the south-west, with a ladder
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 *   The earth is a field of heights (sim/snow.js): it is BASE thick where nobody has dug, and height BASE is the ground, y = groundLevel.
 *   newEarth()    the garden before anybody has dug in it · newWater(earth)   the barrel's water, which never stands higher than LEVEL
 *   onLine(s)     a point of LINE, s from the middle of the puddle: { x, z }
 */
import { groundLevel } from '../../config.js';
import { createSnow } from '../../sim/snow.js';
import { HARD } from '../../sim/solids.js';
import { createWater } from '../../sim/water.js';

const F = groundLevel;
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const soft = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }, bell = (v, w) => Math.exp(-((v / w) ** 2));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const LAND = Object.freeze({ x: 600, z: 560, h: 800 }), CELL = 8;
export const BASE = 46, LEVEL = BASE - 6; // the ground; the highest the water stands
export const BLOCK = Object.freeze({ x: 60, z: 60, r: 80 }), MOAT = Object.freeze({ in: 82, out: 116, mid: 99, deep: 17 });
export const BASIN = Object.freeze({ x: -250, z: 250, r: 46 });
const DX = BLOCK.x - BASIN.x, DZ = BLOCK.z - BASIN.z, FAR = Math.hypot(DX, DZ);
export const LINE = Object.freeze({ long: FAR, from: BASIN.r - 4, to: FAR - MOAT.out + 6, dx: DX / FAR, dz: DZ / FAR, heading: Math.atan2(DX, DZ), humps: Object.freeze([118, 196]) });
export const onLine = (s, side = 0) => ({ x: BASIN.x + LINE.dx * s - LINE.dz * side, z: BASIN.z + LINE.dz * s + LINE.dx * side });
export const BARREL = Object.freeze({ x: BASIN.x - LINE.dx * 112, z: BASIN.z - LINE.dz * 112, r: 52, long: 140 });
/** The eight slabs of plaster by the angle they look at, seen from the middle; the first five lie where the water comes round by itself. */
const COMES = Math.atan2(-DX, -DZ);
export const SLABS = Object.freeze([0, 1, -1, 2, -2, 3, -3, 4].map(k => wrap(COMES + k * Math.PI / 4))), SILLS = Object.freeze([2.5, -2.5].map(k => wrap(COMES + k * Math.PI / 4)));
export const PITS = Object.freeze([{ x: -330, z: -170 }, { x: 370, z: -200 }, { x: 330, z: 340 }].map(Object.freeze)), PIT = Object.freeze({ r: 86, deep: 38 });
/** What stands about: a watering can, flower pots, the box of the kit, a gnome, a brick or two, the tree. */
export const CAN = Object.freeze({ x: -490, z: 40, r: 40, h: 96 }), POTS = Object.freeze({ x: 515, z: -430, r: 38, h: 84 }), KIT = Object.freeze({ x: 215, z: -492, w: 150, d: 46, h: 196 }), GNOME = Object.freeze({ x: 535, z: 90, r: 27, h: 104 }), BRICKS = Object.freeze({ x: 60, z: 500, w: 120, d: 52, h: 48 }), TREE = Object.freeze({ x: -545, z: -505, r: 46, h: 500 });

const noise = (x, z) => Math.sin(x * 0.019 + 0.7) * Math.cos(z * 0.023) + 0.5 * Math.sin(x * 0.047 - z * 0.039);
function depth(x, z) {
    let d = BASE + noise(x, z) * 0.9; const qx = x - BASIN.x, qz = z - BASIN.z, along = qx * LINE.dx + qz * LINE.dz, off = Math.abs(qz * LINE.dx - qx * LINE.dz);
    for (const s of LINE.humps) d += 24 * bell(along - s, 17) * (1 - soft(60, 150, off));
    const b = Math.hypot(qx, qz), m = Math.hypot(x - BLOCK.x, z - BLOCK.z); d = Math.min(d, BASE - 18 + 18 * soft(BASIN.r - 14, BASIN.r + 8, b) + (d - BASE));
    if (m < MOAT.out + 14) { // the gutter round the plaster, and its two sills
        const a = Math.atan2(x - BLOCK.x, z - BLOCK.z), sill = Math.max(...SILLS.map(q => 1 - soft(0.13, 0.24, Math.abs(wrap(a - q))))), k = 1 - soft(11, 25, Math.abs(m - MOAT.mid)); d -= MOAT.deep * k * (1 - 0.95 * sill);
    }
    for (const p of PITS) { const q = Math.hypot(x - p.x, z - p.z); if (q < PIT.r + 30) d += q < PIT.r ? -PIT.deep * (1 - q / PIT.r) + 5 * soft(PIT.r - 24, PIT.r, q) : 5 * (1 - soft(PIT.r, PIT.r + 30, q)); }
    return d;
}
const ROUND = [BARREL, CAN, POTS, GNOME, TREE], SQUARE = [KIT, BRICKS];
const shut = (x, z) => Math.hypot(x - BLOCK.x, z - BLOCK.z) < BLOCK.r - 4 || ROUND.some(o => Math.hypot(x - o.x, z - o.z) < o.r - 4) || SQUARE.some(o => Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2);
export const newEarth = () => createSnow({ x0: -LAND.x, z0: -LAND.z, nx: 2 * LAND.x / CELL, nz: 2 * LAND.z / CELL, cell: CELL }, { depth, shut, slope: 1.5 });
export const newWater = earth => { const w = createWater(earth, { x: BASIN.x, z: BASIN.z, r: BASIN.r - 10, level: LEVEL, rate: 0.16 }); for (let i = 0; i < 500; i++) w.step(); return w; };

export const FOSSIL_MAP = {
    vehicle: 'excavator', caps: { soft: 430, last: 650 },
    arena: {
        id: 'toybox-fossil', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [cyl('barrel', BARREL.x, BARREL.z, BARREL.r, 110), cyl('can', CAN.x, CAN.z, CAN.r, CAN.h), cyl('pots', POTS.x, POTS.z, POTS.r, POTS.h), cyl('gnome', GNOME.x, GNOME.z, GNOME.r, GNOME.h), cyl('tree', TREE.x, TREE.z, TREE.r, TREE.h), box('kit', KIT.x, KIT.z, KIT.w, KIT.h, KIT.d), box('bricks', BRICKS.x, BRICKS.z, BRICKS.w, BRICKS.h, BRICKS.d)],
    },
    sky: { dome: true, fogDensity: 0.00022, horizon: 0xf6d9a8, background: 0xf6d9a8, light: { fogDensity: 0.00022, zenith: 0x5a9fd4, horizon: 0xf6d9a8, haze: 0xecc88c, mountain: 0x8fa074, cloud: 0xfff0d8, clouds: 0.4, stars: 0, disc: 0xfff0c0, glow: 0xffc070, discSize: 0.9993, ambient: 0.24, hemi: [0xf6f2ff, 0x94805a, 0.5], sun: [0xffe6c0, 0.98], sunDir: [-0.6, 0.5, -0.5] } },
    starts: [[-20, 40, -430, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'ditch', points: 30, target: 80, why: 'Dig a ditch along the string, from the puddle to the plaster block. Water only runs downhill, so it has to be deep all the way. The plaster will turn soft.' },
        { kind: 'funnels', points: 28, target: 90, why: 'Three ant lions sit on the missing bones. Fill the funnel of each with earth, and he leaves in a huff.' },
        { kind: 'boss', points: 42, target: 150, why: 'The skeleton has been in plaster all summer, and it is alive. Tear off the plaster, and then give it back its three bones.', boss: { kind: 'saur', wait: { at: [BLOCK.x, F, BLOCK.z], ry: Math.PI, r: BLOCK.r, h: 90 } } },
    ],
    toys: [[555, 18, -110], [-540, 18, 470], [190, 18, 515]].map(([x, y, z]) => [x, F + y, z]),
};
