/**
 * The valley under the World Tree: its three terraces and their road, the wardrobe the moth-eaten come out of, the camps, the mountains and
 * the tree. What moves is in raidModels.js; the solids and the measures both follow are in raidMap.js.
 *
 *   buildRaid   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the valley floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, cloth, contactShadows, cushion, cyl, glows, groundShade, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { CAMPS, DRUMS, GROVE, TIN, TOWERS, TREE, ground } from './raidMap.js';

const TAU = Math.PI * 2, WOOD = 0x7a5232, OAK = 0x5a3b26, BARK = 0x6e6470, BARK2 = 0x57505f, BRASS = 0xd8a843, STEEL = 0xaab3bd, RED = 0xc23a30, CREAM = 0xf0e4c8, BLUE = 0x3f6fae, DARK = 0x1a161c, STONE = 0x7d7a80, MOSS = 0x4f7a4c, PINE = 0x2f4f4a;
const BLOCKS = [0xc8503c, 0xe0b04a, 0x4f86b4, 0x6da05a, 0xd8c8a4], [A, B, C] = CAMPS;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ring = (r, t, n = 40) => new THREE.TorusGeometry(r, t, 6, n), flat = { rx: Math.PI / 2 };

/** Many copies of one small piece: places [x, y, z, ry, sx, sy, sz, colour]. */
function many(group, geo, look, places) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, ...look }), places.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    places.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, col = 0xffffff], i) => { mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, group.userData.floor + y, z), q.setFromAxisAngle(Y, ry), new THREE.Vector3(sx, sy, sz))); mesh.setColorAt(i, c.set(col)); });
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh;
}
/** How far (x, z) is from the road, and from the brook of dew. */
const ROADS = [[[60, 860], ...A.way], [A.way.at(-1), [-330, 400], [-210, 330], [-140, 305]], B.way, [B.way.at(-1), [300, 60], [290, -70], [260, -160]], [...C.way, [0, -420]]];
function toLine(lines, x, z) {
    let best = Infinity;
    for (const line of lines) for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], ux = bx - ax, uz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); best = Math.min(best, Math.hypot(x - ax - ux * k, z - az - uz * k)); }
    return best;
}

function land(group) {
    // Dry autumn grass by the wardrobe, ever greener and bluer towards the tree; the road is trodden into it
    const col = n => new THREE.Color(n), dry = col(0x8a7648), green = col(0x5c7f46), deep = col(0x3b7560), road = col(0xa88c64), rock = col(0x6c6872), c = new THREE.Color();
    const X = 980, Z = 1140, nu = 170, nv = 200, geo = new THREE.PlaneGeometry(2 * X, 2 * Z, nu, nv).rotateX(-Math.PI / 2), P = geo.attributes.position, colors = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), y = ground(x, z), steep = Math.hypot(ground(x + 6, z) - y, ground(x, z + 6) - y) / 6, k = Math.max(0, Math.min(1, (700 - z) / 1100)), way = toLine(ROADS, x, z), n = noise(x / 46 + 9, z / 46 + 30), flatland = CAMPS.some(o => Math.hypot(x - o.at[0], z - o.at[1]) < o.r + 90);
        P.setY(i, group.userData.floor + y + (flatland || way < 40 ? 0 : 5 * noise(x / 70, z / 70 + 5)) - 0.6);
        c.copy(dry).lerp(green, Math.min(1, k * 2)).lerp(deep, Math.max(0, k * 2 - 1)).multiplyScalar(0.72 + 0.5 * n);
        c.lerp(rock, Math.min(0.75, steep * 0.9)); if (way < 34) c.lerp(road, Math.min(1, (34 - way) / 14) * (0.7 + 0.3 * n)); c.toArray(colors, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); mesh.receiveShadow = true; group.add(mesh);
}
function mountains(group) {
    const nu = 170, nv = 14, low = new THREE.Color(0x46563f), rock = new THREE.Color(0x4a4c62), snow = new THREE.Color(0xb9c0d8), c = new THREE.Color();
    const high = (a, d) => { const far = Math.min(1, Math.max(0, (d - 1000) / 620)), back = 0.5 - 0.5 * Math.cos(a); return far * (150 + 330 * back) * (0.4 + 0.95 * noise(a * 7 + 40, d / 420) + 0.35 * noise(a * 23 + 9, d / 130)); };
    group.add(new THREE.Mesh(bake([cloth(nu, nv, (u, v) => { const a = u * TAU, d = 1000 + 1500 * v; return [Math.sin(a) * d * 0.95, high(a, d) - 5, Math.cos(a) * d * 1.08]; }, (u, v) => { const a = u * TAU, d = 1000 + 1500 * v, h = high(a, d); c.copy(low).lerp(rock, Math.min(1, h / 150)); if (h > 270) c.lerp(snow, Math.min(1, (h - 270) / 110) * 0.85); return c.multiplyScalar(0.8 + 0.4 * noise(a * 60, d / 40)).toArray(); })]), kitMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide })));
}
function woods(group) {
    const r = stream(44), low = [], up = [], stones = [], tufts = [];
    for (let i = 0; i < 900 && low.length < 330; i++) {
        const x = r(-940, 940), z = r(-1090, 1000); if (toLine(ROADS, x, z) < 75 || CAMPS.some(o => Math.hypot(x - o.at[0], z - o.at[1]) < o.r + 34) || (Math.abs(x - 60) < 190 && z > 760)) continue;
        const k = r(0.7, 1.5), y = ground(x, z), c = z > 420 ? [0xa8652e, 0xb88a34, 0x8a4a2c][i % 3] : [PINE, 0x37614f, 0x2a4650][i % 3]; low.push([x, y + 22 * k, z, r(0, TAU), 17 * k, 40 * k, 17 * k, c]); up.push([x, y + 45 * k, z, r(0, TAU), 12 * k, 34 * k, 12 * k, c]);
    }
    const cone = new THREE.ConeGeometry(1, 1, 8); many(group, cone, { flatShading: true }, low); many(group, cone, { flatShading: true }, up);
    many(group, new THREE.CylinderGeometry(0.16, 0.22, 1, 6), {}, low.map(([x, y, z, a, s]) => [x, y - s * 1.25, z, a, s, s * 0.9, s, OAK]));
    for (let i = 0; i < 190; i++) { const x = r(-900, 900), z = r(-1000, 980), k = r(2, 11); if (toLine(ROADS, x, z) > 30 && !CAMPS.some(o => Math.hypot(x - o.at[0], z - o.at[1]) < o.r - 20)) stones.push([x, ground(x, z) + k * 0.2, z, r(0, TAU), k, k * r(0.5, 1), k, [STONE, 0x66636c, 0x8f8a86][i % 3]]); } many(group, new THREE.IcosahedronGeometry(1, 1), { flatShading: true }, stones);
    for (let i = 0; i < 900; i++) { const x = r(-760, 760), z = r(-900, 900); if (toLine(ROADS, x, z) > 28) tufts.push([x, ground(x, z) + 2, z, r(0, TAU), 1.6, r(5, 10), 1.6, z > 300 ? 0xb09a58 : 0x6fa070]); } many(group, new THREE.ConeGeometry(1, 1, 4), {}, tufts).castShadow = false;
}

/** The old wardrobe at the bottom of the valley, its doors torn open; nothing but dark in there, and eyes. */
function wardrobe(matt, lit) {
    const t = inside(matt, 60, 0, 935), W = 105, H = 330;
    t(cushion(210, 18, 92, 3), OAK, 0, 9); t(cushion(10, H - 40, 88, 2), WOOD, -W + 5, H / 2); t(cushion(10, H - 40, 88, 2), WOOD, W - 5, H / 2); t(cushion(200, H - 40, 6, 1), 0x3a2618, 0, H / 2, 40); t(cushion(222, 16, 98, 4), OAK, 0, H - 22);
    t(profile([[-104, 0], [-92, 22], [-40, 30], [0, 52], [40, 30], [92, 22], [104, 0]], 14), WOOD, 0, H - 16, -38); t(ball(9, 14), BRASS, 0, H + 18, -47, { sz: 0.4 }); for (const s of [-1, 1]) { t(ball(12, 14), OAK, s * 92, 0, -34); t(lathe([[0, 34], [5, 28], [9, 14], [6, 4], [9, 0]], 14), OAK, s * 94, H - 14, -34); }
    t(new THREE.BoxGeometry(192, H - 52, 1), 0x0c080c, 0, H / 2 - 2, 34); t(cyl(2.6, 2.6, 190, 10), STEEL, 0, H - 52, 6, { rz: Math.PI / 2 });
    for (let k = 0; k < 8; k++) { const x = -78 + k * 22, h = 110 + 30 * ((k * 7) % 3); t(cushion(18, h, 34, 6), [0x4a3a52, 0x5a3432, 0x37463c, 0x6a5a44][k % 4], x, H - 62 - h / 2, 14, { ry: 0.12 * Math.sin(k * 3) }); t(tube([[0, 10, 0], [3, 16, 0], [0, 20, 0], [-3, 16, 0]], 0.9, 10, 5), STEEL, x, H - 72, 8); } // coats full of holes
    for (const s of [-1, 1]) { const d = inside(matt, 60 + s * W, 0, 891, { ry: s * 0.95 + (s > 0 ? 0 : 0) }), w = 98; d(cushion(w, H - 50, 8, 2), WOOD, s * w / 2, H / 2 - 4, -4); for (const [y, h] of [[96, 110], [226, 118]]) { d(cushion(w - 26, h, 3, 1.4), 0x8f6238, s * w / 2, y, -9); d(cushion(w - 40, h - 14, 3, 1.4), 0x6e4828, s * w / 2, y, -10.4); } d(ball(5, 12), BRASS, s * (w - 10), 162, -13); if (s < 0) for (let k = 0; k < 4; k++) d(cushion(2, 26 + k * 6, 1, 0.4), DARK, -30 - k * 9, 178, -11.6, { rz: 0.2 }); }
    const g = inside(lit, 60, 0, 935); for (let k = 0; k < 9; k++) for (const s of [-1, 1]) g(ball(2.6, 8), 0xff7a3a, -80 + k * 20 + s * 4.4, 30 + 46 * ((k * 5) % 4) / 3 + 16 * (k % 2), 22, { sz: 0.4 });
}
/** A suitcase that has been carried here in the night, lid up. */
function suitcase(matt, lit, [x, z], ry, color) {
    const t = inside(matt, x, ground(x, z), z, { ry }), g = inside(lit, x, ground(x, z), z, { ry });
    t(cushion(90, 34, 60, 6), color, 0, 17); t(cushion(80, 3, 50, 1), 0x0c080c, 0, 34); t(cushion(90, 52, 14, 6), color, 0, 52, 34, { rx: 0.35 }); t(cushion(78, 40, 3, 1), 0x8a6a58, 0, 51, 26, { rx: 0.35 });
    for (const s of [-1, 1]) { t(cushion(7, 36, 62, 2), 0x4a3022, s * 26, 17); t(cushion(9, 7, 4, 1), BRASS, s * 26, 28, -31); for (const q of [-1, 1]) t(ball(6.6, 12), BRASS, s * 41, 5, q * 26); } t(tube([[-12, 0, 0], [-9, 0, -8], [9, 0, -8], [12, 0, 0]], 2, 12, 7), 0x4a3022, 0, 20, -30); for (let k = 0; k < 3; k++) t(cushion(18, 11, 0.8, 0.3), [CREAM, RED, BLUE][k], -30 + k * 22, 13 + k % 2 * 7, -30.4, { rz: 0.2 * (k - 1) });
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) g(ball(1.8, 8), 0xff7a3a, -28 + k * 18 + s * 3, 36.4, -8 + k % 2 * 16, { sy: 0.4 });
}

/** The wall of a camp: a ring of what its owners had at hand, open towards the road. */
function palisade({ at: [x, z], top, way }, r, make) { const gate = Math.atan2(way.at(-1)[0] - x, way.at(-1)[1] - z), n = Math.round(TAU * r / 20); for (let k = 0; k < n; k++) { const a = gate + (k + 0.5) / n * TAU, off = Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))); if (off > 0.27) make(k, x + Math.sin(a) * r, top, z + Math.cos(a) * r, a); } }
const tent = (matt, x, y, z, r, h, a, b) => { const n = 10; for (let k = 0; k < n; k++) matt.push(put(new THREE.ConeGeometry(r, h, 4, 1, true, k / n * TAU, TAU / n), k % 2 ? a : b, x, y + h * 0.72, z), put(new THREE.CylinderGeometry(r * 0.94, r, h * 0.3, 4, 1, true, k / n * TAU, TAU / n), k % 2 ? a : b, x, y + h * 0.12, z)); matt.push(put(ball(2.4, 10), BRASS, x, y + h * 1.23, z), put(cushion(r * 0.5, h * 0.3, 3, 1), DARK, x, y + h * 0.13, z + r * 0.98)); };

function camps(matt, gold, lit) {
    // 1: the tin soldiers' fort out of building blocks
    palisade(A, 98, (k, x, y, z, a) => { matt.push(put(cushion(18, 18, 14, 1.6), BLOCKS[k % 5], x, y + 9, z, { ry: a })); if (k % 2) matt.push(put(cushion(14, 13, 12, 1.4), BLOCKS[(k + 2) % 5], x, y + 24.5, z, { ry: a + 0.1 })); });
    const [ax, az] = A.at; tent(matt, ax - 62, A.top, az + 42, 24, 42, RED, CREAM); tent(matt, ax + 58, A.top, az + 40, 24, 42, BLUE, CREAM); tent(matt, ax + 4, A.top, az - 64, 32, 56, RED, CREAM);
    for (const [dx, dz, a] of [[-24, 70, 0.3], [34, 78, -0.4]]) { const t = inside(matt, ax + dx, A.top, az + dz, { ry: a }); t(cyl(4, 5, 34, 14), BRASS, 0, 12, 4, { rx: 1.25 }); for (const s of [-1, 1]) t(ring(9, 2, 18), WOOD, s * 7, 9, 0, { ry: Math.PI / 2 }); for (let k = 0; k < 4; k++) t(ball(3.6, 10), DARK, -14 + k * 7 % 12, 3, -16 - k % 2 * 6); }
    const [mx, mz] = TIN.mast; matt.push(put(cyl(3, 5, TIN.mastHigh, 14), CREAM, mx, A.top + TIN.mastHigh / 2, mz), ...Array.from({ length: 8 }, (_, k) => put(ring(4.6 - k * 0.14, 1.2, 16), RED, mx, A.top + 12 + k * 20, mz, { rx: Math.PI / 2 + 0.3 }))); gold.push(put(ball(6, 16), BRASS, mx, A.top + TIN.mastHigh + 4, mz));
    const [fx, fz] = TIN.fire; for (let k = 0; k < 7; k++) matt.push(put(cyl(2, 2.4, 26, 8), k % 2 ? 0xd8b078 : 0xc89a60, fx + Math.sin(k * 0.9) * 6, A.top + 9, fz + Math.cos(k * 0.9) * 6, { rz: Math.sin(k * 0.9) * 0.6, rx: -Math.cos(k * 0.9) * 0.6 }), put(ball(2.8, 8), RED, fx - Math.sin(k * 0.9) * 2, A.top + 21, fz - Math.cos(k * 0.9) * 2)); for (let k = 0; k < 11; k++) matt.push(put(ball(5, 8), STONE, fx + Math.sin(k * TAU / 11) * 17, A.top + 2, fz + Math.cos(k * TAU / 11) * 17)); // (a fire of matches)
    const [bx, bz] = TIN.bell; for (const s of [-1, 1]) matt.push(put(cyl(2.4, 3.4, TIN.bellHigh, 10), WOOD, bx + s * 15, A.top + TIN.bellHigh / 2, bz)); matt.push(put(cushion(44, 6, 8, 2), OAK, bx, A.top + TIN.bellHigh, bz));
    // The towers on both sides of a gate: cotton reels piled up; the monkeys' are drums
    for (const { x, z, y, camp, h } of TOWERS) { const tin = camp === 'tin'; for (let k = 0; k < 3; k++) { const q = y + h * k / 3, g = h / 3; matt.push(put(cyl(tin ? 10.6 : 15.4, tin ? 10.6 : 15.4, g, 20), tin ? BLOCKS[k] : [RED, BLUE, 0xe0b04a][k], x, q + g / 2, z)); for (const e of [0, 1]) (tin ? matt : gold).push(put(cyl(16.4, 16.4, 3, 22), tin ? 0xd8b078 : BRASS, x, q + (e ? g - 1.5 : 1.5), z)); } matt.push(put(new THREE.ConeGeometry(18, 22, 12), tin ? BLUE : RED, x, y + h + 34, z), ...[0, 1, 2, 3].map(k => put(cyl(1.2, 1.2, 24, 6), WOOD, x + Math.sin(k * TAU / 4 + 0.7) * 13, y + h + 12, z + Math.cos(k * TAU / 4 + 0.7) * 13))); lit.push(put(ball(4, 10), 0xffc870, x, y + h + 20, z)); }
    // 2: the wind-up drummers' camp: pencils for a fence, tents of a circus
    palisade(B, 118, (k, x, y, z, a) => { const c = BLOCKS[k % 4]; matt.push(put(cyl(6, 6, 40, 6), c, x, y + 20, z, { ry: a }), put(new THREE.ConeGeometry(6, 13, 6), 0xe0b888, x, y + 46.5, z, { ry: a }), put(new THREE.ConeGeometry(2, 4.4, 6), DARK, x, y + 51.4, z)); });
    const [cx, cz] = B.at; for (const [dx, dz, r, h, c] of [[70, -52, 30, 62, 0xd0503c], [-46, -76, 26, 50, 0x3f8a7a], [84, 20, 22, 42, 0xe0a030]]) tent(matt, cx + dx, B.top, cz + dz, r, h, c, CREAM);
    const [tx, tz] = DRUMS.tower; for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.78; matt.push(put(tube([[Math.sin(a) * 30, 0, Math.cos(a) * 30], [Math.sin(a) * 19, DRUMS.towerHigh, Math.cos(a) * 19]], 3, 6, 8), WOOD, tx, B.top, tz)); } matt.push(put(cyl(27, 27, 5, 24), 0xc89a60, tx, B.top + DRUMS.towerHigh - 2, tz)); gold.push(put(ring(27, 1.8), BRASS, tx, B.top + DRUMS.towerHigh, tz, flat));
    const [ox, oz] = DRUMS.totem; for (let k = 0; k < 3; k++) { matt.push(put(ball(12 - k, 16), [WOOD, 0x8f6238, 0xa87848][k], ox, B.top + 12 + k * 20, oz), ...[-1, 1].flatMap(s => [put(ball(5, 10), CREAM, ox + s * 13, B.top + 14 + k * 20, oz), put(ball(2.6, 8), DARK, ox + s * 4.4, B.top + 15 + k * 20, oz + 10.6 - k)]), put(cushion(9, 3, 3, 1), RED, ox, B.top + 8 + k * 20, oz + 11 - k)); }
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.3; if (k === 3) continue; matt.push(put(ball(4.4, 10), [0xe0b04a, 0xd8d060][k % 2], cx + Math.sin(a) * 60, B.top + 3, cz + Math.cos(a) * 60, { sz: 2.4, ry: a })); } // bananas
    // 3: the grove: mushroom houses, flower beds, lanterns of dew on threads
    const [gx, gz] = C.at; GROVE.mushrooms.forEach(([x, z, r, h], i) => { matt.push(put(lathe([[r * 0.62, 0], [r * 0.5, h * 0.3], [r * 0.56, h * 0.75]], 20), CREAM, x, C.top, z), put(lathe([[0, h * 0.62], [r * 1.35, h * 0.62], [r * 1.5, h * 0.7], [r * 1.2, h * 0.98], [r * 0.6, h * 1.14], [0, h * 1.18]], 26), [RED, 0xc8703a, 0x7a4f9a][i % 3], x, C.top, z)); for (let k = 0; k < 9; k++) { const a = k * 2.4, d = r * (0.35 + 0.85 * ((k * 7) % 9) / 9); matt.push(put(ball(r * 0.13, 8), CREAM, x + Math.sin(a) * d, C.top + h * (1.16 - 0.2 * (d / r) ** 2), z + Math.cos(a) * d, { sy: 0.5 })); } const f = Math.atan2(-x, gz + 120 - z); lit.push(put(cushion(r * 0.36, h * 0.24, 2, 1), 0xffd070, x + Math.sin(f) * r * 0.57, C.top + h * 0.4, z + Math.cos(f) * r * 0.57, { ry: f })); });
    const [px, pz] = GROVE.pond, r = stream(8); lit.push(put(cyl(36, 36, 1, 40), 0x5ab8d8, px, C.top + 1.2, pz)); for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; matt.push(put(ball(r(5, 8), 9), [STONE, 0x8f8a96][k % 2], px + Math.sin(a) * 39, C.top + 1, pz + Math.cos(a) * 39, { sy: 0.7 })); } for (let k = 0; k < 6; k++) matt.push(put(cyl(6, 6, 0.8, 12), MOSS, px + r(-24, 24), C.top + 2.2, pz + r(-24, 24)));
    for (let k = 0; k < 130; k++) { const a = r(0, TAU), d = r(60, 236), x = gx + Math.sin(a) * d, z = gz + Math.cos(a) * d; if (Math.hypot(x - px, z - pz) < 50 || (Math.abs(x) < 40 && z > -400) || Math.hypot(x, z + 610) < 84) continue; const c = [0xe8b0e0, 0x9ad0ff, 0xfff0a0, 0xffffff][k % 4], h = r(5, 12); matt.push(put(cyl(0.5, 0.6, h, 5), MOSS, x, C.top + h / 2, z)); (k % 3 ? matt : lit).push(put(ball(2.6, 8), c, x, C.top + h, z, { sy: 0.7 })); }
    for (const s of [-1, 1]) { const q = inside(matt, C.way.at(-1)[0] + s * 34, C.top, C.way.at(-1)[1] - 16); q(tube([[s * 16, -4, 0], [s * 8, 30, 0], [0, 56, 0], [-s * 20, 74, 0], [-s * 40, 78, 0]], 5, 20, 9), BARK); q(tube([[s * 18, -4, 8], [s * 13, 24, 6], [-s * 2, 50, 4], [-s * 12, 66, 2]], 3, 16, 7), BARK2); }
}

function tree(group, matt, lit) {
    const [x, z] = TREE.at, Y = C.top, R = TREE.r, r = stream(71), at = inside(matt, x, Y, z), leaves = [], lamps = [];
    // The trunk: plaited out of many; its light runs up between the strands
    at(lathe([[R + 24, -4], [R + 8, 22], [R - 4, 70], [R - 10, 200], [R - 8, 330], [R + 4, 430], [R - 20, 520]], 40), BARK2);
    for (let k = 0; k < 13; k++) { const a0 = k / 13 * TAU, pts = Array.from({ length: 9 }, (_, i) => { const u = i / 8, a = a0 + u * 1.7 + 0.12 * Math.sin(i * 2 + k), q = (R - 6) * (1 + 0.42 * (1 - u) ** 5) + 3; return [Math.sin(a) * q, -4 + u * 480, Math.cos(a) * q]; }); at(tube(pts, 9 + 3 * (k % 3), 34, 8), k % 2 ? BARK : 0x7d7280); const g = pts.map(([u, y, w]) => { const a = Math.atan2(u, w) + 0.24, q = Math.hypot(u, w) + 1; return [Math.sin(a) * q, y, Math.cos(a) * q]; }); if (k % 2 === 0) lit.push(put(tube(g, 1.7, 34, 5), k % 4 ? 0x7af0e0 : 0xb8ffd8, x, Y, z)); }
    // Roots over the terrace, thick as walls; those that can catch fire end where GROVE.roots says
    const root = (ex, ez, w) => { const a = Math.atan2(ex, ez), l = Math.hypot(ex, ez), s = Math.sin(a), c = Math.cos(a), b = r(-22, 22); at(tube([[s * R * 0.7, 60, c * R * 0.7], [s * (R + 18), 24, c * (R + 18)], [s * l * 0.6 + c * b, 12, c * l * 0.6 - s * b], [s * l * 0.82, 9, c * l * 0.82], [ex, 5, ez], [ex + s * 24, -7, ez + c * 24]], w, 26, 9), BARK); };
    for (const [rx, rz] of GROVE.roots) root(rx - x, rz - z, 11); for (let k = 0; k < 9; k++) { const a = 1.9 + k * 0.32, l = r(120, 190); root(Math.sin(a) * l, Math.cos(a) * l, r(7, 12)); }
    // The branches, and on them clouds of leaves that shine by themselves
    for (let k = 0; k < 15; k++) { const a = k * 2.4, l = r(150, 285), up = r(20, 120), y = 350 + k * 9, s = Math.sin(a), c = Math.cos(a), end = [s * l, y + up, c * l]; at(tube([[s * 24, y - 50, c * 24], [s * l * 0.36, y - 4, c * l * 0.36], [s * l * 0.7, y + up * 0.55, c * l * 0.7], end], 15 - k * 0.45, 18, 8), k % 2 ? BARK : BARK2); for (let j = 0; j < 14; j++) { const q = r(0.45, 1.12), d = r(0, 66), b = r(0, TAU); leaves.push([x + s * l * q + Math.sin(b) * d, Y + y + up * q + r(-16, 46), z + c * l * q + Math.cos(b) * d, r(0, TAU), r(22, 48), r(13, 26), r(22, 48), [0x3f9a86, 0x58b08a, 0x2f7f8a, 0x86c890, 0x4a8fb0][j % 5]]); } for (let j = 0; j < 4; j++) { const q = r(0.55, 1), len = r(26, 80), u = [s * l * q, y + up * q - 6, c * l * q]; at(cyl(0.6, 0.6, len, 4), BARK2, u[0], u[1] - len / 2, u[2]); lamps.push([x + u[0], Y + u[1] - len, z + u[2], 0, 4.6, 6, 4.6, j % 2 ? 0xfff0a0 : 0x9affe8]); } }
    for (let k = 0; k < 90; k++) { const a = r(0, TAU), d = 250 * Math.sqrt(r(0, 1)); leaves.push([x + Math.sin(a) * d, Y + 520 + 100 * Math.sqrt(1 - (d / 260) ** 2) + r(-26, 14), z + Math.cos(a) * d, r(0, TAU), r(30, 56), r(16, 30), r(30, 56), [0x58b08a, 0x86c890, 0x9ad8a0, 0x4a9fa0][k % 4]]); }
    const crown = many(group, new THREE.IcosahedronGeometry(1, 1), { flatShading: true, emissive: 0x123a38, roughness: 0.8 }, leaves); crown.castShadow = false;
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial(), lamps.length), m = new THREE.Matrix4(), c = new THREE.Color(); lamps.forEach(([u, y, w, , s, h, q, col], i) => { bulbs.setMatrixAt(i, m.makeScale(s, h, q).setPosition(u, group.userData.floor + y, w)); bulbs.setColorAt(i, c.set(col)); }); group.add(bulbs);
    lit.push(put(new THREE.OctahedronGeometry(20).scale(0.7, 1.7, 0.7), 0xeafff0, x, TREE.high, z + R + 16)); at(tube([[-20, TREE.high - Y - 44, R - 6], [-24, TREE.high - Y, R + 14], [0, TREE.high - Y + 46, R + 20], [24, TREE.high - Y, R + 14], [20, TREE.high - Y - 44, R - 6]], 4, 26, 8), BARK); // the light they all want, in a hollow
}

export const buildRaid = arena => {
    const group = new THREE.Group(), matt = [], gold = [], lit = [];
    group.name = 'toybox:raid'; group.userData.floor = arena.floor;
    land(group); mountains(group); woods(group); wardrobe(matt, lit); suitcase(matt, lit, B.den, 2.2, 0x7a3a34); suitcase(matt, lit, C.den, -1.9, 0x3f5a6a); camps(matt, gold, lit); tree(group, matt, lit);
    for (const [parts, look, cold] of [[matt, { roughness: 0.85 }], [gold, { roughness: 0.28, metalness: 0.55 }, true]]) { const geo = bake(parts), mesh = new THREE.Mesh(cold ? geo : groundShade(geo, 16, 0.6), kitMaterial({ flatShading: false, metalness: 0, side: THREE.DoubleSide, ...look })); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
    group.add(new THREE.Mesh(bake(lit), new THREE.MeshBasicMaterial({ vertexColors: true })));
    group.add(contactShadows(arena.solids.filter(s => /^(wardrobe|den)/.test(s.id))));
    group.add(glows([{ at: [60, 2, 800], w: 260, h: 200, color: 0xff6a30, k: 0.25, rx: -Math.PI / 2 }, { at: [TREE.at[0], C.top + 3, TREE.at[1] + 110], w: 460, h: 300, color: 0x4affd8, k: 0.28, rx: -Math.PI / 2 }, { at: [TREE.at[0], TREE.high, TREE.at[1] + TREE.r + 40], w: 260, h: 260, color: 0xa0ffe0, k: 0.6 }, { at: [TIN.fire[0], A.top + 2, TIN.fire[1]], w: 130, h: 130, color: 0xffa040, k: 0.5, rx: -Math.PI / 2 }, { at: [GROVE.pond[0], C.top + 3, GROVE.pond[1]], w: 130, h: 130, color: 0x60d0ff, k: 0.4, rx: -Math.PI / 2 }]));
    return { group, blades: null };
};
