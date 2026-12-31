/**
 * Grandmother's kitchen as it stands before anything is switched: counter, stove and hood, cupboards, fridge, the round table, the tiled
 * stove and the dresser. Walls, window and light are in kitchenShell.js, what stands and hangs about in kitchenThings.js, what is painted in
 * kitchenPaint.js, the reflections in kitchenShine.js, what moves in the mission in kitchenModels.js; the solids and the measures all of
 * them follow are in kitchenMap.js. Nothing here can be hit or stops a shot.
 *
 *   buildKitchen   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *   stirKitchen(s, steam)   `s` seconds for what stirs by itself; `steam` 1 thick … 0 gone
 *
 * Every part goes on the list of what it is made of (`on`), and every list is drawn in one go. Every y is measured from the floor.
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { quality } from '../../core/quality.js';
import { ball, block, contactShadows, cushion, cyl, groundShade, inside, put, tube } from '../../world/roomKit.js';
import { bakeGrain, weave, woodGrain } from './grainKit.js';
import { COUNTER, HALL, HOOD, KITCHEN, POTS, SPOT, TABLE } from './kitchenMap.js';
import { stickers, tableCheck } from './kitchenPaint.js';
import { buildShell } from './kitchenShell.js';
import { capture, shiny } from './kitchenShine.js';
import { clutter, lathe, movingThings } from './kitchenThings.js';

const F = groundLevel, TAU = Math.PI * 2, Q = Math.PI / 2, NORTH = Math.PI, EAST = -Q; // (which way a picture on that wall is turned)
const CREAM = 0xfaf3df, MINT = 0xb9dcc8, OAK = 0xc39360, PINE = 0xdcb17a, DARK = 0x33363c, WHITE = 0xeeebe0, IRON = 0x3a3d42;
export const NICKEL = 0xc9cfd3, BRASS = 0xd9ae5a, COPPER = 0xc98a66;
const metals = new Set([NICKEL, BRASS, COPPER]);

// --- Along the north wall ---
/** A cupboard door that looks to -z: a frame round narrow boards, a china knob; `picture` painted on it, or `glass`. */
function leaf({ white, glass, gloss }, stick, x, y, w, h, z, { picture = null, pane = false, knob = 1 } = {}) {
    const rim = 17, iw = w - 2 * rim, ih = h - 2 * rim; for (const s of [-1, 1]) white.push(put(cushion(rim, h, 9, 3), CREAM, x + s * (w - rim) / 2, y, z), put(cushion(iw + 4, rim, 8, 3), CREAM, x, y + s * (h - rim) / 2, z));
    if (pane) { glass.push(put(block(iw, ih, 2), 0xbcd8dc, x, y, z + 3)); white.push(put(cushion(5, ih, 5, 2), CREAM, x, y, z), put(cushion(iw, 5, 5, 2), CREAM, x, y + ih * 0.12, z)); } else { const n = Math.round(iw / 15); for (let i = 0; i < n; i++) white.push(put(block(iw / n - 1.2, ih, 5), MINT, x + (i - (n - 1) / 2) * iw / n, y, z + 2.5)); }
    if (picture) stick(picture, iw * 0.62, iw * 0.62 * 1.625, x, y, z - 0.9, { ry: NORTH });
    gloss.push(put(cyl(3, 4, 6, 10), WHITE, x + knob * (w / 2 - 9), y - (pane ? h * 0.34 : -h * 0.22), z - 6, { rx: Q }), put(ball(5.6, 12), WHITE, x + knob * (w / 2 - 9), y - (pane ? h * 0.34 : -h * 0.22), z - 11)); for (const s of [-1, 1]) gloss.push(put(cyl(2.4, 2.4, 13, 8), BRASS, x - knob * (w / 2 + 1), y + s * h * 0.34, z - 2));
}
function drawer({ white, gloss }, x, y, w, h, z) {
    white.push(put(cushion(w, h, 9, 4), CREAM, x, y, z), put(cushion(w - 26, h - 22, 4, 2), MINT, x, y, z - 3.6));
    gloss.push(put(profile(Array.from({ length: 9 }, (_, i) => [Math.cos(i * Math.PI / 8) * 17, Math.sin(i * Math.PI / 8) * 11]), 10, 1), BRASS, x, y - 3, z - 9)); // a cup handle
}
function counter(on, stick) {
    const { white, wood, gloss, check } = on, { y, front } = COUNTER, z = front + 9;
    for (const [x, w, n] of [[-430, 420, 3], [395, 350, 3]]) {
        const sink = x < 0; white.push(put(block(w, y - 40, 116), MINT, x, (y - 16) / 2 + 12, 541), put(block(w - 6, 24, 96), DARK, x, 12, 548));
        // The top: oak staves glued side by side, with a rounded nose
        for (let k = 0; k < 6; k++) wood.push(put(block(w + 3, 19, 22), [OAK, 0xcb9d6a, 0xb98856][k % 3], x, y - 9.8, 479 + k * 22.4)); wood.push(put(cushion(w + 5, 20, 12, 6), OAK, x, y - 10, 470));
        for (let i = 0; i < n; i++) {
            const X = x + (i - (n - 1) / 2) * w / n, W = w / n - 10;
            if (sink && i === 1) { check.push(folds(X, 262, W + 6, 214, front + 3)); gloss.push(put(cyl(2.6, 2.6, W + 10, 10), BRASS, X, 263, front + 3, { rz: Q })); continue; } // a gingham skirt under the sink
            leaf(on, stick, X, 114, W, 166, z, { picture: i === (sink ? 0 : 1) ? 'door' : null, knob: i === n - 1 ? -1 : 1 }); drawer(on, X, 235, W, 58, z);
        }
    }
    // Wall cupboards: a cornice, a shelf behind glass, a scalloped board underneath
    for (const [x, w, n] of [[-430, 410, 3], [400, 300, 2]]) {
        white.push(put(block(w, 168, 7), MINT, x, 565, 595), put(block(w, 7, 74), MINT, x, 484, 562), put(block(w, 7, 74), MINT, x, 646, 562), put(cushion(w + 12, 10, 84, 4), CREAM, x, 652, 558), put(cushion(w + 20, 8, 90, 3), CREAM, x, 660, 556)); for (let i = 0; i <= n; i++) white.push(put(block(8, 164, 70), MINT, x + (i / n - 0.5) * (w - 8), 565, 562));
        for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * w / n, pane = n === 3 ? i !== 1 : i === 1; leaf(on, stick, X, 565, w / n - 7, 160, 521, { pane, picture: pane ? null : 'door', knob: i === n - 1 ? -1 : 1 }); if (pane) dishes(on, stick, X, w / n - 40); }
        for (let i = 0; i < Math.round(w / 30); i++) white.push(put(cyl(14, 14, 5, 14), CREAM, x - w / 2 + 15 + i * (w - 30) / (Math.round(w / 30) - 1), 480, 526, { rx: Q }));
    }
    // The sink: a deep one of white china, a tall tap, plates to dry in a rack
    gloss.push(put(cushion(158, 7, 10, 3), WHITE, -400, y + 3, 484), put(cushion(158, 7, 10, 3), WHITE, -400, y + 3, 574), put(cushion(10, 7, 100, 3), WHITE, -474, y + 3, 529), put(cushion(10, 7, 100, 3), WHITE, -326, y + 3, 529), put(block(140, 2, 84), 0xcfd4d2, -400, y + 0.8, 529), put(cyl(9, 9, 2, 20), NICKEL, -372, y + 2, 520), put(cyl(5, 5, 2.6, 12), DARK, -372, y + 2, 520));
    gloss.push(put(cyl(10, 13, 10, 18), NICKEL, -400, y + 6, 574), put(tube([[-400, y + 8, 574], [-400, y + 72, 574], [-400, y + 94, 562], [-400, y + 86, 540], [-400, y + 70, 536]], 5.6, 26, 12), NICKEL, 0, 0, 0), put(cyl(7.4, 7.4, 6, 14), BRASS, -400, y + 69, 536));
    for (const s of [-1, 1]) { gloss.push(put(cyl(5, 7, 14, 12), NICKEL, -400 + s * 27, y + 12, 575)); for (let k = 0; k < 2; k++) gloss.push(put(cushion(24, 5, 6, 2), NICKEL, -400 + s * 27, y + 21, 575, { ry: 0.5 + k * Q })); gloss.push(put(cyl(4.4, 4.4, 4, 12), s < 0 ? 0xd9453a : 0x3b78c9, -400 + s * 27, y + 25, 575)); }
    for (let i = 0; i < 7; i++) gloss.push(put(tube([[-456 + i * 11, y + 6, 502], [-456 + i * 11, y + 30, 514], [-456 + i * 11, y + 6, 552]], 1.1, 8, 5), NICKEL, 0, 0, 0)); for (let i = 0; i < 5; i++) { gloss.push(put(lathe([[0, 0], [16, 0.6], [26, 4], [26, 5.6], [15, 2.2], [0, 1.8]], 26), i % 2 ? WHITE : 0xdfe9f2, -451 + i * 11, y + 29, 527, { rz: -Q + 0.14 })); }
    stick('plate1', 50, 50, -405.4, y + 29.4, 527, { ry: Q });
}
const folds = (x, top, w, h, z) => { const n = 34, geo = new THREE.PlaneGeometry(w, h, n, 6), p = geo.attributes.position, col = []; geo.rotateY(Math.PI); for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w, v = 0.5 - p.getY(i) / h, k = 0.85 + 0.15 * Math.sin(u * 44); p.setZ(i, Math.sin(u * 44) * 3.4 * (0.4 + v)); col.push(k, k, k); } geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return { geo, color: null, t: { x, y: F + top - h / 2, z } }; };
/** What is seen behind a glass door: plates on edge, bowls, glasses. */
function dishes({ white, gloss, glass }, stick, x, w) {
    white.push(put(block(w + 26, 5, 60), CREAM, x, 566, 566)); for (const s of [-1, 1]) { gloss.push(put(cyl(25, 25, 3, 28), WHITE, x + s * w * 0.27, 596, 586, { rx: Q - 0.12 })); stick(s < 0 ? 'plate0' : 'plate2', 50, 50, x + s * w * 0.27, 596, 583.6, { ry: NORTH, rx: -0.12 }); }
    for (let i = 0; i < 3; i++) glass.push(put(lathe([[0, 0], [8, 0], [11, 26], [9.6, 26], [7, 2], [0, 2]], 14), 0xd4e6e8, x - w * 0.36 + i * 25, 488, 560)); gloss.push(put(lathe([[0, 0], [12, 0], [24, 18], [22, 18], [11, 3], [0, 3]], 22), 0x4d76b8, x + w * 0.26, 488, 562), put(lathe([[0, 0], [12, 0], [24, 18], [22, 18], [11, 3], [0, 3]], 22), WHITE, x + w * 0.26, 495, 562));
}

function stove(on, stick) {
    const { gloss, matt, fabric, lamps } = on, { y, front } = COUNTER, z = front;
    gloss.push(put(cushion(436, y - 26, 118, 9), WHITE, 0, (y - 26) / 2 + 12, 541), put(cushion(446, 14, 136, 6), IRON, 0, y - 7, 533), put(cushion(436, 46, 10, 5), WHITE, 0, SPOT.knobY, z + 5), put(cushion(430, 20, 92, 4), DARK, 0, 12, 548)); for (const s of [-1, 1]) gloss.push(put(cushion(436, 3, 4, 1.4), NICKEL, 0, SPOT.knobY + s * 23, z + 1));
    // The oven: a door of enamel in a nickel frame, bread behind its glass
    gloss.push(put(cushion(334, 152, 12, 9), WHITE, 0, 142, z + 6), put(cushion(252, 98, 5, 8), NICKEL, 0, 132, z + 0.6), put(cushion(238, 84, 6, 6), 0x1d1512, 0, 132, z)); lamps.push(put(block(228, 74, 1), 0x7a3a14, 0, 132, z - 3.2));
    for (const q of [106, 142]) gloss.push(put(cyl(1.6, 1.6, 226, 6), NICKEL, 0, q, z - 4.4, { rz: Q }));
    for (const s of [-1, 1]) { matt.push(put(ball(24, 18), 0xd9924a, s * 48, 117, z - 3.4, { sx: 1.7, sy: 0.75, sz: 0.16 })); for (let i = -1; i <= 1; i++) matt.push(put(cushion(5, 22, 2, 1), 0xf0c58a, s * 48 + i * 17, 120, z - 7, { rz: 0.35 })); }
    gloss.push(put(cyl(5.5, 5.5, 318, 14), NICKEL, 0, 214, z - 15, { rz: Q })); for (const s of [-1, 1]) gloss.push(put(cyl(5, 7, 17, 12), NICKEL, s * 146, 214, z - 6, { rx: Q }), put(ball(7.4, 12), BRASS, s * 160, 214, z - 15));
    gloss.push(put(cushion(334, 40, 9, 6), WHITE, 0, 42, z + 6), put(cushion(70, 7, 8, 3), NICKEL, 0, 50, z)); stick('stove', 92, 23, 0, 233.5, z - 0.6, { ry: NORTH });
    // A towel over the rail: down on both sides, a red band at its end
    const nu = 22, nv = 16, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = 0.5 - p.getY(i), s = v < 0.36 ? -1 : 1, drop = s < 0 ? (0.36 - v) * 170 : (v - 0.36) * 150, wave = Math.sin(u * 15) * 3.2 * Math.min(1, drop / 24); p.setXYZ(i, 108 - u * 74, F + 221 - drop, z - 15 + (s < 0 ? 7 : -8 - wave) * Math.min(1, drop / 5)); const k = 0.86 + 0.12 * Math.sin(u * 15), band = v > 0.82 && v < 0.94 && Math.floor(v * 50) % 3; col.push(...(band ? [0.6 * k, 0.05 * k, 0.04 * k] : [0.93 * k, 0.89 * k, 0.8 * k])); } geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); fabric.push({ geo, color: null, t: {} });
    // Burners: a cap, a ring of brass, a grate of cast iron on feet
    for (const { x } of POTS) { gloss.push(put(cyl(31, 34, 3, 30), 0x23262a, x, y + 1.4, 540), put(cyl(17, 21, 6, 24), BRASS, x, y + 2, 540), put(cyl(14, 14, 3, 24), IRON, x, y + 5, 540), put(new THREE.TorusGeometry(46, 2.4, 6, 32), IRON, x, y + 3.4, 540, { rx: Q })); for (let i = 0; i < 4; i++) { const a = i * Q + Q / 2; gloss.push(put(cushion(40, 5, 5, 2), IRON, x + Math.cos(a) * 34, y + 3.6, 540 + Math.sin(a) * 34, { ry: -a })); } }
    // Hood: beaten copper between bands of brass, its grille, two lamps, a shelf along it
    const beaten = (geo, seed) => { const p = geo.attributes.position; geo.computeVertexNormals(); const n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 0.31 + seed) * Math.sin(p.getY(i) * 0.37 + seed * 2) * Math.sin(p.getZ(i) * 0.33); n.setXYZ(i, n.getX(i) + h * 0.16, n.getY(i) + Math.cos(p.getX(i) * 0.29) * 0.1 * Math.sin(p.getY(i) * 0.4), n.getZ(i)); } return geo; };
    { // three sloping faces, each a fine grid
        const parts = [], W = HOOD.w / 2 - 6, D = HOOD.d / 2 - 4;
        const face = (a, b, c, d) => { const g = new THREE.PlaneGeometry(1, 1, 24, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), q = [0, 1, 2].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v); p.setXYZ(i, ...q); } parts.push(beaten(g, 3)); };
        face([75, 68, -15], [-75, 68, -15], [-W, 0, -D], [W, 0, -D]); face([-75, 68, -15], [-75, 68, 65], [-W, 0, D], [-W, 0, -D]); face([75, 68, 65], [75, 68, -15], [W, 0, -D], [W, 0, D]);
        for (const g of parts) gloss.push(put(g, COPPER, 0, HOOD.y + 30, 535));
    }
    gloss.push(put(cushion(HOOD.w, 28, HOOD.d, 5), COPPER, 0, HOOD.y + 16, 535), put(beaten(new THREE.BoxGeometry(150, HALL.h - HOOD.y - 96, 80, 16, 8, 8), 5), COPPER, 0, (HALL.h + HOOD.y + 96) / 2, 560)); for (const [w, h, q, d] of [[HOOD.w + 8, 6, HOOD.y + 3, HOOD.d + 6], [HOOD.w + 8, 7, HOOD.y + 30, HOOD.d + 6], [160, 8, HOOD.y + 99, 88]]) gloss.push(put(cushion(w, h, d, 2.4), BRASS, 0, q, d > 100 ? 534 : 558));
    for (let i = 0; i < 17; i++) gloss.push(put(ball(2.6, 8), BRASS, -200 + i * 25, HOOD.y + 16, 469.6)); for (let i = 0; i < 26; i++) gloss.push(put(new THREE.BoxGeometry(4, 4, 112), NICKEL, -188 + i * 15, HOOD.y - 1, 535)); matt.push(put(block(396, 2, 118), 0x2a2220, 0, HOOD.y + 2, 535)); for (const s of [-1, 1]) { gloss.push(put(cyl(20, 20, 4, 24), BRASS, s * 120, HOOD.y - 3, 500)); lamps.push(put(cyl(15, 16, 4, 22), 0xfff2cc, s * 120, HOOD.y - 5, 500)); }
    // Behind the pots: a picture of twenty-four tiles
    stick('rooster', 288, 187, 0, 438, HALL.z - 7.6, { ry: NORTH });
}

// --- The rest of the furniture ---
/** The table's cloth in one piece, its checks running on over the edge and down the folds, a hem of lace at its foot. */
function table(group, on, stick) {
    const N = 160, rows = [0, 0.3, 0.62, 0.86, 1, 1.02], drops = [0.12, 0.3, 0.55, 0.8, 1], pos = [], uv = [], col = [], index = [], { x, y, z, r } = TABLE, R = r + 2;
    const ring = (rad, h, fold, v) => { for (let i = 0; i <= N; i++) { const a = i / N * TAU, wave = Math.sin(a * 19) * 0.62 + Math.sin(a * 8 + 1) * 0.38, q = rad + fold * (0.7 + wave), out = rad + v * 50, k = v ? 0.9 + 0.13 * wave * Math.min(1, v * 2) - v * 0.06 : 1; pos.push(x + Math.cos(a) * q, F + h, z + Math.sin(a) * q); uv.push(Math.cos(a) * out / 300, Math.sin(a) * out / 300); col.push(k, k, k); } };
    for (const k of rows) ring(R * Math.min(k, 1), y + 1 - (k > 1 ? 1.4 : 0), k > 1 ? 1.4 : 0, 0); for (const v of drops) ring(R + 1, y + 1 - v * 52, 3 + 11 * v, v);
    for (let j = 0; j < rows.length + drops.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1; index.push(a, b, c, b, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
    const linen = new THREE.MeshLambertMaterial({ map: tableCheck(), vertexColors: true, side: THREE.DoubleSide }), cloth = new THREE.Mesh(g, linen); cloth.castShadow = cloth.receiveShadow = true; group.add(cloth);
    stick('doily', 236, 236, x, y + 1.7, z, { rx: -Q });
    // Under it: a turned leg on four feet
    on.wood.push(put(cyl(r - 6, r - 6, 13, 48), OAK, x, y - 9, z), put(lathe([[60, 18], [40, 26], [24, 44], [30, 56], [23, 66], [31, 96], [33, 128], [24, 158], [28, 168], [23, 178], [40, 212], [82, 234]], 28), OAK, x, 0, z));
    for (let i = 0; i < 4; i++) { const at = inside(on.wood, x, 0, z, { ry: i * Q + Q / 2 }); at(tube([[22, 38, 0], [52, 34, 0], [80, 16, 0], [98, 9, 0]], 10, 14, 10), OAK); at(ball(13, 14), 0xb07c4a, 100, 11, 0, { sy: 0.8 }); }
    return linen;
}
function chairs(on, stick) {
    const { wood, white, fabric } = on;
    for (const [x, z, ry, c, pillow] of [[-330, -110, Q, CREAM, 0xc8402f], [330, -160, -Q, MINT, 0x3d6ea8], [40, -420, 0, CREAM, 0xc8402f]]) {
        const t = inside(wood, x, 0, z, { ry }), w = inside(white, x, 0, z, { ry }), f = inside(fabric, x, 0, z, { ry }), O = c === CREAM ? 0xb98856 : OAK;
        for (const a of [-1, 1]) { t(lathe([[4, 0], [6, 6], [4.4, 14], [6.4, 44], [6.4, 92], [4.8, 100], [6.4, 108], [6.4, 136]], 12), O, a * 36, 0, 36); t(lathe([[4.4, 0], [6.4, 20], [6.4, 136], [6, 290], [4, 296], [7, 302], [5, 309], [0, 311]], 12), O, a * 38, 0, -39); for (const y of [44, 84]) t(cyl(3.8, 3.8, 74, 8), O, a * 37, y, 0, { rx: Q }); }
        for (const y of [52, 90]) t(cyl(3.8, 3.8, 72, 8), O, 0, y, 36, { rz: Q }); w(cushion(88, 9, 88, 4), c, 0, 136, 0);
        for (const [y, h] of [[206, 16], [242, 16], [278, 26]]) w(cushion(74, h, 7, 3), c, 0, y, -39); f(cushion(78, 12, 78, 9, 4), pillow, 0, 143, 2); for (const a of [-1, 1]) f(tube([[a * 34, 146, -30], [a * 41, 150, -36], [a * 42, 134, -44]], 1.6, 8, 5), 0xf4ecd8);
        const put_ = (dx, dy, dz) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), dy, z - dx * Math.sin(ry) + dz * Math.cos(ry)]; stick('heart', 17, 17, ...put_(0, 279, -35.2), { ry }); stick('heart', 17, 17, ...put_(0, 279, -42.8), { ry: ry + Math.PI });
    }
}
/** Rounded as they were in the fifties; what the family pins to it. */
function fridge(on, stick) {
    const t = inside(on.gloss, 550, 0, 160, { ry: -Q }), C = 0xe6d8b4; t(cushion(184, 520, 160, 30), C, 0, 278, 0); t(cushion(180, 330, 18, 14), 0xeadebc, 0, 200, 84); t(cushion(180, 144, 18, 14), 0xeadebc, 0, 448, 84); t(cushion(184, 5, 150, 2), NICKEL, 0, 370, 12);
    for (const [y, h] of [[318, 84], [408, 52]]) { t(cushion(10, h, 9, 4), NICKEL, 72, y, 103); for (const s of [-1, 1]) t(cushion(12, 9, 14, 3), NICKEL, 72, y + s * (h / 2 - 5), 97); } for (const y of [62, 78, 94]) t(cushion(150, 4, 4, 1.6), NICKEL, 0, y, 93.4); for (const a of [-1, 1]) t(cyl(10, 13, 18, 14), IRON, a * 70, 9, 60);
    const X = 455.4, at = (name, w, h, y, z, rz = 0) => stick(name, w, h, X, y, z, { ry: EAST, rz }); at('frost', 80, 24, 484, 190); at('child', 72, 54, 268, 176, 0.05); at('list', 36, 48, 292, 116 + 6, -0.06); at('postcard', 50, 34, 214, 196, -0.08); at('photo', 40, 50, 430, 150, 0.04);
    for (const [y, z, c] of [[298, 176, 0xc8402f], [319, 122, 0xeab02a], [233, 197, 0x3d6ea8], [458, 151, 0x5d8f4c], [196, 128, 0xc8402f]]) on.gloss.push(put(ball(5, 12), c, X, y, z, { sx: 0.6 }));
}
/** The stove of green tiles, warm: a cornice, a crown, an iron door with the fire behind it. */
function tileStove(on, stick) {
    const { gloss, lamps } = on, G = [0x5fa88c, 0x4f9a80, 0x6bb296, 0x549f86], z0 = -440;
    gloss.push(put(block(146, 392, 268), 0x3f7f69, 562, 200, z0)); const tile = (x, y, z, w, h, ry, i) => { const t = inside(gloss, x, y, z, { ry }), c = G[i % 4]; t(cushion(w - 3, h - 3, 9, 3), c); if (i % 3 === 1) { t(cushion(w * 0.5, w * 0.5, 7, 2), G[(i + 1) % 4], 0, 0, 3.4, { rz: Q / 2 }); t(ball(5.5, 10), 0xe0c98a, 0, 0, 6.6, { sz: 0.5 }); } else { t(cushion(w - 18, h - 18, 7, 3), G[(i + 2) % 4], 0, 0, 2.6); } };
    for (let j = 0; j < 6; j++) { for (let i = 0; i < 4; i++) tile(486, 50 + j * 60, z0 - 100.5 + i * 67, 67, 60, -Q, i + j * 5 + 1); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) tile(526 + i * 72, 50 + j * 60, z0 + s * 134, 72, 60, s > 0 ? 0 : Math.PI, i * 3 + j * 2 + (s > 0 ? 1 : 0)); }
    gloss.push(put(cushion(170, 18, 292, 7), 0x3f7f69, 558, 10, z0), put(cushion(166, 10, 288, 5), 0x6bb296, 558, 384, z0), put(cushion(182, 16, 304, 7), 0x4f9a80, 556, 398, z0), put(cushion(174, 14, 296, 6), 0x5fa88c, 558, 414, z0));
    // Fire door with its bars, the ash door below, a rail to dry a cloth on
    gloss.push(put(cushion(10, 84, 104, 5), IRON, 478, 88, z0), put(cushion(8, 26, 70, 3), IRON, 477, 30, z0), put(cushion(6, 6, 18, 2), BRASS, 471, 30, z0), put(cushion(8, 8, 20, 3), BRASS, 470, 88, z0 + 44)); for (const s of [-1, 1]) gloss.push(put(cyl(4, 4, 18, 10), BRASS, 472, 88 + s * 28, z0 - 50)); for (let i = 0; i < 6; i++) gloss.push(put(cushion(5, 52, 5, 1.4), IRON, 471.5, 92, z0 - 29 + i * 12));
    gloss.push(put(cyl(3.6, 3.6, 220, 10), BRASS, 466, 306, z0, { rx: Q })); for (const s of [-1, 1]) gloss.push(put(cyl(3, 4, 16, 10), BRASS, 474, 306, z0 + s * 100, { rz: Q })); lamps.push(put(cushion(3, 50, 66, 1.4), 0xffa040, 473.4, 92, z0));
    on.fabric.push(...[0, 1].map(k => { const n = 18, m = 12, g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, col = [], w = k ? 46 : 62, zz = z0 + (k ? 62 : -30), len = k ? 66 : 92; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = 0.5 - p.getY(i), s = v < 0.3 ? 1 : -1, drop = s > 0 ? (0.3 - v) * len : (v - 0.3) / 0.7 * len; p.setXYZ(i, 466 + s * (4 + Math.sin(u * 13 + k) * 2.4) * Math.min(1, drop / 5), F + 311 - drop, zz + u * w); const a = Math.floor((v - 0.3) * 14) % 3 === 0, c = 0.86 + 0.13 * Math.sin(u * 13 + k); col.push(...(a ? (k ? [0.08 * c, 0.2 * c, 0.45 * c] : [0.6 * c, 0.1 * c, 0.06 * c]) : [0.93 * c, 0.88 * c, 0.78 * c])); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return { geo: g, color: null, t: {} }; }));
}
/** Pine, waxed: plates from Bolesławiec on edge, cups on hooks, carved boards. */
function dresser(on, stick) {
    const { wood, gloss } = on, z0 = -430, C = 0xcf9f68, D = 0xb98452;
    wood.push(put(block(144, 262, 290), D, -564, 145, z0), put(cushion(172, 13, 312, 5), PINE, -557, 280, z0), put(cushion(152, 20, 300, 4), D, -562, 10, z0));
    for (const s of [-1, 1]) {
        const Z = z0 + s * 74, X = -488; for (const e of [-1, 1]) wood.push(put(cushion(8, 186, 18, 3), C, X, 118, Z + e * 56), put(cushion(8, 18, 100, 3), C, X, 118 + e * 84, Z)); for (let i = 0; i < 6; i++) wood.push(put(block(5, 152, 15), i % 2 ? PINE : C, X - 2, 118, Z - 40 + i * 16));
        wood.push(put(cushion(9, 46, 130, 4), C, X, 243, Z), put(cushion(4, 28, 106, 2), PINE, X + 4, 243, Z)); for (const [y, dz] of [[243, 0], [140, -s * 56]]) gloss.push(put(ball(5.4, 12), WHITE, X + 10, y, Z + dz), put(cyl(3, 3, 8, 8), WHITE, X + 5, y, Z + dz, { rz: Q })); stick('heart', 34, 34, X + 0.9, 146, Z, { ry: Q });
        wood.push(put(profile([[-40, -131], [30, -131], [30, -70], [40, -40], [40, 126], [-40, 126]], 10, 1), C, -598, 414, z0 + s * 146));
    }
    for (let i = 0; i < 12; i++) wood.push(put(block(5, 262, 23), i % 2 ? 0xa8753f : D, -637, 414, z0 - 132 + i * 24)); for (const y of [292, 384, 468]) wood.push(put(cushion(76, 9, 290, 3), C, -600, y, z0), put(cushion(4, 5, 284, 1.6), PINE, -578, y + 7, z0)); wood.push(put(cushion(84, 10, 306, 4), C, -598, 545, z0), put(cushion(90, 8, 314, 3), PINE, -596, 551, z0));
    for (let i = 0; i < 9; i++) wood.push(put(cyl(17, 17, 6, 16), C, -561, 540, z0 - 128 + i * 32, { rz: Q }));
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const y = 338 + j * 84, z = z0 - 105 + i * 70; gloss.push(put(lathe([[0, 0], [20, 1], [33, 6], [33, 8], [20, 3], [0, 2]], 32), WHITE, -617, y, z, { rz: -Q + 0.16 })); stick(`plate${(i + j * 2) % 3}`, 63, 63, -610.6 + 1.2, y + 1, z, { ry: Q, rx: -0.16 }); }
    for (let i = 0; i < 6; i++) { const z = z0 - 105 + i * 42, c = [0xf4f1e4, 0x3f6cb4][i % 2]; gloss.push(put(lathe([[0, 0], [9, 0], [14, 9], [14.4, 25], [12.6, 25], [12, 8], [0, 3]], 20), c, -592, 473, z), put(new THREE.TorusGeometry(7, 2, 6, 14), c, -576, 486, z)); on.wrap(i % 2 ? 'stamps2' : 'stamps', 14.9, 11, -592, 489, z, Q, 3); }
}

let stir = null, time = 0;
export function stirKitchen(s, steam) { time += s; stir?.(time, Math.min(1, Math.max(0, 1 - steam * 1.6))); }
/** Vertex data a third as large: normals in 8 bits, colours in 16. */
function slim(geo) {
    const pack = (name, Kind, one, last) => { const a = geo.attributes[name], out = new Kind(a.count * 4).fill(last); for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.max(-one, Math.min(one, a.array[i * 3 + k] * one))); geo.setAttribute(name, new THREE.BufferAttribute(out, 4, true)); };
    pack('normal', Int8Array, 127, 0); pack('color', Uint16Array, 65535, 65535); return geo;
}

export const buildKitchen = arena => {
    const group = new THREE.Group(), pictures = stickers(), { stick, wrap } = pictures, on = { white: [], wood: [], gloss: [], metal: [], matt: [], fabric: [], check: [], glass: [], lamps: [], wrap };
    group.name = 'toybox:kitchen';
    const { dazzle, tick } = buildShell(group, on, pictures);
    counter(on, stick); stove(on, stick); const linen = table(group, on, stick); chairs(on, stick); fridge(on, stick); tileStove(on, stick); dresser(on, stick); clutter(on, pictures); const move = movingThings(group);
    on.gloss = on.gloss.filter(o => !metals.has(o.color) || !on.metal.push(o)); // what is of nickel, brass or copper goes with the metal
    const smooth = { flatShading: false, metalness: 0 }, both = { side: THREE.DoubleSide }, add = (geo, material, shadow = true) => { const mesh = new THREE.Mesh(slim(groundShade(geo, 60, 0.72)), material); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); return mesh; };
    add(bake(on.white), shiny(kitMaterial({ ...smooth, roughness: 0.5 }), 0.2));
    add(bakeGrain(on.wood, 130), shiny(kitMaterial({ ...smooth, map: woodGrain(), roughness: 0.55 }), 0.2));
    add(bake(on.gloss), shiny(kitMaterial({ ...smooth, roughness: 0.16, ...both }), 0.32));
    add(bake(on.metal), shiny(kitMaterial({ ...smooth, roughness: 0.2, metalness: quality().detail ? 1 : 0.3, ...both }), 1.25));
    add(bakeGrain(on.fabric, 24), new THREE.MeshLambertMaterial({ map: weave(), vertexColors: true, ...both }));
    add(bakeGrain(on.check, 170), linen);
    add(bake(on.matt), new THREE.MeshLambertMaterial({ vertexColors: true, ...both }));
    add(bake(on.glass), shiny(kitMaterial({ ...smooth, roughness: 0.06, transparent: true, opacity: 0.32, depthWrite: false, ...both }), 1.2), false).renderOrder = 1;
    const light = new THREE.MeshBasicMaterial({ vertexColors: true }); group.add(new THREE.Mesh(bake(on.lamps), light), pictures.mesh(), contactShadows(arena.solids));
    stir = (t, clear) => { tick(t, clear); move(t); }; stir(0, 0);
    capture(group, KITCHEN.sky, [...dazzle, light]);
    return { group, blades: null };
};
