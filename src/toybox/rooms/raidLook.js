/**
 * What stands in the valley under the World Tree: the fortress of the tin soldiers, the monkeys' gorge, the grove, the two passes and the
 * tree. The ground and the woods are in raidLand.js, what moves in raidModels.js; the solids and the measures both follow are in raidMap.js.
 *
 *   buildRaid   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   lookFrom(x, z)      each frame: hides the small things of the countries that are far off
 *
 * A country is drawn twice as coarse from far off as from near by, without a second model: what is large goes into one mesh that is always
 * there, what is small into a group of its own. Every y is measured from the valley floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { camera } from '../../core/scene.js';
import { ball, cushion, cyl, glows, inside, put, stream, tube } from '../../world/roomKit.js';
import { buildLand, many } from './raidLand.js';
import { BRIDGES, CAMPS, DRUMS, GROVE, PASSES, ROOTS, TIN, TOWERS, TREE, WALL, archOf, doorsOf, footing, ground, rootAt } from './raidMap.js';

const TAU = Math.PI * 2, WOOD = 0x7a5232, OAK = 0x5a3b26, BARK = 0x6e6470, BARK2 = 0x57505f, BRASS = 0xd8a843, RED = 0xc23a30, CREAM = 0xf0e4c8, BLUE = 0x3f6fae, DARK = 0x1a161c, STONE = 0x7d7a80, MOSS = 0x4f7a4c, ROPE = 0xc8a870;
const BLOCKS = [0xc8503c, 0xe0b04a, 0x4f86b4, 0x6da05a, 0xd8c8a4], [A, B, C] = CAMPS;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ring = (r, t, n = 40) => new THREE.TorusGeometry(r, t, 6, n), flat = { rx: Math.PI / 2 }, plank = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const NEAR = 1500;

/** What a country is made of: `big` always drawn, `small` only from near by, `lit` shines by itself. */
const bins = () => ({ big: [], small: [], gold: [], lit: [] });
const tent = (out, x, y, z, r, h, a, b) => { const n = 10; for (let k = 0; k < n; k++) out.push(put(new THREE.ConeGeometry(r, h, 4, 1, true, k / n * TAU, TAU / n), k % 2 ? a : b, x, y + h * 0.72, z), put(new THREE.CylinderGeometry(r * 0.94, r, h * 0.3, 4, 1, true, k / n * TAU, TAU / n), k % 2 ? a : b, x, y + h * 0.12, z)); out.push(put(ball(2.4, 10), BRASS, x, y + h * 1.23, z), put(cushion(r * 0.5, h * 0.3, 3, 1), DARK, x, y + h * 0.13, z + r * 0.98)); };
/** A block of the building set, a raised frame on its faces. */
function toyBlock(out, x, y, z, w, h, d, color, ry = 0) { const t = inside(out, x, y, z, { ry }); t(cushion(w, h, d, Math.min(4, w * 0.06)), color); for (const s of [-1, 1]) { t(plank(w * 0.7, h * 0.68, 1.2), CREAM, 0, 0, s * (d / 2 + 0.3)); t(plank(w * 0.54, h * 0.5, 1.4), color, 0, 0, s * (d / 2 + 0.7)); } }

// --- 1: the fortress of the tin soldiers ---------------------------------------------------------------------------------------
function fortress({ big, small, gold, lit }) {
    const Y = A.top, r = stream(5), H = TIN.wall.h;
    WALL.forEach(({ x, z, a }, k) => { for (let q = 0; q < 2; q++) { const c = BLOCKS[(k + q * 2) % 5]; big.push(put(cushion(26, H / 2, 20, 2), c, x, Y + H * (0.25 + 0.5 * q), z, { ry: a })); } if (k % 2) big.push(put(cushion(17, 15, 17, 2), BLOCKS[(k + 3) % 5], x, Y + H + 7, z, { ry: a })); });
    for (const { x, z, y, camp, h, r: R } of TOWERS) { if (camp !== 'tin') continue; for (let k = 0; k < 4; k++) { const g = h / 4, q = y + g * k; big.push(put(cyl(R * 0.72, R * 0.72, g, 18), BLOCKS[k % 4], x, q + g / 2, z)); for (const e of [0, 1]) big.push(put(cyl(R, R, 4, 20), 0xd8b078, x, q + (e ? g - 2 : 2), z)); } big.push(put(new THREE.ConeGeometry(R * 1.12, 44, 16), BLUE, x, y + h + 40, z), ...[0, 1, 2, 3].map(k => put(cyl(1.6, 1.6, 20, 6), WOOD, x + Math.sin(k * TAU / 4 + 0.7) * R * 0.8, y + h + 9, z + Math.cos(k * TAU / 4 + 0.7) * R * 0.8))); gold.push(put(ball(4, 10), BRASS, x, y + h + 63, z)); lit.push(put(ball(5, 10), 0xffc870, x, y + h + 14, z)); }
    // The keep: a tower of the largest blocks, smaller towards the top, with lit windows, corner reels and a balcony
    const [kx, kz] = TIN.keep.at, W = TIN.keep.w; toyBlock(big, kx, Y + 34, kz, W, 68, W, BLOCKS[0]); toyBlock(big, kx, Y + 94, kz, W * 0.84, 52, W * 0.84, BLOCKS[4], 0.06); toyBlock(big, kx, Y + 135, kz, W * 0.62, 30, W * 0.62, BLOCKS[2], -0.05); big.push(put(cushion(W * 0.98, 6, W * 0.98, 2), 0xd8b078, kx, Y + 70, kz), put(cushion(W * 0.8, 5, W * 0.8, 2), 0xd8b078, kx, Y + 121, kz));
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const x = kx + s * W * 0.52, z = kz + q * W * 0.52; big.push(put(cyl(12, 13, 96, 14), BLOCKS[1], x, Y + 48, z), put(new THREE.ConeGeometry(17, 30, 14), RED, x, Y + 111, z)); lit.push(put(cushion(5, 13, 5, 1), 0xffd070, x + s * 9, Y + 70, z + q * 9)); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { lit.push(put(cushion(9, 15, 1.4, 0.5), 0xffd070, kx + (k - 1) * 24, Y + 96, kz + s * (W * 0.42 + 1.6)), put(cushion(1.4, 15, 9, 0.5), 0xffd070, kx + s * (W * 0.42 + 1.6), Y + 96, kz + (k - 1) * 24)); } big.push(put(profile([[-16, 0], [16, 0], [16, 28], [0, 44], [-16, 28]], 4), DARK, kx, Y, kz + W / 2 + 1));
    const [mx, mz] = TIN.mast, m0 = TIN.keep.h; big.push(put(cyl(3, 5.4, TIN.mastHigh - m0, 14), CREAM, mx, Y + (TIN.mastHigh + m0) / 2, mz)); for (let k = 0; k < 6; k++) small.push(put(ring(5 - k * 0.2, 1.3, 16), RED, mx, Y + m0 + 8 + k * 19, mz, { rx: Math.PI / 2 + 0.3 })); gold.push(put(ball(7, 16), BRASS, mx, Y + TIN.mastHigh + 5, mz));
    // The yard: tents in rows, a drill square, the bonfire of matches, the bell
    const [ax, az] = A.at; for (const [dx, dz, R, h, c] of [[-190, 40, 28, 48, RED], [-190, -30, 28, 48, BLUE], [-150, -110, 32, 56, RED], [160, 40, 28, 48, BLUE], [170, -90, 32, 56, RED], [100, -170, 28, 48, BLUE], [-40, -200, 28, 48, RED], [-60, 190, 26, 44, BLUE]]) tent(big, ax + dx, Y, az + dz, R, h, c, CREAM);
    const [fx, fz] = TIN.fire; for (let k = 0; k < 9; k++) small.push(put(cyl(2.4, 3, 34, 8), k % 2 ? 0xd8b078 : 0xc89a60, fx + Math.sin(k * 0.7) * 8, Y + 12, fz + Math.cos(k * 0.7) * 8, { rz: Math.sin(k * 0.7) * 0.6, rx: -Math.cos(k * 0.7) * 0.6 }), put(ball(3.6, 8), RED, fx - Math.sin(k * 0.7) * 2, Y + 27, fz - Math.cos(k * 0.7) * 2)); for (let k = 0; k < 13; k++) small.push(put(ball(6, 8), STONE, fx + Math.sin(k * TAU / 13) * 24, Y + 2, fz + Math.cos(k * TAU / 13) * 24));
    const [bx, bz] = TIN.bell; for (const s of [-1, 1]) big.push(put(cyl(3, 4.4, TIN.bellHigh, 10), WOOD, bx + s * 18, Y + TIN.bellHigh / 2, bz)); big.push(put(cushion(54, 7, 10, 2), OAK, bx, Y + TIN.bellHigh, bz), put(profile([[-32, 0], [32, 0], [0, 22]], 26), RED, bx, Y + TIN.bellHigh + 8, bz));
    // Cannons on both sides of the attackers' gates, and before the walls what the battle has left
    const cannon = (x, z, a) => { const t = inside(small, x, ground(x, z), z, { ry: a }); t(cyl(6, 7.4, 50, 14), BRASS, 0, 18, 6, { rx: 1.25 }); for (const s of [-1, 1]) t(ring(13, 2.8, 18), WOOD, s * 10, 13, 0, { ry: Math.PI / 2 }); t(plank(12, 5, 34), OAK, 0, 8, -14); for (let k = 0; k < 4; k++) t(ball(5, 10), DARK, 20 + k % 2 * 9, 4 + (k > 2 ? 7 : 0), -12 - (k > 1 ? 9 : 0)); };
    doorsOf(A).slice(0, 3).forEach(({ a }) => { for (const s of [-1, 1]) { const q = a + s * 0.36; cannon(ax + Math.sin(q) * 350, az + Math.cos(q) * 350, q); } });
    for (const { a, at: [x, z] } of doorsOf(A)) { const t = inside(big, x, Y, z, { ry: a }); t(cushion(104, 18, 24, 3), 0xd8b078, 0, 80); t(profile([[-40, 0], [40, 0], [0, 26]], 20), RED, 0, 89); }
    // Stakes made of pencils in the foreground, a row on each side of the south road, and trenches of matchboxes
    for (let k = 0; k < 44; k++) { const a = -1.15 + 2.5 * k / 43, d = 452 + 12 * Math.sin(k * 1.7), x = ax + Math.sin(a) * d, z = az + Math.cos(a) * d; if (Math.hypot(x - 60, z - 2500) < 62) continue; small.push(put(cyl(3.6, 3.6, 46, 6), BLOCKS[k % 4], x, ground(x, z) + 14, z, { rx: 0.7 * Math.cos(a), rz: -0.7 * Math.sin(a) }), put(new THREE.ConeGeometry(3.6, 9, 6), 0xe0b888, x + Math.sin(a) * 17.5, ground(x, z) + 35, z + Math.cos(a) * 17.5, { rx: 0.7 * Math.cos(a), rz: -0.7 * Math.sin(a) })); }
    // Beyond: a village of matchbox houses, pinwheel mills, stooks in the fields
    const house = (x, z, a, s, c) => { const t = inside(big, x, ground(x, z) - 3, z, { ry: a, s }); t(cushion(64, 38, 44, 2), CREAM, 0, 19); t(plank(65, 12, 45), c, 0, 12); t(profile([[-38, 0], [38, 0], [0, 30]], 50), c, 0, 38); t(cyl(4, 4, 24, 8), 0x9a5a48, 18, 58, 8); inside(lit, x, ground(x, z) - 3, z, { ry: a, s })(cushion(10, 11, 1, 0.4), 0xffc860, -14, 25, 22.4); };
    for (const [x, z, a, s, c] of [[-640, 2620, 0.5, 1.2, RED], [-560, 2700, 0.2, 1, BLUE], [-690, 2730, 0.9, 1.1, 0x6da05a], [-580, 2560, 1.5, 0.9, 0xe0b04a], [560, 2480, -0.5, 1.2, BLUE], [660, 2540, -0.9, 1, RED], [620, 2400, -0.2, 1, 0x6da05a], [520, 1560, 0.4, 1.1, RED], [610, 1640, 1, 1, BLUE], [-520, 1640, -0.4, 1.1, 0xe0b04a], [-620, 1560, 0.3, 1, RED]]) house(x, z, a, s, c);
    for (const [x, z, a, c] of [[-560, 2480, 0.7, RED], [520, 2660, -0.6, BLUE], [-430, 1700, 2, 0xe0b04a]]) { const y = ground(x, z), t = inside(big, x, y, z, { ry: a }); t(cyl(9, 17, 120, 12), CREAM, 0, 58); t(new THREE.ConeGeometry(16, 22, 12), c, 0, 129); t(cyl(3, 3, 22, 8), OAK, 0, 108, 16, { rx: Math.PI / 2 }); for (let k = 0; k < 4; k++) { const q = k * TAU / 4 + 0.35; t(profile([[0, 0], [58, 7], [66, 26], [10, 12]], 2), k % 2 ? c : CREAM, 0, 108, 26, { rz: q }); } }
    for (let i = 0; i < 150; i++) { const u = r(-740, 740), z = r(1500, 2920), v = Math.floor((z - 0.2 * u) / 230), k = Math.abs(Math.floor((u + 0.3 * z) / 190) * 7 + v * 13) % 5; if (k || Math.hypot(u - ax, z - az) < 470) continue; small.push(put(lathe([[0, 26], [5, 20], [3, 13], [9, 0]], 8), 0xd8b458, u, ground(u, z), z)); }
}

// --- 2: the gorge of the drummers ----------------------------------------------------------------------------------------------
function village({ big, small, gold, lit }) {
    const Y = B.top, [cx, cz] = B.at, r = stream(12);
    // Pencils round the table's edge, open where the bridges come in
    const gates = doorsOf(B); for (let k = 0; k < 58; k++) { const a = (k + 0.5) / 58 * TAU; if (gates.some(g => Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a))) < 0.2)) continue; const x = cx + Math.sin(a) * 194, z = cz + Math.cos(a) * 194, h = 34 + 8 * Math.sin(k * 2.4); small.push(put(cyl(6, 6, h, 6), BLOCKS[k % 4], x, Y + h / 2 - 2, z, { ry: a }), put(new THREE.ConeGeometry(6, 12, 6), 0xe0b888, x, Y + h + 4, z, { ry: a })); }
    for (const { x, z, y, camp, h, r: R } of TOWERS) { if (camp !== 'drums') continue; for (let k = 0; k < 3; k++) { const q = y + h * k / 3, g = h / 3; big.push(put(cyl(R * 0.94, R * 0.94, g, 20), [RED, BLUE, 0xe0b04a][k], x, q + g / 2, z)); for (const e of [0, 1]) gold.push(put(cyl(R, R, 3, 22), BRASS, x, q + (e ? g - 1.5 : 1.5), z)); } big.push(put(new THREE.ConeGeometry(R + 4, 22, 12), 0xb89a58, x, y + h + 26, z)); lit.push(put(ball(4, 10), 0xffc870, x, y + h + 10, z)); }
    // The bridges: planks on two ropes, two more to hold on to
    for (const b of BRIDGES) { const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1], l = Math.hypot(dx, dz), a = Math.atan2(dx, dz), n = Math.round(l / 11), at = (u, off) => { const x = b.a[0] + dx * u, z = b.a[1] + dz * u; return [x + Math.cos(a) * off, footing(x, z), z - Math.sin(a) * off]; }; for (let k = 0; k < n; k++) { const [x, y, z] = at((k + 0.5) / n, 0); big.push(put(plank(2 * b.w + r(-4, 4), 3.4, 8.6), [WOOD, 0x8f6238, OAK][k % 3], x, y - 1.7, z, { ry: a, order: 'ZYX' })); } for (const s of [-1, 1]) { big.push(put(tube(Array.from({ length: 7 }, (_, k) => { const [x, y, z] = at(0.01 + k / 6 * 0.98, s * b.w); return [x, y + 24, z]; }), 1.5, 18, 5), ROPE, 0, 0, 0)); for (let k = 0; k <= 8; k++) { const [x, y, z] = at(0.01 + k / 8 * 0.98, s * b.w); small.push(put(cyl(0.9, 0.9, 24, 5), ROPE, x, y + 12, z)); } for (const u of [0, 1]) { const [x, y, z] = at(u ? 0.99 : 0.01, s * (b.w + 5)); big.push(put(cyl(4, 5, 54, 8), OAK, x, y + 20, z)); } } }
    // On the table: the great drum on its tower, the circus tents, the totem
    for (const [dx, dz, R, h, c] of [[120, -88, 40, 84, 0xd0503c], [-110, -96, 36, 74, 0x3f8a7a], [-128, 40, 30, 62, 0xe0a030], [40, 128, 26, 54, 0x8a5aa0]]) tent(big, cx + dx, Y, cz + dz, R, h, c, CREAM);
    const [tx, tz] = DRUMS.tower; for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.4; big.push(put(tube([[Math.sin(a) * 46, 0, Math.cos(a) * 46], [Math.sin(a) * 28, DRUMS.towerHigh, Math.cos(a) * 28]], 4, 6, 8), WOOD, tx, Y, tz)); } big.push(put(cyl(40, 40, 7, 26), 0xc89a60, tx, Y + DRUMS.towerHigh - 3, tz), put(cyl(37, 37, 4, 24), OAK, tx, Y + DRUMS.towerHigh * 0.45, tz)); gold.push(put(ring(40, 2.4), BRASS, tx, Y + DRUMS.towerHigh, tz, flat));
    const face = (out, x, y, z, s, a) => { const t = inside(out, x, y, z, { ry: a, s }); for (let k = 0; k < 4; k++) { t(ball(13 - k, 16), [WOOD, 0x8f6238, 0xa87848, WOOD][k], 0, 13 + k * 21); for (const q of [-1, 1]) { t(ball(6, 10), CREAM, q * (14 - k), 15 + k * 21); t(ball(2.8, 8), DARK, q * 4.6, 16 + k * 21, 11.6 - k); } t(cushion(10, 3, 3, 1), RED, 0, 8 + k * 21, 12 - k); } };
    face(big, DRUMS.totem[0], Y, DRUMS.totem[1], 1, 0.4);
    for (let k = 0; k < 16; k++) { const a = r(0, TAU), d = r(70, 170); small.push(put(ball(5, 10), [0xe0b04a, 0xd8d060][k % 2], cx + Math.sin(a) * d, Y + 3, cz + Math.cos(a) * d, { sz: 2.4, ry: a })); } // bananas
    // On the rims: huts on stilts under halves of coconut, and four drum towers that answer each other
    const hut = (x, z, s, a) => { const t = inside(big, x, ground(x, z), z, { ry: a, s }); for (let k = 0; k < 5; k++) t(cyl(2.4, 2.8, 44, 6), OAK, Math.sin(k * TAU / 5) * 22, 20, Math.cos(k * TAU / 5) * 22); t(cyl(30, 28, 4, 16), WOOD, 0, 42); t(cyl(20, 22, 26, 14), 0xb89058, 0, 57); t(lathe([[38, 66], [35, 82], [24, 97], [0, 104]], 18), 0x6a4428, 0, 0); t(lathe([[0, 100], [22, 93], [33, 80], [36, 66]], 18), CREAM, 0, 0); inside(lit, x, ground(x, z), z, { ry: a, s })(cushion(10, 15, 1.4, 0.5), 0xffc060, 0, 56, 21.4); inside(small, x, ground(x, z), z, { ry: a, s })(plank(9, 2, 50), WOOD, 0, 20, 44, { rx: 0.9 }); };
    for (const [x, z, s, a] of [[-430, 230, 1.2, 1.2], [-530, 300, 1, 1.6], [-440, 340, 0.9, 0.8], [-500, -120, 1.1, 1.8], [-590, -200, 1, 1.1], [-430, -260, 1.2, 1], [500, 180, 1.2, -1.4], [600, 250, 1, -1], [520, 330, 0.9, -2], [560, -210, 1.1, -1.2], [460, -290, 1.2, -0.8], [650, -300, 1, -1.7], [-480, 480, 1, 1.9], [640, 420, 1.1, -1.8], [340, -560, 1.1, -0.4], [-460, -520, 1, 0.6]]) hut(x, z, s, a);
    for (const [x, z, c] of [[-470, 130, RED], [500, 60, BLUE], [-60, -470, 0xe0b04a], [160, 480, 0x3f8a7a]]) { const y = ground(x, z), t = inside(big, x, y, z); for (let k = 0; k < 4; k++) t(tube([[Math.sin(k * TAU / 4) * 34, -6, Math.cos(k * TAU / 4) * 34], [Math.sin(k * TAU / 4 + 0.5) * 20, 130, Math.cos(k * TAU / 4 + 0.5) * 20]], 4, 6, 7), WOOD, 0, 0); t(cyl(30, 30, 6, 18), 0xc89a60, 0, 130); t(cyl(27, 23, 34, 20), c, 0, 150); t(cyl(25, 25, 3, 20), CREAM, 0, 167); t(new THREE.ConeGeometry(38, 26, 14), 0xb89a58, 0, 206); for (let k = 0; k < 4; k++) t(cyl(1.6, 1.6, 62, 5), WOOD, Math.sin(k * TAU / 4) * 26, 164, Math.cos(k * TAU / 4) * 26); inside(gold, x, y, z)(ring(27, 2), BRASS, 0, 166, 0, flat); inside(lit, x, y, z)(ball(5, 10), 0xffb050, 0, 184); }
    face(big, -330, ground(-330, 40), 40, 1.9, 1.5); face(big, 430, ground(430, -60), -60, 1.9, -1.6);
    // Where a stream falls over the rim into the gorge
    for (const [a, w] of [[-0.95, 34], [2.35, 40], [0.95, 26]]) { const pts = Array.from({ length: 7 }, (_, k) => { const u = k / 6, d = 344 - 40 * u ** 0.5; return [d, 112 - 98 * u * u]; }), t = inside(lit, cx, 0, cz, { ry: a }); for (let k = 0; k < 6; k++) { const [d0, y0] = pts[k], [d1, y1] = pts[k + 1]; t(plank(w * (0.8 + 0.1 * k), Math.hypot(d0 - d1, y0 - y1) + 1, 3), k % 2 ? 0x9ad8e8 : 0x7ac4dc, 0, (y0 + y1) / 2, (d0 + d1) / 2 - 6, { rx: Math.atan2(d0 - d1, y0 - y1) }); } }
}

// --- 3: the grove between the roots ----------------------------------------------------------------------------------------------
function grove({ big, small, lit }) {
    const Y = C.top, [gx, gz] = C.at, r = stream(8), [px, pz] = GROVE.pond;
    GROVE.mushrooms.forEach(([x, z, R, h], i) => { const y = ground(x, z); big.push(put(lathe([[R * 0.62, 0], [R * 0.5, h * 0.3], [R * 0.56, h * 0.75]], 20), CREAM, x, y, z), put(lathe([[0, h * 0.62], [R * 1.35, h * 0.62], [R * 1.5, h * 0.7], [R * 1.2, h * 0.98], [R * 0.6, h * 1.14], [0, h * 1.18]], 26), [RED, 0xc8703a, 0x7a4f9a][i % 3], x, y, z)); for (let k = 0; k < 11; k++) { const a = k * 2.4, d = R * (0.35 + 0.85 * ((k * 7) % 11) / 11); small.push(put(ball(R * 0.13, 8), CREAM, x + Math.sin(a) * d, y + h * (1.16 - 0.2 * (d / R) ** 2), z + Math.cos(a) * d, { sy: 0.5 })); } const f = Math.atan2(px - x, pz - z); lit.push(put(cushion(R * 0.36, h * 0.24, 2, 1), 0xffd070, x + Math.sin(f) * R * 0.57, y + h * 0.4, z + Math.cos(f) * R * 0.57, { ry: f }), put(cushion(R * 0.2, h * 0.12, 2, 1), 0xffd070, x + Math.sin(f + 0.9) * R * 0.55, y + h * 0.52, z + Math.cos(f + 0.9) * R * 0.55, { ry: f + 0.9 })); });
    lit.push(put(cyl(62, 62, 1, 48), 0x5ab8d8, px, Y + 1.2, pz)); for (let k = 0; k < 30; k++) { const a = k / 30 * TAU; small.push(put(ball(r(6, 11), 9), [STONE, 0x8f8a96][k % 2], px + Math.sin(a) * 67, Y + 1, pz + Math.cos(a) * 67, { sy: 0.7 })); } for (let k = 0; k < 11; k++) { const a = r(0, TAU), d = r(16, 52); small.push(put(cyl(8, 8, 0.8, 12), MOSS, px + Math.sin(a) * d, Y + 2.2, pz + Math.cos(a) * d)); }
    // Flowers as high as a gnome, and standing stones in a ring that glow at the foot
    for (let k = 0; k < 260; k++) { const a = r(0, TAU), d = r(90, 560), x = gx + Math.sin(a) * d, z = gz + Math.cos(a) * d; if (Math.hypot(x - TREE.at[0], z - TREE.at[1]) < 250 || (Math.abs(x) < 40 && z > gz)) continue; const y = ground(x, z), c = [0xe8b0e0, 0x9ad0ff, 0xfff0a0, 0xffffff][k % 4], h = r(8, 26); small.push(put(cyl(0.8, 1, h, 5), MOSS, x, y + h / 2, z)); (k % 3 ? small : lit).push(put(ball(4.4, 8), c, x, y + h, z, { sy: 0.7 })); }
    for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * TAU; if ([0, 1.25, -1.25, Math.PI].some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.24)) continue; const x = gx + Math.sin(a) * 236, z = gz + Math.cos(a) * 236, h = 62 + 18 * Math.sin(k * 3); big.push(put(cushion(30, h, 18, 7), k % 2 ? STONE : 0x8f8a96, x, Y + h / 2 - 4, z, { ry: a, rz: 0.06 * Math.sin(k) })); lit.push(put(cushion(9, 16, 1.2, 0.5), 0x7af0e0, x - Math.sin(a) * 9.6, Y + h * 0.55, z - Math.cos(a) * 9.6, { ry: a })); }
    // Lanterns of dew hang from the roots
    ROOTS.slice(0, 6).forEach((o, i) => { for (let k = 1; k < 6; k++) { const [x, y, z, R] = rootAt(o, 0.2 + k * 0.12), low = ground(x, z), s = i % 2 ? -1 : 1, X = x + s * (R + 5), l = Math.min(34, (y - low) * 0.7); if (l < 12) continue; small.push(put(cyl(0.7, 0.7, l, 4), BARK2, X, y - l / 2 + 8, z)); lit.push(put(ball(5.5, 10), k % 2 ? 0xfff0a0 : 0x9affe8, X, y - l + 6, z, { sy: 1.3 })); } });
}
/** The passes: old books piled up on both sides, one across; and a root of the tree over the second. */
function passes(big) {
    const P = PASSES[0], book = (x, y, z, w, h, d, c, ry) => { const t = inside(big, x, y, z, { ry }); t(plank(w, h * 0.12, d), c, 0, h * 0.44); t(plank(w, h * 0.12, d), c, 0, -h * 0.44); t(plank(w * 0.94, h * 0.78, d * 0.94), 0xe8dcc0, w * 0.01); t(cyl(h / 2, h / 2, d, 12), c, -w / 2, 0, 0, { rx: Math.PI / 2, sx: 0.5 }); for (const q of [-0.3, 0.3]) t(plank(1.6, h * 0.98, 7), BRASS, -w / 2 - h * 0.24, 0, d * q); };
    for (const s of [-1, 1]) for (let k = 0, y = 70; k < 5; k++) { const h = [54, 38, 48, 36, 42][k]; book(s * (P.half + 78 + 9 * Math.sin(k * 2.6)), y + h / 2, P.z + 8 * Math.sin(k * 4), 168 - 6 * (k % 3), h, 214 - 10 * (k % 2), [0x7a2f34, 0x2f4f7a, 0x4a6a3c, 0x8a6a2c, 0x5a3a6a][(k + (s > 0 ? 2 : 0)) % 5], (s > 0 ? Math.PI : 0) + 0.12 * Math.sin(k * 3.1)); y += h; }
    book(0, P.high + 120, P.z, 2 * P.half + 190, 56, 190, 0x7a2f34, 0.05);
    big.push(put(tube(archOf(PASSES[1]).map(([x, y, z]) => [x, y, z]), 46, 40, 10), BARK, 0, 0, 0), put(tube(archOf(PASSES[1]).map(([x, y, z], k) => [x, y + 34 * Math.sin(k * 0.9), z + 42 * Math.cos(k * 0.9)]), 17, 48, 7), BARK2, 0, 0, 0));
}

/** Less fog than the land has: the tree is seen from the other end of the valley. */
function clearer(material, share) {
    material.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `float fogFactor = 1.0 - exp(-fogDensity * fogDensity * ${share.toFixed(3)} * vFogDepth * vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);`); };
    material.customProgramCacheKey = () => `clearer${share}`; return material;
}
function tree(group) {
    const [x, z] = TREE.at, Y = TREE.foot, R = TREE.r, H = TREE.high - Y, r = stream(71), wood = [], lit = [], at = inside(wood, x, Y, z), leaves = [], lamps = [];
    // The trunk: plaited out of many; its light runs up between the strands
    at(lathe([[R + 66, -20], [R + 20, 60], [R - 10, 190], [R - 22, 480], [R - 18, H * 0.9], [R + 6, H * 1.12], [R - 40, H * 1.45]], 44), BARK2);
    for (let k = 0; k < 15; k++) { const a0 = k / 15 * TAU, pts = Array.from({ length: 13 }, (_, i) => { const u = i / 12, a = a0 + u * 2.1 + 0.12 * Math.sin(i * 2 + k), q = (R - 14) * (1 + 0.5 * (1 - u) ** 5) + 8; return [Math.sin(a) * q, -20 + u * H * 1.3, Math.cos(a) * q]; }); at(tube(pts, 21 + 7 * (k % 3), 48, 8), k % 2 ? BARK : 0x7d7280); if (k % 2 === 0) lit.push(put(tube(pts.map(([u, y, w]) => { const a = Math.atan2(u, w) + 0.21, q = Math.hypot(u, w) + 3; return [Math.sin(a) * q, y, Math.cos(a) * q]; }), 4, 48, 5), k % 4 ? 0x7af0e0 : 0xb8ffd8, x, Y, z)); }
    for (const o of ROOTS) { const pts = Array.from({ length: 13 }, (_, k) => rootAt(o, k / 12)); for (let k = 0; k < 12; k += 3) { const some = pts.slice(k, k + 4), w = some[0][3]; wood.push(put(tube(some.map(([a, y, b]) => [a, y, b]), 1, 9, 10), BARK, 0, 0, 0)); taper(wood.at(-1).geo, some, w); } for (const s of [-1, 1]) { const side = pts.map(([a, y, b, w], k) => [a + Math.sin(k * 0.8 + s) * w * 0.7, y + Math.cos(k * 0.8 + s * 2) * w * 0.55, b + Math.cos(k * 0.8 + s) * w * 0.7]); wood.push(put(tube(side, o.w * 0.24, 26, 6), BARK2, 0, 0, 0)); } }
    // The branches, and on them clouds of leaves that shine by themselves
    const wide = TREE.wide, crown = TREE.top - Y;
    for (let k = 0; k < 19; k++) { const a = k * 2.4, l = r(0.55, 1) * wide * 0.86, up = r(50, 260), y = H * 0.84 + k * 17, s = Math.sin(a), c = Math.cos(a); at(tube([[s * 60, y - 120, c * 60], [s * l * 0.36, y - 10, c * l * 0.36], [s * l * 0.7, y + up * 0.55, c * l * 0.7], [s * l, y + up, c * l]], 36 - k * 0.9, 18, 8), k % 2 ? BARK : BARK2); for (let j = 0; j < 17; j++) { const q = r(0.42, 1.12), d = r(0, 160), b = r(0, TAU); leaves.push([x + s * l * q + Math.sin(b) * d, Y + y + up * q + r(-30, 110), z + c * l * q + Math.cos(b) * d, r(0, TAU), r(58, 118), r(32, 62), r(58, 118), [0x3f9a86, 0x58b08a, 0x2f7f8a, 0x86c890, 0x4a8fb0][j % 5]]); } for (let j = 0; j < 7; j++) { const q = r(0.4, 1), len = r(60, 230), u = [s * l * q, y + up * q - 14, c * l * q]; at(cyl(1.4, 1.4, len, 4), BARK2, u[0], u[1] - len / 2, u[2]); lamps.push([x + u[0], Y + u[1] - len, z + u[2], 0, 11, 14, 11, j % 2 ? 0xfff0a0 : 0x9affe8]); } }
    for (let k = 0; k < 120; k++) { const a = r(0, TAU), d = wide * 0.8 * Math.sqrt(r(0, 1)); leaves.push([x + Math.sin(a) * d, Y + crown - 190 + 230 * Math.sqrt(1 - (d / wide) ** 2) + r(-60, 30), z + Math.cos(a) * d, r(0, TAU), r(76, 140), r(40, 74), r(76, 140), [0x58b08a, 0x86c890, 0x9ad8a0, 0x4a9fa0][k % 4]]); }
    const top = many(group, new THREE.IcosahedronGeometry(1, 1), {}, leaves); top.material.dispose(); top.material = clearer(new THREE.MeshStandardMaterial({ flatShading: true, emissive: 0x14423e, roughness: 0.8 }), 0.22); top.castShadow = false;
    const bulbs = many(group, new THREE.SphereGeometry(1, 10, 8), {}, lamps); bulbs.material.dispose(); bulbs.material = clearer(new THREE.MeshBasicMaterial(), 0.15); bulbs.castShadow = bulbs.receiveShadow = false;
    lit.push(put(new THREE.OctahedronGeometry(46).scale(0.7, 1.7, 0.7), 0xeafff0, x, TREE.high, z + R + 36)); at(tube([[-46, H - 100, R - 16], [-56, H, R + 32], [0, H + 104, R + 46], [56, H, R + 32], [46, H - 100, R - 16]], 9, 26, 8), BARK); // the light they all want, in a hollow
    const trunk = new THREE.Mesh(bake(wood), clearer(kitMaterial({ flatShading: false, metalness: 0, roughness: 0.85 }), 0.22)); trunk.castShadow = trunk.receiveShadow = true; group.add(trunk);
    group.add(new THREE.Mesh(bake(lit), clearer(new THREE.MeshBasicMaterial({ vertexColors: true }), 0.15)));
}
/** A tube of radius 1 swollen to the radii of `pts` ([x, y, z, r]) along its length. */
function taper(geo, pts) {
    const p = geo.attributes.position, curve = geo.parameters.path, n = geo.parameters.tubularSegments, m = geo.parameters.radialSegments + 1, c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / m) / n, k = Math.min(pts.length - 1.001, u * (pts.length - 1)), j = Math.floor(k), w = pts[j][3] + (pts[j + 1][3] - pts[j][3]) * (k - j); curve.getPointAt(u, c); p.setXYZ(i, c.x + (p.getX(i) - c.x) * w, c.y + (p.getY(i) - c.y) * w, c.z + (p.getZ(i) - c.z) * w); }
}

let regions = [];
export function lookFrom(x, z) { regions.forEach((g, i) => { g.visible = Math.hypot(x - CAMPS[i].at[0], z - CAMPS[i].at[1]) < NEAR; }); }
export const buildRaid = arena => {
    const group = new THREE.Group(); group.name = 'toybox:raid'; camera.far = 9000; camera.updateProjectionMatrix(); group.userData.floor = arena.floor; // (far: the tree is seen from the other end)
    regions = CAMPS.map(({ id }) => { const g = new THREE.Group(); g.name = id; g.userData.floor = arena.floor; group.add(g); return g; });
    buildLand(group, regions);
    const mesh = (to, parts, look) => { if (!parts.length) return; const m = new THREE.Mesh(bake(parts), look.basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : kitMaterial({ flatShading: false, metalness: 0, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = !look.basic; to.add(m); };
    [fortress, village, grove].forEach((make, i) => { const o = bins(); make(o); if (i === 1) passes(o.big); mesh(group, o.big, { roughness: 0.85 }); mesh(regions[i], o.small, { roughness: 0.85 }); mesh(group, o.gold, { roughness: 0.28, metalness: 0.55 }); mesh(group, o.lit, { basic: true }); });
    tree(group);
    const lights = [{ at: [TREE.at[0], C.top + 4, TREE.at[1] + 300], w: 1100, h: 700, color: 0x4affd8, k: 0.26, rx: -Math.PI / 2 }, { at: [TREE.at[0], TREE.high, TREE.at[1] + TREE.r + 80], w: 700, h: 700, color: 0xa0ffe0, k: 0.6 }, { at: [TIN.fire[0], A.top + 2, TIN.fire[1]], w: 190, h: 190, color: 0xffa040, k: 0.5, rx: -Math.PI / 2 }, { at: [GROVE.pond[0], C.top + 3, GROVE.pond[1]], w: 230, h: 230, color: 0x60d0ff, k: 0.4, rx: -Math.PI / 2 }];
    group.add(glows(lights));
    return { group, blades: null };
};
