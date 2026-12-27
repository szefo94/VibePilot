/**
 * The toy rescue helicopter, red and white, as a child would unwrap it: painted panels, a glazed cabin, and its pilot at the stick.
 *
 *   heliModel()   { group, rotor, tail, chin }: the machine about its middle with its nose at +z; rotor turns about y, the tail
 *                 rotor about x, the chin gun by itself. Skids at −BELLY − 1
 *   ropeModel()   the winch's line, 1 long, from the origin down
 *   BELLY, ROTOR  its size, as heli.js collides with it
 *
 * The hull is one skin of quads over HULL, cut up by `pane`: a quad is either painted or a window. The cabin's lining is the same
 * skin a little smaller and turned inwards, with the same windows, so through the glass one sees a cabin and never the back of the hull.
 * +X is the pilot's LEFT. Nothing three.js is built when this module loads.
 */
import { curve, body, cap, ringZ, skin } from '../../core/loft.js';
import { offSeed } from '../../core/offSeed.js';
import { CHROME, CLOTH, GLASS, GLOW, LAMP, MATT, METAL, P, PAINT, PLASTIC, Pm, RUBBER, ball, bar, brick, look, lookMaterial, mark, markOn, newLookMaterial, pipe, slabX, slabY, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';

const RED = 0xd62f2a, WHITE = 0xf5f2ea, BLUE = 0x1f3f78, DARK = 0x24262c, BLADE = 0x3a3d45, STEEL = 0xb8c0c8, YELLOW = 0xf3bd2b, TAU = Math.PI * 2;
const LINING = 0x8d949c, FLOOR = 0x4a4f57, SEAT = 0x2c3a52, SUIT = 0xe8702a, SKIN = 0xf0bd94, HAIR = 0x5a3620;
export const BELLY = 6, ROTOR = Object.freeze({ r: 11, y: 5.6 });
const SIDES = [-1, 1];

// --- The hull's shape: [z, half width, half height, middle height] ------------------------------------------------------------
const HULL = [[7.6, 0.05, 0.05, -1.4], [7.5, 0.6, 0.5, -1.4], [7.1, 1.3, 1.1, -1.4], [5.8, 2.3, 2.1, -1.0], [3.6, 3.0, 3.1, -0.3], [0.6, 3.2, 3.5, 0], [-2.4, 2.9, 3.2, 0.2], [-4.6, 1.9, 2.1, 0.9], [-6, 1.05, 1.15, 1.5], [-13.4, 0.55, 0.6, 2.1], [-13.75, 0.3, 0.33, 2.1], [-13.8, 0.03, 0.03, 2.1]];
const [halfW, halfH, middle] = [1, 2, 3].map(c => curve([...HULL].reverse().map(r => [r[0], r[c]])));
const SQUARE = 2.44, SEG = 36; // how square its sections are, and how many strips run round it, from the left side up and over
/** Where the rings are: on every window's edge too. */
const CUTS = [7.6, 7.5, 7.3, 7.1, 6.6, 6.0, 5.2, 4.4, 3.6, 2.9, 2.2, 1.8, 1.1, 0.4, -0.3, -0.8, -1.3, -1.9, -2.6, -3.3, -4.2, -4.6, -5.3, -6, -7.5, -9.5, -11.6, -12.5, -13.4, -13.75, -13.8];
/** What the quad in strip k with its middle at z is: a window, or null for painted metal. */
function pane(k, z) {
    if (k >= SEG / 2) return null;
    const up = Math.min(k, SEG / 2 - 1 - k); // strips above the waist, the same on either side
    if (z > 2.2 && z < 6.6) return 'windscreen';
    if (up < 1 || up > 5) return null;
    return z > -0.8 && z < 1.8 ? 'door' : z > -3.3 && z < -1.3 && up < 5 ? 'cabin' : null;
}
const section = (z, off = 0) => { const h = halfH(z) + off, y = middle(z); return { w: halfW(z) + off, top: y + h, bottom: y - h, n: SQUARE }; };
/** The point of the hull at z and strip k (a fraction is fine), `off` outside it. */
function on(z, k, off = 0) {
    const a = k / SEG * TAU, soft = v => Math.sign(v) * Math.abs(v) ** (2 / SQUARE);
    return [(halfW(z) + off) * soft(Math.cos(a)), middle(z) + (halfH(z) + off) * soft(Math.sin(a)), z];
}
/** Half the hull's width at the height y. */
const widthAt = (z, y) => halfW(z) * Math.max(0, 1 - Math.abs((y - middle(z)) / halfH(z)) ** SQUARE) ** (1 / SQUARE);
/** The quads of the hull's skin that `keep` (a kind of pane) wants; normals are the whole skin's, so nothing shows at the cuts. */
function shell(keep, { off = 0, from = 99, to = -99, flip = false } = {}) {
    const zs = CUTS.filter(z => z <= from && z >= to), g = skin(zs.map(z => ringZ(z, section(z, off), SEG)), { flip }), all = g.index.array, index = [];
    for (let r = 0; r < zs.length - 1; r++) for (let k = 0; k < SEG; k++) if (keep(pane(k, (zs[r] + zs[r + 1]) / 2))) { const q = (r * SEG + k) * 6; for (let i = 0; i < 6; i++) index.push(all[q + i]); }
    g.setIndex(index); g.userData.around = 1;
    return g;
}
const put = (g, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
const livery = ([x, y, z]) => {
    if (z < -11.6) return WHITE;
    const h = (y - middle(z)) / halfH(z); // the waistline follows the hull, and the blue line runs along under it
    return h > 0 ? RED : h > -0.3 ? BLUE : WHITE;
};

// --- Outside --------------------------------------------------------------------------------------------------------------------
function hullParts() {
    const parts = [P(shell(k => !k), livery)], top = z => middle(z) + halfH(z);
    const line = (a, b, r, color, finish = PAINT) => parts.push(P(pipe(Array.from({ length: 7 }, (_, i) => on(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6, r * 0.35)), r, r < 0.06 ? 4 : 6, 8), color, finish));
    // Window frames: the windscreen's bow, sill and middle post, then doors and cabin windows; panel joints round the doors
    line([2.2, 0], [2.2, 18], 0.17, WHITE, PLASTIC); line([6.6, 0], [6.6, 18], 0.13, WHITE, PLASTIC); line([6.6, 9], [2.2, 9], 0.15, WHITE, PLASTIC);
    for (const s of SIDES) {
        const k = q => (s > 0 ? q : 18 - q), frame = (z0, z1, k0, k1, r, color, finish) => { line([z0, k(k0)], [z1, k(k0)], r, color, finish); line([z0, k(k1)], [z1, k(k1)], r, color, finish); line([z0, k(k0)], [z0, k(k1)], r, color, finish); line([z1, k(k0)], [z1, k(k1)], r, color, finish); };
        line([6.6, k(0)], [2.2, k(0)], 0.15, WHITE, PLASTIC);
        frame(1.8, -0.8, 1, 6, 0.1, DARK, RUBBER); frame(-1.3, -3.3, 1, 5, 0.1, DARK, RUBBER);
        frame(2.0, -1.05, -6, 6.5, 0.05, DARK, MATT);
        parts.push(P(brick(0.22, 0.24, 0.8, ...on(-0.45, k(-1), 0.12)), DARK, METAL), P(pipe([on(-1.1, k(-1.2), 0.14), on(-2.4, k(-1.2), 0.14), on(-3.9, k(-1.2), 0.14)], 0.1, 6), STEEL, METAL)); // handle, and the rail the door slides on
        // Stickers: a star on the tail boom, its number on the fin
        parts.push(Pm(markOn('star', (u, v) => on(-8.6 + s * 0.8 * (1 - 2 * u), k(0.4 + 5.1 * v), 0.03), 8, 6), RED), Pm(put(mark('fortyseven', 1.5, 1.5), s * 0.225, 3.7, -13.5, { ry: s * Math.PI / 2 }), RED));
        // Engine: intakes with a grille, exhausts
        parts.push(P(put(turned([[0.5, -0.2], [0.78, -0.3], [0.8, 0.3], [0.62, 0.36], [0.5, 0.1], [0, 0.05]], 18), s * 0.95, 3.95, 2.5, { rx: Math.PI / 2 }), ([, , z]) => (z > 2.6 ? DARK : STEEL), METAL));
        parts.push(P(put(tubeZ(0.42, 0.5, 1.5, 16, true), s * 1.25, 3.9, -4.4), STEEL, METAL), P(put(tubeZ(0.36, 0.36, 0.1, 16), s * 1.25, 3.9, -4.7), DARK, MATT));
        // Skids: two struts each and a rail bent up at the front; a lamp in the nose, a light on the stabiliser
        parts.push(P(pipe([[s * 3.9, -6.6, -4.6], [s * 3.9, -6.6, 0], [s * 3.9, -6.6, 4], [s * 3.9, -6.2, 5.6], [s * 3.9, -5.1, 6.6]], 0.34, 10, 22), DARK, METAL));
        for (const z of [-2.6, 2.8]) parts.push(P(pipe([[s * 1.4, -2.7, z], [s * 2.8, -4, z], [s * 3.9, -6.5, z]], 0.26, 8, 8), STEEL, METAL));
        parts.push(P(put(ball(0.4, 1, 1, 0.8), s * 1.15, -2.3, 6.25), 0xffe9a8, LAMP), P(brick(0.35, 1.9, 1.9, s * 3.6, 2.4, -10.6, 0.12), RED), P(put(ball(0.16), s * 3.82, 2.4, -10.2), s > 0 ? 0xff3030 : 0x30e060, LAMP));
    }
    // Engine cowl on its back, with a joint across it, and the mast
    const cowl = [[2.6, 0.7, 0.25], [2.2, 1.35, 0.95], [0.6, 1.75, 1.5], [-2.2, 1.65, 1.45], [-4.2, 1.05, 0.95], [-5.4, 0.25, 0.3]].map(([z, w, h]) => ({ z, w, top: top(z) + h, bottom: top(z) - 0.1, n: 2.8 }));
    parts.push(P(body(cowl, { seg: 28, rings: 18 }), ([, , z], n, k) => ((z < -0.9 && z > -1.3) || (k > 4 && k < 9) ? WHITE : RED)), P(put(tubeY(0.42, 0.62, 1.8, 14), 0, 5.3, 0), STEEL, METAL), P(put(turned([[1.05, -0.3], [1, 0.1], [0.6, 0.3], [0, 0.32]]), 0, 4.95, 0), DARK, METAL));
    // Tail: fin, stabiliser, gearbox, bumper
    parts.push(P(slabX([[-14.5, 1.9], [-11.5, 2.4], [-13.1, 7.2], [-14.9, 7.2]], 0.42, 0.1), ([, y]) => (y > 6.2 ? WHITE : RED)), P(brick(7.2, 0.35, 1.7, 0, 2.2, -10.6, 0.12), WHITE), P(put(tubeX(0.5, 0.55, 1.2, 14), 0.55, 4.8, -13.6), DARK, METAL), P(bar([0, 2, -13.2], [0, 0.5, -14.4], 0.14), DARK, METAL), P(put(ball(0.2), 0, 7.25, -14.1), 0xff3030, LAMP));
    // The winch under the belly
    parts.push(P(put(tubeX(0.62, 0.62, 1.7, 16), 0, -3.7, 0), YELLOW, METAL), P(put(tubeX(0.3, 0.3, 2.4, 10), 0, -3.7, 0), DARK, METAL));
    return parts;
}

// --- Inside ---------------------------------------------------------------------------------------------------------------------
const DECK = -2.1; // the cabin floor
function seat(x, z) {
    const parts = [P(brick(1.7, 0.45, 1.7, x, -1.15, z + 0.1, 0.16), SEAT, CLOTH), P(put(brick(1.7, 2.7, 0.42, 0, 1.3, 0, 0.16), x, -1.1, z - 0.8, { rx: -0.12 }), SEAT, CLOTH), P(put(brick(0.9, 0.7, 0.36, 0, 0, 0, 0.14), x, 1.95, z - 1.12, { rx: -0.12 }), RED, CLOTH)];
    for (const s of SIDES) parts.push(P(bar([x + s * 0.6, DECK, z], [x + s * 0.6, -1.3, z], 0.1), STEEL, METAL));
    return parts;
}
/** The pilot: a toy man in an orange suit, strapped in, one hand on the stick and one on the lever beside the seat. */
function pilot(x, z) {
    const at = (g, dx, dy, dz, t) => put(g, x + dx, dy, z + dz, t), limb = (points, r, color = SUIT) => P(pipe(points.map(([a, b, c]) => [x + a, b, z + c]), r, 10, 10), color, CLOTH);
    const parts = [P(at(turned([[0.55, -0.95], [0.72, -0.8], [0.7, -0.2], [0.82, 0.5], [0.74, 0.85], [0.3, 1.05], [0, 1.08]], 20).scale(1, 1, 0.72), 0, 0, -0.15), SUIT, CLOTH), P(at(tubeY(0.26, 0.28, 0.4, 12), 0, 1.15, -0.12), SKIN, PLASTIC), P(at(turned([[0.76, -0.12], [0.76, 0.12]], 20).scale(1, 1, 0.75), 0, -0.6, -0.15), DARK, CLOTH)];
    for (const s of SIDES) {
        parts.push(P(pipe([[s * 0.42, 0.98, 0], [s * 0.36, 0.5, 0.44], [s * 0.1, -0.5, 0.42]].map(([a, b, c]) => [x + a, b, z + c]), 0.075, 6, 10), DARK, CLOTH)); // the harness
        parts.push(limb([[s * 0.38, -0.78, 0], [s * 0.44, -0.66, 0.9], [s * 0.46, -0.78, 1.45], [s * 0.46, -1.7, 1.75]], 0.3), P(brick(0.44, 0.36, 0.85, x + s * 0.46, DECK + 0.2, z + 1.95, 0.12), DARK, RUBBER));
    }
    parts.push(limb([[-0.74, 0.68, -0.12], [-0.92, 0.0, 0.25], [-0.45, -0.1, 0.95], [-0.08, -0.05, 1.22]], t => 0.25 - t * 0.06), P(at(ball(0.22), -0.02, -0.03, 1.32), DARK, CLOTH)); // his right hand: the stick
    parts.push(limb([[0.74, 0.68, -0.12], [0.96, 0.0, 0.1], [1.02, -0.45, 0.6]], t => 0.25 - t * 0.06), P(at(ball(0.22), 1.02, -0.52, 0.72), DARK, CLOTH)); // his left: the lever
    parts.push(P(bar([x, DECK, z + 1.6], [x, 0.18, z + 1.36], 0.07), STEEL, METAL), P(at(ball(0.13), 0, 0.2, 1.36), DARK, RUBBER), P(bar([x + 1.02, -1.5, z - 0.1], [x + 1.02, -0.4, z + 0.86], 0.08), STEEL, METAL));
    // Head: a face with a moustache under a white helmet with a red band, its dark visor pushed up; the microphone
    const Y = 1.72;
    parts.push(P(at(ball(0.56, 0.95, 1.05, 0.95, 20, 14), 0, Y, 0), SKIN, PLASTIC), P(at(ball(0.11, 1, 0.9, 1), 0, Y - 0.05, 0.56), SKIN, PLASTIC));
    parts.push(P(at(new THREE.SphereGeometry(0.72, 26, 16, 0, TAU, 0, Math.PI * 0.62), 0, Y + 0.1, -0.02, { rx: -0.5 }), WHITE), P(at(new THREE.SphereGeometry(0.735, 24, 2, Math.PI * 0.74, Math.PI * 0.66, Math.PI / 2 - 0.2, 0.4), 0, Y + 0.1, -0.02, { rz: Math.PI / 2 }), RED));
    parts.push(P(at(new THREE.SphereGeometry(0.76, 22, 6, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.2, Math.PI * 0.18), 0, Y + 0.1, -0.02), 0x15202c, GLASS)); // (phi from −x over +z)
    for (const s of SIDES) parts.push(P(at(ball(0.075, 1, 1.35, 0.6), s * 0.2, Y + 0.08, 0.5), 0x16181c, PLASTIC), P(at(ball(0.19, 1.25, 0.55, 0.6), s * 0.15, Y - 0.2, 0.5, { rz: -s * 0.25 }), HAIR, CLOTH), P(at(tubeX(0.26, 0.26, 0.2, 16), s * 0.68, Y - 0.05, 0), DARK, RUBBER));
    parts.push(P(pipe([[-0.72, -0.12, 0.1], [-0.62, -0.35, 0.45], [-0.2, -0.42, 0.62]].map(([a, b, c]) => [x + a, Y + b, z + c]), 0.04, 6, 10), DARK, PLASTIC), P(at(ball(0.08), -0.18, Y - 0.42, 0.63), DARK, RUBBER));
    return parts;
}
function cabinParts() {
    const IN = -0.13, parts = [P(shell(k => !k, { off: IN, from: 6.6, to: -4.2, flip: true }), LINING, CLOTH), P(cap(ringZ(-4.2, section(-4.2, IN), SEG), true), LINING, CLOTH), P(cap(ringZ(6.6, section(6.6, IN), SEG)), DARK, MATT)];
    const zs = [6.1, 5.6, 4.6, 3, 1, -1, -2.2, -3], edge = y => { const rim = zs.map(z => [widthAt(z, y) - 0.2, z]); return [...rim, ...rim.map(([w, z]) => [-w, z]).reverse()]; };
    parts.push(P(put(slabY(edge(DECK), 0.16), 0, DECK - 0.08, 0), FLOOR, RUBBER));
    // Instruments: a hood across the nose, a panel of dials facing the seats, the console between them
    const slab = (points, z) => P(slabX(points, 2 * (widthAt(z, points[0][1]) - 0.25), 0.08), DARK, MATT);
    parts.push(slab([[4.6, DECK], [5.9, DECK], [5.9, -1.3], [4.6, -1.3]], 5.9), slab([[4.45, -1.4], [5.9, -1.4], [5.9, -0.95], [4.9, -0.5], [4.3, -0.5], [4.3, -0.66]], 5.9), P(brick(0.8, 1.3, 2.4, 0, DECK + 0.65, 3.4, 0.12), DARK, MATT));
    for (const [x, y, r, c] of [[-1.7, -1.05, 0.27, WHITE], [-1.1, -1.05, 0.27, 0x59c8f0], [-0.45, -1.05, 0.27, WHITE], [0.45, -1.05, 0.27, WHITE], [1.1, -1.05, 0.27, 0x7be08a], [1.7, -1.05, 0.27, WHITE]])
        parts.push(P(put(tubeZ(r + 0.06, r + 0.06, 0.1, 18), x, y, 4.4), STEEL, METAL), P(put(tubeZ(r, r, 0.1, 18), x, y, 4.37), c, GLOW), P(put(brick(0.05, r, 0.04, 0, r * 0.4, 0, 0.01), x, y, 4.3, { rz: x * 2.3 }), RED, PLASTIC));
    for (let i = 0; i < 6; i++) parts.push(P(put(ball(0.08), i % 2 ? 0.2 : -0.2, DECK + 1.33, 2.6 + (i >> 1) * 0.5), [RED, YELLOW, 0x59c8f0][i % 3], LAMP));
    parts.push(...seat(-1.35, 1.6), ...seat(1.35, 1.6), ...pilot(-1.35, 1.6));
    // For whoever is picked up: a bench along the back, a first-aid case and a coil of rope
    parts.push(P(brick(3, 0.5, 1.1, 0, -1, -3.1, 0.16), SEAT, CLOTH), P(brick(3, 1.7, 0.4, 0, 0.1, -3.65, 0.14), SEAT, CLOTH), P(brick(1.2, 0.8, 0.8, 1.5, DECK + 0.4, -1.1, 0.1), YELLOW, PLASTIC), P(put(new THREE.TorusGeometry(0.5, 0.17, 8, 22), -1.6, DECK + 0.2, -1.2, { rx: Math.PI / 2 }), 0xd8c08a, CLOTH));
    return parts;
}

// --- Put together ---------------------------------------------------------------------------------------------------------------
const mesh = (parts, tile = 5) => { const m = new THREE.Mesh(look(parts, { tile }), lookMaterial()); m.castShadow = true; return m; };
export const heliModel = () => offSeed(build);
function build() {
    const group = new THREE.Group();
    group.add(mesh([hullParts(), cabinParts()]));
    const glass = new THREE.Mesh(look([P(shell(k => k), 0x9fd4ec, GLASS)]), newLookMaterial({ transparent: true, opacity: 0.3, depthWrite: false })); group.add(glass);
    // The chin gun
    const chin = new THREE.Group(); chin.position.set(0, -3, 5.2);
    chin.add(mesh([P(ball(0.95), DARK, METAL), ...SIDES.map(s => P(put(tubeZ(0.24, 0.28, 3.6, 12), s * 0.3, -0.1, 1.9), STEEL, METAL)), P(put(tubeZ(0.6, 0.6, 0.4, 14), 0, -0.1, 3.5), DARK, METAL)])); group.add(chin);
    // Rotors: three blades with yellow tips, and the pale disc a turning rotor leaves in the eye
    const rotor = new THREE.Group(); rotor.position.y = ROTOR.y + 0.6;
    rotor.add(mesh([P(tubeY(0.9, 1.1, 0.8, 16), DARK, METAL), P(put(ball(0.55, 1, 0.6, 1), 0, 0.4, 0), STEEL, CHROME), ...[0, 1, 2].flatMap(i => [P(brick(1.15, 0.2, 9.2, 0, 0.1, 5.8, 0.08), BLADE, PLASTIC), P(brick(1.17, 0.22, 1.1, 0, 0.1, ROTOR.r - 1, 0.08), YELLOW, PLASTIC)].map(q => { q.geo.rotateY(i * TAU / 3); return q; }))]));
    const blur = r => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })); m.userData.noHit = true; return m; };
    const disc = blur(ROTOR.r); disc.rotation.x = -Math.PI / 2; rotor.add(disc); group.add(rotor);
    const tail = new THREE.Group(); tail.position.set(1.25, 4.8, -13.6); tail.add(mesh([P(brick(0.14, 4.6, 0.5), BLADE, PLASTIC), P(brick(0.14, 0.5, 4.6), BLADE, PLASTIC)])); const td = blur(2.4); td.rotation.y = Math.PI / 2; tail.add(td); group.add(tail);
    group.scale.setScalar(1.05);
    return { group, rotor, tail, chin };
}

export function ropeModel() {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 5).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.9 }));
    m.userData.noHit = true; m.visible = false; m.frustumCulled = false; return m;
}
