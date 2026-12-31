/**
 * What moves on Grandma's pastry board. Models only, origins on the board with +z ahead unless said otherwise; pastryPlay.js and
 * pastryZakwas.js say what they do.
 *
 *   roller      Walek: { root, body, drums: [front, back], shaker, beacon, level(k): flour in the shaker, weight(k): the ballast comes down, sticks(k): dough
 *               on the drums }; DRUMS: { at: how far before and behind his middle, half: half their width, r }
 *   cutter(i)   a tin cutter in the shape of a gingerbread man, r high from its middle, lying: it cuts downwards · bigCutter: the same, r = BIG.r, with its hook
 *   figure(r)   the outline of a gingerbread man, [[x, y] …] · print: what is left on the board where one was cut
 *   man(i)      a gingerbread man: { root, body, fat(k), arm: his icing-sugar stick }, about 46 tall
 *   bubble      a blister of dough, radius 1 · blob: what Zakwas throws
 *   zakwas      { root, pose(t, o), tint(k): frost }, about 95 tall · giant: what becomes of him: { root, stand(k) 0 lying … 1 standing }
 *   sash(s)     one half of the window, hinged at its outer side (s −1 west, 1 east) · spoon, peg, string(points)
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';
import { gingerbread } from './christmasModels.js';
import { BIG, CUT, WINDOW } from './pastryMap.js';

const TAU = Math.PI * 2, MINT = 0x3f9a7a, DEEP = 0x2c7560, CREAM = 0xfff3e0, DARK = 0x2a2e35, STEEL = 0xc4ccd4, BRASS = 0xd9ae5a, RED = 0xd23a32, WOOD = 0xb98650, OAK = 0x8a5a34, DOUGH = 0xeedcb0, SHADE = 0xd3b983, GINGER = 0xb5702e, ICING = 0xfff8ec, COAL = 0x2a2420, WHITE = 0xfdfcf6, GLASS = 0xbfe0ea;
export const DRUMS = Object.freeze({ at: 40, half: 44, r: 17 });
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`pastry.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.6, metalness: 0.03, side: THREE.DoubleSide, ...look }); m.material.emissive.setHex(emissive); m.userData.noHit = true; return m; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const LIE = { rz: Math.PI / 2 }, FRONT = { rx: Math.PI / 2 }, lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- Walek -------------------------------------------------------------------------------------------------------------------------------------
export function roller() {
    const root = new THREE.Group(), body = group(root), { at, half, r } = DRUMS;
    const drum = z => { const g = group(root, 0, r, z); g.add(smooth('drum', () => [p(cyl(r, r, half * 2 - 4, 44), STEEL, 0, 0, 0, LIE), ...[-1, 1].flatMap(s => [p(new THREE.TorusGeometry(r - 1.4, 1.5, 8, 40), 0x9aa4ae, s * (half - 2), 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.72, r * 0.72, 1.4, 30), RED, s * (half - 1), 0, 0, LIE), p(cyl(5, 5, 4, 18), BRASS, s * half, 0, 0, LIE), ...[0, 1, 2, 3, 4].map(k => p(ball(1.5, 8), CREAM, s * (half + 0.2), Math.cos(k * 1.257) * 9.6, Math.sin(k * 1.257) * 9.6))])], { metalness: 0.28, roughness: 0.32 })); // (its seam shows that it turns)
        g.add(smooth('drum.seam', () => [0, 1].map(k => p(cushion(half * 2 - 6, 0.8, 1.6, 0.3), 0x8f99a4, 0, (k ? -1 : 1) * (r + 0.05), 0)))); const dough = smooth('drum.dough', () => Array.from({ length: 13 }, (_, k) => p(ball(6 + k % 3 * 1.5, 10), k % 2 ? DOUGH : SHADE, (k - 6) * 6.2, Math.cos(k * 2.1) * (r - 1), Math.sin(k * 2.1) * (r - 1), { sx: 1.5, sy: 0.5, rx: -k * 2.1 }))); dough.visible = false; g.add(dough); g.userData.dough = dough; return g; };
    const drums = [drum(at), drum(-at)].map(g => Object.assign(g, { r }));
    // Each drum hangs in a yoke, which turns with it
    const yokes = [at, -at].map(z => hung(body, smooth('yoke', () => [p(cushion(half * 2 + 14, 4, 9, 1.8), DEEP, 0, 0, 0), ...[-1, 1].flatMap(s => [p(cushion(5, 26, 9, 2), DEEP, s * (half + 5), -11, 0), p(cyl(4, 4, 8, 14), BRASS, s * (half + 5), r - 41, 0, LIE)])]), 0, 41, z));
    body.add(smooth('roller', () => [
        // The frame, and the pins on which the yokes turn
        p(cushion(30, 9, 92, 3), DARK, 0, 45, 0), ...[-1, 1].map(q => p(cyl(7, 7, 4, 20), BRASS, 0, 41, q * at)),
        // The bonnet in front, a smiling grille and two lamps
        p(cushion(40, 21, 36, 7, 1.2), MINT, 0, 54, 27), p(cushion(42, 4, 38, 1.8), CREAM, 0, 45.4, 27), p(cushion(26, 11, 3, 2.4), DARK, 0, 53, 45), ...[-9, -4.5, 0, 4.5, 9].map(x => p(cushion(1.5, 9, 2, 0.6), STEEL, x, 53, 46.2)), ...[-1, 1].flatMap(s => [p(cyl(4.6, 4.6, 4, 20), 0xfff6d2, s * 15, 62, 45, FRONT), p(new THREE.TorusGeometry(4.8, 1.1, 8, 20), BRASS, s * 15, 62, 46.8), p(cushion(10, 2.4, 4, 1), DEEP, s * 15, 67, 46, { rz: s * -0.2 })]),
        p(cyl(2.4, 2.4, 20, 12), STEEL, -13, 72, 24), p(cyl(3.2, 2.4, 4, 12), STEEL, -13, 83, 24), p(tube([[-7, 48, 47], [0, 45.6, 48], [7, 48, 47]], 1, 10, 6), RED),
        // The seat, the wheel, and a striped roof on four posts
        p(cushion(26, 5, 20, 2.2), RED, 0, 49, -12), p(cushion(26, 17, 5, 2.4), RED, 0, 58, -23), p(cyl(1.3, 1.3, 14, 8), DARK, 0, 60, 6, { rx: -0.5 }), p(new THREE.TorusGeometry(6.4, 1.2, 8, 22), DARK, 0, 66, 2, { rx: 1.05 }), ...[-1, 1].flatMap(s => [-1, 1].map(q => p(cyl(1.4, 1.4, 42, 10), CREAM, s * 19, 66, -9 + q * 17))), ...Array.from({ length: 7 }, (_, k) => p(cushion(6.6, 4, 48, 1.4), k % 2 ? CREAM : RED, (k - 3) * 6.6, 88 - Math.abs(k - 3) * 1, -9)), p(cushion(48, 2.4, 50, 1), 0xb02c26, 0, 84.6, -9),
    ], { metalness: 0.06, roughness: 0.42 }));
    const beacon = hung(body, smooth('beacon', () => [p(cyl(2.6, 2.8, 4.4, 14), 0xffb020), p(ball(2.6, 12), 0xffb020, 0, 2.2, 0, { sy: 0.6 })], { emissive: 0xff8a10, roughness: 0.3 }), 0, 92, -9); beacon.castShadow = false;
    // The ballast: two iron slabs that come down on the frame when he puts his weight on it
    const slabs = [-1, 1].map(s => hung(body, smooth('slab', () => [p(cushion(17, 11, 30, 2.6), 0x4a525c), p(cushion(13, 7, 31, 1.6), 0x5c6570), p(new THREE.TorusGeometry(4, 1.2, 8, 16), BRASS, 0, 7, 0)], { metalness: 0.25, roughness: 0.45 }), s * 32, 62, -4));
    // The shaker behind him: a sieve like the one for icing sugar
    const shaker = group(body, 0, 52, -60); shaker.add(smooth('shaker', () => [p(cushion(66, 3, 5, 1.2), DEEP, 0, 8, 9), p(cushion(64, 5, 17, 2), STEEL, 0, -9, 0), ...Array.from({ length: 12 }, (_, k) => p(ball(1.2, 7), DARK, (k - 5.5) * 5, -11.6, (k % 2 ? 1 : -1) * 3)), ...[-1, 1].map(s => p(cushion(3, 20, 17, 1.2), STEEL, s * 31, 0, 0)), p(cushion(64, 20, 2, 0.8), STEEL, 0, 0, 7.6)], { metalness: 0.22, roughness: 0.35 })); shaker.add(smooth('shaker.glass', () => [p(cushion(62, 18, 1.4, 0.5), GLASS, 0, 0, -8)], { transparent: true, opacity: 0.35, depthWrite: false })); const flour = hung(shaker, smooth('shaker.flour', () => [p(cushion(59, 1, 13.4, 0.4), WHITE, 0, 0.5, 0)], { roughness: 1 }), 0, -7, 0);
    return { root, body, drums, yokes, shaker, beacon, level(k) { flour.scale.y = Math.max(0.3, 15 * k); }, weight(k) { slabs.forEach(g => { g.position.y = 66 - 14 * k; }); }, sticks(k) { for (const d of drums) { d.userData.dough.visible = k > 0.05; d.userData.dough.scale.setScalar(Math.max(0.05, k)); } } };
}

// --- Cutters, and what comes out of them -----------------------------------------------------------------------------------------------------------
const HALF = [[0.2, 0.96], [0.34, 0.8], [0.35, 0.62], [0.23, 0.46], [0.34, 0.41], [0.62, 0.5], [0.8, 0.43], [0.82, 0.25], [0.66, 0.13], [0.36, 0.1], [0.3, -0.16], [0.42, -0.5], [0.57, -0.79], [0.48, -0.96], [0.28, -0.99], [0.14, -0.84], [0.05, -0.56]];
export function figure(r, n = 96) { const pts = [[0, 1], ...HALF, [0, -0.48], ...HALF.map(([x, y]) => [-x, y]).reverse()], curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x * r, y * r, 0)), true, 'catmullrom', 0.5); return curve.getPoints(n).slice(0, n).map(v => [v.x, v.y]); }
/** A strip of tin standing on the outline, y0 … y1 high. The figure lies with its head to +z. */
function band(r, y0, y1) {
    const line = figure(r), n = line.length, pos = [], ix = []; for (const y of [y0, y1]) for (const [x, z] of line) pos.push(x, y, z); for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(i, j, n + i, j, n + j, n + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const rim = (r, y, k) => { const line = figure(r, 72); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, y, z)), true), 110, k, 6, true); };
const HANDLES = [RED, MINT, 0x7a4ab0, 0x28539c, 0xe09a2a, 0xd86a9a];
export const cutter = i => smooth(`cutter${i % 6}`, () => { const r = CUT.r; return [p(band(r, 0, 15), STEEL), p(rim(r, 15, 1.3), HANDLES[i % 6]), p(tube([[-r * 0.32, 15, r * 0.1], [-r * 0.26, 24, r * 0.1], [0, 27, r * 0.1], [r * 0.26, 24, r * 0.1], [r * 0.32, 15, r * 0.1]], 1.9, 18, 8), HANDLES[i % 6])]; }, { metalness: 0.42, roughness: 0.28 });
export const bigCutter = () => smooth('cutter.big', () => { const r = BIG.r; return [p(band(r, 0, 34), STEEL), p(rim(r, 34, 3), BRASS), p(rim(r, 1, 1.2), 0xe6ecf2), ...[-1, 1].map(s => p(tube([[s * r * 0.33, 34, r * 0.7], [0, 84, 0]], 1.1, 6, 6), OAK)), ...[-1, 1].map(s => p(tube([[s * r * 0.5, 34, -r * 0.7], [0, 84, 0]], 1.1, 6, 6), OAK)), p(new THREE.TorusGeometry(6, 1.8, 8, 20), BRASS, 0, 88, 0)]; }, { metalness: 0.42, roughness: 0.28 });
export function print(r, color) { const g = new THREE.ShapeGeometry(new THREE.Shape(figure(r).map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); m.userData.noHit = true; return m; }

export function man(i) {
    const root = new THREE.Group(), body = group(root), bread = gingerbread(i); bread.scale.setScalar(1.9); bread.castShadow = true; body.add(bread);
    const arm = group(body, 13.5, 27, 2); arm.add(smooth('stick', () => [p(cyl(1.5, 1.5, 44, 10), WHITE, 0, 6, 0), ...Array.from({ length: 7 }, (_, k) => p(new THREE.TorusGeometry(1.6, 0.75, 6, 12), RED, 0, -12 + k * 6, 0, { rx: Math.PI / 2 + 0.5 })), p(new THREE.TorusGeometry(5, 1.6, 8, 16, Math.PI), WHITE, 5, 28, 0), p(new THREE.TorusGeometry(5, 1.8, 8, 6, Math.PI * 0.5), RED, 5, 28, 0)], { roughness: 0.3 })); arm.visible = false;
    return { root, body, arm, fat(k) { bread.scale.set(1.9 * (1 + 0.35 * k), 1.9 * (1 - 0.08 * k), 1.9 * (1 + 3.4 * k)); } };
}

// --- Dough -------------------------------------------------------------------------------------------------------------------------------------------
/** A ball that is not quite round, flattened below. */
const lump = (r, seed, k = 0.05, n = 34) => { const g = new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, w = 1 + k * Math.sin(x * 4 + seed) * Math.cos(z * 5 - seed) + k * 0.7 * Math.sin(y * 7 + x * 3 + seed * 2) + 0.12 * Math.max(0, -y); P.setXYZ(i, x * r * w, y * r * (y < 0 ? 0.55 : 1), z * r * w); } g.computeVertexNormals(); return g; };
export const bubble = () => smooth('bubble', () => [p(new THREE.SphereGeometry(1, 26, 14, 0, TAU, 0, Math.PI / 2), DOUGH), p(ball(0.16, 8), WHITE, -0.34, 0.86, 0.34, { sy: 0.4 })], { roughness: 0.22 });
export const blob = () => smooth('blob', () => [p(lump(11, 2, 0.1, 18), DOUGH), p(ball(5, 10), SHADE, 6, -3, 4), p(ball(4, 10), DOUGH, -7, 3, -4)], { roughness: 0.3 });
export function zakwas() {
    const root = new THREE.Group(), hull = group(root), WARM = new THREE.Color(1, 1, 1), COLD = new THREE.Color(0.62, 0.8, 1.05);
    const skin = [hung(hull, smooth('zakwas', () => [p(lump(50, 1), DOUGH, 0, 27, 0, { sy: 1.05 }), p(lump(30, 4, 0.08), DOUGH, 22, 17, 18), p(lump(27, 6, 0.08), DOUGH, -26, 15, 14), p(lump(33, 2, 0.08), SHADE, 4, 13, -26), p(lump(25, 9, 0.08), DOUGH, 2, 13, 34), ...Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, y = 0.2 + (i % 5) * 0.16, q = Math.sqrt(1 - y * y); return p(ball(2.2 + i % 4, 10), i % 3 ? SHADE : 0xf6eacb, Math.sin(a) * q * 49, 27 + y * 51, Math.cos(a) * q * 49, { sy: 0.7 }); })], { roughness: 0.28 }))];
    const blisters = [[-24, 58, 24, 8], [30, 52, 18, 6], [-34, 36, 20, 6], [14, 74, -8, 9], [-10, 70, -20, 7]].map(([x, y, z, r]) => { const m = hung(hull, smooth('zakwas.blister', () => [p(ball(1, 16), DOUGH), p(ball(0.2, 8), WHITE, -0.4, 0.6, 0.6)], { roughness: 0.18 }), x, y, z); m.scale.setScalar(r); m.userData.r = r; skin.push(m); return m; });
    // The cloth that covered his bowl: he wears it as a kerchief
    const cloth = group(root, 0, 74, -4); cloth.add(smooth('zakwas.cloth', () => [p(ball(30, 26), 0xf6f0e2, 0, -14, 0, { sy: 0.78, sx: 1.12 }), ...Array.from({ length: 8 }, (_, k) => p(new THREE.TorusGeometry(30.6, 0.9, 6, 40, Math.PI), k % 2 ? RED : 0xe8a09a, 0, -14, 0, { ry: k / 8 * Math.PI, sy: 0.78 })), ...[4, 12].map((y, k) => p(new THREE.TorusGeometry(k ? 17 : 27, 0.9, 6, 40), RED, 0, y - 10, 0, { rx: Math.PI / 2, sx: 1.12 })), ...[-1, 1].map(s => p(lump(9, s, 0.1, 12), 0xf6f0e2, s * 14, -10, -30, { sx: 1.4, sy: 0.5, rz: s * 0.5 })), p(ball(5, 12), RED, 0, -9, -30)], { roughness: 0.95 }));
    const face = group(root, 0, 46, 46), eyes = [-1, 1].map(s => { const g = group(face, s * 15, 9, 0); g.add(smooth('zakwas.eye', () => [p(ball(10, 20), WHITE, 0, 0, 0, { sz: 0.7 }), p(ball(4.8, 14), 0x6a4420, 0, 0, 5.4, { sz: 0.5 }), p(ball(2.6, 12), COAL, 0, 0, 7.4, { sz: 0.4 }), p(ball(1, 8), WHITE, 1.6, 2, 8.2)], { roughness: 0.15 })); return g; }), lids = [-1, 1].map(s => { const g = group(face, s * 15, 17, 2); g.add(smooth('zakwas.lid', () => [p(lump(11, 3, 0.05, 16), SHADE, 0, 0, 0, { sy: 0.5 })], { roughness: 0.3 })); return g; });
    const mouth = group(face, 0, -13, 5); mouth.add(smooth('zakwas.mouth', () => [p(ball(15, 22), 0x4a2a1c, 0, 0, 0, { sy: 0.62, sz: 0.4 }), p(ball(8, 14), 0xc8705a, 0, -5, 2, { sy: 0.5, sz: 0.5 }), ...[-8, 0, 7].map((x, k) => p(cyl(0.8 + k * 0.2, 1.6, 15, 7), DOUGH, x, 0, 4, { rz: 0.1 * (k - 1) }))], { roughness: 0.25 }));
    const arms = [-1, 1].map(s => { const g = group(root, s * 42, 40, 12); g.add(smooth('zakwas.arm', () => [p(tube([[0, 0, 0], [0, -4, 14], [0, 2, 28], [0, 10, 36]], 8.5, 16, 12), DOUGH), p(lump(11, 5, 0.08, 16), DOUGH, 0, 14, 40), ...[-1, 0, 1].map(k => p(ball(4.4, 10), DOUGH, k * 7, 20, 46))], { roughness: 0.28 })); skin.push(g.children[0]); return g; });
    let cold = 0;
    return {
        root, tint(k) { cold = k; for (const m of skin) m.material.color.lerpColors(WARM, COLD, k); for (const l of lids) l.children[0].material.color.lerpColors(WARM, COLD, k); },
        /** flat 0 … 1 rolled out; jaw 0 … 1; cross −1 … 1; look −1 … 1; wave 0 … 1 the arms; pant: he breathes harder; shake */
        pose(t, { flat = 0, jaw = 0.2, cross = 0.4, look = 0, wave = 0, pant = 0, shake = 0 }) {
            const b = Math.sin(t * (0.05 + 0.1 * pant)) * (0.025 + 0.03 * pant), wide = 1 + 0.75 * flat + b, tall = Math.max(0.1, 1 - 0.88 * flat) * (1 - b * 1.4); hull.scale.set(wide, tall, wide); root.children[0].position.x = shake * Math.sin(t * 1.9) * 2;
            cloth.position.set(0, 78 * tall + 2, -4 - 8 * flat); cloth.scale.set(1 + 0.3 * flat, Math.max(0.25, 1 - 0.75 * flat), 1 + 0.3 * flat); face.position.set(shake * Math.sin(t * 1.9 + 1) * 2, 46 * tall + 4 * flat, 46 * (1 - 0.55 * flat) + 4); face.rotation.x = -1.35 * flat; const shut = t % 210 < 7;
            eyes.forEach(g => { g.scale.y = shut ? 0.12 : 1; g.rotation.y = look * 0.5; }); lids.forEach((g, i) => { g.position.y = shut ? 10 : 18 - 3 * Math.abs(cross); g.rotation.z = (i ? 1 : -1) * cross * 0.45; }); mouth.scale.set(1 - 0.15 * jaw, 0.25 + 1.1 * jaw, 1);
            arms.forEach((g, i) => { const s = i ? 1 : -1; g.position.set(s * 42 * wide, 40 * tall + 2, 12); g.scale.setScalar(1 - 0.4 * flat); g.rotation.set(-0.2 - 1.2 * wave * (1 - flat) + 0.12 * Math.sin(t * 0.06 + i * 2), s * (0.5 + 0.3 * Math.sin(t * 0.04 + i)), 0); });
            blisters.forEach((m, i) => { const k = (t * 0.004 * (1 + i * 0.17) + i * 0.23) % 1; m.scale.setScalar(m.userData.r * (k < 0.92 ? 0.3 + k : 0.2) * (1 - 0.5 * cold)); });
        },
    };
}
export function giant() {
    const root = new THREE.Group(), r = BIG.r * 0.96, lying = group(root); // (it stands up over its feet: the origin is between them)
    lying.add(smooth('giant', () => [p(profile(figure(r), 13, 2), GINGER, 0, r, 0), ...[-1, 1].flatMap(s => [p(ball(11, 20), WHITE, s * r * 0.13, r * 1.7, 8, { sz: 0.6 }), p(ball(5, 14), 0x6a4420, s * r * 0.13, r * 1.7, 13.4, { sz: 0.5 }), p(ball(2.6, 10), COAL, s * r * 0.13, r * 1.7, 15.6, { sz: 0.5 }), p(tube([[s * r * 0.56, r * 1.5, 9], [s * r * 0.64, r * 1.4, 9], [s * r * 0.58, r * 1.3, 9], [s * r * 0.68, r * 1.18, 9]], 2.6, 16, 7), ICING), p(tube([[s * r * 0.24, r * 0.3, 9], [s * r * 0.36, r * 0.34, 9], [s * r * 0.44, r * 0.24, 9], [s * r * 0.54, r * 0.3, 9]], 2.6, 16, 7), ICING), p(ball(5, 12), 0xe89a80, s * r * 0.23, r * 1.57, 7, { sz: 0.3 })]),
        p(tube([[-r * 0.16, r * 1.56, 9], [0, r * 1.48, 10], [r * 0.16, r * 1.56, 9]], 3, 16, 8), ICING), ...[1.3, 1.08, 0.86].map((y, i) => p(ball(7, 14), [RED, MINT, 0xf0b030][i], 0, r * y, 9, { sz: 0.6 })), p(tube(Array.from({ length: 21 }, (_, k) => [(k / 10 - 1) * r * 0.3, r * (0.62 + 0.04 * (k % 2)), 9.4]), 2.2, 60, 6), ICING),
        // He has kept the cloth
        p(ball(r * 0.36, 26), 0xf6f0e2, 0, r * 1.86, 0, { sy: 0.42, sz: 0.4 }), ...[-0.2, 0, 0.2].map(x => p(cushion(3, r * 0.26, r * 0.3, 1), RED, x * r, r * 1.88, 0, { rz: -x * 1.6 }))], { roughness: 0.55 }));
    return { root, stand(k) { lying.rotation.x = Math.PI / 2 * (1 - k); } };
}

// --- What belongs to the place ----------------------------------------------------------------------------------------------------------------------
export function sash(s) {
    const w = WINDOW.w / 2 - 10, h = WINDOW.h - 24, g = new THREE.Group(), x = -s * w / 2; // (hinged at its outer side)
    g.add(smooth(`sash${s}`, () => [...[0, h - 22].map(y => p(cushion(w, 22, 16, 3), CREAM, x, y + 11, 0)), ...[0, -s * (w - 20)].map(q => p(cushion(20, h, 16, 3), CREAM, q - s * 10, h / 2, 0)), p(cushion(w - 30, 9, 10, 2), CREAM, x, h * 0.58, 0), p(cushion(9, h - 30, 10, 2), CREAM, x, h / 2, 0), ...[0.2, 0.8].map(k => p(cyl(5, 5, 26, 12), BRASS, -s * 2, h * k, -8)), ...(s > 0 ? [p(cushion(13, 44, 6, 2), BRASS, -s * (w - 10), 78, -11), p(cyl(4, 4, 14, 12), BRASS, -s * (w - 10), 78, -17, FRONT)] : [])]));
    g.add(smooth(`sash.glass${s}`, () => [p(new THREE.PlaneGeometry(w - 24, h - 30), 0xcfe6f6, x, h / 2, 0)], { transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false })); return g;
}
/** Grandma's wooden spoon, stuck through the window's handle: its bowl on the board, its end up there. */
export const spoon = () => smooth('spoon', () => [p(tube([[0, 12, 0], [-6, 60, 16], [-12, 128, 42]], 6, 16, 10), WOOD), p(ball(24, 22), WOOD, 0, 12, -14, { sy: 0.4, sz: 1.35 }), p(ball(18, 18), 0x9a6a38, 0, 17, -16, { sy: 0.3, sz: 1.35 }), p(new THREE.TorusGeometry(7, 1.6, 8, 18), RED, -5, 52, 13, { rx: 1.2 })], { roughness: 0.7 });
/** A clothes peg that holds the string of the largest cutter down. */
export const peg = () => smooth('peg', () => [...[-1, 1].map(s => p(cushion(7, 58, 13, 2), WOOD, s * 4.6, 29, 0, { rz: s * 0.06 })), p(new THREE.TorusGeometry(6, 1.7, 8, 18), STEEL, 0, 32, 0), p(cushion(30, 6, 26, 2), OAK, 0, 3, 0), p(cushion(12, 5, 10, 1.6), RED, 0, 56, 0)], { roughness: 0.65 });
export const string = (key, points) => smooth(`string.${key}`, () => [p(tube(points, 1.5, points.length * 6, 6), 0xf0e4cc)], { roughness: 0.95 });
export const hook = () => smooth('hook', () => [p(lathe([[0, 0], [16, 0], [18, -5], [6, -9], [0, -9]]), BRASS), p(new THREE.TorusGeometry(8, 2.2, 8, 20), BRASS, 0, -16, 0)], { metalness: 0.3, roughness: 0.3 });
