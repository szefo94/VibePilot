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
 *   pebble, wad, shotLead   thrown shots (toys.js ownShot)
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU, smooth as kit } from './spaceKit.js';

const WOOD = 0xc08a50, PALE = 0xe2bd84, OAK = 0x8a5c34, RED = 0xd23b2e, CREAM = 0xf5ecd2, WHITE = 0xf8f6ee, BRASS = 0xdba648, STEEL = 0xbfc8cf, DARK = 0x2c3036, YELLOW = 0xf2bd32, ROPE = 0xd8c594;
const smooth = kit('lake'), torus = (r, t, a = 8, b = 26, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- Grandpa's seaplane ---
const blade = s => profile([[0, -2.4], [6, -4.4], [20, -5], [28, -2], [29, 1], [24, 4], [8, 3.4], [0, 2]].map(([x, y]) => [x * s, y * s]), 1.6, 0.4);
const propeller = () => [p(blade(1), WOOD, 0, 0, 0, { rx: 0.3 }), p(blade(-1), WOOD, 0, 0, 0, { rx: -0.3 }), p(cyl(4.4, 4.4, 5, 18), BRASS, 0, 0, 0.6, { rx: Math.PI / 2 }), p(ball(4.2, 16), RED, 0, 0, 3.6), ...[-1, 1].map(s => p(cushion(4, 8.6, 2.2, 0.8), YELLOW, s * 25.5, 0, 0, { rx: s * 0.3 }))];
const windKey = () => [p(cyl(2.2, 2.2, 20, 12), BRASS, 0, -8), p(cushion(6, 5, 4, 1.4), BRASS, 0, 3), ...[-1, 1].map(s => p(torus(7, 2.4, 10, 26), BRASS, s * 8.6, 9, 0)), p(ball(2.6, 12), BRASS, 0, 10)];
const pontoon = () => [p(ball(8, 20), RED, 0, 0, 2, { sx: 0.85, sy: 0.72, sz: 4.4 }), p(cushion(9, 2.4, 52, 1.1), CREAM, 0, 4.2, 0), p(cushion(1.6, 7, 10, 0.7), CREAM, 0, 3, -30), ...[-14, 12].map(z => p(cyl(1.5, 1.5, 7, 10), STEEL, 0, 8, z))];
export const PARTS = [() => smooth('part.prop', propeller), () => smooth('part.key', windKey), () => smooth('part.float', pontoon, { roughness: 0.3 })];
export function seaplane() {
    const group = new THREE.Group();
    group.add(smooth('seaplane', () => [
        p(ball(12, 26), CREAM, 0, 34, 2, { sx: 0.86, sy: 0.95, sz: 3.5 }), p(cyl(11.6, 9.4, 10, 26), RED, 0, 34, 36, { rx: Math.PI / 2 }), p(torus(10.6, 1.2, 8, 30), BRASS, 0, 34, 40), ...Array.from({ length: 7 }, (_, i) => p(cyl(1.6, 1.6, 5, 8), DARK, Math.sin(i / 7 * TAU) * 8, 34 + Math.cos(i / 7 * TAU) * 8, 41, { rx: Math.PI / 2 })),
        p(cushion(132, 3.4, 25, 1.5), RED, 0, 47, 8), p(cushion(108, 3, 22, 1.4), RED, 0, 26, 6), ...[-1, 1].flatMap(s => [p(cushion(18, 3.8, 25.6, 1.5), CREAM, s * 50, 47, 8), ...[-4, 15].map(z => p(cyl(1.1, 1.1, 20, 8), WOOD, s * 42, 37, z))]),
        p(cushion(48, 2.6, 16, 1.2), RED, 0, 38, -38), p(profile([[-12, 0], [9, 0], [3, 21], [-9, 23]], 2.6, 0.7).rotateY(-Math.PI / 2), RED, 0, 38, -38), p(cushion(2.9, 7, 7, 1), CREAM, 0, 52, -41),
        p(cushion(10.5, 6, 12, 2.6), DARK, 0, 43.4, -4), p(ball(4.8, 16), PALE, 0, 49, -5), p(ball(5, 16), 0x6b4526, 0, 50.4, -5.6, { sy: 0.85 }), ...[-1, 1].map(s => p(torus(1.6, 0.6, 6, 14), BRASS, s * 1.9, 50, -0.8)), p(cushion(9.4, 6, 1, 0.4), 0xbfe4f2, 0, 49.6, 3, { rx: -0.35 }), p(rod([[0, 46, -9], [-5, 47, -18], [-3, 49, -28]], 1.4, 12, 8), YELLOW),
        ...[-1, 1].flatMap(s => [-9, 16].map(z => p(cyl(1.3, 1.3, 19, 8), STEEL, s * 15, 20, z, { rz: s * 0.45 }))), ...[-1, 1].map(s => p(cyl(4.6, 4.6, 0.8, 22), YELLOW, s * 9.2, 35, -20, { rz: Math.PI / 2 })),
    ], { roughness: 0.38 }));
    const right = PARTS[2](); right.position.set(19, 7, 2); group.add(right);
    const lost = [[0, 34, 46], [0, 48, -21], [-19, 7, 2]].map((at, i) => { const m = PARTS[i](); m.position.set(...at); m.visible = false; group.add(m); return m; });
    lost[1].scale.setScalar(0.8);
    return { group, lost };
}
export const raft = () => smooth('raft', () => [...Array.from({ length: 9 }, (_, i) => p(cyl(7.6, 7.6, 138 + (i % 3) * 7, 14), [OAK, 0x9c6b3e, 0x7d532f][i % 3], (i - 4) * 14.6, 0, 0, { rx: Math.PI / 2 })), ...[-46, 46].flatMap(z => [p(cyl(4.4, 4.4, 132, 10), PALE, 0, 9, z, { rz: Math.PI / 2 }), ...Array.from({ length: 9 }, (_, i) => p(torus(8.6, 1.1, 6, 14), ROPE, (i - 4) * 14.6, 1.6, z, { sy: 1.25 }))]), p(torus(7, 1.8, 8, 18), STEEL, 0, 6, 76, { rx: Math.PI / 2 })], { roughness: 0.8 });

// --- What stands and floats about ---
export const landingNet = () => {
    const strings = []; for (let i = 0; i < 16; i++) for (const s of [-1, 1]) strings.push(p(rod(Array.from({ length: 7 }, (_, k) => { const a = (i / 16 + s * k * 0.035) * TAU, r = 46 * Math.cos(k / 6 * 1.45); return [Math.sin(a) * r, -k * 8.6, Math.cos(a) * r]; }), 0.55, 10, 4), 0x9ad0b4));
    return smooth('net', () => [p(torus(47, 2.4, 10, 48), BRASS, 0, 0, 0, { rx: Math.PI / 2 }), p(rod([[0, 0, -47], [0, 30, -74], [0, 146, -92]], 3, 20, 10), WOOD), p(cyl(4.6, 4.6, 34, 12), DARK, 0, 140, -91, { rx: -0.14 }), ...strings], { roughness: 0.55 });
};
export const buoy = i => smooth(`buoy${i % 2}`, () => [p(lathe([[0, -20], [20, -17], [25, -4], [23, 7], [12, 22], [6, 40], [0, 41]]), [RED, YELLOW][i % 2]), p(cyl(24.4, 25.3, 8, 28), WHITE, 0, 1), p(cyl(1.4, 1.4, 34, 8), STEEL, 0, 56), p(profile([[0, -9], [26, 0], [0, 9]], 1, 0.2), [YELLOW, RED][i % 2], 1, 64), p(torus(5, 1.6, 8, 16), STEEL, 0, -23)], { roughness: 0.3 });
export const fishFloat = () => smooth('float', () => [p(ball(9, 20), RED, 0, 3, 0, { sy: 1.15 }), p(cyl(8.8, 7, 7, 20), WHITE, 0, -3), p(cyl(1, 1, 34, 8), YELLOW, 0, 20), p(cyl(0.9, 0.9, 16, 8), DARK, 0, -13)], { roughness: 0.25 });
export function paperBoat(i) {
    // Folded newspaper: a hull of four slanted faces, the peak in its middle, columns of print
    const paint = [0xf3efe2, 0xefe6cf, 0xe8eef2][i % 3], line = [0xc94a3a, 0x3a78b8, 0x4a9a62][i % 3];
    const face = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; }, side = s => [[0, -4, 14], [0, -4, -14], [s * 15, 15, -19], [0, -4, 14], [s * 15, 15, -19], [s * 15, 15, 19]];
    const body = smooth(`paper${i % 3}`, () => [
        ...[-1, 1].flatMap(s => [p(face(side(s)), paint), p(face([[0, -4, s * 14], [15, 15, s * 19], [0, 24, s * 47], [0, -4, s * 14], [-15, 15, s * 19], [0, 24, s * 47]]), paint), p(face([[s * 1.4, 0, 19], [s * 1.4, 0, -19], [s * 0.5, 39, 0]]), paint), p(cushion(0.7, 2.6, 38, 0.3), line, s * 14.6, 14.2, 0, { rz: -s * 0.66 }),
            ...Array.from({ length: 5 }, (_, k) => p(cushion(0.3, 0.7, 20 - k * 2.6, 0.1), 0x74726c, s * (4.4 + k * 2), 1.4 + k * 2.5, 0, { rz: -s * 0.66 })), ...Array.from({ length: 4 }, (_, k) => p(cushion(0.3, 0.7, 18 - k * 4, 0.1), 0x74726c, s * (1.5 - k * 0.2), 18 + k * 4, 0))]),
    ], { roughness: 0.95 });
    const soaked = smooth('paper.wet', () => [p(new THREE.IcosahedronGeometry(17, 1), 0xb9b7a8, 0, 0, 0, { sy: 0.22, sz: 1.5 }), p(cushion(20, 1.4, 24, 0.6), 0xcac7b6, 4, 3, -3, { ry: 0.6, rz: 0.12 }), p(cushion(12, 1, 1, 0.3), 0x74726c, 3, 4.4, 0, { ry: 0.6 })], { roughness: 0.6 });
    return { body, soaked };
}
export function crayfish() {
    const group = new THREE.Group(), SHELL = 0xb5482c, LIMB = 0xcf6a3c;
    group.add(smooth('crayfish', () => [
        p(ball(11, 22), SHELL, 0, 11, 2, { sx: 0.95, sy: 0.78, sz: 1.7 }), p(cushion(8, 6, 12, 2.6), SHELL, 0, 13, 19, { rx: 0.15 }), ...[-1, 1].flatMap(s => [p(cyl(0.9, 1.1, 7, 8), LIMB, s * 4, 18, 21, { rz: -s * 0.4 }), p(ball(2.5, 14), 0x141418, s * 5.4, 22, 21), p(ball(0.8, 8), WHITE, s * 5, 23, 23), p(rod([[s * 2, 14, 25], [s * 12, 26, 44], [s * 24, 22, 62]], 0.5, 18, 5), LIMB),
            ...[-8, 0, 8].map((z, k) => p(rod([[s * 8, 9, z], [s * 19, 13, z + (k - 1) * 5], [s * 26, 0, z + (k - 1) * 9]], 1.2, 10, 7), LIMB))]),
    ], { roughness: 0.4 }));
    const tail = smooth('crayfish.tail', () => [...[0, 1, 2, 3].map(k => p(ball(9.4 - k * 1.3, 18), k % 2 ? LIMB : SHELL, 0, 0, -5 - k * 6.4, { sy: 0.66, sz: 0.55 })), ...[-2, -1, 0, 1, 2].map(k => p(ball(5, 12), LIMB, k * 4.6, -1, -32 - (2 - Math.abs(k)) * 2, { sx: 0.6, sy: 0.18, sz: 1.3, ry: -k * 0.35 }))], { roughness: 0.4 });
    tail.position.set(0, 11, -13); group.add(tail);
    const claws = [-1, 1].map(s => { const c = smooth(`crayfish.claw${s}`, () => [p(rod([[0, 0, 0], [s * 8, 1, 9], [s * 5, 1, 19]], 2.1, 12, 8), LIMB), p(ball(6, 18), SHELL, s * 4, 1, 26, { sx: 0.85, sy: 0.6, sz: 1.35 }), p(rod([[s * 7, 1, 30], [s * 9, 1, 39], [s * 4, 1, 45]], 2.2, 10, 8), SHELL), p(rod([[s * 1, 1, 31], [-s * 1, 1, 38], [s * 2, 1, 43]], 1.6, 10, 8), CREAM)], { roughness: 0.4 }); c.position.set(s * 9, 11, 15); group.add(c); return c; });
    return { group, claws, tail };
}

// --- The Wobbler ---
export const WOBBLER = Object.freeze({
    /** Its length from nose to tail, how thick it is, where the pieces' own middles are along it. */
    length: 292, r: 34, at: [84, 0, -84], hooks: [[0, -40, 10], [0, -39, 0], [0, -34, -6]], joints: [[0, 0, -44], [0, 0, -43]], line: [0, 16, 58], mouth: [0, -4, 52],
});
export function wobbler() {
    const group = new THREE.Group(), GREEN = 0x3f8f4e, BELLY = 0xf4dc9a, look = { roughness: 0.16, metalness: 0.08 }, shell = (r0, r1, len) => new THREE.CylinderGeometry(r1, r0, len, 34, 8).rotateX(Math.PI / 2);
    // Round in the middle, green above, cream below, red tiger stripes; bitten by pike before
    const paint = (g, dz) => { const P = g.attributes.position, c = new Float32Array(P.count * 3), k = new THREE.Color(); for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i) + dz; k.set(y > 8 + 5 * Math.sin(z * 0.16) ? GREEN : y > -12 ? 0xd8b045 : BELLY); if (y > -14 && Math.sin(z * 0.23 + Math.abs(P.getX(i)) * 0.05) > 0.72) k.set(0xc2402c); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    const fine = new THREE.SphereGeometry(1, 40, 30), bulk = (sx, sy, sz, x, y, z) => { const g = fine.clone().scale(sx, sy, sz).translate(x, y, z); return g; };
    const headGeo = () => paint(bulk(30, 34, 62, 0, 0, 2), 84);
    const head = smooth('wobbler.head', () => [p(headGeo(), null), ...[-1, 1].flatMap(s => [p(cyl(12, 12, 4, 28), CREAM, s * 26, 9, 22, { rz: Math.PI / 2 }), p(cyl(8, 8, 5, 24), 0x16181c, s * 26.6, 9, 22, { rz: Math.PI / 2 }), p(torus(12, 1.6, 8, 28), BRASS, s * 28, 9, 22, { ry: Math.PI / 2 })]), p(torus(6, 1.6, 8, 18), STEEL, 0, 16, 62, { ry: Math.PI / 2 }), p(torus(5, 1.5, 8, 16), STEEL, 0, -36, 10, { ry: Math.PI / 2 }), p(torus(8, 2, 8, 18), STEEL, 0, 0, -58), p(cushion(20, 3, 14, 1.4), DARK, 0, 6, 56, { rx: 0.2 })], look);
    const jaw = smooth('wobbler.jaw', () => [p(profile([[-12, 0], [12, 0], [20, 34], [12, 48], [-12, 48], [-20, 34]], 3, 0.8).rotateX(Math.PI / 2), 0xd9eef2, 0, 0, 0), ...[-1, 1].flatMap(s => [0, 1, 2].map(k => p(new THREE.ConeGeometry(2.4, 8, 10), WHITE, s * (9 - k * 3), 5, 8 + k * 9))), p(cyl(1.8, 1.8, 26, 10), STEEL, 0, 0, 1, { rz: Math.PI / 2 })], { roughness: 0.1 }); jaw.position.set(0, -12, 44);
    const throat = smooth('wobbler.throat', () => [p(ball(13, 20), 0xff5a30, 0, 0, 0, { sz: 0.7 }), p(ball(7, 16), 0xffd070, 0, 0, 6)], { emissive: 0xa02c08 }); throat.position.set(0, -6, 48);
    const middle = smooth('wobbler.middle', () => [p(paint(bulk(28, 32, 40, 0, 0, 0), 0), null), p(paint(shell(25, 25, 44), 0), null, 0, 0, 0), p(torus(5, 1.5, 8, 16), STEEL, 0, -34, 0, { ry: Math.PI / 2 }), p(profile([[-22, 0], [20, 0], [-6, 22], [-20, 18]], 3, 0.8).rotateY(-Math.PI / 2), 0xc2402c, 0, 28, 0), p(torus(8, 2, 8, 18), STEEL, 0, 0, -42), p(torus(8, 2, 8, 18), STEEL, 0, 0, 42, { rz: Math.PI / 2 }), p(ball(5, 12), 0x6d4c30, 24, 4, 10, { sx: 0.4 }), p(ball(4, 12), 0x6d4c30, 22, -6, -6, { sx: 0.4 })], look);
    const tail = smooth('wobbler.tail', () => [p(paint(bulk(22, 27, 44, 0, 0, 0), -84), null), p(torus(8, 2, 8, 18), STEEL, 0, 0, 43, { rz: Math.PI / 2 }), p(torus(5, 1.5, 8, 16), STEEL, 0, -29, -6, { ry: Math.PI / 2 }), ...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * TAU; return p(rod([[Math.sin(a) * 4, Math.cos(a) * 4, -40], [Math.sin(a) * 15, Math.cos(a) * 15, -62], [Math.sin(a) * 11, Math.cos(a) * 11, -84]], 1.8, 10, 6), i % 2 ? RED : WHITE); })], look);
    fine.dispose(); const pieces = [head, middle, tail]; head.add(throat, jaw); pieces.forEach((m, i) => { m.position.z = WOBBLER.at[i]; group.add(m); }); throat.visible = false;
    return { group, pieces, jaw, throat };
}
export const treble = () => smooth('treble', () => [p(cyl(1.7, 1.7, 26, 10), STEEL, 0, -13), p(torus(4, 1.4, 8, 16), STEEL, 0, 3), ...[0, 1, 2].flatMap(k => { const a = k / 3 * TAU, S = Math.sin(a), C = Math.cos(a); return [p(rod([[0, -24, 0], [S * 6, -36, C * 6], [S * 15, -36, C * 15], [S * 19, -26, C * 19], [S * 18, -17, C * 18]], 1.9, 18, 8), STEEL), p(new THREE.ConeGeometry(2, 8, 10), WHITE, S * 18, -12, C * 18), p(new THREE.ConeGeometry(1.3, 5, 8), STEEL, S * 15.4, -21, C * 15.4, { rx: Math.PI })]; }), p(cushion(7, 5, 7, 2), RED, 0, -6)], { metalness: 0.5, roughness: 0.25, emissive: 0x141a1e });
export const ring = () => smooth('ring', () => [p(torus(13, 3.6, 12, 30), BRASS), p(torus(13, 3.6, 12, 30), STEEL, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(4, 4, 26, 12), BRASS, 0, 0, 0, { rx: Math.PI / 2 })], { metalness: 0.4, roughness: 0.25, emissive: 0x2a1c06 });

// --- On the jetty: the rod's bell and the crank of its reel ---
export const bell = () => smooth('bell', () => [p(lathe([[0, 0], [7, -1], [10, -8], [12, -20], [17, -26], [16, -27], [10, -20], [8, -8], [0, -3]]), BRASS), p(ball(3.6, 12), DARK, 0, -25), p(torus(4, 1.2, 8, 16), BRASS, 0, 4), p(cyl(0.7, 0.7, 20, 6), DARK, 0, -14)], { metalness: 0.45, roughness: 0.2, emissive: 0x3a2406 });
export const reel = () => smooth('reel', () => [p(cyl(17, 17, 20, 28), DARK, 0, 0, 0, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(21, 21, 3, 30), STEEL, s * 11, 0, 0, { rz: Math.PI / 2 })), p(cushion(4, 38, 6, 1.6), BRASS, 15, 0), ...[-1, 1].map(s => p(cyl(4, 4, 13, 14), RED, 21, s * 17, 0, { rz: Math.PI / 2 }))], { metalness: 0.4, roughness: 0.3 });

// --- Shots ---
export const pebble = () => smooth('pebble', () => [p(new THREE.IcosahedronGeometry(1, 1), 0x9aa39a, 0, 0, 0, { sx: 0.95, sy: 0.75 })], { roughness: 0.6 });
export const wad = () => smooth('wad', () => [p(new THREE.IcosahedronGeometry(1, 1), 0xf3efe2), p(new THREE.IcosahedronGeometry(0.72, 0), 0xd8d2c0, 0.35, 0.3, 0.2), p(new THREE.IcosahedronGeometry(0.6, 0), 0xffffff, -0.4, -0.3, 0.3)], { roughness: 1 });
export const shotLead = () => smooth('lead', () => [p(ball(1, 16), 0x8b949c), p(cushion(0.2, 1.7, 2.05, 0.08), 0x4a5058)], { metalness: 0.5, roughness: 0.3 });
