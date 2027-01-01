/**
 * The garden on a summer night as data (see toybox/places.js for the fields). What the solids look like is in gardenLook.js.
 *
 * Every y is measured from the grass. The picnic blanket with the toy farm lies in the middle, the clothes line with the bottles is
 * at -z, the tent at -x, the paddling pool at +x, the apple tree in the corner -x, -z.
 *   GARDEN   `bottles` where they hang (their tunes: `notes`, their colours: gardenModels.js), `cows` on the blanket, `sprinkler` and
 *            its `tap`, `gnomes` of concrete, `pool` [x, z, radius, height of its wall]
 *   its sky is drawn by gardenYard.js: no `dome`
 *   TENT     its middle, half width, height and length
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const ball = (id, x, y, z, r, more) => ({ k: 'sph', id, c: [x, F + y, z], r, m: SOFT, hidden: true, ...more });

export const TENT = Object.freeze({ x: -440, z: 250, half: 130, h: 220, len: 270 });
export const GARDEN = Object.freeze({
    bottles: [[-230, 216, -430], [-115, 210, -430], [0, 208, -430], [115, 210, -430], [230, 216, -430]], notes: [60, 64, 67, 69, 72], posts: [[-330, -430], [330, -430]],
    cows: [[-110, 10], [-40, 120], [56, 44], [118, 130], [-24, -34], [112, -44]], blanket: [0, 40, 400, 320], sprinkler: [0, 30, -180], tap: [500, 104, -110],
    gnomes: [[-230, -190], [270, -190], [60, 340]], pool: [430, 290, 160, 54], telescope: [-160, 450], tree: [-600, -430], star: [0, 640, -1300],
});
const slope = Array.from({ length: 6 }, (_, i) => [-1, 1].map(s => box(`tent.${s}.${i}`, TENT.x + s * TENT.half * (1 - (i + 0.5) / 6), i * TENT.h / 6, TENT.z, 26, TENT.h / 6, TENT.len, { m: SOFT }))).flat();

export const NIGHT_GARDEN = {
    arena: {
        id: 'toybox-garden', room: { min: [-1010, F, -960], max: [1010, F + 700, 960] }, floor: F, ceiling: F + 700, flags: [], edge: { x: 850, z: 800, top: F + 430 },
        solids: [
            ...slope, ...GARDEN.posts.map(([x, z], i) => cyl(`post.${i}`, x, 0, z, 9, 330)), cyl('trunk', ...[GARDEN.tree[0], 0, GARDEN.tree[1]], 36, 260), ball('crown.0', -600, 380, -430, 140), ball('crown.1', -500, 330, -400, 80), ball('crown.2', -690, 340, -470, 90),
            cyl('pool', GARDEN.pool[0], 0, GARDEN.pool[1], GARDEN.pool[2], 46), cyl('tap', GARDEN.tap[0], 0, GARDEN.tap[2], 10, 96), ...GARDEN.gnomes.map(([x, z], i) => cyl(`gnome.plinth.${i}`, x, 0, z, 26, 10)),
            cyl('scope.foot', GARDEN.telescope[0], 0, GARDEN.telescope[1], 26, 130), { k: 'ybox', id: 'scope.tube', c: [GARDEN.telescope[0], F + 156, GARDEN.telescope[1]], half: [16, 20, 74], yaw: 0.3, m: HARD, hidden: true },
            box('bench', 60, 0, 560, 260, 56, 60), box('bench.back', 60, 56, 584, 260, 70, 12), box('barn', -215, 0, 100, 110, 96, 84), box('basket', 215, 0, 110, 90, 62, 60, { m: SOFT }), cyl('logs', -300, 0, 530, 60, 64), cyl('barrel', 660, 0, -330, 66, 150),
            ...[[-250, 390], [560, 80], [-420, -60]].map(([x, z], i) => cyl(`lantern.${i}`, x, 0, z, 17, 74)),
        ],
    },
    sky: { fogDensity: 0.00016, horizon: 0x2c3a72, background: 0x2c3a72, light: { fogDensity: 0.00016, zenith: 0x060a26, horizon: 0x34437e, haze: 0x27335f, mountain: 0x1a2348, cloud: 0x4a5a94, clouds: 0.35, stars: 1, disc: 0xfff2cf, glow: 0x8fa0e0, discSize: 0.9982, ambient: 0.3, hemi: [0x9fb2ff, 0x36502e, 0.75], sun: [0xc6d2ff, 0.95], sunDir: [0.5, 0.5, -0.55] } },
    starts: [[0, 270, 420, Math.PI], [-620, 330, -60, 1.3], [600, 330, -480, -0.9]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'call', points: 20, target: 60, why: 'A star is playing a tune. Listen, and play it back on the bottles in the same order: shoot them, or fly into them.' },
        { extra: POOLS.garden },
        { kind: 'herd', points: 35, target: 70, why: 'Somebody has heard your tune and come for the cows. Shoot the saucers down before they carry the cows off.' },
        { kind: 'boss', points: 45, target: 100, why: 'The mother saucer herself has come. Shoot out the lamps on her rim. Each cow they carried off means one more lamp.', boss: { kind: 'mother' } },
    ],
    fightFrom: 200,
    toys: [[-440, 60, 270], [60, 88, 545], [-560, 190, -330]].map(([x, y, z]) => [x, F + y, z]),
};
