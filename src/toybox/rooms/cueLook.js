/**
 * Where the two games on straw are played (cuePlace.js): a table mown into the grass, its cushions pressed out of straw and tied with
 * string, its pockets holes in the ground with a rim of sacking.
 *   buildBilliards   a farmyard on a golden evening: the red barn, stacks of bales, sunflowers
 *   buildSnooker     a meadow after sunset: strings of lanterns over the table, haycocks, a pond with the moon in it
 * Both are the `build` of world/bedroom/index.js enterRoom. Every y is measured from the ground. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { createTable } from '../../sim/billiards.js';
import { KOSTEK, TRYK } from '../../player/vehicles/ramModel.js';
import { baulk } from '../../sim/cueRules.js';
import { ball, canvasTexture, cushion, cyl, glows, groundShade, inside, noise, put, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { poplar, redBarn, tree } from './barnLook.js';
import { rollBale, squareBales, strawMap } from './barnModels.js';
import { trough } from './cueModels.js';
import { RAIL, troughAt, tableOf, yardOf } from './cuePlace.js';

const F = groundLevel, TAU = Math.PI * 2, OAK = 0x8a6440, WHITE = 0xf6f0e0, GREEN = 0x5c8a3c;
const V2 = (x, z) => new THREE.Vector2(x, -z); // a shape lies in x and y and is turned down onto the ground

// --- The table ---------------------------------------------------------------------------------------------------------------------
/** The cloth: grass, mown in stripes and rolled flat, with the holes of the pockets in it and the marks of the game in chalk. */
function cloth(group, kind, table, look) {
    const { a, b, pockets } = table, X = a + RAIL.w - 6, Z = b + RAIL.w - 6, map = canvasTexture(2048, 1100, (c, w, h) => {
        const q = stream(12), kx = w / (2 * X), kz = h / (2 * Z), U = x => (x + X) * kx, T = z => (z + Z) * kz;
        c.fillStyle = look.cloth; c.fillRect(0, 0, w, h); const n = kind === 'pool' ? 14 : 16; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,220,0.07)' : 'rgba(0,30,10,0.10)'; c.fillRect(i * w / n, 0, w / n, h); }
        for (let i = 0; i < 26000; i++) { const x = q(0, w), y = q(0, h), l = q(3, 9), up = Math.floor(x / (w / n)) % 2 ? -1 : 1; c.strokeStyle = look.blade(q); c.lineWidth = q(0.7, 1.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + q(-1.6, 1.6), y + up * l); c.stroke(); }
        c.strokeStyle = 'rgba(255,252,236,0.72)'; c.lineWidth = 3.4; const dot = (x, z) => { c.fillStyle = 'rgba(255,252,236,0.85)'; c.beginPath(); c.arc(U(x), T(z), 4.6, 0, TAU); c.fill(); };
        if (kind === 'pool') { c.beginPath(); c.moveTo(U(-a / 2), T(-b)); c.lineTo(U(-a / 2), T(b)); c.stroke(); dot(-a / 2, 0); dot(a / 2, 0); dot(0, 0); }
        else { const d = baulk(table); c.beginPath(); c.moveTo(U(d.x), T(-b)); c.lineTo(U(d.x), T(b)); c.stroke(); c.beginPath(); c.ellipse(U(d.x), T(0), d.r * kx, d.r * kz, 0, Math.PI / 2, Math.PI * 1.5); c.stroke(); for (const [x, z] of [[d.x, 0], [d.x, d.r], [d.x, -d.r], [0, 0], [a / 2, 0], [a - a * 2 * 0.0907, 0]]) dot(x, z); }
        for (const s of [-1, 1]) { let g = c.createLinearGradient(0, T(s * b), 0, T(s * (b - 34))); g.addColorStop(0, 'rgba(0,14,4,0.5)'); g.addColorStop(1, 'rgba(0,14,4,0)'); c.fillStyle = g; c.fillRect(0, Math.min(T(s * b), T(s * (b - 34))), w, 34 * kz); g = c.createLinearGradient(U(s * a), 0, U(s * (a - 34)), 0); g.addColorStop(0, 'rgba(0,14,4,0.5)'); g.addColorStop(1, 'rgba(0,14,4,0)'); c.fillStyle = g; c.fillRect(Math.min(U(s * a), U(s * (a - 34))), 0, 34 * kx, h); } // the shade of the cushions
    });
    map.anisotropy = 16;
    const shape = new THREE.Shape([V2(-X, -Z), V2(X, -Z), V2(X, Z), V2(-X, Z)]); for (const p of pockets) shape.holes.push(new THREE.Path().absarc(p.x, -p.z, p.r + 2, 0, TAU, true));
    const g = new THREE.ShapeGeometry(shape, 24).rotateX(-Math.PI / 2), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + X) / (2 * X), 1 - (P.getZ(i) + Z) / (2 * Z));
    const m = new THREE.Mesh(g, surface(map, 0.96)); m.position.y = F + 0.8; m.receiveShadow = true; group.add(m);
    const pit = [], rim = []; for (const p of pockets) { pit.push(put(new THREE.CylinderGeometry(p.r + 2, p.r * 0.8, 70, 28, 1, true), 0x3a2b1a, p.x, -34, p.z), put(new THREE.CircleGeometry(p.r, 24), 0x070503, p.x, -68, p.z, { rx: -Math.PI / 2 })); rim.push(put(new THREE.TorusGeometry(p.r + 4, 4.6, 8, 34), look.sack, p.x, 2.4, p.z, { rx: Math.PI / 2, sz: 0.8 }), put(new THREE.TorusGeometry(p.r + 7.4, 1.6, 6, 34), 0x6a4a24, p.x, 3, p.z, { rx: Math.PI / 2 })); }
    const hole = new THREE.Mesh(bake(pit), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })), floor = hole.clone(); floor.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); group.add(hole, floor);
    const ring = new THREE.Mesh(bake(rim), kitMaterial({ flatShading: false, roughness: 1 })); ring.castShadow = ring.receiveShadow = true; group.add(ring);
}

/** The cushions: six lengths of pressed straw, their ends cut slanting into the pockets, tied every bale's length. */
function rails(group, table, look) {
    const { a, b, r, c, m } = table, f = 2.4 * r, W = RAIL.w - 8, runs = [], bite = Math.min(f, W);
    for (const s of [-1, 1]) { for (const k of [-1, 1]) runs.push([[k * m, s * b], [k * (a - c), s * b], [k * (a - c + bite), s * (b + bite)], [k * (a - c + bite), s * (b + W)], [k * m * 0.86, s * (b + W)], [k * m * 0.86, s * (b + bite)]]); runs.push([[s * a, -(b - c)], [s * a, b - c], [s * (a + bite), b - c + bite], [s * (a + W), b - c + bite], [s * (a + W), -(b - c + bite)], [s * (a + bite), -(b - c + bite)]]); }
    const map = strawMap(512, 256, { lie: 0.16, n: 4200, seed: 31, strings: [0.12, 0.38, 0.62, 0.88] }); map.wrapS = map.wrapT = THREE.RepeatWrapping; const mat = new THREE.MeshStandardMaterial({ map, color: look.straw, roughness: 0.95 });
    for (const run of runs) {
        const pts = run.map(([x, z]) => V2(x, z)); if (THREE.ShapeUtils.area(pts) < 0) pts.reverse();
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: RAIL.h - 8, bevelEnabled: true, bevelThickness: 4, bevelSize: 4, bevelOffset: -4, bevelSegments: 3, steps: 1 }).rotateX(-Math.PI / 2).translate(0, 4, 0), P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, wide = Math.abs(run[1][0] - run[0][0]) > 1;
        for (let i = 0; i < P.count; i++) { const along = wide ? P.getX(i) : P.getZ(i), over = Math.abs(N.getY(i)) > 0.6 ? (wide ? P.getZ(i) : P.getX(i)) : P.getY(i); uv.setXY(i, along / 124, over / 62); }
        const mesh = new THREE.Mesh(g, mat); mesh.position.y = F; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    }
    const marks = []; for (const s of [-1, 1]) { for (const k of [-3, -2, -1, 1, 2, 3]) marks.push(put(cyl(5, 5, 2, 6), look.mark, k * a / 4, RAIL.h + 0.6, s * (b + W * 0.55))); for (const k of [-1, 0, 1]) marks.push(put(cyl(5, 5, 2, 6), look.mark, s * (a + W * 0.55), RAIL.h + 0.6, k * b / 2)); } // the sights, to aim off a cushion
    const dots = new THREE.Mesh(bake(marks), kitMaterial({ roughness: 0.5 })); group.add(dots);
}

// --- Round about --------------------------------------------------------------------------------------------------------------------
/** The ground round the table, and the land beyond it up to the hills. */
function land(group, X, Z, A, B, look) {
    const map = canvasTexture(2048, 1536, (c, w, h) => {
        const r = stream(6), k = w / (2 * X), U = x => (x + X) * k, T = z => (z + Z) * h / (2 * Z);
        c.fillStyle = look.ground; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = r(0, w), y = r(0, h), q = r(50, 190), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, look.blots[i % look.blots.length]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
        c.strokeStyle = look.path; c.lineWidth = 120 * k; c.lineJoin = 'round'; c.strokeRect(U(-A - 130), T(-B - 130), 2 * (A + 130) * k, 2 * (B + 130) * h / (2 * Z)); // trodden by those who play
        for (let i = 0; i < 15000; i++) { const x = r(0, w), y = r(0, h), a = r(0, TAU), l = r(4, 11); c.strokeStyle = look.straws(r); c.lineWidth = r(0.8, 2); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
        speckle(c, w, h, r, 5000, ['rgba(255,240,200,0.10)', 'rgba(40,30,10,0.12)'], 0.6, 1.8);
    });
    map.anisotropy = 16; const shape = new THREE.Shape([V2(-X, -Z), V2(X, -Z), V2(X, Z), V2(-X, Z)]), x = A - 8, z = B - 8; shape.holes.push(new THREE.Path([V2(-x, -z), V2(-x, z), V2(x, z), V2(x, -z)]));
    const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + X) / (2 * X), 1 - (P.getZ(i) + Z) / (2 * Z));
    const near = new THREE.Mesh(g, surface(map, 1)); near.position.y = F; near.receiveShadow = true; group.add(near);
    const n = 80, far = u => 3400 * Math.sign(u) * Math.abs(u) ** 1.5, pos = [], col = [], index = [], one = new THREE.Color(), haze = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const px = far(i / n * 2 - 1), pz = far(j / n * 2 - 1), d = Math.max(Math.abs(px) - X, Math.abs(pz) - Z), up = Math.max(0, Math.min(1, (d - 80) / 1700)); pos.push(px, F - (d < 0 ? 90 : 4) + up * (50 + 380 * up * noise(px / 900 + 4, pz / 900)), pz); one.set(look.fields[Math.min(look.fields.length - 1, Math.floor(noise(Math.floor(px / 620) * 3.7, Math.floor((pz + px * 0.2) / 420) * 2.9) * look.fields.length))]).lerp(haze.set(look.haze), up * 0.5); col.push(one.r, one.g, one.b); if (i < n && j < n) { const q = j * (n + 1) + i; index.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    const hills = new THREE.BufferGeometry(); hills.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hills.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hills.setIndex(index); hills.computeVertexNormals(); const m = new THREE.Mesh(hills, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; group.add(m);
}
/** Tufts of grass and corn round the yard, all in one mesh a kind. */
function tufts(group, n, h, w, blades, colors, at, seed) {
    const r = stream(seed), P = []; for (let i = 0; i < blades; i++) { const a = i / blades * TAU, x = Math.sin(a) * w, z = Math.cos(a) * w, cx = Math.cos(a) * 1.1, cz = -Math.sin(a) * 1.1; P.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x * 2, h * (0.8 + 0.2 * Math.sin(i * 5)), z * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0);
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), n), m = new THREE.Matrix4(), c = new THREE.Color(); let k = 0; for (let i = 0; i < n; i++) { const o = at(r); if (!o) continue; const s = r(0.7, 1.35); mesh.setMatrixAt(k, m.makeRotationY(r(0, TAU)).scale(new THREE.Vector3(s, s, s)).setPosition(o[0], F, o[1])); mesh.setColorAt(k++, c.set(colors[i % colors.length])); }
    mesh.count = k; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh);
}
const outside = (A, B) => ([x, z]) => Math.abs(x) > A + 20 || Math.abs(z) > B + 20;
function stack(group, spots) { const m = squareBales(spots.length), o = new THREE.Object3D(); spots.forEach(([x, y, z, yaw = 0, s = 1], i) => { o.position.set(x, F + y, z); o.rotation.y = yaw; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); group.add(m); }
const heap = (x, z, yaw, rows, s = 1.5) => { const out = [], w = 62 * s, h = 34 * s; for (let j = 0; j < rows; j++) for (let i = 0; i < rows - j; i++) { const u = (i - (rows - j - 1) / 2) * w; out.push([x + Math.cos(yaw) * u, h / 2 + j * h, z - Math.sin(yaw) * u, yaw + (i % 2 ? 0.03 : -0.02), s]); } return out; };
function fence(matt, X, Z, tint) { const rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.round(l / 100); for (let i = 0; i <= n; i++) matt.push(put(cushion(9, 62, 9, 2), tint, x0 + (x1 - x0) * i / n, 31, z0 + (z1 - z0) * i / n)); for (const y of [24, 48]) for (let i = 0; i < n; i++) matt.push(put(cushion(4, 10, l / n, 1.2), tint, x0 + (x1 - x0) * (i + 0.5) / n, y, z0 + (z1 - z0) * (i + 0.5) / n, { ry: a, rx: Math.sin(i * 7 + y) * 0.015 })); }; rail(-X, -Z, X, -Z); rail(-X, -Z, -X, Z); rail(X, -Z, X, Z); rail(-X, Z, X, Z); }
function finish(group, parts) { for (const [list, look] of parts) if (list.length) { const m = new THREE.Mesh(groundShade(bake(list), 30, 0.72), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); } }
function base(kind, look) {
    const group = new THREE.Group(), { x: X, z: Z } = yardOf(kind), table = createTable(tableOf(kind)), A = table.a + RAIL.w, B = table.b + RAIL.w;
    land(group, X, Z, A, B, look); cloth(group, kind, table, look); rails(group, table, look);
    for (const who of [0, 1]) { const [x, z, w] = troughAt(kind, who), m = trough(w, (who ? KOSTEK : TRYK).scarf); m.position.set(x, F, z); group.add(m); }
    return { group, X, Z, A, B, table, wood: [], matt: [], shiny: [], r: stream(23) };
}

export function buildBilliards() {
    const { group, X, Z, A, B, wood, matt, shiny, r } = base('pool', { cloth: '#6f9a3c', blade: q => `hsla(${q(78, 98)}, ${q(38, 56)}%, ${q(24, 52)}%, 0.5)`, sack: 0xc9a56a, straw: 0xfff4da, mark: 0xb32d23, ground: '#a8a052', blots: ['rgba(120,146,62,0.4)', 'rgba(200,180,104,0.45)', 'rgba(104,130,54,0.35)'], path: 'rgba(196,168,122,0.75)', straws: q => (q() < 0.5 ? `hsla(${q(40, 48)}, 62%, ${q(52, 76)}%, 0.7)` : `hsla(${q(66, 92)}, 40%, ${q(28, 52)}%, 0.6)`), fields: [0xb88f3c, 0xa87e34, 0x768a40, 0xbf9c4e, 0x68823c], haze: 0xa08a62 });
    const barn = redBarn(); barn.position.set(280, 0, Z + 190); group.add(barn); fence(matt, X + 6, Z + 6, WHITE);
    stack(group, [...heap(-900, Z - 90, 0.06, 5), ...heap(-X + 110, 60, Math.PI / 2, 4), ...heap(X - 110, -120, Math.PI / 2, 5), ...heap(820, Z - 100, -0.08, 4), ...heap(-X + 250, -Z + 130, 0.7, 3)]);
    for (const [x, z, a] of [[-520, Z - 100, 0.3], [-430, Z - 60, 0.2], [X - 160, 420, 1.4], [X - 230, 520, 1.1], [-X + 190, 480, 1.9]]) { const b = rollBale(); b.root.position.set(x, F + 36 * 1.5, z); b.root.rotation.y = a; b.root.scale.setScalar(1.5); group.add(b.root); }
    for (let k = 0; k < 13; k++) { const x = -330 + k * 54, h = r(104, 150); if (Math.abs(x) < 130) continue; matt.push(put(cyl(1.8, 2.8, h, 7), 0x6d8f3c, x, h / 2, Z - 34)); const t = inside(matt, x, h, Z - 34, { ry: Math.PI + r(-0.4, 0.4), rx: 0.35 }); t(cyl(11, 11, 4, 18), 0x4a3018, 0, 0, 3, { rx: Math.PI / 2 }); for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; t(cushion(7, 15, 1.4, 0.6), [0xe9b53c, 0xf4c94e][i % 2], Math.sin(q) * 16, Math.cos(q) * 16, 2, { rz: -q }); } }
    for (let i = 0; i < 10; i++) poplar(wood, matt, r, -X - 260 + r(-20, 20), -900 + i * 190, r(480, 660)); for (let i = 0; i < 8; i++) poplar(wood, matt, r, X + 280 + r(-20, 20), -800 + i * 220, r(440, 600));
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, d = r(2100, 3000); tree(wood, matt, r, Math.sin(a) * d, Math.cos(a) * d, r(0.9, 1.5)); }
    const out = outside(A + 60, B + 60), free = q => { const at = [q(-X, X), q(-Z, Z)]; return out(at) ? at : null; };
    tufts(group, 2600, 17, 3.4, 7, [0x86a04a, 0x6f8f3e, 0xc7ae58, 0x9aa84e], free, 77); tufts(group, 3600, 62, 7, 8, [0xe3b954, 0xd3a443, 0xeccb72, 0xc99638], q => { const d = 30 + 330 * q() ** 1.4, s = q(-1, 1), k = Math.floor(q(0, 4)); if (k === 3 && Math.abs(s) < 0.42) return null; return k < 2 ? [(k ? 1 : -1) * (X + d), s * (Z + 300)] : [s * (X + 300), (k === 3 ? 1 : -1) * (Z + d)]; }, 78);
    finish(group, [[wood, { roughness: 0.86 }], [matt, { roughness: 0.92 }], [shiny, { roughness: 0.36, metalness: 0.25 }]]);
    return { group, blades: null };
}

export function buildSnooker() {
    const { group, X, Z, A, B, table, wood, matt, shiny, r } = base('snooker', { cloth: '#1f6a3a', blade: q => `hsla(${q(132, 152)}, ${q(42, 60)}%, ${q(14, 40)}%, 0.5)`, sack: 0x8a5a34, straw: 0xf0c890, mark: 0xf3e6c6, ground: '#4f6a44', blots: ['rgba(40,70,46,0.5)', 'rgba(120,120,70,0.3)', 'rgba(34,60,52,0.4)'], path: 'rgba(150,132,96,0.55)', straws: q => (q() < 0.3 ? `hsla(${q(40, 48)}, 40%, ${q(48, 66)}%, 0.5)` : `hsla(${q(96, 140)}, 30%, ${q(20, 42)}%, 0.6)`), fields: [0x3a5444, 0x46604a, 0x34503e, 0x546a4c], haze: 0x3a4468 });
    // Lanterns of paper on strings between tall poles: over the table and along the fence
    const poles = [[-A - 190, -B - 60], [A + 190, -B - 60], [A + 190, B + 60], [-A - 190, B + 60], [0, B + 190]], lamps = [], light = [], H = 430;
    for (const [x, z] of poles) { wood.push(put(cyl(7, 10, H, 10), OAK, x, H / 2, z)); shiny.push(put(ball(11, 14), 0xe0b356, x, H + 6, z)); }
    const string = (i, j, n, sag) => { const [x0, z0] = poles[i], [x1, z1] = poles[j], at = t => [x0 + (x1 - x0) * t, H - 8 - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t]; matt.push(put(tube(Array.from({ length: 13 }, (_, k) => at(k / 12)), 1.5, 48, 5), 0x2a2420, 0, 0, 0)); for (let k = 1; k <= n; k++) { const [x, y, z] = at(k / (n + 1)), q = 21 + (k * 7) % 9, c = [0xffb347, 0xff7a4a, 0xffd76a, 0xf0606a, 0xffe9b0][(k + i) % 5]; lamps.push(put(new THREE.SphereGeometry(q, 16, 12), c, x, y - q - 7, z, { sy: 0.86 })); shiny.push(put(cyl(q * 0.42, q * 0.42, 4, 12), 0x4a3020, x, y - 7, z), put(cyl(q * 0.42, q * 0.42, 4, 12), 0x4a3020, x, y - 2 * q - 4, z)); light.push({ at: [x, y - q - 7, z], w: q * 7, h: q * 7, color: c, k: 0.34, rx: -1.0, ry: Math.PI }); } };
    string(3, 4, 6, 60); string(4, 2, 6, 60); string(0, 3, 4, 50); string(1, 2, 4, 50);
    group.add(new THREE.Mesh(bake(lamps), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
    for (const x of [-table.a / 2, 0, table.a / 2]) light.push({ at: [x, 1.4, 0], w: 900, h: 940, color: 0xffdf9a, k: 0.16, rx: -Math.PI / 2 }); // the light on the cloth
    fence(matt, X + 6, Z + 6, 0x8a7a66);
    // Haycocks, each round its pole; a pond with the moon in it; a bench for those who watch
    for (const [x, z, s] of [[-1180, Z - 150, 1.2], [-930, Z - 90, 1], [-X + 120, -340, 1.1], [X - 130, 300, 1.2], [1120, Z - 120, 1.05], [X - 170, -560, 0.95]]) { const h = 170 * s, g = new THREE.LatheGeometry([[0, 1.04], [0.12, 1], [0.34, 0.8], [0.5, 0.52], [0.54, 0.26], [0.46, 0.04], [0.5, 0]].reverse().map(([q, y]) => new THREE.Vector2(q * h, y * h)), 26), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.93 + 0.16 * noise(P.getX(i) / 12, P.getY(i) / 9 + P.getZ(i) / 12); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } g.computeVertexNormals(); matt.push(put(g, 0xb99a58, x, 0, z)); wood.push(put(cyl(3, 4, 60, 7), OAK, x, h + 14, z)); }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(190, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c4a78, roughness: 0.12, metalness: 0.4, emissive: 0x101c38 })); pond.position.set(390, F + 1.2, B + 260); pond.scale.set(1.3, 1, 0.62); group.add(pond); light.push({ at: [430, 2.2, B + 270], w: 90, h: 54, color: 0xfff2cf, k: 0.9, rx: -Math.PI / 2 });
    for (let i = 0; i < 40; i++) { const a = r(0, TAU), d = r(0.98, 1.1), x = 390 + Math.cos(a) * 250 * d, z = B + 260 + Math.sin(a) * 120 * d, h = r(40, 84); matt.push(put(cyl(0.9, 1.4, h, 5), GREEN, x, h / 2, z, { rz: r(-0.08, 0.08) })); if (i % 2) matt.push(put(cyl(3, 3, 17, 8), 0x5a3a22, x, h, z)); }
    for (const s of [-1, 1]) wood.push(put(cushion(9, 30, 30, 2), OAK, -330 + s * 100, 15, B + 215)); wood.push(put(cushion(260, 7, 38, 2), 0xa67c4c, -330, 33, B + 215));
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + r(-0.1, 0.1), d = r(2000, 3000); tree(wood, matt, r, Math.sin(a) * d, Math.cos(a) * d, r(1, 1.7)); }
    group.add(glows(light));
    const flies = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 6, 4), new THREE.MeshBasicMaterial({ color: 0xd8ff7a, fog: false }), 46), m4 = new THREE.Matrix4(), homes = Array.from({ length: 46 }, () => { const a = r(0, TAU); return [Math.cos(a) * r(A + 90, X - 40), r(20, 130), Math.sin(a) * r(B + 90, Z - 40), r(0, 9)]; }); flies.frustumCulled = false;
    flies.onBeforeRender = () => { const t = performance.now() / 1000; homes.forEach(([x, y, z, q], i) => { const s = Math.max(0, Math.sin(t * 1.3 + q * 5)); flies.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x + 30 * Math.sin(t * 0.5 + q), F + y + 12 * Math.sin(t * 0.8 + q * 2), z + 30 * Math.cos(t * 0.4 + q))); }); flies.instanceMatrix.needsUpdate = true; }; group.add(flies);
    const out = outside(A + 60, B + 60), dry = ([x, z]) => Math.hypot((x - 390) / 260, (z - B - 260) / 130) > 1; tufts(group, 3400, 22, 3.6, 7, [0x5f8250, 0x4c7044, 0x7a8f58, 0x3f6242], q => { const at = [q(-X, X), q(-Z, Z)]; return out(at) && dry(at) ? at : null; }, 77); tufts(group, 3000, 60, 7, 8, [0x5a7a50, 0x6c8a58, 0x486a48], q => { const d = 24 + 330 * q() ** 1.4, s = q(-1, 1), k = Math.floor(q(0, 4)); return k < 2 ? [(k ? 1 : -1) * (X + d), s * (Z + 300)] : [s * (X + 300), (k === 3 ? 1 : -1) * (Z + d)]; }, 78);
    finish(group, [[wood, { roughness: 0.86 }], [matt, { roughness: 0.95 }], [shiny, { roughness: 0.36, metalness: 0.25 }]]);
    return { group, blades: null };
}
