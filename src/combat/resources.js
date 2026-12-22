/** What bombs, missiles and napalm are made of: shared meshes, sizes. Their look: effects/ordnance.js. */
import { keepDraws, offSeed } from '../core/offSeed.js';
import { bombGeo, canisterGeo, missileGeo, motorFlame, ordnanceMaterial } from '../effects/ordnance.js';

export const bombRadius = 1.5;
/** A bomb, nose along +Z. */
export const createBombMesh = () => new THREE.Mesh(bombGeo, ordnanceMaterial);
/** A napalm tank, nose along +Z (an ace's drop falls whole; the player's splits: effects/ordnanceFx.js napalmRelease). */
export const createCanisterMesh = () => new THREE.Mesh(canisterGeo, ordnanceMaterial);
/** A missile, nose along +Y, with its motor (userData.flame) not yet burning. Everything in it is shared: nothing to dispose. */
export const createMissileMesh = () => offSeed(() => {
    const g = new THREE.Group(), flame = motorFlame();
    flame.position.y = -2.8; flame.visible = false;
    g.add(new THREE.Mesh(missileGeo(), ordnanceMaterial), flame);
    g.userData.flame = flame;
    return g;
});
/** The radius one gob of burning gel covers. */
export const napalmPatchRadius = 15;
missileGeo(); // made now, not at the first launch
// The 16 geometries and materials that were here, and the explosion spheres, trail puffs and flashes that effects/particles.js
// replaced (21), took a uuid each from the seeded stream at load. The draws stay, so every ?seed= still gives the map it always gave.
keepDraws(16 + 21);
