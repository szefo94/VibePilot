/**
 * How the enemy's aircraft look (core/skins.js). Each type is its own machine with its own paint, so a pilot can tell
 * them apart by shape before reading a label:
 *
 *   interceptor  a big twin-engine, twin-fin fighter in blue splinter camouflage with a red nose (elites are tinted gold)
 *   gunship      a hunchbacked attack helicopter: two bubble canopies, stub wings full of rockets, a shark's mouth
 *   tanker       a white four-jet airliner with orange bands and a refuelling boom
 *   spectre      a black four-prop gunship, guns out of its left side, a skull on the nose
 *   balloon      a striped balloon with a grin
 *   warbird      a stubby propeller fighter in one bright colour, in four pieces that are shot off one by one
 *   ace          a canard delta, black-and-white under the colour of its pilot
 *
 * Units are those of the plain models they are drawn over (entities/models.js): +Z forward, +Y up.
 */
import { body, cap, curve, foil, ringZ, skin } from '../../core/loft.js';
import { CHROME, CLOTH, GLASS, GLOW, LAMP, MATT, METAL, P, PAINT, PLAIN, Pm, RUBBER, around, at, ball, bar, boxAt, brick, camo, lazyLook, mark, markOn, side, slabX, tubeX, tubeY, tubeZ, turned } from '../../core/skins.js';

const STEEL = 0x7b7f86, STEEL_D = 0x3f4349, SOOT = 0x17181b, RED = 0xc4231c, WHITE = 0xe9e8e2, YELLOW = 0xe0b02c, SMOKED = 0x15202a;
const SIDES = [-1, 1];
/** Half width of the body made of `stations` (core/loft.js) as a function of height and station: decals and windows follow it. */
function outline(stations) {
    const [w, top, bottom, n] = ['w', 'top', 'bottom', 'n'].map(key => curve([...stations].reverse().map(s => [s.z, s[key] ?? 2])));
    return (y, z) => { const h = (top(z) - bottom(z)) / 2, v = Math.min(0.999, Math.abs(y - (top(z) + bottom(z)) / 2) / h); return w(z) * (1 - v ** n(z)) ** (1 / n(z)); };
}
/** An air-to-air missile lying along Z. */
function rocket(x, y, z, len, r, body = WHITE, tip = RED) {
    return [
        P(at(tubeZ(r, r, len * 0.84, 8), x, y, z), body), P(at(ball(r, 1, 1, 3, 8, 6), x, y, z + len * 0.42), tip),
        ...[-0.36, 0.12].flatMap(f => [0, 1].map(k => P(at(new THREE.BoxGeometry(r * 7, r * 0.3, len * 0.1).rotateZ(Math.PI / 4 + k * Math.PI / 2), x, y, z + len * f), body))),
    ];
}
/** A tube with a lip and a dark (or burning) inside: jet pipes. */
function jetPipe(x, y, z, r, len, fire = 0xff7a2a) {
    const ring = (rr, zz) => ringZ(zz, { x, w: rr, top: y + rr, bottom: y - rr }, 24);
    return [
        P(skin([ring(r, z), ring(r * 1.02, z - len * 0.3), ring(r * 0.8, z - len)]), (p, n, k) => (k % 3 ? STEEL : STEEL_D), METAL),
        P(skin([ring(r * 0.8, z - len), ring(r * 0.72, z - len), ring(r * 0.7, z - len * 0.35)]), SOOT, MATT), P(cap(ring(r * 0.7, z - len * 0.35)), fire, GLOW),
    ];
}
/** A propeller facing +Z, blades `len` long. */
const propeller = (x, y, z, len, n, chord, tip = YELLOW) => [
    ...around(n, () => at(new THREE.BoxGeometry(chord, len, chord * 0.18, 1, 6).rotateY(0.45), 0, len / 2, 0), 'Z').map(g => P(at(g, x, y, z), ([px, py]) => (Math.hypot(px - x, py - y) > len * 0.84 ? tip : SOOT), PLAIN)),
    P(at(ball(len * 0.13, 1, 1, 1.7, 14, 10), x, y, z + len * 0.03), tip, PAINT),
];

// --- Interceptor -----------------------------------------------------------------------------------------------------------------
const AZURE = 0x6f98b8, AZURE_D = 0x3f6486, SKYBLUE = 0xb4cddc, NOSE = 0xc8281e;
export const fighterLook = lazyLook(() => {
    const skinPaint = camo(PAINT, 'splinter'), top = ([, , z], [, ny]) => (z > 6.7 ? NOSE : ny < -0.4 ? SKYBLUE : AZURE), wingTone = ([x], [, ny]) => (Math.abs(x) > 9.4 ? NOSE : ny < -0.4 ? SKYBLUE : AZURE);
    const parts = [
        P(body([
            { z: 8.5, w: 0.02, top: -0.2, bottom: -0.24 }, { z: 7.9, w: 0.2, top: 0.0, bottom: -0.44 }, { z: 6.7, w: 0.46, top: 0.3, bottom: -0.7 }, { z: 5.2, w: 0.66, top: 0.62, bottom: -0.82 },
            { z: 3.2, w: 0.78, top: 0.95, bottom: -0.8 }, { z: 0.8, w: 0.86, top: 1.08, bottom: -0.55, n: 2.3 }, { z: -2.5, w: 0.8, top: 0.95, bottom: -0.35, n: 2.5 },
            { z: -5.6, w: 0.5, top: 0.6, bottom: -0.2, n: 2.4 }, { z: -8.7, w: 0.2, top: 0.3, bottom: -0.08 },
        ], { seg: 24, rings: 26 }), top, skinPaint),
        P(cap(ringZ(-8.7, { w: 0.2, top: 0.3, bottom: -0.08 }, 24)), STEEL_D),
        P(at(tubeZ(0.02, 0.05, 1.2, 6), 0, -0.22, 8.9), STEEL, METAL),
        // Canopy with its frame, seat and pilot's red helmet
        P(body([{ z: 5.5, w: 0.08, top: 0.6, bottom: 0.4 }, { z: 4.7, w: 0.42, top: 1.32, bottom: 0.4 }, { z: 3.7, w: 0.52, top: 1.68, bottom: 0.4 }, { z: 2.6, w: 0.5, top: 1.56, bottom: 0.4 }, { z: 1.2, w: 0.2, top: 1.1, bottom: 0.4 }], { seg: 20, rings: 14 }), 0x8a5a1e, GLASS),
        ...[4.55, 2.7].map(z => P(at(new THREE.TorusGeometry(0.52, 0.045, 5, 16, Math.PI).scale(z > 4 ? 0.9 : 1, z > 4 ? 1.55 : 2.05, 1), 0, 0.5, z), STEEL_D)),
        P(slabX([[2.6, 0], [-3.4, 0], [-5.6, -0.25], [0.8, 0.28]], 0.3, 0.06).translate(0, 1.0, 0), AZURE_D),                // dorsal spine
    ];
    for (const s of SIDES) {
        const add = (g, c, f = skinPaint) => parts.push(P(side(s, g), c, f));
        // Engine tunnels with slanted red-lipped intakes, a gap between them
        const lip = { x: 1.3, w: 0.56, top: 0.2, bottom: -1.05, n: 7, rake: 0.5 };
        add(body([{ z: 2.3, ...lip }, { z: 0.6, w: 0.6, top: 0.3, bottom: -1.05, n: 5 }, { z: -3, w: 0.62, top: 0.42, bottom: -0.92, n: 2.8 }, { z: -7.2, w: 0.58, top: 0.42, bottom: -0.76 }], { x: 1.3, seg: 24, rings: 14 }), ([, , z], [, ny]) => (z > 1.8 ? NOSE : z < -6.4 ? STEEL : ny < -0.4 ? SKYBLUE : AZURE));
        const mouth = { ...lip, w: 0.47, top: 0.1, bottom: -0.95 };
        add(skin([ringZ(2.3, lip, 24), ringZ(2.3, mouth, 24)], { flip: true }), STEEL_D); add(skin([ringZ(2.3, mouth, 24), ringZ(0.9, { ...mouth, rake: 0 }, 24)], { flip: true }), SOOT, MATT); add(cap(ringZ(0.9, { ...mouth, rake: 0 }, 24), true), SOOT, MATT);
        parts.push(...jetPipe(s * 1.3, -0.17, -7.2, 0.56, 1.5));
        // Wing growing out of the nose, flaps set off by a dark line, fence, tip rail
        for (const g of foil([{ at: 0.5, lead: 5.3, trail: -5.6, thick: 0.4 }, { at: 0.95, lead: 4.4, trail: -5.6, thick: 0.5 }, { at: 1.7, lead: 2.5, trail: -5.5, thick: 0.52 }, { at: 2.5, lead: 1.0, trail: -5.2, thick: 0.42 }, { at: 5, lead: -0.45, trail: -5.25, thick: 0.3 }, { at: 7.6, lead: -1.95, trail: -5.3, thick: 0.2 }, { at: 9.4, lead: -3.0, trail: -5.36, thick: 0.13 }, { at: 10.2, lead: -3.6, trail: -5.3, thick: 0.06 }])) add(at(g, 0, 0.05, 0), wingTone);
        add(brick(6.2, 0.05, 0.08, 5.8, 0.17, -4.3, 0.01), STEEL_D); add(boxAt(0.05, 0.22, 2.6, 6, 0.24, -2.6), AZURE_D);
        add(at(tubeZ(0.08, 0.08, 2.6, 6), 10.25, 0.05, -4.2), STEEL_D);
        parts.push(...rocket(s * 10.25, -0.14, -3.7, 2.4, 0.1));
        for (const [x, z] of [[4.2, -1.6], [6.4, -2.9]]) { add(boxAt(0.12, 0.42, 1.6, x, -0.28, z), SKYBLUE); parts.push(...rocket(s * x, -0.62, z + 0.3, 3.0, 0.15)); }
        // Tall fins with a red band, tailplanes, ventral fins
        const stand = (g, x, y, lean) => at(g.rotateZ(Math.PI / 2 - lean), x, y, 0);
        for (const g of foil([{ at: 0, lead: -4.0, trail: -7.8, thick: 0.24 }, { at: 0.5, lead: -4.7, trail: -7.9, thick: 0.2 }, { at: 3.3, lead: -6.7, trail: -8.5, thick: 0.1 }, { at: 3.6, lead: -7.2, trail: -8.45, thick: 0.04 }])) add(stand(g, 1.75, 0.2, 0.14), ([, y]) => (y > 3.0 ? NOSE : AZURE_D), PAINT);
        for (const g of foil([{ at: 0.4, lead: -5.6, trail: -8.3, thick: 0.18 }, { at: 3.2, lead: -7.5, trail: -8.9, thick: 0.08 }, { at: 3.4, lead: -7.8, trail: -8.9, thick: 0.03 }])) add(at(g, 1.5, 0, 0), wingTone);
        for (const g of foil([{ at: 0, lead: -5, trail: -7, thick: 0.12 }, { at: 0.9, lead: -5.9, trail: -7, thick: 0.05 }])) add(stand(g, 1.7, -0.6, Math.PI - 0.15), AZURE_D);
        parts.push(Pm(at(mark('star', 1.7, 1.7).rotateX(-Math.PI / 2), s * 7.9, 0.2, -3.7), RED), Pm(at(mark('star', 1.0, 1.0).rotateY(s * Math.PI / 2).rotateZ(-s * 0.14), s * 1.97, 1.55, -6.9), RED));
        add(at(ball(0.08, 1, 1, 2, 8, 6), 10.33, 0.05, -2.9), s > 0 ? 0xff2a1e : 0x22ff66, LAMP);
    }
    parts.push(P(at(ball(0.13), 0, 0.2, -8.75), 0xffffff, LAMP), P(at(tubeZ(0.09, 0.1, 1.7, 8), 0.72, 0.28, 5.0), SOOT, METAL), P(at(ball(0.16), 0.25, 0.85, 5.3), SMOKED, GLASS)); // tail light, gun, seeker ball
    return parts;
}, { tile: 3 });

// --- Gunship helicopter ------------------------------------------------------------------------------------------------------------
const FOREST = 0x71804a, SAND = 0xb59f68, BELLY = 0x9fb3b4;
export const heliLook = lazyLook(() => {
    const paint = camo(PAINT, 'blotch'), tone = ([, y], [, ny]) => (ny < -0.55 || y < -1.15 ? BELLY : FOREST);
    const hull = [{ z: 5.6, w: 0.2, top: -0.55, bottom: -0.95 }, { z: 5.0, w: 0.75, top: -0.1, bottom: -1.3 }, { z: 3.8, w: 1.05, top: 0.15, bottom: -1.5, n: 2.4 }, { z: 2.2, w: 1.25, top: 0.75, bottom: -1.6, n: 2.8 }, { z: 0.4, w: 1.55, top: 1.35, bottom: -1.6, n: 3.2 }, { z: -2.4, w: 1.5, top: 1.4, bottom: -1.45, n: 3 }, { z: -4.6, w: 0.95, top: 1.25, bottom: -0.7, n: 2.6 }, { z: -8, w: 0.5, top: 1.05, bottom: -0.05 }, { z: -12.2, w: 0.26, top: 1.0, bottom: 0.4 }], edge = outline(hull);
    const parts = [
        P(body(hull, { seg: 28, rings: 30 }), tone, paint), P(cap(ringZ(-12.2, { w: 0.26, top: 1.0, bottom: 0.4 }, 28)), FOREST),
        // Two bubble canopies, one behind and above the other
        ...[[4.5, 0.05, 0.62], [2.7, 0.75, 0.74]].flatMap(([z, y, r]) => [P(at(ball(r, 1, 1.12, 1.35, 18, 12), 0, y, z), 0x2a5866, GLASS), P(at(new THREE.TorusGeometry(r, 0.05, 5, 18).scale(1, 1.12, 1), 0, y, z), FOREST, PLAIN), P(at(new THREE.TorusGeometry(r * 1.02, 0.05, 5, 18).rotateY(Math.PI / 2).scale(1, 1.12, 1.35), 0, y, z), FOREST, PLAIN)]),
        // Engines side by side on the back, their round dust filters and flared exhausts; gearbox fairing under the rotor
        ...SIDES.flatMap(s => [
            P(at(tubeZ(0.52, 0.48, 3.6, 16), s * 0.62, 1.75, 0.2), tone, paint), P(at(ball(0.5, 1, 1, 0.7, 14, 10), s * 0.62, 1.75, 2.0), SOOT, METAL),
            P(at(tubeZ(0.36, 0.44, 1.0, 12).rotateY(s * 0.9), s * 1.2, 1.75, -1.5), STEEL_D, METAL), P(at(ball(0.3, 0.5, 1, 1), s * 1.62, 1.75, -1.8), 0x5a2c1c, GLOW),
        ]),
        P(body([{ z: 1.2, w: 0.3, top: 2.3, bottom: 1.4 }, { z: 0.2, w: 0.55, top: 2.5, bottom: 1.4 }, { z: -2.2, w: 0.5, top: 2.3, bottom: 1.2 }, { z: -4, w: 0.2, top: 1.5, bottom: 1.1 }], { seg: 14, rings: 8 }), FOREST, paint),
        P(at(tubeY(0.22, 0.34, 0.7, 10), 0, 2.5, 0), STEEL_D, METAL),
        // Fin, tail rotor gearbox, stabiliser, tail bumper
        ...foil([{ at: 0, lead: -10.4, trail: -12.8, thick: 0.34 }, { at: 2.4, lead: -12, trail: -13.1, thick: 0.2 }, { at: 2.6, lead: -12.3, trail: -13.1, thick: 0.06 }]).map(g => P(at(g.rotateZ(Math.PI / 2), 0, 0.7, 0), ([, y]) => (y > 2.6 ? RED : FOREST), paint)),
        P(at(tubeX(0.2, 0.2, 0.7, 10), 0.35, 1.9, -12.1), STEEL_D),
        P(bar([0, 0.4, -11.4], [0, -0.6, -12.2], 0.07), STEEL_D),
        // Chin gun turret and sensor ball
        P(at(ball(0.42, 1, 0.8, 1), 0, -1.55, 4.1), STEEL_D), ...[-0.09, 0.09].flatMap(x => [0, 0.16].map(y => P(at(tubeZ(0.045, 0.05, 1.7, 6), x, -1.75 + y, 5.1), SOOT, METAL))),
        P(at(ball(0.24), -0.55, -1.35, 4.5), SMOKED, GLASS),
    ];
    for (const s of SIDES) {
        const add = (g, c, f = paint) => parts.push(P(side(s, g), c, f));
        // Drooping stub wing with two rocket pods and wing-tip anti-tank missiles
        for (const g of foil([{ at: 1.2, lead: 0.9, trail: -1.5, thick: 0.34, lift: 0.4 }, { at: 3.6, lead: 0.3, trail: -1.2, thick: 0.2, lift: -0.25 }])) add(g, tone);
        for (const x of [2.05, 3.0]) {
            const y = -0.55 - (x - 2) * 0.25;
            add(boxAt(0.1, 0.5, 0.9, x, y + 0.45, -0.3), FOREST); add(at(tubeZ(0.36, 0.36, 2.3, 14), x, y, -0.2), STEEL); add(at(tubeZ(0.3, 0.36, 0.25, 14), x, y, 1.05), RED);
            for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2, r = k === 6 ? 0 : 0.2; add(at(tubeZ(0.065, 0.065, 0.1, 6), x + r * Math.cos(a), y + r * Math.sin(a), 1.16), SOOT, PLAIN); }
        }
        for (const y of [-0.12, -0.55]) add(at(tubeZ(0.11, 0.11, 1.9, 8), 3.72, y, -0.3), SAND, PAINT);
        // Doors, step, wheels on struts
        add(boxAt(0.05, 1.7, 1.5, 1.53, 0.0, -0.9), FOREST); add(boxAt(0.04, 0.5, 0.5, 1.57, 0.35, -0.9), SMOKED, GLASS);
        add(bar([1.2, -1.3, -1.8], [1.75, -2.2, -2.1], 0.09), STEEL_D); add(at(tubeX(0.42, 0.42, 0.26, 16), 1.85, -2.25, -2.1), 0x22221f, RUBBER);
        for (const g of foil([{ at: 0.2, lead: -10.2, trail: -11.5, thick: 0.16, lift: 0.75 }, { at: 2.3, lead: -10.6, trail: -11.4, thick: 0.08, lift: 0.75 }])) add(g, FOREST);
        // Shark's mouth, wrapped round the nose, and an eye above it
        const wrap = (z0, z1, y0, y1) => (u, v) => { const z = s > 0 ? z0 + (z1 - z0) * (1 - u) : z0 + (z1 - z0) * u, y = y0 + (y1 - y0) * v; return [s * (edge(y, z) + 0.03), y, z]; };
        parts.push(P(markOn('teeth', wrap(3.2, 5.25, -1.35, -0.35), 14, 6), RED, [0.2, 0.5, 0, 9, 1, 0]));
        parts.push(Pm(at(mark('thirteen', 1.0, 1.0).rotateY(s * Math.PI / 2), s * 0.98, 0.55, -4.9), FOREST));
        add(at(ball(0.1), 3.8, 0.05, 0.4), s > 0 ? 0xff2a1e : 0x22ff66, LAMP);
    }
    parts.push(P(at(tubeX(0.24, 0.24, 0.2, 12), 0, -2.0, 3.4), 0x22221f, RUBBER), P(bar([0, -1.4, 3.3], [0, -1.95, 3.4], 0.08), STEEL_D));
    return parts;
}, { tile: 3 });
export const heliRotorLook = lazyLook(() => [
    P(tubeY(0.42, 0.5, 0.36, 14), STEEL_D, METAL), P(at(ball(0.34, 1, 0.6, 1), 0, 0.2, 0), STEEL, METAL),
    ...around(4, () => at(new THREE.BoxGeometry(1.4, 0.16, 0.24), 0.9, 0, 0)).map(g => P(g, STEEL, METAL)),
    ...around(4, () => at(new THREE.BoxGeometry(7.6, 0.07, 0.62, 12).rotateX(-0.06), 5.2, 0, 0)).map(g => P(g, ([x, , z]) => { const r = Math.hypot(x, z); return r > 8.3 ? YELLOW : r > 7.6 ? RED : SOOT; }, PLAIN)),
], { tile: 3 });
export const heliTailRotorLook = lazyLook(() => [
    ...around(4, () => at(new THREE.BoxGeometry(0.3, 1.85, 0.05, 1, 5), 0, 1.15, 0), 'Z').map(g => P(g, ([x, y]) => (Math.hypot(x, y) > 1.7 ? RED : SOOT), PLAIN)), P(tubeZ(0.2, 0.2, 0.3, 10), STEEL, METAL),
], { tile: 3 });

// --- Tanker ------------------------------------------------------------------------------------------------------------------------
const PEARL = 0xe6e8ea, ORANGE = 0xf0721c, PALE = 0xb9c0c7;
export const tankerLook = lazyLook(() => {
    const parts = [
        P(body([{ z: 18.2, w: 0.1, top: -0.4, bottom: -0.6 }, { z: 17.4, w: 1.1, top: 0.6, bottom: -1.6 }, { z: 15.8, w: 2.2, top: 2.1, bottom: -2.5 }, { z: 13, w: 2.9, top: 3.05, bottom: -2.95 }, { z: 6, w: 3, top: 3.1, bottom: -3 }, { z: -8, w: 3, top: 3.1, bottom: -3 }, { z: -15, w: 2.3, top: 3.05, bottom: -1.7 }, { z: -20, w: 1.1, top: 2.7, bottom: 0.3 }, { z: -22.4, w: 0.35, top: 2.2, bottom: 1.3 }], { seg: 40, rings: 40 }),
            ([, y, z], [, ny], k) => (z > 16.9 ? SOOT : (z > 9 && z < 11.4) || (z < -13.6 && z > -16.4) ? ORANGE : ny < -0.5 ? PALE : k === 1 || k === 18 || k === 0 || k === 19 ? ORANGE : PEARL)),
        P(cap(ringZ(-22.4, { w: 0.35, top: 2.2, bottom: 1.3 }, 40)), STEEL_D),
        // Fin with its rudder line, a big star on it
        ...foil([{ at: 0, lead: -14.6, trail: -21.6, thick: 0.75 }, { at: 1, lead: -16.2, trail: -21.8, thick: 0.6 }, { at: 8.6, lead: -20, trail: -23, thick: 0.35 }, { at: 9, lead: -20.6, trail: -23, thick: 0.12 }]).map(g => P(at(g.rotateZ(Math.PI / 2), 0, 2.2, 0), ([, y]) => (y > 8.6 ? ORANGE : PEARL))),
        // The boom: fairing, tube, V wings, probe
        P(bar([0, -1.4, -14], [0, -4.6, -24], 0.32, 0.22, 12), PALE), P(bar([0, -4.6, -24], [0, -5.6, -27], 0.13, 0.1, 10), YELLOW), P(at(ball(0.9, 1, 0.8, 1.9), 0, -1.6, -13.4), PALE),
    ];
    const pane = (a0, a1, z) => { const p = []; for (const zz of [z, z - 0.9]) p.push(Array.from({ length: 4 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 3, r = zz === z ? 1 : 1.24; return [2.12 * r * Math.cos(a), 0.1 + 2.3 * r * Math.sin(a) * 0.98, zz]; })); return skin(p, { closed: false }); };
    for (let i = 0; i < 6; i++) parts.push(P(at(pane(0.5 + i * 0.36, 0.5 + i * 0.36 + 0.31, 16.05), 0, 0, 0.1), SMOKED, GLASS)); // cockpit windows
    for (const s of SIDES) {
        const add = (g, c, f) => parts.push(P(side(s, g), c, f));
        for (const g of foil([{ at: 1.2, lead: 6, trail: -4.2, thick: 1.5, lift: -1.2 }, { at: 4, lead: 4.2, trail: -4, thick: 1.15, lift: -1.05 }, { at: 9, lead: 1.2, trail: -4.6, thick: 0.75, lift: -0.8 }, { at: 24, lead: -5.2, trail: -8, thick: 0.35, lift: -0.1 }, { at: 25, lead: -6, trail: -8, thick: 0.12, lift: -0.05 }])) add(g, ([x], [, ny]) => (Math.abs(x) > 22.3 ? ORANGE : ny < -0.4 ? PALE : 0xd3d7da));
        for (const g of foil([{ at: 0.3, lead: -15.5, trail: -20, thick: 0.6, lift: 1.5 }, { at: 9.6, lead: -19.2, trail: -21.2, thick: 0.25, lift: 1.7 }, { at: 10, lead: -19.7, trail: -21.2, thick: 0.08, lift: 1.7 }])) add(g, ([x]) => (Math.abs(x) > 8.6 ? ORANGE : PEARL));
        for (const x of [7, 14]) { // engine pods with a polished lip and a fan
            const z = 3.4 - (x - 7) * 0.55, y = -2.5 + (x - 7) * 0.05;
            add(body([{ z: z + 1.9, w: 1.12, top: y + 1.12, bottom: y - 1.12 }, { z: z + 0.9, w: 1.3, top: y + 1.3, bottom: y - 1.3 }, { z: z - 1.2, w: 1.2, top: y + 1.2, bottom: y - 1.2 }, { z: z - 3.4, w: 0.72, top: y + 0.72, bottom: y - 0.72 }], { x, seg: 24, rings: 10 }), ([, , pz]) => (pz > z + 1.5 ? 0xd9dde2 : pz < z - 2.3 ? STEEL : PEARL));
            add(at(new THREE.TorusGeometry(1.08, 0.1, 8, 24), x, y, z + 1.9), 0xdfe3e8, CHROME); add(at(tubeZ(1.02, 1.02, 0.1, 24), x, y, z + 1.45), SOOT, PLAIN);
            parts.push(...around(12, () => at(new THREE.BoxGeometry(0.16, 0.9, 0.04).rotateY(0.6), 0, 0.55, 0), 'Z').map(g => P(at(g, s * x, y, z + 1.55), STEEL, METAL)), P(at(ball(0.26, 1, 1, 1.4), s * x, y, z + 1.6), WHITE));
            add(at(tubeZ(0.62, 0.5, 0.8, 16), x, y, z - 3.7), STEEL_D, METAL); add(slabX([[z + 0.6, y + 1.1], [z - 3.4, y + 0.6], [z - 5.2, y + 1.7], [z - 1.4, y + 1.8]], 0.3, 0.05).translate(x, 0, 0), PALE);
        }
        for (let i = 0; i < 9; i++) add(boxAt(0.06, 0.45, 0.34, 2.96, 1.0, 5 - i * 1.5), SMOKED, GLASS);
        for (const g of foil([{ at: 0.1, lead: -22.6, trail: -23.8, thick: 0.1 }, { at: 1.6, lead: -23.2, trail: -24, thick: 0.05 }])) add(at(g.rotateZ(0.6), 0, -4.3, 0), ORANGE);
        parts.push(Pm(at(mark('bolt', 3, 3).rotateY(s * Math.PI / 2), s * 0.36, 7.2, -20.6), ORANGE));
        add(at(ball(0.2), 25.1, 0, -6.6), s > 0 ? 0xff2a1e : 0x22ff66, LAMP);
    }
    parts.push(P(at(ball(0.25), 0, -3.1, 4), 0xff3018, LAMP));
    return parts;
}, { tile: 5 });

// --- Spectre gunship ----------------------------------------------------------------------------------------------------------------
const NIGHT = 0x3a3e44, NIGHT_D = 0x24272b;
export const spectreLook = lazyLook(() => {
    const hull = [{ z: 16.4, w: 0.4, top: -0.9, bottom: -1.7 }, { z: 15.4, w: 2.0, top: 0.4, bottom: -2.7 }, { z: 13.6, w: 3.2, top: 1.9, bottom: -3.3, n: 2.3 }, { z: 11, w: 3.9, top: 3.4, bottom: -3.5, n: 2.6 }, { z: 6, w: 4, top: 3.7, bottom: -3.6, n: 2.8 }, { z: -5, w: 4, top: 3.7, bottom: -3.4, n: 2.8 }, { z: -11, w: 2.9, top: 3.5, bottom: -0.6, n: 2.5 }, { z: -16.5, w: 1.0, top: 3.0, bottom: 1.4 }], edge = outline(hull);
    const parts = [
        P(body(hull, { seg: 36, rings: 34 }), ([, , z], [, ny]) => (z > 15.2 ? SOOT : ny < -0.6 ? NIGHT_D : NIGHT)), P(cap(ringZ(-16.5, { w: 1, top: 3, bottom: 1.4 }, 36)), NIGHT_D),
        // The high straight wing and tail
        ...SIDES.flatMap(s => [
            ...foil([{ at: 0, lead: 5.2, trail: -1.4, thick: 1.5, lift: 3.8 }, { at: 10, lead: 5.0, trail: -1.2, thick: 1.2, lift: 3.9 }, { at: 26.6, lead: 3.8, trail: 0.2, thick: 0.5, lift: 4.5 }, { at: 27.5, lead: 3.2, trail: 0.4, thick: 0.15, lift: 4.55 }]).map(g => P(side(s, g), ([x]) => (Math.abs(x) > 24 ? RED : NIGHT))),
            ...foil([{ at: 0, lead: -10.6, trail: -15.8, thick: 0.8, lift: 3 }, { at: 10.4, lead: -12.6, trail: -15.6, thick: 0.35, lift: 3.2 }, { at: 11, lead: -13.2, trail: -15.6, thick: 0.1, lift: 3.2 }]).map(g => P(side(s, g), NIGHT)),
        ]),
        ...foil([{ at: 0, lead: -8, trail: -16.2, thick: 0.9 }, { at: 1.6, lead: -11, trail: -16.4, thick: 0.75 }, { at: 10.4, lead: -13.4, trail: -16.6, thick: 0.4 }, { at: 11, lead: -14, trail: -16.6, thick: 0.12 }]).map(g => P(at(g.rotateZ(Math.PI / 2), 0, 3, 0), ([, y]) => (y > 12 && y < 13 ? RED : NIGHT))),
        // Side guns out of the pilot's left (+X is left): the big one last, each in its embrasure
        ...[[7.6, 0.16, 3.0], [6.8, 0.16, 3.0], [2.6, 0.24, 3.6], [-1.4, 0.34, 5.0]].flatMap(([z, r, len]) => [P(boxAt(0.4, 1.8, 1.5 + r * 2, 3.95, -0.7, z), SOOT, MATT), P(at(tubeX(r, r * 1.15, len, 10), 3.6 + len / 2, -0.7, z), 0x5d6066, METAL), P(at(tubeX(r * 1.5, r * 1.5, r * 2, 10), 3.6 + len, -0.7, z), SOOT, METAL)]),
        P(at(ball(0.45), 0, -1.3, 16.25), SOOT), P(at(ball(0.8), 2.4, -3.3, 11), SMOKED, GLASS), P(at(ball(0.8), 3.2, -2.5, 4.8), SMOKED, GLASS), P(at(ball(0.95, 1, 0.6, 1.5), 0, 4.3, 7), NIGHT_D), P(at(ball(0.95, 1, 0.55, 1.6), 0, 3.9, -4), NIGHT_D),
    ];
    for (const x of [-19, -10, 10, 19]) {
        const y = 3.2 + Math.abs(x) * 0.02;
        parts.push(P(body([{ z: 7, w: 0.75, top: y + 0.8, bottom: y - 0.95 }, { z: 6, w: 1.0, top: y + 1.0, bottom: y - 1.2 }, { z: 2, w: 0.95, top: y + 0.9, bottom: y - 1.1 }, { z: -1.6, w: 0.3, top: y + 0.7, bottom: y + 0.1 }], { x, seg: 18, rings: 10 }), NIGHT_D), P(at(ball(0.42, 1, 0.7, 0.5), x, y - 0.85, 6.9), SOOT, MATT));
        parts.push(...propeller(x, y, 7.3, 3.7, 6, 0.62, RED), P(at(tubeZ(0.2, 0.3, 1.2, 8), x, y - 0.95, 0.4), 0x6a3524, GLOW));
    }
    for (const s of SIDES) {
        const wrap = (z0, z1, y0, y1, out = 0.05) => (u, v) => { const z = s > 0 ? z0 + (z1 - z0) * (1 - u) : z0 + (z1 - z0) * u, y = y0 + (y1 - y0) * v; return [s * (edge(y, z) + out), y, z]; };
        parts.push(Pm(markOn('skull', wrap(9, 12.2, -1.8, 1.4), 8, 8), NIGHT), Pm(at(mark('ninetynine', 2.6, 2.6).rotateY(s * Math.PI / 2), s * 0.5, 8.6, -14), NIGHT));
        for (const [z0, z1, y0, y1] of [[13.5, 14.7, 0.1, 1.2], [12.1, 13.3, 0.5, 2.3], [10.7, 11.9, 1.1, 2.9]]) parts.push(P(side(s, turnedPane(edge, z0, z1, y0, y1)), 0x5c9a80, GLASS));
        parts.push(P(side(s, body([{ z: 5, w: 0.3, top: -2.6, bottom: -3.4 }, { z: 3, w: 0.8, top: -1.9, bottom: -4.1 }, { z: -4, w: 0.8, top: -1.9, bottom: -4.1 }, { z: -7, w: 0.2, top: -2.4, bottom: -3.2 }], { x: 3.8, seg: 14, rings: 8 })), NIGHT_D)); // wheel fairing
        parts.push(P(at(ball(0.22), s * 27.5, 4.55, 1.8), s > 0 ? 0xff2a1e : 0x22ff66, LAMP), ...[0, 1, 2].map(i => P(boxAt(0.1, 0.5, 0.5, s * 4.0, 0.9, -1.5 - i * 2.6), SMOKED, GLASS)));
    }
    return parts;
}, { tile: 5 });
/** A window following the body's side (+X). */
const turnedPane = (edge, z0, z1, y0, y1) => skin([z1, (z0 + z1) / 2, z0].map(z => [0, 0.25, 0.5, 0.75, 1].map(v => { const y = y0 + (y1 - y0) * v; return [edge(y, z) + 0.05, y, z]; })), { closed: false });

// --- Balloon -------------------------------------------------------------------------------------------------------------------------
const WICKER = 0x9a6b3a;
export const balloonLook = lazyLook(() => {
    const prof = [[1.5, 1.4], [2.2, 2.4], [3.6, 4.0], [5.4, 5.9], [6.6, 7.8], [7.05, 9.6], [6.8, 11.6], [5.9, 13.4], [4.3, 14.9], [2.3, 15.75], [0.02, 16.05]], n = 24;
    const ys = prof.map(q => q[1]), smooth = curve(prof.map(([r, y]) => [y, r]));
    const g = turned(Array.from({ length: 25 }, (_, i) => { const y = ys[0] + (ys[10] - ys[0]) * Math.sin((i / 24) * Math.PI / 2); return [smooth(y), y]; }), n); // each gore bulges between its tapes
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)); if (Math.round((a / Math.PI) * 12) % 2 !== 0) { p.setX(i, p.getX(i) * 0.965); p.setZ(i, p.getZ(i) * 0.965); } }
    g.computeVertexNormals();
    const gore = ([x, y, z]) => { const k = Math.floor((Math.atan2(x, z) / Math.PI + 1) * 6 + 0.5) % 12; return y > 14.7 ? 0xf2c230 : y > 7.7 && y < 11.7 ? 0xf6d24a : k % 2 ? 0xd2372c : 0xf4efe2; };
    return [
        P(g, gore, [0.1, 0.6, 0, 5, 0.3, 0]), P(skin([ringY(1.5, 1.4), ringY(2.1, 0.7)].map(r => r), { flip: false }), 0x2f4f8f, CLOTH), P(skin([ringY(1.5, 1.4), ringY(2.1, 0.7)], { flip: true }), 0x24385f, CLOTH),
        ...[0, Math.PI].map(turn => Pm(markOn('face', (u, v) => { const a = turn + (u - 0.5) * 1.25, y = 7.75 + v * 3.9, r = smooth(y) + 0.06; return [r * Math.sin(a), y, r * Math.cos(a)]; }, 12, 8), 0xf6d24a)),
        // Basket: woven, a padded rim, sandbags, burner and flame, a parrot-green flag
        P(brick(2.9, 1.7, 2.9, 0, -1.25, 0, 0.18), WICKER, CLOTH), P(boxAt(2.4, 0.1, 2.4, 0, -0.38, 0), 0x2b1c10, MATT), ...[-0.62, -1.25, -1.9].map(y => P(brick(3.02, 0.12, 3.02, 0, y, 0, 0.04), 0x7a5128, CLOTH)),
        ...SIDES.flatMap(s => [P(at(tubeX(0.16, 0.16, 3.1, 8), 0, -0.36, s * 1.42), 0x5d2f1a, RUBBER), P(at(tubeZ(0.16, 0.16, 3.1, 8), s * 1.42, -0.36, 0), 0x5d2f1a, RUBBER)]),
        ...SIDES.flatMap(s => [-0.8, 0.8].flatMap(q => [P(at(ball(0.34, 0.8, 1.2, 0.8, 8, 6), s * 1.68, -1.5, q), 0xb49a68, CLOTH), P(at(ball(0.34, 0.8, 1.2, 0.8, 8, 6), q, -1.5, s * 1.68), 0xb49a68, CLOTH)])),
        ...SIDES.flatMap(s => SIDES.flatMap(q => [P(bar([s * 1.35, -0.4, q * 1.35], [s * 1.35, 0.75, q * 1.35], 0.05), STEEL_D), P(bar([s * 1.35, 0.7, q * 1.35], [s * 1.25, 2.0, q * 1.25], 0.03), 0x3a2c1c, PLAIN)])),
        P(at(tubeY(0.3, 0.36, 0.5, 12), 0, 0.55, 0), STEEL, METAL), P(boxAt(2.7, 0.06, 0.1, 0, 0.5, 0), STEEL_D), P(boxAt(0.1, 0.06, 2.7, 0, 0.5, 0), STEEL_D), P(turned([[0.02, 0.8], [0.24, 1.1], [0.2, 1.6], [0.02, 2.5]], 10), 0xffa030, [0, 1, 1, 1, 0, 0]),
        ...SIDES.map(s => P(at(ball(0.24), s * 0.55, 0.0, 0.3), s > 0 ? 0xd9a37a : 0x8a5a3a)), ...SIDES.map(s => P(at(ball(0.42, 0.9, 0.9, 0.7), s * 0.55, -0.4, 0.3), s > 0 ? 0x3a6ea5 : 0xc0392b, CLOTH)), // the crew
    ];
}, { tile: 3 });
const ringY = (r, y, n = 24) => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return [r * Math.cos(a), y, r * Math.sin(a)]; }).reverse();

// --- Warbird: the four parts of a legacy fighter ------------------------------------------------------------------------------------------
// White and grey under the colour of its own material. Pieces are placed by the game: [fuselage, right wing, left wing, fin]
const CREAM = 0xffffff, SHADE = 0xb9b9b9, INK = 0x26262a;
const warWing = s => lazyLook(() => [ // centred on the wing's own box: the root is at −s·2.5
    ...foil([{ at: 0.1, lead: 0.62, trail: -0.62, thick: 0.24, lift: -0.06 }, { at: 1.6, lead: 0.58, trail: -0.6, thick: 0.2, lift: 0 }, { at: 4.1, lead: 0.36, trail: -0.5, thick: 0.13, lift: 0.12 }, { at: 4.8, lead: 0.14, trail: -0.4, thick: 0.09, lift: 0.15 }, { at: 5.02, lead: -0.08, trail: -0.26, thick: 0.03, lift: 0.16 }])
        .map(g => P(at(side(s, g), -s * 2.5, 0, 0), ([x], [, ny]) => { const r = Math.abs(x + s * 2.5); return r > 4.1 ? INK : ny < -0.4 ? SHADE : CREAM; })),
    ...[1.35, 1.6].map(x => P(at(tubeZ(0.035, 0.04, 0.7, 6), s * (x - 2.5), -0.02, 0.8), INK, METAL)),
    P(at(ball(0.2, 0.9, 1, 1.9, 10, 8), s * (0.95 - 2.5), -0.2, 0.1), SHADE), P(at(tubeX(0.24, 0.24, 0.14, 12), s * (0.95 - 2.5), -0.4, 0.3), INK, RUBBER), // spatted wheels
    Pm(at(mark('roundel', 0.72, 0.72).rotateX(-Math.PI / 2).rotateZ(s * 0.03), s * (3.2 - 2.5), 0.185, -0.06), CREAM),
], { tile: 1.6 });
export const warbirdLooks = [
    lazyLook(() => [
        P(body([{ z: 1.62, w: 0.36, top: 0.36, bottom: -0.36 }, { z: 1.5, w: 0.5, top: 0.5, bottom: -0.5 }, { z: 0.95, w: 0.54, top: 0.54, bottom: -0.54 }, { z: 0.8, w: 0.46, top: 0.47, bottom: -0.48 }, { z: -0.3, w: 0.42, top: 0.42, bottom: -0.44 }, { z: -1.2, w: 0.24, top: 0.32, bottom: -0.2 }, { z: -1.95, w: 0.07, top: 0.2, bottom: 0.0 }], { seg: 20, rings: 18 }), ([, , z], n, k) => (z > 0.95 ? INK : z < -0.75 && z > -1.05 ? INK : k % 10 === 0 && z > -0.6 ? INK : CREAM)),
        P(at(tubeZ(0.36, 0.36, 0.1, 18), 0, 0, 1.5), INK, MATT), ...around(9, () => at(ball(0.085, 1, 1.5, 1, 6, 5), 0, 0.25, 0), 'Z').map(g => P(at(g, 0, 0, 1.58), SHADE, METAL)), // a radial engine
        ...propeller(0, 0, 1.78, 1.05, 3, 0.2, CREAM),
        ...SIDES.flatMap(s => [P(at(tubeZ(0.05, 0.05, 0.5, 6), s * 0.5, -0.12, 0.6), INK, METAL), P(at(tubeZ(0.03, 0.03, 0.7, 6), s * 0.14, 0.5, 0.9), INK, METAL)]),
        P(body([{ z: 0.55, w: 0.04, top: 0.44, bottom: 0.3 }, { z: 0.3, w: 0.2, top: 0.7, bottom: 0.3 }, { z: -0.1, w: 0.23, top: 0.76, bottom: 0.3 }, { z: -0.65, w: 0.06, top: 0.46, bottom: 0.3 }], { seg: 14, rings: 8 }), 0x4a5a66, GLASS),
        ...[0.28, 0.02, -0.25].map(z => P(at(new THREE.TorusGeometry(0.225, 0.02, 4, 10, Math.PI).scale(1, 1.55, 1), 0, 0.38, z), CREAM)),
        ...SIDES.map(s => Pm(at(mark('seven', 0.5, 0.5).rotateY(s * Math.PI / 2), s * 0.41, 0.02, -0.45), CREAM)),
    ], { tile: 1.6 }),
    warWing(-1), warWing(1),
    lazyLook(() => [ // fin and tailplane, on the fin's own box
        ...foil([{ at: -0.45, lead: 0.55, trail: -0.42, thick: 0.15 }, { at: 0.3, lead: 0.16, trail: -0.5, thick: 0.12 }, { at: 0.7, lead: -0.1, trail: -0.46, thick: 0.07 }, { at: 0.78, lead: -0.24, trail: -0.4, thick: 0.02 }]).map(g => P(g.rotateZ(Math.PI / 2), ([, y]) => (y > 0.4 ? INK : CREAM))),
        ...SIDES.flatMap(s => foil([{ at: 0.05, lead: 0.42, trail: -0.35, thick: 0.1 }, { at: 1.0, lead: 0.12, trail: -0.35, thick: 0.06 }, { at: 1.15, lead: -0.06, trail: -0.3, thick: 0.02 }]).map(g => P(at(side(s, g), 0, -0.36, 0), ([x]) => (Math.abs(x) > 0.85 ? INK : CREAM)))),
    ], { tile: 1.6 }),
];

// --- Ace ------------------------------------------------------------------------------------------------------------------------------
// Whites and blacks: the material's colour is the pilot's (dark red for Ace Hunt, the team's in multiplayer)
const PURE = 0xffffff, ASH = 0xc2c2c6, JET = 0x2a2a2e;
export const aceLook = lazyLook(() => {
    const skinPaint = PAINT;
    const parts = [
        P(body([{ z: 4.35, w: 0.012, top: -0.03, bottom: -0.06 }, { z: 4.0, w: 0.1, top: 0.06, bottom: -0.14 }, { z: 3.3, w: 0.24, top: 0.2, bottom: -0.28 }, { z: 2.4, w: 0.36, top: 0.34, bottom: -0.38 }, { z: 1.2, w: 0.44, top: 0.46, bottom: -0.42, n: 2.3 }, { z: -0.4, w: 0.5, top: 0.56, bottom: -0.4, n: 2.6 }, { z: -2, w: 0.5, top: 0.48, bottom: -0.34, n: 3 }, { z: -3.1, w: 0.46, top: 0.28, bottom: -0.3, n: 3.4 }], { seg: 28, rings: 28 }), ([x, , z], [, ny], k) => (z > 3.45 ? JET : k >= 5 && k <= 9 && z > 2.4 ? JET : (k === 0 || k === 14) && z > -1 ? JET : ny < -0.5 ? ASH : Math.abs(x) < 0.1 && ny > 0.6 && z < 0.8 ? JET : PURE), skinPaint),
        P(cap(ringZ(-3.1, { w: 0.46, top: 0.28, bottom: -0.3, n: 3.4 }, 28)), JET), P(at(tubeZ(0.008, 0.018, 0.55, 6), 0, -0.045, 4.55), ASH, METAL),
        P(body([{ z: 2.75, w: 0.04, top: 0.32, bottom: 0.2 }, { z: 2.3, w: 0.22, top: 0.68, bottom: 0.2 }, { z: 1.8, w: 0.27, top: 0.86, bottom: 0.2 }, { z: 1.2, w: 0.23, top: 0.8, bottom: 0.2 }, { z: 0.4, w: 0.08, top: 0.56, bottom: 0.2 }], { seg: 20, rings: 14 }), 0x5a626c, GLASS),
        P(at(new THREE.TorusGeometry(0.27, 0.022, 5, 16, Math.PI).scale(1, 2.35, 1), 0, 0.22, 1.55), JET),
        P(at(tubeZ(0.05, 0.06, 0.7, 8), -0.36, 0.28, 1.6), JET, METAL), P(at(ball(0.07), 0.12, 0.4, 2.8), JET, GLASS),
    ];
    for (const s of SIDES) {
        const add = (g, c, f = skinPaint) => parts.push(P(side(s, g), c, f)), lip = { x: 0.66, w: 0.24, top: 0.12, bottom: -0.5, n: 6, rake: -0.35 };
        add(body([{ z: 1.35, ...lip }, { z: 0.4, w: 0.27, top: 0.14, bottom: -0.5, n: 5 }, { z: -1.4, w: 0.27, top: 0.14, bottom: -0.42, n: 3 }, { z: -2.9, w: 0.12, top: 0.1, bottom: -0.3 }], { x: 0.66, seg: 20, rings: 12 }), ([, , z], [, ny]) => (z > 1.2 ? JET : ny < -0.5 ? ASH : PURE));
        const mouth = { ...lip, w: 0.2, top: 0.08, bottom: -0.46 };
        add(skin([ringZ(1.35, lip, 20), ringZ(1.35, mouth, 20)], { flip: true }), JET); add(skin([ringZ(1.35, mouth, 20), ringZ(0.7, { ...mouth, rake: 0 }, 20)], { flip: true }), 0x0b0b0d, MATT); add(cap(ringZ(0.7, { ...mouth, rake: 0 }, 20), true), 0x0b0b0d, MATT);
        // Cranked delta with black splinters on the tips, elevons, rails and missiles; canards
        for (const g of foil([{ at: 0.35, lead: 1.9, trail: -2.2, thick: 0.24 }, { at: 0.95, lead: 1.0, trail: -2.2, thick: 0.22 }, { at: 1.5, lead: 0.62, trail: -2.12, thick: 0.18 }, { at: 3.4, lead: -0.3, trail: -1.82, thick: 0.12 }, { at: 4.4, lead: -0.72, trail: -1.68, thick: 0.08 }, { at: 5.12, lead: -1.05, trail: -1.58, thick: 0.05 }])) add(at(g, 0, -0.06, 0), ([x, , z], [, ny]) => { const a = Math.abs(x); return a > 4.4 ? JET : ny < -0.4 ? ASH : a > 3.4 ? PURE : a > 2.7 ? JET : PURE; });
        add(boxAt(3.3, 0.012, 0.03, 2.9, 0.02, -1.5).rotateY(0), JET, PLAIN);
        for (const g of foil([{ at: 0.4, lead: 2.75, trail: 1.9, thick: 0.09 }, { at: 1.4, lead: 2.1, trail: 1.74, thick: 0.05 }, { at: 1.52, lead: 1.98, trail: 1.74, thick: 0.02 }])) add(at(g, 0, 0.13, 0), ([x]) => (Math.abs(x) > 1.05 ? JET : PURE));
        add(at(tubeZ(0.045, 0.045, 1.4, 8), 5.18, -0.06, -0.95), JET); parts.push(...rocket(s * 5.18, -0.17, -0.75, 1.3, 0.055, PURE, JET));
        add(boxAt(0.05, 0.16, 0.7, 2.6, -0.2, -0.7), ASH); parts.push(...rocket(s * 2.6, -0.33, -0.55, 1.6, 0.075, PURE, JET));
        // Outward-leaning fins with a skull, tailplanes, twin pipes
        const lean = g => at(g.rotateZ(Math.PI / 2 - 0.3), 0.58, 0.18, 0);
        for (const g of foil([{ at: 0, lead: -1.3, trail: -3.0, thick: 0.12 }, { at: 0.25, lead: -1.65, trail: -3.05, thick: 0.1 }, { at: 1.65, lead: -2.45, trail: -3.15, thick: 0.05 }, { at: 1.8, lead: -2.68, trail: -3.12, thick: 0.02 }])) add(lean(g), ([, y]) => (y > 1.45 ? JET : PURE));
        parts.push(Pm(at(mark('skull', 0.62, 0.62).rotateY(s * Math.PI / 2).rotateZ(-s * 0.3), s * 0.92, 0.98, -2.68), PURE));
        for (const g of foil([{ at: 0.45, lead: -2.1, trail: -3.1, thick: 0.08 }, { at: 1.95, lead: -2.75, trail: -3.2, thick: 0.04 }, { at: 2.1, lead: -2.95, trail: -3.2, thick: 0.015 }])) add(at(g, 0, -0.02, 0), ([x]) => (Math.abs(x) > 1.6 ? JET : ASH));
        parts.push(...jetPipe(s * 0.27, -0.02, -3.05, 0.25, 0.55, 0xffb070));
        add(at(ball(0.035, 1, 1, 2), 5.22, -0.06, -0.25), PURE, LAMP);
        parts.push(Pm(at(mark('ninetynine', 0.62, 0.62).rotateX(-Math.PI / 2), s * 2.05, 0.045, -0.75), PURE));
    }
    return parts;
}, { tile: 1.5 });
