/** Building blocks for monsters (looks/bosses.js, looks/myths.js, looks/minions.js): limbs, segments, teeth, eyes, boulders. */
import { body, curve, skin } from '../../core/loft.js';
import { fxRandom } from '../../core/offSeed.js';
import { BONE, GLASS, LAMP, P, PLAIN, at, ball, lookMaterial, newLookMaterial, pipe, smooth, turned } from '../../core/skins.js';
import { LOGIC_LAYER } from '../../core/batches.js';

const _a = new THREE.Color(), _b = new THREE.Color();
/** The colour `t` of the way from a to b. */
export const mix = (a, b, t) => _a.set(a).lerp(_b.set(b), Math.min(1, Math.max(0, t))).getHex();
/** Smooth noise −1…1 over space, `s` its patch size. */
export const noise = ([x, y, z], s) => (Math.sin(x / s * 2.1 + Math.sin(y / s * 1.7) * 1.3) + Math.sin(y / s * 1.9 + Math.sin(z / s * 2.3) * 1.2) + Math.sin(z / s * 2.2 + Math.sin(x / s * 1.6) * 1.4)) / 3;
/** A hide in two tones, mottled in patches `s` wide. */
export const mottled = (a, b, s) => smooth(p => mix(a, b, 0.5 + 0.9 * noise(p, s)));

/** A body (core/loft.js) whose ends are rounded off instead of open. */
export function rounded(stations, opts) {
    const end = (s, dir) => [0.3, 0.42].map((out, i) => { const k = i ? 0.06 : 0.72, mid = (s.top + s.bottom) / 2; return { ...s, z: s.z + dir * out * Math.min(s.w, (s.top - s.bottom) / 2) * 1.6, w: s.w * k, top: mid + (s.top - mid) * k, bottom: mid + (s.bottom - mid) * k }; });
    return body([...end(stations[0], 1).reverse(), ...stations, ...end(stations[stations.length - 1], -1)], opts);
}
/** The height of a body's underside at z. */
export const underside = stations => curve([...stations].reverse().map(s => [s.z, s.bottom]));
/** An upright body from stations { y, w, front, back, n?, x? }, top first: half width and how far it reaches forward and back. */
export const upright = (stations, opts) => rounded(stations.map(({ y, w, front, back, n }) => ({ z: y, w, top: back, bottom: -front, n: n ?? 2 })), opts).rotateX(-Math.PI / 2);
/** One link of a chain of joints (bossModels.js chain): from the joint along `dir` for `len`, r0 → r1, rounded so links overlap. */
export function link(dir, len, r0, r1, seg = 16) {
    const g = turned([[0.02, -r0 * 0.8], [r0 * 0.72, -r0 * 0.62], [r0 * 0.99, 0], [r0 * 0.97 + r1 * 0.03, len * 0.25], [(r0 + r1) / 2, len * 0.55], [r1, len], [r1 * 0.7, len + r1 * 0.6], [0.02, len + r1 * 0.8]], seg);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
}
/** A tooth, claw or thorn of length `len`, from its root at x, y, z toward `dir`, curved by `bend` toward `to`. */
export function thorn([x, y, z], dir, len, r, color = 0xefe6cc, bend = 0, to = [0, 0, -1], finish = BONE, seg = 7) {
    const d = new THREE.Vector3(...dir).normalize(), b = new THREE.Vector3(...to), p = t => { const v = d.clone().multiplyScalar(len * t).addScaledVector(b, bend * len * t * t); return [x + v.x, y + v.y, z + v.z]; };
    return P(pipe([p(-0.12), p(0.25), p(0.6), p(1)], t => r * (1 - t) ** 0.8 + 0.01, seg, bend ? 6 : 3), color, finish);
}
/** An eye: a glossy ball with a slit or round pupil looking along `look`. */
export function eye([x, y, z], r, look, { iris = 0xffc930, pupil = 0x0a0a0a, slit = true } = {}) {
    const d = new THREE.Vector3(...look).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d), put = g => at(g.applyQuaternion(q), x, y, z);
    return [P(put(ball(r)), iris, LAMP), P(put(at(ball(r * 0.6, slit ? 0.3 : 0.8, 1.15, 0.4, 10, 8), 0, 0, r * 0.82)), pupil, GLASS), P(put(at(ball(r * 0.16), r * 0.3, r * 0.4, r * 0.93)), 0xffffff, PLAIN)];
}
/** A rough rock about r across; every call another. */
export function boulder(r, sx = 1, sy = 1, sz = 1, detail = 2) {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, cuts = Array.from({ length: 9 }, () => ({ n: new THREE.Vector3(fxRandom() - 0.5, fxRandom() - 0.5, fxRandom() - 0.5).normalize(), d: r * (0.72 + fxRandom() * 0.2) })), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { // planes cut off the ball: flat faces with sharp edges between
        v.fromBufferAttribute(p, i);
        for (const { n, d } of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); }
        v.multiplyScalar(1 + 0.035 * Math.sin(v.x * 7 / r + v.y * 5 / r) + 0.03 * Math.sin(v.z * 9 / r));
        p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.computeVertexNormals();
    return g;
}
/** A bat's wing or a fin: a membrane sagging between spars from `root` points to `edge` points (same number of each). */
export function membraneSkin(root, edge, sag = 0.06, steps = 6) {
    const rows = [], n = root.length;
    for (let i = 0; i < n - 1; i++) for (let k = i ? 1 : 0; k <= steps; k++) {
        const t = k / steps, dip = Math.sin(t * Math.PI), a = root[i].map((v, c) => v + (root[i + 1][c] - v) * t), b = edge[i].map((v, c) => v + (edge[i + 1][c] - v) * t), span = Math.hypot(...a.map((v, c) => b[c] - v));
        const scallop = b.map((v, c) => v + (a[c] - v) * dip * 0.13); // the free edge is drawn in between the spars
        rows.push([0, 0.25, 0.5, 0.75, 1].map(q => a.map((v, c) => v + (scallop[c] - v) * q - (c === 1 ? dip * Math.sin(q * 2.4) * span * sag : 0))));
    }
    const make = flip => skin(rows, { closed: false, flip });
    return [make(false), make(true)];
}

// --- Rigs ----------------------------------------------------------------------------------------------------------------------------
/** Everything built under `root` so far is only what it collides with: it is not drawn. */
export function hullOnly(root) { root.traverse(o => { if (o.isMesh) o.layers.set(LOGIC_LAYER); }); }
/** Hang a look on a joint: drawn, never hit. */
export function wear(parent, geometry, material = lookMaterial()) {
    const m = new THREE.Mesh(geometry, material);
    m.userData.noHit = true; m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
}
/** A look material that glows in `color`; its emissiveIntensity is the boss's to play with. */
export const glowLook = (color, intensity = 1) => newLookMaterial({ emissive: color, emissiveIntensity: intensity });
