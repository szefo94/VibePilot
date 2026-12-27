/**
 * The stream after the storm as data (see toybox/places.js for the fields), and the sums of its running water. Pure: no three.js.
 * What it looks like is in streamLook.js.
 *
 * Everything is placed along the stream: `s` is how far downstream (units from the culvert), `c` how far to the right of the middle
 * line when one looks upstream (the left hand of whoever drifts down). The channel is a string of circles, so its shore is smooth.
 *
 *   at(s, c = 0)          → [x, z]
 *   wayAt(s)              the heading of the water there (0 along +z)
 *   find(x, z, out)       → { s, c, e, tx, tz, nx, nz }: where that is along the stream; e: how far outside the shore (below 0: in the
 *                         water), t: the way the water runs, n: the way back to the middle
 *   levelAt(s, tide)      the height of the water over the floor of the room
 *   speedAt(s, tide)      how fast it runs in the middle, units per 60 fps frame. The boat does 1.35, so it can go up everywhere
 *   flowAt(x, z, tide, whirls, out)   → { x, z }: the current: fastest in the middle, slack along the shore and behind stones,
 *                         parted before them, and round in circles in a whirlpool { x, z, r, k }
 *   TIDE                  how things stand at first: `gate`, `dam` 0 shut … 1 open, `rise` 0 … 1: how far the beaver's pool has filled
 *                         up, `surge` 0 … 1: the first rush of water after something has given way
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel, STEP = 14;
/** The middle line: x, z, half the width. */
const LINE = [
    [-760, -1120, 74], [-610, -905, 78], [-350, -750, 86], [0, -700, 88], [255, -570, 84], [310, -340, 88], [80, -180, 92], [-260, -130, 96], [-540, 0, 116],
    [-680, 230, 74], [-640, 490, 98], [-430, 680, 96], [-130, 720, 108], [170, 660, 190], [390, 640, 236], [610, 575, 150], [775, 410, 100],
    [850, 130, 104], [760, -120, 104], [800, -400, 104], [740, -640, 130], [690, -800, 196],
];

// --- The line as samples STEP apart -------------------------------------------------------------------------------------
const X = [], Z = [], W = [], S = [], TX = [], TZ = [], MARK = [];
{
    const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
    const fine = [];
    for (let i = 0; i < LINE.length - 1; i++) for (let k = 0; k < 40; k++) fine.push([0, 1, 2].map(j => spline(LINE[Math.max(0, i - 1)][j], LINE[i][j], LINE[i + 1][j], LINE[Math.min(LINE.length - 1, i + 2)][j], k / 40)));
    fine.push(LINE.at(-1));
    let s = 0, next = 0;
    fine.forEach(([x, z, w], i) => {
        if (i) s += Math.hypot(x - fine[i - 1][0], z - fine[i - 1][1]);
        if (i % 40 === 0) MARK.push(s);
        if (s < next) return;
        next += STEP; X.push(x); Z.push(z); W.push(w); S.push(s);
    });
    for (let i = 0; i < X.length; i++) { const a = Math.max(0, i - 1), b = Math.min(X.length - 1, i + 1), d = Math.hypot(X[b] - X[a], Z[b] - Z[a]); TX.push((X[b] - X[a]) / d); TZ.push((Z[b] - Z[a]) / d); }
}
export const SAMPLES = Object.freeze({ x: X, z: Z, w: W, s: S, tx: TX, tz: TZ });
export const LENGTH = S.at(-1);
const indexOf = s => Math.max(0, Math.min(X.length - 1, Math.round(s / STEP)));
export function at(s, c = 0) {
    const i = Math.max(0, Math.min(X.length - 2, Math.floor(s / STEP))), k = Math.max(0, Math.min(1, (s - S[i]) / (S[i + 1] - S[i])));
    const mix = l => l[i] + (l[i + 1] - l[i]) * k;
    return [mix(X) + mix(TZ) * c, mix(Z) - mix(TX) * c];
}
export const wayAt = s => { const i = indexOf(s); return Math.atan2(TX[i], TZ[i]); };
export const widthAt = s => W[indexOf(s)];

const _found = {};
export function find(x, z, out = _found) {
    let best = Infinity, near = 0, edge = Infinity, rim = 0;
    for (let i = 0; i < X.length; i++) {
        const d = (x - X[i]) ** 2 + (z - Z[i]) ** 2;
        if (d < best) { best = d; near = i; }
        if (d < 90000 || edge === Infinity) { const e = Math.sqrt(d) - W[i]; if (e < edge) { edge = e; rim = i; } }
    }
    const dx = x - X[near], dz = z - Z[near], along = Math.max(-STEP, Math.min(STEP, dx * TX[near] + dz * TZ[near]));
    out.s = Math.max(0, Math.min(LENGTH, S[near] + along)); out.c = dx * TZ[near] - dz * TX[near]; out.e = edge; out.tx = TX[near]; out.tz = TZ[near]; out.w = W[near];
    const rx = X[rim] - x, rz = Z[rim] - z, r = Math.hypot(rx, rz) || 1; out.nx = rx / r; out.nz = rz / r;
    return out;
}

// --- Where things are along it ----------------------------------------------------------------------------------------------
export const GATE_S = MARK[9], DAM_S = MARK[16] - 40, POOL_S = MARK[14], MUD_S = MARK[10], END_S = LENGTH;
export const TIDE = Object.freeze({ gate: 0, dam: 0, rise: 0, surge: 0 });
const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Where the bed drops: from, over how far, how deep. */
export const FALLS = Object.freeze([[MARK[3] + 40, 100, 13], [MARK[6] - 60, 100, 13], [GATE_S + 6, 90, 24], [MARK[11] + 20, 100, 8], [DAM_S + 6, 90, 22], [MARK[17] + 60, 110, 10]].map(Object.freeze));
const TOP = 132;
/** The water as it stands once everything is open: what bed and banks are built round. */
export const restLevel = s => FALLS.reduce((y, [from, long, deep]) => y - deep * ramp(from, from + long, s), TOP);
export function levelAt(s, { gate, dam, rise }) {
    const below = ramp(GATE_S - 4, GATE_S + 30, s), past = ramp(DAM_S - 4, DAM_S + 30, s), pool = ramp(MARK[12], MARK[13], s) * (1 - past);
    return restLevel(s) - 15 * (1 - gate) * below * (1 - past) - 12 * (1 - dam) * past + 9 * rise * (1 - dam) * pool;
}
export function speedAt(s, { gate, dam, surge }) {
    let v = 0.44;
    for (const [from, long] of FALLS) v += 0.4 * ramp(from - 40, from + 20, s) * (1 - ramp(from + long, from + long + 90, s));
    const below = ramp(GATE_S - 20, GATE_S + 20, s), past = ramp(DAM_S - 20, DAM_S + 20, s);
    const pond = ramp(MARK[7], MARK[8], s) * (1 - below), pool = ramp(MARK[12], MARK[13], s) * (1 - past), end = ramp(MARK[19], MARK[21], s);
    v *= 1 - pond * (0.75 - 0.35 * gate) - pool * (0.88 - 0.5 * dam) - end * 0.85;
    v *= 1 - below * (1 - past) * (1 - gate) * 0.85; v *= 1 - past * (1 - dam) * 0.85;
    return Math.min(1, v * (1 + 0.55 * surge * Math.max(ramp(GATE_S - 200, GATE_S, s) * (1 - past) * (1 - dam), past * dam)));
}

/** Stones in the water: s, c, radius, how far out of it. */
const STONES = [
    [330, -34, 20, 20], [470, 40, 24, 24], [640, -30, 22, 18], [820, 26, 26, 26], [930, -46, 20, 16], [1010, 40, 21, 20], [1180, -20, 25, 26], [1330, 50, 22, 18], [1440, -42, 24, 24], [1590, 36, 22, 18], [1760, -46, 26, 26], [1900, 30, 24, 20],
    [2560, 46, 22, 20], [2800, -40, 24, 22], [2960, 34, 20, 18],
    [4290, 96, 24, 22], [4700, 84, 18, 18], [4900, -86, 18, 20], [5120, 82, 18, 16], [5330, -86, 18, 18],
];
export const ROCKS = STONES.map(([s, c, r, up]) => { const [x, z] = at(s, c); return Object.freeze({ s, c, x, z, r, up }); });

const _at = {};
export function flowAt(x, z, tide, whirls, out) {
    const q = find(x, z, _at), k = Math.max(0, Math.min(1, -q.e / Math.min(q.w, 110))), v = speedAt(q.s, tide) * k * (2 - k);
    let u = v, side = 0;
    for (const o of ROCKS) {
        const dx = x - o.x, dz = z - o.z, a = o.r + 9, d2 = Math.max(a * a, dx * dx + dz * dz);
        if (d2 > 25 * a * a) continue;
        const l = dx * q.tx + dz * q.tz, c = dx * q.tz - dz * q.tx, g = v * a * a / (d2 * d2);
        u -= g * (l * l - c * c); side -= g * 2 * l * c; // it parts before a stone, as round a post
        if (l > 0) { const lee = 1 - 0.85 * Math.exp(-1.5 * c * c / (a * a) - l / (3.4 * a)); u *= lee; side *= lee; }
    }
    const most = Math.min(1, 1.05 / (Math.hypot(u, side) || 1)); u *= most; side *= most; // (squeezed past a stone too, it leaves the engine something)
    out.x = q.tx * u + q.tz * side; out.z = q.tz * u - q.tx * side;
    for (const w of whirls) {
        const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); if (d > w.r || d < 0.01) continue;
        const pull = Math.min(1, d / 14) * (1 - d / w.r) * w.k, round = 0.95 * pull, into = 0.5 * pull;
        out.x += (dz * round - dx * into) / d; out.z += (-dx * round - dz * into) / d;
    }
    return out;
}

// --- What stands there --------------------------------------------------------------------------------------------------------
/** A pose of the boat: at s, looking down the stream (or `turn` from there). */
export const startAt = (s, turn = 0) => { const [x, z] = at(s); return [x, F + restLevel(s), z, wayAt(s) + turn]; };
const on = (s, c, y = 0) => { const [x, z] = at(s, c); return [x, restLevel(s) + y, z]; };
export const STREAM = Object.freeze({
    /** Six frogs, each with the stones and leaves it hops between: [s, c, height of its seat]. */
    frogs: [[[330, -34, 19], [380, 44, 5], [470, 40, 23]], [[640, -30, 17], [700, 46, 5], [760, -44, 5]], [[1010, 40, 19], [930, -46, 15], [1080, -44, 5]], [[1330, 50, 17], [1280, -46, 5], [1440, -42, 23]], [[1590, 36, 17], [1650, -52, 5], [1760, -46, 25]], [[1900, 30, 19], [1960, -60, 5], [2020, 50, 5]]],
    need: 4,
    /** The builder's apprentices of the first stage: on a stump at the water's edge. */
    apprentices: [[1120, 92], [1700, -104], [GATE_S - 150, 116]],
    gate: { s: GATE_S, lever: on(GATE_S - 92, 56, 14), half: 92 },
    /** Five ducklings, and what holds each: a mudbank, a leaf, a whirlpool. */
    ducklings: [[MUD_S - 60, 62], [MUD_S - 20, 74], [MUD_S + 190, -58], [MUD_S + 420, 48], [MARK[12] - 40, -70]],
    whirls: [[MUD_S + 420, 40, 74], [MARK[12] + 60, 34, 78]],
    rafters: [MUD_S + 330, MARK[12] + 40, MARK[13] - 40],
    nest: on(MARK[13] + 30, 176, 4),
    lodge: { s: MARK[14] + 10, c: -30 }, dam: { s: DAM_S, half: 132 }, props: [-64, 0, 64],
    /** Where the fortress goes round in the end. */
    basin: [690, -800],
    // The additional tasks
    slalom: [[MARK[13] - 60, 30, 1], [MARK[13] + 60, -80, 1], [MARK[14] - 40, 120, -1], [MARK[14] + 90, 90, 1], [MARK[14] + 40, -150, -1], [MARK[13] + 20, -20, -1]],
    ferry: { from: [MARK[13] + 40, -150], to: [MARK[14] + 120, 150] },
    webs: [[MARK[12] - 30, 96], [MARK[13] - 10, -156], [MARK[14] - 60, 206], [MARK[14] + 130, -176]],
});
const cyl = (id, [x, z], r, y0, y1, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y0, y1: F + y1, m: HARD, hidden: true, plan: false, ...more });
const across = (id, s, half, y, h, thick) => { const [x, z] = at(s); return { k: 'ybox', id, c: [x, F + y + h / 2, z], half: [half, h / 2, thick / 2], yaw: wayAt(s), m: HARD, hidden: true, plan: false }; };
export const GATE_SOLID = across('gate', GATE_S, 86, restLevel(GATE_S) - 30, 76, 14), DAM_SOLID = across('dam', DAM_S, 136, restLevel(DAM_S) - 40, 86, 44);

export const STREAM_MAP = {
    arena: {
        id: 'toybox-stream', room: { min: [-1160, F, -1360], max: [1160, F + 760, 1360] }, floor: F, ceiling: F + 760, flags: [], edge: { x: 1010, z: 1210, top: F + 500 },
        solids: [
            ...ROCKS.map((o, i) => cyl(`stone.${i}`, [o.x, o.z], o.r * 0.94, restLevel(o.s) - 40, restLevel(o.s) + o.up)),
            ...[-1, 1].map(k => cyl(`gate.post.${k}`, at(GATE_S, k * 92), 11, restLevel(GATE_S) - 40, restLevel(GATE_S) + 104)),
        ],
        /** The minimap: the water on the meadow. */
        paint(ctx, px, pz, step) { ctx.fillStyle = '#4c6b3c'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.fillStyle = '#5fb0c4'; for (let i = 0; i < X.length; i++) { ctx.beginPath(); ctx.arc(px(X[i]), pz(Z[i]), W[i] / step, 0, 7); ctx.fill(); } },
    },
    vehicle: 'boat',
    sky: { dome: true, fogDensity: 0.00021, horizon: 0xd9e4e2, background: 0xd9e4e2, light: { fogDensity: 0.00021, zenith: 0x5a8fb8, horizon: 0xd9e4e2, haze: 0xf0dcb4, mountain: 0x5f7f78, cloud: 0xc9d2dc, clouds: 0.75, stars: 0, disc: 0xfff2cc, glow: 0xffd890, ambient: 0.3, hemi: [0xe2eef4, 0x5f7a48, 0.75], sun: [0xffe9bd, 1.2], sunDir: [-0.55, 0.5, -0.42] } },
    starts: [startAt(120), startAt(890), startAt(1530), startAt(GATE_S - 260)],
    stages: [
        { kind: 'frogs', points: 30, target: 65, why: 'The storm has jammed the gate of sticks. Its lever needs weight: collect four frogs with the boat, and take them to the basket on it.' },
        { kind: 'ducklings', points: 30, target: 65, why: 'The water is back, but five ducklings are lost along the stream. Steer close past them, and lead them to the nest.' },
        { extra: POOLS.stream },
        { kind: 'boss', points: 40, target: 95, why: 'Master Beaver\'s dam holds the water back, and soon it will flood the nest. Shoot the marked posts out of the dam.', boss: { kind: 'beaver' } },
    ],
    toys: [on(26, 30, 9), on(MARK[8] + 20, 84, 9), on(END_S - 20, 130, 9)].map(([x, y, z]) => [x, F + y, z]),
    marks: MARK,
};
