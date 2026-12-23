/**
 * What moves in the deep. Models only, about the origin with +z ahead; deepPlay.js says what they do.
 *
 *   LOST[i]()        the toys that sank: a duck, a tin robot, a rag bear, about their own middles
 *   eel(i)           a sock puppet of a moray: { group, links: [head … tail], jaw }, LINK apart
 *   scare(what)      a thing that looks frightful until light falls on it, its foot at the origin; EYES: where the two eyes seem to be
 *   knot             a tangle of weed round the paddle wheel; wheel(): the paddle wheel; lampEye(): the swan's searchlight, looking along +z
 *   shyFish(i), clam() → { group, lid }, pearl
 *   LADY, lady()     Madame Lantern: { group, body, jaw, heart, rod, lamp, wheels, lids, eyes }: an anglerfish out of a pram and a night
 *                    lamp, with a zip for a mouth. decoy(): the light she hangs out for whoever cannot tell; dream(): what she is when it is over
 *   GLOVE, glove()   Professor Glove: { group, palm, fingers: [[link, …], …], monocle, valve }: a rubber glove with five arms
 *   ink, button      thrown shots (toys.js ownShot) · cone(r0, r1, h)  a beam of light along +z
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, noise, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU, smooth as kit } from './spaceKit.js';

const WHITE = 0xf4f2ea, BLACK = 0x15161a, BRASS = 0xd6a24a, STEEL = 0xaab6bf, DARK = 0x2a2e36, RED = 0xcf3a30, YELLOW = 0xf6c62f, PLUM = 0x5b3a6e, PLUM2 = 0x744a88, LILAC = 0xa47ab8, PINK = 0xf0a0b4, WEED = 0x4a7a3c, RUBBER = 0xf0c23a;
const smooth = kit('deep'), torus = (r, t, a = 8, b = 26, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const lumpy = (r, k, f, n = 32, down = Math.PI) => { const g = new THREE.SphereGeometry(r, n, Math.round(n * 0.7), 0, TAU, 0, down), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const s = 1 - k / 2 + k * noise(P.getX(i) * f + 9, P.getY(i) * f + P.getZ(i) * f * 0.7); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s, P.getZ(i) * s); } g.computeVertexNormals(); return g; };
const stitch = (pts, color = WHITE) => pts.map(([x, y, z, t = {}]) => p(cushion(1.6, 6, 1.6, 0.6), color, x, y, z, t)), buttonEye = (x, y, z, r, c, t = {}) => [p(cyl(r, r, r * 0.35, 22), c, x, y, z, { rx: Math.PI / 2, ...t }), p(torus(r * 0.86, r * 0.16, 6, 22), DARK, x, y, z + r * 0.16), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cyl(r * 0.13, r * 0.13, r * 0.5, 8), BLACK, x + a * r * 0.27, y + b * r * 0.27, z, { rx: Math.PI / 2 })))];

export const LOST = [
    () => smooth('duck', () => [p(ball(15, 22), YELLOW, 0, -6, -2, { sy: 0.8, sz: 1.25 }), p(ball(10, 20), YELLOW, 0, 10, 8), p(cushion(9, 3.4, 8, 1.4), 0xf08a24, 0, 8, 19), p(ball(6, 12), YELLOW, 0, -1, -20, { sy: 0.7 }), ...[-1, 1].flatMap(s => [p(ball(1.8, 10), BLACK, s * 4.6, 13, 16.4), p(ball(8, 14), 0xe8b21e, s * 13, -5, -4, { sx: 0.35, sy: 0.7, sz: 1.2 })])], { roughness: 0.3 }),
    () => smooth('robot', () => [p(cushion(20, 20, 15, 3), 0x7fb0c0, 0, -6, 0), p(cushion(16, 13, 13, 3), 0x9ac6d2, 0, 12, 0), p(cyl(0.8, 0.8, 8, 8), STEEL, 0, 22), p(ball(2.4, 12), RED, 0, 26), ...[-1, 1].flatMap(s => [p(cyl(2.8, 2.8, 1.6, 16), YELLOW, s * 3.8, 13, 6.8, { rx: Math.PI / 2 }), p(cyl(1.2, 1.2, 2.2, 10), BLACK, s * 3.8, 13, 7, { rx: Math.PI / 2 }), p(cyl(2, 2, 14, 10), STEEL, s * 12.6, -6, 2, { rx: -0.5 }), p(torus(3, 1.2, 8, 14, 4.6), RED, s * 12.6, -14, 5), p(cushion(7, 8, 10, 2), 0x55707c, s * 5, -19, 1)]), p(cyl(4, 4, 1.4, 18), WHITE, 0, -4, 7.6, { rx: Math.PI / 2 }), p(cushion(0.8, 3.6, 0.8, 0.2), RED, 0.6, -3, 8.6, { rz: -0.5 })], { roughness: 0.3, metalness: 0.3 }),
    () => smooth('bear', () => [p(ball(13, 22), 0xb07a48, 0, -8, 0, { sy: 1.05 }), p(ball(11.5, 22), 0xb07a48, 0, 10, 1), p(ball(5, 14), 0xe0b888, 0, 7, 10.6), p(ball(1.8, 10), BLACK, 0, 9.4, 15), p(ball(8, 14), 0xe0b888, 0, -8, 8, { sz: 0.6 }), ...[-1, 1].flatMap(s => [p(ball(4.6, 14), 0xb07a48, s * 8.6, 19, 0), p(ball(1.7, 10), BLACK, s * 4.4, 13, 10.6), p(ball(5.4, 14), 0x9a683c, s * 13, -4, 5, { sz: 1.5, rx: 0.4 }), p(ball(6.4, 14), 0x9a683c, s * 8, -18, 7, { sz: 1.3 })]), p(cushion(12, 5, 4, 1.6), RED, 0, 1, 10.6), p(cushion(7, 7, 1.6, 1), 0x4a78b8, 5, -12, 11.4, { rz: 0.2 })], { roughness: 0.95 }),
];

// --- Sock morays ---
export const LINK = 21;
export function eel(i) {
    const group = new THREE.Group(), [a, b] = [[0x7a8f3a, 0xd8b048], [0x3f7f8a, 0xe8e0c8], [0x9a4a5a, 0xf0c070]][i % 3], links = [];
    const head = smooth(`eel.head${i % 3}`, () => [p(ball(12, 22), a, 0, 2, 4, { sy: 0.72, sz: 1.5 }), p(ball(4.6, 14), b, 0, 4, 22), ...[-1, 1].flatMap(s => [p(cyl(5, 5, 2, 20), WHITE, s * 7, 10, 7, { rx: Math.PI / 2 - 0.3 }), p(ball(2.3, 12), BLACK, s * 7, 10.6, 8.6), p(rod([[s * 3, 11, -2], [s * 9, 18, -6], [s * 13, 17, -12]], 0.8, 8, 6), b)]), ...[-7, 0, 7].map(x => p(new THREE.ConeGeometry(1.4, 5, 8), WHITE, x * 0.8, -4, 17 - Math.abs(x) * 0.5, { rx: Math.PI }))], { roughness: 0.95 });
    const jaw = smooth(`eel.jaw${i % 3}`, () => [p(ball(10.4, 20), a, 0, -2, 8, { sy: 0.4, sz: 1.5 }), p(ball(8, 16), 0xc8505a, 0, 0.6, 9, { sy: 0.24, sz: 1.5 }), ...[-5, 5].map(x => p(new THREE.ConeGeometry(1.4, 5, 8), WHITE, x, 3, 17))], { roughness: 0.95 }); jaw.position.set(0, -3, 0); head.add(jaw);
    links.push(head); for (let k = 1; k < 8; k++) { const r = 11.4 - k * 0.95; links.push(smooth(`eel${i % 3}.${k}`, () => [p(cyl(r, r + 0.7, LINK + 5, 20), k % 2 ? b : a, 0, 0, 0, { rx: Math.PI / 2 }), p(torus(r + 0.5, 0.9, 6, 22), k % 2 ? a : b, 0, 0, 3), p(profile([[-9, 0], [9, 0], [5, 7], [-6, 5]], 1.6, 0.4).rotateY(Math.PI / 2), b, 0, r - 1, 0), ...(k === 7 ? [p(ball(r + 0.6, 14), a, 0, 0, -12)] : [])], { roughness: 0.95 })); }
    for (const m of links) group.add(m); return { group, links, jaw };
}

// --- Frights ---
export const EYES = Object.freeze({ coat: [104, 7], gloves: [44, 10], teddy: [58, 9], boots: [62, 13], mask: [52, 9], umbrella: [74, 8] });
const SCARES = {
    coat: () => [p(cyl(2.4, 3, 118, 10), 0x7a5434, 0, 59), p(cyl(22, 25, 4, 20), 0x7a5434, 0, 2), p(lathe([[0, 104], [10, 102], [22, 92], [26, 60], [32, 24], [30, 22], [23, 58], [16, 88], [0, 96]], 22), 0x3a4a68), ...[-1, 1].map(s => p(rod([[s * 18, 92, 0], [s * 34, 68, 4], [s * 36, 40, 10]], 6, 10, 10), 0x3a4a68)), p(lathe([[0, 126], [12, 125], [14, 114], [27, 112], [27, 110], [0, 111]], 26), 0x5a3f30), ...[0, 1, 2].map(k => p(cyl(2.4, 2.4, 1.6, 12), BRASS, 0, 84 - k * 18, 25 + k * 2, { rx: Math.PI / 2 }))],
    gloves: () => [-1, 1].flatMap(s => [p(cushion(20, 26, 10, 5), 0xd2607a, s * 16, 14, 0, { rz: -s * 0.2 }), ...[-8, -2.6, 2.6, 8].map((x, k) => p(cyl(2.9, 3.2, 20 - Math.abs(k - 1.6) * 3, 10), 0xd2607a, s * 16 + x + s * 4, 34, 0, { rz: -x * 0.03 - s * 0.2 })), p(cyl(3, 3.4, 14, 10), 0xd2607a, s * 4, 20, 0, { rz: s * 0.9 }), p(cushion(22, 6, 12, 2.6), WHITE, s * 14, 2, 0)]),
    teddy: () => [p(ball(24, 22), 0x9a7048, 0, 22, 0), p(ball(20, 22), 0x9a7048, 0, 56, 2), p(ball(8, 14), 0xd8b080, 0, 50, 19), p(ball(3, 10), BLACK, 0, 54, 26), ...[-1, 1].flatMap(s => [p(ball(8, 14), 0x9a7048, s * 15, 74, 0), p(ball(3, 10), BLACK, s * 8, 61, 19), p(ball(9, 14), 0x86603c, s * 23, 30, 8, { sy: 1.6, rz: s * 0.5 }), p(ball(11, 14), 0x86603c, s * 14, 7, 18, { sz: 1.5 })])],
    boots: () => [-1, 1].flatMap(s => [p(cushion(22, 16, 44, 7), RED, s * 14, 8, 6, { ry: s * 0.2 }), p(cyl(12, 11, 46, 20), RED, s * 15, 36, -6), p(cyl(12.6, 12.6, 6, 20), WHITE, s * 15, 58, -6), p(cushion(24, 4, 46, 1.6), DARK, s * 14, 1, 6, { ry: s * 0.2 })]),
    mask: () => [p(cushion(56, 30, 18, 9), 0x2f6f9a, 0, 50, 0), p(cushion(46, 22, 4, 6), 0xbfe8f4, 0, 50, 9), p(cushion(14, 14, 14, 5), 0x2f6f9a, 0, 38, 6), p(rod([[30, 40, 0], [40, 24, 4], [38, 70, -4], [40, 110, -8]], 4.4, 20, 12), YELLOW), p(ball(26, 14), 0x7d8078, 0, 14, -4, { sy: 0.9 })],
    umbrella: () => [p(new THREE.ConeGeometry(44, 34, 8, 1, true), 0x35354a, 0, 78, 0, { rz: 0.35 }), p(cyl(1.8, 1.8, 96, 8), STEEL, 16, 44, 0, { rz: 0.35 }), p(rod([[33, 0, 0], [37, -6, 0], [43, -3, 0], [42, 5, 0]], 2.6, 10, 8), 0x7a5434), ...Array.from({ length: 8 }, (_, k) => p(ball(2, 8), BRASS, Math.sin(k / 8 * TAU) * 42 + 6, 62 + Math.sin(k / 8 * TAU) * 15, Math.cos(k / 8 * TAU) * 44))],
};
export const scare = what => smooth(`scare.${what}`, SCARES[what], { roughness: 0.75 });

// --- The wreck's moving parts, and the errands ---
export const wheel = () => smooth('wheel', () => [p(cyl(5, 5, 66, 14), STEEL, 0, 0, 0, { rz: Math.PI / 2 }), ...[-26, 26].flatMap(x => [p(torus(52, 3, 8, 44), 0xd8dfe2, x, 0, 0, { ry: Math.PI / 2 }), ...Array.from({ length: 4 }, (_, k) => p(cyl(2, 2, 102, 8), STEEL, x, 0, 0, { rx: k / 4 * Math.PI }))]), ...Array.from({ length: 8 }, (_, k) => { const a = k / 8 * TAU; return p(cushion(58, 26, 4, 1.6), k % 2 ? RED : WHITE, 0, Math.cos(a) * 46, Math.sin(a) * 46, { rx: a }); })], { roughness: 0.5 });
export const knot = () => smooth('knot', () => [...Array.from({ length: 9 }, (_, k) => { const a = k / 9 * TAU, r = 15 + (k % 3) * 3; return p(torus(r, 3.2, 8, 24), [WEED, 0x5f8f3f, 0x3d6a3a][k % 3], Math.sin(a) * 6, Math.cos(a * 2) * 5, Math.cos(a) * 6, { rx: a * 1.7, ry: a }); }), p(ball(12, 14), 0x3a5f34), ...Array.from({ length: 6 }, (_, k) => p(rod([[Math.sin(k) * 14, -8, Math.cos(k) * 14], [Math.sin(k) * 24, -26, Math.cos(k) * 22], [Math.sin(k) * 18, -46, Math.cos(k) * 26]], 2, 10, 6), WEED))], { roughness: 0.9, emissive: 0x0a1c08 });
export const lampEye = () => smooth('eye', () => [p(lathe([[0, -26], [14, -24], [24, -8], [27, 14], [24, 14], [20, -4], [0, -18]], 30), 0xc9a13a, 0, 0, 0, { rx: Math.PI / 2 }), p(torus(26, 3, 8, 32), WHITE, 0, 0, 14), p(cyl(3.4, 3.4, 60, 10), DARK, 0, 0, -4, { rz: Math.PI / 2 })], { metalness: 0.4, roughness: 0.3 });
export const glass = () => smooth('eye.glass', () => [p(ball(22, 24), 0xfff4d0, 0, 0, 8, { sz: 0.4 })], { roughness: 0.1 });
export const shyFish = i => { const c = [0xff8a4a, 0x4ad0ff, 0xb08aff, 0x7af07a][i % 4]; const m = smooth(`shy${i % 4}`, () => [p(ball(13, 22), c, 0, 0, 0, { sx: 0.55, sy: 0.9, sz: 1.3 }), p(profile([[0, 0], [-14, 11], [-10, 0], [-14, -11]], 2, 0.5).rotateY(-Math.PI / 2), c, 0, 0, -15), p(profile([[-8, 0], [7, 0], [-4, 9]], 2, 0.5).rotateY(-Math.PI / 2), c, 0, 10, 0), ...[-1, 1].flatMap(s => [p(ball(4, 14), WHITE, s * 6, 3, 9), p(ball(2, 10), BLACK, s * 8.6, 3, 11), p(ball(5, 10), c, s * 8, -4, 0, { sx: 0.25, sz: 1.4, ry: -s * 0.6 })])], { roughness: 0.4 }); m.material = m.material.clone(); m.material.emissive.set(c); m.material.emissiveIntensity = 0.05; return m; };
export function clam() {
    const half = s => { const g = new THREE.SphereGeometry(40, 48, 14, 0, TAU, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(x, z), k = 1 + 0.06 * Math.cos(a * 14); P.setXYZ(i, x * k, P.getY(i) * 0.5 * s, z * k + 0); } g.computeVertexNormals(); return g; };
    const group = new THREE.Group(); group.add(smooth('clam.low', () => [p(half(-1), LILAC, 0, 20, 0), p(cyl(37, 37, 2, 34), PINK, 0, 20), p(ball(14, 16), 0xffd0da, 0, 21, -4, { sy: 0.4 })], { roughness: 0.45 }));
    const lid = new THREE.Group(), top = smooth('clam.top', () => [p(half(1), PLUM2, 0, 0, 38), p(cyl(37, 37, 2, 34), PINK, 0, 0, 38), ...[-1, 1].flatMap(s => [p(ball(6, 16), WHITE, s * 13, 14, 66), p(ball(3, 12), BLACK, s * 13, 14, 71)])], { roughness: 0.45 }); lid.add(top); lid.position.set(0, 22, -38); group.add(lid);
    return { group, lid };
}
export const pearl = () => smooth('pearl', () => [p(ball(12, 26), 0xfbf4ff)], { roughness: 0.08, emissive: 0x5a4a62 });

// --- Madame Lantern ---
export const LADY = Object.freeze({ r: 88, lamp: [0, 128, 128], heart: [0, -32, 82], mouth: [0, -20, 86] });
export const nightLamp = () => smooth('nightlamp', () => [p(lathe([[0, -18], [9, -18], [14, -8], [16, 4], [11, 15], [0, 18]], 26), 0xffe9a8), p(cyl(8, 10, 6, 20), BRASS, 0, 19), p(cyl(7, 9, 5, 20), BRASS, 0, -20), ...[0, 1, 2, 3].map(k => p(rod([[Math.sin(k * 1.57) * 9, 18, Math.cos(k * 1.57) * 9], [Math.sin(k * 1.57) * 18, 2, Math.cos(k * 1.57) * 18], [Math.sin(k * 1.57) * 9, -19, Math.cos(k * 1.57) * 9]], 1.1, 12, 6), BRASS))], { emissive: 0xffc85a, roughness: 0.2 });
export const decoy = nightLamp;
export function lady() {
    const group = new THREE.Group(), body = new THREE.Group(), cloth = { roughness: 0.95 }; group.add(body);
    const Z = Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.1; return [Math.sin(a) * 78, -20 + 30 * Math.cos(a * 1.4) - 20, Math.cos(a) * 74]; });
    body.add(smooth('lady', () => [
        p(lumpy(88, 0.12, 0.02, 44, Math.PI * 0.62), PLUM, 0, 8, -6, { sx: 1.02, sy: 0.86, sz: 1.12 }), ...[[-50, 46, 30, 22], [58, 20, 22, 18], [-20, 66, -30, 26], [40, 58, -44, 20]].map(([x, y, z, r], k) => p(ball(r, 16), [PLUM2, LILAC, 0x7f5a4a, 0x4a5f7a][k], x, y, z, { sx: 0.9, sy: 0.7, sz: 0.8 })),
        // the hood of a pram for a back, its folds, its handle for a tail
        ...[0, 1, 2, 3, 4].map(k => p(torus(86 - k * 3, 5, 8, 36, Math.PI), k % 2 ? 0x2f3a5a : 0x41507a, 0, 14, -16 - k * 17, { rx: -0.16 * k })), ...[-1, 1].map(s => p(rod([[s * 50, 10, -86], [s * 46, 30, -130], [s * 40, 44, -152]], 4, 14, 9), STEEL)), p(cyl(5, 5, 84, 12), 0x8a5a34, 0, 44, -152, { rz: Math.PI / 2 }), p(profile([[0, -30], [44, -46], [30, 0], [44, 46], [0, 30]], 4, 1).rotateY(Math.PI / 2), PLUM2, 0, 6, -96),
        // a zip all along the upper lip
        ...Z.map(([x, y, z], i) => p(cushion(9, 7, 6, 1.6), i % 2 ? BRASS : 0xf0cc70, x, y + 14, z + 9, { ry: Math.atan2(x, z) })), p(rod(Z.map(([x, y, z]) => [x, y + 19, z + 6]), 3, 40, 8), DARK), p(cushion(9, 20, 3, 1.4), BRASS, 72, -14, 36, { rz: 0.4 }),
        p(rod([[0, 78, 20], [0, 132, 40], [0, 168, 92], [0, 152, 128]], 5, 30, 10), BRASS), ...stitch([[-30, 30, 78, { rz: 0.5 }], [-26, 34, 79, { rz: 0.5 }], [-22, 38, 78, { rz: 0.5 }], [34, 50, 64, { rz: -0.4 }], [39, 47, 63, { rz: -0.4 }]]),
    ], cloth));
    const heart = smooth('lady.heart', () => [p(ball(15, 20), RED, -9, 6, 0), p(ball(15, 20), RED, 9, 6, 0), p(new THREE.ConeGeometry(21, 30, 22), RED, 0, -13, 0, { rx: Math.PI, sz: 0.75 }), ...buttonEye(0, 2, 15, 7, 0xffd8d8)], { emissive: 0x9a1810, roughness: 0.4 }); heart.position.set(...LADY.heart); heart.visible = false; body.add(heart);
    const dark = smooth('lady.throat', () => [p(ball(58, 26), 0x120812, 0, -20, 34, { sy: 0.62, sz: 0.8 })], { roughness: 1 }); body.add(dark);
    const jaw = new THREE.Group(); jaw.add(smooth('lady.jaw', () => [p(new THREE.SphereGeometry(80, 36, 14, 0, TAU, Math.PI * 0.52, Math.PI * 0.48), PLUM, 0, 26, 74, { sy: 0.72 }), p(ball(56, 24), 0xc85a78, 0, -4, 78, { sy: 0.16 }), ...Z.map(([x, , z], i) => p(cushion(9, 7, 6, 1.6), i % 2 ? 0xf0cc70 : BRASS, x, 12 - 12 * Math.cos(x / 60), z + 78, { ry: Math.atan2(x, z) }))], cloth)); jaw.position.set(0, -30, -70); body.add(jaw);
    const eyes = [-1, 1].map(s => { const e = smooth('lady.eye', () => buttonEye(0, 0, 0, 17, 0xe8e2c8), { roughness: 0.25, emissive: 0x3a3420 }); e.position.set(s * 40, 38, 76); e.rotation.y = s * 0.45; body.add(e); return e; }), lids = [-1, 1].map(s => { const l = smooth('lady.lid', () => [p(new THREE.SphereGeometry(21, 22, 10, 0, TAU, 0, Math.PI / 2), PLUM2)], cloth); l.position.set(s * 40, 40, 70); body.add(l); return l; });
    const wheels = [[-1, 44], [1, 44], [-1, -44], [1, -44]].map(([s, z]) => { const w = smooth('lady.wheel', () => [p(torus(29, 4, 8, 34), DARK, 0, 0, 0, { ry: Math.PI / 2 }), p(torus(25, 2, 8, 34), WHITE, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(5, 5, 10, 14), BRASS, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 6 }, (_, k) => p(cyl(1.2, 1.2, 50, 6), STEEL, 0, 0, 0, { rx: k / 6 * Math.PI }))], { roughness: 0.35, metalness: 0.2 }); w.position.set(s * 84, -58, z); body.add(w); return w; });
    const lamp = nightLamp(); lamp.position.set(...LADY.lamp); body.add(lamp);
    return { group, body, jaw, heart, lamp, wheels, lids, eyes, dark };
}
// --- Professor Glove ---
export const GLOVE = Object.freeze({ palm: 62, joint: 30, joints: 6 });
export function glove() {
    const group = new THREE.Group(), skin = { roughness: 0.32 }, palm = smooth('glove.palm', () => [p(lumpy(62, 0.08, 0.03, 40), RUBBER, 0, 0, 0, { sx: 1.05, sy: 1.12, sz: 0.72 }), ...Array.from({ length: 6 }, (_, k) => p(torus(40 + k * 2.4, 4, 8, 34), k === 5 ? RED : RUBBER, 0, 62 + k * 7, 0, { rx: Math.PI / 2 })), ...[-1, 1].flatMap(s => [p(ball(15, 22), WHITE, s * 22, 14, 38), p(ball(6.4, 16), BLACK, s * 20, 13, 51), p(rod([[s * 9, 34, 48], [s * 22, 40, 50], [s * 36, 32, 44]], 3.2, 10, 8), 0x6a4a1c)]), p(rod([[-20, -18, 44], [0, -26, 48], [20, -18, 44]], 2.6, 14, 8), 0x8a5a10), p(cushion(40, 9, 8, 3), 0x8a5a34, 0, -7, 47)], skin);
    const monocle = smooth('glove.monocle', () => [p(torus(18, 2.6, 10, 34), BRASS), p(cyl(17, 17, 1, 28), 0xbfe8f4, 0, 0, 0, { rx: Math.PI / 2 }), p(rod([[16, -8, 0], [30, -34, -8], [34, -60, -20]], 0.9, 14, 6), BRASS)], { roughness: 0.15, metalness: 0.4 }); monocle.position.set(-21, 14, 54);
    const valve = smooth('glove.valve', () => [p(cyl(9, 11, 12, 20), RED, 0, 0), p(cyl(12, 12, 4, 20), WHITE, 0, 8), p(torus(12, 2, 8, 24), BRASS, 0, -4, 0, { rx: Math.PI / 2 })], { emissive: 0x5a100a, roughness: 0.3 }); valve.position.set(0, 14, -48); valve.rotation.x = -Math.PI / 2; group.add(palm, monocle, valve);
    const fingers = Array.from({ length: 5 }, () => Array.from({ length: GLOVE.joints }, (_, k) => { const r = 17 - k * 1.5, m = smooth(`glove.f${k}`, () => [p(cyl(r, r - 1.2, GLOVE.joint + 6, 22), RUBBER, 0, 0, 0, { rx: Math.PI / 2 }), p(torus(r + 0.2, 1.8, 8, 24), 0xdca820, 0, 0, -10), p(cyl(r * 0.45, r * 0.6, 4, 14), 0xffe08a, 0, -r + 1, 4), ...(k === GLOVE.joints - 1 ? [p(ball(r - 0.6, 18), RUBBER, 0, 0, GLOVE.joint / 2 + 2)] : [])], skin); group.add(m); return m; }));
    return { group, palm, monocle, valve, fingers };
}
export const bow = () => smooth('glove.bow', () => [...[-1, 1].map(s => p(torus(13, 4, 8, 22), RED, s * 15, 4, 0, { sx: 1.1, rz: s * 0.5 })), p(ball(8, 14), RED), ...[-1, 1].map(s => p(cushion(7, 26, 4, 2), RED, s * 9, -16, 0, { rz: s * 0.4 }))], { roughness: 0.5, emissive: 0x4a0a08 });

export const ink = () => smooth('ink', () => [p(ball(1, 16), 0x4a2f66), p(ball(0.6, 12), 0x7a4a9a, 0.5, 0.4, 0.2), p(ball(0.5, 12), 0x2a1a3a, -0.5, -0.3, 0.3)], { roughness: 0.2, emissive: 0x2a1440 });
export const button = () => smooth('button', () => buttonEye(0, 0, 0, 1, 0xe8d8a0), { roughness: 0.3 });
export function cone(r0, r1, h, color = 0xfff0c0, strength = 0.16) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, h / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength }, h: { value: h } },
        vertexShader: 'uniform float h; varying float z; varying vec3 n; varying vec3 v; void main() { z = position.z / h; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform vec3 c; uniform float k; varying float z; varying vec3 n; varying vec3 v; void main() { float e = pow(abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(c * k * e * pow(1.0 - z, 1.5) * smoothstep(0.0, 0.05, z), 1.0); }' }));
    m.userData.noHit = true; m.renderOrder = 3; m.frustumCulled = false; return m;
}
