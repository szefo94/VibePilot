/**
 * The small things of the room with the road rug, low enough to drive over and too light to mind: building bricks, crayons and drawings, marbles, a
 * jigsaw, wooden rails, socks, tin soldiers on parade.
 *
 *   clutter(L)     all of them, into the lists of lookKit.js
 *   book(L, x, y, z, wide, high, deep, i, ry, lean)   a book standing at y, its spine to +z before it is turned; `i` chooses its cloth and its title
 *   lie(L)         a placer of pictures flat on the floor: (name, w, h, x, z, turn, y)
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { block, stream } from '../../world/roomKit.js';
import { piece } from './lookKit.js';
import { ball, both, cushion, cyl, fine, lathe, n, rich } from './planetariumShapes.js';
import { TITLES } from './rugPaint.js';

export const PAINTS = [0xc8604a, 0xe0b04c, 0x5b8fae, 0x7fa665, 0xd88f4e, 0x5a9a96], CLOTHS = [0x9a4238, 0x3f6688, 0x5c8258, 0xc08a3e, 0x74557f, 0xb0604a, 0x4a8688, 0x8a6a4a, 0x4a5568, 0xa04c64, 0x7a8f4c, 0xc0744a];
const PINE = 0xd2ab74, STEEL = 0xb0b8be, DARK = 0x3a3d42, TAU = Math.PI * 2, lay = { rx: Math.PI / 2 };
export const lie = L => { const f = piece(L, 0, 0, 0, { rx: -Math.PI / 2 }).stick; return (name, w, h, x, z, a = 0, y = 0.8) => f(name, w, h, x, -z, y, { rz: a }); };

export function book(L, x, y, z, wide, high, deep, i, ry = 0, lean = 0) {
    const t = piece(L, x, y, z, { ry, rz: lean }), a = wide / 2, d = deep / 2, c = CLOTHS[(i * 5) % CLOTHS.length], title = (i * 5) % TITLES.length;
    t.m(profile(rich ? [[-a, d], [-a, -d + a * 0.5], [-a * 0.6, -d + a * 0.12], [0, -d], [a * 0.6, -d + a * 0.12], [a, -d + a * 0.5], [a, d]] : [[-a, d], [-a, -d], [a, -d], [a, d]], high), c, 0, high / 2, 0, { rx: -Math.PI / 2 });
    t.m(block(wide - 3.6, high - 5, 3), 0xe8dcc0, 0, high / 2, -d + 0.9); t.stick(`spine${title}`, Math.min(wide * 0.86, 17), high * 0.84, 0, high * 0.5, d + 0.25);
    if (fine) for (const k of [0.07, 0.93]) t.m(block(wide * 0.9, 1.6, 2), 0xd8b66a, 0, high * k, d - 0.9);
}
function bricks(L) {
    const r = stream(77), brick = (x, z, ry, c, k = 4, m = 2) => { const t = piece(L, x, 0, z, { ry }); t.p(block(k * 6, 6, m * 6), c, 0, 3, 0); if (rich) for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) t.p(new THREE.CylinderGeometry(1.8, 1.8, 1.6, fine ? 10 : 7), c, (i - (k - 1) / 2) * 6, 6.6, (j - (m - 1) / 2) * 6); };
    for (let i = 0; i < 26; i++) { const a = r(0, TAU), d = r(10, 78); brick(-500 + Math.cos(a) * d, -440 + Math.sin(a) * d * 0.7, r(0, 3), PAINTS[i % 6], i % 3 ? 4 : 2); } for (let i = 0; i < 9; i++) brick(r(480, 660), r(-610, -420), r(0, 3), PAINTS[(i * 5) % 6], 2 + (i % 3));
}
function drawing(L) {
    const r = stream(78), down = lie(L), COLOR = [0xc8503e, 0x4f86ae, 0x6f9a5c, 0xe0b04c, 0x7a5a8a, 0xd88844]; down('paperB', 112, 80, -190, -540, 0.2, 0.9); down('paperA', 112, 80, -120, -510, -0.35, 1.3); down('jigsaw', 126, 84, 222, -536, 0.1, 1);
    for (let i = 0; i < 9; i++) { const t = piece(L, -250 + (i % 5) * 26 + r(-10, 10), 3.2, -470 + r(-24, 24), { ry: r(-0.9, 0.9) }), c = COLOR[i % 6]; t.p(cyl(3, 3, 58, 8), c, 0, 0, 0, lay); t.w(cyl(0.8, 3, 9, 8), PINE, 0, 0, 33.4, lay); t.p(cyl(0.2, 0.9, 2.6, 8), c, 0, 0, 39, lay); t.s(cyl(3.2, 3.2, 4, 8), STEEL, 0, 0, -29, lay); t.m(cyl(2.7, 2.7, 4, 8), 0xd88a8a, 0, 0, -33, lay); }
    const t = piece(L, -62, 0, -548, { ry: 0.5 }); t.p(cushion(17, 11, 26, 3), 0x5a9a96, 0, 5.5, 0); t.s(block(13, 1.4, 20), STEEL, 0, 11, 0); for (let i = 0; i < 4; i++) t.w(new THREE.TorusGeometry(5, 1, 4, 9, 3.4), PINE, -14 + i * 9, 1, 24 + (i * 7) % 12, { rx: Math.PI / 2, rz: i * 1.9 }); // a sharpener and its shavings
}
function scattered(L) {
    const r = stream(79); for (let i = 0; i < 17; i++) { const q = i % 5 ? 3.4 : 5.4; const t = piece(L, r(120, 460), q, r(-130, -70)); t.p(new THREE.SphereGeometry(q, n(14), n(10)), [0x7fb4c8, 0x8fb878, 0xe0aa5c, 0xc87a90][i % 4]); if (rich) t.p(new THREE.TorusGeometry(q * 0.84, q * 0.2, 5, n(16)), 0xf0e8d4, 0, 0, 0, { rx: i, ry: i * 2 }); } // marbles along the books
    const rails = (x, z, ry, k) => { const t = piece(L, x, 0, z, { ry }); t.w(block(24, 5, k * 20), PINE, 0, 2.5, 0); both(s => t.w(block(3, 0.8, k * 20 - 1), 0x8a6038, s * 6.6, 5.1, 0)); t.w(cyl(3.4, 3.4, 5, 10), PINE, 0, 2.5, k * 10 + 4); }; rails(-650, -70, 0, 4); rails(-650, -148, 0.02, 4); rails(470, -610, 1.2, 4); rails(400, -582, 1.24, 3);
    for (const [x, z, ry, c] of [[-560, -300, 0.4, 0xe0b04c], [430, -390, -0.6, 0xc87a90]]) { const t = piece(L, x, 0, z, { ry }); t.c(cushion(24, 9, 60, 4.4, 1), c, 0, 4.6, 0); t.c(cushion(24, 9, 32, 4.4, 1), c, 9, 4.6, 32, { ry: 1.1 }); for (const v of [-26, -12, 2]) t.c(cushion(24.8, 9.8, 6, 3), 0xece2cc, 0, 4.7, v); t.c(cushion(13, 9.8, 14, 4), 0xece2cc, 24, 4.7, 38, { ry: 1.1 }); } // odd socks
    for (let i = 0; i < 7; i++) { // tin soldiers by the door
        const t = piece(L, 640 - (i % 2) * 24, 0, 420 - i * 30, { ry: -1.5 + r(-0.3, 0.3) }), G = 0x6b8a52, D = 0x4f6a3e; t.p(cyl(6, 6.6, 1.6, 12), D, 0, 0.8, 0); both(s => t.p(cyl(1.5, 1.7, 8, 7), D, s * 1.8, 5, 0)); t.p(cyl(3, 3.4, 8, 10), G, 0, 12, 0); t.p(new THREE.SphereGeometry(3, n(12), n(9)), 0xe8bd94, 0, 18, 0); t.p(lathe([[4.3, 0], [4, 1.8], [2.6, 3.4], [0, 4]], 14), D, 0, 18.6, 0); t.s(cyl(0.7, 0.7, 15, 5), DARK, 2.6, 12, 4, { rx: 1.2 }); if (rich) both(s => t.p(cyl(1.1, 1.1, 7, 6), G, s * 3.4, 12.6, 2, { rx: -0.9, rz: s * 0.3 }));
    }
    const y = piece(L, -330, 0, -250, { ry: 0.6 }); both(s => y.p(cyl(13, 13, 4, 22), 0xc8604a, 0, 13, s * 4, lay)); y.p(cyl(4, 4, 7, 10), 0xf0e4c4, 0, 13, 0, lay); // a yo-yo on its edge
    const w = piece(L, 130, 0, -610); w.p(ball(17, 20), 0x5b8fae, 0, 17, 0); w.p(new THREE.TorusGeometry(16.6, 1.6, 6, n(28)), 0xf0e4c4, 0, 17, 0, { rx: 1.3, ry: 0.3 }); w.p(new THREE.TorusGeometry(16.6, 1.6, 6, n(28)), 0xe0b04c, 0, 17, 0, { rx: 0.4, ry: 0.9 }); // a ball under the sofa
}
export function clutter(L) { bricks(L); drawing(L); scattered(L); }
