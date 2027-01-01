/**
 * What the moving pieces of the planetarium look like: lists of parts for core/skins.js, in the places of planetariumModels.js, which has what each is hit
 * by. Every function returns the parts of one mesh, about its origin with +z ahead.
 *
 *   arm(y, low, reach, r)   an arm of the orrery at the height y, out to `reach`, down to the top of a planet of radius r at `low`
 *   rays(r)                 the gilded rays of the Sun, straight and waving by turns
 *   rock(r, size, iron), core, ice, icicle     meteors, the comet under her ice, the ice, a splinter of it
 *   star(R, r, d), link(l), thrown(o)          a cut star; a rod of light; a planet thrown
 *   stand, barrel, face (NOVA), lids, shutter(r), sheet   Professor Nova, and the sheet over him
 * Colours are as they are named. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { CHROME, CLOTH, LAMP, MATT, METAL, P, PLAIN, PLASTIC, ROCK, glowing, smooth as blend } from '../../core/skins.js';
import { block, noise } from '../../world/roomKit.js';
import { p } from '../models.js';
import { raw } from './lookKit.js';
import { ball, both, cone, cushion, cyl, fine, hoop, lathe, n, rich, ringOf, rod } from './planetariumShapes.js';

const TAU = Math.PI * 2, BRASS = 0xb98a42, GOLD = 0xdcb460, OLD = 0x7c5a2c, STEEL = 0x8e98a4, DARK = 0x20232c, NAVY = 0x24345e, NAVY2 = 0x1a274a, CREAM = 0xdcd2ba, RED = 0xa8342a, WHITE = 0xe9e5da, LENS = 0x9fd8f2, ROSE = 0xd99a84;
const STONE = [...ROCK.slice(0, 4), 0.6, 0], FELT = [0.03, 0.95, 0, 4, 0.15, 0], front = { rx: Math.PI / 2 }, GILT = [0.55, 0.3, 0, 1, 0.25, 0], FINISH = new Map([[BRASS, GILT], [GOLD, GILT], [OLD, GILT], [STEEL, CHROME], [DARK, MATT], [LENS, glowing(LAMP, 0.55)]]);
/** Parts as the look kit takes them, each finished by its colour unless it names a finish of its own (`t.finish`). A colour may be a function of the place. */
function done(usual, ...parts) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    return parts.flat(Infinity).filter(Boolean).map(({ geo, color, t }) => { geo.applyMatrix4(m.compose(new THREE.Vector3(t.x ?? 0, t.y ?? 0, t.z ?? 0), q.setFromEuler(e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, t.order ?? 'XYZ')), new THREE.Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1))); return P(geo, typeof color === 'number' ? raw(color) : color, t.finish ?? FINISH.get(color) ?? usual); });
}
const own = c => (typeof c === 'number' ? raw(c) : c), mixed = (a, b, k) => own(a).lerp(own(b), Math.max(0, Math.min(1, k)));
/** A ball pushed in and out by at(x, y, z on a ball of radius 1) → how far from its middle; round all over, without a seam. */
function lump(r, w, at) {
    const g = new THREE.SphereGeometry(r, w, Math.round(w * 0.72)), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i) / r, q.getY(i) / r, q.getZ(i) / r], k = at(x, y, z); q.setXYZ(i, x * r * k, y * r * k, z * r * k); } g.computeVertexNormals();
    const N = g.attributes.normal, v = new THREE.Vector3(), u = new THREE.Vector3(), row = w + 1, rows = q.count / row; for (let j = 0; j < rows; j++) { const a = j * row, b = a + w; v.fromBufferAttribute(N, a).add(u.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}
const rough = (x, y, z, f, s = 0) => (noise(x * f + 9 + s, y * f + z * f * 0.6 + 9) + noise(y * f + 21, z * f - x * f * 0.6 + 21 + s)) / 2;

// --- The orrery ---
export const arm = (y, low, reach, r) => done(PLASTIC,
    p(lathe([[10, -5], [17, -5], [18, -3], [18, 3], [17, 5], [10, 5]], 36), BRASS, 0, y), rich && ringOf(6, a => p(cyl(1.3, 1.3, 11, 8), OLD, Math.sin(a) * 14, y, Math.cos(a) * 14)), p(hoop(18.2, 0.8, 5, 36), GOLD, 0, y, 0, front),
    p(cyl(1.5, 2.6, reach - 14, 12), BRASS, 0, y, reach / 2 + 6, front), rich && reach > 150 && [p(rod([[0, y, 20], [0, y - 9, reach * 0.3], [0, y - 9, reach * 0.66], [0, y, reach - 12]], 0.8, 14, 5), OLD), [0.3, 0.48, 0.66].map(k => p(cyl(0.8, 0.8, 9, 6), OLD, 0, y - 4.5, reach * k))], [0.34, 0.68].map(k => p(lathe([[2, -2], [3.6, -1], [3.6, 1], [2, 2]], 16), GOLD, 0, y, reach * k, front)),
    // The joint at its end, the rod, a turnbuckle, the cap the planet hangs by
    p(ball(4.4, 16), BRASS, 0, y, reach), p(hoop(4.6, 0.8, 5, 18), GOLD, 0, y, reach, { ry: Math.PI / 2 }), p(cyl(1.1, 1.1, y - low, 8), STEEL, 0, (y + low) / 2, reach), p(lathe([[1, -6], [2.4, -5], [1.8, 0], [2.4, 5], [1, 6]], 12), BRASS, 0, (y + low) / 2 + 8, reach), p(lathe([[r * 0.34 + 2, -r * 0.06], [r * 0.3 + 1.6, 1.6], [3, 4], [2.4, 8], [1, 10]], 24), BRASS, 0, low, reach), rich && p(hoop(r * 0.34 + 2, 0.7, 5, 26), GOLD, 0, low - r * 0.05, reach, front),
    // The counterweight
    p(cyl(1.8, 1.8, 56, 10), BRASS, 0, y, -32, front), p(lathe([[0, -8 - r * 0.1], [5 + r * 0.08, -7 - r * 0.1], [7 + r * 0.14, 0], [5 + r * 0.08, 7 + r * 0.1], [0, 8 + r * 0.1]], 24), DARK, 0, y, -60, { ...front, finish: METAL }), p(hoop(7 + r * 0.14, 0.9, 5, 26), GOLD, 0, y, -60), p(ball(2.6, 10), GOLD, 0, y, -70 - r * 0.1));
export const rays = r => {
    const long = (k, wave) => { const w = 9, steps = wave ? 10 : 1, L = wave ? 42 : 27, left = [], right = []; for (let i = 0; i <= steps; i++) { const t = i / steps, s = wave ? 5 * Math.sin(t * 7) * t : 0, half = w * (1 - t) ** (wave ? 0.8 : 1); left.push([s - half, t * L]); right.push([s + half, t * L]); } return profile([...right, ...left.slice(0, -1).reverse()], 1.4, 1.2); };
    return done(GILT, p(hoop(r + 1, 2.6, 8, 64), BRASS), p(hoop(r + 4, 1, 6, 64), GOLD), ringOf(24, (a, i) => { const wave = i % 2 === 0; return p(long(i, wave), wave ? 0xe2a63c : 0xc8742a, Math.cos(a) * (r + 2), Math.sin(a) * (r + 2), 0, { rz: a - Math.PI / 2, sx: wave ? 0.92 : 0.66 }); }));
};

// --- Meteors, the comet ---
export function rock(r, size, iron) {
    const k = 5 + size * 3, dents = Array.from({ length: k }, (_, i) => { const y = 1 - 2 * (i + 0.5) / k, a = i * 2.4, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.2 + 0.13 * (i % 3)]; });
    /** How deep in a crater, 0 … 1; how high on its rim. */
    const dent = (x, y, z) => { let deep = 0, rim = 0; for (const [a, b, c, w] of dents) { const t = Math.acos(Math.min(1, x * a + y * b + z * c)) / w; if (t < 1) deep = Math.max(deep, 1 - t * t); rim = Math.max(rim, Math.exp(-(((t - 1.05) / 0.2) ** 2))); } return [deep, rim]; };
    const shape = lump(r, n(iron ? 30 : 26 + size * 9), (x, y, z) => { const [deep, rim] = dent(x, y, z); return (0.87 + 0.2 * rough(x, y, z, 2.1, size * 7) + 0.05 * rough(x, y, z, 7)) * (iron ? 1 - 0.13 * deep + 0.02 * rim : 1 - 0.15 * deep + 0.055 * rim); });
    return done(iron ? [0.5, 0.34, 0, 4, 0.5, 0] : STONE, p(shape, blend(([x, y, z]) => { const l = Math.hypot(x, y, z), [deep, rim] = dent(x / l, y / l, z / l), m = rough(x / r, y / r, z / r, 3.4, 3); return iron ? mixed(mixed(0x5d6672, 0x8f9aa8, m * 0.7 + rim * 0.6), 0x8a4a2a, deep * 0.5 + (m - 0.62) * 2) : mixed(mixed(0x8d8173, 0xc9bcaa, m + rim * 0.5), 0x574c44, deep * 0.8); })),
        // Plaster: the net it was cast on shows where a piece is gone
        !iron && fine && size > 0 && ringOf(5, (a, i) => p(rod([[Math.cos(a) * r * 0.9, r * 0.3, Math.sin(a) * r * 0.9], [Math.cos(a) * r * 1.06, r * 0.36, Math.sin(a) * r * 1.06], [Math.cos(a + 0.2) * r * 1.08, r * 0.42, Math.sin(a + 0.2) * r * 1.08]], r * 0.013 + 0.2, 5, 4), 0x6a6f78, 0, 0, 0, { rz: i, finish: METAL })));
}
export const core = () => done(STONE,
    p(lump(23, n(40), (x, y, z) => 0.9 + 0.2 * rough(x, y, z, 2.2, 5) + 0.06 * rough(x, y, z, 8) - 0.1 * Math.max(0, z - 0.72)), blend(([x, y, z]) => mixed(mixed(0x4e403c, 0x80695e, rough(x / 23, y / 23, z / 23, 3, 2) * 1.3), 0xb8dcec, (rough(x / 23, y / 23, z / 23, 4, 9) - 0.62) * 6))),
    both(s => [p(ball(6.4, 20), WHITE, s * 8, 6, 17.6, { finish: PLASTIC }), p(ball(3.6, 16), 0x3a8ec0, s * 7.7, 6, 21.4, { sz: 0.8, finish: PLASTIC }), p(ball(2.1, 12), 0x0c1018, s * 7.6, 6, 23.2, { sz: 0.8, finish: PLASTIC }), p(ball(0.9, 7), 0xffffff, s * 7.6 + 1, 7.2, 24.6, { finish: LAMP }), p(hoop(6.4, 1.4, 6, 20, Math.PI), 0x5a4a44, s * 8, 6.6, 18.6), p(rod([[s * 2.4, 12, 21], [s * 8, 16.4, 20], [s * 15, 17.4, 14]], 1.9, 10, 6), 0xdff2fa, 0, 0, 0, { finish: MATT })]),
    p(rod([[-8, -7.4, 20], [-3, -9.4, 21.6], [3, -9, 21.6], [8, -6, 20]], 1.1, 12, 6), 0x1e1614, 0, 0, 0, { finish: PLAIN }), rich && [-4, 0, 4].map(x => p(cone(1.3, 4, 6), 0xcdf0ff, x, -11 + Math.abs(x) * 0.1, 21.6, { rx: Math.PI, finish: glowing(CHROME, 0.3) })));
const shard = (r, l) => { const g = new THREE.CylinderGeometry(r * 0.66, r, l * 0.66, 6, 1).translate(0, l * 0.33, 0), q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > l * 0.6) q.setY(i, l * 0.66 + q.getX(i) * 0.5); return g.toNonIndexed(); };
const sharp = g => { g.computeVertexNormals(); return g; };
export const ice = () => done([0.75, 0.08, 0.16, 1, 0, 0],
    p(sharp(new THREE.IcosahedronGeometry(37, rich ? 2 : 1)), blend(([x, y, z]) => mixed(0x6fb6dc, 0xd4f2ff, rough(x / 37, y / 37, z / 37, 3)))),
    Array.from({ length: 16 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 16, a = i * 2.4, q = Math.sqrt(1 - y * y), t = { rz: -Math.PI / 2 + Math.asin(y), ry: -a, order: 'YZX' }, at = (k, da = 0, dy = 0) => [Math.cos(a + da) * q * k, y * k + dy, Math.sin(a + da) * q * k]; return [p(sharp(shard(5.6, 20 + i % 3 * 4)), 0xe2f8ff, ...at(29), { ...t, finish: [0.85, 0.06, 0.34, 1, 0, 0] }), rich && p(sharp(shard(3.4, 15)), 0xa8defa, ...at(30, 0.22, 3), { ...t, rz: t.rz + 0.35 }), fine && p(sharp(shard(2.4, 12)), 0xc4ecff, ...at(31, -0.2, -3), { ...t, rz: t.rz - 0.3 })]; }));
export const icicle = () => done([0.8, 0.06, 0.3, 1, 0, 0], p(sharp(shard(0.5, 1.7)), 0xe0f7ff, 0, -0.5), p(sharp(shard(0.3, 1)), 0xa8defa, 0.3, -0.5, 0.1, { rz: -0.5 }), p(sharp(shard(0.3, 0.9)), 0xa8defa, -0.25, -0.5, -0.1, { rz: 0.5 }), p(new THREE.ConeGeometry(0.5, 0.9, 6), 0x8fd0f4, 0, -0.9, 0, { rx: Math.PI }));

// --- The Great Bear; what is thrown ---
/** Five points, each with an edge down its middle. */
export function star(R, r, d) {
    const pos = [], tip = (i, s) => { const a = i / 10 * TAU + Math.PI / 2, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k, 0, s]; }; for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = tip(i).slice(0, 3), b = tip(i + 1).slice(0, 3), c = [0, 0, s * d]; pos.push(...(s > 0 ? [a, b, c] : [b, a, c]).flat()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    return done(glowing(CHROME, 0.62), p(g, ([x, y], [nx, ny]) => mixed(0xd89a30, 0xfff0b4, 0.5 + 0.55 * Math.sign(nx * y - ny * x) * 0.6 + 0.2)), p(ball(r * 0.62, 18), 0xffffff, 0, 0, 0, { finish: LAMP }), rich && ringOf(5, a => p(ball(R * 0.07, 8), 0xffffff, Math.cos(a + Math.PI / 2) * R, Math.sin(a + Math.PI / 2) * R, 0, { finish: LAMP })));
}
export const link = l => done(glowing(LAMP, 0.9), p(cyl(0.9, 0.9, l, 7), 0xd8eaff), rich && Array.from({ length: Math.floor(l / 9) }, (_, i) => p(ball(1.7, 8), 0x8fbcff, 0, -l / 2 + 4.5 + i * 9)));
export const thrown = o => done([0.2, 0.55, 0.08, 4, 0.3, 0], p(ball(1, 26), blend(([, y]) => mixed(o.color, 0xffffff, 0.16 + 0.2 * Math.sin(y * 9)))), p(hoop(0.97, 0.06, 5, 26), BRASS, 0, 0, 0, front), p(cyl(0.16, 0.24, 0.3, 10), BRASS, 0, 1.06), p(rod([[0, 1.1, 0], [0.1, 1.5, 0], [-0.1, 1.8, 0.1]], 0.05, 5, 4), STEEL), o.ring && [1.35, 1.55, 1.75].map((q, i) => p(hoop(q, 0.09, 4, 32), [0xa88a58, 0xe0c890, 0xc2a468][i], 0, 0, 0, { rx: 1.3, sz: 0.4 })));

// --- Professor Nova: a projector of stars, forty years in service ---
/** A lens in a ball of radius r, looking out at the height y (−1 … 1) and the angle a: a ring of brass, glass with light behind it. */
const lens = (r, y, a, z = 0, big = 1) => { const q = Math.sqrt(1 - y * y), t = { rx: Math.acos(y), ry: a, order: 'YXZ' }, at = k => [Math.sin(a) * q * k, y * k, Math.cos(a) * q * k + z]; return [p(cyl(3.6 * big, 4.8 * big, 4, 14), BRASS, ...at(r + 0.6), t), p(ball(2.9 * big, 12), LENS, ...at(r + 2.2), t), fine && p(hoop(3.5 * big, 0.6, 5, 16), GOLD, ...at(r + 2.6), { ...t, rx: t.rx - Math.PI / 2 })]; };
const lenses = (r, z, keep = () => true) => Array.from({ length: 34 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 34, a = i * 2.4; return keep(Math.cos(a) * Math.sqrt(1 - y * y), y) ? lens(r, y, a, z, i % 4 ? 1 : 1.25) : null; });
const enamel = (a, b) => blend(([x, y, z]) => mixed(a, b, 0.5 + (rough(x / 40, y / 40, z / 40, 2.4) - 0.5) * 1.6));
export const stand = ({ y: Y }) => done(PLASTIC,
    // What lifts him, the plinth, a ring of brass with the hours on it
    p(lathe([[58, -70], [58, 0]], 48), STEEL), [-14, -34, -54].map(y => p(hoop(58, 2, 7, 52), BRASS, 0, y, 0, front)), p(lathe([[0, 0], [82, 0], [83, 3], [80, 7], [77, 8], [76, 13], [70, 15], [0, 15.4]], 56), DARK), p(lathe([[71, 15], [71, 16.6], [58, 17], [58, 15]], 56), BRASS), p(lathe([[57, 15], [57, 16], [0, 16.4]], 48), NAVY2), ringOf(fine ? 24 : 12, (a, i) => p(block(i % 6 ? 1 : 2.4, 0.8, i % 6 ? 5 : 9), DARK, Math.sin(a) * 64, 17.2, Math.cos(a) * 64, { ry: a, finish: PLAIN })), rich && ringOf(12, a => p(ball(1.8, 8), GOLD, Math.sin(a) * 78.6, 10, Math.cos(a) * 78.6)),
    both(s => [
        both(q => [p(rod([[s * 62, 16, q * 34], [s * 52, 80, q * 16], [s * 38, Y, 0]], 6, 16, 12), enamel(NAVY, 0x2d4274)), p(lathe([[9, 0], [12, 0], [12, 3], [8, 6], [7, 10]], 20), BRASS, s * 62, 16, q * 34), rich && [0.28, 0.72].map(k => p(hoop(6.6, 1, 6, 18), GOLD, s * (62 - 20 * k + 4 * k * (1 - k)), 16 + 128 * k, q * 34 * (1 - k), { rx: Math.PI / 2 - q * 0.24, ry: s * 0.14 }))]),
        p(cushion(7, 9, 50, 3), BRASS, s * 53, 78, 0), rich && p(rod([[s * 57, 46, -22], [s * 54, 62, 0], [s * 57, 46, 22]], 1.6, 12), STEEL),
        // The bearing with its circle of degrees, and the wheel he is set by
        p(lathe([[0, -7], [17, -7], [18, -5], [18, 5], [17, 7], [0, 7]], 32), BRASS, s * 38, Y, 0, { rz: Math.PI / 2 }), p(hoop(23, 1.6, 6, 40), BRASS, s * 40, Y, 0, { ry: Math.PI / 2 }), ringOf(fine ? 24 : 8, a => p(block(1, 4, 0.9), DARK, s * 41.4, Y + Math.cos(a) * 21, Math.sin(a) * 21, { rx: a })), ringOf(6, a => p(ball(1.6, 8), STEEL, s * 45.4, Y + Math.cos(a) * 13, Math.sin(a) * 13)), p(hoop(8.4, 1.5, 6, 24), RED, s * 51, Y, 0, { ry: Math.PI / 2 }), ringOf(3, a => p(cyl(0.9, 0.9, 16, 6), STEEL, s * 51, Y, 0, { rx: a / 2 })), p(ball(3, 12), GOLD, s * 52, Y, 0),
        p(rod([[s * 12, 30, -10], [s * 30, 22, -26], [s * 48, 40, -28], [s * 50, 82, -15], [s * 40, 128, -8]], 1.5, 26), s > 0 ? RED : 0x1c1e24, 0, 0, 0, { finish: PLASTIC })]),
    p(lathe([[14, 16], [13, 20], [10, 24], [9, 60], [11, 64], [11, 72], [0, 74]], 26), DARK), p(lathe([[11, 30], [12.6, 31], [12.6, 35], [11, 36]], 24), BRASS), p(lathe([[9.6, 54], [11, 55], [11, 58], [9.6, 59]], 24), BRASS),
    // The box of switches
    p(cushion(34, 24, 22, 4), CREAM, 0, 30, 58), p(block(28, 18, 1.4), DARK, 0, 30, 69.2), both(s => [p(cyl(3.4, 3.4, 3, 14), s < 0 ? 0xff5a44 : 0x6fe07c, s * 9, 35, 70.4, { ...front, finish: LAMP }), p(hoop(3.7, 0.7, 5, 16), BRASS, s * 9, 35, 71), p(cyl(4, 4, 1, 16), CREAM, s * 8, 26, 70.4, front), p(block(0.7, 3.6, 0.6), RED, s * 8, 27.2, 71.2, { rz: s * 0.5 })]), p(block(3, 7, 2.4), STEEL, 0, 27, 71), p(block(26, 1.6, 0.6), 0xffe6a0, 0, 40.6, 70, { finish: LAMP }));
export const barrel = ({ reach: L, r: R }) => done(PLASTIC,
    p(cyl(27, 27, 40, 36), enamel(NAVY, 0x2d4274), 0, 0, 0, front), both(s => [p(lathe([[27, -3], [29, -3], [30, -1], [30, 1], [29, 3], [27, 3]], 40), BRASS, 0, 0, s * 18, front), p(lathe([[20, -2], [26, -2], [26, 2], [20, 2]], 30), OLD, 0, 0, s * 33, front), p(cyl(11, 13, 26, 24), STEEL, s * 30, 0, 0, { rz: Math.PI / 2 }), p(hoop(12.4, 1.4, 6, 26), BRASS, s * 24, 0, 0, { ry: Math.PI / 2 })]),
    ringOf(8, a => [p(cyl(2, 2, 2 * L - 30, 10), STEEL, Math.sin(a) * 23, Math.cos(a) * 23, 0, front), rich && both(s => p(lathe([[2, -2], [3.6, -1], [3.6, 1], [2, 2]], 12), GOLD, Math.sin(a) * 23, Math.cos(a) * 23, s * 33, front))]), rich && ringOf(16, a => p(ball(1.3, 7), GOLD, Math.sin(a) * 28, Math.cos(a) * 28, 21)),
    // Small projectors, one for each planet, between the ribs
    rich && ringOf(6, (a, i) => both(s => { const x = Math.sin(a + 0.26) * 24, y = Math.cos(a + 0.26) * 24; return [p(cyl(4, 4.6, 9, 14), i % 2 ? CREAM : NAVY2, x, y, s * 27, { rx: Math.PI / 2 }), p(ball(3.1, 10), [0xffb070, 0x9fd8f2, 0xffe6a0][i % 3], x, y, s * 31.4, { finish: glowing(LAMP, 0.6) })]; })),
    // The ball behind, which has the stars of the south
    p(ball(R, 40), enamel(0x1b1e28, 0x2c303c), 0, 0, -L, { finish: [0.3, 0.3, 0, 1, 0.4, 0] }), p(lathe([[R - 0.4, -4], [R + 2.6, -3], [R + 3, 0], [R + 2.6, 3], [R - 0.4, 4]], 52), BRASS, 0, 0, -L, front), fine && ringOf(20, a => p(ball(1.1, 6), OLD, Math.sin(a) * (R + 2.8), Math.cos(a) * (R + 2.8), -L)), p(hoop(R + 0.3, 1, 5, 48), OLD, 0, 0, -L, { ry: Math.PI / 2 }), lenses(R, -L),
    // A bow tie, as is proper
    both(s => [p(profile([[0, 3], [10, 9], [20, 12], [21, 0], [20, -12], [10, -9], [0, -3]], 5, 2), RED, 0, -26, 38, { ry: s > 0 ? 0 : Math.PI, finish: CLOTH }), rich && [[7, 5], [10, 1], [9, -4], [15, 6], [16, -5], [15, 0]].map(([x, y]) => p(ball(1.5, 8), CREAM, s * x, -26 + y, 42.4, { sz: 0.4 }))]), p(cushion(8, 9, 8, 3), 0xc4473a, 0, -26, 40, { finish: CLOTH }));
/** A lock of hair from a to b, thick in its middle. */
const lock = (pts, w, color) => { const g = rod(pts, w, 12, 6), q = g.attributes.position, sides = n(6) + 1, steps = q.count / sides; const c = new THREE.Vector3(), v = new THREE.Vector3(); for (let j = 0; j < steps; j++) { c.set(0, 0, 0); for (let i = 0; i < sides - 1; i++) c.add(v.fromBufferAttribute(q, j * sides + i)); c.divideScalar(sides - 1); const k = 0.12 + 0.95 * Math.sin(Math.min(1, j / (steps - 1) * 0.9 + 0.14) * Math.PI) ** 0.7; for (let i = 0; i < sides; i++) { v.fromBufferAttribute(q, j * sides + i).sub(c).multiplyScalar(k).add(c); q.setXYZ(j * sides + i, v.x, v.y, v.z); } } g.computeVertexNormals(); return p(g, color, 0, 0, 0, { finish: [0.12, 0.7, 0.05, 1, 0, 0] }); };
export const face = ({ r: R }) => done(PLASTIC,
    p(ball(R, 48), enamel(0x22325c, 0x304a80), 0, 0, 0, { finish: [0.34, 0.28, 0, 1, 0.3, 0] }), p(hoop(R, 2.4, 8, 52), BRASS, 0, 0, 0, { ry: Math.PI / 2 }), p(hoop(R + 0.6, 1.2, 6, 52), OLD), fine && ringOf(18, a => p(ball(1, 6), GOLD, 0, Math.sin(a) * (R + 2), Math.cos(a) * (R + 2))), lenses(R, 0, (z, y) => z < 0.5 && y < 0.62),
    both(s => [
        // Spectacles that are lenses: a knurled ring, the white, the iris with its rays, a spark of light
        p(lathe([[10, -7], [15, -7], [15.4, -5], [15.4, 3], [14, 6], [12, 6], [11.6, 3]], 36), BRASS, s * 16, 7, 35.6, front), rich && ringOf(fine ? 26 : 14, a => p(block(1, 7, 1), OLD, s * 16 + Math.cos(a) * 15.5, 7 + Math.sin(a) * 15.5, 34.6, { rx: Math.PI / 2, ry: 0 })), p(ball(12, 30), 0xf2eee2, s * 16, 7, 38, { sz: 0.6, finish: [0.5, 0.12, 0.08, 1, 0, 0] }), p(ball(6.9, 26), 0x1c4468, s * 15, 7, 43, { sz: 0.5 }), p(ball(6.1, 26), blend(([x, y]) => mixed(0x2f7fb8, 0x8fd4f0, 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 14))), s * 14.9, 7, 43.7, { sz: 0.5, finish: glowing(PLASTIC, 0.2) }), p(ball(3.3, 18), 0x0b0e16, s * 14.6, 7, 45.8, { sz: 0.5 }), p(ball(1.5, 10), 0xffffff, s * 14.6 + 2, 9.6, 46.4, { finish: LAMP }),
        // Eyebrows and a moustache that has not been cut since he was built
        Array.from({ length: fine ? 7 : 4 }, (_, i) => lock([[s * (5 + i * 3.4), 20 + i * 0.5, 40 - i * 0.9], [s * (11 + i * 3.4), 25.4 + i * 0.3, 41 - i * 1.3], [s * (18 + i * 3.2), 24 - i * 0.6, 38 - i * 2]], 2.3, i % 2 ? WHITE : 0xcfcabe)),
        Array.from({ length: fine ? 11 : rich ? 7 : 4 }, (_, i) => { const k = fine ? i : i * (rich ? 1.6 : 3), u = k / 10; return lock([[s * 2, -9 - u * 7, 43 + u * 1.5], [s * (11 + u * 2), -9 - u * 11, 45 - u * 1.5], [s * (23 - u * 2), -12 - u * 11, 39 - u * 1], [s * (36 - u * 9), -2 - u * 15, 32 + u * 1]], 3.1, i % 3 ? i % 3 === 1 ? WHITE : 0xd6d1c6 : 0xbcb7ae); }),
        p(ball(5.2, 14), ROSE, s * 29, -5, 29.6, { sz: 0.6, finish: [0.1, 0.7, 0.06, 1, 0, 0] }), p(lathe([[0, -5], [7, -5], [8, -3], [8, 3], [5, 6], [0, 6]], 22), BRASS, s * (R + 1), 2, 0, { rz: -s * Math.PI / 2 }), p(rod([[s * 30, 10, 33], [s * 39, 9, 20], [s * (R + 1), 4, 4]], 1.2, 10), BRASS)]),
    p(rod([[-4, 9, 43.6], [0, 11.4, 45], [4, 9, 43.6]], 1.7, 8), BRASS), p(lump(6.8, n(20), (x, y) => 1 + 0.08 * y), ROSE, 0, -3, 43.6, { finish: [0.3, 0.4, 0.05, 1, 0, 0] }), both(s => p(ball(2.6, 10), 0xc68670, s * 4.4, -5.6, 43, { finish: PLASTIC })),
    // A beard that is hardly one; the hat of his office, its tassel of many threads
    rich && [-2, -1, 0, 1, 2].map(i => lock([[i * 2.6, -24 - Math.abs(i), 35], [i * 2.4, -32, 36], [i * 1.2, -40 + Math.abs(i) * 2, 34]], 2.4, i % 2 ? WHITE : 0xc9c4b8)),
    p(lathe([[30, 31], [30.6, 33], [28, 47], [27, 48.4], [0, 48.4]], 40), 0x1d1f28, 0, 0, -2, { finish: FELT }), p(lathe([[30.6, 31.4], [31.4, 33], [30.8, 36.6], [30, 37]], 40), 0x6c2430, 0, 0, -2, { finish: FELT }), p(cushion(74, 4.4, 74, 1.6), 0x23252f, 0, 50, -2, { ry: 0.5, finish: FELT }), rich && ringOf(4, a => p(cyl(0.8, 0.8, 73, 6), OLD, Math.sin(a + 0.5) * 36.6, 50, -2 + Math.cos(a + 0.5) * 36.6, { rz: Math.PI / 2, ry: a + 0.5, order: 'YXZ' })), p(ball(4, 14), GOLD, 0, 53, -2, { sy: 0.6 }), p(rod([[0, 54, -2], [16, 53.6, 9], [30, 54, 19], [40, 46, 25.6], [41, 30, 26]], 1, 20, 6), GOLD), p(lathe([[0, 30], [3, 29], [3.4, 26], [2.4, 24], [0, 24]], 14), GOLD, 41, 0, 26), ringOf(rich ? 9 : 4, a => p(rod([[41, 25, 26], [41 + Math.cos(a) * 2.6, 19, 26 + Math.sin(a) * 2.6], [41 + Math.cos(a) * 3.6, 12, 26 + Math.sin(a) * 3.6]], 0.8, 5, 4), 0xd2a650, 0, 0, 0, { finish: CLOTH })));
export const lids = () => done(GILT, both(s => [p(new THREE.SphereGeometry(13.4, n(28), n(12), 0, TAU, 0, Math.PI * 0.42), BRASS, s * 16, 7, 38, { rx: 0.5, sz: 0.7 }), p(hoop(13, 0.9, 5, 30), OLD, s * 16, 7 + 3.3 * Math.cos(0.5), 38 + 3.3 * Math.sin(0.5) * 0.7, { rx: Math.PI / 2 + 0.5, sy: 0.9 })]));
export const shutter = r => done(CHROME, Array.from({ length: 9 }, (_, i) => p(new THREE.SphereGeometry(r + 4 + i % 2 * 0.9, n(40), 3, 0, TAU, i / 9 * Math.PI * 0.62, Math.PI * 0.62 / 9 + 0.02), i % 2 ? 0x8a94a0 : 0x6e7884, 0, 0, 0, { rx: -Math.PI / 2 - 0.1 })), p(hoop(r + 4, 2.4, 8, 48), BRASS), rich && ringOf(16, a => p(ball(1.3, 7), GOLD, Math.cos(a) * (r + 6.6), Math.sin(a) * (r + 6.6), 0)), p(cushion(9, 5, 5, 2), BRASS, 0, 0, -r - 6));
/** Linen, heavy with dust, in folds that deepen to its hem; two patches somebody sewed on. */
export function sheet() {
    const fold = (a, y) => { const k = 1 - y, d = a + 0.12 * Math.sin(a * 3 + 1); return 0.066 * k * Math.sin(d * 13) * (0.75 + 0.5 * Math.sin(a * 2 + 2)) + 0.042 * k * Math.sin(d * 7 + 1) + 0.017 * k ** 1.5 * Math.sin(d * 31 + y * 5) + 0.02 * Math.sin(y * 9 + a * 4) * (1 - y) * y * 3; };
    const g = new THREE.SphereGeometry(1, n(128), n(44), 0, TAU, 0, Math.PI / 2), q = g.attributes.position, tone = new Map(); for (let i = 0; i < q.count; i++) {
        const y = q.getY(i), a = Math.atan2(q.getX(i), q.getZ(i)), flat = Math.sqrt(1 - y * y), wide = 104 + 26 * Math.abs(Math.cos(a)) * Math.max(0, 1 - Math.abs(y - 0.6) * 1.4), f = fold(a, y), s = Math.pow(flat, 0.34) * wide * (1 + f), at = [Math.sin(a) * s, 2 + Math.pow(Math.max(0, y), 0.8) * 234, Math.cos(a) * s * 1.12];
        q.setXYZ(i, ...at); const patch = (a > 0.5 && a < 0.86 && y > 0.34 && y < 0.5) || (a > -2.5 && a < -2.2 && y > 0.24 && y < 0.36); tone.set(at.map(v => v.toFixed(2)).join(), [0.5 + f * 5.4 + 0.12 * y, patch, y]);
    }
    g.computeVertexNormals(); return done([0.02, 0.96, 0, 4, 0.22, 0], p(g, blend(at => { const [k, patch, y] = tone.get(at.map(v => v.toFixed(2)).join()) ?? [0.6, false, 1], c = mixed(0x77706f, 0xc4bdae, k); return patch ? c.multiply(raw(0xb9a8d8)) : y < 0.03 ? c.multiplyScalar(0.72) : y > 0.93 ? c.multiplyScalar(0.94) : c; })));
}
