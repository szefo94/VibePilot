/**
 * The garden's craft: the Firefly, a plastic starfighter from a box on the top shelf, with a lamp in its tail like the
 * insect it is named after. Two long ray guns at the tips of its wings, a bubble canopy like a pair of eyes.
 *
 * What moves: with the power open the two red wing cases swing out and a pair of glowing membranes whirs under them; the
 * lamp breathes, and flares up with the throttle; the wings droop with speed and lift for a brake; the feelers sway.
 */
import { body, cap, foil, ringZ, skin } from '../../core/loft.js';
import { offSeed } from '../../core/offSeed.js';
import { at, ball, bar, boxAt, brick, CHROME, GLASS, glowing, LAMP, mark, MATT, METAL, P, PAINT, pipe, PLASTIC, Pm, side, tubeY, tubeZ, turnOut } from '../../core/skins.js';
import { band, pieces, rack, skinOf, to } from './craftKit.js';

const BONE = 0xd6dfb4, WORN = 0xbfca9b, RED = 0xc4472a, DARK = 0x33363c, STEEL = 0x7c8188, SEE = 0x16241c, LIME = 0xb7f34a, AMBER = 0xf2b23a;
const FUSE = [
    { z: 5.6, w: 0.1, top: -0.1, bottom: -0.22 }, { z: 5.2, w: 0.34, top: 0.0, bottom: -0.34, n: 2.4 }, { z: 4.2, w: 0.56, top: 0.2, bottom: -0.46, n: 2.6 }, { z: 3.0, w: 0.74, top: 0.4, bottom: -0.56, n: 2.6 },
    { z: 1.4, w: 0.9, top: 0.6, bottom: -0.62, n: 2.6 }, { z: -0.6, w: 0.98, top: 0.68, bottom: -0.6, n: 2.6 }, { z: -2.0, w: 0.82, top: 0.56, bottom: -0.5, n: 2.4 }, { z: -2.7, w: 0.62, top: 0.42, bottom: -0.38, n: 2.2 },
];
const BELLY = [{ z: -2.6, w: 0.6, top: 0.4, bottom: -0.36 }, { z: -3.3, w: 0.66, top: 0.42, bottom: -0.4 }, { z: -4.2, w: 0.52, top: 0.32, bottom: -0.32 }, { z: -4.8, w: 0.28, top: 0.16, bottom: -0.16 }, { z: -5.0, w: 0.05, top: 0.03, bottom: -0.03 }];
const patch = (x, z) => (Math.abs(Math.sin(Math.floor(x * 1.7) * 12.9 + Math.floor(z * 1.3) * 78.2) * 43758.5) % 1 < 0.22 ? WORN : BONE); // glow-in-the-dark plastic, moulded in two shades
const TIP = 5.25, GUN_Z = 4.0;

function hull() {
    const parts = [
        P(body(FUSE, { seg: 44, rings: 46 }), ([x, y, z], [, ny]) => {
            if (z > 4.9) return RED;
            if (Math.abs(x) < 0.16 && y > 0 && z < 4.9 && z > 3.7) return DARK;
            if (ny < -0.55) return DARK;
            return z < 0.9 && z > 0.55 ? RED : patch(x * 2 + y, z);
        }, PAINT),
        ...[-2.05, -2.45].map(z => P(band(z, 0.12, { w: z > -2.2 ? 0.81 : 0.71, top: z > -2.2 ? 0.55 : 0.48, bottom: z > -2.2 ? -0.49 : -0.44, n: 2.3 }, 0.03), STEEL, METAL)),
        // The canopy: two domes grown together, a frame between and around them
        ...[-1, 1].flatMap(s => [P(at(ball(0.44, 0.86, 0.86, 1.75, 26, 18).rotateY(s * 0.12), s * 0.3, 0.44, 2.45), SEE, GLASS), P(at(new THREE.TorusGeometry(0.41, 0.045, 8, 34).scale(0.95, 1.8, 1).rotateX(-Math.PI / 2 + 0.13), s * 0.3, 0.42, 2.45), RED, PAINT)]),
        P(pipe([[0, 0.36, 3.35], [0, 0.72, 2.75], [0, 0.78, 2.2], [0, 0.6, 1.55]], 0.05, 8), RED, PAINT),
        // Greeblies: a spine of pipes and boxes under the wing cases, vents, a hatch
        ...[-0.22, 0.22].map(x => P(pipe([[x, 0.66, 0.4], [x * 1.3, 0.74, -0.6], [x, 0.62, -1.9]], 0.06, 8), STEEL, METAL)),
        ...[[0, -0.1, 0.3, 0.5], [0, -0.8, 0.22, 0.36], [0, -1.4, 0.34, 0.4]].map(([x, z, w, d], i) => P(brick(w, 0.14, d, x, 0.74 - i * 0.03, z), i % 2 ? AMBER : DARK, PLASTIC)),
        ...[-1, 1].flatMap(s => [
            ...[0, 1, 2, 3].map(i => P(boxAt(0.03, 0.1, 0.22, s * (0.86 - i * 0.003), 0.18, 1.5 - i * 0.3), DARK, MATT)), Pm(at(mark('bolt', 0.62, 0.62).rotateY(s * 1.35), s * 0.79, 0.12, 3.05), AMBER),
            // Intakes and jet pipes at the wing roots
            P(at(body([{ z: 1.7, w: 0.36, top: 0.28, bottom: -0.3, n: 4 }, { z: 0.6, w: 0.44, top: 0.36, bottom: -0.4, n: 3 }, { z: -1.8, w: 0.42, top: 0.36, bottom: -0.42 }, { z: -2.7, w: 0.36, top: 0.28, bottom: -0.38 }], { seg: 30, rings: 18 }), s * 1.3, 0, 0), (p, [, ny]) => (p[2] > 1.45 ? RED : ny < -0.5 ? DARK : patch(p[0], p[2])), PAINT),
            P(at(cap(ringZ(1.69, { w: 0.31, top: 0.23, bottom: -0.25, n: 4 }, 30), true), s * 1.3, 0, 0), 0x0d0f12, MATT), ...[-0.12, 0.02, 0.16].map(y => P(boxAt(0.6, 0.025, 0.05, s * 1.3, y - 0.04, 1.71), STEEL, METAL)),
            P(at(tubeZ(0.34, 0.29, 0.6, 26, true), s * 1.3, -0.05, -2.95), STEEL, METAL), P(at(turnOut(tubeZ(0.31, 0.26, 0.6, 26, true)), s * 1.3, -0.05, -2.95), 0x141518, MATT), P(at(tubeZ(0.3, 0.3, 0.02, 26), s * 1.3, -0.05, -2.72), LIME, glowing(PLASTIC, 0.5)),
        ]),
    ];
    // The six legs, folded under it: the undercarriage
    for (const s of [-1, 1]) for (const z of [2.0, 0.4, -1.2]) parts.push(P(pipe([[s * 0.4, -0.5, z], [s * 0.85, -0.78, z - 0.15], [s * 0.6, -0.92, z - 0.75]], u => 0.075 - 0.03 * u, 8), DARK, PLASTIC));
    return parts;
}
const lamp = () => [P(body(BELLY, { seg: 36, rings: 24 }), LIME, LAMP)];
const rings = () => [[-3.0, 0.65, 0.42, -0.39], [-3.5, 0.66, 0.42, -0.4], [-4.0, 0.57, 0.36, -0.355], [-4.45, 0.44, 0.265, -0.265]].map(([z, w, top, bottom]) => P(band(z, 0.17, { w, top, bottom }, 0.03, 36), DARK, PLASTIC));

function wing(s) { // hinged at the root, x 1.55
    const parts = foil([{ at: 0, lead: 1.1, trail: -1.6, thick: 0.34 }, { at: 1.4, lead: 0.45, trail: -1.55, thick: 0.26 }, { at: 3.1, lead: -0.25, trail: -1.6, thick: 0.18 }, { at: 3.7, lead: -0.45, trail: -1.6, thick: 0.16 }])
        .map(g => P(side(s, g), ([x, , z], [, ny]) => (ny < -0.4 ? DARK : Math.abs(x) > 2.3 && Math.abs(x) < 2.85 ? RED : patch(x, z)), PAINT));
    const X = TIP - 1.55;
    return [...parts, Pm(side(s, at(mark('star', 0.95, 0.95).rotateX(-Math.PI / 2), 1.35, 0.15, -0.62)), RED),
        // The gun: a long barrel through a drum, cooling rings, a red cap a child will not swallow
        ...[P(at(tubeZ(0.2, 0.24, 1.7, 18), X, 0, -0.75), BONE, PAINT), P(at(ball(0.24, 1, 1, 1.1, 18, 12), X, 0, -1.6), RED, PLASTIC), P(at(tubeZ(0.29, 0.29, 0.5, 8), X, 0, -0.2), DARK, METAL), P(at(tubeZ(0.075, 0.1, 3.9, 14), X, 0, 1.9), STEEL, METAL),
            ...[0.9, 1.2, 1.5, 1.8].map(z => P(at(tubeZ(0.15, 0.15, 0.07, 16), X, 0, z), DARK, METAL)), P(at(tubeZ(0.2, 0.13, 0.34, 16), X, 0, GUN_Z - 0.17), RED, PLASTIC), P(at(tubeZ(0.1, 0.1, 0.02, 12), X, 0, GUN_Z + 0.01), LIME, LAMP),
            P(brick(0.09, 0.95, 1.1, X, -0.12, -1.05), RED, PAINT)].map(q => ({ ...q, geo: side(s, q.geo) }))];
}
/** A wing case: a curved shell over the back, hinged at its front corner. */
function shell(s) {
    const L = 3.3, at2 = (u, v, d) => { const w = 0.62 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.72 * u)) ** 0.7; return [0.34 + v * w, 0.3 * (1 - v * v) * (1 - 0.35 * u) - d + 0.1 * (1 - u), -L * u]; };
    const rows = Array.from({ length: 19 }, (_, i) => i / 18), cols = Array.from({ length: 13 }, (_, i) => 1 - i / 6), sheetAt = (d, flip) => skin(rows.map(u => cols.map(v => at2(u, v, d))), { closed: false, flip });
    const paint = ([, , z], n, k) => (k === 5 || k === 6 ? BONE : z < -2.75 ? AMBER : RED);
    return [P(side(s, sheetAt(0)), paint, PLASTIC), P(side(s, sheetAt(0.07, true)), DARK, PLASTIC), P(side(s, pipe(rows.filter((_, i) => i % 3 === 0).map(u => at2(u, 1, 0.035)), 0.045, 6)), DARK, PLASTIC), P(side(s, pipe(rows.filter((_, i) => i % 3 === 0).map(u => at2(u, -1, 0.035)), 0.045, 6)), DARK, PLASTIC), P(at(tubeY(0.14, 0.14, 0.3, 14), 0, 0.05, 0), STEEL, METAL)];
}
const feeler = s => [P(side(s, pipe([[0, 0, 0], [0.22, 0.42, 0.35], [0.5, 0.62, 1.0]], 0.035, 8)), DARK, PLASTIC), P(side(s, at(ball(0.1), 0.5, 0.62, 1.0)), LIME, LAMP)];
const stick = color => [P(tubeY(0.3, 0.3, 4.2, 16), color, glowing(PLASTIC, 0.75)), P(at(ball(0.3, 1, 1.3, 1), 0, 2.1, 0), color, glowing(PLASTIC, 0.75)), P(at(tubeY(0.36, 0.36, 0.6, 16), 0, -2.2, 0), DARK, PLASTIC), ...[0, 1, 2].map(k => P(at(boxAt(0.9, 0.7, 0.08, 0.35, 0, 0), 0, -2.1, 0).rotateY(k * 2.094), DARK, PLASTIC))];

function membranes(group) { // glowing wings under the cases, only there while the power is open
    return offSeed(() => [-1, 1].map(s => {
        const shape = new THREE.Shape([[0, 0], [1.1, 0.35], [2.5, 0.15], [3.1, -0.55], [2.4, -1.25], [1.0, -1.05]].map(([x, z]) => new THREE.Vector2(s * x, z)));
        const m = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.position.set(s * 0.5, 0.74, -0.7); m.renderOrder = 2;
        group.add(m);
        return m;
    }));
}

export function firefly() {
    const group = new THREE.Group(), skinMat = skinOf(), glow = skinOf(), m = pieces(() => ({
        hull: { parts: [...hull(), ...rings()] }, wingL: { parts: wing(1), at: [1.55, -0.02, 0] }, wingR: { parts: wing(-1), at: [-1.55, -0.02, 0] },
        caseL: { parts: shell(1), at: [0.16, 0.74, 0.55] }, caseR: { parts: shell(-1), at: [-0.16, 0.74, 0.55] }, feelL: { parts: feeler(1), at: [0.24, 0.16, 4.3] }, feelR: { parts: feeler(-1), at: [-0.24, 0.16, 4.3] },
        fin: { parts: foil([{ at: 0, lead: 0.5, trail: -0.5, thick: 0.1 }, { at: 0.75, lead: -0.2, trail: -0.75, thick: 0.05 }]).map(g => P(g.rotateZ(-Math.PI / 2), RED, PAINT)), at: [0, -0.32, -2.9] },
        brace: { parts: [-1, 1].map(s => P(bar([s * 0.9, 0.3, 0.2], [s * 1.35, 0.3, 0.1], 0.07), STEEL, CHROME)) },
    }), skinMat, group), tail = pieces(() => ({ lamp: { parts: lamp() } }), glow, group).lamp, films = membranes(group);
    tail.castShadow = false; glow.color.set(0x8a8a8a);
    const sticks = rack([[2.3, -0.42, -0.1], [3.1, -0.4, -0.35], [3.9, -0.36, -0.6]], [0xff5fa8, 0x5fe0ff, LIME].map(stick), skinMat, group), guns = [[TIP, 0, GUN_Z + 0.05], [-TIP, 0, GUN_Z + 0.05]], tips = [TIP, 0, -1.8];
    let t = 0, open = 0, lift = 0, sway = 0;
    return {
        id: 'firefly', group, materials: [skinMat], ...sticks, tips, guns,
        nozzles: { at: [-1, 1].map(s => [s * 1.3, -0.05, -3.2]), cones: [[0.27, 0x9be03a], [0.16, 0xf4ffd0]] },
        shot: { style: { color: [1, 0.22, 0.42], width: 0.42, length: 11 }, light: 0xff5a7a, sound: 'ray' }, debris: [BONE, BONE, RED, DARK, RED, WORN],
        engine: { turbine: 2.2, roar: 0.7, rate: 1.35 }, open: () => open,
        step(dt, s, f) {
            t += s;
            open = to(open, f.power > 0.85 ? 1 : f.speed > 0.9 ? 0.45 : 0, 0.08, dt);
            m.caseL.rotation.set(0.16 * open, -0.85 * open, 0.42 * open); m.caseR.rotation.set(0.16 * open, 0.85 * open, -0.42 * open);
            for (const [i, film] of films.entries()) { film.visible = open > 0.05; film.material.opacity = 0.3 * open; film.rotation.z = (i ? 1 : -1) * (0.12 + 0.34 * Math.sin(t * 55)) * open; }
            lift = to(lift, 0.16 * f.brake + 0.1 * f.turn - 0.1 * Math.min(1, f.speed), 0.08, dt);
            m.wingL.rotation.z = lift; m.wingR.rotation.z = -lift;
            const y = -0.02 + Math.sin(lift) * (TIP - 1.55); tips[1] = y; guns[0][1] = guns[1][1] = y;
            glow.color.setScalar(0.5 + 0.1 * Math.sin(t * 2.4) + 0.55 * Math.min(1.1, f.power));
            sway = to(sway, f.yaw, 0.1, dt);
            m.feelL.rotation.set(-0.35 * f.speed + 0.06 * Math.sin(t * 9), 0.4 * sway, 0); m.feelR.rotation.set(-0.35 * f.speed + 0.06 * Math.sin(t * 9 + 1), 0.4 * sway, 0);
        },
    };
}
