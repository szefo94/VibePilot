/**
 * The models of the bosses that may be drawn instead of the first ones (rivals.js, rooms/kitchenToaster.js, rooms/classroomStapler.js).
 * Every origin is where the thing stands or turns, its front is +z.
 *
 *   monkeyBody, monkeyHead, monkeyArm(s), cymbal     the wind-up monkey: arms hinge at the shoulder and reach along +z, the cymbal's
 *                                                    face looks along x. MONKEY says where they sit
 *   drumStick, tornSkin                              what he drums with, along +z from his fist; the hole in the toy drum, flat on y = 0
 *   mole, moleHand(s), moleHelmet, molehill          the mole, from the waist up
 *   kite, kiteBow(i)                                 the dragon kite, flat across z, its face to +z
 *   droneBody, droneRotor(i), remote                 the quadcopter; DRONE.arm: how far out its rotors sit
 *   toasterBody, toasterLever, toasterGlow, toast    the toaster, its slots along x
 *   staplerBase, staplerJaw, staplerStaples, staple, stapleBox     the stapler; the jaw hinges at STAPLER.hinge
 * What is here is what they are hit by, and it stays; what is drawn over it is in rivalLooks.js. Baked once and shared (models.js model). Nothing three.js is built when this module loads.
 */
import { cushion, tube } from '../world/roomKit.js';
import { ball, box, cyl, p } from './models.js';
import * as look from './rivalLooks.js';
import { worn } from './wareKit.js';

const TAU = Math.PI * 2, FUR = 0x7a4a2c, SKIN = 0xe8b98c, RED = 0xd03a32, GOLD = 0xf0b62e, WHITE = 0xf6f1e4, DARK = 0x26272d, STEEL = 0xc2ccd3, INK = 0x3b3f4a, PINK = 0xf0a0a8, MOLE = 0x4c4652;
/** Turned about y; the points may run up or down (three.js wants them upwards, or it is inside out). */
const lathe = (points, n = 28) => new THREE.LatheGeometry((points[0][1] > points.at(-1)[1] ? [...points].reverse() : points).map(([r, y]) => new THREE.Vector2(r, y)), n);
const ring = (r, t, seg = 28) => new THREE.TorusGeometry(r, t, 8, seg);
/** Hit by the parts of `build`, drawn as those of `drawn` (rivalLooks.js). */
const solid = (key, build, drawn, look) => worn(`rival.${key}`, build, drawn, look);
const both = fn => [-1, 1].flatMap(fn);

export const MONKEY = Object.freeze({ head: [0, 122, 4], shoulder: [34, 98, 6], reach: 56, key: [0, 74, -34] });
export const monkeyBody = () => solid('monkey.body', () => [
    p(cyl(58, 62, 12, 32), RED, 0, 6), p(ring(60, 2.6), GOLD, 0, 11, 0, { rx: TAU / 4 }), p(ball(38, 24), FUR, 0, 68, 0, { sy: 1.2 }), p(ball(30, 20), GOLD, 0, 72, 11, { sy: 1.15 }), ...[56, 72, 88].map(y => p(ball(3), RED, 0, y, 42 - Math.abs(y - 72) * 0.12)),
    ...both(s => [p(tube([[s * 20, 34, 6], [s * 36, 30, 28], [s * 34, 20, 48]], 14, 14, 12), s > 0 ? RED : WHITE), p(cushion(20, 14, 30, 6), DARK, s * 34, 19, 56)]), ...[0, 1, 2].map(k => p(ring(14.6, 2, 18), RED, -(27 + k * 4), 31 - k * 3, 16 + k * 11, { ry: 0.4 })), p(cyl(30, 34, 9, 24), WHITE, 0, 104),
    p(tube([[0, 40, -34], [0, 34, -56], [14, 52, -70], [8, 76, -72]], 4, 20, 8), FUR), p(cyl(8, 8, 6, 16), STEEL, 0, 74, -35, { rx: TAU / 4 })], look.monkeyBody);
export const monkeyHead = () => solid('monkey.head', () => [
    p(ball(29, 24), FUR, 0, 22), p(ball(20, 18), SKIN, 0, 13, 15, { sx: 1.15, sy: 0.72 }), p(ball(16, 16), SKIN, 0, 30, 16, { sx: 1.3, sy: 0.75 }), p(cushion(26, 9, 5, 2), WHITE, 0, 9, 33), ...[-9, -3, 3, 9].map(x => p(box(0.9, 9, 5.6), DARK, x, 9, 33)),
    ...both(s => [p(ball(11, 16), SKIN, s * 29, 24, 0, { sx: 0.5 }), p(ball(7.4, 16), WHITE, s * 10, 32, 27), p(ball(3.2), DARK, s * 9.4, 32, 33.5), p(cushion(13, 3, 4, 1.2), FUR, s * 10, 41, 30, { rz: -s * 0.35 })]), p(ball(3.4), DARK, 0, 21, 37, { sx: 1.4 }),
    p(cyl(17, 19, 18, 22), RED, 0, 56, -2), p(cyl(25, 25, 3, 22), RED, 0, 47, -2), p(cyl(17.4, 17.4, 3, 22), GOLD, 0, 60, -2), p(tube([[0, 65, -2], [14, 66, 4], [18, 54, 8]], 1.4, 10, 6), GOLD), p(ball(4), GOLD, 18, 52, 8)], look.monkeyHead);
export const monkeyArm = s => solid(`monkey.arm${s}`, () => [p(ball(12, 16), GOLD, 0, 0, 0), p(tube([[0, 0, 0], [s * 9, -9, 24], [0, -4, 50]], 8, 16, 10), FUR), p(ball(10, 14), SKIN, 0, -4, 54)], () => look.monkeyArm(s));
export const cymbal = () => solid('cymbal', () => [p(lathe([[0, 9], [9, 8], [13, 3], [32, 0], [33, -1.4], [12, 0.6], [0, 6]], 36), GOLD, 0, 0, 0, { rz: TAU / 4 }), ...[17, 24].map(r => p(ring(r, 0.7, 36), 0xc48a18, -2.4, 0, 0, { ry: TAU / 4 })), p(ball(4), RED, -9, 0, 0)], look.cymbal);
export const drumStick = () => solid('drumStick', () => [p(cyl(2.6, 1.9, 58, 12), 0xd9a866, 0, 0, 21, { rx: TAU / 4 }), p(ball(4.6, 14), WHITE, 0, 0, 52)], look.drumStick);
export const tornSkin = () => solid('tornSkin', () => [p(cyl(38, 38, 0.8, 26), DARK), ...Array.from({ length: 9 }, (_, i) => { const a = i * TAU / 9 + (i % 2) * 0.12; return p(new THREE.ConeGeometry(12, 22 + i % 3 * 6, 3), WHITE, Math.cos(a) * 36, 7, Math.sin(a) * 36, { sz: 0.18, ry: -a + TAU / 4, rx: -0.5, order: 'YXZ' }); })], look.tornSkin, { side: THREE.DoubleSide });
export const note = () => solid('note', () => [p(ball(0.62, 12), 0x3a7bff, 0, -0.5, 0, { sx: 1.2, sy: 0.85 }), p(box(0.16, 1.6, 0.16), 0x3a7bff, 0.62, 0.3), p(cushion(0.7, 0.4, 0.2, 0.08), 0x3a7bff, 0.95, 0.95)], look.note, { emissive: 0x16357a });

export const mole = () => solid('mole.body', () => [
    p(lathe([[0, -90], [44, -90], [48, -30], [47, 20], [40, 56], [26, 80], [0, 90]], 30), MOLE), p(ball(30, 18), 0x7d7382, 0, 6, 24, { sy: 1.5, sz: 0.85 }), p(tube([[0, 52, 34], [0, 50, 52], [0, 54, 66]], 11, 12, 14), PINK), p(ball(12, 16), PINK, 0, 55, 68), ...both(s => [p(ball(2.4), 0xb05860, s * 4.4, 56, 79), p(cyl(12, 12, 6, 24), DARK, s * 16, 68, 34, { rx: 1.35 }), p(cyl(9, 9, 7, 24), 0x8fd4f0, s * 16, 68, 35, { rx: 1.35 }), ...[0, 1, 2].map(k => p(tube([[s * 10, 48, 58], [s * 26, 46 + k * 5, 66], [s * 38, 42 + k * 9, 62]], 0.6, 8, 4), WHITE))]), p(ring(43, 3), DARK, 0, 66, 0, { rx: TAU / 4 }), p(cushion(9, 11, 5, 2), WHITE, 0, 36, 50)], look.mole);
export const moleHand = s => solid(`mole.hand${s}`, () => [p(tube([[0, 0, 0], [s * 14, 2, 10], [s * 22, 8, 24]], 9, 12, 10), MOLE), p(ball(15, 16), PINK, s * 25, 11, 30, { sz: 0.6 }), ...[-2, -1, 0, 1, 2].map(k => p(new THREE.ConeGeometry(3, 15, 8), WHITE, s * 25 + k * 6.6, 26 - Math.abs(k) * 2.4, 34, { rz: -k * 0.2 }))], () => look.moleHand(s));
export const moleHelmet = () => solid('mole.helmet', () => [p(lathe([[0, 34], [20, 30], [36, 14], [40, 0], [48, -3], [48, -6], [38, -4], [30, 10], [0, 26]], 30), 0xf2b82c), p(cushion(9, 7, 66, 3), 0xd89a18, 0, 27), p(cyl(11, 13, 9, 20), STEEL, 0, 14, 38, { rx: 1.3 }), p(cyl(9, 9, 10, 20), 0xfff6c8, 0, 14.6, 40, { rx: 1.3 })], look.moleHelmet);
export const molehill = () => solid('molehill', () => [p(lathe([[0, 24], [26, 22], [46, 20], [62, 14], [84, 3], [92, -2]], 26), 0xa87f4a), ...Array.from({ length: 16 }, (_, i) => p(ball(6 + i % 4 * 2.4, 7), i % 2 ? 0x94703e : 0xb98f58, Math.cos(i * 2.4) * (48 + i % 3 * 14), 14 - i % 3 * 5, Math.sin(i * 2.4) * (48 + i % 3 * 14)))], look.molehill);

export const kite = () => {
    const face = (points, z, color) => { const s = new THREE.Shape(); points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return p(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }).translate(0, 0, z), color); };
    return solid('kite', () => [face([[0, 92], [66, 14], [0, -88], [-66, 14]], -1.6, 0xd8342c), face([[0, 92], [66, 14], [0, 14]], 0, GOLD), face([[0, -88], [-66, 14], [0, 14]], 0, GOLD), p(cyl(2, 2, 180, 8), 0x8d5d36, 0, 2, -3), p(cyl(1.8, 1.8, 132, 8), 0x8d5d36, 0, 14, -3, { rz: TAU / 4 }),
        ...both(s => [p(ball(13, 18), WHITE, s * 23, 24, 3, { sz: 0.45 }), p(ball(5.4), DARK, s * 20, 23, 9, { sz: 0.6 }), p(cushion(28, 6, 4, 2), 0x2f8f58, s * 23, 40, 5, { rz: -s * 0.42 }), p(new THREE.ConeGeometry(7, 26, 10), 0x2f8f58, s * 30, 66, 1, { rz: -s * 0.35 }), p(ball(4), DARK, s * 7, 4, 5), p(ring(12, 2.6, 16), 0x2f8f58, s * 50, 13, 3)]), p(ball(14, 16), 0x2f8f58, 0, 3, 3, { sx: 1.25, sy: 0.62, sz: 0.5 }), p(cushion(46, 14, 4, 4), DARK, 0, -18, 3), ...[-16, -8, 0, 8, 16].map((x, i) => p(new THREE.ConeGeometry(3.6, 10, 6), WHITE, x, i % 2 ? -21 : -15, 6, { rx: i % 2 ? 0 : Math.PI })), p(tube([[0, -24, 5], [3, -40, 8], [-3, -54, 9]], 4.5, 12, 8), RED)], look.kite, { side: THREE.DoubleSide, emissive: 0x2c2014 });
};
export const kiteBow = i => solid(`kite.bow${i % 3}`, () => { const c = [0x3f86d6, GOLD, 0x4ea45a][i % 3]; return [...both(s => [p(new THREE.ConeGeometry(13, 24, 4), c, s * 13, 0, 0, { rz: s * TAU / 4, sz: 0.5 })]), p(ball(6), WHITE)]; }, () => look.kiteBow(i));
export const dart = () => solid('dart', () => [p(new THREE.ConeGeometry(0.62, 2.4, 4), WHITE, 0, 0, 0, { sz: 0.4 }), p(box(1.5, 0.5, 0.1), RED, 0, -0.8)], look.dart, { emissive: 0x4a4a4a });

export const DRONE = Object.freeze({ arm: 56 });
export const droneBody = () => solid('drone.body', () => [p(cushion(56, 24, 72, 9), DARK, 0, 0), p(cushion(40, 8, 52, 4), 0x3d4152, 0, 14), p(cushion(30, 13, 5, 3), 0xff3d9a, 0, 3, 37), ...both(s => [p(ball(5.4), WHITE, s * 8, 4, 39), p(ball(2.6), DARK, s * 8, 4, 44), p(tube([[s * 20, -10, 24], [s * 30, -26, 26], [s * 30, -27, -26], [s * 20, -10, -24]], 2.4, 18, 8), STEEL), p(cyl(3.6, 3.6, 26, 12), STEEL, s * 14, -9, 34, { rx: TAU / 4 }), ...both(z => [p(tube([[s * 20, 2, z * 20], [s * DRONE.arm, 6, z * DRONE.arm]], 5, 6, 10), 0x4c5166), p(cyl(9, 10, 12, 18), 0x4c5166, s * DRONE.arm, 7, z * DRONE.arm), p(ball(3), z > 0 ? 0x5dff7a : 0xff4a3a, s * DRONE.arm, -2, z * DRONE.arm)])]), ...[0, 1, 2].map(k => p(cushion(7, 3, 30, 1), [0xff3d9a, 0x2fe0ff, 0x9dff5a][k], -10 + k * 10, 18, -4))], look.droneBody);
export const droneRotor = i => solid(`drone.rotor${i % 2}`, () => [p(ring(29, 2.4, 32), i % 2 ? 0xff3d9a : 0x2fe0ff, 0, 0, 0, { rx: TAU / 4 }), p(cyl(4.6, 5.4, 9, 14), DARK, 0, 1), ...[0, 1, 2].map(k => p(cushion(25, 2, 7, 0.9), WHITE, Math.cos(k * TAU / 3) * 14, 3, -Math.sin(k * TAU / 3) * 14, { ry: k * TAU / 3 }))], () => look.droneRotor(i));
export const remote = () => solid('remote', () => [p(cushion(66, 15, 42, 6), DARK, 0, 8), ...both(s => [p(cyl(8, 9, 5, 18), 0x4c5166, s * 18, 17, 4), p(cyl(2.4, 2.4, 13, 10), STEEL, s * 18, 23, 4), p(ball(5), s > 0 ? 0xff3d9a : 0x2fe0ff, s * 18, 30, 4), p(cyl(1.4, 2, 50, 8), STEEL, s * 24, 36, -20, { rz: -s * 0.24 })]), p(cushion(17, 3, 10, 1), 0x5dff7a, 0, 16, -8)], look.remote);

const oven = () => { const s = new THREE.Shape(); [[-74, 0], [74, 0], [78, 40], [70, 82], [58, 92], [-58, 92], [-70, 82], [-78, 40]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return new THREE.ExtrudeGeometry(s, { depth: 64, bevelEnabled: true, bevelSize: 6, bevelThickness: 8, bevelSegments: 3 }).translate(0, 0, -32); };
export const toasterBody = () => solid('toaster.body', () => [p(oven(), 0x9fd0c4, 0, 10), p(cushion(140, 10, 78, 4), DARK, 0, 6), ...[-15, 15].map(z => p(cushion(112, 5, 15, 2), DARK, 0, 109, z)), ...[-1, 1].flatMap(z => [p(cushion(118, 5, 3, 1.4), STEEL, 0, 82, z * 41), p(cushion(118, 5, 3, 1.4), STEEL, 0, 28, z * 41)]), ...both(s => [p(cyl(12, 12, 4, 24), WHITE, s * 27, 60, 42, { rx: TAU / 4 }), p(ball(5), DARK, s * 25, 60, 45), p(cushion(27, 6, 5, 2), DARK, s * 27, 77, 43, { rz: -s * 0.3 }), p(cushion(9, 50, 5, 2), DARK, s * 84, 58, 0), ...both(z => [p(cyl(6, 7, 7, 12), DARK, s * 56, 1, z * 28)])]), p(cushion(56, 8, 4, 2), DARK, 0, 40, 42), ...[-18, -6, 6, 18].map(x => p(box(7, 5, 3), WHITE, x, 41.5, 44))], look.toasterBody);
export const toasterLever = () => solid('toaster.lever', () => [p(cushion(26, 11, 28, 4), RED, 8, 0), p(cushion(12, 6, 16, 2), WHITE, 13, 5)], look.toasterLever);
export const toasterGlow = () => { const m = solid('toaster.glow', () => [-15, 15].flatMap(z => [p(cushion(106, 2, 11, 0.8), 0xff7a2a, 0, 0, z), ...Array.from({ length: 9 }, (_, i) => p(box(2, 3, 10), 0xffd08a, -48 + i * 12, 0.6, z))]), look.toasterGlow, { emissive: 0xff5a10 }); m.userData.noHit = true; m.castShadow = false; return m; };
export const toast = () => solid('toast', () => [p(cushion(1.8, 1.7, 0.42, 0.18), 0xb9793a), p(cushion(1.45, 1.35, 0.5, 0.16), 0xecc68a), p(cushion(0.5, 0.45, 0.58, 0.1), 0xffe27a, 0.1, 0.15)], look.toast, { emissive: 0x3a2410 });

export const STAPLER = Object.freeze({ hinge: [0, 34, -74] });
export const staplerBase = () => solid('stapler.base', () => [p(cushion(46, 14, 176, 6), INK, 0, 9), p(cushion(34, 5, 120, 2), STEEL, 0, 17, 16), p(cushion(24, 4, 18, 1.4), DARK, 0, 20, 72), ...both(s => [p(cushion(6, 34, 34, 2.4), INK, s * 19, 27, -70), p(cyl(5, 5, 4, 14), GOLD, s * 23, 34, -74, { rz: TAU / 4 })])], look.staplerBase);
/** Closed it lies along +z; opened it is turned back about x. */
export const staplerJaw = () => solid('stapler.jaw', () => [p(cushion(38, 15, 164, 7), RED, 0, 14, 80), p(cushion(30, 8, 154, 3), STEEL, 0, 3, 80), ...both(s => [p(ball(10, 16), WHITE, s * 13, 25, 128), p(ball(4.4), DARK, s * 12, 27, 136), p(cushion(16, 5, 6, 2), DARK, s * 13, 35, 131, { rz: -s * 0.4 })]), ...both(s => [0, 1, 2, 3, 4].map(k => p(new THREE.ConeGeometry(3.4, 11, 6), WHITE, s * 14, -4, 92 + k * 15, { rx: Math.PI }))), p(cushion(26, 4, 40, 1.6), WHITE, 0, 22, 72)], look.staplerJaw);
export const staplerStaples = () => solid('stapler.staples', () => Array.from({ length: 14 }, (_, i) => p(cushion(22, 13, 5, 1), i % 2 ? STEEL : 0x97a4ae, 0, 0, -45 + i * 7)), look.staplerStaples);
export const staple = () => solid('staple', () => [p(box(1.7, 0.22, 0.22), STEEL, 0, -0.5), ...both(s => [p(box(0.22, 1.5, 0.22), STEEL, s * 0.78, 0.2)])], look.staple, { emissive: 0x5a6068 });
export const stapleBox = () => solid('staple.box', () => [p(cushion(66, 26, 40, 2), 0xf4e08a, 0, 13), p(cushion(58, 3, 32, 1), 0x3f86d6, 0, 26), p(cushion(34, 13, 3, 1), WHITE, 0, 14, 20), ...[-14, 0, 14].map(x => p(box(9, 1.4, 1.6), DARK, x, 14, 21.6))], look.stapleBox);
