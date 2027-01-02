/**
 * The chestnut fort as it stands before anything moves: an autumn orchard, a road of trodden earth that winds through it under fallen leaves,
 * the round village behind its palisade, two old apple trees with a net each, the smithy, the horn, and a wattle fence with a hole in the east.
 * What moves is in hillfortPlay.js, the measures are in hillfortMap.js.
 *
 *   buildHillfort   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   shields         the shields on the palisade: hillfortPlay.js takes one down for every tenth of the village's health
 *   crowns          the leaves of the two apple trees [{ mesh, x, z }]: seen through when they stand before the ballista
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { camera } from '../../core/scene.js';
import { ball, canvasTexture, contactShadows, cushion, cyl, glows, groundShade, inside, put, sheet, speckle, stream, tube } from '../../world/roomKit.js';
import { FORGE, FORT, HORN_PLATE, LAND, NODES, PADS, ROAD_EDGES, ROAD_HALF, TREES } from './hillfortMap.js';
import { appleTree, buildLand, inParts } from './hillfortLand.js';
import { boardLook } from './hillfortBoard.js';
import { bannerMap, cap, triskele } from './hillfortModels.js';
import { buildOrchard } from './hillfortOrchard.js';

const F = groundLevel, TAU = Math.PI * 2, RAD = Math.PI / 180, HALF = ROAD_HALF;
const BARK = 0x6a4f38, BARK2 = 0x7d6146, OAK = 0x8a6844, PALE = 0xd3b184, STRAW = 0xc9a457, STRAW2 = 0xb38e44, DAUB = 0xdcc69c, STONE = 0x9a958a, STONE2 = 0x827d73, IRON = 0x4a4a50, GOLD = 0xe0ac44, RED = 0xb8352a, WOAD = 0x3f6fb0, CREAM = 0xf2e6c6, ROPE = 0xcdb07a;
export const shields = [], crowns = [];
const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// --- The road ----------------------------------------------------------------------------------------------------------------------------------
function road(group) {
    const r = stream(5), map = canvasTexture(512, 1024, (c, w, h) => {
        c.clearRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, w, 0); for (const [s, v] of [[0, 0], [0.12, 0.75], [0.2, 1], [0.8, 1], [0.88, 0.75], [1, 0]]) g.addColorStop(s, `rgba(176,154,118,${v})`); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-atop';
        for (let i = 0; i < 150; i++) { const x = r(0, w), y = r(-60, h + 60), q = r(30, 110); for (const o of [-h, 0, h]) { const b = c.createRadialGradient(x, y + o, 0, x, y + o, q); b.addColorStop(0, ['rgba(150,126,92,0.2)', 'rgba(198,176,138,0.28)', 'rgba(140,118,86,0.16)'][i % 3]); b.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = b; c.fillRect(x - q, y + o - q, 2 * q, 2 * q); } }
        for (const x of [0.33, 0.67]) for (const [wd, color] of [[46, 'rgba(128,104,72,0.34)'], [22, 'rgba(112,90,62,0.4)'], [5, 'rgba(214,194,156,0.3)']]) { c.strokeStyle = color; c.lineWidth = wd; c.beginPath(); for (let y = 0; y <= h; y += 16) c.lineTo(w * x + Math.sin(y / h * TAU * 2) * 7, y); c.stroke(); } // ruts of the carts
        for (let i = 0; i < 110; i++) { const x = r(40, w - 40), y = r(12, h - 12), q = r(3, 11); c.fillStyle = `rgba(90,70,46,0.4)`; c.beginPath(); c.ellipse(x + 2, y + 3, q, q * 0.72, r(0, 3), 0, TAU); c.fill(); c.fillStyle = ['#a39a86', '#968c78', '#b0a48c'][i % 3]; c.beginPath(); c.ellipse(x, y, q, q * 0.72, r(0, 3), 0, TAU); c.fill(); c.fillStyle = 'rgba(255,246,220,0.3)'; c.beginPath(); c.ellipse(x - q * 0.25, y - q * 0.25, q * 0.4, q * 0.24, 0, 0, TAU); c.fill(); }
        for (let i = 0; i < 90; i++) { const x = r(60, w - 60), y = r(20, h - 20), s = i % 2 ? 1 : -1; c.fillStyle = 'rgba(70,48,28,0.34)'; c.beginPath(); c.ellipse(x + s * 9, y, 6, 13, 0, 0, TAU); c.fill(); } // footprints
        speckle(c, w, h, r, 2600, ['rgba(255,240,210,0.1)', 'rgba(70,50,30,0.1)'], 0.8, 2.4);
    }, [1, 1]), look = new THREE.MeshStandardMaterial({ map, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); map.colorSpace = THREE.NoColorSpace; look.color.setRGB(0.62, 0.62, 0.62);
    map.anisotropy = 16;
    for (const e of ROAD_EDGES) {
        const pos = [], uv = [], ix = []; e.pts.forEach(([x, z], i) => { const [ax, az] = e.pts[Math.max(0, i - 1)], [bx, bz] = e.pts[Math.min(e.pts.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1; for (const s of [-1, 1]) { pos.push(x + (bz - az) / l * HALF * s, F + 0.7 + e.id * 0.12, z - (bx - ax) / l * HALF * s); uv.push((s + 1) / 2, e.sum[i] / 220); } if (i) { const q = i * 2; ix.push(q - 2, q, q - 1, q - 1, q, q + 1); } });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, look); m.material.side = THREE.DoubleSide; const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); m.receiveShadow = true; m.userData.noHit = true; m.renderOrder = -1; group.add(m);
    }
}
/** Where a tower can stand: a ring of pebbles round trodden earth, a cross of chestnuts in it. */
function pads(group, matt, shiny) {
    const map = canvasTexture(256, 256, (c, w) => { const m = w / 2, r = stream(3); c.fillStyle = 'rgba(172,140,94,0.95)'; c.beginPath(); c.arc(m, m, 112, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-atop'; speckle(c, w, w, r, 900, ['rgba(255,236,190,0.2)', 'rgba(60,40,20,0.2)'], 1, 3); c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(250,240,208,0.95)'; c.lineWidth = 7; c.setLineDash([20, 13]); c.beginPath(); c.arc(m, m, 88, 0, TAU); c.stroke(); c.setLineDash([]); c.lineWidth = 7; c.lineCap = 'round'; triskele(c, m, m, 48); }), look = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(1.3, 1.3, 1.25), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 });
    const r = stream(21); for (const p of PADS) { const m = sheet(64, 64, look, p.x, 1, p.z); m.userData.noHit = true; group.add(m); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + r(-0.06, 0.06); matt.push(put(ball(r(3, 4.8), 8), [STONE, STONE2, 0xb0a998][i % 3], p.x + Math.sin(a) * 28, 1.4, p.z + Math.cos(a) * 28, { sy: 0.6, sx: 1.2, ry: a })); } }
}

// --- The village --------------------------------------------------------------------------------------------------------------------------
function village(group, wood, matt, shiny) {
    const r = stream(8), R = FORT.r / FORT.size - 4, gate = FORT.gate * RAD, [gx, gz] = [Math.sin(gate), Math.cos(gate)];
    // The palisade: sharpened stakes, bound twice; a gate with two towers where the road comes in
    const n = 62; for (let i = 0; i < n; i++) { const a = i / n * TAU, off = Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))); if (off < 0.28) continue; const h = 40 + r(-3, 4), x = Math.sin(a) * R, z = Math.cos(a) * R; wood.push(put(cyl(3.7, 4.2, h, 9), [BARK, BARK2, OAK][i % 3], x, h / 2, z, { rz: r(-0.03, 0.03) }), put(new THREE.ConeGeometry(3.7, 8, 9), PALE, x, h + 4, z)); }
    for (const y of [14, 32]) matt.push(put(tube(Array.from({ length: 41 }, (_, i) => { const a = gate + 0.3 + i / 40 * (TAU - 0.6); return [Math.sin(a) * (R + 4), y, Math.cos(a) * (R + 4)]; }), 1.5, 120, 6), ROPE, 0, 0, 0));
    for (const s of [-1, 1]) { const a = gate + s * 0.34, t = inside(wood, Math.sin(a) * R, 0, Math.cos(a) * R, { ry: a }); for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) t(cyl(2.4, 2.8, 66, 8), BARK, x, 33, z); t(cushion(26, 3, 26, 1), OAK, 0, 46, 0); for (const q of [-1, 1]) { t(cushion(26, 8, 2, 0.8), BARK2, 0, 52, q * 12); t(cushion(2, 8, 26, 0.8), BARK2, q * 12, 52, 0); } const roof = inside(matt, Math.sin(a) * R, 0, Math.cos(a) * R); for (let k = 0; k < 5; k++) roof(new THREE.ConeGeometry(20 - k * 3.6, 9, 18, 1, false), k % 2 ? STRAW : STRAW2, 0, 68 + k * 4.4, 0); roof(ball(2.4, 9), GOLD, 0, 93, 0); }
    wood.push(put(cushion(44, 7, 7, 2), BARK, gx * (R + 1), 62, gz * (R + 1), { ry: gate })); const sign = inside(shiny, gx * (R + 5), 62, gz * (R + 5), { ry: gate }); for (const s of [-1, 1]) sign(tube([[s * 3, 2, 0], [s * 12, 10, 1], [s * 17, 22, 0], [s * 11, 30, 2]], 1.6, 14, 7), CREAM); sign(ball(4.4, 12), OAK, 0, 1, 1);
    // Five round houses with roofs of straw, each with a door, a lit window and a wisp of smoke (hillfortPlay.js)
    for (let i = 0; i < 5; i++) {
        const a = gate + Math.PI / 5 + i * TAU / 5, x = Math.sin(a) * 47, z = Math.cos(a) * 47, t = inside(matt, x, 0, z, { ry: a + Math.PI }); t(cyl(17, 18, 20, 24), DAUB, 0, 10, 0); for (let k = 0; k < 10; k++) { const b = k / 10 * TAU; t(cyl(1.3, 1.3, 21, 6), BARK, Math.sin(b) * 17.6, 10.5, Math.cos(b) * 17.6); }
        for (let k = 0; k < 8; k++) { const q = 27 - k * 3.2; t(new THREE.ConeGeometry(q, 8, 26, 1, false), k % 2 ? STRAW : STRAW2, 0, 23 + k * 4.3, 0, { ry: k }); for (let j = 0; j < 14; j++) { const b = (j + k * 0.4) / 14 * TAU; t(cushion(2.2, 1.4, 7, 0.5), [STRAW, 0xdab968, STRAW2][(j + k) % 3], Math.sin(b) * q * 0.94, 20 + k * 4.3, Math.cos(b) * q * 0.94, { ry: b, rx: 0.9, order: 'YXZ' }); } }
        t(cushion(11, 16, 3, 1.4), BARK, 0, 8, 17.4); t(cushion(8, 13, 3.4, 1.2), [RED, WOAD, 0x6f7a34, 0xc07a2a, 0x7a4a72][i], 0, 7, 17.8); shiny.push(put(ball(0.9, 7), GOLD, x + Math.sin(a + Math.PI) * 20 + 2, 8, z + Math.cos(a + Math.PI) * 20)); for (let k = 0; k < 4; k++) { const b = k * TAU / 4 + 0.4; t(cushion(3, 9, 1, 0.5), 0x8a5a2a, Math.sin(b) * 19, 14, Math.cos(b) * 19, { ry: b }); }
    }
    // In the middle a carved post with the sign of the village, a ring of stones and a fire
    const post = inside(wood, 0, 0, 0, { ry: gate }); post(cyl(5, 7, 58, 12), OAK, 0, 29, 0); for (const [y, c] of [[14, WOAD], [26, GOLD], [38, RED]]) post(new THREE.TorusGeometry(6.4, 1.5, 8, 22), c, 0, y, 0, { rx: Math.PI / 2 }); const top = inside(shiny, 0, 62, 0, { ry: gate }); top(new THREE.TorusGeometry(13, 1.8, 9, 34), GOLD); for (let i = 0; i < 3; i++) { const a = i * TAU / 3, pts = []; for (let k = 0; k <= 12; k++) { const b = k / 12 * 4.4, q = 6 * (1 - k / 15); const u = Math.cos(b) * q, v = 6 + Math.sin(b) * q; pts.push([u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), 0]); } top(tube(pts, 1.2, 26, 7), GOLD); }
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; matt.push(put(ball(3.6, 9), [STONE, STONE2][i % 2], gx * 24 + Math.sin(a) * 9, 2, gz * 24 + Math.cos(a) * 9, { sy: 0.8 })); } for (let i = 0; i < 4; i++) wood.push(put(cyl(1.6, 1.6, 14, 7), BARK, gx * 24, 5, gz * 24, { rx: 0.9, ry: i * 1.57 }));
    for (let i = 0; i < 9; i++) { const a = gate + 1 + i * 0.66, q = 24 + (i % 3) * 3, t = inside(matt, Math.sin(a) * q, 0, Math.cos(a) * q); if (i % 3) { t(lathe([[0, 0], [5, 0], [6, 7], [5, 8], [0, 6]], 16), [PALE, 0xa8763e][i % 2], 0, 0, 0); for (let k = 0; k < 5; k++) shiny.push(put(ball(2.2, 8), [0xc8281e, 0x7d3a1a, 0xe0ac3a][i % 3], Math.sin(a) * q + Math.sin(k * 1.3) * 2.6, 8, Math.cos(a) * q + Math.cos(k * 1.3) * 2.6)); } else { t(cyl(5, 5, 12, 16), OAK, 0, 6, 0); for (const y of [2.5, 9.5]) t(new THREE.TorusGeometry(5.1, 0.7, 6, 18), IRON, 0, y, 0, { rx: Math.PI / 2 }); } }
    group.add(glows([{ at: [gx * 24, 1.4, gz * 24], w: 120, h: 120, color: 0xffa040, k: 0.5, rx: -Math.PI / 2 }]));
    // Banners by the gate, and a shield for every tenth of the village's health
    for (const s of [-1, 1]) { const a = gate + s * 0.6, x = Math.sin(a) * (R + 5), z = Math.cos(a) * (R + 5); wood.push(put(cyl(1.5, 1.8, 92, 8), BARK, x, 46, z), put(cyl(1, 1, 24, 7), BARK, x, 88, z, { rz: Math.PI / 2, ry: a })); const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 42, 5, 8), new THREE.MeshStandardMaterial({ map: bannerMap(s > 0 ? '#2f5a94' : '#a8322a'), roughness: 1, side: THREE.DoubleSide, alphaTest: 0.5 })); m.position.set(x + Math.sin(a) * 2, F + 66, z + Math.cos(a) * 2); m.rotation.y = a; m.castShadow = true; m.userData.noHit = true; group.add(m); }
    shields.length = 0; for (let i = 0; i < 10; i++) { const a = gate + 0.95 + i * (TAU - 1.9) / 9, m = cap(8.4, [1, 3, 2, 0, 4][i % 5]); m.position.set(Math.sin(a) * (R + 7), F + 24, Math.cos(a) * (R + 7)); m.rotation.set(Math.PI / 2, 0, 0); m.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, a, 0, 'YXZ')); group.add(m); shields.push(m); }
}

// --- The smithy, the horn, the apple trees --------------------------------------------------------------------------------------------------
function works(group, wood, matt, shiny) {
    const edge = (p, r) => { const d = Math.hypot(p.x, p.z); return [p.x / d * r, p.z / d * r, Math.atan2(p.x, p.z)]; };
    { const [x, z, a] = edge(FORGE, FORT.r + 7), t = inside(matt, x, 0, z, { ry: a }), s = inside(shiny, x, 0, z, { ry: a }); t(cushion(34, 26, 16, 4), STONE, 0, 13, -2); for (let i = 0; i < 12; i++) t(cushion(8, 6, 5, 1.6), i % 2 ? STONE2 : 0xaaa395, -12 + (i % 4) * 8, 4 + Math.floor(i / 4) * 8, 6); t(cushion(14, 12, 6, 3), 0x2a1a12, 0, 12, 5); s(ball(5, 10), 0xff8a2a, 0, 10, 7, { sy: 0.6 }); t(cyl(5, 8, 40, 12), STONE2, 0, 44, -4); s(cushion(20, 5, 8, 1.6), IRON, 24, 20, 4); s(cushion(9, 8, 6, 1.4), IRON, 24, 14, 4); s(new THREE.ConeGeometry(3.4, 10, 10), IRON, 38, 20, 4, { rz: -Math.PI / 2 }); t(cyl(7, 8, 11, 14), OAK, 24, 5, 4); s(cushion(4, 5, 9, 1), IRON, 21, 25, 4); t(cyl(0.9, 0.9, 16, 7), PALE, 21, 25, 14, { rx: Math.PI / 2 }); group.add(glows([{ at: [x + Math.sin(a) * 12, 12, z + Math.cos(a) * 12], w: 60, h: 50, color: 0xff8a30, k: 0.6, ry: a }, { at: [x + Math.sin(a) * 24, 1.6, z + Math.cos(a) * 24], w: 80, h: 70, color: 0xff8a30, k: 0.35, rx: -Math.PI / 2 }])); }
    { const [x, z, a] = edge(HORN_PLATE, FORT.r + 7), s = inside(shiny, x, 0, z, { ry: a }), t = inside(wood, x, 0, z, { ry: a }); t(cushion(26, 5, 14, 2), OAK, 0, 2.5, 0); for (const q of [-8, 8]) t(cyl(1.6, 2, 34, 8), BARK, q, 18, 0, { rz: q * 0.02 }); s(tube([[0, 24, 4], [0, 52, 2], [0, 82, 0], [0, 96, 6], [0, 98, 20]], 2.5, 30, 10), GOLD); s(new THREE.ConeGeometry(7, 18, 14, 1, true), GOLD, 0, 97, 27, { rx: -Math.PI / 2 - 0.1 }); for (const q of [-1, 1]) { s(cushion(1.6, 9, 7, 1), RED, q * 5, 104, 16, { rz: -q * 0.5 }); s(ball(1.6, 8), RED, q * 5, 99, 24); } for (const y of [40, 62, 80]) s(new THREE.TorusGeometry(3, 0.9, 7, 16), RED, 0, y, 1.6, { rx: Math.PI / 2 }); }
    crowns.length = 0; for (const [n, { tree: t, at, x, z }] of TREES.entries()) {
        const dx = at.x - t.x, dz = at.z - t.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, back = Math.atan2(ux, uz) + Math.PI, T = appleTree(17 + n * 8);
        T.limb([[t.x - ux * 6, -5, t.z - uz * 6, 17], [t.x + uz * 4, 46, t.z - ux * 4, 14], [t.x - uz * 5, 98, t.z + ux * 5, 12], [t.x, 140, t.z, 9]], 18, 22, 5); T.limb([[t.x, 88, t.z, 9], [t.x + ux * d * 0.45, 128, t.z + uz * d * 0.45, 7], [at.x - ux * 2, 127, at.z - uz * 2, 4.4], [at.x + ux * 22, 134, at.z + uz * 22, 1.5]], 10, 16);
        for (const [a, h] of [[-1.25, 104], [1.3, 112], [-0.5, 124], [0.35, 132], [2.4, 138]]) T.limb([[t.x, h - 22, t.z, 7.5], [t.x + Math.sin(back + a) * 36, h + 10, t.z + Math.cos(back + a) * 36, 5], [t.x + Math.sin(back + a) * 74, h + 32, t.z + Math.cos(back + a) * 74, 1.8]], 8, 9);
        // (its leaves are behind the trunk, so that one sees the net and the road under it)
        for (let k = 0; k < 15; k++) { const a = back + (k % 5 - 2) * 0.56, q = 18 + (k % 4) * 20; T.leaves(t.x + Math.sin(a) * q, 150 + (k * 17) % 46, t.z + Math.cos(a) * q, 36 + (k * 7) % 14, 46); } T.leaves(at.x + ux * 24, 140, at.z + uz * 24, 16, 14);
        for (let k = 0; k < 12; k++) { const a = back + (k % 6 - 2.5) * 0.5, q = 30 + (k * 23) % 56; shiny.push(put(ball(5, 10), [0xc8281e, 0xe0a030][k % 2], t.x + Math.sin(a) * q, 116 + (k * 11) % 16, t.z + Math.cos(a) * q)); }
        const { wood: trunk, crown: top } = T.done(); top.position.y = trunk.position.y = 0; group.add(trunk, top); crowns.push({ mesh: top, x: t.x - ux * 24, z: t.z - uz * 24 });
        // The post with the disc, and the rope from it over the bough to the net
        const s = inside(wood, x, 0, z); s(cyl(2.4, 3, 34, 9), OAK, 0, 17, 0); s(cushion(18, 4, 4, 1.2), OAK, 0, 34, 0, { ry: Math.atan2(ux, uz) }); matt.push(put(tube([[x, 36, z], [(x + t.x) / 2, 72, (z + t.z) / 2], [t.x + ux * 14, 112, t.z + uz * 14], [at.x, 127, at.z]], 0.9, 20, 5), ROPE, 0, 0, 0));
    }
}

// --- The fence ------------------------------------------------------------------------------------------------------
function around(wood, matt, shiny) {
    const r = stream(33), X = LAND.x + 4, Z = LAND.z + 4, [gx] = NODES.gate, bz = NODES.breach[1];
    const wattle = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, n = Math.round(l / 26); for (let i = 0; i <= n; i++) { const q = i / n * l; wood.push(put(cyl(2.2, 2.8, 48 + r(-4, 6), 7), i % 2 ? BARK : BARK2, x0 + ux * q, 23, z0 + uz * q, { rz: r(-0.04, 0.04) })); } for (let y = 0; y < 7; y++) { const pts = []; for (let i = 0; i <= n; i++) { const q = i / n * l, s = ((i + y) % 2 ? 1 : -1) * 2.8; pts.push([x0 + ux * q + uz * s, 6 + y * 5.6 + r(-0.7, 0.7), z0 + uz * q - ux * s]); } matt.push(put(tube(pts, 1.9, n * 3, 5), [0x8f6e48, 0xa07e54, 0x7c5e3e][y % 3], 0, 0, 0)); } };
    wattle(-X, -Z, gx - 46, -Z); wattle(gx + 46, -Z, X, -Z); wattle(-X, -Z, -X, Z); wattle(-X, Z, X, Z); wattle(X, -Z, X, bz - 56); wattle(X, bz + 56, X, Z);
    // The gate in the south: two posts with skull-white snail shells; the hole in the east: what is left of the fence lies about
    for (const s of [-1, 1]) { const t = inside(wood, gx + s * 46, 0, -Z); t(cyl(6, 7.4, 84, 12), OAK, 0, 42, 0); const q = inside(shiny, gx + s * 46, 88, -Z); q(ball(9, 14), 0xe6cfa0, 0, 2, 0, { sz: 0.7 }); for (let k = 0; k < 3; k++) q(new THREE.TorusGeometry(7 - k * 2.2, 1.1, 7, 20), 0xa8703c, 0, 2, 5 + k * 1.2); }
    for (let i = 0; i < 12; i++) wood.push(put(cyl(2.2, 2.7, r(28, 46), 7), i % 2 ? BARK : BARK2, X - r(8, 74), r(2, 5), bz + (i % 2 ? 1 : -1) * r(30, 64), { rx: Math.PI / 2 - r(0, 0.2), ry: r(0, 3) })); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) wood.push(put(cyl(2, 2.8, 26 - i * 5, 7), BARK2, X, 10, bz + s * (54 - i * 11), { rz: 0.5 + i * 0.3, rx: s * 0.3 }));
}

/** Builds a part as it is drawn, and sets it there FORT.size times as big. */
function inBig(group, lists, build) {
    const k = FORT.size, sub = new THREE.Group(), own = lists.map(() => []); sub.scale.setScalar(k); sub.position.y = F * (1 - k); group.add(sub); build(sub, ...own);
    own.forEach((list, i) => { for (const o of list) { const { x = 0, y = 0, z = 0 } = o.t; lists[i].push({ ...o, t: { ...o.t, x: x * k, y: F + (y - F) * k, z: z * k, sx: (o.t.sx ?? o.t.s ?? 1) * k, sy: (o.t.sy ?? o.t.s ?? 1) * k, sz: (o.t.sz ?? o.t.s ?? 1) * k } }); } });
}
export function buildHillfort(arena) {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; camera.far = 9000; camera.updateProjectionMatrix(); buildLand(group); road(group); pads(group, matt, shiny); inBig(group, [wood, matt, shiny], village); works(group, wood, matt, shiny); around(wood, matt, shiny); boardLook(wood, matt, group); buildOrchard(group, wood, matt, shiny);
    for (const [parts, look] of [[wood, { roughness: 0.88 }], [matt, { roughness: 0.95 }], [shiny, { roughness: 0.34, metalness: 0.12 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 30, 0.7), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(inParts(m)); }
    group.add(contactShadows(arena.solids)); return { group, blades: null };
}
