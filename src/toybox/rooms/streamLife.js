/**
 * What stirs along the stream by itself: butterflies over the flowers, damselflies at the reeds, the meadow steaming in the sun, and drops that still fall
 * from the footbridge. None of it can be hit, and there is less of it on lower graphics.
 *
 *   buildStreamLife(group) → { step(s) }: s seconds later
 *
 * Nothing three.js is built when this module loads.
 */
import { groundLevel as F } from '../../config.js';
import { fxRandom } from '../../core/offSeed.js';
import { quality } from '../../core/quality.js';
import { PUFF, emit } from '../../effects/particles.js';
import { stream as random } from '../../world/roomKit.js';
import { raw } from './lookKit.js';
import { TAU } from './spaceKit.js';
import { groundAt } from './streamLand.js';
import { SAMPLES, at, restLevel, widthAt } from './streamMap.js';
import { haze } from './streamPaint.js';

const DROP = [0.86, 0.93, 0.95], SIDES = [-1, 1];
/** Triangles [[x, y, z] × 3, …] of one wing, its root at the origin, outwards along +x. */
function wings(list) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(2), 3)); g.computeVertexNormals(); return g; }

/** Each beats two wings about its own line of flight. `go(o, s)` moves one. */
function flyers(group, n, shape, material, beat, colors, make, go) {
    const mesh = new THREE.InstancedMesh(shape, material, n * 2), M = new THREE.Matrix4(), A = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), all = Array.from({ length: n }, (_, i) => make(i)); mesh.frustumCulled = false; group.add(mesh); let t = 0;
    all.forEach((o, i) => SIDES.forEach((_, k) => mesh.setColorAt(i * 2 + k, raw(colors[i % colors.length]))));
    return s => { t += s; all.forEach((o, i) => { go(o, s, t, i); const up = beat(t, i); SIDES.forEach((q, k) => { M.makeRotationFromEuler(E.set(0.15, o.way, 0)).setPosition(o.x, o.y, o.z).multiply(A.makeRotationZ(q * up)); M.scale({ x: q * o.size, y: o.size, z: o.size }); mesh.setMatrixAt(i * 2 + k, M); }); }); mesh.instanceMatrix.needsUpdate = true; };
}
function butterflies(group, n) {
    const r = random(91), shape = wings([[[0, 0, 1], [6, 0, 6], [7.4, 0, 1.6]], [[0, 0, 1], [7.4, 0, 1.6], [0, 0, -1]], [[0, 0, 0], [5.6, 0, -0.6], [4.6, 0, -5]], [[0, 0, 0], [4.6, 0, -5], [0.6, 0, -4]]]);
    return flyers(group, n, shape, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x2a2822 }), (t, i) => 0.25 + 1.05 * Math.abs(Math.sin(t * 9 + i * 2)), [0xf6f2e0, 0xf2d24a, 0x8aa8f0, 0xe88a3a], i => { const s = r(150, SAMPLES.s.at(-1) - 100), [x, z] = at(s, (i % 2 ? 1 : -1) * (widthAt(s) + r(30, 90))); return { x, y: 0, z, hx: x, hz: z, a: r(0, TAU), way: 0, size: r(1, 1.5) }; }, (o, s, t, i) => {
        o.a += s * (0.5 + 0.3 * Math.sin(t * 0.7 + i)); const x = o.hx + Math.sin(o.a) * 46 + 12 * Math.sin(t * 1.9 + i), z = o.hz + Math.cos(o.a * 1.3) * 46 + 12 * Math.cos(t * 1.6 + i * 2); o.way = Math.atan2(x - o.x, z - o.z); o.x = x; o.z = z; o.y = F + groundAt(x, z) + 30 + 9 * Math.sin(t * 2.3 + i) + 3 * Math.sin(t * 9 + i);
    });
}
/** They stand in the air, then are somewhere else. */
function damselflies(group, n) {
    const r = random(92), shape = wings([[[0, 0.3, 2], [10, 0, 4.4], [10, 0, 1.8]], [[0, 0.3, 2], [10, 0, 1.8], [0, 0.3, 0.6]], [[0, 0.3, 0], [8.6, 0, -0.6], [8, 0, -3]], [[0, 0.5, 8], [0.8, 0, -13], [0, -0.6, 8]], [[0, 0.5, 8], [0.8, 0.4, 3], [0.8, 0, -13]]]);
    return flyers(group, n, shape, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.8, emissive: 0x102028 }), (t, i) => 0.2 * Math.sin(t * 60 + i), [0x3f9fe0, 0x3fb890, 0x5f78e8], i => { const s = r(150, SAMPLES.s.at(-1) - 100), [x, z] = at(s, (i % 2 ? 1 : -1) * (widthAt(s) - 20)), y = F + restLevel(s) + 24; return { x, y, z, hx: x, hy: y, hz: z, tx: x, ty: y, tz: z, wait: r(0, 3), way: r(0, TAU), size: 1.1 }; }, (o, s) => {
        if ((o.wait -= s) < 0) { o.wait = 0.8 + fxRandom() * 2.2; o.tx = o.hx + (fxRandom() - 0.5) * 120; o.ty = o.hy + (fxRandom() - 0.4) * 30; o.tz = o.hz + (fxRandom() - 0.5) * 120; o.way = Math.atan2(o.tx - o.x, o.tz - o.z); } const k = Math.min(1, s * 4.5); o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.z += (o.tz - o.z) * k;
    });
}
/** The sun draws the rain out of the grass: a few slow sheets, far enough from the water not to hide anything on it. */
function steam(group) {
    const map = haze(), sheets = [[-120, -1180, 0.1], [860, -1060, -0.6], [1080, 420, -1.7], [520, 1090, 3.5], [-420, 1060, 2.8], [-1060, 420, 1.6], [330, 180, 0.9]].map(([x, z, ry]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(760, 84), new THREE.MeshBasicMaterial({ map, color: 0xf2eee0, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, F + groundAt(x, z) + 30, z); m.rotation.y = ry; group.add(m); return m; }); let t = 0;
    return s => { t += s; sheets.forEach((m, i) => { m.position.x += 4 * s * Math.sin(t * 0.05 + i); m.material.opacity = 0.26 + 0.1 * Math.sin(t * 0.21 + i * 1.9); }); };
}

export function buildStreamLife(group) {
    const own = new THREE.Group(), { detail, shadows } = quality(), movers = [butterflies(own, shadows ? 22 : detail ? 12 : 5), ...(detail ? [damselflies(own, shadows ? 16 : 9), steam(own)] : [])], y = F + restLevel(52); let drip = 0;
    own.traverse(o => { o.userData.noHit = true; }); group.add(own);
    return { step(s) { for (const step of movers) step(s); if (detail && (drip -= s) <= 0) { drip = 0.16; const [x, z] = at(52 + (fxRandom() - 0.5) * 46, (fxRandom() - 0.5) * 170); emit(PUFF, x, y + 52, z, { g: 200, life: 0.72, s0: 1.3, s1: 1.1, color: DROP, a: 0.7 }); } } };
}
