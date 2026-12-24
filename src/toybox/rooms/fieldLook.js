/**
 * Grandpa's smallholding as it stands before anything moves: a whitewashed cottage under thatch, a wooden barn, an open shed
 * for the machines, a well with its long pole, hollyhocks and fences; two fields and the lane between them after the rain, the
 * vegetable patch, a pond; meadows, poplars and a village beyond. What grows on the fields is in fieldPlay.js, what moves in
 * fieldModels.js; the solids and the measures both follow are in fieldMap.js.
 *
 *   buildField   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, groundShade, inside, noise, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { at, boards, crown, poplar, shingles, slab, tree } from './barnLook.js';
import { evenLit } from './fieldModels.js';
import { BARN, CART, CELL, HOUSE, LAND, PARKED, POND, SHED, STRIP, STUCK, TREES, TURNIP, WAGON, WHEAT } from './fieldMap.js';

const F = groundLevel, TAU = Math.PI * 2, WHITE = 0xf6f0e0, BLUE = 0x4d86b8, THATCH = 0xb99a58, DARK = 0x2c2a2a, STEEL = 0xaeb6bc, OAK = 0x8a6440, STONE = 0x9a9488, GREEN = 0x5c8a3c, YELLOW = 0xe9b53c, RED = 0xb8392c;
const plot = o => [o.x0, o.z0, o.nx * CELL, o.nz * CELL];

// --- The ground ------------------------------------------------------------------------------------------------------------------------------
function ground(group) {
    const { x: X, z: Z } = LAND, map = canvasTexture(2004, 2048, (c, w, h) => {
        const r = stream(9), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * k, blot = (x, z, q, color, squash = 1) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q * k); g.addColorStop(0, color); g.addColorStop(0.55, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.save(); c.translate(U(x), T(z)); c.scale(1, squash); c.fillStyle = g; c.fillRect(-q * k, -q * k, 2 * q * k, 2 * q * k); c.restore(); };
        const rough = (x, z, a, b, color) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i <= 120; i++) { const u = i / 120 * 4, side = Math.floor(u) % 4, q = u % 1, n = r(-5, 5), [px, pz] = [[x + a * q, z + n], [x + a + n, z + b * q], [x + a * (1 - q), z + b + n], [x + n, z + b * (1 - q)]][side]; c.lineTo(U(px), T(pz)); } c.fill(); };
        c.fillStyle = '#7f9f45'; c.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) blot(r(-X, X), r(-Z, Z), r(60, 180), ['rgba(104,142,56,0.3)', 'rgba(156,168,80,0.3)', 'rgba(92,130,50,0.28)'][i % 3], r(0.5, 1));
        // The strip in stubble, the earth under the wheat, the patch: each with its rows
        rough(...(([x, z, a, b]) => [x - 8, z - 8, a + 16, b + 16])(plot(STRIP)), '#c2a663'); rough(...(([x, z, a, b]) => [x - 8, z - 8, a + 16, b + 16])(plot(WHEAT)), '#b7934f');
        for (const [o, light, dim] of [[STRIP, '236,212,142', '130,98,48'], [WHEAT, '222,190,112', '116,82,38']]) { const [x, z, a, b] = plot(o); for (let q = x + 5; q < x + a; q += 9) { c.strokeStyle = `rgba(${r() < 0.5 ? light : dim},0.45)`; c.lineWidth = 2.6; c.beginPath(); for (let v = z; v <= z + b; v += 28) c.lineTo(U(q + r(-1.2, 1.2)), T(v)); c.stroke(); } }
        for (const [q, color] of [[262, 'rgba(120,86,54,0.6)'], [240, 'rgba(98,68,42,0.95)']]) blot(TURNIP[0], TURNIP[1], q, color); for (let q = 70; q < 236; q += 15) { c.strokeStyle = `rgba(62,40,24,${r(0.25, 0.5)})`; c.lineWidth = 4; c.beginPath(); c.arc(U(TURNIP[0]), T(TURNIP[1]), q * k, 0, TAU); c.stroke(); }
        // The yard, the ways out of it, and the lane: two ruts, wet, with a pool at each of those who are stuck
        for (const [x, z, q, s] of [[-218, -500, 260, 0.55], [60, -540, 300, 0.6], [420, -540, 300, 0.5], [600, -560, 220, 0.6], [240, -600, 180, 0.6]]) blot(x, z, q, 'rgba(196,170,126,0.95)', s);
        const lane = [[0, -520], [6, -380], [-14, -220], [10, -60], [-8, 80], [4, 210], [0, 300]]; c.lineCap = 'round'; c.lineJoin = 'round';
        for (const [width, color] of [[250, 'rgba(140,112,70,0.5)'], [205, 'rgba(134,100,62,0.9)'], [165, 'rgba(120,86,54,0.8)']]) { c.strokeStyle = color; c.lineWidth = width * k; c.beginPath(); lane.forEach(([x, z]) => c.lineTo(U(x), T(z))); c.stroke(); }
        for (const s of [-46, -14, 18, 50]) for (const [wd, color] of [[15, 'rgba(82,56,34,0.6)'], [6, 'rgba(56,38,24,0.6)']]) { c.strokeStyle = color; c.lineWidth = wd * k; c.beginPath(); lane.forEach(([x, z], i) => c.lineTo(U(x + s + Math.sin(i * 2 + s) * 9), T(z))); c.stroke(); }
        c.strokeStyle = 'rgba(176,146,100,0.8)'; c.lineWidth = 60 * k; c.beginPath(); for (const [x, z] of [[120, 270], [300, 400], [430, 500]]) c.lineTo(U(x), T(z)); c.stroke();
        blot(WAGON.x, WAGON.z, 110, 'rgba(204,178,124,0.9)', 0.7); blot(CART.x, CART.z, 90, 'rgba(188,158,110,0.9)'); blot(POND.x, POND.z, POND.r + 46, 'rgba(116,122,66,0.95)');
        for (let i = 0; i < 9000; i++) { const x = r(-X, X), z = r(-Z, Z), field = z > -366 && z < 206 && Math.abs(x) > 208 && Math.abs(x) < 806, bare = field || Math.hypot(x, z - 570) < 240 || Math.abs(x) < 110 && z < 300 || z < -430 && x > -470 && x < 780; if (bare && i % 4) continue; c.strokeStyle = bare ? `hsla(${r(36, 46)}, 50%, ${r(48, 72)}%, 0.6)` : `hsla(${r(70, 96)}, 42%, ${r(28, 54)}%, 0.55)`; c.lineWidth = r(0.8, 1.9); const a = r(0, TAU), l = r(3, 9); c.beginPath(); c.moveTo(U(x), T(z)); c.lineTo(U(x) + Math.cos(a) * l, T(z) + Math.sin(a) * l); c.stroke(); }
        speckle(c, w, h, r, 7000, ['rgba(255,240,200,0.10)', 'rgba(50,34,10,0.10)'], 0.6, 1.8);
        for (let i = 0; i < 900; i++) { const x = r(-X, X), z = r(210, Z); if (Math.hypot(x, z - 570) < 260 || Math.hypot(x - POND.x, z - POND.z) < POND.r) continue; c.fillStyle = ['#ffffff', '#f3d23c', '#e36a5a', '#b79be0', '#ffffff'][i % 5]; c.beginPath(); c.arc(U(x), T(z), 1.9, 0, TAU); c.fill(); }
    });
    map.anisotropy = 16; group.add(sheet(2 * X, 2 * Z, surface(map, 1), 0, 0, 0));
    // Meadows and fields beyond the fence, up into low hills
    const n = 96, far = u => 2900 * Math.sign(u) * Math.abs(u) ** 1.6, P = [], C = [], I = [], col = new THREE.Color(), other = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = far(i / n * 2 - 1), z = far(j / n * 2 - 1), d = Math.max(Math.abs(x) - X, Math.abs(z) - Z), up = Math.max(0, Math.min(1, (d - 60) / 1700)), y = -5 + up * (50 + 330 * up * noise(x / 900 + 9, z / 900 + 2)); P.push(x, F + y, z); const kind = Math.floor(noise(Math.floor(x / 520) * 3.7 + 5, Math.floor((z + x * 0.25) / 380) * 2.9) * 5); col.set([0x7f9f45, 0xd6b45c, 0x6f9440, 0x93ab54, 0xc9a24a][Math.min(4, kind)]).lerp(other.set(0xa3b08a), up * 0.55); C.push(col.r, col.g, col.b); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); land.receiveShadow = true; group.add(land);
}
/** Water, still and shining: the pond, and what stands in the lane. */
function water(group) {
    const pool = (x, z, r, color, seed, y, look) => { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = r * (0.9 + 0.14 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 7 + seed * 2)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...look })); m.position.set(x, F + y, z); m.receiveShadow = true; group.add(m); };
    STUCK.forEach((o, i) => { pool(o.x, o.z, o.r + 12, 0x5a3e27, i, 0.5, { roughness: 0.7 }); pool(o.x, o.z, o.r - 4, 0x74573a, i + 1, 0.9, { roughness: 0.18, metalness: 0.1 }); });
    pool(POND.x, POND.z, POND.r + 6, 0x7d7a48, 3, 0.5, { roughness: 1 }); pool(POND.x, POND.z, POND.r - 6, 0x4f93ab, 3, 0.9, { roughness: 0.12, metalness: 0.15 });
}

// --- The yard ----------------------------------------------------------------------------------------------------------------------------------------
function cottage(matt) {
    const { x, z, w, d } = HOUSE, H = 62, t = inside(matt, x, 0, z), front = d / 2, r = stream(4);
    t(block(w, H, d), WHITE, 0, H / 2, 0); t(cushion(w + 6, 9, d + 6, 2), 0x8c8478, 0, 4, 0);
    // Thatch: courses, one over the other, the ridge bound with sticks
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const q = (k + 0.5) / 6; t(cushion(w + 40 - k * 3, 9, 27, 4), [THATCH, 0xad8e4e, 0xc3a563][k % 3], 0, H - 8 + q * 78, s * (d / 2 + 18) * (1 - q), { rx: s * 0.86 }); }
    for (const s of [-1, 1]) t(profile([[-d / 2, 0], [d / 2, 0], [0, 70]], 5), WHITE, s * (w / 2 - 3), H, 0, { ry: Math.PI / 2 }); t(cushion(w + 26, 11, 22, 5), 0x9c7f45, 0, H + 71, 0); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) t(cyl(1.4, 1.4, 30, 6), 0x6a4c34, -w / 2 + 6 + i * (w - 12) / 8, H + 70, s * 7, { rx: s * 0.7 });
    t(block(24, 60, 24), 0xa8604a, 52, H + 70, 0); t(block(29, 6, 29), 0x8c4a3a, 52, H + 100, 0);
    for (const q of [-74, -30, 74]) { t(cushion(27, 31, 4, 1), BLUE, q, 36, front + 1); t(cushion(20, 24, 5, 1), 0x3f5a6c, q, 36, front + 1.4); t(cushion(2, 26, 6, 0.6), WHITE, q, 36, front + 1.6); t(cushion(22, 2, 6, 0.6), WHITE, q, 38, front + 1.6); for (const s of [-1, 1]) t(cushion(12, 32, 3, 1), BLUE, q + s * 21, 36, front + 1.6); t(cushion(30, 7, 9, 2), OAK, q, 17, front + 6); for (let i = 0; i < 6; i++) t(ball(3.6, 7), [0xe0503f, 0xf29ab0, 0xffffff][i % 3], q - 12 + i * 5, 22 + (i % 2) * 2, front + 7); }
    t(cushion(34, 54, 4, 1), BLUE, 26, 28, front + 1); t(cushion(26, 46, 5, 1), 0x3d6f9c, 26, 26, front + 1.6); t(ball(1.8, 8), YELLOW, 35, 26, front + 5); t(cushion(44, 6, 22, 2), STONE, 26, 3, front + 12);
    // A bench, folk flowers painted between the windows, hollyhocks along the wall
    t(cushion(46, 4, 14, 1.4), OAK, -52, 16, front + 16); for (const s of [-18, 18]) t(cushion(5, 15, 11, 1.4), OAK, -52 + s, 8, front + 16);
    for (const q of [-52, 0, 52]) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; t(ball(2.6, 7), [0xd8413a, 0x3f7ac0, 0xe9b53c][(i + q) % 3 + ((i + q) % 3 < 0 ? 3 : 0)], q + Math.cos(a) * 5, 38 + Math.sin(a) * 5, front + 0.6, { sz: 0.3 }); }
    for (let i = 0; i < 13; i++) { const q = -w / 2 - 6 + i * 19; if (Math.abs(q - 26) < 26 || Math.abs(q + 52) < 26) continue; const h = r(40, 66); t(cyl(1, 1.6, h, 6), GREEN, q, h / 2, front + 10); for (let k = 0; k < 5; k++) t(ball(4.6 - k * 0.5, 8), [0xd84a7a, 0xf2a3bc, 0xa63a5a, 0xfff0f0][i % 4], q + (k % 2 ? 2 : -2), h - 28 + k * 7, front + 12, { sz: 0.7 }); }
}
function woodenBarn(group, wood, matt) {
    const { x, z, w, d } = BARN, H = 78, plank = surface(boards([28, 34, 38], { seed: 12, wide: 16, worn: 0.5 }), 0.95), roof = surface(shingles(), 0.95), front = z + d / 2, tilt = Math.atan2(70, d / 2), l = (d / 2 + 24) / Math.cos(tilt);
    at(group, slab(w, H, d), plank, x, H / 2, z); for (const s of [-1, 1]) at(group, profile([[-d / 2, 0], [d / 2, 0], [0, 70]], 6), plank, x + s * (w / 2 - 3), H, z, { ry: Math.PI / 2 });
    for (const s of [-1, 1]) { const m = at(group, slab(w + 44, l, 7), roof, x, H + 28, z + s * (d / 4 + 6)); m.rotation.set(0, 0, 0); m.quaternion.setFromEuler(new THREE.Euler(-(Math.PI / 2 - tilt), s > 0 ? 0 : Math.PI, 0, 'YXZ')); }
    const t = inside(matt, x, 0, front); for (const s of [-1, 1]) { t(cushion(46, 64, 4, 1), 0x7a4a30, s * 24, 33, 1.4); for (const a of [-1, 1]) t(cushion(62, 5, 5, 1), 0x9a6a44, s * 24, 33, 3, { rz: a * 0.92 }); for (const y of [6, 60]) t(cushion(44, 5, 5, 1), 0x9a6a44, s * 24, y, 3); } t(cushion(104, 6, 7, 1.4), OAK, 0, 68, 2);
    for (const s of [-1, 1]) { t(cushion(24, 22, 4, 1), WHITE, s * 92, 46, 1); t(cushion(18, 16, 5, 1), 0x3f5a6c, s * 92, 46, 1.4); } t(new THREE.TorusGeometry(8, 2, 8, 20, Math.PI * 1.3), STEEL, 0, 78, 3, { rz: -0.5 });
    for (let k = 0; k < 9; k++) wood.push(put(cyl(1.6, 1.6, 26, 7), 0xb08a56, x - 118 + 0, 12 + k * 13, front + 8, { rz: Math.PI / 2 })); for (const q of [-13, 13]) wood.push(put(cushion(4, 122, 4, 1.2), 0xb08a56, x - 118 + q, 61, front + 8));
    for (let k = 0; k < 26; k++) { const a = k * 2.4, q = Math.sqrt(k) * 6; matt.push(put(new THREE.IcosahedronGeometry(14, 1), [0xd6b25c, 0xc9a24a, 0xe0bf6c][k % 3], x + 92 + Math.sin(a) * q, 8 + Math.max(0, 24 - q), front + 32 + Math.cos(a) * q * 0.7, { sy: 0.6 })); }
}
/** Posts, a roof, a back wall: what stands under it can be seen from the field. */
function shed(group, wood, matt) {
    const { x, z, w, d } = SHED, plank = surface(boards([30, 24, 46], { seed: 21, wide: 14, worn: 0.6 }), 0.95), roof = surface(shingles(), 0.95), back = z - d / 2, front = z + d / 2;
    at(group, slab(w, 74, 6), plank, x, 37, back + 3); for (const s of [-1, 1]) at(group, slab(6, 74, d * 0.55), plank, x + s * (w / 2 - 3), 37, back + d * 0.275);
    for (let i = 0; i <= 3; i++) { const px = x - w / 2 + 6 + i * (w - 12) / 3; wood.push(put(cushion(9, 96, 9, 2), OAK, px, 48, front - 8)); for (const s of [-1, 1]) wood.push(put(cushion(5, 34, 5, 1.2), OAK, px + s * 11, 84, front - 8, { rz: s * -0.8 })); }
    wood.push(put(cushion(w + 10, 9, 9, 2), OAK, x, 97, front - 8)); const m = at(group, slab(w + 40, d + 46, 6), roof, x, 92, z); m.rotation.set(0, 0, 0); m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 + -0.13, 0, 0));
    const t = inside(matt, x, 0, back + 9); for (const [q, c] of [[-120, RED], [0, BLUE], [118, YELLOW]]) t(cushion(44, 16, 2, 1), c, q, 60, 0); // a board over every machine
    for (let k = 0; k < 6; k++) t(new THREE.TorusGeometry(9, 2.6, 8, 18), 0x26282b, -60 + (k % 3) * 9, 12 + k * 2, 12, { ry: 0.3 }); for (const q of [-168, 168]) { t(cyl(11, 11, 30, 18), q < 0 ? 0x3f6d52 : 0x2f64a8, q, 15, 16); for (const y of [8, 22]) t(new THREE.TorusGeometry(11, 0.9, 6, 20), DARK, q, y, 16, { rx: Math.PI / 2 }); }
    for (const [px, pz] of Object.values(PARKED)) matt.push(put(cyl(30, 30, 0.4, 28), 0xb59a6c, px, 0.4, pz));
}
function things(group, wood, matt, shiny) {
    const r = stream(23), rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 60)); for (let i = 0; i <= n; i++) wood.push(put(cyl(3.4, 4.4, 46, 8), OAK, x0 + (x1 - x0) * i / n, 22, z0 + (z1 - z0) * i / n, { rz: r(-0.05, 0.05) })); for (const y of [16, 34]) for (let i = 0; i < n; i++) wood.push(put(cyl(2.2, 2.6, l / n + 8, 7), [0x9a7650, 0x8a6440][i % 2], x0 + (x1 - x0) * (i + 0.5) / n, y + r(-2, 2), z0 + (z1 - z0) * (i + 0.5) / n, { rx: Math.PI / 2, rz: 0, ry: a, order: 'YXZ' })); };
    const X = LAND.x + 4, Z = LAND.z + 4; rail(-X, -Z, X, -Z); rail(-X, -Z, -X, Z); rail(X, -Z, X, Z); rail(-X, Z, X, Z);
    // The well with its long pole (żuraw)
    let t = inside(matt, 90, 0, -560); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const a = (i + (j % 2) / 2) / 9 * TAU; t(cushion(17, 10, 10, 3), [STONE, 0xa8a294, 0x8b857a][(i + j) % 3], Math.sin(a) * 21, 5 + j * 10, Math.cos(a) * 21, { ry: a }); } t(cyl(17, 17, 2, 20), 0x2f4f5a, 0, 28, 0);
    t = inside(wood, 90, 0, -560); t(cyl(4, 6, 120, 9), OAK, -78, 60, 0); t(cyl(3, 4.6, 200, 8), 0x9a7650, -52, 122, 0, { rz: -Math.PI / 2 + 0.32 }); t(cushion(20, 20, 20, 5), STONE, -142, 92, 0); t(cyl(1, 1, 88, 6), 0xb08a56, 34, 108, 0); t(cyl(8, 6.6, 13, 14), 0x7a5a3a, 34, 58, 0);
    // Beehives, milk cans, a scarecrow in the patch, sunflowers, a stork's nest on its pole
    for (const [i, c] of [0xe9b53c, 0x4d86b8, 0xd8604a, 0x6a9a4c].entries()) { t = inside(matt, -760 + i * 46, 0, -760, { ry: 0.1 * i }); t(cushion(28, 30, 28, 3), c, 0, 25, 0); t(cushion(34, 5, 34, 2), WHITE, 0, 43, 0); t(cushion(14, 3, 3, 1), DARK, 0, 14, 14.4); for (const a of [-10, 10]) t(cushion(5, 11, 5, 1), OAK, a, 5, 0); }
    t = inside(shiny, 400, 0, -590); for (const [x, z, s] of [[0, 0, 0.7], [24, 8, 0.62], [8, 26, 0.6]]) { t(cyl(15 * s, 16 * s, 34 * s, 22), 0xc3cacf, x, 17 * s, z); t(cyl(9 * s, 15 * s, 9 * s, 22), 0xb2babf, x, 38 * s, z); t(cyl(10 * s, 9 * s, 6 * s, 22), 0xd4dade, x, 45 * s, z); }
    for (let k = 0; k < 13; k++) { const x = 176 - k * 0, z = -340 + k * 42, h = r(70, 100), a = -1.4 + r(-0.3, 0.3); if (k % 6 === 5) continue; matt.push(put(cyl(1.4, 2, h, 7), 0x6d8f3c, x + 16, h / 2, z)); t = inside(matt, x + 16, h, z, { ry: a, rx: 0.3 }); t(cyl(7, 7, 3, 16), 0x4a3018, 0, 0, 2, { rx: Math.PI / 2 }); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; t(cushion(5, 10, 1.2, 0.5), [YELLOW, 0xf4c94e][i % 2], Math.sin(q) * 11, Math.cos(q) * 11, 1.4, { rz: -q }); } for (let i = 0; i < 4; i++) t(cushion(13, 1.6, 10, 0.6), 0x6f9a3e, Math.sin(i * 2) * 8, -20 - i * 12, Math.cos(i * 2) * 7, { ry: i * 2, rz: 0.4 }); }
    wood.push(put(cyl(5, 7, 250, 10), OAK, 830, 125, -420)); for (let k = 0; k < 46; k++) { const a = k * 2.4, q = 14 + (k % 5) * 6; wood.push(put(cyl(1.2, 1.2, 46, 5), [0x6a4c34, 0x8a6440, 0xa67c4c][k % 3], 830 + Math.sin(a) * q, 252 + (k % 4) * 4, -420 + Math.cos(a) * q, { rz: Math.PI / 2 + r(-0.2, 0.2), ry: a + 1.5, order: 'YXZ' })); }
    t = inside(matt, 830, 262, -420, { ry: 2 }); t(ball(12, 14), 0xffffff, 0, 24, 0, { sz: 1.6 }); t(tube([[0, 28, 12], [0, 42, 18], [0, 54, 17]], 3.2, 10, 8), 0xffffff); t(ball(6, 12), 0xffffff, 0, 56, 18); t(new THREE.ConeGeometry(2, 24, 8), 0xe2502c, 0, 55, 34, { rx: Math.PI / 2 }); t(cushion(14, 7, 16, 3), 0x23262c, 0, 23, -16); for (const s of [-4, 4]) t(cyl(1.2, 1.2, 26, 6), 0xe2502c, s, 8, 0);
    // Cabbages and carrots round the edge of the patch: the Turnip has not left them much room
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, q = 246 + (i % 2) * 12, x = TURNIP[0] + Math.sin(a) * q, z = TURNIP[1] + Math.cos(a) * q; if (Math.abs(Math.cos(a) + 1) < 0.24) continue; t = inside(matt, x, 0, z, { ry: a * 5 }); if (i % 3) { t(ball(8, 12), 0x9cc06a, 0, 7, 0, { sy: 0.85 }); for (let k = 0; k < 5; k++) t(ball(8, 10), [0x7fa850, 0x8db45c][k % 2], Math.sin(k * 1.26) * 7, 5, Math.cos(k * 1.26) * 7, { sy: 0.7, sz: 0.4, ry: k * 1.26 }); } else { t(cyl(4.6, 4, 5, 10), 0xe8803a, 0, 2, 0); for (let k = 0; k < 6; k++) t(cyl(0.4, 1.4, 20, 5), GREEN, Math.sin(k) * 4, 12, Math.cos(k) * 4, { rx: Math.cos(k) * 0.35, rz: -Math.sin(k) * 0.35 }); } }
    // Reeds, lilies, ducks on the pond
    for (let i = 0; i < 70; i++) { const a = r(0, TAU), q = POND.r + r(-4, 16), h = r(26, 52), x = POND.x + Math.sin(a) * q, z = POND.z + Math.cos(a) * q; matt.push(put(cyl(0.7, 1.5, h, 5), [0x6f8f3e, 0x86a04a][i % 2], x, h / 2, z, { rz: r(-0.15, 0.15) })); if (i % 4 === 0) matt.push(put(cyl(2.4, 2.4, 11, 8), 0x6a4024, x, h + 3, z)); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 30 + i * 8; matt.push(put(cyl(10, 10, 0.8, 16), 0x5a8a44, POND.x + Math.sin(a) * q, 1.6, POND.z + Math.cos(a) * q)); if (i % 3 === 0) matt.push(put(ball(5, 9), 0xffe6f0, POND.x + Math.sin(a) * q, 4, POND.z + Math.cos(a) * q, { sy: 0.6 })); }
    for (const [i, [x, z]] of [[-20, 10], [14, -26], [36, 24]].entries()) { t = inside(matt, POND.x + x, 1, POND.z + z, { ry: i * 2 }); t(ball(8, 12), i ? 0xf6efdc : 0x8a6a4a, 0, 4, 0, { sz: 1.5, sy: 0.8 }); t(ball(4.6, 10), i ? 0xf6efdc : 0x2f7a55, 0, 14, 9); t(cushion(4, 1.8, 6, 0.8), 0xf0a02c, 0, 13, 15); }
    // Apple trees
    TREES.forEach(([x, z, s], i) => { wood.push(put(cyl(9 * s, 15 * s, 90 * s, 12), 0x6a4c34, x, 45 * s, z)); for (let k = 0; k < 4; k++) wood.push(put(cyl(4 * s, 7 * s, 60 * s, 8), 0x6a4c34, x + Math.sin(k * 1.7) * 20 * s, 100 * s, z + Math.cos(k * 1.7) * 20 * s, { rx: Math.cos(k * 1.7) * 0.7, rz: -Math.sin(k * 1.7) * 0.7 })); for (let k = 0; k < 9; k++) { const a = k * 2.4, q = Math.sqrt(k / 9) * 62 * s; crown(matt, r, x + Math.sin(a) * q, (146 - q * 0.15 + r(-12, 24)) * s, z + Math.cos(a) * q, r(32, 44) * s, [0x6d8f3a, 0x7f9c42, 0x5d8036]); } if (i % 4 !== 3) for (let k = 0; k < 22; k++) { const a = r(0, TAU), b = r(-0.7, 0.5); matt.push(put(ball(4.4, 8), [0xd8413a, 0xe0603a, 0xeab03a][k % 3], x + Math.sin(a) * Math.cos(b) * 92 * s, (142 + Math.sin(b) * 60) * s, z + Math.cos(a) * Math.cos(b) * 92 * s)); } for (let k = 0; k < 6; k++) matt.push(put(ball(4, 8), 0xd8413a, x + r(-60, 60), 3, z + r(-60, 60))); });
    // Washing on the line by the cottage: it stirs
    for (const x of [390, 520]) wood.push(put(cushion(6, 92, 6, 2), OAK, x, 46, -820)); matt.push(put(tube([[390, 88, -820], [455, 82, -820], [520, 88, -820]], 0.8, 14, 5), WHITE, 0, 0, 0)); [[0x3f6fae, 26, 38], [WHITE, 36, 44], [0xc4584a, 24, 30]].forEach(([c, w, h], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 4, 4).translate(0, -h / 2, 0), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.95 })); m.position.set(414 + i * 38, F + 84, -820); m.castShadow = true; m.onBeforeRender = () => { m.rotation.x = 0.14 + 0.14 * Math.sin(performance.now() / 700 + i * 1.4); }; group.add(m); });
}
function beyond(wood, matt) {
    const r = stream(61); for (let i = 0; i < 12; i++) poplar(wood, matt, r, -1120 + r(-14, 14), -880 + i * 150, r(420, 600)); for (let i = 0; i < 7; i++) poplar(wood, matt, r, 1230 + r(-14, 14), -100 + i * 190, r(400, 560)); for (let i = 0; i < 9; i++) tree(wood, matt, r, 1080 + r(0, 220), -640 + i * 90, r(0.7, 1)); // the last ones are the wood where the boars live
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + r(-0.1, 0.1), d = r(2100, 3400); tree(wood, matt, r, Math.sin(a) * d, Math.cos(a) * d, r(0.9, 1.5)); }
    const house = (x, z, s, ry, wall, roof) => { const t = inside(matt, x, 0, z, { ry, s }); t(block(190, 100, 130), wall, 0, 50, 0); t(profile([[-80, 0], [80, 0], [0, 76]], 206), roof, 0, 98, 0, { ry: Math.PI / 2 }); t(block(20, 60, 20), 0x9a5a48, 50, 160, 0); for (const q of [-58, 58]) t(block(26, 32, 4), 0x51697a, q, 58, 66); t(block(34, 62, 4), 0x4f7a56, 0, 31, 66); };
    house(-600, 2050, 2.2, 2.9, 0xf4ecd6, 0xa0503e); house(120, 2250, 2.4, 3, 0xf2e2bc, 0x7a4438); house(900, 2100, 2.2, -2.8, 0xe8d2a8, 0x934b3b); house(-1500, 900, 2.3, 1.7, 0xf4ecd6, 0x8c4a3a);
    const t = inside(matt, 480, 30, 2700, { ry: 3.1, s: 3 }); t(block(110, 120, 210), 0xf4ecd6, 0, 60, 0); t(profile([[-62, 0], [62, 0], [0, 70]], 220), 0x8c4a3a, 0, 120, 0); t(block(62, 240, 62), 0xf4ecd6, 0, 120, 126); t(new THREE.ConeGeometry(48, 130, 4), 0x5a7468, 0, 305, 126, { ry: Math.PI / 4 }); t(block(4, 34, 4), YELLOW, 0, 386, 126); t(block(18, 4, 4), YELLOW, 0, 392, 126);
}
/** Grass in tufts wherever nothing is sown. */
function growth(group) {
    const r = stream(77), P = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = Math.sin(a) * 3.4, z = Math.cos(a) * 3.4, cx = Math.cos(a) * 0.9, cz = -Math.sin(a) * 0.9; P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x * 1.9, 15 + 4 * Math.sin(i * 5), z * 1.9); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const n = 4200, mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, emissive: 0x141c08 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n; i++) { const x = r(-LAND.x, LAND.x), z = r(-LAND.z, LAND.z); if (z > -372 && z < 212 && (Math.abs(x) > 200 && Math.abs(x) < 812 || Math.abs(x) < 128) || Math.hypot(x, z - 570) < 250 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 6 || z < -400 && z > -640 && x > -440 && x < 760) continue; mesh.setMatrixAt(k, m.compose(v.set(x, F, z), q.setFromAxisAngle(up, r(0, TAU)), s.setScalar(r(0.7, 1.5)))); mesh.setColorAt(k++, c.set([0x64833a, 0x55752f, 0x788a44, 0x4c6f2d][i % 4])); }
    mesh.material.onBeforeCompile = evenLit; mesh.count = k; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh);
}

export function buildField(arena) {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; ground(group); water(group); cottage(matt); woodenBarn(group, wood, matt); shed(group, wood, matt); things(group, wood, matt, shiny); beyond(wood, matt); growth(group);
    for (const [parts, look] of [[wood, { roughness: 0.86 }], [matt, { roughness: 0.92 }], [shiny, { roughness: 0.36, metalness: 0.25 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 34, 0.72), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    group.add(contactShadows(arena.solids.filter(s => s.id !== 'pond')));
    return { group, blades: null };
}
