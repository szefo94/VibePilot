/**
 * The desert in a sandstorm as data (see toybox/places.js for the fields): one long road through the sand, driven in a toy tank with three
 * others. It winds up the tray in bends, with dunes between one stretch and the next. What stands in it is drawn in desertLook.js. Every y is
 * measured from the lowest sand; the tank is 44 long.
 *
 *   ROAD              its middle: { length, at(s, d), way(s), where(x, z) }. `s` is how far along it, `d` how far to the left of the middle:
 *                     at → [x, z], way → the heading there, where → { s, d }, the nearest place on it
 *   outside(x, z)     how far outside the road and the three hollows (HOLLOWS) a place is; below 0: inside
 *   ground(x, z)      the height of the sand: low dunes on the road, which a level shell clears, and dunes of every height beside it (CREST)
 *   AMBUSHES, LAMPS   where on the road somebody waits (stage 1), and its lamp posts, one after the other, as { s, at }
 *   WELL              the well in the first hollow (stage 2) · GATES: where they come from, as { name, at }
 *   DUMPS, TOWERS     fuel and searchlights in the second (stage 3)
 *   DEN               the third: where the Fennec waits, the rocks that give shelter from the wind, the switch, the fan
 *
 * From the last enemy of one fight to the first of the next it is DRIVE seconds at full speed or more (checked in tests/toybox.mjs).
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const clamp01 = k => Math.max(0, Math.min(1, k)), soft = k => { const t = clamp01(k); return t * t * (3 - 2 * t); };

export const TRAY = Object.freeze({ x: 1500, z: 3180, h: 1000 }); // the sand lies in this
export const DRIVE = 15;
const HALF = 112, WIDE = 200; // the road to each side of its middle, and where somebody waits
const MIDDLE = Object.freeze({ well: [860, -380], raid: [-500, 960], den: [620, 2540] });
/** Hollows: { from, to: the ends of its middle line, r }. */
export const HOLLOWS = Object.freeze([
    { from: MIDDLE.well, to: MIDDLE.well, r: 400 }, { from: MIDDLE.raid, to: MIDDLE.raid, r: 390 }, { from: [MIDDLE.den[0], MIDDLE.den[1] - 130], to: [MIDDLE.den[0], MIDDLE.den[1] + 40], r: 370 },
].map(Object.freeze));

// --- The road ---------------------------------------------------------------------------------------------------------------------------
const CORNERS = [[-900, -2760], [-900, -2260], [850, -2260], [850, -1650], [-850, -1650], [-850, -1100], [860, -1100], MIDDLE.well, [860, 260], [-500, 260], MIDDLE.raid, [-500, 1590], [620, 1590], MIDDLE.den], CUT = 280, STEP = 30;
/** The corners rounded off, as points STEP apart. */
function line() {
    const raw = [CORNERS[0]], out = [CORNERS[0]];
    for (let i = 1; i < CORNERS.length - 1; i++) {
        const p = CORNERS[i], [a, b] = [CORNERS[i - 1], CORNERS[i + 1]].map(q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), c = Math.min(CUT, l / 2) / l; return [p[0] + (q[0] - p[0]) * c, p[1] + (q[1] - p[1]) * c]; });
        for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t; raw.push([0, 1].map(n => u * u * a[n] + 2 * u * t * p[n] + t * t * b[n])); }
    }
    raw.push(CORNERS.at(-1)); let left = STEP;
    for (let i = 1; i < raw.length; i++) { let [x, z] = raw[i - 1]; const [X, Z] = raw[i]; for (let d = Math.hypot(X - x, Z - z); d >= left; d = Math.hypot(X - x, Z - z)) { x += (X - x) * left / d; z += (Z - z) * left / d; out.push([x, z]); left = STEP; } left -= Math.hypot(X - x, Z - z); }
    return out;
}
const POINTS = line(), nearTo = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
export const ROAD = Object.freeze({
    length: (POINTS.length - 1) * STEP,
    way(s) { const i = Math.max(1, Math.min(POINTS.length - 2, Math.round(s / STEP))), a = POINTS[i - 1], b = POINTS[i + 1]; return Math.atan2(b[0] - a[0], b[1] - a[1]); },
    at(s, d = 0) { const k = Math.max(0, Math.min(POINTS.length - 1.001, s / STEP)), i = Math.floor(k), a = POINTS[i], b = POINTS[i + 1], w = ROAD.way(s); return [a[0] + (b[0] - a[0]) * (k - i) + Math.cos(w) * d, a[1] + (b[1] - a[1]) * (k - i) - Math.sin(w) * d]; },
    where(x, z) {
        let best = Infinity, s = 0; for (let i = 1; i < POINTS.length; i++) { const [d, t] = nearTo(x, z, POINTS[i - 1], POINTS[i]); if (d < best) { best = d; s = (i - 1 + t) * STEP; } }
        const w = ROAD.way(s), [a, b] = ROAD.at(s); return { s, d: Math.sign((x - a) * Math.cos(w) - (z - b) * Math.sin(w)) * best };
    },
});
const spot = (s, d) => ROAD.at(s, d).map(Math.round), S = Object.fromEntries(Object.entries(MIDDLE).map(([k, p]) => [k, ROAD.where(...p).s]));
/** Where on the road the three hollows are, and how far before its middle one has arrived. */
export const STOPS = Object.freeze({ ...S, near: 400 });
export const AMBUSHES = Object.freeze([500, 2500, 4500]);
/** Who waits where, for each of AMBUSHES: [kind, how far left of the middle of the road, how far past that lamp]. */
export const WAITING = Object.freeze([[['scout', -80, 310], ['scout', 90, 340]], [['fox', 100, 290], ['scout', -110, 330], ['scout', 0, 390]], [['fox', -120, 280], ['plate', 60, 330]]]);

// --- The sand -----------------------------------------------------------------------------------------------------------------------------
const halfAt = s => HALF + (WIDE - HALF) * Math.max(...AMBUSHES.map(a => soft(1.7 - Math.abs(s - a - 230) / 260)));
// Measured once, on a grid, because every grain of sand asks for it. FAR out it makes no difference how far
const CELL = 20, FAR = 240, NX = TRAY.x * 2 / CELL + 1, NZ = TRAY.z * 2 / CELL + 1, GRID = new Float32Array(NX * NZ).fill(FAR);
/** `width(t)` to each side of the line from a to b (t: 0 … 1 along it) is inside. */
function carve(a, b, width, most) {
    const reach = most + FAR, cells = (p, q, half, n) => [Math.max(0, Math.floor((Math.min(p, q) - reach + half) / CELL)), Math.min(n - 1, Math.ceil((Math.max(p, q) + reach + half) / CELL))], [i0, i1] = cells(a[0], b[0], TRAY.x, NX), [j0, j1] = cells(a[1], b[1], TRAY.z, NZ);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [d, t] = nearTo(i * CELL - TRAY.x, j * CELL - TRAY.z, a, b), k = j * NX + i, o = d - width(t); if (o < GRID[k]) GRID[k] = o; }
}
for (let i = 1; i < POINTS.length; i++) carve(POINTS[i - 1], POINTS[i], t => halfAt((i - 1 + t) * STEP), WIDE);
for (const h of HOLLOWS) carve(h.from, h.to, () => h.r, h.r);
export function outside(x, z) {
    const u = Math.max(0, Math.min(NX - 1.001, (x + TRAY.x) / CELL)), v = Math.max(0, Math.min(NZ - 1.001, (z + TRAY.z) / CELL)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i;
    return (GRID[k] * (1 - a) + GRID[k + 1] * a) * (1 - b) + (GRID[k + NX] * (1 - a) + GRID[k + NX + 1] * a) * b;
}
/** The way back in from out there: [x, z], one long. */
export function inward(x, z) { const dx = outside(x - 15, z) - outside(x + 15, z), dz = outside(x, z - 15) - outside(x, z + 15), l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
/** How high the dunes beside the road are here: from twice as high as a tank to nearly three times a lamp post. */
export const CREST = Object.freeze({ low: 66, high: 230 });
const crest = (x, z) => CREST.low + (CREST.high - CREST.low) * Math.pow(0.5 + 0.28 * Math.sin(x / 137 + 1.9 * Math.sin(z / 231)) + 0.22 * Math.sin(z / 103 - x / 209 + 2), 1.5);
export function ground(x, z) {
    const o = outside(x, z), dunes = 4 + 2.6 * Math.sin(x / 83 + 1.4 * Math.sin(z / 140)) + 1.4 * Math.sin(z / 61 + x / 150);
    return dunes + (o > 0 ? crest(x, z) * soft(o / 105) + 9 * soft(o / 60) * Math.sin(x / 47 + z / 71) : 0);
}

// --- What stands where --------------------------------------------------------------------------------------------------------------------------
const EVERY = 1000 / 3, by = ([x, z], dx, dz) => [x + dx, z + dz], atWell = (dx, dz) => by(MIDDLE.well, dx, dz), atRaid = (dx, dz) => by(MIDDLE.raid, dx, dz), atDen = (dx, dz) => by(MIDDLE.den, dx, dz);
const HALTS = [S.well, S.raid, S.den];
/** One every EVERY along the whole road, by turns on its left and its right, but none in a hollow. `march`: how many of them belong to the first stage. */
export const LAMPS = Object.freeze(Array.from({ length: Math.floor((ROAD.length - 200) / EVERY) }, (_, i) => { const s = AMBUSHES[0] - EVERY + i * EVERY; return Object.freeze({ s, at: spot(s, i % 2 ? 72 : -72) }); }).filter(l => !HALTS.some(m => Math.abs(l.s - m) < 380)));
export const MARCH = LAMPS.filter(l => l.s < AMBUSHES.at(-1) + 1).length;
export const WELL = Object.freeze({ x: MIDDLE.well[0], z: MIDDLE.well[1], r: 40 });
export const GATES = Object.freeze([
    { name: 'north', at: atWell(0, 350) }, { name: 'west', at: atWell(355, 40) }, { name: 'east', at: atWell(-355, -40) }, // (north is ahead, along +z: then +x is to the left)
].map(Object.freeze));
export const DUMPS = Object.freeze([atRaid(-250, -120), atRaid(230, -80), atRaid(-190, 90), atRaid(170, 130)]);
export const TOWERS = Object.freeze([atRaid(-40, -150), atRaid(40, 70)]);
export const DEN = Object.freeze({
    x: MIDDLE.den[0], z: MIDDLE.den[1], r: 330, lair: atDen(0, 70), guard: atDen(110, 275), knob: atDen(-20, 280), fan: atDen(0, 425),
    rocks: [atDen(-190, -230), atDen(110, -170), atDen(-40, -70), atDen(230, 0), atDen(-250, 40), atDen(150, 120), atDen(-90, 180)],
});
export const PALMS = Object.freeze([atWell(-250, 80), atWell(230, 150), atWell(-120, 170), atWell(270, -110), atWell(-290, -90), spot(80, 110), spot(1130, 120), spot(3330, -125), spot(5700, 122), spot(8000, -124), spot(10250, 120)]);
/** [x, z, how thick]. On the long stretches they stand at the side, where somebody waits in the middle too: something to hide behind. */
export const ROCKS = Object.freeze([
    ...AMBUSHES.flatMap(a => [[a + 170, 10, 26], [a + 190, -140, 34], [a + 330, 165, 32], [a + 230, 100, 26]]),
    ...LAMPS.map(l => l.s + EVERY / 2).filter(s => !AMBUSHES.some(a => Math.abs(s - a - 170) < 200) && !HALTS.some(h => Math.abs(s - h) < 430)).map((s, i) => [s, (i % 2 ? 1 : -1) * (i % 3 ? 105 : 62), 22 + i * 7 % 13]),
].map(([s, d, r]) => Object.freeze([...spot(s, d), r])));
export const CRATES = Object.freeze([atRaid(110, -130), atRaid(-120, -30), atRaid(90, 0), atRaid(-60, 160), atRaid(250, 30)]);

const at = ([x, z], heading) => [x, F + 20, z, heading], N = 0;
/** Where one starts again, every so far along the road from `a` to `b`. */
const along = (a, b, every = 500) => Array.from({ length: Math.floor((b - a) / every) + 1 }, (_, i) => a + i * every).map(s => at(spot(s, 0), ROAD.way(s)));
export const DESERT_MAP = {
    vehicle: 'tank', caps: { soft: 440, last: 640 }, // (more than a minute of it is the drives between the fights)
    arena: {
        id: 'toybox-desert', room: { min: [-TRAY.x, F, -TRAY.z], max: [TRAY.x, F + TRAY.h, TRAY.z] }, floor: F, ceiling: F + TRAY.h, flags: [],
        solids: [
            cyl('well', WELL.x, 0, WELL.z, WELL.r, 50),
            ...ROCKS.map(([x, z, r], i) => cyl(`rock.${i}`, x, 0, z, r, r * 2.2)),
            ...PALMS.map(([x, z], i) => cyl(`palm.${i}`, x, 0, z, 9, 130)),
            ...CRATES.map(([x, z], i) => box(`crates.${i}`, x, 0, z, 54, 52, 40)),
            ...TOWERS.map(([x, z], i) => box(`tower.${i}`, x, 0, z, 34, 96, 34)),
            ...DEN.rocks.map(([x, z], i) => cyl(`shelter.${i}`, x, 0, z, 36, 84)),
            cyl('fan', DEN.fan[0], 0, DEN.fan[1], 70, 190),
        ],
    },
    sky: { fogDensity: 0.0052, horizon: 0xc9975a, background: 0xc9975a, light: { ambient: 0.26, hemi: [0xf4e2c4, 0x8a6a48, 0.56], sun: [0xffdcb0, 0.55], sunDir: [-0.5, 0.62, -0.3] } },
    starts: [at(spot(60, 0), ROAD.way(60)), ...along(AMBUSHES[0] - 100, S.well - 420)],
    stages: [
        { kind: 'march', points: 22, target: 85, why: 'You can hardly see anything in this storm. Drive from lamp post to lamp post so that your three tanks do not lose the way, and shoot the tanks that wait in ambush with [fire].' },
        { kind: 'well', points: 24, target: 80, why: 'The whole column drinks from this well. Drive round it and shoot the enemy tanks with [fire] before they shoot the well to pieces. A flare shows the side they come from.', starts: [...along(AMBUSHES[2] + 250, S.well - 420), at(atWell(120, -170), N), at(atWell(90, 120), Math.PI)] },
        { kind: 'raid', points: 24, target: 90, why: 'The enemy tanks get their fuel here, and the guards are asleep. Keep out of the searchlights, drive up close and shoot all four stacks of barrels with [fire]. They blow up, so keep your distance. Then deal with the tanks that are left.', starts: [...along(S.well + 120, S.raid - 330), ...along(S.raid + 420, S.den - 420)] },
        { kind: 'boss', points: 30, target: 75, why: 'The Fennec sees no more than you do, but he hears every shot and fires at the place it came from. Shoot at one of his big ears with [fire], and drive on at once.', starts: [at(atDen(0, -320), N), at(atDen(-110, -160), N)], boss: { kind: 'fennec' } },
    ],
    toys: [spot(1450, -98), spot(7420, 98), atDen(300, -120)].map(([x, z]) => [x, F + 22, z]),
};
