/**
 * The snowed-in estate as it stands before anything moves: asphalt with its lines, kerbs and the round island; six small blocks of flats
 * with balconies, the school, a kiosk, the salt store, a climbing rocket, a carpet frame, lamps, bare trees; round it all the tall
 * blocks with a light on here and there. The snow itself, and whatever moves in it, is in snowPlay.js; the measures in snowMap.js.
 *
 *   buildEstate   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   roofs         [mesh]: what lies on each of the HOUSES, its height is scale.y (the horn brings it down)
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, cushion, cyl, glows, groundShade, inside, noise, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { BENCHES, CARPETS, CARS, FENCES, GRITTER, HOUSES, KIOSK, LAMPS, LAND, PLACE, RING, ROCKET, SALT, SCHOOL, STREET, TREES } from './snowMap.js';

const F = groundLevel, TAU = Math.PI * 2, WHITE = 0xf4f8ff, DARK = 0x2c3038, STEEL = 0x9aa4ae, CREAM = 0xf0e8d8, RED = 0xc8402f, YELLOW = 0xf0b832, BLUE = 0x3a78b8, TEAL = 0x3a8f88, WOOD = 0x8a6440;
export const roofs = [];

// --- The ground ------------------------------------------------------------------------------------------------------------------------------
function ground(group) {
    const { x: X, z: Z } = LAND, map = canvasTexture(2048, 1956, (c, w, h) => {
        const r = stream(5), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * k, fill = (x0, z0, x1, z1, color) => { c.fillStyle = color; c.fillRect(U(x0), T(z0), (x1 - x0) * k, (z1 - z0) * k); }, disc = (x, z, q, color) => { c.fillStyle = color; c.beginPath(); c.arc(U(x), T(z), q * k, 0, TAU); c.fill(); };
        c.fillStyle = '#77805a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.fillStyle = ['rgba(96,104,70,0.35)', 'rgba(140,136,96,0.3)', 'rgba(84,92,66,0.35)'][i % 3]; c.beginPath(); c.ellipse(r(0, w), r(0, h), r(30, 130), r(20, 80), r(0, 3), 0, TAU); c.fill(); }
        /** Everything that is paved, `grow` wider: pavement first, then its kerb, then the asphalt. */
        const roads = (grow, color) => { const s = STREET + grow; fill(-640 - grow, -480 - s, 640, -480 + s, color); fill(-s, -800 - grow, s, 560 + grow, color); fill(-700 - grow, -s, 700 + grow, s, color); disc(0, 0, RING.out + grow, color); disc(GRITTER.x, GRITTER.z, GRITTER.court + grow, color); disc(PLACE.x, PLACE.z, 105 + grow, color); fill(PLACE.x, 520 - s * 0.4, 0, 520 + s * 0.4, color); disc(SALT.x, SALT.z, SALT.r + grow, color); };
        roads(30, '#b9b4aa'); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '90,86,80' : '235,230,220'},0.16)`; c.fillRect(r(0, w), r(0, h), 2, 2); } roads(4, '#dcd8ce'); roads(0, '#747a84');
        speckle(c, w, h, r, 16000, ['rgba(255,255,255,0.06)', 'rgba(10,12,18,0.12)'], 0.6, 1.8); for (let i = 0; i < 30; i++) { c.strokeStyle = 'rgba(24,26,32,0.5)'; c.lineWidth = r(1, 2.4); let x = U(r(-600, 600)), y = T(i % 2 ? r(-540, -420) : r(-60, 60)); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 6; j++) c.lineTo(x += r(-22, 26), y += r(-16, 16)); c.stroke(); }
        // Lines: down the middle of the streets, round the ring, zebra crossings at its four mouths
        c.fillStyle = 'rgba(244,244,240,0.92)'; const dash = (x, z, along) => c.fillRect(U(x - (along ? 14 : 2)), T(z - (along ? 2 : 14)), (along ? 28 : 4) * k, (along ? 4 : 28) * k);
        for (let q = -620; q < 480; q += 56) if (Math.abs(q) > 90) dash(q, -480, true); for (let q = 290; q < 690; q += 56) { dash(q, 0, true); dash(-q, 0, true); } for (let q = -400; q < 540; q += 56) if (Math.abs(q) > 270) dash(0, q, false); dash(0, -600, false); dash(0, -660, false);
        for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; c.save(); c.translate(U(Math.sin(a) * RING.mid), T(Math.cos(a) * RING.mid)); c.rotate(-a); c.fillRect(-6 * k, -1.6 * k, 12 * k, 3.2 * k); c.restore(); }
        for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) { const a = i * TAU / 4; c.save(); c.translate(U(0), T(0)); c.rotate(a); c.fillRect((226) * k, (j * 23 - 6) * k, 34 * k, 12 * k); c.restore(); }
        for (const x of [540, 590, 640, 690]) c.fillRect(U(x) - 1.5, T(-600), 3, 64 * k); // places to park
        // The island: a kerb, paving in rings, a flower bed nobody sees today
        disc(0, 0, RING.in + 5, '#e8e4da'); disc(0, 0, RING.in, '#a89a88'); for (let q = 12; q < RING.in; q += 11) { c.strokeStyle = 'rgba(80,68,56,0.6)'; c.lineWidth = 1.6; c.beginPath(); c.arc(U(0), T(0), q * k, 0, TAU); c.stroke(); for (let i = 0; i < q / 1.6; i++) { const a = i / Math.floor(q / 1.6) * TAU; c.beginPath(); c.moveTo(U(Math.sin(a) * q), T(Math.cos(a) * q)); c.lineTo(U(Math.sin(a) * (q + 11)), T(Math.cos(a) * (q + 11))); c.stroke(); } }
        // Hopscotch before the school
        c.strokeStyle = 'rgba(255,240,200,0.9)'; c.lineWidth = 2.4; for (const [i, [a, b]] of [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]].entries()) { c.strokeRect(U(PLACE.x + 46 + a * 18), T(PLACE.z - 40 + b * 18), 18 * k, 18 * k); c.font = `${14 * k}px sans-serif`; c.fillStyle = 'rgba(255,240,200,0.9)'; c.fillText(String(i + 1), U(PLACE.x + 46 + a * 18) + 5 * k, T(PLACE.z - 26 + b * 18)); }
    });
    map.anisotropy = 16; group.add(sheet(2 * X, 2 * Z, surface(map, 0.92), 0, 0, 0));
    // Snow as far as one sees: a bank along the edge, where the ploughs of other years have been, and fields behind the tall blocks
    const n = 120, far = u => 2600 * Math.sign(u) * Math.abs(u) ** 1.3, P = [], C = [], I = [], over = (x, z) => Math.max(Math.abs(x) - X, Math.abs(z) - Z);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { let x = far(i / n * 2 - 1), z = far(j / n * 2 - 1); if (Math.abs(Math.abs(x) - X) < 24) x = Math.sign(x) * (X - 6); if (Math.abs(Math.abs(z) - Z) < 24) z = Math.sign(z) * (Z - 6); const d = over(x, z), bank = Math.max(0, 1 - Math.abs(d - 34) / 60), y = d < -8 ? -30 : d < 0 ? 12 : 16 + 30 * bank * (0.7 + 0.6 * noise(x / 90, z / 90)) + 4 * noise(x / 160, z / 160) + Math.max(0, d - 900) * 0.09 * noise(x / 700 + 4, z / 700); P.push(x, F + y, z); const q = 0.93 + 0.07 * noise(x / 120 + 3, z / 120); C.push(q * 0.95, q * 0.98, q); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I.filter((_, i) => { const t = Math.floor(i / 3) * 3; return ![0, 1, 2].every(q => { const v = I[t + q] * 3; return over(P[v], P[v + 2]) < -8; }); })); g.computeVertexNormals(); const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); land.receiveShadow = true; group.add(land);
}

// --- Where people live ---------------------------------------------------------------------------------------------------------------------------
/** The face of a block of flats: panels with their joints, windows, a light on here and there. */
const face = (cols, rows, tint, seed, { stairs = 4, lit = 0.16 } = {}) => canvasTexture(cols * 64, rows * 64, (c, w, h) => {
    const r = stream(seed); c.fillStyle = '#ece6da'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = i * 64, y = j * 64, stair = i % stairs === stairs - 1; if (stair) { c.fillStyle = tint; c.fillRect(x, y, 64, 64); } else if ((i + (j >> 1)) % 3 === 0) { c.fillStyle = `${tint}66`; c.fillRect(x, y, 64, 64); }
        const on = r() < lit, glass = on ? ['#ffd98a', '#ffc870', '#fff0b8'][Math.floor(r(0, 3))] : `hsl(${r(205, 222)}, ${r(22, 36)}%, ${r(36, 56)}%)`; c.fillStyle = '#faf8f2'; const [ww, wh] = stair ? [26, 38] : [42, 34]; c.fillRect(x + 32 - ww / 2 - 3, y + 13, ww + 6, wh + 6); c.fillStyle = glass; c.fillRect(x + 32 - ww / 2, y + 16, ww, wh);
        if (!stair) { c.fillStyle = '#faf8f2'; c.fillRect(x + 31, y + 16, 3, wh); if (r() < 0.5) { c.fillStyle = on ? 'rgba(255,250,230,0.75)' : 'rgba(240,240,245,0.5)'; c.fillRect(x + 11, y + 16, r(6, 13), wh); c.fillRect(x + 53 - 9, y + 16, 9, wh); } } c.fillStyle = 'rgba(248,252,255,0.96)'; c.fillRect(x + 32 - ww / 2 - 4, y + 16 + wh, ww + 8, 5);
        c.strokeStyle = 'rgba(90,84,78,0.35)'; c.lineWidth = 1.5; c.strokeRect(x, y, 64, 64);
    }
    for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(110,100,90,0.10)'; c.fillRect(r(0, w), r(0, h * 0.7), r(3, 9), r(40, 160)); }
});
function flats(group, matt, white) {
    const skins = [['#d98a5a', 3], ['#6fa3b8', 8], ['#9bb06a', 14]].map(([c, s]) => surface(face(6, 3, c, s, { stairs: 3 }), 0.95)), ends = [0xe4d6c0, 0xd4dee0, 0xdfe2c8];
    HOUSES.forEach(({ x, z, w, d, h }, i) => {
        const k = i % 3, t = inside(matt, x, 0, z), r = stream(30 + i); t(block(w, h, d), ends[k], 0, h / 2, 0); t(block(w + 5, 7, d + 5), 0x9a948a, 0, 3.5, 0); t(block(w + 7, 5, d + 7), 0xb8b0a4, 0, h, 0);
        group.add(sheet(w, h - 8, skins[k], x, h / 2 + 2, z + d / 2 + 0.6, { rx: 0 }), sheet(w, h - 8, skins[k], x, h / 2 + 2, z - d / 2 - 0.6, { rx: 0, ry: Math.PI }));
        // Balconies, each with a life of its own
        for (const s of [-1, 1]) for (let f = 0; f < 3; f++) for (const q of [-0.415, 0.085]) { const y = 6 + f * 28, bz = s * (d / 2 + 6), bx = s * q * w; t(cushion(27, 2.4, 13, 0.8), 0xcfc8bc, bx, y, bz); t(cushion(27, 10, 1.6, 0.6), [RED, YELLOW, BLUE, TEAL, 0xe8e0d0][Math.floor(r(0, 5))], bx, y + 6.4, bz + s * 6); for (const e of [-1, 1]) t(cushion(1.6, 10, 12, 0.5), 0xd8d2c6, bx + e * 13, y + 6.4, bz); white.push(put(cushion(28, 2.8, 3.6, 1.3), WHITE, x + bx, y + 12.4, z + bz + s * 6)); if (r() < 0.35) t(ball(4.4, 10), 0xe8eef4, bx + 6, y + 13, bz + s * 5.6, { sy: 0.4 }); }
        // A dish, aerials, a chimney
        t(cyl(0.7, 0.7, 26, 6), STEEL, w * 0.3, h + 22, 0); for (const q of [0, 4, 8]) t(cyl(0.5, 0.5, 14 - q, 5), STEEL, w * 0.3, h + 26 + q, 0, { rz: Math.PI / 2 }); for (const q of [-0.28, 0.05]) { t(block(13, 22, 11), 0xb0a89c, q * w, h + 12, d * 0.1); white.push(put(cushion(15, 5, 13, 2.2), WHITE, x + q * w, h + 25, z + d * 0.1)); }
        const load = new THREE.Mesh(cushion(w + 9, 14, d + 9, 5.5, 0.8).translate(0, 5, 0), new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.92 })); load.position.set(x, F + h + 1, z); load.castShadow = load.receiveShadow = true; roofs[i] = load; group.add(load);
        for (let q = 0; q < 14; q++) { const s = q % 2 ? 1 : -1, l = r(5, 15); white.push(put(new THREE.ConeGeometry(1.2, l, 6), 0xd4e8fa, x + r(-w / 2, w / 2), h - 3 - l / 2, z + s * (d / 2 + 3.6), { rx: Math.PI })); }
    });
    // The tall ones all round, in the haze
    const tall = ['#c97a50', '#5f94ac', '#8aa05c', '#c8a04a'].map((c, i) => surface(face(16, 11, c, 40 + i, { stairs: 4, lit: 0.22 }), 0.97)), r = stream(71);
    const high = (x, z, w, h, d, yaw, k) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; group.add(g); const m = (o, ...a) => { const s = sheet(...a, o); g.add(s); }; m({ rx: 0 }, w, h, tall[k], 0, h / 2, d / 2 + 0.5); m({ rx: 0, ry: Math.PI }, w, h, tall[k], 0, h / 2, -d / 2 - 0.5); const t = inside(matt, x, 0, z, { ry: yaw }); t(block(w, h, d), [0xe6d2be, 0xd6dfe0, 0xdde0c6, 0xe8dcb8][k], 0, h / 2, 0); t(block(26, 24, 22), 0xb8b0a4, -w * 0.2, h + 12, 0); t(block(26, 24, 22), 0xb8b0a4, w * 0.25, h + 12, 0); const v = inside(white, x, 0, z, { ry: yaw }); v(cushion(w + 8, 12, d + 8, 4), WHITE, 0, h + 4, 0); };
    for (const [i, [x, z, w, h, yaw]] of [[-520, -1130, 560, 330, 0], [160, -1190, 520, 400, 0], [820, -1130, 480, 330, 0.12], [1200, -420, 520, 400, Math.PI / 2], [1240, 240, 480, 330, Math.PI / 2], [-1210, -480, 520, 330, Math.PI / 2], [-1230, 160, 500, 410, Math.PI / 2], [-1180, 760, 420, 330, Math.PI / 2 - 0.1], [-90, 1210, 420, 390, 0], [420, 1160, 380, 330, 0], [1010, 1190, 440, 400, -0.2], [-620, 1300, 520, 410, 0]].entries()) high(x, z, w, h, 78, yaw, i % 4);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1, d = r(1700, 2300); high(Math.sin(a) * d, Math.cos(a) * d, r(380, 560), r(320, 470), 80, a + r(-0.3, 0.3), i % 4); }
}
function school(group, matt, white) {
    const { x, z, w, d, h } = SCHOOL, front = z - d / 2, map = canvasTexture(1024, 302, (c, W, H) => {
        const r = stream(6); c.fillStyle = '#f2dfb0'; c.fillRect(0, 0, W, H); for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const X = 16 + i * 84, Y = 14 + j * 98; if (i > 4 && i < 7 && j === 2) continue; c.fillStyle = '#fbfaf4'; c.fillRect(X, Y, 70, 66); for (let q = 0; q < 3; q++) { c.fillStyle = `hsl(208, 34%, ${r(48, 66)}%)`; c.fillRect(X + 4 + q * 22, Y + 4, 19, 58); } c.fillStyle = ['#d8604a', '#3a78b8', '#5a9a5c'][j]; c.fillRect(X, Y + 68, 70, 14);
            if (r() < 0.5) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; const u = X + r(16, 54), v = Y + 32; for (let q = 0; q < 6; q++) { c.beginPath(); c.moveTo(u, v); c.lineTo(u + Math.sin(q * 1.047) * 11, v + Math.cos(q * 1.047) * 11); c.stroke(); } } } // paper snowflakes in the windows
    });
    const t = inside(matt, x, 0, front, { ry: Math.PI }), v = inside(white, x, 0, front, { ry: Math.PI }); t(block(w, h, d), 0xf0dcae, 0, h / 2, -d / 2); group.add(sheet(w, h, surface(map, 0.95), x, h / 2, front - 0.6, { rx: 0, ry: Math.PI })); v(cushion(w + 10, 14, d + 10, 5), WHITE, 0, h + 5, -d / 2);
    t(cushion(92, 6, 38, 2), 0xb8b0a4, 0, 3, 18); t(cushion(96, 7, 44, 2), RED, 0, 48, 20); v(cushion(98, 8, 46, 3.5), WHITE, 0, 54, 20); for (const s of [-1, 1]) { t(cyl(2.6, 2.6, 44, 10), CREAM, s * 42, 25, 36); t(cushion(24, 36, 3, 1), 0x3a5a78, s * 13, 24, 1.4); t(cushion(18, 26, 4, 1), 0xa8d0e4, s * 13, 27, 1.4); }
    const sign = canvasTexture(512, 80, (c, W, H) => { c.fillStyle = '#2f5f9a'; c.beginPath(); c.roundRect(2, 2, W - 4, H - 4, 16); c.fill(); c.fillStyle = '#fff8e0'; c.font = 'bold 56px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SZKOŁA', W / 2, H / 2 + 3); }); group.add(sheet(150, 23, surface(sign, 0.8), x, h - 6, front - 3, { rx: 0, ry: Math.PI }));
    t(cyl(17, 17, 3, 30), WHITE, -150, h + 2, 2, { rx: Math.PI / 2 }); t(cushion(2, 12, 2, 0.6), DARK, -150, h + 7, 4); t(cushion(9, 2, 2, 0.6), DARK, -146, h + 2, 4);
    for (const s of [-1, 1]) { t(cyl(1.2, 1.6, 110, 8), 0xe8e8e8, s * 80, 55, 62); t(cushion(1, 12, 34, 0.4), WHITE, s * 80, 100, 80); t(cushion(1, 12, 34, 0.4), RED, s * 80, 88, 80); }
}
function things(group, matt, white, lights) {
    let t, v;
    // The kiosk, its shutter up already
    { const { x, z, w, d, h } = KIOSK; t = inside(matt, x, 0, z, { ry: 0.0 }); v = inside(white, x, 0, z); t(block(w, h, d), 0x2f8a5a, 0, h / 2, 0); t(cushion(w + 22, 5, d + 22, 2), 0xe8d8a0, 0, h + 1, 0); v(cushion(w + 20, 10, d + 20, 4), WHITE, 0, h + 8, 0); lights.push(put(new THREE.BoxGeometry(2, 24, 38), 0xffe0a0, x + w / 2 + 0.6, 38, z)); for (let i = 0; i < 10; i++) t(cushion(2, 8, 6, 0.6), [RED, YELLOW, BLUE, 0xffffff, TEAL][i % 5], w / 2 + 2, 30 + Math.floor(i / 5) * 11, -16 + (i % 5) * 8); const s = canvasTexture(256, 64, (c, W, H) => { c.fillStyle = '#fff4d0'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8402f'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KIOSK', W / 2, H / 2 + 2); }); group.add(sheet(52, 13, surface(s), x + w / 2 + 12, h - 7, z, { rx: 0, ry: Math.PI / 2 })); }
    // The salt store: open to the yard, a heap in it
    { const x = SALT.x - 85, z = SALT.z; t = inside(matt, x, 0, z); v = inside(white, x, 0, z); t(block(8, 70, 92), 0x9a8468, -34, 35, 0); for (const s of [-1, 1]) t(block(76, 70, 7), 0xa89070, 0, 35, s * 43); t(block(92, 6, 108), 0x5a6a78, 4, 73, 0, { rz: -0.08 }); v(cushion(92, 11, 108, 4), WHITE, 4, 81, 0, { rz: -0.08 }); t(new THREE.ConeGeometry(40, 48, 26), 0xd8c49a, -2, 24, 0); t(new THREE.ConeGeometry(24, 26, 20), 0xe8e4dc, 18, 13, 20); t(cushion(3, 44, 3, 1), WOOD, 30, 22, -26, { rx: 0.2, rz: -0.25 }); t(cushion(14, 17, 2, 0.8), STEEL, 35, 44, -30, { rz: -0.25 }); for (let i = 0; i < 5; i++) t(cushion(16, 9, 22, 4), 0xe8e0cc, 26 - (i % 2) * 3, 5 + Math.floor(i / 2) * 9, -20 - (i % 2) * 23 + 8); const s = canvasTexture(256, 128, (c, W, H) => { c.fillStyle = '#f0b832'; c.fillRect(0, 0, W, H); c.fillStyle = '#2c3038'; c.font = 'bold 74px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SÓL', W / 2, H / 2 + 4); }); group.add(sheet(40, 20, surface(s), SALT.x - 46, 66, z, { rx: 0, ry: Math.PI / 2 })); }
    // The climbing rocket
    { const { x, z, r: q, h } = ROCKET, at = k => q * (k < 0.7 ? 0.8 + 0.35 * Math.sin(k * 3.6) : 1.0 * Math.max(0, 1 - (k - 0.7) / 0.3) ** 0.7), c = [RED, YELLOW, BLUE]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, pts = []; for (let j = 0; j <= 10; j++) pts.push([x + Math.sin(a) * at(j / 10), j / 10 * h, z + Math.cos(a) * at(j / 10)]); matt.push(put(tube(pts, 1.6, 26, 7), c[i % 3], 0, 0, 0)); } for (let j = 1; j < 9; j++) { matt.push(put(new THREE.TorusGeometry(at(j / 10), 1.5, 7, 30), c[j % 3], x, j / 10 * h, z, { rx: Math.PI / 2 })); if (j % 2) white.push(put(new THREE.TorusGeometry(at(j / 10), 1.8, 6, 30), WHITE, x, j / 10 * h + 1.6, z, { rx: Math.PI / 2, sz: 0.6 })); } for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; matt.push(put(profile([[0, 0], [22, -34], [22, -44], [0, -30]], 3, 0.6), RED, x + Math.sin(a) * q, 46, z + Math.cos(a) * q, { ry: a - Math.PI / 2 })); } white.push(put(ball(5, 12), WHITE, x, h + 2, z)); }
    // The carpet frame, a carpet on it
    { const { x, z, w, h } = CARPETS; for (const s of [-1, 1]) matt.push(put(cyl(3, 3, h, 10), TEAL, x + s * w / 2, h / 2, z)); for (const y of [h, h * 0.62]) matt.push(put(cyl(2.4, 2.4, w, 10), TEAL, x, y, z, { rz: Math.PI / 2 })); white.push(put(cushion(w, 4, 6, 1.8), WHITE, x, h + 3, z)); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) matt.push(put(cushion(48, 7.6, 1.6, 0.6), [RED, 0xe8c070, 0x7a2a30, 0xe8c070, RED][i], x - 8, h - 6 - i * 7.4, z + s * 3)); }
    // Lamps along the streets
    for (const [x, z, a] of LAMPS) { t = inside(matt, x, 0, z, { ry: a * Math.PI / 2 }); t(cyl(2.2, 3.2, 128, 10), 0x5a646e, 0, 64); t(tube([[0, 126, 0], [0, 138, 8], [0, 140, 26]], 1.8, 12, 7), 0x5a646e); t(cushion(9, 5, 19, 2), 0x5a646e, 0, 139, 34); v = inside(white, x, 0, z, { ry: a * Math.PI / 2 }); v(cushion(9.4, 4, 19, 1.8), WHITE, 0, 143, 34); inside(lights, x, 0, z, { ry: a * Math.PI / 2 })(cushion(6, 2, 14, 0.8), 0xffe6b0, 0, 136, 34); }
    // Bare trees, a line of snow on every branch
    TREES.forEach(([x, z, s], i) => { const w = inside(matt, x, 0, z, { ry: i * 1.7 }), u = inside(white, x, 0, z, { ry: i * 1.7 }); w(cyl(6 * s, 12 * s, 100 * s, 12), 0x5a4436, 0, 50 * s, 0); for (let k = 0; k < 9; k++) { const a = k * 2.4, y = (70 + k * 11) * s, l = (74 - k * 4) * s, dx = Math.sin(a), dz = Math.cos(a), pts = [[0, y, 0], [dx * l * 0.4, y + l * 0.35, dz * l * 0.4], [dx * l * 0.72, y + l * 0.8, dz * l * 0.72], [dx * l * 0.86, y + l * 1.3, dz * l * 0.86]]; w(tube(pts, 2.7 * s, 10, 6), 0x5f4838); u(tube(pts.slice(0, 3).map(([a_, b, c]) => [a_, b + 2.5 * s, c]), 1.9 * s, 8, 5), WHITE); for (const q of [-1, 1]) { const e = pts[2], b = a + q * 0.8, f = [e[0] + Math.sin(b) * l * 0.34, e[1] + l * 0.3, e[2] + Math.cos(b) * l * 0.34]; w(tube([e, [(e[0] + f[0]) / 2, e[1] + l * 0.11, (e[2] + f[2]) / 2], f], 1.3 * s, 6, 5), 0x6a5040); u(ball(4.5 * s, 8), WHITE, f[0], f[1] + 1, f[2], { sy: 0.5 }); } } });
    // A bit of fence before every snowman
    FENCES.forEach(([x, z, w], i) => { const u = inside(matt, x, 0, z, { ry: w > 10 ? 0 : Math.PI / 2 }), q = inside(white, x, 0, z, { ry: w > 10 ? 0 : Math.PI / 2 }); for (let k = -2; k <= 2; k++) { u(cushion(7, 34, 2.4, 1), [TEAL, RED, YELLOW, BLUE, 0xe8e0d0][i], k * 10.4, 16, 0); u(new THREE.ConeGeometry(4, 6, 4), [TEAL, RED, YELLOW, BLUE, 0xe8e0d0][i], k * 10.4, 35.6, 0, { ry: Math.PI / 4, sz: 0.4 }); q(cushion(7, 3, 3.4, 1.2), WHITE, k * 10.4, 37, 0, { sy: 0.8 }); } for (const y of [12, 26]) u(cushion(50, 4, 2, 0.8), WOOD, 0, y, -2); });
    // Crows on the school, benches and bins along the paths, buried to the seat; a snowed-up car nobody will find before March
    for (const [x, z, a] of BENCHES) { t = inside(matt, x, 0, z, { ry: a }); for (const q of [-5, 0, 5]) t(cushion(44, 2.4, 4, 1), WOOD, 0, 19, q); for (const q of [24, 30]) t(cushion(44, 4, 2.4, 1), WOOD, 0, q + 3, -8); for (const s of [-1, 1]) t(cushion(4, 34, 14, 1.4), 0x4a525c, s * 17, 14, -1); inside(white, x, 0, z, { ry: a })(cushion(45, 6, 14, 2.6), WHITE, 0, 23, 0); }
    for (const [i, [x, z, a]] of CARS.entries()) { const c = [0xc8402f, 0xd8b040, 0x3a6ab0][i]; t = inside(matt, x, 0, z, { ry: a }); v = inside(white, x, 0, z, { ry: a }); t(cushion(36, 15, 74, 6), c, 0, 13, 0); t(cushion(31, 15, 38, 6), 0x5a7488, 0, 25, -3); v(cushion(37, 8, 76, 3.6), WHITE, 0, 22, 0); v(cushion(33, 11, 42, 5), WHITE, 0, 35, -3); for (const s of [-1, 1]) { t(ball(3.4, 10), 0xfff4d0, s * 12, 14, 36); t(cushion(3, 5, 4, 1.4), c, s * 19, 27, 12); } }
    for (let i = 0; i < 3; i++) { const x = SCHOOL.x + 60 + i * 34, y = SCHOOL.h + 14; t = inside(matt, x, y, SCHOOL.z - 50, { ry: i * 2 }); t(ball(5, 10), 0x24262c, 0, 4, 0, { sz: 1.5 }); t(ball(3.4, 10), 0x24262c, 0, 10, 6); t(new THREE.ConeGeometry(1.1, 6, 6), 0x3a3a3c, 0, 10, 11, { rx: Math.PI / 2 }); }
    // Wires cross the street with bunting from the first day of the holidays
    for (const z of [-330, 400]) { const pts = []; for (let i = 0; i <= 12; i++) pts.push([-80 + i * 160 / 12, 122 - 14 * Math.sin(i / 12 * Math.PI), z]); matt.push(put(tube(pts, 0.6, 20, 4), DARK, 0, 0, 0)); for (let i = 1; i < 12; i++) matt.push(put(profile([[-5, 0], [5, 0], [0, -12]], 0.8, 0.2), [RED, YELLOW, TEAL, BLUE][i % 4], pts[i][0], pts[i][1], z)); }
}

export function buildEstate() {
    const group = new THREE.Group(), matt = [], white = [], lights = []; roofs.length = 0; ground(group); flats(group, matt, white); school(group, matt, white); things(group, matt, white, lights);
    for (const [parts, look, shade] of [[matt, { roughness: 0.88 }, true], [white, { roughness: 0.95, emissive: 0x141c2a }, false]]) { const g = bake(parts), m = new THREE.Mesh(shade ? groundShade(g, 40, 0.78) : g, kitMaterial({ flatShading: false, metalness: 0, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    group.add(new THREE.Mesh(bake(lights), new THREE.MeshBasicMaterial({ vertexColors: true })));
    group.add(glows([{ at: [KIOSK.x + KIOSK.w / 2 + 14, 38, KIOSK.z], w: 130, h: 110, color: 0xffc070, k: 0.3, ry: Math.PI / 2 }]));
    return { group, blades: null };
}
