/**
 * The lake's moving pieces. Models only, about the origin with +z ahead; lakePlay.js says what they do.
 *
 *   seaplane()       the toy seaplane and the parts it has lost → { group, lost: [propeller, key, float] }: each of them is hidden
 *                    until it is back; PARTS[i]() is the same thing by itself, about its own middle
 *   raft, landingNet, buoy(i), fishFloat
 *   paperBoat(i)     { body, soaked }: soaked is what is left of it
 *   crayfish()       { group, claws: [left, right], tail }
 *   WOBBLER, wobbler()   the boss, a jointed fishing lure: three pieces one behind the other → { group, pieces: [head, middle, tail], jaw, eyes }
 *                    `joints` are where they hang together, `hooks` where a treble hook belongs, both in the frame of a piece
 *   treble, ring     what is shot off it
 *   bell, reel       on the rod
 *   perch()          { body, fins }: shapes of radius 1 for a shoal
 *   pebble, wad, shotLead   thrown shots (toys.js ownShot)
 * What can be shot is hit by the parts it always had (lakeHulls.js); what is drawn over them is finer, with fewer corners on lower graphics.
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { tube as rod } from '../../world/roomKit.js';
import { model, p } from '../models.js';
import { ball, cushion, lathe as turned } from './atticClutter.js';
import { shiny } from './bathroomShine.js';
import { boatHull, clawHull, crayfishHull, lureHull, ringHull, tailHull, trebleHull } from './lakeHulls.js';
import { lump } from './lakeShore.js';
import { lure, news } from './lakePaint.js';
import { plainly, raw } from './lookKit.js';
import { TAU } from './spaceKit.js';

const WOOD = 0xb88450, PALE = 0xdcb880, OAK = 0x8a6038, RED = 0xc23a2c, CREAM = 0xf0e6cc, WHITE = 0xf4f0e4, BRASS = 0xc89c48, STEEL = 0xaab4ba, DARK = 0x2c3034, YELLOW = 0xe2ae34, ROPE = 0xcab684, MOSS = 0x6f8a44;
const both = fn => [-1, 1].flatMap(fn), ringOf = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * TAU, i)).flat(), lay = { rx: Math.PI / 2 }, side = { rz: Math.PI / 2 }, across = { ry: Math.PI / 2 };
/** As many corners as the graphics level can afford. */
const q = n => Math.max(3, Math.round(n * ({ high: 1, medium: 0.75 }[quality().name] ?? 0.5))), fine = () => quality().detail;
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, q(n)), orb = (r, n = 14) => ball(r, q(n)), torus = (r, t, a = 7, b = 24, arc = TAU) => new THREE.TorusGeometry(r, t, q(a), q(b), arc), lathe = (pts, n = 26) => turned(pts, q(n)), tube = (pts, r, n = 12, s = 7) => rod(pts, r, q(n), q(s));
/** `drawn` is what is seen: parts, or a geometry; `hull` the parts it is hit by, if not the same. */
function smooth(key, drawn, { emissive = 0, shine = 0.3, ...look } = {}, hull = null) {
    const m = model(`lake.${key}`, hull ?? (() => plainly(drawn())), hull && (() => { const g = drawn(); return g.isBufferGeometry ? g : bake(plainly(g)); }));
    m.material = shiny(kitMaterial({ flatShading: false, roughness: 0.45, metalness: 0, side: THREE.DoubleSide, ...look }), shine); m.material.emissive.set(emissive); m.receiveShadow = true; return m;
}
/** More of a model, in a material of its own, that no shot finds. */
const trim = (to, ...o) => { const m = smooth(...o); m.userData.noHit = true; to.add(m); return to; };

// --- Grandpa's seaplane ---
const blade = s => profile([[0, -2.4], [6, -4.4], [20, -5], [28, -2], [29, 1], [24, 4], [8, 3.4], [0, 2]].map(([x, y]) => [x * s, y * s]), 1.6, 0.4);
const propeller = () => [p(blade(1), WOOD, 0, 0, 0, { rx: 0.3 }), p(blade(-1), WOOD, 0, 0, 0, { rx: -0.3 }), p(cyl(4.4, 4.4, 5, 18), BRASS, 0, 0, 0.6, lay), p(orb(4.2, 16), RED, 0, 0, 3.6), ...ringOf(5, a => p(cyl(0.6, 0.6, 1, 6), STEEL, Math.cos(a) * 3, Math.sin(a) * 3, 3.4, lay)), ...both(s => [p(cushion(4, 8.6, 2.2, 0.8), YELLOW, s * 25.5, 0, 0, { rx: s * 0.3 }), p(cushion(1.4, 9, 2.3, 0.6), RED, s * 22, 0, 0, { rx: s * 0.3 })])];
const windKey = () => [p(cyl(2.2, 2.2, 20, 12), BRASS, 0, -8), p(cushion(6, 5, 4, 1.4), BRASS, 0, 3), ...both(s => p(torus(7, 2.4, 9, 24), BRASS, s * 8.6, 9, 0)), p(orb(2.6, 12), BRASS, 0, 10), p(torus(2.4, 0.7, 6, 14), 0x8f6c2c, 0, -3, 0, lay), p(torus(2.4, 0.7, 6, 14), 0x8f6c2c, 0, -14, 0, lay)];
const pontoon = () => [p(new THREE.SphereGeometry(8, q(20), q(14)), RED, 0, 0, 2, { sx: 0.85, sy: 0.72, sz: 4.4 }), p(cushion(9, 2.4, 52, 1.1), CREAM, 0, 4.2, 0), p(cushion(1.6, 7, 10, 0.7), CREAM, 0, 3, -30), ...[-14, 12].map(z => p(cyl(1.5, 1.5, 7, 10), STEEL, 0, 8, z)), ...both(s => p(cushion(0.8, 1.4, 44, 0.3), CREAM, s * 6.5, 0.4, 2)), p(torus(1.8, 0.6, 5, 12), STEEL, 0, 1, 37.6, across)];
export const PARTS = [() => smooth('part.prop', propeller, { roughness: 0.36 }), () => smooth('part.key', windKey, { metalness: 0.4, roughness: 0.3, shine: 0.9 }), () => smooth('part.float', pontoon, { roughness: 0.3 })];
export function seaplane() {
    const group = new THREE.Group(), rib = (y, w, d, z, n) => Array.from({ length: n }, (_, i) => p(cushion(0.9, 4.1, d, 0.3), 0xa83024, (i - (n - 1) / 2) * w / n, y, z));
    const hull = [[0, -42], [2.4, -41], [4.4, -34], [7.2, -20], [9.8, -4], [11.2, 12], [11.4, 28], [10.8, 34]];
    group.add(smooth('seaplane', () => [
        p(lathe(hull, 26), CREAM, 0, 34, 2, lay), ...[[7.5, -18], [9.4, -6], [10.8, 8], [11.6, 24]].map(([r, z]) => p(torus(r, 0.5, 4, 26), 0xd2c4a0, 0, 34, z + 2)), p(lathe([[10.6, 0], [12, 1], [12.4, 8], [11, 12], [9.4, 12], [9, 4], [0, 3]], 26), RED, 0, 34, 31, lay), p(cyl(4.6, 5.4, 6, 14), 0x4a4e52, 0, 34, 38, lay),
        ...ringOf(7, a => [p(cyl(2, 2, 6.6, 9), 0x3a3e42, Math.sin(a) * 6.8, 34 + Math.cos(a) * 6.8, 39, { rz: -a }), ...(fine() ? [-1.6, 0, 1.6].map(k => p(cyl(2.6, 2.6, 0.5, 9), 0x6a7074, Math.sin(a) * (7 + k), 34 + Math.cos(a) * (7 + k), 39, { rz: -a })) : [])]), ...both(s => p(tube([[s * 8, 27, 34], [s * 12, 25, 26], [s * 12, 24, 12]], 1.3, 10, 7), 0x8a6a4a)),
        p(cushion(132, 3.4, 25, 1.5), RED, 0, 47, 8), p(cushion(108, 3, 22, 1.4), RED, 0, 26, 6), ...(fine() ? [...rib(47, 128, 25.4, 8, 15), ...rib(26, 104, 22.4, 6, 13)] : []), ...both(s => [p(cushion(18, 3.9, 25.8, 1.5), CREAM, s * 50, 47, 8), p(cyl(7, 7, 0.5, 22), 0x3f6fae, s * 50, 49.1, 8), p(cyl(4.6, 4.6, 0.6, 20), WHITE, s * 50, 49.2, 8), p(cyl(2.3, 2.3, 0.7, 14), RED, s * 50, 49.3, 8), p(orb(1.5, 8), s < 0 ? 0xe04a3a : 0x4aa860, s * 66.5, 47, 14),
            ...[-4, 15].map(z => p(cushion(2, 20, 3.2, 0.9), WOOD, s * 42, 37, z)), ...[-4, 15].map(z => p(cyl(0.9, 0.9, 12, 7), WOOD, s * 8, 42, z, { rz: s * 0.3 })), ...(fine() ? [1, -1].map(k => p(tube([[s * 13, 36.6 - k * 9, 5], [s * 41, 36.6 + k * 9, 5]], 0.35, 1, 4), STEEL)) : [])]),
        p(cushion(48, 2.6, 16, 1.2), RED, 0, 38, -38), p(cushion(46, 2, 5, 0.9), CREAM, 0, 38, -47), p(profile([[-12, 0], [9, 0], [3, 21], [-9, 23]], 2.6, 0.7).rotateY(-Math.PI / 2), RED, 0, 38, -38), p(cushion(2.9, 7, 7, 1), CREAM, 0, 52, -41), ...both(s => p(cyl(2.4, 2.4, 0.6, 14), YELLOW, s * 1.8, 52, -41, side)),
        p(torus(6.2, 1.1, 6, 20), 0x7a4a2c, 0, 44.6, -4, { ...lay, sx: 0.84, sy: 1.1 }), p(cyl(5.4, 5.4, 1, 16), DARK, 0, 44, -4, { sx: 0.84, sz: 1.1 }), p(cushion(9.4, 6, 0.8, 0.4), 0xbfe0ea, 0, 48.4, 4.4, { rx: -0.45 }), p(tube([[-4.8, 45.6, 3.6], [-4.8, 51, 1.6], [4.8, 51, 1.6], [4.8, 45.6, 3.6]], 0.5, 12, 5), STEEL),
        // The pilot: a bear in a leather cap
        p(orb(4.8, 16), 0xb07a48, 0, 49, -5), p(new THREE.SphereGeometry(5.1, q(16), q(9), 0, TAU, 0, 1.7), 0x6b4526, 0, 49.8, -5.5), ...both(s => [p(orb(1.9, 10), 0xb07a48, s * 4, 53, -5.6, { sz: 0.6 }), p(torus(1.6, 0.6, 5, 14), BRASS, s * 1.9, 50, -0.8), p(cyl(1.4, 1.4, 0.4, 10), 0xcfe8ee, s * 1.9, 50, -0.9, lay), p(orb(1.6, 8), 0xb07a48, s * 4.4, 45.4, -0.6)]), p(orb(1.9, 10), 0xdcb07c, 0, 47.6, -0.9), p(orb(0.8, 8), DARK, 0, 48.3, 0.8), p(tube([[0, 45.6, -8], [-4, 47, -16], [-1, 46.4, -23], [-4, 49, -30]], 1.3, 14, 6), YELLOW), p(tube([[0, 45.4, -8], [3, 45, -15], [1, 47, -22]], 1.1, 10, 6), YELLOW), p(torus(4, 1.3, 6, 16), YELLOW, 0, 45.2, -5, lay),
        ...both(s => [-9, 16].map(z => p(cyl(1.3, 1.3, 19, 8), STEEL, s * 15, 20, z, { rz: s * 0.45 }))), p(cyl(1, 1, 38, 6), STEEL, 0, 12, 16, side), p(cyl(1, 1, 38, 6), STEEL, 0, 12, -9, side), ...both(s => [p(cyl(4.6, 4.6, 0.8, 20), YELLOW, s * 8.4, 35, -14, side), p(cyl(3, 3, 1, 5), RED, s * 8.6, 35, -14, side)]),
    ], { roughness: 0.36 }));
    const right = PARTS[2](); right.position.set(19, 7, 2); group.add(right);
    const lost = [[0, 34, 46], [0, 48, -21], [-19, 7, 2]].map((at, i) => { const m = PARTS[i](); m.position.set(...at); m.visible = false; group.add(m); return m; });
    lost[1].scale.setScalar(0.8);
    return { group, lost };
}
export const raft = () => smooth('raft', () => [...Array.from({ length: 9 }, (_, i) => { const long = 138 + (i % 3) * 7, x = (i - 4) * 14.6; return [p(lump(new THREE.CylinderGeometry(7.6, 7.2, long, q(13), q(9), true), 7, 0.1, i), [OAK, 0x96693f, 0x7a5636][i % 3], x, 0, 0, lay), ...both(s => [p(cyl(7.2, 7.2, 1, 13), 0xcaa06a, x, 0, s * (long / 2 - 1), lay), ...(fine() ? [3, 5.4].map(r => p(torus(r, 0.35, 4, 16), 0x9a7040, x, 0, s * long / 2)) : [])])]; }).flat(), ...[-46, 46].flatMap(z => [p(cyl(4.4, 4, 134, 10), PALE, 0, 9, z, side), ...Array.from({ length: 9 }, (_, i) => both(s => p(torus(8.7, 1, 5, 14), i % 2 ? ROPE : 0xb8a474, (i - 4) * 14.6, 1.6, z + s * 1.7, { sy: 1.25, rx: s * 0.12 }))).flat()]), p(torus(7, 1.8, 7, 18), STEEL, 0, 6, 76, lay), p(tube([[0, 4, 66], [3, 9, 70], [0, 6, 72]], 1.4, 8, 6), ROPE), ...[[-40, 20], [26, -24], [52, 30]].map(([x, z]) => p(orb(6, 9), MOSS, x, 6, z, { sy: 0.4, sz: 1.8 }))], { roughness: 0.85, shine: 0.05 });

// --- What stands and floats about ---
export const landingNet = () => {
    const strings = []; for (let i = 0; i < 16; i++) for (const s of [-1, 1]) strings.push(p(rod(Array.from({ length: 7 }, (_, k) => { const a = (i / 16 + s * k * 0.035) * TAU, r = 46 * Math.cos(k / 6 * 1.45); return [Math.sin(a) * r, -k * 8.6, Math.cos(a) * r]; }), 0.55, q(10), 3), 0xa8d4b8));
    return smooth('net', () => [p(torus(47, 2.4, 9, 46), BRASS, 0, 0, 0, lay), ...ringOf(16, a => p(torus(3.2, 0.7, 4, 10), 0xe8e0c8, Math.sin(a) * 47, 0, Math.cos(a) * 47, { ry: a + Math.PI / 2 })), p(tube([[0, 0, -47], [0, 30, -74], [0, 146, -92]], 3, 20, 9), WOOD), p(cyl(4.6, 4.6, 34, 12), 0x4a3226, 0, 140, -91, { rx: -0.14 }), ...[126, 134, 142, 150].map(y => p(torus(4.7, 0.6, 4, 12), 0x8a6a4a, 0, y, -89.6 - (y - 126) * 0.12, lay)), ...both(s => p(tube([[s * 20, 0, -42], [s * 8, 6, -54], [0, 20, -66]], 1.8, 10, 7), BRASS)), ...strings], { roughness: 0.5 });
};
export const buoy = i => smooth(`buoy${i % 2}`, () => { const [a, b] = i % 2 ? [YELLOW, RED] : [RED, YELLOW]; return [p(lathe([[0, -20], [20, -17], [25, -4], [23, 7], [12, 22], [6, 40], [0, 41]], 28), a), p(lathe([[24.6, -5], [25.6, -3], [24.6, 5], [23.4, 6]], 28), WHITE), p(lathe([[0, -20.4], [20.4, -17.4], [24.6, -8]], 28), 0x6a7a44), p(lathe([[10.4, 25], [9, 32]], 20), WHITE), p(torus(6.4, 1.2, 6, 18), STEEL, 0, 40, 0, lay), p(cyl(1.4, 1.4, 34, 8), STEEL, 0, 56), p(new THREE.PlaneGeometry(26, 17, q(6), 1).translate(13, 0, 0), b, 1, 64, 0), p(orb(2.2, 8), b, 0, 74), p(torus(5, 1.6, 7, 16), STEEL, 0, -23), ...ringOf(6, t => p(orb(1.4, 6), STEEL, Math.cos(t) * 24.4, 7, Math.sin(t) * 24.4))].map(o => { if (o.geo.type === 'PlaneGeometry') { const P = o.geo.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k); P.setY(k, P.getY(k) * (1 - x / 29)); P.setZ(k, Math.sin(x * 0.26) * 2.2); } o.geo.computeVertexNormals(); } return o; }); }, { roughness: 0.3 });
export const fishFloat = () => smooth('float', () => [p(orb(9, 20), RED, 0, 3, 0, { sy: 1.15 }), p(cyl(9.1, 9, 1.8, 20), WHITE, 0, 1.6), p(lathe([[0, -9], [5, -7], [8.6, 0]], 20), WHITE), p(cyl(1, 1, 34, 8), YELLOW, 0, 20), ...[24, 30].map(y => p(cyl(1.3, 1.3, 2.6, 8), RED, 0, y)), p(orb(1.9, 8), RED, 0, 37), p(cyl(0.9, 0.9, 16, 8), DARK, 0, -13)], { roughness: 0.22 });

// --- The paper fleet ---
/** Triangles [x, y, z, u, v] of folded paper. */
function folded(list) {
    const pos = [], uv = []; for (const t of list) for (const [x, y, z, u, v] of t) { pos.push(x, y, z); uv.push(u, v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(pos.map((_, i) => (pos[i - i % 3 + 1] < 2 ? 0.78 : 1)), 3)); g.computeVertexNormals(); return g;
}
const sheets = [];
export function paperBoat(i) {
    const k = i % 3, fan = (...pts) => pts.slice(2).map((c, n) => [pts[0], pts[n + 1], c]), map = sheets[k] ??= news(k), look = { roughness: 0.95, map, shine: 0 };
    const body = smooth(`paper${k}`, () => folded(both(s => [
        ...fan([0, -4, 14, 0.5, 0.05], [0, -4, -14, 0.1, 0.05], [s * 13, 14, -19, 0.02, 0.5], [s * 15.4, 15, 0, 0.3, 0.55], [s * 13, 14, 19, 0.6, 0.5]), ...fan([s * 15.4, 15, 0, 0.3, 0.55], [s * 13, 14, 19, 0.6, 0.5], [s * 11.6, 9, 17, 0.6, 0.62], [s * 13.4, 9, 0, 0.3, 0.66], [s * 11.6, 9, -17, 0.02, 0.62], [s * 13, 14, -19, 0.02, 0.5]), // the sides, their rim folded in
        ...fan([0, -4, s * 14, 0.9, 0.1], [14, 14.6, s * 19, 0.6, 0.4], [0, 24, s * 47, 0.95, 0.9]), ...fan([0, -4, s * 14, 0.9, 0.1], [-14, 14.6, s * 19, 0.6, 0.4], [0, 24, s * 47, 0.95, 0.9]), ...fan([0, 1, s * 15, 0.9, 0.2], [10, 13, s * 21, 0.7, 0.4], [0, 23, s * 46, 0.95, 0.85]), ...fan([0, 1, s * 15, 0.9, 0.2], [-10, 13, s * 21, 0.7, 0.4], [0, 23, s * 46, 0.95, 0.85]), // bow and stern, and their inner faces
        ...fan([s * 2.6, 0, 19, 0.98, 0.4], [s * 2.6, 0, -19, 0.02, 0.4], [s * 0.4, 39, 0, 0.5, 1]), // the peak
        ...fan([s * 3, 1, 12, 0.7, 0.5], [s * 3.4, 14, 11, 0.7, 0.7], [s * 1.6, 27, 4, 0.55, 0.9], [s * 2.2, 12, 1, 0.52, 0.68]),
    ])), look, boatHull);
    trim(body, `paper${k}.flag`, () => { const c = [0xc2443a, 0x3a70a8, 0x4a8a5c][k]; return [p(cyl(0.5, 0.5, 17, 5), 0xd8b47c, 0, 44), p(new THREE.PlaneGeometry(12, 8).translate(6, 0, 0), c, 0.4, 48, 0, { ry: 1.3 }), ...both(s => p(cushion(0.8, 2.2, 38, 0.3), c, s * 14.8, 14.4, 0, { rz: -s * 0.66 }))]; }, { roughness: 0.9, shine: 0 });
    const soaked = smooth('paper.wet', () => [p(lump(new THREE.IcosahedronGeometry(17, fine() ? 2 : 1), 6, 0.34), 0xa8a698, 0, 0, 0, { sy: 0.22, sz: 1.5 }), p(cushion(20, 1.4, 24, 0.6), 0xbcb9aa, 4, 3, -3, { ry: 0.6, rz: 0.12 }), ...[-4, 0, 4].map(x => p(cushion(10, 0.6, 0.8, 0.2), 0x74726c, 4, 4.2, x, { ry: 0.6, rz: 0.12 }))], { roughness: 0.5 });
    return { body, soaked };
}

// --- Crayfish ---
export function crayfish() {
    const group = new THREE.Group(), SHELL = 0x9c3f2a, BACK = 0x7c3024, LIMB = 0xc0603c, TIP = 0xe2a070, look = { roughness: 0.34, shine: 0.5 };
    group.add(smooth('crayfish', () => [
        p(new THREE.SphereGeometry(11, q(22), q(14)), SHELL, 0, 11, 2, { sx: 0.95, sy: 0.78, sz: 1.7 }), p(new THREE.SphereGeometry(10.2, q(16), q(8), 0, TAU, 0, 1.1), BACK, 0, 12, 1, { sx: 0.84, sy: 0.82, sz: 1.72 }), p(torus(9.6, 0.7, 5, 20, Math.PI), LIMB, 0, 10.4, 4, { sy: 0.94, rx: -0.3 }), p(new THREE.ConeGeometry(3.6, 15, q(8)), BACK, 0, 15, 22, { rx: 1.45, sz: 0.5 }), ...both(s => [p(new THREE.ConeGeometry(1, 5, 5), TIP, s * 3, 15.4, 24, { rx: 1.2, ry: s * 0.5 }), p(cushion(6, 5, 10, 2.4), SHELL, s * 3, 9.5, 19),
            p(cyl(1, 1.3, 7, 8), LIMB, s * 4.2, 18, 20, { rz: -s * 0.4 }), p(orb(2.8, 14), 0x16161a, s * 5.6, 22, 21), p(orb(0.8, 8), WHITE, s * 5, 23.4, 23.2), p(tube([[s * 2, 14, 25], [s * 12, 26, 44], [s * 24, 22, 62], [s * 34, 12, 76]], 0.55, 18, 4), LIMB), p(tube([[s * 3, 12, 26], [s * 6, 17, 36], [s * 12, 14, 42]], 0.5, 10, 4), TIP), p(tube([[s * 2, 7, 22], [s * 4, 3, 27], [s * 1.4, 4, 30]], 1, 8, 5), LIMB),
            ...[-9, -1, 7].map((z, k) => { const e = (k - 1) * 6, knee = [s * 20, 15, z + e], foot = [s * 28, 0, z + e * 1.8]; return [p(tube([[s * 8, 9, z], [s * 14, 14, z + e * 0.5], knee], 1.6, 8, 6), LIMB), p(tube([knee, [s * 25, 8, z + e * 1.5], foot], 1.1, 8, 6), TIP), p(orb(1.9, 8), SHELL, ...knee)]; }).flat()]),
        ...ringOf(9, (a, i) => p(orb(0.9, 6), TIP, Math.sin(i * 2.4) * (3 + i * 0.4), 19 - i * 0.12, -6 + i * 2)),
    ], look, crayfishHull));
    const tail = smooth('crayfish.tail', () => [...[0, 1, 2, 3, 4].flatMap(k => [p(new THREE.SphereGeometry(9.6 - k * 1.1, q(18), q(10)), k % 2 ? 0x8c3626 : SHELL, 0, 0, -4 - k * 5.2, { sy: 0.68, sz: 0.56 }), p(torus(9 - k * 1.1, 0.7, 5, 16, Math.PI), TIP, 0, 0, -6.6 - k * 5.2, { sy: 0.7 }), ...both(s => p(new THREE.ConeGeometry(1.6, 6, 5), LIMB, s * (8.6 - k), -4, -5 - k * 5.2, { rx: Math.PI, rz: s * 0.3 }))]), ...[-2, -1, 0, 1, 2].flatMap(k => [p(orb(5.4, 12), k ? LIMB : SHELL, k * 4.9, -1, -32 - (2 - Math.abs(k)) * 2, { sx: 0.66, sy: 0.16, sz: 1.4, ry: -k * 0.35 }), p(orb(4, 8), TIP, k * 6.4, -1.2, -37 - (2 - Math.abs(k)) * 2, { sx: 0.7, sy: 0.12, sz: 0.5, ry: -k * 0.35 })])], look, tailHull);
    tail.position.set(0, 11, -13); group.add(tail);
    const claws = [-1, 1].map(s => { const c = smooth(`crayfish.claw${s}`, () => [p(tube([[0, 0, 0], [s * 8, 1, 9], [s * 5, 1, 19]], 2.3, 12, 8), LIMB), p(orb(3, 10), SHELL, s * 7.4, 1, 9.6), p(new THREE.SphereGeometry(6.4, q(18), q(12)), SHELL, s * 4, 1, 26, { sx: 0.9, sy: 0.62, sz: 1.35 }), p(tube([[s * 7, 1, 30], [s * 9.6, 1, 39], [s * 4, 1, 47]], 2.3, 10, 8), SHELL), p(new THREE.ConeGeometry(2.2, 6, q(8)), TIP, s * 3, 1, 48, { rx: Math.PI / 2, ry: -s * 0.7, order: 'YXZ' }), p(tube([[s * 1, 1, 31], [-s * 1, 1, 38], [s * 2, 1, 44]], 1.7, 10, 8), TIP), ...[0, 1, 2].flatMap(k => [p(orb(1.1, 6), TIP, s * (6.8 - k * 0.4), 1, 33 + k * 4), p(orb(0.9, 6), BACK, s * (4 + k * 1.6 - 2), 4.9 - k * 0.3, 24 + k * 2.6)])], look, () => clawHull(s)); c.position.set(s * 9, 11, 15); group.add(c); return c; });
    return { group, claws, tail };
}

// --- The Wobbler ---
export const WOBBLER = Object.freeze({
    /** Its length from nose to tail, how thick it is, where the pieces' own middles are along it. */
    length: 292, r: 34, at: [84, 0, -84], hooks: [[0, -40, 10], [0, -39, 0], [0, -34, -6]], joints: [[0, 0, -44], [0, 0, -43]], line: [0, 16, 58], mouth: [0, -4, 52],
});
/** A piece of the body, from z0 to z1 and `dz` from the middle of the whole: shape(t) → [half width, half height, middle] with t = 0 … 1 along it. */
function bodywork(z0, z1, dz, shape) {
    const around = q(30), along = q(18), pos = [], uv = [], index = [];
    for (let j = 0; j <= along; j++) { const t = (1 - Math.cos(j / along * Math.PI)) / 2, [w, h, y] = shape(t), z = z0 + (z1 - z0) * t; for (let i = 0; i <= around; i++) { const a = i / around * TAU; pos.push(Math.sin(a) * w, y + Math.cos(a) * h, z); uv.push(Math.min(a, TAU - a) / Math.PI, (z + dz + 150) / 300); } }
    for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); for (const [name, d, k] of [['position', pos, 3], ['uv', uv, 2], ['color', pos.map(() => 1), 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(d, k)); g.setIndex(index); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= along; j++) { const a = j * (around + 1), b = a + around; const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; for (const k of [a, b]) N.setXYZ(k, x / l, y / l, z / l); } return g;
}
const swell = (t, blunt, sharp) => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** blunt), 1 / sharp);
let skin = null;
export function wobbler() {
    const group = new THREE.Group(), paint = { roughness: 0.14, map: skin ??= lure(), shine: 0.75 }, kit = { roughness: 0.3, metalness: 0.2, shine: 0.8 }, eyelet = (y, z) => p(torus(5, 1.5, 7, 16), STEEL, 0, y, z, across), joint = (z, t = {}) => [p(torus(8, 2, 7, 18), STEEL, 0, 0, z, t), p(cyl(9, 9, 1.6, 18), 0x8d989e, 0, 0, z + (z > 0 ? -5 : 5), lay)];
    const head = smooth('wobbler.head', () => bodywork(-60, 64, 84, t => { const k = swell(t, 2.6, 2.2); return [30 * k, 34 * k * (t > 0.8 ? 1 - (t - 0.8) * 0.5 : 1), t > 0.7 ? -6 * (t - 0.7) : 0]; }), paint, lureHull.head);
    trim(head, 'wobbler.face', () => [...both(s => [p(cyl(12.6, 13, 5, 26), 0xe8c86a, s * 26, 9, 22, side), p(cyl(11, 11, 5.6, 26), CREAM, s * 26.4, 9, 22, side), p(cyl(7.6, 7.6, 6.2, 22), 0x15171a, s * 26.8, 8.6, 23, side), p(cyl(2.2, 2.2, 6.8, 10), WHITE, s * 27, 12, 26, side), p(cushion(6, 4, 25, 1.8), 0x1c3a28, s * 27, 21, 23, { rx: s * 0 - 0.26, rz: -s * 0.5 }), p(tube([[s * 4, -7, 62], [s * 15, -12, 54], [s * 22, -11, 42]], 1.5, 10, 6), 0x5a1810), p(profile([[0, 0], [26, 5], [34, -3], [22, -12], [4, -8]], 1.4, 0.3), 0xc24a2c, s * 27, -8, -4, { ry: Math.PI / 2 + s * 0.5 })]), p(torus(6, 1.6, 7, 18), STEEL, 0, 16, 62, across), eyelet(-36, 10), ...joint(-58), p(tube([[0, 31, 34], [0, 40, 24], [0, 40, 6], [0, 32, -10]], 2, 12, 6), 0xb8382a), ...Array.from({ length: 3 }, (_, i) => p(torus(2.6, 0.9, 5, 10, 4.6), 0x6a6e70, -18 + i * 17, 24 - Math.abs(i - 1) * 6, -18 + i * 4, { ry: i, rx: 0.5 }))], kit); // (two hooks that others lost in it, and one more)
    const jaw = smooth('wobbler.jaw', () => [p(profile([[-12, 0], [12, 0], [20, 34], [12, 48], [-12, 48], [-20, 34]], 2.4, 0.8).rotateX(Math.PI / 2), 0xbfdfe4, 0, 0, 0), ...both(s => [p(tube([[s * 12, 1, 2], [s * 19.4, 1, 33], [s * 12, 1, 47]], 1.1, 10, 5), 0xe8f6f8), ...[0, 1, 2, 3].map(k => p(new THREE.ConeGeometry(2.3, 8 - k, q(8)), WHITE, s * (10 - k * 2.2), 5, 5 + k * 7.6))]), p(cyl(1.8, 1.8, 26, 8), STEEL, 0, 0, 1, side), ...both(s => p(orb(2.6, 8), BRASS, s * 12.6, 0, 1))], { roughness: 0.08, shine: 0.9 }, lureHull.jaw); jaw.position.set(0, -12, 44);
    const throat = smooth('wobbler.throat', () => [p(orb(13, 20), 0xf05a30, 0, 0, 0, { sz: 0.7 }), p(torus(9, 1.6, 6, 20), 0xc03a20, 0, 0, 5), p(orb(7, 16), 0xffd070, 0, 0, 6)], { emissive: 0xa02c08 }, lureHull.throat); throat.position.set(0, -6, 48);
    const middle = smooth('wobbler.middle', () => bodywork(-41, 41, 0, t => { const k = swell(t, 4, 2.4); return [28 * k, 32 * k, 0]; }), paint, lureHull.middle);
    const fin = (pts, c, at, n) => [p(profile(pts, 2, 0.6).rotateY(-Math.PI / 2), c, ...at), ...Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = pts[0][0] + (pts[1][0] - pts[0][0]) * t; return p(tube([[0, at[1], x], [0, at[1] + 19 - Math.abs(t - 0.3) * 9, x - 5]], 1.5, 3, 5), 0x8c241a); })];
    trim(middle, 'wobbler.middle.kit', () => [eyelet(-34, 0), ...fin([[-22, 0], [20, 0], [-6, 22], [-20, 18]], 0xb8382a, [0, 28, 0], 6), ...joint(-42), ...joint(42, side), ...both(s => p(profile([[0, 2], [-22, 8], [-27, -3], [-14, -10], [0, -5]], 1.4, 0.3).rotateY(s * Math.PI / 2 * -1), 0xc24a2c, s * 27, -12, 6, { ry: s * 0.2 }))], kit);
    const tail = smooth('wobbler.tail', () => bodywork(-45, 44, -84, t => { const k = swell(t, 2.6, 2.1), thin = 0.72 + 0.28 * Math.min(1, t * 2); return [22 * k * thin, 27 * k * thin, 0]; }), paint, lureHull.tail);
    trim(tail, 'wobbler.tail.kit', () => [...joint(43, side), eyelet(-29, -6), p(lathe([[5, 0], [7, 2], [6, 9], [4, 10]], 16), BRASS, 0, 0, -48, lay), ...Array.from({ length: fine() ? 17 : 9 }, (_, i) => { const a = i * 2.4, r = 8 + (i * 5) % 9; return p(tube([[Math.sin(a) * 3, Math.cos(a) * 3, -40], [Math.sin(a) * r, Math.cos(a) * r, -60], [Math.sin(a) * (r - 1), Math.cos(a) * (r + 1), -72], [Math.sin(a) * (r - 5), Math.cos(a) * (r - 3), -86]], 1.6, 8, 5), [RED, WHITE, 0xe8b03a][i % 3]); })], { ...kit, metalness: 0 });
    const pieces = [head, middle, tail]; head.add(throat, jaw); pieces.forEach((m, i) => { m.position.z = WOBBLER.at[i]; group.add(m); }); throat.visible = false;
    return { group, pieces, jaw, throat };
}
export const treble = () => smooth('treble', () => [p(cyl(1.7, 1.7, 26, 9), STEEL, 0, -13), p(torus(4, 1.4, 7, 16), STEEL, 0, 3), ...Array.from({ length: 5 }, (_, i) => p(torus(2.3, 0.7, 4, 10), [RED, YELLOW][i % 2], 0, -2 - i * 1.9, 0, lay)), ...ringOf(3, a => { const S = Math.sin(a), C = Math.cos(a); return [p(tube([[0, -24, 0], [S * 6, -36, C * 6], [S * 15, -36, C * 15], [S * 19, -26, C * 19], [S * 18, -17, C * 18]], 1.9, 16, 7), STEEL), p(new THREE.ConeGeometry(2, 8, q(9)), WHITE, S * 18, -12, C * 18), p(new THREE.ConeGeometry(1.3, 5, q(7)), STEEL, S * 15.4, -21, C * 15.4, { rx: Math.PI })]; }), ...ringOf(7, (a, i) => p(tube([[Math.sin(a) * 2, -11, Math.cos(a) * 2], [Math.sin(a) * 6, -17, Math.cos(a) * 6], [Math.sin(a) * 6, -24, Math.cos(a) * 6]], 0.8, 5, 4), i % 2 ? RED : WHITE))], { metalness: 0.5, roughness: 0.25, emissive: 0x141a1e, shine: 1 }, trebleHull);
export const ring = () => smooth('ring', () => [p(torus(13, 3.6, 10, 28), BRASS), p(torus(13, 3.6, 10, 28), STEEL, 0, 0, 0, across), p(cyl(4, 4, 26, 12), BRASS, 0, 0, 0, lay), ...both(s => [p(cyl(6, 6, 2.4, 6), 0xa07c34, 0, 0, s * 12, lay), p(orb(2.4, 10), 0xe8dcc0, 0, 0, s * 14)]), ...ringOf(8, a => p(torus(3.7, 0.5, 4, 10), 0x8f6c2c, Math.cos(a) * 13, Math.sin(a) * 13, 0, { rz: a, rx: Math.PI / 2, order: 'ZXY' }))], { metalness: 0.4, roughness: 0.25, emissive: 0x2a1c06, shine: 1 }, ringHull);

// --- On the jetty: the rod's bell and the crank of its reel ---
export const bell = () => smooth('bell', () => [p(lathe([[0, 0], [7, -1], [10, -8], [12, -20], [17, -26], [16, -27], [10, -20], [8, -8], [0, -3]], 26), BRASS), ...[[10.4, -9], [12.2, -19]].map(([r, y]) => p(torus(r, 0.7, 5, 24), 0x9a7430, 0, y, 0, lay)), p(orb(3.6, 12), DARK, 0, -25), p(torus(4, 1.2, 7, 16), BRASS, 0, 4), p(cyl(0.7, 0.7, 20, 6), DARK, 0, -14), ...both(s => p(tube([[0, 7, 0], [s * 7, 10, 0], [s * 6, 3, 0], [0, 6, 0]], 1, 10, 5), RED)), ...both(s => p(tube([[0, 6, 0], [s * 4, -2, 2], [s * 6, -9, 9]], 1, 6, 5), RED))], { metalness: 0.45, roughness: 0.2, emissive: 0x3a2406, shine: 1 });
export const reel = () => smooth('reel', () => [p(cyl(15, 15, 20, 26), 0xd8d2bc, 0, 0, 0, side), ...Array.from({ length: fine() ? 9 : 0 }, (_, i) => p(torus(15, 0.9, 4, 26), i % 2 ? 0xeae6d6 : 0xc4bea8, -8 + i * 2, 0, 0, across)), ...both(s => [p(lathe([[0, 0], [20, 0], [21.4, 1.4], [20, 3], [0, 3.4]], 30), 0x8f9aa0, s * 10, 0, 0, { rz: -s * Math.PI / 2 }), ...ringOf(6, a => p(cyl(3.4, 3.4, 1, 12), DARK, s * 13.6, Math.cos(a) * 12.6, Math.sin(a) * 12.6, side)), p(cyl(4, 4, 3, 14), BRASS, s * 14, 0, 0, side)]), p(cushion(3.4, 38, 6, 1.4), BRASS, 16.4, 0), ...both(s => p(lathe([[0, 0], [3, 0], [4.4, 5], [3.4, 11], [0, 12.4]], 14), RED, 18, s * 17, 0, { rz: -Math.PI / 2 }))], { metalness: 0.3, roughness: 0.3, shine: 0.9 });

// --- A shoal of perch: the colour of each fish is given by the shoal ---
export function perch() {
    const a = q(10), b = q(9), g = new THREE.SphereGeometry(1, a, b).rotateX(Math.PI / 2), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const z = P.getZ(i), y = P.getY(i), k = z < 0 ? 1 - 0.45 * z * z : 1; P.setX(i, P.getX(i) * k); P.setY(i, y * k * (z > 0.4 ? 1 - (z - 0.4) * 0.3 : 1)); const v = Math.sin(z * 15) > 0.2 && y > -0.3 && Math.abs(z) < 0.75 ? 0.5 : y < -0.35 ? 1.45 : y > 0.55 ? 0.66 : 1; C.push(v, v, v * (y < -0.35 ? 0.9 : 0.94)); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const fin = pts => p(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))).rotateY(-Math.PI / 2), 0xffffff), body = bake([p(g, null), p(new THREE.SphereGeometry(1, 6, 5).scale(0.18, 0.15, 0.075), 0x101010, 0.62, 0.22, 0.66), p(new THREE.SphereGeometry(1, 6, 5).scale(0.18, 0.15, 0.075), 0x101010, -0.62, 0.22, 0.66), fin([[0.3, 0.8], [0.05, 1.5], [-0.35, 1.2], [-0.5, 0.75]]), fin([[-0.1, -0.85], [-0.3, -1.3], [-0.5, -0.75]])]);
    const fins = bake([fin([[1, 0], [-0.9, 1], [-0.45, 0], [-0.9, -1]])]); for (const o of [body, fins]) o.userData = {}; return { body, fins };
}

// --- Shots ---
export const pebble = () => smooth('pebble', () => [p(lump(new THREE.IcosahedronGeometry(1, 1), 0.7, 0.3), raw(0x9aa098), 0, 0, 0, { sx: 1.05, sy: 0.8 })], { roughness: 0.5 });
export const wad = () => smooth('wad', () => [p(lump(new THREE.IcosahedronGeometry(1.1, fine() ? 2 : 1), 0.34, 0.5), 0xe9e4d4), p(new THREE.IcosahedronGeometry(0.62, 0), 0xc8c2b0, 0.35, 0.3, 0.2), p(new THREE.IcosahedronGeometry(0.56, 0), 0xfaf6ea, -0.4, -0.3, 0.3)], { roughness: 1, shine: 0 });
export const shotLead = () => smooth('lead', () => [p(orb(1, 14), 0x8b949c), p(torus(1, 0.1, 5, 16), 0x4a5058, 0, 0, 0, across)], { metalness: 0.5, roughness: 0.3, shine: 1 });
