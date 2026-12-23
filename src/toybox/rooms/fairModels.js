/**
 * What moves at the church fair. Models only, about the origin with +z ahead; fairPlay.js and fairWheel.js say what they do.
 *
 *   rooster(i)       → { body, wings: [2], beak }: a clay whistle in the shape of a cockerel, tail its mouthpiece; BEAK where the note comes out
 *   note, bagel, popcorn   what is shot: a fat musical note, a bagel, popped corn (radius 1)
 *   balloon(c)       a balloon with its string, the knot at the origin, the string below · fuse: a ceramic fuse, hung by its top (the origin)
 *   merry()          → { group, top, seats: [Group …], light(k) }: the chair-o-plane; `top` turns, each seat is hinged at the canopy's rim
 *   duck(gold)       a tin duck on its rod · nozzle: of the fire hose · stick, floss: for the hook, the floss of radius 1 about its middle
 *   wheel()          → { group, spin, eyes: [Vector3-like…], head, jaw, light(k), cars: [{ group, gold }] }: the Devil's Wheel, origin on the ground
 *   plug             the plug with its ring, origin at the ring
 *   bulbs(list, n)   → { mesh, light(k, t) }: many lamps as one mesh, dark at 0
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { MERRY, WHEEL } from './fairMap.js';
import { TAU, smooth as kit } from './spaceKit.js';

const RED = 0xd23a32, YELLOW = 0xf0b32c, BLUE = 0x2f72c4, GREEN = 0x3f9a58, PINK = 0xe86aa6, WHITE = 0xf8f3e6, GOLD = 0xe6b040, STEEL = 0xb9c2c9, DARK = 0x26242c, OAK = 0x9a6a3c, CLAY = 0xc98a4a, DOUGH = 0xc8863a;
export const COLORS = Object.freeze([RED, BLUE, YELLOW, GREEN, PINK]);
const smooth = kit('fair'), lathe = (pts, n = 26) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), front = { rx: Math.PI / 2 }, ring = (r, k, n = 26, arc = TAU, sides = 8) => new THREE.TorusGeometry(r, k, sides, n, arc);
const quiet = m => { m.userData.noHit = true; return m; };

/** Lamps: a bright colour each, all of them brighter or darker together. */
export function bulbs(list, r = 4) {
    const mesh = quiet(new THREE.Mesh(bake(list.map(([x, y, z, c]) => p(new THREE.SphereGeometry(r, 8, 6), c, x, y, z))), new THREE.MeshBasicMaterial({ vertexColors: true })));
    const me = { mesh, light(k) { mesh.material.color.setScalar(0.28 + 1.1 * k); } }; me.light(0); return me;
}

// --- Rooster whistles ---
export const BEAK = Object.freeze([0, 13, 21]);
export function rooster(i) {
    const c = [RED, BLUE, GREEN, PINK][i % 4], body = smooth(`rooster${i % 4}`, () => [
        p(ball(12, 22), CLAY, 0, 0, 0, { sz: 1.2 }), p(lathe([[0, -2], [8, 0], [7, 8], [5.4, 15], [0, 17]], 20), CLAY, 0, 3, 8, { rx: 0.35 }), p(ball(6.4, 18), CLAY, 0, 16, 13), p(new THREE.ConeGeometry(2.6, 8, 12), YELLOW, 0, 14, 21, front), p(ball(2.4, 10), RED, 0, 9.6, 17.6, { sy: 1.5 }),
        ...[-1, 0, 1].map(k => p(ball(2.7, 12), RED, 0, 22.4 - Math.abs(k) * 1.2, 12.6 + k * 3.6, { sx: 0.6, sy: 1.3 })), ...[-1, 1].flatMap(s => [p(ball(2.1, 12), WHITE, s * 4.6, 17.4, 16.2), p(ball(1.1, 8), DARK, s * 5.4, 17.5, 17.6), p(cushion(5, 1.1, 2, 0.5), DARK, s * 4.4, 20.2, 16.4, { rz: s * -0.45 }), p(cyl(1, 1, 7, 8), YELLOW, s * 4, -13, 1), p(cushion(5.4, 1.4, 7.4, 0.6), YELLOW, s * 4, -16.4, 2.6)]),
        ...[-2, -1, 0, 1, 2].map(k => p(tube([[k * 1.6, 2, -11], [k * 3, 12, -19], [k * 4.4, 15 - Math.abs(k) * 2, -26], [k * 5, 9 - Math.abs(k), -31]], 2.1, 10, 7), [c, GOLD, c, GOLD, c][k + 2])), p(cyl(3.2, 3.6, 13, 14), CLAY, 0, -1, -17, front), p(cushion(4, 1.8, 0.8, 0.3), DARK, 0, 0, -23.8),
        ...Array.from({ length: 9 }, (_, k) => p(ball(1.3, 8), k % 2 ? WHITE : c, Math.sin(k * TAU / 9) * 9.6, 5.4, 7 + Math.cos(k * TAU / 9) * 8.4)), p(ring(11.8, 0.8, 30), WHITE, 0, -2, 0, { rx: Math.PI / 2, sy: 1.2 }),
    ], { roughness: 0.28 });
    const wings = [-1, 1].map(s => { const w = smooth(`rooster.wing${i % 4}`, () => [p(cushion(17, 2.4, 13, 1.1), c, 9, 0, 0), p(cushion(9, 2.2, 9, 1), GOLD, 19, 0, -1.4), ...[0, 1, 2].map(k => p(ball(1.2, 8), WHITE, 5 + k * 5.4, 1.4, 2))], { roughness: 0.3 }); const g = new THREE.Group(); g.add(w); g.position.set(s * 10, 4, 0); if (s < 0) g.rotation.y = Math.PI; quiet(w); return g; });
    return { body, wings };
}
/** For toys.js ownShot: radius 1, nose at +y. */
const small = (geo, look) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, ...look })); return m; };
export const note = () => small(bake([p(ball(0.62, 12), DARK, -0.3, -0.55, 0, { sx: 1.25, rz: 0.35 }), p(cyl(0.11, 0.11, 1.9, 8), DARK, 0.36, 0.35, 0), p(cushion(0.9, 0.34, 0.24, 0.1), RED, 0.72, 1.02, 0, { rz: -0.5 })]));
export const bagel = () => small(bake([p(ring(0.72, 0.3, 18), DOUGH, 0, 0, 0), ...Array.from({ length: 12 }, (_, i) => p(ball(0.07, 5), WHITE, Math.sin(i * TAU / 12) * 0.74, Math.cos(i * TAU / 12) * 0.74, 0.29))]));
export const popcorn = () => small(bake([[0, 0, 0, 0.6], [0.5, 0.2, 0.1, 0.45], [-0.45, 0.3, 0.2, 0.45], [0.1, 0.55, -0.3, 0.42], [0, -0.4, 0.35, 0.4]].map(([x, y, z, r], i) => p(ball(r, 8), i === 4 ? YELLOW : 0xfff4d2, x, y, z))));

// --- Balloons, fuses, the gallery ---
export const balloon = c => smooth(`balloon${c}`, () => [p(lathe([[0, 0], [3, 3], [11, 14], [17, 27], [17.4, 36], [12, 48], [5, 53], [0, 54]], 26), COLORS[c]), p(new THREE.ConeGeometry(3, 5, 10), COLORS[c], 0, -1), p(tube([[0, -2, 0], [2, -18, 1], [-1.6, -36, 0], [0, -56, 0]], 0.45, 14, 5), WHITE), p(ball(3.4, 10), WHITE, 7.6, 40, 13, { sx: 0.6, sy: 1.5, sz: 0.4 })], { roughness: 0.16, emissive: [0x3a0806, 0x06143a, 0x3a2604][c] });
export const fuse = () => smooth('fuse', () => [p(ring(4, 0.9, 18), STEEL, 0, -3), p(cyl(7.4, 7.4, 5, 24), WHITE, 0, -9), p(cyl(9.4, 9.4, 15, 26), WHITE, 0, -18), p(ring(9.5, 1, 28), RED, 0, -14, 0, front), p(cyl(4, 4, 0.8, 18), 0x8ad0f0, 0, -6.4), p(cyl(6.6, 6.6, 9, 22), GOLD, 0, -29), ...[0, 1, 2].map(i => p(ring(6.7, 0.7, 22), 0xb98422, 0, -27 - i * 2.8, 0, front)), p(cyl(2.4, 2, 3, 12), STEEL, 0, -34.6)], { roughness: 0.2, metalness: 0.15, emissive: 0x2a2418 });
export const FUSE = 36;
export const duck = (gold = false) => smooth(gold ? 'duck.gold' : 'duck', () => { const c = gold ? GOLD : YELLOW; return [p(profile([[-17, 2], [-19, 12], [-10, 8], [0, 9], [3, 16], [2, 24], [8, 30], [15, 27], [16, 21], [22, 18], [15, 16], [15, 6], [8, -5], [-8, -6]], 4, 1.2), c), p(cushion(16, 8, 6, 2), gold ? 0xffe08a : 0xffffff, -3, 3, 0), p(ball(1.7, 8), DARK, 10, 24.6, 3), p(ball(1.7, 8), DARK, 10, 24.6, -3), p(cushion(8, 3.4, 5.4, 1), RED, 19, 18.4, 0), p(cyl(9, 9, 0.8, 22), WHITE, -2, 3, -3.4, front), p(cyl(5.4, 5.4, 0.9, 20), RED, -2, 3, -3.6, front), p(cyl(1.4, 1.4, 18, 8), STEEL, 0, -14, 0)]; }, { roughness: 0.25, metalness: gold ? 0.5 : 0.2, emissive: gold ? 0x3a2600 : 0x1c1400 });
export const nozzle = () => smooth('nozzle', () => [p(cyl(1.3, 2.2, 9, 14), GOLD, 0, 0, 4, front), p(cyl(2.5, 2.5, 3, 14), RED, 0, 0, -2, front), p(cyl(2, 2, 4, 12), STEEL, 0, 0, -5, front), p(ring(2.4, 0.5, 14, Math.PI), DARK, 0, 1.4, -2, { ry: Math.PI / 2 })], { metalness: 0.35, roughness: 0.25 });
export const stick = () => smooth('stick', () => [p(ball(1.6, 10), RED, 0, 0), p(cyl(0.9, 1.1, 46, 10), WHITE, 0, -23), ...Array.from({ length: 7 }, (_, i) => p(ring(1.1, 0.35, 10), PINK, 0, -5 - i * 6, 0, { rx: Math.PI / 2 + 0.4 }))]);
export const floss = () => smooth('floss', () => Array.from({ length: 34 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 34, a = i * 2.39996, k = Math.sqrt(1 - y * y) * 0.62; return p(ball(0.42 + 0.08 * Math.sin(i * 5), 10), [PINK, 0xf49ac2, 0xf7b8d4][i % 3], Math.sin(a) * k, y * 0.85, Math.cos(a) * k); }), { roughness: 1, emissive: 0x3a1024 });

// --- The chair-o-plane ---
export function merry() {
    const group = new THREE.Group(), top = new THREE.Group(), [R, low, high] = MERRY.canopy, panels = 12;
    group.add(smooth('merry.stand', () => [p(cyl(124, 130, 14, 48), OAK, 0, 7), p(ring(127, 3, 56), RED, 0, 14, 0, front), p(cyl(22, 26, 192, 24), WHITE, 0, 110), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return p(cushion(13, 120, 2, 0.8), i % 2 ? 0x9fd4e8 : 0xf6dc8c, Math.sin(a) * 23.6, 112, Math.cos(a) * 23.6, { ry: a }); }), ...[40, 178].map(y => p(ring(25, 3, 34), GOLD, 0, y, 0, front)), ...Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * TAU; return p(tube([[0, 0, 0], [0, 80, 2], [0, 166, 0]], 1.8, 8, 6), GOLD, Math.sin(a) * 25, 24, Math.cos(a) * 25); }), p(cushion(60, 7, 30, 2), 0xc9a068, 0, 17.4, 118), p(cushion(60, 7, 24, 2), OAK, 0, 11, 136)]));
    top.add(smooth('merry.top', () => {
        const out = [p(lathe([[0, low + 2], [R - 10, low + 2], [R, low + 5], [R, high - 6], [R - 4, high], [0, high]], 48), WHITE), p(lathe([[0, high], [28, high], [26, high + 26], [16, high + 38], [5, high + 44], [4, high + 58], [0, high + 60]], 26), RED), p(ball(7, 14), GOLD, 0, high + 63), p(cushion(22, 13, 1.6, 0.6), RED, 12, high + 76, 0), p(cyl(1, 1, 22, 8), GOLD, 0, high + 74)];
        for (let i = 0; i < panels; i++) { const a = i / panels * TAU, w = TAU * R / panels, at = r => [Math.sin(a) * r, 0, Math.cos(a) * r]; out.push(p(cushion(w - 4, 30, 5, 2), [RED, YELLOW, BLUE][i % 3], at(R)[0], (low + high) / 2 + 2, at(R)[2], { ry: a }), p(ball(6, 12), WHITE, at(R + 2)[0], (low + high) / 2 + 2, at(R + 2)[2], { sz: 0.6 }), p(profile([[-w / 2 + 2, 0], [w / 2 - 2, 0], [0, -17]], 2, 0.6), [YELLOW, BLUE, RED][i % 3], at(R)[0], low, at(R)[2], { ry: a }), p(cushion(9, 1.4, R - 44, 0.5), [RED, YELLOW, BLUE][i % 3], at(R / 2 + 16)[0], high + 0.6, at(R / 2 + 16)[2], { ry: a })); }
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = Math.sin(a) * MERRY.socket, z = Math.cos(a) * MERRY.socket; out.push(p(cyl(17, 19, 5, 26), DARK, x, high + 2.4, z), p(ring(13, 2.6, 26), GOLD, x, high + 5.4, z, front), p(cyl(10, 10, 1, 22), 0x0c0a10, x, high + 5.6, z)); }
        return out;
    }));
    const seats = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, hinge = new THREE.Group(), s = quiet(smooth(`merry.seat${i % 3}`, () => { const d = MERRY.drop, c = [RED, BLUE, YELLOW][i % 3]; return [...[-1, 1].flatMap(q => [p(cyl(0.6, 0.6, d - 12, 5), STEEL, q * 7, -(d - 12) / 2, -5), p(cyl(0.6, 0.6, d - 12, 5), STEEL, q * 7, -(d - 12) / 2, 5)]), p(cushion(17, 2.6, 13, 1.1), c, 0, -d, 0), p(cushion(17, 13, 2.4, 1), c, 0, -d + 7, -6.6), p(cyl(0.9, 0.9, 17, 7), GOLD, 0, -d + 11, 6, { rz: Math.PI / 2 })]; })); hinge.position.set(Math.sin(a) * MERRY.chain, low + 2, Math.cos(a) * MERRY.chain); hinge.rotation.order = 'YXZ'; hinge.rotation.y = a; hinge.add(s); top.add(hinge); return hinge; });
    const lamps = bulbs(Array.from({ length: 36 }, (_, i) => { const a = i / 36 * TAU; return [Math.sin(a) * (R + 3), high - 3, Math.cos(a) * (R + 3), [0xffe08a, 0xff6a5a, 0x7ad0ff][i % 3]]; }), 3); top.add(lamps.mesh); group.add(top);
    return { group, top, seats, light: lamps.light };
}

// --- The Devil's Wheel ---
export function wheel() {
    const group = new THREE.Group(), spin = new THREE.Group(), head = new THREE.Group(), jaw = new THREE.Group(), { r: R, y: H, half: D, legs: L, cars: N } = WHEEL;
    group.add(smooth('wheel.stand', () => [...[-1, 1].flatMap(f => [...[-1, 1].map(s => p(tube([[0, H, f * D], [s * L * 0.5, H / 2, f * D], [s * L, 10, f * (D + 6)]], 9, 8, 10), BLUE)), p(cushion(L * 1.25, 9, 9, 3), YELLOW, 0, H * 0.42, f * D), p(cushion(L * 0.6, 8, 8, 3), YELLOW, 0, H * 0.72, f * D), ...[-1, 1].map(s => p(cushion(44, 12, 34, 4), DARK, s * L, 28, f * (D + 6)))]), p(cyl(12, 12, D * 2 + 24, 20), STEEL, 0, H, 0, front), p(cushion(320, 22, 170, 5), OAK, 0, 12, 0), p(cushion(326, 6, 176, 2), RED, 0, 22, 0), ...Array.from({ length: 11 }, (_, i) => p(cushion(24, 1.4, 168, 0.5), i % 2 ? 0xc79a62 : 0xb5844c, -145 + i * 29, 25.4, 0)), p(cushion(70, 8, 30, 2), 0xc9a068, 0, 5, 100)]));
    spin.position.y = H; spin.add(quiet(smooth('wheel.spin', () => {
        const out = []; for (const f of [-1, 1]) { out.push(p(ring(R, 5, 72), RED, 0, 0, f * 22), p(ring(R * 0.56, 3.4, 48), YELLOW, 0, 0, f * 22)); for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 0.5) / N * TAU; out.push(p(cyl(3.4, 3.4, R, 10), WHITE, Math.cos(a) * R / 2, Math.sin(a) * R / 2, f * 22, { rz: a - Math.PI / 2 }), p(profile([[-20, 0], [0, 26], [20, 0], [0, -12]], 3, 1), [YELLOW, BLUE][i % 2], Math.cos(b) * R * 0.78, Math.sin(b) * R * 0.78, f * 22, { rz: b - Math.PI / 2 })); } }
        for (let i = 0; i < N; i++) { const a = i / N * TAU; out.push(p(cyl(3, 3, 48, 10), STEEL, Math.cos(a) * R, Math.sin(a) * R, 0, front)); } return out;
    }))); group.add(spin);
    const lamps = bulbs([...Array.from({ length: 56 }, (_, i) => { const a = i / 56 * TAU; return [Math.cos(a) * R, Math.sin(a) * R, i % 2 ? 29 : -29, [0xffe08a, 0xff5a4a, 0x7ad0ff, 0x8aff9a][i % 4]]; }), ...Array.from({ length: 48 }, (_, i) => { const a = (i % 8) / 8 * TAU, k = 62 + Math.floor(i / 8) * 19; return [Math.cos(a) * k, Math.sin(a) * k, 28, 0xffe9b0]; })], 3.6); spin.add(lamps.mesh);
    // The devil's face stands before the hub and does not turn with it, only after the player
    head.position.set(0, H, 0); const face = 44; head.add(quiet(smooth('wheel.face', () => [
        p(ball(1, 34), RED, 0, 6, 40, { sx: face, sy: face * 1.02, sz: 24 }), p(ball(1, 20), 0xe85a4a, 0, 0, 62, { sx: 9, sy: 11, sz: 11 }), ...[-1, 1].flatMap(s => [p(tube([[s * 24, 40, 40], [s * 38, 58, 42], [s * 40, 78, 46], [s * 28, 92, 50]], 6.4, 14, 10), WHITE), p(ball(6.4, 12), GOLD, s * 28, 92, 50), p(profile([[0, -9], [26, 6], [4, 12]], 5, 2), RED, s * 41, 10, 34, { ry: s < 0 ? Math.PI : 0 }), p(ball(10.6, 18), WHITE, s * 16, 17, 56, { sz: 0.5 }), p(cushion(24, 6.4, 6, 2.4), DARK, s * 17, 31, 59, { rz: s * 0.42 }), p(ball(8, 14), 0xf08a72, s * 27, -4, 54, { sz: 0.5 }), p(tube([[s * 3, -8, 64], [s * 16, -5, 63], [s * 29, -10, 56], [s * 36, 1, 50]], 3.4, 14, 8), DARK)]),
        p(cushion(46, 18, 10, 5), 0x3a0a10, 0, -21, 54), ...[0, 1, 2, 3, 4].map(i => p(cushion(7.6, 7, 4, 1.4), WHITE, -17 + i * 8.5, -14, 60))], { roughness: 0.22 })));
    jaw.add(quiet(smooth('wheel.jaw', () => [p(cushion(50, 13, 16, 6), RED, 0, -5, 0), p(lathe([[0, -34], [3, -30], [11, -16], [14, -6], [0, -4]], 20), DARK, 0, -4, 3, { sz: 0.6 }), ...[0, 1, 2, 3].map(i => p(cushion(7.6, 6, 4, 1.4), WHITE, -13 + i * 8.5, 3, 5))], { roughness: 0.22 }))); jaw.position.set(0, -26, 55); head.add(jaw);
    const pupils = [-1, 1].map(s => { const m = quiet(new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3a1a10 }))); m.position.set(s * 16, 16, 60.5); m.scale.z = 0.6; head.add(m); return m; });
    group.add(head);
    const cars = Array.from({ length: N }, (_, i) => { const gold = WHEEL.gold.includes(i), g = new THREE.Group(); g.add(quiet(car(i, gold))); group.add(g); return { group: g, gold, i }; });
    return { group, spin, head, jaw, cars, light(k) { lamps.light(k); for (const m of pupils) m.material.color.setRGB(0.23 + 0.77 * k, 0.1 + 0.72 * k, 0.06 + 0.1 * k); } };
}
/** A gondola, hung at the origin; the gold ones have an eye for the hook above it. EYE: where. */
export const EYE = 24;
const car = (i, gold) => smooth(gold ? 'car.gold' : `car${i % 4}`, () => { const c = gold ? GOLD : [BLUE, GREEN, PINK, BLUE][i % 4]; return [
    ...[-1, 1].map(s => p(cyl(1.6, 1.6, 34, 8), STEEL, s * 15, -18, 0)), p(cushion(40, 4, 36, 2), c, 0, -5, 0), p(lathe([[0, 12], [6, 8], [24, -1], [25, -4], [0, -3]], 8), c, 0, -4, 0, { ry: TAU / 16 }), p(lathe([[0, -56], [15, -55], [21, -46], [22, -36], [20, -36], [18, -46], [0, -50]], 26), c), p(ring(22, 1.8, 30), WHITE, 0, -36, 0, front), p(cushion(30, 3, 12, 1.4), OAK, 0, -43, -9),
    ...Array.from({ length: 6 }, (_, k) => p(ball(2.8, 10), WHITE, Math.sin(k * TAU / 6) * 20.6, -45, Math.cos(k * TAU / 6) * 20.6)), ...(gold ? [p(cyl(1.8, 1.8, 16, 8), STEEL, 0, 12), p(ring(7, 1.9, 20), RED, 0, EYE + 1)] : [])]; }, gold ? { metalness: 0.45, roughness: 0.2, emissive: 0x3a2600 } : { roughness: 0.3 });
export const plug = () => smooth('plug', () => [p(ring(8, 2, 22), GOLD, 0, 0), p(cushion(26, 22, 24, 6), DARK, 0, -18, 0), p(cushion(30, 5, 28, 2), RED, 0, -28, 0), ...[-1, 1].map(s => p(cyl(2.4, 2.4, 14, 10), GOLD, s * 7, -36, 0)), p(cyl(4, 5, 12, 12), 0x3a3842, -14, -16, 0, { rz: Math.PI / 2 })], { roughness: 0.35, emissive: 0x141018 });
