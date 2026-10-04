/**
 * Pilot cosmetics on a plane (PROF-04, D-05, D-07). Paints are baked palette variants of the player airframe
 * (entities/models.js playerPlaneGeos — the same shapes, so collision boxes never change and no gameplay number does);
 * decals are small flat baked emblems on the fin (the shark mouth on the nose); the team band is white wing-tip and fin
 * stripes tinted by a team colour; trails colour the wing trails.
 *   paintGeos(id)          the paint's four pieces [fuselage, wingL, wingR, tail] (factory: the default geometries)
 *   decalMesh(id, mat?)    a new mesh of the decal's shared geometry, or null for 'none'
 *   bandMesh(color)        a new mesh of the shared band geometry in a team colour (one material per colour)
 *   buildPaintedPlane(pilot, { band })  a Group: the paint's pieces (one shared untinted material), decal, band —
 *                          the Hangar preview, and other players' planes in multiplayer (03-10)
 *   applyOwnCosmetics()    dress the player's own plane in the career's choice (paint, decal, trail)
 * Nothing three.js is built at module load: every geometry or material draws Math.random for its uuid, and
 * Math.random is the seeded map stream (debug/seed-random.js) — a paint built before the world would move the map.
 * The own plane is dressed one animation frame after worldReady, so every synchronous worldReady listener (map
 * picker, terrain map, multiplayer manifest and flag) runs first; the default look builds nothing.
 */
import { COSMETICS } from '../career/catalog.js';
import { careerView } from '../career/career.js';
import { onHook } from '../game/hooks.js';
import { bake, kitMaterial, part, profile } from '../core/meshkit.js';
import { markShared } from '../core/utils.js';
import { playerFuselageGeo, playerPlaneGeos, playerTailGeo, playerWingGeo } from '../entities/models.js';
import { _planeMaterials, corePlaneComponents, plane } from './plane.js';
import { setTrailColor, wingTrailL, wingTrailR } from './wingTrails.js';

const findItem = (kind, id) => COSMETICS[kind].find(i => i.id === id) ?? COSMETICS[kind][0];

/** The four airframe pieces in a paint, in corePlaneComponents order; unknown ids fall back to the factory paint. */
export function paintGeos(paintId) {
    const paint = findItem('paint', paintId);
    if (paint.id === 'factory') return [playerFuselageGeo, playerWingGeo(-1), playerWingGeo(1), playerTailGeo];
    const g = playerPlaneGeos(paint.palette);
    return [g.fuselage, g.wingL, g.wingR, g.tail];
}

// --- Decals: flat emblems in a 2-D frame (u forward, v up, about ±1), placed on both sides of the fin ---
const circle = (r, n = 14, cu = 0, cv = 0) => Array.from({ length: n }, (_, i) => [cu + r * Math.cos((i / n) * Math.PI * 2), cv + r * Math.sin((i / n) * Math.PI * 2)]);
const starPts = (ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro; return [r * Math.cos(a), r * Math.sin(a)]; });
const scalePts = (pts, k) => pts.map(([u, v]) => [u * k, v * k]);
const BOLT = scalePts([[-0.1, 1], [0.5, 1], [0.1, 0.15], [0.45, 0.15], [-0.45, -1], [-0.05, -0.1], [-0.45, -0.1]], 0.8);
const SKULL = [...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [0.6 * Math.cos(a), 0.2 + 0.6 * Math.sin(a)]; }),
    [-0.45, -0.2], [-0.3, -0.25], [-0.3, -0.55], [0.3, -0.55], [0.3, -0.25], [0.45, -0.2]];
const BONE = [[-0.9, -0.09], [0.9, -0.09], [0.9, 0.09], [-0.9, 0.09]];
const rot = (pts, a) => pts.map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]);
const EAGLE = [[0, 0.55], [0.12, 0.42], [0.1, 0.25], [0.45, 0.4], [1, 0.55], [0.8, 0.3], [0.95, 0.2], [0.7, 0.05], [0.8, -0.05], [0.35, -0.05],
    [0.2, -0.3], [0.25, -0.6], [0, -0.45], [-0.25, -0.6], [-0.2, -0.3], [-0.35, -0.05], [-0.8, -0.05], [-0.7, 0.05], [-0.95, 0.2], [-0.8, 0.3],
    [-1, 0.55], [-0.45, 0.4], [-0.1, 0.25], [-0.12, 0.42]];
const MOUTH_TOP = [[-1, 0], [-0.5, 0.25], [0.1, 0.42], [0.7, 0.45], [1, 0.28]], MOUTH_BOTTOM = [[1, -0.28], [0.7, -0.4], [0.1, -0.4], [-0.5, -0.25]];
const edgeV = (edge, u) => { // v of a polyline edge (sorted by u either way) at u
    const pts = [...edge].sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0); }
    return pts[pts.length - 1][1];
};
const teeth = (edge, dir) => [-0.3, 0, 0.3, 0.6].map(u => {
    const v = edgeV(edge, u) - dir * 0.03;
    return [[u - 0.13, v], [u + 0.13, v], [u, v - dir * 0.22]];
});
// layers: [points, colour, holes?, depth?] — depth (default: the layer's index) sets how far out it sits, so
// a layer over another is a hair further out and never z-fights; side-by-side layers can share a depth
const FIN = { z: -2.1, y: 0.95, x: 0.078 }; // the fin's flat side at x ±0.07, its widest clear area (models.js playerTailParts)
const NOSE = { z: 2.1, y: -0.02, x: 0.483 }; // the fuselage's flat side at x ±0.475, ahead of the intakes
const DECALS = {
    roundel: { at: FIN, size: 0.32, layers: [[circle(1), 0x1f3f8f, [circle(0.66)]], [circle(0.66), 0xf0f0f0, [circle(0.33)]], [circle(0.33), 0xc0202a]] },
    star: { at: FIN, size: 0.32, layers: [[circle(1), 0x1a3570, [starPts(0.85, 0.34)]], [starPts(0.85, 0.34), 0xf2f2f2]] },
    lightning: { at: FIN, size: 0.32, layers: [[circle(1), 0x202020, [BOLT]], [BOLT, 0xf5c518]] },
    shark_mouth: {
        at: NOSE, size: 0.55, layers: [
            [[...MOUTH_TOP, ...MOUTH_BOTTOM], 0x7a0c0c, null, 0],
            [circle(0.13, 10, -0.5, 0.5), 0xf2f2f2, null, 0],
            ...teeth(MOUTH_TOP, 1).map(t => [t, 0xf2f2f2, null, 1]), ...teeth(MOUTH_BOTTOM, -1).map(t => [t, 0xf2f2f2, null, 1]),
            [circle(0.07, 8, -0.48, 0.5), 0x111111, null, 1],
        ],
    },
    skull: {
        at: FIN, size: 0.32, layers: [
            [circle(1), 0x161616],
            [rot(BONE, Math.PI / 4), 0xe8e4d8, null, 1], [rot(BONE, -Math.PI / 4), 0xe8e4d8, null, 1],
            [SKULL, 0xf2efe6, [circle(0.16, 8, -0.25, 0.12), circle(0.16, 8, 0.25, 0.12), [[0, -0.05], [-0.08, -0.2], [0.08, -0.2]]], 2],
        ],
    },
    eagle: { at: FIN, size: 0.3, layers: [[EAGLE, 0xd8a520]] },
};
const LAYER_GAP = 0.008; // between stacked layers: no z-fighting at the chase camera's range (near plane 0.5)

/** One flat layer on side s (+1 right, faces +X; -1 left, faces -X); u maps to +Z on both sides. */
function emblemPart(pts, color, holes, s, at, size, k) {
    const flip = p => (s > 0 ? p.map(([u, v]) => [-u, v]) : p); // rotateY(+90°) sends shape x to -z: pre-mirror
    const shape = new THREE.Shape(flip(pts).map(([u, v]) => new THREE.Vector2(u, v)));
    for (const h of holes ?? []) shape.holes.push(new THREE.Path(flip(h).map(([u, v]) => new THREE.Vector2(u, v))));
    return part(new THREE.ShapeGeometry(shape, 1), color, { x: s * (at.x + k * LAYER_GAP), y: at.y, z: at.z, ry: s * Math.PI / 2, s: size });
}
const decalGeos = new Map(); // id → geometry (made on first use, after worldReady)
function decalGeo(id) {
    const d = DECALS[id];
    if (!d) return null;
    if (!decalGeos.has(id)) {
        const parts = [-1, 1].flatMap(s => d.layers.map(([pts, color, holes, depth], i) => emblemPart(pts, color, holes, s, d.at, d.size, depth ?? i)));
        decalGeos.set(id, markShared(bake(parts)));
    }
    return decalGeos.get(id);
}
/** A new mesh of the decal's shared geometry ('none' or unknown → null); `material` defaults to the shared paint material. */
export function decalMesh(decalId, material = paintMaterial()) {
    const geo = decalGeo(decalId);
    if (!geo) return null;
    const m = new THREE.Mesh(geo, material);
    m.name = 'decal';
    return m;
}

// --- Team band (D-07): white chordwise stripes round both wing tips and the fin top, tinted by a team colour ---
const wingLead = x => 1.15 + ((0.2 - 1.15) * (x - 0.45)) / 5.45, wingTrail = x => -1.35 + ((-0.55 + 1.35) * (x - 0.45)) / 5.45; // models.js wing edges
let bandGeo = null;
const bandMats = new Map(); // colour → material
function buildBandGeo() {
    const x0 = 4.55, x1 = 5.35, e = 0.02; // inboard of the missile rail and tip cap; a hair outside the wing's skin
    const stripe = s => {
        const pts = [[x0, wingLead(x0) + e], [x1, wingLead(x1) + e], [x1, wingTrail(x1) - e], [x0, wingTrail(x0) - e]].map(([x, z]) => [s * x, -z]);
        return part(profile(pts, 0.19), 0xffffff, { y: -0.12, rx: -Math.PI / 2 }); // the wing is 0.16 thick, centred on y -0.12
    };
    const fin = part(profile([[-1.78, 1.35], [-1.91, 1.6], [-2.65, 1.6], [-2.625, 1.35]], 0.17), 0xffffff, { ry: -Math.PI / 2 }); // fin: 0.14 thick
    return markShared(bake([stripe(-1), stripe(1), fin]));
}
/** A new mesh of the shared band geometry, tinted `color` (the kit material multiplies the white vertex colour). */
export function bandMesh(color) {
    bandGeo ??= buildBandGeo();
    if (!bandMats.has(color)) bandMats.set(color, markShared(kitMaterial({ color, metalness: 0.25, roughness: 0.6 })));
    const m = new THREE.Mesh(bandGeo, bandMats.get(color));
    m.name = 'band';
    return m;
}

// --- A whole painted plane (preview, remote planes) ---
let paintMat = null;
/** The shared untinted material for painted planes and decals (vertex colours carry the paint). */
export function paintMaterial() { return (paintMat ??= markShared(kitMaterial({ metalness: 0.25, roughness: 0.6 }))); }
/** pilot: { paint, decal } (other fields ignored); band: a team colour, or null for none. */
export function buildPaintedPlane(pilot, { band = null } = {}) {
    const g = new THREE.Group(), mat = paintMaterial();
    for (const geo of paintGeos(pilot?.paint)) g.add(new THREE.Mesh(geo, mat));
    const decal = decalMesh(pilot?.decal, mat);
    if (decal) g.add(decal);
    if (band !== null && band !== undefined) g.add(bandMesh(band));
    return g;
}

// --- The own plane ---
let ownDecal = null, ownTrail; // the decal mesh on the plane; the trail id last applied (undefined: none yet)
/** Dress the player's own plane in the career's saved look: paint (geometry swap: same shape, same collision boxes), decal, trail. */
export function applyOwnCosmetics() {
    const { cosmetics } = careerView();
    const geos = paintGeos(cosmetics.paint);
    corePlaneComponents.forEach((m, i) => { m.geometry = geos[i]; });
    if (ownDecal?.userData.decal !== cosmetics.decal) {
        if (ownDecal) plane.remove(ownDecal);
        ownDecal = decalMesh(cosmetics.decal, _planeMaterials[0]); // the plane's material: it blinks with the plane when hit
        if (ownDecal) { ownDecal.userData.decal = cosmetics.decal; plane.add(ownDecal); }
    }
    if (ownTrail !== cosmetics.trail) { // a new choice sets the trails; otherwise N's toggle stands
        ownTrail = cosmetics.trail;
        const color = findItem('trail', cosmetics.trail).color;
        setTrailColor(color);
        wingTrailL.pts.visible = wingTrailR.pts.visible = !!color;
    }
}

onHook('worldReady', () => requestAnimationFrame(applyOwnCosmetics));
