/**
 * The attic's light, painted by the materials themselves instead of three.js lights: three lamps, the plane's torch, the
 * mirror ball's wandering spots, lightning and the morning sun through the skylight. A lamp going on or off changes a number
 * in a uniform, never the count of lights, so nothing is recompiled and nothing casts a costly shadow.
 *
 *   LIGHT            the shared uniforms' values: lamps[i].w (0 … 1 brightness), torch, spots, flash, dawn, glow
 *   lit(material)    lets a MeshStandardMaterial or MeshLambertMaterial be lit by them → the material; with userData.glint it shines too
 *   dress(object)    lit() for every such material under it → the object
 *   spotAt(p)        is the world point p in a spot of the mirror ball? The same sum as the shader's, a little wider
 *   sunny(k)         turns the scene's own lights from night (0) to morning (1)
 */
import { groundLevel } from '../../config.js';
import { ambientLight, hemiLight, sunLight } from '../../core/scene.js';
import { ATTIC, ATTIC_MAP } from './atticMap.js';

const F = groundLevel, CELLS = 8, ROW = 0.5, TAU = Math.PI * 2;
let uniforms = null;
const make = () => ({
    uLamp: { value: ATTIC.lamps.map(({ at: [x, y, z] }) => new THREE.Vector4(x, F + y, z, 0)) },
    uTorch: { value: new THREE.Vector4(0, 0, 0, 0) }, uTorchDir: { value: new THREE.Vector3(0, 0, 1) },
    uBall: { value: new THREE.Vector4(ATTIC.ball[0], F + ATTIC.ball[1], ATTIC.ball[2], 0) }, uTurn: { value: 0 },
    uSky: { value: new THREE.Vector3(ATTIC.skylight[0], F + ATTIC.skylight[1], ATTIC.skylight[2]) }, uFlash: { value: 0 }, uDawn: { value: 0 }, uGlow: { value: 0 },
});
export const LIGHT = {
    get all() { return (uniforms ??= make()); },
    lamp(i, k) { LIGHT.all.uLamp.value[i].w = k; }, torch(p, dir, k) { LIGHT.all.uTorch.value.set(p.x, p.y, p.z, k); LIGHT.all.uTorchDir.value.copy(dir); },
    spots(k, turn) { LIGHT.all.uBall.value.w = k; LIGHT.all.uTurn.value = turn; },
    set flash(k) { LIGHT.all.uFlash.value = k; }, set dawn(k) { LIGHT.all.uDawn.value = k; }, set glow(k) { LIGHT.all.uGlow.value = k; },
};

const HEAD = /* glsl */`
    uniform vec4 uLamp[3], uTorch, uBall; uniform vec3 uTorchDir, uSky; uniform float uTurn, uFlash, uDawn, uGlow; varying vec3 vLit;
    vec3 atticLight(vec3 n) {
        vec3 sum = vec3(0.0), d; float r;
        for (int i = 0; i < 3; i++) {
            if (uLamp[i].w <= 0.0) continue;
            d = uLamp[i].xyz - vLit; r = length(d);
            sum += (i == 2 ? vec3(1.0, 0.62, 0.34) : i == 1 ? vec3(1.0, 0.74, 0.42) : vec3(1.0, 0.86, 0.60)) * uLamp[i].w * (0.55 + 0.45 * dot(n, d / r)) * 3.0 / (1.0 + r * r * 0.00004);
        }
        d = vLit - uTorch.xyz; r = length(d); d /= max(r, 1.0);
        sum += vec3(0.80, 0.90, 1.0) * uTorch.w * 2.6 * smoothstep(0.74, 0.98, dot(d, uTorchDir)) * (0.45 + 0.55 * max(dot(n, -d), 0.0)) / (1.0 + r * r * 0.000012);
        if (uBall.w > 0.0) {
            d = normalize(vLit - uBall.xyz); float lat = asin(clamp(d.y, -1.0, 1.0)), row = floor(lat / ${ROW} + 0.5), lon = (atan(d.z, d.x) + uTurn) * ${(CELLS / TAU).toFixed(6)} + row * 0.37;
            vec2 q = vec2((fract(lon) - 0.5) * ${(TAU / CELLS).toFixed(6)} * cos(lat), lat - row * ${ROW}); float h = mod(floor(lon) + row * 3.0, 3.0);
            sum += (h < 0.5 ? vec3(1.0, 0.45, 0.75) : h < 1.5 ? vec3(0.45, 0.85, 1.0) : vec3(1.0, 0.88, 0.5)) * uBall.w * smoothstep(0.16, 0.10, length(q)) * 2.4;
            sum += vec3(0.5, 0.35, 0.6) * uBall.w * 0.16;
        }
        // Through the skylight: where the ray to the sun leaves by the window there is a patch of light with its bars in it
        if (uFlash + uDawn > 0.0) {
            const vec3 sn = vec3(0.0, 0.70711, 0.70711), up = vec3(0.0, 0.70711, -0.70711); vec3 to = normalize(vec3(0.22, 0.78, 0.58));
            vec3 at = vLit + to * dot(uSky - vLit, sn) / dot(to, sn) - uSky; vec2 q = abs(vec2(at.x, dot(at, up)));
            float win = smoothstep(104.0, 92.0, q.x) * smoothstep(112.0, 100.0, q.y) * smoothstep(3.0, 7.0, q.x) * (0.3 + 0.7 * max(dot(n, to), 0.0));
            sum += vec3(0.62, 0.74, 1.0) * uFlash * (win * 2.0 + 0.5 + 0.35 * n.y) + vec3(1.0, 0.80, 0.50) * uDawn * (win * 2.4 + 0.12);
        }
        return sum + vec3(1.0, 0.62, 0.36) * uGlow * (0.10 + 0.22 * smoothstep(-20.0, 430.0, vLit.y + 50.0));
    }
    #ifdef GLINT
    // What brass, paint and china throw back of the lamps, the torch and the window
    vec3 atticGlint(vec3 n) {
        vec3 sum = vec3(0.0), eye = normalize(cameraPosition - vLit), d; float r;
        for (int i = 0; i < 3; i++) { if (uLamp[i].w <= 0.0) continue; d = uLamp[i].xyz - vLit; r = length(d); sum += vec3(1.0, 0.82, 0.56) * uLamp[i].w * pow(max(dot(n, normalize(d / r + eye)), 0.0), 60.0) * 1.7 / (1.0 + r * r * 0.00001); }
        d = uTorch.xyz - vLit; r = length(d); d /= max(r, 1.0);
        sum += vec3(0.85, 0.93, 1.0) * uTorch.w * smoothstep(0.74, 0.98, dot(-d, uTorchDir)) * pow(max(dot(n, normalize(d + eye)), 0.0), 50.0) * 1.4 / (1.0 + r * r * 0.000008);
        return sum + vec3(0.7, 0.8, 1.0) * (uFlash + uDawn) * pow(max(dot(n, normalize(normalize(uSky - vLit) + eye)), 0.0), 40.0) * 0.9;
    }
    #endif`;
export function lit(material) {
    if (material.userData.attic) return material;
    material.userData.attic = true;
    if (material.userData.glint) (material.defines ??= {}).GLINT = '';
    material.onBeforeCompile = s => {
        Object.assign(s.uniforms, LIGHT.all);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit;').replace('#include <project_vertex>', '#include <project_vertex>\nvLit = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * atticLight(inverseTransformDirection(normal, viewMatrix));\n#ifdef GLINT\noutgoingLight += (0.35 + diffuseColor.rgb) * atticGlint(inverseTransformDirection(normal, viewMatrix));\n#endif\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => 'attic';
    return material;
}
export function dress(object) { object.traverse(o => { if (o.isMesh && (o.material.isMeshStandardMaterial || o.material.isMeshLambertMaterial)) lit(o.material); }); return object; }

export function spotAt(p) {
    const { uBall: { value: b }, uTurn: { value: turn } } = LIGHT.all, x = p.x - b.x, y = p.y - b.y, z = p.z - b.z, lat = Math.asin(y / (Math.hypot(x, y, z) || 1)), row = Math.floor(lat / ROW + 0.5);
    const lon = (Math.atan2(z, x) + turn) * CELLS / TAU + row * 0.37;
    return b.w > 0.3 && Math.hypot((lon - Math.floor(lon) - 0.5) * TAU / CELLS * Math.cos(lat), lat - row * ROW) < 0.2;
}

const NIGHT = ATTIC_MAP.sky.light, DAY = { sky: 0xffe6c0, ground: 0x8a6a4a, sun: 0xffcf8f };
let _c = null;
export function sunny(k) {
    _c ??= new THREE.Color();
    const mix = (light, a, b) => light.color.set(a).lerp(_c.set(b), k);
    ambientLight.intensity = NIGHT.ambient + 0.12 * k; hemiLight.intensity = NIGHT.hemi[2] + 0.5 * k; sunLight.intensity = NIGHT.sun[1] + 0.5 * k;
    mix(hemiLight, NIGHT.hemi[0], DAY.sky); mix(sunLight, NIGHT.sun[0], DAY.sun); hemiLight.groundColor.set(NIGHT.hemi[1]).lerp(_c.set(DAY.ground), k);
}
