/**
 * What moves in the church tower: models only, about the origin with +z ahead; belfryPlay.js says what they do.
 *
 *   GEAR, gear(i)          a brass gear of radius GEAR, upright, its axle along z; each of the three has a colour of its own
 *   hands()                { minute, hour }: from the dial's middle upwards, to be turned about z
 *   pendulum(len)          hangs from the origin, its bob `len` below
 *   lash(l)                the rope that ties one up, along +x
 *   bell()                 { swing, clapper }: about its axle; the clapper hangs in it by itself
 *   shutter(side)          a louvred leaf, its hinge at the origin · latch: the iron bar over both
 *   doorLeaf(side)         one of the two little doors of the clock
 *   pigeon(), wing(side)   geometries for instancing: a pigeon and one of its wings, hinged at the origin
 *   jackdaw()              { group, wings }
 *   cuckoo()               { group, body, head, jaw, wings, lids, cap, tail, spring, key }: BIRD is her size
 *   arm()                  the scissors that hold her out, ARM long, along +z
 *   egg(tint), button(tint)   thrown shots (toys.js ownShot), of radius 1
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { markShared } from '../../core/utils.js';
import { bake, profile } from '../../core/meshkit.js';
import { canvasTexture, cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { LOFT } from './belfryMap.js';
import { TAU, smooth as kit } from './spaceKit.js';

const BRASS = 0xd3a13e, COPPER = 0xc4703c, STEEL = 0xa9b6c2, IRON = 0x3a3d44, OAK = 0x7d5533, RED = 0xb8382e, GOLD = 0xe8b84a, WHITE = 0xfaf5e8, TEAL = 0x2f8288, DEEP = 0x1f5a66, CREAM = 0xf6e3b8, BLACK = 0x1c1c22, ROSE = 0xf08a7a;
const smooth = kit('belfry'), front = { rx: Math.PI / 2 }, ring = (r, t, n = 28) => new THREE.TorusGeometry(r, t, 8, n), lathe = (points, n = 32) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- The clock ---
export const GEAR = 62;
const GEARS = [[BRASS, 5], [COPPER, 6], [STEEL, 4]];
export const gear = i => smooth(`gear${i}`, () => {
    const [c, spokes] = GEARS[i], n = 22, out = Array.from({ length: n * 4 }, (_, k) => { const a = (k + 0.5) / (n * 4) * TAU, r = k % 4 < 2 ? GEAR : GEAR - 10; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const shape = new THREE.Shape(out.map(([x, y]) => new THREE.Vector2(x, y))); shape.holes.push(new THREE.Path().absarc(0, 0, GEAR - 21, 0, TAU, true));
    const rim = new THREE.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2, curveSegments: 40 }); rim.translate(0, 0, -4.5);
    return [p(rim, c), p(ring(GEAR - 21, 2.4, 40), c, 0, 0, 5), p(cyl(12, 12, 16, 22), c, 0, 0, 0, front), p(cyl(6, 6, 18, 16), IRON, 0, 0, 0, front), ...Array.from({ length: spokes }, (_, k) => { const a = k / spokes * TAU; return p(cushion(7, GEAR - 28, 6, 2), c, Math.sin(a) * 27, Math.cos(a) * 27, 0, { rz: -a }); }), ...Array.from({ length: spokes }, (_, k) => p(ball(3, 8), WHITE, Math.sin((k + 0.5) / spokes * TAU) * (GEAR - 15), Math.cos((k + 0.5) / spokes * TAU) * (GEAR - 15), 6))];
}, { metalness: 0.35, roughness: 0.3, emissive: 0x2a1c08 });
export function hands() {
    const minute = smooth('hand.minute', () => [p(profile([[-6, -30], [6, -30], [4.5, 92], [-4.5, 92]], 4, 1), BLACK), p(profile([[-13, 88], [0, 78], [13, 88], [0, 140]], 5, 1.2), GOLD), p(ball(8, 14), GOLD, 0, -32), p(ring(9, 2.6, 20), BLACK, 0, 58), p(cyl(12, 12, 9, 24), GOLD, 0, 0, 0, front)], { emissive: 0x33240a });
    const hour = smooth('hand.hour', () => [p(profile([[-7, -20], [7, -20], [5, 50], [-5, 50]], 4, 1), BLACK), p(profile([[-15, 50], [0, 40], [15, 50], [0, 84]], 5, 1.2), RED), p(ring(10, 2.8, 20), BLACK, 0, 34)], { emissive: 0x2a0c08 });
    return { minute, hour };
}
export const pendulum = len => smooth(`pendulum${len}`, () => [p(cyl(3.4, 3.4, len - LOFT.bob, 10), STEEL, 0, -(len - LOFT.bob) / 2), p(cyl(7, 7, 26, 14), IRON, 0, 0, 0, front), p(cushion(20, 26, 10, 3), IRON, 0, -20), p(ball(LOFT.bob, 36), BRASS, 0, -len, 0, { sz: 0.34 }), p(ring(LOFT.bob, 3.4, 44), RED, 0, -len), ...[-1, 1].flatMap(s => [p(ring(27, 1.8, 36), COPPER, 0, -len, s * 12), p(ball(9, 16), GOLD, 0, -len, s * 13, { sz: 0.6 })]), p(cyl(2.4, 2.4, 22, 8), IRON, 0, -len - LOFT.bob - 8), p(cushion(12, 6, 8, 2), GOLD, 0, -len - LOFT.bob - 6)], { metalness: 0.3, roughness: 0.28, emissive: 0x241604 });
export const lash = l => smooth(`lash${l}`, () => [p(cyl(1.8, 1.8, l, 7), 0xc8b088, l / 2, 0, 0, { rz: Math.PI / 2 }), p(ring(5, 1.8, 16), 0xc8b088), p(ring(6, 2, 16), IRON, l, 0, 0)]);
export function bell() {
    const swing = smooth('bell', () => [p(lathe([[0, -8], [28, -9], [38, -20], [44, -52], [52, -92], [68, -118], [80, -128], [74, -132], [60, -118], [44, -88], [34, -30], [0, -20]], 44), 0xa9803a), ...[[41, -36], [46, -66], [66, -114], [78, -127]].map(([r, y]) => p(ring(r, 1.9, 44), GOLD, 0, y, 0, front)), ...Array.from({ length: 10 }, (_, i) => p(profile([[-3, 0], [0, 5], [3, 0], [0, -5]], 2, 0.6), GOLD, Math.sin(i / 10 * TAU) * 50, -80, Math.cos(i / 10 * TAU) * 50, { ry: i / 10 * TAU })), p(cushion(30, 18, 24, 5), IRON, 0, -2)], { metalness: 0.35, roughness: 0.3, emissive: 0x1c1204 });
    const clapper = smooth('bell.clapper', () => [p(cyl(3, 4, 96, 10), IRON, 0, -66), p(ball(13, 18), IRON, 0, -118), p(cyl(4, 4, 16, 10), IRON, 0, -134)], { metalness: 0.3 }); return { swing, clapper };
}
const { w, h } = LOFT.shutters;
export const shutter = side => smooth(`shutter${side}`, () => { const W = w / 2 - 1, z = -side * W / 2; return [...[4, W - 4].map(k => p(cushion(9, h, 9, 2), OAK, 0, 0, -side * k)), ...[-h / 2 + 6, 0, h / 2 - 6].map(y => p(cushion(9, 13, W, 2), OAK, 0, y, z)), ...Array.from({ length: 20 }, (_, i) => p(cushion(3, 13, W - 12, 1), i % 3 ? 0x8f6540 : 0x7a5434, 0, -h / 2 + 16 + i * 13.6, z, { rz: 0.6 })), ...[-90, 90].flatMap(y => [p(cushion(3, 9, W * 0.7, 1), IRON, -6, y, -side * W * 0.35), p(cyl(4, 4, 18, 10), IRON, 0, y, 0)])]; });
export const latch = () => smooth('latch', () => [p(cushion(8, 13, 110, 3), IRON), p(ring(11, 3, 20), RED, -12, 0, 0, { ry: Math.PI / 2 }), ...[-40, 40].map(z => p(cushion(14, 24, 8, 2), IRON, 4, 0, z))]);
export const doorLeaf = side => smooth(`door${side}`, () => [p(cushion(58, 146, 6, 2.4), 0x9a6c42, -side * 29, 0), ...[-36, 36].flatMap(y => [p(cushion(40, 58, 4, 2), RED, -side * 29, y, 3), p(profile(Array.from({ length: 8 }, (_, i) => { const r = i % 2 ? 5 : 15, a = i / 8 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }), 2, 0.6), GOLD, -side * 29, y, 6)]), p(ball(4, 12), GOLD, -side * 52, 0, 6)]);

// --- Birds ---
let flock = null;
/** Geometries, for instancing: the pigeons are many. */
export const pigeonParts = () => (flock ??= {
    body: markShared(bake([p(ball(8, 14), 0x8d97a8, 0, 0, 0, { sz: 1.6, sy: 0.95 }), p(ball(5.6, 12), 0x3f8a72, 0, 6, 9, { sy: 1.2 }), p(ball(5, 12), 0x5d6880, 0, 12.5, 12), p(new THREE.ConeGeometry(1.5, 5, 8), 0xe8c8a0, 0, 11.6, 18, front), p(cushion(9, 1.6, 15, 0.7), 0x5d6880, 0, 0.5, -17, { rx: 0.1 }), ...[-1, 1].flatMap(s => [p(ball(1.2, 8), 0xf0803a, s * 4, 13.5, 14), p(cyl(0.7, 0.7, 7, 5), 0xe0604a, s * 3, -9, 1)])])),
    wings: [-1, 1].map(s => markShared(bake([p(cushion(20, 2, 13, 0.9), 0xa4aebe, s * 10, 0, 0), p(cushion(16, 1.6, 9, 0.7), 0x5d6880, s * 26, 0, -2, { ry: s * 0.3 }), p(cushion(18, 2.4, 2.4, 0.9), 0x3a4152, s * 11, 0.4, -5)]))),
});
export function jackdaw() {
    const group = new THREE.Group(), body = smooth('jackdaw', () => [p(ball(12, 18), 0x25262f, 0, 0, 0, { sz: 1.6 }), p(ball(9, 16), 0x5b5f70, 0, 7, 13), p(ball(7.6, 14), 0x25262f, 0, 11, 16), p(new THREE.ConeGeometry(2.8, 13, 10), 0x15151a, 0, 8, 29, front), p(cushion(14, 2, 22, 0.9), 0x1a1b22, 0, 0, -25), ...[-1, 1].flatMap(s => [p(ball(3, 12), WHITE, s * 5, 13, 21), p(ball(1.4, 8), BLACK, s * 5.6, 13, 23.6), p(cyl(1, 1, 9, 6), BLACK, s * 4, -13, 2)])]);
    const wings = [-1, 1].map(s => { const m = smooth(`jackdaw.wing${s}`, () => [p(cushion(26, 2.6, 19, 1.1), 0x2c2d38, s * 13, 0, 0), ...[0, 1, 2, 3].map(k => p(cushion(22 - k * 2, 1.8, 5, 0.8), 0x1a1b22, s * (32 - k * 3), 0, 6 - k * 5, { ry: s * (0.1 + k * 0.16) }))]); m.position.set(s * 8, 4, 0); m.userData.noHit = true; group.add(m); return m; });
    group.add(body); return { group, wings };
}
export const BIRD = 42;
export function cuckoo() {
    const group = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
    const feathers = Array.from({ length: 15 }, (_, i) => { const row = Math.floor(i / 5), a = (i % 5 - 2 + (row % 2 ? 0.5 : 0)) * 0.36; return p(cushion(11, 14, 4, 2), i % 2 ? RED : CREAM, Math.sin(a) * 33, 13 - row * 14, 12 + Math.cos(a) * [30, 33, 31][row], { ry: a, rx: [-0.4, 0, 0.35][row], order: 'YXZ' }); });
    body.add(smooth('cuckoo.body', () => [p(ball(38, 32), TEAL, 0, 0, 0, { sy: 1.12, sz: 1.14 }), p(ball(33, 28), CREAM, 0, -3, 11, { sy: 1.08 }), ...feathers, ...Array.from({ length: 16 }, (_, i) => p(ball(7, 12), WHITE, Math.sin(i / 16 * TAU) * 23, 35, 6 + Math.cos(i / 16 * TAU) * 21, { sy: 0.7 })), p(tube([[-20, 26, 26], [0, 6, 43], [20, 26, 26]], 1.4, 18, 6), GOLD), p(cyl(10, 10, 4, 26), GOLD, 0, 0, 44, front), p(cyl(8, 8, 5, 26), WHITE, 0, 0, 44, front), p(cushion(1.3, 7, 1, 0.4), BLACK, 0, 3, 47), p(cushion(5, 1.3, 1, 0.4), BLACK, 2.5, 0, 47), ...[-1, 1].flatMap(s => [p(cyl(2.4, 2.4, 18, 8), GOLD, s * 13, -46, 6), ...[-1, 0, 1].map(k => p(tube([[s * 13, -54, 6], [s * 13 + k * 7, -56, 14]], 2, 6, 6), GOLD))])]));
    head.add(smooth('cuckoo.head', () => [p(ball(25, 28), TEAL), p(ball(21, 24), 0x3d9aa0, 0, -2, 6), p(new THREE.ConeGeometry(8.5, 27, 18), GOLD, 0, -1, 34, { rx: Math.PI / 2 + 0.06, sz: 0.7 }), ...[-1, 1].flatMap(s => [p(ball(8.4, 18), WHITE, s * 10, 8, 18), p(ball(4, 14), BLACK, s * 10.6, 8, 24.6), p(ball(1.4, 8), WHITE, s * 9.4, 10, 28), p(ring(10, 1.6, 26), GOLD, s * 10.5, 8, 24.5, { ry: s * 0.24 }), p(ball(5, 12), ROSE, s * 17, -5, 15, { sz: 0.6 }), p(cushion(13, 3, 3, 1.2), DEEP, s * 11, 20, 20, { rz: s * 0.32 })]), p(cushion(6, 1.8, 2, 0.8), GOLD, 0, 9, 27), ...[0, 1, 2].map(k => p(cushion(5, 20 - k * 3, 3, 1.4), [RED, GOLD, RED][k], (k - 1) * 6, 30, -4, { rz: -(k - 1) * 0.4 }))]));
    const jaw = smooth('cuckoo.jaw', () => [p(new THREE.ConeGeometry(6.6, 21, 16), 0xd08a2c, 0, 0, 11, { rx: Math.PI / 2, sz: 0.5 })]); jaw.position.set(0, -6, 21); head.add(jaw);
    const lids = smooth('cuckoo.lids', () => [-1, 1].map(s => p(ball(12, 20), DEEP, s * 10.4, 8, 18))); head.add(lids);
    const cap = smooth('cuckoo.cap', () => [p(lathe([[24, 0], [26, 4], [24, 8], [18, 20], [9, 36], [0, 46]]), RED), p(ring(24, 4.4, 30), WHITE, 0, 3, 0, front), ...[[20, 15], [13, 27]].map(([r, y]) => p(ring(r, 1.8, 26), WHITE, 0, y, 0, front)), p(ball(7, 14), WHITE, 0, 48)]); cap.position.set(0, 11, -4); cap.rotation.set(-0.5, 0, 0.35); head.add(cap); head.position.set(0, 52, 10);
    const wings = [-1, 1].map(s => { const m = smooth(`cuckoo.wing${s}`, () => [p(cushion(36, 7, 34, 3), DEEP, s * 17, 0, 0), ...[0, 1, 2, 3, 4].map(k => p(cushion(38 - k * 4, 4.4, 9, 2), k % 2 ? TEAL : GOLD, s * (42 - k * 3), -0.5, 12 - k * 8, { ry: s * (0.06 + k * 0.13) })), ...[0, 1, 2].map(k => p(ball(2.6, 8), GOLD, s * (10 + k * 9), 4, 6))]); m.position.set(s * 32, 12, -2); return m; });
    const tail = smooth('cuckoo.tail', () => [-2, -1, 0, 1, 2].map(k => p(cushion(13, 4, 52, 1.8), k % 2 ? GOLD : DEEP, k * 9, 0, -24, { ry: k * 0.16 }))); tail.position.set(0, -10, -34); tail.rotation.x = 0.35;
    const spring = smooth('cuckoo.spring', () => [p(tube(Array.from({ length: 60 }, (_, i) => [Math.cos(i * 0.62) * 9, Math.sin(i * 0.62) * 9, -i * 0.9]), 1.7, 150, 6), STEEL)]); spring.position.set(0, -4, -38); spring.visible = false;
    body.add(head, ...wings, tail, spring); group.add(body); for (const m of [spring, tail, cap]) m.userData.noHit = true;
    return { group, body, head, jaw, wings, lids, cap, tail, spring };
}
const LINK = 28; // half of a scissor's depth when she is all the way out
export const arm = () => smooth('arm', () => Array.from({ length: 7 }, (_, i) => i).flatMap(i => [...[-1, 1].map(s => p(cushion(4, Math.hypot(34, LINK), 5, 1.4), i % 2 ? 0x9a6c42 : OAK, s * 3, 0, (i + 0.5) * LINK, { rx: s * Math.atan2(LINK, 34) })), p(cyl(2.6, 2.6, 13, 10), GOLD, 0, 0, (i + 0.5) * LINK, { rz: Math.PI / 2 })]));
export const ARM = 7 * LINK;

// --- What is thrown ---
const EGGS = [['#c8323a', '#f6e6b8'], ['#2a64a8', '#f2c44a'], ['#3a8a4c', '#f8f0d8'], ['#e0a02c', '#8a2c6a']], painted = new Map();
/** An Easter egg, painted as they are in Poland: rings, zigzags and stars. */
export function egg(tint) {
    const i = tint % 4, map = painted.get(i) ?? canvasTexture(128, 64, (ctx, W, H) => { const [a, b] = EGGS[i]; ctx.fillStyle = a; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = ctx.fillStyle = b; ctx.lineWidth = 3; for (const y of [18, 46]) { ctx.beginPath(); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + (x / 8 % 2 ? 4 : -4)); ctx.stroke(); } for (let x = 8; x < W; x += 16) { ctx.beginPath(); ctx.arc(x, 32, 4, 0, TAU); ctx.fill(); } ctx.fillRect(0, 24, W, 2); ctx.fillRect(0, 38, W, 2); });
    painted.set(i, map); const g = lathe([[0, -1.1], [0.55, -0.92], [0.84, -0.45], [0.86, 0], [0.68, 0.55], [0.36, 0.98], [0, 1.2]], 18); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.3 }));
}
export const button = tint => smooth(`button${tint % 3}`, () => { const c = [GOLD, 0xe05a4a, 0x5aa8e0][tint % 3]; return [p(cyl(1, 1, 0.3, 20), c), p(ring(0.86, 0.16, 20), c, 0, 0.12, 0, front), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => p(cyl(0.13, 0.13, 0.4, 8), BLACK, x * 0.27, 0, z * 0.27))]; }, { metalness: 0.3 });
