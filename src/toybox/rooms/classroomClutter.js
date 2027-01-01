/**
 * What thirty children leave behind: pencil cases and exercise books on the desks, bags on the pegs, shoes under the bench, drawings on a string, a
 * board of notices, the map of the world. None of it is solid but what classroomMap.js names: it lies flat, hangs on a wall, or is on something that is.
 *
 *   clutter(L)       puts the parts into the lists of lookKit.js; the map's picture itself is a sheet of classroomLook.js
 *   volume(t, …)     a book lying on its side, its spine to −x, put down with the placers `t` of lookKit.js piece
 *   pencil(L, …)     a pencil along x
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { block, cyl, stream, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { DESK, HALL } from './classroomMap.js';
import { piece } from './lookKit.js';

const TAU = Math.PI * 2, OAK = 0xb98a58, DARKWOOD = 0x7f5a3a, STEEL = 0xb4bcc4, BRASS = 0xc9a052, INK = 0x2c2e33, WHITE = 0xf5f2e8, LEATHER = 0xb0603a;
const RED = 0xc8463a, BLUE = 0x3f6fae, YELLOW = 0xe0a83a, TEAL = 0x3c8c80, PLUM = 0x84589a, HUES = [RED, YELLOW, TEAL, BLUE, PLUM];
const lay = { rx: Math.PI / 2 }, across = { rz: Math.PI / 2 }, flat = a => ({ rx: -Math.PI / 2, rz: a }), both = fn => { for (const s of [-1, 1]) fn(s); };

export function volume(t, x, y, z, w, h, d, color, ry = 0) {
    const cos = Math.cos(ry), sin = Math.sin(ry), at = (dx, dz) => [x + dx * cos + dz * sin, z - dx * sin + dz * cos], add = (list, geo, c, dx, dy, dz = 0, o = {}) => { const [a, b] = at(dx, dz); list(geo, c, a, y + dy, b, { ry, ...o }); };
    for (const v of [1.3, h - 1.3]) add(t.p, cushion(w, 2.6, d, 1), color, 0, v); add(t.p, cushion(5, h, d, 2.4), color, -w / 2 + 1.4, h / 2); add(t.m, block(w - 7, h - 5, d - 6), 0xf0e6cc, 1.6, h / 2);
    for (let v = 4.2; v < h - 3; v += 2.6) add(t.m, block(w - 6.4, 0.5, d - 5.4), 0xcdbf9c, 1.6, v); for (const q of [-0.34, 0.34]) add(t.p, block(5.8, h + 0.3, 2.4), 0xe8cc84, -w / 2 + 1.3, h / 2, q * d);
}
export function pencil(L, x, y, z, ry, color, rz = 0) {
    const o = piece(L, x, y, z, { ry, rz }); o.p(new THREE.CylinderGeometry(3.4, 3.4, 56, 6), color, 0, 0, 0, across); o.w(new THREE.ConeGeometry(3.4, 11, 6), 0xf0d2a4, 33.5, 0, 0, { rz: -Math.PI / 2 }); o.p(new THREE.ConeGeometry(1.2, 4, 6), color, 37.4, 0, 0, { rz: -Math.PI / 2 }); o.s(cyl(3.7, 3.7, 6, 12), STEEL, -31, 0, 0, across); o.m(cyl(3.3, 3.3, 7, 12), 0xeaa0ae, -37, 0, 0, across);
}

/** On the desks; the middle of each is left free for what the draw puts there (toybox/pools.js). */
function onDesks(L) {
    const y = DESK.y, t = piece(L, 0, 0, 0);
    // Kuba's: his case, open, a notebook on a book, pencils, sharpenings
    const c = piece(L, -385, y, 20, { ry: 0.16 }), f = piece({ ...L, matt: L.cloth }, -385, y, 20, { ry: 0.16 }); f.m(cushion(88, 22, 36, 10, 3), BLUE, 0, 11, 0); for (const u of [-30, -10, 10, 30]) f.m(cushion(7, 22.6, 36.6, 9, 3), 0x86acd8, u, 11, 0); c.s(cushion(80, 1.8, 3, 0.8), BRASS, 0, 23.4, 6); for (let i = 0; i < 20; i++) c.s(block(2, 1, 5), 0xe0bc70, -38 + i * 4, 24, 6); c.s(cushion(11, 2, 4, 1), STEEL, 40, 24.6, 9, { ry: 0.5 }); c.p(ball(4, 10), RED, 47, 24, 13);
    volume(t, -300, y, 0, 82, 9, 62, 0xe8dcc0, 0.1); t.stick('notebook', 76, 58, -289, y + 10.2, 4, flat(0.3)); t.m(cushion(76, 2, 58, 0.6), 0xf0ead8, -289, y + 9, 4, { ry: 0.3 });
    pencil(L, -300, y + 3.4, 62, 0.5, RED); pencil(L, -262, y + 3.4, 40, -0.4, TEAL); pencil(L, -244, y + 3.4, 84, 1.2, YELLOW); t.p(cushion(22, 11, 13, 3), 0xf4f0e6, -342, y + 5.6, 66, { ry: 0.4 }); t.p(cushion(12, 11.6, 13.6, 2), BLUE, -347, y + 5.6, 68, { ry: 0.4 });
    const r = stream(63); for (let i = 0; i < 9; i++) t.w(new THREE.TorusGeometry(3 + r(0, 3), 0.8, 4, 9, r(2, 5)), i % 3 ? 0xe8caa0 : RED, -330 + r(-24, 24), y + 1, 88 + r(-9, 12), { rx: Math.PI / 2 + r(-0.4, 0.4) });
    // Zosia's: three thick books, a drawing not finished yet, compasses, crayons
    for (let i = 0; i < 3; i++) volume(t, 380 + i * 3, y + i * 15.4, 40, 96 - i * 6, 15, 72 - i * 3, [RED, BLUE, YELLOW][i], 0.12 * i - 0.1); t.stick('cat', 88, 66, 266, y + 0.8, 26, flat(-0.12)); t.stick('math', 82, 60, 312, y + 1.3, 4, flat(0.3));
    const k = piece(L, 226, y, 24, { ry: 0.6 }); both(s => { k.s(cyl(2.6, 1.2, 58, 10), STEEL, s * 11, 31, 0, { rz: s * 0.36 }); k.s(cyl(3.4, 3.4, 9, 12), BRASS, s * 6, 45, 0, { rz: s * 0.36 }); }); k.s(cyl(5, 5, 7, 18), BRASS, 0, 61, 0, lay); k.s(cyl(2.6, 3.2, 14, 12), STEEL, 0, 70, 0); k.s(new THREE.ConeGeometry(1, 6, 8), STEEL, -22, 2.4, 0, { rx: Math.PI, rz: -0.3 }); k.p(cyl(2, 2, 16, 6), INK, 20, 8, 0, { rz: 0.36 });
    pencil(L, 250, y + 3.4, 84, 0.3, BLUE); pencil(L, 292, y + 3.4, 92, -0.2, RED); for (let i = 0; i < 5; i++) { const x = 318 + i * 9, a = 1.3 + (i % 3) * 0.12; t.p(cyl(3, 3, 26, 10), HUES[i], x, y + 3, 82, { rx: Math.PI / 2, rz: a - 1.4 }); t.p(new THREE.ConeGeometry(3, 7, 10), HUES[i], x + Math.sin(a - 1.4) * -16, y + 3, 98, { rx: Math.PI / 2, rz: a - 1.4 }); }
    t.p(profile([[-34, 0], [34, 0], [34, 13], [-34, 13]], 2.4), 0xa8d4cc, 414, y + 2, 92, { rx: -Math.PI / 2, ry: 0.1 }); for (let i = 0; i < 16; i++) t.m(block(0.7, 0.6, i % 5 ? 4 : 7), INK, 383 + i * 4, y + 3.8, 90 - i * 0.4);
}

/** A school bag hanging from its peg. */
function bag(L, x, color, pocket, extra) {
    const t = piece({ ...L, matt: L.cloth }, x, 210, HALL.z - 26, { ry: Math.PI, rz: extra }); t.m(cushion(62, 74, 30, 13, 4), color, 0, -6, 0); t.m(cushion(50, 34, 13, 6), pocket, 0, -22, 17); t.m(cushion(66, 32, 35, 11), color, 0, 24, 3); t.m(cushion(66, 3, 35.4, 1.4), WHITE, 0, 12, 3.4);
    both(s => { t.m(cushion(8, 36, 3, 1.4), INK, s * 17, 4, 20); t.s(cushion(11, 8, 4, 1.6), STEEL, s * 17, -6, 21.6); t.p(cushion(7, 14, 3, 1.4), 0xf4dc86, s * 27, -20, 15.6); t.m(tube([[s * 20, 24, -16], [s * 26, -8, -22], [s * 20, -38, -14]], 3.2, 10, 7), INK); }); t.s(cushion(42, 1.6, 2, 0.6), BRASS, 0, -10, 24); t.m(tube([[-13, 36, 0], [0, 58, -8], [13, 36, 0]], 3, 12, 8), INK); return t;
}
/** The south wall: the map on its rollers, notices on cork, pegs with what was forgotten; under them the bench's shoes. */
function south(L) {
    const Z = HALL.z, m = piece(L, 250, 385, Z - 5, { ry: Math.PI }); for (const v of [-1, 1]) { m.w(cyl(7, 7, 440, 16), DARKWOOD, 0, v * 118, 5, across); both(s => { m.w(lathe([[0, -10], [6, -8], [9, -2], [7, 4], [8, 8], [0, 9]], 16), OAK, s * 226, v * 118, 5, { rz: -s * Math.PI / 2 }); }); } both(s => m.p(tube([[s * 160, 126, 4], [0, 160, 2], [0, 160, 2]], 1, 8, 5), 0x5a4a3a)); m.s(ball(4, 10), BRASS, 0, 161, 2); m.p(tube([[-190, -126, 6], [-188, -170, 6], [-192, -196, 4]], 0.9, 8, 5), 0x5a4a3a); m.w(ball(6, 12), RED, -192, -200, 4);
    // The cork board
    const c = piece(L, -260, 420, Z - 4, { ry: Math.PI }); c.m(block(348, 176, 5), 0xc99a66, 0, 0, 0); both(s => { c.w(cushion(364, 11, 11, 3), OAK, 0, s * 91, 2); c.w(cushion(11, 192, 11, 3), OAK, s * 177, 0, 2); }); const r = stream(64); for (let i = 0; i < 90; i++) c.m(ball(r(1.4, 3.4), 5), [0xa8743f, 0xdcb27c, 0x8f6034][i % 3], r(-168, 168), r(-82, 82), 2.4, { sz: 0.2 });
    const pin = (n, w, h, x, y, a, i) => { c.stick(n, w, h, x, y, 3.6 + i * 0.3, { rz: a }); c.p(ball(3, 10), HUES[i % 5], x + a * 30, y + h / 2 - 5, 5.4); }; pin('class', 112, 73, -106, 36, 0.03, 0); pin('birthdays', 88, 70, 4, 38, -0.04, 1); pin('herbarium', 72, 94, 116, 26, 0.05, 2); pin('rocket', 66, 49, -130, -46, -0.06, 3); pin('house', 66, 49, -54, -46, 0.07, 4); pin('lined', 68, 50, 28, -46, -0.03, 5); pin('leaf0', 34, 34, 84, -56, 0.4, 6); pin('leaf1', 30, 30, 134, -56, -0.5, 7);
    // Pegs
    const w = piece(L, -200, 262, Z - 6, { ry: Math.PI }); w.w(cushion(520, 26, 10, 4), OAK); w.w(cushion(520, 6, 22, 2.4), 0xa3754a, 0, 15, 6); for (let i = 0; i < 9; i++) { const x = 230 - i * 58; w.s(tube([[x, 2, 4], [x, -4, 12], [x, -5, 20], [x, 6, 24]], 2.6, 12, 8), BRASS); w.s(ball(3.6, 10), BRASS, x, 7, 24); w.s(cushion(10, 20, 3, 1.4), BRASS, x, 0, 5.4); }
    bag(L, -372, RED, 0xf0d08a, 0.02).stick('plane', 26, 20, 0, -22, 24.4); bag(L, -198, TEAL, YELLOW, -0.03).stick('leaf2', 24, 24, 0, -22, 24.4); bag(L, -82, YELLOW, BLUE, 0.03).stick('snow', 22, 22, 0, -22, 24.4);
    const f = piece({ ...L, matt: L.cloth }, 0, 0, 0); for (let i = 0; i < 12; i++) f.m(cushion(17, 15, 9, 4), i % 2 ? PLUM : 0xd8bce0, -314 + Math.sin(i * 0.5) * 3, 250 - i * 13.6, Z - 30 - Math.sin(i * 0.6) * 3, { rz: 0.06 * Math.sin(i) }); for (let i = 0; i < 5; i++) f.m(cyl(0.9, 0.9, 12, 5), PLUM, -320 + i * 3, 80, Z - 29);
    f.m(new THREE.SphereGeometry(23, 22, 12, 0, TAU, 0, Math.PI / 1.8), RED, -140, 226, Z - 30, { sz: 0.8 }); f.m(new THREE.TorusGeometry(22, 4.6, 8, 28), 0xf0e2c0, -140, 224, Z - 30, { rx: Math.PI / 2, sy: 0.8 }); f.m(ball(8, 12), 0xf0e2c0, -140, 252, Z - 30); // a bobble hat
    f.m(cushion(26, 40, 18, 8), 0x86acd8, -24, 226, Z - 28); f.m(tube([[-32, 244, Z - 28], [-24, 258, Z - 30], [-16, 244, Z - 28]], 1.4, 8, 6), WHITE); // gym things in their sack
}
function shoes(L) {
    const pair = (x, c, sole, a) => both(s => { const t = piece(L, x + s * 13, 0, 488 + s * 3, { ry: Math.PI + a * s }); t.m(cushion(18, 4.4, 47, 2.2), sole, 0, 2.4, 0); t.p(cushion(17, 12, 44, 5.6), c, 0, 9, 0); t.p(cushion(16, 17, 23, 7), c, 0, 14, -10); t.m(cyl(5.6, 6, 2, 14), INK, 0, 22.4, -12); t.m(cushion(9, 3, 16, 1.4), WHITE, 0, 16, 6, { rx: 0.3 }); for (let i = 0; i < 3; i++) t.m(cushion(12, 1.2, 1.6, 0.5), WHITE, 0, 18.6 - i * 1.6, 1 + i * 4.6); t.p(ball(8.6, 12), sole, 0, 7, 17, { sy: 0.7 }); });
    pair(-250, RED, WHITE, 0.1); pair(-160, BLUE, WHITE, -0.06); pair(20, YELLOW, 0xb07a44, 0.16);
}
/** A string of drawings over the door, the satchel, the ball, the bin and what missed it, a paper plane in the ceiling. */
function around(L) {
    const { x: X, z: Z, h: H } = HALL, west = piece(L, -X + 3, 0, 0, { ry: Math.PI / 2 }), names = ['house', 'fish', 'family', 'rocket', 'cat', 'plane', 'fish']; // (its x runs along -z)
    const sag = u => 520 - 15 * Math.sin((u + 500) / 560 * Math.PI) ** 2; west.p(tube(Array.from({ length: 15 }, (_, i) => { const u = -500 + i * 40; return [u, sag(u), 3]; }), 1, 60, 5), 0xf0e6cc); both(s => west.s(ball(3.4, 10), BRASS, -220 + s * 280, 520, 2)); names.forEach((n, i) => { const u = -455 + i * 78; west.stick(n, 68, 51, u, sag(u) - 29, 1 + (i % 2) * 0.4, { rz: 0.05 * Math.sin(i * 2.3) }); both(s => west.w(cushion(4, 11, 5, 1.2), 0xdcb47e, u + s * 24, sag(u) - 4, 4)); });
    const s = piece(L, 90, 0, 440, { ry: 0.5 }); s.p(cushion(94, 102, 46, 15, 4), LEATHER, 0, 52, 0); s.p(cushion(98, 62, 53, 13, 3), 0x8f4a2c, 0, 77, 0); s.p(cushion(68, 34, 14, 7), 0xc4774a, 0, 27, 26); s.p(cushion(62, 4, 15, 1.6), 0x8f4a2c, 0, 40, 27); both(q => { s.p(cushion(10, 44, 4, 1.8), 0x7a3e24, q * 27, 62, 27.6); s.s(cushion(15, 13, 4, 2), BRASS, q * 27, 46, 30); s.m(cushion(8, 6, 4.6, 1), INK, q * 27, 46, 30.4); s.p(cushion(14, 40, 40, 6), 0xa85838, q * 48, 34, 0); }); s.p(tube([[-18, 104, 0], [-12, 119, 0], [12, 119, 0], [18, 104, 0]], 4, 16, 9), 0x7a3e24); for (let i = 0; i < 21; i++) both(q => s.m(cushion(2.4, 1, 1, 0.3), 0xf0d8a8, -40 + i * 4, 64 + q * 44, 26.4)); s.stick('leaf0', 22, 22, 0, 27, 33.6); s.stick('lined', 60, 44, -10, 116, -6, { rz: 0.2 });
    const g = new THREE.SphereGeometry(50, 40, 24).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(), K = [RED, 0xf3ead6, BLUE, 0xf3ead6, YELLOW, 0xf3ead6].map(v => new THREE.Color().setHex(v, THREE.LinearSRGBColorSpace)); for (let i = 0; i < p.count; i += 3) { const x = p.getX(i) + p.getX(i + 1) + p.getX(i + 2), y = p.getY(i) + p.getY(i + 1) + p.getY(i + 2), z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2); a.copy(Math.abs(y) > 141 ? K[0] : K[Math.floor((Math.atan2(z, x) / TAU + 1) * 6) % 6]); for (let k = 0; k < 3; k++) a.toArray(col, (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); piece(L, 330, 50, 440, { rx: 0.5, rz: 0.3 }).p(g, null);
    const b = piece(L, 262, 0, -450); b.s(lathe([[0, 3], [30, 0], [31, 4], [37, 82], [39, 84], [36, 84], [28, 5], [0, 5]], 32), 0x9aa4ac); for (let i = 0; i < 22; i++) b.s(cushion(2, 70, 1.4, 0.6), 0x7c868e, Math.cos(i * TAU / 22) * 34.4, 42, Math.sin(i * TAU / 22) * 34.4, { ry: -i * TAU / 22 + Math.PI / 2, rx: -0.09, order: 'YXZ' });
    const r = stream(65); for (let i = 0; i < 13; i++) { const out = i > 8, h = new THREE.IcosahedronGeometry(12, 1), q = h.attributes.position; for (let k = 0; k < q.count; k++) { const n = 0.78 + 0.34 * Math.abs(Math.sin(q.getX(k) * 1.7 + q.getY(k) * 2.3 + q.getZ(k) * 1.1 + i)); q.setXYZ(k, q.getX(k) * n, q.getY(k) * n, q.getZ(k) * n); } h.computeVertexNormals(); b.m(h, [WHITE, 0xf2e6b8, 0xdce8ee][i % 3], out ? r(-90, 60) : r(-17, 17), out ? 9 : 70 + r(0, 14), out ? r(48, 90) : r(-15, 15), { rx: i, ry: i * 2 }); } b.p(tube([[14, 74, 12], [22, 92, 16], [36, 92, 20], [42, 78, 22]], 5, 14, 8), 0xf0cf5a); // (and a banana's skin)
    const plane = (x, y, z, o, c = WHITE) => { const t = piece(L, x, y, z, o); both(q => t.m(profile([[0, 34], [q * 19, -20], [q * 2, -15]], 0.9), c, 0, 0, 0, { ry: q * 0.16 })); t.m(profile([[0, 0], [54, 0], [54, -10]], 0.9), 0xe0dccd, 0, 34, 0, { rz: -Math.PI / 2, rx: Math.PI / 2, order: 'ZXY' }); }; plane(-120, H - 28, 200, { rx: 0.4, ry: 0.7 }); plane(-352, 552, -Z + 70, { rx: 1.1, ry: 2.4, rz: 0.4 }, 0xf4e6ae);
}
export function clutter(L) { onDesks(L); south(L); shoes(L); around(L); }
