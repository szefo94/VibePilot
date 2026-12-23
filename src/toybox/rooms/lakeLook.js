/**
 * The lake at grandpa's jetty: a morning on the water, and what lies under it. What moves in the mission is in lakeModels.js;
 * the solids and the measures both follow are in lakeMap.js.
 *
 *   buildLake   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the bed of the lake. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, contactShadows, cushion, cyl, groundShade, inside, noise, put, stream, surface, tube } from '../../world/roomKit.js';
import { LAKE } from './lakeMap.js';
import { dress, surface as water } from './waterKit.js';

const F = groundLevel, TAU = Math.PI * 2, W = LAKE.water, OAK = 0x8a6a48, GREY = 0x9a9080, DARK = 0x2e3238, RED = 0xc93f30, BRASS = 0xd4a64e, WHITE = 0xf1efe6, BLUE = 0x3d78a8, YELLOW = 0xeeb93a, RUST = 0x9a5836, STEEL = 0xb4bdc4, ROPE = 0xd2bf8e;
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** The height of bed and banks: flat where the solids stand, mounds between them, the shore from 860 outwards. */
const height = (x, z) => { const d = Math.pow(Math.abs(x) ** 4 + Math.abs(z * 1.07) ** 4, 0.25) + 60 * (noise(x / 210 + 5, z / 210) - 0.5); return -3 + 12 * noise(x / 90, z / 90 + 3) * noise(x / 260, z / 260) + 372 * ramp(860, 1150, d) + 90 * ramp(1150, 2700, d) * (0.4 + noise(x / 420, z / 420)); };

function land(group) {
    const n = 170, at = u => 3000 * Math.sign(u) * Math.abs(u) ** 1.45, P = [], C = [], U = [], I = [], col = new THREE.Color(), other = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = at(i / n * 2 - 1), z = at(j / n * 2 - 1), y = height(x, z), mud = noise(x / 130 + 2, z / 130); P.push(x, F + y, z); U.push(x / 170, z / 170);
        col.set(0xcdb98a).lerp(other.set(0x7d8658), mud * 0.7); if (y > W - 26) col.lerp(other.set(0xe0cf9e), ramp(W - 26, W, y)); if (y > W + 14) col.lerp(other.set(noise(x / 60, z / 60) > 0.5 ? 0x6f9e4a : 0x86ad54), ramp(W + 14, W + 40, y)); C.push(col.r, col.g, col.b);
        if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const grain = canvasTexture(256, 256, (ctx, w, h) => { const r = stream(4); ctx.fillStyle = '#f4f2ec'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { ctx.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '70,60,40'},${r(0.05, 0.22)})`; ctx.fillRect(r(0, w), r(0, h), r(1, 3), r(1, 3)); } for (let i = 0; i < 9; i++) { ctx.strokeStyle = 'rgba(90,75,45,0.10)'; ctx.lineWidth = 5; ctx.beginPath(); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, 14 + i * 28 + 5 * Math.sin(x / w * TAU * 2 + i)); ctx.stroke(); } }, [1, 1]);
    const m = Object.assign(surface(grain, 1), { vertexColors: true }), mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; group.add(mesh);
}

function jetty(wood, matt, shiny) {
    const r = stream(7); for (let i = 0; i < 40; i++) wood.push(put(cushion(220 + r(-7, 7), 9, 17.4, 2.4), [GREY, 0xa89c88, 0x8b8272][i % 3], r(-4, 4), 381, -378 - i * 19.6, { ry: r(-0.012, 0.012), rz: r(-0.006, 0.006) }));
    for (const x of [-84, 0, 84]) wood.push(put(cushion(12, 11, 780, 3), 0x7a6c56, x, 370, -760));
    for (const z of LAKE.posts) for (const s of [-1, 1]) { wood.push(put(cyl(15, 17, 388, 18), 0x7d6f58, s * 92, 192, z), put(cyl(16.5, 16.5, 5, 18), 0x5d5140, s * 92, 386, z)); for (let i = 0; i < 7; i++) matt.push(put(ball(9, 8), [0x5f7a3a, 0x4a6a34][i % 2], s * 92 + Math.sin(i * 2.1) * 14, 290 + r(-60, 34), z + Math.cos(i * 2.1) * 14, { sx: 0.7, sy: 1.6, sz: 0.7 })); for (let i = 0; i < 9; i++) shiny.push(put(ball(4.4, 8), 0x3a3d52, s * 92 + Math.sin(i * 1.3) * 16, r(20, 190), z + Math.cos(i * 1.3) * 16, { sy: 1.5 })); }
    // The ladder a swimmer would take, a cleat with its rope, grandpa's stool, his bait, his thermos, his hat
    for (const s of [-1, 1]) shiny.push(put(tube([[-60 + s * 20, 392, -384], [-60 + s * 20, 424, -372], [-60 + s * 20, 410, -358], [-60 + s * 20, 120, -356]], 3.2, 30, 9), STEEL, 0, 0, 0)); for (let i = 0; i < 8; i++) shiny.push(put(cyl(2.6, 2.6, 40, 9), STEEL, -60, 140 + i * 33, -356, { rz: Math.PI / 2 }));
    shiny.push(put(cushion(34, 6, 9, 2.6), DARK, 92, 395, -470), put(cyl(4, 5, 10, 12), DARK, 92, 389, -470)); matt.push(put(tube([[92, 393, -470], [104, 384, -452], [122, 350, -430], [150, 335, -400]], 2.4, 24, 8), ROPE, 0, 0, 0)); for (let i = 0; i < 3; i++) matt.push(put(new THREE.TorusGeometry(16 - i * 1.5, 2.6, 8, 26), ROPE, 74, 389 + i * 4, -505, { rx: Math.PI / 2 }));
    let t = inside(wood, 10, 386, -640, { ry: 0.3 }); t(cyl(38, 36, 7, 28), 0xb98d58, 0, 60, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; t(cyl(4, 5, 60, 10), OAK, Math.sin(a) * 26, 29, Math.cos(a) * 26, { rx: Math.cos(a) * -0.16, rz: Math.sin(a) * 0.16 }); }
    t = inside(matt, 10, 453, -640, { ry: 0.6 }); t(lathe([[0, 22], [18, 21], [22, 6], [23, 2], [44, -1], [44, 0], [22, 4], [0, 6]], 32), 0xd8c27e); t(cyl(23.4, 23.4, 6, 30), 0x7a3a2c, 0, 6, 0); matt.push(put(profile([[0, 0], [5, 0], [3, 22], [0, 28]], 0.6), 0x4a8ab0, 33, 458, -632, { rz: -0.5 }));
    t = inside(shiny, -66, 386, -600, { ry: 0.4 }); t(cyl(17, 13, 32, 26), BLUE, 0, 17, 0); t(new THREE.TorusGeometry(17, 1.6, 8, 30), STEEL, 0, 33, 0, { rx: Math.PI / 2 }); t(new THREE.TorusGeometry(18, 1.2, 8, 24, Math.PI), STEEL, 0, 32, 0, { rx: 0.7 }); t(cyl(15, 15, 1, 24), 0x4a3324, 0, 27, 0); for (let i = 0; i < 5; i++) t(tube([[-8 + i * 4, 27, -4], [-6 + i * 4, 33, i], [i * 3, 29, 6]], 1.3, 8, 7), 0xd98a86);
    t = inside(shiny, 78, 386, -700, { ry: -0.5 }); t(cyl(11, 11, 46, 24), 0x3f7a58, 0, 24, 0); t(cyl(9, 10, 12, 24), RED, 0, 53, 0); t(cyl(11.4, 11.4, 3, 24), STEEL, 0, 44, 0); t(cyl(8, 6, 11, 20), RED, 30, 6, 10);
    t = inside(shiny, -58, 386, -760, { ry: -0.25 }); t(cushion(66, 24, 34, 4), RED, 0, 13, 0); t(cushion(66, 5, 34, 3), 0xa83228, 0, 28, 0); t(cushion(12, 7, 3, 1.4), BRASS, 0, 21, 18); t(tube([[-14, 31, 0], [-12, 40, 0], [12, 40, 0], [14, 31, 0]], 2.2, 14, 8), DARK);
    // His rod: on its stand, bent over the deepest part; the reel is among the moving things
    const [rx, ry, rz] = LAKE.rod.foot, [tx, ty, tz] = LAKE.rod.tip, at = k => [rx + (tx - rx) * k, ry + 34 + (ty - ry - 34) * (1 - (1 - k) ** 1.7), rz + (tz - rz) * k]; for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6; matt.push(put(tube([at(a), at((a + b) / 2), at(b)], 5.4 - i * 0.7, 10, 10), i < 1 ? 0x2c2a2a : i % 2 ? 0x7a3f22 : 0x8d4c2a, 0, 0, 0)); const q = at(b); shiny.push(put(new THREE.TorusGeometry(7 - i * 0.6, 1.2, 8, 18), STEEL, q[0], q[1] - 6 + i * 0.4, q[2], { rx: 0.7 })); }
    for (const s of [-1, 1]) shiny.push(put(tube([[rx + s * 26, 386, rz - 16], [rx + s * 4, 418, rz]], 3, 4, 8), STEEL, 0, 0, 0)); shiny.push(put(cyl(3.4, 3.4, 40, 10), STEEL, rx, 404, rz + 14, { rx: -0.3 }), put(new THREE.TorusGeometry(9, 2.6, 8, 20, Math.PI), DARK, rx, 420, rz + 4, { rz: Math.PI }));
}

function boats(wood, matt, shiny) {
    // The rowing boat: planks in a curve, ribs, two benches, an oar, a puddle with a tin mug in it
    const [bx, bz] = LAKE.rowboat, plank = (k, y0, y1, c) => { for (const s of [-1, 1]) { const pts = Array.from({ length: 9 }, (_, i) => { const v = i / 8 * 2 - 1; return [bx + s * (59 - 24 * (1 - k)) * (1 - Math.abs(v) ** 3.2 * 0.75), (y0 + y1) / 2 + 9 * v * v, bz + v * 124]; }); matt.push(put(tube(pts, (y1 - y0) / 2, 30, 8), c, 0, 0, 0)); } };
    for (let i = 0; i < 6; i++) plank(i / 5, 306 + i * 9.4, 317 + i * 9.4, i === 5 ? WHITE : i % 2 ? 0x4f8a86 : 0x5a9691); wood.push(put(cushion(74, 7, 226, 3), OAK, bx, 309, bz)); for (const s of [-1, 1]) wood.push(put(cushion(48, 56, 8, 3), 0x5a9691, bx, 335, bz + s * 112, { rx: s * 0.2 }));
    for (const z of [-48, 40]) wood.push(put(cushion(104, 6, 26, 2), 0xb98d58, bx, 346, bz + z)); for (let i = 0; i < 6; i++) wood.push(put(cushion(78, 4, 6, 1.6), 0x6f5236, bx, 314, bz - 80 + i * 32));
    wood.push(put(tube([[bx + 10, 352, bz - 96], [bx + 34, 366, bz + 10], [bx + 56, 372, bz + 90]], 3.4, 12, 10), 0xd9b98a, 0, 0, 0), put(cushion(18, 3, 56, 1.4), 0xd9b98a, bx + 62, 373, bz + 116, { ry: 0.2, rx: -0.04 })); shiny.push(put(cyl(7, 6, 11, 18), RED, bx - 14, 321, bz + 4, { rz: 0.4 })); for (const s of [-1, 1]) shiny.push(put(new THREE.TorusGeometry(5, 1.4, 8, 16, Math.PI * 1.5), BRASS, bx + s * 58, 376, bz + 14));
    shiny.push(put(tube([[bx, 340, bz + 122], [bx + 10, 200, bz + 150], [bx + 26, 6, bz + 170]], 1.8, 20, 7), STEEL, 0, 0, 0)); const t = inside(shiny, bx + 28, 4, bz + 176, { rz: 0.9, ry: 0.4 }); t(cyl(3.6, 4.4, 62, 12), 0x5a5f66, 0, 30, 0); t(tube([[-30, 18, 0], [-18, 2, 0], [0, -3, 0], [18, 2, 0], [30, 18, 0]], 4, 20, 9), 0x5a5f66); t(new THREE.TorusGeometry(7, 2, 8, 18), 0x5a5f66, 0, 66, 0);
}

function junk(wood, matt, shiny) {
    // What has gone overboard in forty years
    let [x, z] = LAKE.boot, t = inside(matt, x, 4, z, { ry: 0.2, rx: -0.06 }); t(cushion(38, 26, 84, 11, 4), 0x51603a, 0, 14, 6); t(cushion(42, 7, 92, 3), 0x33301f, 0, 3, 6); t(lathe([[20, 0], [22, 20], [21, 62], [24, 66], [21, 67], [18, 60], [18, 10]], 26), 0x586a40, 0, 18, -24); t(cushion(9, 26, 3, 1), 0xb5a86a, 0, 74, -48);
    [x, z] = LAKE.tyre; matt.push(put(new THREE.TorusGeometry(46, 17, 16, 44), 0x2f3236, x, 13, z, { rx: Math.PI / 2 })); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; matt.push(put(cushion(8, 5, 16, 1.6), 0x24262a, x + Math.sin(a) * 61, 14, z + Math.cos(a) * 61, { ry: a })); }
    [x, z] = LAKE.barrel; t = inside(wood, x, 48, z + 75, { ry: 0 }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; t(cushion(16.4, 6, 108, 2, 2), [0x7a5a3a, 0x86643f, 0x6c5034][i % 3], Math.sin(a) * 42, Math.cos(a) * 42, 0, { rz: -a }); } t(cyl(40, 40, 5, 28), 0x5f4630, 0, 0, 50, { rx: Math.PI / 2 }); for (const k of [-44, -16, 16, 44]) { const o = inside(shiny, x, 48, z + 75); o(new THREE.TorusGeometry(46, 2.4, 6, 36), RUST, 0, 0, k); }
    [x, z] = LAKE.can; t = inside(shiny, x, 0, z, { rz: 0.1 }); t(cyl(33, 33, 82, 28), 0xc9a03a, 0, 42, 0); t(cyl(33.6, 33.6, 40, 28), RED, 0, 40, 0); for (const y of [2, 82]) t(new THREE.TorusGeometry(33, 2, 8, 30), STEEL, 0, y, 0, { rx: Math.PI / 2 }); t(cyl(31, 31, 1.4, 26), STEEL, 0, 104, -28, { rx: 1.2 });
    [x, z] = LAKE.bottle; t = inside(shiny, x, 13, z, { rz: Math.PI / 2 - 0.1, ry: 0.7 }); t(lathe([[0, -44], [14, -44], [15, -40], [15, 8], [6, 26], [5.4, 44], [7, 45], [7, 48], [4, 48]], 24), 0x5f9a6a); t(cushion(17, 26, 30.6, 5), 0xe9dcb0, 0, -16, 0);
    [x, z] = LAKE.log; t = inside(wood, x, 26, z, { ry: 0.5 }); t(new THREE.CylinderGeometry(24, 28, 336, 18, 10).rotateZ(Math.PI / 2), 0x5b4a36); t(cyl(7, 11, 54, 12), 0x5b4a36, 40, 30, 14, { rx: 0.5 }); t(cyl(5, 8, 40, 12), 0x5b4a36, -70, 26, -16, { rx: -0.7 }); for (let i = 0; i < 12; i++) { const o = inside(matt, x, 26, z, { ry: 0.5 }); o(ball(12, 10), [0x5f7a3a, 0x6f8a42][i % 2], -150 + i * 27, 21, Math.sin(i * 3) * 12, { sy: 0.4 }); }
    // The front wheel of somebody's bicycle, a teapot lid, keys: all of it half sunk in
    t = inside(shiny, -380, 60, -120, { ry: 0.9, rx: 0.25 }); t(new THREE.TorusGeometry(66, 3, 8, 48), 0x7a858c); t(new THREE.TorusGeometry(70, 5, 8, 48), DARK); t(cyl(5, 5, 18, 14), STEEL, 0, 0, 0, { rx: Math.PI / 2 }); for (let i = 0; i < 18; i++) t(cyl(0.7, 0.7, 64, 5), STEEL, Math.sin(i / 18 * TAU) * 33, Math.cos(i / 18 * TAU) * 33, 0, { rz: -i / 18 * TAU });
    t = inside(shiny, 120, 4, 200, { ry: 1 }); t(new THREE.TorusGeometry(11, 1.4, 8, 24), STEEL, 0, 1, 0, { rx: Math.PI / 2 }); t(cushion(8, 2.4, 34, 1), BRASS, 14, 1, 20, { ry: 0.6 }); t(cushion(7, 2.4, 28, 1), STEEL, -4, 1, 24, { ry: -0.3 });
    LAKE.rocks.forEach(([rx, rz, r, h], i) => { const g = new THREE.IcosahedronGeometry(r, 4), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const s = 0.9 + 0.12 * noise(P.getX(k) / 20 + i * 9, P.getY(k) / 20 + P.getZ(k) / 24); P.setXYZ(k, P.getX(k) * s, P.getY(k) * s, P.getZ(k) * s); } g.computeVertexNormals(); matt.push(put(g, [0x7d8079, 0x8a8778, 0x74786e][i % 3], rx, h - r, rz)); for (let k = 0; k < 9; k++) matt.push(put(ball(15, 10), 0x5f7a3a, rx + Math.sin(k * 2.4) * r * 0.62, h - r + r * 0.74, rz + Math.cos(k * 2.4) * r * 0.62, { sy: 0.4 })); });
    const q = stream(21); for (let i = 0; i < 260; i++) matt.push(put(new THREE.IcosahedronGeometry(q(4, 15), 1), [0x8f8c80, 0x767a72, 0xa39a80, 0x6b7066][i % 4], q(-840, 840), q(-1, 4), q(-800, 800), { sy: q(0.45, 0.8), ry: q(0, 3) }));
}

function plants(matt, group) {
    const r = stream(31), clear = (x, z, m) => [LAKE.parts[0], LAKE.parts[1], LAKE.parts[2]].some(q => Math.hypot(q[0] - x, q[2] - z) < m) || (Math.abs(x) < 130 && z < -280) || Math.hypot(x, z + 120) < 90;
    // Pondweed in stands: ribbons that lean with the current
    for (let k = 0; k < 34; k++) { const cx = r(-800, 800), cz = r(-740, 740); if (clear(cx, cz, 110)) continue; const tall = r(70, 235); for (let i = 0; i < 13; i++) { const x = cx + r(-46, 46), z = cz + r(-46, 46), h = tall * r(0.6, 1.1), a = r(0, TAU), w = r(4, 8), pts = []; for (const s of [-1, 1]) for (let j = 0; j <= 7; j++) { const v = (s < 0 ? j : 7 - j) / 7; pts.push([s * w * (1 - v * 0.8) + 12 * Math.sin(v * 5 + i), v * h]); } matt.push(put(profile(pts, 0.6), [0x4f7f3c, 0x6b9444, 0x3f6d42, 0x86a04a][(i + k) % 4], x, 0, z, { ry: a, rx: 0.1 })); } }
    // Reeds and cattails: along the shore, in the shallows, and round the islets
    const blade = new THREE.InstancedMesh(profile([[-2.6, 0], [2.6, 0], [1.6, 0.6], [0.2, 1], [-1.4, 0.6]], 0.5), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), 2600), m = new THREE.Matrix4(), c = new THREE.Color(); let n = 0;
    const clump = (cx, cz, w, count, foot) => { for (let i = 0; i < count && n < 2600; i++) { const x = cx + r(-w, w), z = cz + r(-w, w), y = foot(x, z), h = W - y + r(60, 150); m.compose(new THREE.Vector3(x, F + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r(-0.1, 0.1), r(0, TAU), r(-0.1, 0.1))), new THREE.Vector3(1, h, 1)); blade.setMatrixAt(n, m); blade.setColorAt(n++, c.set([0x7fa24a, 0x94ad55, 0x6a8f42, 0xb3ae62][i % 4])); if (i % 9 === 0) { const t = inside(matt, x + 4, y, z, { rz: r(-0.06, 0.06) }); t(cyl(1.3, 1.8, h + 24, 7), 0x7a9448, 0, (h + 24) / 2, 0); t(cushion(9, 32, 9, 4), 0x6b4526, 0, h + 14, 0); } } };
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + r(-0.05, 0.05), x = Math.sin(a), z = Math.cos(a), k = 885 / Math.pow(x ** 4 + (z * 1.07) ** 4, 0.25); if (z < -0.5 && Math.abs(x) < 0.45) continue; clump(x * k, z * k, 44, 52, height); }
    for (const [x, z, q] of LAKE.islets) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; clump(x + Math.sin(a) * q * 0.62, z + Math.cos(a) * q * 0.62, 18, 24, () => W + 14); }
    blade.count = n; blade.frustumCulled = false; group.add(blade);
    LAKE.islets.forEach(([x, z, q], k) => { const g = new THREE.SphereGeometry(q, 40, 26), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const s = 0.95 + 0.08 * noise(P.getX(i) / 18 + k * 7, P.getZ(i) / 18 + P.getY(i) / 30); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s, P.getZ(i) * s); } g.computeVertexNormals(); matt.push(put(g, 0x7f9a48, x, W - q * 0.62, z), put(cyl(q * 0.93, q * 1.02, W - q * 0.55, 30), 0x8a7c58, x, (W - q * 0.55) / 2, z)); });
    // Water lilies: leaves with a notch, some in flower, each on its stalk
    for (let i = 0; i < 64; i++) { const [cx, cz] = [[-600, 230], [470, -300], [-140, 330], [560, 260], [-560, -330]][i % 5], x = cx + r(-120, 120), z = cz + r(-110, 110), q = r(16, 34); matt.push(put(new THREE.CylinderGeometry(q, q * 0.94, 1.6, 26, 1, false, 0.25, TAU - 0.5), [0x4f8f45, 0x5f9f4c, 0x3f7f42][i % 3], x, W + 3.4, z, { ry: r(0, TAU) }), put(tube([[x, W + 2, z], [x + 14, W * 0.6, z - 10], [x + r(-30, 30), 0, z + r(-30, 30)]], 1, 10, 5), 0x6f7f44, 0, 0, 0)); if (i % 4 === 0) { for (let j = 0; j < 14; j++) { const a = j / 14 * TAU, s = j % 2; matt.push(put(ball(5.5, 10), s ? 0xfbf0f4 : 0xf3b9cc, x + Math.sin(a) * (s ? 5 : 9), W + 9 + s * 3, z + Math.cos(a) * (s ? 5 : 9), { sx: 0.6, sy: 1.5, sz: 0.4, ry: a, rx: s ? 0.35 : 0.75, order: 'YXZ' })); } matt.push(put(ball(3.6, 10), YELLOW, x, W + 11, z)); } }
}

function beyond(wood, matt) {
    // Birches and pines on the banks, grandpa's hut with its porch, bushes, stones on the beach
    const r = stream(44), bush = (x, z, k, c) => { const g = new THREE.SphereGeometry(k, 16, 11), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const s = 0.82 + 0.36 * noise(P.getX(i) / k * 3 + x, P.getY(i) / k * 3 + P.getZ(i) / k * 2 + z); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s, P.getZ(i) * s); } g.computeVertexNormals(); return p => matt.push(put(g, c, x, p, z)); };
    for (let i = 0; i < 74; i++) { const a = i / 74 * TAU + r(-0.03, 0.03), d = r(1330, 2350), x = Math.sin(a) * d, z = Math.cos(a) * d, y = height(x, z); if (z < -1000 && Math.abs(x) < 330) continue;
        if (i % 3) { const h = r(420, 700); wood.push(put(cyl(9, 15, h, 9), 0xe9e6da, x, y + h / 2, z, { rz: r(-0.05, 0.05) })); for (let k = 0; k < 4; k++) bush(x + r(-60, 60), z + r(-60, 60), r(80, 130), [0x7fae4c, 0x92b958, 0x6b9c46][k % 3])(y + h * (0.62 + k * 0.14)); }
        else { const h = r(560, 860); wood.push(put(cyl(10, 18, h * 0.5, 9), 0x7a5a42, x, y + h * 0.25, z)); for (let k = 0; k < 5; k++) matt.push(put(new THREE.ConeGeometry(150 - k * 25, 210, 13), [0x3a6b45, 0x447a4c][k % 2], x, y + h * (0.3 + k * 0.15), z, { ry: k })); } }
    for (let i = 0; i < 50; i++) { const a = r(0, TAU), d = r(1200, 1380), x = Math.sin(a) * d, z = Math.cos(a) * d; if (z < -900 && Math.abs(x) < 330) continue; bush(x, z, r(36, 74), [0x5f8f45, 0x74a04e, 0x4f7f42][i % 3])(height(x, z) + 16); }
    const y = height(0, -1500) - 6; let t = inside(wood, 90, y, -1560, { ry: 0.12 }); for (let i = 0; i < 9; i++) t(cushion(520, 32, 14, 8), [0x8f5f3a, 0x845634][i % 2], 0, 18 + i * 31, 170); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) t(cushion(14, 32, 340, 8), [0x845634, 0x8f5f3a][i % 2], s * 256, 18 + i * 31, 0);
    t = inside(matt, 90, y, -1560, { ry: 0.12 }); t(profile([[-300, 0], [300, 0], [0, 190]], 400), 0x7a3f34, 0, 288, 0); t(cushion(96, 190, 10, 4), 0x3f6d62, -110, 96, 180); t(ball(6, 10), BRASS, -76, 96, 188); t(cushion(130, 100, 8, 4), WHITE, 110, 160, 178); t(cushion(112, 82, 10, 3), 0xffdf9a, 110, 160, 179); for (const q of [-1, 1]) t(cushion(8, 84, 12, 2), WHITE, 110 + q * 18, 160, 181); t(cushion(56, 150, 56, 5), 0x9a5a48, 150, 430, -60);
}

export function buildLake(arena) {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; land(group); jetty(wood, matt, shiny); boats(wood, matt, shiny); junk(wood, matt, shiny); plants(matt, group); beyond(wood, matt);
    for (const [parts, look] of [[wood, { roughness: 0.82 }], [matt, { roughness: 0.92 }], [shiny, { roughness: 0.3, metalness: 0.15 }]]) { const m = new THREE.Mesh(groundShade(bake(parts)), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    group.add(contactShadows(arena.solids.filter(s => ['tyre', 'can', 'log', 'boot'].includes(s.id))));
    dress(group); group.add(water({ y: F + W }));
    return { group, blades: null };
}
