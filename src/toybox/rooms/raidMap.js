/**
 * The raid under the World Tree as data (see toybox/places.js for the fields). What it looks like is in raidLook.js.
 *
 * Every y is measured from the valley floor. One long valley climbs from the south (+z) to the World Tree in the north (-z), and in it lie
 * three countries, each as large as another place's whole map, with a narrow pass between each two:
 *   tin     an autumn plain, and on its mound the block fortress of the tin soldiers: a ring of wall, four gates, a keep
 *   drums   a gorge that runs round a table of rock; the monkeys live on the table and on the rims, rope bridges in between
 *   grove   green ground between the roots of the tree, some of them thick as houses
 *   CAMPS    { id, at: [x, z], r: radius of its court, top: its height, gate: how far from the middle its gates stand, roads: how the attackers come,
 *            each a path [x, z] from a door in the air to a gate, where they stand and strike; horn: [x, y, z] that calls the camp to arms }
 *   VALLEY, PASSES   its half length and width; what stands in the two passes
 *   MARCH    the ways the defenders take from camp to camp
 *   ground(x, z)    how high the ground is there · footing(x, z)  the same for who walks: the bridges count
 *   BRIDGES  { a, b: [x, z], y: height of its ends, w: half its width, sag }
 *   GATES[i]  the gates of camp i its attackers come to: { x, z, a, on(off, out) → a point `off` units beside it and `out` before it }
 *   RIFTS    where the captains and their lord step out of the air: { at, a: which way he looks, size, stand: where he goes to fight }
 *   TIN, DRUMS, GROVE   what stands in the camps and has a part to play: masts, bells, fires, the dew pond, the roots, the three horns
 *   TREE     the trunk: { at, r, foot, high: where the light is that they all want, top: of the crown, wide: its radius }
 *   rootAt(root, u)     a point of a root at u, 0 … 1 from the trunk out: [x, y of its middle, z, radius]
 */
import { groundLevel } from '../../config.js';
import { noise } from '../../core/noise.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel, TAU = Math.PI * 2;
const box = (id, x, y, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true });
const cyl = (id, x, y, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true });
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const bump = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));

export const VALLEY = Object.freeze({ x: 1000, z: 3150 });
/** The passes: the first between two piles of old books with a third across, the second under a root of the tree. `half`: half of what is free, `high`: under the lintel. */
export const PASSES = Object.freeze([{ z: 1160, half: 200, high: 196 }, { z: -1080, half: 210, high: 390 }]);
const polar = ([x, z], a, r) => [x + Math.sin(a) * r, z + Math.cos(a) * r];
export const MESA_AT = Object.freeze([60, 0]);
const TINS = [-60, 2080], MESA = MESA_AT, ROOTED = [0, -2060];
/** Where a camp's gates are, as angles from its middle (0: +z, growing to +x); the last is its back door. */
const DOORS = { tin: [0.14, -1.45, 1.75, 3], drums: [-0.35, -1.5, 1.35, 2.95], grove: [0, -1.25, 1.25, Math.PI] };
export const CAMPS = Object.freeze([
    { id: 'tin', at: TINS, r: 300, top: 36, gate: 282, roads: [
        [[150, 2800], [230, 2680], [110, 2560], [16, 2460], polar(TINS, 0.14, 300)], [[-740, 2230], [-650, 2330], [-520, 2310], [-430, 2190], polar(TINS, -1.45, 300)], [[720, 2010], [610, 1920], [480, 1930], [350, 2000], polar(TINS, 1.75, 300)],
    ], horn: [-170, 150, 2470] },
    { id: 'drums', at: MESA, r: 200, top: 132, gate: 186, roads: [
        [[-330, 720], [-240, 640], [-250, 520], [-130, 440], polar(MESA, -0.35, 352), polar(MESA, -0.35, 206)], [[-720, 150], [-630, 60], [-500, 90], polar(MESA, -1.5, 352), polar(MESA, -1.5, 206)], [[790, -90], [690, 10], [560, -10], polar(MESA, 1.35, 352), polar(MESA, 1.35, 206)],
    ], horn: [-180, 240, 430] },
    { id: 'grove', at: ROOTED, r: 240, top: 214, gate: 236, roads: [
        [[80, -1370], [-20, -1480], [60, -1600], [0, -1740], polar(ROOTED, 0, 250)], [[-700, -1790], [-600, -1870], [-480, -1840], [-360, -1930], polar(ROOTED, -1.25, 250)], [[700, -1830], [600, -1750], [480, -1810], [360, -1920], polar(ROOTED, 1.25, 250)],
    ], horn: [70, 316, -1760] },
]);
const [A, B, C] = CAMPS;
export const doorsOf = camp => DOORS[camp.id].map(a => ({ a, at: polar(camp.at, a, camp.gate) }));
export const MARCH = Object.freeze([
    [polar(TINS, 3, 250), polar(TINS, 3, 340), [-30, 1560], [60, 1330], [0, 1160], [-60, 980], [-180, 760], [-200, 560], polar(MESA, -0.35, 352), polar(MESA, -0.35, 160)],
    [polar(MESA, 2.95, 160), polar(MESA, 2.95, 352), [130, -560], [60, -800], [0, -1080], [50, -1300], [40, -1600], [0, -1740], polar(ROOTED, 0, 200)],
]);
/** The gorge: a ring round the table of rock, and two arms that leave it. */
const GORGE = Object.freeze({ ring: [205, 330], arms: [[polar(MESA, 0.5, 270), [270, 420], [350, 620], [250, 860]], [polar(MESA, -2.5, 270), [-180, -420], [-290, -620], [-210, -880]]], half: 58, wall: 46, foot: 8 });
export const BRIDGES = Object.freeze(DOORS.drums.map(a => ({ a: polar(MESA, a, 196), b: polar(MESA, a, 352), y: [132, 112], w: 23, sag: 10 })));

export function toLine(lines, x, z) {
    let best = Infinity;
    for (const line of lines) for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], ux = bx - ax, uz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); best = Math.min(best, (x - ax - ux * k) ** 2 + (z - az - uz * k) ** 2); }
    return Math.sqrt(best);
}
export const ROADS = Object.freeze([...CAMPS.flatMap(c => c.roads), ...MARCH]);
/** How deep in the gorge (x, z) is: 0 on the rim, 1 on its bed. */
export function gorge(x, z) {
    const d = Math.hypot(x - MESA[0], z - MESA[1]); if (d > 980) return 0;
    const [r0, r1] = GORGE.ring, w = GORGE.wall, torn = 26 * (noise(x / 60 + 3, z / 60 + 8) - 0.5), round = Math.min(smooth((d - r0 + 4) / 34), smooth((r1 - d + torn) / w)), arm = d > r1 - 90 ? smooth((GORGE.half + w - toLine(GORGE.arms, x, z) + torn) / w) * smooth((980 - d) / 260) : 0;
    return d < r0 ? 0 : Math.max(round, arm);
}
function shape(x, z) {
    const half = 800 - 470 * bump(z, PASSES[0].z, 210) - 500 * bump(z, PASSES[1].z, 210), out = Math.abs(x) - half;
    let y = 110 * smooth((1500 - z) / 560) + 90 * smooth((-880 - z) / 480);
    const d = CAMPS.map(({ at, r }) => Math.hypot(x - at[0], z - at[1]) - r), near = Math.min(d[0] / 120, d[1] / 160, d[2] / 260), wild = smooth(near) * (0.35 + 0.65 * smooth((toLine(ROADS, x, z) - 30) / 70));
    y += wild * (34 * (noise(x / 210 + 5, z / 210 + 50) - 0.4) + 9 * noise(x / 60 + 9, z / 60));
    if (out > 0) y += (300 + 190 * noise(x / 240 + 40, z / 240 + 60)) * smooth(out / 430) * (0.75 + 0.5 * noise(x / 90 + 70, z / 90 + 60));
    y += (A.top - y) * smooth(1 - d[0] / 110);
    y += (C.top - y) * smooth(1 - d[2] / 130);
    if (d[1] <= 6) return B.top; // the table of rock
    y += (112 - y) * smooth(1 - (d[1] - 130) / 60) * (d[1] < 190 ? 1 : 0);
    const deep = gorge(x, z); return deep ? y + (GORGE.foot - y) * deep : Math.max(0, y);
}
/** The shape is worked out once for every 10 units, when it is first asked for, and read off between those points. */
const CELL = 10, COLS = 233, LINES = 653, heights = new Float32Array(COLS * LINES).fill(NaN);
const node = (i, j) => { i = Math.max(0, Math.min(COLS - 1, i)); j = Math.max(0, Math.min(LINES - 1, j)); const n = j * COLS + i; return Number.isNaN(heights[n]) ? (heights[n] = shape(i * CELL - 1160, j * CELL - 3260)) : heights[n]; };
export function ground(x, z) {
    const u = (x + 1160) / CELL, v = (z + 3260) / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (node(i, j) * (1 - a) + node(i + 1, j) * a) * (1 - b) + (node(i, j + 1) * (1 - a) + node(i + 1, j + 1) * a) * b;
}
export function footing(x, z) {
    if (Math.abs(x - MESA[0]) < 400 && Math.abs(z - MESA[1]) < 400) for (const { a, b, y, w, sag } of BRIDGES) { const ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz), k = ((x - a[0]) * ux + (z - a[1]) * uz) / (l * l), off = Math.abs((x - a[0]) * uz - (z - a[1]) * ux) / l; if (k > 0 && k < 1 && off < w + 6) return y[0] + (y[1] - y[0]) * k - sag * 4 * k * (1 - k); }
    return ground(x, z);
}

export const TREE = Object.freeze({ at: [0, -2560], r: 135, foot: 226, high: 1010, top: 1700, wide: 860 });
/** The roots: { a: angle from the trunk, l: length, w: how thick at the trunk, up: how high it arches, bend }. The two first hold the grove in their arms. */
export const ROOTS = Object.freeze([[0.66, 640, 46, 70, 60], [-0.66, 640, 46, 70, -60], [1.12, 560, 40, 90, -50], [-1.12, 560, 40, 90, 50], [1.62, 520, 38, 60, 40], [-1.62, 520, 38, 60, -40], [0.28, 250, 26, 26, 20], [-0.28, 250, 26, 26, -20], [2.2, 380, 40, 40, 30], [-2.2, 380, 40, 40, -30], [2.9, 330, 40, 30, 20]].map(([a, l, w, up, bend]) => ({ a, l, w, up, bend })));
export function rootAt({ a, l, w, up, bend }, u) {
    const d = TREE.r * 0.72 + (l - TREE.r * 0.72) * u, s = Math.sin(a), c = Math.cos(a), b = bend * Math.sin(u * Math.PI * 1.3), x = TREE.at[0] + s * d + c * b, z = TREE.at[1] + c * d - s * b, r = w * (1 - 0.72 * u);
    return [x, ground(x, z) + r * 0.35 + 150 * (1 - u) ** 6 + up * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2 - (u > 0.94 ? (u - 0.94) * 300 : 0), z, r];
}
const ON = (i, u) => { const [x, y, z, r] = rootAt(ROOTS[i], u); return [x, z, y + r]; };
export const TIN = Object.freeze({ keep: { at: [-60, 2030], w: 104, h: 150 }, mast: [-60, 2030], mastHigh: 268, fire: [-190, 2200], bell: [90, 2210], bellHigh: 96, wall: { r: 282, h: 58 } });
export const DRUMS = Object.freeze({ tower: [60, -20], towerHigh: 92, totem: [170, 60], ring: 128, drummers: [-0.35, 0.45, -1.1, 1.35, 2.2, -2.1] });
export const GROVE = Object.freeze({
    pond: [0, -2080], roots: [ON(0, 0.55), ON(1, 0.55), ON(0, 0.84), ON(1, 0.84), ON(2, 0.62), ON(3, 0.62), ON(6, 0.8)],
    horns: [{ at: [-300, -2010], kind: 'bugle' }, { at: [300, -2010], kind: 'drum' }, { at: [0, -1880], kind: 'dew' }], mushrooms: [[-150, -2010, 34, 84], [-196, -2110, 26, 62], [160, -2000, 30, 74], [190, -2130, 24, 58], [-90, -1930, 22, 54], [110, -1910, 20, 48], [-430, -2060, 40, 100], [470, -2080, 36, 90]],
});
export const TOWERS = Object.freeze(CAMPS.slice(0, 2).flatMap(c => doorsOf(c).flatMap(({ a }) => [-1, 1].map(s => { const [x, z] = polar(c.at, a + s * (c.id === 'tin' ? 0.17 : 0.2), c.gate); return { x, z, y: c.top, camp: c.id, h: c.id === 'tin' ? 112 : 78, r: c.id === 'tin' ? 26 : 17 }; }))));
const gateAt = (camp, a) => { const [x, z] = polar(camp.at, a, camp.gate); return { x, z, a, on: (off, out) => { const px = x + Math.cos(a) * off + Math.sin(a) * out, pz = z - Math.sin(a) * off + Math.cos(a) * out; return [px, F + footing(px, pz), pz]; } }; };
export const GATES = Object.freeze(CAMPS.map(c => DOORS[c.id].slice(0, 3).map(a => gateAt(c, a))));
export const RIFTS = Object.freeze([{ at: [90, 2740], size: 150, stand: [10, 2530] }, { at: [-350, 690], size: 150, stand: [-160, 452] }, { at: [0, -2352], size: 215, stand: [0, -2210] }].map(o => ({ ...o, a: Math.atan2(o.stand[0] - o.at[0], o.stand[1] - o.at[1]) })));
/** The curtain wall between two gates of the fortress, as blocks: { x, z, a }. */
export const WALL = Object.freeze(Array.from({ length: 72 }, (_, k) => (k + 0.5) / 72 * TAU).filter(a => DOORS.tin.every(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) > 0.2)).map(a => { const [x, z] = polar(TINS, a, TIN.wall.r); return { x, z, a }; }));

/** The root that spans the second pass: [x, y, z, radius] from one side to the other. */
export const archOf = ({ z, half, high }) => Array.from({ length: 21 }, (_, k) => { const u = k / 10 - 1; return [u * (half + 110), 130 + (high + 40) * (1 - u ** 4) ** 0.6 + 24 * Math.sin(u * 5), z + 60 * Math.sin(u * 2.2), 40 + 16 * u * u]; });

export const RAID_MAP = {
    arena: {
        id: 'toybox-raid', room: { min: [-1100, F - 40, -VALLEY.z], max: [1100, F + 1800, VALLEY.z] }, floor: F, ceiling: F + 1800, flags: [], edge: { x: 860, z: 2960, top: F + 1250 },
        solids: [
            cyl('tree', TREE.at[0], TREE.foot - 60, TREE.at[1], TREE.r, TREE.top - TREE.foot), ...[[1, 0.9], [1.35, 0.5]].map(([k, h], i) => cyl(`tree.foot.${i}`, TREE.at[0], TREE.foot - 60, TREE.at[1], TREE.r * k + 14, 60 + 90 * h)),
            ...ROOTS.flatMap((o, i) => Array.from({ length: 12 }, (_, k) => { const [x, y, z, r] = rootAt(o, 0.12 + 0.8 * k / 11); return { k: 'sph', id: `root.${i}`, c: [x, F + y, z], r, m: HARD, hidden: true }; })),
            ...WALL.map(({ x, z, a }) => ({ k: 'ybox', id: 'wall', c: [x, F + A.top + TIN.wall.h / 2, z], half: [13, TIN.wall.h / 2, 11], yaw: a, m: HARD, hidden: true })),
            box('keep', TIN.keep.at[0], A.top, TIN.keep.at[1], TIN.keep.w, TIN.keep.h, TIN.keep.w), cyl('mast', TIN.mast[0], A.top, TIN.mast[1], 6, TIN.mastHigh), cyl('bell', TIN.bell[0], A.top, TIN.bell[1], 16, TIN.bellHigh - 20),
            ...TOWERS.map(({ x, z, y, camp, h, r }, i) => cyl(`${camp}.tower.${i}`, x, y - 8, z, r, h + 8)),
            ...BRIDGES.flatMap(({ a, b, w }, i) => Array.from({ length: 6 }, (_, k) => { const u = (k + 0.5) / 6, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return { k: 'ybox', id: `bridge.${i}`, c: [x, F + footing(x, z) - 4, z], half: [w, 4.5, Math.hypot(b[0] - a[0], b[1] - a[1]) / 12 + 1], yaw, m: HARD, hidden: true }; })),
            cyl('drum.tower', DRUMS.tower[0], B.top, DRUMS.tower[1], 36, DRUMS.towerHigh), cyl('totem', DRUMS.totem[0], B.top, DRUMS.totem[1], 13, 90),
            ...[-1, 1].map(s => box(`books.${s}`, s * (PASSES[0].half + 75), 60, PASSES[0].z, 150, PASSES[0].high + 30, 210)), box('books.top', 0, PASSES[0].high + 92, PASSES[0].z, 2 * PASSES[0].half + 190, 56, 190),
            ...archOf(PASSES[1]).map(([x, y, z, r], i) => ({ k: 'sph', id: `arch.${i}`, c: [x, F + y, z], r, m: HARD, hidden: true })),
            ...GROVE.mushrooms.map(([x, z, r, h], i) => cyl(`mushroom.${i}`, x, ground(x, z), z, r * 0.8, h)),
        ].map((o, i, all) => (all.some(q => q !== o && q.id === o.id) ? { ...o, id: `${o.id}.${i}` } : o)), // (a root is many balls)
    },
    // The last of the evening: gold low in the south-west, a blue night coming down on the valley, and the tree that shines by itself
    sky: { dome: true, fogDensity: 0.00036, horizon: 0x66789a, background: 0x66789a, light: { fogDensity: 0.00036, zenith: 0x141c3e, horizon: 0xd9a27c, haze: 0x5a6a8a, mountain: 0x2c3a56, cloud: 0x6a6684, clouds: 0.75, stars: 0.7, disc: 0xffe0b0, glow: 0xff9a5a, discSize: 0.9986, ambient: 0.24, hemi: [0x9fb6e0, 0x3f5a4a, 0.8], sun: [0xffbe80, 1.1], sunDir: [-0.6, 0.4, 0.62] } },
    starts: [[-330, 290, 2820, Math.PI - 0.12], [-520, 300, 1800, 1.0], [420, 300, 2400, -2.2]].map(([x, y, z, a]) => [x, F + y, z, a]),
    raid: true, // nine short stages instead of two to four: tests/toybox.mjs
    caps: { soft: 900, last: 1140 },
    stages: [
        { kind: 'bears', camp: 0, horn: true, points: 10, target: 65, why: 'Moth-eaten toys want the light of the World Tree. The first camp, of tin soldiers, is in their way: wake it with the bugle, and keep the teddies off its gate.' },
        { kind: 'moths', camp: 0, points: 10, target: 50, why: 'A camp without its banner runs away, and clothes moths have smelt the wool. Shoot them before they eat the banner on the mast.' },
        { from: [
            { id: 'frost', kind: 'captain', camp: 0, points: 12, target: 85, step: 'Thaw Frostislav', why: 'He was forgotten at the bottom of the freezer, and he forgives nobody. First shoot off the three frozen lollies that protect him.', captain: { kind: 'frost' } },
            { id: 'nightcap', kind: 'captain', camp: 0, points: 12, target: 85, step: 'Wake Baron Nightcap', why: 'When the Baron sings, a whole camp falls asleep, and some never wake up. Shoot him while he sings, to break the lullaby off.', captain: { kind: 'nightcap' } },
        ] },
        { kind: 'spiders', camp: 1, horn: true, points: 10, target: 85, way: 22, why: 'The soldiers who are left march on with you. Wind-up monkeys hold the second camp: call them with the drum, and keep the yarn spiders off them.' },
        { kind: 'giants', camp: 1, points: 10, target: 75, why: 'A giant comes up the road, three bears sewn together out of thirty. Shoot him down before he leans on the gate.' },
        { from: [
            { id: 'rogal', kind: 'captain', camp: 1, points: 12, target: 75, step: 'Throw the Rocking Khan', why: 'The rocking horse has been ridden enough, and now he rides others down. Shoot the rockers from under him.', captain: { kind: 'rogal' } },
            { id: 'stove', kind: 'captain', camp: 1, points: 12, target: 75, step: 'Burst Cinderbelly', why: 'The iron stove from the nursery remembers every toy he was fed. Shoot the dampers off his pipes, and he will have to open his door.', captain: { kind: 'stove' } },
        ] },
        { kind: 'coals', camp: 2, horn: true, points: 10, target: 105, way: 22, why: 'The last camp stands on the roots of the tree, and they will try to burn them. Wake the gnomes with the dew bell, and put the fires out with dew.' },
        { kind: 'wyrms', camp: 2, points: 10, target: 50, why: 'Dragons bent out of coat hangers carry the fireflies off in jars. Shoot the jars off them: each firefly you free will help you at the end.' },
        { kind: 'boss', camp: 2, points: 16, target: 120, why: 'He has sent all the others first, and now he comes himself: a moth, and there is one light left in the world. Shoot the lanterns that give him strength.', boss: { kind: 'archimoth' } },
    ],
    fightFrom: 190,
    toys: [[620, 90, 2620], [330, 60, 560], [0, 330, -2860]].map(([x, y, z]) => [x, F + y, z]),
};
/** Where the player comes back to at each camp. */
export const STARTS = [[[-330, 290, 2820, Math.PI - 0.12], [-560, 260, 1780, 0.9], [420, 260, 2420, -2.2]], [[60, 330, 620, Math.PI], [-560, 330, -260, 1.2], [560, 330, 330, -2.1]], [[0, 420, -1420, Math.PI], [-520, 400, -1720, 2.3], [520, 400, -1720, -2.3]]].map(list => list.map(([x, y, z, a]) => [x, F + y, z, a]));
