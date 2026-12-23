/**
 * The toy shop's moving pieces: neon signs, the night express, the tin robots, the price guns and the claw machine. Models only, about
 * the origin with +z ahead; toyshopPlay.js says what they do.
 *
 *   neon(def)            a sign of toyshopMap.js SIGNS → { group, path(k, out): the point k (0 … 1) along its tube, in the sign's own frame, light(k), spark }
 *   engine, wagon(i)     the train; SMOKE where its smoke comes out; signal() → { group, set(green) }: an arch over the rails
 *   robot(i)             → { group, legs, arms, head, key, tag }: `tag` is the label that says SOLD
 *   carton(i)            the box a robot is sold in → { group, film }: `film` is its cellophane
 *   priceGun()           → { group, roll, muzzle }: a label gun on four little rotors
 *   MACHINE_AT, machine()   the claw machine → { group, eyes, lids, bulbs, glass, cracks(n), blind(k), plush, joystick, drawer }
 *   claw()               → { group, talons: three meshes, each hung at its hinge TALONS[i], lamp }; ROPE, ropeLink
 *   plushie(i)           what sits in the machine; capsule, label, token: what is thrown
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { canvasTexture, cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { coin } from '../toys.js';
import { TAU, smooth as kit } from './spaceKit.js';

const RED = 0xd23a2e, CREAM = 0xf4e8cc, BRASS = 0xd9a83f, STEEL = 0xb9c4cc, DARK = 0x24262e, BLUE = 0x3b78c9, YELLOW = 0xf0b92e, GREEN = 0x3f9a5c, PINK = 0xf08ab0, WHITE = 0xfbf8ef;
const smooth = kit('toyshop'), flat = { rx: TAU / 4 }, tin = { roughness: 0.28, metalness: 0.25 };
const ring = (r, t, n = 24) => new THREE.TorusGeometry(r, t, 8, n);
const own = mesh => { mesh.material = mesh.material.clone(); return mesh; };

// --- Neon ---
export function neon({ points, color }) {
    const W = 150, H = 78, group = new THREE.Group(), at = points.map(([x, y]) => [x * W, y * H, 10]), lens = at.slice(1).map((q, i) => Math.hypot(q[0] - at[i][0], q[1] - at[i][1])), total = lens.reduce((a, b) => a + b, 0);
    const back = smooth(`neon.back${color}`, () => [p(cushion(2 * W + 44, 2 * H + 44, 6, 3), 0x1d2230, 0, 4, 0), ...[-1, 1].flatMap(s => [p(cyl(3, 3, 60, 8), STEEL, s * W * 0.8, H + 46, 0), p(cyl(7, 7, 20, 14), CREAM, s * W, at[0][1], 12, flat)])]);
    const parts = at.slice(1).flatMap((q, i) => { const o = at[i], a = Math.atan2(q[1] - o[1], q[0] - o[0]); return [p(cyl(3.6, 3.6, lens[i], 10), 0xffffff, (o[0] + q[0]) / 2, (o[1] + q[1]) / 2, 10, { rz: a - TAU / 4 }), p(ball(3.6, 10), 0xffffff, ...q)]; });
    const tube = smooth(`neon.tube${color}`, () => parts, { roughness: 0.3 }), glass = new THREE.MeshBasicMaterial({ color: 0x3c4250 }), hot = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), cold = new THREE.Color(0x4a5262); tube.material = glass; tube.castShadow = false;
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(W * 4.6, H * 5.6), new THREE.MeshBasicMaterial({ map: blob(), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.z = 16;
    const spark = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); spark.visible = false;
    for (const o of [halo, spark]) o.userData.noHit = true; group.add(back, tube, halo, spark);
    return { group, spark, light(k) { glass.color.lerpColors(cold, hot, k); halo.material.opacity = 0.5 * k; }, path(k, out) { let d = k * total, i = 0; while (i < lens.length - 1 && d > lens[i]) d -= lens[i++]; const u = Math.min(1, d / lens[i]); return out.set(at[i][0] + (at[i + 1][0] - at[i][0]) * u, at[i][1] + (at[i + 1][1] - at[i][1]) * u, 10); } };
}
let soft = null;
const blob = () => (soft ??= canvasTexture(128, 128, (ctx, w) => { const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (let i = 0; i <= 8; i++) { const k = Math.round(255 * (1 - i / 8) ** 2); g.addColorStop(i / 8, `rgb(${k},${k},${k})`); } ctx.fillStyle = g; ctx.fillRect(0, 0, w, w); }));

// --- The night express ---
export const SMOKE = Object.freeze([0, 60, 19]), WAGON = 74;
const wheels = zs => zs.flatMap(z => [-1, 1].flatMap(s => [p(cyl(9, 9, 4, 20), DARK, s * 13, 9, z, { rz: TAU / 4 }), p(cyl(3.4, 3.4, 5, 12), BRASS, s * 13.4, 9, z, { rz: TAU / 4 })]));
export const engine = () => smooth('engine', () => [
    p(cushion(27, 7, 64, 2), DARK, 0, 13, 0), p(cyl(12.5, 12.5, 38, 26), GREEN, 0, 29, 11, flat), ...[-4, 9, 22].map(z => p(ring(12.7, 1), BRASS, 0, 29, z)), p(cyl(13, 13, 4, 26), DARK, 0, 29, 31, flat), p(ball(4.5, 14), 0xfff0b8, 0, 41, 31), p(cyl(4.6, 3.6, 15, 16), DARK, 0, 47, 19), p(cyl(7, 5, 5, 18), BRASS, 0, 56, 19), p(ball(6, 16), BRASS, 0, 42, 5),
    p(cushion(29, 32, 22, 3), GREEN, 0, 32, -19), p(cushion(33, 4, 28, 2), RED, 0, 50, -19), ...[-1, 1].flatMap(s => [p(cushion(2, 12, 12, 1), 0xffe6a0, s * 14.4, 38, -19), p(cushion(3, 3, 34, 1), STEEL, s * 16, 9, 2)]), p(profile([[-14, 0], [14, 0], [9, 13], [-9, 13]], 6, 1), RED, 0, 4, 34, { rx: -0.35 }), ...wheels([-20, 0, 18]),
], tin);
export const wagon = i => smooth(`wagon${i}`, () => i === 2
    ? [p(cushion(28, 8, 60, 2), DARK, 0, 14), p(cushion(27, 17, 58, 3), BLUE, 0, 25), ...Array.from({ length: 16 }, (_, k) => p(cyl(6, 6, 2, 14), BRASS, Math.sin(k * 2.4) * 8, 34 + (k % 3), -24 + k * 3.1, { rx: k, rz: k * 1.7 })), ...wheels([-19, 19])] // (the takings, on their way to the machine)
    : [p(cushion(28, 8, 62, 2), DARK, 0, 14), p(cushion(28, 28, 62, 3), [RED, YELLOW][i], 0, 31), p(cushion(32, 5, 66, 2.4), CREAM, 0, 47), ...[-1, 1].flatMap(s => [-20, 0, 20].map(z => p(cushion(2, 11, 12, 1), 0xffe6a0, s * 14, 35, z))), ...wheels([-20, 20])], tin);
export function signal() {
    const group = new THREE.Group(), lamps = [0xff2a20, 0x3dff6a].map(color => new THREE.MeshBasicMaterial({ color })), at = [[0, 118, 6], [0, 104, 6]];
    group.add(smooth('signal', () => [...[-1, 1].map(s => p(cyl(2.4, 3, 98, 10), CREAM, s * 34, 49)), p(cushion(76, 5, 5, 2), CREAM, 0, 98), p(cushion(16, 34, 7, 3), DARK, 0, 111), p(cushion(20, 3, 10, 1), RED, 0, 129)]));
    const bulbs = lamps.map((m, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), m); b.position.set(...at[i]); group.add(b); return b; });
    const set = green => { lamps[0].color.setHex(green ? 0x4a1512 : 0xff2a20); lamps[1].color.setHex(green ? 0x3dff6a : 0x123f1e); }; set(false);
    return { group, set, bulbs };
}

// --- The robots and their boxes ---
const SHELL = [0x3f9fd8, 0xe0602c, 0x57b04a];
export function robot(i) {
    const c = SHELL[i], group = new THREE.Group(), add = (m, x, y, z) => { m.position.set(x, y, z); m.userData.noHit = true; group.add(m); return m; };
    add(smooth(`robot${i}`, () => [p(cushion(36, 38, 26, 5), c, 0, 42), p(cushion(26, 18, 4, 2), CREAM, 0, 46, 13), ...[-7, 0, 7].map((x, k) => p(ball(2.6, 10), [RED, YELLOW, GREEN][k], x, 50, 15.5)), p(cushion(18, 3, 3, 1), DARK, 0, 41, 15), p(cyl(8, 10, 6, 18), STEEL, 0, 63), p(cushion(38, 6, 28, 3), STEEL, 0, 24)], tin), 0, 0, 0);
    const head = add(smooth(`robot.head${i}`, () => [p(cushion(30, 23, 24, i === 1 ? 11 : 4), c, 0, 12), ...[-1, 1].flatMap(s => [p(cyl(5.4, 5.4, 4, 18), DARK, s * 7, 14, 12, flat), p(cyl(3.8, 3.8, 5, 16), 0xfff0a0, s * 7, 14, 12.5, flat), p(cyl(4, 4, 5, 14), STEEL, s * 16.5, 13, 0, { rz: TAU / 4 })]), p(cushion(14, 3.4, 3, 1), CREAM, 0, 4.4, 12), p(cyl(0.9, 0.9, 13, 8), STEEL, 0, 29), p(ball(3.6, 12), RED, 0, 37)], tin), 0, 66, 0);
    const arms = [-1, 1].map(s => add(smooth(`robot.arm${i}`, () => [p(ball(6, 14), STEEL), p(cyl(4, 4, 26, 12), c, 0, -14), p(ring(6, 2.6, 16), STEEL, 0, -31, 0, { ry: TAU / 4 })], tin), s * 23, 56, 0));
    const legs = [-1, 1].map(s => add(smooth(`robot.leg${i}`, () => [p(cyl(5, 5, 18, 12), STEEL, 0, -9), p(cushion(14, 8, 22, 3), DARK, 0, -20, 3)], tin), s * 9, 24, 0));
    const key = add(smooth('robot.key', () => [p(cyl(1.8, 1.8, 14, 10), BRASS, 0, 0, -7, flat), ...[-1, 1].map(s => p(ring(6, 2, 16), BRASS, s * 7, 0, -15))], tin), 0, 44, -13);
    const tag = add(own(smooth('robot.tag', () => [p(cushion(50, 26, 3, 1.4), 0xff7a1e, 0, 0, 0)])), 0, 46, 22), print = new THREE.Mesh(new THREE.PlaneGeometry(46, 22), new THREE.MeshBasicMaterial({ map: words('SPRZEDANE', '#ff7a1e', '#2a1206', 256, 120, 40) })); print.position.z = 2; print.userData.noHit = true; tag.add(print); tag.rotation.z = 0.16; tag.visible = false;
    return { group, head, arms, legs, key, tag };
}
const words = (text, bg, ink, w, h, size) => canvasTexture(w, h, ctx => { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${size}px "Trebuchet MS", Arial, sans-serif`; ctx.fillText(text, w / 2, h / 2 + 2); });
export const CARTON = Object.freeze({ w: 74, h: 122, d: 52 });
export function carton(i) {
    const { w, h, d } = CARTON, group = new THREE.Group(), c = [0x274b8f, 0x8f2f3d, 0x2f6d46][i];
    const body = smooth(`carton${i}`, () => [p(cushion(w, 4, d, 1.2), c, 0, 2), p(cushion(w, 18, d, 2), c, 0, h - 9), p(cushion(w, h, 4, 1.2), c, 0, h / 2, -d / 2 + 2), ...[-1, 1].flatMap(s => [p(cushion(4, h, d, 1.2), c, s * (w / 2 - 2), h / 2), p(cushion(9, h - 18, 3, 1), YELLOW, s * (w / 2 - 5), h / 2 - 7, d / 2 - 1)])]);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(w - 8, 15), new THREE.MeshBasicMaterial({ map: words(['ROBOT ALFA', 'ROBOT BOLEK', 'ROBOT CYNEK'][i], '#f4e8cc', '#b3271e', 384, 88, 50) })); name.position.set(0, h - 9, d / 2 + 0.6);
    const film = new THREE.Mesh(new THREE.PlaneGeometry(w - 12, h - 22), new THREE.MeshStandardMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide, emissive: 0x20344a })); film.position.set(0, (h - 18) / 2 + 2, d / 2 - 1);
    group.add(body, name, film); return { group, film };
}

// --- The price guns ---
export const MUZZLE = Object.freeze([0, 2, 27]);
export function priceGun() {
    const group = new THREE.Group(); group.add(smooth('gun', () => [p(cushion(15, 20, 34, 5), YELLOW, 0, 4), p(cushion(17, 8, 10, 2), DARK, 0, 2, 20), p(cushion(11, 4, 5, 1), CREAM, 0, 2, 26), p(cushion(10, 30, 12, 4), RED, 0, -18, -9, { rx: 0.35 }), p(rod([[0, -6, 6], [0, -14, 10], [0, -22, 4]], 1.8, 12, 8), STEEL), ...[-1, 1].flatMap(s => [p(cyl(5, 5, 2, 16), WHITE, s * 8, 8, 9, { rz: TAU / 4 }), p(ball(2.6, 10), DARK, s * 9.2, 8, 10), p(cushion(2, 2.4, 10, 0.8), DARK, s * 9, 13.5, 9, { rx: 0.4 }), p(cushion(20, 2, 4, 1), DARK, s * 12, 15, -2)])], { roughness: 0.35 }));
    const roll = smooth('gun.roll', () => [p(cyl(11, 11, 9, 22), WHITE, 0, 0, 0, { rz: TAU / 4 }), p(cyl(4, 4, 10, 14), DARK, 0, 0, 0, { rz: TAU / 4 }), p(cushion(9.4, 8, 1, 0.4), 0xff7a1e, 0, 9, 7, { rx: -0.6 })]); roll.position.set(0, 20, -8); group.add(roll);
    const fans = [-1, 1].map(s => { const m = smooth('gun.fan', () => [p(cushion(26, 1, 4, 0.4), STEEL, 0, 0), p(cushion(4, 1, 26, 0.4), STEEL, 0, 0), p(ball(2.4, 8), RED, 0, 1)]); m.position.set(s * 22, 18, -2); m.userData.noHit = true; group.add(m); return m; });
    return { group, roll, fans };
}
export const label = () => smooth('label', () => [p(cushion(2, 1.3, 0.16, 0.06), 0xff7a1e, 0, 0), p(cushion(1.5, 0.3, 0.2, 0.05), WHITE, 0, 0.2), p(cushion(1.1, 0.24, 0.2, 0.05), DARK, 0, -0.25)]);
export const capsule = tint => smooth(`capsule${tint}`, () => [p(new THREE.SphereGeometry(1, 18, 9, 0, TAU, 0, TAU / 4), 0xeef8ff), p(new THREE.SphereGeometry(1, 18, 9, 0, TAU, TAU / 4, TAU / 4), [RED, BLUE, YELLOW, GREEN][tint % 4]), p(ring(1, 0.09, 20), WHITE, 0, 0, 0, flat)], { roughness: 0.15 });
export function token() { const m = new THREE.Mesh(coin(), new THREE.MeshStandardMaterial({ color: 0xf5b81e, roughness: 0.2, metalness: 0.2, emissive: 0xffa020, emissiveIntensity: 0.35 })); m.scale.setScalar(1.5); m.castShadow = true; m.userData.noHit = true; return m; }

// --- Mister Grabski, the claw machine ---
const FUR = [0xb98553, PINK, 0x8fc4e8, 0xf4dc7a, 0x9a8fd0, 0xe8e2d4];
export const plushie = i => smooth(`plush${i % 6}`, () => { const c = FUR[i % 6], ears = i % 3; return [p(ball(13, 18), c, 0, 12, 0, { sy: 1.05 }), p(ball(8, 14), CREAM, 0, 11, 7), p(ball(11, 18), c, 0, 31, 1), p(ball(5, 12), CREAM, 0, 28, 10), p(ball(1.8, 8), DARK, 0, 30, 14.6), ...[-1, 1].flatMap(s => [p(ball(1.6, 8), DARK, s * 4.4, 34, 10.6), ears === 1 ? p(ball(4, 12), c, s * 5, 49, 0, { sy: 2.6 }) : p(ball(ears ? 6 : 4.6, 12), c, s * 8.6, 40, 0, { sz: 0.6 }), p(ball(5, 12), c, s * 12, 18, 5, { sy: 1.5, rz: s * 0.6 }), p(ball(5.4, 12), c, s * 7, 3.4, 9, { sz: 1.4 })])]; }, { roughness: 0.95 });
export const GRAB = Object.freeze({ w: 150, d: 140, low: 132, high: 262, top: 340, chute: [0, 62, 78] });
export function machine() {
    const { w, d, low, high, top } = GRAB, group = new THREE.Group(), g = high - low;
    group.add(smooth('machine', () => [
        ...[-1, 1].flatMap(x => [-1, 1].map(z => p(cyl(9, 11, 12, 16), DARK, x * 58, 6, z * 52))), p(cushion(w, low - 12, d, 9), RED, 0, 12 + (low - 12) / 2), p(cushion(w + 5, 9, d + 5, 4), BRASS, 0, low - 2), p(cushion(w + 5, 7, d + 5, 3), BRASS, 0, 18),
        ...[-1, 1].flatMap(x => [-1, 1].map(z => p(cushion(9, g + 4, 9, 3), BRASS, x * (w / 2 - 5), (low + high) / 2, z * (d / 2 - 5)))), p(cushion(w + 8, top - high - 6, d + 8, 12), RED, 0, (high + top) / 2 - 2), p(cushion(w + 14, 8, d + 14, 4), BRASS, 0, high + 2), p(cushion(w - 30, 10, d - 30, 5), BRASS, 0, top - 2), p(cyl(17, 22, 10, 20), DARK, 0, top + 5),
        // The prize chute is a mouth with teeth, the coin slot a nose
        p(cushion(92, 44, 6, 9), DARK, 0, 58, d / 2 - 1), p(cushion(102, 8, 10, 4), BRASS, 0, 83, d / 2), p(cushion(102, 8, 14, 4), BRASS, 0, 34, d / 2 + 2), ...[-3, -2, -1, 0, 1, 2, 3].flatMap(k => [p(profile([[-6, 0], [6, 0], [0, -13]], 4, 1), CREAM, k * 12.4, 79, d / 2 + 3), p(profile([[-6, 0], [6, 0], [0, 11]], 4, 1), CREAM, k * 12.4, 38, d / 2 + 4)]),
        p(cushion(26, 24, 8, 4), STEEL, 44, 106, d / 2), p(cushion(3, 13, 3, 1), DARK, 44, 107, d / 2 + 4), p(cushion(56, 9, 26, 4), DARK, -30, 102, d / 2 + 8), ...[-48, -14].map((x, i) => p(cyl(5, 5, 5, 16), [YELLOW, BLUE][i], x, 108, d / 2 + 12)),
        ...[-1, 1].flatMap(s => [0, 1, 2].map(k => p(profile([[-10, -34], [10, -34], [0, 34]], 2, 0.5), k % 2 ? YELLOW : CREAM, s * (w / 2 + 0.5), 70, -40 + k * 40, { ry: s * TAU / 4 }))),
    ], { roughness: 0.3, metalness: 0.1 }));
    const face = canvasTexture(512, 192, (ctx, W, H) => { ctx.fillStyle = '#2a1030'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, W - 16, H - 16); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 96px "Trebuchet MS", Arial, sans-serif'; ctx.fillStyle = '#ff4fd0'; ctx.fillText('ŁAP!', W / 2, H / 2 + 6); ctx.font = '700 28px "Trebuchet MS", Arial, sans-serif'; ctx.fillStyle = '#ffd24a'; ctx.fillText('1 żeton', 78, H - 34); ctx.fillText('1 próba', W - 78, H - 34); });
    const marquee = [0, 1, 2, 3].map(k => { const m = new THREE.Mesh(new THREE.PlaneGeometry(k % 2 ? 104 : 118, 44), new THREE.MeshBasicMaterial({ map: face, color: 0x55505c })); const a = k * TAU / 4; m.position.set(Math.sin(a) * (w / 2 + 5), 302, Math.cos(a) * (d / 2 + 5)); if (k === 0) { m.position.y = 292; m.scale.set(0.62, 0.62, 1); } m.rotation.y = a; group.add(m); return m; });
    // Two round lamps for eyes, on the marquee; lids over them
    const eyes = [-1, 1].map(s => { const m = own(smooth('machine.eye', () => [p(cyl(19, 19, 9, 28), BRASS, 0, 0, 0, flat), p(ball(15, 24), 0xfff2b0, 0, 0, 3, { sz: 0.6 })])), pupil = smooth('machine.pupil', () => [p(ball(6, 16), DARK, 0, 0, 0, { sz: 0.5 })]); m.position.set(s * 50, 318, d / 2 + 5); pupil.position.z = 11; m.add(pupil); group.add(m); return { m, pupil }; });
    const lids = [-1, 1].map(s => { const m = smooth('machine.lid', () => [p(new THREE.SphereGeometry(20, 22, 9, 0, TAU, 0, TAU / 4), 0xa82a22, 0, 0, 0, { sz: 0.75 })]); m.position.set(s * 50, 318, d / 2 + 6); group.add(m); return m; });
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(4, 10, 8), new THREE.MeshBasicMaterial(), 44), M = new THREE.Matrix4(); for (let i = 0; i < 44; i++) { const k = Math.floor(i / 11), u = (i % 11) / 10 - 0.5, a = k * TAU / 4, X = u * (k % 2 ? d : w), Z = (k % 2 ? w : d) / 2 + 8; bulbs.setMatrixAt(i, M.makeTranslation(Math.cos(a) * X + Math.sin(a) * Z, 270, -Math.sin(a) * X + Math.cos(a) * Z)); bulbs.setColorAt(i, new THREE.Color(0x4a4030)); } bulbs.userData.noHit = true; bulbs.frustumCulled = false; group.add(bulbs);
    const plush = new THREE.Group(); for (let i = 0; i < 13; i++) { const m = plushie(i), a = i * 2.4, r = 12 + 40 * Math.sqrt(i / 13); m.position.set(Math.cos(a) * r, low + 2 + (i % 3) * 13, Math.sin(a) * r * 0.9); m.rotation.set((i % 5 - 2) * 0.25, a + 1, (i % 4 - 1.5) * 0.3); m.scale.setScalar(1.05); m.userData.noHit = true; m.castShadow = false; plush.add(m); } group.add(plush);
    const pane = new THREE.MeshStandardMaterial({ color: 0xbfe2ff, transparent: true, opacity: 0.17, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide, emissive: 0x18283a }), glass = new THREE.Mesh(new THREE.BoxGeometry(w - 8, g, d - 8), pane); glass.position.y = (low + high) / 2; group.add(glass);
    const web = n => canvasTexture(256, 256, (ctx, W) => { ctx.clearRect(0, 0, W, W); let s = 17 * n; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647); for (let j = 0; j < n; j++) { const x = 50 + r() * 156, y = 50 + r() * 156, arms = Array.from({ length: 9 }, (_, i) => (i + r() * 0.6) / 9 * TAU); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2; for (const a of arms) { ctx.beginPath(); ctx.moveTo(x, y); for (let q = 1; q < 5; q++) ctx.lineTo(x + Math.cos(a + r() * 0.2) * q * 28, y + Math.sin(a + r() * 0.2) * q * 28); ctx.stroke(); } for (const q of [16, 38, 66]) { ctx.beginPath(); arms.forEach((a, i) => ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q)); ctx.closePath(); ctx.stroke(); } } });
    const cracked = new THREE.Group(), film = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); for (let k = 0; k < 4; k++) { const a = k * TAU / 4, m = new THREE.Mesh(new THREE.PlaneGeometry((k % 2 ? d : w) - 10, g), film); m.position.set(Math.sin(a) * (w / 2 - 3), (low + high) / 2, Math.cos(a) * (d / 2 - 3)); m.rotation.y = a; m.userData.noHit = true; cracked.add(m); } cracked.visible = false; group.add(cracked); let had = 0;
    const blind = smooth('machine.blind', () => Array.from({ length: 10 }, (_, i) => p(cushion(w + 3, g / 10 - 1, d + 3, 3), i % 2 ? STEEL : 0x8d99a4, 0, -(i + 0.5) * g / 10))); blind.position.y = high; blind.visible = false; blind.userData.noHit = true; group.add(blind);
    const stick = smooth('machine.stick', () => [p(cyl(2, 2, 26, 10), STEEL, 0, 13), p(ball(7, 16), RED, 0, 28)]); stick.position.set(-31, 106, d / 2 + 10); stick.userData.noHit = true; group.add(stick);
    return { group, eyes, lids, plush, glass, stick, marquee,
        bulbs(t, on, angry = false) { const c = new THREE.Color(); for (let i = 0; i < 44; i++) bulbs.setColorAt(i, c.setHex(!on ? 0x4a4030 : (Math.floor(t * (angry ? 9 : 4)) + i) % 3 ? 0x7a5a20 : angry ? 0xff5a30 : 0xffe9a0)); bulbs.instanceColor.needsUpdate = true; for (const m of marquee) m.material.color.setHex(on ? 0xffffff : 0x55505c); for (const e of eyes) e.m.material.emissive.setHex(on ? angry ? 0x8a2010 : 0x6a5a20 : 0); },
        blink(k) { for (const l of lids) l.rotation.x = -1.35 + 1.85 * k; }, // 0 wide awake … 1 asleep
        cracks(n) { if (n === had) return; had = n; cracked.visible = n > 0; if (n) { film.map?.dispose(); film.map = web(n); film.needsUpdate = true; } }, blind(k) { blind.visible = k > 0.02; blind.scale.y = Math.max(0.02, k); } };
}
export const TALONS = Object.freeze([0, 1, 2].map(i => [Math.sin(i * TAU / 3) * 13, -16, Math.cos(i * TAU / 3) * 13]));
export function claw() {
    const group = new THREE.Group(); group.add(smooth('claw', () => [p(cyl(8, 11, 20, 18), STEEL, 0, 6), p(ball(19, 24), BRASS, 0, -8, 0, { sy: 0.8 }), p(ring(18, 3, 26), RED, 0, -8, 0, flat), ...[0, 1, 2].map(i => p(cushion(9, 9, 9, 3), DARK, ...TALONS[i]))], tin));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(6, 14, 10), new THREE.MeshBasicMaterial({ color: 0x8a2a20 })); lamp.position.y = -24; lamp.userData.noHit = true; group.add(lamp); return { group, lamp };
}
/** One finger of the claw, hung at its hinge: it bends out along +z and comes in again at its tip. */
export const talon = () => smooth('talon', () => [p(rod([[0, 0, 0], [0, -14, 17], [0, -36, 24], [0, -56, 14], [0, -66, 0]], 4.6, 22, 10), STEEL), p(new THREE.ConeGeometry(5.4, 18, 12), RED, 0, -69, -5, { rx: 0.65 - Math.PI }), p(ball(6, 14), BRASS), p(ball(5.6, 14), BRASS, 0, -36, 24)], tin);
export const LINKS = 18;
export const rope = () => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(7, 12, 9), new THREE.MeshStandardMaterial({ color: 0x9aa6b0, roughness: 0.3, metalness: 0.25 }), LINKS); m.frustumCulled = false; m.userData.noHit = true; m.castShadow = true; return m; };
