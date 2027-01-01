/**
 * What moves in the night garden by itself: fireflies over the lawn, moths round the lanterns, flames, smoke, the pool with its duck and boat, a
 * television behind a curtain, a cat on the fence who looks after the plane, a hedgehog on his rounds. None of it can be hit.
 *
 *   buildLife(group, tv) → step(s)    s seconds later; `tv` is the material of the window with the television
 *
 * Every y is measured from the grass. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { fxRandom } from '../../core/offSeed.js';
import { quality } from '../../core/quality.js';
import { GLASS, LAMP, P, PLAIN, PLASTIC, CLOTH, WOOD, ball, pipe, slabX, smooth, tubeY, turned } from '../../core/skins.js';
import { FIRE, PUFF, emit } from '../../effects/particles.js';
import { mix, noise, thorn } from '../../entities/looks/creature.js';
import { plane } from '../../player/plane.js';
import { glows, stream } from '../../world/roomKit.js';
import { LANTERNS, night } from './gardenLight.js';
import { GARDEN, NIGHT_GARDEN, TENT } from './gardenMap.js';
import { bottom } from './gardenPaint.js';
import { CHIMNEY, wear as dress } from './gardenYard.js';

const F = groundLevel, TAU = Math.PI * 2, SIDES = [-1, 1], FIREPLACE = [-300, 530], wear = (parts, tile = 40) => dress(parts, { tile, moves: true }), rnd = (a, b) => a + fxRandom() * (b - a);

/** Points of light that wander by themselves: all of it happens in the shader. */
function fireflies(group) {
    const r = stream(61), n = Math.round(150 * quality().particles), at = [], seed = []; for (let i = 0; i < n; i++) { const a = r(0, TAU), q = i % 3 ? r(560, 860) : r(180, 560); at.push(Math.cos(a) * q, F + r(8, i % 3 ? 90 : 60), Math.sin(a) * q * 0.94); seed.push(r(0, 50), r(0.5, 1.2)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uNight: night }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: /* glsl */`attribute vec2 seed; uniform float uNight; varying float vOn; void main() { float t = uNight * 0.4 * seed.y + seed.x; vec3 p = position + vec3(sin(t * 1.3) + 0.5 * sin(t * 3.1), 0.5 * sin(t * 1.9), cos(t * 1.1) + 0.5 * cos(t * 2.7)) * 30.0; vOn = pow(max(0.0, sin(uNight * seed.y * 1.6 + seed.x * 5.0)), 2.0); vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(9000.0 / -v.z, 4.0, 46.0) * step(0.02, vOn); }`,
        fragmentShader: 'varying float vOn; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4((vec3(0.62, 0.9, 0.2) * pow(max(0.0, 1.0 - d), 2.2) + vec3(1.0, 1.0, 0.7) * smoothstep(0.24, 0.1, d)) * vOn, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 3; group.add(m);
}

function flames(group) {
    const g = turned([[0, 0], [3.2, 2], [4.2, 6], [3.2, 12], [1.2, 18], [0, 22]], 10), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffc060 }), LANTERNS.length + 1), spots = [...LANTERNS.map(([x, z]) => [x, 28, z, 1]), [TENT.x + 66, 20, TENT.z + 4, 0.7]], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(); m.frustumCulled = false; group.add(m);
    group.add(glows([...LANTERNS.flatMap(([x, z]) => [0, 1].map(k => ({ at: [x, 34, z], w: 150, h: 150, color: 0xff9a40, k: 0.3, ry: k * Math.PI / 2 }))), ...[0, 1].map(k => ({ at: [FIREPLACE[0], 40, FIREPLACE[1]], w: 240, h: 200, color: 0xff6a20, k: 0.34, ry: k * Math.PI / 2 }))]));
    return t => { spots.forEach(([x, y, z, s], i) => { const k = 1 + 0.16 * Math.sin(t * 13 + i * 2) + 0.1 * Math.sin(t * 23 + i); m.setMatrixAt(i, M.compose(V.set(x, F + y, z), Q.setFromEuler(E.set(0.1 * Math.sin(t * 5 + i), 0, 0.12 * Math.sin(t * 6.3 + i))), S.set(s * (1.2 - 0.2 * k), s * k * 0.8, s * (1.2 - 0.2 * k)))); }); m.instanceMatrix.needsUpdate = true; };
}

function moths(group) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 2.4, 0, 0, -1.8, 5, 1, 1.6, 0, 0, 0.6, 0, 0, -2.4, 3.6, 0.6, -3, 0, 0, 2.4, -5, 1, 1.6, 0, 0, -1.8, 0, 0, 0.6, -3.6, 0.6, -3, 0, 0, -2.4], 3)); g.computeVertexNormals();
    const N = 9, m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xe8cfa0, side: THREE.DoubleSide }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'); m.frustumCulled = false; group.add(m);
    return t => { for (let i = 0; i < N; i++) { const [x, z] = LANTERNS[i % 3], a = t * (1.6 + i * 0.13) * (i % 2 ? 1 : -1) + i * 2, q = 26 + 13 * Math.sin(t * 1.9 + i * 3); m.setMatrixAt(i, M.compose(V.set(x + Math.cos(a) * q, F + 50 + 20 * Math.sin(t * 2.3 + i * 1.7), z + Math.sin(a) * q), Q.setFromEuler(E.set(0.3, -a, 0)), S.set(0.9, 9 * Math.sin(t * 34 + i), 0.9))); } m.instanceMatrix.needsUpdate = true; };
}

/** Water that ripples over the printed floor, and the moon, the stars and the lit house in it. */
function pool(group) {
    const [px, pz, pr] = GARDEN.pool, [mx, my, mz] = NIGHT_GARDEN.sky.light.sunDir, floor = bottom();
    const m = new THREE.Mesh(new THREE.CircleGeometry(pr - 14, 56).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uNight: night, uFloor: { value: floor }, uMoon: { value: new THREE.Vector3(mx, my, mz).normalize() } }, fog: false,
        vertexShader: 'varying vec3 vAt; varying vec2 vOn; void main() { vOn = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */`
            varying vec3 vAt; varying vec2 vOn; uniform float uNight; uniform sampler2D uFloor; uniform vec3 uMoon;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main() {
                vec2 p = vOn; float t = uNight; vec2 s = vec2(0.0);
                for (int i = 0; i < 5; i++) { float k = float(i); vec2 d = vec2(cos(k * 2.4 + 0.5), sin(k * 2.4 + 0.5)); s += d * cos(dot(p, d) * (0.055 + 0.035 * k) + t * (0.9 + 0.35 * k)) * 0.038; }
                float ring = length(p - vec2(-70.0, 60.0)); s += normalize(p - vec2(-70.0, 60.0) + 1e-3) * cos(ring * 0.3 - t * 3.0) * 0.05 * exp(-ring * 0.028);
                vec3 n = normalize(vec3(-s.x, 1.0, -s.y)), e = normalize(cameraPosition - vAt), r = reflect(-e, n); r.y = abs(r.y); vec2 q = (p - s * 90.0) / ${(2 * (pr - 14)).toFixed(1)} + 0.5;
                float net = 1.0 - abs(sin(p.x * 0.06 + s.x * 26.0 + t * 0.5) + sin(p.y * 0.07 + s.y * 26.0 - t * 0.4)) * 0.5; vec3 deep = texture2D(uFloor, q).rgb * vec3(0.26, 0.42, 0.62) * (0.8 + 0.5 * pow(net, 6.0));
                vec3 sky = mix(vec3(0.26, 0.32, 0.56), vec3(0.05, 0.07, 0.2), sqrt(r.y)); vec2 cell = r.xz / (r.y + 0.3) * 26.0; sky += step(0.965, hash(floor(cell))) * smoothstep(0.3, 0.05, length(fract(cell) - 0.5)) * 0.8;
                sky += vec3(1.0, 0.72, 0.36) * smoothstep(0.55, 0.95, r.z) * smoothstep(0.5, 0.1, r.y) * 0.9; float moon = max(dot(r, uMoon), 0.0);
                float f = 0.06 + 0.94 * pow(1.0 - max(dot(e, n), 0.0), 4.0); vec3 col = mix(deep, sky, f) + vec3(1.0, 0.96, 0.84) * (pow(moon, 900.0) * 2.2 + pow(moon, 60.0) * 0.12);
                col += vec3(0.7, 0.85, 1.0) * smoothstep(${(pr - 22).toFixed(1)}, ${(pr - 14).toFixed(1)}, length(p)) * 0.16; gl_FragColor = vec4(col, 1.0);
            }` })); m.position.set(px, F + 40, pz); group.add(m);
    const YEL = 0xf6c22e, duck = wear([P(turned([[0, -8], [10, -7], [14.6, -1], [13, 5], [6, 8.6], [0, 9]], 22).scale(0.92, 1, 1.3), YEL, PLASTIC), P(turned([[0, 0], [4.6, 1], [6, 6], [0, 9]], 12).rotateX(-0.9).translate(0, 3, -15), YEL, PLASTIC), P(ball(9, 1, 0.98, 1, 20, 14).translate(0, 16, 10), YEL, PLASTIC), P(ball(5, 1, 0.34, 1.1).translate(0, 14.4, 19), 0xf07a28, PLASTIC), ...SIDES.flatMap(s => [P(ball(2.1, 0.6, 1, 1).translate(s * 7, 19, 15), 0xffffff, PLASTIC), P(ball(1.4, 0.6, 1, 1).translate(s * 7.9, 19, 15.8), 0x16161c, GLASS), P(ball(8, 0.36, 0.62, 1.1).translate(s * 12.4, 2, -2), 0xf0b020, PLASTIC)])]);
    const boat = wear([P(turned([[0, -5], [6, -4], [9, 0], [9.6, 3], [8.6, 3], [0, 1]], 20).scale(1, 1, 2), smooth(p => (p[1] > 1 ? 0xf4ecda : 0xc03a34)), PLASTIC), P(tubeY(0.7, 0.9, 34, 8).translate(0, 19, 1), 0x9a7048, WOOD), P(slabX([[2, 6], [17, 7], [2, 34]], 0.5), 0xf4ecda, CLOTH), P(slabX([[-1, 9], [-13, 8], [-1, 29]], 0.5), 0xd8564a, CLOTH)]);
    for (const o of [duck, boat]) group.add(o);
    return t => { duck.position.set(px - 70 + 5 * Math.sin(t * 0.31), F + 44 + 1.4 * Math.sin(t * 1.7), pz + 60 + 5 * Math.cos(t * 0.27)); duck.rotation.set(0.05 * Math.sin(t * 1.5), 0.8 + 0.5 * Math.sin(t * 0.21), 0.07 * Math.sin(t * 1.9)); const a = t * 0.07 + 1; boat.position.set(px + 60 + Math.cos(a) * 34, F + 41 + Math.sin(t * 1.4 + 1), pz - 40 + Math.sin(a) * 34); boat.rotation.set(0.04 * Math.sin(t * 1.3), -a, 0.1 * Math.sin(t * 1.1)); };
}

/** The neighbour's cat, black, on the fence at -x: only his eyes are easy to see. */
function cat(group) {
    const FUR = smooth(p => mix(0x23222c, 0x3a3844, 0.5 + 0.7 * noise(p.map(v => v * 2), 7))), root = new THREE.Group(), body = wear([P(turned([[0, 0], [13, 1], [16, 9], [13.6, 20], [9, 32], [6, 39], [0, 41]], 22).scale(0.86, 1, 1.06), FUR, CLOTH), ...SIDES.flatMap(s => [P(pipe([[s * 5, 25, 8], [s * 5, 12, 12.6], [s * 5, 1, 13]], 3.1, 8), FUR, CLOTH), P(ball(3.8, 1, 0.7, 1.4).translate(s * 5, 2, 15.4), 0xe8e4dc, CLOTH), P(ball(8, 0.6, 1, 1.1).translate(s * 10, 9, -1), FUR, CLOTH)]), P(ball(6.4, 1, 1.4, 0.5).translate(0, 27, 8.6), 0xe8e4dc, CLOTH)]);
    const head = wear([P(ball(10, 1.06, 0.92, 0.94, 22, 16), FUR, CLOTH), ...SIDES.flatMap(s => [P(new THREE.ConeGeometry(4.2, 9, 10).rotateZ(-s * 0.3).translate(s * 6.4, 10.4, -0.6), FUR, CLOTH), P(ball(3, 1.1, 0.8, 0.8).translate(s * 2.6, -3.6, 8.2), 0xe8e4dc, CLOTH), P(ball(2.7, 1, 1.05, 0.5).translate(s * 4.2, 1.6, 8), 0xc8f060, LAMP), P(ball(1.5, 0.5, 1.5, 0.5).translate(s * 4.2, 1.6, 9), 0x08080a, GLASS), ...[-1, 1].map(k => P(pipe([[s * 4, -3 + k, 9.4], [s * 15, -2 + k * 3, 8]], 0.18, 3, 2), 0xe8e4dc, PLAIN))]), P(ball(1.2, 1.2, 0.8, 0.8).translate(0, -1.6, 10.2), 0xe89aa0, PLAIN)]);
    const tail = wear([P(pipe([[0, 0, 0], [0, -12, -3], [1, -28, -2], [2, -40, 4], [0, -46, 11]], q => 3.6 - q * 1.2, 8, 18), FUR, CLOTH)]); body.position.y = 0; head.position.set(0, 46, 5); tail.position.set(0, 5, -13); root.add(body, head, tail); root.position.set(-901, F + 92, 330); root.rotation.y = Math.PI / 2; group.add(root); let yaw = 0, pitch = 0;
    return (t, s) => { const dx = plane.position.x - root.position.x, dz = plane.position.z - root.position.z, near = dx * dx + dz * dz < 620 * 620, want = near ? Math.max(-1.2, Math.min(1.2, Math.atan2(-dz, dx))) : 0.5 * Math.sin(t * 0.3), k = Math.min(1, 5 * s); yaw += (want - yaw) * k; pitch += ((near ? -Math.atan2(plane.position.y - root.position.y - 46, Math.hypot(dx, dz)) : 0) - pitch) * k; head.rotation.set(Math.max(-0.7, Math.min(0.4, pitch)), yaw, 0, 'YXZ'); tail.rotation.set(0.12 * Math.sin(t * 0.9), 0, 0.3 * Math.sin(t * 1.3)); };
}

function hedgehog(group) {
    const r = stream(91), parts = [P(ball(12, 0.92, 0.78, 1.3, 18, 12).translate(0, 9, 0), 0x4a3828, CLOTH), P(pipe([[0, 8, 11], [0, 6.6, 18], [0, 6.2, 22]], q => 6 - q * 4.6, 10, 6), 0xc8a070, CLOTH), P(ball(1.7).translate(0, 6.4, 23), 0x14100e, GLASS), ...SIDES.flatMap(s => [P(ball(1.2).translate(s * 3.2, 9.4, 16.6), 0x14100e, GLASS), P(ball(2.6, 1, 1, 0.5).translate(s * 5.2, 11.6, 11.6), 0xa87c50, CLOTH), ...[-6, 7].map(z => P(ball(2.6, 1, 0.7, 1.4).translate(s * 6, 1.4, z), 0x8a6844, CLOTH))])];
    for (let i = 0; i < 130; i++) { const y = r(0.05, 1), a = r(0.1, 1) * Math.PI + (i % 2 ? Math.PI * 0.45 : 0), q = Math.sqrt(1 - y * y), n = [Math.cos(a) * q, y, -Math.sin(a) * q * 0.9 + 0.12]; parts.push(thorn([n[0] * 11, 9 + n[1] * 9, n[2] * 15], [n[0], n[1] + 0.2, n[2] - 0.7], r(6, 8.5), 0.7, i % 3 ? 0x8a7250 : 0xd8c8a0, 0, [0, 0, -1], PLAIN, 4)); } parts.push(P(ball(4, 1, 0.94, 1).translate(3, 21, -3), 0xb8342a, PLASTIC)); // (an apple on his back)
    const m = wear(parts, 30); group.add(m); const PATH = [[-820, -250], [-760, -60], [-790, 140], [-830, 300], [-770, 520], [-690, 700], [-800, 600], [-846, 360], [-836, 80], [-850, -140]].map(([x, z]) => new THREE.Vector3(x, F, z)), way = new THREE.CatmullRomCurve3(PATH, true), at = new THREE.Vector3(), to = new THREE.Vector3(); let k = 0.1, still = 0;
    way.arcLengthDivisions = 120; return (t, s) => { if (still > 0) still -= s; else { k = (k + s * 17 / 2300) % 1; if (fxRandom() < s * 0.12) still = rnd(1.5, 4); } way.getPointAt(k, at); way.getTangentAt(k, to); m.position.copy(at); m.position.y += still > 0 ? 0 : Math.abs(Math.sin(t * 9)) * 1.2; m.rotation.set(still > 0 ? 0.12 * Math.sin(t * 7) : 0, Math.atan2(to.x, to.z), still > 0 ? 0 : 0.05 * Math.sin(t * 9)); };
}

export function buildLife(group, tv) {
    fireflies(group); const all = [flames(group), moths(group), pool(group), cat(group), hedgehog(group)], [fx, fz] = FIREPLACE, k = quality().particles; let t = 0, glare = 1;
    for (const f of all) f(0, 0);
    return s => {
        t += s; for (const f of all) f(t, s); if (fxRandom() < s * 5) glare = rnd(0.55, 1.1); tv.color.setRGB(glare * 0.9, glare, glare * 1.1);
        if (fxRandom() < s * 15 * k) emit(FIRE, fx + rnd(-15, 15), F + rnd(12, 26), fz + rnd(-15, 15), { vx: rnd(-3, 3), vy: rnd(24, 46), vz: rnd(-3, 3), life: rnd(0.6, 1.1), s0: rnd(12, 19), s1: 3, a: 0.75 });
        if (fxRandom() < s * 2 * k) emit(PUFF, fx + rnd(-8, 8), F + 74, fz + rnd(-8, 8), { vx: 7, vy: 26, vz: -3, life: 4.4, s0: 9, s1: 46, color: [0.46, 0.46, 0.56], a: 0.16 });
        if (fxRandom() < s * 1.6 * k) emit(PUFF, CHIMNEY[0] + rnd(-6, 6), F + CHIMNEY[1], CHIMNEY[2], { vx: 12, vy: 24, vz: -4, life: 6, s0: 14, s1: 80, color: [0.42, 0.46, 0.62], a: 0.24 });
    };
}
