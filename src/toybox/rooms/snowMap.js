/**
 * The snowed-in estate as data (see toybox/places.js for the fields): blocks of flats on the first morning of the winter holidays, with
 * snow up to the window sills. What the solids look like is in snowLook.js; every y is measured from the ground; the plough is 70 long.
 *
 *   south, z = -480    the cross street: at its east end a court where the gritter is buried (GRITTER), a way north in its middle
 *   middle             the roundabout (RING), where Mister Drift stands from the start. East, west and north streets lead off it
 *   west end           the salt store (SALT)
 *   five gardens       beside the streets, a snowman in each behind a bit of fence (MEN)
 *   north-east         the sledging hill (HILL), and from it the run west (RUN) with three bends without a bank (BENDS)
 *   north-west         the school, and before it the empty place with a broom in it (PLACE)
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 *   runAt(s, out)      the run as a road: x, z, h (its heading) and y, `s` from the top
 *   newSnow()          the snow of the first morning (sim/snow.js)
 */
import { groundLevel } from '../../config.js';
import { createSnow } from '../../sim/snow.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const soft = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

export const LAND = Object.freeze({ x: 880, z: 840, h: 900 }), CELL = 10;
export const RING = Object.freeze({ in: 88, out: 205, mid: 146 }), STREET = 64; // STREET: half as wide as a street
export const GRITTER = Object.freeze({ x: 600, z: -480, yaw: -Math.PI / 2, r: 30, clear: 80, court: 150 }), SALT = Object.freeze({ x: -650, z: 0, r: 105 });
/** Every snowman: where he stands, and which side of him the fence and the street are on. */
export const MEN = Object.freeze([
    { x: 126, z: -300, to: [-1, 0] }, { x: -300, z: -126, to: [0, 1] }, { x: 330, z: -126, to: [0, 1] }, { x: -330, z: 126, to: [0, -1] }, { x: 126, z: 330, to: [-1, 0] },
].map(Object.freeze));
export const HILL = Object.freeze({ x: 690, z: 640, r: 150, h: 170 }), PLACE = Object.freeze({ x: -470, z: 590 }), SCHOOL = Object.freeze({ x: -560, z: 770, w: 400, d: 110, h: 118 });
/** Two-storey houses inside the estate; the tall blocks round it are only drawn. `roof`: loads of snow the horn can bring down. */
export const HOUSES = Object.freeze([[330, -296, 170, 100], [-330, -296, 170, 100], [330, 296, 170, 90], [-330, 296, 170, 90], [330, -720, 210, 100], [-330, -720, 210, 100]].map(([x, z, w, d]) => Object.freeze({ x, z, w, d, h: 92 })));
export const KIOSK = Object.freeze({ x: -760, z: -300, w: 70, d: 60, h: 62 }), ROCKET = Object.freeze({ x: 745, z: 230, r: 26, h: 150 }), CARPETS = Object.freeze({ x: -770, z: 270, w: 90, d: 10, h: 62 });
export const TREES = Object.freeze([[540, -230, 1], [-560, -250, 0.9], [560, 300, 1.05], [-560, 330, 0.95], [760, -80, 0.9], [-760, 150, 0.8], [150, -640, 0.9], [-560, -640, 1], [780, -720, 1.1], [-200, 740, 1], [120, 770, 1.1], [400, 790, 0.9], [-790, -560, 0.9], [560, -700, 0.85]].map(Object.freeze));

/** Things that stand about: lamps [x, z, which way: quarter turns], cars and benches [x, z, yaw]; a bit of fence before every snowman: [x, z, w, d]. */
export const LAMPS = Object.freeze([[-80, -330, 1], [80, -220, 3], [-230, -80, 0], [440, 80, 2], [220, 80, 2], [-470, -80, 0], [80, 400, 3], [-80, 270, 1], [250, -400, 2], [-250, -400, 2], [-450, -560, 0], [370, -560, 0]].map(Object.freeze));
export const CARS = Object.freeze([[800, -390, 0], [-690, -670, 0], [805, 390, 0]].map(Object.freeze)), BENCHES = Object.freeze([[-100, 420, 0], [-450, -190, 0], [470, 180, Math.PI]].map(Object.freeze));
export const FENCES = Object.freeze(MEN.map(({ x, z, to: [a, b] }) => Object.freeze([x + a * 27, z + b * 27, a ? 8 : 48, a ? 48 : 8])));

// --- The run: down the hill and along the lane to the school ---------------------------------------------------------------------------------------
const POINTS = [[690, 640], [560, 610], [440, 545], [320, 510], [205, 545], [90, 610], [-30, 620], [-140, 570], [-250, 515], [-360, 535], [PLACE.x, PLACE.z]];
const WAY = (() => { // a smooth line through them, every 6 units
    const out = [], P = i => POINTS[Math.max(0, Math.min(POINTS.length - 1, i))];
    for (let i = 0; i < POINTS.length - 1; i++) { const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 6); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } }
    out.push(P(99)); let s = 0; return out.map((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return { x: p[0], z: p[1], s }; });
})();
export const LONG = WAY.at(-1).s;
export const hillAt = (x, z) => { const k = 1 - soft(-20, HILL.r + 6, Math.hypot(x - HILL.x, z - HILL.z)); return HILL.h * k; };
export function runAt(s, out = {}) {
    const d = Math.max(0, Math.min(LONG, s)); let lo = 0, hi = WAY.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (WAY[m].s <= d) lo = m; else hi = m; }
    const a = WAY[lo], b = WAY[hi], k = (d - a.s) / (b.s - a.s || 1); out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; out.h = Math.atan2(b.x - a.x, b.z - a.z); out.y = hillAt(out.x, out.z); return out;
}
/** The three bends whose outer side lies open: from and to along the run, the side she flies off at (1: right of the way down), and the five places a bank is measured at. */
export const BENDS = Object.freeze([[390, 1], [715, -1], [1030, 1]].map(([mid, side]) => {
    const flags = [-70, -35, 0, 35, 70].map(q => { const p = runAt(mid + q); return Object.freeze({ x: p.x, z: p.z, ox: -Math.cos(p.h) * side, oz: Math.sin(p.h) * side }); }); return Object.freeze({ mid, from: mid - 70, to: mid + 70, side, flags: Object.freeze(flags) });
}));
/** A bank counts between these distances from the middle of the run, once it is that high, at that many of its five flags. */
export const BANK = Object.freeze({ from: 40, to: 100, high: 25, need: 4 });

// --- The snow of the first morning ------------------------------------------------------------------------------------------------------------------
export const onStreet = (x, z) => { const d = Math.hypot(x, z); return d < RING.out ? d > RING.in : Math.abs(z + 480) < STREET && Math.abs(x) < 640 || Math.abs(x) < STREET && z > -800 && z < 560 || Math.abs(z) < STREET && Math.abs(x) < 700 || Math.hypot(x - GRITTER.x, z - GRITTER.z) < GRITTER.court; };
const wave = (x, z) => Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017) + 0.5 * Math.sin(x * 0.05 - z * 0.043);
const walls = [SCHOOL, ...HOUSES, KIOSK];
function depth(x, z) {
    let d = (onStreet(x, z) ? 15 : 20) + wave(x, z) * 1.6;
    for (const o of walls) { const far = Math.hypot(Math.max(0, Math.abs(x - o.x) - o.w / 2), Math.max(0, Math.abs(z - o.z) - o.d / 2)); d += 13 * Math.max(0, 1 - far / 46); } // drifts against the houses
    d += 24 * (1 - soft(40, 105, Math.hypot(x - GRITTER.x, z - GRITTER.z))); if (Math.hypot(x, z) < RING.in) d += 3;
    return d;
}
/** A manhole at the edge of the estate: it is warm below, so no snow lies there. In the story it is the way to the pond (story/route.js). */
export const MANHOLE = Object.freeze({ x: 810, z: -180, r: 54 });
const shut = (x, z) => Math.hypot(x - MANHOLE.x, z - MANHOLE.z) < MANHOLE.r || walls.some(o => Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2) || Math.hypot(x - HILL.x, z - HILL.z) < HILL.r - 6 || Math.hypot(x - ROCKET.x, z - ROCKET.z) < ROCKET.r - 6;
export const newSnow = () => createSnow({ x0: -LAND.x, z0: -LAND.z, nx: 2 * LAND.x / CELL, nz: 2 * LAND.z / CELL, cell: CELL }, { depth, shut });

export const SNOW_MAP = {
    vehicle: 'plough', caps: { soft: 440, last: 660 },
    arena: {
        id: 'toybox-snow', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            box('school', SCHOOL.x, SCHOOL.z, SCHOOL.w, SCHOOL.h, SCHOOL.d), ...HOUSES.map((o, i) => box(`house.${i}`, o.x, o.z, o.w, o.h, o.d)), box('kiosk', KIOSK.x, KIOSK.z, KIOSK.w, KIOSK.h, KIOSK.d), box('carpets', CARPETS.x, CARPETS.z, CARPETS.w, CARPETS.h, CARPETS.d),
            cyl('hill', HILL.x, HILL.z, HILL.r, 60), cyl('rocket', ROCKET.x, ROCKET.z, ROCKET.r, ROCKET.h), box('salt', SALT.x - 85, SALT.z, 76, 70, 92), ...FENCES.map(([x, z, w, d], i) => box(`fence.${i}`, x, z, w, 24, d)), ...CARS.map(([x, z], i) => box(`car.${i}`, x, z, 38, 40, 76)), ...BENCHES.map(([x, z], i) => box(`bench.${i}`, x, z, 44, 34, 18)), ...LAMPS.map(([x, z], i) => cyl(`lamp.${i}`, x, z, 4, 130)),
            ...TREES.map(([x, z, s], i) => cyl(`tree.${i}`, x, z, 13 * s, 150 * s)),
        ],
    },
    sky: { dome: true, fogDensity: 0.00026, horizon: 0xf6dccf, background: 0xf6dccf, light: { fogDensity: 0.00026, zenith: 0x5f9fd8, horizon: 0xf6dccf, haze: 0xdfe3f0, mountain: 0xaebfd6, cloud: 0xfff2ea, clouds: 0.55, stars: 0, disc: 0xfff0d0, glow: 0xffc89a, discSize: 0.9994, ambient: 0.2, hemi: [0xcfe2ff, 0x8f9cc0, 0.5], sun: [0xffe2bd, 1.05], sunDir: [0.62, 0.4, -0.52] } },
    starts: [[0, 40, -745, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'dig', points: 28, target: 75, why: 'Clear the way to Salty, who is stuck, and then on to the salt store. Snow lies where you push it, and what goes onto the roundabout Mister Drift will eat.' },
        { kind: 'snowballs', points: 28, target: 85, why: 'The snowmen throw balls at you. Bury each up to the hat, or clear away the snow round him, so that he has nothing to throw.' },
        { kind: 'boss', points: 44, target: 150, why: 'Mister Drift has grown on the roundabout. He only wanted to stand where the children are. First clear the snow he feeds on.', boss: { kind: 'drift', wait: { at: [0, F, 0], ry: Math.PI, r: 60, h: 190 } } },
    ],
    toys: [[-800, 18, -760], [805, 18, 60], [-800, 18, 480]].map(([x, y, z]) => [x, F + y, z]),
};
