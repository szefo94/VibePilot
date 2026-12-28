/**
 * The toy shop's craft: a wind-up rocket of printed tin, off the shelf and not paid for yet. It fires sparks from its flint and, from
 * under the wings, party crackers.
 *
 * What moves: the key in its back turns, the quicker the faster it goes; the price tag flutters on its string; flaps and rudder; the
 * pilot, a tin man half out of his hatch, turns his head; the ring round its nose spins.
 */
import { at, ball, bar, boxAt, CHROME, CLOTH, GLASS, glowing, mark, MATT, P, pipe, PLASTIC, Pm, side, slabX, slabY, TIN, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';
import { pieces, rack, skinOf, to } from './craftKit.js';

const RED = 0xd8382c, CREAM = 0xf6e9c8, BLUE = 0x2d62b4, YELLOW = 0xf2bd32, STEEL = 0xc2ccd4, BRASS = 0xdcae48, DARK = 0x2a2b33, SKIN = 0xf0c49a, TAG = 0xff8a2a;
const lengthwise = points => turned(points, 34).rotateX(Math.PI / 2); // y of the outline becomes the way it flies
const NOZZLE = [[0, -0.05]];

/** Printed bands on the hull: what the tin was painted with, by how far along it is. */
const print = ([x, y, z], n, k) => (z > 3.7 ? RED : z > 3.35 ? YELLOW : z > 1.0 ? CREAM : z > 0.75 ? BLUE : z > -2.0 ? (y < -0.55 ? BLUE : CREAM) : z > -2.3 ? YELLOW : k % 2 ? RED : CREAM);
function hull() {
    return [
        P(lengthwise([[0.5, -4.1], [0.78, -3.5], [1.04, -2.3], [1.16, -1.0], [1.18, 0.2], [1.1, 1.6], [0.92, 2.9], [0.66, 3.9], [0.36, 4.7], [0.12, 5.15], [0, 5.2]]), print, TIN),
        ...[-2.15, 0.88, 3.5].map((z, i) => P(at(new THREE.TorusGeometry([1.08, 1.17, 0.79][i], 0.035, 8, 34), 0, 0, z), BRASS, CHROME)), P(at(ball(0.13), 0, 0, 5.24), YELLOW, PLASTIC),
        // The seam where the two halves are clipped together, and its tabs
        ...[-1, 1].map(s => P(boxAt(0.04, 0.05, 5.0, s * 1.15, -0.02, -0.4), STEEL, CHROME)), ...[-1, 1].flatMap(s => [-2.2, -1, 0.2, 1.4].map(z => P(boxAt(0.05, 0.16, 0.22, s * 1.13, 0, z), STEEL, CHROME))),
        // Portholes with printed faces
        ...[-1, 1].flatMap(s => [1.95, 0.0, -1.35].flatMap(z => { const r = z > 1 ? 1.03 : 1.14; return [P(at(tubeX(0.36, 0.36, 0.06, 24), s * r, 0.32, z), BRASS, CHROME), P(at(tubeX(0.28, 0.28, 0.08, 24), s * r, 0.32, z), 0x8fd0ee, GLASS), P(at(tubeX(0.17, 0.17, 0.1, 18), s * r, 0.29, z), SKIN, PLASTIC), ...[-1, 1].map(e => P(at(tubeX(0.026, 0.026, 0.12, 8), s * r, 0.34, z + e * 0.06), DARK, MATT))]; })),
        ...[-1, 1].map(s => Pm(at(mark('star', 0.8, 0.8).rotateY(s * Math.PI / 2), s * 1.2, -0.42, -0.6), RED)),
        // The hatch, a little windscreen, the flint guns on the shoulders
        P(at(new THREE.TorusGeometry(0.5, 0.07, 8, 26).rotateX(Math.PI / 2), 0, 1.08, 1.2), BRASS, CHROME), P(at(tubeY(0.46, 0.46, 0.05, 24), 0, 1.07, 1.2), DARK, MATT), P(at(boxAt(0.86, 0.42, 0.03, 0, 0.2, 0).rotateX(-0.5), 0, 1.02, 1.82), 0xcdeeff, GLASS),
        ...[-1, 1].flatMap(s => [P(at(tubeZ(0.11, 0.13, 1.9, 14), s * 1.3, -0.1, 2.3), STEEL, CHROME), P(at(tubeZ(0.17, 0.17, 0.14, 16), s * 1.3, -0.1, 3.2), BRASS, CHROME), P(boxAt(0.3, 0.14, 0.7, s * 1.18, -0.1, 1.7), RED, TIN)]),
        P(at(tubeZ(0.62, 0.5, 0.5, 26, true), 0, -0.05, -4.2), STEEL, CHROME), P(at(tubeZ(0.44, 0.44, 0.05, 22), 0, -0.05, -4.05), 0x241a16, MATT),
        P(slabX([[-1.7, 1.0], [-3.2, 0.8], [-4.1, 2.35], [-3.3, 2.35]], 0.1, 0.02), RED, TIN), ...[-1, 1].map(s => Pm(at(mark('seven', 0.7, 0.7).rotateY(s * Math.PI / 2), s * 0.062, 1.62, -3.12), CREAM)),
    ];
}
const wing = s => [
    P(side(s, slabY([[0, 1.7], [0, -2.3], [4.1, -3.2], [4.45, -2.9], [4.4, -1.9]], 0.12, 0.03)), ([x, , z]) => (Math.abs(x) > 3.5 ? YELLOW : z > 1.35 - Math.abs(x) * 0.82 - 0.42 ? CREAM : RED), TIN),
    ...[0, 1, 2, 3].map(k => P(side(s, boxAt(0.07, 0.15, 1.9 - k * 0.24, 0.7 + k * 0.75, 0, -1.0 - k * 0.3)), CREAM, TIN)), Pm(side(s, at(mark('roundel', 1.2, 1.2).rotateX(-Math.PI / 2), 1.5, 0.082, -1.2)), CREAM), P(side(s, at(tubeZ(0.13, 0.13, 1.5, 14), 4.45, 0, -2.4)), BLUE, TIN), P(side(s, at(ball(0.16), 4.45, 0, -1.6)), YELLOW, glowing(PLASTIC, 0.3)),
];
const flap = s => [P(side(s, slabY([[0.2, 0], [0.2, -0.62], [3.4, -0.62], [3.4, 0]], 0.1, 0.02)), BLUE, TIN)];
const key = () => [P(tubeY(0.09, 0.09, 0.9, 12), STEEL, CHROME), ...[-1, 1].flatMap(s => [P(at(new THREE.TorusGeometry(0.34, 0.1, 10, 24), s * 0.4, 0.72, 0), BRASS, CHROME)]), P(boxAt(0.3, 0.22, 0.14, 0, 0.55, 0), BRASS, CHROME)];
const pilot = () => [P(at(tubeY(0.3, 0.36, 0.5, 20), 0, 0.12, 0), BLUE, TIN), ...[-1, 1].map(s => P(pipe([[s * 0.3, 0.26, 0], [s * 0.46, 0.14, 0.24], [s * 0.26, 0.12, 0.44]], 0.085), BLUE, TIN)), P(at(new THREE.TorusGeometry(0.2, 0.035, 8, 20).rotateX(0.5), 0, 0.14, 0.48), DARK, PLASTIC), P(at(ball(0.07), 0, 0.2, 0.31), YELLOW, PLASTIC), P(pipe([[-0.2, 0.4, 0.12], [0, 0.34, 0.24], [0.2, 0.4, 0.12]], 0.09), RED, CLOTH)];
const head = () => [P(ball(0.29, 1, 1.08, 1, 22, 16), SKIN, TIN), P(at(new THREE.SphereGeometry(0.32, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 0.03, -0.02), RED, TIN), P(at(new THREE.TorusGeometry(0.32, 0.03, 8, 24).rotateX(Math.PI / 2), 0, 0.04, -0.02), CREAM, TIN), ...[-1, 1].flatMap(s => [P(at(tubeZ(0.1, 0.1, 0.06, 16), s * 0.115, 0.06, 0.28), BRASS, CHROME), P(at(tubeZ(0.075, 0.075, 0.08, 16), s * 0.115, 0.06, 0.28), 0x9fdcf4, GLASS)]), P(pipe([[-0.13, -0.1, 0.25], [0, -0.14, 0.28], [0.13, -0.1, 0.25]], 0.028), DARK, MATT)];
const tag = () => [P(bar([0, 0, 0], [0, -0.05, -0.8], 0.02), CREAM, MATT), P(at(slabY([[-0.34, -0.8], [0, -0.62], [0.34, -0.8], [0.34, -1.9], [-0.34, -1.9]], 0.03, 0.005), 0, -0.05, 0), TAG, MATT), ...[1.12, 1.38, 1.62].map((z, i) => P(boxAt([0.4, 0.46, 0.26][i], 0.05, 0.1, 0, -0.05, -z), DARK, MATT))];
const cracker = color => [P(tubeY(0.36, 0.36, 2.5, 20), color, PLASTIC), ...[-1, 1].flatMap(s => [P(at(tubeY(s > 0 ? 0.5 : 0.14, s > 0 ? 0.14 : 0.5, 0.9, 14, true), 0, s * 1.7, 0), CREAM, PLASTIC), P(at(tubeY(0.17, 0.17, 0.14, 14), 0, s * 1.27, 0), BRASS, CHROME)]), ...[-0.6, 0, 0.6].map(y => P(at(tubeY(0.375, 0.375, 0.12, 20), 0, y, 0), YELLOW, PLASTIC)), P(at(ball(0.16, 1, 1.6, 1), 0, 2.3, 0), color, PLASTIC)];

export function tinRocket() {
    const group = new THREE.Group(), skin = skinOf(), m = pieces(() => ({
        hull: { parts: hull() }, wingL: { parts: wing(1), at: [0.95, -0.3, 0.3] }, wingR: { parts: wing(-1), at: [-0.95, -0.3, 0.3] }, rudder: { parts: [P(slabX([[0, 0.1], [-0.5, 0.1], [-0.62, 1.35], [-0.1, 1.35]], 0.09, 0.02), BLUE, TIN)], at: [0, 0.95, -3.72] },
        key: { parts: key(), at: [0, 1.05, -0.9] }, pilot: { parts: pilot(), at: [0, 1.05, 1.15] }, head: { parts: head(), at: [0, 1.72, 1.15] }, tag: { parts: tag(), at: [0.35, 0.86, -2.6] },
        crown: { parts: Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return P(at(boxAt(0.14, 0.05, 0.34, 0, 0, 0), 0, 0.52, 0).rotateZ(a), i % 2 ? YELLOW : BLUE, TIN); }), at: [0, 0, 4.35] },
    }), skin, group), flaps = pieces(() => ({ L: { parts: flap(1), at: [0, 0, -2.42] }, R: { parts: flap(-1), at: [0, 0, -2.42] } }), skin, group); m.wingL.add(flaps.L); m.wingR.add(flaps.R);
    flaps.L.rotation.order = flaps.R.rotation.order = 'YXZ'; flaps.L.rotation.y = 0.215; flaps.R.rotation.y = -0.215;
    const crackers = rack([[1.9, -0.72, -0.6], [2.7, -0.72, -1.1], [3.5, -0.72, -1.6]], [RED, 0x2f9e4a, BLUE].map(cracker), skin, group);
    let t = 0, roll = 0, pitch = 0, yaw = 0, wound = 0;
    return {
        id: 'rocket', group, materials: [skin], ...crackers, tips: [5.4, -0.3, -2.1], guns: [[1.3, -0.1, 3.35], [-1.3, -0.1, 3.35]],
        nozzles: { at: NOZZLE.map(([x, y]) => [x, y, -4.5]), cones: [[0.42, 0xffa030], [0.24, 0xfff0b0]] },
        shot: { style: { color: [1, 0.8, 0.3], width: 0.42, length: 5 }, light: 0xffe08a, sound: 'cork' }, debris: [RED, CREAM, BLUE, YELLOW, STEEL, BRASS], engine: { turbine: 0.25, roar: 0.8, rate: 1.5 },
        step(dt, s, f) {
            t += s; roll = to(roll, f.roll, 0.2, dt); pitch = to(pitch, f.pitch, 0.2, dt); yaw = to(yaw, f.yaw, 0.15, dt); wound += s * (1.5 + 9 * f.speed + 5 * f.power);
            m.key.rotation.y = -wound; m.crown.rotation.z = wound * 0.6; m.rudder.rotation.y = -0.5 * yaw; flaps.L.rotation.x = 0.5 * (pitch - roll) + 0.4 * f.brake; flaps.R.rotation.x = 0.5 * (pitch + roll) + 0.4 * f.brake;
            m.wingL.rotation.z = 0.05 * f.turn + 0.012 * Math.sin(t * 31) * f.speed; m.wingR.rotation.z = -m.wingL.rotation.z;
            m.head.rotation.set(-0.3 * pitch, 0.8 * yaw + 0.3 * Math.sin(t * 0.6), -0.3 * roll); m.tag.rotation.set(0.35 + 0.25 * Math.sin(t * 13), 0.45 * Math.sin(t * 9) + 0.5 * yaw, 0.5 * Math.sin(t * 11));
        },
    };
}
