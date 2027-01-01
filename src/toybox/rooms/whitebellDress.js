/**
 * How the moving pieces of Whitebell are dressed: a new look over the parts they have always been hit by (whitebellHulls.js).
 *
 *   dress(key, skin, drawn, { hull, glow, shine, both })   → a mesh, its geometry baked once (toybox/models.js model), its material its own. `skin`: wood, hide, rock, stone,
 *                     plume, none, or town (then `drawn` gives a whitebellKit.js quilt). `glow`: it shines by itself, a colour. `hull`: a function of whitebellHulls.js
 *   trim(to, …)       more of a model in another skin, which no shot finds → to
 *   light(…)          the same as trim, in colours that no light changes: fire, pitch
 *   drape(nu, nv, at, color)   cloth: a grid of at(u, v) → [x, y, z], darker where color(u, v) is low, seen from both sides
 *   wheel(r, w, out, iron, x, y, z)   the parts of a spoked wheel on the x axis
 * Nothing three.js is built when this module loads.
 */
import { part } from '../../core/meshkit.js';
import { model, p } from '../models.js';
import { ashlar, hide, plume, rock, timber, town } from './whitebellPaint.js';
import { TAU, beam, box, cyl, hoop, n, rich, glowing, times, worked } from './whitebellKit.js';

const SKIN = { wood: [timber, 7], hide: [hide, 7], rock: [rock, 34], stone: [ashlar, 24], plume: [plume, 8], none: [() => null, 8], town: [town, 1] };
const unit = () => [p(box(1, 1, 1), 0)];
export function dress(key, skin, drawn, { hull = unit, glow = 0, shine = 0, both = false, size = SKIN[skin][1] } = {}) {
    const m = model(`whitebell.${key}`, hull, () => { const g = drawn(); const out = Array.isArray(g) ? worked(g, size) : g; if (skin === 'none') out.deleteAttribute('uv'); return out; }), look = { map: SKIN[skin][0](), vertexColors: true, side: both ? THREE.DoubleSide : THREE.FrontSide };
    m.material.dispose(); m.material = shine ? new THREE.MeshStandardMaterial({ ...look, roughness: 0.62 - 0.35 * shine, metalness: 0.3 * shine }) : new THREE.MeshLambertMaterial(look); if (skin === 'town') glowing(m.material, 0.75); m.material.emissive.set(glow); m.receiveShadow = true; return m;
}
export const trim = (to, ...o) => { const m = dress(...o); m.userData.noHit = true; to.add(m); return to; };
export const light = (to, key, drawn) => { const m = dress(key, 'none', drawn); m.material = new THREE.MeshBasicMaterial({ vertexColors: true }); m.userData.noHit = true; m.castShadow = false; to.add(m); return to; };
export function drape(nu, nv, at, color = () => 1, hex = 0xffffff) {
    nu = n(nu, 4); nv = n(nv, 2); const pos = [], col = [], index = [], c = new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, j / nv)); const k = color(i / nu, j / nv); if (typeof k === 'number') col.push(c.r * k, c.g * k, c.b * k); else col.push(...k); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; index.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return part(g, null);
}
export const wheel = (r, w, wood, iron, x = 0, y = 0, z = 0) => [beam(hoop(r * 0.84, w * 0.42, 4, 18), wood, x, y, z, { ry: Math.PI / 2 }), p(cyl(r, r, w, 18, true), iron, x, y, z, { rz: Math.PI / 2 }), p(cyl(r * 0.24, r * 0.24, w * 1.7, 8), iron, x, y, z, { rz: Math.PI / 2 }), ...times(rich() ? 4 : 2, k => [beam(box(w * 0.5, r * 1.7, r * 0.17), wood, x, y, z, { rx: k * Math.PI / (rich() ? 4 : 2) })])];
export const roundabout = (k, fn) => times(k, i => fn(i / k * TAU, i));
