/**
 * The workshop's moving pieces and its crew: the knife switch, the charger and its battery, the train, the signals at the
 * points, the crane with its magnet, the śrubodrons and the Driller. Models only, about the origin with +z ahead;
 * workshopPlay.js says what they do.
 *
 *   knife                    the switch's blades on their hinge (the origin), up; the plate behind them is part of workshopLook.js
 *   engine, wagon, battery   the train: origins on the rails; the battery stands on the wagon, or in the charger, or in the crane
 *   signal, arm              a post beside the points and its disc on top (the origin of `arm` is the disc's middle)
 *   bridge, trolley, hook    the crane: its beam along z, the trolley under it, the magnet; button: its push-button, hanging from the origin
 *   fuse, fuseBox, fuseLamp  a screw-in fuse, origin in its middle; the box it goes into, facing +x; the lamp over one of its three seats
 *   weight, plate            what the Driller hides behind: a ten-kilo weight and a sheet of steel, both hanging from the origin; IRON their heights
 *   nutBody, nutWings        a śrubodron, a flying wing nut: a bolt with eyes, and what it flies with
 *   drillBody, drillChuck, drillPack, drillMotor, drillCart     the boss in its parts, `DRILL` says where they sit
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, STEEL = 0xb9c2cc, DARK = 0x2c3138, RED = 0xd23c2e, YELLOW = 0xf2b41c, TEAL = 0x1f8a8a, BRASS = 0xd9ae5a, CREAM = 0xf3e8cf, OAK = 0xa87442;
const smooth = (key, build, look = {}) => { const m = model(`shop.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.4, metalness: 0.15, ...look }); return m; };
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** A six-sided prism `r` across its corners, lying along y. */
const hex = (r, h) => new THREE.CylinderGeometry(r, r, h, 6);
const wheel = (r, w, c, x, y, z) => [p(cyl(r, r, w, 20), c, x, y, z, { rz: Math.PI / 2 }), p(cyl(r * 0.6, r * 0.6, w + 1, 16), DARK, x, y, z, { rz: Math.PI / 2 }), p(cyl(r * 0.25, r * 0.25, w + 3, 10), BRASS, x, y, z, { rz: Math.PI / 2 })];

export const knife = () => smooth('knife', () => [...[-1, 1].map(s => p(cushion(5, 62, 9, 2), 0xd98a4a, 0, 31, s * 14)), p(cushion(10, 10, 46, 4), DARK, 2, 62, 0), p(cyl(6, 7, 34, 14), RED, 8, 62, 0, { rz: Math.PI / 2 }), p(ball(8), RED, 26, 62, 0), p(cyl(4, 4, 40, 10), STEEL, 0, 0, 0, { rx: Math.PI / 2 })], { metalness: 0.4 });

// --- The fuses ---
export const fuse = () => { const m = smooth('fuse', () => [p(lathe([[0, -13], [7, -13], [8, -9], [8, -1], [15, 1], [16, 5], [16, 14], [12, 17], [0, 17]], 28), CREAM), p(cyl(8.6, 8.6, 9, 24), BRASS, 0, -8), p(cyl(4, 4, 5, 14), BRASS, 0, -15), p(cyl(7.5, 7.5, 2, 20), RED, 0, 17), p(cyl(3, 3, 3, 12), 0xffffff, 0, 17.5)], { roughness: 0.25 }); m.material.emissive.set(0x4a3a18); return m; };
/** Three seats beside each other along z at x = 12, their lamps over them. */
export const fuseBox = () => smooth('fuse.box', () => [p(cushion(20, 92, 150, 5), 0x3a4148, 0, 0), p(cushion(6, 78, 136, 3), CREAM, 9, 0), ...[-44, 0, 44].flatMap(z => [p(cyl(17, 17, 5, 26), DARK, 13, -8, z, { rz: Math.PI / 2 }), p(cyl(9, 9, 6, 20), BRASS, 13, -8, z, { rz: Math.PI / 2 })]), p(cushion(5, 10, 60, 2), YELLOW, 11, -34), ...[-1, 1].map(s => p(cyl(4, 4, 320, 10), 0x8d959c, -4, 206, s * 40))]);
export const fuseLamp = () => { const m = smooth('fuse.lamp', () => [p(ball(6, 14), 0xffffff)]); m.material.color.set(0x5a2420); return m; };

// --- What the Driller hides behind ---
export const IRON = Object.freeze({ weight: 76, plate: 210 });
export const weight = () => smooth('weight', () => [p(lathe([[0, -76], [30, -76], [33, -72], [33, -34], [28, -28], [13, -24], [11, -18], [0, -18]], 30), 0x4a525b), p(cyl(9, 9, 12, 18), 0x4a525b, 0, -16), p(cyl(17, 19, 9, 24), 0x4a525b, 0, -5), p(cyl(33.6, 33.6, 9, 30), YELLOW, 0, -54), p(cyl(12, 12, 1.6, 20), 0x7c8792, 0, -0.6)], { metalness: 0.35 });
export const plate = () => smooth('plate', () => [p(cushion(128, 200, 7, 2), 0x7c8792, 0, -110), ...[-1, 1].flatMap(s => [p(tube([[s * 40, -12, 0], [s * 40, 0, 3], [s * 40, 0, 16], [s * 40, -8, 18]], 3.6, 10), DARK), ...[-26, -194].map(y => p(cyl(5, 5, 10, 12), STEEL, s * 54, y, 0, { rx: Math.PI / 2 }))]), ...[-2, -1, 0, 1, 2].map(i => p(cushion(12, 40, 8, 1), i % 2 ? DARK : YELLOW, i * 25, -178, 0, { rz: 0.6 })), p(cushion(60, 12, 14, 3), STEEL, 0, -6)], { metalness: 0.35 });

// --- The train and what it carries ---
/** 46 wide, 34 tall, its contacts on top: the yellow kind that fits every tool in the shop. */
export const battery = () => smooth('battery', () => [p(cushion(40, 30, 48, 5), DARK, 0, 15), p(cushion(41.5, 11, 49.5, 4), YELLOW, 0, 14), p(cushion(28, 8, 34, 3), 0x3d434c, 0, 32), ...[-1, 1].map(s => p(box(4, 3, 22), BRASS, s * 8, 36.4, 0)), ...[0, 1, 2, 3].map(i => p(box(4, 5, 1.6), i < 3 ? 0x5dff7a : 0x23582e, -9 + i * 6, 15, 25)), p(profile([[-3, -5], [2, 0], [-0.5, 0.5], [3, 6], [-2, 1], [0.5, 0]], 1.4), DARK, 21, 14, 0, { ry: Math.PI / 2 })]);
export const engine = () => smooth('engine', () => {
    const out = [p(cushion(30, 9, 78, 3), DARK, 0, 15), p(cyl(14, 14, 44, 24), RED, 0, 32, 11, { rx: Math.PI / 2 }), p(cyl(15, 15, 5, 24), BRASS, 0, 32, 4, { rx: Math.PI / 2 }), p(cyl(15, 15, 4, 24), DARK, 0, 32, 34, { rx: Math.PI / 2 }), p(cyl(11, 11, 2, 20), BRASS, 0, 32, 37, { rx: Math.PI / 2 }), p(cushion(31, 34, 25, 3), TEAL, 0, 36, -23), p(cushion(37, 5, 33, 2), CREAM, 0, 55, -23), p(lathe([[4, 0], [4.6, 12], [8, 20], [8, 23], [5, 23]], 18), DARK, 0, 45, 24), p(ball(6), BRASS, 0, 46, 8), p(cushion(33, 7, 5, 2), RED, 0, 13, 40)];
    for (const s of [-1, 1]) { for (const [z, r] of [[-26, 10], [-3, 10], [20, 7.5]]) out.push(...wheel(r, 4, RED, s * 15, r, z)); out.push(p(cushion(3, 3.6, 28, 1), STEEL, s * 19, 10, -14), p(cushion(2, 14, 12, 1), 0xbfe3f2, s * 15.6, 40, -23), p(cyl(4, 4, 5, 12), 0xfff0b0, s * 9, 20, 41, { rx: Math.PI / 2 }), p(cyl(4.4, 4.4, 6, 12), DARK, s * 9, 13, 44, { rx: Math.PI / 2 })); }
    for (let i = -3; i <= 3; i++) out.push(p(box(2.4, 12, 2), YELLOW, i * 4.4, 7, 44 - Math.abs(i) * 1.6, { rx: 0.4 })); // the cowcatcher
    return out;
});
export const wagon = () => smooth('wagon', () => [p(cushion(40, 7, 62, 2), OAK, 0, 15), ...[-1, 1].flatMap(s => [p(cushion(3, 9, 60, 1), 0x8a5a30, s * 19, 22), p(cushion(38, 9, 3, 1), 0x8a5a30, 0, 22, s * 29), ...[-19, 19].flatMap(z => wheel(8, 4, STEEL, s * 15, 8, z))]), p(cyl(2, 2, 18, 8), DARK, 0, 12, 38, { rx: Math.PI / 2 })]);
export const signal = () => smooth('signal', () => [p(cushion(24, 6, 24, 2), DARK, 0, 3), p(cyl(3, 4, 58, 12), CREAM, 0, 32), ...[14, 34].map(y => p(cyl(4.4, 4.4, 9, 12), RED, 0, y)), p(cushion(7, 5, 34, 2), STEEL, 0, 8, -20)]);
export const arm = ok => smooth(`arm.${ok}`, () => [p(cyl(19, 19, 4, 32), ok ? 0x3fbf5a : RED, 0, 0, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(19, 2.4, 8, 32), CREAM), ...(ok ? [p(cushion(24, 6, 6, 1), CREAM, -2, 0, 0), ...[-1, 1].map(s => p(cushion(13, 5, 6, 1), CREAM, 7, s * 4, 0, { rz: -s * 0.75 }))] : [p(cushion(27, 7, 6, 1), CREAM)])]);

// --- The crane ---
export const bridge = long => smooth('bridge', () => { const out = [p(cushion(9, 9, long, 1), YELLOW, -14, 18), p(cushion(9, 9, long, 1), YELLOW, 14, 18), p(cushion(9, 9, long, 1), YELLOW, 0, -14)]; const n = Math.round(long / 46); for (let i = 0; i < n; i++) { const z = (i + 0.5) / n * long - long / 2; for (const s of [-1, 1]) out.push(p(box(3.4, 40, 3.4), YELLOW, s * 7, 2, z, { rx: i % 2 ? 0.72 : -0.72, rz: -s * 0.4, order: 'ZXY' })); } for (const s of [-1, 1]) out.push(p(cushion(74, 26, 20, 4), DARK, 0, 24, s * (long / 2 - 8))); return out; });
export const trolley = () => smooth('trolley', () => [p(cushion(50, 20, 54, 4), 0x3a5f7a, 0, 32), p(cyl(13, 13, 40, 20), STEEL, 0, 48, 0, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(17, 17, 4, 20), DARK, 0, 48, s * 20, { rx: Math.PI / 2 })), p(cushion(20, 16, 24, 3), RED, 22, 48, 0)]);
export const hook = () => smooth('hook', () => [p(cyl(30, 34, 12, 36), RED, 0, 6), p(cyl(34, 34, 7, 36), STEEL, 0, -3), p(cyl(12, 24, 12, 24), DARK, 0, 17), p(new THREE.TorusGeometry(8, 3, 8, 20), BRASS, 0, 29), ...[0, 1, 2].map(i => p(tube([[Math.cos(i * 2.1) * 24, 12, Math.sin(i * 2.1) * 24], [0, 34, 0]], 1.6, 3), DARK))], { metalness: 0.35 });
export const cable = () => smooth('cable', () => [p(cyl(1.8, 1.8, 1, 6), DARK, 0, -0.5)]);
export const button = () => smooth('button', () => [p(cyl(2.4, 2.4, 280, 8), DARK, 0, 140), p(cushion(30, 62, 22, 6), YELLOW, 0, -20), p(cyl(10, 10, 8, 20), 0x3fbf5a, 0, -8, 12, { rx: Math.PI / 2 }), p(cyl(10, 10, 8, 20), RED, 0, -34, 12, { rx: Math.PI / 2 }), p(cyl(5, 8, 12, 12), DARK, 0, 14)]);

// --- Śrubodrons ---
export const nutBody = () => smooth('nut.body', () => {
    const out = [p(hex(13, 13), STEEL, 0, -20), p(cyl(6.5, 6.5, 40, 14), 0x98a3ae, 0, 0), p(hex(15, 14), BRASS, 0, -2, 0, { ry: Math.PI / 6 }), p(cyl(17, 17, 2.4, 24), STEEL, 0, -10)];
    for (let i = 0; i < 9; i++) out.push(p(new THREE.TorusGeometry(6.6, 0.9, 5, 14), 0x6f7a85, 0, -16 + i * 4, 0, { rx: Math.PI / 2 + 0.1 }));
    for (const s of [-1, 1]) out.push(p(ball(5), 0xffffff, s * 6, 1, 11), p(ball(2.4, 8), 0x14181d, s * 5.6, 0.6, 15.4), p(cushion(9, 2.2, 3, 1), DARK, s * 6.4, 6.6, 13, { rz: s * 0.4 }), p(tube([[s * 9, -20, 4], [s * 17, -30, 8], [s * 14, -40, 14]], 1.6, 8), DARK)); // two little claws of wire
    return out;
}, { roughness: 0.3 });
export const nutWings = () => smooth('nut.wings', () => [p(cyl(8, 10, 9, 18), BRASS), ...[-1, 1].flatMap(s => [p(cushion(24, 15, 4, 2), BRASS, s * 19, 6, 0, { rz: s * 0.35 }), p(cyl(8, 8, 4, 20), BRASS, s * 31, 11, 0, { rx: Math.PI / 2 })])], { roughness: 0.3 });

// --- The Driller: a cordless drill on a flat truck ---
export const DRILL = Object.freeze({ axis: 142, chuck: 62, motor: -64, bit: 94, pack: [0, 26, -22] }); // heights over the rails; the pack at the grip's foot, the bit's tip before the chuck
export const drillCart = () => smooth('drill.cart', () => [p(cushion(58, 9, 96, 3), DARK, 0, 17), p(cyl(26, 28, 8, 28), STEEL, 0, 25), ...[-1, 1].flatMap(s => [-32, 0, 32].flatMap(z => wheel(10, 6, RED, s * 19, 10, z))), ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(i => p(cushion(3, 5, 12, 1), i % 2 ? DARK : YELLOW, s * 29.5, 17, -30 + i * 20)))]);
export const drillBody = () => smooth('drill.body', () => {
    const Y = DRILL.axis, out = [p(lathe([[0, -58], [27, -58], [33, -48], [35, -10], [34, 14], [29, 30], [25, 46], [0, 46]], 36), TEAL, 0, Y, 0, { rx: Math.PI / 2 }), p(lathe([[35.6, -30], [36.6, -26], [36.6, -12], [35.6, -8]], 36), DARK, 0, Y, 0, { rx: Math.PI / 2 }), p(lathe([[25, 40], [27.6, 42], [27.6, 58], [22, 62], [0, 62]], 30), YELLOW, 0, Y, 0, { rx: Math.PI / 2 })];
    for (let i = 0; i < 20; i++) out.push(p(box(2, 5, 13), DARK, Math.sin(i / 20 * TAU) * 27.6, Y + Math.cos(i / 20 * TAU) * 27.6, 50, { rz: -i / 20 * TAU })); // the torque ring
    out.push(p(cushion(30, 84, 40, 12), TEAL, 0, 82, -24, { rx: 0.16 }), p(cushion(31.5, 60, 24, 11), DARK, 0, 82, -32, { rx: 0.16 }), p(cushion(12, 24, 13, 5), RED, 0, 98, 1, { rx: 0.2 }), p(cushion(48, 14, 60, 6), TEAL, 0, 47, -20), p(tube([[0, 52, 6], [0, 76, 22], [0, 104, 20]], 4, 12), TEAL));
    for (const s of [-1, 1]) { // eyes under a lid, vents, screws, stripes
        out.push(p(ball(11, 18), 0xffffff, s * 17, Y + 25, 22), p(ball(5.4, 12), 0xc81e14, s * 18, Y + 26, 31), p(ball(2.4, 8), 0x120808, s * 18.4, Y + 26.4, 35.6), p(cushion(25, 8, 24, 4), TEAL, s * 17, Y + 35, 23, { rz: s * 0.32, rx: 0.2 }));
        for (let i = 0; i < 5; i++) out.push(p(cushion(4, 20, 3.4, 1), DARK, s * 33.6, Y, -44 + i * 7)); for (const [y, z] of [[Y + 18, 4], [Y - 20, 2], [70, -26], [48, -40]]) out.push(p(cyl(3.6, 3.6, 3, 12), STEEL, s * (y > 100 ? 30 : y > 60 ? 15.6 : 23.6), y, z, { rz: Math.PI / 2 }));
        out.push(p(cushion(3, 10, 34, 1), YELLOW, s * 34.4, Y + 9, 2, { rx: 0.2 }));
    }
    return out;
});
/** Its jaws and the bit: they turn about z, the origin on the shell's front. */
export const drillChuck = () => smooth('drill.chuck', () => {
    const out = [p(lathe([[0, 0], [21, 0], [22, 6], [22, 22], [14, 38], [8, 42], [0, 42]], 24), DARK, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(4.4, 4.4, 46, 14), STEEL, 0, 0, 62, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(7, 14, 14), STEEL, 0, 0, 90, { rx: Math.PI / 2 })];
    for (let i = 0; i < 12; i++) out.push(p(box(2.4, 3, 14), 0x4a515b, Math.sin(i / 12 * TAU) * 22, Math.cos(i / 12 * TAU) * 22, 14, { rz: -i / 12 * TAU }));
    for (const f of [0, Math.PI]) out.push(p(tube(Array.from({ length: 25 }, (_, i) => [Math.cos(i * 0.62 + f) * 6, Math.sin(i * 0.62 + f) * 6, 44 + i * 1.8]), 2.3, 72, 6), 0xdfe5ea));
    return out;
}, { metalness: 0.35 });
/** Twice the battery's size, and cracked open to red cells at one side. */
export const drillPack = () => smooth('drill.pack', () => [p(cushion(52, 30, 72, 6), DARK), p(cushion(53.5, 11, 73.5, 5), RED), ...[0, 1, 2, 3].map(i => p(box(6, 6, 2), 0xff5a4a, -12 + i * 8, 1, 37)), p(cushion(30, 5, 8, 2), YELLOW, 0, 14, -34)]);
/** The motor under the cap that came off: copper and a fan, its back to -z. */
export const drillMotor = () => smooth('drill.motor', () => {
    const out = [p(cyl(27, 27, 14, 30), 0x8a939d, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(9, 9, 14, 20), BRASS, 0, 0, -10, { rx: Math.PI / 2 }), p(cyl(4, 4, 22, 12), STEEL, 0, 0, -13, { rx: Math.PI / 2 })];
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; out.push(p(new THREE.TorusGeometry(6, 3, 8, 14), 0xd9743a, Math.cos(a) * 18, Math.sin(a) * 18, -8, { rz: a, ry: 0.5, order: 'ZYX' })); }
    return out;
}, { metalness: 0.4 });
