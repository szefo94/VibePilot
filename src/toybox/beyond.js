/**
 * Windows into another dimension: a surface that does not carry its picture but is cut out over it. What is seen through it hangs in the
 * world, not on the model, so that when the model moves, the hole moves and the depth behind it stays (the wings of Diablo III do this).
 * Use it seldom: one place on a map, on a part of a model, each with colours of its own. It shows something, it never hides what can be hit.
 *
 *   SKY_GLSL               beyondStars(q, size, t) and beyondNoise(q): the pieces, for a shader of one's own (rooms/raidPortal.js)
 *   nightUnder(material)   the BACK of a sheet becomes a night sky, where its vertex colours are more blue than red: a hem of gold and the
 *                          patches stay cloth → { t, pale }, two uniforms: seconds, and 0 night … 1 the sky at dawn
 *   fewer()                is this the low graphics level? Then draw fewer layers
 * Written for WebGL 2 and for materials with vertex colours. Call nightUnder after anything else that patches the material.
 */
import { quality } from '../core/quality.js';

export const fewer = () => quality().name === 'low';

export const SKY_GLSL = /* glsl */`
    vec3 beyondHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float beyondNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); const vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(beyondHash(i).x, beyondHash(i + e.yxx).x, f.x), mix(beyondHash(i + e.xyx).x, beyondHash(i + e.yyx).x, f.x), f.y),
            mix(mix(beyondHash(i + e.xxy).x, beyondHash(i + e.yxy).x, f.x), mix(beyondHash(i + e.xyy).x, beyondHash(i + e.yyy).x, f.x), f.y), f.z);
    }
    // One star to a cell, never nearer its wall than its own size: no neighbour has to be asked. x: how bright, y: a number of its own
    vec2 beyondStars(vec3 q, float size, float t) {
        vec3 h = beyondHash(floor(q)); float d = length(fract(q) - mix(vec3(size), vec3(1.0 - size), h)), k = max(0.0, 1.0 - d / size);
        return vec2(k * k * (0.35 + 0.65 * h.z) * (0.75 + 0.25 * sin(t * (1.0 + 3.0 * h.x) + h.y * 40.0)), h.y);
    }`;

// `to`: the way one looks, in the world; `eye`: where from, in hundreds of units. The nearer a layer, the more it slides as the eye moves
const NIGHT = /* glsl */`
    vec3 beyondNight(vec3 to, vec3 eye, float t, float pale) {
        vec3 drift = vec3(0.021, 0.008, -0.013) * t;
        float cloud = beyondNoise(to * 3.1 + eye * 0.10 + drift * 2.0 + 20.0);
        #ifndef FEWER
        cloud = 0.62 * cloud + 0.38 * beyondNoise(to * 8.3 + eye * 0.24 + drift * 5.0 + cloud * 1.6 + 40.0);
        #endif
        float milk = smoothstep(0.42, 0.80, cloud);
        vec3 col = mix(vec3(0.012, 0.022, 0.085), vec3(0.06, 0.28, 0.42), milk) + vec3(0.50, 0.22, 0.58) * smoothstep(0.56, 0.88, cloud);
        vec2 far = beyondStars(to * 42.0 + eye * 0.25 + drift * 3.0 + 300.0, 0.19, t), close = beyondStars(to * 13.0 + eye * 0.7 + drift * 9.0 + 500.0, 0.14, t);
        col += vec3(0.72, 0.86, 1.0) * far.x * 2.4 + mix(vec3(1.0, 0.80, 0.45), vec3(0.80, 0.92, 1.0), step(0.4, close.y)) * close.x * 3.4;
        #ifndef FEWER
        col += vec3(0.60, 0.74, 1.0) * beyondStars(to * 58.0 + eye * 0.12 + 700.0, 0.2, t).x * 0.9;
        #endif
        return mix(col, vec3(0.95, 0.56, 0.30) * (0.28 + 0.75 * cloud) + col * 0.5, pale);
    }`;

export function nightUnder(material) {
    const own = { uBeyondT: { value: 0 }, uBeyondPale: { value: 0 } }, before = material.onBeforeCompile, key = material.customProgramCacheKey();
    if (fewer()) (material.defines ??= {}).FEWER = '';
    material.onBeforeCompile = (s, r) => {
        before.call(material, s, r); Object.assign(s.uniforms, own);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBeyond;').replace('#include <project_vertex>', '#include <project_vertex>\nvBeyond = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBeyond; uniform float uBeyondT, uBeyondPale;\n${SKY_GLSL}\n${NIGHT}`).replace('#include <opaque_fragment>', `
            if (!gl_FrontFacing) {
                float hole = smoothstep(0.0, 0.05, vColor.b - vColor.r); vec3 to = vBeyond - cameraPosition; float off = length(to); to /= off;
                float rim = 1.0 - abs(dot(to, inverseTransformDirection(normal, viewMatrix))); // seen along the cloth, its edge lights up
                vec3 night = beyondNight(to, cameraPosition * 0.01, uBeyondT, uBeyondPale) + vec3(0.20, 0.42, 0.85) * rim * rim * rim * 0.5;
                outgoingLight = mix(outgoingLight, night * diffuse + outgoingLight * 0.22, hole);
            }
            #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `${key}-night`;
    return { t: own.uBeyondT, pale: own.uBeyondPale };
}
