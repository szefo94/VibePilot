/**
 * What moves or blows up in the desert: a stack of fuel, the beam of a searchlight, and the Fennec with his ears.
 *
 *   dump()       five barrels and a rope, origin on the ground
 *   beam()       a cone of light one unit long along −y from its tip, one unit wide at the end; scale it
 *   fennec()     { …tankModel, eyes: [mesh, mesh], tail } at twice the size of a tank; ear(side), engine(): his parts that are shot off
 *   FENNEC       { scale, ears: where they sit on the turret, engine: where it sits on the hull }
 */
import { bake, kitMaterial } from '../../core/meshkit.js';
import { tankModel } from '../../player/vehicles/tankModel.js';
import { cushion } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { smooth as kit } from './spaceKit.js';

const smooth = kit('desert'), TAU = Math.PI * 2, RED = 0xc23c2c, DARK = 0x2c2a2c, FUR = 0xe2b878, PINK = 0xe89a8a, CREAM = 0xf6e6c8;
export const FENNEC = Object.freeze({ scale: 2.05, ears: [[10.5, 8.5, -4], [-10.5, 8.5, -4]], engine: [0, 13, -24.5], girth: 44 });

export const dump = () => smooth('dump', () => [
    ...[[-14, 0], [14, 2], [0, 22], [2, -20]].flatMap(([x, z], i) => [p(cyl(11.5, 11.5, 30, 20), i % 2 ? RED : 0xa83224, x, 15, z), ...[7, 23].map(y => p(new THREE.TorusGeometry(11.6, 1, 6, 22), DARK, x, y, z, { rx: Math.PI / 2 })), p(cyl(2.6, 2.6, 1.6, 10), 0xe0b356, x + 5, 30.6, z)]),
    p(cyl(11.5, 11.5, 30, 20), RED, 0, 41, 2, { rz: Math.PI / 2 }), ...[-8, 8].map(x => p(new THREE.TorusGeometry(11.6, 1, 6, 22), DARK, x, 41, 2, { ry: Math.PI / 2 })), p(cushion(13, 13, 1, 0.4), 0xffd23a, -14, 17, 11.8, { rz: Math.PI / 4 }), p(cushion(3, 7, 1.4, 0.4), DARK, -14, 18, 12.2),
], { roughness: 0.4, metalness: 0.25 });

export function beam(color = 0xffe6a8) {
    const g = new THREE.ConeGeometry(1, 1, 36, 1, true).translate(0, -0.5, 0), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.055, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.userData.noHit = true; return m;
}
export const searchlight = () => smooth('searchlight', () => [p(cyl(9, 12, 16, 22), 0x4a4038, 0, 0, 0), p(cyl(12.6, 12.6, 3, 22), 0xe0b356, 0, -8, 0)], { metalness: 0.4 });

/** A big ear, standing on its foot: fur outside, pink inside, a mesh dish of brass at its base: he hears with it. */
export const ear = side => smooth(`ear${side}`, () => {
    const leaf = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w * 0.55, 0); s.bezierCurveTo(-w * 1.25, h * 0.42, -w * 0.5, h * 0.86, 0, h); s.bezierCurveTo(w * 0.5, h * 0.86, w * 1.25, h * 0.42, w * 0.55, 0); return s; }, slab = (w, h, d) => new THREE.ExtrudeGeometry(leaf(w, h), { depth: d, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 2, curveSegments: 14 }), t = { rz: -side * 0.36, rx: -0.12 };
    return [p(slab(8.4, 29, 2), FUR, 0, 0, -1.6, t), p(slab(5.6, 23, 1), PINK, 0, 1.6, 0.9, t), p(slab(1.6, 15, 0.8), CREAM, 0, 2.4, 2.2, t), p(cyl(4.4, 5, 3.4, 16), 0xb08a3a, 0, 0, 0)];
}, { roughness: 0.75, metalness: 0 });
/** His engine behind a grille, glowing. */
export const engine = () => smooth('engine', () => [p(cushion(24, 15, 8, 2), 0x3a3230, 0, 0, 0), ...Array.from({ length: 5 }, (_, i) => p(cushion(20, 1.5, 3, 0.5), 0xff7a2a, 0, -5 + i * 2.6, -3.6)), ...[-1, 1].map(s => p(cyl(2.4, 2.4, 13, 14), 0x8f989f, s * 14, 3, -1, { rx: 0.5 }))], { emissive: 0x541804, metalness: 0.3 });

export function fennec() {
    const m = tankModel({ id: 'fennec', hull: 0xd6a868, trim: 0xb9c4cf, dark: 0x6a4a2c, plate: true }), { turret, root } = m; root.scale.setScalar(FENNEC.scale); m.key.visible = false;
    // A face on the turret: cheeks, a snout round the gun, a black nose, whiskers
    turret.add(smooth('fennec.face', () => [p(cushion(17, 9, 9, 4), FUR, 0, 5.2, 8.6), p(cushion(9.6, 6.4, 11, 3), CREAM, 0, 3.4, 13.4), p(ball(2.3, 12), DARK, 0, 6.6, 18.6), ...[-1, 1].flatMap(s => [p(ball(3.1, 14), DARK, s * 5.4, 7.6, 12), ...[0, 1, 2].map(k => p(cyl(0.18, 0.18, 9, 4), DARK, s * 8.6, 2.6 + k * 1.2, 15.4, { rz: Math.PI / 2 + s * (k - 1) * 0.2 }))])], { roughness: 0.8, metalness: 0 }));
    m.eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd24a, fog: false })); e.position.set(s * 5.6, 7.9, 14); e.userData.noHit = true; turret.add(e); return e; });
    const tail = m.tail = new THREE.Group(); tail.add(smooth('fennec.tail', () => Array.from({ length: 7 }, (_, i) => p(ball(3 + 2.4 * Math.sin((i + 1) / 7 * 2.7), 12), i > 4 ? DARK : FUR, 0, i * 4.6, -i * 2.2 - 0.3 * i * i, { sy: 1.25 })), { roughness: 0.9, metalness: 0 })); tail.position.set(0, 18, -17); tail.traverse(o => { o.userData.noHit = true; }); root.add(tail);
    return m;
}
/** The switch of the fan: a box in the sand with a red button as large as a tank. */
export function knob() {
    const base = new THREE.Mesh(bake([p(cushion(70, 12, 70, 4), 0x3f7f86, 0, 4, 0), p(cyl(27, 29, 5, 32), 0xe0b356, 0, 11, 0)]), kitMaterial({ flatShading: false, roughness: 0.4 })), button = smooth('knob', () => [p(cyl(23, 23, 9, 32), 0xd8322a), p(new THREE.TorusGeometry(11, 1.3, 8, 26, TAU * 0.8), 0xffffff, 0, 4.9, 0, { rx: Math.PI / 2 })], { roughness: 0.35, emissive: 0x3a0806 }), root = new THREE.Group();
    button.position.y = 15; root.add(base, button); root.traverse(o => { o.userData.noHit = true; }); return { root, button };
}
