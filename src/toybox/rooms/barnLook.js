/**
 * The farmyard as it stands before anything moves: a red American barn with a gambrel roof and white X-braced doors, open at
 * both ends; the granary with its three hatches; stubble, meadow and trodden earth; wheat, poplars and a village beyond the
 * fence. What moves is in barnModels.js; the solids and the measures both follow are in barnMap.js.
 *
 *   buildBarn   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 *   slab, boards, shingles, at, crown, tree, poplar    what fieldLook.js builds with as well; redBarn: the barn alone
 *
 * Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, contactShadows, cushion, cyl, glows, groundShade, inside, noise, put, sheet, speckle, star, stream, surface, tube } from '../../world/roomKit.js';
import { BARN, COOP, CROWS, GRANARY, LOFT_POSTS, PEN, ROAD, RUTS, YARD } from './barnMap.js';
import { ladderWagon, squareBales } from './barnModels.js';

const F = groundLevel, TAU = Math.PI * 2, WHITE = 0xf6f0e0, RED = 0xb32d23, DARK = 0x2c2a2a, STEEL = 0xaeb6bc, OAK = 0x8a6440, RUST = 0x94573a, YELLOW = 0xe9b53c, GREEN = 0x5c8a3c, STONE = 0x9a9488;
const { x: BX, z0: Z0, z1: Z1, w: BW, h: BH, door: DOOR, doorH: DOORH, side: SIDE, loft: LOFT } = BARN, ZM = (Z0 + Z1) / 2, L = Z1 - Z0;
const GABLE = [[-BW / 2, 0], [BW / 2, 0], [BW / 2 - 58, 122], [0, 198], [-BW / 2 + 58, 122]]; // over the walls' top

// --- Painted surfaces: one texture is 128 units across, on whatever it is put ---------------------------------------------------------
const TILE = 128;
/** Boards side by side: [hue, saturation, lightness] and how weathered they are. */
export const boards = ([h, s, l], { wide = 16, seed = 1, worn = 0.3 } = {}) => canvasTexture(512, 512, (c, W, H) => {
    const r = stream(seed), n = Math.round(TILE / wide), w = W / n;
    for (let i = 0; i < n; i++) {
        c.fillStyle = `hsl(${h + r(-2, 2)}, ${s + r(-6, 6)}%, ${l + r(-4, 4)}%)`; c.fillRect(i * w, 0, w, H); c.save(); c.beginPath(); c.rect(i * w, 0, w, H); c.clip();
        for (let k = 0; k < 14; k++) { const x = i * w + r(0, w); c.strokeStyle = `rgba(${r() < 0.6 ? '30,10,6' : '255,230,200'},${r(0.04, 0.05 + worn * 0.4)})`; c.lineWidth = r(0.8, 2.4); c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + r(-6, 6), H * 0.3, x + r(-6, 6), H * 0.7, x, H); c.stroke(); }
        for (let k = 0; k < worn * 12; k++) { c.fillStyle = `rgba(226,206,180,${r(0.05, 0.22)})`; c.fillRect(i * w + r(0, w), r(0, H), r(1, 4), r(20, 120)); }
        if (i % 3 === 1) { const y = r(40, H - 40); c.fillStyle = 'rgba(40,14,8,0.5)'; c.beginPath(); c.ellipse(i * w + w / 2, y, 5, 9, 0, 0, TAU); c.fill(); }
        c.restore(); c.fillStyle = 'rgba(20,6,4,0.62)'; c.fillRect(i * w, 0, 3, H); c.fillStyle = 'rgba(255,225,200,0.16)'; c.fillRect(i * w + 3, 0, 2, H);
        for (const y of [60, 316]) { c.fillStyle = 'rgba(25,20,18,0.7)'; c.beginPath(); c.arc(i * w + w * 0.3, y, 2, 0, TAU); c.arc(i * w + w * 0.75, y, 2, 0, TAU); c.fill(); }
    }
}, [1 / TILE, 1 / TILE]);
export const shingles = () => canvasTexture(512, 512, (c, W, H) => { const r = stream(17), rows = 12, h = H / rows; for (let j = 0; j < rows; j++) { let x = -r(0, 30); while (x < W) { const w = r(24, 40); c.fillStyle = `hsl(${r(18, 32)}, ${r(8, 16)}%, ${r(27, 40)}%)`; c.fillRect(x, j * h, w - 1.6, h + 4); c.fillStyle = 'rgba(0,0,0,0.42)'; c.fillRect(x, j * h, w, 4); c.fillStyle = `rgba(150,160,96,${r() < 0.16 ? 0.24 : 0})`; c.fillRect(x, j * h, w, h); x += w; } } }, [1 / TILE, 1 / TILE]);
/** A box whose texture has the same size on every side. */
export function slab(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), n = g.attributes.normal, p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) + d / 2 : p.getX(i) + w / 2, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) + d / 2 : p.getY(i) + h / 2);
    return g;
}
export const at = (group, geo, mat, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, F + y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.castShadow = m.receiveShadow = true; group.add(m); return m; };

// --- The ground ------------------------------------------------------------------------------------------------------------------------------
function ground(group) {
    const { x: X, z: Z } = YARD, map = canvasTexture(1676, 2048, (c, w, h) => {
        const r = stream(6), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * k, blot = (x, z, q, color, squash = 1) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q * k); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.save(); c.translate(U(x), T(z)); c.scale(1, squash); c.fillStyle = g; c.fillRect(-q * k, -q * k, 2 * q * k, 2 * q * k); c.restore(); };
        c.fillStyle = '#8fa24c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) blot(r(-X, X), r(-Z, Z), r(60, 170), ['rgba(120,146,62,0.35)', 'rgba(170,164,84,0.4)', 'rgba(104,130,54,0.3)'][i % 3], r(0.5, 1));
        // The stubble in the north: drilled rows, tracks, straw left in swathes
        c.fillStyle = '#cdb478'; c.fillRect(0, T(430), w, h); for (let x = -X; x < X; x += 9) { c.strokeStyle = `rgba(${r() < 0.5 ? '238,210,130' : '132,98,44'},0.5)`; c.lineWidth = 2.6; c.beginPath(); for (let z = 425; z <= Z; z += 25) c.lineTo(U(x + r(-1.2, 1.2)), T(z)); c.stroke(); }
        for (let i = 0; i < 9; i++) { const x = -800 + i * 200; c.fillStyle = 'rgba(240,206,110,0.42)'; for (let z = 440; z < Z; z += 7) c.fillRect(U(x + r(-24, -14)), T(z), r(26, 46) * k, 5 * k); }
        // The pen and the yard: trodden earth, puddles of dust, straw
        c.fillStyle = '#bca37c'; c.fillRect(U(-PEN.x), T(PEN.z0), 2 * PEN.x * k, (PEN.z1 - PEN.z0 + 20) * k); for (let i = 0; i < 90; i++) blot(r(-PEN.x + 60, PEN.x - 60), r(PEN.z0 + 60, PEN.z1), r(40, 120), ['rgba(158,132,96,0.4)', 'rgba(212,190,146,0.4)', 'rgba(204,178,112,0.45)'][i % 3], r(0.5, 1));
        for (const [x, z, q] of [[-280, -170, 260], [60, -180, 300], [260, -160, 280], [-280, 140, 280], [-240, 440, 220], [560, 30, 150], [-650, -120, 190]]) blot(x, z, q, 'rgba(188,160,118,0.95)', 0.8);
        c.lineCap = 'round'; c.lineJoin = 'round'; for (const [width, color] of [[118, 'rgba(186,158,116,0.8)'], [96, 'rgba(170,142,102,0.6)']]) { c.strokeStyle = color; c.lineWidth = width * k; c.beginPath(); ROAD.forEach(([x, z]) => c.lineTo(U(x), T(z))); c.stroke(); }
        for (const s of [-30, 30]) for (const [wd, color] of [[13, 'rgba(110,76,40,0.55)'], [5, 'rgba(84,56,28,0.5)']]) { c.strokeStyle = color; c.lineWidth = wd * k; c.beginPath(); ROAD.forEach(([x, z], i) => { const a = ROAD[Math.max(0, i - 1)], b = ROAD[Math.min(ROAD.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); c.lineTo(U(x + (b[1] - a[1]) / l * s), T(z - (b[0] - a[0]) / l * s)); }); c.stroke(); }
        for (const [x, z0, z1] of RUTS) for (const s of [-24, 24]) for (const [wd, color] of [[22, 'rgba(120,92,58,0.6)'], [11, 'rgba(84,60,34,0.65)']]) { c.strokeStyle = color; c.lineWidth = wd * k; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(U(x + s + Math.sin(i * 1.7) * 2.4), T(z0 + 24 + (z1 - z0 - 30) * i / 8)); c.stroke(); }
        blot(COOP.mouth[0], COOP.mouth[1], COOP.r + 26, 'rgba(222,180,96,1)'); c.setLineDash([10, 9]); c.strokeStyle = 'rgba(255,250,230,0.85)'; c.lineWidth = 3; c.beginPath(); c.arc(U(COOP.mouth[0]), T(COOP.mouth[1]), COOP.r * k, 0, TAU); c.stroke(); c.setLineDash([]);
        for (let i = 0; i < 9000; i++) { const x = r(-X, X), z = r(-Z, Z), dry = z > 420 || (Math.abs(x) < PEN.x && z < PEN.z1) || (x > -540 && x < 440 && z > -260 && z < 420); c.strokeStyle = dry ? `hsla(${r(38, 47)}, 66%, ${r(52, 76)}%, 0.7)` : `hsla(${r(64, 92)}, 40%, ${r(28, 56)}%, 0.55)`; c.lineWidth = r(0.8, 1.9); const a = r(0, TAU), l = r(3, 9); c.beginPath(); c.moveTo(U(x), T(z)); c.lineTo(U(x) + Math.cos(a) * l, T(z) + Math.sin(a) * l); c.stroke(); }
        speckle(c, w, h, r, 7000, ['rgba(255,240,200,0.10)', 'rgba(50,34,10,0.10)'], 0.6, 1.8); for (let i = 0; i < 240; i++) { const x = r(500, X), z = r(-900, 400); c.fillStyle = ['#ffffff', '#f3d23c', '#e36a5a', '#b79be0'][i % 4]; c.beginPath(); c.arc(U(x), T(z), 1.9, 0, TAU); c.fill(); }
    });
    map.anisotropy = 16; group.add(sheet(2 * X, 2 * Z, surface(map, 1), 0, 0, 0));
    // Everything outside the fence: wheat not yet cut, meadows, a line of hills
    const n = 96, far = u => 2700 * Math.sign(u) * Math.abs(u) ** 1.6, P = [], C = [], I = [], col = new THREE.Color(), other = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = far(i / n * 2 - 1), z = far(j / n * 2 - 1), d = Math.max(Math.abs(x) - X, Math.abs(z) - Z), up = Math.max(0, Math.min(1, (d - 60) / 1500)), y = -5 + up * (60 + 330 * up * noise(x / 900 + 4, z / 900)); P.push(x, F + y, z); const strip = Math.floor(noise(Math.floor(x / 620) * 3.7, Math.floor((z + x * 0.2) / 420) * 2.9) * 5); col.set([0xd9ae4e, 0xc99a44, 0x8fa252, 0xe0bc66, 0x7f9a4c][Math.min(4, strip)]).lerp(other.set(0xb9a077), up * 0.5); C.push(col.r, col.g, col.b); if (i < n && j < n) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); land.receiveShadow = true; group.add(land);
}

// --- The barn --------------------------------------------------------------------------------------------------------------------------------------
/** White boards in a frame with a cross in it, w × h, its middle at (0, 0). */
function braced(t, w, h, z = 0) {
    const b = 9, a = Math.atan2(h - b, w - b), l = Math.hypot(w - b, h - b); for (const s of [-1, 1]) { t(cushion(b, h, 4, 1), WHITE, s * (w - b) / 2, 0, z); t(cushion(w, b, 4, 1), WHITE, 0, s * (h - b) / 2, z); t(cushion(l, b - 1, 3.4, 1), WHITE, 0, 0, z, { rz: s * a }); }
}
function barn(group, wood, matt, shiny) {
    const red = surface(boards([5, 62, 36], { seed: 3 }), 0.88), brown = surface(boards([28, 34, 38], { seed: 5, wide: 21 }), 0.95), roof = surface(shingles(), 0.95), wing = (BW - DOOR) / 2;
    // Walls: red outside, bare wood inside
    for (const s of [-1, 1]) { at(group, slab(7, BH, L), red, BX + s * (BW / 2 - 3.5), BH / 2, ZM); at(group, slab(6, BH, L - 14), brown, BX + s * (BW / 2 - 10.5), BH / 2, ZM); }
    for (const [z, out] of [[Z0, -1], [Z1, 1]]) {
        for (const s of [-1, 1]) { at(group, slab(wing, BH, 7), red, BX + s * (DOOR / 2 + wing / 2), BH / 2, z + out * 3.5); at(group, slab(wing, BH, 6), brown, BX + s * (DOOR / 2 + wing / 2), BH / 2, z - out * 3.5); }
        at(group, slab(DOOR, BH - DOORH, 7), red, BX, (BH + DOORH) / 2, z + out * 3.5); at(group, slab(DOOR, BH - DOORH, 6), brown, BX, (BH + DOORH) / 2, z - out * 3.5); at(group, profile(GABLE, 7), red, BX, BH, z + out * 3.5); at(group, profile(GABLE, 6), brown, BX, BH, z - out * 3.5);
        const t = inside(matt, BX, 0, z + out * 8, { ry: out > 0 ? 0 : Math.PI });
        for (const s of [-1, 1]) { // corner boards, the frame of the doorway, the doors themselves, slid aside on their rail
            t(cushion(13, BH, 5, 1.4), WHITE, s * (BW / 2 - 6), BH / 2, 0); t(cushion(11, DOORH + 6, 6, 1.4), WHITE, s * (DOOR / 2 + 5), DOORH / 2, 0);
            const dx = s * (DOOR / 2 + 66), d = (g, c, x, y, zz, o) => t(g, c, dx + x, DOORH / 2 - 1 + y, 9 + zz, o); d(cushion(108, DOORH - 6, 4, 1), 0xa8291f, 0, 0, 0); for (let i = -4; i <= 4; i++) d(cushion(0.9, DOORH - 14, 4.6, 0.3), 0x6f1712, i * 11.6, 0, 0); braced(d, 108, DOORH - 6, 3); d(cushion(3, 22, 5, 1.2), DARK, -s * 44, 0, 7); for (const q of [-36, 36]) { d(cushion(5, 24, 3, 1), DARK, q, 82, 2); d(cyl(6, 6, 3, 14), DARK, q, 91, 2, { rx: Math.PI / 2 }); }
        }
        t(cushion(DOOR + 24, 11, 6, 1.4), WHITE, 0, DOORH + 3, 0); t(cushion(DOOR + 252, 4, 5, 1), DARK, 0, DOORH + 15, 8); t(cushion(BW + 4, 9, 6, 1.4), WHITE, 0, BH + 2, 0);
        // The hayloft: its door, the beam with the pulley; small windows; the star every barn wears
        const hay = (g, c, x, y, zz, o) => t(g, c, x, BH + 62 + y, zz, o); hay(cushion(84, 92, 5, 1), 0xa8291f, 0, 0, 0.5); braced(hay, 84, 92, 4); hay(cushion(2.4, 88, 6, 0.6), 0x6f1712, 0, 0, 3); hay(cushion(13, 13, 96, 2), OAK, 0, 64, 26); t(new THREE.TorusGeometry(8, 2.4, 8, 22), DARK, 0, BH + 108, 62); matt.push(put(tube([[BX, BH + 100, z + out * 78], [BX + 4, 150, z + out * 80], [BX + 13, 84, z + out * 78]], 1.6, 16, 6), 0xcdb27a, 0, 0, 0));
        for (const s of [-1, 1]) { const w = (g, c, x, y, zz, o) => t(g, c, s * 122 + x, BH + 46 + y, zz, o); w(cushion(40, 46, 4, 1), WHITE, 0, 0, 0.4); w(cushion(30, 36, 5, 1), 0x4a6272, 0, 0, 0.8); w(cushion(3, 38, 6, 0.8), WHITE, 0, 0, 1); w(cushion(32, 3, 6, 0.8), WHITE, 0, 0, 1); }
        const quilt = canvasTexture(256, 256, c => { c.fillStyle = '#f6f0e0'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#24476e'; c.lineWidth = 16; c.strokeRect(8, 8, 240, 240); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.fillStyle = i % 2 ? '#24476e' : '#e0a52e'; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 56, 128 + Math.sin(a) * 56); c.lineTo(128 + Math.cos(a + 0.39) * 100, 128 + Math.sin(a + 0.39) * 100); c.lineTo(128 + Math.cos(a + 0.785) * 56, 128 + Math.sin(a + 0.785) * 56); c.fill(); } c.fillStyle = '#b32d23'; star(c, 128, 128, 34); });
        const q = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), surface(quilt, 0.8)); q.position.set(BX, F + BH + 152, z + out * 7.6); q.rotation.set(0, out > 0 ? 0 : Math.PI, Math.PI / 4, 'YXZ'); group.add(q);
    }
    // The gambrel roof: steep below, flat above, white along its edges, a cupola on the ridge
    const edge = [[BW / 2 + 24, BH - 34], [BW / 2 - 58, BH + 128], [0, BH + 206]], over = L + 52;
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
        const [a, b] = [edge[i], edge[i + 1]], l = Math.hypot(a[0] - b[0], b[1] - a[1]) + 7, tilt = Math.atan2(b[1] - a[1], a[0] - b[0]), x = BX + s * (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 + 4, m = at(group, slab(over, l, 7), roof, x, y, ZM); m.rotation.set(0, 0, 0); m.quaternion.setFromEuler(new THREE.Euler(-(Math.PI / 2 - tilt), s * Math.PI / 2, 0, 'YXZ'));
        for (const z of [Z0 - 26, Z1 + 26]) matt.push(put(cushion(l + 3, 13, 5, 1.4), WHITE, x, y - 3, z, { rz: -s * tilt }));
        if (i) for (let k = 0; k < 7; k++) matt.push(put(cushion(l - 12, 8, 7, 1), 0x6a4a30, x - s * 2, y - 11, Z0 + 24 + k * 72, { rz: -s * tilt })); else for (let k = 0; k < 7; k++) matt.push(put(cushion(l - 34, 8, 7, 1), 0x6a4a30, x - s * 9, y - 1, Z0 + 24 + k * 72, { rz: -s * tilt }));
    }
    shiny.push(put(cushion(13, 7, over + 2, 2), 0x6f7478, BX, BH + 212, ZM)); let t = inside(matt, BX, BH + 206, ZM); t(cushion(62, 46, 62, 2), WHITE, 0, 20, 0); for (const a of [0, 1, 2, 3]) for (let k = 0; k < 5; k++) t(cushion(42, 5, 3, 0.8), 0xb9b2a0, Math.sin(a * Math.PI / 2) * 32, 8 + k * 7, Math.cos(a * Math.PI / 2) * 32, { ry: a * Math.PI / 2, rx: 0.5, order: 'YXZ' }); t(new THREE.ConeGeometry(56, 36, 4), 0x4c4642, 0, 60, 0, { ry: Math.PI / 4 }); t(cyl(1.6, 2, 46, 8), DARK, 0, 96, 0); t(ball(5), YELLOW, 0, 92, 0);
    for (const s of [-1, 1]) for (const z of [Z0 + 70, ZM, Z1 - 70]) { t = inside(matt, BX + s * (BW / 2 + 2), 112, z, { ry: s * Math.PI / 2 }); t(cushion(50, 52, 5, 1), WHITE); t(cushion(38, 40, 6, 1), 0x51697a, 0, 0, 0.6); t(cushion(3, 42, 7, 0.8), WHITE, 0, 0, 1); t(cushion(40, 3, 7, 0.8), WHITE, 0, 0, 1); }
    // Inside: posts and braces, the loft full of hay, stalls, tools, a ladder
    for (const [x, z] of LOFT_POSTS) { wood.push(put(cushion(12, LOFT, 12, 2), OAK, x, LOFT / 2, z)); const s = Math.sign(x - BX); for (const q of [-1, 1]) wood.push(put(cushion(7, 54, 7, 1.4), OAK, x, LOFT - 20, z + q * 19, { rx: q * 0.8 })); wood.push(put(cushion(BW / 2 - 70, 11, 9, 2), OAK, BX + s * (BW / 4 - 24), BH + 6, z)); }
    for (const s of [-1, 1]) {
        const lx = BX + s * (BW / 2 - SIDE / 2 - 7); at(group, slab(SIDE - 12, 7, L - 32), brown, lx, LOFT + 5, ZM); wood.push(put(cushion(9, 14, L - 30, 2), OAK, BX + s * (BW / 2 - SIDE), LOFT + 1, ZM)); wood.push(put(cushion(4, 4, L - 40, 1.4), OAK, BX + s * (BW / 2 - SIDE), LOFT + 42, ZM)); for (let k = 0; k < 7; k++) wood.push(put(cushion(4, 36, 4, 1), OAK, BX + s * (BW / 2 - SIDE), LOFT + 24, Z0 + 34 + k * 69));
        const r = stream(s + 7); for (let k = 0; k < 60; k++) { const b = new THREE.IcosahedronGeometry(r(16, 32), 2), P = b.attributes.position; for (let i = 0; i < P.count; i++) { const n = 0.8 + 0.4 * noise(P.getX(i) / 5 + k, P.getY(i) / 5 + P.getZ(i) / 6); P.setXYZ(i, P.getX(i) * n, P.getY(i) * n, P.getZ(i) * n); } b.computeVertexNormals(); matt.push(put(b, [0xc9a24a, 0xb8923e, 0xd6b25c][k % 3], lx + r(-28, 34) * s, LOFT + 16 + r(0, 26), ZM + r(-L / 2 + 50, L / 2 - 50), { sy: 0.55, ry: r(0, 3) })); }
    }
    for (const [x, z, s] of [[BX - BW / 2 + 60, ZM - 60, 1], [BX + BW / 2 - 60, ZM + 70, -1]]) { for (let k = 0; k < 4; k++) wood.push(put(cushion(92, 9, 4, 1.4), [0xa67c4c, 0x96703f][k % 2], x, 8 + k * 12, z)); wood.push(put(cushion(9, 54, 10, 2), OAK, x + s * 46, 27, z)); t = inside(matt, x - s * 26, 0, z + 34, { ry: 0.3 }); t(cushion(56, 5, 26, 2), 0x7a5a3a, 0, 24, 0); t(cushion(52, 12, 22, 5, 3), 0xc9a24a, 0, 28, 0); for (const q of [-22, 22]) t(cushion(5, 24, 22, 1.4), 0x7a5a3a, q, 12, 0); }
    t = inside(wood, BX + BW / 2 - SIDE - 10, 0, ZM - 30, { rz: -0.14 }); for (const q of [-13, 13]) t(cushion(5, LOFT + 34, 5, 1.4), 0xb08a56, 0, (LOFT + 34) / 2, q); for (let k = 0; k < 9; k++) t(cyl(2, 2, 26, 8), 0xb08a56, 0, 14 + k * 18, 0, { rx: Math.PI / 2 });
    // On the west wall: a pitchfork, a rake, a scythe, a horse collar; a lantern from every other beam
    const wx = BX - BW / 2 + 16; t = inside(shiny, wx, 84, ZM + 60, { ry: Math.PI / 2, rz: 0.1 }); t(cyl(2, 2, 96, 8), 0xb08a56, 0, 0, 0); for (const q of [-9, -3, 3, 9]) t(tube([[0, -48, 0], [q, -56, 0], [q, -84, 2]], 1.1, 8, 6), STEEL); t = inside(shiny, wx, 86, ZM + 104, { ry: Math.PI / 2 }); t(cyl(2, 2, 104, 8), 0xb08a56, 0, 0, 0); t(cushion(46, 5, 4, 1.4), 0xb08a56, 0, -52, 0); for (let k = 0; k < 8; k++) t(cyl(1, 1, 12, 6), STEEL, -20 + k * 5.7, -58, 3);
    t = inside(shiny, wx, 92, ZM + 150, { ry: Math.PI / 2, rz: -0.2 }); t(cyl(2, 2, 110, 8), 0xb08a56, 0, 0, 0); t(profile([[0, 0], [30, -4], [62, -20], [40, -2], [4, 6]], 1.4), STEEL, 0, 52, 0); t = inside(matt, wx, 98, ZM + 10, { ry: Math.PI / 2 }); t(new THREE.TorusGeometry(20, 7, 10, 28).scale(0.8, 1.15, 1), 0x5a3a26); t(new THREE.TorusGeometry(17, 2, 8, 28).scale(0.8, 1.15, 1), 0xc9a54a, 0, 0, 6);
    for (const [x, z] of [[BX - 70, Z0 + 110], [BX + 70, ZM], [BX - 70, Z1 - 110]]) { t = inside(shiny, x, 150, z); t(cyl(0.8, 0.8, 50, 5), DARK, 0, 34, 0); t(cyl(8, 9, 4, 16), DARK, 0, 9, 0); t(cyl(6, 6, 13, 16), 0xffd98a, 0, 1, 0); t(cyl(8, 8, 3, 16), DARK, 0, -7, 0); }
    group.add(glows([...[BX - 70, BX + 70].flatMap((x, i) => [Z0 + 110, ZM, Z1 - 110].filter((_, k) => k % 2 === i).map(z => ({ at: [x, 150, z], w: 90, h: 90, color: 0xffb650, k: 0.4 }))), ...[-120, -30, 70, 150].map((z, i) => ({ at: [BX - 40 + i * 8, 90, ZM + z], w: 46, h: 260, color: 0xffd48a, k: 0.16, rx: 0.1, ry: Math.PI / 2 })), { at: [BX, 1, Z0 + 60], w: 200, h: 170, color: 0xffcf80, k: 0.22, rx: -Math.PI / 2 }]));
}

// --- The granary, the silo, the coop -------------------------------------------------------------------------------------------------------------------
function stores(group, wood, matt, shiny) {
    const { x, z, w, d, floor, h, ridge, hatches, chute } = GRANARY, plank = surface(boards([36, 18, 58], { seed: 11, wide: 14, worn: 0.6 }), 0.95), roof = surface(shingles(), 0.95), top = floor + h, s0 = z - d / 2;
    at(group, slab(w, h, d), plank, x, floor + h / 2, z); for (const s of [-1, 1]) at(group, profile([[-d / 2, 0], [d / 2, 0], [0, ridge - top]], 7), plank, x + s * (w / 2 - 4), top, z, { ry: Math.PI / 2 });
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) matt.push(put(cyl(17, 22, floor, 10), STONE, x + a * (w / 2 - 24), floor / 2, z + b * (d / 2 - 22)), put(cyl(25, 25, 4, 14), 0x857f74, x + a * (w / 2 - 24), floor - 2, z + b * (d / 2 - 22))); // mushroom stones: no mouse climbs those
    const tilt = Math.atan2(ridge - top, d / 2), l = (d / 2 + 14) / Math.cos(tilt); for (const s of [-1, 1]) { const m = at(group, slab(w + 34, l, 6), roof, x, (ridge + top) / 2 - 2, z + s * (d / 4 + 3.5)); m.rotation.set(0, 0, 0); m.quaternion.setFromEuler(new THREE.Euler(-(Math.PI / 2 - tilt), s > 0 ? 0 : Math.PI, 0, 'YXZ')); }
    for (const s of [-1, 1]) { matt.push(put(cushion(9, h, 9, 1.4), WHITE, x + s * w / 2, floor + h / 2, s0), put(cushion(9, h, 9, 1.4), WHITE, x + s * w / 2, floor + h / 2, z + d / 2)); for (const q of [-1, 1]) matt.push(put(cushion(5, 10, l + 4, 1.4), WHITE, x + s * (w / 2 + 17), (ridge + top) / 2 - 2, z + q * (d / 4 + 3.5), { rx: q * tilt })); } matt.push(put(cushion(w + 8, 8, 8, 1.4), WHITE, x, top - 6, s0 - 2));
    for (const [hx, hy, hz] of hatches) { matt.push(put(cushion(50, 4, 44, 1), WHITE, hx, hy - 7, hz - 20, { rx: -tilt }), put(cushion(40, 4, 34, 1), 0x1d150c, hx, hy - 6, hz - 20, { rx: -tilt })); }
    // The chute, over the wagon; the gablet above it with the weathercock's stand; a door, a ladder, sacks
    let t = inside(wood, chute[0], chute[1], chute[2] - 24, { rx: 0.5 }); t(cushion(34, 4, 62, 1), 0xa67c4c, 0, 0, 0); for (const q of [-17, 17]) t(cushion(4, 16, 62, 1), 0x8a6440, q, 6, 0); matt.push(put(cushion(44, 40, 6, 1), 0x1d150c, chute[0], chute[1] + 18, s0 - 1));
    t = inside(matt, x, 0, s0 - 22); for (const q of [-1, 1]) { t(cushion(46, 5, 54, 1.4), 0x5a4a40, q * 19, 180, 0, { rz: -q * 0.62 }); t(cushion(6, 46, 6, 1.4), OAK, q * 34, 146, 10, { rx: -0.5 }); } t(profile([[-32, 0], [32, 0], [0, 24]], 5), WHITE, 0, 166, -20); t(cyl(8, 11, 10, 14), 0x5a4a40, 0, 194, 0);
    t = inside(matt, x + 116, floor + 62, s0 - 3, { ry: Math.PI }); t(cushion(62, 112, 5, 1), 0x4f7a56, 0, 0, 0); braced(t, 62, 112, 3); t(cushion(70, 7, 30, 1.4), OAK, 0, -60, 14); t(cushion(70, 6, 24, 1.4), OAK, 0, -76, 30);
    for (const [sx, sz, a] of [[90, -46, 0.3], [70, -50, -0.5], [84, -64, 1.2]]) { t = inside(matt, x - 60 - sx, 0, s0 + sz + 26, { ry: a }); t(cushion(34, 46, 26, 11, 2), 0xc9b183, 0, 23, 0); t(cushion(13, 11, 11, 4), 0xc9b183, 0, 49, 0); t(new THREE.TorusGeometry(6.6, 1.4, 6, 16), 0x8a5a30, 0, 45, 0, { rx: Math.PI / 2 }); }
    // The silo: hoops of tin and a cap
    const [sx, sz] = [470, 110]; t = inside(shiny, sx, 0, sz); t(cyl(45, 45, 300, 32), 0xb7bfc4, 0, 150, 0); for (let k = 0; k < 15; k++) t(new THREE.TorusGeometry(45, 2, 6, 34), 0x9aa3a9, 0, 10 + k * 20, 0, { rx: Math.PI / 2 }); t(new THREE.SphereGeometry(46, 30, 12, 0, TAU, 0, Math.PI / 2), 0xc4584a, 0, 300, 0, { sy: 0.7 }); t(cyl(5, 5, 14, 12), WHITE, 0, 336, 0); for (const q of [-9, 9]) t(cyl(1.4, 1.4, 300, 6), RUST, q, 150, -49); for (let k = 0; k < 18; k++) t(cyl(1.2, 1.2, 18, 6), RUST, 0, 14 + k * 16, -49, { rz: Math.PI / 2 }); t(cyl(9, 9, 90, 16), 0xb7bfc4, -30, 262, 0, { rz: 0.9 });
    // The coop: a house on legs with a ramp, its door towards the meadow
    t = inside(matt, COOP.x, 0, COOP.z); t(cushion(COOP.w - 14, 56, COOP.d - 14, 3), 0xe2b23c, 0, 46, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) t(cushion(8, 74, 8, 1.4), WHITE, a * (COOP.w / 2 - 6), 37, b * (COOP.d / 2 - 6)); for (const s of [-1, 1]) t(cushion(COOP.w + 16, 5, COOP.d * 0.62, 1.4), 0xa8402f, 0, 88, s * 23, { rx: s * 0.5 });
    for (const s of [-1, 1]) t(profile([[-38, 0], [38, 0], [0, 22]], 4), 0xe2b23c, s * (COOP.w / 2 - 9), 74, 0, { ry: Math.PI / 2 }); t(cushion(4, 32, 26, 1), DARK, -COOP.w / 2 + 6, 38, 0); t(cushion(3, 38, 32, 1), WHITE, -COOP.w / 2 + 7.4, 39, 0); t(cushion(56, 4, 24, 1.4), 0xb08a56, -COOP.w / 2 - 18, 11, 0, { rz: 0.42 }); for (let k = 0; k < 6; k++) t(cushion(2.4, 3, 24, 0.8), OAK, -COOP.w / 2 - 39 + k * 8.6, 4 + k * 3.8, 0, { rz: 0.42 }); t(cushion(30, 22, 4, 1), 0x51697a, 10, 52, -COOP.d / 2 + 5); t(cushion(34, 3, 5, 1), WHITE, 10, 52, -COOP.d / 2 + 4);
}

// --- What stands about in the yard ------------------------------------------------------------------------------------------------------------------------
function things(wood, matt, shiny) {
    const rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 82)); for (let i = 0; i <= n; i++) matt.push(put(cushion(8, 58, 8, 2), WHITE, x0 + (x1 - x0) * i / n, 29, z0 + (z1 - z0) * i / n)); for (const y of [16, 33, 50]) for (let i = 0; i < n; i++) matt.push(put(cushion(4, 9, l / n, 1.2), i % 3 ? WHITE : 0xe6decb, x0 + (x1 - x0) * (i + 0.5) / n, y, z0 + (z1 - z0) * (i + 0.5) / n, { ry: a, rx: Math.sin(i * 7 + y) * 0.008, order: 'YXZ' })); };
    rail(-PEN.x - 6, PEN.z0 - 6, -PEN.x - 6, PEN.z1); rail(PEN.x + 6, PEN.z0 - 6, PEN.x + 6, PEN.z1); rail(-PEN.x - 6, PEN.z0 - 6, PEN.x + 6, PEN.z0 - 6);
    const X = YARD.x + 6, Z = YARD.z + 6; rail(-X, -Z, X, -Z); rail(-X, -Z, -X, Z); rail(X, -Z, X, Z); rail(-X, Z, X, Z);
    let t = inside(matt, -700, 0, -120); for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const a = (i + (j % 2) / 2) / 12 * TAU; t(cushion(20, 12, 13, 4), [STONE, 0xa8a294, 0x8b857a][(i + j) % 3], Math.sin(a) * 36, 6 + j * 12, Math.cos(a) * 36, { ry: a }); } t(cyl(29, 29, 2, 24), 0x2f4f5a, 0, 30, 0); for (const s of [-1, 1]) { t(cushion(8, 116, 8, 2), OAK, s * 40, 58, 0); t(cushion(56, 4, 66, 1.4), RED, s * 24, 124, 0, { rz: -s * 0.6 }); } t(cyl(5, 5, 78, 14), OAK, 0, 96, 0, { rz: Math.PI / 2 }); t(cyl(1.4, 1.4, 40, 6), 0xcdb27a, 0, 76, 0); t(cyl(10, 8, 15, 16), 0x7a8288, 0, 50, 0);
    t = inside(shiny, -720, 0, 180, { ry: 0.5 }); t(cushion(140, 9, 9, 2), 0x2f64a8, 0, 34, 0, { rz: 0.04 }); for (let k = 0; k < 4; k++) { t(profile([[-16, 0], [14, 4], [20, 30], [6, 34], [-6, 22]], 7, 1), STEEL, -52 + k * 32, 0, 6, { ry: 0.5 }); t(cushion(7, 26, 7, 1.6), 0x2f64a8, -50 + k * 32, 26, 2); } t(new THREE.TorusGeometry(18, 4, 8, 24), RUST, 64, 20, 18);
    t = inside(shiny, -560, 0, 330); for (const [x, z, s] of [[0, 0, 1], [-34, 12, 0.92], [-10, 36, 0.86]]) { t(cyl(15 * s, 16 * s, 34 * s, 22), 0xc3cacf, x, 17 * s, z); t(cyl(9 * s, 15 * s, 9 * s, 22), 0xb2babf, x, 38 * s, z); t(cyl(10 * s, 9 * s, 6 * s, 22), 0xd4dade, x, 45 * s, z); t(new THREE.TorusGeometry(6 * s, 1.4, 6, 14, Math.PI), 0x8a9298, x, 47 * s, z); }
    const r = stream(23); for (let j = 0; j < 5; j++) for (let i = 0; i < 12; i++) { matt.push(put(cyl(5.6, 5.8, 38, 9), [0x8a6440, 0x7a5636, 0x9a7650][(i + j) % 3], -600 + r(-2, 2), 6 + j * 11, -20 - 66 + i * 12 + (j % 2) * 5, { rz: Math.PI / 2 })); for (const s of [-1, 1]) matt.push(put(cyl(4.8, 4.8, 1, 9), 0xd9b98a, -600 + s * 19.4, 6 + j * 11, -20 - 66 + i * 12 + (j % 2) * 5, { rz: Math.PI / 2 })); }
    t = inside(shiny, 560, 0, -300); t(cyl(30, 27, 24, 28), 0x9aa3a9, 0, 12, 0); t(cyl(27.6, 27.6, 1, 28), 0x5f93a8, 0, 22, 0); t(new THREE.TorusGeometry(30, 2, 8, 34), 0x7f888e, 0, 24, 0, { rx: Math.PI / 2 }); t(cyl(3, 3, 52, 10), 0x3f6d52, 0, 26, 34); t(tube([[0, 50, 34], [0, 56, 26], [0, 46, 16]], 3, 10, 8), 0x3f6d52); t(cushion(4, 30, 5, 1.4), 0x3f6d52, 0, 54, 46, { rx: 0.9 });
    // Tractor tyres with flowers in them; the oak with a swing
    for (let k = 0; k < 3; k++) matt.push(put(new THREE.TorusGeometry(32, 11, 12, 32), [0x2f3134, 0x37393d][k % 2], -560 + k * 2, 11 + k * 18, -820 - k * 2, { rx: Math.PI / 2 })); for (let k = 0; k < 16; k++) { const a = k * 2.4, q = r(4, 24); matt.push(put(cyl(1, 1, 24, 5), GREEN, -556 + Math.sin(a) * q, 60, -824 + Math.cos(a) * q), put(ball(6, 8), [0xe0503f, 0xf1c23a, 0xf4efe2, 0xb36ac0][k % 4], -556 + Math.sin(a) * q, 73 + (k % 3) * 4, -824 + Math.cos(a) * q, { sy: 0.6 })); }
    tree(wood, matt, r, 700, -640, 1); for (const s of [-1, 1]) matt.push(put(cyl(1, 1, 170, 5), 0xcdb27a, 790 + s * 15, 125, -600)); wood.push(put(cushion(40, 5, 16, 1.6), 0xa67c4c, 790, 38, -600)); wood.push(put(cyl(7, 11, 150, 10), 0x6a4c34, 760, 214, -612, { rz: Math.PI / 2 - 0.15, ry: 0.25 }));
    // Sunflowers along the barn's west side, a milk bench, a cat's dish, a forgotten ball
    for (let k = 0; k < 15; k++) { const x = -548 + r(-8, 8), z = -70 + k * 29, h = r(92, 132), a = -2.2 + r(-0.3, 0.3); matt.push(put(cyl(1.8, 2.6, h, 7), 0x6d8f3c, x, h / 2, z)); t = inside(matt, x, h, z, { ry: a, rx: 0.35 }); t(cyl(9, 9, 4, 18), 0x4a3018, 0, 0, 3, { rx: Math.PI / 2 }); for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; t(cushion(6, 13, 1.4, 0.6), [YELLOW, 0xf4c94e][i % 2], Math.sin(q) * 14, Math.cos(q) * 14, 2, { rz: -q }); } for (let i = 0; i < 4; i++) t(cushion(17, 2, 13, 0.8), 0x6f9a3e, Math.sin(i * 2) * 11, -26 - i * 17, Math.cos(i * 2) * 9, { ry: i * 2, rz: 0.4 }); }
}
export function crown(matt, r, x, y, z, q, tints) { const g = new THREE.SphereGeometry(q, 18, 13), P = g.attributes.position, k = r(0, 90); for (let i = 0; i < P.count; i++) { const n = 0.78 + 0.42 * noise(P.getX(i) / q * 3 + k, P.getY(i) / q * 3 + P.getZ(i) / q * 2.4 + k); P.setXYZ(i, P.getX(i) * n, P.getY(i) * n, P.getZ(i) * n); } g.computeVertexNormals(); matt.push(put(g, tints[Math.floor(r(0, tints.length))], x, y, z)); }
export function tree(wood, matt, r, x, z, s) {
    wood.push(put(cyl(20 * s, 34 * s, 230 * s, 14), 0x6a4c34, x, 115 * s, z)); for (const [a, b] of [[0.7, 0], [-0.8, 1.3], [0.6, 2.6], [-0.5, 4]]) wood.push(put(cyl(7 * s, 14 * s, 130 * s, 9), 0x6a4c34, x + Math.sin(b) * 40 * s, 250 * s, z + Math.cos(b) * 40 * s, { rx: Math.cos(b) * Math.abs(a), rz: -Math.sin(b) * Math.abs(a) }));
    for (let k = 0; k < 15; k++) { const a = k * 2.4, q = Math.sqrt(k / 15) * 125 * s; crown(matt, r, x + Math.sin(a) * q, (330 + r(-34, 70) - q * 0.12) * s, z + Math.cos(a) * q, r(56, 82) * s, [0x6d8f3a, 0x7f9c42, 0x5d8036, 0x93a648]); }
}
export function poplar(wood, matt, r, x, z, h) {
    wood.push(put(cyl(8, 15, h * 0.3, 8), 0x6f5a44, x, h * 0.13, z)); const g = new THREE.SphereGeometry(1, 22, 26), P = g.attributes.position, k = r(0, 90), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = 0.74 + 0.5 * noise(Math.atan2(v.x, v.z) * 2.2 + k + v.y * 3, v.y * 9 + k), low = v.y < 0 ? 1 - 0.25 * v.y * v.y : 1 - 0.5 * v.y * v.y; P.setXYZ(i, v.x * n * low, v.y * (0.94 + 0.1 * n), v.z * n * low); } g.computeVertexNormals(); matt.push(put(g, [0x66863a, 0x738f42, 0x5a7a38][Math.floor(r(0, 3))], x, h * 0.55, z, { sx: h * 0.115, sz: h * 0.115, sy: h * 0.46 }));
}
function beyond(group, wood, matt, shiny) {
    const r = stream(51);
    for (let i = 0; i < 16; i++) poplar(wood, matt, r, -1130 + r(-14, 14), -900 + i * 128, r(480, 660)); for (let i = 0; i < 9; i++) poplar(wood, matt, r, 1160 + r(-14, 14), -940 + i * 150, r(440, 600)); for (const [x, , z] of CROWS) poplar(wood, matt, r, x * 1.34, z * 1.3, 620);
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r(-0.1, 0.1), d = r(2100, 3400); tree(wood, matt, r, Math.sin(a) * d, Math.cos(a) * d, r(0.9, 1.5)); }
    // The farmhouse over the fence, the village and its church, a wind pump whose sails turn
    const house = (x, z, s, ry, wall, roof) => { const t = inside(matt, x, 0, z, { ry, s }); t(block(190, 100, 130), wall, 0, 50, 0); t(profile([[-80, 0], [80, 0], [0, 76]], 206), roof, 0, 98, 0, { ry: Math.PI / 2 }); t(block(20, 60, 20), 0x9a5a48, 50, 160, 0); for (const q of [-58, 0, 58]) { t(block(28, 34, 4), WHITE, q, 58, 66); t(block(20, 26, 5), q ? 0x51697a : 0x7a4a30, q, 58, 66.6); } t(block(34, 62, 4), 0x4f7a56, 0, 31, 66); };
    house(-1420, 420, 2.7, 1.5, 0xf4ecd6, 0x8c4a3a); house(1500, 1500, 3, -2.4, 0xf2e2bc, 0x7a4438); house(700, 2300, 3, 3, 0xf4ecd6, 0xa0503e); house(-700, 2500, 3.2, 2.9, 0xe8d2a8, 0x6d4638); house(-1700, 2000, 3, 2.3, 0xf4ecd6, 0x934b3b);
    let t = inside(matt, 120, 40, 2900, { ry: 3.1, s: 3.4 }); t(block(110, 120, 210), 0xf4ecd6, 0, 60, 0); t(profile([[-62, 0], [62, 0], [0, 70]], 220), 0x8c4a3a, 0, 120, 0); t(block(62, 240, 62), 0xf4ecd6, 0, 120, 126); t(new THREE.ConeGeometry(48, 130, 4), 0x5a7468, 0, 305, 126, { ry: Math.PI / 4 }); t(block(4, 34, 4), YELLOW, 0, 386, 126); t(block(18, 4, 4), YELLOW, 0, 392, 126);
    const [px, pz] = [1010, 420]; for (const a of [-1, 1]) for (const b of [-1, 1]) shiny.push(put(tube([[px + a * 46, 0, pz + b * 46], [px + a * 9, 420, pz + b * 9]], 4, 2, 7), 0x8a9298, 0, 0, 0)); for (let k = 0; k < 5; k++) { const q = 44 - k * 8, y = 30 + k * 84; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; shiny.push(put(cyl(2, 2, q * 2, 6), 0x8a9298, px + Math.sin(a) * q, y, pz + Math.cos(a) * q, { rz: Math.PI / 2, ry: a, order: 'YXZ' })); } }
    shiny.push(put(cushion(26, 22, 50, 5), 0x7a8288, px, 430, pz + 6), put(profile([[0, -20], [64, -34], [64, 34], [0, 20]], 3), RED, px, 430, pz + 26, { ry: -Math.PI / 2 }));
    const blades = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; blades.push({ geo: cushion(17, 58, 2, 0.8), color: i % 4 ? 0xc3cacf : 0xc4584a, t: { x: Math.sin(a) * 56, y: Math.cos(a) * 56, rz: -a, order: 'ZYX' } }); } for (const q of [40, 78]) blades.push({ geo: new THREE.TorusGeometry(q, 1.8, 6, 40), color: 0x8a9298, t: {} }); const sails = new THREE.Mesh(bake(blades), kitMaterial({ metalness: 0.3, roughness: 0.5 })); sails.position.set(px, F + 430, pz - 24); sails.castShadow = true; sails.onBeforeRender = () => { sails.rotation.z = performance.now() / 1500; }; group.add(sails);
    // Washing on a line behind the well: it stirs
    for (const x of [-860, -640]) wood.push(put(cushion(7, 130, 7, 2), OAK, x, 65, 640)); matt.push(put(tube([[-860, 126, 640], [-750, 116, 640], [-640, 126, 640]], 1, 14, 5), WHITE, 0, 0, 0)); [[0x3f6fae, 40, 54], [WHITE, 60, 70], [0xc4584a, 36, 44], [0xe9b53c, 34, 58]].forEach(([c, w, h], i) => { const g = new THREE.PlaneGeometry(w, h, 6, 6).translate(0, -h / 2, 0), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.95 })); m.position.set(-826 + i * 50, F + 120, 640); m.castShadow = true; m.onBeforeRender = () => { const s = performance.now() / 700; m.rotation.x = 0.16 + 0.14 * Math.sin(s + i * 1.4); m.rotation.y = 0.06 * Math.sin(s * 0.7 + i); }; group.add(m); });
}
/** Wheat round the fence, stubble and grass inside it, straw everywhere: one mesh each. */
function growth(group) {
    const r = stream(77), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), many = (geo, n, colors, place) => { const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, emissive: 0x3a2c10 }), n); let k = 0; for (let i = 0; i < n; i++) { const o = place(i); if (!o) continue; mesh.setMatrixAt(k, m.compose(v.set(o[0], F + o[1], o[2]), q.setFromEuler(e.set(o[4] ?? 0, r(0, TAU), o[5] ?? 0, 'YXZ')), s.setScalar(o[3]))); mesh.setColorAt(k++, c.set(colors[i % colors.length])); } mesh.count = k; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh); };
    const tuft = (n, h, w, ear) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a) * w, z = Math.cos(a) * w, lx = x * 1.9, lz = z * 1.9, cx = Math.cos(a) * 0.9, cz = -Math.sin(a) * 0.9, H = h * (0.8 + 0.2 * Math.sin(i * 5)); P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, lx, H, lz); if (ear) P.push(lx - cx * 2.6, H * 0.84, lz - cz * 2.6, lx + cx * 2.6, H * 0.84, lz + cz * 2.6, lx * 1.2, H * 1.14, lz * 1.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); return g; };
    const X = YARD.x, Z = YARD.z; many(tuft(9, 58, 7, true), 5200, [0xe3b954, 0xd3a443, 0xeccb72, 0xc99638], i => { const d = 26 + 290 * r() ** 1.5, side = i % 4, along = r(-1, 1); return side < 2 ? [(side ? 1 : -1) * (X + d), -4, along * (Z + 300), r(0.85, 1.2)] : [along * (X + 300), -4, (side === 3 ? 1 : -1) * (Z + d), r(0.85, 1.2)]; });
    many(tuft(5, 11, 2.4), 3200, [0xd9b45c, 0xc79c44, 0xe6c878], () => { const z = r(445, Z - 8); return [Math.round(r(-X, X) / 18) * 18 + r(-1.5, 1.5), 0, z, r(0.7, 1.1)]; });
    many(tuft(7, 19, 3.4), 2600, [0x86a04a, 0x6f8f3e, 0xa3b05a, 0x5f8238], () => { const x = r(-X, X), z = r(-Z, 430); if ((Math.abs(x) < PEN.x + 14 && z < PEN.z1 + 14) || (x > -556 && x < 520 && z > -260)) return null; return [x, 0, z, r(0.7, 1.4)]; });
    many(new THREE.BoxGeometry(17, 0.7, 0.9), 2600, [0xe6c464, 0xcfa345, 0xf1d98c], i => { const pen = i % 5 < 3; return [pen ? r(-PEN.x, PEN.x) : r(-520, 420), 0.7, pen ? r(PEN.z0, PEN.z1) : r(-250, 420), r(0.6, 1.3), 0, r(-0.05, 0.05)]; });
}

/** The red barn by itself, for another place (cueLook.js), standing where it stands here. */
export function redBarn() {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; barn(group, wood, matt, shiny);
    for (const [parts, look] of [[wood, { roughness: 0.86 }], [matt, { roughness: 0.92 }], [shiny, { roughness: 0.36, metalness: 0.25 }]]) if (parts.length) { const m = new THREE.Mesh(groundShade(bake(parts), 34, 0.72), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    return group;
}

export function buildBarn(arena) {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; ground(group); barn(group, wood, matt, shiny); stores(group, wood, matt, shiny); things(wood, matt, shiny); beyond(group, wood, matt, shiny); growth(group);
    for (const [parts, look] of [[wood, { roughness: 0.86 }], [matt, { roughness: 0.92 }], [shiny, { roughness: 0.36, metalness: 0.25 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 34, 0.72), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    const cart = ladderWagon(); cart.position.set(-640, F, -560); cart.rotation.y = 0.4; group.add(cart);
    // Bales in the loft, and a stack of them by the field
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), spots = []; for (let k = 0; k < 6; k++) spots.push([BX + BW / 2 - 56, LOFT + 27 + (k % 2) * 34, Z1 - 70 - Math.floor(k / 2) * 64, Math.PI / 2 + 0.03 * k], [BX - BW / 2 + 56, LOFT + 27 + (k % 2) * 34, Z0 + 70 + Math.floor(k / 2) * 64, Math.PI / 2 - 0.03 * k]);
    const loft = squareBales(spots.length); spots.forEach(([x, y, z, a], i) => loft.setMatrixAt(i, m4.compose(new THREE.Vector3(x, F + y, z), q.setFromAxisAngle(up, a), new THREE.Vector3(1, 1, 1)))); group.add(loft);
    group.add(contactShadows(arena.solids.filter(s => ['granary', 'silo', 'coop', 'well', 'plough', 'churns', 'woodpile', 'trough', 'cart', 'oak', 'tyres'].includes(s.id) || s.id.startsWith('barn.side') || s.id.startsWith('barn.post'))));
    return { group, blades: null };
}
