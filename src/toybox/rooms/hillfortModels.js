/**
 * What moves round the chestnut fort. Models only, origins on the ground with +z ahead; hillfortPlay.js, hillfortGreat.js and
 * player/vehicles/ballista.js say what they do.
 *
 *   ballistaModel()   { root, body, wheels, bow, draw(k), loaded(on), crew, level(n) }: `bow` turns with the aim; draw: 0 loosed … 1 wound
 *   chestnutMan(i)    { root, body, head, arms, legs }: 30 tall, matches for limbs, an acorn's cup for a helmet, woad on the face
 *   tower(kind)       { root, head, muzzle, level(n), pose(kick, t) }: TINT, their colours; kinds as in sim/siege.js TOWERS
 *   foeModel(kind)    { root, body, legs, lift, high, pose?(t, f) }: tin men with bottle caps for shields, and what they drive
 *   greatTortoise()   { root, body, reels, shell, pegs, legate, oars }: the boss
 *   bolt(), stone(), husk(), wasps(), pot()      what flies · appleNet()  { root, net, apples }
 *   TAG_ICONS, acornCoin   the pictures on the price tags (toybox/turretShop.js)
 *   cap(r, color)     a bottle cap, its teeth down; triskele(ctx, x, y, r)   the sign on shields and banners
 *
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { canvasTexture, cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, flat = { rx: Math.PI / 2 }, side = { rz: Math.PI / 2 };
const NUT = 0x6b2f14, NUT2 = 0x7d3a1a, PALE = 0xd9b98c, CUP = 0x9a7a48, CUP2 = 0x7f6238, MATCH = 0xe2c490, HEAD = 0xb8402c, BARK = 0x6a4c32, TWIG = 0x8a6844, ROPE = 0xcdb07a, MOSS = 0x6f8038, LEAF = 0xd08a2c, WOAD = 0x3f6fb0, STONE = 0x9b978c, DARK = 0x2a211c;
const TIN = 0xc2c9cf, TIN2 = 0x939ca5, RED = 0xb52a24, GOLD = 0xe2b048, CREAM = 0xf4ead2, PEG = 0xe0bf86, STEEL = 0x8e979f;
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`hillfort.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.62, metalness: 0.03, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const SHINY = { metalness: 0.42, roughness: 0.34 }, NUTTY = { roughness: 0.3, metalness: 0.04 };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }, group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);
const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, t, n = 24) => new THREE.TorusGeometry(r, t, 7, n);
const rod = (a, b, r, color, n = 8) => p(tube([a, a.map((v, i) => (v + b[i]) / 2), b], r, 2, n), color);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();

/** A bottle cap: twenty-one teeth round its edge. */
function capGeo(r, h = r * 0.34) {
    const g = new THREE.CylinderGeometry(r * 0.88, r, h, 84, 3), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z); if (d < r * 0.5) continue; const low = 0.5 - P.getY(i) / h, k = 1 + 0.055 * low * Math.cos(Math.atan2(x, z) * 21); P.setX(i, x * k); P.setZ(i, z * k); }
    g.computeVertexNormals(); return g;
}
const INKS = [[RED, GOLD], [0x2f5f9a, CREAM], [0xd8a020, RED], [0x2f7a4a, CREAM], [CREAM, RED]];
/** Cap and its print as parts, its top towards +y before `t` turns it. */
function capParts(r, i, x = 0, y = 0, z = 0, t = {}) {
    const [ink, mark] = INKS[i % INKS.length], m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), new THREE.Vector3(1, 1, 1)), h = r * 0.34, on = (g, c, a = 0, b = 0, q = {}) => p(g.applyMatrix4(new THREE.Matrix4().makeRotationY(q.ry ?? 0)).applyMatrix4(new THREE.Matrix4().makeTranslation(a, h / 2 + 0.25, b)).applyMatrix4(m), c);
    return [p(capGeo(r).applyMatrix4(m), ink), on(ring(r * 0.68, r * 0.05).rotateX(Math.PI / 2), mark), ...[0, 1, 2, 3].map(k => on(cushion(r * 0.1, 0.5, r * 1.06, 0.2), mark, 0, 0, { ry: k * Math.PI / 4 })), on(new THREE.CylinderGeometry(r * 0.24, r * 0.24, 0.9, 16), mark)];
}
export const cap = (r, i = 0) => smooth(`cap${r}.${i % 5}`, () => capParts(r, i), SHINY);

export function triskele(c, x, y, r) { c.save(); c.translate(x, y); c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); for (let k = 0; k <= 26; k++) { const a = k / 26 * 4.6, q = r * 0.46 * (1 - k / 30); c.lineTo(Math.cos(a) * q, -r * 0.48 + Math.sin(a) * q); } c.stroke(); } c.restore(); }
/** The same sign as small beads on a flat piece that faces +z. */
const swirl = (r, color, x, y, z) => many(3, i => many(7, k => { const a = k / 7 * 4.4, q = r * 0.44 * (1 - k / 9), u = Math.cos(a) * q, v = r * 0.48 + Math.sin(a) * q, b = i * TAU / 3, s = Math.sin(b), c = Math.cos(b); return p(ball(r * 0.1, 6), color, x + u * c - v * s, y + u * s + v * c, z, { sz: 0.5 }); }));

// --- The people of the fort ---
const nut = (r, c, x, y, z, t) => [p(ball(r, 20), c, x, y, z, { sy: 0.94, ...t })];
const acornCup = r => [p(lathe([[0, r * 0.92], [r * 0.5, r * 0.84], [r * 0.9, r * 0.5], [r * 1.06, 0], [r * 0.98, -r * 0.08], [r * 0.8, 0]]), CUP), p(cyl(r * 0.1, r * 0.16, r * 0.5, 7), BARK, 0, r * 1.05, 0, { rz: 0.2 }), ...many(3, j => many(12, i => { const a = (i + j / 2) / 12 * TAU, q = r * [1.02, 0.9, 0.62][j], y = r * [0.14, 0.44, 0.74][j]; return p(ball(r * 0.17, 6), i % 2 ? CUP2 : CUP, Math.sin(a) * q, y, Math.cos(a) * q, { sy: 0.7 }); }))];
export function chestnutMan(i = 0) {
    const root = new THREE.Group(), body = group(root, 0, 9, 0), beard = [0xc86a2a, 0xe0b860, 0x8a4a20][i % 3], belt = [MOSS, WOAD, RED, LEAF][i % 4];
    body.add(smooth(`man${i % 2}.body`, () => [...nut(7, i % 2 ? NUT2 : NUT, 0, 5.4, 0), p(ball(4.2, 14), PALE, 0, 2.6, -4.6, { sz: 0.5 })], NUTTY), smooth(`man.belt${i % 4}`, () => [p(ring(7, 1), belt, 0, 4, 0, flat), p(ball(1.5, 8), GOLD, 0, 4, 7.2, { sz: 0.5 })]));
    const head = group(body, 0, 12, 0);
    head.add(smooth(`man${i % 2}.head`, () => nut(4.8, i % 2 ? NUT2 : NUT, 0, 3.6, 0), NUTTY), smooth(`man.face${i % 3}`, () => [...[-1, 1].flatMap(s => [p(ball(1.3, 10), CREAM, s * 1.8, 4.4, 4, { sz: 0.5 }), p(ball(0.65, 8), DARK, s * 1.8, 4.3, 4.7, { sz: 0.5 }), rod([s * 0.4, 2.6, 4.9], [s * 4.4, 0.4, 4.2], 0.9, beard), rod([s * 2.6, 2.2, 4.4], [s * 3.8, 3.4, 3.6], 0.35, WOAD)]), p(ball(0.9, 8), PALE, 0, 3, 5)]));
    const hat = hung(head, smooth('man.hat', () => acornCup(5.2), { roughness: 0.85 }), 0, 5, 0); hat.rotation.x = -0.14;
    const limb = (x, y, z, l, key) => { const g = group(key === 'arm' ? body : root, x, y, z); g.add(smooth(`man.${key}`, () => [p(cyl(0.9, 0.9, l, 7), MATCH, 0, -l / 2, 0), p(ball(1.5, 8), HEAD, 0, -l, 0)])); return g; };
    return { root, body, head, hat, arms: [-1, 1].map(s => { const g = limb(s * 6, 7.4, 0, 8, 'arm'); g.rotation.z = s * 0.5; return g; }), legs: [-1, 1].map(s => limb(s * 3, 9, 0, 8, 'leg')) };
}

// --- The ballista ---
const slice = (r, w) => smooth('bow.wheel', () => [p(cyl(r, r, w, 26), BARK, 0, 0, 0, side), ...[-1, 1].flatMap(s => [p(cyl(r * 0.9, r * 0.9, 0.6, 26), PALE, s * w * 0.5, 0, 0, side), ...[0.66, 0.42].map(q => p(ring(r * q, 0.35), TWIG, s * (w * 0.5 + 0.3), 0, 0, { ry: Math.PI / 2 })), p(ball(r * 0.2, 10), GOLD, s * w * 0.56, 0, 0)])], { roughness: 0.85 });
export function ballistaModel() {
    const root = new THREE.Group(), body = group(root);
    body.add(smooth('bow.cart', () => [...[-1, 1].flatMap(s => [p(cyl(2.6, 3, 62, 9), TWIG, s * 10, 13, 0, flat), p(ball(3.2, 9), PALE, s * 10, 13, 31.5, { sz: 0.3 }), rod([s * 10, 14, -8], [s * 9, 24, 2], 1.8, BARK), rod([s * 10, 14, 14], [s * 9, 24, 4], 1.8, BARK)]), ...[-19, 19].map(z => p(cyl(1.8, 1.8, 36, 8), BARK, 0, 11, z, side)), ...many(7, k => p(cushion(25, 2.4, 6, 1), k % 2 ? 0xa8845a : 0x96744c, 0, 16.2, -25 + k * 6.6)), p(cyl(9, 10, 6, 20), BARK, 0, 20, 2), p(ring(10, 1.2), ROPE, 0, 21, 2, flat), ...[-1, 1].map(s => rod([s * 12, 17, -28], [s * 15, 26, -36], 1.4, TWIG)), rod([-15, 26, -36], [15, 26, -36], 1.5, TWIG)], { roughness: 0.85 }), smooth('bow.paint', () => [...many(5, i => p(ball(2, 7), [LEAF, 0xb8502a, MOSS][i % 3], -8 + i * 4, 18.6, 28, { sy: 0.35, sz: 1.4, ry: i })), ...[-1, 1].map(s => p(cushion(1.6, 10, 26, 0.8), WOAD, s * 13.4, 16, -2)), ...[-1, 1].flatMap(s => many(5, k => p(ball(1, 7), CREAM, s * 14.4, 16 + 2.6 * Math.sin(k * 1.6), -12 + k * 5)))]));
    const bow = group(root, 0, 25, 2), frame = smooth('bow.stock', () => [p(cushion(6, 5, 52, 1.6), 0xa8845a, 0, 2, 6), p(cushion(2.4, 1.6, 50, 0.6), DARK, 0, 4.6, 6), p(cushion(30, 4, 5, 1.4), BARK, 0, 8, 22), p(cushion(30, 4, 5, 1.4), BARK, 0, -3, 22), ...[-12, -5, 5, 12].map(x => p(cushion(2.6, 14, 4.6, 1), BARK, x, 2.4, 22)), ...[-1, 1].flatMap(s => many(5, k => p(cyl(2.3 - 0.06 * k, 2.3, 2.1, 9), k % 2 ? ROPE : 0xb89a62, s * 8.5, -2 + k * 2.2, 22))), p(cyl(2.6, 2.6, 14, 10), BARK, 0, 2, -20, side), ...[-1, 1].map(s => rod([s * 8, -2, -20], [s * 8, 6, -20], 0.9, MATCH)), p(cushion(9, 9, 2, 1), WOAD, 0, 8.6, 25.4), ...swirl(4.4, CREAM, 0, 8.6, 26.8)], { roughness: 0.8 }); bow.add(frame);
    const arms = [-1, 1].map(s => { const g = group(bow, s * 8.5, 3, 23); g.add(smooth(`bow.arm${s}`, () => [p(tube([[0, 0, 0], [s * 9, 0.6, 3], [s * 18, 0, 1], [s * 24, 0, -3]], 1.7, 12, 8), TWIG), p(ball(2.2, 9), GOLD, s * 24, 0, -3)])); return g; });
    const cord = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), new THREE.LineBasicMaterial({ color: 0xf0e2bc })), arrow = hung(bow, bolt(), 0, 6, 4); cord.frustumCulled = false; cord.userData.noHit = true; bow.add(cord);
    const crew = [chestnutMan(0), chestnutMan(1)]; crew.forEach((m, i) => { m.root.position.set(i ? -8 : 8, 17.4, -22); m.root.scale.setScalar(0.74); body.add(m.root); });
    const gold = hung(bow, smooth('bow.gold', () => [p(cushion(31, 1.6, 5.6, 0.7), GOLD, 0, 10.6, 22), ...[-1, 1].map(s => p(ball(3, 12), GOLD, s * 15, 10.6, 22))], SHINY)), horns = hung(bow, smooth('bow.horns', () => [-1, 1].flatMap(s => [p(tube([[s * 3, 10, 23], [s * 8, 18, 25], [s * 5, 26, 22]], 1.3, 10, 8), CREAM), p(tube([[s * 7.4, 17, 24.6], [s * 13, 20, 27]], 0.9, 4, 7), CREAM)])));
    const me = {
        root, body, bow, crew, wheels: [[-16, 19], [16, 19], [-16, -19], [16, -19]].map(([x, z]) => Object.assign(hung(root, slice(11, 5), x, 11, z), { r: 11 })),
        draw(k) { arms.forEach((g, i) => { g.rotation.y = (i ? 1 : -1) * (0.1 + 0.5 * k); }); const P = cord.geometry.attributes.position, back = -2 - 17 * k; arms.forEach((g, i) => { const s = i ? 1 : -1, a = g.rotation.y, x = s * 24, z = -3; P.setXYZ(i * 2, s * 8.5 + x * Math.cos(a) + z * Math.sin(a), 5, 23 - x * Math.sin(a) + z * Math.cos(a)); }); P.setXYZ(1, 0, 5, back + 4); P.needsUpdate = true; arrow.position.z = back + 20; },
        loaded(on) { arrow.visible = on; }, level(n) { gold.visible = n > 1; horns.visible = n > 2; },
    };
    me.draw(1); me.level(1); return me;
}
export const bolt = () => smooth('bolt', () => [p(cyl(1.1, 1.1, 34, 8), MATCH, 0, 0, 0, flat), p(new THREE.ConeGeometry(2.2, 8, 10), STEEL, 0, 0, 20, flat), ...[0, 1, 2].map(i => p(cushion(0.5, 5, 8, 0.2), LEAF, Math.sin(i * TAU / 3) * 2.4, Math.cos(i * TAU / 3) * 2.4, -14, { rz: -i * TAU / 3 }))]);
export const pot = () => smooth('pot', () => [p(lathe([[0, -6], [4, -6], [7, -1], [6, 4], [4, 6], [4.6, 7.6], [0, 7.6]]), 0x7a4a30), p(ring(6.6, 0.7), ROPE, 0, 0, 0, flat), p(ball(3.6, 10), 0xffa030, 0, 8, 0, { sy: 1.3 })], { emissive: 0x401800 });
export const stone = () => smooth('stone', () => [p(new THREE.IcosahedronGeometry(7, 1), STONE), p(new THREE.IcosahedronGeometry(4, 1), 0xb0aca0, 3, 2, 2)], { roughness: 0.95 });
export const husk = () => smooth('husk', () => [p(ball(5, 14), 0x8fa03c), ...many(40, i => { const y = 1 - (i + 0.5) / 20, r = Math.sqrt(1 - y * y), a = i * 2.4; return rod([Math.sin(a) * r * 4, y * 4, Math.cos(a) * r * 4], [Math.sin(a) * r * 8.4, y * 8.4, Math.cos(a) * r * 8.4], 0.5, 0xc4c060, 5); })]);
export const nutlet = () => smooth('nutlet', () => [p(ball(2.6, 10), 0xc08a48), p(ball(1.6, 8), PALE, 0, 0, -1.6)]);
export const wasps = () => smooth('wasps', () => many(5, i => { const x = Math.sin(i * 2.4) * 7, y = Math.cos(i * 1.7) * 4, z = Math.cos(i * 2.4) * 7; return [p(ball(1.7, 8), 0xf0b424, x, y, z, { sz: 1.5 }), p(ring(1.6, 0.4, 10), DARK, x, y, z), p(cushion(5, 0.3, 1.8, 0.1), 0xe8f4fa, x, y + 1.6, z)]; }), { emissive: 0x302000 });

// --- The towers ---
export const TINT = Object.freeze({ sling: 0xd07a28, husk: 0x7f9a30, hive: 0xe8b020, ring: 0x5f9ac0, stag: 0xa85ac0 });
/** What they all stand on: a round of stakes with earth and moss in it. Each level has a ring of its own. */
function footing(root) {
    root.add(smooth('foot', () => [p(cyl(18, 20, 6, 20), 0x6d5636, 0, 3, 0), ...many(18, i => { const a = i / 18 * TAU, h = 10 + (i * 7 % 5); return [p(cyl(2.3, 2.6, h, 7), i % 2 ? TWIG : BARK, Math.sin(a) * 18, h / 2, Math.cos(a) * 18), p(new THREE.ConeGeometry(2.3, 4, 7), PALE, Math.sin(a) * 18, h + 2, Math.cos(a) * 18)]; }), ...many(9, i => p(ball(3, 8), i % 3 ? MOSS : LEAF, Math.sin(i * 2.4) * 11, 6, Math.cos(i * 2.4) * 11, { sy: 0.35 }))], { roughness: 0.92 }));
    const two = hung(root, smooth('foot2', () => [p(ring(19.6, 1.5, 30), ROPE, 0, 8, 0, flat), ...many(6, i => { const a = (i + 0.5) / 6 * TAU; return p(cyl(4.2, 4.2, 1.6, 16), i % 2 ? WOAD : RED, Math.sin(a) * 21, 8, Math.cos(a) * 21, { rx: Math.PI / 2, ry: a, order: 'YXZ' }); })])), three = hung(root, smooth('foot3', () => [p(ring(19.4, 1.7, 30), GOLD, 0, 12, 0, flat), ...many(6, i => { const a = i / 6 * TAU, x = Math.sin(a) * 19, z = Math.cos(a) * 19; return [p(cyl(0.9, 0.9, 20, 6), BARK, x, 18, z), p(cushion(7, 9, 0.8, 0.3), i % 2 ? RED : WOAD, x + 3.6 * Math.cos(a), 24, z - 3.6 * Math.sin(a), { ry: a }), p(ball(1.5, 8), GOLD, x, 29, z)]; })], { metalness: 0.2 }));
    return n => { two.visible = n > 1; three.visible = n > 2; };
}
const BUILD = {
    sling(root) {
        root.add(smooth('sling.tower', () => [...[[-9, -9], [9, -9], [-9, 9], [9, 9]].map(([x, z]) => rod([x * 1.2, 4, z * 1.2], [x * 0.8, 38, z * 0.8], 1.9, TWIG)), ...[14, 26].flatMap(y => [rod([-10, y, 10], [10, y + 8, 10], 1, BARK), rod([-10, y, -10], [10, y + 8, -10], 1, BARK)]), p(cushion(24, 3, 24, 1), 0xa8845a, 0, 39, 0), ...many(4, k => { const s = k % 2 ? 1 : -1; return k < 2 ? rod([s * 11, 46, -11], [s * 11, 46, 11], 1, ROPE) : rod([-11, 46, s * 11], [11, 46, s * 11], 1, ROPE); })]));
        const head = group(root, 0, 40, 0), man = chestnutMan(2); man.root.scale.setScalar(0.95); head.add(man.root); const sling = hung(man.arms[1], smooth('sling.sling', () => [p(tube([[0, -8, 0], [1, -14, 2], [0, -19, 0]], 0.5, 8, 5), ROPE), p(ball(2.2, 9), 0xc08a48, 0, -20, 0)]));
        return { head, muzzle: [0, 62, 12], pose(k, t) { man.arms[1].rotation.x = -2.6 + (k > 0 ? k * 3 : Math.sin(t * 0.25) * 0.5); sling.visible = k < 0.4; man.body.position.y = 9 + Math.abs(Math.sin(t * 0.06)) * 1; } };
    },
    husk(root) {
        const head = group(root, 0, 6, 0); head.add(smooth('husk.frame', () => [...[-1, 1].flatMap(s => [p(cushion(4, 5, 34, 1.4), TWIG, s * 9, 3, 0), rod([s * 9, 4, -9], [s * 9, 27, 2], 1.9, BARK), rod([s * 9, 4, 13], [s * 9, 27, 2], 1.9, BARK)]), rod([-11, 26, 2], [11, 26, 2], 2, BARK), rod([-10, 30, 7], [10, 30, 7], 2.2, MOSS), ...[-1, 1].map(s => p(ball(2.6, 9), GOLD, s * 11.6, 26, 2))]));
        const arm = group(head, 0, 24, 2); arm.add(smooth('husk.arm', () => [rod([0, 0, 12], [0, 0, -26], 1.7, TWIG), p(lathe([[0, -3], [5, -2], [8, 2], [7, 2.4], [4, -0.6], [0, -1.4]]), 0xa07a4c, 0, 1, -29), ...many(3, k => p(new THREE.IcosahedronGeometry(3.6, 0), STONE, (k - 1) * 4, -4, 13))])); const load = hung(arm, husk(), 0, 5, -29);
        const man = chestnutMan(3); man.root.position.set(13, 0, -12); man.root.rotation.y = -0.8; man.root.scale.setScalar(0.8); head.add(man.root);
        return { head, muzzle: [0, 50, 10], pose(k) { arm.rotation.x = 0.55 - 1.9 * Math.min(1, k * 1.4); load.visible = k < 0.05; man.arms[0].rotation.x = -1.5 * k; } };
    },
    hive(root) {
        root.add(smooth('hive.stump', () => [p(cyl(9, 13, 20, 14), BARK, 0, 14, 0), p(cyl(8.6, 8.6, 1, 14), PALE, 0, 24.4, 0), ...many(6, i => rod([Math.sin(i) * 9, 8, Math.cos(i) * 9], [Math.sin(i) * 17, 4, Math.cos(i) * 17], 2.2, BARK))]));
        const head = group(root, 0, 25, 0), skep = hung(head, smooth('hive.skep', () => [...many(8, k => p(ring([12, 13, 13.2, 12.6, 11.2, 9, 6, 2.6][k], 2.3, 26), k % 2 ? 0xd9ae58 : 0xc8983e, 0, 2 + k * 3.7, 0, flat)), p(ball(11, 16), 0xb88a38, 0, 12, 0, { sy: 1.25 }), p(ball(3.4, 12), DARK, 0, 9, 11.6, { sz: 0.5 }), p(ring(3.6, 0.9, 16), 0xa8782c, 0, 9, 12.6)], { roughness: 0.9 })), bees = hung(head, wasps(), 0, 16, 0);
        return { head, muzzle: [0, 36, 14], pose(k, t) { skep.scale.set(1 + 0.1 * k, 1 - 0.06 * k + 0.012 * Math.sin(t * 0.3), 1 + 0.1 * k); bees.rotation.y = t * 0.09; bees.scale.setScalar(2.2); bees.position.y = 16 + 3 * Math.sin(t * 0.07); } };
    },
    ring(root) {
        const head = group(root, 0, 4, 0), runes = []; head.add(smooth('ring.stones', () => many(6, i => { const a = i / 6 * TAU, h = 24 + (i * 5 % 9); return [p(cushion(7.6, h, 5.6, 2.4), i % 2 ? STONE : 0x8a867c, Math.sin(a) * 13, h / 2, Math.cos(a) * 13, { ry: a, rz: 0.05 * (i % 3 - 1) }), p(ball(3.2, 8), MOSS, Math.sin(a) * 13, h - 1, Math.cos(a) * 13, { sy: 0.4 })]; }).concat([p(cushion(18, 5, 6.6, 2), 0x8a867c, 0, 31, 12.6), p(cyl(5, 6, 7, 14), 0x7a766c, 0, 3, 0)]), { roughness: 0.95 }));
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, m = hung(head, smooth('ring.rune', () => swirl(3, 0x9fe8ff, 0, 0, 0), { emissive: 0x3f9ac8 }), Math.sin(a) * 16.1, 15, Math.cos(a) * 16.1); m.rotation.y = a; runes.push(m); } const fire = hung(head, smooth('ring.fire', () => [p(new THREE.ConeGeometry(4, 12, 10), 0x8fdcff, 0, 6, 0), p(new THREE.ConeGeometry(2.4, 8, 9), 0xe4faff, 0, 4, 0)], { emissive: 0x4fb0e0 }), 0, 6, 0);
        return { head, muzzle: [0, 30, 0], turns: false, pose(k, t) { runes.forEach((m, i) => m.scale.setScalar(1 + 0.25 * Math.sin(t * 0.08 + i) + 0.4 * k)); fire.scale.set(1, 1 + 0.25 * Math.sin(t * 0.23), 1); } };
    },
    stag(root) {
        const head = group(root, 0, 5, 0); head.add(smooth('stag.pole', () => [p(cyl(5.4, 7, 36, 12), TWIG, 0, 18, 0), ...[8, 16, 24].map((y, i) => p(ring(6.6 - i * 0.3, 1.1, 20), [WOAD, GOLD, RED][i], 0, y, 0, flat)), ...swirl(4.6, CREAM, 0, 12, 7), p(cushion(13, 17, 12, 5), 0xa07448, 0, 42, 2), p(cushion(8, 8, 13, 3.4), 0xb98a5a, 0, 38, 10), p(ball(1.9, 10), DARK, 0, 40, 16.6), ...[-1, 1].flatMap(s => [p(ball(2, 10), 0xffe08a, s * 5, 45, 7.4, { sz: 0.5 }), p(ball(4, 9), 0xa07448, s * 9, 47, -1, { sy: 0.5, rz: s * 0.5 }), p(tube([[s * 3, 50, 0], [s * 11, 58, -3], [s * 15, 70, 0], [s * 11, 79, 4]], 1.5, 14, 8), CREAM), rod([s * 10, 57, -2.6], [s * 19, 60, 4], 1.1, CREAM), rod([s * 14, 66, -1], [s * 22, 71, 2], 1, CREAM), rod([s * 14.6, 71, 0], [s * 7, 74, 5], 0.9, CREAM), rod([s * 4, 51, 2], [s * 4.4, 58, 7], 0.9, CREAM)])], { roughness: 0.7 }));
        const beads = hung(head, smooth('stag.acorns', () => many(5, i => { const x = -12 + i * 6, y = 60 - 4 * Math.sin(i / 4 * Math.PI); return [p(ball(2.1, 9), 0xc08a3c, x, y - 5, 1, { sy: 1.3 }), p(ball(2.3, 9), CUP2, x, y - 3, 1, { sy: 0.6 }), rod([x, y - 2, 1], [x, y + 3, 1], 0.3, ROPE)]; })));
        return { head, muzzle: [0, 60, 0], turns: false, pose(k, t) { beads.rotation.x = 0.1 * Math.sin(t * 0.05); } };
    },
};
export function tower(kind) { const root = new THREE.Group(), level = footing(root), made = BUILD[kind](root); level(1); made.pose(0, 0); return { root, level, turns: true, ...made }; }

// --- The legion ---
const helmet = plume => [p(lathe([[0, 6], [3, 5.6], [5, 3], [5.6, -0.4], [6.6, -1], [6.4, -1.8], [5, -1.4]]), TIN), p(cushion(1.6, 4.6, 11, 0.8), plume, 0, 7.6, -0.4), ...[-1, 1].map(s => p(cushion(1.2, 5, 3.4, 0.5), TIN2, s * 4.8, -3, 1.6))];
function tin(key, { coat = RED, plume = RED, scale = 1 } = {}) {
    const root = new THREE.Group(), body = group(root, 0, 11, 0);
    body.add(smooth(`${key}.body`, () => [p(cushion(12, 13, 9, 3.2), coat, 0, 6, 0), ...[2, 5, 8, 11].map(y => p(ring(5.9, 0.85, 20), TIN, 0, y, 0, { ...flat, sy: 0.8 })), ...[-1, 1].map(s => p(ball(3, 10), TIN2, s * 6.4, 11, 0, { sy: 0.7 })), ...many(6, i => p(cushion(1.7, 6, 1, 0.4), i % 2 ? CREAM : coat, -4.4 + i * 1.76, -2.4, 4.2)), p(ball(4.6, 16), 0xe6c09a, 0, 16.6, 0), ...[-1, 1].map(s => p(ball(0.8, 7), DARK, s * 1.7, 17, 4.3, { sz: 0.5 })), rod([-1.5, 14.4, 4.3], [1.5, 14.4, 4.3], 0.35, 0x8a4a38)], SHINY));
    hung(body, smooth(`${key}.hat`, () => helmet(plume), SHINY), 0, 18.4, 0);
    const legs = [-1, 1].map(s => { const g = group(root, s * 3, 11, 0); g.add(smooth(`tin.leg`, () => [p(cyl(1.9, 1.6, 8, 8), 0xe6c09a, 0, -4, 0), p(cushion(4, 3.4, 7, 1.2), 0x6a4028, 0, -9.3, 1)])); return g; }); root.scale.setScalar(scale); return { root, body, legs };
}
const wheelOf = (r, w, key = 'tin.wheel') => smooth(key, () => [p(ring(r - 1.3, 1.5, 24), BARK, 0, 0, 0, { ry: Math.PI / 2 }), ...many(4, k => p(cushion(w * 0.5, r * 1.8, 1.6, 0.4), PEG, 0, 0, 0, { rx: k * Math.PI / 4 })), p(cyl(2.4, 2.4, w * 1.2, 10), TIN2, 0, 0, 0, side)]);
const wheels = (root, list, r, w) => list.map(([x, z]) => Object.assign(hung(root, wheelOf(r, w, `tin.wheel${r}`), x, r, z), { r }));
let caps = 0;
const shield = (parent, r, x, y, z, i = caps++) => { const m = hung(parent, cap(r, i), x, y, z); m.rotation.x = Math.PI / 2; return m; };
const FOE = {
    legion() { const m = tin('legion'); shield(m.body, 9, -4, 5, 8, Math.random() < 0.7 ? 0 : 2); const arm = hung(m.body, smooth('legion.pilum', () => [p(cyl(0.7, 0.7, 34, 7), MATCH, 8, 10, 2), p(new THREE.ConeGeometry(1.6, 6, 8), STEEL, 8, 30, 2), p(ball(2, 8), 0xe6c09a, 8, 6, 2)])); arm.rotation.x = 0.16; return { ...m, high: 46 }; },
    scout() { const m = tin('scout', { coat: 0xd0a050, plume: 0xd0a050, scale: 0.86 }); shield(m.body, 5.4, -6, 6, 5, 2); m.body.add(smooth('scout.bag', () => [p(cushion(4, 14, 4, 1.6), BARK, 3, 9, -6, { rz: -0.3 }), ...[0, 1, 2].map(i => rod([2 + i, 12, -6], [5 + i * 2, 26, -7], 0.5, MATCH))])); return { ...m, high: 40 }; },
    tortoise() { // six men under one roof of caps
        const root = new THREE.Group(), body = group(root); const legs = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const g = group(root, (i % 2 ? 11 : -11) + s * 3, 10, (Math.floor(i / 2) - 1) * 15); g.add(smooth('tin.leg2', () => [p(cyl(1.9, 1.6, 7, 8), 0xe6c09a, 0, -3.5, 0), p(cushion(4, 3.4, 7, 1.2), 0x6a4028, 0, -8.3, 1)])); legs.push(g); }
        body.add(smooth('tortoise.roof', () => [...many(3, j => many(2, i => capParts(12.6, (i + j) % 3 === 1 ? 2 : 0, i ? 11 : -11, 31 + (j === 1 ? 1.5 : 0), (j - 1) * 17, { rx: 0.1 * (1 - j), rz: i ? -0.12 : 0.12 }))), ...many(2, i => capParts(11.4, i * 2, i ? 11.5 : -11.5, 19, 28, { rx: Math.PI / 2 })), ...many(3, j => [-1, 1].map(s => capParts(10.4, j === 1 ? 2 : 0, s * 24, 20, (j - 1) * 17, { ry: s * Math.PI / 2, rx: Math.PI / 2 }))).flat(), ...many(2, i => p(cushion(18, 16, 8, 3), RED, i ? 11 : -11, 18, -22)), ...[-9, 2, 12].map(x => rod([x, 24, 20], [x * 1.1, 29, 46], 0.7, MATCH)), ...[-9, 2, 12].map(x => p(new THREE.ConeGeometry(1.5, 5, 7), STEEL, x * 1.13, 29.6, 48, { rx: Math.PI / 2 }))], SHINY)); return { root, body, legs, lift: 0, high: 52 };
    },
    signifer() { const m = tin('signifer', { plume: GOLD }); m.body.add(smooth('signifer.fur', () => [p(ball(6.4, 14), 0xc8a060, 0, 19, -1.4, { sy: 0.9 }), ...[-1, 1].map(s => p(ball(2, 8), 0xa87c40, s * 4.4, 24, 0)), p(cushion(13, 12, 3, 1.4), 0xc8a060, 0, 8, -5)], { roughness: 0.95 })); const flag = hung(m.body, smooth('signifer.flag', () => [p(cyl(0.9, 0.9, 62, 8), GOLD, 8, 22, 3), p(cushion(20, 16, 0.8, 0.3), RED, 8, 40, 3.6), p(cushion(20.6, 2, 1, 0.3), GOLD, 8, 32.6, 3.6), rod([-3, 48.6, 3.6], [19, 48.6, 3.6], 0.9, GOLD), p(ball(3, 10), GOLD, 8, 56, 3), ...[-1, 1].map(s => p(tube([[8, 56, 3], [8 + s * 7, 61, 3], [8 + s * 12, 58, 3]], 1.3, 8, 7), GOLD)), p(ball(1.6, 8), GOLD, 8, 60, 4.6), ...many(3, i => p(cushion(3, 6, 1.2, 0.4), CREAM, 3 + i * 5, 41, 4.2))], SHINY)); return { ...m, flag, high: 78 }; },
    onager() { // a catapult of clothes pegs, pushed by two
        const root = new THREE.Group(), body = group(root); body.add(smooth('onager.frame', () => [...[-1, 1].flatMap(s => [p(cushion(4, 6, 52, 1.4), PEG, s * 12, 13, 0), rod([s * 12, 15, 8], [s * 12, 36, 16], 2, PEG), rod([s * 12, 15, 24], [s * 12, 36, 16], 2, PEG)]), rod([-14, 36, 16], [14, 36, 16], 2.6, RED), ...[-20, 20].map(z => p(cyl(1.7, 1.7, 36, 8), TIN2, 0, 11, z, side)), ...many(6, k => p(ring(5, 0.9, 16), TIN, -5 + k * 2, 15, -2, { ry: Math.PI / 2 }))]));
        const arm = group(body, 0, 15, -2); arm.add(smooth('onager.arm', () => [p(cushion(4, 3, 40, 1.2), PEG, 0, 0, -18), ...capParts(8, 2, 0, 2, -38, { rx: Math.PI })], { metalness: 0.15 })); const load = hung(arm, stone(), 0, 7, -38); const men = [-1, 1].map(s => { const m = tin('legion'); m.root.scale.setScalar(0.8); m.root.position.set(s * 9, 0, -38); root.add(m.root); return m; }), rolls = wheels(root, [[-18, 20], [18, 20], [-18, -20], [18, -20]], 11, 5);
        return { root, body, legs: men.flatMap(m => m.legs), lift: 0, high: 56, rolls, pose(t, f) { const k = f.aims > 0 ? 1 - f.aims / 60 : 0; arm.rotation.x = f.aims > 0 ? 0.2 - 0.14 * k : (f.threw = Math.max(0, (f.threw ?? 0) - 0.03)) * 1.6 + 0.06; load.visible = f.aims > 0 || f.throws < 200; } };
    },
    ram() { // a pencil with an iron head under a roof of caps
        const root = new THREE.Group(), body = group(root); body.add(smooth('ram.shed', () => [...many(8, k => p(cyl(1.6, 1.6, 36, 7), PEG, (k % 2 ? 1 : -1) * 20, 26, -26 + Math.floor(k / 2) * 18)), ...[-1, 1].map(s => p(cushion(5, 5, 64, 1.5), PEG, s * 20, 13, 0)), rod([0, 56, -30], [0, 56, 30], 2, RED), ...[-30, 30].flatMap(z => [rod([-22, 42, z], [0, 57, z], 1.6, PEG), rod([22, 42, z], [0, 57, z], 1.6, PEG)]), ...many(4, j => [-1, 1].map(s => capParts(10.6, (j + (s > 0 ? 1 : 0)) % 2 ? 0 : 1, s * 11.4, 50.5, -25 + j * 16.6, { rz: -s * 0.6 }))).flat(), ...[-22, 22].map(z => p(cyl(1.8, 1.8, 48, 8), TIN2, 0, 11, z, side))], { metalness: 0.2 }));
        const beam = group(body, 0, 27, 0); beam.add(smooth('ram.pencil', () => [p(cyl(6, 6, 78, 6), 0xe8b020, 0, 0, 0, flat), p(cyl(6.2, 6.2, 6, 14), TIN, 0, 0, -39, flat), p(cyl(5.8, 5.8, 7, 14), 0xe89a9a, 0, 0, -45, flat), p(cyl(7.4, 7, 10, 14), TIN2, 0, 0, 41, flat), p(ball(7.4, 14), TIN2, 0, 0, 46), ...[-1, 1].map(s => p(tube([[s * 5, 4, 44], [s * 12, 4, 40], [s * 13, -3, 46], [s * 8, -5, 50]], 1.9, 12, 8), GOLD))], SHINY)); const rolls = wheels(root, [[-25, 22], [25, 22], [-25, -22], [25, -22]], 11, 5), men = [-1, 1].map(s => { const m = tin('legion'); m.root.scale.setScalar(0.8); m.root.position.set(s * 9, 0, -14); root.add(m.root); return m; });
        return { root, body, legs: men.flatMap(m => m.legs), lift: 0, high: 76, rolls, pose(t) { beam.position.z = 5 * Math.sin(t * 0.05); } };
    },
    rider() { // on a horse made of clothes pegs
        const root = new THREE.Group(), body = group(root, 0, 20, 0); body.add(smooth('rider.horse', () => [p(cushion(10, 9, 30, 3), PEG, 0, 4, 0), p(cushion(6, 20, 8, 2.4), PEG, 0, 14, 15, { rx: 0.5 }), p(cushion(6, 7, 14, 2.4), PEG, 0, 24, 23, { rx: 0.35 }), ...[-1, 1].flatMap(s => [p(new THREE.ConeGeometry(1.5, 5, 7), PEG, s * 2, 29.6, 18), p(ball(1, 7), DARK, s * 3.1, 25, 24)]), ...many(5, i => p(ball(2.4, 7), 0x7a3a20, 0, 25 - i * 4, 13 - i * 2.4)), p(tube([[0, 6, -14], [0, 2, -22], [0, -8, -24]], 1.9, 8, 7), 0x7a3a20), p(ring(3.4, 1, 14), TIN, 0, 5, 0, { ry: Math.PI / 2, s: 1.6 }), p(cushion(12, 3, 12, 1.2), RED, 0, 8.6, -2)])); const man = tin('rider', { coat: 0x7a2a5a, plume: CREAM }); man.root.scale.setScalar(0.86); man.root.position.set(0, -2, -2); body.add(man.root); man.legs.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * 0.7; }); shield(man.body, 7.4, -8, 6, 3, 1).rotation.set(0, 0, Math.PI / 2); man.body.add(smooth('rider.lance', () => [p(cyl(0.9, 0.9, 50, 7), MATCH, 8, 8, 14, flat), p(new THREE.ConeGeometry(1.8, 7, 8), STEEL, 8, 8, 42, flat)]));
        const legs = [[-4, 11], [4, 11], [4, -11], [-4, -11]].map(([x, z]) => { const g = group(root, x, 20, z); g.add(smooth('rider.leg', () => [p(cushion(3, 19, 4, 1), PEG, 0, -9, 0), p(cushion(3.6, 3, 5, 1), DARK, 0, -18.4, 0.6)])); return g; }); return { root, body, legs, lift: 20, high: 66 };
    },
    eagle() { // folded paper, with the legion's sign
        const root = new THREE.Group(), body = group(root, 0, 92, 0), tri = (list, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); g.computeVertexNormals(); return p(g, color); }, WHITE = 0xfbf7ea, FOLD = 0xe0d8c2;
        body.add(smooth('eagle.body', () => [tri([[0, 0, 26], [-3, 5, -10], [3, 5, -10]], WHITE), tri([[0, 0, 26], [3, 5, -10], [0, -7, -12]], FOLD), tri([[0, 0, 26], [0, -7, -12], [-3, 5, -10]], WHITE), tri([[0, 2, -8], [-11, 6, -26], [0, 3, -22]], FOLD), tri([[0, 2, -8], [0, 3, -22], [11, 6, -26]], WHITE), tri([[0, 1, 24], [-2.6, 7, 17], [2.6, 7, 17]], GOLD), tri([[0, 1, 31], [-1.6, 4, 23], [1.6, 4, 23]], 0xe08a20)]));
        const wings = [-1, 1].map(s => { const g = group(body, s * 1.5, 4, 0); g.add(smooth(`eagle.wing${s}`, () => [tri([[0, 0, 12], [s * 24, 4, 2], [0, 0, -9]], WHITE), tri([[s * 24, 4, 2], [s * 41, 1, -12], [0, 0, -9]], FOLD), tri([[s * 9, 1.8, 4], [s * 20, 3.8, 0], [s * 11, 1.6, -4]], RED)])); return g; }); return { root, body, legs: [], lift: 92, high: 118, pose(t) { const k = Math.sin(t * 0.12); wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * 0.38 * k; }); } };
    },
};
export const foeModel = kind => { const m = FOE[kind](); return { lift: 11, rolls: [], ...m }; };

// --- The Great Tortoise ---
export function greatTortoise() {
    const root = new THREE.Group(), body = group(root, 0, 30, 0), R = 58;
    body.add(smooth('great.deck', () => [p(cyl(46, 50, 9, 36), PEG, 0, 0, 0), ...many(18, i => { const a = i / 18 * TAU; return p(cushion(5, 13, 3, 1), i % 2 ? RED : GOLD, Math.sin(a) * 48, 0, Math.cos(a) * 48, { ry: a }); }), ...[-1, 1].map(s => p(cushion(7, 7, 88, 2), BARK, s * 26, -8, 0))], { metalness: 0.12 }));
    const reels = [[-34, 32], [34, 32], [-34, -32], [34, -32]].map(([x, z], i) => { const g = group(root, x, 20, z); g.add(smooth(`great.reel${i % 2}`, () => [p(cyl(13, 13, 15, 24), i % 2 ? WOAD : RED, 0, 0, 0, side), ...many(7, k => p(ring(13.2, 0.9, 26), i % 2 ? 0x5f8fd0 : 0xd8503f, -6 + k * 2, 0, 0, { ry: Math.PI / 2 })), ...[-1, 1].flatMap(s => [p(cyl(20, 20, 4, 30), PEG, s * 9.6, 0, 0, side), p(ring(17, 0.8, 28), BARK, s * 11.8, 0, 0, { ry: Math.PI / 2 }), p(cyl(4, 4, 1, 14), DARK, s * 12, 0, 0, side)])])); g.r = 20; return g; });
    // The shell: rows of caps on a dome, in two halves that open
    const shell = [-1, 1].map(s => { const g = group(body, s * 50, 4, 0); g.add(smooth(`great.shell${s}`, () => [...many(4, j => { const up = 0.16 + j * 0.37, n = [9, 7, 5, 2][j], q = Math.cos(up) * R, y = Math.sin(up) * 44; return many(n, i => { const a = (i + 0.5) / n * Math.PI, x = Math.sin(a) * q * s, z = Math.cos(a) * q; return capParts([11.6, 11.6, 11, 10][j], (i + j) % 4 === 1 ? 2 : (i + j) % 7 === 3 ? 4 : 0, x - s * 50, y, z, { ry: Math.atan2(x, z), rx: Math.PI / 2 - up }); }); })], SHINY)); return g; });
    const inside = group(body), crew = []; inside.add(smooth('great.works', () => [p(cyl(20, 24, 18, 20), 0x8a6844, 0, 12, 0), p(cyl(40, 40, 2, 30), 0xc8a468, 0, 5, 0), ...many(8, i => p(cushion(9, 7, 7, 1.6), i % 2 ? 0xb8402c : PEG, Math.sin(i * TAU / 8) * 31, 9, Math.cos(i * TAU / 8) * 31, { ry: i }))]));
    const pegs = [0, 1, 2].map(i => { const a = i * TAU / 3, g = group(body, Math.sin(a) * 27, 14, Math.cos(a) * 27); g.rotation.y = a; g.add(smooth('great.peg', () => [...[-1, 1].map(s => p(cushion(5, 4, 34, 1.4), PEG, 0, 3 + s * 3.4, 4, { rx: s * 0.1 })), ...many(4, k => p(ring(4.6, 0.9, 14), TIN, -3 + k * 2, 3, 0, { ry: Math.PI / 2 })), p(cyl(3, 4, 12, 10), BARK, 0, -6, 0)])); return g; });
    const perch = group(body, 0, 44, 0), legate = tin('legate', { coat: RED, plume: RED, scale: 1.35 }); perch.add(smooth('great.perch', () => [p(cyl(13, 9, 9, 18), GOLD, 0, 1, 0), p(ring(13, 1.5, 24), RED, 0, 6, 0, flat)], SHINY), legate.root); legate.root.position.y = 4;
    legate.body.add(smooth('legate.cape', () => [p(cushion(15, 20, 2.4, 1), 0x8a1a1a, 0, 1, -6.4, { rx: 0.2 }), ...many(7, i => p(cushion(1.8, 8, 2, 0.7), RED, (i - 3) * 2.2, 27.5 - Math.abs(i - 3) * 1.1, 0, { rz: -(i - 3) * 0.16 })), p(ring(6.2, 0.9), GOLD, 0, 9, 0, { ...flat, sy: 0.8 }), ...[-1, 1].map(s => p(ball(2, 9), 0xe8b0a0, s * 2.6, 15, 3.6, { sz: 0.4 })), rod([-3.4, 19, 4.2], [-0.8, 18.2, 4.8], 0.5, DARK), rod([3.4, 19, 4.2], [0.8, 18.2, 4.8], 0.5, DARK)], SHINY)); const baton = hung(legate.body, smooth('legate.baton', () => [rod([8, 8, 2], [14, 20, 8], 1, GOLD), p(ball(2.2, 9), GOLD, 14.4, 21, 8.4)], SHINY));
    for (let i = 0; i < 4; i++) { const m = tin('legion'), a = (i + 0.5) * TAU / 4; m.root.scale.setScalar(0.8); m.root.position.set(Math.sin(a) * 34, 6, Math.cos(a) * 34); m.root.rotation.y = a; inside.add(m.root); crew.push(m); }
    return { root, body, reels, shell, inside, pegs, legate, baton, crew, high: 128 };
}
export function appleNet() {
    const root = new THREE.Group(), net = hung(root, smooth('net', () => [...many(8, i => { const a = i / 8 * TAU; return p(tube([[0, 30, 0], [Math.sin(a) * 20, 16, Math.cos(a) * 20], [Math.sin(a) * 24, 0, Math.cos(a) * 24], [Math.sin(a) * 12, -14, Math.cos(a) * 12], [0, -18, 0]], 0.7, 16, 5), ROPE); }), ...[[20, 14], [24, 0], [15, -12]].map(([r, y]) => p(ring(r, 0.7, 28), ROPE, 0, y, 0, flat)), rod([0, 30, 0], [0, 64, 0], 1, ROPE)])), apples = hung(root, smooth('apples', () => many(17, i => { const y = -12 + Math.floor(i / 6) * 11, a = i * 2.1, r = i % 6 ? 13 : 2; return [p(ball(7.6, 14), [0xc8281e, 0xe0a030, 0xb83420][i % 3], Math.sin(a) * r, y, Math.cos(a) * r, { sy: 0.9 }), p(cyl(0.5, 0.5, 4, 5), BARK, Math.sin(a) * r, y + 8, Math.cos(a) * r)]; }), { roughness: 0.3 })); return { root, net, apples };
}
export const apple = i => smooth(`apple${i % 3}`, () => [p(ball(7.6, 14), [0xc8281e, 0xe0a030, 0xb83420][i % 3], 0, 0, 0, { sy: 0.9 }), p(cyl(0.5, 0.5, 4, 5), BARK, 0, 8, 0), p(ball(2.4, 7), MOSS, 2, 9, 0, { sy: 0.3 })], { roughness: 0.3 });

// --- Price tags ---
export function acornCoin(c, m) { c.save(); c.translate(m - 50, 178); c.fillStyle = '#c98a34'; c.beginPath(); c.ellipse(0, 7, 15, 20, 0, 0, TAU); c.fill(); c.fillStyle = '#7a5a30'; c.beginPath(); c.ellipse(0, -7, 19, 12, 0, 0, TAU); c.fill(); c.fillRect(-2.5, -26, 5, 12); c.restore(); }
export const TAG_ICONS = {
    sling(c, m) { c.lineWidth = 9; c.beginPath(); c.moveTo(m - 40, 122); c.quadraticCurveTo(m - 30, 52, m + 22, 56); c.moveTo(m - 30, 126); c.quadraticCurveTo(m - 6, 82, m + 26, 74); c.stroke(); c.beginPath(); c.arc(m + 34, 62, 18, 0, TAU); c.fill(); },
    husk(c, m) { c.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, r = i % 2 ? 24 : 48; c.lineTo(m + Math.cos(a) * r, 86 + Math.sin(a) * r); } c.fill(); },
    hive(c, m) { for (let i = 0; i < 5; i++) { const w = [22, 36, 44, 46, 42][i]; c.beginPath(); c.roundRect(m - w, 42 + i * 18, w * 2, 15, 7); c.fill(); } c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(m, 112, 11, 0, TAU); c.fill(); },
    ring(c, m) { for (const [x, h] of [[-38, 56], [-4, 66], [30, 56]]) { c.beginPath(); c.roundRect(m + x - 10, 128 - h, 24, h, 6); c.fill(); } c.beginPath(); c.roundRect(m - 54, 48, 74, 16, 6); c.fill(); },
    stag(c, m) { c.lineWidth = 8; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m + s * 8, 90); c.quadraticCurveTo(m + s * 46, 78, m + s * 36, 36); c.moveTo(m + s * 32, 72); c.lineTo(m + s * 58, 56); c.moveTo(m + s * 20, 84); c.lineTo(m + s * 18, 52); c.stroke(); } c.beginPath(); c.moveTo(m - 19, 88); c.lineTo(m + 19, 88); c.lineTo(m + 8, 132); c.lineTo(m - 8, 132); c.fill(); },
    sell(c, m) { c.lineWidth = 12; c.beginPath(); c.moveTo(m - 30, 56); c.lineTo(m + 30, 116); c.moveTo(m + 30, 56); c.lineTo(m - 30, 116); c.stroke(); },
    forge(c, m) { c.beginPath(); c.roundRect(m - 52, 74, 104, 20, 6); c.fill(); c.beginPath(); c.moveTo(m - 24, 94); c.lineTo(m + 24, 94); c.lineTo(m + 36, 130); c.lineTo(m - 36, 130); c.fill(); c.save(); c.translate(m + 4, 54); c.rotate(-0.5); c.fillRect(-4, -8, 50, 9); c.fillRect(-24, -18, 24, 28); c.restore(); },
};
/** A banner of woven wool with the sign of the fort. */
export const bannerMap = (ground = '#2f5a94', ink = '#f6e8c4') => canvasTexture(128, 256, (c, w, h) => { c.fillStyle = ground; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.8); c.lineTo(w / 2, h); c.lineTo(0, h * 0.8); c.fill(); c.strokeStyle = c.fillStyle = ink; c.lineWidth = 7; triskele(c, w / 2, h * 0.4, 50); c.fillRect(0, 10, w, 7); c.fillStyle = 'rgba(0,0,0,0.06)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.6); });
