/**
 * The classroom's moving pieces: the bell, the clock's hands, the hoops of the race, the piles of books and the Globe. Models
 * only, about the origin with +z ahead; classroomPlay.js says what they do.
 *
 *   gate(i)              hoop i of the race, its opening about the origin: pencils, a hoop from the gym, books, rulers …
 *   book(i), bell, clapper, hand(k)
 *   GLOBE                its measures: radii of crust and mantle, half the mantle's slot in radians
 *   plate(n, i)          { mesh, at }: one of n plates of the crust, about its own middle, which lies at `at`
 *   mantle(s)            its half on the side s (±1), hinged at the origin: the back of the globe, (0, 0, -GLOBE.mantle)
 *   core, caps           the glowing middle with its face; the two poles that hold the crust
 * What the Globe is hit by are the parts it always had; what is drawn over them is finer. Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { block, cloth, cushion, noise, tube } from '../../world/roomKit.js';
import { groundLevel as F } from '../../config.js';
import { ball, cyl, model, p } from '../models.js';
import { shiny } from './bathroomShine.js';
import { HALL } from './classroomMap.js';
import { COVERS, covers, world } from './classroomPaint.js';
import { plainly } from './lookKit.js';

const TAU = Math.PI * 2, RED = 0xc8463a, BLUE = 0x3f6fae, YELLOW = 0xe0a83a, TEAL = 0x3c8c80, WHITE = 0xf5f2e8, BEECH = 0xdcb47e, DARK = 0x2f3338, BRASS = 0xc9a052, PURPLE = 0x84589a, STEEL = 0xb8c0c6, COLORS = [RED, BLUE, YELLOW, TEAL, PURPLE];
const MATERIAL = { flatShading: false, roughness: 0.4, metalness: 0, side: 2 };
/** Colours as they are named (lookKit.js raw), and a glint of the room. */
const smooth = (key, build, look = {}, drawn = null) => { const m = model(`class.${key}`, () => plainly(build()), drawn && (() => { const g = drawn(); return g.isBufferGeometry ? g : bake(plainly(g)); })); m.material = shiny(kitMaterial({ ...MATERIAL, ...look }), 0.3); m.receiveShadow = true; return m; };
const both = fn => [-1, 1].flatMap(fn), ringOf = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * TAU, i));
/**
 * Baked parts, and flat pictures out of one sheet with them: quads of { cell: [x, y, w, h] of a sheet W × H, w, h, at: [x, y, z], t: { rx, ry, rz } },
 * each facing +z before it is turned. What is not a picture wears the sheet's white.
 */
function papered(parts, quads, W, H, white) {
    const g = bake(plainly(parts)), n = g.attributes.position.count, k = quads.length * 6, grow = (name, size) => { const out = new Float32Array((n + k) * size); if (g.attributes[name]) out.set(g.attributes[name].array); return out; }, pos = grow('position', 3), nor = grow('normal', 3), col = grow('color', 3).fill(1, n * 3), uv = grow('uv', 2), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) uv.set([(white[0] + 4) / W, 1 - (white[1] + 4) / H], i * 2); let i = n;
    for (const { cell: [x, y, cw, ch], w, h, at, t = {} } of quads) { q.setFromEuler(e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyQuaternion(q); pos.set([v.x + at[0], v.y + at[1], v.z + at[2]], i * 3); v.set(0, 0, 1).applyQuaternion(q); nor.set([v.x, v.y, v.z], i * 3); uv.set([(x + 1 + a * (cw - 2)) / W, 1 - (y + 1 + (1 - b) * (ch - 2)) / H], i * 2); i++; } }
    const out = new THREE.BufferGeometry(); for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) out.setAttribute(name, new THREE.BufferAttribute(data, size)); out.computeBoundingBox(); out.computeBoundingSphere(); g.dispose(); return out;
}

// --- The race ---
/** What a hoop hangs by: two strings from hooks in the ceiling, with a knot where they hold it. */
const strings = (w, y, up) => both(s => [p(cyl(0.9, 0.9, up, 5), 0xf0e6cc, s * w, y + up / 2), p(ball(2.6, 8), 0xf0e6cc, s * w, y + 1), p(cushion(4, 3, 4, 1), STEEL, s * w, y + up - 2)]);
/** A bar of the frame of a hoop: its middle at angle a, `r` from the centre, across. */
const across = (a, r) => [Math.sin(a) * r, Math.cos(a) * r, 0, { rz: -a }];
const pencil = (a, r, c) => { const [x, y, z, t] = across(a, r), at = k => [x + Math.cos(a) * k, y - Math.sin(a) * k, z]; return [p(new THREE.CylinderGeometry(5, 5, 60, 6).rotateZ(Math.PI / 2), c, x, y, z, t), p(new THREE.ConeGeometry(5, 14, 12).rotateZ(-Math.PI / 2), 0xf0d2a4, ...at(37), t), p(new THREE.ConeGeometry(1.9, 5.4, 10).rotateZ(-Math.PI / 2), c, ...at(42), t), ...[-29, -31.6, -34].map((k, i) => p(cyl(i % 2 ? 5 : 5.5, i % 2 ? 5 : 5.5, 2.6, 16).rotateZ(Math.PI / 2), i % 2 ? 0x9a7a3a : BRASS, ...at(k), t)), p(cyl(5, 5, 8, 16).rotateZ(Math.PI / 2), 0xeaa0ae, ...at(-39), t), p(cushion(26, 2.6, 0.8, 0.3), 0xf4dc9a, ...at(-10).slice(0, 2), 4.6, t)]; };
const STRIPS = [TEAL, YELLOW, WHITE, PURPLE], chain = (up, one, two) => [...ringOf(18, (a, i) => { const [x, y, z, t] = across(a, 60); return p(new THREE.TorusGeometry(9, 1.5, 4, 16).scale(1.35, 0.8, 3), i % 2 ? one : two, x, y, z, { ...t, rx: i % 2 ? Math.PI / 2 : 0, order: 'ZXY' }); }), ...strings(20, 60, up)]; // links of paper
const GATES = [
    up => [...ringOf(6, (a, i) => pencil(a, 62, COLORS[i % 5])).flat(), ...ringOf(6, a => p(ball(6.4, 12), 0xf0e6cc, ...across(a + TAU / 12, 71))), ...strings(30, 66, up)],
    up => [...ringOf(12, (a, i) => p(new THREE.TorusGeometry(62, 4.4, 14, 10, TAU / 12), i % 2 ? WHITE : RED, 0, 0, 0, { rz: a })), ...ringOf(12, a => p(new THREE.TorusGeometry(4.6, 0.9, 6, 16), BRASS, Math.cos(a) * 62, Math.sin(a) * 62, 0, { rz: a, rx: Math.PI / 2, order: 'ZXY' })), ...strings(24, 58, up)],
    () => [...both(s => Array.from({ length: 6 }, (_, i) => volume(s * 82, -97 + i * 26, ((i * 7) % 5 - 2) * 0.06 + (s < 0 ? Math.PI : 0), COLORS[(i + (s > 0 ? 2 : 0)) % 5])).flat()), p(cushion(236, 5, 30, 1.5), BEECH, 0, 49), p(cushion(236, 5.4, 4, 1.4), STEEL, 0, 49, 14), ...Array.from({ length: 45 }, (_, i) => p(block(1, 0.6, i % 10 ? i % 5 ? 5 : 8 : 12), DARK, -110 + i * 5, 51.8, i % 10 ? i % 5 ? 9.4 : 8 : 6)), p(cushion(60, 10, 20, 3), 0xf0e6da, -20, 57, -4, { ry: 0.3 }), p(cushion(34, 10.6, 20.6, 2), BLUE, -26, 57, -2, { ry: 0.3 })],
    up => { const clear = 0x9fd4c8, side = [[0, -52], [58, 32], [-58, 32]]; return [...side.map(([x, y], i) => p(cushion(i ? 150 : 134, 17, 3.4, 1.6), clear, x * 0.64, y + (i ? -16 : 0), 0, { rz: i ? (i === 1 ? -1.05 : 1.05) : 0 })), ...side.flatMap(([x, y], i) => { const a = i ? (i === 1 ? -1.05 : 1.05) : 0; return Array.from({ length: 23 }, (_, k) => { const u = (k - 11) * 5, v = -5 + (k % 5 ? 0 : 1.2); return p(block(0.9, k % 5 ? 4 : 6.6, 4), DARK, x * 0.64 + Math.cos(a) * u - Math.sin(a) * v, y + (i ? -16 : 0) + Math.sin(a) * u + Math.cos(a) * v, 0, { rz: a }); }); }), p(new THREE.TorusGeometry(10, 2, 8, 24), clear, 0, 84), ...strings(4, 90, up)]; },
    up => [...[0, 1, 2, 3].flatMap(i => { const [x, y, z, t] = across(i / 4 * TAU, 60), a = i / 4 * TAU, dz = (i % 2) * 3.4; return [p(cushion(150, 17, 3.4, 1.4), i % 2 ? BEECH : 0xe8c05a, x, y, z + dz, t), ...both(e => [p(cushion(5, 17.6, 4, 1), BRASS, x + Math.cos(a) * e * 74, y - Math.sin(a) * e * 74, z + dz, t), p(cyl(2.4, 2.4, 5, 12), DARK, x + Math.cos(a) * e * 66 - Math.sin(a) * 2, y - Math.sin(a) * e * 66 - Math.cos(a) * 2, z + dz, { rx: Math.PI / 2 })]), ...Array.from({ length: 27 }, (_, k) => { const u = -65 + k * 5, v = k % 2 ? 6 : 4.6; return p(block(0.9, k % 10 ? k % 2 ? 2.6 : 5 : 9, 4.2), DARK, x + Math.cos(a) * u + Math.sin(a) * v, y - Math.sin(a) * u + Math.cos(a) * v, z + dz, t); })]; }), ...strings(56, 68, up)],
    up => [...ringOf(18, (a, i) => p(ball(9.4, 18), COLORS[i % 5], Math.sin(a) * 60, Math.cos(a) * 60)), ...ringOf(18, a => p(ball(4.2, 10), WHITE, Math.sin(a + TAU / 36) * 60, Math.cos(a + TAU / 36) * 60)), ...ringOf(18, (a, i) => p(new THREE.TorusGeometry(9.3, 0.9, 5, 20), i % 2 ? 0xf0d48a : WHITE, Math.sin(a) * 60, Math.cos(a) * 60, 0, { rz: -a, ry: Math.PI / 2, order: 'ZYX' })), p(new THREE.TorusGeometry(60, 1.4, 6, 44), DARK), ...strings(20, 58, up)],
    up => chain(up, STRIPS[0], STRIPS[1]), up => chain(up, RED, STRIPS[2]), // the two hoops for changed courses
];
/** A book of the hoop that stands on the floor. */
function volume(x, y, ry, c) { const at = (dx, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), dz * Math.cos(ry) - dx * Math.sin(ry)], add = (g, color, dx, dy) => { const [a, b] = at(dx, 0); return p(g, color, a, y + dy, b, { ry }); }; return [add(cushion(34, 3, 84, 1.2), c, 0, 11), add(cushion(34, 3, 84, 1.2), c, 0, -11), add(cushion(5, 25, 84, 2.4), c, -15.4, 0), add(block(29, 19, 78), 0xf0e6cc, 1, 0), ...[-6, -2, 2, 6].map(v => add(block(29.6, 0.7, 78.6), 0xcdbf9c, 1, v)), ...[-7, 7].map(v => add(block(5.6, 2, 84.4), 0xf0d48a, -15.4, v))]; }
/** Hoop i, for a place y above the floor (its strings reach the ceiling). */
export const gate = (i, y) => smooth(`gate${i}`, () => GATES[i](Math.max(10, HALL.h - y - 62)), i === 3 ? { transparent: true, opacity: 0.86 } : {});
export const BOOK = Object.freeze({ w: 104, h: 27, d: 84 });
let wrappers = null;
/** One of the big books, bound in cloth: a picture on its cover, its name on the spine (−x), the edges of its pages on the other three sides. */
export const book = i => { const n = i % 5, m = smooth(`book${n}`, () => [p(cushion(4, 4, 4), 0xffffff)], {}, () => {
    const { w, h, d } = BOOK, C = [0xc8463a, 0x3f6fae, 0xe0a83a, 0x3c8c80, 0x84589a][n], white = COVERS.white, pages = COVERS.pages, spine = COVERS.spine(n), up = Math.PI / 2;
    return papered([...both(s => p(cushion(w, 3, d, 1.2), C, 0, s * (h / 2 - 1.5))), p(cushion(6, h, d, 2.8), C, -w / 2 + 2.6), p(block(w - 12, h - 6, d - 8), 0xe8dcc0, 1), ...[-26, -14, 14, 26].map(z => p(cushion(6, h + 0.7, 3, 1.2), z % 26 ? C : 0xf0d48a, -w / 2 + 2.4, 0, z)), ...both(s => p(cushion(5, 5, 3.4, 1), n % 2 ? RED : WHITE, -w / 2 + 7, 0, s * (d / 2 - 3))), p(cushion(3, 0.7, 26, 0.2), n % 2 ? YELLOW : RED, 22, -h / 2 + 4, d / 2 + 6, { rx: 0.3 })],
        [{ cell: COVERS.cover(n), w: d - 3, h: w - 6, at: [1, h / 2 + 0.12, 0], t: { rx: -up, ry: up } }, { cell: spine, w: h - 5, h: d - 5, at: [-w / 2 - 0.5, 0, 0], t: { ry: -up, rz: up } }, { cell: pages, w: d - 7, h: h - 6, at: [w / 2 - 4.8, 0, 0], t: { ry: up } }, ...both(s => ({ cell: pages, w: w - 11, h: h - 6, at: [1, 0, s * (d / 2 - 3.8)], t: { ry: s > 0 ? 0 : Math.PI } }))], 512, 320, white);
}); m.material.map = wrappers ??= covers(); m.material.roughness = 0.62; return m; };
export const bell = () => smooth('bell', () => [p(cushion(56, 48, 8, 4), 0x6d5138, 0, 0, -26), p(cushion(46, 40, 20, 6), 0x3a4a48, 0, 0, -16), p(new THREE.SphereGeometry(34, 40, 14, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), 0xd9b45a), ...[33.4, 28, 19].map((r, i) => p(new THREE.TorusGeometry(r, [2.4, 0.8, 0.8][i], 10, 44), i ? 0xf0d48a : 0xb8903c, 0, 0, i ? Math.sqrt(34 * 34 - r * r) : 0)), p(cyl(6, 7, 5, 6), DARK, 0, 0, 34, { rx: Math.PI / 2 }), p(ball(3.4, 12), STEEL, 0, 0, 38), p(cushion(26, 26, 16, 4), RED, 48, -34, -18), ...both(s => p(cyl(5, 5, 14, 16), 0xb0704a, 48 + s * 6, -34, -8, { rx: Math.PI / 2 })), ...both(s => both(q => p(ball(2, 8), STEEL, s * 24, q * 20, -21))), p(tube([[60, -40, -20], [80, -60, -26], [92, -34, -28], [92, 86, -28]], 2.2, 20, 7), 0x3a3632)], { metalness: 0.25, roughness: 0.22 });
export const clapper = () => smooth('clapper', () => [p(cyl(1.6, 2.4, 50, 10), STEEL, 0, 25), p(ball(7, 16), 0xe0c070, 0, 50), p(cyl(4, 4, 6, 14), DARK, 0, 2, 0, { rx: Math.PI / 2 })]);
export const hand = k => smooth(`hand${k}`, () => (k ? [p(cushion(1.8, 40, 1.6, 0.6), RED, 0, 14), p(cyl(4, 4, 3, 18), RED, 0, 0, 0, { rx: Math.PI / 2 }), p(ball(1.6, 8), STEEL, 0, 0, 2)] : [p(profile([[-2.4, -4], [2.4, -4], [3, 20], [0, 30], [-3, 20]], 1.6), DARK), p(profile([[-2.6, -4], [2.6, -4], [3.2, 14], [0, 21], [-3.2, 14]], 1.6), DARK, 0, 0, 0, { rz: 1.1 })]));

// --- The Globe ---
export const GLOBE = Object.freeze({ crust: 92, mantle: 76, slot: 0.5 });
const _c = new THREE.Color(), rgb = hex => _c.set(hex).toArray(), on = (r, a, b) => [Math.sin(b) * Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * Math.cos(a) * r]; // a: about the axis from +z to +x, b: from the north pole
/**
 * A piece of a ball of radius r between the angles a0 … a1 round the axis and b0 … b1 from the north pole, seen from outside, wearing the map of
 * classroomPaint.js world(); a colour in `tone` is laid on the map's white instead.
 */
function patch(list, r, a0, a1, b0, b1, nu, nv, [ox, oy, oz], tone = null) {
    const at = (u, v) => { const a = a0 + (a1 - a0) * u, b = b0 + (b1 - b0) * v, q = on(r, a, b); list.pos.push(q[0] - ox, q[1] - oy, q[2] - oz); const n = on(1, a, b); list.nor.push(...n); list.uv.push(...(tone ? [0.5, 0.002] : [a / TAU, 1 - b / Math.PI])); const k = tone ? tone(a, b) : [1, 1, 1]; list.col.push(...k); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) at((i + u) / nu, (j + v) / nv);
}
const sheaf = () => ({ pos: [], nor: [], uv: [], col: [] }), bound = ({ pos, nor, uv, col }) => { const g = new THREE.BufferGeometry(); for (const [k, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(data, n)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
/** Bare rock where the crust has broken: layers of it, a glow at the bottom. */
const strata = (r, wave) => { const k = (r - GLOBE.crust + 9) / 9, l = 0.75 + 0.3 * noise(wave * 5, r * 0.9); return [[0.9, 0.42, 0.16], [0.5, 0.33, 0.24], [0.62, 0.47, 0.34], [0.45, 0.36, 0.3]][Math.min(3, Math.floor(k * 4))].map(v => v * l); };
export function plate(n, i) {
    const gap = 0.035, a0 = i / n * TAU + gap, a1 = (i + 1) / n * TAU - gap, b0 = 0.15 * Math.PI, b1 = 0.85 * Math.PI, mid = (a0 + a1) / 2, at = [Math.sin(mid) * 72, 0, Math.cos(mid) * 72];
    const face = (r, color) => cloth(Math.ceil(56 / n), 22, (u, v) => { const q = on(r, a0 + (a1 - a0) * u, b0 + (b1 - b0) * v); return [q[0] - at[0], q[1] - F, q[2] - at[2]]; }, (u, v) => color(a0 + (a1 - a0) * u, b0 + (b1 - b0) * v));
    const land = () => rgb(0x3f8fc4), rock = rgb(0x5a4030), rim = (r0, r1, at2) => cloth(1, 22, (u, v) => { const q = at2(r0 + (r1 - r0) * u, v); return [q[0] - at[0], q[1] - F, q[2] - at[2]]; }, () => rock);
    const m = smooth(`plate${n}.${i}`, () => [face(GLOBE.crust, land), face(GLOBE.crust - 9, () => rock), ...[a0, a1].map(a => rim(GLOBE.crust - 9, GLOBE.crust, (r, v) => on(r, a, b0 + (b1 - b0) * v))), ...[b0, b1].map(b => rim(GLOBE.crust - 9, GLOBE.crust, (r, v) => on(r, a0 + (a1 - a0) * v, b)))], { roughness: 0.36 }, () => {
        const L = sheaf(), R = GLOBE.crust; patch(L, R, a0, a1, b0, b1, Math.ceil(72 / n), 30, at); patch(L, R - 9, a1, a0, b0, b1, Math.ceil(30 / n), 14, at, (a, b) => { const k = noise(a * 4, b * 6); return [0.5 + 0.4 * k, 0.3 + 0.12 * k, 0.2]; });
        const wall = (p0, p1, N, nor) => { for (let s = 0; s < N; s++) for (let q = 0; q < 4; q++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const t = (s + u) / N, r = R - 9 + 9 * (q + v) / 4, w = on(r, p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t); L.pos.push(w[0] - at[0], w[1], w[2] - at[2]); L.nor.push(...nor(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t)); L.uv.push(0.5, 0.002); L.col.push(...strata(R - 9 + 9 * (q + 0.5) / 4, t * 3 + p0[0])); } };
        for (const [a, s] of [[a0, -1], [a1, 1]]) wall([a, b0], [a, b1], 24, () => [Math.cos(a) * s, 0, -Math.sin(a) * s]); for (const [b, s] of [[b0, 1], [b1, -1]]) wall([a0, b], [a1, b], 10, () => [0, s, 0]);
        return bound(L);
    }); m.material.map = world(); return { at, mesh: m };
}
export const caps = () => { const m = smooth('caps', () => [-1, 1].flatMap(s => [p(new THREE.SphereGeometry(GLOBE.crust, 34, 8, 0, TAU, 0, 0.14 * Math.PI), 0xf6fafc, 0, 0, 0, { rx: s > 0 ? 0 : Math.PI }), p(cyl(8, 8, 16, 16), BRASS, 0, s * 98), p(ball(8), BRASS, 0, s * 108)]), { roughness: 0.3 }, () => {
    const L = sheaf(), R = GLOBE.crust; patch(L, R, 0, TAU, 0.001, 0.14 * Math.PI, 40, 8, [0, 0, 0]); patch(L, R, 0, TAU, 0.86 * Math.PI, Math.PI - 0.001, 40, 8, [0, 0, 0]);
    const g = bake(plainly(both(s => [p(cyl(8, 10, 16, 24), BRASS, 0, s * 98), p(new THREE.TorusGeometry(10, 1.6, 8, 28), 0xe8c878, 0, s * 93.4, 0, { rx: Math.PI / 2 }), p(ball(8, 18), BRASS, 0, s * 108), p(ball(3.4, 12), 0xe8c878, 0, s * 116), p(new THREE.TorusGeometry(R * Math.sin(0.14 * Math.PI), 1.3, 8, 48), 0xd9b45a, 0, s * R * Math.cos(0.14 * Math.PI), 0, { rx: Math.PI / 2 })])));
    for (const k of ['pos', 'nor', 'col']) { const a = g.attributes[{ pos: 'position', nor: 'normal', col: 'color' }[k]].array; for (let i = 0; i < a.length; i++) L[k].push(a[i]); } for (let i = 0; i < g.attributes.position.count; i++) L.uv.push(0.5, 0.002); g.dispose(); return bound(L);
}); m.material.map = world(); return m; };
/** Lava with a dark skin torn open: bright along the cracks. */
const lava = (x, y) => { const k = Math.abs(noise(x * 2.4 + 5, y * 2.4 + 2) - 0.5) * 2 + 0.5 * Math.abs(noise(x * 7 + 1, y * 7 + 4) - 0.5), hot = Math.max(0, 1 - k * 2.6), skin = 0.7 + 0.5 * noise(x * 11, y * 11); return [Math.min(1, 0.42 * skin + 0.9 * hot), 0.13 * skin + 0.75 * hot ** 1.6, 0.08 * skin + 0.3 * hot ** 3]; };
export function mantle(s) {
    const { mantle: R, slot } = GLOBE, shell = (r, dim, nu = 24, nv = 22) => cloth(nu, nv, (u, v) => { const q = on(r, s * (slot + (Math.PI - slot) * u), 0.03 + (Math.PI - 0.06) * v); return [q[0], q[1] - F, q[2] + R]; }, (u, v) => { const a = s * (slot + (Math.PI - slot) * u); return lava(Math.sin(a) * 2, Math.cos(a) * 2 + v * 5).map(c => c * dim); });
    const m = smooth(`mantle${s}`, () => [shell(R, 1), shell(R - 10, 0.75), cloth(1, 22, (u, v) => { const q = on(R - 10 * u, s * slot, 0.03 + (Math.PI - 0.06) * v); return [q[0], q[1] - F, q[2] + R]; }, () => rgb(0xffe890))], { roughness: 0.6 }, () => [shell(R, 1, 72, 56), shell(R - 10, 0.8), ...[0, 1].map(k => cloth(3, 40, (u, v) => { const q = on(R - 10 * u + 1.4 * k, s * (slot - 0.03 * k * Math.sin(v * 40) ** 2), 0.03 + (Math.PI - 0.06) * v); return [q[0], q[1] - F, q[2] + R]; }, u => (k ? [0.36, 0.14, 0.08] : [1, 0.86 - u * 0.4, 0.42 - u * 0.36])))]); m.material.emissive.set(0x3a1204); return m;
}
/** The core has a face of its own, and it is not amused: `face` is turned to whoever comes near (classroomPlay.js). */
export function core() {
    const lump = new THREE.IcosahedronGeometry(25, 5), q = lump.attributes.position, col = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)], n = noise(x * 0.12 + 4, y * 0.12 + z * 0.09 + 7); q.setXYZ(i, x * (0.94 + 0.12 * n), y * (0.94 + 0.12 * n), z * (0.94 + 0.12 * n)); col.set([1, 0.62 + 0.38 * n, 0.2 + 0.6 * n * n], i * 3); } lump.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const g = new THREE.Group(), heart = new THREE.Mesh(lump, new THREE.MeshBasicMaterial({ vertexColors: true })), halo = new THREE.Mesh(new THREE.SphereGeometry(38, 32, 20), new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
    const face = new THREE.Mesh(bake(plainly([...both(s => [p(ball(6.4, 16), 0xfffdf0, s * 9, 4, 21, { sz: 0.5 }), p(ball(3.2, 12), 0x3a120a, s * 8, 3.4, 24, { sz: 0.5 }), p(cushion(15, 4.4, 4, 1.6), 0x6a1e0c, s * 9.4, 11.4, 22.4, { rz: s * 0.42 })]), p(tube([[-9, -11, 21.6], [-3, -7.6, 24.4], [3, -7.6, 24.4], [9, -11, 21.6]], 1.7, 14, 7), 0x6a1e0c)])), new THREE.MeshBasicMaterial({ vertexColors: true }));
    halo.userData.noHit = face.userData.noHit = true; g.add(heart, halo, face); return { group: g, heart, halo, face };
}
