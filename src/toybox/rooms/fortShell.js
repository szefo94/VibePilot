/**
 * The shell of the living room with the blanket fort: a herringbone floor, white panelling under a dusk-blue paper, a stucco ceiling with stars that
 * glow in the dark, the window with the town and the moon behind it, the door, the round rug.
 *
 *   buildShell(group, L)   adds the surfaces to `group` and its timber, paint and metal to the lists of fortLook.js → { dazzle }, the materials
 *                          that are the window's light (bathroomShine.js)
 *   piece(L, x, y, z, turn)   the placers of one piece in every material of those lists: w(ood), m(att), f(abric), p(aint), s(teel), g(lass), l(amp), stick
 *   WINDOW                 its opening in the wall over the sofa: half its width, from, to, how deep
 * How the lamps' light lies in the room is in the colours of the surfaces' corners (`light`), not in the pictures. Every y is measured from the
 * floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { block, cloth, glows, inside, noise, put, sheet, stream, tube } from '../../world/roomKit.js';
import { ball, cushion, lathe } from './atticClutter.js';
import { LIVING } from './fortMap.js';
import { parquet, rug, stuck, town, wallpaper } from './fortPaint.js';

const F = groundLevel, { x: X, z: Z, h: H } = LIVING, TAU = Math.PI * 2, DADO = 176, WHITE = 0xf2ead8, CREAM = 0xe6dcc6, BRASS = 0xd2a550, PLUM = 0x9a5a86;
export const WINDOW = Object.freeze({ x: 200, y0: 316, y1: 548, deep: 46 });
const LAMP = [-545, 440, 430], LANTERN = [0, 540, 20], TV = [-20, 205, -430];
export const ease = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, blot = (d, r) => 1 - ease(d, r * 0.3, r);

export const piece = (L, x, y, z, turn) => ({ w: inside(L.wood, x, y, z, turn), m: inside(L.matt, x, y, z, turn), f: inside(L.cloth, x, y, z, turn), p: inside(L.paint, x, y, z, turn), s: inside(L.metal, x, y, z, turn), g: inside(L.glass, x, y, z, turn), l: inside(L.lamp, x, y, z, turn), stick: stuck(L.flat, x, y, z, turn) });

/** Light at a point of a surface whose normal lies along `axis`: → [r, g, b], a factor on its colour. The corners are dark, the lamps warm. */
function light(x, y, z, axis) {
    let k = 0.9; [[X - Math.abs(x)], [y, H - y], [Z - Math.abs(z)]].forEach((list, a) => { if (a !== axis) for (const d of list) k *= 1 - 0.26 * Math.exp(-d / 36) - 0.14 * Math.exp(-d / 150); });
    const near = ([a, b, c], r) => Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / (r * r)), warm = 0.62 * near(LAMP, 250) + 0.26 * near(LANTERN, 420), cold = 0.12 * near(TV, 260) + 0.12 * near([0, 400, Z], 260);
    return [k + warm + cold * 0.5, k + warm * 0.74 + cold * 0.8, k + warm * 0.36 + cold * 1.3];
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
/** [at(u, y), normal, half its length, turn]: u runs to the right as one looks at the wall. */
const WALLS = [[(u, y) => [u, y, -Z], [0, 0, 1], X, 0], [(u, y) => [-u, y, Z], [0, 0, -1], X, Math.PI], [(u, y) => [-X, y, -u], [1, 0, 0], Z, Math.PI / 2], [(u, y) => [X, y, u], [-1, 0, 0], Z, -Math.PI / 2]];
const DOOR = [252, 448]; // along z on the east wall

function walls(group, L) {
    const over = surfaces(), low = surfaces(), { x: wx, y0, y1 } = WINDOW, vary = (x, y, z) => { const k = 0.93 + 0.14 * noise((x + z) * 0.008 + 3, y * 0.01); return [k, k, k]; };
    WALLS.forEach(([at, n, half, ry], w) => {
        const south = w === 1; over.add(lines(-half, half, 50, south ? [-wx, wx] : []), lines(DADO, H, 50, south ? [y0, y1] : []), at, n, (u, y) => [(u + w * 61) / 200, y / 200], vary, (u, y) => south && Math.abs(u) < wx && y > y0 && y < y1);
        low.add(lines(-half, half, 60), [0, 30, 90, DADO], at, n, (u, y) => [u, y], () => [1.16, 1.07, 0.9]);
        // The panelling: a plinth, a cap, raised fields between them
        const [x, , z] = at(0, 0), t = piece(L, x, 0, z, { ry }), count = Math.round(2 * half / 124), step = 2 * half / count, door = u => w === 3 && u > DOOR[0] - 30 && u < DOOR[1] + 30;
        for (const [a, b] of w === 3 ? [[-half, DOOR[0] - 6], [DOOR[1] + 6, half]] : [[-half, half]]) { const m = (a + b) / 2, l = b - a; t.p(cushion(l, 26, 11, 2), WHITE, m, 13, 4); t.p(cushion(l, 7, 15, 3), WHITE, m, 27, 5); t.p(cushion(l, 9, 17, 3), WHITE, m, DADO + 2, 6); t.p(block(l, 9, 8), CREAM, m, DADO - 8, 3); }
        for (let i = 0; i < count; i++) { const u = -half + (i + 0.5) * step; if (door(u)) continue; for (const [dy, h] of [[44, 3.4], [152, 3.4]]) t.p(block(step - 26, h, 5), WHITE, u, dy, 2); for (const s of [-1, 1]) t.p(block(3.4, 111, 5), WHITE, u + s * (step / 2 - 14), 98, 2); }
        t.w(block(2 * half, 6, 9), 0x8a6a44, 0, H - 64, 4); // the picture rail
        t.p(cushion(2 * half, 12, 22, 5), WHITE, 0, H - 6, 10); t.p(cushion(2 * half, 9, 13, 4), WHITE, 0, H - 17, 6); t.p(block(2 * half, 5, 6), WHITE, 0, H - 26, 3);
    });
    group.add(over.mesh(new THREE.MeshLambertMaterial({ map: wallpaper(), vertexColors: true })), low.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
}

function floor(group, L) {
    const lamp = (x, z) => 0.3 * Math.exp(-((x + 520) ** 2 + (z - 400) ** 2) / 60000) + 0.16 * Math.exp(-(x * x + (z - 20) ** 2) / 160000), worn = (x, y, z) => { const k = (0.86 + 0.24 * noise(x * 0.006 + 2, z * 0.007)) * (1 - 0.3 * blot(Math.hypot(x / 1.5, z - 455), 190)), w = lamp(x, z); return [k * 0.84 + w, k * 0.77 + w * 0.68, k * 0.7 + w * 0.3]; };
    const q = 220 * Math.SQRT2; group.add(surfaces().add(lines(-X, X, 46), lines(-Z, Z, 46), (x, z) => [x, 0, z], [0, 1, 0], (x, z) => [(x + z) / q, (x - z) / q], worn).mesh(L.shine(new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.42, metalness: 0, vertexColors: true }), 0.35)));
    // The rug lies a little uneven; its fringe is combed by nobody
    const g = new THREE.CircleGeometry(280, 72, 0, TAU), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.4 * noise(p.getX(i) * 0.03, p.getY(i) * 0.03)); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: rug() })); m.rotation.x = -Math.PI / 2; m.position.set(0, F + 2.2, 20); m.receiveShadow = true; group.add(m);
    L.cloth.push(put(new THREE.CylinderGeometry(280, 281, 2.2, 72, 1, true), 0x8a352e, 0, 1.1, 20)); const r = stream(6); for (let i = 0; i < 150; i++) { const a = i / 150 * TAU; L.cloth.push(put(block(3.4, 1.2, r(14, 20)), i % 2 ? 0xead9b0 : 0xf4e8c8, Math.sin(a) * 288, 0.9, 20 + Math.cos(a) * 288, { ry: a + r(-0.24, 0.24) })); }
}

function ceiling(group, L) {
    group.add(surfaces().add(lines(-X, X, 70), lines(-Z, Z, 70), (x, z) => [x, H, z], [0, -1, 0], (x, z) => [x, z], (x, y, z) => { const w = 0.34 * Math.exp(-(x * x + (z - 20) ** 2) / 90000); return [0.98 + w, 0.93 + w * 0.76, 0.84 + w * 0.4]; }).mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1c1814 })));
    // A stucco rose over the lantern, a moulded frame
    const t = piece(L, 0, H, 20, { rx: Math.PI }); t.p(lathe([[0, 9], [26, 9], [34, 5], [46, 8], [54, 3], [70, 5], [78, 0]], 44), WHITE); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; t.p(ball(9, 12), WHITE, Math.cos(a) * 60, 3, Math.sin(a) * 60, { sx: 1.5, sy: 0.5, sz: 0.8, ry: -a }); }
    for (const s of [-1, 1]) { L.paint.push(put(cushion(2 * X - 150, 5, 8, 2), WHITE, 0, H - 2, s * (Z - 80)), put(cushion(8, 5, 2 * Z - 152, 2), WHITE, s * (X - 76), H - 2, 0)); }
    const r = stream(41), night = 0xe6f4a8, glow = (geo, x, z, k, turn) => L.lamp.push(put(geo, night, x, H - 2.4, z, { rx: Math.PI / 2, rz: turn, s: k })), star = () => profile(Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? 5.4 : 12, a = i / 10 * TAU; return [Math.sin(a) * q, Math.cos(a) * q]; }), 1.2); // stars that drink the light of the lamp, and give it back at night
    glow(profile([...Array.from({ length: 16 }, (_, i) => { const a = 0.8 + i / 15 * (TAU - 1.6); return [Math.cos(a) * 28, Math.sin(a) * 28]; }), ...Array.from({ length: 12 }, (_, i) => { const a = TAU - 1.3 - i / 11 * (TAU - 2.6); return [11 + Math.cos(a) * 21, Math.sin(a) * 21]; })], 1.2), 330, -280, 1, 0.4);
    for (const [x, z, k] of [[-380, -330, 1], [-330, -352, 1], [-286, -338, 1], [-240, -318, 1], [-226, -262, 1], [-164, -246, 1], [-150, -306, 1], [360, 240, 1.1], [300, 200, 0.9], [420, 190, 1], [350, 300, 0.8], [270, 290, 1], [-420, 200, 1], [-360, 260, 0.8], [-300, 180, 1.1], [-250, 330, 0.9], [120, -400, 1], [220, -360, 0.7], [440, -120, 1], [-450, -40, 0.8], [160, 400, 0.8], [-90, 410, 1]]) glow(star(), x, z, k, r(0, 1.2));
}

function windowWall(group, L) {
    const { x: w, y0, y1, deep } = WINDOW, y = (y0 + y1) / 2, h = y1 - y0, t = piece(L, 0, y, Z, { ry: Math.PI }); // (t's +z looks into the room)
    // The town far behind; two roofs nearer by, so that it moves as one flies past
    const night = new THREE.MeshBasicMaterial({ map: town(), fog: false }), far = sheet(1900, 1188, night, 0, y + 40, Z + 560, { rx: 0, ry: Math.PI }); far.receiveShadow = false; group.add(far);
    const roof = (x, z, b, top) => { L.lamp.push(put(block(b, 500, 120), 0x1c2350, x, top - 250, z)); L.lamp.push(put(new THREE.CylinderGeometry(0.1, b * 0.62, b * 0.5, 4).rotateY(Math.PI / 4), 0x171c42, x, top + b * 0.25, z, { sz: 0.7 }), put(block(20, 70, 20), 0x171c42, x + b * 0.26, top + b * 0.3, z)); for (let i = 0; i < 8; i++) if (i % 3 !== 1) L.lamp.push(put(block(22, 30, 2), i % 2 ? 0xffcf7a : 0xffe2a4, x - b * 0.3 + i % 4 * b * 0.2, top - 40 - (i >> 2) * 62, z - 61)); };
    roof(-190, Z + 330, 150, 318); roof(190, Z + 270, 130, 290);
    for (const s of [-1, 1]) { t.p(block(10, h + 20, deep + 6), WHITE, s * (w + 1), 0, -deep / 2); t.p(cushion(24, h + 48, 12, 3), WHITE, s * (w + 10), 0, 4); } t.p(block(2 * w + 12, 10, deep + 6), WHITE, 0, h / 2 + 1, -deep / 2); t.p(cushion(2 * w + 44, 24, 12, 3), WHITE, 0, h / 2 + 12, 4); t.p(cushion(2 * w + 60, 8, 20, 3), WHITE, 0, h / 2 + 27, 7);
    t.p(cushion(2 * w + 56, 10, deep + 26, 3), WHITE, 0, -h / 2 - 3, -deep / 2 + 16); t.p(block(2 * w + 30, 14, 8), CREAM, 0, -h / 2 - 14, 3);
    for (const s of [-1, 1]) { const c = s * w / 2; for (const u of [-1, 1]) t.p(cushion(11, h - 4, 12, 3), WHITE, c + u * (w / 2 - 6), 0, -deep + 10); for (const v of [-h / 2 + 7, h / 2 - 7]) t.p(cushion(w - 4, 12, 12, 3), WHITE, c, v, -deep + 10); t.p(block(w - 14, 5, 7), WHITE, c, 38, -deep + 10); t.p(block(5, h - 14, 7), WHITE, c, 0, -deep + 10); t.s(cushion(5, 22, 7, 2), BRASS, s * 6, -12, -deep + 19); }
    t.g(new THREE.PlaneGeometry(2 * w, h), 0xa8c4ff, 0, 0, -deep + 8);
    // On the sill: a cactus with a flower, a snow globe, a paper moon on a stick
    t.m(lathe([[0, 0], [11, 0], [15, 20], [17, 20], [17, 25], [0, 24]], 20), 0xc4683e, -150, -h / 2 + 2, -20); t.m(ball(13, 16), 0x5f9a56, -150, -h / 2 + 36, -20, { sy: 1.25 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; t.m(tube([[0, 17, 0], [Math.cos(a) * 9, 13, Math.sin(a) * 9], [Math.cos(a) * 13.4, 0, Math.sin(a) * 13.4], [Math.cos(a) * 9, -13, Math.sin(a) * 9]], 1.6, 8, 5), 0x79b46a, -150, -h / 2 + 36, -20); } t.m(ball(5, 10), 0xf08aa8, -148, -h / 2 + 53, -18);
    t.p(lathe([[0, 0], [16, 0], [17, 5], [12, 10], [0, 11]], 24), 0x8a4a34, 140, -h / 2 + 2, -20); t.g(ball(17, 20), 0xdcecff, 140, -h / 2 + 27, -20); t.p(new THREE.ConeGeometry(6, 16, 10), 0x3f8a5a, 138, -h / 2 + 22, -20); t.p(ball(12, 14), 0xf6f8fc, 140, -h / 2 + 14, -20, { sy: 0.3 });
    // Curtains on a brass pole, caught back at the sides; they fall behind the sofa
    const z = Z - 30; L.metal.push(put(new THREE.CylinderGeometry(4.6, 4.6, 660, 14), BRASS, 0, 586, z, { rz: Math.PI / 2 })); for (const s of [-1, 1]) { L.metal.push(put(ball(11, 16), BRASS, s * 334, 586, z), put(lathe([[4, 0], [8, 4], [5, 9], [5, 14]], 14), BRASS, s * 319, 586, z, { rz: s * Math.PI / 2 }), put(block(8, 8, 32), BRASS, s * 312, 586, z + 14)); for (let i = 0; i < 7; i++) L.metal.push(put(new THREE.TorusGeometry(8, 1.5, 6, 16), BRASS, s * (222 + i * 14), 583, z, { ry: Math.PI / 2 })); }
    const c = new THREE.Color().setHex(PLUM, THREE.LinearSRGBColorSpace).toArray(); for (const s of [-1, 1]) {
        const tie = v => Math.exp(-(((v - 0.6) / 0.17) ** 2)), at = (u, v) => { const q = tie(v), fold = Math.sin(u * 40) * (1 - 0.5 * q) + 0.35 * Math.sin(u * 77 + 1); return [s * (212 + (u * (102 - 44 * q) + 48 * q)), 578 - v * 400, z - 4 - 10 * fold * (0.55 + 0.45 * v)]; };
        L.cloth.push(cloth(56, 20, at, (u, v) => { const k = 0.78 + 0.3 * -Math.sin(u * 40) * (1 - 0.4 * tie(v)), hem = v > 0.96 ? 1.25 : 1, star = v < 0.05 ? 0.8 : 1; return c.map(q => q * k * hem * star); }));
        L.cloth.push(put(tube([[s * 254, 344, z - 18], [s * 282, 338, z - 20], [s * 314, 342, z - 12], [s * 322, 348, z + 12]], 4, 14, 8), 0xe0b454, 0, 0, 0), put(lathe([[1, 14], [5, 10], [4, 6], [7, -16], [0, -16]], 12), 0xe0b454, s * 256, 330, z - 20));
    }
    return [night];
}

/** The door to the hall: light comes in under it, somebody is still up. */
function door(L) {
    const t = piece(L, X, 0, 350, { ry: -Math.PI / 2 }); t.p(cushion(186, 436, 9, 2), WHITE, 0, 224, 2); for (const [y, h] of [[118, 168], [312, 176]]) for (const u of [-42, 42]) { t.p(block(66, h, 4), CREAM, u, y, 6); t.p(cushion(52, h - 14, 6, 4), WHITE, u, y, 7); }
    for (const s of [-1, 1]) { t.p(cushion(20, 456, 18, 4), WHITE, s * 104, 228, 4); t.p(block(26, 34, 21), WHITE, s * 104, 17, 5); t.s(cushion(4, 26, 5, 1.4), BRASS, 92, 224 + s * 150, 8); } t.p(cushion(244, 22, 20, 4), WHITE, 0, 458, 5); t.p(cushion(258, 8, 27, 3), WHITE, 0, 472, 8); t.l(block(178, 4, 2), 0xffd890, 0, 3, 7);
    t.s(cushion(13, 50, 3, 2), BRASS, -70, 214, 8); t.s(tube([[-70, 222, 8], [-70, 222, 20], [-60, 223, 22], [-38, 221, 21]], 3.6, 14, 8), BRASS); t.m(block(3, 8, 1), 0x2a2018, -70, 200, 10); t.m(cushion(150, 5, 60, 2), 0x9a6a3e, 0, 2.5, 46); t.f(block(138, 2, 50), 0xb98a54, 0, 5, 46); // a mat
}

export function buildShell(group, L) {
    walls(group, L); floor(group, L); ceiling(group, L); door(L); const dazzle = windowWall(group, L);
    const light = [];
    light.push({ at: [0, H - 13, 20], w: 700, h: 700, color: 0xffd69a, k: 0.26, rx: Math.PI / 2 }, { at: [-X + 5, 420, 430], w: 430, h: 440, color: 0xffb860, k: 0.42, ry: Math.PI / 2 }, { at: [-545, 420, Z - 5], w: 430, h: 440, color: 0xffb860, k: 0.42, ry: Math.PI }, { at: [-545, H - 3, 430], w: 300, h: 300, color: 0xffc070, k: 0.5, rx: Math.PI / 2 }, { at: [-530, 2.6, 420], w: 460, h: 420, color: 0xffb050, k: 0.3, rx: -Math.PI / 2 },
        { at: [X - 40, 2.4, 350], w: 90, h: 210, color: 0xffc870, k: 0.4, rx: -Math.PI / 2 }, { at: [0, 3.4, 320], w: 480, h: 330, color: 0xffa850, k: 0.36, rx: -Math.PI / 2 }, { at: [0, 430, Z + 44], w: 420, h: 250, color: 0x8fa8ff, k: 0.08, ry: Math.PI });
    group.add(glows(light));
    return { dazzle };
}
