/**
 * The road rug's room as it stands before anything moves. What is in it is put together here and in the files beside it: rugShell.js the room, rugTown.js
 * the town on the rug, rugClutter.js what lies about, rugPaint.js what is painted; here the books that are the wall, the ramps, the den, and the big
 * things round the edge. What moves is in rugModels.js; the solids and the measures all follow are in rugMap.js.
 *
 *   buildRug   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * The parts go into the lists of lookKit.js by what they are made of, and one more, `cloth`, with a weave. On the graphics level "low" round things have
 * fewer corners and the smallest are left out (planetariumShapes.js). Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { block, cloth, contactShadows, inside, noise, stream } from '../../world/roomKit.js';
import { capture, shiny } from './bathroomShine.js';
import { grit } from './classroomPaint.js';
import { weave, woodGrain } from './grainKit.js';
import { halves, lists, pictures, piece } from './lookKit.js';
import { ball, both, cushion, cyl, fine, hoop, lathe, n, rich, rod } from './planetariumShapes.js';
import { CLOTHS, PAINTS, book, clutter } from './rugClutter.js';
import { HALL, PILE, RAMPS, RUG_MAP, SOFA, WALL } from './rugMap.js';
import { PICS, page } from './rugPaint.js';
import { buildShell } from './rugShell.js';
import { town } from './rugTown.js';

const TAU = Math.PI * 2, PINE = 0xd8b27c, OAK = 0xb08250, CREAM = 0xeadfc2, PAPER = 0xe8dcc0, BRASS = 0xc9a052, STEEL = 0xb0b8be, [RED, YELLOW, BLUE, GREEN, , TEAL] = PAINTS;

// --- Books, rulers, the den -------------------------------------------------------------------------------------------------------
function books(L) {
    const r = stream(23), top = WALL.h - 4; let i = 0;
    both(s => {
        for (let x = WALL.gate; x < HALL.x - 6; i++) { const w = Math.min(r(15, 27), HALL.x - x); book(L, s * (x + w / 2), 0, WALL.z, w - 0.8, top - r(0, 6), WALL.d - r(0, 5), i, Math.PI); x += w; }
        const long = HALL.x - WALL.gate - 2, t = piece(L, s * (WALL.gate + (HALL.x - WALL.gate) / 2), WALL.h, WALL.z); t.w(block(long, 4, WALL.d - 2), PINE, 0, -2, 0); // a slat along the top: the dominoes stand on it
        for (let k = 0; k < 3; k++) t.stick('ruler', WALL.d - 6, long / 3, (k - 1) * long / 3, 0.2, 0, { rx: -Math.PI / 2, rz: Math.PI / 2 });
    });
}
function den(L) {
    const slab = (x, y, z, w, h, d, c) => piece(L, x, y, z).m(block(w, h, d), c, 0, h / 2, 0); for (let i = 0; i < 5; i++) book(L, 575 + i * 18.5, 0, -140, 17.6, 62 - (i % 2) * 2, 15, i + 2, Math.PI); for (let i = 0; i < 6; i++) book(L, 566, 0, -135 + i * 17.4, 16.6, 62 - (i % 3), 15, i * 3 + 1, -Math.PI / 2);
    for (const y of [62, 72.2]) slab(610, y, -92, 104, 1.8, 112, 0x9a4238); slab(560, 62, -92, 4, 12, 112, 0x9a4238); slab(611, 63.8, -91, 98, 8.4, 106, PAPER); const t = piece(L, 610, 74.2, -92); t.stick('clock', 34, 34, 0, 0, 0, { rx: -Math.PI / 2, rz: Math.PI }); t.stick('sign.toys', 70, 16, 0, 0, 34, { rx: -Math.PI / 2, rz: Math.PI });
    const p = piece(L, 680, 0, -146); p.p(cushion(40, 17, 13, 3), TEAL, 0, 8.5, 0); p.s(block(38, 1, 13.4), BRASS, 0, 12, 0); p.stick('K', 12, 12, -6, 7, -6.8, { ry: Math.PI });
}
/** Rulers as ramps, a block with a letter under the upper end. */
function ramps(L) {
    RAMPS.forEach((r, i) => {
        const a = Math.atan2(r.h, r.l), len = Math.hypot(r.l, r.h) + 3, t = piece(L, r.x, 0, r.z, { ry: r.yaw }), at = (u, up) => [r.h * u / r.l + up * Math.cos(a), u - up * Math.sin(a)], [y, z] = at(r.l / 2, -2), [v, q] = at(r.l / 2, 0.25);
        t.w(block(r.w, 4, len), i === 1 ? 0xe4bc5c : PINE, 0, y, z, { rx: -a }); t.stick('ruler', r.w - 2, len - 3, 0, v, q, { rx: -Math.PI / 2 - a, ry: 0, rz: 0 });
        t.w(block(r.w - 8, r.h - 6, 14), [RED, BLUE, GREEN][i], 0, (r.h - 6) / 2, r.l - 7); const k = Math.min(r.h - 10, 26); both(s => t.stick(['A', 'five', 'M'][i], k, k, s * 13, (r.h - 6) / 2, r.l + 0.3)); both(s => t.stick(['B', 'C', 'R'][i], Math.min(k, 12), k, s * (r.w / 2 - 3.7), (r.h - 6) / 2, r.l - 7, { ry: s * Math.PI / 2 }));
    });
}
/** A pile of comics, the topmost open. */
function comics(group, L) {
    const r = stream(24); for (let i = 0, y = 0; y < PILE.h - 1; i++) { const h = Math.min(5.5, PILE.h - y), t = piece(L, PILE.x + r(-3, 3), y + h / 2, PILE.z + r(-3, 3), { ry: r(-0.09, 0.09) }); t.m(block(PILE.w - 10, h * 0.62, PILE.d - 7), PAPER); both(s => t.m(block(PILE.w - 8, h * 0.18, PILE.d - 8), PAINTS[(i * 4 + 1) % 6], 0, s * h * 0.4, 0)); y += h; }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PILE.w - 6, PILE.d - 6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: page() })); m.position.set(PILE.x, RUG_MAP.arena.floor + PILE.h + 0.5, PILE.z); m.receiveShadow = true; group.add(m);
}

// --- The big things round the edge --------------------------------------------------------------------------------------------------------
function sofa(L) {
    const t = piece(L, SOFA.x, SOFA.gap, SOFA.z), W = SOFA.w, BODY = 0x6a8fa4, SEAT = 0x7ba0b4, PIPE = 0x52778c, wide = W / 3 - 42; // only its lower half matters to a tank
    t.c(cushion(W, 62, SOFA.d, 12), BODY, 0, 31, 0); t.c(cushion(W, 186, 26, 12), BODY, 0, 97, -46); both(s => { t.c(cushion(66, 130, SOFA.d, 20), BODY, s * (W / 2 - 33), 65, 0); t.c(cyl(37, 37, SOFA.d - 2, 26), BODY, s * (W / 2 - 34), 124, 0, { rx: Math.PI / 2 }); t.c(hoop(35, 2.4, 6, 30), PIPE, s * (W / 2 - 34), 124, SOFA.d / 2 - 1); t.c(hoop(5, 4, 6, 12), PIPE, s * (W / 2 - 34), 124, SOFA.d / 2 - 2); });
    for (let i = -1; i < 2; i++) { const x = i * (wide + 4); t.c(cushion(wide, 40, SOFA.d - 2, 14, 6), SEAT, x, 80, 4); t.c(cushion(wide, 110, 40, 18, 8), SEAT, x, 152, -30, { rx: -0.08 }); if (rich) { t.c(rod([[x - wide / 2 + 10, 66, SOFA.d / 2 + 1], [x, 65, SOFA.d / 2 + 3], [x + wide / 2 - 10, 66, SOFA.d / 2 + 1]], 1.7, 10, 5), PIPE); both(s => both(q => t.c(ball(5, 9), PIPE, x + s * wide * 0.24, 152 + q * 20, -8, { sz: 0.5 }))); } }
    t.c(rod([[-W / 2 + 12, 3, SOFA.d / 2 - 2], [0, 3, SOFA.d / 2 - 1], [W / 2 - 12, 3, SOFA.d / 2 - 2]], 2, 12, 5), PIPE); both(s => { for (const z of [-34, 34]) piece(L, SOFA.x + s * (W / 2 - 26), 0, SOFA.z + z).w(rich ? lathe([[7, 0], [9, 2], [10, 20], [14, 44], [13, 52], [16, 60], [0, 60]], 20) : cyl(14, 9, 60, 20), OAK, 0, rich ? 0 : 30, 0); });
    for (const [x, c, d, rz] of [[-230, YELLOW, 0xf0e2bc, 0.2], [-140, 0xb0607a, 0xeed8c8, -0.12], [262, RED, 0xf0dfb8, -0.3]]) { const p = piece(L, SOFA.x + x, SOFA.gap + 140, SOFA.z + 6, { rx: -0.3, rz }); p.c(cushion(88, 80, 26, 20, 10), c); for (let i = -1; i < 2; i++) p.c(cushion(6, 74, 27, 3, 10), d, i * 22, 0, 0); }
    // A knitted blanket over the edge, its fringe
    const B = 78, at = (u, v) => { const x = 240 + (u - 0.5) * 2 * B + 3 * Math.sin(v * 7 + u * 3), s = v * 190, y = s < 90 ? SOFA.gap + 106 + 2 * Math.sin(u * 9) : SOFA.gap + 106 - (s - 90), z = s < 90 ? -30 + s * 1.02 : 66 + 3.4 * Math.sin(u * 15 + 1) * Math.min(1, (s - 90) / 50); return [SOFA.x + x, y, SOFA.z + z]; };
    L.cloth.push(cloth(n(28), n(26), at, (u, v) => { const a = Math.floor(u * 6) % 2, b = Math.floor(v * 8) % 2, c = a && b ? [0.78, 0.42, 0.3] : a || b ? [0.88, 0.68, 0.5] : [0.92, 0.87, 0.74], k = 0.84 + 0.12 * Math.sin(u * 15 + 1); return c.map(q => q * k); })); if (rich) for (let i = 0; i < 18; i++) { const [x, y, z] = at((i + 0.5) / 18, 1); inside(L.cloth, x, y - 6, z)(cyl(1, 1.8, 13, 5), 0xeadfc2); }
}
function drum(L) {
    const t = piece(L, -400, 0, -400); t.p(cyl(60, 60, 78, 40), RED, 0, 46, 0); t.stick('band', TAU * 60.4, 66, 0, 46, 60.4, { bend: 60.4 }); for (const y of [6, 86]) { t.p(cyl(62, 62, 11, 40), YELLOW, 0, y, 0); if (rich) both(s => t.s(hoop(62, 1, 5, 40), BRASS, 0, y + s * 5, 0, { rx: Math.PI / 2 })); } t.m(cyl(57.5, 57.5, 1.4, 36), CREAM, 0, 91.2, 0); t.stick('skin', 112, 112, 0, 92, 0, { rx: -Math.PI / 2 });
    const k = rich ? 16 : 10; for (let i = 0; i < k; i++) both(s => { const e = (i + (s < 0 ? 0.5 : 0)) / k * TAU; t.m(cyl(1.1, 1.1, 73, 5), CREAM, Math.sin(e) * 62, 46, Math.cos(e) * 62, { ry: e, rz: s * 2.6 / k }); }); for (const [x, a] of [[-10, 0.5], [16, -0.4]]) { const q = piece(L, -400 + x, 95, -400, { ry: a }); q.w(cyl(2.4, 3, 88, 9), OAK, 0, 0, 0, { rx: Math.PI / 2 }); q.w(ball(5.6, 14), OAK, 0, 0, 45, { sz: 1.3 }); }
}
function chest(L) {
    const t = piece(L, -590, 0, -560, { ry: 0.5 }); for (let j = 0; j < 4; j++) t.w(block(146, 20.4, 97), j % 2 ? PINE : 0xcca06a, 0, 11 + j * 21, 0); both(s => { t.w(block(12, 88, 101), OAK, s * 68, 44, 0); for (const y of [12, 76]) both(q => { t.s(block(16, 14, 2), BRASS, s * 67, y, q * 51); if (fine) both(e => t.s(ball(1.4, 6), 0x8a6c34, s * 67 + e * 5, y, q * 52.2)); }); t.s(hoop(11, 2, 6, 16, Math.PI), STEEL, s * 75.5, 52, 0, { ry: Math.PI / 2, rz: Math.PI }); });
    t.w(block(154, 8, 104), OAK, 0, 104, -8, { rx: -0.22 }); t.stick('sign.toys', 96, 24, 0, 54, 49); t.stick('A', 24, 24, -44, 24, 49.2, { rz: 0.2 }); t.stick('Z', 24, 24, 44, 26, 49.2, { rz: -0.15 });
    t.p(ball(22, 22), BLUE, -30, 98, 20); t.p(hoop(21.6, 2, 6, 28), CREAM, -30, 98, 20, { rx: 1.2 }); t.w(block(26, 26, 26), RED, 34, 94, 24, { rz: 0.4, ry: 0.3 }); t.c(ball(13, 14), 0xd8c4b0, 4, 100, 30); both(s => t.c(ball(6, 10), 0xd8c4b0, 4 + s * 7, 117, 28, { sy: 2.4, sx: 0.7 })); both(s => t.p(ball(1.6, 7), 0x2a2624, 4 + s * 4.6, 103, 42)); // a rabbit looks out
}
function encyclopedias(L) {
    [[1, 0.05], [0, -0.05], [2, 0.05], [4, -0.05]].forEach(([c, a], i) => { const t = piece(L, 330, 10.7 + i * 21.5, -480, { ry: 0.3 + a }), C = CLOTHS[c]; both(s => t.m(block(98, 2.6, 82), C, 0, s * 9, 0)); t.m(rich ? profile([[-9, -10.3], [-4, -10.3], [-4, 10.3], [-9, 10.3], [-12.4, 5.6], [-13.4, 0], [-12.4, -5.6]], 82) : block(6, 20.6, 82), C, rich ? -36 : -46, 0, 0); t.m(block(90, 15.4, 76), PAPER, 2, 0, 0); if (rich) for (let k = -2; k < 3; k++) t.m(block(90.6, 0.5, 76.6), 0xc8b898, 2, k * 2.8, 0); t.stick('ency', 78, 15, rich ? -49.7 : -49.3, 0, 0, { ry: -Math.PI / 2 }); });
    const t = piece(L, 348, 86, -474, { ry: 0.3 }); t.p(lathe([[0, 1], [9, 0], [10.6, 1.6], [12.2, 25], [11, 25], [9.8, 3], [0, 3]], 24), 0xe4ded0, 0, 0, 0); t.p(hoop(7, 2, 7, 18), 0xe4ded0, 14, 13, 0); t.p(cyl(10.6, 10.6, 0.8, 20), 0x6a4028, 0, 20, 0); for (let i = 0; i < 2; i++) t.p(cyl(12.1 - i * 0.5, 11.9 - i * 0.5, 1.6, 24), i ? YELLOW : BLUE, 0, 20 - i * 5, 0); // cocoa, forgotten
}
/** A wicker basket: every rod goes in front of one stake and behind the next. */
function basket(L) {
    const t = piece(L, 560, 0, -290), k = 12; t.m(cyl(52, 50, 122, 24), 0x7a5834, 0, 61, 0); for (let j = 0; j < (rich ? 11 : 8); j++) { const step = rich ? 11.4 : 15.6, q = 53.4 + 2 * Math.sin(j * 0.3), g = new THREE.TorusGeometry(q, rich ? 6.4 : 8.2, rich ? 6 : 5, fine ? 72 : rich ? 48 : 20); if (rich) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), f = 1 + 0.016 * Math.sin(a * k + j * Math.PI); p.setXY(i, x * f, y * f); } g.computeVertexNormals(); } t.w(g, j % 3 === 1 ? 0xb98a52 : 0xd0a468, 0, 7 + j * step, 0, { rx: Math.PI / 2 }); }
    t.w(hoop(55, 7, 7, 40), 0xb98a52, 0, 124, 0, { rx: Math.PI / 2 }); both(s => t.w(hoop(15, 3.6, 6, 16, Math.PI), 0xb98a52, 0, 124, s * 56)); for (const [x, y, z, r, c, d] of [[-18, 126, 12, 25, RED, CREAM], [22, 122, -10, 24, YELLOW, RED], [6, 128, 30, 18, TEAL, CREAM], [-14, 122, -24, 20, 0xc87a90, CREAM]]) { t.p(ball(r, 20), c, x, y, z); t.p(hoop(r - 0.4, 1.8, 5, 26), d, x, y, z, { rx: 1.1 + x * 0.05, ry: z * 0.06 }); } t.c(cushion(16, 56, 16, 7), 0xb88a56, 34, 142, 18, { rz: -0.4 }); t.c(ball(11, 12), 0xb88a56, 46, 172, 18); // somebody's paw
}
function teddy(L) {
    const t = piece(L, -600, 0, 640, { ry: 2.4 }), FUR = 0xbc8a54, PALE = 0xe4cba0, PAD = 0xcfa878, fur = (r, k, c, x, y, z, turn) => { const g = ball(r, k); if (rich && r > 9) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 0.985 + 0.045 * noise(p.getX(i) * 0.3 + 20, p.getY(i) * 0.3 + p.getZ(i) * 0.24 + 20); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } } t.c(g, c, x, y, z, turn); };
    fur(44, 26, FUR, 0, 42, -6, { sy: 1.05 }); fur(31, 20, PALE, 0, 42, 13); fur(32, 26, FUR, 0, 98, 0, { sx: 1.06 }); fur(15, 16, PALE, 0, 91, 24, { sy: 0.85 }); t.p(ball(5, 12), 0x3a2c26, 0, 98, 37, { sy: 0.7 }); t.m(rod([[-6, 86, 37], [-3, 84, 38.6], [0, 88, 39], [3, 84, 38.6], [6, 86, 37]], 0.8, 10, 4), 0x3a2c26);
    both(s => { fur(11.6, 14, FUR, s * 25, 122, -2, { sz: 0.7 }); fur(7.4, 12, PAD, s * 25, 122, 4.6, { sz: 0.6 }); t.p(ball(3.4, 12), 0x2a2220, s * 11, 104, 28.6); t.p(ball(1, 6), 0xfbf8f0, s * 11 + 1, 105.4, 31.6); fur(17, 18, FUR, s * 30, 16, 32, { sz: 1.5 }); fur(11, 14, PAD, s * 32, 16, 53, { sz: 0.5 }); fur(14, 16, FUR, s * 43, 54, 6, { sy: 1.9, rz: s * 0.5 }); fur(10, 12, PAD, s * 52, 32, 14); });
    t.c(cushion(20, 13, 8, 5), RED, -12, 72, 30, { rz: 0.25 }); t.c(cushion(20, 13, 8, 5), RED, 12, 72, 30, { rz: -0.25 }); t.c(ball(5.6, 10), 0xa84a38, 0, 72, 33); t.c(block(17, 15, 1.6), BLUE, -17, 36, 42, { rz: 0.2, ry: -0.5 }); if (fine) for (let i = 0; i < 8; i++) t.m(block(4, 0.8, 0.8), 0x7a5430, 0, 20 + i * 6, 44 - Math.abs(i - 3.6) * 0.9); // a patch, a seam
}
function tower(L) { const t = piece(L, 610, 0, 620); t.w(cyl(5, 5, 200, 10), CREAM, 0, 100, 0); t.w(cyl(42, 44, 8, 30), OAK, 0, 4, 0); for (let i = 0; i < 8; i++) t.p(hoop(31 - i * 2.4, 11.4, 12, 30), PAINTS[(i * 5) % 6], 0, 19 + i * 21.4, 0, { rx: Math.PI / 2 }); t.p(ball(14, 18), RED, 0, 198, 0); t.p(ball(5, 10), YELLOW, 0, 212, 0); }

export const buildRug = arena => {
    const group = new THREE.Group(), L = { ...lists(), cloth: [] }; group.name = 'toybox:rug';
    const { dazzle } = buildShell(group, L); books(L); den(L); ramps(L); comics(group, L); town(L); sofa(L); drum(L); chest(L); encyclopedias(L); basket(L); teddy(L); tower(L); clutter(L);
    const sides = { side: THREE.DoubleSide, shadowSide: THREE.BackSide }, plain = t => { t.colorSpace = THREE.NoColorSpace; return t; }, kit = o => kitMaterial({ flatShading: false, ...sides, ...o });
    group.add(...halves(L.wood, new THREE.MeshLambertMaterial({ map: plain(woodGrain()), vertexColors: true, ...sides }), 110), ...halves(L.matt, new THREE.MeshLambertMaterial({ map: grit(), vertexColors: true, ...sides }), 60), ...halves(L.cloth, new THREE.MeshLambertMaterial({ map: plain(weave()), vertexColors: true, ...sides }), 40),
        ...halves(L.paint, shiny(kit({ roughness: 0.34, metalness: 0 }), 0.34), 1), ...halves(L.metal, shiny(kit({ roughness: 0.3, metalness: quality().detail ? 0.8 : 0.2 }), 1.15), 1));
    const glass = L.glass.length ? halves(L.glass, shiny(kit({ roughness: 0.06, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false }), 0.9), 1, false) : [], lamp = halves(L.lamp, new THREE.MeshBasicMaterial({ vertexColors: true }), 1, false); for (const m of glass) m.renderOrder = 3;
    group.add(...glass, ...lamp, pictures(L.flat, PICS), contactShadows(arena.solids)); capture(group, RUG_MAP.sky, dazzle, [], { from: [0, 260, -200], sharp: false });
    return { group, blades: null };
};
