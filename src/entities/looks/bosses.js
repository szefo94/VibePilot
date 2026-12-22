/**
 * How the six freaky bosses look (rigs and hit shapes: entities/bossModels.js). Every function gives the geometries for
 * that boss's joints, each in its joint's own frame. Names ending in `Glow` are drawn with the boss's glowing material.
 *
 *   kaiju    a charcoal-green reptile with maple-leaf back plates and a cream belly
 *   kraken   a wine-red squid with pale suckers and lamp eyes
 *   golem    basalt boulders over a molten inside
 *   titan    a blue-grey war machine with orange hazard panels
 *   alien    a black, ribbed horror with a long glassy skull and green sacs
 *   zombot   a rusty riveted torso with a green dead head and a cannon for an arm
 */
import { foil } from '../../core/loft.js';
import { ARMOUR, BONE, CHITIN, CHROME, GLASS, HIDE, LAMP, MATT, METAL, P, PAINT, PLAIN, Pm, ROCK, SCALES, SLIME, around, at, ball, bar, boxAt, brick, lazyLooks, mark, pipe, sheet, side, slabX, slabZ, smooth, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';
import { boulder, eye, link, mix, mottled, noise, rounded, thorn, upright } from './creature.js';

const SIDES = [-1, 1], UP = new THREE.Vector3(0, 1, 0);
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat(Infinity);

// --- Kaiju ---------------------------------------------------------------------------------------------------------------------------------
/** A jagged leaf-shaped plate standing up from its base at the origin, `h` tall, its flat sides left and right. */
const leaf = (h, w, t) => slabX([[-w * 0.35, -h * 0.12], [w * 0.35, -h * 0.12], [w * 0.52, h * 0.16], [w * 0.36, h * 0.3], [w * 0.62, h * 0.46], [w * 0.3, h * 0.6], [w * 0.34, h * 0.78], [0, h], [-w * 0.2, h * 0.76], [-w * 0.5, h * 0.7], [-w * 0.36, h * 0.5], [-w * 0.66, h * 0.3], [-w * 0.46, h * 0.12]], t, t * 0.35);
export const kaijuLooks = lazyLooks(() => {
    const DARK = 0x38453a, LIGHT = 0x5d7058, CREAM = 0xb5a878, hide = mottled(DARK, LIGHT, 9), CLAW = 0xe9dfc3, SPINE = [-9.6, -15.4, -17.2, -17.8, -18.1, -18.4]; // how far back the skin is at each back plate
    const torso = [
        P(upright([{ y: 33, w: 7, front: 13, back: 0 }, { y: 27, w: 10, front: 13.5, back: 7 }, { y: 19, w: 14.5, front: 14.5, back: 14 }, { y: 9, w: 17.5, front: 17.5, back: 17 }, { y: -4, w: 18.4, front: 20, back: 18 }, { y: -17, w: 18.6, front: 18.5, back: 18.5 }, { y: -27, w: 14, front: 11, back: 16 }, { y: -31, w: 7, front: 5, back: 9 }], { seg: 36, rings: 34 }), hide, SCALES),
        ...range(11, i => { const y = 23 - i * 4.4, t = i / 10, w = 8.6 + 3.4 * Math.sin(t * Math.PI), z = 12 + 7.4 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62); return P(at(ball(1, w, 3.5, 1.7, 22, 8).rotateX(-0.22), 0, y, z + 0.5 - (t > 0.75 ? (t - 0.75) * 24 : 0)), smooth(([, py]) => mix(0x8d8055, CREAM, 0.5 + (py - y) / 5)), HIDE); }),   // belly plates
        ...range(18, i => { const a = 0.55 + (i % 6) * 0.42, y = 16 - Math.floor(i / 6) * 13, s = i % 2 ? 1 : -1; return thorn([s * 16 * Math.sin(a), y, -16 * Math.cos(a) * 0.9], [s * Math.sin(a), 0.3, -Math.cos(a)], 3, 1.2, 0x2a332b); }),
        ...range(6, i => P(at(ball(2.6 - i * 0.2, 1, 1.5, 0.8), 0, 24 - i * 8, SPINE[i] + 0.4), 0x6a2f28, SLIME)),                          // raw sockets under the plates
        ...SIDES.map(s => P(at(ball(7, 0.9, 1.05, 1), s * 13.6, 13, 5), hide, SCALES)),                                                                                                       // shoulders
    ];
    const leg = s => [
        P(pipe([[-s * 2, 7, 0], [s * 0.8, -4, 2.5], [s * 0.6, -14, 2], [0, -22, -2], [0, -31, 0]], t => (t < 0.3 ? 10.6 - t * 4 : 9.4 - (t - 0.3) * 4.4), 20, 18), hide, SCALES), P(at(ball(7.4, 1, 0.55, 1.35, 18, 10), 0, -30.5, 2.5), hide, SCALES),
        ...[-1, 0, 1].flatMap(c => [P(at(ball(3, 1, 0.85, 1.7, 12, 8), c * 4.2, -31, 9 - Math.abs(c)), hide, SCALES), thorn([c * 4.5, -31, 12.6 - Math.abs(c)], [c * 0.15, -0.18, 1], 5, 1.4, CLAW, 0.25, [0, -1, 0])]),
    ];
    const arm = s => [
        P(pipe([[-s * 2, 2, -3], [s * 2.4, -4, 0], [s * 2.6, -8.5, 4], [s * 0.6, -10.5, 10]], t => 5 - t * 2.4, 16, 14), hide, SCALES), P(at(ball(2.9, 1.1, 0.8, 1.2), s * 0.4, -10.8, 11), hide, SCALES),
        ...[-1, 0, 1].map(c => thorn([s * 0.4 + c * 1.7, -11.2, 13], [c * 0.2, -0.25, 1], 4.6, 0.9, CLAW, 0.35, [0, -1, 0])), thorn([-s * 2, -10.4, 11], [-s * 0.8, -0.2, 0.7], 3.4, 0.8, CLAW, 0.3, [0, -1, 0]),
    ];
    const neck = [P(pipe([[0, -8, -3], [0, 0, 0], [0, 6, 3], [0, 10, 5]], t => 10.4 - t * 3.4, 24, 10), hide, SCALES), ...range(3, i => P(at(ball(1, 6 - i * 0.7, 2.6, 1.6, 18, 8), 0, -4 + i * 3.2, 6.8 + i * 1.1), CREAM, HIDE)), ...range(3, i => thorn([0, 2 + i * 4, -8 + i * 3], [0, 0.6, -1], 4 - i * 0.4, 1.4, 0x2a332b))];
    const head = [
        P(at(ball(4.6, 1.1, 1.05, 1.2), 0, -4.6, 2.4), 0x6a1f22, SLIME), ...SIDES.map(s => P(pipe([[s * 5.6, -1, 1], [s * 5.4, -4.6, 2.6], [s * 4.4, -8, 2]], t => 2 - t * 0.8, 9, 8), hide, SCALES)), // the gullet and the cheeks
        P(rounded([{ z: 16.4, w: 1.4, top: 0.6, bottom: -2.2 }, { z: 15.2, w: 3.4, top: 2.0, bottom: -3.0, n: 2.4 }, { z: 11, w: 4.7, top: 2.9, bottom: -3.2, n: 2.6 }, { z: 6, w: 6.1, top: 4.6, bottom: -3.6, n: 2.4 }, { z: 1, w: 7.2, top: 6.4, bottom: -4.4 }, { z: -5, w: 6.4, top: 6.0, bottom: -5 }, { z: -9, w: 3.4, top: 3, bottom: -4 }], { seg: 28, rings: 24 }), ([x, y, z], [, ny]) => (ny < -0.7 && z > 0 ? 0x7a3a34 : mix(DARK, LIGHT, 0.5 + 0.9 * noise([x, y, z], 5))), SCALES),
        ...SIDES.flatMap(s => [
            P(at(ball(1.9, 1.2, 0.7, 2.2).rotateZ(-s * 0.4), s * 4.8, 4.5, 6.4), 0x2c372e, SCALES), ...eye([s * 5.0, 2.7, 7.6], 1.35, [s, 0.05, 0.75], { iris: 0xffb52a }),                                    // heavy brows over amber eyes
            P(at(ball(0.55, 1, 0.8, 1), s * 1.7, 1.5, 15.3), 0x0d0f0d, MATT), ...[0, 1, 2].map(i => thorn([s * (4.6 - i * 0.6), 5.4 - i * 1.8 + 0.6, -5 - i * 0.6], [s * 0.45, 0.55 - i * 0.35, -1], 7 - i * 1.6, 1.5 - i * 0.3, 0x59563f, 0.2, [0, 1, 0])),
            ...range(9, i => thorn([s * (1.2 + Math.min(i, 5) * 0.72), -3.0, 15.3 - i * 1.25], [0, -1, 0.12], i === 2 || i === 5 ? 3 : 1.8, 0.5, 0xf2ead2)),
        ]),
        ...range(4, i => thorn([0, 5.6 - i * 0.1, 4 - i * 3.4], [0, 0.9, -0.6], 2.6, 1.0, 0x2a332b)),
    ];
    const jaw = [
        P(rounded([{ z: 15, w: 1.2, top: -1.6, bottom: -3 }, { z: 13.4, w: 3.0, top: -0.8, bottom: -3.8, n: 2.6 }, { z: 7, w: 4.6, top: -0.2, bottom: -4.4, n: 2.6 }, { z: 0, w: 5.8, top: 0.2, bottom: -4.6 }, { z: -4, w: 4, top: 0.4, bottom: -3 }], { seg: 24, rings: 14 }), (p, [, ny]) => (ny > 0.75 ? 0x9a3f3a : ny < -0.4 ? CREAM : hide(p)), HIDE),
        P(pipe([[0, 0, 0], [0, 0.9, 5], [0, 0.7, 10], [0, 1.4, 12.6]], t => 2 - t * 1.4, 10, 10), 0xc05060, SLIME), ...SIDES.flatMap(s => range(8, i => thorn([s * (1.0 + Math.min(i, 5) * 0.66), -0.8, 13.6 - i * 1.3], [0, 1, 0.15], i === 1 ? 2.8 : 1.6, 0.46, 0xf2ead2))),
    ];
    const tailLinks = Object.fromEntries(Array.from({ length: 6 }, (_, i) => { const r = 9 - i * 1.17; return [`tail${i}`, [P(link(UP, 10, r + 0.5, r - 0.7, 22), hide, SCALES), ...SIDES.map(s => thorn([s * r * 0.8, 5, r * 0.3], [s, 0.2, 0.3], 2.6 - i * 0.25, 0.9, 0x2a332b))]]; }));
    const plates = c => range(2, k => { const i = c * 2 + k, y = 24 - i * 8, z = SPINE[i], h = 17 - Math.abs(i - 2) * 2.2; return [leaf(h, h * 0.9, 1.1), ...SIDES.map(s => leaf(h * 0.55, h * 0.5, 0.8).rotateZ(-s * 0.35).translate(s * 5.2, 0, 2.2))].map(g => P(g.rotateX(-1.05 - i * 0.05).translate(0, y, z), p => mix(0x3d5560, 0xdff2ff, Math.hypot(p[1] - y, p[2] - z) / h), BONE)); });
    const tailPlates = range(6, i => i).map(i => P(leaf(7.5 - i * 0.9, 6.5 - i * 0.7, 0.8).rotateX(1.35).translate(0, 4.5, 8 - i * 1.1), p => mix(0x3d5560, 0xdff2ff, (p[2] - 6 + i) / 6), BONE));
    return { torso, legL: leg(-1), legR: leg(1), armL: arm(-1), armR: arm(1), neck, head, jaw, ...tailLinks, plates0Glow: plates(0), plates1Glow: plates(1), plates2Glow: plates(2), ...Object.fromEntries(tailPlates.map((p, i) => [`tailPlate${i}Glow`, [p]])) };
}, { tile: 14 });

// --- Kraken ------------------------------------------------------------------------------------------------------------------------------------
export const krakenLooks = lazyLooks(() => {
    const WINE = 0x7d2140, ROSE = 0xc4506e, PALE = 0xf0c2c0, skinTone = smooth(p => mix(WINE, ROSE, 0.42 + 0.8 * noise(p, 7)));
    const mantle = [ // in the mantle's own frame, its middle at the origin
        P(upright([{ y: 37, w: 0.6, front: 0.6, back: 0.6 }, { y: 33, w: 5, front: 5, back: 5 }, { y: 24, w: 12, front: 12.4, back: 12.6 }, { y: 8, w: 18.6, front: 19, back: 20 }, { y: -8, w: 19.6, front: 20, back: 20.4 }, { y: -22, w: 16.5, front: 17, back: 16 }, { y: -30, w: 12.5, front: 13, back: 11 }], { seg: 36, rings: 34 }), skinTone, SLIME),
        ...SIDES.flatMap(s => sheet((u, v) => { const y = 34 - v * 30, reach = Math.sin(v * Math.PI) ** 0.7 * 13; const base = 4 + v * 13; return [s * (base - 1.5 + reach * u), y + Math.sin(v * 9 + u * 2) * u * 1.4 + u * 3, -2 + Math.sin(v * 11) * u * 2.2]; }, 6, 16).map(g => P(g, p => mix(WINE, ROSE, 0.3 + Math.abs(p[0]) / 34), SLIME))), // arrow fins
        ...range(16, i => { const a = i * 2.4, y = -14 + (i * 7.3) % 40, r = 19.4 * Math.sqrt(Math.max(0, 1 - ((y + 2) / 38) ** 2)); return P(at(ball(1.2 + (i % 3) * 0.5, 1, 1, 0.5, 8, 6).rotateY(a), Math.sin(a) * r, y, Math.cos(a) * r), 0xe88a9a, SLIME); }), // warts
        ...range(7, i => P(at(turned([[1.5, 0], [1.1, 1.2], [0.7, 1.4], [0.5, 0.6]], 8).rotateX(-1.4), -9 + i * 1.7 + (i % 2) * 2, 6 + (i % 3) * 4.4, -20.4 + Math.abs(i - 3) * 0.5), 0xc9c0a8, ROCK)), // barnacles
    ];
    const head = [
        P(at(ball(16, 1.1, 0.78, 1.1, 32, 18), 0, 0, 2), skinTone, SLIME), P(at(ball(12, 1.05, 0.6, 1), 0, 9, 0), skinTone, SLIME),
        ...SIDES.flatMap(s => [P(at(new THREE.TorusGeometry(4.6, 1.5, 10, 22).rotateY(s * 0.62), s * 10.2, 4, 12.4), WINE, SLIME), P(at(ball(4.9, 1.1, 0.5, 1).rotateZ(-s * 0.3), s * 10.2, 8.2, 12), WINE, SLIME)]),                                   // lids: it glowers
        P(at(ball(4.4, 1, 1, 0.8), 0, -8, 11), 0x4a1428, SLIME), thorn([0, -6.4, 12], [0, -0.35, 1], 7, 3.2, 0x1e1512, 0.5, [0, -1, 0], CHITIN, 10), thorn([0, -10.6, 12], [0, 0.35, 1], 4.6, 2.6, 0x2a1d18, 0.3, [0, 1, 0], CHITIN, 10),                       // beak
        P(pipe([[8, -7, 8], [10.5, -9, 13], [11, -8, 17]], t => 2.4 - t * 0.5, 12, 8, false), ROSE, SLIME),                                                                                                                                       // siphon
        ...range(4, i => { const a = ([7, 0, 1, 6][i] + 0.5) / 8 * Math.PI * 2; return [P(at(ball(3.7, 1, 0.8, 1), Math.sin(a) * 13, -7.4, Math.cos(a) * 13), 0x8a2a44, SLIME), P(at(tubeY(2.9, 3.4, 1.4, 14), 0, 0, 0).rotateX(Math.cos(a) * 1.2).rotateZ(-Math.sin(a) * 1.2).translate(Math.sin(a) * 14, -6.4, Math.cos(a) * 14), 0xf3a9a4, SLIME)]; }), // stumps under the arms that come off
    ];
    const eyes = SIDES.map(s => P(at(ball(4.5, 1, 1, 1, 22, 16), s * 10, 4, 12), 0xd8a030, PLAIN)), pupils = SIDES.flatMap(s => [P(at(ball(1, 2.5, 1.05, 0.55, 16, 10).rotateY(s * 0.42), s * 11.7, 3.7, 16.0), 0x0a0a0a, GLASS), P(at(ball(0.7), s * 12.6, 6, 15.6), 0xffffff, PLAIN)]);
    const arms = Object.fromEntries(Array.from({ length: 7 }, (_, k) => {
        const r = 3.6 - k * 0.4, r1 = r - 0.4;
        return [`arm${k}`, [
            P(link(UP, 7.5, r, r1, 18), ([, y, z]) => (z < -r * 0.45 ? PALE : mix(WINE, ROSE, 0.35 + 0.35 * Math.sin((y + k * 7.5) * 0.9) + (z > 0 ? 0 : 0.25))), SLIME),
            ...range(4, i => SIDES.flatMap(s => { const y = 0.6 + i * 1.8, q = r + (r1 - r) * (y / 7.5), c = q * 0.42; return P(at(turned([[c * 0.95, -0.2], [c, 0.3], [c * 0.62, 0.42], [c * 0.4, 0.05]], 9).rotateX(-Math.PI / 2), s * q * 0.42, y, -q * 0.9), smooth(([, , z]) => (z < -q * 0.9 - 0.2 ? 0xffdcd2 : 0x9c4a5a)), SLIME); })),
            ...(k === 6 ? [thorn([0, 7, 0], [0, 1, 0], 6, r1, ROSE, 0.4, [0, 0, -1], SLIME)] : []),
        ]];
    }));
    return { mantle, head, eyesGlow: eyes, pupils, ...arms };
}, { tile: 16 });

// --- Golem -----------------------------------------------------------------------------------------------------------------------------------------
export const golemLooks = lazyLooks(() => {
    const BASALT = 0x4b423f, ASH = 0x6b5e58, tone = i => (p, n) => mix(i % 2 ? BASALT : ASH, 0x8f8176, n[1] * 0.45), MOLTEN = smooth(p => mix(0xe07a18, 0x9a2404, 0.5 + noise(p, 3)));
    const rock = (r, x, y, z, i = 0, sx, sy, sz) => P(at(boulder(r, sx, sy, sz), x, y, z), tone(i), ROCK), hot = (r, x, y, z, sx = 1, sy = 1, sz = 1) => P(at(ball(r, sx, sy, sz, 18, 12), x, y, z), MOLTEN, ROCK);
    const shard = (x, y, z, dir, len, r) => P(at(turned([[r, -len * 0.1], [r * 0.9, len * 0.35], [r * 0.5, len * 0.75], [0.02, len]], 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize())), x, y, z), (p) => mix(0x2b2628, 0x6d4a44, (p[1] - y) / len), CHITIN); // obsidian
    const torso = [
        rock(9.5, -11, 16, 2, 0, 1.1, 0.9, 1), rock(9.5, 11, 16, 2, 1, 1.1, 0.9, 1), rock(10, 0, 19, -6, 1, 1.5, 0.8, 1), rock(8, -14, 4, 3, 1, 0.9, 1.1, 1), rock(8, 14, 4, 3, 0, 0.9, 1.1, 1), rock(11, 0, 6, -10, 0, 1.4, 1.2, 0.8),
        rock(6, -8.6, -3, 11, 0), rock(6, 8.6, -3, 11, 1), rock(5, 0, -5.4, 13.4, 1, 1.3, 0.8, 0.8), rock(5.4, -6, 18.4, 11, 1, 1.2, 0.8, 0.8), rock(5.4, 6.4, 18.6, 11, 0, 1.2, 0.8, 0.8), rock(9, 0, -13, 2, 1, 1.3, 0.9, 1), rock(7.6, 0, -20, 0, 0, 1.7, 0.7, 1), rock(5.4, -10, -14, 1, 0), rock(5.4, 10, -14, 1, 1),
        ...[[-16, 21, -5, -0.6, 1, -0.4, 13], [16, 21, -5, 0.6, 1, -0.4, 13], [-9, 24, -10, -0.35, 1, -0.7, 16], [9, 24, -10, 0.35, 1, -0.7, 16], [0, 22, -14, 0, 1, -0.9, 18], [-19, 16, -4, -1, 0.7, -0.4, 9], [19, 16, -4, 1, 0.7, -0.4, 9], [0, 8, -19, 0, 0.6, -1, 11]].map(([x, y, z, dx, dy, dz, len]) => shard(x, y, z, [dx, dy, dz], len, len * 0.2)),
        ...around(9, () => at(boulder(2.2, 1.2, 0.8, 1, 1), 0, 7.6, 0), 'Z').map((g, i) => P(at(g, 0, 8, 15.6), tone(i), ROCK)),                                                                                                                                                                     // the ring round the core's socket
        P(at(tubeZ(6.4, 5, 3, 20), 0, 8, 12.6), 0x1a1110, MATT),
    ];
    const torsoGlow = [hot(14.5, 0, 7, -1, 1.12, 1.15, 0.95), hot(9, 0, -12, 1.5, 1.35, 0.8, 1), ...range(3, i => P(pipe([[-3 + i * 3, 27, -4], [-4 + i * 4, 20, -14.5], [-2 + i * 2.4, 10, -18.6], [-3 + i * 3, 0, -17]], 0.7, 6, 14), MOLTEN, ROCK))];
    const door = s => [P(at(boulder(6, 0.62, 1.15, 0.4), s * 3.4, 8, 18.2), tone(s > 0 ? 1 : 0), ROCK), P(at(boulder(2.4, 0.8, 1, 0.5, 1), s * 4.4, 12.6, 18.8), ASH, ROCK)];
    const doorGlow = s => [P(pipe([[s * 0.9, 13.4, 19.0], [s * 0.5, 10, 20.2], [s * 1.0, 6.6, 20.2], [s * 0.5, 2.6, 18.8]], 0.36, 5, 8), MOLTEN, ROCK)];
    const head = [
        rock(7.6, 0, 0.6, -0.6, 1, 1, 0.95, 1), rock(4.6, 0, 5.2, 3.4, 0, 1.7, 0.55, 0.9), rock(3.4, -4.6, -1.4, 4.8, 0, 0.8, 1.1, 0.8), rock(3.4, 4.6, -1.4, 4.8, 1, 0.8, 1.1, 0.8), rock(2, 0, -0.4, 7.2, 1, 0.7, 1.3, 0.8), rock(5, 0, -6.4, 3.4, 1, 1.25, 0.55, 1),                                                    // brow, cheeks, nose, jaw
        ...SIDES.flatMap(s => [shard(s * 5, 5, -1, [s * 0.9, 1, -0.2], 9, 1.8), shard(s * 6.4, 1.6, -2, [s, 0.3, -0.5], 5.6, 1.4)]), ...range(5, i => P(at(boulder(0.9, 0.8, 1.3, 0.8, 0), -2.6 + i * 1.3, -4.6, 7.4), 0x2b2628, ROCK)),
    ];
    const headGlow = SIDES.map(s => P(at(slabZ([[-2, -0.6], [1.4, -0.9], [2.2, 0.8], [-1.4, 0.3]].map(([x, y]) => [x * s, y])[s > 0 ? 'slice' : 'reverse'](), 1.4, 0.2), s * 3.1, 1.7, 7.2), 0xffb040, PLAIN));
    const mouth = [P(boxAt(6, 1.2, 1.2, 0, 0, 0), MOLTEN, ROCK)];
    const arm = s => [rock(7.6, 0, 0, 0, s > 0 ? 0 : 1, 1.1, 1, 1), rock(5.6, s * 2, -11, 3, 1, 0.95, 1.15, 0.95), rock(3, s * 5.4, -7, 2.4, 0), shard(s * 4, 4, -2, [s * 0.8, 1, -0.2], 8, 1.7), shard(s * 6.4, -10, 0, [s, 0.1, -0.5], 5, 1.2)];
    const armGlow = s => [hot(4.6, s * 1, -6, 1.5), hot(3.9, s * 2.4, -17, 4.2, 1, 1.2, 1)]; // the elbow, and the wrist left when the fist is gone
    const fist = s => [rock(8, s * 3, -25, 6, 0, 1.05, 0.95, 1), ...range(4, i => rock(2.6, s * 3 - 4.8 + i * 3.2, -28, 12.2, i, 0.9, 1.25, 1)), rock(2.7, s * 3 - s * 6.6, -24.4, 10.6, 1, 0.9, 1.4, 1), ...range(3, i => shard(s * 3 - 3.4 + i * 3.4, -20.4, 11, [0, 0.8, 0.8], 3.4, 1))];
    const fistGlow = s => [hot(6.2, s * 3, -25, 7.4, 1.08, 0.8, 1), hot(2.6, s * 3, -24.4, 12)];
    const leg = [rock(8, 0, -5, 0, 0, 1, 1.05, 1), rock(6.6, 0, -15, 1, 1, 1, 1, 1), rock(8.4, 0, -22, 3, 0, 1.12, 0.7, 1.25), ...[-1, 0, 1].map(i => rock(2.8, i * 4.6, -25.4, 12, i + 1, 1, 0.8, 1.1))], legGlow = [hot(6, 0, -10.6, 0.6, 1, 0.9, 1)];
    return { torso, torsoGlow, doorL: door(-1), doorR: door(1), doorLGlow: doorGlow(-1), doorRGlow: doorGlow(1), coreGlow: [P(new THREE.IcosahedronGeometry(5.6, 2), MOLTEN, ROCK), ...range(6, i => P(new THREE.TorusGeometry(5.7, 0.3, 5, 20).rotateX(i).rotateY(i * 1.7), 0xfff0b0, PLAIN))], head, headGlow, mouthGlow: mouth, armL: arm(-1), armR: arm(1), armLGlow: armGlow(-1), armRGlow: armGlow(1), fistL: fist(-1), fistR: fist(1), fistLGlow: fistGlow(-1), fistRGlow: fistGlow(1), leg, legGlow };
}, { tile: 13 });

// --- TITAN-9 -------------------------------------------------------------------------------------------------------------------------------------------
export const titanLooks = lazyLooks(() => {
    const BLUE = 0x6b7f94, BLUE_D = 0x3d4a5a, ORANGE = 0xf08a24, IRON = 0x33373d, SOOT = 0x16181b, RED = 0xc62a22;
    const piston = (a, b, r) => { const m = a.map((v, i) => v + (b[i] - v) * 0.55); return [P(bar(a, m, r, r, 12), IRON, METAL), P(bar(m, b, r * 0.6, r * 0.6, 12), 0xd6dbe0, CHROME)]; };
    const joint = (x, y, z, r, w) => [P(at(tubeX(r, r, w, 20), x, y, z), IRON, METAL), P(at(tubeX(r * 0.6, r * 0.6, w + 0.5, 16), x, y, z), ORANGE, ARMOUR), P(at(tubeX(r * 0.25, r * 0.25, w + 0.9, 6), x, y, z), SOOT, METAL)];
    const torso = [
        P(slabX([[-9, 1], [6, 0], [10, 6], [10.6, 16], [7, 24], [-8, 24], [-10, 14]], 25, 1.6), BLUE, PAINT), ...SIDES.map(s => P(slabX([[-7, 6], [7, 6], [8.4, 14], [5.6, 23.4], [-6.6, 23.4], [-8, 14]], 6, 1).translate(s * 13, 0, 0), BLUE_D, PAINT)),                                             // chest and shoulder blocks
        P(slabX([[8.8, 4], [12.2, 8], [12.6, 16], [9.6, 21]], 10, 0.6), ORANGE, PAINT), Pm(at(mark('ninetynine', 5.4, 5.4).rotateX(-0.0), 7.9, 16, 10.75), BLUE), Pm(at(mark('hazard', 9, 1.8).rotateX(0.72), 0, 5.5, 10.66), ORANGE),
        ...SIDES.flatMap(s => [P(brick(5.4, 6.4, 1.6, s * 8.2, 9, 10.2, 0.3), IRON, ARMOUR), Pm(at(mark('grille', 4.8, 5.6), s * 8.2, 9, 11.06), IRON), P(at(tubeY(1.5, 1.7, 8, 14), s * 7, 26, -8), IRON, METAL), P(at(tubeY(1.2, 1.2, 0.3, 14), s * 7, 30.1, -8), SOOT, PLAIN), P(at(ball(0.8), s * 11, 21.4, 7.8), 0x60d0ff, LAMP), P(at(tubeZ(1.1, 1.1, 0.6, 14), s * 11, 21.4, 7.5), IRON, METAL)]),
        P(at(tubeY(5.6, 6.4, 4, 24), 0, 25, 1), IRON, METAL), ...[0, 1.3].map(y => P(at(new THREE.TorusGeometry(5.7, 0.45, 6, 24).rotateX(Math.PI / 2), 0, 24.4 + y, 1), SOOT, METAL)), P(at(tubeY(7, 6, 8, 20), 0, -1.6, 0), IRON, METAL), ...range(4, i => P(at(new THREE.TorusGeometry(6.8, 0.6, 6, 24).rotateX(Math.PI / 2), 0, -5 + i * 1.7, 0), SOOT, METAL)),
        P(slabX([[-7, -10], [7, -10], [8, -5.4], [6, -3], [-6, -3], [-8, -5.4]], 19, 1), BLUE_D, PAINT), P(brick(6, 6, 2, 0, -7.4, 7.6, 0.5), ORANGE, PAINT), Pm(at(mark('skull', 3.8, 3.8), 0, -7.2, 8.66), ORANGE),
        P(at(tubeZ(7.6, 7.6, 1.6, 24), 0, 14, -10), IRON, METAL), P(at(tubeZ(5.4, 5.4, 1.4, 24), 0, 14, -10.6), SOOT, MATT), ...around(8, () => boxAt(0.8, 1.6, 0.6, 0, 6.4, 0), 'Z').map(g => P(at(g, 0, 14, -11), 0x8a8f96, METAL)), ...range(4, i => P(bar([-2 + i * 1.3, 12 + (i % 2) * 3, -11.4], [-3.4 + i * 2.2, 9 + (i % 3) * 3, -13.2], 0.22, 0.16, 6), [RED, ORANGE, 0x40a0e0, 0xd8d8d8][i])),                                                                                    // the reactor's socket: torn cables
        ...SIDES.flatMap(s => [P(at(tubeY(3.4, 4, 2, 18), s * 18, 21.4, -2), IRON, METAL), P(brick(7, 1.6, 8, s * 18, 22.4, -2, 0.3), SOOT, ARMOUR), ...range(3, i => P(bar([s * 18 - 2 + i * 2, 22, -1], [s * 18 - 3 + i * 3, 24.4, -2 + i], 0.25, 0.2, 6), [ORANGE, RED, 0x40a0e0][i])), P(at(ball(5.2, 1, 1, 1, 20, 14), s * 18, 15.4, 0), BLUE_D, PAINT)]),                                                                     // pod mounts, shoulder balls
    ];
    const head = [
        P(slabX([[-5.4, -4], [4.4, -4.4], [5.8, -1.4], [5.4, 2.6], [2.4, 5], [-4.4, 4.6], [-5.8, 1]], 10.4, 1), BLUE, PAINT), P(slabX([[1.8, 1.8], [6.6, 1.6], [5.2, 3.8], [1, 5.6]], 11.6, 0.4), ORANGE, PAINT), P(slabX([[2, -5], [5.4, -4.8], [6.6, -2], [5, -1.4], [1, -1.6]], 7.4, 0.4), IRON, ARMOUR), Pm(at(mark('grille', 5, 2), 0, -3.4, 6.36), IRON),
        ...SIDES.flatMap(s => [P(at(tubeX(2.3, 2.3, 1.6, 18), s * 5.8, 0, -0.6), IRON, METAL), P(at(tubeX(1.2, 1.2, 2, 14), s * 5.9, 0, -0.6), RED, PAINT), P(side(s, slabX([[-2.6, 1], [0.6, 1], [-3.4, 9], [-4.6, 9]], 0.7, 0.2)).translate(s * 6.2, 0, 0), ORANGE, PAINT)]),
        P(bar([4, 4, -2], [4, 11.8, -2.6], 0.24, 0.1), SOOT), P(at(ball(0.45), 4, 11.9, -2.6), 0xff3020, LAMP), P(slabX([[-4, 4.2], [3, 4.6], [0, 7], [-4, 6.4]], 1.4, 0.3), RED, PAINT),
    ];
    const visor = [P(slabX([[4.6, -0.9], [6.5, -0.9], [6.7, 1.5], [4.6, 1.5]], 10, 0.2), 0x9a1010, PLAIN)];
    const pod = [
        P(slabX([[-6, -4], [5.6, -4], [6.2, 0], [5.6, 4], [-5, 4], [-6.4, 1]], 9, 0.8), ORANGE, PAINT), P(brick(8, 7, 0.8, 0, 0, 5.9, 0.2), IRON, ARMOUR), ...range(6, i => { const x = -2.5 + (i % 3) * 2.5, y = i < 3 ? -1.7 : 1.7; return [P(at(tubeZ(1.12, 1.12, 0.8, 16), x, y, 6.4), SOOT, METAL), P(at(turned([[0.8, 0], [0.7, 0.5], [0.3, 1.1], [0.02, 1.3]], 12).rotateX(Math.PI / 2), x, y, 6.3), RED, PAINT)]; }),
        ...SIDES.map(s => Pm(at(mark('hazard', 9, 1.6).rotateY(s * Math.PI / 2), s * 4.52, -2.6, 0), ORANGE)), P(at(tubeX(1.1, 1.1, 9.6, 14), 0, -3.6, -3), IRON, METAL),
    ];
    const reactor = [
        P(at(tubeZ(5.4, 6.2, 5, 24), 0, 0, 0.4), BLUE_D, PAINT), P(at(new THREE.TorusGeometry(5.8, 0.9, 8, 26), 0, 0, -1.8), ORANGE, PAINT), ...around(6, () => brick(1.6, 3.2, 5.4, 0, 6.2, 0.2, 0.3), 'Z').map(g => P(g, IRON, ARMOUR)), ...around(3, () => pipe([[0, 4, -2], [0, 7.4, -3.4], [0, 8.8, 0], [0, 7.4, 3]], 0.55, 8, 12), 'Z', 0.5).map(g => P(g, 0xd6dbe0, CHROME)),
    ];
    const reactorGlow = [P(at(ball(4.5, 1, 1, 0.55, 22, 14), 0, 0, -2.4), 0x2a90c0, SLIME), ...around(6, () => boxAt(0.6, 2.4, 0.4, 0, 6.2, -2.7), 'Z', 0.52).map(g => P(g, 0x2a90c0, PLAIN))];
    const upper = [...joint(0, 0, 0, 3.6, 8), P(slabX([[-3.4, -14], [3.4, -14], [4, -3], [-4, -3]], 7, 0.8), BLUE_D, PAINT), P(slabX([[-5, -3], [5, -3], [5.6, 3], [2, 6], [-3, 6], [-5.6, 2]], 8.4, 1), BLUE, PAINT), Pm(at(mark('hazard', 6.4, 1.6), 0, -4.6, 4.04), ORANGE), ...SIDES.flatMap(s => piston([s * 2.4, -4, -4.4], [s * 2.4, -14, -4], 0.7))];
    const fore = [
        ...joint(0, 0, 0, 3.4, 8.4), P(slabX([[-3.6, -14], [6, -14], [7, -8], [5, -1], [-3, -1], [-4.6, -7]], 8.4, 1), BLUE, PAINT), P(slabX([[5.8, -12], [7.8, -9], [6.4, -3], [4.8, -3]], 6, 0.4), ORANGE, PAINT),
        P(at(tubeZ(2.5, 2.8, 5, 20), 0, -10, 6.6), IRON, METAL), ...around(6, () => at(tubeZ(0.5, 0.5, 8, 10), 0, 1.4, 0), 'Z').map(g => P(at(g, 0, -10, 10.6), 0x8a8f96, METAL)), ...[9, 12, 14.4].map(z => P(at(tubeZ(2.2, 2.2, 0.6, 20), 0, -10, z), IRON, METAL)), P(at(tubeZ(0.7, 0.7, 7, 10), 0, -10, 10.4), SOOT, METAL),                      // a rotary cannon
        ...[-1, 0, 1].flatMap(c => [P(brick(1.7, 3.4, 1.8, c * 2.6, -15.4, 0.4, 0.3), IRON, ARMOUR), thorn([c * 2.6, -16.6, 0.4], [0, -1, 0.35], 3.6, 0.9, 0x8a8f96, 0.2, [0, 0, 1], METAL)]),
    ];
    const thigh = [...joint(0, 0, 0, 4, 10), P(slabX([[-4, -18], [4, -18], [5.4, -8], [5, -1], [-4.4, -1], [-5, -8]], 7.6, 0.9), BLUE, PAINT), P(slabX([[4.6, -15], [6.4, -11], [6, -4], [4.6, -3]], 5, 0.4), ORANGE, PAINT), ...SIDES.flatMap(s => piston([s * 2.2, -3, -5.4], [s * 2.2, -17, -5.2], 0.9))];
    const shin = [
        ...joint(0, 0, 0, 4, 9.6), P(slabX([[-4.4, -18], [5.4, -18], [7, -10], [6.4, -2], [3, 1], [-3.4, -1], [-6, -8]], 9, 1), BLUE, PAINT), P(slabX([[5, -3], [8, -4], [8.4, 1], [6, 4], [4, 2]], 6, 0.6), ORANGE, PAINT), Pm(at(mark('ninetynine', 4, 4).rotateY(Math.PI / 2), 4.54, -9, 0.4), BLUE), Pm(at(mark('ninetynine', 4, 4).rotateY(-Math.PI / 2), -4.54, -9, 0.4), BLUE), ...piston([0, -3, -5.6], [0, -17, -5], 1),
        ...joint(0, -18.6, 0.6, 2.8, 8), P(slabX([[-6, -23], [11.6, -23], [11.8, -21.4], [7, -18.4], [-4, -18.4], [-6.6, -21]], 11, 0.7), BLUE_D, PAINT), ...[-1, 0, 1].map(c => P(slabX([[8, -23], [14, -23], [13.6, -21.6], [9.4, -19.6]], 3, 0.4).translate(c * 3.7, 0, 0), IRON, ARMOUR)), Pm(at(mark('hazard', 9, 1.4).rotateX(-0.98), 0, -20, 9.6), ORANGE),
    ];
    const vents = [P(at(slabZ([[-3.6, -2], [3.6, -2], [4.4, 2], [-4.4, 2]], 0.8, 0.2), 0, 12.6, 12.7), 0xb05010, PLAIN), ...range(3, i => P(boxAt(9, 0.5, 1.1, 0, 11.4 + i * 1.3, 12.8), 0x30180c, PLAIN))];
    return { torso, ventsGlow: vents, head, visorGlow: visor, pod, reactor, reactorGlow, upper, fore, thigh, shin };
}, { tile: 9 });

// --- Specimen 47 ---------------------------------------------------------------------------------------------------------------------------------------------
export const alienLooks = lazyLooks(() => {
    const BLACK = 0x14161f, SHEEN = 0x394258, FLESH = 0x5a4560, tone = smooth((p, n) => mix(BLACK, SHEEN, 0.3 + n[1] * 0.35 + 0.5 * noise(p, 5))), flesh = mottled(0x43304c, 0x7a5c78, 5), FANG = 0xe6efd8;
    const torso = [
        P(rounded([{ z: 23, w: 2.6, top: 7.6, bottom: 1 }, { z: 19, w: 5.4, top: 8.6, bottom: -3 }, { z: 12, w: 9.4, top: 9.4, bottom: -7.4 }, { z: 4, w: 11.6, top: 10.4, bottom: -9.8 }, { z: -6, w: 10.4, top: 9.8, bottom: -9 }, { z: -14, w: 6.4, top: 8.4, bottom: -5.6 }, { z: -20, w: 5, top: 8, bottom: -3.6 }], { seg: 28, rings: 26 }), tone, CHITIN),
        P(rounded([{ z: -13, w: 4, top: 7, bottom: -3 }, { z: -18, w: 8.6, top: 9.6, bottom: -6 }, { z: -24, w: 9.8, top: 10.4, bottom: -6.8 }, { z: -30, w: 6.6, top: 8.8, bottom: -3 }, { z: -35, w: 2.2, top: 5.6, bottom: 1.4 }], { seg: 24, rings: 18 }), flesh, SLIME),
        ...range(8, i => { const z = 14 - i * 4.4, k = Math.sin(((i + 1.6) / 9.5) * Math.PI); return P(new THREE.TorusGeometry(11.4, 0.85, 7, 26, Math.PI * 1.12).rotateZ(-0.19).scale(0.28 + 0.76 * k, 0.24 + 0.72 * k, 1).rotateX(0.24).translate(0, 0.6, z), SHEEN, CHITIN); }),                                   // ribs outside the body
        ...range(9, i => thorn([0, 9.6 - Math.abs(i - 4) * 0.4 + 0.4, 15 - i * 3.6], [0, 1, -0.7], 5.6 - Math.abs(i - 4) * 0.5, 1.1, BLACK, 0.35, [0, 0, -1], CHITIN)),
        ...SIDES.flatMap(s => [P(pipe([[s * 5, 9, 12], [s * 9, 12, 4], [s * 8, 13.6, -5], [s * 6, 10, -12]], t => 1.1 + Math.sin(t * Math.PI) * 0.5, 9, 18), BLACK, CHITIN), ...[0, 1].map(i => P(pipe([[s * 5, 8, -3 - i * 4], [s * 7, 14, -7 - i * 4], [s * 6, 19 - i * 2, -13 - i * 4]], t => 1.5 - t * 0.7, 9, 10), SHEEN, CHITIN))]), // dorsal tubes
        ...range(5, i => P(at(new THREE.TorusGeometry(2.3, 0.8, 7, 16).rotateX(Math.PI / 2 - 0.25), i % 2 ? 4 : -4, 8, -14 - i * 3), 0x8a5a7a, SLIME)), ...range(5, i => P(at(ball(1.9, 1, 0.4, 1), i % 2 ? 4 : -4, 7.8, -14 - i * 3), 0x2a4a20, SLIME)), // empty sockets under the sacs
    ];
    const sac = [P(ball(2.4, 1, 1.12, 1, 20, 14), p => mix(0x2f8a28, 0x86d860, 0.5 + noise(p, 1.4)), SLIME), ...range(3, i => P(new THREE.TorusGeometry(2.38, 0.13, 5, 18).rotateX(i * 1.1).rotateY(i * 2), 0x3f7a30, SLIME))];
    const head = [
        P(rounded([{ z: 8.6, w: 1.6, top: 0.4, bottom: -1.6 }, { z: 6.6, w: 3.4, top: 2.4, bottom: -2.4 }, { z: 2, w: 4.6, top: 4.6, bottom: -2.4 }, { z: -5, w: 5, top: 7, bottom: 0 }, { z: -12, w: 4.6, top: 9.4, bottom: 3 }, { z: -17, w: 3, top: 10, bottom: 5.6 }, { z: -19.4, w: 0.8, top: 9.2, bottom: 7.6 }], { seg: 26, rings: 28 }), ([, , z], [, ny]) => (ny < -0.3 ? 0x4a3a50 : mix(0x1a1e2c, 0x3d4a68, 0.4 + ny * 0.4 + 0.1 * Math.sin(z * 3))), CHROME), // the long skull
        ...SIDES.flatMap(s => [P(pipe([[s * 3.2, -0.4, 6.4], [s * 4.6, 1, 1], [s * 4.8, 3.4, -5], [s * 3.8, 6.4, -13]], t => 0.8 - t * 0.4, 7, 16), SHEEN, CHITIN), ...range(6, i => thorn([s * (0.5 + i * 0.52), -1.3 - i * 0.05, 8.4 - i * 0.8], [0, -1, 0.1], i === 1 ? 2.8 : 1.8, 0.32, FANG)), P(pipe([[s * 2.4, -1, 2], [s * 3.4, -3.4, 0], [s * 2, -6, -4]], 0.7, 7, 8), flesh, SLIME)]),
        P(pipe([[0, -2, -2], [0, -4.4, -4], [0, -5.6, -9], [0, -4, -14]], t => 3 + t * 1.6, 16, 10), tone, CHITIN), // neck
    ];
    const eyesGlow = SIDES.flatMap(s => [P(at(ball(0.95, 0.6, 0.7, 1.5), s * 3.2, 1.5, 5.4), 0x3aa030, PLAIN), P(at(ball(0.5, 0.6, 0.7, 1.5), s * 3.9, 2.4, 2.6), 0x3aa030, PLAIN)]);
    const jaw = [P(rounded([{ z: 8.4, w: 1, top: -0.8, bottom: -1.8 }, { z: 5.6, w: 2.4, top: -0.4, bottom: -2.4 }, { z: 0, w: 3, top: 0, bottom: -2.4 }, { z: -2.6, w: 1.6, top: 0, bottom: -1.6 }], { seg: 16, rings: 10 }), tone, CHITIN), ...SIDES.flatMap(s => range(5, i => thorn([s * (0.5 + i * 0.42), -0.7, 7.8 - i], [0, 1, 0.1], 1.6, 0.28, FANG))), P(at(tubeZ(0.7, 0.9, 5, 10), 0, 0.3, 4.4), FLESH, SLIME), ...SIDES.map(s => thorn([s * 0.35, 0.3, 6.8], [0, 0, 1], 1, 0.22, FANG))];
    const limb = s => [ // from the hip: a knee held high and a blade of a foot
        P(at(ball(2.8), 0, 0, 0), tone, CHITIN), P(pipe([[0, 0, 0], [s * 5, 5, 0.6], [s * 11.6, 8.4, 0]], t => 2.3 - t * 0.9 + 0.5 * Math.sin(t * Math.PI), 12, 12), tone, CHITIN), P(at(ball(2, 1, 1, 1), s * 11.8, 8.2, 0), SHEEN, CHITIN), thorn([s * 11.8, 9, 0], [s * 0.5, 1, -0.3], 4.6, 1.1, BLACK, 0.2, [0, 0, -1], CHITIN),
        P(pipe([[s * 11.8, 8.2, 0], [s * 15.4, 0, 1.2], [s * 17, -9, 0.4], [s * 18, -19.6, 0]], t => 1.7 - t * 0.9 + 0.5 * Math.sin(t * Math.PI), 11, 14), tone, CHITIN), ...[-1, 0, 1].map(c => thorn([s * 18, -18.6, 0], [s * 0.25 + c * 0.3, -1, 0.5 - Math.abs(c) * 0.9], 4.6, 0.7, FANG, 0.15, [0, -1, 0])),
    ];
    const tail = Object.fromEntries(Array.from({ length: 6 }, (_, i) => { const r = 3 - i * 0.37; return [`tail${i}`, [P(link(UP, 6, r, r - 0.37, 14), tone, CHITIN), P(at(new THREE.TorusGeometry(r * 1.02, 0.42, 6, 16).rotateX(Math.PI / 2), 0, 1, 0), SHEEN, CHITIN), P(at(new THREE.TorusGeometry(r * 0.95, 0.36, 6, 16).rotateX(Math.PI / 2), 0, 4, 0), SHEEN, CHITIN), thorn([0, 3, -r * 0.8], [0, 0.4, -1], 2.4 - i * 0.2, 0.6, BLACK, 0, undefined, CHITIN)]]; }));
    return { torso, sacGlow: sac, head, eyesGlow, jaw, limbL: limb(-1), limbR: limb(1), ...tail, stingGlow: [thorn([0, 5.6, 0], [0, 1, 0], 7, 1.7, 0x3a9030, 0.25, [0, 0, 1], SLIME, 12), P(at(ball(1.7, 1, 1.2, 1), 0, 6, 0), 0x3a9030, SLIME)] };
}, { tile: 10 });

// --- Zombot -----------------------------------------------------------------------------------------------------------------------------------------------------
export const zombotLooks = lazyLooks(() => {
    const RUST = 0x8a5a40, RUST_D = 0x5a3c2e, STEEL = 0x5b626b, STEEL_D = 0x34393f, ROT_D = 0x4f6b38, BRASS = 0xc79a3c, MOON = 0xc9c5b8, rust = smooth(p => mix(RUST, 0x5f6166, 0.5 + 1.1 * noise(p, 6))), rot = mottled(ROT_D, 0x9cbc68, 3);
    const rivets = (n, fn) => range(n, i => P(at(ball(0.5, 1, 1, 0.7, 8, 6), ...fn(i)), STEEL, METAL));
    const torso = [
        P(rounded([{ z: 13.6, w: 7, top: 5, bottom: -5, n: 3 }, { z: 11, w: 11, top: 6.6, bottom: -6.6, n: 3.6 }, { z: 2, w: 11.4, top: 7.2, bottom: -7.4, n: 4 }, { z: -8, w: 10, top: 6.6, bottom: -6.8, n: 4 }, { z: -13, w: 8.4, top: 5.6, bottom: -5.8, n: 3.4 }], { seg: 36, rings: 20 }).rotateX(-Math.PI / 2), rust, ARMOUR),
        ...rivets(8, i => [-8.4 + i * 2.4, 9.4, 7.1]), ...rivets(8, i => [-8.4 + i * 2.4, -10.4, 6.6]), P(boxAt(19.4, 1.2, 0.4, 0, 9.4, 6.9), STEEL_D, ARMOUR), P(boxAt(0.8, 19, 0.5, -1.2, -0.6, 7.3), STEEL_D, ARMOUR), ...rivets(7, i => [-1.2, 7 - i * 2.6, 7.7]),
        // Holes in the iron with the dead thing's flesh and ribs behind
        ...[[-6, 4.6, 3.4, 2.7], [5.4, -5, 3, 3.2]].flatMap(([x, y, a, b]) => [P(at(ball(1, a, b, 0.9, 16, 10), x, y, 6.9), rot, SLIME), ...range(9, i => { const t = (i / 9) * Math.PI * 2; return thorn([x + Math.cos(t) * a, y + Math.sin(t) * b, 7.2], [Math.cos(t) * 0.8, Math.sin(t) * 0.8, 0.9], 1.6, 0.8, RUST_D, 0, undefined, ARMOUR, 4); }), ...[-1, 0, 1].map(i => P(pipe([[x - a * 0.7, y + i * 1.3 + 0.4, 7.4], [x, y + i * 1.3, 8.3], [x + a * 0.7, y + i * 1.3 + 0.4, 7.4]], 0.32, 7, 8), 0xe6dfc6, BONE))]),
        P(at(tubeZ(2.6, 2.6, 0.8, 24), 6, 4.6, 7.6), BRASS, METAL), Pm(at(mark('roundel', 3.2, 3.2), 6, 4.6, 8.03), STEEL_D), P(at(slabZ([[-0.2, -0.3], [0.2, -0.3], [0.05, 1.6], [-0.05, 1.6]], 0.15).rotateZ(-0.7), 6, 4.6, 8.15), 0xff4030, LAMP),                                    // gauge in the red
        ...range(9, i => P(at(tubeY(0.62, 0.62, 2.2, 10).rotateZ(0.62), -8 + i * 2.05, 5 - i * 1.45, 8.0 - Math.abs(i - 4) * 0.12), BRASS, METAL)), ...range(9, i => P(at(turned([[0.6, 0], [0.4, 0.6], [0.02, 1.1]], 8).rotateZ(0.62), -8 + i * 2.05 - 0.64, 5 - i * 1.45 + 0.9, 8.0 - Math.abs(i - 4) * 0.12), 0xb0482c, METAL)), // bandolier
        P(brick(23.4, 4.4, 15.6, 0, -14, 0, 1), MOON, ROCK), ...range(7, i => P(at(turned([[0.5, 0.2], [1.2, 0.4], [1.4, 0.1], [1.4, -0.2]], 12).rotateX(Math.PI / 2), -9 + i * 3, -14 + ((i * 5) % 3) - 1, 7.8), 0xa8a498, ROCK)), P(at(tubeY(7, 5, 5, 20), 0, -17.4, 0), STEEL_D, METAL), ...range(5, i => P(pipe([[-4 + i * 2, -18, 0], [-5 + i * 2.6, -22, 1], [-4.4 + i * 2.3 + (i % 2), -25 - (i % 3) * 2, -1]], t => 0.6 - t * 0.3, 7, 10), [0x8a3a2a, STEEL, 0x3a6a8a, STEEL_D, 0x8a3a2a][i], METAL)), // torn off at the waist
        ...SIDES.flatMap(s => [P(at(ball(4.8, 1, 0.9, 1, 18, 12), s * 12.6, 9, 0), STEEL, METAL), P(at(turned([[4.9, 0], [5.4, 0.6], [4.4, 3], [0.02, 4]], 18), s * 12.6, 9, 0), rust, ARMOUR), thorn([s * 12.6, 13, 0], [s * 0.4, 1, 0], 5, 1.3, STEEL, 0, undefined, METAL), ...range(3, i => P(at(tubeY(0.8, 1, 7, 12).rotateX(-0.4), s * (8.6 + i * 1.8), 13 - i * 1.5, -8), STEEL_D, METAL))]),
        P(at(tubeY(4.4, 5.4, 4, 20), 0, 13.6, 1), STEEL_D, METAL), ...SIDES.map(s => P(pipe([[s * 3, 12, 6], [s * 5.4, 15, 7.4], [s * 4.6, 18.4, 5.6]], 0.7, 8, 10), 0x7a2f22, METAL)), P(brick(17, 9, 1.6, 0, 2, -7.6, 0.4), STEEL_D, ARMOUR), ...SIDES.map(s => P(at(tubeZ(2.6, 2.6, 0.6, 16), s * 6, 2, -8.6), 0x111214, MATT)), // brackets for the rockets
        P(at(tubeX(3.4, 3.4, 1.4, 18), -12.6, 8, 0).translate(-3.2, 0, 0), 0x17181a, METAL), ...range(4, i => P(bar([-15.6, 7 + i, -1 + i * 0.7], [-18, 5.6 + i * 1.4, -1.6 + i], 0.3, 0.2, 6), [0x8a3a2a, BRASS, 0x3a6a8a, STEEL][i])), // the cannon arm's socket
    ];
    const head = [
        P(rounded([{ z: 6.6, w: 2.4, top: 3, bottom: -2 }, { z: 4.6, w: 5, top: 5, bottom: -5 }, { z: 0, w: 6.8, top: 7, bottom: -6.6 }, { z: -4.6, w: 5.6, top: 5.6, bottom: -5 }, { z: -6.8, w: 2, top: 2, bottom: -2 }], { seg: 26, rings: 18 }), rot, SLIME),
        P(at(turned([[7.9, -0.2], [8.5, 0.1], [8.0, 0.8], [7.5, 2.8], [6, 5.6], [3.4, 7.4], [0.02, 8]], 28), 0, 0.8, 0), smooth(p => mix(STEEL, RUST, 0.35 + noise(p, 4))), METAL), ...around(12, () => at(ball(0.4), 0, 1.6, 8.1)).map(g => P(g, BRASS, METAL)), P(at(turned([[1.7, 0], [1.2, 0.8], [0.7, 1], [0.6, 3], [0.02, 8]], 12), 0, 8.4, 0), BRASS, METAL),
        P(slabZ([[-5.4, -7.4], [5.4, -7.4], [6.2, -3], [4.4, -2.2], [-4.4, -2.2], [-6.2, -3]], 4.6, 0.5).translate(0, 0, 4.8), STEEL, METAL), ...range(6, i => P(boxAt(1.3, 1.9, 0.6, -4.1 + i * 1.65, -3.7, 7.2), i === 2 ? BRASS : 0xe0d8b8, BONE)), ...range(6, i => P(boxAt(1.3, 1.6, 0.6, -4.1 + i * 1.65, -5.7, 7.2), 0xc9c0a0, BONE)), ...SIDES.map(s => P(at(tubeX(1.4, 1.4, 1.2, 14), s * 6.4, -3.6, 2.6), BRASS, METAL)), // iron jaw
        P(at(tubeZ(3.3, 3.5, 2, 22), 3, 1.5, 5.8), STEEL_D, METAL), P(at(new THREE.TorusGeometry(3.2, 0.45, 7, 22), 3, 1.5, 6.9), BRASS, METAL), P(at(ball(1.5, 1.2, 0.8, 0.8), -2.9, 1.6, 5.8), 0x26331c, SLIME), ...eye([-2.9, 1.6, 6.3], 0.8, [0, -0.1, 1], { iris: 0xd8d8a0, slit: false }), P(at(ball(0.9, 1, 1.2, 1), 0, -0.6, 7), ROT_D, SLIME), // one lens, one dead eye
        ...range(3, i => P(pipe([[-5.6 + i * 0.4, -0.6 - i, 4.4], [-6.6, -1.2 - i, 2], [-6.4, -1 - i, -1]], 0.18, 5, 6), 0x2a1a18, PLAIN)),
    ];
    const lens = [P(at(ball(2.6, 1, 1, 0.8, 22, 14), 3, 1.5, 6.4), 0x9a1010, SLIME)];
    const cannon = [
        P(at(ball(3.8), 0, 0, 0), STEEL_D, METAL), P(brick(6.8, 13, 7, 0, -7, 0, 1), rust, ARMOUR), ...rivets(4, i => [-2.4 + (i % 2) * 4.8, -3 - Math.floor(i / 2) * 7, 3.6]), Pm(at(mark('skull', 4.4, 4.4).rotateY(-Math.PI / 2), -3.46, -6.4, 0), RUST),
        P(at(tubeZ(3.1, 3.7, 17, 24), 0, -14, 7), STEEL, METAL), ...[0, 4, 8, 12].map(z => P(at(new THREE.TorusGeometry(3.45 - z * 0.02, 0.5, 7, 24), 0, -14, z), BRASS, METAL)), P(at(turned([[2.5, 0], [3.4, 0.4], [4.2, 2.6], [3.8, 3], [2.4, 1]], 24).rotateX(Math.PI / 2), 0, -14, 14.8), STEEL_D, METAL), P(at(tubeZ(2.4, 2.4, 0.4, 20), 0, -14, 15.7), 0x3a1408, [0, 0.9, 0.6, 1, 0.5, 0]), ...SIDES.map(s => P(pipe([[s * 3, -4, -2], [s * 5, -9, -3], [s * 3.4, -14, -2.4]], 0.8, 9, 10), 0x7a2f22, METAL)),
    ];
    const claw = [
        P(at(ball(3.4), 0, 0, 0), STEEL_D, METAL), P(pipe([[0, 0, 0], [1, -5, 1.6], [0.6, -11, 2.4], [0, -17, 2]], t => 3.4 - t * 1.1 + 0.5 * Math.sin(t * 6), 16, 14), rot, SLIME), P(bar([1.6, -6, 4], [0.8, -12, 4.4], 0.7), 0xe6dfc6, BONE), ...[-3, -15.4].map(y => P(at(new THREE.TorusGeometry(3.2, 0.7, 7, 20).rotateX(Math.PI / 2), 0.4, y, 1.8), rust, ARMOUR)), P(at(ball(2.8, 1.2, 0.8, 1.1), 0, -17.4, 2.6), STEEL, METAL),
        ...[-1, 0, 1].flatMap(i => [P(bar([i * 2.1, -17.6, 3.4], [i * 2.7, -20.4, 5], 0.8, 0.7), STEEL_D, METAL), thorn([i * 2.7, -20.2, 5], [i * 0.1, -1, 0.1], 6.4, 1.1, STEEL, 0.3, [0, 0, -1], METAL, 8)]), thorn([-2, -18, 0.6], [-0.4, -1, -0.5], 5, 1, STEEL, 0.4, [0, 0, 1], METAL, 8),
    ];
    const rocket = [
        P(turned([[2.6, -8], [3.4, -6.4], [3.5, 3], [2.8, 6.4], [1.4, 9], [0.02, 10]], 24), ([, y]) => (y > 5 ? 0xb0392a : y > -1 && y < 1 ? BRASS : rust([0, y, 0])), ARMOUR), P(turned([[1.6, -7], [2.8, -9.4], [3.2, -9.4], [2, -7]], 22), STEEL_D, METAL), ...around(3, () => foil([{ at: 3, lead: 0, trail: -7, thick: 0.4 }, { at: 6, lead: -4.6, trail: -9, thick: 0.2 }]).map(g => g.rotateX(-Math.PI / 2))[0], 'Y', Math.PI / 2 + 0.52).map(g => P(g, 0xb0392a, PAINT)), ...[-5, 4].map(y => P(at(new THREE.TorusGeometry(3.5, 0.35, 6, 22).rotateX(Math.PI / 2), 0, y, 0), STEEL_D, METAL)),
    ];
    const flame = [P(turned([[0.02, -7], [1, -4], [2.2, 1.6], [2.5, 4.4], [1.8, 6]], 18), ([, y]) => mix(0xf0a040, 0xc03808, (3 - y) / 9), SLIME)];
    return { torso, head, lensGlow: lens, cannon, claw, rocket, flameGlow: flame };
}, { tile: 9 });
