/**
 * The lake at grandpa's jetty: a morning on the water, and what lies under it. Here are the jetty and the rowing boat, and where it all comes together.
 * The banks are lakeShore.js, the things on the bed lakeBed.js, the water lakeWater.js, the pictures lakePaint.js; what lives there is lakeLife.js, what
 * moves in the mission lakeModels.js; the solids and the measures they all follow are in lakeMap.js.
 *
 *   buildLake   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the bed of the lake. Nothing three.js is built when this module loads.
 */
import { kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { contactShadows, cyl, stream, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { capture, shiny } from './bathroomShine.js';
import { woodGrain } from './grainKit.js';
import { pebbles, sunken } from './lakeBed.js';
import { LAKE, LAKE_MAP } from './lakeMap.js';
import { PICS, rind } from './lakePaint.js';
import { buildShore, height } from './lakeShore.js';
import { lakeWater, reflectShore, wet } from './lakeWater.js';
import { halves, lists, piece, pictures } from './lookKit.js';

const TAU = Math.PI * 2, W = LAKE.water, OAK = 0x94714c, INK = 0x2b2e32, RED = 0xb8402e, BRASS = 0xc09a48, WHITE = 0xece6d6, TEAL = 0x4f8a84, STEEL = 0xa4aeb4, ROPE = 0xcab684, GREEN = 0x3c6a4c;
const both = fn => { for (const s of [-1, 1]) fn(s); }, lay = { rx: Math.PI / 2 };

function jetty(L) {
    const r = stream(7), fine = quality().detail, t = piece(L, 0, 0, 0), n = (a, b) => (fine ? a : b);
    for (let i = 0; i < 40; i++) { const z = -378 - i * 19.6, x = r(-4, 4), w = 220 + r(-7, 7), a = r(-0.012, 0.012), b = r(-0.006, 0.006); t.w(cushion(w, 9, 17.4, 2.2), i === 23 ? 0xc8a070 : [0xa39b8a, 0xb0a590, 0x948c7c, 0xa8a08c][i % 4], x, 381, z, { ry: a, rz: b }); if (fine) for (const q of [-84, 0, 84]) for (const e of [-4, 4]) t.s(new THREE.CylinderGeometry(1.5, 1.5, 0.8, 5), 0x6a5a4c, q + r(-1, 1), 385.8, z + e); } // (one plank is new)
    for (const x of [-84, 0, 84]) t.w(cushion(12, 11, 780, 2), 0x85755e, x, 370, -760); for (const z of LAKE.posts) t.w(cushion(214, 14, 11, 2), 0x85755e, 0, 357, z + 20);
    // Posts: silver above, black and green where the water stands, a slimy beard below it
    for (const z of LAKE.posts) both(s => { const x = s * 92; t.w(cyl(15, 15.6, 62, n(16, 9)), 0xa0917a, x, 355, z); t.w(cyl(15.9, 16.4, 46, n(16, 9)), 0x4e5638, x, 302, z); t.w(cyl(16, 17, 282, n(16, 9)), 0x746a50, x, 139, z); t.w(cyl(13.4, 15.4, 4, n(16, 9)), 0xb7a888, x, 388, z); t.m(new THREE.TorusGeometry(16.2, 2.2, 5, n(18, 9)), ROPE, x, 340, z, { ...lay, ry: 0.1 }); for (let i = 0; i < n(13, 4); i++) { const a = r(0, TAU), l = r(20, 62); t.m(tube([[x + Math.sin(a) * 16, 318, z + Math.cos(a) * 16], [x + Math.sin(a) * 20, 318 - l * 0.6, z + Math.cos(a) * 20], [x + Math.sin(a) * 18, 318 - l, z + Math.cos(a) * 18]], 1.9, 4, 4), [0x6a8240, 0x587238, 0x7c9248][i % 3]); } });
    // The ladder a swimmer would take; a cleat, its rope to the raft, and what is left of it in a coil
    both(s => t.s(tube([[-60 + s * 20, 388, -392], [-60 + s * 20, 424, -376], [-60 + s * 20, 412, -358], [-60 + s * 20, 250, -356], [-60 + s * 20, 120, -356]], 3, 26, n(8, 5)), STEEL)); for (let i = 0; i < 8; i++) t.s(cushion(38, 3, 8, 1), 0x8e989e, -60, 140 + i * 33, -356);
    t.s(cushion(34, 6, 8, 2), INK, 92, 395, -470); both(s => t.s(cyl(3, 4, 8, 8), INK, 92 + s * 6, 389, -470)); t.m(tube([[90, 394, -473], [98, 398, -466], [88, 398, -474], [104, 388, -456], [122, 352, -430], [150, 334, -400]], 2.2, 26, 6), ROPE); for (let i = 0; i < n(5, 2); i++) t.m(new THREE.TorusGeometry(20 - i * 3, 2.5, 6, n(26, 14)), i % 2 ? 0xbfaa78 : ROPE, 72, 388.4 + (i % 2) * 1.6, -512, lay);
    // Where he sits: a stool with a cushion, his hat on it with a jay's feather and two flies in the band
    let o = piece(L, 10, 386, -640, { ry: 0.3 }); o.w(lathe([[0, 53], [36, 53], [39, 55], [39, 60], [36, 62], [0, 62]], n(28, 14)), 0xb48a5a); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; o.w(cyl(3.6, 5, 60, 9), OAK, Math.sin(a) * 26, 27, Math.cos(a) * 26, { rx: Math.cos(a) * -0.16, rz: Math.sin(a) * 0.16 }); o.w(cyl(2, 2, 44, 6), 0x85643f, Math.sin(a + TAU / 6) * 12, 22, Math.cos(a + TAU / 6) * 12, { rz: Math.PI / 2, ry: a + TAU / 6, order: 'YXZ' }); } o.m(cushion(60, 7, 60, 3.4, 3), 0xa8503c, 0, 64, 0, { ry: 0.3 }); for (let i = 0; i < n(5, 0); i++) o.m(cushion(3, 8, 61, 1.4, 3), 0xe0c890, -22 + i * 11, 64, 0, { ry: 0.3 });
    o = piece(L, 10, 458, -640, { ry: 0.6, rx: 0.05 }); o.m(lathe([[0, 20], [13, 21], [19, 19], [22, 8], [23, 2], [34, 0], [45, 3], [45, 4.4], [34, 1.6], [22, 4], [0, 6]], n(34, 18)), 0xd6bd7c); for (let i = 0; i < n(7, 0); i++) o.m(new THREE.TorusGeometry(25 + i * 3, 0.5, 3, 34), 0xb89a58, 0, 2.2 + Math.max(0, i - 3) * 0.7, 0, lay); o.m(lathe([[23.2, 2.4], [22.8, 9.4]], n(30, 16)), 0x7a3a2c); o.m(profile([[0, 0], [4, 3], [4, 20], [0, 30], [-2, 18]], 0.6), 0x4a86ae, 22, 8, 6, { rz: -0.5, ry: -0.5 }); for (const a of [0.6, 1.1]) { o.m(ball(2, 6), a > 1 ? RED : 0xe8c050, Math.sin(a) * 24, 6, Math.cos(a) * 24); o.m(new THREE.ConeGeometry(2.4, 6, 6), WHITE, Math.sin(a) * 26, 7, Math.cos(a) * 26, { rx: 1.2, ry: a, order: 'YXZ' }); }
    // Bait: a tin with worms that know; the thermos with its cup, steaming (lakeLife.js); the tackle box, open
    o = piece(L, -66, 386, -600, { ry: 0.4 }); o.s(lathe([[0, 1], [14, 1], [17, 33], [18, 34], [16.6, 34], [13, 4], [0, 4]], n(26, 14)), 0x5f88a0); o.s(tube([[-17, 31, 0], [-13, 44, 14], [0, 49, 19], [13, 44, 14], [17, 31, 0]], 1.1, 16, 5), STEEL); o.m(cyl(15, 15, 2, n(20, 10)), 0x4e3a28, 0, 26, 0); o.stick('worms', 23, 14, 0, 17, 16.4, { bend: 16.4, rx: -0.09 }); for (let i = 0; i < n(7, 3); i++) { const a = i * 2.4; o.p(tube([[Math.cos(a) * 7, 26, Math.sin(a) * 7], [Math.cos(a) * 9 + 2, 32, Math.sin(a) * 6], [Math.cos(a + 1) * 8, 29, Math.sin(a + 1) * 9]], 1.3, 8, 6), i % 2 ? 0xc87c74 : 0xd8948a); }
    o = piece(L, 78, 386, -700, { ry: -0.5 }); o.p(lathe([[0, 0], [11, 0], [11.4, 2], [11.4, 44], [9, 48], [0, 48]], n(24, 12)), GREEN); o.stick('flask', 34, 19, 0, 24, 11.7, { bend: 11.7 }); o.s(new THREE.TorusGeometry(11.5, 1, 5, n(24, 12)), STEEL, 0, 44, 0, lay); o.p(lathe([[0, 48], [8.6, 48], [9, 49], [8, 60], [0, 61]], n(20, 10)), RED); o.p(lathe([[0, 0], [7, 0], [9, 12], [8.2, 12], [6.4, 1.4], [0, 1.4]], n(20, 10)), RED, 30, 0, 10); o.p(cyl(7.8, 7.6, 0.6, n(18, 9)), 0x5a3018, 30, 8.6, 10); o.p(tube([[38, 9, 10], [43, 8, 10], [42, 2, 10], [37.4, 2.6, 10]], 1.1, 10, 5), RED);
    o = piece(L, -58, 386, -760, { ry: -0.25 }); const box = (w, h, d, x, y, z, c, q = {}) => o.p(cushion(w, h, d, 2), c, x, y, z, q); box(68, 3, 36, 0, 1.6, 0, 0x9c3426); both(s => { box(68, 20, 2.4, 0, 12, s * 17, RED); box(2.4, 20, 36, s * 33, 12, 0, RED); }); box(68, 3, 36, 0, 41, -25, RED, { rx: 1.35 }); o.stick('tackle', 30, 9, 0, 12, 18.6); o.s(cushion(11, 7, 2, 1), BRASS, 24, 19, 18.6); both(s => o.s(cyl(0.9, 0.9, 20, 5), STEEL, s * 32, 30, -14, { rx: 0.6 })); box(62, 2, 15, 0, 25, 2, 0xe0d0a8); for (let i = 0; i < n(8, 3); i++) { const x = -26 + i * (fine ? 7.4 : 22), c = [0xe8b83a, RED, 0x5f9ab0, 0x7aa04a][i % 4]; o.p(ball(2.9, 8), c, x, 28, 2, { sz: 2 }); o.s(new THREE.TorusGeometry(2, 0.5, 4, 8, 4), STEEL, x, 27, 9); } o.p(cyl(9, 9, 7, n(18, 9)), 0xd8dcd8, -18, 9, -4); o.p(cyl(5, 5, 9, n(14, 8)), 0x6a9ab0, -18, 9, -4);
    // The rod on its stand, bent over the deepest part; the reel and the bell are among the moving things
    const [rx, ry, rz] = LAKE.rod.foot, [tx, ty, tz] = LAKE.rod.tip, at = k => [rx + (tx - rx) * k, ry + 34 + (ty - ry - 34) * (1 - (1 - k) ** 1.7), rz + (tz - rz) * k], parts = n(10, 6); for (let i = 0; i < parts; i++) { const a = i / parts, b = (i + 1) / parts; (i ? t.p : t.m)(tube([at(a), at((a + b) / 2), at(b)], 5.2 - a * 4.1, 6, n(9, 6)), i ? (i % 2 ? 0x7c3f22 : 0x8a4a28) : 0xb98a5a); const q = at(b); if (i < parts - 1 || !fine) t.s(new THREE.TorusGeometry(6.6 - a * 4, 0.9, 5, n(16, 9)), STEEL, q[0], q[1] - 6 + a * 3, q[2], { rx: 0.7 }); t.p(cyl(5.6 - a * 4, 5.6 - a * 4, 4, 8), 0xd8b04a, q[0], q[1], q[2], { rx: 0.7 }); }
    both(s => t.s(tube([[rx + s * 26, 386, rz - 16], [rx + s * 4, 418, rz]], 2.6, 3, 6), 0x7c868c)); t.s(cyl(3, 3, 40, 8), 0x7c868c, rx, 404, rz + 14, { rx: -0.3 }); t.s(new THREE.TorusGeometry(9, 2.4, 6, 14, Math.PI), INK, rx, 420, rz + 4, { rz: Math.PI });
    if (!fine) return;
    // A paper to read when nothing bites, a stone on it; a sandwich; a lantern from the night before; the rules of the house
    o = piece(L, -6, 386, -560, { ry: -0.3 }); o.stick('paper', 54, 37, 0, 1.3, 0, { rx: -Math.PI / 2 }); o.m(cushion(55, 1, 38, 0.3), 0xdcd6c6, 0, 0.5, 0); o.m(ball(7, 9), 0x8c8c84, 16, 4, -6, { sy: 0.6 });
    o = piece(L, 54, 386, -590, { ry: 0.5 }); o.m(cushion(34, 0.8, 30, 0.3), 0xf0ece0, 0, 0.5, 0); for (const [y, c, h] of [[3, 0xc8925a, 4], [5.8, 0x86a84c, 1.4], [7, 0xe8c04a, 1.6], [8.4, 0xc86a54, 1.6], [11, 0xd09c62, 4]]) o.m(profile([[-11, -9], [11, -9], [-11, 11]], h), c, c === 0x86a84c ? 1 : 0, y, 0, lay);
    o = piece(L, -86, 386, -690, { ry: 0.5 }); o.p(lathe([[0, 0], [11, 0], [12, 3], [9, 8], [6, 10]], 18), GREEN); o.g(lathe([[6, 10], [9.6, 18], [9, 28], [6, 34]], 16), 0xe8f0e8); o.p(lathe([[7, 34], [10, 36], [5, 43], [0, 44]], 18), GREEN); both(s => o.s(cyl(0.9, 0.9, 34, 5), STEEL, s * 11, 20, 0)); o.s(tube([[-11, 36, 0], [-9, 54, 0], [9, 54, 0], [11, 36, 0]], 0.9, 14, 5), STEEL); o.p(cyl(1.6, 1.6, 7, 6), 0x3a302a, 0, 13, 0);
    o = piece(L, 130, height(130, -1170), -1170, { ry: 0.18 }); both(s => o.w(cushion(8, 128, 8, 2), 0x8a7050, s * 46, 52, -4)); o.w(cushion(116, 74, 5, 2), 0x9a7c58, 0, 84, 0); o.w(cushion(126, 7, 14, 2), 0x7c6244, 0, 124, 0); o.stick('board', 106, 67, 0, 84, 3.2);
}

/** A hull out of overlapping planks: at(u, v) for its outside, u along it −1 … 1, v from keel to gunwale 0 … 1. */
function rowboat(L) {
    const [bx, bz] = LAKE.rowboat, fine = quality().detail, t = piece(L, bx, 0, bz), cols = fine ? 22 : 12, rows = 6, wide = (u, v) => 58 * (1 - Math.max(0, u) ** 2.6 * 0.96 - Math.max(0, -u) ** 3 * 0.34) * (0.42 + 0.58 * v ** 0.55), rise = (u, v) => 305 + v * 57 + (4 + 11 * v) * u * u + (u > 0 ? 9 * v * u ** 3 : 0);
    both(s => { for (let j = 0; j < rows; j++) { const pos = [], index = [], lap = 2.2; for (let i = 0; i <= cols; i++) { const u = i / cols * 2 - 1; for (const [v, o] of [[j / rows, lap], [(j + 1.12) / rows, 0], [(j + 1.12) / rows, -2.6], [j / rows, -2.6]]) pos.push(s * Math.max(0.5, wide(u, Math.min(v, 1.02)) + o), rise(u, Math.min(v, 1.02)), u * 122); } for (let i = 0; i < cols; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; index.push(...(s > 0 ? [a, b, a + 4, b, b + 4, a + 4] : [a, a + 4, b, b, a + 4, b + 4])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); const flat = g.toNonIndexed(); flat.computeVertexNormals(); t.w(flat, j === rows - 1 ? WHITE : j === 0 ? 0x8c4634 : j % 2 ? TEAL : 0x5a968f); }
        t.w(tube(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [s * (wide(u, 1) + 1), rise(u, 1) + 1, u * 122]; }), 3, cols, 6), 0xb98d5a); });
    const stern = []; for (const s of [-1, 1]) for (let j = 0; j <= 5; j++) { const v = s < 0 ? j / 5 : 1 - j / 5; stern.push([s * wide(-1, v), rise(-1, v)]); } t.w(profile(stern, 5), 0x5a968f, 0, 0, -120); t.stick('duck', 44, 13.5, 0, 352, -123, { ry: Math.PI }); t.w(cushion(8, 50, 9, 3), 0xb98d5a, 0, 352, 121, { rx: 0.2 }); t.w(cushion(6, 8, 240, 2), 0x8c4634, 0, 303, -2);
    for (let i = 0; i < 9; i++) { const u = -0.82 + i * 0.19; t.w(tube([[-wide(u, 0.96) + 2, rise(u, 0.96), u * 122], [-wide(u, 0.35) + 3, rise(u, 0.35) + 2, u * 122], [0, rise(u, 0) + 3, u * 122], [wide(u, 0.35) - 3, rise(u, 0.35) + 2, u * 122], [wide(u, 0.96) - 2, rise(u, 0.96), u * 122]], 2, fine ? 14 : 8, 4), 0xa47c50); } for (let i = 0; i < 5; i++) t.w(cushion(10, 3, 176, 1), [0x9c7850, 0xa8845a][i % 2], -24 + i * 12, 314, -8);
    for (const [z, w] of [[-62, 96], [26, 104]]) { t.w(cushion(w, 5, 27, 2), 0xbd9460, 0, 343, z); both(s => t.w(cushion(5, 22, 18, 2), 0x94704a, s * (w / 2 - 14), 332, z)); }
    both(s => t.s(new THREE.TorusGeometry(4.6, 1.3, 6, 14, Math.PI * 1.5), BRASS, s * 57, 373, 8)); t.w(tube([[8, 349, -92], [34, 364, 10], [60, 377, 92]], 3, 8, 8), 0xd6b685); t.w(profile([[-4, 0], [4, 0], [9, 22], [9, 54], [0, 60], [-9, 54], [-9, 22]], 2.4), 0xd6b685, 59, 377, 90, { rx: Math.PI / 2 + 0.06, ry: 0, rz: -0.28 }); t.w(cyl(3, 3, 168, 8), 0xc9a877, -26, 349, -4, { rx: Math.PI / 2, rz: 0.06 }); t.m(new THREE.TorusGeometry(3.6, 1.6, 5, 12), 0x5a3a28, 33, 364, 8, { rx: 0.3 });
    t.p(lathe([[0, 0], [6.4, 0], [7.2, 11], [6.4, 11], [5.6, 1], [0, 1]], 14), RED, -14, 320, 62, { rz: 1.35 }); for (let i = 0; i < 3; i++) t.m(new THREE.TorusGeometry(13 - i * 2, 2, 5, 18), ROPE, 2, 319 + i * 3, 84, lay); both(s => t.p(cushion(34, 9, 30, 4, 2), s < 0 ? 0xd8742c : 0xe08a3c, 4 + s * 3, 350 + s * 1 + 1, -62, { ry: s * 0.2 })); // (the life jackets make a good seat)
    t.s(tube([[0, 340, 124], [10, 200, 150], [26, 6, 170]], 1.5, 18, 5), 0x8a8478); const a = piece(L, bx + 28, 4, bz + 176, { rz: 0.9, ry: 0.4 }); a.s(cyl(3.6, 4.4, 62, 10), 0x6a645c, 0, 30, 0); a.s(tube([[-30, 18, 0], [-18, 2, 0], [0, -3, 0], [18, 2, 0], [30, 18, 0]], 4, 16, 7), 0x6a645c); both(s => a.s(new THREE.ConeGeometry(7, 13, 5), 0x6a645c, s * 31, 21, 0, { rz: -s * 0.6 })); a.s(new THREE.TorusGeometry(7, 2, 6, 16), 0x6a645c, 0, 66, 0); a.s(cyl(2.4, 2.4, 34, 8), 0x6a645c, 0, 54, 0, { rx: Math.PI / 2 });
}

export function buildLake(arena) {
    const group = new THREE.Group(), L = lists(); group.name = 'toybox:lake'; buildShore(group, L);
    jetty(L); rowboat(L); sunken(L); pebbles(group);
    const sides = { side: THREE.DoubleSide }, grain = woodGrain(), kit = (key, o, k) => wet(shiny(kitMaterial({ flatShading: false, metalness: 0, ...sides, ...o }), k), key); grain.colorSpace = THREE.NoColorSpace;
    group.add(...halves(L.wood, wet(new THREE.MeshLambertMaterial({ map: grain, vertexColors: true, ...sides }), 'wood'), 130), ...halves(L.matt, wet(new THREE.MeshLambertMaterial({ map: rind(), vertexColors: true, ...sides }), 'matt'), 90), ...halves(L.paint, kit('paint', { roughness: 0.34 }, 0.34), 1), ...halves(L.metal, kit('metal', { roughness: 0.36, metalness: quality().detail ? 0.7 : 0.15 }, 1), 1));
    const glass = halves(L.glass, kit('glass', { roughness: 0.06, transparent: true, opacity: 0.34, depthWrite: false }, 0.9), 1, false), flat = pictures(L.flat, PICS); wet(flat.material, 'flat'); for (const m of glass) m.renderOrder = 0.5;
    group.add(...glass, ...halves(L.lamp, new THREE.MeshBasicMaterial({ vertexColors: true }), 1, false), flat, contactShadows(arena.solids.filter(s => ['tyre', 'can', 'log', 'boot', 'barrel'].includes(s.id))));
    reflectShore(group); capture(group, LAKE_MAP.sky, [], [], { from: [0, W + 120, -200], sharp: false });
    group.add(lakeWater((x, z) => W - height(x, z)));
    return { group, blades: null };
}
