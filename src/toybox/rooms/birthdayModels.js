/**
 * What moves on the birthday table. Models only, origins on the table with +z ahead unless said otherwise; player/vehicles/squad.js,
 * birthdayPlay.js and birthdayMarshal.js say what they do.
 *
 *   catapult()    { root, frame, arm, wheels, sugar }: four buttons for wheels; `frame` turns with the aim; `arm` is a teaspoon, its hinge the origin:
 *                 rotation.x 0 is wound down, −THROW thrown; sugar: the lump in the bowl. BOWL is where that is, in the arm's frame
 *   trooper(i), corporal()     { root, body, head, arms, legs, shield }: 38 tall, thimbles for helmets, a button for a shield (on the back, or over the head)
 *   lump()        a lump of sugar, thrown · blob()  a dollop of cream · fruit(i)  marzipan fruit · spark()  what a candle spits
 *   flag()        a paper flag on a toothpick: where the squad has been sent
 *   bear(i)       { root, body, arms, legs, color }: a jelly bear, 34 tall
 *   biscuits(), glass(), bar(), gate(), bolt()     what is to be thrown down, lifted, pushed over and pulled out
 *   tower()       { root, top, nozzle, ruin }: biscuits, a piping bag that turns (`top`), whose tip is at NOZZLE
 *   cake()        { root (it turns), layers, candles: [{ root, flame }], stump }: birthdayMap.js LAYERS, CANDLES
 *   dome()        { root, glass }: the origin in the middle of its rim
 *   marshal()     { root, body, head, lids, arms, legs, lance, wraps, moustache }: Marshal Marzipan, 70 tall
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';
import { BAR, BISCUITS, CAKE, CANDLES, GATE, GLASS, LAYERS, TOWER } from './birthdayMap.js';

const TAU = Math.PI * 2, flat = { rx: Math.PI / 2 }, STEEL = 0xc4ccd4, SILVER = 0xe2e7ec, GOLD = 0xe8b440, RED = 0xd23f3a, BLUE = 0x3a6fc0, WOOD = 0xd2a468, DARK = 0x3a2a22, WHITE = 0xfbf7ee, CREAM = 0xfff4e2, PINK = 0xf59ab4, BISCUIT = 0xe0a85a, TOAST = 0xc0823c, CHOCO = 0x5a3220, SKIN = 0xf4c8a4, COAL = 0x1c1a1e, MARZIPAN = 0xf3dcae;
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`party.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }, group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, t, n = 28) => new THREE.TorusGeometry(r, t, 8, n), rod = (a, b, r, color) => p(tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, 2, 8), color);
const eye = (x, y, z, r) => [p(ball(r, 12), 0xffffff, x, y, z, { sz: 0.5 }), p(ball(r * 0.52, 10), COAL, x, y, z + r * 0.42, { sz: 0.4 })];

// --- The catapult ---------------------------------------------------------------------------------------------------------------------
export const THROW = 1.9, BOWL = Object.freeze([0, 5, -44]), HINGE = Object.freeze({ y: 25, z: 6 });
const button = (r, w, color, rim) => [p(cyl(r, r, w, 28), color, 0, 0, 0, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(ring(r - 1.4, 1.5), rim, s * w * 0.42, 0, 0, { ry: Math.PI / 2 })), ...[-1, 1].flatMap(a => [-1, 1].map(b => p(cyl(1.7, 1.7, w * 1.1, 10), COAL, 0, a * 3, b * 3, { rz: Math.PI / 2 }))), ...[-1, 1].map(s => p(tube([[s * w * 0.6, -3, -3], [s * w * 0.75, 0, 0], [s * w * 0.6, 3, 3]], 0.7, 6, 5), WHITE))];
export function catapult() {
    const root = new THREE.Group();
    root.add(smooth('cat.base', () => [...[-1, 1].flatMap(s => [p(cushion(6, 5, 62, 2), WOOD, s * 11, 13, 0), p(cushion(6.4, 5.4, 5, 1.8), RED, s * 11, 13, 29)]), ...[-19, 19].map(z => p(cyl(1.7, 1.7, 38, 10), STEEL, 0, 11, z, { rz: Math.PI / 2 })), p(cyl(13, 13, 2.4, 30), 0xb98a52, 0, 17, 0), ...[-1, 1].map(s => rod([s * 9, 14, -28], [s * 7, 24, -42], 1.4, WOOD)), rod([-9, 24, -42], [9, 24, -42], 1.8, RED)]));
    const wheels = [[-17, 19], [17, 19], [-17, -19], [17, -19]].map(([x, z], i) => Object.assign(hung(root, smooth(`cat.wheel${i % 2}`, () => button(11, 4, i % 2 ? 0x4aa0a0 : 0xe8893a, i % 2 ? 0x2f7a7a : 0xb8622a), { roughness: 0.35 }), x, 11, z), { r: 11 })), frame = group(root, 0, 18, 0);
    // Two lolly sticks and a cotton reel, and the clothes peg whose spring does the work
    frame.add(smooth('cat.frame', () => [...[-1, 1].flatMap(s => [p(cushion(3, 32, 7, 1.4), WOOD, s * 11, 12, HINGE.z - 6, { rx: 0.42 }), p(cushion(3, 32, 7, 1.4), WOOD, s * 11, 12, HINGE.z + 6, { rx: -0.42 }), p(ball(2.6, 12), GOLD, s * 13.4, HINGE.y, HINGE.z)]), rod([-12, HINGE.y, HINGE.z], [12, HINGE.y, HINGE.z], 1.5, STEEL), rod([-11, 25.5, HINGE.z + 12.4], [11, 25.5, HINGE.z + 12.4], 2.1, RED), p(cushion(26, 4, 30, 1.6), 0xb98a52, 0, 1, 2), ...Array.from({ length: 5 }, (_, k) => p(ring(5.4, 0.9), STEEL, -4 + k * 2, 8, 8, { ry: Math.PI / 2 })), p(cushion(5, 4, 26, 1.2), WOOD, 0, 8, 2, { rx: -0.14 })]));
    const arm = group(frame, 0, HINGE.y, HINGE.z);
    arm.add(smooth('cat.reel', () => [p(cyl(4.4, 4.4, 12, 22), 0x3a9a8a, 0, 0, 0, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(7, 7, 2.4, 26), WOOD, s * 7, 0, 0, { rz: Math.PI / 2 })), ...Array.from({ length: 6 }, (_, k) => p(ring(4.7, 0.5), 0x58b8a6, -4.5 + k * 1.8, 0, 0, { ry: Math.PI / 2 }))]), smooth('cat.spoon', () => [p(tube([[0, 2, 16], [0, 2.6, 0], [0, 2, -18], [0, 0.4, -32]], 1.9, 16, 10), SILVER), p(cushion(6, 2, 12, 1), SILVER, 0, 2, 16), p(cushion(3, 2.4, 6, 1), GOLD, 0, 2.4, 17), p(lathe([[0, -3.4], [5, -2.7], [8.4, -0.4], [9.8, 2.8], [9, 3], [7.6, 0.4], [4.6, -1.6], [0, -2.2]]), SILVER, 0, 1, -43, { sz: 1.35 })], { metalness: 0.55, roughness: 0.22 }));
    const sugar = hung(arm, lump(), ...BOWL); return { root, frame, arm, wheels, sugar };
}
export const lump = () => smooth('lump', () => [p(cushion(11, 9, 11, 1.6), 0xffffff), ...Array.from({ length: 16 }, (_, k) => p(cushion(1.2, 1.2, 1.2, 0.2), 0xe6eef6, Math.sin(k * 2.4) * 5, (k % 4 - 1.5) * 2.4, Math.cos(k * 2.4) * 5.4, { ry: k }))], { roughness: 0.35 });
export const flag = () => { const g = new THREE.Group(), cloth = smooth('flag', () => [p(cushion(24, 15, 0.8, 0.4), RED, 13, 44, 0), p(cushion(24, 5, 1, 0.4), WHITE, 13, 44, 0)], { emissive: 0x401008 }); g.add(smooth('flag.pole', () => [p(cyl(0.9, 0.9, 54, 8), WOOD, 0, 27, 0), p(ball(2.4, 12), GOLD, 0, 55, 0)]), cloth); g.cloth = cloth; return g; };

// --- The squad ----------------------------------------------------------------------------------------------------------------------------
const thimble = color => [p(lathe([[0, 9.6], [3.2, 9.2], [5.4, 7], [6.6, 0.6], [7.6, 0], [7.4, -0.8], [6, -0.6]]), color), ...Array.from({ length: 22 }, (_, k) => { const a = k * 2.4, y = 2 + (k % 4) * 1.7, r = 6.5 - y * 0.16; return p(ball(0.62, 6), 0x9aa4ae, Math.sin(a) * r, y, Math.cos(a) * r); })];
function tin(key, coat, helmet) {
    const root = new THREE.Group(), body = group(root, 0, 12, 0), shine = { metalness: 0.3, roughness: 0.32 };
    body.add(smooth(`${key}.body`, () => [p(cushion(13, 13, 9, 3.4), coat, 0, 6, 0), p(cushion(13.4, 2.6, 9.4, 1), WHITE, 0, 1, 0), p(cushion(3, 3, 1, 0.6), GOLD, 0, 1, 4.6), ...[-1, 1].flatMap(s => [rod([s * 5, 11.4, 3.6], [-s * 3.6, 2, 4.6], 0.9, WHITE), p(ball(2.6, 10), GOLD, s * 6.6, 11.4, 0, { sy: 0.6 })]), ...[4, 7, 10].map(y => p(ball(0.8, 8), GOLD, 0, y, 4.8))], shine));
    const head = group(body, 0, 13.4, 0); head.add(smooth('tin.head', () => [p(ball(5.4, 18), SKIN, 0, 4, 0), ...eye(-2, 4.4, 4.4, 1.5), ...eye(2, 4.4, 4.4, 1.5), p(ball(1.1, 8), 0xe89a7a, 0, 3, 5.4), ...[-1, 1].map(s => p(ball(1.3, 8), 0xf09a8a, s * 3.4, 2.4, 4, { sz: 0.4 })), rod([-2, 1, 4.8], [2, 1, 4.8], 0.5, 0x8a3a30)]));
    const hat = hung(head, smooth(`${key}.hat`, () => thimble(helmet), { metalness: 0.45, roughness: 0.3 }), 0, 5.6, 0); hat.rotation.x = -0.12;
    const arms = [-1, 1].map(s => { const g = group(body, s * 7.4, 10.4, 0); g.add(smooth(`${key}.arm`, () => [p(cyl(2.1, 1.8, 8, 10), coat, 0, -3.4, 0), p(ball(2.1, 10), WHITE, 0, -8.4, 0)], shine)); return g; });
    const legs = [-1, 1].map(s => { const g = group(root, s * 3.4, 12, 0); g.add(smooth(`${key}.leg`, () => [p(cyl(2.4, 2.1, 9, 10), WHITE, 0, -4, 0), p(cushion(4.8, 4.4, 7.4, 1.6), COAL, 0, -9.8, 1)], shine)); return g; });
    return { root, body, head, arms, legs, hat };
}
const COATS = [BLUE, RED, 0x3f9a5c, 0xe09030], BUTTONS = [0xe8b440, 0x4aa0a0, 0xd8608a, 0x7a5ac0];
export function trooper(i) {
    const m = tin(`tin${i % 4}`, COATS[i % 4], SILVER), shield = group(m.body, 0, 6, -6.4);
    shield.add(smooth(`shield${i % 4}`, () => button(8.6, 2.2, BUTTONS[i % 4], 0xfaf0dc), { roughness: 0.3 })); shield.children[0].rotation.y = Math.PI / 2; return { ...m, shield };
}
export function corporal() { // Corporal Button: a golden thimble with a feather, and a pea whistle
    const m = tin('corporal', 0x2f4f9a, GOLD); m.hat.add(smooth('feather', () => [p(tube([[-4, 6, 0], [-6, 14, -2], [-3, 21, -6]], 1.7, 12, 8), RED), p(tube([[-5, 10, -1], [-5, 17, -5], [-1, 22, -9]], 1.2, 10, 7), 0xf07a5a)])); m.head.add(smooth('moustache', () => [...[-1, 1].map(s => p(tube([[0, 2, 5.6], [s * 3, 1.6, 5.4], [s * 5, 3, 4]], 0.8, 8, 7), 0x6a3a20))])); m.arms[1].add(smooth('whistle', () => [p(cyl(2, 2, 3, 14), GOLD, 0, -11, 1, { rz: Math.PI / 2 }), p(cushion(2, 1.6, 5, 0.6), GOLD, 0, -10, 4)]));
    m.root.scale.setScalar(1.12); return { ...m, shield: null };
}

// --- The jelly bears --------------------------------------------------------------------------------------------------------------------------
const JELLY = [0xe8283a, 0x38b048, 0xf6a818, 0xf4e04a, 0xf6f0d8];
export function bear(i) {
    const c = JELLY[i % 5], look = { transparent: true, opacity: 0.84, roughness: 0.12, metalness: 0, emissive: new THREE.Color(c).multiplyScalar(0.28).getHex(), side: THREE.FrontSide }, root = new THREE.Group(), body = group(root);
    body.add(smooth(`bear${i % 5}`, () => [p(ball(9.6, 20), c, 0, 14, 0, { sy: 1.16, sz: 0.86 }), p(ball(5.6, 16), c, 0, 13, 5.4, { sz: 0.6 }), p(ball(7.6, 20), c, 0, 27, 1), p(ball(3.6, 14), c, 0, 25, 7.4), ...[-1, 1].map(s => p(ball(2.9, 12), c, s * 5.6, 33.4, 0))], look), smooth('bear.face', () => [...eye(-2.9, 28.6, 7, 1.9), ...eye(2.9, 28.6, 7, 1.9), p(ball(1.3, 10), COAL, 0, 26, 10.6), ...[-1, 1].map(s => rod([s * 4.6, 32, 7], [s * 1.4, 30.8, 8.2], 0.6, COAL))]));
    const limb = (x, y, z, r) => { const g = group(body, x, y, z); g.add(smooth(`bear.limb${i % 5}`, () => [p(ball(4, 14), c, 0, -1, 3, { sz: 1.5 })], look)); g.scale.setScalar(r); return g; };
    return { root, body, arms: [-1, 1].map(s => limb(s * 8.4, 19, 2, 0.9)), legs: [-1, 1].map(s => limb(s * 5.6, 4.6, 2, 1.1)), color: new THREE.Color(c).toArray() };
}

// --- What stands in the way -----------------------------------------------------------------------------------------------------------------------
const petit = (r, h, k, c = BISCUIT) => [p(cushion(r * 1.72, h, r * 1.72, 2.2), k % 2 ? c : TOAST, 0, 0, 0), ...Array.from({ length: 16 }, (_, i) => { const s = Math.floor(i / 4), o = ((i % 4) - 1.5) * r * 0.42, q = r * 0.88; return p(ball(2.7, 8), k % 2 ? c : TOAST, s === 0 ? o : s === 1 ? o : s === 2 ? q : -q, 0, s === 0 ? q : s === 1 ? -q : o, { sy: h / 5.6 }); }), ...Array.from({ length: 9 }, (_, i) => p(cyl(0.9, 0.9, h * 1.04, 7), 0x9a6428, (i % 3 - 1) * r * 0.46, 0, (Math.floor(i / 3) - 1) * r * 0.46))];
export const biscuits = () => { const root = new THREE.Group(), n = 7, h = BISCUITS.h / n; return { root, layers: Array.from({ length: n }, (_, k) => { const m = hung(root, smooth(`petit${k % 2}`, () => petit(BISCUITS.r, h - 0.8, k % 2), { roughness: 0.85 }), Math.sin(k * 2.1) * 3, (k + 0.5) * h, Math.cos(k * 1.7) * 3); m.rotation.y = Math.sin(k * 3) * 0.18; return m; }) }; };
export function glass() { // a tumbler, upside down
    const { r, h } = GLASS, root = new THREE.Group(), clear = { transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, emissive: 0x28404a, depthWrite: false }, m = smooth('glass', () => [p(lathe([[r, 0], [r + 1.4, 1.4], [r, 3], [r - 7, h - 4], [r - 10, h], [0, h]], 40), 0xcfeaf4), p(lathe([[r - 2, 2], [r - 9, h - 10], [0, h - 10]], 40), 0xcfeaf4), ...Array.from({ length: 12 }, (_, k) => rod([Math.sin(k * TAU / 12) * (r - 0.6), 12, Math.cos(k * TAU / 12) * (r - 0.6)], [Math.sin(k * TAU / 12) * (r - 6), h - 14, Math.cos(k * TAU / 12) * (r - 6)], 1, 0xffffff))], clear), rim = smooth('glass.rim', () => [p(ring(r, 1.5, 44), 0xe8f8ff, 0, 1.4, 0, flat), p(ring(r - 9, 1.2, 40), 0xe8f8ff, 0, h - 1, 0, flat)], { transparent: true, opacity: 0.8, emissive: 0x4a6a78 });
    m.castShadow = false; m.renderOrder = 3; root.add(m, rim); return root;
}
export function bar() { // a bar of chocolate in its paper, standing on its short side; its lower edge on the north side is the origin
    const { half: w, h, thick: d } = BAR, root = new THREE.Group();
    root.add(smooth('bar', () => [p(cushion(w * 2, h, d - 5, 2), CHOCO, 0, h / 2, -d / 2), ...Array.from({ length: 24 }, (_, k) => p(cushion(w / 2 - 4, h / 6 - 3.4, 5.4, 2), 0x6e4028, ((k % 4) - 1.5) * w / 2, (Math.floor(k / 4) + 0.5) * h / 6, -d - 0.4 + 2.4)), ...Array.from({ length: 24 }, (_, k) => p(cushion(w / 2 - 4, h / 6 - 3.4, 5.4, 2), 0x6e4028, ((k % 4) - 1.5) * w / 2, (Math.floor(k / 4) + 0.5) * h / 6, -2.4)), p(cushion(w * 2 + 3, h * 0.3, d + 1, 2), RED, 0, h * 0.15, -d / 2), p(cushion(w * 2 + 4, 3, d + 2, 1), GOLD, 0, h * 0.31, -d / 2), p(cushion(w * 2 + 3.4, 4, d + 1.4, 1), SILVER, 0, h * 0.335, -d / 2)], { roughness: 0.34 })); return root;
}
export function gate() { // gingerbread, hinged at its foot: its origin
    const { half: w, h } = GATE, icing = (pts, r = 1.5) => p(tube(pts, r, pts.length * 5, 7), WHITE), wave = (y, z) => icing(Array.from({ length: 13 }, (_, k) => [(k / 12 - 0.5) * (w * 2 - 14), y + (k % 2 ? 2.4 : -2.4), z])), root = new THREE.Group();
    root.add(smooth('gate', () => [p(cushion(w * 2 - 2, h, 14, 4), 0xb06a30, 0, h / 2, 0), ...[-1, 1].flatMap(s => [wave(8, s * 7.4), wave(h - 8, s * 7.4), icing([[-w + 8, 14, s * 7.4], [-w + 8, h - 14, s * 7.4]]), icing([[w - 8, 14, s * 7.4], [w - 8, h - 14, s * 7.4]]), ...[-1, 1].map(q => p(ball(5.4, 14), q > 0 ? 0x3fa85c : RED, q * 22, h * 0.7, s * 7.6, { sz: 0.6 })), icing([[0, 18, s * 7.8], [-15, 34, s * 7.8], [-13, 46, s * 7.8], [0, 40, s * 7.8], [13, 46, s * 7.8], [15, 34, s * 7.8], [0, 18, s * 7.8]], 1.8)])], { roughness: 0.8 })); return root;
}
export function bolt() { // a stick of rock across the gate
    const long = GATE.half * 2 + 46, parts = [p(cyl(6, 6, long, 20), WHITE, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 9 }, (_, k) => { const x = (k / 8 - 0.5) * (long - 16); return p(tube(Array.from({ length: 9 }, (_, j) => [x + (j - 4) * 1.5, Math.cos(j * TAU / 8) * 6, Math.sin(j * TAU / 8) * 6]), 1.7, 20, 6), RED); }), p(tube([[long / 2 - 2, 0, 0], [long / 2 + 12, 0, 0], [long / 2 + 18, 8, 0], [long / 2 + 12, 17, 0]], 6, 16, 14), RED)];
    const root = new THREE.Group(); root.add(smooth('bolt', () => parts, { roughness: 0.25 })); return root;
}
export function tower(i) {
    const root = new THREE.Group(), n = 8, h = TOWER.h / n, whole = group(root), ruin = group(root), top = group(whole, 0, TOWER.h, 0);
    for (let k = 0; k < n; k++) { const m = hung(whole, smooth(`rusk${k % 2}`, () => petit(TOWER.r * 0.98, h - 1, k % 2, 0xeabf74), { roughness: 0.85 }), 0, (k + 0.5) * h, 0); m.rotation.y = k * 0.16; }
    whole.add(smooth('tower.trim', () => Array.from({ length: 10 }, (_, k) => p(ball(6, 12), k % 2 ? WHITE : PINK, Math.sin(k * TAU / 10) * 32, TOWER.h + 2, Math.cos(k * TAU / 10) * 32, { sy: 0.8 }))));
    top.add(smooth('bag', () => [p(lathe([[0, 34], [5, 33], [4, 28], [11, 22], [14, 12], [11, 2], [6, -8]]), i ? 0x9ad0e8 : PINK, 0, 22, -6, { rx: 1.2 }), p(ring(4.4, 1.6), GOLD, 0, 33, -34, { rx: 0.3 }), p(cushion(20, 12, 20, 4), CREAM, 0, 6, 0), ...[-1, 1].map(s => p(cushion(3, 22, 8, 1.4), WOOD, s * 13, 14, 0))], { roughness: 0.6 }));
    const nozzle = group(top, 0, 20, 4); nozzle.add(smooth('nozzle', () => [p(new THREE.ConeGeometry(7, 20, 18, 1, true), STEEL, 0, 0, 8, { rx: Math.PI / 2 }), ...Array.from({ length: 6 }, (_, k) => p(cushion(1.6, 1.6, 9, 0.5), SILVER, Math.sin(k * TAU / 6) * 3, Math.cos(k * TAU / 6) * 3, 14))], { metalness: 0.5, roughness: 0.25 })); const drop = hung(nozzle, blob(), 0, 0, 19); drop.scale.setScalar(0.01);
    ruin.add(smooth('ruin', () => Array.from({ length: 13 }, (_, k) => { const a = k * 2.4, d = 6 + k * 2.6; return p(cushion(26 - k % 3 * 6, 9, 22 - k % 4 * 3, 2), k % 2 ? 0xeabf74 : TOAST, Math.sin(a) * d, 5 + (13 - k) * 1.7, Math.cos(a) * d, { ry: a, rx: 0.3 * Math.sin(k * 3), rz: 0.3 * Math.cos(k * 5) }); }), { roughness: 0.9 })); ruin.visible = false;
    return { root, whole, top, nozzle, drop, ruin };
}
export const NOZZLE = Object.freeze({ y: TOWER.h + 20, out: 24 });
export const blob = () => smooth('blob', () => [p(ball(8, 16), WHITE, 0, 0, 0, { sy: 0.8 }), p(ball(6, 14), CREAM, 0, 5, 0, { sy: 0.8 }), p(ball(3.4, 12), WHITE, 0, 10, 0)], { roughness: 0.4, emissive: 0x201c18 });
export const spark = () => smooth('spark', () => [p(ball(6, 14), 0xffc040), p(ball(4, 12), 0xfff0a0, 0, 2, 2), ...Array.from({ length: 6 }, (_, k) => p(new THREE.ConeGeometry(2, 9, 8), 0xff8a20, Math.sin(k * 1.05) * 6, Math.cos(k * 1.05) * 6, 0, { rz: -k * 1.05 }))], { emissive: 0xc05a10, roughness: 0.3 });
export const fruit = i => smooth(`fruit${i % 3}`, () => [[p(ball(9, 18), 0xe8402e), p(ball(3, 10), 0x4a9a3a, 0, 8, 0, { sy: 0.5 })], [p(ball(9, 18), 0xf59a2a), p(ball(2, 10), 0x3f8a36, 0, 9, 0)], [p(ball(8, 18), 0x7ab83a, 0, -1, 0), p(ball(5.4, 16), 0x9ad04a, 0, 6, 0), p(cyl(0.8, 0.8, 6, 7), DARK, 0, 12, 0)]][i % 3], { roughness: 0.55 });

// --- The cake ------------------------------------------------------------------------------------------------------------------------------------------
const ICING = [PINK, CREAM, 0xb8dcc4], FILL = [0xc8864a, 0x7a4426, 0xe8b060];
export function cake() {
    const root = new THREE.Group(), layers = []; let y = CAKE.stand;
    root.add(smooth('cake.stand', () => [p(lathe([[0, 0], [70, 0], [66, 3], [30, 5], [28, 8], [104, 10], [CAKE.r, 13], [CAKE.r - 2, 14], [0, 14]], 60), 0xdfeaf2), ...Array.from({ length: 36 }, (_, k) => p(ball(4, 8), WHITE, Math.sin(k * TAU / 36) * (CAKE.r - 2), 12.6, Math.cos(k * TAU / 36) * (CAKE.r - 2), { sy: 0.6 }))], { roughness: 0.25, metalness: 0.1 }));
    LAYERS.forEach(([r, h], i) => {
        const g = group(root, 0, y, 0), n = Math.round(r / 5);
        g.add(smooth(`layer${i}`, () => [p(lathe([[0, 0], [r - 1, 0], [r - 1, h * 0.3], [r - 2, h * 0.32], [r - 2, h * 0.42], [r - 1, h * 0.44], [r - 1, h - 3], [r - 4, h], [0, h]], 60), FILL[i]), p(cyl(r - 0.4, r - 0.4, h * 0.13, 60, 1), WHITE, 0, h * 0.37, 0), p(lathe([[0, h + 1.2], [r - 3, h + 1], [r + 1, h - 2], [r + 1.4, h - 8], [r - 1, h - 9]], 60), ICING[i]),
            ...Array.from({ length: n * 2 }, (_, k) => { const a = k * TAU / n / 2, l = 5 + ((k * 7) % 5) * 2.4; return p(ball(r * 0.052 + 1.4, 10), ICING[i], Math.sin(a) * r, h - 7 - l / 2, Math.cos(a) * r, { sy: 1 + l / 6 }); }), ...Array.from({ length: n }, (_, k) => { const a = (k + 0.5) * TAU / n, q = r - 6; return [p(ball(4, 10), WHITE, Math.sin(a) * q, h + 2, Math.cos(a) * q, { sy: 0.8 }), p(ball(2.4, 8), WHITE, Math.sin(a) * q, h + 5.4, Math.cos(a) * q)]; }).flat(), ...Array.from({ length: 5 + i }, (_, k) => { const a = (k + 0.25) * TAU / (5 + i), q = r - (i === 0 ? 24 : 9); return i === 0 ? p(ball(1.4, 6), [GOLD, BLUE, RED][k % 3], Math.sin(a) * q, h + 1.6, Math.cos(a) * q) : [p(ball(4.6, 12), 0xd8202e, Math.sin(a) * q, h + 6.4, Math.cos(a) * q), p(tube([[Math.sin(a) * q, h + 10, Math.cos(a) * q], [Math.sin(a) * q + 2, h + 15, Math.cos(a) * q]], 0.5, 6, 5), 0x4a7a30)]; }).flat()], { roughness: 0.55 })); layers.push(g); y += h;
    });
    const candles = Array.from({ length: CANDLES.n }, (_, i) => { // on the lowest layer, a mouth of its own each
        const a = i * TAU / CANDLES.n, g = group(root, Math.sin(a) * CANDLES.r, CANDLES.y, Math.cos(a) * CANDLES.r); g.rotation.y = a;
        g.add(smooth(`candle${i}`, () => { const c = [RED, BLUE, 0x3fa85c, 0xf0a030, 0x9a5ac0][i]; return [p(cyl(5.4, 5.4, CANDLES.h, 18), WHITE, 0, CANDLES.h / 2, 0), ...[0, 1, 2, 3].map(k => p(tube(Array.from({ length: 9 }, (_, j) => [Math.sin(j * TAU / 8) * 5.4, 4 + k * 8 + j * 0.8, Math.cos(j * TAU / 8) * 5.4]), 1.2, 22, 6), c)), p(cyl(0.7, 0.7, 5, 6), DARK, 0, CANDLES.h + 2, 0), ...eye(-2.2, 22, 5, 1.7), ...eye(2.2, 22, 5, 1.7), p(ball(1.6, 10), COAL, 0, 16.6, 5.2, { sz: 0.4 })]; }));
        const flame = hung(g, smooth('flame', () => [p(lathe([[0, 0], [3.4, 3], [4.4, 7], [2.6, 13], [0, 20]], 16), 0xffa020), p(lathe([[0, 1], [2, 3.4], [2.4, 6.4], [0, 12]], 14), 0xfff2a8, 0, 0, 1.6)], { emissive: 0xe07010, transparent: true, opacity: 0.94 }), 0, CANDLES.h + 2, 0); flame.castShadow = false; return { root: g, flame, a };
    });
    return { root, layers, candles };
}
export function dome() {
    const r = 132, h = 222, root = new THREE.Group(), pts = [[r, 0]]; for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI / 2; pts.push([Math.cos(a) * r, h - 92 + Math.sin(a) * 92]); }
    const shell = smooth('dome', () => [p(lathe(pts, 56), 0xd8f0fa)], { transparent: true, opacity: 0.2, roughness: 0.04, emissive: 0x2a4450, depthWrite: false }); shell.castShadow = false; shell.renderOrder = 4;
    root.add(shell, smooth('dome.trim', () => [p(ring(r, 2.6, 64), 0xf0faff, 0, 2, 0, flat), p(cyl(5, 9, 10, 20), 0xe8f6fc, 0, h + 4, 0), p(ball(10, 18), 0xe8f6fc, 0, h + 16, 0), ...[-1, 1].map(s => p(tube([[0, h + 25, 0], [s * 14, h + 34, 0], [s * 24, h + 26, 0], [s * 12, h + 22, 0], [0, h + 25, 0]], 2.4, 24, 7), RED))], { transparent: true, opacity: 0.86, emissive: 0x30444c, roughness: 0.1 })); return { root, h: h + 26 };
}

// --- Marshal Marzipan ------------------------------------------------------------------------------------------------------------------------------------
export function marshal() {
    const root = new THREE.Group(), body = group(root, 0, 19, 0), M = MARZIPAN;
    body.add(smooth('m.body', () => [p(ball(17, 28), 0xc83a4a, 0, 13, 0, { sy: 0.98, sz: 0.9 }), p(cyl(16.6, 16.8, 4, 32), WHITE, 0, 5, 0, { sz: 0.92 }), p(cushion(7, 6, 2, 1), GOLD, 0, 5, 15.6), rod([-11, 25, 9], [11, 8, 14], 2, 0x4a78c8), ...[-1, 1].flatMap(s => [p(ball(6, 16), GOLD, s * 15, 23, 0, { sy: 0.5 }), ...Array.from({ length: 7 }, (_, k) => p(cyl(0.9, 0.9, 5, 6), GOLD, s * 15 + Math.sin(k * 0.9) * 5, 19.6, Math.cos(k * 0.9) * 5))]), ...[[-7, 19], [-2, 20], [-9, 14]].flatMap(([x, y], k) => [p(cyl(2.7, 2.7, 1.4, 16), [GOLD, 0xf49a2a, 0x58b46a][k], x, y, 14.6 - Math.abs(x) * 0.18, { rx: Math.PI / 2 - 0.2 }), p(cushion(2, 4, 0.8, 0.3), [RED, WHITE, BLUE][k], x, y + 3.6, 13.8 - Math.abs(x) * 0.18)])], { roughness: 0.66 }));
    const head = group(body, 0, 30, 0); head.add(smooth('m.head', () => [p(ball(12, 26), M, 0, 9, 0, { sy: 0.98 }), ...eye(-4.6, 11, 9.8, 3.4), ...eye(4.6, 11, 9.8, 3.4), p(ball(3.4, 14), 0xf0b090, 0, 6.6, 12), ...[-1, 1].flatMap(s => [p(ball(3, 12), 0xf0a890, s * 8, 5.4, 8, { sz: 0.4 }), p(ball(2.8, 12), M, s * 12, 9, 0)]), p(ball(2.4, 12), 0x7a2a30, 0, 0.6, 10.4, { sy: 0.6, sz: 0.4 }),
        // Half a biscuit for a two-cornered hat
        p(lathe([[0, 0], [6, 0], [6, 12], [0, 13]], 24), CHOCO, 0, 17, 0, { sx: 1.7 }), p(cyl(20, 20, 4, 40, 1, false), CHOCO, 0, 18, 2, { rx: Math.PI / 2, sz: 0.72 }), p(ring(19.4, 1.1, 40), GOLD, 0, 18, 4.2, { sy: 0.72 }), p(cyl(4, 4, 2, 18), RED, 0, 24, 5, { rx: Math.PI / 2 }), p(ball(1.7, 10), WHITE, 0, 24, 6.4)], { roughness: 0.62 }));
    const moustache = group(head, 0, 4.2, 12.4); moustache.add(smooth('m.moustache', () => [-1, 1].map(s => p(tube([[0, 0, 0.6], [s * 6, -2, 0.4], [s * 12, 0.6, -2], [s * 14, 6, -3]], 1.8, 16, 9), CHOCO))));
    const lids = [-1, 1].map(s => { const g = group(head, s * 4.6, 13.6, 11); g.add(smooth('m.lid', () => [p(cushion(8.4, 2.6, 3, 1.1), 0x8a5a34)])); return g; });
    const arms = [-1, 1].map(s => { const g = group(body, s * 17, 21, 0); g.add(smooth('m.arm', () => [p(cyl(4.4, 4, 15, 16), 0xc83a4a, 0, -7, 0), p(cyl(4.6, 4.6, 3, 16), GOLD, 0, -13.4, 0), p(ball(4.6, 14), WHITE, 0, -17.6, 0)], { roughness: 0.66 })); return g; });
    const lance = group(arms[1], 0, -17.6, 0); lance.add(smooth('m.lance', () => [p(cyl(1.5, 1.5, 74, 12), WOOD, 0, 0, 20, flat), p(new THREE.ConeGeometry(1.5, 7, 12), 0xf0d090, 0, 0, 60, flat), p(ball(4.4, 14), 0x6a8a3a, 0, 0, -18), p(ball(1.6, 10), RED, 0, 0, -22.4), p(ring(5, 1.4), GOLD, 0, 0, 5)])); lance.rotation.x = Math.PI / 2;
    const legs = [-1, 1].map(s => { const g = group(root, s * 8, 19, 0); g.add(smooth('m.leg', () => [p(cyl(5, 4.6, 11, 16), WHITE, 0, -5, 0), p(cushion(10, 9, 15, 3.6), CHOCO, 0, -14.4, 2)], { roughness: 0.6 })); return g; });
    const wraps = [4, 12, 20].map((y, i) => { const m = hung(body, smooth(`wrap${i}`, () => [p(ring(19.4, 2.3, 34), RED, 0, 0, 0, flat), p(ring(19.4, 1, 34), 0xff9a8a, 0, 2, 0, flat), ...(i === 1 ? [-1, 1].map(s => p(tube([[0, 0, 19], [s * 9, 8, 21], [s * 13, 0, 21], [0, 0, 19]], 2, 20, 7), RED)) : [])], { roughness: 0.35 }), 0, y, 0); m.visible = false; m.rotation.z = [0.1, -0.08, 0.06][i]; return m; });
    return { root, body, head, moustache, lids, arms, legs, lance, wraps };
}
