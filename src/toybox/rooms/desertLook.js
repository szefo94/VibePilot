/**
 * How the desert in a sandstorm looks: the sand and its banks, the dunes, the old road with its lamp posts, the well, the fuel dump, the Fennec's den,
 * and what nobody sees before the storm has settled: the whole desert is a model on a table, and the storm came out of an electric fan.
 * Measures are in desertMap.js.
 *
 *   buildDesert(arena)   → { group, blades: null } as toybox/index.js asks of a place; group.userData: { room, fan } (the workshop round
 *                        the table, hidden in the storm; the blades of the fan)
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, contactShadows, cushion, cyl, groundShade, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { CRATES, DEN, LAMPS, PALMS, ROAD, ROCKS, STOPS, TOWERS, TRAY, WELL, ground, outside } from './desertMap.js';

const F = groundLevel, TAU = Math.PI * 2, OAK = 0x8a5f38, PALE = 0xc79a62, STEEL = 0x8f989f, BRASS = 0xe0b356, RUST = 0x8a4a2c, PAPER = 0xf1e6cc;

/** The sand, rippled across the wind, darker where the road runs. */
function sand(group) {
    const nu = 176, nv = 372, geo = new THREE.PlaneGeometry(TRAY.x * 2, TRAY.z * 2, nu, nv).rotateX(-Math.PI / 2), P = geo.attributes.position, colors = new Float32Array(P.count * 3);
    const c = new THREE.Color(), light = new THREE.Color(0xd8b88a), dark = new THREE.Color(0xa8825a), road = new THREE.Color(0x8f7050), red = new THREE.Color(0xb48460), foot = new THREE.Color(0x6e4224), crest = new THREE.Color(0xc08a54);
    for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), o = outside(x, z), n = noise(x / 60 + 11, z / 60 + 4), ripple = Math.sin(z / 9 + 5 * noise(x / 90, z / 90)) * 0.5 + 0.5;
        P.setY(i, F + ground(x, z));
        c.copy(dark).lerp(light, 0.35 + 0.4 * n + 0.25 * ripple).lerp(red, 0.35 * noise(x / 210 + 30, z / 210));
        const track = o < -40 ? Math.abs(Math.abs(ROAD.where(x, z).d) - 13) : 99; if (track < 9) c.lerp(road, 0.5 * (1 - track / 9)); // two ruts down the middle
        if (o > -12) { c.lerp(foot, 0.8 * Math.min(1, (o + 12) / 34)); c.lerp(crest, 0.75 * Math.max(0, Math.min(1, (P.getY(i) - F - 60) / 110))); } // the dunes: dark at the foot, so that they are seen through the dust, and lit along the top
        c.toArray(colors, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); mesh.receiveShadow = true; group.add(mesh);
}
/** A lump of rock: a sphere pushed about by noise, flat at the foot. */
function rock(matt, x, z, r, h, tint) {
    const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = 0.84 + 0.36 * noise(v.x * 2.1 + x, v.y * 2.4 + v.z * 1.7 + z), band = 1 + 0.05 * Math.sin(v.y * 9); P.setXYZ(i, v.x * n * r * 1.12 * band, (v.y * 0.5 + 0.42) * n * h, v.z * n * r * 1.12 * band); }
    g.computeVertexNormals(); matt.push(put(g, tint, x, 0, z));
}
function palm(wood, matt, r, x, z) {
    const lean = r(-14, 14), top = 124 + r(-10, 12), y0 = ground(x, z);
    wood.push(put(tube([[0, -8, 0], [lean * 0.25, top * 0.4, 0], [lean * 0.7, top * 0.75, r(-5, 5)], [lean, top, 0]], 5.4, 12, 9), 0x8a6238, x, y0, z));
    for (let k = 1; k < 9; k++) { const u = k / 9; wood.push(put(cyl(6.6, 5.8, 3, 10), 0x74502c, x + lean * u * u, y0 + top * u, z)); }
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + r(-0.2, 0.2), l = r(44, 58), s = Math.sin(a), c = Math.cos(a); for (const [u, w] of [[0.28, 1], [0.62, 0.86], [0.92, 0.55]]) matt.push(put(cushion(13 * w, 1.6, l * 0.42, 0.7), [0x5c7a34, 0x6f8a3c, 0x4d6a2e][k % 3], x + lean + s * l * u, y0 + top + 6 - 26 * u * u, z + c * l * u, { ry: a, rx: 0.15 + u * 0.75, order: 'YXZ' })); }
    for (let k = 0; k < 4; k++) matt.push(put(ball(3.6, 9), 0x7a4a22, x + lean + Math.sin(k * 1.7) * 6, y0 + top - 4, z + Math.cos(k * 1.7) * 6));
}
function things(wood, matt, shiny) {
    const r = stream(19);
    ROCKS.forEach(([x, z, q], i) => rock(matt, x, z, q, q * 2.5, [0xa8713f, 0xb8814c, 0x966238][i % 3]));
    DEN.rocks.forEach(([x, z], i) => rock(matt, x, z, 36, 104, [0x9a5f38, 0x8a5432][i % 2]));
    for (const [x, z] of PALMS) palm(wood, matt, r, x, z);
    // The lamp posts of the road (their light is made in desertPlay.js)
    for (const { at: [x, z] } of LAMPS) { const y = ground(x, z); shiny.push(put(cyl(2.4, 3.4, 74, 10), 0x4a4038, x, y + 36, z), put(cyl(7, 9, 5, 14), 0x4a4038, x, y + 2, z), put(cyl(9, 5, 6, 12), 0x5a4c40, x, y + 88, z)); }
    // The well: a ring of stones, two posts, a little roof, a bucket and the trough beside it
    let t = inside(matt, WELL.x, ground(WELL.x, WELL.z), WELL.z);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 14; i++) { const a = (i + (j % 2) / 2) / 14 * TAU; t(cushion(18, 13, 13, 3), [0xd9b98a, 0xc7a270, 0xb8925f][(i * 2 + j) % 3], Math.sin(a) * 34, 6 + j * 12.6, Math.cos(a) * 34, { ry: a }); }
    t(cyl(28, 28, 2, 24), 0x2b7f94, 0, 31, 0);
    t = inside(wood, WELL.x, ground(WELL.x, WELL.z), WELL.z); for (const s of [-1, 1]) { t(cushion(7, 104, 7, 2), OAK, s * 36, 52, 0); t(cushion(56, 4, 70, 1.4), 0xa8482e, s * 21, 116, 0, { rz: -s * 0.55 }); } t(cyl(4.4, 4.4, 70, 12), PALE, 0, 88, 0, { rz: Math.PI / 2 }); t(cyl(8, 6.4, 13, 14), OAK, 0, 58, 0); t(cyl(0.7, 0.7, 26, 5), PAPER, 0, 76, 0);
    // The dump: crates, two searchlight towers, a net on poles
    CRATES.forEach(([x, z], i) => { t = inside(wood, x, ground(x, z), z); t(block(26, 26, 38), PALE, -14, 13, 0); t(block(26, 26, 38), 0xb88a52, 14, 13, 0); t(block(30, 24, 34), 0xd0a56c, i % 2 ? 6 : -6, 39, 0, { ry: 0.12 }); for (const s of [-1, 1]) t(block(27, 3, 39.4), OAK, s * 14, 20, 0); });
    for (const [x, z] of TOWERS) { t = inside(wood, x, ground(x, z), z); for (const a of [-1, 1]) for (const b of [-1, 1]) t(cushion(4.4, 92, 4.4, 1.2), OAK, a * 14, 46, b * 14, { rz: a * 0.05, rx: -b * 0.05 }); for (const y of [30, 62]) for (const s of [-1, 1]) { t(cushion(30, 3, 3, 1), PALE, 0, y, s * 14); t(cushion(3, 3, 30, 1), PALE, s * 14, y, 0); } t(block(38, 5, 38), PALE, 0, 93, 0); }
    // A wreck, and bones of older toys: half a lorry, a wheel, a clothes peg
    const aside = (s, d) => { const [x, z] = ROAD.at(s, d); return [x, ground(x, z), z]; };
    t = inside(shiny, ...aside(1570, -98), { ry: 0.7, rz: 0.14 }); t(cushion(38, 26, 54, 5), RUST, 0, 14, 0); t(cushion(34, 20, 22, 5), 0x7a3f26, 0, 36, 14); t(cyl(13, 13, 9, 18), 0x2c2c2e, 24, 8, 16, { rz: Math.PI / 2 }); t(cyl(13, 13, 9, 18), 0x2c2c2e, 24, 8, -16, { rz: Math.PI / 2 });
    t = inside(wood, ...aside(5400, 98), { ry: 1.2, rx: 0.25 }); for (const s of [-1, 1]) t(cushion(7, 12, 96, 2), PALE, s * 6, 12, 0, { ry: s * 0.05 }); t(new THREE.TorusGeometry(7, 1.6, 6, 14), STEEL, 0, 14, 10, { ry: Math.PI / 2 });
    // Cacti at the foot of the dunes
    for (let i = 0; i < 60; i++) { const q = 60 + i * (ROAD.length - 60) / 60, side = i % 2 ? 1 : -1, [x, z] = ROAD.at(q, side * (edge(q, side) + r(-26, 20))), k = r(0.7, 1.2), y = ground(x, z); if (z > DEN.fan[1] - 80) continue; t = inside(matt, x, y, z, { ry: r(0, TAU), s: k }); t(cushion(12, 54, 12, 6), 0x5f7f43, 0, 26, 0); t(cushion(20, 8, 8, 4), 0x5f7f43, 11, 24, 0); t(cushion(8, 22, 8, 4), 0x6d8d4c, 20, 33, 0); if (i % 3) { t(cushion(18, 8, 8, 4), 0x5f7f43, -10, 34, 0); t(cushion(8, 18, 8, 4), 0x6d8d4c, -18, 41, 0); } t(ball(3.4, 8), 0xe85a7a, 0, 54, 0); }
}
/** How far from its middle the road ends on that side at `s`. */
function edge(s, side) { let d = 100; while (d < 460 && outside(...ROAD.at(s, side * d)) < 0) d += 10; return d; }
/** Pebbles and dry grass: one mesh each. */
function litter(group) {
    const r = stream(63), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    const strew = (geo, n, colors, s0, s1) => { const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), n); for (let i = 0; i < n; i++) { const on = r(10, ROAD.length + 200), way = r(-1, 1), side = Math.sign(way) || 1, [x, z] = on > ROAD.length ? [DEN.x + way * 330, DEN.z + on - ROAD.length] : ROAD.at(on, way * (edge(on, side) + 30)), k = r(s0, s1); mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, F + ground(x, z), z), q.setFromEuler(e.set(0, r(0, TAU), 0)), new THREE.Vector3(k, k * r(0.7, 1.2), k))); mesh.setColorAt(i, c.set(colors[i % colors.length])); } mesh.receiveShadow = true; group.add(mesh); };
    strew(new THREE.IcosahedronGeometry(3, 0), 2400, [0xb98a58, 0xd9b07a, 0x8f6a44, 0xc49a68], 0.5, 1.8);
    const tuft = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, s = Math.sin(a), k = Math.cos(a); tuft.push(s * 1.5 - k * 0.7, 0, k * 1.5 + s * 0.7, s * 1.5 + k * 0.7, 0, k * 1.5 - s * 0.7, s * 7, 13 + 4 * Math.sin(i * 5), k * 7); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3)); g.computeVertexNormals(); strew(g, 1900, [0xb59a52, 0xa38442, 0xc7ab62], 0.6, 1.4);
}
/** The electric fan at the north end: its foot stands in the sand, its head is as big as the valley is wide. */
function fan(group) {
    const [x, z] = DEN.fan, parts = [], t = inside(parts, x, 0, z); t(cyl(56, 74, 34, 36), 0x3f7f86, 0, 30, 0); t(cyl(60, 60, 6, 36), BRASS, 0, 50, 0); t(cyl(20, 26, 150, 24), 0x4d939a, 0, 120, 0); t(cushion(110, 110, 150, 46), 0x3f7f86, 0, 300, 40);
    for (const q of [78, 122, 166, 206]) t(new THREE.TorusGeometry(q, 2.6, 8, 72), STEEL, 0, 300, -78); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; t(cyl(1.4, 1.4, 190, 6), STEEL, Math.sin(a) * 111, 300 + Math.cos(a) * 111, -80, { rz: -a }); } t(new THREE.TorusGeometry(210, 7, 12, 80), 0x4d939a, 0, 300, -60); t(cyl(30, 30, 10, 30), BRASS, 0, 300, -84, { rx: Math.PI / 2 });
    const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide })); m.castShadow = true; group.add(m);
    const blades = new THREE.Mesh(bake([0, 1, 2, 3].map(i => ({ geo: cushion(84, 176, 5, 2), color: 0xdfe9ea, t: { x: Math.sin(i * TAU / 4) * 104, y: Math.cos(i * TAU / 4) * 104, rz: -i * TAU / 4, ry: 0.5, order: 'ZYX' } }))), kitMaterial({ flatShading: false, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide }));
    blades.position.set(x, F + 300, z - 50); blades.userData.noHit = true; group.add(blades); return blades;
}
/** The workshop round the table: seen only when the storm has settled. */
function workshop() {
    const room = new THREE.Group(), wood = [], matt = [], X = TRAY.x + 1500, Z = TRAY.z + 1080, HERE = DEN.z - 900, LOW = -900, HIGH = 1500, r = stream(5);
    for (const s of [-1, 1]) { wood.push(put(block(44, 210, TRAY.z * 2 + 88), OAK, s * (TRAY.x + 22), 60, 0), put(block(TRAY.x * 2, 210, 44), OAK, 0, 60, s * (TRAY.z + 22))); for (const k of [-1, 1]) wood.push(put(block(90, 900, 90), 0x74502e, s * (TRAY.x - 60), LOW + 420, k * (TRAY.z - 120))); }
    matt.push(put(new THREE.PlaneGeometry(2 * X, 2 * Z).rotateX(-Math.PI / 2), 0x7a5a3e, 0, LOW, 0));
    for (const s of [-1, 1]) { matt.push(put(new THREE.PlaneGeometry(2 * Z, HIGH - LOW), 0xd9c39a, s * X, (HIGH + LOW) / 2, 0, { ry: -s * Math.PI / 2 }), put(new THREE.PlaneGeometry(2 * X, HIGH - LOW), 0xcdb68c, 0, (HIGH + LOW) / 2, s * Z, { ry: s > 0 ? Math.PI : 0 })); matt.push(put(block(60, 160, 2 * Z), 0x8f6d48, s * (X - 30), LOW + 80, 0)); }
    matt.push(put(new THREE.PlaneGeometry(2 * X, 2 * Z).rotateX(Math.PI / 2), 0xe9dcc0, 0, HIGH, 0)); for (let i = 0; i < 5; i++) wood.push(put(block(2 * X, 120, 90), 0x6b4a2c, 0, HIGH - 60, (i - 2) * Z * 0.4));
    // Behind the fan a board of tools and a shelf of paint; a window on the west side, a lamp over the table
    const t = inside(wood, DEN.x, 0, Z - 40, { ry: Math.PI }); t(block(1700, 720, 24), 0xb88a55, 0, 760, 0); for (let i = 0; i < 7; i++) { const x = -700 + i * 230; t(block(34, 300, 26), [0xa8482e, 0x2f5f8a, 0xd8a32e][i % 3], x, 640, 26); t(i % 2 ? block(130, 70, 34) : new THREE.TorusGeometry(62, 20, 10, 28), STEEL, x, 860, 30); }
    t(block(2400, 26, 260), OAK, 0, 300, 120); for (let i = 0; i < 17; i++) t(cyl(50, 50, 118 + 40 * (i % 3), 22), [0xc93a2e, 0x2f7f86, 0xe0b356, 0x4d6a2e, 0x3a4a78, 0xf1e6cc][i % 6], -1080 + i * 134 + r(-14, 14), 372 + 20 * (i % 3), 110 + r(-40, 40));
    const w = inside(matt, X - 8, 0, HERE, { ry: -Math.PI / 2 }); for (const s of [-1, 1]) { w(block(40, 1000, 40), PAPER, s * 420, 560, 16); w(block(880, 40, 40), PAPER, 0, 560 + s * 500, 16); } w(block(30, 1000, 30), PAPER, 0, 560, 16); w(block(880, 30, 30), PAPER, 0, 660, 16);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(860, 980), new THREE.MeshBasicMaterial({ color: 0xffe9b8 })); pane.position.set(X - 10, F + 560, HERE); pane.rotation.y = -Math.PI / 2; room.add(pane);
    const l = inside(matt, DEN.x, 1180, HERE); l(cyl(60, 250, 150, 40), 0x2f6a4a, 0, 0, 0); l(cyl(6, 6, 320, 8), 0x3a3a3a, 0, 230, 0); const bulb = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 18), new THREE.MeshBasicMaterial({ color: 0xfff2c8 })); bulb.position.set(DEN.x, F + 1120, HERE); room.add(bulb);
    for (const parts of [wood, matt]) room.add(new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, roughness: 0.9, emissive: 0x4a3620, side: THREE.DoubleSide }))); room.traverse(o => { o.userData.noHit = true; }); room.visible = false; return room;
}
/** The tins of the profile seen from the road: signs with an arrow, one before every hollow. */
function signs(matt) { for (const [q, d] of [[130, -80], [STOPS.well - 480, 90], [STOPS.raid - 480, -90], [STOPS.den - 480, 100]]) { const [x, z] = ROAD.at(q, d), t = inside(matt, x, ground(x, z), z, { ry: Math.PI + ROAD.way(q) + 0.2 * Math.sign(d) }); t(cyl(2, 2, 46, 8), OAK, 0, 23, 0); t(profile([[-24, -8], [16, -8], [28, 0], [16, 8], [-24, 8]], 3, 0.6), PAPER, 0, 44, 0, { rz: Math.PI / 2 }); t(profile([[-14, -2], [8, -2], [8, -6], [18, 0], [8, 6], [8, 2], [-14, 2]], 1.4), 0xc23c2c, 0, 44, 2.4, { rz: Math.PI / 2 }); } }

export function buildDesert(arena) {
    const group = new THREE.Group(), wood = [], matt = [], shiny = []; group.name = 'toybox:desert';
    sand(group); things(wood, matt, shiny); signs(matt); litter(group);
    for (const [parts, look] of [[wood, { roughness: 0.86 }], [matt, { roughness: 0.94 }], [shiny, { roughness: 0.45, metalness: 0.3 }]]) { const m = new THREE.Mesh(groundShade(bake(parts), 30, 0.75), kitMaterial({ flatShading: false, side: THREE.DoubleSide, ...look })); m.castShadow = m.receiveShadow = true; group.add(m); }
    const shade = contactShadows(arena.solids.filter(s => s.id !== 'fan')); shade.position.y += 7; group.add(shade);
    const room = workshop(), blades = fan(group); group.add(room); group.userData = { room, fan: blades };
    return { group, blades: null };
}
