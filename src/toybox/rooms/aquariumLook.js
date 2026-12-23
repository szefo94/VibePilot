/**
 * The aquarium from inside: painted gravel, a castle, a treasure chest, a tin diver, a jug, driftwood, plants, the printed reef on the
 * back, and the pipes that keep it alive. What moves in the mission is in aquariumModels.js; the solids and the measures both follow
 * are in aquariumMap.js, the living room beyond the glass in aquariumHome.js.
 *
 *   buildAquarium   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   hoseCurve()     the air hose's way as a curve
 *
 * Every y is measured from the gravel. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, contactShadows, cushion, cyl, groundShade, inside, noise, put, stream, surface, tube } from '../../world/roomKit.js';
import { buildHome } from './aquariumHome.js';
import { AQUA } from './aquariumMap.js';
import { TAU } from './spaceKit.js';
import { dress, surface as water } from './waterKit.js';

const F = groundLevel, { x: X, z: Z, water: W } = AQUA;
const STONE = 0xa99c82, STONE2 = 0x8f8269, ROOF = 0xc7503c, DARK = 0x33302c, BRASS = 0xd9a441, WOOD = 0x8a4f2a, WOOD2 = 0x74401f, ROCK = 0x8d8479, ROCK2 = 0x756d66, MOSS = 0x5f9a3c, STEEL = 0xb4bfc8, WHITE = 0xf4f0e4, RED = 0xd8402f, GREENS = [0x4fa23e, 0x6cbc48, 0x3d8a4a, 0x8acb52];
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, t, seg = 28) => new THREE.TorusGeometry(r, t, 8, seg), flat = { rx: Math.PI / 2 };
const lumpy = (g, k, f, seed) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const s = 1 - k / 2 + k * noise(P.getX(i) * f + seed, P.getY(i) * f * 0.8 + P.getZ(i) * f + seed); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s, P.getZ(i) * s); } g.computeVertexNormals(); return g; };

export const hoseCurve = () => new THREE.CatmullRomCurve3(AQUA.hose.map(([x, y, z]) => new THREE.Vector3(x, F + y, z)), false, 'centripetal');

function gravel(group, matt) {
    const n = 110, m = 66, P = [], C = [], U = [], I = [], a = new THREE.Color(), b = new THREE.Color();
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * X, z = (j / m * 2 - 1) * Z, edge = Math.max(Math.abs(x) / X, Math.abs(z) / Z); P.push(x, F - 3 + 9 * noise(x / 90, z / 90 + 4) + 14 * Math.max(0, edge - 0.82) / 0.18, z); U.push(x / 270, z / 270); a.set(0xffffff).lerp(b.set(0xd8e4d8), noise(x / 140, z / 140 + 9)); C.push(a.r, a.g, a.b); if (i < n && j < m) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const TINTS = ['#c9bfa6', '#bba982', '#5a9fb4', '#c88494', '#cfae52', '#86ab6c', '#dcd8cc', '#a08d6c'];
    const stones = canvasTexture(1024, 1024, (ctx, w, h) => { const r = stream(12); ctx.fillStyle = '#998a6e'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = r(0, w), y = r(0, h), q = r(7, 15), t = r(0, 3), c = TINTS[Math.floor(r(0, 1) ** 1.6 * TINTS.length)]; for (const ox of x < 16 ? [0, w] : x > w - 16 ? [0, -w] : [0]) for (const oy of y < 16 ? [0, h] : y > h - 16 ? [0, -h] : [0]) { ctx.fillStyle = 'rgba(70,55,35,0.45)'; ctx.beginPath(); ctx.ellipse(x + ox + 1.6, y + oy + 2.4, q, q * 0.76, t, 0, TAU); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + ox, y + oy, q, q * 0.76, t, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(x + ox - q * 0.28, y + oy - q * 0.28, q * 0.34, q * 0.2, t, 0, TAU); ctx.fill(); } } }, [1, 1]);
    const mesh = new THREE.Mesh(g, Object.assign(surface(stones, 0.75), { vertexColors: true })); mesh.receiveShadow = true; group.add(mesh);
    const r = stream(4); for (let i = 0; i < 210; i++) { const x = r(-X + 16, X - 16), z = r(-Z + 16, Z - 16); matt.push(put(new THREE.IcosahedronGeometry(r(4, 11), 2), TINTS[Math.floor(r(0, 8))], x, r(1, 6), z, { sy: r(0.55, 0.85), ry: r(0, 3), rz: r(-0.3, 0.3) })); }
}

function castleOf(matt, shiny) {
    const [cx, cz] = AQUA.castle, r = stream(33); let t = inside(matt, cx, 0, cz);
    t(cushion(262, 150, 242, 4), STONE, -4, 75, 1); t(lumpy(new THREE.SphereGeometry(1, 34, 18), 0.1, 2, 3), ROCK, 0, -6, 0, { sx: 205, sy: 34, sz: 196 });
    // Blocks that stand out of the walls, crenels, windows with light behind them
    for (let i = 0; i < 90; i++) { const side = i % 4, u = r(-0.46, 0.46), y = 14 + Math.floor(r(0, 9)) * 15, w = r(18, 30); if (side === 0 && Math.abs(u * 242) < 66 && y < 150) continue; const [x, z, ry] = [[127, u * 242, Math.PI / 2], [-135, u * 242, Math.PI / 2], [u * 262, 122, 0], [u * 262, -120, 0]][side]; t(cushion(w, 11, 5, 2), i % 3 ? STONE2 : 0xbfb396, x, y, z, { ry }); }
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) t(cushion(17, 22, 14, 2.4), STONE2, -112 + i * 27, 160, 1 + s * 114); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) t(cushion(14, 22, 17, 2.4), STONE2, -4 + s * 124, 160, -94 + i * 27);
    const gz = AQUA.gate[2] - cz; t(cushion(5, 112, 90, 2), 0x1e1a16, 126, 52, gz); t(cyl(45, 45, 5, 30), 0x1e1a16, 126, 106, gz, { rz: Math.PI / 2 }); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; t(cushion(12, 17, 14, 3), i % 2 ? STONE2 : 0xbfb396, 128, 106 + Math.sin(a) * 50, gz + Math.cos(a) * 50, { rx: a }); } for (const s of [-1, 1]) for (let y = 10; y < 104; y += 19) t(cushion(12, 16, 15, 3), y % 2 ? STONE2 : 0xbfb396, 128, y, gz + s * 50);
    t(cushion(40, 38, 128, 6), 0xbfb396, 150, 131, gz); for (const s of [-1, 1]) t(cushion(26, 16, 18, 4), STONE2, 143, 104, gz + s * 54);
    for (const [x, y, z] of AQUA.locks) shiny.push(put(lathe([[0, -1], [13, 0], [16.5, 6], [13.5, 7], [0, 3]], 26), BRASS, x - 5, y, z, { rz: -Math.PI / 2 }));
    AQUA.towers.forEach(([x, z, q, h], i) => {
        t = inside(matt, x, 0, z); t(lathe([[q * 1.12, 0], [q * 1.02, 20], [q * 0.98, h - 34], [q * 1.12, h - 22], [q * 1.12, h], [q * 0.86, h], [q * 0.86, h - 8], [0, h - 8]], 40), i % 2 ? STONE : 0xb3a68b);
        for (let k = 0; k < 9; k++) t(cushion(13, 18, 9, 2.2), STONE2, Math.sin(k / 9 * TAU) * q, h + 7, Math.cos(k / 9 * TAU) * q, { ry: k / 9 * TAU }); for (let k = 0; k < Math.floor(h / 9); k++) { const a = r(0, TAU), y = r(14, h - 44); t(cushion(17, 10, 5, 2), k % 3 ? STONE2 : 0xc2b69a, Math.sin(a) * q * 1, y, Math.cos(a) * q * 1, { ry: a }); }
        for (let k = 0; k < 4; k++) { const a = k * 1.7 + i, y = h * (0.42 + 0.14 * k) - 20; if (y > h - 46) continue; t(cushion(13, 27, 5, 5), 0x3a3026, Math.sin(a) * q * 0.99, y, Math.cos(a) * q * 0.99, { ry: a }); shiny.push(put(cushion(8, 21, 5, 3.6), 0xffd987, x + Math.sin(a) * q * 1.01, y, z + Math.cos(a) * q * 1.01, { ry: a })); }
        if (i) { const s = q * 1.05; for (let k = 0; k < 5; k++) t(cyl(2.6, 2.6, 44, 8), WOOD2, Math.sin(k / 5 * TAU) * q * 0.7, h + 24, Math.cos(k / 5 * TAU) * q * 0.7); t(new THREE.ConeGeometry(s * 1.16, s * 1.9, 32), ROOF, 0, h + 44 + s * 0.95, 0); for (let k = 1; k < 5; k++) t(ring(s * 1.16 * (1 - k / 5.4), 2, 32), 0xa93e2e, 0, h + 44 + s * 1.9 * k / 5.4, 0, flat); shiny.push(put(cyl(1.6, 1.6, 40, 8), BRASS, x, h + 44 + s * 1.9 + 14, z), put(profile([[0, 0], [30, 8], [0, 17]], 2, 0.6), [RED, 0x3f86d6, 0xf2b82c][i - 1], x + 1, h + 44 + s * 1.9 + 15, z)); }
        for (let k = 0; k < 6; k++) { const a = r(0, TAU); t(lumpy(new THREE.SphereGeometry(r(7, 13), 12, 9), 0.4, 0.2, k), MOSS, Math.sin(a) * q, r(4, h * 0.5), Math.cos(a) * q, { sy: 0.6 }); }
    });
}

function things(matt, shiny) {
    const r = stream(8);
    // The treasure chest, whose lid the air lifts; coins and beads in it
    let [x, z] = AQUA.chest, t = inside(shiny, x, 0, z); t(cushion(104, 42, 66, 3), WOOD, 0, 21, 0); for (const y of [10, 24, 38]) t(cushion(105.4, 1.6, 67.4, 0.6), WOOD2, 0, y, 0); for (const u of [-44, 0, 44]) t(cushion(9, 44, 69, 2), BRASS, u, 21, 0); t(cushion(20, 20, 5, 3), BRASS, 0, 33, 34); t(ball(4, 12), DARK, 0, 34, 37); for (let i = 0; i < 46; i++) t(cyl(6, 6, 2, 14), i % 5 ? 0xf2c443 : [RED, 0x3fa8d8, 0x7bd06a][i % 3], r(-42, 42), 42 + r(0, 5), r(-26, 26), { rx: r(-0.6, 0.6), rz: r(-0.6, 0.6) });
    for (let i = 0; i < 12; i++) t(cyl(6, 6, 2, 14), 0xf2c443, r(-80, 80), 7, r(40, 74), { rx: r(-0.5, 0.5), rz: r(-0.5, 0.5) });
    // The cave: two boulders and a slab
    [x, z] = AQUA.cave; matt.push(put(lumpy(new THREE.SphereGeometry(64, 40, 26), 0.14, 0.03, 2), ROCK, x - 98, 26, z), put(lumpy(new THREE.SphereGeometry(66, 40, 26), 0.14, 0.03, 9), ROCK2, x + 98, 22, z + 6), put(lumpy(cushion(256, 42, 122, 16, 4), 0.1, 0.02, 5), ROCK, x, 104, z)); for (let i = 0; i < 26; i++) matt.push(put(lumpy(new THREE.SphereGeometry(r(6, 13), 12, 8), 0.5, 0.2, i), GREENS[i % 4], x + r(-118, 118), 125, z + r(-52, 52), { sy: 0.6 }));
    // The diver, of tin, with his helmet and his lamp
    [x, z] = AQUA.diver; t = inside(shiny, x, 0, z, { ry: -2.4 }); for (const s of [-1, 1]) { t(cushion(15, 9, 26, 3.4), 0x8a5a30, s * 10, 5, 4); t(cyl(8, 7, 32, 18), 0xd88a3a, s * 9.6, 24, 0); t(tube([[s * 17, 68, 0], [s * 28, 54, 6], [s * 25, 40, 18]], 6, 14, 12), 0xd88a3a); t(ball(6.6, 14), WHITE, s * 25, 38, 20); } t(cushion(37, 38, 24, 9), 0xd88a3a, 0, 56, 0); t(cyl(17, 20, 8, 30), BRASS, 0, 77, 0); t(ball(18.5, 30), BRASS, 0, 93, 0); for (const a of [0, 1.45, -1.45]) { t(ring(8.4, 2.2, 24), 0xf2cc70, Math.sin(a) * 17, 94, Math.cos(a) * 17, { ry: a }); t(ball(7.4, 16), 0xbfe8f0, Math.sin(a) * 14.4, 94, Math.cos(a) * 14.4); } t(cushion(22, 6, 26, 2), STEEL, 0, 36, 0); t(cyl(5, 5, 34, 14), 0xf2b82c, 0, 58, -15); t(tube([[0, 84, -17], [0, 96, -30], [-10, 70, -34], [-6, 52, -20]], 2.4, 20, 8), DARK);
    // The jug, on its side, mended with a yellow glue
    [x, z] = AQUA.jug; t = inside(matt, x, 30, z, { ry: 0.12, rz: Math.PI / 2 - 0.08 }); t(lathe([[0, -68], [16, -66], [30, -38], [33, -8], [26, 24], [13, 42], [13, 58], [19, 66], [15, 67], [10, 56], [10, 40], [0, 36]], 40), 0xc4683c); for (const y of [-20, 6]) t(ring(33, 2, 40), 0xf0d8a8, 0, y, 0, flat); for (const s of [-1, 1]) t(tube([[s * 13, 54, 0], [s * 32, 52, 0], [s * 36, 32, 0], [s * 25, 22, 0]], 4, 16, 9), 0xb45a30); t(tube([[27, -40, 16], [22, -14, 25], [28, 8, 17], [20, 26, 18]], 1.6, 16, 6), 0xf6d470);
    // Driftwood: a root that arches over the hose
    [x, z] = AQUA.root; const wood = (pts, a, n = 40) => { const g = tube(pts, a, n, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 + 0.22 * (noise(P.getX(i) / 9, P.getY(i) / 26 + P.getZ(i) / 9) - 0.5); P.setXYZ(i, P.getX(i), P.getY(i) * (0.98 + 0.02 * k), P.getZ(i) + (k - 1) * 14); } g.computeVertexNormals(); return g; };
    t = inside(matt, x, 0, z); t(wood([[-172, -14, -4], [-150, 34, 0], [-104, 112, 6], [-20, 152, 12], [70, 120, 18], [116, 34, 24], [128, -14, 26]], 24, 60), 0x7a5a3c); t(wood([[-104, 112, 6], [-140, 170, -8], [-128, 230, -26]], 13), 0x86654a); t(wood([[-20, 152, 12], [24, 206, 20], [16, 262, 40]], 11), 0x86654a); t(wood([[70, 120, 18], [130, 150, 0], [168, 142, -26]], 9), 0x6d4f34);
    for (const [q, a, b, c] of [[13, -128, 230, -26], [11, 16, 262, 40], [9, 168, 142, -26]]) t(ball(q, 14), 0xc49a6a, a, b, c);
    for (let i = 0; i < 30; i++) { const a = r(0, Math.PI), q = 108 + r(-6, 22); t(lumpy(new THREE.SphereGeometry(r(7, 13), 12, 9), 0.5, 0.2, i), GREENS[i % 4], -20 - Math.cos(a) * q, 22 + Math.sin(a) * q * 1.18, 12 + r(-14, 14), { sy: 0.6 }); }
    // A toy jet that went down here once: somebody flew it before
    [x, z] = AQUA.jet; t = inside(shiny, x, 14, z, { ry: 0.5, rz: 0.3, rx: 0.1 }); t(lathe([[0, 66], [5, 56], [11, 30], [13, 0], [12, -40], [9, -54], [0, -54]], 26), 0x9aa8b4, 0, 0, 0, { rx: Math.PI / 2 }); t(ball(9, 18), 0x3a5a78, 0, 9, 22, { sz: 2, sy: 0.8 }); for (const s of [-1, 1]) { t(profile([[0, 0], [54, -20], [54, -32], [0, -34]].map(([a, b]) => [s * a, b]), 3, 0.8).rotateX(Math.PI / 2), 0x8896a4, s * 8, 0, 14); t(profile([[0, 0], [16, 22], [4, 24], [-10, 2]].map(([a, b]) => [-a, b]), 2.4, 0.6).rotateY(Math.PI / 2), 0x8896a4, s * 8, 6, -36, { rz: -s * 0.3 }); t(profile([[0, 0], [22, -12], [22, -20], [0, -18]].map(([a, b]) => [s * a, b]), 2.4, 0.6).rotateX(Math.PI / 2), 0x8896a4, s * 7, 0, -36); } for (let i = 0; i < 8; i++) t(ball(5, 9), MOSS, r(-24, 24), 9, r(-40, 30), { sy: 0.5 });
}

function pipes(matt, shiny) {
    // The canister's foot and head; what is between them is glass (aquariumPlay.js). The outlet over the water, the heater, a magnet for the glass
    const { x, z, r: q, y, h } = AQUA.filter; let t = inside(shiny, x, 0, z); t(lathe([[0, 0], [q + 8, 0], [q + 8, 12], [q + 2, 20], [q + 2, y + 6], [0, y + 6]], 44), 0x2f8a6a); t(lathe([[0, y + h - 40], [q + 3, y + h - 40], [q + 3, y + h - 6], [q - 8, y + h + 8], [0, y + h + 8]], 44), 0x2f8a6a); for (let k = 0; k < 4; k++) t(cushion(10, h - 60, 8, 2.4), 0x3aa880, Math.sin(k * TAU / 4 + 0.78) * (q - 1), y + h / 2 - 16, Math.cos(k * TAU / 4 + 0.78) * (q - 1), { ry: k * TAU / 4 + 0.78 }); t(tube([[0, y + h, 0], [0, y + h + 90, 0], [-10, y + h + 170, 0], [-70, y + h + 196, -20], [-110, y + h + 168, -36]], 15, 40, 16), 0x3aa880);
    t = inside(shiny, -250, 0, Z - 22); t(cyl(10, 10, 250, 20), 0xd8e8ec, 0, 300, 0); t(cyl(12, 12, 40, 20), DARK, 0, 442, 0); t(cyl(4, 4, 200, 12), 0xff7a4a, 0, 290, -5); for (const v of [210, 400]) t(cyl(15, 11, 9, 18), DARK, 0, v, 12, flat); t(tube([[0, 460, 0], [4, 560, 4], [0, 700, 10]], 3, 16, 8), DARK);
    t = inside(shiny, -560, 470, -Z + 10); t(cushion(96, 40, 18, 6), 0x3f86d6, 0, 0, 0); t(cushion(84, 30, 6, 2), WHITE, 0, 0, 10); // the magnet that wipes the glass
    const L = AQUA.lamp; t = inside(shiny, 0, L.y, L.z); t(cushion(L.half * 2, 22, 42, 9), WHITE, 0, 15, 0); for (const s of [-1, 1]) t(cushion(30, 30, 46, 8), STEEL, s * L.half, 14, 0);
    // A thermometer that sticks to the glass, and a notice
    const strip = canvasTexture(96, 320, (ctx, w, h2) => { ctx.fillStyle = '#10141c'; ctx.fillRect(0, 0, w, h2); ['#4a6adf', '#3fa0e0', '#36c0a0', '#48d060', '#e0c030', '#e07830'].forEach((c, i) => { ctx.globalAlpha = i === 3 ? 1 : 0.32; ctx.fillStyle = c; ctx.fillRect(12, 282 - i * 46, w - 24, 38); ctx.fillStyle = '#fff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${18 + i * 2}°`, w / 2, 310 - i * 46); }); ctx.globalAlpha = 1; });
    return strip;
}

/** Plants in bunches: ribbons, broad leaves on stalks, red ones, a lawn of short grass along the back. */
function plants(matt) {
    const r = stream(21), taken = (x, z) => Math.hypot(x - AQUA.castle[0], z - AQUA.castle[1]) < 235 || Math.hypot(x - AQUA.cave[0], z - AQUA.cave[1]) < 185 || Math.hypot(x - AQUA.filter.x, z - AQUA.filter.z) < 130 || Math.hypot(x - AQUA.intake[0], z - AQUA.intake[2]) < 120 || Math.hypot(x - AQUA.jug[0], z - AQUA.jug[1]) < 110;
    const leaf = (h, w, bend, tip = 0.2) => { const g = new THREE.PlaneGeometry(1, 1, 2, 9), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i) + 0.5, k = Math.sin(Math.min(1, v * 1.02) * Math.PI * (1 - tip) + tip) ** 0.7; P.setXYZ(i, P.getX(i) * w * k, v * h, bend * v * v + Math.abs(P.getX(i)) * w * 0.4 + h * 0.03 * Math.sin(v * 7 + bend)); } g.computeVertexNormals(); return g; };
    const ribbons = (x, z, n, h) => { for (let i = 0; i < n; i++) matt.push(put(leaf(h * r(0.6, 1.1), r(9, 15), r(-50, 60), 0.05), GREENS[Math.floor(r(0, 4))], x + r(-36, 36), -4, z + r(-20, 20), { ry: r(0, TAU) })); };
    const broad = (x, z, c) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(0, 0.5), h = r(60, 130), o = r(20, 52); matt.push(put(tube([[x, 0, z], [x + Math.sin(a) * o * 0.4, h * 0.6, z + Math.cos(a) * o * 0.4], [x + Math.sin(a) * o, h, z + Math.cos(a) * o]], 1.8, 12, 6), 0x5a7a34, 0, 0, 0), put(leaf(64, 36, 26), c[i % c.length], x + Math.sin(a) * o, h - 4, z + Math.cos(a) * o, { ry: a, rx: 0.75, order: 'YXZ' })); } };
    const ruby = (x, z) => { for (let s = 0; s < 4; s++) { const cx = x + r(-26, 26), cz = z + r(-22, 22), h = r(130, 270); matt.push(put(cyl(1.8, 2.4, h, 8), 0x8a4a4a, cx, h / 2, cz)); for (let y = 14; y < h; y += 14) for (let k = 0; k < 4; k++) matt.push(put(leaf(40 * (1.1 - 0.55 * y / h), 20, 8), [0xd8506a, 0xe8743c, 0xc23a5a][(s + k) % 3], cx, y, cz, { ry: k * TAU / 4 + y, rx: 0.62, order: 'YXZ' })); } };
    for (let x = -780; x <= 790; x += 74) if (!taken(x, 400) && Math.abs(x - 610) > 90) ribbons(x + r(-16, 16), 420, 7, r(240, 470));
    for (const [x, z, n, h] of [[-760, -230, 9, 360], [-770, 60, 9, 420], [785, -380, 9, 380], [780, 60, 8, 420], [-240, -410, 8, 200], [320, -425, 6, 160]]) ribbons(x, z, n, h);
    for (const [x, z] of [[-720, -360], [260, 330], [640, 110], [-140, 330], [360, -390]]) if (!taken(x, z)) broad(x, z, [0x4fa23e, 0x6cbc48, 0x3d8a4a]);
    for (const [x, z] of [[-90, 395], [770, -190], [-300, 390], [380, 400], [-690, 260]]) if (!taken(x, z)) ruby(x, z);
    for (let i = 0; i < 220; i++) { const x = r(-X + 20, X - 20), z = r(0, 1) > 0.4 ? r(230, 430) : r(-440, 200); if (!taken(x, z)) matt.push(put(leaf(r(14, 34), r(3, 5), r(-8, 12), 0.05), GREENS[i % 4], x, -1, z, { ry: r(0, TAU) })); }
}

/** The printed reef on the back glass: too blue to be true, and it has come off at one corner. */
function reef(group) {
    const print = canvasTexture(2048, 1024, (ctx, w, h) => {
        const r = stream(50), g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fe0f0'); g.addColorStop(0.3, '#2f9fd8'); g.addColorStop(1, '#12508f'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 14; i++) { const x = r(0, w), a = ctx.createLinearGradient(0, 0, 0, h * 0.8); a.addColorStop(0, 'rgba(255,255,255,0.22)'); a.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + r(30, 90), 0); ctx.lineTo(x + r(150, 330), h); ctx.lineTo(x + r(60, 130), h); ctx.fill(); }
        for (const [y0, c, k] of [[0.62, '#2a78b4', 90], [0.74, '#2a5f9a', 120], [0.86, '#274a80', 90]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * y0 - k * noise(x / 130, y0 * 40) - 26 * noise(x / 30, y0 * 90)); ctx.lineTo(w, h); ctx.fill(); }
        const HUES = ['#f27a5a', '#f2b03a', '#e85a94', '#9a6ae0', '#f0e2b0', '#54c8a0'];
        for (let i = 0; i < 90; i++) { const x = r(0, w), y = h - r(0, 170), c = HUES[i % 6], s = r(20, 64); ctx.strokeStyle = ctx.fillStyle = c; if (i % 3 === 0) { ctx.lineWidth = s * 0.13; ctx.lineCap = 'round'; (function branch(bx, by, a, l) { if (l < 7) return; const ex = bx + Math.cos(a) * l, ey = by + Math.sin(a) * l; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke(); branch(ex, ey, a - r(0.25, 0.6), l * 0.74); branch(ex, ey, a + r(0.25, 0.6), l * 0.74); })(x, y, -Math.PI / 2, s * 0.8); } else if (i % 3 === 1) { ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3; for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.arc(x + k * s * 0.24, y, s * 0.6, -2.4, -0.7); ctx.stroke(); } } else for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.roundRect(x + k * 15 - 40, y - r(20, 80), 11, 110, 6); ctx.fill(); } }
        for (let i = 0; i < 44; i++) { const x = r(0, w), y = r(90, h * 0.62), s = r(9, 26), d = r(0, 1) > 0.5 ? 1 : -1; ctx.fillStyle = HUES[i % 6]; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.55, 0, 0, TAU); ctx.moveTo(x - d * s * 0.8, y); ctx.lineTo(x - d * s * 1.6, y - s * 0.5); ctx.lineTo(x - d * s * 1.6, y + s * 0.5); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + d * s * 0.55, y - s * 0.1, s * 0.16, 0, TAU); ctx.fill(); }
    });
    const g = new THREE.PlaneGeometry(2 * X, 700, 40, 20), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / X, y = P.getY(i) / 350, k = Math.max(0, -x + y - 1.45); P.setXYZ(i, P.getX(i) + k * 150, P.getY(i) - k * 190, k * 150); } g.computeVertexNormals();
    const look = surface(print, 0.7); look.side = THREE.DoubleSide; look.emissive.set(0x0a2430); const m = new THREE.Mesh(g, look); m.position.set(0, F + 340, Z - 3); m.rotation.y = Math.PI; group.add(m);
}

export function buildAquarium(arena) {
    const group = new THREE.Group(), tank = new THREE.Group(), matt = [], shiny = []; gravel(tank, matt); castleOf(matt, shiny); things(matt, shiny); plants(matt); const strip = pipes(matt, shiny); reef(tank);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve(), 180, 7, 12), new THREE.MeshStandardMaterial({ color: 0x9ff0da, emissive: 0x1c5a4c, roughness: 0.15 })); hose.castShadow = true; tank.add(hose); const way = hoseCurve(); for (let i = 1; i < 26; i++) { const p = way.getPointAt(i / 26), d = way.getTangentAt(i / 26); shiny.push(part(ring(7.6, 1.6, 20).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)).translate(p.x, p.y, p.z), 0xf2b82c)); }
    for (const [parts, look] of [[matt, { roughness: 0.9 }], [shiny, { roughness: 0.28, metalness: 0.12 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 46, 0.74), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; tank.add(m); }
    const s = new THREE.Mesh(new THREE.PlaneGeometry(44, 150), surface(strip, 0.4)); s.position.set(X - 2, F + 440, -250); s.rotation.y = -Math.PI / 2; tank.add(s);
    dress(tank); group.add(tank, buildHome(), contactShadows(arena.solids.filter(o => ['chest', 'diver', 'jug', 'jet', 'filter'].includes(o.id)))); const top = water({ y: F + W, size: 2 * X, deep: 0x3f8f9a, shallow: 0x7fd0cc, under: 0xe6fff4, sky: 0xffffff }); top.scale.z = Z / X; group.add(top);
    return { group, blades: null };
}
