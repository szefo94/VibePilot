/**
 * The moving pieces of the stream. Models only, about the origin with +z ahead; streamPlay.js and streamBoss.js say what they do.
 *
 *   frog(i)          { group, legs: [left, right], throat }; its origin is where it sits. leap(k) stretches it: 0 sits … 1 in mid-jump
 *   beaver(o)        { group, body, head, arms: [left, right], tail, hand }: hand is where he holds what he throws, in the frame of the
 *                    right arm. `boss`: the builder himself, in helmet and braces; the apprentices wear a bandanna
 *   duck, duckling, nest
 *   gate()           the stick gate between its posts → { frame, door }; lever() → its pole with the basket on the far end (−x), hinged
 *                    at the origin
 *   prop(), trunk(i) a marked post that holds the dam; one of the dam's logs, lying along x
 *   fortress()       { group, hatch, sail, water, wheel }: the lodge that turns out to be a raft; FORT has its measures
 *   keg()            one of the four that keep it afloat
 *   log()            a drifting log, along x · stump() what an apprentice stands on
 *   snail(i), dragonfly(i) → { group, wings }, web(), pole(color), leaf(), lily()
 *   pineCone, mudball   thrown shots (toys.js ownShot)
 * What can be shot is hit by the parts it always had (streamHulls.js); what is drawn over them is finer, with fewer corners on lower graphics.
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { tube as rod } from '../../world/roomKit.js';
import { model, p } from '../models.js';
import { ball, cushion, lathe as turned } from './atticClutter.js';
import { shiny } from './bathroomShine.js';
import { bakeGrain, woodGrain } from './grainKit.js';
import { pad, rind } from './lakePaint.js';
import { lump } from './lakeShore.js';
import { plainly, slim } from './lookKit.js';
import { TAU, pick } from './spaceKit.js';
import { beaverHull, fortHull, kegHull, logHull, propHull, stumpHull, trunkHull, webHull } from './streamHulls.js';
import { fur } from './streamPaint.js';

const BARK = 0xa88866, BARK2 = 0xbc9a70, DARK_BARK = 0x86694e, CUT = 0xecd2a0, RINGS = 0xc89c60, FUR = 0x9a6440, FUR2 = 0xb88254, BELLY = 0xd8ac7a, HIDE = 0x57483f, BLACK = 0x1c1a1c, WHITE = 0xe4e0d4, RED = 0xc63c2c, YELLOW = 0xe0a42c, STEEL = 0x7e8890, GREEN = 0x64843a, ROPE = 0xd2be8c, TOOTH = 0xf0a848;
const HALF = Math.PI / 2, SIDES = [-1, 1], lay = { rx: HALF }, both = fn => SIDES.flatMap(fn), times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat();
/** As many corners as the graphics level can afford. */
const q = n => Math.max(3, Math.round(n * ({ high: 1, medium: 0.72 }[quality().name] ?? 0.45))), rich = () => quality().detail;
const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, q(n), 1, open), orb = (r, n = 14) => ball(r, q(n)), cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, q(n)), torus = (r, t, a = 6, b = 22, arc = TAU) => new THREE.TorusGeometry(r, t, q(a), q(b), arc), lathe = (pts, n = 24) => turned(pts, q(n)), tube = (pts, r, n = 10, s = 7) => rod(pts, r, q(n), q(s));
/** A tube along the points that is as thick at each of them as `radii` says. */
function limb(points, radii, n = 14, s = 9) {
    const curve = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v))), N = q(n), S = q(s), g = new THREE.TubeGeometry(curve, N, 1, S), P = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { curve.getPointAt(i / N, c); const at = i / N * (radii.length - 1), a = Math.min(radii.length - 2, Math.floor(at)), r = radii[a] + (radii[a + 1] - radii[a]) * (at - a); for (let k = 0; k <= S; k++) { const j = i * (S + 1) + k; v.fromBufferAttribute(P, j).sub(c).multiplyScalar(r).add(c); P.setXYZ(j, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g;
}
const skins = new Map(), SKIN = { fur: [fur, 15], bark: [rind, 46], wood: [woodGrain, 60] };
const skinOf = name => { if (!skins.has(name)) { const t = SKIN[name][0](); t.colorSpace = THREE.NoColorSpace; skins.set(name, t); } return skins.get(name); };
/** `drawn` is what is seen: parts, or a geometry; `hull` the parts it is hit by, for what can be. `skin`: fur, bark or wood. */
function smooth(key, drawn, { emissive = 0, shine = 0.2, skin = null, ...look } = {}, hull = () => [p(new THREE.BoxGeometry(1, 1, 1), 0)]) {
    const m = model(`stream.${key}`, hull, () => { const g = drawn(); return g.isBufferGeometry ? g : skin ? slim(bakeGrain(plainly(g), SKIN[skin][1])) : bare(slim(bake(plainly(g)))); });
    m.material = shiny(kitMaterial({ flatShading: false, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, map: skin && skinOf(skin), color: 0xd0d0d0, ...look }), shine); m.material.emissive.set(emissive); m.receiveShadow = true; return m;
}
const bare = g => { g.deleteAttribute('uv'); return g; };
/** More of a model, in a material of its own, that no shot finds. */
const trim = (to, ...o) => { const m = smooth(...o); m.userData.noHit = true; to.add(m); return to; };

/** A piece of wood between two points. Its ends are sawn, or `gnawed` to a point as beavers do it. */
function stick(a, b, r, color = BARK, { taper = 0.88, gnawed = false, n = 9 } = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), long = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), turn = { rx: e.x, ry: e.y, rz: e.z }, at = t => A.clone().lerp(B, t).toArray(), cut = gnawed ? Math.min(long * 0.2, r * 1.5) : 0;
    const out = [p(cyl(r * taper, r, long - 2 * cut, n, true), color, ...at(0.5), turn)];
    for (const [t, w, s] of [[0, r, -1], [1, r * taper, 1]]) {
        if (gnawed) { out.push(p(lathe(s > 0 ? [[w, 0], [w * 0.62, cut * 0.42], [w * 0.4, cut * 0.62], [0, cut]] : [[0, -cut], [w * 0.4, -cut * 0.62], [w * 0.62, -cut * 0.42], [w, 0]], n), CUT, ...at(t - s * cut / long), turn)); continue; }
        out.push(p(cyl(w * 0.93, w * 0.93, 0.5, n), CUT, ...at(t), turn)); if (rich() && r > 4) out.push(p(torus(w * 0.5, w * 0.07, 3, n + 3), RINGS, ...at(t + s * 0.35 / long), { ...turn, rx: 0, ry: 0, rz: 0, ...ringTurn(e) }));
    }
    return out;
}
/** The turn of a torus, which lies in the plane of x and y, so that it lies across the stick. */
function ringTurn(e) { const k = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(e).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), HALF))); return { rx: k.x, ry: k.y, rz: k.z }; }
/** A cushion of moss. */
const moss = (x, y, z, r, i = 0) => p(orb(r, 8), [GREEN, 0x66863a, 0x90ac50][i % 3], x, y, z, { sx: 1.3, sy: 0.42 });

// --- Frogs ---
export function frog(i = 0) {
    const k = i % 3, skin = [0x5e962e, 0x40864a, 0x8a9c30][k], dark = [0x4a8230, 0x34744a, 0x6f8c2c][k], group = new THREE.Group(), wet = { roughness: 0.24, shine: 0.55 };
    const body = smooth(`frog${k}`, () => [
        p(lump(orb(7, 22), 4, 0.07, k), skin, 0, 6.5, 0, { sy: 0.72, sz: 1.22, rx: -0.3 }), p(orb(6.2, 16), 0xd4d6a0, 0, 4.9, 2, { sy: 0.7, sz: 1.14 }), p(orb(5.6, 20), skin, 0, 9.6, 6.4, { sx: 1.15, sy: 0.7 }), p(orb(5.3, 16), 0xccd094, 0, 8.3, 6.7, { sx: 1.13, sy: 0.56 }),
        ...both(s => [
            p(orb(2.6, 14), skin, s * 3.5, 12.8, 6), p(orb(2, 14), 0xf0c030, s * 3.9, 13.3, 6.8), p(orb(1.1, 10), BLACK, s * 4.5, 13.5, 8.1, { sx: 1.25, sy: 0.72, sz: 0.5 }), p(orb(0.42, 6), 0xffffff, s * 4.1, 14.3, 8.4), p(cyl(1.5, 1.5, 0.4, 12), dark, s * 5.5, 10, 4.2, { rz: HALF, ry: s * 0.25 }), p(orb(0.34, 5), dark, s * 1.1, 11.1, 12),
            p(limb([[s * 4.6, 6.6, 4.4], [s * 7.4, 4.6, 5.6], [s * 7.5, 0.6, 9.4]], [1.9, 1.3, 1], 8, 7), skin), ...[-0.5, 0, 0.5].map(a => p(limb([[s * 7.5, 0.6, 9.2], [s * 7.5 + Math.sin(a + s * 0.3) * 3.8, 0.35, 9.4 + Math.cos(a) * 3.6]], [0.6, 0.75], 2, 5), skin)),
            p(tube([[s * 3.3, 11.6, 3.4], [s * 4.4, 10.6, -1], [s * 3.6, 7.8, -6.6]], 0.5, 8, 5), dark), ...[[1.7, 11, -0.6, 1.1], [2, 9.6, -4.4, 0.9], [5.6, 7.6, -1, 1.1]].map(([x, y, z, r]) => p(orb(r, 7), dark, s * x + (s > 0 ? 0.4 : 0), y, z, { sy: 0.55 })),
        ]), p(tube([[-5.4, 9.8, 8.6], [-3, 8.5, 11.3], [0, 8.2, 12.2], [3, 8.5, 11.3], [5.4, 9.8, 8.6]], 0.3, 12, 4), dark),
    ], wet);
    const throat = smooth('frog.throat', () => [p(orb(3.6, 14), 0xd8d6a4)], wet); throat.position.set(0, 7, 9.6);
    const legs = SIDES.map(s => { const m = smooth(`frog.leg${k}${s}`, () => [p(orb(3.7, 14), skin, 0, 0, 0, { sx: 0.72, sz: 1.5 }), p(limb([[0, 0, -3], [s * 2.6, -1, 4], [s * 3, -3.2, -2.4]], [1.8, 1.5, 1], 10, 7), skin), ...[-1, 0, 1].map(a => p(cone(1.5, 6.4, 4), a ? dark : skin, s * 3.3 + a * 1.9, -3.7, 0.6 - Math.abs(a) * 0.5, { rx: -HALF, ry: a * 0.4, sy: 1, sz: 0.3, order: 'YXZ' })), p(orb(1.1, 7), dark, s * 1.6, 1.6, 0.6, { sy: 0.6 })], wet); m.position.set(s * 5.4, 4.2, -4); return m; });
    group.add(body, throat, ...legs); group.traverse(o => { o.userData.noHit = true; });
    return { group, throat, legs, leap(f) { legs.forEach((m, n) => { m.rotation.x = 1.5 * f; m.position.z = -4 - 5 * f; m.rotation.y = (n ? 1 : -1) * 0.2 * f; }); body.rotation.x = -0.25 * f; throat.position.y = 7 + f; } };
}

// --- Beavers ---
/** Tufts of fur that stand off: [x, y, z, size, turn about z]. */
const tufts = (list, color) => list.map(([x, y, z, s, a]) => p(cone(s * 0.42, s * 1.7, 5), color, x, y, z, { rz: a, rx: -0.25 }));
export function beaver({ boss = false, i = 0 } = {}) {
    const group = new THREE.Group(), k = i % 3, kind = boss ? 'boss' : `cub${k}`, cloth = boss ? 0x3f6ea8 : [0xc8402e, 0x3f86b8, 0x8a5aa8][k], hair = { skin: 'fur', roughness: 0.85, shine: 0.06 }, sleek = { roughness: 0.38, shine: 0.35 };
    const body = smooth(`beaver.body.${kind}`, () => [
        p(lump(lathe([[0, -18.4], [9, -17.6], [15, -12], [17.2, -3], [16, 6], [12.4, 13.6], [7.4, 18.4], [0, 19.4]], 26), 9, 0.07, k), FUR, 0, 19, 0, { sz: 0.95 }), p(orb(14, 20), BELLY, 0, 16.6, 8, { sx: 0.9, sy: 0.98, sz: 0.72 }), ...both(s => p(orb(7.2, 16), FUR, s * 9, 6.6, 4.4, { sz: 1.2, sy: 0.86 })),
        ...tufts(both(s => [[s * 15.6, 24, 1, 4, -s * 2], [s * 16.4, 19, 0, 4.4, -s * 2.2], [s * 11, 9, 9.6, 3.2, -s * 2.4]]), FUR2), ...tufts([[0, 29, 13.4, 3.6, Math.PI], [-3.6, 28, 13, 3, 2.7], [3.6, 28, 13, 3, -2.7]], 0xe6c498),
    ], hair, () => beaverHull.body(boss, cloth));
    trim(body, `beaver.wear.${kind}`, () => [
        ...both(s => [p(cushion(9.4, 2.8, 15, 1.3), HIDE, s * 9.4, 1.5, 11), ...[-3.2, 0, 3.2].flatMap(x => [p(orb(2, 9), HIDE, s * 9.4 + x, 1.7, 18.4, { sz: 1.5, sy: 0.8 }), p(cone(0.7, 2.6, 5), 0xe4d8c0, s * 9.4 + x, 1.6, 22, lay)]), ...(rich() ? [-1.6, 1.6].map(x => p(cushion(2.4, 0.4, 9, 0.2), 0x6e5c50, s * 9.4 + x, 2.9, 12)) : [])]),
        ...(boss ? [
            p(lathe([[16.8, -7], [17.9, -2], [17.9, 3], [17, 7.2], [16.4, 7.4]], 30), cloth, 0, 11, 0.4, { sz: 0.97 }), p(cushion(15, 13, 1.6, 0.8), 0x4a7cb8, 0, 22.4, 17, { rx: -0.16 }), p(cushion(8, 5.4, 1, 0.5), 0x35609a, 0, 21.6, 18.2, { rx: -0.16 }), p(cushion(1.1, 7, 1, 0.3), 0xf0c84a, 5, 24.4, 18.4, { rx: -0.16, rz: 0.12 }), p(cone(0.6, 1.6, 6), 0x4a3a2c, 4.6, 28.6, 17.8, { rz: 0.12 }), // (a carpenter's pencil)
            ...both(s => [p(tube([[s * 7, 27, 16.2], [s * 8.4, 33, 9], [s * 7.6, 36.6, 0], [s * 6.4, 27, -14.4], [s * 6, 16, -17]], 1.5, 18, 6), cloth), p(cyl(2, 2, 1, 14), YELLOW, s * 6.2, 26.4, 17.4, { rx: HALF - 0.16 }), p(orb(0.7, 6), 0xa87820, s * 6.2, 26.5, 18)]),
            p(torus(17.7, 1.7, 7, 34), 0x7a4e2e, 0, 11, 0.4, { ...lay, sy: 0.97 }), p(cushion(5, 4.6, 1.6, 0.7), 0xd8b04a, 0, 11, 18.4), p(cushion(2.8, 2.4, 1.8, 0.4), 0x6a4226, 0, 11, 18.6), p(cushion(4, 11, 5, 1.2), 0xa06c40, -17, 8, 6, { ry: -0.3 }), p(cyl(1, 1.2, 15, 8), 0xe0b878, -17.6, 16, 6, { rz: 0.06 }), p(cushion(8, 3.4, 3.4, 0.9), STEEL, -18, 23.6, 6), p(cone(1.7, 4.4, 4), STEEL, -23.6, 23.6, 6, { rz: HALF }), p(cushion(4.4, 8, 4, 1.2), 0xa06c40, 17.4, 8, 5, { ry: 0.3 }), ...[0, 1].map(n => p(cyl(0.7, 0.7, 11, 6), [RED, STEEL][n], 16.8 + n * 1.8, 14, 5 + n, { rz: -0.1 })), p(torus(3, 0.9, 5, 14), YELLOW, 15, 5, 11, { ry: 0.9 }), // hammer, screwdrivers, a tape
        ] : [p(torus(11.4, 2.3, 7, 28), cloth, 0, 31, 1.4, lay), ...times(rich() ? 9 : 0, n => p(orb(0.9, 6), WHITE, Math.sin(n / 9 * TAU) * 13.4, 31.3, 1.4 + Math.cos(n / 9 * TAU) * 13.4)), p(profile([[-8.4, 2], [8.4, 2], [1, -9.4], [-1, -9.4]], 1, 0.3), cloth, 0, 29.4, 13.4, { rx: 0.1 }), ...[[-3, -1], [3, -1], [0, -4.6]].map(([x, y]) => p(cyl(0.9, 0.9, 0.5, 8), WHITE, x, 29 + y, 14.4 + y * 0.1, { rx: HALF + 0.1 })), ...both(s => p(cone(1.8, 7, 5), cloth, s * 2.6, 28.6, -12.6, { rz: s * 2.5, rx: 0.3 }))]),
    ], { roughness: 0.55 });
    const head = smooth(`beaver.head.${kind}`, () => [
        p(lump(orb(13, 24), 8, 0.06, k + 3), FUR, 0, 8, 1, { sy: 0.92 }), p(orb(8, 18), FUR2, 0, 5, 9.6, { sx: 1.1, sy: 0.72, sz: 0.8 }), ...both(s => [p(orb(4.9, 14), FUR2, s * 4.4, 3.4, 12.4, { sy: 0.8 }), p(orb(5, 12), FUR2, s * 8.6, 3.2, 7.6, { sy: 0.9 }), p(orb(4.3, 14), FUR, s * 10.6, 17.2, -1, { sz: 0.62 }), p(orb(2.9, 10), 0xd89a78, s * 10.8, 17.2, 0.9, { sz: 0.5 }), ...(boss ? [] : [p(limb([[s * 2, 17.6, 12.6], [s * 5.4, 17.4, 12], [s * 8.8, 16.2, 9.6]], [0.9, 1.3, 0.6], 8, 6), 0x5a3822)])]),
        ...tufts(both(s => [[s * 13, 6, 3, 4, -s * 2], [s * 12.6, 2, 4, 3.6, -s * 2.3], [s * 11, -1, 5, 3.2, -s * 2.7]]), FUR2), ...(boss ? [] : tufts([[0, 21, 1, 4, 0], [-2.6, 20.6, 0, 3.4, 0.5], [2.6, 20.6, 0, 3.4, -0.5]], FUR)),
    ], hair, () => beaverHull.head(boss));
    trim(head, `beaver.face.${kind}`, () => [
        p(orb(3.3, 14), BLACK, 0, 8.4, 16.4, { sx: 1.25, sy: 0.82 }), p(orb(0.8, 7), 0x8a8688, -1, 9.9, 18.5), ...both(s => [p(orb(3.2, 16), WHITE, s * 5.2, 12.6, 10.4), p(orb(2.1, 12), 0x8a5a26, s * 5, 12.5, 12.1), p(orb(1.35, 10), BLACK, s * 4.95, 12.5, 13.1), p(orb(0.55, 7), 0xffffff, s * 4.95 + 0.7, 13.4, 14.1), p(new THREE.SphereGeometry(3.45, q(14), q(6), 0, TAU, 0, boss ? 1.05 : 0.8), FUR, s * 5.2, 12.6, 10.4, { rx: 0.42, rz: s * (boss ? 0.34 : 0) }), ...(rich() ? [0, 1, 2].map(n => p(tube([[s * 7, 4.4 - n * 1.5, 14], [s * 12, 5.4 - n * 2.4, 15], [s * 16.4, 4.4 - n * 3.2, 13.6]], 0.17, 5, 3), 0xf0e6d2)) : []), p(cushion(3.4, boss ? 7.6 : 5.4, 1.9, 0.6), TOOTH, s * 1.85, -2.2, 14.6), p(cushion(3.4, 1, 1.5, 0.3), 0xfff0cc, s * 1.85, boss ? -5.8 : -4.7, 14.5)]),
        p(tube([[-6, 3.2, 14.4], [-2.4, 1.4, 16.2], [0, 2.4, 16.8], [2.4, 1.4, 16.2], [6, 3.2, 14.4]], 0.4, 12, 4), 0x4a2c1a), p(tube([[0, 2.4, 16.8], [0, 6.4, 17]], 0.36, 3, 4), 0x4a2c1a),
        ...(boss ? [
            p(new THREE.SphereGeometry(13.9, q(30), q(12), 0, TAU, 0, HALF), YELLOW, 0, 14, 0, { sy: 0.88 }), p(lathe([[13.6, 0.9], [16.6, 0.5], [17, -0.6], [16.4, -1], [13.4, -0.4]], 34), YELLOW, 0, 14.4, 1.2, { sz: 1.06 }), p(torus(14, 0.7, 5, 32), 0xc8922a, 0, 15.2, 0, lay), ...[-4.4, 0, 4.4].map(x => p(torus(13.1 - Math.abs(x) * 0.17, 1.1, 5, 22, Math.PI), 0xf6cc50, x, 14.4, 0, { ry: HALF, sy: 0.9 })),
            p(cushion(9.6, 7, 1.4, 0.7), WHITE, 0, 20, 12.5, { rx: -0.42 }), p(cushion(6.4, 1.8, 0.8, 0.4), 0xa06c40, 0, 19.4, 13.6, { rx: -0.42 }), ...both(s => p(cushion(1.7, 2.9, 0.9, 0.4), 0xa06c40, s * 2.6, 19.4, 13.6, { rx: -0.42 })), ...(rich() ? [[-9, 21, 5], [7, 23, -6]].map(([x, y, z]) => p(orb(1.6, 7), 0x6a5038, x, y, z, { sy: 0.5 })) : []), // (the firm's badge; mud)
            p(cyl(1.1, 1.1, 14, 6), RED, 14.2, 16.4, 3, { rx: HALF - 0.2 }), p(cone(1.1, 3, 6), CUT, 14.2, 18, 11.2, { rx: HALF - 0.2 }), p(cone(0.4, 1.1, 5), BLACK, 14.2, 18.3, 12.3, { rx: HALF - 0.2 }),
        ] : []),
    ], sleek); head.position.set(0, 33, 2);
    const arms = SIDES.map(s => { const m = smooth(`beaver.arm.${s}`, () => [p(limb([[0, 1, -0.6], [s * 4, -4, 1.6], [s * 6, -8, 6.4], [s * 5, -10, 13]], [4.6, 4.2, 3.6, 3], 12, 9), FUR), ...tufts([[s * 6.6, -11, 4, 3.2, Math.PI]], FUR2)], hair, () => beaverHull.arm(s)); trim(m, `beaver.hand.${s}`, () => [p(orb(3.9, 12), HIDE, s * 5, -10, 14.4, { sy: 0.8 }), ...[-0.75, -0.25, 0.25, 0.75].flatMap(a => [p(limb([[s * 5 + a * 3, -10, 16], [s * 5 + a * 4.6, -10.6, 19]], [1.1, 0.8], 3, 6), HIDE), p(cone(0.5, 1.8, 4), 0xe4d8c0, s * 5 + a * 4.8, -10.9, 20, { rx: HALF + 0.3 })])], sleek); m.position.set(s * 13.6, 28, 3); return m; });
    const tail = smooth('beaver.tail', () => { const g = new THREE.SphereGeometry(10, q(30), q(20)), C = [], c = new THREE.Color(), P = g.attributes.position; for (let n = 0; n < P.count; n++) { const x = P.getX(n), z = P.getZ(n) * 1.9, net = Math.max(Math.abs(Math.sin((x + z) * 0.72)), Math.abs(Math.sin((x - z) * 0.72))) ** 5; c.set(rich() && net > 0.72 ? 0x2c2420 : 0x6a594e).convertLinearToSRGB(); C.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return [{ geo: g, color: null, t: { z: -20, sx: 1.05, sy: 0.2, sz: 1.9 } }, p(limb([[0, 0, 4], [0, 0, -4], [0, 0, -9]], [6.4, 4.8, 4.2], 6, 12), FUR), ...[-3, -2, -1, 0, 1, 2, 3].flatMap(n => SIDES.map(s => p(cushion(16 - Math.abs(n) * 2.6, 0.5, 0.7, 0.2), 0x3c322c, 0, 2, -20 + n * 4.4, { ry: s * 0.5 })))]; }, { roughness: 0.42, shine: 0.3 }, beaverHull.tail); tail.position.set(0, 7, -13);
    group.add(body, head, ...arms, tail);
    return { group, body, head, arms, tail, hand: [5, -12, 18] };
}

// --- Ducks ---
/** A folded wing: rows of feathers, the long ones behind. */
const wing = (s, c1, c2, c3) => [p(orb(8, 14), c1, s * 7.6, 9.6, 0, { sx: 0.38, sy: 0.62, sz: 1.1, rx: 0.1 }), ...times(rich() ? 5 : 2, k => [p(orb(1, 9), k % 2 ? c2 : c1, s * (9.6 - k * 0.3), 11.4 - k * 1.5, -5 - (4 - k) * 0.7, { sx: 1, sy: 1.5, sz: 7.4 - k * 0.5, rx: -0.14 + k * 0.03 }), p(orb(1, 8), c3, s * (10.2 - k * 0.2), 12 - k * 1.7, 0.4 - k * 0.6, { sx: 0.8, sy: 1.5, sz: 3.6 })])];
const bird = (feather, breast, cap, beak) => [
    p(lump(orb(11, 22), 7, 0.06, 2), feather, 0, 7, -1, { sy: 0.74, sz: 1.35 }), p(orb(8.2, 18), breast, 0, 7.4, 6.4, { sy: 0.92 }), p(limb([[0, 8, 6], [0, 13, 8], [0, 17.6, 8]], [6, 4.4, 4.6], 8, 12), feather), p(orb(6.6, 20), feather, 0, 19, 8, { sz: 1.08 }), p(orb(5.9, 16), cap, 0, 20.6, 7.2, { sy: 0.9, sz: 1.06 }),
    p(limb([[0, 18.4, 12.6], [0, 17.6, 16], [0, 17.2, 19.4]], [2.6, 2.3, 2], 6, 10), beak, 0, 0, 0, { sy: 1, sx: 1.15 }), p(cushion(4.4, 0.8, 5, 0.4), 0xb8642a, 0, 15.9, 16.6), ...both(s => [p(orb(0.3, 5), 0x6a3818, s * 1.1, 19.8, 15.2), p(orb(1.3, 12), BLACK, s * 5.1, 20.4, 11), p(orb(0.45, 6), 0xffffff, s * 5.6, 21, 11.8)]), ...times(4, k => p(cone(3 - k * 0.4, 9, 6), feather, (k - 1.5) * 2, 10.6 + (k % 2), -15.4, { rx: -2 - (k % 2) * 0.16, rz: (k - 1.5) * 0.14 })),
];
export const duckling = () => smooth('duckling', () => [...bird(0xd8b040, 0xe0c270, 0xa87c34, 0xd87a28), ...both(s => [p(orb(6, 12), 0xc89a34, s * 7.8, 8.6, -1, { sx: 0.4, sy: 0.6, sz: 1.2, rx: 0.15 }), p(orb(1, 8), 0x8a6a2c, s * 5.9, 20.2, 9, { sx: 0.7, sy: 0.6, sz: 4 })]), ...times(5, k => p(tube([[0, 25, 6 - k * 0.6], [(k - 2) * 0.9, 27.4, 5 - k * 0.3], [(k - 2) * 1.8, 28.6 - Math.abs(k - 2) * 0.6, 4]], 0.34, 4, 4), 0xb88c38))], { roughness: 0.9, shine: 0.05 });
export const duck = () => smooth('duck', () => [...bird(0xb48c62, 0xcca478, 0x80603e, 0xd88a34), ...both(s => [...wing(s, 0x8c6a48, 0x6e5036, 0xd0b088), p(orb(1, 8), 0x4a78c0, s * 10.6, 8.4, -7, { sx: 0.7, sy: 2, sz: 3.6 }), p(orb(1, 7), WHITE, s * 10.7, 8.4, -10.4, { sx: 0.6, sy: 2, sz: 0.8 }), p(orb(1, 8), 0x54402c, s * 5.8, 20.2, 9.6, { sx: 0.7, sy: 0.6, sz: 4.4 })]), ...(rich() ? times(16, k => p(orb(1, 6), 0x6e5036, Math.sin(k * 2.4) * (4 + pick(k) * 5), 5 + pick(k + 5) * 5, 7 + Math.cos(k * 2.4) * 4 + 3, { sx: 1, sy: 0.7, sz: 0.8 })) : []), p(new THREE.SphereGeometry(7.1, q(22), q(10), 0, TAU, 0, 1.5), 0xb8402f, 0, 19.6, 7.2, { rx: -0.5 }), ...times(rich() ? 12 : 0, k => { const a = k * 2.4, h = 0.35 + pick(k) * 0.9, x = Math.sin(a) * Math.sin(h) * 7.1, y = Math.cos(h) * 7.1, z = Math.cos(a) * Math.sin(h) * 7.1; return [p(orb(0.7, 6), WHITE, x, 19.6 + y * 0.878 + z * 0.479, 7.2 + z * 0.878 - y * 0.479)]; }), ...both(s => p(cone(1.5, 4.4, 6), 0xb8402f, s * 1.9, 12.6, 12.6, { rz: s * 2.2 }))], { roughness: 0.85, shine: 0.06 }); // (a headscarf, as mothers wear)
export const nest = () => smooth('nest', () => {
    const out = [], n = rich() ? 92 : 40;
    for (let i = 0; i < n; i++) { const a = i * 2.4, k = pick(i + 60), r = 25 + 9 * k, y = 1 + 9.5 * (1 - Math.abs(k - 0.55) * 1.6); out.push(p(tube([[Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a + 0.5) * (r + 3), y + 1 + 2 * pick(i), Math.cos(a + 0.5) * (r + 3)], [Math.sin(a + 1) * (r + 4 * pick(i + 9) - 1), y + 1, Math.cos(a + 1) * r]], 0.75 + 0.5 * pick(i + 3), 5, 4), [0xcdb478, 0xb0945a, 0xe0cc92, 0x9aa45c][i % 4])); }
    for (let i = 0; i < (rich() ? 14 : 5); i++) { const a = i * 2.4 + 1; out.push(p(orb(2.6, 6), 0xf0ece0, Math.sin(a) * (16 + 8 * pick(i)), 5.6, Math.cos(a) * (16 + 8 * pick(i)), { sy: 0.3, ry: a })); } // (down)
    out.push(p(lathe([[0, 2.6], [14, 3.4], [22, 6], [26, 9], [30, 5], [30, 0], [24, -3], [0, -3]], 26), 0xb0945a), ...[0, 1, 2].map(i => p(orb(4, 14), 0xdfe8dc, i * 8 - 8, 6.4, -10 + i * 2, { sy: 1.25, rz: 0.3 * i })));
    return out;
}, { skin: 'bark', roughness: 0.95, shine: 0 });

// --- The stick gate ---
export function gate(half) {
    const wood = { skin: 'bark', roughness: 0.88, shine: 0.04 }, door = smooth('gate.door', () => {
        const n = Math.floor(half * 2 / 10.4), out = [];
        for (let i = 0; i < n; i++) { const x = (i + 0.5) * 10.4 - half + 1, z = (i % 2) * 2 - 1, top = 38 + 12 * pick(i + 9); out.push(...stick([x, -24, z], [x + pick(i) * 3 - 1.5, top, z], 5.4, [BARK, BARK2, DARK_BARK, 0xb49474][i % 4], { n: 10, gnawed: i % 3 === 1 })); if (rich() && i % 4 === 2) out.push(...stick([x, top * 0.5, z + 4], [x + 5, top * 0.5 + 10, z + 10], 1.6, BARK2, { n: 6 }), p(orb(4, 7), 0x94b048, x + 6, top * 0.5 + 11, z + 11, { sy: 0.4, rz: 0.5 })); }
        for (const y of [-6, 26]) out.push(...stick([-half + 2, y, 8], [half - 2, y + 3, 8], 4.2, BARK2)); for (let i = 0; i < n; i += 2) for (const y of [-6, 26]) for (const k of rich() ? [-1.1, 1.1] : [0]) out.push(p(torus(7, 1, 5, 14), ROPE, (i + 0.5) * 10.4 - half + 1 + k, y + 1.5, 5, { ry: HALF + k * 0.16 })); for (let i = 0; i < 7; i++) out.push(moss((i - 3) * 24 + 5, -1 + (i % 3) * 2, 7, 3.6, i));
        return out;
    }, wood);
    const frame = smooth('gate.frame', () => [...both(s => [...stick([s * half, -44, 0], [s * half, 104, 0], 10.5, BARK, { n: 14 }), ...stick([s * (half + 34), -20, 12], [s * half, 62, 0], 5, BARK2, { n: 10 }), ...stick([s * half, 74, 0], [s * (half - 26), 97, 0], 3.6, DARK_BARK, { n: 8 }), ...times(3, k => p(torus(11.6, 1.5, 5, 18), ROPE, s * half, 94 + k * 3, 0, { rx: HALF + 0.3 * (k - 1) })), p(tube([[s * half + 6, 94, 9], [s * half + 8, 82, 11], [s * half + 6, 74, 11]], 1, 6, 5), ROPE), moss(s * half, 105, 0, 7, 1), moss(s * (half + 5), 14, 7, 5, 2)]), ...stick([-half - 18, 98, 0], [half + 18, 98, 0], 7, BARK2, { n: 12, gnawed: true }), p(lathe([[0, -5], [7, -5], [7.4, -3.6], [5, -1], [5, 1], [7.4, 3.6], [7, 5], [0, 5]], 20), 0xa87848, 0, 98, 12, lay), p(cyl(1.5, 1.5, 15, 8), STEEL, 0, 98, 12, lay)], wood);
    return { frame, door };
}
export function lever() {
    const pole = smooth('gate.lever', () => {
        const out = [...stick([-86, 0, 0], [70, 0, 0], 4.6, BARK2, { n: 11 }), ...times(3, k => p(torus(5.6, 1.1, 5, 14), ROPE, (k - 1) * 2, 0, 0, { ry: HALF })), ...times(4, i => p(tube([[-80, 2, 0], [-80 + Math.sin(i * HALF + 0.8) * 16.6, -15, Math.cos(i * HALF + 0.8) * 16.6]], 0.7, 4, 5), ROPE)), p(lathe([[0, -23.6], [13.6, -24], [15.4, -20], [17.8, -15], [18.4, -14.6], [17, -14.8], [14, -21.6], [0, -21.8]], 24), 0xb48a50, -80)];
        for (let r = 0; r < (rich() ? 5 : 2); r++) for (let i = 0; i < q(20); i++) { const a = (i + (r % 2) / 2) / q(20) * TAU, k = 14.7 + r * (rich() ? 0.85 : 2); out.push(p(cushion(4.2, 1.9, 1.3, 0.5), (i + r) % 2 ? 0xd2aa68 : 0xa87e46, -80 + Math.sin(a) * k, -22.6 + r * 1.9, Math.cos(a) * k, { ry: a })); } // (woven)
        out.push(p(torus(18.4, 1.5, 6, 30), 0xc49a58, -80, -14.4, 0, lay)); return out;
    }, { skin: 'wood', roughness: 0.8, shine: 0.05 });
    const fork = smooth('gate.fork', () => [...stick([0, -44, 0], [0, -4, 0], 6, BARK, { n: 11 }), ...both(s => stick([0, -8, 0], [0, 8, s * 9], 3.6, BARK, { n: 9 })), p(torus(6.2, 1.1, 5, 14), ROPE, 0, -8, 0, lay), moss(0, -30, 5, 5)], { skin: 'bark', roughness: 0.88, shine: 0.04 });
    return { pole, fork };
}

// --- The dam and the fortress ---
export const trunk = i => smooth(`trunk${i % 4}`, () => [...stick([-52, 0, 0], [52, (i % 3) - 1, 0], 9.6 + (i % 3) * 1.4, [BARK, DARK_BARK, BARK2, 0x947658][i % 4], { n: 14, gnawed: i % 2 === 0 }), ...times(rich() ? 7 : 4, k => p(lump(orb(9, 9), 5, 0.3, k + i), k % 2 ? 0x7a6046 : 0x8c7254, -42 + k * (rich() ? 14 : 27), 6 - (k % 3), (k % 2) * 9 - 4.5, { sx: 1.5, sy: 0.55, sz: 0.9 })), ...[0, 1].flatMap(k => stick([-20 + k * 38, 4, 0], [-26 + k * 50, 20 - k * 5, 8], 2.6, BARK2, { n: 7, gnawed: true })), moss(-30 + i * 9, 10, 2, 7, i), moss(16, 10.4, -3, 5, i + 1), ...(rich() ? [...times(5, k => p(tube([[-40 + k * 19, 7, 6], [-38 + k * 19, 1, 11], [-36 + k * 19, -6, 10 + k % 2]], 0.9, 5, 4), [0x94a458, 0xb8a468][k % 2])), ...both(s => p(torus(2.6, 1, 4, 10), 0x6a5038, s * 24 + 6, 3, 9.4, { ry: 0.1, sy: 0.7 }))] : [])], { skin: 'bark', roughness: 0.92, shine: 0.03 }, () => trunkHull(i));
/** Red and white, so that nobody pulls it out by mistake. Its foot is 46 below the origin. */
export function prop() {
    const along = y => 16 - (y + 46) / 98 * 26, lean = { rx: -0.26 }, m = smooth('prop', () => [...stick([0, -46, 16], [0, 52, -10], 10, BARK2, { taper: 0.9, n: 16, gnawed: false }), p(lathe([[9.2, 0], [10, 2], [8, 4], [0, 4.6]], 16), CUT, 0, 51, -9.8, lean)], { skin: 'bark', roughness: 0.75, emissive: 0x140804 }, propHull);
    return trim(m, 'prop.sign', () => [...[-20, 2, 24].map((y, i) => p(lathe([[10.4, -5.6], [11.3, -5], [11.1, 5], [10.2, 5.6]], 20), i % 2 ? WHITE : RED, 0, y, along(y), lean)), ...(rich() ? [-20, 2, 24].map(y => p(torus(11.2, 0.5, 4, 20), 0x8a8078, 0, y - 6, along(y - 6), { rx: HALF - 0.26 })) : []), p(cushion(28, 18, 2, 1), BLACK, 0, 40, 5.6, { rx: -0.2 }), p(cushion(26, 16, 2.4, 1), YELLOW, 0, 40, 6, { rx: -0.2 }), p(profile([[-1.7, 5], [1.7, 5], [0.9, -3], [-0.9, -3]], 0.8), BLACK, 0, 42, 7.2, { rx: -0.2 }), p(cyl(1.5, 1.5, 0.9, 12), BLACK, 0, 35.6, 8.4, { rx: HALF - 0.2 }), ...both(s => p(orb(0.9, 6), STEEL, s * 11, 45.6, 6.2)), p(tube([[-9, 32.6, 9], [0, 31, 10], [9, 32.6, 9]], 0.01, 2, 3), BLACK)], { roughness: 0.4, emissive: 0x1c0c08, shine: 0.3 });
}
export const FORT = Object.freeze({ r: 50, top: 74, kegs: [[-50, 1, 26], [50, 1, 26], [-50, 1, -26], [50, 1, -26]], seat: [0, 62, 4] });
export function fortress() {
    const group = new THREE.Group(), wood = { skin: 'bark', roughness: 0.9, shine: 0.03 };
    const hull = smooth('fort', () => {
        const out = []; for (let i = 0; i < 10; i++) out.push(...stick([(i - 4.5) * 10.6, -3, -62 + 6 * pick(i)], [(i - 4.5) * 10.6, -3, 62 - 6 * pick(i + 20)], 5.8, [BARK, BARK2, DARK_BARK][i % 3], { n: 11 }));
        // A dome of branches and mud, a door, a window with a light in it, a crooked chimney
        out.push(p(lump(new THREE.SphereGeometry(44, q(34), q(14), 0, TAU, 0, HALF), 12, 0.12, 4), 0x7c6248, 0, 0, 0, { sy: 1.1 })); for (const z of [-44, 44]) out.push(...stick([-58, 4.4, z], [58, 4.4, z], 3, BARK2, { n: 8 }), ...times(rich() ? 10 : 0, i => p(torus(6.4, 0.9, 4, 12), ROPE, (i - 4.5) * 10.6, -1.6, z, { ry: HALF, sy: 1.35 })));
        for (let i = 0; i < 74; i++) { const a = i * 2.4, h = 0.06 + 0.8 * pick(i + 3), r = 46 * Math.cos(h * 1.2), y = 50 * Math.sin(h * 1.25), turn = a + 0.9 + pick(i) * 1.2, l = 13 + 13 * pick(i + 40), off = b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (off(0) < 0.5 || off(0.9) < 0.42) continue; out.push(...stick([Math.sin(a) * r - Math.cos(turn) * l, y - 3, Math.cos(a) * r + Math.sin(turn) * l], [Math.sin(a) * r + Math.cos(turn) * l * 0.5, y + 5, Math.cos(a) * r - Math.sin(turn) * l * 0.5], 2.2 + 2.2 * pick(i + 7), [BARK, BARK2, DARK_BARK, 0xc8a67c][i % 4], { n: 8, gnawed: i % 2 === 0 })); }
        for (let i = 0; i < 15; i++) out.push(moss(Math.sin(i * 2.1) * 37, 22 + 16 * pick(i), Math.cos(i * 2.1) * 37, 5 + 3 * pick(i + 1), i)); for (let i = 0; i < (rich() ? 12 : 0); i++) { const a = i * 1.7, x = Math.sin(a) * 34, z = Math.cos(a) * 34; out.push(...times(3, k => p(cone(0.8, 9, 3), 0x9cb450, x + k * 1.6, 38 + (i % 3) * 2, z, { rz: (k - 1) * 0.3 }))); }
        return out;
    }, wood, fortHull.hull);
    trim(hull, 'fort.front', () => [
        ...times(5, i => p(cushion(4.7, 29 - Math.abs(i - 2) * 1.2, 3, 0.8), [0x5f9486, 0x6ca294][i % 2], (i - 2) * 4.8, 15.6, 44.4, { rx: -0.12 })), ...[8, 23].map(y => p(cushion(23, 3, 1.2, 0.4), 0x3c443e, 0, y, 46.8 - (y - 15) * 0.12, { rx: -0.12 })), ...both(s => p(cushion(3.6, 31, 5, 1), CUT, s * 13.6, 15, 43.6, { rx: -0.12 })), p(torus(13.4, 2.2, 6, 20, Math.PI), CUT, 0, 29.6, 42.6, { rx: -0.12 }), p(orb(1.8, 10), 0xe0b040, 7.4, 15, 47), p(cushion(20, 2, 9, 0.8), 0xa08060, 0, 1.4, 52), ...times(rich() ? 6 : 0, i => p(cushion(1.3, 0.7, 7, 0.3), 0xc8b07c, -7.6 + i * 3, 2.7, 52)), // a door of planks, its mat
        p(torus(8.4, 1.7, 6, 22), CUT, 34.4, 22, 27.4, { ry: 0.9 }), ...[0, 1].map(k => p(cushion(k ? 1.2 : 16, k ? 16 : 1.2, 1.2, 0.3), CUT, 35.6, 22, 28.4, { ry: 0.9 })), p(cushion(20, 2.4, 6, 1), 0xa87848, 35.6, 12.6, 28.6, { ry: 0.9 }), ...[-1, 0, 1].flatMap(k => [p(cone(1, 5, 5), 0x7c9c44, 37 + k * 4, 16, 30 - k * 5), p(orb(1.7, 7), [RED, YELLOW, 0xe88aa8][k + 1], 37 + k * 4, 19, 30 - k * 5)]), // flowers in the window
        p(cushion(32, 10, 2.4, 1), 0xd8b888, 0, 47, 37, { rx: -0.5, rz: 0.03 }), ...[-10.4, -6, -1, 4, 9].map((x, i) => p(cushion(i % 2 ? 3.4 : 1.4, 5.4, 0.8, 0.3), 0x5a3c26, x, 47.2, 38.6, { rx: -0.5, rz: i * 0.5 })), // what is written there, in beaver
        ...times(rich() ? 8 : 4, j => { const n = rich() ? 7 : 4, h = rich() ? 4.2 : 8.4; return times(n, i => { const a = (i + (j % 2) / 2) / n * TAU, r = 6.3 - j * (rich() ? 0.16 : 0.32); return p(cushion(5.4 * (7 / n), h - 0.6, 3, 0.7), [0xb4705a, 0xa05c48, 0xc4846a][(i + j) % 3], -24 - (j * h) * 0.12 + Math.sin(a) * r * 0.8, 42 + j * h, -14 + Math.cos(a) * r * 0.8, { ry: a }); }); }), p(torus(6, 1.8, 5, 14), 0x8c5040, -28, 75.4, -14, lay), p(cyl(4.6, 4.6, 1, 12), 0x1a1614, -28, 75, -14),
    ], { roughness: 0.65 });
    const glow = smooth('fort.window', () => [p(cyl(7.6, 7.6, 2, 20), 0xffdc8c, 34.2, 22, 27.2, { rx: HALF, rz: -0.9 })], { emissive: 0xb88428 }); glow.userData.noHit = true;
    // The mast with the flag of the firm: a gnawed log on yellow
    const sail = smooth('fort.sail', () => {
        const g = new THREE.PlaneGeometry(40, 26, q(16), q(6)), P = g.attributes.position, flag = x => 2.4 * Math.sin(x * 0.2) * (x / 40 + 0.15); for (let i = 0; i < P.count; i++) P.setZ(i, flag(P.getX(i) + 20)); g.computeVertexNormals(); const on = (w, h, x, c) => both(s => p(cushion(w, h, 0.7, 0.3), c, flag(x) + s * 0.5, 58, 1 + x, { ry: -HALF }));
        return [p(cyl(1.3, 1.9, 74, 9), 0xdcc090, 0, 37), p(orb(2.7, 12), RED, 0, 75), p(g, YELLOW, 0, 58, 21, { ry: -HALF }), ...on(7, 3.4, 16, 0x8a6440), ...on(7, 3.4, 24, 0x8a6440), ...on(5, 9, 10.4, 0x8a6440), ...on(5, 9, 30, 0x8a6440), ...[47, 69].map(y => p(torus(1.9, 0.5, 4, 10), ROPE, 0, y, 0, lay)), p(tube([[2, 73, 0], [3.4, 40, 1], [2, 6, 0]], 0.35, 6, 4), ROPE)];
    }, { roughness: 0.75 }); sail.position.set(22, 40, -16); sail.userData.noHit = true;
    // The hatch in its roof, open (the hole and the water in it) or shut
    const rim = smooth('fort.rim', () => [p(torus(17, 3.2, 7, 30), 0xd8b888, 0, 0, 0, lay), ...times(rich() ? 12 : 6, i => p(torus(3.5, 0.7, 4, 10), ROPE, Math.sin(i / (rich() ? 12 : 6) * TAU) * 17, 0, Math.cos(i / (rich() ? 12 : 6) * TAU) * 17, { ry: i / (rich() ? 12 : 6) * TAU + HALF })), p(cyl(16, 16, 1, 24), 0x1a1612, 0, -1.5)], { skin: 'wood', roughness: 0.8 }, fortHull.rim); rim.position.set(0, 51, 4);
    const hatch = smooth('fort.hatch', () => [...[-2, -1, 0, 1, 2].map(k => p(cushion(6.7, 3.2, 34 - Math.abs(k) * 4, 1), [0xb08a5c, 0xd8b888][Math.abs(k) % 2], k * 7, 2, 17)), ...[8, 26].map(z => p(cushion(34, 2.4, 4.6, 0.9), 0x8a6844, 0, 4.4, z)), ...(rich() ? [-2, -1, 0, 1, 2].flatMap(k => [8, 26].map(z => p(orb(0.8, 5), STEEL, k * 7, 5.8, z))) : []), p(torus(3.4, 0.8, 5, 14), STEEL, 0, 6, 30, { rx: HALF - 0.4 }), ...both(s => p(cushion(4, 1.6, 9, 0.5), STEEL, s * 9, 4.4, 1))], { skin: 'wood', roughness: 0.75 }, fortHull.hatch); hatch.position.set(0, 53, -13);
    // The stern wheel he pedals once the thing is afloat
    const wheel = smooth('fort.wheel', () => [p(cyl(3, 3, 64, 12), 0x8a6844, 0, 0, 0, { rz: HALF }), ...times(8, i => { const a = i / 8 * TAU; return [p(cushion(54, 14, 2.6, 0.9), i % 2 ? RED : 0xe8d2a4, 0, Math.cos(a) * 17, Math.sin(a) * 17, { rx: a }), ...both(s => p(cyl(1.2, 1.2, 20, 6), 0xa88458, s * 25, Math.cos(a) * 9, Math.sin(a) * 9, { rx: a }))]; }), ...both(s => [p(torus(17, 1.7, 6, 30), 0xa88458, s * 25, 0, 0, { ry: HALF }), p(cyl(5, 5, 4, 14), STEEL, s * 30, 0, 0, { rz: HALF })])], { skin: 'wood', roughness: 0.65 }, fortHull.wheel); wheel.position.set(0, 6, -70); wheel.visible = false;
    group.add(hull, glow, sail, rim, hatch, wheel);
    return { group, hull, sail, hatch, wheel };
}
export const keg = () => smooth('keg', () => {
    const at = z => 11.2 + 2 * Math.cos(z / 17 * 1.35), line = [-17, -11, -5, 0, 5, 11, 17].map(z => [at(z), z]), n = rich() ? 15 : 9, out = [];
    for (let i = 0; i < n; i++) out.push(p(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), 2, i / n * TAU + 0.02, TAU / n - 0.04), [0xd89a54, 0xc88844, 0xe2aa64][i % 3], 0, 0, 0, lay)); out.push(p(lathe(line.map(([r, y]) => [r - 0.5, y]), 18), 0x6a4426, 0, 0, 0, lay)); // staves, dark between them
    for (const z of [-15, -8, 8, 15]) out.push(p(lathe([[at(z - 1.4) + 0.2, -1.4], [at(z - 1.4) + 0.9, -1.3], [at(z + 1.4) + 0.9, 1.3], [at(z + 1.4) + 0.2, 1.4]], 26), STEEL, 0, 0, z, lay)); for (const s of SIDES) { out.push(p(cyl(11, 11, 0.8, 20), 0xd89a54, 0, 0, s * 15.6, lay)); if (rich()) for (const x of [-6, -2, 2, 6]) out.push(p(cushion(0.5, Math.sqrt(118 - x * x) * 2, 0.4, 0.1), 0x7a5230, x, 0, s * 16.1)); }
    out.push(p(cyl(2.4, 3, 4, 12), RED, 0, 14, 0), p(torus(3.4, 0.7, 5, 14), 0x8a6038, 0, 12.8, 0, lay)); return out;
}, { skin: 'wood', roughness: 0.42, shine: 0.3, emissive: 0x1a0c03 }, kegHull);

// --- What drifts by ---
export const log = () => smooth('log', () => [...stick([-34, 0, 0], [34, 0, 0], 9.5, BARK, { taper: 0.95, n: 15, gnawed: true }), ...stick([12, 4, 0], [20, 20, 6], 2.8, BARK2, { n: 8 }), ...(rich() ? [...times(4, k => p(orb(3, 8), 0x94b048, 20 + k * 2.4, 20 + (k % 2) * 3, 5 + k, { sy: 0.3, rz: k * 0.6, sx: 1.4 })), p(torus(2.8, 1, 4, 10), 0x6a5038, -6, 2, 9.3, { sy: 0.7 }), ...[0, 1, 2].map(k => p(new THREE.CylinderGeometry(4 - k, 4 - k, 1.2, 10, 1, false, 0, Math.PI), [0xd8b070, 0xe8c88c][k % 2], -22 + k * 5, 3 + k * 2, 8, { ry: -HALF, rz: 0 }))] : []), moss(-14, 8.4, 3, 6), moss(4, 9, -2, 4.4, 1)], { skin: 'bark', roughness: 0.92, shine: 0.03 }, logHull);
export const stump = () => smooth('stump', () => [p(lump(lathe([[30, -36], [25, -28], [20.6, -14], [18, 2], [17, 8]], 18), 9, 0.14, 3), BARK, 0, 0), p(cyl(16.4, 16.4, 1.4, 20), CUT, 0, 7.8), ...[3.6, 7, 10.4, 13.6].map(r => p(torus(r, 0.35, 4, 24), RINGS, 0, 8.5, 0, lay)), p(cushion(13, 0.4, 0.6, 0.1), 0x9a7040, 5, 8.6, 2, { ry: 0.5 }), ...[0, 1, 2, 3, 4].map(k => p(limb([[Math.sin(k * 1.3) * 15, -16, Math.cos(k * 1.3) * 15], [Math.sin(k * 1.3) * 25, -26, Math.cos(k * 1.3) * 25], [Math.sin(k * 1.3 + 0.2) * 38, -36, Math.cos(k * 1.3 + 0.2) * 38]], [7, 5.4, 2], 6, 8), DARK_BARK)), ...times(rich() ? 5 : 2, k => p(new THREE.CylinderGeometry(6 - k * 0.5, 5 - k * 0.5, 1.6, q(12), 1, false, -HALF, Math.PI), [0xd8a860, 0xeccb90][k % 2], Math.sin(k * 0.5 + 0.4) * 18.4, -14 + k * 4, Math.cos(k * 0.5 + 0.4) * 18.4, { ry: k * 0.5 + 0.4 })), moss(-11, 6, -12, 7), moss(14, -18, -14, 8, 1)], { skin: 'bark', roughness: 0.92, shine: 0.03 }, stumpHull);
export const leaf = () => smooth('leaf', () => {
    const nu = q(8), nv = q(12), wide = t => 11.6 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.8 * (1.1 - 0.3 * t), g = new THREE.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position, C = [], c = new THREE.Color(), y = (u, t) => 0.4 + 2.6 * u * u + 2.4 * (t - 0.5) ** 2 * 4;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2, t = P.getY(i) + 0.5; P.setXYZ(i, u * wide(t), y(u, t), -17 + 38 * t); c.setHex([0xa4bc54, 0xb8c864][i % 2], THREE.LinearSRGBColorSpace).lerp(new THREE.Color().setHex(0xd89a44, THREE.LinearSRGBColorSpace), 0.55 * Math.abs(u) * t); C.push(c.r, c.g, c.b); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return [{ geo: g, color: null, t: {} }, p(tube([[0, 2.4, -22], [0, 1.6, -14], [0, 0.9, 2], [0, 2.6, 19]], 0.55, 8, 5), 0xdce08c), ...(rich() ? times(4, k => both(s => p(tube([[0, 1.1, -10 + k * 7], [s * 4.4, 1.5, -6 + k * 7], [s * (8.6 - k), 2.8, -2 + k * 7]], 0.25, 4, 3), 0xd4da84))) : []), p(orb(1.5, 8), 0xe8f4f0, 4, 1.8, 3, { sy: 0.6 }), p(orb(1, 7), 0xe8f4f0, -3, 1.4, -4, { sy: 0.6 })];
}, { roughness: 0.35, shine: 0.35 });
/** A petal l long and w wide that leans out of the middle. */
function petal(l, w) { const g = new THREE.PlaneGeometry(w, l, 2, q(4)).translate(0, l / 2, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const t = P.getY(i) / l; P.setX(i, P.getX(i) * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) * 1.05); P.setZ(i, -l * 0.18 * Math.sin(t * Math.PI) + (P.getX(i) / w) ** 2 * 4); } g.computeVertexNormals(); return g; }
let green = null;
export function lily() {
    const m = smooth('lily', () => { const g = new THREE.CircleGeometry(24, q(34), 0.25, TAU - 0.5), P = g.attributes.position; for (let i = 1; i < P.count; i++) P.setZ(i, 1.5 + 0.7 * Math.sin(i * 1.7)); g.rotateX(-HALF); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.count * 3).fill(1), 3)); return g; }, { roughness: 0.4, shine: 0.3, map: (green ??= pad()), color: 0xc8dca8 });
    return trim(m, 'lily.flower', () => { const out = []; for (const [n, l, w, lean, c] of [[9, 13, 5.6, 1.15, 0xf0c4d4], [8, 11.4, 5, 0.78, 0xf8dce6], [6, 9, 4, 0.4, 0xfff4f4]]) for (let i = 0; i < n; i++) out.push(p(petal(l, w).rotateX(lean).rotateY(i / n * TAU + l), c, -14, 1.6, -8)); for (let i = 0; i < 9; i++) out.push(p(cone(0.7, 5, 4), 0xf0b838, -14 + Math.cos(i * 2.4) * 1.9, 4.4, -8 + Math.sin(i * 2.4) * 1.9, { rz: -Math.cos(i * 2.4) * 0.35, rx: Math.sin(i * 2.4) * 0.35 })); return out; }, { roughness: 0.6, emissive: 0x141012 });
}
export const snail = i => smooth(`snail${i % 3}`, () => {
    const shell = [0xd88c4c, 0xc06a78, 0x6c98bc][i % 3], skin = 0xd6bc90, out = [p(limb([[0, 1.4, -19], [0, 2.4, -10], [0, 2.8, 2], [0, 4.4, 10], [0, 10.4, 14], [0, 12, 16]], [0.5, 3, 3.9, 3.6, 3, 2.4], 20, 12), skin), p(cushion(8, 1, 30, 0.5), 0xb89a6c, 0, 0.6, -2), ...both(s => [p(limb([[s * 1.3, 12.6, 15.6], [s * 2.6, 17, 17], [s * 3.5, 20, 18]], [0.7, 0.55, 0.6], 5, 6), skin), p(orb(1.35, 10), BLACK, s * 3.5, 20.6, 18.1), p(orb(0.4, 5), 0xffffff, s * 3.5 + 0.4, 21.3, 19), p(limb([[s * 1.2, 9.4, 17.4], [s * 2.2, 8, 20]], [0.5, 0.4], 2, 5), skin)]), p(tube([[-1.5, 9.6, 18.2], [0, 9, 18.8], [1.5, 9.6, 18.2]], 0.25, 4, 4), 0x6a4a30)];
    const turns = 2.6 * TAU, pts = [], rad = []; for (let k = 0; k <= 26; k++) { const t = k / 26, a = t * turns - 0.5, r = 11.4 * (1 - t) ** 1.6 + 0.3; pts.push([t * 3, 13 + Math.sin(a) * r * 0.95, -4 + Math.cos(a) * r]); rad.push(5 * (1 - t) ** 1.25 + 0.7); } const coil = limb(pts, rad, 64, 14), P = coil.attributes.position, C = [], c = new THREE.Color(), dark = new THREE.Color().setHex(0x7a4a30, THREE.LinearSRGBColorSpace), s = q(14) + 1;
    for (let k = 0; k < P.count; k++) { c.setHex(shell, THREE.LinearSRGBColorSpace).lerp(dark, k % s % 4 === 1 ? 0.8 : 0.3 * (Math.floor(k / s) % 4 === 0)); C.push(c.r, c.g, c.b); } coil.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); out.push({ geo: coil, color: null, t: {} }); return out;
}, { roughness: 0.3, shine: 0.45 });
export function dragonfly(i) {
    const group = new THREE.Group(), color = [0x3f9fd0, 0xd0543c, 0x4cb078, 0x8a68c8][i % 4];
    group.add(smooth(`dragonfly${i % 4}`, () => [p(orb(4, 14), color, 0, 0, 5, { sz: 1.4 }), p(limb([[0, 0, 1], [0, 0.6, -8], [0, 0, -18], [0, -0.6, -25]], [2.4, 1.5, 1.5, 1.9], 14, 8), color), ...times(6, k => p(torus(1.7, 0.4, 4, 10), BLACK, 0, 0.3, -2 - k * 3.8)), p(orb(2.6, 10), color, 0, 0.6, 10.6), ...both(s => [p(orb(2.7, 14), 0x2f5a50, s * 2.1, 1.5, 11.6), p(orb(0.7, 6), 0xdcf4e8, s * 2.8, 3, 13), ...[3, 5.6, 8].map(z => p(tube([[s * 2, -2, z], [s * 4.6, -4.4, z + 1.4], [s * 3.6, -7, z + 2.4]], 0.3, 4, 4), BLACK))])], { roughness: 0.2, shine: 0.6 }));
    const wings = SIDES.map(s => { const m = smooth(`dragonfly.wing${s}`, () => [[4, 23, 2.9, -0.2], [-3, 21, 3.7, 0.25]].flatMap(([z, l, w, a]) => [p(profile([[0, -0.7], [l * 0.3, -w * 0.8], [l * 0.8, -w], [l, -w * 0.2], [l * 0.94, w * 0.5], [l * 0.4, w * 0.6], [0, 0.7]].map(([x, y]) => [s * x, y]), 0.15).rotateX(HALF), 0xe4f4fa, 0, 0, z, { ry: s * a }), ...(rich() ? [p(tube([[0, 0.2, 0], [s * l * 0.5, 0.2, 0.3], [s * l * 0.94, 0.2, 0]], 0.2, 4, 3), 0x5a6a70, 0, 0, z, { ry: s * a }), p(cushion(2.4, 0.5, 1, 0.1), 0x3a4448, Math.cos(a) * s * l * 0.82, 0.1, z - Math.sin(a) * l * 0.82 + 1.2)] : [])]), { roughness: 0.1, shine: 0.8, transparent: true, opacity: 0.5, depthWrite: false }); m.position.set(0, 3, 4); group.add(m); return m; });
    group.traverse(o => { o.userData.noHit = true; });
    return { group, wings };
}
/** A cobweb 84 across between two reeds, facing z; the rain still hangs in it. */
export const web = () => smooth('web', () => {
    const out = both(s => [p(limb([[s * 41, -47, 0], [s * 43, 0, 0], [s * 46, 54, 0]], [2.2, 1.9, 1.5], 8, 7), 0x5e7434), p(lathe([[0, -12], [3.2, -11.4], [3.7, -9], [3.7, 9], [3.2, 11.4], [0.6, 12], [0.4, 22], [0, 23]], 12), 0x4a2e1a, s * 46, 66, 0), p(limb([[s * 42, -30, 0], [s * 50, 14, 4], [s * 62, 34, 8]], [2.4, 2, 0.3], 8, 4), 0x66803a)]), spokes = 13, spot = (a, r) => [Math.sin(a) * r, 26 + Math.cos(a) * r * 0.86, 0], fine = rich();
    for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU, b = a + TAU / spokes; out.push(p(tube([[0, 26, 0], spot(a, 43)], 0.36, 2, 3), 0xffffff)); for (let k = 1; k < (fine ? 8 : 5); k++) { const r = k * (fine ? 5.2 : 7.4); out.push(p(tube([spot(a, r), spot((a + b) / 2, r * 0.91), spot(b, r)], 0.28, 4, 3), 0xf0f6fa)); if (fine) out.push(p(new THREE.OctahedronGeometry(k % 2 ? 0.95 : 0.7), 0xffffff, ...spot((a + b) / 2, r * 0.91 + 0.6))); } } return out;
}, { roughness: 0.15, shine: 0.7, emissive: 0x30383c }, webHull);
export const pole = color => smooth(`pole${color}`, () => { const dark = color === 0xe0402e ? 0xc63c2c : 0x3f9a5c; return [...times(7, k => p(cyl(2.9, 2.9, 14, 14, true), k % 2 ? WHITE : dark, 0, -20 + k * 14)), ...times(6, k => p(torus(2.9, 0.3, 4, 14), 0x8a8880, 0, -13 + k * 14, 0, lay)), p(orb(4.4, 14), dark, 0, 74), p(torus(3, 0.7, 5, 14), YELLOW, 0, 70.6, 0, lay), p(profile([[0, -9], [13, -4.4], [24, 0], [13, 4.4], [0, 9]], 1, 0.3), dark, 2, 61), p(torus(8, 3.4, 9, 24), WHITE, 0, 1, 0, lay), ...[0, 1, 2, 3].map(k => p(torus(3.7, 0.8, 4, 12), dark, Math.sin(k * HALF) * 8, 1, Math.cos(k * HALF) * 8, { ry: k * HALF + HALF }))]; }, { roughness: 0.3, shine: 0.35 });

// --- Shots ---
export const pineCone = () => smooth('cone', () => { const out = [p(orb(0.78, 10), 0x6a4428, 0, 0, 0, { sy: 1.35 })], rows = rich() ? 7 : 5; for (let r = 0; r < rows; r++) for (let i = 0; i < 7; i++) { const t = r / (rows - 1), a = (i + (r % 2) / 2) / 7 * TAU, w = Math.sin((t * 0.86 + 0.12) * Math.PI) * 0.72; out.push(p(cone(0.3, 0.5, 4), r % 2 ? 0xa8764a : 0x946238, Math.sin(a) * w, -0.95 + t * 1.9, Math.cos(a) * w, { ry: a, rx: 1.1 - t * 0.5, sz: 0.5, order: 'YXZ' })); } return out; }, { roughness: 0.75 });
export const mudball = () => smooth('mud', () => [p(lump(new THREE.IcosahedronGeometry(1, rich() ? 3 : 1), 0.5, 0.36, 5), 0x7a5e42), p(orb(0.42, 7), 0x664c34, 0.55, 0.45, 0.35), p(orb(0.3, 7), 0x8c6e4e, -0.5, -0.3, 0.6), p(cyl(0.1, 0.1, 2.1, 5), 0xbc9a70, 0, 0.2, 0, { rz: 0.8 }), p(cushion(0.7, 0.08, 0.4, 0.02), 0x94b048, 0.3, 0.9, -0.2, { rz: 0.4 })], { roughness: 0.3, shine: 0.4 });
