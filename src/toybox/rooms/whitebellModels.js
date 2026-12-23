/**
 * What moves at the siege of Whitebell. Models only, about the origin with +z ahead; whitebellPlay.js says what they do.
 *
 *   crowd(kind, places)   one InstancedMesh of men: 'dark' | 'torch' of the host, 'white' on the walls; places [x, y, z, ry, size]
 *   troll(i)              { root, arms, legs }: he pulls the ram; HEIGHT 13
 *   ram                   { root, log, wheels }: a roof on wheels, the trunk on chains under it, its iron head
 *   trebuchet             { root, arm }: ARM says where its axle is; siegeTower, catapult: those of the host
 *   horseman(torch)       { root, legs, arm }: a white rider at the gallop
 *   gate, bridge          the leaves of the gate { left, right }; the drawbridge, hinged at its foot
 *   cauldron, pyre, drum, banner(l), lamp, bellTower { root, bell, stump }, falcon { root, wings }
 *   king                  { root, hips, torso, head, sword (the arm), shield (the arm), plate, seams, heart, eyes }; KING_H: his measures
 *   boulder, bolt, light, rubble    thrown shots (toys.js ownShot): of radius 1, nose at +y
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, part, profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, box, cyl, p } from '../models.js';
import { TAU, smooth as kit } from './spaceKit.js';

const IRON = 0x34343c, BLACK = 0x1d1c22, STEEL = 0x8f98a4, WOOD = 0x5a4028, DARKWOOD = 0x3b2a1e, ROPE = 0xa08c62, BLOOD = 0x8c2a22, CHALK = 0xa5a098, PALE = 0x8d877d, GOLD = 0xdcae48, SKY = 0x3f6fae, HIDE = 0x6f7466, SKIN = 0xd9a67c;
const smooth = kit('whitebell'), lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- Men, 2.4 high ---
const MEN = {
    dark: () => [part(box(0.62, 0.95, 0.36), 0x34303a, { y: 0.47 }), part(box(0.8, 0.85, 0.46), 0x565864, { y: 1.35 }), part(new THREE.ConeGeometry(0.33, 0.62, 6), 0x7c7f8c, { y: 2.12 }), part(box(0.3, 0.2, 0.32), 0x6a705a, { y: 1.86, z: 0.05 }), part(box(0.12, 0.95, 0.72), 0xb0382c, { x: 0.52, y: 1.15, z: 0.16 }), part(box(0.07, 3.7, 0.07), DARKWOOD, { x: -0.52, y: 2.0, z: 0.2, rx: 0.06 }), part(new THREE.ConeGeometry(0.13, 0.5, 4), STEEL, { x: -0.52, y: 4.0, z: 0.32 })],
    torch: () => [part(box(0.62, 0.95, 0.36), BLACK, { y: 0.47 }), part(box(0.8, 0.85, 0.46), 0x40302c, { y: 1.35 }), part(ball(0.33, 6), 0x3a3a40, { y: 2.0 }), part(box(0.09, 1.5, 0.09), WOOD, { x: -0.5, y: 2.1, z: 0.3 }), part(new THREE.ConeGeometry(0.34, 1.1, 5), 0xffb050, { x: -0.5, y: 3.2, z: 0.3 })],
    white: () => [part(new THREE.ConeGeometry(0.62, 1.8, 7), CHALK, { y: 0.9 }), part(box(0.72, 0.7, 0.42), STEEL, { y: 1.5 }), part(ball(0.31, 6), SKIN, { y: 2.02 }), part(new THREE.ConeGeometry(0.36, 0.5, 7), 0xc9d2dc, { y: 2.32 }), part(box(0.1, 0.9, 0.7), SKY, { x: 0.5, y: 1.2, z: 0.15 }), part(box(0.07, 3.0, 0.07), WOOD, { x: -0.5, y: 1.8, z: 0.2 }), part(new THREE.ConeGeometry(0.12, 0.45, 4), 0xf2f6fa, { x: -0.5, y: 3.5, z: 0.2 })],
};
const men = {};
export function crowd(kind, places) {
    men[kind] ??= { geo: bake(MEN[kind]()), mat: kitMaterial({ roughness: 0.75, metalness: 0.15 }) };
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const mesh = new THREE.InstancedMesh(men[kind].geo, men[kind].mat, places.length);
    places.forEach(([x, y, z, ry = 0, size = 1], i) => mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(Y, ry), _s.setScalar(size))));
    mesh.userData.noHit = true; mesh.castShadow = false; mesh.receiveShadow = true;
    return mesh;
}

// --- The host's own ---
export function troll(i) {
    const root = new THREE.Group(), tone = [HIDE, 0x64705e][i % 2];
    root.add(smooth(`troll${i % 2}`, () => [p(cushion(8, 8.5, 6.4, 3, 0.8), tone, 0, 8), p(ball(3.6, 14), tone, 0, 6.4, 1.4), p(cushion(3.6, 3.4, 3.6, 1.4), tone, 0, 12.2, 2.6), p(cushion(3.4, 1, 1.2, 0.4), 0x4f564a, 0, 12.8, 4.2), ...[-1, 1].flatMap(s => [p(new THREE.ConeGeometry(0.4, 1.4, 6), 0xe8dcb8, s * 0.9, 11.6, 4.4), p(ball(0.28, 6), 0xffb040, s * 0.8, 12.4, 4.4), p(new THREE.ConeGeometry(0.7, 1.8, 6), tone, s * 2.2, 12.9, 2.4, { rz: -s * 1.1 }), p(cushion(3.8, 2.4, 4, 1), IRON, s * 4, 11.4, 0), p(new THREE.ConeGeometry(0.5, 2, 6), STEEL, s * 4.6, 13.2, 0, { rz: -s * 0.4 })]), p(cushion(8.6, 1.2, 7, 0.5), 0x3a2a20, 0, 4.6), p(cushion(5, 4, 0.8, 0.4), BLOOD, 0, 2.9, 3.2), p(rod([[-4, 11, 2], [0, 8.6, 4.2], [4, 11, 2]], 0.5, 12), ROPE)], { roughness: 0.85 }));
    const limb = (key, build, x, y, z) => { const m = smooth(key, build, { roughness: 0.85 }); m.position.set(x, y, z); root.add(m); return m; };
    const arms = [-1, 1].map(s => limb(`troll.arm${i % 2}`, () => [p(cyl(1.5, 1.2, 5.2, 10), tone, 0, -2.4), p(cyl(1.3, 1.6, 4.6, 10), tone, 0, -5.8, 1.4, { rx: -0.6 }), p(ball(1.7, 10), tone, 0, -7.6, 2.8), p(cyl(1.75, 1.75, 1.2, 10), IRON, 0, -5.4, 1.2, { rx: -0.6 })], s * 4.6, 10.8, 0.6));
    const legs = [-1, 1].map(s => limb(`troll.leg${i % 2}`, () => [p(cyl(1.8, 1.5, 4.2, 10), tone, 0, -2), p(cushion(3.2, 1.6, 4.2, 0.7), tone, 0, -4.2, 0.7)], s * 2.2, 5, 0));
    return { root, arms, legs };
}
export function ram() {
    const root = new THREE.Group(), wheels = [];
    root.add(smooth('ram', () => [...[-1, 1].flatMap(s => [p(cushion(1.6, 1.6, 40, 0.4), WOOD, s * 7, 3.4), p(cushion(1.2, 1.4, 38, 0.4), WOOD, s * 6.6, 11.4), ...[-17, -6, 6, 17].map(z => p(cyl(0.8, 0.9, 9, 8), DARKWOOD, s * 6.9, 7.4, z)), ...[-12, 0, 12].map((z, k) => p(cushion(0.5, 5.6, 4.6, 0.3), [BLOOD, IRON, BLOOD][k], s * 7.9, 7.6, z)),
        ...Array.from({ length: 10 }, (_, k) => p(cushion(9.6, 0.6, 4.3, 0.2), [0x4a382a, 0x3d2f26, 0x54402e][k % 3], s * 4.1, 14.3, -18.4 + k * 4.1, { rz: -s * 0.72, ry: 0.02 * (k % 2 ? 1 : -1) }))]), p(cyl(0.7, 0.7, 41, 8), DARKWOOD, 0, 17.4, 0, { rx: Math.PI / 2 }), ...Array.from({ length: 9 }, (_, k) => p(new THREE.ConeGeometry(0.4, 2.4, 6), STEEL, 0, 18.8, -18 + k * 4.5)), ...[-17, 17].map(z => p(cushion(15, 1.4, 1.4, 0.4), WOOD, 0, 3.4, z)), p(cyl(0.3, 0.3, 14, 6), DARKWOOD, 0, 24, -18), p(cushion(0.2, 5, 7, 0.1), BLOOD, 0, 27.6, -21.6)], { roughness: 0.9 }));
    const log = new THREE.Group(); log.position.set(0, 13, 0); root.add(log);
    log.add(smooth('ram.log', () => [p(cyl(2, 2.3, 42, 14), 0x6b4c30, 0, -6, 3, { rx: Math.PI / 2 }), ...[-12, -2, 8, 18].map(z => p(cyl(2.45, 2.45, 1.4, 14), IRON, 0, -6, z, { rx: Math.PI / 2 })), ...[-11, 11].flatMap(z => [-1, 1].map(s => p(rod([[s * 1.8, -5, z], [s * 3, 0, z]], 0.25, 3, 5), IRON))),
        // Its head: a wolf of iron
        p(cushion(5.4, 5.4, 6, 1.6), IRON, 0, -6, 25.4), p(cushion(3.6, 2.6, 5, 1), IRON, 0, -6.6, 29.6), ...[-1, 1].flatMap(s => [p(new THREE.ConeGeometry(1, 2.8, 6), STEEL, s * 1.9, -2.6, 24.6), p(ball(0.55, 8), 0xff8a30, s * 1.7, -5, 28.2), p(new THREE.ConeGeometry(0.4, 1.4, 6), CHALK, s * 1.1, -8.2, 31.2, { rx: Math.PI })])], { roughness: 0.6, metalness: 0.3 }));
    for (const s of [-1, 1]) for (const z of [-14, -5, 5, 14]) { const w = smooth('ram.wheel', () => [p(cyl(3.4, 3.4, 1.4, 16), DARKWOOD, 0, 0, 0, { rz: Math.PI / 2 }), p(new THREE.TorusGeometry(3.4, 0.35, 6, 20), IRON, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(0.9, 0.9, 2, 8), IRON, 0, 0, 0, { rz: Math.PI / 2 }), ...[0, 1].map(k => p(box(1.6, 6, 0.7), WOOD, 0, 0, 0, { rx: k * Math.PI / 2 }))]); w.position.set(s * 8.6, 3.4, z); root.add(w); wheels.push(w); }
    return { root, log, wheels };
}
export const siegeTower = () => smooth('tower', () => [...[0, 1, 2, 3].map(k => p(cushion(20 - k * 2, 15, 18 - k * 1.6, 0.6), [0x4a382a, 0x40312a][k % 2], 0, 9 + k * 15)), ...[0, 1, 2, 3].flatMap(k => [p(cushion(22 - k * 2, 1.2, 20 - k * 1.6, 0.3), DARKWOOD, 0, 16.6 + k * 15), ...[-1, 1].map(s => p(cushion(3, 4, 0.4, 0.2), 0xff9a40, s * 4, 10 + k * 15, 9.1 - k * 0.8)), p(cushion(9 - k, 9, 0.6, 0.2), k % 2 ? BLOOD : IRON, 0, 9 + k * 15, -9.2 + k * 0.8)]), ...[-1, 1].flatMap(s => [-6, 6].map(z => p(cyl(3.6, 3.6, 2, 14), DARKWOOD, s * 11, 3.6, z, { rz: Math.PI / 2 }))), ...[-1, 1].flatMap(s => [-1, 1].map(q => p(new THREE.ConeGeometry(0.8, 6, 6), IRON, s * 6.4, 65, q * 5.6))), p(cushion(9, 14, 1, 0.3), WOOD, 0, 58, 8), p(cyl(0.35, 0.35, 16, 6), DARKWOOD, 0, 70, -4), p(cushion(0.2, 7, 10, 0.1), BLOOD, 0, 73, -9.4)], { roughness: 0.9 });
export function catapult() {
    const root = new THREE.Group(); root.add(smooth('catapult', () => [...[-1, 1].flatMap(s => [p(cushion(1.4, 1.6, 17, 0.4), DARKWOOD, s * 4.4, 3), p(cushion(1.2, 10, 1.4, 0.4), WOOD, s * 4.4, 7.4, 1), p(cushion(1, 9, 1, 0.3), WOOD, s * 4.4, 6.4, 4.6, { rx: -0.7 }), ...[-6, 6].map(z => p(cyl(2.4, 2.4, 1, 12), IRON, s * 5.8, 2.4, z, { rz: Math.PI / 2 }))]), p(cyl(1.2, 1.2, 9, 10), ROPE, 0, 5, 1, { rz: Math.PI / 2 }), p(cushion(10, 1.6, 1.8, 0.5), WOOD, 0, 12, 1.4)], { roughness: 0.9 }));
    const arm = smooth('catapult.arm', () => [p(cyl(0.5, 0.8, 13, 8), WOOD, 0, 6.5), p(lathe([[0, -1], [1.6, -0.6], [2.2, 0.6], [1.9, 0.6], [0, -0.4]], 12), IRON, 0, 13.4, 0.4)]); arm.position.set(0, 5, 1); root.add(arm);
    return { root, arm };
}

// --- The city's ---
export const ARM = Object.freeze({ y: 21, long: 30 });
export function trebuchet() {
    const root = new THREE.Group();
    root.add(smooth('treb', () => [...[-1, 1].flatMap(s => [p(cushion(2, 2, 34, 0.6), 0x8a6a44, s * 7, 1.4), ...[-1, 1].map(q => p(cushion(1.8, 23, 1.8, 0.5), 0x9a764c, s * 7, 11, q * 5.4, { rx: -q * 0.5 })), p(cushion(2.6, 2.6, 4, 0.8), STEEL, s * 7, ARM.y), p(cushion(1.2, 1.2, 14, 0.4), 0x8a6a44, s * 7, 8)]), ...[-13, 0, 13].map(z => p(cushion(16, 1.8, 2, 0.5), 0x8a6a44, 0, 1.6, z)), p(cyl(1, 1, 17, 10), STEEL, 0, ARM.y, 0, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cushion(0.3, 5, 7, 0.2), SKY, s * 8.4, 9, 0)), ...[0, 1, 2, 3].map(k => p(ball(2.4, 8), 0x9a958c, 12 + (k % 2) * 4, 2.2 + (k === 3 ? 3 : 0), -8 + k * 3.4))], { roughness: 0.85 }));
    const arm = new THREE.Group(); arm.position.y = ARM.y; root.add(arm);
    arm.add(smooth('treb.arm', () => [p(cyl(0.7, 1.5, ARM.long + 10, 10), 0xa9824f, 0, ARM.long / 2 - 5), ...[4, 12, 20].map(y => p(cyl(1.4 - y * 0.02, 1.5 - y * 0.02, 1.2, 10), ROPE, 0, y)), p(cushion(9, 8, 8, 1.2), 0x6f5a48, 0, -13), p(cushion(9.4, 1.2, 8.4, 0.4), STEEL, 0, -10), p(cushion(9.4, 1.2, 8.4, 0.4), STEEL, 0, -15.6), p(rod([[0, ARM.long, 0], [0, ARM.long - 5, 3.4], [0, ARM.long - 9, 5]], 0.3, 6, 5), ROPE), p(ball(2.4, 8), 0x9a958c, 0, ARM.long - 10, 5.4)], { roughness: 0.85 }));
    return { root, arm };
}
export function horseman(torch) {
    const root = new THREE.Group(), body = smooth(`rider${torch ? 1 : 0}`, () => [p(cushion(2.6, 3, 7, 1.2), 0xf2efe8, 0, 5), p(cushion(1.6, 4, 2, 0.7), 0xf2efe8, 0, 7.2, 3.6, { rx: 0.6 }), p(cushion(1.3, 1.5, 3.2, 0.6), 0xf2efe8, 0, 8.9, 5.4, { rx: 0.35 }), p(cushion(0.5, 3, 1.2, 0.2), 0xb9b2a4, 0, 8.2, 2.6, { rx: 0.6 }), p(rod([[0, 6, -3.4], [0, 5.6, -5], [0, 3.6, -5.8]], 0.5, 6, 6), 0xb9b2a4), p(cushion(3, 2.2, 4, 0.6), SKY, 0, 5.5, 0), p(cushion(1.8, 2.6, 1.3, 0.5), STEEL, 0, 8.2, 0), p(ball(0.8, 10), SKIN, 0, 10.2, 0.1), p(lathe([[0.95, 0], [0.9, 0.5], [0, 1.3]], 10), 0xd8dee6, 0, 10.2), p(cushion(2.4, 4.6, 0.4, 0.2), CHALK, 0, 7.6, -1.4, { rx: 0.5 }), ...[-1, 1].map(s => p(cushion(0.8, 2.6, 1, 0.3), STEEL, s * 1.6, 5.6, 0.4)), ...(torch ? [] : [p(cushion(0.4, 3, 2.4, 0.2), SKY, 1.6, 8, 0.6)])], { roughness: 0.6 });
    root.add(body);
    const legs = [[-0.9, 2.4], [0.9, 2.4], [-0.9, -2.4], [0.9, -2.4]].map(([x, z]) => { const m = smooth('horse.leg', () => [p(cyl(0.55, 0.36, 4, 8), 0xf2efe8, 0, -1.8), p(cyl(0.45, 0.5, 0.6, 8), 0x55504a, 0, -3.8)]); m.position.set(x, 4, z); root.add(m); return m; });
    const arm = smooth(`rider.arm${torch ? 1 : 0}`, () => (torch ? [p(cyl(0.3, 0.3, 2.6, 6), STEEL, 0, 1), p(cyl(0.2, 0.25, 3.4, 6), WOOD, 0, 3.4), p(ball(0.8, 8), 0xffa040, 0, 5.4)] : [p(cyl(0.3, 0.3, 2, 6), STEEL, 0, 0), p(cyl(0.2, 0.2, 14, 6), 0xd8c08a, 0, 0, 3, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(0.45, 1.6, 6), 0xf2f6fa, 0, 0, 10.6, { rx: Math.PI / 2 }), p(cushion(0.1, 1, 2.2, 0.05), GOLD, 0, -0.6, 8)])); arm.position.set(-1.6, 8.4, 0.4); root.add(arm);
    return { root, legs, arm };
}
/** A great crossbow on a post: `bow` turns and tips; its bolt leaves at MUZZLE. */
export const MUZZLE = Object.freeze([0, 1.6, 8]);
export function ballista() {
    const root = new THREE.Group(), bow = new THREE.Group(); bow.position.y = 8; root.add(bow);
    root.add(smooth('ballista', () => [p(cyl(1.1, 1.5, 8, 10), 0x8a6a44, 0, 4), ...[0, 1, 2].map(k => p(cushion(1.2, 1.4, 9, 0.4), 0x9a764c, Math.sin(k * TAU / 3) * 3, 1.4, Math.cos(k * TAU / 3) * 3, { ry: k * TAU / 3 }))]));
    bow.add(smooth('ballista.bow', () => [p(cushion(2, 1.8, 15, 0.5), 0x9a764c, 0, 0, 1), p(rod([[-9, 0.6, 3], [-5, 0.6, 7], [0, 0.6, 8], [5, 0.6, 7], [9, 0.6, 3]], 0.7, 14, 7), STEEL), p(rod([[-9, 0.6, 3], [0, 0.9, -4], [9, 0.6, 3]], 0.16, 8, 4), CHALK), p(cyl(0.3, 0.3, 13, 6), 0xd8c08a, 0, 1.4, 3, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(0.7, 2, 6), 0xf2f6fa, 0, 1.4, 10, { rx: Math.PI / 2 }), p(cushion(7, 5, 0.6, 0.3), SKY, 0, 0.5, 5.4)]));
    return { root, bow };
}
/** The gate's two leaves, each hinged at its outer edge; w wide in all, h high. */
export const gate = (w, h) => Object.fromEntries([['left', -1], ['right', 1]].map(([name, s]) => [name, smooth(`gate${s}`, () => [...Array.from({ length: 5 }, (_, k) => p(cushion(w / 10 - 0.3, h - (4 - k) ** 2 * 0.55, 2.4, 0.4), [0x7a5a38, 0x6b4d30][k % 2], -s * (k + 0.5) * w / 10, (h - (4 - k) ** 2 * 0.55) / 2)), ...[0.16, 0.44, 0.74].map(k => p(cushion(w / 2 - 0.6, 2, 3.2, 0.4), GOLD, -s * w / 4, h * k)), ...[0.16, 0.44, 0.74].flatMap(k => [1, 2, 3, 4].map(j => p(ball(0.6, 8), GOLD, -s * j * w / 10, h * k, 1.7))), p(new THREE.TorusGeometry(2.4, 0.5, 6, 16), IRON, -s * (w / 2 - 4), h * 0.36, 2.2)], { roughness: 0.7 })]));
export const bridge = (w, len) => smooth('bridge', () => [...Array.from({ length: 11 }, (_, k) => p(cushion(w, len / 11 - 0.3, 1.6, 0.3), [0x7a5a38, 0x6b4d30, 0x86663e][k % 3], 0, (k + 0.5) * len / 11)), ...[-1, 1].map(s => p(cushion(1.6, len, 2.4, 0.4), IRON, s * (w / 2 - 2), len / 2))]);
export const wheel = () => smooth('wheel', () => [p(new THREE.TorusGeometry(5, 0.9, 8, 22), GOLD, 0, 0, 0), ...[0, 1, 2].map(k => p(cushion(9.6, 1, 1, 0.3), WOOD, 0, 0, 0, { rz: k * Math.PI / 3 })), p(cyl(1.6, 1.6, 4, 12), IRON, 0, 0, 0, { rx: Math.PI / 2 })]);
export const cauldron = () => smooth('cauldron', () => [p(lathe([[0, -5], [4, -4], [5.6, 0], [5, 3.4], [6, 4], [5.4, 4.4], [4.4, 3.6], [0, 3.4]]), IRON), p(cyl(4.5, 4.5, 0.6, 18), 0xffa030, 0, 3.4), ...[-1, 1].map(s => p(cyl(0.7, 0.7, 4, 8), STEEL, s * 7, 0, 0, { rz: Math.PI / 2 }))], { roughness: 0.5, metalness: 0.3 });
export const pyre = () => smooth('pyre', () => [...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return p(cyl(0.9, 1.1, 17, 7), [WOOD, DARKWOOD][i % 2], Math.sin(a) * 4, 7, Math.cos(a) * 4, { rx: -Math.cos(a) * 0.42, rz: Math.sin(a) * 0.42 }); }), ...[0, 1, 2].map(k => p(cyl(1, 1, 15, 7), WOOD, 0, 2 + k * 1.8, (k - 1) * 3, { rz: Math.PI / 2, ry: k * 1.1 })), p(lathe([[9, 0], [11, 3], [10, 3.4], [8, 1]], 18), IRON)]);
export function drum() {
    const root = new THREE.Group(), skin = smooth('drum.skin', () => [p(cyl(11, 11, 0.8, 30), 0xd9c08e, 0, 0, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(11, 0.9, 8, 34), IRON, 0, 0, 0), p(cyl(3.6, 3.6, 0.9, 20), BLOOD, 0, 0, 0.1, { rx: Math.PI / 2 })]);
    root.add(smooth('drum', () => [p(cyl(11, 12.5, 14, 28), 0x54301f, 0, 18, -7.6, { rx: Math.PI / 2 }), ...[-3, -11].map(z => p(new THREE.TorusGeometry(12 + (z < -8 ? 0.6 : 0), 0.8, 6, 34), IRON, 0, 18, z)), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return p(rod([[Math.sin(a) * 11.6, 18 + Math.cos(a) * 11.6, -0.6], [Math.sin(a + 0.2) * 12.8, 18 + Math.cos(a + 0.2) * 12.8, -14]], 0.3, 3, 5), ROPE); }), p(cushion(26, 2.4, 20, 0.7), DARKWOOD, 0, 4, -7), ...[-1, 1].flatMap(s => [p(cushion(2, 16, 2.4, 0.6), WOOD, s * 13, 11, -7), ...[0, -14].map(z => p(cyl(3.8, 3.8, 1.6, 14), DARKWOOD, s * 14, 3.8, z, { rz: Math.PI / 2 }))])], { roughness: 0.8 }));
    skin.position.set(0, 18, 0); root.add(skin);
    const sticks = [-1, 1].map(s => { const m = smooth('drum.stick', () => [p(cyl(0.5, 0.6, 14, 8), WOOD, 0, 7), p(ball(2, 12), BLOOD, 0, 14)]); m.position.set(s * 6, 6, 9); root.add(m); return m; });
    return { root, skin, sticks };
}
/** A long white pennon with a gold bell on it, l long, hanging from its top edge: a grid, so that it can stir. */
export function banner(l) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 320; const x = c.getContext('2d');
    x.fillStyle = '#f4f0e6'; x.fillRect(0, 0, 128, 320); x.fillStyle = '#3f6fae'; x.fillRect(0, 0, 10, 320); x.fillRect(118, 0, 10, 320); x.fillRect(0, 0, 128, 14); x.fillStyle = '#d9a63c'; x.beginPath(); x.moveTo(64, 70); x.bezierCurveTo(28, 78, 38, 128, 24, 150); x.lineTo(104, 150); x.bezierCurveTo(90, 128, 100, 78, 64, 70); x.fill(); x.beginPath(); x.arc(64, 160, 10, 0, TAU); x.arc(64, 66, 7, 0, TAU); x.fill(); x.fillRect(20, 200, 88, 6); x.fillRect(32, 216, 64, 4); x.clearRect(0, 306, 32, 14); x.clearRect(64, 306, 32, 14);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const g = new THREE.PlaneGeometry(l * 0.4, l, 4, 12).translate(0, -l / 2, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.5 })); m.castShadow = true; m.userData.rest = Float32Array.from(g.attributes.position.array); return m;
}
export const lamp = () => smooth('lamp', () => [p(new THREE.OctahedronGeometry(7), 0xfff0c0, 0, 0, 0, { sy: 1.5 }), ...[0, 1, 2, 3].map(k => p(rod([[Math.sin(k * TAU / 4) * 4, -11, Math.cos(k * TAU / 4) * 4], [Math.sin(k * TAU / 4) * 8.4, 0, Math.cos(k * TAU / 4) * 8.4], [0, 13, 0]], 0.6, 10, 6), GOLD)), p(cyl(4.5, 6, 3, 12), GOLD, 0, -11)], { emissive: 0xffd98a, roughness: 0.25 });
export function bellTower({ half: h, high }) {
    const root = new THREE.Group(), top = new THREE.Group(), cut = high * 0.4, W = 2 * h;
    root.add(smooth('belltower.stump', () => [p(cushion(W + 4, 5, W + 4, 1), PALE, 0, 2.5), p(cushion(W, cut, W, 1), CHALK, 0, cut / 2), ...[-1, 1].flatMap(s => [p(cushion(3, cut, W + 2, 0.8), PALE, s * h, cut / 2), p(cushion(6, 12, 1, 0.4), 0x4a5a72, 0, cut * 0.62, s * (h + 0.4))])]));
    top.position.y = cut; root.add(top);
    top.add(smooth('belltower.top', () => { const t = high - cut; return [p(cushion(W - 1, t * 0.3, W - 1, 1), CHALK, 0, t * 0.15), p(cushion(W + 3, 2.4, W + 3, 0.8), GOLD, 0, t * 0.3), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cushion(4, t * 0.44, 4, 0.8), CHALK, a * (h - 2.4), t * 0.52, b * (h - 2.4)))), p(cushion(W + 3, 3, W + 3, 0.8), CHALK, 0, t * 0.75), p(new THREE.ConeGeometry(h * 1.55, t * 0.42, 4), 0x4c6684, 0, t * 0.97, 0, { ry: Math.PI / 4 }), p(ball(1.6, 10), GOLD, 0, t * 1.19), p(cyl(1, 1, W - 4, 8), WOOD, 0, t * 0.7, 0, { rz: Math.PI / 2 })]; }));
    const bell = smooth('belltower.bell', () => [p(lathe([[0, 0], [2.2, -0.4], [3.6, -3], [4.2, -8], [5.6, -12], [6.8, -13.6], [6, -13.4], [4, -9], [0, -2]], 26), GOLD), p(ball(1.5, 10), IRON, 0, -13.4)], { roughness: 0.22, metalness: 0.65 }); bell.position.y = (high - cut) * 0.7; top.add(bell);
    return { root, top, bell };
}
export function falcon() {
    const root = new THREE.Group(), WHITE = 0xf4f1ea, TIP = 0x8d8a92;
    root.add(smooth('falcon', () => [p(cushion(5, 5, 15, 2.2), WHITE, 0, 0), p(ball(3, 14), WHITE, 0, 2.4, 8.6), p(new THREE.ConeGeometry(1.1, 3.6, 8), GOLD, 0, 1.8, 12, { rx: Math.PI / 2 + 0.4 }), ...[-1, 1].flatMap(s => [p(ball(0.6, 8), BLACK, s * 2, 3.4, 10.4), p(rod([[s * 1.6, -2, -1], [s * 2, -5, 0], [s * 2, -6, 2]], 0.5, 6, 6), GOLD)]), ...[-1, 0, 1].map(k => p(cushion(2.6, 0.7, 9, 0.3), k ? WHITE : TIP, k * 2, 0.4, -10.5, { ry: k * 0.25 })), p(cushion(4.4, 1.4, 5, 0.6), SKY, 0, 3, 0), p(cushion(2, 3.2, 1.6, 0.6), STEEL, 0, 5, 0), p(ball(1.05, 10), SKIN, 0, 7.4), p(lathe([[1.2, 0], [1.1, 0.6], [0, 1.9]], 10), GOLD, 0, 7.4), p(cushion(3.2, 5, 0.5, 0.2), SKY, 0, 5, -2.4, { rx: 0.7 }), p(cyl(0.25, 0.25, 17, 6), 0xd8c08a, -2, 4.6, 4, { rx: Math.PI / 2 - 0.1 }), p(new THREE.ConeGeometry(0.6, 2.4, 6), 0xf6fafd, -2, 5.5, 13, { rx: Math.PI / 2 - 0.1 })], { roughness: 0.75 }));
    const wings = [-1, 1].map(s => { const m = smooth(`falcon.wing${s}`, () => [p(cushion(9, 1.2, 6, 0.5), WHITE, s * 4.5, 0, 1), ...Array.from({ length: 8 }, (_, k) => p(cushion(2.4, 0.5, 9 - k * 0.3, 0.2), k > 4 ? TIP : WHITE, s * (3 + k * 1.9), 0, -2.4 + k * 0.35, { ry: -s * (0.1 + k * 0.1) }))], { roughness: 0.75 }); m.position.set(s * 2, 1.4, 1); root.add(m); return m; });
    return { root, wings };
}

// --- The First King: 122 high with his crown, the sword arm at his right (-x) ---
export const KING_H = Object.freeze({ shoulder: 91, side: 23, heart: [0, 80, 11], reach: 104, hips: 52, head: 100 });
export function king() {
    const root = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), stone = { roughness: 0.92 }, mesh = (key, build, at, to, o = stone) => { const m = smooth(key, build, o); m.position.set(...at); to.add(m); return m; }, H = KING_H;
    root.add(hips); torso.position.y = H.hips; hips.add(torso);
    const folds = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU; return p(rod([[Math.sin(a) * 23.6, 0, Math.cos(a) * 19], [Math.sin(a) * 19, 22, Math.cos(a) * 15], [Math.sin(a) * 13.6, 50, Math.cos(a) * 11]], 1.7, 8, 7), i % 3 ? CHALK : PALE); });
    mesh('king.robe', () => [p(lathe([[23, 0], [21.6, 6], [18, 26], [14.4, 46], [15, 54]], 36), PALE, 0, 0, 0, { sz: 0.8 }), ...folds, ...[-1, 1].map(s => p(cushion(9, 7, 16, 3), CHALK, s * 8, 3, 15)), p(cushion(12, 40, 3, 1.2), CHALK, 0, 24, 15.6, { rx: -0.12 }), p(new THREE.TorusGeometry(3.6, 0.9, 6, 20), GOLD, 0, 30, 17.6)], [0, 0, 0], hips);
    mesh('king.torso', () => [p(lathe([[14.6, 0], [15.4, 8], [18.6, 22], [20.4, 34], [17, 42], [7, 47]], 34), CHALK, 0, 0, 0, { sz: 0.66 }), p(new THREE.TorusGeometry(15.4, 1.8, 8, 40), GOLD, 0, 3, 0, { rx: Math.PI / 2, sy: 0.68 }), p(cushion(7, 6, 3, 1), GOLD, 0, 3, 10.6), p(cyl(6, 7, 6, 18), CHALK, 0, 47), p(cushion(44, 74, 4, 1.8, 2), PALE, 0, 6, -13.6, { rx: 0.1 }), ...[-15, -9, -3, 3, 9, 15].map(x => p(rod([[x, 42, -12.4], [x * 1.12, 6, -17.4], [x * 1.25, -30, -21]], 1.5, 8, 6), CHALK)), ...[-1, 1].flatMap(s => [p(ball(8.6, 18), CHALK, s * 21, 39.5, 0, { sy: 0.85 }), p(new THREE.TorusGeometry(7.4, 1.1, 6, 24), GOLD, s * 22, 37, 0, { ry: Math.PI / 2, rx: 0 })])], [0, 0, 0], torso);
    const plate = mesh('king.plate', () => [p(cushion(26, 24, 7, 3.2, 1.4), CHALK, 0, 0), p(cushion(2, 20, 7.8, 0.8), GOLD, 0, 0), p(lathe([[0, 4], [1.2, 3.6], [2.2, 0], [3.4, -3.4], [0, -3.4]], 16), GOLD, 0, 0, 3.6)], [0, H.heart[1] - H.hips, 11.4], torso);
    const heart = mesh('king.heart', () => [p(new THREE.IcosahedronGeometry(7.4, 1), 0xffe6a0), ...Array.from({ length: 7 }, (_, i) => p(new THREE.ConeGeometry(1.6, 9, 5), 0xc9c0ae, Math.sin(i / 7 * TAU) * 10, Math.cos(i / 7 * TAU) * 9, 0, { rz: -i / 7 * TAU + Math.PI }))], [0, H.heart[1] - H.hips, 9.6], torso, { emissive: 0xffa030, roughness: 0.4 }); heart.visible = false;
    const seams = mesh('king.seams', () => [[[-13, 38, 9.4], [-8, 28, 12.6], [-10, 18, 11.4], [-3, 8, 11.6]], [[14, 34, 9.8], [9, 24, 12.4], [12, 14, 10.4]], [[-6, 2, 11], [-9, -14, 13.6], [-5, -30, 15.6]], [[8, 0, 11], [11, -18, 13], [7, -38, 16.4]], [[-17, 20, 3], [-15, 4, 7]], [[3, 45, 6.4], [6, 38, 10.6], [2, 30, 13.4]]].map(q => p(rod(q, 0.75, 10, 5), 0xffd27a)), [0, 0, 0], torso, { emissive: 0xff9a30 }); seams.visible = false; seams.userData.noHit = true;
    const head = new THREE.Group(); head.position.y = H.head - H.hips; torso.add(head);
    mesh('king.head', () => [p(cushion(13, 15, 13, 5), CHALK, 0, 6, 0.4), p(cushion(3, 5.4, 3, 1), CHALK, 0, 5.4, 7.4), p(cushion(11, 1.8, 2, 0.7), PALE, 0, 9, 6.8), p(lathe([[0, -13], [2.6, -10], [5.6, -3], [6.4, 3], [0, 3]], 18), CHALK, 0, 0, 3.4, { sz: 0.8 }), ...[-4, -1.4, 1.4, 4].map(x => p(rod([[x, 2, 7], [x * 0.8, -4, 8], [x * 0.3, -11, 5]], 0.8, 8, 5), PALE)), ...[-1, 1].map(s => p(cushion(3, 15, 9, 1.4), PALE, s * 6.4, 3, -2)), p(cyl(7.8, 7.4, 4, 26, 1), GOLD, 0, 13), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return p(new THREE.ConeGeometry(1.5, i % 2 ? 6 : 9.4, 5), GOLD, Math.sin(a) * 7, 17.4, Math.cos(a) * 7); })], [0, 0, 0], head);
    const eyes = mesh('king.eyes', () => [-1, 1].map(s => p(ball(1.3, 10), 0xfff0c0, s * 2.9, 7.2, 6.9, { sx: 1.4 })), [0, 0, 0], head, { emissive: 0xffc060 }); eyes.visible = false; eyes.userData.noHit = true;
    const limb = s => { const g = new THREE.Group(); g.position.set(s * H.side, H.shoulder - H.hips, 0); torso.add(g); mesh('king.arm', () => [p(cyl(5.4, 4.8, 20, 16), CHALK, 0, -10), p(ball(5.2, 14), CHALK, 0, -20), p(cyl(4.6, 5.8, 17, 16), PALE, 0, -29), p(new THREE.TorusGeometry(5.8, 1, 6, 22), GOLD, 0, -36, 0, { rx: Math.PI / 2 }), p(cushion(7, 7.6, 7, 2.4), CHALK, 0, -41)], [0, 0, 0], g); return g; };
    const sword = limb(-1), shield = limb(1);
    mesh('king.sword', () => [p(cyl(1.7, 1.7, 13, 12), 0x5a4a3a, 0, 0), p(ball(2.8, 12), GOLD, 0, 7.4), p(cushion(20, 3, 4.4, 1), GOLD, 0, -7.6), p(profile([[-3.6, 0], [3.6, 0], [2.8, -50], [0, -62], [-2.8, -50]], 1.6, 0.4), 0xb4bac4, 0, -9, 0), p(cushion(1.2, 46, 2.8, 0.4), 0xf2ddb0, 0, -33, 0)], [0, -41, 3], sword, { roughness: 0.4, metalness: 0.35 });
    const guard = new THREE.Group(); guard.position.set(3, -34, 7); shield.add(guard);
    mesh('king.shield', () => [p(profile([[-19, 25], [0, 29], [19, 25], [18, -4], [10, -23], [0, -33], [-10, -23], [-18, -4]], 3, 1), CHALK, 0, 0), p(profile([[-15, 21], [0, 24.6], [15, 21], [14, -4], [8, -19], [0, -27], [-8, -19], [-14, -4]], 1.4, 0.5), SKY, 0, 0, 2.6), p(lathe([[0, 9], [2, 8.4], [4.6, 0], [8, -7.6], [0, -7.6]], 20), GOLD, 0, 1, 3.6, { sz: 0.4 }), p(ball(1.8, 10), GOLD, 0, -8, 4.4)], [0, 0, 0], guard);
    return { root, hips, torso, head, sword, shield, guard, plate, seams, heart, eyes };
}
export const clasp = () => smooth('clasp', () => [p(ball(4.2, 14), 0xe8862a, 0, 0, 1.4, { sz: 0.6 }), p(new THREE.TorusGeometry(4.6, 1.3, 8, 22), GOLD, 0, 0, 0.6), ...[0, 1, 2, 3].map(k => p(ball(1, 8), GOLD, Math.sin(k * TAU / 4 + 0.8) * 6, Math.cos(k * TAU / 4 + 0.8) * 6, 0.4))], { emissive: 0xff9a30, roughness: 0.3 });

// --- Shots, of radius 1 ---
export const boulder = () => smooth('boulder', () => [p(new THREE.IcosahedronGeometry(1, 0), 0xa39d92), p(new THREE.IcosahedronGeometry(0.8, 0), 0x8c867c, 0.3, 0.2, 0.1, { ry: 1 })], { roughness: 1 });
export const fireball = () => smooth('fireball', () => [p(new THREE.IcosahedronGeometry(1, 1), 0xffa040)], { emissive: 0xff7a20 });
export const light = () => smooth('light', () => [p(new THREE.OctahedronGeometry(0.8), 0xfff2c8, 0, 0, 0, { sy: 2.2 })], { emissive: 0xffd070 });
export const bolt = () => smooth('bolt', () => [p(cyl(0.12, 0.12, 3.4, 6), 0xd8c08a), p(new THREE.ConeGeometry(0.34, 1, 5), 0xf4f8fc, 0, 2), ...[0, 1, 2].map(k => p(box(0.7, 0.8, 0.06), SKY, 0, -1.4, 0, { ry: k * TAU / 3 }))]);
