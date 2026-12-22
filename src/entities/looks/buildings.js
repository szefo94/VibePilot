/**
 * How buildings look (core/skins.js): the enemy's bases — hangars, airport, watchtowers, gates — and the villages,
 * ruins, lighthouses and sea stacks of the islands. Drawn over the plain models they collide with, in their units.
 */
import { skin } from '../../core/loft.js';
import { ARMOUR, BRICKS, CLOTH, CONCRETE, CORRUGATED, GLASS, GLOW, LAMP, MATT, METAL, P, PAINT, PLAIN, Pm, ROCK, around, at, ball, bar, boxAt, brick, lazyLook, look, mark, slabX, slabZ, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';

const SIDES = [-1, 1];
const STEEL = 0x74777a, STEEL_D = 0x3b3e41, SOOT = 0x1a1a1a, RUST = 0x8a5532, RED = 0xb92c20, YELLOW = 0xe3b22c, WHITE = 0xe9e7dd, PANE = 0x274a58, CEMENT = 0xa5a294, TIN = 0x8e9a8a, TIN_D = 0x5f6b60, SAND = 0xb7a678, WOOD = 0x86673f, WOOD_D = 0x5d452a;
/** A profile for turned() with a ring every `step` of height, so bands of colour have edges to end on. */
const banded = (points, step) => points.flatMap(([r, y], i) => { const next = points[i + 1]; if (!next || next[1] - y < step) return [[r, y]]; const n = Math.round((next[1] - y) / step); return Array.from({ length: n }, (_, k) => [r + ((next[0] - r) * k) / n, y + ((next[1] - y) * k) / n]); });
const FLOOR = [0.02, 0.95, 0, 4, 0.35, 0];

// --- Hangars (unscaled) ---------------------------------------------------------------------------------------------------------------
/** Sliding doors `w` wide in all, `h` high, open by `gap` in the middle; the front is at z. */
const doors = (w, h, z, y0, gap) => [
    P(boxAt(w, h, 0.3, 0, y0 + h / 2, z - 0.5), SOOT, PLAIN),
    ...SIDES.flatMap(s => [0, 1].flatMap(i => { const dw = w / 4, x = s * (gap / 2 + dw * (i + 0.5) * (1 - gap / w) + i * 0.15), zz = z + 0.28 - i * 0.22; return [P(boxAt(dw, h, 0.18, x, y0 + h / 2, zz), TIN_D, CORRUGATED), P(boxAt(dw * 0.94, 0.25, 0.24, x, y0 + h * 0.5, zz), STEEL_D, ARMOUR), Pm(at(mark('windows', dw * 0.8, 1), x, y0 + h * 0.8, zz + 0.12), TIN_D), P(boxAt(0.16, h, 0.24, x + dw / 2, y0 + h / 2, zz), STEEL_D, ARMOUR)]; })),
    P(boxAt(w + 1.4, 0.7, 0.9, 0, y0 + h + 0.35, z + 0.15), STEEL_D, ARMOUR), Pm(at(mark('hazard', w / 4, 0.6), -w * 0.375, y0 + h + 0.35, z + 0.62), YELLOW), Pm(at(mark('hazard', w / 4, 0.6), -w * 0.125, y0 + h + 0.35, z + 0.62), YELLOW), Pm(at(mark('hazard', w / 4, 0.6), w * 0.125, y0 + h + 0.35, z + 0.62), YELLOW), Pm(at(mark('hazard', w / 4, 0.6), w * 0.375, y0 + h + 0.35, z + 0.62), YELLOW),
    ...SIDES.map(s => P(at(ball(0.35), s * (w / 2 + 0.9), y0 + h + 0.4, z + 0.4), 0xff5030, LAMP)),
];
/** Oil drums and crates beside the door. */
const clutter = (x, z) => [...[[0, 0], [0.95, 0.2], [0.45, 0.9]].map(([dx, dz], i) => P(at(tubeY(0.42, 0.42, 1.2, 12), x + dx, 0.8, z + dz), [RED, 0x3f6486, YELLOW][i], METAL)), P(brick(1.4, 1.1, 1.4, x + 0.3, 0.75, z - 1.6, 0.06), 0xa07d46, CLOTH), P(brick(1.0, 0.8, 1.0, x + 0.2, 1.7, z - 1.7, 0.05), 0x8a6a3a, CLOTH)];
export const archHangarLook = lazyLook(() => {
    const r = 12, len = 44, seg = 24, arc = (rr, z, from = 0) => Array.from({ length: seg + 1 - 2 * from }, (_, k) => { const a = Math.PI - ((k + from) / seg) * Math.PI; return [rr * Math.cos(a), rr * Math.sin(a), z]; });
    const shell = []; for (let i = 0; i <= 12; i++) shell.push(arc(r, len / 2 - (i / 12) * len));
    const face = z => skin([arc(r - 0.05, z), arc(r - 0.05, z).map(() => [0, 0, z])], { closed: false, flip: z < 0 });
    return [
        P(skin(shell, { closed: false, flip: true }), ([, y], n, k) => (k === 11 || k === 12 ? TIN_D : y < 1.6 ? RUST : TIN), CORRUGATED),
        ...[-21.6, -14.4, -7.2, 0, 7.2, 14.4, 21.6].flatMap(z => [P(skin([arc(r + 0.35, z + 0.3), arc(r + 0.35, z - 0.3)], { closed: false, flip: true }), STEEL_D, ARMOUR), ...[0.3, -0.3].map(d => P(skin([arc(r + 0.35, z + d), arc(r - 0.1, z + d)], { closed: false, flip: d > 0 }), STEEL_D, ARMOUR))]),
        P(face(len / 2), TIN_D, CORRUGATED), P(face(-len / 2), TIN_D, CORRUGATED), ...doors(17.4, 7.4, len / 2 + 0.2, 0.1, 4.2),
        Pm(at(mark('star', 3, 3), 0, 9.7, len / 2 + 0.06), RED), P(at(tubeX(1.1, 1.1, 0.5, 16), 0, 0, 0).rotateY(Math.PI / 2).translate(-5.4, 9.3, len / 2), STEEL, METAL), Pm(at(mark('grille', 1.6, 1.6), -5.4, 9.3, len / 2 + 0.28), STEEL_D), P(at(tubeX(1.1, 1.1, 0.5, 16), 0, 0, 0).rotateY(Math.PI / 2).translate(5.4, 9.3, len / 2), STEEL, METAL), Pm(at(mark('grille', 1.6, 1.6), 5.4, 9.3, len / 2 + 0.28), STEEL_D),
        ...[-14, 0, 14].flatMap(z => [P(at(tubeY(0.7, 0.9, 1.3, 14), 0, r + 0.5, z), STEEL, METAL), P(at(turned([[1.1, 0], [0.9, 0.35], [0.02, 0.6]], 14), 0, r + 1.1, z), STEEL_D, METAL)]),
        ...SIDES.flatMap(s => [P(boxAt(0.7, 1.0, len, s * 12.1, 0.5, 0), CEMENT, CONCRETE), ...[-15, -5, 5, 15].map(z => P(at(boxAt(0.2, 1.3, 2.6, 0, 0, 0).rotateZ(-s * 0.36 + (s > 0 ? 0.7 : -0.7)), s * 11.1, 4.9, z), 0xffd98a, GLOW))]), // skylights
        P(boxAt(28, 0.2, 14, 0, 0.1, len / 2 + 7), CEMENT, FLOOR), P(at(new THREE.BoxGeometry(0.35, 0.04, 13), 0, 0.22, len / 2 + 7), YELLOW, PLAIN), ...clutter(11, len / 2 + 2.6),
    ].flat();
}, { tile: 6 });
export const boxHangarLook = lazyLook(() => [
    P(boxAt(28, 1, 44, 0, 0.5, 0), CEMENT, FLOOR), P(boxAt(24, 10, 40, 0, 6, 0), TIN, CORRUGATED), P(boxAt(24.3, 1.8, 40.3, 0, 1.9, 0), 0x9c5f4a, BRICKS),
    // A saw-tooth roof with glazed faces instead of a plain gable, inside the old ridge
    P(slabZ([[-13, 10.9], [13, 10.9], [13, 12.1], [-13, 12.1]], 42, 0.1), TIN_D, ARMOUR),
    ...[-14, -4.7, 4.7, 14].flatMap(z => [P(slabX([[z - 4.4, 12], [z + 4, 12], [z + 3.4, 15.2]], 24.6, 0.05), RUST, CORRUGATED), P(at(boxAt(22, 2.2, 0.1, 0, 0, 0).rotateX(-0.19), 0, 13.5, z + 3.86), 0x9fd0e0, GLASS), ...[-8, -4, 0, 4, 8].map(x => P(at(boxAt(0.2, 2.3, 0.16, 0, 0, 0).rotateX(-0.19), x, 13.5, z + 3.88), STEEL_D))]),
    ...[-11.6, 11.6].map(x => P(boxAt(0.6, 10, 0.5, x, 6, 20.2), STEEL_D, ARMOUR)), ...doors(18, 8, 20.35, 1, 3.6), Pm(at(mark('thirteen', 2.6, 2), 0, 10.4, 20.1).translate(-10.3, -1.6, 0), TIN), Pm(at(mark('star', 1.7, 1.7), 10.3, 8.8, 20.1), RED),
    ...SIDES.flatMap(s => [...[-13, -6.5, 0, 6.5, 13].map(z => P(boxAt(0.12, 1.5, 4.6, s * 12.1, 8.6, z), PANE, GLASS)), ...[-16.3, -9.7, -3.2, 3.2, 9.7, 16.3].map(z => P(boxAt(0.5, 10, 0.5, s * 12.1, 6, z), STEEL_D, ARMOUR)), P(at(tubeY(0.14, 0.14, 10, 8), s * 12.35, 6, 19), STEEL, METAL)]),
    P(boxAt(2.2, 1.7, 3, 13.1, 1.9, -6), STEEL, ARMOUR), Pm(at(mark('grille', 2.4, 1.4).rotateY(Math.PI / 2), 14.22, 1.9, -6), STEEL_D), P(boxAt(30, 0.2, 12, 0, 0.1, 28), CEMENT, FLOOR), P(at(new THREE.BoxGeometry(0.35, 0.04, 11.6), 0, 0.22, 28), YELLOW, PLAIN), ...clutter(-12.4, 23),
].flat(), { tile: 5 });

// --- Airport (unscaled) ---------------------------------------------------------------------------------------------------------------------
const paint = (w, d, x, z, c = WHITE, turn = 0) => P(at(new THREE.BoxGeometry(w, 0.04, d).rotateY(turn), x, 0.29, z), c, [0.03, 0.9, 0, 4, 0.3, 0]);
export const runwayLook = lazyLook(() => [
    ...Array.from({ length: 10 }, (_, i) => P(boxAt(40, 0.5, 20.02, 0, 0, -90 + i * 20), i % 3 === 1 ? 0x46474a : 0x404144, FLOOR)),
    ...[-18.5, 18.5].map(x => paint(0.8, 200, x, 0)), ...Array.from({ length: 8 }, (_, i) => paint(0.9, 7, 0, -70 + i * 20)), ...SIDES.flatMap(s => Array.from({ length: 8 }, (_, i) => paint(1.6, 11, -13.3 + i * 3.8, s * 92))), ...SIDES.flatMap(s => SIDES.map(x => paint(4, 12, x * 7, s * 70))),
    ...SIDES.flatMap(s => [0, 1, 2].flatMap(k => SIDES.map(x => P(at(new THREE.BoxGeometry(0.4, 0.03, 26 - k * 7).rotateY(x * 0.01), x * (5 + k), 0.265, s * (56 - k * 4)), 0x1d1d1e, PLAIN)))), // tyre marks
    Pm(at(mark('thirteen', 7, 8).rotateX(-Math.PI / 2), 0, 0.29, 81), 0x404144), Pm(at(mark('seven', 6, 8).rotateX(-Math.PI / 2).rotateY(Math.PI), 0, 0.29, -81), 0x404144),
    ...SIDES.flatMap(s => Array.from({ length: 11 }, (_, i) => P(at(ball(0.35, 1, 0.8, 1, 8, 5), s * 19.5, 0.4, -98 + i * 19.6), i === 0 ? RED : i === 10 ? 0x40ff70 : 0xfff0c0, LAMP))), // edge lights
    P(boxAt(12, 0.45, 60, 26, -0.02, -12), 0x55575a, FLOOR), P(at(new THREE.BoxGeometry(0.5, 0.04, 60), 26, 0.23, -12), YELLOW, PLAIN), Pm(at(mark('helipad', 9, 9).rotateX(-Math.PI / 2), 26, 0.23, 12), 0x55575a), ...[-38, -30].map(z => P(at(new THREE.BoxGeometry(8, 0.04, 0.4).rotateY(0.4), 27, 0.23, z), YELLOW, PLAIN)),
].flat(), { tile: 9 });
export const terminalLook = lazyLook(() => {
    const parts = [
        P(boxAt(12, 7, 16, 25, 3.5, 2), 0xd9d3c0, CONCRETE), P(boxAt(12.3, 0.8, 16.3, 25, 0.4, 2), 0x6e6a60, CONCRETE), P(boxAt(13.6, 0.5, 17.6, 25, 7.25, 2), 0x6e6a60, CONCRETE), P(boxAt(12.8, 0.9, 16.8, 25, 7.8, 2), 0xd9d3c0, CONCRETE), P(boxAt(12, 0.1, 16, 25, 7.9, 2), 0x55575a, MATT),
        // Glass front, both storeys, behind mullions
        P(boxAt(12.12, 1.9, 15, 25, 5.2, 2), 0x3c7488, GLASS), P(boxAt(12.12, 1.9, 15, 25, 2.2, 2), 0x3c7488, GLASS), ...Array.from({ length: 8 }, (_, i) => P(boxAt(12.3, 5.4, 0.18, 25, 3.7, -5 + i * 2), 0xf3f1ea)), P(boxAt(9, 1.9, 16.12, 25, 5.2, 2), 0x3c7488, GLASS), ...[-3, 0, 3].map(x => P(boxAt(0.18, 5.4, 16.3, 25 + x, 3.7, 2), 0xf3f1ea)),
        P(boxAt(2.4, 0.2, 6, 18.4, 3.7, 2), RED), ...[-0.5, 4.5].map(z => P(bar([17.5, 0, z], [17.5, 3.7, z], 0.1), STEEL, METAL)), P(boxAt(0.1, 2.6, 2.6, 18.9, 1.5, 2), 0x9fd0e0, GLASS), // canopy and door
        P(brick(3, 1.7, 3, 25, 9.1, 7, 0.1), STEEL, ARMOUR), Pm(at(mark('grille', 2.4, 1.3), 25, 9.1, 8.52), STEEL), P(at(tubeY(0.7, 0.7, 0.3, 16), 24, 10.05, 7), SOOT, METAL), P(at(tubeY(0.7, 0.7, 0.3, 16), 26, 10.05, 7), SOOT, METAL), P(at(turned([[0.02, 0], [0.7, 0.2], [1.2, 0.7], [1.12, 0.7], [0.6, 0.28], [0.02, 0.1]], 18).rotateX(0.8), 22.2, 8.5, -2.5), WHITE), P(brick(2, 1.1, 4, 27.5, 8.5, -1.5, 0.1), TIN, ARMOUR),
    ];
    for (const z of [-8, -2]) parts.push( // fuel tanks with a stair winding round
        P(at(turned([[2.6, 0], [2.6, 6.6], [2.2, 7.0], [0.02, 7.25]], 26), 36, 0, z), WHITE, PAINT), P(at(tubeY(2.64, 2.64, 1.0, 26, true), 36, 4.6, z), z < -5 ? RED : YELLOW, PAINT), ...[0.1, 6.5].map(y => P(at(new THREE.TorusGeometry(2.66, 0.08, 5, 26).rotateX(Math.PI / 2), 36, y, z), STEEL_D, METAL)),
        ...Array.from({ length: 13 }, (_, i) => { const a = 1 + i * 0.22; return P(boxAt(0.7, 0.07, 0.4, 0, 0, 0).translate(2.95, 0, 0).rotateY(a).translate(36, 0.5 + i * 0.5, z), STEEL_D, METAL); }), Pm(at(mark('bolt', 1.6, 1.6).rotateY(-Math.PI / 2), 33.38, 2.3, z), WHITE));
    parts.push(P(bar([36, 0.4, -5.4], [36, 0.4, -4.6], 0.18), RUST, METAL), P(bar([31, 0.4, -5], [36, 0.4, -5], 0.18), RUST, METAL));
    return parts;
}, { tile: 5 });
export const controlTowerLook = lazyLook(() => [
    P(turned(banded([[3.5, 0], [3.2, 2], [2.5, 10], [2.4, 16], [2.3, 22], [2.7, 26], [4.4, 28.6], [4.9, 29.4], [4.9, 30], [0.02, 30]], 2), 24), ([, y]) => (y > 28.6 ? 0x6e6a60 : (y > 20 && y < 24) || (y > 12 && y < 16) ? RED : y > 16 && y < 20 ? WHITE : 0xd9d3c0), CONCRETE),
    P(turned([[3.9, 30], [4.7, 33.8]], 10), 0x3c7488, GLASS), ...around(10, () => bar([0, 30, 3.95], [0, 33.8, 4.75], 0.12)).map(g => P(g, 0xf3f1ea)), P(turned([[5.3, 33.8], [5.4, 34.2], [4.6, 34.7], [0.02, 34.9]], 24), 0x6e6a60, CONCRETE), P(at(tubeY(1.8, 2.2, 1.2, 14), 0, 30.6, 0), STEEL_D),
    P(at(new THREE.TorusGeometry(5.3, 0.06, 5, 28).rotateX(Math.PI / 2), 0, 31.0, 0), YELLOW, METAL), P(at(new THREE.TorusGeometry(5.3, 0.06, 5, 28).rotateX(Math.PI / 2), 0, 30.5, 0), YELLOW, METAL), P(at(tubeY(5.35, 5.35, 0.14, 24), 0, 29.95, 0), STEEL_D), ...around(12, () => bar([0, 30, 5.3], [0, 31, 5.3], 0.05, 0.05, 4)).map(g => P(g, YELLOW, METAL)),
    P(bar([0, 34.8, 0], [0, 39.4, 0], 0.12, 0.05), STEEL_D, METAL), P(at(new THREE.BoxGeometry(3.8, 0.9, 0.2, 6, 2), 0, 36.2, 0.2), RED, METAL), P(at(ball(0.16), 0, 39.4, 0), 0xff3020, LAMP), P(at(ball(0.7), 2.4, 35.5, 1.6), WHITE), ...SIDES.map(s => P(bar([s * 3, 34.7, -2], [s * 3, 37.2, -2], 0.05), SOOT)),
    ...[4, 8, 12, 16, 20, 24].map(y => P(boxAt(0.8, 1.2, 0.3, 0, y, 2.75 + (y < 10 ? (10 - y) * 0.09 : 0)), PANE, GLASS)), P(boxAt(1.8, 2.6, 0.5, 0, 1.3, 3.3), RED),
].map(({ geo, color, finish }) => P(geo.translate(25, 0, -25), color, finish)), { tile: 4 });

// --- The wire: watchtower, gate, booth, sandbags ---------------------------------------------------------------------------------------------------
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const TIMBER = [0.03, 0.9, 0, 5, 1, 0];
export const watchtowerLook = lazyLook(() => [
    ...CORNERS.map(([sx, sz]) => P(bar([sx * 2.7, 0, sz * 2.7], [sx * 2.0, 12.4, sz * 2.0], 0.3, 0.22, 8), WOOD, TIMBER)), ...CORNERS.map(([sx, sz]) => P(brick(0.9, 0.5, 0.9, sx * 2.7, 0.1, sz * 2.7), CEMENT, CONCRETE)),
    ...[1.2, 5, 8.8].flatMap((y, i) => { const r = 2.62 - i * 0.22, q = r - 0.2; return [0, 1, 2, 3].flatMap(k => [bar([-r, y, r], [q, y + 3.4, q], 0.1), bar([r, y, r], [-q, y + 3.4, q], 0.1), bar([-r, y, r], [r, y, r], 0.1)].map(g => P(g.rotateY((k * Math.PI) / 2), WOOD_D, TIMBER))); }), // crossed braces
    P(boxAt(6.4, 0.22, 6.4, 0, 12.3, 0), WOOD_D, TIMBER), ...Array.from({ length: 8 }, (_, i) => P(boxAt(0.74, 0.12, 6.5, -2.8 + i * 0.8, 12.5, 0), i % 2 ? WOOD : 0x937148, TIMBER)),
    ...[0, 1, 2, 3].flatMap(k => [P(boxAt(6.2, 1.0, 0.12, 0, 13.1, 3.05), k % 2 ? 0x6b7a4c : 0x5d6c40, CORRUGATED), P(boxAt(6.4, 0.12, 0.2, 0, 13.65, 3.05), WOOD_D, TIMBER)].map(q => P(q.geo.rotateY((k * Math.PI) / 2), q.color, q.finish))), ...[-2, -1, 0, 1, 2].map((i) => P(at(ball(0.42, 1.2, 0.6, 0.8, 8, 6), i * 1.05, 13.85, 3.05), SAND, CLOTH)),
    ...CORNERS.map(([sx, sz]) => P(boxAt(0.2, 2.6, 0.2, sx * 2.9, 13.9, sz * 2.9), WOOD, TIMBER)), P(at(new THREE.ConeGeometry(4.9, 1.7, 4, 5).rotateY(Math.PI / 4), 0, 16.0, 0), 0x6c4a34, CORRUGATED), P(at(tubeY(0.12, 0.2, 0.7, 8), 0, 17, 0), STEEL_D),
    // Ladder, searchlight, a guard with a rifle, a megaphone
    ...SIDES.map(s => P(bar([s * 0.35 - 0.8, 0, -3.5], [s * 0.35 - 0.8, 12.6, -3.05], 0.07), WOOD, TIMBER)), ...Array.from({ length: 16 }, (_, i) => P(at(tubeX(0.05, 0.05, 0.7, 6), -0.8, 0.6 + i * 0.77, -3.48 + i * 0.027), WOOD_D, TIMBER)),
    P(at(tubeZ(0.62, 0.42, 0.9, 16), 0, 13.5, 1.9), STEEL_D, METAL), P(at(tubeZ(0.54, 0.54, 0.06, 16), 0, 13.5, 2.36), 0xfff4cc, LAMP), P(bar([0, 12.6, 1.8], [0, 13.2, 1.8], 0.1), STEEL_D, METAL), P(at(tubeY(0.26, 0.3, 1.0, 10), -1.5, 13.4, 0.6), 0x59663c, CLOTH), P(at(ball(0.2), -1.5, 14.1, 0.6), 0xd0a07a), P(at(ball(0.25, 1, 0.7, 1), -1.5, 14.2, 0.6), 0x3f4a2c), P(bar([-1.5, 13.6, 0.6], [-1.2, 13.9, 1.7], 0.04), SOOT, METAL), P(at(tubeZ(0.4, 0.1, 0.6, 12), 2.2, 15, 3.1), 0xb9bdb8, METAL),
], { tile: 2.6 });
export const gatePillarLook = lazyLook(() => [...[0, 1, 2, 3, 4].map(i => P(brick(1.36, 1.24, 1.36, 0, 0.62 + i * 1.25, 0, 0.1), i % 2 ? WHITE : RED, BRICKS)), P(brick(1.7, 0.24, 1.7, 0, 6.35, 0), CEMENT, CONCRETE), P(at(tubeY(0.3, 0.36, 0.2, 12), 0, 6.55, 0), STEEL_D), P(at(ball(0.3), 0, 6.8, 0), 0xffb52e, LAMP), Pm(at(mark('star', 0.95, 0.95), 0, 3.12, 0.69), RED)], { tile: 3 });
export const boomLook = lazyLook(() => [P(at(tubeZ(0.13, 0.2, 15.6, 12), 0, 0, 7.8), WHITE), ...Array.from({ length: 12 }, (_, i) => P(at(tubeZ(0.21 - i * 0.004, 0.215 - i * 0.004, 0.66, 12), 0, 0, 0.65 + i * 1.3), RED)), P(brick(0.7, 0.7, 0.9, 0, 0, -0.5, 0.08), STEEL_D, ARMOUR), P(at(ball(0.18), 0, 0.2, 15.5), 0xff4030, LAMP), ...[5, 9, 13].map(z => P(bar([0, 0, z], [0, -0.9, z], 0.03), STEEL))], { tile: 2 });
export const boothLook = lazyLook(() => [
    P(brick(3.6, 3.2, 3.6, 0, 1.6, 0, 0.08), 0xd8cfae, CONCRETE), P(boxAt(3.75, 0.7, 3.75, 0, 0.35, 0), 0x6b7a4c, BRICKS), P(boxAt(3.68, 1.0, 3.0, 0, 2.2, 0), PANE, GLASS), P(boxAt(3.0, 1.0, 3.68, 0, 2.2, 0), PANE, GLASS), ...[-1.5, 0, 1.5].flatMap(q => [P(boxAt(3.76, 1.1, 0.12, 0, 2.2, q), WHITE), P(boxAt(0.12, 1.1, 3.76, q, 2.2, 0), WHITE)]),
    P(brick(4.7, 0.3, 4.7, 0, 3.4, 0, 0.08), 0x4f5d3e, CORRUGATED), P(brick(1.1, 0.6, 1.1, 0.7, 3.85, 0.5, 0.08), STEEL, ARMOUR), P(bar([-1.6, 3.5, -1.6], [-1.6, 6, -1.6], 0.04), STEEL_D), P(boxAt(1, 2.2, 0.1, 1.0, 1.1, -1.84), WOOD_D, TIMBER), Pm(at(mark('hazard', 1.6, 0.5), 0, 0.9, 1.9), YELLOW),
], { tile: 2.6 });
export const sandbagLook = lazyLook(() => [0, 1, 2].flatMap(row => [-3, -1.5, 0, 1.5, 3].slice(row === 2 ? 1 : 0).map((x, i) => P(at(ball(0.62, 1.4, 0.62, 0.95, 10, 7), x + (row % 2) * 0.7 - (row === 2 ? 0.75 : 0.35), 0.36 + row * 0.6, (i % 2) * 0.12), [0xb9a878, 0xa99668, 0xc2b288][(i + row) % 3], CLOTH))), { tile: 1.6 });

// --- Civilians --------------------------------------------------------------------------------------------------------------------------------------------
const houses = new Map();
/** A house: `shape` its name, [w, h, d] its walls, in a wall and a roof colour. Front at +Z, base at y 0. */
export function houseLook(shape, [w, h, d], wall, roof) {
    const key = `${shape}|${wall}|${roof}`;
    if (houses.has(key)) return houses.get(key);
    const ridge = w * 0.45, lean = Math.atan2(ridge, w / 2 + 0.45), slope = Math.hypot(ridge, w / 2 + 0.45), tall = shape === 'tall', shutter = roof === 0x4f565f ? 0x3f6f8a : 0x4f7a4c;
    const pane = (x, y, z, turn) => [boxAt(1.0, 1.1, 0.06, 0, 0, 0), boxAt(1.24, 0.12, 0.14, 0, -0.6, 0.04), boxAt(1.2, 0.1, 0.1, 0, 0.6, 0), boxAt(0.07, 1.1, 0.1, 0, 0, 0), boxAt(0.34, 1.16, 0.07, -0.72, 0, 0.02), boxAt(0.34, 1.16, 0.07, 0.72, 0, 0.02)].map((g, i) => P(at(g.rotateY(turn), x, y, z), i === 0 ? PANE : i > 3 ? shutter : WHITE, i === 0 ? GLASS : PLAIN));
    const parts = [
        P(boxAt(w, h, d, 0, h / 2, 0), wall, CONCRETE), P(boxAt(w + 0.16, 0.7, d + 0.16, 0, 0.35, 0), 0x8a8478, BRICKS),
        ...SIDES.flatMap(s => [P(slabZ([[-w / 2, 0], [w / 2, 0], [0, ridge - 0.12]], 0.2).translate(0, h, s * (d / 2 - 0.1)), wall, CONCRETE), // gables
            P(new THREE.BoxGeometry(slope + 0.1, 0.22, d + 0.8).translate(0, 0.1, 0).rotateZ(-s * lean).translate(s * (w / 4 + 0.22), h + ridge / 2, 0), roof, BRICKS), // tiled slopes
            P(at(tubeZ(0.09, 0.09, d + 0.8, 8), s * (w / 2 + 0.5), h - 0.02, 0), 0x6a6e70, METAL), P(at(tubeY(0.07, 0.07, h, 6), s * (w / 2 + 0.14), h / 2, d / 2 - 0.2), 0x6a6e70, METAL)]),
        P(at(tubeZ(0.16, 0.16, d + 0.84, 8), 0, h + ridge + 0.12, 0), roof, BRICKS),
        P(brick(0.85, 2.0, 0.85, w * 0.22, h + ridge * 0.8, -d * 0.25, 0.04), 0x9c5f4a, BRICKS), P(brick(1.0, 0.16, 1.0, w * 0.22, h + ridge * 0.8 + 1.05, -d * 0.25, 0.03), CEMENT, CONCRETE), P(at(tubeY(0.14, 0.17, 0.4, 8), w * 0.22, h + ridge * 0.8 + 1.3, -d * 0.25), 0xa4533b),
        P(boxAt(1.15, 2.1, 0.12, 0, 1.15, d / 2 + 0.05), 0x7a4a2c, TIMBER), P(boxAt(1.45, 0.16, 0.2, 0, 2.28, d / 2 + 0.06), WHITE), ...SIDES.map(s => P(boxAt(0.14, 2.2, 0.2, s * 0.66, 1.15, d / 2 + 0.06), WHITE)), P(boxAt(1.7, 0.2, 0.9, 0, 0.1, d / 2 + 0.5), 0x8a8478, CONCRETE), P(at(boxAt(1.9, 0.1, 1.1, 0, 0, 0).rotateX(0.35), 0, 2.65, d / 2 + 0.5), roof, BRICKS), P(at(ball(0.12), 0.95, 2.1, d / 2 + 0.2), 0xffe0a0, LAMP),
        ...SIDES.flatMap(s => pane(s * w * 0.3, h * (tall ? 0.28 : 0.55), d / 2 + 0.04, 0)), ...SIDES.flatMap(s => [-0.25, 0.25].flatMap(f => pane(s * (w / 2 + 0.04), h * 0.55, f * d, s * Math.PI / 2))), P(at(new THREE.CircleGeometry(0.36, 12), 0, h + ridge * 0.45, d / 2 + 0.03), PANE, GLASS), ...pane(0, h * 0.55, -d / 2 - 0.04, Math.PI),
    ];
    if (tall) parts.push(...SIDES.flatMap(s => pane(s * w * 0.3, h * 0.74, d / 2 + 0.04, 0)), P(boxAt(w + 0.12, 0.2, d + 0.12, 0, h * 0.5, 0), WOOD_D, TIMBER), P(boxAt(2.6, 0.12, 1.0, 0, h * 0.53, d / 2 + 0.5), WOOD, TIMBER), P(boxAt(2.6, 0.08, 0.06, 0, h * 0.53 + 0.8, d / 2 + 1), WHITE), ...[-1.25, -0.6, 0, 0.6, 1.25].map(x => P(boxAt(0.06, 0.8, 0.06, x, h * 0.53 + 0.4, d / 2 + 1), WHITE)));
    if (shape === 'long') parts.push(P(brick(0.7, 0.8, 2.6, -w / 2 - 0.5, 0.4, 0, 0.05), WOOD, TIMBER), ...[0, 1, 2].flatMap(i => [0, 1].map(j => P(at(tubeX(0.17, 0.17, 0.75, 7), -w / 2 - 0.5, 0.95 + j * 0.3, -0.7 + i * 0.7 + j * 0.2), j ? 0xb08a5a : WOOD, TIMBER)))); // stacked logs
    if (shape === 'cottage') parts.push(...SIDES.flatMap(s => [P(boxAt(1.2, 0.26, 0.34, s * w * 0.3, h * 0.55 - 0.78, d / 2 + 0.24), WOOD_D, TIMBER), ...[-0.4, 0, 0.4].map((x, i) => P(at(ball(0.17, 1, 1, 1, 6, 5), s * w * 0.3 + x, h * 0.55 - 0.58, d / 2 + 0.24), [0xd8433a, 0xf2c230, 0xd86aa0][i], PLAIN))])); // window boxes
    const g = look(parts, { tile: 3 });
    houses.set(key, g);
    return g;
}
export const lighthouseLook = lazyLook(() => [
    P(turned(banded([[2.75, 0], [2.6, 0.6], [2.3, 2.7], [1.9, 6.9], [1.6, 11.1], [1.37, 15.3], [1.2, 19.5], [1.15, 21.4], [1.9, 22.1], [1.95, 22.4], [0.02, 22.4]], 1.4), 28), ([, y]) => (y > 21.6 ? STEEL_D : y < 0.6 ? 0x8a8478 : Math.floor((y + 1.5) / 4.2) % 2 ? 0xc9352a : 0xf1eee4), CONCRETE),
    P(at(new THREE.TorusGeometry(1.95, 0.05, 5, 24).rotateX(Math.PI / 2), 0, 23.3, 0), STEEL_D, METAL), P(at(new THREE.TorusGeometry(1.95, 0.04, 5, 24).rotateX(Math.PI / 2), 0, 22.85, 0), STEEL_D, METAL), ...around(12, () => bar([0, 22.3, 1.95], [0, 23.3, 1.95], 0.035, 0.035, 5)).map(g => P(g, STEEL_D, METAL)),
    P(at(tubeY(1.05, 1.05, 2.2, 10), 0, 23.5, 0), 0xcfe6ee, GLASS), P(at(ball(0.62, 1, 1.35, 1), 0, 23.5, 0), 0xfff0a8, LAMP), ...around(10, () => bar([0, 22.4, 1.08], [0, 24.6, 1.08], 0.05, 0.05, 5)).map(g => P(g, STEEL_D)), P(at(turned([[1.45, 0], [1.3, 0.25], [0.75, 0.95], [0.3, 1.5], [0.02, 1.7]], 20), 0, 24.6, 0), 0xb3261e, METAL), P(at(ball(0.2), 0, 26.4, 0), YELLOW, METAL), P(bar([0, 26.5, 0], [0, 27.6, 0], 0.03), STEEL_D),
    ...[5, 11, 17].map((y, i) => P(boxAt(0.7, 1.1, 0.3, 0, y, [2.05, 1.62, 1.28][i]), PANE, GLASS)), P(boxAt(1.2, 2.1, 0.5, 0, 1.2, 2.3), 0x3f6f8a, TIMBER),
    P(boxAt(4, 2.6, 3.2, 3.4, 1.3, 0), 0xf1eee4, CONCRETE), P(boxAt(4.1, 0.5, 3.3, 3.4, 0.25, 0), 0x8a8478, BRICKS), ...SIDES.map(s => P(new THREE.BoxGeometry(4.6, 0.16, 2.45).rotateX(s * 0.72).translate(3.4, 3.3, s * 0.85), 0x8b3d2c, BRICKS)), P(slabX([[-1.55, 2.6], [1.55, 2.6], [0, 3.95]], 3.9).translate(3.4, 0, 0), 0xf1eee4, CONCRETE), ...[2.4, 4.4].map(x => P(boxAt(0.9, 0.9, 0.1, x, 1.6, 1.62), PANE, GLASS)), P(brick(0.6, 1.5, 0.6, 4.6, 4, -0.5, 0.04), 0x9c5f4a, BRICKS),
], { tile: 3 });
/** A piece of a ruin in place of a plain box: a stub of wall with a broken top, or a fallen block. */
export const ruinPiece = (w, h, d, color) => P(h > 0.8 ? slabX([[-d / 2, -h / 2], [d / 2, -h / 2], [d * 0.42, h * 0.46], [0, h * 0.52], [-d * 0.46, h * 0.38]], w, 0.05) : brick(w, h, d, 0, 0, 0, 0.12), new THREE.Color(color).multiplyScalar(1.35).getHex(), BRICKS);

// --- Sea stack ------------------------------------------------------------------------------------------------------------------------------------------------
/** A weathered column h tall, r wide at the base, `rnd` its own random numbers: ledges, a wet foot with foam and weed, a turf cap with gulls. */
export function seaStackLook(h, r, rnd) {
    const seg = 22, n = 18, wob = Array.from({ length: seg }, () => 0.7 + rnd() * 0.55), rings = [], phase = rnd() * 7, lean = [(rnd() - 0.5) * r * 0.35, (rnd() - 0.5) * r * 0.35];
    const wide = wob.map((_, k) => (wob[(k + seg - 1) % seg] + wob[k] * 2 + wob[(k + 1) % seg]) / 4);
    let ledge = 1;
    for (let i = 0; i <= n; i++) {
        const t = i / n, bow = Math.sin(t * Math.PI); // it leans and bellies, but stands on its foot and ends at its top, as its collision cone does
        if (i % 3 === 0) ledge = 0.86 + rnd() * 0.22; // beds of rock three rings thick
        const q = r * (1 - 0.5 * t) * ledge * (t < 0.06 ? 1.12 : 1);
        rings.push(Array.from({ length: seg }, (_, k) => { const a = -(k / seg) * Math.PI * 2, w = wide[k] * (0.94 + rnd() * 0.12) * (1 + 0.1 * Math.sin(k * 0.86 + t * 5 + phase)); return [q * w * Math.cos(a) + lean[0] * bow, h * (t + (i && i < n ? (rnd() - 0.5) * 0.035 : 0)), q * w * Math.sin(a) + lean[1] * bow]; }));
    }
    const top = rings[n], parts = [
        P(skin(rings, { flip: true }), ([, y], [, ny]) => { const t = y / h; return t < 0.09 ? 0x3f4c46 : t < 0.14 ? 0x5b6a48 : ny > 0.45 && t > 0.5 ? 0x6f8a48 : t < 0.35 ? 0x7d7466 : (Math.floor(t * 17) % 3 ? 0xa3988a : 0xb8ae9c); }, ROCK),
        P(skin([top, top.map(([x, y, z]) => [x * 0.75, y + h * 0.035, z * 0.75]), top.map(([x, y, z]) => [x * 0.35, y + h * 0.055, z * 0.35]), top.map(() => [0, h * 1.06, 0])], { flip: true }), 0x6f9444, [0.02, 0.98, 0, 5, 1, 0]),
    ];
    for (let i = 0; i < 6; i++) { const a = rnd() * 7, q = r * (0.95 + rnd() * 0.25), s = r * (0.14 + rnd() * 0.14); parts.push(P(at(new THREE.DodecahedronGeometry(s, 0).rotateY(a), q * Math.cos(a), s * 0.4, q * Math.sin(a)), 0x3a4442, ROCK)); } // boulders at the foot
    for (let i = 0; i < 4; i++) { const a = rnd() * 7, q = r * 0.3 * rnd(); parts.push(P(at(ball(0.35, 0.7, 0.8, 1.5, 6, 5).rotateY(a), q * Math.cos(a), h * 1.05 + 0.4, q * Math.sin(a)), 0xf2f2ee, PLAIN)); }
    return look(parts, { tile: 7 });
}
