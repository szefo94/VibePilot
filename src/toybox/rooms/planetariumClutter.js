/**
 * What stands and lies about in the planetarium: the lecturer's desk, the waste-paper basket, the three showcases, and what a school class leaves on
 * its seats. Each stands on a solid of planetariumMap.js and fills it; the rest is too flat or too small to be flown into.
 *
 *   clutter(L)   puts the parts into the lists of lookKit.js
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { block, stream } from '../../world/roomKit.js';
import { piece } from './lookKit.js';
import { HALL, gangway } from './planetariumMap.js';
import { ball, both, cushion, cyl, fine, hoop, lathe, rich, ringOf, rod } from './planetariumShapes.js';

const TAU = Math.PI * 2, lay = { rx: Math.PI / 2 }, flat = { rx: -Math.PI / 2 }, across = { rz: Math.PI / 2 };
const WALNUT = 0x6a452e, OAK = 0x8a6242, DARKWOOD = 0x3f281c, BRASS = 0xb98a42, STEEL = 0x9aa4ae, INK = 0x1c1e26, WHITE = 0xe6e0d2, RED = 0xa8382c, BLUE = 0x35609c, YELLOW = 0xd09a34, TEAL = 0x2e7a70, PLUM = 0x6c4680, SUIT = 0xd8d6ce, GREY = 0x7c8490;
const COLORS = [RED, BLUE, YELLOW, TEAL, PLUM, 0xc8b898];

function desk(L) {
    const t = piece(L, HALL.desk[0], 0, HALL.desk[1], { ry: 0.52 }); t.w(cushion(164, 80, 58, 4), WALNUT, 0, 44, 0); t.w(block(158, 8, 54), DARKWOOD, 0, 4, 0); t.w(cushion(180, 8, 74, 3), OAK, 0, 87, 0); t.s(block(181, 2, 75), BRASS, 0, 82, 0);
    // Its front: three panels, the middle one with the emblem of the house
    for (const u of [-53, 0, 53]) { t.w(block(46, 58, 4), OAK, u, 44, 29.6); if (rich) { for (const s of [-1, 1]) { t.w(block(3, 62, 4), DARKWOOD, u + s * 24, 44, 31); t.w(block(50, 3, 4), DARKWOOD, u, 44 + s * 31, 31); } } } t.s(hoop(15, 1.6, 6, 32), BRASS, 0, 45, 33); t.s(ball(8, 16), BRASS, 0, 45, 33, { sz: 0.5 }); t.s(hoop(12, 1.1, 5, 28), 0xd8b46a, 0, 45, 34, { rx: 1.25, ry: 0.35 }); 
    // The console that runs the show, its back to the hall; microphone, lamp, tea
    t.m(profile([[-17, 0], [17, 0], [17, 5], [-17, 17]], 62, 1), INK, -50, 91, -12, { ry: -Math.PI / 2 }); t.stick('panel', 58, 30, -50, 103.6, -12.4, { rx: -Math.PI / 2 - 0.34, ry: Math.PI, rz: 0 }); for (let i = 0; i < 4; i++) t.p(cyl(2.2, 2.6, 4, 12), i === 2 ? RED : WHITE, -68 + i * 11, 101, -23, { rx: -0.3 });
    t.s(lathe([[0, 0], [7, 0], [8, 2], [2, 4], [0, 4]], 18), INK, -10, 91, -16); t.s(rod([[-10, 94, -16], [-10, 108, -14], [-10, 118, -4]], 1.1, 12), STEEL); t.s(ball(3.6, 12), INK, -10, 120, -1.6, { sy: 1.3 });
    t.s(lathe([[0, 0], [13, 0], [14, 2], [5, 5], [0, 5]], 24), BRASS, 64, 91, -12); t.s(rod([[64, 94, -12], [66, 122, -14], [60, 138, -8], [48, 142, 0]], 1.8, 20), BRASS); t.p(lathe([[3, 12], [6, 11], [15, 0], [15.6, 0], [7, 13], [3, 14]], 26), 0x235c50, 46, 132, 2, { rx: 0.2 }); t.l(ball(5.4, 12), 0xffe6b0, 46, 134, 2.6);
    t.p(lathe([[0, 0], [7, 0], [8, 2], [8, 17], [7.2, 17], [7.2, 3], [0, 2]], 22), WHITE, 22, 91, -18); t.m(cyl(7, 7, 0.6, 18), 0x6a3c1e, 22, 105, -18); t.p(hoop(5, 1.3, 6, 16, 3.6), WHITE, 30, 100, -18, { rz: -1.8 }); t.stick('patch', 9, 9, 22, 100, -9.7); 
    // Star charts rolled up, a register, a pencil; a model of the Moon for a paperweight
    t.m(cushion(36, 5, 27, 2), RED, 56, 94, 20, { ry: 0.2 }); t.m(block(34, 3.4, 25), 0xe0d6bc, 56.6, 94, 20, { ry: 0.2 }); t.stick('notes', 20, 27, 12, 91.6, 14, { ...flat, rz: 0.25 }); t.p(cyl(1.1, 1.1, 24, 7), YELLOW, 27, 92.4, 16, { rx: Math.PI / 2, rz: 0.5 }); t.m(ball(6, 16), 0xb8b0a0, -16, 96.6, 18); if (rich) for (const [y, z, l] of [[95, 20, 52], [95, 28, 46], [101.6, 24, 50]]) { t.m(cyl(4, 4, l, 14), 0xdccfae, -58, y, z, across); t.m(cyl(3, 3, l + 0.6, 12), 0x8a7a5c, -58, y, z, across); t.m(hoop(4.2, 0.7, 5, 14), RED, -58, y, z, { ry: Math.PI / 2 }); }
}

/** The basket Pluto was thrown into: wire, and what the lecturer did not want to say after all. */
function basket(L) {
    const t = piece(L, HALL.basket[0], 0, HALL.basket[2]), k = rich ? 26 : 14; for (let i = 0; i < k; i++) { const a = i / k * TAU; for (const s of rich ? [-1, 1] : [1]) t.s(rod([[Math.sin(a) * 24, 1, Math.cos(a) * 24], [Math.sin(a + s * 0.25) * 29, 31, Math.cos(a + s * 0.25) * 29], [Math.sin(a + s * 0.5) * 34, 62, Math.cos(a + s * 0.5) * 34]], 0.9, 5, 5), STEEL); } for (const [y, q, w] of [[1, 24, 1.6], [30, 29, 1.2], [62, 34, 2.4]]) t.s(hoop(q, w, 6, 36), STEEL, 0, y, 0, lay); t.m(cyl(23, 23, 1.4, 24), 0x4a4e58, 0, 1.4, 0);
    for (let i = 0; i < (rich ? 14 : 8); i++) { const g = new THREE.IcosahedronGeometry(8.6, 1), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const s = 0.78 + 0.3 * Math.abs(Math.sin(q.getX(j) * 5.1 + q.getY(j) * 3.7 + q.getZ(j) * 4.3 + i)); q.setXYZ(j, q.getX(j) * s, q.getY(j) * s, q.getZ(j) * s); } g.computeVertexNormals(); t.m(g, [WHITE, 0xd8d0b8, 0xe4d48c][i % 3], Math.sin(i * 2.4) * 14, 10 + i * (rich ? 2.6 : 4.4), Math.cos(i * 2.4) * 14, { rx: i, ry: i * 2 }); }
}

/** A stone that fell from the sky, on velvet under glass. */
function meteorite(L) {
    const t = piece(L, 540, 0, 344, { ry: Math.atan2(-540, -344) }); t.w(cyl(33, 34, 76, 8), WALNUT, 0, 42, 0, { ry: TAU / 16 }); t.w(cyl(34, 34, 7, 8), DARKWOOD, 0, 4, 0, { ry: TAU / 16 }); t.s(cyl(34, 34, 4, 36), BRASS, 0, 83, 0); t.m(cyl(30, 31, 5, 32), 0x52233a, 0, 87, 0); t.stick('plaque', 34, 11, 0, 58, 31.6); if (fine) for (const s of [-1, 1]) for (const y of [-4, 4]) t.s(ball(0.9, 6), 0xe0c080, s * 15, 58 + y, 31.6);
    const g = new THREE.IcosahedronGeometry(18, rich ? 3 : 1), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const [x, y, z] = [q.getX(j) / 18, q.getY(j) / 18, q.getZ(j) / 18], s = 0.84 + 0.2 * Math.sin(x * 2.3 + 1) * Math.cos(z * 2.1) - 0.13 * Math.max(0, Math.sin(x * 7 + y * 4) * Math.sin(z * 7 - y * 5)); q.setXYZ(j, x * 18 * s, y * 15 * s, z * 18 * s); } g.computeVertexNormals(); t.s(g, 0x4c4a50, 0, 106, 0, { ry: 0.4 }); t.s(cyl(5, 9, 6, 16), BRASS, 0, 91.6, 0);
    t.g(cyl(31, 31, 58, 32, true), 0xc4e0f4, 0, 118, 0); t.s(hoop(31, 1.3, 6, 36), BRASS, 0, 90, 0, lay); t.s(lathe([[0, 5], [20, 4], [33, 1], [34, -2], [33, -3], [0, -3]], 36), BRASS, 0, 149, 0); t.l(cyl(24, 24, 1, 26), 0xe4f2ff, 0, 145.6, 0);
}

/** A space suit that has been up there. */
function suit(L) {
    const t = piece(L, -586, 0, 262, { ry: 1.99 }), rings = (x, y0, y1, r, k, color = 0xb8b6ae) => { if (rich) for (let i = 0; i < k; i++) t.m(hoop(r, 1.5, 6, 20), color, x, y0 + (y1 - y0) * i / (k - 1), 0, lay); };
    t.w(lathe([[0, 0], [30, 0], [30, 6], [27, 10], [0, 11]], 36), DARKWOOD); t.s(hoop(29, 1, 5, 40), BRASS, 0, 7, 0, lay);
    both(s => {
        t.m(cushion(17, 10, 29, 4), GREY, s * 11, 16, 4); t.p(cushion(18, 3, 30, 1.4), INK, s * 11, 12, 4); t.m(lathe([[0, 0], [8.6, 0], [9.4, 6], [10.4, 22], [9.4, 27], [11, 36], [12, 54], [11, 62], [0, 64]], 24), SUIT, s * 11, 20, 0); rings(s * 11, 44, 51, 10.4, 3); t.s(hoop(9.4, 1.3, 6, 22), 0x9c4038, s * 11, 24, 0, lay); if (rich) t.m(block(9, 12, 3), 0xc4c2ba, s * 11, 66, 11);
        t.m(lathe([[0, 0], [7.4, 1], [8.6, 14], [7.8, 26], [9.6, 40], [10, 52], [6, 60], [0, 62]], 22), SUIT, s * 27, 80, 2, { rz: s * 0.14 }); if (rich) for (const y of [99, 103, 107]) t.m(hoop(8.4, 1.3, 6, 18), 0xb8b6ae, s * 29 - s * (y - 80) * 0.13, y, 2, { rx: Math.PI / 2, ry: s * 0.14 }); t.s(hoop(7.4, 1.4, 6, 20), BLUE, s * 27.4, 82, 2, lay); t.m(ball(8, 14), GREY, s * 28, 74, 4, { sy: 1.1 }); for (let i = 0; i < 3; i++) t.m(cushion(3.8, 11, 4.6, 1.8), GREY, s * 28 + (i - 1) * 4.2, 65, 6, { rx: -0.3 }); t.m(cushion(3.6, 9, 4, 1.7), GREY, s * 21, 72, 9, { rz: s * 0.5 }); t.stick(s < 0 ? 'flag' : 'patch', 10, s < 0 ? 7 : 10, s * 31.4, 122, 10.6, { ry: s * 0.4 });
    });
    t.m(cushion(44, 60, 28, 10, 2), SUIT, 0, 108, 0); t.m(cushion(36, 54, 15, 4), 0xa8aab0, 0, 113, -19); if (rich) { t.m(block(28, 3, 2), GREY, 0, 128, -27); both(s => t.p(cyl(3.4, 3.4, 40, 12), 0xc8a040, s * 9, 112, -27)); }
    t.p(cushion(25, 19, 7, 2), 0x3c5f92, 0, 112, 15.6); for (let i = 0; i < 4; i++) t.s(cyl(1.7, 1.7, 2.4, 10), [RED, WHITE, YELLOW, WHITE][i], -8 + i * 5.4, 116, 19.6, lay); t.s(block(17, 3.4, 1), INK, 0, 107, 19.2); both(s => { t.s(cyl(3, 3, 3.4, 14), s > 0 ? RED : BLUE, s * 14, 127, 14.6, lay); t.p(rod([[s * 14, 127, 16], [s * 17, 118, 22], [s * 20, 104, 17], [s * 21, 96, 6], [s * 17, 92, -12]], 1.7, 20), s > 0 ? 0x9c3a30 : 0x3c5f92); });
    // The helmet: a collar, the gilded visor, a lamp on each side
    t.s(hoop(17.6, 2.6, 8, 32), STEEL, 0, 138, 0, lay); t.p(ball(22.6, 30), WHITE, 0, 158, 0); t.s(ball(19, 28), 0xc08a30, 0, 159, 7.4, { sy: 0.8 }); t.p(hoop(17.6, 2, 7, 34), GREY, 0, 159, 14, { sy: 0.82 }); both(s => { t.s(cyl(4, 4, 7, 14), GREY, s * 20.5, 166, 8, lay); t.l(cyl(3.2, 3.2, 1, 12), 0xf4ecd0, s * 20.5, 166, 11.8, lay); }); t.stick('hull', 17, 5, 0, 176.4, 13.4, { rx: -0.9 });
}

/** The pride of the club for young engineers: it has flown 312 metres up and come down in somebody's garden. */
function model(L) {
    const t = piece(L, -528, 0, -363, { ry: 0.97 }); t.w(lathe([[0, 0], [28, 0], [28, 7], [25, 10], [0, 11]], 36), DARKWOOD); t.s(hoop(27, 1, 5, 40), BRASS, 0, 7, 0, lay); t.s(rod([[-20, 8, 0], [-20, 130, 0]], 1.8, 2), STEEL); if (rich) for (const y of [60, 118]) t.s(rod([[-20, y, 0], [-14, y, 0]], 1.4, 2), STEEL);
    t.p(lathe([[0, 30], [13, 30], [14, 34], [18, 62], [20, 100], [19, 128], [15, 158], [8.6, 184], [0, 192]], 36), WHITE); t.p(lathe([[8.8, 183], [5, 196], [1, 210], [0, 222]], 24), RED); t.s(cyl(0.8, 0.8, 9, 6), BRASS, 0, 224, 0); for (const [y, r, c, h] of [[104, 20.5, RED, 9], [94, 20.3, INK, 3], [156, 15.8, RED, 3], [44, 16, INK, 3]]) t.p(cyl(r, r, h, 36), c, 0, y, 0);
    if (rich) for (let i = 0; i < 12; i += 1) for (const k of [0, 1]) if ((i + k) % 2) { const a = i / 12 * TAU; t.p(block(9.4, 8, 1), INK, Math.sin(a) * (17.4 + k * 0.9), 64 + k * 8 - 8, Math.cos(a) * (17.4 + k * 0.9), { ry: a }); }
    ringOf(4, a => { t.p(profile([[0, 64], [0, 4], [9, -6], [15, -32], [17, -32], [17, 6], [8, 44]], 2.6, 0.9), RED, Math.sin(a) * 15, 44, Math.cos(a) * 15, { ry: a - Math.PI / 2 }); t.p(lathe([[0, 12], [3, 4], [3.4, -6], [2.4, -12], [0, -12]], 12), WHITE, Math.sin(a) * 32, 27, Math.cos(a) * 32); });
    t.s(hoop(7, 1.8, 7, 24), BRASS, 0, 136, 17.6); t.p(cyl(6, 6, 1.6, 20), 0x6ab0d4, 0, 136, 17.6, lay); t.s(lathe([[6, 12], [8, 8], [12, 0], [11, 0], [6, 9]], 24), STEEL, 0, 20, 0); t.stick('hull', 34, 8.5, 0, 116, 19.8, { bend: 19.8 });
}

/** Satchels, caps, lunch, a drawing, tickets: on the seats and by them. */
function school(L) {
    const r = stream(23), { rows, seats } = HALL; for (let k = 0; k < (rich ? 16 : 9); k++) {
        let i = Math.floor(r(0, seats)); while (gangway(i)) i = (i + 1) % seats; const [q, y] = rows[k % 3], a = (i + [0.5, 0.18, 0.83][k % 3] + (k % 3 ? 0 : 0.25)) / seats * TAU, t = piece(L, Math.sin(a) * (q + 15), y + 37, Math.cos(a) * (q + 15), { ry: a + Math.PI + r(-0.3, 0.3) }), c = COLORS[k % 6], d = COLORS[(k + 2) % 6];
        if (k % 5 === 0) { t.m(cushion(30, 33, 15, 5, 2), c, 0, 17, 0); t.m(cushion(31, 19, 17, 5, 1), d, 0, 25, 1); both(s => { t.p(block(4, 15, 1.4), DARKWOOD, s * 9, 15, 9); t.s(block(5.4, 4.4, 2), BRASS, s * 9, 13, 9.6); }); t.p(rod([[-5, 34, -3], [-4, 39, -3], [4, 39, -3], [5, 34, -3]], 1.2, 10), DARKWOOD); if (rich) { t.stick('patch', 9, 9, 0, 27, 9.8); t.m(ball(3, 9), YELLOW, 15, 21, 9); } }
        else if (k % 5 === 1) { t.m(ball(12, 20), c, 0, 2, 0, { sy: 0.8 }); t.m(cushion(19, 1.8, 13, 0.8), d, 0, 2, 12); t.m(ball(1.8, 8), d, 0, 12, 0); if (rich) ringOf(6, v => t.m(rod([[0, 11.6, 0], [Math.sin(v) * 8.6, 8.6, Math.cos(v) * 8.6], [Math.sin(v) * 12, 1, Math.cos(v) * 12]], 0.4, 6, 4), 0x2a2c34)); }
        else if (k % 5 === 2) { t.p(cushion(27, 12, 19, 4), c, 0, 7, 0); t.p(block(27.6, 1.4, 19.6), WHITE, 0, 8.4, 0); t.p(rod([[-6, 13, 0], [-5, 17, 0], [5, 17, 0], [6, 13, 0]], 1, 10), WHITE); t.p(lathe([[0, 0], [5, 1], [6.4, 6], [5, 10], [0, 10]], 14), 0xa8402c, 12, 14, 4); t.stick('patch', 10, 10, 0, 13.3, 3, flat); }
        else if (k % 5 === 3) { t.stick('drawing', 27, 20, -3, 0.9, 2, { ...flat, rz: 0.3 }); for (let j = 0; j < 4; j++) t.p(cyl(0.9, 0.9, 13, 6), COLORS[j], 6 + j * 2.4, 1.6, 6 - j * 3, { rx: Math.PI / 2, rz: j * 0.7 }); t.stick('ticket', 11, 5.4, 7, 1.2, 12, { ...flat, rz: -0.5 }); }
        else { // a bear who was allowed to come along
            t.m(ball(8, 16), 0x8a6038, 0, 8, -3, { sy: 1.1 }); t.m(ball(6.6, 16), 0x946840, 0, 20, -3); t.m(ball(2.8, 10), 0xc8a070, 0, 18.6, 2.6); t.p(ball(0.9, 7), INK, 0, 19.6, 5); both(s => { t.m(ball(2.6, 10), 0x946840, s * 5, 25.4, -3); t.m(ball(3.4, 10), 0x8a6038, s * 7, 3.4, 4, { sz: 1.4 }); t.m(ball(2.7, 10), 0x8a6038, s * 8.4, 11, 0, { sy: 1.6, rz: s * 0.5 }); t.p(ball(0.9, 7), INK, s * 2.4, 21.6, 2.8); }); t.m(hoop(5, 1.5, 6, 16), RED, 0, 14.6, -3, lay); }
    }
    // Paper planes, a dropped ticket, a marble: on the floor
    for (const [x, z, a] of [[-60, -250, 0.6], [150, 220, 2], [-210, 130, 4], [236, -96, 5.2]]) { const t = piece(L, x, 4, z, { ry: a }); both(s => t.p(profile([[0, 22], [s * 12, -14], [0, -12]], 0.5), 0xdcd8cc, 0, 2, 0, { rx: Math.PI / 2, ry: s * 0.14 })); t.p(profile([[0, 22], [0.6, -13], [-0.6, -13]], 5), 0xbcb8ac, 0, -1, 0, { rx: Math.PI / 2 }); }
    for (const [x, z, a] of [[18, 352, 0.4], [-20, -420, 2], [396, 14, 1], [-470, -22, 3]]) piece(L, x, 0.9, z, { ry: a }).stick('ticket', 15, 7.3, 0, 0, 0, flat);
}

export function clutter(L) { desk(L); basket(L); meteorite(L); suit(L); model(L); school(L); }
