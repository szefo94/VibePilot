/**
 * What can be hit at the stream, as it was before its new looks: the parts every shot, hull and label is measured by (combat/hitShapes.js). What is drawn
 * over them is streamModels.js; a change here changes the game.
 *
 *   beaverHull = { body(boss, cloth), head(boss), arm(side), tail() } · fortHull = { hull(), rim(), hatch(), wheel() }
 *   trunkHull(i), propHull(), kegHull(), logHull(), stumpHull(), webHull()      each → parts
 * Nothing three.js is built when this module loads.
 */
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU, pick } from './spaceKit.js';

const BARK = 0x7a5636, BARK2 = 0x8c6540, DARK_BARK = 0x5a3f28, CUT = 0xe6c48e, FUR = 0x7b4a28, FUR2 = 0x9a6338, BELLY = 0xc79460, TAIL = 0x3f3430, BLACK = 0x17171a, WHITE = 0xfaf7ee, RED = 0xd23b2e, YELLOW = 0xf3bd2c, STEEL = 0xb9c2c9, GREEN = 0x62a83e;
const cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), torus = (r, t, a = 8, b = 24, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc), HALF = Math.PI / 2, SIDES = [-1, 1];
/** A log between two points with pale cut ends. */
function stick(a, b, r, color = BARK, taper = 0.85) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), long = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const place = (g, y) => g.translate(0, y, 0).applyQuaternion(q).translate(...a);
    return [p(place(cyl(r * taper, r, long, 9), long / 2), color), p(place(cyl(r * taper * 0.86, r * 0.86, long + 0.8, 9), long / 2), CUT)];
}

export const beaverHull = {
    body: (boss, cloth) => [
        p(ball(17, 26), FUR, 0, 19, 0, { sy: 1.12, sz: 0.95 }), p(ball(14, 22), BELLY, 0, 17, 5.4, { sy: 1.02, sz: 0.82 }), ...SIDES.flatMap(s => [p(ball(7, 16), FUR2, s * 9, 6, 5, { sz: 1.2, sy: 0.8 }), p(cushion(9, 2.6, 15, 1.3), TAIL, s * 9.4, 1.4, 11), ...[-3, 0, 3].map(x => p(ball(1.7, 8), TAIL, s * 9.4 + x, 1.4, 19))]),
        ...(boss ? [p(cyl(17.6, 16.4, 13, 28), cloth, 0, 11, 0.4), ...SIDES.map(s => p(rod([[s * 7, 16, 16], [s * 8, 28, 13.4], [s * 7, 36, 0], [s * 6, 24, -16]], 1.5, 18, 6), cloth)), ...SIDES.map(s => p(ball(1.7, 10), YELLOW, s * 7, 17, 17)), p(torus(17.4, 1.6, 8, 32), 0x6d4426, 0, 11, 0.4, { rx: HALF }), p(cushion(4, 11, 3, 1), 0x8d5a34, -17, 9, 6), p(cyl(1, 1, 13, 8), CUT, -17.4, 16, 6), p(cushion(7, 3.4, 3.4, 0.8), STEEL, -17.4, 22, 6)] : [p(torus(11.4, 2.5, 8, 26), cloth, 0, 31, 1.4, { rx: HALF }), p(cone(4, 9, 4), cloth, 0, 27, 14, { rx: Math.PI - 0.3 })]),
    ],
    head: boss => [
        p(ball(13, 24), FUR, 0, 8, 1, { sy: 0.92 }), p(ball(8, 18), FUR2, 0, 4.4, 10, { sx: 1.1, sy: 0.75, sz: 0.8 }), p(ball(3.2, 14), BLACK, 0, 8.2, 16.4, { sx: 1.25, sy: 0.8 }),
        ...SIDES.flatMap(s => [p(ball(4.2, 14), FUR2, s * 10.6, 17.4, -1, { sz: 0.6 }), p(ball(3.1, 14), WHITE, s * 5.2, 12.6, 10.6), p(ball(1.7, 10), BLACK, s * 4.9, 12.6, 13.2), p(cushion(6.4, 1.6, 2, 0.7), 0x4a2a14, s * 5.4, 16.8, 11.4, { rz: s * (boss ? 0.42 : -0.15) }), p(ball(4, 12), FUR2, s * 7.4, 3.4, 10), ...[0, 1].map(k => p(rod([[s * 7, 4 - k * 1.6, 13], [s * 14, 5 - k * 3, 13.6]], 0.22, 4, 4), WHITE))]),
        ...SIDES.map(s => p(cushion(3.3, boss ? 7.4 : 5.4, 1.8, 0.6), 0xfff1c8, s * 1.8, -2.4, 14.2)),
        ...(boss ? [p(new THREE.SphereGeometry(13.6, 26, 12, 0, TAU, 0, HALF), YELLOW, 0, 14, 0, { sy: 0.85 }), p(cyl(16.4, 16.8, 1.8, 30), YELLOW, 0, 14.2, 1.4), p(cushion(4.6, 3, 27, 1.4), 0xffd65a, 0, 25, 0), p(cushion(8, 6, 1.4, 0.6), WHITE, 0, 19.4, 12.4, { rx: -0.35 }), p(cyl(1.1, 1.1, 15, 6), RED, 13.4, 17, 3, { rx: HALF - 0.2 }), p(cone(1.1, 3, 6), CUT, 13.4, 18.6, 11, { rx: HALF - 0.2 })] : []),
    ],
    arm: s => [p(rod([[0, 0, 0], [s * 6, -7, 5], [s * 5, -10, 13]], 3.4, 10, 9), FUR), p(ball(4.2, 14), TAIL, s * 5, -10, 14.6)],
    tail: () => [p(ball(10, 22), TAIL, 0, 0, -20, { sx: 1.05, sy: 0.2, sz: 1.9 }), p(cyl(4, 6, 12, 12), FUR, 0, 0, -3, { rx: HALF }), ...[-3, -2, -1, 0, 1, 2, 3].map(k => p(cushion(16 - Math.abs(k) * 2.6, 0.6, 0.8, 0.3), 0x2a2220, 0, 1.9, -20 + k * 4.4, { ry: 0.35 })), ...[-3, -2, -1, 0, 1, 2, 3].map(k => p(cushion(16 - Math.abs(k) * 2.6, 0.6, 0.8, 0.3), 0x2a2220, 0, 1.9, -20 + k * 4.4, { ry: -0.35 }))],
};
export const trunkHull = i => [...stick([-52, 0, 0], [52, (i % 3) - 1, 0], 9.6 + (i % 3) * 1.4, [BARK, DARK_BARK, BARK2, 0x6b4c30][i % 4]), ...[0, 1, 2, 3].map(k => p(ball(9, 10), k % 2 ? 0x5d4630 : 0x6b5238, -42 + k * 27, 6, (k % 2) * 8 - 4, { sx: 1.7, sy: 0.6 })), ...[0, 1].flatMap(k => stick([-20 + k * 38, 4, 0], [-26 + k * 50, 20 - k * 5, 8], 2.6, BARK2)), ...(i % 2 ? [p(ball(6, 12), GREEN, 34, 10, 5, { sy: 0.5 }), p(ball(5, 12), 0x7fbe4a, 40, 8, 9, { sy: 0.5 })] : [])];
/** Its foot is 46 below the origin. */
export const propHull = () => [...stick([0, -46, 16], [0, 52, -10], 10, BARK2, 0.9), ...[-20, 2, 24].map((y, i) => p(cyl(11.4, 11.8, 11, 18), i % 2 ? WHITE : RED, 0, y, 16 - (y + 46) / 98 * 26, { rx: -0.26 })), p(cushion(26, 16, 2.4, 1), YELLOW, 0, 40, 6, { rx: -0.2 }), p(cushion(3, 8, 2.8, 0.6), BLACK, 0, 42, 6.6, { rx: -0.2 }), p(ball(1.8, 10), BLACK, 0, 35, 8.2)];
function lodge() {
    const out = [];
    for (let i = 0; i < 10; i++) out.push(...stick([(i - 4.5) * 10.6, -3, -62 + 6 * pick(i)], [(i - 4.5) * 10.6, -3, 62 - 6 * pick(i + 20)], 5.8, [BARK, BARK2, DARK_BARK][i % 3]));
    // A dome of branches and mud, a door, a window with a light in it, a crooked chimney
    out.push(p(new THREE.SphereGeometry(44, 30, 14, 0, TAU, 0, HALF), 0x5d4630, 0, 0, 0, { sy: 1.12 }));
    for (let i = 0; i < 74; i++) { const a = i * 2.4, h = 0.06 + 0.8 * pick(i + 3), r = 46 * Math.cos(h * 1.2), y = 50 * Math.sin(h * 1.25), turn = a + 0.9 + pick(i) * 1.2, l = 13 + 13 * pick(i + 40); out.push(...stick([Math.sin(a) * r - Math.cos(turn) * l, y - 3, Math.cos(a) * r + Math.sin(turn) * l], [Math.sin(a) * r + Math.cos(turn) * l * 0.5, y + 5, Math.cos(a) * r - Math.sin(turn) * l * 0.5], 2.2 + 2.2 * pick(i + 7), [BARK, BARK2, DARK_BARK, 0x94704a][i % 4])); }
    for (let i = 0; i < 9; i++) out.push(p(ball(8, 10), [GREEN, 0x7fae4a, 0x4f8f45][i % 3], Math.sin(i * 2.1) * 35, 26 + 12 * pick(i), Math.cos(i * 2.1) * 35, { sy: 0.45 }));
    out.push(p(cushion(24, 30, 6, 3), 0x3f6d62, 0, 16, 43, { rx: -0.12 }), p(torus(12, 2.6, 8, 20, Math.PI), CUT, 0, 28, 44), p(ball(1.8, 10), YELLOW, 7, 16, 47), p(cushion(30, 9, 2.4, 1), CUT, 0, 47, 36, { rx: -0.6 }));
    out.push(p(cyl(5.4, 7, 34, 14), 0x9a5a48, -24, 56, -14, { rz: 0.12 }), p(cyl(7.4, 7.4, 4, 14), 0x7d4436, -26, 73, -14, { rz: 0.12 }));
    return out;
}
export const fortHull = {
    hull: lodge,
    rim: () => [p(torus(17, 3.4, 8, 26), CUT, 0, 0, 0, { rx: HALF }), p(cyl(16, 16, 1, 24), 0x1d1712, 0, -1.5)],
    hatch: () => [...[-2, -1, 0, 1, 2].map(k => p(cushion(7, 3.4, 34 - Math.abs(k) * 4, 1.2), [BARK2, CUT][Math.abs(k) % 2], k * 7, 2, 17)), p(cushion(34, 2.6, 5, 1), DARK_BARK, 0, 4.4, 8), p(cushion(34, 2.6, 5, 1), DARK_BARK, 0, 4.4, 26)],
    wheel: () => [p(cyl(3, 3, 64, 12), DARK_BARK, 0, 0, 0, { rz: HALF }), ...Array.from({ length: 8 }, (_, i) => p(cushion(54, 14, 3, 1), i % 2 ? RED : CUT, 0, Math.cos(i / 8 * TAU) * 17, Math.sin(i / 8 * TAU) * 17, { rx: i / 8 * TAU })), ...SIDES.map(s => p(torus(17, 1.8, 8, 28), BARK, s * 25, 0, 0, { ry: HALF }))],
};
export const kegHull = () => [p(cyl(11, 11, 34, 22), 0xc9803a, 0, 0, 0, { rx: HALF }), p(ball(13, 20), 0xd68f45, 0, 0, 0, { sz: 1.15 }), ...[-12, -5, 5, 12].map(z => p(torus(z % 12 ? 13.1 : 12.2, 1.2, 8, 26), STEEL, 0, 0, z)), p(cyl(3, 3, 3, 12), RED, 0, 13, 0)];
export const logHull = () => [...stick([-34, 0, 0], [34, 0, 0], 9.5, BARK, 0.95), ...stick([12, 4, 0], [20, 20, 6], 2.8, BARK2), p(ball(6, 12), GREEN, -14, 8, 3, { sy: 0.4 })];
export const stumpHull = () => [p(cyl(17, 22, 44, 16), BARK, 0, -14), p(cyl(15.6, 15.6, 1.4, 20), CUT, 0, 8.4), ...[4, 8, 12].map(r => p(torus(r, 0.4, 5, 22), 0xc79a5c, 0, 9.2, 0, { rx: HALF })), ...[0, 1, 2, 3].map(k => p(rod([[Math.sin(k * 1.6) * 16, -22, Math.cos(k * 1.6) * 16], [Math.sin(k * 1.6) * 30, -34, Math.cos(k * 1.6) * 30]], 5, 5, 8), DARK_BARK))];
export const webHull = () => { const out = SIDES.flatMap(s => [p(cyl(1.6, 2.2, 110, 8), 0x7a9448, s * 44, 8, 0, { rz: s * 0.05 }), p(cushion(7, 24, 7, 3.4), 0x6b4526, s * 46, 66, 0)]), spokes = 11, spot = (a, r) => [Math.sin(a) * r, 26 + Math.cos(a) * r * 0.86, 0]; for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; out.push(p(rod([[0, 26, 0], spot(a, 42)], 0.55, 3, 4), 0xffffff)); for (let k = 1; k < 6; k++) out.push(p(rod([spot(a, k * 7.4), spot(a + TAU / spokes / 2, k * 6.9), spot(a + TAU / spokes, k * 7.4)], 0.42, 4, 4), 0xf2f8ff)); } return out; };
