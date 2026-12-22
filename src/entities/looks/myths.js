/**
 * How the four mythical bosses look (rigs and hit shapes: entities/mythModels.js); see looks/bosses.js for the names.
 *
 *   dragon    crimson scales, a gold belly, ragged ember-lit wings and ram's horns
 *   serpent   teal and silver, with lamp spots and fins like a lionfish
 *   phoenix   rows of flame-coloured feathers from gold to scarlet
 *   hydra     a squat marsh toad of a body with warts, moss and three cobra hoods, each head its own colour
 */
import { BONE, CHITIN, FEATHERS, HIDE, METAL, P, PLAIN, SCALES, SLIME, at, ball, lazyLooks, pipe, sheet, smooth } from '../../core/skins.js';
import { eye, link, membraneSkin, mix, mottled, noise, rounded, thorn, underside } from './creature.js';

const SIDES = [-1, 1], range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat(Infinity);
const named = (n, name, fn) => Object.fromEntries(Array.from({ length: n }, (_, i) => [name + i, fn(i)]));
const vec = (...a) => new THREE.Vector3(...a).normalize();
/** Overlapping plates under a body: `n` of them, fn(t, i) → [y, z, half width]. */
const bellyPlates = (n, fn, light, dark) => range(n, i => { const [y, z, w] = fn(i / (n - 1), i); return P(at(ball(1, w, 1, 2.5, 20, 8).rotateX(-0.16), 0, y, z), smooth(p => mix(dark, light, 0.5 + (p[2] - z) / 4)), HIDE); });
/** A two-sided skin between spars, darker toward its roots. */
const web = (root, edge, a, b, sag, finish = HIDE) => { const o = root[0]; return membraneSkin(root, edge, sag).map(g => P(g, smooth(p => mix(a, b, Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) / Math.hypot(edge[0][0] - o[0], edge[0][1] - o[1], edge[0][2] - o[2]) + 0.12 * noise(p, 3))), finish)); };

// --- Dragon --------------------------------------------------------------------------------------------------------------------
export const DRAGON_NECK = vec(0, 0.55, 0.83), DRAGON_TAIL = vec(0, -0.12, -1);
export const dragonLooks = lazyLooks(() => {
    const RED = 0xa3231a, DEEP = 0x5a0f12, GOLD = 0xd8a94a, HORN = 0xe6d8b4, BLACK = 0x24100e, hide = mottled(DEEP, RED, 5);
    const TRUNK = [{ z: 25, w: 5, top: 9.6, bottom: 0.6 }, { z: 20, w: 7.4, top: 10.6, bottom: -4.6 }, { z: 12, w: 10.4, top: 10.2, bottom: -9 }, { z: 2, w: 11.2, top: 9.8, bottom: -9.6 }, { z: -9, w: 9.6, top: 8.6, bottom: -8 }, { z: -18, w: 6.6, top: 5.6, bottom: -5.6 }, { z: -25, w: 4.4, top: 3.2, bottom: -4.6 }], low = underside(TRUNK);
    const torso = [
        P(rounded(TRUNK, { seg: 34, rings: 32 }), hide, SCALES),
        ...bellyPlates(13, t => { const z = 20 - t * 40; return [low(z) + 0.3, z, 3 + 4 * Math.sin((t * 0.8 + 0.12) * Math.PI)]; }, GOLD, 0x8a5f24),
        ...range(13, i => thorn([0, 9.6 - Math.abs(i - 3) * 0.12 - Math.max(0, i - 6) * 0.85, 19 - i * 3.5], [0, 0.9, -0.7], 5.6 - Math.abs(i - 4) * 0.4, 1.3, HORN, 0.3)),
        ...SIDES.flatMap(s => [P(at(ball(5, 0.9, 1, 1.4), s * 7, 5.4, 6), hide, SCALES), P(at(ball(3.4, 0.8, 1, 1.2), s * 9.4, 7.2, 6), 0x7a1c1e, SLIME), P(at(ball(1.5, 0.8, 1, 1), s * 11.6, 7.7, 6), 0xe8dcc0, BONE), ...range(4, i => thorn([s * 9.8, 2 - i, 1 - i * 4], [s, 0.4, -0.8], 3.4 - i * 0.4, 1, BLACK))]), // shoulders, with the raw joint under each wing
    ];
    const furnace = range(7, i => SIDES.map(s => P(pipe([[s * 1.4, -9.8 + i * 0.75, 7 + i * 1.7], [s * 5.2, -6.6 + i * 0.5, 7.4 + i * 1.6], [s * (8.4 - i * 0.6), -2.4 + i * 0.3, 7.2 + i * 1.3]], t => 0.62 - t * 0.4, 6, 8), 0xc05010, PLAIN))); // fire between the chest scales
    const neck = named(4, 'neck', i => { const r = 5.8 - i * 0.55; return [P(link(DRAGON_NECK, 6.5, r, r - 0.55, 20), hide, SCALES), ...[0.2, 0.75].map(t => P(at(ball(1, r * 0.62, 0.9, 2.3, 16, 8).rotateX(-0.75), 0, 6.5 * t * 0.55 - r * 0.72, 6.5 * t * 0.83 + r * 0.5), GOLD, HIDE)), ...[0.15, 0.65].map(t => thorn([0, 6.5 * t * 0.55 + r * 0.75, 6.5 * t * 0.83 - r * 0.45], [0, 0.8, -0.8], 3.6 - i * 0.2, 1, HORN, 0.3))]; });
    const head = [
        P(rounded([{ z: 15.6, w: 1.2, top: 0.8, bottom: -1.2 }, { z: 14.2, w: 2.5, top: 1.8, bottom: -1.9, n: 2.4 }, { z: 10, w: 2.7, top: 1.9, bottom: -2, n: 2.6 }, { z: 6.4, w: 3.7, top: 3, bottom: -2.4, n: 2.6 }, { z: 2, w: 4.4, top: 3.8, bottom: -3.4 }, { z: -2.4, w: 4, top: 3.4, bottom: -4 }, { z: -5, w: 2, top: 1.4, bottom: -2.6 }], { seg: 26, rings: 26 }), hide, SCALES), P(at(ball(2.7, 1.1, 1, 1.3), 0, -2.6, 4), 0x6a1418, SLIME),
        ...SIDES.flatMap(s => [
            ...eye([s * 3.05, 1.5, 6.9], 0.85, [s, 0.1, 0.8], { iris: 0xffc21e }), P(at(ball(1.15, 1, 0.6, 1.8).rotateZ(-s * 0.6), s * 3.0, 2.3, 6.2), hide, SCALES), P(at(ball(0.8, 1, 0.8, 1.1), s * 1.5, 1.7, 13.7), RED, SCALES),
            P(pipe([[s * 2.4, 3, 0], [s * 4.2, 5.6, -4], [s * 6.6, 5.4, -8.6], [s * 7.6, 2.6, -9.6], [s * 7.2, 0.6, -7]], t => 1.45 * (1 - t) ** 0.7 + 0.06, 12, 22), smooth(p => mix(HORN, 0x7a5f3c, 0.5 + 0.5 * Math.sin(p[0] * 4 + p[2] * 3))), BONE),                                                                       // ram's horns
            ...range(3, i => thorn([s * (3.8 - i * 0.2), -0.6 - i * 1.1, -0.6 - i], [s, 0.1 - i * 0.2, -0.9], 4.6 - i, 0.75, BLACK, 0.2)), ...range(8, i => thorn([s * (1.6 + i * 0.14), -1.7, 13.9 - i * 1.05], [s * 0.1, -1, 0.1], i === 1 || i === 4 ? 2.4 : 1.3, 0.34, 0xf4ecd4)),
        ]), ...range(3, i => thorn([0, 3.2 - i * 0.7, 3 + i * 2.6], [0, 1, -0.5], 1.8 - i * 0.4, 0.6, HORN)),
    ];
    const nostrils = SIDES.map(s => P(at(ball(0.45, 1, 0.8, 1), s * 1.55, 1.8, 14.4), 0xc05010, PLAIN));
    const jaw = [P(rounded([{ z: 9.6, w: 1.1, top: 0.4, bottom: -0.8 }, { z: 8, w: 2, top: 0.6, bottom: -1.2, n: 2.6 }, { z: 1, w: 3.2, top: 0.6, bottom: -1.7 }, { z: -4, w: 2.6, top: 1, bottom: -1 }], { seg: 20, rings: 12 }), (p, [, ny]) => (ny > 0.7 ? 0x9a2c2c : ny < -0.5 ? GOLD : hide(p)), HIDE), P(pipe([[0, 0.6, 0], [0, 1.1, 4], [0, 0.9, 7], [0, 1.7, 8.8]], t => 1.1 - t * 0.7, 8, 10), 0xb03a48, SLIME), ...SIDES.flatMap(s => range(7, i => thorn([s * (1.2 + i * 0.2), 0.3, 8.8 - i * 1.1], [0, 1, 0.1], i === 1 ? 2.1 : 1.2, 0.3, 0xf4ecd4))), ...range(3, i => thorn([0, -1.1, 8 - i * 2.4], [0, -1, -0.3], 2 - i * 0.4, 0.5, BLACK))];
    const wing = s => {
        const tip = [s * 38, 4, -2], elbow = [s * 17, 4.6, 3], fingers = [[s * 43, 0, -13], [s * 33, -1, -27], [s * 20, -1, -25], [s * 8, -1, -18]], arm = (a, b, r0, r1, n = 12) => P(pipe([a, a.map((v, i) => (v + b[i]) / 2 + (i === 1 ? 0.5 : 0)), b], t => r0 + (r1 - r0) * t, 10, n), hide, SCALES);
        return [
            arm([0, 0, 0], elbow, 3, 1.8, 14), arm(elbow, tip, 1.9, 1, 14), P(at(ball(2.3), ...elbow), hide, SCALES), P(at(ball(1.5), ...tip), hide, SCALES), ...fingers.map(f => P(pipe([tip, tip.map((v, i) => (v + f[i]) / 2 + (i === 1 ? 1.1 : 0)), f], t => 0.8 - t * 0.66, 7, 12), BLACK, CHITIN)),
            thorn([tip[0], tip[1] + 0.8, tip[2]], [s * 0.4, 1, 0.8], 5.4, 0.9, HORN, 0.4, [0, 0, -1]), thorn(elbow, [0, 0.5, 1], 3.6, 0.9, HORN, 0.3, [0, 1, 0]),
            ...web([tip, tip, tip, tip].map(p => [...p]), fingers, 0x7a1a16, 0xe0641e, 0.05), ...web([tip, elbow, [0, 0, 0]], [fingers[3], [s * 7.2, -0.8, -16.5], [s * 0.6, -0.6, -13]], 0x7a1a16, 0xc24a1a, 0.05),
        ];
    };
    const tail = named(7, 'tail', i => { const r = 4.7 - i * 0.53; return [P(link(DRAGON_TAIL, 5.5, r, r - 0.53, 18), hide, SCALES), ...[0.2, 0.7].map(t => thorn([0, r * 0.85 - t * 0.6, -5.5 * t], [0, 0.8, -0.8], 3.4 - i * 0.28, 0.9, HORN, 0.2))]; });
    const spade = [...SIDES.flatMap(s => web([[0, 0, 0.6], [0, 0, -3], [0, 0, -7.6]], [[s * 1, 0, 0.4], [s * 5, 0, -2.6], [s * 0.3, 0, -10]], 0x7a1a16, 0xe0641e, 0)), thorn([0, 0, 0], [0, 0, -1], 10.4, 1, HORN), ...SIDES.map(s => thorn([0, 0, -2], [s, 0, -0.1], 5.4, 0.6, HORN, 0.2))];
    const leg = [P(at(ball(3.6, 0.9, 1.3, 1.2), 0, -1, 0), hide, SCALES), P(pipe([[0, -2, 0], [0, -5, -2.4], [0, -8.4, -0.6]], t => 2.4 - t * 0.9, 12, 10), hide, SCALES), P(at(ball(1.7, 1.2, 0.7, 1.5), 0, -8.7, 0.6), hide, SCALES), ...[-1, 0, 1].map(c => thorn([c * 1.2, -8.9, 2.2], [c * 0.3, -0.5, 1], 3, 0.6, HORN, 0.4, [0, -1, 0])), thorn([0, -8.6, -0.8], [0, -0.5, -1], 2, 0.5, HORN)];
    return { torso, furnaceGlow: furnace, ...neck, head, nostrilsGlow: nostrils, jaw, wingL: wing(-1), wingR: wing(1), ...tail, spade, leg };
}, { tile: 8 });

// --- Leviathan --------------------------------------------------------------------------------------------------------------------
export const SERPENT_NECK = vec(0, 1, 0.3);
export const serpentLooks = lazyLooks(() => {
    const TEAL = 0x1b7f86, DEEP = 0x0b3848, SILVER = 0xc9dcd0, CORAL = 0xe2574a, hide = smooth((p, n) => mix(mix(DEEP, TEAL, 0.5 + 0.9 * noise(p, 5)), SILVER, Math.max(0, n[2] * 0.4 - n[1] * 0.35))), band = (p, n) => (n[1] < -0.35 ? SILVER : 0);
    /** A lionfish fin: rays with skin between them, coral at the edge. */
    const fin = (root, edge, r = 0.35) => [...web(root, edge, DEEP, CORAL, 0.03, SLIME), ...root.map((a, i) => P(pipe([a, a.map((v, c) => v + (edge[i][c] - v) * 0.55), a.map((v, c) => v + (edge[i][c] - v) * 1.08)], t => r * (1.1 - t), 6, 6), SILVER, BONE))];
    const neck = named(5, 'neck', i => {
        const r = 7.1 - i * 0.55, d = SERPENT_NECK, on = (t, y, z, x = 0) => [x, d.y * 8 * t + y, d.z * 8 * t + z];
        return [
            P(link(d, 8, r, r - 0.55, 24), hide, SCALES), ...[0.1, 0.43, 0.76].map(t => P(at(ball(1, r * 0.66, 2.1, 0.9, 18, 8).rotateX(0.1), ...on(t, 0, r * 0.86 - 0.4)), smooth(p => mix(0x8fb3a4, SILVER, 0.5 + (p[1] - 8 * t) / 3)), HIDE)),
            ...fin([0.0, 0.35, 0.7, 1.02].map(t => on(t, 0, -r * 0.85)), [on(0.2, 0, -r - 3.6), on(0.72, 0, -r - 5), on(1.05, 0, -r - 4), on(1.22, 0, -r - 1.6)]),
        ];
    });
    const lamps = named(5, 'lamps', i => range(3, k => SIDES.map(s => P(at(ball(0.95 - k * 0.16, 1, 1.25, 1), s * (6.9 - i * 0.55) * 0.93, 1.6 + k * 2.6, 1.6 + k * 0.8), 0x2a90a0, PLAIN))));
    const head = [
        P(rounded([{ z: 16, w: 1.2, top: 0.6, bottom: -1.2 }, { z: 14, w: 2.8, top: 1.8, bottom: -1.7, n: 2.4 }, { z: 9, w: 3.8, top: 2.8, bottom: -2, n: 2.4 }, { z: 4, w: 5.3, top: 4.8, bottom: -2.8 }, { z: -2, w: 5.6, top: 5, bottom: -4 }, { z: -6, w: 4, top: 3, bottom: -3.6 }], { seg: 28, rings: 26 }), smooth((p, n) => mix(hide(p, [0, 0, 0]), SILVER, -n[1] * 0.8)), SCALES), P(at(ball(3.4, 1, 0.9, 1.4), 0, -2, 4.6), 0x5a2036, SLIME),
        ...SIDES.flatMap(s => [
            ...eye([s * 4.1, 2.4, 6.6], 1.3, [s, 0.1, 0.75], { iris: 0xfff06a }), P(at(ball(1.55, 1, 0.55, 1.7).rotateZ(-s * 0.6), s * 4.0, 3.6, 5.9), hide, SCALES), P(at(ball(0.45), s * 1.3, 1.6, 14.6), 0x08161c, SLIME),
            ...fin([[s * 4.6, 2.4, 0.4], [s * 4.9, 1.4, -0.4], [s * 5, 0.2, -0.8], [s * 4.8, -1.2, -0.8], [s * 4.2, -2.6, -0.6]], [[s * 9.6, 9.4, -5.4], [s * 13.4, 5, -7.4], [s * 14.4, -0.4, -8], [s * 12.4, -5.4, -7], [s * 8.4, -8.6, -5]], 0.45),                                                                     // side frills
            P(pipe([[s * 2, 4.4, 0.6], [s * 3, 8.4, -3], [s * 2.6, 11.4, -8], [s * 1.6, 12, -13]], t => 1.1 * (1 - t) ** 0.6 + 0.05, 9, 16), SILVER, BONE), P(pipe([[s * 1.8, -1, 14.4], [s * 4.6, -3, 16], [s * 6, -7, 14], [s * 5.4, -10, 15]], t => 0.4 - t * 0.33, 6, 14), CORAL, SLIME),                                          // horns, barbels
            ...range(9, i => thorn([s * (1.2 + Math.min(i, 6) * 0.34), -1.5, 14.8 - i * 1.15], [0, -1, 0.15], i === 1 ? 3.6 : i % 2 ? 1.7 : 2.3, 0.36, 0xf4f0dc, 0.12)),
        ]), ...fin([[0, 4.4, 5], [0, 5, 1.6], [0, 4.8, -2], [0, 3.2, -5]], [[0, 7.6, 4], [0, 10.4, -1], [0, 10, -6.4], [0, 6.4, -10]], 0.4),
    ];
    const jaw = [P(rounded([{ z: 9.8, w: 1, top: 0, bottom: -1.2 }, { z: 8, w: 2.2, top: 0.4, bottom: -1.8, n: 2.4 }, { z: 1, w: 3.8, top: 0.4, bottom: -2.4 }, { z: -4.6, w: 3.6, top: 1, bottom: -1.6 }], { seg: 20, rings: 12 }), (p, [, ny]) => (ny > 0.7 ? 0x9a3a56 : band(p, [0, ny]) || TEAL), HIDE), P(pipe([[0, 0.4, 0], [0, 1, 5], [0, 1.4, 9]], t => 1.1 - t * 0.8, 8, 8), 0xd8708a, SLIME), ...SIDES.flatMap(s => range(7, i => thorn([s * (1 + i * 0.3), 0, 8.8 - i * 1.15], [0, 1, 0.15], i === 0 ? 3 : 1.7, 0.33, 0xf4f0dc, 0.1)))];
    // A coil's look lies in its torus's frame: the arch in the XY plane, its ends in the water. The body it breaks from is a stump of flesh under it (stumps)
    const coil = i => {
        const R = 10 - i * 1.4, r = 4.4 - i * 0.6, p = (a, k = 0) => [Math.cos(a) * (R + k), Math.sin(a) * (R + k), 0];
        return [P(pipe(Array.from({ length: 9 }, (_, k) => p(k / 8 * Math.PI)), r, 22, 30, true), smooth(([x, y, z], n) => { const out = (n[0] * x + n[1] * y) / (Math.hypot(x, y) || 1); return mix(mix(DEEP, TEAL, 0.5 + 0.9 * noise([x, y, z], 5)), SILVER, -out * 1.6 - 0.4); }), SCALES), ...fin(Array.from({ length: 8 }, (_, k) => p(0.35 + k * 0.35, r * 0.85)), Array.from({ length: 8 }, (_, k) => p(0.27 + k * 0.35, r + 4.4 - i * 0.5 - Math.abs(k - 3.5) * 0.35)), 0.34)];
    };
    const coilLamps = i => { const R = 10 - i * 1.4, r = 4.4 - i * 0.6; return range(7, k => SIDES.map(s => { const a = 0.3 + k * 0.42; return P(at(ball(0.85 - i * 0.1), Math.cos(a) * R, Math.sin(a) * R, s * r * 0.95), 0x2a90a0, PLAIN); })); };
    const stump = i => { const R = 10 - i * 1.4, r = 4.4 - i * 0.6; return SIDES.flatMap(s => [P(at(ball(r, 1, 0.8, 1), s * R, -1.6, 0), TEAL, SCALES), P(at(ball(r * 0.82, 1, 0.5, 1), s * R, 0.9, 0), 0x8a2f3c, SLIME), P(at(ball(r * 0.24, 1, 1.6, 1), s * R, 1.8, 0), 0xe8e0c8, BONE)]); };
    const tailFin = [...fin([[0, 0, 1], [0, 0.6, -1], [0, 0.6, -2.4], [0, 0, -3], [0, -0.6, -2.4]], [[0, 9, -4], [0, 13, -8.4], [0, 8, -12], [0, 1, -13.4], [0, -5, -11]], 0.5), P(at(ball(2, 0.7, 1, 1.8), 0, 0, 0), TEAL, SCALES)];
    return { ...neck, ...Object.fromEntries(Object.entries(lamps).map(([k, v]) => [k + 'Glow', v])), head, jaw, ...named(4, 'coil', coil), ...named(4, 'coilLamps', coilLamps), ...named(4, 'stump', stump), tailFin };
}, { tile: 9 });

// --- Phoenix --------------------------------------------------------------------------------------------------------------------------
export const PHOENIX_NECK = vec(0, 0.6, 0.8);
export const phoenixLooks = lazyLooks(() => {
    const GOLD = 0xf2b21e, ORANGE = 0xe8641a, SCARLET = 0xb81c14, plumage = smooth(p => mix(GOLD, ORANGE, 0.45 + 0.9 * noise(p, 4)));
    /** One feather from `root` along `dir`, `len` long and `w` wide, its face up; `lift` curls its tip. */
    const feather = (root, dir, len, w, lift, a, b, twist = 0, finish = FEATHERS) => {
        const d = vec(...dir), across = new THREE.Vector3(0, 1, 0).applyAxisAngle(d, twist).cross(d).normalize(), up = d.clone().cross(across), v = new THREE.Vector3();
        return sheet((x, t) => { const wide = w * Math.min(1, 0.35 + t * 2.4) * Math.sqrt(Math.max(0, 1 - t ** 3.2)); v.set(...root).addScaledVector(d, len * t).addScaledVector(across, (x * 2 - 1) * wide).addScaledVector(up, lift * t * t - Math.abs(x * 2 - 1) * wide * 0.28); return [v.x, v.y, v.z]; }, 4, 7).map(g => P(g, smooth(p => mix(a, b, Math.hypot(p[0] - root[0], p[1] - root[1], p[2] - root[2]) / len)), finish));
    };
    const torso = [
        P(rounded([{ z: 13.6, w: 2.4, top: 4.6, bottom: 0.4 }, { z: 9, w: 4.8, top: 5.4, bottom: -4.4 }, { z: 2, w: 5.7, top: 5.4, bottom: -5.6 }, { z: -6, w: 4.6, top: 4.2, bottom: -4.4 }, { z: -12.6, w: 2.2, top: 1.8, bottom: -2.4 }], { seg: 28, rings: 24 }), plumage, FEATHERS),
        ...range(5, r => range(7, k => { const a = (k - 3) * 0.42 + (r % 2) * 0.2, z = 8 - r * 4; return feather([Math.sin(a) * 4.9, Math.cos(a) * 4.9 + 0.2, z], [Math.sin(a) * 0.25, 0.12, -1], 5.4, 1.5, 0.3, GOLD, SCARLET, -a); })),                     // mantle feathers
        ...SIDES.map(s => [P(pipe([[s * 2, -4, -3], [s * 2.2, -6.6, -5], [s * 2.2, -7.4, -9]], t => 1.5 - t * 0.9, 9, 8), plumage, FEATHERS), ...[-1, 0, 1].map(c => thorn([s * 2.2 + c * 0.5, -7.5, -8.8], [c * 0.3, -0.6, -0.9], 2.4, 0.35, 0x3a1a10, 0.4, [0, 1, 0], CHITIN))]), // tucked talons
    ];
    const breast = [...range(4, r => range(7, k => { const a = (k - 3) * 0.36 + (r % 2) * 0.18, z = 11 - r * 3.4; return feather([Math.sin(a) * 4.6, -Math.cos(a) * (4 + r * 0.45), z], [Math.sin(a) * 0.2, -0.16, -1], 5, 1.5, 0.2, 0xd88018, 0xa81c08, Math.PI - a, PLAIN); }))];
    const neck = named(2, 'neck', i => { const r = 3.7 - i * 0.4; return [P(link(PHOENIX_NECK, 4, r, r - 0.4, 18), plumage, FEATHERS), ...range(7, k => { const a = k / 7 * Math.PI * 2; return feather([Math.sin(a) * r * 0.86, Math.cos(a) * r * 0.62 + 1.4, 1.6 - Math.cos(a) * r * 0.5], [Math.sin(a) * 0.4, Math.cos(a) * 0.3 - 0.5, -0.9], 3.8, 1.1, 0.2, GOLD, SCARLET, -a); })]; });
    const head = [
        P(rounded([{ z: 4.6, w: 0.9, top: 0.4, bottom: -1.1 }, { z: 3, w: 2.2, top: 1.9, bottom: -1.9 }, { z: 0.6, w: 3, top: 3, bottom: -2.6 }, { z: -2.2, w: 2.4, top: 2.4, bottom: -2.4 }, { z: -3.6, w: 1, top: 1, bottom: -1.2 }], { seg: 22, rings: 16 }), plumage, FEATHERS),
        thorn([0, 0.1, 3.8], [0, -0.05, 1], 4.8, 1.15, 0x4a2a18, 0.5, [0, -1, 0], METAL, 12), thorn([0, -1.0, 3.6], [0, -0.05, 1], 3.2, 0.75, 0x3a1f14, 0.1, [0, 1, 0], METAL, 10), ...SIDES.flatMap(s => [P(at(ball(0.8, 1, 0.4, 1.7).rotateZ(-s * 0.5), s * 2, 1.75, 2.9), SCARLET, FEATHERS), ...feather([s * 2.2, -0.2, 1], [s * 0.6, 0.1, -1], 5, 0.9, 0.6, ORANGE, SCARLET, s * -1.2)]),
    ];
    const eyes = SIDES.map(s => P(at(ball(0.62), s * 1.95, 0.9, 3.1), 0xffffff, PLAIN));
    const crest = range(7, i => { const s = i - 3; return feather([s * 0.35, 2.4, 0.2 - Math.abs(s) * 0.3], [s * 0.16, 0.85 - Math.abs(s) * 0.08, -0.7], 8.4 - Math.abs(s) * 1.1, 0.75, 1.6, 0xd89018, 0xd03a08, 0, PLAIN); });
    const wing = s => {
        const along = k => [s * (0.8 + k * 17), 0.6 + Math.sin(k * 3) * 0.5, 0.6 - k * 1.6];
        return [
            P(pipe([[0, 0, 0], [s * 6, 1, 1], [s * 12, 1.3, 0.2], [s * 17.6, 1, -1]], t => 2.1 - t * 1.2, 12, 16), plumage, FEATHERS),
            ...range(9, k => feather(along(k / 10), [s * (0.08 + k * 0.05), -0.03, -1], 10.5 + k * 0.5, 1.35, 0.5, GOLD, ORANGE)),                                                     // secondaries
            ...range(12, k => { const q = along(k / 12); return feather([q[0], q[1] + 0.7, q[2] + 0.4], [s * (0.1 + k * 0.045), 0.02, -1], 5.6, 1.1, 0.3, 0xffd050, GOLD); }), ...range(14, k => { const q = along(k / 14); return feather([q[0], q[1] + 1.1, q[2] + 1.1], [s * (0.15 + k * 0.04), 0.04, -1], 3, 0.85, 0.2, 0xffe08a, 0xffc030); }),
        ];
    };
    const primaries = s => range(8, k => feather([s * (13.4 + k * 0.62), 0.9, -1.1 + k * 0.1], [s * (0.42 + k * 0.17), 0, -1 + k * 0.045], 15 + Math.sin(k / 7 * Math.PI) * 4.4 + k * 0.4, 1.3, 1.6, 0xc87814, 0xa01404, 0, PLAIN));
    const plume = len => [...feather([0, 0, 0], [0, 0, -1], len, 1.7, 1.4, GOLD, SCARLET), ...feather([0, 0.1, -1], [0, 0.03, -1], len * 0.55, 1.1, 0.7, 0xffd860, ORANGE)];
    const flamePlume = len => feather([0, 0, 0], [0, 0, -1], len, 1.7, 1.6, 0xc87814, 0xa01404, 0, PLAIN);
    const eyelet = [P(at(ball(2.5, 1, 0.24, 1.35), 0, 0, 0), 0xa03008, PLAIN), P(at(ball(1.5, 1, 0.42, 1.3), 0, 0, -0.3), 0xe0a020, PLAIN), P(at(ball(0.7, 1, 1, 1.2), 0, 0, -0.5), 0x3a50c0, PLAIN)]; // the peacock's eye at each plume's end
    return { torso, breastGlow: breast, ...neck, head, eyesGlow: eyes, crestGlow: crest, wingL: wing(-1), wingR: wing(1), wingLGlow: primaries(-1), wingRGlow: primaries(1), ...named(5, 'plume', i => (i % 2 ? flamePlume : plume)(20 + (2 - Math.abs(i - 2)) * 6)), eyeletGlow: eyelet };
}, { tile: 5 });

// --- Hydra ------------------------------------------------------------------------------------------------------------------------------
export const HYDRA_TAIL = vec(0, -0.2, -1), hydraNeck = k => vec(k * 0.4, 0.75, 0.55);
export const hydraLooks = lazyLooks(() => {
    const MOSS = 0x3f6b2c, BOG = 0x1e3520, BELLY = 0xb7b078, TOOTH = 0xf0e8cc, hide = mottled(BOG, MOSS, 6), HOODS = [0xd8962a, 0xb83a2c, 0x7a4ab0]; // amber, red and violet heads
    const TRUNK = [{ z: 23, w: 8, top: 9, bottom: -2 }, { z: 17, w: 15, top: 12.4, bottom: -7 }, { z: 6, w: 19.4, top: 14.4, bottom: -12 }, { z: -6, w: 19, top: 14, bottom: -12 }, { z: -16, w: 13, top: 10.4, bottom: -8.6 }, { z: -22.6, w: 6, top: 5, bottom: -5.6 }], low = underside(TRUNK);
    const torso = [
        P(rounded(TRUNK, { seg: 38, rings: 32 }), hide, SCALES),
        ...bellyPlates(12, t => { const z = 20 - t * 34; return [low(z) + 0.4, z, 6 + 5 * Math.sin((t * 0.8 + 0.15) * Math.PI)]; }, BELLY, 0x7a7548),
        ...range(30, i => { const a = (i * 2.4) % 5.4 - 2.7, z = 15 - (i * 5.3) % 32, k = Math.sqrt(1 - (z / 25) ** 2), r = 1 + (i % 4) * 0.45; return P(at(ball(r, 1, 0.8, 1, 10, 7), Math.sin(a * 0.45) * 19.4 * k, Math.cos(a * 0.45) * 13.6 * k, z), i % 3 ? 0x6f8a3c : 0x8f7a3a, SLIME); }),                                       // warts
        ...range(9, i => thorn([0, 14.2 - Math.abs(i - 3) * 0.35 - Math.max(0, i - 5) * 1.1, 14 - i * 4], [0, 1, -0.5], 6.6 - Math.abs(i - 4) * 0.5, 2, 0x5a4a34, 0.3)), ...range(14, i => P(pipe([[(i % 2 ? 1 : -1) * (9 + (i * 3) % 7), 9.4 - (i * 3) % 7 * 0.7, 10 - i * 1.7], [(i % 2 ? 1 : -1) * (15 + (i * 3) % 5), 5, 10 - i * 1.7], [(i % 2 ? 1 : -1) * (18 + (i * 3) % 3), -4 - (i % 4) * 2, 9 - i * 1.6]], t => 0.6 - t * 0.45, 5, 9), 0x4f7f2a, SLIME)), // hanging weed
        ...SIDES.flatMap(s => [P(at(ball(5.6, 1.05, 1, 1), s * 7.6, 7, 14.6), hide, SCALES), P(at(ball(4, 1, 1, 0.8), s * 8.6, 9.6, 16.6), 0x8a2f34, SLIME), P(at(ball(1.4), s * 9.4, 11.4, 18), 0xe8e0c8, BONE), P(at(ball(1, 1, 1, 1.2), s * 7.4, 11.6, 18), 0x5a1420, SLIME)]), // the stumps the side necks leave
    ];
    const leg = s => [P(at(ball(7, 0.9, 1.05, 1.15), s * 0.6, -1, 0), hide, SCALES), P(pipe([[s * 0.4, -2, 0], [s * 1.4, -7.6, -1.6], [0, -13.6, 0.4]], t => 5.6 - t * 1.8, 16, 12), hide, SCALES), P(at(ball(4.6, 1.15, 0.55, 1.4), 0, -14.4, 1.6), hide, SCALES), ...[-1, 0, 1].map(c => thorn([c * 3, -14.8, 6.2 - Math.abs(c)], [c * 0.25, -0.3, 1], 4, 1, TOOTH, 0.3, [0, -1, 0]))];
    const tail = named(6, 'tail', i => { const r = 5.3 - i * 0.68; return [P(link(HYDRA_TAIL, 6, r, r - 0.68, 18), hide, SCALES), thorn([0, r * 0.8, -2.4], [0, 1, -0.7], 4.4 - i * 0.5, 1.2, 0x5a4a34, 0.2), ...(i === 5 ? [P(at(ball(2.6, 1, 1, 1.2), 0, -1.6, -7.4), BOG, SCALES), ...range(6, k => { const c = Math.cos(k * 1.047), e = Math.sin(k * 1.047); return thorn([c * 2, e * 2 - 1.6, -7.4], [c, e, -0.2], 2.8, 0.7, TOOTH); })] : [])]; });
    const necks = Object.assign({}, ...[-1, 0, 1].map((k, n) => named(4, `neck${n}_`, i => { const d = hydraNeck(k), r = 4.3 - i * 0.36, on = (t, x, y, z) => [d.x * 7 * t + x, d.y * 7 * t + y, d.z * 7 * t + z]; return [P(link(d, 7, r, r - 0.36, 18), smooth(p => mix(hide(p), HOODS[n], 0.15 + i * 0.09)), SCALES), ...[0.15, 0.55, 0.95].map(t => P(at(ball(1, r * 0.7, 1.7, 0.8, 14, 7).rotateX(-0.5), ...on(t, 0, -r * 0.5, r * 0.72)), BELLY, HIDE)), ...[0.2, 0.7].map(t => thorn(on(t, 0, r * 0.45, -r * 0.8), [0, 0.5, -1], 2.8, 0.8, 0x5a4a34, 0.2, [0, 1, 0]))]; })));
    const head = n => {
        const HOOD = HOODS[n];
        return [
            P(rounded([{ z: 12.4, w: 0.9, top: 0.6, bottom: -1.2 }, { z: 11, w: 2, top: 1.4, bottom: -1.7, n: 2.5 }, { z: 7, w: 2.4, top: 1.6, bottom: -1.8, n: 2.6 }, { z: 3.4, w: 3.3, top: 2.8, bottom: -2.2 }, { z: -0.6, w: 3.4, top: 2.8, bottom: -3 }, { z: -3.6, w: 2.2, top: 1.6, bottom: -2.8 }], { seg: 22, rings: 22 }), smooth(p => mix(hide(p), HOOD, 0.4 + p[1] * 0.1)), SCALES), P(at(ball(2.1, 1, 1, 1.4), 0, -2, 3.4), 0x6a1a2a, SLIME),
            ...SIDES.flatMap(s => [
                ...eye([s * 2.35, 1.3, 5.1], 0.75, [s, 0.15, 0.8], { iris: n === 1 ? 0xffd23a : 0xc8ff50 }), P(at(ball(0.95, 1, 0.55, 1.7).rotateZ(-s * 0.6), s * 2.3, 1.95, 4.5), HOOD, SCALES), P(at(ball(0.28), s * 0.9, 1.1, 11.6), 0x0a120a, SLIME),
                ...web([[s * 1.6, 2, -1], [s * 2.6, 1, -1.2], [s * 2.9, -0.6, -1.4], [s * 2.2, -2.4, -1.6]], [[s * 4.4, 8, -3.6], [s * 8.6, 4.4, -4.6], [s * 9, -2, -5], [s * 4.6, -7.6, -4.6]], BOG, HOOD, 0.03, SCALES), ...[[4.4, 8, -3.6], [8.6, 4.4, -4.6], [9, -2, -5], [4.6, -7.6, -4.6]].map(([x, y, z], i) => P(pipe([[s * 2, 1.4 - i * 1.2, -1.2], [s * x * 0.6, y * 0.6, z * 0.6], [s * x * 1.05, y * 1.05, z * 1.05]], t => 0.45 - t * 0.35, 6, 6), 0x5a4a34, BONE)), // a cobra's hood
                P(at(ball(1, 1.5, 1.9, 0.3, 14, 8), s * 5.4, 1, -3.2), 0x18120c, HIDE), P(at(ball(0.6, 1.4, 1.9, 0.5, 12, 8), s * 5.4, 1, -3.05), 0xf0e0a0, HIDE),
                thorn([s * 1, -1.4, 10.6], [0, -1, 0.05], 3.4, 0.42, TOOTH, 0.25), ...range(5, i => thorn([s * (1.5 + i * 0.14), -1.5, 9.2 - i], [0, -1, 0], 1, 0.26, TOOTH)), thorn([s * 1.5, 2.2, 1], [s * 0.5, 0.8, -0.8], n === 1 ? 6 : 3.4, 0.8, TOOTH, 0.3, [0, 0, -1]),
            ]), ...(n === 1 ? [thorn([0, 2.4, 2.4], [0, 0.9, 0.2], 4.4, 0.8, TOOTH, 0.3, [0, 0, -1])] : []),
        ];
    };
    const jaw = [P(rounded([{ z: 8.4, w: 0.8, top: 0.2, bottom: -0.7 }, { z: 6.6, w: 1.6, top: 0.4, bottom: -1.1, n: 2.5 }, { z: 0, w: 2.5, top: 0.5, bottom: -1.4 }, { z: -4.4, w: 2.4, top: 1.2, bottom: -0.8 }], { seg: 18, rings: 10 }), (p, [, ny]) => (ny > 0.7 ? 0x9a3040 : ny < -0.4 ? BELLY : MOSS), HIDE), P(pipe([[0, 0.4, 0], [0, 0.9, 6], [0, 0.4, 9]], t => 0.6 - t * 0.35, 7, 8), 0x402038, SLIME), ...SIDES.map(s => P(pipe([[0, 0.45, 8.8], [s * 0.6, 0.3, 10.4], [s * 1.4, 0.6, 12]], 0.16, 5, 6), 0x402038, SLIME)), ...SIDES.flatMap(s => [thorn([s * 0.8, 0.1, 7.4], [0, 1, 0.1], 2.2, 0.36, TOOTH, 0.2), ...range(5, i => thorn([s * (1.2 + i * 0.16), 0.1, 6 - i], [0, 1, 0], 0.9, 0.24, TOOTH))])];
    const venom = [...SIDES.map(s => P(at(ball(0.42, 1, 1.7, 1), s, -4.9, 10.9), 0x4a9020, PLAIN)), P(at(ball(1.1, 1.1, 0.7, 1.6), 0, -1.9, 7), 0x4a9020, PLAIN)];
    return { torso, legL: leg(-1), legR: leg(1), ...tail, ...necks, head0: head(0), head1: head(1), head2: head(2), jaw, venomGlow: venom };
}, { tile: 9 });
