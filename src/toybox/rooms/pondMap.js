/**
 * The frozen pond as data (see toybox/places.js for the fields): a winter evening, a match that was to be played, and something under the ice.
 * What the solids look like is in pondLook.js. The ice is the ground; the hovercraft is 90 long.
 *
 *   the ice          an oval (POND). Four LANTERNS are frozen into it, each under a heap of snow; three flat BOULDERS stick out of it, low enough to hover over
 *   east             the GOAL, and the penguins before it
 *   middle           where the pike breaks it open later on (HOLE)
 *   south            the old JETTY; before it, alone in the ice, the last POST of what it once was. There he will lie (LIE), and the float of his line beside him (FLOAT)
 *
 *   newPowder()      the snow of the first minute (sim/ice.js)
 *   onIce(x, z)      how far out: 0 in the middle, 1 at the shore
 *   +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { createPowder } from '../../sim/ice.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel, spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true }), box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });

export const POND = Object.freeze({ x: 0, z: 0, a: 740, b: 580 }), LAND = Object.freeze({ x: 980, z: 820 });
export const LANTERNS = Object.freeze([spot(-470, -190), spot(-400, 290), spot(300, 400), spot(430, -300)]), HEAP = Object.freeze({ r: 74, h: 24, bare: 26, thin: 5 });
export const BOULDERS = Object.freeze([spot(-330, 50), spot(130, 320), spot(200, -230)]), STONE = Object.freeze({ r: 40, h: 7 });
export const GOAL = Object.freeze({ x: 540, z: 0, half: 66, deep: 46, h: 58 }), FACE_OFF = spot(60, 0);
export const HOLE = Object.freeze({ x: 0, z: 60, a: 250, b: 190 });
export const POST = spot(-120, -300, { r: 11, h: 96 }), JETTY = Object.freeze({ x: -120, z: -540, w: 66, d: 180, h: 26 });
/** Where he lies at last: his middle, which way he looks, his mouth; and where the float has rolled to. */
export const LIE = spot(205, -300, { heading: -Math.PI / 2 }), FLOAT = spot(36, -212);
/** Where the ice behind the reeds is always bare: in the story there is the hole that leads to the toy shop (story/route.js). */
export const THAW = spot(-560, 290, { r: 48 });
/** Willows and alders on the shore, and reeds: [x, z, size]. */
export const TREES = Object.freeze([[-820, -420, 1.1], [-880, 60, 1], [-760, 520, 1.2], [-300, 740, 1], [240, 760, 1.15], [720, 560, 1], [900, 150, 1.1], [860, -420, 1], [380, -740, 1.1], [-480, -700, 1]].map(Object.freeze));

const wave = (x, z) => Math.sin(x * 0.017 + 0.8) * Math.sin(z * 0.021 - 0.6) + 0.55 * Math.sin(x * 0.041 - z * 0.029 + 2);
export const onIce = (x, z) => Math.hypot(x / POND.a, z / POND.b);
export const inHole = (x, z, k = 1) => Math.hypot((x - HOLE.x) / HOLE.a, (z - HOLE.z) / HOLE.b) < k;
export const newPowder = () => createPowder({ x0: -POND.a, z0: -POND.b, nx: 124, nz: 97, cell: 12 }, {
    shut: (x, z) => onIce(x, z) > 1.01 || Math.hypot(x - THAW.x, z - THAW.z) < THAW.r,
    depth(x, z) { // drifts in strips, as the wind has left them, a rim along the shore, and a heap on every lantern
        const rink = Math.max(0, 1 - Math.hypot((x - 300) / 330, z / 210)), k = onIce(x, z); let y = Math.max(0, 5 * wave(x, z) - 0.6 - 9 * rink) + Math.max(0, k - 0.9) * 130;
        for (const l of LANTERNS) { const d = Math.hypot(x - l.x, z - l.z) / HEAP.r; if (d < 1) y = Math.max(y, HEAP.h * (1 - d * d) ** 0.7); } return Math.min(24, y);
    },
});

export const POND_MAP = {
    vehicle: 'hovercraft', caps: { soft: 420, last: 640 },
    arena: {
        id: 'toybox-pond', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + 800, LAND.z] }, floor: F, ceiling: F + 800, flags: [],
        solids: [cyl('post', POST.x, POST.z, POST.r, POST.h), box('jetty', JETTY.x, JETTY.z, JETTY.w, JETTY.h, JETTY.d), box('net', GOAL.x + GOAL.deep, GOAL.z, 10, GOAL.h * 0.6, GOAL.half * 2 + 10), cyl('goalpost.0', GOAL.x, -GOAL.half - 5, 5, GOAL.h), cyl('goalpost.1', GOAL.x, GOAL.half + 5, 5, GOAL.h), ...TREES.map(([x, z, s], i) => cyl(`tree.${i}`, x, z, 15 * s, 190 * s))],
    },
    sky: { dome: true, fogDensity: 0.0003, horizon: 0xe59a86, background: 0xe59a86, light: { fogDensity: 0.0003, zenith: 0x27407e, horizon: 0xf2a88c, haze: 0xa58cb0, mountain: 0x5d6694, cloud: 0xf0b8b0, clouds: 0.4, stars: 0.5, disc: 0xffd8a0, glow: 0xff9a70, discSize: 0.9992, ambient: 0.24, hemi: [0xa9bdf2, 0x6a76a8, 0.62], sun: [0xffc09a, 0.95], sunDir: [-0.66, 0.34, 0.5] } },
    starts: [[60, F + 34, -470, 0]],
    stages: [
        { kind: 'lanterns', points: 26, target: 60, why: 'Four lanterns are frozen in under heaps of snow. Pufek blows backwards: turn your back to each heap and blow it away.' },
        { kind: 'match', points: 30, target: 115, why: 'The penguins have come to play hockey, and all of them stand in goal. Score three goals: push the puck, or blow it in.' },
        { kind: 'boss', points: 44, target: 130, why: 'A large, cross pike swims under the ice and trails a line behind it. Lure it under the boulders first.', boss: { kind: 'pike' } },
    ],
    toys: [[-640, F + 18, 120], [-60, F + 18, 505], [648, F + 18, 40]],
};
