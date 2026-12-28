/**
 * The blanket fort's craft: a shuttle of cardboard boxes, parcel tape and kitchen rolls, its heat tiles drawn on with a
 * marker, a bear with a colander on his head at the controls. It fires corks and, from under the wings, felt pens.
 *
 * What moves: the flaps at the back of the wings and the rudder, the wings bend in a tight turn, the yoghurt-pot engines
 * swing and rattle with the power, the loose end of the tape flutters, the bear looks where he is flying.
 */
import { body, cap, ringZ } from '../../core/loft.js';
import { at, ball, bar, boxAt, CHROME, CLOTH, CORRUGATED, GLASS, mark, MATT, P, pipe, PLASTIC, Pm, sheet, side, slabX, slabY, tubeX, tubeY, tubeZ, WOOD } from '../../core/skins.js';
import { band, pieces, rack, skinOf, to } from './craftKit.js';

const CARD = 0xc6965c, PALE = 0xd8ae74, EDGE = 0x9c6e3c, TAPE = 0xe6cf98, RED = 0xd9382c, BLUE = 0x2c62c9, YELLOW = 0xf4c22f, INK = 0x2b2622, FOIL = 0xd4d9de, POT = 0xf3efe6, BEAR = 0x8f5a2e, SNOUT = 0xd9ad78;
const BOX = { w: 1.12, top: 0.95, bottom: -0.72, n: 14 };
const CARDBOARD = [0.03, 0.9, 0, CORRUGATED[3], 0.35, 0];
const cut = c => (p, [, ny]) => (Math.abs(ny) < 0.5 ? EDGE : c); // a sheet of card: brown where it was cut
const POTS = [[-0.6, -0.12], [0.6, -0.12], [0, 0.5]];

function hull() {
    const tiles = ([x, y, z], [, ny]) => {
        if (ny > -0.6) return CARD;
        const row = Math.floor(z * 1.7), k = Math.floor(x * 2.2 + (row % 2) * 0.5);
        return (k * 7 + row * 13) % 5 ? INK : CARD; // he ran out of ink here and there
    };
    const parts = [
        P(body([{ z: 2.9, ...BOX }, { z: -4, ...BOX }], { seg: 56, rings: 26 }), tiles, CARDBOARD), P(cap(ringZ(-4, BOX, 56)), EDGE, CARDBOARD),
        // The nose: a second box, folded down to a paper cup
        P(body([{ z: 2.95, ...BOX, w: 1.08, top: 0.9 }, { z: 3.7, w: 0.9, top: 0.66, bottom: -0.64, n: 5 }, { z: 4.6, w: 0.54, top: 0.26, bottom: -0.5, n: 2.4 }].reverse(), { seg: 40, rings: 16 }), ([x, y], [, ny]) => (ny < -0.6 ? INK : PALE), CARDBOARD),
        P(at(tubeZ(0.34, 0.56, 0.75, 28), 0, -0.12, 4.9), RED, PLASTIC), P(at(tubeZ(0.59, 0.59, 0.07, 28), 0, -0.12, 4.55), 0xf6f1e4, PLASTIC), P(at(ball(0.34, 1, 1, 0.5, 20, 10), 0, -0.12, 5.27), RED, PLASTIC),
        // Tape, as much as there was
        ...[2.95, 1.05, -1.1, -3.55].map((z, i) => P(band(z, 0.32 + 0.06 * (i % 2), BOX, 0.014, 56), TAPE, PLASTIC)),
        P(at(slabY([[-0.16, -0.7], [0.14, -0.72], [0.16, 0.7], [-0.13, 0.69]], 0.012), 0.5, 0.965, -2.2), TAPE, PLASTIC),
        // Windows drawn along the sides, and what the ship is called
        ...[-1, 1].flatMap(s => [
            ...[0.2, -0.65, -2.0].flatMap(z => [P(at(tubeX(0.27, 0.27, 0.01, 20), s * 1.128, 0.28, z), INK, MATT), P(at(tubeX(0.2, 0.2, 0.012, 20), s * 1.134, 0.28, z), 0x9fd3ee, PLASTIC), P(at(tubeX(0.05, 0.05, 0.014, 8), s * 1.138, 0.35, z + 0.08), 0xffffff, PLASTIC)]),
            P(boxAt(0.012, 0.1, 5.9, s * 1.128, -0.24, -0.6), RED, MATT), P(boxAt(0.012, 0.05, 5.9, s * 1.128, -0.36, -0.6), BLUE, MATT),
            Pm(at(mark('star', 0.62, 0.62).rotateY(s * Math.PI / 2), s * 1.135, 0.3, 2.1), YELLOW),
        ]),
        // The hole he sits in, its flaps folded up; the front one has a window of kitchen film
        P(boxAt(1.5, 0.02, 1.5, 0, 0.96, 1.95), 0x3a2a1a, MATT),
        ...[-1, 1].map(s => P(at(slabX([[-0.72, 0], [0.72, 0], [0.62, 0.42], [-0.66, 0.46]], 0.06).rotateZ(-s * 0.42), s * 0.75, 0.95, 1.95), cut(PALE), CARDBOARD)),
        ...[[-0.66, 0.35, 0.16, 0.72], [0.66, 0.35, 0.16, 0.72], [0, 0.66, 1.48, 0.12], [0, 0.06, 1.48, 0.12]].map(([x, y, w, h]) => P(at(boxAt(w, h, 0.06, x, y, 0).rotateX(-0.5), 0, 0.95, 2.72), PALE, CARDBOARD)),
        P(at(boxAt(1.2, 0.5, 0.015, 0, 0.36, 0).rotateX(-0.5), 0, 0.95, 2.72), 0xbfe2ee, GLASS),
        P(at(slabX([[-0.05, 0], [0.05, 0], [0.05, 0.62], [-0.05, 0.62]], 1.4).rotateX(0.35), 0, 0.95, 1.2), cut(PALE), CARDBOARD),
        // The cork guns: two clothes pegs and a bit of cane
        ...[-1, 1].flatMap(s => [P(at(tubeZ(0.1, 0.1, 2.1, 12), s * 1.32, 0.0, 2.55), 0xd9b56a, WOOD), P(at(tubeZ(0.125, 0.125, 0.1, 12), s * 1.32, 0, 3.55), RED, PLASTIC), P(boxAt(0.3, 0.16, 0.5, s * 1.26, 0, 2.1), 0xe2bd83, WOOD), P(at(ball(0.085), s * 1.32, 0, 3.6), 0xb98a55, MATT)]),
    ];
    for (const s of [-1, 1]) { // Kitchen rolls for boosters, tinfoil hats on
        const x = s * 1.72, y = -0.28;
        parts.push(P(at(tubeZ(0.42, 0.42, 4.7, 26), x, y, -1.3), PALE, CARDBOARD), ...[0.6, -2.9].map(z => P(at(tubeZ(0.435, 0.435, 0.34, 26), x, y, z), s > 0 ? RED : BLUE, PLASTIC)),
            P(at(tubeZ(0.02, 0.45, 1.0, 14), x, y, 1.5), FOIL, CHROME), P(at(tubeZ(0.47, 0.44, 0.16, 14), x, y, 0.98), FOIL, CHROME), P(at(tubeZ(0.34, 0.34, 0.03, 20), x, y, -3.65), 0x2a1d12, MATT));
    }
    // Fin, taped on
    parts.push(P(slabX([[-1.5, 0.9], [-3.5, 0.9], [-3.55, 2.45], [-3.05, 2.45]], 0.14, 0.02), cut(PALE), CARDBOARD), ...[-1, 1].flatMap(s => [
        P(boxAt(0.02, 0.36, 1.7, s * 0.08, 1.0, -2.6), TAPE, PLASTIC), Pm(at(mark('seven', 0.8, 0.8).rotateY(s * Math.PI / 2), s * 0.076, 1.62, -3.02), POT)]));
    return parts;
}

function wing(s) { // hinged at its root, so it can bend
    const plan = [[0, 2.2], [0, -3.2], [4.3, -3.2], [4.3, -2.2], [1.4, 0.7]], patch = [[0.2, 1.0], [0.2, -2.6], [2.6, -2.6], [1.5, -0.2]];
    return [
        P(side(s, slabY(plan, 0.15, 0.02)), cut(CARD), CARDBOARD), P(side(s, at(slabY(patch, 0.1, 0.01), 0, 0.12, 0)), cut(PALE), CARDBOARD),
        P(side(s, at(slabY([[3.5, -1.52], [3.5, -3.18], [3.85, -3.18], [3.85, -1.83]], 0.012), 0, 0.084, 0)), RED, MATT), P(side(s, at(slabY([[3.0, -1.02], [3.0, -3.18], [3.2, -3.18], [3.2, -1.2]], 0.012), 0, 0.084, 0)), BLUE, MATT),
        Pm(side(s, at(mark('star', 1.1, 1.1).rotateX(-Math.PI / 2), 1.35, 0.182, -1.5)), YELLOW),
        ...[[0.9, 1.35, 0.7], [2.9, -0.65, 0.65], [4.2, -2.6, 0]].map(([x, z, a]) => P(side(s, at(boxAt(0.95, 0.19, 0.2, 0, 0, 0).rotateY(a), x, 0, z)), TAPE, PLASTIC)),
    ];
}
const flap = s => [P(side(s, slabY([[0.1, 0], [0.1, -0.85], [4.1, -0.85], [4.1, 0]], 0.12, 0.02)), cut(BLUE), CARDBOARD), ...[0.7, 2.1, 3.5].map(x => P(side(s, boxAt(0.24, 0.14, 0.4, x, 0, 0)), TAPE, PLASTIC))];

const pots = () => POTS.flatMap(([x, y]) => [
    P(at(tubeZ(0.34, 0.47, 0.8, 26, true), x, y, -0.4), ([, , z]) => (z > -0.3 ? POT : RED), PLASTIC), P(at(tubeZ(0.34, 0.47, 0.8, 26), x, y, -0.38).scale(1, 1, 0.98), 0x2a2320, MATT), P(at(new THREE.TorusGeometry(0.47, 0.035, 8, 28), x, y, -0.8), POT, PLASTIC),
    P(at(tubeZ(0.485, 0.49, 0.2, 26, true), x, y, -0.62), BLUE, PLASTIC)]);

const bearBody = () => [P(at(ball(0.44, 1, 1.05, 0.85, 20, 14), 0, 0.1, 0), BEAR, CLOTH), P(at(ball(0.3, 1, 1.1, 0.5, 16, 10), 0, 0.12, 0.2), SNOUT, CLOTH), ...[-1, 1].map(s => P(pipe([[s * 0.36, 0.3, 0.05], [s * 0.55, 0.2, 0.35], [s * 0.3, 0.22, 0.62]], 0.13), BEAR, CLOTH)), P(at(new THREE.TorusGeometry(0.24, 0.045, 8, 20), 0, 0.24, 0.66), RED, PLASTIC), P(at(tubeY(0.3, 0.34, 0.12, 16), 0, 0.48, 0), RED, CLOTH)];
const bearHead = () => [
    P(ball(0.38, 1.05, 0.95, 0.95, 22, 16), BEAR, CLOTH), P(at(ball(0.19, 1.1, 0.8, 0.9, 14, 10), 0, -0.09, 0.31), SNOUT, CLOTH), P(at(ball(0.065, 1.2, 0.8, 0.8), 0, -0.02, 0.48), INK, PLASTIC),
    ...[-1, 1].flatMap(s => [P(at(ball(0.055), s * 0.15, 0.06, 0.34), INK, PLASTIC), P(at(ball(0.14, 1, 1, 0.6), s * 0.38, 0.14, -0.04), BEAR, CLOTH)]),
    // The colander
    P(at(new THREE.SphereGeometry(0.42, 26, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), 0, 0.06, -0.02), FOIL, CHROME), P(at(new THREE.TorusGeometry(0.42, 0.03, 8, 28).rotateX(Math.PI / 2), 0, 0.11, -0.02), FOIL, CHROME), P(at(tubeY(0.16, 0.13, 0.07, 18), 0, 0.5, -0.02), FOIL, CHROME),
    ...[0.62, 1.0].flatMap((a, r) => Array.from({ length: 10 + r * 4 }, (_, i) => { const b = (i / (10 + r * 4)) * Math.PI * 2; return P(at(ball(0.024, 1, 1, 1, 6, 5), 0.42 * Math.sin(a) * Math.cos(b), 0.06 + 0.42 * Math.cos(a), -0.02 + 0.42 * Math.sin(a) * Math.sin(b)), INK, MATT); })),
    ...[-1, 1].map(s => P(at(new THREE.TorusGeometry(0.09, 0.022, 6, 14), s * 0.5, 0.12, -0.02), FOIL, CHROME)),
];
const pen = color => [P(at(tubeY(0.4, 0.4, 3.4, 18), 0, -0.6, 0), 0xf5f3ec, PLASTIC), P(at(tubeY(0.41, 0.41, 1.4, 18), 0, -0.9, 0), color, PLASTIC), P(at(tubeY(0.36, 0.42, 1.3, 18), 0, 1.6, 0), color, PLASTIC), P(at(tubeY(0.12, 0.28, 0.5, 12), 0, 2.45, 0), 0xf5f3ec, PLASTIC), P(at(ball(0.13, 1, 1.4, 1), 0, 2.75, 0), color, MATT), P(at(tubeY(0.42, 0.42, 0.3, 18), 0, -2.4, 0), color, PLASTIC), P(bar([0.45, 0.9, 0], [0.45, 2.1, 0], 0.07), color, PLASTIC)];

export function cardboardShuttle() {
    const group = new THREE.Group(), skin = skinOf(), m = pieces(() => ({
        hull: { parts: hull() }, wingL: { parts: wing(1), at: [1.08, -0.42, 0] }, wingR: { parts: wing(-1), at: [-1.08, -0.42, 0] },
        rudder: { parts: [P(slabX([[0, 0.05], [-0.75, 0.05], [-0.85, 1.55], [0, 1.55]], 0.11, 0.02), cut(RED), CARDBOARD), ...[0.4, 1.2].map(y => P(boxAt(0.13, 0.2, 0.36, 0, y, 0), TAPE, PLASTIC))], at: [0, 0.9, -3.52] },
        pots: { parts: pots(), at: [0, 0, -3.98] }, bear: { parts: bearBody(), at: [0, 1.0, 1.8] }, head: { parts: bearHead(), at: [0, 1.88, 1.82] },
        strip: { parts: sheet((u, v) => [(v - 0.5) * 0.22, 0.04 * Math.sin(u * 7), -1.7 * u], 12, 1).map(g => P(g, TAPE, PLASTIC)), at: [0, 2.4, -3.5] },
    }), skin, group), flaps = pieces(() => ({ L: { parts: flap(1), at: [0, 0, -3.22] }, R: { parts: flap(-1), at: [0, 0, -3.22] } }), skin, group);
    m.wingL.add(flaps.L); m.wingR.add(flaps.R);
    const pens = rack([[2.1, -0.72, -1.4], [2.85, -0.72, -1.9], [3.6, -0.72, -2.4]], [RED, 0x2f9e4a, BLUE].map(pen), skin, group);
    let t = 0, bend = 0, roll = 0, pitch = 0, yaw = 0;
    return {
        id: 'cardboard', group, materials: [skin], ...pens, tips: [5.35, -0.4, -2.7], guns: [[1.32, 0, 3.7], [-1.32, 0, 3.7]],
        nozzles: { at: POTS.map(([x, y]) => [x, y, -4.7]), cones: [[0.36, 0xff7a26], [0.23, 0xffd257]] },
        shot: { style: { color: [1, 0.72, 0.38], width: 0.5, length: 3.2 }, light: 0xffd9a0, sound: 'cork' }, debris: [CARD, PALE, CARD, RED, BLUE, PALE],
        engine: { turbine: 0.35, roar: 1.15, rate: 0.8 },
        step(dt, s, f) {
            t += s;
            bend = to(bend, 0.16 * f.turn + 0.03 * Math.sin(t * 23) * f.speed, 0.15, dt); roll = to(roll, f.roll, 0.2, dt); pitch = to(pitch, f.pitch, 0.2, dt); yaw = to(yaw, f.yaw, 0.15, dt);
            m.wingL.rotation.z = bend; m.wingR.rotation.z = -bend;
            flaps.L.rotation.x = 0.5 * (pitch - roll) + 0.35 * f.brake; flaps.R.rotation.x = 0.5 * (pitch + roll) + 0.35 * f.brake;
            m.rudder.rotation.y = -0.5 * yaw; m.pots.rotation.set(0.16 * pitch + 0.02 * Math.sin(t * 61) * f.power, 0.16 * yaw + 0.02 * Math.sin(t * 47) * f.power, 0);
            m.head.rotation.set(-0.35 * pitch, 0.7 * yaw + 0.25 * Math.sin(t * 0.7), -0.35 * roll);
            m.strip.rotation.set(0.25 * Math.sin(t * 17), 0.5 * Math.sin(t * 11) + 0.4 * yaw, 0.4 * Math.sin(t * 13));
        },
    };
}
