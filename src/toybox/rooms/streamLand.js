/**
 * The ground of the stream: its bed, the banks the storm has washed bare, the wet meadow and the hills round it.
 *
 *   groundAt(x, z)   the height of the ground over the floor, from a table: what shots end in, and what everything stands on
 *   height(x, z)     the same by its sum, for the hills beyond the table
 *   edgeAt(x, z)     how far outside the shore (below 0: in the water), from the table too
 *   buildLand(group) the ground, drawn last of what is solid, for most of it is behind grass: gravel under the water with the net of light on it, mud along the edge, grass, and puddles that the sky stands in
 * Nothing three.js is built when this module loads.
 */
import { groundLevel as F } from '../../config.js';
import { quality } from '../../core/quality.js';
import { noise } from '../../world/roomKit.js';
import { turf } from './lakePaint.js';
import { SAMPLES, find, restLevel } from './streamMap.js';
import { gravel } from './streamPaint.js';
import { SKY, rippled, sunGlsl, sway } from './streamShade.js';

const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// --- A table CELL apart over the room, rougher hills beyond it ---
const CELL = 14, X0 = -1176, Z0 = -1372, NX = 169, NZ = 182;
let table = null, edges = null;
export function height(x, z, q = find(x, z)) {
    const { e } = q;
    // The level of the banks: every reach counts, the nearest by far the most
    let sum = 0, all = 0;
    for (let i = 0; i < SAMPLES.x.length; i += 6) { const d = Math.max(60, Math.hypot(x - SAMPLES.x[i], z - SAMPLES.z[i])), k = d ** -5; sum += restLevel(SAMPLES.s[i]) * k; all += k; }
    const own = restLevel(q.s), base = own + (sum / all - own) * ramp(20, 160, e);
    if (e < 0) return own - 3 - 34 * ramp(0, 46, -e) + 5 * noise(x / 26, z / 26); // the bed
    const out = Math.max(0, Math.abs(x) - 1080, Math.abs(z + 100) - 1210);
    return base - 3 + 13 * ramp(0, 16, e) + 9 * ramp(20, 120, e) * noise(x / 95 + 4, z / 95) + 5 * noise(x / 30, z / 30) * ramp(10, 40, e) + 190 * ramp(60, 1900, out) * (0.35 + noise(x / 420, z / 420));
}
function heights() {
    if (table) return table;
    const t = new Float32Array(NX * NZ); edges = new Float32Array(NX * NZ);
    for (let i = 0; i < t.length; i++) { const x = X0 + (i % NX) * CELL, z = Z0 + Math.floor(i / NX) * CELL, q = find(x, z); edges[i] = q.e; t[i] = height(x, z, q); }
    return (table = t);
}
function read(t, x, z) {
    const a = Math.max(0, Math.min(NX - 1.001, (x - X0) / CELL)), b = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / CELL)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * NX + i;
    return (t[k] * (1 - u) + t[k + 1] * u) * (1 - v) + (t[k + NX] * (1 - u) + t[k + NX + 1] * u) * v;
}
export const groundAt = (x, z) => read(heights(), x, z);
export const edgeAt = (x, z) => { heights(); return read(edges, x, z); };
/** Where the rain still stands: 0 … 1. */
const puddle = (x, z, e) => ramp(0.63, 0.72, noise(x / 74 + 9, z / 58 + 2)) * ramp(34, 60, e);

function skin() {
    const rich = quality().detail, grass = { value: turf() }, stones = gravel(); grass.value.anisotropy = stones.anisotropy = rich ? 4 : 1;
    return sway(new THREE.MeshLambertMaterial({ map: stones, vertexColors: true }), 'land', '', s => {
        Object.assign(s.uniforms, { uTurf: grass, uRipples: rippled() });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLie; varying vec2 vLie; varying vec3 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLie = aLie; vOn = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTurf, uRipples; uniform float uTime; varying vec2 vLie; varying vec3 vOn;').replace('#include <map_fragment>', /* glsl */`
            float e = vLie.x, grown = 0.0, wash = smoothstep(-5.0, 2.0, e) * (1.0 - smoothstep(4.0, 22.0, e)), pool = 0.0; vec3 ground = vec3(0.0); // (washed bare by the storm)
            if (e > -4.0) { vec3 lawn = texture2D(uTurf, vOn.xz / 165.0).rgb; grown = smoothstep(7.0, 25.0, e + (lawn.g - 0.4) * 48.0); pool = smoothstep(0.35, 0.6, vLie.y + (lawn.g - 0.45) * 0.5);
                ground = lawn${rich ? ' * (0.5 + texture2D(uTurf, vOn.zx / 710.0).rgb * vec3(1.15, 1.1, 1.2))' : ''}; }
            if (grown < 1.0) { // (where a branch begins its part is still worth nothing, so the jump in the texture's level does not show)
                vec3 stony = texture2D(map, vOn.xz / 128.0).rgb, mud = vec3(0.44, 0.34, 0.235) * (0.4 + 0.85 * stony.g); stony = mix(stony * mix(vec3(1.0), vec3(0.62, 0.7, 0.5), smoothstep(-12.0, -52.0, e)), mud, smoothstep(-26.0, 0.0, e) * 0.9);
                ${rich ? 'if (e < -16.0) { float net = texture2D(uRipples, vOn.xz * 0.0105 + uTime * vec2(0.02, 0.013)).b + texture2D(uRipples, vOn.zx * 0.0143 - uTime * vec2(0.017, 0.022)).b; stony *= 0.84 + 1.1 * pow(max(1.0 - abs(net - 1.0) * 3.2, 0.0), 3.0) * smoothstep(-16.0, -34.0, e); }' : ''}
                ground = mix(stony * (1.0 - 0.25 * wash), ground, grown); wash *= stony.g; }
            diffuseColor.rgb *= ground;`)
            .replace('#include <opaque_fragment>', /* glsl */`
            if (pool + wash > 0.01) { vec3 to = normalize(cameraPosition - vOn), dir = reflect(-to, normalize(vec3(0.02 * sin(vOn.x * 0.3 + uTime), 1.0, 0.02 * sin(vOn.z * 0.27 - uTime)))); dir.y = abs(dir.y); float f = 0.1 + 0.9 * pow(1.0 - clamp(to.y, 0.0, 1.0), 3.0), sd = max(dot(dir, ${sunGlsl()}), 0.0);
              outgoingLight = mix(outgoingLight, mix(vec3(0.2, 0.17, 0.11), ${SKY}, f) + vec3(1.0, 0.9, 0.7) * pow(sd, 200.0) * 1.5, pool * 0.9); outgoingLight += vec3(1.0, 0.88, 0.66) * (wash * 0.34 * pow(sd, 14.0)); }
            #include <opaque_fragment>`);
    });
}

export function buildLand(group) {
    const { detail, shadows } = quality(), step = detail ? 1 : 2, beyond = detail ? [24, 40, 70, 110, 170, 260, 380, 560, 700] : [40, 90, 190, 380, 700, 914];
    const line = (from, n) => { const mid = Array.from({ length: Math.floor((n - 1) / step) + 1 }, (_, i) => from + i * step * CELL), lo = [], hi = []; let a = from, b = mid.at(-1); for (const d of beyond) { a -= d; b += d; lo.unshift(a); hi.push(b); } return [...lo, ...mid, ...hi]; };
    const xs = line(X0, NX), zs = line(Z0, NZ), out = beyond.length, n = xs.length, mx = n - 2 * out, mz = zs.length - 2 * out, t = heights(), P = [], C = [], L = [], U = [], I = [[], [], [], []];
    zs.forEach((z, j) => xs.forEach((x, i) => {
        const inner = i >= out && i < out + mx && j >= out && j < out + mz, k = (j - out) * step * NX + (i - out) * step, q = inner ? null : find(x, z), e = inner ? edges[k] : q.e, far = ramp(1200, 2400, Math.hypot(x, z + 100)), m = 0.84 + 0.34 * noise(x / 110 + 3, z / 110) - 0.16 * far;
        P.push(x, F + (inner ? t[k] : height(x, z, q)), z); U.push(x / 128, z / 128); L.push(Math.max(-90, Math.min(90, e)), inner ? puddle(x, z, e) : 0); C.push(m * (1 - 0.06 * far), m, m * (1 + 0.12 * far));
        if (i < n - 1 && j < zs.length - 1) { const a = j * n + i; I[(x < 0 ? 0 : 1) + (z < 0 ? 0 : 2)].push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    }));
    const whole = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', P, 3], ['color', C, 3], ['aLie', L, 2], ['uv', U, 2]]) whole.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); whole.setIndex(I.flat()); whole.computeVertexNormals();
    const material = skin();
    I.forEach((list, k) => { const g = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(whole.attributes)) g.setAttribute(name, a); g.setIndex(list); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(k % 2 ? 1700 : -1700, F + 150, k > 1 ? 1700 : -1800), 2700); const m = new THREE.Mesh(g, material); m.receiveShadow = shadows > 0; m.renderOrder = 0.5; group.add(m); });
}
