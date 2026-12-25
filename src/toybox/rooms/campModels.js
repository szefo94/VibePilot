/**
 * What moves in the scout camp. Models only, origins on the ground with +z ahead unless said otherwise; campPlay.js and campBonfiend.js
 * say what they do.
 *
 *   engine        Florian the fire engine: { root, body, wheels, beacons, gun, turn, tank(share), ladder(k, yaw), tip }. `gun`: the cannon on his
 *                 cab, turned by the vehicle; tank shows the water in the glass drum on his back; ladder: 0 folded … 1 all the way up, turned to yaw;
 *                 tip: the group at its upper end
 *   bonfiend      the campfire that got up: { root, body, flames, face, eyes, brows, mouth, arms, legs, crown }, his feet at the origin, 100 tall.
 *                 dance(t, wild) moves his flames
 *   spark(i)      a spark on two legs: { root, body, eyes, tail }
 *   flame, glow   the shape of a flame, 1 tall, and of the light on the ground round it, for the many (campPlay.js draws them instanced)
 *   tent(i)       { root, canvas, poles, lamp }: canvas can go, the poles stay
 *   scout(i)      { root, legs, arms, bucket, water, potato }
 *   pile, embers  a stack of wood { root, logs }; a small campfire { root, fire }
 *   brand         a burning branch, thrown
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { bake, profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, RED = 0xd8322a, DEEP = 0xa82420, WHITE = 0xfdf6ea, YELLOW = 0xf7c02c, DARK = 0x2a2e35, RUBBER = 0x26282b, STEEL = 0xb9c2cc, GLASS = 0x9fd0de, BLUE = 0x3a7af0, WOOD = 0x8a5a36, BARK = 0x5e3d28, END = 0xe0b880, COAL = 0x1f1a1c, SKIN = 0xf2c49c, KHAKI = 0xb9a468;
/** The ladder: where it turns, how long folded and all the way out, how steep it stands. */
export const LADDER = Object.freeze({ up: 42, back: -16, short: 58, long: 158, steep: 1.2 }), GUN = Object.freeze({ up: 57, ahead: 17, long: 17 });
export const SCARVES = Object.freeze([0xe8503f, 0x3a8ad0, 0xf0b030, 0x4aa860, 0x9a62c8]);
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`camp.${key}`, build); m.material.emissive.setHex(emissive); Object.assign(m.material, { flatShading: false, roughness: 0.6, metalness: 0.03, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const group = (parent, x = 0, y = 0, z = 0) => hung(parent, new THREE.Group(), x, y, z);

// --- Florian ------------------------------------------------------------------------------------------------------------------
const wheel = (r, w) => smooth('wheel', () => [
    p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 12, 28), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.62, r * 0.62, w * 0.7, 20), WHITE, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(r * 0.26, r * 0.26, w * 0.86, 14), RED, 0, 0, 0, { rz: Math.PI / 2 }),
    ...Array.from({ length: 16 }, (_, k) => { const a = k / 16 * TAU; return p(cushion(w * 0.96, r * 0.16, r * 0.1, 0.6), 0x15171a, 0, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, { rx: a }); }),
], { roughness: 0.85 });
const rungs = (long, wide, gap = 9) => [...[-1, 1].map(s => p(cushion(2.4, 4.2, long, 1), 0xe9edf0, s * wide, 0, long / 2)), ...Array.from({ length: Math.floor(long / gap) }, (_, k) => p(cyl(1, 1, wide * 2, 8), STEEL, 0, 0, (k + 0.6) * gap, { rz: Math.PI / 2 }))];

export function engine() {
    const root = new THREE.Group(), body = group(root);
    body.add(smooth('engine', () => [
        p(cushion(29, 8, 74, 2.6), DARK, 0, 13, -1), p(cushion(33, 5, 6, 2.2), WHITE, 0, 12, 37), p(cushion(33, 4, 74, 1.6), WHITE, 0, 18.5, -1),
        // The cab: a round forehead, a wide windscreen, a grille that smiles
        p(cushion(33, 15, 27, 5, 0.6), RED, 0, 26, 22), p(cushion(31, 17, 24, 5, 0.4), RED, 0, 39, 20), p(cushion(28, 11, 4, 2.2), GLASS, 0, 40, 31, { rx: -0.1 }), p(cushion(32, 9.5, 14, 2.4), GLASS, 0, 40, 21), p(cushion(33, 4.5, 27, 2.2, 0.6), WHITE, 0, 49.5, 20),
        p(cushion(18, 6, 2, 1.6), DARK, 0, 23, 35.4), ...[-6, -2, 2, 6].map(x => p(cushion(1.3, 4.6, 2.2, 0.5), STEEL, x, 23, 35.8)), p(tube([[-8, 19.6, 36], [0, 18, 36.6], [8, 19.6, 36]], 0.9, 10, 6), STEEL),
        ...[-1, 1].flatMap(s => [p(cyl(4, 4, 2.4, 20), 0xfff6d2, s * 12, 26, 35.4, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(4.2, 0.9, 8, 20), STEEL, s * 12, 26, 36.2), p(ball(1.7, 10), DARK, s * 11.4, 26, 36.8, { sz: 0.4 }), p(cushion(3, 7, 1.8, 0.8), DARK, s * 20, 39, 29), p(cushion(5, 1.1, 1.1, 0.4), DARK, s * 17.6, 41, 29),
            p(cushion(8, 5, 18, 2.4), DEEP, s * 14.6, 20.6, 22), p(cushion(8, 5, 18, 2.4), DEEP, s * 14.6, 20.6, -23),
            // Lockers with a yellow line, a rolled-up hose, an axe
            p(cushion(3, 14, 22, 1.4), RED, s * 15.4, 28, -5), p(cushion(3.6, 2.2, 45, 0.8), YELLOW, s * 15.6, 22.4, -14), p(new THREE.TorusGeometry(4.6, 1.5, 8, 20), WHITE, s * 17.2, 29.4, -10, { ry: Math.PI / 2 }), p(ball(2.2, 10), YELLOW, s * 17.4, 29.4, -10, { sx: 0.5 }), p(cushion(1, 12, 1.4, 0.4), WOOD, s * 17.2, 29, 2), p(cushion(1, 4, 5, 0.6), STEEL, s * 17.4, 34, 3)]),
        // Behind: the bed the glass drum lies in, and his name plate
        p(cushion(33, 11, 34, 3), RED, 0, 24, -21), p(cushion(33, 14, 3.4, 1.4), WHITE, 0, 27, -38), p(cushion(12, 6, 1.4, 1), YELLOW, 0, 26, -40), ...[-11, 11].map(x => p(cushion(6, 4, 1.6, 0.8), 0xff5a48, x, 22, -40)), p(cyl(7, 8, 4, 22), STEEL, 0, LADDER.up - 4, LADDER.back),
        ...[-34, -6].map(z => p(new THREE.TorusGeometry(12.6, 1.6, 8, 26), STEEL, 0, 32, z)),
    ], { metalness: 0.08, roughness: 0.42 }));
    // The tank: glass, and in it as much water as there is
    const glass = hung(body, smooth('engine.glass', () => [p(cyl(12, 12, 32, 26), 0xd8f2fa, 0, 0, 0, { rx: Math.PI / 2 })], { transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false }), 0, 32, -20), water = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 30), new THREE.MeshStandardMaterial({ color: 0x2f9be8, emissive: 0x0c3a60, roughness: 0.1 })); glass.castShadow = false; glass.renderOrder = 2; water.userData.noHit = true; hung(body, water, 0, 32, -20);
    const beacons = [-1, 1].map(s => { const m = hung(body, smooth('engine.beacon', () => [p(cyl(2.6, 2.8, 4.6, 14), BLUE), p(ball(2.6, 12), BLUE, 0, 2.4, 0, { sy: 0.6 })], { emissive: 0x2060ff, roughness: 0.3 }), s * 11, 54, 22); m.castShadow = false; return m; });
    const gun = group(body, 0, GUN.up, GUN.ahead); gun.rotation.order = 'YXZ'; body.add(smooth('engine.stand', () => [p(cyl(4, 5, 6, 18), STEEL, 0, GUN.up - 4, GUN.ahead)]));
    gun.add(smooth('engine.gun', () => [p(ball(4.2, 16), DEEP), p(cyl(1.9, 2.6, GUN.long, 16), 0xe2b04a, 0, 0, GUN.long / 2, { rx: Math.PI / 2 }), p(cyl(3, 2.2, 3.4, 16), RED, 0, 0, GUN.long, { rx: Math.PI / 2 }), p(cushion(7, 5, 6, 1.8), DARK, 0, 1, -3.4)], { metalness: 0.3, roughness: 0.3 }));
    // The ladder: three lengths, one in the other
    const turn = group(body, 0, LADDER.up, LADDER.back), lift = group(turn), parts = [10, 8, 6].map((w, i) => { const g = group(lift, 0, 2 + i * 1.5, 0); g.add(smooth(`engine.ladder${i}`, () => rungs(LADDER.short, w), { metalness: 0.2, roughness: 0.4 })); return g; }), tip = group(parts[2], 0, 0, LADDER.short);
    turn.add(smooth('engine.turntable', () => [p(cyl(9, 9, 3, 24), DARK), p(cushion(23, 7, 9, 2), DEEP, 0, 3, -2)])); tip.add(smooth('engine.cage', () => [p(cushion(17, 2, 11, 0.8), STEEL, 0, -1, 3), p(cushion(17, 1.6, 1.6, 0.7), YELLOW, 0, 8, 8), ...[-1, 1].flatMap(s => [p(cyl(0.9, 0.9, 10, 8), YELLOW, s * 7.8, 3.4, 8), p(cushion(1.6, 1.6, 11, 0.7), YELLOW, s * 7.8, 8, 3)]), p(cyl(1.6, 2.2, 12, 14), 0xe2b04a, 0, 7, 11, { rx: Math.PI / 2 - 0.2 })]));
    return {
        root, body, beacons, gun, turn, tip, wheels: [[-14, 22], [14, 22], [-14, -23], [14, -23]].map(([x, z]) => Object.assign(hung(root, wheel(11.5, 8.5), x, 11.5, z), { r: 11.5 })),
        tank(k) { const h = Math.max(0.02, k) * 21, y = h - 10.5, half = Math.sqrt(Math.max(1, 11.4 * 11.4 - Math.min(y * y, 100))); water.visible = k > 0.01; water.scale.set(2 * Math.max(half, k > 0.5 ? 10.6 : half) * 0.94, h, 1); water.position.y = 32 - 10.5 + h / 2; },
        ladder(k, yaw) { const rise = Math.min(1, k * 1.6), out = Math.max(0, (k - 0.35) / 0.65) * (LADDER.long - LADDER.short) / 2; turn.rotation.y = yaw * rise; lift.rotation.x = -LADDER.steep * rise; parts.forEach((g, i) => { g.position.z = i * out; }); },
    };
}

// --- Fire -----------------------------------------------------------------------------------------------------------------------
/** A tongue of fire, its foot at the origin: yellow below, red at the tip, leaning over a little. */
export function tongue(r, h, lean = 0, low = 0xffe25a, high = 0xf0401a, n = 12) {
    const g = new THREE.LatheGeometry([[0.02, 0], [0.62, 0.02], [0.95, 0.16], [1, 0.3], [0.8, 0.5], [0.46, 0.72], [0.18, 0.9], [0, 1]].map(([x, y]) => new THREE.Vector2(x * r, y * h)), n), P = g.attributes.position, c = new Float32Array(P.count * 3), a = new THREE.Color(low), b = new THREE.Color(high), q = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const k = P.getY(i) / h; P.setX(i, P.getX(i) + lean * h * k * k + r * 0.12 * Math.sin(k * 7)); q.copy(a).lerp(b, Math.min(1, k * 1.15)); c.set([q.r, q.g, q.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const burning = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
const shapes = {}; const keep = (key, make) => (shapes[key] ??= make());
const fire = (key, make, o) => { const m = new THREE.Mesh(keep(key, make), burning(o)); m.userData.noHit = true; return m; };
export const flame = () => keep('flame', () => bake([[0, 0, 1, 0.12], [0.34, 0.1, 0.6, 0.35], [-0.32, -0.12, 0.72, -0.3], [0.05, 0.34, 0.5, -0.1], [-0.06, -0.36, 0.56, 0.2]].map(([x, z, h, lean]) => ({ geo: tongue(0.17 * h + 0.05, h, lean, 0xffe46a, 0xf4501c, 6), color: null, t: { x, z } }))));
export const flameLook = () => burning(), glowLook = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
export const glow = () => keep('glow', () => { const g = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), n = g.attributes.position.count, c = new Float32Array(n * 3); c.set([1, 0.42, 0.1]); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }); // bright in the middle, nothing at the rim
const log = (r, l, c = BARK, t = {}) => [p(cyl(r, r, l, 12), c, t.x, t.y, t.z, t), p(cyl(r * 0.86, r * 0.86, l + 0.8, 12), END, t.x, t.y, t.z, t)];

export function bonfiend() {
    const root = new THREE.Group(), body = group(root, 0, 16, 0), flames = [];
    const legs = [-1, 1].map(s => { const g = group(root, s * 11, 18, 0); g.add(smooth('fiend.leg', () => [...log(5, 20, BARK, { y: -8 }), p(cushion(13, 6, 18, 2.6), BARK, 0, -15.5, 3), p(cushion(9, 1.4, 12, 0.6), 0xff8a30, 0, -12.2, 3)], { roughness: 0.9 })); return g; });
    // Logs leant together for a coat, stones for a belt
    body.add(smooth('fiend.logs', () => [...Array.from({ length: 9 }, (_, k) => { const a = k / 9 * TAU; return log(4.4, 34 + (k * 7) % 9, k % 2 ? BARK : WOOD, { x: Math.sin(a) * 17, y: 12, z: Math.cos(a) * 17, rx: -Math.cos(a) * 0.42, rz: Math.sin(a) * 0.42 }); }).flat(), ...Array.from({ length: 12 }, (_, k) => { const a = k / 12 * TAU; return p(ball(5.2, 10), [0x8a8a92, 0x74757e, 0x9c9a9c][k % 3], Math.sin(a) * 24, 0, Math.cos(a) * 24, { sy: 0.8, ry: a }); })], { roughness: 0.9, emissive: 0x240800 }));
    const add = (key, r, h, lean, x, z, o, low, high) => { const m = fire(key, () => tongue(r, h, lean, low, high, 18), o); m.position.set(x, 8, z); body.add(m); flames.push({ m, x, z, k: flames.length }); return m; };
    add('f0', 27, 84, 0.1, 0, -2, { transparent: true, opacity: 0.55, depthWrite: false }, 0xff8a28, 0xe02c12); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.5; add(`f1${k}`, 10, 48 + (k % 3) * 9, Math.sin(a) * 0.3, Math.sin(a) * 15, Math.cos(a) * 11 - 4, {}, 0xffa030, 0xe8361a); } add('f2', 21, 66, -0.08, 0, 1, {}, 0xffc83c, 0xff6a1e); add('f3', 14, 46, 0.05, 0, 9, {}, 0xfff2a0, 0xffb030);
    const face = group(body, 0, 33, 19);
    const eyes = [-1, 1].map(s => { const e = group(face, s * 8, 0, 1); e.add(smooth('fiend.eye', () => [p(ball(6, 18), 0xfffdf0, 0, 0, 0, { sz: 0.5 }), p(ball(3, 14), COAL, 0, 0, 2.2, { sz: 0.5 }), p(ball(1, 8), 0xffffff, 1, 1.4, 3.6)], { emissive: 0x6a5a40 })); return e; });
    const brows = [-1, 1].map(s => hung(face, smooth('fiend.brow', () => [p(cushion(14, 4.4, 5, 2), COAL)]), s * 8, 9, 2.4));
    const mouth = hung(face, smooth('fiend.mouth', () => [p(ball(7, 16), 0x5a1408, 0, 0, 0, { sz: 0.35 }), p(ball(3.8, 12), 0xff7a3a, 0, -3, 1.4, { sz: 0.35 })], { emissive: 0x200400 }), 0, -12, 1);
    const arms = [-1, 1].map(s => { const g = group(body, s * 21, 26, 2); g.add(smooth(`fiend.arm${s}`, () => [p(tube([[0, 0, 0], [s * 9, -5, 4], [s * 15, -4, 14], [s * 16, 2, 24]], 3, 16, 8), BARK), ...[-1, 0, 1].map(k => p(tube([[s * 16, 2, 23], [s * (16 + k * 4), 5, 30], [s * (16 + k * 5), 9, 33]], 1.5, 8, 6), BARK))], { roughness: 0.9 })); const f = fire('f4', () => tongue(5, 17, 0.1, 0xffd84a, 0xf2441c)); f.position.set(s * 16, 5, 25); g.add(f); flames.push({ m: f, x: s * 16, z: 25, k: 10 + s, y: 5 }); return g; });
    return { root, body, legs, face, eyes, brows, mouth, arms, flames, dance(t, wild = 1) { for (const { m, k } of flames) { const a = t * (0.11 + 0.013 * (k % 5)) + k * 1.9; m.scale.set(1 + 0.06 * wild * Math.sin(a * 1.3), 1 + 0.13 * wild * Math.sin(a) + 0.05 * wild * Math.sin(a * 2.7), 1 + 0.06 * wild * Math.cos(a)); m.rotation.y = 0.35 * Math.sin(a * 0.6); m.rotation.z = 0.05 * wild * Math.sin(a * 0.9); } } };
}
export function spark() {
    const root = new THREE.Group(), body = group(root, 0, 9, 0), tail = fire('spark', () => tongue(8.5, 25, 0.12, 0xfff0a0, 0xff5a1e, 14)); tail.position.y = -4; body.add(tail);
    const eyes = [-1, 1].map(s => hung(body, smooth('spark.eye', () => [p(ball(2.7, 12), 0xfffdf0, 0, 0, 0, { sz: 0.6 }), p(ball(1.4, 10), COAL, 0, 0, 1.3, { sz: 0.6 })], { emissive: 0x6a5a40 }), s * 3.2, 5, 7.4)); body.add(smooth('spark.feet', () => [...[-1, 1].map(s => p(cushion(4, 3, 7, 1.4), COAL, s * 4, -7.4, 1.4)), p(ball(1.8, 10), 0x5a1408, 0, 0.4, 8, { sz: 0.4 })])); return { root, body, eyes, tail };
}
export function brand() { const g = new THREE.Group(); g.add(smooth('brand', () => log(3, 26, BARK, { rx: Math.PI / 2 }))); const f = fire('brand', () => tongue(7, 24, 0.1, 0xffd84a, 0xf2441c)); f.position.z = 9; g.add(f); g.userData.noHit = true; return g; }
export function pile() {
    const root = new THREE.Group(), logs = []; for (let row = 0; row < 4; row++) for (let k = 0; k < 4 - row; k++) { const m = hung(root, smooth(`log${(row + k) % 2}`, () => log(7, 58, (row + k) % 2 ? BARK : 0x6e4a30, { rz: Math.PI / 2 }), { roughness: 0.9 }), 0, 8 + row * 11.6, (k - (3 - row) / 2) * 14.4); m.material = m.material.clone(); m.rotation.x = k * 0.7; logs.push(m); }
    root.add(smooth('pile.stakes', () => [-1, 1].flatMap(s => [-1, 1].map(q => p(cyl(2, 2, 38, 8), WOOD, s * 20, 17, q * 31))))); return { root, logs };
}
export function embers() {
    const root = new THREE.Group(); root.add(smooth('embers', () => [...Array.from({ length: 10 }, (_, k) => { const a = k / 10 * TAU; return p(ball(5.4, 10), [0x8a8a92, 0x74757e, 0x9c9a9c][k % 3], Math.sin(a) * 20, 2.6, Math.cos(a) * 20, { sy: 0.76, ry: a }); }), ...[0, 1, 2, 3].flatMap(k => log(3, 27, BARK, { x: Math.sin(k * 1.57) * 6, y: 7, z: Math.cos(k * 1.57) * 6, rx: 1.0, ry: k * 1.57, order: 'YXZ' }))], { roughness: 0.92 }));
    const f = group(root, 0, 4, 0); for (const [i, [r, h, lean, x, z]] of [[11, 42, 0.1, 0, 0], [7, 28, 0.25, 7, 4], [7, 30, -0.2, -7, 2], [6, 24, 0, 1, 8]].entries()) { const m = fire(`e${i}`, () => tongue(r, h, lean, 0xffe25a, 0xf0401a, 12)); m.position.set(x, 0, z); f.add(m); } return { root, fire: f };
}

// --- The camp --------------------------------------------------------------------------------------------------------------------
const CLOTH = [0x6f9a5a, 0xd8a04a, 0x5a8fb0, 0xc8705a, 0x8a7ab8];
/** A ridge tent, its door towards +z. */
export function tent(i) {
    const root = new THREE.Group(), c = CLOTH[i % 5], pale = new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.28).getHex(), W = 38, H = 60, L = 84;
    const canvas = smooth(`tent${i % 5}`, () => [...[-1, 1].flatMap(s => [p(cushion(3, Math.hypot(W, H) + 8, L, 1.2), c, s * W / 2, H / 2 + 1, 0, { rz: s * Math.atan2(W, H) }), p(cushion(3.4, 10, L + 1, 1.4), pale, s * (W - 2), 5, 0, { rz: s * 0.56 }), p(cushion(3.6, 9, L + 1, 1.4), pale, s * 7, H - 9, 0, { rz: s * 0.56 })]), p(profile([[-W, 0], [W, 0], [0, H]], 2.4), pale, 0, 1, -L / 2 + 4), p(profile([[-W, 0], [-9, 0], [0, H]], 2.4), pale, 0, 1, L / 2 - 4), p(profile([[W, 0], [9, 0], [0, H]], 2.4), pale, 0, 1, L / 2 - 4)], { roughness: 0.92 });
    canvas.material = canvas.material.clone(); root.add(canvas); const poles = smooth('tent.poles', () => [...[-1, 1].flatMap(z => [-1, 1].map(s => p(cyl(1.5, 1.7, 76, 8), WOOD, s * 17, 32, z * 38, { rz: s * 0.55 }))), p(cyl(1.5, 1.5, L, 8), WOOD, 0, H + 2, 0, { rx: Math.PI / 2 }), ...[-1, 1].flatMap(s => [-1, 1].map(z => p(cyl(0.5, 0.5, 62, 5), 0xe8dcc0, s * 41, 24, z * 40, { rz: s * 0.8 }))), ...[-1, 1].flatMap(s => [-1, 1].map(z => p(cyl(1, 1, 9, 6), WOOD, s * 62, 3, z * 40, { rz: s * -0.3 })))], { roughness: 0.9 }); root.add(poles);
    const lamp = hung(root, new THREE.Mesh(keep('lamp', () => new THREE.PlaneGeometry(17, 44)), new THREE.MeshBasicMaterial({ color: 0xffd88a })), 0, 23, L / 2 - 5.4); lamp.userData.noHit = true; return { root, canvas, poles, lamp };
}
export function scout(i = 0) {
    const root = new THREE.Group(), k = i % 5, scarf = SCARVES[k], hair = [0x5a3a22, 0x2c2420, 0xc8883a, 0x7a4a2a, 0xe0b860][k];
    root.add(smooth(`scout${k}`, () => [p(cushion(14, 16, 10, 4, 0.8), KHAKI, 0, 20), p(cushion(13, 6, 10, 2.6), 0x5a6a42, 0, 12.6), p(cushion(13.6, 1.8, 10.6, 0.8), 0x6a4426, 0, 15.6), p(ball(7.2, 18), SKIN, 0, 35), p(ball(7.5, 16), hair, 0, 36.6, -1.4, { sy: 0.92 }), p(cyl(12, 12, 1.4, 24), 0x8a7a4a, 0, 40.4, 0), p(cyl(5.4, 7, 6.4, 20), 0x8a7a4a, 0, 43.6, 0), p(cyl(7.1, 7.2, 1.6, 20), 0x5a3a22, 0, 41.6, 0), p(new THREE.TorusGeometry(5.6, 1.7, 8, 18), scarf, 0, 28, 0, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(4.4, 9, 4), scarf, 0, 23.6, 5, { rx: Math.PI, sz: 0.3 }), p(ball(1.5, 8), 0xe0b24a, 0, 27, 6), ...[-1, 1].flatMap(s => [p(ball(1.1, 8), COAL, s * 2.7, 35.4, 6.6), p(ball(1.5, 8), 0xf09a86, s * 4.2, 33, 5.8, { sz: 0.5 })]), p(tube([[-2, 32, 6.6], [0, 31.2, 7], [2, 32, 6.6]], 0.45, 8, 5), 0x8a3a2a)], { roughness: 0.8 }));
    const legs = [-1, 1].map(s => { const g = group(root, s * 3.6, 11, 0); g.add(smooth('scout.leg', () => [p(cyl(2.4, 2.2, 7, 10), SKIN, 0, -3.4), p(cyl(2.5, 2.4, 4, 10), 0xf4efe0, 0, -6.4), p(cushion(5.4, 4, 8.4, 1.7), 0x5a3a22, 0, -9, 1.4)])); return g; }), arms = [-1, 1].map(s => { const g = group(root, s * 8, 25, 0); g.add(smooth('scout.arm', () => [p(cyl(2.4, 2.4, 6, 10), KHAKI, 0, -2), p(cyl(1.9, 1.8, 6, 10), SKIN, 0, -7), p(ball(2.3, 10), SKIN, 0, -10.6)])); return g; });
    const bucket = group(arms[1], 0, -12, 1); bucket.add(smooth('bucket', () => [p(new THREE.CylinderGeometry(5.6, 4.2, 9, 18, 1, true), 0x8fa4b4, 0, -5), p(cyl(4.2, 4.2, 0.8, 18), 0x7a8c9a, 0, -9.3), p(new THREE.TorusGeometry(5.5, 0.6, 6, 18, Math.PI), STEEL, 0, -0.6)], { metalness: 0.25, roughness: 0.4 })); const water = hung(bucket, smooth('bucket.water', () => [p(cyl(5.2, 5.2, 0.8, 18), 0x4ab0f0)], { emissive: 0x0c3a60, roughness: 0.1 }), 0, -2, 0);
    const potato = group(arms[0], 0, -10, 2); potato.add(smooth('potato', () => [p(cyl(0.7, 0.7, 34, 6), WOOD, 0, 0, 15, { rx: Math.PI / 2 }), p(ball(4.2, 12), 0xd8a860, 0, 0, 31, { sx: 0.86, sz: 1.2 })])); potato.visible = false; return { root, legs, arms, bucket, water, potato };
}
