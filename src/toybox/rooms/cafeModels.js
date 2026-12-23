/**
 * What moves in the brick restaurant, but for the espresso machine (cafeRobotModel.js). Origins at the foot, fronts to +z, unless it
 * says otherwise.
 *
 *   tray(i)          two coffees on a hanging tray, as a waiter's boy carries them: the origin is the ring at the top, TRAY.tall above its foot
 *   bowl()           → { root, coffee }   a bowl of coffee as wide as a sugar monster
 *   sugar(n)         → InstancedMesh of n sugar cubes of side 1
 *   face()           two coffee beans for eyes and a jagged mouth
 *   ant(kind)        → { root, step(s) }  'worker' | 'soldier' | 'scientist'; step(s): its legs after s units of way
 *   turret(kind)     → { root, head, barrel, muzzle: [x, y, z] of the barrel }  'gun' a coffee grinder · 'freeze' a shaker · 'bomb' a moka pot
 *   plate(kind, price)   its price tag on the floor · chalk()  the ring where one can be built
 * Nothing three.js is built when this module loads.
 */
import { canvasTexture, cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { TAU, smooth as smoothOf } from './spaceKit.js';

const smooth = smoothOf('cafe');
const WHITE = 0xfaf7f0, COFFEE = 0x3f1f0e, CREMA = 0xb8763a, FOAM = 0xf3e2c4, STEEL = 0xc3cad0, IRON = 0x2b2e33, BRASS = 0xd9a94a, COPPER = 0xc46c3a, WOOD = 0x9a5f34, RED = 0xc8342a, BLUE = 0x3f86c8, ICE = 0xbfe6ff;
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, t, n = 28, arc = TAU) => new THREE.TorusGeometry(r, t, 8, n, arc), flat = { rx: Math.PI / 2 };
const CUP = [[0, 0], [5.4, 0], [6, 1.4], [9.4, 8], [10, 14], [9.2, 14], [8.4, 8.4], [5, 2.4], [0, 2]], SAUCER = [[0, 0], [8, 0], [14.6, 2.2], [14.6, 3], [7, 1.2], [0, 1]];

export const TRAY = Object.freeze({ tall: 58 });
export const tray = i => smooth(`tray${i}`, () => {
    const y = -TRAY.tall, tint = [RED, BLUE, 0x4c9a58][i], out = [p(ring(3.4, 0.8, 18), BRASS), p(cyl(1.6, 1.6, 5), BRASS, 0, -5), p(cyl(23, 22, 2, 36), COPPER, 0, y + 1), p(ring(23, 1.3, 40), BRASS, 0, y + 2.4, 0, flat)];
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.5; out.push(p(tube([[0, -7, 0], [Math.cos(a) * 9, -26, Math.sin(a) * 9], [Math.cos(a) * 22, y + 2, Math.sin(a) * 22]], 0.7, 14, 5), BRASS)); }
    for (const s of [-1, 1]) { const x = s * 9.6, z = s * 3; out.push(p(lathe(SAUCER, 26), WHITE, x, y + 2, z, { s: 0.82 }), p(lathe(CUP, 26), WHITE, x, y + 4, z, { s: 0.86 }), p(ring(8.4, 0.7, 28), tint, x, y + 14.4, z, flat), p(cyl(7.7, 7.7, 0.6, 24), CREMA, x, y + 14.6, z), p(cyl(4.6, 4.6, 0.7, 18), FOAM, x - 0.6, y + 14.8, z), p(ring(3.4, 1, 14, Math.PI), WHITE, x, y + 9.4, z + 9.8, { ry: Math.PI / 2, rz: -Math.PI / 2 })); }
    out.push(p(cushion(4.4, 3, 4.4, 0.6), WHITE, 0, y + 4, -12, { ry: 0.4 }), p(cushion(4.4, 3, 4.4, 0.6), WHITE, 4, y + 4, 13)); return out;
}, { roughness: 0.25 });

export function bowl() {
    const root = new THREE.Group(), pot = smooth('bowl', () => [p(lathe([[0, 0], [30, 0], [58, 5], [59, 7], [30, 2.6], [0, 2.4]], 44), WHITE), p(lathe([[0, 3], [18, 3], [21, 6], [36, 19], [42, 33], [39.6, 33], [34, 20], [19, 8], [0, 7]], 44), WHITE), p(ring(41, 1.5, 48), 0xb5542c, 0, 32.4, 0, flat), p(cushion(6, 2, 40, 0.9), STEEL, 48, 8, 12, { ry: 0.5 }), p(ball(8, 14), STEEL, 58, 8.4, 30, { sy: 0.22, sz: 1.5, ry: 0.5 })], { roughness: 0.2 });
    const coffee = smooth('bowl.coffee', () => [p(cyl(38, 34, 3, 40), CREMA, 0, 26), p(cyl(33, 33, 3.3, 36), 0x7a4220, 0, 26), ...[-1, 1].map(s => p(ball(9, 16), FOAM, s * 7, 27.2, 4, { sy: 0.12, sz: 1.2 })), p(ball(8, 16), FOAM, 0, 27.2, -7, { sy: 0.12, sz: 1.5 })], { roughness: 0.12 });
    root.add(pot, coffee); return { root, coffee };
}

/** A sugar cube's face: grains that catch the light. */
export function sugar(n) {
    const grain = canvasTexture(128, 128, (c, w, h) => { c.fillStyle = '#f4f0e6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const x = Math.random() * w, y = Math.random() * h; c.fillStyle = i % 3 ? `rgba(255,255,255,${0.3 + Math.random() * 0.5})` : `rgba(150,130,104,${0.1 + Math.random() * 0.24})`; c.fillRect(x, y, 1 + Math.random() * 2.6, 1 + Math.random() * 2.6); } c.strokeStyle = 'rgba(170,150,120,0.5)'; c.lineWidth = 5; c.strokeRect(0, 0, w, h); });
    const m = new THREE.InstancedMesh(cushion(1, 1, 1, 0.13), new THREE.MeshStandardMaterial({ map: grain, roughness: 0.55, metalness: 0, emissive: 0x16140f }), n);
    m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.noHit = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(0xffffff)); return m;
}
export function face() {
    const g = smooth('sugar.face', () => [...[-1, 1].flatMap(s => [p(ball(4.6, 14), COFFEE, s * 8, 1, 0, { sy: 1.35, sz: 0.55, rz: s * -0.35 }), p(cushion(0.8, 9, 1.2, 0.3), 0x1c0c05, s * 8, 1, 2.4, { rz: s * -0.35 }), p(cushion(12, 2.4, 2.4, 0.8), COFFEE, s * 8, 8.4, 0.6, { rz: s * -0.4 })]), ...Array.from({ length: 7 }, (_, i) => p(cushion(4.6, 2.2, 2, 0.7), COFFEE, (i - 3) * 3, -8.6 + (i % 2 ? 1.6 : -0.6), 0.3, { rz: i % 2 ? 0.7 : -0.7 }))], { roughness: 0.4 });
    g.userData.noHit = true; return g;
}

const ANTS = Object.freeze({ worker: { shell: 0x8a3218, dark: 0x4a180c, s: 1 }, soldier: { shell: 0x2d2528, dark: 0x141114, s: 1.45, jaws: 1.9 }, scientist: { shell: 0x6f8f2c, dark: 0x33480f, s: 0.9, coat: true } });
/** Of the insect kind: three parts, six legs in two tripods, feelers, jaws. */
export function ant(kind) {
    const { shell, dark, s, jaws = 1, coat } = ANTS[kind], root = new THREE.Group(), body = smooth(`ant.${kind}`, () => {
        const out = [p(ball(9.4, 18), shell, 0, 12.5, -16, { sz: 1.35, sy: 0.92 }), p(ball(3, 10), dark, 0, 11, -4), p(ball(6, 16), shell, 0, 12.5, 2, { sz: 1.35 }), p(ball(7.2, 18), shell, 0, 13.5, 14, { sz: 1.05, sy: 0.92 }), ...[-20, -15, -10].map(z => p(ring(z === -15 ? 9.2 : 8.3, 0.7, 24), dark, 0, 12.5, z)), ...[-1, 1].map(k => p(ball(2.1, 12), 0x0c0a0a, k * 5, 16, 17.6)), ...[-1, 1].map(k => p(ball(0.6, 6), 0xffffff, k * 5.6, 17.4, 19))];
        for (const k of [-1, 1]) out.push(p(tube([[k * 2.4, 19, 18], [k * 6, 26, 22], [k * 9, 24, 31]], 0.7, 10, 5), dark), p(ball(1.2, 8), dark, k * 9, 24, 31), p(tube([[k * 3, 10, 19], [k * 5.4 * jaws, 9, 19 + 5 * jaws], [k * 1.2, 9, 20 + 9 * jaws]], 1.1 * Math.sqrt(jaws), 10, 6), dark));
        if (coat) { out.push(p(ball(7.2, 16), WHITE, 0, 12.2, 1, { sz: 1.3 }), p(cushion(2.6, 9, 1, 0.4), RED, 0, 12, 10.6)); for (const k of [-1, 1]) out.push(p(ring(3, 0.8, 16), BRASS, k * 4.4, 16.2, 20.4, { ry: k * 0.3 }), p(cyl(2.8, 2.8, 0.6, 14), 0x9fe6ff, k * 4.4, 16.2, 20.2, { rx: Math.PI / 2, rz: -k * 0.3 })); }
        if (kind === 'soldier') for (const [x, z] of [[0, 2], [0, 15]]) out.push(p(cushion(9, 3, 10, 1.4), 0x6b6f76, x, z > 10 ? 20.4 : 19.4, z)); return out;
    }, { roughness: 0.32 });
    const legs = [0, 1].map(t => { const m = smooth(`ant.legs.${kind}${t}`, () => [[-1, 6], [1, 1], [-1, -4]].flatMap(([side, z]) => { const k = side * (t ? -1 : 1), lean = z * 1.6; return [p(tube([[k * 3, 12, z * 0.7 + 1], [k * 11, 19, z + lean * 0.4 + 1], [k * 17, 9, z + lean * 0.8 + 1], [k * 21, 0.6, z + lean + 1]], 1.05, 14, 6), dark)]; })); m.position.y = 0; m.userData.noHit = true; return m; });
    root.add(body, ...legs); root.scale.setScalar(s); body.castShadow = true;
    return { root, body, step(way) { legs.forEach((m, i) => { const a = way * 0.32 / s + i * Math.PI; m.rotation.y = Math.sin(a) * 0.22; m.rotation.z = Math.max(0, Math.cos(a)) * (i ? -0.09 : 0.09); m.position.y = Math.max(0, Math.cos(a)) * 1.4; }); body.position.y = Math.sin(way * 0.64 / s) * 0.5; } };
}

const mug = (n, c) => p(cyl(17, 18, 5, n), c, 0, 2.5);
const TURRETS = {
    gun: { head: 26, muzzle: [0, 1, 27], build: () => [mug(28, WOOD), p(ring(17, 1.2), BRASS, 0, 5, 0, flat), p(cushion(21, 17, 21, 2.4), WOOD, 0, 13), p(cushion(12, 7, 2, 0.8), 0x7a4526, 0, 12, 10.6), p(ball(1.8, 10), BRASS, 0, 12, 12)], top: () => [p(lathe([[0, -5], [9, -5], [11, -2], [11, 3], [13, 10], [13.4, 13], [12, 13], [9, 4], [0, 4]]), BRASS), ...Array.from({ length: 9 }, (_, i) => p(ball(3, 8), i % 2 ? COFFEE : 0x5a3018, Math.cos(i * 2.4) * (2 + i * 0.8), 10 + (i % 3), Math.sin(i * 2.4) * (2 + i * 0.8), { sz: 1.3, ry: i })), p(tube([[0, 12, 0], [0, 19, 0], [-13, 20, -2]], 1.1, 12), IRON), p(ball(3, 12), RED, -14, 21.4, -2)], arm: () => [-1, 1].flatMap(s => [p(cyl(2.6, 3.2, 22, 14), IRON, s * 4, 1, 16, flat), p(cyl(3.4, 3.4, 4, 14), BRASS, s * 4, 1, 26, flat)]) },
    freeze: { head: 25, muzzle: [0, 0, 30], build: () => [mug(28, 0x7fb4d8), p(ring(17, 1.2), WHITE, 0, 5, 0, flat), p(lathe([[0, 5], [15, 5], [16.5, 18], [15, 19], [0, 17]]), STEEL), ...Array.from({ length: 10 }, (_, i) => p(cushion(6, 6, 6, 1), i % 2 ? ICE : 0xe4f5ff, Math.cos(i * 2.4) * (3 + i), 19, Math.sin(i * 2.4) * (3 + i), { ry: i, rz: i * 0.4 }))], top: () => [p(lathe([[0, -4], [8, -4], [10, 14], [9, 16], [10.4, 17], [6, 25], [3.6, 26], [3.6, 30], [0, 31]]), STEEL), p(ring(10, 0.9), 0x6fb4e0, 0, 8, 0, flat)], arm: () => [p(tube([[0, 4, 4], [0, 5, 14], [0, 0, 24]], 2.4, 14, 10), STEEL), p(lathe([[0, 0], [3, 0], [6.4, 8], [5.4, 8], [2, 1], [0, 1]]), ICE, 0, 0.4, 22, flat)] },
    bomb: { head: 20, muzzle: [0, 8, 24], build: () => [mug(28, 0x5a2a20), p(ring(17, 1.2), RED, 0, 5, 0, flat), ...[0, 1, 2, 3].map(i => p(cushion(4, 14, 4, 1.4), IRON, Math.cos(i * TAU / 4 + 0.8) * 12, 11, Math.sin(i * TAU / 4 + 0.8) * 12, { rz: Math.cos(i * TAU / 4 + 0.8) * 0.4, rx: -Math.sin(i * TAU / 4 + 0.8) * 0.4 })), p(ball(5.5, 14), 0xff8a2a, 0, 6, 0, { sy: 0.8 })], top: () => [], arm: () => [p(lathe([[0, -8], [11, -8], [12, -5], [9, 5], [8, 6], [8.4, 8], [12, 21], [0, 21]], 8), STEEL), p(ring(8.6, 1.6, 8), IRON, 0, 6, 0, flat), p(lathe([[12.6, 0], [0, 6]], 8), STEEL, 0, 21), p(ball(2.4, 10), IRON, 0, 28.5), p(tube([[0, 17, -10], [0, 19, -20], [0, 6, -21]], 2, 12), IRON), p(profileSpout(), STEEL, 0, 17, 11)] },
};
function profileSpout() { return new THREE.ConeGeometry(4.4, 11, 4).rotateX(Math.PI / 2.3); }
export function turret(kind) {
    const T = TURRETS[kind], root = new THREE.Group(), head = new THREE.Group(), barrel = new THREE.Group(), add = (g, k, build) => { const parts = build(); if (parts.length) g.add(smooth(`turret.${kind}.${k}`, () => parts, { metalness: 0.25, roughness: 0.32 })); };
    add(root, 'foot', T.build); add(head, 'top', T.top); add(barrel, 'arm', T.arm); head.position.y = T.head; head.add(barrel); root.add(head); return { root, head, barrel, muzzle: T.muzzle, kind };
}

const TINTS = { gun: '#e0a020', freeze: '#3f9ad8', bomb: '#c8392c', more: '#4c9a58' }, tags = {};
/** A round price tag to lie on the floor, radius 1: what it buys, and for how much sugar. */
export function plate(kind, price) {
    const map = tags[`${kind}${price}`] ??= canvasTexture(256, 256, (c, w) => {
        const m = w / 2; c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(m, m, m - 2, 0, TAU); c.fill(); c.lineWidth = 20; c.strokeStyle = TINTS[kind]; c.beginPath(); c.arc(m, m, m - 13, 0, TAU); c.stroke(); c.fillStyle = c.strokeStyle = TINTS[kind]; c.lineCap = 'round';
        if (kind === 'gun') for (const x of [-34, 0, 34]) { c.beginPath(); c.ellipse(m + x, 84, 11, 34, 0, Math.PI, 0); c.lineTo(m + x + 11, 118); c.lineTo(m + x - 11, 118); c.fill(); }
        if (kind === 'freeze') { c.lineWidth = 10; for (let i = 0; i < 6; i++) { c.save(); c.translate(m, 86); c.rotate(i * TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -46); c.moveTo(-14, -40); c.lineTo(0, -26); c.lineTo(14, -40); c.stroke(); c.restore(); } }
        if (kind === 'bomb') { c.beginPath(); c.arc(m - 4, 96, 35, 0, TAU); c.fill(); c.lineWidth = 9; c.beginPath(); c.moveTo(m + 18, 68); c.quadraticCurveTo(m + 26, 40, m + 46, 50); c.stroke(); c.fillStyle = '#ffb02a'; c.beginPath(); c.arc(m + 50, 50, 11, 0, TAU); c.fill(); }
        if (kind === 'more') { c.beginPath(); c.moveTo(m, 40); c.lineTo(m + 46, 92); c.lineTo(m + 18, 92); c.lineTo(m + 18, 128); c.lineTo(m - 18, 128); c.lineTo(m - 18, 92); c.lineTo(m - 46, 92); c.fill(); }
        c.fillStyle = '#3a2412'; c.textAlign = 'center'; c.font = '800 68px Georgia, serif'; c.fillText(price, m + 18, 200); c.fillStyle = '#ffffff'; c.strokeStyle = '#8a7a60'; c.lineWidth = 4; c.beginPath(); c.rect(m - 62, 164, 32, 32); c.fill(); c.stroke();
    });
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.8, transparent: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.noHit = true; m.receiveShadow = true; return m;
}
let ringMap = null;
export function chalk() {
    ringMap ??= canvasTexture(256, 256, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = 'rgba(255,250,235,0.9)'; for (let k = 0; k < 3; k++) { c.lineWidth = 3 + k; c.setLineDash([26, 9 + k * 5]); c.beginPath(); c.arc(w / 2 + k - 1, w / 2, 116 - k * 4, k, TAU + k); c.stroke(); } c.setLineDash([]); c.lineWidth = 6; for (const a of [0, 1]) { c.beginPath(); c.moveTo(w / 2 - 20 * (1 - a), w / 2 - 20 * a); c.lineTo(w / 2 + 20 * (1 - a), w / 2 + 20 * a); c.stroke(); } });
    const m = new THREE.Mesh(new THREE.CircleGeometry(24, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.noHit = true; return m;
}
export const bean = () => smooth('bean', () => [p(ball(1, 10), 0x5a2f16, 0, 0, 0, { sy: 1.5, sz: 0.8 }), p(cushion(0.16, 2.4, 0.3, 0.05), 0x1c0c05, 0, 0, 0.72)]);
export const blob = () => smooth('blob', () => [p(ball(1, 14), 0x5a2c12), p(ball(0.6, 10), 0x7a4420, 0.5, 0.6, 0.2), p(ball(0.5, 10), 0x44200c, -0.6, -0.5, 0.3)], { roughness: 0.12 });
export const puffball = () => smooth('puffball', () => [p(ball(1, 12), 0xf6f8fa), p(ball(0.7, 10), 0xe6ecf0, 0.6, 0.4, 0), p(ball(0.7, 10), 0xffffff, -0.5, 0.5, 0.3)], { roughness: 0.9 });
export const flag = () => smooth('flag', () => [p(cyl(1, 1, 46, 8), WOOD, 0, 23), p(ball(2, 10), BRASS, 0, 47), p(cushion(28, 17, 1, 0.4), 0x2f5a40, 14, 37), p(cushion(9, 7, 1.6, 0.6), WHITE, 13, 36), p(ring(2.2, 0.6, 14), WHITE, 19, 36.6)]);
