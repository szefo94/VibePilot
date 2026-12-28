/**
 * What is flown at the siege of Whitebell: the Ashen Rider on his wyvern. A hooded cloak with nothing in it but two eyes, an iron
 * crown of thorns, a long blade; under it a beast that is all neck, tail and wings.
 *
 * What moves: the wings beat (from the shoulder, and the outer half after the inner one), hard with the power open and in a climb;
 * at speed and in a dive they are held out and swept back, for a brake they stand up like a parachute. The neck looks into the turn,
 * the tail swings after it, the jaws open when it spits, the cloak streams.
 * It is ridden, not flown (player/mount.js): the beat drawn here is the beat that carries it, and the head looks where it will spit.
 * Three things it lets go of, none of them with an engine: acid, a boulder out of its claws, and the rider's spears.
 */
import { playBeast, playWingbeat } from '../../audio.js';
import { body, curve } from '../../core/loft.js';
import { at, ball, boxAt, BONE as HORN, CLOTH, glowing, HIDE, LAMP, MATT, METAL, P, pipe, PLASTIC, sheet, side, slabX, smooth, tubeY, tubeZ, turned } from '../../core/skins.js';
import { onHook } from '../../game/hooks.js';
import { fxRange, offSeed } from '../../core/offSeed.js';
import { emit, GLOW, many, PUFF, SPARK } from '../../effects/particles.js';
import { shakeFrom } from '../../effects/shake.js';
import { plane } from '../../player/plane.js';
import { pieces, rack, skinOf, to } from './craftKit.js';

const SKIN = 0x4a4650, BACK = 0x2c2a33, BELLY = 0x857a72, WEB = 0x6a3f3c, VEIN = 0x3c2529, CLAW = 0xcfc3a4, IRON = 0x5c626c, BLACK = 0x15141a, RAG = 0x24222b, GHOST = 0x7dffb4, LEATHER = 0x4c3426;
const TRUNK = [{ z: 2.5, w: 0.34, top: 0.5, bottom: -0.1 }, { z: 1.7, w: 0.62, top: 0.62, bottom: -0.5 }, { z: 0.6, w: 0.8, top: 0.66, bottom: -0.72 }, { z: -0.8, w: 0.6, top: 0.5, bottom: -0.55 }, { z: -2.0, w: 0.36, top: 0.36, bottom: -0.26 }, { z: -2.7, w: 0.24, top: 0.28, bottom: -0.12 }];
const hide = smooth(([, y], [, ny]) => (ny < -0.35 ? BELLY : ny > 0.55 || y > 0.55 ? BACK : SKIN));
const spike = (x, y, z, h, lean = -0.5) => P(at(turned([[h * 0.3, 0], [h * 0.16, h * 0.55], [0, h]], 7).scale(0.5, 1, 1).rotateX(lean), x, y, z), CLAW, HORN);

function trunk() {
    const parts = [P(body(TRUNK, { seg: 30, rings: 26 }), hide, HIDE), ...[1.75, -0.95, -1.5, -2.05].map((z, i) => spike(0, [0.55, 0.42, 0.36, 0.3][i], z, 0.42 - i * 0.05))];
    for (const s of [-1, 1]) { // the legs, folded under it, and their claws
        parts.push(P(at(ball(0.36, 0.7, 1, 1.5, 14, 10), s * 0.5, -0.42, -0.9), SKIN, HIDE), P(pipe([[s * 0.55, -0.5, -0.9], [s * 0.62, -0.86, -0.4], [s * 0.6, -0.74, -1.3]], u => 0.17 - 0.08 * u, 8), SKIN, HIDE));
        for (const k of [-0.13, 0, 0.13]) parts.push(P(pipe([[s * 0.6 + k, -0.74, -1.3], [s * 0.62 + k * 1.6, -0.88, -1.55], [s * 0.62 + k * 1.8, -1.02, -1.5]], u => 0.055 * (1 - 0.8 * u), 6), CLAW, HORN));
        parts.push(P(pipe([[s * 0.45, 0.62, 0.9], [s * 0.86, 0.1, 0.8], [s * 0.6, -0.55, 0.7]], 0.05, 6), LEATHER, CLOTH)); // the girth
    }
    parts.push(P(at(ball(0.4, 1.1, 0.34, 1.35, 16, 10), 0, 0.7, 0.35), LEATHER, CLOTH), P(at(ball(0.24, 1.2, 1, 0.4, 14, 10), 0, 0.92, -0.18), LEATHER, CLOTH));
    return parts;
}
/** One length of neck or tail along +z (`d` 1) or -z, from radius a to b, with its spikes. */
const length = (len, a, b, d, spikes = 2) => [P(body([{ z: 0.12, w: a * 0.96, top: a, bottom: -a }, { z: -len / 2, w: (a + b) / 2, top: (a + b) / 2, bottom: -(a + b) / 2 }, { z: -len - 0.1, w: b, top: b, bottom: -b }].map(s => (d < 0 ? s : { ...s, z: -s.z })).sort((p, q) => q.z - p.z), { seg: 18, rings: 8 }), hide, HIDE), ...Array.from({ length: spikes }, (_, i) => spike(0, (a + b) / 2 * 0.86, d * len * (0.25 + 0.5 * i), 0.3, d < 0 ? -0.6 : -0.7))];

function head() {
    const skull = body([{ z: 1.75, w: 0.1, top: 0.06, bottom: -0.02 }, { z: 1.3, w: 0.2, top: 0.16, bottom: -0.04 }, { z: 0.75, w: 0.24, top: 0.24, bottom: -0.06 }, { z: 0.25, w: 0.36, top: 0.4, bottom: -0.18 }, { z: -0.15, w: 0.3, top: 0.32, bottom: -0.24 }], { seg: 22, rings: 18 });
    return [P(skull, smooth(([, y, z], [, ny]) => (z > 1.35 ? BACK : ny > 0.4 || y > 0.3 ? BACK : SKIN)), HIDE), ...[-1, 1].flatMap(s => [
        P(at(ball(0.075, 1, 1, 1.2, 10, 8), s * 0.27, 0.2, 0.52), GHOST, LAMP), P(at(ball(0.13, 0.7, 0.5, 1.5, 10, 8), s * 0.25, 0.3, 0.5), BACK, HIDE), // eye and brow
        P(pipe([[s * 0.22, 0.3, 0.15], [s * 0.46, 0.62, -0.35], [s * 0.42, 0.7, -1.0], [s * 0.3, 0.98, -1.35]], u => 0.1 * (1 - 0.85 * u), 9), CLAW, HORN), P(pipe([[s * 0.3, 0.0, 0.1], [s * 0.52, 0.02, -0.25], [s * 0.6, 0.12, -0.65]], u => 0.07 * (1 - 0.85 * u), 7), CLAW, HORN),
        ...[1.62, 1.4, 1.18, 0.96, 0.76].map((z, i) => P(at(turned([[0.035, 0], [0.018, -0.1], [0, i === 1 ? -0.25 : -0.17]].reverse(), 6), s * (0.1 + 0.035 * i), -0.01, z), CLAW, HORN)), P(at(ball(0.03), s * 0.07, 0.1, 1.68), BLACK, MATT),
    ]), ...[0.05, -0.1].map((z, i) => spike(0, 0.36 - i * 0.04, z, 0.26, -0.8))];
}
const jaw = () => [P(body([{ z: 1.5, w: 0.08, top: 0.02, bottom: -0.06 }, { z: 0.9, w: 0.17, top: 0.03, bottom: -0.11 }, { z: 0.1, w: 0.26, top: 0.05, bottom: -0.16 }, { z: -0.1, w: 0.2, top: 0.05, bottom: -0.1 }], { seg: 18, rings: 10 }), SKIN, HIDE), P(at(ball(0.13, 0.9, 0.3, 4), 0, 0.03, 0.75), 0x8a3440, PLASTIC), ...[-1, 1].flatMap(s => [1.35, 1.1, 0.85].map((z, i) => P(at(turned([[0.032, 0], [0, 0.15]], 6), s * (0.075 + 0.035 * i), 0, z), CLAW, HORN)))];

// --- The wings: an arm, a hand of four fingers, skin between them. `s` 1 is the left one ---
const IN = 2.35, OUT = 3.55, lead = curve([[0, 0.7], [0.5, 1.15], [1, 1.3]]), trail = curve([[0, -1.9], [0.5, -1.35], [1, -2.5]]);
const web = smooth(([, , z], [, ny]) => (ny < -0.2 ? 0x7e4d45 : z < -1.6 ? 0x54312f : WEB));
function inner(s) {
    const fly = (u, v) => [u * IN, 0.1 * Math.sin(Math.PI * u) - 0.3 * Math.sin(Math.PI * v) * (0.3 + 0.7 * u) + 0.02, lead(u) + (trail(u) + 0.3 * Math.sin(Math.PI * u) - lead(u)) * v];
    return [...sheet((u, v) => fly(u, v), 14, 12).map(g => P(side(s, g), web, HIDE)), P(side(s, pipe([[-0.35, -0.05, 0.4], [0.9, 0.28, 1.0], [IN, 0.04, 1.3]], u => 0.2 - 0.07 * u, 10)), SKIN, HIDE), P(side(s, pipe([[IN - 0.05, 0.05, 1.3], [IN + 0.1, 0.2, 1.62], [IN + 0.02, 0.16, 1.95]], u => 0.075 * (1 - 0.85 * u), 7)), CLAW, HORN),
        ...[0.35, 0.68].map(u => P(side(s, pipe([0.05, 0.4, 0.75, 1].map(v => { const q = fly(u, v); return [q[0], q[1] + 0.02, q[2]]; }), 0.026, 5)), VEIN, HIDE))];
}
const FINGERS = [[OUT, 0.02, 0.1], [OUT - 0.35, -0.04, -1.5], [2.1, -0.06, -2.75], [0.72, -0.03, -3.35]]; // tips from the wrist (0, 0, 1.3 of the inner wing)
function outer(s) {
    const edge = [...FINGERS, [0, -0.02, -3.8]], parts = [];
    for (let i = 0; i < 4; i++) { // the skin hangs between two fingers, its hem cut in a bow, and torn here and there
        const [a, b] = [edge[i], edge[i + 1]], hem = (u, v) => { const cut = 1 - (0.2 + (i === 1 || i === 2 ? 0.05 * Math.sin(u * 23) : 0)) * Math.sin(Math.PI * u) * v, k = v * cut; return [0, 1, 2].map(c => (a[c] + (b[c] - a[c]) * u) * k + (c === 1 ? -0.2 * Math.sin(Math.PI * u) * v : 0)); };
        parts.push(...sheet(hem, 10, 10).map(g => P(side(s, g), web, HIDE)));
    }
    return [...parts, ...FINGERS.map((f, i) => P(side(s, pipe([[0, 0, 0], [f[0] * 0.5, f[1] + 0.09, f[2] * 0.5 + (i ? 0 : 0.22)], f], u => (i ? 0.06 : 0.1) * (1 - 0.75 * u) + 0.012, 8)), SKIN, HIDE)), P(side(s, at(ball(0.15), 0, 0, 0)), SKIN, HIDE)];
}

// --- The rider ---
function rider() {
    const hood = turned([[0.34, 0], [0.36, 0.16], [0.31, 0.4], [0.2, 0.58], [0.05, 0.68]], 20);
    return [P(turned([[0.5, -0.1], [0.44, 0.2], [0.33, 0.62], [0.4, 0.82], [0.24, 0.98], [0.1, 1.02]], 22), smooth(([, y]) => (y < 0.25 ? BLACK : RAG)), CLOTH), P(at(hood.rotateX(0.16), 0, 0.92, 0.02), RAG, CLOTH), P(at(ball(0.235, 0.95, 1.2, 0.6, 16, 12), 0, 1.17, 0.2), 0x050507, MATT),
        ...[-1, 1].flatMap(s => [P(at(ball(0.036, 1.5, 0.8, 1), s * 0.09, 1.2, 0.35), GHOST, LAMP), P(at(ball(0.2, 1.1, 0.7, 1.1), s * 0.4, 0.82, 0), IRON, METAL), P(at(turned([[0.07, 0], [0, 0.3]], 7).rotateZ(-s * 0.9), s * 0.5, 0.9, 0), IRON, METAL),
            P(pipe([[s * 0.4, 0.78, 0], [s * 0.52, 0.5, 0.25], [s * 0.26, 0.42, 0.7]], 0.12, 8), RAG, CLOTH), P(at(ball(0.1), s * 0.26, 0.42, 0.74), IRON, METAL), P(pipe([[s * 0.25, 0.05, 0.1], [s * 0.6, -0.05, 0.55], [s * 0.66, -0.55, 0.3]], 0.14, 8), BLACK, CLOTH), P(at(ball(0.12, 0.8, 0.7, 1.5), s * 0.67, -0.6, 0.4), IRON, METAL)]),
        // The crown, a ring of thorns
        P(at(tubeY(0.3, 0.33, 0.1, 18, true), 0, 1.45, -0.05), IRON, METAL), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2; return P(at(turned([[0.045, 0], [0.02, 0.2], [0, i ? 0.32 : 0.44]], 6).rotateX(Math.cos(a) * 0.22).rotateZ(-Math.sin(a) * 0.22), Math.sin(a) * 0.31, 1.46, Math.cos(a) * 0.31 - 0.05), IRON, METAL); }),
        // The reins
        ...[-1, 1].map(s => P(pipe([[s * 0.26, 0.42, 0.76], [s * 0.3, 0.2, 1.5], [s * 0.24, 0.3, 2.3]], 0.022, 5), LEATHER, CLOTH))];
}
const blade = () => [P(slabX([[0, -0.09], [2.1, -0.06], [2.45, 0], [2.1, 0.06], [0, 0.09]].map(([z, y]) => [z, y]), 0.03), 0x9fb0ae, METAL), P(boxAt(0.035, 0.03, 1.9, 0, 0, 1), GHOST, glowing(PLASTIC, 0.7)), P(boxAt(0.1, 0.42, 0.09, 0, 0, 0), IRON, METAL), P(at(tubeZ(0.045, 0.045, 0.45, 8), 0, 0, -0.24), LEATHER, CLOTH), P(at(ball(0.08), 0, 0, -0.5), IRON, METAL)];
const cloak = () => sheet((u, v) => { const w = 0.42 + 0.35 * v, x = (u - 0.5) * 2 * w; return [x, -0.16 * v + 0.12 * Math.cos(u * 9) * v - 0.14 * Math.abs(u - 0.5), -1.5 * v * (1 - 0.16 * Math.abs(Math.sin(u * 17)))]; }, 24, 8).map(g => P(g, RAG, CLOTH));
/** What it lets go: spears of cold fire. */
const spear = [P(tubeY(0.12, 0.12, 4.2, 8), 0x2a2620, CLOTH), P(at(turned([[0.02, -0.6], [0.34, -0.2], [0, 1.1]], 8), 0, 2.2, 0), GHOST, LAMP), ...[-1, 1].map(s => P(at(slabX([[-0.5, -0.5], [0.5, -0.5], [0, 0.6]], 0.05).rotateY(s * 0.8), 0, -1.9, 0), 0x3a2430, CLOTH))];
const boulder = () => offSeed(() => { const g = new THREE.IcosahedronGeometry(1.5, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.3 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 5 + p.getZ(i) * 7)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x7a746c, roughness: 1, flatShading: true })); });

// --- What it does where it lands ---
const ACID = [0.72, 1, 0.14], FUME = [0.62, 0.78, 0.3], ROCK = [0.5, 0.47, 0.43], DUST = [0.6, 0.55, 0.47], GHOSTLY = [0.45, 1, 0.68];
const far = p => plane.position.distanceTo(p);
function drops({ x, y, z }, n, v, up) { for (let i = many(n); i > 0; i--) emit(SPARK, x, y, z, { vx: fxRange(-v, v), vy: fxRange(0, up), vz: fxRange(-v, v), g: 42, life: fxRange(0.3, 0.7), s0: fxRange(0.25, 0.5), s1: 0.12, color: ACID, glow: 0.7 }); }
/** Acid splashes, and eats: drops that fall, and a sickly fume that hangs. */
function acidHit(p) {
    drops(p, 5, 15, 18); emit(GLOW, p.x, p.y, p.z, { life: 0.14, s0: 1.6, s1: 3, color: ACID, glow: 1 });
    for (let i = many(2); i > 0; i--) emit(PUFF, p.x + fxRange(-1, 1), p.y + 0.4, p.z + fxRange(-1, 1), { vx: fxRange(-2, 2), vy: fxRange(3, 7), vz: fxRange(-2, 2), drag: 1, life: fxRange(0.8, 1.5), s0: 0.7, s1: 3, color: FUME, a: 0.4 });
    playBeast('sizzle', far(p));
}
/** A boulder breaks: chunks that fly and fall, and a skirt of dust. No fire. */
function rockHit(p) {
    for (let i = many(26); i > 0; i--) { const a = fxRange(0, 6.283), v = fxRange(10, 42); emit(SPARK, p.x, p.y + 1, p.z, { vx: Math.cos(a) * v, vy: fxRange(16, 50), vz: Math.sin(a) * v, g: 62, life: fxRange(0.8, 1.5), s0: fxRange(0.5, 1.5), s1: 0.45, color: ROCK }); }
    for (let i = many(18); i > 0; i--) { const a = fxRange(0, 6.283), v = fxRange(16, 48); emit(PUFF, p.x, p.y + 1.5, p.z, { vx: Math.cos(a) * v, vy: fxRange(2, 13), vz: Math.sin(a) * v, drag: 2.2, life: fxRange(1.1, 2.3), s0: 3, s1: fxRange(8, 13), color: DUST, a: 0.6 }); }
    shakeFrom(p, 1.4); playBeast('rockfall', far(p));
}
/** A spear goes in: splinters, and the cold light of its point goes out in a ring. */
function spearHit(p) {
    for (let i = many(12); i > 0; i--) emit(SPARK, p.x, p.y, p.z, { vx: fxRange(-26, 26), vy: fxRange(2, 30), vz: fxRange(-26, 26), g: 50, life: fxRange(0.4, 0.9), s0: 0.45, s1: 0.2, color: ROCK });
    emit(GLOW, p.x, p.y, p.z, { life: 0.35, s0: 6, s1: 15, color: GHOSTLY, glow: 1 });
    for (let i = many(6); i > 0; i--) emit(PUFF, p.x, p.y, p.z, { vx: fxRange(-14, 14), vy: fxRange(0, 14), vz: fxRange(-14, 14), drag: 2, life: fxRange(0.6, 1.2), s0: 1.5, s1: 5, color: DUST, a: 0.4 });
    shakeFrom(p, 0.6); playBeast('impale', far(p));
}

let maw = null; // the jaws of the one that is flown, for the hook
onHook('playerFired', weapon => { if (maw && weapon === 'gun') maw.open = 1; });

export function wyvern() {
    const group = new THREE.Group(), skin = skinOf(), m = pieces(() => ({
        trunk: { parts: trunk() }, neck0: { parts: length(1.0, 0.36, 0.28, 1), at: [0, 0.22, 2.2] }, neck1: { parts: length(1.0, 0.28, 0.22, 1), at: [0, 0, 1.0] }, neck2: { parts: length(0.8, 0.22, 0.2, 1, 1), at: [0, 0, 1.0] }, head: { parts: head(), at: [0, 0.02, 0.8] }, jaw: { parts: jaw(), at: [0, -0.1, 0.12] },
        tail0: { parts: length(1.2, 0.27, 0.2, -1), at: [0, 0.08, -2.5] }, tail1: { parts: length(1.2, 0.2, 0.13, -1), at: [0, 0, -1.2] }, tail2: { parts: length(1.2, 0.13, 0.07, -1, 1), at: [0, 0, -1.2] },
        barb: { parts: [P(slabX([[0, -0.05], [-0.4, -0.42], [-1.2, 0], [-0.4, 0.42], [0, 0.05]], 0.07).rotateZ(Math.PI / 2), BACK, HIDE), P(pipe([[0, 0, 0.1], [0, 0, -1.2]], 0.05, 6), CLAW, HORN)], at: [0, 0, -1.2] },
        inL: { parts: inner(1), at: [0.5, 0.36, 0.55] }, inR: { parts: inner(-1), at: [-0.5, 0.36, 0.55] }, outL: { parts: outer(1), at: [IN, 0.04, 1.3] }, outR: { parts: outer(-1), at: [-IN, 0.04, 1.3] },
        rider: { parts: rider(), at: [0, 0.86, 0.3] }, blade: { parts: blade(), at: [-0.3, 0.42, 0.72] }, cloak: { parts: cloak(), at: [0, 0.8, -0.2] },
    }), skin, group);
    for (const [child, parent] of [['neck1', 'neck0'], ['neck2', 'neck1'], ['head', 'neck2'], ['jaw', 'head'], ['tail1', 'tail0'], ['tail2', 'tail1'], ['barb', 'tail2'], ['outL', 'inL'], ['outR', 'inR'], ['blade', 'rider'], ['cloak', 'rider']]) m[parent].add(m[child]);
    const stores = rack([[0.5, -0.75, 0.5], [0.75, -0.65, -0.1], [0.95, -0.55, -0.6]], [spear, spear, spear], skin, group), tips = [5.6, 0.4, 1.2], guns = [[0, 0.75, 6.1]], me = maw = { open: 0, throwing: 0, heave: 0 };
    let t = 0, wind = 0, puff = 2, look = 0, rise = 0, swing = 0, nod = 0, was = 0;
    const neck = [m.neck0, m.neck1, m.neck2], tail = [m.tail0, m.tail1, m.tail2, m.barb], _tip = new THREE.Vector3();
    return {
        id: 'wyvern', group, materials: [skin], ...stores, bomb: boulder, cry: { name: 'SHRIEK', text: 'Shriek: whoever is near loses his nerve', short: 'shriek', max: 2, reload: 720 }, nozzles: null, tips, guns,
        shot: { style: { color: ACID, width: 0.78, length: 2.4 }, light: 0xb6ff3c, sound: 'acid', leaves(p, d, speed) { for (let i = many(2); i > 0; i--) emit(SPARK, p.x, p.y, p.z, { vx: d.x * (speed * 60 + 26) + fxRange(-6, 6), vy: d.y * (speed * 60 + 26) + fxRange(-6, 4), vz: d.z * (speed * 60 + 26) + fxRange(-6, 6), g: 40, life: 0.4, s0: 0.3, s1: 0.1, color: ACID, glow: 0.7 }); } },
        names: { gun: 'ACID', missile: 'SPEAR', bomb: 'BOULDER' }, does: { gun: 'Acid: spits where you look', missile: 'Spear: finds its target by itself', bomb: 'Boulder: falls on what is below you' }, sounds: { missile() { me.throwing = 1; playBeast('hurl'); }, bomb() { me.heave = 1; playBeast('heave'); } }, hits: { gun: acidHit, missile: spearHit, bomb: rockHit },
        thrown: { trail(p) { emit(GLOW, p.x, p.y, p.z, { life: 0.22, s0: 1.3, s1: 0.3, color: GHOSTLY, a: 0.5, glow: 1 }); } }, flight: {}, debris: [SKIN, BACK, WEB, RAG, CLAW, BELLY], engine: { turbine: 0, roar: 0, wind: 1.7 },
        step(dt, s, f) {
            const w = f.wings, glide = w.spread, brake = w.flare, wide = 0.68 * w.wide, beat = w.phase, late = Math.sin(beat - 0.95 + 0.45 * Math.sin(beat - 0.95));
            t += s; look = to(look, w.yaw / 0.5 - 0.35 * w.lean, 0.12, dt); rise = to(rise, w.rise / 0.5, 0.12, dt); swing = to(swing, look, 0.035, dt); nod = to(nod, f.pitch, 0.08, dt);
            // Heard as the wings come down; and between the beats, its breath: quicker when it works
            if (Math.floor((beat - 1.2) / (Math.PI * 2)) !== was) { was = Math.floor((beat - 1.2) / (Math.PI * 2)); if (wide > 0.15) playWingbeat(0.35 + 0.95 * w.wide); }
            if ((puff -= s * (0.55 + 0.9 * w.effort)) <= 0) { puff = 3.4; playBeast('breath', 0); }
            const root = 0.16 + wide * w.stroke + 0.42 * brake, hand = -0.12 + wide * 1.05 * late - 0.16 * glide - 0.1 * brake, back = 0.3 * glide * Math.min(1, Math.max(0, f.speed - 0.7) * 1.6) - 0.12 * brake;
            m.inL.rotation.set(-0.35 * brake - 0.12 * wide * Math.cos(beat), back, root); m.inR.rotation.set(-0.35 * brake - 0.12 * wide * Math.cos(beat), -back, -root);
            m.outL.rotation.set(0, back * 1.3, hand); m.outR.rotation.set(0, -back * 1.3, -hand);
            _tip.set(OUT, 0, 0.1).applyEuler(m.outL.rotation).add(m.outL.position).applyEuler(m.inL.rotation).add(m.inL.position); tips[0] = _tip.x; tips[1] = _tip.y; tips[2] = _tip.z;
            group.position.y = -0.55 * wide * w.stroke; group.rotation.x = -0.32 * brake; me.throwing = Math.max(0, me.throwing - 0.035 * dt); me.heave = Math.max(0, me.heave - 0.05 * dt); // (its body hangs from the wings: down as they go up)
            neck.forEach((n, i) => n.rotation.set([-0.42, 0.06, 0.24][i] * (1 - 0.6 * glide) - 0.1 * nod - 0.14 * rise + 0.04 * Math.sin(beat - i), 0.19 * look, 0)); m.head.rotation.set(0.14 * (1 - glide) - 0.16 * nod - 0.16 * rise + 0.3 * brake, 0.22 * look, -0.12 * look);
            me.open = Math.max(0, me.open - 0.09 * dt); m.jaw.rotation.x = 0.06 + 0.03 * Math.sin(t * 2) + 0.5 * me.open;
            tail.forEach((n, i) => n.rotation.set([0.06, -0.05, -0.08, 0][i] + 0.07 * Math.sin(beat - 1 - i * 0.8) + 0.08 * nod, -0.2 * swing + 0.05 * Math.sin(t * 1.7 - i * 0.9), 0));
            wind = Math.min(1, f.speed); m.cloak.rotation.set(-0.75 + 0.62 * wind + 0.09 * Math.sin(t * 11) * (0.4 + wind), 0.05 * Math.sin(t * 7), 0.05 * Math.sin(t * 5)); m.cloak.scale.y = 1 + 0.6 * Math.sin(t * 9); m.rider.rotation.set(0.1 + 0.16 * wind - 0.1 * brake, 0.12 * look, 0);
            m.blade.rotation.set(-0.9 + 0.7 * wind + 0.03 * Math.sin(t * 3) - 1.5 * me.throwing, 0.35, 0); // (it goes up with the arm that throws)
        },
    };
}
