/**
 * What the new looks of Whitebell are put together with. The place is large, so everything here asks the graphics level how fine it may be.
 *
 *   fine(), rich()           "high"; not "low": small things are worth drawing
 *   n(k)                     so many of k corners, or of k copies, as the level allows
 *   box, slab, pad, cyl, cone, orb, lathe, hoop, rod, limb      shapes: a plain, a bevelled and a padded box, a cylinder, a cone, a sphere, a turned
 *                            shape, a ring, a bent rod, and a rod that is as thick along its way as `radii` says (muscles, horns, branches)
 *   worked(parts, size)      parts (core/meshkit.js) as one small geometry whose picture lies `size` units wide on every face, its rows always level:
 *                            courses of stone, planks laid flat. t.grain: the picture runs along the part's longest side instead (a beam)
 *   quilt(regions)           a geometry of flat pieces cut out of one painted sheet (houses, roofs, banners): see there
 *   glowing(material)        the yellow of lit windows in its picture shines by itself
 *   lay(geo, material, list) instanced copies: [x, y, z, turn | [rx, ry, rz], size | [sx, sy, sz], colour], y from the plain, in cells for the view to leave out
 *   WIND                     { time } a uniform, tick(s): what sways sways by it; sway(material, key, glsl)
 * Colours are written as they are to be seen in plain light (lookKit.js raw). Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { part } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { block, cushion, tube } from '../../world/roomKit.js';
import { raw, slim } from './lookKit.js';

const F = groundLevel;
export const TAU = Math.PI * 2;
export const fine = () => quality().name === 'high', rich = () => quality().name !== 'low';
export const n = (k, least = 3) => Math.max(least, Math.round(k * ({ high: 1, medium: 0.7 }[quality().name] ?? 0.42)));
export const both = fn => [-1, 1].flatMap(fn), times = (k, fn) => Array.from({ length: k }, (_, i) => fn(i)).flat();

// --- Shapes ---
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const slab = (w, h, d) => (rich() ? block(w, h, d) : box(w, h, d));
export const pad = (w, h, d, r = 1, puff = 0) => (rich() ? cushion(w, h, d, r, puff) : box(w, h, d));
export const cyl = (a, b, h, k = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n(k, 4), 1, open);
export const cone = (r, h, k = 8) => new THREE.ConeGeometry(r, h, n(k));
export const orb = (r, k = 12) => { const w = n(k, 5); return new THREE.SphereGeometry(r, w, Math.max(3, Math.round(w * 0.65))); };
export const lathe = (points, k = 20) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)), n(k, 6));
export const hoop = (r, q, a = 6, b = 24, arc = TAU) => new THREE.TorusGeometry(r, q, n(a), n(b, 6), arc);
export const rod = (points, r, k = 10, s = 6) => tube(points, r, n(k), n(s));
export function limb(points, radii, k = 12, s = 9) {
    const curve = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v))), K = n(k, 4), S = n(s, 5), g = new THREE.TubeGeometry(curve, K, 1, S), P = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= K; i++) { curve.getPointAt(i / K, c); const at = i / K * (radii.length - 1), a = Math.min(radii.length - 2, Math.floor(at)), r = radii[a] + (radii[a + 1] - radii[a]) * (at - a); for (let j = 0; j <= S; j++) { const q = i * (S + 1) + j; v.fromBufferAttribute(P, q).sub(c).multiplyScalar(r).add(c); P.setXYZ(q, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g;
}
/** A piece of the model whose rows follow its length. */
export const beam = (geo, color, x = 0, y = 0, z = 0, t = {}) => part(geo, color, { x, y, z, grain: true, ...t });

// --- Parts to one geometry ---
let _m, _q, _e, _p, _s, _a, _b, _c, _n;
export function worked(parts, size = 24, shade = null) {
    if (!_m) { _m = new THREE.Matrix4(); _q = new THREE.Quaternion(); _e = new THREE.Euler(); [_p, _s, _a, _b, _c, _n] = Array.from({ length: 6 }, () => new THREE.Vector3()); }
    let count = 0; const list = parts.map(o => { const g = o.geo.index ? o.geo.toNonIndexed() : o.geo; if (!g.attributes.normal) g.computeVertexNormals(); count += g.attributes.position.count; return { ...o, g }; });
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), uv = new Float32Array(count * 2), tint = new THREE.Color(); let at = 0, seed = 0;
    for (const { g, geo, color, t } of list) {
        let long = null; if (t.grain) { g.computeBoundingBox(); const d = g.boundingBox.getSize(_s).toArray(); long = d.indexOf(Math.max(...d)); }
        const was = long === null ? null : g.attributes.position.array.slice();
        _e.set(t.rx || 0, t.ry || 0, t.rz || 0, t.order || 'XYZ'); _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q.setFromEuler(_e), _s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1)); g.applyMatrix4(_m);
        const P = g.attributes.position.array, N = g.attributes.normal.array, own = color === null ? g.attributes.color?.array : null, arc = t.arc; if (!own) tint.copy(typeof color === 'number' ? raw(color) : color); seed = (seed + 0.377) % 7;
        for (let i = 0; i < P.length; i += 9) {
            _a.fromArray(P, i); _b.fromArray(P, i + 3).sub(_a); _c.fromArray(P, i + 6).sub(_a); _n.crossVectors(_b, _c).normalize();
            const flat = Math.abs(_n.y) > 0.72, tx = flat ? 1 : _n.z / Math.hypot(_n.x, _n.z), tz = flat ? 0 : -_n.x / Math.hypot(_n.x, _n.z), cx = t.x || 0, cz = t.z || 0; let turn = null;
            for (let k = 0; k < 3; k++) {
                const j = i + k * 3, q = at + i / 3 + k, x = P[j], y = P[j + 1], z = P[j + 2]; let u, v;
                if (long !== null) { const o = [0, 1, 2].filter(c => c !== long); v = was[j + long]; u = Math.abs(was[i + o[0]] - was[i + 3 + o[0]]) + Math.abs(was[i + o[0]] - was[i + 6 + o[0]]) > Math.abs(was[i + o[1]] - was[i + 3 + o[1]]) + Math.abs(was[i + o[1]] - was[i + 6 + o[1]]) ? was[j + o[0]] : was[j + o[1]]; u += seed * size; v += seed * size * 1.7; }
                else if (arc && !flat) { let a = Math.atan2(x - arc[0], z - arc[1]); if (turn === null) turn = a; else if (a - turn > Math.PI) a -= TAU; else if (turn - a > Math.PI) a += TAU; u = a * arc[2]; v = y - F; }
                else if (flat) { u = x; v = z; } else { u = (x - cx) * tx + (z - cz) * tz + seed * size; v = y - F; }
                uv[q * 2] = u / size; uv[q * 2 + 1] = v / size; const k2 = shade ? shade(x, y - F, z) : 1;
                for (let c = 0; c < 3; c++) { pos[q * 3 + c] = P[j + c]; nor[q * 3 + c] = N[j + c]; col[q * 3 + c] = (own ? own[j + c] : c === 0 ? tint.r : c === 1 ? tint.g : tint.b) * k2; }
            }
        }
        at += P.length / 3; if (g !== geo) g.dispose(); geo.dispose();
    }
    const out = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) out.setAttribute(name, new THREE.BufferAttribute(a, k));
    return slim(out);
}

/**
 * Flat pieces out of one painted sheet. `regions`: { name: [x, y, w, h] } in parts of the sheet, y from its top.
 *   quad(name, a, b, c, d, tint, o)   corners [x, y, z] from the lower left round to the left above, seen from outside; o.part [u0, v0, u1, v1]: a part of the region
 *   tri(name, a, b, c, tint)          lower left, lower right, and the point above
 *   drum(name, x, y, z, r0, r1, h, k, tint, per)   round and smooth, r0 below, r1 above; the region goes round k / per times
 *   at(x, y, z, turn)                 the frame for what follows: every corner is turned and moved by it
 *   geometry()
 */
export function quilt(regions) {
    const pos = [], nor = [], col = [], uv = [], index = [], frame = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const point = (p, N, tint, u, w, [x, y, rw, rh]) => { v.set(...p).applyMatrix4(frame); pos.push(v.x, v.y, v.z); v.copy(N).transformDirection(frame); nor.push(v.x * 127, v.y * 127, v.z * 127, 0); c.copy(raw(tint)); col.push(c.r * 255, c.g * 255, c.b * 255, 255); uv.push((x + u * rw) * 65535, (1 - y - (1 - w) * rh) * 65535); return pos.length / 3 - 1; };
    const across = (a, b, d) => e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize().clone();
    const me = {
        at(x, y, z, turn = 0) { frame.makeRotationY(turn).setPosition(x, F + y, z); return me; },
        quad(name, a, b, d, e, tint = 0xffffff, { part: [u0, v0, u1, v1] = [0, 0, 1, 1] } = {}) { const N = across(a, b, e), R = regions[name], i = point(a, N, tint, u0, v0, R); point(b, N, tint, u1, v0, R); point(d, N, tint, u1, v1, R); point(e, N, tint, u0, v1, R); index.push(i, i + 1, i + 2, i, i + 2, i + 3); return me; },
        tri(name, a, b, d, tint = 0xffffff, mid = 0.5) { const N = across(a, b, d), R = regions[name], i = point(a, N, tint, 0, 0, R); point(b, N, tint, 1, 0, R); point(d, N, tint, mid, 1, R); index.push(i, i + 1, i + 2); return me; },
        drum(name, x, y, z, r0, r1, h, k, tint = 0xffffff, per = 4) { const R = regions[name], up = (r0 - r1) / h, N = new THREE.Vector3(); for (let i = 0; i < k; i++) { const u = (i % per) / per, q = [[i, r0, 0, u], [i + 1, r0, 0, u + 1 / per], [i + 1, r1, 1, u + 1 / per], [i, r1, 1, u]].map(([j, r, w, s]) => { const a = j / k * TAU; return point([x + Math.sin(a) * r, y + w * h, z + Math.cos(a) * r], N.set(Math.sin(a), up, Math.cos(a)).normalize(), tint, s, w, R); }); index.push(q[0], q[1], q[2], q[0], q[2], q[3]); } return me; },
        /** A box without its floor: front (+z), sides and back out of `name`, its top out of `top`. */
        crate(name, x, y, z, w, h, d, tint = 0xffffff, top = name) { const [a, b, f, g] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2], Y = y + h; return me.quad(name, [a, y, f], [b, y, f], [b, Y, f], [a, Y, f], tint).quad(name, [b, y, f], [b, y, g], [b, Y, g], [b, Y, f], tint).quad(name, [b, y, g], [a, y, g], [a, Y, g], [b, Y, g], tint).quad(name, [a, y, g], [a, y, f], [a, Y, f], [a, Y, g], tint).quad(top, [a, Y, f], [b, Y, f], [b, Y, g], [a, Y, g], tint); },
        get size() { return index.length / 3; },
        geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor, Math.round), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(col, q => Math.min(255, Math.round(q))), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(Uint16Array.from(uv, q => Math.max(0, Math.min(65535, Math.round(q)))), 2, true)); g.setIndex(index); return g; },
    };
    return me;
}

// --- Materials ---
export const WIND = { time: { value: 0 }, tick(s) { WIND.time.value = (WIND.time.value + s) % 1000; } };
export function sway(material, key, glsl, fragment = null) {
    material.onBeforeCompile = s => { s.uniforms.uTime = WIND.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nmat4 plant = modelMatrix;\n#ifdef USE_INSTANCING\nplant = modelMatrix * instanceMatrix;\n#endif\nvec3 foot = plant[3].xyz;\n${glsl}`); fragment?.(s); };
    material.customProgramCacheKey = () => `whitebell-${key}`; return material;
}
export const glowing = (material, k = 1) => { material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += sampledDiffuseColor.rgb * smoothstep(0.3, 0.5, sampledDiffuseColor.r - sampledDiffuseColor.b) * ${k.toFixed(2)};`); }; material.customProgramCacheKey = () => `whitebell-glow${k}`; return material; };

export function lay(geo, material, list, { cell = 0, shadow = false, lit = true } = {}) {
    const out = new THREE.Group(), cells = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), size = cell && cell / ({ high: 1, medium: 0.8 }[quality().name] ?? 0.5);
    for (const o of list) { const k = size ? `${Math.floor(o[0] / size)},${Math.floor(o[2] / size)}` : ''; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); }
    for (const some of cells.values()) { const m = new THREE.InstancedMesh(geo, material, some.length); some.forEach(([x, y, z, turn = 0, s = 1, color], i) => { m.setMatrixAt(i, M.compose(V.set(x, F + y, z), Q.setFromEuler(Array.isArray(turn) ? E.set(...turn, 'YXZ') : E.set(0, turn, 0, 'YXZ')), Array.isArray(s) ? S.set(...s) : S.setScalar(s))); if (color !== undefined) m.setColorAt(i, raw(color)); }); m.castShadow = shadow; m.receiveShadow = lit; m.computeBoundingSphere(); out.add(m); }
    return out;
}
