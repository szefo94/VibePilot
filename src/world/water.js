/**
 * The sea: one flat plane whose shader gives it waves, the sky's reflection, the sun's glitter, turquoise shallows and
 * surf on the beaches. The plane stays flat — everything that touches the water reads one height (waterLevel).
 *
 * How far a point is from the shore comes from a small texture baked once from the finished terrain (bakeShore): no
 * second render, no depth texture. Waves fade into a smooth sheet with distance, where they would only flicker.
 * On the level 'low' (core/quality.js) the ripples are left out; the colours and the surf stay.
 */
import { MAP_BOUNDARY, waterLevel } from '../config.js';
import { onQualityChange, quality } from '../core/quality.js';
import { markShared } from '../core/utils.js';
import { offSeed } from '../core/offSeed.js';

const SHORE = 640, SHORE_HALF = MAP_BOUNDARY + 500, SHORE_REACH = 90; // texels a side · half the area covered · units from the shore it measures
const shoreData = new Uint8Array(SHORE * SHORE).fill(255);
const shoreMap = offSeed(() => {
    const t = new THREE.DataTexture(shoreData, SHORE, SHORE, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
});

/** The sky and the sun as the water mirrors them: world/sky.js writes these, with the fog. */
export const waterUniforms = {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x14506f) }, uShallow: { value: new THREE.Color(0x3fa7a5) }, uFoam: { value: new THREE.Color(0xf2f8f8) },
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0 }, uShore: { value: shoreMap }, uShoreHalf: { value: SHORE_HALF },
};
export const waterMaterial = markShared(new THREE.ShaderMaterial({
    uniforms: waterUniforms, defines: quality().detail ? { RIPPLES: 1 } : {},
    vertexShader: /* glsl */`
        varying vec3 vAt;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
        uniform float uTime, uFogDensity, uShoreHalf;
        uniform vec3 uDeep, uShallow, uFoam, uZenith, uHorizon, uSun, uSunDir, uFogColor;
        uniform sampler2D uShore;
        varying vec3 vAt;
        float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        // Height of the small waves (only its slope is used)
        float ripple(vec2 p) { // each layer turned its own way, so no grid shows
            return noise(mat2(0.80, 0.60, -0.60, 0.80) * p * 0.15 + vec2(uTime * 0.35, uTime * 0.22)) * 1.1 + noise(mat2(0.39, 0.92, -0.92, 0.39) * p * 0.37 - vec2(uTime * 0.5, uTime * -0.31)) * 0.46; }
        void main() {
            vec2 p = vAt.xz;
            vec3 toEye = cameraPosition - vAt; float dist = length(toEye); toEye /= dist;
            float near = exp(-dist * 0.0032), mid = exp(-dist * 0.0011);
            // Swell: long slow waves crossing each other
            vec2 slope = 0.055 * mid * (vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.075 + uTime * 0.9) + vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 0.11 + uTime * 1.2) * 0.7);
            float crest = 0.5;
            #ifdef RIPPLES
                float h = ripple(p), e = 0.9;
                slope += near * 0.34 * vec2(ripple(p + vec2(e, 0.0)) - h, ripple(p + vec2(0.0, e)) - h) / e;
                crest = h / 1.56;
            #endif
            vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
            float shore = texture2D(uShore, p / (2.0 * uShoreHalf) + 0.5).r;           // 0 at the beach, 1 out at sea
            vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 0.62, shore));
            body *= 0.9 + 0.2 * noise(p * 0.012 + 4.0) + 0.10 * (crest - 0.5) * near;    // patches of current
            // The sky mirrored, more the flatter the look
            vec3 r = reflect(-toEye, n); r.y = abs(r.y);
            float fresnel = 0.03 + 0.72 * pow(1.0 - max(dot(toEye, n), 0.0), 4.0);
            vec3 sky = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.5));
            vec3 c = mix(body, sky, clamp(fresnel, 0.0, 0.85));
            // The sun's road: a broad sheen and glitter in it
            float s = max(dot(r, uSunDir), 0.0);
            c += uSun * (pow(s, 24.0) * 0.16 + pow(s, 110.0) * 0.5 * (0.35 + 0.65 * near));
            #ifdef RIPPLES
                vec2 cell = floor(p * 0.9); float twinkle = step(0.965, hash(cell + floor(uTime * 2.0 + hash(cell) * 9.0)));
                c += uSun * twinkle * pow(s, 10.0) * near * 0.9;
            #endif
            // Surf: lines of foam that run up the beach and break into patches
            float run = shore * 7.5 - uTime * 0.16, patchy = noise(p * 0.22 + uTime * 0.12);
            float line = smoothstep(0.72, 0.98, sin(run * 6.283 + patchy * 2.4) * 0.5 + 0.5) * (1.0 - smoothstep(0.03, 0.26, shore)) * smoothstep(0.25, 0.6, patchy + 0.15);
            float edge = 1.0 - smoothstep(0.0, 0.035 + 0.02 * patchy, shore);
            c = mix(c, uFoam, clamp(max(line * 0.75, edge * 0.8), 0.0, 1.0) * (0.35 + 0.65 * mid));
            #ifdef RIPPLES
                c = mix(c, uFoam, smoothstep(0.80, 0.94, crest) * near * 0.35);           // white caps
            #endif
            c = mix(c, uFogColor, 1.0 - exp(-uFogDensity * uFogDensity * dist * dist));
            gl_FragColor = vec4(c, 1.0);
        }`,
}));
onQualityChange(level => { waterMaterial.defines = level.detail ? { RIPPLES: 1 } : {}; waterMaterial.needsUpdate = true; });

/**
 * Measure how far every point of the sea is from land, once the terrain is final (world/terrain.js finalizeTerrain).
 * @param {(x: number, z: number) => number} groundAt world height of the ground
 */
export function bakeShore(groundAt) {
    const step = (2 * SHORE_HALF) / SHORE, d = new Float32Array(SHORE * SHORE);
    for (let j = 0; j < SHORE; j++) for (let i = 0; i < SHORE; i++) {
        const y = groundAt((i + 0.5) * step - SHORE_HALF, (j + 0.5) * step - SHORE_HALF) - waterLevel;
        d[j * SHORE + i] = y > -0.4 ? 0 : 1e6; // land, and the wet sand at its edge
    }
    // Two sweeps of a chamfer distance transform (as world/terrain.js coastField)
    const D = step, DD = step * Math.SQRT2, S = SHORE;
    for (let j = 1; j < S; j++) for (let i = 1; i < S - 1; i++) { const k = j * S + i; d[k] = Math.min(d[k], d[k - 1] + D, d[k - S] + D, d[k - S - 1] + DD, d[k - S + 1] + DD); }
    for (let j = S - 2; j >= 0; j--) for (let i = S - 2; i > 0; i--) { const k = j * S + i; d[k] = Math.min(d[k], d[k + 1] + D, d[k + S] + D, d[k + S + 1] + DD, d[k + S - 1] + DD); }
    for (let k = 0; k < d.length; k++) shoreData[k] = Math.min(255, (d[k] / SHORE_REACH) * 255);
    shoreMap.needsUpdate = true;
}
