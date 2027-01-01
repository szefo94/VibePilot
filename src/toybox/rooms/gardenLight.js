/**
 * The light of the night garden. The moon is the scene's sun; every candle, the tent, the fire and the lit windows are only sums in the shaders of what
 * they fall on: no real light is added, so the shaders' light count never changes, and a hundred of them would cost no more draw calls.
 *
 *   LAMPS                      what shines all night: { at: [x, y, z], r, color, k, flicker }, y from the grass
 *   lit(material, key)         a Lambert, Standard or look material (core/skins.js) that these fall on, corner by corner → material
 *   litOnce(mesh)              … for what never moves: the light is worked out here and kept with the corners (or with each instance), and only what
 *                              shine() adds is left to the shader. Its material must be one of lit(material, key, true)
 *   litGround(shader)          the same for the ground, pixel by pixel: `lamplit` (0…1, from gardenPaint.js ground) is what never changes; `vAt` its place
 *   shine(at, color, k, r)     something that shines for this step only: a beam, a bottle that rings. SPOTS at a time, `at` in the world
 *   stepLight(s)               flames flicker, and what called shine() since the last step is lit
 *   night                      { value }: seconds, for whatever sways or twinkles by itself
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { GARDEN, TENT } from './gardenMap.js';

const F = groundLevel, FLAME = 0xff9a48, SPOTS = 4, TOP = 5; // (TOP: the brightest that is kept)
export const LANTERNS = [[-250, 390], [560, 80], [-420, -60]];
export const LAMPS = [
    ...LANTERNS.map(([x, z]) => ({ at: [x, 40, z], r: 270, color: FLAME, k: 2.1, flicker: 0.12 })),
    { at: [TENT.x, 70, TENT.z], r: 300, color: 0xff9440, k: 1.5, flicker: 0.05 }, { at: [TENT.x, 50, TENT.z + TENT.len / 2 + 30], r: 260, color: 0xff9440, k: 1.5, flicker: 0.05 }, { at: [TENT.x, 50, TENT.z - TENT.len / 2 - 30], r: 260, color: 0xff9440, k: 1.5, flicker: 0.05 },
    { at: [-300, 46, 530], r: 330, color: 0xff6a24, k: 2.2, flicker: 0.3 },
    { at: [330, 170, 1120], r: 760, color: 0xffb868, k: 1.6, flicker: 0 }, { at: [-60, 170, 1120], r: 520, color: 0xffb868, k: 0.9, flicker: 0 },
    { at: [-450, 270, -410], r: 260, color: 0xffb660, k: 1, flicker: 0 }, { at: [450, 230, -400], r: 260, color: 0xffb660, k: 1, flicker: 0 }, { at: [600, 180, -350], r: 240, color: 0xffb660, k: 1, flicker: 0 },
    { at: [GARDEN.blanket[0] - 150, 90, 180], r: 230, color: 0xffc078, k: 0.5, flicker: 0 },
];
export const night = { value: 0 };
const N = LAMPS.length + SPOTS;
let uniforms = null, asked = [];
const lights = () => (uniforms ??= {
    uLampAt: { value: [...LAMPS.map(({ at: [x, y, z], r }) => new THREE.Vector4(x, F + y, z, r)), ...Array.from({ length: SPOTS }, () => new THREE.Vector4(0, 0, 0, 1))] },
    uLampColor: { value: [...LAMPS.map(o => new THREE.Color(o.color).multiplyScalar(o.k)), ...Array.from({ length: SPOTS }, () => new THREE.Color(0))] },
});
const SUM = /* glsl */`
    uniform vec4 uLampAt[${N}]; uniform vec3 uLampColor[${N}];
    vec3 lampsAt(vec3 at, vec3 n, float wrap, int from) {
        vec3 sum = vec3(0.0);
        for (int i = from; i < ${N}; i++) { vec3 to = uLampAt[i].xyz - at; float d = length(to), k = max(0.0, 1.0 - d / uLampAt[i].w); sum += uLampColor[i] * (k * k * max(0.0, (dot(n, to) / max(d, 1.0) + wrap) / (1.0 + wrap))); }
        return sum;
    }`;
export function lit(material, key = '', kept = false) {
    const before = material.onBeforeCompile, was = material.customProgramCacheKey.call(material);
    material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer); Object.assign(shader.uniforms, lights());
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vLamps;${kept ? '\nattribute vec3 lamps;' : ''}${SUM}`).replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
            { vec4 spot = vec4(transformed, 1.0); vec3 facing = objectNormal;
            #ifdef USE_INSTANCING
                spot = instanceMatrix * spot; facing = mat3(instanceMatrix) * facing;
            #endif
            vLamps = lampsAt((modelMatrix * spot).xyz, normalize(mat3(modelMatrix) * facing), 0.35, ${kept ? LAMPS.length : 0})${kept ? ` + lamps * ${TOP.toFixed(1)}` : ''}; }`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamps;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vLamps;');
    };
    material.customProgramCacheKey = () => `garden-lit:${kept}:${key}:${was}`;
    return material;
}
export function litOnce(mesh) {
    const { position: p, normal: q } = mesh.geometry.attributes, many = mesh.isInstancedMesh, n = many ? mesh.count : p.count, out = new Uint8Array(n * 4), sources = LAMPS.map(o => ({ ...o, c: new THREE.Color(o.color).multiplyScalar(o.k / TOP) })), at = new THREE.Vector3(), up = new THREE.Vector3(), m = new THREE.Matrix4();
    mesh.updateMatrix(); for (let i = 0; i < n; i++) {
        if (many) { mesh.getMatrixAt(i, m); at.setFromMatrixPosition(m); up.set(0, 1, 0); } else { at.fromBufferAttribute(p, i).applyMatrix4(mesh.matrix); up.fromBufferAttribute(q, i); } // (what is kept is never turned)
        let r = 0, g = 0, b = 0; for (const { at: [x, y, z], r: reach, c } of sources) { const dx = x - at.x, dy = F + y - at.y, dz = z - at.z, d = Math.hypot(dx, dy, dz); if (d >= reach) continue; const k = (1 - d / reach) ** 2 * Math.max(0, ((up.x * dx + up.y * dy + up.z * dz) / Math.max(d, 1) + 0.35) / 1.35); r += c.r * k; g += c.g * k; b += c.b * k; }
        out[i * 4] = Math.min(255, r * 255); out[i * 4 + 1] = Math.min(255, g * 255); out[i * 4 + 2] = Math.min(255, b * 255);
    }
    mesh.geometry.setAttribute('lamps', many ? new THREE.InstancedBufferAttribute(out, 4, true) : new THREE.BufferAttribute(out, 4, true)); return mesh;
}
export function litGround(shader) {
    Object.assign(shader.uniforms, lights());
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${SUM}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (lampsAt(vAt + vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0), 0.35, ${LAMPS.length}) + vec3(5.0, 1.9, 0.4) * lamplit * (0.7 + 0.3 * uLampColor[6].r / 2.2));`);
}
export function shine(at, color, k, r) { if (asked.length < SPOTS) asked.push([at.x, at.y, at.z, r, color, k]); }
export function stepLight(s) {
    night.value += s; if (!uniforms) return;
    const t = night.value, { uLampAt: { value: at }, uLampColor: { value: color } } = uniforms;
    LAMPS.forEach((o, i) => { if (o.flicker) color[i].set(o.color).multiplyScalar(o.k * (1 + o.flicker * (Math.sin(t * 11 + i * 2.1) * 0.5 + Math.sin(t * 17.3 + i) * 0.3 + Math.sin(t * 5.1 + i * 4) * 0.4))); });
    for (let i = 0; i < SPOTS; i++) { const o = asked[i], j = LAMPS.length + i; if (o) { at[j].set(o[0], o[1], o[2], o[3]); if (Array.isArray(o[4])) color[j].setRGB(...o[4]); else color[j].set(o[4]); color[j].multiplyScalar(o[5]); } else color[j].setScalar(0); }
    asked = [];
}
