/**
 * The attic's moving pieces and its crew: lamps and their cords, the fuse and its box, the mirror ball under its cloth, the
 * skylight, the moths and the umbrella bat. Models only, about the origin with +z ahead; atticPlay.js says what they do.
 *
 *   lampBulb, lampShade, lampPaper      three lamps about the bulb's place; glowing(r) is the bulb itself, { mesh, set(k) }
 *   cord(n), fuse, fuseBox, fuseLever   a pull cord with its tassel, `n` long, hanging from the origin; the fuse box faces -x
 *   mirrorBall, ballCloth, skylight     the ball; its dust cloth; the window in the roof with the sky behind it
 *   mothBody, mothWing(i)               a moth; its right wing (the left one is that mirrored)
 *   batBody, batEyes, batRibs, batSilk  the boss: ribs and silk are one right wing, its root at the origin
 * Baked once per kind and shared (toybox/models.js model), lit by atticLight.js. Nothing three.js is built when this module loads.
 */
import { part, profile } from '../../core/meshkit.js';
import { canvasTexture, cushion, glows, stream, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';
import { lit } from './atticLight.js';

const TAU = Math.PI * 2, BRASS = 0xd9ae5a, IRON = 0x3a3e46, CREAM = 0xf3e6c8, RED = 0xc9382e, OAK = 0x8a5a34;
const smooth = (key, build, look = {}) => { const m = model(`attic.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.6, metalness: 0, ...look }); lit(m.material); return m; };
/** A sheet over a grid: at(u, v) → [x, y, z]; `color(u, v)` a hex or its brightness of `base`. */
function skin(nu, nv, at, base, shade = () => 1) {
    const pos = [], col = [], index = [], c = new THREE.Color(), b = new THREE.Color(base);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, j / nv)); c.copy(b).multiplyScalar(shade(i / nu, j / nv)); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, k = a + nu + 1; index.push(a, k, a + 1, a + 1, k, k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
    return part(g, null);
}
const CLOTH = { roughness: 1, side: 2 };

// --- Lamps ---
/** A bulb and the halo about it; k 0 … 1. Dark, it is grey glass. */
export function glowing(r, color = 0xffd48a) {
    const mesh = new THREE.Group(), mat = new THREE.MeshBasicMaterial(), off = new THREE.Color(0x15171c), on = new THREE.Color(color).multiplyScalar(1.6), halo = [0, 1, 2].map(i => glows([{ at: [0, 50, 0], w: r * 11, h: r * 11, color, k: 0.4, ry: i * Math.PI / 3 }])); // (glows measure from the floor, 50 below 0)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), mat); bulb.scale.y = 1.2; mesh.add(bulb, ...halo); for (const h of halo) h.userData.noHit = true;
    return { mesh, set(k) { mat.color.copy(off).lerp(on, k); for (const h of halo) { h.visible = k > 0.02; h.material.opacity = k; } } };
}
export const lampBulb = () => smooth('lamp.bulb', () => [p(cyl(8, 9, 20), IRON, 0, 26), p(cyl(9.5, 9.5, 4), BRASS, 0, 17), p(tube([[0, 36, 0], [2, 90, 0], [0, 150, 1], [0, 206, 0]], 1.8, 12), 0x1c1d20), ...[0, 1, 2, 3].map(i => p(new THREE.TorusGeometry(19, 1, 6, 20), BRASS, 0, 0, 0, { ry: i * Math.PI / 4, sy: 1.25 }))], { metalness: 0.3 });
export const lampShade = () => smooth('lamp.shade', () => {
    const out = [skin(40, 6, (u, v) => { const a = u * TAU, r = 30 + 24 * v + Math.abs(Math.sin(a * 10)) * 1.6; return [Math.cos(a) * r, 32 - 64 * v, Math.sin(a) * r]; }, 0xd9a24e, (u, v) => 0.75 + 0.25 * Math.abs(Math.sin(u * TAU * 10)) - 0.2 * v)];
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; out.push(p(cyl(0.9, 1.5, 11, 5), RED, Math.cos(a) * 54, -37, Math.sin(a) * 54)); }
    out.push(p(new THREE.TorusGeometry(54, 2, 6, 40), RED, 0, -31, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(31, 1.6, 6, 30), RED, 0, 32, 0, { rx: Math.PI / 2 }), p(ball(5), BRASS, 0, 38, 0));
    return out;
}, CLOTH);
export const lampPaper = () => smooth('lamp.paper', () => [skin(32, 24, (u, v) => { const a = u * TAU, t = 0.12 + v * (Math.PI - 0.24), r = 46 + (Math.round(v * 24) % 2 ? 0 : -2.2); return [Math.cos(a) * Math.sin(t) * r, Math.cos(t) * r, Math.sin(a) * Math.sin(t) * r]; }, 0xf1b28a, (u, v) => (Math.round(v * 24) % 2 ? 1 : 0.8)), p(cyl(8, 8, 4), IRON, 0, 46), p(cyl(8, 8, 4), IRON, 0, -46), p(tube([[0, 48, 0], [1, 100, 0], [0, 156, 0]], 1.4, 8), 0x1c1d20)], CLOTH);
export const cord = n => smooth(`cord.${n}`, () => [p(cyl(1, 1, n, 5), CREAM, 0, -n / 2), p(ball(5.5), RED, 0, -n), p(cyl(3, 7, 16, 10), RED, 0, -n - 11), p(cyl(4, 4, 3, 10), BRASS, 0, -n - 5)]);

// --- Power ---
export const fuse = () => { const m = smooth('fuse', () => [p(cyl(5, 5, 22, 14), CREAM), p(cyl(6, 6, 6, 14), BRASS, 0, 12), p(cyl(6, 6, 6, 14), BRASS, 0, -12), p(cyl(3, 3, 4, 10), RED, 0, 17)], { roughness: 0.3 }); m.material.emissive.set(0x5a4420); return m; };
export const fuseBox = () => smooth('fusebox', () => {
    const out = [p(cushion(20, 116, 88, 4), 0x59636e, -8), p(cushion(4, 100, 72, 2), 0x2b3036, -18), p(cushion(6, 114, 84, 3), 0x6c7884, -26, 0, 78, { ry: 1.1 }), p(box(1.4, 22, 26), 0xf2c21e, -22, 46, 0)];
    for (let i = 0; i < 3; i++) { out.push(p(cyl(8, 8, 9, 14), i === 1 ? 0x15171a : CREAM, -23, 14, -22 + i * 22, { rz: Math.PI / 2 })); if (i !== 1) out.push(p(cyl(4, 4, 4, 10), BRASS, -29, 14, -22 + i * 22, { rz: Math.PI / 2 })); }
    out.push(p(tube([[-4, 58, 10], [-4, 110, 12], [2, 170, 8], [2, 236, 0]], 4, 14), 0x20242a), p(tube([[-4, -58, -10], [-2, -130, -14], [2, -280, -10]], 4, 14), 0x20242a), p(box(12, 8, 44), 0x15171a, -22, -26, 0));
    return out;
}, { roughness: 0.4, metalness: 0.4 });
export const fuseLever = () => smooth('lever', () => [p(cyl(4, 4, 52, 10), 0xb9c1c9, -7, 0, 0, { rx: Math.PI / 2 }), p(box(5, 6, 30), 0xb9c1c9, -20, 0, -20, { ry: Math.PI / 2 }), p(ball(8), RED, -38, 0, -20)], { metalness: 0.3 });

// --- What hangs over the middle of the room ---
export const mirrorBall = () => {
    const m = model('attic.ball', () => {
        const out = [p(ball(42, 24), 0x49505c), p(cyl(9, 12, 12), 0x9aa4ae, 0, 44)];
        for (let j = -5; j <= 5; j++) { const lat = j * 0.27, n = Math.max(6, Math.round(26 * Math.cos(lat))); for (let i = 0; i < n; i++) { const a = i / n * TAU + j; out.push(p(box(9.4, 10.4, 2), [0xdfe9f2, 0xb7c9da, 0xf4e6f2, 0xc9e6ea][(i * 7 + j * 3 + 21) % 4], Math.sin(a) * Math.cos(lat) * 43, Math.sin(lat) * 43, Math.cos(a) * Math.cos(lat) * 43, { ry: a, rx: -lat, order: 'YXZ' })); } }
        return out;
    });
    Object.assign(m.material, { roughness: 0.15, metalness: 0.35 }); return lit(m.material) && m;
};
export const ballCloth = () => smooth('cloth', () => [skin(48, 14, (u, v) => { const a = u * TAU, fold = Math.sin(a * 7) * 7 * v * v, r = v < 0.45 ? 50 * Math.sin(v / 0.45 * Math.PI / 2) : v < 0.86 ? 50 - 30 * ((v - 0.45) / 0.41) ** 1.6 : 20 + (v - 0.86) * 90, y = v < 0.45 ? 50 * Math.cos(v / 0.45 * Math.PI / 2) : -(v - 0.45) * 190; return [Math.cos(a) * (r + fold), y, Math.sin(a) * (r + fold)]; }, 0xd7d0c0, (u, v) => 0.72 + 0.28 * Math.sin(u * TAU * 7) * v), p(new THREE.TorusGeometry(19, 3.4, 8, 24), RED, 0, -78, 0, { rx: Math.PI / 2 })], CLOTH);
/** 190 wide, 210 down the slope. The pane is a mesh of its own: { group, pane }. */
/**
 * The skylight about the middle of its opening in the boards of the slope at +z: the leaf in it, hinged at its upper edge, and
 * behind it the night: clouds, a moon and rain, which the morning takes the place of. set({ handle, open, flash, dawn, t }).
 */
export function skylight() {
    const group = new THREE.Group(), leaf = new THREE.Group(), grip = smooth('sky.grip', () => [p(cyl(5, 5, 10, 14), BRASS, 0, 0, -5, { rx: Math.PI / 2 }), p(cushion(9, 40, 7, 3), BRASS, 0, 14, -11), p(cushion(26, 12, 4, 2), BRASS, 0, 0, -1)]);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(182, 200), new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
    glass.position.y = -107; leaf.position.y = 107; grip.position.set(0, -202, -5); group.rotation.x = -Math.PI / 4; // local +y up the slope, +z out into the night
    leaf.add(smooth('skylight', () => [p(cushion(13, 214, 14, 3), CREAM, -93, -107), p(cushion(13, 214, 14, 3), CREAM, 93, -107), p(cushion(199, 13, 14, 3), CREAM, 0, -6), p(cushion(199, 16, 14, 3), CREAM, 0, -206), p(cushion(8, 204, 9, 2), CREAM, 0, -107), p(cushion(186, 8, 9, 2), CREAM, 0, -107), ...[-60, 60].map(x => p(cyl(5, 5, 26, 12), BRASS, x, 0, -4, { rz: Math.PI / 2 }))]), glass, grip);
    const sky = (paint) => { const map = canvasTexture(512, 512, paint), m = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, depthWrite: false })); m.rotation.y = Math.PI; return m; }, puffs = (ctx, w, h, colors, seed) => { const r = stream(seed); for (let i = 0; i < 150; i++) { const x = r(0, w), y = r(0, h), k = r(18, 54), g = ctx.createRadialGradient(x, y, 0, x, y, k); const c = colors[i % colors.length]; g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); ctx.fillStyle = g; ctx.fillRect(x - k, y - k, 2 * k, 2 * k); } };
    const morning = sky((ctx, w, h) => { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7fbdf0'); g.addColorStop(0.55, '#ffe2a8'); g.addColorStop(1, '#ffb45e'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); puffs(ctx, w, h, ['rgba(255,255,255,0.5)', 'rgba(255,220,180,0.4)'], 5); const s = ctx.createRadialGradient(236, 236, 8, 236, 236, 120); s.addColorStop(0, '#fffef0'); s.addColorStop(0.25, 'rgba(255,248,210,0.95)'); s.addColorStop(1, 'rgba(255,230,160,0)'); ctx.fillStyle = s; ctx.fillRect(0, 0, w, h); });
    const night = sky((ctx, w, h) => { ctx.fillStyle = '#2c4a78'; ctx.fillRect(0, 0, w, h); const s = ctx.createRadialGradient(286, 236, 6, 286, 236, 110); s.addColorStop(0, '#f2f6ff'); s.addColorStop(0.13, '#dfe9ff'); s.addColorStop(0.17, 'rgba(150,185,240,0.6)'); s.addColorStop(1, 'rgba(110,150,215,0)'); ctx.fillStyle = s; ctx.fillRect(0, 0, w, h); puffs(ctx, w, h, ['rgba(20,32,58,0.5)', 'rgba(74,104,152,0.4)', 'rgba(14,22,42,0.5)'], 9); });
    morning.position.z = 330; night.position.z = 328; night.renderOrder = -1; morning.renderOrder = -2;
    const r = stream(31), drops = Array.from({ length: 70 }, () => [r(-260, 260), r(0, 500), r(20, 200)]), pos = new Float32Array(drops.length * 6), rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: 0xa9c6f2, transparent: true, opacity: 0.5, fog: false })); rain.frustumCulled = false;
    group.add(leaf, morning, night, rain); group.traverse(o => { o.userData.noHit = true; });
    return { group, set({ handle, open, flash, dawn, t }) {
        grip.rotation.z = -handle * Math.PI / 2; leaf.rotation.x = -1.05 * open; // (its lower edge goes out)
        night.material.color.setScalar(0.85 + 1.5 * flash); night.material.opacity = 1 - dawn; night.visible = dawn < 1; morning.visible = dawn > 0; rain.visible = dawn < 0.7; rain.material.opacity = 0.5 * (1 - dawn);
        if (rain.visible) { drops.forEach(([x, y, z], i) => { const v = 250 - (y + t * 620) % 500; pos.set([x, v, z + v * 0.25, x + 4, v + 34, z + v * 0.25 + 9], i * 6); }); rain.geometry.attributes.position.needsUpdate = true; }
    } };
}

// --- Moths ---
export const mothBody = () => smooth('moth.body', () => {
    const out = [p(ball(6.5, 12), 0xcdb994, 0, 0, 9), p(ball(8, 12), 0xe2d2b0, 0, 0, 0, { sz: 1.3 }), p(ball(6.4, 12), 0xa98e66, 0, -1, -14, { sz: 2 })];
    for (let i = 0; i < 4; i++) out.push(p(new THREE.TorusGeometry(6.2 - i * 0.7, 1, 6, 14), 0x6e5638, 0, -1, -9 - i * 4));
    for (const s of [-1, 1]) { out.push(p(ball(2.8, 10), 0xffb45a, s * 4, 2, 13)); for (let k = 0; k < 5; k++) out.push(p(box(6 - k * 0.8, 0.7, 0.7), 0x6e5638, s * (5 + k * 1.6), 5 + k * 1.8, 15 + k * 2.4)); out.push(p(tube([[s * 2, 3, 13], [s * 6, 9, 20], [s * 11, 12, 26]], 0.7, 8, 5), 0x6e5638)); }
    return out;
}, { roughness: 1 });
export const mothWing = i => smooth(`moth.wing.${i}`, () => {
    const tone = [0xb79a6c, 0x9c8f86, 0xc2a08a][i % 3], out = [];
    for (const [a, len, wide] of [[0.5, 44, 24], [-0.55, 32, 22]]) { const c = Math.cos(a), s = Math.sin(a); out.push(skin(10, 8, (u, v) => { const r = 3 + len * u, w = (v - 0.5) * 2 * wide * Math.sin(Math.min(1, u * 1.15 + 0.12) * 2.2) * 0.8; return [c * r - s * w, 1.5 * Math.sin(u * 3), s * r + c * w]; }, tone, (u, v) => (Math.hypot((u - 0.62) * 2, v - 0.5) < 0.2 ? 0.3 : Math.hypot((u - 0.62) * 2, v - 0.5) < 0.32 ? 1.7 : 0.7 + 0.4 * Math.sin(u * 15) ** 2))); }
    return out;
}, { roughness: 1, side: 2 });

// --- The bat: an umbrella with a will of its own ---
const RIBS = [[0.45, 118], [1.0, 142], [1.55, 136], [2.1, 112], [2.65, 82]]; // angle from ahead, length
const ribAt = (a, len, t) => [Math.sin(a) * len * t, 8 + 26 * Math.sin(Math.min(1, t * 1.05) * Math.PI) - 10 * t, Math.cos(a) * len * t - 4];
export const batRibs = () => smooth('bat.ribs', () => RIBS.flatMap(([a, len]) => [p(tube([0, 0.25, 0.5, 0.75, 1].map(t => ribAt(a, len, t)), 2.1, 14), 0xc3ccd6), p(ball(4, 8), BRASS, ...ribAt(a, len, 1)), p(tube([[0, 2, 0], ribAt(a, len, 0.5).map((v, k) => (k === 1 ? v - 2 : v))], 1.4, 2, 5), 0x8d98a4)]), { metalness: 0.45, roughness: 0.3 });
export const batSilk = () => smooth('bat.silk', () => RIBS.slice(1).map(([a1, l1], i) => { const [a0, l0] = RIBS[i]; return skin(8, 9, (u, v) => { const k = Math.sin(u * Math.PI), a = a0 + (a1 - a0) * u, [x, y, z] = ribAt(a, (l0 + (l1 - l0) * u) * (1 - 0.17 * k * v), v); return [x, y + 1 - 5 * k * v, z]; }, i % 2 ? 0x5c2f86 : 0x2e2348, (u, v) => (v > 0.88 ? 1.9 : 0.8 + 0.35 * v)); }), CLOTH);
export const batBody = () => smooth('bat.body', () => {
    const FUR = 0x3a2d4a, out = [p(ball(24, 18), FUR, 0, 0, 0, { sz: 1.35 }), p(ball(19, 18), 0x46375a, 0, 9, 32), p(ball(9, 12), 0x6b5584, 0, 4, 48, { sy: 0.8 }), p(ball(3, 8), 0x1a1420, 0, 7, 56), p(ball(15, 14), 0x7a6690, 0, -9, 10, { sz: 1.5 })];
    for (let i = 0; i < 46; i++) { const a = i * 2.4, z = -26 + (i * 17) % 50, r = 23 * Math.sqrt(Math.max(0.1, 1 - (z / 34) ** 2)); if (Math.abs(Math.sin(a)) > 0.93) continue; out.push(p(new THREE.ConeGeometry(4, 13, 5), i % 2 ? FUR : 0x524066, Math.sin(a) * r, Math.cos(a) * r, z, { rz: -a, rx: -0.5, order: 'ZXY' })); }
    for (const s of [-1, 1]) { out.push(p(new THREE.ConeGeometry(9, 32, 10), FUR, s * 13, 34, 27, { rz: -s * 0.35, sz: 0.5 }), p(new THREE.ConeGeometry(5.5, 22, 10), 0xb0708e, s * 13, 32, 30, { rz: -s * 0.35, sz: 0.4 }), p(new THREE.ConeGeometry(2, 10, 6), 0xfaf5ea, s * 5, -5, 50, { rx: Math.PI })); for (let k = 0; k < 3; k++) out.push(p(tube([[s * 8, -20, -2 + k * 3], [s * 11, -31, 1 + k * 5], [s * 9, -36, 6 + k * 6]], 1.8, 6, 5), 0x1f1828)); }
    // The shaft runs through him: its ferrule over his head, the crook for a tail
    out.push(p(cyl(3.4, 3.4, 96, 10), 0xc3ccd6, 0, 6, -44, { rx: Math.PI / 2 }), p(tube([[0, 6, -86], [0, 6, -122], [0, -2, -140], [0, -20, -146], [0, -34, -136], [0, -36, -122]], 6.5, 28, 10), OAK), p(cyl(7.4, 7.4, 8, 12), BRASS, 0, 6, -88, { rx: Math.PI / 2 }), p(profile([[-12, 0], [0, 5], [12, 0], [0, -5]], 5, 1), RED, 0, -15, 40));
    return out;
}, { roughness: 0.95 });
/** His eyes burn by themselves: in the dark they are all there is. */
export function batEyes() {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffd21e });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(5.4, 14, 10), m), pupil = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0x14060a })); e.position.set(s * 8.5, 14, 46); e.scale.y = 0.85; pupil.position.set(s * 8, 13.6, 50.6); g.add(e, pupil); }
    const h = glows([-1, 1].map(s => ({ at: [s * 8.5, 64, 53], w: 40, h: 40, color: 0xffb01e, k: 0.7 }))); h.userData.noHit = true; g.add(h);
    return g;
}
/** The morning in the dust: slabs of light from the skylight's middle (the origin) down along `to`, `long` units. */
export function sunShaft(to, long) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, fog: false }), pos = [], col = [];
    for (let i = 0; i < 9; i++) { // side by side across the window, brightest at the top
        const x = -84 + i * 21, a = [x, 66, -66], b = [x, -66, 66], down = q => q.map((v, k) => v + to[k] * long);
        for (const [q, k] of [[a, 1], [b, 1], [down(b), 0], [a, 1], [down(b), 0], [down(a), 0]]) { pos.push(...q); col.push(k, k, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, mat); mesh.renderOrder = 2; return { mesh, set(k) { mesh.visible = k > 0.01; mat.opacity = 0.11 * k; } };
}
