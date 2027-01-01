/**
 * The shell of the classroom: waxed parquet, plaster over a band of green oil paint, two tall windows with the schoolyard and the town behind them,
 * the blackboard, the door, lamps, radiator and curtains.
 *
 *   buildShell(group, L)   adds the surfaces to `group` and the rest to the lists of lookKit.js → { dazzle }: the materials that are the windows' light
 *   SUN                    towards the sun; sunAt(x, y, z, low): where its ray through a point comes down to the height `low`
 *   WINDOWS                the middles of the two windows along z; PANE: how wide and high they are, and where their foot is
 * The windows are real holes, so the trees near them pass the houses behind as one flies by. How light and dirt lie in the room is in the colours of
 * the surfaces' corners. Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { block, cloth, cyl, glows, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { shiny } from './bathroomShine.js';
import { HALL } from './classroomMap.js';
import { board, parquet, plaster, town, yard } from './classroomPaint.js';
import { piece, raw } from './lookKit.js';

const F = groundLevel, { x: X, z: Z, h: H } = HALL, TAU = Math.PI * 2, DADO = 215, OAK = 0xb98a58, DARKWOOD = 0x7a5638, WHITE = 0xd6d2c4, STEEL = 0xb4bcc4, BRASS = 0xc9a052, CLAY = 0xc0704a, MINT = 0x5f8f7c;
export const SUN = [0.72, 0.5, 0.1], WINDOWS = [-220, 220], PANE = Object.freeze({ w: 300, h: 340, y: 170, deep: 44 });
export const sunAt = (x, y, z, low) => { const k = (y - low) / SUN[1]; return [x - SUN[0] * k, low, z - SUN[2] * k]; };
const ease = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, lay = { rx: Math.PI / 2 };

/** Light at a point of a surface whose normal lies along `axis`: a factor on its colour. Corners are darker, what is near the windows is not. */
function light(x, y, z, axis) {
    let k = 1.05; [[X - Math.abs(x)], [y, H - y], [Z - Math.abs(z)]].forEach((list, a) => { if (a !== axis) for (const d of list) k *= 1 - 0.24 * Math.exp(-d / 34) - 0.13 * Math.exp(-d / 150); });
    const day = axis === 0 ? 0 : 0.17 * Math.exp(-(X - x) / 260) * (1 - 0.4 * Math.exp(-((z / 80) ** 2)));
    return [k + day * 0.9, k + day * 0.95, k + day];
}
/** One mesh out of flat grids: add(us, vs, at(u, v) → [x, y, z], normal, uv(u, v), color(x, y, z) → [r, g, b], skip(u, v)). */
function surfaces() {
    const pos = [], nor = [], uv = [], col = [], index = [], v3 = q => new THREE.Vector3(...q);
    return {
        add(us, vs, at, n, map, color, skip = () => false) {
            const from = pos.length / 3, axis = n.findIndex(v => v), cols = us.length, a = v3(at(us[0], vs[0])), flip = v3(at(us[1], vs[0])).sub(a).cross(v3(at(us[0], vs[1])).sub(a)).dot(v3(n)) < 0;
            for (const v of vs) for (const u of us) { const p = at(u, v), l = light(...p, axis), c = color(...p); pos.push(p[0], F + p[1], p[2]); nor.push(...n); uv.push(...map(u, v)); col.push(l[0] * c[0], l[1] * c[1], l[2] * c[2]); }
            for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < cols - 1; i++) if (!skip((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) { const p = from + j * cols + i, q = p + 1, r = p + cols; if (flip) index.push(p, r, q, q, r, r + 1); else index.push(p, q, r, q, r + 1, r); }
            return this;
        },
        mesh(material) { const g = new THREE.BufferGeometry(); for (const [k, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(data, n)); g.setIndex(index); const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m; },
    };
}
/** Lines `step` apart from lo to hi, closer at both ends where the light falls off, and through `more`. */
function lines(lo, hi, step, more = []) {
    const out = [lo, hi, ...more]; for (const d of [14, 40]) if (hi - lo > 4 * d) out.push(lo + d, hi - d);
    const n = Math.max(1, Math.round((hi - lo) / step)); for (let i = 1; i < n; i++) out.push(lo + (hi - lo) * i / n);
    return [...new Set(out)].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 3 || more.includes(v));
}

function walls(group, L) {
    const over = surfaces(), GREEN = [0.42, 0.6, 0.5], CREAM = [0.97, 0.91, 0.76], HOLES = WINDOWS.flatMap(z => [z - PANE.w / 2, z + PANE.w / 2]), top = PANE.y + PANE.h, hole = z => WINDOWS.some(w => Math.abs(z - w) < PANE.w / 2);
    const worn = (x, y, z, c) => { const k = 0.93 + 0.13 * noise((x + z) * 0.01 + 3, y * 0.012 + (x > 0 ? 7 : 0)); return c.map(v => v * k); };
    [[(u, y) => [u, y, -Z], [0, 0, 1], X, 1], [(u, y) => [-u, y, Z], [0, 0, -1], X, 1], [(u, y) => [-X, y, -u], [1, 0, 0], Z, 0.8], [(u, y) => [X, y, u], [-1, 0, 0], Z, 1.04]].forEach(([at, n, half, k], w) => { // (the sun, which no shell stops, would bleach the west wall)
        const east = w === 3, us = lines(-half, half, 60, east ? HOLES : []), map = (u, y) => [(u + w * 83) / 300, y / 300], skip = (u, y) => east && hole(u) && y > PANE.y && y < top;
        over.add(us, lines(0, DADO - 6, 60, east ? [PANE.y] : []), at, n, map, (x, y, z) => worn(x, y, z, GREEN).map(v => v * k * (0.74 + 0.26 * ease(y, 6, 70))), skip);
        over.add(us, [DADO - 6, DADO], at, n, map, () => [0.27 * k, 0.4 * k, 0.33 * k], skip);
        over.add(us, lines(DADO, H, 60, east ? [top] : []), at, n, map, (x, y, z) => worn(x, y, z, CREAM).map(v => v * k), skip);
    });
    group.add(over.mesh(new THREE.MeshStandardMaterial({ map: plaster(), roughness: 0.75, metalness: 0, vertexColors: true })));
    // Skirting, a cornice, the rail the chairs knock against
    for (const s of [-1, 1]) { for (const [h, d, y, c] of [[26, 8, 13, DARKWOOD], [5, 12, 27, OAK]]) L.wood.push(put(cushion(2 * X, h, d, 2), c, 0, y, s * (Z - d / 2)), put(cushion(d, h, 2 * Z, 2), c, s * (X - d / 2), y, 0)); for (const [h, d, y] of [[16, 9, H - 8], [8, 20, H - 4]]) L.matt.push(put(block(2 * X, h, d), 0xf2eee2, 0, y, s * (Z - d / 2)), put(block(d, h, 2 * Z), 0xf2eee2, s * (X - d / 2), y, 0)); }
}
function floor(group, L) {
    const paint = (x, y, z) => { const path = Math.exp(-(((x) / 90) ** 2)) * 0.09 + Math.exp(-(((z + 260) / 60) ** 2)) * 0.07, k = 0.86 + 0.18 * noise(x * 0.008 + 2, z * 0.009) + path; return [k * 0.74, k * 0.67, k * 0.58]; }; // paler where thirty children walk
    group.add(surfaces().add(lines(-X, X, 60), lines(-Z, Z, 60), (x, z) => [x, 0, z], [0, 1, 0], (x, z) => [x / 300, -z / 300], paint).mesh(shiny(new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.42, metalness: 0, vertexColors: true }), 0.4)));
    const f = piece(L, 0, 0.7, 0, { rx: -Math.PI / 2 }).stick, down = (n, w, h, x, z, a) => f(n, w, h, x, -z, 0, { rz: a }), r = stream(61); // (a picture's top is at -z)
    down('dust', 260, 130, -40, -486, 0); down('dust', 90, 70, 150, -300, 0.6); down('spill', 58, 48, -190, 118, 0.7); for (const [x, z, a] of [[-330, 262, 0.2], [330, 268, 2.9], [60, 240, 1.3], [-60, -240, 0.1], [240, -200, 0.5], [-460, 160, 1.6], [460, 330, 0.9], [10, 380, 2]]) down('scuff', r(90, 150), r(46, 74), x, z, a);
    down('lined', 62, 46, 470, 176, 0.7); down('math', 62, 46, -110, 230, -0.5); down('plane', 60, 45, -430, 250, 0.4); for (const [n, x, z, a] of [['leaf0', 520, 90, 1], ['leaf1', 470, -30, 2.4], ['leaf2', 540, 300, 0.3], ['leaf1', 200, 330, 4]]) down(n, 34, 34, x, z, a);
}
function ceiling(group, L) {
    const damp = (x, z) => 1 - 0.13 * Math.exp(-(((x - 380) / 90) ** 2) - ((z - 380) / 70) ** 2) - 0.07 * Math.max(0, 1 - Math.abs(Math.hypot((x - 380) / 1.3, z - 380) - 96) / 12);
    const s = surfaces().add(lines(-X, X, 60), lines(-Z, Z, 60), (x, z) => [x, H, z], [0, -1, 0], (x, z) => [x / 340, z / 340], (x, y, z) => { const k = (1.38 + 0.1 * noise(x * 0.012 + 4, z * 0.012 + 9)) * damp(x, z); return [k * 0.98, k * 0.95 * damp(x, z) ** 0.4, k * 0.89 * damp(x, z)]; }); group.add(s.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
    for (const x of [-300, 300]) {
        const t = piece(L, x, 0, 40); t.p(cushion(52, 13, 424, 5), WHITE, 0, 559, 0); t.p(cushion(30, 10, 400, 3), 0xdedfd8, 0, 551, 0); for (const u of [-13, 13]) { t.l(cyl(5, 5, 388, 12), 0xfffdf0, u, 545.4, 0, lay); for (const v of [-200, 200]) t.p(cushion(13, 15, 12, 3), 0xe4e2d6, u, 547, v); } for (let i = 0; i < 9; i++) t.p(block(48, 9, 1.4), 0xf6f5ee, 0, 546, -176 + i * 44);
        for (const z of [-150, 150]) { t.s(cyl(1.6, 1.6, 34, 6), STEEL, 0, 582, z); t.p(lathe([[0, 0], [5, 1], [12, 7], [13, 10], [0, 10]], 18), WHITE, 0, 590, z); } t.p(tube([[0, 566, -60], [7, 584, -58], [3, 599, -60]], 1.7, 8, 6), WHITE);
    }
    group.add(glows([-300, 300].map(x => ({ at: [x, H - 3, 40], w: 300, h: 640, color: 0xfff6dc, k: 0.13, rx: Math.PI / 2 }))));
}

/** One window: a deep opening, its frame and sashes, panes with a few stuck-on leaves and snowflakes, and curtains on a rail. */
function windowAt(L, z0, i) {
    const { w, h, y: foot, deep } = PANE, y = foot + h / 2, t = piece(L, X, y, z0, { ry: -Math.PI / 2 }), far = -deep + 8; // (its x runs along +z, its z into the room)
    for (const s of [-1, 1]) { t.p(block(8, h + 16, deep), 0xd4cebc, s * (w / 2 + 4), 0, -deep / 2 - 0.7); t.p(block(w, 8, deep), 0xd4cebc, 0, s * (h / 2 + 4), -deep / 2 - 0.7); t.p(cushion(20, h + 44, 12, 4), WHITE, s * (w / 2 + 11), 0, 3); } t.p(cushion(w + 64, 22, 14, 4), WHITE, 0, h / 2 + 12, 4);
    for (const s of [-1, 0, 1]) { t.p(cushion(s ? 17 : 13, h, 16, 3), WHITE, s * (w / 2 - 7), 0, far); if (s) for (const v of [-1, 1]) t.p(cushion(11, v > 0 ? 100 : 222, 11, 3), 0xcbc7b8, s * 11, v > 0 ? 113 : -53, far + 7); } for (const v of [-1, 1]) t.p(cushion(w, 17, 16, 3), WHITE, 0, v * (h / 2 - 8), far); t.p(cushion(w, 15, 17, 3), WHITE, 0, 60, far + 1);
    for (const s of [-1, 1]) for (const [v, k] of [[-154, 0], [46, 0], [74, 1], [156, 1]]) t.p(cushion(w / 2 - 22, 9, 10, 3), 0xcbc7b8, s * (w / 4 + 1), v, far + 6 + k * 0.4); // the sashes in the frame
    t.s(cushion(10, 30, 5, 2), STEEL, 8, -44, far + 15); t.s(cushion(8, 42, 8, 3), STEEL, 8, -62, far + 21); for (const s of [-1, 1]) for (const v of [-130, 10, 110]) t.s(cyl(3, 3, 14, 10), STEEL, s * (w / 2 - 15), v, far + 11);
    for (const s of [-1, 1]) t.g(new THREE.PlaneGeometry(w / 2 - 8, h - 20), 0xdcecf0, s * w / 4, 0, far - 2); const on = (n, q, u, v, a) => t.stick(n, q, q, u, v, far - 0.6, { rz: a });
    if (i) { on('snow', 52, -96, 112, 0.2); on('snow', 38, -46, 130, 0.5); on('snow', 46, 66, 108, 0); on('snow', 34, 116, 132, 0.4); on('snow', 30, 100, -110, 0.7); } else { on('leaf0', 56, -100, 104, 0.4); on('leaf1', 46, -44, 130, -0.5); on('leaf2', 54, 92, 116, 0.2); on('leaf1', 40, 40, 96, 2.4); on('leaf0', 40, -112, -104, -0.7); }
    // The curtain rail, its rings, and a curtain drawn to either side in deep folds
    const r = inside(L.metal, X - 20, 548, z0); r(cyl(3.4, 3.4, w + 128, 12), BRASS, 0, 0, 0, lay); for (const s of [-1, 1]) { r(ball(7, 14), BRASS, 0, 0, s * (w / 2 + 64)); r(cushion(20, 7, 7, 2), BRASS, 10, 0, s * (w / 2 + 34)); }
    const warm = raw(0xe2a94e), pale = raw(0xf6e2b0), rust = raw(0xc06a42), c = new THREE.Color();
    for (const s of [-1, 1]) {
        const mid = z0 + s * (w / 2 + 27), half = 27, tie = 0.6;
        L.cloth.push(cloth(52, 30, (u, v) => { const pinch = 1 - 0.5 * Math.exp(-(((v - tie) / 0.13) ** 2)), a = u * TAU * 6.5, q = 5.6 * (0.55 + 0.6 * v) * pinch; return [X - 21 - q * Math.sin(a) - 3 * Math.sin(u * 9 + v * 4), 546 - v * 386, mid + s * (1 - pinch) * 14 + (u - 0.5) * 2 * half * pinch + 1.6 * Math.cos(a * 2)]; }, (u, v) => { const fold = 0.8 + 0.24 * Math.sin(u * TAU * 6.5), band = v > 0.9 || (v > 0.83 && v < 0.86), dot = Math.sin(u * 60) * Math.sin(v * 46) > 0.62; return c.copy(band ? rust : warm).lerp(pale, !band && dot ? 0.65 : 0).multiplyScalar(fold).toArray(); }));
        L.cloth.push({ geo: new THREE.TorusGeometry(15, 3.6, 8, 24), color: raw(0xc06a42), t: { x: X - 21, y: F + 546 - tie * 386, z: mid + s * 7, rx: Math.PI / 2, sx: 0.75 } }); for (let k = 0; k < 7; k++) L.metal.push(put(new THREE.TorusGeometry(5.2, 1.1, 6, 16), BRASS, X - 20, 547, mid + (k - 3) * 8));
    }
}
function radiator(L) {
    const t = piece(L, X - 24, 0, 0); L.paint.push(put(cushion(64, 10, 672, 4), WHITE, X - 32, 136, 0), put(cushion(58, 5, 660, 2), 0xbdb9ac, X - 30, 128.6, 0));
    for (let i = 0; i < 26; i++) { const z = -305 + i * 24.4; for (const x of [-12, 0, 12]) t.p(cushion(9, 104, 18, 4), 0xcbc7b8, x, 66, z); for (const y of [16, 114]) t.p(cushion(36, 13, 20, 6), 0xcbc7b8, 0, y, z); } for (const y of [17, 113]) t.p(cyl(5, 5, 640, 10), 0xbfbbad, 0, y, 0, lay);
    t.p(tube([[0, 17, 316], [0, 17, 336], [8, 14, 340], [12, -2, 340]], 5, 12, 10), 0xbfbbad); t.p(cyl(9, 9, 18, 16), WHITE, 0, 17, 330, lay); t.p(cyl(11, 11, 12, 10), 0xc8463a, 0, 32, 330); for (const z of [-250, 0, 250]) t.s(cushion(24, 5, 6, 2), STEEL, 6, 122, z);
    // Three pots: a spider plant, a cactus in flower, a geranium; saucers, a can
    const r = stream(62), pot = z => { L.matt.push(put(lathe([[0, 0], [17, 0], [24, 38], [28, 38], [29, 47], [25, 47], [23, 42], [0, 42]], 26), CLAY, 576, 144, z), put(lathe([[0, 0], [24, 0], [29, 5], [27, 5], [23, 2], [0, 2]], 26), 0xb0623e, 576, 141, z), put(cyl(22, 22, 1, 20), 0x4a3626, 576, 186, z)); };
    [-210, 20, 230].forEach(pot);
    for (let k = 0; k < 30; k++) { const a = k * 2.4, l = 30 + (k % 5) * 10, q = Math.cos(a) * 0.5, up = 186 + l * (0.7 + 0.3 * (k % 3)); L.matt.push(put(tube([[576, 184, -210], [576 + q * l * 0.5, up, -210 + Math.sin(a) * l * 0.45], [576 + q * l, up - 6, -210 + Math.sin(a) * l * 0.95], [576 + q * l * 1.2, up - 30, -210 + Math.sin(a) * l * 1.25]], 1.9, 9, 4), k % 3 ? 0x7fae58 : 0xb8cf8a, 0, 0, 0)); }
    for (const [dx, dz, rad, h] of [[0, 0, 15, 74], [6, 17, 9, 40], [-4, -18, 8, 32]]) { const n = 10; L.matt.push(cloth(40, 16, (u, v) => { const a = -u * TAU, e = v > 0.8 ? Math.sqrt(Math.max(0, 1 - ((v - 0.8) / 0.2) ** 2)) : 1, q = rad * e * (0.86 + 0.14 * Math.cos(a * n)); return [576 + dx + Math.cos(a) * q, 184 + v * h, 20 + dz + Math.sin(a) * q]; }, u => raw(0x5d9562).multiplyScalar(0.84 + 0.24 * Math.cos(u * TAU * n)).toArray())); for (let j = 0; j < h / 9; j++) for (let k = 0; k < n; k++) { const a = k / n * TAU, q = rad * (j * 9 > h * 0.78 ? 0.7 : 1); L.matt.push(put(new THREE.ConeGeometry(0.5, 5, 3), 0xf4eccc, 576 + dx + Math.cos(a) * (q + 1.6), 188 + j * 9, 20 + dz + Math.sin(a) * (q + 1.6), { rz: -Math.PI / 2, ry: -a, order: 'YXZ' })); } } for (let k = 0; k < 9; k++) L.matt.push(put(ball(6, 8), k % 2 ? 0xe8709a : 0xf2a0bc, 576 + Math.cos(k * 0.7) * 5, 262, 20 + Math.sin(k * 0.7) * 5, { sx: 0.5, sz: 0.5, sy: 1.1, rz: -Math.cos(k * 0.7) * 0.8, rx: Math.sin(k * 0.7) * 0.8 }));
    for (let i = 0; i < 46; i++) { const a = r(0, TAU), q = r(3, 34), y = 194 + r(0, 44) - q * 0.4; L.matt.push(put(ball(r(6, 11), 8), [0x6c9f4c, 0x82b058, 0x5a8a42][i % 3], 576 + Math.cos(a) * q * 0.75, y, 230 + Math.sin(a) * q, { sy: 0.24, rx: r(-0.6, 0.6), rz: r(-0.6, 0.6) })); } for (let i = 0; i < 5; i++) { const a = i * 1.3, bx = 576 + Math.cos(a) * 13, bz = 230 + Math.sin(a) * 19, by = 248 + (i % 3) * 9; L.matt.push(put(cyl(1, 1.3, 40, 5), 0x7a9a52, bx, by - 20, bz)); for (let k = 0; k < 9; k++) L.matt.push(put(ball(4.4, 7), k % 2 ? 0xd8443c : 0xe8685a, bx + Math.cos(k * 2.4) * 6, by + (k % 3) * 2.6, bz + Math.sin(k * 2.4) * 6)); }
    const w = piece(L, 578, 141, 112, { ry: 0.5 }); w.p(lathe([[0, 0], [19, 0], [20, 3], [17, 34], [15, 36], [14, 32]], 26), 0x4f8f9a, 0, 0, 0); w.p(tube([[15, 10, 0], [30, 22, 0], [42, 40, 0]], 3.4, 10, 9), 0x4f8f9a); w.p(lathe([[0, 0], [3, 0], [8, 6], [0, 7]], 16), 0x4f8f9a, 42, 40, 0, { rz: -0.8 }); w.p(tube([[-15, 30, 0], [-32, 28, 0], [-30, 12, 0], [-17, 6, 0]], 2.6, 14, 8), 0x3f7a86);
}

/** What is outside: the town on a wide arc, the yard two floors of toys below; the trees are in classroomThings.js. */
function outside(group, dazzle) {
    const sky = new THREE.MeshBasicMaterial({ map: town(), side: THREE.BackSide, fog: false }), far = new THREE.Mesh(new THREE.CylinderGeometry(1700, 1700, 1300, 48, 1, true, -0.12, Math.PI + 0.24), sky); far.position.set(X - 80, F + 262, 0); dazzle.push(sky); // (theta 0 is +z; seen from inside the picture runs the other way: north is on its left)
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(1640, 1640).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: yard(), fog: false })); lawn.position.set(X + 860, F - 300, 0); const zenith = new THREE.Mesh(new THREE.CircleGeometry(1710, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: raw(0x7fb6dc), fog: false })); zenith.position.set(X - 80, F + 911, 0); group.add(far, lawn, zenith);
}
/** The sun on the floor and in the air: a patch for each pane, and thin sheets of light under each window. */
function sunshine(group) {
    const pos = [], col = [], tri = (list, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { const [q, e] = list[i]; pos.push(q[0], F + q[1], q[2]); col.push(e * k, e * k * 0.86, e * k * 0.58); } };
    for (const z0 of WINDOWS) {
        for (const s of [0, 1]) for (const [a, b] of [[PANE.y + 22, 386], [408, PANE.y + PANE.h - 20]]) { const za = z0 + (s ? 10 : 10 - PANE.w / 2), zb = za + PANE.w / 2 - 22, on = (y, z) => { const q = sunAt(X + 36, y, z, 0); q[1] = 1.2; return q; }; for (const [g, k] of [[7, 0.08], [0, 0.2]]) tri([[on(a - g, za - g), 1], [on(a - g, zb + g), 1], [on(b + g, zb + g), 1], [on(b + g, za - g), 1]], k); }
        for (let i = 0; i < 7; i++) { const z = z0 - PANE.w / 2 + 16 + i * (PANE.w - 32) / 6, k = [0.6, 1, 0.5, 0.9, 0.4, 1, 0.7][i] * 0.05, top = [X, PANE.y + PANE.h - 12, z], low = [X, PANE.y + 12, z], mid = [X, 390, z], go = q => sunAt(...q, q[1] - 250); tri([[top, 0], [mid, 1], [go(mid), 0], [go(top), 0]], k); tri([[mid, 1], [low, 0], [go(low), 0], [go(mid), 0]], k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 2; group.add(m);
    group.add(glows([...WINDOWS.map(z => ({ at: [X - 26, 340, z], w: 460, h: 480, color: 0xe6f0f4, k: 0.07, ry: -Math.PI / 2 })), ...WINDOWS.map(z => ({ at: [250, 1.8, z - 60], w: 520, h: 420, color: 0xffe2a8, k: 0.05, rx: -Math.PI / 2 }))]));
}

/** The blackboard in its frame with a lamp over it, the alphabet, chalk, a sponge; what hangs beside it. */
function front(group, L) {
    const slate = new THREE.Mesh(new THREE.PlaneGeometry(640, 240), new THREE.MeshStandardMaterial({ map: board(), roughness: 0.8, metalness: 0 })); slate.position.set(-20, F + 345, -Z + 6); slate.receiveShadow = true; group.add(slate);
    const t = piece(L, -20, 345, -Z + 6); for (const s of [-1, 1]) { t.w(cushion(16, 268, 14, 4), OAK, s * 327, 0, 0); for (const v of [-1, 1]) t.s(cushion(22, 22, 3, 1.6), BRASS, s * 325, v * 125, 8); } t.w(cushion(670, 16, 14, 4), OAK, 0, 127, 0); t.w(cushion(672, 9, 38, 3), OAK, 0, -128, 14); t.w(cushion(672, 9, 5, 2), 0xa4764a, 0, -121, 32);
    const K = [0xfbfaf4, 0xf4dc86, 0xf2b4c0, 0xaed6ec, 0xfbfaf4, 0xbfdca4]; for (let i = 0; i < 11; i++) t.m(cyl(2.7, 2.7, 11 + (i * 7) % 14, 9), K[i % 6], -250 + i * 27 + (i % 3) * 6, -120.6, 14 + (i % 2) * 7, { rz: Math.PI / 2, ry: 0.4 * Math.sin(i * 3), order: 'YXZ' });
    t.m(cushion(50, 18, 26, 6), 0xf0cf6a, 160, -114, 16); for (let i = 0; i < 14; i++) t.m(ball(2.4, 6), 0xc9a040, 140 + (i * 11) % 42, -105.4, 8 + (i * 7) % 18, { sy: 0.3 }); t.w(cushion(60, 9, 20, 3), 0xc89a64, 236, -119, 16); t.m(cushion(58, 9, 18, 2), 0x57504a, 236, -112, 16); t.stick('dust', 120, 60, 210, -96, 1.2);
    t.stick('abc0', 304, 31, -182, 148, -4.6); t.stick('abc1', 304, 31, 192, 148, -4.6); // the bell hangs between them
    // Left of the board: the planets, the times table. Right: the clock's rim, the timetable
    const w = piece(L, 0, 0, -Z + 1.6); w.stick('planets', 204, 136, -478, 470); for (const v of [-1, 1]) w.w(cyl(4.4, 4.4, 220, 10), DARKWOOD, -478, 470 + v * 69, 4, { rz: Math.PI / 2 }); w.p(tube([[-540, 541, 4], [-478, 566, 3], [-416, 541, 4]], 0.9, 10, 4), 0x5a4a3a); w.stick('times', 100, 120, -416, 316, 0, { rz: 0.02 }); for (const s of [-1, 1]) w.p(ball(3, 10), 0xd8443c, -416 + s * 43, 370, 1);
    w.stick('clock', 84, 84, 330, 500, 6); w.p(new THREE.TorusGeometry(43, 5, 12, 48), 0x33383e, 330, 500, 5.6); w.p(cyl(43, 43, 5, 40), 0xe8e6dc, 330, 500, 3, lay); w.stick('plan', 96, 112, 386, 336, 0, { rz: -0.02 }); for (const s of [-1, 1]) w.p(ball(3, 10), s > 0 ? 0x3f6fae : 0xe0a83a, 386 + s * 41, 387, 1);
    w.p(cushion(24, 32, 6, 3), WHITE, 334, 236, 2); w.p(cushion(13, 17, 5, 2), 0xe4e1d4, 334, 236, 5, { rx: 0.14 }); w.stick('bones', 86, 40, 520, 468, 0, { rz: 0.05 });
}
/** The door on the west wall, with three panes that let in the corridor's light; the extinguisher beside it. */
function door(L) {
    const t = piece(L, -X, 0, 120, { ry: Math.PI / 2 }), W = 196, D = 410; // (its x runs along -z)
    for (const s of [-1, 1]) t.p(cushion(20, D + 16, 13, 4), 0xd2cbb8, s * (W / 2 + 9), (D + 16) / 2, 5); t.p(cushion(W + 40, 22, 14, 4), 0xd2cbb8, 0, D + 10, 5); t.p(cushion(W, D, 8, 3), MINT, 0, D / 2, 3); t.s(cushion(W + 4, 4, 18, 1.6), BRASS, 0, 2, 8);
    for (const s of [-1, 1]) for (const [y, h] of [[84, 104]]) { t.p(cushion(74, h, 5, 3), 0x6f9f8b, s * 45, y, 7); t.p(cushion(56, h - 20, 4, 3), 0x5a8876, s * 45, y, 9); } t.p(cushion(168, 18, 5, 3), 0x6f9f8b, 0, 160, 7);
    for (const x of [-56, 0, 56]) { t.l(block(44, 178, 2), 0xf3e6bc, x, 286, 7); t.p(cushion(8, 192, 8, 2), 0x6f9f8b, x - 27, 286, 9); t.p(cushion(8, 192, 8, 2), 0x6f9f8b, x + 27, 286, 9); for (const y of [256, 318]) t.p(cushion(48, 4, 6, 1.4), 0x6f9f8b, x, y, 9); } for (const y of [192, 381]) t.p(cushion(172, 10, 8, 3), 0x6f9f8b, 0, y, 9);
    t.s(cushion(17, 62, 4, 2), BRASS, 82, 172, 9); t.s(cyl(4, 4, 15, 12), BRASS, 82, 184, 16, lay); t.s(tube([[82, 184, 22], [66, 184, 24], [48, 182, 22]], 4, 10, 9), BRASS); t.m(ball(2.6, 8), 0x1c1a18, 82, 156, 11, { sz: 0.3 }); for (const y of [60, 210, 360]) t.s(cyl(4, 4, 24, 12), STEEL, -W / 2 + 2, y, 11); t.stick('door', 58, 38, 0, 397 - 238 + 1, 10); t.m(cushion(150, 5, 1.4, 0.4), 0x4a4038, 0, 28, 8);
    const e = piece(L, -X + 17, 0, 272, { ry: Math.PI / 2 }); e.p(lathe([[0, 96], [15, 96], [16, 100], [16, 164], [12, 176], [5, 181], [5, 188], [0, 188]], 26), 0xcc3a2e, 0, 0, 0); e.s(cushion(10, 7, 26, 2), 0x3a3d42, 0, 192, 6); e.m(tube([[4, 187, 8], [17, 176, 10], [18, 130, 8], [15, 112, 9]], 2.6, 14, 8), 0x2a2c30); e.s(new THREE.TorusGeometry(16.4, 1.6, 6, 26), STEEL, 0, 140, 0, lay); e.stick('extinguisher', 34, 34, 0, 240, -16);
}

export function buildShell(group, L) {
    const dazzle = []; L.cloth = []; walls(group, L); floor(group, L); ceiling(group, L); WINDOWS.forEach((z, i) => windowAt(L, z, i)); radiator(L); outside(group, dazzle); sunshine(group); front(group, L); door(L);
    return { dazzle };
}
