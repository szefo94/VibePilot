/**
 * Harvest in Roztocze as it stands before anything moves: hills under narrow strips of field, a loess road between them, kurgans under old grass, a
 * wooden barn and a whitewashed cottage in the yard, the wooden church with its three domes, stone crosses from Brusno, beech woods, a gorge in
 * the loess. The wheat, the straw and whatever moves are in roztoczePlay.js; the measures in roztoczeMap.js.
 *
 *   buildRoztocze   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, cushion, cyl, groundShade, inside, noise, put, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { at, boards, crown, shingles, slab } from './barnLook.js';
import { evenLit, stork } from './fieldModels.js';
import { BARN, CELL, CHURCH, CROSSES, GORGE, HOUSE, KURGANS, LAND, PARKED, ROAD, TREES, WHEAT, height, onRoad } from './roztoczeMap.js';

const F = groundLevel, TAU = Math.PI * 2, X = LAND.x + 60, Z = LAND.z + 60, WHITE = 0xf6f0e0, BLUE = 0x4d86b8, THATCH = [0xb8985a, 0xa88848, 0xc6a664], OAK = 0x8a6440, STONE = 0xa29c8e, BARK = 0x8c8a80, GREEN = 0x5c8a3c, YELLOW = 0xe9b53c, OLD = 0x5a4632;
/** Narrow strips of field, as they lie on these hills: buckwheat in flower, oats, potatoes, clover, rye that is cut, fallow with poppies. */
const STRIPS = [['#e9dcd2', 'rgba(255,250,246,0.75)'], ['#c9b56a', 'rgba(236,216,140,0.6)'], ['#5f7d3c', 'rgba(150,176,96,0.5)'], ['#7da04a', 'rgba(206,120,160,0.55)'], ['#c8a258', 'rgba(240,214,150,0.6)'], ['#93a052', 'rgba(224,64,44,0.6)']];
const FAR = [0xe2d6c6, 0xc9b56a, 0x6a8a42, 0x7f9f4c, 0xc8a258, 0x93a052];

function ground(group) {
    const map = canvasTexture(2048, 2048, (c, w, h) => {
        const r = stream(15), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * h / (2 * Z), blot = (x, z, q, color, squash = 1) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q * k); g.addColorStop(0, color); g.addColorStop(0.6, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.save(); c.translate(U(x), T(z)); c.scale(1, squash); c.fillStyle = g; c.fillRect(-q * k, -q * k, 2 * q * k, 2 * q * k); c.restore(); };
        c.fillStyle = '#869a4a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) blot(r(-X, X), r(-Z, Z), r(60, 180), ['rgba(150,160,76,0.35)', 'rgba(108,136,58,0.35)', 'rgba(170,166,92,0.3)'][i % 3], r(0.5, 1));
        // The strips beside and behind the wheat follow the hill
        const strip = (x0, z0, x1, z1, n, along) => { for (let i = 0; i < n; i++) { const [base, dot] = STRIPS[(i * 5 + (along ? 1 : 0)) % 6], a = i / n, b = (i + 1) / n - 0.012, edge = (u, v) => (along ? [x0 + (x1 - x0) * v + 16 * Math.sin(u * 5 + 1), z0 + (z1 - z0) * u] : [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v + 14 * Math.sin(u * 5 + 2)]); c.fillStyle = base; c.beginPath(); for (let q = 0; q <= 12; q++) { const [x, z] = edge(q / 12, a); c.lineTo(U(x), T(z)); } for (let q = 12; q >= 0; q--) { const [x, z] = edge(q / 12, b); c.lineTo(U(x), T(z)); } c.fill(); for (let q = 0; q < 900; q++) { const [x, z] = edge(r(), a + (b - a) * r()); c.fillStyle = dot; c.beginPath(); c.arc(U(x), T(z), r(0.7, 1.9), 0, TAU); c.fill(); } } };
        strip(-X, -330, WHEAT.x0 - 34, 360, 6, true); strip(WHEAT.x0 + WHEAT.nx * CELL + 34, -330, X, 300, 6, true); strip(-X, WHEAT.z0 + WHEAT.nz * CELL + 26, 540, 440, 4, false);
        // Stubble soil under the wheat, with the rows it was sown in
        const a0 = WHEAT.x0 - 12, b0 = WHEAT.z0 - 12, a1 = WHEAT.x0 + WHEAT.nx * CELL + 12, b1 = WHEAT.z0 + WHEAT.nz * CELL + 12; c.fillStyle = '#c0a062'; c.fillRect(U(a0), T(b0), (a1 - a0) * k, (b1 - b0) * h / (2 * Z)); for (let z = b0; z < b1; z += 7) { c.strokeStyle = r() < 0.5 ? 'rgba(236,212,146,0.5)' : 'rgba(136,102,54,0.42)'; c.lineWidth = 2.4; c.beginPath(); for (let x = a0; x <= a1; x += 26) c.lineTo(U(x), T(z + r(-1.2, 1.2))); c.stroke(); }
        // The yard, trodden, and the road of pale loess with grass between its ruts
        for (const [x, z, q, s] of [[0, -560, 300, 0.6], [-280, -570, 250, 0.6], [240, -560, 270, 0.6], [330, -640, 200, 0.7], [-130, -470, 200, 0.6]]) blot(x, z, q, 'rgba(208,184,136,0.95)', s);
        c.lineCap = c.lineJoin = 'round'; const way = (wide, color, off = 0) => { c.strokeStyle = color; c.lineWidth = wide * k; c.beginPath(); ROAD.points.forEach((p, i) => { const n = ROAD.points[Math.min(ROAD.points.length - 1, i + 1)], m = ROAD.points[Math.max(0, i - 1)], l = Math.hypot(n.x - m.x, n.z - m.z); c.lineTo(U(p.x + (n.z - m.z) / l * off), T(p.z - (n.x - m.x) / l * off)); }); c.stroke(); };
        way(96, 'rgba(134,152,72,0.95)'); way(62, 'rgba(214,190,142,0.95)'); way(18, 'rgba(140,152,78,0.75)'); for (const s of [-19, 19]) way(9, 'rgba(172,142,94,0.75)', s);
        // Kurgans: long grass that nobody mows, a ring of trodden earth; the floor of the gorge
        for (const o of KURGANS) { blot(o.x, o.z, o.r * 1.5, 'rgba(106,128,58,1)'); for (let i = 0; i < 500; i++) { const a = r(0, TAU), q = o.r * 1.15 * Math.sqrt(r()); c.strokeStyle = `hsla(${r(58, 92)}, 40%, ${r(32, 56)}%, 0.8)`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(U(o.x + Math.sin(a) * q), T(o.z + Math.cos(a) * q)); c.lineTo(U(o.x + Math.sin(a) * (q + 7)), T(o.z + Math.cos(a) * (q + 7))); c.stroke(); } }
        for (let i = 0; i <= 12; i++) { const q = i / 12; blot(GORGE.a[0] + (GORGE.b[0] - GORGE.a[0]) * q, GORGE.a[1] + (GORGE.b[1] - GORGE.a[1]) * q, 60, 'rgba(212,178,116,0.9)'); }
        for (let i = 0; i < 9000; i++) { const x = r(-X, X), z = r(-Z, Z), field = z > -330 && z < 440; if (field) continue; const yard = z < -430 && Math.abs(x) < 460; c.strokeStyle = yard ? `hsla(${r(36, 46)}, 50%, ${r(52, 76)}%, 0.55)` : `hsla(${r(62, 92)}, 42%, ${r(28, 54)}%, 0.55)`; c.lineWidth = r(0.8, 1.9); const a = r(0, TAU), l = r(3, 9); c.beginPath(); c.moveTo(U(x), T(z)); c.lineTo(U(x) + Math.cos(a) * l, T(z) + Math.sin(a) * l); c.stroke(); }
        speckle(c, w, h, r, 8000, ['rgba(255,244,210,0.12)', 'rgba(60,44,14,0.10)'], 0.6, 1.8);
    }); map.anisotropy = 16;
    // The land itself, fine enough for the kurgans; beyond the fence it goes on in larger pieces, up into the hills
    const grid = (nx, nz, put_) => { const P = [], E = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { put_(i / nx, j / nz, P, E); if (i < nx && j < nz) { const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return [g, E]; };
    const [near, uv] = grid(170, 176, (u, v, P, E) => { const x = (u * 2 - 1) * X, z = (v * 2 - 1) * Z; P.push(x, F + height(x, z), z); E.push(u, 1 - v); }); near.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const land = new THREE.Mesh(near, surface(map, 1)); land.receiveShadow = true; group.add(land);
    const col = new THREE.Color(), haze = new THREE.Color(0xa9b08c), far = u => 3000 * Math.sign(u) * Math.abs(u) ** 1.6, [g, colors] = grid(120, 120, (u, v, P, E) => {
        const x = far(u * 2 - 1), z = far(v * 2 - 1), d = Math.max(Math.abs(x) - X, Math.abs(z) - Z), y = height(x, z) - (d < 0 ? Math.min(40, -d) : 0); P.push(x, F + y, z); const a = 0.5 + 0.4 * noise(x / 1400 + 3, z / 1400), s = Math.sin(a) * x + Math.cos(a) * z, wood = noise(x / 460 + 31, z / 460 + 12) > 0.62; // strips again, and dark woods on the tops
        col.set(wood ? 0x47663a : FAR[Math.abs(Math.floor(s / 105)) % 6]).lerp(haze, Math.max(0, Math.min(0.6, d / 3400))); E.push(col.r, col.g, col.b);
    }); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); const off = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); off.receiveShadow = true; group.add(off);
}

/** Placed on the hill instead of on the floor. */
const on = (matt, x, z, t = {}, up = 0) => inside(matt, x, height(x, z) + up, z, t);
/** A beech: a smooth grey trunk, and its leaves in layers. */
function beech(wood, matt, r, x, z, s) {
    const y = height(x, z) - 6; wood.push(put(cyl(16 * s, 26 * s, 260 * s, 12), BARK, x, y + 130 * s, z)); for (const [a, b] of [[0.6, 0.4], [-0.6, 1.9], [0.5, 3.1]]) wood.push(put(cyl(5 * s, 11 * s, 130 * s, 8), BARK, x + Math.sin(b) * 34 * s, y + 250 * s, z + Math.cos(b) * 34 * s, { rx: Math.cos(b) * Math.abs(a), rz: -Math.sin(b) * Math.abs(a) }));
    for (let k = 0; k < 11; k++) { const a = k * 2.4, q = Math.sqrt(k / 11) * 112 * s; crown(matt, r, x + Math.sin(a) * q, y + (320 + r(-40, 80) - q * 0.2) * s, z + Math.cos(a) * q, r(58, 84) * s, [0x4f7a34, 0x5f8a3c, 0x6f9642, 0x466e30]); }
}
function thatch(t, w, d, wall, top, over = 16) {
    const run = d / 2 + over, rise = top - wall, tilt = Math.atan2(rise, run), rows = 8, l = Math.hypot(run, rise) / rows; for (const s of [-1, 1]) for (let k = 0; k < rows; k++) { const q = (k + 0.5) / rows; t(cushion(w + 30 - k, 9, l + 9, 4), THATCH[(k + (s > 0 ? 1 : 0)) % 3], 0, wall - 1 + q * rise, s * run * (1 - q), { rx: s * tilt }); }
    t(cushion(w + 34, 13, 24, 6), 0x967a42, 0, top, 0); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) t(cyl(1.6, 1.6, 34, 6), 0x6a4c34, -w / 2 + 6 + i * (w - 12) / 9, top - 1, s * 8, { rx: s * 0.75 });
}
function yard(group, wood, matt) {
    { const { x, z, w, d } = BARN, wall = 66, top = 146, plank = surface(boards([28, 32, 40], { seed: 14, wide: 16, worn: 0.5 }), 0.95); at(group, slab(w, wall + 6, d), plank, x, (wall + 6) / 2, z); for (const s of [-1, 1]) at(group, profile([[-d / 2, 0], [d / 2, 0], [0, top - wall - 12]], 6), plank, x + s * (w / 2 - 3), wall, z, { ry: Math.PI / 2 }); const t = inside(matt, x, 0, z); thatch(t, w, d, wall, top); const f = d / 2; t(cushion(100, 56, 4, 1), 0x241a12, 0, 29, f + 1); for (const s of [-1, 1]) { t(cushion(50, 56, 4, 1), 0x7a4a30, s * 78, 29, f + 5); t(cushion(62, 5, 5, 1), 0xa87850, s * 78, 29, f + 7, { rz: 0.82 }); } }
    { const { x, z, w, d } = HOUSE, H = 58, t = inside(matt, x, 0, z), f = d / 2; t(block(w, H + 4, d), WHITE, 0, H / 2 + 2, 0); t(cushion(w + 6, 9, d + 6, 2), 0x8c8478, 0, 4, 0); for (const s of [-1, 1]) t(profile([[-d / 2, 0], [d / 2, 0], [0, 56]], 5), WHITE, s * (w / 2 - 3), H, 0, { ry: Math.PI / 2 }); thatch(t, w, d, H, 124); t(block(24, 56, 24), 0xa8604a, -46, 132, 0); for (const q of [-72, 28, 74]) { t(cushion(27, 31, 4, 1), BLUE, q, 34, f + 1); t(cushion(20, 24, 5, 1), 0x3f5a6c, q, 34, f + 1.4); t(cushion(2, 26, 6, 0.6), WHITE, q, 34, f + 1.6); t(cushion(22, 2, 6, 0.6), WHITE, q, 36, f + 1.6); for (let i = 0; i < 5; i++) t(ball(3.6, 7), [0xe0503f, 0xf29ab0, 0xffffff][i % 3], q - 11 + i * 5.4, 20, f + 7); } t(cushion(34, 50, 4, 1), BLUE, -24, 26, f + 1); t(cushion(44, 6, 22, 2), STONE, -24, 3, f + 12); for (let i = 0; i < 9; i++) { const q = -w / 2 + 6 + i * 24, h = 40 + i % 3 * 9; if (Math.abs(q + 24) < 26) continue; t(cyl(1, 1.6, h, 6), GREEN, q, h / 2, f + 12); for (let k = 0; k < 5; k++) t(ball(4.4 - k * 0.5, 8), [0xd84a7a, 0xf2a3bc, 0xa63a5a][i % 3], q + (k % 2 ? 2 : -2), h - 26 + k * 7, f + 14, { sz: 0.7 }); } }
    // Where the machines stand, a well, a pile of old round bales' nets, the fence round it all
    for (const [x, z] of Object.values(PARKED)) matt.push(put(cyl(34, 34, 0.5, 28), 0xc4a878, x, height(x, z) + 0.5, z)); const t = inside(matt, 200, 0, -650); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const a = (i + j % 2 / 2) / 9 * TAU; t(cushion(17, 10, 10, 3), [STONE, 0xb0aa9c, 0x908a7e][(i + j) % 3], Math.sin(a) * 21, 5 + j * 10, Math.cos(a) * 21, { ry: a }); }
    const r = stream(23), rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 60)), p = i => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]; for (let i = 0; i <= n; i++) { const [x, z] = p(i); wood.push(put(cyl(3.4, 4.4, 50, 8), OAK, x, height(x, z) + 22, z, { rz: r(-0.05, 0.05) })); } for (let i = 0; i < n; i++) { const [x, z] = p(i), [u, v] = p(i + 1), h0 = height(x, z), h1 = height(u, v), d = l / n; for (const y of [16, 34]) wood.push(put(cyl(2.2, 2.6, Math.hypot(d, h1 - h0) + 6, 7), [0x9a7650, 0x8a6440][i % 2], (x + u) / 2, (h0 + h1) / 2 + y, (z + v) / 2, { rx: Math.PI / 2 - Math.atan2(h1 - h0, d), ry: a, order: 'YXZ' })); } }, A = LAND.x + 6, B = LAND.z + 6; rail(-A, -B, A, -B); rail(-A, -B, -A, B); rail(A, -B, A, B); rail(-A, B, A, B);
}
/** The wooden church: a log body, a skirt of shingles round it, three domes one behind the other, each with a cross. */
function church(group, wood, matt) {
    const { x, z, w, d } = CHURCH, base = height(x, z) - 8, logs = surface(boards([26, 30, 27], { seed: 31, wide: 11, worn: 0.6 }), 0.95), roof = surface(shingles(), 0.95), shell = (geo, mat, dx, y, dz, turn = {}) => at(group, geo, mat, x + dx, base + y, z + dz, turn);
    for (const [dz, s, h] of [[-62, 58, 84], [0, 84, 100], [62, 58, 84]]) {
        shell(slab(s, h, s), logs, 0, h / 2, dz); const skirt = new THREE.CylinderGeometry(s * 0.62, s * 0.98, 16, 4, 1, true).rotateY(Math.PI / 4), low = new THREE.CylinderGeometry(s * 0.36, s * 0.78, 30, 4, 1).rotateY(Math.PI / 4); shell(skirt, roof, 0, h * 0.5, dz); shell(low, roof, 0, h + 14, dz); shell(new THREE.CylinderGeometry(s * 0.27, s * 0.27, 24, 8), logs, 0, h + 38, dz);
        const t = inside(matt, x, base + h + 50, z + dz), q = s * 0.36; t(new THREE.LatheGeometry([[0, 0], [q * 0.78, 0], [q * 1.02, q * 0.32], [q, q * 0.66], [q * 0.66, q * 1.12], [q * 0.26, q * 1.42], [q * 0.16, q * 1.7], [0, q * 1.75]].map(p => new THREE.Vector2(...p)), 22), 0x6a5038); t(cyl(1, 1, 20, 6), YELLOW, 0, q * 1.75 + 9, 0); t(cushion(12, 1.8, 1.8, 0.5), YELLOW, 0, q * 1.75 + 13, 0); t(cushion(7, 1.6, 1.6, 0.5), YELLOW, 0, q * 1.75 + 7, 0, { rz: 0.35 });
    }
    const t = inside(matt, x, base, z - d / 2 - 2); t(cushion(26, 46, 4, 1), 0x4a3020, 0, 25, 0); t(cushion(34, 5, 5, 1), OLD, 0, 50, 0); for (const s of [-1, 1]) wood.push(put(cyl(3, 3.6, 46, 8), OLD, x + s * 26, base + 23, z - d / 2 - 18)); wood.push(put(cushion(w * 0.8, 4, 34, 1), OLD, x, base + 47, z - d / 2 - 12, { rx: 0.3 }));
}
/** Stone crosses as the masters of Brusno cut them, leaning, with lichen; and the pear tree on the oldest kurgan. */
function marks(wood, matt) {
    CROSSES.forEach((o, i) => { const t = on(matt, o.x, o.z, { ry: i * 0.8 + 0.3, rz: [0.05, -0.08, 0.03][i] }); t(cushion(24, 12, 20, 2), 0x8e897c, 0, 4, 0); t(cushion(17, 14, 13, 2), STONE, 0, 16, 0); t(cushion(9, 50, 7, 2), STONE, 0, 46, 0); t(cushion(32, 9, 7, 2), STONE, 0, 56, 0); for (const [a, b] of [[-17, 56], [17, 56], [0, 73]]) t(ball(5.4, 10), STONE, a, b, 0, { sz: 0.62 }); t(cushion(3, 16, 2, 1), 0xc2bcae, 0, 53, 4); t(cushion(11, 2.6, 2, 1), 0xc2bcae, 0, 57, 4); for (let k = 0; k < 5; k++) t(ball(2.6, 7), 0x93a05e, Math.sin(k * 2.2) * 4, 24 + k * 9, 3.4, { sz: 0.2 }); for (let k = 0; k < 7; k++) t(ball(2.8, 7), [0xe03a2a, 0x4a72d8, 0xffffff][k % 3], Math.sin(k) * 13, 10, 9 + Math.cos(k * 2) * 3); });
    const [k] = KURGANS, r = stream(8), y = height(k.x, k.z) - 5; wood.push(put(cyl(4, 9, 60, 10), 0x5a4634, k.x, y + 30, k.z, { rz: 0.1 })); for (const b of [0.4, 2.2, 4.1]) wood.push(put(cyl(2, 4, 44, 7), 0x5a4634, k.x + Math.sin(b) * 12 - 3, y + 68, k.z + Math.cos(b) * 12, { rx: Math.cos(b) * 0.7, rz: -Math.sin(b) * 0.7 })); for (let i = 0; i < 8; i++) { const a = i * 2.4, q = Math.sqrt(i / 8) * 34; crown(matt, r, k.x - 4 + Math.sin(a) * q, y + 96 + r(-10, 16), k.z + Math.cos(a) * q, r(17, 25), [0x6f8f3c, 0x7f9c46, 0x5f8036]); } for (let i = 0; i < 16; i++) { const a = r(0, TAU), q = r(14, 46); matt.push(put(ball(2.6, 7), 0xd8c04a, k.x - 4 + Math.sin(a) * q, y + 90 + r(-16, 22), k.z + Math.cos(a) * q)); }
    // Boulders at the foot of the second, and a wooden signpost by the road
    const [, m] = KURGANS; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = m.x + Math.sin(a) * m.r * 0.92, z = m.z + Math.cos(a) * m.r * 0.92; matt.push(put(new THREE.IcosahedronGeometry(6 + i % 3 * 2, 1), [0x9a958a, 0x847f74, 0xaaa598][i % 3], x, height(x, z) + 2, z, { sy: 0.7, ry: a })); }
}
/** Bare loess on the inside of the gorge, roots that hang out of it. */
function gorge(wood, matt) {
    const r = stream(44), dx = GORGE.b[0] - GORGE.a[0], dz = GORGE.b[1] - GORGE.a[1], l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l; for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const u = 0.04 + i / 15 * 0.94, off = s * (GORGE.off - 27), x = GORGE.a[0] + dx * u + nx * off, z = GORGE.a[1] + dz * u + nz * off, y = height(x, z); matt.push(put(cushion(30, 46, 14, 6, 2), [0xd9b878, 0xcfa964, 0xe2c68c][i % 3], x, y + 8, z, { ry: Math.atan2(nx, nz) + r(-0.2, 0.2), rx: s * -0.32, order: 'YXZ' })); if (i % 3 === 1) for (let k = 0; k < 3; k++) wood.push(put(tube([[0, 0, 0], [r(-6, 6), -14, r(-3, 3)], [r(-9, 9), -34, r(-4, 4)]], 1.3, 8, 5), 0x5f4630, x + r(-10, 10) - nx * s * 8, y + 38, z + r(-10, 10) - nz * s * 8)); }
}
function growth(group) {
    const r = stream(77), P = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = Math.sin(a) * 3.4, z = Math.cos(a) * 3.4, cx = Math.cos(a) * 0.9, cz = -Math.sin(a) * 0.9; P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x * 1.9, 15 + 4 * Math.sin(i * 5), z * 1.9); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const n = 4260, mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, emissive: 0x141c08 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
    const plant = (x, z, big, colors, i) => { mesh.setMatrixAt(k, m.compose(v.set(x, F + height(x, z) - 0.4, z), q.setFromAxisAngle(up, r(0, TAU)), s.setScalar(big))); mesh.setColorAt(k++, c.set(colors[i % colors.length])); };
    for (let i = 0; i < 560; i++) { const o = KURGANS[i % 3], a = r(0, TAU), d = o.r * 1.18 * Math.sqrt(r()); plant(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, r(0.35, 0.75), [0x6d8240, 0x7d8a48, 0x9a9458, 0x5a7234], i); }
    for (let i = 0; i < n - 560; i++) { const x = r(-LAND.x, LAND.x), z = r(-LAND.z, LAND.z); if (z > -330 && z < 440 && Math.abs(x) > 60 || z < -440 && Math.abs(x) < 470 || onRoad(x, z).d < 34) continue; plant(x, z, r(0.7, 1.5), [0x64833a, 0x55752f, 0x788a44, 0x4c6f2d], i); }
    mesh.material.onBeforeCompile = evenLit; mesh.count = k; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh);
}
export function buildRoztocze() {
    const group = new THREE.Group(), wood = [], matt = [], r = stream(61); ground(group); yard(group, wood, matt); church(group, wood, matt); marks(wood, matt); gorge(wood, matt); growth(group); for (const o of TREES) beech(wood, matt, r, o.x, o.z, o.s);
    for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1, north = i % 3 === 0, x = north ? r(-900, 900) : side * r(LAND.x + 160, LAND.x + 560), z = north ? LAND.z + r(160, 460) : r(-500, 1000); beech(wood, matt, r, x, z, r(0.5, 0.85)); } // the woods beyond the fence
    const house = (x, z, s, ry, wall, roof) => { const t = on(matt, x, z, { ry, s }, -10); t(block(190, 100, 130), wall, 0, 50, 0); t(profile([[-80, 0], [80, 0], [0, 76]], 206), roof, 0, 98, 0, { ry: Math.PI / 2 }); for (const q of [-58, 58]) t(block(26, 32, 4), 0x51697a, q, 58, 66); t(block(34, 62, 4), 0x4f7a56, 0, 31, 66); }; house(-1250, 1500, 1.5, 2.6, 0xf4ecd6, 0xa0503e); house(1350, 1250, 1.5, -2.4, 0xf2e2bc, 0x7a4438); house(1150, 1600, 1.4, 3, 0xe8d2a8, 0x934b3b); house(-1500, 700, 1.5, 1.8, 0xf4ecd6, 0x8c4a3a);
    for (const [x, z, a] of [[-560, -290, 0.6], [560, 320, 2.4], [-640, -400, 4]]) { const s = stork(); s.root.position.set(x, F + height(x, z), z); s.root.rotation.y = a; s.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * -1.25; w.rotation.y = (i ? 1 : -1) * 1.2; }); group.add(s.root); }
    for (const [parts, look] of [[wood, { roughness: 0.88 }], [matt, { roughness: 0.93 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 34, 0.8), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    return { group, blades: null };
}
