/**
 * What copper, nickel and enamel in the kitchen reflect: the kitchen itself, drawn once from its middle when it is built.
 *
 *   shiny(material, k)            the material reflects the room by k, from now on or as soon as there is a picture → material
 *   capture(group, sky, dazzle)   take the picture: `group` is the room as built, `sky` its light (map.sky), `dazzle` materials that are to
 *                                 shine brighter than white in it (the window, the lamps). Again by itself after a lost context
 * One small blurred picture, about 1 MB; none on the graphics level "low". Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { renderer } from '../../core/scene.js';

const dressed = new Set();
let env = null, again = null;

export function shiny(material, k = 1) {
    if (!quality().detail) return material;
    material.envMapIntensity = k; material.envMap = env?.texture ?? null; dressed.add(material);
    return material;
}

export function capture(group, sky, dazzle = []) {
    if (!quality().detail) return;
    if (!again) { again = () => capture(group, sky, dazzle); renderer.domElement.addEventListener('webglcontextrestored', () => again()); }
    const home = group.parent, set = new THREE.Scene(), { ambient, hemi, sun, sunDir } = sky.light, day = new THREE.DirectionalLight(...sun);
    day.position.set(...sunDir).multiplyScalar(100); set.background = new THREE.Color(sky.background);
    set.add(new THREE.AmbientLight(0xffffff, ambient), new THREE.HemisphereLight(...hemi), day, group);
    // Eight bits a colour: a stray NaN would spread over the whole blurred picture
    const target = new THREE.WebGLCubeRenderTarget(64), eye = new THREE.CubeCamera(4, 3000, target), was = dazzle.map(m => m.color.clone());
    eye.position.set(0, groundLevel + 380, 120); set.add(eye);
    for (const m of dazzle) m.color.setScalar(3);
    eye.update(renderer, set);
    dazzle.forEach((m, i) => m.color.copy(was[i]));
    const blur = new THREE.PMREMGenerator(renderer), old = env; env = blur.fromCubemap(target.texture);
    blur.dispose(); target.dispose(); old?.dispose();
    for (const m of dressed) { m.envMap = env.texture; m.needsUpdate = true; }
    if (home) home.add(group); else set.remove(group);
}
