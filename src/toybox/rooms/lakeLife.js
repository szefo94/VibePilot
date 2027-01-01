/**
 * What moves at the lake by itself: a heron in the shallows, frogs on the lilies, dragonflies over them, swallows, smoke from the hut and steam
 * from the cup, mist on the far shore; below, shafts of light and what drifts in the water. None of it can be hit, and there is less of it on
 * lower graphics.
 *
 *   buildLife(group) → { step(s) }: s seconds later
 *
 * Every y is measured from the bed. Nothing three.js is built when this module loads.
 */
import { groundLevel as F } from '../../config.js';
import { fxRandom } from '../../core/offSeed.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { camera } from '../../core/scene.js';
import { PUFF, emit } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { canvasTexture, stream, tube } from '../../world/roomKit.js';
import { p } from '../models.js';
import { ball } from './atticClutter.js';
import { LAKE } from './lakeMap.js';
import { LILIES, height } from './lakeShore.js';
import { wet } from './lakeWater.js';
import { pad as leaf } from './lakePaint.js';
import { plainly } from './lookKit.js';
import { TAU } from './spaceKit.js';
import { dress, level } from './waterKit.js';

const W = LAKE.water, SMOKE = [0.84, 0.84, 0.86], STEAM = [0.96, 0.94, 0.9], both = fn => [-1, 1].flatMap(fn);
let M, Q, E, V, S;
const put = (mesh, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => mesh.setMatrixAt(i, M.compose(V.set(x, F + y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)));
const made = parts => dress(new THREE.Mesh(bake(plainly(parts)), kitMaterial({ flatShading: false, roughness: 0.7, metalness: 0, side: THREE.DoubleSide })));
/** Flat shapes [[x, y, z] × 3, …] in one colour, white if they get theirs later. */
function flat(list, color = 0xffffff) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(2), 3)); g.computeVertexNormals(); return p(g, color); }
const flock = (shape, material, n, group) => { const m = new THREE.InstancedMesh(shape, material, n); m.frustumCulled = false; group.add(m); return m; };

/** It stands where the water reaches its knees, looks about, and now and then looks for a fish. */
function heron(group) {
    const a = 2.25, GREY = 0x8f9ca8, PALE = 0xe4e6e2, INK = 0x2a3038, LEG = 0xb09050; let d = 700; while (d < 1200 && height(Math.sin(a) * d, Math.cos(a) * d) < W - 22) d += 4;
    const at = [Math.sin(a) * d, height(Math.sin(a) * d, Math.cos(a) * d), Math.cos(a) * d], bird = new THREE.Group(), body = made([
        p(ball(1, 14), GREY, 0, 66, -3, { sx: 10, sy: 11, sz: 21, rx: -0.3 }), p(ball(1, 10), PALE, 0, 68, 11, { sx: 7, sy: 9, sz: 8 }), ...both(s => [p(ball(1, 12), 0x76848f, s * 8, 67, -6, { sx: 3.4, sy: 8.4, sz: 20, rx: -0.34 }), p(ball(1, 8), INK, s * 7.4, 59, -23, { sx: 2.4, sy: 3, sz: 10, rx: -0.5 }), p(tube([[s * 4, 58, -1], [s * 4.4, 30, -5], [s * 4, 0, 0]], 1, 8, 5), LEG), ...[-0.6, 0, 0.6].map(k => p(tube([[s * 4, 1, 0], [s * 4 + Math.sin(k) * 9, 0.5, Math.cos(k) * 9]], 0.6, 2, 4), LEG))]), p(ball(1, 8), GREY, 0, 57, -26, { sx: 4, sy: 2, sz: 9, rx: -0.5 }),
    ]), neck = made([
        p(tube([[0, 0, 0], [0, 12, 10], [0, 26, 3], [0, 40, 1], [0, 50, 6]], 2.9, 18, 8), PALE), ...both(s => p(tube([[s * 1.6, 4, 7], [s * 1.5, 22, 6.6], [s * 1, 36, 3.6]], 0.6, 8, 4), INK)), p(ball(1, 12), PALE, 0, 52, 9, { sx: 3.6, sy: 3.7, sz: 6.6 }), p(new THREE.ConeGeometry(1.9, 24, 7), 0xd8a040, 0, 51, 26, { rx: Math.PI / 2 + 0.06 }), p(tube([[0, 55, 10], [0, 55, 2], [0, 50, -9]], 1.1, 8, 5), INK), ...both(s => [p(ball(1.1, 7), 0xf0c840, s * 3, 53, 12), p(ball(0.6, 6), 0x101010, s * 3.9, 53, 12.3)]),
    ]);
    neck.position.set(0, 70, 13); bird.add(body, neck); bird.position.set(at[0], F + at[1], at[2]); bird.rotation.y = a + 2.4; bird.scale.setScalar(1.25); bird.traverse(o => { o.castShadow = true; }); group.add(bird);
    let t = 0, strike = 9; return s => { t += s; if ((strike -= s) < -3) strike = 9 + fxRandom() * 12; const k = strike < 0 ? Math.sin(Math.min(1, -strike / 3) * Math.PI) ** 3 : 0; neck.rotation.set(1.5 * k + 0.05 * Math.sin(t * 0.7), (1 - k) * 0.6 * Math.sin(t * 0.37) * Math.sin(t * 0.13), 0); };
}

/** One frog to a bed of lilies, its throat going. */
function frogs(group) {
    const list = LILIES.slice(0, 4).map(([x, z], i) => { const f = made([p(ball(1, 12), 0x5f9038, 0, 4, 0, { sx: 5, sy: 3.7, sz: 7, rx: -0.35 }), p(ball(1, 10), 0xd6dca0, 0, 2.9, 1.6, { sx: 4.2, sy: 2.8, sz: 5.8, rx: -0.3 }), p(ball(1, 10), 0x6a9c40, 0, 6, 5, { sx: 4.2, sy: 2.6, sz: 4 }), ...both(s => [p(ball(1.5, 8), 0x7aac48, s * 2.7, 8.2, 5.4), p(ball(1, 7), 0xe8c040, s * 3.3, 8.5, 6), p(ball(0.6, 6), 0x101010, s * 3.7, 8.6, 6.5), p(ball(1, 8), 0x4f7e30, s * 5.4, 2.4, -3, { sx: 2, sy: 2.3, sz: 5, ry: s * 0.5 }), p(tube([[s * 3.6, 3, 4], [s * 5.4, 1, 6], [s * 5, 0.3, 9]], 0.8, 5, 5), 0x6a9c40)])]); f.position.set(x + 10, 0, z + 10); f.rotation.y = i * 2.1; f.scale.setScalar(1.7); group.add(f); return f; });
    const pad = new THREE.Mesh(new THREE.CircleGeometry(26, 22, 0.2, TAU - 0.4).rotateX(-Math.PI / 2), wet(new THREE.MeshLambertMaterial({ map: leaf(), color: 0xa9d07a, side: THREE.DoubleSide }), 'frogpad')); let t = 0; for (const f of list) { const m = new THREE.Mesh(pad.geometry, pad.material); m.scale.setScalar(1 / 1.7); m.position.y = 0.1; f.add(m); }
    return s => { t += s; list.forEach((f, i) => { const { x, z } = f.position; f.position.y = level(x, z) + 2.6; f.scale.y = 1.7 * (1 + 0.05 * Math.max(0, Math.sin(t * 5 + i)) * (Math.sin(t * 0.6 + i * 2) > 0 ? 1 : 0)); }); };
}

/** Dragonflies stand in the air, then are somewhere else. */
function dragonflies(group, n) {
    const r = stream(91), skin = kitMaterial({ flatShading: false, roughness: 0.3, metalness: 0.2 }), body = flock(bake(plainly([p(tube([[0, 0, 2], [0, 0, -14]], 0.6, 4, 5), 0xffffff), p(ball(1.3, 8), 0xffffff, 0, 0.2, 3, { sz: 1.6 }), p(ball(1.3, 8), 0x3a2c20, 0, 0.3, 6)])), skin, n, group), wing = flock(flat(both(s => [[[s, 0, 3], [s * 14, 0, 6], [s * 14, 0, 3]], [[s, 0, 3], [s * 14, 0, 3], [s, 0, 1.6]], [[s, 0, 1], [s * 12, 0, -1], [s * 11, 0, -4.6]], [[s, 0, 1], [s * 11, 0, -4.6], [s, 0, -1]]])).geo, new THREE.MeshBasicMaterial({ color: 0xe4f4ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), n, group), c = new THREE.Color();
    const all = Array.from({ length: n }, (_, i) => { const [x, z] = LILIES[i % LILIES.length]; body.setColorAt(i, c.setHex([0x3a8fd0, 0x3fa86a, 0xd0503a][i % 3], THREE.LinearSRGBColorSpace)); return { x, z, at: [x + r(-90, 90), W + r(16, 40), z + r(-90, 90)], to: [x, W + 24, z], wait: r(0, 3), yaw: r(0, TAU), k: i }; }); let t = 0;
    return s => { t += s; all.forEach((o, i) => { if ((o.wait -= s) < 0) { o.wait = 0.9 + fxRandom() * 2.4; o.to = [o.x + (fxRandom() - 0.5) * 230, W + 13 + fxRandom() * 36, o.z + (fxRandom() - 0.5) * 230]; o.yaw = Math.atan2(o.to[0] - o.at[0], o.to[2] - o.at[2]); } const k = Math.min(1, s * 4.5); for (let j = 0; j < 3; j++) o.at[j] += (o.to[j] - o.at[j]) * k; const [x, y, z] = o.at, h = y + Math.sin(t * 3 + i) * 1.2; put(body, i, x, h, z, 0, o.yaw, 0, 1.15); put(wing, i, x, h + 1, z, 0, o.yaw, 0.1 * Math.sin(t * 61 + i), 1.15); }); body.instanceMatrix.needsUpdate = wing.instanceMatrix.needsUpdate = true; };
}

/** Swallows: wide rounds, low over the water for a sip, never near the plane. */
function swallows(group, n) {
    const r = stream(92), ink = 0x26304a, shape = bake(plainly([p(ball(1, 8), ink, 0, 0, 0, { sx: 1.8, sy: 1.7, sz: 6.4 }), p(ball(1, 7), 0xf0e4d4, 0, -0.7, 0.6, { sx: 1.5, sy: 1.5, sz: 5 }), p(ball(1, 7), 0xb0482c, 0, -0.2, 5, { sx: 1.1, sy: 1.1, sz: 1.5 }), flat(both(s => [[[s * 0.6, 0, -4], [s * 3.6, 0, -15], [0, 0, -7]], [[s, 0.5, 3], [s * 8, 2, 3.4], [s, 0.5, -2]], [[s * 8, 2, 3.4], [s * 17, 2.6, -6], [s, 0.5, -2]]]), ink)])), m = flock(shape, kitMaterial({ flatShading: false, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }), n, group);
    const all = Array.from({ length: n }, () => ({ a: r(0, TAU), q: r(420, 880), v: r(0.3, 0.48) * (r() < 0.5 ? -1 : 1), k: r(0, 9), up: 0 })); let t = 0;
    return s => { t += s; all.forEach((o, i) => { o.a += o.v * s; const q = o.q * (1 + 0.2 * Math.sin(o.a * 3 + o.k)), x = Math.sin(o.a) * q, z = Math.cos(o.a) * q, low = W + 150 - 135 * Math.sin(t * 0.33 + o.k) ** 9 + 60 * Math.sin(t * 0.5 + o.k * 3), near = plane.position.distanceToSquared(V.set(x, F + low + o.up, z)) < 190 ** 2; o.up += ((near ? 170 : 0) - o.up) * Math.min(1, s * 1.6); const beat = Math.sin(t * 1.1 + o.k) > -0.2 ? Math.sin(t * 22 + o.k) : 0.3; put(m, i, x, Math.max(W + 9, low) + o.up, z, 0, o.a + Math.sign(o.v) * Math.PI / 2, -Math.sign(o.v) * 0.5, 1.5, 1.5 * (0.4 + 2.4 * beat), 1.5); }); m.instanceMatrix.needsUpdate = true; };
}

/** Morning mist where the reeds are, in a few slow sheets. */
function mist(group) {
    const map = canvasTexture(128, 64, (x, w, h) => { for (let i = 0; i < 9; i++) { const a = w * (0.2 + 0.075 * i), b = h * (0.5 + 0.1 * Math.sin(i * 2.3)), q = h * (0.26 + 0.1 * Math.sin(i * 1.7)), g = x.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } }), sheets = [[-760, -820, 0.6], [-120, -1130, 0.05], [700, -860, -0.6], [1010, 60, -1.5], [-1020, 120, 1.5], [500, 1010, 3.5], [-480, 1020, 2.7]].map(([x, z, ry]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 110), new THREE.MeshBasicMaterial({ map, color: 0xf4ecdc, transparent: true, opacity: 0.4, depthWrite: false })); m.position.set(x, F + W + 46, z); m.rotation.y = ry; m.renderOrder = 2; group.add(m); return m; }); let t = 0;
    return s => { t += s; const above = camera.position.y > F + W; sheets.forEach((m, i) => { m.visible = above; m.position.x += 5 * s * Math.sin(t * 0.05 + i); m.material.opacity = 0.34 + 0.1 * Math.sin(t * 0.21 + i * 1.9); }); };
}

/** Shafts of light under the surface, and specks that stay about the eye. */
function below(group, n) {
    const ramp = canvasTexture(32, 64, (x, w, h) => { const im = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = Math.sin(i / (w - 1) * Math.PI) ** 2 * (1 - j / h) ** 1.4, o = (j * w + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255 * k; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); }), r = stream(93), all = new THREE.Group();
    const shafts = quality().detail ? Array.from({ length: 11 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r(34, 90), 330).translate(0, -165, 0), new THREE.MeshBasicMaterial({ map: ramp, color: 0x9fe0d0, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.set(Math.sin(i * 2.4) * (180 + i * 48), F + W - 4, Math.cos(i * 2.4) * (180 + i * 48)); all.add(m); return m; }) : [];
    const B = 420, pos = new Float32Array(Array.from({ length: n * 3 }, () => r(0, B))), g = new THREE.BufferGeometry(), dust = new THREE.Points(g, new THREE.PointsMaterial({ map: canvasTexture(16, 16, x => { const q = x.createRadialGradient(8, 8, 0, 8, 8, 8); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 16, 16); }), color: 0xc8e8d8, size: 2, transparent: true, opacity: 0.5, depthWrite: false })); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dust.frustumCulled = false; all.add(dust); group.add(all); let t = 0; const wrap = (v, c) => c - B / 2 + (((v - c + B / 2) % B) + B) % B;
    return s => {
        t += s; const c = camera.position; if (!(all.visible = c.y < F + W)) return;
        shafts.forEach((m, i) => { m.rotation.set(0, Math.atan2(c.x - m.position.x, c.z - m.position.z), 0.2 + 0.05 * Math.sin(t * 0.2 + i), 'ZYX'); m.material.opacity = 0.42 * (0.55 + 0.45 * Math.sin(t * 0.5 + i * 1.7)) * Math.min(1, Math.hypot(c.x - m.position.x, c.z - m.position.z) / 160); });
        for (let i = 0; i < pos.length; i += 3) { pos[i] = wrap(pos[i] + 3 * s * Math.sin(t * 0.3 + i), c.x); pos[i + 1] = Math.min(F + W - 2, wrap(pos[i + 1] - 1.6 * s, c.y)); pos[i + 2] = wrap(pos[i + 2] + 2.4 * s, c.z); } g.attributes.position.needsUpdate = true;
    };
}

export function buildLife(group) {
    M = new THREE.Matrix4(); Q = new THREE.Quaternion(); E = new THREE.Euler(0, 0, 0, 'YXZ'); V = new THREE.Vector3(); S = new THREE.Vector3();
    const own = new THREE.Group(), { name, detail } = quality(), high = name === 'high', movers = [swallows(own, detail ? 7 : 3), below(own, high ? 260 : detail ? 150 : 70), ...(detail ? [heron(own), frogs(own), dragonflies(own, high ? 11 : 6), mist(own)] : [])], top = height(0, -1500) + 546; let smoke = 0, steam = 0;
    own.traverse(o => { o.userData.noHit = true; }); group.add(own);
    return { step(s) {
        for (const step of movers) step(s);
        if (camera.position.y < F + W) return;
        if ((smoke -= s) <= 0) { smoke = detail ? 0.5 : 1.2; emit(PUFF, 232, F + top, -1638, { vx: 16, vy: 42, vz: 8, life: 7, s0: 14, s1: 84, color: SMOKE, a: 0.24, drag: 0.1 }); }
        if (detail && (steam -= s) <= 0) { steam = 0.3; emit(PUFF, 99, F + 400, -677, { vx: (fxRandom() - 0.5) * 5, vy: 15, life: 1.9, s0: 3, s1: 11, color: STEAM, a: 0.26 }); }
    } };
}
