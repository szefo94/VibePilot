/**
 * The big table of Grandpa's workshop: a small country painted and glued on its boards, with the railway round it.
 *
 *   table(group, L)   its parts go into the lists of workshopLook.js; the painted top, the grass and the pond are meshes of their own
 *   LAMPS, PANES      where the street lamps and the lit windows are, [x, y from the floor, z, turn]: workshopThings.js lights them with the power
 * None of what stands on it is solid but what workshopMap.js names, and none of it is higher than the trees were before: planes come low here.
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { block, cyl, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { along } from '../toys.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { shiny } from './bathroomShine.js';
import { LINE, LOOP, TOP } from './workshopMap.js';
import { POND, ROAD, grit, meadow, stuck } from './workshopPaint.js';

const F = groundLevel, TAU = Math.PI * 2, OAK = 0xa87c52, PINE = 0xd9b483, DARK = 0x6b4c34, STEEL = 0xb4bcc4, CREAM = 0xf0e6cf, RED = 0xc4453a, YELLOW = 0xe5b23c, TEAL = 0x3f8a8c, BRASS = 0xc9a052, BLUE = 0x4a7299;
/** A cottage each: x, z, turn, walls, roof, scale. */
const HOUSES = [[-172, 12, 0.5, 0xf2e6cc, 0xb5523c, 1], [38, 82, 2.9, 0xd9e2dc, 0x7a6a5a, 0.9], [206, 118, 3.4, 0xf0d9a8, 0xa84a38, 1], [-30, -92, 0.2, 0xe9d3c0, 0x5f7480, 0.95]];
export const LAMPS = [[-228, TOP + 27, 72], [-122, TOP + 27, 70], [4, TOP + 27, -24], [118, TOP + 27, 28], [222, TOP + 27, 74], [-240, TOP + 27, -40]];
export const PANES = [...HOUSES.flatMap(([x, z, a, , , s]) => [[-9, 13], [9, 13]].map(([u, y]) => [x + (Math.cos(a) * u + Math.sin(a) * 13.4) * s, TOP + y * s, z + (-Math.sin(a) * u + Math.cos(a) * 13.4) * s, a])), ...[-14, 14].map(z => [-268.6, TOP + 25, z, -Math.PI / 2])];

function railway(L) {
    const v = new THREE.Vector3(), r = stream(3), lay = (at, length) => {
        const n = Math.round(length / 14.5), rails = [[], []], bed = [];
        for (let i = 0; i < n; i++) { const a = at((i + 0.5) / n * length, v); L.wood.push(put(block(46, 4, 7.5), [0x7a5a40, 0x8a6848, 0x6f5038][i % 3], v.x, TOP + 2.8, v.z, { ry: a + r(-0.03, 0.03) })); for (const s of [-1, 1]) L.metal.push(put(block(5, 1.6, 6), 0x5a5048, v.x + Math.cos(a) * 15 * s, TOP + 5, v.z - Math.sin(a) * 15 * s, { ry: a })); }
        for (let i = 0; i <= n; i++) { const a = at(Math.min(length - 0.01, i / n * length), v), c = Math.cos(a), s = -Math.sin(a); for (const k of [0, 1]) rails[k].push([v.x + (k ? -15 : 15) * c, TOP + 6.6, v.z + (k ? -15 : 15) * s]); bed.push([v.x, v.z, c, s]); }
        for (const q of rails) L.metal.push(put(tube(q, 1.8, n * 2, 6), 0xc4ccd2, 0, 0, 0));
        // Ballast: a low bank of grit under the sleepers, its edge never straight
        const pos = [], half = [30, 24, 0, -24, -30]; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const c = (a, b) => { const [x, z, p, q] = bed[a], w = half[b] * (1 + (b % 4 ? 0 : 0.16 * (noise(x * 0.1, z * 0.1) - 0.5))); return [x + p * w, F + TOP + (b % 4 ? 2.2 : 0.4), z + q * w]; }; const A = c(i, j), B = c(i + 1, j), C = c(i, j + 1), D = c(i + 1, j + 1); pos.push(...A, ...C, ...B, ...B, ...C, ...D); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); L.matt.push({ geo: g, color: 0xb3a894, t: {} });
    };
    lay((s, out) => along(LOOP, s, out), LINE.length);
    LINE.points.forEach(({ s, to }, i) => {
        const o = new THREE.Vector3(); along(LOOP, s, o); lay((k, out) => { out.set(o.x + to[0] * k, 0, o.z + to[1] * k); return Math.atan2(to[0], to[1]); }, LINE.siding[i]);
        const end = LINE.siding[i] + 4, b = inside(L.paint, o.x + to[0] * end, TOP, o.z + to[1] * end, { ry: Math.atan2(to[0], to[1]) }); b(cushion(44, 6, 5, 1.4), RED, 0, 13, 0); for (const x of [-15, 15]) b(block(5, 16, 5), 0xf0e6cf, x, 8, 0); // a buffer stop
    });
}
/** How far (x, z) is from the middle of the nearest track. */
function track() {
    const pts = [], v = new THREE.Vector3(); for (let s = 0; s < LINE.length; s += 12) { along(LOOP, s, v); pts.push([v.x, v.z]); }
    LINE.points.forEach(({ s, to }, i) => { along(LOOP, s, v); for (let k = 0; k < LINE.siding[i] + 10; k += 12) pts.push([v.x + to[0] * k, v.z + to[1] * k]); });
    return (x, z) => Math.sqrt(pts.reduce((m, [a, b]) => Math.min(m, (a - x) ** 2 + (b - z) ** 2), 1e9));
}
const road = () => { const [[x0, z0], [a, b, c, d, x1, z1]] = ROAD, pts = Array.from({ length: 60 }, (_, i) => { const t = i / 59, q = 1 - t; return [q ** 3 * x0 + 3 * q * q * t * a + 3 * q * t * t * c + t ** 3 * x1, q ** 3 * z0 + 3 * q * q * t * b + 3 * q * t * t * d + t ** 3 * z1]; }); return (x, z) => Math.sqrt(pts.reduce((m, [p, q]) => Math.min(m, (p - x) ** 2 + (q - z) ** 2), 1e9)); };

function village(L) {
    const r = stream(19);
    // The station: a platform with its edge, a house under a deep roof, a clock, a bench, a sign
    let p = inside(L.paint, -262, TOP, 0), m = inside(L.matt, -262, TOP, 0), w = inside(L.wood, -262, TOP, 0); m(cushion(46, 9, 126, 2), 0xb9b0a0, 0, 4.5, 0); p(block(3, 1.4, 124), CREAM, -21, 9.6, 0); m(cushion(34, 34, 52, 2), 0xc87a5c, 6, 27, 0); for (const y of [12, 24, 36]) m(block(35, 1.2, 53), 0xe8d8bc, 6, y + 4, 0); m(profile([[-28, 0], [0, 19], [28, 0]], 66, 1), 0x5a6670, 4, 44, 0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m(block(1.4, 1, 66), 0x4a555e, 4 + s * (25 - i * 4.4), 46.4 + i * 3, 0, { rz: -s * 0.6 });
    m(cushion(8, 18, 8, 1.4), 0xb5684a, 12, 62, 16); for (const z of [-28, 28]) w(cyl(1.4, 1.4, 34, 6), DARK, -20, 26, z); w(cushion(4, 3, 60, 1), DARK, -20, 43, 0); w(cushion(12, 22, 3, 1), 0x5f3f2a, -11.6, 21, 0, { ry: Math.PI / 2 }); p(cyl(7, 7, 3, 20), BRASS, -13, 52, 0, { rz: Math.PI / 2 }); p(cyl(6, 6, 3.6, 20), 0xf8f2e2, -13, 52, 0, { rz: Math.PI / 2 }); p(block(0.6, 5, 1), 0x222222, -15.2, 54, 0); p(block(0.6, 1, 4), 0x222222, -15.2, 52, 1.6);
    for (const z of [-44, 44]) { w(cushion(9, 1.6, 22, 0.6), 0xb57a46, -8, 14, z); w(cushion(1.6, 9, 22, 0.6), 0xb57a46, -3, 18, z); for (const e of [-8, 8]) w(block(8, 5, 1.6), DARK, -7, 11, z + e); } for (const z of [-56, 56]) { w(cyl(1, 1, 22, 6), DARK, -16, 20, z); stuck(L.flat, -262, TOP, 0, {})('station', 30, 7.4, -17.6, 29, z, { ry: -Math.PI / 2 }); w(block(1.4, 8.4, 31), DARK, -16.4, 29, z); }
    for (const [x, z, a, wall, roof, s] of HOUSES) {
        p = inside(L.paint, x, TOP, z, { ry: a, s }); m = inside(L.matt, x, TOP, z, { ry: a, s }); m(cushion(36, 22, 26, 1.6), wall, 0, 11, 0); m(block(38, 4, 28), 0x9a8f80, 0, 2, 0); m(profile([[-17, 0], [0, 17], [17, 0]], 42, 1), roof, 0, 21, 0, { ry: Math.PI / 2 }); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) m(block(42.6, 1, 1.4), new THREE.Color(roof).multiplyScalar(0.8).getHex(), 0, 23 + i * 3.3, q * (14.6 - i * 3.2), { rx: q * 0.78 }); m(block(6, 13, 6), 0xb5684a, 10, 37, -5); m(block(7.4, 2, 7.4), 0x8a5a44, 10, 44, -5);
        p(block(6.6, 13, 1.6), [TEAL, RED, BLUE, 0x5c8a63][Math.abs(Math.round(x)) % 4], 0, 6.6, 13.4); for (const u of [-9.4, 9.4]) { p(block(9, 9.4, 1), CREAM, u, 13, 13); p(block(3, 9.4, 1.8), [TEAL, RED, BLUE, 0x5c8a63][Math.abs(Math.round(x)) % 4], u + Math.sign(u) * 6.2, 13, 13.2); m(block(9, 2.4, 3), 0x7a5a40, u, 7.4, 14.6); for (let i = 0; i < 4; i++) m(ball(1.3, 5), [0xe2493c, 0xf0c84a][i % 2], u - 3 + i * 2, 9.2, 15); }
        for (let i = 0; i < 7; i++) if (i !== 3) p(block(2, 6, 0.9), 0xf4efe2, -18 + i * 6, 3, 26); for (const q of [-13, 13]) p(block(q < 0 ? 16 : 16, 1.2, 0.8), 0xf4efe2, q * 0.85, 4, 25.6);
    }
    // Lamps along the road, telegraph poles along the line
    for (const [x, y, z] of LAMPS) { p = inside(L.paint, x, TOP, z); p(cyl(0.8, 1.4, y - TOP, 7), 0x2f3a3a, 0, (y - TOP) / 2, 0); p(cyl(2.4, 2.8, 2, 8), 0x2f3a3a, 0, 1, 0); p(lathe([[4, 0], [1, 3], [0, 4]], 12), 0x2f3a3a, 0, y - TOP + 2, 0); }
    const poles = [[-130, -132], [0, -134], [130, -132], [-130, 132], [0, 134]]; for (const [x, z] of poles) { w = inside(L.wood, x, TOP, z); w(cyl(1.4, 1.9, 44, 7), 0x7a5a40, 0, 22, 0); w(block(2, 2.2, 18), 0x7a5a40, 0, 39, 0); for (const q of [-7, 7]) L.paint.push(put(cyl(1.1, 1.4, 3, 7), 0xf4efe2, x, TOP + 41.4, z + q)); }
    for (const z of [-7, 7]) for (const [i, j] of [[0, 1], [1, 2], [3, 4]]) { const [a, b] = [poles[i], poles[j]]; L.matt.push(put(tube([[a[0], TOP + 42.6, a[1] + z], [(a[0] + b[0]) / 2, TOP + 37, (a[1] + b[1]) / 2 + z], [b[0], TOP + 42.6, b[1] + z]], 0.35, 10, 4), 0x3a3a3a, 0, 0, 0)); }
    // A cart, a car, people waiting, cows behind their fence, sheaves on the field, hives
    const car = (x, z, a, c) => { const q = inside(L.paint, x, TOP + 1, z, { ry: a }); q(cushion(11, 6, 23, 2.6), c, 0, 5, 0); q(cushion(10, 6, 11, 2.6), 0xdcebf0, 0, 10, -1); q(cushion(9, 1.6, 9, 1), c, 0, 13, -1); for (const u of [-5, 5]) for (const v of [-7, 7]) q(cyl(2.6, 2.6, 2, 12), 0x26282b, u, 2.6, v, { rz: Math.PI / 2 }); for (const u of [-3, 3]) q(ball(1.2, 6), 0xfff2c0, u, 5, 11.4); }; car(-98, 82, 1.9, RED); car(150, 38, -1.05, 0x4a8ab8);
    for (const [x, z, c] of [[-279, -30, BLUE], [-277, 34, RED], [-274, 40, 0x5c8a63], [-150, 44, YELLOW], [66, 60, TEAL]]) { const q = inside(L.paint, x, TOP + (x < -260 ? 9 : 0), z, { ry: x }); q(lathe([[0, 0], [2.8, 0], [2.4, 7], [1.2, 10], [0, 10]], 10), c, 0, 0, 0); q(ball(2.2, 8), 0xf0c8a0, 0, 12, 0); q(ball(2.3, 8), 0x5a3a24, 0, 12.8, -0.5, { sy: 0.8 }); }
    for (const [x, z, a] of [[30, 214, 0.4], [70, 232, 2], [-40, 226, 1.2]]) { const q = inside(L.matt, x, TOP, z, { ry: a }); q(cushion(8, 8, 17, 3.4), 0xf4efe2, 0, 8, 0); q(cushion(8.4, 5, 6, 2.4), 0x4a3a30, 0, 9, -2); q(cushion(5, 5, 8, 2), 0xf4efe2, 0, 9.6, 11); q(cushion(3.4, 3, 2, 1), 0xe0a898, 0, 8.6, 15); for (const u of [-2.6, 2.6]) for (const v of [-6, 6]) q(cyl(1, 0.9, 6, 6), 0xe4dccb, u, 3, v); }
    for (let i = 0; i < 12; i++) { L.wood.push(put(block(1.6, 9, 1.6), PINE, -84 + i * 18, TOP + 4.5, 196)); if (i < 11) for (const y of [4, 7.4]) L.wood.push(put(block(18, 1.4, 1), PINE, -75 + i * 18, TOP + y, 196)); }
    for (let i = 0; i < 8; i++) { const x = 408 + (i % 3) * 22 + r(-3, 3), z = -232 + Math.floor(i / 3) * 38 + r(-4, 4), q = inside(L.matt, x, TOP, z); q(lathe([[0, 0], [6, 0], [3, 8], [2.6, 10], [5.6, 17], [0, 15]], 9), 0xe5c060, 0, 0, 0); q(new THREE.TorusGeometry(3, 0.8, 5, 10), 0xb58a3a, 0, 9, 0, { rx: Math.PI / 2 }); }
    // Tools of the modeller at the table's edge: a brush in its jar, two tubes of paint; the pond's reeds
    for (let i = 0; i < 26; i++) { const a = r(0, TAU), x = POND[0] + Math.cos(a) * (POND[2] + 1), z = POND[1] + Math.sin(a) * (POND[3] + 1); if (Math.hypot(x - 60, z + 40) < 34) continue; L.matt.push(put(cyl(0.4, 0.7, 13, 4), 0x7f9a4a, x, TOP + 6, z, { rz: r(-0.2, 0.2) })); if (i % 3 === 0) L.matt.push(put(cushion(1.8, 5, 1.8, 0.9), 0x6a4a30, x, TOP + 13, z)); }
    { const q = inside(L.paint, POND[0] + 24, TOP + 1.2, POND[1] + 6, { ry: 0.6 }); q(profile([[-4, 0], [4, 0], [5, 4], [-5, 4]], 18, 1), RED, 0, 0, 0); q(cyl(0.4, 0.4, 20, 5), PINE, 0, 13, 0); q(profile([[0, 0], [9, 0], [0, 15]], 0.5, 0), 0xf8f2e2, 0, 6, 0, { ry: Math.PI / 2 }); }
    for (const [x, z, a, c] of [[-352, 246, 0.3, 0x3f7cc4], [-330, 250, -0.2, YELLOW]]) { const q = inside(L.metal, x, TOP + 3, z, { ry: a }); q(cushion(8, 5, 26, 2.4), 0xd8dcde, 0, 0, 0); q(cushion(8.6, 5.4, 12, 2.4), c, 0, 0, 0); q(cyl(2, 2, 5, 8), 0x2a2a2a, 0, 0, 15, { rx: Math.PI / 2 }); }
}
/** Trees glued on by somebody patient: firs of drooping branches, apple trees of tufts. */
function trees(L) {
    const r = stream(27), FIR = [0x5a8a50, 0x4f7d49, 0x6a9858], LEAF = [0x86ab4c, 0x779f46, 0x9aba5a];
    for (const [x, z, k] of [[-196, 86, 0.8], [-120, 96, 0.7], [226, 6, 0.9], [252, -36, 1.1], [246, 34, 0.7], [-78, -104, 1], [40, -112, 0.75], [450, 40, 1], [462, -20, 0.8], [-216, -56, 0.9], [474, 12, 0.7], [-456, 96, 1], [-470, 130, 0.8], [470, -86, 0.8]]) {
        L.matt.push(put(cyl(1.8 * k, 3 * k, 14 * k, 7), 0x6a4a34, x, TOP + 7 * k, z)); for (let i = 0; i < 5; i++) { const q = (18 - i * 3.2) * k, g = new THREE.ConeGeometry(q, 15 * k, 16, 1, true), at = g.attributes.position; for (let j = 0; j < at.count; j++) if (at.getY(j) < 0) { const s = j % 2 ? 1.08 : 0.8; at.setXYZ(j, at.getX(j) * s, at.getY(j) - (j % 2 ? 2.4 * k : -1.6 * k), at.getZ(j) * s); } g.computeVertexNormals(); L.matt.push(put(g, FIR[(i + Math.abs(Math.round(x))) % 3], x, TOP + (15 + i * 8.4) * k, z, { ry: i * 0.7 + x })); }
    }
    for (const [x, z, k] of [[-146, -56, 1], [-104, -34, 0.8], [110, 116, 1], [150, 96, 0.8], [-214, 50, 0.7], [236, 110, 0.9], [100, -108, 0.9], [-394, 232, 1], [-448, 190, 0.8], [180, -8, 0.8], [-190, -30, 0.7]]) {
        L.matt.push(put(tube([[x, TOP, z], [x + 1.5 * k, TOP + 9 * k, z], [x - k, TOP + 18 * k, z + k]], 2 * k, 6, 7), 0x7a5a40, 0, 0, 0)); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i ? 9 * k : 0, y = (24 + (i % 3) * 6) * k; L.matt.push(put(new THREE.IcosahedronGeometry(r(7, 10) * k, 1), LEAF[i % 3], x + Math.cos(a) * q, TOP + y, z + Math.sin(a) * q, { sy: 0.8, ry: i })); } if (k > 0.75) for (let i = 0; i < 8; i++) { const a = i * 2.4 + 1; L.paint.push(put(ball(1.5, 6), RED, x + Math.cos(a) * 15.5 * k, TOP + (24 + (i % 4) * 4) * k, z + Math.sin(a) * 15.5 * k)); }
    }
    for (let i = 0; i < 46; i++) { const [x, z] = [[-172, 12], [38, 82], [206, 118], [-30, -92], [-262, 0]][i % 5], a = r(0, TAU), d = r(30, 42); const q = r(2.6, 5); L.matt.push(put(new THREE.IcosahedronGeometry(q, 1), LEAF[i % 3], x + Math.cos(a) * d * (i % 5 === 4 ? 0.2 : 1) + (i % 5 === 4 ? 28 : 0), TOP + q * 0.5, z + Math.sin(a) * d, { sy: 0.8 })); }
}
/** Tufts of dyed fibre, one instanced mesh: none on the lowest graphics level. */
function grass(group) {
    const n = { high: 1500, medium: 700 }[quality().name] ?? 0; if (!n) return;
    const blades = 5, pos = [], col = []; for (let i = 0; i < blades; i++) { const a = i * 2.4, lean = 1.6 + (i % 3), x = Math.cos(a), z = Math.sin(a), h = 4 + (i % 3) * 1.6; const p = [[x * 0.4 - z * 0.7, 0, z * 0.4 + x * 0.7], [x * 0.4 + z * 0.7, 0, z * 0.4 - x * 0.7], [x * lean, h, z * lean]]; for (const j of [0, 1, 2, 1, 0, 2]) { const k = j < 2 ? 0.6 : 1; pos.push(...p[j]); col.push(k, k, k * 0.92); } } // both faces, both lit from above
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), n), r = stream(71), far = track(), way = road(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), tone = [0x7f9c4c, 0x6d8d44, 0x93a656, 0xa39f58]; let k = 0;
    for (let i = 0; i < n * 8 && k < n; i++) { const x = r(-488, 488), z = r(-258, 258); if (far(x, z) < 33 || way(x, z) < 28 || Math.hypot((x - POND[0]) / (POND[2] + 12), (z - POND[1]) / (POND[3] + 11)) < 1 || (x < -362 && Math.abs(z) < 60) || HOUSES.some(h => Math.hypot(x - h[0], z - h[1]) < 24) || noise(x * 0.02, z * 0.02) < 0.36) continue;
        const s = r(0.8, 1.7); m.compose(new THREE.Vector3(x, F + TOP + 0.6, z), q.setFromEuler(e.set(0, r(0, TAU), 0)), new THREE.Vector3(s, s, s)); mesh.setMatrixAt(k, m); mesh.setColorAt(k++, c.setHex(tone[i % 4], THREE.LinearSRGBColorSpace)); }
    mesh.count = k; mesh.computeBoundingSphere(); mesh.receiveShadow = true; group.add(mesh);
}
export function table(group, L) {
    const top = new THREE.MeshLambertMaterial({ map: meadow() }), fine = { value: grit() }; // a second, finer picture keeps the paint sharp under a plane that flies a hand's breadth over it
    top.onBeforeCompile = s => { s.uniforms.uFine = fine; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFine;').replace('#include <map_fragment>', '#include <map_fragment>\n{ float f = texture2D(uFine, vMapUv * vec2(20.0, 10.8)).g * texture2D(uFine, vMapUv * vec2(6.3, 3.4)).g; diffuseColor.rgb *= 0.2 + 0.72 * f; }'); }; top.customProgramCacheKey = () => 'workshop.table';
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(992, 532).rotateX(-Math.PI / 2), top); sheet.position.set(0, F + TOP + 0.6, 0); sheet.receiveShadow = true; group.add(sheet);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 44).rotateX(-Math.PI / 2), shiny(new THREE.MeshStandardMaterial({ color: 0x3f8296, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55 }), 0.9)); water.scale.set(POND[2], 1, POND[3]); water.position.set(POND[0], F + TOP + 1.4, POND[1]); water.rotation.y = -0.12; group.add(water);
    // The boards, their edge, the trestles
    for (let i = 0; i < 6; i++) L.wood.push(put(block(1000, 25, 89.6), [PINE, 0xd2aa78, 0xdfbc8e][i % 3], 0, TOP - 13, -225 + i * 90)); for (const s of [-1, 1]) { L.wood.push(put(cushion(1006, 17, 7, 2), OAK, 0, TOP - 6, s * 269), put(cushion(7, 17, 540, 2), OAK, s * 499, TOP - 6, 0)); for (let x = -450; x <= 450; x += 150) L.metal.push(put(ball(2.2, 6), STEEL, x, TOP - 7, s * 272.6)); }
    for (const a of [-1, 1]) { for (const b of [-1, 1]) { L.wood.push(put(block(28, TOP - 24, 28), OAK, a * 400, (TOP - 24) / 2, b * 200)); L.wood.push(put(block(12, 74, 14), DARK, a * 376, 150, b * 200, { rz: a * 0.75 })); L.metal.push(put(cyl(5, 5, 32, 6), STEEL, a * 400, 60, b * 200, { rx: Math.PI / 2 }), put(cyl(5, 5, 32, 6), STEEL, a * 400, 160, b * 200, { rz: Math.PI / 2 })); } L.wood.push(put(block(20, 22, 400), OAK, a * 400, 60, 0), put(block(24, 18, 500), DARK, a * 400, TOP - 34, 0)); } L.wood.push(put(block(800, 22, 20), OAK, 0, 60, 0));
    railway(L); village(L); trees(L); grass(group);
    // The blocks somebody left there, his mug, the glue
    const b = inside(L.paint, -60, TOP, 40), n = inside(L.wood, -60, TOP, 40); [[-24, 0, RED], [8, 0, YELLOW], [36, 0, TEAL], [-8, 20, 0x3f7cc4], [22, 20, RED]].forEach(([x, y, c], i) => { const z = i % 2 * 10 - 5; n(cushion(28, 19, 28, 2), PINE, x, y + 10, z, { ry: i * 0.3 }); b(cushion(29, 14, 20, 2), c, x, y + 10, z, { ry: i * 0.3 }); b(cushion(20, 14, 29, 2), c, x, y + 10, z, { ry: i * 0.3 }); });
    const mug = inside(L.paint, 60, TOP, -40); mug(lathe([[0, 2], [17, 2], [18, 0], [19, 6], [19, 40], [17.6, 42], [16, 40], [16, 6], [0, 6]], 32), BLUE); mug(cyl(15.8, 15.8, 1, 26), 0x4a2c1a, 0, 33, 0); mug(tube([[18, 34, 0], [32, 32, 0], [33, 16, 0], [18, 11, 0]], 3.4, 18, 9), BLUE); mug(lathe([[19.4, 28], [19.8, 30], [19.8, 34], [19.4, 36]], 32), CREAM); for (let i = 0; i < 9; i++) mug(ball(2, 6), CREAM, Math.sin(i * 0.7) * 18.6, 20, Math.cos(i * 0.7) * 18.6);
    const glue = inside(L.paint, 120, TOP, 60); glue(lathe([[0, 0], [14, 0], [15, 2], [15, 44], [13, 50], [7, 55], [5.4, 60], [0, 60]], 24), CREAM); glue(lathe([[0, 58], [7, 58], [6.4, 64], [2, 76], [0, 77]], 16), RED); glue(ball(2.4, 8), 0xfaf6ea, 5, 60, 5); stuck(L.flat, 120, TOP, 60, {})('glue', 34, 26, 0, 26, 15.4, { bend: 15.4 }); stuck(L.flat, 120, TOP, 60, { ry: Math.PI })('glue', 34, 26, 0, 26, 15.4, { bend: 15.4 });
}
