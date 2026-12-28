/**
 * What moves in the farm sandbox beside the toys every place has (toybox/models.js). Origins at the foot, fronts to +z.
 *
 *   shells(n)        → InstancedMesh of n seashells of radius 1, lying flat · heap()   a truck's load of them
 *   trooper(kind)    → { root, body, head, arms, sticks }   'soldier' | 'drummer' | 'grenadier': the tin soldier, a drum before him, or half as tall
 *                      again under a bearskin; sticks (the drummer's) tip about x
 *   turret(kind)     → { root, head, barrel, muzzle, pose? }   what toybox/turretShop.js asks for: 'gun' a carton of juice whose straw spits
 *                      cherry stones · 'freeze' a watering can · 'bomb' a catapult out of the spare spade
 *   scallop(c, m), drop(c, m)   the shell and the drop of water painted on a price tag
 *   stone(), clump()  what a carton spits, what the catapult throws · flag()   → { mesh, wave(t) }   the castle's flag, its hoist at the origin
 *   relief()          the player's own jet as it comes to help, at the size of a real toy plane over the castle; its nose to +z
 * Nothing three.js is built when this module loads.
 */
import { careerView } from '../../career/career.js';
import { buildPaintedPlane } from '../../player/paint.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, p, soldierModel } from '../models.js';
import { TAU, smooth as smoothOf } from './spaceKit.js';

const smooth = smoothOf('sandbox');
const WHITE = 0xfaf7f0, RED = 0xd8413a, BLUE = 0x3f86d6, YELLOW = 0xf0b92e, GREEN = 0x4ea45a, WOOD = 0xb9824f, DARK = 0x8d5d36, SAND = 0xd9b87c, BLACK = 0x1a1a1f, GOLD = 0xe0ac3c, PINK = 0xf2a48c;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, t, n = 24, arc = TAU) => new THREE.TorusGeometry(r, t, 8, n, arc), flat = { rx: Math.PI / 2 };

/** A scallop: a fan of ribs over a shallow dome, hinged at −z. */
const shellParts = color => {
    const out = [p(ball(0.78, 16), color, 0, 0.05, 0.1, { sy: 0.38 })];
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; out.push(p(tube([[0, 0.1, -0.75], [Math.sin(a) * 0.55, 0.4, 0.05], [Math.sin(a) * 1.02, 0.04, Math.cos(a) * 1.5 - 0.6]], 0.13, 8, 5), i % 2 ? color : WHITE)); }
    out.push(p(cushion(0.7, 0.24, 0.34, 0.1), color, 0, 0.08, -0.78)); return out;
};
export function shells(n) {
    const one = smooth('shell', () => shellParts(PINK), { roughness: 0.35, emissive: 0x3a1c12 }), m = new THREE.InstancedMesh(one.geometry, one.material, n), color = new THREE.Color();
    m.frustumCulled = false; m.castShadow = true; m.userData.noHit = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) m.setColorAt(i, color.set([0xffffff, 0xffe2b8, 0xffc8d8, 0xd8ecff][i % 4])); return m;
}
export const heap = () => { const g = new THREE.Group(); for (const [x, y, z, ry, rz] of [[-6, 0, 4, 0.4, 0.3], [6, 0, -3, 2.2, -0.3], [0, 4, 0, 1.2, 0], [5, 1, 7, 3.6, 0.4], [-6, 1, -8, 5, -0.2]]) { const m = smooth('shell', () => shellParts(PINK), { roughness: 0.35 }); m.scale.setScalar(7); m.position.set(x, y, z); m.rotation.set(0.2, ry, rz); m.userData.noHit = true; g.add(m); } return g; };

export function trooper(kind) {
    const root = new THREE.Group(), { body, head, arms } = soldierModel(); let sticks = null; root.add(body);
    if (kind === 'grenadier') {
        const hat = smooth('bearskin', () => [p(lathe([[0, 0], [9, 0], [10.6, 6], [10.8, 16], [8.4, 23], [0, 26]]), BLACK), p(ring(9.2, 1), GOLD, 0, 1.4, 0, flat), p(cushion(7, 9, 1.6, 0.6), GOLD, 0, 9, 10.4), p(tube([[-7, 1, 6], [0, -8, 8.4], [7, 1, 6]], 0.8, 12), GOLD), p(ball(3, 12), RED, 0, 26, 0)], { roughness: 0.85 }); hat.position.y = 8; hat.userData.noHit = true; head.add(hat); root.scale.setScalar(1.4);
    }
    if (kind === 'drummer') {
        arms.visible = false;
        const drum = smooth('drum', () => [p(cyl(12, 12, 13, 28), RED, 0, 0, 0), p(cyl(11.4, 11.4, 13.6, 28), WHITE), ...[-6, 6].map(y => p(ring(12.2, 1.2, 28), GOLD, 0, y, 0, flat)), ...Array.from({ length: 10 }, (_, i) => p(tube([[Math.sin(i * TAU / 10) * 12.4, 5.6, Math.cos(i * TAU / 10) * 12.4], [Math.sin((i + 0.5) * TAU / 10) * 12.4, -5.6, Math.cos((i + 0.5) * TAU / 10) * 12.4]], 0.5, 4, 5), WHITE)), p(tube([[-10, 6, -8], [-7, 20, -14], [7, 22, -14], [10, 6, -8]], 0.9, 14), WHITE)]);
        drum.position.set(0, 21, 21); drum.rotation.x = 0.22; body.add(drum);
        sticks = [-1, 1].map(s => { const g = new THREE.Group(), m = smooth(`stick${s}`, () => [p(tube([[0, 0, 0], [s * 4, -5, 5], [-s * 1, -5, 11]], 2.9, 12, 10), RED), p(ball(3, 12), WHITE, -s * 1, -5, 12), p(tube([[-s * 1, -4, 12], [-s * 5, 0, 24]], 0.8, 4), WOOD), p(ball(1.7, 10), WOOD, -s * 5, 0, 24)]); m.userData.noHit = true; g.add(m); g.position.set(s * 8.4, 35, 0); body.add(g); return g; });
    }
    return { root, body, head, arms, sticks };
}

const foot = c => [p(cyl(17, 18, 5, 28), c, 0, 2.5), p(ring(17, 1.2), WHITE, 0, 5, 0, flat)];
const TURRETS = {
    gun: { head: 7, muzzle: [0, 1, 29], build: () => foot(YELLOW), top: () => [p(cushion(20, 32, 14, 1.4), 0xf5f1e4, 0, 16), p(cushion(20.4, 11, 14.4, 1), RED, 0, 9), p(cushion(20.4, 3, 14.4, 0.8), GREEN, 0, 30), ...[-1, 1].flatMap(s => [p(ball(3.6, 14), RED, s * 3.6, 20, 7, { sz: 0.4 }), p(tube([[s * 3.6, 23, 7.4], [s * 1.6, 27, 7.4], [1, 28, 7.4]], 0.5, 8), GREEN)]), p(cushion(6, 2.6, 1, 0.4), GREEN, 4, 28, 7.2), p(cyl(2.4, 2.4, 1, 12), BLACK, 0, 32.2)], arm: () => [p(tube([[0, -9, 0], [0, 0, 0], [0, 1, 4], [0, 1, 27]], 2.1, 20, 10), WHITE), ...[6, 12, 18, 24].map(z => p(ring(2.2, 0.5, 14), RED, 0, 1, z)), ...[0, 1, 2].map(i => p(ring(2.5, 0.5, 14), WHITE, 0, -1 - i * 2, 0, flat))], arm_y: 36 },
    freeze: { head: 8, muzzle: [0, 9, 33], build: () => foot(BLUE), top: () => [p(lathe([[0, 0], [14, 0], [15, 2], [12, 21], [12.6, 23], [10.6, 23], [10, 20], [0, 19]], 28), GREEN), p(ring(13.8, 0.9, 28), YELLOW, 0, 6, 0, flat), p(cyl(10, 10, 0.6, 24), 0x7ccaf2, 0, 20.4), p(tube([[0, 21, -9], [0, 32, -13], [0, 24, -24], [0, 8, -14]], 1.7, 18, 8), 0x3f8d4b), p(ball(3, 12), WHITE, 7, 12, 10.4, { sz: 0.35 }), p(ball(1.3, 10), YELLOW, 7, 12, 11.6)], arm: () => [p(tube([[0, -10, 8], [0, -4, 18], [0, 8, 30]], 2.6, 14, 10), 0x3f8d4b), p(lathe([[0, 0], [2.6, 0], [7, 6], [7, 7.4], [0, 8.4]]), YELLOW, 0, 6.4, 28, { rx: 0.9 }), ...Array.from({ length: 7 }, (_, i) => p(ball(0.7, 6), DARK, i ? Math.cos(i) * 3.8 : 0, 11.4 - (i ? Math.sin(i) * 3 : 0), 34.6 + (i ? Math.sin(i) * 2.2 : 0)))], arm_y: 12 },
    bomb: { head: 5, muzzle: [0, 5, -33], build: () => foot(RED), top: () => [...[-1, 1].flatMap(s => [p(cushion(3.4, 5, 36, 1), DARK, s * 10, 3, 0), p(cushion(3.4, 22, 4, 1), WOOD, s * 10, 13, -3), p(cushion(3, 24, 3.4, 1), WOOD, s * 10, 12, 6, { rx: -0.5 })]), p(tube([[-12, 20, 0], [12, 20, 0]], 1.8, 4, 10), DARK), p(tube([[-11, 24, 6], [11, 24, 6]], 1.6, 4, 10), WOOD), p(cushion(20, 4, 4, 1), DARK, 0, 3, 15), p(cushion(20, 4, 4, 1), DARK, 0, 3, -15)], arm: () => [p(tube([[0, 0, 9], [0, 0, -23]], 1.9, 6, 10), WOOD), p(cushion(10, 3, 3, 1.2), BLUE, 0, 0, 10), p(cushion(17, 1.8, 18, 0.8), BLUE, 0, 0, -31), ...[-1, 1].map(s => p(cushion(1.8, 5, 18, 0.7), BLUE, s * 8, 1.8, -31)), p(ball(6.4, 14), SAND, 0, 4, -32, { sy: 0.8 })], arm_y: 20 },
};
export function turret(kind) {
    const T = TURRETS[kind], root = new THREE.Group(), head = new THREE.Group(), barrel = new THREE.Group();
    [[root, 'foot', T.build], [head, 'top', T.top], [barrel, 'arm', T.arm]].forEach(([g, k, build]) => g.add(smooth(`turret.${kind}.${k}`, build, { roughness: 0.4 })));
    head.position.y = T.head; barrel.position.y = T.arm_y; head.add(barrel); root.add(head);
    const lift = { freeze: h => { barrel.rotation.x = 0.18 - 0.3 * h; head.rotation.x = 0.1 * h; }, bomb: h => { barrel.rotation.x = -0.42 + 2.1 * h; } }[kind]; lift?.(0); // the can bows, the spade flies up
    return { root, head, barrel, muzzle: T.muzzle, kind, ...(lift && { pose: lift }) };
}

export function scallop(c, m) { c.save(); c.translate(m - 46, 188); c.fillStyle = '#f2a48c'; c.strokeStyle = '#9a4a34'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 14); for (let i = 0; i <= 5; i++) { const a = Math.PI * (1.08 - i * 0.232) ; c.lineTo(Math.cos(a) * 24, 4 - Math.sin(a) * 30 + (i % 2 ? -3 : 0)); } c.closePath(); c.fill(); c.stroke(); for (let i = 1; i < 5; i++) { const a = Math.PI * (1.08 - i * 0.232); c.beginPath(); c.moveTo(0, 12); c.lineTo(Math.cos(a) * 20, 4 - Math.sin(a) * 26); c.stroke(); } c.restore(); }
export function drop(c, m) { for (const [x, y, s] of [[-30, 96, 0.8], [30, 96, 0.8], [0, 78, 1.15]]) { c.beginPath(); c.moveTo(m + x, y - 40 * s); c.quadraticCurveTo(m + x + 30 * s, y, m + x + 20 * s, y + 18 * s); c.arc(m + x, y + 14 * s, 21 * s, 0.2, Math.PI - 0.2); c.quadraticCurveTo(m + x - 30 * s, y, m + x, y - 40 * s); c.fill(); } }
export const stone = () => smooth('stone', () => [p(ball(1, 10), 0x9a4a2e, 0, 0, 0, { sy: 1.2, sz: 0.85 }), p(ring(0.95, 0.12, 12), 0x6a2c1a, 0, 0, 0, { sy: 1.2 })]);
export const clump = () => smooth('clump', () => [p(ball(1, 14), SAND), p(ball(0.6, 10), 0xe8cc94, 0.5, 0.5, 0.3), p(ball(0.55, 10), 0xc9a468, -0.6, -0.4, 0.3)], { roughness: 1 });

export function flag() {
    const geo = new THREE.PlaneGeometry(74, 46, 14, 5).translate(38, 0, 0), at = geo.attributes.position, colors = [];
    const c = new THREE.Color(); for (let i = 0; i < at.count; i++) { c.set(at.getY(i) > 0 ? 0xffffff : 0xd8232f); colors.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x2a2a2a })); mesh.castShadow = true; mesh.userData.noHit = true;
    return { mesh, wave(t) { for (let i = 0; i < at.count; i++) { const x = at.getX(i); at.setZ(i, Math.sin(x * 0.11 - t * 0.12) * x * 0.09); } at.needsUpdate = true; } };
}

export function relief() { const { paint, decal } = careerView().cosmetics, g = buildPaintedPlane({ paint, decal }); g.scale.setScalar(11); g.traverse(o => { o.castShadow = o.isMesh; o.userData.noHit = true; }); return g; }
