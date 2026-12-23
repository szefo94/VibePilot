/**
 * What the toy craft of the space maps share (cardboard.js, firefly.js, shuttle.js; what a craft is: player/craft.js).
 *
 *   pieces(build, skin)       build() → { name: { parts, at? } } baked into one mesh each, hung on its hinge `at`; all in `skin`
 *   rack(places, fly, skin)   { stores, missile }: three pairs of little rockets, looks fly[i] (nose +Y, 5.6 long), at places[i]
 *   band(z, d, s, …)          a strip round a body where its cross-section is `s`
 *   to(v, want, rate, dt)     a value on its way, the same at any frame rate
 */
import { createMissileMesh } from '../../combat/resources.js';
import { LAUNCH_SCALE } from '../../combat/weapons.js';
import { ringZ, skin } from '../../core/loft.js';
import { offSeed } from '../../core/offSeed.js';
import { look, newLookMaterial } from '../../core/skins.js';
import { markShared } from '../../core/utils.js';

export const skinOf = opts => offSeed(() => newLookMaterial(opts));
export const to = (v, want, rate, dt) => v + (want - v) * (1 - Math.pow(1 - rate, dt));

export const pieces = (build, material, group) => offSeed(() => Object.fromEntries(Object.entries(build()).map(([name, { parts, at = [0, 0, 0] }]) => {
    const m = new THREE.Mesh(look(parts), material);
    m.position.set(...at); m.castShadow = true; m.name = name;
    group.add(m);
    return [name, m];
})));

export function rack(places, fly, material, group) {
    return offSeed(() => {
        const geos = fly.map(parts => markShared(look(parts)));
        const stores = places.map((at, i) => ({ at, meshes: [-1, 1].map(s => {
            const m = new THREE.Mesh(geos[i], material);
            m.position.set(s * at[0], at[1], at[2]); m.rotation.x = Math.PI / 2; m.scale.setScalar(LAUNCH_SCALE); m.castShadow = true;
            group.add(m);
            return m;
        }) }));
        const own = markShared(newLookMaterial()); // it does not blink with the craft
        return { stores, missile: i => { const m = createMissileMesh(); Object.assign(m.children[0], { geometry: geos[i], material: own }); return m; } };
    });
}

export const band = (z, d, s, grow = 0.015, seg = 40) => skin([z, z - d].map(at => ringZ(at, { ...s, w: s.w + grow, top: s.top + grow, bottom: s.bottom - grow }, seg)));
