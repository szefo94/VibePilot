/** What a duel is drawn with (duel.js, feats.js): shapes that glow, of radius or length 1, shared by all of them. */
import { scene } from '../core/scene.js';

let shapes = null;
/** One of each shape, made with the first duel: a material draws from the seeded map stream (core/offSeed.js). */
export const shapeOf = kind => (shapes ??= {
    rod: new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), // from its origin along +z
    ball: new THREE.IcosahedronGeometry(1, 3), disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), hoop: new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2),
})[kind];
export function glowing(geometry, color, opacity) {
    const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.userData.noHit = true; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m;
}
