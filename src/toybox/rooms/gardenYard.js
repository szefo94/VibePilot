/**
 * What the night garden lies in: the sky with its Milky Way, the lawn, beds along the fence, hedges, the apple tree, the house where they are still up.
 *
 *   buildYard(group)      all of it → { tv }: the material of the window behind which a television runs
 *   wear(parts, { tile, moves })     parts of the look kit (core/skins.js) in one mesh that the garden's lamps fall on; `moves`: it does not stay where it is
 *   sway(material, glsl)  let a Lambert material's vertices move by the wind, its corners lit by the lamps
 *   CHIMNEY, WINDOWS      where the smoke comes from; what the cat could look into
 *
 * Every y is measured from the grass. Beds and shrubs stand outside the field that is flown in (arena.edge): nothing here looks solid that is not.
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { BRICKS, CONCRETE, GLASS, LAMP, METAL, P, PLAIN, PLASTIC, ROCK, WOOD, ball, boxAt, brick, look, newLookMaterial, pipe, slabX, slabZ, smooth, tubeX, tubeY, turned } from '../../core/skins.js';
import { mix, noise } from '../../entities/looks/creature.js';
import { stream } from '../../world/roomKit.js';
import { lit, litGround, litOnce, night } from './gardenLight.js';
import { GARDEN, NIGHT_GARDEN, TENT } from './gardenMap.js';
import * as paint from './gardenPaint.js';

const F = groundLevel, TAU = Math.PI * 2, SIDES = [-1, 1], HALF = 1000, WHITE = 0xf2ecdc, IRON = 0x2c3038;
const HOUSE = [320, 1310]; export const CHIMNEY = [HOUSE[0] - 250, 1010, HOUSE[1] + 90];
const skins = {};
export function wear(parts, { tile = 40, moves = false } = {}) { const m = new THREE.Mesh(look(parts, { tile }), skins[moves] ??= lit(newLookMaterial(), 'look', !moves)); m.position.y = F; m.castShadow = m.receiveShadow = true; return moves ? m : litOnce(m); }
export function sway(material, glsl, key, more = null, kept = false) {
    material.onBeforeCompile = shader => { shader.uniforms.uNight = night; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${glsl}`); more?.(shader); };
    material.customProgramCacheKey = () => `garden-${key}`; return lit(material, key, kept);
}

// --- The sky --------------------------------------------------------------------------------------------------------------------------------
function sky(group) {
    const [mx, my, mz] = NIGHT_GARDEN.sky.light.sunDir, m = new THREE.Mesh(new THREE.SphereGeometry(3300, 32, 20), new THREE.ShaderMaterial({
        uniforms: { uNight: night, uMoon: { value: new THREE.Vector3(mx, my, mz).normalize() } }, side: THREE.BackSide, depthWrite: false, fog: false, defines: quality().detail ? { FINE: '' } : {},
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0); }',
        fragmentShader: /* glsl */`
            varying vec3 vDir; uniform float uNight; uniform vec3 uMoon;
            float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
            float fbm(vec2 p) { float s = 0.5 * noise(p) + 0.25 * noise(p * 2.03 + 7.0);
                #ifdef FINE
                    s += 0.125 * noise(p * 4.1 + 3.0) + 0.0625 * noise(p * 8.3 + 1.0);
                #else
                    s += 0.09;
                #endif
                return s; }
            /** Round stars, one in some of the cells of a cube's face. */
            vec3 stars(vec2 q, float face, float cells, float share, float size) {
                vec2 p = q * cells, i = floor(p), at = fract(p) - 0.5; float h = hash(i + face * 17.0); if (h > share) return vec3(0.0);
                float a = hash(i + 3.7), b = hash(i + 9.1), big = pow(hash(i + 5.3), 5.0); vec2 off = at - (vec2(a, b) - 0.5) * 0.6; float r = size * (0.7 + 1.3 * big);
                return mix(vec3(1.0, 0.82, 0.62), vec3(0.72, 0.84, 1.0), a) * smoothstep(r, r * 0.25, length(off)) * (0.45 + 0.75 * big) * (0.78 + 0.22 * sin(uNight * (1.5 + 3.0 * b) + a * 40.0));
            }
            void main() {
                vec3 d = normalize(vDir), a = abs(d); float el = d.y, up = clamp(el, 0.0, 1.0);
                vec3 col = mix(vec3(0.2, 0.27, 0.5), vec3(0.035, 0.05, 0.16), pow(up, 0.42)); col += vec3(0.24, 0.13, 0.1) * exp(-abs(el) * 13.0) * (0.55 + 0.45 * dot(normalize(d.xz + 1e-4), vec2(-0.3, -0.95)));
                vec2 q; float face; if (a.x > a.y && a.x > a.z) { q = d.yz / a.x; face = d.x > 0.0 ? 1.0 : 2.0; } else if (a.y > a.z) { q = d.xz / a.y; face = 3.0; } else { q = d.xy / a.z; face = d.z > 0.0 ? 5.0 : 6.0; }
                float clear = smoothstep(0.02, 0.22, el), sd = dot(d, uMoon);
                // The Milky Way: from behind the apple tree over the garden to the house
                vec3 pole = normalize(vec3(0.72, 0.34, 0.6)), along = normalize(cross(pole, vec3(0.0, 1.0, 0.0))), across = cross(pole, along);
                float lat = dot(d, pole), lon = atan(dot(d, across), dot(d, along)); vec2 mw = vec2(lon * 2.4, lat * 5.5); float cloud = fbm(mw * 1.7 + 11.0), rift = fbm(mw * vec2(1.5, 3.2) + 31.0);
                float band = exp(-lat * lat / 0.05) * clear * (0.35 + 1.3 * smoothstep(0.28, 0.72, cloud)), core = exp(-lat * lat / 0.012) * clear; band *= 1.0 - 0.72 * core * smoothstep(0.42, 0.62, rift);
                col += band * mix(vec3(0.16, 0.2, 0.38), vec3(0.42, 0.3, 0.4), smoothstep(0.35, 0.7, cloud) * core) * 0.85;
                vec3 st = stars(q, face, 15.0, 0.3, 0.075) * 1.5 + stars(q, face, 42.0, 0.22 + 0.3 * band, 0.12);
                #ifdef FINE
                    st += stars(q, face, 95.0, 0.1 + 0.75 * band, 0.17) * 0.65;
                #endif
                col += st * clear * (1.0 - smoothstep(0.985, 0.998, sd) * 0.8);
                // Thin cloud, silver near the moon
                vec2 cp = d.xz / (max(el, 0.0) + 0.14) * 1.1 + vec2(uNight * 0.004, uNight * 0.002); float veil = smoothstep(0.5, 0.8, fbm(cp)) * smoothstep(0.02, 0.2, el); col = mix(col, vec3(0.22, 0.27, 0.46) + vec3(0.5, 0.5, 0.42) * pow(max(sd, 0.0), 24.0), veil * 0.4);
                col += vec3(0.42, 0.5, 0.8) * (pow(max(sd, 0.0), 14.0) * 0.18 + pow(max(sd, 0.0), 260.0) * 0.5);
                // The moon, with its seas and a shadow on its rim
                vec3 mr = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), mu = cross(mr, uMoon); vec2 mp = vec2(dot(d, mr), dot(d, mu)) / 0.074; float ml = length(mp);
                if (sd > 0.0 && ml < 1.03) { float seas = smoothstep(0.42, 0.66, fbm(mp * 1.5 + 5.0)), pits = smoothstep(0.62, 0.8, noise(mp * 7.0 + 2.0)); float round = sqrt(max(0.0, 1.0 - ml * ml)), day = smoothstep(-0.25, 0.5, dot(vec3(mp, round), normalize(vec3(0.5, 0.35, 0.8)))); vec3 face2 = mix(vec3(1.0, 0.97, 0.86), vec3(0.7, 0.71, 0.74), seas * 0.75) * (1.0 - pits * 0.12) * (0.5 + 0.5 * day) * (0.82 + 0.18 * round); col = mix(col, face2, smoothstep(1.03, 0.98, ml)); }
                // Now and then one falls
                float n = floor(uNight / 7.0), t = fract(uNight / 7.0) * 9.0; if (t < 1.0 && el > 0.1) { float az = atan(d.z, d.x), from = hash(vec2(n, 3.0)) * 5.6 - 2.8, y0 = 0.45 + 0.35 * hash(vec2(n, 8.0)); vec2 p = vec2(az - from, el - y0), dir = normalize(vec2(0.8, -0.55)); float s = dot(p, dir), o = abs(dot(p, vec2(-dir.y, dir.x))), head = t * 0.5; col += vec3(0.9, 0.95, 1.0) * smoothstep(0.0035, 0.0, o) * smoothstep(head - 0.16, head, s) * step(s, head) * (1.0 - t) * 1.6; }
                // Two ranges of hills, and a village on the nearer one
                vec2 ring = normalize(d.xz + 1e-4); float far = 0.03 + 0.055 * fbm(ring * 2.3 + 7.0), nearer = 0.012 + 0.045 * fbm(ring * 5.0 + 31.0);
                col = mix(col, vec3(0.13, 0.17, 0.34), smoothstep(far + 0.002, far - 0.002, el)); col = mix(col, vec3(0.055, 0.085, 0.17), smoothstep(nearer + 0.0015, nearer - 0.0015, el));
                float deg = atan(d.z, d.x) * 90.0; vec2 cell = vec2(floor(deg), floor(el * 90.0)); float lamp = step(0.86, hash(cell)) * step(el, nearer - 0.006) * step(0.002, el) * smoothstep(0.3, 0.55, noise(vec2(deg * 0.07, 2.0))); col += vec3(1.0, 0.72, 0.36) * lamp * smoothstep(0.34, 0.05, length(vec2(fract(deg), fract(el * 90.0)) - 0.5)) * 1.4;
                gl_FragColor = vec4(col + (hash(gl_FragCoord.xy * 0.01) - 0.5) * 0.008, 1.0);
            }`,
    })); m.renderOrder = -2; m.frustumCulled = false; m.name = 'sky'; group.add(m);
}

// --- The ground -------------------------------------------------------------------------------------------------------------------------------
function ground(group) {
    const lawn = paint.lawn(), map = paint.ground(HALF); lawn.colorSpace = THREE.NoColorSpace;
    const m = new THREE.MeshLambertMaterial({ map: lawn });
    m.onBeforeCompile = shader => {
        shader.uniforms.uMap = { value: map }; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;'); litGround(shader);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uMap;').replace('#include <map_fragment>', /* glsl */`
            vec2 on = vAt.xz / ${(2 * HALF).toFixed(1)} + 0.5; vec3 far = texture2D(map, vAt.zx / 1510.0).rgb, c = texture2D(map, vAt.xz / 330.0).rgb; c *= mix(vec3(1.0), far * vec3(2.6, 1.9, 3.4), 0.45);
            vec4 m = texture2D(uMap, on); float inside = step(max(abs(on.x - 0.5), abs(on.y - 0.5)), 0.4999), lamplit = m.b * inside, lum = dot(c, vec3(0.5)); vec3 grain = texture2D(map, vAt.zx / 97.0).rgb;
            c = mix(c, vec3(0.3, 0.23, 0.17) * (0.4 + 1.5 * grain.g), smoothstep(0.3, 0.8, m.g * inside + (0.3 - lum) * 0.8));
            diffuseColor.rgb *= mix(vec3(dot(c, vec3(0.33))), c, 1.02) * vec3(0.5, 0.55, 0.53) * mix(1.0, m.r * 1.75, inside);`);
    };
    m.customProgramCacheKey = () => 'garden-ground';
    const lie = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400).rotateX(-Math.PI / 2), m); lie.position.y = F; lie.receiveShadow = true; group.add(lie);
}

/** What the lawn is worth at x, z for a tuft: 0 where something lies, more where the mower does not come. */
function wild(x, z) {
    const [bx, bz, bw, bd] = GARDEN.blanket, [px, pz, pr] = GARDEN.pool; if (Math.abs(x - bx) < bw / 2 + 6 && Math.abs(z - bz) < bd / 2 + 6) return 0; if (Math.hypot(x - px, z - pz) < pr + 2 || Math.hypot(x + 300, z - 530) < 66) return 0; if (Math.abs(x - TENT.x) < TENT.half && Math.abs(z - TENT.z) < TENT.len / 2 + 20) return 0; if (z > 320 && Math.abs(x - 330 - 40 * Math.sin((z - 330) / 78 * 0.9)) < 52) return 0;
    let near = Math.max(0, (Math.abs(x) - 790) / 70, (Math.abs(z) - 740) / 70); for (const s of NIGHT_GARDEN.arena.solids) { if (s.k === 'sph' || s.id.startsWith('tent') || s.id === 'barn' || s.id === 'basket') continue; const cx = s.cx ?? s.c?.[0] ?? (s.min[0] + s.max[0]) / 2, cz = s.cz ?? s.c?.[2] ?? (s.min[2] + s.max[2]) / 2, dx = Math.max(0, Math.abs(x - cx) - (s.r ?? (s.max ? (s.max[0] - s.min[0]) / 2 : 14))), dz = Math.max(0, Math.abs(z - cz) - (s.r ?? (s.max ? (s.max[2] - s.min[2]) / 2 : 14))); near = Math.max(near, 0.9 - Math.hypot(dx, dz) / 20); } return 0.12 + Math.min(1, near);
}
function grass(group) {
    const r = stream(31), pos = [], nor = [], col = []; for (let i = 0; i < 7; i++) { const a = r(0, TAU), x = r(-5, 5), z = r(-5, 5), h = r(9, 15), dx = Math.cos(a) * 1.1, dz = Math.sin(a) * 1.1; pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + r(-5, 5), h, z + r(-5, 5)); col.push(0.4, 0.44, 0.4, 0.4, 0.44, 0.4, 1.15, 1.12, 1); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
    const m = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; transformed *= 1.0 - smoothstep(800.0, 1100.0, distance(foot, cameraPosition)); float lean = position.y * position.y * 0.005; transformed.x += lean * (0.6 * sin(uNight * 1.1 + foot.x * 0.012 + foot.z * 0.02) + 0.25 * sin(uNight * 3.3 + foot.z * 0.2)); transformed.z += lean * 0.5 * sin(uNight * 0.9 + foot.z * 0.03);', 'grass', shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); }, true);
    const squares = Array.from({ length: 16 }, () => []), count = Math.round(17000 * quality().trees ** 1.5); for (let i = 0; i < count; i++) { const e = i % 3, u = r(-880, 880), v = r(-840, 840), side = i % 2 ? 1 : -1, x = e === 1 ? side * r(800, 892) : u, z = e === 2 ? side * r(752, 844) : v, w = wild(x, z); if (r() > w * 1.1) continue; squares[Math.min(3, Math.floor((x + 900) / 450)) + 4 * Math.min(3, Math.floor((z + 860) / 430))].push([x, z, (0.5 + 0.35 * r()) * (1 + 1.5 * Math.max(0, w - 0.2)), r(0.1, 0.17), r(0.19, 0.28), r(0.08, 0.13)]); }
    for (const s of NIGHT_GARDEN.arena.solids) if (['cyl', 'ybox'].includes(s.k) && s.y0 <= F + 1 && s.id !== 'pool') for (let i = 0; i < 26 * quality().trees; i++) { const a = r(0, TAU), q = s.r + r(1, 9), x = s.cx + Math.cos(a) * q, z = s.cz + Math.sin(a) * q; squares[Math.max(0, Math.min(3, Math.floor((x + 900) / 450))) + 4 * Math.max(0, Math.min(3, Math.floor((z + 860) / 430)))].push([x, z, r(0.7, 1.4), r(0.1, 0.17), r(0.19, 0.28), r(0.08, 0.13)]); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color();
    for (const list of squares) if (list.length) { const mesh = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, z, s, a, b, c], i) => { mesh.setMatrixAt(i, M.compose(V.set(x, F - 0.5, z), Q.setFromAxisAngle(Y, i * 2.4), Z.set(s, s, s))); mesh.setColorAt(i, C.setRGB(a, b, c)); }); mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.geometry = g.clone(); group.add(litOnce(mesh)); }
}

// --- Beds, fence and path ------------------------------------------------------------------------------------------------------------------------
/** A flower: petals round an eye, looking to where `ry` turns +z, and a little up. Flat, for there are hundreds. */
const flower = (x, y, z, q, color, eye, n = 6, ry = 0) => [...Array.from({ length: n }, (_, k) => P(new THREE.CircleGeometry(q * 0.52, 5).scale(1.2, 0.9, 1).rotateY(-0.35).translate(q * 0.62, 0, 0).rotateZ(k / n * TAU).rotateX(-0.35).rotateY(ry).translate(x, y, z), color, PLAIN)), P(new THREE.ConeGeometry(q * 0.36, q * 0.2, 6, 1, true).rotateX(Math.PI / 2 - 0.35).rotateY(ry).translate(x, y, z), eye, PLAIN)];
/** A leaf l long from x, y, z towards `a`, rising by `lift`, seen from both sides. */
const leaf = (x, y, z, l, a, lift, color) => { const g = new THREE.BufferGeometry(), w = l * 0.32, d = l * 0.07; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, w, d, l * 0.5, 0, 0, l * 0.5, 0, 0, 0, 0, 0, l * 0.5, -w, d, l * 0.5, w, d, l * 0.5, 0, -d, l, 0, 0, l * 0.5, 0, 0, l * 0.5, 0, -d, l, -w, d, l * 0.5].flatMap((v, i, all) => (i % 9 === 0 ? all.slice(i, i + 9) : [])), 3)); const back = g.clone(), q = back.attributes.position; for (let i = 0; i < q.count; i += 3) { const v = [q.getX(i), q.getY(i), q.getZ(i)]; q.setXYZ(i, q.getX(i + 1), q.getY(i + 1), q.getZ(i + 1)); q.setXYZ(i + 1, ...v); } return [g, back].map(o => { o.rotateX(-lift).rotateY(a).translate(x, y, z).computeVertexNormals(); return P(o, color, PLAIN); }); };
function beds(out) {
    const r = stream(12), GREEN = [0x3f7038, 0x4f8442, 0x35602f], turn = (x, z) => Math.atan2(-x * 0.6, -z);
    const hollyhock = (x, z, h, c) => { const ry = turn(x, z); out.push(P(pipe([[x, 0, z], [x + 2, h * 0.5, z], [x - 1, h, z]], t => 1.9 - 1.2 * t, 4, 3), GREEN[0], PLAIN)); for (let i = 0; i < 5; i++) out.push(...leaf(x, 6 + i * h * 0.07, z, 24 - i * 2.5, i * 2.4, 0.4, GREEN[i % 3])); for (let i = 0; i < 9; i++) { const y = h * (0.34 + 0.066 * i), a = ry + (i % 3 - 1) * 0.8, q = 7.4 - i * 0.55; if (i < 7) out.push(...flower(x + Math.sin(a) * 4, y, z + Math.cos(a) * 4, q, mix(c, 0xffffff, i * 0.04), 0xf0dc8a, 5, a)); else out.push(P(ball(2.4 - (i - 7) * 0.6, 1, 1.2, 1, 6, 5).translate(x, y, z), GREEN[1], PLAIN)); } }; // (malwy)
    const clump = (x, z, c, eye, h, n) => { for (let i = 0; i < n; i++) { const a = r(0, TAU), q = r(2, 13), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, y = h * r(0.7, 1); out.push(P(pipe([[x + Math.cos(a) * q * 0.4, 0, z + Math.sin(a) * q * 0.4], [X, y, Z]], 0.6, 3, 1, false), GREEN[i % 3], PLAIN), ...flower(X, y, Z, r(3.6, 5), c, eye, 6, turn(x, z) + r(-0.6, 0.6))); } for (let i = 0; i < 6; i++) out.push(...leaf(x, 1, z, r(12, 18), i * 1.05, 0.5, GREEN[i % 3])); };
    const lavender = (x, z) => { for (let i = 0; i < 15; i++) { const a = r(0, TAU), q = r(3, 15), h = r(22, 32); out.push(P(pipe([[x, 0, z], [x + Math.cos(a) * q * 0.6, h * 0.6, z + Math.sin(a) * q * 0.6], [x + Math.cos(a) * q, h, z + Math.sin(a) * q]], t => (t > 0.6 ? 1.9 : 0.5), 3, 4, false), smooth(p => (p[1] > h * 0.58 ? 0x8a6ad0 : 0x5a7a52)), PLAIN)); } };
    const cabbage = (x, z, c) => { for (let i = 0; i < 7; i++) out.push(P(new THREE.SphereGeometry(1, 5, 3, 0, Math.PI).scale(10 + i % 3 * 2, 9, 5).translate(0, 7, 7 + (i % 2) * 3).rotateX(0.24).rotateY(i * 0.9).translate(x, 0, z), i % 2 ? c : mix(c, 0xd8ecc0, 0.3), PLAIN)); out.push(P(ball(9, 1, 0.9, 1, 7, 5).translate(x, 9, z), mix(c, 0xe4f2cc, 0.5), PLAIN)); };
    const sunflower = (x, z, h) => { const ry = turn(x, z); out.push(P(pipe([[x, 0, z], [x, h * 0.7, z], [x + Math.sin(ry) * 5, h, z + Math.cos(ry) * 5], [x + Math.sin(ry) * 13, h - 3, z + Math.cos(ry) * 13]], 2.1, 5, 6), GREEN[0], PLAIN)); for (let i = 0; i < 6; i++) out.push(...leaf(x, h * (0.2 + i * 0.1), z, 24, i * 2.3, 0.2, GREEN[i % 3])); const head = [P(turned([[0, -2], [13, -1], [13.5, 1.4], [0, 3]], 16).rotateX(Math.PI / 2), 0x4a2f1c, ROCK)]; for (let i = 0; i < 18; i++) head.push(P(new THREE.CircleGeometry(1, 5).scale(3, 7.4, 1).rotateX(-0.2).translate(0, 18, 0).rotateZ(i / 18 * TAU), i % 2 ? 0xf0b428 : 0xe09a1c, PLAIN)); for (const o of head) out.push({ ...o, geo: o.geo.rotateX(0.62).rotateY(ry).translate(x + Math.sin(ry) * 14, h - 5, z + Math.cos(ry) * 14) }); }; // asleep, their heads down
    const POSY = [[0xf4f0e4, 0xf0c440], [0xe88ab0, 0xf4e2a0], [0x9a86e8, 0xf6e6a8], [0xf0c848, 0xa8622a], [0xe2604a, 0xf4d470]];
    for (let i = 0; i < 40; i++) { const x = -850 + i * 43.6; for (const s of SIDES) { const z = s * 822; if (s > 0 && Math.abs(x - 350) < 90) continue; const k = (i * 7 + (s > 0 ? 3 : 0)) % 10; if (k < 3) hollyhock(x, z + s * 6, r(104, 138), [0xd8486a, 0xf0a0b8, 0x8a2f58, 0xf4ead2][(i + k) % 4]); else if (k < 5) lavender(x, z); else if (k === 5 && s < 0) sunflower(x, z + s * 6, r(120, 146)); else clump(x, z, ...POSY[(i + k) % 5], r(18, 30), 6); } }
    for (let i = 0; i < 34; i++) { const z = -790 + i * 47; clump(-868, z, ...POSY[(i * 3) % 5], r(16, 30), 5); if (i % 5) cabbage(868, z, i % 2 ? 0x6a9a5a : 0x7a5a8a); else sunflower(872, z, r(116, 140)); }
}
function fence(out) {
    const r = stream(5), X = 900, Z = 850;
    for (const [n, at] of [[44, i => [-X + i * 41.9, -Z, 0]], [44, i => [-X + i * 41.9, Z, 0]], [41, i => [-X, -Z + i * 42.5, 1]], [41, i => [X, -Z + i * 42.5, 1]]]) for (let i = 0; i < n; i++) { const [x, z, ry] = at(i); if (z === Z && x > 300 && x < 420) continue; const h = 94 + r(-4, 4), base = mix(WHITE, 0xc8c0a8, r()), worn = smooth(p => mix(base, 0x7c7460, Math.max(0, 0.6 - p[1] / 40) * 0.8 + Math.max(0, noise([p[0] * 3, p[1] * 0.4, p[2] * 3], 9) - 0.45) * 0.9)); out.push(P(slabZ([[-13, 0], [13, 0], [13, h - 14], [7, h - 4], [0, h], [-7, h - 4], [-13, h - 14]], 5, 1).rotateZ(r() < 0.06 ? r(-0.09, 0.09) : r(-0.015, 0.015)).rotateY(ry * Math.PI / 2).translate(x, 0, z), worn, WOOD)); if (i % 5 === 0) out.push(P(brick(10, 100, 10, 0, 50, ry || z < 0 ? -8 : 8, 1.4).rotateY(ry * Math.PI / 2).translate(x + (ry && x > 0 ? 16 : 0), 0, z), 0xb8ae94, WOOD)); }
    for (const y of [26, 68]) for (const s of SIDES) { if (s < 0) out.push(P(boxAt(2 * X, 9, 5, 0, y, s * (Z + 5)), 0xcfc6ac, WOOD)); else out.push(P(boxAt(1200, 9, 5, -300, y, Z + 5), 0xcfc6ac, WOOD), P(boxAt(480, 9, 5, 660, y, Z + 5), 0xcfc6ac, WOOD)); out.push(P(boxAt(5, 9, 2 * Z, s * (X + 5), y, 0), 0xcfc6ac, WOOD)); }
    // The gate stands open under an arch of roses
    for (const s of SIDES) { const x = 360 + s * 66; out.push(P(brick(11, 190, 11, x, 95, Z + 4, 2), WHITE, WOOD), P(brick(11, 190, 11, x, 95, Z + 44, 2), WHITE, WOOD)); for (let i = 0; i < 6; i++) out.push(P(boxAt(3, 3, 42, x, 30 + i * 28, Z + 24), WHITE, WOOD)); } for (const z of [Z + 4, Z + 44]) out.push(P(pipe(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [360 + Math.cos(a) * 66, 188 + Math.sin(a) * 44, z]; }), 4.4, 6, 20), WHITE, WOOD));
    for (let i = 0; i < 6; i++) out.push(P(boxAt(8, 76 + 8 * Math.sin((i + 0.5) / 6 * Math.PI), 4, 10 + i * 17, 44, 0).rotateY(-1.2).translate(296, 0, Z + 8), 0x4f8a88, WOOD)); for (const y of [24, 66]) out.push(P(boxAt(104, 7, 4, 52, y, 3).rotateY(-1.2).translate(296, 0, Z + 8), 0x3f7674, WOOD));
    // Stones to the house
    for (let i = 0; i < 9; i++) out.push(P(turned([[0, 3.4], [24, 3.6], [33, 2.6], [37, -2]], 11).scale(1.24, 1, r(0.86, 1)).rotateY(i * 1.3).translate(330 + 40 * Math.sin(i * 0.9), 0, 330 + i * 78), smooth(p => mix(0x9a9a9c, 0x5f7050, 0.3 + 0.7 * noise(p, 16))), ROCK));
}

// --- Leaves on a ball: hedges, poplars, roses and the apple tree ---------------------------------------------------------------------------------------
function crowns(group, blobs) {
    const r = stream(43), pos = [], nor = [], uv = [], v = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), high = quality().shadows, N = high ? 42 : 24, wide = high ? 0.48 : 0.62;
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y); v.set(Math.cos(a) * q, y, Math.sin(a) * q); t.set(r(-1, 1), r(-1, 1), r(-1, 1)).addScaledVector(v, -0.6 * t.dot(v)).normalize(); b.crossVectors(v, t).normalize(); for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = v.clone().multiplyScalar(0.8).addScaledVector(t, e * wide).addScaledVector(b, f * wide); pos.push(...p); p.normalize().lerp(v, 0.4).normalize(); nor.push(...p); uv.push((e + 1) / 2, (f + 1) / 2); } }
    const card = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) card.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    const m = sway(new THREE.MeshLambertMaterial({ map: paint.sprig(), alphaTest: 0.42, side: THREE.DoubleSide }), 'vec3 foot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float gust = sin(uNight * 0.7 + foot.x * 0.004) + 0.5 * sin(uNight * 1.7 + foot.z * 0.01); transformed += vec3(0.03, 0.008, 0.02) * gust + 0.01 * sin(uNight * vec3(3.1, 2.3, 2.7) + position.zxy * 9.0);', 'leaf', shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); });
    const heartOf = lit(new THREE.MeshLambertMaterial(), 'heart'), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color();
    for (const near of [true, false]) { const list = blobs.filter(o => !!o.near === near), leaves = new THREE.InstancedMesh(card, m, list.length), hearts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 1), heartOf, list.length); list.forEach((o, i) => { M.compose(v.set(o.x, F + o.y, o.z), Q.setFromEuler(E.set(i, i * 2.1, 0)), S.setScalar(o.s)); leaves.setMatrixAt(i, M); hearts.setMatrixAt(i, M); leaves.setColorAt(i, C.set(o.c)); hearts.setColorAt(i, C.multiplyScalar(0.42)); }); leaves.castShadow = near; for (const q of [leaves, hearts]) { q.receiveShadow = near; q.computeBoundingSphere(); group.add(q); } }
}
function shrubs() {
    const r = stream(6), out = [], tone = () => [0x4f8048, 0x5a8c4e, 0x44724a, 0x669654][Math.floor(r(0, 4))];
    for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = s * r(985, 1110), z = -960 + Math.floor(i / 2) * 118, k = r(80, 128); out.push({ x, y: k * 0.62, z, s: k, c: tone() }, { x: x + s * 70, y: k * 1.35, z: z + 40, s: k * 0.86, c: tone() }); } for (let i = 0; i < 19; i++) { const x = -1040 + i * 116, k = r(76, 124); out.push({ x, y: k * 0.62, z: -r(955, 1040), s: k, c: tone() }); if (i % 2) out.push({ x: x + 30, y: k * 1.4, z: -1080, s: k * 0.9, c: tone() }); } for (let i = 0; i < 7; i++) { const x = -980 + i * 118, k = r(76, 110); out.push({ x, y: k * 0.62, z: r(950, 1010), s: k, c: tone() }); }
    for (const [x, z, h] of [[-720, -1220, 1], [-850, -1160, 0.86], [790, -1230, 1.05], [905, -1170, 0.84], [-560, 1240, 1], [-700, 1300, 1.12], [1190, 420, 0.95], [-1230, 300, 1.05]]) for (let i = 0; i < 10; i++) out.push({ x: x + r(-13, 13), y: (60 + i * 50) * h, z: z + r(-13, 13), s: [58, 70, 76, 76, 72, 66, 58, 48, 37, 25][i] * h, c: i % 2 ? 0x3f6a48 : 0x396242 }); // poplars
    for (let i = 0; i < 13; i++) { const a = Math.PI * i / 12; out.push({ x: 360 + Math.cos(a) * 68, y: 186 + Math.sin(a) * 48, z: 874, s: 25, c: 0x5a8c4e }); } for (const s of SIDES) for (let i = 0; i < 4; i++) out.push({ x: 360 + s * 68, y: 26 + i * 44, z: 874, s: 23, c: 0x4f8048 }); // roses over the gate
    const [, a, b, c] = [0, [-600, 380, -430, 140], [-500, 330, -400, 80], [-690, 340, -470, 90]]; for (const [x, y, z, k] of [a, b, c]) { const n = k > 100 ? 15 : 8; for (let i = 0; i < n; i++) { const v = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - v * v), w = i * 2.4; out.push({ x: x + Math.cos(w) * q * k * 0.66, y: y + v * k * 0.62, z: z + Math.sin(w) * q * k * 0.66, s: k * (k > 100 ? 0.44 : 0.5), c: [0x6c9e4c, 0x7aaa54, 0x5c8c44][i % 3], near: true }); } }
    return out;
}
function apple(out) {
    const r = stream(44), [x, z] = GARDEN.tree, bark = smooth(p => mix(0x5a4430, 0x8f7a5c, 0.5 + 0.6 * noise([p[0] * 2.4, p[1] * 0.4, p[2] * 2.4], 14) + (p[1] < 60 ? -0.2 : 0)));
    out.push(P(pipe([[x - 4, -6, z], [x, 60, z], [x + 5, 150, z - 4], [x, 250, z], [x - 6, 350, z]], t => 24 - 15 * t + 14 * Math.exp(-t * 13), 14, 22), bark, ROCK)); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.4; out.push(P(pipe([[x + Math.cos(a) * 22, 14, z + Math.sin(a) * 22], [x + Math.cos(a) * 44, 3, z + Math.sin(a) * 44], [x + Math.cos(a) * 66, -5, z + Math.sin(a) * 66]], t => 9 - 6 * t, 7, 6), bark, ROCK)); }
    for (const [cx, cy, cz] of [[-600, 380, -430], [-500, 330, -400], [-690, 340, -470], [-560, 400, -500], [-650, 410, -380], [-540, 430, -420]]) out.push(P(pipe([[x, 214, z], [(x * 1.2 + cx) / 2.2, 280, (z * 1.2 + cz) / 2.2 + 6], [cx, cy, cz], [cx + (cx - x) * 0.3, cy + 40, cz + (cz - z) * 0.3]], t => 12 - 9 * t, 8, 9), bark, ROCK));
    const fruit = (X, Y, Z, q = 8.5) => { out.push(P(turned([[0, -q * 0.8], [q * 0.6, -q * 0.86], [q, -q * 0.1], [q * 0.84, q * 0.6], [q * 0.3, q * 0.84], [0, q * 0.6]], 12).rotateZ(r(-0.4, 0.4)).translate(X, Y, Z), smooth(p => mix(0xc8302a, 0xe8b84a, 0.3 + 0.8 * noise(p, 7))), PLASTIC), P(tubeY(0.6, 0.8, 6, 5).translate(X, Y + q, Z), 0x4a3420, PLAIN)); };
    for (const [cx, cy, cz, k] of [[-600, 380, -430, 140], [-500, 330, -400, 80], [-690, 340, -470, 90]]) for (let i = 0; i < k / 6; i++) { const a = r(0, TAU), y = r(-0.85, 0.35), q = Math.sqrt(1 - y * y) * k * 1.02; fruit(cx + Math.cos(a) * q, cy + y * k, cz + Math.sin(a) * q); } for (const [ax, az] of [[-520, -340], [-650, -330], [-540, -500], [-496, -396], [-668, -384]]) fruit(ax, 8, az);
}

// --- The house ----------------------------------------------------------------------------------------------------------------------------------------
function house(group) {
    const out = [], [hx, hz] = HOUSE, place = parts => { for (const o of parts.flat(9)) out.push({ ...o, geo: o.geo.rotateY(Math.PI).translate(hx, 0, hz) }); }, W = 550, H = 520, wall = smooth(p => mix(0x9a5a48, 0x5e3f3c, 0.3 + 0.5 * noise(p, 150) + Math.max(0, 0.4 - p[1] / 200))), TRIM = 0xece2ca, panes = [], q = [];
    q.push(P(boxAt(2 * W, H, 10, 0, H / 2, -5), wall, BRICKS), P(boxAt(2 * W + 14, 34, 16, 0, 17, -2), 0x86807a, ROCK), P(boxAt(2 * W + 8, 12, 14, 0, 272, -2), TRIM, CONCRETE)); for (const s of SIDES) { q.push(P(boxAt(10, H, 560, s * (W - 5), H / 2, -285), wall, BRICKS)); for (let i = 0; i < 13; i++) q.push(P(boxAt(i % 2 ? 36 : 24, 26, 6, s * (W - (i % 2 ? 17 : 11)), 54 + i * 38, 1), 0xb8ae9c, ROCK)); }
    // The roof with its tiles, a dormer, gutters, two chimneys
    const pitch = Math.atan2(320, 285), L = Math.hypot(320, 285) + 40; q.push(P(new THREE.BoxGeometry(2 * W + 70, 9, L, 1, 1, 1).translate(0, 4, L / 2).rotateX(pitch).translate(0, H + 322, -285), smooth(p => mix(0x7a4238, 0x3f3a40, 0.35 + 0.5 * noise(p, 120))), BRICKS), P(tubeX(9, 9, 2 * W + 74, 8).translate(0, H + 330, -285), 0x5a3430, PLASTIC), P(tubeX(8, 8, 2 * W + 60, 8).translate(0, H - 6, 26), 0x707a80, METAL)); for (const s of SIDES) q.push(P(slabX([[-560, H], [0, H], [-285, H + 320]], 10).translate(s * (W - 5), 0, 0), wall, BRICKS), P(tubeY(5, 5, H, 8).translate(s * (W - 44), H / 2, 12), 0x707a80, METAL));
    for (const [x, h] of [[250, 990], [-330, 950]]) q.push(P(boxAt(76, 300, 60, x, h - 150, -90), 0x8a4e40, BRICKS), P(boxAt(90, 14, 74, x, h, -90), 0x857c70, CONCRETE), ...SIDES.map(s => P(tubeY(11, 12, 34, 10).translate(x + s * 19, h + 20, -90), 0xa8583a, PLASTIC)));
    const pane = (x, y, w, h, i, z = 3) => panes.push([x, y, w, h, i, z]);
    const window = (x, y, w, h, i, shut) => { q.push(P(boxAt(w + 26, h + 26, 9, x, y, 0), TRIM, WOOD), P(boxAt(w + 44, 9, 26, x, y - h / 2 - 16, 8), 0xc8bea6, CONCRETE)); if (i >= 0) pane(x, y, w, h, i, 5.4); else q.push(P(boxAt(w, h, 2, x, y, 4.4), 0x1c2744, GLASS)); for (const [a, b, X, Y] of [[5, h, 0, 0], [w, 5, 0, h * 0.16]]) q.push(P(boxAt(a, b, 5, x + X, y + Y, 7), TRIM, WOOD)); for (const s of SIDES) { q.push(P(boxAt(w * 0.46, h + 18, 5, x + s * (w * 0.74 + 15), y, 4), shut, WOOD)); for (let k = 0; k < 9; k++) q.push(P(boxAt(w * 0.36, 5, 4, x + s * (w * 0.74 + 15), y - h * 0.44 + k * h * 0.11, 7).rotateX(0), mix(shut, 0x000000, 0.25), WOOD)); } };
    const TEAL = 0x3f7a78; window(-400, 400, 104, 126, 2, TEAL); window(-170, 400, 104, 126, -1, TEAL); window(60, 400, 104, 126, 3, TEAL); window(330, 400, 104, 126, -1, TEAL); window(-360, 148, 132, 128, 1, TEAL); window(290, 148, 140, 128, 0, TEAL);
    for (const x of [-360, 290]) { q.push(P(brick(150, 22, 26, x, 62, 24, 2), 0x8a5a38, WOOD)); const r = stream(x + 999); for (let i = 0; i < 16; i++) q.push(P(ball(r(6, 10), 1, 1, 1, 7, 5).translate(x + r(-66, 66), 78 + r(0, 10), 26 + r(-6, 8)), [0xd8405a, 0x4a7a40, 0xf0e4e0, 0x4a7a40][i % 4], PLAIN)); }
    // The porch: steps, a green door with a fanlight, a lamp with a real glow, boots left outside, a cat flap
    q.push(P(boxAt(128, 210, 9, -40, 122, 0), TRIM, WOOD), P(boxAt(96, 176, 6, -40, 106, 4), 0x2f6660, WOOD)); for (const [X, Y, a, b] of [[-62, 66, 34, 60], [-18, 66, 34, 60]]) q.push(P(brick(a, b, 5, X, Y, 7, 1.6), 0x3a7a72, WOOD)); pane(-40, 148, 74, 56, 1, 8); q.push(P(ball(4).translate(-4, 104, 12), 0xd9a53a, METAL), P(slabX([[0, 0], [96, -34], [96, -28], [0, 12]], 190, 1).translate(-40, 244, 0), 0x6a3a34, BRICKS)); for (const s of SIDES) q.push(P(brick(10, 206, 10, -40 + s * 86, 106, 84, 2), TRIM, WOOD), P(pipe([[-40 + s * 86, 176, 84], [-40 + s * 78, 200, 60], [-40 + s * 84, 210, 20]], 4, 6), TRIM, WOOD)); for (let i = 0; i < 3; i++) q.push(P(boxAt(170 - i * 20, 9, 96 - i * 26, -40, 5 + i * 8, 48 - i * 13), 0x8f8a80, CONCRETE)); q.push(P(ball(9, 1, 1.2, 1).translate(-40, 208, 60), 0xffd890, LAMP), P(turned([[0, 14], [12, 6], [14, 2]], 12).translate(-40, 212, 60), IRON, METAL)); for (const s of SIDES) q.push(P(pipe([[10 + s * 7, 58, 40], [10 + s * 7, 34, 40], [10 + s * 7, 30, 54]], 6, 7), 0xc84a3a, PLASTIC));
    // Vine on the wall
    const r = stream(77); for (let i = 0; i < 420; i++) { const u = r(), x = -530 + u * u * 330 + r(-20, 20), y = r(20, 500 - u * 330), a = r(0, TAU); q.push(P(new THREE.CircleGeometry(r(9, 17), 5).rotateX(r(-0.5, 0.1)).rotateZ(a).translate(x, y, 6 + r(0, 9)), [0x3f6a3a, 0x4f7c42, 0x35593a, 0x6a7a3a][i % 4], PLAIN)); }
    place(q); const m = wear(out, { tile: 90 }); m.castShadow = false; group.add(m);
    const map = paint.windows(), sheetOf = list => { const pos = [], uv = []; for (const [x, y, w, h, i, z] of list) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(hx - (x + a * w / 2), F + y + b * h / 2, hz - z); uv.push((i + (a + 1) / 2) / 4, (b + 1) / 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }, tv = new THREE.MeshBasicMaterial({ map });
    group.add(new THREE.Mesh(sheetOf(panes.filter(o => o[4] !== 3)), new THREE.MeshBasicMaterial({ map })), new THREE.Mesh(sheetOf(panes.filter(o => o[4] === 3)), tv)); return tv;
}

export function buildYard(group) {
    const out = [], green = [], r = stream(8), list = shrubs(); sky(group); ground(group); const tv = house(group); fence(out); apple(out); beds(green);
    for (const o of list) if (o.z === 874) for (let i = 0; i < 4; i++) { const a = r(0, TAU), y = r(-0.6, 0.9); green.push(...flower(o.x + Math.cos(a) * o.s, o.y + y * o.s, o.z - Math.abs(Math.sin(a)) * o.s, 5, 0xe8909c, 0xf6e4c0, 5, Math.PI)); }
    const wood = wear(out), plants = wear(green); plants.castShadow = false; group.add(wood, plants); crowns(group, list); grass(group); return { tv };
}
