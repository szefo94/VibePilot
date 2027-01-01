/**
 * What the looks of the deep are made of (deepLook.js, deepRelics.js, deepThings.js, deepModels.js).
 *
 *   level()                     { cut, many }: how finely round things are cut and how many small things there are, by the graphics level. Low
 *                               has about a third of the small things, half the facets and no relief
 *   ball, cyl, torus, lathe, tube, cushion    the shapes, cut by level(). Never for what a shot hits: that is the same on every level
 *   tinted(geo, fn)             a colour per corner: fn(x, y, z, nx, ny, nz) → THREE.Color
 *   soak(material, o)           sunk() of waterKit.js, and on top of it: silt (0 … 1) lies on what faces up, `gloss` catches the submarine's lamp, and
 *                               light too strong for the screen keeps its colour. `sway`: GLSL that moves `transformed`
 *   stuff(name, o)              a soaked material wearing the picture `name` of deepPaint.js
 *   star, barnacles             what sits on everything
 *   cells(parts, name, size, o) baked parts as up to nine meshes, by where they stand, so that what is behind or beyond the dark is not drawn
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { kitMaterial } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import * as room from '../../world/roomKit.js';
import { STUFF } from './deepPaint.js';
import { bakeGrain } from './grainKit.js';
import { slim } from './lookKit.js';
import { sunk } from './waterKit.js';

const LEVEL = { high: { cut: 1, many: 1 }, medium: { cut: 0.75, many: 0.6 }, low: { cut: 0.5, many: 0.3 } };
export const level = () => LEVEL[quality().name] ?? LEVEL.low;
const seg = (n, least = 5) => Math.max(least, Math.round(n * level().cut));
export const ball = (r, n = 16) => { const k = seg(n, 6); return new THREE.SphereGeometry(r, k, Math.max(4, Math.round(k * 0.7))); };
export const dome = (r, n = 16, down = Math.PI / 2) => { const k = seg(n, 6); return new THREE.SphereGeometry(r, k, Math.max(3, Math.round(k * 0.4)), 0, Math.PI * 2, 0, down); };
export const cyl = (a, b, h, n = 14, open = false) => new THREE.CylinderGeometry(a, b, h, seg(n), 1, open);
export const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, seg(n, 4));
export const torus = (r, t, a = 7, b = 26, arc) => new THREE.TorusGeometry(r, t, seg(a, 4), seg(b, 7), arc);
export const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)), seg(n, 7));
export const tube = (points, r, n = 14, sides = 8) => room.tube(points, r, seg(n, 3), seg(sides, 4));
/** A rod whose radius follows fn(0 … 1). */
export function taper(points, fn, n = 14, sides = 8) {
    const a = seg(n, 3), b = seg(sides, 4), g = room.tube(points, 1, a, b), P = g.attributes.position, c = new THREE.CatmullRomCurve3(points.map(q => new THREE.Vector3(...q))), v = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i <= a; i++) { c.getPointAt(i / a, m); const k = fn(i / a); for (let j = 0; j <= b; j++) { const q = i * (b + 1) + j; v.fromBufferAttribute(P, q).sub(m).multiplyScalar(k).add(m); P.setXYZ(q, v.x, v.y, v.z); } }
    return g;
}
export const cushion = (w, h, d, r, puff) => (level().cut < 0.6 && !puff ? new THREE.BoxGeometry(w, h, d) : room.cushion(w, h, d, r, puff));
export function tinted(geo, fn) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, out = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) fn(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)).toArray(out, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(out, 3)); return g;
}
/** Dents and bumps: every corner goes in or out by up to `k` of its distance from the middle (or from the axis, `round` false). */
export function rough(geo, k, f, seed, whole = true) {
    const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = 1 - k / 2 + k * room.noise(x * f + seed, y * f * 0.8 + z * f + seed); P.setXYZ(i, x * s, whole ? y * s : y, z * s); }
    geo.computeVertexNormals(); return geo;
}

const SILT = 'vec3(0.47, 0.48, 0.39)';
export function soak(material, { gloss = 0, silt = 0, sway = '' } = {}) {
    if (material.userData.sunk) return material;
    sunk(material); const base = material.onBeforeCompile;
    material.onBeforeCompile = s => {
        base(s); s.uniforms.uGloss = { value: gloss }; s.uniforms.uSilt = { value: silt };
        if (sway) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${sway}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGloss, uSilt;')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (uSilt > 0.0) { float bed = smoothstep(0.35, 0.95, inverseTransformDirection(normal, viewMatrix).y) * uSilt; diffuseColor.rgb = mix(diffuseColor.rgb, ${SILT} * (0.75 + 0.35 * sin(vSunk.x * 0.31 + sin(vSunk.z * 0.23) * 2.0) * sin(vSunk.z * 0.37)), bed); }`)
            .replace('#include <opaque_fragment>', `{
                vec3 wet = inverseTransformDirection(normal, viewMatrix), eye = normalize(cameraPosition - vSunk);
                if (uGloss > 0.0 && uTorch.w > 0.0) { vec3 d = uTorch.xyz - vSunk; float r = length(d); d /= max(r, 1.0); outgoingLight += uGloss * uTorch.w * vec3(1.0, 0.96, 0.84) * pow(max(dot(wet, normalize(d + eye)), 0.0), 48.0) * smoothstep(0.76, 0.95, dot(-d, uTorchDir)) / (1.0 + r * r * 0.00002); }
                outgoingLight += vec3(0.05, 0.16, 0.18) * uDark * pow(1.0 - abs(dot(wet, eye)), 3.0);
            }\n#include <opaque_fragment>`)
            // After the fog, so that what is brightly lit still shines through the water
            .replace('#include <fog_fragment>', `#include <fog_fragment>
            { float top = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (top > 0.78) { float held = 0.78 + 0.22 * (1.0 - exp((0.78 - top) * 1.6)); gl_FragColor.rgb = mix(gl_FragColor.rgb * held / top, vec3(held), 0.3 * smoothstep(1.2, 5.0, top)); } }`);
    };
    material.customProgramCacheKey = () => `deep-${sway}`;
    return material;
}
let worn = new Map(), when = '';
/** The pictures are painted once per graphics level. */
function picture(name) { if (when !== quality().name) { worn = new Map(); when = quality().name; } if (!worn.has(name)) worn.set(name, STUFF[name].paint()); return worn.get(name); }
export function stuff(name, { gloss, silt = 0, sway, ...look } = {}) {
    const { bump = 0, gloss: shine = 0, roughness = 0.9 } = STUFF[name], map = picture(name);
    return soak(kitMaterial({ flatShading: false, side: THREE.DoubleSide, map, metalness: 0, roughness, ...(bump && quality().detail ? { bumpMap: map, bumpScale: bump } : {}), ...look }), { gloss: gloss ?? shine, silt, sway });
}

const WIDE = 534;
/** → meshes, each with userData.ball (a Sphere), for what hides the far ones. */
export function cells(parts, name, size, o = {}) {
    const at = new Map(), p = new THREE.Vector3();
    for (const q of parts) { p.fromBufferAttribute(q.geo.attributes.position, 0); const i = v => Math.max(0, Math.min(2, Math.floor((v + WIDE * 1.5) / WIDE))), k = i(p.x + (q.t.x ?? 0)) * 3 + i(p.z + (q.t.z ?? 0)); if (!at.has(k)) at.set(k, []); at.get(k).push(q); }
    const material = name.isMaterial ? name : stuff(name, o);
    return [...at.values()].map(list => { const g = slim(room.groundShade(bakeGrain(list, size), 46, 0.62)); if (!material.map) g.deleteAttribute('uv'); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.userData.ball = g.boundingSphere; return m; });
}
export const F = groundLevel, TAU = Math.PI * 2;
export const both = fn => [-1, 1].flatMap(fn), ringOf = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * TAU, i));

// --- What grows everywhere ---
export const CORAL = [0xe8684a, 0xe85a94, 0xf0a63a, 0x9a6ae0, 0x3fb8a8];
/** A starfish on a slope that leans by `lean` towards `a`. */
export function star(L, x, y, z, color, a = 0, lean = 0) { const t = room.inside(L.crust, x, y, z, { ry: a, rx: lean }); for (let k = 0; k < 5; k++) { const q = k / 5 * TAU; t(taper([[0, 1, 0], [Math.sin(q) * 6, 2, Math.cos(q) * 6], [Math.sin(q + 0.2) * 12, 0.6, Math.cos(q + 0.2) * 12]], u => 3 - 2.1 * u, 5, 6), color); } }
/** Barnacles in a patch of `n`: at(k) → [x, y, z, turn] on the surface, +y out of it. */
export function barnacles(out, n, at) { for (let k = 0; k < n * (0.4 + 0.6 * level().many); k++) { const [x, y, z, t] = at(k), s = 1.6 + (k * 0.37) % 1.8; out.push(room.put(lathe([[s * 1.5, 0], [s, s * 1.3], [s * 0.5, s * 1.4], [s * 0.4, s * 0.5]], 7), k % 4 ? 0xd8d4c4 : 0xb8b0a4, x, y, z, t)); } }
