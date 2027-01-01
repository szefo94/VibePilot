/**
 * The lake's own water, seen from both sides, and what it asks of the materials round it. The waves, the lamps and the net of light on the bed are
 * waterKit.js, which the deep shares.
 *
 *   lakeWater(depthAt)        the surface: clear at the edge, green over the deep; it reflects the woods and the sky. From below a bright round window
 *                             with the shore round its rim, and a dark mirror outside of it → a mesh
 *   reflectShore(group, o)    draw the woods once, from the middle of the lake, for that reflection; on the level "low" a plain line of trees does.
 *                             Another place gives its own { light, y }: its sky and the height of the eye over (0, 0). The picture is shore.value
 *   wet(material, key, glsl)  waterKit.js sunk(), and `glsl` run on each vertex first: `transformed` is the vertex, `foot` where its plant stands in
 *                             the world, `wave(p)` how high the water is at a point over its level
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { renderer } from '../../core/scene.js';
import { LAKE, LAKE_MAP } from './lakeMap.js';
import { ripples } from './lakePaint.js';
import { WATER, WAVES, sunk } from './waterKit.js';

const W = groundLevel + LAKE.water, EYE = 60, SHORE = 1500, light = LAKE_MAP.sky.light;
const f = (x, n = 4) => x.toFixed(n), rgb = hex => `vec3(${[16, 8, 0].map(b => f((hex >> b & 255) / 255, 3)).join()})`;
const WAVE = `float wave(vec2 p) { return ${WAVES.map(([a, b, w, k]) => `${f(k)} * sin(${f(a)} * p.x + ${f(b)} * p.y + ${f(w)} * uTime)`).join(' + ')}; }`;

export function wet(material, key, glsl = '', fragment = null) {
    const base = sunk(material).onBeforeCompile;
    material.onBeforeCompile = (s, r) => {
        base.call(material, s, r);
        if (glsl) s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime, uSurface;\n${WAVE}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nmat4 plant = modelMatrix;\n#ifdef USE_INSTANCING\nplant = modelMatrix * instanceMatrix;\n#endif\nvec3 foot = plant[3].xyz;\n${glsl}`);
        fragment?.(s);
    };
    material.customProgramCacheKey = () => `lake-${key}`;
    return material;
}
/** A leaf's two faces take the same light: the normal is the one that was given, whichever side is seen. */
export const soft = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); };

export const shore = { value: null };
let again = null;
export function reflectShore(group, { light: sky = light, y = W + EYE } = {}) {
    if (!quality().detail) return;
    if (!again) { again = () => reflectShore(group, { light: sky, y }); renderer.domElement.addEventListener('webglcontextrestored', () => again()); }
    const home = group.parent, set = new THREE.Scene(), target = new THREE.WebGLCubeRenderTarget(quality().shadows ? 384 : 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sun = new THREE.DirectionalLight(...sky.sun);
    sun.position.set(...sky.sunDir).multiplyScalar(100); set.fog = new THREE.FogExp2(sky.horizon, sky.fogDensity); set.add(new THREE.AmbientLight(0xffffff, sky.ambient), new THREE.HemisphereLight(...sky.hemi), sun, group);
    const eye = new THREE.CubeCamera(700, 3400, target), was = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), hidden = []; // (near things would stand in the wrong place)
    group.traverse(o => { if (o.visible && o.userData.noMirror) { o.visible = false; hidden.push(o); } });
    eye.position.set(0, y, 0); set.add(eye); renderer.setClearColor(0, 0); eye.update(renderer, set); renderer.setClearColor(was, alpha); set.remove(eye, group); for (const o of hidden) o.visible = true;
    shore.value?.dispose(); shore.value = target.texture; if (home) home.add(group);
}

export function lakeWater(depthAt) {
    WATER.y = W;
    const level = quality(), n = level.shadows ? 84 : level.detail ? 60 : 40, g = new THREE.PlaneGeometry(2440, 2440, n, n).rotateX(-Math.PI / 2), P = g.attributes.position, deep = new Float32Array(P.count); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    for (let i = 0; i < P.count; i++) deep[i] = depthAt(P.getX(i), P.getZ(i)); g.setAttribute('deep', new THREE.BufferAttribute(deep, 1));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, defines: level.detail ? { SHORE: '' } : {},
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: WATER.all.uTime, uRipples: { value: ripples() }, uShore: shore },
        vertexShader: `uniform float uTime; attribute float deep; varying vec3 vAt; varying vec2 vSlope; varying float vDeep;
            #include <fog_pars_vertex>
            void main() { vec3 p = position; float gx = 0.0, gz = 0.0, a; ${WAVES.map(([a, b, w, k]) => `a = ${f(a)} * p.x + ${f(b)} * p.z + ${f(w)} * uTime; p.y += ${f(k)} * sin(a); gx += ${f(a * k, 5)} * cos(a); gz += ${f(b * k, 5)} * cos(a);`).join(' ')}
                vSlope = vec2(gx, gz); vDeep = deep; vec4 w = modelMatrix * vec4(p, 1.0); vAt = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uTime; uniform sampler2D uRipples; uniform samplerCube uShore; varying vec3 vAt; varying vec2 vSlope; varying float vDeep;
            #include <fog_pars_fragment>
            const vec3 SUN = ${(v => `vec3(${[v.x, v.y, v.z].map(q => f(q)).join()})`)(new THREE.Vector3(...light.sunDir).normalize())};
            vec3 above(vec3 dir) { // the sky, and the woods in front of it
                float up = clamp(dir.y, 0.0, 1.0), sd = max(dot(dir, SUN), 0.0); vec3 c = mix(${rgb(light.horizon)}, ${rgb(light.zenith)}, pow(up, 0.5)) + vec3(1.0, 0.72, 0.4) * 0.3 * pow(sd, 10.0);
                #ifdef SHORE
                    float b = dot(vAt.xz, dir.xz), q = max(dot(dir.xz, dir.xz), 1e-4), t = (-b + sqrt(max(b * b - q * (dot(vAt.xz, vAt.xz) - ${f(SHORE * SHORE, 1)}), 0.0))) / q;
                    vec4 s = textureCube(uShore, vec3(vAt.x, ${f(-EYE, 1)}, vAt.z) + dir * min(t, 9000.0), 0.6); c = mix(c, s.rgb / max(s.a, 0.01), s.a);
                #else
                    float a = atan(dir.z, dir.x), h = 0.2 + 0.035 * sin(a * 23.0) + 0.03 * sin(a * 41.0 + 2.0) + 0.02 * sin(a * 89.0); c = mix(c, vec3(0.24, 0.34, 0.2), 0.85 * smoothstep(h, h - 0.05, dir.y));
                #endif
                return c;
            }
            void main() {
                vec3 to = cameraPosition - vAt; float far = length(to); vec3 v = to / far; vec3 r1 = texture2D(uRipples, vAt.xz * 0.0047 + uTime * vec2(0.011, 0.006)).rgb - 0.5, r2 = texture2D(uRipples, vAt.zx * 0.0113 + uTime * vec2(-0.013, 0.017)).rgb - 0.5;
                float high = r1.b + r2.b; vec2 slope = vSlope + (r1.rg + r2.gr) * 0.34 * mix(1.0, 0.35, smoothstep(300.0, 1900.0, far)); vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), c; float alpha;
                if (v.y > 0.0) {
                    vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.01; r = normalize(r); float look = max(dot(n, v), 0.0), f = 0.03 + 0.97 * pow(1.0 - look, 4.6), sd = max(dot(r, SUN), 0.0);
                    float murk = 1.0 - exp(-max(vDeep, 0.0) / max(v.y, 0.24) * 0.0021), body = murk * 0.86; vec3 tint = mix(vec3(0.42, 0.6, 0.46), vec3(0.1, 0.33, 0.32), murk) * (1.0 + 0.5 * high);
                    alpha = f + (1.0 - f) * body; c = (above(r) * f + tint * body * (1.0 - f)) / max(alpha, 0.001);
                    float glint = pow(sd, 420.0) * 2.4 + pow(sd, 60.0) * 0.16, edge = smoothstep(13.0, 1.0, vDeep + 9.0 * high + 3.0 * sin(uTime * 0.8 + vAt.x * 0.02 + vAt.z * 0.017)) * (0.35 + 0.5 * smoothstep(0.02, 0.2, high)); // (the line it leaves on the sand)
                    c = mix(c, vec3(0.95, 0.96, 0.9), edge * 0.6) + vec3(1.0, 0.86, 0.6) * glint; alpha = clamp(max(alpha, edge * 0.6) + glint, 0.0, 1.0) * smoothstep(-2.0, 1.5, vDeep);
                } else { // up through it: everything over the water within a round window; round that the lake looks at itself
                    vec3 d = -v; float cosi = max(dot(n, d), 0.0), k = 1.0 - 1.777 * (1.0 - cosi * cosi), win = smoothstep(0.0, 0.16, k); vec3 out_ = normalize(1.333 * d + (sqrt(max(k, 0.0)) - 1.333 * cosi) * n); out_.y = abs(out_.y) + 0.005;
                    vec3 mirror = mix(vec3(0.05, 0.2, 0.22), vec3(0.3, 0.42, 0.34), smoothstep(0.1, 0.75, d.y) * 0.7) * (1.0 + 0.9 * high); c = mirror;
                    if (win > 0.0) c = mix(mirror, above(normalize(out_)) * vec3(0.8, 1.0, 0.94) * (1.02 + 0.5 * high), win); c += vec3(0.75, 1.0, 0.86) * (0.5 * pow(max(high + 0.28, 0.0), 3.0) + 0.5 * win * (1.0 - win)); alpha = mix(0.97, 0.9, win);
                }
                gl_FragColor = vec4(c, alpha);
                #include <fog_fragment>
            }`,
    }));
    mesh.position.y = W; mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.name = 'water'; mesh.userData.noMirror = true;
    return mesh;
}
