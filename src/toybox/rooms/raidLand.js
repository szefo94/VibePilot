/**
 * The valley under the World Tree without its people: the ground of its three countries, the river in the gorge, the mountains round it,
 * the woods. The heights come from raidMap.js; raidLook.js builds the camps and the tree on them.
 *
 *   many(group, geo, look, places)   instances: [x, y, z, ry, sx, sy, sz, colour] each
 *   buildLand(group, regions)        `regions`: one group per camp; what is small goes there and is drawn only from near by
 */
import { bake, kitMaterial } from '../../core/meshkit.js';
import { cloth, noise, stream } from '../../world/roomKit.js';
import { CAMPS, GROVE, MESA_AT, PASSES, ROADS, ROOTS, VALLEY, gorge, ground, rootAt, toLine } from './raidMap.js';

const TAU = Math.PI * 2, STONE = 0x7d7a80, OAK = 0x5a3b26;

export function many(group, geo, look, places) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9, ...look }), places.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    places.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, col = 0xffffff], i) => { mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, group.userData.floor + y, z), q.setFromAxisAngle(Y, ry), new THREE.Vector3(sx, sy, sz))); mesh.setColorAt(i, c.set(col)); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); return mesh;
}
const step = (v, a, b) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The ground in strips from south to north, the gorge with the finest mesh; each reaches a little under the next. */
function land(group) {
    const col = n => new THREE.Color(n), dry = col(0x9a7f46), stubble = col(0xb8964e), plough = col(0x6e5434), moss = col(0x7d8a48), red = col(0x9a6242), green = col(0x4c8050), deep = col(0x356e62), road = col(0xb09468), rock = col(0x6c6872), sand = col(0xa27a58), c = new THREE.Color();
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    for (const [z1, z0, cell] of [[VALLEY.z, 1240, 20], [1240, 940, 16], [940, -940, 16], [-940, VALLEY.z * -1, 20]]) {
        const X = 1090, wide = 2 * X, long = z1 - z0 + 24, nu = Math.round(wide / cell), nv = Math.round(long / cell), geo = new THREE.PlaneGeometry(wide, long, nu, nv).rotateX(-Math.PI / 2), P = geo.attributes.position, colors = new Float32Array(P.count * 3), mid = (z0 + z1) / 2;
        for (let i = 0; i < P.count; i++) {
            const x = P.getX(i), z = P.getZ(i) + mid, y = ground(x, z), steep = Math.hypot(ground(x + 7, z) - y, ground(x, z + 7) - y) / 7, way = toLine(ROADS, x, z), n = noise(x / 46 + 9, z / 46 + 30), over = z > z1 || z < z0;
            P.setXYZ(i, x, group.userData.floor + y - (over ? 3 : 0), z);
            const tin = step(z, 1000, 1500), grove = step(-z, 900, 1400);
            c.copy(dry).lerp(moss, 0.7 * noise(x / 170, z / 170 + 7));
            if (tin > 0.5 && Math.abs(x) < 760) { const u = Math.floor((x + 0.3 * z) / 190), v = Math.floor((z - 0.2 * x) / 230), k = Math.abs(u * 7 + v * 13) % 5; if (k < 2) c.lerp(k ? stubble : plough, 0.62 * (0.75 + 0.25 * Math.sin((x * (v % 2 ? 1 : 0.2) + z * (v % 2 ? 0.2 : 1)) / 5.5))); } // fields
            c.lerp(red, 0.75 * (1 - tin) * (1 - grove) * noise(x / 120 + 3, z / 120 + 11)); c.lerp(green, grove); if (grove) c.lerp(deep, grove * 0.8 * noise(x / 150 + 20, z / 150));
            c.multiplyScalar(0.74 + 0.5 * n); c.lerp(1 - tin - grove > 0.5 ? sand : rock, Math.min(0.85, steep * (steep > 0.5 ? 0.9 : 0.4)));
            if (steep > 0.8 && 1 - tin - grove > 0.5) c.multiplyScalar(0.72 + 0.42 * noise(x / 300, y / 9)); // bands in the rock of the gorge
            if (way < 30 && steep < 0.8) c.lerp(road, Math.min(1, (30 - way) / 14) * (0.7 + 0.3 * n)); c.toArray(colors, i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; group.add(mesh);
    }
    const [mx, mz] = MESA_AT, river = new THREE.Mesh(new THREE.PlaneGeometry(900, 1900, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b4c5a, emissive: 0x061c22, roughness: 0.55, metalness: 0.1 }));
    river.position.set(mx, group.userData.floor + 17, mz); river.receiveShadow = true; group.add(river);
}
/** Two ranges along the valley, closed at both ends: a loop round it, rising outwards. */
function mountains(group) {
    const nu = 300, nv = 10, low = new THREE.Color(0x3c4a38), rock = new THREE.Color(0x3c3e54), snow = new THREE.Color(0x8f98b4), c = new THREE.Color();
    const base = a => { const s = Math.sin(a), k = Math.cos(a), r = (Math.abs(s) ** 6 + Math.abs(k) ** 6) ** (-1 / 6); return [s * r * 1040, k * r * 3120, s, k]; };
    const high = (a, v) => { const [x, z] = base(a); return 210 + v * (430 + 300 * step(-z, 1500, 3000)) * (0.4 + 0.95 * noise(x / 330 + 40, z / 330 + v * 3) + 0.4 * noise(x / 110 + 9, z / 110 + v * 8)) - 240 * step(v, 0, 0.001) * (1 - step(v, 0, 0.15)); };
    group.add(new THREE.Mesh(bake([cloth(nu, nv, (u, v) => { const a = u * TAU, [x, z, s, k] = base(a), d = 1300 * v; return [x + s * d, v ? high(a, v) : -120, z + k * d]; }, (u, v) => { const a = u * TAU, h = high(a, v); c.copy(low).lerp(rock, Math.min(1, h / 330)); if (h > 480) c.lerp(snow, Math.min(1, (h - 480) / 150) * 0.85); return c.multiplyScalar(0.8 + 0.4 * noise(a * 90, v * 30)).toArray(); })]), kitMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide })));
}
/** Is there room for something that grows at (x, z)? */
const open = (x, z, off = 60) => toLine(ROADS, x, z) > off && CAMPS.every(({ at, r }) => Math.hypot(x - at[0], z - at[1]) > r + off) && !gorge(x, z) && PASSES.every(q => Math.hypot(x, z - q.z) > 420) && !GROVE.mushrooms.some(([a, b, r]) => Math.hypot(x - a, z - b) < r * 2.4) && !ROOTS.some(o => { for (let k = 0; k < 9; k++) { const [a, , b, r] = rootAt(o, k / 8); if (Math.hypot(x - a, z - b) < r + 30) return true; } return false; });
function woods(regions) {
    const r = stream(44), ball = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 8), stem = new THREE.CylinderGeometry(0.7, 1, 1, 6), look = { flatShading: true };
    const spots = (n, z0, z1, off, clump = 0) => { const out = []; for (let i = 0; i < n * 9 && out.length < n; i++) { const x = r(-930, 930), z = r(z0, z1); if (open(x, z, off) && noise(x / 160 + 60, z / 160 + 20) > clump && Math.abs(x) + 60 * Math.sin(z / 90) < 900) out.push([x, z]); } return out; };
    // Autumn: round crowns in rust and gold
    const [tin, drums, grove] = regions, stems = [], crowns = []; for (const [i, [x, z]] of spots(320, 1300, 3000, 80, 0.4).entries()) { const k = r(0.6, 1.25), y = ground(x, z), c = [0xb8622a, 0xc8922e, 0x94452a, 0xa87a34, 0xd0a83e][i % 5]; stems.push([x, y + 17 * k, z, 0, 3.4 * k, 38 * k, 3.4 * k, OAK]); crowns.push([x, y + 48 * k, z, r(0, TAU), 22 * k, 24 * k, 22 * k, c]); if (i % 2) crowns.push([x + 13 * k, y + 38 * k, z + 7 * k, r(0, TAU), 14 * k, 13 * k, 14 * k, c]); }
    many(tin, stem, {}, stems); many(tin, ball, look, crowns);
    // The gorge: tall bare stems, each with a flat green roof
    const palms = [], roofs = []; for (const [i, [x, z]] of spots(240, -880, 940, 60, 0.4).entries()) { const k = r(0.65, 1.35), y = ground(x, z), c = [0x5f8a3e, 0x7a9a44, 0x4a7a48][i % 3]; palms.push([x, y + 30 * k, z, 0, 2.8 * k, 64 * k, 2.8 * k, 0x8a6844]); roofs.push([x, y + 63 * k, z, r(0, TAU), 32 * k, 8 * k, 32 * k, c], [x + 7 * k, y + 72 * k, z, r(0, TAU), 19 * k, 7 * k, 19 * k, c]); }
    many(drums, stem, {}, palms); many(drums, ball, look, roofs);
    // Under the tree: blue firs
    const low = []; const firs = []; for (const [i, [x, z]] of spots(240, -3000, -1300, 70, 0.4).entries()) { const k = r(0.9, 2), y = ground(x, z), c = [0x2f4f4a, 0x37614f, 0x2a4650][i % 3]; low.push([x, y + 6 * k, z, 0, 3.4 * k, 16 * k, 3.4 * k, OAK]); firs.push([x, y + 30 * k, z, r(0, TAU), 18 * k, 44 * k, 18 * k, c], [x, y + 54 * k, z, r(0, TAU), 13 * k, 36 * k, 13 * k, c]); }
    many(grove, stem, {}, low); many(grove, cone, look, firs);
    regions.forEach((g, i) => {
        const [z0, z1, tuft, h] = [[1200, 3000, 0xc0a058, 9], [-900, 940, 0x8a9a4a, 10], [-3000, -1200, 0x6fa888, 12]][i], stones = spots(120, z0, z1, 34).map(([x, z], n) => { const k = r(3, 15); return [x, ground(x, z) + k * 0.2, z, r(0, TAU), k, k * r(0.5, 1), k, i === 1 ? [0xa0704e, 0x8a5c42][n % 2] : [STONE, 0x66636c][n % 2]]; });
        many(g, ball, look, stones); many(g, new THREE.ConeGeometry(1, 1, 4), {}, spots(620, z0, z1, 24).map(([x, z]) => [x, ground(x, z) + 2, z, r(0, TAU), 2.2, r(h * 0.6, h * 1.3), 2.2, tuft])).castShadow = false;
    });
}
export function buildLand(group, regions) { land(group); mountains(group); woods(regions); }
