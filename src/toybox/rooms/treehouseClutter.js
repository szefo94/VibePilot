/**
 * What three children carried up into the tree house over a summer and left lying: sweets on the table, comics, drawings on the walls, a rag rug, a
 * bear. None of it is solid (see treehouseMap.js): it lies flat, hangs close to a wall, or is on or in something that is.
 *
 *   clutter(lists)     fills the lists of treehouseLook.js by what a thing is made of
 *   painted(put, …)    an old cupboard door nailed to the wall as a patch
 *   ball, lathe        two shapes all of the tree house is made with
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, cyl, inside, mix, put, stream, tube } from '../../world/roomKit.js';
import { HALL, HUT } from './treehouseMap.js';
import { pasted } from './treehousePaint.js';

const TAU = Math.PI * 2, PINE = 0xcba272, OAK = 0xa57a50, CREAM = 0xefe4ca, IRON = 0x3c4048, BRASS = 0xc79a48, ROPE = 0xcdb37c, RED = 0xc4402f, TEAL = 0x3a857e, BLUE = 0x3f74ac, YELLOW = 0xe0ae3a, INK = 0x1c1a1c, FUR = 0xa8743f;
export const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
export const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
export function painted(w, gloss, ...at) { const g = inside(gloss, ...at); w(cushion(150, 116, 7, 2), 0x7f9a86); for (const s of [-1, 1]) w(cushion(58, 92, 5, 3), 0x93ac98, s * 34, 0, 4); g(ball(5, 12), BRASS, 60, 0, 10); for (const a of [-68, 68]) for (const b of [-50, 50]) g(ball(2.4, 8), IRON, a, b, 5); }

function table({ rough, cloth, gloss, flat }) {
    const g = inside(gloss, -330, 128, 230), r = inside(rough, -330, 128, 230), f = inside(cloth, -330, 128, 230), stick = pasted(flat, -330, 128.6, 230, { rx: -Math.PI / 2 });
    // Raspberry jam with a cloth over its lid; the cake with a slice out of it; a mug; three plates' worth of crumbs
    g(lathe([[0, 0], [22, 0], [24, 3], [24, 40], [20, 46], [20, 50]], 30), 0x9c1f3a, -60, 0, 20); for (let i = 0; i < 16; i++) g(ball(3, 6), 0xc23a56, -60 + Math.cos(i * 2.4) * 22.6, 8 + i * 2, 20 + Math.sin(i * 2.4) * 22.6); f(lathe([[0, 58], [18, 58], [22, 54], [22, 48], [28, 40]], 26), 0xe6d6b8, -60, 0, 20); for (let i = 0; i < 13; i++) f(cushion(5, 5, 1, 0.4), RED, -60 + Math.sin(i / 13 * TAU) * 22.6, 51, 20 + Math.cos(i / 13 * TAU) * 22.6, { ry: i / 13 * TAU }); r(new THREE.TorusGeometry(22.6, 1.5, 6, 24), ROPE, -60, 47.6, 20, { rx: Math.PI / 2 });
    pasted(flat, -390, 150, 250, { ry: 0.5 })('jam', 30, 18, 0, 0, 24.4);
    const cake = (a0, len, x, z, turn = 0) => { const wedge = (rad, h, y, k, list = r) => list(new THREE.CylinderGeometry(rad, rad, h, 28, 1, false, a0, len), k, x, y, z, { ry: turn }), side = (h, y, k) => { for (const a of [a0, a0 + len]) r(cushion(0.8, h, 32, 0.2), k, x + Math.sin(a + turn) * 16, y, z + Math.cos(a + turn) * 16, { ry: a + turn }); }; wedge(32, 10, 7, 0xd9a35a); wedge(32.4, 3, 13.4, 0xb3203a); wedge(32, 9, 19, 0xd9a35a); wedge(33, 4, 25, 0xf6e8d8, g); side(10, 7, 0xe6b873); side(3, 13.4, 0xb3203a); side(9, 19, 0xe6b873); side(4, 25, 0xf6e8d8); };
    g(lathe([[0, 0], [30, 0], [39, 3], [38, 4.4], [29, 2], [0, 2]], 34), 0xdfe8ea, 40, 0, -10); cake(0.5, TAU - 0.9, 40, -10); for (let i = 0; i < 8; i++) { const a = 1 + i * 0.68; g(ball(4, 10), 0xc9283a, 40 + Math.cos(a) * 24, 29, -10 + Math.sin(a) * 24); } for (const [a, b, k] of [[-6, 6, BLUE], [7, 4, YELLOW], [0, -9, TEAL]]) { g(cyl(1.4, 1.4, 14, 8), k, 40 + a, 34, -10 + b); g(ball(2, 8), 0xffc850, 40 + a, 43, -10 + b, { sy: 1.6 }); }
    const mug = (x, z, k, turn) => { g(lathe([[0, 1], [10, 1], [11, 3], [11.4, 24], [10, 25], [9.6, 21], [0, 20]], 24), k, x, 0, z); g(new THREE.TorusGeometry(7, 1.8, 7, 18), k, x + Math.cos(turn) * 13, 13, z + Math.sin(turn) * 13, { ry: -turn }); g(cyl(9.6, 9.6, 0.8, 20), 0x6a3a20, x, 20.4, z); }; mug(80, 50, TEAL, 0.6); mug(-10, 52, CREAM, 2.4); mug(94, -52, RED, -0.8);
    ['ace', 'king', 'seven', 'ace', 'king'].forEach((n, i) => stick(n, 19, 27, -34 + i * 11, 34 - Math.abs(i - 2) * 2.6, 0.4 + i * 0.35, { rz: 0.5 - i * 0.25 })); stick('ticket', 32, 15, 0, -52, 0.4, { rz: 0.3 });
    // Crayons in a tin, two of them out of it
    g(lathe([[0, 0], [11, 0], [11, 26], [10, 26], [10, 2]], 20), 0xb9c2c9, -94, 0, -44); g(cyl(11.3, 11.3, 14, 20), BLUE, -94, 13, -44); [RED, YELLOW, TEAL, 0x7a4a86, 0xd9782a].forEach((k, i) => { const a = i * 1.26, t = { rx: Math.sin(a) * 0.2, rz: -Math.cos(a) * 0.2 }; r(cyl(2, 2, 34, 6), k, -94 + Math.cos(a) * 6, 24, -44 + Math.sin(a) * 6, t); r(new THREE.ConeGeometry(2, 6, 6), 0xe9cf9a, -94 + Math.cos(a) * 10, 43, -44 + Math.sin(a) * 10, t); }); r(cyl(2, 2, 34, 6), 0x7a4a86, -52, 2, -46, { rz: Math.PI / 2, ry: 0.5 }); stick('house', 40, 30, -52, 46, 0.4, { rz: 0.24 });
}

/** A bear with a button eye, sitting on the bed against the wall. */
function bear({ cloth, gloss }) {
    const at = [360, 62, 508, { ry: Math.PI - 0.3 }], f = inside(cloth, ...at), g = inside(gloss, ...at), MUZZLE = 0xdcb98a;
    f(ball(20, 20), FUR, 0, 19, 0, { sy: 1.1 }); f(ball(13, 16), MUZZLE, 0, 19, 11, { sz: 0.75 }); f(ball(16, 20), FUR, 0, 51, 2); f(ball(7.4, 14), MUZZLE, 0, 47, 15); for (const s of [-1, 1]) { f(ball(6.4, 14), FUR, s * 13, 64, 0, { sz: 0.6 }); f(ball(4, 12), MUZZLE, s * 13, 64, 2.6, { sz: 0.5 }); f(tube([[s * 14, 32, 2], [s * 25, 24, 8], [s * 27, 14, 16]], 6.4, 12, 12), FUR); f(ball(7, 12), FUR, s * 27, 13, 17); f(tube([[s * 10, 7, 6], [s * 17, 7, 24], [s * 19, 9, 32]], 8, 12, 12), FUR); f(ball(8.6, 14), MUZZLE, s * 19, 10, 37, { sz: 0.4 }); }
    g(ball(2.6, 12), INK, -6, 54, 16.4); g(cyl(3.6, 3.6, 1.6, 16), BLUE, 6, 54, 16.4, { rx: Math.PI / 2 }); g(ball(3, 12), INK, 0, 50, 22, { sy: 0.7 }); g(tube([[-5, 44, 20.4], [0, 42, 21.6], [5, 44, 20.4]], 0.7, 8, 5), INK); f(new THREE.TorusGeometry(12, 3, 8, 24), RED, 0, 37, 2, { rx: Math.PI / 2 }); f(cushion(8, 22, 3, 1), RED, 6, 28, 17, { rz: 0.2, rx: 0.2 });
}

function floor({ cloth, gloss, rough, flat }) {
    // A rag rug, wound round and round
    const r = stream(21), K = [0xa8483c, 0xe0cda4, 0x3f7a80, 0xd9a848, 0x6a7f4c, 0xc78a5a, 0x586a94], RUG = [-120, 90]; for (let i = 0; i < 15; i++) for (let q = 0; q < 6; q++) cloth.push(put(new THREE.TorusGeometry(6 + i * 8.6, 4.6, 4, Math.max(4, Math.round(i * 1.4) + 3), TAU / 6 + 0.02), i === 14 ? K[0] : K[(i * 2 + (q + i) * (i % 3)) % 7], RUG[0], 1.2, RUG[1], { rx: Math.PI / 2, rz: q * TAU / 6 + i * 0.3, sz: 0.5 }));
    const down = pasted(flat, 0, 0.8, 0, { rx: -Math.PI / 2 }), lie = (n, w, h, x, z, a = 0) => down(n, w, h, x, -z, 0, { rz: a });
    lie('chalk', 120, 120, 270, -230, 0.3); lie('page', 74, 52, -150, 96, 0.4); lie('spill', 60, 48, 210, 420, 0.7); lie('jet', 54, 40, -40, 430, -0.5); lie('cat', 54, 40, 300, 190, 0.8); lie('ticket', 30, 14, 180, -90, 1.2); lie('ace', 19, 27, -300, 380, 0.7); lie('king', 19, 27, -262, 402, -0.4); for (let i = 0; i < 26; i++) lie(`leaf${i % 2}`, r(20, 30), r(20, 30), i < 12 ? mix(-560, -430, r()) : r(-540, 540), i < 12 ? r(-60, 180) : r(-540, 540), r(0, TAU));
    // Marbles in a ring of string, a tin aeroplane's wreck of bricks, jacks, a pot of paint against the wall
    const at = inside(gloss, 270, 0, -90); for (let i = 0; i < 9; i++) at(ball(i ? 5 : 8, 16), [0xe8e4d8, BLUE, RED, 0x4a9a6a, YELLOW, 0x8a5a9a][i % 6], Math.cos(i * 2.4) * 7 * Math.sqrt(i * 3), i ? 5 : 8, Math.sin(i * 2.4) * 7 * Math.sqrt(i * 3)); rough.push(put(new THREE.TorusGeometry(52, 1.3, 5, 40), ROPE, 270, 1.3, -90, { rx: Math.PI / 2 }));
    const pot = inside(gloss, 214, 0, 540); pot(lathe([[0, 0], [15, 0], [16, 1.4], [15, 3], [15, 30], [16.4, 31], [15, 32], [13, 30]], 26), 0xb4bcc2); pot(cyl(13.6, 13.6, 1, 24), TEAL, 0, 28, 0); pot(cushion(5, 13, 3, 1), TEAL, 9, 22, -12.6); rough.push(put(cyl(1.8, 2.4, 40, 8), OAK, 219, 34, 536, { rz: -0.5 }));
}

/** Leaning on the walls and hanging from them. */
function wallThings({ wood, cloth, gloss, rough, flat }) {
    const { x: X, z: Z } = HALL, north = pasted(flat, 0, 0, -Z + 1.6), south = pasted(flat, 0, 0, Z - 1.6, { ry: Math.PI }), west = pasted(flat, -X + 1.6, 0, 0, { ry: Math.PI / 2 }), east = pasted(flat, X - 1.6, 0, 0, { ry: -Math.PI / 2 });
    const pin = (x, y, z, k = RED) => gloss.push(put(ball(3, 10), k, x, y, z));
    // North: the map, the rules of the club, a target full of holes, drawings
    north('map', 210, 158, 270, 384); for (const s of [-1, 1]) for (const u of [-1, 1]) pin(270 + s * 98, 384 + u * 71, -Z + 3, s * u > 0 ? RED : YELLOW); rough.push(put(tube([[186, 414, -Z + 5], [230, 392, -Z + 7], [318, 346, -Z + 5]], 0.8, 12, 4), RED, 0, 0, 0));
    north('rules', 96, 128, -132, 340, 1, { rz: 0.04 }); pin(-134, 398, -Z + 4, BLUE); north('house', 72, 54, -30, 330, 1, { rz: -0.08 }); north('thief', 72, 54, 54, 372, 1.6, { rz: 0.1 }); north('cat', 66, 50, -24, 398, 1.4, { rz: 0.05 }); north('jet', 72, 54, 60, 310, 1.2, { rz: -0.04 }); for (const [x, y] of [[-30, 354], [52, 395], [-25, 419], [61, 334]]) pin(x, y, -Z + 4, YELLOW);
    wood.push(put(cyl(56, 56, 7, 40), 0x8a6644, 470, 350, -Z + 4, { rx: Math.PI / 2 })); north('target', 104, 104, 470, 350, 7); north('keepout', 190, 46, 0, 480, 6, { rz: -0.05 }); wood.push(put(cushion(196, 50, 7, 2), 0x8a6644, 0, 480, -Z + 3, { rz: -0.05 }));
    // West: how tall everybody is; an owl for a crest; photographs on a string. South: the stars over the bed. East: a net, a pennant
    west('height', 42, 168, -300, 130); for (const y of [58, 202]) pin(-X + 3, y, 300); west('owl', 74, 94, -430, 372, 7, { rz: 0.03 }); wood.push(put(cushion(6, 100, 80, 3), OAK, -X + 4, 372, 430, { rx: -0.03 }));
    rough.push(put(tube([[-X + 6, 330, 235], [-X + 7, 312, 300], [-X + 6, 324, 366]], 0.8, 14, 4), ROPE, 0, 0, 0)); [[258, 0], [302, 1], [344, 2]].forEach(([z, i]) => { west(`photo${i}`, 34, 41, -z, 298 - i % 2 * 5, 5, { rz: 0.06 - i * 0.06 }); wood.push(put(cushion(4, 11, 3, 1), PINE, -X + 8, 320 - i % 2 * 5, z)); });
    south('stars', 132, 176, -420, 330, 1); for (const s of [-1, 1]) for (const u of [-1, 1]) pin(420 + s * 60, 330 + u * 82, Z - 3, s > 0 ? BLUE : YELLOW); south('comic1', 44, 60, -280, 300, 1, { rz: 0.08 }); pin(280, 326, Z - 3); east('photo1', 40, 48, 330, 330, 1, { rz: 0.1 }); pin(X - 3, 350, 330);
    const net = inside(rough, X - 12, 330, 420, { ry: -Math.PI / 2, rz: 0.5 }); net(cyl(2.4, 3, 210, 8), 0xb58a5c, 0, -40, 0); net(new THREE.TorusGeometry(30, 1.8, 6, 28), IRON, 0, 94, 0); for (let i = 0; i < 9; i++) { const x = -26 + i * 6.5, h = Math.sqrt(900 - x * x); net(cyl(0.5, 0.5, 2 * h, 4), 0xdfe6da, x, 94, 2); net(cyl(0.5, 0.5, 2 * h, 4), 0xdfe6da, 0, 94 + x, 2, { rz: Math.PI / 2 }); }
    // Wooden swords, a fishing rod, wellingtons in the corner; the coil of rope on its hook
    for (const [x, a, k] of [[170, 0.14, BLUE], [208, -0.1, RED]]) { const s = inside(wood, x, 0, -Z + 16, { rz: a, rx: -0.06 }); s(profile([[-8, 0], [8, 0], [8, 92], [0, 108], [-8, 92]].map(([p, q]) => [p, 128 - q]), 5, 1), 0xd9b27c); s(cushion(44, 9, 9, 3), k, 0, 128, 0); s(cyl(5, 5, 32, 10), 0x7a5232, 0, 146, 0); s(ball(7, 12), k, 0, 164, 0); }
    rough.push(put(tube([[-190, 4, -Z + 26], [-176, 210, -Z + 16], [-150, 430, -Z + 12]], 2.6, 20, 7), 0xb08a4a, 0, 0, 0)); gloss.push(put(cyl(9, 9, 8, 18), IRON, -186, 70, -Z + 30, { rx: Math.PI / 2 }), put(ball(5, 12), RED, -160, 330, -Z + 14)); rough.push(put(tube([[-150, 430, -Z + 12], [-158, 370, -Z + 14], [-160, 336, -Z + 14]], 0.5, 6, 4), CREAM, 0, 0, 0));
    for (const z of [508, 534]) { const b = inside(gloss, X - 34, 0, z - 250, { ry: -Math.PI / 2 }); b(lathe([[0, 0], [11, 0], [11.6, 3], [10.4, 14], [12, 46], [13, 48], [11, 48], [9, 20]], 20), YELLOW); b(ball(11, 14), YELLOW, 0, 7, 11, { sy: 0.72, sz: 1.2 }); b(cushion(19, 3, 32, 1.4), 0xb98a24, 0, 1.4, 6); }
    for (let i = 0; i < 6; i++) rough.push(put(new THREE.TorusGeometry(40 - (i % 2) * 5, 4.6, 8, 32), i % 2 ? ROPE : 0xbfa26a, -X + 12 + i * 4, 330 - i % 3, -430, { ry: Math.PI / 2, sy: 1.2 })); for (const q of [-0.5, 0, 0.5]) rough.push(put(new THREE.TorusGeometry(15, 3, 6, 18), 0xa88c58, -X + 21, 286, -430 + q * 9)); gloss.push(put(tube([[-X, 386, -430], [-X + 30, 384, -430], [-X + 40, 396, -430]], 3.6, 10, 8), IRON, 0, 0, 0));
    // A row of tins on the rail, one a telephone to the house next door
    [[-X + 16, 236, RED], [-X + 16, 262, TEAL], [-X + 16, 508, YELLOW]].forEach(([x, z, k]) => { const c = inside(gloss, x, 215.5, z); c(lathe([[0, 0], [10, 0], [10.6, 1], [10, 2], [10, 27], [10.6, 28], [9, 28], [9, 3]], 20), 0xb9c2c9); c(cyl(10.2, 10.2, 18, 20), k, 0, 14, 0); }); rough.push(put(tube([[-X + 16, 240, 508], [-X + 24, 190, 470], [-X + 10, 150, 440], [-X + 2, 160, 420]], 0.7, 16, 4), CREAM, 0, 0, 0));
    // Bunting under the roof
    const flags = (a, b, n) => { const at = k => [mix(a[0], b[0], k), mix(a[1], b[1], k) - 46 * Math.sin(k * Math.PI), mix(a[2], b[2], k)], ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); rough.push(put(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 1.4, 24, 5), ROPE, 0, 0, 0)); for (let i = 0; i < n; i++) { const q = at((i + 0.5) / n), k = [RED, YELLOW, TEAL, CREAM, BLUE][i % 5]; cloth.push(put(profile([[-14, 0], [14, 0], [0, -34]], 1), k, ...q, { ry, rx: 0.12 * Math.sin(i * 2) })); if (i % 2) cloth.push(put(cushion(5, 5, 1.6, 0.5), k === CREAM ? RED : CREAM, q[0], q[1] - 11, q[2], { ry, rz: 0.78 })); } };
    flags([-560, 610, -200], [-120, 606, 540], 15); flags([560, 610, -300], [-60, 600, -540], 13);
}

export function clutter(L) {
    table(L); bear(L); floor(L); wallThings(L);
    // The comics, with an open one on top
    const pages = inside(L.rough, 330, 0, -470), top = pasted(L.flat, 330, 0, -470, { rx: -Math.PI / 2 }), side = pasted(L.flat, 330, 0, -470); for (let i = 0; i < 11; i++) { const a = Math.sin(i * 2.3) * 0.24, w = 92 + (i % 3) * 7; pages(cushion(w, 5, 70, 1), 0xe9dfc8, (i % 2) * 5, 3 + i * 6, 0, { ry: a }); for (const s of [-1, 1]) pages(cushion(w + 3, 0.9, 73, 0.3), [RED, YELLOW, BLUE, 0x7a4a86, TEAL][i % 5], (i % 2) * 5, 3 + i * 6 + s * 2.8, 0, { ry: a }); } top('comic0', 70, 94, 0, 0, 67.6, { rz: 1.4 }); side('comic1', 1, 1, 0, 3, 0);
    // On the crates: a candle in a jar and a frog that belongs in a pond
    const j = inside(L.gloss, HUT.shelf[0] + 72, 130, -508); j(lathe([[0, 0], [13, 0], [14, 2], [14, 5], [0, 5]], 22), 0xb8cfd2); j(cyl(7, 7, 16, 16), 0xf4ead0, 0, 13, 0); j(ball(3, 10), 0xffc24a, 0, 26, 0, { sy: 1.8 }); for (const y of [4, 30]) j(new THREE.TorusGeometry(14, 1.2, 6, 26), 0xb8cfd2, 0, y, 0, { rx: Math.PI / 2 }); for (let i = 0; i < 4; i++) j(cyl(0.8, 0.8, 28, 5), 0xb8cfd2, Math.cos(i * TAU / 4) * 14, 17, Math.sin(i * TAU / 4) * 14); j(tube([[-14, 30, 0], [0, 50, 0], [14, 30, 0]], 1, 12, 5), IRON);
    const k = inside(L.gloss, HUT.shelf[0] + 28, 130, -508, { ry: 0.5 }), G = 0x5f9a48; k(ball(11, 18), G, 0, 8, 0, { sy: 0.75, sz: 1.2 }); k(ball(8, 16), 0xd9e0a0, 0, 7, 6, { sy: 0.7 }); for (const s of [-1, 1]) { k(ball(4, 12), G, s * 5.4, 16, 7); k(ball(2.6, 10), 0xf4e8a0, s * 5.8, 17, 9.4); k(ball(1.3, 8), INK, s * 6, 17.2, 11.4); k(tube([[s * 7, 8, -5], [s * 15, 7, 0], [s * 14, 1, 8]], 3, 8, 8), G); k(ball(3.4, 10), G, s * 14, 1.6, 10, { sy: 0.4, sz: 1.5 }); }
}
