/**
 * What grows along the stream: grass bent by the storm, reeds and cattails, the flowers of a wet meadow, toadstools, burdock leaves as large as sails,
 * stones with moss on them, pollard willows by the water, and the woods round it all.
 *
 *   buildGrowth(group)               all of it. How much of it follows the graphics level: on "low" about a quarter
 *   dry(x, z, r)                     is there room for something of radius r beside the water, and not in the line of sight from the start to the fortress?
 *   scatter(geo, material, list, o)  one mesh for every square of the meadow that has any of [x, y, z, turn, size, colour] in it, so that what is behind the
 *                                    boat is not drawn
 * Nothing that stands out here is solid but the stones in the water (streamMap.js). Every y is measured from the floor. Nothing three.js is built when
 * this module loads.
 */
import { groundLevel as F } from '../../config.js';
import { bake } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { noise, put, stream as random, tube } from '../../world/roomKit.js';
import { lathe } from './atticClutter.js';
import { bakeGrain } from './grainKit.js';
import { birch, rind, sprig, treeline } from './lakePaint.js';
import { foliage, lump, strip } from './lakeShore.js';
import { soft } from './lakeWater.js';
import { plainly, raw, slim } from './lookKit.js';
import { edgeAt, groundAt, height } from './streamLand.js';
import { DAM_S, GATE_S, ROCKS, SAMPLES, STREAM, STREAM_MAP, at, find, restLevel, widthAt } from './streamMap.js';
import { burdock, grass as blades, rock, withe } from './streamPaint.js';
import { sway } from './streamShade.js';

/** A picture of leaves or blades: seen from all sides, so it needs no sharpening for slant ones. */
const plain = t => { t.anisotropy = 1; return t; };
const TAU = Math.PI * 2, share = () => ({ high: 1, medium: 0.6 })[quality().name] ?? 0.26, END = SAMPLES.s.at(-1);

export function dry(x, z, r) {
    if (find(x, z).e < r) return false;
    const [ax, , az] = STREAM_MAP.starts[0], [bx, bz] = at(STREAM.lodge.s, STREAM.lodge.c), l = Math.hypot(bx - ax, bz - az), k = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, off = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l;
    return !(k > -200 && k < l && off < 60 + k * 0.1 && r > 30);
}
export function scatter(geo, material, list, { shadow = false, lit = true, cell = 820 } = {}) {
    const out = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), parts = new Map();
    cell *= { high: 1, medium: 1.4 }[quality().name] ?? 2.2; // (fewer, larger pieces where draw calls cost more than corners)
    for (const o of list) { const key = `${Math.round(o[0] / cell)} ${Math.round(o[2] / cell)}`; if (!parts.has(key)) parts.set(key, []); parts.get(key).push(o); }
    for (const part of parts.values()) {
        const mesh = new THREE.InstancedMesh(geo, material, part.length);
        part.forEach(([x, y, z, turn, s, color], i) => { mesh.setMatrixAt(i, M.compose(V.set(x, F + y, z), Q.setFromEuler(Array.isArray(turn) ? E.set(...turn, 'YXZ') : E.set(0, turn, 0)), Array.isArray(s) ? S.set(...s) : S.setScalar(s))); if (color !== undefined) mesh.setColorAt(i, typeof color === 'number' ? raw(color) : color); });
        mesh.castShadow = shadow; mesh.receiveShadow = lit; mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 30; out.add(mesh);
    }
    return out;
}
const join = parts => { const g = slim(bake(plainly(parts))); g.deleteAttribute('uv'); return g; }, near = o => { o.userData.noMirror = true; return o; };
const WIND = 'float gust = sin(uTime * 1.3 + foot.x * 0.011 + foot.z * 0.008) + 0.4 * sin(uTime * 3.1 + foot.x * 0.05);', leafy = (key, glsl, more = {}) => sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...more }), key, WIND + glsl, soft);

// --- Stones -----------------------------------------------------------------------------------------------------------------------------------------
/** Grey above, green where moss holds, dark and slimy at the water. `wet`: how high the water stands on it. */
function weathered(g, tone, seed, wet) {
    const P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), a = raw(tone), moss = raw(0x6f8c3a), slime = raw(0x3e4630), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise(x / 9 + seed, z / 9 + y / 11), k = Math.max(0, Math.min(1, (N.getY(i) - 0.35 + (n - 0.5) * 1.5) * 2.2)); c.copy(a).multiplyScalar(0.86 + 0.3 * n).lerp(moss, k * 0.85).lerp(slime, 0.8 * Math.max(0, Math.min(1, (wet + 5 + n * 5 - y) / 5))); c.toArray(C, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
function stones(group) {
    const fine = quality().detail, TONE = [0xb4b6ae, 0xc2bcae, 0xa2a8a4, 0xc8c0ae], big = [], r = random(17), small = [[], [], []];
    ROCKS.forEach((o, i) => { const y = restLevel(o.s), one = (g, dy, wet) => big.push({ geo: weathered(g, TONE[i % 4], i * 5, wet), color: null, t: { x: o.x, y: F + y + dy, z: o.z } }); one(lump(new THREE.SphereGeometry(o.r * 1.12, fine ? 26 : 14, fine ? 17 : 9), o.r * 0.7, 0.16, i * 9), o.up - o.r, o.r - o.up); one(lump(new THREE.CylinderGeometry(o.r * 1.04, o.r * 1.9, 46, fine ? 20 : 11, 2, true), o.r, 0.2, i * 7), -24, 24); });
    const skin = rock(), g = bakeGrain(big, 64), mesh = new THREE.Mesh(slim(g), new THREE.MeshLambertMaterial({ map: skin, vertexColors: true })); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    for (let i = 0; i < (fine ? 430 : 200); i++) { const k = Math.floor(r(0, SAMPLES.x.length)), [x, z] = at(SAMPLES.s[k], (i % 2 ? 1 : -1) * (SAMPLES.w[k] + r(-20, 22))), e = find(x, z).e; if (e < -24 || e > 24) continue; const q = r(3.4, e > 2 ? 14 : 9) * (i % 7 ? 1 : 1.3); small[i % 3].push([x, groundAt(x, z) + q * 0.14, z, [0, r(0, TAU), r(-0.2, 0.2)], [q * r(0.9, 1.3), q * 0.72, q], raw(TONE[i % 4]).multiplyScalar(e < 3 ? 0.66 : 0.95)]); }
    const pebble = new THREE.MeshLambertMaterial({ map: skin }); small.forEach((list, i) => group.add(near(scatter(lump(new THREE.IcosahedronGeometry(1, fine ? 1 : 0), 0.7, 0.34, i * 3), pebble, list, { cell: 1300 }))));
}

// --- Low things ---------------------------------------------------------------------------------------------------------------------------------------
function grass(group) {
    const r = random(31), few = share(), count = Math.round(7600 * few), list = [], TONE = [0x8cab4e, 0x7a9c44, 0xa3b45c, 0x6c9040, 0xb4b468], pos = [], nor = [], uv = [], cards = quality().detail ? 3 : 2;
    for (let i = 0; i < cards; i++) { const a = i * Math.PI / cards, c = Math.cos(a), s = Math.sin(a); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push((u - 0.5) * c, v, (u - 0.5) * s); nor.push((u - 0.5) * c * 0.7, 1, (u - 0.5) * s * 0.7); uv.push(u, v); } }
    for (let i = 0; i < count * 3 && list.length < count; i++) { // thick along the banks, thinner away from them
        const k = Math.floor(r(0, SAMPLES.x.length)), out = i % 3 ? r(10, 62) : r(50, 270), [x, z] = at(SAMPLES.s[k], (i % 2 ? 1 : -1) * (SAMPLES.w[k] + out)), e = edgeAt(x, z); if (e < 10) continue;
        const h = (r(13, 25) + (e > 60 ? r(0, 15) : 0)) * (few < 0.5 ? 1.35 : 1), w = h * r(1.1, 1.6) * (few < 0.5 ? 1.25 : 1); list.push([x, groundAt(x, z) - 1.5, z, [r(-0.12, 0.12), r(0, TAU), r(-0.12, 0.12)], [w, h, w], TONE[i % 5]]);
    }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
    group.add(near(scatter(g, leafy('grass', 'transformed.x += position.y * position.y * 0.14 * gust;', { map: plain(blades()), alphaTest: 0.45, vertexColors: false }), list, { cell: 900, lit: false })));
}
function reeds(group) {
    const r = random(33), few = share(), fine = quality().detail, blades = [], stalks = [], heads = [], TONE = [0x8fa458, 0xa3ae66, 0x7c9850, 0xc0b074];
    for (let i = 0; i < 46; i++) {
        const s = r(80, END - 60), side = i % 2 ? 1 : -1, c = side * (widthAt(s) + r(0, 12)); if (Math.abs(s - GATE_S) < 90 || Math.abs(s - DAM_S) < 120) continue;
        for (let k = 0; k < 30; k++) { const [cx, cz] = at(s, c), x = cx + r(-24, 24), z = cz + r(-24, 24), keep = r() < few * 1.3, h = r(50, 98); if (edgeAt(x, z) < -20) continue; const y = groundAt(x, z); if (keep) blades.push([x, y, z, [r(-0.1, 0.12), r(0, TAU), r(-0.14, 0.14)], [fine ? 1 : 1.6, h, 1], TONE[k % 4]]); if (k % 9 === 0) { stalks.push([x + 3, y, z, 0, [1, h + 15, 1], 0x93a05c]); heads.push([x + 3, y + h + 15, z, r(0, 3), r(0.85, 1.15), k % 2 ? 0x6b4428 : 0x7d5232]); } }
    }
    const BEND = 'float up = max(0.0, (plant * vec4(transformed, 1.0)).y - foot.y); transformed.x += up * up * 0.0007 * gust;';
    group.add(near(scatter(strip(5.6, fine ? 4 : 2), leafy('reed', `${BEND} transformed.z += position.y * position.y * 13.0;`), blades, { cell: 1200 })), near(scatter(join([put(new THREE.CylinderGeometry(1, 1.6, 1, 4, 1, true), 0xffffff, 0, 0.5 - F, 0)]), leafy('stalk', BEND), stalks, { cell: 1300 })));
    // A head bends with the top of its stalk, 90 above the foot or so
    group.add(near(scatter(join([put(lathe([[0, -30], [3.2, -28], [3.9, -24], [3.9, -5], [3, -1], [0.8, 0], [0.5, 14], [0, 15]], fine ? 9 : 5), 0xffffff, 0, -F, 0)]), leafy('head', 'transformed.x += (80.0 + position.y) * (80.0 + position.y) * 0.0007 * gust;'), heads, { shadow: true, cell: 1300 })));
}
/** Flowers of a wet meadow: a stalk with leaves and a head of petals, in the colour of the instance but for the stalk. */
function bloom(petals, l, w, lean, up = 0) {
    const out = [put(new THREE.CylinderGeometry(0.45, 0.7, 1, 3, 1, true).scale(1, 24, 1), 0x6f9040, 0, 12 - F, 0), put(new THREE.SphereGeometry(1, 5, 3).scale(1.9, 1.9, 1.9), 0xe0a428, 0, 24.6 - F, 0, { sy: 0.7 })], gold = out.pop();
    for (let i = 0; i < petals; i++) out.push(put(new THREE.CircleGeometry(1, 4).scale(l / 2, w / 2, 1).translate(l / 2 + 0.6, 0, 0).rotateX(-Math.PI / 2).rotateZ(lean).rotateY(i * TAU / petals), 0xffffff, 0, 24 + up - F, 0));
    for (const a of [0.5, 2.9]) out.push(put(new THREE.CircleGeometry(1, 4).scale(5.5, 1.6, 1).translate(5, 0, 0).rotateX(-Math.PI / 2).rotateZ(0.5).rotateY(a), 0x7c9c48, 0, 7 - F, 0));
    return join([...out, gold]);
}
function flowers(group) {
    const r = random(35), few = share(), kinds = [[], [], []], caps = [], leaves = [], stalks = [], fine = quality().detail;
    for (let i = 0; i < 760 * few; i++) { // in patches, each of one kind
        const k = Math.floor(r(0, SAMPLES.x.length)), [x, z] = at(SAMPLES.s[k], (i % 2 ? 1 : -1) * (SAMPLES.w[k] + r(14, 190))), e = edgeAt(x, z); if (e < 13) continue;
        const patch = noise(x / 130 + 7, z / 130), kind = e < 42 ? 0 : patch > 0.5 ? 1 : 2, h = kind ? r(0.7, 1.2) : r(0.5, 0.8); kinds[kind].push([x, groundAt(x, z), z, [r(-0.15, 0.15), r(0, TAU), r(-0.15, 0.15)], [h * 1.15, h, h * 1.15], [[0xffd630, 0xf8c820], [0xffffff, 0xfff4e0], [0x9a8fe8, 0xe87aa8]][kind][i % 2]]);
    }
    const nod = 'transformed.x += position.y * position.y * 0.004 * gust;'; // kingcups at the water; ox-eyes; cranesbill and ragged robin
    [[5, 5.4, 5, 0.42], [fine ? 9 : 6, 6, fine ? 2.4 : 3.4, 0.08], [5, 5, 4.4, 0.3]].forEach((o, i) => { if (kinds[i].length) group.add(near(scatter(bloom(...o), leafy('bloom', nod), kinds[i], { cell: 1300 }))); });
    for (let i = 0; i < 64; i++) {
        const k = Math.floor(r(0, SAMPLES.x.length)), [x, z] = at(SAMPLES.s[k], (i % 2 ? 1 : -1) * (SAMPLES.w[k] + r(26, 170))); if (!dry(x, z, 16)) continue; const y = groundAt(x, z);
        if (i % 2) { caps.push([x, y - 1, z, [r(-0.1, 0.1), r(0, TAU), r(-0.1, 0.1)], r(0.5, 1.15)]); if (fine && i % 4 === 1) caps.push([x + r(14, 22), y - 1, z + r(-12, 12), r(0, 6), r(0.26, 0.45)]); }
        else for (let j = 0; j < 5; j++) { const a = j * 1.26 + i, l = r(40, 62), up = 0.3 + 0.16 * (j % 2); leaves.push([x + Math.sin(a) * 15, y + 9 + j * 2.4, z + Math.cos(a) * 15, [-up, a, r(-0.15, 0.15)], [l, l, l], [0xffffff, 0xe8f0d8, 0xf4f4d0][j % 3]]); stalks.push([x, y - 1, z, [Math.PI / 2 - 0.62, a, 0], [1, 19, 1], 0xa9b070]); }
    }
    // Fly agarics that the rain has brought out
    const red = 0xb8321f, cap = [[14.4, 18.4], [13.6, 20.4], [11.4, 24.6], [7.4, 28], [3, 29.6], [0, 30]], mid = fine ? 20 : 10, parts = [put(lathe([[0, 0], [5.6, 0], [6, 2], [4.4, 5], [3.5, 12], [3.3, 20]], fine ? 12 : 7), 0xf2ecda, 0, -F, 0), put(lathe(cap, mid), red, 0, -F, 0), put(lathe([[3.3, 20.6], [14.4, 18.4]], mid), 0xe6dcc2, 0, -F, 0), put(lathe([[3.4, 16], [7, 13.4], [7.4, 12]], fine ? 14 : 8), 0xf6f0e0, 0, -F, 0)];
    for (let j = 0; j < (fine ? 17 : 7); j++) { const a = j * 2.4, q = 12.6 * Math.sqrt((j + 0.6) / 17), y = 30 - 11.2 * (q / 14.2) ** 2.4; parts.push(put(new THREE.SphereGeometry(1, fine ? 6 : 4, 3).scale(1.5 - q * 0.05, 0.7, 1.4 - q * 0.05), 0xfff8ea, Math.sin(a) * q, y - F, Math.cos(a) * q, { rx: q * 0.06 * Math.cos(a), rz: -q * 0.06 * Math.sin(a) })); }
    group.add(near(scatter(join(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x080302 }), caps, { shadow: true, cell: 1100 })));
    // Burdock: each leaf a sheet that dips at its edges
    const g = new THREE.PlaneGeometry(0.92, 1, fine ? 4 : 2, fine ? 5 : 2).translate(0, 0.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.1 * Math.cos(x * 5.4) - 0.3 * y * y - 0.1 * Math.abs(Math.sin(y * 16)) * Math.abs(x)); } g.rotateX(Math.PI / 2); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    group.add(near(scatter(g, sway(new THREE.MeshLambertMaterial({ map: plain(burdock()), alphaTest: 0.5, side: THREE.DoubleSide }), 'burdock', `${WIND} transformed.y += position.z * position.z * 0.05 * gust;`, soft), leaves, { shadow: true, cell: 1100 })), near(scatter(join([put(new THREE.CylinderGeometry(0.9, 1.5, 1, 5, 1, true), 0xffffff, 0, 0.5 - F, 0)]), new THREE.MeshLambertMaterial({ vertexColors: true }), stalks, { cell: 1100 })));
}

// --- Trees -----------------------------------------------------------------------------------------------------------------------------------------------
const BREEZE = ' transformed += vec3(0.02, 0.006, 0.014) * gust + 0.006 * sin(uTime * vec3(3.1, 2.3, 2.7) + position.zxy * 9.0);';
function trees(group) {
    const r = random(44), { detail, shadows } = quality(), leaves = [], hearts = [], far = [], farHearts = [], white = [], brown = [], withes = [], wood = [], TONE = [0x86a048, 0x98b054, 0x6f9040, 0xaab45c];
    const blob = (to, core, x, y, z, s, c) => { to.push([x, y, z, [y, x, 0], [s, s * (0.72 + 0.25 * Math.abs(Math.sin(x * 7 + y))), s], c]); core.push([x, y, z, x, s * 0.7, raw(c).multiplyScalar(0.52)]); };
    // Pollard willows by the water, their heads on short thick trunks
    for (const [s, side] of [[230, 1], [700, 1], [1290, -1], [1560, 1], [2080, -1], [2300, 1], [3060, 1], [3420, 1], [4760, 1], [5000, -1], [5240, 1], [5460, -1]]) {
        const [x, z] = at(s, side * (widthAt(s) + 165)); if (find(x, z).e < 125 || !dry(x, z, 31)) continue; const y = groundAt(x, z), n = detail ? 14 : 8, lean = r(-9, 9), t = { x, y: F + y, z };
        wood.push({ geo: lump(lathe([[38, -6], [31, 6], [25, 26], [22, 60], [23, 92], [30, 112], [36, 128], [30, 144], [14, 150], [0, 150]], n), 15, 0.26, s), color: 0xb8a68c, t: { ...t, rz: lean * 0.008 } }); for (let k = 0; k < (detail ? 6 : 3); k++) { const a = k * 1.05 + s; wood.push({ geo: tube([[Math.sin(a) * 22, 10, Math.cos(a) * 22], [Math.sin(a) * 38, 0, Math.cos(a) * 38], [Math.sin(a + 0.2) * 58, -8, Math.cos(a + 0.2) * 58]], 5.4, 4, detail ? 6 : 4), color: 0xa8967c, t }); }
        for (let k = 0; k < (detail ? 58 : 30); k++) { const a = k * 2.4, l = r(74, 128); withes.push([x + Math.sin(a) * 15, y + 130 + r(0, 14), z + Math.cos(a) * 15, [0, a, r(-0.1, 0.1)], [l * (detail ? 1 : 1.5), l, l * (k % 3 ? 0.9 : 0.55)], [0x8fa85c, 0xa0b468, 0x7c9850, 0xaeb46c][k % 4]]); }
    }
    // Alders and birches farther off, a wood all round the meadow
    const some = detail ? 150 : 84; for (let i = 0; i < some; i++) { const a = i / some * TAU + r(-0.02, 0.02), d = r(1500, 2500), x = Math.sin(a) * d, z = -100 + Math.cos(a) * d, y = height(x, z) - 6, h = r(380, 660), b = i % 3 === 0; (b ? white : brown).push([x, y, z, [r(-0.03, 0.03), a, r(-0.03, 0.03)], [b ? 1 : 1.3, h, b ? 1 : 1.3], b ? 0xffffff : 0x9a8670]); const n = detail ? 7 : 4; for (let k = 0; k < n; k++) { const u = k / (n - 1), q = k * 2.4 + i, w = (b ? 52 : 84) * r(0.7, 1.2) * (1 - Math.abs(u - 0.35)), s = (b ? 74 : 96) * r(0.75, 1.25) * (1.15 - 0.4 * u) * (detail ? 1 : 1.3); blob(far, farHearts, x + Math.cos(q) * w, y + h * (0.5 + 0.46 * u), z + Math.sin(q) * w, s, b ? [0xa4b65a, 0xb4bc62][k % 2] : TONE[(i + k) % 3]); } }
    for (let i = 0; i < 80; i++) { const x = r(-1120, 1120), z = r(-1320, 1120), k = r(26, 52); if (!dry(x, z, k + 100) || (!detail && i % 2)) continue; const y = groundAt(x, z); for (let j = 0; j < (detail ? 3 : 1); j++) { const a = j * 2.1 + i; blob(leaves, hearts, x + Math.sin(a) * k * 0.62 * (detail ? 1 : 0), y + k * (0.42 + 0.2 * (j % 2)), z + Math.cos(a) * k * 0.62 * (detail ? 1 : 0), k * (detail ? 0.82 : 1), TONE[(i + j) % 4]); } }
    const leaf = plain(sprig(false)), green = leafy('leaf', BREEZE, { map: leaf, alphaTest: 0.42, emissive: 0x0c1006, vertexColors: false }), core = new THREE.MeshLambertMaterial(), ico = new THREE.IcosahedronGeometry(1, detail ? 1 : 0), cast = shadows > 0;
    group.add(near(scatter(foliage(cast ? 30 : detail ? 20 : 11, detail ? 0.5 : 0.72), green, leaves, { cell: 1300 })), near(scatter(ico, core, hearts, { cell: 1300, shadow: cast })), scatter(foliage(cast ? 14 : detail ? 11 : 8, detail ? 0.62 : 0.78), green, far, { lit: false, cell: 2600 }), scatter(new THREE.IcosahedronGeometry(1, 0), core, farHearts, { lit: false, cell: 2600 }));
    const trunk = () => { const g = new THREE.CylinderGeometry(7, 15, 1, detail ? 7 : 5, 1, true).translate(0, 0.5, 0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 4); return g; }, bark = rind();
    group.add(scatter(trunk(), new THREE.MeshLambertMaterial({ map: birch() }), white, { lit: false, cell: 2600 }), scatter(trunk(), new THREE.MeshLambertMaterial({ map: bark }), brown, { lit: false, cell: 2600 }));
    // A withe: up and out of the head, then down under its own weight; two strips at right angles, root at the lower edge of the picture
    const bend = [[0, 0], [0.34, 0.5], [0.72, 0.66], [0.98, 0.4], [1.08, -0.06], [1.1, -0.56]], line = detail ? bend : [bend[0], bend[2], bend[3], bend[5]], P = [], N = [], U = [], I = [];
    line.forEach(([o, u], i) => { const t = i / (line.length - 1); for (const s of [-1, 1]) { P.push(s * 0.15, u, o); N.push(s * 0.4, 0.7, 0.6); U.push((s + 1) / 2, t); } if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
    const w = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) w.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); w.setIndex(I);
    group.add(near(scatter(w, leafy('withe', 'float hang = max(0.0, position.z - 0.5); transformed.x += hang * 0.13 * gust; transformed.z += hang * 0.05 * sin(uTime * 2.1 + foot.x + foot.z * 3.0);', { map: plain(withe()), alphaTest: 0.4, vertexColors: false, emissive: 0x060803 }), withes, { shadow: cast, cell: 1300 })));
    const g = bakeGrain(plainly(wood), 90), m = new THREE.Mesh(slim(g), new THREE.MeshLambertMaterial({ map: bark, vertexColors: true })); m.castShadow = m.receiveShadow = true; group.add(near(m));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2740, 2740, 560, 40, 1, true).translate(0, 280, 0), new THREE.MeshBasicMaterial({ map: treeline(), transparent: true, side: THREE.BackSide, depthWrite: false, fog: false })); rim.position.set(0, F + 130, -100); rim.renderOrder = -1; group.add(rim);
}

export function buildGrowth(group) { stones(group); grass(group); reeds(group); flowers(group); trees(group); }
