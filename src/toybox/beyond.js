/**
 * Windows into another dimension: a surface that does not carry its picture but is cut out over it. What is seen through it hangs in the
 * world, not on the model, so that when the model moves, the hole moves and the depth behind it stays (the wings of Diablo III do this).
 * Use it seldom: one place on a map, on a part of a model, each with colours of its own. It shows something, it never hides what can be hit.
 *
 *   SKY_GLSL               beyondStars(q, size, t) and beyondNoise(q): the pieces, for a shader of one's own (rooms/raidPortal.js)
 *   SKIES                  the skies there are, each with its own colours, stars and drift: brolly, king, pearl, tea, aurora
 *   nightUnder(material, sky, { both, keep })   the BACK of a sheet, or `both` its sides, becomes that sky where its vertex colours are more
 *                          blue than red, so that a hem of gold stays cloth; keep: how much of the cloth shows through → { t, pale }, two uniforms: seconds, and 0 night … 1 dawn
 *   skyMaterial(sky, { clear, bend, rim })   a surface that is nothing but the sky, to lay over a model. clear: 0 solid, 1 only stars and mist;
 *                          bend: as if seen through a ball of glass, and its edge lets the model show; rim: how brightly its edge shines; fog: false for what shines through it
 *   skyOver(mesh, sky, o)  the mesh's own shape once more in that material, a child of it that no shot finds → the child
 *   fewer()                is this the low graphics level? Then draw fewer layers
 * Written for WebGL 2 and for materials with vertex colours. Call nightUnder after anything else that patches the material.
 */
import { offSeed } from '../core/offSeed.js';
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

/** deep, mist, glow: from the dark to the brightest cloud · sun: the large stars · stars: how bright the far, large and finest are · drift: a second · thick: more or less cloud */
export const SKIES = Object.freeze({
    brolly: { deep: [0.012, 0.022, 0.085], mist: [0.06, 0.28, 0.42], glow: [0.50, 0.22, 0.58], sun: [1, 0.8, 0.45], stars: [2.4, 3.4, 0.9], drift: [0.021, 0.008, -0.013] }, // a stormy night
    king: { deep: [0.004, 0.006, 0.012], mist: [0.030, 0.040, 0.060], glow: [0.08, 0.10, 0.15], sun: [0.75, 0.88, 1], stars: [0.8, 4.2, 0], drift: [0, 0.012, 0] }, // cold, and almost empty
    pearl: { deep: [0.03, 0.14, 0.20], mist: [0.30, 0.62, 0.62], glow: [1.0, 0.55, 0.60], sun: [1, 0.96, 0.85], stars: [2.2, 3.0, 0.8], drift: [0.10, 0.16, -0.07], thick: 0.16 }, // a little sea that swirls
    tea: { deep: [0.03, 0.05, 0.01], mist: [0.52, 0.62, 0.05], glow: [0.70, 0.42, 0.10], sun: [1, 0.95, 0.5], stars: [5, 9, 2], drift: [-0.05, 0.02, 0.05], thick: 0.14 }, // where the teacups come from
    aurora: { deep: [0.015, 0.060, 0.110], mist: [0.04, 0.62, 0.42], glow: [0.55, 0.30, 0.85], sun: [0.9, 1, 0.95], stars: [2.4, 3.2, 0.9], drift: [0.03, 0.05, 0.02], thick: 0.14 }, // the northern lights
});
const V = a => ({ value: new THREE.Vector3(...a) });
const uniformsOf = name => { const s = SKIES[name]; return { uBeyondT: { value: 0 }, uBeyondPale: { value: 0 }, uDeep: V(s.deep), uMist: V(s.mist), uGlow3: V(s.glow), uSun: V(s.sun), uStars: V(s.stars), uDrift: V(s.drift), uThick: { value: s.thick ?? 0 } }; };

// `to`: the way one looks, in the world; `eye`: where from, in hundreds of units. The nearer a layer, the more it slides as the eye moves
const NIGHT = /* glsl */`
    uniform float uBeyondT, uBeyondPale, uThick; uniform vec3 uDeep, uMist, uGlow3, uSun, uStars, uDrift;
    vec3 beyondNight(vec3 to, vec3 eye) {
        vec3 drift = uDrift * uBeyondT;
        float cloud = beyondNoise(to * 3.1 + eye * 0.10 + drift * 2.0 + 20.0);
        #ifndef FEWER
        cloud = 0.62 * cloud + 0.38 * beyondNoise(to * 8.3 + eye * 0.24 + drift * 5.0 + cloud * 1.6 + 40.0);
        #endif
        cloud += uThick;
        vec3 col = mix(uDeep, uMist, smoothstep(0.42, 0.80, cloud)) + uGlow3 * smoothstep(0.56, 0.88, cloud);
        vec2 far = beyondStars(to * 42.0 + eye * 0.25 + drift * 3.0 + 300.0, 0.19, uBeyondT), close = beyondStars(to * 13.0 + eye * 0.7 + drift * 9.0 + 500.0, 0.14, uBeyondT);
        col += vec3(0.72, 0.86, 1.0) * far.x * uStars.x + mix(uSun, vec3(0.80, 0.92, 1.0), step(0.4, close.y)) * close.x * uStars.y;
        #ifndef FEWER
        col += vec3(0.60, 0.74, 1.0) * beyondStars(to * 58.0 + eye * 0.12 + 700.0, 0.2, uBeyondT).x * uStars.z;
        #endif
        return mix(col, vec3(0.95, 0.56, 0.30) * (0.28 + 0.75 * cloud) + col * 0.5, uBeyondPale);
    }`;

export function nightUnder(material, sky = 'brolly', { both = false, keep = 0.22 } = {}) {
    const own = uniformsOf(sky), before = material.onBeforeCompile, key = material.customProgramCacheKey();
    if (fewer()) (material.defines ??= {}).FEWER = '';
    material.onBeforeCompile = (s, r) => {
        before.call(material, s, r); Object.assign(s.uniforms, own);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBeyond;').replace('#include <project_vertex>', '#include <project_vertex>\nvBeyond = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBeyond;\n${SKY_GLSL}\n${NIGHT}`).replace('#include <opaque_fragment>', `
            if (${both ? 'true' : '!gl_FrontFacing'}) {
                float hole = smoothstep(0.0, 0.05, vColor.b - vColor.r); vec3 to = normalize(vBeyond - cameraPosition);
                float rim = 1.0 - abs(dot(to, inverseTransformDirection(normal, viewMatrix))); // seen along the cloth, its edge lights up
                vec3 night = beyondNight(to, cameraPosition * 0.01) + (uMist + uGlow3 * 0.3) * rim * rim * rim * 0.6;
                outgoingLight = mix(outgoingLight, night * diffuse + outgoingLight * ${keep.toFixed(2)}, hole);
            }
            #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `${key}-night${both}${keep}`;
    return { t: own.uBeyondT, pale: own.uBeyondPale };
}

export function skyMaterial(sky, { clear = 0, bend = 0, rim = 0.5, fog = true } = {}) {
    const defines = fewer() ? { FEWER: '' } : {}, open = clear > 0 || bend > 0;
    return new THREE.ShaderMaterial({
        defines, fog, transparent: open, depthWrite: !open, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniformsOf(sky), uClear: { value: clear }, uBend: { value: bend }, uRim: { value: rim }, uFlash: { value: new THREE.Color(0) } },
        vertexShader: /* glsl */`
            varying vec3 vBeyond, vOut;
            #include <fog_pars_vertex>
            void main() { vBeyond = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal; vec4 mvPosition = viewMatrix * vec4(vBeyond, 1.0); gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: /* glsl */`
            varying vec3 vBeyond, vOut; uniform float uClear, uBend, uRim; uniform vec3 uFlash;
            #include <fog_pars_fragment>
            ${SKY_GLSL}
            ${NIGHT}
            void main() {
                vec3 n = normalize(vOut), to = normalize(vBeyond - cameraPosition); float face = abs(dot(n, to)), edge = pow(1.0 - face, 3.0);
                vec3 col = beyondNight(normalize(to - n * uBend), cameraPosition * 0.01) * (0.86 + 0.14 * n.y) + (uMist + uGlow3 * 0.5) * edge * uRim + uFlash;
                float a = mix(1.0, clamp(max(col.r, max(col.g, col.b)) * 0.72, 0.26, 0.95), uClear) * (uBend > 0.0 ? smoothstep(0.25, 0.85, face) : 1.0);
                gl_FragColor = vec4(col, a);
                #include <fog_fragment>
            }`,
    });
}
const now = () => performance.now() / 1000;
export function skyOver(mesh, sky, { geometry = mesh.geometry, size = 1, ...o } = {}) {
    return offSeed(() => {
        const over = new THREE.Mesh(geometry, skyMaterial(sky, o)), { uBeyondT, uFlash } = over.material.uniforms;
        over.name = 'sky'; over.userData.noHit = true; over.layers.mask = mesh.layers.mask; over.scale.setScalar(size); mesh.add(over);
        over.onBeforeRender = () => { uBeyondT.value = now(); const m = mesh.material; if (m.emissive && o.flash) uFlash.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity); }; // it blinks with what it lies on
        return over;
    });
}
