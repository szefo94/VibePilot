/**
 * What moves in the aquarium. Models only, about the origin with +z ahead; aquariumPlay.js and aquariumBoss.js say what they do.
 *
 *   snail(i)     { group, soft, eyes, shell }: `soft` is drawn into the shell; the shell rolls off by itself
 *   puffer()     { group, ball, spines, fins, eyes }: `ball` swells, `spines` come out with it
 *   crab()       { group, claws, legs, key }: a hermit crab in a thimble
 *   knight()     { group, tail, fins }: Sir Swordtail, a red fish in a tin helmet
 *   fish(c)      one small fish of a shoal, for instancing: SHOALS has their colours
 *   net()        { group, bag }: a bag of weed on three ropes, r 58
 *   pearl, portcullis, chestLid, ringPull, cage (the filter's intake), wheel (its fan), badge, bubble
 *   pleco()      Mr Pleco, the caretaker: { group, tail, fins: [l, r], sail, pupils, lids, mouth, lips, lamp, fur, cap }; PLECO: his measures
 * Baked once per kind and shared (toybox/models.js model). What can be shot is hit by the parts given first, which are the same on every graphics level.
 * Those parts are drawn too, cut by the level (deepKit.js), with what is given second on top, or that alone (`only`). Nothing three.js is built when this
 * module loads.
 */
import { profile } from '../../core/meshkit.js';
import * as room from '../../world/roomKit.js';
import { ball as orb, cyl as drum, model, p } from '../models.js';
import { ware } from './aquariumKit.js';
import * as K from './deepKit.js';
import { bakeGrain } from './grainKit.js';
import { TAU, pick } from './spaceKit.js';

const WHITE = 0xf6f2e6, BLACK = 0x17181c, BRASS = 0xd9a441, GOLD = 0xf6c846, STEEL = 0xb4bfc8, DARK = 0x33363e, RED = 0xd8402f, WEED = 0x5f9a35, WEED2 = 0x447a2a, HULL = 0x6a5238, HULL2 = 0x8a6d49, SPOT = 0x3f2f20, BELLY = 0xd9b98a, BLUE = 0x2f5f9e;
const front = { rx: Math.PI / 2 }, SIDES = [-1, 1], range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), { noise } = room;
/** The shapes of the hulls: as they always were when something is measured for hits, cut by the graphics level when it is drawn. */
let drawn = false;
const ball = (r, n = 12) => (drawn ? K.ball(r, n) : orb(r, n)), cyl = (a, b, h, n = 12) => (drawn ? K.cyl(a, b, h, n) : drum(a, b, h, n)), cushion = (...a) => (drawn ? K.cushion(...a) : room.cushion(...a)), rod = (pts, r, n = 14, sides = 6) => (drawn ? K.tube(pts, r, n, sides) : room.tube(pts, r, n, sides));
const torus = (r, t, a = 8, b = 26, arc = TAU) => (drawn ? K.torus(r, t, a, b, arc) : new THREE.TorusGeometry(r, t, a, b, arc)), lathe = (pts, n = 28) => (drawn ? K.lathe(pts, n) : new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n));
/** `more()` is drawn over the hull, or with `only` instead of it. `wear`: what it is made of (aquariumKit.js ware), `size`: units to one repeat of it. */
function smooth(key, hull, { wear = 'glaze', size = 30, only = false, emissive = 0, ...look } = {}, more = () => []) {
    const m = model(`aquarium.${key}`, hull, () => { drawn = true; const parts = [only ? [] : hull(), more()].flat(Infinity); drawn = false; return bakeGrain(parts, size); });
    m.material = ware(wear, { roughness: 0.5, ...look }); m.material.emissive.set(emissive); return m;
}
/** Something more on `parent`, of another stuff, that no shot hits. */
const trim = (parent, key, parts, look) => { const m = smooth(key, () => [p(orb(1, 6), 0xffffff)], { only: true, ...look }, parts); m.userData.noHit = true; parent.add(m); return m; };
const both = K.both, ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const sewn = (pts, color, r = 0.55) => pts.slice(1).map((q, i) => p(K.tube([pts[i], pts[i].map((v, k) => v + (q[k] - v) * 0.62)], r, 1, 5), color));
/** A flat fin in the plane x = 0: [z, y] points. */
const fin = (pts, t = 2) => profile(pts.map(([z, y]) => [-z, y]), t, t * 0.3).rotateY(Math.PI / 2);
const eye = (x, y, z, r, turn = {}) => [p(ball(r, 18), WHITE, x, y, z, turn), p(ball(r * 0.55, 14), BLACK, x + Math.sign(x) * r * 0.55, y + r * 0.1, z + r * 0.45)];

// --- Snails on the hose ---
const SHELLS = [[0xe8a13a, 0xc26a2a], [0xd86a8a, 0xa03a62], [0x6aa8d8, 0x3a6a9e]];
const shell = i => smooth(`shell${i % 3}`, () => { const [a, b] = SHELLS[i % 3], parts = []; for (let k = 0; k < 26; k++) { const t = k / 25, w = t * TAU * 2.2, r = 23 * (1 - t) ** 0.8; parts.push(p(ball(5 + 17 * (1 - t) ** 1.1, 16), k % 3 ? a : b, (t * t) * 5, 26 + Math.cos(w) * r * 0.72, -4 - Math.sin(w) * r * 0.72, { sx: 0.86 })); } return parts; }, { only: true, roughness: 0.3, size: 26 }, () => {
    // A true spiral, banded, with lines of growth, its tip standing out on one side
    const [a, b] = SHELLS[i % 3].map(c => new THREE.Color(c)), c = new THREE.Color(), pale = new THREE.Color(0xfff0d8), g = t => 0.5 ** (t * 2.6), coil = s => K.taper(range(36, k => { const t = k / 35, w = t * TAU * 2.6 - 2.3, r = 24 * g(t); return [s * (1 - g(t)) * 9, 26 + Math.cos(w) * r, -4 - Math.sin(w) * r]; }), t => 15.5 * g(t), 96, 18);
    const paint = g => K.tinted(g, (x, y, z, nx) => { const q = Math.atan2(y - 26, z + 4), d = Math.hypot(y - 26, z + 4); return c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(q * 15 + d * 0.09)).lerp(pale, 0.4 * ramp(0.8, 1, Math.abs(nx))).multiplyScalar(0.86 + 0.14 * Math.sin(q * 46)); });
    return [p(paint(coil(1)), null), p(K.ball(15.3, 18), 0xe8c8a0, 0, 26 - 0.666 * 24, -4 + 0.746 * 24, { sz: 0.8 })];
});
export function snail(i) {
    const group = new THREE.Group(), soft = smooth('snail.soft', () => [p(ball(1, 22), 0xe8cf9a, 0, 7, 4, { sx: 14, sy: 8, sz: 40 }), p(ball(12, 20), 0xe8cf9a, 0, 18, 32), ...SIDES.flatMap(s => [p(rod([[s * 5, 26, 34], [s * 8, 38, 38], [s * 10, 46, 40]], 2.2, 10, 8), 0xe8cf9a), p(rod([[s * 4, 14, 42], [s * 8, 12, 50]], 1.6, 6, 6), 0xd0a86a)]), p(rod([[-6, 13, 43], [0, 10, 45], [6, 13, 43]], 1.1, 10, 6), 0x8a5a3a)], { roughness: 0.3, wear: 'crust', size: 22 }, () => [both(q => [p(K.ball(3.2, 10), 0xf0a080, q * 8.6, 17, 40.6, { sz: 0.5 }), p(K.taper(range(12, k => [q * (13.4 + 1.4 * Math.sin(k * 1.9)), 2.4, -30 + k * 5.6]), () => 2, 26, 5), 0xf4deb0)]), range(11, k => p(K.torus(1, 0.05, 4, 14, Math.PI), 0xd0a86a, 0, 7, -26 + k * 5, { sx: 13.4 * Math.sqrt(1 - ((-30 + k * 5) / 42) ** 2), sy: 8.3, sz: 12 })), both(q => p(K.ball(2.6, 8), 0xe8cf9a, q * 10, 46, 40))]);
    const eyes = smooth('snail.eyes', () => SIDES.flatMap(s => [p(ball(5.4, 16), WHITE, s * 10, 48, 41), p(ball(2.8, 12), BLACK, s * 10.6, 48.5, 45)]), { roughness: 0.15 }, () => both(s => [p(K.ball(1, 6), WHITE, s * 10.6 + 1, 50, 47.4), p(K.dome(6, 12), 0xd8b87c, s * 10, 48.6, 40.6, { rx: -0.35 })])); soft.add(eyes);
    const house = shell(i); group.add(soft, house); return { group, soft, eyes, shell: house };
}

// --- The puffer: swells, then lets fly ---
export function puffer() {
    const group = new THREE.Group(), body = smooth('puffer', () => [p(ball(15, 28), 0xf0b040, 0, 2, 0, { sz: 1.15 }), p(ball(13.6, 24), 0xfff0cc, 0, -2.6, 0.6, { sz: 1.16 }), ...range(16, i => { const a = i * 2.4, y = 5 + 8 * pick(i); return p(ball(2.6, 8), 0x9a5a22, Math.sin(a) * 11.4, y, Math.cos(a) * 11 - 1, { sy: 0.5 }); }), p(torus(3.4, 1.5, 8, 18), 0xe8806a, 0, -0.6, 17)], { roughness: 0.3, wear: 'crust', size: 16, only: true }, () => {
        const c = new THREE.Color(), up = new THREE.Color(0xf4b03a), low = new THREE.Color(0xfff2d4), dark = new THREE.Color(0x8a4a1c);
        return [p(K.tinted(K.ball(15, 34), (x, y, z) => c.copy(low).lerp(up, ramp(-5, 1, y)).lerp(dark, 0.85 * ramp(1, 6, y) * ramp(0.58, 0.66, noise(x / 4.2 + 7, z / 4.2 + 3)))), null, 0, 1.4, 0, { sz: 1.15, sy: 1.04 }), p(K.torus(3.4, 1.5, 7, 18), 0xe8806a, 0, -0.6, 17), p(K.cushion(3, 1.4, 1, 0.4), WHITE, 0, 0.6, 17.6), p(K.ball(2.6, 9), 0x3a1a14, 0, -0.8, 16), both(s => [p(K.ball(3, 10), 0xf09a80, s * 8.6, -1, 13.4, { sz: 0.4, ry: s * 0.6 }), p(K.taper([[s * 5, 14.2, 11], [s * 9, 15.4, 9.4], [s * 13, 13.4, 6.6]], () => 1, 5, 5), 0x8a4a1c)])];
    });
    const eyes = smooth('puffer.eyes', () => SIDES.flatMap(s => eye(s * 9.6, 8, 10, 5)), { roughness: 0.15 });
    const spines = smooth('puffer.spines', () => range(46, i => { const u = 1 - 2 * (i + 0.5) / 46, a = i * 2.39996, k = Math.sqrt(1 - u * u), v = new THREE.Vector3(Math.sin(a) * k, u, Math.cos(a) * k), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); return p(new THREE.ConeGeometry(1.1, 9, 7), 0xfff0cc, v.x * 17, v.y * 17 + 1, v.z * 18, { rx: e.x, ry: e.y, rz: e.z }); }), { roughness: 0.4 }); spines.userData.noHit = true;
    const fins = SIDES.map(s => { const f = smooth('puffer.fin', () => [p(fin([[0, -5], [0, 5], [-12, 9], [-14, 0], [-12, -8]], 1.4), 0xe08a2a)], {}, () => range(4, k => p(K.taper([[0, 3 - k * 2, -1], [0, 7 - k * 4.4, -12]], u => 0.9 - 0.4 * u, 2, 4), 0xffc870))); f.position.set(s * 14, 1, -1); f.userData.noHit = true; return f; }), tail = smooth('puffer.tail', () => [p(fin([[0, -3], [0, 3], [-15, 9], [-13, 0], [-15, -9]], 1.6), 0xe08a2a)], {}, () => range(5, k => p(K.taper([[0, 2 - k, -1], [0, 7 - k * 3.5, -13.6]], u => 1 - 0.4 * u, 2, 4), 0xffc870))); tail.position.set(0, 2, -16); tail.userData.noHit = true;
    group.add(body, eyes, spines, tail, ...fins); return { group, ball: body, spines, fins, tail, eyes };
}

// --- The hermit crab, at home in a thimble ---
export function crab() {
    const C = 0xe2563a, group = new THREE.Group(), body = smooth('crab', () => [
        p(lathe([[0, 40], [11, 39], [15, 34], [19, 2], [21, 0], [18, 0], [15, 30], [0, 34]], 30), STEEL, 0, 12, -10, { rx: -0.5 }), ...range(22, i => p(ball(1.3, 6), 0x7a858e, Math.sin(i * 2.4) * (17.4 - (i % 5)), 20 + (i % 5) * 5.4, -16 - (i % 5) * 2.4 + Math.cos(i * 2.4) * 15)), p(torus(19.6, 1.8, 8, 30), BRASS, 0, 13, -10, { rx: Math.PI / 2 - 0.5 }),
        p(ball(12, 20), C, 0, 13, 10, { sy: 0.72, sx: 1.25 }), ...SIDES.flatMap(s => [p(rod([[s * 5, 18, 16], [s * 6, 27, 19]], 1.5, 6, 7), C), ...eye(s * 6, 30, 19, 4)]), p(rod([[-4, 10, 20.6], [0, 8, 21.6], [4, 10, 20.6]], 0.9, 8, 6), 0x7a2418)], { roughness: 0.32, metalness: 0.08 }, () => [p(K.torus(16.2, 1, 5, 26), 0xd8dfe4, 0, 30, -19.4, { rx: Math.PI / 2 - 0.5 }), p(K.cushion(12, 7, 1.6, 0.8), 0xf4f0e0, 0, 26, -0.4, { rx: -0.5 }), p(K.cushion(8, 1.4, 1, 0.3), RED, 0, 27, 0.7, { rx: -0.5 }), p(K.cushion(8, 1.4, 1, 0.3), RED, 0, 24.6, 2, { rx: -0.5 }), range(9, k => p(K.ball(1.1, 6), 0xff9a7a, Math.sin(k * 2.4) * (5 + k % 3 * 3), 20.4 - k % 3, 10 + Math.cos(k * 2.4) * 5)), both(s => [p(K.taper([[s * 3, 15, 21], [s * 7, 20, 32], [s * 13, 19, 42]], u => 0.8 - 0.5 * u, 8, 4), 0xf07a5a), p(K.ball(2.6, 8), 0xff9a7a, s * 10, 11, 17, { sz: 0.5 })])]);
    const claws = SIDES.map(s => { const c = smooth(`crab.claw${s}`, () => [p(rod([[0, 0, 0], [s * 8, 2, 6], [s * 8, 4, 14]], 3, 10, 8), C), p(ball(7.4, 16), C, s * 7, 5, 19, { sz: 1.3, sy: 0.75 }), p(new THREE.ConeGeometry(3.6, 13, 10), 0xf07a5a, s * 10, 5, 30, { rx: Math.PI / 2, rz: s * 0.2 }), p(new THREE.ConeGeometry(2.8, 11, 10), 0xf07a5a, s * 3.6, 5, 29, { rx: Math.PI / 2, rz: -s * 0.3 })], { roughness: 0.3 }, () => [range(4, k => p(K.ball(0.9, 6), WHITE, s * (5.4 + (k % 2) * 2), 5.4, 26 + k * 2.2)), range(5, k => p(K.ball(1.2, 6), 0xff9a7a, s * 7 + Math.sin(k * 2.4) * 4, 10, 18 + Math.cos(k * 2.4) * 4, { sy: 0.5 }))]); c.position.set(s * 13, 12, 14); return c; });
    const legs = SIDES.flatMap(s => [0, 1, 2].map(k => { const l = smooth(`crab.leg${s}`, () => [p(rod([[0, 0, 0], [s * 12, 7, 0], [s * 20, -10, 0]], 2, 10, 7), C)]); l.position.set(s * 11, 11, 12 - k * 8); l.rotation.y = s * (k - 1) * 0.4; return l; }));
    group.add(body, ...claws, ...legs); return { group, claws, legs };
}

// --- Friends ---
export function knight() {
    const R = 0xe8482a, group = new THREE.Group(), body = smooth('knight', () => [p(ball(1, 26), R, 0, 0, 0, { sx: 8.6, sy: 13, sz: 25 }), p(ball(1, 20), 0xffb03a, 0, -4, 3, { sx: 7.6, sy: 9.6, sz: 19 }), p(fin([[12, 9], [2, 24], [-14, 22], [-12, 8]], 1.6), 0xff8a3a), p(fin([[6, -9], [-4, -18], [-12, -8]], 1.4), 0xff8a3a), ...eye(7, 4, 16, 3.9), ...eye(-7, 4, 16, 3.9),
        p(new THREE.SphereGeometry(12.6, 26, 12, 0, TAU, 0, 1.45), STEEL, 0, 5.5, 13, { sx: 0.88 }), p(torus(11.4, 1.3, 8, 30), 0x8a959e, 0, 7, 13, { rx: Math.PI / 2, sx: 0.88 }), p(cushion(2.4, 9, 3, 1), 0x8a959e, 0, 5, 25), p(rod([[0, 17, 13], [0, 27, 9], [0, 30, -2], [0, 24, -10]], 3.4, 14, 9), 0x3f7fd8), ...range(5, i => p(ball(0.9, 6), BRASS, Math.sin((i - 2) * 0.55) * 11, 9, 13 + Math.cos((i - 2) * 0.55) * 12.4))], { roughness: 0.25, metalness: 0.12 }, () => [both(s => [range(5, j => range(4 - (j > 3), k => p(K.dome(3.2, 8), (j + k) % 2 ? 0xf25a36 : 0xd83c20, s * 8.3 * Math.sqrt(Math.max(0.1, 1 - ((4 - j * 5.4) / 26) ** 2 - ((6 - k * 4.4) / 13.6) ** 2)), 6 - k * 4.4, 4 - j * 5.4, { rz: -s * 1.5, sy: 0.35 }))), p(K.ball(1.1, 7), WHITE, s * 9.6, 6, 18.6), p(K.cushion(1.4, 9, 7, 2), 0x3f7fd8, s * 9, -4, 8), p(K.cushion(1.6, 7, 1.6, 0.5), GOLD, s * 9.6, -4, 8), p(K.cushion(1.6, 1.6, 5, 0.5), GOLD, s * 9.6, -3, 8)]), range(7, k => p(K.taper([[0, 27, 9 - k * 2.2], [0, 33 - Math.abs(k - 2), 5 - k * 2.8], [0, 31 - k * 1.6, -1 - k * 3]], u => 2 - 1.4 * u, 6, 5), k % 2 ? 0x6aa4f0 : 0x3f7fd8)), range(5, k => p(K.taper([[0, 9, 8 - k * 5], [0, 22 - Math.abs(k - 2) * 1.6, 4 - k * 4.6]], u => 0.8 - 0.3 * u, 2, 4), 0xffc070)), p(K.tube([[-3, -4.4, 24], [0, -5.6, 25.4], [3, -4.4, 24]], 0.7, 6, 5), 0x7a2018)]);
    const tail = smooth('knight.tail', () => [p(fin([[0, -5], [0, 6], [-15, 13], [-19, 2], [-14, -8]], 1.6), 0xff8a3a), p(fin([[-6, -5], [-62, -13], [-6, -11]], 2.4), 0xe8eef2), p(cushion(3, 10, 4, 1.2), BRASS, 0, -8, -10)], { roughness: 0.2, metalness: 0.2 }, () => [range(11, k => both(q => p(K.cone(1.3, 3.4, 4), 0xc4ced6, 0, -9.6 - k * 0.2 + q * (2.6 - k * 0.12) - 1, -14 - k * 4.2, { rx: q > 0 ? 0 : Math.PI, sx: 0.6 }))), p(K.ball(2.4, 8), RED, 0, -2.6, -10)]); tail.position.z = -23; group.add(body, tail);
    const fins = SIDES.map(s => { const f = smooth('knight.fin', () => [p(fin([[0, 3], [-13, 4], [-10, -6], [0, -2]], 1.2), 0xffb03a)]); f.position.set(s * 8, -3, 5); group.add(f); return f; });
    group.traverse(o => { o.userData.noHit = true; }); return { group, tail, fins };
}
export const SHOALS = Object.freeze([0xff7a2a, 0x3fb8ff, 0xffd83a]);
export const fish = c => { const m = smooth(`fish${c}`, () => [p(ball(1, 16), c, 0, 0, 0, { sx: 2.6, sy: 5.4, sz: 9 }), p(fin([[0, 0], [-8, 6], [-5.6, 0], [-8, -6]], 0.9), c, 0, 0, -7.6), p(fin([[4, 4], [-1, 10], [-6, 3]], 0.8), 0xffffff), p(cyl(5.3, 5.3, 1.8, 16), 0xffffff, 0, 0, 1.6, { rx: Math.PI / 2, sx: 0.52 }), ...SIDES.flatMap(s => [p(ball(1.7, 10), WHITE, s * 2, 1.4, 5.6), p(ball(0.95, 8), BLACK, s * 3, 1.5, 6.3)])], { roughness: 0.3, only: true }, () => { const a = new THREE.Color(c), q = new THREE.Color(), dark = a.clone().multiplyScalar(0.5), pale = new THREE.Color(WHITE); return [p(K.tinted(K.ball(1, 16), (x, y, z) => q.copy(a).lerp(dark, 0.7 * ramp(0.3, 0.95, y)).lerp(pale, 0.5 * ramp(-0.3, -0.9, y)).lerp(pale, ramp(0.13, 0.1, Math.abs(z - 0.2)) + ramp(0.09, 0.06, Math.abs(z + 0.52)))), null, 0, 0, 0, { sx: 2.6, sy: 5.4, sz: 9 }), p(fin([[0, 0], [-8, 6], [-5.6, 0], [-8, -6]], 0.7), c, 0, 0, -7.6), p(fin([[4.4, 4], [1, 9.4], [-7, 5.4], [-6, 2.6]], 0.6), a.clone().lerp(pale, 0.35).getHex()), p(fin([[1, -4], [-3, -9], [-6, -3]], 0.6), c), K.both(s => [p(K.ball(1.7, 9), WHITE, s * 2, 1.4, 5.6), p(K.ball(0.95, 7), BLACK, s * 3, 1.5, 6.3), p(fin([[0, 1], [-3.4, 1.8], [-4, 0.2], [-2.6, -1.4]], 0.4), a.clone().lerp(pale, 0.35).getHex(), s * 2.6, -1.4, 1.6, { ry: -s * 0.5 })])]; }); m.material.emissive.set(c); m.material.emissiveIntensity = 0.12; return m; };

// --- Weed nets, and other fittings ---
export function net() {
    const group = new THREE.Group(), bag = smooth('net', () => { const R = 56, parts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (const s of SIDES) parts.push(p(rod(range(13, k => { const v = k / 12, y = R * Math.cos(v * Math.PI), r = R * Math.sin(v * Math.PI), b = a + s * v * 1.5; return [Math.sin(b) * r, y, Math.cos(b) * r]; }), 2.3, 26, 6), i % 2 ? WEED : WEED2)); } for (let i = 0; i < 26; i++) { const u = 1 - 2 * (i + 0.5) / 26, a = i * 2.4, k = Math.sqrt(1 - u * u); parts.push(p(ball(5 + 3 * pick(i), 10), i % 3 ? WEED : 0x7cb046, Math.sin(a) * k * R, u * R, Math.cos(a) * k * R, { sy: 0.7 })); } return parts; }, { roughness: 0.8, wear: 'grit', size: 24 }, () => range(Math.round(70 * K.level().many + 12), i => { const u = 1 - 2 * ((i * 0.618) % 1), a = i * 2.4, k = Math.sqrt(1 - u * u), l = 14 + 12 * pick(i); return p(profile([[-1.6, 0], [0, -1], [1.6, 0], [4, l * 0.35], [3, l * 0.72], [0, l * 0.9], [-3, l * 0.72], [-4, l * 0.35]], 0.5), [0x86b84a, WEED, 0x6aa63c][i % 3], Math.sin(a) * k * 57, u * 57, Math.cos(a) * k * 57, { ry: a, rx: 0.35 + 0.7 * pick(i + 7), rz: pick(i + 3) * 3, order: 'YXZ' }); }));
    group.add(bag, smooth('net.ropes', () => [0, 1, 2].flatMap(i => { const a = i / 3 * TAU + 0.4, x = Math.sin(a), z = Math.cos(a); return [p(rod([[x * 18, 52, z * 18], [x * 10, 74, z * 10], [0, 96, 0]], 2.6, 12, 7), WEED2)]; }).concat(p(torus(9, 3, 8, 18), WEED2, 0, 100, 0), p(rod([[0, 104, 0], [4, 150, 3], [-3, 200, -2], [0, 250, 0]], 2.2, 20, 6), WEED2)), { roughness: 0.85, wear: 'grit', size: 24 }));
    group.traverse(o => { o.userData.noHit = true; }); return { group, bag };
}
export const pearl = () => smooth('pearl', () => [p(ball(11, 28), 0xfdf4ff)], { roughness: 0.06, emissive: 0x6a5470 });
export const portcullis = () => { const m = smooth('portcullis', () => [...[-32, -16, 0, 16, 32].flatMap(z => [p(cushion(5, 100, 5, 1.4), 0x5a4632, 0, 52, z), p(new THREE.ConeGeometry(4.4, 9, 4), DARK, 0, 3, z, { rx: Math.PI, ry: 0.78 })]), ...[24, 50, 76, 98].map(y => p(cushion(6.4, 5, 78, 1.4), 0x6d553c, 0, y, 0)), ...(drawn ? [] : [24, 50, 76, 98].flatMap(y => [-32, -16, 0, 16, 32].map(z => p(ball(2.4, 8), BRASS, 3.6, y, z))))], { roughness: 0.7, wear: 'plank', size: 60 }); trim(m, 'portcullis.nails', () => [24, 50, 76, 98].flatMap(y => [-32, -16, 0, 16, 32].flatMap(z => [p(K.dome(2.8, 9), 0x6a717a, 3, y, z, { rz: -Math.PI / 2 }), p(K.dome(2.8, 9), 0x6a717a, -3, y, z, { rz: Math.PI / 2 })])), { wear: 'iron', metalness: 0.2, roughness: 0.4 }); return m; };
export const chestLid = () => { const m = smooth('chest.lid', () => [p(new THREE.CylinderGeometry(33, 33, 100, 26, 1, false, 0, Math.PI), 0x8a4f2a, 0, 0, 33, { rz: Math.PI / 2, order: 'ZYX' }), ...(drawn ? [] : [...[-44, 0, 44].map(x => p(torus(33.6, 3, 8, 26, Math.PI), BRASS, x, 0, 33, { ry: Math.PI / 2 })), p(cushion(16, 16, 5, 2), BRASS, 0, 2, 67)])], { roughness: 0.55, wear: 'plank', size: 70 }, () => [range(5, i => { const a = (i + 1) / 6 * Math.PI; return p(K.cushion(99, 0.8, 1.4, 0.3), 0x5a3018, 0, Math.sin(a) * 33.2, 33 + Math.cos(a) * 33.2); })]); trim(m, 'chest.brass', () => [[-44, 0, 44].map(x => p(K.torus(33.6, 3, 7, 26, Math.PI), BRASS, x, 0, 33, { ry: Math.PI / 2 })), p(K.cushion(16, 16, 5, 2), BRASS, 0, 2, 67), [-44, 0, 44].flatMap(x => range(6, i => { const a = (i + 0.5) / 6 * Math.PI; return p(K.ball(1.9, 6), 0xf6dc90, x, Math.sin(a) * 36, 33 + Math.cos(a) * 36); }))], { wear: 'iron', metalness: 0.2, roughness: 0.3 }); return m; };
export const ringPull = () => smooth('ringpull', () => [p(torus(20, 4, 10, 36), RED, 0, 0, 0), ...range(11, i => p(ball(2.6, 10), STEEL, 0, 25 + i * 9.6, 0))], { roughness: 0.25, metalness: 0.15 });
export const cage = () => smooth('cage', () => [...[0, 14, 28].map(z => p(torus(38, 3, 8, 34), 0x2f8a6a, 0, 0, z - 14)), ...range(14, i => p(cyl(2.4, 2.4, 32, 8), 0x3aa880, Math.sin(i / 14 * TAU) * 38, Math.cos(i / 14 * TAU) * 38, 0, front)), p(cyl(39, 26, 26, 34, 1), 0x2f8a6a, 0, 0, -26, front), p(cyl(22, 22, 74, 24), 0x3aa880, 0, 0, -70, front), p(cyl(34, 34, 3, 30), 0x10241c, 0, 0, -13, front)], { roughness: 0.3 });
export const wheel = () => smooth('wheel', () => [p(ball(6, 14), BRASS), ...range(5, i => p(ball(1, 14), WHITE, Math.sin(i / 5 * TAU) * 17, Math.cos(i / 5 * TAU) * 17, 0, { sx: 8, sy: 15, sz: 2, rz: -i / 5 * TAU }))]);
export const badge = () => smooth('badge', () => [p(cushion(44, 26, 3, 3), WHITE), p(cushion(38, 6, 1.6, 0.6), BLUE, 0, 5, 1.6), p(cushion(26, 4, 1.6, 0.6), DARK, 0, -5, 1.6)]);
/** A bubble as big as the submarine: a skin of light. */
export function bubble() {
    bubble.look ??= [new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n; varying vec3 v; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
        fragmentShader: 'varying vec3 n; varying vec3 v; void main() { float e = 1.0 - max(dot(normalize(n), normalize(v)), 0.0), s = pow(max(dot(normalize(n), normalize(vec3(-0.45, 0.6, 0.66))), 0.0), 60.0); gl_FragColor = vec4(mix(vec3(0.7, 0.95, 1.0), vec3(1.0), s), 0.13 + 0.9 * pow(e, 1.9) + s); }' })];
    const m = new THREE.Mesh(...bubble.look); m.userData.noHit = true; return m;
}
export const algae = () => smooth('algae', () => [p(ball(0.8, 12), WEED), ...range(7, i => p(ball(0.42, 8), i % 2 ? 0x86c04a : WEED2, Math.sin(i * 2.4) * 0.62, (i % 3 - 1) * 0.5, Math.cos(i * 2.4) * 0.62))]);
export const spine = () => smooth('spine', () => [p(new THREE.ConeGeometry(0.42, 2.4, 9), 0xfff0cc)]);

// --- Mr Pleco ---
export const PLECO = Object.freeze({ long: 250, mouth: [0, -20, 104], lamp: [0, 52, 90], eyes: [36, 21, 101], gills: [[-50, -4, 52], [50, -4, 52]] });
/** Half his width and height there. */
const girth = z => { const k = (z + 120) / 240; return [16 + 38 * Math.sin(Math.min(1, k * 1.12) * Math.PI * 0.62) ** 1.15, 11 + 24 * Math.sin(Math.min(1, k * 1.05) * Math.PI * 0.6)]; };
/** From one point to the next along `L`, k 0 … 1. */
const along = (...L) => k => { const x = k * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return L[i].map((v, j) => v + (L[i + 1][j] - v) * (x - i)); };
/** One of his fins: spotted skin between n rays that run from root(k) by way of mid(k) to tip(k), its edge torn and pale. */
function web(root, mid, tip, n = 7) {
    const c = new THREE.Color(), tan = new THREE.Color(0xc2935c), dark = new THREE.Color(0x4a3422), pale = new THREE.Color(0xf0c888), wide = Math.max(n, Math.round(n * 5 * K.level().cut)), long = 6;
    const spot = (k, t) => { const a = root(k), b = mid(k), e = tip(k); t *= 1 - 0.08 * Math.abs(Math.sin(k * n * Math.PI)); return a.map((v, x) => (1 - t) ** 2 * v + 2 * t * (1 - t) * b[x] + t * t * e[x]); };
    const g = new THREE.PlaneGeometry(1, 1, wide, long), P = g.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
        const k = P.getX(i) + 0.5, t = P.getY(i) + 0.5, v = spot(k, t); P.setXYZ(i, ...v);
        c.copy(tan).lerp(dark, 0.8 * ramp(0.15, 0.06, Math.abs(noise((v[0] + v[1]) / 10 + 5, v[2] / 10) - 0.5))).lerp(pale, 0.8 * ramp(0.78, 1, t)).multiplyScalar(0.86 + 0.14 * Math.cos(k * n * TAU)).toArray(C, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals();
    return [p(g, null), range(n + 1, i => p(K.taper([spot(i / n, 0), spot(i / n, 0.5), spot(i / n, 0.97)], u => (i ? 1.8 : 3) * (1.1 - 0.8 * u), 7, 5), 0x8a6238))];
}
/** As he is drawn: plates in rows with a keel on each, a leopard's pattern, a belly in folds, whiskers, a warty snout. */
function plecoBody() {
    const c = new THREE.Color(), light = new THREE.Color(0xd0a468), mid = new THREE.Color(0x9a7248), dark = new THREE.Color(0x4a3422), belly = new THREE.Color(0xe4c698), out = [], { many } = K.level();
    const hide = (x, y, z) => { const q = noise(x / 11 + 9, z / 11 + y / 13), ring = Math.abs(q - 0.5); return c.copy(mid).lerp(light, 0.9 * ramp(0.42, 0.7, noise(x / 30, z / 26 + 4))).lerp(dark, 0.9 * ramp(0.12, 0.08, ring)).lerp(belly, ramp(-6, -18, y)); };
    for (let i = 0; i < 11; i++) { // each plate over the one behind it, its hind edge lifted
        const z = -112 + i * 19, [w, h] = girth(z), [w2, h2] = girth(z + 20), g = new THREE.CylinderGeometry(1, 1, 1, Math.round(40 * K.level().cut) + 4, 3, true).rotateX(Math.PI / 2), P = g.attributes.position;
        for (let k = 0; k < P.count; k++) { const u = 0.5 - P.getZ(k), a = Math.atan2(P.getX(k), P.getY(k)), lip = 1 + 0.085 * u ** 3 + 0.03 * Math.cos(a * 10) * (1 - Math.abs(u - 0.6)), low = Math.abs(a) > 1.9 ? 0.97 : 1; P.setXYZ(k, Math.sin(a) * (w2 + (w - w2) * u) * lip, 2 + Math.cos(a) * (h2 + (h - h2) * u) * lip * low, z + 22 - u * 25); }
        g.computeVertexNormals(); out.push(p(K.tinted(g, (x, y, zz) => hide(x, y, zz).multiplyScalar(0.74 + 0.34 * ramp(z - 2, z + 12, zz))), null));
        if (many > 0.5) for (const a of [-1.25, -0.72, -0.26, 0.26, 0.72, 1.25]) out.push(p(K.cone(2, 9, 5), 0xc4a070, Math.sin(a) * w * 1.07, 2 + Math.cos(a) * h * 1.07, z + 1, { rx: -Math.PI / 2 + 0.35 }));
    }
    out.push(p(K.tinted(K.ball(1, 40), (x, y, z) => hide(x * 47, y * 33, z * 42 + 84)), null, 0, 3, 84, { sx: 47, sy: 33, sz: 42 }), p(K.ball(1, 26), 0xe4c698, 0, -9, 30, { sx: 46, sy: 23, sz: 84 }), range(6, i => p(K.torus(1, 0.04, 4, 22, Math.PI), 0xc8a472, 0, -9, -10 + i * 15, { sx: 44, sy: 23.4, sz: 40, rz: Math.PI })));
    for (const s of SIDES) { out.push(p(K.ball(3.4, 10), dark.getHex(), s * 9, 14, 123, { sz: 0.5 }), p(K.torus(4, 1.2, 5, 14), 0xa88458, s * 9, 14, 123.4)); for (const [pts, r] of [[[[s * 30, -12, 108], [s * 50, -16, 122], [s * 64, -10, 118], [s * 72, -14, 104]], 3.4], [[[s * 24, -16, 112], [s * 36, -26, 126], [s * 48, -28, 122]], 2.8], [[[s * 10, 8, 124], [s * 20, 10, 134], [s * 32, 4, 136]], 2]]) out.push(p(K.taper(pts, u => r * (1.15 - 0.85 * u), 14, 7), 0x8a6d49)); out.push(p(K.taper([[s * 20, 37, 104], [s * 34, 42, 103], [s * 50, 33, 96]], u => 2.8 - 2.4 * Math.abs(u - 0.5), 8, 6), 0x6a4c30), p(K.ball(7, 12), 0xc07a5a, s * 32, -2, 108, { sz: 0.5, ry: s * 0.6 })); for (let k = 0; k < 9; k++) out.push(p(K.cone(1.5, 5 + k % 3 * 2, 5), 0xc4a070, s * (18 + (k % 3) * 9), 9 - (k % 4) * 4, 121 - (k % 3) * 5.4, { rx: 1.1 })); }
    out.push(p(K.tube([[-26, -4, 118], [-12, -9, 124], [0, -7, 126], [12, -9, 124], [26, -4, 118]], 1.8, 18, 6), dark.getHex())); return out;
}
export function pleco() {
    const group = new THREE.Group(), cloth = { roughness: 0.55, wear: 'rock', size: 60 };
    const at = girth, skin = { roughness: 0.5, wear: 'crust', size: 40, only: true };
    group.add(smooth('pleco', () => {
        const parts = [];
        // Plates like roof tiles, each over the one behind; a pale belly; spots
        for (let i = 0; i < 11; i++) { const z = -112 + i * 19, [w, h] = at(z); parts.push(p(ball(1, 30), i % 2 ? HULL : HULL2, 0, 2, z, { sx: w, sy: h, sz: 20 }), p(torus(1, 0.05, 6, 34, Math.PI), SPOT, 0, 2, z + 7, { sx: w * 0.985, sy: h * 0.985, sz: 40 })); }
        parts.push(p(ball(1, 34), HULL2, 0, 3, 84, { sx: 47, sy: 33, sz: 42 }), p(ball(1, 28), BELLY, 0, -9, 30, { sx: 46, sy: 23, sz: 84 }));
        for (let i = 0; i < 46; i++) { const z = -104 + 200 * pick(i), a = (pick(i + 50) - 0.5) * 2.3, [w, h] = z > 74 ? [44, 31] : at(z); parts.push(p(ball(3 + 3.4 * pick(i + 9), 10), i % 4 ? SPOT : 0xc49a5a, Math.sin(a) * w * 0.97, 3 + Math.cos(a) * h * 0.97, z, { sy: 0.5 })); }
        for (const s of SIDES) parts.push(p(ball(3.4, 10), SPOT, s * 9, 14, 123, { sz: 0.5 })); parts.push(p(rod([[-26, -4, 118], [-12, -9, 124], [0, -7, 126], [12, -9, 124], [26, -4, 118]], 1.8, 20, 7), SPOT));
        // A caretaker: blue braces over the back, a badge, a bunch of keys at the hip, barbels for a moustache
        for (const s of SIDES) parts.push(p(rod([[s * 22, 26, 40], [s * 26, 29, 10], [s * 24, 26, -20], [s * 18, 21, -48]], 4, 20, 8), BLUE), p(ball(4.6, 12), BRASS, s * 22, 29, 40), p(rod([[s * 30, -12, 108], [s * 50, -16, 122], [s * 64, -10, 118], [s * 72, -14, 104]], 2.8, 16, 8), HULL2), p(rod([[s * 24, -16, 112], [s * 36, -26, 126], [s * 48, -28, 122]], 2.2, 12, 8), HULL2));
        parts.push(p(torus(1, 0.1, 8, 40, Math.PI), BLUE, 0, 2, -50, { sx: 41, sy: 32, sz: 60 }), p(torus(9, 1.6, 8, 22), STEEL, 40, -4, -46, { ry: Math.PI / 2 }), ...range(3, i => p(cushion(2.4, 20, 5, 1), i % 2 ? BRASS : STEEL, 43, -18, -52 + i * 6, { rx: (i - 1) * 0.35 })));
        return parts;
    }, { ...cloth, only: true }, plecoBody));
    trim(group, 'pleco.kit', () => [both(s => [p(K.taper([[s * 22, 27, 40], [s * 27, 30, 10], [s * 25, 27.6, -20], [s * 19, 23, -48]], () => 4.4, 18, 7), BLUE), p(K.cushion(9, 3, 9, 1.4), GOLD, s * 23, 31, 36, { rz: -s * 0.4 })]), p(K.torus(1, 0.1, 7, 40, Math.PI), BLUE, 0, 2, -50, { sx: 42, sy: 33, sz: 60 }), p(K.cushion(17, 15, 12, 4), 0x24496f, -40, 12, -46, { rz: 0.6 }), p(K.cushion(18, 4, 13, 1.6), 0x1f3f6e, -42, 20, -46, { rz: 0.6 })], { wear: 'cloth', size: 20, roughness: 0.9 });
    trim(group, 'pleco.keys', () => [p(K.torus(9, 1.6, 7, 22), STEEL, 42, -4, -46, { ry: Math.PI / 2 }), range(4, i => [p(K.cyl(1.4, 1.4, 20, 7), i % 2 ? BRASS : STEEL, 45, -20, -55 + i * 6, { rx: (i - 1.5) * 0.35 }), p(K.torus(3.4, 1.1, 5, 12), i % 2 ? BRASS : STEEL, 45, -11, -52 + i * 4, { ry: Math.PI / 2 }), p(K.cushion(1.6, 3, 5, 0.5), i % 2 ? BRASS : STEEL, 45, -27, -55 + i * 7 - 2)])], { wear: 'iron', metalness: 0.2, roughness: 0.3 });
    const cap = smooth('pleco.cap', () => [p(lathe([[0, 22], [26, 21], [33, 14], [30, 8], [27, 0], [0, 0]], 34), BLUE, 0, 0, 0), p(cyl(28, 28, 7, 34), 0x1f3f6e, 0, 3, 0), p(ball(1, 24), 0x141a24, 0, 2, 26, { sx: 27, sy: 3.4, sz: 26, rx: 0.12 }), p(ball(4, 12), BRASS, 0, 22, 0), ...range(6, i => p(rod([[0, 22, 0], [Math.sin(i / 6 * TAU) * 19, 20.6, Math.cos(i / 6 * TAU) * 19], [Math.sin(i / 6 * TAU) * 32, 14, Math.cos(i / 6 * TAU) * 32]], 1.3, 10, 6), 0x1f3f6e)), p(cyl(8, 8, 3, 6), BRASS, 0, 9, 31, { rx: 1.35 })], { roughness: 0.8, wear: 'cloth', size: 22 }, () => [p(K.torus(29, 1.5, 5, 34), 0x162f54, 0, 7, 0, front), sewn(range(20, i => [Math.sin(i / 19 * TAU) * 33.6, 13, Math.cos(i / 19 * TAU) * 33.6]), 0x8ab0e0, 0.5), p(K.cushion(20, 9, 2, 2), GOLD, 0, 10, 32.6, { rx: -0.2 }), p(K.ball(1, 10), RED, 0, 10, 34, { sx: 5, sy: 2.6, sz: 1 }), p(profile([[4, 0], [8, 3], [8, -3]], 1.6), RED, 0, 10, 34)]); cap.position.set(0, 33, 64); cap.rotation.x = 0.1; cap.scale.setScalar(0.86); group.add(cap);
    const lamp = smooth('pleco.lamp', () => [p(cyl(8, 6, 9, 20), BRASS, 0, 0, -3, front), p(ball(7.4, 18), 0xfff0b8, 0, 0, 2, { sz: 0.6 })], { emissive: 0xffc040, roughness: 0.2 }, () => [p(K.torus(8, 1.4, 6, 20), 0xb07c28, 0, 0, 2), p(K.torus(5.4, 0.7, 4, 16), 0xb07c28, 0, 0, 6), p(K.cushion(1, 14, 1, 0.3), 0xb07c28, 0, 0, 6.4), p(K.cushion(14, 1, 1, 0.3), 0xb07c28, 0, 0, 6.4), p(K.cyl(3, 5, 8, 10), 0x1f3f6e, 0, -8, -4)]); lamp.position.set(...PLECO.lamp); group.add(lamp);
    const pupils = [], lids = []; for (const s of SIDES) { const [x, y, z] = PLECO.eyes, white = smooth('pleco.eye', () => [p(ball(11, 22), WHITE), p(torus(11, 2, 8, 26), HULL2, 0, 0, 0, front)], { roughness: 0.12 }), pupil = smooth('pleco.pupil', () => [p(ball(5.4, 14), BLACK), p(ball(1.5, 8), WHITE, 1.6, 2.4, 4)]); white.position.set(s * x, y, z); white.scale.setScalar(1.2); pupils.push(pupil); white.add(pupil);
        const lid = smooth('pleco.lid', () => [p(new THREE.SphereGeometry(12, 24, 10, 0, TAU, 0, Math.PI / 2), HULL)]); lid.position.copy(white.position); lid.scale.setScalar(1.2); lids.push(lid); group.add(white, lid); }
    const mouth = new THREE.Group(), lips = smooth('pleco.lips', () => [p(torus(19, 7, 12, 34), 0xe0987a, 0, 0, 0, front), p(torus(11, 2.6, 8, 26), 0xc26a5a, 0, -3, 0, front), p(cyl(12, 12, 2, 24), 0x2a1210, 0, 1, 0), ...range(22, i => p(ball(2.1, 8), 0xf0b498, Math.sin(i / 22 * TAU) * 24, -3, Math.cos(i / 22 * TAU) * 24))], { roughness: 0.25, wear: 'crust', size: 18 }, () => range(30, i => p(K.ball(1.5, 6), 0xffd0b8, Math.sin(i * 2.4) * (15 + i % 4 * 2.6), -6.4, Math.cos(i * 2.4) * (15 + i % 4 * 2.6)))); mouth.add(lips); mouth.position.set(...PLECO.mouth); group.add(mouth);
    const fins = SIDES.map(s => { const f = smooth(`pleco.fin${s}`, () => [p(profile([[0, -14], [0, 16], [s * 62, -8], [s * 74, -34], [s * 48, -38]], 4, 1.2).rotateX(Math.PI / 2), HULL2), ...range(5, i => p(rod([[0, 3, 10 - i * 4], [s * 34, 4, -2 - i * 7], [s * (72 - i * 5), 3, -12 - i * 6]], 1.8, 10, 6), SPOT)), ...range(7, i => p(ball(3.4, 8), SPOT, s * (18 + i * 7), 3, -4 - i * 3.4, { sy: 0.4 }))], skin, () => web(along([0, 0, 16], [0, 0, -14]), along([s * 32, 12, 8], [s * 34, 9, -22]), along([s * 62, 3, -8], [s * 77, 1, -30], [s * 66, -2, -42], [s * 44, -3, -42]))); f.position.set(s * 40, -6, 48); group.add(f); return f; });
    const sail = smooth('pleco.sail', () => [p(fin([[32, 0], [24, 58], [-14, 64], [-44, 34], [-40, 0]], 3.4), HULL2), ...range(6, i => p(rod([[0, 0, 28 - i * 12], [0, 30, 24 - i * 13], [0, 57 - i * 4.6, 20 - i * 12]], 2, 10, 6), SPOT)), ...range(11, i => p(ball(4, 8), SPOT, 0, 12 + 38 * pick(i), 20 - 50 * pick(i + 4), { sx: 0.7 }))], skin, () => web(along([0, 0, 32], [0, 0, -42]), along([3, 34, 32], [-3, 20, -44]), along([0, 62, 24], [0, 68, 0], [0, 56, -28], [0, 34, -50]), 8)); sail.position.set(0, 25, 0); group.add(sail);
    const tail = smooth('pleco.tail', () => [p(ball(1, 20), HULL, 0, 0, -10, { sx: 14, sy: 12, sz: 24 }), p(fin([[-18, -9], [-18, 10], [-78, 54], [-64, 4], [-92, -46]], 4), HULL2), ...range(6, i => p(rod([[0, 6 - i * 2.4, -20], [0, 22 - i * 10, -46], [0, 44 - i * 17, -72]], 1.9, 10, 6), SPOT))], skin, () => [p(K.ball(1, 20), 0x9a7248, 0, 0, -10, { sx: 14, sy: 12, sz: 24 }), web(along([0, 9, -20], [0, -9, -20]), along([4, 28, -46], [0, 0, -50], [-4, -24, -50]), along([0, 56, -80], [0, 24, -72], [0, 2, -66], [0, -20, -76], [0, -48, -94]), 9)]); tail.position.z = -112; group.add(tail);
    // The green coat that grows on him under the lamp
    const fur = smooth('pleco.fur', () => range(120, i => { const z = -108 + 204 * pick(i * 3 + 1), a = (pick(i * 3 + 2) - 0.5) * 2.9, [w, h] = z > 74 ? [46, 32] : at(z), n = noise(z / 30, a * 2), r = 7 + 8 * n; return p(ball(r, 9), [WEED, WEED2, 0x7cb046][i % 3], Math.sin(a) * w, 3 + Math.cos(a) * h, z, { sy: 1.1, sz: 1.25 }); }), { roughness: 1 }); fur.userData.noHit = true; fur.visible = false; group.add(fur);
    return { group, tail, fins, sail, pupils, lids, mouth, lips, lamp, fur, cap };
}
