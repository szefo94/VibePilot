/**
 * The tree house's moving pieces and its visitors: ladder, winch drum, bell, shutters, the three treasures, ants, paper
 * planes and the Magpie. Models only, about the origin with +z ahead; treehousePlay.js says what they do.
 *
 *   ladder               the rope ladder, its top at the origin, 260 long · rope: 1 long, up from the origin · drum, lid: the winch's drum with its crank, the hatch's lid lying shut, its hinges at the origin along x
 *   bell                 hanging from the origin · shutter(i): one window's shutter, facing +z
 *   treasure(i)          0 torch (its beam along +z), 1 slingshot, 2 alarm clock · acorn · beam: a cone of light along +z, 1 long
 *   ant()                { body, legs: [two sets], jaws: [left, right] } · dart(i): a paper plane
 *   birdBody, birdHead, birdWing, birdHand, birdTail      the Magpie: a wing (for +x; mirror it) has its shoulder at the origin, and
 *                        a hand that folds about `BIRD.wrist`
 * Baked once per kind and shared (toybox/models.js model). Nothing three.js is built when this module loads.
 */
import { cushion, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';
import { OPEN } from './treehouseMap.js';

const TAU = Math.PI * 2, OAK = 0xa87442, PINE = 0xcf9f62, ROPE = 0xd8c08a, BRASS = 0xe0b354, STEEL = 0xb9c2c9, DARK = 0x26262c, RED = 0xd2402f, WHITE = 0xf4f4ef, BLACK = 0x1b1d28, CREAM = 0xf3e8cf;
const smooth = (key, build, look = {}) => { const m = model(`hut.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.55, metalness: 0.03, ...look }); return m; };
const lathe = (points, n = 26) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

export const ladder = () => smooth('ladder', () => [...[-1, 1].map(s => p(tube([[s * 38, 0, 0], [s * 40, -90, 4], [s * 38, -180, -3], [s * 40, -260, 0]], 3.6, 20, 7), ROPE)), ...Array.from({ length: 8 }, (_, i) => p(cyl(4.6, 4.6, 92, 10), i % 2 ? PINE : OAK, 0, -14 - i * 33, 0, { rz: Math.PI / 2 }))]);
export const drum = () => smooth('drum', () => [p(cyl(24, 24, 78, 24), PINE, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 9 }, (_, i) => p(new THREE.TorusGeometry(26, 3.4, 7, 26), ROPE, -28 + i * 7, 0, 0, { ry: Math.PI / 2 })), p(cyl(5, 5, 130, 12), STEEL, 0, 0, 0, { rz: Math.PI / 2 }), p(cushion(8, 62, 10, 3), STEEL, 66, 26, 0), p(cyl(7, 7, 34, 14), RED, 82, 54, 0, { rz: Math.PI / 2 })]);
export const lid = () => smooth('lid', () => [...[0, 1, 2, 3].map(i => p(cushion(43, 9, 172, 3), i % 2 ? PINE : OAK, (i - 1.5) * 44, 8, 92)), ...[42, 142].flatMap(z => [15, 1].map(y => p(cushion(176, 8, 16, 3), 0x9a8468, 0, y, z))), p(new THREE.TorusGeometry(10, 2.6, 8, 18), 0xb9c2c8, 0, 0, 162)]);
export const rope = () => smooth('rope', () => [p(new THREE.CylinderGeometry(3, 3, 1, 7).translate(0, 0.5, 0), ROPE)]);
export const bell = () => smooth('bell', () => [p(lathe([[0, -14], [12, -16], [20, -26], [24, -50], [34, -66], [37, -68], [34, -71], [28, -64], [18, -46], [0, -30]]), BRASS), p(cyl(1.8, 1.8, 40, 8), DARK, 0, -56), p(ball(8), DARK, 0, -78), p(new THREE.TorusGeometry(8, 2.4, 8, 18), DARK, 0, -7), p(cyl(2, 2, 200, 6), ROPE, 0, 100), p(tube([[0, -84, 0], [3, -110, 0], [0, -134, 0]], 2.4, 8), RED), p(ball(6), RED, 0, -138)], { metalness: 0.4, roughness: 0.25 });
export const shutter = i => smooth(`shutter${i}`, () => { const { w, h } = OPEN, C = [0x3f8f86, 0xd2643e, 0x4a78b4][i]; return [...[0, 1, 2, 3, 4].map(k => p(cushion(w / 5 - 2, h + 12, 9, 3), k % 2 ? C : new THREE.Color(C).multiplyScalar(0.86).getHex(), (k - 2) * w / 5, 0, 0)), ...[-70, 70].map(y => p(cushion(w + 4, 20, 8, 3), CREAM, 0, y, 7)), p(cushion(w * 0.9, 18, 8, 3), CREAM, 0, 0, 7, { rz: Math.atan2(140, w) }), ...[-1, 1].map(s => p(cyl(12, 12, 6, 20), DARK, s * w * 0.36, h / 2 + 22, 6, { rx: Math.PI / 2 })), ...[-1, 1].map(s => p(cushion(8, 34, 4, 2), DARK, s * w * 0.36, h / 2 + 6, 9))]; });

// --- The treasures ---
export const treasure = i => smooth(`treasure${i}`, () => {
    if (i === 0) return [p(cyl(10, 10, 58, 22), RED, 0, 0, -10, { rx: Math.PI / 2 }), ...[-30, -22, -14].map(z => p(new THREE.TorusGeometry(10.4, 1.4, 6, 24), DARK, 0, 0, z)), p(cyl(19, 11, 24, 26), STEEL, 0, 0, 29, { rx: Math.PI / 2 }), p(cyl(17, 17, 3, 26), 0xfff6cc, 0, 0, 41, { rx: Math.PI / 2 }), p(cushion(7, 5, 15, 2), WHITE, 0, 11, -2), p(new THREE.TorusGeometry(6, 1.6, 6, 14), STEEL, 0, 0, -44, { ry: Math.PI / 2 })];
    if (i === 1) return [p(cyl(6, 7, 48, 14), OAK, 0, -20), ...[-1, 1].flatMap(s => [p(tube([[0, 2, 0], [s * 15, 16, 0], [s * 19, 38, 0]], 5.4, 12, 9), OAK), p(tube([[s * 19, 34, 0], [s * 12, 32, -16], [0, 30, -26]], 1.9, 10), RED), p(new THREE.TorusGeometry(5.6, 1.6, 6, 14), RED, s * 19, 33, 0, { rx: Math.PI / 2 })]), p(cushion(15, 10, 4, 2), 0x5a3a24, 0, 30, -27), ...[-30, -22, -14].map(y => p(new THREE.TorusGeometry(7, 1.3, 6, 16), BRASS, 0, y, 0, { rx: Math.PI / 2 }))];
    return [p(cyl(26, 26, 17, 36), 0x3f9a8e, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(22, 22, 2, 36), 0xfffbf0, 0, 0, 9, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(25, 2.6, 8, 36), BRASS, 0, 0, 8), ...[-1, 1].flatMap(s => [p(ball(12, 18), BRASS, s * 17, 27, 0, { sy: 0.7, rz: -s * 0.6 }), p(tube([[s * 14, -20, 0], [s * 23, -33, 0]], 3, 4), BRASS)]), p(new THREE.TorusGeometry(9, 2, 6, 16, Math.PI), DARK, 0, 32, 0), p(cushion(3, 15, 1.6, 0.6), DARK, 0, 6, 10.6), p(cushion(12, 3, 1.6, 0.6), DARK, 5, 0, 10.6), ...Array.from({ length: 12 }, (_, k) => p(box(1.6, k % 3 ? 2.6 : 4.6, 1), DARK, Math.sin(k / 12 * TAU) * 18.4, Math.cos(k / 12 * TAU) * 18.4, 10.4, { rz: -k / 12 * TAU }))];
}, { roughness: 0.3, metalness: 0.15 });
export const acorn = () => smooth('acorn', () => [p(ball(8, 14), 0xb8803c, 0, -3, 0, { sy: 1.3 }), p(ball(9, 14), 0x6d4a2a, 0, 4, 0, { sy: 0.6 }), p(cyl(1.4, 1.4, 7, 6), 0x6d4a2a, 0, 11)]);
export function beam() {
    const geo = new THREE.CylinderGeometry(0.13, 0.012, 1, 28, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), n = geo.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = (1 - geo.attributes.position.getZ(i)) ** 1.5; c.set([k, k * 0.92, k * 0.66], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.userData.noHit = true; m.frustumCulled = false; return m;
}

// --- Ants and paper planes ---
export const ANT_JAWS = Object.freeze([3.4, 10.5, 22]);
export const ant = () => ({
    body: smooth('ant.body', () => [p(ball(12, 16), 0x8a2f1c, 0, 15, -17, { sz: 1.35 }), p(ball(6.6, 12), 0x6d2414, 0, 13, 0, { sz: 1.3 }), p(ball(9.4, 14), 0x9a3822, 0, 15, 15), ...[-1, 1].flatMap(s => [p(ball(4.2, 12), 0xffffff, s * 5.4, 19, 21), p(ball(2, 8), 0x120808, s * 5.4, 19, 24.6), p(cushion(8, 2.2, 3, 1), 0x3a1008, s * 5.4, 23.6, 22, { rz: s * 0.4 }), p(tube([[s * 4, 23, 17], [s * 9, 34, 22], [s * 13, 33, 31]], 1.1, 8), 0x3a1008)]), p(cyl(5, 6, 4, 14), 0xecb430, 0, 24.6, 13), p(cyl(9, 9, 1.6, 18), 0xecb430, 0, 23, 13)], { roughness: 0.25 }), // (a tin helmet: they came for war)
    /** Its two jaws, hinged at ANT_JAWS on the body: turned by ±y they open and snap shut. */
    jaws: [-1, 1].map(s => smooth(`ant.jaw${s}`, () => [p(tube([[0, 0, 0], [s * 5.5, -0.5, 6], [s * 4.5, -0.5, 12], [-s * 0.6, -0.5, 16]], 1.9, 10), 0x2a0c06), p(new THREE.ConeGeometry(1.5, 4, 8), 0xf3e2c0, s * 2.6, -0.5, 11, { rz: s * 1.5 })])),
    legs: [0, 1].map(k => smooth(`ant.legs${k}`, () => [-1, 1].flatMap(s => [-1, 0, 1].filter(i => (i + s + k + 8) % 2 === 0).map(i => p(tube([[s * 4, 12, i * 6], [s * 17, 20, i * 13], [s * 26, 0, i * 18]], 1.5, 8), 0x4a170c))))),
});
export const dart = i => smooth(`dart${i % 3}`, () => { const fold = (pts, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...pts, ...[pts[0], pts[1], pts[2], pts[6], pts[7], pts[8], pts[3], pts[4], pts[5]].map((v, k) => v + (k % 3 === 1 ? -0.5 : 0))], 3)); g.computeVertexNormals(); return p(g, c); }, C = [WHITE, 0xf7e7a0, 0xbfe0f4][i % 3]; return [...[-1, 1].flatMap(s => [fold(s > 0 ? [0, 2, 44, 0, 4, -30, 34, 8, -30] : [0, 2, 44, -34, 8, -30, 0, 4, -30], C), fold(s > 0 ? [0, 2, 44, 0, -13, -30, 1.5, 4, -30] : [0, 2, 44, -1.5, 4, -30, 0, -13, -30], new THREE.Color(C).multiplyScalar(0.84).getHex())]), ...[-1, 1].map(s => p(box(17, 0.6, 2), 0x3d74b4, s * 15, 7.2, -18)), ...[-1, 1].map(s => p(ball(2.6, 8), DARK, s * 7, 5.4, 6))]; }, { side: 2 });

// --- The Magpie ---
export const BIRD = Object.freeze({ shoulder: [15, 9, 10], wrist: [58, 0, 0], neck: [0, 16, 34], beak: [0, -2, 48], tail: [0, 2, -40] }); // the neck on the body, the beak's tip on the head
const feather = (l, w, c, x, y, z, t) => p(cushion(w, 2.4, l, 1.1, 0.6), c, x, y, z, t);
export const birdBody = () => smooth('bird.body', () => [p(ball(26, 26), BLACK, 0, 2, 0, { sx: 0.95, sy: 0.9, sz: 1.6 }), p(ball(24, 24), WHITE, 0, -5, 2, { sx: 0.92, sy: 0.86, sz: 1.45 }), p(ball(17, 18), BLACK, 0, 12, 28, { sz: 1.1 }), ...[-1, 1].flatMap(s => [p(cushion(9, 8, 42, 4), WHITE, s * 17, 15, 0, { rz: -s * 0.5 }), p(tube([[s * 9, -20, -8], [s * 10, -34, -4], [s * 10, -44, -10]], 2.4, 8), DARK), ...[-1, 0, 1].map(k => p(tube([[s * 10, -44, -10], [s * 10 + k * 6, -47, 0]], 1.8, 4), DARK))])], { roughness: 0.4 });
export const birdHead = () => smooth('bird.head', () => [p(ball(18, 24), BLACK, 0, 0, 8, { sz: 1.1 }), p(new THREE.ConeGeometry(7.6, 34, 14), 0x2c2e36, 0, -2, 40, { rx: Math.PI / 2 }), p(new THREE.ConeGeometry(5.4, 26, 12), 0x3a3d46, 0, -7, 35, { rx: Math.PI / 2 + 0.12 }), ...[-1, 1].flatMap(s => [p(ball(6.6, 16), 0xffd84a, s * 10.6, 5, 17), p(ball(3.4, 12), 0x0c0c10, s * 13, 5.4, 21), p(ball(1.1, 6), 0xffffff, s * 13, 7.4, 23.6), p(cushion(14, 3.6, 8, 1.6), 0x0f1016, s * 11.6, 11.6, 17, { rz: s * 0.45, ry: s * 0.2 })]), ...[-1, 0, 1].map(k => p(cushion(3, 3, 22, 1.2), BLACK, k * 5, 18, -4, { rx: 0.6, ry: k * 0.2 })), p(cushion(13, 5, 22, 2), RED, 0, 14, 6, { rx: -0.1 }), p(tube([[-15, 12, 8], [-18, -2, 6]], 1.4, 4), RED), p(tube([[15, 12, 8], [18, -2, 6]], 1.4, 4), RED)], { roughness: 0.4 }); // a thief's headscarf
export const birdWing = () => smooth('bird.wing', () => [p(cushion(64, 7, 22, 3), BLACK, 30, 1, 4), ...Array.from({ length: 6 }, (_, i) => feather(42 + i * 2, 13, i % 2 ? 0x25456e : 0x1d3558, 6 + i * 10, -0.6 + i * 0.1, -20 - i, { ry: 0.03 * i })), p(cushion(40, 5, 15, 2.4), WHITE, 18, 4, 4)], { roughness: 0.3, metalness: 0.2 });
export const birdHand = () => smooth('bird.hand', () => [p(cushion(34, 6, 15, 3), BLACK, 14, 0, 5), ...Array.from({ length: 7 }, (_, i) => { const a = 0.1 + i * 0.2, l = 54 + 5 * Math.sin(i * 0.6) * 3; return feather(l, 11, i < 5 ? WHITE : 0x1d3558, 6 + i * 5 + Math.sin(a) * l * 0.42, -0.4 - i * 0.12, -Math.cos(a) * l * 0.46, { ry: -a }); }), ...Array.from({ length: 7 }, (_, i) => { const a = 0.1 + i * 0.2, l = 62 + 5 * Math.sin(i * 0.6) * 3; return feather(14, 11.4, BLACK, 6 + i * 5 + Math.sin(a) * l * 0.86, -0.4 - i * 0.12, -Math.cos(a) * l * 0.9, { ry: -a }); })], { roughness: 0.3, metalness: 0.1 });
export const birdTail = () => smooth('bird.tail', () => Array.from({ length: 7 }, (_, i) => { const k = i - 3, l = 96 - Math.abs(k) * 13; return feather(l, 12, i % 2 ? 0x1f6a5c : 0x24508a, k * 5 + k * l * 0.05, -Math.abs(k) * 0.9, -l / 2, { ry: -k * 0.1 }); }), { roughness: 0.22, metalness: 0.35 });
