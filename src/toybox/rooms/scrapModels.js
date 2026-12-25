/**
 * What moves in the scrapyard. Models only, origins on the ground with +z ahead unless said otherwise; scrapPlay.js, scrapKlamot.js and
 * player/vehicles/crane.js say what they do.
 *
 *   crane         Gustaw the crane: { root, house, wheels, beacon, magnet, glow, rope, cubes }. `house` turns with the boom, whose tip is TIP.up high and
 *                 TIP.out ahead; the magnet (its origin in the middle of its underside) and the rope are the vehicle's to hang into the scene
 *   thing(kind)   what can hang on the magnet (scrapMap.js KINDS): fridge, cooker, tub, bonnet, lid, arm, klamot
 *   hog(i)        a hedgehog of nails: { root, ball, face, legs, eyes }
 *   cube(i)       what the press leaves of one, 15 wide; its middle is the origin
 *   klamot        he himself: { root, body, head, lids, jaw, arms, legs, hatch, horseshoe, shields: { bonnet, lid } }, 96 tall
 *   press         { root, jaws, lamp, squeeze(k) }: six jaws, 0 open … 1 shut
 *   gate          { root, open(k) }
 *   junk          a gear, thrown
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';
import { GATE, PRESS } from './scrapMap.js';

const TAU = Math.PI * 2, DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xaeb8c2, IRON = 0x6b737c, ORANGE = 0xf08a24, DEEP = 0xc4641a, CREAM = 0xfff3dc, GLASS = 0xa6dbe6, RED = 0xd23f30, YELLOW = 0xf6c12a, RUST = 0xa85a32, TEAL = 0x3f9a94, WHITE = 0xf4f3ee, BLUE = 0x4f86c0, COAL = 0x1c1c20;
export const TIP = Object.freeze({ out: 104, up: 152 }), FOOT = Object.freeze({ up: 40, ahead: 8 });
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`scrap.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);
const pick = (list, i) => list[i % list.length];
/** A rod from a to b. */
const rod = (a, b, r, color) => p(tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, 2, 7), color);

// --- Gustaw ---------------------------------------------------------------------------------------------------------------------
const wheel = (r, w) => smooth('wheel', () => [
    p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 12, 28), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.6, r * 0.6, w * 0.7, 20), CREAM, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(r * 0.26, r * 0.26, w * 0.86, 14), ORANGE, 0, 0, 0, { rz: Math.PI / 2 }),
    ...Array.from({ length: 14 }, (_, k) => { const a = k / 14 * TAU; return p(cushion(w * 1.02, r * 0.2, r * 0.13, 0.6), 0x15171a, 0, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, { rx: a }); }),
], { roughness: 0.85 });
function lattice() {
    const long = Math.hypot(TIP.out - FOOT.ahead, TIP.up - FOOT.up), parts = [], wide = z => 7.5 * (1 - z / long) + 2.6, at = (sx, sy, z) => [sx * wide(z), sy * wide(z) * 0.8, z], n = 9;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) parts.push(rod(at(sx, sy, 0), at(sx, sy, long), 1.5, ORANGE));
    for (let i = 0; i < n; i++) { const a = i / n * long, b = (i + 1) / n * long, s = i % 2 ? 1 : -1; for (const k of [-1, 1]) { parts.push(rod(at(k, s, a), at(k, -s, b), 0.9, YELLOW), rod(at(s, k, a), at(-s, k, b), 0.9, YELLOW)); } }
    parts.push(p(cushion(11, 9, 12, 2.4), DEEP, 0, 0, long - 1), p(cyl(5.4, 5.4, 3, 20), STEEL, 0, 1, long + 3, { rz: Math.PI / 2 }), p(ball(2.6, 10), RED, 0, 8, long)); return parts;
}
export function crane() {
    const root = new THREE.Group(), house = group(root);
    root.add(smooth('crane.base', () => [
        p(cushion(26, 9, 72, 3), DARK, 0, 14, 0), p(cushion(36, 7, 60, 3), DEEP, 0, 21, 0), p(cushion(38, 5, 7, 2.2), CREAM, 0, 14, 37), p(cushion(38, 5, 7, 2.2), CREAM, 0, 14, -37), p(cyl(15, 16, 4, 30), STEEL, 0, 25.5, 0),
        ...[-1, 1].flatMap(s => [p(cushion(9, 5, 20, 2.4), DEEP, s * 16.4, 24, 23), p(cushion(9, 5, 20, 2.4), DEEP, s * 16.4, 24, -23), p(cushion(2, 7, 24, 0.8), YELLOW, s * 18.4, 20, 0), ...[-7, 0, 7].map(z => p(cushion(2.4, 7.2, 3, 0.4), DARK, s * 18.5, 20, z, { rx: 0.5 })), p(cyl(3, 3, 2, 16), 0xfff6d2, s * 13, 20, 40.4, { rx: Math.PI / 2 }), p(cushion(6, 3, 1.6, 0.8), 0xff5a48, s * 13, 20, -40.4)]),
    ], { metalness: 0.12, roughness: 0.45 }));
    const wheels = [[-15, 23], [15, 23], [-15, -23], [15, -23]].map(([x, z]) => Object.assign(hung(root, wheel(12, 9.5), x, 12, z), { r: 12 }));
    house.add(smooth('crane.house', () => [
        p(cushion(36, 7, 50, 3), DEEP, 0, 31, -6), p(cushion(15, 20, 30, 4.4, 0.6), ORANGE, -10, 43, -12), p(cushion(34, 13, 12, 3), IRON, 0, 39, -29), p(cushion(34.6, 3, 12.6, 1.2), YELLOW, 0, 46, -29), ...[-9, -3, 3, 9].map(z => p(cushion(1.4, 9, 2.6, 0.6), DARK, -17.8, 43, z - 14)),
        // The cab on the left, with a man's cap on the dashboard and a sticker of a magnet on the door
        p(cushion(17, 27, 23, 4), GLASS, 10, 48, 6), p(cushion(19.6, 4.5, 26, 2.2, 0.8), CREAM, 10, 63, 5.6), p(cushion(19, 13, 25, 3.4), ORANGE, 10, 38, 6), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cushion(2.4, 27, 2.4, 0.9), ORANGE, 10 + a * 8.4, 50, 6 + b * 11))), p(cushion(8, 13, 7, 3), 0x3a2f3a, 10, 46, 0), p(ball(3.4, 12), 0x3f6fa8, 10, 47, 13, { sy: 0.5 }), p(cushion(5, 0.8, 4, 0.4), 0x3f6fa8, 10, 46.2, 16.4),
        p(new THREE.TorusGeometry(3.8, 1.5, 8, 18, Math.PI), RED, 19.8, 38, 6, { ry: Math.PI / 2 }), ...[-1, 1].map(s => p(cushion(1.6, 3, 3, 0.4), WHITE, 19.9, 36.6, 6 + s * 3.8)), ...[-1, 1].map(s => p(cyl(2.8, 2.8, 2, 16), 0xfff6d2, 10 + s * 5, 34.4, 18.8, { rx: Math.PI / 2 })),
        // The mast that holds the boom, and its two cables
        rod([-5, 34, -16], [0, 92, -20], 2, ORANGE), rod([5, 34, -16], [0, 92, -20], 2, ORANGE), p(cyl(3.4, 3.4, 8, 14), STEEL, 0, 92, -20, { rz: Math.PI / 2 }), ...[-1, 1].flatMap(s => [rod([s * 3, 92, -20], [s * 2, TIP.up + 3, TIP.out - 5], 0.55, DARK), rod([s * 3, 92, -20], [s * 12, 44, -33], 0.7, DARK)]), p(cyl(6, 6, 14, 18), IRON, -1, 42, 5, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(8, 8, 1.6, 20), DEEP, -1 + s * 7.6, 42, 5, { rz: Math.PI / 2 })),
    ], { metalness: 0.1, roughness: 0.45 }));
    const boom = hung(house, smooth('crane.boom', lattice, { metalness: 0.12, roughness: 0.45 }), 0, FOOT.up, FOOT.ahead); boom.rotation.x = -Math.atan2(TIP.up - FOOT.up, TIP.out - FOOT.ahead);
    const beacon = hung(house, smooth('crane.beacon', () => [p(cyl(2.4, 2.6, 4.4, 14), 0xffb020), p(ball(2.4, 12), 0xffb020, 0, 2.2, 0, { sy: 0.6 })], { emissive: 0xff8a10, roughness: 0.3 }), 10, 67, 2); beacon.castShadow = false;
    const magnet = new THREE.Group(); magnet.add(smooth('crane.magnet', () => [p(cyl(14, 15, 7, 32), RED, 0, 4.4, 0), p(cyl(15.6, 15.6, 2.2, 32), WHITE, 0, 1.4, 0), p(cyl(9, 11, 4, 28), DARK, 0, 9.6, 0), p(cyl(2.4, 2.4, 6, 12), STEEL, 0, 13, 0), p(new THREE.TorusGeometry(3, 0.9, 8, 16), STEEL, 0, 17, 0), ...[0, 1, 2].map(k => rod([Math.sin(k * TAU / 3) * 10, 8, Math.cos(k * TAU / 3) * 10], [0, 17, 0], 0.7, STEEL))], { metalness: 0.25, roughness: 0.35 }));
    const glow = hung(magnet, smooth('crane.glow', () => [p(cyl(12, 12, 0.8, 28), 0x9fe4ff)], { emissive: 0x2ab0ff, transparent: true, opacity: 0.95 }), 0, 0.2, 0); glow.castShadow = false;
    const rope = smooth('crane.rope', () => [p(cyl(0.8, 0.8, 1, 7), 0x33363c, 0, 0.5, 0)]);
    const cubes = [[-8.5, 55, -29], [8.5, 55, -29], [0, 69, -29], [0, 83, -29]].map(([x, y, z], i) => { const m = hung(house, cube(i), x, y, z); m.visible = false; m.rotation.y = [0.1, -0.12, 0.3, -0.2][i] + Math.PI; return m; });
    return { root, house, body: house, wheels, beacon, magnet, glow, rope, cubes };
}

// --- What hangs on the magnet -------------------------------------------------------------------------------------------------------
const eye = (x, y, z, r = 3) => [p(ball(r, 14), 0xffffff, x, y, z, { sz: 0.45 }), p(ball(r * 0.5, 10), COAL, x, y - r * 0.1, z + r * 0.4, { sz: 0.4 })];
const BUILD = {
    fridge: () => [p(cushion(34, 58, 30, 5), WHITE, 0, 31, 0), p(cushion(33, 36, 3, 2.4), 0xe6ecea, 0, 22, 15.6), p(cushion(33, 17, 3, 2.4), 0xe6ecea, 0, 50, 15.6), p(cyl(1.1, 1.1, 15, 8), STEEL, 12, 24, 18.6), p(cyl(1.1, 1.1, 8, 8), STEEL, 12, 49, 18.6), p(cushion(10, 3, 1.4, 0.8), BLUE, -7, 55, 17.4), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cyl(2, 2, 3, 10), DARK, a * 13, 1.5, b * 11))), p(cushion(5, 6, 1, 0.6), YELLOW, -8, 29, 17.6), p(cushion(6, 4, 1, 0.6), 0xe86a8a, 0, 34, 17.6, { rz: 0.3 }), p(cushion(14, 3, 1.2, 0.6), RUST, -8, 5, 17), p(cushion(5, 5, 0.8, 0.4), RUST, 17.2, 45, 4, { ry: Math.PI / 2 }), ...Array.from({ length: 6 }, (_, i) => p(cyl(0.8, 0.8, 26, 6), DARK, 0, 12 + i * 7, -16, { rz: Math.PI / 2 }))],
    cooker: () => [p(cushion(33, 38, 31, 3.4), CREAM, 0, 21, 0), p(cushion(25, 17, 3, 2.4), DARK, 0, 16, 15.4), p(cushion(20, 12, 3.4, 2), 0x6a4a2a, 0, 16, 15.8), p(cyl(1.2, 1.2, 23, 8), STEEL, 0, 27.4, 18.6, { rz: Math.PI / 2 }), ...[-11, -4, 4, 11].map(x => p(cyl(2, 2, 2.4, 12), RED, x, 33.6, 16.4, { rx: Math.PI / 2 })), p(cushion(33.6, 2, 31.6, 0.8), STEEL, 0, 40.4, 0), ...[-1, 1].flatMap(a => [-1, 1].flatMap(b => [p(new THREE.TorusGeometry(5, 1, 6, 18), DARK, a * 8, 42, b * 7.4, { rx: Math.PI / 2 }), p(cyl(2.4, 2.4, 1.6, 12), IRON, a * 8, 41.8, b * 7.4), p(cyl(1.8, 1.8, 3, 8), DARK, a * 13, 1.2, b * 12)])), p(cushion(9, 7, 0.8, 0.4), RUST, 16.8, 12, -4, { ry: Math.PI / 2 })],
    tub: () => { // seen from the side it is a bow, open at the top
        const pts = [[0, 4], [15, 4.4], [21, 9], [23.4, 20], [24, 26], [26.6, 27.4], [26.6, 28.6], [22.6, 28], [21.4, 20], [19, 11], [14, 7.4], [0, 7]].map(([x, y]) => new THREE.Vector2(x, y));
        return [p(new THREE.LatheGeometry(pts, 36), WHITE, 0, 0, 0, { sx: 0.76, sz: 1.24 }), ...[-1, 1].flatMap(a => [-1, 1].flatMap(b => [p(ball(3.2, 12), 0xd8a83a, a * 10, 3, b * 18), p(tube([[a * 10, 4, b * 18], [a * 13, 8, b * 21], [a * 14, 12, b * 20]], 1.5, 6, 7), 0xd8a83a)])), p(tube([[0, 20, -33], [0, 38, -33], [0, 41, -28], [0, 37, -24]], 1.5, 12, 8), STEEL), ...[-1, 1].map(s => p(cushion(7, 2, 2, 0.8), STEEL, s * 4, 34, -33)), p(ball(3.6, 12), YELLOW, 9, 30, 20), p(ball(2.4, 10), YELLOW, 9, 34, 21.6), p(new THREE.ConeGeometry(1, 2.6, 6), ORANGE, 9, 34, 24.4, { rx: Math.PI / 2 })]; // a duck has stayed
    },
    bonnet: () => [p(cushion(58, 5, 40, 3.4, 5), RED, 0, 5, 0), p(cushion(7, 2, 38, 1, 1), WHITE, -7, 10.4, 0), p(cushion(7, 2, 38, 1, 1), WHITE, 7, 10.4, 0), p(cushion(12, 4, 6, 1.4), DARK, 0, 9.6, 8), p(cushion(9, 1, 7, 0.6), RUST, -21, 8.8, -11), p(cushion(6, 1, 5, 0.6), RUST, 20, 8.6, 12), p(ball(2, 10), STEEL, 0, 9, 19)],
    lid: () => [p(cushion(54, 5, 36, 3.4, 4), 0x4a7ab8, 0, 5, 0), p(cushion(30, 5, 3, 1), STEEL, 0, 6, 18), p(cushion(20, 1, 9, 0.6), CREAM, 0, 9.4, 7), p(cushion(12, 1.4, 3, 0.4), DARK, 0, 9.6, 7), p(cushion(9, 1, 7, 0.6), RUST, 19, 8, -9), p(cushion(50, 3, 7, 1.4), DARK, 0, 9.6, -14)],
};
/** One of his arms: from the shoulder (the origin) down to a spanner for a hand. */
const armParts = () => [p(ball(6.4, 14), IRON), p(cyl(3.6, 3.6, 17, 14), STEEL, 0, -10, 0), p(cyl(4.6, 4.6, 4, 14), RUST, 0, -17, 0), p(cyl(4.4, 5.2, 13, 14), TEAL, 0, -25, 0), p(new THREE.TorusGeometry(5.6, 2.4, 9, 20, 4.7), IRON, 0, -37, 0, { rz: -0.78 + Math.PI }), ...[0, 1, 2].map(k => p(cyl(4.3, 4.3, 1, 14), DARK, 0, -5 - k * 3.4, 0))];
const lying = parts => parts.map(o => ({ ...o, geo: o.geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(o.t.x ?? 0, o.t.y ?? 0, o.t.z ?? 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.t.rx ?? 0, o.t.ry ?? 0, o.t.rz ?? 0)), new THREE.Vector3(o.t.sx ?? 1, o.t.sy ?? 1, o.t.sz ?? 1))).rotateX(Math.PI / 2).translate(0, 6.4, 19), t: {} }));
const COLORS = [[RUST, STEEL, TEAL, IRON], [IRON, ORANGE, STEEL, RUST], [STEEL, BLUE, RUST, IRON], [RED, WHITE, IRON, STEEL]];
/** Pressed: slabs of this and that in every direction, and two eyes that still look out. */
const pressed = (s, c, seed) => [p(cushion(s, s, s, s * 0.12), c[0]), ...Array.from({ length: 15 }, (_, k) => { const f = k % 3, u = ((k * 7 + seed * 3) % 5 - 2) * s * 0.17, v = ((k * 11 + seed) % 5 - 2) * s * 0.17, w = s * (0.26 + (k * 5 % 4) * 0.08), h = s * (0.12 + (k * 3 % 3) * 0.06), q = (k % 2 ? 1 : -1) * s * 0.49; return p(cushion(w, h, s * 0.08, s * 0.03), c[(k + seed) % 4], ...(f === 0 ? [u, v, q] : f === 1 ? [q, u, v] : [v, q, u]), f === 0 ? { rz: k } : f === 1 ? { ry: Math.PI / 2 } : { rx: Math.PI / 2 }); })];
export const cube = i => smooth(`cube${i % 4}`, () => [...pressed(15, COLORS[i % 4], i), ...eye(-3.2, 1.6, 8, 2.7), ...eye(3.2, 1.6, 8, 2.7)], { metalness: 0.2 });
BUILD.klamot = () => [...pressed(34, [TEAL, RUST, STEEL, IRON], 2), ...eye(-7.4, 4, 17.6, 6), ...eye(7.4, 4, 17.6, 6), p(tube([[-7, -6, 18.4], [0, -9, 19], [7, -6, 18.4]], 1.2, 10, 6), COAL), ...[-1, 1].map(s => p(cushion(10, 2.6, 2.4, 1), DARK, s * 7.4, 11, 18.4, { rz: s * -0.16 })), p(cyl(9, 11, 3.4, 24), STEEL, 3, 18, -2, { rz: -0.1 }), p(ball(3, 12), RED, 3.4, 20, -2)].map(o => ({ ...o, t: { ...o.t, y: (o.t.y ?? 0) + 17 } }));
BUILD.arm = () => lying(armParts());
export const thing = kind => smooth(kind, BUILD[kind], { metalness: 0.12, roughness: 0.42 });

export function hog(i) {
    const root = new THREE.Group(), body = group(root, 0, 13, 0);
    const spikes = smooth(`hog${i % 3}`, () => [p(ball(10.4, 18), pick([RUST, IRON, 0x7a5a44], i), 0, 0, -1), ...Array.from({ length: 58 }, (_, k) => { // nails on every side but in front
        const y = 1 - (k + 0.5) / 58 * 1.7, a = k * 2.399963, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r); if (d.z > 0.62) return null;
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)), at = m => [d.x * m, d.y * m, d.z * m - 1], t = { rx: e.x, ry: e.y, rz: e.z }; return [p(cyl(0.7, 0.7, 8, 6), STEEL, ...at(13), t), p(cyl(1.9, 1.9, 0.9, 9), 0xd6dde2, ...at(17), t)];
    }).filter(Boolean).flat()], { metalness: 0.35, roughness: 0.35 }); body.add(spikes);
    const face = group(body, 0, -1, 7.4); face.add(smooth('hog.face', () => [p(new THREE.ConeGeometry(6, 10, 16), 0xd0a884, 0, -1, 2, { rx: Math.PI / 2 }), p(ball(2.1, 12), COAL, 0, -1, 7.4), ...eye(-3.8, 3.2, 2, 2.4), ...eye(3.8, 3.2, 2, 2.4)]));
    const legs = [[-5, 4], [5, 4], [-5, -6], [5, -6]].map(([x, z]) => hung(root, smooth('hog.leg', () => [p(cyl(1.6, 1.6, 5, 8), IRON, 0, -2.4, 0), p(cyl(2.8, 2.8, 1.4, 6), STEEL, 0, -4.8, 0.6)]), x, 5.6, z));
    return { root, body, face, legs };
}

// --- Klamot ------------------------------------------------------------------------------------------------------------------------
export function klamot() {
    const root = new THREE.Group(), body = group(root, 0, 24, 0);
    body.add(smooth('klamot.body', () => [p(cyl(20, 19, 34, 30), TEAL, 0, 17, 0), p(cyl(20.8, 20.8, 2.4, 30), RUST, 0, 6, 0), p(cyl(20.8, 20.8, 2.4, 30), RUST, 0, 29, 0), p(cyl(14, 20, 4, 30), IRON, 0, 36, 0), p(cyl(18, 13, 4, 26), IRON, 0, -1.6, 0),
        ...[-1, 1].map(s => p(cyl(5, 5, 5, 14), IRON, s * 21, 28, 0, { rz: Math.PI / 2 })), ...Array.from({ length: 14 }, (_, k) => p(ball(1.1, 8), STEEL, Math.sin(k * TAU / 14) * 20.8, 29, Math.cos(k * TAU / 14) * 20.8)), p(cushion(13, 8, 2, 1), RUST, -13, 15, 15, { ry: -0.8 }), p(cushion(9, 11, 2, 1), ORANGE, 14, 22, -14, { ry: 2.4 }), p(cushion(20, 6, 1.6, 0.8), CREAM, 0, 2, 19.2), p(cushion(13, 2.4, 1.8, 0.4), DARK, 0, 2, 19.6), p(cyl(2, 2, 26, 10), STEEL, -11, 40, -14), p(cyl(3, 2, 5, 10), DARK, -11, 54, -14), // an exhaust over his shoulder
        p(cyl(10.4, 10.4, 3, 26), COAL, 0, 18, 19, { rx: Math.PI / 2 })], { metalness: 0.2, roughness: 0.48 }));
    const hatch = group(body, -10.6, 18, 20); hatch.add(smooth('klamot.hatch', () => [p(new THREE.TorusGeometry(9.4, 2.2, 10, 28), STEEL, 10.6, 0, 0.4), p(cyl(8, 8, 1.4, 24), 0x7fb8c8, 10.6, 0, 0.4, { rx: Math.PI / 2 }), p(cushion(3, 6, 3, 1), DARK, 21, 0, 1)], { metalness: 0.25, roughness: 0.25 })); // the door of a washing machine
    const horseshoe = group(body, 0, 18, 14); horseshoe.add(smooth('klamot.magnet', () => { const coil = Array.from({ length: 41 }, (_, k) => [Math.sin(k * 0.94) * 4.4, Math.cos(k * 0.94) * 4.4, k * 0.72]); return [p(tube(coil, 1, 120, 6), STEEL), p(new THREE.TorusGeometry(10, 4, 10, 22, Math.PI), RED, 0, 0, 39, { rx: -Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(cyl(4, 4, 8, 14), RED, s * 10, 0, 43, { rx: Math.PI / 2 }), p(cyl(4.1, 4.1, 5, 14), WHITE, s * 10, 0, 49, { rx: Math.PI / 2 })])]; }, { metalness: 0.15, roughness: 0.35 })); horseshoe.visible = false;
    const head = group(body, 0, 47, 0); head.add(smooth('klamot.head', () => [p(cushion(37, 21, 26, 7), ORANGE, 0, 4, 0), p(cushion(38, 4, 27, 1.8), RUST, 0, -4.6, 0), p(cyl(4, 5, 8, 14), IRON, 0, -9, 0), ...[-1, 1].flatMap(s => [p(cyl(7.4, 7.4, 5, 24), STEEL, s * 9, 7, 13, { rx: Math.PI / 2 }), ...eye(s * 9, 7, 15.6, 6), p(cyl(3, 3, 3, 12), IRON, s * 19.4, 5, 0, { rz: Math.PI / 2 })]),
        p(cyl(13, 14, 2.4, 28), STEEL, 0, 16, -1), p(ball(8, 20), 0xc8d0d8, 0, 16.6, -1, { sy: 0.6 }), p(ball(2.2, 10), RED, 0, 21.4, -1), rod([12, 14, -4], [17, 34, -7], 0.7, DARK), p(ball(1.8, 10), YELLOW, 17, 34, -7)], { metalness: 0.15, roughness: 0.42 })); // a hubcap for a hat
    const lids = [-1, 1].map(s => { const g = group(head, s * 9, 14.6, 15.4); g.add(smooth('klamot.lid', () => [p(cushion(16, 5, 6, 1.8), DARK, 0, 0, 1)])); return g; });
    const jaw = group(head, 0, -6, 11); jaw.add(smooth('klamot.jaw', () => [p(cushion(24, 6, 7, 2), STEEL, 0, -2, 1), ...[-9, -4.5, 0, 4.5, 9].map(x => p(cushion(3, 4, 1.6, 0.6), CREAM, x, 1.6, 3.4))], { metalness: 0.25, roughness: 0.35 }));
    const arms = [-1, 1].map(s => { const g = group(body, s * 26, 28, 0); g.add(smooth('klamot.arm', armParts, { metalness: 0.2, roughness: 0.42 })); return g; });
    const legs = [-1, 1].map(s => { const g = group(root, s * 9.4, 23, 0); g.add(smooth('klamot.leg', () => [p(tube(Array.from({ length: 34 }, (_, k) => [Math.sin(k * 0.95) * 4, -1 - k * 0.42, Math.cos(k * 0.95) * 4]), 1.1, 110, 6), YELLOW), p(cyl(1.8, 1.8, 15, 10), STEEL, 0, -8, 0), p(cushion(13, 8, 19, 3), IRON, 0, -18.6, 3), p(cushion(13.6, 3, 19.6, 1), DARK, 0, -21.4, 3)], { metalness: 0.2 })); return g; });
    const front = group(body, 0, 16, 31), shields = {}; for (const kind of ['bonnet', 'lid']) { const g = group(front), m = thing(kind); m.rotation.x = Math.PI / 2; m.rotation.y = 0; g.add(m); g.visible = kind === 'bonnet'; shields[kind] = g; }
    return { root, body, head, lids, jaw, arms, legs, hatch, horseshoe, front, shields };
}
export const junk = () => smooth('junk', () => [p(cyl(8, 8, 4, 20), STEEL, 0, 0, 0, { rx: Math.PI / 2 }), ...Array.from({ length: 8 }, (_, k) => p(cushion(4.4, 5, 4, 0.8), IRON, Math.sin(k * TAU / 8) * 9.4, Math.cos(k * TAU / 8) * 9.4, 0, { rz: -k * TAU / 8 })), p(cyl(2.8, 2.8, 4.6, 12), COAL, 0, 0, 0, { rx: Math.PI / 2 })], { metalness: 0.3, roughness: 0.35 });

// --- The press and the gate ------------------------------------------------------------------------------------------------------------
export function press() {
    const root = new THREE.Group(), { r, mouth, rim } = PRESS, ring = new THREE.LatheGeometry([[mouth, 1], [mouth, rim - 1], [mouth + 2, rim + 1], [r - 2, rim + 1], [r, rim - 2], [r, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
    root.add(smooth('press', () => [p(ring, 0x4d6f8a), p(cyl(mouth + 1, mouth + 1, 1.4, 36), COAL, 0, 0.8, 0), ...Array.from({ length: 24 }, (_, k) => { const a = k / 24 * TAU; return p(cushion(8.6, 2, r - mouth - 2, 0.6), k % 2 ? DARK : YELLOW, Math.sin(a) * (r + mouth) / 2, rim + 1.2, Math.cos(a) * (r + mouth) / 2, { ry: a }); }), ...Array.from({ length: 6 }, (_, k) => { const a = (k + 0.5) / 6 * TAU; return [p(cyl(5.4, 5.4, 17, 16), STEEL, Math.sin(a) * (r + 5), 23, Math.cos(a) * (r + 5), { rx: Math.PI / 2, ry: a, order: 'YXZ' }), p(cyl(7, 7, 4, 16), RED, Math.sin(a) * (r + 13), 23, Math.cos(a) * (r + 13), { rx: Math.PI / 2, ry: a, order: 'YXZ' })]; }).flat(),
        // On the west side a slide for what comes out, on the east side the lamp
        p(cushion(40, 4, 40, 1.4), IRON, -r - 20, 13, 0, { rz: 0.5 }), ...[-1, 1].map(s => p(cushion(42, 9, 3, 1), YELLOW, -r - 20, 15.6, s * 20, { rz: 0.5 })), p(cushion(6, 24, 34, 2), COAL, -r + 1, 24, 0), p(cyl(3, 3, 96, 12), DARK, r + 6, 48, 40), p(cushion(12, 26, 12, 3), DARK, r + 6, 104, 40)], { metalness: 0.15, roughness: 0.5 }));
    const jaws = Array.from({ length: 6 }, (_, k) => { const g = group(root), a = (k + 0.5) / 6 * TAU; g.rotation.y = a; const m = hung(g, smooth('press.jaw', () => [p(cushion(44, 40, 5, 1.6), IRON), ...[-1, 1].map(s => p(cushion(40, 4, 2, 0.8), STEEL, 0, s * 11, -3))], { metalness: 0.25 }), 0, 22, mouth - 5); return m; });
    const lamp = hung(root, smooth('press.lamp', () => [p(ball(5, 16), 0xffffff, 0, 0, 0)], { emissive: 0xff3a20 }), r + 6 - 6, 106, 40); lamp.castShadow = false; lamp.material = lamp.material.clone();
    return { root, jaws, lamp, squeeze(k) { for (const m of jaws) { m.position.z = mouth - 5 - k * 27; m.scale.x = 1 - 0.52 * k; } } };
}
export function gate() {
    const root = new THREE.Group(), w = GATE.w / 2; root.position.set(GATE.x, 0, GATE.z);
    const leaves = [-1, 1].map(s => { const g = group(root, s * w, 0, 0); g.add(smooth(`gate${s}`, () => [...Array.from({ length: 11 }, (_, k) => p(cushion(7.6, 78, 4, 1.8), k % 3 ? 0x7f9a8c : 0x6e8a7e, -s * (5 + k * 8.4), 43, 0)), ...[16, 68].map(y => p(cushion(w - 4, 5, 3, 1), IRON, -s * w / 2, y, -3.6)), p(profile([[-w / 2 + 4, 18], [-w / 2 + 9, 18], [w / 2 - 4, 66], [w / 2 - 9, 66]], 2), IRON, -s * w / 2, 0, -3.6, s > 0 ? { ry: Math.PI } : {}), p(cushion(16, 12, 1.4, 1), YELLOW, -s * w * 0.62, 48, -5.6)], { roughness: 0.75 })); return g; });
    return { root, open(k) { leaves.forEach((g, i) => { g.rotation.y = (i ? 1 : -1) * k * 1.75; }); } };
}
