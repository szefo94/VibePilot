/**
 * What lies at the bottom of the lake: what has gone overboard in forty years, rocks with weed on them, pebbles, mussels. The solids of lakeMap.js
 * (boot, tyre, barrel, tin, log, rocks) are drawn where they are; the rest is small and lies flat.
 *
 *   sunken(L)          the single things, into the lists of lookKit.js
 *   pebbles(group)     what there is a lot of
 * Every y is measured from the bed. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { cyl, noise, stream, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { LAKE } from './lakeMap.js';
import { height, lump, many } from './lakeShore.js';
import { wet } from './lakeWater.js';
import { piece, raw } from './lookKit.js';

const TAU = Math.PI * 2, OLIVE = 0x5c6a40, STEEL = 0x98a2a6, RUST = 0x8a5234, BRASS = 0xb8923e, MOSS = [0x6a8240, 0x7c9248, 0x587238], both = fn => { for (const s of [-1, 1]) fn(s); };
const lay = { rx: Math.PI / 2 };
/** A tangle of weed on something: n tufts within r of x, y, z. */
const moss = (t, r, n, x, y, z, rx, rz, size = 9) => { for (let i = 0; i < n; i++) t.m(new THREE.IcosahedronGeometry(size * r(0.6, 1.3), 1), MOSS[i % 3], x + r(-rx, rx), y + r(-1, 2), z + r(-rz, rz), { sy: 0.38, sx: r(0.9, 1.6), ry: r(0, 3) }); };

export function sunken(L) {
    const r = stream(21), fine = quality().detail, n = (a, b) => (fine ? a : b);
    // A rubber boot: somebody hopped home
    let t = piece(L, LAKE.boot[0], 4, LAKE.boot[1], { ry: 0.2, rx: -0.06 }); t.p(cushion(37, 25, 82, 11, 4), OLIVE, 0, 14, 6); t.p(cushion(35, 20, 34, 9), 0x66754a, 0, 21, 28); t.p(cushion(41, 7, 91, 3), 0x3a3628, 0, 3, 6); for (let i = 0; i < 9; i++) both(s => t.p(cushion(3, 6, 6, 1), 0x2c2a20, s * 20, 2.6, -32 + i * 9.4)); t.p(lathe([[19.6, 0], [22, 14], [20.6, 34], [21.4, 62], [24, 65], [24, 69], [20, 69], [17.6, 62], [17.6, 8]], n(24, 12)), OLIVE, 0, 18, -24); t.p(new THREE.TorusGeometry(22.4, 2, 5, n(24, 12)), 0x3a3628, 0, 83, -24, lay); t.p(tube([[-5, 82, -46], [0, 100, -50], [5, 82, -46]], 2, 8, 5), 0x3a3628); t.m(cushion(17, 13, 1.6, 0.6), 0xa84a38, 6, 44, -2, { rz: 0.2 }); moss(t, r, n(7, 2), 0, 29, 24, 12, 18, 7); // (a patch: it leaked before, too)
    // The tyre of something bigger than a bicycle
    t = piece(L, LAKE.tyre[0], 13, LAKE.tyre[1]); t.m(new THREE.TorusGeometry(46, 17, n(14, 8), n(44, 22)), 0x34373a, 0, 0, 0, { ...lay, sz: 0.9 }); t.m(new THREE.TorusGeometry(30.4, 3, 6, n(36, 18)), 0x24272a, 0, 12, 0, lay); t.m(new THREE.TorusGeometry(49, 1, 4, n(44, 20)), 0x53585a, 0, 15.4, 0, lay); for (let i = 0; i < n(34, 17); i++) { const a = i / n(34, 17) * TAU; for (const v of fine ? [-6, 6] : [0]) t.m(cushion(6, fine ? 8 : 18, 9, 1.4), 0x2b2e31, Math.sin(a + v * 0.008) * 62, v, Math.cos(a + v * 0.008) * 62, { ry: a, rx: v * 0.05 }); } moss(t, r, n(12, 4), 20, 15, 34, 26, 12); moss(t, r, n(5, 0), -44, 14, -8, 8, 14);
    // A barrel, its mouth to −z, still held by its hoops
    t = piece(L, LAKE.barrel[0], 48, LAKE.barrel[1] + 75); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, c = [0x7a5f44, 0x86694a, 0x6c543c][i % 3]; for (const [z, q, tilt] of [[-34, 40.6, 0.07], [0, 42.4, 0], [34, 40.6, -0.07]]) t.w(cushion(18, 6, 37, 1.6), c, Math.sin(a) * q, Math.cos(a) * q, z, { rz: -a, rx: tilt, order: 'ZXY' }); } t.w(cyl(38, 38, 5, n(28, 14)), 0x5f4a36, 0, 0, 47, lay); for (const k of [-46, -19, 19, 46]) t.s(cyl(Math.abs(k) > 30 ? 44 : 46, Math.abs(k) > 30 ? 44 : 46, 6, n(34, 18)).toNonIndexed(), RUST, 0, 0, k, lay); t.w(cyl(5, 4, 9, 10), 0xa88458, 0, 47, 4); moss(t, r, n(13, 4), 0, 43, 6, 24, 40); t.w(cyl(37, 37, 2, n(28, 12)), 0x1c1814, 0, 0, 42, lay);
    // A tin of sweetcorn, its lid bent up
    t = piece(L, LAKE.can[0], 0, LAKE.can[1], { rz: 0.1 }); t.s(lathe([[0, 2], [31, 2], [33.4, 0], [33.4, 4], [32.4, 6], [32.4, 78], [33.4, 80], [33.4, 84], [31.4, 84], [31.4, 8], [0, 7]], n(36, 18)), 0xb4b098); both(s => t.stick('corn', 102, 62, 0, 42, s * 33.2, { ry: s < 0 ? Math.PI : 0, bend: 33.2 })); for (let i = 0; i < 4; i++) t.s(new THREE.TorusGeometry(32.6, 0.8, 4, n(30, 14)), 0x989078, 0, [9, 73, 76, 12][i], 0, lay); const lid = { rx: 1.2 }; t.s(cyl(30.6, 30.6, 1.4, n(28, 14)), 0xaaa68e, 0, 108, -30, lid); for (const q of [22, 14]) t.s(new THREE.TorusGeometry(q, 0.9, 4, n(26, 12)), 0x8e8a74, 0, 108.3, -29, { rx: 1.2 - Math.PI / 2 }); moss(t, r, n(5, 2), 0, 2, 26, 30, 12);
    // A letter in a bottle that did not get far
    t = piece(L, LAKE.bottle[0], 13, LAKE.bottle[1], { rz: Math.PI / 2 - 0.1, ry: 0.7 }); t.g(lathe([[0, -44], [13, -44], [15, -41], [15, 8], [12, 18], [6, 26], [5.4, 44], [7, 45], [7, 49], [4, 49]], n(26, 12)), 0x8fd0a4); t.g(lathe([[0, -42], [12, -42], [12, 8], [5, 24], [4, 40]], n(20, 10)), 0x74b48c); t.w(cyl(4.6, 4, 13, 10), 0xc49a6a, 0, 49, 0); t.m(cyl(7, 7, 40, 12), 0xecdcb0, 0, -18, 0); t.m(new THREE.TorusGeometry(7.2, 1, 5, 14), 0xa8382c, 0, -16, 0, lay); t.stick('letter', 26, 31, 0, -16, 12.6, { bend: 12.6 });
    // The log: bark, rings at its ends, two stumps of branches, moss along its back
    const [lx, lz] = LAKE.log, bark = lump(new THREE.CylinderGeometry(24, 27, 334, n(20, 10), n(18, 7), true), 11, 0.13); t = piece(L, lx, 26, lz, { ry: 0.5 }); t.w(bark.rotateZ(Math.PI / 2), 0x6c5a46); both(s => { t.w(cyl(s < 0 ? 22.6 : 25, s < 0 ? 22.6 : 25, 2, n(20, 10)), 0xa08862, s * 166, 0, 0, { rz: Math.PI / 2 }); if (fine) for (const q of [7, 14, 20]) t.w(new THREE.TorusGeometry(q, 0.7, 4, 20), 0x7a6446, s * 167, 0, 0, { ry: Math.PI / 2 }); }); t.w(cyl(7, 12, 54, 9), 0x66543f, 40, 30, 14, { rx: 0.5 }); t.w(cyl(6, 6, 1, 9), 0xa08862, 40, 53.6, 27, { rx: 0.5 }); t.w(cyl(5, 9, 40, 9), 0x66543f, -70, 26, -16, { rx: -0.7 }); moss(t, r, n(34, 9), 0, 22, 0, 150, 12, 10); for (let i = 0; i < n(7, 0); i++) t.m(new THREE.SphereGeometry(6, 9, 5, 0, TAU, 0, Math.PI / 2), 0xc4a67c, -110 + i * 31, 9 - (i % 3) * 4, 23.6, { rx: 1.3, sy: 0.5 });
    // The front wheel of the bicycle by the hut, half sunk in
    t = piece(L, -380, 60, -120, { ry: 0.9, rx: 0.25 }); t.s(new THREE.TorusGeometry(65, 2.8, 6, n(44, 24)), 0x8a8f90); t.m(new THREE.TorusGeometry(70, 5, 8, n(48, 24)), 0x2e3133); t.s(cyl(5, 5, 18, 12), STEEL, 0, 0, 0, lay); both(s => t.s(cyl(8, 8, 1.6, 14), STEEL, 0, 0, s * 7, lay)); for (let i = 0; i < n(18, 9); i++) t.s(cyl(0.7, 0.7, 65, 3), STEEL, Math.sin(i / n(18, 9) * TAU) * 33, Math.cos(i / n(18, 9) * TAU) * 33, 0, { rz: -i / n(18, 9) * TAU }); t.p(cushion(5, 9, 2.4, 1), 0xd8742c, 24, -38, 1, { rz: 0.6 }); moss(t, r, n(6, 2), 0, -62, 0, 34, 6, 7);
    // Keys he still looks for, his glasses, an alarm clock, a cup, the anchor of a toy, marbles
    t = piece(L, 120, 4, 200, { ry: 1 }); t.s(new THREE.TorusGeometry(11, 1.4, 6, n(24, 12)), STEEL, 0, 1, 0, lay); t.s(cushion(8, 2.4, 34, 1), BRASS, 14, 1, 20, { ry: 0.6 }); t.s(new THREE.TorusGeometry(6, 2, 6, 14), BRASS, 5, 1, 7, lay); t.s(cushion(7, 2.4, 28, 1), STEEL, -4, 1, 24, { ry: -0.3 }); for (let i = 0; i < 3; i++) t.s(cushion(4, 2.2, 3, 0.8), BRASS, 24 - i * 3, 1, 30 - i * 5, { ry: 0.6 });
    if (!fine) return;
    t = piece(L, -200, 4, 250, { ry: 0.6, rx: 0.1 }); both(s => { t.s(new THREE.TorusGeometry(13, 1.5, 6, 24), 0x6a4a30, s * 17, 12, 0); t.g(cyl(12, 12, 1, 20), 0xd8ecec, s * 17, 12, 0, lay); t.s(tube([[s * 30, 16, 0], [s * 33, 15, -24], [s * 31, 4, -46]], 1.4, 10, 5), 0x6a4a30); }); t.s(tube([[-5, 14, 0], [0, 18, 1], [5, 14, 0]], 1.5, 8, 5), 0x6a4a30);
    t = piece(L, 410, 21, 330, { ry: -0.7, rx: -0.35, rz: 0.12 }); t.p(cyl(23, 23, 16, 26), 0x4f8f88, 0, 0, 0, lay); t.s(new THREE.TorusGeometry(22.6, 2, 6, 28), STEEL, 0, 0, 8); t.stick('clock', 41, 41, 0, 0, 8.6); both(s => { t.s(new THREE.SphereGeometry(9, 12, 6, 0, TAU, 0, Math.PI / 2), BRASS, s * 13, 22, 0, { rz: -s * 0.5 }); t.s(cyl(1.6, 2.4, 12, 7), STEEL, s * 13, -23, 0, { rz: s * 0.4 }); }); moss(t, r, 4, 0, -18, 6, 20, 6, 7);
    t = piece(L, -330, 8, 560, { rz: 1.1, ry: 2 }); t.p(lathe([[0, -11], [9, -11], [10, -9], [15, 2], [16, 12], [14.6, 12], [13, 2], [8, -8], [0, -8]], 24), 0xf0ead8); t.p(new THREE.TorusGeometry(7, 1.8, 6, 16, 4), 0xf0ead8, 17, 0, 0, { rz: -1.9 }); t.p(new THREE.TorusGeometry(15.6, 0.8, 4, 24), 0x3f6fae, 0, 8, 0, lay);
    for (let i = 0; i < 8; i++) { const a = i * 2.4; t = piece(L, 30 + Math.cos(a) * 9 * Math.sqrt(i), 5.4, 330 + Math.sin(a) * 9 * Math.sqrt(i)); t.p(ball(5, 14), [0x3f7fc0, 0xd8553a, 0x4f9a5a, 0xe8b83a][i % 4], 0, 0, 0); t.p(new THREE.TorusGeometry(4.6, 0.9, 5, 16, 3.4), 0xf8f4e8, 0, 0, 0, { rx: i, ry: i * 2 }); }
}

export function pebbles(group) {
    const r = stream(22), level = quality(), k = level.shadows ? 1 : level.detail ? 0.6 : 0.3, stones = [], grit = [], tufts = [], shells = [], TONE = [0xa8a290, 0x8a8c84, 0xbcae90, 0x7c8078, 0xa08a70];
    for (let i = 0; i < 620 * k; i++) { const x = r(-850, 850), z = r(-800, 800), q = r() ** 2 * 13 + 3; (q > 7.5 ? stones : grit).push([x, height(x, z) + q * 0.1, z, [0, r(0, 3), r(-0.2, 0.2)], [q * r(0.9, 1.4), q * r(0.45, 0.75), q], raw(TONE[i % 5]).multiplyScalar(r(0.8, 1.1))]); if (i % 7 === 0) tufts.push([x + 6, height(x, z), z + 4, r(0, 3), [r(8, 16), r(3, 6), r(8, 16)], MOSS[i % 3]]); }
    for (let i = 0; i < 130 * k; i++) { const c = i % 9, x = -720 + c * 180 + r(-46, 46), z = 620 * Math.sin(c * 2.1) + r(-46, 46); shells.push([x, height(x, z) + 1.5, z, [r(-0.3, 0.5), r(0, TAU), r(-0.4, 0.4)], r(5, 10), [0x5a5a68, 0x74707c, 0xcfc4b4][i % 3]]); }
    for (const z of LAKE.posts) for (const s of [-1, 1]) for (let i = 0; i < 16 * k; i++) { const a = i * 1.3, y = r(16, 210); shells.push([s * 92 + Math.sin(a) * 17.5, y, z + Math.cos(a) * 17.5, [1.3, a, 0], r(4, 7), i % 3 ? 0x464858 : 0x5f5c6c]); }
    const rock = level.shadows ? 7 : level.detail ? 5 : 3, skin = o => wet(new THREE.MeshLambertMaterial(o), 'stone'), [stone, bit] = [level.detail ? 1 : 0, 0].map(n => { const g = lump(new THREE.IcosahedronGeometry(1, n), 0.9, 0.4), at = g.attributes.position; for (let i = 0; i < at.count; i++) g.attributes.normal.setXYZ(i, ...new THREE.Vector3().fromBufferAttribute(at, i).normalize()); return g; }); // (round, for all their few corners)
    const shell = new THREE.SphereGeometry(1, level.detail ? 8 : 5, level.detail ? 4 : 3, 0, TAU, 0, Math.PI / 2), p = shell.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.55 - 0.2 * p.getZ(i)), p.getY(i) * 0.42, p.getZ(i)); shell.computeVertexNormals();
    group.add(many(stone, skin({}), stones), many(bit, skin({}), grit), many(bit, skin({}), tufts), many(shell, skin({ side: THREE.DoubleSide }), shells));
    // The four rocks a submarine can run into, cracked, with weed on top
    LAKE.rocks.forEach(([x, z, q, h], i) => {
        const g = new THREE.IcosahedronGeometry(q, rock), P = g.attributes.position, C = [], a = raw([0x9a9a90, 0xa09a88, 0x8e928a][i % 3]), b = raw(0x66803e), c = new THREE.Color(), v = new THREE.Vector3(); for (let k2 = 0; k2 < P.count; k2++) { v.fromBufferAttribute(P, k2); const d = 0.91 + 0.1 * noise(v.x / 24 + i * 9, v.y / 20 + v.z / 26) - 0.05 * Math.max(0, 1 - Math.abs(noise(v.x / 30 + 3, v.z / 26 + v.y / 40 + i) - 0.5) * 16), top = Math.max(0, Math.min(1, (v.y / q - 0.42) * 2.2 + (noise(v.x / 14, v.z / 14 + i) - 0.5) * 1.5)); c.copy(a).multiplyScalar(0.66 + 0.5 * noise(v.x / 16, v.y / 9 + v.z / 15)).lerp(b, top * 0.9); C.push(c.r, c.g, c.b); P.setXYZ(k2, v.x * d, v.y * d + top * 2, v.z * d); }
        g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); const nor = g.attributes.normal; if (!g.index) for (let k2 = 0; k2 < nor.count; k2++) { v.fromBufferAttribute(P, k2).normalize(); nor.setXYZ(k2, nor.getX(k2) * 0.45 + v.x * 0.55, nor.getY(k2) * 0.45 + v.y * 0.55, nor.getZ(k2) * 0.45 + v.z * 0.55); }
        const m = new THREE.Mesh(g, skin({ vertexColors: true })); m.position.set(x, groundLevel + h - q, z); m.castShadow = m.receiveShadow = true; group.add(m);
    });
}
