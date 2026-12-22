/**
 * What a weapon leaves on the ground: burning napalm and the scorch under it, a bomb's black star. One draw call.
 *
 *   mark(x, y, z, radius, { burn, stay, normal })   burns for `burn` seconds, then stays black, fading over `stay` seconds
 *   clearMarks()                                    none is left (a world swap)
 *
 * Like the particles, a mark is written once and aged by the shader. The oldest makes way when all are in use.
 */
import { fxRandom, offSeed } from '../core/offSeed.js';
import { gfxRoot, scene } from '../core/scene.js';
import { colorModeEnabled } from './colorMode.js';

const MAX = 160;
const uniforms = { uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uFogDensity: { value: 0 } };
const [mesh, data] = offSeed(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const life = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); // birth, burn, stay (s), seed
    geo.setAttribute('aLife', life);
    const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
        vertexShader: /* glsl */`
            attribute vec4 aLife; uniform float uTime;
            varying vec2 vUv; varying vec4 vLife; varying float vFog;
            void main() {
                float age = uTime - aLife.x;
                if (age < 0.0 || age > aLife.y + aLife.z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                vUv = position.xz; vLife = vec4(age, aLife.yzw);
                vec4 mv = viewMatrix * instanceMatrix * vec4(position, 1.0);
                vFog = length(mv.xyz);
                mv.xyz *= 1.0 - min(0.5, (1.4 + vFog * 0.004) / vFog); // nearer to the eye on the same line: the ground's facets don't cut it
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uFog; uniform float uFogDensity; uniform float uTime;
            varying vec2 vUv; varying vec4 vLife; varying float vFog;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
            void main() {
                float age = vLife.x, burn = vLife.y, stay = vLife.z, seed = vLife.w, d = length(vUv);
                if (d > 1.0) discard;
                vec2 ray = vUv / max(d, 0.01);
                float n = noise(vUv * 3.0 + seed), star = noise(ray * 3.5 + seed);
                float black = smoothstep(1.0, 0.25, d + (n - 0.5) * 0.45 + (star - 0.5) * 0.5) * 0.72;
                black *= stay > 0.01 ? 1.0 - smoothstep(0.35, 1.0, max(0.0, age - burn) / stay) : 0.0;
                vec3 c = vec3(0.045, 0.04, 0.035) * black; float a = black;
                if (burn > 0.0) {
                    float heat = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.55, 1.15, age / burn));
                    float f = noise(vUv * 4.5 + vec2(seed, -uTime * 2.6)) * 0.6 + noise(vUv * 9.0 - vec2(uTime * 1.7, seed)) * 0.4;
                    f = smoothstep(0.22, 0.85, f * 1.25 - d * d * 0.75 + 0.18) * heat;
                    vec3 fire = mix(vec3(0.85, 0.16, 0.02), vec3(1.0, 0.72, 0.22), smoothstep(0.25, 0.8, f));
                    c = mix(c, fire, f * 0.85); a = mix(a, 0.35, f * 0.85);
                }
                if (a < 0.01 && c.r < 0.01) discard;
                float fog = 1.0 - exp(-uFogDensity * uFogDensity * vFog * vFog);
                gl_FragColor = vec4(mix(c, uFog * a, fog), a);
            }`,
    }), MAX);
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 1; m.count = 0; m.name = 'marks';
    gfxRoot.add(m);
    return [m, life];
});

let time = 0, next = 0, until = 0, first = true;
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export function mark(x, y, z, radius, { burn = 0, stay = 30, normal = null } = {}) {
    _y.copy(normal ?? _y.set(0, 1, 0));
    const turn = fxRandom() * 6.283;
    _x.set(Math.cos(turn), 0, Math.sin(turn)); _x.addScaledVector(_y, -_x.dot(_y)).normalize(); _z.crossVectors(_x, _y);
    _m.makeBasis(_x.multiplyScalar(radius), _y, _z.multiplyScalar(radius)).setPosition(x, y, z);
    mesh.setMatrixAt(next, _m); data.setXYZW(next, time, burn, stay, fxRandom() * 40);
    mesh.instanceMatrix.needsUpdate = data.needsUpdate = true;
    mesh.count = Math.max(mesh.count, next + 1);
    until = Math.max(until, time + burn + stay);
    next = (next + 1) % MAX;
}
export function clearMarks() { until = 0; mesh.count = next = 0; }
/** Per simulated step. */
export function updateMarks(dt) { time += dt / 60; if (time > until) { if (mesh.count) clearMarks(); if (time > 600) time = until = 0; } }
/** Per drawn frame. */
export function drawMarks() {
    mesh.visible = (mesh.count > 0 && !colorModeEnabled()) || first; // the first picture compiles the shader
    first = false;
    uniforms.uTime.value = time; uniforms.uFog.value.copy(scene.fog.color); uniforms.uFogDensity.value = scene.fog.density;
}
export const markStats = () => ({ marks: mesh.count });
