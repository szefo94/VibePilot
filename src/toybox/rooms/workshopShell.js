/**
 * The shell of Grandpa's workshop: a concrete floor, whitewashed brick over a band of green oil paint, a ceiling of boards on beams, the garage
 * door, the window with the orchard behind it and the evening sun that comes in through it.
 *
 *   buildShell(group, L)   adds the surfaces to `group` and its timber, paint and metal to the lists of workshopLook.js → { dazzle }, the
 *                          materials that are the window's light (bathroomShine.js)
 *   SUN                    towards the sun; sunAt(x, y, z, low) where its ray through a point comes down to the height `low`
 * How light and dirt lie in the room is in the colours of the surfaces' corners (`light`), not in the pictures. Every y is measured from the
 * floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { block, glows, noise, put, sheet, stream, tube } from '../../world/roomKit.js';
import { ball, cushion } from './atticClutter.js';
import { HALL, TOP } from './workshopMap.js';
import { bricks, concrete, orchard, pegboard, stuck } from './workshopPaint.js';

const F = groundLevel, { x: X, z: Z, h: H } = HALL, TAU = Math.PI * 2, DADO = 232;
const HOLE = { z0: -190, z1: 110, y0: 375, y1: 585, deep: 46 }, STOVE = [-600, 130, -230], CREAM = 0xf2e9d4, OAK = 0xa87c52, DARK = 0x6b4c34, STEEL = 0xa9b2ba, IRON = 0x4a5058, SAGE = 0x93aa9c;
export const SUN = [-0.62, 0.62, 0.2];
export const sunAt = (x, y, z, low) => { const k = (y - low) / SUN[1]; return [x - SUN[0] * k, low, z - SUN[2] * k]; };
const ease = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, blot = (d, r) => 1 - ease(d, r * 0.3, r);

/** Light at a point of a surface whose normal lies along `axis`: → [r, g, b], a factor on its colour. */
function light(x, y, z, axis) {
    let k = 1.04; [[X - Math.abs(x)], [y, H - y], [Z - Math.abs(z)]].forEach((list, a) => { if (a !== axis) for (const d of list) k *= 1 - 0.3 * Math.exp(-d / 40) - 0.12 * Math.exp(-d / 150); });
    const fire = 0.5 * Math.exp(-((x - STOVE[0]) ** 2 + (y - STOVE[1]) ** 2 + (z - STOVE[2]) ** 2) / 26000), day = 0.2 * Math.exp(-((x + X) ** 2 + (y - 480) ** 2 + (z + 40) ** 2) / 90000);
    return [k + fire + day, k + fire * 0.55 + day * 0.86, k + fire * 0.2 + day * 0.55];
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
    const out = [lo, hi, ...more]; for (const d of [16, 44]) if (hi - lo > 4 * d) out.push(lo + d, hi - d);
    const n = Math.max(1, Math.round((hi - lo) / step)); for (let i = 1; i < n; i++) out.push(lo + (hi - lo) * i / n);
    return [...new Set(out)].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 3 || more.includes(v));
}
const WALLS = [[(u, y) => [u, y, -Z], [0, 0, 1], X], [(u, y) => [-u, y, Z], [0, 0, -1], X], [(u, y) => [-X, y, -u], [1, 0, 0], Z], [(u, y) => [X, y, u], [-1, 0, 0], Z]];

function walls(group, L) {
    const over = surfaces(), GREEN = [0.42, 0.56, 0.46], WHITE = [0.98, 0.93, 0.83], dirty = (x, y, z, c) => { const k = 0.9 + 0.2 * noise((x + z) * 0.009 + 3, y * 0.011 + (x > 0 ? 7 : 0)); return c.map((v, i) => v * k * (1 - [0.02, 0.05, 0.1][i] * noise((x - z) * 0.02, y * 0.004 + 9))); };
    const soot = (x, y, z) => (x < -X + 1 ? 1 - 0.55 * blot(Math.hypot(z + 230, (y - 640) * 0.7), 150) : 1);
    WALLS.forEach(([at, n, half], w) => {
        const west = w === 2, us = lines(-half, half, 60, west ? [-HOLE.z0, -HOLE.z1] : []), map = (u, y) => [(u + w * 83) / 330, y / 220];
        over.add(us, [0, 14, 40, 90, 150, DADO - 7], at, n, map, (x, y, z) => dirty(x, y, z, GREEN).map(v => v * (0.72 + 0.28 * ease(y, 0, 60))));
        over.add(us, [DADO - 7, DADO], at, n, map, () => [0.2, 0.3, 0.25]);
        over.add(us, lines(DADO, H, 60, west ? [HOLE.y0, HOLE.y1] : []), at, n, map, (x, y, z) => { const k = soot(x, y, z); return dirty(x, y, z, WHITE).map(v => v * k); }, (u, y) => west && -u > HOLE.z0 && -u < HOLE.z1 && y > HOLE.y0 && y < HOLE.y1);
    });
    group.add(over.mesh(new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.82, metalness: 0, vertexColors: true })));
    const n = stuck(L.flat, 0, 0, Z - 0.6, { ry: Math.PI }), s = stuck(L.flat, 0, 0, -Z + 0.6), w = stuck(L.flat, -X + 0.6, 0, 0, { ry: Math.PI / 2 }), e = stuck(L.flat, X - 0.6, 0, 0, { ry: -Math.PI / 2 }); // (their x runs to the right as one looks at the wall)
    n('peelA', 170, 116, -540, 560); s('peelB', 100, 126, -640, 250); s('peelA', 150, 100, 640, 500, 0, { rz: 0.3 }); e('peelB', 130, 164, 430, 330); e('peelA', 190, 130, -470, 190); w('peelA', 140, 96, 250, 560, 0, { rz: -0.2 }); w('peelB', 76, 96, -480, 170); s('crack', 210, 96, 470, 560, 0, { rz: 0.5 }); e('crack', 230, 100, 160, 560, 0, { rz: -0.4 });
}
function floor(group, L) {
    const oil = [[-20, -470, 130], [250, -410, 90], [560, 380, 120], [-600, -330, 80]], sun = sunAt(-X, 480, -40, 0);
    const paint = (x, y, z) => { let k = 0.8 + 0.3 * noise(x * 0.007 + 2, z * 0.008); for (const [a, b, r] of oil) k *= 1 - 0.36 * blot(Math.hypot(x - a, z - b), r); const dust = Math.max(0.6 * blot(Math.hypot(x + 60, (z + 440) * 1.4), 230), 0.35 * blot(Math.hypot((x + 100) * 0.4, z - 440), 130)), warm = 0.16 * blot(Math.hypot(x - sun[0], z - sun[2]), 260); return [0.75 * k + 0.16 * dust + warm, 0.71 * k + 0.05 * dust + warm * 0.8, 0.66 * k - 0.1 * dust + warm * 0.4]; };
    group.add(surfaces().add(lines(-X, X, 48), lines(-Z, Z, 48), (x, z) => [x, 0, z], [0, 1, 0], (x, z) => [x / 300, -z / 300], paint).mesh(new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.62, metalness: 0, vertexColors: true })));
    for (const x of [-240, 240]) L.matt.push(put(new THREE.BoxGeometry(3.4, 0.8, 2 * Z), 0x5a5048, x, 0.2, 0)); L.matt.push(put(new THREE.BoxGeometry(2 * X, 0.8, 3.4), 0x5a5048, 0, 0.2, 60)); // the joints between the slabs
    const f = stuck(L.flat, 0, 0.8, 0, { rx: -Math.PI / 2 }); // (x east, y north to south turned: a picture's top is at -z)
    f('grease', 190, 160, 250, 440, 0, { rz: 0.4 }); f('grease', 120, 100, 20, 470, 0, { rz: 2 }); f('grease', 150, 130, 560, -390, 0, { rz: 1 }); f('sawdust', 260, 190, 66, 455); f('sawdust', 200, 120, -190, 470, 0, { rz: 1.2 }); f('sawdust', 330, 110, -140, -440, 0, { rz: 0.1 });
    f('crack', 330, 150, -430, -120, 0, { rz: 0.7 }); f('crack', 280, 130, 560, -150, 0, { rz: 2.2 }); f('crack', 220, 100, 380, 320, 0, { rz: -0.6 });
    for (let i = 0; i < 9; i++) f('boot', 34, 73, 540 - i * 74, -360 + 14 * Math.sin(i) + (i % 2 ? 16 : -16), 0, { rz: Math.PI / 2 + 0.12 * Math.sin(i * 2) });
}
function ceiling(L) {
    L.matt.push(put(new THREE.PlaneGeometry(2 * X + 40, 2 * Z + 40), 0x2a1f16, 0, H + 4, 0, { rx: Math.PI / 2 })); // (the dark behind the gaps)
    for (let i = 0; i < 20; i++) { const z = -Z + 30 + i * 60, cut = [-260, 180, -60, 330][i % 4]; for (const [x0, x1] of [[-X, cut], [cut, X]]) { const c = new THREE.Color().setHex([0xb08a62, 0xa57f58, 0xba946c, 0x9c7650][(i * 3 + (x0 < cut && x1 === X ? 1 : 0)) % 4], THREE.LinearSRGBColorSpace); if (x0 === -X && Math.abs(z + 230) < 110) c.multiplyScalar(0.72); L.wood.push(put(block(x1 - x0 - 1.5, 6, 58), c, (x0 + x1) / 2, H + 2, z)); } } // (the stove has blackened a few)
    const r = stream(4); for (let x = -600; x <= 600; x += 200) { const g = new THREE.BoxGeometry(26, 32, 2 * Z, 1, 1, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) * (0.92 + 0.16 * noise(p.getZ(i) * 0.02, x)), p.getY(i) * (0.94 + 0.12 * noise(p.getZ(i) * 0.024 + 5, x))); g.computeVertexNormals(); L.wood.push(put(g, x % 400 ? OAK : 0x9a6f48, x, H - 16, 0)); for (const s of [-1, 1]) L.metal.push(put(block(32, 40, 7), IRON, x, H - 20, s * (Z - 9))); }
    // What is kept up there out of the way: laths across the beams, a hank of cable on its nail
    for (let i = 0; i < 4; i++) L.wood.push(put(block(430, 5, 13), [0xc9a274, 0xb98f60][i % 2], 440 + r(-26, 26), H - 37 - (i > 2 ? 5 : 0), 330 + (i % 3) * 17, { ry: r(-0.03, 0.03) }));
    for (let i = 0; i < 4; i++) L.matt.push(put(new THREE.TorusGeometry(27 + i * 2, 2.6, 6, 26), [0xd9732e, 0xc9662a][i % 2], 200, 632, 380 + i * 4, { rx: r(-0.1, 0.1), sy: 1.15 })); L.metal.push(put(tube([[200, 672, 386], [200, 660, 386], [200, 652, 396]], 2, 8, 6), IRON, 0, 0, 0));
    // The crane's rails on their brackets
    for (const s of [-1, 1]) { L.metal.push(put(block(2 * X, 5, 32), 0x8f8a80, 0, 642, s * 566), put(block(2 * X, 18, 7), 0x7d796f, 0, 652, s * 566), put(block(2 * X, 5, 22), 0x9a958a, 0, 662, s * 566)); for (let x = -600; x <= 600; x += 200) { L.metal.push(put(block(12, 40, 34), 0x6a6f74, x + 60, 645, s * 584)); L.metal.push(put(ball(3, 8), STEEL, x + 60, 632, s * 567 + s * -2)); } }
}
function window_(group, L, dazzle) {
    const { z0, z1, y0, y1, deep } = HOLE, z = (z0 + z1) / 2, y = (y0 + y1) / 2, d = z1 - z0, h = y1 - y0, far = -X - deep;
    const view = new THREE.MeshBasicMaterial({ map: orchard(), fog: false }); dazzle.push(view); group.add(sheet(860, 640, view, -X - 330, y + 10, z + 30, { rx: 0, ry: Math.PI / 2 }));
    for (const [b, c, e, f] of [[y, z0 - 4, h + 16, 8], [y, z1 + 4, h + 16, 8], [y1 + 4, z, 8, d], [y0 - 4, z, 8, d]]) L.paint.push(put(block(deep, e, f), CREAM, -X - deep / 2, b, c));
    for (const s of [-1, 1]) L.paint.push(put(cushion(12, h + 46, 21, 4), CREAM, -X + 4, y, z + s * (d / 2 + 10))); L.paint.push(put(cushion(14, 24, d + 58, 4), CREAM, -X + 5, y1 + 13, z), put(cushion(deep + 34, 9, d + 60, 3), CREAM, -X - deep / 2 + 16, y0 - 3, z), put(cushion(8, 14, d + 36, 3), 0xe4d9c0, -X + 5, y0 - 14, z));
    for (let i = 0; i <= 4; i++) L.paint.push(put(cushion(9, h, i % 4 ? i === 2 ? 13 : 6 : 13, 2), CREAM, far + 5, y, z0 + 6 + i * (d - 12) / 4)); for (let i = 0; i < 3; i++) L.paint.push(put(cushion(9, i === 1 ? 7 : 13, d, 2), CREAM, far + 5, y0 + 6 + i * (h - 12) / 2, z));
    L.metal.push(put(cushion(4, 18, 7, 1.4), 0xc9a052, far + 12, y - 14, z), put(cushion(5, 5, 18, 1.4), 0xc9a052, far + 15, y - 20, z - 6));
    // On the sill: a geranium, a jar of brushes, a dead wasp's worth of dust
    const r = stream(12), px = -X - 6; L.matt.push(put(new THREE.CylinderGeometry(15, 10, 25, 18), 0xc26a45, px, y0 + 14, 70), put(new THREE.CylinderGeometry(17, 16, 6, 18), 0xcf7a52, px, y0 + 26, 70));
    for (let i = 0; i < 34; i++) { const a = r(0, TAU), q = r(2, 24); L.matt.push(put(ball(r(4, 7), 7), [0x6c9a46, 0x7fae52, 0x58843c][i % 3], px + Math.cos(a) * q * 0.8, y0 + 34 + r(0, 24) - q * 0.3, 70 + Math.sin(a) * q, { sy: 0.4, rx: r(-0.6, 0.6), rz: r(-0.6, 0.6) })); } for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 3 + i % 4 * 2; const m = i % 3; L.matt.push(put(ball(3.4, 7), 0xe2493c, px + [6, -5, 2][m] + Math.cos(a) * q * 0.6, y0 + 66 + (i % 4) * 2, 70 + [8, -10, -1][m] + Math.sin(a) * q)); }
    L.glass.push(put(new THREE.CylinderGeometry(11, 11, 28, 16, 1, true), 0xcfe6e4, px, y0 + 15, -150)); L.matt.push(put(new THREE.CylinderGeometry(9.6, 9.6, 12, 14), 0x9a8f7c, px, y0 + 8, -150)); for (let i = 0; i < 4; i++) { const a = i * 1.7, lean = { rz: Math.cos(a) * 0.22, rx: Math.sin(a) * 0.22 }; L.wood.push(put(new THREE.CylinderGeometry(1.6, 2.4, 40, 7), [0xd8a35a, 0xb23a2c, 0x3f7a70, 0xd8a35a][i], px - Math.cos(a) * 5, y0 + 28, -150 + Math.sin(a) * 5, lean)); L.matt.push(put(cushion(9, 16, 4, 1.6), [0xe8dcc0, 0x3a6ea0, 0xd0402f, 0xe8dcc0][i], px - Math.cos(a) * 11, y0 + 54, -150 + Math.sin(a) * 11, lean)); }
    // The sun on what it reaches: eight panes of it on the table, a glow about them, and the light in the air
    const quad = [], push = (list, k) => { const [a, b, c, e] = list; for (const q of [a, b, c, a, c, e]) quad.push([...q, k]); };
    const pane = (i, j, low, up) => { const a = z0 + 14 + i * (d - 14) / 4, b = a + (d - 14) / 4 - 12, c = y0 + 14 + j * (h - 12) / 2, e = c + (h - 12) / 2 - 16; return [[c, a], [c, b], [e, b], [e, a]].map(([yy, zz]) => { const p = sunAt(-X, yy, zz, low); return [Math.min(498, Math.max(-498, p[0])), low + up, Math.min(268, Math.max(-268, p[2]))]; }); };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) push(pane(i, j, TOP, 1.6), 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad.flatMap(q => [q[0], F + q[1], q[2]]), 3)); const sunny = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3a2a12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); sunny.renderOrder = 1; group.add(sunny);
    const pos = [], col = [], shafts = 9; for (let i = 0; i < shafts; i++) { const zz = z0 + (i + 0.5) / shafts * d, k = [0.5, 1, 0.8, 0.35, 1, 0.9, 0.3, 1, 0.6][i] * 0.05, reach = 330; const top = [-X, y1 - 8, zz], low = [-X, y0 + 8, zz], go = q => [q[0] - SUN[0] * reach, q[1] - SUN[1] * reach, q[2] - SUN[2] * reach], mid = [-X, y, zz]; for (const [a, b] of [[top, mid], [low, mid]]) for (const [q, e] of [[a, 0], [b, k], [go(b), 0], [a, 0], [go(b), 0], [go(a), 0]]) { pos.push(q[0], F + q[1], q[2]); col.push(e, e * 0.78, e * 0.42); } }
    const air = new THREE.BufferGeometry(); air.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); air.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const beam = new THREE.Mesh(air, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.renderOrder = 2; group.add(beam);
    const spot = sunAt(-X, y, z, TOP); group.add(glows([{ at: [-X + 14, y, z], w: 560, h: 460, color: 0xffc870, k: 0.09, ry: Math.PI / 2 }, { at: [Math.max(-400, spot[0]), TOP + 2, spot[2]], w: 380, h: 440, color: 0xffc870, k: 0.07, rx: -Math.PI / 2 }, { at: [-540, 1.6, -230], w: 330, h: 300, color: 0xff8a3a, k: 0.3, rx: -Math.PI / 2 }]));
}
/** The garage door: six painted leaves on rollers, the topmost with panes in it. */
function gate(L) {
    const x = 60, z = -Z, r = stream(8), glow = 0xffd89a;
    for (let j = 0; j < 6; j++) {
        const y = 46 + j * 86; L.paint.push(put(cushion(618, 83, 14, 4), SAGE, x, y, z + 8)); L.matt.push(put(block(612, 3.4, 5), 0x3a423e, x, y + 43, z + 11));
        for (let i = 0; i < 4; i++) {
            const px = x - 230 + i * 153.3; if (j === 5) { L.lamp.push(put(block(120, 48, 2), glow, px, y, z + 15)); for (const s of [-1, 1]) L.paint.push(put(block(132, 7, 9), CREAM, px, y + s * 27, z + 17), put(block(7, 60, 9), CREAM, px + s * 63, y, z + 17)); L.paint.push(put(block(4, 50, 7), CREAM, px, y, z + 17)); continue; }
            for (const s of [-1, 1]) { L.paint.push(put(block(136, 5, 6), 0xa9beb0, px, y + s * 29, z + 16), put(block(5, 62, 6), 0xa9beb0, px + s * 66, y, z + 16)); } L.paint.push(put(cushion(118, 46, 6, 3), 0x88a092, px, y, z + 15)); if (r() < 0.6) L.matt.push(put(ball(5, 7), 0x8a5a3a, px + r(-50, 50), y - 40, z + 13.4, { sx: r(1, 4), sz: 0.4 })); // rust along the lower edge
        }
        for (const s of [-1, 1]) { L.metal.push(put(block(24, 13, 5), STEEL, x + s * 288, y + 43, z + 17), put(new THREE.CylinderGeometry(6, 6, 9, 12), IRON, x + s * 306, y + 43, z + 20, { rz: Math.PI / 2 })); for (const k of [-7, 7]) L.metal.push(put(ball(2, 6), 0xd2d8dc, x + s * 288 + k, y + 43, z + 20)); }
    }
    for (const s of [-1, 1]) { L.metal.push(put(block(5, 540, 28), 0x8b8f8c, x + s * 320, 270, z + 14), put(block(16, 540, 5), 0x9da19d, x + s * 314, 270, z + 29)); L.paint.push(put(cushion(22, 556, 12, 3), CREAM, x + s * 336, 278, z + 5)); } L.paint.push(put(cushion(700, 24, 14, 3), CREAM, x, 548, z + 6));
    L.metal.push(put(cushion(70, 14, 5, 2), IRON, x, 96, z + 18), put(tube([[x - 24, 96, z + 20], [x - 20, 94, z + 31], [x + 20, 94, z + 31], [x + 24, 96, z + 20]], 3.4, 14, 8), 0xc9a052, 0, 0, 0), put(cushion(26, 34, 5, 2), 0xc9a052, x + 96, 100, z + 18)); L.matt.push(put(ball(3, 8), 0x14110e, x + 96, 104, z + 21, { sz: 0.3 }), put(cushion(612, 7, 12, 2), 0x2b2c2e, x, 4, z + 9));
    const s = stuck(L.flat, x, 0, z + 18.8); s('plate', 74, 25, -76, 132, 0, { rz: -0.04 }); s('seven', 46, 46, 153, 218); s('volt', 34, 34, -230, 304, 0, { rz: 0.1 });
}
export function buildShell(group, L) {
    const dazzle = []; walls(group, L); floor(group, L); ceiling(L); window_(group, L, dazzle); gate(L);
    // The tool board on the north wall, in its frame
    const board = new THREE.PlaneGeometry(980, 270), uv = board.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 980 / 32, uv.getY(i) * 270 / 32); const m = new THREE.Mesh(board, new THREE.MeshLambertMaterial({ map: pegboard() })); m.position.set(-140, F + 440, Z - 4); m.rotation.y = Math.PI; m.receiveShadow = true; group.add(m);
    for (const y of [302, 578]) L.wood.push(put(cushion(1000, 14, 12, 3), OAK, -140, y, Z - 7)); for (const s of [-1, 1]) L.wood.push(put(cushion(14, 272, 12, 3), OAK, -140 + s * 493, 440, Z - 7)); for (const x of [-560, -140, 280]) L.metal.push(put(ball(3.4, 8), STEEL, x, 578, Z - 13));
    L.wood.push(put(cushion(2 * X, 20, 9, 3), DARK, 0, 10, Z - 5)); for (const s of [-1, 1]) L.wood.push(put(cushion(9, 20, 2 * Z, 3), DARK, s * (X - 5), 10, 0));
    return { dazzle };
}
