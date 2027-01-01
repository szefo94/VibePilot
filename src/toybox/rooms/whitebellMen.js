/**
 * The men of both armies, 2.4 high, hundreds of them: three figures of each kind, and which is drawn depends on how near they are.
 *
 *   crowd(kind, places)   'dark' | 'torch' of the host, 'white' on the walls; places [x, y, z, ry, size] → a group; large crowds fall into companies
 *   band(kind, n)         n of them as one InstancedMesh whose matrices the caller sets each frame
 * Nothing three.js is built when this module loads.
 */
import { quality } from '../../core/quality.js';
import { part } from '../../core/meshkit.js';
import { TAU, both, fine, worked } from './whitebellKit.js';

const IRON = 0x6c6f7c, RUST = 0x7a5644, MAIL = 0x4c4e5a, CLOTH = 0x45343a, RED = 0xa6382c, OAK = 0x6e543c, SKIN = 0xc8946c, SICK = 0x7f8766, STEEL = 0xa8b0bc, WHITE = 0xd8d2c6, BLUE = 0x41669f, GOLD = 0xcf9f46, BOOT = 0x382c26;
const p = (geo, color, x = 0, y = 0, z = 0, t = {}) => part(geo, color, { x, y, z, ...t }), tube = (a, b, h, k = 5) => new THREE.CylinderGeometry(a, b, h, k, 1, true), cone = (r, h, k = 5) => new THREE.ConeGeometry(r, h, k, 1, true), ball = (r, k = 6) => new THREE.SphereGeometry(r, k, 4), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), plate = pts => new THREE.ShapeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(...q))));
/** A rod between two points. */
const bone = (a, b, r0, r1, color, k = 5) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return p(tube(r1, r0, d.length(), k), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { rx: e.x, ry: e.y, rz: e.z }); };
const body = (leg, chest, skin) => [...both(s => [bone([s * 0.2, 0.9, 0], [s * 0.24, 0.1, s * 0.12], 0.19, 0.13, leg), p(box(0.22, 0.16, 0.42), BOOT, s * 0.24, 0.08, s * 0.12 + 0.07), p(ball(0.25, 6), chest, s * 0.43, 1.66, 0)]), p(tube(0.44, 0.31, 0.78, 7), chest, 0, 1.36, 0, { sz: 0.68 }), p(ball(0.25, 7), skin, 0, 1.98, 0.03)];
const shield = (pts, color, mark, x = 0.56, z = 0.2) => { const t = { ry: 1.25 }; return [p(plate(pts), color, x, 1.18, z, t), p(plate(pts), OAK, x - 0.03, 1.18, z - 0.01, { ry: 1.25 + Math.PI }), p(ball(0.11, 5), mark, x + 0.03, 1.22, z + 0.01)]; }, KITE = [[-0.36, 0.44], [0, 0.52], [0.36, 0.44], [0.33, -0.02], [0, -0.66], [-0.33, -0.02]], SPIKED = [[-0.3, 0.5], [0, 0.34], [0.3, 0.5], [0.42, 0], [0.2, -0.3], [0, -0.62], [-0.2, -0.3], [-0.42, 0]];
const spear = (h, tip) => [p(tube(0.035, 0.045, h, 3), OAK, -0.56, h / 2 + 0.15, 0.24), p(cone(0.1, 0.5, 4), tip, -0.56, h + 0.38, 0.24, { sz: 0.45 })], grip = [bone([-0.45, 1.62, 0], [-0.58, 1.3, 0.1], 0.13, 0.11, MAIL), bone([-0.58, 1.3, 0.1], [-0.56, 1.42, 0.27], 0.11, 0.09, RUST)];
const MEN = {
    dark: [() => [...body(CLOTH, MAIL, SICK), p(tube(0.3, 0.46, 0.42, 7), CLOTH, 0, 0.84, 0, { sz: 0.7 }), p(plate([[-0.16, 0], [0.16, 0], [0.12, -0.55], [-0.12, -0.55]]), RED, 0, 1.02, 0.34), p(cone(0.33, 0.62, 7), IRON, 0, 2.28, 0), p(tube(0.3, 0.33, 0.14, 7), RUST, 0, 2.03, 0), p(box(0.07, 0.26, 0.05), IRON, 0, 1.95, 0.29), ...both(s => [p(cone(0.07, 0.34, 4), 0xc9b890, s * 0.34, 2.24, 0, { rz: -s * 0.7 }), p(cone(0.08, 0.3, 4), IRON, s * 0.5, 1.92, 0, { rz: -s * 0.5 })]), bone([0.45, 1.62, 0], [0.54, 1.2, 0.16], 0.13, 0.1, MAIL), ...grip, ...shield(SPIKED, RED, IRON), ...spear(3.9, IRON)],
        () => [p(tube(0.38, 0.28, 1.9, 5), MAIL, 0, 0.95, 0, { sz: 0.7 }), p(cone(0.34, 0.85, 5), IRON, 0, 2.22), p(plate(SPIKED), RED, 0.5, 1.18, 0.24, { ry: 0.9 }), p(plate(SPIKED), OAK, 0.48, 1.18, 0.22, { ry: 0.9 + Math.PI }), ...spear(3.9, IRON).slice(0, 1)], () => [p(cone(0.44, 2.5, 4), 0x53505a, 0, 1.25), p(plate([[-0.3, 1.5], [-0.3, 0.7], [0.3, 0.7], [0.3, 1.5]]), RED, 0.2, 0, 0.42), p(plate([[-0.05, 0], [0.05, 0], [0.05, 4], [-0.05, 4]]), 0x8a7460, -0.5, 0, 0.2)]],
    torch: [() => [...body(BOOT, RUST, SICK), p(tube(0.3, 0.5, 0.5, 7), BOOT, 0, 0.82, 0, { sz: 0.7 }), p(new THREE.SphereGeometry(0.32, 7, 4, 0, TAU, 0, 1.7), IRON, 0, 2.02), bone([0.45, 1.62, 0], [0.5, 1.1, 0.14], 0.13, 0.1, RUST), ...grip, p(cone(0.5, 1.3, 7), CLOTH, 0, 1.3, -0.14, { sz: 0.8 }), p(tube(0.05, 0.06, 1.7, 4), OAK, -0.56, 2, 0.28), p(tube(0.14, 0.09, 0.3, 5), IRON, -0.56, 2.9, 0.28), p(cone(0.28, 0.9, 5), 0xff9a38, -0.56, 3.4, 0.28), p(cone(0.15, 0.6, 4), 0xffe29a, -0.56, 3.3, 0.36)],
        () => [p(tube(0.38, 0.3, 1.9, 5), RUST, 0, 0.95, 0, { sz: 0.7 }), p(ball(0.32, 5), IRON, 0, 2.05), p(tube(0.06, 0.06, 1.6, 3), OAK, -0.52, 2.1, 0.28), p(cone(0.3, 1, 4), 0xffa848, -0.52, 3.3, 0.28)], () => [p(cone(0.44, 2.4, 4), RUST, 0, 1.2), p(cone(0.34, 1.2, 3), 0xffa848, -0.52, 3.1, 0.28)]],
    white: [() => [...body(STEEL, STEEL, SKIN), p(tube(0.36, 0.56, 0.72, 8), WHITE, 0, 0.8, 0, { sz: 0.72 }), p(plate([[-0.2, 0.4], [0.2, 0.4], [0.22, -0.5], [-0.22, -0.5]]), WHITE, 0, 1.3, 0.34), p(plate([[-0.1, 0.1], [0.1, 0.1], [0.15, -0.14], [-0.15, -0.14]]), GOLD, 0, 1.45, 0.35), p(new THREE.SphereGeometry(0.31, 7, 4, 0, TAU, 0, 1.6), STEEL, 0, 2.05), p(cone(0.12, 0.34, 4), GOLD, 0, 2.48), p(tube(0.34, 0.32, 0.08, 7), GOLD, 0, 2.06), bone([0.45, 1.62, 0], [0.54, 1.2, 0.16], 0.13, 0.1, STEEL), ...grip, p(cone(0.62, 1.7, 7), BLUE, 0, 0.98, -0.16, { sz: 0.6 }), ...shield(KITE, BLUE, GOLD), ...spear(3.3, STEEL)],
        () => [p(tube(0.36, 0.48, 1.8, 5), WHITE, 0, 0.9, 0, { sz: 0.7 }), p(ball(0.25, 5), SKIN, 0, 1.96), p(cone(0.34, 0.5, 5), STEEL, 0, 2.34), p(plate(KITE), BLUE, 0.5, 1.2, 0.24, { ry: 0.9 }), ...spear(3.3, STEEL).slice(0, 1)], () => [p(cone(0.5, 2.5, 4), WHITE, 0, 1.25), p(plate([[-0.3, 1.5], [-0.3, 0.6], [0.3, 0.6], [0.3, 1.5]]), BLUE, 0.2, 0, 0.44)]],
};
const made = {};
let skin = null;
function figure(kind, level) { const k = `${kind}${level}`; if (!made[k]) { made[k] = worked(MEN[kind][level](), 4); made[k].deleteAttribute('uv'); } skin ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); return made[k]; }
export function band(kind, count) { const m = new THREE.InstancedMesh(figure(kind, 1), skin, count); m.userData.noHit = true; m.receiveShadow = true; return m; }

/** From how far off the next simpler figure will do; null: this level has no finer one. */
const REACH = { high: [95, 330], medium: [60, 210] };
export function crowd(kind, places, cell = 190) {
    const out = new THREE.Group(), cells = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), [near, far] = REACH[quality().name] ?? [0, 110];
    for (const o of places) { const k = `${Math.round(o[0] / cell)},${Math.round(o[2] / cell)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); }
    for (const some of cells.values()) {
        const mid = [0, 1, 2].map(i => some.reduce((s, o) => s + o[i], 0) / some.length), lod = new THREE.LOD(), first = new THREE.InstancedMesh(figure(kind, near ? 0 : 1), skin, some.length); lod.position.set(...mid);
        some.forEach(([x, y, z, ry = 0, size = 1], i) => first.setMatrixAt(i, M.compose(V.set(x - mid[0], y - mid[1], z - mid[2]), Q.setFromAxisAngle(Y, ry), S.setScalar(size)))); first.computeBoundingSphere();
        const wide = first.boundingSphere.radius * 0.6, more = level => { const m = new THREE.InstancedMesh(figure(kind, level), skin, 0); m.instanceMatrix = first.instanceMatrix; m.count = some.length; m.boundingSphere = first.boundingSphere; return m; };
        for (const [m, d] of near ? [[first, 0], [more(1), near + wide], [more(2), far + wide]] : [[first, 0], [more(2), far + wide]]) { m.userData.noHit = true; m.receiveShadow = true; m.castShadow = fine() && d === 0; lod.addLevel(m, d, 0.06); }
        out.add(lod);
    }
    out.userData.noHit = true; return out;
}
