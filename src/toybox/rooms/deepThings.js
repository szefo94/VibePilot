/**
 * What moves in the deep by itself: kelp in the current, small fish that part before the submarine, jellyfish, bubbles out of the ground, the pendulum of
 * the clock, a hermit crab in a thimble who does not like the lamp. None of it is solid and no shot hits it; deepPlay.js steps it.
 *
 *   kelp()                  → meshes, in groves as high as a house (part of what deepLook.js builds)
 *   deepThings(scene, deep) → { step(s) }
 * How many there are follows the graphics level. Every y is measured from the bottom. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { plane } from '../../player/plane.js';
import { stream } from '../../world/roomKit.js';
import { p } from '../models.js';
import { F, TAU, ball, both, cyl, lathe, level, ringOf, soak, stuff, taper, torus } from './deepKit.js';
import { CLOCK } from './deepRelics.js';
import { bubbles } from './waterKit.js';

// --- Kelp ---
/** One strand, its height 1: a stalk, and leaves with a crimped edge, each on a bladder of air. */
function strand(k) {
    const r = stream(50 + k), P = [], C = [], U = [], c = new THREE.Color(), leaves = Math.round(6 + 12 * level().many), long = level().many > 0.5 ? 5 : 3, stalk = y => [Math.sin(y * 6.4 + k) * 8, Math.cos(y * 5.6 + k) * 8];
    const face = (pts, cols, uv) => { for (const q of [0, 1, 2, 0, 2, 3]) { P.push(...pts[q]); C.push(...cols[q]); U.push(...uv[q]); } }, tone = (hex, m) => c.set(hex).multiplyScalar(m).toArray();
    for (let j = 0, n = long + 4; j < n; j++) for (let s = 0; s < 4; s++) { const at = (jj, ss) => { const y = jj / n, [x, z] = stalk(y), q = 2.5 - 1.5 * y, a = ss / 4 * TAU; return [x + Math.sin(a) * q, y, z + Math.cos(a) * q]; }; face([at(j, s), at(j, s + 1), at(j + 1, s + 1), at(j + 1, s)], [0, 1, 1, 0].map(() => tone(0x6a7a3a, 0.8 + 0.1 * s)), [[0, 0], [0.1, 0], [0.1, 0.3], [0, 0.3]]); }
    for (let i = 0; i < leaves; i++) {
        const y = 0.06 + 0.93 * (i + 0.5) / leaves, [x, z] = stalk(y), a = i * 2.3 + k, l = r(34, 58) * (1.1 - 0.45 * y), w = r(6.5, 9.5), hue = [0x7f9a3e, 0x5f8a48, 0x94a04a][i % 3], dx = Math.sin(a), dz = Math.cos(a), rise = r(0.02, 0.07);
        const at = (u, s) => { const q = w * Math.sin(Math.PI * Math.min(1, 0.08 + u * 0.95)) ** 0.7 * s, curl = 0.008 * Math.sin(u * 11 + i) * s; return [x + dx * l * u - dz * q, y + rise * Math.sin(u * 2.2) - 0.07 * u * u + curl - 0.006 * Math.abs(s), z + dz * l * u + dx * q]; };
        for (let j = 0; j < long; j++) { const u0 = j / long, u1 = (j + 1) / long; for (const s of [-1, 0]) face([at(u0, s), at(u0, s + 1), at(u1, s + 1), at(u1, s)], [[u0, s], [u0, s + 1], [u1, s + 1], [u1, s]].map(([u, q]) => tone(hue, (q ? 1.05 : 0.68) * (0.75 + 0.35 * u))), [[u0, s / 4], [u0, (s + 1) / 4], [u1, (s + 1) / 4], [u1, s / 4]]); }
    }
    const g = new THREE.BufferGeometry(); for (const [name, data, size] of [['position', P, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size)); 
    // Rounded: corners that meet share one normal
    g.scale(1, 300, 1).computeVertexNormals(); g.scale(1, 1 / 300, 1); const N = g.attributes.normal, met = new Map(), key = i => `${Math.round(P[i * 3] * 20)},${Math.round(P[i * 3 + 1] * 4000)},${Math.round(P[i * 3 + 2] * 20)}`;
    for (let i = 0; i < N.count; i++) { const k0 = key(i), v = met.get(k0) ?? new THREE.Vector3(); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); met.set(k0, v); } for (let i = 0; i < N.count; i++) { const v = met.get(key(i)), q = v.length() || 1; N.setXYZ(i, v.x / q, v.y / q, v.z / q); } return g;
}
const SWAY = `#ifdef USE_INSTANCING
    { vec3 foot = instanceMatrix[3].xyz; float up = position.y, off = length(position.xz); transformed.x += up * up * (20.0 * sin(uTime * 0.55 + foot.x * 0.011 - up * 2.6) + 8.0 * sin(uTime * 1.1 + foot.z * 0.02 - up * 4.0)); transformed.z += up * up * 14.0 * sin(uTime * 0.43 + foot.z * 0.013 - up * 2.2); transformed.y += off * 0.0004 * sin(uTime * 1.6 + off * 0.09 + up * 21.0 + foot.x); }
#endif`;
export function kelp() {
    const r = stream(9), cells = new Map(); for (let i = 0; i < 105; i++) r(); // (the marbles' and the bottles' share of the stream: the groves stand where they always stood)
    for (let k = 0; k < 22; k++) { const cx = r(-740, 740), cz = r(-680, 660); if (Math.hypot(cx - 300, cz + 330) < 170 || (Math.abs(cx) < 120 && cz > 380) || Math.hypot(cx, cz) < 150) continue; for (let i = 0; i < 5; i++) { const x = cx + r(-44, 44), z = cz + r(-44, 44), h = r(150, 430), b = r(0, TAU), key = (x < -250 ? 0 : x < 250 ? 1 : 2) * 3 + (z < -230 ? 0 : z < 230 ? 1 : 2); if (!cells.has(key)) cells.set(key, []); cells.get(key).push([x, z, h, b]); } }
    const shapes = [0, 1, 2].map(strand), material = stuff('grit', { sway: SWAY, roughness: 0.7, gloss: 0.1 }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
    return [...cells].map(([key, list]) => { const mesh = new THREE.InstancedMesh(shapes[key % 3], material, list.length); list.forEach(([x, z, h, b], i) => { mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, F - 3, z), q.setFromAxisAngle(Y, b), new THREE.Vector3(1, h, 1))); mesh.setColorAt(i, c.setHSL(0.24 + 0.06 * Math.sin(b * 5), 0.16, 0.78 + 0.12 * Math.sin(h))); }); mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 60; mesh.userData.ball = mesh.boundingSphere; mesh.userData.noHit = true; return mesh; });
}

// --- Everybody else ---
const SCHOOLS = [[-330, 150, -60, 120, 0x8fd8e8], [300, 190, 120, 140, 0xf0c060], [60, 240, -430, 110, 0xd0a0e8]], VENTS = [[-250, -70], [480, 290], [120, -520], [-560, 330]];
function fish(root, many, deep) {
    const n = Math.round(26 * many), g = bake([p(new THREE.SphereGeometry(4, 7, 5), 0xffffff, 0, 0, 0, { sx: 0.45, sy: 0.9, sz: 1.7 }), p(profile([[0, 0], [-5, 4.4], [-3.4, 0], [-5, -4.4]], 0.5, 0.1).rotateY(-Math.PI / 2), 0xdde8ee, 0, 0, -5.4), p(profile([[-3, 0], [3, 0], [-2, 3]], 0.4, 0.1).rotateY(-Math.PI / 2), 0xdde8ee, 0, 3.2, 0), ...both(s => [p(new THREE.OctahedronGeometry(0.8, 0), 0x101418, s * 1.5, 0.8, 4)])]);
    g.userData = {}; const wag = '#ifdef USE_INSTANCING\ntransformed.x += sin(uTime * 8.0 + instanceMatrix[3].x * 0.1 + position.z * 0.35) * (0.5 + max(0.0, -position.z) * 0.22);\n#endif', mesh = new THREE.InstancedMesh(g, soak(kitMaterial({ flatShading: false, roughness: 0.3, emissive: 0x0a1c20, side: THREE.DoubleSide }), { gloss: 1, sway: wag }), n * SCHOOLS.length); mesh.frustumCulled = false; mesh.userData.noHit = true; root.add(mesh);
    const r = stream(61), c = new THREE.Color(), all = Array.from({ length: n * SCHOOLS.length }, (_, i) => { const s = SCHOOLS[Math.floor(i / n)]; mesh.setColorAt(i, c.set(s[4]).multiplyScalar(r(0.75, 1.1))); return { s, a: r(-0.5, 0.5), q: r(0.7, 1.15), y: r(-22, 22), d: r(0, TAU), size: r(0.8, 1.35), off: new THREE.Vector3() }; }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), away = new THREE.Vector3(), size = new THREE.Vector3();
    let here = 1; // (they leave while a boss is about: nothing may swim between the player and what shoots)
    return (t, s) => { here = Math.max(0, Math.min(1, here + (deep.foe?.parent ? -s : s * 0.3))); mesh.visible = here > 0; if (here > 0) all.forEach((o, i) => { const [x, y, z, R] = o.s, turn = t * 0.28 + Math.floor(i / n) * 2 + o.a, ring = R * o.q * (1 + 0.14 * Math.sin(t * 0.4 + o.d)); at.set(x + Math.sin(turn) * ring, F + y + o.y + 14 * Math.sin(t * 0.5 + o.a * 5), z + Math.cos(turn) * ring * 0.8); away.subVectors(at, plane.position); const d = away.length(); if (d < 90) o.off.addScaledVector(away, (1 - d / 90) * s * 9 / Math.max(d, 8) * 20); o.off.multiplyScalar(Math.pow(0.35, s)); at.add(o.off); mesh.setMatrixAt(i, m.compose(at, q.setFromEuler(e.set(0, turn + Math.PI / 2, 0)), size.setScalar(o.size * here))); }); mesh.instanceMatrix.needsUpdate = true; };
}
function jellyfish(root, many, fog) {
    const n = Math.round(7 * many), list = [p(lathe([[0, 17], [9, 15.5], [16, 11], [20, 4], [20.6, 0], [18, -1.6], [14, 2], [7, 6], [0, 7]], 20), 0xffffff)]; for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, x = Math.sin(a) * 17, z = Math.cos(a) * 17; list.push(p(taper([[x, 0, z], [x * 0.9, -30, z * 0.9], [x * 1.05, -62 - k % 3 * 14, z * 1.05]], u => 0.8 - 0.5 * u, 9, 4), 0xa0b8ff)); } for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; list.push(p(taper([[Math.sin(a) * 4, 6, Math.cos(a) * 4], [Math.sin(a + 1) * 7, -16, Math.cos(a + 1) * 7], [Math.sin(a + 2) * 5, -40, Math.cos(a + 2) * 5]], u => 3 - 2.3 * u, 9, 5), 0xffc0e8)); }
    const g = bake(list); g.userData = {}; const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uFog: fog },
        vertexShader: 'uniform float uTime; attribute vec3 color; varying vec3 c; varying vec3 n; varying vec3 v; varying float y; void main() { vec3 q = position; y = q.y; float ph = instanceMatrix[3].x + uTime * 1.7, beat = sin(ph); if (q.y > -2.0) q.xz *= 1.0 + 0.13 * beat * smoothstep(17.0, 0.0, q.y); else q.xz *= 1.0 + 0.13 * beat; q.x += sin(uTime * 1.3 + q.y * 0.09) * min(0.0, q.y) * 0.12; q.z += cos(uTime * 1.1 + q.y * 0.07) * min(0.0, q.y) * 0.1; c = color * instanceColor; vec4 m = modelViewMatrix * instanceMatrix * vec4(q, 1.0); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); v = m.xyz; gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform float uFog; varying vec3 c; varying vec3 n; varying vec3 v; varying float y; void main() { float e = 1.0 - abs(dot(normalize(n), normalize(v))), d = length(v) * uFog, k = y > -2.0 ? 0.05 + 0.55 * e * e : 0.34 * (1.0 + y / 100.0); gl_FragColor = vec4(c * k * exp(-d * d), 1.0); }' });
    const mesh = new THREE.InstancedMesh(g, material, n); mesh.frustumCulled = false; mesh.userData.noHit = true; mesh.renderOrder = 2; root.add(mesh); const r = stream(63), c = new THREE.Color(), all = Array.from({ length: n }, (_, i) => { mesh.setColorAt(i, c.set([0x8a7cff, 0x58c8f0, 0xe080d0, 0x60e0c8][i % 4])); const a = i / n * TAU + r(0, 0.6), q = r(300, 620); return [Math.sin(a) * q, r(330, 500), Math.cos(a) * q, r(0, TAU), r(0.9, 1.7)]; }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
    return t => { material.uniforms.uTime.value = t; all.forEach(([x, y, z, ph, s], i) => mesh.setMatrixAt(i, m.compose(at.set(x + 50 * Math.sin(t * 0.06 + ph), F + y + 26 * Math.sin(t * 0.13 + ph * 2), z + 50 * Math.cos(t * 0.05 + ph)), q.setFromEuler(e.set(0.24 * Math.sin(t * 0.21 + ph), 0, 0.24 * Math.cos(t * 0.17 + ph))), size.setScalar(s)))); mesh.instanceMatrix.needsUpdate = true; };
}
function crab(root, deep) {
    const RED = 0xd8603c, home = new THREE.Group(), legs = new THREE.Group(), iron = stuff('iron', { silt: 0.2 }), skin = soak(kitMaterial({ flatShading: false, roughness: 0.4, side: THREE.DoubleSide }), { gloss: 0.5 }), mesh = (parts, material) => { const g = bake(parts); g.userData = {}; g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 2 }, (_, i) => g.attributes.position.array[(i >> 1) * 3 + (i & 1)] / 40), 2)); const m = new THREE.Mesh(g, material); m.userData.noHit = true; return m; };
    const thimble = mesh([p(lathe([[12, 0], [13, 1.4], [12, 3], [11, 4], [9, 20], [6, 25], [0, 26]], 20), 0xc8d0d4), ...ringOf(Math.round(12 + 20 * level().many), (a, i) => p(ball(1, 6), 0x8a949a, Math.sin(a * 3.1) * (10.9 - i % 4 * 0.5), 6 + i % 4 * 4, Math.cos(a * 3.1) * (10.9 - i % 4 * 0.5)))], iron); thimble.position.set(0, 7, -4); thimble.rotation.x = -0.9; home.add(thimble);
    legs.add(mesh([p(ball(6, 12), RED, 0, 6, 8, { sy: 0.7, sz: 1.2 }), ...both(s => [...[0, 1, 2].map(k => p(taper([[s * 4, 6, 6 - k * 3], [s * 13, 10, 8 - k * 5], [s * 17, 0, 9 - k * 7]], u => 1.5 - 0.9 * u, 6, 5), RED)), p(taper([[s * 4, 6, 12], [s * 10, 7, 18], [s * 8, 6, 24]], () => 1.9, 5, 6), RED), p(ball(4.4, 10), 0xe87a50, s * 7, 6, 27, { sx: 0.7, sz: 1.5 }), p(cyl(0.7, 0.7, 7, 5), RED, s * 2.4, 11, 12), p(ball(1.7, 8), 0x14161a, s * 2.4, 15, 12)])], skin)); home.add(legs); root.add(home);
    const at = new THREE.Vector3(); let way = 0, out = 1; return (t, s) => { const a = way * 0.05, x = -60 + Math.sin(a) * 90, z = 190 + Math.sin(a * 2) * 40; home.position.set(x, F - 1, z); at.set(x, F + 12, z); const shy = deep.lit(at, 240); out += ((shy ? 0 : 1) - out) * Math.min(1, s * (shy ? 9 : 1.2)); if (out > 0.8) way += s * 2.4; home.rotation.y = Math.atan2(Math.cos(a) * 90, Math.cos(a * 2) * 80) + 0.05 * Math.sin(t * 9); legs.scale.setScalar(0.25 + 0.75 * out); legs.position.set(0, (1 - out) * 7, (1 - out) * -2); legs.rotation.z = 0.05 * Math.sin(t * 11) * out; home.position.y += out > 0.8 ? Math.abs(Math.sin(t * 9)) * 0.7 : 0; };
}

export function deepThings(scene, deep) {
    const root = new THREE.Group(), { many } = level(), fog = { value: 0.003 }; scene.add(root);
    const swim = fish(root, many, deep), float = jellyfish(root, many, fog), walk = crab(root, deep);
    const brass = stuff('iron'), rod = bake([p(cyl(0.9, 0.9, 62, 6), 0xd2a24a, 0, -31, 0), p(lathe([[0, 1.6], [8, 1.2], [10.6, 0], [8, -1.2], [0, -1.6]], 20), 0xe8bc5c, 0, -66, 0, { rx: Math.PI / 2 }), p(torus(10.4, 0.9, 5, 20), 0xa87c30, 0, -66, 0)]); rod.userData = {}; rod.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(rod.attributes.position.count * 2).map((_, i) => i * 0.13 % 1), 2));
    const clock = new THREE.Group(), pendulum = new THREE.Mesh(rod, brass); pendulum.userData.noHit = true; clock.position.set(CLOCK.at[0], F, CLOCK.at[2]); clock.rotation.set(0, CLOCK.turn.ry, CLOCK.turn.rz, 'YXZ'); pendulum.position.set(0, 160, 6); clock.add(pendulum); root.add(clock);
    let t = 0; const vent = new THREE.Vector3();
    return { step(s) { t += s; fog.value = scene.fog.density; swim(t, s); float(t); walk(t, s); pendulum.rotation.z = -CLOCK.turn.rz * 0.8 + 0.16 * Math.sin(t * 1.9); for (const [i, [x, z]] of VENTS.entries()) if (Math.random() < s * 5 * many && (t + i * 1.7) % 7 < 3.4 && plane.position.distanceToSquared(vent.set(x, F + 4, z)) < 560 ** 2) bubbles(vent, 1, { spread: 5, size: 2.4, up: 60, life: 4.5 }); } };
}
