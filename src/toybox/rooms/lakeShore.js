/**
 * What the lake lies in: its bed and banks, the woods in the morning sun, grandpa's hut, reeds, the two islets, lilies and weeds.
 *
 *   height(x, z)          how high the ground is, from the bed: flat where the solids stand, the shore from 860 outwards
 *   buildShore(group, L)  all of it; the hut and the trunks go into the lists of lookKit.js
 *   many(geo, material, list, more)   one mesh for every quarter of the lake that has any of [x, y, z, turn, [sx, sy, sz], colour] in it
 *   lump(geo, k, s)       a shape with bumps: a stone, an islet
 *   strip(w, steps), foliage(n, wide)   a blade that stands on the ground; a ball of n leaf cards (the stream grows both too)
 *
 * Nothing that stands out here is solid but the islets (lakeMap.js); the woods are further off than the plane can fly. How much grows follows the
 * graphics level: on "low" about a third of it. Every y is measured from the bed of the lake. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { bake, profile } from '../../core/meshkit.js';
import { cyl, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { LAKE } from './lakeMap.js';
import * as paint from './lakePaint.js';
import { soft, wet } from './lakeWater.js';
import { plainly, raw, slim } from './lookKit.js';

const F = groundLevel, TAU = Math.PI * 2, W = LAKE.water, OAK = 0x8a6a48, GREY = 0x9a9080, WHITE = 0xe9e4d4, TEAL = 0x3f7068, RED = 0xa8402e, STEEL = 0x8e979c, INK = 0x2c2e30;
const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, both = fn => { for (const s of [-1, 1]) fn(s); }, share = () => ({ high: 1, medium: 0.62 })[quality().name] ?? 0.34;
export const height = (x, z) => { const d = Math.pow(Math.abs(x) ** 4 + Math.abs(z * 1.07) ** 4, 0.25) + 60 * (noise(x / 210 + 5, z / 210) - 0.5); return -3 + 12 * noise(x / 90, z / 90 + 3) * noise(x / 260, z / 260) + 372 * ramp(860, 1150, d) + 90 * ramp(1150, 2700, d) * (0.4 + noise(x / 420, z / 420)); };

// --- The ground --------------------------------------------------------------------------------------------------------------------------------
/** Sand below, turf above, and where they meet the line the water leaves. */
const groundSkin = () => { const turf = paint.turf(); return wet(new THREE.MeshLambertMaterial({ map: paint.sand(), vertexColors: true }), 'ground', '', s => {
    s.uniforms.uTurf = { value: turf };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTurf;').replace('#include <map_fragment>', /* glsl */`
        vec3 sandy = texture2D(map, vMapUv).rgb * mix(vec3(1.0), texture2D(map, vMapUv.yx * 0.21 + 0.3).rgb * 1.16, 0.6), lawn = texture2D(uTurf, vSunk.xz / 170.0).rgb; vec3 patchy = texture2D(uTurf, vSunk.zx / 690.0).rgb; lawn *= 0.55 + patchy * vec3(1.0, 0.95, 1.1);
        float over = vSunk.y - uSurface, path = smoothstep(58.0, 34.0, abs(vSunk.x - 14.0 * sin(vSunk.z * 0.013)) + 24.0 * patchy.r) * step(vSunk.z, -880.0) * step(-1490.0, vSunk.z);
        float grown = smoothstep(9.0, 30.0, over + (lawn.g - 0.35) * 46.0) * (1.0 - 0.85 * path); sandy *= mix(0.62, 1.0, smoothstep(0.0, 9.0, abs(over - 1.0) + 8.0 * step(over, 0.0))) * (over < 0.0 ? 0.9 : 1.0);
        diffuseColor.rgb *= mix(sandy, lawn, grown);`);
}); };
function land(group, skin) {
    const [near, edge, out] = quality().shadows ? [24, 20, 9] : quality().detail ? [17, 15, 7] : [12, 11, 6], half = [...Array.from({ length: near }, (_, i) => 820 * i / near), ...Array.from({ length: edge }, (_, i) => 820 + 380 * i / edge), ...Array.from({ length: out + 1 }, (_, i) => 1200 + 1700 * (i / out) ** 1.3)], line = [...half.slice(1).map(v => -v).reverse(), ...half], n = line.length - 1, P = [], C = [], U = [], I = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = line[i], z = line[j], y = height(x, z), mud = ramp(0.42, 0.75, noise(x / 130 + 2, z / 130)), far = ramp(1250, 1800, Math.hypot(x, z)), v = y < W ? 1 - 0.34 * mud : 0.92 + 0.2 * noise(x / 80, z / 80) - 0.3 * far; P.push(x, F + y, z); U.push(x / 190, z / 190); C.push(v, v * (y < W ? 1 - 0.02 * mud : 1 - 0.05 * far), v * (y < W ? 1 - 0.14 * mud : 1 - 0.1 * far));
        if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', P, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, skin); m.receiveShadow = true; group.add(m);
}
export function lump(g, k, s, seed = 0) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = 1 - s / 2 + s * noise(x / k + seed, y / k + z / k * 0.8 + seed); P.setXYZ(i, x * q, y * q, z * q); } g.computeVertexNormals(); return g; }
function islets(group, skin) {
    const list = [], fine = quality().detail ? [34, 20] : [20, 12];
    LAKE.islets.forEach(([x, z, q], k) => { for (const g of [lump(new THREE.SphereGeometry(q, ...fine), 18, 0.09, k * 7).translate(x, F + W - q * 0.62, z), lump(new THREE.CylinderGeometry(q * 0.93, q * 1.06, W - q * 0.5, fine[0], 7, true), 30, 0.08, k * 5).translate(x, F + (W - q * 0.5) / 2, z)]) list.push({ geo: g, color: raw(0xe6ded0), t: {} }); });
    const uv = []; for (const { geo } of list) { const p = geo.toNonIndexed().attributes.position; for (let i = 0; i < p.count; i++) uv.push((p.getX(i) + p.getZ(i) * 0.3) / 150, (p.getZ(i) * 0.7 + p.getY(i)) / 150); } // (bake lays them out in the same order)
    const g = bake(list); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.userData = {}; const m = new THREE.Mesh(g, skin); m.castShadow = m.receiveShadow = true; group.add(m);
}

// --- Things there are many of ---------------------------------------------------------------------------------------------------------------------
export function many(geo, material, list, { shadow = false, lit = true, split = list.length > 90 } = {}) {
    const out = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), parts = [[], [], [], []]; for (const o of list) parts[split ? (o[0] < 0 ? 0 : 1) + (o[2] < 0 ? 0 : 2) : 0].push(o);
    for (const part of parts) if (part.length) { const mesh = new THREE.InstancedMesh(geo, material, part.length); part.forEach(([x, y, z, turn, s, color], i) => { mesh.setMatrixAt(i, M.compose(V.set(x, F + y, z), Q.setFromEuler(Array.isArray(turn) ? E.set(...turn, 'YXZ') : E.set(0, turn, 0)), Array.isArray(s) ? S.set(...s) : S.setScalar(s))); if (color !== undefined) mesh.setColorAt(i, typeof color === 'number' ? raw(color) : color); }); mesh.castShadow = shadow; mesh.receiveShadow = lit; mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 30; out.add(mesh); }
    return out;
}
/** A strip that stands on the ground, 1 high and w wide, narrowing to a tip; its colour runs from dark to light. */
export function strip(w, steps, tip = 0.1, dark = 0.42) {
    const pos = [], nor = [], col = [], uv = [], index = []; for (let i = 0; i <= steps; i++) { const t = i / steps, q = w * (1 - (1 - tip) * t ** 2.2) / 2, v = dark + (1.15 - dark) * t; for (const s of [-1, 1]) { pos.push(s * q, t, 0); nor.push(s * 0.5, 0.75, 0.45); col.push(v, v, v); uv.push((s + 1) / 2, t); } if (i < steps) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setIndex(index); return g;
}
const join = (parts, bare = true) => { const g = slim(bake(plainly(parts))); if (bare) g.deleteAttribute('uv'); return g; };

// --- In the water and along it --------------------------------------------------------------------------------------------------------------------
const AIRY = 'float up = max(0.0, (plant * vec4(transformed, 1.0)).y - uSurface), gust = sin(uTime * 1.1 + foot.x * 0.011 + foot.z * 0.007) + 0.4 * sin(uTime * 2.7 + foot.x * 0.05); transformed.x += up * up * 0.0009 * gust / max(length(plant[0].xyz), 0.01); transformed.z += up * up * 0.0005 * gust;';
function reeds(group) {
    const r = stream(31), blades = [], stalks = [], heads = [], few = share(), TONE = [0x8fa458, 0xa3ae66, 0x7c9850, 0xb8ab72];
    const clump = (cx, cz, w, count, foot) => { for (let i = 0; i < count; i++) { const x = cx + r(-w, w), z = cz + r(-w, w), y = foot(x, z), h = W - y + r(50, 150), keep = r() < few; if (keep) blades.push([x, y, z, [r(-0.1, 0.1), r(0, TAU), r(-0.13, 0.13)], [r(0.8, 1.3) / Math.sqrt(Math.max(few, 0.5)), h, 1], TONE[i % 4]]); if (i % 9 === 0 && (keep || i % 2)) { const q = h + 22; stalks.push([x + 4, y, z, 0, [1, q, 1], 0x8d9a58]); heads.push([x + 4, y + q, z, 0, r(0.85, 1.2), i % 2 ? 0x6b4428 : 0x7d5232]); } } };
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + r(-0.05, 0.05), x = Math.sin(a), z = Math.cos(a), k = 885 / Math.pow(x ** 4 + (z * 1.07) ** 4, 0.25); if (z < -0.5 && Math.abs(x) < 0.45) continue; clump(x * k, z * k, 46, 56, height); }
    for (const [x, z, q] of LAKE.islets) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; clump(x + Math.sin(a) * q * 0.72, z + Math.cos(a) * q * 0.72, 17, 24, () => W + 4); }
    const leaf = wet(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'reed', AIRY.replace('transformed.x +=', 'transformed.z += position.y * position.y * 16.0; transformed.x +='), soft), stiff = wet(new THREE.MeshLambertMaterial({ vertexColors: true }), 'stalk', AIRY);
    group.add(many(strip(6.4, quality().detail ? 4 : 3), leaf, blades), many(join([put(new THREE.CylinderGeometry(1.1, 1.7, 1, 4, 1, true), 0xffffff, 0, 0.5 - F, 0)]), stiff, stalks), many(join([put(lathe([[0, -36], [3.6, -34], [4.6, -28], [4.6, -4], [3.4, 1], [0.9, 2], [0.5, 20], [0, 21]], quality().detail ? 8 : 6), 0xffffff, 0, -F, 0)]), stiff, heads));
}
/** Is this a spot where a part must be found, a stage starts, or the jetty stands? */
const kept = (x, z, m) => LAKE.parts.some(q => Math.hypot(q[0] - x, q[2] - z) < m) || (Math.abs(x) < 130 && z < -280) || Math.hypot(x, z + 120) < 90;
function weeds(group) {
    const r = stream(36), few = share(), card = k => { const g = strip(1, quality().detail ? 6 : 4, 1, 0.6), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) { uv.setXY(i, (k + 0.02 + uv.getX(i) * 0.96) / 4, uv.getY(i)); p.setZ(i, 0.1 * p.getY(i) ** 2); } return g; };
    const kinds = [0, 1, 2, 3].map(() => []); for (let k = 0; k < 40; k++) { const cx = r(-810, 810), cz = r(-740, 740); if (kept(cx, cz, 110)) continue; const kind = k % 4, tall = [200, 165, 190, 110][kind] * r(0.6, 1.15); for (let i = 0; i < 15; i++) { const x = cx + r(-62, 62), z = cz + r(-62, 62), h = tall * r(0.55, 1.15), a = r(0, TAU); if (r() > few * 1.25) continue; for (const q of [0, 1.9]) kinds[kind].push([x, height(x, z) - 9, z, a + q, [h * (kind === 3 ? 0.62 : 0.5), h, 30], [0xe4f0c4, 0xf0ead0, 0xcfe0b4][i % 3]]); } }
    const skin = wet(new THREE.MeshLambertMaterial({ map: paint.weeds(), alphaTest: 0.4, vertexColors: true, side: THREE.DoubleSide }), 'weed', 'float s = position.y * position.y; transformed.z += s * 0.55 * sin(uTime * 0.8 + foot.x * 0.013 + foot.z * 0.02 - position.y * 1.8); transformed.x += s * 0.1 * sin(uTime * 0.63 + foot.z * 0.03 - position.y * 1.4);', soft);
    kinds.forEach((q, k) => { if (q.length) group.add(many(card(k), skin, q)); });
}
/** Lilies lie on the water and give with it. */
export const LILIES = [[-600, 230], [470, -300], [-140, 330], [560, 260], [-560, -330]];
function lilies(group) {
    const r = stream(37), leaves = [], stems = [], petals = [], fine = quality().detail, ride = 'vec2 at = (plant * vec4(transformed, 1.0)).xz; transformed.y += wave(at) / length(plant[1].xyz);';
    for (let i = 0; i < 70; i++) { const [cx, cz] = LILIES[i % 5], x = cx + r(-125, 125), z = cz + r(-115, 115), q = r(17, 36), a = r(0, TAU); if (!fine && i % 3 === 2) continue; leaves.push([x, W + 1.6, z, a, q, [0xa9d07a, 0xb9d884, 0x96c078, 0xd8b47c][i % 7 === 3 ? 3 : i % 3]]); stems.push([x, 0, z, [r(-0.07, 0.07), a, r(-0.07, 0.07)], [1, W - 1, 1], 0x7f8f4c]); if (i % 4 === 0) petals.push([x + 9, W + 3, z + 6, a, r(0.9, 1.25), i % 8 ? 0xffffff : 0xffd0dc]); }
    const g = new THREE.CircleGeometry(1, fine ? 22 : 13, 0.22, TAU - 0.44), rim = g.attributes.position; g.rotateX(-Math.PI / 2); for (let i = 1; i < rim.count; i++) rim.setY(i, 0.035 + 0.03 * Math.sin(i * 1.9)); g.computeVertexNormals();
    const leafSkin = wet(new THREE.MeshLambertMaterial({ map: paint.pad(), side: THREE.DoubleSide }), 'pad', ride, soft), plain = wet(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x2a2622 }), 'petal', ride, soft), stem = wet(new THREE.MeshLambertMaterial({ vertexColors: true }), 'stem', 'transformed.x += 9.0 * sin(position.y * 3.14159) * sin(uTime * 0.5 + foot.x) * step(position.y, 0.98);');
    const petal = (l, w) => { const q = new THREE.PlaneGeometry(w, l, 2, 3).translate(0, l / 2, 0), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / l; p.setX(i, p.getX(i) * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) * 1.05); p.setZ(i, -3.2 * Math.sin(t * Math.PI) + (p.getX(i) / w) ** 2 * 5); } q.computeVertexNormals(); return q; }, bloom = [];
    for (const [n, l, w, lean, c] of fine ? [[9, 17, 7.4, 1.16, 0xf6e6ea], [8, 15, 6.6, 0.8, 0xfbf4f4], [6, 12, 5.4, 0.42, 0xfffdf8]] : [[7, 17, 9, 1.1, 0xf6e6ea], [5, 13, 7, 0.55, 0xfffdf8]]) for (let i = 0; i < n; i++) bloom.push(put(petal(l, w).rotateX(lean).rotateY(i / n * TAU + l), c, 0, 1 - F, 0)); for (let i = 0; i < 9; i++) bloom.push(put(new THREE.ConeGeometry(0.9, 6, 4), 0xf0b838, Math.cos(i * 2.4) * 2.4, 4 - F, Math.sin(i * 2.4) * 2.4, { rz: -Math.cos(i * 2.4) * 0.4, rx: Math.sin(i * 2.4) * 0.4 }));
    group.add(many(g, leafSkin, leaves), many(join(bloom), plain, petals)); if (fine) group.add(many(join([put(new THREE.CylinderGeometry(0.9, 0.9, 1, 3, 5, true), 0xffffff, 0, 0.5 - F, 0)]), stem, stems));
}
function banks(group) {
    // Tufts, and what flowers among them
    const r = stream(39), n = Math.round(3400 * share() ** 1.3), tufts = [], bloom = [], g = [], TONE = [0x86a04c, 0x93ac56, 0x74923f, 0xaab264]; for (let i = 0; i < 4; i++) { const b = strip(3.6, 2, 0.1, 0.5), a = i * 2.5; g.push(put(b.scale(1, 15 + (i * 7) % 9, 1).rotateX(0.28 + 0.1 * (i % 3)).rotateY(a), null, Math.sin(a) * 3, -F, Math.cos(a) * 3)); }
    for (let i = 0; i < n; i++) { const a = r(0, TAU), d = r(1075, 1500) - (i % 3 ? 110 * r() : 0), x = Math.sin(a) * d * (1 + 0.1 * Math.abs(Math.sin(2 * a))), z = Math.cos(a) * d, y = height(x, z); if (y < W + 11 || (Math.abs(x) < 60 && z < 0) || (Math.abs(x - 90) < 300 && z < -1370)) continue; tufts.push([x, y - 1, z, r(0, TAU), r(0.8, 1.9), TONE[i % 4]]); if (i % 16 === 0) bloom.push([x + 6, y, z, r(0, TAU), r(0.8, 1.3), [0xf6f2e2, 0xe8c040, 0x8a78c8, 0xd8607a][(i / 16) % 4]]); }
    for (const [x, z, q] of LAKE.islets) for (let i = 0; i < 70 * share(); i++) { const a = r(0, TAU), k = q * Math.sqrt(r()) * 0.8; tufts.push([x + Math.cos(a) * k, W - q * 0.62 + Math.sqrt(q * q - k * k) * 0.99, z + Math.sin(a) * k, r(0, TAU), r(0.6, 1.1), TONE[i % 4]]); }
    const skin = wet(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'tuft', 'transformed.x += position.y * position.y * 0.006 * sin(uTime * 1.3 + foot.x * 0.02 + foot.z * 0.015);', soft), one = bake(g); one.userData = {}; group.add(many(one, skin, tufts));
    const head = [put(new THREE.CylinderGeometry(0.5, 0.6, 24, 3, 1, true), 0x6f9040, 0, 12 - F, 0)]; for (let i = 0; i < 6; i++) head.push(put(new THREE.CircleGeometry(3.2, 5).scale(1, 0.62, 1).translate(3.4, 0, 0).rotateX(-Math.PI / 2 + 0.3).rotateY(i * TAU / 6), 0xffffff, 0, 24 - F, 0)); group.add(many(join(head), skin, bloom));
}

// --- The woods ------------------------------------------------------------------------------------------------------------------------------------------
/** A ball of leaf cards of radius 1, each lit as the ball is. */
export function foliage(n, wide) {
    const r = stream(43), pos = [], nor = [], uv = [], v = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y); v.set(Math.cos(a) * q, y, Math.sin(a) * q); t.set(r(-1, 1), r(-1, 1), r(-1, 1)); t.addScaledVector(v, -0.6 * t.dot(v)).normalize(); b.crossVectors(v, t).normalize(); for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = v.clone().multiplyScalar(0.72).addScaledVector(t, e * wide).addScaledVector(b, f * wide); pos.push(...p); p.normalize().lerp(v, 0.5).normalize(); nor.push(...p); uv.push((e + 1) / 2, (f + 1) / 2); } }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); return g;
}
/** One storey of a spruce: shoots that hang out and down from the trunk. */
function storey(n) {
    const pos = [], nor = [], uv = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = TAU / n * 0.85, R = i % 2 ? 1 : 0.88, c = (d, e, y) => [Math.cos(a + e) * d, y, Math.sin(a + e) * d], P = [c(0.02, 0, 0.42), c(R * 0.62, -q, -0.02), c(R, 0, -0.24), c(R * 0.62, q, -0.02)], T = [[0.5, 0.5], [0.12, 0.72], [0.5, 1], [0.88, 0.72]]; for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(...P[k]); uv.push(...T[k]); const u = new THREE.Vector3(P[k][0], 0.75, P[k][2]).normalize(); nor.push(u.x, u.y, u.z); } }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); return g;
}
function woods(group, L) {
    const r = stream(44), level = quality(), leaves = [], hearts = [], needles = [], trunks = [], k = level.detail ? 1 : 0.62, BIRCH = [0x93ac4c, 0xa6b858, 0x80a048, 0xb9b45a], SPRUCE = [0x42683e, 0x4c7446, 0x385e40], clear = (x, z) => z < -1000 && Math.abs(x - 40) < 380;
    const blob = (x, y, z, s, c) => { leaves.push([x, y, z, [y, x, 0], Array.isArray(s) ? s : [s, s, s], c]); hearts.push([x, y, z, x, Array.isArray(s) ? s.map(v => v * 0.66) : s * 0.66, raw(c).multiplyScalar(0.5)]); };
    const tree = (x, z, i, big) => {
        const y = height(x, z) - 6; if (clear(x, z)) return;
        if (i % 5 < 3) { const h = r(470, 720) * big, lean = r(-34, 34), lz = r(-30, 30), top = t => [x + lean * t * t, y + h * t, z + lz * t * t]; trunks.push({ geo: tube([top(0), top(0.35), top(0.7), top(1)], 10 * big, level.detail ? 6 : 3, level.detail ? 7 : 5), color: 0xffffff, t: { y: F } }); const n = level.detail ? 7 : 5; for (let q = 0; q < n; q++) { const t = 0.42 + 0.58 * q / (n - 1), a = q * 2.4 + i, w = h * 0.15 * (1 - Math.abs(t - 0.62)), [tx, ty, tz] = top(t), s = h * r(0.13, 0.17) * (1.1 - 0.5 * Math.max(0, t - 0.6)); blob(tx + Math.cos(a) * w, ty, tz + Math.sin(a) * w, [s, s * 1.25, s], BIRCH[(i + q) % 4]); } }
        else { const h = r(620, 940) * big, n = level.detail ? 9 : 6; L.wood.push(put(new THREE.CylinderGeometry(7 * big, 15 * big, h * 0.5, 6, 1, true), 0x6a5442, x, y + h * 0.25, z)); for (let q = 0; q < n; q++) { const t = q / (n - 1), w = h * (0.235 - 0.19 * t) * r(0.9, 1.1); needles.push([x, y + h * (0.17 + 0.78 * t), z, q * 1.7 + i, [w, h * 0.17, w], SPRUCE[(i + q) % 3]]); } }
    };
    for (let i = 0; i < 46 * k; i++) { const a = i / (46 * k) * TAU + r(-0.04, 0.04), d = r(1330, 1620); tree(Math.sin(a) * d, Math.cos(a) * d, i, 0.92); } for (let i = 0; i < 52 * k; i++) { const a = (i + 0.5) / (52 * k) * TAU + r(-0.03, 0.03), d = r(1760, 2280); tree(Math.sin(a) * d, Math.cos(a) * d, i * 3 + 1, 1.12); }
    for (let i = 0; i < 60 * k; i++) { const a = r(0, TAU), d = r(1210, 1420), x = Math.sin(a) * d, z = Math.cos(a) * d, q = r(38, 76); if (Math.abs(x) < 330 && z < -900) continue; blob(x, height(x, z) + q * 0.45, z, [q * 1.2, q, q * 1.2], [0x6f9040, 0x86a04a, 0x5f8440][i % 3]); } for (const [x, z, q] of [[-240, -1400, 54], [-310, -1460, 70], [420, -1420, 62], [500, -1490, 80]]) blob(x, height(x, z) + q * 0.4, z, [q * 1.2, q, q * 1.2], 0x7a9a48);
    const wind = 'vec3 far_ = foot; float gust = sin(uTime * 0.7 + far_.x * 0.004) + 0.5 * sin(uTime * 1.7 + far_.z * 0.01); transformed += vec3(0.02, 0.006, 0.014) * gust + 0.007 * sin(uTime * vec3(3.1, 2.3, 2.7) + position.zxy * 9.0);', leafy = (map, key, glow) => wet(new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, emissive: glow }), key, wind, soft);
    group.add(many(foliage(level.shadows ? 24 : level.detail ? 17 : 11, level.detail ? 0.56 : 0.72), leafy(paint.sprig(false), 'leaf', 0x0e1206), leaves, { lit: false }), many(new THREE.IcosahedronGeometry(1, 0), wet(new THREE.MeshLambertMaterial(), 'heart'), hearts, { lit: false }), many(storey(level.detail ? 13 : 9), leafy(paint.sprig(true), 'needle', 0x060a06), needles, { lit: false }));
    const g = bake(plainly(trunks)), at = []; const p = g.attributes.position; for (let i = 0; i < p.count; i++) at.push((p.getX(i) + p.getZ(i)) / 46, p.getY(i) / 150); g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2)); g.userData = {}; group.add(new THREE.Mesh(slim(g), new THREE.MeshLambertMaterial({ map: paint.birch(), vertexColors: true })));
    // The far side, where the mist has not gone yet
    const far = new THREE.Mesh(new THREE.CylinderGeometry(2680, 2680, 560, 40, 1, true).translate(0, 280, 0), new THREE.MeshBasicMaterial({ map: paint.treeline(), transparent: true, side: THREE.BackSide, depthWrite: false, fog: false })); far.position.y = F + W + 60; far.renderOrder = -1; group.add(far);
}

// --- Grandpa's hut -----------------------------------------------------------------------------------------------------------------------------------------
function hut(L) {
    const y = height(0, -1500) - 6, turn = { ry: 0.12 }, at = list => inside(list, 90, y, -1560, turn), w = at(L.wood), m = at(L.matt), p = at(L.paint), s = at(L.metal), l = at(L.lamp), r = stream(46), fine = quality().detail, LOG = [0x8a6140, 0x7c5638, 0x946a48], lie = { rz: Math.PI / 2 }, along = { rx: Math.PI / 2 }, n = fine ? 9 : 6;
    for (let i = 0; i < 9; i++) { const v = 34 + i * 29; for (const z of [170, -170]) w(cyl(15.4, 15.4, 560, n), LOG[i % 3], 0, v, z, lie); both(q => { w(cyl(15.4, 15.4, 384, n), LOG[(i + 1) % 3], q * 256, v + 13, 0, along); for (const z of [170, -170]) w(cyl(13, 13, 1.4, 10), 0xc79d6c, q * 280.6, v, z, lie); w(cyl(13, 13, 1.4, 10), 0xc79d6c, q * 256, v + 13, 192.6, along); }); }
    for (let i = 0; i < (fine ? 26 : 10); i++) m(lump(new THREE.IcosahedronGeometry(r(17, 27), 1), 14, 0.3, i), [0x8f8c84, 0x7c7a72, 0x9c968a][i % 3], -280 + i * (fine ? 22.4 : 62), 8, 176 + r(-4, 8), { sy: 0.7 });
    // Shingles in rows, moss on the lower ones; the gables boarded
    const slope = Math.atan2(190, 300), rows = fine ? 11 : 5, len = 365; both(q => { for (let i = 0; i < rows; i++) { const d = (i + 0.5) / rows * len, x = q * (306 - Math.cos(slope) * d), v = 282 + Math.sin(slope) * d; for (let k = 0; k < (fine ? 12 : 1); k++) { const wide = fine ? 36 : 430, z = fine ? -198 + k * 36 + (i % 2) * 9 : 0; w(new THREE.BoxGeometry(len / rows + 9, 5, wide - 1), fine && r() < 0.16 - i * 0.01 ? 0x7d8450 : [0x7a5a4a, 0x6c5042, 0x86654f, 0x735646][(i * 5 + k * 3) % 4], x, v + r(0, 2.4), z, { rz: -q * (slope - 0.05), ry: fine ? r(-0.012, 0.012) : 0 }); } } });
    w(cushion(20, 12, 440, 3), 0x5e4636, 0, 478, 0); for (const z of [178, -178]) { for (let i = 0; i < 15; i++) { const x = -252 + i * 36, h = 186 * (1 - Math.abs(x) / 292); if (h > 8) w(new THREE.BoxGeometry(34.6, h, 7), i % 2 ? 0x9a7450 : 0x8d6845, x, 284 + h / 2, z); } } both(q => w(new THREE.BoxGeometry(368, 15, 8), WHITE, q * 152, 374, 214, { rz: -q * slope })); m(new THREE.CircleGeometry(20, 20), INK, 0, 378, 183); w(new THREE.TorusGeometry(21, 4, 6, 20), WHITE, 0, 378, 183);
    // Door, step, lamp; a window somebody has left the light on behind
    w(new THREE.BoxGeometry(112, 206, 8), WHITE, -110, 118, 188); for (let i = 0; i < 5; i++) p(new THREE.BoxGeometry(18, 190, 6), i % 2 ? TEAL : 0x47796f, -148 + i * 19, 114, 192); for (const v of [50, 170]) p(new THREE.BoxGeometry(94, 13, 4), 0x356058, -110, v, 196); p(new THREE.BoxGeometry(13, 128, 4), 0x356058, -110, 110, 196, { rz: 0.6 }); s(ball(5, 10), 0xc8a050, -74, 108, 199); w(lathe([[0, 0], [20, 0], [19, 7], [0, 6]], 16), 0x8f6a44, -110, 190, 197, along); // (a heart's place, for a wreath)
    l(new THREE.PlaneGeometry(118, 92), 0xffd98e, 110, 168, 187.4); p(new THREE.BoxGeometry(60, 92, 1), 0xd88c5a, 66, 168, 188.4, { sx: 0.5 }); p(new THREE.BoxGeometry(60, 92, 1), 0xd88c5a, 154, 168, 188.4, { sx: 0.5 }); both(q => { w(new THREE.BoxGeometry(9, 110, 12), WHITE, 110 + q * 62, 168, 190); w(new THREE.BoxGeometry(132, 9, 12), WHITE, 110, 168 + q * 50, 190); p(new THREE.BoxGeometry(34, 104, 5), TEAL, 110 + q * 88, 168, 190); for (let i = 0; i < 6; i++) p(new THREE.BoxGeometry(28, 3, 3), 0x5c8f84, 110 + q * 88, 128 + i * 16, 193, { rx: 0.5 }); }); w(new THREE.BoxGeometry(4, 100, 9), WHITE, 110, 168, 190); w(new THREE.BoxGeometry(122, 4, 9), WHITE, 110, 172, 190); w(cushion(134, 20, 24, 3), 0x8a6244, 110, 104, 200);
    for (let i = 0; i < (fine ? 15 : 7); i++) { const x = 52 + i * (fine ? 8.2 : 18); m(ball(8.4, 8), [0x5f8a40, 0x6f9848][i % 2], x, 116, 200 + r(-5, 5), { sy: 0.8 }); m(ball(5, 7), [0xd8483a, 0xe8607a, 0xf0e8dc][i % 3], x + r(-3, 3), 124 + r(0, 7), 204 + r(-5, 5)); }
    // The porch: a deck, two posts, a roof of its own, the bench, his boots... one of them
    for (let i = 0; i < 9; i++) w(new THREE.BoxGeometry(44, 8, 104), [GREY, 0xa39a88, 0x8d8474][i % 3], -236 + i * 45, 12, 248); both(q => { w(cyl(8, 9, 226, 10), 0x94704e, q * 196 - 10, 124, 288); w(cushion(9, 9, 62, 2), 0x94704e, q * 196 - 10, 208, 264, { rx: -0.7 }); }); w(new THREE.BoxGeometry(440, 13, 13), 0x85613f, -10, 238, 288); for (let i = 0; i < (fine ? 14 : 5); i++) w(new THREE.BoxGeometry(fine ? 33 : 92, 5, 132), [0x7a5a4a, 0x6c5042, 0x86654f][i % 3], -224 + i * (fine ? 33 : 107), 258, 242, { rx: 0.22 });
    w(cushion(150, 8, 34, 2), OAK, 110, 52, 214); w(cushion(150, 26, 6, 2), 0x9a7650, 110, 84, 199, { rx: -0.12 }); both(q => w(cushion(8, 42, 30, 2), 0x7a5c3e, 110 + q * 62, 30, 214)); p(cushion(17, 9, 40, 4), 0x4f5c3a, -40, 21, 228, { ry: 0.3 }); p(cyl(9.6, 9, 44, 12), 0x56643e, -44, 44, 216, { ry: 0.3 }); // (the other lies at the bottom of the lake)
    s(lathe([[0, 0], [15, -2], [17, -9], [15, -10], [0, -4]], 14), INK, -34, 224, 236); l(ball(6, 10), 0xffe6a8, -34, 214, 236); p(tube([[-34, 224, 236], [-34, 234, 236]], 1, 2, 4), INK);
    // Firewood to the eaves, an axe in its block, the bicycle that has only one wheel left, the chimney
    for (let i = 0; i < (fine ? 42 : 16); i++) { const q = i % 7, v = Math.floor(i / 7); m(cyl(12, 12, 60, 8), 0x8a7458, 304, 17 + v * 22, -120 + q * 25 + (v % 2) * 12, lie); w(cyl(10.6, 10.6, 1, 8), [0xdcb47e, 0xcfa36c][i % 2], 335, 17 + v * 22, -120 + q * 25 + (v % 2) * 12, lie); }
    m(cyl(27, 30, 44, 12), 0x86694a, 372, 22, 196); w(cyl(25, 25, 1.4, 12), 0xd8b07c, 372, 45, 196); w(cyl(2.6, 3.2, 84, 7), 0xc09058, 386, 82, 196, { rz: -0.42 }); s(profile([[0, -7], [26, -11], [26, 11], [0, 7]], 6), STEEL, 362, 50, 196, { rz: -1.8 });
    const b = inside(L.metal, -300, y + 4, -1352, { ry: -0.5, rx: -0.1 }), tyre = inside(L.paint, -300, y + 4, -1352, { ry: -0.5, rx: -0.1 }), bar = (a, c, t = 2.6) => tyre(tube([a, a.map((v, i) => (v + c[i]) / 2), c], t, 2, 6), RED); tyre(new THREE.TorusGeometry(44, 4, 6, 26), INK, -62, 46, 0); b(new THREE.TorusGeometry(40, 1.6, 5, 26), STEEL, -62, 46, 0); for (let i = 0; i < 9; i++) b(cyl(0.6, 0.6, 80, 3), STEEL, -62, 46, 0, { rz: i * TAU / 18 }); bar([-62, 46, 0], [-14, 40, 0]); bar([-14, 40, 0], [-32, 98, 0]); bar([-62, 46, 0], [-30, 88, 0]); bar([-30, 88, 0], [42, 92, 0]); bar([-14, 40, 0], [42, 86, 0]); bar([38, 108, 0], [64, 6, 0]); b(tube([[38, 108, -22], [46, 114, -8], [40, 110, 0], [46, 114, 8], [38, 108, 22]], 2, 10, 6), STEEL); tyre(cushion(28, 6, 13, 3), 0x5a3a26, -33, 102, 0);
    for (let i = 0; i < 8; i++) for (let k = 0; k < (fine ? 4 : 1); k++) m(new THREE.BoxGeometry(fine ? 28 : 58, 19, fine ? 28 : 58), [0xa8644c, 0x95543f, 0xb37358, 0x8a5040][(i * 3 + k) % 4], 150 + (fine ? (k % 2 - 0.5) * 29 : 0), 384 + i * 20, -60 + (fine ? (k >> 1) * 29 - 14.5 : 0)); m(cushion(70, 10, 70, 2), 0x8f8a80, 150, 546, -60);
}

export function buildShore(group, L) {
    const skin = groundSkin(); land(group, skin); islets(group, skin); woods(group, L); hut(L); banks(group); reeds(group); weeds(group); lilies(group);
}
