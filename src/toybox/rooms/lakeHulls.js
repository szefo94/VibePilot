/**
 * What the lake's enemies are hit by: the parts they were first modelled from, never drawn (lakeModels.js has what is seen). combat/hitShapes.js takes
 * a box from each of them, largest first, so a change here changes the fight.
 *
 *   crayfishHull, tailHull, clawHull(s), boatHull, trebleHull, ringHull → parts
 *   lureHull   { head, jaw, throat, middle, tail } of the Wobbler, each → parts
 * Colours mean nothing here. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU } from './spaceKit.js';

const WHITE = 0xffffff, SHELL = WHITE, LIMB = WHITE, CREAM = WHITE, RED = WHITE, BRASS = WHITE, STEEL = WHITE, DARK = WHITE;
const torus = (r, t, a = 8, b = 26, arc = TAU) => new THREE.TorusGeometry(r, t, a, b, arc);

export const crayfishHull = () => [
        p(ball(11, 22), SHELL, 0, 11, 2, { sx: 0.95, sy: 0.78, sz: 1.7 }), p(cushion(8, 6, 12, 2.6), SHELL, 0, 13, 19, { rx: 0.15 }), ...[-1, 1].flatMap(s => [p(cyl(0.9, 1.1, 7, 8), LIMB, s * 4, 18, 21, { rz: -s * 0.4 }), p(ball(2.5, 14), 0x141418, s * 5.4, 22, 21), p(ball(0.8, 8), WHITE, s * 5, 23, 23), p(rod([[s * 2, 14, 25], [s * 12, 26, 44], [s * 24, 22, 62]], 0.5, 18, 5), LIMB),
            ...[-8, 0, 8].map((z, k) => p(rod([[s * 8, 9, z], [s * 19, 13, z + (k - 1) * 5], [s * 26, 0, z + (k - 1) * 9]], 1.2, 10, 7), LIMB))]),
    ];
export const tailHull = () => [...[0, 1, 2, 3].map(k => p(ball(9.4 - k * 1.3, 18), k % 2 ? LIMB : SHELL, 0, 0, -5 - k * 6.4, { sy: 0.66, sz: 0.55 })), ...[-2, -1, 0, 1, 2].map(k => p(ball(5, 12), LIMB, k * 4.6, -1, -32 - (2 - Math.abs(k)) * 2, { sx: 0.6, sy: 0.18, sz: 1.3, ry: -k * 0.35 }))];
export const clawHull = s => [p(rod([[0, 0, 0], [s * 8, 1, 9], [s * 5, 1, 19]], 2.1, 12, 8), LIMB), p(ball(6, 18), SHELL, s * 4, 1, 26, { sx: 0.85, sy: 0.6, sz: 1.35 }), p(rod([[s * 7, 1, 30], [s * 9, 1, 39], [s * 4, 1, 45]], 2.2, 10, 8), SHELL), p(rod([[s * 1, 1, 31], [-s * 1, 1, 38], [s * 2, 1, 43]], 1.6, 10, 8), CREAM)];
export function boatHull() {
    // Folded newspaper: a hull of four slanted faces, the peak in its middle, columns of print
    const paint = 0xffffff, line = 0xffffff;
    const face = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; }, side = s => [[0, -4, 14], [0, -4, -14], [s * 15, 15, -19], [0, -4, 14], [s * 15, 15, -19], [s * 15, 15, 19]];
    return [
        ...[-1, 1].flatMap(s => [p(face(side(s)), paint), p(face([[0, -4, s * 14], [15, 15, s * 19], [0, 24, s * 47], [0, -4, s * 14], [-15, 15, s * 19], [0, 24, s * 47]]), paint), p(face([[s * 1.4, 0, 19], [s * 1.4, 0, -19], [s * 0.5, 39, 0]]), paint), p(cushion(0.7, 2.6, 38, 0.3), line, s * 14.6, 14.2, 0, { rz: -s * 0.66 }),
            ...Array.from({ length: 5 }, (_, k) => p(cushion(0.3, 0.7, 20 - k * 2.6, 0.1), 0x74726c, s * (4.4 + k * 2), 1.4 + k * 2.5, 0, { rz: -s * 0.66 })), ...Array.from({ length: 4 }, (_, k) => p(cushion(0.3, 0.7, 18 - k * 4, 0.1), 0x74726c, s * (1.5 - k * 0.2), 18 + k * 4, 0))]),
    ];
}
export const trebleHull = () => [p(cyl(1.7, 1.7, 26, 10), STEEL, 0, -13), p(torus(4, 1.4, 8, 16), STEEL, 0, 3), ...[0, 1, 2].flatMap(k => { const a = k / 3 * TAU, S = Math.sin(a), C = Math.cos(a); return [p(rod([[0, -24, 0], [S * 6, -36, C * 6], [S * 15, -36, C * 15], [S * 19, -26, C * 19], [S * 18, -17, C * 18]], 1.9, 18, 8), STEEL), p(new THREE.ConeGeometry(2, 8, 10), WHITE, S * 18, -12, C * 18), p(new THREE.ConeGeometry(1.3, 5, 8), STEEL, S * 15.4, -21, C * 15.4, { rx: Math.PI })]; }), p(cushion(7, 5, 7, 2), RED, 0, -6)];
export const ringHull = () => [p(torus(13, 3.6, 12, 30), BRASS), p(torus(13, 3.6, 12, 30), STEEL, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(4, 4, 26, 12), BRASS, 0, 0, 0, { rx: Math.PI / 2 })];

const shell = (r0, r1, len) => new THREE.CylinderGeometry(r1, r0, len, 34, 8).rotateX(Math.PI / 2);
const bulk = (sx, sy, sz, x, y, z) => { return new THREE.SphereGeometry(1, 40, 30).scale(sx, sy, sz).translate(x, y, z); };
export const lureHull = {
    head: () => [p(bulk(30, 34, 62, 0, 0, 2), 0xffffff), ...[-1, 1].flatMap(s => [p(cyl(12, 12, 4, 28), CREAM, s * 26, 9, 22, { rz: Math.PI / 2 }), p(cyl(8, 8, 5, 24), 0x16181c, s * 26.6, 9, 22, { rz: Math.PI / 2 }), p(torus(12, 1.6, 8, 28), BRASS, s * 28, 9, 22, { ry: Math.PI / 2 })]), p(torus(6, 1.6, 8, 18), STEEL, 0, 16, 62, { ry: Math.PI / 2 }), p(torus(5, 1.5, 8, 16), STEEL, 0, -36, 10, { ry: Math.PI / 2 }), p(torus(8, 2, 8, 18), STEEL, 0, 0, -58), p(cushion(20, 3, 14, 1.4), DARK, 0, 6, 56, { rx: 0.2 })],
    jaw: () => [p(profile([[-12, 0], [12, 0], [20, 34], [12, 48], [-12, 48], [-20, 34]], 3, 0.8).rotateX(Math.PI / 2), 0xd9eef2, 0, 0, 0), ...[-1, 1].flatMap(s => [0, 1, 2].map(k => p(new THREE.ConeGeometry(2.4, 8, 10), WHITE, s * (9 - k * 3), 5, 8 + k * 9))), p(cyl(1.8, 1.8, 26, 10), STEEL, 0, 0, 1, { rz: Math.PI / 2 })],
    throat: () => [p(ball(13, 20), 0xff5a30, 0, 0, 0, { sz: 0.7 }), p(ball(7, 16), 0xffd070, 0, 0, 6)],
    middle: () => [p(bulk(28, 32, 40, 0, 0, 0), 0xffffff), p(shell(25, 25, 44), 0xffffff, 0, 0, 0), p(torus(5, 1.5, 8, 16), STEEL, 0, -34, 0, { ry: Math.PI / 2 }), p(profile([[-22, 0], [20, 0], [-6, 22], [-20, 18]], 3, 0.8).rotateY(-Math.PI / 2), 0xc2402c, 0, 28, 0), p(torus(8, 2, 8, 18), STEEL, 0, 0, -42), p(torus(8, 2, 8, 18), STEEL, 0, 0, 42, { rz: Math.PI / 2 }), p(ball(5, 12), 0x6d4c30, 24, 4, 10, { sx: 0.4 }), p(ball(4, 12), 0x6d4c30, 22, -6, -6, { sx: 0.4 })],
    tail: () => [p(bulk(22, 27, 44, 0, 0, 0), 0xffffff), p(torus(8, 2, 8, 18), STEEL, 0, 0, 43, { rz: Math.PI / 2 }), p(torus(5, 1.5, 8, 16), STEEL, 0, -29, -6, { ry: Math.PI / 2 }), ...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * TAU; return p(rod([[Math.sin(a) * 4, Math.cos(a) * 4, -40], [Math.sin(a) * 15, Math.cos(a) * 15, -62], [Math.sin(a) * 11, Math.cos(a) * 11, -84]], 1.8, 10, 6), i % 2 ? RED : WHITE); })],
};
