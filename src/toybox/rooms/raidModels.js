/**
 * What walks, crawls and flies in the raid under the World Tree, apart from its captains (raidBossModels.js). Models only, about the
 * origin on the ground with +z ahead; raidPlay.js says what they do. The defenders are toys of other places: tin soldiers, the wind-up
 * monkey, garden gnomes.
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
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, box, cyl, p } from '../models.js';
import { cymbal, monkeyArm, monkeyBody, monkeyHead } from '../rivalModels.js';
import { TAU, smooth as kit } from './spaceKit.js';

const DARK = 0x26242c, WHITE = 0xe9e4d8, STEEL = 0xaab3bd, BRASS = 0xd8a843, RED = 0xb8362e, WOOD = 0x7a5434, STUFF = 0xe6ddc8, GLOW = 0xffe27a;
const FURS = [[0x8a6446, 0x5d7a86], [0x6f6a78, 0x9a4a42], [0x94765a, 0x6a7f4a], [0x5f5148, 0xa8803a]];
const smooth = kit('raid'), torus = (r, t, n = 24, arc = TAU) => new THREE.TorusGeometry(r, t, 7, n, arc), lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const both = fn => [-1, 1].flatMap(fn), ghost = m => { m.userData.noHit = true; return m; };
/** A row of stitches from a to b. */
const seam = (a, b, n, color = 0x1f1c20) => Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; return p(box(4.4, 0.9, 0.9), color, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, { rz: Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2 }); });

export function teddy(i, giant = false) {
    const root = new THREE.Group(), [fur, patch] = FURS[i % 4], key = `${giant ? 'giant' : 'teddy'}${i % 4}`, more = giant ? FURS.map(f => f[0]) : [fur, fur, fur, fur], soft = { roughness: 0.95 };
    root.add(smooth(`${key}.body`, () => [p(ball(13, 20), more[0], 0, 26, 0, { sy: 1.12 }), p(ball(8.4, 16), 0xb89a78, 0, 25, 6.6, { sz: 0.8 }), p(ball(11.6, 20), more[1], 0, 46, 2), p(ball(5, 14), 0xc4a684, 0, 42.6, 11.4), p(ball(1.9, 10), DARK, 0, 45, 15.6),
        ...both(s => [p(ball(4.6, 14), s > 0 ? more[1] : more[2], s * 9.4, 55.6, 1), ...(s > 0 || giant ? [] : [p(ball(3, 9), STUFF, -11.4, 58, 1)])]), // one ear has been eaten
        p(cyl(3.4, 3.4, 1.6, 16), WHITE, 4.8, 49.4, 12, { rx: Math.PI / 2 - 0.15 }), ...both(s => [p(box(4.4, 0.9, 0.9), 0xd23a2a, 4.8, 49.6, 13.2, { rz: s * 0.8 })]), p(ball(2.6, 10), 0xff6a3a, -4.8, 49, 11.6, { sz: 0.6 }),
        p(cushion(10, 9, 3, 1.2), patch, -5.6, 30, 11.4, { rz: 0.25, ry: -0.35 }), ...seam([-11, 34, 13.4], [-1, 36, 14.2], 4), ...seam([6, 18, 12.6], [7, 34, 12.6], 4), p(ball(4.4, 10), DARK, 8.4, 30, 8.6, { sz: 0.5, ry: 0.8 }), p(ball(3.4, 9), STUFF, 9.8, 28.6, 9.4), p(ball(2.4, 8), STUFF, 11, 25, 9.6),
        ...(giant ? [p(cushion(12, 11, 3, 1.4), 0xb8942e, 7, 20, 11, { rz: -0.2, ry: 0.4 }), ...seam([-12, 38, 4], [12, 38, 4], 6), p(torus(12.6, 0.8), 0x1f1c20, 0, 37, 1, { rx: Math.PI / 2 }), ...both(s => [p(ball(4, 12), more[3], s * 12.6, 38, 0)])] : [])], soft));
    const limb = (name, build, x, y, z = 0) => { const m = smooth(`${key}.${name}`, build, soft); m.position.set(x, y, z); root.add(m); return m; };
    const legs = [-1, 1].map((s, k) => limb(`leg${k}`, () => [p(ball(5.8, 14), more[2 + k], 0, -5, 0, { sy: 1.6 }), p(ball(5.6, 14), more[2 + k], 0, -13, 3, { sz: 1.4, sy: 0.8 }), p(ball(3.6, 10), 0xb89a78, 0, -13, 8.6, { sz: 0.5 })], s * 7, 18));
    const arms = [-1, 1].map((s, k) => limb(`arm${k}`, () => [p(ball(4.8, 14), more[k * 3], 0, -1, 8, { sz: 2.2 }), p(ball(4.4, 12), patch, 0, -1, 17), ...[-1, 0, 1].map(j => p(new THREE.ConeGeometry(0.9, 4, 5), WHITE, j * 2.6, -1, 21.4, { rx: Math.PI / 2 }))], s * 13, 34, 2));
    if (giant) root.scale.setScalar(2.7);
    return { root, legs, arms };
}
export const heap = () => ghost(smooth('heap', () => [...Array.from({ length: 9 }, (_, i) => p(ball(4 + i % 3 * 1.6, 9), i % 3 ? STUFF : 0x8a6446, Math.sin(i * 2.4) * 8, 2 + i % 2 * 3, Math.cos(i * 2.4) * 8)), p(cyl(3.4, 3.4, 1.4, 14), WHITE, 2, 9, 2, { rx: 0.4 })], { roughness: 0.95 }));

export function mender() {
    const root = new THREE.Group(), arm = new THREE.Group();
    root.add(smooth('mender', () => [p(lathe([[22, 0], [18, 14], [12, 34], [8, 50], [0, 54]]), 0x4a2f52), p(lathe([[22.6, 0], [21, 6], [20.4, 6]]), BRASS), ...[0, 1, 2, 3, 4].map(k => p(cushion(7, 7, 2, 0.8), FURS[k % 4][1], Math.sin(k * 1.25 - 2.5) * 17.6, 12 + k % 2 * 8, Math.cos(k * 1.25 - 2.5) * 17.6, { ry: k * 1.25 - 2.5 })),
        p(ball(8, 18), 0xd9c4a4, 0, 58, 2), ...both(s => [p(cyl(2.6, 2.6, 1.4, 12), 0x7fe0c0, s * 3.2, 59, 9.4, { rx: Math.PI / 2 }), p(rod([[s * 7, 46, 0], [s * 15, 38, 6], [s * 14, 34, 14]], 3, 10, 8), 0x4a2f52)]), p(new THREE.ConeGeometry(1.4, 7, 8), 0xd9c4a4, 0, 56, 11, { rx: 1.9 }),
        p(lathe([[9.6, 0], [8.6, 10], [7, 14], [0, 15]], 22), STEEL, 0, 63, 1), p(torus(9.6, 1.1), STEEL, 0, 63, 1, { rx: Math.PI / 2 }), ...Array.from({ length: 16 }, (_, k) => p(ball(0.8, 6), 0x707a86, Math.sin(k * TAU / 8 + (k > 7 ? 0.4 : 0)) * (k > 7 ? 8.2 : 9), k > 7 ? 74 : 69, 1 + Math.cos(k * TAU / 8 + (k > 7 ? 0.4 : 0)) * (k > 7 ? 8.2 : 9))), p(cyl(7, 7, 12, 18), 0xd23a5a, -16, 26, 16), p(cyl(8.4, 8.4, 2, 18), WOOD, -16, 33, 16), p(cyl(8.4, 8.4, 2, 18), WOOD, -16, 19, 16)], { roughness: 0.8 }));
    arm.add(smooth('mender.needle', () => [p(cyl(1.1, 0.5, 62, 8), STEEL, 0, 14), p(new THREE.ConeGeometry(1.1, 9, 8), 0xeef4fa, 0, 49), p(torus(2.4, 0.7, 12), STEEL, 0, -18), p(rod([[0, -18, 0], [6, -10, 4], [-3, 0, 4], [4, 12, 2]], 0.5, 18, 5), 0xd23a5a), p(ball(3, 10), 0xd9c4a4, 0, 2)], { metalness: 0.5, roughness: 0.3 }));
    arm.position.set(15, 36, 14); root.add(arm); return { root, arm, tip: [0, 52, 0] };
}

export function moth(i) {
    const root = new THREE.Group(), c = [0xb09a78, 0x8f8a94, 0xa8865a][i % 3];
    root.add(smooth(`moth${i % 3}`, () => [p(ball(5, 14), c, 0, 0, 3, { sz: 1.3 }), p(ball(4.4, 12), 0x6e5c48, 0, -0.6, -7, { sz: 1.9 }), p(ball(3.6, 12), c, 0, 1, 10.6), ...both(s => [p(ball(1.8, 10), 0xff5a30, s * 2.6, 1.8, 12.6), p(rod([[s * 1.4, 3.6, 12], [s * 5, 8, 16], [s * 9, 9, 17]], 0.5, 8, 5), 0x5a4a3a), ...[0, 1, 2].map(k => p(cyl(0.35, 0.35, 5, 4), 0x5a4a3a, s * (4 + k * 1.8), 7.4 + k * 0.7, 15 + k * 0.6, { rz: 0.4 }))]), p(torus(4.6, 1.8), 0xd8c8a8, 0, 0, 6.6)], { roughness: 0.95 }));
    const wings = [-1, 1].map(s => { const w = ghost(smooth(`moth.wing${i % 3}${s}`, () => [p(profile([[0, 7], [22, 14], [26, 4], [20, -4], [23, -14], [8, -13], [0, -4]].map(([x, z]) => [x * s, z]), 0.7).rotateX(-Math.PI / 2).scale(1, 1, -1), c), p(cyl(4, 4, 1.2, 14), 0x5a3a2a, s * 17, 0, 5), p(cyl(2, 2, 1.5, 12), 0xf0b050, s * 17, 0, 5), p(cyl(2.6, 2.6, 1.2, 12), DARK, s * 14, 0, -9)], { roughness: 0.95 })); w.position.set(s * 2, 3, 2); root.add(w); return w; });
    root.scale.setScalar(1.25); return { root, wings };
}

export function spider(i) {
    const root = new THREE.Group(), c = [0xc23f5a, 0x3f7fae, 0x6a9a4a][i % 3], d = [0x8f2a44, 0x2a5a80, 0x47703a][i % 3], legs = [];
    root.add(smooth(`spider${i % 3}`, () => [p(ball(15, 22), c, 0, 20, -8), ...Array.from({ length: 14 }, (_, k) => p(torus(15.2, 0.9, 26), k % 2 ? c : d, 0, 20, -8, { rx: k * 0.45, ry: k * 0.8 })), p(ball(8, 16), d, 0, 17, 10), p(rod([[0, 20, -22], [5, 14, -30], [-3, 7, -36], [2, 1, -44]], 0.8, 14, 5), c), ...both(s => [p(ball(2.6, 10), WHITE, s * 3.6, 21, 16), p(ball(1.3, 8), DARK, s * 3.6, 21, 18.2), p(ball(1.5, 8), WHITE, s * 6.6, 18.6, 15), p(new THREE.ConeGeometry(1.2, 6, 6), WHITE, s * 2.6, 11, 17, { rx: Math.PI })])], { roughness: 0.95 }));
    for (let k = 0; k < 8; k++) { const s = k % 2 ? 1 : -1, row = Math.floor(k / 2), l = ghost(smooth(`spider.leg${s}`, () => [p(rod([[0, 0, 0], [s * 12, 13, 0], [s * 23, 2, 0], [s * 29, -17, 0]], 1.5, 16, 6), DARK), ...Array.from({ length: 9 }, (_, j) => p(ball(1.9, 6), 0x3a3844, s * (4 + j * 2.9), 5 + Math.sin(j / 8 * Math.PI) * 7 - j * 1.9, 0))], { roughness: 1 })); l.position.set(s * 5, 17, 8 - row * 6); l.rotation.y = s * (row - 1.5) * 0.42; root.add(l); legs.push(l); }
    root.scale.setScalar(1.15); return { root, legs };
}
export const cocoon = () => smooth('cocoon', () => [p(ball(24, 24), 0xc23f5a, 0, 36, 0, { sy: 1.45 }), ...Array.from({ length: 20 }, (_, k) => p(torus(24.4, 1.3, 30), [0xc23f5a, 0x8f2a44, 0xd96a80][k % 3], 0, 36, 0, { rx: Math.PI / 2 + Math.sin(k * 1.9) * 0.5, ry: Math.cos(k * 1.3) * 0.5, sx: 1, sz: 1, sy: 1 })), p(rod([[10, 6, 18], [24, 2, 26], [36, 1, 20], [48, 1, 30]], 1.2, 16, 5), 0xc23f5a)], { roughness: 0.95 });

export function drum() {
    const root = new THREE.Group(); root.add(smooth('drum', () => [p(lathe([[30, -20], [35, -8], [35, 8], [30, 20]], 34), RED), ...both(s => [p(torus(31, 2.6, 34), BRASS, 0, s * 20, 0, { rx: Math.PI / 2 })]), ...Array.from({ length: 12 }, (_, k) => p(cyl(0.9, 0.9, 44, 6), WHITE, Math.sin(k * TAU / 12) * 35, 0, Math.cos(k * TAU / 12) * 35, { rz: k % 2 ? 0.18 : -0.18, ry: k * TAU / 12 }))], { roughness: 0.6 }));
    const skin = smooth('drum.skin', () => [p(cyl(30, 30, 1.4, 34), 0xe8d6b0), p(cyl(12, 12, 1.8, 24), 0xc8a878)]); skin.position.y = 20; root.add(skin); return { root, skin };
}
export function cymbals() {
    const root = new THREE.Group(), all = new THREE.Group(); all.add(monkeyBody()); const head = monkeyHead(); head.position.set(0, 106, 4); all.add(head);
    const arms = [-1, 1].map(s => { const a = new THREE.Group(), c = cymbal(); a.add(monkeyArm(s), c); c.position.set(-s * 8, -4, 58); c.rotation.y = s > 0 ? Math.PI : 0; a.position.set(s * 34, 98, 6); all.add(a); return a; });
    all.scale.setScalar(0.46); root.add(all); return { root, arms, head };
}

export const coal = () => { const m = smooth('coal', () => [p(new THREE.IcosahedronGeometry(9, 1), 0x3a2420), ...Array.from({ length: 9 }, (_, k) => p(new THREE.IcosahedronGeometry(4.4, 0), k % 2 ? 0xff7a22 : 0xffb040, Math.sin(k * 2.4) * 6, (k - 4) * 1.6, Math.cos(k * 2.4) * 6))], { roughness: 0.8, emissive: 0x6a2208 }); return m; };
export const jar = () => { const root = new THREE.Group(); root.add(smooth('jar.lid', () => [p(cyl(6.4, 6.4, 3, 18), RED, 0, 9), p(cyl(0.4, 0.4, 12, 5), STEEL, 0, 16), p(ball(2.6, 10), 0x5a4a22, 0, -1, 0, { sz: 1.5 }), p(ball(3, 12), GLOW, 0, -1.6, -3.4)], { emissive: 0x4a3a08 }), smooth('jar.glass', () => [p(lathe([[0, -9], [7, -9], [8, -6], [8, 5], [6, 8]], 22), 0xcfeef0)], { roughness: 0.05, transparent: true, opacity: 0.35 })); return root; };
export const hook = () => ghost(smooth('hook', () => [p(cyl(0.16, 0.16, 1.6, 7), STEEL, 0, -0.5), p(torus(0.6, 0.16, 14, 4.2), STEEL, 0.1, 0.7, 0)], { metalness: 0.6, roughness: 0.3, emissive: 0x3a4048 }));
export const fluff = () => ghost(smooth('fluff', () => [p(ball(0.8, 9), 0xb8ac98), p(ball(0.5, 8), 0xd8ccb8, 0.6, 0.3, 0.1), p(ball(0.5, 8), 0x9a8e7c, -0.5, -0.3, 0.3)], { roughness: 1, emissive: 0x3a3428 }));
export const needle = () => ghost(smooth('needle', () => [p(cyl(0.06, 0.2, 3.4, 7), 0xeef4fa), p(torus(0.3, 0.1, 10), STEEL, 0, -1.9), p(rod([[0, -1.9, 0], [0.7, -2.8, 0], [-0.4, -3.8, 0]], 0.1, 8, 4), 0xd23a5a)], { metalness: 0.5, emissive: 0x4a4a52 }));
export const disc = () => ghost(smooth('disc', () => [p(cyl(1, 1, 0.3, 18), 0xd84a5a), p(torus(0.9, 0.14, 20), 0xf0808a, 0, 0.1, 0, { rx: Math.PI / 2 }), ...both(s => both(z => [p(cyl(0.16, 0.16, 0.36, 8), DARK, s * 0.28, 0, z * 0.28)]))], { emissive: 0x4a1a20 }));

/** The hanger's triangle with its hook up is a shoulder of the beast; five of them, one behind the other. */
export function wyrm() {
    const wire = { metalness: 0.55, roughness: 0.32, emissive: 0x10141c }, head = new THREE.Group();
    head.add(smooth('wyrm.head', () => [p(rod([[0, 0, 26], [9, 2, 8], [11, 3, -8], [0, 4, -12]], 2, 18, 8), STEEL), p(rod([[0, 0, 26], [-9, 2, 8], [-11, 3, -8], [0, 4, -12]], 2, 18, 8), STEEL), p(rod([[0, -7, 22], [7, -6, 6], [8, -2, -8]], 1.6, 14, 7), STEEL), p(rod([[0, -7, 22], [-7, -6, 6], [-8, -2, -8]], 1.6, 14, 7), STEEL), ...both(s => [p(ball(3.4, 12), 0x6affd0, s * 6, 5, 4), p(rod([[s * 7, 4, -6], [s * 13, 13, -14], [s * 9, 22, -18], [s * 3, 20, -15]], 1.5, 16, 7), STEEL), ...[0, 1, 2].map(k => p(new THREE.ConeGeometry(1, 6, 6), WHITE, s * (2.4 + k * 2.4), -2.6, 20 - k * 6, { rx: Math.PI }))])], wire));
    const links = [0, 1, 2, 3, 4].map(k => { const g = 1.15 - k * 0.14, m = smooth(`wyrm.link${k}`, () => [p(rod([[-26 * g, -6, 0], [0, 10 * g, 0], [26 * g, -6, 0]], 1.8, 20, 7), STEEL), p(cyl(1.8, 1.8, 52 * g, 8), WOOD, 0, -6, 0, { rz: Math.PI / 2 }), p(rod([[0, 10 * g, 0], [0, 17, 0], [5, 22, 0], [1, 27, 0], [-4, 23, 0]], 1.5, 16, 7), STEEL), p(cyl(1.4, 1.4, 34, 7), STEEL, 0, 2, 14, { rx: Math.PI / 2 })], wire); return m; });
    const wings = [-1, 1].map(s => { const w = ghost(smooth(`wyrm.wing${s}`, () => [p(rod([[0, 0, 0], [s * 30, 14, 6], [s * 66, 2, -2]], 1.7, 18, 7), STEEL), p(profile([[0, 0], [30, 10], [66, 0], [52, -18], [40, -12], [28, -28], [16, -16], [0, -24]].map(([x, z]) => [x * s, z]), 0.6).rotateX(-Math.PI / 2).scale(1, 1, -1), 0x5a4a7a, 0, 2, 0), ...[0, 1, 2].map(k => p(cushion(9, 1.6, 8, 0.6), FURS[k][1], s * (14 + k * 15), 2, -6))], { roughness: 0.9 })); links[0].add(w); return w; });
    return { head, links, wings };
}

export const bugle = () => ghost(smooth('bugle', () => [p(lathe([[2, 0], [2.4, 26], [4, 34], [12, 42], [12.6, 42]], 24), BRASS, 0, 20, 0, { rx: -0.9 }), p(torus(8, 2, 26), BRASS, 0, 26, -4, { ry: Math.PI / 2 }), p(cyl(3, 4, 30, 10), WOOD, 0, 4), p(cushion(12, 14, 1, 0.4), RED, 0, 24, 9)], { metalness: 0.5, roughness: 0.3 }));
export const dewBell = () => ghost(smooth('dewbell', () => [p(rod([[0, 0, 0], [3, 24, 0], [0, 46, 4], [6, 56, 16]], 1.6, 18, 7), 0x4f8a4a), ...Array.from({ length: 6 }, (_, k) => p(ball(6, 12), 0xa8c8ff, 6 + Math.sin(k * TAU / 6) * 6, 46, 18 + Math.cos(k * TAU / 6) * 6, { sy: 1.5 })), p(ball(4, 12), 0xeaffff, 6, 38, 18), ...both(s => [p(ball(10, 12), 0x3f7a42, s * 9, 6, 0, { sy: 0.25, rz: s * 0.6 })])], { roughness: 0.35, emissive: 0x14284a }));
export const gateLeaf = () => smooth('gate', () => [...[-1, 0, 1].map(k => p(cushion(13, 58, 7, 2.4), [0xc8503c, 0xe0b04a, 0x4f86b4][k + 1], k * 13.4, 30)), p(cushion(41, 6, 10, 1.6), WOOD, 0, 16), p(cushion(41, 6, 10, 1.6), WOOD, 0, 46), p(cushion(50, 6, 9, 1.6), WOOD, 0, 31, 0, { rz: 0.62 })]);
export const pole = h => { const m = smooth('pole', () => [p(cyl(2.2, 3.2, 1, 10).translate(0, 0.5, 0), WOOD)]); m.scale.y = h; m.userData.noHit = true; return m; };
export const bell = () => smooth('bell', () => [p(lathe([[0, 0], [7, -2], [9, -12], [12, -26], [17, -31], [15, -31], [0, -20]]), BRASS), p(ball(4, 12), STEEL, 0, -32)], { metalness: 0.5, roughness: 0.3 });
export const smoulder = ([x, z], y) => { const m = smooth('smoulder', () => Array.from({ length: 8 }, (_, k) => p(ball(3.4, 8), k % 2 ? 0xff8a2a : 0xffc040, Math.sin(k * 0.8) * 8, 3, Math.cos(k * 0.8) * 8)), { emissive: 0x8a3a08 }); m.position.set(x, y, z); return m; };
export function scuttle() {
    const root = new THREE.Group(), pan = new THREE.Group(), IRON = 0x34363e; root.add(smooth('scuttle', () => [p(cushion(54, 9, 70, 3), WOOD, 0, 14), ...both(s => [-22, 22].flatMap(z => [p(cyl(12, 12, 6, 18), IRON, s * 31, 12, z, { rz: Math.PI / 2 }), p(cyl(5, 5, 7.4, 12), BRASS, s * 31, 12, z, { rz: Math.PI / 2 })])), ...both(s => [p(cushion(7, 38, 9, 2), WOOD, s * 25, 34)])], { roughness: 0.6 }));
    pan.add(smooth('scuttle.pan', () => [p(lathe([[15, -14], [24, 16], [27, 18], [21, 14], [13, -11], [0, -12]]), IRON), ...Array.from({ length: 9 }, (_, k) => p(ball(7, 7), k % 2 ? 0xff7a22 : 0x4a2a20, Math.sin(k * 2.4) * 11, 8 + k % 3 * 4, Math.cos(k * 2.4) * 11)), p(torus(26, 1.8, 24), BRASS, 0, 18, 0, { rx: Math.PI / 2 })], { emissive: 0x2a0c02, metalness: 0.3 })); pan.position.set(0, 50, 0); pan.rotation.x = -0.9; root.add(pan); return { root, pan };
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
