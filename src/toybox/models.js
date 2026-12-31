/**
 * The models of the Toybox: every toy, boss and thing to pick up, one function a mesh. What they do is in toys.js, bosses.js
 * and stages.js, which stand and turn these meshes by their origins, so a model may change its looks but keeps its origin, its
 * size and its front (+z): combat/hitShapes.js measures what can be hit from the parts baked here, largest first.
 *
 *   model(key, build, look)    a mesh over a geometry made the first time `key` is asked for: shared, never disposed. It is hit by the
 *                        parts of `build()` and drawn as the parts of `look()` (toybox/looks.js); without a look, as `build()` too
 *   p, box, cyl, ball    a coloured part, and the shapes it is mostly made of
 *
 * Where a function names what turns or is shot off by itself, that is a mesh of its own. Nothing three.js is built when this
 * module loads.
 */
import { bake, kitMaterial, part, profile } from '../core/meshkit.js';
import { look, newLookMaterial } from '../core/skins.js';
import { markShared } from '../core/utils.js';
import { ballLook, balloonLook, barbLook, cartridgeLook, clodLook, crownLook, diggerLooks, dockLook, heapLook, hoopLook, invaderLook, jackLooks, jamLook, lostLook, soldierLooks, swarmLook, switchLooks, tapLooks, truckAxleLook, truckGunLook, truckLook, vacuumLooks, waspLook } from './looks.js';

const TAU = Math.PI * 2;
const models = new Map();
/** A shared baked model: built on first use, never disposed with a unit. */
export function model(key, build, drawn) {
    if (!models.has(key)) models.set(key, markShared(drawn ? dressed(bake(build()), drawn()) : bake(build())));
    const mesh = new THREE.Mesh(models.get(key), drawn ? newLookMaterial() : kitMaterial({ roughness: 0.45, metalness: 0.15 }));
    mesh.castShadow = true;
    return mesh;
}
/** The look (a geometry, or the parts of one) with the hull's boxes: what it is hit by. */
function dressed(hull, drawn) {
    const g = drawn.isBufferGeometry ? drawn : look(drawn, { tile: 40 });
    g.userData.boxes = hull.userData.boxes;
    hull.dispose();
    return g;
}
/** `n` instances of a model in one mesh, for what is drawn many times over; it cannot be hit. */
function many(key, build, drawn, n) {
    const one = model(key, build, drawn), mesh = new THREE.InstancedMesh(one.geometry, one.material, n);
    mesh.castShadow = mesh.userData.noHit = true;
    return mesh;
}
/** Something to look at that no shot hits. */
const loose = mesh => { mesh.userData.noHit = true; return mesh; };
export const p = (geo, color, x = 0, y = 0, z = 0, t = {}) => part(geo, color, { x, y, z, ...t });
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

// --- Jack-in-the-Box: origin at the crate's foot, its middle ---
export const JACK = Object.freeze({ side: 104, coil: 120 }); // the crate's side; the spring's length as modelled
const S = JACK.side;
export const jackBox = () => model('jack.box', () => {
    const out = [p(box(S, S, S), 0x3b5fb8, 0, S / 2)];
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(p(box(9, S + 3, 9), 0xf0b92e, a * S / 2, S / 2, b * S / 2));
    for (const h of [4, S - 3]) for (const s of [-1, 1]) out.push(p(box(S, 8, 6), 0xf0b92e, 0, h, s * S / 2), p(box(6, 8, S), 0xf0b92e, s * S / 2, h, 0));
    for (let i = 0; i < 4; i++) { const c = [0xd8413a, 0x4ea45a, 0xd8413a, 0x4ea45a][i], a = i * Math.PI / 2; out.push(p(cyl(26, 26, 3, 5), c, Math.sin(a) * (S / 2 + 1), S / 2, Math.cos(a) * (S / 2 + 1), { rx: Math.PI / 2, ry: a, order: 'YXZ' })); }
    out.push(p(cyl(8, 8, 5, 12), 0xc9d2d8, S / 2 + 3, S / 2, 0, { rz: Math.PI / 2 })); // where the crank goes in
    return out;
}, () => jackLooks().box);
/** The crank that winds him up: its origin on the crate's side (+x), its shaft along x; it is also carried by itself. */
export const jackCrank = () => model('jack.crank', () => [p(cyl(3, 3, 20, 8), 0xc9d2d8, 8, 0, 0, { rz: Math.PI / 2 }), p(box(5, 32, 7), 0xc9d2d8, 18, 13, 0), p(cyl(3, 3, 14, 8), 0xc9d2d8, 25, 27, 0, { rz: Math.PI / 2 }), p(ball(7.5), 0xd8413a, 33, 27, 0)], () => jackLooks().crank);
/** Hinged at its back edge (the origin), closed. */
export const jackLid = () => model('jack.lid', () => [p(box(S + 4, 8, S + 4), 0xd8413a, 0, 4, S / 2), p(box(S - 20, 3, S - 20), 0xf0b92e, 0, 9, S / 2)], () => jackLooks().lid);
/** One of the padlocks that hold the lid down: its origin on the crate's side, the lock hanging in front (+z). */
export const jackLatch = () => model('jack.latch', () => [p(box(24, 20, 4), 0xc9d2d8, 0, 17, 1), p(new THREE.TorusGeometry(9, 3, 8, 16, Math.PI), 0xe6ebee, 0, 7, 8), p(box(30, 25, 13), 0xffc928, 0, -6, 8), p(box(30, 4, 14), 0xb9831a, 0, -17, 8), p(cyl(4.4, 4.4, 2, 12), 0x2b1d10, 0, -3, 15, { rx: Math.PI / 2 }), p(box(3.4, 9, 2), 0x2b1d10, 0, -9, 15)], () => jackLooks().latch);
export const jackHead = () => model('jack.head', () => {
    const out = [p(cyl(10, 26, 26, 12), 0x4ea45a, 0, -26), p(ball(27, 18), 0xf6d3ae), p(ball(7), 0xe2322b, 0, -1, 27), p(ball(25, 16), 0xd8413a, 0, 9, -5)];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; out.push(p(ball(7, 8), i % 2 ? 0xf0b92e : 0xd8413a, Math.cos(a) * 26, -22, Math.sin(a) * 26)); }
    for (const s of [-1, 1]) out.push(p(ball(6.5), 0xffffff, s * 10, 7, 21), p(ball(3.2, 8), 0x14202c, s * 9.4, 6.4, 27), p(box(11, 2.6, 3), 0x5b2a1a, s * 10, 15.5, 23, { rz: -s * 0.35 }), p(new THREE.ConeGeometry(11, 46, 8), s > 0 ? 0x4ea45a : 0x3b5fb8, s * 22, 33, -3, { rz: -s * 0.65 }), p(ball(6), 0xf0b92e, s * 36, 52, -3), p(ball(6), 0xe88a7a, s * 15, -5, 19, { sz: 0.5 }));
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.18 + 0.64 * i / 6); out.push(p(ball(3, 6), 0xffffff, Math.cos(a) * 14, -4 - Math.sin(a) * 9, 23)); }
    return out;
}, () => jackLooks().head);
export const jackSpring = () => model('jack.spring', () => { const pts = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2 * 6; pts.push(new THREE.Vector3(Math.cos(a) * 15, i / 90 * JACK.coil, Math.sin(a) * 15)); } return [p(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 110, 2.6, 5), 0xc9d2d8)]; }, () => jackLooks().spring);
/** One of his gloves, the palm up and the fingers to +z. */
export const jackGlove = () => loose(model('jack.glove', () => [p(ball(8), 0xffffff)], () => jackLooks().glove));

// --- What is thrown: radius 1 ---
export const BALLS = Object.freeze([0xe2322b, 0x2f7ae0, 0xf2b01e, 0x35a853]);
export const juggleBall = i => loose(model(`juggle${i % BALLS.length}`, () => [p(ball(1), BALLS[i % BALLS.length])], () => ballLook(BALLS[i % BALLS.length])));
export const barb = () => loose(model('barb', () => [p(cyl(0.1, 0.3, 2.6), 0x3a2110)], barbLook));
export const clod = () => loose(model('clod', () => [p(ball(1, 7), 0x7d5a34)], clodLook));

// --- The toy digger: origin on the ground under its middle ---
const YEL = 0xf2b01e, DARK = 0x2d3035;
export const diggerBody = () => model('digger.body', () => [p(box(56, 12, 78), DARK, 0, 24), p(box(62, 34, 66), YEL, 0, 48, -4), p(box(30, 40, 36), YEL, -14, 84, 8), p(box(26, 26, 38), 0xbfe3f2, -14, 88, 9), p(box(34, 5, 42), DARK, -14, 106, 8), p(box(50, 8, 14), DARK, 0, 34, -42), p(cyl(4, 4, 26, 8), DARK, 20, 78, -26),
    ...[-1, 1].map(s => p(cyl(7, 7, 14, 12), 0x8fa0ad, s * 30, 14, 0, { rz: Math.PI / 2 }))], () => diggerLooks().body);
const LINKS = 26, WHEEL_R = 13, WHEEL_Z = 35, LAP = 4 * WHEEL_Z + 2 * Math.PI * WHEEL_R, _spot = new THREE.Matrix4();
/** A crawler track that runs: { mesh, run(d) }, `d` how far it has driven. The mesh's origin is at its middle, 14 above the ground. */
export function diggerTrack() {
    const mesh = trackFrame(), links = many('digger.link', () => [p(box(19, 5, 7), DARK)], () => diggerLooks().link, LINKS), wheels = many('digger.sprocket', () => [p(cyl(10, 10, 16), 0x8fa0ad, 0, 0, 0, { rz: Math.PI / 2 })], () => diggerLooks().sprocket, 2);
    mesh.add(links, wheels);
    const run = d => {
        for (let i = 0; i < LINKS; i++) { // forward along the top, down round the front wheel, back along the ground
            let s = (((i / LINKS) * LAP + d) % LAP + LAP) % LAP, y, z, a;
            const back = s >= LAP / 2; if (back) s -= LAP / 2;
            if (s < 2 * WHEEL_Z) { a = 0; y = WHEEL_R; z = s - WHEEL_Z; } else { a = (s - 2 * WHEEL_Z) / WHEEL_R; y = Math.cos(a) * WHEEL_R; z = WHEEL_Z + Math.sin(a) * WHEEL_R; }
            links.setMatrixAt(i, _spot.makeRotationX(back ? a + Math.PI : a).setPosition(0, back ? -y : y, back ? -z : z));
        }
        for (const k of [0, 1]) wheels.setMatrixAt(k, _spot.makeRotationX(d / WHEEL_R).setPosition(0, 0, k ? WHEEL_Z : -WHEEL_Z));
        links.instanceMatrix.needsUpdate = wheels.instanceMatrix.needsUpdate = true;
    };
    run(0);
    return { mesh, run };
}
const trackFrame = () => model('digger.track', () => {
    const out = [p(box(18, 26, 96), DARK)];
    for (let i = 0; i < 4; i++) out.push(p(cyl(9, 9, 20, 12), 0x8fa0ad, 0, 0, -33 + i * 22, { rz: Math.PI / 2 }));
    for (let i = 0; i < 9; i++) out.push(p(box(19, 3, 5), 0x494d54, 0, 14, -42 + i * 10.5));
    return out;
}, () => diggerLooks().track);
/** The engine on its back: the origin where it is bolted on, the engine behind it (−z). */
export const diggerEngine = () => model('digger.engine', () => {
    const out = [p(box(50, 30, 22), 0xb5262a, 0, 0, -11), p(cyl(5, 5, 22, 10), 0x8fa0ad, -14, 22, -10), p(cyl(5, 5, 22, 10), 0x8fa0ad, 0, 22, -10)];
    for (let i = 0; i < 5; i++) out.push(p(box(40, 3, 2), 0xffd9b0, 0, -9 + i * 5, -22.5));
    return out;
}, () => diggerLooks().engine);
/** The earth in its bucket: goes where the stick goes. */
export const diggerLoad = () => loose(model('digger.load', () => [p(box(36, 12, 22), 0x7d5a34, 0, -52, 8)], () => diggerLooks().load));
export const diggerBoom = () => model('digger.boom', () => [p(box(12, 14, 76), 0xf2b01e, 0, 0, 36), p(cyl(4, 4, 44, 8), 0xc9d2d8, 0, 12, 26, { rx: Math.PI / 2 - 0.1 })], () => diggerLooks().boom);
export const diggerStick = () => model('digger.stick', () => [p(box(10, 58, 11), YEL, 0, -24, 0), p(profile([[-16, 0], [16, 0], [12, -26], [-10, -26]], 40), 0x8fa0ad, 0, -48, 6, { ry: Math.PI / 2 }), ...[-14, 0, 14].map(x => p(box(5, 12, 4), 0xf1ead9, x, -72, 14))], () => diggerLooks().stick);

// --- The wasp queen (the wasp below, larger) ---
export const queenCrown = () => model('queen.crown', () => [p(cyl(5, 4.4, 2.4, 10), 0xffd23a, 0, 8.4, 16), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return p(new THREE.ConeGeometry(1.4, 5, 5), 0xffd23a, Math.cos(a) * 4.2, 11.6, 16 + Math.sin(a) * 4.2); }), p(ball(1.4, 6), 0xd8413a, 0, 9, 20.6)], crownLook);

// --- The robot vacuum: origin on the floor under its middle ---
export const VACUUM = Object.freeze({ r: 58, cells: 3 }); // its radius; how many batteries stand on it
const R = VACUUM.r, WHITE = 0xeef0f5, BLACK = 0x2b2d38;
export const vacuumBody = () => model('vacuum.body', () => {
    const out = [p(cyl(R, R, 18, 30), WHITE, 0, 17), p(cyl(R - 5, R, 6, 30), WHITE, 0, 29), p(cyl(R - 2, R - 8, 8, 30), BLACK, 0, 5), p(new THREE.CylinderGeometry(R + 3, R + 3, 14, 20, 1, false, -1.2, 2.4), BLACK, 0, 17), p(cyl(R - 9, R - 9, 1.6, 28), 0xd5d9e4, 0, 32.6)];
    for (const s of [-1, 1]) { // side brushes, and eyes that mean it
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; out.push(p(box(2, 1.6, 26), 0xffb648, s * 40 + Math.sin(a) * 13, 2.4, 40 + Math.cos(a) * 13, { ry: a })); }
        out.push(p(box(15, 6, 3), 0xff3d3d, s * 17, 20, 59, { rz: -s * 0.32, ry: s * 0.27 }), p(cyl(3, 3, 2, 10), BLACK, s * 9, 33.6, 40));
    }
    return out;
}, () => vacuumLooks().body);
export const vacuumRing = () => model('vacuum.ring', () => [p(new THREE.TorusGeometry(R - 8, 2.4, 6, 40), 0x1c1e28, 0, 33, 0, { rx: Math.PI / 2 })], () => vacuumLooks().ring);
export const vacuumTable = () => model('vacuum.table', () => [p(cyl(40, 42, 4, 24), BLACK, 0, 2), ...Array.from({ length: VACUUM.cells }, (_, i) => { const a = i / VACUUM.cells * Math.PI * 2; return p(cyl(14, 14, 4, 14), 0x8e96a3, Math.sin(a) * 27, 5, Math.cos(a) * 27); })], () => vacuumLooks().table);
export const vacuumCore = () => model('vacuum.core', () => [p(ball(13, 14), 0xff4a3d, 0, 8), p(cyl(15, 15, 3, 18), 0xffb648, 0, 5)], () => vacuumLooks().core);
export const vacuumLidar = () => model('vacuum.lidar', () => [p(cyl(15, 17, 12, 20), WHITE, 0, 12), p(cyl(12.5, 12.5, 3, 18), 0xff3d3d, 0, 19)], () => vacuumLooks().lidar);
export const vacuumCell = () => model('vacuum.cell', () => [p(cyl(11, 11, 34, 16), 0x35c26a, 0, 17), p(cyl(11.2, 11.2, 12, 16), 0x23252e, 0, 6), p(cyl(11, 11, 3, 16), 0xe8b45a, 0, 35), p(cyl(4.5, 4.5, 5, 10), 0xe8b45a, 0, 39), p(box(9, 2.6, 1), 0xffffff, 0, 24, 11), p(box(2.6, 9, 1), 0xffffff, 0, 24, 11)], () => vacuumLooks().cell);

// --- The toys: origin on the ground, or in the middle of what flies ---
const soldierParts = () => {
    const RED = 0xd8352f, NAVY = 0x263a63, SKIN = 0xf0c39a, GOLD = 0xf0b92e, out = [p(cyl(15, 17, 4, 16), 0x3f8d4b, 0, 2)];
    for (const s of [-1, 1]) out.push(p(box(6, 18, 7), NAVY, s * 4.2, 13), p(box(6.5, 5, 10), 0x1b1b1f, s * 4.2, 6, 1.5), p(box(4.5, 15, 5), RED, s * 11, 29, 1, { rz: s * 0.12 }), p(ball(2.6, 8), SKIN, s * 12, 20, 2), p(box(6, 2, 7), GOLD, s * 9, 37));
    out.push(p(cyl(7.5, 9, 18, 12), RED, 0, 30), p(box(3, 18, 1.5), 0xffffff, 0, 30, 8.4, { rz: 0.6 }), p(cyl(9.2, 9.2, 2.4, 12), GOLD, 0, 22), p(ball(6.4), SKIN, 0, 44), p(cyl(7, 6.6, 15, 14), 0x1b1b1f, 0, 55), p(cyl(6.8, 6.8, 2, 14), GOLD, 0, 48.6), p(ball(2, 6), RED, 0, 63, 3));
    return out;
};
/** Where his head and his arms turn, above the ground; the muzzle as his arms see it. */
export const SOLDIER = Object.freeze({ neck: 39, shoulder: 35, muzzle: [-5.6, 7.6, 44] });
/** A tin soldier: the body is what is hit; `head` and `arms` (with the rifle, along +z) tip about x. */
export function soldierModel() {
    const body = model('soldier', soldierParts, () => soldierLooks().body), head = loose(model('soldier.head', () => [p(ball(7), 0xf0c39a)], () => soldierLooks().head)), arms = loose(model('soldier.arms', () => [p(box(4, 4, 40), 0x5b4a42, -5, 5, 22)], () => soldierLooks().arms));
    head.position.y = SOLDIER.neck; arms.position.y = SOLDIER.shoulder; body.add(head, arms);
    return { body, head, arms };
}
const truckParts = i => {
    const C = [0xd8413a, 0x3b78c9, 0xf0b92e, 0x4ea45a, 0xe07a30][i % 5], out = [p(box(24, 6, 54), 0x3a3f45, 0, 11), p(box(23, 19, 17), C, 0, 23, 17), p(box(20, 9, 1.5), 0xbfe3f2, 0, 27, 26), p(box(23, 9, 9), C, 0, 17, 29), p(box(24, 14, 30), 0xd8c08a, 0, 21, -9), p(cyl(12, 12, 30, 14), 0xf1ead9, 0, 28, -9, { rx: Math.PI / 2 })];
    for (const s of [-1, 1]) { for (const z of [-17, 19]) out.push(p(cyl(8, 8, 6, 14), 0x1f2124, s * 12, 8, z, { rz: Math.PI / 2 }), p(cyl(3.6, 3.6, 7, 8), 0xf0b92e, s * 12, 8, z, { rz: Math.PI / 2 })); out.push(p(ball(2.4, 8), 0xfff2b8, s * 8, 17, 34)); }
    out.push(p(cyl(1.6, 1.6, 12, 6), 0xc9d2d8, 0, 24, -29, { rx: Math.PI / 2 }), p(box(20, 9, 2.5), 0xf0b92e, 0, 24, -36), p(cyl(3, 4, 7, 8), 0x3a3f45, 0, 44, -6), p(cyl(1.8, 1.8, 18, 8), 0x3a3f45, 0, 47, 3, { rx: Math.PI / 2 - 0.3 }));
    return out;
};
/** Truck i of a convoy; `plated`: behind steel. Its pea-shooter turns, its axles roll: { body, gun, axles }. */
export function truckModel(i, plated = false) {
    const body = truckBody(i, plated), gun = loose(model('truck.gun', () => [p(box(4, 4, 20), 0x3a3f45, 0, 0, 10)], truckGunLook)), axles = [-17, 19].map(z => { const a = loose(model('truck.axle', () => [p(box(30, 14, 14), 0x1f2124)], truckAxleLook)); a.position.set(0, 8, z); return a; });
    gun.position.set(0, TRUCK.gun, -6); body.add(gun, ...axles);
    return { body, gun, axles };
}
export const TRUCK = Object.freeze({ gun: 47, muzzle: [0, 0, 24], wheel: 8 });
const truckBody = (i, plated = false) => model(plated ? 'truckPlated' : `truck${i % 5}`, () => (plated ? [...truckParts(0).map(q => ({ ...q, color: q.color === 0xd8c08a || q.color === 0xf1ead9 || q.color === 0xd8413a ? 0x7d8894 : q.color })),
    ...[-1, 1].flatMap(s => [p(box(3, 26, 56), 0x9aa7b3, s * 14.5, 23, -1), ...[-20, -4, 12].map(z => p(ball(1.8, 6), 0x4a525a, s * 16.4, 31, z))]), p(box(27, 20, 3), 0x9aa7b3, 0, 20, 35)] : truckParts(i)), () => truckLook(i, plated));
/** Her waist, where the tail with the sting turns; the sting's tip as the tail sees it. */
const WASP = Object.freeze({ waist: [0, -1, -2], tip: [0, -6.4, -36] });
/**
 * A wasp in its colours: { root, body, flap(t), pose(curl, pitch, lunge), tip(out) }. flap beats her wings; pose swings her tail (`curl`
 * radians, below 0 under her and forward), tips her about x and moves her along her front; tip says where the end of the sting is.
 * `body` is all of her: what she wears goes there.
 */
export function wasp({ body = 0xf2b61d, stripe = 0x241c14 } = {}) {
    const root = new THREE.Group(), all = new THREE.Group();
    let looks = null; const drawn = part => (looks ??= waspLook(body, stripe))[part];
    root.add(all);
    all.add(model(`wasp${body}`, () => {
        const out = [p(ball(8), body, 0, 0, 6, { sz: 1.15 }), p(ball(6.4), stripe, 0, 1, 17), p(cyl(1.4, 0.2, 9, 6), stripe, 0, -5, -31, { rx: -Math.PI / 2 - 0.25 })];
        [[8.4, -4], [9, -10], [8.2, -16], [6.4, -21], [4, -26]].forEach(([r, z], i) => out.push(p(cyl(r, r * 0.94, 6.4, 12), i % 2 ? stripe : body, 0, -i * 0.8, z, { rx: Math.PI / 2 })));
        for (const s of [-1, 1]) { out.push(p(ball(2.9, 8), 0xb3261e, s * 4.4, 2.6, 20), p(cyl(0.5, 0.5, 11, 4), stripe, s * 3, 8, 23, { rx: 0.7, rz: -s * 0.4 })); for (const z of [2, 7, 11]) out.push(p(cyl(0.6, 0.6, 13, 4), stripe, s * 8, -9, z, { rz: s * 0.6 })); }
        return out;
    }, () => drawn('fore')));
    const tail = loose(model(`wasp.tail${body}`, () => [p(ball(9), body, 0, 0, -14)], () => drawn('tail')));
    tail.position.set(...WASP.waist); all.add(tail);
    const wings = [-1, 1].map(s => {
        const w = new THREE.Mesh(models.get('wing') ?? models.set('wing', markShared(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(14, 1, 6).translate(14, 0, 0))).get('wing'),
            new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 0.2, depthWrite: false }));
        w.position.set(s * 3, 8, 6); w.scale.x = s; w.userData.noHit = true;
        all.add(w); return w;
    });
    return { root, body: all, pose(curl, pitch, lunge) { tail.rotation.x = curl; all.rotation.x = pitch; all.position.z = lunge; }, tip(out) { tail.updateWorldMatrix(true, false); return out.set(...WASP.tip).applyMatrix4(tail.matrixWorld); }, flap: t => wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.25 + 0.75 * Math.sin(t * 1.9)); }) };
}
/** One wasp of a swarm, a mesh to make many instances of: few triangles, no wings. */
export const swarmWasp = () => model('wasp.swarm', () => [p(ball(8), 0xf2b61d)], () => swarmLook(0xf2b61d, 0x241c14));
const SPRITE = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#'], LEGS = [['#.#.....#.#', '...##.##...'], ['..#.....#..', '.##.....##.']];
/** A sprite as blocks, one for each run of pixels in a row. */
function voxels(rows, color, cell = 4.4, top = 4) {
    const out = [];
    rows.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) out.push(p(box(m[0].length * cell, cell, 10), color, (m.index + m[0].length / 2 - row.length / 2) * cell, (top - j - 0.5) * cell)); });
    return out;
}
/** A pixel invader's body, and its legs in the two beats of its step. */
export const invaderModel = color => ({ body: model(`invader${color}`, () => voxels(SPRITE, color), () => invaderLook(SPRITE, color, 4.4, 4, true)), legs: LEGS.map((rows, k) => model(`invaderLegs${k}${color}`, () => voxels(rows, color, 4.4, -2), () => invaderLook(rows, color, 4.4, -2))) });
/** A balloon on its string, the origin in its middle. */
export const balloonModel = color => model(`balloon${color}`, () => [p(ball(15, 18), color, 0, 0, 0, { sy: 1.18 }), p(new THREE.ConeGeometry(3.4, 5, 8), color, 0, -19), p(cyl(0.5, 0.5, 46, 4), 0xf5efe0, 0, -43), p(ball(3.4, 8), 0xffffff, 6, 8, 10.5, { sy: 1.5, sz: 0.5 })], () => balloonLook(color));

// --- To pick up, and to fly through ---
/** A game cartridge standing up, its label to the front. */
export const CARTRIDGE_COLORS = Object.freeze([0xff3d9a, 0x2fe0ff, 0xffd23a]);
export const cartridgeModel = i => model(`cartridge${i % 3}`, () => { const c = CARTRIDGE_COLORS[i % 3]; return [p(box(30, 32, 6), 0x565a6c), p(box(24, 5, 6.6), 0x3a3d4b, 0, 13), p(box(22, 17, 1), c, 0, 1, 3.2), p(box(12, 3, 1.4), 0xffffff, 0, 5, 3.4), p(box(6, 6, 1.4), 0x1c1d26, 0, -2, 3.4), p(box(20, 4, 4), 0xe8b45a, 0, -17), ...[-10, -5, 0, 5, 10].map(x => p(box(1.6, 5, 4.6), 0x8a6a2a, x, -17))]; }, () => cartridgeLook(i));
/** A hoop of radius 1 to fly through along z, striped; stages.js scales it. */
export const hoopModel = () => model('hoop', () => Array.from({ length: 16 }, (_, i) => p(new THREE.TorusGeometry(1, 0.085, 8, 4, TAU / 16), i % 2 ? 0xffffff : 0xff5a4a, 0, 0, 0, { rz: i * TAU / 16 })), hoopLook);
/** A jam jar with a cloth cap, the origin at its lid. */
export const jamModel = () => model('jam', () => [p(cyl(8, 7.4, 15, 14), 0xb3203a, 0, -10), p(cyl(8.6, 8.6, 3, 14), 0xf5efe0, 0, -1), p(cyl(8.2, 8.2, 7, 14), 0xfff3dc, 0, -11), p(ball(2.6, 8), 0xb3203a, 0, -11, 7.4, { sz: 0.5 })], jamLook);

// --- To switch on: origin on the ground (tap, dock) or in its middle (the switch) ---
/** The garden tap on its post, the spout to +z; the wheel by itself turns about y at TAP.wheel. */
export const TAP = Object.freeze({ wheel: [0, 172, 6], spout: [0, 134, 42] });
export const tapPost = () => model('tap.post', () => [p(box(26, 178, 22), 0x8d5d36, 0, 89, -14), p(box(34, 8, 30), 0x6d4a2e, 0, 180, -14), p(cyl(7, 7, 30, 12), 0xc9a040, 0, 146, 10, { rx: Math.PI / 2 }), p(cyl(10, 10, 14, 12), 0xc9a040, 0, 148, 6), p(cyl(4, 4, 18, 10), 0xe0bd62, 0, 162, 6), p(cyl(7, 6, 20, 12), 0xc9a040, 0, 144, 30, { rx: 0.9 }), p(cyl(7.5, 7.5, 6, 12), 0xe0bd62, 0, 136, 40, { rx: 0.5 })], () => tapLooks().post);
export const tapWheel = () => model('tap.wheel', () => [p(new THREE.TorusGeometry(17, 3.4, 8, 20), 0xd8413a, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(4.5, 4.5, 6, 10), 0xe0bd62), ...[0, 1, 2].map(i => p(box(32, 3, 4), 0xd8413a, 0, 0, 0, { ry: i * Math.PI / 3 }))], () => tapLooks().wheel);
/** The hose's nozzle, its origin where the plane holds it: the hose comes in from −z, the water leaves downwards. */
export const hoseNozzle = () => model('tap.nozzle', () => [p(cyl(2.6, 2.6, 7, 10), 0xf2b82c, 0, 0, -3, { rx: Math.PI / 2 }), p(cyl(2.4, 3.4, 7, 10), 0xe2473d, 0, -3, 1)], () => tapLooks().nozzle);
/** What is left of the hose on its hook at the post: stands as the post does. */
export const hoseReel = () => model('tap.reel', () => [p(new THREE.TorusGeometry(20, 6, 8, 20), 0x2f9a4a, 0, 78, 4)], () => tapLooks().reel);
/** The heap of sand the digger digs itself in behind: a ring of humps, 100 across, open at the top. */
export const sandHeap = () => model('digger.heap', () => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, k = i * 0.618 % 1; return p(new THREE.IcosahedronGeometry(1, 2), [0xe0c593, 0xd6b985, 0xcdb07a][i % 3], Math.sin(a) * 82, 6, Math.cos(a) * 82, { sx: 46, sz: 40, sy: 56 + 30 * k, ry: a }); }), heapLook);
/** The vacuum's charging dock, its back to −z. */
export const dockModel = () => model('dock', () => [p(box(86, 5, 60), 0x2b2d38, 0, 2.5, 20), p(box(86, 78, 14), 0xeef0f5, 0, 39, -10), p(box(70, 10, 3), 0x2b2d38, 0, 22, -2), ...[-1, 1].map(s => p(box(8, 5, 6), 0xe8b45a, s * 18, 22, 1))], dockLook);
/** A rocker switch on its plate, facing +z; the rocker by itself tips about x. */
export const switchPlate = () => model('switch.plate', () => [p(box(46, 62, 6), 0xf4f1ea, 0, 0, -4), p(box(30, 44, 3), 0x2b2d38, 0, 0, 0)], () => switchLooks().plate);
export const switchRocker = () => model('switch.rocker', () => [p(box(26, 20, 7), 0xd8413a, 0, 10, 2), p(box(26, 20, 7), 0xb5262a, 0, -10, 2), p(box(3, 9, 1), 0xffffff, 0, 10, 6)], () => switchLooks().rocker);

// --- The hidden toys: a paper boat, a spinning top, a rubber duck ---
export function lostToy(i) {
    const mesh = model(`lost${i}`, () => [
        () => [p(ball(8), 0xffd23a, 0, 0, 0, { sz: 1.25, sy: 0.85 }), p(ball(5.4), 0xffd23a, 0, 8, 6), p(cyl(0.6, 2.4, 5, 8), 0xf0702e, 0, 7.5, 12.6, { rx: Math.PI / 2 }), p(ball(1, 6), 0x1b1b1f, 2.6, 9.6, 10.6), p(ball(1, 6), 0x1b1b1f, -2.6, 9.6, 10.6), p(ball(3, 8), 0xffc21a, 0, 3, -10, { rx: 0.6, sz: 1.4 })],
        () => [p(cyl(12, 2, 9, 18), 0xd8413a), p(cyl(12.3, 12.3, 3, 18), 0xf0b92e, 0, 5), p(cyl(6, 12, 4, 18), 0x3b78c9, 0, 8), p(cyl(1.2, 1.2, 11, 8), 0xf1ead9, 0, 14), p(ball(2.4, 8), 0xd8413a, 0, 20), p(cyl(2, 0.3, 5, 8), 0xc9d2d8, 0, -7)],
        () => [p(profile([[-15, 4], [15, 4], [9, -6], [-9, -6]], 11), 0xf7f5ee), p(profile([[-8, 0], [8, 0], [0, 14]], 2), 0xeef4f8, 0, 4), p(profile([[0, 0], [8, 3], [0, 6]], 1), 0xd8413a, 0, 17)],
    ][i % 3](), () => lostLook(i));
    mesh.scale.setScalar(1.15);
    mesh.material.emissive.set(0x554422);
    return mesh;
}
