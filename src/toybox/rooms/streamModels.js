/**
 * The moving pieces of the stream. Models only, about the origin with +z ahead; streamPlay.js and streamBoss.js say what they do.
 *
 *   frog(i)          { group, legs: [left, right], throat }; its origin is where it sits. leap(k) stretches it: 0 sits … 1 in mid-jump
 *   beaver(o)        { group, body, head, arms: [left, right], tail, jaw, hand }: hand is where he holds what he throws, in the frame of the
 *                    right arm. `boss`: the builder himself, in helmet and braces; the apprentices wear a bandanna
 *   duck, duckling, nest
 *   gate()           the stick gate between its posts → { frame, door }; lever() → its pole with the basket on the far end (−x), hinged
 *                    at the origin
 *   prop(), trunk(i) a marked post that holds the dam; one of the dam's logs, lying along x
 *   fortress()       { group, hatch, sail, water, wheel }: the lodge that turns out to be a raft; FORT has its measures
 *   keg()            one of the four that keep it afloat
 *   log()            a drifting log, along x · stump() what an apprentice stands on
 *   snail(i), dragonfly(i) → { group, wings }, web(), pole(color), leafBoat
 *   cone, mudball    thrown shots (toys.js ownShot)
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU, pick, smooth as kit } from './spaceKit.js';

const BARK = 0x7a5636, BARK2 = 0x8c6540, DARK_BARK = 0x5a3f28, CUT = 0xe6c48e, FUR = 0x7b4a28, FUR2 = 0x9a6338, BELLY = 0xc79460, TAIL = 0x3f3430, BLACK = 0x17171a, WHITE = 0xfaf7ee, ORANGE = 0xf0872a, RED = 0xd23b2e, YELLOW = 0xf3bd2c, STEEL = 0xb9c2c9, GREEN = 0x62a83e, ROPE = 0xd8c594;
const smooth = kit('stream'), cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), torus = (r, t, a = 8, b = 24, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);
const HALF = Math.PI / 2, SIDES = [-1, 1];
/** A log between two points with pale cut ends. */
function stick(a, b, r, color = BARK, taper = 0.85) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), long = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const place = (g, y) => g.translate(0, y, 0).applyQuaternion(q).translate(...a);
    return [p(place(cyl(r * taper, r, long, 9), long / 2), color), p(place(cyl(r * taper * 0.86, r * 0.86, long + 0.8, 9), long / 2), CUT)];
}

// --- Frogs ---
export function frog(i = 0) {
    const skin = [0x6fbf3a, 0x4fa85a, 0x9cc43c][i % 3], spot = [0x4a8f2c, 0x2f7f4a, 0x7a9a28][i % 3], group = new THREE.Group();
    const body = smooth(`frog${i % 3}`, () => [
        p(ball(7, 20), skin, 0, 6.5, 0, { sy: 0.72, sz: 1.2, rx: -0.3 }), p(ball(6, 18), 0xeef0b8, 0, 5, 2, { sy: 0.7, sz: 1.15 }), p(ball(5.6, 18), skin, 0, 9.6, 6.4, { sx: 1.15, sy: 0.72 }),
        ...SIDES.flatMap(s => [p(ball(2.5, 14), skin, s * 3.5, 13, 6), p(ball(1.9, 14), 0xf6d23a, s * 3.8, 13.4, 7), p(ball(1.05, 10), BLACK, s * 3.9, 13.6, 8.3), p(rod([[s * 5, 6, 5], [s * 7.4, 3, 7], [s * 7.6, 0.4, 9.6]], 1.15, 8, 7), skin), p(cushion(4.4, 0.8, 3.4, 0.4), spot, s * 7.8, 0.4, 11)]),
        p(rod([[-4.6, 9, 9.6], [0, 7.9, 12.4], [4.6, 9, 9.6]], 0.34, 12, 5), spot), ...[[2, 11.3, -1], [-3, 10.6, -2.6], [0.4, 9.4, -6]].map(([x, y, z]) => p(ball(1.7, 10), spot, x, y, z, { sy: 0.5 })),
    ], { roughness: 0.22 });
    const throat = smooth('frog.throat', () => [p(ball(3.6, 14), 0xf6f3c4)], { roughness: 0.25 }); throat.position.set(0, 7, 9.6);
    const legs = SIDES.map(s => { const m = smooth(`frog.leg${i % 3}${s}`, () => [p(ball(3.6, 14), skin, 0, 0, 0, { sx: 0.7, sz: 1.5 }), p(rod([[0, 0, -3], [s * 2.6, -1, 4], [s * 3, -3.4, -3]], 1.3, 10, 7), skin), p(cushion(5, 0.8, 5, 0.4), spot, s * 3.4, -3.7, -1)], { roughness: 0.22 }); m.position.set(s * 5.4, 4.2, -4); return m; });
    group.add(body, throat, ...legs); group.traverse(o => { o.userData.noHit = true; });
    return { group, throat, legs, leap(k) { legs.forEach((m, n) => { m.rotation.x = 1.5 * k; m.position.z = -4 - 5 * k; m.rotation.y = (n ? 1 : -1) * 0.2 * k; }); body.rotation.x = -0.25 * k; throat.position.y = 7 + k; } };
}

// --- Beavers ---
export function beaver({ boss = false, i = 0 } = {}) {
    const group = new THREE.Group(), kind = boss ? 'boss' : `cub${i % 3}`, cloth = boss ? 0x2f5fa0 : [RED, 0x3a86c8, 0x8a4fb0][i % 3];
    const body = smooth(`beaver.body.${kind}`, () => [
        p(ball(17, 26), FUR, 0, 19, 0, { sy: 1.12, sz: 0.95 }), p(ball(14, 22), BELLY, 0, 17, 5.4, { sy: 1.02, sz: 0.82 }), ...SIDES.flatMap(s => [p(ball(7, 16), FUR2, s * 9, 6, 5, { sz: 1.2, sy: 0.8 }), p(cushion(9, 2.6, 15, 1.3), TAIL, s * 9.4, 1.4, 11), ...[-3, 0, 3].map(x => p(ball(1.7, 8), TAIL, s * 9.4 + x, 1.4, 19))]),
        ...(boss ? [p(cyl(17.6, 16.4, 13, 28), cloth, 0, 11, 0.4), ...SIDES.map(s => p(rod([[s * 7, 16, 16], [s * 8, 28, 13.4], [s * 7, 36, 0], [s * 6, 24, -16]], 1.5, 18, 6), cloth)), ...SIDES.map(s => p(ball(1.7, 10), YELLOW, s * 7, 17, 17)), p(torus(17.4, 1.6, 8, 32), 0x6d4426, 0, 11, 0.4, { rx: HALF }), p(cushion(4, 11, 3, 1), 0x8d5a34, -17, 9, 6), p(cyl(1, 1, 13, 8), CUT, -17.4, 16, 6), p(cushion(7, 3.4, 3.4, 0.8), STEEL, -17.4, 22, 6)] : [p(torus(11.4, 2.5, 8, 26), cloth, 0, 31, 1.4, { rx: HALF }), p(cone(4, 9, 4), cloth, 0, 27, 14, { rx: Math.PI - 0.3 })]),
    ], { roughness: 0.75 });
    const head = smooth(`beaver.head.${kind}`, () => [
        p(ball(13, 24), FUR, 0, 8, 1, { sy: 0.92 }), p(ball(8, 18), FUR2, 0, 4.4, 10, { sx: 1.1, sy: 0.75, sz: 0.8 }), p(ball(3.2, 14), BLACK, 0, 8.2, 16.4, { sx: 1.25, sy: 0.8 }),
        ...SIDES.flatMap(s => [p(ball(4.2, 14), FUR2, s * 10.6, 17.4, -1, { sz: 0.6 }), p(ball(3.1, 14), WHITE, s * 5.2, 12.6, 10.6), p(ball(1.7, 10), BLACK, s * 4.9, 12.6, 13.2), p(cushion(6.4, 1.6, 2, 0.7), 0x4a2a14, s * 5.4, 16.8, 11.4, { rz: s * (boss ? 0.42 : -0.15) }), p(ball(4, 12), FUR2, s * 7.4, 3.4, 10), ...[0, 1].map(k => p(rod([[s * 7, 4 - k * 1.6, 13], [s * 14, 5 - k * 3, 13.6]], 0.22, 4, 4), WHITE))]),
        ...SIDES.map(s => p(cushion(3.3, boss ? 7.4 : 5.4, 1.8, 0.6), 0xfff1c8, s * 1.8, -2.4, 14.2)),
        ...(boss ? [p(new THREE.SphereGeometry(13.6, 26, 12, 0, TAU, 0, HALF), YELLOW, 0, 14, 0, { sy: 0.85 }), p(cyl(16.4, 16.8, 1.8, 30), YELLOW, 0, 14.2, 1.4), p(cushion(4.6, 3, 27, 1.4), 0xffd65a, 0, 25, 0), p(cushion(8, 6, 1.4, 0.6), WHITE, 0, 19.4, 12.4, { rx: -0.35 }), p(cyl(1.1, 1.1, 15, 6), RED, 13.4, 17, 3, { rx: HALF - 0.2 }), p(cone(1.1, 3, 6), CUT, 13.4, 18.6, 11, { rx: HALF - 0.2 })] : []),
    ], { roughness: 0.6 }); head.position.set(0, 33, 2);
    const arms = SIDES.map(s => { const m = smooth(`beaver.arm.${s}`, () => [p(rod([[0, 0, 0], [s * 6, -7, 5], [s * 5, -10, 13]], 3.4, 10, 9), FUR), p(ball(4.2, 14), TAIL, s * 5, -10, 14.6)], { roughness: 0.75 }); m.position.set(s * 13.6, 28, 3); return m; });
    const tail = smooth('beaver.tail', () => [p(ball(10, 22), TAIL, 0, 0, -20, { sx: 1.05, sy: 0.2, sz: 1.9 }), p(cyl(4, 6, 12, 12), FUR, 0, 0, -3, { rx: HALF }), ...[-3, -2, -1, 0, 1, 2, 3].map(k => p(cushion(16 - Math.abs(k) * 2.6, 0.6, 0.8, 0.3), 0x2a2220, 0, 1.9, -20 + k * 4.4, { ry: 0.35 })), ...[-3, -2, -1, 0, 1, 2, 3].map(k => p(cushion(16 - Math.abs(k) * 2.6, 0.6, 0.8, 0.3), 0x2a2220, 0, 1.9, -20 + k * 4.4, { ry: -0.35 }))], { roughness: 0.5 }); tail.position.set(0, 7, -13);
    group.add(body, head, ...arms, tail);
    return { group, body, head, arms, tail, hand: [5, -12, 18] };
}

// --- Ducks ---
const bird = (feather, breast, wing, beak) => [
    p(ball(11, 22), feather, 0, 7, -1, { sy: 0.74, sz: 1.35 }), p(ball(8, 18), breast, 0, 7.4, 6.6, { sy: 0.9 }), p(cone(5, 10, 12), feather, 0, 11, -15, { rx: -2.1 }), ...SIDES.map(s => p(ball(8, 16), wing, s * 8, 9, -2, { sx: 0.35, sy: 0.6, sz: 1.3, rx: 0.12 })),
    p(ball(6.6, 18), feather, 0, 19, 8), p(cushion(6, 2.2, 7, 1), beak, 0, 17.6, 15.6), ...SIDES.map(s => p(ball(1.15, 10), BLACK, s * 4.6, 20.6, 11.6)),
];
export const duckling = () => smooth('duckling', () => [...bird(0xffd640, 0xffe27a, 0xf0ba2c, ORANGE), p(rod([[0, 25, 7], [1, 28, 5], [3, 29, 6]], 0.6, 6, 5), 0xffd640)], { roughness: 0.8 });
export const duck = () => smooth('duck', () => [...bird(0xa87848, 0xc79a66, 0x7a5432, 0xe08a30), ...SIDES.map(s => p(cushion(0.8, 3, 7, 0.4), 0x3f6fc4, s * 10.6, 9, -6)), p(rod([[-6, 22, 5], [0, 26.4, 7], [6, 22, 5]], 0.9, 12, 6), 0xf4ead0)], { roughness: 0.8 });
export const nest = () => smooth('nest', () => { const out = []; for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 27 + 7 * pick(i), y = 1 + 9 * pick(i + 60); out.push(p(rod([[Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a + 0.5) * (r + 3), y + 2, Math.cos(a + 0.5) * (r + 3)], [Math.sin(a + 1) * r, y + 1, Math.cos(a + 1) * r]], 1.2, 6, 5), [0xb99a5a, 0x9c7c42, 0xcdb271][i % 3])); } out.push(p(cyl(28, 24, 4, 22), 0x9c7c42, 0, 1.6), ...[0, 1, 2].map(i => p(ball(4, 14), 0xeef2e2, i * 8 - 8, 6, -10 + i * 2, { sy: 1.25 }))); return out; }, { roughness: 0.95 });

// --- The stick gate ---
export function gate(half) {
    const n = Math.floor(half * 2 / 10.4), sticks = [];
    for (let i = 0; i < n; i++) sticks.push(...stick([(i + 0.5) * 10.4 - half + 1, -24, (i % 2) * 2 - 1], [(i + 0.5) * 10.4 - half + 1 + pick(i) * 3 - 1.5, 38 + 12 * pick(i + 9), (i % 2) * 2 - 1], 5.4, [BARK, BARK2, DARK_BARK][i % 3]));
    for (const y of [-6, 26]) sticks.push(...stick([-half + 2, y, 8], [half - 2, y + 3, 8], 4.2, BARK2)); for (let i = 0; i < n; i += 2) for (const y of [-6, 26]) sticks.push(p(torus(7, 1.1, 6, 14), ROPE, (i + 0.5) * 10.4 - half + 1, y + 1.5, 5, { ry: HALF }));
    const door = smooth('gate.door', () => sticks, { roughness: 0.85 });
    const frame = smooth('gate.frame', () => [...SIDES.flatMap(s => [...stick([s * half, -44, 0], [s * half, 104, 0], 10.5, BARK), ...stick([s * (half + 34), -20, 12], [s * half, 62, 0], 5, BARK2)]), ...stick([-half - 18, 98, 0], [half + 18, 98, 0], 7, BARK2), ...SIDES.map(s => p(torus(12, 2.2, 8, 18), ROPE, s * half, 97, 0, { rx: 0.5 })), p(cyl(7, 7, 9, 18), 0x8d5a34, 0, 98, 11, { rx: HALF })], { roughness: 0.85 });
    return { frame, door };
}
export function lever() {
    const pole = smooth('gate.lever', () => [...stick([-86, 0, 0], [70, 0, 0], 4.6, BARK2), p(torus(6, 1.6, 8, 16), ROPE, 0, 0, 0, { ry: HALF }), ...Array.from({ length: 4 }, (_, i) => p(rod([[-80, 0, 0], [-80 + Math.sin(i * HALF) * 15, -16, Math.cos(i * HALF) * 15]], 0.7, 4, 5), ROPE)), p(cyl(18, 14, 8, 22), 0xb98d4e, -80, -20), p(torus(18, 1.8, 8, 26), 0x9a7038, -80, -16, 0, { rx: HALF })], { roughness: 0.85 });
    const fork = smooth('gate.fork', () => [...stick([0, -44, 0], [0, -4, 0], 6, BARK), ...SIDES.flatMap(s => stick([0, -8, 0], [0, 8, s * 9], 3.6, BARK))], { roughness: 0.85 });
    return { pole, fork };
}

// --- The dam and the fortress ---
export const trunk = i => smooth(`trunk${i % 4}`, () => [...stick([-52, 0, 0], [52, (i % 3) - 1, 0], 9.6 + (i % 3) * 1.4, [BARK, DARK_BARK, BARK2, 0x6b4c30][i % 4]), ...[0, 1, 2, 3].map(k => p(ball(9, 10), k % 2 ? 0x5d4630 : 0x6b5238, -42 + k * 27, 6, (k % 2) * 8 - 4, { sx: 1.7, sy: 0.6 })), ...[0, 1].flatMap(k => stick([-20 + k * 38, 4, 0], [-26 + k * 50, 20 - k * 5, 8], 2.6, BARK2)), ...(i % 2 ? [p(ball(6, 12), GREEN, 34, 10, 5, { sy: 0.5 }), p(ball(5, 12), 0x7fbe4a, 40, 8, 9, { sy: 0.5 })] : [])], { roughness: 0.9 });
/** Red and white, so that nobody pulls it out by mistake. Its foot is 46 below the origin. */
export const prop = () => smooth('prop', () => [...stick([0, -46, 16], [0, 52, -10], 10, BARK2, 0.9), ...[-20, 2, 24].map((y, i) => p(cyl(11.4, 11.8, 11, 18), i % 2 ? WHITE : RED, 0, y, 16 - (y + 46) / 98 * 26, { rx: -0.26 })), p(cushion(26, 16, 2.4, 1), YELLOW, 0, 40, 6, { rx: -0.2 }), p(cushion(3, 8, 2.8, 0.6), BLACK, 0, 42, 6.6, { rx: -0.2 }), p(ball(1.8, 10), BLACK, 0, 35, 8.2)], { roughness: 0.6, emissive: 0x1c0a06 });
export const FORT = Object.freeze({ r: 50, top: 74, kegs: [[-50, 1, 26], [50, 1, 26], [-50, 1, -26], [50, 1, -26]], seat: [0, 62, 4] });
export function fortress() {
    const group = new THREE.Group(), out = [];
    for (let i = 0; i < 10; i++) out.push(...stick([(i - 4.5) * 10.6, -3, -62 + 6 * pick(i)], [(i - 4.5) * 10.6, -3, 62 - 6 * pick(i + 20)], 5.8, [BARK, BARK2, DARK_BARK][i % 3]));
    // A dome of branches and mud, a door, a window with a light in it, a crooked chimney
    out.push(p(new THREE.SphereGeometry(44, 30, 14, 0, TAU, 0, HALF), 0x5d4630, 0, 0, 0, { sy: 1.12 }));
    for (let i = 0; i < 74; i++) { const a = i * 2.4, h = 0.06 + 0.8 * pick(i + 3), r = 46 * Math.cos(h * 1.2), y = 50 * Math.sin(h * 1.25), turn = a + 0.9 + pick(i) * 1.2, l = 13 + 13 * pick(i + 40); out.push(...stick([Math.sin(a) * r - Math.cos(turn) * l, y - 3, Math.cos(a) * r + Math.sin(turn) * l], [Math.sin(a) * r + Math.cos(turn) * l * 0.5, y + 5, Math.cos(a) * r - Math.sin(turn) * l * 0.5], 2.2 + 2.2 * pick(i + 7), [BARK, BARK2, DARK_BARK, 0x94704a][i % 4])); }
    for (let i = 0; i < 9; i++) out.push(p(ball(8, 10), [GREEN, 0x7fae4a, 0x4f8f45][i % 3], Math.sin(i * 2.1) * 35, 26 + 12 * pick(i), Math.cos(i * 2.1) * 35, { sy: 0.45 }));
    out.push(p(cushion(24, 30, 6, 3), 0x3f6d62, 0, 16, 43, { rx: -0.12 }), p(torus(12, 2.6, 8, 20, Math.PI), CUT, 0, 28, 44), p(ball(1.8, 10), YELLOW, 7, 16, 47), p(cushion(30, 9, 2.4, 1), CUT, 0, 47, 36, { rx: -0.6 }));
    out.push(p(cyl(5.4, 7, 34, 14), 0x9a5a48, -24, 56, -14, { rz: 0.12 }), p(cyl(7.4, 7.4, 4, 14), 0x7d4436, -26, 73, -14, { rz: 0.12 }));
    const hull = smooth('fort', () => out, { roughness: 0.88 });
    const glow = smooth('fort.window', () => [p(cyl(7, 7, 2, 20), 0xffd27a, 34, 22, 27, { rx: HALF, rz: -0.9 })], { emissive: 0xc98a20 }); glow.userData.noHit = true;
    // The mast with the flag of the firm: a gnawed log on yellow
    const sail = smooth('fort.sail', () => [p(cyl(1.5, 1.9, 74, 10), CUT, 0, 37), p(cushion(1.2, 26, 40, 0.5), YELLOW, 0, 58, 21), p(cushion(2, 5, 24, 1.6), BARK, 0, 58, 21), p(cushion(2.2, 9, 5, 1.4), BARK2, 0, 58, 10), p(cushion(2.2, 9, 5, 1.4), BARK2, 0, 58, 32), p(ball(2.6, 12), RED, 0, 75)], { roughness: 0.7 }); sail.position.set(22, 40, -16); sail.userData.noHit = true;
    // The hatch in its roof, open (the hole and the water in it) or shut
    const rim = smooth('fort.rim', () => [p(torus(17, 3.4, 8, 26), CUT, 0, 0, 0, { rx: HALF }), p(cyl(16, 16, 1, 24), 0x1d1712, 0, -1.5)], { roughness: 0.8 }); rim.position.set(0, 51, 4);
    const hatch = smooth('fort.hatch', () => [...[-2, -1, 0, 1, 2].map(k => p(cushion(7, 3.4, 34 - Math.abs(k) * 4, 1.2), [BARK2, CUT][Math.abs(k) % 2], k * 7, 2, 17)), p(cushion(34, 2.6, 5, 1), DARK_BARK, 0, 4.4, 8), p(cushion(34, 2.6, 5, 1), DARK_BARK, 0, 4.4, 26)], { roughness: 0.8 }); hatch.position.set(0, 53, -13);
    // The stern wheel he pedals once the thing is afloat
    const wheel = smooth('fort.wheel', () => [p(cyl(3, 3, 64, 12), DARK_BARK, 0, 0, 0, { rz: HALF }), ...Array.from({ length: 8 }, (_, i) => p(cushion(54, 14, 3, 1), i % 2 ? RED : CUT, 0, Math.cos(i / 8 * TAU) * 17, Math.sin(i / 8 * TAU) * 17, { rx: i / 8 * TAU })), ...SIDES.map(s => p(torus(17, 1.8, 8, 28), BARK, s * 25, 0, 0, { ry: HALF }))], { roughness: 0.7 }); wheel.position.set(0, 6, -70); wheel.visible = false;
    group.add(hull, glow, sail, rim, hatch, wheel);
    return { group, hull, sail, hatch, wheel };
}
export const keg = () => smooth('keg', () => [p(cyl(11, 11, 34, 22), 0xc9803a, 0, 0, 0, { rx: HALF }), p(ball(13, 20), 0xd68f45, 0, 0, 0, { sz: 1.15 }), ...[-12, -5, 5, 12].map(z => p(torus(z % 12 ? 13.1 : 12.2, 1.2, 8, 26), STEEL, 0, 0, z)), p(cyl(3, 3, 3, 12), RED, 0, 13, 0)], { roughness: 0.4, emissive: 0x2a1204 });

// --- What drifts by ---
export const log = () => smooth('log', () => [...stick([-34, 0, 0], [34, 0, 0], 9.5, BARK, 0.95), ...stick([12, 4, 0], [20, 20, 6], 2.8, BARK2), p(ball(6, 12), GREEN, -14, 8, 3, { sy: 0.4 })], { roughness: 0.9 });
export const stump = () => smooth('stump', () => [p(cyl(17, 22, 44, 16), BARK, 0, -14), p(cyl(15.6, 15.6, 1.4, 20), CUT, 0, 8.4), ...[4, 8, 12].map(r => p(torus(r, 0.4, 5, 22), 0xc79a5c, 0, 9.2, 0, { rx: HALF })), ...[0, 1, 2, 3].map(k => p(rod([[Math.sin(k * 1.6) * 16, -22, Math.cos(k * 1.6) * 16], [Math.sin(k * 1.6) * 30, -34, Math.cos(k * 1.6) * 30]], 5, 5, 8), DARK_BARK))], { roughness: 0.9 });
export const leaf = () => smooth('leaf', () => [p(profile([[0, -17], [8, -9], [11, 1], [7, 12], [0, 21], [-7, 12], [-11, 1], [-8, -9]], 1, 0.3).rotateX(HALF), 0x8fbf4a), p(rod([[0, 1, -20], [0, 1.2, 0], [0, 1, 18]], 0.7, 8, 5), 0xd8e08a)], { roughness: 0.6 });
export const lily = () => smooth('lily', () => [p(new THREE.CylinderGeometry(24, 23, 2, 30, 1, false, 0.25, TAU - 0.5), 0x4f9a45), p(new THREE.CylinderGeometry(17, 17, 2.4, 26, 1, false, 0.25, TAU - 0.5), 0x67ad50), ...Array.from({ length: 10 }, (_, i) => p(ball(4, 10), i % 2 ? 0xfff2f6 : 0xf3b6cc, -15 + Math.sin(i / 10 * TAU) * (i % 2 ? 3 : 6), 4 + (i % 2) * 2, -9 + Math.cos(i / 10 * TAU) * (i % 2 ? 3 : 6), { sx: 0.6, sy: 1.4, sz: 0.6 })), p(ball(2.4, 10), YELLOW, -15, 7, -9)], { roughness: 0.55 });
export const snail = i => smooth(`snail${i % 3}`, () => { const shell = [0xd9803a, 0xc9546a, 0x5a8fc0][i % 3], out = [p(rod([[0, 2.6, -13], [0, 3, 0], [0, 4, 9], [0, 11, 14]], 3, 16, 9), 0xd8b98a), ...SIDES.flatMap(s => [p(rod([[s * 1.4, 12, 15], [s * 3.4, 19, 18]], 0.6, 4, 5), 0xd8b98a), p(ball(1.4, 10), BLACK, s * 3.4, 19.4, 18)])]; for (let k = 0; k < 26; k++) { const a = k * 0.42, r = 9 - k * 0.3; out.push(p(ball(5.4 - k * 0.14, 10), k % 4 ? shell : 0xf2e2c0, 0, 13 + Math.sin(a) * r, -3 + Math.cos(a) * r, { sx: 0.95 })); } return out; }, { roughness: 0.3 });
export function dragonfly(i) {
    const group = new THREE.Group(), color = [0x2fa8d8, 0xe0503a, 0x3fc07a, 0x8a5fd8][i % 4];
    group.add(smooth(`dragonfly${i % 4}`, () => [p(ball(4, 14), color, 0, 0, 5, { sz: 1.4 }), ...[0, 1, 2, 3, 4, 5].map(k => p(ball(1.9, 10), k % 2 ? BLACK : color, 0, 0, -1 - k * 4, { sz: 1.3 })), ...SIDES.map(s => p(ball(2.7, 12), 0x1f3f3a, s * 2.2, 1.4, 11))], { roughness: 0.2 }));
    const wings = SIDES.map(s => { const m = smooth(`dragonfly.wing${s}`, () => [4, -3].map(z => p(ball(10, 14), 0xe8f8ff, s * 12, 0, z, { sy: 0.03, sz: 0.26, ry: s * (z > 0 ? -0.2 : 0.25) })), { roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }); m.position.set(0, 3, 4); group.add(m); return m; });
    group.traverse(o => { o.userData.noHit = true; });
    return { group, wings };
}
/** A cobweb 84 across between two reeds, facing z. */
export const web = () => smooth('web', () => { const out = SIDES.flatMap(s => [p(cyl(1.6, 2.2, 110, 8), 0x7a9448, s * 44, 8, 0, { rz: s * 0.05 }), p(cushion(7, 24, 7, 3.4), 0x6b4526, s * 46, 66, 0)]), spokes = 11, spot = (a, r) => [Math.sin(a) * r, 26 + Math.cos(a) * r * 0.86, 0]; for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; out.push(p(rod([[0, 26, 0], spot(a, 42)], 0.55, 3, 4), 0xffffff)); for (let k = 1; k < 6; k++) out.push(p(rod([spot(a, k * 7.4), spot(a + TAU / spokes / 2, k * 6.9), spot(a + TAU / spokes, k * 7.4)], 0.42, 4, 4), 0xf2f8ff)); } return out; }, { roughness: 0.3, emissive: 0x3a4248 });
export const pole = color => smooth(`pole${color}`, () => [...Array.from({ length: 7 }, (_, k) => p(cyl(3, 3, 14, 12), k % 2 ? WHITE : color, 0, -20 + k * 14)), p(ball(4.4, 14), color, 0, 74), p(profile([[0, -9], [24, 0], [0, 9]], 1.4, 0.3), color, 2, 62), p(torus(8, 3.4, 10, 22), WHITE, 0, 1, 0, { rx: HALF })], { roughness: 0.35 });

// --- Shots ---
export const pineCone = () => smooth('cone', () => { const out = [p(ball(0.8, 12), 0x5a3a20, 0, 0, 0, { sy: 1.35 })]; for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) { const a = (i + (r % 2) / 2) / 6 * TAU, w = Math.sin((r + 0.8) / 5.6 * Math.PI) * 0.78; out.push(p(ball(0.34, 8), 0x8a5a30, Math.sin(a) * w, -0.9 + r * 0.45, Math.cos(a) * w, { sy: 0.6 })); } return out; }, { roughness: 0.8 });
export const mudball = () => smooth('mud', () => [p(new THREE.IcosahedronGeometry(1, 1), 0x5d4430), p(ball(0.5, 8), 0x4a3424, 0.5, 0.4, 0.3), p(cyl(0.1, 0.1, 1.9, 5), BARK2, 0, 0.2, 0, { rz: 0.8 })], { roughness: 0.4 });
