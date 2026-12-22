/**
 * Particles: fireballs, smoke, sparks, spray, shock rings — all in one draw call.
 *
 * A particle is written once, when it is born, and never touched again: the vertex shader works out where it is, how
 * big and what colour from its age. So a hundred puffs cost the CPU nothing per frame, and only the few newborn ones
 * are uploaded. The buffer is a ring; when it is full the oldest particle makes way.
 *
 *   emit(kind, x, y, z, { ... })   one particle (PUFF, FIRE, SPARK, GLOW, RING)
 *   explosion(p, size)             flash, fireball, smoke, sparks, a shock ring on the ground or spray on the sea
 *   and small ones: missileTrail, flameLick, muzzle, sparkle, flare, vapour
 *
 * Time is the simulation's (updateParticles(dt) in 60 fps frames), so everything hangs still while the game is paused.
 * Randomness is private (core/offSeed.js): an explosion never changes what the seeded map stream gives next.
 */
import { waterLevel } from '../config.js';
import { gfxRoot, scene } from '../core/scene.js';
import { fxRandom, fxRange, offSeed } from '../core/offSeed.js';
import { quality } from '../core/quality.js';
import { colorModeEnabled } from './colorMode.js';
import { heightAt } from '../world/terrain.js';

export const PUFF = 0, FIRE = 1, SPARK = 2, GLOW = 3, RING = 4;
const MAX = 3072, STRIDE = 20;

const buffer = new Float32Array(MAX * STRIDE);
const uniforms = { uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uFogDensity: { value: 0 } };
let data = null, geo = null, mesh = null; // made off the seeded stream when this module loads
offSeed(() => {
    data = new THREE.InstancedInterleavedBuffer(buffer, STRIDE, 1);
    data.setUsage(THREE.DynamicDrawUsage);
    geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, size, at] of [['aPos', 4, 0], ['aVel', 4, 4], ['aLook', 4, 8], ['aColor', 4, 12], ['aMove', 4, 16]]) geo.setAttribute(name, new THREE.InterleavedBufferAttribute(data, size, at));
    geo.instanceCount = 0;
    mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        // premultiplied colour: a particle that glows adds light, one that smokes covers, in the same draw call
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
        vertexShader: /* glsl */`
            attribute vec4 aPos;    // birthplace, birth time (s)
            attribute vec4 aVel;    // velocity (units/s), lifetime (s)
            attribute vec4 aLook;   // size at birth, size at death, turn, kind
            attribute vec4 aColor;  // colour, opacity
            attribute vec4 aMove;   // drag, gravity (units/s²), glow 0…1, seed
            uniform float uTime;
            varying vec2 vUv; varying vec4 vColor; varying vec4 vInfo; varying float vFog;
            void main() {
                float age = uTime - aPos.w, t = age / aVel.w, kind = aLook.w;
                if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
                float reach = aMove.x > 0.001 ? (1.0 - exp(-aMove.x * age)) / aMove.x : age;
                vec3 at = aPos.xyz + aVel.xyz * reach + vec3(0.0, -0.5 * aMove.y * age * age, 0.0);
                float size = mix(aLook.x, aLook.y, 1.0 - pow(1.0 - t, 2.5));
                vUv = position.xy; vColor = aColor; vInfo = vec4(t, kind, aMove.z, aMove.w);
                vec4 mv = viewMatrix * vec4(at, 1.0);
                if (kind > 3.5) mv = viewMatrix * vec4(at + vec3(position.x, 0.0, -position.y) * size, 1.0);    // a ring lies flat
                else if (kind > 1.5 && kind < 2.5) {                                                              // a spark is drawn out along its flight
                    vec3 v = aVel.xyz * exp(-aMove.x * age) - vec3(0.0, aMove.y * age, 0.0);
                    vec2 d = (viewMatrix * vec4(v, 0.0)).xy; float l = length(d); d = l > 0.001 ? d / l : vec2(0.0, 1.0);
                    mv.xy += d * position.y * size * (1.0 + min(l * 0.09, 7.0)) + vec2(-d.y, d.x) * position.x * size;
                } else {
                    float a = aLook.z * (1.0 + t * 0.6), c = cos(a), s = sin(a);
                    mv.xy += mat2(c, s, -s, c) * position.xy * size;
                }
                vFog = -mv.z;
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uFog; uniform float uFogDensity;
            varying vec2 vUv; varying vec4 vColor; varying vec4 vInfo; varying float vFog;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
            void main() {
                float t = vInfo.x, kind = vInfo.y, d = length(vUv), a, glow = vInfo.z;
                vec3 c = vColor.rgb;
                if (d > 1.0 && kind < 3.5) discard;
                if (kind < 1.5) {
                    // Smoke and fire: a soft ball with a billowing edge, lit from above; fire cools as it ages
                    float n = noise(vUv * 2.3 + vInfo.w) * 0.65 + noise(vUv * 5.1 - vInfo.w) * 0.35;
                    a = smoothstep(1.0, 0.35, d + (n - 0.5) * 0.9);
                    if (kind > 0.5) {
                        float heat = clamp(1.15 - t * 1.1 + (n - 0.5) * 0.7 - d * 0.35, 0.0, 1.0);
                        c = mix(vec3(0.16, 0.12, 0.11), vec3(0.95, 0.27, 0.05), smoothstep(0.05, 0.4, heat));
                        c = mix(c, vec3(1.0, 0.72, 0.22), smoothstep(0.35, 0.68, heat));
                        c = mix(c, vec3(1.0, 0.97, 0.82), smoothstep(0.65, 1.0, heat));
                        glow = smoothstep(0.25, 0.7, heat) * 0.75;
                        a *= 1.0 - smoothstep(0.55, 1.0, t);
                    } else {
                        c *= 0.72 + 0.4 * n + 0.18 * vUv.y;
                        a *= smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.3, 1.0, t));
                    }
                } else if (kind < 2.5) { a = smoothstep(1.0, 0.0, abs(vUv.x)) * smoothstep(1.0, 0.2, abs(vUv.y)) * (1.0 - t * t); }
                else if (kind < 3.5) { a = pow(1.0 - d, 2.2) * (1.0 - t); }
                else { float r = d * 1.02; a = smoothstep(0.62, 0.92, r) * smoothstep(1.0, 0.93, r) * (1.0 - t) * (0.7 + 0.3 * noise(vUv * 6.0)); }
                a *= vColor.a;
                if (a < 0.004) discard;
                float fog = 1.0 - exp(-uFogDensity * uFogDensity * vFog * vFog);
                c = mix(c, uFog, fog * (1.0 - glow));
                gl_FragColor = vec4(c * a, a * (1.0 - glow));
            }`,
    }));
    mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; mesh.name = 'particles';
    gfxRoot.add(mesh);
});

let next = 0, lastDeath = 0, time = 0, full = false;
let from = MAX, to = -1; // slots written since the last upload
/**
 * One particle. v: velocity (units/s) · life (s) · s0, s1: radius at birth and death · color [r, g, b] · a: opacity ·
 * drag (1/s) · g: gravity (units/s²; below 0 rises) · glow: 0 covers what is behind it, 1 adds light.
 */
export function emit(kind, x, y, z, { vx = 0, vy = 0, vz = 0, life = 1, s0 = 1, s1 = s0, color = WHITE, a = 1, drag = 0, g = 0, glow = 0 } = {}, delay = 0) {
    const o = next * STRIDE, b = buffer;
    b[o] = x; b[o + 1] = y; b[o + 2] = z; b[o + 3] = time + delay;
    b[o + 4] = vx; b[o + 5] = vy; b[o + 6] = vz; b[o + 7] = life;
    b[o + 8] = s0; b[o + 9] = s1; b[o + 10] = fxRandom() * 6.283; b[o + 11] = kind;
    b[o + 12] = color[0]; b[o + 13] = color[1]; b[o + 14] = color[2]; b[o + 15] = a;
    b[o + 16] = drag; b[o + 17] = g; b[o + 18] = glow; b[o + 19] = fxRandom() * 50;
    from = Math.min(from, next); to = Math.max(to, next);
    lastDeath = Math.max(lastDeath, time + delay + life);
    if (++next === MAX) { next = 0; full = true; }
}

/** Per simulated frame: time passes. */
export function updateParticles(dt) { time += dt / 60; }
/** Per drawn frame: send the newborn ones to the GPU. */
export function drawParticles() {
    const alive = time < lastDeath;
    mesh.visible = alive && !colorModeEnabled(); // colour lines draw every mesh with one plain material: no billboards
    if (!alive && time > 600) { time = lastDeath = 0; } // nobody alive: start the clock over, a float in the shader stays exact
    if (!alive) { next = 0; full = false; geo.instanceCount = 0; from = MAX; to = -1; return; }
    uniforms.uTime.value = time;
    uniforms.uFog.value.copy(scene.fog.color); uniforms.uFogDensity.value = scene.fog.density;
    geo.instanceCount = full ? MAX : next;
    if (to >= from) {
        data.clearUpdateRanges(); data.addUpdateRange(from * STRIDE, (to - from + 1) * STRIDE);
        data.needsUpdate = true;
        from = MAX; to = -1;
    }
}
export const particleStats = () => ({ alive: time < lastDeath, slots: full ? MAX : next, visible: mesh.visible });

// --- Recipes ------------------------------------------------------------------------------------------------------------
const WHITE = [1, 1, 1], SOOT = [0.2, 0.19, 0.18], SMOKE = [0.36, 0.34, 0.33], ASH = [0.42, 0.41, 0.4], EMBER = [1, 0.62, 0.2], FLASH = [1, 0.9, 0.65], SPRAY = [0.86, 0.94, 0.97], DUST = [0.55, 0.49, 0.38], HOT = [1, 0.75, 0.35];
/** A random direction, `up` of it lifted towards the sky, times `speed`: written into _d. */
const _d = { x: 0, y: 0, z: 0 };
function scatter(speed, up = 0) {
    const a = fxRandom() * 6.283, y = fxRange(-1, 1) * (1 - up) + up * fxRandom(), h = Math.sqrt(Math.max(0, 1 - y * y));
    _d.x = Math.cos(a) * h * speed; _d.y = y * speed; _d.z = Math.sin(a) * h * speed;
    return _d;
}
const many = n => Math.max(1, Math.round(n * quality().particles));

/** An explosion at `p`; `size` as in createExplosion (1: a unit destroyed, 0.3: a bullet's impact, 1.8: a missile). */
export function explosion(p, size = 1) {
    const { x, y, z } = p;
    if (size < 0.5) { impact(p, size); return; }
    const R = 13 * Math.pow(size, 0.75), ground = Math.max(heightAt(x, z), waterLevel), low = y - ground < R * 0.8, sea = low && ground <= waterLevel + 0.01;
    emit(GLOW, x, y, z, { life: 0.2, s0: R * 1.1, s1: R * 2.4, color: FLASH, glow: 1 });
    emit(GLOW, x, y, z, { life: 0.75, s0: R * 2, s1: R * 1.4, color: EMBER, a: 0.4, glow: 1 });
    for (let i = many(9 + 7 * size); i > 0; i--) { // the fireball
        const v = scatter(R * fxRange(0.7, 2.2), low ? 0.55 : 0.1), s = R * fxRange(0.28, 0.5);
        emit(FIRE, x + v.x * 0.06, y + v.y * 0.06, z + v.z * 0.06, { vx: v.x, vy: v.y + R * 0.3, vz: v.z, drag: 3.2, life: fxRange(0.75, 1.45), s0: s * 0.5, s1: s * 1.6, a: 0.95 }, fxRandom() * 0.08);
    }
    for (let i = many(5 + 4 * size); i > 0; i--) { // the smoke it leaves
        const v = scatter(R * fxRange(0.3, 1.1), 0.5), s = R * fxRange(0.35, 0.6);
        emit(PUFF, x + v.x * 0.25, y + v.y * 0.25, z + v.z * 0.25, { vx: v.x, vy: v.y + R * 0.35, vz: v.z, drag: 1.6, g: -1.2, life: fxRange(1.6, 3.4), s0: s * 0.7, s1: s * 2.4, color: i % 3 ? SMOKE : ASH, a: 0.34 }, 0.4 + fxRandom() * 0.4);
    }
    for (let i = many(12 + 12 * size); i > 0; i--) { // sparks and burning scraps
        const v = scatter(R * fxRange(2.5, 6.5), 0.4);
        emit(SPARK, x, y, z, { vx: v.x, vy: v.y, vz: v.z, drag: 1.1, g: 26, life: fxRange(0.5, 1.4), s0: fxRange(0.22, 0.5), s1: 0.05, color: HOT, glow: 1 });
    }
    if (sea) {
        for (let i = many(16 * size); i > 0; i--) { // a column of water
            const a = fxRandom() * 6.283, r = R * 0.35 * fxRandom(), up = R * fxRange(1.6, 3.6);
            emit(PUFF, x + Math.cos(a) * r, ground, z + Math.sin(a) * r, { vx: Math.cos(a) * r * 1.4, vy: up, vz: Math.sin(a) * r * 1.4, drag: 0.6, g: up * 1.25, life: fxRange(1.1, 1.9), s0: R * 0.12, s1: R * 0.42, color: SPRAY, a: 0.8 });
        }
        emit(RING, x, waterLevel + 0.4, z, { life: 1.6, s0: R * 0.4, s1: R * 3, color: SPRAY, a: 0.7 });
    } else if (low) {
        emit(RING, x, y + 0.6, z, { life: 0.5, s0: R * 0.4, s1: R * 3.2, color: HOT, a: 0.6, glow: 0.8 });
        for (let i = many(10 * size); i > 0; i--) { // dust thrown out along the ground
            const a = fxRandom() * 6.283, v = R * fxRange(1.2, 2.6);
            emit(PUFF, x + Math.cos(a) * R * 0.3, ground + 1, z + Math.sin(a) * R * 0.3, { vx: Math.cos(a) * v, vy: R * 0.12, vz: Math.sin(a) * v, drag: 2.4, life: fxRange(1, 2.2), s0: R * 0.16, s1: R * 0.6, color: DUST, a: 0.5 });
        }
    }
}
/** A bullet or a splinter strikes: a wink of light, a few sparks, a puff. */
function impact({ x, y, z }, size) {
    const s = size / 0.3;
    emit(GLOW, x, y, z, { life: 0.12, s0: 1.6 * s, s1: 2.8 * s, color: FLASH, glow: 1 });
    for (let i = many(5); i > 0; i--) { const v = scatter(fxRange(8, 26), 0.3); emit(SPARK, x, y, z, { vx: v.x, vy: v.y, vz: v.z, drag: 1.5, g: 22, life: fxRange(0.2, 0.5), s0: 0.16, s1: 0.04, color: HOT, glow: 1 }); }
    emit(PUFF, x, y, z, { vy: 2, life: 0.6, s0: 0.7 * s, s1: 2.6 * s, color: ASH, a: 0.45 });
}
/** The burning exhaust and the smoke a missile leaves: call every couple of frames with its position. */
export function missileTrail({ x, y, z }) {
    emit(GLOW, x, y, z, { life: 0.12, s0: 1.5, s1: 0.8, color: EMBER, glow: 1 });
    emit(PUFF, x, y, z, { vy: 0.5, life: fxRange(1.1, 1.7), s0: 0.45, s1: 2.1, color: [0.86, 0.86, 0.88], a: 0.5 });
}
/** A tongue of flame off burning ground. */
export const flameLick = (x, y, z) => emit(FIRE, x, y, z, { vy: fxRange(4, 9), life: fxRange(0.35, 0.65), s0: fxRange(1.2, 2.2), s1: 0.8, a: 0.9 });
/** An enemy gun fires. */
export const muzzle = ({ x, y, z }) => emit(GLOW, x, y, z, { life: 0.09, s0: 1.8, s1: 3.4, color: FLASH, glow: 1 });
/** Something was picked up: `n` glints in `color` fly apart. */
export function sparkle({ x, y, z }, color, n = 12) {
    emit(GLOW, x, y, z, { life: 0.35, s0: 2, s1: 6, color, a: 0.8, glow: 1 });
    for (let i = many(n); i > 0; i--) { const v = scatter(fxRange(9, 20), 0.2); emit(GLOW, x, y, z, { vx: v.x, vy: v.y, vz: v.z, drag: 2, g: 5, life: fxRange(0.4, 0.8), s0: 0.9, s1: 0.2, color, glow: 1 }); }
}
/** A decoy flare thrown from `p` with velocity `v` (units per 60 fps frame), burning for `frames`: a bright core and the smoke it leaves on its way. */
export function flare({ x, y, z }, v, frames) {
    const life = frames / 60, vx = v.x * 60, vy = v.y * 60, vz = v.z * 60;
    emit(GLOW, x, y, z, { vx, vy, vz, g: 3, life, s0: 2.2, s1: 1, color: HOT, glow: 1 });
    emit(GLOW, x, y, z, { vx, vy, vz, g: 3, life, s0: 0.8, s1: 0.5, color: FLASH, glow: 1 });
    for (let i = 1, n = many(9); i <= n; i++) { const t = (life * 0.8 * i) / n; emit(PUFF, x + vx * t, y + vy * t - 1.5 * t * t, z + vz * t, { vy: 0.6, life: 1.4, s0: 0.5, s1: 2, color: WHITE, a: 0.3 }, t); }
}
/** Condensation torn off a wing in a hard turn. */
export const vapour = (x, y, z, a) => emit(PUFF, x, y, z, { life: 0.45, s0: 0.5, s1: 1.7, color: WHITE, a });
/** Smoke from a damaged engine, 0 (a wisp) … 1 (black). */
export const smoulder = ({ x, y, z }, k) => emit(PUFF, x, y, z, { vy: 1.5, life: 1.5 + k, s0: 0.5, s1: 2.6 + 1.5 * k, color: SOOT, a: 0.28 + 0.3 * k });
