/**
 * The four captains and the lord of the raid under the World Tree, in their parts. Models only, about the origin on the ground with +z
 * ahead; raidBosses.js says what they do.
 *
 *   frost        { root, body, arms }: a lich put together out of ice-lolly sticks · lolly(i), iceBlock
 *   nightcap     { root, body, wings }: a bat in striped pyjamas, about his middle · candle
 *   rogal        { root, sway, torso, arm }: khan and rocking horse in one, croissants for horns · rocker(s): what he rocks on
 *   stove        { root, door, glow, arms }: a cast-iron stove on lion's feet · damper: the flap of one of his three pipes
 *   archimoth    { root, body, head, arms, wings }: 250 high · lantern: one of the three he has stolen · MOTH: his measures
 *   icicle, spark, moonshard   thrown shots (toys.js ownShot)
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, box, cyl, p } from '../models.js';
import { TAU, smooth as kit } from './spaceKit.js';

const DARK = 0x24222a, WHITE = 0xf0ece2, STEEL = 0xaab3bd, BRASS = 0xd8a843, STICK = 0xd9b27a, ICE = 0x9fd8f4, IRON = 0x2e3036, RED = 0xb8362e, CRUST = 0xc98a3c, HORSE = 0xc9b8a0;
const smooth = kit('raidboss'), torus = (r, t, n = 24, arc = TAU) => new THREE.TorusGeometry(r, t, 8, n, arc), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const both = fn => [-1, 1].flatMap(fn), ghost = m => { m.userData.noHit = true; return m; };
const stick = (a, b, w = 7) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), g = cushion(w, v.length() + w, 2.4, 1.1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); return p(g, STICK, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };

export function frost() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    body.add(smooth('frost', () => [
        p(lathe([[34, 0], [30, 14], [20, 40], [15, 70], [20, 92], [12, 100], [0, 102]]), 0x3f6fa8), ...Array.from({ length: 12 }, (_, k) => p(new THREE.ConeGeometry(4, 20 + k % 3 * 7, 7), ICE, Math.sin(k * TAU / 12) * 32, -4, Math.cos(k * TAU / 12) * 32, { rx: Math.PI })), // a wrapper for a robe, icicles for a hem
        ...[[-14, 58, 17, 14, 62, 17], [-15, 68, 17, 15, 72, 17], [-16, 79, 18, 16, 82, 18]].map(q => stick(q.slice(0, 3), q.slice(3), 5)), stick([0, 50, 19], [0, 90, 20], 6), p(cushion(64, 11, 17, 4), 0x2f5688, 0, 96), ...both(s => [p(ball(11, 16), ICE, s * 32, 100, 0), ...[0, 1, 2].map(k => p(new THREE.ConeGeometry(3, 17, 6), WHITE, s * (28 + k * 6), 112 - k * 3, 0, { rz: -s * (0.1 + k * 0.4) }))]),
        p(cushion(34, 46, 20, 9), 0xe85a7a, 0, 130), p(cushion(34.6, 18, 20.6, 8), 0xffd36a, 0, 144), p(cushion(34.6, 12, 20.6, 5), WHITE, 0, 119), p(ball(9, 12), DARK, 16, 152, 4, { sz: 1.3 }), // the lolly that is his skull, bitten
        ...both(s => [p(ball(5.4, 14), DARK, s * 7.6, 132, 9), p(ball(2.6, 10), 0x7af0ff, s * 7.6, 132, 13)]), ...[-2, -1, 0, 1, 2].map(k => p(box(3.4, 6, 2), DARK, k * 4.6, 118.6, 10.4)), ...[-2, -1, 0, 1, 2].map(k => p(new THREE.ConeGeometry(3, 22 - Math.abs(k) * 4, 7), ICE, k * 7.4, 162 - Math.abs(k) * 2, 0, { rz: -k * 0.16 }))], { roughness: 0.35, emissive: 0x0a1420 }));
    const arms = [-1, 1].map(s => { const m = smooth(`frost.arm${s}`, () => [stick([0, 0, 0], [s * 14, -20, 14]), stick([s * 14, -20, 14], [s * 8, -12, 42]), ...[-1, 0, 1].map(k => stick([s * 8, -12, 44], [s * 8 + k * 6, -9, 58], 3)), p(ball(4, 10), ICE, s * 14, -20, 14)], { roughness: 0.6 }); m.position.set(s * 34, 98, 2); body.add(m); return m; });
    return { root, body, arms };
}
export const lolly = i => { const c = [0xff7a4a, 0x7fe06a, 0xc07aff][i % 3]; return smooth(`lolly${i % 3}`, () => [p(cushion(22, 34, 11, 5), c, 0, 6), p(cushion(22.4, 9, 11.4, 4), WHITE, 0, 4), p(cushion(6, 22, 2.6, 1.2), STICK, 0, -20), p(ball(5, 10), DARK, 11, 22, 0, { sz: 1.3 }), ...both(s => [p(ball(1.8, 8), DARK, s * 4.6, 13, 5.6)])], { roughness: 0.2, emissive: 0x201418 }); };
export const iceBlock = () => smooth('iceblock', () => [p(cushion(92, 176, 76, 12), 0xbfe8fa, 0, 86), ...Array.from({ length: 7 }, (_, k) => p(ball(3 + k % 3, 8), WHITE, Math.sin(k * 2.4) * 30, 30 + k * 20, 34))], { roughness: 0.06, transparent: true, opacity: 0.55, emissive: 0x16344a });

export function nightcap() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const stripe = k => (k % 2 ? 0x8a3a5a : 0xe8dcc4);
    body.add(smooth('nightcap', () => [...Array.from({ length: 9 }, (_, k) => { const r = 24 * Math.sin((k + 1.3) / 10.6 * Math.PI); return p(cyl(r, 24 * Math.sin((k + 0.3) / 10.6 * Math.PI) || 4, 8.2, 26), stripe(k), 0, -34 + k * 8); }), ...[0, 1, 2].map(k => p(cyl(2.6, 2.6, 2, 12), BRASS, 0, -10 + k * 14, 23.6 - Math.abs(k - 1), { rx: Math.PI / 2 })),
        p(ball(22, 24), 0x6a5670, 0, 50, 2), p(ball(12, 16), 0x9a86a0, 0, 43, 15, { sy: 0.75 }), p(ball(3.6, 10), DARK, 0, 48, 26), ...both(s => [p(new THREE.ConeGeometry(9, 30, 10), 0x6a5670, s * 18, 72, 0, { rz: -s * 0.55, sz: 0.5 }), p(ball(6.4, 14), 0xffe9a0, s * 8.6, 56, 17), p(ball(2.6, 10), DARK, s * 8.4, 55, 22.6), p(cushion(14, 5, 5, 2), 0x574560, s * 8.6, 60.4, 19, { rz: s * 0.18 }), p(new THREE.ConeGeometry(2, 9, 8), WHITE, s * 5, 34, 23, { rx: Math.PI }), p(cushion(12, 8, 22, 4), 0xd86a8a, s * 10, -42, 6), p(ball(4, 10), WHITE, s * 10, -37, 15)]),
        p(lathe([[21, 0], [18, 12], [11, 28], [5, 40]], 24), 0x3f5fa8, 0, 62, -1, { rx: -0.12 }), p(torus(20.6, 4), WHITE, 0, 64, 0, { rx: Math.PI / 2 }), p(rod([[0, 98, -5], [14, 108, -8], [30, 100, -8], [36, 82, -6]], 5, 18, 10), 0x3f5fa8), p(ball(8, 14), WHITE, 37, 76, -6), ...[0, 1, 2, 3].map(k => p(ball(2.6, 5), 0xffe27a, Math.sin(k * 1.4 - 1.8) * 17, 74 + k % 2 * 7, Math.cos(k * 1.4 - 1.8) * 16))], { roughness: 0.85 }));
    const wings = [-1, 1].map(s => { const w = smooth(`nightcap.wing${s}`, () => [p(profile([[0, 10], [34, 42], [84, 34], [104, 6], [88, -10], [74, -34], [56, -16], [42, -40], [26, -18], [0, -26]].map(([x, y]) => [x * s, y]), 1.6), 0x574560), ...[[34, 42], [84, 34], [104, 6], [74, -34], [42, -40]].map(([x, y]) => p(rod([[0, 0, 1], [x * 0.55 * s, y * 0.6 + 8, 2], [x * s, y, 1]], 2, 14, 7), 0x8a7690)), p(cushion(22, 18, 3, 1.4), 0x3f5fa8, s * 60, 10, 1, { rz: 0.2 })], { roughness: 0.9 }); w.position.set(s * 18, 20, -4); body.add(w); return w; });
    return { root, body, wings };
}

export function rogal() {
    const root = new THREE.Group(), sway = new THREE.Group(); root.add(sway);
    const croissant = (s, k = 1) => [0, 1, 2, 3, 4, 5].map(i => { const a = i / 5 * 1.9; return p(ball((8.6 - i * 1.15) * k, 14), i % 2 ? CRUST : 0xe0a552, s * (13 + Math.sin(a) * 17) * k, (4 + (1 - Math.cos(a)) * 21) * k, 0, { sx: 1.05 }); });
    sway.add(smooth('rogal.horse', () => [p(ball(25, 24), HORSE, 0, 62, -6, { sz: 1.75 }), ...[[-16, 24], [16, 24], [-16, -34], [16, -34]].map(([x, z]) => p(rod([[x * 0.7, 54, z * 0.9], [x, 32, z * 1.15], [x * 1.4, 10, z * 1.3]], 6.4, 12, 10), HORSE)), ...Array.from({ length: 9 }, (_, k) => p(ball(3.6, 8), 0x7a4a30, Math.sin(k * 2.3) * 23, 66 + Math.cos(k * 1.7) * 10, -40 + k * 8)),
        p(cushion(46, 7, 40, 3), RED, 0, 85, -12), p(cushion(48, 20, 32, 4, 0), 0x9a2a28, 0, 76, -12), ...both(s => [p(cyl(1.4, 1.4, 3, 8), BRASS, s * 24.6, 74, -4, { rz: Math.PI / 2 }), p(torus(6, 1.4, 16), BRASS, s * 26, 62, -4)]), ...Array.from({ length: 7 }, (_, k) => p(rod([[k * 2 - 6, 70, -46], [k * 3 - 9, 62, -62], [k * 4 - 12, 36 + k % 2 * 6, -68]], 2.2, 10, 6), 0x4a3024))], { roughness: 0.7 }));
    const torso = new THREE.Group(); torso.position.set(0, 70, 28); sway.add(torso);
    torso.add(smooth('rogal.khan', () => [p(lathe([[19, 0], [22, 14], [27, 34], [22, 46], [8, 52]]), 0x7a4a30), ...[0, 1, 2].map(k => p(torus(23 + k * 1.6, 3, 30), k % 2 ? BRASS : 0x4a3024, 0, 10 + k * 11, 0, { rx: Math.PI / 2 })), p(torus(18, 8, 24), 0x5a4638, 0, 49, 0, { rx: Math.PI / 2 }), p(ball(16, 20), 0xc98a62, 0, 66, 3), p(ball(5, 12), 0xb87850, 0, 64, 19), ...both(s => [p(rod([[0, 59, 18], [s * 9, 58, 18], [s * 15, 48, 16], [s * 17, 36, 17]], 2.8, 14, 8), DARK), p(ball(3, 10), 0xffd040, s * 6, 70, 16), p(cushion(12, 4, 5, 1.6), DARK, s * 6.6, 75, 16.6, { rz: s * 0.4 }), p(ball(12, 16), 0x5a4638, s * 28, 40, 0), ...croissant(s).map(q => ({ ...q, t: { ...q.t, y: q.t.y + 74 } }))]), p(rod([[-3, 55, 17], [0, 40, 20], [2, 30, 19]], 3.4, 8, 8), DARK),
        p(lathe([[18, 0], [17, 9], [9, 20], [0, 24]]), STEEL, 0, 72, 1), p(torus(17.8, 2.6), BRASS, 0, 73, 1, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(3.4, 16, 8), BRASS, 0, 102, 1)], { roughness: 0.65 }));
    const arm = smooth('rogal.arm', () => [p(rod([[0, 0, 0], [12, -12, 10], [6, -8, 26]], 7, 12, 10), 0xc98a62), p(cyl(2.4, 2.4, 128, 10), STICK, 5, -6, 40, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(6, 26, 8), STEEL, 5, -6, 116, { rx: Math.PI / 2 }), p(cushion(26, 16, 1.6, 0.6), RED, 18, -8, 92)], { roughness: 0.6 }); arm.position.set(29, 40, 2); torso.add(arm);
    return { root, sway, torso, arm };
}
export const rocker = s => smooth(`rocker${s}`, () => [p(rod([[0, 30, 82], [0, 10, 66], [0, 1, 34], [0, -2, 0], [0, 1, -34], [0, 10, -66], [0, 30, -82]], 5.4, 30, 10), RED), ...[-50, 0, 50].map(z => p(cyl(3, 3, 14, 12), BRASS, s * 3, z ? 6 : 0, z, { rz: Math.PI / 2 }))], { roughness: 0.4 });

export function stove() {
    const root = new THREE.Group();
    root.add(smooth('stove', () => [p(cushion(104, 78, 84, 10), IRON, 0, 70), p(cushion(112, 9, 92, 4), 0x44474f, 0, 112), p(cushion(112, 8, 92, 4), 0x44474f, 0, 31), ...both(s => both(z => [p(rod([[s * 40, 32, z * 30], [s * 56, 20, z * 40], [s * 50, 8, z * 42]], 9, 12, 10), IRON), p(ball(10, 14), IRON, s * 50, 7, z * 46, { sy: 0.7, sz: 1.3 }), ...[-1, 0, 1].map(k => p(ball(2.6, 8), BRASS, s * 50 + k * 6, 5, z * 46 + z * 10))])), ...both(s => [p(cushion(4, 50, 60, 2), 0x3a3d45, s * 53, 70), p(torus(17, 2.4), BRASS, s * 55.6, 70, 0, { ry: Math.PI / 2 }), p(cushion(30, 9, 9, 3), BRASS, s * 27, 122, 38, { rz: s * 0.35 }), p(ball(8, 16), 0xffb030, s * 26, 104, 44), p(ball(3.4, 10), DARK, s * 25, 103, 51)]),
        p(cyl(20, 20, 3, 24), 0x54585f, 0, 117, 12), p(torus(13, 1.4), DARK, 0, 118.8, 12, { rx: Math.PI / 2 }), ...[-34, 0, 34].map((x, k) => p(cyl(8.6, 9.6, 54 + (k === 1 ? 24 : 0), 18), 0x3a3d45, x, 140 + (k === 1 ? 12 : 0), -26)), ...[-34, 0, 34].map((x, k) => p(torus(9.6, 2, 20), BRASS, x, 128, -26, { rx: Math.PI / 2 }))], { roughness: 0.5, metalness: 0.35 }));
    const glow = ghost(smooth('stove.glow', () => [p(cushion(62, 36, 4, 2), 0xff8a2a, 0, 0, 0), ...[-20, -7, 7, 20].map((x, k) => p(new THREE.ConeGeometry(7, 24 + k % 2 * 8, 8), 0xffd24a, x, 0, 3))], { emissive: 0xc04a08 })); glow.position.set(0, 66, 41); root.add(glow);
    const door = new THREE.Group(); door.position.set(-35, 66, 44); root.add(door); const leaf = smooth('stove.door', () => [p(cushion(72, 46, 6, 3), 0x3a3d45, 35, 0), ...[0, 1, 2, 3, 4, 5].map(k => p(new THREE.ConeGeometry(4.6, 13, 4), 0xc9c4b4, 9 + k * 10.4, k % 2 ? 9 : -9, 4, { rx: k % 2 ? Math.PI : 0 })), p(cyl(3, 3, 12, 12), BRASS, 67, 0, 6)], { roughness: 0.45, metalness: 0.4 }); door.add(leaf);
    const arms = [-1, 1].map(s => { const m = smooth(`stove.arm${s}`, () => [p(rod([[0, 0, 0], [s * 24, 8, 10], [s * 26, -8, 38]], 7, 14, 10), IRON), p(cyl(2.6, 2.6, 76, 10), STEEL, s * 26, -8, 60, { rx: Math.PI / 2 }), ...(s > 0 ? [p(cushion(24, 4, 30, 1.6), STEEL, 26, -8, 108)] : [p(rod([[-26, -8, 98], [-26, -2, 108], [-26, 8, 106]], 2.6, 10, 8), STEEL)])], { roughness: 0.5, metalness: 0.3 }); m.position.set(s * 54, 88, 6); root.add(m); return m; });
    return { root, door, glow, arms };
}
export const damper = () => smooth('damper', () => [p(cyl(13, 13, 5, 20), BRASS), p(cyl(2, 2, 34, 8), STEEL, 8, 0, 0, { rz: Math.PI / 2 }), p(ball(5, 12), RED, 26, 0), p(new THREE.ConeGeometry(12, 9, 20), 0x44474f, 0, 7)], { metalness: 0.4, roughness: 0.35 });

export const MOTH = Object.freeze({ tall: 250, chest: 142, shoulder: [40, 172, 4], lamps: [[-46, 188, 14], [46, 188, 14], [0, 92, 40]] });
export function archimoth() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const FUR = 0x6a5a78, PALE = 0xcbbfae, ASH = 0x3a3044;
    const fur = (r, y, n, size, c) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU; return p(new THREE.ConeGeometry(size, size * 3.4, 7), k % 2 ? c : PALE, Math.sin(a) * r, y - size * 0.6, Math.cos(a) * r * 0.8, { rx: Math.cos(a) * 2.5, rz: -Math.sin(a) * 2.5 }); });
    body.add(smooth('archimoth', () => [...both(s => [p(rod([[s * 18, 92, 0], [s * 24, 58, 12], [s * 20, 30, -8], [s * 22, 8, 2]], 12, 18, 12), ASH), p(ball(14, 16), FUR, s * 23, 62, 10, { sy: 1.3 }), p(cushion(24, 15, 32, 5), DARK, s * 22, 8, 7), p(torus(12, 2.4), BRASS, s * 21, 26, -5, { rx: Math.PI / 2 })]), p(lathe([[18, 0], [28, 10], [30, 26], [22, 44], [31, 66], [39, 84], [26, 100], [0, 104]]), ASH, 0, 84, 0, { sz: 0.76 }), ...[0, 1, 2, 3].map(k => p(cushion(34 + k * 4, 9, 6, 3), k % 2 ? 0x8a5a4a : 0xa8704a, 0, 104 + k * 13, 20 + k * 2)), p(lathe([[33, 0], [31, 12], [29, 12]], 30), BRASS, 0, 88, 0, { sz: 0.8 }),
        ...[0, 1, 2, 3, 4].map(k => p(cushion(13, 50 - Math.abs(k - 2) * 7, 3, 1.4), k % 2 ? 0x7a2f3a : 0x54304a, (k - 2) * 13, 66 + Math.abs(k - 2) * 3, 24 - Math.abs(k - 2) * 4)), ...fur(30, 186, 22, 8, FUR), ...fur(36, 176, 24, 7, 0x4a3e58), ...both(s => [p(ball(18, 20), FUR, s * 40, 174, 0, { sy: 0.8 }), p(new THREE.ConeGeometry(6, 28, 9), BRASS, s * 50, 192, -4, { rz: -s * 0.5 })])], { roughness: 0.85 }));
    const head = new THREE.Group(); head.position.set(0, 196, 6); body.add(head);
    head.add(smooth('archimoth.head', () => [p(ball(19, 24), FUR, 0, 14, 4, { sy: 1.1 }), p(ball(12, 16), PALE, 0, 5, 16, { sy: 0.8 }), p(rod([[0, 0, 26], [0, -10, 34], [0, -18, 30], [0, -16, 22]], 2.4, 16, 8), ASH), ...both(s => [p(ball(10.5, 20), 0xff5a28, s * 12.4, 18, 15, { sz: 0.8 }), p(ball(4, 12), 0xffe08a, s * 14, 20, 22), p(rod([[s * 7, 32, 6], [s * 20, 56, 8], [s * 42, 70, 6], [s * 60, 66, 4]], 2, 22, 8), ASH), ...Array.from({ length: 11 }, (_, k) => { const t = k / 10; return p(new THREE.ConeGeometry(1.7, 26 - 13 * t, 5), k % 2 ? 0xb8864a : FUR, s * (14 + 44 * t), 48 + 20 * Math.sin(t * 2.2) - 9, 7, { rx: Math.PI, rz: s * 0.35 }); })]), ...[-1, 0, 1].map(k => p(new THREE.ConeGeometry(3.4, 20 - Math.abs(k) * 6, 8), BRASS, k * 9, 40 - Math.abs(k) * 3, 4, { rz: -k * 0.3 }))], { roughness: 0.8, emissive: 0x140806 }));
    const arms = [-1, 1].map(s => { const m = smooth(`archimoth.arm${s}`, () => [p(rod([[0, 0, 0], [s * 22, -30, 8], [s * 16, -58, 30]], 9.6, 16, 12), ASH), p(torus(10, 3), BRASS, s * 19, -46, 20, { rx: 0.9 }), p(ball(10, 14), ASH, s * 15, -62, 34), ...[-1, 0, 1].map(k => p(rod([[s * 15 + k * 6, -64, 38], [s * 15 + k * 9, -72, 50], [s * 15 + k * 8, -84, 52]], 2.6, 10, 7), PALE)), ...fur(9, -8, 9, 4, FUR)], { roughness: 0.85 }); m.position.set(s * MOTH.shoulder[0], MOTH.shoulder[1], MOTH.shoulder[2]); body.add(m); return m; });
    const wings = [-1, 1].map(s => {
        const flat = pts => pts.map(([x, y]) => [x * s, y]), w = smooth(`archimoth.wing${s}`, () => [p(profile(flat([[0, 24], [40, 92], [112, 124], [170, 104], [162, 52], [126, 18], [70, 2], [0, -8]]), 2), 0x7a6480), p(profile(flat([[0, 10], [72, 4], [118, -30], [112, -88], [84, -128], [58, -84], [28, -108], [0, -50]]), 2), 0x54465e, 0, 0, -3),
            ...[[112, 80, 23], [74, -46, 19]].flatMap(([x, y, r]) => [[r, 0xd8a05a], [r * 0.78, 0x2a1c2c], [r * 0.5, 0xff6a30], [r * 0.24, 0xfff0b0]].map(([q, c], k) => p(cyl(q, q, 5 + k * 0.8, 30), c, s * x, y, 0, { rx: Math.PI / 2 }))), ...[[40, 92], [112, 124], [170, 104], [162, 52], [118, -30], [84, -128], [28, -108]].map(([x, y]) => p(rod([[0, 0, 2.4], [x * 0.5 * s, y * 0.56, 3], [x * s, y, 1]], 1.6, 14, 6), 0x3a2e40)),
            ...[[142, 108, 9], [150, 44, 7], [104, -78, 9], [46, -92, 7], [92, 104, 5]].map(([x, y, r]) => p(cyl(r, r, 4.6, 9), 0x1c1420, s * x, y, 0, { rx: Math.PI / 2 }))], { roughness: 0.95 }); // he, too, is moth-eaten
        w.position.set(s * 12, 150, -20); body.add(w); return w;
    });
    return { root, body, head, arms, wings };
}
export const lantern = () => smooth('lantern', () => [p(cyl(12, 14, 4, 8), BRASS, 0, -16), p(cyl(9.4, 9.4, 26, 8), 0xaee8ff), p(ball(6, 14), 0xf4ffff), ...[0, 1, 2, 3].map(k => p(cyl(1.2, 1.2, 28, 6), BRASS, Math.sin(k * TAU / 4 + 0.4) * 11, 0, Math.cos(k * TAU / 4 + 0.4) * 11)), p(new THREE.ConeGeometry(15, 13, 8), BRASS, 0, 20), p(torus(5, 1.3, 14), BRASS, 0, 30)], { emissive: 0x1a5068 });

export const icicle = () => ghost(smooth('icicle', () => [p(new THREE.ConeGeometry(0.45, 3, 6), 0xd8f4ff), p(ball(0.5, 8), WHITE, 0, -1.5)], { emissive: 0x3a7a9a, roughness: 0.1 }));
export const spark = () => ghost(smooth('spark', () => [p(new THREE.IcosahedronGeometry(1, 0), 0xffa030), p(new THREE.IcosahedronGeometry(0.7, 0), 0xffe08a, 0.3, 0.3, 0)], { emissive: 0xb04008 }));
export const moonshard = () => ghost(smooth('moonshard', () => [p(new THREE.OctahedronGeometry(0.8).scale(0.6, 2, 0.6), 0xd0f0ff), p(torus(0.7, 0.1, 14), 0x7ac8ff, 0, 0, 0, { rx: Math.PI / 2 })], { emissive: 0x3a88c0 }));
export const ember = () => smooth('ember', () => [p(new THREE.IcosahedronGeometry(7, 1), 0xff7a22), ...Array.from({ length: 7 }, (_, k) => p(new THREE.ConeGeometry(4, 15, 7), k % 2 ? 0xffc040 : 0xff9a2a, Math.sin(k * 0.9) * 4, 8 + k % 3 * 3, Math.cos(k * 0.9) * 4))], { emissive: 0xa04008 });
