/**
 * The toy shop at night as data (see toybox/places.js for the fields): an old-fashioned shop with a window on the street, two tables of
 * toys, a counter, and a model railway on a ledge under the ceiling. What the solids look like is in toyshopLook.js.
 *
 * Every y is measured from the floor. North (−z) is the street.
 *   SHOP      half width, half depth, height
 *   LEDGE     the railway's shelf: its top, how wide it is
 *   TRACK     half width, half depth and corner radius of the line; trackAt(s, out) → the heading `s` units past the tunnel (south
 *             along the east wall, over the machine, west along the south wall)
 *   TRAIN     where it waits: `tunnel`, `station`; `signals` it stops at; `over`: right above the machine
 *   SIGNS     the neon signs in the order they are lit: where, turned how, the two electrodes `ends`, and `points` of the tube (−1 … 1)
 *   BOXES     the robots: `at` their box stands, `walk`: their way over the floor to the machine
 *   MACHINE   `home` where the claw machine stands, `r` and `h`; `spots` it hops to, in turn
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel, up = list => list.map(([x, y, z, ...rest]) => [x, F + y, z, ...rest]);
const box = (id, x0, x1, y0, y1, z0, z1, m = HARD) => ({ k: 'box', id, min: [x0, F + y0, z0], max: [x1, F + y1, z1], m, hidden: true });
const cyl = (id, x, z, r, y0, y1, m = HARD) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y0, y1: F + y1, m, hidden: true });

export const SHOP = Object.freeze({ x: 760, z: 620, h: 660 });
export const LEDGE = Object.freeze({ y: 400, w: 110 });
export const TRACK = Object.freeze({ x: 705, z: 565, r: 90 });
const EAST = 2 * (TRACK.z - TRACK.r), SOUTH = 2 * (TRACK.x - TRACK.r), ARC = TRACK.r * Math.PI / 2;
export const LOOP = 2 * (EAST + SOUTH) + 4 * ARC;
export function trackAt(s, out) {
    const { x: X, z: Z, r } = TRACK; let q = ((s % LOOP) + LOOP) % LOOP;
    // Four sides, each a straight and the corner after it: `h` the heading (0 is +z), and the corner's middle
    for (const [len, h, x, z, cx, cz] of [[EAST, 0, X, -Z + r, X - r, Z - r], [SOUTH, -Math.PI / 2, X - r, Z, -X + r, Z - r], [EAST, Math.PI, -X, Z - r, -X + r, -Z + r], [SOUTH, Math.PI / 2, -X + r, -Z, X - r, -Z + r]]) {
        if (q <= len) { out.x = x + Math.sin(h) * q; out.z = z + Math.cos(h) * q; out.y = F + LEDGE.y; return h; }
        q -= len;
        if (q <= ARC) { const a = h - q / r; out.x = cx + Math.cos(a) * r; out.z = cz - Math.sin(a) * r; out.y = F + LEDGE.y; return a; }
        q -= ARC;
    }
    return 0;
}
export const TRAIN = Object.freeze({ tunnel: -70, station: 1560, signals: [600, 1270], over: 1020 });

const LOCO = [[-1, -0.6], [-1, 0.75], [-0.45, 0.75], [-0.45, 0.1], [0.35, 0.1], [0.35, 0.8], [0.6, 0.8], [0.6, 0.1], [0.85, 0.1], [0.85, -0.45], [1, -0.6]];
const ROBOT = [[-1, -0.1], [-0.7, 0.2], [-0.35, 0.2], [-0.35, 0.85], [-0.08, 0.85], [0, 1.1], [0.08, 0.85], [0.35, 0.85], [0.35, 0.2], [0.35, -0.75], [0.1, -0.75], [0, -0.3], [-0.1, -0.75], [-0.35, -0.75], [-0.35, -0.1], [0.35, 0.1], [0.7, 0.2], [1, -0.1]];
const CLAW = [[-1, 0.95], [-0.15, 0.95], [-0.15, 0.4], [-0.6, 0.05], [-0.6, -0.4], [-0.3, -0.8], [-0.35, -0.35], [0, 0.1], [0, -0.85], [0, 0.1], [0.35, -0.35], [0.3, -0.8], [0.6, -0.4], [0.6, 0.05], [0.15, 0.4], [0.15, 0.95], [1, 0.95]];
export const SIGNS = Object.freeze([
    { id: 'express', at: [-752, 535, -60], ry: Math.PI / 2, ends: [[-672, 535, 100], [-672, 535, -220]], points: LOCO, color: 0xff5a3c },
    { id: 'robots', at: [-180, 535, 612], ry: Math.PI, ends: [[-20, 535, 532], [-340, 535, 532]], points: ROBOT, color: 0x3fe0ff },
    { id: 'claw', at: [752, 535, -130], ry: -Math.PI / 2, ends: [[672, 535, -290], [672, 535, 30]], points: CLAW, color: 0xff4fd0 },
]);
export const BOXES = Object.freeze([
    { at: [-335, 170, 130], ry: 1.9, walk: [[-200, 0, 110], [-150, 0, 330], [300, 0, 340]] },
    { at: [95, 170, 90], ry: -1.9, walk: [[-30, 0, 70], [-30, 0, 280], [300, 0, 310]] },
    { at: [-290, 110, 435], ry: 2.6, walk: [[-290, 0, 350], [-60, 0, 350], [280, 0, 400]] },
]);
export const MACHINE = Object.freeze({ home: [545, 0, 420], ry: -2.2, r: 92, h: 345, spots: [[130, 0, 400], [540, 0, 400], [440, 0, 0], [460, 0, -370], [440, 0, 0], [540, 0, 400]] });
export const FURNITURE = Object.freeze({
    islands: [[-400, -270, -260, 200], [30, 160, -260, 160]], counter: [-480, -120, 400, 470], stage: [-600, 360], doll: [-645, -535, 385, 475], horse: [-540, -395], teddy: [215, -440], post: [-70, -420], lamps: [[-335, -30], [95, -50]],
});

const { x: X, z: Z, h: H } = SHOP, f = FURNITURE, L = LEDGE;
export const TOYSHOP = {
    arena: {
        id: 'toybox-toyshop', room: { min: [-X, F, -Z], max: [X, F + H, Z] }, floor: F, ceiling: F + H, flags: [],
        solids: [
            box('ledge.w', -X, -X + L.w, L.y - 14, L.y, -Z, Z), box('ledge.e', X - L.w, X, L.y - 14, L.y, -Z, Z), box('ledge.n', -X + L.w, X - L.w, L.y - 14, L.y, -Z, -Z + L.w), box('ledge.s', -X + L.w, X - L.w, L.y - 14, L.y, Z - L.w, Z),
            box('mountain', X - 150, X, L.y, L.y + 150, -Z, -Z + 170), box('station', 95, 235, L.y, L.y + 74, Z - 26, Z),
            box('shelf.w', -X, -X + 96, 0, 330, -470, 340), box('shelf.s', -470, 300, 0, 330, Z - 74, Z), box('shelf.e', X - 66, X, 0, 330, -470, 230),
            box('stage', f.stage[0], f.stage[1], 0, 60, -Z, -Z + 104), box('stage.toys', f.stage[0] + 20, f.stage[1] - 20, 60, 130, -Z, -Z + 80, SOFT),
            ...f.islands.flatMap(([a, b, c, d], i) => [box(`table.${i}`, a, b, 0, 170, c, d), box(`table.${i}.toys`, a + 22, b - 22, 170, 226, c + 20, c + 190, SOFT)]),
            box('counter', f.counter[0], f.counter[1], 0, 110, f.counter[2], f.counter[3]), box('till', -200, -136, 110, 172, 410, 462),
            box('doll', f.doll[0], f.doll[1], 0, 190, f.doll[2], f.doll[3]), cyl('horse', ...f.horse, 52, 0, 150), cyl('teddy', ...f.teddy, 58, 0, 176, SOFT), cyl('drum', ...f.post, 40, 0, 74),
            ...f.lamps.map(([x, z], i) => cyl(`lamp.${i}`, x, z, 42, 566, H)),
        ],
    },
    sky: { fogDensity: 0.00006, horizon: 0x0c1226, background: 0x0c1226, light: { fogDensity: 0.00006, ambient: 0.2, hemi: [0xa4b4f4, 0x5a4238, 0.55], sun: [0xb8c8ff, 0.7], sunDir: [0.18, 0.62, -0.76] } },
    starts: up([[0, 300, -430, 0], [-540, 320, -300, 0.95], [560, 320, -300, -0.95], [-560, 320, 330, 2.1]]),
    stages: [
        { extra: POOLS.toyshop },
        { kind: 'express', points: 40, target: 95, why: 'The shop is asleep. Light three neon signs: fly through the ring at one end of each, and be at the other end before the spark. The last one wakes somebody else.' },
        { kind: 'robots', points: 20, target: 50, why: 'Three robots are still in their boxes. Shoot the cellophane off, and keep the price guns away from them: you will need their hands.' },
        { kind: 'boss', points: 40, target: 90, why: 'The claw machine has been taking children\'s pocket money since 1987, and nobody has ever won. Shoot the talons off his claw.', boss: { kind: 'claw', wait: { at: up([MACHINE.home])[0], ry: MACHINE.ry, r: MACHINE.r, h: MACHINE.h } } },
    ],
    fightFrom: 230, passFrom: 380,
    toys: up([[-600, 372, 420], [215, 208, -440], [-590, 250, 430]]),
};
