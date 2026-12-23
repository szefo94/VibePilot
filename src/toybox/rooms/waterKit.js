/**
 * Water for the two places that have it (lake*.js, deep*.js): its surface, what it does to the light, and things that swim.
 *
 *   level(x, z)            the height of the surface at a point just now: the shader's waves as a sum
 *   surface({ y, … })      the surface itself, seen from above and from below → a mesh
 *   sunk(material)         lets a material be lit by the water: ripples of light, the submarine's lamp, up to 8 lamps of the place
 *   dress(object)          sunk() for every such material under it → the object
 *   WATER                  the numbers behind both: set y, ripples (0 … 1), torch(p, dir, k), lamp(i, p, k, color), ping(p, r, k): a sonar's ring runs over it, dark (what is left of the light far down)
 *   tick(s)                the waves move on
 *   dive(under, over)      call once per frame: fog and background for a camera below the surface and above it
 *   bubbles(at, n, o)      a few of them
 */
import { camera, scene } from '../../core/scene.js';
import { PUFF, emit } from '../../effects/particles.js';
import { rnd } from './spaceKit.js';

const WAVES = [[0.021, 0.008, 1.1, 1.5], [-0.011, 0.024, 1.5, 1.2], [0.033, -0.027, 2.1, 0.6]]; // x, z, pace, height
const LAMPS = 8;
let uniforms = null, time = 0;
const make = () => ({
    uTime: { value: 0 }, uSurface: { value: 0 }, uRipples: { value: 1 }, uDark: { value: 1 },
    uPing: { value: new THREE.Vector4(0, 0, 0, 0) }, uPingK: { value: 0 },
    uTorch: { value: new THREE.Vector4(0, 0, 0, 0) }, uTorchDir: { value: new THREE.Vector3(0, 0, 1) },
    uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLampColor: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3(1, 1, 1)) },
});
export const WATER = {
    get all() { return (uniforms ??= make()); },
    set y(v) { WATER.all.uSurface.value = v; }, get y() { return WATER.all.uSurface.value; },
    set ripples(v) { WATER.all.uRipples.value = v; }, set dark(v) { WATER.all.uDark.value = v; }, get dark() { return WATER.all.uDark.value; },
    torch(p, dir, k) { const u = WATER.all; u.uTorch.value.set(p.x, p.y, p.z, k); u.uTorchDir.value.copy(dir); },
    ping(p, r, k) { const u = WATER.all; u.uPingK.value = k; if (k) u.uPing.value.set(p.x, p.y, p.z, r); },
    lamp(i, p, k, color) { const u = WATER.all; u.uLamp.value[i].set(p.x, p.y, p.z, k); if (color) u.uLampColor.value[i].set(...color); },
};
export const level = (x, z) => WATER.y + WAVES.reduce((h, [a, b, w, k]) => h + k * Math.sin(a * x + b * z + w * time), 0);
export function tick(s) { time += s; WATER.all.uTime.value = time; }

const LIGHT = /* glsl */`
    uniform float uTime, uSurface, uRipples, uDark, uPingK; uniform vec4 uPing, uTorch, uLamp[${LAMPS}]; uniform vec3 uTorchDir, uLampColor[${LAMPS}]; varying vec3 vSunk;
    float web(vec2 q) { // the net of light under moving water
        float t = uTime * 0.7, c = 1.0; vec2 i = q;
        for (int n = 0; n < 4; n++) { float a = t * (1.0 - 3.5 / float(n + 1)); i = q + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x)); c += 1.0 / length(vec2(q.x / (sin(i.x + a) * 200.0), q.y / (cos(i.y + a) * 200.0))); }
        return min(pow(abs(1.17 - pow(c / 4.0, 1.4)), 8.0) * 2.4, 1.3);
    }
    vec3 waterLight(vec3 n) {
        vec3 sum = vec3(0.0), d; float r, deep = uSurface - vSunk.y;
        if (uRipples > 0.0 && deep > 0.0) sum += vec3(0.62, 0.8, 0.72) * uRipples * web(mod(vSunk.xz * 0.028, 6.2831853) - 250.0) * (0.25 + 0.75 * max(n.y, 0.0)) * exp(-deep * 0.0022);
        if (uTorch.w > 0.0) { d = vSunk - uTorch.xyz; r = length(d); d /= max(r, 1.0); sum += vec3(1.0, 0.95, 0.80) * uTorch.w * 5.5 * smoothstep(0.76, 0.975, dot(d, uTorchDir)) * (0.35 + 0.65 * max(dot(n, -d), 0.0)) / (1.0 + r * r * 0.000018); }
        for (int i = 0; i < ${LAMPS}; i++) if (uLamp[i].w > 0.0) { d = uLamp[i].xyz - vSunk; r = length(d); sum += uLampColor[i] * uLamp[i].w * (0.5 + 0.5 * dot(n, d / max(r, 1.0))) * 2.2 / (1.0 + r * r * 0.00011); }
        if (uPingK > 0.0) { r = distance(vSunk, uPing.xyz) - uPing.w; sum += vec3(0.25, 1.0, 0.85) * uPingK * (1.6 * exp(-r * r * 0.012) + 0.45 * exp(min(r, 0.0) * 0.012) * step(r, 0.0)); }
        return sum;
    }`;
export function sunk(material) {
    if (material.userData.sunk) return material;
    material.userData.sunk = true;
    material.onBeforeCompile = s => {
        Object.assign(s.uniforms, WATER.all);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunk;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 sunkAt = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nsunkAt = instanceMatrix * sunkAt;\n#endif\nvSunk = (modelMatrix * sunkAt).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIGHT}`).replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * uDark + diffuseColor.rgb * waterLight(inverseTransformDirection(normal, viewMatrix));\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => 'sunk';
    return material;
}
export function dress(object) { object.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) sunk(o.material); }); return object; }

/** A sheet of water `size` across. `deep`, `shallow`: its colours from above; `under`: what shines through from below. */
export function surface({ y, size = 5200, deep = 0x1d5560, shallow = 0x4f9a94, under = 0xbdf4e6, sky = 0xbfe0ee }) {
    WATER.y = y;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 150, 150).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: WATER.all.uTime, uDeep: { value: new THREE.Color(deep) }, uShallow: { value: new THREE.Color(shallow) }, uUnder: { value: new THREE.Color(under) }, uSky: { value: new THREE.Color(sky) } },
        vertexShader: `uniform float uTime; varying vec3 vAt; varying vec3 vN;
            #include <fog_pars_vertex>
            void main() { vec3 p = position; float gx = 0.0, gz = 0.0, a;
                ${WAVES.map(([a, b, w, k]) => `a = ${a.toFixed(4)} * p.x + ${b.toFixed(4)} * p.z + ${w.toFixed(3)} * uTime; p.y += ${k.toFixed(3)} * sin(a); gx += ${(a * k).toFixed(5)} * cos(a); gz += ${(b * k).toFixed(5)} * cos(a);`).join('\n                ')}
                vN = vec3(-gx, 1.0, -gz); vec4 w = modelMatrix * vec4(p, 1.0); vAt = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uTime; uniform vec3 uDeep, uShallow, uUnder, uSky; varying vec3 vAt; varying vec3 vN;
            #include <fog_pars_fragment>
            float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
            void main() {
                vec2 q = vAt.xz * 0.05; float e = 0.35;
                float a = ns(q + uTime * 0.35) + 0.5 * ns(q * 2.3 - uTime * 0.5), ax = ns(q + vec2(e, 0.0) + uTime * 0.35) + 0.5 * ns(q * 2.3 + vec2(e, 0.0) - uTime * 0.5), az = ns(q + vec2(0.0, e) + uTime * 0.35) + 0.5 * ns(q * 2.3 + vec2(0.0, e) - uTime * 0.5);
                vec3 n = normalize(vN + vec3(a - ax, 0.0, a - az) * 0.45), v = normalize(cameraPosition - vAt);
                float flat_ = abs(dot(n, v)), f = pow(1.0 - flat_, 4.0); vec3 c; float alpha;
                if (cameraPosition.y > vAt.y) {
                    vec3 r = reflect(-v, n); float sun = pow(max(dot(r, normalize(vec3(0.5, 0.42, -0.5))), 0.0), 140.0);
                    c = mix(mix(uDeep, uShallow, 0.25 + 0.5 * a * 0.6), uSky, 0.12 + 0.75 * f) + vec3(1.0, 0.94, 0.8) * sun; alpha = mix(0.72, 0.97, f);
                } else { // from below: a bright round window overhead, a dark mirror outside of it
                    float win = smoothstep(0.42, 0.78, flat_ + 0.10 * (a - 0.7)); c = mix(uDeep * 1.15, uUnder, win); c += uUnder * 0.35 * pow(a * 0.66, 5.0); alpha = 0.96;
                }
                gl_FragColor = vec4(c, alpha);
                #include <fog_fragment>
            }`,
    }));
    mesh.position.y = y; mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.name = 'water';
    return mesh;
}

let below = null;
export const isBelow = () => !!below;
/** `under`, `over`: { color, density }. */
export function dive(under, over) {
    const now = camera.position.y < level(camera.position.x, camera.position.z), look = now ? under : over;
    below = now;
    scene.fog.color.set(look.color); scene.fog.density = look.density;
    if (scene.background?.isColor) scene.background.set(look.color);
}

export function bubbles({ x, y, z }, n = 3, { spread = 6, size = 1.6, up = 34, life = 1.8 } = {}) {
    for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-spread, spread), y + rnd(-spread, spread) * 0.5, z + rnd(-spread, spread), { vx: rnd(-6, 6), vy: up * rnd(0.6, 1.3), vz: rnd(-6, 6), life: life * rnd(0.6, 1.2), s0: size * rnd(0.4, 1), s1: size * rnd(1, 1.8), color: [0.82, 0.97, 1], a: 0.55, glow: 0.3 });
}
