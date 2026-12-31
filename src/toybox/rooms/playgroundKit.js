/**
 * The playground's equipment, forty years old and painted over every spring: steel pipe with the rust coming through, planks worn pale
 * where children sit, tyres in what paint was left. Drawn over the solids of toybox/places.js, which it follows to the unit.
 *
 *   buildKit(group, map)   the slide, swings, merry-go-round, climbing frame, tyres, bench and sandpit; gives each of `map.movers` its mesh
 *   worn                   what playgroundYard.js paints its pipes with as well
 *
 * Every y is measured from the grass. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { CHROME, CLOTH, CONCRETE, GLASS, LAMP, MATT, METAL, P, PLAIN, PLASTIC, RUBBER, WOOD, around, at, ball, bar, boxAt, brick, lookMaterial, look, pipe, sheet, slabX, slabZ, smooth, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';
import { mix, noise, rounded } from '../../entities/looks/creature.js';

const F = groundLevel, TAU = Math.PI * 2, SIDES = [-1, 1];
const RED = 0xd8402f, BLUE = 0x2f74c0, YELLOW = 0xf0b52e, GREEN = 0x3f9a55, CREAM = 0xf4ead2, GOLD = 0xdfa93c, STEEL = 0xb4bec6, RUST = 0x8a4a28, OAK = 0xa9794a, PALE = 0xcfae80, INK = 0x24262c, CEMENT = 0xa39d92, SAND = 0xe2c78e;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat(Infinity);

// --- Paint ---------------------------------------------------------------------------------------------------------------------------
/** Paint on steel: sun-bleached in patches, chipped down to rust, the more the nearer to the ground. */
export const worn = (c, under = RUST, k = 1) => smooth(p => {
    const chip = noise(p, 5) * 0.6 + noise([p[2], p[0], p[1]], 13) * 0.5, low = Math.max(0, 1 - p[1] / 46) * 0.35;
    return mix(mix(c, 0xffffff, 0.13 * Math.max(0, noise(p, 60))), under, Math.max(0, chip + low - 0.56) * 5 * k);
});
/** Bare or painted wood, its grain along the axis `along`; `c` over `under`. */
const grain = (c, under = PALE, along = 0, k = 1) => smooth(p => mix(c, under, k * Math.max(0, 0.32 + 0.4 * Math.sin(p[(along + 1) % 3] * 1.4 + noise([p[0] / 4, p[1] / 4, p[2] / 4], 5) * 3) + 0.35 * noise(p, 21))));
/** An upright pipe from y0 to y1 with rings enough for its paint to flake in. */
const pole = (x, z, r, y0, y1, seg = 14) => new THREE.CylinderGeometry(r, r, y1 - y0, seg, Math.max(1, Math.round((y1 - y0) / 13))).translate(x, (y0 + y1) / 2, z);
/** A pipe lying from a to b, likewise. */
const rod = (a, b, r, seg = 12) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return pipe([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], r, seg, Math.max(2, Math.round(len / 13))); };
const board = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 16)), 1, Math.max(1, Math.round(d / 16))).translate(x, y, z);
const footing = (x, z, r) => P(at(turned([[r + 11, -2], [r + 10, 2.4], [r + 3, 4.4], [r, 4.6]], 18), x, 0, z), CEMENT, CONCRETE);
const bolt = (x, y, z, axis = 'Z', r = 2.2) => P(at((axis === 'X' ? tubeX : axis === 'Y' ? tubeY : tubeZ)(r, r, 2, 6), x, y, z), STEEL, METAL);
/** Turned about the upright and set down: a piece modelled round the origin. */
const stand = (parts, x, y, z, ry = 0) => parts.flat(Infinity).map(q => ({ ...q, geo: q.geo.rotateY(ry).translate(x, y, z) }));

function mesh(parts, opts) {
    const m = new THREE.Mesh(look(parts, { tile: 40, ...opts }), lookMaterial());
    m.castShadow = m.receiveShadow = true;
    return m;
}

// --- The slide ---------------------------------------------------------------------------------------------------------------------------
function slide({ x, z0, z1, y0, y1, w }) {
    const out = [], H = w / 2, Y = t => y0 + (y1 - y0) * t + 8 + 9 * Math.max(0, (t - 0.86) / 0.14) ** 2, Z = t => z0 + (z1 - z0) * t;
    for (const lx of [x - 45, x + 45]) for (const lz of [105, 205]) { out.push(P(pole(lx, lz, 9, 0, 330), worn(BLUE), PLASTIC), footing(lx, lz, 9), P(at(ball(10, 1, 0.6, 1), lx, 331, lz), YELLOW, PLASTIC)); for (const y of [196, 262]) out.push(P(at(tubeY(10.6, 10.6, 9, 16), lx, y, lz), STEEL, METAL)); }
    // The chute: a steel trough, polished by forty years of trousers, in a red frame
    const cross = u => { const a = u * 2 - 1, k = Math.max(0, (Math.abs(a) - 0.72) / 0.28); return [Math.sign(a) * (Math.min(Math.abs(a) / 0.72, 1) * (H - 5) + k * 4), k * k * 24]; };
    const steel = smooth(p => mix(0xdfe6ea, 0x8b959c, 0.35 + 0.35 * noise([p[0] * 2.4, p[1] * 0.3, p[2] * 0.3], 9) + 0.5 * Math.max(0, (Math.abs(p[0] - x) - 24) / 16)));
    sheet((u, v) => { const [dx, up] = cross(u), t = v * 1.02 - 0.01; return [x + dx, Y(t) + up, Z(t)]; }, 12, 26).forEach(g => out.push(P(g, steel, CHROME)));
    for (const s of SIDES) {
        out.push(P(pipe(range(9, i => i).map(i => { const t = i / 8 * 1.02 - 0.01; return [x + s * (H + 1), Y(t) + 25, Z(t)]; }), 4.4, 10, 26), worn(RED), PLASTIC));
        sheet((u, v) => [x + s * (H + 1.5), Y(v) - 9 + u * 32, Z(v)], 2, 22).forEach(g => out.push(P(g, worn(YELLOW), PLASTIC)));
        out.push(P(rod([x + s * (H - 4), 0, -60], [x + s * (H - 4), Y(0.53) - 6, -60], 5), worn(BLUE), PLASTIC), footing(x + s * (H - 4), -60, 5));
    }
    for (const t of [0.2, 0.4, 0.6, 0.8]) { out.push(P(boxAt(w - 14, 1, 2.4, x, Y(t) + 0.7, Z(t)), 0x7d868c, METAL)); for (const s of SIDES) out.push(bolt(x + s * 26, Y(t) + 1, Z(t) - 6, 'Y', 1.8), bolt(x + s * (H + 3), Y(t) + 6, Z(t), 'X', 2.6)); }
    // The deck, planks with gaps; the walls, planks with a round window; the ladder
    for (let i = 0; i < 7; i++) out.push(P(board(110, 9, 15.6, x, 206, 104 + i * 17), grain(mix(OAK, PALE, i % 3 * 0.25), 0x7c6248), WOOD));
    out.push(P(boxAt(112, 7, 6, x, 199, 98), OAK, WOOD), P(boxAt(112, 7, 6, x, 199, 212), OAK, WOOD));
    for (const s of SIDES) { const px = x + s * 50; for (let i = 0; i < 6; i++) out.push(P(slabX([[104 + i * 17, 212], [118.6 + i * 17, 212], [118.6 + i * 17, 268 + 5 * Math.sin((i + 0.5) / 6 * Math.PI)], [104 + i * 17, 268 + 5 * Math.sin((i + 0.5) / 6 * Math.PI)]], 4.5, 1).translate(px, 0, 0), grain([GREEN, 0x4faa60][i % 2], PALE, 1, 0.8), WOOD)); for (const y of [222, 256]) out.push(P(boxAt(3, 8, 104, px - s * 3.4, y, 155), OAK, WOOD)); out.push(P(at(new THREE.TorusGeometry(15, 3, 8, 24).rotateY(Math.PI / 2), px + s * 2.4, 243, 155), YELLOW, PLASTIC), P(at(tubeX(13, 13, 1, 24), px + s * 2.6, 243, 155), 0x24485a, GLASS)); }
    for (const s of SIDES) out.push(P(pipe([[x + s * 27, 0, 260], [x + s * 27, 100, 238], [x + s * 27, 204, 217], [x + s * 27, 246, 211], [x + s * 27, 262, 202]], 4, 10, 26), worn(BLUE), PLASTIC), footing(x + s * 27, 260, 4));
    for (let i = 0; i < 7; i++) { const y = 24 + i * 27; out.push(P(rod([x - 28, y, 255 - y * 0.206], [x + 28, y, 255 - y * 0.206], 3.6), smooth(p => mix(YELLOW, STEEL, 1.2 - Math.abs(p[0] - x) / 14)), PLASTIC)); } // (worn to the steel in the middle, where feet go)
    // The roof: overlapping boards on both sides, their ends uneven, a gable with a sun on it
    const rise = 62, half = 82, a = Math.atan2(rise, half), L = Math.hypot(rise, half) + 12;
    for (const s of SIDES) for (let i = 0; i < 6; i++) { const d = (i + 0.5) / 6 * L; out.push(P(board(L / 6 + 5, 3.6, 164 + (i * 7) % 5, 0, 0, 0).rotateZ(-s * (a - 0.06)).translate(x + s * Math.cos(a) * d, 400 - Math.sin(a) * d + 2, 155), grain(mix(0xc8382c, 0x9f2b24, (i * 5) % 4 / 4), 0xd98a6a, 2, 0.7), WOOD)); }
    for (const s of SIDES) { const z = 155 + s * 74; out.push(P(slabZ([[-72, 337], [72, 337], [0, 392]], 4, 1).translate(x, 0, z), grain(YELLOW, PALE, 1, 0.7), WOOD), P(at(tubeZ(13, 13, 2, 24), x, 355, z + s * 3), RED, PLASTIC)); for (let k = 0; k < 8; k++) out.push(P(brick(3, 8, 2, 0, 19, 0, 0.5).rotateZ(k * TAU / 8).translate(x, 355, z + s * 3), RED, PLASTIC)); }
    out.push(P(at(tubeZ(4, 4, 168, 10), x, 402, 155), 0x7e231d, WOOD), P(boxAt(130, 12, 8, x, 329, 88), OAK, WOOD), P(boxAt(130, 12, 8, x, 329, 222), OAK, WOOD)); for (const s of SIDES) out.push(P(boxAt(8, 12, 134, x + s * 61, 329, 155), OAK, WOOD));
    return out;
}

// --- The swings ----------------------------------------------------------------------------------------------------------------------------
function swings(movers) {
    const out = [];
    for (const x of [230, 590]) {
        for (const z of [210, 330]) out.push(P(pole(x, z, 11, 0, 301, 16), worn(GREEN), PLASTIC), footing(x, z, 11), P(at(ball(11, 1, 0.6, 1), x, 301, z), GREEN, PLASTIC), P(at(tubeY(12.6, 12.6, 14, 18), x, 286, z), STEEL, METAL));
        out.push(P(rod([x, 301, 200], [x, 301, 340], 9), worn(GREEN), PLASTIC), P(rod([x, 92, 210], [x, 92, 330], 5), worn(GREEN), PLASTIC));
        const s = x < 400 ? 1 : -1; for (const z of [262, 278]) out.push(P(rod([x, 240, z < 270 ? 214 : 326], [x + s * 40, 298, z], 4), worn(GREEN), PLASTIC)); out.push(P(at(tubeX(13, 13, 16, 18), x, 301, 270), STEEL, METAL), bolt(x, 301, 256, 'Z', 3), bolt(x, 301, 284, 'Z', 3));
    }
    out.push(P(rod([210, 301, 270], [610, 301, 270], 9.6, 16), worn(GREEN), PLASTIC)); for (const s of SIDES) out.push(P(at(tubeX(10.4, 10.4, 4, 18), 410 + s * 201, 301, 270), INK, RUBBER));
    for (const { x, top } of movers) for (const s of SIDES) out.push(P(at(tubeX(11.4, 11.4, 7, 18), x + s * 24, 301, 270), STEEL, METAL), P(at(new THREE.TorusGeometry(4, 1.3, 6, 12), x + s * 24, top - 2, 270), STEEL, METAL));
    return out;
}
/** A seat on its two chains, the origin where they hang. */
function seat({ length: L }, k) {
    const out = [], n = Math.round((L - 14) / 7.4);
    for (const s of SIDES) for (let i = 0; i <= n; i++) { const g = new THREE.TorusGeometry(2.7, 0.85, 4, 8).scale(1, 1.75, 1); if (i % 2) g.rotateY(Math.PI / 2); out.push(P(at(g, s * 24, -5 - i * 7.4, 0), i % 5 ? 0xaab4bb : 0x9a7a5c, METAL)); }
    if (k) { // a belt of rubber, sagging
        sheet((u, v) => [(u - 0.5) * 54, -L + 12 * Math.abs(u * 2 - 1) ** 2.4 - 2, (v - 0.5) * 24], 14, 2).forEach(g => out.push(P(g, 0x32353b, RUBBER))); for (const e of SIDES) out.push(P(pipe([-7, -3, 3, 7].map((_, i) => [(i / 3 - 0.5) * 54, -L + 12 * Math.abs(i / 1.5 - 1) ** 2.4 - 2, e * 12]), 1.6, 6, 14), 0x202226, RUBBER)); for (const s of SIDES) out.push(P(slabZ([[-3, -11], [3, -11], [1, 3], [-1, 3]], 10, 1).translate(s * 25, -L + 18, 0), STEEL, METAL));
    } else { // a plank, painted red, with two pale patches where one sits
        out.push(P(brick(56, 5, 26, 0, -L, 0, 1.4), RED, WOOD), P(new THREE.BoxGeometry(50, 0.8, 21, 14, 1, 6).translate(0, -L + 2.6, 0), smooth(p => mix(RED, PALE, 1.35 - Math.hypot(p[0] / 18, p[2] / 9))), WOOD));
        for (const s of SIDES) out.push(P(boxAt(4, 1.4, 30, s * 24, -L - 3, 0), STEEL, METAL), P(at(new THREE.TorusGeometry(12.5, 1.2, 5, 12, Math.PI).rotateY(Math.PI / 2), s * 24, -L + 1, 0), STEEL, METAL));
    }
    return out;
}

// --- The merry-go-round ------------------------------------------------------------------------------------------------------------------------
const GORES = 16;
/** All of it that turns: the floor, the pole with its mirrors, the roof with its lamps. Origin on the ground in the middle. */
function merry(m) {
    const out = [], R = 158;
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 0.94) / 24 * TAU; const pts = [[Math.sin(a) * 15, Math.cos(a) * 15], [Math.sin(a) * 147, Math.cos(a) * 147], [Math.sin(b) * 147, Math.cos(b) * 147], [Math.sin(b) * 15, Math.cos(b) * 15]]; out.push(P(slabZ(pts, 3, 0.6).rotateX(Math.PI / 2).translate(0, 20.4, 0), grain(i % 2 ? 0xb98a58 : 0xa87848, 0x7a5a3c, 0, 0.6), WOOD)); }
    out.push(P(at(new THREE.TorusGeometry(148, 3, 8, 64).rotateX(Math.PI / 2), 0, 20, 0), GOLD, METAL));
    // The pole: eight faces, mirrors and painted panels by turns, in gold mouldings
    out.push(P(at(turned([[24, 21], [25, 27], [18, 31], [15, 34]], 24), 0, 0, 0), GOLD, METAL), P(at(tubeY(13.4, 13.4, 170, 8).rotateY(Math.PI / 8), 0, 118, 0), CREAM, PLASTIC));
    around(8, a => boxAt(8, 58, 1.2, 0, 84, 12.9), 'Y').forEach((g, i) => out.push(P(g, i % 2 ? 0xbfd8e2 : [RED, BLUE, GREEN, 0xb0528c][i / 2], i % 2 ? CHROME : PLASTIC))); around(8, () => boxAt(8, 50, 1.2, 0, 148, 12.9), 'Y').forEach((g, i) => out.push(P(g, i % 2 ? [BLUE, RED, 0xb0528c, GREEN][(i - 1) / 2] : 0xbfd8e2, i % 2 ? PLASTIC : CHROME)));
    for (const y of [52, 116, 176]) out.push(P(at(turned([[14, -3], [17, -1.5], [17, 1.5], [14, 3]], 24), 0, y, 0), GOLD, METAL));
    // The roof: gores of canvas that sag between the ribs, a valance in scallops, a lamp on every rib
    for (let i = 0; i < GORES; i++) {
        const c = i % 2 ? CREAM : RED, A = u => (i + u) / GORES * TAU, dirty = smooth(p => mix(c, 0x9a8a70, 0.18 + 0.22 * noise(p, 30)));
        sheet((u, v) => { const r = 8 + v * (R - 8), y = 250 - 38 * v ** 0.8 - 5 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 1.2; return [Math.sin(A(u)) * r, y, Math.cos(A(u)) * r]; }, 4, 6).forEach(g => out.push(P(g, dirty, CLOTH)));
        sheet((u, v) => [Math.sin(A(u)) * (R + 1 + v * 2), 212 - v * (9 + 9 * Math.sin(u * Math.PI)), Math.cos(A(u)) * (R + 1 + v * 2)], 6, 2).forEach(g => out.push(P(g, i % 2 ? RED : CREAM, CLOTH)));
        const s = Math.sin(A(0)), k = Math.cos(A(0)); out.push(P(bar([s * 14, 205, k * 14], [s * R, 207, k * R], 2.6, 2.6, 6), OAK, WOOD), P(at(ball(4.2, 1, 1.2, 1, 8, 6), s * (R + 4), 209, k * (R + 4)), 0xffe2a0, LAMP), P(at(tubeY(2.6, 3.4, 4, 8), s * (R + 4), 215, k * (R + 4)), GOLD, METAL));
    }
    out.push(P(at(new THREE.TorusGeometry(R, 3.4, 8, 64).rotateX(Math.PI / 2), 0, 212, 0), GOLD, METAL), P(turned([[0, 246], [16, 246], [18, 250], [9, 255], [6, 260], [11, 266], [12, 272], [8, 279], [2, 284], [1, 296], [0, 297]], 20), GOLD, METAL));
    for (let i = 0; i < m.n; i++) { const a = i / m.n * TAU, x = Math.sin(a) * m.r, z = Math.cos(a) * m.r; out.push(P(bar([x, 22, z], [x, 206, z], 2.4, 2.4, 10), GOLD, METAL)); const twist = []; for (let k = 0; k <= 36; k++) twist.push([x + Math.cos(k * 0.9) * 2.6, 24 + k * 5, z + Math.sin(k * 0.9) * 2.6]); out.push(P(pipe(twist, 0.9, 5, 108), 0xf6d27a, METAL), P(at(turned([[7, 22], [7, 24], [3, 27]], 14), x, 0, z), GOLD, METAL)); }
    return out;
}
/** A wooden horse at a gallop, nose to +z, the origin at its saddle's middle. */
function horse(coat, mane, cloth, k) {
    const out = [], skin = smooth(p => mix(coat, mix(coat, 0x3a2a20, 0.35), 0.35 + 0.5 * noise(p, 13) - p[1] / 40)), hoof = 0x2e2622;
    out.push(P(rounded([{ z: -23, w: 7, top: 5, bottom: -6 }, { z: -17, w: 10.5, top: 9, bottom: -9 }, { z: -6, w: 10, top: 7, bottom: -10 }, { z: 6, w: 10, top: 7, bottom: -11 }, { z: 16, w: 10, top: 10, bottom: -10 }, { z: 22, w: 7, top: 9, bottom: -4 }], { seg: 12 }), skin, PLASTIC));
    out.push(P(pipe([[0, 0, 14], [0, 13, 23], [0, 25, 29], [0, 33, 33]], t => 9 - 4.4 * t, 10, 9), skin, PLASTIC), P(pipe([[0, 35, 29], [0, 34, 36], [0, 29, 43], [0, 25, 48]], t => 6 - 2.2 * t, 10, 8), skin, PLASTIC), P(at(ball(3.7, 0.9, 0.9, 1), 0, 25, 48), mix(coat, 0x5a4038, 0.6), PLASTIC));
    for (const s of SIDES) {
        out.push(P(at(new THREE.ConeGeometry(2, 8, 6).rotateX(-0.2).rotateZ(-s * 0.2), s * 3, 42, 30), skin, PLASTIC), P(at(ball(1.5), s * 4.9, 33.5, 37), 0x120e0c, GLASS), P(at(ball(0.8), s * 2.4, 26, 50.6), 0x2a1a16, MATT));
        const leg = (pts, r) => { out.push(P(pipe(pts, t => r * (1 - 0.55 * t), 8, 8), skin, PLASTIC)); const e = pts.at(-1), b = pts.at(-2), g = tubeY(2.6, 3.6, 5, 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(e[0] - b[0], e[1] - b[1], e[2] - b[2]).normalize())); out.push(P(at(g, ...e), hoof, PLASTIC)); };
        const f = (s > 0) === (k % 2 > 0) ? 0 : 1;
        leg([[s * 6, -3, 16], [s * 6.5, -13, 23 + f * 4], [s * 6.5, -18 + f * 6, 31 + f * 3], [s * 6.5, -28 + f * 10, 30 + f * 10]], 5); leg([[s * 6, -2, -17], [s * 6.8, -13, -19 - f * 3], [s * 6.8, -20, -29 - f * 3], [s * 6.8, -31 + f * 4, -34 - f * 7]], 6);
        out.push(P(pipe([[s * 4.2, 28, 43], [s * 6.4, 21, 27], [s * 5, 15, 9]], 0.7, 5, 12), 0x5a2a1c, RUBBER), P(at(ball(1.5), s * 4, 28, 43), GOLD, METAL), P(pipe([[s * 10, 9, 1], [s * 12, -2, 2], [s * 12, -11, 3]], 0.8, 5, 8), 0x5a2a1c, RUBBER), P(at(new THREE.TorusGeometry(3, 0.8, 5, 10).rotateY(Math.PI / 2), s * 12, -14, 3), GOLD, METAL));
    }
    for (let i = 0; i < 8; i++) { const t = i / 7; out.push(P(pipe([[0, 40 - t * 25, 30 - t * 14], [(i % 2 ? 4 : -4), 39 - t * 26, 24 - t * 13], [(i % 2 ? 7 : -7), 31 - t * 25, 21 - t * 12]], q => 2.6 * (1 - 0.8 * q), 5, 5), mane, PLASTIC)); }
    out.push(P(pipe([[0, 40, 32], [0, 39, 38], [1, 34, 40.5]], q => 2.4 * (1 - 0.8 * q), 6, 8), mane, PLASTIC)); for (const s of [-0.5, 0.4, 0]) out.push(P(pipe([[0, 4, -23], [s * 6, 8, -32], [s * 10, 0, -40], [s * 12, -14, -43]], q => 3.4 * Math.sin(0.5 + q * 2.6), 7, 14), mane, PLASTIC));
    sheet((u, v) => { const a = (u - 0.5) * 3.3; return [Math.sin(a) * 11.2, Math.cos(a) * 9.4 - 1, -8 + v * 21]; }, 14, 2).forEach(g => out.push(P(g, cloth, CLOTH))); for (const z of [-8, 13]) out.push(P(pipe(range(9, i => i).map(i => { const a = (i / 8 - 0.5) * 3.3; return [Math.sin(a) * 11.5, Math.cos(a) * 9.7 - 1, z]; }), 0.9, 5, 20), GOLD, METAL));
    out.push(P(rounded([{ z: -7, w: 6.5, top: 15, bottom: 6 }, { z: -3, w: 6.5, top: 11, bottom: 5 }, { z: 5, w: 5.5, top: 11, bottom: 5 }, { z: 9, w: 3.5, top: 16, bottom: 6 }], { seg: 14 }), 0x7a3a22, PLASTIC), P(at(tubeZ(6.4, 6.6, 3, 16), 0, 31, 42).scale(1, 1, 1), 0x5a2a1c, RUBBER));
    return out;
}

// --- The climbing frame, the tyres, the seesaw ----------------------------------------------------------------------------------------------------
function frame() {
    const out = [], X = [-150, -40, 70], Z = [220, 330, 440];
    X.forEach((x, i) => Z.forEach((z, j) => { const mid = i === 1 && j === 1; out.push(P(pole(x, z, 8, 0, 262), worn(mid ? RED : BLUE), PLASTIC), footing(x, z, 8), P(at(ball(9.4), x, 262, z), worn(YELLOW), PLASTIC)); for (const y of [131, 256]) out.push(P(at(tubeY(10, 10, 15, 16), x, y, z), 0x8d979e, METAL), bolt(x, y + 4, z + 10.4), bolt(x, y - 4, z + 10.4)); }));
    const hand = smooth(p => (p[1] < 200 ? mix(YELLOW, STEEL, 0.9 * Math.max(0, noise(p, 24) + 0.1) + Math.max(0, noise(p, 5) - 0.5) * 2) : worn(YELLOW)(p))); // the lower bars are held the most
    for (const y of [131, 256]) for (let k = 0; k < 3; k++) out.push(P(rod([-150, y, Z[k]], [70, y, Z[k]], 5.6), hand, PLASTIC), P(rod([X[k], y, 220], [X[k], y, 440], 5.6), hand, PLASTIC));
    // Somebody's skipping rope over a bar, and a cardigan forgotten in the warmth of the afternoon
    out.push(P(pipe([[20, 84, 214], [21, 112, 214], [22, 138, 220], [24, 110, 227], [30, 70, 227], [42, 60, 226], [46, 82, 226]], 1.3, 6, 40), 0xe86aa6, PLASTIC), P(pipe([[20, 84, 214], [20, 66, 214]], 2.6, 8, 3), RED, PLASTIC), P(pipe([[46, 82, 226], [47, 64, 227]], 2.6, 8, 3), RED, PLASTIC));
    const knit = smooth(p => mix(0x3f6fb0, 0x2f568c, 0.5 + 0.5 * noise(p, 9))), CREAM = 0xf0e6d0;
    for (const [dz, h] of [[8, 46], [-8, 42]]) for (const [y0, y1, color] of [[0, h - 5, knit], [h - 5, h, CREAM]]) out.push(P(brick(34, y1 - y0, 3.4, -104, 137 - (y0 + y1) / 2, 440 + dz, 1.4), color, CLOTH));
    out.push(P(at(tubeX(9.6, 9.6, 34, 20), -104, 135.5, 440), knit, CLOTH)); for (const y of [126, 114, 102]) out.push(P(at(ball(1.5), -104, y, 450), CREAM, PLASTIC));
    for (const s of SIDES) out.push(P(pipe([[-104 + s * 17, 137, 440], [-104 + s * 21, 126, 448], [-104 + s * 20, 104, 449], [-104 + s * 24, 88, 450]], t => 4.8 - t, 10, 16), knit, CLOTH), P(pipe([[-104 + s * 24, 88, 450], [-104 + s * 25, 82, 450]], 4.3, 10, 3), CREAM, CLOTH));
    return out;
}
function tyres({ at: list, r, thick, heading }) {
    const out = [], q = thick;
    list.forEach(([x, z], i) => {
        const c = [RED, YELLOW, BLUE][i], black = 0x2b2d31;
        const paint = smooth(p => mix(c, black, Math.max(0, noise(p, 9) * 0.7 + noise([p[2], p[1], p[0]], 27) * 0.6 - 0.1 + Math.max(0, 0.5 - p[1] / 60)) * 3));
        const turn = g => g.rotateX(Math.PI / 2).rotateY(heading).translate(x, r, z), lay = g => g.rotateY(heading).translate(x, r, z);
        out.push(P(turn(turned([[r - q + 3, -q * 0.7], [r - q, -q * 0.86], [r - q * 0.6, -q], [r, -q * 1.06], [r + q * 0.55, -q * 0.96], [r + q * 0.9, -q * 0.72], [r + q * 0.94, 0], [r + q * 0.9, q * 0.72], [r + q * 0.55, q * 0.96], [r, q * 1.06], [r - q * 0.6, q], [r - q, q * 0.86], [r - q + 3, q * 0.7], [r - q * 0.55, 0], [r - q + 3, -q * 0.7]], 52)), paint, RUBBER));
        for (let k = 0; k < 44; k++) for (const s of SIDES) out.push(P(lay(boxAt(6.6, 3.6, 10, 0, r + q * 0.97, s * 6.6).rotateZ((k + (s > 0 ? 0.5 : 0)) / 44 * TAU)), paint, RUBBER));
        for (const s of SIDES) for (const rr of [r - 8, r + 5]) out.push(P(lay(new THREE.TorusGeometry(rr, 1, 5, 44).translate(0, 0, s * q * 1.02)), paint, RUBBER));
    });
    return out;
}
/** The seesaw's board, its origin on the axle. */
function seesaw() {
    const out = [...range(8, i => [P(board(31.25, 7, 30, (i - 3.5) * 31.25, 0, 0), smooth(p => mix(i % 2 ? CREAM : RED, PALE, Math.max(0, noise(p, 8) * 0.8 + 0.1 + (Math.abs(p[0]) > 84 ? 0.5 : 0) - Math.abs(p[2]) / 30))), WOOD)]), P(tubeZ(6, 6, 38, 16), STEEL, METAL)];
    for (const s of SIDES) out.push(P(brick(30, 5, 28, s * 104, 6, 0, 2), GREEN, PLASTIC), P(pipe([[s * 80, 2, -11], [s * 78, 20, -11], [s * 78, 25, -6], [s * 78, 25, 6], [s * 78, 20, 11], [s * 80, 2, 11]], 2, 8, 30), worn(BLUE), PLASTIC), ...SIDES.map(k => P(at(tubeZ(3, 3, 6, 10), s * 78, 25, k * 4), INK, RUBBER)), ...[92, 114].map(x => bolt(s * x, 8.8, 0, 'Y')));
    return out;
}
function seesawFoot() {
    const out = []; for (const s of SIDES) for (const k of SIDES) out.push(P(bar([k * 19, 0, s * 17], [0, 40, s * 16], 3.4, 3.4, 10), worn(BLUE), PLASTIC)); out.push(P(boxAt(46, 4, 42, 0, 1, 0), CEMENT, CONCRETE));
    for (const s of SIDES) out.push(P(new THREE.TorusGeometry(15, 6, 8, 18, Math.PI).rotateY(Math.PI / 2).translate(s * 112, 0, 0), 0x2b2d31, RUBBER)); // what it lands on
    return out;
}

// --- The bench and what lies about ------------------------------------------------------------------------------------------------------------------
function bench() {
    const out = [], iron = 0x2f4a3a;
    for (let i = 0; i < 4; i++) out.push(P(board(12.6, 5, 224, 637 + i * 15, 51.5 - (i === 0 ? 1.5 : 0), -60), grain([0xb07c46, 0xa87242, 0xb98a54, 0xa36c3c][i], 0xd8bc90, 2), WOOD)); for (let i = 0; i < 3; i++) out.push(P(board(4, 15, 224, 0, 0, 0).rotateZ(-0.12).translate(688 + i * 2.2, 78 + i * 19, -60), grain([0xb07c46, 0xb98a54, 0xa36c3c][i], 0xd8bc90, 2), WOOD));
    for (const z of [-150, 30]) { out.push(P(pipe([[634, 0, z], [640, 14, z], [646, 30, z], [640, 46, z]], 3.6, 8, 18), iron, METAL), P(pipe([[694, 0, z], [684, 20, z], [686, 46, z], [692, 80, z], [698, 124, z]], 3.8, 8, 30), iron, METAL), P(pipe([[638, 47, z], [660, 46, z], [688, 46, z]], 3.4, 8, 10), iron, METAL), P(pipe([[646, 28, z], [662, 18, z], [676, 24, z], [668, 34, z], [660, 28, z]], 2.2, 7, 30), iron, METAL), P(pipe([[688, 82, z], [664, 84, z], [642, 78, z], [636, 68, z], [642, 62, z], [648, 68, z]], 3, 8, 34), iron, METAL)); for (const x of [636, 692]) out.push(P(boxAt(20, 3, 12, x, 1, z), CEMENT, CONCRETE)); }
    // A jar of the jam that begins it all, with its spoon; a satchel; a book left open
    out.push(...stand([P(turned([[0, 0], [7, 0], [8, 2], [8, 13], [6, 16], [6, 18], [5.2, 18], [5, 14], [0, 14]], 20), 0x8c1428, GLASS), P(at(tubeY(6.8, 6.8, 3, 20), 13, 1.5, 6), GOLD, METAL), P(pipe([[2, 8, 0], [5, 20, 1], [8, 27, 2]], 0.8, 6, 10), STEEL, CHROME)], 652, 54, -10), P(at(ball(9, 1.3, 0.12, 1), 648, 54.4, 4), 0x9c1830, GLASS));
    out.push(...stand([P(brick(30, 34, 15, 0, 17, 0, 4), 0x9a4a2a, RUBBER), P(brick(31, 18, 17, 0, 26, 0.6, 3), 0xb05a32, RUBBER), ...SIDES.flatMap(s => [P(boxAt(4, 14, 1.6, s * 8, 19, 9), 0x5a2a1c, RUBBER), P(boxAt(5, 4, 1.8, s * 8, 14, 9.6), GOLD, METAL)]), P(pipe([[-6, 34, 0], [0, 41, 0], [6, 34, 0]], 1.4, 6, 10), 0x5a2a1c, RUBBER)], 676, 0, 82, -1.2));
    out.push(...stand(SIDES.flatMap(s => [P(boxAt(15, 1.4, 20, s * 7.6, 0.8, 0).rotateZ(s * 0.08), 0x2f6a8a, PLASTIC), P(boxAt(14, 2, 18.6, s * 7.2, 2.2, 0).rotateZ(s * 0.08), 0xf4eedc, MATT), ...range(5, i => [P(boxAt(9, 0.2, 0.8, s * 7.2, 3.9, -6 + i * 3), 0x6a6458, PLAIN)])]), 660, 54, -126, 0.5));
    return out;
}
function sandpit(x, z) {
    const out = [], W = 100, D = 80;
    for (const s of SIDES) { out.push(P(board(2 * W + 16, 14, 12, x, 6, z + s * D), grain([0xc07a44, 0x5f9a58][(s + 1) / 2], PALE), WOOD), P(board(12, 14, 2 * D, x + s * W, 6, z), grain([0x4a80b8, 0xd0a040][(s + 1) / 2], PALE, 2), WOOD)); for (const k of SIDES) out.push(P(at(tubeY(9, 9, 17, 14), x + s * W, 7, z + k * D), OAK, WOOD)); }
    out.push(P(new THREE.PlaneGeometry(2 * W - 10, 2 * D - 10, 40, 32).rotateX(-Math.PI / 2).translate(x, 6, z), smooth(p => mix(SAND, 0xc4a468, 0.4 + 0.5 * noise(p, 11))), CONCRETE)); const heap = out.at(-1).geo.attributes.position; for (let i = 0; i < heap.count; i++) heap.setY(i, 5 + 2.4 * noise([heap.getX(i), 0, heap.getZ(i)], 17) + 13 * Math.exp(-(((heap.getX(i) - x + 45) ** 2 + (heap.getZ(i) - z - 25) ** 2) / 620))); out.at(-1).geo.computeVertexNormals();
    const put = (parts, dx, dz, ry = 0) => out.push(...stand(parts, x + dx, 6, z + dz, ry));
    for (const [dx, dz, n] of [[20, 30, 6], [46, 36, 8], [34, 8, 5], [62, 12, 6]]) put([P(turned([[13, 0], [10.6, 11], [9.6, 12], [0, 12.4]], n * 4), 0xd2b276, CONCRETE), ...around(n, () => at(ball(3.4, 1, 1, 0.6, 8, 6), 0, 11, 7)).map(g => P(g, 0xd9bb80, CONCRETE))], dx, dz); // sand cakes, straight out of the mould
    put([P(turned([[0, 1], [9, 1], [12, 18], [13.4, 18.4], [13.4, 20], [11.4, 20], [8.6, 3]], 22), RED, PLASTIC), P(at(new THREE.TorusGeometry(12.4, 0.9, 6, 20, Math.PI).rotateX(1.2), 0, 19, 0), CREAM, PLASTIC)], -8, -36);
    put([P(slabZ([[-6, 0], [6, 0], [5, 13], [-5, 13]], 1.6, 0.5).rotateX(-1.3).translate(0, 3, 0), BLUE, PLASTIC), P(pipe([[0, 3, 11], [0, 6, 26], [0, 9, 38]], 1.7, 8, 8), YELLOW, PLASTIC), P(at(tubeX(1.7, 1.7, 10, 8), 0, 9, 39), YELLOW, PLASTIC)], 26, -30, 0.8);
    put([P(brick(16, 5, 34, 0, 7, 0), 0x3a3f45, PLASTIC), P(brick(16, 13, 11, 0, 15, 11), GREEN, PLASTIC), P(boxAt(13, 6, 0.6, 0, 17.4, 16.8), 0xbfe3f2, GLASS), P(slabX([[-17, 9], [3, 9], [5, 20], [-20, 20]], 17, 1), YELLOW, PLASTIC), P(at(ball(8, 1, 0.5, 1.1), 0, 19, -7), SAND, CONCRETE), ...SIDES.flatMap(s => [-10, 11].map(q => P(at(tubeX(5.4, 5.4, 4, 16), s * 8.6, 5, q), 0x1f2124, RUBBER)))], -52, -42, 2.1);
    return out;
}
/** A football of leather, five- and six-sided patches. */
function football(x, z) {
    const g = new THREE.IcosahedronGeometry(11, 3), spots = new THREE.IcosahedronGeometry(1, 0).attributes.position, v = new THREE.Vector3(), c = [];
    for (let i = 0; i < spots.count; i++) c.push(new THREE.Vector3().fromBufferAttribute(spots, i));
    return [P(at(g, x, 11, z), p => { v.set(p[0] - x, p[1] - 11, p[2] - z).normalize(); return c.some(q => q.dot(v) > 0.935) ? 0x26262a : 0xf0ece0; }, PLASTIC)];
}

export function buildKit(group, map) {
    const [left, right, round] = map.movers, { x: rx, z: rz } = round;
    const set = m => { m.position.y = F; group.add(m); return m; }, dirt = [0, 34, 0x8a7650];
    set(mesh([slide(map.slide), swings([left, right])], { dirt })).name = 'kit.a'; set(mesh([frame(), tyres(map.tyres), bench(), sandpit(700, 575), football(-250, -90), stand(seesawFoot(), -560, 0, -430, 0.5)], { dirt })).name = 'kit.b';
    const skirt = [P(turned([[0, 18], [146, 18], [150, 16], [151, 3], [156, 2], [156, 0]], 48), RED, PLASTIC), ...around(16, () => brick(46, 9, 2, 0, 10, 150.4, 0.8)).map((g, i) => P(g, [CREAM, YELLOW, BLUE, CREAM][i % 4], PLASTIC)), ...around(16, () => at(tubeZ(3, 3, 2, 14), 0, 10, 152)).map(g => P(g, GOLD, METAL))]; set(mesh(stand(skirt, rx, 0, rz), { dirt }));
    [left, right].forEach((m, k) => { m.mesh = mesh(seat(m, k)); m.mesh.position.set(m.x, F + m.top, m.z); group.add(m.mesh); });
    // The merry-go-round turns whole; its horses go up and down besides (playgroundLife.js), about the height they are hit at
    round.mesh = new THREE.Group(); round.mesh.position.set(rx, F, rz); round.mesh.add(mesh(merry(round))); group.add(round.mesh);
    round.horses = [[0xf4ecdc, 0xb98a4a, RED], [0xb8743e, 0x3a2418, BLUE], [0x8d97a0, 0xe8e4da, 0xb0528c], [0xe2b968, 0xf6ecd0, GREEN]].slice(0, round.n).map(([coat, mane, cloth], i) => { const a = i / round.n * TAU, h = mesh(horse(coat, mane, cloth, i)); h.position.set(Math.sin(a) * round.r, round.y, Math.cos(a) * round.r); h.rotation.y = a + Math.PI / 2; round.mesh.add(h); return h; });
    map.seesaw = mesh(seesaw()); map.seesaw.rotation.set(0, 0.5, 0, 'YXZ'); map.seesaw.position.set(-560, F + 40, -430); group.add(map.seesaw);
}
