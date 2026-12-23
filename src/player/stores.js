/**
 * The missiles under the player's own plane go when they are fired and are back after the reload.
 *
 * They are part of the body's geometry, the last of its triangles (entities/fighterModel.js), and that geometry is shared
 * with every plane in the same paint. So the own body draws less of it only while it is being drawn itself.
 */
import { pairsLeft } from '../combat/weapons.js';
import { onHook } from '../game/hooks.js';
import { craft } from './craft.js';
import { corePlaneComponents } from './plane.js';

const body = corePlaneComponents[0];
const some = g => { if (g.userData.stores) g.setDrawRange(0, g.userData.stores[pairsLeft()]); };
const all = g => g.setDrawRange(0, Infinity);
body.onBeforeRender = (renderer, scene, camera, geometry) => some(geometry);
body.onAfterRender = (renderer, scene, camera, geometry) => all(geometry);
body.onBeforeShadow = (renderer, object, camera, shadowCamera, geometry) => some(geometry);
body.onAfterShadow = (renderer, object, camera, shadowCamera, geometry) => all(geometry);
/** Another craft's missiles are meshes of their own (player/craft.js `stores`, the first to be fired first). */
onHook('frame', () => {
    const pairs = craft.now?.stores;
    if (pairs) pairs.forEach(({ meshes }, i) => { for (const m of meshes) m.visible = i >= pairs.length - pairsLeft(); });
});
