/**
 * How the enemy's ground units and ships look (core/skins.js):
 *
 *   tank       a low wedge-turreted battle tank in green-and-sand blotches: reactive bricks, side skirts, a red star
 *   turret     an anti-aircraft gun with a radar dish, yellow hazard stripes, in a ring of sandbags
 *   truck      a six-wheeler with a canvas tilt, fuel cans and a spare wheel
 *   destroyer  a warship in black-and-white dazzle stripes
 *   carrier    a flat-top with a marked deck, an island full of antennas and jets parked along the edge
 *
 * Drawn over the plain models they collide with, in their units (entities/models.js): +Z forward, +Y up.
 */
import { body, foil, skin } from '../../core/loft.js';
import { ARMOUR, CLOTH, CONCRETE, GLASS, LAMP, MATT, METAL, P, PAINT, PLAIN, Pm, RUBBER, around, at, ball, bar, boxAt, brick, camo, lazyLook, mark, pipe, side, slabX, slabY, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';

const SIDES = [-1, 1];
const GREEN = 0x6f7f45, GREEN_D = 0x4b5830, SANDY = 0xb3a06a, STEEL = 0x74777a, STEEL_D = 0x3b3e41, SOOT = 0x1a1a1a, RUST = 0x7a4a2c, RED = 0xc22a1e, YELLOW = 0xe3b22c, WHITE = 0xe9e7dd, LENS = 0x1c3a44;
const MUD = 0x7a6544;

/** A road wheel or tyre across X at x, y, z. */
const wheel = (x, y, z, r, w, hub = GREEN, tyre = 0x262622) => [P(at(tubeX(r, r, w, 16), x, y, z), tyre, RUBBER), P(at(tubeX(r * 0.62, r * 0.62, w * 1.06, 12), x, y, z), hub, ARMOUR), P(at(tubeX(r * 0.2, r * 0.2, w * 1.3, 6), x, y, z), STEEL_D, METAL)];
/** Track links laid along a closed path [[z, y]…]. */
function track(points, x, width, n) {
    const path = new THREE.CatmullRomCurve3(points.map(([z, y]) => new THREE.Vector3(0, y, z)), true, 'catmullrom', 0.3), out = [];
    for (let i = 0; i < n; i++) {
        const p = path.getPointAt(i / n), t = path.getTangentAt(i / n), a = Math.atan2(t.y, t.z);
        out.push(P(at(brick(width, 0.09, (path.getLength() / n) * 0.8, 0, 0, 0, 0.02).rotateX(-a), x, p.y, p.z), 0x34342f, METAL));
    }
    return out;
}

// --- Tank -------------------------------------------------------------------------------------------------------------------------
const HULLP = camo(ARMOUR, 'blotch');
export const tankHullLook = lazyLook(() => {
    const parts = [
        P(slabX([[-2.95, -0.12], [2.3, -0.2], [3.05, 0.22], [1.9, 0.74], [-2.85, 0.74], [-3.05, 0.4]], 3.4, 0.06), GREEN, HULLP),
        ...Array.from({ length: 6 }, (_, i) => P(at(brick(0.5, 0.12, 0.62, 0, 0, 0, 0.03).rotateX(0.43), -1.35 + i * 0.54, 0.61, 2.42), i % 2 ? SANDY : GREEN, ARMOUR)), // reactive bricks on the glacis
        ...Array.from({ length: 5 }, (_, i) => P(at(brick(0.6, 0.12, 0.34, 0, 0, 0, 0.03).rotateX(-0.95), -1.3 + i * 0.65, 0.02, 2.83), GREEN_D, ARMOUR)),
        P(boxAt(2.3, 0.06, 1.3, 0, 0.77, -2.05), GREEN_D, ARMOUR), ...[-0.6, 0.6].map(x => Pm(at(mark('grille', 1.0, 1.05).rotateX(-Math.PI / 2), x, 0.81, -2.05), STEEL)),
        P(at(tubeY(0.34, 0.34, 0.1, 16), 0.85, 0.79, 1.35), GREEN_D, ARMOUR), P(boxAt(0.4, 0.09, 0.14, 0.85, 0.83, 1.6), LENS, GLASS), // driver's hatch
        P(boxAt(3.1, 0.3, 0.1, 0, 0.32, -3.05), GREEN_D, ARMOUR), P(at(tubeX(0.2, 0.2, 2.6, 12), 0, 0.78, -2.95), RUST, CLOTH), ...[-0.9, 0.9].map(x => P(at(tubeX(0.215, 0.215, 0.07, 12), x, 0.78, -2.95), SOOT, RUBBER)), // unditching log
        P(bar([-1.2, 0.7, 2.0], [-0.2, 0.62, 2.35], 0.035), STEEL, METAL), P(bar([-1.5, 0.3, 2.95], [1.5, 0.3, 2.95], 0.05), STEEL_D, METAL),
    ];
    const LOOP = [[-2.75, 0.36], [-3.2, 0.12], [-2.75, -0.38], [-1, -0.42], [1, -0.42], [2.65, -0.38], [3.2, 0.14], [2.8, 0.4], [0, 0.36]];
    for (const s of SIDES) {
        parts.push(...track(LOOP, s * 2.2, 0.72, 46));
        for (const z of [-2.2, -1.32, -0.44, 0.44, 1.32, 2.2]) parts.push(...wheel(s * 2.24, -0.06, z, 0.37, 0.56, GREEN));
        parts.push(...wheel(s * 2.24, 0.1, 2.88, 0.27, 0.56, STEEL), ...wheel(s * 2.24, 0.1, -2.88, 0.29, 0.56, STEEL));
        parts.push(P(slabX([[-3.2, 0.42], [3.25, 0.42], [3.35, 0.28], [3.4, 0.33], [3.28, 0.52], [-3.2, 0.52]], 0.98, 0.02).translate(s * 2.17, 0, 0), GREEN, HULLP));
        for (let i = 0; i < 6; i++) parts.push(P(at(brick(0.09, 0.46, 0.98, 0, 0, 0, 0.03).rotateZ(s * 0.06), s * 2.66, 0.22 - (i % 2) * 0.02, 2.55 - i * 1.02), i % 3 === 1 ? SANDY : GREEN, HULLP)); // skirts
        parts.push(P(at(brick(0.5, 0.28, 1.5, 0, 0, 0, 0.05), s * 2.25, 0.66, -0.9), GREEN_D, HULLP), P(at(tubeZ(0.17, 0.17, 1.1, 12), s * 2.3, 0.68, 0.95), GREEN_D, ARMOUR), P(at(ball(0.1), s * 1.35, 0.72, 2.2), 0xfff0b8, LAMP), P(at(new THREE.TorusGeometry(0.13, 0.025, 5, 10), s * 1.35, 0.72, 2.2), STEEL_D, METAL));
        parts.push(P(at(tubeZ(0.13, 0.15, 0.5, 10), s * 1.25, 0.5, -3.1), RUST, METAL), P(at(tubeZ(0.1, 0.1, 0.02, 10), s * 1.25, 0.5, -3.36), SOOT, PLAIN), P(boxAt(0.16, 0.1, 0.05, s * 1.6, 0.55, -3.12), RED, LAMP));
    }
    return parts;
}, { tile: 2.2, dirt: [-0.5, 0.5, MUD] });
export const tankTurretLook = lazyLook(() => {
    const parts = [
        // A flat turret, its front cheeks drawn out into arrowheads
        P(slabY([[-1.25, -1.5], [1.25, -1.5], [1.62, -0.9], [1.68, 0.1], [1.15, 1.2], [-1.15, 1.2], [-1.68, 0.1], [-1.62, -0.9]], 0.56, 0.07).translate(0, -0.27, 0), GREEN, HULLP),
        P(slabY([[-1.0, -1.35], [1.0, -1.35], [1.2, 0.0], [0.75, 0.95], [-0.75, 0.95], [-1.2, 0.0]], 0.2, 0.06).translate(0, 0.06, 0), GREEN, HULLP),
        P(at(brick(0.8, 0.5, 0.6, 0, 0, 0, 0.1), 0, -0.27, 1.35), GREEN_D, ARMOUR), P(at(tubeY(1.4, 1.5, 0.12, 24), 0, -0.6, 0), STEEL_D, METAL),
        // Commander's cupola with vision blocks and a machine gun, loader's hatch, panoramic sight
        P(at(tubeY(0.38, 0.42, 0.26, 18), -0.58, 0.26, -0.3), GREEN_D, ARMOUR), ...around(7, () => boxAt(0.13, 0.1, 0.05, 0, 0, 0.38)).map(g => P(at(g, -0.58, 0.3, -0.3), LENS, GLASS)), P(at(tubeY(0.3, 0.3, 0.06, 16), -0.58, 0.42, -0.3), GREEN, ARMOUR),
        P(at(tubeZ(0.03, 0.04, 1.1, 8), -0.58, 0.62, 0.35), SOOT, METAL), P(at(brick(0.13, 0.16, 0.5, 0, 0, 0, 0.03), -0.58, 0.6, -0.2), STEEL_D, METAL), P(boxAt(0.18, 0.14, 0.2, -0.76, 0.58, -0.1), GREEN_D, ARMOUR), P(bar([-0.58, 0.4, -0.05], [-0.58, 0.58, -0.05], 0.03), STEEL_D, METAL),
        P(at(tubeY(0.32, 0.34, 0.08, 16), 0.5, 0.2, -0.45), GREEN_D, ARMOUR), P(at(brick(0.3, 0.32, 0.34, 0, 0, 0, 0.05), 0.72, 0.3, 0.35), GREEN_D, ARMOUR), P(boxAt(0.2, 0.15, 0.03, 0.72, 0.34, 0.53), 0xb8492a, GLASS),
        // Bustle rack with rolled kit
        ...[-0.5, -0.22, 0.05].map(y => P(bar([-1.15, y, -2.0], [1.15, y, -2.0], 0.025), STEEL_D, METAL)), ...[-1.1, -0.4, 0.4, 1.1].map(x => P(bar([x, -0.52, -2.0], [x, 0.07, -2.0], 0.025), STEEL_D, METAL)), P(boxAt(2.3, 0.04, 0.55, 0, -0.5, -1.75), STEEL_D, METAL),
        P(at(tubeX(0.2, 0.2, 1.0, 10), -0.5, -0.27, -1.75), SANDY, CLOTH), P(at(tubeX(0.17, 0.17, 0.9, 10), 0.6, -0.3, -1.75), 0x5b6473, CLOTH), P(at(brick(0.5, 0.36, 0.34, 0, 0, 0, 0.04), 0.1, -0.02, -1.78), GREEN_D, CLOTH),
        P(bar([0.95, 0.1, -1.2], [1.05, 1.9, -1.45], 0.02, 0.008, 5), SOOT), P(bar([-1.05, 0.1, -1.2], [-1.15, 1.6, -1.45], 0.02, 0.008, 5), SOOT), P(boxAt(0.02, 0.24, 0.4, -1.15, 1.42, -1.62), RED, CLOTH), // antennas, a pennant
    ];
    for (const s of SIDES) {
        parts.push(P(side(s, slabY([[0.42, 1.15], [1.18, 1.1], [1.72, 0.05], [1.76, 0.35], [0.95, 1.95], [0.5, 1.75]], 0.5, 0.09).translate(0, -0.27, 0)), GREEN, HULLP)); // arrowhead cheeks
        for (let i = 0; i < 4; i++) parts.push(P(at(tubeZ(0.065, 0.065, 0.3, 8).rotateX(-0.5).rotateY(s * 0.9), s * (1.62 - i * 0.02), -0.12, -0.35 - i * 0.18), STEEL_D, ARMOUR)); // smoke dischargers
        for (let i = 0; i < 3; i++) parts.push(P(at(brick(0.36, 0.1, 0.36, 0, 0, 0, 0.03).rotateY(s * 0.5), s * (0.62 + i * 0.3), 0.08 - i * 0.02, 0.98 - i * 0.44), i === 1 ? SANDY : GREEN, ARMOUR));
        parts.push(Pm(at(mark('star', 0.5, 0.5).rotateY(s * Math.PI / 2), s * 1.672, -0.27, -0.32), RED), Pm(at(mark('fortyseven', 0.5, 0.5).rotateY(s * (Math.PI / 2 + 0.52)), s * 1.5, -0.25, -1.2), GREEN));
    }
    return parts;
}, { tile: 2.2 });
export const tankBarrelLook = lazyLook(() => [
    P(at(tubeZ(0.13, 0.17, 3.7, 16), 0, -0.27, 3.3), GREEN_D, ARMOUR), P(at(tubeZ(0.22, 0.24, 0.62, 16), 0, -0.27, 3.1), GREEN_D, ARMOUR), ...[1.9, 2.6, 4.1, 4.7].map(z => P(at(tubeZ(0.175, 0.18, 0.07, 16), 0, -0.27, z), STEEL_D, METAL)),
    P(at(tubeZ(0.19, 0.17, 0.5, 14), 0, -0.27, 5.2), STEEL_D, METAL), ...[-0.12, 0.1].map(z => P(boxAt(0.42, 0.16, 0.12, 0, -0.27, 5.22 + z), SOOT, METAL)), P(at(tubeZ(0.1, 0.1, 0.02, 12), 0, -0.27, 5.46), 0x050505, PLAIN),
    P(at(tubeZ(0.19, 0.19, 0.12, 14), 0, -0.27, 4.4), WHITE), P(at(tubeZ(0.19, 0.19, 0.12, 14), 0, -0.27, 4.2), WHITE), // kill rings
], { tile: 2.2 });

// --- Anti-aircraft gun ----------------------------------------------------------------------------------------------------------------
export const aaBaseLook = lazyLook(() => {
    const bag = (r, y, a, i) => P(at(ball(0.36, 1.35, 0.62, 0.85, 10, 6), 0, y, r).rotateY(a), [0xb9a878, 0xa99668, 0xc2b288][i % 3], CLOTH);
    return [
        P(at(tubeY(2.2, 2.35, 0.3, 24), 0, -0.6, 0), 0x9a978a, CONCRETE), P(at(tubeY(1.25, 1.3, 0.08, 24), 0, -0.42, 0), STEEL_D, METAL),
        ...[[1.88, -0.27, 13, 0], [1.86, 0.08, 13, 0.24], [1.82, 0.42, 11, 0]].flatMap(([r, y, n, off]) => Array.from({ length: n - 1 }, (_, i) => bag(r, y, off + (i / n) * Math.PI * 2 + 0.3, i))), // a gap for the way in
        P(turned([[0.75, -0.45], [0.5, -0.3], [0.36, 0.1], [0.42, 0.85], [0.6, 0.95]], 16), YELLOW, ARMOUR), ...around(3, () => slabX([[0.35, -0.42], [1.15, -0.42], [1.15, -0.32], [0.45, 0.25]], 0.14, 0.03)).map(g => P(g, STEEL_D, ARMOUR)),
        ...[0.5, 0.95, 1.25].map((a, i) => P(at(brick(0.62, 0.36, 0.4, 0, 0, 0, 0.03).rotateY(a), Math.sin(a + 2.4) * 1.15, -0.24, Math.cos(a + 2.4) * 1.15), i === 1 ? RUST : GREEN_D, ARMOUR)), // ammunition boxes
        P(at(tubeY(0.24, 0.24, 0.62, 12), -1.15, -0.12, 0.5), 0xb3452a, METAL),
    ];
}, { tile: 2, dirt: [-0.7, 0.1, MUD] });
export const aaMountLook = lazyLook(() => [
    P(tubeY(0.86, 0.98, 0.36, 20), GREEN, camo(ARMOUR, 'blotch')), P(at(tubeY(0.8, 0.8, 0.06, 20), 0, 0.21, 0), STEEL_D, METAL),
    ...SIDES.flatMap(s => [
        P(slabX([[-0.75, 0.15], [0.55, 0.15], [0.4, 0.6], [0.12, 0.75], [-0.45, 0.72]], 0.16, 0.03).translate(s * 0.62, 0, 0), YELLOW, ARMOUR),                       // trunnion cheeks
        P(at(brick(0.72, 1.0, 0.08, 0, 0, 0, 0.03).rotateX(-0.3).rotateY(s * 0.28), s * 0.92, 0.45, 0.72), GREEN, camo(ARMOUR, 'blotch')),                                  // split shield
        Pm(at(mark('hazard', 0.6, 0.22).rotateX(-0.3).rotateY(s * 0.28), s * 0.95, 0.17, 0.86), YELLOW),
        P(at(brick(0.3, 0.5, 0.6, 0, 0, 0, 0.05), s * 1.0, 0.42, -0.15), GREEN_D, ARMOUR), P(at(tubeX(0.09, 0.09, 0.3, 10), s * 0.8, 0.36, 0), STEEL_D, METAL),                 // drums
    ]),
    // Gunner's seat and the radar: a dish on an arm at the back
    P(at(brick(0.42, 0.1, 0.42, 0, 0, 0, 0.03), 0, 0.3, -0.68), 0x5a3a24, CLOTH), P(at(brick(0.42, 0.5, 0.1, 0, 0, 0, 0.03), 0, 0.58, -0.9), 0x5a3a24, CLOTH),
    P(bar([0, 0.2, -0.95], [0, 1.25, -1.1], 0.07), STEEL_D, METAL), P(at(turned([[0.02, 0], [0.25, 0.03], [0.48, 0.12], [0.66, 0.27], [0.62, 0.27], [0.45, 0.14], [0.22, 0.06], [0.02, 0.04]], 20).rotateX(Math.PI / 2 - 0.35), 0, 1.38, -1.08), WHITE), P(bar([0, 1.4, -1.0], [0, 1.6, -0.55], 0.02), STEEL_D, METAL), P(at(ball(0.07), 0, 1.6, -0.55), RED, LAMP),
], { tile: 2 });
export const aaBarrelLook = lazyLook(() => [-0.28, 0.28].flatMap(x => [
    P(at(brick(0.34, 0.38, 1.0, 0, 0, 0, 0.05), x, 0.35, 0.1), GREEN_D, ARMOUR), P(at(tubeZ(0.085, 0.1, 3.0, 12), x, 0.35, 1.75), STEEL_D, METAL), P(at(tubeZ(0.14, 0.14, 1.0, 12), x, 0.35, 1.0), STEEL, METAL),
    ...[0.65, 0.82, 0.99, 1.16, 1.33].map(z => P(at(tubeZ(0.155, 0.155, 0.05, 12), x, 0.35, z), SOOT, METAL)), P(at(tubeZ(0.17, 0.1, 0.42, 12), x, 0.35, 3.36), SOOT, METAL), P(at(tubeZ(0.12, 0.12, 0.14, 12), x, 0.35, 2.9), RED),
    P(at(brick(0.2, 0.42, 0.34, 0, 0, 0, 0.04), x, 0.7, 0.05), RUST, ARMOUR), P(pipe([[x, 0.86, 0.05], [x * 1.9, 0.95, -0.05], [x * 2.6, 0.6, -0.15]], 0.06, 6, 6), 0xb08a3a, METAL), // ammunition feed
]).concat([P(at(tubeX(0.08, 0.08, 1.1, 10), 0, 0.35, 0.05), STEEL_D, METAL), P(at(new THREE.TorusGeometry(0.2, 0.018, 5, 18), 0, 0.72, 0.6), SOOT, METAL), P(boxAt(0.02, 0.4, 0.02, 0, 0.72, 0.6), SOOT), P(boxAt(0.4, 0.02, 0.02, 0, 0.72, 0.6), SOOT)]), { tile: 2 });

// --- Truck ------------------------------------------------------------------------------------------------------------------------------
const DRAB = 0x8a7b4c, DRAB_D = 0x5d5434, TILT = 0x7f8a5c;
export const truckLook = lazyLook(() => {
    const parts = [
        ...SIDES.map(s => P(boxAt(0.14, 0.2, 6.3, s * 0.42, 0.06, 0), SOOT, ARMOUR)), ...[2.5, -1.3, -2.5].map(z => P(at(tubeX(0.09, 0.09, 1.8, 8), 0, 0, z), STEEL_D, METAL)), P(at(ball(0.2), 0, 0, -1.3), STEEL_D, METAL), P(at(ball(0.2), 0, 0, -2.5), STEEL_D, METAL),
        // Snub bonnet with a barred grille, winch and headlamps
        P(body([{ z: 3.36, w: 0.62, top: 0.78, bottom: 0.22, n: 7 }, { z: 3.0, w: 0.66, top: 0.95, bottom: 0.22, n: 7 }, { z: 1.9, w: 0.74, top: 1.02, bottom: 0.22, n: 7 }], { seg: 20, rings: 6 }), DRAB), Pm(at(mark('grille', 0.95, 0.5), 0, 0.5, 3.375), DRAB_D),
        P(boxAt(1.95, 0.2, 0.2, 0, 0.26, 3.5), STEEL_D, ARMOUR), P(at(tubeX(0.12, 0.12, 0.7, 12), 0, 0.42, 3.52), RUST, METAL), ...[-0.6, 0.6].map(x => P(bar([x, 0.3, 3.55], [x, 0.85, 3.5], 0.035), STEEL_D, METAL)), P(bar([-0.6, 0.85, 3.5], [0.6, 0.85, 3.5], 0.035), STEEL_D, METAL),
        ...SIDES.flatMap(s => [P(at(tubeZ(0.14, 0.12, 0.12, 14), s * 0.78, 0.62, 3.36), STEEL_D, METAL), P(at(tubeZ(0.115, 0.115, 0.03, 14), s * 0.78, 0.62, 3.43), 0xfff2c4, LAMP), P(slabX([[1.75, 0.1], [2.0, 0.5], [2.45, 0.62], [2.95, 0.5], [3.25, 0.1], [3.18, 0.1], [2.9, 0.42], [2.45, 0.53], [2.05, 0.42], [1.85, 0.1]], 0.5, 0.02).translate(s * 0.95, 0.05, 0), DRAB)]),
        // Cab: glazed all round, doors, roof hatch
        P(slabX([[0.4, 0.3], [2.0, 0.3], [2.0, 0.98], [1.78, 1.62], [0.4, 1.62]], 1.8, 0.05), DRAB), P(at(boxAt(1.5, 0.5, 0.03, 0, 0, 0).rotateX(-0.33), 0, 1.3, 1.92), LENS, GLASS), P(at(boxAt(0.05, 0.52, 0.04, 0, 0, 0).rotateX(-0.33), 0, 1.3, 1.93), DRAB),
        ...SIDES.flatMap(s => [P(slabX([[0.75, 1.02], [1.85, 1.02], [1.66, 1.5], [0.75, 1.5]], 0.03).translate(s * 0.905, 0, 0), LENS, GLASS), P(boxAt(0.03, 0.05, 0.2, s * 0.92, 0.85, 0.7), STEEL_D, METAL), P(bar([s * 0.9, 1.2, 1.95], [s * 1.2, 1.3, 2.05], 0.02), STEEL_D), P(boxAt(0.05, 0.3, 0.18, s * 1.2, 1.32, 2.05), STEEL_D), Pm(at(mark('star', 0.42, 0.42).rotateY(s * Math.PI / 2), s * 0.915, 0.66, 1.3), RED)]),
        P(boxAt(1.7, 0.06, 1.3, 0, 1.65, 1.05), DRAB_D, CLOTH), P(at(tubeY(0.3, 0.32, 0.12, 14), 0, 1.7, 1.0), DRAB_D),
        P(at(tubeY(0.07, 0.07, 1.6, 8), -0.98, 1.1, 0.3), RUST, METAL), P(at(tubeX(0.42, 0.42, 0.26, 16), 1.02, 0.95, 0.2).translate(0, 0, 0), 0x262622, RUBBER), // exhaust stack, spare wheel
        // Bed with slats and crates showing at the back
        P(boxAt(1.86, 0.12, 3.7, 0, 0.36, -1.4), DRAB_D, ARMOUR), ...SIDES.flatMap(s => [0.55, 0.75].map(y => P(boxAt(0.05, 0.15, 3.7, s * 0.92, y, -1.4), DRAB)).concat([-3.1, -2.2, -1.3, -0.4, 0.3].map(z => P(boxAt(0.07, 0.5, 0.07, s * 0.95, 0.62, z), DRAB_D)))),
        P(brick(0.7, 0.5, 0.6, -0.35, 0.68, -2.85, 0.03), 0xa07d46, CLOTH), P(brick(0.6, 0.4, 0.5, 0.45, 0.63, -2.8, 0.03), 0x8a6a3a, CLOTH), P(boxAt(0.2, 0.12, 0.05, -0.8, 0.3, -3.28), RED, LAMP), P(boxAt(0.2, 0.12, 0.05, 0.8, 0.3, -3.28), RED, LAMP),
    ];
    // Tilt: canvas sagging between its hoops
    const hoops = 4, rings = [];
    for (let i = 0; i <= hoops * 4; i++) { const sag = 1 - 0.05 * Math.sin((i / 4) * Math.PI) ** 2, z = 0.42 - (i / (hoops * 4)) * 3.6; rings.push(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI; return [0.95 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6 * sag, 0.78 + 1.0 * Math.sin(a) ** 0.75 * sag, z]; })); }
    parts.push(P(skinOf(rings), TILT, camo(CLOTH, 'blotch')), P(skinOf([rings[0], rings[0].map(() => [0, 1.0, 0.42])], true), TILT, CLOTH), P(skinOf([rings[16].map(([x, y, z]) => [x * 0.97, 0.78 + (y - 0.78) * 0.96, z + 0.25]), rings[16].map(() => [0, 1.0, -2.95])]), 0x2b2c20, MATT));
    for (const s of SIDES) {
        for (const z of [2.5, -1.3, -2.5]) parts.push(...wheel(s * 1.02, 0, z, 0.47, 0.32, DRAB));
        parts.push(P(at(brick(0.36, 0.36, 0.8, 0, 0, 0, 0.06), s * 0.98, 0.12, -0.35), DRAB_D, ARMOUR), P(brick(0.16, 0.4, 0.3, s * 0.98, 0.2, 0.3, 0.03), RED), P(brick(0.16, 0.4, 0.3, s * 0.98, 0.2, 0.68, 0.03), GREEN_D));
    }
    return parts;
}, { tile: 2, dirt: [-0.45, 0.6, MUD] });
const skinOf = (rings, flip = false) => skin(rings, { closed: false, flip });

// --- Ships ---------------------------------------------------------------------------------------------------------------------------------
const HAZE = 0x93a2ae, HAZE_D = 0x5f6c78, DECK = 0x4a4f54, BOOT = 0x8c2f24;
/** A ship's hull from stations [z, half beam at deck, half beam at the waterline] and its deck line. */
function shipHull(stations, top, bottom, water) {
    return stations.map(([z, deck, line]) => { const y = top(z); return [[deck, y, z], [deck * 0.98, y - 0.05, z], [(deck + line) / 2, (y + water) / 2, z], [line, water, z], [line * 0.92, bottom, z], [0, bottom, z], [-line * 0.92, bottom, z], [-line, water, z], [-(deck + line) / 2, (y + water) / 2, z], [-deck * 0.98, y - 0.05, z], [-deck, y, z]]; });
}
export const destroyerHullLook = lazyLook(() => {
    const st = [[10.6, 0.04, 0.0], [9.6, 0.42, 0.12], [8.2, 0.86, 0.42], [6, 1.25, 0.85], [3, 1.5, 1.28], [0, 1.56, 1.45], [-5, 1.54, 1.42], [-9, 1.42, 1.2], [-10.1, 1.34, 1.08]], top = z => 0.92 + Math.max(0, (z - 3) / 7.6) ** 2 * 0.55;
    const rings = shipHull(st, top, -1.05, -0.62), deck = st.map(([z, w]) => [[-w * 0.97, top(z) + 0.0, z], [w * 0.97, top(z) + 0.0, z]]);
    const dazzle = camo(PAINT, 'dazzle');
    const parts = [
        P(skin(rings, { closed: false, flip: true }), ([, y]) => (y < -0.66 ? BOOT : y < -0.5 ? SOOT : HAZE), dazzle), P(skin([rings[8].slice(), rings[8].map(() => [0, 0.92, -10.1])], { closed: false, flip: true }), HAZE, dazzle),
        P(skin(deck, { closed: false, flip: true }), DECK, MATT),
        // Bridge block, stepped, with raked windows and wings
        P(slabX([[-0.9, 0.9], [3.5, 0.9], [3.2, 1.9], [-0.9, 1.9]], 2.5, 0.05), HAZE, dazzle), P(slabX([[-0.7, 1.9], [3.0, 1.9], [2.65, 2.75], [-0.7, 2.75]], 2.1, 0.05), HAZE, PAINT), P(slabX([[1.5, 2.3], [2.92, 2.3], [2.78, 2.6], [1.5, 2.6]], 2.14, 0.02), LENS, GLASS),
        P(slabX([[0.2, 2.75], [2.3, 2.75], [2.0, 3.35], [0.2, 3.35]], 1.5, 0.05), HAZE), P(slabX([[0.9, 2.95], [2.24, 2.95], [2.14, 3.18], [0.9, 3.18]], 1.54, 0.02), LENS, GLASS), P(boxAt(2.9, 0.08, 0.7, 0, 2.3, 1.7), HAZE_D),
        // Lattice mast with yards, radar bars, a white dome
        ...SIDES.flatMap(s => [P(bar([s * 0.35, 3.3, 0.7], [s * 0.08, 6.6, 0.8], 0.06, 0.04), HAZE_D, METAL), P(bar([s * 0.3, 4.0, 0.72], [-s * 0.2, 5.1, 0.76], 0.03), HAZE_D, METAL)]), P(bar([0, 3.3, 0.2], [0, 6.6, 0.8], 0.06, 0.04), HAZE_D, METAL), P(bar([0, 6.5, 0.8], [0, 7.3, 0.8], 0.03, 0.015), SOOT),
        P(boxAt(1.9, 0.05, 0.05, 0, 5.7, 0.8), HAZE_D), P(boxAt(1.2, 0.05, 0.05, 0, 6.3, 0.8), HAZE_D), P(at(slabZbar(1.7, 0.42), 0, 6.75, 0.95), WHITE), P(at(ball(0.42), 0, 3.75, 1.5), WHITE), P(at(ball(0.28), 0.6, 3.1, -0.3), WHITE), P(at(ball(0.28), -0.6, 3.1, -0.3), WHITE),
        // Two raked funnels with black caps
        ...[[-2.0, 1.0], [-3.9, 0.85]].flatMap(([z, k]) => [P(slabX([[z - 0.6, 0.9], [z + 0.6, 0.9], [z + 0.25, 0.9 + 2.0 * k], [z - 0.75, 0.9 + 2.0 * k]], 1.15 * k, 0.16), HAZE, dazzle), P(slabX([[z - 0.76, 0.9 + 1.9 * k], [z + 0.26, 0.9 + 1.9 * k], [z + 0.2, 0.9 + 2.25 * k], [z - 0.8, 0.9 + 2.25 * k]], 1.12 * k, 0.12), SOOT, MATT), P(boxAt(1.18 * k, 0.16, 1.02, 0, 0.9 + 1.5 * k, z - 0.2), RED)]),
        // Aft: missile cells, hangar, helipad with an H, a rear gun
        P(boxAt(1.5, 0.16, 1.1, 0, 1.0, -5.05), HAZE_D), ...[-0.5, 0, 0.5].flatMap(x => [-5.3, -4.8].map(z => P(boxAt(0.4, 0.04, 0.4, x, 1.1, z), STEEL_D, METAL))),
        P(boxAt(2.5, 0.05, 3.3, 0, 0.99, -7.7), 0x3c4146, MATT), Pm(at(mark('helipad', 2.2, 2.2).rotateX(-Math.PI / 2), 0, 1.03, -7.7), 0x3c4146),
        P(at(tubeY(0.05, 0.05, 1.3, 6), 0, 1.5, -9.95), WHITE), P(boxAt(0.02, 0.4, 0.7, 0, 1.95, -10.3), RED, CLOTH), P(bar([0, 1.4, 10.2], [0, 2.1, 10.35], 0.03), WHITE),
        P(at(tubeY(0.5, 0.55, 0.3, 14), 0, 1.15, 5), HAZE_D), // barbette under the gun
    ];
    for (const s of SIDES) {
        parts.push(P(body([{ z: -0.6, w: 0.05, top: 1.5, bottom: 1.38 }, { z: -1, w: 0.2, top: 1.6, bottom: 1.2 }, { z: -2.9, w: 0.2, top: 1.6, bottom: 1.2 }, { z: -3.3, w: 0.05, top: 1.5, bottom: 1.38 }], { x: s * 1.18, seg: 10, rings: 6 }), 0xf08a2c), // orange lifeboats
            P(at(tubeZ(0.17, 0.17, 1.6, 10).rotateY(s * 0.5), s * 0.9, 1.35, -5.9), HAZE_D), P(at(tubeY(0.16, 0.2, 0.3, 10), s * 0.95, 2.95, -0.2), HAZE_D), P(at(tubeZ(0.03, 0.03, 0.8, 6).rotateX(-0.5), s * 0.95, 3.25, 0.15), SOOT, METAL),
            Pm(at(mark('ninetynine', 0.95, 0.95).rotateY(s * Math.PI / 2).rotateZ(-s * 0.26).rotateY(-s * 0.16), s * 1.0, 0.55, 6.9), HAZE),
            P(pipe([[s * 0.75, top(8.6) + 0.35, 8.6], [s * 1.2, 1.35, 6], [s * 1.5, 1.22, 3.2]], 0.014, 4, 8, false), WHITE), P(pipe([[s * 1.5, 1.22, -4.5], [s * 1.4, 1.22, -9.8]], 0.014, 4, 4, false), WHITE),
            P(bar([s * 0.5, top(9) - 0.2, 9.35], [s * 0.62, top(9) - 0.55, 9.3], 0.05), SOOT));
    }
    return parts;
}, { tile: 2.4 });
const slabZbar = (w, h) => new THREE.BoxGeometry(w, h, 0.08, 6, 2);
export const destroyerTurretLook = lazyLook(() => [
    P(slabX([[-0.85, -0.45], [0.7, -0.45], [0.95, -0.1], [0.4, 0.42], [-0.7, 0.42], [-0.9, 0.1]], 1.35, 0.1), HAZE, camo(PAINT, 'dazzle')), P(at(tubeY(0.62, 0.66, 0.1, 16), 0, -0.5, 0), STEEL_D, METAL), P(boxAt(0.3, 0.12, 0.2, 0.4, 0.42, 0.1), HAZE_D), P(at(brick(0.45, 0.36, 0.25, 0, 0, 0, 0.05), 0, 0, 0.78), HAZE_D),
], { tile: 2.4 });
export const destroyerBarrelLook = lazyLook(() => [P(at(tubeZ(0.085, 0.13, 3.1, 12), 0, 0, 2.3), HAZE_D, METAL), P(at(tubeZ(0.16, 0.17, 0.7, 12), 0, 0, 1.1), HAZE), P(at(tubeZ(0.12, 0.1, 0.24, 12), 0, 0, 3.8), SOOT, METAL)], { tile: 2.4 });

export const carrierLook = lazyLook(() => {
    const st = [[18.2, 0.1, 0.02], [16.6, 2.4, 0.7], [14, 3.6, 1.8], [10, 4.5, 3.2], [4, 4.9, 3.8], [-8, 4.9, 3.9], [-15, 4.6, 3.5], [-17.6, 4.2, 3.1]];
    const rings = shipHull(st, () => 1.55, -1.6, -1.0), TOP = 2.0;
    const flat = (name, w, h, x, z, color, turn = 0, up = 0.06) => Pm(at(mark(name, w, h).rotateX(-Math.PI / 2).rotateY(turn), x, TOP + up, z), color);
    const line = (w, d, x, z, color, turn = 0) => P(at(new THREE.BoxGeometry(w, 0.03, d).rotateY(turn), x, TOP + 0.05, z), color, PLAIN);
    const parts = [
        P(skin(rings, { closed: false, flip: true }), ([, y]) => (y < -1.05 ? BOOT : y < -0.85 ? SOOT : HAZE_D)), P(skin([rings[7], rings[7].map(() => [0, 1.55, -17.6])], { closed: false, flip: true }), HAZE_D),
        // Flight deck with the angled landing strip jutting out to the left of the picture, and its catwalks
        P(slabY([[-2.6, 17.4], [2.6, 17.4], [4.2, 13], [6, 9], [6, -16.5], [-4.6, -16.5], [-6.6, -13], [-6.9, 2], [-4.6, 6.5], [-4.2, 13]], 0.5, 0.08).translate(0, 1.76, 0), DECK, [0.03, 0.9, 0, 1, 0.5, 0]),
        P(slabY([[4.8, 8.4], [6.35, 8.4], [6.35, -16], [4.8, -16]], 0.14).translate(0, 1.5, 0), HAZE_D), P(slabY([[-7.2, 1.6], [-5, 1.6], [-5, -12.6], [-6.9, -12.6]], 0.14).translate(0, 1.5, 0), HAZE_D),
        line(0.2, 24, -2.7, -4.4, WHITE, -0.15), line(0.14, 21, -5.0, -4.8, WHITE, -0.15), line(0.14, 21, -0.4, -4.6, WHITE, -0.15), ...[-13.2, -12, -10.8, -9.6].map(z => line(4.8, 0.06, -1.7, z, SOOT, -0.15)), // arrestor wires
        ...[[1.6, 11.2], [-1.6, 11.2]].map(([x, z]) => line(0.12, 9.5, x, z, YELLOW)), ...[-1.6, 1.6].map(x => P(at(boxAt(1.5, 0.05, 1.3, 0, 0, 0).rotateX(-0.6), x, TOP + 0.45, 5.7), HAZE_D)), // catapults and blast screens
        ...[-13, -7.4, 3.6].map(z => P(boxAt(2.4, 0.05, 2.9, 4.75, TOP + 0.03, z), 0x5d646a, MATT)), ...[-13, -7.4, 3.6].map(z => line(2.4, 0.08, 4.75, z + 1.45, YELLOW)),
        flat('ninetynine', 3, 3, -0.2, 14.6, DECK, Math.PI), flat('hazard', 2.4, 0.5, 3.6, 0.9, YELLOW), flat('helipad', 2.6, 2.6, 3.0, 9.2, DECK, Math.PI),
        // Island
        P(slabX([[-5, 2], [1.2, 2], [0.9, 3.6], [-4.8, 3.6]], 1.8, 0.08).translate(5, 0, 0), HAZE), P(slabX([[-3.4, 3.6], [0.8, 3.6], [0.5, 5.0], [-3.2, 5.0]], 1.7, 0.08).translate(5, 0, 0), HAZE), P(slabX([[-1.6, 5.0], [0.5, 5.0], [0.2, 5.9], [-1.5, 5.9]], 1.8, 0.08).translate(5, 0, 0), HAZE),
        P(slabX([[-1.3, 5.2], [0.46, 5.2], [0.32, 5.65], [-1.3, 5.65]], 1.86, 0.02).translate(5, 0, 0), LENS, GLASS), P(slabX([[-2.4, 4.15], [0.74, 4.15], [0.63, 4.55], [-2.4, 4.55]], 1.76, 0.02).translate(5, 0, 0), LENS, GLASS), P(boxAt(2.3, 0.08, 2.4, 5, 5.02, -0.5), HAZE_D),
        P(slabX([[-4.6, 3.6], [-3.4, 3.6], [-3.6, 5.6], [-4.7, 5.6]], 1.3, 0.12).translate(5, 0, 0), HAZE_D), P(slabX([[-4.68, 5.5], [-3.6, 5.5], [-3.65, 5.9], [-4.72, 5.9]], 1.26, 0.1).translate(5, 0, 0), SOOT, MATT),
        P(bar([5, 5.9, -1], [5, 8.6, -1], 0.12, 0.05), HAZE_D, METAL), P(boxAt(1.7, 0.06, 0.06, 5, 7.4, -1), HAZE_D), P(boxAt(1.1, 0.06, 0.06, 5, 8.0, -1), HAZE_D), P(at(slabZbar(1.6, 0.5), 5, 6.7, -0.75), WHITE), P(at(ball(0.42), 5, 6.3, -2.1), WHITE), P(at(ball(0.3), 5.5, 6.15, 0), WHITE), P(at(ball(0.3), 4.5, 6.15, 0), WHITE), P(at(ball(0.08), 5, 8.65, -1), 0xff3020, LAMP),
        Pm(at(mark('ninetynine', 1.3, 1.3).rotateY(-Math.PI / 2), 4.08, 2.85, -1.2), HAZE), Pm(at(mark('ninetynine', 1.3, 1.3).rotateY(Math.PI / 2), 5.92, 2.85, -1.2), HAZE), Pm(at(mark('windows', 2, 0.5).rotateY(-Math.PI / 2), 4.08, 3.2, -3.4), HAZE),
        P(at(boxAt(0.5, 0.4, 0.4, 0, 0, 0), -6.4, 2.2, -4), SOOT), P(boxAt(0.3, 0.16, 0.05, -6.4, 2.3, -4.25), 0x40ff60, LAMP), // landing lights
    ];
    // Jets parked along the starboard edge and by the bow: tiny swept-wing fighters, wings folded on some
    const jet = (x, z, turn, color) => [
        [body([{ z: 1.35, w: 0.01, top: 0.02, bottom: 0 }, { z: 0.8, w: 0.12, top: 0.14, bottom: -0.1 }, { z: 0.1, w: 0.17, top: 0.2, bottom: -0.12 }, { z: -1.1, w: 0.15, top: 0.12, bottom: -0.1 }], { seg: 8, rings: 7 }), color], [at(ball(0.11, 0.8, 1, 2, 8, 6), 0, 0.17, 0.5), LENS],
        ...SIDES.flatMap(s => [...foil([{ at: 0.1, lead: 0.3, trail: -0.7, thick: 0.05 }, { at: 1.1, lead: -0.4, trail: -0.75, thick: 0.03 }]).map(g => [side(s, g), color]), ...foil([{ at: 0.1, lead: -0.7, trail: -1.15, thick: 0.03 }, { at: 0.55, lead: -0.95, trail: -1.2, thick: 0.02 }]).map(g => [side(s, g), color]), ...foil([{ at: 0, lead: -0.55, trail: -1.05, thick: 0.04 }, { at: 0.5, lead: -0.85, trail: -1.15, thick: 0.02 }]).map(g => [at(g.rotateZ(Math.PI / 2 - s * 0.2), s * 0.14, 0.08, 0), RED])]),
    ].map(([g, c]) => P(at(g.rotateY(turn), x, TOP + 0.36, z), c));
    for (const [x, z, turn, c] of [[4.9, 6.6, -1.9, HAZE], [4.9, -9.8, -1.9, HAZE], [4.9, -11.4, -1.9, 0xb9c4cc], [4.9, -15, -1.9, HAZE], [1.6, 9.0, 0, 0xb9c4cc], [-1.6, 12, 0, HAZE], [2.6, 3.2, -0.6, HAZE]]) parts.push(...jet(x, z, turn, c));
    parts.push(P(brick(0.7, 0.36, 1.1, 2.9, TOP + 0.26, -3.4, 0.06), YELLOW), P(brick(0.7, 0.36, 1.1, 3.0, TOP + 0.26, -5, 0.06), YELLOW), P(brick(0.8, 0.5, 1.4, 3.4, TOP + 0.3, 1.9, 0.06), RED)); // tractors, the fire engine
    for (const s of SIDES) for (const z of [11, -14.6]) parts.push(P(at(tubeY(0.4, 0.5, 0.3, 12), s * 4.9, 1.75, z), HAZE_D), P(at(ball(0.3, 1, 1.4, 1), s * 5.1, 2.1, z), WHITE), P(at(tubeZ(0.05, 0.05, 0.8, 8), s * 5.1, 2.05, z + 0.5), SOOT, METAL)); // close-in guns
    return parts;
}, { tile: 3.2 });
