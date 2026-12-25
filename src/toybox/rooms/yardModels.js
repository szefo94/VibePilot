/**
 * What moves in the yard of the tenement house. Models only, origins on the ground with +z ahead unless said otherwise; yardPlay.js, yardSack.js and
 * player/vehicles/bintruck.js say what they do.
 *
 *   truck         Stefa the garbage truck: { root, body, wheels, beacons, launcher, high, arm, shows(list), reach(claw, shoulder, side) }. shows: the cubes on
 *                 her roof, the next one lies in the launcher; `arm` hangs in the scene, and reach() lays it between two points of the world, or null: put away
 *   cube(kind)    a pressed cube, SIZE wide, standing on its origin
 *   mush          what a cube of peel turns into
 *   bin(kind)     { root, lid }: a dustbin, its lid turned open by lid.rotation.x
 *   container     { root, lid }: the big coloured one
 *   rat(i)        { root, body, head, legs, tail, loot }: 20 long
 *   board(i)      a skateboard, 34 long
 *   grate         the padlocked gate of the shed: { root, bars, lock }
 *   sack          the Sack himself: { root, body, face, eyes, lids, brows, mouth, neck, knot, strands, maw, swell(k) }, 116 tall
 *   bag(kind)     one of the three small ones: { root, body, legs, eyes }
 *   caretaker     { root, legs, arms, broom }
 *   litter(i)     what the Sack throws
 * HUE[kind]: blue for paper, yellow for metal, brown for what rots, as on every container in Poland.
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xb9c2cc, IRON = 0x6b737c, ORANGE = 0xf27a1e, DEEP = 0xc85a12, WHITE = 0xfdf6ea, GREEN = 0x4aa04a, GLASS = 0x9fd4e2, COAL = 0x1c1c20, RED = 0xd8402f, WOOD = 0x9a6a40, SKIN = 0xf0c09a, STRING = 0xd8a860;
export const HUE = Object.freeze({ paper: 0x3f8ae8, metal: 0xf7c62c, bio: 0xa0683a }), SIZE = 13;
/** On her: where the arm is hinged, where a bin is tipped out, how long the launcher is. */
export const SHOULDER = Object.freeze({ x: 18, y: 30, z: -4 }), MOUTH = Object.freeze({ x: 9, y: 62, z: -10 }), TIP = 15;
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`yard.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.6, metalness: 0.04, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);
const eye = (x, y, z, r = 3) => [p(ball(r, 14), 0xffffff, x, y, z, { sz: 0.5 }), p(ball(r * 0.5, 10), COAL, x, y - r * 0.1, z + r * 0.42, { sz: 0.4 })];

// --- The cubes ------------------------------------------------------------------------------------------------------------------------
const PRESSED = {
    paper: () => [p(cushion(13, 13, 13, 1.4), 0xf2ede0, 0, 6.5), ...Array.from({ length: 6 }, (_, i) => p(cushion(13.4, 0.9, 13.4, 0.3), [0xd8d0bc, 0xb8cbe6, 0xe8dcc0][i % 3], 0, 1.4 + i * 2.1, 0)), p(cushion(13.8, 13.8, 2, 0.5), HUE.paper, 0, 6.5, 0), p(cushion(2, 13.8, 13.8, 0.5), HUE.paper, 0, 6.5, 0), p(cushion(5, 3.4, 0.5, 0.2), 0x6a6a72, 3.6, 9.4, 6.7)],
    metal: () => [p(cushion(13, 13, 13, 1.2), 0xc8ced4, 0, 6.5), ...Array.from({ length: 12 }, (_, i) => { const q = i % 4 * Math.PI / 2, u = (i * 5 % 7 - 3) * 1.3, v = 3 + (i * 3 % 4) * 2.4; return p(cyl(2.3, 2.3, 1.2, 14), [HUE.metal, RED, 0xe8ecef, 0x4a9a5a, HUE.metal][i % 5], Math.sin(q) * 6.6 + Math.cos(q) * u, v, Math.cos(q) * 6.6 - Math.sin(q) * u, { rx: Math.PI / 2, ry: q, order: 'YXZ' }); }), p(cushion(13.6, 2, 13.6, 0.5), HUE.metal, 0, 6.5, 0), ...[-2.6, 2.6].map(x => p(cyl(2, 2, 1, 14), STEEL, x, 13.2, x))],
    bio: () => [p(cushion(13, 13, 13, 3), HUE.bio, 0, 6.5), ...Array.from({ length: 16 }, (_, i) => p(ball(1.7 + i % 3 * 0.5, 8), [0x6f9a3a, 0xd86a3a, 0x7a4a28, 0xe8c84a][i % 4], Math.sin(i * 2.4) * 6.3, 2 + (i * 5 % 10), Math.cos(i * 2.4) * 6.3, { s: 0.9 })), p(tube([[-4, 13, -2], [0, 16, 0], [5, 12.4, 3]], 1.2, 8, 6), 0xf0d23c), p(tube([[0, 15.4, 0], [-2, 13.4, 4], [-3, 11, 6.6]], 1, 8, 6), 0xf0d23c), p(cyl(0.7, 0.9, 5, 6), 0xf4efe0, 4, 14.4, -4, { rz: 0.6 })],
};
export const cube = kind => smooth(`cube.${kind}`, PRESSED[kind], kind === 'metal' ? { metalness: 0.25, roughness: 0.35 } : { roughness: 0.8 });

// --- Stefa ------------------------------------------------------------------------------------------------------------------------------
const wheel = (r, w) => smooth('wheel', () => [
    p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 12, 28), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.6, r * 0.6, w * 0.7, 20), WHITE, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(r * 0.26, r * 0.26, w * 0.86, 14), ORANGE, 0, 0, 0, { rz: Math.PI / 2 }),
    ...Array.from({ length: 14 }, (_, k) => { const a = k / 14 * TAU; return p(cushion(w * 0.98, r * 0.18, r * 0.12, 0.6), 0x15171a, 0, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, { rx: a }); }),
], { roughness: 0.85 });
export function truck() {
    const root = new THREE.Group(), body = group(root), high = 56;
    body.add(smooth('truck', () => [
        p(cushion(28, 8, 74, 2.6), DARK, 0, 13, -1), p(cushion(34, 5, 6, 2.2), WHITE, 0, 12, 37),
        // The cab: low, with a big window and a smile of a grille
        p(cushion(34, 14, 24, 5, 0.5), ORANGE, 0, 25, 24), p(cushion(32, 17, 21, 5, 0.4), ORANGE, 0, 38, 23), p(cushion(29, 12, 4, 2.4), GLASS, 0, 39, 33, { rx: -0.1 }), p(cushion(33, 10, 11, 2.4), GLASS, 0, 39, 24), p(cushion(34, 4, 23, 2, 0.6), WHITE, 0, 48, 23), p(cushion(17, 5.4, 2, 1.6), DARK, 0, 22.6, 36), ...[-6, -2, 2, 6].map(x => p(cushion(1.3, 4, 2.2, 0.5), STEEL, x, 22.6, 36.4)), p(tube([[-8, 18.6, 36], [0, 17, 36.6], [8, 18.6, 36]], 0.9, 10, 6), STEEL),
        // The box: rounded, a green stripe, three arrows that run after each other
        p(cushion(35, 32, 48, 7, 0.8), WHITE, 0, 33, -14), p(cushion(35.8, 5, 48.6, 1.6), GREEN, 0, 23, -14), p(cushion(31, 2.4, 44, 1), 0xe0d8c8, 0, 49.6, -14),
        ...[-1, 1].flatMap(s => [p(cyl(3.9, 3.9, 2.4, 20), 0xfff6d2, s * 12, 25, 35.6, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(4.1, 0.9, 8, 20), STEEL, s * 12, 25, 36.4), p(cushion(3, 7, 1.8, 0.8), DARK, s * 20.4, 39, 31), p(cushion(5, 1.1, 1.1, 0.4), DARK, s * 18, 41, 31), p(cushion(8, 5, 18, 2.4), DEEP, s * 14.8, 20.6, 22), p(cushion(8, 5, 18, 2.4), DEEP, s * 14.8, 20.6, -23),
            ...[0, 1, 2].flatMap(k => { const a = k * TAU / 3, y = 37 + Math.cos(a) * 6.4, z = -20 + Math.sin(a) * 6.4; return [p(cushion(0.9, 3, 8.6, 0.4), GREEN, s * 17.9, y, z, { rx: a }), p(new THREE.ConeGeometry(3.2, 4.6, 3), GREEN, s * 17.9, y - Math.sin(a) * 5.4, z + Math.cos(a) * 5.4, { rx: a + Math.PI / 2, sx: 0.3 })]; }),
            // The rail the arm runs on
            p(cushion(4, 7, 13, 1.4), IRON, s * 17.4, 29, -4), p(cyl(3, 3, 5, 14), HUE.metal, s * 19, 30, -4, { rz: Math.PI / 2 })]),
        // Behind: the flap, two lamps, a broom and the step the dustmen stand on
        p(cushion(32, 24, 5, 2.4), DEEP, 0, 33, -38), p(cushion(25, 3, 2, 1), DARK, 0, 25, -41), ...[-9, 0, 9].map(x => p(cushion(4, 14, 1.6, 0.6), HUE.metal, x, 36, -40.6, { rz: 0.5 })), p(cushion(34, 2.4, 9, 1), DARK, 0, 12, -42), ...[-13, 13].map(x => p(cushion(5, 5, 1.8, 0.8), 0xff5a48, x, 20, -39.6)), p(cyl(0.8, 0.8, 34, 8), WOOD, 14, 38, -42), p(cushion(9, 7, 4, 1.4), GREEN, 14, 57, -42),
        // The hopper on the roof and the chute with the cubes
        p(cushion(26, 4, 14, 1.6), DARK, 0, 50.4, 0), p(cyl(7.4, 8.4, 5, 24), STEEL, 0, 52, 6), ...[-1, 1].map(s => p(cushion(1.8, 4, 48, 0.8), HUE.metal, s * 8, 54, -24, { rx: 0.1 })), p(cushion(15, 1.6, 48, 0.6), IRON, 0, 51.6, -24, { rx: 0.1 }), p(cyl(1.6, 1.6, 26, 10), DARK, -14.6, 48, 9),
    ], { metalness: 0.06, roughness: 0.42 }));
    const beacons = [-1, 1].map(s => { const m = hung(body, smooth('truck.beacon', () => [p(cyl(2.4, 2.6, 4.2, 14), 0xffb020), p(ball(2.4, 12), 0xffb020, 0, 2.2, 0, { sy: 0.6 })], { emissive: 0xff8a10, roughness: 0.3 }), s * 12, 52, 27); m.castShadow = false; return m; });
    // The launcher: a trough on a turntable with a spring in it
    const launcher = group(body, 0, high, 6); launcher.rotation.order = 'YXZ'; launcher.add(smooth('truck.launcher', () => [p(cushion(17, 2.4, 30, 1), DEEP, 0, -1, 1), ...[-1, 1].map(s => p(cushion(2, 9, 30, 0.9), ORANGE, s * 8.2, 3, 1)), p(cushion(15, 9, 2.4, 0.9), DARK, 0, 3.4, -11.6), p(tube(Array.from({ length: 30 }, (_, k) => [Math.sin(k * 0.95) * 3, 5 + Math.cos(k * 0.95) * 3, -11 + k * 0.2]), 0.7, 90, 5), STEEL), ...[-1, 1].map(s => p(ball(2, 10), RED, s * 8.2, 8, 15))], { metalness: 0.15, roughness: 0.4 }));
    const seats = Array.from({ length: 6 }, (_, i) => { const g = i ? group(body, 0, 52.6 + i * 1.3, -2 - i * 10.2) : group(launcher, 0, 0.6, 1); g.scale.setScalar(i ? 0.78 : 0.86); const all = Object.fromEntries(Object.keys(PRESSED).map(k => { const m = cube(k); m.visible = false; g.add(m); return [k, m]; })); return all; });
    const shows = list => seats.forEach((all, i) => { const kind = list.at(-1 - i); for (const k in all) all[k].visible = k === kind; });
    const wheels = [[-15, 24], [15, 24], [-15, -23], [15, -23]].map(([x, z]) => Object.assign(hung(root, wheel(12, 9), x, 12, z), { r: 12 }));
    // The arm: two rods and a claw
    const arm = new THREE.Group(), rod = (key, r, c) => { const m = smooth(`arm.${key}`, () => [p(cyl(r, r, 1, 12), c, 0, 0.5, 0)], { metalness: 0.2, roughness: 0.4 }); arm.add(m); return m; }, upper = rod('upper', 3, HUE.metal), lower = rod('lower', 2.3, STEEL), knee = smooth('arm.knee', () => [p(ball(3.8, 14), DARK)]), claw = smooth('arm.claw', () => [p(new THREE.TorusGeometry(11, 1.7, 8, 24, 4.4), DARK, 0, 0, 0, { rx: Math.PI / 2, ry: 0 }), p(cushion(7, 6, 7, 2), HUE.metal, 0, 0, -11)]); arm.add(knee, claw); arm.visible = false;
    const up = new THREE.Vector3(0, 1, 0), mid = new THREE.Vector3(), d = new THREE.Vector3(), lay = (m, a, b) => { d.subVectors(b, a); const l = d.length() || 1; m.position.copy(a); m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); m.scale.set(1, l, 1); };
    const reach = (at, from) => { arm.visible = !!at; if (!at) return; mid.addVectors(at, from).multiplyScalar(0.5); mid.y += 17; lay(upper, from, mid); lay(lower, mid, at); knee.position.copy(mid); claw.position.copy(at); claw.rotation.y = Math.atan2(at.x - from.x, at.z - from.z); };
    return { root, body, wheels, beacons, launcher, high, arm, shows, reach };
}

/** What is left of a cube of peel where it came down. */
export const mush = () => smooth('mush', () => [p(cyl(20, 23, 2.4, 22), 0x6a4a28, 0, 0.8), p(ball(13, 14), 0x7a5a30, 0, 1, 0, { sy: 0.4 }), ...Array.from({ length: 15 }, (_, i) => p(ball(2.2 + i % 3, 8), [0x6f9a3a, 0xd86a3a, 0xe8c84a, 0x9a6a3a][i % 4], Math.sin(i * 2.4) * (6 + i), 3, Math.cos(i * 2.4) * (6 + i), { sy: 0.6 })), p(tube([[-8, 4, 2], [0, 9, 4], [8, 4, 6]], 1.6, 8, 6), 0xf0d23c)], { roughness: 0.7 });

// --- Where rubbish belongs ----------------------------------------------------------------------------------------------------------------
const badge = (kind, z, s = 1) => (kind === 'paper' ? [p(cushion(9 * s, 11 * s, 1, 0.4), WHITE, 0, 0, z), ...[-3, 0, 3].map(y => p(cushion(6 * s, 1.1 * s, 1.4, 0.3), HUE.paper, 0, y * s, z))] : kind === 'metal' ? [p(cyl(4 * s, 4 * s, 10 * s, 18), 0xe8ecef, 0, 0, z, { sz: 0.3 }), p(cushion(8.4 * s, 3 * s, 1.6, 0.4), RED, 0, 0, z + 0.8)] : [p(ball(4.8 * s, 16), RED, 0, 0, z, { sz: 0.3 }), p(cyl(0.6 * s, 0.6 * s, 4 * s, 6), 0x4a3020, 0, 6 * s, z), p(ball(2 * s, 8), 0x6fb04a, 2 * s, 6 * s, z, { sz: 0.3, sy: 0.5 })]);
const lifted = (list, y) => list.map(o => ({ ...o, t: { ...o.t, y: o.t.y + y } }));
export function bin(kind) {
    const root = new THREE.Group(); root.add(smooth(`bin.${kind}`, () => [p(cyl(13, 10.4, 30, 26), 0x5a636c, 0, 17), p(cyl(13.4, 13.2, 4, 26), HUE[kind], 0, 30), p(cyl(12, 11.6, 4, 26), HUE[kind], 0, 12), p(cyl(12.6, 12.6, 0.8, 26), COAL, 0, 32.2), ...[-1, 1].flatMap(s => [p(new THREE.TorusGeometry(3, 0.9, 6, 14), DARK, s * 14, 25, 0), p(cyl(3.2, 3.2, 2.6, 14), RUBBER, s * 8, 3.2, -9, { rz: Math.PI / 2 })]), ...lifted(badge(kind, 12.2), 20)], { metalness: 0.1, roughness: 0.5 }));
    const lid = group(root, 0, 32, -12); lid.add(smooth(`bin.lid.${kind}`, () => [p(cyl(14, 14.6, 2.6, 26), HUE[kind], 0, 1.4, 12), p(ball(12, 20), HUE[kind], 0, 2, 12, { sy: 0.28 }), p(cushion(8, 2, 3, 1), DARK, 0, 6, 12)], { roughness: 0.5 })); return { root, lid };
}
export function container(kind) {
    const root = new THREE.Group(); root.add(smooth(`container.${kind}`, () => [p(cushion(66, 46, 62, 7), HUE[kind], 0, 29), p(cushion(70, 6, 66, 2.6), WHITE, 0, 51), p(cushion(58, 1, 54, 0.4), COAL, 0, 54), ...[-22, -7, 7, 22].map(x => p(cushion(3, 36, 65, 1.2), HUE[kind], x, 28)), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cyl(5, 5, 5, 16), RUBBER, a * 25, 5, b * 23, { rz: Math.PI / 2 }))), ...lifted(badge(kind, 33, 2.2), 28)], { roughness: 0.5 }));
    const lid = group(root, 0, 55, -30); lid.add(smooth(`container.lid.${kind}`, () => [p(cushion(70, 5, 64, 2.4, 5), HUE[kind], 0, 2, 31), p(cushion(20, 3, 4, 1.4), DARK, 0, 4, 62)], { roughness: 0.5 })); return { root, lid };
}
export function grate() {
    const root = new THREE.Group(), bars = group(root); bars.add(smooth('grate', () => [...Array.from({ length: 11 }, (_, i) => p(cyl(1.6, 1.6, 62, 10), IRON, (i - 5) * 10, 33)), ...[8, 33, 60].map(y => p(cushion(106, 4, 4, 1.2), IRON, 0, y)), ...[-1, 1].map(s => p(cushion(5, 66, 5, 1.4), DARK, s * 52, 33))], { metalness: 0.25, roughness: 0.5 }));
    const lock = hung(bars, smooth('grate.lock', () => [p(cushion(15, 13, 6, 2.4), HUE.metal), p(new THREE.TorusGeometry(5, 1.4, 8, 18, Math.PI), STEEL, 0, 6, 0), p(cyl(1.5, 1.5, 6.6, 10), COAL, 0, 0, 0, { rx: Math.PI / 2 })], { metalness: 0.3, roughness: 0.3 }), 0, 33, -5); return { root, bars, lock };
}

// --- The gang ------------------------------------------------------------------------------------------------------------------------------
const FUR = [0x7d7468, 0x5f5a5a, 0x9a8570, 0x6c6158, 0x8a7a72, 0x54504e], CAPS = [RED, 0x3a8ad0, 0xf0b030, GREEN, 0x9a62c8, 0xf27a1e];
export function rat(i = 0) {
    const k = i % 6, root = new THREE.Group(), body = group(root, 0, 6, 0), PINK = 0xeaa0a0;
    body.add(smooth(`rat${k}`, () => [p(ball(6.4, 18), FUR[k], 0, 1, -3, { sz: 1.35, sy: 0.95 }), p(ball(4.6, 14), 0xd8ccba, 0, -0.6, -1, { sz: 1.3 })], { roughness: 0.9 }));
    const head = group(body, 0, 4, 6); head.add(smooth(`rat.head${k}`, () => [p(ball(4.6, 16), FUR[k], 0, 0, 0), p(new THREE.ConeGeometry(3.4, 8, 14), FUR[k], 0, -1, 4.6, { rx: Math.PI / 2 }), p(ball(1.3, 10), PINK, 0, -1, 8.6), ...[-1, 1].flatMap(s => [p(ball(3, 12), FUR[k], s * 4.2, 4, -1, { sz: 0.35 }), p(ball(2.1, 12), PINK, s * 4.2, 4, -0.2, { sz: 0.3 }), ...eye(s * 2.3, 1.6, 3.4, 1.5), ...[-1, 1].map(q => p(cyl(0.14, 0.14, 6, 4), 0xf0ece4, s * 3.6, -1.4 + q * 0.7, 6, { rz: Math.PI / 2 + s * q * 0.2 }))]), p(cushion(2, 2, 0.8, 0.3), WHITE, 0, -3.4, 6.4), p(ball(4.4, 14), CAPS[k], 0, 2.6, -0.8, { sy: 0.7 }), p(cushion(6, 0.9, 4, 0.4), CAPS[k], 0, 3.4, -5)], { roughness: 0.8 }));
    const legs = [[-3.6, 4], [3.6, 4], [-4, -6], [4, -6]].map(([x, z]) => { const g = group(body, x, -2, z); g.add(smooth('rat.leg', () => [p(cyl(1.1, 0.9, 4, 7), 0x6a605a, 0, -1.4), p(cushion(2.4, 1.2, 3.6, 0.5), PINK, 0, -3.5, 0.8)])); return g; });
    const tail = group(body, 0, 0, -10); tail.add(smooth('rat.tail', () => [p(tube([[0, 0, 0], [2, 1, -5], [-2, 3, -10], [1, 6, -14]], 0.8, 14, 6), PINK)])); const loot = group(body, 0, 7, -2); loot.visible = false; return { root, body, head, legs, tail, loot };
}
export const board = i => smooth(`board${i % 3}`, () => [p(cushion(12, 1.6, 26, 0.7), CAPS[i % 3], 0, 5, 0), ...[-1, 1].flatMap(s => [p(cushion(12, 1.6, 7, 0.7), CAPS[i % 3], 0, 6.4, s * 15.4, { rx: s * -0.42 }), p(cushion(9, 1.4, 2.4, 0.5), STEEL, 0, 3.6, s * 9), ...[-1, 1].map(q => p(cyl(2.1, 2.1, 2.2, 14), 0xf4ead6, q * 5.4, 2.1, s * 9, { rz: Math.PI / 2 }))]), p(cushion(11.4, 0.5, 22, 0.2), DARK, 0, 6, 0), p(cushion(4, 0.7, 7, 0.2), WHITE, 0, 6.1, 0, { ry: 0.5 })], { roughness: 0.5 });

// --- The Sack -------------------------------------------------------------------------------------------------------------------------------
/** A full bag of thin plastic: a lathe with folds that run to the neck and dents all over. */
function plastic(profile, folds, dents, seed) {
    const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 60), q = g.attributes.position, top = profile.at(-1)[1];
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(x, z), h = y / top, k = 1 + folds * h * h * Math.sin(a * 13 + Math.sin(y * 0.1) * 2) + dents * Math.sin(a * 5 + y * 0.13 + seed) * Math.sin(y * 0.17 + a * 2 + seed * 2) + dents * 0.6 * Math.sin(a * 9 - y * 0.21); q.setX(i, x * k); q.setZ(i, z * k); }
    g.computeVertexNormals(); return g;
}
const BLACK = 0x3c4452, FOLD = 0x2c323e;
export function sack() {
    const root = new THREE.Group(), body = group(root), hull = group(body);
    hull.add(smooth('sack', () => [p(plastic([[0, 0], [34, 0.5], [46, 6], [52, 20], [52, 38], [46, 56], [34, 72], [20, 84], [10, 91]], 0.09, 0.035, 1), BLACK),
        // What sticks out of him: the tip of a Christmas tree with its tinsel, a fish bone, a tin
        ...[0, 1, 2].map(i => p(new THREE.ConeGeometry(11 - i * 3, 15, 12), 0x3f7a48, -40 - i * 6, 62 + i * 9, -10, { rz: 0.6 })), p(tube(Array.from({ length: 24 }, (_, i) => [-38 - i * 0.7 + Math.sin(i) * (9 - i * 0.3), 58 + i * 1, -10 + Math.cos(i) * (9 - i * 0.3)]), 1, 60, 5), 0xf0c84a), ...[0, 1, 2].map(i => p(ball(2.6, 12), [RED, HUE.metal, HUE.paper][i], -36 - i * 7, 60 + i * 8, 1 - i * 2)),
        p(cyl(6, 6, 14, 18), 0xd8dee4, 44, 52, 12, { rz: -0.9, rx: 0.3 }), p(cyl(6.3, 6.3, 6, 18), RED, 44, 52, 12, { rz: -0.9, rx: 0.3 }), p(tube([[38, 66, -12], [50, 74, -14], [60, 80, -14]], 0.9, 8, 5), WHITE), ...[0, 1, 2].map(i => p(cyl(0.6, 0.6, 12 - i * 2, 5), WHITE, 46 + i * 5, 71 + i * 4, -13.6, { rz: 0.9 })),
        p(cushion(16, 12, 3, 1), 0xb8a888, 22, 24, 45, { ry: 0.45, rz: 0.2 }), ...[-1, 1].map(s => p(cushion(3, 9, 1, 0.3), 0xe8e0d0, 22 + s * 5, 24, 47, { ry: 0.45, rz: 0.2 + s * 0.7 }))], { roughness: 0.32, metalness: 0.1 }));
    const face = group(hull, 0, 46, 44); const eyes = [-1, 1].map(s => { const g = group(face, s * 15, 6, 0); g.add(smooth('sack.eye', () => eye(0, 0, 0, 9.4), { roughness: 0.25 })); return g; });
    const lids = [-1, 1].map(s => { const g = group(face, s * 15, 14, 3); g.add(smooth('sack.lid', () => [p(cushion(22, 7, 7, 2.6), FOLD)], { roughness: 0.35 })); return g; }), brows = lids;
    const mouth = group(face, 0, -14, 4); mouth.add(smooth('sack.mouth', () => [p(cushion(30, 8, 5, 3), COAL), ...[-9, -3, 3, 9].map((x, i) => p(cushion(4.6, 4, 2, 0.8), i % 2 ? 0xf0dca0 : WHITE, x, 2, 2))]));
    // Tied up: a neck, a frill, and the knot of string in three windings
    const neck = group(body, 0, 88, 0); neck.add(smooth('sack.neck', () => [p(plastic([[9, 0], [8, 6], [12, 16], [22, 28], [25, 32]], 0.3, 0.05, 3), BLACK), p(plastic([[8, 6], [10, 16], [18, 28]], 0.34, 0.05, 5), FOLD)], { roughness: 0.32, metalness: 0.1 }));
    const strands = [0, 1, 2].map(i => { const m = hung(neck, smooth('sack.strand', () => [p(new THREE.TorusGeometry(10.4, 2.4, 9, 26), STRING, 0, 0, 0, { rx: Math.PI / 2 }), ...Array.from({ length: 18 }, (_, k) => p(cushion(1, 4.4, 1, 0.3), 0xb0804a, Math.sin(k / 18 * TAU) * 12.6, 0, Math.cos(k / 18 * TAU) * 12.6, { rz: 0.5 }))], { roughness: 0.95 }), 0, 1 + i * 4.2, 0); m.rotation.set(0.06 * (i - 1), i * 2, 0.05 * (1 - i)); return m; });
    const knot = group(neck, 0, 6, 12); knot.add(smooth('sack.knot', () => [p(ball(6, 14), STRING), ...[-1, 1].flatMap(s => [p(new THREE.TorusGeometry(8, 2.1, 8, 20), STRING, s * 11, 4, 0, { ry: 0.3 * s, sy: 0.7 }), p(tube([[s * 2, -2, 2], [s * 7, -10, 5], [s * 6, -20, 3]], 1.9, 10, 7), STRING)])], { roughness: 0.95 }));
    // Untied: the same neck, folded forward and wide open
    const maw = group(body, 0, 58, 34); maw.add(smooth('sack.maw', () => [p(plastic([[25, 0], [30, 10], [34, 18], [44, 26], [48, 30]], 0.12, 0.05, 2), BLACK, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(26, 26, 1, 40), 0x0c0c12, 0, 0, 3, { rx: Math.PI / 2 }), ...Array.from({ length: 9 }, (_, k) => p(new THREE.ConeGeometry(4, 10, 8), k % 3 ? WHITE : 0xf0dca0, Math.sin(k / 9 * TAU) * 27, Math.cos(k / 9 * TAU) * 27, 14, { rz: Math.PI - k / 9 * TAU }))], { roughness: 0.32, metalness: 0.08 })); maw.visible = false;
    return { root, body, hull, face, eyes, lids, brows, mouth, neck, knot, strands, maw, swell(k) { hull.scale.set(1 + 0.32 * k, 1 + 0.12 * k, 1 + 0.32 * k); } };
}
export function bag(kind) {
    const root = new THREE.Group(), body = group(root, 0, 8, 0); body.add(smooth(`bag.${kind}`, () => [p(plastic([[0, 0], [11, 0.4], [16, 6], [17, 14], [13, 23], [6, 30]], 0.1, 0.04, 2), HUE[kind]), p(plastic([[4.4, 0], [4, 3], [9, 11]], 0.3, 0.05, 1), HUE[kind], 0, 28), p(new THREE.TorusGeometry(5, 1.4, 7, 16), STRING, 0, 29.6, 0, { rx: Math.PI / 2 }), ...lifted(badge(kind, -16.4, 1.1), 14)], { roughness: 0.34, metalness: 0.05 }));
    const eyes = [-1, 1].map(s => { const g = group(body, s * 5.6, 18, 13.4); g.add(smooth('bag.eye', () => eye(0, 0, 0, 4.2), { roughness: 0.25 })); return g; }); body.add(smooth('bag.mouth', () => [p(ball(2.6, 10), COAL, 0, 10, 15.6, { sz: 0.4 })]));
    const legs = [-1, 1].map(s => { const g = group(root, s * 6.4, 9, 0); g.add(smooth(`bag.leg.${kind}`, () => [p(cyl(1.5, 1.5, 7, 8), FOLD, 0, -3), p(cushion(6.4, 3.4, 9.6, 1.4), WHITE, 0, -7, 1.6), p(cushion(6.8, 1.4, 10, 0.6), RED, 0, -8.4, 1.6)])); return g; }); return { root, body, legs, eyes };
}
export const litter = i => smooth(`litter${i % 3}`, () => [
    () => [p(cyl(6, 6, 15, 18), 0xd8dee4), p(cyl(6.3, 6.3, 8, 18), GREEN), p(cyl(6, 6, 0.8, 18), STEEL, 5, 10, 0, { rz: 1 })],
    () => [p(cushion(17, 10, 14, 1.6), 0xc8a070), p(cushion(17.4, 2, 3, 0.4), 0xe8dcc0, 0, 5, 0), p(cushion(4, 6, 14.4, 0.4), 0xa8804e, 6, 0, 0)],
    () => [p(tube([[-9, 0, 0], [0, 4, 0], [9, 0, 0]], 2, 10, 7), 0xf0d23c), p(tube([[0, 4, 0], [2, -1, 7], [0, -5, 9]], 1.8, 8, 7), 0xf0d23c), p(tube([[0, 4, 0], [-3, -1, -7], [0, -4, -9]], 1.8, 8, 7), 0xe0bc30), p(cyl(1.4, 1.8, 5, 8), 0x7a5a28, 0, 6, 0)],
][i % 3](), { roughness: 0.6 });
export function caretaker() {
    const root = new THREE.Group(); root.add(smooth('caretaker', () => [p(cushion(19, 22, 13, 5, 1.4), 0x4a6a9a, 0, 28), p(cushion(14, 20, 2, 1), 0x3a5480, 0, 26, 6.4), p(cushion(6, 5, 1.4, 0.6), 0x2c4066, -3, 24, 7.4), p(ball(8, 18), SKIN, 0, 47), p(ball(2, 10), 0xe89a80, 0, 46, 8), p(tube([[-6, 42.6, 7], [0, 44, 8.6], [6, 42.6, 7]], 1.6, 10, 7), 0xb8b4ac), ...[-1, 1].flatMap(s => [p(ball(1.1, 8), COAL, s * 3, 48.6, 7.2), p(cushion(4, 1.2, 1.4, 0.4), 0xb8b4ac, s * 3, 51, 7.2)]), p(cyl(8.4, 8.6, 4, 22), 0x3a4a3a, 0, 53.4, -0.6), p(ball(8.4, 18), 0x3a4a3a, 0, 54.6, -0.6, { sy: 0.4 }), p(cushion(10, 1.2, 6, 0.6), 0x2a362a, 0, 52.4, 8.4)], { roughness: 0.8 }));
    const legs = [-1, 1].map(s => { const g = group(root, s * 4.6, 18, 0); g.add(smooth('caretaker.leg', () => [p(cyl(3.2, 3, 12, 12), 0x3a4252, 0, -5), p(cushion(7, 6, 12, 2.2), 0x3a5a3a, 0, -14.6, 2)])); return g; }), arms = [-1, 1].map(s => { const g = group(root, s * 11, 36, 0); g.add(smooth('caretaker.arm', () => [p(cyl(2.8, 2.6, 13, 12), 0x4a6a9a, 0, -5.4), p(ball(3, 12), SKIN, 0, -13.4)])); return g; });
    const broom = group(arms[1], 0, -13, 0); broom.add(smooth('caretaker.broom', () => [p(cyl(0.9, 0.9, 50, 8), WOOD, 0, 8, 2), p(cushion(14, 10, 5, 1.6), 0xc8a048, 0, -20, 2)])); return { root, legs, arms, broom };
}
