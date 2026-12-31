/**
 * The tree house as it stands before the first bell: boards the children found, with the evening shining between them, the oak that goes up
 * through the room, and the furniture they carried up a ladder. The little things are in treehouseClutter.js, what moves by itself in
 * treehouseThings.js, what the mission moves in treehouseModels.js; the solids and the measures all of them follow are in treehouseMap.js.
 *
 *   buildTreehouse   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * The parts go into lists by what they are made of: `wood` with a grain, `cloth` with a weave, `rough` (bark, clay, paper), `gloss` (paint, brass,
 * glass: the only ones that glint) and the flat pictures. Each list becomes two meshes, the west and the east half of the room, so that the half
 * behind the plane is not drawn. Windows and hatch are real holes: one sees hills, village and garden through them, and they shift as one flies.
 * What is not a solid lies flat, hangs on a wall or stands close to one. Every y is measured from the floor. Nothing three.js is built when
 * this module loads.
 */
import { groundLevel } from '../../config.js';
import { kitMaterial, profile } from '../../core/meshkit.js';
import { cloth, contactShadows, cushion, cyl, groundShade, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { bakeGrain, weave } from './grainKit.js';
import { ball, clutter, lathe, painted } from './treehouseClutter.js';
import { HALL, HUT, OPEN, TRUNK, WINDOWS } from './treehouseMap.js';
import { grain } from './treehouseModels.js';
import { GRASS, decals, floorboards, garden, grit, panorama, pasted, sprig, walls } from './treehousePaint.js';
import { foliage } from './treehouseThings.js';

const TAU = Math.PI * 2, OAK = 0xa57a50, PINE = 0xcba272, GREY = 0x9c8a72, DARK = 0x5d4330, CREAM = 0xefe4ca, IRON = 0x3c4048, BRASS = 0xc79a48, ROPE = 0xcdb37c, RED = 0xc4402f, TEAL = 0x3a857e;
const ease = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A timber cut with an axe: its faces are not quite flat and its edges not quite straight. */
function hewn(w, h, d, seed) {
    const size = [w, h, d], g = new THREE.BoxGeometry(w, h, d, ...size.map(v => Math.max(1, Math.min(18, Math.round(v / 44))))), p = g.attributes.position, long = size.indexOf(Math.max(...size));
    for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) if (k !== long) { const t = p.getComponent(i, long) * 0.02 + seed * 7.3; p.setComponent(i, k, p.getComponent(i, k) * (0.88 + 0.2 * noise(t, k * 5 + Math.sign(p.getComponent(i, k)) * 3)) + (noise(t * 0.5, k * 9 + 2) - 0.5) * 4); }
    g.computeVertexNormals(); return g;
}
/** A pole with its bark still on, knobbly, standing up from y = 0. */
const pole = (r, h, seed) => { const g = new THREE.CylinderGeometry(r * 0.94, r, h, 14, 14).translate(0, h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.94 + 0.14 * noise(y * 0.03 + seed, Math.atan2(p.getZ(i), p.getX(i)) + 4); p.setX(i, p.getX(i) * k + 3 * Math.sin(y * 0.012 + seed)); p.setZ(i, p.getZ(i) * k + 3 * Math.cos(y * 0.01 + seed)); } g.computeVertexNormals(); return g; };

// --- Boards: floor, walls, roof ---
/** A sheet w × h with rectangles [x0, x1, y0, y1] cut out one by one, laid by a matrix; the picture runs through, `tile` units to one repeat. */
function boarded(group, material, { w, h, hole = null, m, tile, shift = 0, upright = false, shade }) {
    const [X, Y] = [w / 2, h / 2], pieces = hole ? [[-X, hole[0], -Y, Y], [hole[1], X, -Y, Y], [hole[0], hole[1], -Y, hole[2]], [hole[0], hole[1], hole[3], Y]] : [[-X, X, -Y, Y]], pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), n = new THREE.Vector3(0, 0, 1).transformDirection(m);
    for (const [x0, x1, y0, y1] of pieces) {
        const nx = Math.max(1, Math.round((x1 - x0) / 58)), ny = Math.max(1, Math.round((y1 - y0) / 58)), at = (i, j) => { const x = x0 + (x1 - x0) * i / nx, y = y0 + (y1 - y0) * j / ny; v.set(x, y, 0).applyMatrix4(m); pos.push(v.x, v.y + groundLevel, v.z); nor.push(n.x, n.y, n.z); uv.push((upright ? y : x) / tile + shift, (upright ? x : y) / tile + shift * 1.7); const k = shade(v.x, v.y, v.z); col.push(k, k * 0.985, k * 0.96); };
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(i + a, j + b);
    }
    const g = new THREE.BufferGeometry(); for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    const mesh = new THREE.Mesh(g, material); mesh.receiveShadow = true; group.add(mesh);
}
const laid = (x, y, z, rx, ry) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));

function shell(group, { wood, rough, gloss }, arena) {
    const { x: X, z: Z, h: H } = HALL, { map, light } = walls(), corner = (a, b) => Math.min(ease(a, -20, 150), ease(b, -20, 150)), [hx, , hz] = HUT.hatch;
    // The low sun stands in the west: it comes in between the boards there, less so elsewhere, and hardly in the east
    const side = k => new THREE.MeshLambertMaterial({ map, vertexColors: true, emissiveMap: light, emissive: new THREE.Color(1, 0.86, 0.6).multiplyScalar(k) }), soft = side(0.9);
    boarded(group, new THREE.MeshLambertMaterial({ map: floorboards(), vertexColors: true }), { w: 2 * X, h: 2 * Z, m: laid(0, 0, 0, -Math.PI / 2, 0), tile: 660, hole: [hx - 84, hx + 84, -hz - 84, -hz + 84], shade: (x, y, z) => (0.55 + 0.45 * corner(X - Math.abs(x), Z - Math.abs(z))) * (0.86 + 0.28 * noise(x * 0.008 + 4, z * 0.008)) * (0.66 + 0.34 * ease(Math.hypot(x - TRUNK.x, z - TRUNK.z), 60, 150)) });
    WINDOWS.forEach(({ at, ry }, i) => {
        const c = i === 1 ? at[0] * -1 : i ? at[2] : -at[2], long = i === 1 ? X : Z, y = OPEN.y - H / 2;
        boarded(group, side([1.9, 0.9, 0.6][i]), { w: 2 * long, h: H, hole: [c - OPEN.w / 2, c + OPEN.w / 2, y - OPEN.h / 2, y + OPEN.h / 2], m: laid(i === 1 ? 0 : at[0], H / 2, i === 1 ? at[2] : 0, 0, ry), tile: 640, shift: 0.31 * i, upright: i === 1, shade: (x, yy, z) => (0.62 + 0.42 * corner(long - Math.abs(i === 1 ? x : z), Math.min(yy + 30, H - yy + 30))) * (0.84 + 0.3 * noise((x + z) * 0.01 + i * 9, yy * 0.012)) });
    });
    boarded(group, soft, { w: 2 * X, h: H, m: laid(0, H / 2, -Z, 0, 0), tile: 640, shift: 0.63, shade: (x, y) => (0.62 + 0.42 * corner(X - Math.abs(x), Math.min(y + 30, H - y + 30))) * (0.84 + 0.3 * noise(x * 0.01 + 31, y * 0.012)) });
    boarded(group, side(1.2), { w: 2 * X, h: 2 * Z, m: laid(0, H, 0, Math.PI / 2, 0), tile: 640, shift: 0.17, shade: (x, y, z) => (0.55 + 0.4 * corner(X - Math.abs(x), Z - Math.abs(z))) * (0.6 + 0.4 * ease(Math.hypot(x - TRUNK.x, z - TRUNK.z), 60, 170)) });
    // Rafters with the bark side down, a rail round the room, corner poles lashed with rope; skirting
    let n = 1; for (let x = -480; x <= 480; x += 240) wood.push(put(hewn(27, 34, 2 * Z, n++), n % 2 ? OAK : 0x94704e, x, H - 17, 0)); for (const z of [-300, 330]) wood.push(put(hewn(2 * X, 16, 24, n++), PINE, 0, H - 8, z));
    for (const x of [-X + 12, X - 12]) for (const z of [-Z + 12, Z - 12]) { rough.push(put(pole(19, H, n++), 0x8d7458, x, 0, z)); for (const y of [205, 555]) for (let i = 0; i < 4; i++) rough.push(put(new THREE.TorusGeometry(21, 3, 6, 18), ROPE, x, y - 10 + i * 6.4, z, { rx: Math.PI / 2 + (i % 2 ? 0.1 : -0.1) })); }
    for (const y of [205, 555]) for (const s of [-1, 1]) wood.push(put(hewn(2 * X, 21, 13, n++), OAK, 0, y, s * (Z - 6.5)), put(hewn(13, 21, 2 * Z, n++), OAK, s * (X - 6.5), y, 0));
    for (const s of [-1, 1]) wood.push(put(hewn(2 * X, 15, 9, n++), DARK, 0, 7, s * (Z - 4)), put(hewn(9, 15, 2 * Z, n++), DARK, s * (X - 4), 7, 0));
    // Mended with what there was: a sheet of tin, a cupboard door, a road sign
    const tin = (w, h) => { const g = new THREE.PlaneGeometry(w, h, 64, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 2.4 + 2 * Math.sin(p.getX(i) * 0.42)); g.computeVertexNormals(); return g; };
    let t = inside(gloss, -X + 1, 110, 390, { ry: Math.PI / 2, rz: 0.03 }); t(tin(170, 120), 0x8d999c); for (const a of [-76, 0, 76]) for (const b of [-52, 52]) t(ball(2.6, 8), 0x9a5a36, a, b, 5);
    t = inside(gloss, X - 1, 96, -170, { ry: -Math.PI / 2, rz: -0.02 }); t(tin(190, 100), 0x9d8f80); for (const a of [-86, 86]) for (const b of [-42, 42]) t(ball(2.6, 8), 0x7a4a30, a, b, 5);
    t = inside(wood, 330, 100, Z - 4, { ry: Math.PI, rz: 0.05 }); painted(t, gloss, 330, 100, Z - 4, { ry: Math.PI, rz: 0.05 });
    // The windows: frames of old laths, a sill with a pot, the rail the shutter runs on
    WINDOWS.forEach(({ at, ry }, i) => {
        const w = inside(wood, ...at, { ry }), g = inside(gloss, ...at, { ry });
        for (const s of [-1, 1]) { w(hewn(20, OPEN.h + 40, 17, n++), CREAM, s * (OPEN.w / 2 + 8), 0, 7); w(hewn(OPEN.w + 58, 17, s < 0 ? 42 : 17, n++), CREAM, 0, s * (OPEN.h / 2 + 8), s < 0 ? 17 : 7); w(cushion(5, OPEN.h, 30, 1), 0x7a5c40, s * OPEN.w / 2, 0, -14); w(cushion(OPEN.w, 5, 30, 1), 0x7a5c40, 0, s * OPEN.h / 2, -14); for (const q of [-1, 1]) g(ball(2.6, 8), IRON, s * (OPEN.w / 2 + 8), q * (OPEN.h / 2 + 8), 16); }
        g(cushion(2 * OPEN.w + 60, 8, 7, 2), IRON, OPEN.w / 2 + 10, OPEN.h / 2 + 22, 12); for (const q of [-120, 130, 390]) { g(cushion(7, 20, 14, 2), 0x565b64, q, OPEN.h / 2 + 24, 5); g(ball(2.4, 8), 0x8d949c, q, OPEN.h / 2 + 30, 13); }
    });
}

/** What is outside: the country round the house, the garden under it. */
function outside(group) {
    const view = panorama(), WIDE = 4.6; view.wrapS = THREE.MirroredRepeatWrapping; view.repeat.x = TAU / WIDE; view.offset.x = 0.5 - Math.PI / WIDE; // (the north, which no window looks to, is what was left over)
    const far = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 1400, 72, 1, true, -Math.PI, TAU), new THREE.MeshBasicMaterial({ map: view, side: THREE.BackSide, fog: false })); far.position.y = groundLevel + 200;
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(1500, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(GRASS), fog: false })), below = new THREE.Mesh(new THREE.PlaneGeometry(1150, 1150).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: garden(), fog: false }));
    lawn.position.y = groundLevel - 500; below.position.set(HUT.hatch[0], groundLevel - 498, HUT.hatch[2]); group.add(far, lawn, below);
}

/** The oak: ridged bark with moss on its north side, an owl's hole, brackets of fungus, a heart cut into it; its branch and the nest. */
function oak({ rough, wood, gloss, flat }, group) {
    const bark = new THREE.Color(0x4a3727), pale = new THREE.Color(0x957657), moss = new THREE.Color(0x6d8240), c = new THREE.Color(), { x, z, r: R } = TRUNK, H = HALL.h;
    const ridge = (a, y) => { const w = a * 13 + 3.4 * noise(y * 0.012 + 3, Math.cos(a) * 2 + 5) + 1.7 * noise(y * 0.045, Math.sin(a) * 3 + 8); return Math.abs(Math.sin(w)) ** 0.6 * (0.55 + 0.45 * Math.min(1, Math.abs(Math.sin(y * 0.055 + 5 * noise(Math.cos(a) * 4 + 5, Math.sin(a) * 4 + 5)))* 3)); };
    const hole = (a, y) => Math.hypot(Math.atan2(Math.sin(a - OWL.a), Math.cos(a - OWL.a)) * R / 25, (y - OWL.y) / 31);
    const radius = (a, y) => { const h = hole(a, y); return R - 9 + 9 * noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + y * 0.006) + 7 * ridge(a, y) * ease(h, 0.8, 1.5) + 34 * Math.max(0, 1 - y / 70) ** 2 * (0.6 + 0.4 * Math.sin(a * 5 + 1)) + (h < 1.5 ? 9 * Math.max(0, 1 - Math.abs(h - 1.12) / 0.34) : 0) - 26 * (1 - ease(h, 0.7, 1.02)); };
    rough.push(cloth(108, 60, (u, v) => { const a = -u * TAU, y = v * H, r = radius(a, y); return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }, (u, v) => { const a = -u * TAU, y = v * H, h = hole(a, y); return c.copy(bark).lerp(pale, ridge(a, y) * (0.75 + 0.4 * noise(a * 3 + 9, y * 0.03))).lerp(moss, 0.8 * ease(-Math.sin(a) + 1.2 * noise(a * 5 + 20, y * 0.02) - y / 700, 0.62, 1.1)).multiplyScalar(h < 0.95 ? 0.16 : 1).toArray(); }));
    const on = (a, y, out = 0) => { const r = radius(a, y) + out; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; };
    for (const [a, y, s] of [[2.5, 120, 1], [2.7, 152, 0.8], [2.38, 178, 0.6], [-0.9, 300, 0.8], [-0.7, 326, 0.6], [4, 80, 0.8]]) { const [px, , pz] = on(a, y, -4); for (const [q, k, h] of [[17, 0xb9793e, 0], [14.6, 0xd9a868, 2], [11, 0xeed6a6, 4]]) rough.push(put(new THREE.CylinderGeometry(q * s, q * s * 0.86, 3.4 * s, 18, 1, false, 0, Math.PI), k, px, y + h * s, pz, { ry: -a })); }
    pasted(flat, x, 0, z, { ry: Math.PI / 2 + 2.45 })('heart', 48, 48, 0, 300, R + 2);
    // The ring of planks round the foot, the gap in the roof with a rope round it
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; wood.push(put(cushion(46, 7, 15, 2), i % 2 ? OAK : PINE, x + Math.cos(a) * (R + 24), 3, z + Math.sin(a) * (R + 24), { ry: -a - Math.PI / 2 })); } for (let i = 0; i < 5; i++) rough.push(put(new THREE.TorusGeometry(R + 2, 4.4, 7, 40), ROPE, x, H - 48 + i * 8, z, { rx: Math.PI / 2 + (i % 2 ? 0.03 : -0.03) }));
    // The branch
    const limb = (pts, r0, r1, n) => { const curve = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(curve, n, 1, 12), p = g.attributes.position, m = new THREE.Vector3(), col = []; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / n, a = (i % 13) / 12 * TAU, k = ridge(a, t * 330), q = (r0 + (r1 - r0) * t) * (0.86 + 0.16 * k + 0.12 * noise(t * 9, 3)); curve.getPointAt(Math.min(1, t), m); p.setXYZ(i, m.x + (p.getX(i) - m.x) * q, m.y + (p.getY(i) - m.y) * q, m.z + (p.getZ(i) - m.z) * q); c.copy(bark).lerp(pale, k); if (p.getY(i) > m.y + q * 0.5) c.lerp(moss, 0.4); col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.translate(0, groundLevel, 0); rough.push({ geo: g, color: null, t: {} }); };
    limb([[x + 30, 400, z + 30], [240, 420, 220], [340, 436, 322], [430, 474, 400], [500, 560, 470]], 25, 11, 34); limb([[330, 436, 316], [400, 440, 280], [470, 470, 262]], 11, 4, 14); limb([[430, 474, 400], [452, 500, 452], [448, 540, 500]], 9, 3, 12); limb([[392, 452, 366], [350, 500, 420], [330, 540, 470]], 7, 2.4, 12);
    // The nest: twigs any way they would go, moss and feathers in it, and what shines
    const [nx, , nz] = HUT.nest, r = stream(17); for (let i = 0; i < 120; i++) { const a = r(0, TAU), k = r(0, 1), q = 36 + 24 * k; rough.push(put(new THREE.CylinderGeometry(0.9, 1.7, r(38, 68), 4), [0x8a6a42, 0xa88552, 0x5d4530, 0x75604a][i % 4], nx + Math.cos(a) * q, 442 + 34 * k + r(-4, 4), nz + Math.sin(a) * q, { rz: Math.PI / 2 + r(-0.3, 0.3), ry: -a + Math.PI / 2 + r(-0.5, 0.5), order: 'YXZ' })); }
    rough.push(put(lathe([[0, 450], [26, 452], [40, 462], [48, 478]], 24), 0x7a6a44, nx, 0, nz)); const g = inside(gloss, nx, 456, nz); g(new THREE.TorusGeometry(8, 1.7, 8, 20), 0xf0c04a, 26, 12, -20, { rx: 0.7 }); g(ball(3.4, 6), 0xe05a7a, 26, 20, -15); g(tube([[-34, 12, -14], [-20, 18, -20], [-2, 17, -28]], 1.6, 10), 0xcfd6dc); g(ball(6.4, 12), 0xcfd6dc, 4, 17, -30, { sy: 0.4, sz: 0.7 }); // a ring, a spoon, a key, marbles, a button, a bottle top
    g(new THREE.TorusGeometry(5, 1.5, 6, 16), BRASS, -14, 10, 32, { rx: 1.2 }); g(cushion(3, 3, 22, 1), BRASS, -8, 12, 18, { ry: 0.4 }); g(cushion(7, 2.4, 3, 0.8), BRASS, -3, 12, 9); g(ball(6, 14), 0x3d9ad4, 14, 9, 28); g(ball(5, 14), 0x4ab06a, 30, 9, 16); g(cyl(6, 6, 2.2, 16), RED, -30, 11, 12, { rx: 0.4 }); g(cyl(7, 7, 2.4, 18), 0xe0e4e8, 18, 12, 6, { rz: 0.3 });
}
/** Where the owl lives: the way out of the trunk, and how high. */
const OWL = Object.freeze({ a: -2.2, y: 372 });

function furniture({ wood, cloth: fabric, rough, gloss, flat }) {
    // The hatch's frame and how thick the floor is; the winch, its feet braced
    const [hx, , hz] = HUT.hatch; for (const s of [-1, 1]) { wood.push(put(hewn(200, 12, 15, s + 60), OAK, hx, 6, hz + s * 92), put(hewn(15, 12, 170, s + 63), OAK, hx + s * 92, 6, hz), put(cushion(172, 34, 6, 1.4), 0x6a4c34, hx, -16, hz + s * 85), put(cushion(6, 34, 172, 1.4), 0x7a5a3e, hx + s * 85, -16, hz)); for (const q of [-1, 1]) gloss.push(put(ball(3, 8), IRON, hx + s * 92, 13, hz + q * 92)); } for (const q of [-40, 40]) gloss.push(put(cushion(30, 3, 22, 1.4), IRON, hx + q, 12.4, hz - 92));
    let t = inside(wood, ...HUT.winch), g = inside(gloss, ...HUT.winch); for (const s of [-1, 1]) { t(hewn(16, 196, 22, s + 70), OAK, s * 47, 98, 0); t(hewn(20, 13, 74, s + 73), 0x8a6644, s * 47, 6, 0); for (const q of [-1, 1]) t(cushion(10, 74, 12, 2), GREY, s * 47, 40, q * 21, { rx: -q * 0.52 }); g(cyl(10, 10, 4, 20), IRON, s * 56.5, 118, 0, { rz: Math.PI / 2 }); for (const y of [14, 180]) for (const q of [-5, 5]) g(ball(2.2, 8), 0x8d949c, s * 55, y, q); } t(hewn(114, 16, 24, 77), OAK, 0, 194, 0); t(hewn(80, 11, 11, 78), GREY, 0, 34, 0);
    g(cyl(9, 9, 3, 6), IRON, 0, 194, 13, { rx: Math.PI / 2 }); g(new THREE.TorusGeometry(24, 4, 8, 24), IRON, -250 - HUT.winch[0], 596, -400 - HUT.winch[2]); g(cyl(20, 20, 6, 24), 0x8a5f3c, -250 - HUT.winch[0], 596, -400 - HUT.winch[2], { rx: Math.PI / 2 }); g(cushion(7, 48, 14, 2), IRON, -250 - HUT.winch[0], 616, -400 - HUT.winch[2]); // the pulley over the hatch
    // The treasure shelf over its crates
    const [sx, sy] = HUT.shelf; wood.push(put(hewn(268, 13, 58, 80), PINE, sx, sy - 6, -531)); for (const s of [-1, 1]) wood.push(put(profile([[0, 0], [44, 0], [36, -10], [12, -36], [0, -46]], 8, 1), OAK, sx + s * 100, sy - 12, -556, { ry: -Math.PI / 2 })); wood.push(put(cushion(270, 110, 8, 3), 0xb99468, sx, sy + 54, -555)); pasted(flat, sx, sy + 54, -550.6)('treasures', 262, 100); for (const x of HUT.pegs) for (const s of [-1, 1]) gloss.push(put(tube([[0, 0, 0], [0, 0, 10], [0, 7, 12]], 1.4, 6), BRASS, x + s * 26, sy + 20, -550)); for (const a of [-126, 126]) for (const b of [8, 100]) gloss.push(put(ball(2.6, 8), IRON, sx + a, sy + b, -550));
    for (let i = 0; i < 2; i++) crate({ wood }, -480 + i * 120, -520, 108, 70, 124, i); for (let i = 0; i < 17; i++) gloss.push(put(ball(11, 14), [0xc23a2a, 0xd9a23a, 0xb8322a][i % 3], -514 + (i % 5) * 17, 92 + Math.floor(i / 5) * 7, -540 + (i * 7 % 3) * 20, { sy: 0.9 })); // apples
    // The table on its crate; stumps to sit on
    t = inside(wood, -330, 0, 230); for (let i = 0; i < 4; i++) t(hewn(232 - (i % 2) * 8, 14, 36, 90 + i), i % 2 ? PINE : 0xb58a5c, (i % 3) * 3 - 3, 121, -56 + i * 37.4); for (const x of [-84, 84]) t(cushion(14, 8, 144, 2), OAK, x, 112, 0); crate({ wood }, -330, 230, 148, 98, 110, 1);
    for (const [x, z, s] of [[-470, 90, 1], [-170, 330, 2]]) {
        const r = a => 43 + 3 * Math.abs(Math.sin(a * 9 + s)) + 2 * noise(Math.cos(a) * 3 + 5, s * 4), k = new THREE.Color(); rough.push(cloth(54, 8, (u, v) => { const a = -u * TAU, q = r(a) + 5 * (1 - v) ** 3; return [x + Math.cos(a) * q, v * 82, z + Math.sin(a) * q]; }, u => k.set(0x46331f).lerp(new THREE.Color(0x92745a), Math.abs(Math.sin(u * TAU * 9 - s)) ** 0.7).toArray()));
        wood.push(put(cyl(42, 42, 3, 34), 0xd6ae78, x, 82.6, z)); for (let i = 1; i < 9; i++) rough.push(put(new THREE.TorusGeometry(i * 4.5, i === 8 ? 1.6 : 0.6, 4, 30), i === 8 ? 0x7a5230 : 0xa87c4a, x + (8 - i) * 0.6, 84.2, z, { rx: Math.PI / 2, sx: 1 + (i % 3) * 0.02 })); rough.push(put(cushion(26, 0.8, 1.4, 0.3), 0x7a5230, x + 14, 84.4, z + 8, { ry: 0.5 }));
    }
    // The bed: ticking, a patchwork quilt, a pillow
    const stripe = new THREE.Color(), quilt = [0xb8453a, 0xdba53c, 0x3f7f8a, 0xe9dcc0, 0x7d9a56, 0x8a5a86, 0xd98a5a].map(k => new THREE.Color(k)), white = new THREE.Color(CREAM); fabric.push(put(cushion(288, 54, 198, 20, 4), 0xd9ccb0, 430, 29, 430)); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) fabric.push(put(cushion(5, 38, 2, 1), 0x6f8fae, 430 + i * 30, 29, 430 + s * 98.6)); wood.push(put(hewn(292, 8, 202, 95), GREY, 430, 3, 430));
    const patch = (u, v) => [Math.min(6, Math.floor(u * 7)), Math.min(6, Math.floor(v * 7))], sheet = cloth(84, 84, (u, v) => { const over = Math.max(0, Math.abs(v - 0.5) - 0.39), foot = Math.max(0, 0.1 - u), a = Math.abs(Math.sin(u * 7 * Math.PI)), b = Math.abs(Math.sin(v * 7 * Math.PI)), puff = 5 * Math.sqrt(Math.min(a, b)); return [283 + u * 206 + foot * 40 - 6 * Math.min(1, foot * 24), 61 + puff + 4 * noise(u * 6, v * 6) - over * 420 - foot * 330, 430 + (v - 0.5) * 246 - Math.sign(v - 0.5) * over * 190 + Math.sign(v - 0.5) * Math.min(1, over * 16) * (4 + 4 * Math.sin(u * 26))]; }, () => [1, 1, 1]);
    const geo = sheet.geo.toNonIndexed(), col = geo.attributes.color, p84 = 84; for (let q = 0; q < col.count / 6; q++) { const u = (q % p84 + 0.5) / p84, v = (Math.floor(q / p84) + 0.5) / p84, [i, j] = patch(u, v), fu = u * 7 - i, fv = v * 7 - j, k = (i * 3 + j * 5) % 7; stripe.copy(quilt[k]); if (k % 3 === 0 && Math.hypot(fu - 0.5, fv - 0.5) < 0.22) stripe.copy(white); else if (k % 3 === 1 && Math.floor(fu * 6) % 2) stripe.lerp(white, 0.4); else if (k === 5 && Math.abs(fu - fv) < 0.12) stripe.copy(quilt[1]); for (let n = 0; n < 6; n++) col.setXYZ(q * 6 + n, stripe.r, stripe.g, stripe.b); } fabric.push({ geo, color: null, t: {} });
    fabric.push(put(cushion(78, 34, 148, 16, 6), 0xe9e2d2, 520, 78, 438, { rz: 0.1 })); for (const s of [-1, 1]) fabric.push(put(cushion(70, 24, 5, 2), 0xb8453a, 520, 78, 438 + s * 73, { rz: 0.1 })); for (let i = 0; i < 12; i++) fabric.push(put(ball(2.8, 6), 0x3f7f8a, 496 + (i % 3) * 22, 97 + (i % 3) * 1.6, 390 + Math.floor(i / 3) * 32, { sy: 0.4 }));
    chest({ wood, gloss, flat }); telescope({ wood, gloss });
    const slice = (k, n = 60) => new THREE.SphereGeometry(55, n / 10, 22, k / 12 * TAU, TAU / 12); for (let k = 0; k < 12; k++) gloss.push(put(slice(k), k % 2 ? CREAM : [RED, 0x3f74ac, 0xe0ae3a][k / 2 % 3], -480, 55, 460, { rz: 0.4 })); for (const s of [-1, 1]) gloss.push(put(cyl(10, 10, 3, 20), CREAM, -480 - Math.sin(0.4) * 53.6 * s, 55 + Math.cos(0.4) * 53.6 * s, 460, { rz: 0.4 }));
    // The kite, its sticks and bows
    const at = [120, 430, 546, { ry: Math.PI, rz: 0.2 }], f = inside(fabric, ...at), w = inside(wood, ...at); for (const [s, u, k] of [[1, 1, RED], [-1, 1, 0xe0ae3a], [1, -1, 0x3f74ac], [-1, -1, TEAL]]) f(profile(u > 0 ? [[0, 96], [s * 70, 10], [0, 10]] : [[0, 10], [s * 70, 10], [0, -96]], 1.6), k); w(cyl(1.8, 1.8, 192, 8), PINE, 0, 0, 3); w(cyl(1.8, 1.8, 140, 8), PINE, 0, 10, 4.6, { rz: Math.PI / 2 }); pasted(flat, ...at)('owl', 40, 50, 0, 18, 6.6);
}
function crate({ wood }, x, z, w, d, h, k) {
    const t = inside(wood, x, 0, z), rows = [16, h * 0.46, h * 0.82], c = [0xb98f62, 0xa07c56, GREY]; rows.forEach((y, i) => { for (const s of [-1, 1]) { t(hewn(w, 27, 6, i + s + k * 7 + 100), c[(i + k) % 3], 0, y, s * (d / 2)); t(hewn(6, 27, d, i + s + k * 7 + 130), c[(i + k + 1) % 3], s * (w / 2 - 1), y, 0); } });
    for (const a of [-1, 1]) for (const b of [-1, 1]) t(cushion(9, h, 9, 2), PINE, a * (w / 2 - 7), h / 2, b * (d / 2 - 7)); for (let i = 0; i < 3; i++) t(cushion(w - 4, 4, d / 3 - 3, 1), 0x8a6846, 0, 4, (i - 1) * d / 3); if (k !== 0) for (let i = 0; i < 3; i++) t(hewn(w + 4, 6, d / 3 - 1, i + 160), i % 2 ? PINE : 0xb58a5c, 0, h + 3, (i - 1) * d / 3);
}
function chest({ wood, gloss, flat }) {
    const at = [480, 0, -430, { ry: -0.12 }], t = inside(wood, ...at), g = inside(gloss, ...at); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) t(hewn(154, 17.4, 5, i + s + 180), i % 2 ? 0x7d5838 : 0x8a6442, 0, 11 + i * 18.4, s * 49); for (const s of [-1, 1]) t(cushion(5, 74, 98, 1.6), 0x74502f, s * 76, 39, 0);
    for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * Math.PI; t(cushion(156, 6, 19, 1.8), i % 2 ? 0x8d6440 : 0x7d5838, 0, 76 + Math.sin(a) * 41, Math.cos(a) * 51, { rx: a - Math.PI / 2 }); } for (const s of [-1, 1]) t(profile(Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * Math.PI) * 48, Math.sin(i / 16 * Math.PI) * 38]), 4), 0x74502f, s * 75, 76, 0, { ry: Math.PI / 2 });
    for (const x of [-60, 0, 60]) { for (const s of [-1, 1]) g(cushion(13, 76, 3, 1), IRON, x, 39, s * 53); g(new THREE.TorusGeometry(54, 2.6, 6, 28, Math.PI), IRON, x, 76, 0, { ry: Math.PI / 2, sx: 1.04, sy: 0.87 }); for (const y of [10, 38, 66]) g(ball(2.8, 8), 0x8d949c, x, y, 55); for (const a of [0.7, 1.2]) g(ball(2.8, 8), 0x8d949c, x, 76 + Math.sin(a) * 46, Math.cos(a) * 56); }
    g(cushion(26, 30, 7, 3), BRASS, 0, 64, 57); g(cyl(3.6, 3.6, 3, 12), 0x1c1a18, 0, 66, 60.6, { rx: Math.PI / 2 }); g(cushion(3, 9, 2.4, 0.8), 0x1c1a18, 0, 60, 60.8); for (const s of [-1, 1]) g(tube([[s * 78, 52, -20], [s * 90, 38, -12], [s * 90, 38, 12], [s * 78, 52, 20]], 3.4, 14, 8), 0x8a6a42);
    pasted(flat, ...at)('sail', 40, 40, 32, 38, 52.4, { rz: 0.1 });
}
function telescope({ wood, gloss }) {
    const [x, z] = [440, 60], t = inside(gloss, x, 0, z); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4, c = Math.cos(a), s = Math.sin(a); wood.push(put(tube([[x + c * 62, 2, z + s * 62], [x + c * 30, 104, z + s * 30], [x + c * 7, 200, z + s * 7]], 5, 6, 8), 0x9a6a40, 0, 0, 0)); t(cyl(6.4, 6.4, 9, 12), BRASS, c * 31, 101, s * 31); t(cyl(3, 6, 9, 10), IRON, c * 62, 4, s * 62); t(tube([[c * 30, 96, s * 30], [0, 90, 0]], 1.4, 4), BRASS); }
    t(lathe([[0, 190], [12, 192], [13, 200], [9, 206], [9, 212], [0, 214]], 20), BRASS); const along = { rz: -Math.PI / 2 }; t(lathe([[0, -52], [13.4, -52], [14, -48], [13.4, -44], [13.4, 24], [16.4, 28], [16.4, 48], [15, 50]], 30), 0x7a4430, 20, 228, 0, along); t(lathe([[8, -100], [12, -98], [12, -92], [9.6, -89], [9.6, -54], [11, -52]], 26), BRASS, 20, 228, 0, along); for (const [q, r] of [[-47, 15], [24, 15.6], [47, 19]]) t(cyl(r, r, 5, 30), BRASS, 20 + q, 228, 0, along); t(cyl(15.4, 15.4, 1.6, 26), 0x8fc4de, 68.4, 228, 0, along); t(cyl(5, 5, 12, 14), BRASS, 0, 214, 10, { rx: Math.PI / 2 }); t(ball(6, 12), RED, 0, 214, 18);
}

/** A baked geometry in two thirds of the memory: directions as bytes, colours as half words, four of each, as graphics cards like them. */
function slim(geo) {
    for (const [name, Kind, one, last] of [['normal', Int8Array, 127, 0], ['color', Uint16Array, 65535, 65535]]) { const a = geo.attributes[name], out = new Kind(a.count * 4).fill(last); for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.max(-one, Math.min(one, a.array[i * 3 + k] * one))); geo.setAttribute(name, new THREE.BufferAttribute(out, 4, true)); }
    return geo;
}
/** One mesh for each half of the room. */
function halves(parts, material, shadow, size) {
    const side = [[], []], box = new THREE.Box3(), c = new THREE.Vector3();
    for (const o of parts) { box.setFromBufferAttribute(o.geo.attributes.position).getCenter(c); side[c.x + (o.t.x ?? 0) < 0 ? 0 : 1].push(o); }
    return side.filter(s => s.length).map(s => { const m = new THREE.Mesh(slim(groundShade(bakeGrain(s, size), 60, 0.7)), material); if (!material.map) m.geometry.deleteAttribute('uv'); m.receiveShadow = true; m.castShadow = shadow; return m; });
}
export const buildTreehouse = arena => {
    const group = new THREE.Group(), L = { wood: [], cloth: [], rough: [], gloss: [], flat: [] };
    group.name = 'toybox:treehouse';
    outside(group); shell(group, L, arena); oak(L, group); furniture(L); clutter(L);
    const lambert = map => new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
    group.add(...halves(L.wood, lambert(grain()), true, 120), ...halves(L.cloth, lambert(weave()), true, 46), ...halves(L.rough, lambert(grit()), true, 90), ...halves(L.gloss, kitMaterial({ flatShading: false, roughness: 0.36, metalness: 0.06, side: THREE.DoubleSide }), true, 90), decals(L.flat), contactShadows(arena.solids), ...foliage(sprig()));
    return { group, blades: null };
};
