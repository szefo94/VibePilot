/**
 * The player's fighter: a two-seat, twin-tail, swing-wing naval interceptor in the manner of the 1980s carrier jets.
 *
 * Smooth skins (core/loft.js) instead of the faceted kit of entities/models.js, in six pieces so the moving parts can move:
 *   PIECES = [body, left wing, right wing, left tailplane, right tailplane, canopy glass]
 * Each is authored round its own hinge (PIVOTS). Only how the plane LOOKS is here: what it collides with is the set of
 * four boxes in player/plane.js, which this model neither reads nor changes.
 *
 *   fighterGeos(palette)            the six geometries in a paint [body, trim, accent, dark]; paints share every buffer but the colours
 *   fighterMaterial() / glassMaterial()   new materials: panel lines and a sky reflection on a standard material
 *   buildFighter(geos, skin, glass) a Group of the six pieces, hinged, at rest
 *   noseSide(y, z)                  half width of the nose there (decals follow it)
 *   FIN                             where the outer face of a tail fin is (decals, team bands)
 *
 * Everything is made inside offSeed(): a look never moves the seeded map (core/offSeed.js).
 * Coordinates: +Z forward, +Y up, and so +X is the pilot's LEFT; `s` is the side, -1 or 1.
 */
import { body, cap, curve, foil, ringZ, skin } from '../core/loft.js';
import { offSeed } from '../core/offSeed.js';
import { quality } from '../core/quality.js';
import { markShared } from '../core/utils.js';

// Colours: a palette slot, or a fixed colour
const BODY = 0, TRIM = 1, ACCENT = 2, DARK = 3;
const STEEL = 0x6d7075, STEEL_D = 0x46494e, SOOT = 0x17181b, INTAKE = 0x0c0e11, MISSILE = 0xe4e4de, SEEKER = 0x3a3c40, HELMET = 0xf1f1ec, VISOR = 0x0e1116, SEAT = 0x2b2d2a, SUIT = 0x57603f;
const STRIP = 0xa3b765, RED = 0xff2a1e, GREEN = 0x22ff66, WHITE = 0xffffff;
// Finishes: how much sky it reflects, roughness, how much it glows by itself
const PAINT = [0.3, 0.5, 0], MATT = [0.04, 0.9, 0], METAL = [0.55, 0.35, 0], GLASS = [0.95, 0.08, 0], LAMP = [0, 0.6, 0.9], GLOW = [0, 0.8, 0.3];

// --- The airframe's lines -----------------------------------------------------------------------------------------------
const HULL = [
    { z: 5.7, w: 0.015, top: -0.12, bottom: -0.15 }, { z: 5.45, w: 0.1, top: -0.03, bottom: -0.25 }, { z: 5.0, w: 0.215, top: 0.09, bottom: -0.37 },
    { z: 4.3, w: 0.335, top: 0.22, bottom: -0.49 }, { z: 3.5, w: 0.425, top: 0.34, bottom: -0.57, n: 2.1 }, { z: 2.6, w: 0.48, top: 0.4, bottom: -0.6, n: 2.2 },
    { z: 1.6, w: 0.5, top: 0.46, bottom: -0.58, n: 2.3 }, { z: 0.7, w: 0.5, top: 0.6, bottom: -0.45, n: 2.2 }, { z: -0.6, w: 0.52, top: 0.56, bottom: -0.3, n: 2.2 },
    { z: -2.2, w: 0.52, top: 0.4, bottom: -0.18, n: 2.4 }, { z: -3.6, w: 0.44, top: 0.24, bottom: -0.08, n: 3 }, { z: -4.75, w: 0.34, top: 0.12, bottom: 0.0, n: 4 },
];
const hullAt = key => curve([...HULL].reverse().map(s => [s.z, s[key] ?? 2]));
const hullW = hullAt('w'), hullTop = hullAt('top'), hullBottom = hullAt('bottom'), hullN = hullAt('n');
/** Half width of the forward fuselage at height y, station z. */
export function noseSide(y, z) {
    const h = (hullTop(z) - hullBottom(z)) / 2, v = Math.min(1, Math.abs(y - (hullTop(z) + hullBottom(z)) / 2) / h), n = hullN(z);
    return hullW(z) * (1 - v ** n) ** (1 / n);
}

const ENGINE_X = 1.02, NOZZLE_Y = -0.13;
const NACELLE = [
    { z: 2.05, w: 0.37, top: 0.17, bottom: -0.74, n: 9, rake: 0.42 }, { z: 1.4, w: 0.39, top: 0.2, bottom: -0.76, n: 8, rake: 0.3 },
    { z: 0.2, w: 0.43, top: 0.23, bottom: -0.76, n: 6 }, { z: -1.4, w: 0.47, top: 0.28, bottom: -0.7, n: 3.4 }, { z: -2.9, w: 0.47, top: 0.31, bottom: -0.6, n: 2.4 },
    { z: -4.3, w: 0.4, top: 0.27, bottom: -0.53 },
];
const CANOPY = [
    { z: 3.78, w: 0.04, top: 0.33 }, { z: 3.5, w: 0.2, top: 0.5 }, { z: 3.1, w: 0.3, top: 0.76 }, { z: 2.5, w: 0.35, top: 0.95 }, { z: 1.9, w: 0.355, top: 0.99 },
    { z: 1.3, w: 0.32, top: 0.92 }, { z: 0.75, w: 0.2, top: 0.72 }, { z: 0.45, w: 0.06, top: 0.6 },
].map(s => ({ ...s, bottom: 0.18, n: 2.1 }));
const canopyAt = key => curve([...CANOPY].reverse().map(s => [s.z, s[key]]));
const canopyW = canopyAt('w'), canopyTop = canopyAt('top');

const FIN_ROOT = { x: 1.12, y: 0.16 }, CANT = 0.12; // fins lean outward
/** A tail fin's outer face: `up` the fin from its root and at `z`, `half` out of its middle plane; it leans by `cant` about `root`. */
export const FIN = Object.freeze({ root: Object.freeze(FIN_ROOT), cant: CANT, half: 0.062, up: 0.95, z: -3.15 });
/** The hinges of the six pieces: the wings swing about Y, the tailplanes turn about X. */
export const PIVOTS = Object.freeze([[0, 0, 0], [-2.15, 0.1, 0], [2.15, 0.1, 0], [-1.42, -0.08, -3.95], [1.42, -0.08, -3.95], [0, 0, 0]].map(Object.freeze));
/** Wing tip in its wing's own frame (side 1; mirror x), and the spot under each glove the missiles hang from. */
export const WING_TIP = Object.freeze([3.85, 0, -0.75]);
/** The three pairs of missiles under the plane (side 1; mirror x), in the order they are fired: glove, rail, belly. */
export const MISSILE_PAIRS = Object.freeze([[1.98, -0.52, 0.35], [2.3, -0.14, 0.45], [0.24, -0.62, -0.5]].map(Object.freeze));
/** Where the two jet pipes end. */
export const NOZZLES = Object.freeze([-1, 1].map(s => Object.freeze([s * ENGINE_X, NOZZLE_Y, -4.95])));

// --- Parts: { geo, color, finish }, color a value or a function of a face's centre, normal and place round its skin ------------------------------
const P = (geo, color, finish = PAINT) => ({ geo, color, finish });
const mirror = g => { // to the other side, faces turned back the right way round
    g.scale(-1, 1, 1);
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; }
    g.computeVertexNormals();
    return g;
};
const side = (s, g) => (s < 0 ? mirror(g) : g);
const at = (g, x, y, z) => g.translate(x, y, z);
const tubeZ = (r0, r1, len, seg = 14) => new THREE.CylinderGeometry(r0, r1, len, seg).rotateX(Math.PI / 2); // r0 at the front
const boxAt = (w, h, d, x, y, z) => at(new THREE.BoxGeometry(w, h, d), x, y, z);
const under = c => (p, n) => (n[1] < -0.35 ? TRIM : c); // light grey belly

function missile(x, y, z, len, r, fins) {
    const parts = [
        P(at(tubeZ(r, r, len * 0.86, 12), x, y, z - len * 0.02), MISSILE),
        ...[0.27, -0.2].map(k => P(at(tubeZ(r * 1.02, r * 1.02, len * 0.02, 12), x, y, z + len * k), k > 0 ? 0xc9a227 : 0x7a4a2a)),
        P(at(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2.6, 1).rotateX(Math.PI / 2), x, y, z + len * 0.41), SEEKER, METAL),
        P(at(tubeZ(r * 0.8, r * 0.7, len * 0.06, 12), x, y, z - len * 0.47), SOOT, MATT),
    ];
    for (const [fz, span, chord] of fins) for (let k = 0; k < 4; k++) parts.push(P(at(new THREE.BoxGeometry(span * 2 + r * 2, 0.018, chord).rotateZ(Math.PI / 4 + k * Math.PI / 2), x, y, z + fz * len), MISSILE));
    return parts;
}

function pilot(z, helmet) {
    return [
        P(boxAt(0.3, 0.5, 0.09, 0, 0.52, z - 0.24), SEAT, MATT), P(boxAt(0.2, 0.12, 0.13, 0, 0.78, z - 0.22), 0x8a2f25, MATT), // seat, headrest
        P(at(new THREE.SphereGeometry(0.17, 12, 8).scale(1, 1.1, 0.75), 0, 0.42, z - 0.06), SUIT, MATT),
        P(at(new THREE.SphereGeometry(0.115, 16, 12), 0, 0.66, z), helmet, PAINT),
        P(at(new THREE.SphereGeometry(0.119, 14, 6, 0, Math.PI, 1.1, 0.75), 0, 0.665, z + 0.004), VISOR, GLASS),
        P(at(new THREE.BoxGeometry(0.09, 0.08, 0.08), 0, 0.59, z + 0.1), SEAT, MATT), // oxygen mask
    ];
}

function bodyParts() {
    const hullColor = ([, , z], [, ny], k) => { // k: which of the 32 strips round the hull, from the left side up and over
        if (z > 4.95) return z > 5.5 ? DARK : TRIM;                       // radome
        if (z > 3.45 && k >= 6 && k <= 9) return DARK;                     // anti-glare panel
        if (z > 0.75 && z < 3.45 && k >= 5 && k <= 10) return SEAT;       // cockpit floor
        if (z > 1.7 && (k === 0 || k === 15)) return ACCENT;              // cheat line
        return ny < -0.35 ? TRIM : BODY;
    };
    const parts = [
        P(body(HULL, { seg: 32, rings: 44 }), hullColor),
        P(cap(ringZ(-4.75, HULL[HULL.length - 1], 32)), STEEL_D),
        P(at(tubeZ(0.008, 0.02, 0.5, 6), 0, -0.135, 5.88), STEEL, METAL),                                     // pitot
        // Chin sensor pod, belly blades, spine antenna, tail hook
        P(at(new THREE.SphereGeometry(0.1, 12, 8).scale(1, 1, 2.6), 0, -0.6, 4.05), DARK),
        P(at(new THREE.SphereGeometry(0.075, 12, 8), 0, -0.6, 4.27), VISOR, GLASS),
        P(boxAt(0.02, 0.16, 0.2, 0, 0.64, 0.1), DARK), P(boxAt(0.02, 0.14, 0.18, 0, -0.62, 1.9), DARK),
        P(at(tubeZ(0.028, 0.028, 1.3, 8), 0, -0.12, -4.0), p => (Math.floor((p[2] + 8) * 5) % 2 ? 0x1b1b1b : 0xe8e8e8)),
        P(at(new THREE.SphereGeometry(0.035, 8, 6), 0, 0.1, -4.78), WHITE, LAMP),
        // Instrument coamings and the two crew
        P(at(new THREE.SphereGeometry(0.24, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1.2), 0, 0.36, 3.1), SEAT, MATT),
        P(at(new THREE.SphereGeometry(0.22, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 0.9), 0, 0.42, 1.95), SEAT, MATT),
        ...pilot(2.6, HELMET), ...pilot(1.45, ACCENT),
    ];
    // Canopy frame: bows and the sill
    const bow = (z0, d) => skin([z0, z0 - d].map(z => ringZ(z, { w: canopyW(z) + 0.012, top: canopyTop(z) + 0.012, bottom: 0.18, n: 2.1 }, 40).slice(0, 21)), { closed: false });
    for (const [z, d] of [[3.2, 0.07], [2.08, 0.08], [0.98, 0.09]]) parts.push(P(bow(z, d), DARK));

    for (const s of [-1, 1]) {
        const x = ENGINE_X;
        // Nacelle, its lip, the duct behind it, and the jet pipe
        const add = (g, c, f) => parts.push(P(side(s, g), c, f));
        add(body(NACELLE, { x, seg: 36, rings: 20 }), ([, y, z], [, ny]) => (z < -3.95 ? STEEL : ny < -0.35 ? TRIM : z > 1.93 ? ACCENT : y > -0.9 ? BODY : TRIM));
        const lip = NACELLE[0], inner = { ...lip, x, w: 0.33, top: 0.13, bottom: -0.7 };
        add(skin([ringZ(lip.z, { ...lip, x }, 36), ringZ(lip.z, inner, 36)], { flip: true }), STEEL_D);
        add(skin([ringZ(lip.z, inner, 36), ringZ(1.2, { ...inner, w: 0.31, rake: 0, n: 5 }, 36), ringZ(0.5, { x, w: 0.28, top: 0.02, bottom: -0.55 }, 36)], { flip: true }), (p) => (p[2] > 1.65 ? STEEL_D : INTAKE), MATT);
        add(cap(ringZ(0.5, { x, w: 0.28, top: 0.02, bottom: -0.55 }, 36), true), INTAKE, MATT);
        const pipe = (z, r) => ringZ(z, { x, w: r, top: NOZZLE_Y + r, bottom: NOZZLE_Y - r }, 36);
        add(skin([pipe(-4.3, 0.4), pipe(-4.42, 0.405)]), STEEL_D, METAL);
        add(skin([pipe(-4.42, 0.39), pipe(-4.65, 0.365), pipe(-4.95, 0.3)]), (p) => { // petals
            const k = Math.floor(((Math.atan2(p[1] - NOZZLE_Y, Math.abs(p[0]) - x) / Math.PI + 1) / 2) * 36);
            return k % 3 === 0 ? SOOT : p[2] < -4.8 ? STEEL_D : STEEL;
        }, METAL);
        add(skin([pipe(-4.95, 0.3), pipe(-4.95, 0.275), pipe(-4.7, 0.3), pipe(-4.35, 0.26)]), SOOT, MATT);
        add(cap(pipe(-4.35, 0.26)), 0x51302a, MATT);
        // Glove: the fixed inner wing the outer panels slide into, and the flat deck between the engines
        for (const g of foil([
            { at: 0, lead: 1.6, trail: -4.3, thick: 0.34, lift: 0.1 }, { at: 0.8, lead: 1.75, trail: -4.25, thick: 0.38, lift: 0.1 },
            { at: 1.0, lead: 1.95, trail: -4.2, thick: 0.38, lift: 0.1 }, { at: 1.5, lead: 1.42, trail: -3.6, thick: 0.36, lift: 0.1 },
            { at: 2.1, lead: 0.86, trail: -2.0, thick: 0.29, lift: 0.1 }, { at: 2.5, lead: 0.5, trail: -1.25, thick: 0.24, lift: 0.1 }, { at: 2.58, lead: 0.3, trail: -1.1, thick: 0.15, lift: 0.1 },
        ])) add(g, under(BODY));
        // Fins, lit by a formation strip
        const lean = g => at(g.rotateZ(Math.PI / 2 - CANT), FIN_ROOT.x, FIN_ROOT.y, 0); // foil() builds along +X: stand it up
        for (const g of foil([
            { at: 0, lead: -1.75, trail: -4.05, thick: 0.15 }, { at: 0.5, lead: -2.25, trail: -4.12, thick: 0.13 }, { at: 1.95, lead: -3.4, trail: -4.32, thick: 0.09 },
            { at: 2.14, lead: -3.6, trail: -4.34, thick: 0.08 }, { at: 2.2, lead: -3.78, trail: -4.32, thick: 0.03 },
        ])) add(lean(g), ([, y]) => (y > 1.98 ? TRIM : ACCENT));
        add(lean(boxAt(0.045, 0.125, 0.45, 1.5, 0, -3.3)), STRIP, GLOW);
        // Ventral fin, side strips, gun port, belly missile
        for (const g of foil([{ at: 0, lead: -2.5, trail: -3.9, thick: 0.08 }, { at: 0.5, lead: -3.0, trail: -3.85, thick: 0.05 }])) add(at(g.rotateZ(-Math.PI / 2 + 0.16), 1.22, -0.5, 0), TRIM);
        add(skin([4.12, 3.95, 3.78, 3.6].map(z => [0.03, 0.075].map(y => [noseSide(y, z) + 0.005, y, z])), { closed: false }), STRIP, GLOW);
        // The glove pylon and what hangs from it
        add(boxAt(0.09, 0.4, 1.0, 1.98, -0.2, 0.3), BODY);
        add(boxAt(0.22, 0.05, 0.6, 2.13, -0.12, 0.35), DARK);
    }
    parts.push(P(at(new THREE.SphereGeometry(0.06, 10, 6).scale(0.5, 1, 3), noseSide(-0.3, 3.35), -0.3, 3.35), SOOT, MATT)); // the gun, on the left cheek
    // The missiles come last, the first to be fired at the very end: drawing less of the geometry takes them off (player/stores.js)
    const SHAPES = [[2.3, 0.105, [[0.12, 0.17, 0.16], [-0.38, 0.16, 0.22]]], [1.75, 0.065, [[0.3, 0.13, 0.12], [-0.4, 0.15, 0.2]]], [2.5, 0.15, [[-0.05, 0.14, 0.5], [-0.42, 0.13, 0.2]]]];
    for (let k = MISSILE_PAIRS.length - 1; k >= 0; k--) {
        const [x, y, z] = MISSILE_PAIRS[k], from = parts.length;
        for (const s of [-1, 1]) parts.push(...missile(s * x, y, z, ...SHAPES[k]));
        parts[from].stores = true; // assemble() notes where each pair begins
    }
    return parts;
}

function wingParts(s) { // round the wing's hinge; spread
    const parts = [];
    for (const g of foil([
        { at: -0.75, lead: 0.55, trail: -1.0, thick: 0.1 }, { at: 0.1, lead: 0.66, trail: -1.12, thick: 0.15 }, { at: 1.6, lead: 0.24, trail: -1.12, thick: 0.13 },
        { at: 3.5, lead: -0.32, trail: -1.13, thick: 0.085 }, { at: 3.74, lead: -0.42, trail: -1.12, thick: 0.07 }, { at: 3.85, lead: -0.6, trail: -1.06, thick: 0.03 },
    ])) parts.push(P(side(s, g), ([x], [, ny]) => (Math.abs(x) > 3.5 ? ACCENT : ny < -0.35 ? TRIM : BODY)));
    parts.push(P(side(s, at(new THREE.SphereGeometry(0.045, 8, 6).scale(1, 0.8, 2.4), 3.8, 0.0, -0.52)), s > 0 ? RED : GREEN, LAMP)); // red on the pilot's left, green on the right
    parts.push(P(side(s, boxAt(0.5, 0.012, 0.05, 3.2, 0.048, -0.42)), STRIP, GLOW));
    return parts;
}

function tailplaneParts(s) {
    return foil([
        { at: -0.05, lead: 0.85, trail: -0.62, thick: 0.1 }, { at: 0.35, lead: 0.62, trail: -0.72, thick: 0.1 }, { at: 1.75, lead: -0.5, trail: -1.06, thick: 0.055 }, { at: 1.88, lead: -0.72, trail: -1.08, thick: 0.02 },
    ]).map(g => P(side(s, g), ([x], [, ny]) => (Math.abs(x) > 1.5 ? ACCENT : ny < -0.35 ? TRIM : BODY)));
}

/** White bands round both wings and both fins, a hair outside their skin (wings spread), for team colours. */
export function bandParts() {
    const wing = x => { const lead = x < 1.6 ? 0.24 : 0.24 - ((x - 1.6) * 0.56) / 1.9; return { at: x, lead: lead + 0.03, trail: -1.16, thick: 0.155 - (x - 1.6) * 0.0237 }; };
    const fin = h => ({ at: h, lead: -2.25 - (h - 0.5) * 0.793 + 0.03, trail: -4.12 - (h - 0.5) * 0.138 - 0.03, thick: 0.155 - (h - 0.5) * 0.0276 });
    return [-1, 1].flatMap(s => [
        ...foil([wing(2.3), wing(3.1)]).map(g => side(s, at(g, PIVOTS[2][0], PIVOTS[2][1], 0))),
        ...foil([fin(1.63), fin(1.88)]).map(g => side(s, at(g.rotateZ(Math.PI / 2 - CANT), FIN_ROOT.x, FIN_ROOT.y, 0))),
    ]);
}

const glassParts = () => [P(body(CANOPY, { seg: 32, rings: 22 }), 0x2a2c22, GLASS)];

// --- Panel map: one grey picture of the airframe from above and from both sides, 50 % grey where nothing is drawn -------------
// Top view: nose up, x from 6.3 (left) to −6.3; below it the two side views, nose left and nose right.
const MAP = 2048, U = 108; // picture size and pixels per unit, at full size
const TOP_H = Math.round(11.4 * U), SIDE_H = Math.round(3.6 * U);
const topXY = (x, z) => [(6.3 - x) * U, (6.1 - z) * U];
const sideXY = (s, y, z) => [s > 0 ? (6.1 - z) * U : (z + 5.3) * U, TOP_H + (s > 0 ? 0 : SIDE_H) + (2.6 - y) * U];

function panelPicture(size) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.scale(size / MAP, size / MAP);
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, MAP, MAP);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const line = (pts, to, width = 2.2, style = 'rgba(0,0,0,0.42)') => {
        ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...to(...p)));
        ctx.lineWidth = width; ctx.strokeStyle = style; ctx.stroke();
        if (width < 3) { ctx.save(); ctx.translate(1.6, 1.6); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.stroke(); ctx.restore(); } // the lit edge of the gap
    };
    const rivets = (a, b, to, step = 0.075) => {
        const n = Math.hypot(a[0] - b[0], a[1] - b[1]) / step;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        for (let i = 0; i <= n; i++) { const [px, py] = to(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n); ctx.fillRect(px - 0.9, py - 0.9, 1.8, 1.8); }
    };
    const text = (str, [px, py], h, { turn = 0, style = 'rgba(0,0,0,0.55)', font = 'Arial, sans-serif' } = {}) => {
        ctx.save(); ctx.translate(px, py); ctx.rotate(turn); ctx.font = `bold ${h}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = style; ctx.fillText(str, 0, 0); ctx.restore();
    };
    const roundel = ([px, py], r) => { // a low-visibility star in a ring, with bars
        ctx.save(); ctx.translate(px, py); ctx.strokeStyle = ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.lineWidth = r * 0.1;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = r * (i % 2 ? 0.37 : 0.94); ctx.lineTo(q * Math.cos(a), q * Math.sin(a)); } ctx.fill();
        for (const s of [-1, 1]) ctx.strokeRect(s > 0 ? r : -r * 2, -r * 0.24, r, r * 0.48);
        ctx.restore();
    };
    const soot = (x0, y0, x1, y1, w, a) => { // a soft streak along the airflow
        const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = g; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.lineCap = 'butt';
    };
    // Paint is never even: broad, faint patches
    for (let i = 0; i < 420; i++) {
        const x = rnd() * MAP, y = rnd() * MAP, r = 25 + rnd() * 90, g = ctx.createRadialGradient(x, y, 0, x, y, r), c = rnd() < 0.55 ? '0,0,0' : '255,255,255';
        g.addColorStop(0, `rgba(${c},0.055)`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (const s of [-1, 1]) {
        const top = (x, z) => topXY(s * x, z), sideOf = (y, z) => sideXY(s, y, z);
        // Outer wing: slats, spoilers, flaps, spanwise joints (x of the wing in place: hinge 2.15 + its own)
        const lead = x => 0.66 - (x - 2.25) * 0.288, trail = -1.12;
        line([[2.3, lead(2.3) - 0.2], [5.75, lead(5.75) - 0.12]], top); line([[2.3, trail + 0.42], [5.7, trail + 0.24]], top, 2.8);
        for (const x of [2.95, 3.7, 4.45, 5.2]) { line([[x, lead(x)], [x, lead(x) - 0.17]], top); line([[x, trail], [x, trail + 0.36]], top); soot(...top(x, trail + 0.4), ...top(x, trail), 9, 0.16); }
        for (const x of [2.9, 3.5, 4.1, 4.7]) { line([[x, -0.5], [x + 0.5, -0.53], [x + 0.5, -0.72], [x, -0.7], [x, -0.5]], top, 2); }
        rivets([2.4, 0.2], [5.6, -0.55], top); rivets([2.4, -0.2], [5.6, -0.66], top);
        line([[4.9, lead(4.9) - 0.1], [4.9, trail + 0.3]], top);
        // Glove and engine deck
        line([[1.02, 1.8], [2.45, 0.42]], top); line([[2.5, 0.4], [1.62, 0.0], [1.62, -2.7]], top, 2.6); line([[0.58, 1.4], [0.58, -4.2]], top);
        for (const z of [0.9, 0.1, -0.8, -1.7, -2.6, -3.4]) { line([[0.58, z], [1.55, z]], top); rivets([0.62, z - 0.06], [1.5, z - 0.06], top); }
        line([[1.02, -1.0], [1.02, -4.1]], top); rivets([0.65, 1.2], [0.65, -4.1], top, 0.1);
        for (let i = 0; i < 6; i++) line([[0.7, 0.62 - i * 0.07], [0.95, 0.62 - i * 0.07]], top, 3.4, 'rgba(0,0,0,0.5)'); // bleed-air louvres
        soot(...top(ENGINE_X, -3.2), ...top(ENGINE_X, -1.6), 70, 0.0); soot(...top(ENGINE_X, -4.4), ...top(ENGINE_X, -2.6), 74, 0.42);
        soot(...sideOf(-0.15, -4.4), ...sideOf(-0.15, -2.6), 70, 0.4);
        // Tailplane
        line([[1.7, -3.6], [3.05, -4.55]], top); line([[1.6, -4.3], [3.1, -4.86]], top); rivets([1.7, -3.9], [2.9, -4.68], top);
        line([[2.4, -3.75], [2.4, -4.75]], top);
        // Forward fuselage, both cheeks: frames, hatches, ladder, titles
        for (const z of [4.95, 4.35, 3.6, 2.9, 2.3, 1.75, 1.2]) line([[-0.62, z], [0.45, z]], sideOf);
        line([[-0.28, 4.95], [-0.32, 1.2]], sideOf); line([[0.2, 4.35], [0.22, 1.2]], sideOf);
        for (const [y, z, h, d] of [[-0.24, 4.2, 0.26, 0.42], [-0.26, 3.4, 0.22, 0.34], [-0.26, 2.2, 0.24, 0.3]]) { line([[y, z], [y, z - d], [y + h, z - d], [y + h, z], [y, z]], sideOf, 1.8); }
        text('VIBE', sideOf(-0.22, 2.6), 21); text('107', sideOf(-0.26, 4.55), 27, { style: 'rgba(0,0,0,0.6)' });
        text('RESCUE', sideOf(0.12, 2.0), 9);
        // Nacelle side
        for (const z of [1.35, 0.5, -0.4, -1.3, -2.2, -3.1, -3.9]) { line([[-0.85, z], [0.28, z]], sideOf); rivets([-0.75, z - 0.07], [0.2, z - 0.07], sideOf); }
        line([[-0.42, 1.8], [-0.42, -4.0]], sideOf);
        roundel(sideOf(-0.24, 0.05), 26); text('NAVY', sideOf(-0.22, -1.78), 40);
        // Fin: rudder, joints, tail code
        const finZ = y => -1.75 - (y - 0.16) * 0.86;
        line([[0.4, -3.68], [2.1, -4.03]], sideOf, 3); for (const y of [0.62, 1.5, 2.0]) line([[y, finZ(y) - 0.05], [y, -4.2]], sideOf);
        rivets([0.5, -3.6], [2.05, -3.93], sideOf);
        text('VP', sideOf(1.72, -3.62), 44, { style: 'rgba(255,255,255,0.75)' });
        text('107', sideOf(0.42, -2.95), 22, { style: 'rgba(255,255,255,0.7)' });
    }
    // The spine and the nose from above, a star on the left wing, the number on the right
    for (const z of [4.95, 4.3, 0.4, -0.3, -1.1, -2.0, -2.9, -3.7]) line([[-0.5, z], [0.5, z]], topXY);
    line([[0, 5.6], [0, 3.8]], topXY, 1.6); for (const x of [-0.22, 0.22]) line([[x, 0.4], [x, -4.5]], topXY);
    roundel(topXY(4.15, -0.22), 25); text('107', topXY(-4.15, -0.24), 46);
    for (const s of [-1, 1]) text('NO STEP', topXY(s * 3.3, -0.93), 11);
    // Outside the drawn views (the corner texel is what a mesh without panel coordinates reads: plain)
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 8, 8);
    const rgba = ctx.getImageData(0, 0, size, size).data, grey = new Uint8Array(size * size);
    for (let i = 0; i < grey.length; i++) grey[i] = rgba[i * 4];
    canvas.width = canvas.height = 0; // give the picture's memory back now
    return grey;
}
let panels = null;
function panelTexture() { // one channel, a quarter of the memory of a colour picture
    if (panels) return panels;
    const size = quality().name === 'high' ? MAP : MAP / 2;
    panels = new THREE.DataTexture(panelPicture(size), size, size, THREE.RedFormat);
    panels.minFilter = THREE.LinearMipmapLinearFilter; panels.magFilter = THREE.LinearFilter; panels.generateMipmaps = true; panels.anisotropy = 8;
    panels.needsUpdate = true;
    return panels;
}

// --- Baking ---------------------------------------------------------------------------------------------------------------
/** Parts → { geometry without colours, faces: each triangle's colour (a slot or a fixed colour) }. */
function assemble(parts, pivot) {
    const pos = [], nor = [], uv = [], fin = [], faces = [], stores = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const { geo, color, finish, stores: pair } of parts) {
        if (pair) stores.push(pos.length / 3);
        const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, q = g.attributes.normal.array;
        const around = geo.userData.around, tone = []; // a skin is coloured by the quad, so no colour edge runs in teeth
        if (typeof color === 'function' && around) for (let i = 0; i < p.length; i += 18) {
            const m = [0, 1, 2].map(k => (p[i + k] + p[i + 3 + k] + p[i + 6 + k] + p[i + 9 + k] + p[i + 12 + k] + p[i + 15 + k]) / 6);
            n.set(q[i] + q[i + 3] + q[i + 6], q[i + 1] + q[i + 4] + q[i + 7], q[i + 2] + q[i + 5] + q[i + 8]).normalize();
            tone.push(color(m, [n.x, n.y, n.z], (i / 18) % around));
        }
        for (let i = 0; i < p.length; i += 9) {
            a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6);
            n.subVectors(b, a).cross(c.clone().sub(a));
            if (n.lengthSq() < 1e-14) continue; // a sliver at a tip
            n.normalize();
            const mid = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];
            faces.push(tone.length ? tone[Math.floor(i / 18)] : typeof color === 'function' ? color(mid, [n.x, n.y, n.z], -1) : color);
            const plain = finish !== PAINT; // panel lines belong on painted skin only
            for (const v of [a, b, c]) {
                pos.push(v.x, v.y, v.z);
                const x = v.x + pivot[0], y = v.y + pivot[1], z = v.z + pivot[2];
                const [px, py] = plain ? [1, 1] : Math.abs(n.y) > 0.55 ? topXY(x, z) : sideXY(n.x < 0 ? -1 : 1, y, z);
                uv.push(px / MAP, py / MAP); fin.push(...finish);
            }
            for (let k = 0; k < 9; k++) { nor.push(q[i + k]); if (k % 3 === 2) nor.push(0); }
        }
        if (g !== geo) g.dispose();
        geo.dispose();
    }
    const g = new THREE.BufferGeometry(), small = (T, max, list) => T.from(list, v => Math.round(Math.max(-1, Math.min(1, v)) * max));
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(small(Int16Array, 32767, nor), 4, true));
    g.setAttribute('panelUv', new THREE.BufferAttribute(small(Uint16Array, 65535, uv), 2, true));
    g.setAttribute('finish', new THREE.BufferAttribute(small(Uint8Array, 255, fin.flatMap((v, i) => (i % 3 === 2 ? [v, 0] : [v]))), 4, true));
    g.computeBoundingBox(); g.computeBoundingSphere();
    if (stores.length) g.userData.stores = [...stores, pos.length / 3]; // vertices to draw with 0, 1, 2, 3 pairs hanging
    return { geometry: g, faces };
}
let airframe = null; // the six pieces, uncoloured
const painted = new Map(); // palette → six geometries
export function fighterGeos(palette) {
    const key = palette.join(',');
    if (!painted.has(key)) painted.set(key, offSeed(() => {
        airframe ??= [bodyParts(), wingParts(-1), wingParts(1), tailplaneParts(-1), tailplaneParts(1), glassParts()].map((parts, i) => assemble(parts, PIVOTS[i]));
        return airframe.map(({ geometry, faces }) => {
            const g = new THREE.BufferGeometry(), rgb = new Uint8Array(faces.length * 12), c = new THREE.Color();
            for (const [name, attribute] of Object.entries(geometry.attributes)) g.setAttribute(name, attribute);
            faces.forEach((f, i) => { c.set(f <= DARK ? palette[f] : f); for (let k = 0; k < 3; k++) rgb.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 12 + k * 4); });
            g.setAttribute('color', new THREE.BufferAttribute(rgb, 4, true));
            g.boundingBox = geometry.boundingBox.clone(); g.boundingSphere = geometry.boundingSphere.clone(); g.userData.stores = geometry.userData.stores;
            return markShared(g);
        });
    }));
    return painted.get(key);
}

// --- Material: a standard one, plus the panel map and a reflection of the sky -----------------------------------------------------
// The sky is not a picture: its colours are the fog's (the horizon, set by world/sky.js) and the hemisphere light's, so it
// is right by day and by night and costs a few instructions.
function addPanelsAndSky(shader) {
    shader.uniforms.uPanels = { value: panelTexture() };
    shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 panelUv; attribute vec3 finish; varying vec2 vPanelUv; varying vec3 vFinish;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanelUv = panelUv; vFinish = finish;');
    shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uPanels; varying vec2 vPanelUv; varying vec3 vFinish;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture2D(uPanels, vPanelUv).r * 1.992;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vFinish.y > 0.0) roughnessFactor = vFinish.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFinish.z;')
        .replace('#include <opaque_fragment>', /* glsl */`
            {
                vec3 toEye = normalize(vViewPosition), up = inverseTransformDirection(reflect(-toEye, normal), viewMatrix);
                #ifdef USE_FOG
                    vec3 horizon = fogColor;
                #else
                    vec3 horizon = vec3(0.73, 0.83, 0.9);
                #endif
                vec3 ground = horizon * vec3(0.3, 0.36, 0.38);
                vec3 sky = up.y > 0.0 ? mix(horizon, horizon * vec3(0.32, 0.55, 0.88), sqrt(up.y)) : mix(horizon, ground, min(1.0, -up.y * 5.0));
                float shine = vFinish.x * (0.22 + 0.78 * pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 3.5));
                outgoingLight = mix(outgoingLight, sky, shine);
                #ifdef GLASS
                    diffuseColor.a = max(diffuseColor.a, shine);
                #endif
            }
            #include <opaque_fragment>`);
}
/** The airframe's material; one per plane that blinks by itself. Takes the same random draws as any one material. */
export function fighterMaterial() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.5 });
    m.onBeforeCompile = addPanelsAndSky;
    return m;
}
let glass = null;
/** Smoked canopy glass, shared by every plane. */
export const glassMaterial = () => (glass ??= offSeed(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.4, depthWrite: false });
    m.defines.GLASS = ''; m.onBeforeCompile = addPanelsAndSky;
    return markShared(m);
}));

/** Put the pieces on their hinges, at rest. */
export function hingePieces(meshes) { meshes.forEach((m, i) => m.position.set(...PIVOTS[i])); return meshes; }
/** A whole plane from fighterGeos() and a skin material. */
export function buildFighter(geos, skinMaterial) {
    const g = new THREE.Group();
    g.add(...hingePieces(geos.map((geo, i) => new THREE.Mesh(geo, i === 5 ? glassMaterial() : skinMaterial))));
    return g;
}
