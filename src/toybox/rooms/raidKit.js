/**
 * What the valley under the World Tree is put together with (raidLand.js, raidLook.js, raidTree.js, raidModels.js).
 *
 *   SKINS, weld(bins, o)   parts by what they are made of → one geometry: { wood, fur, cloth, stone, straw, metal, plain }, each a list of parts
 *                          (core/meshkit.js). All of them are drawn by one material, so a whole camp is one draw call. `shade`: how dark the foot of
 *                          each part is, `hide` leaves the small ones out
 *   sorted(parts, more)    one list of parts as such bins: by `part.skin`, else by its colour · as(list, skin, fn): what fn adds to it is of that skin
 *   skinned(o)             that material: grain, pile or weave by the skin of a part, a glint of sky on metal. `own`: a new one, to be tinted
 *   limb(points, radii)    a tube as thick at each of its points as `radii` says; grained(geo, size): its grain runs along it, `size` units to a repeat
 *   wing(name, s, bend)    one wing of the sheet in raidPaint.js, as a curved leaf; wingSkin() its material
 *   sheets                 the painted pictures, made when first asked for
 *   wind(s), uTime         the time that all of it sways and flows by
 *   thin(material, share)  less fog than the land has, for what is seen from the other end of the valley
 * Nothing three.js is built when this module loads.
 */
import { offSeed } from '../../core/offSeed.js';
import { quality } from '../../core/quality.js';
import { markShared } from '../../core/utils.js';
import { RAID_MAP } from './raidMap.js';
import * as paint from './raidPaint.js';
import { n } from './planetariumShapes.js';

const light = RAID_MAP.sky.light, rgb = hex => `vec3(${[16, 8, 0].map(b => ((hex >> b & 255) / 255).toFixed(3)).join()})`;
export const uTime = { value: 0 }, wind = s => { uTime.value = (uTime.value + s) % 1000; };
let made = {}, when = null;
/** sheets.ground(), .stuff(), … : one texture each, painted anew on another graphics level. */
export const sheets = Object.fromEntries(['ground', 'stuff', 'bark', 'wings', 'fall', 'growth'].map(name => [name, () => { if (when !== quality().name) { made = {}; when = quality().name; } return (made[name] ??= offSeed(() => { const t = markShared(paint[name]()); t.anisotropy = name === 'ground' && quality().name === 'high' ? 2 : 1; return t; })); }]));

// --- Many parts, one mesh ------------------------------------------------------------------------------------------------------------------
/** id: kept in the alpha of the vertex colour, in tenths; size: units to one repeat of the picture. */
export const SKINS = Object.freeze({ plain: [0, 100], wood: [1, 90], fur: [2, 30], cloth: [3, 26], stone: [4, 90], straw: [5, 60], metal: [6, 90] });
const OF = { 0x7a5232: 'wood', 0x5a3b26: 'wood', 0x8f6238: 'wood', 0xa87848: 'wood', 0xd8b078: 'wood', 0xc89a60: 'wood', 0xe0b888: 'wood', 0xd8a843: 'metal', 0xaab3bd: 'metal', 0x7d7a80: 'stone', 0x8f8a96: 'stone', 0xc8a870: 'fur', 0xb89a58: 'straw', 0xb89058: 'straw', 0xd8b458: 'straw' };
export const as = (list, skin, fn) => { const from = list.length; fn(); for (let i = from; i < list.length; i++) list[i].skin ??= skin; };
export const sorted = (parts, rest = 'plain') => { const out = {}; for (const o of parts) (out[o.skin ?? OF[o.color] ?? rest] ??= []).push(o); return out; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
export function weld(bins, { shade = 0.78, scale = 1 } = {}) {
    const list = Object.entries(bins).flatMap(([skin, parts]) => parts.map(o => ({ ...o, skin })));
    let count = 0; for (const o of list) { if (!o.geo.attributes.normal) o.geo.computeVertexNormals(); count += o.geo.index?.count ?? o.geo.attributes.position.count; }
    const P = new Float32Array(count * 3), N = new Int8Array(count * 4), C = new Uint8Array(count * 4), U = new Float32Array(count * 2), one = [0, 1, 2].map(() => new THREE.Vector3()); let at = 0, shift = 0;
    for (const { geo, color, t, skin } of list) {
        const [id, size] = SKINS[skin], tube = geo.userData.grain, guv = geo.attributes.uv, index = geo.index, p = geo.attributes.position, q = geo.attributes.normal, own = color === null && geo.attributes.color, long = index?.count ?? p.count, from = at;
        _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0, t.order || 'XYZ')), _s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1)); _n.getNormalMatrix(_m); _c.set(color ?? 0xffffff);
        geo.computeBoundingBox(); const b = geo.boundingBox, wide = [(b.max.x - b.min.x) * _s.x, (b.max.y - b.min.y) * _s.y, (b.max.z - b.min.z) * _s.z], along = wide.indexOf(Math.max(...wide)), ks = [_s.x, _s.y, _s.z], k = 1 / (size * scale); shift += 0.377;
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < long; i += 3) {
            for (let j = 0; j < 3; j++) one[j].fromBufferAttribute(p, index ? index.getX(i + j) : i + j);
            const [a, d, f] = one, ex = (d.x - a.x) * ks[0], ey = (d.y - a.y) * ks[1], ez = (d.z - a.z) * ks[2], fx = (f.x - a.x) * ks[0], fy = (f.y - a.y) * ks[1], fz = (f.z - a.z) * ks[2], nx = Math.abs(ey * fz - ez * fy), ny = Math.abs(ez * fx - ex * fz), nz = Math.abs(ex * fy - ey * fx), flat = nx > ny ? (nx > nz ? 0 : 2) : ny > nz ? 1 : 2; // the side the triangle faces most
            let u = flat === 0 ? 1 : 0, v = flat === 2 ? 1 : 2; if (u === along) [u, v] = [v, u];
            for (let j = 0; j < 3; j++, at++) {
                const o = one[j], g = index ? index.getX(i + j) : i + j; U[at * 2] = o.getComponent(u) * ks[u] * k + shift; U[at * 2 + 1] = o.getComponent(v) * ks[v] * k + shift * 1.7;
                if (tube) { U[at * 2] = guv.getY(g) * tube[0] + shift; U[at * 2 + 1] = guv.getX(g) * tube[1]; }
                _v.fromBufferAttribute(q, g).applyMatrix3(_n).normalize(); N[at * 4] = Math.round(_v.x * 127) || 0; N[at * 4 + 1] = Math.round(_v.y * 127) || 0; N[at * 4 + 2] = Math.round(_v.z * 127) || 0;
                o.applyMatrix4(_m); P[at * 3] = o.x; P[at * 3 + 1] = o.y; P[at * 3 + 2] = o.z; lo = Math.min(lo, o.y); hi = Math.max(hi, o.y);
                if (own) { C[at * 4] = Math.min(255, own.getX(g) * 255); C[at * 4 + 1] = Math.min(255, own.getY(g) * 255); C[at * 4 + 2] = Math.min(255, own.getZ(g) * 255); } else { C[at * 4] = _c.r * 255; C[at * 4 + 1] = _c.g * 255; C[at * 4 + 2] = _c.b * 255; }
                C[at * 4 + 3] = id * 25.5;
            }
        }
        if (shade < 1 && hi > lo) for (let i = from; i < at; i++) { const w = shade + (1.04 - shade) * Math.min(1, (P[i * 3 + 1] - lo) / (hi - lo) * 1.5); for (let j = 0; j < 3; j++) C[i * 4 + j] = Math.min(255, C[i * 4 + j] * w); }
        geo.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
export const SKY = `mix(mix(vec3(0.2, 0.19, 0.16), ${rgb(0xd9a27c)}, smoothstep(-0.35, 0.02, dir.y)), ${rgb(0x3c4876)}, smoothstep(0.02, 0.5, dir.y))`;
export const SUN = (() => { const [x, y, z] = light.sunDir, l = Math.hypot(x, y, z); return `vec3(${(x / l).toFixed(4)}, ${(y / l).toFixed(4)}, ${(z / l).toFixed(4)})`; })();
/** Grain, pile or weave by the skin of each part, and on metal a glint of the evening sky. */
function dress(s) {
    s.uniforms.uGround = { value: sheets.ground() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldly;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 inWorld = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ninWorld = instanceMatrix * inWorld;\n#endif\nvWorldly = (modelMatrix * inWorld).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGround; varying vec3 vWorldly;')
        .replace('#include <map_fragment>', /* glsl */`
            float skin = floor(vColor.a * 10.0 + 0.5); vec3 made = texture2D(map, vMapUv).rgb, grown = texture2D(uGround, vMapUv).rgb;
            float grain = skin < 0.5 ? 0.85 : skin < 1.5 ? made.r * 1.12 : skin < 2.5 ? made.g * 1.4 : skin < 3.5 ? made.b * 1.16 : skin < 4.5 ? grown.b * 1.5 : skin < 5.5 ? made.g * 1.5 : 0.8;
            diffuseColor.rgb *= grain;`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
        .replace('#include <opaque_fragment>', /* glsl */`
            if (skin > 5.5) { vec3 to = normalize(cameraPosition - vWorldly), dir = reflect(-to, normalize((vec4(normal, 0.0) * viewMatrix).xyz)); outgoingLight = outgoingLight * 0.62 + vColor.rgb * (${SKY} * 0.62 + vec3(1.0, 0.8, 0.55) * 1.3 * pow(max(dot(dir, ${SUN}), 0.0), 30.0)); }
            else if (skin < 1.5) { vec3 to = normalize(cameraPosition - vWorldly), up = normalize((vec4(normal, 0.0) * viewMatrix).xyz), dir = reflect(-to, up); float f = pow(1.0 - max(dot(to, up), 0.0), 4.0); outgoingLight += ${SKY} * f * 0.28 + vec3(1.0, 0.8, 0.55) * 0.34 * pow(max(dot(dir, ${SUN}), 0.0), 24.0); }
            #include <opaque_fragment>`);
}
const shared = {};
export function skinned({ own = false, key = '', fog = 1, ...look } = {}) {
    const make = () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: sheets.stuff(), side: THREE.DoubleSide, ...look }); m.onBeforeCompile = s => { dress(s); if (fog < 1) lessFog(s, fog); }; m.customProgramCacheKey = () => `raid-skin${fog}`; return m; };
    if (own) return make(); if (shared.level !== quality().name) { for (const k in shared) delete shared[k]; shared.level = quality().name; } return (shared[key] ??= markShared(make()));
}
export const lessFog = (s, share) => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `float fogFactor = 1.0 - exp(-fogDensity * fogDensity * ${share.toFixed(3)} * vFogDepth * vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);`); };
export function thin(material, share, more = null, key = '') {
    material.onBeforeCompile = s => { lessFog(s, share); more?.(s); }; material.customProgramCacheKey = () => `raid-thin${share}${key}`; return material;
}

// --- Shapes ------------------------------------------------------------------------------------------------------------------------------------
export function limb(points, radii, k = 14, sides = 8) {
    const curve = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v))), a = n(k), b = n(sides), g = new THREE.TubeGeometry(curve, a, 1, b), P = g.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i <= a; i++) { curve.getPointAt(i / a, c); const u = i / a * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(u)), r = radii[j] + (radii[j + 1] - radii[j]) * (u - j); for (let q = 0; q <= b; q++) { const o = i * (b + 1) + q; P.setXYZ(o, c.x + (P.getX(o) - c.x) * r, c.y + (P.getY(o) - c.y) * r, c.z + (P.getZ(o) - c.z) * r); } }
    g.userData.thick = Math.max(...radii); g.computeVertexNormals(); return g;
}
export function grained(g, size) { const { path, radius } = g.parameters, r = radius > 1.01 ? radius : g.userData.thick ?? 1; g.userData.grain = [Math.max(1, Math.round(r * 6.3 / size)), path.getLength() / size]; return g; }
/** `s`: 1 for the wing at +x, −1 for the other. It stands in the plane of x and y; `bend(x, y)` → z. `flat`: it lies, its front edge to +z. */
export function wing(name, s, bend = () => 0, flat = false, k = 8) {
    const { at: [u, v, w, h], span: [x0, y0, x1, y1] } = paint.WINGS[name], g = new THREE.PlaneGeometry(1, 1, n(k), n(k)), P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const a = P.getX(i) + 0.5, b = P.getY(i) + 0.5, x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * b, z = bend(x, y); P.setXYZ(i, x * s, flat ? z : y, flat ? y : z); U.setXY(i, (u + 1 + a * (w - 2)) / 1024, 1 - (v + 1 + (1 - b) * (h - 2)) / 1024); }
    g.computeVertexNormals(); return g;
}
export const wingSkin = (o = {}) => new THREE.MeshLambertMaterial({ map: sheets.wings(), alphaTest: 0.4, side: THREE.DoubleSide, ...o });
