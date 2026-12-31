/**
 * What the bathroom's glaze, chrome and brass reflect: the room itself, drawn once from its middle when it is built.
 *
 *   capture(group, sky, dazzle, hide)   take the pictures: `group` is the room as built, `sky` its light (map.sky), `dazzle` materials that shine
 *                         brighter than white (the window), `hide` what must not be in the mirror's picture (the mirror). Again after a lost context
 *                         another room (workshopLook.js) gives { from, sharp: false }: the middle of it, and no picture for a mirror
 *   shiny(material, k)    the material reflects the room by k from now on (or as soon as there is a picture) → material
 *   roomCube()            the sharper picture, taken before the mirror, for the mirror and the water; null on the level "low", which has neither
 *   ROOM_GLSL             vec3 roomAt(vec3 from, vec3 dir): what is seen of the room from a point in it, for shaders with the uniforms of roomUniforms()
 * Two small pictures, about 3 MB together. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { renderer } from '../../core/scene.js';

const F = groundLevel, EYE = [545, 430, -150], dressed = [];
let env = null, cube = null, again = null;

export function shiny(material, k = 1) {
    if (!quality().detail) return material;
    material.envMapIntensity = k; material.envMap = env?.texture ?? null; dressed.push(material);
    return material;
}
export const roomCube = () => cube?.texture ?? null;

export function capture(group, sky, dazzle = [], hide = [], { from = [0, 330, -60], sharp = true } = {}) {
    if (!quality().detail) return;
    if (!again) { again = () => capture(group, sky, dazzle, hide, { from, sharp }); renderer.domElement.addEventListener('webglcontextrestored', () => again()); }
    const home = group.parent, set = new THREE.Scene(), { ambient, hemi, sun, sunDir } = sky.light, day = new THREE.DirectionalLight(...sun);
    day.position.set(...sunDir).multiplyScalar(100); set.background = new THREE.Color(sky.background);
    set.add(new THREE.AmbientLight(0xffffff, ambient), new THREE.HemisphereLight(...hemi), day, group);
    const look = (size, at, mips) => { // eight bits a colour: a stray NaN would spread over the whole blurred picture
        const target = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter });
        const eye = new THREE.CubeCamera(4, 3000, target); eye.position.set(at[0], F + at[1], at[2]); set.add(eye); eye.update(renderer, set); set.remove(eye);
        return target;
    };
    // The blurred one, for every shiny thing: the window in it is all white, so that it glints
    for (const m of dazzle) m.color.setScalar(3.2);
    const wide = look(64, from, false), blur = new THREE.PMREMGenerator(renderer);
    for (const m of dazzle) m.color.setScalar(1);
    env?.dispose(); env = blur.fromCubemap(wide.texture); blur.dispose(); wide.dispose();
    for (const m of dressed) { m.envMap = env.texture; m.needsUpdate = true; }
    if (!sharp) { if (home) home.add(group); else set.remove(group); return; }
    // The sharp one
    const shown = hide.map(o => o.visible); for (const o of hide) o.visible = false;
    const old = cube; cube = look(256, EYE, true); old?.dispose();
    hide.forEach((o, i) => { o.visible = shown[i]; if (o.material.uniforms?.uRoom) o.material.uniforms.uRoom.value = cube.texture; });
    if (home) home.add(group); else set.remove(group);
}

export const roomUniforms = () => ({ uRoom: { value: roomCube() } });
const v3 = ([x, y, z]) => `vec3(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`;
export const ROOM_GLSL = /* glsl */`
    uniform samplerCube uRoom;
    vec3 roomAt(vec3 from, vec3 dir) { // to the wall the line meets, then as the picture's eye saw that place
        vec3 far = (mix(${v3([-620, F, -620])}, ${v3([620, F + 760, 620])}, step(0.0, dir)) - from) / (dir + (step(0.0, dir) - 0.5) * 1e-4);
        return textureCube(uRoom, from + dir * min(min(far.x, far.y), far.z) - ${v3([EYE[0], F + EYE[1], EYE[2]])}).rgb;
    }`;
