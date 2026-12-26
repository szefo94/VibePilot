/**
 * What moves on the snowed-in estate. Models only, origins on the ground with +z ahead unless said otherwise; snowPlay.js and
 * snowDrift.js say what they do.
 *
 *   truck      Bruno the plough: { root, body, wheels, act(down 0 … 1, side −1 … 1), beacon }, his blade 68 wide
 *   gritter    Salty: { root, body, wheels, disc, beacon, eyes }
 *   snowman(i) one of the five: { root, balls, arms: [left, right], ball: what he holds, hat }, 74 tall, his hat from HAT up
 *   drift      Mister Drift: { root, low, mid, head } three groups with their origins in the middle of each ball (R: their radii);
 *              mid.arms, head.brows, head.eyes, head.mouth(k), head.hat, head.scarf
 *   broom, kid(i), sledge, flag
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, ORANGE = 0xf28a1e, DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xb9c2cc, GLASS = 0x9fc7d6, WHITE = 0xf6faff, SNOW = 0xf3f8ff, RED = 0xd23a32, COAL = 0x24222a, CARROT = 0xf08a30, WOOD = 0x7a5236, YELLOW = 0xf4c030, TEAL = 0x2f8f8a;
export const R = Object.freeze({ low: 62, mid: 42, head: 29 }), HAT = 56, /** The blade. `clears`: half of what it clears, a little more than its own half, so that the lane one sees is no narrower than the blade; firm: how steep the walls beside the lane stand. */
    BLADE = Object.freeze({ half: 34, clears: 48, firm: 5, ahead: 48, swing: 0.5 });
const smooth = (key, build, look = {}) => { const m = model(`snow.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.72, metalness: 0.03, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const wheel = (r, w, hub) => smooth(`wheel${r}`, () => [p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 12, 28), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.62, r * 0.62, w * 0.7, 20), hub, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 16 }, (_, k) => { const a = k / 16 * TAU; return p(cushion(w * 0.96, r * 0.16, r * 0.1, 0.6), 0x15171a, 0, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, { rx: a }); }), ...Array.from({ length: 5 }, (_, k) => p(ball(0.8, 6), STEEL, w * 0.38, Math.cos(k * 1.257) * r * 0.36, Math.sin(k * 1.257) * r * 0.36))], { roughness: 0.85 });
const wheels = (root, r, w, hub, at) => at.map(([x, z]) => Object.assign(hung(root, wheel(r, w, hub), x, r, z), { r }));
const beacon = (parent, x, y, z) => { const m = hung(parent, smooth('beacon', () => [p(cyl(2.4, 2.6, 4.6, 14), 0xffb020), p(ball(2.4, 12), 0xffb020, 0, 2.4, 0, { sy: 0.6 })], { emissive: 0xff8a10, roughness: 0.3 }), x, y, z); m.castShadow = false; return m; };

// --- The two trucks ---------------------------------------------------------------------------------------------------------------------------------
export function truck() {
    const root = new THREE.Group(), body = new THREE.Group(), arm = new THREE.Group(), blade = new THREE.Group(); root.add(body);
    body.add(smooth('truck', () => [p(cushion(30, 7, 66, 2.4), DARK, 0, 13, -4), p(cushion(33, 13, 20, 4, 0.6), ORANGE, 0, 22, 19), p(cushion(32, 21, 19, 4, 0.6), ORANGE, 0, 33, 7), p(cushion(33, 9.5, 15, 2.6), GLASS, 0, 37.5, 7), p(cushion(27, 10, 20, 2.4), GLASS, 0, 37.5, 7), p(cushion(34, 4, 22, 2), 0xfff3e0, 0, 44.6, 7), p(cushion(20, 7, 2, 1.4), DARK, 0, 22.5, 29), ...[-6, -2, 2, 6].map(x => p(cushion(1.4, 5.6, 2.4, 0.6), STEEL, x, 22.5, 29.4)),
        ...[-1, 1].flatMap(s => [p(cyl(3.3, 3.3, 2, 18), 0xfff6d2, s * 12.6, 23, 29.2, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(3.5, 0.8, 8, 18), STEEL, s * 12.6, 23, 30), p(cushion(3, 6.6, 1.6, 0.8), DARK, s * 20.6, 36, 14.5), p(cushion(6, 1.1, 1.1, 0.4), DARK, s * 18, 38, 14.5), p(cushion(1.2, 8, 9, 0.5), 0xd97410, s * 16.4, 27, 6), p(cushion(9, 5, 17, 2.4), 0x3a4048, s * 14.4, 21, -20), p(cushion(9, 5, 17, 2.4), 0x3a4048, s * 14.4, 20.4, 18.6)]),
        // The box behind the cab, with a shovel and a snowman painted on its side
        p(cushion(33, 19, 33, 2.4), 0xfff3e0, 0, 27, -21), p(cushion(34.4, 3.4, 34.4, 1.4), ORANGE, 0, 36.6, -21), p(cushion(34, 3, 34, 1.4), ORANGE, 0, 18.4, -21), ...[-1, 1].flatMap(s => [p(ball(4.2, 14), 0x8fc0ea, s * 16.8, 24.6, -24, { sx: 0.12 }), p(ball(2.9, 14), 0x8fc0ea, s * 16.8, 30.4, -24, { sx: 0.12 }), p(cushion(0.8, 2.4, 5, 0.3), DARK, s * 17, 33.6, -24), p(cushion(0.8, 11, 1.2, 0.3), WOOD, s * 17, 28, -14, { rx: 0.4 }), p(cushion(0.8, 5, 5, 0.3), RED, s * 17, 23, -16, { rx: 0.4 })]),
        p(cyl(1.6, 1.6, 23, 10), STEEL, 13, 47, -5), p(cyl(2.2, 1.6, 4, 10), STEEL, 13, 59, -5), p(cushion(30, 5, 3, 1.6), DARK, 0, 12, -38), ...[-11, 11].map(x => p(cushion(5, 3.4, 2, 0.8), RED, x, 17, -38.4)), p(cushion(30, 6, 4, 1.8), DARK, 0, 13, 30)]));
    // Eyelids over the lamps make a face of it
    body.add(smooth('truck.brow', () => [-1, 1].map(s => p(cushion(8.4, 2.2, 3, 1), 0xd97410, s * 12.6, 27.2, 30, { rz: s * -0.16 }))));
    arm.position.set(0, 13, 30); root.add(arm); arm.add(smooth('truck.arm', () => [-1, 1].map(s => p(cushion(3.6, 4, 17, 1.4), STEEL, s * 8, -2, 7)))); blade.position.set(0, -4, 17); arm.add(blade);
    blade.add(smooth('truck.blade', () => { // curved like a wave about to break
        const side = [[-3, -9], [0, -9], [-2.6, -3], [-2.6, 4], [0.6, 11], [3.6, 14], [1.6, 15], [-3, 12], [-5.4, 4], [-5.4, -3]];
        return [p(profile(side, 68, 0.5), ORANGE, 0, 0, 0, { ry: -Math.PI / 2 }), p(cushion(68, 2.4, 2.4, 0.8), STEEL, 0, -8.4, 0.6), ...[-24, -8, 8, 24].map(x => p(cushion(2.4, 20, 3.4, 0.8), 0xc86a10, x, 1, -5)), ...[-30, -18, -6, 6, 18, 30].map(x => p(cushion(4.6, 9, 0.8, 0.3), x % 12 ? WHITE : DARK, x, 5, 0, { rx: 0.3, rz: 0.5 })), ...[-1, 1].flatMap(s => [p(cyl(0.6, 0.6, 15, 6), DARK, s * 32.6, 21, 0), p(cushion(5, 4, 0.8, 0.3), RED, s * 32.6 - 2, 27, 0)])];
    }, { metalness: 0.15, roughness: 0.45 }));
    return { root, body, blade, beacon: beacon(body, 0, 49, 7), wheels: wheels(root, 11, 9, 0xfff3e0, [[-13.5, 19], [13.5, 19], [-13.5, -20], [13.5, -20]]), act(k, side) { arm.rotation.x = -0.42 * (1 - k); arm.position.y = 13 + 7 * (1 - k); blade.rotation.y = -BLADE.swing * side; } };
}
export function gritter() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    body.add(smooth('gritter', () => [p(cushion(24, 6, 50, 2), DARK, 0, 11, -2), p(cushion(25, 20, 17, 5, 1), YELLOW, 0, 24, 16), p(cushion(21, 9, 18, 3), GLASS, 0, 28, 16.6), p(cushion(26, 4, 18, 2), WHITE, 0, 35, 15.5),
        // Her drum is a salt shaker, laid on its side a little
        p(cyl(12, 13.5, 24, 26), 0xeef4f8, 0, 26, -11, { rx: -0.16 }), p(cyl(12.6, 12.6, 3, 26), TEAL, 0, 38.5, -13, { rx: -0.16 }), p(ball(12, 22), 0xc9d3da, 0, 39.5, -13.2, { sy: 0.55, rx: -0.16 }), ...Array.from({ length: 8 }, (_, k) => p(ball(1.1, 8), DARK, Math.sin(k * 0.9) * (k ? 6 : 0), 45.2 - (k ? 1.2 : 0), -14 + Math.cos(k * 0.9) * (k ? 6 : 0))), ...['S'].map(() => p(tube([[-4, 30, 0.6], [0, 32, 1], [4, 30, 0.6], [0, 27, 1], [-4, 24, 0.6], [0, 22, 1], [4, 24, 0.6]], 1.1, 24, 6), TEAL, 13, 0, -11, { ry: Math.PI / 2 })),
        p(cushion(12, 9, 9, 2), 0xd9a020, 0, 14, -29), p(cushion(23, 5, 3, 1.5), DARK, 0, 11, 26), ...[-1, 1].flatMap(s => [p(cushion(7, 4, 14, 2), 0xd9a020, s * 11.5, 17, 15), p(cushion(7, 4, 13, 2), 0xd9a020, s * 11.5, 17, -17)])]));
    const eyes = [-1, 1].map(s => { const e = smooth('gritter.eye', () => [p(ball(3.6, 16), 0xfffdf0, 0, 0, 0, { sz: 0.5 }), p(ball(1.8, 12), COAL, 0, 0, 1.3, { sz: 0.5 }), p(ball(0.6, 8), WHITE, 0.7, 0.9, 2.2)]); return hung(body, e, s * 6.5, 20, 25); });
    const disc = hung(root, smooth('gritter.disc', () => [p(cyl(8, 8, 1.2, 24), STEEL), ...[0, 1, 2, 3].map(k => p(cushion(1.2, 2.4, 7, 0.4), DARK, Math.sin(k * 1.571) * 4, 1.5, Math.cos(k * 1.571) * 4, { ry: k * 1.571 }))], { metalness: 0.3 }), 0, 7, -33);
    return { root, body, disc, eyes, beacon: beacon(body, 0, 39.5, 17), wheels: wheels(root, 9, 7, TEAL, [[-11, 15], [11, 15], [-11, -17], [11, -17]]) };
}

// --- People made of snow -------------------------------------------------------------------------------------------------------------------------------
/** A ball of snow: rolled by hand, so it is not quite round. */
const lump = (r, seed, n = 30) => { const g = new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, k = 1 + 0.028 * Math.sin(x * 5 + seed) * Math.cos(z * 6 - seed) + 0.02 * Math.sin(y * 9 + x * 4 + seed * 2); P.setXYZ(i, x * r * k, y * r * k, z * r * k); } g.computeVertexNormals(); return g; };
const twig = key => smooth(`twig.${key}`, () => [p(tube([[0, 0, 0], [0, -1, 8], [0.6, 0.5, 17], [0, 2, 24]], 1.2, 12, 6), WOOD), p(tube([[0.4, 0.3, 16], [3, 3, 21]], 0.7, 5, 5), WOOD), p(tube([[0.2, 1.3, 21], [-3, 4, 25]], 0.6, 5, 5), WOOD)], { roughness: 0.9 });
const HATS = [
    () => [p(cyl(8, 9, 10, 20), 0x3a4fa0, 0, 5), p(cyl(13, 13, 1.4, 24), 0x3a4fa0, 0, 0.6), p(cyl(9.2, 9.3, 2.4, 20), YELLOW, 0, 2.4)],
    () => [p(ball(10.5, 18), 0xd8483a, 0, 1, 0, { sy: 0.85 }), p(cyl(11.2, 11.2, 4, 22), WHITE, 0, 0.6), p(ball(3.6, 12), WHITE, 0, 11)],
    () => [p(cyl(9.5, 6.5, 13, 20), 0x7d8a94, 0, 6), p(new THREE.TorusGeometry(9.4, 0.9, 6, 22), STEEL, 0, 0.5, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(9, 0.7, 6, 18, Math.PI), STEEL, 0, 1, 0, { rx: 0.7 })],
    () => [p(cyl(8.6, 9.6, 6, 20), TEAL, 0, 3), p(cushion(14, 1.4, 9, 0.6), 0x226a66, 0, 0.8, 9), p(ball(1.8, 8), YELLOW, 0, 6.4)],
    () => [p(new THREE.ConeGeometry(10, 22, 18), 0x6a4aa8, 0, 10, 0), p(cyl(10.6, 10.6, 3.4, 20), YELLOW, 0, 0.4), p(ball(3, 10), YELLOW, 0, 22)],
];
export function snowman(i = 0) {
    const root = new THREE.Group(), body = new THREE.Group(), k = i % 5, scarf = [YELLOW, 0x3a7ac8, RED, 0xe86aa0, TEAL][k]; root.add(body);
    body.add(smooth(`man${k}`, () => [p(lump(21, k), SNOW, 0, 16), p(lump(15.5, k + 3), SNOW, 0, 37), p(new THREE.TorusGeometry(11.5, 2.8, 8, 24), scarf, 0, 46.5, 0, { rx: Math.PI / 2 }), p(cushion(5, 14, 2.6, 1), scarf, 6, 40, 13.5, { rz: 0.22, rx: -0.1 }), ...[31, 36.5, 42].map(y => p(ball(1.7, 10), COAL, 0, y, 14.6 + (y > 40 ? -1 : 0.7)))], { roughness: 0.9 }));
    const head = hung(body, smooth(`man.head${k}`, () => [p(lump(11.5, k + 7), SNOW), p(new THREE.ConeGeometry(2.2, 13, 10), CARROT, 0, 0, 16, { rx: Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(ball(1.7, 10), COAL, s * 4.2, 3.4, 10.2), p(cushion(5, 1.2, 1.6, 0.5), COAL, s * 4.4, 6.8, 10, { rz: s * 0.35 })]), ...[-4, -2, 0, 2, 4].map(x => p(ball(0.9, 8), COAL, x, -5.4 + Math.abs(x) * 0.18, 10))], { roughness: 0.9 }), 0, 56, 0);
    const hat = hung(head, smooth(`man.hat${k}`, HATS[k]), 0, 9, -1); hat.rotation.set(-0.1, 0, k % 2 ? 0.18 : -0.15);
    const arms = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(s * 13, 41, 3); g.add(twig('man')); body.add(g); return g; }), held = hung(arms[1], smooth('snowball', () => [p(lump(8, 2, 18), WHITE)], { roughness: 0.9 }), 0, 6, 27); // (his right one)
    return { root, body, head, hat, arms, ball: held };
}
export const snowball = () => smooth('snowball', () => [p(lump(8, 2, 18), WHITE)], { roughness: 0.9 });

export function drift() {
    const root = new THREE.Group(), low = new THREE.Group(), mid = new THREE.Group(), head = new THREE.Group(); root.add(low, mid, head);
    low.add(smooth('drift.low', () => [p(lump(R.low, 1, 44), SNOW), ...Array.from({ length: 26 }, (_, i) => { const y = 1 - (i + 0.5) / 13, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)), r = R.low * 0.985; return p(i % 3 ? tube([[-5, 0, 0], [0, 1.5, 0], [6, 0, 1]], 0.8, 5, 5) : ball(2.4, 8), i % 3 ? WOOD : COAL, Math.sin(a) * q * r, y * r, Math.cos(a) * q * r, { ry: a, rz: y }); })], { roughness: 0.95 })); // what one rolls up on the way: twigs and pebbles
    mid.add(smooth('drift.mid', () => [p(lump(R.mid, 5, 40), SNOW), ...[-14, 2, 18].map(y => p(cyl(4.6, 4.6, 2.6, 16), [RED, YELLOW, 0x3a7ac8][(y + 14) / 16], 0, y, Math.sqrt(R.mid ** 2 - y * y) - 0.5, { rx: Math.PI / 2 - y / R.mid }))], { roughness: 0.95 }));
    mid.arms = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(s * 36, 10, 6); const m = twig('drift'); m.scale.setScalar(2.2); g.add(m, hung(g, smooth('mitten', () => [p(cushion(15, 15, 11, 5), RED), p(ball(4, 10), RED, 7, -1, 2), p(cyl(7, 7, 4, 16), WHITE, 0, -8)]), 0, 6, 52)); mid.add(g); return g; });
    head.add(smooth('drift.head', () => [p(lump(R.head, 9, 36), SNOW), p(new THREE.ConeGeometry(5, 34, 14), CARROT, 0, -1, 42, { rx: Math.PI / 2 }), ...[0, 1, 2].map(k => p(new THREE.TorusGeometry(4.2 - k, 0.35, 5, 14), 0xc8661a, 0, -1, 32 + k * 7)), ...[-1, 1].map(s => p(ball(5.4, 12), 0xffb4b8, s * 17, -7, 21, { sz: 0.3, ry: s * 0.7 }))], { roughness: 0.95 }));
    head.eyes = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * 10.5, 7, 25.5); e.add(smooth('drift.eye', () => [p(ball(5.6, 16), COAL, 0, 0, 0, { sz: 0.55 }), p(ball(1.7, 8), WHITE, 1.6, 1.9, 2.6)])); head.add(e); return e; });
    head.brows = [-1, 1].map(s => { const b = hung(head, smooth('drift.brow', () => [p(cushion(13, 3.2, 4, 1.5), WOOD)]), s * 11, 16, 24); return b; });
    const lips = hung(head, smooth('drift.mouth', () => [p(ball(8, 16), 0x3a2430, 0, 0, 0, { sz: 0.35 }), p(ball(4.4, 10), 0xd86a78, 0, -3.5, 1, { sz: 0.35, sy: 0.6 })]), 0, -13, 24.5); lips.rotation.x = 0.35;
    head.mouth = k => lips.scale.set(1.3 - 0.25 * k, 0.14 + 0.8 * k, 1);
    // A bobble hat far too small for him, and a scarf that is the estate's washing line
    head.hat = hung(head, smooth('drift.hat', () => [p(ball(19, 22), 0x2f7fc0, 0, 0, 0, { sy: 0.9 }), p(cyl(20, 20, 6.5, 28), WHITE, 0, -1), p(ball(7, 14), WHITE, 0, 20), ...Array.from({ length: 7 }, (_, i) => p(cushion(3.6, 5, 2, 0.9), YELLOW, Math.sin(i * 0.898) * 18, 8, Math.cos(i * 0.898) * 18, { ry: i * 0.898 }))]), 0, 23, -4); head.hat.rotation.z = -0.18;
    head.scarf = hung(head, smooth('drift.scarf', () => [p(new THREE.TorusGeometry(24, 5.5, 10, 34), RED, 0, 0, 0, { rx: Math.PI / 2 }), p(cushion(11, 34, 5, 2), RED, 12, -16, 23, { rz: 0.2 }), ...[-24, -14, -4].map(y => p(cushion(11.6, 3, 5.6, 1), WHITE, 12 + y * -0.16, y - 2, 23, { rz: 0.2 }))]), 0, -24, 0);
    return { root, low, mid, head };
}

// --- What waits for him -------------------------------------------------------------------------------------------------------------------------------
export const broom = () => smooth('broom', () => [p(cyl(1.5, 1.7, 66, 8), WOOD, 0, 33), p(cyl(6.5, 2.6, 9, 12), RED, 0, 65), ...Array.from({ length: 30 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 30) * 7; return p(cyl(0.45, 0.7, 27, 4), [0xc79a4c, 0xb0843a, 0xd8b064][i % 3], Math.sin(a) * q * 1.25, 80, Math.cos(a) * q * 1.25, { rx: Math.cos(a) * 0.17, rz: -Math.sin(a) * 0.17 }); })]);
export function kid(i = 0) {
    const root = new THREE.Group(), k = i % 4, coat = [0xe8503f, 0x3a8ad0, 0xf0b030, 0x8a5ac0][k], hat = [0x2f7fc0, 0xe8503f, 0x4aa060, 0xf0a0c0][k];
    root.add(smooth(`kid${k}`, () => [p(cushion(15, 19, 11, 5, 1), coat, 0, 20), p(ball(7.4, 16), 0xf4c8a4, 0, 36), p(ball(8, 16), hat, 0, 38.5, -0.6, { sy: 0.9 }), p(cyl(8.2, 8.2, 3, 18), WHITE, 0, 37, 0, { rx: 0.15 }), p(ball(3, 10), WHITE, 0, 47), p(new THREE.TorusGeometry(6, 2, 8, 18), hat, 0, 29, 0, { rx: Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(ball(1, 8), COAL, s * 2.7, 35.4, 6.8), p(ball(1.5, 8), 0xf09a90, s * 4.2, 33, 6, { sz: 0.5 }), p(cyl(3.2, 3, 11, 10), 0x3a4a70, s * 3.8, 6), p(cushion(6.4, 5, 10, 2), 0x5a3a2a, s * 3.8, 2.6, 1.5)]), p(ball(1.2, 8), 0xf0a08a, 0, 34, 7.6)]));
    const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 8.5, 26, 0); g.add(smooth(`kid.arm${k}`, () => [p(cyl(2.7, 2.9, 12, 10), coat, 0, -5), p(ball(3, 10), hat, 0, -12)])); root.add(g); return g; }); return { root, arms };
}
export const sledge = () => smooth('sledge', () => [...[-1, 1].map(s => p(tube([[s * 8, 1, -18], [s * 8, 1, 10], [s * 8, 4, 18], [s * 8, 10, 20]], 1.2, 18, 6), RED)), ...[-12, -4, 4, 12].map(z => p(cushion(20, 1.8, 6, 0.7), 0xc89058, 0, 8, z)), ...[-1, 1].flatMap(s => [-10, 8].map(z => p(cyl(0.9, 0.9, 7, 6), RED, s * 8, 4.5, z)))]);
/** A little flag on a stick with a mark as high as a bank has to be: its cloth is a mesh of its own, for its colour changes. */
export function flag() {
    const root = new THREE.Group(); root.add(smooth('flag.pole', () => [p(cyl(1.3, 1.3, 62, 8), 0xf4f4f0, 0, 31), ...[8, 24, 40].map(y => p(cyl(1.5, 1.5, 8, 8), RED, 0, y)), p(ball(2.4, 10), YELLOW, 0, 63)]));
    const cloth = hung(root, new THREE.Mesh(profile([[0, 0], [22, -7], [0, -15]], 1.2, 0.3), new THREE.MeshStandardMaterial({ color: 0xe8402f, emissive: 0x501008, roughness: 0.7, side: THREE.DoubleSide })), 0, 60, 0); cloth.userData.noHit = true; cloth.castShadow = true; return { root, cloth };
}
