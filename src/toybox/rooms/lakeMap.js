/**
 * The lake at grandpa's jetty as data (see toybox/places.js for the fields). What the solids look like is in lakeLook.js.
 *
 * Every y is measured from the bed of the lake; the water stands at LAKE.water. The jetty comes from the bank at -z; the rod
 * leans out from its end, over the deepest part. Three stages in three craft: under the water, on it and over it.
 *   LAKE   `parts` of the toy seaplane that lie on the bed, `net` where they are handed over, `slip` where the seaplane stands,
 *          `raft` its raft in the water, `buoys` the way out, `rod` { foot, tip, bell }, `crayfish`, `paper` the fleet's moorings
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel, WATER = 330;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const ball = (id, x, y, z, r, more) => ({ k: 'sph', id, c: [x, F + y, z], r, m: HARD, hidden: true, ...more });

export const LAKE = Object.freeze({
    water: WATER, deck: 384,
    parts: [[-505, 34, 190], [520, 42, 95], [-60, 30, 520]], net: [0, 250, -300], slip: [0, 392, -455], raft: [175, -330],
    buoys: [[330, 20], [500, 270], [110, 500], [-360, 400], [-500, 0]], rod: { foot: [66, 384, -420], tip: [40, 640, -170], bell: [40, 660, -190] },
    crayfish: [[-400, 285], [410, 190], [60, 420]], paper: [[560, 60], [330, 480], [-100, 560], [-120, 260], [-560, 200], [-300, -100]],
    posts: [-400, -580, -760], rocks: [[-300, 60, 70, 86], [250, 190, 92, 100], [-160, 640, 104, 96], [610, -160, 80, 92]], islets: [[-650, 460, 118], [640, 470, 104]],
    rowboat: [-370, -470], boot: [-560, 165], tyre: [520, 95], barrel: [-60, 545], can: [260, 470], bottle: [-260, -210], log: [300, -120],
});
const [rbx, rbz] = LAKE.rowboat;

export const LAKE_MAP = {
    arena: {
        id: 'toybox-lake', room: { min: [-1010, F, -960], max: [1010, F + 1100, 960] }, floor: F, ceiling: F + 1100, flags: [], edge: { x: 800, z: 740, top: F + 800 },
        solids: [
            box('deck', 0, 370, -650, 220, 16, 560), ...LAKE.posts.flatMap((z, i) => [-1, 1].map(s => cyl(`post.${i}.${s}`, s * 92, 0, z, 17, 372))),
            box('rowboat', rbx, 304, rbz, 118, 62, 250), ...LAKE.rocks.map(([x, z, r, h], i) => ball(`rock.${i}`, x, h - r, z, r)), ...LAKE.islets.map(([x, z, r], i) => ball(`islet.${i}`, x, WATER - r * 0.62, z, r)), ...LAKE.islets.map(([x, z, r], i) => cyl(`islet.foot.${i}`, x, 0, z, r * 0.95, WATER - r * 0.6)),
            cyl('tyre', LAKE.tyre[0], 0, LAKE.tyre[1], 62, 22), box('barrel', LAKE.barrel[0], 0, LAKE.barrel[1] + 75, 96, 96, 110), box('boot', LAKE.boot[0] - 30, 0, LAKE.boot[1] - 60, 110, 74, 74, { m: SOFT }), cyl('can', LAKE.can[0], 0, LAKE.can[1], 34, 88),
            { k: 'ybox', id: 'log', c: [LAKE.log[0], F + 26, LAKE.log[1]], half: [170, 26, 27], yaw: 0.5, m: HARD, hidden: true }, cyl('stand', LAKE.rod.foot[0], 386, LAKE.rod.foot[2], 9, 60),
        ],
    },
    sky: { dome: true, fogDensity: 0.00026, horizon: 0xcfe3e6, background: 0xcfe3e6, light: { fogDensity: 0.00026, zenith: 0x4f93c4, horizon: 0xcfe3e6, haze: 0xe9e2c8, mountain: 0x54786a, cloud: 0xffffff, clouds: 0.55, stars: 0, disc: 0xfff4d0, glow: 0xffd9a0, ambient: 0.3, hemi: [0xdff0f6, 0x5a6f52, 0.75], sun: [0xffedc8, 1.15], sunDir: [0.5, 0.42, -0.5] } },
    starts: [[0, 560, 420, Math.PI], [-560, 560, 100, 1.4], [560, 560, 60, -1.4]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'salvage', vehicle: 'sub', points: 30, target: 100, starts: [[0, 200, -120, 0], [-120, 200, 330, -1.9], [330, 200, 330, 0.4]].map(([x, y, z, a]) => [x, F + y, z, a]), why: 'Grandpa\'s toy seaplane has lost three parts in the lake. Find them with the sonar, and bring them one by one to the landing net under the jetty.' },
        { extra: POOLS.lake },
        { kind: 'tow', vehicle: 'boat', points: 30, target: 55, starts: [[260, WATER, -400, 0.4], [40, WATER, 60, 0], [-380, WATER, 260, 2]].map(([x, y, z, a]) => [x, F + y, z, a]), why: 'The seaplane is whole again, but it needs room to take off. Take the rope of its raft and tow it from buoy to buoy to the open water.' },
        { kind: 'boss', vehicle: null, points: 40, target: 75, why: 'The wobbler on grandpa\'s line has woken up. Under water nothing reaches it, so shoot off its hooks when it leaps.', boss: { kind: 'wobbler' } },
    ],
    fightFrom: 430,
    toys: [[300, 24, -30], [LAKE.rowboat[0] + 92, 338, LAKE.rowboat[1] + 10], [0, 440, -800]].map(([x, y, z]) => [x, F + y, z]),
};
