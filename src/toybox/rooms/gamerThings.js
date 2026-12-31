/**
 * What stands and lies about in the gamer's bedroom and what moves in it (gamer.js).
 *
 *   extras(group, out, map)          the solids the Toybox adds to the room, each filling its solid (places.js gamer): shelf with books, console and
 *                                    globe, amplifier, guitar, skateboard, speakers, bin, cans; the toy car and the football; the dock and the switch
 *   clutter(out)                     pizza, game cases, a magazine, slippers, cables … none of it solid: it lies flat, and nothing lies in the robot
 *                                    vacuum's way (places.js, the stage's `path`)
 *   movingThings(group, out, arena)  → step(t): the game on the monitor, colours running through strips and panels, the PC's fans, a neon sign, two
 *                                    model jets on threads, dust in the lamp's light
 * `out` holds the lists of parts of gamerLook.js.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { groundLevel } from '../../config.js';
import { drawCan, screenOf } from '../../world/bedroom/furniture.js';
import { ball, block, cushion, cyl, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { dockModel, switchPlate, switchRocker } from '../models.js';
import { gores } from './grainKit.js';
import { arcade } from './gamerPaint.js';

const TAU = Math.PI * 2, F = groundLevel, HALF = Math.PI / 2;
const PINK = 0xff3d9a, CYAN = 0x2fe0ff, VIOLET = 0x8a5cff, LIME = 0x9dff5a, AMBER = 0xffb648;
const WHITE = 0xf3f1ea, BLACK = 0x17181e, DARK = 0x2a2c38, GREY = 0x4b4e60, STEEL = 0x9aa1ae, CHROME = 0xc9ced8, RED = 0xd8412f, OAK = 0xa87a50, MAPLE = 0xd8a868, CREAM = 0xf0e6d6;
const bar = (w, h, d) => new THREE.BoxGeometry(w, h, d);
/** A closed smooth outline through a few points, for `profile`. */
const smooth = (pts, n = 56) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(n).slice(0, -1).map(q => [q.x, q.y]);

// --- The solids of the Toybox ---------------------------------------------------------------------------------------------------
/** The games console on the shelf, its front to the room (+x): a slot for each cartridge, and a lamp before it that the delivery lights. */
function gameConsole(group, still, desk) {
    const X = -380, Z = desk.z, PALE = 0xc9cbd6, INK = 0x0d0e12;
    const at = (geo, color, dx, y, dz, t) => still.push(put(geo, color, X + dx, y, Z + dz, t));
    for (const dx of [-24, 24]) for (const dz of [-44, 44]) at(cyl(4, 4, 3, 10), INK, dx, 343.5, dz); // feet
    at(block(60, 9, 106), DARK, 0, 349, 0); // the body, a step in, and the pale deck on it
    at(block(57, 2, 103), INK, 0, 353.5, 0); at(block(60, 6, 106), PALE, 0, 357, 0);
    at(bar(1, 1.6, 98), CYAN, 29.8, 353.8, 0); // a stripe across the front
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) at(bar(5, 6, 1), INK, -18 + i * 9, 349, s * 53); // vents
    // The front: power and reset, two controller ports
    at(cyl(3.6, 3.6, 3, 14), RED, 30.5, 349, -38, { rz: HALF }); at(bar(2, 3, 9), PALE, 30.2, 349, -26);
    for (const dz of [14, 34]) { at(block(3, 6, 13), INK, 29.6, 349, dz); for (let i = -1; i <= 1; i++) at(bar(1, 1.4, 1.4), 0x8a8f9c, 31.2, 349, dz + i * 3.4); }
    for (const z of desk.slots) { // the slots' collars, open in the middle
        at(block(17, 3, 32), DARK, 0, 360.5, z - Z); at(bar(9, 0.8, 27), INK, 0, 362, z - Z);
    }
    const lamp = (color, emissive, z) => { const m = new THREE.Mesh(bar(4, 1.6, 12), new THREE.MeshStandardMaterial({ color, emissive })); m.position.set(X + 19, F + 360.8, z); group.add(m); return m; };
    desk.lamps.splice(0, Infinity, ...desk.slots.map(z => lamp(0x4a4e5e, 0x000000, z)));
    const power = lamp(0x18301f, 0x18d860, Z - 50); power.scale.set(1, 1, 0.35); power.position.x = X + 24;
}
function shelf({ wood, gloss, lights, glow, flat }) {
    wood.push(put(block(70, 12, 300), OAK, -377, 336, 60)); lights.push(put(bar(2.4, 2.4, 280), VIOLET, -352, 329, 60)); glow.push({ at: [-409.5, 268, 60], w: 380, h: 190, color: VIOLET, k: 0.42, ry: HALF });
    for (const z of [-60, 60, 180]) gloss.push(put(profile([[0, 0], [56, 0], [56, -5], [6, -44], [0, -44]], 6, 0.8), BLACK, -411, 330, z));
    // Games in their cases and books, spines to the room, all within the two solids
    const row = (z0, sizes, first, top) => { let z = z0; sizes.forEach(([d, h, lean = 0], i) => { const mid = z + d / 2, x = -386 + i % 2 * 1.5; gloss.push(put(block(47, h, d - 0.8), i % 3 ? DARK : GREY, x, 342 + h / 2, mid, { rx: lean })); if (top) gloss.push(put(bar(45, 0.6, d - 3), CREAM, x - 1, 342 + h + 0.2, mid)); flat.push({ name: `spine${first + i}`, at: [x + 24, 342 + h / 2, mid], w: d - 1.6, h: h - 1.4, ry: HALF, rz: lean }); z += d; }); };
    row(140, [[10, 72], [10, 72], [10, 70], [10, 72], [10, 68], [10, 72]], 0); row(86, [[8, 58], [7, 61], [8, 54], [7, 60], [7, 50], [7, 57]], 6, true);
    // A cup won somewhere, between the console and the books
    const c = inside(gloss, -380, 342, 74); c(cyl(8, 9, 6, 20), 0x3a2418, 0, 3); c(cyl(2, 4, 8, 14), AMBER, 0, 10); c(new THREE.LatheGeometry([[1.6, 0], [7, 5], [8.4, 12], [8.8, 19], [7.8, 19], [6, 7], [0, 4]].map(p => new THREE.Vector2(...p)), 24), 0xf0b840, 0, 13); for (const s of [-1, 1]) c(new THREE.TorusGeometry(5, 1, 6, 14, Math.PI), 0xf0b840, 0, 24, s * 8.4, { ry: HALF, rz: 0, rx: s * HALF });
    // The globe on its stand: seas, land with a pale coast, ice
    const land = (x, y, z) => noise(x * 0.075 + 9, y * 0.075 + z * 0.06 + 4) + 0.35 * noise(x * 0.2 - z * 0.16, y * 0.2 + 2) - 0.12, g = inside(gloss, -378, 372, -66, { rz: -0.35, ry: 0.4 });
    gloss.push(put(gores(new THREE.SphereGeometry(21.4, 44, 30), (x, y, z) => { const k = land(x, y, z); return Math.abs(y) > 19 ? 0xf6fbff : k > 0.62 ? 0x9a8a52 : k > 0.56 ? 0x5fb865 : k > 0.53 ? 0xe8dca0 : 0x3a86d0; }), null, -378, 372, -66, { rz: -0.35, ry: 0.4 }));
    g(new THREE.TorusGeometry(23.4, 1.1, 6, 30, Math.PI * 1.15), CHROME, 0, 0, 0, { rz: -HALF * 1.15 }); for (const s of [-1, 1]) g(ball(2, 8), CHROME, 0, s * 22.6, 0); gloss.push(put(cyl(13, 15, 4, 24), 0x5a3a28, -378, 344, -66), put(cyl(2, 2, 6, 10), CHROME, -378, 347, -66));
}
function amplifier({ gloss, fabric, lights, flat, glow }) { // its front to the west
    const at = inside(gloss, 366, 60, 350, { ry: -HALF }), soft = inside(fabric, 366, 60, 350, { ry: -HALF });
    at(cushion(110, 118, 74, 5), 0x34303f, 0, 0, 0); at(block(100, 106, 2), BLACK, 0, 0, 36.6); soft(cushion(95, 72, 3, 1.4), 0x9a8a78, 0, -15, 37); at(block(98, 24, 3), 0xb08a4c, 0, 40, 37);
    for (const [w, h, x, y] of [[99, 2, 0, 22], [99, 2, 0, -52.6], [2, 76, -49, -15], [2, 76, 49, -15]]) at(bar(w, h, 4), 0xe8dcc0, x, y, 37.4);
    for (let i = 0; i < 5; i++) { at(cyl(5, 5.6, 5, 18), BLACK, -32 + i * 14, 42, 40.6, { rx: HALF }); at(bar(1, 4, 0.6), WHITE, -32 + i * 14, 44, 43.4); for (let q = -3; q <= 3; q++) at(bar(0.7, 1.7, 0.5), BLACK, -32 + i * 14 + Math.sin(q * 0.75) * 7.6, 42 + Math.cos(q * 0.75) * 7.6, 38.8, { rz: -q * 0.75 }); }
    at(cyl(3.6, 3.6, 3, 14), CHROME, -46, 42, 39, { rx: HALF }); at(cyl(2, 2, 3.4, 10), BLACK, -46, 42, 39.2, { rx: HALF }); inside(lights, 366, 60, 350, { ry: -HALF })(ball(2.6, 10), 0xff5a3a, 43, 42, 39);
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) at(cushion(13, 13, 13, 5), CHROME, a * 50, b * 54, c * 32);
    at(tube([[52, 26, -14], [60, 20, -12], [60, 20, 12], [52, 26, 14]], 3, 14, 8), BLACK); flat.push({ name: 'amp', at: [326.9, 32, 371], w: 40, h: 12.5, ry: -HALF });
    glow.push({ at: [322, 60, 350], w: 90, h: 90, color: AMBER, k: 0.05, ry: -HALF });
}
function guitar({ wood, gloss }) { // on a stand, leaning back a little, its face to the west
    const t = { ry: -HALF, rx: -0.05 }, at = inside(gloss, 374, 6, 470, t), grain = inside(wood, 374, 6, 470, t);
    const body = smooth([[-34, 10], [-38, 30], [-29, 50], [-27, 62], [-35, 82], [-31, 103], [-23, 108], [-16, 92], [0, 84], [14, 88], [22, 100], [29, 95], [33, 80], [26, 60], [29, 46], [38, 28], [33, 9], [0, 2]]);
    at(profile(body, 9, 3), RED, 0, 0, 0); at(profile(body.map(([x, y]) => [x * 0.985, (y - 52) * 0.985 + 52]), 4, 2.6), 0x8a1f1c, 0, 0, -3);
    at(profile(smooth([[-22, 28], [-24, 50], [-19, 66], [-25, 80], [-14, 88], [8, 82], [12, 62], [10, 40], [22, 24], [10, 16], [-6, 20]], 40), 1.2, 0.4), WHITE, 0, 0, 7.6);
    for (const y of [36, 50, 64]) { at(cushion(25, 7, 4, 2), BLACK, 0, y, 9); for (let i = 0; i < 6; i++) at(cyl(1, 1, 1, 6), CHROME, -7.5 + i * 3, y, 11.2, { rx: HALF }); }
    at(cushion(26, 9, 5, 1.6), CHROME, 0, 22, 9); for (const [x, y] of [[20, 34], [26, 24], [18, 18]]) at(cyl(3.4, 4, 4, 16), 0xf0dcae, x, y, 10, { rx: HALF }); at(tube([[10, 24, 11], [20, 34, 15], [22, 52, 15]], 1, 12, 6), CHROME);
    grain(profile([[-7.4, 74], [7.4, 74], [5.4, 212], [-5.4, 212]], 7, 0.8), MAPLE, 0, 0, 5.4); at(profile([[-7, 76], [7, 76], [5.2, 211], [-5.2, 211]], 1.6), 0x3a2620, 0, 0, 10.4);
    for (let i = 0; i < 17; i++) at(bar(13.8 - i * 0.2, 0.8, 0.8), CHROME, 0, 210 - 134 * (1 - 2 ** (-i / 11)) / 0.66, 11.6); for (const i of [3, 5, 7, 9, 12]) at(cyl(1.4, 1.4, 0.5, 8), WHITE, 0, 212 - 134 * (1 - 2 ** (-(i - 0.5) / 11)) / 0.66, 11.4, { rx: HALF });
    grain(profile(smooth([[-6, 212], [-9, 222], [-10, 242], [-2, 248], [8, 240], [7, 222], [6, 212]], 26), 5, 0.8), MAPLE, 0, 0, 3.4);
    for (let i = 0; i < 6; i++) { at(cyl(1.7, 1.7, 5, 8), CHROME, -5.6 + i * 0.4, 218 + i * 4.4, 7, { rx: HALF }); at(cushion(6, 3, 2.4, 1), CHROME, -13.6, 218 + i * 4.4, 3.4); const x = -4.5 + i * 1.8; at(bar(0.42, 190, 0.42), 0xdfe3ea, x * 1.16, 117, 12.6, { rz: x * 0.0013 }); }
    for (const s of [-1, 1]) at(tube([[s * 5, 60, -12], [s * 22, 14, -8], [s * 27, -4, 14]], 2, 10, 6), BLACK), at(tube([[s * 22, 14, -8], [s * 22, 8, 6], [s * 22, 14, 13]], 2.6, 10, 6), BLACK), at(ball(3.4, 8), BLACK, s * 27, -4, 14);
    gloss.push(put(tube([[352, 26, 494], [330, 3, 500], [318, 1.6, 460], [336, 1.6, 428], [320, 1.6, 404], [322, 30, 396], [326, 102, 396]], 1.4, 60, 6), 0xd8485a, 0, 0, 0)); // plugged into the amplifier
}
function skateboard({ wood, gloss, flat }) {
    const place = [330, 0, -90, { ry: 0.25 }], at = inside(gloss, ...place), W = 21, L = 82;
    const deck = lift => { const g = new THREE.BoxGeometry(2, 1, 2, 10, 1, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getZ(i), end = Math.max(0, (Math.abs(v) - 0.72) / 0.28), wide = W * Math.sqrt(Math.max(0.02, 1 - end ** 2.4)); p.setXYZ(i, p.getX(i) * wide, p.getY(i) * lift[1] + lift[0] + end * end * 9 + 0.8 * p.getX(i) ** 2, v * L); } g.computeVertexNormals(); return g; };
    inside(wood, ...place)(deck([15.4, 2.6]), 0xf0862e); inside(wood, ...place)(deck([17.2, 1]), 0xf6d8a8); at(deck([18, 0.8]), 0x1c1d24);
    for (const s of [-1, 1]) { at(cushion(15, 3, 24, 1), STEEL, 0, 12.6, s * 50); at(cushion(26, 5, 7, 2), CHROME, 0, 8, s * 50); at(cyl(1.4, 1.4, 42, 8), STEEL, 0, 7.4, s * 50, { rz: HALF }); for (const q of [-1, 1]) { at(cyl(7.2, 7.2, 9, 20), LIME, q * 16, 7.2, s * 50, { rz: HALF }); at(cyl(3, 3, 9.6, 12), STEEL, q * 16, 7.2, s * 50, { rz: HALF }); for (const o of [-1, 1]) at(cyl(1, 1, 0.8, 8), CHROME, q * 4, 18.6, s * 50 + o * 8); } }
    flat.push({ name: 'deck', at: [330, 19.3, -90], w: 92, h: 32, rx: -HALF, ry: 0.25 + HALF });
}
function speakers({ gloss, lights, rgb }) {
    for (const s of [-1, 1]) {
        const o = [s * 160, 339, 786, { ry: Math.PI }], at = inside(gloss, ...o); at(cushion(43, 83, 39, 3.4), DARK, 0, 0, 0); at(cushion(38, 77, 2, 1), 0x1b1c24, 0, 0, 19.4);
        at(new THREE.TorusGeometry(14, 2.6, 8, 30), 0x4b4e60, 0, -16, 20.4); at(new THREE.CylinderGeometry(13, 5, 6, 28, 1, true), 0x6a6478, 0, -16, 18.6, { rx: HALF }); at(ball(5.4, 16), AMBER, 0, -16, 17, { sz: 0.7 }); at(new THREE.CircleGeometry(12.6, 24), 0x5a5468, 0, -16, 20.5 - 0.2); at(ball(5.6, 16), 0xd89a40, 0, -16, 20.4, { sz: 0.5 });
        at(new THREE.TorusGeometry(7.4, 1.6, 8, 24), 0x4b4e60, 0, 20, 20.4); at(ball(5, 14), CHROME, 0, 20, 19.6, { sz: 0.6 }); at(cyl(2.4, 2.4, 2, 12), CHROME, 13, -34, 20.4, { rx: HALF }); inside(lights, ...o)(ball(1, 6), LIME, -14, -34, 20.6);
        const ring = []; inside(ring, ...o)(new THREE.TorusGeometry(17.6, 0.9, 6, 36), WHITE, 0, -16, 20.6); rgb.push({ kind: 'hex', u: 0.5 + s * 0.2, part: ring[0] });
        for (const a of [-1, 1]) for (const b of [-1, 1]) at(cyl(1.3, 1.3, 1, 8), STEEL, a * 16, b * 36, 20.4, { rx: HALF }); gloss.push(put(cushion(40, 3, 34, 1), BLACK, s * 160, 297.8, 786));
    }
}
function binAndCans({ gloss, fabric }) { // a basket of wire, full
    const [x, z] = [-355, 470]; gloss.push(put(cyl(29, 28, 3, 28), 0x565a72, x, 2, z)); for (const [y, r] of [[4, 28.6], [28, 31.6], [52, 34.6], [72, 37]]) gloss.push(put(new THREE.TorusGeometry(r, y > 60 ? 2 : 0.9, 6, 36), y > 60 ? 0x8a90b0 : 0x6a7090, x, y, z, { rx: HALF }));
    for (let i = 0; i < 36; i++) for (const lean of [-1, 1]) { const a = i / 36 * TAU, b = a + lean * 0.4; gloss.push(put(tube([[Math.cos(a) * 28.6, 4, Math.sin(a) * 28.6], [Math.cos(b) * 37, 72, Math.sin(b) * 37]], 0.55, 1, 3), 0x6a7090, x, 0, z)); }
    const r = stream(21), crumple = (x, y, z, s, k = WHITE) => { const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), q = 0.74 + 0.5 * noise(a * 0.42 + x, b * 0.42 + c * 0.5 + 30); p.setXYZ(i, a * q, b * q, c * q); } g.computeVertexNormals(); fabric.push(put(g, k, x, y, z)); };
    for (let i = 0; i < 17; i++) { const a = r(0, TAU), q = r(0, 19); crumple(x + Math.cos(a) * q, 14 + i * 3.4, z + Math.sin(a) * q, r(9, 13), [WHITE, WHITE, 0xf0dc9a, 0xc8d8f0, 0xf0a8c0][i % 5]); } for (const [px, pz, s] of [[-310, 455, 9], [-322, 508, 8], [-290, 482, 7]]) crumple(px, s - 2, pz, s);
    drawCan(gloss, -300, 0, 560, LIME, { ry: 2.6 }); drawCan(gloss, -262, 0, 548, PINK, { ry: 3.6 });
}
/** The remote-controlled car: a buggy with a cage and springs. It stands in the solid 'toy.car', its nose to the east. */
function buggy({ gloss, lights }) {
    const at = inside(gloss, 130, 0, -235, { ry: HALF }), G = 0x3ac46a; at(cushion(17, 5, 50, 2), BLACK, 0, 8.6, 0); at(cushion(15, 8, 27, 3.4), G, 0, 14, 10); at(cushion(12, 6, 16, 2.6), G, 0, 13.4, 23); at(cushion(10, 7, 14, 2), 0x20242e, 0, 17, -7); at(cushion(9, 6, 6, 2), 0xf0b92e, 0, 20, -5); at(ball(4, 12), WHITE, 0, 24, -4); at(cushion(7, 2.6, 4, 1), BLACK, 0, 24, -1);
    for (const s of [-1, 1]) at(tube([[s * 7, 13, 12], [s * 7.4, 28, 0], [s * 7.4, 28, -12], [s * 6, 13, -21]], 1, 16, 6), WHITE); for (const z of [0, -12]) at(cyl(1, 1, 15, 6), WHITE, 0, 28, z, { rz: HALF }); at(cushion(26, 2, 9, 0.8), G, 0, 26, -25, { rx: 0.2 }); for (const s of [-1, 1]) { at(cushion(1.4, 7, 11, 0.6), BLACK, s * 13, 26.6, -25); at(bar(1.4, 11, 2), BLACK, s * 6, 20, -24); }
    at(cyl(0.4, 0.4, 24, 5), CHROME, 5, 30, -18); at(ball(1.4, 6), RED, 5, 42, -18); at(cushion(16, 1, 9, 0.4), WHITE, 0, 18.2, 10);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = b * 14, z = a * 18, r = a < 0 ? 9.4 : 8.4; at(new THREE.TorusGeometry(r - 3, 3.4, 8, 18), BLACK, x, r + 0.4, z, { ry: HALF, sz: 1.3 }); at(cyl(r - 4.6, r - 4.6, 6, 14), 0xf4d13a, x, r + 0.4, z, { rz: HALF }); at(cyl(1.4, 1.4, 7, 8), CHROME, x, r + 0.4, z, { rz: HALF }); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; at(bar(7, 1.8, 2), BLACK, x, r + 0.4 + Math.cos(q) * (r + 0.1), z + Math.sin(q) * (r + 0.1), { rx: q }); } at(tube([[b * 7, 10, z], [b * 10, 12, z], [x, r, z]], 1, 4, 5), STEEL); at(cyl(1.8, 1.8, 11, 8), PINK, b * 8.4, 16, z, { rz: b * 0.5 }); }
    for (const s of [-1, 1]) inside(lights, 130, 0, -235, { ry: HALF })(ball(2, 8), 0xfff6c8, s * 4.4, 14.6, 30.4);
}
function football({ gloss }) {
    const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, tops = []; for (let i = 0; i < p.count; i++) if (!tops.some(q => q.distanceTo(new THREE.Vector3().fromBufferAttribute(p, i)) < 0.1)) tops.push(new THREE.Vector3().fromBufferAttribute(p, i)); g.dispose();
    const v = new THREE.Vector3(), s = gores(new THREE.IcosahedronGeometry(24.6, 10), (x, y, z) => { v.set(x, y, z).normalize(); const d = tops.map(t => t.dot(v)).sort((a, b) => b - a); return d[0] > 0.935 ? 0x22242c : d[0] < 0.945 && d[0] > 0.86 && Math.abs(d[1] - d[2]) > 0 && d[0] - d[1] < 0.028 ? 0x8a8a92 : 0xf4f4f0; }), n = s.attributes.normal, q = s.attributes.position;
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } gloss.push(put(s, null, -110, 25, 400, { rx: 0.5, rz: 0.3 }));
}
const stand = (group, mesh, [x, y, z], ry = 0) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.receiveShadow = true; group.add(mesh); return mesh; };
export function extras(group, out, map) {
    shelf(out); amplifier(out); guitar(out); skateboard(out); speakers(out); binAndCans(out); buggy(out); football(out); gameConsole(group, out.gloss, map.console);
    stand(group, dockModel(), map.dock.at, map.dock.ry);
    map.dock.lamp = new THREE.Mesh(bar(50, 4, 2), new THREE.MeshStandardMaterial({ color: 0x18201c, emissive: 0x0f5a2a })); // green while it has power
    group.add(map.dock.lamp); map.dock.lamp.position.set(map.dock.at[0] - 2, F + 66, map.dock.at[2]); map.dock.lamp.rotation.y = map.dock.ry;
    const plate = stand(group, switchPlate(), map.socket.at, map.socket.ry);
    map.socket.rocker = switchRocker(); map.socket.rocker.rotation.x = -0.2; plate.add(map.socket.rocker);
}

// --- What lies about ------------------------------------------------------------------------------------------------------------
/** A game's case, lying: its cover up, its edge dark. */
function gameCase({ gloss, flat }, n, x, y, z, ry) { gloss.push(put(cushion(39, 5, 52, 1.2), DARK, x, y + 2.5, z, { ry })); flat.push({ name: `case${n}`, at: [x, y + 5.3, z], w: 37, h: 49.5, rx: -HALF, ry }); }
export function clutter(out) {
    const { gloss, fabric, flat, lights, wood } = out, D = -HALF;
    // On the desk: a mat with a picture under the keys, a page with the way through level seven, games
    flat.push({ name: 'mat', at: [-2, 299.4, 714], w: 262, h: 86, rx: D, ry: Math.PI }, { name: 'page', at: [-128, 297.5, 640], w: 66, h: 50, rx: D, ry: Math.PI + 0.25 }); gameCase(out, 2, 132, 297, 696, Math.PI - 0.2); gameCase(out, 4, 134, 302, 694, Math.PI + 0.16);
    // Pizza: the box open, two slices left
    const p = inside(gloss, 40, 0, 478, { ry: 0.35 }), ps = inside(fabric, 40, 0, 478, { ry: 0.35 }), K = 0xd9b98a; ps(block(92, 2, 92), K, 0, 1, 0); for (const s of [-1, 1]) { ps(block(92, 11, 2), K, 0, 6, s * 45); ps(block(2, 11, 92), K, s * 45, 6, 0); } ps(block(92, 92, 2), K, 0, 51, 59, { rx: 0.3 }); flat.push({ name: 'pizza', at: [40 + Math.sin(0.35) * 61, 50, 478 + Math.cos(0.35) * 61], w: 88, h: 88, rx: 0.3, ry: 0.35 });
    for (const a of [0.5, 1.5]) { const c = [Math.cos(a) * 3, Math.sin(a) * 3]; p(new THREE.CylinderGeometry(38, 38, 3, 8, 1, false, a, 0.72), 0xf0b440, c[1], 4, c[0]); p(tube([0, 0.24, 0.48, 0.72].map(q => [c[1] + Math.sin(a + q) * 39, 5, c[0] + Math.cos(a + q) * 39]), 3.6, 10, 7), 0xc07a38); for (const [q, r] of [[0.2, 27], [0.5, 30], [0.36, 16]]) p(cyl(4, 4, 1, 12), 0xc23a28, c[1] + Math.sin(a + q) * r, 6, c[0] + Math.cos(a + q) * r); }
    // Games by the east wall and on the rug's edge, a magazine, crisps, a ticket
    gameCase(out, 0, 268, 0, 250, 0.4); gameCase(out, 3, 296, 0, 214, -0.5); gameCase(out, 5, 284, 5, 236, 1.2); gameCase(out, 1, 176, 0, 452, 2.2); gloss.push(put(cushion(82, 2.4, 58, 1), CREAM, 306, 1.4, 60, { ry: 1.1 })); flat.push({ name: 'page', at: [306, 3, 60], w: 80, h: 56, rx: D, ry: 1.1 }, { name: 'ticket', at: [226, 1.8, 330], w: 30, h: 17, rx: D, ry: 0.8 });
    fabric.push(put(cushion(44, 9, 60, 3, 4), 0xe8702c, 246, 5, 540, { ry: 0.5 })); flat.push({ name: 'chips', at: [246, 13.8, 540], w: 38, h: 52, rx: D, ry: 0.5 }); const r = stream(41); for (let i = 0; i < 9; i++) gloss.push(put(cyl(r(4, 6), r(4, 6), 0.9, 9), 0xf2c860, 214 + r(-26, 12), 1.4 + r(0, 1), 506 + r(-22, 18), { rx: r(-0.3, 0.3), rz: r(-0.3, 0.3) }));
    // A second controller on the floor, its cable coiled; slippers with ears; a headset for other worlds
    const c = inside(gloss, 236, 0, 396, { ry: -0.6 }); c(cushion(50, 11, 28, 5), 0x3a6ad8, 0, 7, 0); for (const s of [-1, 1]) { c(cushion(15, 12, 34, 6), 0x3a6ad8, s * 23, 6.4, 9, { ry: s * 0.3 }); c(cyl(4.6, 3.6, 5, 14), BLACK, s * 10, 13.6, 7); c(cyl(5, 5, 1.4, 14), GREY, s * 10, 16.4, 7); } c(bar(11, 2.4, 3.6), BLACK, -18, 12.6, -3); c(bar(3.6, 2.4, 11), BLACK, -18, 12.6, -3); for (const [x, z, k] of [[0, -5, LIME], [5, 0, RED], [0, 5, CYAN], [-5, 0, PINK]]) c(cyl(2.1, 2.1, 2.6, 10), k, 18 + x, 12.8, -3 + z);
    const coil = [[236, 5, 380], [240, 2, 362]]; for (let i = 0; i < 26; i++) coil.push([262 + Math.cos(i * 0.52 + 2.6) * (26 - i * 0.5), 1.6 + i * 0.05, 350 + Math.sin(i * 0.52 + 2.6) * (22 - i * 0.4)]); gloss.push(put(tube(coil, 1.3, 130, 5), 0x3a6ad8, 0, 0, 0));
    for (const [x, z, ry] of [[322, -300, 0.3], [352, -274, 0.9]]) { const s = inside(fabric, x, 0, z, { ry }); s(cushion(22, 5, 58, 2.4), 0x5a4a6a, 0, 2.6, 0); s(cushion(24, 17, 34, 8, 2), 0xb9a0e8, 0, 11, 12); s(cushion(18, 3, 26, 1.4), 0xe8dcf8, 0, 6, -14); for (const q of [-1, 1]) { s(cushion(6, 17, 4, 2), 0xb9a0e8, q * 6, 25, 8, { rz: -q * 0.24, rx: -0.4 }); s(ball(1.6, 8), BLACK, q * 5, 14, 28.4); } s(ball(2, 8), PINK, 0, 10.6, 29); }
    const v = inside(gloss, 352, 0, 172, { ry: -1.9 }); v(cushion(54, 27, 26, 9), WHITE, 0, 14, 0); v(cushion(50, 22, 6, 5), BLACK, 0, 14, 13); for (const s of [-1, 1]) v(cyl(2.6, 2.6, 2, 14), 0x5a7ad8, s * 15, 15, 16.2, { rx: HALF }); inside(fabric, 352, 0, 172, { ry: -1.9 })(new THREE.TorusGeometry(27, 4, 6, 26, Math.PI), GREY, 0, 12, -10, { rx: -HALF - 0.1, sz: 1.8 });
    // Along the walls: a strip of sockets under the desk with everything in it, the console's cable down the wall
    const s = inside(gloss, -70, 0, 800); s(cushion(130, 9, 18, 3), WHITE, 0, 5, 0); for (let i = 0; i < 5; i++) { s(cushion(16, 12, 14, 3), i % 2 ? BLACK : GREY, -46 + i * 22, 13, 0); gloss.push(put(tube([[-116 + i * 22, 18, 800], [-120 + i * 30, 44 + i * 9, 806], [-140 + i * 44, 120, 812], [-110 + i * 20, 210, 812]], 1.5, 24, 5), i % 2 ? 0x24252e : 0x3a3b47, 0, 0, 0)); } inside(lights, -70, 0, 800)(cushion(8, 3, 6, 1), 0xff6a3a, 58, 9.6, 0);
    gloss.push(put(tube([[-408, 346, -30], [-409, 300, -34], [-408, 180, -30], [-408, 60, -36], [-404, 6, -30], [-404, 4, 60], [-404, 4, 96]], 1.6, 50, 5), 0x24252e, 0, 0, 0), put(tube([[-404, 4, 208], [-404, 4, 330], [-404, 8, 410], [-408, 56, 420]], 1.6, 40, 5), 0x24252e, 0, 0, 0));
    // Under the bed: a flat box of old toys and the sock nobody has missed
    const b = inside(wood, -150, 0, -716); b(block(150, 26, 90), 0x9a7450, 0, 13, 0); b(block(156, 5, 96), OAK, 0, 28, 0); fabric.push(put(cushion(13, 7, 36, 3), LIME, 70, 4, -560, { ry: 0.7 }), put(cushion(13, 7, 22, 3), LIME, 84, 4, -544, { ry: 1.9 }));
    // A stack of comics under the wall switch, a game on top
    for (let i = 0; i < 6; i++) gloss.push(put(bar(60, 1.8, 42), [CREAM, 0xd8485a, 0x3a86d0, 0xf0b92e, CREAM, 0x5fae68][i], 374 + i % 3, 1 + i * 1.9, -4 + i % 2 * 3, { ry: 0.05 * (i % 4) })); gameCase(out, 4, 372, 11.6, -2, HALF + 0.2);
}

// --- What moves -----------------------------------------------------------------------------------------------------------------
/** Unlit parts whose colours run: { kind, u, part }. `strip` breathes between pink and cyan along the room, `bar` climbs, `hex` wanders through all of them. */
function running(group, list) {
    const count = list.map(({ part: { geo } }) => (geo.index ?? geo.attributes.position).count), mesh = new THREE.Mesh(bake(list.map(o => o.part)), new THREE.MeshBasicMaterial({ vertexColors: true })), a = mesh.geometry.attributes.color, c = new THREE.Color(), pink = new THREE.Color(PINK), cyan = new THREE.Color(CYAN), violet = new THREE.Color(VIOLET); a.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
    return t => {
        let i = 0;
        list.forEach(({ kind, u }, n) => {
            if (kind === 'strip') c.copy(pink).lerp(cyan, Math.min(1, Math.max(0, 0.5 + 0.5 * u + 0.16 * Math.sin(t * 0.7 + u * 5)))).multiplyScalar(0.86 + 0.14 * Math.sin(t * 1.1 - u * 7));
            else if (kind === 'bar') c.copy(violet).lerp(cyan, 0.5 + 0.5 * Math.sin(t * 1.4 - u * 6));
            else { const q = (u + t * 0.045) % 1; c.copy(q < 1 / 3 ? pink : q < 2 / 3 ? violet : cyan).lerp(q < 1 / 3 ? violet : q < 2 / 3 ? cyan : pink, q * 3 % 1).multiplyScalar(0.8 + 0.2 * Math.sin(t * 1.7 + u * 40)); }
            for (let k = 0; k < count[n]; k++, i++) a.setXYZ(i, c.r, c.g, c.b);
        });
        a.needsUpdate = true;
    };
}
/** PLAY, and a controller under it, in bent glass on the west wall over the shelf. */
function neon(group, { gloss, glow }) {
    const o = [-408, 560, 60, { ry: HALF }], word = [], pad = [], w = inside(word, ...o), q = inside(pad, ...o), R = 2.5, HOT = 0xff8ad0;
    const sign = inside(gloss, ...o); for (const [x, y] of [[-112, 62], [112, 62], [-112, -66], [112, -66]]) sign(cyl(3, 3, 6, 10), CHROME, x, y, 0, { rx: HALF });
    const stroke = (at, k, x, y, pts) => at(tube(pts.map(([a, b]) => [x + a, y + b, 3]), at === w ? R * 1.35 : R, pts.length * 5, 7), k);
    stroke(w, HOT, -100, 6, [[0, 0], [0, 25], [0, 50], [16, 51], [27, 45], [28, 33], [18, 25], [4, 24]]); stroke(w, HOT, -52, 6, [[0, 50], [0, 26], [1, 5], [8, 0], [26, 0]]); stroke(w, HOT, -8, 6, [[0, 0], [8, 24], [16, 50], [24, 24], [32, 0]]); stroke(w, HOT, -8, 6, [[7, 17], [16, 17], [25, 17]]); stroke(w, HOT, 46, 6, [[0, 50], [8, 36], [16, 25], [16, 12], [16, 0]]); stroke(w, HOT, 46, 6, [[32, 50], [24, 37], [16, 25]]);
    stroke(q, CYAN, 0, -46, [[-46, 26], [0, 27], [46, 26], [62, 12], [68, -14], [54, -20], [36, -4], [0, -3], [-36, -4], [-54, -20], [-68, -14], [-62, 12], [-46, 26]]); stroke(q, CYAN, -34, -36, [[-9, 0], [0, 0], [9, 0]]); stroke(q, CYAN, -34, -36, [[0, -8], [0, 0], [0, 8]]);
    for (const [x, y, k] of [[30, -40, AMBER], [44, -30, LIME]]) q(new THREE.TorusGeometry(4.6, 1.7, 6, 16), k, x, y, 3);
    const lit = list => { const m = new THREE.Mesh(bake(list), new THREE.MeshBasicMaterial({ vertexColors: true })); group.add(m); return m.material; }, a = lit(word), b = lit(pad);
    glow.push({ at: [-409, 592, 60], w: 420, h: 230, color: PINK, k: 0.7, ry: HALF }, { at: [-409, 516, 60], w: 300, h: 160, color: CYAN, k: 0.3, ry: HALF });
    return t => { const n = t % 9; a.color.setScalar(n > 7 && n < 7.5 && Math.sin(n * 90) > 0 ? 0.35 : 1); b.color.setScalar(0.9 + 0.1 * Math.sin(t * 2)); };
}
/** Two model jets on threads, high up in corners where nobody flies. */
function models(group) {
    return [[-318, 640, RED, WHITE, 0.2], [322, -640, 0x3a86d0, 0xf0b92e, -0.16]].map(([x, z, k, trim, speed]) => {
        const out = [], at = inside(out, 0, -F, 0, { rx: 0.16, rz: 0.2 }); at(cyl(0.6, 6, 26, 14), k, 0, 0, 34, { rx: HALF }); at(cyl(6, 7, 40, 14), k, 0, 0, 1, { rx: HALF }); at(cyl(7, 5, 14, 14), GREY, 0, 0, -26, { rx: HALF }); at(ball(4.6, 14), 0x8fe0f0, 0, 5.4, 15, { sz: 2.4 });
        for (const s of [-1, 1]) { at(profile([[0, 14], [42, -14], [42, -22], [0, -16]].map(([a, b]) => [a * s, b]), 1.8, 0.4), WHITE, s * 4, -1, 0, { rx: HALF }); at(profile([[0, 0], [18, -12], [18, -17], [0, -13]].map(([a, b]) => [a * s, b]), 1.4, 0.3), k, s * 4, 0, -18, { rx: HALF }); at(cyl(1.6, 1.6, 22, 8), trim, s * 45, -1, -16, { rx: HALF }); at(bar(12, 2.2, 3), trim, s * 24, -1, -9); }
        at(profile([[0, 0], [16, 0], [4, 20], [-3, 20]], 1.8, 0.4), k, 0, 5, -14, { ry: HALF }); out.push(put(cyl(0.4, 0.4, 74, 4), CHROME, 0, 40 - F, 0));
        const m = new THREE.Mesh(bake(out), kitMaterial({ flatShading: false, roughness: 0.4, metalness: 0 })); m.castShadow = true; m.position.set(x, F + 716, z); group.add(m); return t => { m.rotation.y = t * speed; m.rotation.z = Math.sin(t * 0.6 + x) * 0.05; };
    });
}
/** The blades behind the PC's front: one mesh for each of its three fans. */
function pcFans(group, places) {
    const parts = []; for (let b = 0; b < 7; b++) { const a = b * TAU / 7; parts.push(put(bar(7, 17, 1), 0x6a6f86, Math.sin(a) * 14.5, Math.cos(a) * 14.5 - F, 0, { rz: -a - 0.35, ry: 0.4 })); }
    const geo = bake(parts), mat = kitMaterial({ flatShading: false }), fans = places.map(([x, y, z]) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, F + y, z); group.add(m); return m; });
    return t => fans.forEach((m, i) => { m.rotation.z = -t * (5 + i); });
}
function dust(group) {
    const r = stream(61), n = 90, seeds = Array.from({ length: n }, () => [r(-260, 260), r(240, 660), r(-300, 300), r(0, TAU)]), pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1, color: 0xffdcb0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4; group.add(m);
    return t => { seeds.forEach(([x, y, z, f], i) => { pos[i * 3] = x + Math.sin(t * 0.3 + f) * 22; pos[i * 3 + 1] = F + y + Math.sin(t * 0.22 + f * 2) * 18; pos[i * 3 + 2] = z + Math.cos(t * 0.26 + f) * 22; }); g.attributes.position.needsUpdate = true; };
}
export function movingThings(group, out, arena) {
    const s = screenOf(arena), game = arcade(), face = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: game.map, color: 0xe4e4ea })); face.position.set(s.x, F + s.y, s.z - 0.2); face.rotation.y = Math.PI; group.add(face);
    const smoothly = [neon(group, out), ...models(group), pcFans(group, out.fans), dust(group)], colours = running(group, out.rgb); let frame = -1, wave = -1;
    return t => {
        for (const f of smoothly) f(t);
        if (Math.floor(t * 12) !== frame) { frame = Math.floor(t * 12); game.draw(t); } // a canvas and a buffer to send to the graphics card: no oftener than the eye needs
        if (Math.floor(t * 15) !== wave) { wave = Math.floor(t * 15); colours(t); }
    };
}
