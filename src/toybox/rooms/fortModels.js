/**
 * The blanket fort's moving pieces: the rocket, its balloon, the cat, the Martians from the television, their suction darts and
 * the tin robot. Models only, about the origin with +z ahead; fortPlay.js says what they do.
 *
 *   tube, can, hat          the rocket's stages from the bottom up, each about its own middle (their half heights: ROCKET in fortMap.js)
 *   balloon                 with its string, about its middle
 *   cat()                   { group, head, eyes: { open, shut }, tail: [link …], paw }: curled up, her nose to +z
 *   martian(i)              { body, eye, gun, legs }: his feet at the origin; MARTIAN: where his gun's muzzle is
 *   dart, cog               thrown shots (toys.js ownShot): a suction dart, a cog wheel
 *   TITAN                   the robot's measures; titan() → { group, torso, head, legs: [2], doors: [2], arms: [2], aerial, key, guts, guns, dome }
 *   titanBox, titanLid      the carton he came in, standing, its foot at the origin, its window to -x
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { ROCKET } from './fortMap.js';
import { TAU, smooth as kit } from './spaceKit.js';

const CARD = 0xc79a62, CARD2 = 0xb08350, RED = 0xd8413a, WHITE = 0xf7f3e6, BLUE = 0x2f6fc0, TEAL = 0x2fa79a, YELLOW = 0xf4c02e, STEEL = 0xb9c4cc, DARK = 0x2b2f36, PINK = 0xff8fb4, GINGER = 0xe0893a, STRIPE = 0xb25f1e, CREAM = 0xf7e3c4, SLIME = 0x7bd63c, TIN = 0x5f93b8, TIN2 = 0x3e6f96, BRASS = 0xe0b04a;
const smooth = kit('fort'), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), front = { rx: Math.PI / 2 };

// --- The rocket: a kitchen roll with cardboard fins, a drinks can, a party hat ---
const { r: R, half: [H0, H1, H2] } = ROCKET;
export const tube = () => smooth('tube', () => [
    p(cyl(R, R, 2 * H0, 36), CARD), ...Array.from({ length: 7 }, (_, i) => p(new THREE.TorusGeometry(R + 0.2, 0.7, 5, 40), CARD2, 0, -H0 + 10 + i * 16.6, 0, { rx: Math.PI / 2 - 0.2, ry: 0.1 })),
    ...[-H0 + 6, H0 - 6].map(y => p(cyl(R + 1, R + 1, 11, 36), RED, 0, y)), p(cyl(R - 6, R - 12, 14, 24), DARK, 0, -H0 - 5),
    ...[0, 1, 2, 3].map(i => p(profile([[0, 44], [0, -8], [30, -20], [30, 2]], 4), i % 2 ? RED : BLUE, Math.sin(i / 4 * TAU) * (R - 3), -H0 + 14, Math.cos(i / 4 * TAU) * (R - 3), { ry: i / 4 * TAU - Math.PI / 2 })),
    ...[0, 1].map(i => p(cyl(11, 11, 3, 20), WHITE, 0, 26 - i * 36, R, front)), ...[0, 1].map(i => p(cyl(8, 8, 4, 20), 0x7fc8f0, 0, 26 - i * 36, R, front)),
    p(cushion(20, 7, 1.6, 0.6), 0xf0e6b0, 14, 6, R - 3, { rz: 0.3, ry: 0.4 }),
], { roughness: 0.85 });
export const can = () => smooth('can', () => [
    p(lathe([[0, -H1], [R - 7, -H1], [R - 4, -H1 + 3], [R, -H1 + 9], [R, H1 - 12], [R - 6, H1 - 2], [R - 7, H1], [R - 9, H1 - 3], [0, H1 - 3]], 40), STEEL), p(cyl(R + 0.5, R + 0.5, 58, 40), TEAL, 0, -2), ...[-1, 1].map(s => p(cyl(R + 0.8, R + 0.8, 4, 40), YELLOW, 0, s * 25 - 2)),
    ...Array.from({ length: 5 }, (_, i) => p(profile(Array.from({ length: 10 }, (_, k) => [Math.sin(k / 10 * TAU) * (k % 2 ? 4 : 10), Math.cos(k / 10 * TAU) * (k % 2 ? 4 : 10)]), 1.4), YELLOW, Math.sin(i / 5 * TAU) * (R + 1), -2, Math.cos(i / 5 * TAU) * (R + 1), { ry: i / 5 * TAU })), p(cushion(9, 1.6, 17, 0.7), STEEL, 3, H1 - 1.4, 4),
], { roughness: 0.22, metalness: 0.45 });
export const hat = () => smooth('hat', () => [
    p(new THREE.ConeGeometry(R, 2 * H2, 36, 1, true), YELLOW), ...Array.from({ length: 16 }, (_, i) => { const k = (i * 0.37) % 0.85, y = -H2 + 7 + k * 2 * H2 * 0.92, r = R * (H2 - y) / (2 * H2), a = i * 2.4; return p(ball(4.6 - k * 2, 10), [RED, BLUE, TEAL, PINK][i % 4], Math.sin(a) * r, y, Math.cos(a) * r, { sx: 0.8, sz: 0.8 }); }),
    p(new THREE.TorusGeometry(R - 0.6, 2.6, 6, 34), RED, 0, -H2 + 1, 0, front), ...Array.from({ length: 9 }, (_, i) => p(cushion(3, 17, 3, 1.4), [RED, WHITE, PINK][i % 3], Math.sin(i * 0.7) * 5, H2 + 3, Math.cos(i * 0.7) * 5, { rz: -Math.sin(i * 0.7) * 0.8, rx: Math.cos(i * 0.7) * 0.8 })),
], { roughness: 0.7 });
export const balloon = () => smooth('balloon', () => [p(lathe([[0, -48], [4, -44], [16, -34], [32, -10], [37, 10], [31, 30], [16, 42], [0, 45]], 32), PINK), p(new THREE.ConeGeometry(6, 9, 12), PINK, 0, -50), p(cyl(0.7, 0.7, 34, 5), WHITE, 0, -70)], { roughness: 0.16, transparent: true, opacity: 0.93 });

// --- The cat ---
const fur = (rx, ry, rz, n, x, y, z, ring) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 - 1, k = Math.sqrt(1 - a * a * 0.8); return p(new THREE.TorusGeometry(ring * k * 0.985, 1.5, 5, 26, Math.PI), STRIPE, x + a * rx * 0.86, y, z, { ry: Math.PI / 2, sy: ry / ring * 1.01, sx: rz / ring * 1.01 }); });
export function cat() {
    const group = new THREE.Group(), look = { roughness: 0.95 };
    const body = smooth('cat', () => [p(ball(1, 26), GINGER, 0, 32, -6, { sx: 60, sy: 34, sz: 44 }), ...fur(60, 34, 44, 7, 0, 32, -6, 40), p(ball(1, 18), GINGER, -34, 24, 14, { sx: 28, sy: 24, sz: 30 }), p(cushion(48, 13, 17, 6), CREAM, 4, 8, 40, { ry: 0.15 }), p(ball(1, 16), CREAM, 26, 22, 28, { sx: 22, sy: 17, sz: 14 })], look);
    const head = new THREE.Group(), skull = smooth('cat.head', () => [
        p(ball(25, 24), GINGER, 0, 0, 0, { sx: 1.08, sy: 0.92 }), p(ball(9, 14), CREAM, -6, -8, 20), p(ball(9, 14), CREAM, 6, -8, 20), p(ball(3.4, 10), PINK, 0, -3, 28), ...[-1, 1].flatMap(s => [p(new THREE.ConeGeometry(9.5, 19, 4), GINGER, s * 17, 22, 0, { rz: -s * 0.35, ry: Math.PI / 4 }), p(new THREE.ConeGeometry(5.4, 12, 4), PINK, s * 16.4, 21, 3.6, { rz: -s * 0.35, ry: Math.PI / 4 }), ...[0, 1, 2].map(i => p(cyl(0.45, 0.25, 26, 4), WHITE, s * 23, -8 + i * 3, 19, { rz: Math.PI / 2 + s * (i - 1) * 0.22, ry: -s * 0.3 }))]),
        ...[-9, 0, 9].map(x => p(cushion(3, 12, 3, 1.4), STRIPE, x, 19, 13, { rx: -0.75 })),
    ], look);
    const lids = smooth('cat.shut', () => [-1, 1].map(s => p(new THREE.TorusGeometry(5, 1, 5, 12, Math.PI), DARK, s * 10.5, 2, 21.5, { rz: Math.PI, ry: s * 0.4 })));
    const eyes = smooth('cat.open', () => [-1, 1].flatMap(s => [p(ball(6, 16), 0xb8e04a, s * 10.5, 3, 18.4), p(ball(1, 12), 0x101010, s * 11, 3, 23.4, { sx: 1.8, sy: 4.4, sz: 1.4 })]), { roughness: 0.1, emissive: 0x2a3a08 });
    head.add(skull, lids, eyes); head.position.set(34, 46, 24); eyes.visible = false;
    const tail = []; let at = group; for (let i = 0; i < 6; i++) { const link = new THREE.Group(); link.position.set(i ? 0 : -52, i ? 0 : 22, i ? 17 : 6); link.add(smooth(`cat.tail${i}`, () => [p(new THREE.CapsuleGeometry(7.6 - i * 0.6, 17, 4, 12).rotateX(Math.PI / 2), i % 2 ? STRIPE : i === 5 ? CREAM : GINGER, 0, 0, 9)], look)); at.add(link); at = link; tail.push(link); }
    const paw = new THREE.Group(); paw.position.set(20, 22, 34); paw.add(smooth('cat.paw', () => [p(new THREE.CapsuleGeometry(8, 46, 4, 14).rotateX(Math.PI / 2), GINGER, 0, 0, 26), p(ball(11, 16), CREAM, 0, 0, 56), ...[-6, 0, 6].map(x => p(ball(4.4, 10), CREAM, x, 1, 65)), p(ball(4, 10), PINK, 0, -8, 59)], look)); paw.visible = false;
    group.add(body, head, paw); group.traverse(o => { o.userData.noHit = true; });
    return { group, head, eyes: { open: eyes, shut: lids }, tail, paw };
}

// --- Martians: rubber, one eye, a pistol for suction darts ---
export const MARTIAN = Object.freeze({ gun: [17, 24, 8], muzzle: [0, 2, 24] });
export function martian(i) {
    const body = smooth('martian', () => [p(lathe([[0, 8], [15, 9], [20, 18], [17, 32], [21, 44], [20, 58], [11, 66], [0, 68]], 26), SLIME), ...[[10, 20, 14, 3], [-12, 28, 11, 4], [4, 34, 16.6, 2.6]].map(([x, y, z, r]) => p(ball(r, 10), 0x4f9f22, x, y, z)), ...[-1, 1].flatMap(s => [p(rod([[s * 8, 64, 0], [s * 13, 78, 0], [s * 20, 84, 0]], 1.8, 8), SLIME), p(ball(4.6, 12), PINK, s * 20, 85, 0)]), p(rod([[-17, 34, 0], [-28, 30, 6], [-27, 40, 12]], 3.8, 10, 8), SLIME), p(rod([[17, 34, 0], [26, 28, 2], [18, 24, 10]], 3.8, 10, 8), SLIME), p(cushion(17, 5, 3, 1.4), 0x2c5a14, 0, 36, 19)], { roughness: 0.25, emissive: 0x16300a });
    const eye = smooth('martian.eye', () => [p(ball(12, 20), WHITE), p(ball(6.4, 16), [RED, BLUE][i % 2], 0, 0, 7.6), p(ball(3.2, 12), 0x101010, 0, 0, 11.6)], { roughness: 0.08 }); eye.position.set(0, 51, 12);
    const gun = smooth('martian.gun', () => [p(cushion(8, 9, 24, 3), 0xff7a2a, 0, 2, 4), p(cushion(6, 14, 7, 2.4), 0xff7a2a, 0, -5, -3, { rx: 0.2 }), p(cyl(3.4, 3.4, 12, 14), YELLOW, 0, 2, 19, front), p(ball(4.6, 12), BLUE, 0, 8, -2)]); gun.position.set(...MARTIAN.gun);
    const legs = [-1, 1].map(s => { const m = smooth('martian.leg', () => [p(cyl(4, 4.6, 14, 12), SLIME, 0, -4), p(cushion(12, 7, 19, 3.4), 0x4f9f22, 0, -10.6, 4)]); m.position.set(s * 8, 14, 0); return m; });
    return { body, eye, gun, legs };
}
export const dart = () => smooth('dart', () => [p(cyl(0.2, 0.2, 2.6, 8), YELLOW, 0, -0.3), p(lathe([[0.2, 0], [0.34, 0.2], [0.62, 0.42], [0.7, 0.5], [0.3, 0.34], [0, 0.3]], 16), RED, 0, 0.9), ...[0, 1, 2].map(i => p(cushion(0.7, 0.8, 0.1, 0.04), BLUE, Math.sin(i / 3 * TAU) * 0.34, -1.3, Math.cos(i / 3 * TAU) * 0.34, { ry: i / 3 * TAU + Math.PI / 2 }))]);
const wheel = (r, n, w) => { const pts = []; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, k = i % 4 < 2 ? r : r * 0.8; pts.push([Math.sin(a) * k, Math.cos(a) * k]); } return profile(pts, w); };
export const cog = () => smooth('cog', () => [p(wheel(1, 9, 0.34), BRASS), p(cyl(0.3, 0.3, 0.6, 12), DARK, 0, 0, 0, front)], { metalness: 0.5, roughness: 0.3 });

// --- The tin robot: his feet at the origin ---
export const TITAN = Object.freeze({ hip: 74, torso: [0, 76, 0], chest: 62, half: [54, 38], head: 118, arm: [66, 84, 0], key: [0, 58, -40], guns: [[-20, 66, 34], [20, 66, 34]], top: 246 });
export function titan() {
    const group = new THREE.Group(), torso = new THREE.Group(), tin = { metalness: 0.35, roughness: 0.3 }, T = TITAN; torso.position.set(...T.torso); group.add(torso);
    const rivets = (w, h, z) => [-1, 1].flatMap(a => [-1, 1].map(b => p(ball(2.6, 8), BRASS, a * w, b * h, z)));
    const legs = [-1, 1].map(s => { const m = smooth('titan.leg', () => [p(cushion(30, 58, 30, 5), TIN2, 0, -30), p(cyl(18, 18, 9, 22), STEEL, 0, -34, 0), p(cushion(40, 18, 62, 7), RED, 0, -64, 8), p(cushion(42, 5, 64, 2), DARK, 0, -72, 8), ...[-1, 1].map(k => p(cyl(4, 4, 4, 12), BRASS, k * 14, -56, 34, front))], tin); m.position.set(s * 26, T.hip, 0); group.add(m); return m; });
    const [hw, hd] = T.half, shell = smooth('titan.torso', () => [ // a tin case, open in front
        p(cushion(2 * hw, 8, 2 * hd, 3), TIN, 0, 4), p(cushion(2 * hw, 8, 2 * hd, 3), TIN, 0, 108), p(cushion(2 * hw, 108, 8, 3), TIN, 0, 56, -hd + 4), ...[-1, 1].flatMap(s => [p(cushion(9, 108, 2 * hd, 3), TIN, s * (hw - 4), 56), p(cyl(17, 17, 12, 24), STEEL, s * (hw + 4), 84, 0, { rz: Math.PI / 2 }), p(cushion(12, 108, 6, 2), TIN, s * (hw - 8), 56, hd - 2)]), p(cushion(2 * hw - 14, 24, 6, 2), TIN, 0, 17, hd - 2), p(cushion(2 * hw - 14, 12, 6, 2), TIN, 0, 103, hd - 2),
        ...[0, 1, 2].map(i => p(cyl(5, 5, 4, 16), [RED, YELLOW, SLIME][i], -20 + i * 20, 17, hd + 2, front)), p(cyl(16, 20, 10, 24), STEEL, 0, 114), ...rivets(hw - 6, 0, hd + 1).map(o => o), p(cushion(2 * hw + 2, 5, 2 * hd + 2, 2), YELLOW, 0, 30)], tin); torso.add(shell);
    const guts = smooth('titan.guts', () => [p(cushion(2 * hw - 18, 72, 6, 2), 0x3a2226, 0, 64, -22), ...[[-22, 78, 22, 11, BRASS], [16, 84, 17, 9, STEEL], [20, 50, 20, 10, BRASS], [-18, 46, 16, 8, 0xd98a4a], [0, 66, 10, 7, STEEL]].flatMap(([x, y, r, n, c]) => [p(wheel(r, n, 6), c, x, y, -10), p(cyl(3, 3, 14, 10), DARK, x, y, -8, front)]), p(ball(13, 18), 0xff6a2a, 0, 62, 4)], { metalness: 0.4, roughness: 0.35, emissive: 0x5a1e08 }); torso.add(guts);
    const guns = smooth('titan.guns', () => T.guns.flatMap(([x, y, z]) => [p(cyl(8, 9, 40, 18), DARK, x, y, z - 20, front), p(new THREE.TorusGeometry(8, 2.4, 8, 20), RED, x, y, z), p(cyl(5, 5, 2, 14), 0x050505, x, y, z + 0.4, front)]), tin); torso.add(guns);
    const doors = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * (hw - 13), 62, hd + 2); g.add(smooth(`titan.door${s}`, () => [p(cushion(41, 72, 5, 2), 0xf0ead6, -s * 20.5), p(cushion(33, 64, 6, 2), RED, -s * 20.5), p(profile(Array.from({ length: 10 }, (_, k) => [Math.sin(k / 10 * TAU) * (k % 2 ? 5.4 : 13), Math.cos(k / 10 * TAU) * (k % 2 ? 5.4 : 13)]), 2), YELLOW, -s * 20.5, 6, 3.6), p(ball(3, 10), BRASS, -s * 36, -14, 4)], tin)); torso.add(g); return g; });
    const head = new THREE.Group(); head.position.set(0, T.head, 0); torso.add(head);
    head.add(smooth('titan.head', () => [p(cushion(66, 46, 54, 9), TIN, 0, 24), p(cushion(52, 20, 6, 3), DARK, 0, 30, 26), p(cushion(38, 9, 6, 2), 0xf0ead6, 0, 9, 26), ...Array.from({ length: 6 }, (_, i) => p(cushion(1.6, 9, 7, 0.4), DARK, -15 + i * 6, 9, 26.4)), ...[-1, 1].flatMap(s => [p(cyl(10, 12, 8, 20), RED, s * 36, 24, 0, { rz: -s * Math.PI / 2 }), p(cyl(2, 2, 16, 8), STEEL, s * 44, 24, 0, { rz: Math.PI / 2 }), p(ball(4.6, 12), YELLOW, s * 53, 24)]), p(cushion(68, 5, 56, 2), YELLOW, 0, 3)], tin));
    const eyes = smooth('titan.eyes', () => [-1, 1].map(s => p(ball(7.6, 16), 0xffe070, s * 13, 30, 27)), { emissive: 0xffb020, roughness: 0.2 }); eyes.userData.noHit = true; head.add(eyes);
    const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * T.arm[0], T.arm[1], 0); g.add(smooth('titan.arm', () => [p(ball(15, 18), STEEL), ...Array.from({ length: 5 }, (_, i) => p(new THREE.TorusGeometry(9, 4, 8, 20), i % 2 ? TIN2 : STEEL, 0, -16 - i * 7, 0, front)), p(cyl(8, 8, 36, 14), DARK, 0, -30)], tin)); torso.add(g); return g; });
    const key = new THREE.Group(); key.position.set(...T.key); key.add(smooth('titan.key', () => [p(cyl(4, 4, 26, 12), BRASS, 0, 0, -12, front), ...[-1, 1].map(s => p(new THREE.TorusGeometry(15, 5, 10, 24), BRASS, s * 15, 0, -26)), p(cushion(12, 9, 8, 3), BRASS, 0, 0, -26)], { metalness: 0.6, roughness: 0.25 })); torso.add(key);
    return { group, torso, head, eyes, legs, doors, arms, key, guts, guns };
}
/** A fist: at the end of his arm it hangs down; in flight its knuckles go first (+z) and it leaves a flame. */
export const fist = () => smooth('titan.fist', () => [p(cyl(12, 14, 18, 20), STEEL, 0, 0, -12, front), p(cushion(34, 30, 30, 9), RED, 0, 0, 10), ...[-12, -4, 4, 12].map(x => p(cushion(7, 16, 12, 3.4), 0xb8302a, x, 2, 26)), p(cushion(10, 10, 22, 4.6), 0xb8302a, 18, -8, 12), p(cyl(9, 6, 5, 16), DARK, 0, 0, -23, front)], { metalness: 0.3, roughness: 0.35 });
export const aerial = () => smooth('titan.aerial', () => [p(cyl(2, 3, 30, 10), STEEL, 0, 13), ...[0, 1, 2].map(i => p(new THREE.TorusGeometry(12 - i * 3, 1.4, 6, 22), BRASS, 0, 8 + i * 7, 0, front)), p(ball(9, 18), 0xff4a3a, 0, 36)], { emissive: 0x40100a, metalness: 0.2 });
/** The lid of the carton, hinged at its back edge (the origin). */
export const titanLid = () => { const m = smooth('titan.lid', () => [p(cushion(118, 6, 146, 2), RED, -59, 0)], { roughness: 0.75 }); m.position.set(59, 244, 0); return m; };
export const titanBox = () => smooth('titan.box', () => [
    p(cushion(118, 6, 146, 2), CARD, 0, 3), p(cushion(6, 240, 146, 2), 0x2f4fa0, 57, 122), ...[-1, 1].map(s => p(cushion(118, 240, 6, 2), 0x2f4fa0, 0, 122, s * 71)), ...[-1, 1].map(s => p(cushion(6, 240, 22, 2), 0xf4c02e, -57, 122, s * 62)), p(cushion(6, 34, 146, 2), 0xf4c02e, -57, 18), p(cushion(6, 26, 146, 2), 0xf4c02e, -57, 232),
    ...Array.from({ length: 5 }, (_, i) => p(profile(Array.from({ length: 10 }, (_, k) => [Math.sin(k / 10 * TAU) * (k % 2 ? 4 : 9), Math.cos(k / 10 * TAU) * (k % 2 ? 4 : 9)]), 1.4), RED, -61, 18, -52 + i * 26, { ry: -Math.PI / 2 })), ...Array.from({ length: 5 }, (_, i) => p(cushion(2, 15, 15, 1), [RED, 0x2f4fa0][i % 2], -61, 232, -44 + i * 22, { rx: 0.1 })),
], { roughness: 0.75 });
