/**
 * The deep: the bottom of a pond nobody has swum down to, with everything that ever sank there. What moves in the mission is in
 * deepModels.js; the solids and the measures both follow are in deepMap.js. All of it is lit by waterKit.js: next to nothing until a
 * lamp falls on it.
 *
 *   buildDeep   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the bottom. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, canvasTexture, cushion, cyl, groundShade, inside, noise, put, stream, surface, tube } from '../../world/roomKit.js';
import { DEEP } from './deepMap.js';
import { dress } from './waterKit.js';

const F = groundLevel, TAU = Math.PI * 2, STONE = 0x7f8a8c, STONE2 = 0x6a7a80, MOSS = 0x5a7a48, WHITE = 0xf0eee4, RED = 0xc93f38, BRASS = 0xcfa048, STEEL = 0x98a6ae, DARK = 0x2a3038, WOOD = 0x7a5a40, RUST = 0x9a5836, CORAL = [0xe8684a, 0xe85a94, 0xf0a63a, 0x9a6ae0, 0x3fb8a8];
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const rough = (g, k, f, seed) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const s = 1 - k + k * 1.5 * noise(P.getX(i) * f + seed, P.getY(i) * f * 0.7 + P.getZ(i) * f + seed); P.setXYZ(i, P.getX(i) * s, P.getY(i), P.getZ(i) * s); } g.computeVertexNormals(); return g; };

function bottom(group) {
    const n = 150, at = u => 1900 * Math.sign(u) * Math.abs(u) ** 1.35, P = [], C = [], U = [], I = [], a = new THREE.Color(), b = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = at(i / n * 2 - 1), z = at(j / n * 2 - 1), d = Math.pow(Math.abs(x) ** 4 + Math.abs(z * 1.06) ** 4, 0.25) + 110 * (noise(x / 150 + 5, z / 150) - 0.5), y = -4 + 15 * noise(x / 80, z / 80 + 3) * noise(x / 210, z / 210 + 7) + 900 * ramp(800, 1300, d) + 40 * noise(x / 60, z / 60) * ramp(780, 900, d);
        P.push(x, F + y, z); U.push(x / 150, z / 150); a.set(0x9a9474).lerp(b.set(0x5f7468), noise(x / 120 + 2, z / 120)); if (y > 30) a.lerp(b.set(STONE2), ramp(30, 90, y)); C.push(a.r, a.g, a.b);
        if (i < n && j < n) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const silt = canvasTexture(256, 256, (ctx, w, h) => { const r = stream(6); ctx.fillStyle = '#eceae2'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 4200; i++) { ctx.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,50,50'},${r(0.05, 0.25)})`; ctx.fillRect(r(0, w), r(0, h), r(1, 4), r(1, 3)); } for (let i = 0; i < 26; i++) { ctx.strokeStyle = `rgba(40,55,55,${r(0.08, 0.2)})`; ctx.lineWidth = r(1, 4); ctx.beginPath(); const y = r(0, h); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y + 6 * Math.sin(x / w * TAU + i)); ctx.stroke(); } }, [1, 1]);
    const mesh = new THREE.Mesh(g, Object.assign(surface(silt, 1), { vertexColors: true })); mesh.receiveShadow = true; group.add(mesh);
}

function rocks(matt) {
    const r = stream(17);
    DEEP.pillars.forEach(([x, z, q, h], i) => { const n = 30, g = new THREE.CylinderGeometry(q * 0.82, q * 1.04, h, n, 22), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const s = 0.86 + 0.2 * noise(P.getX(k) / 22 + i * 7, P.getY(k) / 34) + 0.1 * Math.sin(P.getY(k) / 19 + i); P.setXYZ(k, P.getX(k) * s, P.getY(k), P.getZ(k) * s); } g.computeVertexNormals(); matt.push(put(g, [STONE, STONE2, 0x74847c][i % 3], x, h / 2, z), put(ball(q * 0.84, 20), MOSS, x, h - 4, z, { sy: 0.3 })); coral(matt, r, x + r(-1, 1) * q, z + q * 1.25, 1.1); for (let k = 0; k < 5; k++) { const a = r(0, TAU), y = r(60, h - 40); matt.push(put(ball(r(7, 15), 12), CORAL[(i + k) % 5], x + Math.sin(a) * q * 0.94, y, z + Math.cos(a) * q * 0.94, { sy: 0.6 })); } });
    DEEP.boulders.forEach(([x, y, z, q], i) => { matt.push(put(rough(new THREE.SphereGeometry(q, 34, 22), 0.12, 0.03, i * 9), [STONE2, STONE][i % 2], x, y - q * 0.35, z)); for (let k = 0; k < 8; k++) { const a = r(0, TAU); matt.push(put(ball(r(9, 20), 10), MOSS, x + Math.sin(a) * q * 0.62, y - q * 0.35 + q * 0.7, z + Math.cos(a) * q * 0.62, { sy: 0.45 })); } coral(matt, r, x + q * 0.9, z + q * 0.7, 0.9); });
    for (let i = 0; i < 230; i++) matt.push(put(new THREE.IcosahedronGeometry(r(4, 17), 1), [STONE, STONE2, 0x8a8470][i % 3], r(-780, 780), r(-1, 4), r(-730, 730), { sy: r(0.45, 0.9), ry: r(0, 3) }));
    for (let i = 0; i < 17; i++) coral(matt, r, r(-720, 720), r(-680, 680), r(0.7, 1.3));
}
/** A bunch of corals: antlers, fans, tubes, brains. */
function coral(matt, r, x, z, s) {
    if (Math.abs(x) < 90 && z > 480) return;
    for (let i = 0; i < 4; i++) {
        const cx = x + r(-40, 40), cz = z + r(-30, 30), c = CORAL[Math.floor(r(0, 5))], kind = Math.floor(r(0, 4));
        if (kind === 0) for (let k = 0; k < 7; k++) { const a = r(0, TAU), h = r(34, 74) * s, w = r(10, 28) * s; matt.push(put(tube([[cx, 0, cz], [cx + Math.sin(a) * w * 0.5, h * 0.5, cz + Math.cos(a) * w * 0.5], [cx + Math.sin(a) * w, h, cz + Math.cos(a) * w]], 3.4 * s, 8, 7), c, 0, 0, 0), put(ball(4.4 * s, 9), WHITE, cx + Math.sin(a) * w, h, cz + Math.cos(a) * w)); }
        else if (kind === 1) { const a = r(0, TAU); for (let k = -4; k <= 4; k++) { const e = k * 0.26, h = 64 * s; matt.push(put(tube([[cx, 0, cz], [cx + Math.sin(e) * h * 0.5 * Math.cos(a), h * 0.55 * Math.cos(e * 0.6), cz + Math.sin(e) * h * 0.5 * Math.sin(a)], [cx + Math.sin(e) * h * Math.cos(a), h * Math.cos(e * 0.8), cz + Math.sin(e) * h * Math.sin(a)]], 1.8 * s, 8, 6), c, 0, 0, 0)); } }
        else if (kind === 2) for (let k = 0; k < 5; k++) { const h = r(26, 62) * s, dx = r(-13, 13) * s, dz = r(-13, 13) * s; matt.push(put(new THREE.CylinderGeometry(7.4 * s, 5 * s, h, 14, 1, true), c, cx + dx, h / 2, cz + dz), put(new THREE.TorusGeometry(7.2 * s, 1.5 * s, 7, 18), WHITE, cx + dx, h, cz + dz, { rx: Math.PI / 2 })); }
        else matt.push(put(rough(new THREE.SphereGeometry(20 * s, 26, 16), 0.2, 0.25, cx), c, cx, 8 * s, cz, { sy: 0.75 }));
    }
}

function bellAndLamps(matt, shiny) {
    // The diving bell: brass and rivets, a window all round, the hatch, a ladder, a chain that goes up for ever
    const [x, z] = DEEP.bell; let t = inside(shiny, x, 0, z); t(lathe([[78, 92], [80, 96], [76, 110], [75, 170], [70, 200], [54, 226], [30, 240], [0, 244]], 44), 0xc7953c); for (const [y, r] of [[94, 80], [118, 77], [176, 76], [204, 69]]) t(new THREE.TorusGeometry(r, 3.4, 8, 50), BRASS, 0, y, 0, { rx: Math.PI / 2 }); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; for (const y of [106, 188]) t(ball(2.6, 8), 0xe8c06a, Math.sin(a) * (y > 150 ? 74 : 77), y, Math.cos(a) * (y > 150 ? 74 : 77)); }
    for (let i = 0; i < 5; i++) { const a = Math.PI + (i - 2) * 0.62; t(new THREE.TorusGeometry(18, 4, 8, 28), 0xe8c06a, Math.sin(a) * 76, 148, Math.cos(a) * 76, { ry: a }); t(cyl(17, 17, 3, 26), 0xffe9a8, Math.sin(a) * 75, 148, Math.cos(a) * 75, { ry: a, rx: Math.PI / 2, order: 'YXZ' }); } for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 1.05; t(tube([[Math.sin(a) * 60, 96, Math.cos(a) * 60], [Math.sin(a) * 68, 50, Math.cos(a) * 68], [Math.sin(a) * 78, 0, Math.cos(a) * 78]], 6, 8, 10), STEEL); t(cyl(15, 18, 6, 18), STEEL, Math.sin(a) * 78, 3, Math.cos(a) * 78); }
    for (let i = 0; i < 22; i++) t(new THREE.TorusGeometry(8, 2.6, 7, 14), STEEL, 0, 252 + i * 15, 0, { sy: 1.35, ry: i % 2 ? Math.PI / 2 : 0 }); t(new THREE.TorusGeometry(46, 5, 9, 40), RED, 0, 92, -78, { rx: Math.PI / 2 }); for (let i = 0; i < 8; i++) t(cushion(10, 11, 13, 3), WHITE, Math.sin(i / 8 * TAU) * 46, 92, -78 + Math.cos(i / 8 * TAU) * 46, { ry: i / 8 * TAU });
    // Street lamps that went down with a street nobody remembers
    for (const [px, pz] of DEEP.posts) { t = inside(shiny, px, 0, pz, { rz: 0.03 }); t(lathe([[0, 0], [22, 0], [22, 7], [14, 12], [9, 34], [6, 40], [5, 188], [9, 194], [0, 196]], 22), 0x3f5a56); for (const y of [60, 120, 176]) t(new THREE.TorusGeometry(6.6, 2, 8, 18), 0x55736e, 0, y, 0, { rx: Math.PI / 2 }); t(lathe([[8, 196], [17, 222], [20, 224], [12, 236], [0, 246]], 6), 0x3f5a56); for (let i = 0; i < 6; i++) t(cyl(1.4, 1.4, 27, 6), 0x3f5a56, Math.sin(i / 6 * TAU) * 13, 209, Math.cos(i / 6 * TAU) * 13); for (let i = 0; i < 5; i++) { const o = inside(matt, px, 0, pz); o(ball(6, 8), [MOSS, 0x3f6a4a][i % 2], Math.sin(i * 2.3) * 6, 20 + i * 31, Math.cos(i * 2.3) * 6, { sy: 1.7 }); } }
}

function wreck(matt, shiny) {
    // The swan pedal boat, heeled over on a rock: two hulls, seats, pedals, its long neck. The wheel and the eye are among the moving things
    const [x, z] = DEEP.wreck; let t = inside(shiny, x, 26, z, { rz: 0.12, ry: 0.1 }); for (const s of [-1, 1]) t(new THREE.CapsuleGeometry(28, 170, 10, 22).rotateZ(Math.PI / 2), 0xe9ebe4, 10, 14, s * 52 - 20); t(cushion(190, 12, 128, 5), 0x9ac4c8, 10, 38, -20); for (const s of [-1, 1]) { t(cushion(46, 10, 44, 4), 0x3f8fa8, 44, 56, s * 30 - 20); t(cushion(10, 52, 44, 4), 0x3f8fa8, 68, 78, s * 30 - 20, { rz: -0.16 }); t(cyl(3, 3, 34, 10), STEEL, -14, 56, s * 30 - 20, { rx: Math.PI / 2 }); t(cushion(14, 4, 9, 1.4), DARK, -14, 60, s * 30 - 12); t(cushion(14, 4, 9, 1.4), DARK, -14, 52, s * 30 - 30); }
    t(new THREE.TorusGeometry(17, 3, 8, 28), DARK, 12, 84, -20, { ry: Math.PI / 2, rx: 0.5 }); t(cyl(3, 3, 44, 10), STEEL, 4, 62, -20, { rz: 0.4 }); for (const s of [-1, 1]) t(profile([[-96, 0], [70, 0], [96, 40], [40, 62], [-30, 48], [-90, 30]], 7, 2.4), WHITE, 14, 34, s * 78 - 20, { ry: s * 0.04 });
    t = inside(shiny, x - 78, 40, z - 70); t(tube([[14, 0, 8], [-8, 50, 4], [-16, 110, 0], [4, 170, 0], [2, 214, 0], [-10, 240, 0]], 20, 44, 20), WHITE); t(ball(29, 26), WHITE, -10, 262, 0, { sz: 0.9, sx: 1.15 }); t(new THREE.ConeGeometry(13, 44, 18), 0xe8802c, -58, 254, 0, { rz: Math.PI / 2 - 0.12, sz: 0.8 }); t(ball(9, 14), DARK, -36, 266, 0, { sz: 1.2 }); for (const s of [-1, 1]) t(ball(4, 12), DARK, -26, 274, s * 23); t(new THREE.TorusGeometry(21, 3, 8, 26), RED, -14, 160, 0, { rx: Math.PI / 2 }); t(cushion(12, 20, 3, 1.4), BRASS, -32, 146, 0);
    // The lever box on its post, wired to the swan
    const [sx, sy, sz] = DEEP.switch; t = inside(shiny, sx, 0, sz); t(cyl(4, 5, sy - 20, 10), STEEL, 0, (sy - 20) / 2, 0); t(cushion(36, 44, 18, 4), 0xc8a13a, 0, sy, 0); t(cushion(24, 30, 4, 1.6), DARK, 0, sy, 9); matt.push(put(tube([[sx, sy - 22, sz], [sx - 20, 60, sz - 30], [sx - 50, 6, sz - 70], [x + 60, 40, z + 40]], 2.4, 40, 7), DARK, 0, 0, 0));
    for (let i = 0; i < 16; i++) { const a = i * 1.9; matt.push(put(ball(9, 9), [MOSS, 0x3f6a4a][i % 2], x + Math.sin(a) * 90, 60 + (i % 3) * 12, z - 20 + Math.cos(a) * 66, { sy: 0.5 })); }
}

function relics(wood, matt, shiny) {
    // The ribs of a comb as big as a whale, a grandfather clock, a tin tub, a doll's house, a chain with an anchor, marbles
    let t = inside(matt, -600, -6, -430, { ry: 0.5 }); t(cushion(250, 26, 14, 6), 0xd8cfae, 0, 128, -50); for (let i = 0; i < 9; i++) t(tube([[-112 + i * 28, 128, -50], [-112 + i * 28, 122, 14], [-112 + i * 28, 70, 58], [-112 + i * 28, 0, 66]], 5.4, 16, 9), 0xe4dcc0);
    t = inside(wood, -690, 0, -250, { ry: 1.1, rz: 0.16 }); t(cushion(66, 40, 44, 4), 0x6a4a34, 0, 20, 0); t(cushion(50, 130, 34, 4), WOOD, 0, 100, 0); t(cushion(68, 66, 42, 5), 0x6a4a34, 0, 196, 0); t(profile([[-38, 0], [38, 0], [26, 18], [0, 30], [-26, 18]], 42, 2), 0x6a4a34, 0, 228, 0); t(cyl(26, 26, 3, 30), WHITE, 0, 198, 21, { rx: Math.PI / 2 }); t(cushion(3, 20, 2, 0.8), DARK, 0, 207, 24); t(cushion(3, 14, 2, 0.8), DARK, 5, 194, 24, { rz: 1 }); t(cushion(34, 84, 2, 2), 0x2a3c44, 0, 98, 18); t(cyl(10, 10, 2, 20), BRASS, 6, 74, 20, { rx: Math.PI / 2 }); t(cyl(1, 1, 60, 6), BRASS, 3, 106, 20, { rz: 0.1 });
    t = inside(wood, 640, 0, 170, { ry: -0.6 }); t(cushion(150, 8, 110, 3), WOOD, 0, 34, 0); for (const s of [-1, 1]) t(cushion(6, 110, 108, 2), 0xd890a0, s * 72, 90, 0); t(cushion(150, 110, 6, 2), 0xe0a4b0, 0, 90, -54); t(profile([[-92, 0], [92, 0], [0, 62]], 122, 2), 0x4a6a9a, 0, 146, 0); t(cushion(34, 20, 20, 3), WHITE, -44, 48, -34); t(cushion(30, 30, 6, 2), 0xf0d890, 34, 104, -50); t(cyl(1.6, 1.6, 40, 8), BRASS, 40, 58, -26); t(new THREE.ConeGeometry(15, 15, 18), 0xe8c060, 40, 82, -26);
    t = inside(shiny, -440, 0, 270, { ry: 0.4, rz: 0.1 }); t(lathe([[0, 6], [62, 6], [78, 44], [82, 46], [80, 48], [60, 3], [0, 3]], 40), 0xa8b4ba, 0, 0, 0); for (const s of [-1, 1]) t(new THREE.TorusGeometry(12, 3, 8, 18, Math.PI), STEEL, s * 80, 40, 0, { ry: Math.PI / 2, rx: Math.PI });
    t = inside(shiny, -150, 0, 640, { rz: 0.7, ry: 0.5 }); t(cyl(9, 11, 170, 14), RUST, 0, 84, 0); t(tube([[-78, 60, 0], [-52, 12, 0], [0, -4, 0], [52, 12, 0], [78, 60, 0]], 10, 26, 12), RUST); t(new THREE.TorusGeometry(18, 5, 9, 26), RUST, 0, 184, 0); t(cyl(6, 6, 96, 12), RUST, 0, 156, 0, { rx: Math.PI / 2 });
    const r = stream(9); for (let i = 0; i < 26; i++) shiny.push(put(ball(r(6, 11), 14), CORAL[i % 5], -180 + r(-90, 90), 7, 150 + r(-70, 70))); for (let i = 0; i < 9; i++) { const o = inside(shiny, r(-700, 700), 6, r(-650, 420), { ry: r(0, TAU), rz: 1.45 }); o(lathe([[0, -30], [10, -30], [11, -26], [11, 6], [4, 18], [4, 32], [0, 32]], 18), [0x4f8a5a, 0x8a5a34, 0x5a8aa0][i % 3]); }
    // Kelp as high as a house, that stands in groups
    for (let k = 0; k < 22; k++) { const cx = r(-740, 740), cz = r(-680, 660); if (Math.hypot(cx - 300, cz + 330) < 170 || (Math.abs(cx) < 120 && cz > 380) || Math.hypot(cx, cz) < 150) continue; for (let i = 0; i < 5; i++) { const x = cx + r(-44, 44), z = cz + r(-44, 44), h = r(150, 430), b = r(0, TAU), pts = Array.from({ length: 9 }, (_, j) => [x + Math.sin(j * 0.8 + b) * 9, j / 8 * h, z + Math.cos(j * 0.7 + b) * 9]); matt.push(put(tube(pts, 2, 26, 6), 0x4a6a34, 0, 0, 0)); for (let j = 1; j < 9; j++) { const [lx, ly, lz] = pts[j]; matt.push(put(profile([[0, -4], [16, -9], [44, -2], [16, 7], [0, 4]], 0.8, 0.2), [0x5f8038, 0x4a7040, 0x74863c][(i + j) % 3], lx, ly, lz, { ry: b + j * 2.1, rz: 0.4 })); } } }
}

export function buildDeep() {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; bottom(group); rocks(matt); bellAndLamps(matt, shiny); wreck(matt, shiny); relics(wood, matt, shiny);
    for (const [parts, look] of [[wood, { roughness: 0.85 }], [matt, { roughness: 0.95 }], [shiny, { roughness: 0.35, metalness: 0.15 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 50, 0.7), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.receiveShadow = true; group.add(m); }
    dress(group);
    return { group, blades: null };
}
