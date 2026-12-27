/**
 * The model railway in the cellar as data (see toybox/places.js for the fields). The "floor" here is the top of Grandpa's table:
 * the cellar round it and the floor far below are only drawn (railLook.js). Every y is measured from the table; an engine is 72 long.
 *
 *   Trains run clockwise, seen from above: along +x in the south, +z in the east. Four things make up the line (sim/rails.js):
 *     m1 … m12      the main ring, where the player drives, with a passing loop on its south (s) and on its north side (n)
 *     o1 … o4       the outer ring, where the Late One goes round and round
 *     f1 f2 f3      three sidings one can run into (their points: F1 F2 F3), cheese and something soft at each end
 *     w1 w2 w3      three sidings one has to back into (W1 W2 W3), with a wagon in each
 *     x1, x2        from the main ring out to the outer one (SE), and from there back in (SW)
 *     v1 … v2       the old line: off the outer ring (OLD), up over the houses to the viaduct. A span is missing between them (GAP)
 */
import { groundLevel } from '../../config.js';
import { arc, bend, curve, createNet, join, line } from '../../sim/rails.js';

const F = groundLevel;
export const TABLE = Object.freeze({ x: 900, z: 640, drop: 250 }), CELLAR = Object.freeze({ x: 1240, z: 960, h: 760 }), HIGH = 84, OUT = 56; // OUT: how far apart the two tracks of a passing loop lie
const X = 640, Z = 380, R = 200, cx = X - R, cz = Z - R, OX = 780, OZ = 520, OR = 300, ox = OX - OR, oz = OZ - OR, L = 15, on = a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)];
const out1 = [ox + OR * on(-L)[0], -oz + OR * on(-L)[1]], out2 = [-ox + OR * on(180 + L)[0], -oz + OR * on(180 + L)[1]];
/** A passing loop on a straight at z = `side` × Z, run through in the direction `d` of x. */
const loop = (from, to, side, d) => join(bend([from, side * Z], [d, 0], [from + d * 120, side * (Z - OUT)], [d, 0]), line([from + d * 120, side * (Z - OUT)], [to - d * 120, side * (Z - OUT)]), bend([to - d * 120, side * (Z - OUT)], [d, 0], [to, side * Z], [d, 0]));
const soft = (a, b, s) => { const k = Math.max(0, Math.min(1, (s - a) / (b - a))); return k * k * (3 - 2 * k); };
const up = s => HIGH * soft(60, 1120, s), down = s => HIGH * (1 - soft(330, 800, s));

export const TRACKS = {
    m1: curve(line([-cx, -Z], [-330, -Z])), m2: curve(line([-330, -Z], [310, -Z])), s: curve(loop(-330, 310, -1, 1)), m3: curve(line([310, -Z], [395, -Z])), m4: curve(line([395, -Z], [cx, -Z])),
    m5: curve(join(arc(cx, -cz, R, -90, 0), line([X, -cz], [X, -150]))), m6: curve(line([X, -150], [X, 150])), m7: curve(join(line([X, 150], [X, cz]), arc(cx, cz, R, 0, 90), line([cx, Z], [330, Z]))),
    m8: curve(line([330, Z], [-310, Z])), n: curve(loop(330, -310, 1, -1)), m9: curve(line([-310, Z], [-350, Z])), m10: curve(join(line([-350, Z], [-cx, Z]), arc(-cx, cz, R, 90, 180), line([-X, cz], [-X, 150]))),
    m11: curve(line([-X, 150], [-X, -150])), m12: curve(join(line([-X, -150], [-X, -cz]), arc(-cx, -cz, R, 180, 270))),
    f1: curve(join(arc(510, -150, 130, 0, 90), line([510, -20], [240, -20]))), f2: curve(join(arc(-510, 150, 130, 180, 270), line([-510, 20], [-240, 20]))), f3: curve(join(arc(-350, 250, 130, 90, 180), line([-480, 250], [-480, 90]))),
    w1: curve(join(line([290, 40], [530, 40]), arc(530, 150, 110, -90, 0))), w2: curve(join(line([-290, -40], [-530, -40]), arc(-530, -150, 110, 90, 180))), w3: curve(join(line([285, -80], [285, -270]), arc(395, -270, 110, 180, 270))),
    x1: curve(bend([cx, -Z], [1, 0], out1, on(90 - L))), x2: curve(bend(out2, on(-90 + L), [-cx, -Z], [1, 0])),
    o1: curve(join(arc(-ox, -oz, OR, 180 + L, 270), line([-ox, -OZ], [440, -OZ]))), o2: curve(join(line([440, -OZ], [ox, -OZ]), arc(ox, -oz, OR, -90, -L))), o3: curve(join(arc(ox, -oz, OR, -L, 0), line([OX, -oz], [OX, -190]))),
    o4: curve(join(line([OX, -190], [OX, oz]), arc(ox, oz, OR, 0, 90), line([ox, OZ], [-ox, OZ]), arc(-ox, oz, OR, 90, 180), line([-OX, oz], [-OX, -oz]), arc(-ox, -oz, OR, 180, 180 + L))),
    v1: curve(join(bend([OX, -190], [0, 1], [710, 0], [0, 1]), line([710, 0], [710, 220]), arc(480, 220, 230, 0, 90), line([480, 450], [100, 450]), arc(100, 250, 200, 90, 180), line([-100, 250], [-100, 10])), up),
    v0: curve(line([-100, 10], [-100, -70]), () => HIGH),
    v2: curve(join(line([-100, -70], [-100, -250]), arc(100, -250, 200, 180, 270), line([100, -450], [290, -450]), bend([290, -450], [1, 0], [440, -OZ], [1, 0])), down),
};
const merge = (main, side, stem) => ({ stem: [stem, 0], legs: [[main, 1], [side, 1]] }), split = (stem, main, side) => ({ stem: [stem, 1], legs: [[main, 0], [side, 0]] });
export const POINTS = {
    SW: merge('m12', 'x2', 'm1'), S1: split('m1', 'm2', 's'), S2: merge('m2', 's', 'm3'), W3: merge('m3', 'w3', 'm4'), SE: split('m4', 'm5', 'x1'), F1: split('m5', 'm6', 'f1'), W1: merge('m6', 'w1', 'm7'),
    N1: split('m7', 'm8', 'n'), N2: merge('m8', 'n', 'm9'), F3: split('m9', 'm10', 'f3'), F2: split('m10', 'm11', 'f2'), W2: merge('m11', 'w2', 'm12'),
    OSW: split('o4', 'o1', 'x2'), MEND: merge('o1', 'v2', 'o2'), OSE: merge('o2', 'x1', 'o3'), OLD: split('o3', 'o4', 'v1'),
};
export const newRailway = () => createNet({ tracks: TRACKS, points: POINTS });
export const DEAD_ENDS = Object.freeze(['F1', 'F2', 'F3']), LOOPS = Object.freeze([{ id: 'south', into: 'S1', out: 'S2', tracks: ['m2', 's'], z: -Z + OUT / 2 }, { id: 'north', into: 'N1', out: 'N2', tracks: ['m8', 'n'], z: Z - OUT / 2 }]);
export const GAP = Object.freeze({ x: -100, z0: 10, z1: -70 });

/** Where the wagons wait: their front end, so far along their siding. */
export const WAGONS = Object.freeze([{ kind: 'sleeper', track: 'w3', s: 170 }, { kind: 'coal', track: 'w1', s: 205 }, { kind: 'sand', track: 'w2', s: 205 }].map(Object.freeze));
/** The stations in the order of the timetable: where the engine has to stand (its track, from and to along it), the platform beside it, the way out of it. */
export const STATIONS = Object.freeze([
    { id: 'central', name: 'Cellar Central', track: 'm2', from: 95, to: 300, at: [-215, -450], ry: 0 },
    { id: 'potato', name: 'Potato Halt', track: 'm11', from: 80, to: 270, at: [-710, -10], ry: Math.PI / 2 },
    { id: 'jam', name: 'Jam Junction', track: 'm8', from: 440, to: 632, at: [-215, 450], ry: Math.PI },
].map(Object.freeze));
export const START = Object.freeze({ track: 'm2', s: 250 });
/** Houses, trees and hills on the table: nobody can run into them, so they are no solids. [x, z, size, turn] */
export const HOUSES = Object.freeze([[60, -205, 1, 0.3], [150, -225, 0.9, -0.4], [30, 130, 1.05, 1.2], [140, 170, 0.95, 2.6], [250, 190, 1, 0.5], [-260, 170, 1, -0.6], [-350, 215, 0.85, 2.2], [-250, -190, 1, 1.9], [-370, -215, 0.9, 0.2], [470, 210, 0.9, -1.1], [430, -190, 0.85, 1.3]].map(Object.freeze));
export const TREES = Object.freeze([[330, 130, 1], [370, 250, 0.9], [90, 235, 0.8], [-30, 60, 0.9], [-20, -30, 1.1], [90, -110, 0.8], [190, -130, 0.9], [-190, 260, 1], [-400, 130, 0.9], [-560, -200, 0.9], [-450, -260, 0.8], [-180, -120, 1], [-190, 110, 0.8], [540, 120, 0.9], [560, 230, 0.8], [510, -250, 0.9], [-580, 230, 1], [830, -520, 1.2], [850, 560, 1.1], [-840, 540, 1.2], [-830, -560, 1.1], [0, 470, 0.8], [230, 485, 0.8], [360, -470, 0.8]].map(Object.freeze));

export const RAIL_MAP = {
    vehicle: 'train', caps: { soft: 370, last: 580 },
    arena: { id: 'toybox-railway', room: { min: [-TABLE.x, F, -TABLE.z], max: [TABLE.x, F + 620, TABLE.z] }, floor: F, ceiling: F + 620, flags: [], solids: [] },
    sky: { fogDensity: 0.00008, horizon: 0x1d1a22, background: 0x1d1a22, light: { fogDensity: 0.00008, ambient: 0.3, hemi: [0xffe6c4, 0x4a3c38, 0.62], sun: [0xffdcaa, 1.05], sunDir: [-0.24, 0.9, -0.32] } },
    starts: [[START.s - 330, F + 40, -Z, Math.PI / 2]],
    stages: [
        { kind: 'shunt', points: 28, target: 60, why: 'Your train needs three wagons: coal, sand and a sleeping car. Throw the points, and back up to each of them slowly, until it clicks.' },
        { kind: 'timetable', points: 28, target: 75, why: 'Stop at three stations and take the passengers on. The mice on the handcar want your last wagon: throw the points behind you, and they go to a siding.' },
        { kind: 'boss', points: 44, target: 150, why: 'The Late One has been behind time for years, and every lap he runs faster. Lead him onto the sidings until he slows down.', boss: { kind: 'late' } },
    ],
    toys: [[-480, F + 16, 122], [0, F + 16, Z - OUT], [710, F + 34, 220]],
};
