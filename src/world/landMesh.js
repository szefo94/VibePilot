/**
 * Drawing the new islands (world/landscape.js): square tiles with four levels of detail over one set of points, and one
 * ground shader for all of them.
 *
 * The slope of the ground, the sky it sees, streams, damp and woods are baked into two textures over the whole map, so a
 * distant tile keeps its shading when it is drawn from few triangles. The shader decides what covers a spot from those:
 * sand at the waterline, meadow or dry grass by damp, heath higher up, bare layered rock where it is steep, worn earth at
 * bases and in villages. A third, small texture says where the relief itself keeps the sun off; the woods read it too.
 */
import { scene } from '../core/scene.js';
import { onQualityChange, quality } from '../core/quality.js';
import { offSeed } from '../core/offSeed.js';
import { markShared } from '../core/utils.js';
import { FINE, LAND_HALF, SURFACE } from './landscape.js';

const TEX = LAND_HALF * 2 / FINE, SUN_TEX = TEX / 2, TILE = 64, SKIRT = 7; // texels a side · tile in fine cells · units an edge hangs down, over the seam to a coarser neighbour
const LOD_AT = [330, 720, 1400], LOW_LOD = 0.5; // distance at which a tile drops to every 2nd, 4th, 8th point · × that distance on the level 'low'

const texture = (data, size, format) => {
    const t = new THREE.DataTexture(data, size, size, format);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
};
export const landUniforms = { uShape: { value: null }, uCover: { value: null }, uRelief: { value: null }, uCloudShade: { value: 0.42 }, uTime: { value: 0 } };

/** GLSL for everything lit by this sun: shadowed by the relief and by drifting clouds. `at` is a world position. */
const SUNLIGHT = /* glsl */`
    uniform sampler2D uRelief; uniform float uCloudShade, uTime;
    float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float sunAt(vec3 at) {
        vec2 c = at.xz * 0.0026 + vec2(uTime * 0.010, uTime * 0.004);
        float cloud = uCloudShade > 0.0 ? smoothstep(0.50, 0.72, gNoise(c) * 0.62 + gNoise(c * 2.7 + 5.0) * 0.38) : 0.0;
        return texture2D(uRelief, at.xz / ${(LAND_HALF * 2).toFixed(1)} + 0.5).r * (1.0 - cloud * uCloudShade);
    }`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= landSun;');
/** Make a standard material's shader take the sun through SUNLIGHT; `at` is the GLSL world position in the fragment shader. */
export function litByLandSun(shader, at) {
    for (const k of ['uRelief', 'uCloudShade', 'uTime']) shader.uniforms[k] = landUniforms[k];
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${SUNLIGHT}`)
        .replace('#include <lights_fragment_begin>', `float landSun = sunAt(${at});\n${LIGHTS}`);
}

const tiles = []; // { mesh, x, y, z, r, levels: [geometry × 4] }

/** The clouds' shadows, 0…1 (world/sky.js: by the time of day); none on the level 'low'. */
let cloudShade = landUniforms.uCloudShade.value;
export function setCloudShade(v = cloudShade) { cloudShade = v; landUniforms.uCloudShade.value = quality().detail ? v : 0; }

/** The ground: with gloss and fine grain, or for the level 'low' the same colours with plain light. */
const [fineGround, plainGround] = offSeed(() => [
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95, metalness: 0 }),
    new THREE.MeshLambertMaterial({ flatShading: true }),
]).map(markShared);
fineGround.defines = { ...fineGround.defines, FINE_GROUND: 1 }; plainGround.defines = { FINE_GROUND: 0 };
const ground = () => (quality().detail ? fineGround : plainGround);
onQualityChange(() => { setCloudShade(); for (const t of tiles) t.mesh.material = ground(); });
fineGround.customProgramCacheKey = plainGround.customProgramCacheKey = () => 'land';
fineGround.onBeforeCompile = plainGround.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uShape: landUniforms.uShape, uCover: landUniforms.uCover });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;'); // the tiles stand in world coordinates
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vGround;
        uniform sampler2D uShape, uCover;
        vec3 landNormal; float landGloss;
        /** Value noise and its slope. */
        vec3 gSlope(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
            float a = gHash(i), b = gHash(i + vec2(1.0, 0.0)), c = gHash(i + vec2(0.0, 1.0)), d = gHash(i + vec2(1.0, 1.0));
            return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }`)
        .replace('#include <color_fragment>', /* glsl */`
        {
            vec2 p = vGround.xz, uv = (p + ${(LAND_HALF + FINE / 2).toFixed(1)}) / ${(LAND_HALF * 2).toFixed(1)};
            vec4 shape = texture2D(uShape, uv), cover = texture2D(uCover, uv);
            vec2 lean = shape.xy * 2.0 - 1.0;
            vec3 n = vec3(lean.x, sqrt(max(0.02, 1.0 - dot(lean, lean))), lean.y);
            float dist = length(vViewPosition), close = exp(-dist * 0.007), mid = exp(-dist * 0.0018);
            float e = vGround.y - ${SURFACE.toFixed(1)}, inland = cover.x * 128.0 - 16.0, flat_ = cover.y, damp = cover.z, wood = cover.w;
            float broad = gNoise(p * 0.0075), patches = gNoise(p * 0.034 + 7.0), tufts = gNoise(p * 0.17);
            float steep = 1.0 - n.y;

            // Grass: lush in the wet valleys, dry on the backs; heath above
            vec3 grass = mix(vec3(0.395, 0.425, 0.205), vec3(0.205, 0.345, 0.125), clamp(damp * 1.5 - 0.18 + (broad - 0.5) * 1.1 + (patches - 0.5) * 0.55, 0.0, 1.0));
            grass *= 0.86 + 0.28 * tufts;
            vec3 heath = mix(vec3(0.36, 0.34, 0.20), vec3(0.37, 0.28, 0.24), smoothstep(0.35, 0.7, patches));
            vec3 c = mix(grass, heath, smoothstep(26.0, 52.0, e + (patches - 0.5) * 22.0 + (broad - 0.5) * 18.0) * 0.85);
            c = mix(c, vec3(0.155, 0.215, 0.095) * (0.8 + 0.4 * tufts), smoothstep(0.35, 0.75, wood + (tufts - 0.5) * 0.35) * 0.8); // forest floor

            // Rock where it is too steep for soil, in tilted layers; loose stones at its foot
            float bare = smoothstep(0.17, 0.30, steep + (patches - 0.5) * 0.09 + (tufts - 0.5) * 0.07 + smoothstep(50.0, 88.0, e) * 0.09);
            float bed = e + p.x * 0.10 - p.y * 0.06 + (patches - 0.5) * 9.0, layer = 0.5;
            #if FINE_GROUND == 1
                layer = gNoise(vec2(bed * 0.42, broad * 3.0)) * 0.65 + gNoise(vec2(bed * 1.5, patches * 2.0)) * 0.35 * mid + 0.17 * (1.0 - mid);
            #else
                if (bare > 0.0) layer = gNoise(vec2(bed * 0.42, broad * 3.0)) * 0.65 + 0.17;
            #endif
            vec3 rock = mix(vec3(0.33, 0.30, 0.27), vec3(0.60, 0.555, 0.49), layer);
            rock = mix(rock, vec3(0.42, 0.42, 0.30), smoothstep(0.55, 0.8, tufts) * 0.35 * (1.0 - smoothstep(0.35, 0.5, steep)));   // lichen and grass in the cracks
            float scree = smoothstep(0.09, 0.19, steep + (tufts - 0.5) * 0.12) * (1.0 - bare) * smoothstep(10.0, 34.0, e);
            c = mix(c, vec3(0.47, 0.435, 0.36) * (0.8 + 0.4 * tufts), scree * 0.6);
            c = mix(c, rock, bare);

            // Worn ground at bases and villages: trampled earth showing through thin grass
            float worn = flat_ * smoothstep(0.30, 0.66, patches * 0.6 + tufts * 0.25 + broad * 0.25 + (flat_ - 0.7) * 0.4);
            c = mix(c, mix(grass, vec3(0.42, 0.40, 0.25), 0.45), flat_ * 0.75);
            c = mix(c, vec3(0.43, 0.375, 0.27) * (0.86 + 0.28 * tufts), worn * 0.7);

            // Beach
            float sand = (1.0 - smoothstep(1.5, 3.1, e + (tufts - 0.5) * 1.3 + (patches - 0.5) * 1.4)) * (1.0 - smoothstep(30.0, 52.0, inland)) * (1.0 - flat_) * (1.0 - bare);
            c = mix(c, mix(vec3(0.80, 0.725, 0.545), vec3(0.72, 0.635, 0.46), patches), sand);
            c *= mix(0.62, 1.0, smoothstep(-0.7, 0.9, e + (tufts - 0.5) * 0.5));                     // wet by the waves

            // Streams, with wet stones on the banks
            float ripple = shape.w > 0.3 ? gNoise(p * 0.45 + vec2(uTime * 0.4, -uTime * 0.7)) : 0.0;
            float bank = shape.w + (tufts - 0.5) * 0.16, water = smoothstep(0.44, 0.56, bank) * step(0.0, e);
            c = mix(c, vec3(0.34, 0.33, 0.26), smoothstep(0.10, 0.42, bank) * 0.55 * (1.0 - sand));
            c = mix(c, mix(mix(vec3(0.12, 0.29, 0.30), vec3(0.20, 0.50, 0.50), 1.0 - smoothstep(0.0, 26.0, inland)), vec3(0.62, 0.72, 0.74), smoothstep(0.10, 0.34, steep) * 0.75 + smoothstep(0.72, 0.9, ripple) * 0.25), water); // white where it falls

            // What only shows from near: tufts, stones, grain
            #if FINE_GROUND == 1
                vec3 g1 = gSlope(p * 0.62), g2 = gSlope(p * 1.9 + 3.7);
                float rough = mix(0.45, 1.25, bare) * (1.0 - water) * (1.0 - 0.6 * sand);
                vec3 g0 = gSlope(p * 0.13 + 1.3);
                n = normalize(n - vec3(g0.y, 0.0, g0.z) * 0.20 * mid * (1.0 - water) * (0.35 + bare));
                n = normalize(n - vec3(g1.y * 0.30 + g2.y * 0.34, 0.0, g1.z * 0.30 + g2.z * 0.34) * rough * close);
                vec3 g3 = gSlope(vec2(p.x + p.y, e * 1.6) * 0.16);
                n = normalize(n + vec3(0.0, g3.z * 0.5, 0.0) * bare * mid);                          // the edges of the layers catch the light
                c *= 1.0 + (gNoise(p * 5.3) - 0.5) * 0.30 * exp(-dist * 0.028) * (1.0 - water);
                c *= 1.0 + ((g1.x - 0.5) * 0.30 + (g2.x - 0.5) * 0.34) * close * (1.0 - water);
            #endif
            n = mix(n, vec3(0.0, 1.0, 0.0), water * 0.7);
            landNormal = normalize(n);
            landGloss = water;
            diffuseColor.rgb = c * (0.42 + 0.68 * shape.z);
        }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.28, landGloss);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(landNormal, 0.0)).xyz);');
    litByLandSun(shader, 'vGround');
};

// --- Tiles ----------------------------------------------------------------------------------------------------------------
const side = TILE + 1;
/** The triangles of one level: every `step`-th point, and a skirt round the edge. Shared by all tiles. */
function indexFor(step) {
    const out = [], at = (i, j) => j * side + i, skirt = (edge, i) => side * side + edge * side + i;
    for (let j = 0; j < TILE; j += step) for (let i = 0; i < TILE; i += step) {
        const a = at(i, j), b = at(i + step, j), c = at(i, j + step), d = at(i + step, j + step);
        if (((i + j) / step) & 1) out.push(a, c, b, b, c, d); else out.push(a, c, d, a, d, b);
    }
    for (let i = 0; i < TILE; i += step) { // both ways round: seen from either side
        const n = i + step;
        for (const [edge, p, q] of [[0, at(i, 0), at(n, 0)], [1, at(i, TILE), at(n, TILE)], [2, at(0, i), at(0, n)], [3, at(TILE, i), at(TILE, n)]]) {
            const u = skirt(edge, i), v = skirt(edge, n);
            if (edge === 0 || edge === 3) out.push(p, q, u, q, v, u); else out.push(p, u, q, q, u, v);
        }
    }
    return new THREE.BufferAttribute(new Uint16Array(out), 1);
}

/** Build the tiles and the textures from the finished fields; `woodAt(field, k, x, z)` is how thick the woods are there, 0…1. */
export function buildLand(fields, woodAt) {
    const shape = new Uint8Array(TEX * TEX * 4), cover = new Uint8Array(TEX * TEX * 4), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let k = 0; k < TEX * TEX; k++) { shape[k * 4] = shape[k * 4 + 1] = 128; shape[k * 4 + 2] = 220; }
    const indices = [1, 2, 4, 8].map(indexFor);
    for (const f of fields) {
        const { nx, nz, h } = f, oi = Math.round((f.x0 + LAND_HALF) / FINE), oj = Math.round((f.z0 + LAND_HALF) / FINE);
        for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
            if (oi + i >= TEX || oj + j >= TEX) continue;
            const k = j * nx + i, o = ((oj + j) * TEX + oi + i) * 4;
            const gx = (h[k + 1] - h[k - 1]) / (2 * FINE), gz = (h[k + nx] - h[k - nx]) / (2 * FINE), l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
            shape[o] = byte(0.5 - 0.5 * gx * l); shape[o + 1] = byte(0.5 - 0.5 * gz * l); shape[o + 2] = byte(f.open[k]); shape[o + 3] = byte(f.river[k]);
            cover[o] = byte((f.sd[k] + 16) / 128); cover[o + 1] = byte(f.flat[k]); cover[o + 2] = byte(f.damp[k]); cover[o + 3] = byte(woodAt(f, k, f.x0 + i * FINE, f.z0 + j * FINE));
        }
        const group = new THREE.Group();
        group.matrixAutoUpdate = false;
        for (let tj = 0; tj < nz - 1; tj += TILE) for (let ti = 0; ti < nx - 1; ti += TILE) {
            const at = (i, j) => (ti + i < nx && tj + j < nz ? h[(tj + j) * nx + ti + i] : -7);
            let top = -Infinity;
            const pos = new Float32Array((side * side + 4 * side) * 3);
            const put = (v, i, j, down) => { const e = at(i, j); top = Math.max(top, e); pos[v * 3] = f.x0 + (ti + i) * FINE; pos[v * 3 + 1] = SURFACE + e - (e > -4 ? down : 0); pos[v * 3 + 2] = f.z0 + (tj + j) * FINE; };
            for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) put(j * side + i, i, j, 0);
            for (let i = 0; i < side; i++) { const s = side * side; put(s + i, i, 0, SKIRT); put(s + side + i, i, TILE, SKIRT); put(s + 2 * side + i, 0, i, SKIRT); put(s + 3 * side + i, TILE, i, SKIRT); }
            if (top < -0.6) continue; // all of it under the sea
            const position = new THREE.BufferAttribute(pos, 3);
            const levels = indices.map(index => { const g = new THREE.BufferGeometry(); g.setAttribute('position', position); g.setIndex(index); return g; });
            levels[0].computeBoundingSphere();
            for (const g of levels) g.boundingSphere = levels[0].boundingSphere;
            const mesh = new THREE.Mesh(levels[0], ground());
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.matrixAutoUpdate = false;
            group.add(mesh);
            const c = levels[0].boundingSphere;
            tiles.push({ mesh, x: c.center.x, y: c.center.y, z: c.center.z, r: TILE * FINE / 2, levels });
        }
        scene.add(group);
        for (const isl of f.islets) isl.mesh = group;
    }
    landUniforms.uShape.value = texture(shape, TEX, THREE.RGBAFormat);
    landUniforms.uCover.value = texture(cover, TEX, THREE.RGBAFormat);
    relief = { fields, data: new Uint8Array(SUN_TEX * SUN_TEX).fill(255) };
    landUniforms.uRelief.value = texture(relief.data, SUN_TEX, THREE.RedFormat);
}

// --- The relief's own shadow --------------------------------------------------------------------------------------------------
let relief = null, bakedFor = '';
/** Where hills stand between the ground and the sun: once per time of day, `dir` towards the sun. */
function bakeRelief(dir) {
    const key = `${dir.x.toFixed(3)},${dir.y.toFixed(3)},${dir.z.toFixed(3)}`;
    if (!relief || key === bakedFor) return;
    bakedFor = key;
    const flatLength = Math.hypot(dir.x, dir.z), rise = dir.y / flatLength, stepX = dir.x / flatLength, stepZ = dir.z / flatLength;
    for (const f of relief.fields) {
        const { nx, nz, h } = f, oi = Math.round((f.x0 + LAND_HALF) / FINE / 2), oj = Math.round((f.z0 + LAND_HALF) / FINE / 2);
        for (let j = 0; j * 2 < nz; j++) for (let i = 0; i * 2 < nx; i++) {
            if (oi + i >= SUN_TEX || oj + j >= SUN_TEX) continue;
            const e = Math.max(-0.5, h[j * 2 * nx + i * 2]);
            let light = 1;
            for (let s = 2.5; s < 34; s += s < 12 ? 1.5 : 3) { // fine cells along the way to the sun
                const x = Math.round(i * 2 + stepX * s), z = Math.round(j * 2 + stepZ * s), y = e + rise * s * FINE;
                if (y > 96 || x < 0 || z < 0 || x >= nx || z >= nz) break;
                light = Math.min(light, 0.5 + (y - h[z * nx + x]) / (0.09 * s * FINE + 1.5)); // soft edges, softer the further the hill
                if (light <= 0) break;
            }
            relief.data[(oj + j) * SUN_TEX + oi + i] = Math.max(0, light) * 255;
        }
    }
    landUniforms.uRelief.value.needsUpdate = true;
}

/** Per drawn frame (world/sky.js): the tiles' levels of detail, the clouds' shadows, the relief's shadow after a change of the sun. */
export function updateLand(time, camera, sunDir) {
    if (!relief) return;
    landUniforms.uTime.value = time;
    bakeRelief(sunDir);
    const p = camera.position, scale = quality().detail ? 1 : LOW_LOD;
    for (const t of tiles) {
        const d = Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z) - t.r;
        let l = 0;
        while (l < 3 && d > LOD_AT[l] * scale) l++;
        t.mesh.geometry = t.levels[l];
    }
}
export const landStats = () => ({ tiles: tiles.length, levels: [0, 1, 2, 3].map(l => tiles.filter(t => t.mesh.geometry === t.levels[l]).length) });
