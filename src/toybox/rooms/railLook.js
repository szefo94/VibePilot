/**
 * The cellar and the model railway in it as they stand before anything moves: Grandpa's great table with its hills, houses, three
 * stations and the viaduct that was never finished; round it brick walls, preserves, coal and potatoes, one lamp over it all. What
 * moves is in railModels.js; the lines and the measures are those of railwayMap.js.
 *
 *   buildRailway   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the top of the table. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, cushion, cyl, glows, inside, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { CELLAR, GAP, HIGH, HOUSES, STATIONS, TABLE, TRACKS, TREES } from './railwayMap.js';

const F = groundLevel, TAU = Math.PI * 2, DOWN = -TABLE.drop, OAK = 0x9a6a3c, PINE = 0xc99a5c, DARK = 0x2a2c31, STEEL = 0xc2c9d0, BRICK = 0xa8553c, CREAM = 0xf3e8cf, STONE = 0xa39a8c, RED = 0xb8392c, GREEN = 0x5f8f46, BRASS = 0xd9ae5a;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), LIE = { rx: Math.PI / 2 };
const _p = {};

// --- The table ---------------------------------------------------------------------------------------------------------------------------------
function top(group, wood) {
    const { x: X, z: Z } = TABLE, map = canvasTexture(2048, 1456, (c, w, h) => { // grass, paths and a pond, painted on the boards
        const r = stream(21), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * k;
        c.fillStyle = '#6f9a4c'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 170; i++) { const x = r(0, w), y = r(0, h), q = r(40, 150), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, ['rgba(150,176,88,0.35)', 'rgba(72,112,52,0.35)', 'rgba(176,164,96,0.25)'][i % 3]); g.addColorStop(1, 'rgba(90,130,60,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
        speckle(c, w, h, r, 26000, ['rgba(220,232,150,0.2)', 'rgba(40,74,28,0.22)', 'rgba(120,150,60,0.25)'], 0.7, 2.4);
        c.lineCap = c.lineJoin = 'round'; for (const [wd, color] of [[30, 'rgba(120,98,62,0.5)'], [22, '#cdb381']]) { c.strokeStyle = color; c.lineWidth = wd * k; for (const way of [[[-215, -418], [-215, -300], [-150, -160], [40, -165], [90, -40], [90, 60], [0, 160], [-215, 300], [-215, 420]], [[90, 40], [200, 120], [430, 180]], [[-150, -160], [-330, -170], [-400, -215]], [[-215, 300], [-330, 180]]]) { c.beginPath(); way.forEach(([x, z]) => c.lineTo(U(x), T(z))); c.stroke(); } }
        for (const [q, color] of [[1, '#e0d3a2'], [0.86, '#5fa4bd'], [0.6, '#4a8caa']]) { c.fillStyle = color; c.beginPath(); c.ellipse(U(410), T(60), 62 * q * k, 46 * q * k, 0.3, 0, TAU); c.fill(); }
        // Ballast under every track
        for (const [wd, color] of [[42, 'rgba(70,64,56,0.45)'], [34, '#8f877a']]) { c.strokeStyle = color; c.lineWidth = wd * k; for (const [id, t] of Object.entries(TRACKS)) { if (id === 'v0') continue; c.beginPath(); for (let s = 0; s <= t.length; s += 8) { t.at(s, _p); if (_p.y < 6) c.lineTo(U(_p.x), T(_p.z)); } c.stroke(); } }
        speckle(c, w, h, r, 9000, ['rgba(255,255,240,0.08)', 'rgba(30,26,20,0.1)'], 0.8, 1.8);
    });
    group.add(sheet(2 * X, 2 * Z, surface(map, 0.95), 0, -0.4, 0));
    for (const s of [-1, 1]) { wood.push(put(cushion(2 * X + 36, 34, 18, 3), PINE, 0, -13, s * (Z + 9)), put(cushion(18, 34, 2 * Z, 3), PINE, s * (X + 9), -13, 0)); for (const x of [-1, 0, 1]) wood.push(put(block(34, TABLE.drop - 28, 34), OAK, x * (X - 60), (DOWN - 28) / 2, s * (Z - 50))); wood.push(put(block(2 * X - 90, 26, 22), OAK, 0, DOWN + 70, s * (Z - 50))); }
}
/** Sleepers and rails along every track, the bed of the old line, its embankment and its arches. */
function rails(group, wood, matt, steel) {
    const beds = []; for (const [id, t] of Object.entries(TRACKS)) {
        if (id === 'v0') continue;
        const n = Math.round(t.length / 15), left = [], right = [];
        for (let i = 0; i < n; i++) beds.push({ ...t.at((i + 0.5) / n * t.length, {}) });
        const m = Math.max(4, Math.round(t.length / 22)); for (let i = 0; i <= m; i++) { t.at(i / m * t.length, _p); const c = Math.cos(_p.h) * 13, s = -Math.sin(_p.h) * 13; left.push([_p.x + c, _p.y + 3, _p.z + s]); right.push([_p.x - c, _p.y + 3, _p.z - s]); }
        for (const r of [left, right]) steel.push(put(tube(r, 1.3, m, 5), STEEL, 0, 0, 0));
    }
    const one = bake([{ geo: cushion(36, 3, 6, 1), color: 0xffffff, t: {} }]), sleepers = new THREE.InstancedMesh(one, kitMaterial({ flatShading: false, roughness: 0.9 }), beds.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), u = new THREE.Vector3(1, 1, 1), tint = new THREE.Color(), r = stream(5);
    beds.forEach((b, i) => { sleepers.setMatrixAt(i, m4.compose(v.set(b.x, F + b.y + 0.9, b.z), q.setFromEuler(e.set(0, b.h, 0)), u)); sleepers.setColorAt(i, tint.setHex(0x7a5232).multiplyScalar(r(0.8, 1.2))); }); sleepers.receiveShadow = true; sleepers.frustumCulled = false; group.add(sleepers);
    for (const id of ['v1', 'v2']) { // earth while it is low, then stone arches
        const t = TRACKS[id]; for (let s = 13; s < t.length; s += 26) {
            t.at(s, _p); if (_p.y < 2) continue; const { x, z, h, y } = _p, crossing = Math.abs(Math.abs(z) - 380) < 34 || Math.abs(Math.abs(z) - 324) < 34 || Math.abs(z + 520) < 30 || (Math.abs(x) < 130 && Math.abs(z) < 34 && y < HIGH - 1);
            matt.push(put(cushion(40, 5, 28, 1), 0x8f8678, x, y - 3, z, { ry: h })); for (const k of [-1, 1]) matt.push(put(cushion(2.4, 7, 28, 0.8), y > 30 ? STONE : 0x7d8f58, x + Math.cos(h) * 20 * k, y, z - Math.sin(h) * 20 * k, { ry: h }));
            if (y < 26) matt.push(put(profile([[-20, y - 4], [20, y - 4], [20 + y * 0.55, 0], [-20 - y * 0.55, 0]], 27), 0x7f9a4e, x, 0, z, { ry: h }));
            else if (!crossing && Math.round(s / 26) % 3 === 0) { matt.push(put(cushion(34, y - 6, 13, 1.4), BRICK, x, (y - 6) / 2, z, { ry: h }), put(cushion(39, 5, 17, 1.4), STONE, x, 2.5, z, { ry: h }), put(cushion(38, 5, 24, 1.4), STONE, x, y - 8, z, { ry: h })); }
        }
    }
    // Either side of the gap: a red board, and scaffolding that somebody meant to come back to
    for (const [z, s] of [[GAP.z0 + 12, 1], [GAP.z1 - 12, -1]]) { matt.push(put(cushion(40, HIGH - 6, 18, 1.4), BRICK, GAP.x, (HIGH - 6) / 2, z), put(cushion(46, 6, 24, 1.4), STONE, GAP.x, HIGH - 9, z)); for (const x of [-26, 26]) wood.push(put(cyl(1.6, 1.6, HIGH + 34, 8), PINE, GAP.x + x, (HIGH + 34) / 2, z - s * 22)); for (const y of [26, 60, 96]) wood.push(put(cushion(60, 2, 5, 0.6), PINE, GAP.x, y, z - s * 22)); }
    for (const x of [-26, 26]) matt.push(put(cushion(3, 26, 3, 1), CREAM, GAP.x + x, HIGH + 12, GAP.z0 + 22)); matt.push(put(cushion(5, 12, 20, 1), RED, GAP.x - 26, HIGH + 26, GAP.z0 + 22), put(cushion(5, 12, 20, 1), RED, GAP.x + 26, HIGH + 26, GAP.z0 + 22));
}

// --- What stands on it -------------------------------------------------------------------------------------------------------------------------
const WALLS = [0xf3e0b8, 0xe6b89a, 0xd8d6c2, 0xf0cfa0, 0xc8d6d2], ROOFS = [0xb0452f, 0x8a3a30, 0x4f6272, 0x9a5a34];
function house(matt, lights, x, z, s, ry, i) {
    const at = inside(matt, x, 0, z, { ry, s }), glow = inside(lights, x, 0, z, { ry, s }), w = 46 + (i % 3) * 8, h = 30 + (i % 2) * 12;
    at(cushion(w + 3, 5, 39, 1), STONE, 0, 2.5); at(cushion(w, h, 36, 1.4), WALLS[i % 5], 0, h / 2 + 4); at(profile([[-23, 0], [0, 21], [23, 0], [20, -1], [0, 17], [-20, -1]], w + 9, 0.6), ROOFS[i % 4], 0, h + 3, 0, { ry: Math.PI / 2 }); at(profile([[-18, 0], [0, 16], [18, 0]], w - 1), WALLS[i % 5], 0, h + 3, 0, { ry: Math.PI / 2 });
    at(cushion(7, 20, 7, 1), BRICK, w * 0.28, h + 18, 5); at(cushion(9, 16, 2, 0.8), OAK, -w * 0.2, 12, 18.4);
    for (const q of [-1, 1]) for (const dx of i % 3 ? [-0.32, 0.05, 0.34] : [-0.28, 0.28]) { if (q > 0 && dx < -0.1) continue; at(cushion(10, 11, 1.4, 0.6), CREAM, dx * w, h * 0.62, q * 18); glow(new THREE.BoxGeometry(7.4, 8.4, 1), 0xffd890, dx * w, h * 0.62, q * 18.5); }
}
function tree(matt, x, z, s, i) {
    const at = inside(matt, x, 0, z, { ry: i, s }); at(cyl(2.4, 3.6, 18, 8), 0x6f4a2c, 0, 9);
    if (i % 3) for (let k = 0; k < 4; k++) at(new THREE.ConeGeometry(19 - k * 4, 22 - k * 2, 12), [0x3f6e3a, 0x477a40, 0x4f8546, 0x5a9250][k], 0, 24 + k * 13);
    else for (const [dx, y, dz, r] of [[0, 34, 0, 16], [9, 28, 5, 11], [-9, 29, -4, 12], [2, 27, -9, 10], [-3, 44, 3, 11]]) at(new THREE.IcosahedronGeometry(r, 1), [GREEN, 0x6f9f4c, 0x548040][(i + r) % 3], dx, y, dz);
}
/** A platform and its building; `sign` paints the name board. */
function station(group, matt, wood, lights, { id, name, at: [x, z], ry }, i) {
    const at = inside(matt, x, 0, z, { ry }), w = inside(wood, x, 0, z, { ry }), glow = inside(lights, x, 0, z, { ry }), long = i ? 200 : 236, wide = i === 0 ? 60 : 58, color = [0xc65a3c, 0xb04a6a, 0xa88a4a][i]; // +z is the side of the track (south: +z)
    at(cushion(long, 10, wide, 1.6), 0xb7ada0, 0, 5); at(cushion(long, 2, 4, 0.6), CREAM, 0, 10.6, wide / 2 - 3); for (let k = -3; k <= 3; k++) at(cushion(1, 10.4, wide + 0.6, 0.3), 0x91887c, k * long / 7.2, 5);
    at(cushion(84, 40, 30, 1.6), color, -20, 30, -12); at(profile([[-24, 0], [0, 19], [24, 0], [21, -1.4], [0, 15], [-21, -1.4]], 96, 0.6), 0x4a4f5a, -20, 49, -12, { ry: Math.PI / 2 }); at(profile([[-15, 0], [0, 12], [15, 0]], 83), color, -20, 49, -12, { ry: Math.PI / 2 });
    for (const dx of [-50, -32, 10]) { at(cushion(11, 15, 1.4, 0.6), CREAM, dx, 31, 3.4); glow(new THREE.BoxGeometry(8, 12, 1), 0xffd890, dx, 31, 4); } at(cushion(14, 25, 2, 0.8), 0x5a3a24, -11, 22, 3.6);
    at(cushion(98, 2.6, 22, 0.8), 0x6a717c, -20, 45, 13); for (const dx of [-64, -20, 24]) w(cyl(1.4, 1.4, 34, 8), CREAM, dx, 27, 22); for (const dx of [44, 74]) { w(cushion(20, 2, 7, 0.6), PINE, dx, 17, 2); w(cushion(20, 7, 1.6, 0.6), PINE, dx, 22, -1.4); at(cushion(2, 7, 6, 0.6), DARK, dx, 13.4, 2); }
    for (const dx of [-long / 2 + 10, long / 2 - 10]) { at(cyl(1, 1.6, 44, 8), DARK, dx, 32, 14); at(cushion(10, 2, 10, 0.8), DARK, dx, 56, 14); glow(ball(3.6, 12), 0xffe2a0, dx, 52, 14); }
    const board = canvasTexture(512, 96, (c, a, b) => { c.fillStyle = '#24416a'; c.fillRect(0, 0, a, b); c.strokeStyle = '#f3e8cf'; c.lineWidth = 6; c.strokeRect(9, 9, a - 18, b - 18); c.fillStyle = '#f3e8cf'; c.font = '700 50px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText({ central: 'PIWNICA GŁ.', jam: 'SŁOIKOWO', potato: 'KARTOFLISKO' }[id], a / 2, b / 2 + 3, a - 40); });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(72, 13.5), new THREE.MeshStandardMaterial({ map: board, roughness: 0.6 })); s.position.set(x + Math.sin(ry) * 24.6 - Math.cos(ry) * 20, F + 53, z + Math.cos(ry) * 24.6 + Math.sin(ry) * 20); s.rotation.y = ry; group.add(s);
    // What each lives on: suitcases · jars · potatoes
    if (i === 0) { for (const [dx, c, q] of [[56, 0x8a4f2a, 1], [68, 0x3f6186, 0.8], [90, RED, 0.9]]) { at(cushion(13 * q, 10 * q, 6, 1.4), c, dx, 10 + 5 * q, 15); at(new THREE.TorusGeometry(2.4, 0.6, 6, 12), DARK, dx, 10 + 10 * q, 15); } tower(at); }
    if (i === 1) for (let k = 0; k < 9; k++) { const dx = 40 + (k % 5) * 12, dz = k < 5 ? -14 : -4; at(cyl(5, 5, 11, 16), [0xc8385a, 0xe09a2a, 0x7a3a8a, 0x5f9a4a][k % 4], dx, 16, dz); at(cyl(5.2, 5.2, 2.4, 16), CREAM, dx, 22.6, dz); }
    if (i === 2) for (let k = 0; k < 22; k++) { const a = k * 2.4, q = Math.sqrt(k) * 4.4; at(ball(5, 8), [0xc09a5c, 0xb48c50, 0xcaa668][k % 3], 62 + Math.cos(a) * q, 14 + (22 - k) * 0.5, -10 + Math.sin(a) * q * 0.7, { sx: 1.3, ry: k }); }
}
/** The clock tower of Cellar Central, for a clock with hands of its own (CLOCK). */
export const CLOCK = Object.freeze([-215 - 86, 104, -450 + 11.5]);
function tower(at) { at(cushion(30, 96, 26, 2), 0xb7502f, -86, 48, -6); at(cushion(34, 5, 30, 1), CREAM, -86, 80, -6); at(cushion(32, 34, 26, 2), CREAM, -86, 103, -6); at(new THREE.ConeGeometry(25, 26, 4), 0x4a4f5a, -86, 133, -6, { ry: Math.PI / 4 }); at(cyl(14.4, 14.4, 3, 40), DARK, -86, 104, 8, LIE); at(cyl(13, 13, 3.4, 40), 0xfffaf0, -86, 104, 8.4, LIE); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; at(new THREE.BoxGeometry(1, k % 3 ? 2 : 3.6, 0.6), DARK, -86 + Math.sin(a) * 10.6, 104 + Math.cos(a) * 10.6, 10.3, { rz: -a }); } }
/** The hills: papier mâché over chicken wire; the old line goes into the one in the south-east (PORTAL) and nobody knows how far. */
export const PORTAL = Object.freeze([205, 6, -450]);
function hills(matt, lights) {
    for (const [x, z, r, h] of [[-830, 380, 74, 90], [-815, -420, 66, 70], [835, 330, 60, 84], [850, 60, 44, 50], [840, -400, 52, 60], [-20, 590, 90, 40], [420, 600, 70, 34]]) { matt.push(put(new THREE.SphereGeometry(r, 22, 12, 0, TAU, 0, Math.PI / 2), 0x7f9f56, x, -2, z, { sy: h / r })); for (let k = 0; k < 4; k++) matt.push(put(new THREE.DodecahedronGeometry(r * 0.17), STONE, x + Math.cos(k * 2 + r) * r * 0.8, h * 0.28, z + Math.sin(k * 2 + r) * r * 0.8, { ry: k })); }
    for (let k = 0; k < 11; k++) { const a = k / 10 * Math.PI; matt.push(put(cushion(9, 11, 14, 1.4), k === 5 ? CREAM : STONE, PORTAL[0], 46 + Math.sin(a) * 33, PORTAL[2] - Math.cos(a) * 33, { rx: Math.PI / 2 - a })); } // the arch stands across the track, which runs along +x here
    for (const s of [-1, 1]) for (let y = 0; y < 5; y++) matt.push(put(cushion(9, 10, 12, 1.4), STONE, PORTAL[0], 5 + y * 9.6, PORTAL[2] + s * 33));
}

// --- The cellar --------------------------------------------------------------------------------------------------------------------------------
function cellar(group, matt, wood, lights) {
    const { x: X, z: Z, h: H } = CELLAR, r = stream(8), y0 = DOWN, tall = H - DOWN;
    const floor = canvasTexture(1024, 1024, (c, w, h) => { c.fillStyle = '#6a6058'; c.fillRect(0, 0, w, h); for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) { c.fillStyle = `hsl(26, 9%, ${r(34, 44)}%)`; c.beginPath(); c.roundRect((i + (j % 2) / 2) * w / 14 + 3, j * h / 14 + 3, w / 14 - 6, h / 14 - 6, 9); c.fill(); } speckle(c, w, h, r, 6000, ['rgba(255,240,220,0.07)', 'rgba(20,14,10,0.12)'], 1, 4); });
    group.add(sheet(2 * X, 2 * Z, surface(floor, 0.95), 0, y0, 0));
    const brick = canvasTexture(1024, 512, (c, w, h) => { c.fillStyle = '#8c8274'; c.fillRect(0, 0, w, h); for (let j = 0; j < 20; j++) for (let i = -1; i < 20; i++) { c.fillStyle = `hsl(${r(10, 20)}, ${r(26, 38)}%, ${r(32, 45)}%)`; c.beginPath(); c.roundRect((i + (j % 2) / 2) * w / 20 + 2, j * h / 20 + 2, w / 20 - 4, h / 20 - 4, 3); c.fill(); } speckle(c, w, h, r, 5000, ['rgba(255,240,220,0.08)', 'rgba(20,10,6,0.14)'], 1, 3); for (let i = 0; i < 9; i++) { const x = r(0, w), g = c.createRadialGradient(x, 0, 0, x, 0, r(60, 160)); g.addColorStop(0, 'rgba(230,224,210,0.35)'); g.addColorStop(1, 'rgba(230,224,210,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } });
    const wall = surface(brick, 0.95), mid = (H + DOWN) / 2; group.add(sheet(2 * X, tall, wall, 0, mid, Z, { rx: 0, ry: Math.PI }), sheet(2 * X, tall, wall, 0, mid, -Z, { rx: 0 }), sheet(2 * Z, tall, wall, X, mid, 0, { rx: 0, ry: -Math.PI / 2 }), sheet(2 * Z, tall, wall, -X, mid, 0, { rx: 0, ry: Math.PI / 2 }));
    group.add(sheet(2 * X, 2 * Z, new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 1 }), 0, H, 0, { rx: Math.PI / 2 })); for (let x = -1000; x <= 1000; x += 250) wood.push(put(block(34, 38, 2 * Z), OAK, x, H - 19, 0));
    // Preserves along the north and the east wall: jars by the hundred
    const jars = [], shelf = (x, z, long, ry) => { const w = inside(wood, x, 0, z, { ry }); for (let j = 0; j < 4; j++) w(cushion(long, 12, 96, 2), PINE, 0, y0 + 90 + j * 150); for (const s of [-1, 1]) w(block(16, 640, 96), OAK, s * long / 2, y0 + 320); for (let j = 0; j < 4; j++) for (let i = 0; i < long / 52 - 1; i++) if (r() < 0.86) { const dx = -long / 2 + 40 + i * 52; jars.push([x + Math.cos(ry) * dx + Math.sin(ry) * r(-10, 14), y0 + 96 + j * 150, z - Math.sin(ry) * dx + Math.cos(ry) * r(-10, 14), r(0.8, 1.1)]); } };
    shelf(-420, Z - 56, 760, Math.PI); shelf(480, Z - 56, 760, Math.PI); shelf(X - 56, 260, 620, -Math.PI / 2);
    const glass = bake([{ geo: lathe([[0, 0], [20, 0], [22, 5], [22, 62], [16, 72], [16, 76], [0, 76]], 16), color: 0xffffff, t: {} }]), lids = bake([{ geo: cyl(18, 18, 9, 16), color: 0xffffff, t: { y: 79 } }]), jar = new THREE.InstancedMesh(glass, kitMaterial({ flatShading: false, roughness: 0.18, metalness: 0.05 }), jars.length), lid = new THREE.InstancedMesh(lids, kitMaterial({ flatShading: false, roughness: 0.5, metalness: 0.2 }), jars.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), u = new THREE.Vector3(), tint = new THREE.Color();
    jars.forEach(([x, y, z, k], i) => { m4.compose(v.set(x, F + y, z), q, u.set(k, k * (0.9 + (i % 4) * 0.08), k)); jar.setMatrixAt(i, m4); lid.setMatrixAt(i, m4); jar.setColorAt(i, tint.setHex([0xb8323c, 0xd98a2a, 0x7f9a3c, 0x6a2a5a, 0xe0b45a, 0x9a3a2a][i * 7 % 6])); lid.setColorAt(i, tint.setHex([0xe0c070, 0xc8d0d8, 0xc23a34, 0xf0e6d0][i * 5 % 4])); }); jar.frustumCulled = lid.frustumCulled = false; group.add(jar, lid);
    // Stairs up to the kitchen in the west, light under the door; the window at the pavement, snow on it
    for (let i = 0; i < 11; i++) wood.push(put(cushion(200, 16, 62, 3), OAK, -X + 110, y0 + 40 + i * 62, -420 + i * 54)); for (const s of [0, 200]) wood.push(put(block(12, 40, 880), OAK, -X + 10 + s, 140, -150, { rx: -0.85 }));
    const pane = canvasTexture(256, 160, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1d2c58'); g.addColorStop(1, '#5a78b8'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,255,255,${r(0.4, 0.95)})`; c.beginPath(); c.arc(r(0, w), r(0, h), r(0.8, 2.6), 0, TAU); c.fill(); } c.fillStyle = '#eef4ff'; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 8; i++) c.lineTo(i * w / 8, h - 34 - Math.sin(i * 1.3) * 10); c.lineTo(w, h); c.fill(); });
    group.add(sheet(300, 150, new THREE.MeshBasicMaterial({ map: pane }), 520, H - 140, -Z + 3, { rx: 0 })); for (const x of [370, 520, 670]) wood.push(put(cushion(12, 166, 14, 2), CREAM, x, H - 140, -Z + 6)); for (const y of [-218, -62]) wood.push(put(cushion(320, 12, 16, 2), CREAM, 520, H + y, -Z + 6));
    // The boiler, the coal, the potatoes, a sledge, a bicycle's wheel
    let t = inside(matt, 880, y0, -Z + 130); t(cyl(105, 112, 330, 34), 0x3f5f6a, 0, 165); t(cyl(114, 114, 14, 34), BRASS, 0, 60); t(cyl(114, 114, 14, 34), BRASS, 0, 300); t(lathe([[112, 0], [80, 46], [24, 60], [0, 60]], 34), 0x3f5f6a, 0, 330); t(cushion(96, 74, 14, 5), DARK, 0, 130, 106); t(tube([[0, 380, 0], [0, 720, 0], [-90, 860, -60], [-90, 1010, -60]], 24, 26, 12), 0x5a646c); for (const s of [-1, 1]) t(tube([[s * 60, 340, 0], [s * 130, 420, -40], [s * 130, 1010, -80]], 10, 22, 8), 0xb8693c);
    lights.push(put(new THREE.BoxGeometry(70, 12, 3), 0xff8a30, 880, y0 + 118, -Z + 244), put(new THREE.BoxGeometry(70, 12, 3), 0xffb050, 880, y0 + 142, -Z + 244));
    t = inside(matt, -560, y0, -Z + 130); const w = inside(wood, -560, y0, -Z + 130); for (let j = 0; j < 4; j++) for (const s of [-1, 1]) { w(cushion(340, 34, 9, 2), PINE, 0, 24 + j * 44, s * 92); w(cushion(9, 34, 184, 2), PINE, s * 168, 24 + j * 44, 0); } for (let i = 0; i < 90; i++) { const a = i * 2.4, k = Math.sqrt(i / 90); t(ball(24, 8), [0xc09a5c, 0xb48c50, 0xcaa668][i % 3], Math.cos(a) * k * 140, 170 + (1 - k) * 60, Math.sin(a) * k * 70, { sx: 1.3, ry: i }); }
    t = inside(matt, 120, y0 + 300, -Z + 30); t(new THREE.TorusGeometry(110, 9, 10, 44), DARK, 0, 0, 0); t(new THREE.TorusGeometry(100, 3, 8, 44), STEEL, 0, 0, 0); for (let i = 0; i < 16; i++) t(cyl(1.2, 1.2, 200, 5), STEEL, 0, 0, 0, { rz: i / 16 * Math.PI }); t(cyl(9, 9, 22, 14), STEEL, 0, 0, 0, LIE);
    for (const s of [-1, 1]) { wood.push(put(tube([[-160, y0 + 30, -Z + 60 + s * 0], [-160 + s * 34, y0 + 60, -Z + 60], [-160 + s * 34, y0 + 340, -Z + 40], [-160 + s * 34, y0 + 420, -Z + 66]], 7, 18, 8), OAK, 0, 0, 0)); } for (let i = 0; i < 6; i++) wood.push(put(cushion(100, 8, 10, 2), RED, -160, y0 + 110 + i * 44, -Z + 56));
    // Grandpa's controller at the table's edge, its lead, and the lamp over everything
    t = inside(matt, 560, 0, -610); t(cushion(110, 26, 52, 5), 0x3a3f46, 0, 13); t(cyl(15, 17, 14, 24), RED, -28, 32); t(cushion(4, 5, 14, 1), CREAM, -28, 40, -5); for (let i = 0; i < 3; i++) t(cyl(4, 4, 6, 14), [0x5fbf6a, BRASS, 0xc23a34][i], 12 + i * 16, 29, 8); matt.push(put(tube([[620, 8, -610], [700, 4, -626], [760, -40, -664], [780, DOWN, -700]], 3.4, 26, 7), DARK, 0, 0, 0));
    matt.push(put(cyl(3, 3, 130, 8), DARK, 0, H - 65, 0), put(lathe([[14, 40], [22, 34], [110, 0], [116, -4], [108, -2], [20, 28], [12, 34]], 40), 0x2f6a4c, 0, H - 166, 0)); lights.push(put(ball(24, 18), 0xfff0c0, 0, H - 160, 0));
    group.add(glows([{ at: [0, 1.6, 0], w: 1500, h: 1100, color: 0xffd890, k: 0.16, rx: -Math.PI / 2 }, { at: [880, y0 + 130, -Z + 262], w: 520, h: 420, color: 0xff8a40, k: 0.4 }, { at: [520, H - 140, -Z + 8], w: 620, h: 420, color: 0x7a9ae8, k: 0.3 }]));
}

export function buildRailway() {
    const group = new THREE.Group(), wood = [], matt = [], steel = [], lights = [];
    top(group, wood); rails(group, wood, matt, steel);
    HOUSES.forEach(([x, z, s, ry], i) => house(matt, lights, x, z, s, ry, i)); TREES.forEach(([x, z, s], i) => tree(matt, x, z, s, i)); STATIONS.forEach((s, i) => station(group, matt, wood, lights, s, i));
    hills(matt, lights); cellar(group, matt, wood, lights);
    for (const [parts, look] of [[wood, { roughness: 0.75 }], [matt, { roughness: 0.8 }], [steel, { roughness: 0.3, metalness: 0.55 }]]) { const mesh = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, metalness: 0.03, side: THREE.DoubleSide, ...look })); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
    const shine = new THREE.Mesh(bake(lights), new THREE.MeshBasicMaterial({ vertexColors: true })); group.add(shine);
    group.traverse(o => { if (o.isMesh) { o.userData.noHit = true; o.receiveShadow = true; } });
    return { group, blades: null };
}
