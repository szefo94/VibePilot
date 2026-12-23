/**
 * What moves at the barn: bales, scarecrows, the tractor and his wagon, the granary's hatches, the weathercock, crows, hens and
 * the combine. Models only, origins on the ground with +z ahead unless said otherwise; barnPlay.js and barnBison.js say what they do.
 *
 *   strawMap, squareBale, squareBales(n)   the look of pressed straw; one bale; n of them in one mesh (origin in the middle)
 *   rollBale            { root, turn }: a round bale, its origin in its middle; `turn` rolls about x
 *   scarecrow           { root, body, arms, beet }: a hopping one on its pole
 *   ciapek, wagon       { root, wheels, … }: the old tractor; the wagon with grain(k) in it, 0 … 1
 *   hatch, cock         a lid in the roof, hinged at its upper edge; { root, body, eye }: the weathercock on his rod
 *   crow, hen           { root, wingL, wingR } · { root, head, legs }
 *   BISON, bison        the combine: { root, body, header, reel, wheels, back, pipe, beacon }, its lamp() and its engine()
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { canvasTexture, cushion, stream, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';
import { BALE, ROLL } from './barnMap.js';

const TAU = Math.PI * 2, STEEL = 0xb9c2cc, DARK = 0x2a2e35, RUBBER = 0x26282b, RED = 0xc8352a, BLUE = 0x2f64a8, NAVY = 0x21406e, CREAM = 0xf3e6c6, YELLOW = 0xf0b429, OAK = 0x9a6c40, RUST = 0x9c5a34, STRAW = 0xdcb354;
const smooth = (key, build, look = {}) => { const m = model(`barn.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.55, metalness: 0.08, ...look }); return m; };
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const still = m => { m.userData.noHit = true; return m; };
const hung = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

// --- Straw ---------------------------------------------------------------------------------------------------------------------
/** Stalks on a canvas: `lie` how far they are from level (0) to anyhow (1), `strings` where the twine runs, across. */
export const strawMap = (w, h, { lie = 0.2, strings = [], n = 2600, seed = 3, ink = null } = {}) => canvasTexture(w, h, c => {
    const r = stream(seed); c.fillStyle = '#cfae62'; c.fillRect(0, 0, w, h); c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
        const x = r(-20, w), y = r(0, h), a = r(-1, 1) * lie * 1.6, l = r(18, 70), light = r(46, 84); c.strokeStyle = `hsla(${r(40, 50)}, ${r(38, 62)}%, ${light}%, ${r(0.5, 0.95)})`; c.lineWidth = r(1, 3.2);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
        if (i % 26 === 0) { c.fillStyle = 'rgba(80,56,20,0.42)'; c.fillRect(x, y, r(3, 11), r(1.5, 4)); }
    }
    for (const x of strings) { c.strokeStyle = 'rgba(70,48,16,0.35)'; c.lineWidth = 8; c.beginPath(); c.moveTo(x * w + 3, 0); c.lineTo(x * w + 3, h); c.stroke(); c.strokeStyle = '#3f74b0'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h); c.stroke(); }
    ink?.(c, w, h, r);
});
let looks = null;
const straws = () => (looks ??= (() => {
    const mat = map => new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
    const spiral = strawMap(256, 256, { lie: 1, n: 700, seed: 9, ink(c, w, h, r) { for (let k = 0; k < 900; k++) { const d = r(4, 126), a = r(0, TAU); c.strokeStyle = `hsla(${r(40, 49)}, ${r(38, 62)}%, ${r(44, 80)}%, 0.8)`; c.lineWidth = r(1, 3); c.beginPath(); c.arc(w / 2, h / 2, d, a, a + r(0.2, 0.7)); c.stroke(); } c.strokeStyle = 'rgba(84,50,10,0.42)'; c.lineWidth = 2.4; c.beginPath(); for (let a = 0; a < TAU * 8; a += 0.1) c.lineTo(w / 2 + Math.cos(a) * a * 2.4, h / 2 + Math.sin(a) * a * 2.4); c.stroke(); } });
    const wrapped = strawMap(512, 512, { lie: 0.16, n: 6000, seed: 5, ink(c, w, h) { for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(255,250,232,0.4)'; c.fillRect(0, 16 + i * 32, w, 2); } } });
    return { square: mat(strawMap(256, 160, { strings: [0.27, 0.73], n: 1500 })), round: mat(wrapped), end: mat(spiral), hay: mat(strawMap(512, 256, { lie: 0.8, n: 4200, seed: 21 })) };
})());
export const strawLook = () => straws().square;
let baleGeo = null;
const squareGeo = () => { // pressed by a machine, but not a brick: its sides belly out and its edges are worn
    if (baleGeo) return baleGeo; const g = new THREE.BoxGeometry(BALE.w - 1.5, BALE.h - 0.8, BALE.d - 1.5, 6, 3, 4), P = g.attributes.position, half = [BALE.w / 2, BALE.h / 2, BALE.d / 2], r = stream(2), seen = new Map();
    for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], key = v.map(Math.round).join(), k = v.map((q, j) => Math.abs(q) / half[j]), edge = k.filter(q => q > 0.9).length; if (!seen.has(key)) seen.set(key, r(-0.9, 0.9)); const s = edge > 1 ? 0.965 : 1; P.setXYZ(i, v[0] * s + seen.get(key), v[1] * s, v[2] * s + seen.get(key)); }
    g.computeVertexNormals(); return (baleGeo = g);
};
export const squareBale = () => { const m = new THREE.Mesh(squareGeo(), straws().square); m.castShadow = m.receiveShadow = true; return m; };
export function squareBales(n) { const m = new THREE.InstancedMesh(squareGeo(), straws().square, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const c = new THREE.Color(), r = stream(8); for (let i = 0; i < n; i++) m.setColorAt(i, c.setHSL(0.11, 0.25, r(0.8, 0.98))); return m; }
let rollGeo = null;
export function rollBale() {
    rollGeo ??= [(() => { const w = ROLL.w / 2, g = lathe([[ROLL.r - 4, -w], [ROLL.r - 1, -w + 2.5], [ROLL.r, -w + 7], [ROLL.r, w - 7], [ROLL.r - 1, w - 2.5], [ROLL.r - 4, w]], 36); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i)); return g.rotateZ(Math.PI / 2); })(), new THREE.CircleGeometry(ROLL.r - 4, 36)];
    const root = new THREE.Group(), turn = new THREE.Group(), side = new THREE.Mesh(rollGeo[0], straws().round); side.castShadow = side.receiveShadow = true; side.material.map.wrapS = THREE.RepeatWrapping; side.material.side = THREE.DoubleSide; turn.add(side);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(rollGeo[1], straws().end); e.rotation.y = s * Math.PI / 2; e.position.x = s * ROLL.w / 2; e.receiveShadow = true; turn.add(e); }
    root.add(turn); return { root, turn };
}

/** The little flag that says: here it is thin. */
export function pennant() {
    const root = new THREE.Group(); root.add(still(smooth('pennant.pole', () => [p(cyl(1.6, 2, 56, 8), 0xf3e6c6, 0, 22), p(ball(3), RED, 0, 51)])));
    const cloth = hung(root, still(smooth('pennant.cloth', () => [p(profile([[0, -10], [16, -7], [16, 7], [0, 10]], 1), RED), p(profile([[16, -7], [27, -4.6], [27, 4.6], [16, 7]], 1), 0xfff8e8), p(profile([[27, -4.6], [42, 0], [27, 4.6]], 1), RED)])), 0, 40, 0); return { root, cloth };
}

// --- The scarecrow ----------------------------------------------------------------------------------------------------------------
export function scarecrow(i = 0) {
    const root = new THREE.Group(), body = new THREE.Group(), shirt = [0x3f6fae, 0xb5402f, 0x5a8a4a][i % 3]; root.add(body);
    const tuft = (x, y, z, rz, n = 7, l = 13) => Array.from({ length: n }, (_, k) => p(box(1.5, l, 1.5), [STRAW, 0xe8c66a, 0xc79a3a][k % 3], x + Math.sin(k * 2.4) * 2.4, y + Math.cos(k * 1.7) * 1.6, z + Math.cos(k * 2.4) * 2.4, { rz: rz + Math.sin(k * 5) * 0.35, rx: Math.cos(k * 3) * 0.3 }));
    body.add(smooth(`crow.body${i % 3}`, () => [p(cyl(2.6, 3.4, 60, 10), OAK, 0, 28), p(cushion(30, 40, 17, 7, 1), shirt, 0, 64), p(cushion(31, 5, 18, 2), 0x4a3524, 0, 47), p(cushion(9, 10, 1.6, 0.6), 0xe0b04a, 7, 58, 9), p(cushion(8, 7, 1.6, 0.6), 0x7a4a8a, -8, 72, 9), ...tuft(-8, 41, 0, 0, 7), ...tuft(8, 41, 0, 0, 7), p(cushion(13, 5, 13, 2), 0xb5402f, 0, 85),
        p(ball(12.5, 18), 0xd8bd8a, 0, 97, 0, { sy: 1.08 }), ...[-1, 1].flatMap(s => [p(cyl(2.6, 2.6, 1.2, 12), 0x23262c, s * 4.8, 100, 11.4, { rx: Math.PI / 2 - 0.1 }), p(box(7, 1.4, 1.2), 0x4a3018, s * 4.8, 105, 11, { rz: s * -0.35 })]), p(new THREE.ConeGeometry(2.4, 10, 10), 0xe2752c, 0, 96, 16, { rx: Math.PI / 2 }), ...[-6, -3, 0, 3, 6].map(x => p(box(0.9, 3.4, 1), 0x4a3018, x, 89.5 + x * x * 0.05, 11.2)), p(box(13, 0.9, 1), 0x4a3018, 0, 89.8, 11.2),
        p(lathe([[0, 20], [8, 19], [10, 8], [11, 2], [24, -2], [24, -0.6], [11, 4], [0, 5]], 22), 0x4a3b30, 0, 106, 0, { rz: 0.1 }), p(cyl(10.8, 11.3, 4, 20), 0xb5402f, 0, 110, 0, { rz: 0.1 }), ...tuft(-10, 101, -3, 0.9, 5, 9), ...tuft(10, 101, -3, -0.9, 5, 9)], { roughness: 0.92 }));
    const arms = new THREE.Group(); arms.position.set(0, 78, 0); body.add(arms);
    arms.add(still(smooth(`crow.arms${i % 3}`, () => [p(cyl(2, 2, 92, 8), OAK, 0, 0, 0, { rz: Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(cyl(5, 7.4, 28, 14), shirt, s * 26, 0, 0, { rz: s * -Math.PI / 2 }), p(cyl(5.6, 5.6, 3, 14), 0xd8bd8a, s * 40, 0, 0, { rz: Math.PI / 2 }), ...tuft(s * 46, 0, 0, Math.PI / 2, 9, 14)])], { roughness: 0.92 })));
    const held = hung(arms, beet(), 48, 8, 0); return { root, body, arms, beet: held };
}
export const beet = () => still(smooth('beet', () => [p(lathe([[0, -11], [1, -9], [6, -3], [7.6, 2], [5, 6], [0, 7]], 16), 0x8e2a56, 0, 0), ...[0, 1, 2, 3].map(k => p(cushion(3, 11, 1, 0.4), [0x4f8f45, 0x6aa552][k % 2], Math.sin(k * 1.6) * 2, 11, Math.cos(k * 1.6) * 2, { rz: Math.sin(k * 1.6) * -0.4, rx: Math.cos(k * 1.6) * 0.4 }))]));

// --- Wheels, the tractor, the wagon --------------------------------------------------------------------------------------------------
/** A wheel on its axle along x. */
const wheel = (key, r, w, hub, lugs = 16) => smooth(`wheel.${key}`, () => [p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 12, 32), RUBBER, 0, 0, 0, { ry: Math.PI / 2, sz: 1 }), p(cyl(r * 0.66, r * 0.66, w * 0.62, 24), hub, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(r * 0.2, r * 0.2, w * 0.95, 14), 0x5a4a3a, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 6 }, (_, k) => p(cyl(1.4, 1.4, w * 0.72, 6), DARK, 0, Math.sin(k / 6 * TAU) * r * 0.36, Math.cos(k / 6 * TAU) * r * 0.36, { rz: Math.PI / 2 })),
    ...Array.from({ length: lugs * 2 }, (_, k) => { const a = k / lugs / 2 * TAU, s = k % 2 ? 1 : -1; return p(cushion(w * 0.62, r * 0.1, r * 0.12, 1), 0x1d1f22, s * w * 0.2, Math.cos(a) * r * 0.985, Math.sin(a) * r * 0.985, { rx: a, ry: s * 0.45, order: 'XYZ' }); })], { roughness: 0.85 });
export function ciapek() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    body.add(smooth('ciapek', () => [p(cushion(26, 24, 62, 7, 1), RED, 0, 45, 24), p(cushion(23, 20, 5, 3), 0x3a3f46, 0, 45, 55), ...[-7, -3.5, 0, 3.5, 7].map(x => p(box(1.4, 16, 2), STEEL, x, 45, 57.6)), p(cushion(28, 4, 64, 2), CREAM, 0, 57, 22), p(cushion(20, 14, 70, 4), 0x4a5058, 0, 30, 14), p(cushion(26, 26, 34, 5), 0x4a5058, 0, 36, -24),
        ...[-1, 1].flatMap(s => [p(lathe([[0, -4], [7, -3], [8.4, 2], [7.6, 3], [0, 3.4]], 20), RED, s * 17, 52, 48, { rx: Math.PI / 2 }), p(cyl(6.6, 6.6, 1.2, 20), 0xfff3c8, s * 17, 52, 51.6, { rx: Math.PI / 2 }), p(cyl(2.8, 2.8, 1.4, 14), DARK, s * 17 - s * 1.4, 51, 52.4, { rx: Math.PI / 2 }), p(cushion(20, 5, 52, 2.4), RED, s * 32, 60, -27), p(cushion(4, 26, 50, 1.8), RED, s * 23, 50, -27), p(cushion(20, 14, 4, 1.8), RED, s * 32, 55, -1, { rx: -0.4 })]),
        p(cyl(2.4, 2.4, 30, 12), DARK, 8, 70, 38), p(cyl(3.6, 3.6, 13, 12), 0x5a5f66, 8, 70, 38), p(cushion(20, 4, 18, 2), 0x5a3a26, 0, 55, -26), p(cushion(20, 16, 4, 2), 0x5a3a26, 0, 64, -36, { rx: -0.15 }), p(cyl(1.4, 1.4, 22, 8), DARK, 0, 64, -8, { rx: -0.6 }), p(new THREE.TorusGeometry(9, 1.3, 8, 24), DARK, 0, 73, -14, { rx: 0.95 }), p(cyl(2, 2, 26, 8), DARK, 0, 24, -44, { rx: Math.PI / 2 }),
        ...[-1, 0, 1].map(k => p(tube([[k * 7, 38, 58], [k * 5, 34 + Math.abs(k) * 3, 59.4], [k * 2, 33.6 + Math.abs(k) * 2, 60]], 1, 4, 5), CREAM))]));
    const wheels = [[-32, 32, -27, 'rear', 32, 17], [32, 32, -27, 'rear', 32, 17], [-22, 17, 36, 'front', 17, 10], [22, 17, 36, 'front', 17, 10]].map(([x, y, z, key, r, w]) => Object.assign(hung(root, still(wheel(`ciapek.${key}`, r, w, CREAM)), x, y, z), { r }));
    return { root, body, wheels };
}
export function wagon() {
    const root = new THREE.Group();
    root.add(still(smooth('wagon', () => { // its sides lean out; boards with gaps between them
        const out = [p(cushion(66, 5, 132, 2), 0x6f4d2e, 0, 34), p(cushion(9, 8, 128, 2), 0x4f3824, -18, 28), p(cushion(9, 8, 128, 2), 0x4f3824, 18, 28), p(cyl(2.2, 2.2, 56, 8), DARK, 0, 24, 92, { rx: Math.PI / 2 }), p(cushion(12, 9, 8, 2), DARK, 0, 24, 66)];
        for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) out.push(p(cushion(3.4, 8.6, 132, 1.2), [0x3f7a4c, 0x47864f, 0x38704a][k % 3], s * (34 + k * 2.1), 42 + k * 9.4, 0, { rz: s * -0.2 })); for (const z of [-60, -20, 20, 60]) out.push(p(cushion(3, 40, 6, 1), CREAM, s * (39.6), 56, z, { rz: s * -0.2 })); }
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) out.push(p(cushion(68 + k * 4, 8.6, 3.4, 1.2), [0x47864f, 0x3f7a4c][k % 2], 0, 42 + k * 9.4, s * 65)); for (const s of [-1, 1]) out.push(p(cyl(3, 3, 70, 10), DARK, 0, 17, s * 42, { rz: Math.PI / 2 })); return out;
    })));
    const heap = new THREE.PlaneGeometry(74, 126, 12, 16).rotateX(-Math.PI / 2), P = heap.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i) / 37, b = P.getZ(i) / 63; P.setY(i, 14 * Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b) + 1.1 * Math.sin(P.getX(i) * 0.7) * Math.cos(P.getZ(i) * 0.5)); } heap.computeVertexNormals();
    const grain = new THREE.Mesh(heap, grainLook()); grain.receiveShadow = true; root.add(grain); const wheels = [[-37, 42], [37, 42], [-37, -42], [37, -42]].map(([x, z]) => Object.assign(hung(root, still(wheel('wagon', 18, 10, RED, 12)), x, 18, z), { r: 18 }));
    return { root, wheels, grain(k) { grain.visible = k > 0.01; grain.position.y = 38 + 33 * k; grain.scale.set(0.86 + 0.14 * k, 0.3 + 0.7 * k, 1); } };
}
/** A ladder wagon (wóz drabiniasty) piled with hay, its shaft (forwards, -x) let down to the ground. 150 long without the shaft. */
export function ladderWagon() {
    const root = new THREE.Group(), IRON = 0x3a3c40, BEAM = 0x6b4527, POLE = 0xb98a55, r = stream(31), lean = Math.atan2(24, 54), out = [];
    out.push(p(cushion(142, 5, 46, 2), 0x8a5f38, 0, 41), p(cushion(128, 7, 9, 2), BEAM, 0, 35), p(cushion(12, 14, 58, 2), BEAM, 46, 33), p(cushion(12, 14, 58, 2), BEAM, -46, 32), p(cyl(3, 3, 88, 10), IRON, 46, 29, 0, { rx: Math.PI / 2 }), p(cyl(3, 3, 88, 10), IRON, -46, 24, 0, { rx: Math.PI / 2 }));
    for (const s of [-1, 1]) { // the ladders: two poles and rungs, leaning out over the wheels, wider at the top; a stake holds each end
        for (const [t, x] of [[0, 72], [0.55, 77], [1, 82]]) out.push(p(cyl(2.6, 2.6, x * 2, 10), POLE, 0, 44 + 54 * t, s * (22 + 24 * t), { rz: Math.PI / 2 })); for (let k = 0; k < 12; k++) out.push(p(cyl(1.7, 1.7, 60, 8), 0xcda06a, -66 + k * 12, 71, s * 34, { rx: s * lean }));
        for (const x of [-46, 46]) out.push(p(cushion(5, 62, 5, 1.4), BEAM, x, 64, s * 35, { rx: s * lean }));
    }
    for (const x of [-71, 71]) for (const y of [52, 62]) out.push(p(cushion(4, 6, 50 + (y - 52) * 0.9, 1.2), 0x8a5f38, x, y));
    out.push(p(tube([[-44, 27, 0], [-90, 17, 0], [-152, 3.5, 0]], 3.4, 16, 10), POLE), p(cyl(2.2, 2.2, 50, 8), BEAM, -76, 23, 0, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(new THREE.TorusGeometry(3, 0.9, 6, 14), IRON, -76, 19, s * 23)), p(cyl(4, 4, 5, 12), IRON, -147, 4.6, 0, { rz: 1.35 }));
    for (const [x, q] of [[46, 29], [-46, 24]]) for (const s of [-1, 1]) { // spoked wheels with an iron tyre
        out.push(p(new THREE.TorusGeometry(q - 3.6, 3, 8, 36), 0x8a5a30, x, q, s * 42), p(new THREE.CylinderGeometry(q, q, 6, 40, 1, true), IRON, x, q, s * 42, { rx: Math.PI / 2 }), p(cyl(5.4, 6.4, 13, 16), BEAM, x, q, s * 43, { rx: Math.PI / 2 }), p(cyl(2.2, 2.2, 15, 10), IRON, x, q, s * 43, { rx: Math.PI / 2 }));
        for (let k = 0; k < 5; k++) out.push(p(cushion(3, q * 2 - 6, 3, 0.8), POLE, x, q, s * 42, { rz: k / 5 * Math.PI + 0.2 }));
    }
    out.push(p(cyl(1.5, 1.5, 78, 8), 0xcda06a, 30, 132, 6, { rz: -0.5 })); // a fork left standing in the hay
    const frame = smooth('ladderWagon', () => out, { roughness: 0.85 }); frame.material.side = THREE.DoubleSide; root.add(frame);
    const g = new THREE.SphereGeometry(1, 36, 18), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + 0.07 * Math.sin(x * 7 + z * 3) * Math.cos(y * 5 + x * 2) + 0.04 * Math.sin(z * 13 + y * 9), up = y > 0; P.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.6 * 74 * n, up ? 84 + y * 36 * n : 84 + y * 40, z * (up ? 45 : 45 + y * 22) * n); } g.computeVertexNormals();
    const hay = new THREE.Mesh(g, straws().hay); hay.castShadow = hay.receiveShadow = true; root.add(hay);
    const tufts = new THREE.InstancedMesh(new THREE.BoxGeometry(26, 0.9, 1.3), new THREE.MeshStandardMaterial({ color: 0xd8bd62, roughness: 0.95 }), 220), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1); // stalks sticking out, and hanging between the rungs
    for (let i = 0; i < 220; i++) { const a = r(0, TAU), b = r(0, 1.35), x = Math.cos(a) * Math.cos(b), z = Math.sin(a) * Math.cos(b); m.compose(new THREE.Vector3(Math.sign(x) * Math.abs(x) ** 0.6 * 72, 82 + Math.sin(b) * 37, z * 45), q.setFromEuler(e.set(r(-0.6, 0.6), r(0, TAU), r(-0.7, 0.7))), one); tufts.setMatrixAt(i, m); } tufts.castShadow = true; root.add(tufts);
    return root;
}
let grainMat = null;
export const grainLook = () => (grainMat ??= new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(256, 256, (c, w, h) => { const r = stream(12); c.fillStyle = '#c8892f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = `hsl(${r(32, 42)}, ${r(55, 76)}%, ${r(42, 70)}%)`; c.beginPath(); c.ellipse(r(0, w), r(0, h), 3.6, 1.8, r(0, TAU), 0, TAU); c.fill(); } }) }));
/** The heap that is tipped out as bait, 1 unit in radius and height. */
export function heap() { const g = new THREE.SphereGeometry(1, 26, 12, 0, TAU, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), r = Math.hypot(P.getX(i), P.getZ(i)); P.setY(i, Math.max(0, 1 - r) * (0.95 + 0.05 * Math.sin(P.getX(i) * 9)) + y * 0.05); } g.computeVertexNormals(); const m = new THREE.Mesh(g, grainLook()); m.castShadow = m.receiveShadow = true; return m; }

// --- The granary's roof ------------------------------------------------------------------------------------------------------------------
export const hatch = () => smooth('hatch', () => [p(cushion(46, 6, 40, 2), 0xe9dfc6, 0, 3, 20), ...[-1, 1].map(s => p(cushion(4, 3, 50, 1), RED, 0, 7, 20, { ry: s * 0.78 })), p(cushion(46, 3, 5, 1), RED, 0, 7, 3), p(cushion(46, 3, 5, 1), RED, 0, 7, 37), p(new THREE.TorusGeometry(5, 1.4, 8, 16), DARK, 0, 9, 32, { rx: Math.PI / 2 - 0.4 }), ...[-14, 14].map(x => p(cushion(6, 4, 12, 1), DARK, x, 7, 4))], { roughness: 0.75 });
export function cock() {
    const root = new THREE.Group(), body = new THREE.Group(); body.position.y = 46; root.add(body);
    root.add(still(smooth('cock.rod', () => [p(cyl(2.4, 3, 52, 10), DARK, 0, 24), p(ball(5.4), YELLOW, 0, 14), ...[0, 1].map(k => p(cyl(1.2, 1.2, 62, 6), DARK, 0, 24, 0, { rz: Math.PI / 2, ry: k * Math.PI / 2, order: 'YXZ' })), p(cushion(5, 8, 1.4, 0.4), YELLOW, 0, 24, 34), p(cushion(5, 8, 1.4, 0.4), YELLOW, 34, 24, 0)])));
    const side = pts => profile(pts, 7, 1.4); // he is cut from sheet tin: a flat bird, seen from the side (z ahead)
    body.add(smooth('cock.body', () => [p(side([[-17, 12], [-4, 6], [12, 10], [17, 24], [16, 38], [8, 42], [4, 30], [-8, 24], [-16, 28]]), 0xc2603a, 0, 0, 0, { ry: -Math.PI / 2 }), p(side([[-14, 24], [-34, 20], [-42, 32], [-36, 34], [-44, 44], [-36, 44], [-38, 54], [-28, 52], [-18, 40], [-10, 28]]), 0x2f7f6a, 0, 0, 0, { ry: -Math.PI / 2 }), p(side([[4, 41], [5, 50], [9, 46], [12, 52], [15, 45], [19, 46], [17, 38]]), RED, 0, 0, 0, { ry: -Math.PI / 2 }),
        p(new THREE.ConeGeometry(4, 13, 10), YELLOW, 0, 35, 24, { rx: Math.PI / 2 }), p(cushion(5, 10, 5, 2), RED, 0, 26, 18), p(cushion(10, 13, 22, 4), 0xe0a050, 0, 21, -1), ...[-1, 1].map(s => p(cyl(1.4, 1.4, 14, 6), YELLOW, s * 3, 3, 0)), p(cyl(2, 2, 66, 8), DARK, 0, -2, 0, { rx: Math.PI / 2 })], { metalness: 0.45, roughness: 0.4 }));
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3a2010 }); for (const s of [-1, 1]) { const e = still(new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 9), eyeMat)); hung(body, e, s * 5, 38, 12); }
    const arrow = hung(body, still(vane()), 0, -2, 38); arrow.rotation.x = Math.PI / 2; return { root, body, eye: eyeMat, arrow };
}
/** The arrow of the weathercock, its point at +y. */
export const vane = () => smooth('vane', () => [p(cyl(1.5, 1.5, 22, 8), YELLOW, 0, 0), p(new THREE.ConeGeometry(6, 14, 4), YELLOW, 0, 15), p(cushion(12, 9, 1.6, 0.6), RED, 0, -11)], { metalness: 0.4 });

// --- Birds ------------------------------------------------------------------------------------------------------------------------------------
export function crow() {
    const root = new THREE.Group(), wing = s => { const w = new THREE.Group(); w.add(still(smooth(`crow.wing${s}`, () => [p(profile([[0, -8], [s * 16, -9], [s * 34, -3], [s * 38, 4], [s * 20, 8], [0, 8]], 2, 0.6), 0x1d1f28, 0, 0, 0, { rx: -Math.PI / 2 })], { side: THREE.DoubleSide }))); w.position.set(s * 5, 14, 0); root.add(w); return w; };
    root.add(smooth('crow', () => [p(ball(9, 16), 0x23252f, 0, 11, -2, { sz: 1.7 }), p(ball(6.6, 14), 0x1d1f28, 0, 19, 12), p(new THREE.ConeGeometry(2.6, 12, 8), 0x6a6458, 0, 18, 22, { rx: Math.PI / 2 }), p(cushion(12, 2, 16, 1), 0x16171d, 0, 11, -20, { rx: 0.2 }), ...[-1, 1].flatMap(s => [p(ball(1.6, 8), 0xffe08a, s * 4.4, 21, 15), p(cyl(0.8, 0.8, 8, 5), 0x4a4238, s * 3, 1, 0)])]));
    return { root, wingL: wing(-1), wingR: wing(1) };
}
export function hen(i) {
    const root = new THREE.Group(), c = [0xf4efe2, 0xb5642f, 0x3d3733, 0xf4efe2, 0xd8a050, 0xb5642f][i % 6], head = new THREE.Group(), legs = [-1, 1].map(s => { const l = still(smooth('hen.leg', () => [p(cyl(0.9, 0.9, 10, 6), YELLOW, 0, -5), p(cushion(5, 1.2, 7, 0.5), YELLOW, 0, -10, 1.6)])); hung(root, l, s * 4, 11, 0); return l; });
    root.add(still(smooth(`hen${i % 6}`, () => [p(ball(10, 18), c, 0, 18, 0, { sz: 1.25, sy: 0.95 }), p(cushion(5, 16, 9, 2), c, 0, 27, -12, { rx: -0.5 }), ...[-1, 1].map(s => p(ball(6, 12), c, s * 7.4, 19, -1, { sx: 0.4, sz: 1.4 }))], { roughness: 0.9 })));
    head.add(still(smooth(`hen.head${i % 6}`, () => [p(cyl(3.4, 5.6, 13, 12), c, 0, 2, 0, { rx: 0.25 }), p(ball(5, 14), c, 0, 10, 3), p(new THREE.ConeGeometry(1.8, 5, 8), YELLOW, 0, 9.4, 9.4, { rx: Math.PI / 2 }), p(cushion(1.8, 5, 8, 0.8), RED, 0, 15.6, 3), p(cushion(1.6, 4, 2.4, 0.7), RED, 0, 5.8, 7.4), ...[-1, 1].map(s => p(ball(1, 6), DARK, s * 3.9, 11, 5.6))], { roughness: 0.85 }))); hung(root, head, 0, 24, 8);
    return { root, head, legs };
}

// --- The combine --------------------------------------------------------------------------------------------------------------------------------
export const BISON = Object.freeze({ half: 80, back: -186, front: 112, header: [138, 112, 196], lamps: [[-32, 190, 116], [32, 190, 116], [-55, 128, 104], [55, 128, 104]], engine: [0, 104, -170], pipe: [-66, 172, -20] });
export const lamp = () => { const g = new THREE.Group(), glass = new THREE.Mesh(new THREE.CircleGeometry(10, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c0 })); glass.position.z = 6.6; glass.userData.noHit = true; g.add(smooth('bison.lamp', () => [p(lathe([[0, -7], [8, -6], [12, 2], [12.6, 6], [11, 6.4]], 22), DARK, 0, 0, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(11.4, 1.6, 8, 26), STEEL, 0, 0, 5.6)]), glass); g.glass = glass.material; return g; };
export const engine = () => smooth('bison.engine', () => [p(cushion(84, 58, 24, 5), 0x4a5058, 0, 0, 8), p(cyl(25, 25, 5, 30), DARK, 0, 0, -6, { rx: Math.PI / 2 }), ...Array.from({ length: 6 }, (_, k) => p(cushion(7, 23, 2, 0.8), 0xe8593a, Math.sin(k / 6 * TAU) * 12, Math.cos(k / 6 * TAU) * 12, -9, { rz: -k / 6 * TAU, ry: 0.35 })), p(cyl(5, 5, 6, 16), YELLOW, 0, 0, -10, { rx: Math.PI / 2 }), ...[-34, 34].map(x => p(cyl(5, 5, 44, 12), RUST, x, 2, -4)), ...[-18, 0, 18].map(y => p(cushion(12, 3, 4, 1), 0xe8593a, 34, y, -8))], { roughness: 0.45, metalness: 0.3 });
export function bison() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const W = 62;
    body.add(smooth('bison.body', () => {
        const out = [p(cushion(W * 2, 74, 200, 9, 1), BLUE, 0, 90, -26), p(cushion(W * 2 + 4, 9, 204, 3), CREAM, 0, 98, -26), p(cushion(W * 2 - 10, 20, 214, 5), NAVY, 0, 50, -24), p(profile([[-60, 0], [60, 0], [70, 34], [-70, 34]], 116, 2), BLUE, 0, 126, -34), p(cushion(146, 4, 122, 2), NAVY, 0, 161, -34)]; // the tank on top leans out
        for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) out.push(p(cushion(3, 26, 5, 1.2), NAVY, s * (W + 1), 74, -108 + k * 13)); out.push(p(cushion(3, 44, 60, 2), 0x3a74bd, s * (W + 1), 86, 16), p(cyl(9, 9, 3, 20), YELLOW, s * (W + 2), 70, -20, { rz: Math.PI / 2 }), p(cyl(16, 16, 3, 24), YELLOW, s * (W + 2), 92, -52, { rz: Math.PI / 2 }), p(cyl(4, 4, 5, 12), DARK, s * (W + 3), 92, -52, { rz: Math.PI / 2 }), p(new THREE.TorusGeometry(1, 0.04, 6, 30), DARK, s * (W + 3.4), 81, -36, { ry: Math.PI / 2, sx: 30, sy: 25, sz: 30, rz: 0 })); }
        // The cab: a frame round glass, a roof like a cap; a face on its front, which is the point of him
        out.push(p(cushion(92, 10, 56, 4), BLUE, 0, 126, 86), p(cushion(84, 52, 50, 7), 0x9fc7d6, 0, 156, 86), p(cushion(100, 13, 66, 6, 2), CREAM, 0, 188, 86)); for (const x of [-43, 43]) for (const z of [61, 111]) out.push(p(cushion(5, 54, 5, 1.6), BLUE, x, 156, z)); out.push(p(cushion(4, 52, 4, 1.4), BLUE, 0, 156, 112));
        for (const s of [-1, 1]) out.push(p(cushion(30, 6, 3, 1.6), NAVY, s * 22, 176, 113.4, { rz: s * 0.36 }), p(tube([[s * 44, 190, 88], [s * 66, 192, 90], [s * 80, 204, 92], [s * 82, 218, 92]], 6.5, 12, 12), CREAM), p(new THREE.ConeGeometry(6.5, 22, 12), 0x5a4a3a, s * 80.5, 228, 92, { rz: s * 0.12 })); // his eyebrows, and a bison's horns on the roof
        out.push(p(cushion(100, 34, 16, 5), BLUE, 0, 128, 96), ...[-24, -12, 0, 12, 24].map(x => p(cushion(5, 22, 4, 1.4), DARK, x, 127, 105)), p(cushion(76, 48, 46, 5), NAVY, 0, 66, 90, { rx: 0.35 })); // the throat, down to the header
        for (let k = 0; k < 6; k++) out.push(p(cushion(20, 3, 9, 1), STEEL, 72, 46 + k * 15, 84)); for (const z of [79, 90]) out.push(p(cyl(1.4, 1.4, 98, 8), YELLOW, 82, 88, z)); // the ladder
        out.push(p(cyl(5, 5, 40, 14), RUST, 40, 182, -110), p(cyl(6.6, 6.6, 6, 14), DARK, 40, 203, -110, { rz: 0.2 }), p(cushion(96, 66, 44, 7), BLUE, 0, 104, -136), p(cushion(98, 26, 38, 6), NAVY, 0, 52, -142), p(cushion(70, 6, 30, 2), STEEL, 0, 38, -168, { rx: 0.5 })); return out;
    }));
    const header = new THREE.Group(), [hw] = BISON.header; header.position.set(0, 34, 104); body.add(header);
    header.add(smooth('bison.header', () => { const out = [p(profile([[-30, -24], [34, -30], [40, -26], [-22, -18], [-26, 26], [-34, 26]], hw * 2, 1), RED, 0, 0, 34, { ry: -Math.PI / 2 }), p(cyl(9, 9, hw * 2 - 12, 16), STEEL, 0, -10, 22, { rz: Math.PI / 2 })]; for (const s of [-1, 1]) { out.push(p(profile([[-34, -30], [44, -32], [74, -28], [40, 6], [-10, 32], [-34, 30]], 7, 1.6), RED, s * hw, 0, 34, { ry: -Math.PI / 2 })); for (let k = 0; k < 11; k++) out.push(p(new THREE.TorusGeometry(12, 2, 6, 16, Math.PI * 1.7), STEEL, s * (16 + k * 11), -10, 22, { ry: Math.PI / 2 + s * 0.4 })); } for (let k = 0; k < 23; k++) out.push(p(new THREE.ConeGeometry(2.6, 16, 6), 0xd8dde2, -hw + 7 + k * 11.8, -27, 80, { rx: Math.PI / 2 })); return out; }));
    const reel = hung(header, still(smooth('bison.reel', () => { const out = [p(cyl(4, 4, hw * 2 - 8, 12), YELLOW, 0, 0, 0, { rz: Math.PI / 2 })]; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, y = Math.cos(a) * 32, z = Math.sin(a) * 32; out.push(p(cushion(hw * 2 - 12, 5, 5, 1.4), YELLOW, 0, y, z)); for (const x of [-hw + 10, -44, 44, hw - 10]) out.push(p(cyl(1.8, 1.8, 32, 6), YELLOW, x, y / 2, z / 2, { rx: a })); for (let j = 0; j < 14; j++) out.push(p(cyl(0.8, 0.8, 13, 5), STEEL, -hw + 14 + j * 19, y - 7, z)); } return out; })), 0, 18, 56); reel.userData.noHit = true; // open bars: a shell goes through between them
    const wheels = [[-84, 46, 46, 'f', 46, 32], [84, 46, 46, 'f', 46, 32], [-66, 27, -112, 'r', 27, 20], [66, 27, -112, 'r', 27, 20]].map(([x, y, z, key, r, w]) => Object.assign(hung(root, still(wheel(`bison.${key}`, r, w, YELLOW, 18)), x, y, z), { r }));
    const pipe = new THREE.Group(); hung(body, pipe, ...BISON.pipe); pipe.add(still(smooth('bison.pipe', () => [p(cyl(11, 11, 20, 18), CREAM, 0, -4), p(cyl(8, 8, 132, 16), YELLOW, 0, 5, 62, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(9, 2, 8, 22), DARK, 0, 5, 30), p(new THREE.TorusGeometry(9, 2, 8, 22), DARK, 0, 5, 92), p(cyl(9, 12, 22, 16), DARK, 0, -4, 130)]))); pipe.rotation.y = Math.PI;
    const beacon = hung(body, still(new THREE.Mesh(new THREE.CylinderGeometry(5, 6.4, 11, 16), new THREE.MeshBasicMaterial({ color: 0xff9a1e }))), 0, 200, 78);
    return { root, body, header, reel, wheels, pipe, beacon };
}
/** Where grain leaves the pipe, in its own frame. */
export const SPOUT = Object.freeze([0, -16, 130]);
