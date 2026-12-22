/**
 * The classroom's moving pieces: the bell, the clock's hands, the hoops of the race, the piles of books and the Globe. Models
 * only, about the origin with +z ahead; classroomPlay.js says what they do.
 *
 *   gate(i)              hoop i of the race, its opening about the origin: pencils, a hoop from the gym, books, rulers …
 *   book(i), bell, clapper, hand(k)
 *   GLOBE                its measures: radii of crust and mantle, half the mantle's slot in radians
 *   plate(n, i)          { mesh, at }: one of n plates of the crust, about its own middle, which lies at `at`
 *   mantle(s)            its half on the side s (±1), hinged at the origin: the back of the globe, (0, 0, -GLOBE.mantle)
 *   core, caps           the glowing middle; the two poles that hold the crust
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { cloth, cushion, noise } from '../../world/roomKit.js';
import { groundLevel as F } from '../../config.js';
import { ball, cyl, model, p } from '../models.js';
import { HALL } from './classroomMap.js';

const TAU = Math.PI * 2, RED = 0xd1402f, BLUE = 0x3a6fb5, YELLOW = 0xf0b92e, TEAL = 0x2f9087, WHITE = 0xf7f7f2, BEECH = 0xe2bb82, DARK = 0x2f3338, BRASS = 0xd8ab4c, PURPLE = 0x8a4f9c, COLORS = [RED, BLUE, YELLOW, TEAL, PURPLE];
const smooth = (key, build, look = {}) => { const m = model(`class.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.5, metalness: 0.03, side: THREE.DoubleSide, ...look }); return m; };

// --- The race ---
const strings = (w, y, up) => [-1, 1].map(s => p(cyl(0.9, 0.9, up, 5), WHITE, s * w, y + up / 2));
/** A bar of the frame of a hoop: its middle at angle a, `r` from the centre, across. */
const across = (a, r) => [Math.sin(a) * r, Math.cos(a) * r, 0, { rz: -a }];
const GATES = [
    up => [...Array.from({ length: 6 }, (_, i) => { const [x, y, z, t] = across(i / 6 * TAU, 62), dir = [Math.cos(i / 6 * TAU), -Math.sin(i / 6 * TAU)], at = k => [x + dir[0] * k, y + dir[1] * k, z]; return [p(new THREE.CylinderGeometry(5, 5, 60, 6).rotateZ(Math.PI / 2), COLORS[i % 5], x, y, z, t), p(new THREE.ConeGeometry(5, 14, 6).rotateZ(-Math.PI / 2), 0xf3d8ac, ...at(37), t), p(new THREE.ConeGeometry(1.9, 5.4, 6).rotateZ(-Math.PI / 2), COLORS[i % 5], ...at(42), t), p(cyl(5.3, 5.3, 6, 12).rotateZ(Math.PI / 2), BRASS, ...at(-31), t), p(cyl(5, 5, 8, 12).rotateZ(Math.PI / 2), 0xf2a0b4, ...at(-37), t)]; }).flat(), ...strings(30, 66, up)],
    up => [...Array.from({ length: 12 }, (_, i) => p(new THREE.TorusGeometry(62, 4.4, 10, 6, TAU / 12), i % 2 ? WHITE : RED, 0, 0, 0, { rz: i / 12 * TAU })), ...strings(24, 58, up)],
    () => [...[-1, 1].flatMap(s => Array.from({ length: 6 }, (_, i) => p(cushion(34, 25, 84, 3), COLORS[(i + (s > 0 ? 2 : 0)) % 5], s * 82, -97 + i * 26, 0, { ry: ((i * 7) % 5 - 2) * 0.06 }))), p(cushion(236, 5, 30, 1.5), BEECH, 0, 49), ...Array.from({ length: 23 }, (_, i) => p(cushion(1.6, 1.2, i % 5 ? 8 : 14, 0.4), DARK, -110 + i * 10, 52, 11)), p(cushion(60, 8, 20, 3), YELLOW, -20, 56, -4, { ry: 0.3 })],
    up => [...[[0, -52, 0], [60, -8, 1], [-60, -8, -1]].flatMap(([x, y, s]) => [p(cushion(s ? 146 : 132, 17, 4, 1.6), 0x7fc4b8, x * 0.62, y + (s ? 14 : 0), 0, { rz: s * -1.05 }), p(cushion(s ? 130 : 116, 1.6, 5, 0.5), DARK, x * 0.62, y + (s ? 14 : 0) - 0, 0, { rz: s * -1.05 })]), p(new THREE.TorusGeometry(10, 2, 6, 16), 0x7fc4b8, 0, 84), ...strings(4, 90, up)],
    up => [...[0, 1, 2, 3].flatMap(i => { const [x, y, z, t] = across(i / 4 * TAU, 60); return [p(cushion(150, 17, 3.4, 1.4), i % 2 ? BEECH : YELLOW, x, y, z + (i % 2) * 3, t), ...Array.from({ length: 13 }, (_, k) => { const u = -66 + k * 11, a = i / 4 * TAU; return p(cushion(1.4, k % 5 ? 5 : 9, 4.6, 0.4), DARK, x + Math.cos(a) * u + Math.sin(a) * 4, y - Math.sin(a) * u + Math.cos(a) * 4, z + (i % 2) * 3, t); })]; }), ...strings(56, 68, up)],
    up => [...Array.from({ length: 18 }, (_, i) => p(ball(9.4, 12), COLORS[i % 5], Math.sin(i / 18 * TAU) * 60, Math.cos(i / 18 * TAU) * 60, 0)), p(new THREE.TorusGeometry(60, 2, 6, 44), DARK), ...strings(20, 58, up)],
    up => [...Array.from({ length: 16 }, (_, i) => p(cushion(25, 14, 2, 1), i % 2 ? WHITE : TEAL, ...across(i / 16 * TAU, 60))), ...strings(20, 60, up)], // paper chains: the two hoops for changed courses
    up => [...Array.from({ length: 16 }, (_, i) => p(cushion(25, 14, 2, 1), i % 2 ? WHITE : RED, ...across(i / 16 * TAU, 60))), ...strings(20, 60, up)],
];
/** Hoop i, for a place y above the floor (its strings reach the ceiling). */
export const gate = (i, y) => smooth(`gate${i}`, () => GATES[i](Math.max(10, HALL.h - y - 62)));
export const BOOK = Object.freeze({ w: 104, h: 27, d: 84 });
export const book = i => smooth(`book${i % 5}`, () => { const { w, h, d } = BOOK, C = COLORS[i % 5]; return [p(cushion(w, 3, d, 1.2), C, 0, h / 2 - 1.5), p(cushion(w, 3, d, 1.2), C, 0, 1.5 - h / 2), p(cushion(5, h, d, 2), C, -w / 2 + 2), p(cushion(w - 9, h - 6, d - 7, 1), 0xf3ead2, 1.4), ...[-26, 26].map(z => p(cushion(5.6, h + 0.6, 4, 1), BRASS, -w / 2 + 1.8, 0, z)), p(cushion(46, 0.8, 30, 0.3), 0xf3ead2, 4, h / 2 + 0.2)]; });
export const bell = () => smooth('bell', () => [p(cushion(52, 44, 20, 6), DARK, 0, 0, -18), p(new THREE.SphereGeometry(34, 30, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), 0xd9dee2, 0, 0, 0), p(new THREE.TorusGeometry(33, 2.4, 8, 36), 0xb8c0c6), p(cyl(5, 5, 8, 12), DARK, 0, 0, 34, { rx: Math.PI / 2 })], { metalness: 0.5, roughness: 0.2 });
export const clapper = () => smooth('clapper', () => [p(cyl(2, 2, 50, 8), DARK, 0, 25), p(ball(7), BRASS, 0, 50)]);
export const hand = k => smooth(`hand${k}`, () => (k ? [p(cushion(1.8, 40, 1.6, 0.6), RED, 0, 14), p(cyl(4, 4, 3, 14), RED, 0, 0, 0, { rx: Math.PI / 2 })] : [p(cushion(4, 32, 1.6, 0.8), DARK, 0, 13), p(cushion(5, 24, 1.6, 0.8), DARK, -9, 5, 0, { rz: 1.1 })]));

// --- The Globe ---
export const GLOBE = Object.freeze({ crust: 92, mantle: 76, slot: 0.5 });
const _c = new THREE.Color(), rgb = hex => _c.set(hex).toArray(), on = (r, a, b) => [Math.sin(b) * Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * Math.cos(a) * r]; // a: about the axis from +z to +x, b: from the north pole
const land = (a, b) => { const x = Math.sin(b) * Math.sin(a), y = Math.cos(b), z = Math.sin(b) * Math.cos(a), h = noise(x * 2.1 + 7, z * 2.1 + y * 1.6 + 3) + 0.4 * noise(x * 6 + 2, z * 6 - y * 5 + 9) - 0.2; if (h < 0.5) return rgb(h < 0.42 ? 0x3f8fc4 : 0x6fb4d6); return rgb([0x7fae5c, 0xe3b04a, 0xd9775a, 0xb48ac0, 0xe8cf6a][Math.floor(noise(x * 1.6 + 20, z * 1.6 + y + 11) * 4.99)]); };
export function plate(n, i) {
    const gap = 0.035, a0 = i / n * TAU + gap, a1 = (i + 1) / n * TAU - gap, b0 = 0.15 * Math.PI, b1 = 0.85 * Math.PI, mid = (a0 + a1) / 2, at = [Math.sin(mid) * 72, 0, Math.cos(mid) * 72];
    const face = (r, color) => cloth(Math.ceil(56 / n), 22, (u, v) => { const q = on(r, a0 + (a1 - a0) * u, b0 + (b1 - b0) * v); return [q[0] - at[0], q[1] - F, q[2] - at[2]]; }, (u, v) => color(a0 + (a1 - a0) * u, b0 + (b1 - b0) * v));
    const rock = rgb(0x5a4030), rim = (r0, r1, at2) => cloth(1, 22, (u, v) => { const q = at2(r0 + (r1 - r0) * u, v); return [q[0] - at[0], q[1] - F, q[2] - at[2]]; }, () => rock);
    return { at, mesh: smooth(`plate${n}.${i}`, () => [face(GLOBE.crust, land), face(GLOBE.crust - 9, () => rock), ...[a0, a1].map(a => rim(GLOBE.crust - 9, GLOBE.crust, (r, v) => on(r, a, b0 + (b1 - b0) * v))), ...[b0, b1].map(b => rim(GLOBE.crust - 9, GLOBE.crust, (r, v) => on(r, a0 + (a1 - a0) * v, b)))], { roughness: 0.35 }) };
}
export const caps = () => smooth('caps', () => [-1, 1].flatMap(s => [p(new THREE.SphereGeometry(GLOBE.crust, 34, 8, 0, TAU, 0, 0.14 * Math.PI), 0xf6fafc, 0, 0, 0, { rx: s > 0 ? 0 : Math.PI }), p(cyl(8, 8, 16, 16), BRASS, 0, s * 98), p(ball(8), BRASS, 0, s * 108)]), { roughness: 0.3 });
const lava = (x, y) => { const k = noise(x * 3 + 5, y * 3 + 2) * 0.6 + noise(x * 8, y * 8 + 4) * 0.4; return k > 0.56 ? rgb(0xffd24a) : k > 0.46 ? rgb(0xff8a24) : k > 0.38 ? rgb(0xd8401a) : rgb(0x7a2414); };
export function mantle(s) {
    const { mantle: R, slot } = GLOBE, shell = (r, dim) => cloth(24, 22, (u, v) => { const q = on(r, s * (slot + (Math.PI - slot) * u), 0.03 + (Math.PI - 0.06) * v); return [q[0], q[1] - F, q[2] + R]; }, (u, v) => { const a = s * (slot + (Math.PI - slot) * u); return lava(Math.sin(a) * 2, Math.cos(a) * 2 + v * 5).map(c => c * dim); });
    const m = smooth(`mantle${s}`, () => [shell(R, 1), shell(R - 10, 0.75), cloth(1, 22, (u, v) => { const q = on(R - 10 * u, s * slot, 0.03 + (Math.PI - 0.06) * v); return [q[0], q[1] - F, q[2] + R]; }, () => rgb(0xffe890))], { roughness: 0.7 }); m.material.emissive.set(0x6a2208); return m;
}
export function core() {
    const g = new THREE.Group(), heart = new THREE.Mesh(new THREE.IcosahedronGeometry(25, 2), new THREE.MeshBasicMaterial({ color: 0xfff2b0 })), halo = new THREE.Mesh(new THREE.SphereGeometry(38, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.userData.noHit = true; g.add(heart, halo); return { group: g, heart, halo };
}
