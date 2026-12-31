/**
 * What lies about in the attic bedroom and what moves in it (room.js). None of it is solid: what lies on the floor is low enough to fly over.
 *
 *   clutter(out)                      crayons, toy bricks, dominoes, a puzzle, cars, socks … pushed into roomLook.js's lists of parts
 *   movingThings(group, out, branch)  → step(s): the train goes round, the paper planes turn over the bunk, the clock swings and calls its cuckoo,
 *                                     curtains and the branch sway, clouds pass, dust drifts through the sun, fairy lights breathe
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { PUFF, emit } from '../../effects/particles.js';
import { groundLevel } from '../../config.js';
import { ball, block, cloth, cushion, cyl, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { gores } from './grainKit.js';
import { WINDOW, crayon } from './roomLook.js';
import { clouds, sunPatch } from './roomPaint.js';

const TAU = Math.PI * 2, F = groundLevel;
const PINE = 0xe9c08a, OAK = 0xd9a566, NUT = 0xa9744a, WHITE = 0xf6f0e2, RED = 0xe0513f, BLUE = 0x4a86cc, YELLOW = 0xf2bd3c, GREEN = 0x5fae62, ORANGE = 0xf0935a, PLUM = 0x8a6ab0, BLACK = 0x2c2a2e, STEEL = 0xaeb6bd, BRASS = 0xe0b04a;
const PAINTS = [RED, YELLOW, BLUE, GREEN, ORANGE, PLUM];
/** The wooden track round the rug: its middle, radius, and seconds to a lap. */
const TRACK = { x: 20, z: 196, r: 240, lap: 34 };

function car(out, x, y, z, ry, color) {
    const at = inside(out, x, y, z, { ry });
    at(cushion(11.5, 4.4, 26, 1.8), color, 0, 4, 0); at(cushion(9.6, 4.4, 12.5, 1.8), color, 0, 7.6, -1); at(cushion(9.9, 2.6, 11, 1), 0x3a4a5a, 0, 7.7, -1); at(cushion(8, 2.6, 12.9, 1), 0x3a4a5a, 0, 7.7, -1); at(cushion(10.6, 1.4, 1.2, 0.5), STEEL, 0, 3, 13);
    for (const s of [-1, 1]) { at(ball(1.1, 8), 0xfff6c8, s * 3.8, 4.6, 12.8); at(ball(0.9, 6), 0xd83a2a, s * 3.9, 4.6, -12.9); for (const q of [-8, 8]) { at(cyl(2.9, 2.9, 2.4, 14), BLACK, s * 5.4, 2.9, q, { rz: Math.PI / 2 }); at(cyl(1.5, 1.5, 2.7, 10), STEEL, s * 5.4, 2.9, q, { rz: Math.PI / 2 }); } }
}
function brick(out, x, y, z, ry, color, long = 2) { const at = inside(out, x, y, z, { ry }), w = long * 5.3; at(block(w - 0.3, 6.2, 10.3), color, 0, 3.1, 0); for (let i = 0; i < long; i++) for (const s of [-1, 1]) at(cyl(1.7, 1.7, 1.4, 7), color, (i - (long - 1) / 2) * 5.3, 6.7, s * 2.65); }

export function clutter({ wood, cloth: fabric, gloss, flat }) {
    const r = stream(51), D = -Math.PI / 2;
    // Drawing on the floor: sheets, and the crayons spilt out of their box
    flat.push({ name: 'draw3', at: [-128, 0.7, -78], w: 80, h: 60, rx: D, ry: 2.7 }, { name: 'draw0', at: [-200, 0.8, -128], w: 80, h: 60, rx: D, ry: 3.6 }, { name: 'draw7', at: [-168, 0.6, -40], w: 80, h: 60, rx: D, ry: 2.2 });
    for (let i = 0; i < 13; i++) crayon(gloss, -150 + r(-62, 58), 0.4, -95 + r(-40, 62), r(0, TAU), i);
    const b = inside(gloss, -92, 0, -132, { ry: 0.5 }); b(cushion(22, 6, 32, 1), YELLOW, 0, 3, 0); b(block(22.4, 2, 9), GREEN, 0, 5.2, 4);
    // Toy bricks: a house half built, the rest around it
    const [hx, hz] = [-272, 330]; flat.push({ name: 'mat', at: [hx, 0.7, hz], w: 92, h: 62, rx: D, ry: 1.9 });
    for (let y = 0; y < 5; y++) for (const [dx, dz, turn] of [[-16, 0, 1], [16, 0, 1], [0, -16, 0], [0, 16, 0]]) if (!(y > 2 && dx > 0) && !(y < 3 && dz > 0)) brick(gloss, hx + dx + (turn ? 0 : y % 2 * 5 - 2.5), 0.8 + y * 6.2, hz + dz + (turn ? y % 2 * 5 - 2.5 : 0), turn * Math.PI / 2, PAINTS[(y * 2 + (dx > 0 ? 1 : 0) + (dz > 0 ? 3 : 0)) % 6], 4);
    for (let i = 0; i < 26; i++) { const a = r(0, TAU), q = r(38, 84); brick(gloss, hx + Math.cos(a) * q * 0.74, 0, hz + Math.sin(a) * q, r(0, TAU), PAINTS[i % 6], i % 3 ? 2 : 4); }
    // Dominoes in a curve, the last three already fallen
    for (let i = 0; i < 24; i++) { const k = i / 23, x = 70 + k * 300, z = -142 - Math.sin(k * 3.14) * 34 + Math.sin(k * 9) * 9, ry = -Math.cos(k * 3.14) * 0.3 + Math.PI / 2 + Math.cos(k * 9) * 0.2, fallen = i > 20, at = inside(gloss, x, fallen ? 3.4 : 8.2, z, { ry, rx: fallen ? 1.25 : 0 }); at(block(8.4, 16.4, 2.8), WHITE); at(block(7, 0.6, 3), BLACK); for (const [dx, dy] of [[-2, 4], [2, 4], [0, -4], [-2, -6], [2, -2]].slice(0, 2 + i % 4)) for (const s of [-1, 1]) at(cyl(0.8, 0.8, 0.3, 6), [RED, BLUE, GREEN][i % 3], dx, dy, s * 1.42, { rx: Math.PI / 2 }); }
    // A jigsaw, nearly done; its box; some pieces still looking for their place
    flat.push({ name: 'puzzle', at: [-318, 0.9, -108], w: 78, h: 78, rx: D, ry: 2.9 }, { name: 'cover0', at: [-392, 9.2, -60], w: 44, h: 58, rx: D, ry: 1.2 }); gloss.push(put(cushion(46, 9, 60, 1.4), 0x3a6aa8, -392, 4.5, -60, { ry: 1.2 }));
    for (let i = 0; i < 11; i++) { const a = r(0, TAU), at = inside(fabric, -318 + Math.cos(a) * r(50, 72), 0.8, -108 + Math.sin(a) * r(48, 66), { ry: r(0, 6) }), c = [0x8fc8ec, 0x6a9a4c, 0xf0dcb0][i % 3]; at(cushion(8, 1.2, 8, 0.4), c); at(cyl(1.9, 1.9, 1.2, 8), c, 5, 0, 0); at(cyl(1.9, 1.9, 1.2, 8), c, 0, 0, 5); }
    // Cars: on the rug's road, one in the ditch, one under the desk
    const on = (a, side, c) => car(gloss, TRACK.x + Math.cos(a) * (145 + side * 11), 1.8, TRACK.z + Math.sin(a) * (145 + side * 11), side > 0 ? -a : Math.PI - a, c); on(0.05, 1, RED); on(1.55, -1, YELLOW); on(3.1, 1, BLUE); on(3.32, 1, WHITE); on(4.9, -1, GREEN); car(gloss, 268, 0, 92, 2.2, ORANGE); car(gloss, 88, 0, 520, 0.7, PLUM);
    // Beside the shoe box: its lid with string and buttons in it, and the shoes
    const l = inside(gloss, 112, 0, -532, { ry: 0.3 }); l(block(150, 3, 104), 0xe07c58, 0, 1.5, 0); for (const s of [-1, 1]) { l(block(150, 15, 3), 0xd9704e, 0, 7.5, s * 51); l(block(3, 15, 104), 0xd9704e, s * 74, 7.5, 0); }
    const inLid = inside(fabric, 112, 0, -532, { ry: 0.3 }), coil = []; for (let i = 0; i < 40; i++) coil.push([Math.cos(i * 0.5) * (12 + i * 0.4) - 24, 4 + i * 0.05, Math.sin(i * 0.5) * (12 + i * 0.4) - 6]); inLid(tube(coil, 1, 110, 5), 0xf0e0b8); for (let i = 0; i < 15; i++) inLid(cyl(4, 4, 1.6, 10), PAINTS[i % 6], 22 + i * 13 % 44, 4 + i % 3, -36 + i * 23 % 70, { rx: i % 4 * 0.2 });
    for (const [x, z, ry, tip] of [[-118, -486, 0.5, 0], [-102, -548, 1.5, 1.2]]) {
        const s = inside(fabric, x, tip ? 9 : 0, z, { ry, rz: tip }); s(cushion(20, 6, 56, 3), WHITE, 0, 3, 0); s(cushion(17.5, 13, 28, 5.5, 2), BLUE, 0, 10.5, 12); s(cushion(18, 21, 25, 7), BLUE, 0, 14, -13); s(cushion(12, 3, 17, 1.4), 0x38486a, 0, 25, -14); s(ball(9, 12), WHITE, 0, 6.5, 20, { sy: 0.8 }); s(cushion(9, 4, 24, 1.8), 0xe8eef4, 0, 19, 4, { rx: 0.42 });
        for (let i = 0; i < 4; i++) s(cyl(0.9, 0.9, 13, 6), WHITE, 0, 17 + i * 2.4, 13 - i * 5.4, { rz: Math.PI / 2 }); for (const q of [-1, 1]) s(tube([[0, 25, -5], [q * 8, 26, -1], [q * 12, 16, 2], [q * 13, 6, 6]], 0.7, 10, 5), WHITE);
    }
    // Socks, slippers and a box under the bunk, a skipping rope, a paper plane, a picture book
    for (const [x, z, ry, c] of [[-120, -214, 0.4, RED], [-86, -196, 2.2, RED]]) { const s = inside(fabric, x, 2.6, z, { ry }); s(cushion(13, 5.4, 34, 2.6, 0.8), WHITE, 0, 0, 0); s(cushion(13.2, 5.6, 25, 2.6, 0.8), WHITE, 9, 0.3, 19, { ry: 1.2 }); for (const z of [-15, -8]) s(cushion(13.8, 6, 3.6, 1.8), c, 0, 0, z); s(cushion(12, 5.8, 8, 2.6), c, 19, 0.3, 23, { ry: 1.2 }); }
    for (const s of [-1, 1]) { const at = inside(fabric, -224 + s * 15, 0, -350, { ry: 1.6 + s * 0.12 }); at(cushion(19, 4, 52, 2), 0x6a5a50, 0, 2, 0); at(cushion(20, 14, 27, 6, 2), GREEN, 0, 9, 11); at(ball(3.4, 8), YELLOW, 0, 17, 14); }
    const c = inside(wood, -340, 0, -520); c(cushion(150, 38, 96, 3), PINE, 0, 20, 0); c(cushion(156, 6, 102, 2), OAK, 0, 42, 0); const cg = inside(gloss, -340, 0, -520); cg(cushion(3, 7, 26, 1), STEEL, 76, 24, 0);
    const rope = Array.from({ length: 22 }, (_, i) => [386 + Math.cos(i * 0.62) * (20 + i * 0.9), 1.6 + i % 2 * 1.2, 410 + Math.sin(i * 0.55) * (28 + i * 0.6)]); fabric.push(put(tube(rope, 1.5, 120, 6), 0xf0d8a8, 0, 0, 0)); for (const i of [0, 21]) wood.push(put(cyl(3.2, 4, 36, 12), RED, rope[i][0] + 10, 4, rope[i][2] + 12, { rx: Math.PI / 2, ry: 0.7, order: 'YXZ' }));
    const p = inside(fabric, 258, 0, 138, { ry: -0.7, rz: 0.24 }); for (const s of [-1, 1]) p(cloth(1, 1, (u, v) => [s * u * (1 - v) * 21, 9 + u * 1.5 - F, -24 + v * 56], () => [0.98, 0.97, 0.94]).geo, WHITE); p(profile([[-24, 9], [32, 9], [-24, 0]], 0.6), 0xe4e0d8, 0, 0, 0, { ry: -Math.PI / 2 });
    flat.push({ name: 'page', at: [356, 5.6, -492], w: 118, h: 74, rx: D, ry: 0.4 }); const bk = inside(fabric, 356, 0, -492, { ry: 0.4 }); bk(cushion(126, 2, 80, 0.8), RED, 0, 1, 0); bk(cushion(119, 3.4, 75, 1), WHITE, 0, 3.6, 0);
    // The track the train goes round on
    const t = TRACK, rail = [[-10, 0], [-10, 3.4], [-7.4, 3.4], [-7.4, 2.2], [-4.4, 2.2], [-4.4, 3.4], [4.4, 3.4], [4.4, 2.2], [7.4, 2.2], [7.4, 3.4], [10, 3.4], [10, 0]].map(([x, y]) => new THREE.Vector2(t.r - x, y)); const ring = new THREE.LatheGeometry(rail, 72).toNonIndexed(); ring.computeVertexNormals(); gloss.push(put(ring, 0xf2d09a, t.x, 0.2, t.z));
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; gloss.push(put(block(20.6, 3.5, 0.8), NUT, t.x + Math.sin(a) * t.r, 1.9, t.z + Math.cos(a) * t.r, { ry: a })); }
}

// --- What moves -----------------------------------------------------------------------------------------------------------
const solid = (parts, more = {}) => { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, roughness: 0.4, metalness: 0.02, ...more })); m.castShadow = true; return m; };
/** The whole train is one mesh about the middle of its round track. */
function train() {
    const out = [], place = back => { const a = -back / TRACK.r; return inside(out, Math.cos(a) * TRACK.r, 3.6 - F, Math.sin(a) * TRACK.r, { ry: -a }); }; // z runs along the track, forwards
    const wheels = (at, zs) => { for (const z of zs) for (const s of [-1, 1]) { at(cyl(4.4, 4.4, 2.2, 16), BLACK, s * 6.4, 4.2, z, { rz: Math.PI / 2 }); at(cyl(1.6, 1.6, 2.8, 8), YELLOW, s * 6.4, 4.2, z, { rz: Math.PI / 2 }); } }, magnet = (at, z) => at(cyl(2.2, 2.2, 3, 12), STEEL, 0, 7, z, { rx: Math.PI / 2 });
    const e = place(0); wheels(e, [-13, 0, 13]); e(cushion(15, 5, 44, 1.6), BLACK, 0, 7.6, 0); e(cyl(7, 7, 27, 20), GREEN, 0, 16, 7, { rx: Math.PI / 2 }); for (const z of [-4, 6, 15]) e(cyl(7.3, 7.3, 1.4, 20), YELLOW, 0, 16, z, { rx: Math.PI / 2 }); e(cyl(5.6, 5.6, 1, 20), BLACK, 0, 16, 21, { rx: Math.PI / 2 }); e(cushion(16, 20, 14, 1.8), RED, 0, 19.6, -14); e(cushion(19, 3, 18, 1.3), GREEN, 0, 31, -14); for (const s of [-1, 1]) e(cushion(1, 8, 7, 0.4), 0xbfe0ee, s * 7.9, 22.4, -14);
    e(cyl(3.6, 2.4, 10, 14), BLACK, 0, 26, 15); e(cyl(4.4, 4.4, 1.6, 14), YELLOW, 0, 31, 15); e(ball(3, 10), YELLOW, 0, 23.4, 3); e(cyl(2.6, 2.6, 2.6, 12), 0xfff2b8, 0, 21, 20.6, { rx: Math.PI / 2 }); e(profile([[-8, 0], [8, 0], [0, 7]], 1.6), RED, 0, 4, 22.6, { rx: 0.5 }); magnet(e, -23);
    const a = place(48); wheels(a, [-10, 10]); a(cushion(15, 4, 36, 1.4), NUT, 0, 7.4, 0); for (const s of [-1, 1]) { a(cushion(1.8, 10, 35, 0.7), RED, s * 7, 13, 0); a(cushion(15, 10, 1.8, 0.7), RED, 0, 13, s * 17); } for (let i = 0; i < 15; i++) a(new THREE.IcosahedronGeometry(3 + i % 3, 0), 0x3a383e, (i * 7 % 11) - 5, 16 + i % 3, i * 11 % 30 - 15); magnet(a, 19); magnet(a, -19);
    const b = place(92); wheels(b, [-10, 10]); b(cushion(15, 4, 36, 1.4), NUT, 0, 7.4, 0); for (const [x, y] of [[-4.2, 12.4], [4.2, 12.4], [0, 19]]) { b(cyl(3.9, 3.9, 34, 12), 0xb98a5a, x, y, 0, { rx: Math.PI / 2 }); b(cyl(2.8, 2.8, 34.5, 12), 0xf0d4a0, x, y, 0, { rx: Math.PI / 2 }); } for (const z of [-11, 11]) for (const s of [-1, 1]) b(cyl(0.9, 0.9, 15, 6), STEEL, s * 8.2, 15, z); magnet(b, 19); magnet(b, -19);
    const c = place(136); wheels(c, [-10, 10]); c(cushion(15, 18, 36, 2), BLUE, 0, 17, 0); c(cushion(18, 3, 40, 1.4), WHITE, 0, 27.4, 0); for (const z of [-11, 0, 11]) for (const s of [-1, 1]) c(cushion(1, 7.4, 7, 0.4), 0xfff0b8, s * 7.5, 19, z); magnet(c, 19);
    const m = solid(out, { roughness: 0.45 }); m.position.set(TRACK.x, F, TRACK.z); return m;
}
function mobile() {
    const out = []; out.push(put(cyl(0.6, 0.6, 34, 4), WHITE, 0, -17 - F, 0)); for (const ry of [0, Math.PI / 2]) out.push(put(cyl(1.6, 1.6, 128, 8), PINE, 0, -34 - F, 0, { rz: Math.PI / 2, ry, order: 'YXZ' }));
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4, len = 26 + i * 9 % 22, x = Math.cos(a) * 62, z = Math.sin(a) * 62, at = inside(out, x, -34 - len - F, z, { ry: -a, rz: 0.22 }), c = [RED, YELLOW, BLUE, GREEN][i]; out.push(put(cyl(0.4, 0.4, len, 4), WHITE, x, -34 - len / 2 - F, z)); at(cyl(2.4, 4.4, 32, 12), c, 0, -3, -2, { rx: -Math.PI / 2 }); for (const y of [-6, 4]) at(cushion(48, 1.4, 10, 0.6), WHITE, 0, y, 5); for (const s of [-1, 1]) at(cyl(0.5, 0.5, 10, 4), PINE, s * 17, -1, 5); at(cushion(18, 1.2, 6, 0.5), c, 0, -2, -17); at(cushion(1.2, 9, 7, 0.5), c, 0, 2, -17); at(ball(2.6, 8), YELLOW, 0, -3, 15); at(cushion(18, 2, 0.8, 0.3), NUT, 0, -3, 17, { rz: i }); }
    const m = solid(out); m.position.set(-310, F + 620, -440); return m;
}
/** On the east wall: a little house with a pendulum, hands that tell the real time, and a bird. */
function clock(group, flat) {
    const g = new THREE.Group(), body = [], up = -F; g.position.set(448, F + 440, -186); g.rotation.y = -Math.PI / 2; group.add(g);
    body.push(put(cushion(62, 74, 22, 2.4), NUT, 0, up, 11)); for (const s of [-1, 1]) { body.push(put(cushion(52, 7, 32, 2), 0x7d4e30, s * 19, 50 + up, 14, { rz: -s * 0.72 })); for (let i = 0; i < 4; i++) body.push(put(ball(7, 8), i % 2 ? 0x6f9a50 : 0x86b060, s * 33, -30 + i * 20 + up, 18, { sy: 1.5, sz: 0.4, rz: s * 0.5 })); body.push(put(cyl(0.5, 0.5, 60 + s * 22, 5), BRASS, s * 14, -66 - s * 11 + up, 10), put(new THREE.ConeGeometry(4.4, 17, 8), 0x7d4e30, s * 14, -104 - s * 22 + up, 10, { rx: Math.PI })); }
    body.push(put(profile([[-31, 0], [31, 0], [0, 27]], 20), NUT, 0, 36 + up, 11), put(cushion(66, 5, 27, 1.6), 0x7d4e30, 0, -38 + up, 12), put(block(17, 19, 1), 0x2a1a14, 0, 38 + up, 21.8));
    g.add(solid(body, { roughness: 0.6 })); flat.push({ name: 'clock', at: [448 - 22.6, 434, -186], w: 50, h: 50, ry: -Math.PI / 2 });
    const hand = (l, w) => { const m = solid([put(cushion(w, l, 1, 0.4), 0x2a1a14, 0, l / 2 - 3 + up, 0)]); m.position.set(0, -6, 24); g.add(m); return m; }, hour = hand(15, 3), minute = hand(21, 2), swing = solid([put(cyl(0.8, 0.8, 58, 6), BRASS, 0, -29 + up, 0), put(cyl(9, 9, 2, 24), BRASS, 0, -60 + up, 0, { rx: Math.PI / 2 })], { roughness: 0.3 }); swing.position.set(0, -36, 5); g.add(swing);
    const bird = solid([put(ball(6, 12), BLUE, 0, up, 0, { sz: 1.2 }), put(ball(4.4, 10), BLUE, 0, 6 + up, 4), put(new THREE.ConeGeometry(1.6, 5, 6), YELLOW, 0, 6 + up, 10, { rx: Math.PI / 2 }), ...[-1, 1].map(s => put(ball(0.8, 6), 0x101010, s * 2.6, 8 + up, 7))]); bird.position.set(0, 36, 14); g.add(bird);
    return t => {
        swing.rotation.z = 0.24 * Math.sin(t * 3.4); const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; minute.rotation.z = -m / 60 * TAU; hour.rotation.z = -(d.getHours() % 12 + m / 60) / 12 * TAU;
        const q = t % 40, out = Math.max(0, Math.min(1, q * 3, (4.6 - q) * 3)); bird.position.z = 14 + out * 17; bird.rotation.x = out * 0.35 * Math.max(0, Math.sin(t * 7)); bird.visible = out > 0;
    };
}
/** Two curtains of cotton with a pattern of their own; the vertices are moved, their shading is left as it was made. */
function curtains(group) {
    const base = [], parts = [];
    for (const s of [-1, 1]) parts.push(cloth(44, 12, (u, v) => { const w = 88 - 14 * Math.sin(v * 3.1), z = WINDOW.z + s * (232 - (1 - u) * 6 - u * w), fold = Math.sin(u * 27) * (6 + v * 3) + noise(u * 9, v * 3 + s) * 3; return [427 - fold * 0.8, 494 - v * 304, z]; }, (u, v) => { const k = 0.8 + 0.22 * Math.sin(u * 27 + 0.6); return (v > 0.9 && v < 0.94 ? [0.98, 0.9, 0.7] : (Math.floor(u * 11) + Math.floor(v * 12)) % 4 === 0 ? [0.98, 0.72, 0.5] : [0.94, 0.52, 0.4]).map(q => q * k); }));
    const m = new THREE.Mesh(bake(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a160c })); m.castShadow = true; m.frustumCulled = false; group.add(m);
    const p = m.geometry.attributes.position; p.setUsage(THREE.DynamicDrawUsage); base.push(...p.array);
    return t => { const gust = 0.55 + 0.45 * Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1), a = p.array; for (let i = 0; i < a.length; i += 3) { const v = (F + 494 - base[i + 1]) / 304, z = base[i + 2]; a[i] = base[i] - v * v * gust * (9 + 7 * Math.sin(t * 1.5 - v * 2.4 + z * 0.02)); a[i + 2] = z + v * v * gust * 4 * Math.sin(t * 1.1 + v * 3); } p.needsUpdate = true; };
}
/** The sun through the window: a patch on the floor, a shaft in the air and dust in it. The direction is the sky's (room.js). */
function sunlight(group) {
    const at = (y, z) => [450 - y * 0.62 / 0.66, z + y * 0.25 / 0.66], { y, z, w, h } = WINDOW, lit = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide };
    const quad = (pts, attrs, more) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); for (const [k, v, n] of attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ ...lit, ...more })); group.add(m); return m; };
    const floor = (v, u) => { const [x, q] = at(y - h + v * 2 * h, z - w + u * 2 * w); return [x, F + 2.6, q]; };
    quad([floor(0, 0), floor(0, 1), floor(1, 1), floor(0, 0), floor(1, 1), floor(1, 0)].flat(), [['uv', [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2]], { map: sunPatch(), color: 0x8a5e30, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const pts = [], col = []; for (let i = 0; i < 12; i++) { const q = z - w + 14 + i * (2 * w - 28) / 11, a = [446, F + y - h, q], b = [446, F + y + h, q], [x0, z0] = at(y - h, q), [x1, z1] = at(y + h, q), c = [x0, F + 4, z0], d = [x1, F + 4, z1]; pts.push(...a, ...b, ...d, ...a, ...d, ...c); for (const k of [1, 1, 0.15, 1, 0.15, 0.15]) col.push(0.034 * k, 0.026 * k, 0.014 * k); }
    const shaft = quad(pts, [['color', col, 3]], { vertexColors: true }); shaft.renderOrder = 3;
    const r = stream(61), n = 130, dust = Array.from({ length: n }, () => [r(0.04, 0.96), r(0, 1), r(0, 1), r(0, TAU)]), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const motes = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, color: 0xffe2b0, opacity: 0.55, ...lit })); motes.frustumCulled = false; motes.renderOrder = 4; group.add(motes);
    return t => { dust.forEach(([k, a, b, f], i) => { const y0 = y - h + 2 * h * a, q = z - w + 2 * w * b, down = (k + t * 0.006) % 1, hgt = y0 * (1 - down); pos[i * 3] = 450 - (y0 - hgt) * 0.94 + Math.sin(t * 0.4 + f) * 9; pos[i * 3 + 1] = F + hgt + Math.sin(t * 0.3 + f * 2) * 8; pos[i * 3 + 2] = q + (y0 - hgt) * 0.38 + Math.cos(t * 0.35 + f) * 9; }); g.attributes.position.needsUpdate = true; };
}
/** The paper lampshade: the solid ball, ribbed, with a wire at each rib, a little light left in it. */
function lamp(group) {
    const pts = Array.from({ length: 61 }, (_, i) => { const a = -1.5 + i / 60 * 3, k = 45 + Math.abs(Math.sin(i / 60 * Math.PI * 10)) * 1.6; return new THREE.Vector2(Math.cos(a) * k, Math.sin(a) * 46); }), shade = solid([put(gores(new THREE.LatheGeometry(pts, 36), (x, y) => (Math.abs(y) < 9 ? 0xe8bd6a : 0xeadfc4)), null, 0, 470, -100)], { roughness: 0.9, emissive: 0x2a1c0c, side: THREE.DoubleSide }); group.add(shade);
    group.add(solid([put(cyl(1.7, 1.7, 104, 8), 0x3a3a3a, 0, 568, -100), put(cyl(16, 20, 9, 20), WHITE, 0, 615, -100), put(cyl(7, 7, 8, 14), 0x3a3a3a, 0, 515, -100)]));
}
function fairyLights(group, wire) {
    const sets = [[], []], warm = [0xffd890, 0xffb0a0, 0xa8d8ff, 0xc0f0a8]; let n = 0;
    const string = (a, b, bulbs, sag) => { const p = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k]; wire.push(put(tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(p), 0.6, 18, 4), 0x4a6a50, 0, 0, 0)); for (let i = 0; i < bulbs; i++) { const [x, y, z] = p((i + 0.5) / bulbs); sets[n % 2].push(put(ball(2.6, 8), warm[n++ % 4], x, y - 3.4, z, { sy: 1.4 })); } };
    for (let i = 0; i < 4; i++) string([-174, 276, -634 + i * 84], [-174, 276, -550 + i * 84], 5, 14); // along the upper bunk
    for (let i = -2; i < 2; i++) for (const x of [-250, 250]) string([x, 592, i * 260], [x, 592, (i + 1) * 260], 9, 22); // from beam to beam
    const mats = sets.map(parts => { const m = new THREE.Mesh(bake(parts), new THREE.MeshBasicMaterial({ vertexColors: true })); group.add(m); return m.material; });
    return t => mats.forEach((m, i) => m.color.setScalar(0.8 + 0.2 * Math.sin(t * 1.3 + i * Math.PI)));
}
export function movingThings(group, out, branch) {
    const engine = train(), planes = mobile(), sky = clouds(), veil = new THREE.Mesh(new THREE.PlaneGeometry(2300, 520), new THREE.MeshBasicMaterial({ map: sky, transparent: true, depthWrite: false, fog: false })); veil.position.set(450 + 740, F + WINDOW.y + 330, WINDOW.z); veil.rotation.y = -Math.PI / 2;
    lamp(group); group.add(engine, planes, veil);
    const ticks = [clock(group, out.flat), curtains(group), sunlight(group), fairyLights(group, out.gloss)];
    let t = 6, puff = 0;
    const step = s => {
        t += s; engine.rotation.y = -t / TRACK.lap * TAU; planes.rotation.y = t * 0.22; planes.rotation.z = Math.sin(t * 0.7) * 0.03; branch.rotation.z = Math.sin(t * 0.8) * 0.035 + Math.sin(t * 2.1) * 0.01; sky.offset.x = t * 0.0025;
        for (const tick of ticks) tick(t);
        if (s && (puff -= s) <= 0) { puff = 0.55; const a = t / TRACK.lap * TAU + 15 / TRACK.r; emit(PUFF, TRACK.x + Math.cos(a) * TRACK.r, F + 38, TRACK.z + Math.sin(a) * TRACK.r, { vy: 12, life: 1.5, s0: 2, s1: 8, color: [0.95, 0.93, 0.9], a: 0.35 }); }
    };
    step(0);
    return step;
}
