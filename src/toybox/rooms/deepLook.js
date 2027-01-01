/**
 * The deep: the bottom of a pond nobody has swum down to, with everything that ever sank there. What sank is in deepRelics.js, what moves by itself
 * in deepThings.js, what moves in the mission in deepModels.js; the solids and the measures all follow are in deepMap.js. All of it is lit by
 * waterKit.js: next to nothing until a lamp falls on it.
 *
 *   buildDeep   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   view(p, reach)   hides what stands farther than `reach` from p, where the water is black anyway
 *   wake(k)          0 … 1: how brightly the living lights and the windows burn
 *
 * Every y is measured from the bottom. Nothing three.js is built when this module loads.
 */
import { bake, profile } from '../../core/meshkit.js';
import { inside, noise, put, stream } from '../../world/roomKit.js';
import { CORAL, F, TAU, ball, barnacles, both, cells, cone, cushion, cyl, dome, lathe, level, ringOf, rough, soak, star, stuff, taper, tinted, torus, tube } from './deepKit.js';
import { DEEP } from './deepMap.js';
import { PICS } from './deepPaint.js';
import { relics } from './deepRelics.js';
import { kelp } from './deepThings.js';
import { pictures, stuck } from './lookKit.js';
import { sunk } from './waterKit.js';

const STONE = 0x8a9490, STONE2 = 0x6d7c80, MOSS = 0x5d7f48, MOSS2 = 0x3f6a4a, WHITE = 0xf0eee4, RED = 0xc93f38, BRASS = 0xf0ba58, STEEL = 0xaebcc4, DARK = 0x2a3038;
const GLOWS = [0x58e0d0, 0x9a7cff, 0x5cc8ff, 0xf08ad8], flat = { rx: Math.PI / 2 };
const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
let all = [], lights = null;

function bottom(group) {
    const n = Math.round(54 + 76 * level().cut), at = u => 1900 * Math.sign(u) * Math.abs(u) ** 1.35, P = [], C = [], U = [], I = [], a = new THREE.Color(), b = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = at(i / n * 2 - 1), z = at(j / n * 2 - 1), d = Math.pow(Math.abs(x) ** 4 + Math.abs(z * 1.06) ** 4, 0.25) + 110 * (noise(x / 150 + 5, z / 150) - 0.5), y = -4 + 15 * noise(x / 80, z / 80 + 3) * noise(x / 210, z / 210 + 7) + 900 * ramp(800, 1300, d) + 40 * noise(x / 60, z / 60) * ramp(780, 900, d);
        P.push(x, F + y, z); U.push(x / 260, (z + y * 0.8) / 260); a.set(0xbdb690).lerp(b.set(0x6f8878), ramp(0.3, 0.75, noise(x / 130 + 2, z / 130))).multiplyScalar(0.8 + 0.35 * noise(x / 46, z / 46 + 20)); if (y > 30) a.lerp(b.set(STONE2), ramp(30, 90, y)); C.push(a.r, a.g, a.b);
        if (i < n && j < n) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    }
    // Darker round the foot of everything that stands on it
    const feet = [...DEEP.pillars.map(([x, z, r]) => [x, z, r]), ...DEEP.boulders.map(([x, , z, r]) => [x, z, r * 0.9]), ...DEEP.posts.map(([x, z]) => [x, z, 12]), [DEEP.wreck[0], DEEP.wreck[1] - 20, 80]];
    for (let i = 0; i < P.length; i += 3) { let k = 1; for (const [x, z, r] of feet) { const d = Math.hypot(P[i] - x, P[i + 2] - z) / r; if (d < 1.9) k = Math.min(k, 0.5 + 0.5 * ramp(0.9, 1.9, d)); } for (let c = 0; c < 3; c++) C[i + c] *= k; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, stuff('sand')); mesh.receiveShadow = true; group.add(mesh);
}

/** Stone in beds, paler where it stands out, green where something has settled. */
function stone(geo, base, seed, top) {
    const a = new THREE.Color(), b = new THREE.Color();
    return tinted(geo, (x, y, z, nx, ny) => { const bed = noise(seed * 7, y / 15 + seed), n = noise(x / 26 + seed, z / 26 + y / 40); a.set(base).multiplyScalar(0.72 + 0.34 * bed + 0.2 * n); a.lerp(b.set(MOSS), 0.75 * ramp(0.35, 0.85, ny + 0.5 * (n - 0.5)) + 0.3 * ramp(0.62, 0.8, noise(x / 40 + 3, y / 50 + z / 40)) + 0.4 * ramp(top - 40, top, y)); return a; });
}
function rocks(L) {
    const r = stream(17), { cut, many } = level();
    DEEP.pillars.forEach(([x, z, q, h], i) => {
        const g = new THREE.CylinderGeometry(q * 0.84, q * 1.0, h, Math.round(40 * cut), Math.round(h / 15 * cut)), P = g.attributes.position;
        for (let k = 0; k < P.count; k++) { const px = P.getX(k), y = P.getY(k), pz = P.getZ(k), s = 0.86 + 0.2 * noise(px / 24 + i * 7, y / 34 + pz / 40) + 0.07 * Math.sin(y / 19 + i) + 0.07 * ramp(0.5, 0.6, noise(i * 9, y / 21)); P.setXYZ(k, px * s, y, pz * s); } g.computeVertexNormals();
        L.rock.push(put(stone(g, [STONE, STONE2, 0x7f8a80][i % 3], i, h / 2), null, x, h / 2, z), put(stone(rough(ball(q * 0.84, 20), 0.14, 0.05, i), MOSS2, i, 0), null, x, h - 4, z, { sy: 0.34 }));
        coral(L, r, x + r(-1, 1) * q, z + q * 1.25, 1.1);
        // Shelves of sponge up the side, and among them what makes its own light
        for (let k = 0; k < 4 + 8 * many; k++) { const a = r(0, TAU), y = r(40, h - 30), s = r(9, 19), c = CORAL[(i + k) % 5], t = { ry: a, sz: 0.85 }; L.crust.push(put(rough(dome(s, 14), 0.2, 0.2, k), c, x + Math.sin(a) * q * 0.86, y, z + Math.cos(a) * q * 0.86, { ...t, sy: 0.42 })); if (many > 0.5) L.crust.push(put(dome(s * 0.72, 12), c, x + Math.sin(a + 0.2) * q * 0.86, y + s * 0.6, z + Math.cos(a + 0.2) * q * 0.86, { ...t, sy: 0.4 })); }
        for (let k = 0; k < 2 + 4 * many; k++) { const a = r(0, TAU); anemone(L, r, x + Math.sin(a) * q * 0.9, r(50, h - 20), z + Math.cos(a) * q * 0.9, 0.9, { ry: a, rx: Math.PI / 2 - 0.3 }); }
    });
    DEEP.boulders.forEach(([x, y, z, q], i) => {
        L.rock.push(put(stone(rough(new THREE.SphereGeometry(q, Math.round(38 * cut), Math.round(26 * cut)), 0.13, 0.03, i * 9), [STONE2, STONE][i % 2], i + 20, q), null, x, y - q * 0.35, z));
        for (let k = 0; k < 4 + 6 * many; k++) { const a = r(0, TAU), b = r(0.35, 0.95), s = r(8, 17); L.crust.push(put(rough(dome(s, 12), 0.3, 0.2, k), [MOSS, MOSS2, CORAL[k % 5]][k % 3], x + Math.sin(a) * Math.sin(b) * q * 0.95, y - q * 0.35 + Math.cos(b) * q * 0.95, z + Math.cos(a) * Math.sin(b) * q * 0.95, { sy: 0.5 })); }
        if (many > 0.5) for (let k = 0; k < 3; k++) { const a = r(0, TAU), b = r(0.2, 0.8); star(L, x + Math.sin(a) * Math.sin(b) * q * 0.97, y - q * 0.35 + Math.cos(b) * q * 0.97, z + Math.cos(a) * Math.sin(b) * q * 0.97, CORAL[(i + k) % 3], a, b); }
        anemone(L, r, x + q * 0.2, y + q * 0.56, z + q * 0.1, 1.1); coral(L, r, x + q * 0.9, z + q * 0.7, 0.9);
    });
    for (let i = 0; i < 230 * many; i++) { const s = r(4, 17); L.rock.push(put(stone(rough(new THREE.IcosahedronGeometry(s, s > 9 && cut > 0.6 ? 2 : 1), 0.3, 0.12, i), [STONE, STONE2, 0x9a9278][i % 3], i, 99), null, r(-780, 780), r(-1, 4), r(-730, 730), { sy: r(0.45, 0.9), ry: r(0, 3) })); }
    for (let i = 0; i < 17; i++) coral(L, r, r(-720, 720), r(-680, 680), r(0.7, 1.3));
}
/** A ring of soft fingers with lights in their tips. */
function anemone(L, r, x, y, z, s, turn = {}) {
    const t = inside(L.crust, x, y, z, turn), g = inside(L.glow, x, y, z, turn), c = Math.floor(r(0, 4)), n = Math.round(5 + 6 * level().many); t(lathe([[5 * s, 0], [6.4 * s, 4 * s], [5 * s, 9 * s], [0, 10 * s]], 10), [0x7a4a8a, 0x3f6f8a, 0x8a4a5a, 0x4a8a7a][c]);
    for (let k = 0; k < n; k++) { const a = k / n * TAU + r(0, 0.4), h = r(9, 15) * s, w = r(5, 10) * s; t(taper([[Math.sin(a) * 3.6 * s, 7 * s, Math.cos(a) * 3.6 * s], [Math.sin(a) * w * 0.9, 7 * s + h * 0.6, Math.cos(a) * w * 0.9], [Math.sin(a) * w, 7 * s + h, Math.cos(a) * w]], u => (1.5 - 0.7 * u) * s, 3, 4), [0xa070b0, 0x6098b0, 0xb07080, 0x70b0a0][c]); g(new THREE.OctahedronGeometry(1.7 * s, 0), GLOWS[c], Math.sin(a) * w, 7 * s + h, Math.cos(a) * w); }
}
/** A bunch of corals: antlers, fans, tubes, brains, tables. */
function coral(L, r, x, z, s) {
    if (Math.abs(x) < 90 && z > 480) return; const { many } = level();
    for (let i = 0; i < 4; i++) {
        const cx = x + r(-40, 40), cz = z + r(-30, 30), c = CORAL[Math.floor(r(0, 5))], kind = Math.floor(r(0, 5)), pale = new THREE.Color(c).lerp(new THREE.Color(WHITE), 0.6).getHex();
        if (kind === 0) for (let k = 0; k < 3 + 4 * many; k++) { // antlers: each stem forks
            const a = r(0, TAU), h = r(34, 70) * s, w = r(10, 26) * s, top = [cx + Math.sin(a) * w, h, cz + Math.cos(a) * w], mid = [cx + Math.sin(a) * w * 0.5, h * 0.55, cz + Math.cos(a) * w * 0.5]; L.crust.push(put(taper([[cx, 0, cz], mid, top], u => (4 - 2.2 * u) * s, 6, 6), c, 0, 0, 0), put(ball(2.4 * s, 6), pale, ...top));
            for (const b of many > 0.5 ? [-0.7, 0.8] : [0.8]) { const end = [mid[0] + Math.sin(a + b) * 15 * s, mid[1] + 20 * s, mid[2] + Math.cos(a + b) * 15 * s]; L.crust.push(put(taper([mid, [(mid[0] + end[0]) / 2 + 2, mid[1] + 8 * s, (mid[2] + end[2]) / 2], end], u => (2.8 - 1.4 * u) * s, 3, 5), c, 0, 0, 0), put(ball(1.9 * s, 6), pale, ...end)); }
        } else if (kind === 1) { // a fan, its twigs crossing like lace
            const a = r(0, TAU), at = (e, h) => [cx + Math.cos(a) * Math.sin(e) * h, h * Math.cos(e), cz - Math.sin(a) * Math.sin(e) * h], n = many > 0.5 ? 5 : 3;
            for (let k = -n; k <= n; k++) { const e = k * 1.05 / n, h = (66 - 9 * Math.abs(k / n) ** 2 * 2) * s; L.crust.push(put(taper([[cx, 0, cz], at(e * 0.5, h * 0.5), at(e, h)], u => (2.3 - 1.5 * u) * s, 5, 4), c, 0, 0, 0)); }
            for (const q of many > 0.5 ? [0.45, 0.62, 0.8, 0.95] : [0.6, 0.9]) L.crust.push(put(tube(Array.from({ length: 9 }, (_, k) => at((k / 4 - 1) * (0.5 + 0.5 * q), 62 * s * q)), 0.9 * s, 14, 4), pale, 0, 0, 0));
        } else if (kind === 2) for (let k = 0; k < 3 + 3 * many; k++) { const h = r(24, 62) * s, q = r(4.4, 7.6) * s, dx = r(-15, 15) * s, dz = r(-15, 15) * s; L.crust.push(put(lathe([[q * 0.7, 0], [q * 0.8, h * 0.4], [q * 1.05, h * 0.9], [q * 1.15, h], [q * 0.85, h + 1], [q * 0.7, h * 0.86]], 14), c, cx + dx, 0, cz + dz, { rx: dz * 0.008, rz: -dx * 0.008 }), put(torus(q, 1.1 * s, 5, 14), pale, cx + dx, h, cz + dz, flat)); }
        else if (kind === 3) L.crust.push(put(tinted(rough(ball(20 * s, 20), 0.24, 0.25, cx), (px, py, pz) => new THREE.Color(c).multiplyScalar(0.65 + 0.5 * Math.abs(Math.sin(noise(px / 9, pz / 9 + py / 9) * 16)))), null, cx, 8 * s, cz, { sy: 0.75 }));
        else for (let k = 0; k < 3; k++) { const q = (30 - k * 7) * s, y = (14 + k * 15) * s, dx = k * 7 * s; L.crust.push(put(rough(lathe([[0, -5 * s], [q * 0.5, -3 * s], [q, 0], [q * 0.96, 2.4 * s], [0, 1.4 * s]], 20), 0.3, 0.09, cx + k, false), c, cx + dx, y, cz), put(cyl(3 * s, 5 * s, y, 8), c, cx + dx * 0.5, y / 2, cz, { rz: -0.1 })); }
    }
}
function bellAndLamps(L) {
    // The diving bell: plates and rivets, a window all round, the hatch, a ladder, gauges, a chain and a hose that go up for ever
    const [x, z] = DEEP.bell, skin = y => (y < 110 ? 78 : y < 170 ? 76 - (y - 110) / 60 : 75 - (y - 170) / 6), shade = new THREE.Color(); let t = inside(L.iron, x, 0, z);
    t(tinted(lathe([[74, 92], [79, 92], [80, 97], [76.6, 108], [76, 130], [75.6, 150], [75, 170], [73.4, 184], [70, 200], [63.6, 214], [54, 226], [43, 234.6], [30, 240], [14, 243.4], [0, 244]], 44), (px, y, pz) => shade.set(0xeab04a).lerp(new THREE.Color(0x6fae98), 0.6 * ramp(0.58, 0.85, noise(px / 22 + 4, y / 26 + pz / 22)) + 0.2 * ramp(210, 244, y))), null);
    for (const [y, r] of [[94, 80], [118, 77], [176, 76], [204, 69]]) t(torus(r, 3.4, 8, 46), BRASS, 0, y, 0, flat); for (const a of ringOf(8, q => q)) t(tube([[Math.sin(a) * 77, 97, Math.cos(a) * 77], [Math.sin(a) * 76, 150, Math.cos(a) * 76], [Math.sin(a) * 71, 200, Math.cos(a) * 71], [Math.sin(a) * 54, 227, Math.cos(a) * 54], [Math.sin(a) * 16, 244, Math.cos(a) * 16]], 2, 16, 5), 0xd8a244);
    const rivets = Math.round(18 + 22 * level().many); for (let i = 0; i < rivets; i++) { const a = i / rivets * TAU; for (const y of [106, 188]) t(dome(2.7, 7), 0xecca78, Math.sin(a) * (skin(y) - 1), y, Math.cos(a) * (skin(y) - 1), { rx: Math.PI / 2, rz: -a, order: 'ZYX', ry: a }); }
    const window = (a, y) => { const w = inside(L.iron, x + Math.sin(a) * 76, y, z + Math.cos(a) * 76, { ry: a }); w(torus(18, 4, 8, 26), 0xe8c06a, 0, 0, 0); w(torus(22.4, 1.6, 5, 26), 0x9a6c26, 0, 0, -1); for (const q of ringOf(8, k => k)) w(cyl(2, 2, 3, 6), 0x8a5f20, Math.sin(q) * 18.4, Math.cos(q) * 18.4, 3.6, flat); for (const s of [0, Math.PI / 2]) w(cushion(33, 2.2, 2, 0.8), 0xd8a244, 0, 0, 2.6, { rz: s + 0.78 }); const g = inside(L.glow, x + Math.sin(a) * 76, y, z + Math.cos(a) * 76, { ry: a }); g(tinted(new THREE.CircleGeometry(17, 20), (px, py) => shade.setRGB(1, 0.86, 0.52).multiplyScalar(2.4 - 1.2 * Math.hypot(px, py + 3) / 17)), null, 0, 0, 0.4); };
    for (let i = 0; i < 5; i++) window(Math.PI + (i - 2) * 0.62, 148); window(0, 148);
    for (const a of ringOf(3, q => q + 1.05)) { const s = Math.sin(a), c = Math.cos(a); t(tube([[s * 60, 96, c * 60], [s * 68, 50, c * 68], [s * 78, 0, c * 78]], 6, 8, 10), STEEL); t(torus(8.4, 2, 6, 16), BRASS, s * 66, 62, c * 66, { rx: Math.PI / 2 }); t(lathe([[0, 8], [11, 8], [17, 3], [19, 0]], 16), STEEL, s * 78, 0, c * 78); for (const b of both(q => q)) t(tube([[s * 66, 64, c * 66], [s * 40 + c * b * 20, 40, c * 40 - s * b * 20], [0, 34, 0]], 2, 8, 6), 0x7d8c94); } t(torus(13, 3, 6, 20), STEEL, 0, 34, 0, flat);
    for (let i = 0; i < 22; i++) t(torus(8, 2.6, 6, 12), STEEL, 0, 252 + i * 15, 0, { sy: 1.35, ry: i % 2 ? Math.PI / 2 : 0 }); t(torus(9, 4, 7, 18), BRASS, 0, 246, 0);
    // The lifebelt the lost come home through, its rope, a hatch with a wheel, a ladder, the maker's plate
    const g = inside(L.glaze, x, 92, z - 78); g(tinted(torus(46, 5.4, 9, 40), (px, py) => shade.set(Math.floor((Math.atan2(py, px) / TAU + 1.0625) * 8) % 2 ? RED : WHITE)), null, 0, 0, 0, flat); g(tube(Array.from({ length: 17 }, (_, i) => [Math.sin(i / 16 * TAU) * (i % 2 ? 56 : 50), i % 2 ? -3 : 0, Math.cos(i / 16 * TAU) * (i % 2 ? 56 : 50)]), 1, 46, 4), 0xd8c89a);
    { const w = inside(L.iron, x, 148, z, { ry: 1.75 }); w(cushion(44, 62, 5, 9), 0xd8a244, 0, -4, 75); w(torus(11, 1.8, 6, 20), RED, 0, -2, 82); for (const s of [0, 1.05, 2.1]) w(cyl(1.2, 1.2, 21, 6), RED, 0, -2, 82, { rz: s }); w(cyl(2.4, 2.4, 9, 8), STEEL, 0, -2, 79, flat); for (const y of [-22, 14]) w(cushion(9, 7, 4, 1.4), 0x8a5f20, -23, y, 75); }
    { const w = inside(L.iron, x, 0, z, { ry: -1.9 }); for (const s of [-1, 1]) w(tube([[s * 9, 4, 96], [s * 9, 90, 86], [s * 9, 180, 81], [s * 9, 206, 72]], 1.7, 10, 6), STEEL); for (let y = 14; y < 200; y += 17) w(cyl(1.4, 1.4, 18, 6), STEEL, 0, y, 95 - y * 0.082 - (y > 180 ? 4 : 0), { rz: Math.PI / 2 }); }
    { const w = inside(L.iron, x, 200, z, { ry: -2.6 }); for (const s of both(q => q)) { w(cyl(8, 8, 5, 18), BRASS, s * 12, 6, 69, { rx: 1.3 }); inside(L.glow, x, 200, z, { ry: -2.6 })(new THREE.CircleGeometry(6.4, 16), 0xa8b494, s * 12, 7, 71.8, { rx: -0.27 }); } }
    t(tube([[30, 236, 20], [44, 262, 30], [28, 300, 20], [52, 360, 26], [34, 440, 34], [50, 560, 20]], 3.4, 44, 6), 0x3a4048); stuck(L.flat, x, 114, z, { ry: Math.PI })('plate', 46, 18, 0, 5, 79); barnacles(L.grit, 46, k => { const a = k * 2.4, y = 99 + (k * 7) % 14; return [x + Math.sin(a) * 78.4, y, z + Math.cos(a) * 78.4, { rx: Math.PI / 2, order: 'YXZ', ry: a }]; });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 1; L.crust.push(put(rough(dome(8 + i % 3 * 3, 10), 0.4, 0.2, i), [MOSS, MOSS2][i % 2], x + Math.sin(a) * 60, 214 + i % 2 * 5, z + Math.cos(a) * 60, { sy: 0.4 })); }

    // Street lamps that went down with a street nobody remembers
    DEEP.posts.forEach(([px, pz], i) => {
        t = inside(L.iron, px, 0, pz, { rz: 0.03 }); const green = 0x4d6e68; t(lathe([[0, 0], [22, 0], [22, 6], [15, 10], [14, 18], [10, 24], [9, 36], [6.4, 42]], 20), green); t(tinted(lathe([[5.6, 40], [5, 100], [4.8, 188], [9, 194], [0, 196]], 16), (gx, y, gz) => shade.set(green).multiplyScalar(0.72 + 0.4 * Math.abs(Math.sin(Math.atan2(gx, gz) * 4)))), null);
        for (const y of [44, 116, 176]) { t(torus(6.4, 2, 7, 16), 0x6a8c84, 0, y, 0, flat); } t(cushion(42, 3, 3, 1.2), green, 0, 170, 0); for (const s of both(q => q)) { t(ball(3.4, 9), BRASS, s * 22, 170, 0); t(tube([[s * 5, 150, 0], [s * 16, 156, 0], [s * 14, 166, 0], [s * 8, 163, 0]], 1.3, 10, 5), green); }
        t(lathe([[7, 196], [12, 198], [11, 201]], 6), green); t(lathe([[20.5, 222], [22, 225], [14, 236], [7, 240], [6, 246], [0, 250]], 6), green); t(ball(3.4, 9), BRASS, 0, 252, 0); for (const a of ringOf(6, q => q)) { t(tube([[Math.sin(a) * 11, 200, Math.cos(a) * 11], [Math.sin(a) * 20, 223, Math.cos(a) * 20]], 1.3, 2, 5), green); } t(cyl(3, 4, 9, 9), WHITE, 0, 204, 0);
        for (let k = 0; k < 5 + 5 * level().many; k++) L.crust.push(put(rough(ball(5 + k % 3 * 1.6, 8), 0.4, 0.3, k), [MOSS, MOSS2, CORAL[k % 5]][k % 3], px + Math.sin(k * 2.3) * 5.4, 16 + k * 16, pz + Math.cos(k * 2.3) * 5.4, { sy: 1.5 }));
        if (!i) { const w = inside(L.iron, px, 0, pz, { rz: 0.03, ry: 0.9 }); w(cushion(62, 18, 2, 1), 0xd8d4c4, 36, 140, 0, { rz: -0.12 }); w(torus(6, 1.4, 5, 12), STEEL, 0, 142, 0, flat); const s = stuck(L.flat, px, 0, pz, { rz: 0.03, ry: 0.9 }); s('street', 61, 17, 36, 140, 1.3, { rz: -0.12 }); s('street', 61, 17, 36, 140, -1.3, { rz: 0.12, ry: Math.PI }); }
    });
}

function wreck(L) {
    // The swan pedal boat, heeled over on a rock: two hulls, seats, pedals, its long neck. The wheel and the eye are among the moving things
    const [x, z] = DEEP.wreck, turn = { rz: 0.12, ry: 0.1 }, c = new THREE.Color(); let t = inside(L.glaze, x, 26, z, turn); const i2 = inside(L.iron, x, 26, z, turn), w = inside(L.plank, x, 26, z, turn);
    const faded = (a, lo = -30, hi = 10) => (px, y, pz) => c.set(a).lerp(new THREE.Color(0x6f8a6c), 0.8 * (1 - ramp(lo, hi, y)) + 0.4 * ramp(0.55, 0.8, noise(px / 18, pz / 18 + y / 14)));
    for (const s of [-1, 1]) { const g = new THREE.CapsuleGeometry(28, 170, Math.round(9 * level().cut) + 1, Math.round(22 * level().cut)).rotateZ(Math.PI / 2); t(tinted(g, faded(0xf2f2ea, -26, 6)), null, 10, 14, s * 52 - 20); for (const y of [24, 18]) t(tube([[-92, y, s * 79 - 20], [10, y, s * (y > 20 ? 79.4 : 81) - 20], [112, y, s * 79 - 20]], y > 20 ? 1.6 : 1, 8, 5), y > 20 ? RED : 0x3f8fa8); }
    for (let k = 0; k < 11; k++) w(cushion(16.4, 5, 128, 1.6), k % 3 ? 0xb4a88c : 0x9a947c, -76 + k * 17.4, 40 + (k * 7) % 3 * 0.5, -20, { rx: (k % 4 - 1.5) * 0.004 }); t(cushion(190, 8, 124, 3), 0x9ac4c8, 10, 34, -20);
    for (const s of [-1, 1]) { // two seats with striped cushions
        t(cushion(46, 9, 44, 4), 0x3f8fa8, 44, 56, s * 30 - 20); t(cushion(9, 52, 44, 4), 0x3f8fa8, 68, 78, s * 30 - 20, { rz: -0.16 }); for (const q of [-13, 0, 13]) { t(cushion(46.6, 9.8, 6, 3), 0xe8e4d4, 44, 56, s * 30 - 20 + q); t(cushion(9.8, 52.6, 6, 3), 0xe8e4d4, 68, 78, s * 30 - 20 + q, { rz: -0.16 }); } for (const q of [-15, 15]) i2(cyl(2, 2, 16, 7), STEEL, 44, 47, s * 30 - 20 + q);
        i2(cyl(2.6, 2.6, 34, 8), STEEL, -14, 56, s * 30 - 20, flat); for (const k of [-1, 1]) { i2(cushion(3, 13, 3, 1), STEEL, -14, 56 + k * 5, s * 30 - 20 + k * 12); t(cushion(14, 3.6, 10, 1.4), DARK, -14, 56 + k * 11, s * 30 - 20 + k * 17); }
        t(tinted(profile([[-96, 0], [70, 0], [96, 40], [40, 62], [-30, 48], [-90, 30]], 6, 2.4), faded(0xf6f4ea, 0, 14)), null, 14, 34, s * 78 - 20, { ry: s * 0.04 }); // wings: three rows of feathers over a board
        for (let row = 0; row < 3; row++) for (let k = 0; k < (level().many > 0.5 ? 7 : 4); k++) { const n = level().many > 0.5 ? 7 : 4, u = k / (n - 1), fx = -72 + u * (136 - row * 12) + row * 9, fy = 12 + row * 15 + u * 6; t(profile([[-15, -5], [6, -7], [20, 0], [6, 7], [-15, 6]], 1.8, 0.7), [0xfbf9f0, 0xe6e6dc, 0xd4dad4][row], 14 + fx, 34 + fy, s * (81.6 + row * 0.6) - 20, { ry: s * 0.04, rz: 0.22 + u * 0.3 }); }
        stuck(L.flat, x, 26, z, turn)('hire', 62, 27, 82, 50, s * 86 - 20, { ry: s > 0 ? 0 : Math.PI });
    }
    i2(torus(17, 2.6, 7, 26), DARK, 12, 84, -20, { ry: Math.PI / 2, rx: 0.5 }); for (const s of [0, 1.05, 2.1]) i2(cyl(1.3, 1.3, 32, 6), STEEL, 12, 84, -20, { rz: 0.5 * Math.cos(s), rx: s }); i2(cyl(3, 3, 44, 8), STEEL, 4, 62, -20, { rz: 0.4 });
    i2(tube([[100, 40, -84], [106, 62, -84], [106, 66, -20], [106, 62, 44], [100, 40, 44]], 2.2, 18, 6), STEEL); w(cushion(120, 5, 3, 1.4), 0xa8845a, 30, 46, 50, { ry: 0.4, rz: 0.2 }); w(cushion(26, 3, 15, 1.4), 0xc04438, -30, 34, 76, { ry: 0.4, rz: 0.2 });
    // His neck in feathers, his crown, the number he was hired under
    t = inside(L.glaze, x - 78, 40, z - 70); const neck = [[14, 0, 8], [-8, 50, 4], [-16, 110, 0], [4, 170, 0], [2, 214, 0], [-10, 240, 0]];
    t(tinted(taper(neck, u => 24 - 7 * u, 34, 20), faded(0xf6f4ea, 0, 60)), null); const curve = new THREE.CatmullRomCurve3(neck.map(q => new THREE.Vector3(...q))), v = new THREE.Vector3(); for (let k = 0; k < 14 + 40 * level().many; k++) { const u = 0.03 + (k * 0.618) % 1 * 0.62, a = k * 2.4; curve.getPointAt(u, v); const q = 24 - 7 * u; t(dome(6, 8), k % 3 ? 0xfcfaf2 : 0xdfe2da, v.x + Math.sin(a) * q * 0.96, v.y, v.z + Math.cos(a) * q * 0.96, { order: 'YXZ', ry: a, rx: 0.9, sy: 0.5, sz: 1.7, sx: 0.9 }); }
    t(tinted(ball(29, 24), faded(0xfaf8ee, -60, -40)), null, -10, 262, 0, { sz: 0.86, sx: 1.18 }); t(taper([[-36, 258, 0], [-56, 255, 0], [-80, 249, 0]], u => 13 - 9 * u, 8, 14), 0xe8802c); t(taper([[-36, 251, 0], [-54, 247, 0], [-72, 245, 0]], u => 8 - 5 * u, 6, 12), 0xc8641c); t(ball(9, 14), DARK, -37, 268, 0, { sz: 1.2, sy: 0.9 }); for (const s of [-1, 1]) { t(ball(6.4, 12), DARK, -25, 272, s * 19.4, { sz: 0.5 }); t(ball(4.4, 12), 0xfaf6e6, -26, 273, s * 21.4, { sz: 0.5 }); t(ball(2.6, 10), 0x14161a, -27.6, 272, s * 23.2, { sz: 0.5 }); t(tube([[-34, 276, s * 17], [-26, 281, s * 20], [-16, 277, s * 22]], 1.3, 6, 5), DARK); }
    const crown = inside(L.iron, x - 78, 40, z - 70, { rz: -0.12 }); for (const a of ringOf(7, q => q)) { crown(cone(4.4, 15, 6), BRASS, -42 + Math.sin(a) * 12.4, 296, Math.cos(a) * 12.4); crown(ball(1.8, 7), RED, -42 + Math.sin(a) * 12.4, 304, Math.cos(a) * 12.4); } crown(lathe([[11, 0], [14, 0], [14, 7], [12, 7]], 20), BRASS, -42, 284, 0);
    t(torus(21, 3.4, 7, 24), RED, -14, 160, 0, flat); t(profile([[0, 0], [14, -34], [4, -30], [-3, -40], [-9, 0]], 2, 0.6), RED, -33, 158, 6, { ry: -0.9 }); t(cyl(13, 13, 2, 22), BRASS, -33, 140, 0, { rz: Math.PI / 2 }); stuck(L.flat, x - 78, 40, z - 70, { ry: -Math.PI / 2 })('seven', 24, 24, 0, 140, 34.4);
    // The lever box on its post, wired to the swan
    const [sx, sy, sz] = DEEP.switch; t = inside(L.iron, sx, 0, sz); t(lathe([[0, 9], [13, 7], [16, 0]], 14), STEEL); t(cyl(4, 5, sy - 20, 10), STEEL, 0, (sy - 20) / 2, 0); for (let y = 30; y < sy - 30; y += 36) t(torus(5.4, 1.2, 5, 12), 0x6a7880, 0, y, 0, flat); t(cushion(36, 44, 18, 4), 0xc8a13a, 0, sy, 0); t(cushion(40, 4, 22, 1.6), 0x9a7a2a, 0, sy + 24, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) t(dome(1.8, 7), 0x6a5420, a * 14.6, sy + b * 18.6, 9, flat); stuck(L.flat, sx, sy, sz)('lever', 25, 31, 0, 0, 9.5);
    L.grit.push(put(tube([[sx, sy - 22, sz], [sx - 20, 60, sz - 30], [sx - 50, 6, sz - 70], [x + 60, 40, z + 40]], 2.4, 30, 6), DARK, 0, 0, 0)); for (let i = 0; i < 16; i++) { const a = i * 1.9; L.crust.push(put(rough(dome(9 + i % 3 * 2, 10), 0.4, 0.2, i), [MOSS, MOSS2][i % 2], x + Math.sin(a) * 90, 58 + (i % 3) * 12, z - 20 + Math.cos(a) * 66, { sy: 0.5 })); }
    barnacles(L.grit, 60, k => { const a = (k * 0.618) % 1, s = k % 2 ? 1 : -1; return [x - 78 + a * 180, 26 + (k * 5) % 11, z - 20 + s * (77 + (k * 5) % 11 * 0.2), { rx: s * Math.PI / 2 }]; });
}

export function buildDeep() {
    const group = new THREE.Group(), L = { rock: [], crust: [], plank: [], iron: [], grit: [], glaze: [], flat: [], glow: [] }; bottom(group); rocks(L); bellAndLamps(L); wreck(L); relics(L); all = [];
    for (const [name, size, o] of [['rock', 120, { silt: 0.5 }], ['crust', 46, { silt: 0.12 }], ['plank', 90, { silt: 0.6 }], ['iron', 90, { silt: 0.22 }], ['grit', 40, { silt: 0.4 }], ['glaze', 60, { silt: 0.28 }]]) if (L[name].length) all.push(...cells(L[name], name, size, o));
    group.add(...all, ...kelp());
    lights = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); const lit = new THREE.Mesh(bake(L.glow), lights); lit.geometry.userData = {}; lit.userData.noHit = true; group.add(lit);
    const signs = pictures(L.flat, PICS), { map } = signs.material; signs.material.dispose(); signs.material = soak(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { silt: 0.2 }); group.add(signs);
    group.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) sunk(o.material); }); wake(0.2);
    return { group, blades: null };
}
export function view(p, reach) { for (const m of all) m.visible = m.userData.ball.center.distanceTo(p) < reach + m.userData.ball.radius; }
export function wake(k) { lights?.color.setScalar(1.1 + 0.9 * k); }
