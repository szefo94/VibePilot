/**
 * Grandpa's music box and the little dancer who lives in it: models only. The box stands in the attic bedroom in the story's first chapter
 * (prologue.js) and in the living room on Christmas Eve (toybox/rooms/christmasPlay.js), where she is a boss (christmasDancer.js).
 *
 *   boxModel()      → { group, lid, crank, drum }: feet at the origin, its front along +z; lid(k): 0 shut … 1 open; crank: turned by the key
 *                   BOX: its measures · ringOf(k, out): where the ring on the edge of the lid is then, in the box's own space
 *   dancerModel()   → { group, turn, arms: [2], head, free, pose(k) }: her toe at the origin, +z ahead; turn: everything that spins; pose: 0 arms low … 1 high
 *   keyModel(), mirrorModel(), noteModel(tint)   the key, hung by its bow; a hand mirror, its glass along +z; what she throws
 * Baked once and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU, smooth as kit } from '../rooms/spaceKit.js';

export const BOX = Object.freeze({ w: 130, h: 54, d: 100, lid: 100, open: 1.75, seat: 62, keyhole: [73, 30, 0] });
const WOOD = 0x7a3b26, DARK = 0x4e2417, GOLD = 0xe8b84a, VELVET = 0x8a1f45, PORCELAIN = 0xfbe9e2, ROSE = 0xf39abc, PINK = 0xffc7da, HAIR = 0x4a2a20, GLASS = 0xcfe8f4, STEEL = 0xc4ccd4;
const smooth = kit('musicbox'), lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, k, n = 24) => new THREE.TorusGeometry(r, k, 8, n), front = { rx: Math.PI / 2 };

export function ringOf(k, out) { const a = k * BOX.open; return out.set(0, BOX.h + 6 + Math.sin(a) * BOX.lid, -BOX.d / 2 + Math.cos(a) * BOX.lid); }

export function boxModel() {
    const group = new THREE.Group(), { w, h, d } = BOX;
    group.add(smooth('box', () => [
        p(cushion(w, h - 8, d, 4), WOOD, 0, h / 2 + 2, 0), p(cushion(w + 8, 7, d + 8, 3), DARK, 0, 6, 0), p(cushion(w + 5, 5, d + 5, 2.4), GOLD, 0, h - 3, 0), p(cushion(w - 12, 3, d - 12, 1), VELVET, 0, h, 0),
        ...[-1, 1].flatMap(x => [-1, 1].map(z => p(ball(6.5, 14), GOLD, x * (w / 2 - 6), 5, z * (d / 2 - 6)))),
        ...[-1, 0, 1].flatMap(i => [p(ring(10, 1.4), GOLD, i * 36, 28, d / 2 + 0.6), ...Array.from({ length: 5 }, (_, k) => p(ball(3.2, 10), i ? ROSE : PINK, i * 36 + Math.sin(k * TAU / 5) * 4.6, 28 + Math.cos(k * TAU / 5) * 4.6, d / 2 + 0.6)), p(ball(2.2, 8), GOLD, i * 36, 28, d / 2 + 2.6)]),
        p(cyl(9, 9, 3, 24), GOLD, BOX.keyhole[0] - 7, 30, 0, { rz: Math.PI / 2 }), p(cyl(2.6, 2.6, 4, 10), DARK, BOX.keyhole[0] - 5.6, 30, 0, { rz: Math.PI / 2 }), p(cyl(17, 19, 5, 32), GOLD, 0, h + 3, 0), p(cyl(15, 15, 5.6, 32), PINK, 0, h + 3.2, 0),
        ...Array.from({ length: 7 }, (_, i) => p(cushion(3, 1.4, 20 - i * 1.6, 0.4), STEEL, 32 + i * 4, h + 2, 22)), // the comb: seven teeth
    ], { roughness: 0.38 }));
    const drum = smooth('drum', () => [p(cyl(6.5, 6.5, 32, 22), GOLD, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 34 }, (_, i) => p(ball(0.9, 6), STEEL, -14 + (i * 11) % 29, Math.sin(i * 1.9) * 6.9, Math.cos(i * 1.9) * 6.9))], { metalness: 0.5, roughness: 0.3 });
    drum.position.set(44, h + 4, 38); group.add(drum);
    const hinge = new THREE.Group(); hinge.position.set(0, h, -d / 2); group.add(hinge);
    hinge.add(smooth('lid', () => [ // lies along +z when shut
        p(cushion(w, 9, BOX.lid, 4), WOOD, 0, 5, BOX.lid / 2), p(cushion(w + 5, 4, BOX.lid + 5, 2), GOLD, 0, 1.6, BOX.lid / 2), p(cushion(w - 22, 2, BOX.lid - 22, 1), GLASS, 0, -0.8, BOX.lid / 2),
        ...Array.from({ length: 6 }, (_, k) => p(ball(6, 12), k % 2 ? ROSE : PINK, Math.sin(k * TAU / 6) * 11, 9, BOX.lid / 2 + Math.cos(k * TAU / 6) * 11, { sy: 0.5 })), p(ball(4.6, 10), GOLD, 0, 10.4, BOX.lid / 2), p(ring(6.4, 1.5), GOLD, 0, 6, BOX.lid + 6, front),
    ], { roughness: 0.3 }));
    const lid = k => { hinge.rotation.x = -k * BOX.open; }; lid(1);
    const crank = new THREE.Group(); crank.position.set(...BOX.keyhole); group.add(crank);
    return { group, lid, crank, drum };
}

export function dancerModel() {
    const group = new THREE.Group(), turn = new THREE.Group(); group.add(turn);
    turn.add(smooth('dancer', () => [
        p(tube([[0, 2, 0], [0.4, 22, 0.6], [0, 46, 0]], 3.1, 14, 10), PORCELAIN), p(lathe([[0, 0], [1.5, 1], [2.8, 7], [3.3, 13], [0, 14]], 16), ROSE), p(tube([[2, 46, 0], [15, 40, 6], [5, 27, 4]], 2.7, 16, 10), PORCELAIN), p(ball(3, 12), ROSE, 4, 26, 4, { sy: 1.5 }), // one leg to stand on, the other drawn up
        ...[0, 1, 2, 3].map(i => p(lathe([[4, 51 - i * 1.7], [20, 52 - i * 2.4], [31 - i * 2.2, 49 - i * 2.8], [30 - i * 2.2, 47.6 - i * 2.8], [18, 49.6 - i * 2.4], [4, 48 - i * 1.7]], 44), i % 2 ? PINK : ROSE)), ...Array.from({ length: 22 }, (_, i) => p(ball(1.8, 8), 0xffffff, Math.sin(i * TAU / 22) * 30.6, 48.6, Math.cos(i * TAU / 22) * 30.6)),
        p(lathe([[0, 47], [6.4, 49], [5.2, 56], [7.4, 66], [6.4, 71], [2.8, 74], [2.3, 80], [0, 81]], 24), PORCELAIN), p(lathe([[6.7, 48], [5.5, 56], [7.8, 66], [7, 69], [6.4, 69], [5, 56], [6.2, 48]], 24), ROSE), p(ball(1.3, 8), GOLD, 0, 66, 7.6),
        p(cyl(1.1, 1.1, 8, 8), GOLD, 0, -3, 0),
    ], { roughness: 0.22 }));
    const head = new THREE.Group(); head.position.set(0, 80, 0); turn.add(head);
    head.add(smooth('dancer.head', () => [
        p(ball(7.4, 22), PORCELAIN, 0, 6, 0, { sy: 1.12 }), p(ball(7.7, 20), HAIR, 0, 8, -1.5, { sy: 1.02 }), p(ball(4.4, 16), HAIR, 0, 17.4, -2.4), p(ring(4, 0.8), ROSE, 0, 14.6, -2, front),
        ...[-1, 1].flatMap(s => [p(ball(1.25, 10), 0x2a2030, s * 2.7, 6.4, 6.9, { sy: 1.3 }), p(ball(1.7, 10), 0xff9ab4, s * 4.4, 3.6, 5.5, { sz: 0.4 }), p(tube([[s * 1.4, 9.2, 6.9], [s * 2.8, 9.9, 6.7], [s * 4.3, 9.2, 5.9]], 0.32, 6, 5), HAIR)]), p(ball(1.1, 8), 0xd8385f, 0, 2.3, 7.2, { sx: 1.3, sy: 0.7 }),
        ...[-2, -1, 0, 1, 2].map(i => p(new THREE.ConeGeometry(0.9, 4.6 - Math.abs(i), 6), GOLD, i * 2.2, 14.4 - Math.abs(i) * 0.6, 4.4 - Math.abs(i) * 0.7)),
    ], { roughness: 0.2 }));
    const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 7, 68, 0); a.add(smooth(`dancer.arm${s}`, () => [p(tube([[0, 0, 0], [s * 11, 4, 4], [s * 20, 0, 9], [s * 26, 2, 12]], 1.9, 16, 9), PORCELAIN), p(ball(2.5, 10), PORCELAIN, s * 27, 2.4, 12.4), p(ball(3.1, 10), PINK, s * 1.6, 0.6, 0.6)], { roughness: 0.22 })); turn.add(a); return a; });
    const pose = k => arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (-0.45 + 1.75 * k); a.rotation.y = (i ? -1 : 1) * 0.25; });
    pose(0.2);
    return { group, turn, arms, head, pose };
}
export const keyModel = () => smooth('key', () => [p(ring(4, 1), GOLD, 0, 0, 0), ...[-1, 1].map(s => p(ring(6.4, 1.8), GOLD, s * 6.4, -9.6)), p(cyl(2.5, 2.5, 22, 12), GOLD, 0, -23), p(cyl(3.6, 3.6, 3, 14), GOLD, 0, -14.6), p(cushion(9, 3, 3, 0.8), GOLD, 3.6, -31), p(cushion(7, 3, 3, 0.8), GOLD, 2.8, -26)], { metalness: 0.55, roughness: 0.25, emissive: 0x2a1c04 });
export const mirrorModel = () => smooth('mirror', () => [p(cyl(17, 17, 3, 34), GOLD, 0, 0, 0, front), p(cyl(14.6, 14.6, 1.6, 34), GLASS, 0, 0, 1.6, front), p(ring(16.6, 2), GOLD, 0, 0, 0), p(cyl(2.4, 3.2, 20, 12), GOLD, 0, -26), p(ball(3.6, 10), ROSE, 0, -37), ...Array.from({ length: 6 }, (_, k) => p(ball(4, 10), ROSE, Math.sin(k * TAU / 6) * 7, Math.cos(k * TAU / 6) * 7, -2, { sz: 0.6 })), p(ball(4.4, 10), 0xff5a8a, 0, 0, -3)], { metalness: 0.25, roughness: 0.16 });
export const noteModel = tint => smooth(`note${tint}`, () => { const c = [0xffc7da, 0xc7b0ff, 0xffe08a][tint % 3]; return [p(ball(0.62, 12), c, -0.3, -0.55, 0, { sx: 1.2, rz: 0.4 }), p(cyl(0.12, 0.12, 1.6, 6), c, 0.3, 0.2, 0), p(profile([[0, 0], [0.7, -0.35], [0.75, -0.9], [0.5, -0.5], [0, -0.35]], 0.2, 0.04), c, 0.32, 1, 0)]; }, { emissive: 0x5a3040 });
