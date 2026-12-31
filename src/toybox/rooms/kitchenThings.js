/**
 * What stands, hangs and lies about in grandmother's kitchen, and what moves in it by itself. Nothing here is in the way: it is a solid of
 * kitchenMap.js, or flat, or hangs on a wall.
 *
 *   clutter(on, stickers)     pushes the parts on the lists of kitchenLook.js: jars, scales, preserves, herbs, garlic, potatoes, rug …
 *   movingThings(group)       the cuckoo clock's pendulum and hands, the fire, the cat asleep by the stove → tick(t)
 *   lathe(points, n)          a shape turned about y from [[radius, y] …], bottom to top
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { ball, block, cloth, cushion, cyl, glows, inside, mix, noise, put, stream, tube } from '../../world/roomKit.js';
import { COUNTER, HALL, SPOT } from './kitchenMap.js';

const F = groundLevel, TAU = Math.PI * 2, Q = Math.PI / 2, NICKEL = 0xc9cfd3, BRASS = 0xd9ae5a, COPPER = 0xc98a66; // (the metals of kitchenLook.js)
const RED = 0xc8402f, BLUE = 0x3d6ea8, WHITE = 0xeeebe0, CREAM = 0xfaf3df, OAK = 0xc39360, CLAY = 0xc4714a, DARK = 0x33363c;
export const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

/** Leaves on bent stalks about a point: n stalks, `h` tall, `r` wide. */
function herb(matt, x, y, z, { n = 16, h = 40, r = 24, leaf = 8, green = [0x6fae4c, 0x8cc460, 0x588f3e], down = false, seed = 1 }) {
    const rnd = stream(seed), pos = [], col = [], c = new THREE.Color(), s = down ? -1 : 1;
    for (let i = 0; i < n; i++) {
        const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n), top = h * rnd(0.7, 1), dx = Math.cos(a) * q, dz = Math.sin(a) * q, at = t => [dx * t ** 1.4, s * top * t, dz * t ** 1.4];
        matt.push(put(tube([at(0), at(0.5), at(1)], 0.8, 4, 4), 0x5c8a40, x, y, z));
        for (let k = 0; k < 9; k++) {
            const t = 0.3 + 0.7 * k / 8, [px, py, pz] = at(t), b = a + k * 2.2, l = leaf * rnd(0.7, 1.15), ex = Math.cos(b) * l, ez = Math.sin(b) * l, w = l * 0.36, ey = l * rnd(-0.1, 0.45); c.set(green[(i + k) % 3]).multiplyScalar(0.62 + 0.38 * t);
            for (const e of [-1, 1]) for (const v of [[px, py, pz], [px + ex * 0.5 - Math.sin(b) * w * e, py + ey * 0.8, pz + ez * 0.5 + Math.cos(b) * w * e], [px + ex, py + ey * 0.5, pz + ez]]) { pos.push(...v); col.push(c.r, c.g, c.b); }
        }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    matt.push(put(g, null, x, y, z));
}
/** A jar of preserves: `fill` is what is in it, under a cap of cloth. */
function preserve({ glass, matt, fabric, gloss }, stickers, x, y, z, r, h, fill, cap, name, yaw) {
    matt.push(put(cyl(r - 1.6, r - 1.6, h * 0.76, 18), fill, x, y + h * 0.4, z)); for (let i = 0; i < 10; i++) matt.push(put(ball(r * 0.3, 8), new THREE.Color(fill).multiplyScalar(0.75 + 0.5 * (i % 3) / 2).getHex(), x + Math.cos(i * 2.4) * (r - 4), y + h * (0.14 + 0.06 * i), z + Math.sin(i * 2.4) * (r - 4)));
    glass.push(put(lathe([[0, 0], [r, 1], [r, h * 0.82], [r * 0.8, h * 0.92], [r * 0.8, h]], 20), 0xe4f0ee, x, y, z)); gloss.push(put(cyl(r * 0.86, r * 0.86, 5, 18), NICKEL, x, y + h, z));
    fabric.push(cloth(24, 3, (u, v) => { const a = -u * TAU, q = r * (v < 0.5 ? v * 1.8 : 0.9 + (v - 0.5) * (0.5 + 0.2 * Math.sin(a * 9))); return [x + Math.cos(a) * q, y + h + 3.6 - Math.max(0, v - 0.45) * 15, z + Math.sin(a) * q]; }, (u, v) => { const q = Math.floor(u * 24) % 2, k = new THREE.Color(cap); return q && v > 0.3 ? [0.93, 0.89, 0.8] : [k.r, k.g, k.b]; }));
    if (name) stickers.wrap(name, r + 0.7, h * 0.42, x, y + h * 0.42, z, yaw, 1.9);
}

function onTheCounter(on, stickers) {
    const { gloss, matt, wood, fabric } = on, { stick, wrap } = stickers, { y } = COUNTER, N = Math.PI;
    // An enamel bread bin with a wooden lid, a loaf cut open on its board
    let t = inside(gloss, -560, y, 545); t(cushion(116, 56, 76, 14), CREAM, 0, 32, 0); t(cushion(118, 5, 78, 2.4), RED, 0, 7, 0); t(cushion(118, 4, 78, 2), RED, 0, 57, 0); for (const s of [-1, 1]) t(tube([[s * 57, 38, -12], [s * 65, 42, -9], [s * 65, 42, 9], [s * 57, 38, 12]], 2.6, 12, 8), RED); wood.push(put(cushion(120, 9, 80, 4), OAK, -560, y + 63, 545), put(cushion(34, 7, 12, 3), 0xb07c4a, -560, y + 70, 545)); stick('chleb', 62, 31, -560, y + 33, 506.4, { ry: N });
    // Tins of the grocer's kind, tall to small
    [['maka', 'maka', RED, 21, 66], ['cukier', 'cukier', BLUE, 18, 57], ['sol', 'sol', RED, 15, 48]].forEach(([, name, c, r, h], i) => { const x = -300 + i * 41, z = 561; gloss.push(put(cyl(r, r, h, 26), WHITE, x, y + h / 2, z), put(cyl(r + 0.8, r + 0.8, 4, 26), c, x, y + 3, z), put(lathe([[r + 1.4, 0], [r + 1.4, 6], [r * 0.7, 11], [0, 12]], 26), c, x, y + h, z), put(ball(4, 10), c, x, y + h + 14, z)); wrap(name, r + 0.5, h * 0.44, x, y + h * 0.5, z, N, 2); });
    // The scales, in their pan flour; a rolling pin, eggs in a bowl of Bolesławiec ware
    t = inside(gloss, 300, y, 556); t(cushion(58, 9, 44, 4), RED, 0, 5, 0); t(lathe([[24, 0], [18, 18], [12, 30], [0, 31]], 22), RED, 0, 6, 0); t(cyl(19, 19, 9, 28), RED, 0, 21, -16, { rx: Q }); stick('dial', 34, 34, 300, y + 21, 535.2, { ry: N }); t(cyl(3, 3, 10, 10), NICKEL, 0, 38, 0); t(lathe([[0, 40], [22, 42], [36, 52], [34.6, 52], [21, 44], [0, 42]], 30), NICKEL); matt.push(put(ball(24, 16), 0xfdf8ea, 300, y + 45, 556, { sy: 0.38 }));
    t = inside(matt, 395, y, 520, { ry: 0.1 }); inside(wood, 395, y, 520, { ry: 0.1 })(cushion(112, 7, 68, 4), 0xc99a62, 0, 4, 0); inside(wood, 395, y, 520, { ry: 0.1 })(cushion(20, 6, 20, 5), 0xc99a62, 62, 4, 0);
    t(cushion(46, 26, 30, 12, 2), 0xb9773a, -22, 19, 6); t(cushion(3, 22, 27, 6), 0xf4dfb0, 1.6, 18.6, 6); for (let i = 0; i < 2; i++) { t(cushion(5, 24, 28, 8), 0xc08244, 14 + i * 10, 11 + i * 0.6, 4 - i * 5, { rz: -1.25 }); t(cushion(4, 21, 25, 8), 0xf4dfb0, 14.6 + i * 10, 13 + i * 0.6, 4 - i * 5, { rz: -1.25 }); } for (let i = 0; i < 3; i++) t(cushion(4, 2, 22, 1), 0xe8bd80, -32 + i * 11, 33, 6, { ry: 0.5 });
    for (let i = 0; i < 6; i++) t(cyl(6.4, 6.4, 2.4, 14), i % 2 ? 0xf08a34 : 0xf7a452, -40 + i * 7, 8.6 + (i % 2) * 1.6, -20 + (i % 3) * 3, { rz: 0.3 }); inside(gloss, 395, y, 520, { ry: 0.1 })(cushion(44, 1.6, 9, 0.7), 0xe6ecef, 24, 8.6, -19, { ry: 0.3 }); inside(wood, 395, y, 520, { ry: 0.1 })(cushion(24, 6, 8, 3), 0x6a4426, 55, 9, -29, { ry: 0.3 });
    // On hooks between hood and cupboard: a frying pan, a copper one, a grater; the socket the bosses' plug sits in
    gloss.push(put(cyl(3.4, 3.4, 172, 10), BRASS, 330, 462, 590, { rz: Q })); for (const [x, c, inner] of [[270, COPPER, 0xb9734a], [392, DARK, 0x24272b]]) { gloss.push(put(lathe([[0, 0], [22, 0], [27, 11], [25.4, 11], [20.6, 2], [0, 2]], 30), c, x, 398, 594, { rx: -Q }), put(cushion(8, 38, 4, 2), c === DARK ? DARK : BRASS, x, 440, 591), put(cyl(20, 20, 1, 26), inner, x, 398, 591, { rx: Q })); }
    gloss.push(put(cushion(44, 44, 8, 5), WHITE, SPOT.socket[0], SPOT.socket[1], 595), put(cyl(16, 16, 4, 26), 0xe4e1d6, SPOT.socket[0], SPOT.socket[1], 591, { rx: Q }), put(cyl(13, 13, 4.6, 26), 0xcfccc0, SPOT.socket[0], SPOT.socket[1], 591, { rx: Q })); for (const s of [-1, 1]) gloss.push(put(cyl(2.4, 2.4, 6, 10), 0x17181a, SPOT.socket[0] + s * 6, SPOT.socket[1], 590, { rx: Q }));
    // West of the hood, over the sink: ladles, and a picture book of recipes leaning on the wall by the kettle
    gloss.push(put(cyl(3, 3, 84, 10), BRASS, -262, 432, 592, { rz: Q })); for (const [i, c] of [[0, NICKEL], [1, COPPER], [2, NICKEL]]) { const x = -290 + i * 28; gloss.push(put(cyl(1.7, 1.7, 50, 8), c, x, 405, 590), put(i === 1 ? ball(10, 14) : cushion(13, 20, 3, 1.4), c, x, 374, 588, i === 1 ? { sy: 0.6 } : {})); }
    stick('book', 40, 52, 540, y + 27, 588, { ry: N, rx: -0.1 }); gloss.push(put(cushion(41, 53, 8, 2), 0x8f2c22, 540, y + 27, 593, { rx: 0.1 }));
    // On the cupboards: enamel bowls and a basket high up, clear of the toy that is hidden there
    fabric.push(cloth(24, 10, (u, v) => [-478 + u * 156, 5.4 + noise(u * 7, v * 4) * 1.6, 336 + v * 112], (u, v) => { const k = Math.floor(v * 22.99), q = [[0.75, 0.1, 0.06], [0.93, 0.62, 0.1], [0.12, 0.4, 0.2], [0.1, 0.2, 0.5], [0.93, 0.87, 0.74], [0.7, 0.12, 0.3]][k % 6]; return q; })); // (a striped rug before the sink)
    for (let i = 0; i < 34; i++) for (const s of [0, 1]) fabric.push(put(new THREE.BoxGeometry(11, 1.6, 1.8), 0xf0e4c8, -484 + s * 168, 3.4, 338 + i * 3.3, { ry: noise(i, s) - 0.5 }));
}

function roundTheRoom(on, stickers) {
    const { gloss, matt, wood, white } = on, { stick } = stickers, rnd = stream(81);
    // On the fridge: a crate of preserves
    let t = inside(wood, 560, 540, 160); for (const s of [-1, 1]) for (const y of [12, 32]) { t(block(5, 15, 128), 0xd3a46c, s * 52, y, 0); t(block(108, 15, 5), 0xc99a62, 0, y, s * 62); } for (const a of [-1, 1]) for (const b of [-1, 1]) t(block(8, 42, 8), OAK, a * 48, 21, b * 57); t(block(104, 4, 124), OAK, 0, 2, 0);
    for (let i = 0; i < 6; i++) { const [fill, cap, name] = [[0x8c1f2c, RED, 'wisnie'], [0x7f9a3c, 0x4f8a45, 'ogorki'], [0xd9862c, BLUE, null]][(i + (i > 2 ? 1 : 0)) % 3]; preserve(on, stickers, 536 + Math.floor(i / 3) * 44, 544, 120 + (i % 3) * 40, 15.5, 46, fill, cap, i < 3 ? name : null, -Q); }
    // The milk churn; onions and potatoes in a woven basket
    gloss.push(put(lathe([[0, 0], [48, 0], [53, 5], [53, 14], [51, 18], [52, 96], [54, 100], [50, 108], [34, 132], [33, 146], [39, 152], [39, 160], [32, 164], [0, 170]], 36), NICKEL, -560, 0, -180), put(cushion(30, 5, 8, 2), NICKEL, -560, 172, -180)); for (const y of [20, 96]) gloss.push(put(new THREE.TorusGeometry(52.6, 2.2, 8, 36), NICKEL, -560, y, -180, { rx: Q })); for (const s of [-1, 1]) gloss.push(put(tube([[-560, 126, -180 + s * 38], [-560, 142, -180 + s * 60], [-560, 108, -180 + s * 62], [-560, 98, -180 + s * 51]], 3.6, 16, 8), NICKEL, 0, 0, 0));
    for (let j = 0; j < 7; j++) for (let i = 0; i < 24; i++) { const a = (i + (j % 2) / 2) / 24 * TAU, r = mix(47, 58, j / 6); wood.push(put(block(16, 10.5, 5), (i + j) % 2 ? 0xd3a768 : 0xb98a50, 560 + Math.sin(a) * r, 7 + j * 11, -210 + Math.cos(a) * r, { ry: a })); } wood.push(put(new THREE.TorusGeometry(59, 5, 8, 32), 0xdcb478, 560, 82, -210, { rx: Q }), put(cyl(54, 45, 66, 20), 0x5f4426, 560, 34, -210));
    for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 46 * Math.sqrt((i + 0.5) / 22), y = 74 + (1 - (q / 46) ** 2) * 16; if (i % 4) matt.push(put(ball(13, 10), [0xc99f62, 0xb98c52, 0xd4ae74][i % 3], 560 + Math.cos(a) * q, y, -210 + Math.sin(a) * q, { sx: rnd(0.9, 1.25), sy: 0.8, ry: rnd(0, 3) })); else matt.push(put(lathe([[0, 0], [9, 2], [13, 10], [10, 18], [3, 24], [1, 32]], 14), 0xc47a3a, 560 + Math.cos(a) * q, y - 8, -210 + Math.sin(a) * q, { rx: rnd(-0.6, 0.6) })); }
    // Garlic and peppers plaited on a string; mushrooms drying; bunches of herbs under the beams
    matt.push(put(tube([[250, 640, -590], [252, 520, -584], [248, 366, -580]], 3.6, 14, 8), 0xd6be86)); for (let i = 0; i < 20; i++) { const a = i * 2.2, x = 250 + Math.cos(a) * 15, z = -577 + Math.sin(a) * 9, y = 368 + i * 8.6; if (i % 5 === 4) matt.push(put(tube([[0, 0, 0], [3, -11, 2], [9, -23, 3]], 3.6, 8, 8), 0xc0281c, x, y + 14, z)); else { matt.push(put(lathe([[0, 0], [8, 1], [12.4, 8], [11, 15], [4, 22], [1.6, 30]], 14), 0xf6ecdc, x, y, z, { rx: 0.4, ry: i })); for (let k = 0; k < 3; k++) matt.push(put(cushion(0.8, 13, 0.8, 0.3), 0xd9b8c4, x + Math.cos(k * 2) * 12, y + 8, z + Math.sin(k * 2) * 12)); } }
    for (const [x, n] of [[352, 13], [372, 10]]) { matt.push(put(cyl(0.7, 0.7, n * 11, 5), 0xd6be86, x, 612 - n * 5.5, -592)); for (let i = 0; i < n; i++) matt.push(put(ball(8.5, 12), [0x8a5a34, 0xa87444, 0x74482a][i % 3], x, 604 - i * 11, -590, { sy: 0.55, rz: rnd(-0.4, 0.4) }), put(cyl(2.6, 3.4, 5, 8), 0xe8d4b0, x, 599.6 - i * 11, -590)); }
    for (const [x, z, green, seed] of [[-160, -548, [0x8a9a58, 0xa2ac6c, 0x74844a], 3], [160, -556, [0x9a84b0, 0x7f9460, 0xb29cc4], 4], [480, 330, [0x8a9a58, 0xa2ac6c, 0x74844a], 5], [480, 380, [0xc0a060, 0xa88c50, 0xd2b878], 6]]) { matt.push(put(cyl(0.9, 0.9, 20, 5), 0xd6be86, x, 662, z), put(cyl(4, 4, 7, 10), 0xc8402f, x, 650, z)); herb(matt, x, 650, z, { n: 18, h: 58, r: 21, leaf: 9, green, down: true, seed }); }
    // Parsley and chives on the window sill
    for (const [z, seed, o] of [[-122, 1, { n: 22, h: 34, r: 23, leaf: 9 }], [242, 2, { n: 20, h: 40, r: 17, leaf: 8, green: [0x7fb85a, 0x5f9a48, 0x9acb70] }]]) { matt.push(put(lathe([[0, 0], [15, 0], [20, 25], [23, 26], [23, 33], [19, 33], [18, 28], [0, 28]], 24), CLAY, -612, 344, z), put(cyl(18, 18, 2, 18), 0x54382a, -612, 373, z), put(lathe([[14, 0], [23, 2], [25, 6], [23, 6], [14, 3]], 24), CLAY, -612, 344, z)); herb(matt, -612, 372, z, { ...o, seed }); }
    // The cloth every such kitchen has, on its rod; the calendar and grandparents in a frame
    stick('makatka', 330, 165, -60, 517, -HALL.z + 4); wood.push(put(cyl(4, 4, 350, 10), OAK, -60, 602, -HALL.z + 8, { rz: Q })); for (const s of [-1, 1]) { wood.push(put(ball(7, 12), OAK, -60 + s * 176, 602, -HALL.z + 8)); }
    stick('clock', 62, 62, HALL.x - 19.4, 518, -160, { ry: -Q }); stick('calendar', 62, 85, HALL.x - 1.5, 538, 342, { ry: -Q }); const X = 420, Y = 520, z = -HALL.z + 4; stick('photo', 66, 82, X, Y, z + 1); for (const s of [-1, 1]) wood.push(put(cushion(9, 100, 9, 3), 0x8a5a34, X + s * 37, Y, z), put(cushion(82, 9, 9, 3), 0x8a5a34, X, Y + s * 45, z));
    // A shelf of spices between fridge and counter
    white.push(put(cushion(26, 6, 128, 2), CREAM, 626, 452, 352)); for (const s of [-1, 1]) white.push(put(block(20, 22, 5), CREAM, 629, 440, 352 + s * 46)); for (let i = 0; i < 6; i++) { const q = 300 + i * 21; gloss.push(put(cyl(7.4, 7.4, 20, 16), [0xb4542f, 0xd9a63a, 0x6a8a3a, 0x7a3a24, 0xe4d2a4, 0x9a2a20][i], 625, 465, q), put(cyl(8, 8, 5, 16), WHITE, 625, 477, q)); }
}

export function clutter(on, stickers) { onTheCounter(on, stickers); roundTheRoom(on, stickers); }

// --- What moves by itself ---
/** The cuckoo clock on the east wall: a house of wood; its pendulum and hands are meshes of their own. */
function cuckoo(group, solid) {
    const at = [HALL.x - 10, 516, -160], parts = [], t = inside(parts, ...at, { ry: -Q }), B = 0x7a4a2a, L = 0x9a6238; t(block(84, 84, 16), L); for (const s of [-1, 1]) { t(cushion(74, 9, 24, 3), B, s * 27, 60, 2, { rz: -s * 0.72 }); for (let i = 0; i < 5; i++) t(ball(7, 8), [0x5d8f4c, 0x86b862][i % 2], s * (43 - i % 2 * 3), -34 + i * 16, 9, { sx: 1.2, sy: 0.55, sz: 0.4, rz: s * (i % 2 ? 1 : 0.3) }); }
    t(new THREE.CylinderGeometry(42, 42, 14, 3), L, 0, 53, 0, { rx: Q, ry: 0, sz: 0.66 }); t(cushion(20, 22, 4, 2), B, 0, 54, 8); t(cushion(16, 18, 4, 2), 0xc8402f, 0, 54, 9.4); t(cushion(92, 8, 22, 3), B, 0, -42, 2); for (const [i, x] of [-22, 22].entries()) { t(cyl(0.8, 0.8, 96 + i * 34, 5), BRASS, x, -92 - i * 17, 2); t(lathe([[0, 0], [5, 4], [8, 14], [5, 26], [7, 32], [3, 38], [0, 38]], 12), 0x5f3a20, x, -176 - i * 34, 2); }
    group.add(solid(parts));
    const swing = new THREE.Group(), arm = []; arm.push({ geo: cyl(1.4, 1.4, 74, 6), color: BRASS, t: { y: -37 } }, { geo: cyl(12, 12, 3, 22), color: BRASS, t: { y: -78, rz: Q } }, { geo: ball(5, 10), color: 0xc8402f, t: { x: -2, y: -78, sx: 0.5 } }); swing.add(solid(arm)); swing.position.set(at[0] - 1, F + at[1] - 42, at[2]); group.add(swing);
    const hands = [[24, 3.4], [16, 4.4]].map(([l, w], i) => { const m = solid([{ geo: block(1.2, l, w), color: 0x2a1c14, t: { y: l / 2 - 3 } }]); m.position.set(at[0] - 10.4 - i, F + at[1] + 2, at[2]); m.castShadow = false; group.add(m); return m; });
    return t => { swing.rotation.x = Math.sin(t * 3.1) * 0.24; hands[0].rotation.x = 1.9 + t * TAU / 3600; hands[1].rotation.x = 5.4 + t * TAU / 43200; };
}
/** A tabby asleep on its cushion by the warm stove. */
function cat(group, solid) {
    const at = [418, 0, -330], GINGER = 0xd99550, STRIPE = 0xb06a30, PALE = 0xf6e6cc, bed = [], t = inside(bed, ...at, { ry: 0.5 }); t(cushion(104, 14, 82, 14, 4), BLUE, 0, 8, 0); for (const s of [-1, 1]) for (const e of [-1, 1]) t(ball(5, 8), CREAM, s * 48, 9, e * 37); group.add(solid(bed, 0.95));
    const body = [], q = (g, c, x, y, z, o = {}) => body.push({ geo: g, color: c, t: { x, y, z, ...o } }); q(ball(27, 24), GINGER, 0, 0, 0, { sx: 1.25, sy: 0.72, sz: 0.95 }); for (let i = 0; i < 5; i++) q(new THREE.TorusGeometry(19.6, 2.4, 6, 20, Math.PI), STRIPE, -20 + i * 9.4, -0.8, 0, { ry: Q, sy: [0.86, 0.95, 0.985, 0.96, 0.88][i], sx: [1.02, 1.17, 1.23, 1.2, 1.08][i] }); q(ball(15, 18), GINGER, 21, -5, 18, { sx: 1.1, sz: 0.9 });
    const breath = solid(body, 0.95); const still = [], h = (g, c, x, y, z, o = {}) => still.push({ geo: g, color: c, t: { x, y, z, ...o } }); h(ball(15.5, 20), GINGER, 0, 0, 0, { sy: 0.86, sz: 0.95 }); h(ball(6.4, 12), PALE, 0, -4, 12.4, { sx: 1.3, sy: 0.8, sz: 0.6 }); h(ball(2, 8), 0xe08a84, 0, -1.4, 16.4, { sy: 0.7, sz: 0.6 });
    for (const s of [-1, 1]) { h(new THREE.ConeGeometry(6, 11, 4), GINGER, s * 9, 13, 0, { rz: -s * 0.35 }); h(new THREE.ConeGeometry(3.6, 7, 4), 0xe8a89a, s * 9, 12.4, 2, { rz: -s * 0.35 }); h(new THREE.TorusGeometry(3.4, 0.8, 5, 10, Math.PI), 0x3a2418, s * 6.4, 1.4, 13.2, { rx: 0, rz: Math.PI, ry: s * 0.4 }); h(cushion(1.4, 7, 2, 0.6), STRIPE, s * 3.4, 10.6, 9, { rx: -0.6 }); for (const k of [-1, 0, 1]) h(cyl(0.3, 0.3, 14, 4), 0xffffff, s * 13, -4 + k * 1.6, 12, { rz: Q + s * k * 0.16 }); }
    const head = solid(still, 0.95), tip = new THREE.Group(), tail = solid([{ geo: tube([[0, 0, 0], [-15, -4, 11], [-19, -6, 28], [-4, -7, 39], [14, -6, 40]], 5, 24, 10), color: GINGER, t: {} }, { geo: ball(5.6, 12), color: PALE, t: { x: 15, y: -6, z: 40 } }], 0.95), all = new THREE.Group(); tip.add(tail); tip.position.set(-24, -5, 2); head.position.set(27, 1, 17); head.rotation.set(0.35, 0.5, 0.16); all.add(breath, head, tip); all.position.set(at[0], F + 34, at[2]); all.rotation.y = -0.9; group.add(all);
    return t => { const b = Math.sin(t * 1.5); breath.scale.set(1 + 0.012 * b, 1 + 0.045 * b, 1 + 0.02 * b); head.position.y = 1 + 0.5 * b; const twitch = Math.max(0, Math.sin(t * 0.43) - 0.86) * 7; tip.rotation.y = 0.14 * Math.sin(t * 0.6) + twitch * 0.18 * Math.sin(t * 9); };
}
export function movingThings(group) {
    const solid = (parts, roughness = 0.6) => { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, metalness: 0, roughness })); m.castShadow = m.receiveShadow = true; return m; };
    const ticks = [cuckoo(group, solid), cat(group, solid)], fire = glows([{ at: [468, 92, -440], w: 150, h: 120, color: 0xff8a30, k: 0.6, ry: -Q }, { at: [390, 2, -440], w: 260, h: 260, color: 0xff8a30, k: 0.34, rx: -Q }]); group.add(fire);
    return t => { for (const f of ticks) f(t); fire.material.color.setScalar(0.72 + 0.16 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.12 * Math.sin(t * 13.7)); };
}
