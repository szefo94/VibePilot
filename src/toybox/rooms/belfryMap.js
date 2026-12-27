/**
 * The church tower's loft as data (see toybox/places.js for the fields): three bays under a pointed vault, the big clock on the
 * end wall. What the solids look like is in belfryLook.js.
 *
 * Every y is measured from the floor; 1 m is about 200 units here, the plane is fly-sized.
 *   NAVE       half width and half length, the height the vault springs from and that of its crown, half a bay, the bays' middles
 *   arch(u)    the pointed arch: 1 at the crown (u = 0) … 0 where it springs (u = 1); reach(g) the way back
 *   vaultAt    the height of the vault over (x, z)
 *   WINDOWS    { x, z, sun }: the stained glass in the long walls; `sun`: the light falls in through it. GLASS: its measures
 *   LOFT       what is used and where: shutters, bell, clock, movement and its three arbors, pendulums, gears, roosts
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const up = list => list.map(([x, y, z, ...rest]) => [x, F + y, z, ...rest]);

export const NAVE = Object.freeze({ x: 520, z: 600, spring: 400, top: 820, half: 200, bays: [-400, 0, 400] });
export const arch = u => Math.sqrt(4 - (Math.min(1, Math.abs(u)) + 1) ** 2) / Math.sqrt(3), reach = g => Math.sqrt(4 - 3 * g * g) - 1;
export function vaultAt(x, z) {
    const bay = NAVE.bays.reduce((a, b) => (Math.abs(z - a) <= Math.abs(z - b) ? a : b));
    return NAVE.spring + (NAVE.top - NAVE.spring) * Math.max(arch(x / NAVE.x), arch((z - bay) / NAVE.half));
}
/** What is above the vault, in steps: at every height the four corners of a bay that its two arches leave. */
function vault() {
    const out = [], N = 12, rise = (NAVE.top - NAVE.spring) / N;
    for (let j = 0; j < N; j++) {
        const u = reach((j + 0.5) / N), a = NAVE.x * u, w = NAVE.half * (1 - u); if (w < 10) continue;
        for (const [k, z] of [-600, -200, 200, 600].entries()) for (const s of [-1, 1]) {
            const x0 = s < 0 ? -NAVE.x : a, z0 = Math.max(-NAVE.z, z - w), z1 = Math.min(NAVE.z, z + w), y = F + NAVE.spring + j * rise;
            out.push({ k: 'box', id: `vault.${j}.${k}.${s}`, min: [x0, y, z0], max: [x0 + NAVE.x - a, y + rise, z1], m: HARD, hidden: true });
        }
    }
    return out;
}

export const GLASS = Object.freeze({ w: 176, foot: 130, spring: 440, head: 620 });
export const WINDOWS = Object.freeze([{ x: 520, z: 0, sun: true }, { x: 520, z: 400, sun: true }, { x: -520, z: -400 }, { x: -520, z: 0 }, { x: -520, z: 400 }]);
export const LOFT = Object.freeze({
    shutters: { at: [520, 330, -400], w: 210, h: 290, latch: [440, 330, -400] },
    bell: { at: [0, 800, -400], mouth: 570, ring: [0, 505, -400] },
    clock: { at: [0, 410, 543], r: 150, door: [0, 668, 543], out: [0, 610, 420] }, // the dial's middle, her door, how far her arm holds her out
    arbors: [[-105, 150, 462], [0, 205, 462], [105, 150, 462]], fit: [[-140, 262, 392], [0, 290, 392], [140, 262, 392]], // where each gear goes, and the point to fly through for it
    pendulums: [{ z: -200, y: 800, len: 470 }, { z: 0, y: 806, len: 490 }, { z: 200, y: 800, len: 420 }], bob: 36, swing: 0.55, period: 9,
    gears: [[-360, 446, -552], [420, 318, 120], [355, 226, -270]], // on the organ, over the angel's head, in the jackdaws' nest
    thrown: [-300, 60, -190], // where the cuckoo throws the one she pulls out
    // Where the pigeons sit: for each flock where it begins, and its last stop before the window: a line from … to
    roosts: [[[[-120, 194, 510], [120, 194, 510]], [[492, 182, -480], [492, 182, -320]]], [[[-440, 114, 200], [-340, 114, 300]], [[305, 104, -470], [385, 104, -470]]], [[[-440, 334, -532], [-280, 334, -532]], [[355, 194, -236], [355, 194, -304]]]],
});

const extra = (id, kind, target, step, why, o) => ({ id, kind, points: 25, target, step, why, ...o });
export const BELFRY = {
    arena: {
        id: 'toybox-belfry', room: { min: [-NAVE.x, F, -NAVE.z], max: [NAVE.x, F + NAVE.top, NAVE.z] }, floor: F, ceiling: F + NAVE.top, flags: [],
        solids: [
            ...vault(), ...[-600, -200, 200, 600].flatMap((z, k) => [-1, 1].map(s => cyl(`pier.${k}.${s}`, s * 514, 0, z, 34, 440))),
            box('clock.frame', 0, 0, 505, 340, 190, 80), box('clock.case', 0, 235, 572, 380, 350, 56), box('clock.gable', 0, 585, 572, 170, 160, 56), cyl('bell', 0, 575, -400, 80, 130), box('bell.yoke', 0, 705, -400, 190, 36, 40),
            box('organ', -360, 0, -556, 230, 330, 86), box('organ.pipes', -360, 330, -575, 200, 96, 48), box('wardrobe', 355, 0, -270, 130, 190, 90), box('crates', 345, 0, -515, 130, 100, 110), box('crate', 350, 100, -530, 74, 62, 66),
            cyl('angel.foot', 420, 0, 120, 38, 70), cyl('angel', 420, 70, 120, 25, 190), box('pews', -390, 0, 250, 140, 110, 150), box('chest', -450, 0, -110, 90, 82, 150), cyl('oldbell', 300, 0, 370, 62, 104), box('banners', -470, 0, 480, 70, 60, 170, { m: SOFT }),
        ],
    },
    sky: { fogDensity: 0.00012, horizon: 0xcfdcec, background: 0xcfdcec, light: { ambient: 0.3, hemi: [0xe6e8f6, 0x9a8468, 0.72], sun: [0xffe2b4, 0.85], sunDir: [0.74, 0.62, -0.08] } },
    starts: up([[-190, 230, -470, 0.25], [380, 230, 20, -0.9], [-400, 230, -60, 0.5]]),
    stages: [
        { kind: 'pigeons', points: 25, target: 50, why: 'Pigeons nest in the old clock, and it has stood still for a hundred years. Open the shutters and scare the pigeons out.' },
        { extra: [
            extra('mice', 'seek', 40, 'Find the church mice', 'As poor as they are, they hide well. Warmer means nearer', { what: 'mouse', at: up([[-390, 114, 230], [-450, 86, -110], [300, 104, -474], [300, 108, 370], [-470, 64, 470], [-200, 4, -540], [440, 4, -90]]) }),
            extra('candles', 'light', 45, 'Light the candles', 'The wind has blown them out: all four have to burn at once', { what: 'candle', relight: 30, at: up([[-390, 110, 280], [-450, 82, -80], [320, 100, -480], [300, 104, 370]]) }),
            extra('dust', 'dust', 45, 'Blow the dust off the windows', 'A hundred years of it. Your slipstream will do: fly close along the glass', {}),
        ] },
        { kind: 'gears', points: 35, target: 75, why: 'The clock lacks three gears. Find them and take them to the clockwork one by one. Each sets a pendulum swinging, so keep clear of it.' },
        { kind: 'boss', points: 40, target: 110, why: 'You have woken the cuckoo. She only comes out on the hour and the half, so shoot the minute hand on, then shoot at her.', boss: { kind: 'cuckoo' } },
    ],
    fightFrom: 260,
    toys: up([[0, 470, -560], [-300, 40, 540], [470, 60, 270]]),
};
