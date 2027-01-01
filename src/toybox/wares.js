/**
 * The things the additional tasks are about (tasks.js): what stands to be shot down, runs away, falls, is put away or blown out.
 *
 *   ware(what, i)     the i-th of a kind, coloured by turns, standing on its origin → a mesh; how big it is: pools.js SIZES.
 *                     What runs (mouse, car, beetle, pup) moves by itself as far as it gets along: its parts are in userData.parts, by name, and
 *                     userData.wear says how run down it is, 0 (as new) … 1: wheels that catch, a hanging head and tail, a shiver
 *   windKey()         the key in the back of what is wound up
 *   flower(i)         a pot and what grows in it → { pot, plant }: the plant is scaled by its owner as it grows
 *   chute(i)          a parachute over its origin
 *
 * What is here is what they are hit by, and it stays; what is drawn over it is in waresLook.js, as fine as the graphics level asks for.
 * Baked once per kind and colour (models.js model). Scale as in the maps: 1 m is 330 units. Nothing three.js is built when this
 * module loads.
 */
import { cushion, tube } from '../world/roomKit.js';
import { ball, box, cyl, p } from './models.js';
import { worn } from './wareKit.js';
import { BITS, LOOKS, canopy, key, plant as grown, pot as clayPot } from './waresLook.js';

const TAU = Math.PI * 2, HUES = [0xe2473d, 0x3f86d6, 0xf2b82c, 0x4ea45a], WHITE = 0xf6f1e4, DARK = 0x2b2d33, STEEL = 0xb9c3ca;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ring = (r, t, seg = 24) => new THREE.TorusGeometry(r, t, 8, seg), flat = { rx: Math.PI / 2 };
const hue = i => HUES[i % 4];

const WARES = {
    can: { build: i => [p(lathe([[0, 0], [11, 0], [12.5, 2], [12.5, 37], [11.5, 40], [10.5, 38], [0, 37.5]]), STEEL), p(cyl(12.8, 12.8, 25, 24), hue(i), 0, 20), p(cyl(13, 13, 4, 24), WHITE, 0, 20), p(box(5, 1, 2.4), DARK, 0, 38.4, 3)] },
    skittle: { build: i => [p(lathe([[0, 0], [8, 0], [12, 8], [13.5, 19], [10, 32], [5.5, 41], [6, 46], [8, 51], [6, 57], [0, 58.5]]), WHITE), p(ring(6.4, 1.5), hue(i), 0, 40, 0, flat), p(ring(7.6, 1.5), hue(i), 0, 36, 0, flat)] },
    cup: { build: i => [p(lathe([[0, 0], [9, 0], [10, 3], [16, 33], [17, 34], [15, 34], [9, 4], [0, 4]]), hue(i)), ...[12, 22].map(y => p(ring(10.4 + y * 0.18, 0.9), WHITE, 0, y, 0, flat))] },
    tin: { build: i => [p(lathe([[0, 0], [18, 0], [18.6, 2], [18, 4], [18, 42], [18.6, 44], [17, 45], [0, 45]]), hue(i)), ...[10, 36].map(y => p(ring(18.2, 1), STEEL, 0, y, 0, flat)), p(cyl(18.3, 18.3, 14, 24), WHITE, 0, 23)] },
    bottle: { build: i => [p(lathe([[0, 0], [12, 0], [13, 4], [13, 34], [10, 42], [5, 47], [5, 53], [0, 53]]), hue(i)), p(cyl(6, 6, 8, 16), WHITE, 0, 57), p(cyl(13.3, 13.3, 16, 24), WHITE, 0, 20)] },
    // --- What is fetched and put away ---
    block: { build: i => [p(cushion(34, 34, 34, 4), hue(i), 0, 17), ...[0, 1, 2, 3].map(k => p(cushion(20, 20, 3, 1.4), WHITE, Math.sin(k * TAU / 4) * 17, 17, Math.cos(k * TAU / 4) * 17, { ry: k * TAU / 4 }))] },
    sock: { build: i => [p(tube([[0, 40, -6], [0, 24, -6], [0, 9, -4], [0, 6, 8], [0, 6, 18]], 8, 20, 12), hue(i)), p(ball(8.4), WHITE, 0, 6, 17), p(cyl(9.4, 9.4, 7, 16), WHITE, 0, 38, -6)] },
    spanner: { build: () => [p(cushion(8, 44, 5, 2), STEEL, 0, 30), p(ring(8, 3.4, 18), STEEL, 0, 6), ...[-1, 1].map(s => p(cushion(6, 15, 6, 2), STEEL, s * 7, 55, 0, { rz: -s * 0.25 }))] },
    chalk: { build: i => [p(lathe([[0, 0], [5.5, 0], [6.4, 44], [0, 44]], 14), [WHITE, 0xf2b6c4, 0xf4e08a, 0xa9cdea][i % 4])] },
    // --- What runs away: ahead is +z ---
    mouse: { build: () => [p(ball(15, 20), 0xa7adb8, 0, 14, -2, { sz: 1.5 }), p(ball(9, 16), 0xa7adb8, 0, 13, 21, { sz: 1.3 }), p(ball(2.6), 0x2b2326, 0, 13, 34), ...[-1, 1].flatMap(s => [p(cyl(8, 8, 2, 18), 0xa7adb8, s * 9, 27, 15, { rx: 1.3 }), p(cyl(5.4, 5.4, 2.4, 16), 0xf0a8b0, s * 9, 27, 15.6, { rx: 1.3 }), p(ball(1.9), DARK, s * 5, 18, 29), p(cyl(6, 6, 4, 14), DARK, s * 12, 6, -4, { rz: TAU / 4 })]), p(tube([[0, 10, -24], [0, 14, -40], [6, 22, -54], [0, 30, -62]], 1.8, 18, 6), 0xf0a8b0)] },
    car: { build: i => [p(cushion(34, 13, 66, 5), hue(i), 0, 14), p(cushion(27, 12, 30, 5), DARK, 0, 25, -6), p(cushion(24, 3, 26, 1.4), hue(i), 0, 32, -6), p(cushion(38, 3, 8, 1.2), DARK, 0, 32, -32), ...[-1, 1].flatMap(s => [-20, 20].map(z => p(cyl(9, 9, 9, 18), DARK, s * 17, 9, z, { rz: TAU / 4 }))), ...[-1, 1].map(s => p(ball(3.4), 0xffe9a0, s * 10, 15, 32)), p(cyl(0.7, 0.7, 34, 6), STEEL, 12, 44, -24), p(ball(2.4), 0xe2473d, 12, 62, -24)] },
    beetle: { build: () => [p(ball(17, 22), 0xd8342c, 0, 13, -3, { sy: 0.85, sz: 1.2 }), p(box(1.6, 3, 36), DARK, 0, 26.4, -3), p(ball(10, 16), DARK, 0, 12, 19), ...[[-9, 23, 3], [9, 23, 3], [-10, 20, -13], [10, 20, -13]].map(([x, y, z]) => p(ball(4), DARK, x, y, z)), ...[-1, 1].flatMap(s => [-10, 0, 10].map(z => p(tube([[s * 12, 8, z], [s * 21, 9, z + 2], [s * 24, 0, z + 3]], 1.6, 8, 6), DARK))), ...[-1, 1].map(s => p(tube([[s * 3, 18, 25], [s * 7, 26, 32], [s * 10, 28, 36]], 1, 8, 6), DARK))] },
    pup: { build: () => [p(cushion(24, 20, 44, 8), 0xc98d4e, 0, 20), p(ball(12, 18), 0xc98d4e, 0, 36, 24), p(ball(6), WHITE, 0, 33, 35, { sz: 1.2 }), p(ball(2.4), DARK, 0, 35, 42), ...[-1, 1].flatMap(s => [p(cushion(4, 17, 9, 2), 0x7e5530, s * 12, 35, 22, { rz: s * 0.2 }), p(ball(1.8), DARK, s * 5, 40, 34), ...[-13, 13].map(z => p(cyl(8, 8, 5, 16), 0xe2473d, s * 13, 8, z, { rz: TAU / 4 }))]), p(tube([[0, 28, -21], [0, 38, -29], [0, 46, -27]], 2.4, 10, 8), 0x7e5530)] },
    // --- What eats, and what is eaten ---
    ant: { build: () => [p(ball(9, 14), 0x3a2018, 0, 11, -15, { sz: 1.3 }), p(ball(6, 12), 0x4e2c20, 0, 10, 0), p(ball(7, 12), 0x3a2018, 0, 12, 13), ...[-1, 1].flatMap(s => [-6, 0, 6].map(z => p(tube([[s * 4, 10, z], [s * 12, 16, z * 1.6], [s * 17, 0, z * 2.4]], 1.3, 8, 5), 0x3a2018))), ...[-1, 1].map(s => p(tube([[s * 3, 16, 17], [s * 6, 24, 23], [s * 8, 22, 28]], 0.9, 8, 5), 0x3a2018))] },
    cake: { build: () => [p(cyl(46, 46, 3, 32), WHITE, 0, 1.5), p(cyl(38, 38, 20, 32), 0xc98a52, 0, 13), p(cyl(38.6, 38.6, 5, 32), WHITE, 0, 14), p(cyl(39, 39, 9, 32), 0xf2a6b8, 0, 27), ...Array.from({ length: 12 }, (_, i) => p(ball(5, 10), WHITE, Math.cos(i / 12 * TAU) * 32, 33, Math.sin(i / 12 * TAU) * 32)), ...Array.from({ length: 5 }, (_, i) => p(ball(5.6, 12), 0xd8283a, Math.cos(i / 5 * TAU) * 16, 36, Math.sin(i / 5 * TAU) * 16)), p(ball(6.5, 12), 0xd8283a, 0, 37)] },
    popcorn: { build: () => [p(lathe([[0, 0], [24, 0], [38, 32], [40, 34], [36, 34], [22, 4], [0, 4]]), 0xe2473d), ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 34) * 33; return p(ball(6 + i % 3, 7), i % 3 ? 0xfff3cf : 0xf7dd94, Math.cos(a) * r, 35 + (1 - r / 33) * 14, Math.sin(a) * r); })] },
    // --- What falls ---
    jumper: { build: i => [p(cushion(13, 15, 9, 3), hue(i), 0, -22), p(ball(6, 14), 0xf0c49a, 0, -10), p(ball(6.8, 14), 0x4d5a3a, 0, -8, 0, { sy: 0.8 }), ...[-1, 1].flatMap(s => [p(cushion(4.4, 13, 5, 1.8), DARK, s * 3.6, -35), p(cyl(1.6, 1.6, 15, 8), hue(i), s * 8, -13, 0, { rz: s * 0.35 })])] },
    apple: { build: i => [p(ball(13, 20), [0xd8342c, 0xe0b52c, 0xc7432f, 0x7fae4c][i % 4], 0, 0, 0, { sy: 0.92 }), p(cyl(1, 1.4, 9, 6), 0x5a3a20, 0, 14, 0, { rz: 0.2 }), p(cushion(12, 1.6, 6, 0.7), 0x4ea45a, 7, 16, 0, { rz: 0.35 })] },
    star: { glow: 0x9a7a20, build: () => { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 7.5 : 17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return [p(new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 1.6, bevelSegments: 2 }).translate(0, 0, -2), 0xffdf6a)]; } },
    // --- What a bomb goes into: the rim at height h ---
    bucket: { build: i => [p(lathe([[0, 0], [25, 0], [35, 56], [37, 58], [33, 58], [23.5, 4], [0, 4]], 32), hue(i)), p(ring(36, 2, 32), WHITE, 0, 56, 0, flat), p(tube([[-36, 52, 0], [-40, 40, 20], [0, 26, 40], [40, 40, 20], [36, 52, 0]], 1.8, 24, 8), WHITE)] },
    mug: { build: i => [p(lathe([[0, 0], [25, 0], [28, 4], [28, 46], [27, 48], [24.5, 47], [24.5, 6], [0, 5]], 32), hue(i)), p(tube([[27, 38, 0], [43, 36, 0], [43, 14, 0], [27, 11, 0]], 4, 20, 10), hue(i)), p(cyl(28.4, 28.4, 6, 32), WHITE, 0, 28), p(cyl(24.5, 24.5, 1, 28), 0x6a3f22, 0, 34)] },
    // --- What is blown out or lit ---
    candle: { build: i => [p(cyl(19, 21, 3, 24), WHITE, 0, 1.5), p(cyl(8, 8.6, 38, 18), hue(i), 0, 21), ...[0, 1, 2, 3].map(k => p(ring(8.4, 1.1, 16), WHITE, 0, 8 + k * 9, 0, { rx: Math.PI / 2 + 0.3 })), p(cyl(0.7, 0.7, 7, 6), DARK, 0, 43)] },
    lantern: { build: () => [p(cyl(19, 21, 6, 24), 0x5a3a20, 0, 3), ...[0, 1, 2, 3].map(k => p(cyl(1.5, 1.5, 40, 8), 0x5a3a20, Math.cos(k * TAU / 4 + 0.8) * 17, 26, Math.sin(k * TAU / 4 + 0.8) * 17)), p(lathe([[21, 46], [22, 48], [7, 57], [0, 58]]), 0x5a3a20), p(ring(6, 1.4), STEEL, 0, 62), p(cyl(8, 8, 22, 16), WHITE, 0, 17)] },
    // --- What hides ---
    duckling: { build: () => [p(ball(12, 18), 0xffd23a, 0, 11, 0, { sy: 0.85, sz: 1.2 }), p(ball(8, 16), 0xffd23a, 0, 24, 6), p(cushion(7, 2.6, 6, 1.2), 0xf08a24, 0, 23, 15), ...[-1, 1].map(s => p(ball(1.4), DARK, s * 4, 26, 12))] },
    jigsaw: { build: i => { const s = new THREE.Shape(); s.moveTo(-13, 0); s.lineTo(-4, 0); s.absarc(0, 4, 5.4, -2.4, -0.75, true); s.lineTo(13, 0); s.lineTo(13, 9); s.absarc(17, 13, 5.4, -2.4, 2.4, false); s.lineTo(13, 26); s.lineTo(-13, 26); s.lineTo(-13, 0); return [p(new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 1 }).translate(0, 1, -2), hue(i))]; } },
    ticket: { build: i => [p(cushion(38, 21, 2, 0.8), hue(i), 0, 12), p(cushion(26, 13, 2.8, 0.8), WHITE, -3, 12), ...[0, 1, 2].map(k => p(ball(1.6), DARK, 16, 6 + k * 6, 1.4))] },
};

export function ware(what, i = 0) {
    const { build, glow = 0 } = WARES[what], k = i % 4, m = worn(`ware.${what}${k}`, () => build(k), () => LOOKS[what](k), { emissive: glow });
    return BITS[what] ? running(m, what, k) : m;
}
let _step = null;
/** What moves on a thing that runs, turned by the way it has come since it was last drawn. */
function running(m, what, i) {
    const bits = {}, at = new THREE.Vector3(), ahead = new THREE.Vector3(), was = new THREE.Vector3(NaN, 0, 0); let way = 0;
    _step ??= new THREE.Vector3(); BITS[what](i).forEach(({ name, at: q, parts }) => { const b = bits[name] = worn(`ware.${what}.${name}`, null, () => parts); b.position.set(...q); m.add(b); });
    Object.assign(m.userData, { parts: bits, wear: 0 });
    m.onBeforeRender = () => {
        at.setFromMatrixPosition(m.matrixWorld); const d = at.distanceTo(was), wear = Math.min(1, Math.max(0, m.userData.wear)), t = performance.now() / 1000, shiver = wear && Math.sin(t * 47) * Math.sin(t * 5.3) * wear; ahead.setFromMatrixColumn(m.matrixWorld, 2).multiplyScalar(d); const back = ahead.dot(_step.subVectors(at, was)) < 0; was.copy(at);
        if (d < 60) way += (back ? -d : d) * (1 - wear * 0.9 * (Math.sin(t * 9) > -0.2)); // a run-down spring lets the wheels go by fits and starts
        const { wheels, front, rear, tail, head, aerial, legs0, legs1 } = bits, swing = Math.sin(way * 0.16);
        if (wheels) wheels.rotation.x = way / 6; if (front) front.rotation.x = rear.rotation.x = way / 8.5;
        if (tail) tail.rotation.set(what === 'pup' ? -wear * 0.9 : -wear * 0.28, Math.sin(way * 0.22) * 0.45 * (1 - wear), 0);
        if (head) head.rotation.set(wear * 0.5 + swing * 0.07, 0, Math.sin(way * 0.08) * 0.12 + shiver * 0.16);
        if (aerial) aerial.rotation.set(-0.1 + swing * 0.05, 0, Math.sin(way * 0.3) * 0.05 + shiver * 0.3);
        if (legs0) { legs0.rotation.y = swing * 0.3; legs1.rotation.y = -swing * 0.3; }
        m.rotation.z = shiver * 0.07;
    };
    return m;
}
export const windKey = () => worn('ware.key', () => [p(cyl(2, 2, 18, 10), STEEL, 0, 0, 9, flat), ...[-1, 1].map(s => p(ring(7.5, 2.6, 18), 0xf2b82c, s * 9, 0, 20))], key);
export const chute = i => worn(`ware.chute${i % 4}`, () => [...Array.from({ length: 8 }, (_, k) => p(new THREE.SphereGeometry(30, 4, 8, k * TAU / 8, TAU / 8, 0, 1.35), k % 2 ? WHITE : hue(i), 0, 8)), ...Array.from({ length: 8 }, (_, k) => p(tube([[Math.cos(k * TAU / 8) * 29, 14, Math.sin(k * TAU / 8) * 29], [0, -16, 0]], 0.35, 2, 4), WHITE))], () => canopy(i % 4), { side: THREE.DoubleSide });
export function flower(i) {
    const pot = worn('ware.pot', () => [p(lathe([[0, 0], [17, 0], [24, 32], [27, 32], [27, 40], [23, 40], [22, 34], [0, 33]]), 0xc4683c), p(cyl(22.5, 22.5, 2, 24), 0x4a3020, 0, 35)], clayPot);
    const plant = worn(`ware.plant${i % 4}`, () => { const c = [0xf2b82c, 0xe2473d, 0xd66ab0, 0xf6f1e4][i % 4]; return [p(tube([[0, 0, 0], [2, 24, 1], [-2, 48, 0], [0, 66, 3]], 2.2, 18, 8), 0x4e8f3c), ...[-1, 1].map(s => p(ball(12, 12), 0x5aa046, s * 12, 26 + s * 6, 0, { sy: 0.2, sz: 0.55, rz: s * 0.5 })), ...Array.from({ length: 12 }, (_, k) => p(ball(8, 10), c, Math.cos(k * TAU / 12) * 16, 72 + Math.sin(k * TAU / 12) * 16, 5, { sz: 0.35 })), p(ball(11, 16), 0x5a3418, 0, 72, 6, { sz: 0.5 })]; }, () => grown(i % 4), { side: THREE.DoubleSide });
    plant.position.y = 35; plant.scale.setScalar(0.12); pot.add(plant);
    return { pot, plant };
}
