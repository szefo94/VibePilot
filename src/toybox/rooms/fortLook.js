/**
 * The living room on a Friday evening: the sofa and two chairs under grandmother's quilt, the old television, the bookcase, the cat's armchair. The
 * shell is in fortShell.js, what lies about in fortClutter.js, what stirs by itself in fortThings.js, what moves in the mission in fortModels.js;
 * the solids and the measures all of them follow are in fortMap.js.
 *
 *   buildFort   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * The parts go into lists by what they are made of: `wood` with a grain, `cloth` with a weave, `matt` (card, clay, leaves), `paint` and `metal`
 * that reflect the room (bathroomShine.js), `glass`, `lamp` (bright by itself) and the flat pictures. Each list becomes two meshes, the west and the
 * east half of the room, so that the half behind the plane is not drawn. Every y is measured from the floor. Nothing three.js is built when this
 * module loads.
 */
import { groundLevel } from '../../config.js';
import { kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { block, contactShadows, groundShade, noise, put, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { capture, shiny } from './bathroomShine.js';
import { clutter } from './fortClutter.js';
import { FORT, FUSE, LIVING_ROOM } from './fortMap.js';
import { PATCHES, grit, pictures, quilt } from './fortPaint.js';
import { buildShell, piece } from './fortShell.js';
import { bakeGrain, weave, woodGrain } from './grainKit.js';

const TAU = Math.PI * 2, WALNUT = 0x9a6840, DARKWOOD = 0x6e4628, OAK = 0xc9965c, SOFA = 0x4f9a92, SOFA2 = 0x428780, PIPE = 0x2f6863, RUST = 0xc87444, RUST2 = 0xb4633a, CREAM = 0xf0e4c8, STEEL = 0xb4bdc6, INK = 0x24262c, BRASS = 0xd2a550, RED = 0xd2503f, YELLOW = 0xeeb842, TEAL = 0x3f9c94, PLUM = 0x9a6490, BLUE = 0x4a78bc;
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), torus = (r, q, a = 8, b = 26, arc) => new THREE.TorusGeometry(r, q, a, b, arc), lay = { rx: Math.PI / 2 }, side = { rz: Math.PI / 2 };
/** Piping along the edge of a padded face w × h, its corners round. */
const piping = (w, h, r = 12, q = 1.8) => { const a = w / 2 - r, b = h / 2 - r, pts = []; for (const [x, y, t] of [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]]) for (let i = 0; i <= 2; i++) { const k = (t + i / 2) * Math.PI / 2; pts.push(new THREE.Vector3(x + Math.cos(k) * r, y + Math.sin(k) * r, 0)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.2), 44, q, 5, true); };

// --- The fort ---------------------------------------------------------------------------------------------------------------
function sofa(L) {
    const t = piece(L, 0, 0, 455), { f, w } = t; f(cushion(436, 48, 168, 12), SOFA2, 0, 58, 0); f(block(420, 3, 2), PIPE, 0, 42, -84);
    for (const s of [-1, 1]) {
        f(cushion(213, 36, 158, 15, 5), SOFA, s * 107, 116, -5); f(piping(210, 34, 13), PIPE, s * 107, 116, -82); f(cushion(214, 146, 48, 20, 5), SOFA, s * 108, 206, 50, { rx: 0.08 }); f(piping(208, 140, 20), PIPE, s * 108, 205, 27, { rx: 0.08 });
        for (const [u, v] of [[-52, 24], [0, 24], [52, 24], [-26, -18], [26, -18]]) f(ball(4.4, 10), PIPE, s * 108 + u, 206 + v, 25.6 - v * 0.08, { sz: 0.5 });
        f(cushion(48, 178, 178, 21, 3), SOFA2, s * 237, 104, -2); f(torus(20, 1.8, 6, 30), PIPE, s * 237, 170, -91.6); f(ball(6, 12), PIPE, s * 237, 170, -91, { sz: 0.5 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; f(tube([[s * 237 + Math.cos(a) * 5, 170 + Math.sin(a) * 5, -92], [s * 237 + Math.cos(a) * 18, 170 + Math.sin(a) * 18, -90.4]], 1.1, 2, 4), PIPE); }
        for (const z of [-66, 66]) w(lathe([[0, 0], [5, 0], [7, 6], [5, 10], [9, 24], [10, 34], [0, 34]], 16), DARKWOOD, s * 204, 0, z);
    }
    f(cushion(452, 34, 40, 16, 2), SOFA2, 0, 268, 58); // the back's roll
    // Cushions: a star, a moon, one with stripes; a crocheted throw over the arm
    const pad = (c, two, x, y, z, turn, deco) => { const o = piece(L, x, y, 455 + z, turn); o.f(cushion(84, 76, 26, 13, 9), c); o.f(piping(80, 72, 13, 1.6), two); deco(o); };
    pad(YELLOW, CREAM, -152, 168, 14, { rx: -0.35, ry: Math.PI + 0.3 }, o => { for (let i = 0; i < 5; i++) o.f(cushion(3, 58, 2, 1), RED, -28 + i * 14, 0, 14.4 - Math.abs(i - 2) * 1.6); }); pad(RED, CREAM, 148, 166, 16, { rx: -0.4, ry: Math.PI - 0.4 }, o => { o.f(torus(17, 4.4, 7, 20, 4), CREAM, 0, 0, 15, { rz: 1.2, sz: 0.4 }); o.f(ball(5, 10), CREAM, 10, 10, 15, { sz: 0.4 }); }); pad(PLUM, YELLOW, 92, 160, 10, { rx: -0.5, ry: Math.PI + 0.25, rz: 0.2 }, o => { for (let i = 0; i < 9; i++) o.f(ball(4, 8), YELLOW, -22 + i % 3 * 22, -20 + (i / 3 | 0) * 20, 15, { sz: 0.4 }); });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { const a = -0.75 + j * 0.215 * 1.05, c = [CREAM, RED, YELLOW, BLUE, CREAM, TEAL][(i + j) % 6]; t.f(cushion(13, 3.4, 18, 1.4), c, -237 - Math.sin(-a) * 27, 176 + Math.cos(a) * 21 - Math.max(0, Math.abs(j - 3.5) - 2.4) * 16, -44 + i * 18.4, { rz: -a }); }
}
/** The two chairs that hold the quilt up: bentwood with a pad tied to the seat. */
function chairs(L) {
    for (const x of [-190, 190]) {
        const { w, f, s } = piece(L, x, 0, 155), two = x > 0 ? TEAL : PLUM; w(cushion(94, 11, 94, 5), OAK, 0, 151, -5); w(block(82, 14, 6), 0xb58350, 0, 140, -46); for (const q of [-1, 1]) w(block(6, 14, 80), 0xb58350, q * 40, 140, -4);
        f(cushion(84, 12, 80, 6, 3), two, 0, 162, -6); f(piping(80, 76, 10, 1.5), CREAM, 0, 163, -6, lay); for (const u of [-20, 20]) for (const v of [-24, 12]) f(ball(3.4, 8), CREAM, u, 171, v, { sy: 0.4 });
        for (const q of [-1, 1]) {
            w(lathe([[3.6, 0], [4.4, 6], [3.8, 16], [5, 70], [6.4, 110], [5, 126], [6.6, 134], [5.6, 146]], 14), OAK, q * 40, 0, -45); w(tube([[q * 40, 0, 45], [q * 40, 150, 44], [q * 40, 250, 46], [q * 40, 328, 50]], 5.6, 16, 9), OAK); w(ball(7, 12), OAK, q * 40, 330, 50); w(cyl(3, 3, 88, 9), 0xb58350, q * 40, 60, 0, lay);
            f(tube([[q * 34, 163, 30], [q * 40, 158, 44], [q * 46, 146, 52], [q * 40, 128, 52]], 1.7, 10, 5), CREAM); s(ball(2, 6), BRASS, q * 40, 138, -49.4);
        }
        w(cyl(3, 3, 80, 9), 0xb58350, 0, 76, -45, side); for (const [y, h] of [[222, 12], [308, 32]]) w(cushion(80, h, 7, 3), OAK, 0, y, 46); for (let i = 0; i < 4; i++) w(lathe([[2.4, 0], [3.8, 34], [2.4, 68]], 10), 0xb58350, -24 + i * 16, 226, 46);
    }
}
/** Grandmother's quilt over it all: padded patches, sagging between what holds it, hanging down at its sides and over the chairs. */
function blanket(L, group) {
    const A = 238, W = 2 * (A + 74), D = 372, [n, m] = PATCHES, sag = (x, z) => { const k = Math.max(0, Math.min(1, (z - 200) / 300)), base = 336 - 44 * k; return base - 24 * Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.cos(x / A * Math.PI)) - (k < 0.1 ? 16 * Math.cos(x / 190 * Math.PI / 2) ** 2 * (1 - k * 10) : 0) + (noise(x / 40 + 9, z / 40) - 0.5) * 7; };
    const shape = (u, v) => { // u across, its ends hanging down; v from the front hem over the chairs to the back of the sofa
        const w = (u - 0.5) * W, x = Math.max(-A, Math.min(A, w)), over = Math.abs(w) - A, q = v * D, z = 196 + Math.max(0, q - 62), front = Math.max(0, 62 - q); let y = sag(x, z), xx = x, zz = z;
        if (over > 0) { y -= over; xx = Math.sign(w) * (A + 5 + 6 * Math.sin(z / 17) * over / 74); } if (front > 0) { y -= front * (1 - 0.25 * Math.cos(x / 60)); zz = 194 - 5 * Math.sin(x / 15) * front / 62; } return [xx, y, zz];
    };
    const geo = new THREE.PlaneGeometry(1, 1, n * 8, m * 8), P = geo.attributes.position, U = geo.attributes.uv, N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { const [x, y, z] = shape(U.getX(i), U.getY(i)); P.setXYZ(i, x, y + groundLevel, z); } geo.computeVertexNormals();
    for (let i = 0; i < P.count; i++) { const puff = 4.2 * Math.sqrt(Math.abs(Math.sin(U.getX(i) * n * Math.PI) * Math.sin(U.getY(i) * m * Math.PI))) - 1; P.setXYZ(i, P.getX(i) + N.getX(i) * puff, P.getY(i) + N.getY(i) * puff, P.getZ(i) + N.getZ(i) * puff); } geo.computeVertexNormals();
    const quilted = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: quilt(), side: THREE.DoubleSide })); quilted.castShadow = quilted.receiveShadow = true; group.add(quilted);
    // Its hem as a roll, a tassel at each corner, the pegs that hold it
    for (const v of [0, 1]) L.cloth.push(put(tube(Array.from({ length: 60 }, (_, i) => shape(i / 59, v)), 2.6, 118, 6), RED, 0, 0, 0)); for (const u of [0, 1]) { L.cloth.push(put(tube(Array.from({ length: 24 }, (_, i) => shape(u, i / 23)), 2.6, 46, 6), RED, 0, 0, 0)); for (const v of [0, 1]) { const [x, y, z] = shape(u, v); L.cloth.push(put(ball(5, 10), YELLOW, x, y - 5, z), put(lathe([[2, 0], [4, -4], [6, -20], [0, -20]], 10), YELLOW, x, y - 7, z)); } }
    for (const x of [-222, -158, 158, 222]) { const t = piece(L, x, 340, 197); for (const s of [-1, 1]) t.w(cushion(6, 24, 5, 1.6), OAK, 0, 0, s * 4, { rx: s * 0.1 }); t.s(torus(3.4, 1, 6, 14), STEEL, 0, -2, 0, { ry: Math.PI / 2 }); }
    // What it is called: a piece of a carton on two strings, over the way in
    const s = piece(L, 0, 268, 187, { ry: Math.PI, rz: 0.03 }); s.m(block(142, 32, 3), 0xc79a62, 0, 0, 0); s.stick('sign', 138, 28.5, 0, 0, 1.8); for (const q of [-1, 1]) s.m(tube([[q * 58, 14, 0], [q * 60, 38, -4], [q * 64, 52, -10]], 1, 6, 4), 0xe8dcb8);
}

// --- The furniture ----------------------------------------------------------------------------------------------------------
function television(L) {
    let t = piece(L, 0, 0, -478); t.w(cushion(460, 13, 124, 5), WALNUT, 0, 111.5, 0); t.w(cushion(448, 6, 116, 2), DARKWOOD, 0, 102, 0); t.w(block(440, 76, 104), DARKWOOD, 0, 62, -5); t.w(cushion(444, 7, 112, 2), WALNUT, 0, 24, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) { t.w(cyl(8, 4.6, 24, 14), WALNUT, a * 200, 12, b * 42, { rz: a * 0.14, rx: -b * 0.1 }); t.s(cyl(4.8, 4.8, 5, 12), BRASS, a * 201.4, 2.6, b * 43); }
    for (const u of [-146, 146]) { for (const [y, h] of [[81, 32], [46, 32]]) { t.w(cushion(136, h, 6, 2), WALNUT, u, y, 50); t.w(block(122, h - 12, 2), 0xa97548, u, y, 53); t.s(lathe([[0, 0], [2.4, 0], [2.4, 5], [6, 8], [5, 12], [0, 13]], 14), BRASS, u, y, 53, lay); } }
    // Between the drawers an open bay: the video recorder, tapes, a joystick
    t.w(block(142, 70, 4), 0x4a2f1c, 0, 64, 48); t.w(block(142, 4, 9), WALNUT, 0, 62, 51); t.p(cushion(116, 22, 10, 2), INK, -6, 76, 50); t.p(block(60, 6, 2), 0x101216, -26, 80, 55.4); t.l(block(20, 5, 1), 0x58e0a0, 30, 80, 55.4); for (let i = 0; i < 4; i++) t.p(block(8, 3, 2), STEEL, 18 + i * 10, 71, 55.4); for (const [i, name] of ['vhs', 'tape', 'vhs', 'tape'].entries()) { t.p(block(66, 7.4, 6), INK, -30, 32 + i * 7.8, 52, { rz: i === 3 ? 0.02 : 0 }); t.stick(name, 56, 6, -30, 32 + i * 7.8, 55.4); } t.p(cushion(26, 9, 8, 3), 0x3a3f48, 34, 33, 53); t.p(cyl(2, 2.6, 20, 9), INK, 34, 46, 53, { rz: 0.15 }); t.p(ball(4, 10), RED, 32.4, 57, 53);
    // The set: a walnut case, a cream front, a bulging frame round the tube, the works behind a pierced card
    t.w(cushion(206, 158, 88, 9), WALNUT, 0, 201, 2); t.m(cushion(150, 118, 34, 14), 0x5c4330, -4, 200, -44); for (let i = 0; i < 7; i++) t.m(block(90, 3, 2), 0x2f221a, -4, 226 - i * 9, -61.6); t.p(cushion(197, 147, 7, 5), 0xf2e8d0, 0, 201, 46); t.s(piping(196, 146, 8, 1.6), BRASS, 0, 201, 50);
    t.p(cushion(150, 118, 8, 11), INK, -22, 202, 48.6); t.s(piping(148, 116, 16, 1.5), 0xc8ced4, -22, 202, 53); for (const a of [-1, 1]) for (const b of [-1, 1]) t.w(cyl(5, 4, 8, 10), DARKWOOD, a * 84, 121, b * 30); t.stick('brand', 44, 9, 72, 136.6, 50.2);
    for (const y of [234, FORT.knob[1]]) { const x = FORT.knob[0]; t.stick('channels', 40, 40, x, y, 50.4); t.p(lathe([[0, 10], [9, 10], [12, 8], [13.6, 0], [0, 0]], 26), INK, x, y, 50, lay); t.s(torus(12.4, 1.1, 6, 26), 0xc8ced4, x, y, 52); t.p(cushion(5, 21, 7, 2), 0x4a4f58, x, y, 60, { rz: y > 200 ? 0.9 : -0.5 }); t.p(block(1.4, 8, 1), CREAM, x - Math.sin(y > 200 ? 0.9 : -0.5) * 6, y + Math.cos(0.8) * 7, 64, { rz: y > 200 ? 0.9 : -0.5 }); }
    for (let i = 0; i < 7; i++) t.p(block(31, 1.8, 2), 0x5a4a38, FORT.knob[0], 144 + i * 3.8, 50.4); t.l(ball(2.2, 8), 0xff6a4a, FORT.knob[0] + 13, 163, 52);
    // The aerial on its foot, a doily under it; a china elephant that has always stood there
    t.f(cyl(37, 37, 0.8, 30), CREAM, 0, 280.6, 0); for (let i = 0; i < 18; i++) t.f(cyl(4.4, 4.4, 0.8, 9), CREAM, Math.cos(i / 18 * TAU) * 37, 280.6, Math.sin(i / 18 * TAU) * 37); t.p(lathe([[0, 0], [28, 0], [29, 4], [22, 9], [8, 12], [6, 17], [0, 18]], 28), INK, 0, 281, 0); for (const s of [-1, 1]) { t.s(ball(4.4, 12), STEEL, s * 7, 297, 0); t.s(tube([[s * 7, 297, 0], [s * 38, 340, 0]], 2.5, 3, 9), 0xd4dae0); t.s(tube([[s * 38, 340, 0], [s * 68, 382, 0]], 1.9, 3, 8), 0xd4dae0); t.s(tube([[s * 68, 382, 0], [s * 97, 424, 0]], 1.3, 3, 7), 0xd4dae0); t.p(ball(4.6, 12), RED, s * 97, 424, 0); } t.s(torus(23, 1.6, 7, 30), 0xd4dae0, 0, 316, 5, { rx: 0.2 });
    // The loudspeaker, the pile of tapes and books
    t = piece(L, -178, 118, -484); t.w(cushion(56, 110, 60, 4), WALNUT, 0, 55, 0); t.f(cushion(47, 101, 4, 2), 0x6a5a44, 0, 55, 29.4); for (const [y, r] of [[34, 17], [78, 10]]) { t.s(torus(r, 1.4, 6, 26), BRASS, 0, y, 32); t.m(lathe([[r - 2, 0], [r * 0.4, -3], [0, -1]], 22), 0x2f2a26, 0, y, 33, lay); } t.f(cushion(40, 4, 40, 2), RED, 0, 112, 0); t.p(lathe([[0, 0], [11, 0], [14, 8], [9, 20], [5, 26], [7, 32], [5, 33], [0, 28]], 20), 0x5a8ab4, 0, 113, 0); for (let i = 0; i < 5; i++) { const a = i * 1.26; t.m(tube([[0, 140, 0], [Math.cos(a) * 5, 158, Math.sin(a) * 5], [Math.cos(a) * 13, 170 + i * 2, Math.sin(a) * 13]], 0.8, 6, 4), 0x5f8a4a); t.m(ball(5, 10), [YELLOW, RED, CREAM][i % 3], Math.cos(a) * 13, 172 + i * 2, Math.sin(a) * 13, { sy: 0.6 }); }
    const c = [[0x3a5a8a, 'tape'], [0xb04a3a, 0], [0x4a7a5a, 0], [0xd8c89a, 0], [0x5a4a7a, 0]]; for (let i = 0; i < 5; i++) { const b = piece(L, 168, 118 + i * 7.4, -480 + (i % 2) * 4, { ry: i * 0.13 - 0.2 }); b.m(cushion(68, 1.4, 42, 0.5), c[i][0], 0, 0.8, 0); b.m(cushion(68, 1.4, 42, 0.5), c[i][0], 0, 6.4, 0); b.m(block(64, 4.4, 38), CREAM, 1, 3.6, 0); b.m(cushion(2, 7, 42, 0.8), c[i][0], -34, 3.6, 0); b.m(block(30, 1.4, 0.6), 0xe8c878, 6, 6.4, 21.2); }
}
function bookcase(L) {
    const t = piece(L, 555, 0, -60, { ry: -Math.PI / 2 }), LIGHT = 0xb07c4c; t.w(block(436, 336, 6), 0x5a3b24, 0, 170, -58); for (const s of [-1, 1]) { t.w(cushion(13, 336, 126, 3), WALNUT, s * 213.5, 168, 0); t.w(block(9, 300, 3), LIGHT, s * 213.5, 172, 64); } for (const v of [6, 88, 170, 252]) t.w(cushion(416, 11, 122, 2), WALNUT, 0, v, 0); t.w(cushion(440, 12, 130, 4), WALNUT, 0, 334, 0); t.w(cushion(432, 9, 124, 3), LIGHT, 0, 324, 1); t.w(cushion(440, 14, 128, 3), WALNUT, 0, 7, 0); t.w(cushion(10, 320, 118, 3), WALNUT, 0, 170, -1); for (const v of [88, 170, 252]) t.w(block(412, 3, 2), LIGHT, 0, v, 61.6);
    t.w(cushion(120, 9, 5, 2), LIGHT, 0, 324, 65); t.s(ball(4, 10), BRASS, 0, 324, 68, { sz: 0.5 });
}
/** The cat's armchair, button-backed, with a doily where heads rest. */
function armchair(L) {
    const t = piece(L, -500, 0, -52, { ry: Math.PI / 2 }), { f, w } = t; f(cushion(150, 58, 170, 14), RUST2, 0, 56, 0); f(cushion(146, 42, 160, 17, 6), RUST, 0, 107, 14); f(piping(140, 38, 15), 0x8a4526, 0, 107, 92); f(cushion(210, 244, 52, 24, 5), RUST2, 0, 188, -86, { rx: -0.05 }); f(cushion(150, 160, 20, 9, 5), RUST, 0, 216, -64, { rx: -0.05 });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j % 2; i++) { const x = -48 + (i + (j % 2) / 2) * 32, y = 160 + j * 36; f(ball(4, 10), 0x7a3c20, x, y, -52.6 - (y - 188) * 0.05, { sz: 0.5 }); for (const s of [-1, 1]) if (j < 3 && Math.abs(x + s * 16) < 52) f(tube([[x, y, -54 - (y - 188) * 0.05], [x + s * 16, y + 36, -54 - (y - 152) * 0.05]], 1.3, 2, 4), 0x8a4526); }
    for (const s of [-1, 1]) { f(cushion(42, 168, 196, 20, 3), RUST2, s * 94, 104, 0); f(cushion(48, 30, 200, 15), RUST, s * 94, 180, 0); f(torus(18, 1.8, 6, 26), 0x8a4526, s * 94, 170, 101); w(ball(5, 12), DARKWOOD, s * 94, 170, 101.4, { sz: 0.4 }); f(cushion(36, 132, 16, 7), RUST, s * 94, 88, 92.6); for (const z of [-78, 78]) w(lathe([[0, 0], [5, 0], [7, 5], [5, 9], [9, 26], [0, 26]], 14), DARKWOOD, s * 84, 0, z); }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) f(cyl(7, 7, 1, 10), CREAM, -48 + i * 12, 302 - j * 11, -57.6 + (j ? 0 : -4), { rx: Math.PI / 2 - 0.05 }); f(cushion(108, 1.6, 40, 0.7), CREAM, 0, 311, -86);
}
function table(L) {
    const t = piece(L, -410, 0, -410), { w } = t; w(cushion(220, 13, 130, 6), OAK, 0, 99, 0); w(cushion(224, 5, 134, 2), WALNUT, 0, 94, 0); w(cushion(190, 7, 104, 3), WALNUT, 0, 40, 0); w(block(180, 12, 90), WALNUT, 0, 87, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) { w(lathe([[3.6, 0], [4.4, 4], [4, 12], [6, 60], [7.6, 90]], 14), WALNUT, a * 98, 0, b * 54); t.s(cyl(4.6, 4.2, 6, 12), BRASS, a * 98, 3, b * 54); }
}
function standing(L) {
    // The lamp in the corner: a brass foot, a pleated shade with a fringe
    let t = piece(L, -545, 0, 430); t.s(lathe([[0, 0], [44, 0], [46, 4], [42, 8], [24, 11], [10, 18], [6, 30], [5, 44], [8, 50], [5, 56], [4.4, 190], [8, 196], [10, 202], [8, 208], [4.4, 214], [4.2, 398]], 32), BRASS); t.s(tube([[0, 400, 0], [14, 392, 0], [16, 372, 0]], 1, 6, 5), BRASS); t.s(ball(3.4, 8), BRASS, 16, 368, 0);
    const n = 72, shade = new THREE.CylinderGeometry(43, 62, 92, n * 2, 1, true), p = shade.attributes.position; for (let i = 0; i < p.count; i++) if (i % 2) { p.setX(i, p.getX(i) * 0.95); p.setZ(i, p.getZ(i) * 0.95); } shade.computeVertexNormals();
    const m = new THREE.Mesh(shade, new THREE.MeshLambertMaterial({ color: 0xf6dca8, emissive: 0xe09a48, side: THREE.DoubleSide })); m.position.set(-545, groundLevel + 440, 430); L.extra.push(m); t.l(ball(15, 16), 0xfff4d0, 0, 432, 0, { sy: 1.3 }); for (const [y, r] of [[394, 61], [486, 42]]) t.f(torus(r, 2.6, 6, 44), 0xc98a4a, 0, y, 0, lay); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; t.f(cyl(1, 1.6, 14, 5), i % 2 ? 0xe0a860 : 0xc98a4a, Math.cos(a) * 61, 386, Math.sin(a) * 61); }
    // The paper lantern over the rug, its wire ribs showing through
    const ribs = Array.from({ length: 41 }, (_, i) => { const a = 0.24 + i / 40 * 2.3; return new THREE.Vector2(Math.sin(a) * (i % 2 ? 60 : 57), Math.cos(a) * 60); }), paper = new THREE.Mesh(new THREE.LatheGeometry(ribs, 36), new THREE.MeshLambertMaterial({ color: 0xffecc8, emissive: 0xc88a48, transparent: true, opacity: 0.93, side: THREE.DoubleSide })); paper.position.set(FORT.lamp[0], groundLevel + FORT.lamp[1], FORT.lamp[2]); L.extra.push(paper);
    t = piece(L, FORT.lamp[0], FORT.lamp[1], FORT.lamp[2]); t.m(cyl(1.5, 1.5, 30, 6), INK, 0, 58, 0); t.s(torus(14.6, 1.4, 6, 26), BRASS, 0, 58.4, 0, lay); t.s(torus(34, 1.6, 6, 32), BRASS, 0, -49.6, 0, lay); for (const q of [0, 1]) t.s(cyl(0.8, 0.8, 28, 5), BRASS, 0, 58, 0, { rz: Math.PI / 2, ry: q * Math.PI / 2 }); t.s(lathe([[0, 14], [15, 14], [13, 4], [4, 0], [0, 0]], 24), BRASS, 0, 58, 0);
    // The palm in a clay pot inside a basket: long leaves, split
    t = piece(L, 540, 0, -440); t.m(lathe([[0, 0], [33, 0], [40, 20], [44, 50], [43, 76], [45, 80], [45, 88], [40, 90], [38, 82], [0, 82]], 30), 0xc99a5e); for (let j = 0; j < 8; j++) for (let i = 0; i < 22; i++) { const a = (i + j % 2 / 2) / 22 * TAU, y = 8 + j * 9, r = 35 + 9 * Math.sin(Math.min(1, y / 60) * 1.5); t.m(cushion(9, 6, 3.4, 1.5), j % 3 ? 0xdcb074 : 0xb07a42, Math.sin(a) * r, y, Math.cos(a) * r, { ry: a }); } for (const s of [-1, 1]) t.m(torus(11, 2.6, 6, 16, Math.PI), 0xb07a42, s * 45, 84, 0, { ry: Math.PI / 2 }); t.m(cyl(38, 38, 4, 24), 0x4a3526, 0, 84, 0);
    for (let k = 0; k < 9; k++) { t.m(lathe([[8.4 - k * 0.4, 0], [10.6 - k * 0.4, 13], [8 - k * 0.4, 16]], 12), k % 2 ? 0x9a7650 : 0x86643f, Math.sin(k * 0.5) * 3 + k, 84 + k * 14.6, 0, { ry: k }); }
    const leaf = (a, l, h, droop, c) => { const dx = Math.cos(a), dz = Math.sin(a), at = q => [8 + dx * l * q, h + 34 * Math.sin(Math.min(1, q * 1.3) * 1.57) - droop * q * q, dz * l * q]; t.m(tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 1.5, 12, 5), 0x6f9a4a); for (let j = 1; j < 13; j++) for (const s of [-1, 1]) { const q = 0.16 + j * 0.068, [x, y, z] = at(q), w = 38 * Math.sin(Math.PI * Math.min(0.97, q * 0.86 + 0.12)) + 8, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, w * 0.45, 2.6, 3.6, w, -w * 0.3, 0, 0, 0, 0, w, -w * 0.3, 0, w * 0.45, 2.6, -3.6], 3)); g.computeVertexNormals(); t.m(g, j % 3 ? c : 0x86b45c, x, y, z, { ry: -a + s * (1.15 - q * 0.45), order: 'YXZ' }); } };
    for (let i = 0; i < 14; i++) { const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a), l = Math.min(96 + i % 4 * 14, dx > 0 ? 66 / Math.max(0.1, dx) : 200, dz < 0 ? 92 / Math.max(0.1, -dz) : 200); leaf(a, l, 212 + i % 3 * 12, 66 - i % 3 * 22 + (i > 10 ? -34 : 0), [0x5a944a, 0x4a8444, 0x6aa352][i % 3]); }
    // The launch pad: a cake tin upside down, its ring painted, tape for marks round it; the fuse, a string to two blocks
    t = piece(L, 0, 0, 20); t.s(lathe([[0, 14], [50, 14], [52, 13], [56, 13], [58, 14], [70, 14], [75, 12.4], [77, 9], [77, 3], [79, 2], [79, 0], [0, 0]], 52), 0xc4ccd4); t.p(torus(64, 2.2, 6, 52), YELLOW, 0, 13.8, 0, lay); t.p(torus(38, 1.5, 6, 40), RED, 0, 14, 0, lay); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; t.p(cushion(14, 0.8, 3.4, 0.3), RED, Math.sin(a) * 26, 14.3, Math.cos(a) * 26, { ry: a + Math.PI / 2 }); } for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; t.m(cushion(14, 0.8, 9, 0.3), i % 2 ? YELLOW : INK, Math.sin(a) * 94, 2.8, Math.cos(a) * 94, { ry: a }); }
    L.cloth.push(put(tube(FUSE.map(q => [...q]), 1.8, 70, 6), 0xf4e6bc, 0, 0, 0)); const r = 1.8; for (let i = 0; i < 40; i++) { const q = new THREE.CatmullRomCurve3(FUSE.map(v => new THREE.Vector3(...v))).getPointAt((i + 0.5) / 40); L.cloth.push(put(ball(r + 0.3, 6), 0xd2503f, q.x, q.y, q.z, { sy: 0.8 })); }
    for (const [i, y] of [[0, 14], [1, 42]]) { t = piece(L, FUSE.at(-1)[0], y, FUSE.at(-1)[2], { ry: 0.3 + i * 0.5 }); t.w(cushion(28, 28, 28, 3), 0xe6c48a); for (let k = 0; k < 4; k++) t.stick(['A', 'S', 'M', 'K'][(k + i) % 4], 24, 24, Math.sin(k * Math.PI / 2) * 14.2, 0, Math.cos(k * Math.PI / 2) * 14.2, { ry: k * Math.PI / 2 }); }
}

/** The colours as they are named (the renderer writes linear colours out unchanged), and numbers kept as small as they can be. */
function slim(g) {
    const n = g.attributes.normal.array, c = g.attributes.color.array, count = g.attributes.position.count, nor = new Int8Array(count * 4), col = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, n[i * 3 + k] || 0)) * 127); col[i * 4 + k] = Math.round(Math.max(0, Math.min(1, c[i * 3 + k])) * 255); } if (!nor[i * 4] && !nor[i * 4 + 1] && !nor[i * 4 + 2]) nor[i * 4 + 1] = 127; col[i * 4 + 3] = 255; }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.userData = {}; return g;
}
/** One mesh for each half of the room. */
function halves(parts, material, size, shadow = true) {
    const half = [[], []], box = new THREE.Box3(), c = new THREE.Vector3();
    for (const o of parts) { if (typeof o.color === 'number') o.color = new THREE.Color().setHex(o.color, THREE.LinearSRGBColorSpace); box.setFromBufferAttribute(o.geo.attributes.position).getCenter(c); half[c.x + (o.t.x ?? 0) < 0 ? 0 : 1].push(o); }
    return half.filter(q => q.length).map(q => { const g = groundShade(bakeGrain(q, size), 60, 0.7); if (!material.map) g.deleteAttribute('uv'); const m = new THREE.Mesh(slim(g), material); m.receiveShadow = shadow; m.castShadow = shadow; return m; });
}
export const buildFort = arena => {
    const group = new THREE.Group(), L = { wood: [], matt: [], cloth: [], paint: [], metal: [], glass: [], lamp: [], flat: [], extra: [], shine: shiny }; group.name = 'toybox:fort';
    const { dazzle } = buildShell(group, L); sofa(L); chairs(L); blanket(L, group); television(L); bookcase(L); armchair(L); table(L); standing(L); clutter(L);
    const both = { side: THREE.DoubleSide }, plain = map => { map.colorSpace = THREE.NoColorSpace; return map; }, kit = o => kitMaterial({ flatShading: false, ...both, ...o }), lambert = map => new THREE.MeshLambertMaterial({ map: plain(map), vertexColors: true, ...both });
    group.add(...halves(L.wood, lambert(woodGrain()), 120), ...halves(L.matt, lambert(grit()), 60), ...halves(L.cloth, lambert(weave()), 34), ...halves(L.paint, shiny(kit({ roughness: 0.34, metalness: 0 }), 0.3), 1), ...halves(L.metal, shiny(kit({ roughness: 0.3, metalness: quality().detail ? 0.85 : 0.2 }), 1.2), 1));
    const glass = halves(L.glass, shiny(kit({ roughness: 0.06, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false }), 0.8), 1, false), lamp = halves(L.lamp, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 1, false); for (const m of glass) m.renderOrder = 2;
    group.add(...glass, ...lamp, ...L.extra, contactShadows(arena.solids.filter(s => s.id !== 'pad')), pictures(L.flat));
    capture(group, LIVING_ROOM.sky, dazzle, [], { from: [0, 300, 0], sharp: false });
    return { group, blades: null };
};
