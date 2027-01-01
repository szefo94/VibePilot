/**
 * What the looks of the aquarium are made with (aquariumLook.js, aquariumThings.js, aquariumPlants.js, aquariumModels.js), on top of deepKit.js, whose shapes are
 * cut by the graphics level: low has half the facets, a third of the small things, no relief and no shine.
 *
 *   ware(name, o)               a material lit by the water, wearing the picture `name` of aquariumPaint.js, or of deepPaint.js
 *   picture(name)               that picture, painted once per graphics level
 *   lists()                     an empty list of parts for everything things are made of
 *   halves(L, root, o)          the lists as meshes, a west and an east half each, so that the half behind the camera is not drawn
 *   part.uv                     how a part wears its picture: 'own' × [u, v] its shape's own way, a number: wrapped round an upright axis at that radius,
 *                               nothing: laid flat, its courses always level
 *   at(list, x, y, z, turn)     inside() of roomKit.js, whose turn may also carry that `uv`
 *   FLOOR(x, z)                 how high the gravel lies there
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { groundShade, inside, noise } from '../../world/roomKit.js';
import { AQUA } from './aquariumMap.js';
import { WARE } from './aquariumPaint.js';
import { soak, stuff } from './deepKit.js';
import { slim } from './lookKit.js';

let worn = new Map(), when = '';
export function picture(name) { if (when !== quality().name) { worn = new Map(); when = quality().name; } if (!worn.has(name)) worn.set(name, WARE[name].paint()); return worn.get(name); }
export function ware(name, { silt = 0, gloss = 0, sway, ...look } = {}) {
    if (quality().name === 'low') { // no shine, and half the work for every dot on the screen
        const { emissive = 0 } = look, map = WARE[name] ? picture(name) : stuff(name).map, { color = 0xffffff, side = THREE.DoubleSide } = look;
        return soak(new THREE.MeshLambertMaterial({ vertexColors: true, side, map, color, emissive }), { gloss, silt, sway });
    }
    if (!WARE[name]) return stuff(name, { silt, gloss, sway, ...look });
    const { bump = 0, roughness = 0.9 } = WARE[name], map = picture(name);
    return soak(kitMaterial({ flatShading: false, side: THREE.DoubleSide, map, metalness: 0, roughness, ...(bump && quality().name === 'high' ? { bumpMap: map, bumpScale: bump } : {}), ...look }), { gloss, silt, sway });
}
export const FLOOR = (x, z) => -3 + 9 * noise(x / 90, z / 90 + 4) + 14 * Math.max(0, Math.max(Math.abs(x) / AQUA.x, Math.abs(z) / AQUA.z) - 0.82) / 0.18;
export const at = (list, x, y, z, turn) => { const place = inside(list, x, y, z, turn); return (geo, color, dx, dy, dz, t = {}) => { place(geo, color, dx, dy, dz, t); if (t.uv) list.at(-1).uv = t.uv; }; };

const AXES = [[2, 1], [0, 2], [0, 1]], a = [[], [], []];
/** bake() with a picture on it. */
function dress(parts, size) {
    const uv = [];
    for (const o of parts) {
        const g = o.geo.index ? o.geo.toNonIndexed() : o.geo, p = g.attributes.position, own = g.attributes.uv; if (!g.attributes.normal) g.computeVertexNormals(); if (g !== o.geo) { o.geo.dispose(); o.geo = g; }
        if (Array.isArray(o.uv)) { for (let i = 0; i < p.count; i++) uv.push(own.getX(i) * o.uv[0], own.getY(i) * o.uv[1]); continue; }
        const k = [o.t.sx ?? 1, o.t.sy ?? 1, o.t.sz ?? 1], off = [o.t.x ?? 0, (o.t.y ?? 0) - groundLevel, o.t.z ?? 0]; if (o.uv) { g.computeBoundingBox(); g.boundingBox.getCenter(_c); }
        for (let i = 0; i < p.count; i += 3) {
            for (let j = 0; j < 3; j++) a[j] = [p.getX(i + j) * k[0], p.getY(i + j) * k[1], p.getZ(i + j) * k[2]];
            if (o.uv) { const w = a.map(q => Math.atan2(q[0] - _c.x, q[2] - _c.z)); for (let j = 1; j < 3; j++) while (Math.abs(w[j] - w[0]) > Math.PI) w[j] += w[j] < w[0] ? 2 * Math.PI : -2 * Math.PI; const turns = Math.max(1, Math.round(2 * Math.PI * o.uv / size)); a.forEach((q, j) => uv.push(w[j] / (2 * Math.PI) * turns, (q[1] + off[1]) / size)); continue; }
            const e = [0, 1, 2].map(c => a[1][c] - a[0][c]), f = [0, 1, 2].map(c => a[2][c] - a[0][c]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs), [u, v] = AXES[n.indexOf(Math.max(...n))];
            for (const q of a) uv.push((q[u] + off[u]) / size, (q[v] + off[v]) / size);
        }
    }
    const out = bake(parts); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.userData = {}; return out;
}
let _c = null;
const SIZES = { rock: 130, crust: 46, plank: 80, iron: 90, grit: 40, glaze: 60, cloth: 30 };
export const lists = () => ({ wall: [], tiles: [], bark: [], rock: [], crust: [], plank: [], iron: [], grit: [], glaze: [], cloth: [], lamp: [], flat: [] });
export function halves(L, root, looks = {}) {
    _c ??= new THREE.Vector3(); const box = new THREE.Box3(), c = new THREE.Vector3();
    for (const [name, parts] of Object.entries(L)) {
        if (!parts.length || name === 'flat' || name === 'lamp') continue;
        const half = [[], []]; for (const o of parts) { box.setFromBufferAttribute(o.geo.attributes.position).getCenter(c); half[c.x + (o.t.x ?? 0) < 0 ? 0 : 1].push(o); }
        const look = ware(name, looks[name]); for (const q of half) if (q.length) { const m = new THREE.Mesh(slim(groundShade(dress(q, WARE[name]?.size ?? SIZES[name]), 46, 0.7)), look); m.castShadow = m.receiveShadow = true; m.geometry.computeBoundingSphere(); root.add(m); }
    }
}
