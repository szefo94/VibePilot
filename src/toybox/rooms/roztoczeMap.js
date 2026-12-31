/**
 * Harvest in Roztocze as data (see toybox/places.js for the fields): rounded hills of loess near Tomaszów Lubelski at the end of July, a wheat
 * field over two of them, and three kurgans in it that nobody has ever ploughed. Pure numbers; what it looks like is in roztoczeLook.js.
 * A tractor is 70 long, about 20 units to the metre.
 *
 *   south, z < −480       the yard, flat: the barn, the cottage, the machines that are not in use (PARKED)
 *   ROAD                  the field road from the yard through the valley between the hills to the woods; the wagon never leaves it
 *   WHEAT                 on both sides of it, over the hills
 *   KURGANS               grassy burial mounds, older than any field: nobody drives over them
 *   north                 the wooden church on its hill, the beech woods, and in the east a gorge in the loess (GORGE)
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 *   height(x, z)          how high the ground is there, 0 in the yard; it goes on beyond the fence
 *   roadAt(s)             a point of the road, s from the yard: { x, z, a }, a: the way it goes there · onRoad(x, z) → { s, d }: the nearest point of it, and how far off
 *   newWheat()            the field as cells (fieldGrid.js)
 *   rows(grid)            the straw as a combine would have left it that has mown the field in straight lanes: [{ x, z, a }]
 */
import { groundLevel } from '../../config.js';
import { noise } from '../../core/noise.js';
import { HARD } from '../../sim/solids.js';
import { createGrid } from './fieldGrid.js';

const F = groundLevel, soft = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });

export const LAND = Object.freeze({ x: 820, z: 860, h: 900 }), CELL = 20;
export const HILLS = Object.freeze([spot(-390, 60, { up: 80, wide: 210 }), spot(410, 40, { up: 72, wide: 205 }), spot(-430, 690, { up: 88, wide: 190 }), spot(180, 760, { up: 70, wide: 230 })]);
/** `r`: nobody gets nearer; `up`: how high it is above the hill it stands on. */
export const KURGANS = Object.freeze([spot(-330, 128, { r: 46, up: 64 }), spot(252, -72, { r: 36, up: 48 }), spot(404, 112, { r: 40, up: 54 })]);
export const WHEAT = Object.freeze({ x0: -480, z0: -240, nx: 48, nz: 24 });

// --- The road ------------------------------------------------------------------------------------------------------------------------
const TURNS = [[20, -760], [20, -620], [26, -480], [-16, -340], [-40, -190], [22, -20], [44, 130], [-6, 280], [-34, 410], [10, 540], [20, 640]];
const TRACK = [], bend = (a, b, c, d, k) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
for (let i = 1, s = 0; i < TURNS.length - 2; i++) for (let n = 0; n < 24; n++) {
    const p = [0, 1].map(q => bend(TURNS[i - 1][q], TURNS[i][q], TURNS[i + 1][q], TURNS[i + 2][q], n / 24)), last = TRACK.at(-1); if (last) s += Math.hypot(p[0] - last.x, p[1] - last.z);
    TRACK.push({ x: p[0], z: p[1], s });
}
export const ROAD = Object.freeze({ long: TRACK.at(-1).s, half: 34, home: 40, points: TRACK });
export function roadAt(s) {
    const at = Math.max(0, Math.min(ROAD.long, s)); let i = 1; while (i < TRACK.length - 1 && TRACK[i].s < at) i++;
    const a = TRACK[i - 1], b = TRACK[i], k = (at - a.s) / (b.s - a.s); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, a: Math.atan2(b.x - a.x, b.z - a.z) };
}
export function onRoad(x, z) {
    let best = { s: 0, d: Infinity };
    for (let i = 1; i < TRACK.length; i++) { const a = TRACK[i - 1], b = TRACK[i], dx = b.x - a.x, dz = b.z - a.z, l = b.s - a.s, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (l * l))), d = Math.hypot(x - a.x - dx * k, z - a.z - dz * k); if (d < best.d) best = { s: a.s + l * k, d }; }
    return best;
}

// --- The ground ----------------------------------------------------------------------------------------------------------------------
/** The gorge: its two walls run beside the line from `a` to `b`, `off` from it. */
export const GORGE = Object.freeze({ a: [600, 330], b: [690, 650], off: 66, up: 54 });
const [GX, GZ] = [GORGE.b[0] - GORGE.a[0], GORGE.b[1] - GORGE.a[1]], GL = Math.hypot(GX, GZ);
function gorge(x, z) {
    const u = ((x - GORGE.a[0]) * GX + (z - GORGE.a[1]) * GZ) / GL, v = Math.abs((x - GORGE.a[0]) * GZ - (z - GORGE.a[1]) * GX) / GL; if (u < -60 || u > GL + 60 || v > 130) return 0;
    return GORGE.up * soft(-60, 20, u) * (1 - soft(GL - 20, GL + 60, u)) * soft(28, 50, v) * (1 - soft(GORGE.off + 10, 130, v));
}
/** The bare hills, without what people have heaped up on them. */
export function hillAt(x, z) {
    let y = 0; for (const o of HILLS) y += o.up * Math.exp(-((x - o.x) ** 2 + (z - o.z) ** 2) / (2 * o.wide * o.wide));
    y += 7 * noise(x / 170 + 3, z / 170 + 8); y *= soft(-500, -230, z);
    const out = Math.max(Math.abs(x) - LAND.x, Math.abs(z) - LAND.z, 0); if (out > 0) y += Math.min(1, out / 1500) * (40 + 330 * noise(x / 760 + 11, z / 760 + 5));
    return y;
}
export function height(x, z) {
    let y = hillAt(x, z); for (const k of KURGANS) { const d = Math.hypot(x - k.x, z - k.z) / (k.r * 1.22); if (d < 1) y += k.up * (1 - d * d) ** 1.6; }
    return y + gorge(x, z);
}

// --- What stands on it ----------------------------------------------------------------------------------------------------------------
export const BARN = spot(-330, -690, { w: 250, d: 140, h: 150 }), HOUSE = spot(330, -720, { w: 210, d: 120, h: 110 });
/** The wooden church (cerkiew) on the northern hill, with three domes. */
export const CHURCH = spot(-420, 640, { w: 90, d: 190, h: 210 });
/** Stone crosses by the masters of Brusno: by the road, and where the woods begin. */
export const CROSSES = Object.freeze([spot(330, -400), spot(-240, 392), spot(-560, 420)]);
export const TREES = Object.freeze([[-700, -420, 0.62], [-730, -160, 0.55], [-690, 330, 0.6], [-610, 560, 0.55], [-230, 800, 0.5], [160, 470, 0.55], [330, 560, 0.62], [470, 450, 0.5], [700, -330, 0.6], [730, -60, 0.52], [690, 170, 0.5], [-640, -760, 0.55], [600, -640, 0.6], [80, 720, 0.6], [-160, 730, 0.62], [380, 740, 0.6]].map(([x, z, s]) => spot(x, z, { s })));
/** Where the loading machines stand, one beside the other, when nobody sits in them: [x, z, heading]. */
export const PARKED = Object.freeze({ tractor: [112, -478, 0], cyclops: [214, -484, 0], combine: [-470, -500, 1.2] });

const tall = (x, z, h) => F + height(x, z) + h;
const box = (id, o, h) => ({ k: 'box', id, min: [o.x - o.w / 2, F, o.z - o.d / 2], max: [o.x + o.w / 2, tall(o.x, o.z, h), o.z + o.d / 2], m: HARD, hidden: true });
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: tall(x, z, h), m: HARD, hidden: true });
const walls = [-1, 1].flatMap(s => Array.from({ length: 8 }, (_, i) => { const u = 14 + i * (GL - 28) / 7; return cyl(`gorge.${s < 0 ? 'w' : 'e'}${i}`, GORGE.a[0] + GX * u / GL + s * GZ / GL * GORGE.off, GORGE.a[1] + GZ * u / GL - s * GX / GL * GORGE.off, 26, 30); }));

export const newWheat = () => createGrid(WHEAT, CELL, (x, z) => onRoad(x, z).d > ROAD.half + 14 && KURGANS.every(k => Math.hypot(x - k.x, z - k.z) > k.r + 12));
/** How far apart the pieces of straw lie that the combine leaves behind. */
export const EVERY = 17;
export function rows(grid, wide = 84) {
    const out = [], n = Math.round(WHEAT.nz * CELL / wide); for (let k = 0; k < n; k++) { const z = WHEAT.z0 + (k + 0.5) * WHEAT.nz * CELL / n; for (let x = WHEAT.x0 + 8; x < WHEAT.x0 + WHEAT.nx * CELL; x += EVERY) { const i = grid.at(x, z); if (i >= 0 && grid.state[i] !== 2) out.push({ x, z, a: Math.PI / 2 }); } }
    return out;
}

const up = list => list.map(([x, y, z, a]) => [x, F + height(x, z) + y, z, a]);
export const ROZTOCZE_MAP = {
    vehicle: 'combine', caps: { soft: 480, last: 720 },
    arena: {
        id: 'toybox-roztocze', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [box('barn', BARN, BARN.h), box('house', HOUSE, HOUSE.h), box('church', CHURCH, CHURCH.h), ...CROSSES.map((o, i) => cyl(`cross.${i}`, o.x, o.z, 13, 70)), ...TREES.map((o, i) => cyl(`tree.${i}`, o.x, o.z, 30 * o.s, 220 * o.s)), ...walls],
    },
    sky: { dome: true, fogDensity: 0.00026, horizon: 0xf3dcb4, background: 0xf3dcb4, light: { fogDensity: 0.00026, zenith: 0x4f93cf, horizon: 0xf6dfb4, haze: 0xdcc090, mountain: 0x8f9a72, cloud: 0xfff4e4, clouds: 0.5, stars: 0, disc: 0xffffff, glow: 0xffd890, discSize: 0.999, ambient: 0.24, hemi: [0xf4f4ff, 0x8f8250, 0.52], sun: [0xffeec8, 0.96], sunDir: [-0.55, 0.62, -0.42] } },
    starts: up([[-130, 40, -400, 0]]),
    stages: [
        { kind: 'mow', points: 36, target: 160, why: 'The wheat on the hills is ripe, and a storm is on its way. Mow the field with the combine. When its tank is full, call the wagon with [fire] and empty the tank into it.', starts: up([[-130, 40, -400, 0], [560, 40, -330, -0.6]]) },
        { kind: 'press', points: 32, target: 100, vehicle: 'tractor', why: 'The combine has left straw behind, just where you drove it. Hitch the press to the tractor, drive along the rows, and press the straw into bales. With [missile] you choose: small square ones or big round ones.', starts: up([[-130, 40, -380, 0]]) },
        { kind: 'load', points: 32, target: 110, vehicle: 'tractor', rides: ['cyclops'], why: 'The bales have to be on the wagon before the rain comes. Take the tractor with its fork, or honk with [fire] beside the Cyclops, the loader with the long arm, to change over to it.', starts: up([[...PARKED.tractor.slice(0, 1), 40, ...PARKED.tractor.slice(1)]]) },
    ],
    toys: up([[-740, 18, -790, 0], [645, 18, 490, 0], [-700, 18, 760, 0]]).map(([x, y, z]) => [x, y, z]),
};
