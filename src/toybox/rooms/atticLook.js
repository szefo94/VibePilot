/**
 * The attic as it stands in the storm: boards, rafters, chimney and the furniture nobody could throw away. What lies about in it is in
 * atticClutter.js, what moves by itself in atticThings.js, what is switched on in the mission in atticModels.js; the solids and the measures all
 * of them follow are in atticMap.js. Every material is lit by atticLight.js, so the room is as dark as its lamps are.
 *
 *   buildAttic   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * The parts go into lists by what they are made of: `wood` with a grain, `cloth` with a weave, `rough` (brick, clay, cardboard), `gloss` (brass,
 * paint, china: the only ones that glint) and the flat pictures. Each list becomes two meshes, the west and the east half of the room, so that
 * the half behind the plane is not drawn. What is not a solid lies flat, hangs on a wall or stands under the eaves, where nobody can fly.
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { kitMaterial, profile } from '../../core/meshkit.js';
import { block, cloth, contactShadows, cyl, groundShade, inside, noise, put, sheet, stream, tube } from '../../world/roomKit.js';
import { ball, clutter, cushion, lathe } from './atticClutter.js';
import { ATTIC, BEAMS, HALF, OPENING, RIDGE, roofAt } from './atticMap.js';
import { dress } from './atticLight.js';
import { boards, carpet, cobweb, decals, floorboards, grit, pasted } from './atticPaint.js';
import { bakeGrain, weave, woodGrain } from './grainKit.js';

const TAU = Math.PI * 2, OAK = 0x96745a, DARK = 0x5f4636, PALE = 0xb8977a, BRASS = 0xae8238, IRON = 0x40454e, CREAM = 0xeee2c8, RED = 0xa83c30, TEAL = 0x3a7a78, LEATHER = 0x74482e;
const matt = map => new THREE.MeshLambertMaterial({ map, vertexColors: true });

/** A timber cut with an axe: its faces are not quite flat and its edges not quite straight. */
function hewn(w, h, d, seed) {
    const size = [w, h, d], g = new THREE.BoxGeometry(w, h, d, ...size.map(v => Math.max(1, Math.min(18, Math.round(v / 40))))), p = g.attributes.position, long = size.indexOf(Math.max(...size));
    for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) if (k !== long) { const t = p.getComponent(i, long) * 0.021 + seed * 7.3; p.setComponent(i, k, p.getComponent(i, k) * (0.9 + 0.17 * noise(t, k * 5 + Math.sign(p.getComponent(i, k)) * 3)) + (noise(t * 0.5, k * 9 + 2) - 0.5) * 3); }
    g.computeVertexNormals(); return g;
}

// --- Boards: floor, roof, gables ---
function shell(group, { wood, gloss }, arena) {
    const W = HALF.x * 2, D = HALF.z * 2, plank = boards(), low = RIDGE - HALF.z, slope = HALF.z * Math.SQRT2, k = new THREE.Color();
    /** Give a flat piece colours by where it is in the room: shade(x, y from the floor, z) → brightness, and how damp it is. */
    const tint = (m, base, shade) => { m.updateMatrix(); const p = m.geometry.attributes.position, v = new THREE.Vector3(), col = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); const [l, damp = 0] = shade(v.x, v.y - groundLevel, v.z); k.set(base).multiplyScalar(l); col.push(k.r * (1 - 0.42 * damp), k.g * (1 - 0.36 * damp), k.b * (1 - 0.2 * damp)); } m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); m.receiveShadow = true; group.add(m); return m; };
    const plane = (w, h, material, x, y, z, turn) => { const m = sheet(w, h, material, x, y, z, turn); m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(w, h, Math.max(1, Math.round(w / 46)), Math.max(1, Math.round(h / 46))); return m; };
    const ease = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, blot = (d, r) => 1 - ease(d, r * 0.35, r), [sx, sy, sz] = ATTIC.skylight;
    const puddle = [250, 418]; // (the roof leaks there; the bucket is in atticThings.js)
    // Dust lies thick where nobody walks; the way from the hatch to the trunk is trodden clean
    tint(plane(W, D, matt(floorboards()), 0, 0, 0), 0xffffff, (x, y, z) => { const edge = Math.min(ease(HALF.x - Math.abs(x), -10, 190), ease(HALF.z - Math.abs(z), -20, 180)); return [(0.5 + 0.5 * edge) * (0.84 + 0.3 * noise(x * 0.008 + 4, z * 0.008)), Math.max(0.9 * blot(Math.hypot(x - puddle[0], z - puddle[1]), 95), 0.5 * blot(Math.hypot(x - sx, (z - 170) * 1.3), 120))]; });
    const rafters = (x, y, z) => { const up = Math.abs(z), damp = z > 0 ? Math.max(0.75 * blot(Math.hypot(x - sx - 20, (y - sy + 175) * 0.8), 150), 0.95 * blot(Math.hypot((x - puddle[0]) * 1.4, y - 240), 130)) : 0.8 * blot(Math.hypot(x - 420, y - 330), 120); return [(0.46 + 0.54 * ease(HALF.z - up, 0, 170)) * (0.8 + 0.4 * noise(x * 0.011 + 9, y * 0.013 + (z > 0 ? 5 : 0))) * (1 - 0.6 * blot(Math.hypot(x + 310, z + 70), 150)), damp]; };
    const roof = matt(plank), lay = (m, w, h, x0 = 0, y0 = 0) => { const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + x0) / w + 0.5, (p.getY(i) + y0) / h + 0.5); return m; };
    tint(lay(plane(W, slope, roof, 0, RIDGE - HALF.z / 2, -HALF.z / 2, { rx: Math.PI / 4 }), 700, 520), 0xd9cfc6, rafters);
    // The slope at +z has the skylight's opening in it: four sheets round a hole, their boards running through; a lining as deep as the roof, and a frame
    const mid = HALF.z / 2, up = (mid - sz) * Math.SQRT2, X0 = sx - OPENING.x, X1 = sx + OPENING.x, Y0 = up - OPENING.slope, Y1 = up + OPENING.slope; // (`up`: the opening's middle, along the slope from the sheet's)
    for (const [x0, x1, y0, y1] of [[-W / 2, X0, -slope / 2, slope / 2], [X1, W / 2, -slope / 2, slope / 2], [X0, X1, -slope / 2, Y0], [X0, X1, Y1, slope / 2]]) {
        const m = plane(x1 - x0, y1 - y0, roof, 0, RIDGE - mid, mid, { rx: Math.PI * 3 / 4 }); m.geometry.translate((x0 + x1) / 2, -(y0 + y1) / 2, 0); // (seen from below the sheet's own y runs down the slope)
        tint(lay(m, 700, 520), 0xd9cfc6, rafters);
    }
    const trim = (w, h, d, c, u, v, out) => (c === CREAM ? gloss : wood).push(put(cushion(w, h, d, 2), c, sx + u, sy + (v + out) * Math.SQRT1_2, sz + (out - v) * Math.SQRT1_2, { rx: -Math.PI / 4 }));
    for (const s of [-1, 1]) { trim(8, 2 * OPENING.slope + 16, 46, OAK, s * (OPENING.x + 4), 0, 20); trim(2 * OPENING.x + 16, 8, 46, OAK, 0, s * (OPENING.slope + 4), 20); trim(20, 2 * OPENING.slope + 44, 9, CREAM, s * (OPENING.x + 12), 0, -4); trim(2 * OPENING.x + 44, 20, 9, CREAM, 0, s * (OPENING.slope + 12), -4); }
    // Gables: upright boards as a sheet cut to the roof; the low walls under the eaves
    for (const s of [-1, 1]) {
        const g = new THREE.PlaneGeometry(D, RIDGE, 20, 14), p = g.attributes.position; g.translate(0, RIDGE / 2, 0);
        for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) / RIDGE * roofAt(p.getX(i)));
        const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i) / 640, p.getX(i) / 560 + s * 0.23);
        const m = new THREE.Mesh(g, roof); m.position.set(s * HALF.x, arena.floor, 0); m.rotation.y = -s * Math.PI / 2;
        tint(m, 0xe6dacd, (x, y, z) => [(0.52 + 0.48 * Math.min(ease(HALF.z - Math.abs(z), 0, 150), ease(y, -40, 130), 0.35 + ease(roofAt(z) - y, 0, 130))) * (0.82 + 0.36 * noise(z * 0.012 + s * 9, y * 0.01)), 0.5 * blot(Math.hypot(z + s * 260, y - 170), 150)]);
        tint(lay(plane(W, low, roof, 0, low / 2, s * HALF.z, { rx: 0, ry: s > 0 ? Math.PI : 0 }), 700, 520, 90, s * 60), 0xcfc4ba, (x, y) => [(0.5 + 0.4 * ease(y, -10, 90) * (1 - 0.5 * ease(y, 120, 190))) * (0.84 + 0.32 * noise(x * 0.012, s * 5))]);
        wood.push(put(hewn(W, 16, 9, s + 3), DARK, 0, 8, s * (HALF.z - 5)), put(cushion(9, 15, D - 6, 2), DARK, s * (HALF.x - 5), 8, 0));
    }
    // Rafters, purlins, ridge, collar beams with their pegs, braces and straps
    let n = 0;
    for (let x = -640; x <= 640; x += 160) for (const s of [-1, 1]) if (!(s > 0 && Math.abs(x - sx) < 105)) {
        wood.push(put(hewn(18, slope, 25, n++), n % 3 ? OAK : 0x8a6a52, x, RIDGE - HALF.z / 2 - 9, s * (HALF.z / 2 - 9), { rx: -s * Math.PI / 4 }));
        const at = inside(gloss, x, low + 6, s * (HALF.z - 24), { rx: -s * Math.PI / 4 }); at(block(21, 6, 29), IRON); for (const u of [-1, 1]) at(ball(2, 6), 0x7a7f88, u * 5, 0, -s * 15);
    }
    for (const s of [-1, 1]) { wood.push(put(hewn(W, 20, 20, 30 + s), DARK, 0, low - 4, s * (HALF.z - 12))); wood.push(put(hewn(18, 160, 26, 33 + s), OAK, 20, 598, s * 60, { rx: -s * Math.PI / 4 })); }
    wood.push(put(hewn(W, 34, 18, 40), DARK, 0, RIDGE - 24, 0));
    for (const x of BEAMS) {
        wood.push(put(hewn(20, 24, 452, x), OAK, x, 442, 0), put(hewn(12, 206, 14, x + 1), OAK, x, 550, 0));
        for (const s of [-1, 1]) {
            wood.push(put(hewn(11, 100, 12, x + s), DARK, x, 486, s * 44, { rx: s * 0.7 })); for (const q of [0, 1]) wood.push(put(cyl(3, 3, 26, 8), PALE, x, 446 - q * 9, s * (196 + q * 8), { rz: Math.PI / 2 }));
            for (const u of [-1, 1]) { gloss.push(put(block(1.6, 46, 9), IRON, x + u * 10.4, 462, s * 8)); for (const y of [446, 476]) gloss.push(put(ball(1.8, 6), 0x7a7f88, x + u * 11.4, y, s * 8)); }
        }
    }
    // Cobwebs in the corners
    const webs = new THREE.MeshLambertMaterial({ map: cobweb(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (const [x, y, z, ry, s] of [[-630, 430, -165, 0.8, 130], [640, 440, 150, -2.2, 120], [-250, 470, -36, 2.4, 80], [560, 400, -190, 2.8, 90], [-650, 250, 380, 2.2, 110], [330, 250, -400, 0.4, 90]]) group.add(sheet(s, s, webs, x, y, z, { rx: 0, ry }));
    group.add(contactShadows(arena.solids.filter(s => s.plan !== false)));
}

/** Bricks laid one by one, no two of a colour, the mortar behind them; soot where the pipe of a stove once went in. */
function chimney({ rough, gloss }) {
    const rnd = stream(5), x = -310, z = -70, c = new THREE.Color(); rough.push(put(block(110, 660, 110), 0x9b9388, x, 330, z));
    for (let j = 0; j < 32; j++) for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) {
        const odd = (j + f) % 2, cuts = odd ? [-59, -29, 1, 31, 59] : [-59, -44, -14, 16, 59], a = cuts[i] + 1.6, b = Math.min(cuts[i + 1], 59) - 1.6, u = (a + b) / 2, turn = f * Math.PI / 2; if (rnd() < 0.015) continue;
        const soot = f === 1 ? Math.max(0, 1 - Math.hypot(u, 10 + j * 20 - 400) / 120) : 0; c.setHSL(0.025 + rnd(-0.012, 0.022), rnd(0.3, 0.46), rnd(0.27, 0.43) * (1 - 0.75 * soot)); if (rnd() < 0.08) c.setHSL(0.08, 0.16, 0.42 * (1 - 0.7 * soot)); const out = 56.4 + rnd(-1, 1.8);
        rough.push(put(new THREE.BoxGeometry(b - a, 16.6, 6), c.getHex(), x + Math.cos(turn) * u + Math.sin(turn) * out, 10 + j * 20, z - Math.sin(turn) * u + Math.cos(turn) * out, { ry: turn, rz: rnd(-0.012, 0.012) }));
    }
    const at = inside(gloss, x + 60, 120, z, { ry: Math.PI / 2 }); at(cushion(66, 74, 5, 3), IRON); at(cushion(54, 62, 7, 3), 0x2c3036); for (const s of [-1, 1]) { at(cyl(3, 3, 16, 10), BRASS, -31, s * 20, 4); at(cushion(48, 4, 9, 1.4), 0x4b515b, 0, s * 16, 0); } at(cushion(5, 22, 6, 2), BRASS, 20, 0, 5); // the soot door
    const pipe = inside(gloss, x + 60, 400, z, { ry: Math.PI / 2 }); pipe(cyl(23, 23, 5, 28), 0x4b515b, 0, 0, 0, { rx: Math.PI / 2 }); pipe(cyl(19, 21, 5, 28), 0x33383f, 0, 0, 3, { rx: Math.PI / 2 }); pipe(ball(4, 10), BRASS, 0, 0, 7);
}

function trunk({ wood, rough, gloss, flat }) {
    const turn = { ry: Math.PI / 2 }, w = inside(wood, -560, 0, 170, turn), m = inside(rough, -560, 0, 170, turn), g = inside(gloss, -560, 0, 170, turn), stick = pasted(flat, -560, 0, 170, turn);
    m(cushion(266, 106, 136, 5), LEATHER, 0, 56, 0); m(profile(Array.from({ length: 21 }, (_, i) => [Math.cos(i / 20 * Math.PI) * 69, Math.sin(i / 20 * Math.PI) * 57]), 266, 1.5), 0x835235, 0, 114, 0, turn);
    for (const y of [6, 107]) for (const s of [-1, 1]) w(cushion(272, 11, 5, 2), DARK, 0, y, s * 69);
    for (const x of [-100, -34, 34, 100]) {
        for (const s of [-1, 1]) w(cushion(16, 104, 6, 2), OAK, x, 56, s * 69); for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * Math.PI; w(cushion(16, 5, 18, 2), OAK, x, 114 + Math.sin(a) * 59, Math.cos(a) * 71, { rx: a - Math.PI / 2 }); if (i % 2) g(ball(2.2, 8), BRASS, x, 114 + Math.sin(a) * 62, Math.cos(a) * 74); }
        for (const y of [18, 40, 74, 96]) g(ball(2.4, 8), BRASS, x, y, 72.6);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [11, 101]) { g(cushion(26, 22, 24, 4), BRASS, sx * 124, y, sz * 59); for (const [a, b] of [[-6, -5], [6, 5]]) g(ball(2, 8), 0xf0d08a, sx * 124 + a, y + b, sz * 72); }
    g(cushion(38, 44, 7, 3), BRASS, 0, 104, 72); g(cushion(28, 34, 9, 3), 0x8f6a2c, 0, 104, 73); g(cyl(4.5, 4.5, 4, 14), 0x1c1a18, 0, 103, 78, { rx: Math.PI / 2 }); g(cushion(3, 9, 4, 1), 0x1c1a18, 0, 97, 77); g(cushion(20, 24, 6, 3), BRASS, 0, 128, 71, { rx: -0.2 }); // the lock and its hasp
    for (const s of [-1, 1]) { g(tube([[s * 134, 82, -30], [s * 150, 66, -18], [s * 150, 66, 18], [s * 134, 82, 30]], 5, 16, 8), DARK); for (const q of [-1, 1]) g(cushion(5, 18, 12, 2), BRASS, s * 135, 82, q * 30); }
    stick('paris', 44, 44, -67, 62, 69.6, { rz: 0.15 }); stick('liner', 40, 40, 68, 44, 69.6, { rz: -0.2 }); stick('air', 34, 34, 60, 80, 69.7, { rz: 0.1 }); stick('fragile', 40, 18, -67, 28, 69.7, { rz: -0.06 }); stick('roma', 40, 40, 134.4, 40, 22, { ry: Math.PI / 2, rz: 0.3 }); stick('liner', 38, 38, -134.4, 40, -14, { ry: -Math.PI / 2, rz: -0.2 });
}
function wardrobe({ wood, gloss, flat }) {
    const turn = { ry: Math.PI / 2 }, w = inside(wood, -640, 0, -170, turn), g = inside(gloss, -640, 0, -170, turn), stick = pasted(flat, -640, 0, -170, turn), WAL = 0x7a5540, LIGHT = 0xa37a58;
    w(block(162, 290, 98), DARK, 0, 163, 0); for (const [y, h, a] of [[314, 8, 170], [322, 9, 178]]) w(cushion(a, h, 104 + (a - 162), 3), WAL, 0, y, 0); for (const [y, a] of [[8, 174], [20, 168]]) w(cushion(a, 14, 104 + a - 162, 4), WAL, 0, y, 0);
    for (const s of [-1, 1]) {
        w(cushion(76, 268, 7, 2.4), WAL, s * 39.5, 168, 51); w(lathe([[4, 0], [6, 8], [4, 16], [5, 130], [4, 250], [7, 262], [5, 272]], 12), LIGHT, s * 80, 30, 52);
        for (const [y, h] of [[86, 86], [252, 74]]) { w(cushion(58, h, 5, 2), DARK, s * 39.5, y, 53); w(cushion(48, h - 10, 6, 5), LIGHT, s * 39.5, y, 54); }
        g(cushion(9, 24, 3, 1.4), BRASS, s * 8, 170, 55); g(ball(4.4, 12), BRASS, s * 8, 174, 60); g(new THREE.TorusGeometry(6, 1.3, 6, 18), BRASS, s * 8, 165, 58);
        g(new THREE.TorusGeometry(24, 2.6, 8, 28), BRASS, s * 39.5, 172, 55, { sy: 1.35 }); stick('glass', 40, 58, s * 39.5, 172, 55.4); // blind old mirrors
    }
    w(profile([[-62, 0], [-58, 12], [-34, 14], [-22, 28], [0, 33], [22, 28], [34, 14], [58, 12], [62, 0]], 7, 2), WAL, 0, 326, 44); g(ball(7, 14), BRASS, 0, 340, 49, { sz: 0.5 }); for (const s of [-1, 1]) w(tube([[s * 10, 334, 50], [s * 24, 340, 50], [s * 34, 332, 50], [s * 26, 330, 50]], 2, 14, 6), LIGHT);
    stick('letter', 34, 23, -55, 206, 56.4, { rz: 0.1 });
}
function gramophone({ wood, gloss }) {
    const w = inside(wood, -480, 0, -370, { ry: 0.3 }), g = inside(gloss, -480, 0, -370, { ry: 0.3 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) w(lathe([[0, 0], [5, 0], [7, 14], [4, 26], [7, 60], [5, 76]], 14), DARK, a * 38, 0, b * 34);
    w(cushion(100, 7, 90, 2.6), OAK, 0, 77, 0); w(cushion(84, 9, 74, 2), DARK, 0, 69, 0); w(cushion(80, 6, 72, 2.6), 0x7a5540, 0, 84, 0); w(cushion(74, 24, 66, 3), LEATHER, 0, 97, 0); w(cushion(78, 5, 70, 2), 0x7a5540, 0, 111, 0);
    g(cushion(38, 13, 2, 1), BRASS, 0, 97, 33.4); for (let i = 0; i < 7; i++) g(cushion(2.4, 9, 3, 0.8), 0x33383f, -15 + i * 5, 97, 33.6); for (const s of [-1, 1]) g(cushion(9, 9, 9, 2), BRASS, s * 34, 88, 30);
    g(tube([[24, 114, -26], [24, 130, -26], [22, 133, -14], [15, 121, 6]], 2.6, 18, 8), BRASS); g(cyl(6, 6, 4, 16), BRASS, 14, 120, 8, { rz: 1.3 }); g(tube([[36, 98, 10], [50, 98, 10], [52, 84, 10], [62, 84, 10]], 2.4, 12), IRON); g(cyl(4, 4, 14, 12), DARK, 66, 84, 10, { rz: Math.PI / 2 });
    g(tube([[24, 132, -26], [10, 160, -34], [-6, 176, -20]], 6, 18, 12), BRASS); // the horn: a flower of ten petals, dark in its throat
    const horn = []; for (let j = 0; j <= 14; j++) horn.push([5 + 52 * (j / 14) ** 2.1, 66 * (j / 14) ** 0.9]); const geo = lathe(horn, 40), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), k = 1 + 0.1 * (Math.abs(Math.cos(a * 5)) - 0.5) * Math.min(1, r / 30); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals();
    g(geo, 0xa67a34, -6, 174, -22, { rx: 0.9, rz: 0.3 });
}
/** The standing lamp's foot, the dress form, the horse, the clock (its hands and pendulum are in atticThings.js). */
function standing({ wood, cloth: fabric, rough, gloss, flat }) {
    const [lx, , lz] = ATTIC.lamps[1].at; gloss.push(put(lathe([[0, 0], [34, 0], [36, 5], [30, 9], [18, 11], [9, 18], [5, 34], [9, 46], [11, 54], [8, 62], [4, 70], [3.6, 156], [8, 162], [9, 169], [7, 176], [3.6, 182], [3.6, 236]], 28), BRASS, lx, 0, lz)); for (let i = 0; i < 3; i++) gloss.push(put(ball(7, 12), 0x8f6a2c, lx + Math.cos(i * TAU / 3) * 30, 5, lz + Math.sin(i * TAU / 3) * 30));
    const f = inside(gloss, 210, 0, -260, { ry: 0.5 }), l = inside(fabric, 210, 0, -260, { ry: 0.5 }); for (let i = 0; i < 3; i++) { f(tube([[0, 28, 0], [Math.cos(i * 2.1) * 20, 26, Math.sin(i * 2.1) * 20], [Math.cos(i * 2.1) * 34, 12, Math.sin(i * 2.1) * 34], [Math.cos(i * 2.1) * 44, 4, Math.sin(i * 2.1) * 44]], 4.6, 14, 8), DARK); f(ball(5, 10), DARK, Math.cos(i * 2.1) * 44, 4, Math.sin(i * 2.1) * 44); } f(lathe([[5, 0], [5, 40], [8, 46], [5, 52], [5, 104], [9, 110], [9, 118], [36, 124]], 16), DARK, 0, 14, 0);
    const body = [[0, 126], [38, 126], [42, 134], [43, 146], [38, 172], [30, 188], [27, 198], [30, 212], [36, 230], [38, 246], [36, 258], [30, 268], [18, 276], [12, 281], [11, 294], [0, 296]]; l(lathe(body, 40), 0xa88470, 0, 0, 0, { sz: 0.76 });
    for (const a of [0, 0.9, Math.PI - 0.9, Math.PI, -0.9, 0.9 - Math.PI]) l(tube(body.slice(1, 14).map(([r, y]) => [Math.sin(a) * (r + 0.4), y, Math.cos(a) * (r + 0.4) * 0.76]), 0.8, 30, 4), 0x6f4c40); // its seams
    f(lathe([[13, 0], [13, 4], [6, 8], [4, 14], [8, 20], [5, 27], [0, 29]], 18), DARK, 0, 292, 0); f(tube([[-34, 256, 6], [-22, 246, 24], [-8, 232, 30], [2, 212, 29]], 1.8, 16), 0xe0bd3a); f(tube([[34, 256, 6], [20, 246, 24], [8, 226, 29], [10, 176, 32], [12, 150, 36]], 1.8, 20), 0xe0bd3a); // a tape measure round its neck
    for (let i = 0; i < 11; i++) { const a = -1 + i * 0.2; f(ball(1.7, 6), [RED, TEAL, CREAM, BRASS][i % 4], Math.sin(a) * 38.4, 240 + (i % 3) * 5, Math.cos(a) * 29.4); } l(cloth(12, 8, (u, v) => { const a = (u - 0.5) * 1.5; return [210 + Math.sin(a + 0.5) * (43 + 6 * v), 200 - v * 62 - Math.sin(u * 9) * 3, -260 + Math.cos(a + 0.5) * (34 + 8 * v)]; }, (u, v) => (v > 0.86 ? [0.75, 0.68, 0.5] : [0.09, 0.2, 0.22])).geo.translate(-210, -groundLevel, 260), null); // a sash pinned on it
    horse({ wood, rough, gloss, fabric });
    const turn = { ry: -Math.PI / 2 }, c = inside(wood, 652, 0, 90, turn), k = inside(gloss, 652, 0, 90, turn), stick = pasted(flat, 652, 0, 90, turn), WAL = 0x6a4636;
    c(cushion(84, 86, 74, 3), WAL, 0, 47, 0); for (const y of [6, 92]) c(cushion(88, 10, 78, 3), DARK, 0, y, 0); c(block(62, 172, 58), WAL, 0, 180, 0); for (const y of [262, 268]) c(cushion(74 + (y - 262) * 2, 7, 68 + (y - 262), 2), DARK, 0, y, 0); c(cushion(84, 92, 72, 3), WAL, 0, 318, 0); for (const y of [364, 371]) c(cushion(88 + (y - 364), 7, 78, 2), DARK, 0, y, 0);
    for (const s of [-1, 1]) { c(profile([[0, 0], [s * 44, 0], [s * 44, 5], [s * 34, 18], [s * 16, 21], [s * 8, 12], [s * 9, 6], [0, 4]], 66, 2), WAL, 0, 372, 0); c(lathe([[4, 0], [3, 5], [3, 76], [4, 82]], 10), OAK, s * 40, 278, 37); c(lathe([[3, 0], [4, 8], [3, 14], [3, 150], [4, 160]], 10), OAK, s * 29, 98, 30); k(ball(5, 12), BRASS, s * 38, 388, 0); } k(lathe([[4, 0], [6, 6], [3, 12], [0, 20]], 12), BRASS, 0, 378, 10);
    c(cushion(64, 58, 4, 2), 0x8f6a4c, 0, 48, 37); c(cushion(48, 42, 5, 4), 0xa37a58, 0, 48, 38); k(cushion(46, 148, 3, 1), 0x161c24, 0, 180, 29); for (const s of [-1, 1]) { k(cushion(4, 152, 5, 1.4), BRASS, s * 24, 180, 30); k(cushion(52, 4, 5, 1.4), BRASS, 0, 180 + s * 75, 30); } k(ball(2.6, 10), BRASS, 19, 180, 32);
    k(cushion(76, 78, 3, 1), 0x8f6a2c, 0, 318, 36); k(new THREE.TorusGeometry(35.5, 2.6, 10, 44), BRASS, 0, 318, 39); stick('clock', 72, 72, 0, 318, 38.4); for (const a of [-1, 1]) for (const b of [-1, 1]) k(ball(4, 8), 0xf0d08a, a * 32, 318 + b * 33, 37.6, { sz: 0.4 });
    for (const s of [-1, 1]) { k(cyl(4.6, 4.6, 30, 16), BRASS, s * 14, 204 - s * 14, 34); k(cyl(0.5, 0.5, 46 + s * 14, 5), BRASS, s * 14, 242 - s * 7, 34); }
}
/** A dappled rocking horse, much ridden. */
function horse({ wood, rough, gloss, fabric }) {
    const at = [270, 0, 260, { ry: 2.7 }], h = inside(wood, ...at), r = inside(rough, ...at), m = inside(gloss, ...at), f = inside(fabric, ...at), GREY = 0xcfc8bc, MANE = 0x4a3630, rnd = stream(19);
    for (const s of [-1, 1]) {
        h(tube([[s * 26, 27, -100], [s * 26, 10, -52], [s * 26, 6, 0], [s * 26, 10, 52], [s * 26, 27, 100]], 6, 28, 8), RED); for (const z of [-98, 98]) m(ball(7.4, 12), BRASS, s * 26, 27, z);
        for (const z of [-46, 44]) { const k = Math.sign(z); r(tube([[s * 15, 88, z * 0.72], [s * 21, 62, z * 0.95 + k * 3], [s * 23, 40, z * 1.05], [s * 25, 18, z * 1.3]], 8.6, 14, 10), GREY); r(ball(11, 14), GREY, s * 17, 80, z * 0.8, { sy: 1.4 }); m(cyl(7, 9, 11, 14), 0x2b221e, s * 25.6, 16, z * 1.31); }
    }
    for (const z of [-62, 0, 62]) h(cushion(58, 6, 13, 2), z ? RED : OAK, 0, z ? 15 : 11, z);
    r(ball(30, 26), GREY, 0, 92, 0, { sz: 1.8, sy: 0.92 }); r(ball(27, 20), GREY, 0, 97, -32); r(ball(26, 20), GREY, 0, 98, 32); r(tube([[0, 104, 34], [0, 128, 52], [0, 148, 62], [0, 160, 66]], 15.5, 16, 14), GREY); r(ball(14.5, 18), GREY, 0, 161, 72, { sz: 1.35, rx: 0.5 }); r(ball(10.5, 16), 0xb7aea2, 0, 147, 94, { sz: 1.15 }); r(tube([[0, 160, 74], [0, 153, 86], [0, 147, 94]], 11.5, 8, 12), GREY);
    for (let i = 0; i < 42; i++) { const a = rnd(-1.5, 1.5), z = rnd(-54, 46), k = Math.sqrt(1 - (z / 56) ** 2); r(ball(rnd(2.6, 5), 8), i % 2 ? 0xf0ebe0 : 0xa49b90, Math.sin(a) * 29.4 * k, 93 + Math.cos(a) * 27 * k, z, { rz: -a, sy: 0.16 }); }
    for (const s of [-1, 1]) {
        r(new THREE.ConeGeometry(4.6, 15, 10), GREY, s * 7.6, 179, 64, { rz: -s * 0.2, sz: 0.7 }); m(ball(3.4, 14), 0x15110f, s * 12.4, 164, 79); m(ball(1, 6), 0xffffff, s * 14.8, 165.4, 80.6); m(ball(1.8, 8), 0x3a2a26, s * 4.6, 148, 105);
        m(tube([[s * 10.6, 146, 95], [s * 14.6, 158, 82], [s * 14, 172, 66]], 1.7, 12, 6), RED); m(tube([[s * 11, 146, 95], [s * 20, 128, 62], [s * 17, 122, 26], [0, 128, 14]], 1.5, 16, 6), RED); m(new THREE.TorusGeometry(3, 0.9, 6, 14), BRASS, s * 11.4, 146, 95, { ry: Math.PI / 2 }); m(cushion(3, 24, 10, 1.4), LEATHER, s * 32, 90, 0); m(new THREE.TorusGeometry(6, 1.3, 6, 16), BRASS, s * 33, 73, 0, { ry: Math.PI / 2 });
    }
    m(tube([[-13, 172, 72], [0, 178, 78], [13, 172, 72]], 1.7, 10, 6), RED); for (let i = 0; i < 26; i++) { const t = i / 26, s = i % 2 ? 1 : -1; f(tube([[0, 180 - t * 68, 62 - t * 30], [s * 7, 177 - t * 68, 55 - t * 30], [s * (13 + rnd(0, 3)), 160 - t * 66, 52 - t * 30 + rnd(-4, 4)]], 3.2 - t, 7, 6), i % 3 ? MANE : 0x5d463c); }
    for (let i = 0; i < 4; i++) f(tube([[i * 2 - 3, 180, 66], [i * 3 - 4, 180, 78], [i * 3 - 4, 170, 86]], 2.4, 7, 5), MANE); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 2 + i * 0.5; f(tube([[Math.cos(a) * 2, 104, -56], [Math.cos(a) * q, 98, -76], [Math.cos(a) * q * 1.2, 72, -84 + Math.sin(a) * q], [Math.cos(a) * q, 44 + i, -80 + Math.sin(a) * q]], 2.4, 12, 5), i % 3 ? MANE : 0x5d463c); }
    f(cloth(16, 12, (u, v) => { const a = (u - 0.5) * 2.5, q = Math.abs(a) > 1.18 ? 1.5 : 0; return [Math.sin(a) * (31.4 + q), 93 + Math.cos(a) * (29 + q), (v - 0.5) * 52]; }, (u, v) => (Math.min(u, 1 - u, v, 1 - v) < 0.1 ? [0.72, 0.5, 0.16] : [0.05, 0.2, 0.2])).geo.translate(0, -groundLevel, 0), null); m(cushion(34, 9, 40, 4, 3), LEATHER, 0, 123, -2); m(cushion(30, 13, 7, 3), LEATHER, 0, 128, -20); m(cyl(3, 4, 12, 10), BRASS, 0, 130, 15);
}
/** The armchair under a dust sheet, a washing line, a carpet. */
function soft({ cloth: fabric, wood, gloss }, group) {
    const x = -120, z = 270, white = new THREE.Color(0xc9c4b8), k = new THREE.Color(), top = (a, b) => Math.max(76, b > 0.35 ? 176 : 0, Math.abs(a) > 0.62 ? 112 : 0);
    fabric.push(cloth(66, 60, (u, v) => { const a = (u - 0.5) * 2.7, b = (v - 0.5) * 2.7, ca = Math.max(-1, Math.min(1, a)), cb = Math.max(-1, Math.min(1, b)), drop = Math.max(Math.abs(a) - 1, Math.abs(b) - 1, 0), side = Math.abs(a) > Math.abs(b), h = (top(ca - 0.09, cb) + top(ca + 0.09, cb) + top(ca, cb - 0.09) + top(ca, cb + 0.09)) / 4, y = Math.max(8 + 6 * noise(u * 8, v * 8), h - drop * 318), q = side ? b : a, fold = drop * (30 * Math.sin(q * 11) + 13 * Math.sin(q * 23 + 1)) * (1 - Math.max(0, Math.min(1, (Math.min(Math.abs(a), Math.abs(b)) - 0.9) * 6))); return [x + ca * 86 + Math.sign(a) * drop * 26 + (side ? 0 : fold * 0.5), y + noise(u * 9, v * 9) * 5 + noise(u * 23, v * 23) * 2, z + cb * 76 + Math.sign(b) * drop * 24 + (side ? fold * 0.5 : 0)]; },
        (u, v) => { const a = (u - 0.5) * 2.7, b = (v - 0.5) * 2.7, drop = Math.max(Math.abs(a) - 1, Math.abs(b) - 1, 0), q = Math.abs(a) > Math.abs(b) ? b : a; return k.copy(white).multiplyScalar((0.8 + 0.24 * noise(u * 14, v * 14)) * (1 - 0.5 * drop * (1 - Math.sin(q * 11))) * (b < 0.35 && b > 0.18 && Math.abs(a) < 0.6 ? 0.72 : 1)).toArray(); }));
    for (const s of [-1, 1]) for (const q of [-1, 1]) wood.push(put(lathe([[4, 0], [6, 3], [5, 9], [8, 16]], 12), DARK, x + s * 78, 0, z + q * 66));
    // The washing line with what was forgotten on it
    const linen = (x0, y, zz, w, h, c, band, pegs = 2) => { const col = new THREE.Color(c), b = new THREE.Color(band), wave = (u, v) => Math.sin(u * 14 + v * 2.4 + x0); fabric.push(cloth(24, 16, (u, v) => [x0 + (u - 0.5) * w * (1 - 0.05 * v), y - v * h - Math.sin(u * Math.PI) * 5, zz + wave(u, v) * 6 * v], (u, v) => k.copy(v > 0.72 && v < 0.94 && Math.floor(v * 24) % 2 ? b : v > 0.965 || Math.min(u, 1 - u) < 0.03 ? white : col).multiplyScalar(0.76 + 0.24 * wave(u, v)).toArray())); for (let i = 0; i < pegs; i++) for (const s of [-1, 1]) wood.push(put(cushion(3, 13, 2, 0.8), PALE, x0 + (i / (pegs - 1) - 0.5) * w * 0.86, y - 1, zz + s * 1.8, { rx: s * 0.1 })); };
    linen(-430, 424, -150, 70, 62, CREAM, TEAL); linen(-505, 424, -150, 46, 50, RED, CREAM); for (const s of [-1, 1]) { fabric.push(put(cushion(9, 25, 4, 2), 0x7a8a9a, -362 + s * 9, 409, -150), put(cushion(9, 8, 14, 3.4), RED, -362 + s * 9, 395, -146)); wood.push(put(cushion(3, 13, 3, 0.8), PALE, -362 + s * 9, 422, -150)); }
    gloss.push(put(tube([[-560, 428, -150], [-400, 420, -150], [-240, 428, -150]], 1.3, 20), CREAM, 0, 0, 0));
    // The carpet, one corner turned up, with its fringe
    const map = carpet(), g = new THREE.PlaneGeometry(380, 250, 18, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), up = Math.max(0, (a + b * 0.8 - 232) / 58); p.setZ(i, 0.6 + 1.4 * noise(a * 0.03, b * 0.03) + 17 * up * up); p.setX(i, a - 12 * up * up); } g.computeVertexNormals();
    const rug = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })); rug.position.set(60, groundLevel + 1, 60); rug.rotation.set(-Math.PI / 2, 0.12, 0, 'YXZ'); rug.receiveShadow = true; group.add(rug);
    const edge = inside(fabric, 60, 1.4, 60, { ry: 0.12 }), r = stream(6); for (const s of [-1, 1]) for (let i = 0; i < 44; i++) if (s < 0 || i > 8) edge(block(10, 0.8, 1.7), 0xd2bb8a, s * 194, 0, -122 + i * 5.7, { ry: r(-0.35, 0.35) });
}

/** One mesh for each half of the room. */
function halves(parts, material, shadow, geometry) {
    const side = [[], []], box = new THREE.Box3(), c = new THREE.Vector3();
    for (const o of parts) { box.setFromBufferAttribute(o.geo.attributes.position).getCenter(c); side[c.x + (o.t.x ?? 0) < 0 ? 0 : 1].push(o); }
    return side.filter(s => s.length).map(s => { const m = new THREE.Mesh(groundShade(geometry(s), 60, 0.6), material); m.receiveShadow = true; m.castShadow = shadow; return m; });
}
export const buildAttic = arena => {
    const group = new THREE.Group(), L = { wood: [], cloth: [], rough: [], gloss: [], flat: [] };
    group.name = 'toybox:attic';
    shell(group, L, arena); chimney(L); trunk(L); wardrobe(L); gramophone(L); standing(L); soft(L, group); clutter(L);
    const lambert = map => new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide }), shine = kitMaterial({ flatShading: false, roughness: 0.42, metalness: 0, side: THREE.DoubleSide }); shine.userData.glint = true;
    group.add(...halves(L.wood, lambert(woodGrain()), false, s => bakeGrain(s, 110)), ...halves(L.cloth, lambert(weave()), true, s => bakeGrain(s, 30)), ...halves(L.rough, lambert(grit()), true, s => bakeGrain(s, 60)), ...halves(L.gloss, shine, true, s => bakeGrain(s, 60)), decals(L.flat)); // (the rafters are in the wood: they would shade all under them)
    return { group: dress(group), blades: null };
};
