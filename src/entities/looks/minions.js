/** How the boss minions look (entities/minions.js): each a small copy of its boss, one geometry per moving part. +Z is forward. */
import { BONE, CHITIN, P, PLAIN, SCALES, SLIME, around, at, ball, lazyLooks, pipe, smooth } from '../../core/skins.js';
import { eye, membraneSkin, mix, mottled, noise, rounded, thorn } from './creature.js';

const SIDES = [-1, 1];
/** The kraken's squidlings: glossy, big-eyed, arms first. Arm k hangs along −Y from its root. */
export const squidLooks = lazyLooks(() => {
    const WINE = 0x8a2850, ROSE = 0xe0688c, tone = smooth(p => mix(WINE, ROSE, 0.5 + noise(p, 0.7)));
    return {
        body: [
            P(rounded([{ z: 0.7, w: 0.75, top: 0.72, bottom: -0.72 }, { z: 0.1, w: 0.95, top: 0.92, bottom: -0.92 }, { z: -0.6, w: 1.1, top: 1.08, bottom: -1.08 }, { z: -1.6, w: 0.85, top: 0.8, bottom: -0.8 }, { z: -2.6, w: 0.22, top: 0.2, bottom: -0.2 }], { seg: 20, rings: 16 }), tone, SLIME),
            ...SIDES.flatMap(s => [...membraneSkin([[s * 0.5, 0, -1.1], [s * 0.35, 0, -1.7], [s * 0.1, 0, -2.6]], [[s * 1.5, 0.1, -1.7], [s * 1.35, 0.1, -2.5], [s * 0.2, 0, -3]], 0).map(g => P(g, ROSE, SLIME)), ...eye([s * 0.62, 0.34, 0.5], 0.36, [s * 0.8, 0.35, 0.7], { iris: 0xffd24a, slit: false })]),
            thorn([0, 0, 1], [0, 0, 1], 0.6, 0.22, 0x1e1512, 0.3, [0, -1, 0], CHITIN),
        ],
        arm: [P(pipe([[0, 0.1, 0], [0, -1, 0.1], [0, -1.8, -0.05], [0, -2.5, 0.2]], t => 0.2 - t * 0.16, 7, 12), smooth(([, y]) => mix(ROSE, WINE, 0.5 + 0.5 * Math.sin(y * 7))), SLIME)],
    };
}, { tile: 1.6 });
/** Specimen 47's facehuggers: pale, knuckled, with a whip of a tail. Legs reach out along ±X from their root. */
export const huggerLooks = lazyLooks(() => {
    const flesh = mottled(0xc9a878, 0xecd9b0, 0.5), KNUCKLE = 0x8a6a44;
    const leg = s => [P(pipe([[0, 0, 0], [s * 0.55, 0.42, 0], [s * 1.15, 0.2, 0], [s * 1.42, -0.5, 0], [s * 1.5, -1.05, 0.08]], t => 0.15 - t * 0.09, 7, 16), flesh, SLIME), ...[[0.55, 0.42], [1.15, 0.2], [1.42, -0.5]].map(([x, y], i) => P(at(ball(0.17 - i * 0.03, 1, 1, 1, 8, 6), s * x, y, 0), KNUCKLE, CHITIN)), thorn([s * 1.5, -1.05, 0.08], [s * 0.1, -1, 0.1], 0.35, 0.06, 0x2a2018)];
    return {
        body: [
            P(rounded([{ z: 1.25, w: 0.35, top: 0.18, bottom: -0.2 }, { z: 0.8, w: 0.85, top: 0.42, bottom: -0.36 }, { z: 0, w: 1.08, top: 0.52, bottom: -0.4 }, { z: -0.8, w: 0.8, top: 0.44, bottom: -0.32 }, { z: -1.35, w: 0.3, top: 0.2, bottom: -0.18 }], { seg: 20, rings: 14 }), flesh, SLIME),
            ...Array.from({ length: 5 }, (_, i) => P(at(ball(0.2, 1.3 - Math.abs(i - 2) * 0.2, 0.7, 0.8, 10, 6), 0, 0.5 - Math.abs(i - 2) * 0.05, 0.75 - i * 0.4), KNUCKLE, CHITIN)), ...SIDES.map(s => P(at(ball(0.42, 0.7, 0.6, 1.4, 12, 8), s * 0.72, -0.1, -0.85), 0xd9a89a, SLIME)), // spine and the two sacs
            P(pipe([[0, -0.25, 0.4], [0, -0.55, 0.7], [0, -0.7, 1.1]], t => 0.2 - t * 0.1, 8, 6), 0xb86a6a, SLIME),
        ],
        eyesGlow: SIDES.map(s => P(at(ball(0.17, 1, 0.8, 1, 10, 8), s * 0.36, 0.34, 0.98), 0x3a9030, PLAIN)), legL: leg(-1), legR: leg(1),
        tail: [P(pipe([[0, 0, 0.3], [0, 0.12, -1], [0, 0.35, -2.2], [0, 0.2, -3.2]], t => 0.22 - t * 0.17, 8, 18), flesh, SLIME), ...Array.from({ length: 7 }, (_, i) => P(at(ball(0.21 - i * 0.022, 1, 0.9, 0.5, 8, 6), 0, 0.05 + i * 0.045, -0.3 - i * 0.36), KNUCKLE, CHITIN))],
    };
}, { tile: 1.4 });
/** The dragon's wyrmlings: big head, short snout, stubby horns. */
export const wyrmlingLooks = lazyLooks(() => {
    const hide = mottled(0x6a1416, 0xc03a22, 0.7), GOLD = 0xe0b050, HORN = 0xeee0be;
    const wing = s => {
        const tip = [s * 2.6, 0.25, -0.2], fingers = [[s * 2.9, 0, -0.9], [s * 2, -0.05, -1.7], [s * 1, -0.05, -1.5]];
        return [P(pipe([[0, 0, 0.3], [s * 1.2, 0.3, 0.5], tip], t => 0.17 - t * 0.09, 7, 10), hide, SCALES), ...fingers.map(f => P(pipe([tip, tip.map((v, i) => (v + f[i]) / 2 + (i === 1 ? 0.08 : 0)), f], 0.04, 5, 5), 0x24100e, CHITIN)), ...membraneSkin([tip, tip, [s * 1.2, 0.3, 0.5], [0, 0, 0.3]], [...fingers, [0, 0, -1]], 0.05, 4).map(g => P(g, smooth(p => mix(0x7a1a16, 0xf07a24, Math.abs(p[0]) / 2.8)), SLIME)), thorn(tip, [0, 0.8, 1], 0.45, 0.08, HORN)];
    };
    return {
        body: [
            P(rounded([{ z: 1.35, w: 0.36, top: 0.62, bottom: 0 }, { z: 0.8, w: 0.6, top: 0.7, bottom: -0.45 }, { z: 0, w: 0.76, top: 0.66, bottom: -0.7 }, { z: -0.9, w: 0.55, top: 0.5, bottom: -0.5 }, { z: -1.6, w: 0.26, top: 0.26, bottom: -0.26 }], { seg: 18, rings: 16 }), smooth((p, n) => (n[1] < -0.45 ? GOLD : hide(p))), SCALES),
            P(rounded([{ z: 2.75, w: 0.2, top: 0.5, bottom: 0.26 }, { z: 2.4, w: 0.3, top: 0.62, bottom: 0.2 }, { z: 1.9, w: 0.46, top: 0.95, bottom: 0.1 }, { z: 1.45, w: 0.44, top: 0.9, bottom: 0.05 }, { z: 1.1, w: 0.28, top: 0.7, bottom: 0.1 }], { seg: 18, rings: 14 }), hide, SCALES), P(rounded([{ z: 2.6, w: 0.16, top: 0.08, bottom: -0.05 }, { z: 1.9, w: 0.32, top: 0.1, bottom: -0.12 }, { z: 1.4, w: 0.3, top: 0.2, bottom: -0.05 }], { seg: 12, rings: 6 }), GOLD, SCALES),
            ...SIDES.flatMap(s => [...eye([s * 0.36, 0.72, 2.05], 0.17, [s, 0.2, 0.7], { iris: 0xffd23a }), thorn([s * 0.26, 0.85, 1.55], [s * 0.4, 0.8, -1], 0.8, 0.12, HORN, 0.3, [0, 1, 0]), ...[0, 1, 2].map(i => thorn([s * (0.15 + i * 0.05), 0.24, 2.65 - i * 0.2], [0, -1, 0], 0.2, 0.05, HORN)), ...[0.6, -0.7].map(z => P(pipe([[s * 0.4, -0.3, z], [s * 0.55, -0.75, z - 0.15], [s * 0.5, -0.95, z + 0.12]], t => 0.17 - t * 0.09, 7, 6), hide, SCALES))]), ...Array.from({ length: 7 }, (_, i) => thorn([0, 0.68 - i * 0.05, 0.9 - i * 0.38], [0, 1, -0.7], 0.42 - i * 0.03, 0.1, HORN)),
        ],
        throatGlow: [P(at(ball(0.2, 1, 0.6, 1.4, 10, 8), 0, 0.16, 2.2), 0xc05010, PLAIN)], wingL: wing(-1), wingR: wing(1),
        tail: [P(pipe([[0, 0, 0.9], [0, 0.02, 0], [0, 0.1, -1.3]], t => 0.26 - t * 0.2, 9, 10), hide, SCALES), ...around(4, () => thorn([0, 0.1, -1.1], [0, 0.6, -0.8], 0.55, 0.1).geo, 'Z').map(g => P(g, HORN, BONE))],
    };
}, { tile: 1.5 });
