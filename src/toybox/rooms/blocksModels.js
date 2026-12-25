/**
 * What moves in the block corner. Models only, origins on the ground with +z ahead unless said otherwise; blocksPlay.js, blocksScraper.js and
 * player/vehicles/wrecker.js say what they do.
 *
 *   wrecker       Burzymir the wrecking crane: { root, house, tracks: [{ run(d) }], beacon, nose, ball, rope, line }. `house` turns with the boom, whose tip
 *                 is TIP.up high and TIP.out ahead; the ball (its middle), the rope and the line that pulls it back are the vehicle's to hang into the scene
 *   blockOf(kind) one of KIND → { geometry, material }: a building block S wide, its middle the origin, in white and grey: each one gets its colour by instance
 *   head          the Scraper's: { root, eyes, lids, brows, jaw, arms: [{ root, hand }], lamp }, 72 wide, 48 high, its origin the middle of its underside
 *   brick         a block, thrown · flag  { root, cross } a condemned house has one · plank  one of the bridge
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { S } from '../../sim/blocks.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xaeb8c2, IRON = 0x6b737c, RED = 0xd8402f, DEEP = 0xa82c22, CREAM = 0xfff3dc, GLASS = 0xa6dbe6, YELLOW = 0xf6c12a, WHITE = 0xffffff, COAL = 0x1c1c20, OAK = 0xc99a62;
export const TIP = Object.freeze({ out: 112, up: 198 }), FOOT = Object.freeze({ up: 42, ahead: 12 });
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`blocks.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.5, metalness: 0.08, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);
const rod = (a, b, r, color) => p(tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, 2, 7), color);

// --- Burzymir -------------------------------------------------------------------------------------------------------------------
const LINKS = 30, WHEEL = 9, HALF = 29, LAP = 4 * HALF + TAU * WHEEL;
function track(parent, x) {
    const one = smooth('link', () => [p(cushion(17, 3.4, 5.2, 1), RUBBER), p(cushion(17.4, 1.6, 2, 0.5), IRON, 0, 1.8, 0)], { roughness: 0.8 }), links = new THREE.InstancedMesh(one.geometry, one.material, LINKS), m = new THREE.Matrix4(); links.castShadow = links.userData.noHit = true; hung(parent, links, x, 12, 0);
    hung(parent, smooth('bogie', () => [p(cushion(11, 9, 56, 3), DARK), ...[-HALF, HALF].map(z => p(cyl(WHEEL - 1.4, WHEEL - 1.4, 13, 20), STEEL, 0, 0, z, { rz: Math.PI / 2 })), ...[-17, -6, 6, 17].map(z => p(cyl(4.6, 4.6, 13.4, 14), IRON, 0, -4.4, z, { rz: Math.PI / 2 }))]), x, 12, 0); let d = 0;
    const me = { run(by) { d += by; for (let i = 0; i < LINKS; i++) { let s = (((i / LINKS) * LAP + d) % LAP + LAP) % LAP, y, z, a; const back = s >= LAP / 2; if (back) s -= LAP / 2; if (s < 2 * HALF) { a = 0; y = WHEEL; z = s - HALF; } else { a = (s - 2 * HALF) / WHEEL; y = Math.cos(a) * WHEEL; z = HALF + Math.sin(a) * WHEEL; } links.setMatrixAt(i, m.makeRotationX(back ? a + Math.PI : a).setPosition(0, back ? -y : y, back ? -z : z)); } links.instanceMatrix.needsUpdate = true; } }; me.run(0); return me;
}
function lattice() {
    const long = Math.hypot(TIP.out - FOOT.ahead, TIP.up - FOOT.up), parts = [], wide = z => 8.5 * (1 - z / long) + 3, at = (sx, sy, z) => [sx * wide(z), sy * wide(z) * 0.8, z], n = 11;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i < 4; i++) parts.push(rod(at(sx, sy, i / 4 * long), at(sx, sy, (i + 1) / 4 * long), 1.6, i % 2 ? CREAM : RED));
    for (let i = 0; i < n; i++) { const a = i / n * long, b = (i + 1) / n * long, s = i % 2 ? 1 : -1; for (const k of [-1, 1]) parts.push(rod(at(k, s, a), at(k, -s, b), 0.9, STEEL), rod(at(s, k, a), at(-s, k, b), 0.9, STEEL)); }
    parts.push(p(cushion(12, 10, 13, 2.4), DEEP, 0, 0, long - 1), p(cyl(6, 6, 3.4, 20), STEEL, 0, 1, long + 3, { rz: Math.PI / 2 }), p(ball(2.6, 10), YELLOW, 0, 8, long)); return parts;
}
export function wrecker() {
    const root = new THREE.Group(), house = group(root), tracks = [track(root, -18), track(root, 18)];
    root.add(smooth('base', () => [p(cushion(30, 9, 44, 3), DARK, 0, 17, 0), p(cyl(17, 18, 5, 32), STEEL, 0, 24, 0)], { metalness: 0.2 }));
    const stripes = (w, h, x, y, z, ry = 0) => Array.from({ length: 6 }, (_, i) => p(cushion(w / 6 + 0.1, h, 1.6, 0.3), i % 2 ? COAL : YELLOW, x + (ry ? 0 : (i - 2.5) * w / 6), y, z + (ry ? (i - 2.5) * w / 6 : 0), { ry }));
    house.add(smooth('house', () => [
        p(cushion(42, 7, 58, 3), DEEP, 0, 30, -6), p(cushion(20, 24, 36, 5, 0.8), RED, -10, 45, -12), p(cushion(41, 20, 13, 4), IRON, 0, 43, -35), ...stripes(40, 6, 0, 42, -42), ...[-10, -4, 2, 8].map(z => p(cushion(1.4, 11, 3, 0.6), DARK, -20.4, 45, z - 14)), p(cyl(2.6, 2.6, 18, 12), STEEL, -14, 64, -24), p(cyl(3.6, 2.6, 4, 12), DARK, -14, 73, -24),
        p(cushion(18, 30, 25, 4), GLASS, 11.6, 50, 7), p(cushion(21, 5, 29, 2.4, 1), CREAM, 11.6, 67, 6.4), p(cushion(20.4, 14, 27, 3.6), RED, 11.6, 39, 7), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cushion(2.4, 30, 2.4, 0.9), RED, 11.6 + a * 9, 52, 7 + b * 12))), p(cushion(8, 14, 7, 3), 0x3a2f3a, 11.6, 47, 0), p(ball(4.2, 14), YELLOW, 11.6, 58, 4, { sy: 0.7 }), p(cyl(5.4, 5.4, 0.8, 18), YELLOW, 11.6, 56.6, 5), // a hard hat on the seat
        ...[-1, 1].map(s => p(cyl(3, 3, 2, 16), 0xfff6d2, 11.6 + s * 5.6, 35, 20.8, { rx: Math.PI / 2 })), p(cushion(9, 9, 1, 0.5), WHITE, 21.9, 39, 7, { ry: Math.PI / 2 }), p(ball(3, 14), COAL, 22, 38.4, 7, { sx: 0.4 }), p(cushion(0.8, 5, 0.8, 0.2), COAL, 22.3, 42, 7),
        rod([-6, 34, -18], [0, 112, -26], 2.2, RED), rod([6, 34, -18], [0, 112, -26], 2.2, RED), p(cyl(3.6, 3.6, 9, 14), STEEL, 0, 112, -26, { rz: Math.PI / 2 }), ...[-1, 1].flatMap(s => [rod([s * 3, 112, -26], [s * 2, TIP.up + 3, TIP.out - 6], 0.6, DARK), rod([s * 3, 112, -26], [s * 14, 52, -38], 0.8, DARK)]), p(cyl(7, 7, 15, 18), IRON, -1, 42, 8, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(9.4, 9.4, 1.6, 22), DEEP, -1 + s * 8, 42, 8, { rz: Math.PI / 2 })),
    ], { metalness: 0.12, roughness: 0.42 }));
    const boom = hung(house, smooth('boom', lattice, { metalness: 0.12, roughness: 0.45 }), 0, FOOT.up, FOOT.ahead); boom.rotation.x = -Math.atan2(TIP.up - FOOT.up, TIP.out - FOOT.ahead);
    const beacon = hung(house, smooth('beacon', () => [p(cyl(2.4, 2.6, 4.4, 14), 0xffb020), p(ball(2.4, 12), 0xffb020, 0, 2.2, 0, { sy: 0.6 })], { emissive: 0xff8a10, roughness: 0.3 }), 11.6, 71, 2); beacon.castShadow = false; const nose = group(house, 0, 44, 22);
    const iron = new THREE.Group(); iron.add(smooth('ball', () => [p(ball(17, 32), 0x4a5058), p(new THREE.TorusGeometry(16.6, 1.5, 8, 40), 0x383d44, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(5, 7, 5, 18), 0x383d44, 0, 17, 0), p(new THREE.TorusGeometry(4, 1.3, 8, 18), STEEL, 0, 22, 0), ...[[0.7, 0.2, 9], [2.4, -0.4, 7], [4, 0.3, 8], [5.4, -0.2, 6]].map(([a, h, r]) => { const c = Math.sqrt(1 - h * h); return p(ball(r, 12), 0x5c636c, Math.sin(a) * c * (17.4 - r), h * 17, Math.cos(a) * c * (17.4 - r)); })], { metalness: 0.45, roughness: 0.32 }));
    const strand = () => smooth('rope', () => [p(cyl(0.9, 0.9, 1, 7), 0x33363c, 0, 0.5, 0)]);
    return { root, house, tracks, beacon, nose, ball: iron, rope: strand(), line: strand() };
}

// --- Building blocks ---------------------------------------------------------------------------------------------------------------
const FACES = [[0, 0, 1, 0, 0], [0, 0, -1, Math.PI, 0], [1, 0, 0, Math.PI / 2, 0], [-1, 0, 0, -Math.PI / 2, 0]], HALF_ = S / 2, SHADE = 0xdcdcdc, PANE = 0x5d86a0, CROSS = 0xf4f4f0;
const on = (list, f) => list.flatMap(([x, y, z, ry, rx]) => f(x * HALF_, y * HALF_, z * HALF_, { ry, rx, order: 'YXZ' }));
/** A cube with round edges and flat faces (a small cushion() is all pillow), and a flat piece on it: there are hundreds, so few triangles. */
const die = (r, s = S - 0.5) => cushion(2 * s, 2 * s, 2 * s, 2 * r).scale(0.5, 0.5, 0.5), slab = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const body = () => p(die(1.7), WHITE);
const SHAPES = {
    cube: () => [body(), ...on([...FACES, [0, 1, 0, 0, -Math.PI / 2]], (x, y, z, t) => [p(slab(15.6, 15.6, 1), SHADE, x * 0.985, y * 0.985, z * 0.985, t)])],
    pane: () => [body(), ...on(FACES, (x, y, z, t) => [p(slab(16, 17, 1), CROSS, x * 0.99, 0, z * 0.99, t), p(slab(13, 14, 1.2), PANE, x, 0, z, t), p(slab(1.6, 14, 1.6), CROSS, x, 0, z, t), p(slab(13, 1.6, 1.6), CROSS, x, 1, z, t)])],
    lit: () => [p(die(1.7), 0xe8b030), ...on(FACES, (x, y, z, t) => [p(slab(17, 17, 1.2), 0xfff2b0, x * 0.99, 0, z * 0.99, t), p(slab(1.8, 17, 1.8), 0x9a6a20, x, 0, z, t), p(slab(17, 1.8, 1.8), 0x9a6a20, x, 0, z, t)])],
    door: () => [body(), ...on(FACES.slice(0, 2), (x, y, z, t) => [p(slab(15, 20, 1.2), 0x6a5a50, x, -1.6, z, t), p(slab(12, 17, 1.8), 0x9a8472, x, -2.4, z, t)]), p(ball(1.3, 8), 0xf6d24a, 4, -2, HALF_ + 1), p(ball(1.3, 8), 0xf6d24a, -4, -2, -HALF_ - 1)],
    roof: () => [p(profile([[-HALF_ + 0.6, -HALF_ + 0.4], [HALF_ - 0.6, -HALF_ + 0.4], [HALF_ - 0.6, -HALF_ + 3], [0, HALF_ - 1], [-HALF_ + 0.6, -HALF_ + 3]], S - 2.4, 0.8), WHITE), ...[-1, 1].flatMap(s => [0, 1, 2].map(k => p(slab(1.2, 8, S - 2), SHADE, s * (10 - k * 3.4), -6.6 + k * 6.2, 0, { rz: s * 0.5 })))],
    drum: () => [p(cyl(HALF_ - 0.6, HALF_ - 0.6, S - 0.6, 30), WHITE), p(cyl(HALF_ + 0.2, HALF_ + 0.2, 3, 30), SHADE, 0, 8, 0), p(cyl(HALF_ + 0.2, HALF_ + 0.2, 3, 30), SHADE, 0, -8, 0), p(cyl(5, 5, S - 0.2, 18), 0x3a3634)],
    gold: () => [p(die(3, S - 1), 0xffc531), ...on([...FACES, [0, 1, 0, 0, -Math.PI / 2], [0, -1, 0, 0, Math.PI / 2]], (x, y, z, t) => [p(profile(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 3.4 : 8; return [Math.sin(a) * r, Math.cos(a) * r]; }), 1.6, 0.3), 0xfff2a8, x * 0.98, y * 0.98, z * 0.98, t)])],
};
const LOOK = { cube: {}, pane: { roughness: 0.25 }, lit: { emissive: 0xffa020, emissiveIntensity: 0.55 }, door: {}, roof: {}, drum: {}, gold: { emissive: 0xff9a10, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.25 } };
export const KIND = Object.freeze(Object.keys(SHAPES)), blockOf = kind => ({ geometry: bake(SHAPES[kind]()), material: kitMaterial({ flatShading: false, roughness: 0.42, metalness: 0.03, ...LOOK[kind] }) });
export const brick = () => smooth('brick', () => [...SHAPES.cube().map(o => ({ ...o, color: o.color === WHITE ? 0xf08a35 : 0xd8742a })), ...on(FACES, (x, y, z, t) => [p(cushion(9, 9, 1.4, 0.5), CREAM, x, 0, z, t)])]);
export const plank = () => smooth('plank', () => [p(cushion(124, 5, 22, 1.6), OAK), ...[-50, 50].map(x => p(cyl(1.8, 1.8, 1, 12), IRON, x, 2.6, 0)), ...[-6, 1, 7].map(z => p(cushion(112, 0.6, 0.7, 0.2), 0xa87a48, 0, 2.4, z))], { roughness: 0.7 });
export function flag() {
    const root = new THREE.Group(), cross = group(root); cross.add(smooth('cross', () => [p(cyl(17, 17, 3, 36), WHITE, 0, 0, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(17, 2.2, 10, 40), 0xe03a2a), ...[-1, 1].map(s => p(cushion(26, 5.6, 4.4, 1.6), 0xe03a2a, 0, 0, 0, { rz: s * Math.PI / 4 }))], { emissive: 0x501008 })); return { root, cross };
}

// --- The Scraper's head ---------------------------------------------------------------------------------------------------------------
export function head() {
    const root = new THREE.Group(), eyes = [], lids = [], brows = [];
    root.add(smooth('head', () => [
        p(cushion(74, 40, 72, 6), 0x5a6fb0, 0, 20, 0), p(cushion(80, 6, 78, 2.6), CREAM, 0, 3, 0), p(cushion(80, 6, 78, 2.6), CREAM, 0, 40, 0), p(cushion(50, 12, 48, 4), 0x44568e, 0, 48, 0), p(cushion(28, 12, 26, 4), 0x5a6fb0, 0, 58, 0), p(cyl(1.2, 2.4, 36, 12), STEEL, 0, 80, 0), ...[-1, 1].flatMap(s => [-1, 0, 1].map(k => p(cushion(1.6, 11, 12, 0.8), 0xffe08a, s * 37.4, 20, k * 20))), ...[-1, 0, 1].map(k => p(cushion(12, 11, 1.6, 0.8), 0xffe08a, k * 20, 22, -36.4)),
        ...[-1, 1].map(s => p(cyl(11, 11, 4, 28), 0x33406c, s * 17, 25, 35, { rx: Math.PI / 2 })), ...[-1, 1].map(s => p(cyl(8, 8, 8, 20), IRON, s * 39, 16, 0, { rz: Math.PI / 2 })), p(cushion(34, 11, 4, 2), 0x2a3050, 0, 9, 35.4),
    ], { roughness: 0.4 }));
    for (const s of [-1, 1]) { eyes.push(hung(root, smooth('eye', () => [p(ball(9.4, 20), WHITE, 0, 0, 0, { sz: 0.4 }), p(ball(4.6, 14), COAL, 0, -0.6, 3, { sz: 0.4 }), p(ball(1.5, 8), WHITE, 1.8, 1.6, 4.6, { sz: 0.4 })], { roughness: 0.2 }), s * 17, 25, 37)); lids.push(hung(root, smooth('lid', () => [p(new THREE.SphereGeometry(10.6, 22, 12, 0, TAU, 0, Math.PI / 2), 0x5a6fb0, 0, 0, 0, { sz: 0.5 })]), s * 17, 25, 37)); brows.push(hung(root, smooth('brow', () => [p(cushion(24, 5, 6, 2), 0x2a3050)]), s * 17, 38, 40)); }
    const jaw = hung(root, smooth('jaw', () => [p(cushion(30, 7, 5, 2), CREAM), ...[-10, -5, 0, 5, 10].map(x => p(cushion(0.8, 7.4, 5.4, 0.2), 0xa89a80, x, 0, 0.1))]), 0, 9, 36.6), lamp = hung(root, smooth('lamp', () => [p(ball(5, 18), 0xff5a4a)], { emissive: 0xff2010 }), 0, 100, 0); lamp.castShadow = false;
    const arms = [-1, 1].map(s => { const g = group(root, s * 44, 16, 0); g.add(smooth('arm', () => [p(ball(7, 16), IRON), ...Array.from({ length: 5 }, (_, i) => p(cushion(9 - i * 0.6, 11, 9 - i * 0.6, 2.4), i % 2 ? CREAM : RED, 0, -11 - i * 10, 0))])); const hand = group(g, 0, -62, 0); hand.add(smooth('hand', () => [p(cushion(18, 9, 18, 3), IRON), ...[-1, 1].map(k => p(cushion(4, 15, 14, 1.6), STEEL, k * 9, -8, 0, { rz: k * 0.25 }))], { metalness: 0.2 })); return { root: g, hand }; });
    return { root, eyes, lids, brows, jaw, arms, lamp };
}
