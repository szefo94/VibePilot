/**
 * What is flown in the raid under the World Tree: a gryphon, and on it a stout rider with a beard of red wool and a tin helmet. In front it is an
 * eagle (hooked beak, talons, feathers), behind the saddle a lion (paws, a tail with a tuft).
 *
 * It is ridden, not flown (player/mount.js): the beat drawn here is the beat that carries it, and the head looks where the crossbow will shoot.
 * What moves: the wings, each of an arm and a hand of single feathers that open on the way down and close on the way up, like fingers when it
 * brakes; the neck and the beak; the paws, drawn up in flight and put out to land; the tail; the rider, who has in his hands what he
 * uses: the crossbow at his shoulder, a hammer that he swings and throws, or a barrel over his head.
 * Four things it lets go of, none of them with an engine: bolts, storm hammers that ring and break into lightning, barrels of fire, its cry.
 */
import { playBeast, playWingbeat } from '../../audio.js';
import { body, curve } from '../../core/loft.js';
import { at, ball, BONE as HORN, boxAt, CLOTH, FEATHERS, glowing, HIDE, LAMP, look, MATT, METAL, newLookMaterial, P, pipe, PLASTIC, sheet, side, slabX, slabY, smooth, tubeX, tubeY, tubeZ, turned, WOOD } from '../../core/skins.js';
import { markShared } from '../../core/utils.js';
import { onHook } from '../../game/hooks.js';
import { fxRange, offSeed } from '../../core/offSeed.js';
import { emit, FIRE, GLOW, many, PUFF, RING, SPARK } from '../../effects/particles.js';
import { shakeFrom } from '../../effects/shake.js';
import { drawnAt } from '../../effects/shots.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { pieces, rack, skinOf, to } from './craftKit.js';

const LION = 0xb9823f, FUR = 0x8f5f2c, BELLY = 0xdcb67c, WHITE = 0xf0e8d6, CREAM = 0xd9c39a, BROWN = 0x7a5230, DARK = 0x4a3020, BEAK = 0xe2a22e, CLAW = 0x2c2622, IRON = 0x98a2ae, LEATHER = 0x5a3822, RED = 0xb5382c, BLUE = 0x35608f, WOOL = 0xc2582a, SKIN = 0xe2ae86, GOLD = 0xd8a843, STORM = 0x9fe4ff, OAK = 0x80552f, BLACK = 0x121014;
const TRUNK = [{ z: 2.3, w: 0.42, top: 0.62, bottom: -0.2 }, { z: 1.6, w: 0.7, top: 0.7, bottom: -0.62 }, { z: 0.6, w: 0.78, top: 0.62, bottom: -0.74 }, { z: -0.5, w: 0.62, top: 0.54, bottom: -0.5 }, { z: -1.5, w: 0.66, top: 0.56, bottom: -0.48 }, { z: -2.3, w: 0.44, top: 0.44, bottom: -0.26 }, { z: -2.7, w: 0.2, top: 0.3, bottom: -0.02 }];
const plume = smooth(([, y, z], [, ny]) => (z > 0.35 ? (ny < -0.3 ? WHITE : z > 1.5 || y > 0.45 ? CREAM : 0xc8a878) : ny < -0.4 ? BELLY : ny > 0.6 ? FUR : LION));
/** One feather along +x: root, length, width, bent down at the tip. */
const feather = (x, y, z, len, w, ang, color, s, droop = 0.1) => sheet((u, v) => { const q = w * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * u) ** 0.8) * (v - 0.42), c = Math.cos(ang), n = Math.sin(ang), l = len * u; return [x + c * l + n * q, y - droop * u * u - 0.05 * Math.abs(v - 0.42), z - n * l + c * q]; }, 7, 2).map(g => P(side(s, g), color, FEATHERS));

function trunk() {
    const parts = [P(body(TRUNK, { seg: 30, rings: 26 }), plume, HIDE)];
    for (let i = 0; i < 26; i++) { const a = -1.9 + 3.8 * ((i * 7) % 26) / 25, z = 0.75 + 1.35 * (i % 5) / 4; parts.push(P(at(ball(0.21, 1, 0.34, 1.7, 8, 6).rotateX(-0.25).rotateZ(-a), Math.sin(a) * 0.66, 0.02 + Math.cos(a) * 0.64, z), i % 3 ? CREAM : WHITE, FEATHERS)); } // the ruff on its breast and shoulders
    // The girth, the saddle and its cloth, a rolled blanket
    parts.push(P(at(ball(0.66, 1.18, 0.5, 1.2, 18, 12), 0, 0.42, 0.02), RED, CLOTH), P(at(ball(0.42, 1.1, 0.42, 1.3, 16, 10), 0, 0.72, 0.1), LEATHER, CLOTH), P(at(ball(0.2, 1.4, 1.1, 0.5, 12, 8), 0, 0.96, -0.42), LEATHER, CLOTH), P(at(tubeX(0.17, 0.17, 1.1, 12), 0, 0.84, -0.82), BLUE, CLOTH));
    for (const s of [-1, 1]) parts.push(P(pipe([[s * 0.5, 0.6, 0.3], [s * 0.84, 0, 0.3], [s * 0.5, -0.66, 0.3]], 0.05, 6), LEATHER, CLOTH), P(at(tubeX(0.19, 0.19, 0.06, 12), s * 0.56, 0.84, -0.82), GOLD, METAL));
    return parts;
}
const talon = s => [P(at(ball(0.27, 0.8, 1.2, 1.1, 12, 9), 0, -0.05, 0), CREAM, FEATHERS), P(pipe([[0, -0.1, 0], [s * 0.05, -0.62, 0.22], [s * 0.04, -0.86, 0.02]], u => 0.14 - 0.06 * u, 8), BEAK, HIDE), ...[-0.16, 0, 0.16, 3].flatMap(k => { const back = k === 3, x = back ? 0 : k; return [P(pipe([[s * 0.04, -0.86, 0.02], [s * 0.04 + x * 1.5, -0.9, back ? -0.24 : 0.28], [s * 0.04 + x * 1.8, -1.0, back ? -0.36 : 0.44]], u => 0.065 * (1 - 0.45 * u), 6), BEAK, HIDE), P(at(turned([[0.04, 0], [0.025, -0.1], [0, -0.22]].reverse(), 6), s * 0.04 + x * 1.8, -1.0, back ? -0.37 : 0.46), CLAW, HORN)]; })];
const paw = s => [P(at(ball(0.42, 0.72, 1.05, 1.15, 14, 10), 0, -0.1, 0), LION, HIDE), P(pipe([[0, -0.35, 0.1], [s * 0.03, -0.62, -0.28], [s * 0.03, -0.98, -0.05]], u => 0.2 - 0.08 * u, 8), LION, HIDE), P(at(ball(0.19, 1, 0.7, 1.4, 12, 8), s * 0.03, -1.0, 0.08), BELLY, HIDE), ...[-0.1, 0, 0.1].map(k => P(at(ball(0.05, 1, 1, 1.6, 6, 5), s * 0.03 + k, -1.03, 0.33), CLAW, HORN))];
const neck = (len, a, b) => [P(body([{ z: -0.14, w: a, top: a, bottom: -a }, { z: len / 2, w: (a + b) / 2, top: (a + b) / 2, bottom: -(a + b) / 2 }, { z: len + 0.1, w: b, top: b, bottom: -b }].reverse(), { seg: 18, rings: 8 }), smooth(([, , z]) => (z < 0.1 && a > 0.4 ? CREAM : WHITE)), FEATHERS), ...Array.from({ length: 9 }, (_, i) => { const q = i / 9 * Math.PI * 2, r = (a + b) / 2; return P(at(ball(0.13, 1, 0.4, 2, 7, 5).rotateX(-0.2).rotateZ(-q), Math.sin(q) * r, Math.cos(q) * r, len * (0.25 + 0.5 * (i % 2)) - 0.1), i % 2 ? WHITE : CREAM, FEATHERS); })];

function head() {
    const skull = body([{ z: 0.95, w: 0.2, top: 0.2, bottom: -0.06 }, { z: 0.55, w: 0.33, top: 0.36, bottom: -0.16 }, { z: 0.15, w: 0.38, top: 0.44, bottom: -0.26 }, { z: -0.25, w: 0.3, top: 0.32, bottom: -0.28 }], { seg: 22, rings: 16 });
    return [P(skull, WHITE, FEATHERS), P(body([{ z: 1.62, w: 0.03, top: -0.2, bottom: -0.34 }, { z: 1.5, w: 0.08, top: 0.0, bottom: -0.2 }, { z: 1.25, w: 0.14, top: 0.14, bottom: -0.05 }, { z: 0.85, w: 0.2, top: 0.2, bottom: -0.05 }], { seg: 18, rings: 14 }), BEAK, HORN), ...[-1, 1].flatMap(s => [
        P(at(ball(0.085, 0.7, 1, 1, 12, 9), s * 0.3, 0.17, 0.55), 0xffb020, LAMP), P(at(ball(0.045, 0.6, 1, 1, 8, 6), s * 0.355, 0.17, 0.58), BLACK, MATT), P(at(ball(0.13, 0.7, 0.36, 1.7, 10, 8).rotateX(0.2), s * 0.29, 0.29, 0.56), CREAM, FEATHERS), P(at(ball(0.03, 1, 1, 1.6, 6, 5), s * 0.13, 0.1, 1.12), DARK, MATT),
        ...[0, 1, 2].map(i => P(at(turned([[0.09, 0], [0.07, 0.24], [0, 0.55 - i * 0.1]], 7).scale(0.6, 1, 1).rotateX(-1.0 - i * 0.25).rotateZ(-s * (0.25 + 0.2 * i)), s * (0.2 + 0.05 * i), 0.36 - i * 0.07, 0.02 - i * 0.05), i ? CREAM : BROWN, FEATHERS))]), // the ears of feathers
        // The bridle
        ...[-1, 1].map(s => P(pipe([[0, 0.24, 0.86], [s * 0.26, 0.08, 0.84], [s * 0.37, 0.0, 0.3], [s * 0.2, 0.36, -0.05]], 0.026, 5), LEATHER, CLOTH)), P(at(ball(0.06), 0, 0.27, 0.86), GOLD, METAL)];
}
const beakLow = () => [P(body([{ z: 1.05, w: 0.05, top: 0.0, bottom: -0.08 }, { z: 0.7, w: 0.13, top: 0.02, bottom: -0.12 }, { z: 0.2, w: 0.19, top: 0.03, bottom: -0.12 }, { z: 0, w: 0.16, top: 0.03, bottom: -0.08 }], { seg: 14, rings: 9 }), BEAK, HORN), P(at(ball(0.08, 0.8, 0.3, 3.4), 0, 0.03, 0.55), 0xb0484a, PLASTIC)];
const tail = (len, a, b) => [P(pipe([[0, 0, 0.1], [0, 0.02, -len / 2], [0, 0, -len - 0.05]], u => a + (b - a) * u, 8), LION, HIDE)];
const tuft = () => Array.from({ length: 9 }, (_, i) => { const q = i / 9 * Math.PI * 2; return P(at(ball(0.13, 0.7, 0.7, 2.4, 7, 5).rotateX(0.26 * Math.cos(q)).rotateY(-0.26 * Math.sin(q)), Math.sin(q) * 0.09, Math.cos(q) * 0.09, -0.26), i % 2 ? DARK : FUR, CLOTH); });

// --- The wings. `s` 1 is the left one: the arm with its short feathers, the hand with the long ones ---
const IN = 2.3, lead = curve([[0, 0.65], [0.5, 1.0], [1, 1.15]]);
function inner(s) {
    const parts = [P(side(s, pipe([[-0.3, 0, 0.35], [0.9, 0.2, 0.85], [IN, 0.04, 1.05]], u => 0.23 - 0.08 * u, 10)), CREAM, FEATHERS)];
    for (let i = 0; i < 8; i++) { const u = (i + 0.3) / 8; parts.push(...feather(u * IN, 0.02, lead(u) - 0.1, 2.5 - 0.25 * Math.sin(Math.PI * u), 0.52, Math.PI / 2 - 0.12 + 0.16 * u, i % 2 ? BROWN : 0x8a6038, s, 0.22)); }
    for (let i = 0; i < 9; i++) { const u = i / 8.4; parts.push(...feather(u * IN, 0.09, lead(u) + 0.02, 1.25, 0.44, Math.PI / 2 - 0.1 + 0.12 * u, i % 2 ? 0xc8a878 : CREAM, s, 0.1)); }
    for (let i = 0; i < 8; i++) { const u = i / 7.4; parts.push(...feather(u * IN, 0.16, lead(u) + 0.12, 0.62, 0.38, Math.PI / 2, WHITE, s, 0.05)); }
    return parts;
}
/** The hand: a fan of feathers, each its own piece so that they can open; `i` 0 is the foremost. */
const FAN = 7, quill = (i, s) => [...feather(0, 0, 0, [3.5, 3.75, 3.7, 3.45, 3.1, 2.8, 2.55][i], 0.5, 0, i % 2 ? DARK : 0x5c3d26, s, 0.2), ...feather(0, 0.05, 0, 1.4, 0.42, 0, i % 2 ? CREAM : 0xc8a878, s, 0.04)];
const wrist = s => [P(side(s, at(ball(0.24, 1.5, 0.7, 1.2, 12, 8), 0.12, 0.03, 0)), CREAM, FEATHERS), ...feather(-0.1, 0.1, 0.12, 0.9, 0.36, -0.1, WHITE, s, 0.02)];

// --- The rider ---
function rider() {
    return [P(turned([[0.5, -0.12], [0.52, 0.16], [0.46, 0.52], [0.3, 0.74], [0.12, 0.8]], 20), smooth(([, y]) => (y < 0.12 ? LEATHER : BLUE)), CLOTH), P(at(tubeY(0.53, 0.53, 0.12, 20, true), 0, 0.12, 0), LEATHER, CLOTH), P(boxAt(0.2, 0.15, 0.06, 0, 0.12, 0.53), GOLD, METAL), P(at(ball(0.44, 1.12, 0.36, 1, 14, 8), 0, 0.7, -0.02), WHITE, CLOTH), // a fur collar
        P(at(ball(0.28, 1, 1, 0.95, 16, 12), 0, 1.0, 0.04), SKIN, PLASTIC), P(at(ball(0.075), 0, 0.98, 0.33), 0xd88a6a, PLASTIC), ...[-1, 1].flatMap(s => [P(at(ball(0.036), s * 0.1, 1.06, 0.29), BLACK, MATT), P(at(ball(0.07, 1.4, 0.5, 0.6), s * 0.11, 1.14, 0.27), WOOL, CLOTH), P(pipe([[s * 0.02, 0.92, 0.32], [s * 0.2, 0.88, 0.34], [s * 0.34, 0.98, 0.26]], u => 0.07 * (1 - 0.7 * u), 6), WOOL, CLOTH)]),
        // A beard of wool in three plaits, blown to the sides
        P(at(ball(0.3, 1, 1.1, 0.55, 14, 10), 0, 0.78, 0.24), WOOL, CLOTH), ...[-0.16, 0, 0.16].map((x, i) => P(pipe([[x, 0.7, 0.36], [x * 1.4, 0.46, 0.48], [x * 1.8, i === 1 ? 0.16 : 0.26, 0.44]], u => 0.11 * (1 - 0.55 * u), 7), i === 1 ? WOOL : 0xa84820, CLOTH)), ...[-0.16, 0, 0.16].map((x, i) => P(at(ball(0.055), x * 1.8, i === 1 ? 0.18 : 0.28, 0.44), GOLD, METAL)),
        // The helmet: tin, with a nose guard and two little wings
        P(at(turned([[0.33, 0], [0.32, 0.14], [0.22, 0.3], [0.05, 0.38], [0, 0.44]], 18), 0, 1.1, 0.02), IRON, METAL), P(at(tubeY(0.345, 0.345, 0.075, 18, true), 0, 1.13, 0.02), GOLD, METAL), P(boxAt(0.06, 0.2, 0.05, 0, 1.06, 0.35), IRON, METAL), ...[-1, 1].map(s => P(at(slabX([[0.05, 0], [-0.1, 0.34], [-0.42, 0.5], [-0.3, 0.14], [-0.14, 0]], 0.035).rotateZ(-s * 0.35), s * 0.34, 1.16, 0), WHITE, FEATHERS)),
        ...[-1, 1].flatMap(s => [P(at(ball(0.2, 1.1, 0.8, 1.1), s * 0.45, 0.6, 0), IRON, METAL), P(pipe([[s * 0.3, 0, 0.1], [s * 0.72, -0.16, 0.42], [s * 0.76, -0.62, 0.22]], 0.17, 8), 0x6a5a48, CLOTH), P(at(ball(0.16, 0.85, 0.8, 1.6), s * 0.78, -0.7, 0.34), LEATHER, CLOTH)]),
        ...[-1, 1].map(s => P(pipe([[s * 0.14, 0.3, 0.7], [s * 0.34, 0.2, 1.4], [s * 0.3, 0.42, 2.3]], 0.022, 5), LEATHER, CLOTH))];
}
const hammerParts = (k = 1) => [P(tubeY(0.055 * k, 0.065 * k, 1.5 * k, 8), OAK, WOOD), P(at(tubeY(0.075 * k, 0.075 * k, 0.4 * k, 8), 0, -0.5 * k, 0), LEATHER, CLOTH), P(boxAt(0.85 * k, 0.42 * k, 0.42 * k, 0, 0.8 * k, 0), IRON, METAL), ...[-1, 1].flatMap(s => [P(boxAt(0.09 * k, 0.5 * k, 0.5 * k, s * 0.4 * k, 0.8 * k, 0), 0x6a737e, METAL), P(boxAt(0.02 * k, 0.24 * k, 0.24 * k, s * 0.455 * k, 0.8 * k, 0), STORM, LAMP)]), P(boxAt(0.5 * k, 0.05 * k, 0.45 * k, 0, 0.8 * k, 0), STORM, glowing(PLASTIC, 0.7))];
// What he has in his hands is what he uses: `m[…]` below shows one of the three and hides the others. All of it is held high, clear of his back,
// because the one who plays sees him from behind.
const sleeve = (...way) => P(pipe(way, 0.12, 8), BLUE, CLOTH), fist = (x, y, z) => P(at(ball(0.125), x, y, z), SKIN, PLASTIC);
/** The left hand on the reins, while the right one has a hammer. */
const reinArm = () => [sleeve([0.42, 0.56, 0], [0.5, 0.3, 0.34], [0.2, 0.34, 0.74]), fist(0.18, 0.35, 0.78)];
const throwArm = () => [sleeve([0, 0, 0], [-0.16, -0.24, 0.1], [-0.12, -0.3, 0.46]), fist(-0.12, -0.3, 0.52)];
const heldHammer = () => hammerParts(0.95).map(o => ({ ...o, geo: o.geo.rotateX(0.35) }));
/** The crossbow at his shoulder, both arms with it; its origin is between his shoulders. */
const crossbow = () => [P(boxAt(0.17, 0.2, 2.1, -0.1, 0.22, 0.95), OAK, WOOD), P(boxAt(0.15, 0.34, 0.42, -0.1, 0.12, 0), OAK, WOOD), P(boxAt(0.2, 0.07, 1.2, -0.1, 0.33, 1.2), GOLD, METAL),
    P(at(slabY([[-1.6, 1.0], [-1.0, 1.55], [0, 1.78], [1.0, 1.55], [1.6, 1.0], [1.0, 1.28], [0, 1.5], [-1.0, 1.28]], 0.3), -0.1, 0.27, 0), GOLD, METAL),
    ...[-1, 1].flatMap(s => [P(pipe([[s * 1.55 - 0.1, 0.34, 1.02], [-0.1, 0.38, 0.62]], 0.025, 4), CREAM, CLOTH), P(at(ball(0.13), s * 1.6 - 0.1, 0.3, 1.0), IRON, METAL)]),
    sleeve([-0.42, -0.05, 0], [-0.72, -0.2, 0.16], [-0.16, 0.06, 0.36]), fist(-0.13, 0.08, 0.38), sleeve([0.42, -0.05, 0], [0.62, -0.16, 0.5], [0.0, 0.1, 1.0]), fist(-0.02, 0.11, 1.02)];
/** A bolt, its nose along +z: `k` times as thick as it is on the string. The vanes are broad and pale, for from behind they are all one sees of it. */
const boltParts = (len, k = 1) => [P(tubeZ(0.045 * k, 0.045 * k, len, 6), CREAM, WOOD), P(at(turned([[0.13 * k, 0], [0, 0.42 * k]], 6).rotateX(Math.PI / 2), 0, 0, len / 2), STORM, LAMP), ...[0, 1, 2].map(i => P(at(slabX([[0, 0], [-0.2 * k, 0.27 * k], [-0.62 * k, 0.27 * k], [-0.5 * k, 0]], 0.03 * k), 0, 0, -len / 2 + 0.55 * k).rotateZ(i * 2.094), i ? WHITE : RED, i ? glowing(FEATHERS, 0.5) : FEATHERS))];
/** A barrel over his head on both hands; its origin is between his shoulders, too. */
const liftArms = () => [-1, 1].flatMap(s => [sleeve([s * 0.42, -0.05, 0], [s * 0.72, 0.42, 0.06], [s * 0.42, 0.98, 0.12]), fist(s * 0.4, 1.02, 0.12)]);
const heldBarrel = () => [P(at(tubeY(0.46, 0.46, 1.0, 14).rotateZ(Math.PI / 2), 0, 0, 0), OAK, WOOD), P(at(tubeY(0.54, 0.54, 0.5, 14).rotateZ(Math.PI / 2), 0, 0, 0), 0x8f6238, WOOD), ...[-1, 1].map(s => P(at(tubeX(0.52, 0.52, 0.11, 14), s * 0.33, 0, 0), 0x4a4a50, METAL)), P(at(ball(0.15), 0.58, 0.1, 0), 0xffa030, LAMP)];
const barrel = () => { const m = new THREE.Group(), looks = [new THREE.MeshStandardMaterial({ color: 0x80552f, roughness: 0.9, flatShading: true }), new THREE.MeshStandardMaterial({ color: 0x4a4a50, roughness: 0.4, metalness: 0.7 }), new THREE.MeshBasicMaterial({ color: 0xffa030 })]; m.add(new THREE.Mesh(turned([[0, -1.35], [0.8, -1.35], [1.02, -0.6], [1.08, 0], [1.02, 0.6], [0.8, 1.35], [0, 1.35]], 12), looks[0])); for (const y of [-0.85, 0.85]) { const h = new THREE.Mesh(tubeY(1.02, 1.02, 0.18, 14, true), looks[1]); h.position.y = y; m.add(h); } const wick = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), looks[2]); wick.position.y = 1.55; m.add(wick); return m; };

// --- What it does where it lands ---
const BOLT = [0.16, 0.62, 1], SPLINTER = [0.72, 0.55, 0.36], FLASH = [0.62, 0.9, 1], EMBER = [1, 0.62, 0.22], SMOKE = [0.2, 0.17, 0.17];
const far = p => plane.position.distanceTo(p), WATCH = 0.06; let thunked = 0;
function boltHit(p) {
    for (let i = many(4); i > 0; i--) emit(SPARK, p.x, p.y, p.z, { vx: fxRange(-14, 14), vy: fxRange(2, 18), vz: fxRange(-14, 14), g: 46, life: fxRange(0.25, 0.55), s0: 0.32, s1: 0.1, color: SPLINTER });
    const now = performance.now() / 1000; if (now - thunked > WATCH) { thunked = now; playBeast('thunk', far(p)); }
}
const _at = new THREE.Vector3(), _way = new THREE.Vector3(), NOSE = new THREE.Vector3(0, 0, 1);
/** A bolt on its way: the bolt itself, larger than life, and a line of light behind it that hangs for a moment, so that one sees where it went. */
function flyBolt(b, age, { geo, skin }) {
    if (!b.shaft) b.add(b.shaft = offSeed(() => new THREE.Mesh(geo, skin)));
    drawnAt(b, age, _at); b.shaft.position.copy(_at).sub(b.position); b.shaft.quaternion.setFromUnitVectors(NOSE, _way.copy(b.velocity).normalize());
    const life = Math.min(0.7, 0.012 * age); // (gone before the gryphon flies into it)
    if (life > 0.1) for (const back of [2.2, 3.1]) emit(GLOW, _at.x - _way.x * back, _at.y - _way.y * back, _at.z - _way.z * back, { life, s0: 2.1, s1: 0.5, color: BOLT, a: 0.9, glow: 0.3 });
}
/** Iron rings, and a small storm breaks out of the hammer: forked lightning over the ground. */
function hammerHit(p) {
    emit(GLOW, p.x, p.y + 1, p.z, { life: 0.3, s0: 10, s1: 26, color: FLASH, glow: 1 }); emit(RING, p.x, p.y + 1, p.z, { life: 0.45, s0: 4, s1: 34, color: FLASH, glow: 1, a: 0.8 });
    for (let k = 0; k < 5; k++) { let a = k / 5 * 6.283 + fxRange(-0.4, 0.4), x = p.x, y = p.y + 1.5, z = p.z; for (let i = 0; i < 7; i++) { a += fxRange(-0.8, 0.8); x += Math.cos(a) * 3.2; z += Math.sin(a) * 3.2; y += fxRange(-1.2, 2.2); emit(GLOW, x, y, z, { life: 0.12 + i * 0.03, s0: 3 - i * 0.28, s1: 0.4, color: FLASH, glow: 1 }, i * 0.012); } }
    for (let i = many(14); i > 0; i--) emit(SPARK, p.x, p.y, p.z, { vx: fxRange(-34, 34), vy: fxRange(6, 40), vz: fxRange(-34, 34), g: 60, life: fxRange(0.3, 0.8), s0: 0.5, s1: 0.1, color: FLASH, glow: 0.8 });
    shakeFrom(p, 0.8); playBeast('storm', far(p));
}
/** The staves fly, and burning oil runs out and stays alight for a moment. */
function barrelHit(p) {
    for (let i = many(16); i > 0; i--) { const a = fxRange(0, 6.283), v = fxRange(12, 40); emit(SPARK, p.x, p.y + 1, p.z, { vx: Math.cos(a) * v, vy: fxRange(14, 46), vz: Math.sin(a) * v, g: 62, life: fxRange(0.7, 1.3), s0: fxRange(0.6, 1.3), s1: 0.3, color: i % 3 ? SPLINTER : EMBER, glow: i % 3 ? 0 : 0.8 }); }
    for (let i = many(34); i > 0; i--) { const a = fxRange(0, 6.283), d = 17 * Math.sqrt(fxRange(0, 1)); emit(FIRE, p.x + Math.cos(a) * d, p.y + 1, p.z + Math.sin(a) * d, { vx: Math.cos(a) * 5, vy: fxRange(9, 26), vz: Math.sin(a) * 5, life: fxRange(0.7, 1.7), s0: fxRange(4, 9), s1: 1, a: 0.9 }, fxRange(0, 0.7)); }
    for (let i = many(8); i > 0; i--) emit(PUFF, p.x + fxRange(-9, 9), p.y + 7, p.z + fxRange(-9, 9), { vy: fxRange(10, 22), life: fxRange(1.4, 2.6), s0: 4, s1: 17, color: SMOKE, a: 0.45 }, fxRange(0.2, 0.8));
    emit(GLOW, p.x, p.y + 3, p.z, { life: 0.5, s0: 14, s1: 44, color: EMBER, glow: 1 }); shakeFrom(p, 1.3); playBeast('blaze', far(p));
}

let flown = null; // the one that is flown, for the hook
onHook('playerFired', weapon => { if (!flown) return; if (weapon === 'gun') { flown.kick = 1; flown.wants = 'gun'; } if (weapon === 'cry') flown.open = 1.6; });

export function gryphon() {
    const group = new THREE.Group(), skin = skinOf(), fan = [];
    const m = pieces(() => ({
        trunk: { parts: trunk() }, neck0: { parts: neck(0.85, 0.5, 0.38), at: [0, 0.3, 2.0] }, neck1: { parts: neck(0.7, 0.38, 0.32), at: [0, 0, 0.85] }, head: { parts: head(), at: [0, 0.02, 0.78] }, beak: { parts: beakLow(), at: [0, -0.1, 0.42] },
        foreL: { parts: talon(1), at: [0.48, -0.42, 1.35] }, foreR: { parts: talon(-1), at: [-0.48, -0.42, 1.35] }, hindL: { parts: paw(1), at: [0.5, -0.12, -1.7] }, hindR: { parts: paw(-1), at: [-0.5, -0.12, -1.7] },
        tail0: { parts: tail(1.1, 0.15, 0.11), at: [0, 0.18, -2.6] }, tail1: { parts: tail(1.0, 0.11, 0.09), at: [0, 0, -1.1] }, tail2: { parts: tail(0.8, 0.09, 0.07), at: [0, 0, -1.0] }, tuft: { parts: tuft(), at: [0, 0, -0.8] },
        inL: { parts: inner(1), at: [0.5, 0.42, 0.5] }, inR: { parts: inner(-1), at: [-0.5, 0.42, 0.5] }, outL: { parts: wrist(1), at: [IN, 0.04, 1.05] }, outR: { parts: wrist(-1), at: [-IN, 0.04, 1.05] },
        ...Object.fromEntries([1, -1].flatMap(s => Array.from({ length: FAN }, (_, i) => [`q${s}${i}`, { parts: quill(i, s), at: [s * 0.1, -0.012 * i, -0.06 * i] }]))),
        rider: { parts: rider(), at: [0, 0.92, 0.1] }, bow: { parts: crossbow(), at: [0, 0.72, 0] }, nock: { parts: boltParts(1.5), at: [-0.1, 0.42, 1.35] },
        arm: { parts: throwArm(), at: [-0.44, 0.58, 0] }, hammer: { parts: heldHammer(), at: [-0.12, 0.02, 0.62] }, rein: { parts: reinArm() }, lift: { parts: liftArms(), at: [0, 0.62, 0] }, barrel: { parts: heldBarrel(), at: [0, 1.5, 0.12] },
    }), skin, group);
    for (const [child, parent] of [['neck1', 'neck0'], ['head', 'neck1'], ['beak', 'head'], ['tail1', 'tail0'], ['tail2', 'tail1'], ['tuft', 'tail2'], ['outL', 'inL'], ['outR', 'inR'], ['bow', 'rider'], ['nock', 'bow'], ['arm', 'rider'], ['hammer', 'arm'], ['rein', 'rider'], ['lift', 'rider'], ['barrel', 'lift']]) m[parent].add(m[child]);
    for (const s of [1, -1]) for (let i = 0; i < FAN; i++) { const q = m[`q${s}${i}`]; m[s > 0 ? 'outL' : 'outR'].add(q); fan.push({ q, s, i }); }
    const stores = rack([[0.86, 0.05, -0.55], [0.9, -0.1, -0.95], [0.84, -0.24, -1.35]], [0, 1, 2].map(() => hammerParts(1.5)), skin, group), tips = [5.6, 0.4, 1.2], guns = [[-0.1, 1.95, 2.3]], me = flown = { open: 0, kick: 0, throwing: 0, heave: 0, holds: 'gun', wants: 'gun', raised: 1 };
    const flying = offSeed(() => ({ geo: markShared(look(boltParts(5, 3.8))), skin: markShared(newLookMaterial()) }));
    let t = 0, call = 5, gaze = 0, rise = 0, swing = 0, nod = 0, was = 0, land = 0;
    const tails = [m.tail0, m.tail1, m.tail2, m.tuft], _tip = new THREE.Vector3();
    return {
        id: 'gryphon', group, materials: [skin], ...stores, bomb: barrel, cry: { name: 'CRY', text: 'Cry: whoever is near loses his nerve', short: 'cry', max: 2, reload: 720 }, nozzles: null, tips, guns,
        shot: { style: { color: BOLT, width: 0.95, length: 13 }, light: 0x9fe4ff, sound: 'bolt', fly(b, age) { flyBolt(b, age, flying); }, leaves(p) { for (let i = many(1); i > 0; i--) emit(PUFF, p.x, p.y, p.z, { life: 0.25, s0: 0.3, s1: 1.1, a: 0.2 }); } },
        names: { gun: 'CROSSBOW', missile: 'HAMMER', bomb: 'BARREL' }, does: { gun: 'Crossbow: shoots where you look', missile: 'Storm hammer: finds its target by itself', bomb: 'Barrel of fire: falls on what is below you' }, sounds: { missile() { me.holds = me.wants = 'missile'; me.raised = me.throwing = 1; playBeast('hurl'); }, bomb() { me.holds = me.wants = 'bomb'; me.raised = me.heave = 1; playBeast('barrel'); } }, hits: { gun: boltHit, missile: hammerHit, bomb: barrelHit },
        thrown: { trail(p) { emit(GLOW, p.x, p.y, p.z, { life: 0.28, s0: 1.9, s1: 0.3, color: FLASH, a: 0.6, glow: 1 }); if (Math.random() < 0.3) emit(SPARK, p.x, p.y, p.z, { vx: fxRange(-9, 9), vy: fxRange(-9, 9), vz: fxRange(-9, 9), life: 0.25, s0: 0.4, s1: 0.1, color: FLASH, glow: 1 }); } },
        flight: { glide: 0.8, beat: 1.2, dive: 1.6, heft: 60, turn: 0.021, pace: 6.8 }, debris: [LION, FUR, WHITE, CREAM, BROWN, RED], engine: { turbine: 0, roar: 0, wind: 1.7 },
        step(dt, s, f) {
            const w = f.wings, glide = w.spread, brake = w.flare, wide = 0.66 * w.wide, beat = w.phase, late = Math.sin(beat - 0.85 + 0.45 * Math.sin(beat - 0.85)), up = Math.max(0, Math.cos(beat));
            t += s; gaze = to(gaze, w.yaw / 0.5 - 0.35 * w.lean, 0.14, dt); rise = to(rise, w.rise / 0.5, 0.14, dt); swing = to(swing, gaze, 0.035, dt); nod = to(nod, f.pitch, 0.08, dt); land = to(land, brake, 0.07, dt);
            if (Math.floor((beat - 1.2) / (Math.PI * 2)) !== was) { was = Math.floor((beat - 1.2) / (Math.PI * 2)); if (wide > 0.15) playWingbeat(0.3 + 0.8 * w.wide); }
            if ((call -= s * (0.4 + w.effort)) <= 0) { call = 6 + 3 * Math.random(); playBeast('chirr', 0); }
            const root = 0.14 + wide * w.stroke + 0.4 * brake, hand = -0.08 + wide * late - 0.12 * glide - 0.08 * brake, back = 0.24 * glide * Math.min(1, Math.max(0, f.speed - 0.7) * 1.6) - 0.1 * brake, tilt = -0.34 * brake - 0.13 * wide * Math.cos(beat);
            m.inL.rotation.set(tilt, back, root); m.inR.rotation.set(tilt, -back, -root); m.outL.rotation.set(0, back * 1.4, hand); m.outR.rotation.set(0, -back * 1.4, -hand);
            // The hand opens on the way down and to brake, and folds a little on the way up
            const open = 0.72 + 0.2 * brake + 0.14 * glide - 0.3 * up * w.wide; for (const { q, s: k, i } of fan) q.rotation.set(0, k * (-0.16 + i / (FAN - 1) * 1.72 * open), k * (0.05 * (3 - i) * wide * late + 0.07 * brake * Math.sin(t * 17 + i)));
            _tip.set(3.7, 0, 0.3).applyEuler(m.outL.rotation).add(m.outL.position).applyEuler(m.inL.rotation).add(m.inL.position); tips[0] = _tip.x; tips[1] = _tip.y; tips[2] = _tip.z;
            group.position.y = -0.5 * wide * w.stroke; group.rotation.x = -0.32 * brake; me.kick = Math.max(0, me.kick - 0.16 * dt); me.throwing = Math.max(0, me.throwing - 0.04 * dt); me.heave = Math.max(0, me.heave - 0.05 * dt); me.open = Math.max(0, me.open - 0.022 * dt);
            [m.neck0, m.neck1].forEach((n, i) => n.rotation.set([-0.5, 0.18][i] * (1 - 0.55 * glide) - 0.1 * nod - 0.16 * rise + 0.03 * Math.sin(beat - i), 0.22 * gaze, 0)); m.head.rotation.set(0.3 * (1 - glide) - 0.14 * nod - 0.2 * rise + 0.3 * brake - 0.3 * Math.min(1, me.open), 0.26 * gaze, -0.14 * gaze);
            m.beak.rotation.x = 0.03 + 0.02 * Math.sin(t * 2) + 0.55 * Math.min(1, me.open);
            // Legs drawn up in flight, put out to brake
            const tuck = 1 - land; m.foreL.rotation.x = m.foreR.rotation.x = 1.15 * tuck - 0.5 * land + 0.05 * Math.sin(beat); m.hindL.rotation.x = m.hindR.rotation.x = 1.2 * tuck - 0.35 * land + 0.06 * Math.sin(beat - 0.6);
            tails.forEach((n, i) => n.rotation.set([0.12, -0.1, -0.14, 0][i] + 0.07 * Math.sin(beat - 1 - i * 0.8) + 0.08 * nod + 0.16 * land, -0.2 * swing + 0.09 * Math.sin(t * 1.9 - i * 0.9), 0));
            const wind = Math.min(1, f.speed), throwing = Math.max(0, (me.throwing - 0.75) * 4); m.rider.rotation.set(0.08 + 0.16 * wind - 0.12 * brake, 0.3 * gaze, -0.1 * w.lean);
            // His hands: a throw is seen through before he takes up something else, and with no hammer or barrel left he goes back to the crossbow
            const busy = me.throwing > 0.3 || me.heave > 0.3; if (!busy && !(me.holds === 'missile' ? state.missileAmmo : me.holds === 'bomb' ? state.bombAmmo : 1)) me.wants = 'gun';
            if (!busy && me.wants !== me.holds) { me.holds = me.wants; me.raised = 0; } me.raised = Math.min(1, me.raised + 0.1 * dt);
            const low = (1 - me.raised) ** 2, bow = me.holds === 'gun', hammer = me.holds === 'missile', heave = Math.sin(Math.PI / 2 * Math.min(1, 2 * (1 - me.heave))) * (me.heave > 0 ? Math.min(1, me.heave * 3) : 0);
            m.bow.visible = bow; m.arm.visible = m.rein.visible = hammer; m.lift.visible = me.holds === 'bomb'; m.nock.visible = me.kick < 0.05; m.hammer.visible = !(me.throwing > 0.05 && me.throwing < 0.6); m.barrel.visible = !(me.heave > 0.05 && me.heave < 0.75);
            // (the hammer: held up, drawn back, and over)
            m.bow.rotation.set(-0.1 - 0.25 * rise - 0.14 * me.kick + 0.9 * low, 0.15 * gaze, -0.16); m.bow.position.z = -0.22 * me.kick; m.arm.rotation.set(-1.75 - 0.9 * throwing + 2.4 * Math.max(0, Math.min(1, (0.75 - me.throwing) * 5)) * Math.min(1, me.throwing * 4) + 1.6 * low, 0, 0.32);
            m.lift.rotation.set(-0.1 + 1.3 * heave + 1.6 * low, 0, 0);
        },
    };
}
