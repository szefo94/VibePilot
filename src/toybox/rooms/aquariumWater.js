/**
 * The water of the aquarium as one sees it: its surface, the glass, the light that falls in from the lamp, and the small things that drift in it.
 *
 *   surfaceOf()      the surface, from above and from below: a bright window overhead, and round it the gravel upside down. The waves are those of waterKit.js
 *   glass(scene)     the panes. Fog stops at them, so that the room beyond stays a room: each covers it by as much water as lies before it, and seen at a
 *                    flat angle it mirrors the tank. On it the algae, which go as the water clears → { step(density, clear) }
 *   drifting(scene)  shafts of light under the lamp, specks in the water, shrimps on the wood → { step(t, s, lamp, clear) }
 * On low there is no mirror, and no shafts. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial } from '../../core/meshkit.js';
import { scene as world } from '../../core/scene.js';
import { plane } from '../../player/plane.js';
import { stream } from '../../world/roomKit.js';
import { p } from '../models.js';
import { picture } from './aquariumKit.js';
import { AQUA } from './aquariumMap.js';
import { WARE, film } from './aquariumPaint.js';
import { F, ball, level, soak, taper } from './deepKit.js';
import { WATER, WAVES } from './waterKit.js';

const { x: X, z: Z, water: W } = AQUA, TOP = F + W, rich = () => level().many > 0.5;
/** What a ray from `a` towards `r` meets in the tank: the gravel, or as much water as lies in between. */
const MIRROR = `
    uniform sampler2D uBed; uniform vec3 uFog; uniform float uD;
    float met; // 1 where it was the gravel
    vec3 seen(vec3 a, vec3 r) {
        met = 0.0;
        float far = min((r.x > 0.0 ? ${X.toFixed(1)} - a.x : ${X.toFixed(1)} + a.x) / max(abs(r.x), 1e-3), (r.z > 0.0 ? ${Z.toFixed(1)} - a.z : ${Z.toFixed(1)} + a.z) / max(abs(r.z), 1e-3)); vec3 c = mix(uFog * 0.62, uFog, 0.5 + 0.5 * r.y);
        if (r.y < -0.001) { float d = (a.y - ${F.toFixed(1)}) / -r.y; if (d < far) { vec2 q = (a + r * d).xz; c = texture2D(uBed, q / ${WARE.gravel.size.toFixed(1)}).rgb * 0.95; far = d; met = 1.0; } }
        far *= uD; return mix(uFog, c, exp(-far * far));
    }`;
let fog = null;
const shared = () => (fog ??= { uFog: { value: world.fog.color }, uD: { value: 0 }, uTime: WATER.all.uTime });

export function surfaceOf() {
    WATER.y = TOP; const deep = rich(), n = level().cut, mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, 2 * Z, Math.round(66 * n), Math.round(38 * n)).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared(), uBed: { value: picture('gravel') }, uLamp: { value: 1 } },
        vertexShader: `uniform float uTime; varying vec3 vAt; varying vec3 vN; void main() { vec3 p = position; float gx = 0.0, gz = 0.0, a; ${WAVES.map(([a, b, w, k]) => `a = ${a.toFixed(4)} * p.x + ${b.toFixed(4)} * p.z + ${w.toFixed(3)} * uTime; p.y += ${k.toFixed(3)} * sin(a); gx += ${(a * k).toFixed(5)} * cos(a); gz += ${(b * k).toFixed(5)} * cos(a);`).join(' ')} vN = vec3(-gx, 1.0, -gz); vec4 w = modelMatrix * vec4(p, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform float uTime, uLamp; varying vec3 vAt; varying vec3 vN; ${MIRROR}
            void main() {
                vec2 q = vAt.xz; vec3 n = vec3(vN.x + 0.05 * sin(q.x * 0.061 + q.y * 0.043 + uTime * 1.7) + 0.04 * sin(q.x * 0.13 - q.y * 0.09 - uTime * 2.3) + 0.014 * sin(q.y * 0.21 + uTime * 2.9), 1.0, vN.z + 0.05 * sin(q.y * 0.067 - q.x * 0.038 - uTime * 1.5) + 0.04 * sin(q.y * 0.14 + q.x * 0.1 + uTime * 2.1) + 0.014 * sin(q.x * 0.19 - uTime * 2.6)); n = normalize(n);
                vec3 v = normalize(vAt - cameraPosition); float d = distance(vAt, cameraPosition) * uD, k = abs(dot(n, v)); vec3 c; float alpha;
                float bar = exp(-pow((vAt.z + v.z * 60.0 - ${AQUA.lamp.z.toFixed(1)}) * 0.013, 2.0)) * smoothstep(${(AQUA.lamp.half + 120).toFixed(1)}, ${(AQUA.lamp.half - 60).toFixed(1)}, abs(vAt.x)) * uLamp;
                if (v.y < 0.0) { c = mix(uFog * 0.7, vec3(1.0, 0.97, 0.9), 0.2 + 0.6 * pow(1.0 - k, 4.0) + 0.3 * bar); alpha = mix(0.35, 0.9, pow(1.0 - k, 3.0)); }
                else { // the window overhead, its rim, and the mirror outside of it
                    float win = smoothstep(0.50, 0.68, k); vec3 up = mix(uFog * 1.06, vec3(1.0, 0.985, 0.94), (0.28 + 0.34 * smoothstep(0.6, 1.0, k)) * (0.35 + 0.65 * uLamp) + 0.7 * bar);
                    vec3 m = ${deep ? 'seen(vAt, reflect(v, -n))' : 'uFog * (0.72 + 0.2 * k)'}; c = mix(m * 0.9, up, win) + vec3(0.5, 0.6, 0.55) * uLamp * 0.5 * smoothstep(0.13, 0.0, abs(k - 0.6)) * (0.4 + 0.6 * bar); alpha = mix(0.97, 0.8, win); c = mix(uFog, c, exp(-d * d));
                }
                gl_FragColor = vec4(c, alpha);
            }` }));
    mesh.position.y = TOP; mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.name = 'water'; mesh.userData.noHit = true; top = mesh; return mesh;
}
let top = null;

export function glass(scene) {
    const deep = rich(), list = [[2 * X, [0, 0, -Z], 0], [2 * Z, [X, 0, 0], -Math.PI / 2], [2 * Z, [-X, 0, 0], Math.PI / 2]], material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared(), uBed: { value: picture('gravel') } },
        vertexShader: 'varying vec3 w; varying vec3 n; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; n = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `varying vec3 w; varying vec3 n; uniform float uTime; ${MIRROR}
            void main() {
                vec3 v = normalize(w - cameraPosition); float d = distance(w, cameraPosition) * uD, k = abs(dot(v, n)), gloss = 0.045 * smoothstep(0.55, 1.0, sin((w.x + w.z) * 0.006 + w.y * 0.004)), rim = ${TOP.toFixed(1)} + 2.0 * sin(w.x * 0.02 + w.z * 0.02 + uTime * 1.2);
                if (w.y > rim) { gl_FragColor = vec4(1.0, 1.0, 1.0, 0.05 + gloss); return; }
                float a = 1.0 - 0.94 * exp(-d * d), line = smoothstep(9.0, 0.0, rim - w.y); vec3 c = uFog;
                ${deep ? `float m = 0.72 * smoothstep(0.52, 0.14, k); if (m > 0.0) { vec3 q = mix(uFog, seen(w, reflect(v, n)), exp(-d * d)); m *= 0.3 + 0.7 * met; c = mix(c * a, q, m) / max(a + m - a * m, 0.01); a = a + m - a * m; }` : ''}
                c = mix(c, vec3(1.0), gloss + 0.5 * line); gl_FragColor = vec4(c, min(1.0, a + gloss + 0.4 * line));
            }` }), map = film();
    const slime = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), films = [];
    for (const [w, at, ry] of list) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 770), material); m.position.set(at[0], F + 382, at[2]); m.rotation.y = ry; m.renderOrder = -1; m.userData.noHit = true; scene.add(m);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(w, W), slime); s.position.set(at[0] * 0.998, F + W / 2, at[2] * 0.998); s.rotation.y = ry; s.userData.noHit = true; scene.add(s); films.push(s);
    }
    return { step(density, clear) { shared().uD.value = density; slime.opacity = (1 - clear) * 0.85; for (const s of films) s.visible = clear < 0.995; } };
}

function shafts(scene) {
    const P = [], U = [], r = stream(5), L = AQUA.lamp; // leaning sheets, brightest at the top
    for (let i = 0; i < 9; i++) { const x = -L.half + 70 + i * (2 * L.half - 140) / 8 + r(-30, 30), a = r(-0.5, 0.5), w = r(46, 100), dx = (x / L.half) * 130 + r(-40, 40), dz = r(-90, 150), c = Math.cos(a), s = Math.sin(a), q = [[x - w * c, F + 596, L.z - w * s], [x + w * c, F + 596, L.z + w * s], [x + dx + w * 2 * c, F + 20, L.z + dz + w * 2 * s], [x + dx - w * 2 * c, F + 20, L.z + dz - w * 2 * s]], uv = [[0, 1], [1, 1], [1, 0], [0, 0]]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); U.push(uv[k][0], uv[k][1], i * 1.7); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(U, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared(), k: { value: 0 } }, vertexShader: 'attribute vec3 at; varying vec3 u; varying float d; void main() { u = at; vec4 m = modelViewMatrix * vec4(position, 1.0); d = -m.z; gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform float uTime, k; varying vec3 u; varying float d; void main() { float x = u.x, edge = smoothstep(0.0, 0.3, x) * smoothstep(1.0, 0.7, x), ray = 0.55 + 0.45 * sin(x * 21.0 + u.z * 3.0 + uTime * 0.5) * sin(x * 9.0 - uTime * 0.31 + u.z); gl_FragColor = vec4(vec3(1.0, 0.99, 0.86) * k * 0.15 * edge * ray * u.y * u.y * smoothstep(40.0, 190.0, d), 1.0); }' }));
    m.renderOrder = 2; m.userData.noHit = true; scene.add(m); return k => { m.material.uniforms.k.value = k; m.visible = k > 0.02; };
}
function specks(scene) {
    const n = Math.round(460 * level().many), P = new Float32Array(n * 3), r = stream(31); for (let i = 0; i < n; i++) { P[i * 3] = r(-X + 20, X - 20); P[i * 3 + 1] = r(0, W - 20); P[i * 3 + 2] = r(-Z + 20, Z - 20); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared(), k: { value: 1 } },
        vertexShader: `uniform float uTime; varying float a; void main() { vec3 q = position; float ph = q.x * 0.37 + q.z; q.x += 26.0 * sin(uTime * 0.11 + ph); q.z += 20.0 * cos(uTime * 0.13 + ph * 1.3); q.y = ${F.toFixed(1)} + 10.0 + mod(q.y - uTime * 4.0 + ph, ${(W - 30).toFixed(1)}); vec4 m = modelViewMatrix * vec4(q, 1.0); a = smoothstep(600.0, 120.0, -m.z) * smoothstep(14.0, 50.0, -m.z); gl_PointSize = clamp(${rich() ? '900.0' : '600.0'} / -m.z, 1.0, 5.0); gl_Position = projectionMatrix * m; }`,
        fragmentShader: 'uniform vec3 uFog; uniform float k; varying float a; void main() { vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(mix(uFog, vec3(1.0), 0.6), a * k * smoothstep(0.5, 0.1, length(q))); }' })); m.frustumCulled = false; m.renderOrder = 2; m.userData.noHit = true; scene.add(m);
    return (lamp, clear) => { m.material.uniforms.k.value = (0.25 + 0.35 * (1 - clear)) * (0.3 + 0.7 * lamp); };
}
/** Glassy red shrimps that pick at the moss, and hop off when the submarine comes too near. */
function shrimps(scene) {
    const list = [p(taper([[0, 3, 9], [0, 4.4, 3], [0, 4.2, -4], [0, 2, -10], [0, 1, -13]], u => 0.9 + 2.2 * Math.sin(Math.PI * (0.12 + 0.72 * u)), 9, 8), 0xf0503a), p(ball(0.7, 5), 0x14161a, 1.4, 4.2, 7.4), p(ball(0.7, 5), 0x14161a, -1.4, 4.2, 7.4), p(new THREE.ConeGeometry(2.6, 5, 5), 0xffb0a0, 0, 1, -14, { rx: -Math.PI / 2, sz: 0.3 })]; for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) list.push(p(taper([[s * 1.4, 2.4, 4 - k * 3], [s * 4, 2.6, 4 - k * 3.4], [s * 5, -0.6, 3 - k * 3.6]], () => 0.34, 3, 3), 0xffc4b4)); list.push(p(taper([[s * 0.8, 4.4, 9], [s * 5, 7, 16], [s * 9, 5, 22]], u => 0.3 - 0.15 * u, 5, 3), 0xffc4b4)); } for (let k = 0; k < 3; k++) list.push(p(new THREE.TorusGeometry(3.1 - k * 0.3, 0.3, 3, 8, Math.PI), 0xfff0e8, 0, 3.6 - k * 0.3, -k * 3.4));
    const g = bake(list); g.userData = {}; const [rx, rz] = AQUA.root, [cx, cz] = AQUA.cave, spots = [[rx - 20, 177, rz + 12], [rx + 30, 169, rz + 16], [rx - 76, 156, rz + 8], [cx - 60, 130, cz + 20], [cx + 40, 130, cz - 14], [cx + 90, 128, cz + 30], [-230, 7, -330], [150, 7, 60], [-60, 8, 60], [540, 8, 60], [-400, 8, 250], [20, 8, -300]].slice(0, Math.round(12 * level().many + 1)), mesh = new THREE.InstancedMesh(g, soak(kitMaterial({ flatShading: false, roughness: 0.25, side: THREE.DoubleSide, emissive: 0x200806 })), spots.length); mesh.frustumCulled = false; mesh.userData.noHit = true; scene.add(mesh);
    const all = spots.map((q, i) => ({ home: new THREE.Vector3(q[0], F + q[1], q[2]), at: new THREE.Vector3(q[0], F + q[1], q[2]), a: i * 2.1, hop: 0 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    return (t, s) => { all.forEach((o, i) => { const d = o.at.distanceTo(plane.position); if (d < 70 && o.hop <= 0) { o.hop = 1; o.a = Math.atan2(plane.position.x - o.at.x, plane.position.z - o.at.z); } if (o.hop > 0) o.hop = Math.max(0, o.hop - s * 0.9); const k = Math.sin(o.hop * Math.PI); o.at.copy(o.home); o.at.x += 7 * Math.sin(t * 0.2 + i) - Math.sin(o.a) * 46 * k; o.at.z += 5 * Math.cos(t * 0.17 + i * 2) - Math.cos(o.a) * 46 * k; o.at.y += 30 * k + 2 + 0.5 * Math.sin(t * 5 + i); m.compose(o.at, q.setFromEuler(e.set(-0.3 * k, o.a + 0.5 * Math.sin(t * 0.3 + i) * (1 - k), 0)), one); mesh.setMatrixAt(i, m); }); mesh.instanceMatrix.needsUpdate = true; };
}
export function drifting(scene) { const light = rich() ? shafts(scene) : () => {}, dust = specks(scene), crew = shrimps(scene); return { step(t, s, lamp, clear) { light(lamp * clear); dust(lamp, clear); crew(t, s); if (top) top.material.uniforms.uLamp.value = lamp; } }; }
