/**
 * The light of the planetarium: one lamp, the Sun in the middle of the orrery, and the house lights along the wall. Neither is a light of three.js,
 * so nothing is compiled anew when they come on; every material of the hall that went through `lit` adds them up by itself.
 *
 *   lit(material, { key, pile })   the lamps fall on it → material. `pile`: a small repeating picture over the big one, as of a carpet's yarn
 *   shine(k)                       how bright the Sun burns, 0 … 1
 *   house(k)                       the k-th third of the house lights comes on; stepLight(s) lets it swell
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { HALL, SUN } from './planetariumMap.js';

let uniforms = null; const want = [0, 0, 0];
const lights = () => (uniforms ??= {
    uSun: { value: 0 }, uSunAt: { value: new THREE.Vector3(0, groundLevel + SUN.y, 0) }, uHouse: { value: new THREE.Vector3() },
    uThird: { value: HALL.switches.map(([a]) => new THREE.Vector2(Math.sin(a), Math.cos(a))) },
});
const LAMPS = /* glsl */`
    uniform float uSun; uniform vec3 uSunAt; uniform vec3 uHouse; uniform vec2 uThird[3];
    vec3 lampsOn(vec3 away, vec3 facing) {
        vec3 to = (viewMatrix * vec4(uSunAt, 1.0)).xyz + away; float d = length(to);
        vec3 sum = vec3(1.5, 1.02, 0.56) * (uSun * (0.16 + 0.84 * max(0.0, dot(facing, to) / max(d, 1.0))) / (0.85 + d * d / 250000.0) * 0.8); sum = min(sum, vec3(0.86, 0.66, 0.42));
        vec3 at = cameraPosition - away * mat3(viewMatrix); vec2 flat2 = at.xz / max(1.0, length(at.xz)); float far = smoothstep(60.0, 420.0, length(at.xz));
        for (int i = 0; i < 3; i++) { float k = mix(0.33, smoothstep(0.1, 0.75, dot(flat2, uThird[i])), far); sum += vec3(0.62, 0.5, 0.36) * (uHouse[i] * k); }
        return sum;
    }`;
export function lit(material, { key = '', pile = null } = {}) {
    const before = material.onBeforeCompile, was = material.customProgramCacheKey.call(material);
    material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer); Object.assign(shader.uniforms, lights(), pile ? { uPile: { value: pile } } : {});
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${LAMPS}${pile ? 'uniform sampler2D uPile;' : ''}`)
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * lampsOn(vViewPosition, normal);');
        if (pile) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(uPile, vMapUv * 46.0).rgb * 1.16;');
    };
    material.customProgramCacheKey = () => `hall-lit:${!!pile}:${key}:${was}`;
    return material;
}
export const shine = k => { lights().uSun.value = k; };
export const house = k => { want[k] = 1; };
export function stepLight(s) { const v = lights().uHouse.value; ['x', 'y', 'z'].forEach((q, i) => { v[q] = Math.min(want[i], v[q] + s * 1.6); }); }
/** A new visit begins in the dark. */
export function dark() { want.fill(0); const o = lights(); o.uHouse.value.set(0, 0, 0); o.uSun.value = 0; }
