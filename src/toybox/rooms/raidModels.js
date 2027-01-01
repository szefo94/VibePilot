/**
 * What walks, crawls and flies in the raid under the World Tree, apart from its captains (raidBossModels.js). Models only, about the
 * origin on the ground with +z ahead; raidPlay.js says what they do. The defenders are toys of other places: tin soldiers, the wind-up
 * monkey, garden gnomes. Each is drawn as it is here and hit by the simple shapes of raidHulls.js, so a look may change freely.
 *
 *   teddy(i, giant)     { root, legs, arms }: moth-eaten, 56 high; the giant is three times that, sewn together out of many
 *   heap                what is left of one: stuffing and a button
 *   mender              { root, arm, tip }: the seamstress who sews them up again; tip: the end of her needle, as her arm sees it
 *   moth(i)             { root, wings }: a clothes moth, about its middle
 *   spider(i)           { root, legs }: a ball of yarn on pipe cleaners · cocoon: a wrapped-up drummer
 *   drum                { root, skin } the great drum · cymbals(i) a monkey with its arms: { root, arms }
 *   coal, jar, hook     a burning coal; a firefly in a jam jar; what a wyrm throws
 *   wyrm                { head, links, wings }: a dragon bent out of coat hangers
 *   fluff, needle, disc thrown shots (toys.js ownShot): of radius 1, nose at +y
 *   bugle, dewBell      the horns of the last fight
 *   farSoldier          a tin soldier of a few corners, for when he is small on the screen
 * Baked once per kind and shared (raidHulls.js). Nothing three.js is built when this module loads.
 */
import { offSeed } from '../../core/offSeed.js';
import { profile } from '../../core/meshkit.js';
import { box, p } from '../models.js';
import { cymbal, monkeyArm, monkeyBody, monkeyHead } from '../rivalModels.js';
import { ball, cone, cushion, cyl, hoop, lathe, n, ringOf, rod } from './planetariumShapes.js';
import { HULLS, clad } from './raidHulls.js';
import { grained, limb, wing, wingSkin } from './raidKit.js';
import { TAU } from './spaceKit.js';

const DARK = 0x26242c, WHITE = 0xf0ead8, STEEL = 0xb8c2cc, BRASS = 0xe0b050, RED = 0xc23f34, WOOD = 0x8f6238, STUFF = 0xf2e9d2, GLOW = 0xffe27a, SKIN = 0xe8d0a8;
const FURS = [[0xa87c58, 0x6d93a0], [0x8d8698, 0xb85a50], [0xb8966c, 0x85a05e], [0x7d6c60, 0xc89a48]];
const both = fn => [-1, 1].flatMap(fn), ghost = m => { m.userData.noHit = true; return m; }, worn = clad(HULLS);
/** Stitches from a to b, each across the seam. */
export const seam = (a, b, k, color = 0x2a2428, w = 4.4) => Array.from({ length: k }, (_, i) => { const q = (i + 0.5) / k; return p(box(w, 0.8, 0.8), color, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, { rz: Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2 }); });
/** A button with four holes and its thread, facing +z. */
const button = (r, color, x, y, z, t = {}) => { const g = []; g.push(p(lathe([[0, 0], [r * 0.7, 0], [r * 0.78, 0.5], [r, 0.5], [r, -0.7], [0, -0.7]], 14), color, 0, 0.3)); return g.map(o => p(o.geo.rotateX(Math.PI / 2), color, x, y, z, t)).concat([-1, 1].map(s => p(box(r * 1.1, r * 0.22, 0.5), 0x8a1f1a, x, y, z + 0.7, { ...t, rz: s * 0.78 }))); };
const tufts = list => list.map(([x, y, z, r], i) => p(new THREE.IcosahedronGeometry(r, 1), i % 2 ? STUFF : 0xddd0b4, x, y, z, { sx: 1.15, ry: i }));

export function teddy(i, giant = false) {
    const root = new THREE.Group(), [fur, patch] = FURS[i % 4], key = `${giant ? 'giant' : 'teddy'}${i % 4}`, more = giant ? FURS.map(f => f[0]) : [fur, fur, fur, fur], pale = giant ? 0xd8b890 : new THREE.Color(fur).lerp(new THREE.Color(0xf0dcb8), 0.55).getHex(), fine = { scale: giant ? 0.5 : 1 };
    root.add(worn(`${key}.body`, () => ({
        fur: [p(lathe([[0, 11], [8, 12], [12.6, 18], [13.4, 25], [11.4, 33], [8, 38.6], [0, 40]], 20), more[0], 0, 0, 0), p(ball(11.6, 20), more[1], 0, 46, 2, { sx: 1.06 }), p(ball(5.4, 14), pale, 0, 42.4, 11, { sz: 0.9, sy: 0.84 }), ...both(s => [p(hoop(3.2, 1.9, 7, 14), s > 0 ? more[1] : more[2], s * 9.6, 55.4, 1, { rx: 0.1, ry: s * 0.3 })]), ...(giant ? both(s => [p(ball(5, 12), more[3], s * 12.4, 37.4, 0)]) : [])],
        cloth: [p(ball(8.6, 16), pale, 0, 24.6, 6, { sz: 0.9, sy: 1.1 }), ...both(s => [p(cyl(3, 3, 1, 12), 0xd8a0a0, s * 9.6, 55.4, 1.4, { rx: Math.PI / 2 })]), p(cushion(11, 10, 2.6, 1.2), patch, -5.8, 30, 11.2, { rz: 0.25, ry: -0.35, rx: -0.12 }), p(cushion(7, 6, 2.4, 1), patch, 6.4, 53, 9.2, { rz: -0.3, rx: -0.75 }), ...(giant ? [p(cushion(13, 12, 3, 1.4), 0xd8ac44, 7, 19, 11, { rz: -0.2, ry: 0.4 }), p(cushion(12, 11, 3, 1.4), 0xb85a50, -9, 48, 10, { ry: -0.7, rz: 0.2 })] : []),
            ...both(s => [p(profile([[0, 0], [9, 5], [8, -4]], 1.2), RED, s * 1, 37, 12.4, { rx: -0.25, sx: s, rz: s * 0.1 })]), p(ball(2, 9), 0xa02f28, 0, 37, 12.8), p(hoop(9.4, 1.3, 6, 22), RED, 0, 37.4, 1, { rx: Math.PI / 2 }), p(profile([[-1.6, 0], [1.8, 0], [2.6, -11], [0.6, -8], [-1.4, -12]], 0.8), RED, 2, 36, 13.4, { rz: 0.3 })], // a bow, its ends frayed
        plain: [p(ball(2.1, 10), DARK, 0, 44.6, 15.4, { sx: 1.3, sy: 0.8 }), p(rod([[0, 43, 15.8], [0, 40.4, 15.6], [-2.8, 38.9, 14.4]], 0.4, 5, 4), DARK), p(rod([[0, 40.4, 15.6], [2.8, 38.9, 14.4]], 0.4, 3, 4), DARK), ...button(3.5, WHITE, 4.8, 48.6, 12.2, { ry: 0.3 }), p(ball(2.7, 10), 0xff6a3a, -4.8, 48.6, 11.4, { sz: 0.6 }), p(ball(1.3, 8), 0xffd890, -4.9, 48.8, 12.9, { sz: 0.5 }), p(hoop(3, 0.7, 5, 12), 0x3a2c2c, -4.8, 48.6, 11.8), ...tufts([[-12, 57, 1, 2.4], [-10.4, 59, 1.4, 1.8], [8.6, 30, 8.8, 3.2], [10, 27.6, 8.8, 2.6], [11, 25, 9.4, 2], [7.4, 27, 11, 1.6]]), p(hoop(4, 0.6, 5, 12), 0x3a2c2c, 8.6, 29, 9.4, { ry: 0.75, sy: 1.3 }),
            ...seam([-10.4, 34.6, 13], [-1.4, 36.6, 13.6], 4), ...seam([-9.8, 25.4, 12.4], [-1.6, 23.6, 14.4], 4), ...seam([0.4, 17, 14.2], [0.4, 32.6, 13.2], 6), ...seam([3.4, 56.6, 7.6], [9.8, 53.4, 8], 3), ...(giant ? [...seam([-12, 38.6, 5], [12, 38.6, 5], 7), ...seam([1.6, 24, 12.4], [12, 21, 11.4], 4), ...seam([0, 38, 14], [0, 56, 9], 6)] : [])],
    }), fine));
    const part = (name, build, x, y, z = 0) => { const m = worn(`${key}.${name}`, build, fine); m.position.set(x, y, z); root.add(m); return m; };
    const legs = [-1, 1].map((s, k) => part(`leg${k}`, () => ({ fur: [p(limb([[0, 3, 0], [0, -5, 0], [0, -11, 1], [0, -15, 2]], [5, 6.2, 5.6, 4.6], 7, 11), more[2 + k]), p(ball(5.8, 14), more[2 + k], 0, -13, 3.6, { sz: 1.35, sy: 0.84 })], cloth: [p(cyl(3.9, 3.9, 1, 14), pale, 0, -12.4, 10.8, { rx: Math.PI / 2 - 0.16 }), ...(k ? [p(cushion(7, 6, 2, 0.9), patch, 3.4, -3, 4.6, { ry: 0.6 })] : [])], plain: [...seam([-4.6, -7, 4], [4.6, -7, 4], 3)] }), s * 7, 18));
    const arms = [-1, 1].map((s, k) => part(`arm${k}`, () => ({ fur: [p(limb([[0, 1, -3], [0, 0, 4], [0, -1, 12], [0, -1, 18]], [4, 5, 4.6, 4], 7, 11), more[k * 3]), p(ball(4.7, 12), more[k * 3], 0, -1, 17)], cloth: [p(cyl(2.9, 2.9, 1, 12), pale, 0, -5.2, 17), p(hoop(4.8, 0.9, 6, 14), patch, 0, -0.6, 10)], plain: [...[-1, 0, 1].map(j => p(cone(1, 5, 6), WHITE, j * 2.6, -1.4, 22, { rx: Math.PI / 2 + 0.2 })), ...seam([-3, 3.6, 6], [3, 3.6, 6], 2)] }), s * 13, 34, 2));
    if (giant) root.scale.setScalar(2.7);
    return { root, legs, arms };
}
export const heap = () => ghost(worn('heap', () => ({ fur: [p(ball(8, 12), 0xa87c58, -5, 3, 2, { sy: 0.5, sx: 1.3 }), p(ball(4, 10), 0xa87c58, 9, 2.4, -5, { sz: 1.5 })], plain: [...tufts(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 2.4) * 8, 2.6 + i % 2 * 3.4, Math.cos(i * 2.4) * 8, 3.4 + i % 3 * 1.4])), ...button(3.5, WHITE, 2, 8.4, 4, { rx: -0.9 }), p(rod([[2, 9, 4], [7, 11, 7], [12, 6, 10], [18, 0.6, 9]], 0.35, 10, 4), RED)], cloth: [p(cushion(10, 2, 9, 0.8), 0xb85a50, 6, 7.6, -2, { rz: -0.4, rx: 0.2 })] })));

export function mender() {
    const root = new THREE.Group(), arm = new THREE.Group(), DRESS = 0x7a5288;
    root.add(worn('mender', () => ({
        cloth: [p(lathe([[0, 1], [22, 0], [22.6, 3], [19.6, 12], [15, 26], [11, 38], [9.4, 46], [8, 51], [0, 54]], 26), DRESS), p(lathe([[19, 0.5], [24.4, 0], [22, 5], [19.4, 10]], 26), 0xc87a9a), p(lathe([[9.6, 30], [13.6, 31], [20.4, 8], [18, 7.6]], 8), 0xf0e4d0, 0, 0, 2.4, { sx: 0.7 }), ...[0, 1, 2, 3, 4, 5, 6].map(k => p(cushion(8, 8, 1.6, 0.8), FURS[k % 4][1], Math.sin(k * 0.9 + 1) * 18, 13 + k % 2 * 8, Math.cos(k * 0.9 + 1) * 18, { ry: k * 0.9 + 1, rx: -0.3, rz: k * 0.4 })), ...both(s => [p(limb([[s * 7, 47, 0], [s * 15, 39, 6], [s * 14, 35, 13]], [3.8, 4.2, 2.6], 8, 9), DRESS)]), p(hoop(7.6, 2, 7, 18), 0xf0e4d0, 0, 50, 1, { rx: Math.PI / 2 }), p(ball(7.4, 14), 0xc87a9a, -17, 26, 16, { sx: 0.1 })],
        plain: [p(ball(8, 18), SKIN, 0, 58, 2), p(cone(1.5, 7, 8), 0xdcb890, 0, 56.4, 11, { rx: 1.9 }), ...both(s => [p(hoop(2.7, 0.5, 6, 14), 0x3a3440, s * 3.3, 59, 9.8), p(cyl(2.5, 2.5, 0.5, 12), 0x8ff0d0, s * 3.3, 59, 9.6, { rx: Math.PI / 2 }), p(box(5, 1, 1), 0x8f8a96, s * 3.6, 62.6, 9.2, { rz: -s * 0.3 }), p(ball(2.9, 9), SKIN, s * 14, 34.6, 14), p(ball(1.7, 8), 0xe89a90, s * 5.6, 55.6, 7.4)]), p(box(2, 0.5, 0.5), 0x3a3440, 0, 59.4, 10.2), p(rod([[-3, 53.2, 9], [0, 52.4, 9.8], [3, 53.4, 9]], 0.4, 5, 4), 0x8a3a3a), p(ball(5, 12), 0xc8c2cc, 0, 60, -6.6), ...seam([-10, 6, 20.4], [10, 6, 20.4], 7, 0xf0e4d0), ...Array.from({ length: 7 }, (_, k) => p(hoop(7.3, 0.55, 5, 18), k % 2 ? 0xd23a5a : 0xe85a78, -16, 21.4 + k * 1.5, 16, { rx: Math.PI / 2 }))],
        metal: [p(lathe([[9.8, 0], [10.2, 1], [9.2, 2.4], [8.6, 10], [7.2, 13.6], [4, 15.4], [0, 15.8]], 22), STEEL, 0, 63, 1), ...ringOf(10, a => p(ball(0.8, 5), 0x7a8490, Math.sin(a) * 9.1, 68, 1 + Math.cos(a) * 9.1)), ...ringOf(8, a => p(ball(0.8, 5), 0x7a8490, Math.sin(a + 0.4) * 8.7, 72, 1 + Math.cos(a + 0.4) * 8.7)), ...[0, 1, 2].map(k => p(cyl(0.3, 0.3, 9, 4), STEEL, 4 + k * 2.4, 42 - k, 9.6, { rz: 0.4 + k * 0.2 })), p(ball(1.2, 7), BRASS, 0, 47, 9)], // a thimble for a hat, pins in her bodice
        wood: [p(cyl(8.6, 8.6, 1.8, 16), WOOD, -16, 33, 16), p(cyl(8.6, 8.6, 1.8, 16), WOOD, -16, 19, 16), p(cyl(3, 3, 1, 10), 0x5a3b26, -16, 34, 16)],
    })));
    arm.add(worn('mender.needle', () => ({ metal: [p(cyl(1.1, 0.7, 62, 8), 0xdce6f0, 0, 14), p(cone(1.1, 9, 8), 0xffffff, 0, 49), p(hoop(2.5, 0.7, 6, 14), STEEL, 0, -18, 0, { sy: 1.5 })], cloth: [p(limb([[0, 0, -10], [0, 1, -4], [0, 2, 0]], [3.4, 3.2, 2.4], 4, 8), DRESS)], plain: [p(ball(3.2, 10), SKIN, 0, 2), p(rod([[0, -18, 0], [6, -10, 4], [-3, 0, 4], [4, 12, 2], [-2, 22, 2], [2, 30, 0]], 0.55, 20, 5), 0xe8405f)] })));
    arm.position.set(15, 36, 14); root.add(arm); return { root, arm, tip: [0, 52, 0] };
}

export function moth(i) {
    const root = new THREE.Group(), c = [0xe0c8a0, 0xc4bccc, 0xdcb480][i % 3], dark = new THREE.Color(c).multiplyScalar(0.55).getHex();
    root.add(worn(`moth${i % 3}`, () => ({
        fur: [p(ball(5.2, 14), c, 0, 0.2, 3.4, { sz: 1.25 }), p(hoop(4.4, 2.2, 7, 16), 0xf6ead0, 0, 0.2, 7), p(ball(3.7, 12), c, 0, 1, 10.8), ...[0, 1, 2, 3, 4].map(k => p(ball(4.4 - k * 0.55, 11), k % 2 ? c : dark, 0, -0.5 - k * 0.2, -3 - k * 3, { sz: 0.75 })), ...both(s => [0, 1, 2].map(k => p(limb([[s * 2.6, -2.6, 6 - k * 4], [s * 6, -5.4, 7 - k * 4.4], [s * 6.6, -9.4, 5 - k * 4.6]], [0.9, 0.7, 0.3], 4, 5), dark)))],
        plain: [...both(s => [p(ball(1.9, 10), 0xff5a30, s * 2.7, 1.9, 12.5), p(ball(0.7, 6), 0xffe0b0, s * 2.9, 2.6, 14), p(rod([[s * 1.4, 3.8, 12], [s * 5, 8, 16], [s * 9, 9, 17]], 0.4, 7, 4), 0x5a4a3a), ...[0, 1, 2, 3, 4].map(k => p(box(0.5, 4.6 - k * 0.5, 0.4), 0x7a6048, s * (3.4 + k * 1.3), 7 + k * 0.5, 14.6 + k * 0.55, { rz: s * 0.4 }))]), p(hoop(1.3, 0.35, 5, 10), 0x5a4a3a, 0, -1.6, 14.4, { ry: Math.PI / 2 })],
    })));
    const wings = [-1, 1].map(s => { const w = ghost(worn(`moth.wing${i % 3}${s}`, () => wing('moth', s, (x, y) => 0.6 + 1.8 * Math.sin(x * 0.11) - y * y * 0.006, true, 5), { material: o => wingSkin({ color: [0xffffff, 0xd8d4ec, 0xffe2bc][i % 3], ...o }) })); w.position.set(s * 2, 3, 2); root.add(w); return w; });
    root.scale.setScalar(1.25); return { root, wings };
}

/** A ball of yarn: windings in three directions over a woollen core. */
const yarn = (r, c, d, k, seed = 0) => [p(ball(r, 20), c), ...Array.from({ length: k }, (_, i) => { const way = Math.floor(i / k * 3), off = ((i % (k / 3)) / (k / 3) - 0.5) * 1.5, q = Math.sqrt(1 - (off * 0.72) ** 2) * r * 1.01; return p(hoop(q, r * 0.062, 5, 22).translate(0, 0, off * 0.72 * r), i % 3 ? c : d, 0, 0, 0, { rx: [0.3, 1.9, 1.1][way] + seed, ry: [0.2, 0.9, 2.3][way], order: 'YXZ' }); })];
export function spider(i) {
    const root = new THREE.Group(), c = [0xd84a68, 0x4a90c8, 0x7cb45a][i % 3], d = [0xa03452, 0x34709c, 0x588a44][i % 3], legs = [];
    root.add(worn(`spider${i % 3}`, () => { const at = (list, x, y, z) => list.map(o => { const t = o.t; return { ...o, t: { ...t, x, y, z } }; }); return {
        fur: [...at(yarn(15, c, d, 18), 0, 20, -8), ...at(yarn(8, d, c, 9, 0.6), 0, 17, 10), p(rod([[0, 20, -22], [5, 14, -30], [-3, 7, -36], [2, 1, -44], [10, 0.8, -50]], 0.9, 16, 5), c)],
        plain: both(s => [p(ball(2.9, 10), 0xfff6e0, s * 3.6, 21, 15.6), p(ball(1.5, 8), DARK, s * 3.3, 21, 18), p(ball(0.5, 5), 0xffffff, s * 3.7, 22, 19.2), p(ball(1.7, 8), 0xfff6e0, s * 7, 18.8, 14.6), p(ball(0.9, 6), DARK, s * 7, 18.8, 16), p(box(5, 1.1, 1.2), 0x3a2430, s * 4, 24.6, 16, { rz: -s * 0.45 }), p(limb([[s * 2.4, 14, 16], [s * 3.4, 11, 18.4], [s * 1.6, 7.4, 18]], [1.5, 1.2, 0.1], 5, 6), WHITE)]),
        metal: both(s => [p(cyl(0.7, 0.7, 52, 6), STEEL, s * 2, 24, -10, { rz: s * 0.95, rx: 0.3 }), p(ball(2, 8), BRASS, s * 23, 39, -18)]), // knitting needles stuck through him
    }; }));
    for (let k = 0; k < 8; k++) { const s = k % 2 ? 1 : -1, row = Math.floor(k / 2), l = ghost(worn(`spider.leg${s}`, () => ({ fur: [p(limb([[0, 0, 0], [s * 6, 9, 0], [s * 12, 13, 0], [s * 18, 9, 0], [s * 23, 2, 0], [s * 29, -17, 0]], [2.2, 2.7, 2.2, 2.7, 2.2, 1], 14, 6), 0x5a4a62), p(ball(2.9, 8), d, s * 12, 13, 0)], metal: [p(cone(0.9, 4, 5), STEEL, s * 29.6, -18.6, 0, { rx: Math.PI })] }))); l.position.set(s * 5, 17, 8 - row * 6); l.rotation.y = s * (row - 1.5) * 0.42; root.add(l); legs.push(l); }
    root.scale.setScalar(1.15); return { root, legs };
}
export const cocoon = () => worn('cocoon', () => ({ fur: [p(ball(24, 20), 0xc23f5a, 0, 36, 0, { sy: 1.45 }), ...Array.from({ length: 22 }, (_, k) => { const v = (k / 21 - 0.5) * 1.8, q = 24.3 * Math.sqrt(1 - v * v * 0.98); return p(hoop(q, 1.5, 5, 24), [0xd84a68, 0xa03452, 0xe87a92][k % 3], 0, 36 + v * 34, 0, { rx: Math.PI / 2 + 0.18 * Math.sin(k * 1.9), ry: 0.18 * Math.cos(k * 1.3) }); }), p(rod([[10, 6, 18], [24, 2, 26], [36, 1, 20], [48, 1, 30]], 1.3, 14, 5), 0xd84a68)] }));

export function drum() {
    const root = new THREE.Group(); root.add(worn('drum', () => ({ wood: [p(lathe([[29, -19], [33, -10], [34.4, 0], [33, 10], [29, 19]], 32), RED), ...both(s => [p(lathe([[30, -3], [32.6, -2.6], [32.6, 2.6], [30, 3]], 32), 0xe8c048, 0, s * 18)])], metal: [...both(s => [p(hoop(32.4, 1.1, 6, 34), BRASS, 0, s * 21, 0, { rx: Math.PI / 2 })]), ...ringOf(12, (a, k) => p(ball(1.8, 7), BRASS, Math.sin(a) * 33.4, k % 2 ? 15 : -15, Math.cos(a) * 33.4))], fur: ringOf(12, (a, k) => p(rod([[0, -16, 0], [(k % 2 ? 1 : -1) * 4.4, 0, 2.6], [(k % 2 ? 1 : -1) * 8.6, 16, 0]], 0.8, 4, 5), WHITE, Math.sin(a) * 33, 0, Math.cos(a) * 33, { ry: a })), plain: ringOf(4, a => p(profile([[0, 9], [2.2, 3], [8.6, 2.8], [3.5, -1.2], [5.3, -7.3], [0, -3.6], [-5.3, -7.3], [-3.5, -1.2], [-8.6, 2.8], [-2.2, 3]], 1), 0xf0c848, Math.sin(a + 0.26) * 34.2, 0, Math.cos(a + 0.26) * 34.2, { ry: a + 0.26 })) })));
    const skin = worn('drum.skin', () => ({ cloth: [p(cyl(30, 30, 1.4, 32), 0xf4e4c4)], fur: [p(cyl(13, 13, 1.9, 22), 0xd8b080), p(hoop(20, 0.5, 4, 26), 0xc8a070, 0, 0.8, 0, { rx: Math.PI / 2 })] })); skin.position.y = 20; root.add(skin); return { root, skin };
}
export function cymbals() {
    const root = new THREE.Group(), all = new THREE.Group(); all.add(monkeyBody()); const head = monkeyHead(); head.position.set(0, 106, 4); all.add(head);
    const arms = [-1, 1].map(s => { const a = new THREE.Group(), c = cymbal(); a.add(monkeyArm(s), c); c.position.set(-s * 8, -4, 58); c.rotation.y = s > 0 ? Math.PI : 0; a.position.set(s * 34, 98, 6); all.add(a); return a; });
    all.scale.setScalar(0.46); root.add(all); return { root, arms, head };
}
export const farSoldier = () => offSeed(() => { const m = worn.bare('far.soldier', () => ({ plain: [p(cyl(12, 12, 2.6, 8), 0x2f8a46, 0, 1.3), ...both(s => [p(box(5, 16, 6), 0x2a3f78, s * 3.4, 10, 0), p(box(3, 4, 13), 0xf0c048, s * 9, 34, 0), p(box(3.6, 14, 4), 0xd03428, s * 9, 27, 3)]), p(cyl(6.6, 8, 20, 7), 0xd83a2c, 0, 27), p(ball(6.4, 7), 0xf0c39a, 0, 42), p(cyl(7, 6.4, 13, 7), 0x1c1c22, 0, 52), p(ball(2.4, 5), WHITE, 0, 62, 2, { sy: 2.2 }), p(box(1.6, 2, 42), 0xa8b0ba, -5, 22.6, 18, { rx: 0.6 }), p(box(1, 20, 14), WHITE, 0, 28, 0.6)] }), { shade: 0.85 }); m.castShadow = false; return m; });

const FIRE = (emissive, k = 1) => ({ emissive, emissiveIntensity: k });
/** A lump of coal: black faces, and the fire in its cracks. */
export const coal = () => worn('coal', () => ({ stone: [p(new THREE.IcosahedronGeometry(8.6, 1), 0x4a3430)], plain: [...Array.from({ length: 9 }, (_, k) => p(new THREE.IcosahedronGeometry(4.6, 0), k % 2 ? 0xff7a22 : 0xffb848, Math.sin(k * 2.4) * 5.8, (k - 4) * 1.6, Math.cos(k * 2.4) * 5.8, { ry: k })), ...ringOf(5, (a, k) => p(cone(2.2, 9 + k % 2 * 4, 5), k % 2 ? 0xffd860 : 0xff9a30, Math.sin(a) * 3.6, 10, Math.cos(a) * 3.6, { rz: -Math.sin(a) * 0.35, rx: Math.cos(a) * 0.35 }))] }), FIRE(0x6a2208));
export const jar = () => {
    const root = new THREE.Group(); root.add(worn('jar.lid', () => ({ cloth: [p(lathe([[0, 11.4], [5, 11.2], [6.8, 10], [7, 8], [8.8, 5.6], [7.6, 6]], 16), 0xd84a40), p(hoop(6.9, 0.6, 5, 16), 0xf0e4c8, 0, 8, 0, { rx: Math.PI / 2 })], metal: [p(cyl(0.35, 0.35, 11, 4), STEEL, 0, 16), p(hoop(1.4, 0.35, 5, 10), STEEL, 0, 22)], plain: [p(ball(2, 9), 0x5a4a22, 0, -1, 0.6, { sz: 1.4 }), p(ball(1.3, 7), 0x3a2c1c, 0, -0.6, 3.6), p(ball(3.3, 10), GLOW, 0, -1.6, -3), ...both(s => [p(new THREE.CircleGeometry(1, 7).scale(1.6, 3.4, 1), 0xf4ffe0, s * 2.4, 1, -0.4, { rx: 0.9, rz: -s * 0.8 }), p(rod([[s * 0.4, 0.4, 4.4], [s * 1.4, 2, 5.6]], 0.15, 2, 3), 0x3a2c1c)])] }), FIRE(0x4a3a08)),
        worn('jar.glass', () => ({ plain: [p(lathe([[0, -9], [6.6, -9], [7.8, -7.6], [8, -5], [8, 4], [6.6, 7], [6, 8.4]], 20), 0xd8f6fa), p(box(1, 8, 0.6), 0xffffff, -5.4, -1, 5.6, { ry: -0.75 })] }), { transparent: true, opacity: 0.38, depthWrite: false })); return root;
};
export const hook = () => ghost(worn('hook', () => ({ metal: [p(cyl(0.15, 0.18, 1.6, 6), STEEL, 0, -0.5), p(hoop(0.6, 0.15, 6, 14, 4.2), STEEL, 0.1, 0.7, 0), p(cone(0.2, 0.6, 5), 0xffffff, 0.44, 0.24, 0, { rz: 2.3 })], plain: [p(hoop(0.2, 0.08, 4, 8), RED, 0, -1.3, 0, { rx: Math.PI / 2 })] }), FIRE(0x3a4048)));
export const fluff = () => ghost(worn('fluff', () => ({ plain: tufts([[0, 0, 0, 0.75], [0.6, 0.3, 0.1, 0.5], [-0.5, -0.3, 0.3, 0.5], [0.1, 0.5, -0.5, 0.45], [-0.2, 0.4, 0.5, 0.4]]), fur: [p(rod([[0, -0.4, 0], [0.5, -1.2, 0.2], [-0.2, -2, 0], [0.2, -2.8, 0]], 0.08, 6, 3), 0xc8b898)] }), FIRE(0x3a3428)));
export const needle = () => ghost(worn('needle', () => ({ metal: [p(cyl(0.05, 0.19, 3.4, 6), 0xf4fafe), p(hoop(0.3, 0.1, 5, 10), STEEL, 0, -1.9, 0, { sy: 1.4 })], plain: [p(rod([[0, -1.9, 0], [0.7, -2.8, 0], [-0.4, -3.8, 0], [0.3, -4.6, 0]], 0.1, 8, 4), 0xe8405f)] }), FIRE(0x4a4a52)));
export const disc = () => ghost(worn('disc', () => ({ plain: [p(lathe([[0, -0.06], [0.7, -0.06], [0.76, 0.1], [1, 0.1], [1, -0.16], [0, -0.16]], 18), 0xf06a78), p(hoop(0.9, 0.12, 5, 18), 0xffa0a8, 0, 0.1, 0, { rx: Math.PI / 2 }), ...both(s => both(z => [p(cyl(0.15, 0.15, 0.14, 7), DARK, s * 0.28, -0.02, z * 0.28)])), ...both(s => [p(box(0.9, 0.08, 0.1), WHITE, 0, 0.05, 0, { ry: s * 0.78 })])] }), FIRE(0x4a1a20)));

/** The hanger's triangle with its hook up is a shoulder of the beast; five of them, one behind the other. */
export function wyrm() {
    const wire = FIRE(0x10141c), head = new THREE.Group(), bend = (pts, r, k = 14) => p(rod(pts, r, k, 7), STEEL);
    head.add(worn('wyrm.head', () => ({
        metal: [...both(s => [bend([[0, 0, 27], [s * 9, 2, 8], [s * 11, 3, -8], [0, 4, -12]], 2.1, 16), bend([[0, -7, 23], [s * 7, -6, 6], [s * 8, -2, -8]], 1.7, 12), bend([[s * 7, 4, -6], [s * 13, 13, -14], [s * 9, 22, -18], [s * 3, 20, -15]], 1.5, 12), bend([[s * 9.6, 2.4, 6], [s * 6, 9, 3], [0, 10, -4]], 1.1, 8), p(hoop(3.9, 0.9, 6, 14), BRASS, s * 6, 5.4, 5, { ry: s * 0.9 })]), ...[0, 1, 2].map(k => p(cone(1.6, 7 - k, 5), STEEL, 0, 11 - k * 0.6, -2 - k * 4.4, { rx: -0.5 }))],
        plain: both(s => [p(ball(3.3, 11), 0x6affd0, s * 6, 5.2, 4.6), p(box(0.8, 4, 0.8), 0x10322c, s * 8.6, 5.4, 6.2), ...[0, 1, 2, 3].map(k => p(cone(1, 6 - k * 0.6, 5), WHITE, s * (2 + k * 2), -2.6, 21 - k * 5, { rx: Math.PI }))]),
        cloth: [p(profile([[-7, 0], [7, 0], [0, 9]], 1), 0x7a66a8, 0, 2.6, -2, { rx: -Math.PI / 2 }), p(limb([[0, -4, 18], [0, -5, 28], [2, -8, 36], [-1, -7, 41]], [1.8, 1.5, 1.2, 0.3], 8, 5), 0xe0485a)],
    }), wire));
    const links = [0, 1, 2, 3, 4].map(k => { const g = 1.15 - k * 0.14, m = worn(`wyrm.link${k}`, () => ({
        metal: [bend([[-26 * g, -6, 0], [-20 * g, -1, 0], [0, 10 * g, 0], [20 * g, -1, 0], [26 * g, -6, 0]], 1.9, 16), bend([[0, 10 * g, 0], [0, 17, 0], [5, 22, 0], [1, 27, 0], [-4, 23, 0]], 1.5, 12), p(cyl(1.4, 1.4, 34, 6), STEEL, 0, 2, 14, { rx: Math.PI / 2 }), ...[0, 1, 2].map(j => p(hoop(3.2, 0.7, 5, 10), BRASS, 0, 2, 5 + j * 9))], wood: [p(grained(limb([[-26 * g, -6, 0], [0, -6, 0], [26 * g, -6, 0]], [1.6, 2.5, 1.6], 3, 8), 30), 0xb88450)],
        cloth: [p(profile([[-21 * g, -5], [21 * g, -5], [15 * g, -13], [7 * g, -9], [0, -17 * g], [-8 * g, -9], [-15 * g, -14]], 0.9), [0x7a66a8, 0xb85a50, 0x6d93a0, 0xc89a48, 0x85a05e][k], 0, 0, 0), p(cushion(7, 7, 2.2, 0.8), FURS[(k + 1) % 4][1], 8 * g, -9, 0, { rz: 0.3 })], plain: k === 4 ? [p(cone(3, 16, 6), 0xe0485a, 0, 1, -8, { rx: -Math.PI / 2 })] : [],
    }), wire); return m; });
    const wings = [-1, 1].map(s => { const w = ghost(worn(`wyrm.wing${s}`, () => wing('wyrm', s, (x, y) => 1 + 0.18 * x * Math.sin(Math.min(1, x / 40)) * Math.exp(-x / 60) - 0.004 * y * y, true, 6), { material: wingSkin })), bones = ghost(worn.bare(`wyrm.bones${s}`, () => ({ metal: [bend([[0, 0, 2], [s * 30, 11, 10], [s * 50, 8, 8], [s * 67, 2, 0]], 1.7), bend([[s * 30, 11, 10], [s * 29, 5, -10], [s * 28, 2, -28]], 1), bend([[s * 50, 8, 8], [s * 52, 4, -6], [s * 52, 2, -18]], 1)] }), wire)); w.add(bones); links[0].add(w); return w; });
    return { head, links, wings };
}

export const bugle = () => ghost(worn('bugle', () => ({ metal: [p(lathe([[1.6, -4], [2.6, -3], [1.8, 0], [2.2, 22], [3.4, 32], [6.4, 38], [12.6, 43], [13.2, 43], [13, 42], [6, 36]], 22), BRASS, 0, 20, 0, { rx: -0.9 }), p(hoop(8, 1.9, 8, 26), BRASS, 0, 26, -4, { ry: Math.PI / 2 }), p(hoop(10.4, 1, 6, 24), 0xf0cc78, 0, 24, -3, { ry: Math.PI / 2 })], wood: [p(cyl(2.6, 4.4, 32, 9), WOOD, 0, 4), p(cyl(7, 8, 3, 10), 0x6a4428, 0, -10)], cloth: [p(cushion(13, 15, 0.9, 0.4), RED, 0, 23, 9), p(cushion(13, 2, 1.2, 0.4), 0xf0c848, 0, 30, 9.2)], fur: [p(rod([[-6, 31, 9], [-3, 35, 5], [3, 35, 5], [6, 31, 9]], 0.6, 8, 4), 0xf0c848), ...both(s => [p(ball(1.8, 7), 0xf0c848, s * 6, 15, 9.4, { sy: 1.5 })])], plain: [p(profile([[0, 5], [1.3, 1.6], [4.8, 1.5], [2, -0.7], [3, -4], [0, -2], [-3, -4], [-2, -0.7], [-4.8, 1.5], [-1.3, 1.6]], 0.8), 0xf0c848, 0, 23, 9.9)] })));
export const dewBell = () => ghost(worn('dewbell', () => ({ fur: [p(limb([[0, 0, 0], [3, 24, 0], [0, 46, 4], [4, 55, 12], [6, 54, 18]], [2.4, 1.9, 1.7, 1.5, 1.2], 14, 7), 0x6fae58), ...both(s => [p(limb([[0, 1, 0], [s * 8, 14, 2], [s * 17, 13, 3], [s * 24, 4, 4]], [1.6, 4.6, 3.6, 0.2], 9, 6), 0x5a9a50, 0, 0, 0, { sz: 0.45 })])], plain: [p(lathe([[1.6, 14], [5, 12.6], [8.6, 7], [9.6, 1], [12.4, -4], [11.6, -3.6], [8.8, 1], [7.6, 7], [4, 11.6]], 18), 0xb4d4ff, 6, 40, 18), ...ringOf(6, a => p(cone(2.8, 6, 4), 0xd0e4ff, 6 + Math.sin(a) * 12, 35, 18 + Math.cos(a) * 12, { rx: Math.PI - Math.cos(a) * 0.6, rz: Math.sin(a) * 0.6 })), p(ball(3.4, 10), 0xf0ffff, 6, 35, 18, { sy: 1.25 }), p(cyl(0.5, 0.5, 10, 4), 0xf0e0a0, 6, 42, 18), ...[[-10, 15, 4], [13, 14, 5], [2.6, 30, 2.6]].map(([x, y, z]) => p(ball(1.7, 7), 0xe8ffff, x, y, z))] }), FIRE(0x14284a)));
export const gateLeaf = () => worn('gate', () => ({ wood: [...[-1, 0, 1].map(k => p(cushion(13, 58, 7, 2.4), [0xd8604c, 0xecbc54, 0x5c98c8][k + 1], k * 13.4, 30)), ...[-1, 0, 1].map(k => p(cone(7.4, 8, 4), [0xd8604c, 0xecbc54, 0x5c98c8][k + 1], k * 13.4, 62, 0, { ry: Math.PI / 4, sz: 0.55 })), ...[16, 46].map(y => p(cushion(41, 6, 10, 1.6), 0x9a6a3e, 0, y)), p(cushion(50, 6, 9, 1.6), 0x8a5c34, 0, 31, 0, { rz: 0.62 })], metal: [...[16, 46].flatMap(y => both(z => [-15, 0, 15].map(x => p(ball(1.7, 7), BRASS, x, y, z * 5.2, { sz: 0.6 })))), ...both(z => [p(hoop(4, 0.9, 6, 14), STEEL, -14, 30, z * 6)])] }));
export const pole = h => { const m = worn('pole', () => ({ wood: [p(new THREE.CylinderGeometry(2.2, 3.2, 1, n(10)).translate(0, 0.5, 0), WOOD)] })); m.scale.y = h; m.userData.noHit = true; return m; };
export const bell = () => worn('bell', () => ({ metal: [p(lathe([[0, 0], [4, -0.6], [7, -3], [8.8, -12], [11, -24], [14, -29.4], [17.4, -31.4], [16.6, -33], [14, -31], [10, -24], [0, -6]], 22), BRASS), ...[-8, -22, -28].map((y, k) => p(hoop([8.3, 10.8, 13.4][k], 0.6, 5, 22), 0xf4d488, 0, y, 0, { rx: Math.PI / 2 })), p(hoop(2.6, 1, 6, 12), BRASS, 0, 2), p(ball(4, 11), STEEL, 0, -33), p(cyl(0.8, 0.8, 24, 5), STEEL, 0, -20)], fur: [p(cyl(0.5, 0.5, 20, 4), 0xd8c090, 0, -46), p(ball(1.8, 7), RED, 0, -57, 0, { sy: 1.6 })] }));
export const smoulder = ([x, z], y) => { const m = worn('smoulder', () => ({ plain: [...Array.from({ length: 9 }, (_, k) => p(new THREE.IcosahedronGeometry(3.6, 0), k % 2 ? 0xff8a2a : 0xffc848, Math.sin(k * 0.7) * 8, 3, Math.cos(k * 0.7) * 8, { ry: k })), ...ringOf(5, (a, k) => p(cone(2.4, 11 + k % 2 * 5, 5), k % 2 ? 0xffe070 : 0xffa030, Math.sin(a) * 4, 9, Math.cos(a) * 4))], stone: [p(new THREE.IcosahedronGeometry(5, 0), 0x3a2c2c, 0, 1.6, 0)] }), FIRE(0x8a3a08)); m.position.set(x, y, z); return m; };
export function scuttle() {
    const root = new THREE.Group(), pan = new THREE.Group(), IRON = 0x5a5e6a;
    root.add(worn('scuttle', () => ({
        wood: [p(cushion(54, 8, 70, 2.4), 0xa87444, 0, 14), ...[-1, 0, 1].map(k => p(cushion(15, 2, 69, 0.6), k ? 0xb88450 : 0x9a6a3e, k * 17, 18.6)), ...both(s => [p(cushion(7, 38, 10, 2), 0x9a6a3e, s * 25, 34), p(cushion(5, 30, 6, 1.4), 0x8a5c34, s * 25, 28, -12, { rx: 0.7 })]), p(grained(limb([[0, 14, 32], [0, 18, 48], [0, 26, 62]], [2.6, 2.4, 2], 5, 7), 30), 0x8a5c34)],
        metal: [...both(s => [-22, 22].flatMap(z => [p(hoop(10.6, 2.2, 7, 18), IRON, s * 31, 12, z, { ry: Math.PI / 2 }), ...[0, 1, 2].map(k => p(box(1.6, 20, 2), IRON, s * 31, 12, z, { rx: k * TAU / 6 })), p(cyl(3.6, 3.6, 7, 10), BRASS, s * 31.6, 12, z, { rz: Math.PI / 2 })])), ...both(s => [p(cyl(4, 4, 4, 10), BRASS, s * 29, 48, 0, { rz: Math.PI / 2 }), ...[24, 42].map(y => p(ball(1.3, 6), BRASS, s * 29, y, 3))]), ...[-22, 22].map(z => p(cyl(2, 2, 62, 7), IRON, 0, 12, z, { rz: Math.PI / 2 })), p(box(14, 2, 2), IRON, 0, 26, 62)],
    })));
    pan.add(worn('scuttle.pan', () => ({ metal: [p(lathe([[0, -14], [13, -14], [16, -11], [22, 6], [25, 16], [28, 18.6], [26, 19.6], [22, 14], [13, -10], [0, -11]], 22), IRON), p(hoop(26.4, 1.4, 6, 24), BRASS, 0, 18.6, 0, { rx: Math.PI / 2 }), ...ringOf(8, a => p(ball(1.4, 6), BRASS, Math.sin(a) * 23.6, 11, Math.cos(a) * 23.6))], plain: [...Array.from({ length: 11 }, (_, k) => p(new THREE.IcosahedronGeometry(6.6, 0), k % 2 ? 0xff8a2c : 0xffc048, Math.sin(k * 2.4) * 11, 8 + k % 3 * 4, Math.cos(k * 2.4) * 11, { ry: k }))], stone: Array.from({ length: 6 }, (_, k) => p(new THREE.IcosahedronGeometry(5.4, 0), 0x3a2c2c, Math.sin(k * 1.9 + 1) * 13, 14 + k % 2 * 4, Math.cos(k * 1.9 + 1) * 13)) }), FIRE(0x2a0c02))); pan.position.set(0, 50, 0); pan.rotation.x = -0.9; root.add(pan); return { root, pan };
}
/** The camp's banner: woollen, with a tin soldier's helmet on it; eat(k) leaves holes in it, wave(t) moves it. Its pole is at x = 0. */
export function banner(w = 78, h = 58) {
    const c = Object.assign(document.createElement('canvas'), { width: 390, height: 290 }), x = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(w, h, 13, 6).translate(w / 2, -h / 2, 0), P = geo.attributes.position, mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 1 })); mesh.castShadow = true; mesh.userData.noHit = true;
    const spots = Array.from({ length: 34 }, (_, i) => [(i * 0.618 * 390 + 40) % 390, (i * 0.377 * 290 + 30) % 290, 16 + (i * 13) % 22]);
    return { mesh, eat(k) {
        x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 390, 290); x.fillStyle = '#b8362e'; x.fillRect(0, 0, 390, 290); x.fillStyle = '#f0e4c8'; x.fillRect(0, 118, 390, 54); x.fillStyle = '#d8a843'; x.fillRect(0, 0, 390, 14); x.fillRect(0, 276, 390, 14);
        x.fillStyle = '#1f2a48'; x.fillRect(148, 62, 94, 120); x.fillStyle = '#d8a843'; x.fillRect(140, 172, 110, 20); x.beginPath(); x.arc(195, 118, 26, 0, TAU); x.fill(); x.fillStyle = '#c23a30'; x.beginPath(); x.ellipse(195, 44, 13, 30, 0, 0, TAU); x.fill();
        x.globalCompositeOperation = 'destination-out'; for (const [a, b, r] of spots.slice(0, Math.round(k * 34))) { x.beginPath(); for (let i = 0; i < 9; i++) { const q = r * (0.75 + 0.35 * ((i * 7) % 5) / 5), g = i * TAU / 9; x.lineTo(a + Math.cos(g) * q, b + Math.sin(g) * q); } x.fill(); } map.needsUpdate = true;
    }, wave(t) { for (let i = 0; i < P.count; i++) P.setZ(i, P.getX(i) / w * 7 * Math.sin(t * 3 - P.getX(i) * 0.1 + P.getY(i) * 0.03)); P.needsUpdate = true; } };
}
