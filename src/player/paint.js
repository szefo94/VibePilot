/**
 * Pilot cosmetics on a plane (PROF-04, D-05, D-07). Paints are baked palette variants of the player airframe
 * (entities/fighterModel.js fighterGeos — the same shapes, and the collision boxes are not the model's: no gameplay number changes);
 * decals are small flat baked emblems on the fin (the shark mouth on the nose); the team band is white wing-tip and fin
 * stripes tinted by a team colour; trails colour the wing trails.
 *   paintGeos(id)          the paint's six pieces, in corePlaneComponents order
 *   decalMesh(id, mat?)    a new mesh of the decal's shared geometry, or null for 'none'
 *   badgeMesh(id)          the decal on a round badge, a unit in radius, facing +z: for whatever has no fin (player/dress.js)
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
import { worldLoaded } from '../game/worldLoad.js';
import { bake, kitMaterial, part } from '../core/meshkit.js';
import { offSeed } from '../core/offSeed.js';
import { markShared } from '../core/utils.js';
import { bandParts, buildFighter, fighterGeos, fighterMaterial, FIN, noseSide } from '../entities/fighterModel.js';
import { craft } from './craft.js';
import { _planeMaterials, corePlaneComponents, plane } from './plane.js';
import { skyPaint } from './skyPaint.js';
import { setTrailColor, wingTrailL, wingTrailR } from './wingTrails.js';

const findItem = (kind, id) => COSMETICS[kind].find(i => i.id === id) ?? COSMETICS[kind][0];

/** The six airframe pieces in a paint, in corePlaneComponents order; unknown ids fall back to the factory paint. */
export function paintGeos(paintId) {
    return fighterGeos(findItem('paint', paintId).palette);
}

// --- Decals: flat emblems in a 2-D frame (u forward, v up, about ±1), placed on both sides of the fin ---
const circle = (r, n = 14, cu = 0, cv = 0) => Array.from({ length: n }, (_, i) => [cu + r * Math.cos((i / n) * Math.PI * 2), cv + r * Math.sin((i / n) * Math.PI * 2)]);
const starPts = (ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro; return [r * Math.cos(a), r * Math.sin(a)]; });
const scalePts = (pts, k) => pts.map(([u, v]) => [u * k, v * k]);
const BOLT = scalePts([[-0.1, 1], [0.5, 1], [0.1, 0.15], [0.45, 0.15], [-0.45, -1], [-0.05, -0.1], [-0.45, -0.1]], 0.8);
const SKULL = [...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [0.6 * Math.cos(a), 0.2 + 0.6 * Math.sin(a)]; }),
    [-0.45, -0.2], [-0.3, -0.25], [-0.3, -0.55], [0.3, -0.55], [0.3, -0.25], [0.45, -0.2]];
const HEART = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [0.043 * 16 * Math.sin(a) ** 3, 0.043 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.08]; });
const arc = (r, n = 9) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (1.12 + 0.76 * i / (n - 1)); return [r * Math.cos(a), r * Math.sin(a)]; });
const SMILE = [...arc(0.68), ...arc(0.5).reverse()];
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
const NOSE = { z: 4.35, y: -0.17 }; // both cheeks, behind the radome; FIN: the outer face of each tail fin (entities/fighterModel.js)
const DECALS = {
    roundel: { at: FIN, size: 0.32, layers: [[circle(1), 0x1f3f8f, [circle(0.66)]], [circle(0.66), 0xf0f0f0, [circle(0.33)]], [circle(0.33), 0xc0202a]] },
    star: { at: FIN, size: 0.32, layers: [[circle(1), 0x1a3570, [starPts(0.85, 0.34)]], [starPts(0.85, 0.34), 0xf2f2f2]] },
    lightning: { at: FIN, size: 0.32, layers: [[circle(1), 0x202020, [BOLT]], [BOLT, 0xf5c518]] },
    shark_mouth: {
        at: NOSE, size: 0.5, layers: [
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
    paw: { at: FIN, size: 0.32, layers: [[circle(1), 0xf6ecd2], [circle(0.42, 14, 0, -0.28), 0x6a4226, null, 1], ...[[-0.52, 0.12], [-0.2, 0.5], [0.2, 0.5], [0.52, 0.12]].map(([u, v]) => [circle(0.19, 10, u, v), 0x6a4226, null, 1])] },
    heart: { at: FIN, size: 0.32, layers: [[circle(1), 0xf7f5ef], [HEART, 0xe0304a]] },
    smile: { at: FIN, size: 0.32, layers: [[circle(1), 0xf8cf2e], ...[-0.33, 0.33].map(u => [circle(0.13, 10, u, 0.28), 0x22242a, null, 1]), [SMILE, 0x22242a, null, 1]] },
    eagle: { at: FIN, size: 0.3, layers: [[EAGLE, 0xd8a520]] },
};
const LAYER_GAP = 0.008; // between stacked layers: no z-fighting at the chase camera's range (near plane 0.5)

/** One flat layer on side s (+1 right, faces +X; -1 left, faces -X); u maps to +Z on both sides. */
function emblemPart(pts, color, holes, s, at, size, k) {
    const flip = p => (s > 0 ? p.map(([u, v]) => [-u, v]) : p); // rotateY(+90°) sends shape x to -z: pre-mirror
    const shape = new THREE.Shape(flip(pts).map(([u, v]) => new THREE.Vector2(u, v)));
    for (const h of holes ?? []) shape.holes.push(new THREE.Path(flip(h).map(([u, v]) => new THREE.Vector2(u, v))));
    const flat = new THREE.ShapeGeometry(shape, 1), out = 0.006 + k * LAYER_GAP;
    if (at === NOSE) return part(wrapNose(flat, s, size, out + 0.008), color); // its triangles sag a little into the curve
    const lean = Math.sin(at.cant), upright = Math.cos(at.cant), off = at.half + out;
    return part(flat, color, { x: s * (at.root.x + at.up * lean + off * upright), y: at.root.y + at.up * upright - off * lean, z: at.z, ry: s * Math.PI / 2, rz: -s * at.cant, s: size, order: 'ZYX' });
}
/** Lay a flat emblem round the curved cheek: triangles split until they follow it, each corner `out` off the skin. */
function wrapNose(flat, s, size, out) {
    const p = flat.toNonIndexed().attributes.position.array, tris = [], done = [];
    for (let i = 0; i < p.length; i += 9) tris.push([0, 3, 6].map(k => [NOSE.y + size * p[i + k + 1], NOSE.z - s * size * p[i + k]])); // [y, z]
    while (tris.length) {
        const t = tris.pop(), long = [0, 1, 2].map(k => Math.hypot(t[k][0] - t[(k + 1) % 3][0], t[k][1] - t[(k + 1) % 3][1])), k = long.indexOf(Math.max(...long));
        if (long[k] < 0.15) { done.push(t); continue; }
        const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        tris.push([a, m, c], [m, b, c]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(done.flat().flatMap(([y, z]) => [s * (noseSide(y, z) + out), y, z]), 3));
    return g;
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

const badges = new Map(); // id → geometry
export function badgeMesh(id) {
    const d = DECALS[id];
    if (!d) return null;
    if (!badges.has(id)) {
        const flat = ([pts, color, holes, depth], i) => {
            const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
            for (const h of holes ?? []) shape.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, v))));
            return part(new THREE.ShapeGeometry(shape, 1), color, { z: 0.1 + 0.03 * (depth ?? i), s: 0.92 });
        };
        const disc = (r, z, color) => part(new THREE.CylinderGeometry(r, r, 0.14, 28), color, { z, rx: Math.PI / 2 });
        badges.set(id, markShared(bake([disc(1.14, 0, 0xd8dde2), disc(1.03, 0.015, id === 'eagle' ? 0x1f2f52 : id === 'shark_mouth' ? 0x4fa8c8 : 0xf0ede2), ...d.layers.map(flat)])));
    }
    const m = new THREE.Mesh(badges.get(id), paintMaterial());
    m.userData.noHit = true;
    return m;
}

// --- Team band (D-07): white stripes round both wing tips and both fins, tinted by a team colour ---
let bandGeo = null;
const bandMats = new Map(); // colour → material
/** A new mesh of the shared band geometry, tinted `color` (the kit material multiplies the white vertex colour). */
export function bandMesh(color) {
    bandGeo ??= offSeed(() => markShared(bake(bandParts().map(g => part(g, 0xffffff)))));
    if (!bandMats.has(color)) bandMats.set(color, markShared(kitMaterial({ color, metalness: 0.25, roughness: 0.6 })));
    const m = new THREE.Mesh(bandGeo, bandMats.get(color));
    m.name = 'band';
    return m;
}

// --- A whole painted plane (preview, remote planes) ---
let paintMat = null;
/** The shared untinted material for painted planes and decals (vertex colours carry the paint). */
export function paintMaterial() { return (paintMat ??= markShared(fighterMaterial())); }
/** pilot: { paint, decal } (other fields ignored); band: a team colour, or null for none. */
export function buildPaintedPlane(pilot, { band = null } = {}) {
    const mat = paintMaterial(), g = buildFighter(paintGeos(pilot?.paint), mat);
    for (const m of [...g.children]) skyPaint(m, findItem('paint', pilot?.paint));
    const decal = decalMesh(pilot?.decal, mat);
    if (decal) g.add(decal);
    if (band !== null && band !== undefined) g.add(bandMesh(band));
    return g;
}

// --- The own plane ---
let ownDecal = null, ownTrail; // the decal mesh on the plane; the trail id last applied (undefined: none yet)
/** Dress the player's own plane in the career's saved look: paint (geometry swap), decal, trail. */
export function applyOwnCosmetics() {
    const { cosmetics } = careerView(), decalId = craft.now ? 'none' : cosmetics.decal; // the emblem belongs on the jet's fin
    const geos = paintGeos(cosmetics.paint);
    corePlaneComponents.forEach((m, i) => { m.geometry = geos[i]; skyPaint(m, findItem('paint', cosmetics.paint)); });
    if (ownDecal?.userData.decal !== decalId) {
        if (ownDecal) plane.remove(ownDecal);
        ownDecal = decalMesh(decalId, _planeMaterials[0]); // the plane's material: it blinks with the plane when hit
        if (ownDecal) { ownDecal.userData.decal = decalId; plane.add(ownDecal); }
    }
    if (ownTrail !== cosmetics.trail) { // a new choice sets the trails; otherwise N's toggle stands
        ownTrail = cosmetics.trail;
        const color = findItem('trail', cosmetics.trail).color;
        setTrailColor(color);
        wingTrailL.pts.visible = wingTrailR.pts.visible = !!color;
    }
}

onHook('worldReady', () => requestAnimationFrame(applyOwnCosmetics));
onHook('cosmeticsChanged', () => { if (worldLoaded()) applyOwnCosmetics(); }); // the Hangar's choice (before the world stands, worldReady does it)
