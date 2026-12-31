/**
 * What moves on the frozen pond. Models only, origins on the ice with +z ahead unless said otherwise; pondPlay.js and pondPike.js say what they do.
 *
 *   hovercraft(look)   Pufek, or another one like him ({ id, hull, deep, trim }: his colours): { root, pose(t, { rev, turn, blow, ask }, dt) }, about 90 long and 60 wide
 *   lantern      a lantern in the ice: { root, light(k): how much of it glows } · puck, boulder(i), rubble, float
 *   penguin(i)   a plush penguin: { root, pose(t, { hop, wave, lie, kick, lean: he holds out against the wind }) }, about 44 tall
 *   pike         { root, tail, pose(t, { swim, arch, jaw, cross, shut, dizzy }), mouth(out): where the hook sits, hook }, PIKE.long from nose to tail, origin in his middle
 *   rope(n, r, color)     a cord through n points: { mesh, set(points) } with points as Vector3
 *   crack        broken ice as a flat patch of radius 1
 * Baked once per kind and shared (toybox/models.js model), but for the pike's skin, which bends. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { canvasTexture, cushion, stream, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';

const TAU = Math.PI * 2, ORANGE = 0xe8542f, DEEP = 0xb83a1c, CREAM = 0xfff3e0, DARK = 0x2a303a, RUBBER = 0x39424f, STEEL = 0xc4ccd4, BRASS = 0xd9ae5a, YELLOW = 0xf0b832, GLASS = 0xbfe0ea, WHITE = 0xfdfcf6, COAL = 0x22252c, BEAK = 0xf09a2a, MOSS = 0x5d7a3a, OLIVE = 0x3f5a2c, SPOT = 0xd8e08a, BELLY = 0xf2ecc4, FIN = 0xd9683a;
export const PIKE = Object.freeze({ long: 240, half: 120, r: 27, mouth: 104 });
const smooth = (key, build, { emissive = 0, ...look } = {}) => { const m = model(`pond.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.55, metalness: 0.03, side: THREE.DoubleSide, ...look }); m.material.emissive.setHex(emissive); m.userData.noHit = true; return m; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
const FRONT = { rx: Math.PI / 2 }, lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- Pufek ---------------------------------------------------------------------------------------------------------------------------------------
export function hovercraft({ id = '', hull = ORANGE, deep = DEEP, trim = YELLOW } = {}) {
    const root = new THREE.Group(), body = group(root); let turn = 0;
    const skirt = group(root); skirt.add(smooth('skirt', () => [p(cushion(62, 15, 92, 7.5, 1), RUBBER, 0, 8, 0), ...Array.from({ length: 26 }, (_, i) => { const a = i / 26 * TAU, s = Math.sin(a), c = Math.cos(a), q = 1 / Math.max(Math.abs(s) / 30, Math.abs(c) / 45); return p(cushion(9, 13, 6, 2.6), i % 2 ? 0x465062 : RUBBER, s * Math.min(q, 47), 7, c * Math.min(q, 47), { ry: a }); })], { roughness: 0.75 }));
    body.add(smooth(`hull${id}`, () => [
        p(cushion(56, 10, 86, 4.6, 1), hull, 0, 19, 0), p(cushion(58, 3, 88, 1.4), CREAM, 0, 15.6, 0), p(cushion(38, 3, 40, 1.2), deep, 0, 24.6, 20),
        // The cabin: two windows for eyes, a smiling bumper below them
        p(cushion(34, 20, 34, 7, 1), CREAM, 0, 34, 14), p(cushion(37, 4, 38, 1.8), hull, 0, 45, 13), p(tube([[-24, 17, 40], [-13, 13, 47], [0, 11.6, 48.6], [13, 13, 47], [24, 17, 40]], 2.8, 24, 9), trim), ...[-1, 1].flatMap(s => [p(cyl(3.6, 3.6, 4, 18), 0xfff6d2, s * 20, 25, 41, FRONT), p(new THREE.TorusGeometry(3.8, 0.9, 8, 18), BRASS, s * 20, 25, 43)]),
        // A lifebelt, a crate, a flag stick
        p(new THREE.TorusGeometry(7.4, 2.4, 10, 26), WHITE, -18.6, 34, 13, { ry: Math.PI / 2 }), ...[0, 1, 2, 3].map(k => p(cushion(5.2, 5.2, 3.4, 1), hull, -18.8, 34 + Math.cos(k * 1.571) * 7.4, 13 + Math.sin(k * 1.571) * 7.4, { ry: Math.PI / 2 })), p(cushion(13, 9, 11, 1.4), 0xb98650, 17, 28, -10), p(cyl(0.7, 0.7, 24, 6), STEEL, 17, 58, 0), p(profile([[0, 0], [15, -5], [0, -10]], 0.8, 0.2), trim, 17, 69, 0, { ry: Math.PI / 2 }),
        // The duct of the big fan
        p(new THREE.TorusGeometry(24, 3.6, 12, 44), hull, 0, 47, -28), p(new THREE.TorusGeometry(24, 3, 10, 44), CREAM, 0, 47, -38), p(lathe([[23.6, 0], [25.6, 0], [25.6, 11], [23.6, 11]], 44), DARK, 0, 47, -39, FRONT), ...[-1, 1].map(s => p(cushion(5, 22, 13, 2), deep, s * 19, 27, -33, { rz: s * 0.3 })), ...[0, 1, 2].map(k => p(cushion(47, 2, 2, 0.8), STEEL, 0, 47, -27, { rz: k * Math.PI / 3 })),
    ], { metalness: 0.05, roughness: 0.38 }));
    body.add(smooth('cabin.glass', () => [...[-1, 1].map(s => p(cushion(13.4, 11, 2, 1), 0x24344a, s * 8, 36, 30.6)), ...[-1, 1].map(s => p(cushion(1.6, 10, 20, 0.8), 0x24344a, s * 17.2, 36, 15))], { roughness: 0.12 }), smooth('cabin.eyes', () => [-1, 1].flatMap(s => [p(ball(4.3, 16), WHITE, s * 8, 36, 31.8, { sz: 0.4 }), p(ball(2.3, 12), COAL, s * 7, 35.6, 33.4, { sz: 0.4 }), p(ball(0.8, 8), WHITE, s * 6.2, 36.8, 34.2)]), { roughness: 0.2 }));
    const fan = group(body, 0, 47, -32); fan.add(smooth(`fan${id}`, () => [p(ball(5, 14), trim, 0, 0, 2, { sz: 1.3 }), ...[0, 1, 2, 3, 4].map(k => p(cushion(7, 20, 1.6, 0.7), CREAM, Math.sin(k * 1.257) * 12, Math.cos(k * 1.257) * 12, 0, { rz: -k * 1.257, ry: 0.5 }))]));
    const rudders = [-12, 0, 12].map(x => { const g = group(body, x, 47, -40); g.add(smooth(`rudder${id}`, () => [p(cushion(2, 34, 14, 0.9), trim, 0, 0, -7), p(cyl(1.3, 1.3, 40, 8), STEEL, 0, 0, 0)])); return g; });
    return { root, pose(t, { rev = 0.3, turn: ask = 0, blow = 0, ask: side = 0 }, dt = 1) {
        fan.rotation.z += (0.12 + 0.75 * rev) * dt; turn += (ask - turn) * 0.2; rudders.forEach(g => { g.rotation.y = turn * 0.55; g.scale.y = 1 - 0.08 * blow * (0.5 + 0.5 * Math.sin(t * 1.4)); });
        const b = Math.sin(t * 0.11) * 0.6 + Math.sin(t * 0.9) * 0.25 * rev; body.position.y = 2 + b; body.rotation.z = Math.sin(t * 0.07) * 0.012 - side * 0.03; skirt.scale.set(1 + 0.03 * Math.sin(t * 0.5) * rev, 1 + 0.05 * Math.sin(t * 0.33), 1 + 0.02 * Math.sin(t * 0.41));
    } };
}

// --- What lies on the ice -------------------------------------------------------------------------------------------------------------------------
export function lantern() {
    const root = new THREE.Group(); root.add(smooth('lantern', () => [p(lathe([[0, 0], [15, 0], [16, 3], [11, 6], [0, 6]], 8), DARK), p(lathe([[14, 24], [15, 26], [6, 35], [4, 39], [0, 39]], 8), DARK), ...[0, 1, 2, 3].map(k => p(cyl(1.1, 1.1, 20, 6), DARK, Math.sin(k * 1.571 + 0.785) * 11, 15, Math.cos(k * 1.571 + 0.785) * 11)), p(new THREE.TorusGeometry(6, 1.1, 8, 20), BRASS, 0, 43, 0), p(cyl(3.4, 3.8, 9, 14), CREAM, 0, 10, 0)], { metalness: 0.2, roughness: 0.45 }));
    const glass = smooth('lantern.glass', () => [p(lathe([[10, 6], [10.6, 24]], 8), GLASS)], { transparent: true, opacity: 0.35, depthWrite: false }), flame = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd070 })); flame.position.y = 18; flame.userData.noHit = true; root.add(glass, flame);
    return { root, light(k, t = 0) { flame.visible = k > 0.02; flame.scale.set(k * 1.2, k * (1.9 + 0.3 * Math.sin(t * 0.4)), k * 1.2); glass.material.opacity = 0.35 + 0.45 * k; glass.material.emissive.setHex(0xffa030).multiplyScalar(k * 0.9); } };
}
export const puck = () => smooth('puck', () => [p(cyl(12.5, 12.5, 7, 36), COAL, 0, 4, 0), p(new THREE.TorusGeometry(12.3, 1, 8, 36), 0x4a5060, 0, 7, 0, FRONT), p(cyl(8, 8, 0.8, 30), YELLOW, 0, 7.6, 0), p(cyl(5.4, 5.4, 0.9, 26), COAL, 0, 7.8, 0)], { roughness: 0.35 });
const stone = (r, seed) => { const g = new THREE.SphereGeometry(r, 26, 16), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, w = 1 + 0.07 * Math.sin(x * 5 + seed) + 0.06 * Math.cos(z * 6 - seed * 2) + 0.04 * Math.sin(x * 11 + z * 9); P.setXYZ(i, x * r * w, y * r * 0.36, z * r * w); } g.computeVertexNormals(); return g; };
export const boulder = i => smooth(`boulder${i}`, () => [p(stone(39, i * 2 + 1), 0x7d8794, 0, -5, 0), p(stone(20, i + 5), 0x939dab, 7, 1.5, -6), p(stone(24, i + 9), 0xf2f7ff, -9, 1.5, 7, { sy: 0.7 }), ...[0, 1, 2, 3, 4].map(k => p(stone(6 + k % 3 * 2, k), 0x6b7582, Math.sin(k * 1.3 + i) * 40, 0, Math.cos(k * 1.3 + i) * 40))], { roughness: 0.92 });
export const rubble = () => smooth('rubble', () => Array.from({ length: 13 }, (_, k) => { const a = k * 2.4, q = 8 + k * 3.4; return p(stone(5 + k % 4 * 2.6, k), [0x7d8794, 0x939dab, 0x6b7582][k % 3], Math.sin(a) * q, 0.5, Math.cos(a) * q); }), { roughness: 0.92 });
export const float = () => smooth('float', () => [p(lathe([[0, -9], [6, -6], [9.6, 0]], 24), WHITE), p(lathe([[9.6, 0], [6.4, 6.6], [0, 9.6]], 24), 0xe0342a), p(cyl(1.4, 1.4, 34, 8), 0xe0342a, 0, 14, 0), p(ball(2.6, 10), YELLOW, 0, 31, 0)], { roughness: 0.25 });
export function rope(n, r, color = 0xf4ecd8) {
    const sides = 5, pos = new Float32Array(n * sides * 3), ix = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides; ix.push(a, a + sides, b, b, a + sides, b + sides); }
    const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3); P.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', P); geo.setIndex(ix); const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })); mesh.frustumCulled = false; mesh.userData.noHit = true; const d = new THREE.Vector3();
    return { mesh, set(points) { for (let i = 0; i < n; i++) { const a = points[Math.min(i, points.length - 1)]; d.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, Math.min(i, points.length - 1) - 1)]); const l = Math.hypot(d.x, d.z) || 1, ux = d.z / l, uz = -d.x / l; for (let k = 0; k < sides; k++) { const q = k / sides * TAU, j = (i * sides + k) * 3; pos[j] = a.x + ux * Math.cos(q) * r; pos[j + 1] = a.y + Math.sin(q) * r; pos[j + 2] = a.z + uz * Math.cos(q) * r; } } P.needsUpdate = true; } };
}
let cracked = null;
export function crack(color = 0xffffff) {
    cracked ??= canvasTexture(512, 512, (c, w) => { const r = stream(17), m = w / 2; c.clearRect(0, 0, w, w); c.strokeStyle = '#ffffff'; c.lineCap = 'round'; for (let i = 0; i < 17; i++) { let a = i / 17 * TAU + r(-0.1, 0.1), x = m, y = m, wd = 7; for (let j = 0; j < 7; j++) { const q = m * r(0.1, 0.17), u = x + Math.cos(a) * q, v = y + Math.sin(a) * q; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); if (j > 1 && r() < 0.6) { const b = a + r(-0.9, 0.9); c.lineWidth = wd * 0.5; c.beginPath(); c.moveTo(u, v); c.lineTo(u + Math.cos(b) * q, v + Math.sin(b) * q); c.stroke(); } x = u; y = v; a += r(-0.35, 0.35); wd *= 0.74; } } for (const q of [0.24, 0.44, 0.66]) { c.lineWidth = 3; for (let i = 0; i < 14; i++) { if (r() < 0.3) continue; const a = i / 14 * TAU, b = a + TAU / 15; c.beginPath(); c.moveTo(m + Math.cos(a) * m * q * r(0.9, 1.1), m + Math.sin(a) * m * q); c.lineTo(m + Math.cos(b) * m * q, m + Math.sin(b) * m * q * r(0.9, 1.1)); c.stroke(); } } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cracked, color, transparent: true, depthWrite: false })); m.renderOrder = 3; m.userData.noHit = true; return m;
}

// --- Penguins --------------------------------------------------------------------------------------------------------------------------------------
const SCARF = [0xd23a32, 0x2f6fc0, 0x3f9a5c, 0xe8a020, 0x8a4ab0];
export function penguin(i) {
    const root = new THREE.Group(), body = group(root); root.rotation.order = 'YXZ';
    body.add(smooth(`penguin${i % 5}`, () => [p(ball(14, 26), 0x2f3a58, 0, 16, 0, { sy: 1.15 }), p(ball(12, 24), WHITE, 0, 14.6, 4, { sy: 1.05, sz: 0.88 }), p(ball(10.6, 24), 0x2f3a58, 0, 34, 0), ...[-1, 1].flatMap(s => [p(ball(5.4, 16), WHITE, s * 4, 34.4, 5.6, { sz: 0.75 }), p(ball(1.9, 10), COAL, s * 3.7, 35.4, 9.6), p(ball(0.6, 6), WHITE, s * 3.2, 36.1, 11), p(ball(2.1, 10), 0xf0a0a0, s * 7.6, 31.6, 7.4, { sz: 0.5 }), p(ball(5.6, 14), BEAK, s * 6.4, 1.8, 5, { sy: 0.36, sz: 1.4 })]), p(new THREE.ConeGeometry(2.8, 7, 12), BEAK, 0, 32, 12, FRONT), p(new THREE.TorusGeometry(9.6, 2.9, 10, 26), SCARF[i % 5], 0, 26, 0, FRONT), p(cushion(5, 13, 2.6, 1.2), SCARF[i % 5], 6, 19, 11.6, { rz: 0.15 }), p(cushion(5.2, 1.6, 2.8, 0.7), CREAM, 6.6, 14.8, 11.8, { rz: 0.15 }), p(ball(5, 12), 0x2f3a58, 0, 6, -12, { sy: 0.5 })], { roughness: 0.96 }));
    const wings = [-1, 1].map(s => { const g = group(body, s * 12.6, 24, 0); g.add(smooth('penguin.wing', () => [p(ball(5.4, 14), 0x2f3a58, 0, -8, 0, { sx: 0.4, sy: 1.8 })], { roughness: 0.96 })); return g; });
    const stick = group(wings[1], 1, -15, 4); stick.add(smooth('stick', () => [p(cyl(1.1, 1.1, 34, 8), 0xc99a5c, 0, 5, 0), p(cushion(2.4, 5, 15, 1), 0xc99a5c, 0, -11.6, 6), p(cyl(1.3, 1.3, 7, 8), SCARF[i % 5], 0, 20, 0)]));
    return { root, body, wings, stick, pose(t, { hop = 0, wave = 0, lie = 0, kick = 0, lean = 0 }) { body.position.y = Math.abs(Math.sin(hop)) * 5 * (1 - lie) + 9 * lie; body.rotation.set(1.45 * lie + 0.45 * lean, 0, 0.14 * Math.sin(hop) * (1 - lie)); wings.forEach((g, k) => { const s = k ? 1 : -1; g.rotation.set(k ? -1.5 * kick - 0.25 : 0, 0, s * (0.25 + 1.9 * wave + (0.5 + 0.5 * Math.sin(t * 0.5 + k)) * (0.5 * wave + 0.6 * lie))); }); stick.visible = lie < 0.4 && wave < 0.5; } };
}

// --- The pike ----------------------------------------------------------------------------------------------------------------------------------------
/** How thick he is at k (0 the tail … 1 the snout), as shares of PIKE.r: up and down, and to the sides. */
const girth = k => { const g = k < 0.12 ? 0.3 + k * 1.6 : k < 0.72 ? 0.49 + 0.51 * Math.sin((k - 0.12) / 0.6 * Math.PI * 0.62) : 0.93 - (k - 0.72) * 1.3; return [g, k > 0.78 ? g * (1 + (k - 0.78) * 0.7) : g * 0.86]; };
function skin() { // one hull from tail to eyes, bent anew every frame
    const N = 44, M = 26, pos = [], col = [], ix = [], c = new THREE.Color(), back = new THREE.Color(OLIVE), side = new THREE.Color(MOSS), belly = new THREE.Color(BELLY), spot = new THREE.Color(SPOT);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const k = j / N * 0.86, [h, w] = girth(k), a = i / M * TAU, y = Math.cos(a), dots = Math.sin(k * 74 + (Math.round(y * 3) % 2) * 1.6) * Math.cos(y * 9.5); pos.push(Math.sin(a) * w * PIKE.r, y * h * PIKE.r, (k - 0.5) * PIKE.long); c.copy(y > 0.35 ? back : side).lerp(belly, Math.max(0, Math.min(1, (-y - 0.25) * 3))); if (y > -0.35 && y < 0.86 && dots > 0.42) c.lerp(spot, 0.8); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i; ix.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export function pike() {
    const root = new THREE.Group(), geo = skin(), P = geo.attributes.position, rest = P.array.slice(), look = { flatShading: false, roughness: 0.3, metalness: 0.04, side: THREE.DoubleSide }; root.rotation.order = 'YXZ';
    const hull = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, ...look })); hull.castShadow = true; hull.frustumCulled = false; hull.userData.noHit = true; root.add(hull);
    const fan = (pts, d = 1.6) => profile(pts, d, 0.5), fins = [], fin = (z, y, x, build, key, t = {}) => { const g = group(root, x, y, z); Object.assign(g.rotation, t); g.add(smooth(`pike.${key}`, build, { roughness: 0.4 })); g.userData = { z, x, y }; fins.push(g); return g; };
    const tail = fin(-PIKE.half, 0, 0, () => [p(fan([[0, 5], [-34, 32], [-26, 4], [-26, -4], [-34, -32], [0, -5]], 2.4), FIN, 0, 0, 0, { ry: -Math.PI / 2 }), ...[-20, -10, 10, 20].map(y => p(cushion(3, 1.4, 24, 0.5), 0x8a3a1c, 0, y, -16, { rx: y * 0.03 }))], 'tail'); fin(-66, 17, 0, () => [p(fan([[16, 0], [-6, 27], [-24, 21], [-20, 0]]), FIN, 0, 0, 0, { ry: -Math.PI / 2 })], 'back'); fin(-64, -13, 0, () => [p(fan([[14, 0], [-10, -19], [-22, -14], [-16, 0]]), FIN, 0, 0, 0, { ry: -Math.PI / 2 })], 'under');
    const arms = [-1, 1].map(s => { const g = fin(38, -9, s * 20, () => [p(ball(13, 16), FIN, 9, 0, -4, { sy: 0.14, sz: 0.62 }), ...[-3, 1, 5].map(z => p(cushion(20, 1.4, 1.4, 0.5), 0x8a3a1c, 10, 0.8, z - 5))], 'arm'); g.scale.x = s; return g; });
    // The head: a duck's bill with an underbite, eyes that take everything amiss
    const head = group(root, 0, 0, 72); head.add(smooth('pike.head', () => [p(ball(1, 30), OLIVE, 0, 3, 0, { sx: 22, sy: 19, sz: 27 }), p(ball(1, 26), MOSS, 0, 3.6, 24, { sx: 17.5, sy: 8.6, sz: 27 }), p(ball(1, 18), OLIVE, 0, 7.4, 27, { sx: 9, sy: 5.6, sz: 22 }), ...[-1, 1].flatMap(s => [p(ball(1.5, 8), COAL, s * 5, 10.4, 43), p(ball(1, 14), SPOT, s * 19, 0, -3, { sx: 3.4, sy: 8, sz: 9 }), p(ball(1, 12), SPOT, s * 13.5, 5, 26, { sx: 2, sy: 1.8, sz: 4 })]), ...Array.from({ length: 9 }, (_, k) => { const a = (k - 4) * 0.36; return p(new THREE.ConeGeometry(1.5, 5.4, 7), WHITE, Math.sin(a) * 14.6, -2.6, 24 + Math.cos(a) * 21, { rx: Math.PI }); })], { roughness: 0.28 }));
    const jaw = group(head, 0, -6, 2); jaw.add(smooth('pike.jaw', () => [p(ball(1, 26), BELLY, 0, -2, 22, { sx: 18.6, sy: 6.8, sz: 31 }), p(ball(1, 20), 0xc8605a, 0, 2.4, 20, { sx: 13, sy: 3, sz: 25 }), ...Array.from({ length: 9 }, (_, k) => { const a = (k - 4) * 0.36; return p(new THREE.ConeGeometry(1.8, 7, 7), WHITE, Math.sin(a) * 15.6, 4, 22 + Math.cos(a) * 25.6); })], { roughness: 0.3 }));
    const eyes = [-1, 1].map(s => { const g = group(head, s * 13.4, 15.6, 8); g.add(smooth('pike.eye', () => [p(ball(8.4, 22), WHITE), p(ball(4.8, 16), 0xe8a020, 0, 0.6, 5, { sz: 0.6 }), p(ball(2.8, 14), COAL, 0, 0.8, 7.4, { sz: 0.5 }), p(ball(1, 8), WHITE, 1.5, 2.6, 8.4)], { roughness: 0.12 })); g.rotation.y = s * 0.42; return g; }), lids = eyes.map(e => { const g = group(e, 0, 0, 0); g.add(smooth('pike.lid', () => [p(new THREE.SphereGeometry(9.3, 22, 10, 0, TAU, 0, Math.PI * 0.42), OLIVE)], { roughness: 0.35 })); return g; });
    // The old hook in the corner of his mouth, and what is left of a swelling round it
    const hook = group(head, 14, -3, 32); hook.add(smooth('pike.hook', () => [p(tube([[0, 13, 0], [0, 2, 0], [0, -7, 2], [0, -10, 8], [0, -6, 13], [0, 0, 13]], 1.7, 26, 8), BRASS), p(new THREE.TorusGeometry(3.2, 1.1, 8, 16), BRASS, 0, 16, 0), p(new THREE.ConeGeometry(2.6, 6, 8), BRASS, 0, 1.6, 12)], { metalness: 0.5, roughness: 0.3 }), smooth('pike.sore', () => [p(ball(5.6, 14), 0xe8705a, -1, 1, 1, { sz: 1.2 })]));
    const bend = (z, t, swim, arch) => { const q = Math.max(0, (60 - z) / 180); return [Math.sin(t * 0.13 + z * 0.026) * 26 * swim * q * q, -arch * 0.0032 * (z - 10) * (z - 10)]; };
    return {
        root, tail, hook, skin: hull, mouth: out => hook.localToWorld(out.set(0, 14, 0)),
        /** swim 0 … 1.5: his tail beats; arch −1 … 1: he bends down at both ends; jaw 0 … 1; cross −1 … 1; shut: his eyes; dizzy */
        pose(t, { swim = 0.6, arch = 0, jaw: open = 0.1, cross = 0.7, shut = 0, dizzy = 0 }) {
            for (let i = 0; i < P.count; i++) { const z = rest[i * 3 + 2], [x, y] = bend(z, t, swim, arch); P.array[i * 3] = rest[i * 3] + x; P.array[i * 3 + 1] = rest[i * 3 + 1] + y; } P.needsUpdate = true;
            for (const g of fins) { const { x, y, z } = g.userData, [dx, dy] = bend(z, t, swim, arch); g.position.set(x + dx, y + dy, z); } tail.rotation.y = -Math.cos(t * 0.13 - PIKE.half * 0.026) * 0.55 * swim; tail.rotation.x = -arch * 0.8; arms.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * (0.3 + 0.35 * Math.sin(t * 0.09 + i)) * -1; });
            head.position.y = -arch * 0.0032 * 62 * 62; head.rotation.set(arch * 0.4, dizzy * 0.25 * Math.sin(t * 0.12), dizzy * 0.2 * Math.cos(t * 0.12)); jaw.rotation.x = 0.08 + 0.55 * open; const blink = t % 230 < 7 ? 1 : shut;
            lids.forEach((g, i) => { g.rotation.set(-0.25 + 0.55 * Math.max(0, cross) + 1.15 * blink, 0, (i ? -1 : 1) * -0.5 * cross); }); eyes.forEach((g, i) => { g.rotation.z = dizzy ? t * 0.1 * (i ? 1 : -1) * Math.min(1, dizzy) : 0; });
        },
    };
}
export const bubble = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.55, depthWrite: false })); m.userData.noHit = true; return m; };
/** A loose floe at the rim of the hole. */
export const floe = i => smooth(`floe${i % 4}`, () => { const n = 6 + i % 3, pts = Array.from({ length: n }, (_, k) => { const a = k / n * TAU, q = 15 + 6 * Math.sin(k * 2.7 + i * 1.9); return [Math.cos(a) * q, Math.sin(a) * q]; }); return [p(profile(pts, 5, 1), 0xd4ecfa, 0, 0, 0, FRONT), p(profile(pts.map(([x, y]) => [x * 0.84, y * 0.84]), 2, 0.6), 0xf6fbff, 0, 3.6, 0, FRONT)]; }, { roughness: 0.4 });
export const baked = (parts, look = {}) => { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, metalness: 0.03, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; m.userData.noHit = true; return m; };
