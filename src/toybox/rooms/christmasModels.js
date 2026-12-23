/**
 * What moves on Christmas Eve. Models only, about the origin with +z ahead; christmasPlay.js and christmasBosses.js say what they do.
 *
 *   gingerbread(i)       a gingerbread man or woman, feet at the origin · harness, hook, bucket() → { group, water }: what hangs on the rope,
 *                        the rope's end at the origin · parcel(i), starTop: loads, hung by their top (the origin)
 *   wreath, candle(c), wick: the Advent wreath, a candle standing on the origin, its little flame
 *   carp, pond           the fish, the water's surface (radius 1)
 *   firTree()            → { group, light(k) }: the tree, dark; light 0 … 1 switches its lamps on
 *   bomber(i)            → { body, rotor }: a glass bauble with a paper rotor on its cap, the enemy "bombkowiec" · shard: what it drops
 *   ember                a spark with eyes
 *   general()            → { group, head, jaw, mouth, arms: [2], legs: [2], sabre }: the nutcracker; GENERAL are his measures · walnut(gold)
 *   cat()                → { group, body, head, eyes, tail: [link …], legs: [4], paw }; CAT · yarn: a ball of wool, radius 15
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { cushion, stream, tube } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TREE } from './christmasMap.js';
import { TAU, smooth as kit } from './spaceKit.js';

const GINGER = 0xb5702e, ICING = 0xfff8ec, RED = 0xc8242c, GREEN = 0x2f7a46, GOLD = 0xf0bf48, STEEL = 0xbcc5cc, DARK = 0x24222a, BLUE = 0x28539c, SKIN = 0xf2c79c, WHITE = 0xf8f6f0, OAK = 0x8a5a34, WAX = 0xf1e4c2;
const smooth = kit('christmas'), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), front = { rx: Math.PI / 2 }, ring = (r, k, n = 26, arc = TAU) => new THREE.TorusGeometry(r, k, 8, n, arc);
const starShape = (r, k = 0.42) => Array.from({ length: 10 }, (_, i) => [Math.sin(i * TAU / 10) * (i % 2 ? r * k : r), Math.cos(i * TAU / 10) * (i % 2 ? r * k : r)]);

// --- Passengers and what hangs on the rope ---
export const gingerbread = i => smooth(`bread${i % 4}`, () => {
    const c = [RED, GREEN, 0x7a4ab0, BLUE][i % 4], out = [p(cyl(5.4, 5.4, 3.4, 22), GINGER, 0, 20.6, 0, front), p(cushion(8.4, 11, 3.4, 1.6), GINGER, 0, 11.6, 0)];
    for (const s of [-1, 1]) out.push(p(new THREE.CapsuleGeometry(2.1, 6.4, 4, 10), GINGER, s * 6.2, 14, 0, { rz: s * 1.05, sz: 0.8 }), p(new THREE.CapsuleGeometry(2.4, 5.4, 4, 10), GINGER, s * 2.9, 4.6, 0, { rz: s * 0.24, sz: 0.75 }), p(tube([[s * 7.4, 11.4, 1.9], [s * 8.2, 13, 1.9], [s * 7.2, 14.4, 1.9]], 0.45, 6, 5), ICING), p(tube([[s * 2.2, 2.2, 1.9], [s * 3.9, 2.8, 1.9], [s * 5, 2.2, 1.9]], 0.45, 6, 5), ICING), p(ball(0.85, 8), DARK, s * 2, 21.8, 1.7));
    out.push(p(tube([[-2.4, 19.2, 1.9], [0, 18, 1.9], [2.4, 19.2, 1.9]], 0.45, 8, 5), ICING), p(cushion(9.6, 2, 4.4, 0.9), c, 0, 16.4, 0), p(cushion(2.2, 6, 1, 0.5), c, 2.6, 13, 2.2, { rz: -0.2 })); for (const y of [13, 9.8]) out.push(p(ball(0.95, 8), c, 0, y, 1.8));
    if (i % 2) out.push(p(cushion(3.4, 2.4, 1.4, 0.7), c, 3.4, 25, 0.6, { rz: -0.5 }), p(cushion(3.4, 2.4, 1.4, 0.7), c, 6, 23.6, 0.6, { rz: 1 })); else out.push(p(new THREE.ConeGeometry(4.4, 7, 18), c, 0, 28.4, 0, { rz: 0.12 }), p(ball(1.3, 8), ICING, -0.6, 32, 0));
    return out;
}, { roughness: 0.85 });
export const harness = () => smooth('harness', () => [p(ring(3.4, 0.7, 20), GOLD, 0, -4), p(cyl(0.5, 0.5, 2, 6), STEEL, 0, 0), p(ball(1, 8), RED, 0, -0.4)]);
export const hook = () => smooth('hook', () => [p(ball(1.7, 12), RED, 0, -0.6), p(tube([[0, -2, 0], [0, -5, 0], [1.9, -7.4, 0], [0.6, -9.4, 0], [-1.7, -8, 0]], 0.62, 14, 7), STEEL)], { metalness: 0.5, roughness: 0.3 });
export function bucket() {
    const group = new THREE.Group(), tin = smooth('bucket', () => [p(lathe([[0, -21], [6, -21], [8.4, -8], [8.9, -8], [8.4, -10], [6.6, -21.6], [0, -21.6]], 26), RED), p(ring(8.6, 0.5), STEEL, 0, -8, 0, front), p(ring(8.4, 0.35, 18, Math.PI), STEEL, 0, -8, 0), p(ball(0.9, 8), STEEL, 0, 0)]), water = smooth('bucket.water', () => [p(cyl(8, 7.6, 0.6, 24), 0x7fc4e8)], { roughness: 0.05 });
    water.position.y = -10; water.visible = false; group.add(tin, water); return { group, water };
}
export const parcel = i => smooth(`parcel${i}`, () => { const [c, b] = [[RED, GOLD], [BLUE, WHITE], [GREEN, RED]][i], [w, h, d] = [[24, 20, 24], [30, 14, 22], [19, 28, 19]][i], y = -7 - h / 2; return [p(cushion(w, h, d, 1), c, 0, y), p(cushion(w + 0.8, h + 0.8, 3.6, 0.8), b, 0, y), p(cushion(3.6, h + 0.8, d + 0.8, 0.8), b, 0, y), ...[-1, 1].map(s => p(ring(4, 1, 16), b, s * 3.6, -4.6, 0, { rz: s * 0.7 })), p(ball(1.6, 8), b, 0, -6), p(cushion(7, 0.5, 5, 0.2), WHITE, w / 2 - 2, -6.6, 3, { ry: 0.5 })]; });
/** The star for the tree: hung by its upper ray, a sleeve below. */
export const starTop = () => smooth('star', () => [p(profile(starShape(19), 3.4, 1.6), GOLD, 0, -20), p(profile(starShape(11), 6.4, 1.2), 0xffe08a, 0, -20), p(cyl(2.6, 3.4, 12, 14), GOLD, 0, -38), p(ring(2, 0.5, 14), STEEL, 0, 0.5), ...Array.from({ length: 5 }, (_, i) => p(ball(1.7, 10), RED, Math.sin(i * TAU / 5) * 15, -20 + Math.cos(i * TAU / 5) * 15, 3))], { metalness: 0.45, roughness: 0.25, emissive: 0x3a2604 });

// --- The wreath, candles, the carp ---
export const wreath = r => smooth('wreath', () => {
    const q = stream(9), out = [p(ring(r, 11, 48), 0x274f30, 0, 11, 0, front)];
    for (let i = 0; i < 190; i++) { const a = i / 190 * TAU + q(0, 0.05), b = q(0, TAU), k = 12, x = r + Math.cos(b) * k; out.push(p(new THREE.ConeGeometry(2.3, 25, 4), [0x2f6a3c, 0x3f7c48, 0x24552f][i % 3], Math.sin(a) * x, 12 + Math.sin(b) * k * 0.8, Math.cos(a) * x, { ry: a + 1.2, rx: q(1, 2), rz: q(-0.6, 0.6), order: 'YXZ' })); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2; out.push(i % 2 ? p(ball(5.4, 14), i % 4 === 1 ? RED : GOLD, Math.sin(a) * (r + 6), 21, Math.cos(a) * (r + 6)) : p(lathe([[0, -7], [6, -4], [6.6, 1], [4, 6], [0, 9]], 9), 0x6b4a2e, Math.sin(a) * (r - 4), 21, Math.cos(a) * (r - 4), { rz: 0.5, ry: a })); }
    return out;
}, { roughness: 0.75 });
export const candle = (key, h, c = RED) => smooth(`candle.${key}`, () => [p(cyl(6.6, 7, h, 20), c, 0, h / 2), p(cyl(5.4, 6.4, 2, 20), WAX, 0, h), p(cyl(0.5, 0.5, 5, 5), DARK, 0, h + 3), p(tube([[6, h - 1, 2], [7.4, h - 8, 2.4], [7.3, h - 14, 2.4]], 1.1, 6, 6), WAX), p(cyl(12, 9, 3, 22), GOLD, 0, 1.5)]);
export const wick = () => { const m = smooth('wick', () => [p(lathe([[0, 0], [2.6, 3], [3, 6], [1.7, 11], [0, 17]], 12), 0xffb038), p(lathe([[0, 1], [1.4, 3], [1.3, 6], [0, 10]], 10), 0xfff2b0, 0, 0, 1.4)], { emissive: 0xff9a2a }); m.castShadow = false; m.userData.noHit = true; return m; };
export const carp = () => smooth('carp', () => [p(ball(1, 24), 0x8a7a42, 0, 0, 0, { sx: 9, sy: 11, sz: 27 }), p(ball(1, 18), 0xd8b45c, 0, -3.5, 2, { sx: 8, sy: 8.6, sz: 23 }), p(profile([[0, 0], [15, 11], [11, 0], [15, -11]], 2, 0.6), 0x9a4a2a, 0, 0, -23, { ry: Math.PI / 2 }), p(profile([[-11, 0], [9, 0], [4, 9], [-9, 6]], 2, 0.6), 0x9a4a2a, 0, 9, 0, { ry: -Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(ball(2.4, 10), WHITE, s * 6.6, 3, 18), p(ball(1.3, 8), DARK, s * 8.3, 3.2, 19), p(profile([[0, 0], [10, -4], [7, 5]], 1.4, 0.4), 0x9a4a2a, s * 8, -5, 8, { ry: s > 0 ? 0.6 : Math.PI - 0.6 })]), p(ring(2.6, 0.9, 12), 0xc98a6a, 0, -1, 26.4)], { roughness: 0.25 });
export const pond = () => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4f98b4, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.62 })); m.userData.noHit = true; return m; };

// --- The tree ---
export function firTree() {
    const group = new THREE.Group(), q = stream(77), F = groundLevel, m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), c = new THREE.Color(), s = new THREE.Vector3(), qn = new THREE.Quaternion();
    // One twig, many times over: a flat fan of needles on a bent stem
    const twig = bake([p(new THREE.ConeGeometry(1.4, 60, 5), 0x7a5a3a, 0, 0, 30, front), ...Array.from({ length: 17 }, (_, i) => p(new THREE.ConeGeometry(3.2, 26 - i * 0.6, 4), 0xffffff, (i % 2 ? 1 : -1) * 8, (i % 3) * 1.6 - 1, 6 + i * 3.4, { rx: Math.PI / 2, ry: 0, rz: (i % 2 ? -1 : 1) * 0.85, order: 'YXZ' })), p(new THREE.ConeGeometry(4, 24, 5), 0xffffff, 0, 0, 66, front)]);
    const n = 470, boughs = new THREE.InstancedMesh(twig, kitMaterial({ flatShading: false, roughness: 0.85, side: THREE.DoubleSide }), n); boughs.castShadow = boughs.receiveShadow = true; boughs.frustumCulled = false;
    const radius = y => { for (const [r, a, b] of TREE.tiers) if (y <= b) return r * (1.02 - 0.34 * (y - a) / (b - a)); return 26; };
    for (let i = 0; i < n; i++) { const y = 92 + (i / n) ** 1.25 * 486, r = radius(Math.min(559, y)), a = i * 2.39996, inner = i % 3 ? 0 : 0.35, len = Math.min(1.35, (r * (1 - inner)) / 88); at.set(TREE.x + Math.sin(a) * Math.max(0, r - 70 * len) * (1 - inner), F + y + 14, TREE.z + Math.cos(a) * Math.max(0, r - 70 * len) * (1 - inner)); e.set(0.24 + q(-0.12, 0.14), a + q(-0.2, 0.2), q(-0.3, 0.3)); m.compose(at, qn.setFromEuler(e), s.set(len, len, len)); boughs.setMatrixAt(i, m); boughs.setColorAt(i, c.setHSL(0.37 + q(-0.02, 0.02), 0.42, inner ? 0.12 : q(0.17, 0.27))); }
    group.add(boughs);
    // Baubles, gingerbread hearts, straw stars, a paper chain; then the lamps
    const bits = [], lamps = []; for (let i = 0; i < 46; i++) { const y = 105 + (i / 46) * 440, a = i * 2.4 + 0.5, r = radius(y) - 3, x = TREE.x + Math.sin(a) * r, z = TREE.z + Math.cos(a) * r; if (i % 4 === 3) bits.push(p(profile(starShape(11, 0.5), 1.4, 0.4), 0xe8cf88, x, F + y, z, { ry: a })); else bits.push(p(ball(8 + (i % 3) * 2, 18), [RED, GOLD, BLUE, 0xc9d0dc, 0x8a2a6a][i % 5], x, F + y - 4, z), p(cyl(2, 2, 3, 10), GOLD, x, F + y + 6 + (i % 3) * 2, z)); }
    for (const [r, , top] of TREE.tiers) for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, sag = 9 * Math.abs(Math.sin(a * 4)), k = r * 0.8; bits.push(p(ring(5, 1.1, 10), [RED, GOLD, GREEN, WHITE][i % 4], TREE.x + Math.sin(a) * k, F + top - 42 - sag, TREE.z + Math.cos(a) * k, { ry: a + (i % 2 ? Math.PI / 2 : 0) })); }
    const trim = new THREE.Mesh(bake(bits), kitMaterial({ flatShading: false, roughness: 0.18, metalness: 0.25 })); trim.castShadow = true; group.add(trim);
    for (let i = 0; i < 120; i++) { const y = 100 + (i / 120) * 455, a = i * 0.74, r = radius(y) + 3; lamps.push(p(ball(3, 8), [0xffd890, 0xff6a5a, 0x7ad0ff, 0x8aff9a][i % 4], TREE.x + Math.sin(a) * r, F + y, TREE.z + Math.cos(a) * r, { sy: 1.6 })); }
    const string = new THREE.Mesh(bake(lamps), new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x3a3a3a })); group.add(string);
    return { group, light(k) { string.material.color.setScalar(0.2 + 1.1 * k); } };
}

// --- Enemies ---
export function bomber(i) {
    const c = [RED, 0x2f6fd0, 0x9a3ab0, 0x2f9a5a][i % 4], body = smooth(`bomber${i % 4}`, () => [p(ball(17, 26), c), p(ring(17.1, 1.2, 34), ICING, 0, 4, 0, front), p(ring(16.4, 1, 34), ICING, 0, -6, 0, front), ...Array.from({ length: 9 }, (_, k) => p(profile(starShape(3.6), 1), GOLD, Math.sin(k * TAU / 9) * 17.3, -1, Math.cos(k * TAU / 9) * 17.3, { ry: k * TAU / 9 })), p(cyl(5.4, 6, 6, 16), GOLD, 0, 18), p(cyl(1, 1, 8, 8), STEEL, 0, 23),
        ...[-1, 1].flatMap(s => [p(ball(4.6, 14), WHITE, s * 6.4, 5.4, 14.4), p(ball(2.3, 10), DARK, s * 6.2, 5, 18.4), p(cushion(8.6, 2.2, 3, 0.9), DARK, s * 6.6, 10.4, 15.6, { rz: s * 0.45 })]), p(cyl(3.2, 2.6, 9, 14), STEEL, 0, -7.4, 17, front)], { roughness: 0.12, metalness: 0.3 });
    const rotor = smooth('bomber.rotor', () => [0, 1, 2, 3].map(k => p(cushion(7, 0.6, 24, 0.3), k % 2 ? RED : ICING, Math.sin(k * TAU / 4) * 13, 0, Math.cos(k * TAU / 4) * 13, { ry: k * TAU / 4, rz: 0.25 }))); rotor.position.y = 27; rotor.userData.noHit = true;
    return { body, rotor };
}
export const shard = () => new THREE.Mesh(bake([p(ball(1, 12), GOLD), p(cyl(0.3, 0.3, 0.5, 8), STEEL, 0, 1.1)]), kitMaterial({ flatShading: false, roughness: 0.15, metalness: 0.4 }));
export const ember = () => smooth('ember', () => [p(ball(8, 14), 0xffa030, 0, 0, 0, { sy: 1.15 }), p(new THREE.ConeGeometry(6, 14, 10), 0xffc848, 0, 11), p(new THREE.ConeGeometry(3.4, 10, 8), 0xff7a24, 5, 7, 0, { rz: -0.5 }), p(new THREE.ConeGeometry(3.4, 10, 8), 0xff7a24, -5, 7, 0, { rz: 0.5 }), ...[-1, 1].flatMap(s => [p(ball(2.3, 10), WHITE, s * 3.2, 1.6, 6.8), p(ball(1.2, 8), DARK, s * 3, 1.4, 8.7)])], { emissive: 0xc84a10 });

// --- General Nut ---
export const GENERAL = Object.freeze({ tall: 290, mouth: [0, 196, 26], hip: 84, shoulder: [50, 166, 0], sabre: 96 });
export function general() {
    const group = new THREE.Group(), head = new THREE.Group(), jaw = new THREE.Group(), G = GENERAL;
    const coat = smooth('general.coat', () => [p(lathe([[0, 78], [40, 78], [43, 92], [34, 112], [38, 140], [42, 160], [30, 174], [12, 178], [0, 178]], 34), RED, 0, 0, 0, { sz: 0.78 }), p(cyl(35.4, 35.4, 9, 34), WHITE, 0, 110, 0, { sz: 0.78 }), p(cushion(13, 11, 4, 1.4), GOLD, 0, 110, 28),
        ...[0, 1, 2, 3].flatMap(i => [p(tube([[-19, 128 + i * 11, 26 - i * 0.2], [0, 124 + i * 11, 31], [19, 128 + i * 11, 26 - i * 0.2]], 1.7, 12, 6), GOLD), ...[-1, 1].map(s => p(ball(3.2, 10), GOLD, s * 19, 128 + i * 11, 27))]), p(tube([[-32, 164, 14], [-6, 134, 30], [28, 100, 24]], 3.4, 18, 8), BLUE), p(profile(starShape(7), 2, 0.6), GOLD, 22, 156, 26), p(cyl(8, 8, 3, 18), 0x9ad0f0, 23, 141, 28, front), p(cushion(66, 14, 50, 5), RED, 0, 82, 0)]);
    const boots = side => smooth(`general.leg${side}`, () => [p(cyl(12, 13, 46, 22), WHITE, 0, -22), p(lathe([[0, -84], [15, -84], [15, -46], [17, -42], [14, -40], [0, -40]], 26), DARK), p(cushion(30, 17, 46, 7), DARK, 0, -76, 11), p(cushion(33, 5, 50, 1.6), OAK, 0, -83, 11), p(cushion(2, 40, 26, 0.8), GOLD, side * 12, -20, 0)]);
    const legs = [1, -1].map(s => { const l = boots(s); l.position.set(s * 20, G.hip, 0); group.add(l); return l; });
    const skull = smooth('general.head', () => [p(cushion(56, 34, 46, 9), SKIN, 0, 40, 0), p(cushion(56, 30, 18, 6), SKIN, 0, 15, -14), p(cushion(9, 15, 12, 4), 0xe8a884, 0, 36, 27), ...[-1, 1].flatMap(s => [p(ball(7, 16), WHITE, s * 14, 44, 20), p(ball(3.6, 12), 0x2f6fb8, s * 13.6, 43, 25.4), p(ball(1.9, 8), DARK, s * 13.6, 43, 28.2), p(cushion(17, 5, 5, 2), DARK, s * 14, 54, 24, { rz: s * -0.32 }), p(cyl(7, 7, 2, 18), 0xe88a7a, s * 20, 32, 23, front), p(tube([[s * 2, 26, 26], [s * 14, 25, 27], [s * 24, 31, 24], [s * 29, 40, 20]], 3.4, 14, 8), WHITE), p(cushion(9, 26, 34, 4), WHITE, s * 29, 26, -8)]),
        p(cyl(31, 27, 50, 34), DARK, 0, 82, 0), p(cyl(32, 32, 7, 34), GOLD, 0, 62, 0), p(cyl(33, 33, 5, 34), RED, 0, 106, 0), p(cushion(46, 4, 22, 2), DARK, 0, 58, 25, { rx: 0.22 }), p(profile(starShape(13), 3, 1), GOLD, 0, 84, 31), p(lathe([[0, 0], [7, 4], [9, 16], [5, 30], [0, 36]], 16), WHITE, 0, 106, 20), ...[-1, 1].map(s => p(cushion(3, 32, 3, 1), GOLD, s * 28, 14, -20)), p(cushion(12, 46, 9, 3), OAK, 0, 0, -30, { rx: 0.18 })]);
    const mouth = smooth('general.mouth', () => [p(cushion(38, 30, 22, 5), 0x5a1016, 0, 10, 3), p(cushion(24, 7, 16, 3), 0xe0566a, 0, 0, 8), ...Array.from({ length: 5 }, (_, i) => p(cushion(7, 6, 4, 1.4), WHITE, -16 + i * 8, 23, 15))], { emissive: 0x3a0508 });
    jaw.add(smooth('general.jaw', () => [p(cushion(44, 13, 14, 4), SKIN, 0, -4, 12), ...Array.from({ length: 5 }, (_, i) => p(cushion(7, 6, 4, 1.4), WHITE, -16 + i * 8, 4, 16)), p(lathe([[0, -44], [6, -40], [18, -22], [23, -6], [18, -2], [0, -2]], 24), WHITE, 0, -6, 13, { sz: 0.5 }), p(cushion(8, 10, 40, 2), OAK, 0, -4, -16)]));
    jaw.position.set(0, 14, 10); head.add(skull, mouth, jaw); head.position.set(0, 180, 0); group.add(coat, head);
    const arms = [1, -1].map(s => { const a = new THREE.Group(); a.position.set(s * G.shoulder[0], G.shoulder[1], 0); a.add(smooth('general.arm', () => [p(ball(15, 18), GOLD, 0, 2, 0, { sy: 0.6 }), ...Array.from({ length: 10 }, (_, i) => p(cyl(1.3, 1.3, 13, 6), GOLD, Math.sin(i * TAU / 10) * 13, -8, Math.cos(i * TAU / 10) * 13)), p(new THREE.CapsuleGeometry(10, 50, 4, 16), RED, 0, -30), p(cyl(12, 12, 10, 20), WHITE, 0, -58), p(ball(11, 16), WHITE, 0, -70)])); group.add(a); return a; });
    const sabre = smooth('general.sabre', () => [p(tube([[0, 0, 0], [0, 0, 34], [0, 3, 66], [0, 12, 96]], 2, 16, 6), 0xdfe7ec, 0, 0, 0, { sx: 0.6, sy: 2.2 }), p(cyl(3.4, 3.4, 22, 12), DARK, 0, 0, -8, front), p(ring(9, 1.8, 18, Math.PI), GOLD, 0, 0, -7, { ry: Math.PI / 2, rz: -Math.PI / 2 }), p(cyl(9, 9, 3, 20), GOLD, 0, 0, 4, front)], { metalness: 0.5, roughness: 0.2 });
    return { group, head, jaw, mouth, arms, legs, sabre };
}
export const walnut = (gold = false) => smooth(gold ? 'walnut.gold' : 'walnut', () => { const c = gold ? GOLD : 0xb07a42, d = gold ? 0xffdf86 : 0x8a5a2c, up = gold ? -13 : 0; return [p(ball(9, 20), c, 0, up, 0, { sy: 1.12 }), p(ring(9.3, 1.2, 28), d, 0, up, 0, { sy: 1.12 }), ...Array.from({ length: 6 }, (_, i) => p(ring(8.9, 0.55, 22), d, 0, up, 0, { ry: 0.35 + i * 0.42, sy: 1.1 })), ...(gold ? [p(ring(2.4, 0.6, 14), RED, 0, -1, 0)] : [])]; }, gold ? { metalness: 0.5, roughness: 0.2, emissive: 0x3a2600 } : { roughness: 0.8 });

// --- The cat ---
export const CAT = Object.freeze({ tall: 118, long: 150, hip: 66, legs: [[22, 48], [-22, 48], [23, -46], [-23, -46]] });
export function cat() {
    const GREY = 0x6f7480, STRIPE = 0x3f434e, look = { roughness: 1 }, group = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), q = stream(15);
    const tufts = (n, r, x, y, z, c) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, u = 1 - 2 * (i + 0.5) / n, k = Math.sqrt(1 - u * u); return p(new THREE.ConeGeometry(2.4, 13, 4), c, x + Math.sin(a) * k * r[0], y + u * r[1], z + Math.cos(a) * k * r[2], { rx: Math.PI / 2 + q(-0.4, 0.4), ry: a, order: 'YXZ' }); });
    body.add(smooth('tom.body', () => [p(ball(1, 28), GREY, 0, 6, 34, { sx: 35, sy: 36, sz: 42 }), p(ball(1, 28), GREY, 0, 2, -4, { sx: 34, sy: 35, sz: 56 }), p(ball(1, 28), GREY, 0, 6, -44, { sx: 38, sy: 39, sz: 38 }), p(ball(1, 22), WHITE, 0, -5, 52, { sx: 24, sy: 28, sz: 29 }), p(ball(1, 20), WHITE, 0, -16, 0, { sx: 24, sy: 20, sz: 50 }), ...Array.from({ length: 6 }, (_, i) => p(ring(1, 0.07, 26, Math.PI), STRIPE, 0, 5, 40 - i * 21, { sx: 36.4, sy: 38, sz: 44 })), ...tufts(80, [36, 36, 74], 0, 3, -4, GREY), ...tufts(26, [22, 26, 20], 0, -6, 60, WHITE)], look));
    head.add(smooth('tom.head', () => [p(ball(1, 28), GREY, 0, 0, 0, { sx: 31, sy: 28, sz: 27 }), ...[-1, 1].flatMap(s => [p(ball(1, 16), WHITE, s * 8, -9, 21, { sx: 11, sy: 9, sz: 10 }), p(ball(1, 18), GREY, s * 17, -6, 11, { sx: 14, sy: 14, sz: 13 }), p(new THREE.ConeGeometry(12, 25, 4), GREY, s * 18, 28, -2, { rz: -s * 0.24, ry: 0.78 }), p(new THREE.ConeGeometry(7, 17, 4), 0xe8a0a4, s * 17.4, 27, 3, { rz: -s * 0.24, ry: 0.78 }), ...[0, 1, 2].map(i => p(tube([[s * 12, -9 + i * 3, 27], [s * 30, -8 + i * 6, 31], [s * 46, -12 + i * 9, 26]], 0.5, 8, 4), WHITE)), p(tube([[s * 5, 25, 14], [s * 6, 18, 24], [s * 5, 13, 26]], 2, 6, 5), STRIPE), p(tube([[s * 29, 2, 6], [s * 26, -3, 16], [s * 20, -4, 22]], 2, 6, 5), STRIPE)]), p(ball(3.6, 12), 0xe08088, 0, -3, 30, { sy: 0.7 }), p(ball(1, 14), WHITE, 0, -19, 15, { sx: 10, sy: 7, sz: 10 }), p(ring(21, 3.4, 30), RED, 0, -21, -3, { rx: Math.PI / 2 + 0.35 }), p(ball(6, 14), GOLD, 0, -30, 17), ...tufts(30, [31, 26, 26], 0, -2, -4, GREY)], look));
    const open = smooth('tom.open', () => [-1, 1].flatMap(s => [p(ball(7.6, 18), 0xe8c83a, s * 11.6, 4, 21), p(ball(1, 12), DARK, s * 12, 4, 27.4, { sx: 2.4, sy: 6, sz: 1.8 }), p(ball(1.3, 8), WHITE, s * 12 + 2, 7, 28.4)]), { roughness: 0.08, emissive: 0x2a2004 }), shut = smooth('tom.shut', () => [-1, 1].map(s => p(ring(6.4, 1.2, 14, Math.PI), STRIPE, s * 11.6, 3, 25.6, { rz: Math.PI, ry: s * 0.4 }))); open.userData.noHit = shut.userData.noHit = true; head.add(open, shut);
    head.position.set(0, 32, 82); body.add(head); body.position.y = CAT.hip; group.add(body);
    const legs = CAT.legs.map(([x, z], i) => { const l = smooth(i < 2 ? 'tom.fore' : 'tom.hind', () => [p(new THREE.CapsuleGeometry(i < 2 ? 11 : 13, 44, 4, 16), GREY, 0, -26, 0), p(cushion(23, 13, 30, 6), WHITE, 0, -59, 5), ...[-6, 0, 6].map(q2 => p(ball(4.4, 10), WHITE, q2, -60, 19)), p(ring(12.4, 1.6, 20), STRIPE, 0, -30, 0, front)], look); l.position.set(x, CAT.hip, z); group.add(l); return l; });
    const tail = []; let at = body; for (let i = 0; i < 8; i++) { const link = new THREE.Group(); link.position.set(0, i ? 0 : 20, i ? -16 : -76); link.add(smooth(`tom.tail${i}`, () => [p(new THREE.CapsuleGeometry(8 - i * 0.4, 15, 4, 12).rotateX(Math.PI / 2), i === 7 ? WHITE : i % 2 ? STRIPE : GREY, 0, 0, -8)], look)); at.add(link); at = link; tail.push(link); }
    return { group, body, head, eyes: { open, shut }, tail, legs };
}
export const yarn = () => smooth('yarn', () => [p(ball(14, 20), 0xd2334a, 0, -15), ...Array.from({ length: 16 }, (_, i) => p(ring(14.2, 1, 26), i % 3 ? 0xe04a60 : 0xb8243a, 0, -15, 0, { ry: i * 0.7, rx: i * 1.1 })), p(tube([[0, 0, 0], [1.6, -1, 0.6], [2, -2.4, 1]], 0.8, 5, 5), 0xd2334a)], { roughness: 1 });
