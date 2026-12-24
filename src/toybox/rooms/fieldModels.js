/**
 * What moves at Grandpa's field. Models only, origins on the ground with +z ahead unless said otherwise; fieldPlay.js and
 * fieldTurnip.js say what they do. The tractor, the combine and the wagon are those of the barn (barnModels.js).
 *
 *   plough, loader             the plough behind the tractor; the loader { root, body, wheels, act(tool), bucket }
 *   mole, boar, piglet, stork  { root, … } the neighbours
 *   grandpa, cow, car          who is stuck in the lane: { root, legs? }
 *   turnip                     { root, body, leaves, legs, brows, eyes, mouth(k) }: her size is TURNIP_R
 *   furrowGeo, wheatGeo, stubbleGeo, moundGeo     the shapes that are drawn by the thousand
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, STEEL = 0xb9c2cc, DARK = 0x2a2e35, RUBBER = 0x26282b, YELLOW = 0xf2b01e, RED = 0xc8352a, CREAM = 0xf3e6c6;
export const TURNIP_R = 58, SHARE = 31; // half as wide as a furrow
const smooth = (key, build, look = {}) => { const m = model(`field.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.7, metalness: 0.04, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

// --- Machines ---------------------------------------------------------------------------------------------------------------------
/** Its origin is at the hitch; +z is still ahead. In the tractor's own size (player/vehicles/farm.js scales it). */
export function plough() {
    const root = new THREE.Group();
    root.add(smooth('plough', () => [p(cushion(84, 6, 7, 2), 0x2f64a8, 0, 10, -12), p(cushion(7, 6, 44, 2), 0x2f64a8, 0, 10, 4), ...[-1, 1].map(s => p(cushion(5, 5, 40, 1.6), 0x2f64a8, s * 18, 10, 2, { ry: s * -0.5 })), p(cyl(3, 3, 26, 10), DARK, 0, 20, 4),
        ...[-33, -11, 11, 33].flatMap(x => [p(cushion(5, 24, 6, 1.6), 0x2f64a8, x, 0, -14), p(profile([[-10, -12], [8, -9], [13, 9], [3, 12], [-4, 4]], 6, 1), STEEL, x + 2, -8, -10, { ry: 0.6 })])], { metalness: 0.25, roughness: 0.4 }));
    return { root };
}
const wheel = (key, r, w, hub) => smooth(`wheel.${key}`, () => [p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 12, 30), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.62, r * 0.62, w * 0.6, 22), hub, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 24 }, (_, k) => { const a = k / 24 * TAU, s = k % 2 ? 1 : -1; return p(cushion(w * 0.6, r * 0.12, r * 0.13, 1), 0x1d1f22, s * w * 0.2, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, { rx: a }); })], { roughness: 0.85 });
export function loader() {
    const root = new THREE.Group(), body = new THREE.Group(), arms = new THREE.Group(), bucket = new THREE.Group(); root.add(body);
    body.add(smooth('loader', () => [p(cushion(40, 26, 54, 6, 1), YELLOW, 0, 40, -30), p(cushion(44, 6, 60, 2), DARK, 0, 28, -26), p(cushion(30, 16, 50, 4), DARK, 0, 28, 20), p(cushion(38, 8, 30, 3), YELLOW, 0, 40, 6), p(cushion(34, 36, 30, 4), 0x9fc7d6, 0, 72, -6), p(cushion(40, 6, 38, 3, 1), YELLOW, 0, 93, -6),
        ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cushion(4, 40, 4, 1.4), YELLOW, a * 16, 72, -6 + b * 14))), p(cyl(2.4, 2.4, 24, 10), DARK, 14, 62, -36), ...[-10, 0, 10].map(x => p(cushion(4, 14, 2, 0.8), DARK, x, 40, -58)), ...[-1, 1].map(s => p(cyl(4, 4, 3, 16), 0xfff3c8, s * 13, 44, 22, { rx: Math.PI / 2 }))]));
    arms.position.set(0, 46, 14); body.add(arms);
    arms.add(smooth('loader.arms', () => [...[-1, 1].flatMap(s => [p(cushion(6, 9, 66, 2.4), YELLOW, s * 17, -8, 30, { rx: 0.3 }), p(cyl(2.4, 2.4, 40, 10), STEEL, s * 17, -16, 14, { rx: Math.PI / 2 + 0.35 })]), p(cyl(3, 3, 40, 10), DARK, 0, -10, 36, { rz: Math.PI / 2 })]));
    bucket.position.set(0, -20, 64); arms.add(bucket);
    bucket.add(smooth('loader.bucket', () => [p(profile([[0, 14], [-6, -14], [0, -20], [44, -20], [44, -17], [4, -16], [-1, -12], [4, 14]], 92, 1), DARK, 0, 0, 0, { ry: -Math.PI / 2 }), ...[-1, 1].map(s => p(profile([[0, 14], [-6, -14], [0, -20], [44, -20]], 3, 0.6), YELLOW, s * 46, 0, 0, { ry: -Math.PI / 2 })), ...[-36, -18, 0, 18, 36].map(x => p(cushion(5, 3, 12, 1), STEEL, x, -19, 48))], { metalness: 0.2, roughness: 0.45 }));
    const wheels = [[-26, 24, 24], [26, 24, 24], [-26, 24, -34], [26, 24, -34]].map(([x, y, z]) => Object.assign(hung(root, wheel('loader', 24, 15, YELLOW), x, y, z), { r: 24 }));
    return { root, body, wheels, bucket, act(k) { arms.rotation.x = -0.75 * (1 - k); bucket.rotation.x = 0.5 * (1 - k); } };
}

// --- The neighbours -----------------------------------------------------------------------------------------------------------------
export function mole(i = 0) {
    const root = new THREE.Group(), paws = [], scarf = [0xd8413a, 0x3f7ac0, 0xe0a52e][i % 3];
    root.add(smooth(`mole${i % 3}`, () => [p(ball(15, 22), 0x4a4350, 0, 14, 0, { sy: 1.25 }), p(ball(9, 16), 0x5a5262, 0, 22, 10, { sz: 1.2 }), p(ball(3.6, 12), 0xf08a9a, 0, 23, 21.5), ...[-1, 1].flatMap(s => [p(cyl(5, 5, 1.4, 18), 0x23262c, s * 5.8, 29, 11.6, { rx: Math.PI / 2 - 0.2 }), p(cyl(3.7, 3.7, 1.6, 18), 0xa9d8ea, s * 5.8, 29, 12, { rx: Math.PI / 2 - 0.2 })]), p(cushion(3, 1.2, 1.2, 0.5), 0x23262c, 0, 29.4, 13),
        p(new THREE.TorusGeometry(11.5, 3, 8, 22), scarf, 0, 14.5, 1, { rx: Math.PI / 2 }), p(cushion(5, 14, 2.6, 1), scarf, 7, 7, 13, { rz: 0.2 }), p(ball(9, 16), 0x6e6476, 0, 9, 7.6, { sy: 1.1, sz: 0.8 }), p(lathe([[0, 9], [9, 8], [11, 2], [15, 1], [15, 0], [0, 0]], 24), YELLOW, 0, 33, -1, { rx: -0.12 })]));
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 14, 17, 4); g.add(smooth('mole.paw', () => [p(ball(5.4, 12), 0xf2a0a8, 0, 0, 5, { sy: 0.6 }), ...[-3, 0, 3].map(x => p(cyl(0.4, 1.3, 5, 6), CREAM, x, 0, 11, { rx: Math.PI / 2 }))])); root.add(g); paws.push(g); }
    const bag = hung(root, smooth('mole.bag', () => [p(cushion(16, 12, 7, 2), 0x9a5a30, 0, 0, 0), p(cushion(3, 12.6, 7.6, 1), 0xd9a45a, -4.6, 0, 0), p(cushion(3, 12.6, 7.6, 1), 0xd9a45a, 4.6, 0, 0), p(new THREE.TorusGeometry(3.4, 0.9, 6, 14, Math.PI), 0x4a3018, 0, 6, 0)]), 20, 9, 5); bag.visible = false;
    return { root, paws, bag };
}
const pig = (key, stripes) => () => {
    const hide = stripes ? 0xa8743e : 0x54453c, out = [p(ball(15, 20), hide, 0, 19, 0, { sz: 1.5, sy: 1.02 }), p(ball(11, 18), hide, 0, 20, 21, { sz: 1.15 }), p(cyl(5.4, 6.6, 9, 16), 0x8a6a5c, 0, 17, 33, { rx: Math.PI / 2 }), ...[-2, 2].map(x => p(cyl(1.1, 1.1, 1, 8), 0x2a1d1a, x, 17.6, 37.4, { rx: Math.PI / 2 })), ...[-1, 1].flatMap(s => [p(new THREE.ConeGeometry(4, 10, 8), hide, s * 7, 31, 17, { rz: s * -0.35 }), p(ball(1.7, 8), 0x151212, s * 6.4, 24, 29)]), p(cyl(0.8, 1.2, 9, 6), hide, 0, 23, -23, { rx: -0.8 })];
    if (stripes) for (const x of [-7, 0, 7]) out.push(p(tube([[x * 0.8, 27, 16], [x, 34 - Math.abs(x) * 0.3, 0], [x * 0.8, 27, -18]], 1.5, 12, 6), 0xf0d9a8)); else { for (let k = 0; k < 9; k++) out.push(p(new THREE.ConeGeometry(2, 9, 5), 0x2f2723, 0, 35 - Math.abs(k - 3) * 0.7, 20 - k * 5, { rx: -0.5 })); for (const s of [-1, 1]) out.push(p(tube([[s * 5.6, 14, 32], [s * 9, 16, 35], [s * 8.6, 22, 36]], 1.2, 8, 6), 0xfff8e4)); }
    return out;
};
const legged = (body, at, leg) => { const root = new THREE.Group(); root.add(body); const legs = at.map(([x, y, z]) => hung(root, leg(), x, y, z)); return { root, legs }; };
const pigLeg = () => smooth('pig.leg', () => [p(cyl(3.2, 2.2, 12, 10), 0x3b302b, 0, -6, 0)]), pigFeet = [[-7, 12, 11], [7, 12, 11], [-7, 12, -11], [7, 12, -11]];
export const boar = () => legged(smooth('boar', pig('boar', false)), pigFeet, pigLeg);
export const piglet = () => { const m = legged(smooth('piglet', pig('piglet', true)), pigFeet, pigLeg); m.root.scale.setScalar(0.42); return m; };
export function stork() {
    const root = new THREE.Group(), wings = [];
    root.add(smooth('stork', () => [p(ball(7, 14), 0xffffff, 0, 24, 0, { sz: 1.6 }), p(cushion(9, 5, 10, 2), 0x23262c, 0, 24, -10), p(tube([[0, 26, 8], [0, 34, 12], [0, 41, 11]], 2, 10, 8), 0xffffff), p(ball(3.6, 12), 0xffffff, 0, 42, 12), p(new THREE.ConeGeometry(1.3, 15, 8), 0xe2502c, 0, 41, 22, { rx: Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(cyl(0.8, 0.8, 19, 6), 0xe2502c, s * 2.6, 9.5, 0), p(ball(0.8, 6), 0x151212, s * 2.8, 43, 14)])]));
    for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 5, 27, 0); w.add(smooth(`stork.wing${s}`, () => [p(cushion(18, 1.6, 13, 0.7), 0xffffff, s * 9, 0, 1), p(cushion(13, 1.4, 12, 0.6), 0x23262c, s * 23, 0, -1)])); root.add(w); wings.push(w); }
    return { root, wings };
}

// --- Who is stuck --------------------------------------------------------------------------------------------------------------------
export function grandpa() {
    const m = legged(smooth('grandpa', () => [p(cushion(20, 28, 13, 6, 1), 0x3f6fae, 0, 31, 0), p(cushion(21, 13, 14, 4), 0x35506e, 0, 21, 0), ...[-6, 6].map(x => p(cushion(3, 22, 14, 1), 0x35506e, x, 34, 0)), p(ball(9.6, 18), 0xf0c09a, 0, 54, 1), p(ball(2.4, 10), 0xe59a80, 0, 53, 10.6), p(cushion(13, 5, 5, 2.4), 0xf4f1ea, 0, 49.4, 8.6), ...[-1, 1].flatMap(s => [p(ball(1.2, 8), 0x23262c, s * 3.6, 56, 9.4), p(cushion(4.6, 1.6, 2, 0.7), 0xf4f1ea, s * 3.8, 58.6, 9, { rz: s * -0.15 }), p(cyl(3.4, 3, 22, 10), 0x4d7dbb, s * 13, 34, 5, { rx: -0.7, rz: s * 0.16 }), p(ball(3.3, 10), 0xf0c09a, s * 15, 26.6, 13)]),
        p(lathe([[0, 11], [6, 10.4], [8.6, 6], [9.4, 1], [18, -1], [18, 0], [9.6, 2.4], [0, 3]], 26), 0xe2bd68, 0, 60, 0, { rx: -0.1 }), p(cyl(9.7, 9.9, 2.6, 24), 0xb5402f, 0, 62.4, 0, { rx: -0.1 })]), [[-5, 16, 0], [5, 16, 0]], () => smooth('grandpa.leg', () => [p(cyl(4.2, 3.8, 14, 10), 0x35506e, 0, -5), p(cushion(8, 7, 13, 2.6), 0x2a2e35, 0, -12.6, 2)]));
    return m;
}
export const cow = () => legged(smooth('cow', () => [p(cushion(28, 27, 52, 11, 1.4), 0xfaf5ea, 0, 38, 0), ...[[-13, 44, 12, 9], [13, 38, -8, 11], [-12, 36, -16, 8], [9, 47, 18, 7]].map(([x, y, z, r]) => p(ball(r, 14), 0x3a2c26, x * 0.86, y, z, { sx: 0.42 })), p(ball(9, 14), 0x3a2c26, 2, 48, -6, { sy: 0.5 }), p(ball(10.6, 18), 0xfaf5ea, 0, 56, 34, { sz: 1.2, sy: 1.05 }), p(cushion(15, 10, 10, 4.4), 0xf0a8a0, 0, 50, 45), ...[-3.4, 3.4].map(x => p(ball(1.3, 8), 0x8a4a48, x, 51, 50)), ...[-1, 1].flatMap(s => [p(cushion(11, 5, 3, 1.4), 0x3a2c26, s * 14, 59, 30, { rz: s * -0.3 }), p(new THREE.ConeGeometry(2, 9, 8), 0xe8d9b0, s * 6, 69, 31, { rz: s * -0.4 }), p(ball(2.4, 10), 0xffffff, s * 6.4, 60, 43.4), p(ball(1.5, 8), 0x1d1b1a, s * 6.6, 60, 45.2)]), p(ball(8, 14), 0xf0a8a0, 0, 25, -13, { sy: 0.7 }), p(tube([[0, 48, -26], [0, 44, -34], [2, 28, -34]], 1.3, 10, 6), 0xfaf5ea), p(ball(3, 8), 0x3a2c26, 2, 26, -34), p(new THREE.TorusGeometry(11, 1.6, 8, 22), RED, 0, 47, 27, { rx: 0.5 }), p(cyl(3, 4.6, 7, 14), YELLOW, 0, 37, 34)]), [[-9, 26, 18], [9, 26, 18], [-9, 26, -18], [9, 26, -18]], () => smooth('cow.leg', () => [p(cyl(4, 3.4, 20, 10), 0xfaf5ea, 0, -10), p(cyl(3.8, 4.2, 6, 10), 0x3a2c26, 0, -23)]));
/** A small boxy car, with half the household on its roof. */
export function car() {
    const root = new THREE.Group();
    root.add(smooth('car', () => [p(cushion(38, 17, 76, 6, 1), 0xe07a3a, 0, 19, 0), p(cushion(34, 19, 42, 7, 1), 0xe07a3a, 0, 34, -5), p(cushion(35, 11, 36, 3), 0x9fc7d6, 0, 35, -5), p(cushion(29, 12, 43, 3), 0x9fc7d6, 0, 35, -5), p(cushion(39, 3, 78, 1.4), 0x2a2e35, 0, 13, 0), p(cushion(38, 4, 4, 1.8), STEEL, 0, 13, 39), p(cushion(38, 4, 4, 1.8), STEEL, 0, 13, -39), ...[-1, 1].flatMap(s => [p(cushion(8, 7, 3, 2), 0xfff3c8, s * 13, 21, 37.6), p(cushion(7, 5, 3, 1.6), RED, s * 14, 21, -37.6), p(cyl(1, 1, 40, 6), STEEL, s * 13, 45.4, -5, { rx: Math.PI / 2 })]), p(cushion(26, 10, 16, 2.4), 0x7a4a30, 0, 51, 4), p(cushion(20, 8, 13, 2), 0x3f7a4c, -2, 49.6, -14), p(cyl(4, 4, 30, 12), 0xf0b040, 0, 60, 3, { rz: Math.PI / 2 }), p(cushion(12, 1.2, 8, 0.5), 0xffffff, 0, 16, 39.6, { rx: Math.PI / 2 })], { roughness: 0.35 }));
    const wheels = [[-17, 23], [17, 23], [-17, -23], [17, -23]].map(([x, z]) => Object.assign(hung(root, wheel('car', 9, 6, STEEL), x, 9, z), { r: 9 }));
    return { root, wheels };
}

// --- She ------------------------------------------------------------------------------------------------------------------------------
/** The Turnip: `body` holds everything but her legs, its origin at her foot. `mouth(k)`: 0 pressed shut … 1 shouting. */
export function turnip() {
    const root = new THREE.Group(), body = new THREE.Group(), crown = new THREE.Group(); root.add(body);
    body.add(smooth('turnip', () => {
        const shape = lathe([[0, -34], [2, -28], [5, -18], [14, -6], [32, 4], [48, 18], [56, 36], [57, 54], [50, 72], [36, 85], [18, 92], [0, 93]], 44), P = shape.attributes.position, C = []; const white = new THREE.Color(0xfbf3e2), purple = new THREE.Color(0x8f3478), c = new THREE.Color();
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), k = 1 + 0.02 * Math.sin(a * 5) * Math.min(1, y / 40); P.setX(i, x * k); P.setZ(i, z * k); const u = Math.max(0, Math.min(1, (y - 34 + 7 * Math.sin(a * 4 + 1) + 4 * Math.sin(a * 9)) / 26)); c.copy(white).lerp(purple, u); C.push(c.r, c.g, c.b); }
        shape.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); shape.computeVertexNormals();
        return [p(shape, null), ...[16, 25].flatMap((y, k) => [0.7, 2.4, 4.3].map(a => p(tube(Array.from({ length: 5 }, (_, i) => { const b = a + k + i * 0.13, r = (k ? 53.6 : 46.6) + 0.6; return [Math.sin(b) * r, y + Math.sin(i) * 0.8, Math.cos(b) * r]; }), 0.7, 8, 5), 0xd9c7a6))), ...[-1, 1].map(s => p(ball(8.6, 14), 0xf39aa8, s * 27, 38, 46, { sz: 0.35, sy: 0.7, ry: s * 0.5 }))];
    }, { roughness: 0.42 }));
    const looks = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 17, 55, 53); e.add(smooth('turnip.eye', () => [p(ball(9.6, 18), 0xffffff, 0, 0, 0, { sz: 0.6 })])); const pupil = hung(e, smooth('turnip.pupil', () => [p(ball(4.6, 14), 0x241a20, 0, 0, 0, { sz: 0.6 }), p(ball(1.4, 8), 0xffffff, 1.4, 1.8, 2.2)]), 0, 0, 4.4); body.add(e); looks.push({ e, pupil }); }
    const brows = [-1, 1].map(s => { const b = smooth('turnip.brow', () => [p(cushion(19, 5.4, 5, 2.4), 0x3f7a2e)]); hung(body, b, s * 17, 68, 54); b.rotation.z = s * 0.35; return b; });
    const lips = hung(body, smooth('turnip.mouth', () => [p(ball(9, 16), 0x5a1a2c, 0, 0, 0, { sz: 0.4 }), p(ball(5, 12), 0xe0607a, 0, -4, 1.4, { sz: 0.4, sy: 0.6 })]), 0, 34, 53);
    const leaf = () => smooth('turnip.leaf', () => { const g = new THREE.PlaneGeometry(1, 1, 8, 16), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2, v = P.getY(i) + 0.5, lobes = 1 + 0.16 * Math.sin(v * 34), w = (v < 0.3 ? 2.2 + 26 * Math.max(0, v - 0.16) : 21 * Math.pow(Math.sin(Math.PI * Math.min(1, (v - 0.12) / 0.92)), 0.7)) * lobes; P.setXYZ(i, u * w, v * 104, Math.abs(u) * w * 0.32 - 46 * v * v); } g.computeVertexNormals(); return [p(g, 0x5c9a38), p(tube([[0, 0, 0.6], [0, 34, -4], [0, 72, -21], [0, 98, -40]], 1.9, 12, 7), 0xd8c8d2)]; }, { roughness: 0.6 });
    crown.position.y = 88; body.add(crown); const leaves = Array.from({ length: 9 }, (_, i) => { const g = new THREE.Group(), m = leaf(); g.rotation.set(0, i / 9 * TAU + (i % 2) * 0.2, 0); m.rotation.x = i % 3 ? -0.5 : -0.14; m.scale.setScalar(i % 3 ? 0.9 : 1.06); g.add(m); crown.add(g); return m; });
    const legs = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 17, 8, 0); g.add(smooth('turnip.leg', () => [p(cyl(5.4, 4.6, 22, 12), 0xf3e6cf, 0, -9), p(cushion(15, 9, 23, 4), 0xc8352a, 0, -21, 4)])); g.visible = false; root.add(g); return g; });
    return { root, body, crown, leaves, legs, brows, looks, mouth(k) { lips.scale.set(1.25 - 0.25 * k, 0.16 + 0.9 * k, 1); } };
}
/** One root of hers, `long` units, from her out along +z, lying half in the ground. */
export const root = long => smooth(`root${Math.round(long)}`, () => {
    const at = k => [Math.sin(k * 7) * 7 * k, 5 - 6 * k * k, long * k], g = tube(Array.from({ length: 8 }, (_, i) => at(i / 7)), 7, 28, 9), P = g.attributes.position; // thick at her, thin at its end
    for (let i = 0; i < P.count; i++) { const k = Math.floor(i / 10) / 28, [x, y, z] = at(k), s = 1 - 0.78 * k; P.setXYZ(i, x + (P.getX(i) - x) * s, y + (P.getY(i) - y) * s, z + (P.getZ(i) - z) * s); }
    g.computeVertexNormals(); return [p(g, 0xe9d6b4)];
}, { roughness: 0.6 });

// --- Drawn by the thousand ---------------------------------------------------------------------------------------------------------------
/** Blades have no lit and no dark side: both take the light their normal says, else every second one is black. */
export const evenLit = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
/** Blades that sway, the more the higher up; `clock` is a uniform that goes round. */
export const swaying = clock => s => {
    evenLit(s); s.uniforms.uSway = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;').replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float bend = max(0., position.y) * .13 * (sin(uSway + instanceMatrix[3].x * .021 + instanceMatrix[3].z * .013) + .4 * sin(uSway * 2.3 + instanceMatrix[3].x * .09));
        transformed.x += bend; transformed.z += bend * .5;
        #endif`);
};
/** A piece of four fresh furrows, 2 × SHARE wide. */
export function furrowGeo() {
    const g = new THREE.PlaneGeometry(SHARE * 2 + 4, 17, 24, 2).rotateX(-Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) / (SHARE + 2); P.setY(i, Math.abs(u) > 0.99 ? 0.2 : 1.4 + 5 * Math.pow(Math.abs(Math.sin((u + 1) * Math.PI * 2)), 0.8)); }
    g.computeVertexNormals(); return g;
}
/** Blades from the ground up in a bunch; ears on them if `ear`. Lit from above on every side. */
function tuft(n, h, w, ear) {
    const P = []; for (let i = 0; i < n; i++) { const a = i * 2.4, q = w * (0.35 + 0.65 * ((i * 0.618) % 1)), x = Math.sin(a) * q, z = Math.cos(a) * q, lx = x * 1.35, lz = z * 1.35, b = a + 0.9, cx = Math.cos(b), cz = -Math.sin(b), H = h * (0.82 + 0.18 * Math.sin(i * 5)); P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, lx, H, lz); if (ear) P.push(lx - cx * 1.9, H * 0.8, lz - cz * 1.9, lx + cx * 1.9, H * 0.8, lz + cz * 1.9, lx * 1.15, H * 1.16, lz * 1.15); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); return g;
}
export const wheatGeo = () => tuft(11, 34, 7.4, true), stubbleGeo = () => tuft(8, 8, 7, false), weedGeo = () => tuft(9, 30, 7.6, false);
export function moundGeo() { const g = new THREE.SphereGeometry(1, 12, 7, 0, TAU, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const n = 0.88 + 0.12 * Math.sin(P.getX(i) * 9 + P.getZ(i) * 7) * Math.cos(P.getZ(i) * 11); P.setXYZ(i, P.getX(i) * n, P.getY(i) * n * 0.62, P.getZ(i) * n); } g.computeVertexNormals(); return g; }
