/**
 * The farm by the burning field as it stands before anything moves: the wooden barn under its thatched roof, the whitewashed cottage, a well, a
 * wagon, haystacks, poplars; the road between the wheat and the stony meadow; fields and a village beyond, under the haze of noon. The wheat, the
 * meadow and whatever burns are in wheatPlay.js, what moves in wheatModels.js; the measures in wheatMap.js.
 *
 *   buildWheat   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, groundShade, inside, noise, put, speckle, stream, surface } from '../../world/roomKit.js';
import { at, boards, poplar, slab, tree } from './barnLook.js';
import { wagon } from './barnModels.js';
import { evenLit } from './fieldModels.js';
import { BARN, CROSS, HOUSE, LAND, PARKED, TREES, WAGON } from './wheatMap.js';

const F = groundLevel, TAU = Math.PI * 2, WHITE = 0xf6f0e0, BLUE = 0x4d86b8, THATCH = [0xc2a05c, 0xb08f4e, 0xcdac68], DARK = 0x2c2a2a, OAK = 0x8a6440, STONE = 0x9a9488, GREEN = 0x5c8a3c, YELLOW = 0xe9b53c, RED = 0xb8392c;
const EARTH = [256, -304, 704, 608], X = LAND.x + 40, Z = LAND.z + 40; // where the meadow's own earth lies (wheatPlay.js), the ground is left out

function ground(group) {
    const map = canvasTexture(1900, 2048, (c, w, h) => {
        const r = stream(12), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * h / (2 * Z), blot = (x, z, q, color, squash = 1) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q * k); g.addColorStop(0, color); g.addColorStop(0.55, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.save(); c.translate(U(x), T(z)); c.scale(1, squash); c.fillStyle = g; c.fillRect(-q * k, -q * k, 2 * q * k, 2 * q * k); c.restore(); };
        c.fillStyle = '#a3a04e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) blot(r(-X, X), r(-Z, Z), r(60, 180), ['rgba(150,150,66,0.35)', 'rgba(196,180,100,0.4)', 'rgba(124,136,56,0.3)'][i % 3], r(0.5, 1));
        // The yard: trodden, bleached, with straw on it. The road along the wheat, two ruts in the dust
        for (const [x, z, q, s] of [[0, -440, 330, 0.5], [-250, -500, 260, 0.6], [230, -470, 260, 0.6], [-430, -540, 200, 0.5], [200, -620, 190, 0.7], [-200, -640, 170, 0.7]]) blot(x, z, q, 'rgba(214,188,140,0.96)', s);
        c.lineCap = 'round'; c.lineJoin = 'round'; const road = [[150, -430], [222, -330], [238, -200], [238, 0], [238, 300], [238, 620], [250, Z]]; for (const [wide, color] of [[52, 'rgba(208,180,130,0.9)'], [40, 'rgba(196,166,116,0.9)']]) { c.strokeStyle = color; c.lineWidth = wide * k; c.beginPath(); road.forEach(([x, z]) => c.lineTo(U(x), T(z))); c.stroke(); } for (const s of [-10, 10]) { c.strokeStyle = 'rgba(150,118,72,0.6)'; c.lineWidth = 7 * k; c.beginPath(); road.forEach(([x, z]) => c.lineTo(U(x + s), T(z))); c.stroke(); }
        for (let i = 0; i < 9000; i++) { const x = r(-X, X), z = r(-Z, Z), yard = z < -330 && z > -700 && Math.abs(x) < 460; c.strokeStyle = yard ? `hsla(${r(38, 47)}, 60%, ${r(56, 78)}%, 0.6)` : `hsla(${r(50, 76)}, 44%, ${r(30, 58)}%, 0.55)`; c.lineWidth = r(0.8, 1.9); const a = r(0, TAU), l = r(3, 9); c.beginPath(); c.moveTo(U(x), T(z)); c.lineTo(U(x) + Math.cos(a) * l, T(z) + Math.sin(a) * l); c.stroke(); }
        speckle(c, w, h, r, 7000, ['rgba(255,240,200,0.12)', 'rgba(60,40,10,0.10)'], 0.6, 1.8);
        for (let i = 0; i < 700; i++) { const x = r(-X, X), z = r(-Z, Z); if (Math.abs(x) < 460 && z < -330 && z > -700) continue; c.fillStyle = ['#e0402c', '#4a72d0', '#e0402c', '#ffffff'][i % 4]; c.beginPath(); c.arc(U(x), T(z), 2, 0, TAU); c.fill(); } // poppies and cornflowers
    }); map.anisotropy = 16;
    // The land as four pieces round the meadow's earth
    const mat = surface(map, 1), [x0, z0, x1, z1] = EARTH, piece = (a, b, c, d) => { const g = new THREE.PlaneGeometry(c - a, d - b), P = g.attributes.position, uv = g.attributes.uv, x = (a + c) / 2, z = (b + d) / 2; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + x + X) / (2 * X), 1 - (z - P.getY(i) + Z) / (2 * Z)); const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, F, z); m.receiveShadow = true; group.add(m); }; piece(-X, -Z, X, z0 + 4); piece(-X, z1 - 4, X, Z); piece(-X, z0 + 4, x0 + 4, z1 - 4); piece(x1 - 4, z0 + 4, X, z1 - 4);
    // Fields beyond, up into low hills
    const n = 96, far = u => 2900 * Math.sign(u) * Math.abs(u) ** 1.6, P = [], C = [], I = [], col = new THREE.Color(), other = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = far(i / n * 2 - 1), z = far(j / n * 2 - 1), d = Math.max(Math.abs(x) - X, Math.abs(z) - Z), up = Math.max(0, Math.min(1, (d - 60) / 1700)), y = -26 + Math.min(21, Math.max(0, d + 40)) + up * (50 + 320 * up * noise(x / 900 + 9, z / 900 + 2)); P.push(x, F + y, z); const kind = Math.floor(noise(Math.floor(x / 520) * 3.7 + 5, Math.floor((z + x * 0.25) / 380) * 2.9) * 5); col.set([0x7f8840, 0xb08e46, 0x6f8240, 0xa07c38, 0x8c8444][Math.min(4, kind)]).lerp(other.set(0xa8a078), up * 0.6); C.push(col.r, col.g, col.b); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); land.receiveShadow = true; group.add(land);
}

/** Thatch on both sides of a ridge that runs along x: courses, one over the other. */
function thatch(t, w, d, wall, top, over = 16) {
    const run = d / 2 + over, rise = top - wall, tilt = Math.atan2(rise, run), rows = 9, l = Math.hypot(run, rise) / rows;
    for (const s of [-1, 1]) for (let k = 0; k < rows; k++) { const q = (k + 0.5) / rows; t(cushion(w + 30 - k, 9, l + 9, 4), THATCH[(k + (s > 0 ? 1 : 0)) % 3], 0, wall - 1 + q * rise, s * run * (1 - q), { rx: s * tilt }); }
    t(cushion(w + 34, 13, 24, 6), 0x9c7f45, 0, top, 0); for (let i = 0; i < 11; i++) for (const s of [-1, 1]) t(cyl(1.6, 1.6, 34, 6), 0x6a4c34, -w / 2 + 6 + i * (w - 12) / 10, top - 1, s * 8, { rx: s * 0.75 });
}
function theBarn(group, wood, matt) {
    const { x, z, w, d, wall, top } = BARN, plank = surface(boards([28, 34, 40], { seed: 12, wide: 16, worn: 0.5 }), 0.95), front = z + d / 2; at(group, slab(w, wall + 6, d), plank, x, (wall + 6) / 2, z); for (const s of [-1, 1]) at(group, profile([[-d / 2, 0], [d / 2, 0], [0, top - wall - 12]], 6), plank, x + s * (w / 2 - 3), wall, z, { ry: Math.PI / 2 }); thatch(inside(matt, x, 0, z), w, d, wall, top);
    const t = inside(matt, x, 0, front); for (const s of [-1, 1]) { t(cushion(50, 56, 4, 1), 0x7a4a30, s * 26, 29, 1.4); for (const a of [-1, 1]) t(cushion(62, 5, 5, 1), 0xa87850, s * 26, 29, 3, { rz: a * 0.82 }); for (const y of [5, 53]) t(cushion(48, 5, 5, 1), 0xa87850, s * 26, y, 3); } t(cushion(112, 6, 7, 1.4), OAK, 0, 60, 2); for (const s of [-1, 1]) { t(cushion(26, 22, 4, 1), WHITE, s * 98, 38, 1); t(cushion(20, 16, 5, 1), 0x3f5a6c, s * 98, 38, 1.4); }
    // A stork's nest on the ridge, and she stays on it
    for (let k = 0; k < 40; k++) { const a = k * 2.4, q = 8 + k % 5 * 4; wood.push(put(cyl(1.1, 1.1, 38, 5), [0x6a4c34, 0x8a6440, 0xa67c4c][k % 3], x + 112 + Math.sin(a) * q, top + 9 + k % 4 * 3, z + Math.cos(a) * q, { rz: Math.PI / 2 + 0.15 * Math.sin(k), ry: a + 1.5, order: 'YXZ' })); }
}
function cottage(matt) {
    const { x, z, w, d } = HOUSE, H = 58, t = inside(matt, x, 0, z), front = d / 2, r = stream(4); t(block(w, H + 4, d), WHITE, 0, H / 2 + 2, 0); t(cushion(w + 6, 9, d + 6, 2), 0x8c8478, 0, 4, 0); for (const s of [-1, 1]) t(profile([[-d / 2, 0], [d / 2, 0], [0, 58]], 5), WHITE, s * (w / 2 - 3), H, 0, { ry: Math.PI / 2 }); thatch(t, w, d, H, 128); t(block(24, 56, 24), 0xa8604a, 52, 134, 0); t(block(29, 6, 29), 0x8c4a3a, 52, 163, 0);
    for (const q of [-74, -30, 74]) { t(cushion(27, 31, 4, 1), BLUE, q, 34, front + 1); t(cushion(20, 24, 5, 1), 0x3f5a6c, q, 34, front + 1.4); t(cushion(2, 26, 6, 0.6), WHITE, q, 34, front + 1.6); t(cushion(22, 2, 6, 0.6), WHITE, q, 36, front + 1.6); for (const s of [-1, 1]) t(cushion(12, 32, 3, 1), BLUE, q + s * 21, 34, front + 1.6); for (let i = 0; i < 5; i++) t(ball(3.6, 7), [0xe0503f, 0xf29ab0, 0xffffff][i % 3], q - 11 + i * 5.4, 20, front + 7); }
    t(cushion(34, 50, 4, 1), BLUE, 26, 26, front + 1); t(cushion(26, 42, 5, 1), 0x3d6f9c, 26, 24, front + 1.6); t(cushion(44, 6, 22, 2), STONE, 26, 3, front + 12);
    for (let i = 0; i < 13; i++) { const q = -w / 2 - 6 + i * 19; if (Math.abs(q - 26) < 26) continue; const h = r(40, 60); t(cyl(1, 1.6, h, 6), GREEN, q, h / 2, front + 12); for (let k = 0; k < 5; k++) t(ball(4.6 - k * 0.5, 8), [0xd84a7a, 0xf2a3bc, 0xa63a5a, 0xfff0f0][i % 4], q + (k % 2 ? 2 : -2), h - 28 + k * 7, front + 14, { sz: 0.7 }); }
}
function things(wood, matt) {
    const r = stream(23), rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 60)); for (let i = 0; i <= n; i++) wood.push(put(cyl(3.4, 4.4, 46, 8), OAK, x0 + (x1 - x0) * i / n, 22, z0 + (z1 - z0) * i / n, { rz: r(-0.05, 0.05) })); for (const y of [16, 34]) for (let i = 0; i < n; i++) wood.push(put(cyl(2.2, 2.6, l / n + 8, 7), [0x9a7650, 0x8a6440][i % 2], x0 + (x1 - x0) * (i + 0.5) / n, y + r(-2, 2), z0 + (z1 - z0) * (i + 0.5) / n, { rx: Math.PI / 2, rz: 0, ry: a, order: 'YXZ' })); };
    const A = LAND.x + 8, B = LAND.z + 8; rail(-A, -B, A, -B); rail(-A, -B, -A, B); rail(A, -B, A, B); rail(-A, B, A, B);
    // The well with its long pole, haystacks round a stake, milk cans in the shade that nobody lies in
    let t = inside(matt, -300, 0, -770); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const a = (i + (j % 2) / 2) / 9 * TAU; t(cushion(17, 10, 10, 3), [STONE, 0xa8a294, 0x8b857a][(i + j) % 3], Math.sin(a) * 21, 5 + j * 10, Math.cos(a) * 21, { ry: a }); } t(cyl(17, 17, 2, 20), 0x2f4f5a, 0, 28, 0); t = inside(wood, -300, 0, -770); t(cyl(4, 6, 120, 9), OAK, -78, 60, 0); t(cyl(3, 4.6, 200, 8), 0x9a7650, -52, 122, 0, { rz: -Math.PI / 2 + 0.32 }); t(cyl(1, 1, 88, 6), 0xb08a56, 34, 108, 0); t(cyl(8, 6.6, 13, 14), 0x7a5a3a, 34, 58, 0);
    for (const [x, z, s] of [[-590, -380, 1], [400, -640, 0.9], [-560, -790, 0.8]]) { t = inside(matt, x, 0, z, { s }); for (let k = 0; k < 7; k++) { const u = k / 7; t(new THREE.SphereGeometry(44 * (1 - u ** 1.7), 20, 9), [0xd6b25c, 0xc9a24a, 0xe0bf6c][k % 3], r(-2, 2), 12 + u * 86, r(-2, 2), { sy: 0.6, ry: k }); } t(cyl(2, 2.6, 126, 7), OAK, 0, 63, 0); }
    for (let k = 0; k < 14; k++) { const x = -470 + k * 30, h = r(72, 104), a = r(-0.3, 0.3) + Math.PI; if (k % 5 === 3 || k > 4) continue; matt.push(put(cyl(1.4, 2, h, 7), 0x6d8f3c, x, h / 2, -735)); t = inside(matt, x, h, -735, { ry: a, rx: 0.3 }); t(cyl(7, 7, 3, 16), 0x4a3018, 0, 0, 2, { rx: Math.PI / 2 }); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; t(cushion(5, 10, 1.2, 0.5), [YELLOW, 0xf4c94e][i % 2], Math.sin(q) * 11, Math.cos(q) * 11, 1.4, { rz: -q }); } }
    // The wayside cross with its wreath
    t = inside(wood, CROSS.x, 0, CROSS.z); t(cushion(8, 116, 8, 1.6), OAK, 0, 58, 0); t(cushion(50, 8, 8, 1.6), OAK, 0, 88, 0); t = inside(matt, CROSS.x, 0, CROSS.z); t(new THREE.TorusGeometry(13, 3, 8, 22), GREEN, 0, 88, 5); for (let i = 0; i < 9; i++) t(ball(2.8, 8), [RED, 0xffffff, 0x3f6fd0][i % 3], Math.sin(i / 9 * TAU) * 13, 88 + Math.cos(i / 9 * TAU) * 13, 8); for (let i = 0; i < 7; i++) t(ball(8, 9), STONE, Math.sin(i / 7 * TAU) * 14, 3, Math.cos(i / 7 * TAU) * 14, { sy: 0.7 });
    for (const [px, pz] of Object.values(PARKED)) matt.push(put(cyl(34, 34, 0.4, 28), 0xc0a478, px, 0.5, pz));
}
function beyond(wood, matt) {
    const r = stream(51); for (const [x, z, s] of TREES) tree(wood, matt, r, x, z, s); for (let i = 0; i < 12; i++) poplar(wood, matt, r, -1010 + r(-14, 14), -880 + i * 130, r(420, 600)); for (let i = 0; i < 9; i++) poplar(wood, matt, r, 1030 + r(-14, 14), -900 + i * 190, r(400, 560)); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + r(-0.1, 0.1), d = r(1700, 2700); tree(wood, matt, r, Math.sin(a) * d, Math.cos(a) * d, r(0.9, 1.4)); }
    const house = (x, z, s, ry, wall, roof) => { const t = inside(matt, x, 0, z, { ry, s }); t(block(190, 100, 130), wall, 0, 50, 0); t(profile([[-80, 0], [80, 0], [0, 76]], 206), roof, 0, 98, 0, { ry: Math.PI / 2 }); t(block(20, 60, 20), 0x9a5a48, 50, 160, 0); for (const q of [-58, 0, 58]) t(block(20, 26, 5), 0x51697a, q, 58, 66); };
    house(-1500, 700, 2.7, 1.5, 0xf4ecd6, 0x8c4a3a); house(1500, 1300, 3, -2.4, 0xf2e2bc, 0x7a4438); house(-700, 2200, 3, 3, 0xf4ecd6, 0xa0503e); house(900, 2300, 3, 2.9, 0xe8d2a8, 0x6d4638); const t = inside(matt, 150, 20, 2600, { ry: 3.1, s: 3.2 }); t(block(110, 120, 210), 0xf4ecd6, 0, 60, 0); t(profile([[-62, 0], [62, 0], [0, 70]], 220), 0x8c4a3a, 0, 120, 0); t(block(62, 240, 62), 0xf4ecd6, 0, 120, 126); t(new THREE.ConeGeometry(48, 110, 4), DARK, 0, 294, 126, { ry: Math.PI / 4 });
}
/** Poppies and cornflowers along the edges of the wheat. */
function growth(group) {
    const r = stream(77), n = 260, geo = new THREE.SphereGeometry(1, 8, 5), stem = new THREE.CylinderGeometry(0.4, 0.5, 1, 5).translate(0, 0.5, 0), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), heads = new THREE.InstancedMesh(geo, mat(0xffffff), n), stems = new THREE.InstancedMesh(stem, mat(0x6f8f3c), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); stems.material.onBeforeCompile = evenLit;
    for (let i = 0; i < n; i++) { const side = i % 3, x = side === 0 ? r(-725, -704) : side === 1 ? r(-700, 214) : r(217, 224), z = side === 1 ? r(-326, -304) : r(-300, 600), h = r(13, 25), s = r(2.2, 4); stems.setMatrixAt(i, m.compose(new THREE.Vector3(x, F, z), q, new THREE.Vector3(1, h, 1))); heads.setMatrixAt(i, m.compose(new THREE.Vector3(x, F + h, z), q, new THREE.Vector3(s, s * 0.7, s))); heads.setColorAt(i, c.setHex([0xe0382a, 0x3f66d0, 0xe0382a, 0xffffff][i % 4])); } for (const o of [heads, stems]) { o.userData.noHit = true; group.add(o); }
}
export function buildWheat(arena) {
    const group = new THREE.Group(), wood = [], matt = []; ground(group); theBarn(group, wood, matt); cottage(matt); things(wood, matt); beyond(wood, matt); growth(group);
    for (const [parts, look] of [[wood, { roughness: 0.86 }], [matt, { roughness: 0.92 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 34, 0.72), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    const cart = wagon(); cart.root.scale.setScalar(0.72); cart.root.position.set(WAGON.x, F, WAGON.z); cart.grain(0.6); group.add(cart.root); group.add(contactShadows(arena.solids)); return { group, blades: null };
}
