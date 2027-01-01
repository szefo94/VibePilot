/**
 * Whitebell under siege, as it is drawn: the land (whitebellLand.js), what stands on the plain (whitebellField.js) and the white city (whitebellCity.js).
 * What moves is in whitebellModels.js; the solids and the measures all of them follow are in whitebellMap.js.
 *
 *   buildWhitebell   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 * Shapes and textures follow the graphics level (whitebellKit.js). Nothing three.js is built when this module loads.
 */
import { contactShadows, glows } from '../../world/roomKit.js';
import { buildCity } from './whitebellCity.js';
import { buildField } from './whitebellField.js';
import { buildLand } from './whitebellLand.js';
import { GATE } from './whitebellMap.js';

export const buildWhitebell = arena => {
    const group = new THREE.Group(); group.name = 'toybox:whitebell';
    buildLand(group); buildCity(group, buildField(group));
    group.add(contactShadows(arena.solids.filter(s => /^(ruin|mill|arch\.-?1|gate\.-?1|bastion.[01])/.test(s.id))));
    group.add(glows([{ at: [0, 3, GATE.z + 40], w: 200, h: 130, color: 0xffa050, k: 0.2, rx: -Math.PI / 2 }, ...[-480, -170, 140, 450].map(x => ({ at: [x, 3, 640], w: 260, h: 170, color: 0xff7a30, k: 0.3, rx: -Math.PI / 2 }))]));
    return { group, blades: null };
};
