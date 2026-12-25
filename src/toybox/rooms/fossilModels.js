/**
 * What moves at the dig behind the shed. Models only, origins on the ground with +z ahead unless said otherwise; fossilPlay.js and
 * fossilSaur.js say what they do.
 *
 *   digger     Hela the excavator: { root, wheels, house, beacon, pose({ reach, y, curl, load }) }: `house` turns on her tracks; pose puts the hinge of
 *              the bucket `reach` ahead of her middle and y over the ground. curl 0: teeth down · 1: carrying · −1: tipped out. ARM: her measures
 *   lion(i)    an ant lion: { root, body, jaws: [left, right], eyes, legs }
 *   bone(k)    one of the three that are missing: 0 a plate off his back, 1 a rib, 2 a spike off his tail. Lying, its middle at the origin
 *   saur       the Gypsosaur, a skeleton: { root, body, neck, head, jaw, eyes, brows, tail: five joints one on the other, legs: four, sockets: three
 *              groups where the bones belong }; standing, his hips HIPS up
 *   slab(i)    one eighth of the plaster round him, looking along +z: { root, mesh, cracks: two sheets of cracks }
 *   shard      a piece of plaster that has come off
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, noise, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, TEAL = 0x1f9c98, DEEP = 0x157270, YELLOW = 0xf6b52a, CREAM = 0xfff3dc, DARK = 0x2a2e35, RUBBER = 0x2b2d31, STEEL = 0xaeb8c2, GLASS = 0xa8d8e6, BONE = 0xf4e8c8, SHADE = 0xd8c598, PLASTER = 0xefeae0, SOIL = 0x6d4a2c;
export const ARM = Object.freeze({ up: 37, ahead: 13, boom: 66, stick: 57, near: 46, far: 112 }), HIPS = 44;
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`fossil.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.6, metalness: 0.03, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);

// --- Hela ---------------------------------------------------------------------------------------------------------------------------------------
export function digger() {
    const root = new THREE.Group(), house = group(root, 0, 0, 0), TRACK = 60, R = 9.5;
    root.add(smooth('digger.base', () => [p(cushion(26, 9, 40, 3), DARK, 0, 12, 0), p(cyl(14, 15, 6, 28), STEEL, 0, 18.5, 0), ...[-1, 1].flatMap(s => {
        const links = []; const add = (y, z, a) => links.push(p(cushion(13.4, 2.6, 5.4, 0.8), links.length % 2 ? 0x1c1e21 : RUBBER, s * 20, y, z, { rx: a }));
        for (let k = 0; k < 9; k++) { const z = -20 + k * 5; add(20, z, 0); add(1.4, z, 0); } for (let k = 1; k < 7; k++) { const a = k / 7 * Math.PI; for (const e of [-1, 1]) add(10.7 + Math.cos(a) * R, e * (21 + Math.sin(a) * R), e * a); }
        return [p(cushion(9, 11, TRACK - 16, 4), DEEP, s * 20, 10.6, 0), p(cushion(2, 5, 30, 1), CREAM, s * 25, 11, 0), ...links];
    })]));
    const wheels = [-1, 1].flatMap(s => [-21, -7, 7, 21].map(z => { const big = Math.abs(z) > 20; return Object.assign(hung(root, smooth(big ? 'digger.idler' : 'digger.wheel', () => { const r = big ? 7.4 : 5.2; return [p(cyl(r, r, 11.4, 20), STEEL, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 5 }, (_, k) => p(cyl(1.1, 1.1, 12.2, 8), DARK, 0, Math.cos(k * TAU / 5) * r * 0.6, Math.sin(k * TAU / 5) * r * 0.6, { rz: Math.PI / 2 }))]; }), s * 20, big ? 10.6 : 7.4, z), { r: big ? 7.4 : 5.2 }); }));
    house.add(smooth('digger.house', () => [p(cushion(41, 8, 46, 3), DEEP, 0, 25, -5), p(cushion(38, 21, 25, 6, 1), TEAL, 0, 38, -17), p(cushion(17, 17, 24, 4), TEAL, -11.5, 36, 6), p(cushion(37, 6, 6, 2.6), CREAM, 0, 32, -29.4), ...[-8, -3, 2, 7].map(x => p(cushion(3, 8, 1.6, 0.7), DARK, x + 3, 42, -29.6)),
        // Her cab on the left, the arm on the right of it
        p(cushion(18, 31, 24, 4), GLASS, 11, 46, 4), p(cushion(20.4, 4.5, 27, 2.2, 0.8), CREAM, 11, 63, 3.6), p(cushion(20, 12, 26, 3), TEAL, 11, 34, 4), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cushion(2.4, 30, 2.4, 0.9), TEAL, 11 + a * 8.8, 48, 4 + b * 11.4))), p(cushion(8, 13, 7, 3), 0x3a2f3a, 11, 44, -2),
        ...[-1, 1].flatMap(s => [p(cyl(3.4, 3.4, 2, 18), 0xfff6d2, 11 + s * 5.4, 34, 17.4, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(3.6, 0.8, 8, 18), CREAM, 11 + s * 5.4, 34, 18)]), p(tube([[8, 28.4, 18.2], [11, 27.2, 18.8], [14, 28.4, 18.2]], 0.8, 8, 6), DARK),
        p(cyl(1.7, 1.7, 15, 10), STEEL, -13, 54, -20), p(cyl(2.3, 1.7, 4, 10), STEEL, -13, 62, -20), ...[-1, 1].map(s => p(cushion(4, 17, 15, 1.6), YELLOW, -4 + s * 5, 35, 14)), p(ball(5.2, 16), 0xffffff, 20.2, 36, 4, { sx: 0.12 }), ...Array.from({ length: 5 }, (_, k) => p(ball(2.7, 10), 0xff7a9a, 20.4, 36 + Math.cos(k * TAU / 5) * 3.8, 4 + Math.sin(k * TAU / 5) * 3.8, { sx: 0.2 })), p(ball(1.9, 10), YELLOW, 20.8, 36, 4, { sx: 0.3 })])); // a flower somebody has stuck on her door
    const beacon = hung(house, smooth('digger.beacon', () => [p(cyl(2.4, 2.6, 4.4, 14), 0xffb020), p(ball(2.4, 12), 0xffb020, 0, 2.2, 0, { sy: 0.6 })], { emissive: 0xff8a10, roughness: 0.3 }), 11, 67, 0); beacon.castShadow = false;
    const boom = group(house, -4, ARM.up, ARM.ahead), stick = group(boom, 0, 0, ARM.boom), bucket = group(stick, 0, 0, ARM.stick), L = ARM.boom, K = ARM.stick;
    boom.add(smooth('digger.boom', () => [p(profile([[-4, -5], [L * 0.5, 3], [L + 2, -4], [L + 4, 2], [L * 0.52, 14], [-5, 5]], 8, 1.4), YELLOW, 0, 0, 0, { ry: -Math.PI / 2 }), p(cyl(3.6, 3.6, 12, 16), DARK, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(3.2, 3.2, 12, 16), DARK, 0, 0, L, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(1.8, 1.8, 34, 10), STEEL, s * 5.6, 0, 20, { rx: Math.PI / 2 - 0.25 })), ...[-1, 1].map(s => p(cyl(2.8, 2.8, 16, 12), DEEP, s * 5.6, -3, 10, { rx: Math.PI / 2 - 0.25 }))]));
    stick.add(smooth('digger.stick', () => [p(profile([[-9, 1], [-7, 7], [6, 6], [K, 3], [K, -3], [4, -5]], 6.6, 1.2), YELLOW, 0, 0, 0, { ry: -Math.PI / 2 }), p(cyl(2.8, 2.8, 11, 14), DARK, 0, 0, K, { rz: Math.PI / 2 }), p(cyl(1.5, 1.5, 30, 10), STEEL, 0, 9, 26, { rx: Math.PI / 2 }), p(cyl(2.4, 2.4, 18, 12), DEEP, 0, 9, 14, { rx: Math.PI / 2 })]));
    bucket.add(smooth('digger.bucket', () => [p(profile([[3, 2], [9, -3], [11, -11], [7, -19], [-3, -23], [-14, -22], [-14, -20.4], [-4, -20.6], [4, -17], [7.4, -10.6], [6, -4], [1, 0]], 32, 0.6), STEEL, 0, 0, 0, { ry: -Math.PI / 2 }), ...[-1, 1].map(s => p(profile([[-3, 1], [3, 2], [9, -3], [11, -11], [7, -19], [-3, -23], [-14, -22]], 1.6, 0.5), YELLOW, s * 16.6, 0, 0, { ry: -Math.PI / 2 })), ...[-12, -4, 4, 12].map(x => p(new THREE.ConeGeometry(2.2, 8, 6), CREAM, x, -21.6, -17, { rx: -Math.PI / 2 })), p(cushion(14, 5, 6, 1.6), DARK, 0, 1, 1)], { metalness: 0.2, roughness: 0.42 }));
    const heap = hung(bucket, smooth('digger.heap', () => Array.from({ length: 9 }, (_, i) => p(ball(7.5, 8), [SOIL, 0x7d5836, 0x5c3d24][i % 3], ((i * 5) % 9 - 4) * 2.9, -9 - (i % 3) * 3.4, -6 - (i % 2) * 3 + 2, { sy: 0.8 }))), 0, 0, 0); const hold = group(bucket, 0, -11, -12);
    return { root, house, wheels, beacon, bucket, hold, body: house, pose({ reach, y, curl, load }) {
        const dz = reach - ARM.ahead, dy = y - ARM.up, d = Math.min(L + K - 1, Math.max(24, Math.hypot(dz, dy))), base = Math.atan2(dy, dz), a = Math.acos(Math.max(-1, Math.min(1, (L * L + d * d - K * K) / (2 * L * d)))), up = base + a, ez = Math.cos(up) * L, ey = Math.sin(up) * L, q = Math.atan2(Math.sin(base) * d - ey, Math.cos(base) * d - ez);
        boom.rotation.x = -up; stick.rotation.x = up - q; bucket.rotation.x = q + (curl > 0 ? 1.35 * curl : 1.1 * curl); heap.visible = load > 0.02; heap.scale.set(1, Math.max(0.1, load), 1);
    } };
}

// --- The three in their funnels ------------------------------------------------------------------------------------------------------------------
export function lion(i = 0) {
    const root = new THREE.Group(), body = group(root), hide = [0xa8794a, 0x96705a, 0xb58a50][i % 3], dim = [0x7d5632, 0x6e4e40, 0x8a6436][i % 3];
    body.add(smooth(`lion${i % 3}`, () => [...[0, 1, 2, 3].map(k => p(ball(17 - Math.abs(k - 1) * 2.4, 20), k % 2 ? dim : hide, 0, 15 - k * 0.6, -k * 9.5 - 2, { sy: 0.82, sx: 1.12, sz: 0.62 })), p(cushion(23, 13, 17, 5.6, 1), hide, 0, 17, 13), ...Array.from({ length: 22 }, (_, k) => { const a = -1.3 + (k % 11) / 10 * 2.6, z = -4 - Math.floor(k / 11) * 14; return p(new THREE.ConeGeometry(0.9, 8, 5), dim, Math.sin(a) * 18, 15 + Math.cos(a) * 13, z, { rz: -a }); }), ...[-1, 1].map(s => p(ball(3.4, 10), 0xe9a59a, s * 9, 13.6, 20, { sz: 0.4 }))]));
    const eyes = [-1, 1].map(s => { const e = group(body, s * 6.6, 24.5, 18); e.add(smooth('lion.eye', () => [p(ball(5, 16), 0xfffdf4), p(ball(2.5, 12), 0x1c1a20, 0, 0, 3.4, { sz: 0.6 }), p(ball(0.8, 8), 0xffffff, 0.9, 1.2, 4.8)])); hung(e, smooth('lion.lid', () => [p(cushion(11, 4, 9, 1.8), 0x7d5632)]), 0, 4, 1).rotation.z = s * -0.32; return e; });
    const jaws = [1, -1].map(s => { const g = group(body, s * 7, 12, 21); g.add(smooth(`lion.jaw${s}`, () => [p(tube([[0, 0, 0], [s * 8, 0.6, 9], [s * 6.4, 1, 21], [s * -3, 1.4, 28]], 2.4, 16, 8), 0x4a2c1c), ...[10, 17].map((z, k) => p(new THREE.ConeGeometry(1.4, 6, 6), 0x4a2c1c, s * (4.8 - k), 0.8, z, { rz: s * Math.PI / 2 })), p(ball(3.4, 10), 0x4a2c1c)])); return g; });
    const legs = [-1, 1].flatMap(s => [8, -3, -14].map(z => { const g = group(body, s * 13, 12, z); g.add(smooth(`lion.leg${s}`, () => [p(tube([[0, 0, 0], [s * 8, 4, 0], [s * 15, -11, 1]], 1.7, 8, 6), 0x7d5632)])); return g; }));
    return { root, body, jaws, eyes, legs };
}

// --- He ---------------------------------------------------------------------------------------------------------------------------------------------------
const PLATE = [[-11, -9], [-13, 2], [-6, 14], [0, 20], [6, 14], [13, 2], [11, -9]], RIB = [[0, 0, 0], [13, -3, 0], [21, -14, 1], [19, -28, 2], [11, -36, 3]];
const BITS = [k => [p(profile(PLATE, 4.4, 1.3), k, 0, 0, 0), p(profile(PLATE.map(([x, y]) => [x * 0.6, y * 0.6]), 6.6, 0.6), SHADE, 0, 0, 0)], k => [p(tube(RIB, 2.9, 20, 8), k), p(ball(3.8, 10), k), p(ball(3.3, 10), k, 11, -36, 3)], k => [p(new THREE.ConeGeometry(4.6, 31, 14), k, 0, 12, 0), p(cyl(5.2, 5.6, 4, 14), SHADE, 0, -3, 0)]];
const LAID = [[0, 0, 0], [-14, 17, 0], [0, -11, 0]];
/** On the ground they lie flat; on him (`own`: its middle where it is fixed) as they have grown. */
export function bone(k, own = false) { const g = new THREE.Group(), m = smooth(`bone${k}`, () => BITS[k](0xfff2c8), { emissive: 0x3a2a08, roughness: 0.45 }); if (!own) m.position.set(...LAID[k]); g.add(m); return g; }

export function saur() {
    const root = new THREE.Group(), body = group(root, 0, HIPS, 0), look = { roughness: 0.55 };
    body.add(smooth('saur.body', () => [p(tube([[0, 4, -34], [0, 13, -16], [0, 15, 6], [0, 9, 28], [0, 6, 40]], 5.2, 26, 10), BONE), ...Array.from({ length: 9 }, (_, k) => { const z = -30 + k * 8; return p(cushion(9, 9, 5, 2), SHADE, 0, 5 + 11 * Math.sin((k + 0.6) / 9 * Math.PI) * 0.9, z); }),
        ...[-20, -10, 0, 10, 20].flatMap((z, k) => [1, -1].filter(s => !(s > 0 && k === 2)).map(s => { const q = 1 - Math.abs(k - 2) * 0.13; return p(tube(RIB.map(([x, y, w]) => [s * x * q, 11 + y * q, z + w]), 2.6, 18, 7), BONE); })), p(cushion(9, 5, 44, 2.4), BONE, 0, -25, 3), p(cushion(27, 12, 13, 5), BONE, 0, 4, -30), p(cushion(23, 10, 11, 4.4), BONE, 0, 1, 30),
        // Two rows of plates along his back: the biggest is missing
        ...[-28, -16, 8, 20, 31].map((z, k) => p(profile(PLATE.map(([x, y]) => [x * [0.66, 0.86, 0.95, 0.8, 0.6][k], y * [0.66, 0.86, 0.95, 0.8, 0.6][k]]), 3.6, 1), 0xf0b878, k % 2 ? 4 : -4, 19 + [2, 6, 7, 3, -1][k], z, { ry: Math.PI / 2, rx: 0, rz: 0 }))], look));
    const sockets = []; const socket = (parent, x, y, z, r = {}) => { const g = group(parent, x, y, z); g.rotation.set(r.rx ?? 0, r.ry ?? 0, r.rz ?? 0); sockets.push(g); return g; };
    socket(body, 0, 27, -4, { ry: Math.PI / 2 }); socket(body, 2, 11, 0);
    const neck = group(body, 0, 6, 38); neck.add(smooth('saur.neck', () => [p(tube([[0, 0, 0], [0, 7, 12], [0, 17, 21]], 4.6, 14, 9), BONE), ...[4, 11, 17].map((z, k) => p(cushion(11, 5, 4.6, 1.8), SHADE, 0, 3 + k * 5.4, z, { rx: -0.6 }))], look));
    const head = group(neck, 0, 19, 24); head.add(smooth('saur.head', () => [p(cushion(27, 22, 26, 9, 1), BONE, 0, 5, 5), p(cushion(18, 12, 22, 5.4), BONE, 0, -1, 24), ...[-1, 1].flatMap(s => [p(ball(1.8, 8), 0x5a4630, s * 4.6, 3, 34.4), p(ball(8.6, 16), 0x3a2c22, s * 8.2, 8, 14.6, { sz: 0.45 }), p(ball(3.8, 10), 0xf2b0a0, s * 11.6, -1, 16.4, { sz: 0.4 })]), ...[-3, 3].map(x => p(cushion(3.6, 4, 2, 0.8), 0xffffff, x, -7, 33.6)), p(cushion(12, 5, 9, 2), PLASTER, 5, 16, 2, { rz: -0.2 })], look)); // plaster in his hair, so to speak
    const eyes = [-1, 1].map(s => { const e = group(head, s * 8.2, 8, 17.6); e.add(smooth('saur.eye', () => [p(ball(6.4, 18), 0xfffef6, 0, 0, 0, { sz: 0.6 }), p(ball(3.5, 14), 0x2f7a4a, 0, 0, 2.6, { sz: 0.6 }), p(ball(2, 10), 0x121014, 0, 0, 4.2, { sz: 0.5 }), p(ball(0.9, 8), 0xffffff, 1.2, 1.5, 5.2)], { emissive: 0x181818, roughness: 0.3 })); return e; });
    const brows = [-1, 1].map(s => hung(head, smooth('saur.brow', () => [p(cushion(14, 4, 5, 1.8), SHADE)], look), s * 8.4, 17, 18));
    const jaw = group(head, 0, -6, 8); jaw.add(smooth('saur.jaw', () => [p(cushion(17, 5, 26, 2.4), BONE, 0, -3, 12), p(cushion(11, 2, 18, 1), 0xe88a94, 0, 0.4, 12), ...[-5, 0, 5].map(x => p(cushion(3, 3.4, 2, 0.8), 0xffffff, x, 1, 23.6))], look));
    const tail = []; let at = body; for (let k = 0; k < 5; k++) { const g = group(at, 0, k ? 0 : 4, k ? -23 : -36), q = 1 - k * 0.13; g.add(smooth(`saur.tail${k}`, () => [p(tube([[0, 0, 0], [0, 0.6, -12], [0, 0, -24]], 5 * q, 10, 9), BONE), ...[-6, -17].map(z => p(cushion(12 * q, 11 * q, 5, 2), SHADE, 0, 0, z)), ...(k === 4 ? [p(ball(6, 14), BONE, 0, 0, -25), ...[[1, 0], [-1, 0], [-1, 1]].map(([s, b]) => p(new THREE.ConeGeometry(3.7, 25, 12), 0xf0b878, s * 11, 6, -13 - b * 10, { rz: s * -1.0 }))] : k < 3 ? [p(profile(PLATE.map(([x, y]) => [x * 0.5 * q, y * 0.5 * q]), 3, 0.8), 0xf0b878, 0, 11 * q, -12, { ry: Math.PI / 2 })] : [])], look)); tail.push(g); at = g; }
    socket(tail[4], 6, 3, -23, { rz: -1 });
    const legs = [[-13, -29, 1.12], [13, -29, 1.12], [-12, 29, 0.98], [12, 29, 0.98]].map(([x, z, q], i) => { const g = group(body, x, 0, z), l = HIPS; g.add(smooth(`saur.leg${i > 1 ? 1 : 0}`, () => [p(ball(6.4 * q, 12), BONE), p(tube([[0, 0, 0], [0, -l * 0.3, i > 1 ? -5 : 6], [0, -l * 0.52, i > 1 ? -3 : 3]], 4.3 * q, 10, 9), BONE), p(ball(5 * q, 12), SHADE, 0, -l * 0.52, i > 1 ? -3 : 3), p(tube([[0, -l * 0.52, i > 1 ? -3 : 3], [0, -l + 6, 0]], 3.7 * q, 8, 8), BONE), p(cushion(14, 7, 17, 3), BONE, 0, -l + 3.4, 3), ...[-4.4, 0, 4.4].map(s => p(ball(2.7, 8), SHADE, s, -l + 2.6, 11.4))], look)); return g; });
    return { root, body, neck, head, jaw, eyes, brows, tail, legs, sockets };
}

// --- His plaster ------------------------------------------------------------------------------------------------------------------------------------------
const OUT = 80, SHAPE = [[80, -8], [82, 6], [80, 24], [74, 44], [60, 63], [38, 75], [14, 80], [1, 81]], bump = (x, y, z) => 1 + 0.07 * (noise(x / 22 + 40, z / 22 + y / 30 + 40) - 0.5) + 0.05 * (noise(x / 8 + 90, z / 8 + y / 9 + 90) - 0.5);
/** A piece of the dome round him, `by` how much it stands out; `turn`: which eighth, so that the bumps run on from one to the next. */
function dome(turn, by = 0, wide = TAU / 8) {
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(SHAPE.map(([r, y]) => new THREE.Vector2(r + by, y + (y > 40 ? by : 0)))).getPoints(18), 10, -wide / 2, wide), P = g.attributes.position, c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = bump(x * c + z * s, y, z * c - x * s); P.setXYZ(i, x * k, y * (0.5 + 0.5 * k), z * k); } g.computeVertexNormals(); return g;
}
export function slab(i, turn) {
    const root = new THREE.Group(), mesh = smooth(`slab${i}`, () => [p(dome(turn), PLASTER), p(dome(turn, -7), 0xcfc8ba)], { roughness: 0.95 });
    const crack = n => smooth(`crack${i}.${n}`, () => { const out = [], at = (a, k) => { const q = new THREE.SplineCurve(SHAPE.map(([r, y]) => new THREE.Vector2(r, y))).getPoint(k), x = Math.sin(a) * q.x, z = Math.cos(a) * q.x, c = Math.cos(turn), s = Math.sin(turn), b = bump(x * c + z * s, q.y, z * c - x * s); return [x * b * 1.008, q.y * (0.5 + 0.5 * b) + 0.4, z * b * 1.008]; }; for (let j = 0; j < 3; j++) { let a = (j - 1) * 0.14 + n * 0.09 - 0.05, k = 0.42; const pts = [at(a, k)]; for (let q = 0; q < 6; q++) { a = Math.max(-0.37, Math.min(0.37, a + Math.sin(i * 7 + j * 3 + q * 5 + n * 11) * 0.12)); k += (j === 1 ? -0.06 : 0.07) * (n ? 1 : 0.8); pts.push(at(a, Math.max(0.05, Math.min(0.95, k)))); } out.push(p(tube(pts, 0.9 + n * 0.5, 18, 5), 0x6a6054)); } return out; }, { roughness: 1 });
    root.add(mesh); const cracks = [0, 1].map(n => { const m = crack(n); m.visible = false; root.add(m); return m; }); return { root, mesh, cracks };
}
export const shard = (k = 0) => smooth(`shard${k % 3}`, () => [p(cushion([26, 19, 13][k % 3], 8, [18, 22, 12][k % 3], 3), PLASTER), p(cushion([20, 13, 9][k % 3], 8.6, [12, 16, 8][k % 3], 2), 0xcfc8ba, 2, -0.6, 1)], { roughness: 0.95 });
export const LUMP = OUT;
