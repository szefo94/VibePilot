/**
 * The children's room itself: oiled boards, the rug with its streets and the round mat, papered walls over white panelling, the window with the
 * afternoon in it, the door, and what hangs on the walls.
 *
 *   buildShell(group, L)   adds the surfaces to `group` and the rest to the lists of lookKit.js → { dazzle }: what shines brighter than white
 * How light lies in the room is in the colours of the surfaces' corners. Every y is measured from the floor. Nothing three.js is built when this
 * module loads.
 */
import { groundLevel } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { block, cloth, glows, noise, sheet } from '../../world/roomKit.js';
import { shiny } from './bathroomShine.js';
import { piece, raw } from './lookKit.js';
import { book, lie } from './rugClutter.js';
import { HALL, MAT, RUG, WALL } from './rugMap.js';
import { boards, braid, carpet, garden, paper, sunshine, yarn } from './rugPaint.js';
import { ball, both, cushion, cyl, fine, hoop, n, rich, rod } from './planetariumShapes.js';

const F = groundLevel, { x: X, z: Z, h: H } = HALL, DADO = 152, WHITE = 0xded8c8, CREAM = 0xe6dcc2, OAK = 0xb98a58, PINE = 0xd2ab74, BRASS = 0xc9a052, PAINTS = [0xc8604a, 0xe0b04c, 0x5b8fae, 0x7fa665, 0xd88f4e, 0x5a9a96];
const lay = { rx: Math.PI / 2 }, WIN = Object.freeze({ z: -250, w: 300, y: 250, h: 320, deep: 40 });

/** Lines from lo to hi, closer at both ends where the light falls off, and through `more`. */
function lines(lo, hi, step, more = []) { const out = [lo, hi, ...more], k = Math.max(1, Math.round((hi - lo) / (rich ? step : step * 2))); for (const d of [16, 50]) if (hi - lo > 4 * d) out.push(lo + d, hi - d); for (let i = 1; i < k; i++) out.push(lo + (hi - lo) * i / k); return [...new Set(out)].sort((a, b) => a - b); }
/** A flat grid: at(u, v) → [x, y, z], its picture at map(u, v), color(x, y, z) a factor or three; `hole(u, v)` leaves cells out. */
function grid(us, vs, at, normal, map, color, hole = () => false) {
    const pos = [], nor = [], uv = [], col = [], index = [], cols = us.length;
    for (const v of vs) for (const u of us) { const p = at(u, v), k = color(...p), c = Array.isArray(k) ? k : [k, k, k]; pos.push(p[0], F + p[1], p[2]); nor.push(...normal); uv.push(...map(u, v)); col.push(...c); }
    const v3 = i => new THREE.Vector3().fromArray(pos, i * 3), a = v3(0), flip = v3(1).sub(a).cross(v3(cols).sub(a)).dot(new THREE.Vector3(...normal)) < 0;
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < cols - 1; i++) if (!hole((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) { const p = j * cols + i, q = p + 1, r = p + cols; if (flip) index.push(p, r, q, q, r, r + 1); else index.push(p, q, r, q, r + 1, r); }
    const g = new THREE.BufferGeometry(); for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(data, size)); g.setIndex(index); return g;
}
const drawn = (g, material) => { const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m; };
const corner = (a, k = 0.24) => 1 - k * Math.exp(-a / 30) - 0.12 * Math.exp(-a / 130);

/** A wool rug: its picture, and close to it the loops it is made of. */
function wool(map, over) {
    const m = new THREE.MeshLambertMaterial({ map, color: raw(0xc4c4c4) }); if (!rich) return m; const pile = yarn();
    m.onBeforeCompile = s => { s.uniforms.uPile = { value: pile }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPile;').replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= texture2D(uPile, vMapUv * vec2(${over.map(v => v.toFixed(1)).join(', ')})).rgb * 1.1;`); };
    m.customProgramCacheKey = () => `rug-wool:${over}`; return m;
}
function floor(group, L) {
    const worn = (x, y, z) => { const k = (0.7 + 0.13 * noise(x * 0.008 + 3, z * 0.009 + 5)) * corner(X - Math.abs(x)) * corner(Z - Math.abs(z)) * (1 - 0.4 * Math.exp(-(((z + 640) / 50) ** 2)) * (Math.abs(x + 60) < 420 ? 1 : 0)); return [k, k * 0.95, k * 0.88]; }; // dark under the sofa
    group.add(drawn(grid(lines(-X, X, 70), lines(-Z, Z, 70), (x, z) => [x, 0, z], [0, 1, 0], (x, z) => [x / 300, -z / 300], worn), shiny(new THREE.MeshStandardMaterial({ map: boards(), vertexColors: true, roughness: 0.5, metalness: 0 }), 0.35)));
    const W = 2 * RUG.x, D = RUG.z1 - RUG.z0, town = carpet(); town.anisotropy = 16; group.add(sheet(W, D, wool(town, [W / 24, D / 24]), 0, 1.2, (RUG.z0 + RUG.z1) / 2));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(MAT.r, n(72)), wool(braid(), [14, 14])); disc.rotation.x = -Math.PI / 2; disc.position.set(MAT.x, F + 1.4, MAT.z); disc.receiveShadow = true; group.add(disc);
    const down = lie(L); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const z = RUG.z0 + D * (i + 0.5) / 7; down('fringe', 15, D / 7, s * (RUG.x + 7), z, s < 0 ? Math.PI : 0, 1); }
    for (const [x, z, a] of [[-240, -300, 0.3], [260, -210, 1.9], [-60, -120, 0.1], [420, -470, 2.6], [-480, -330, 1.2], [180, -430, 0.7], [-330, -540, 2.2], [520, -170, 0.2]]) down('scuff', 120, 64, x, z, a);
    // The window's light on the boards: where the sun's rays through it come down, as far as the books
    const sun = [0.853, 0.441], foot = (u, v) => { const y = WIN.y + v * WIN.h; return [-X + y * sun[0], WIN.z + (u - 0.5) * WIN.w + y * sun[1]]; }, pos = [], uv = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].map(([a, b]) => [(i + a) / 12, (j + b) / 12]); if (q.some(([a, b]) => foot(a, b)[1] > WALL.z - WALL.d / 2)) continue; for (const [a, b] of q) { const [x, z] = foot(a, b); pos.push(x, F + 1.7, z); uv.push(a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const light = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: sunshine(), color: raw(0x5a5040), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); light.renderOrder = 1; group.add(light);
}
/** A placer on a wall: side 0 north, 1 east, 2 south, 3 west; `u` along it to the right as one looks at it, its front into the room. */
const SIDES = [[0, Z, Math.PI], [X, 0, -Math.PI / 2], [0, -Z, 0], [-X, 0, Math.PI / 2]];
const onWall = (L, side, u, y, d = 0) => { const [x, z, ry] = SIDES[side], c = Math.cos(ry), s = Math.sin(ry); return piece(L, x + c * u + s * d, y, z - s * u + c * d, { ry }); };
const halfOf = side => (side % 2 ? Z : X);

function walls(group, L) {
    const up = new THREE.MeshLambertMaterial({ map: paper(), vertexColors: true }), TINT = [0.98, 0.8, 1, 1];
    SIDES.forEach(([x0, z0, ry], side) => {
        const c = Math.cos(ry), s = Math.sin(ry), half = halfOf(side), west = side === 3, u0 = -WIN.z, hole = (u, y) => west && Math.abs(u - u0) < WIN.w / 2 && y > WIN.y && y < WIN.y + WIN.h;
        group.add(drawn(grid(lines(-half, half, 80, west ? [u0 - WIN.w / 2, u0 + WIN.w / 2] : []), lines(DADO - 4, H, 80, west ? [WIN.y, WIN.y + WIN.h] : []), (u, y) => [x0 + c * u, y, z0 - s * u], [s, 0, c], (u, y) => [(u + side * 70) / 240, y / 240], (x, y, z) => { const u = side % 2 ? z : x; return 0.92 * TINT[side] * corner(half - Math.abs(u)) * corner(H - y, 0.16); }, hole), up));
        // Panelling to the height of a child's shoulder, a shelf of a rail over it, skirting
        const wide = rich ? 50 : 100, k = Math.round(2 * half / wide); for (let i = 0; i < k; i++) onWall(L, side, -half + (i + 0.5) * 2 * half / k, 0).p(rich ? block(2 * half / k - 1, DADO - 4, 7) : new THREE.BoxGeometry(2 * half / k - 2, DADO, 7), CREAM, 0, DADO / 2, 1);
        const t = onWall(L, side, 0, 0); t.p(block(2 * half, 30, 7), WHITE, 0, 15, 6); t.p(block(2 * half, 5, 11), WHITE, 0, 31, 6); t.p(block(2 * half, 9, 13), WHITE, 0, DADO, 6); if (rich) t.p(block(2 * half, 5, 7), WHITE, 0, DADO - 9, 6);
        t.p(block(2 * half, 17, 8), WHITE, 0, H - 9, 4); t.p(block(2 * half, 8, 20), WHITE, 0, H - 4, 9);
    });
    group.add(drawn(grid(lines(-X, X, 90), lines(-Z, Z, 90), (x, z) => [x, H, z], [0, -1, 0], () => [0, 0], (x, y, z) => { const k = 1.22 * corner(X - Math.abs(x), 0.12) * corner(Z - Math.abs(z), 0.12); return [k, k * 0.97, k * 0.9]; }), new THREE.MeshLambertMaterial({ vertexColors: true, color: raw(0xf2ece0) })));
    // Balloons drifting round the room, a little aeroplane with its banner
    for (const [side, u, y, k, q] of [[0, -560, 400, 0.72, 'A'], [0, 585, 470, 0.5, 'C'], [1, -560, 420, 0.66, 'B'], [1, 195, 380, 0.84, 'C'], [1, 480, 480, 0.5, 'A'], [2, -500, 440, 0.8, 'C'], [2, -60, 480, 0.56, 'B'], [2, 380, 430, 0.74, 'A'], [3, -540, 440, 0.78, 'B'], [3, -200, 380, 0.58, 'A'], [3, 590, 460, 0.6, 'C']]) onWall(L, side, u, y, 0.7).stick(`balloon${q}`, 150 * k, 220 * k);
    onWall(L, 2, 190, 540, 0.7).stick('plane', 190, 74, 0, 0, 0, { rz: 0.06 }); onWall(L, 3, -400, 560, 0.7).stick('plane', 150, 58, 0, 0, 0, { rz: -0.04 });
}
function windowIn(group, L) {
    const { z, w, y, h, deep } = WIN, t = onWall(L, 3, -z, y + h / 2), view = new THREE.MeshBasicMaterial({ map: garden() }); group.add(sheet(w * 1.5, h * 1.35, view, -X - 90, y + h / 2, z, { rx: 0, ry: Math.PI / 2 }));
    both(s => { t.p(block(8, h + 16, deep), WHITE, s * (w / 2 + 4), 0, -deep / 2); t.p(block(20, h + 48, 11), WHITE, s * (w / 2 + 12), 2, 4); t.p(block(w, 8, deep), WHITE, 0, s * (h / 2 + 4), -deep / 2); t.p(block(w, 14, 14), WHITE, 0, s * (h / 2 - 6), -26); t.p(block(14, h, 14), WHITE, s * (w / 2 - 6), 0, -26); });
    t.p(block(w + 58, 22, 13), WHITE, 0, h / 2 + 14, 5); t.p(block(w + 68, 6, 19), WHITE, 0, h / 2 + 27, 7); t.p(block(14, h, 15), WHITE, 0, 0, -25); t.p(block(w, 11, 13), WHITE, 0, 40, -26); t.p(cushion(w + 76, 10, 62, 4), WHITE, 0, -h / 2 - 4, 10); t.p(block(w + 50, 16, 8), WHITE, 0, -h / 2 - 16, 5); t.s(cushion(6, 26, 6, 2), BRASS, 0, -24, -14);
    if (rich) both(s => t.g(new THREE.PlaneGeometry(w / 2 - 10, h - 20), 0xdcecf0, s * w / 4, 0, -28));
    // On the sill: a cactus, a jar with a tadpole's worth of pencils, a tin car
    t.m(cyl(15, 11, 22, 18), 0xb8684a, -104, -h / 2 + 12, 16); t.m(cyl(16.5, 16.5, 5, 18), 0xc4765a, -104, -h / 2 + 23, 16); t.m(ball(14, 14), 0x6f9a5c, -104, -h / 2 + 38, 16, { sy: 1.3 }); t.m(ball(5, 9), 0xd87a9a, -104, -h / 2 + 57, 16);
    t.p(cyl(11, 11, 26, 16), 0x7fa9bc, 88, -h / 2 + 14, 12); for (let i = 0; i < 5; i++) t.w(cyl(1.7, 1.7, 40, 6), PAINTS[i], 88 + (i - 2) * 3.4, -h / 2 + 34, 12 + (i % 2) * 4, { rz: (2 - i) * 0.09, rx: 0.06 * (i % 3 - 1) });
    // Curtains on a wooden pole, drawn back with a band; their folds catch the light
    const wall = L.cloth, pole = onWall(L, 3, -z, 612, 34); pole.w(cyl(5, 5, 530, 12), OAK, 0, 0, 0, { rz: Math.PI / 2 }); both(s => { pole.w(ball(10, 12), OAK, s * 268, 0, 0); pole.w(block(7, 9, 34), OAK, s * 235, 0, -17); });
    both(s => {
        const nu = n(34), nv = rich ? 14 : 7, at = (u, v) => { const tie = Math.exp(-(((v - 0.62) / 0.16) ** 2)), wide = 104 * (1 - 0.56 * tie) * (1 - 0.1 * v), out = 168 + 22 * tie + (1 - v) * -6, a = u * 7 * Math.PI, deepness = 9 * (1 - 0.5 * tie); return [-X + 34 + Math.sin(a) * deepness, 606 - v * 430, z + s * (out + u * wide)]; };
        wall.push(cloth(nu, nv, at, (u, v) => { const k = 0.72 + 0.24 * Math.sin(u * 7 * Math.PI) - 0.12 * Math.exp(-(((v - 0.62) / 0.05) ** 2)); return [0.9 * k, 0.7 * k, 0.36 * k]; }));
        if (rich) for (let i = 0; i < 8; i++) onWall(L, 3, -z - s * (176 + i * 12.6), 612, 34).w(hoop(8, 1.5, 5, 14), OAK, 0, -3, 0, { ry: Math.PI / 2 });
        const tie = onWall(L, 3, -z - s * 214, 606 - 0.62 * 430, 34); tie.m(hoop(24, 4, 6, 20), 0xb8533f, 0, 0, 0, { rx: Math.PI / 2, sy: 0.55 }); tie.m(cyl(2, 6, 26, 10), 0xb8533f, s * -20, -16, 10);
    });
    // The radiator, a mitten drying on it
    const r = onWall(L, 3, -z, 0, 24), ribs = 13; for (let i = 0; i < ribs; i++) r.p(rich ? cushion(17, 116, 17, 6) : block(18, 116, 16), WHITE, (i - (ribs - 1) / 2) * 20, 84, 0); for (const v of [40, 130]) r.p(cyl(5, 5, 268, 10), WHITE, 0, v, 0, { rz: Math.PI / 2 }); r.p(cyl(4, 4, 46, 10), WHITE, -136, 20, 0); r.s(cyl(8, 8, 14, 12), 0x9aa2a8, -136, 44, 0); both(s => r.p(cyl(5, 6, 28, 8), WHITE, s * 110, 14, 0));
    r.m(cushion(28, 42, 12, 6), 0xb8533f, 64, 126, 12); r.m(cushion(11, 20, 11, 5), 0xb8533f, 47, 130, 12, { rz: 0.5 }); r.m(cushion(30, 12, 14, 5), 0xece2cc, 64, 148, 11);
    group.add(glows([{ at: [-X + 8, y + h / 2, z], w: 660, h: 640, color: 0xfff0c8, k: 0.18, ry: Math.PI / 2 }])); return view;
}
function doorIn(L) {
    const t = onWall(L, 1, 330, 0); t.p(block(244, 500, 9), WHITE, 0, 250, 3); for (const [x, y, w, h] of [[-54, 118, 84, 150], [54, 118, 84, 150], [-54, 330, 84, 220], [54, 330, 84, 220]]) { t.p(block(w, h, 5), 0xd2cbb8, x, y, 7); t.p(block(w - 16, h - 16, 6), WHITE, x, y, 9); }
    both(s => t.p(block(24, 516, 18), WHITE, s * 136, 258, 7)); t.p(block(306, 26, 20), WHITE, 0, 520, 8); t.p(block(322, 8, 27), WHITE, 0, 537, 11); t.w(block(246, 4, 20), OAK, 0, 2, 9);
    t.s(cushion(13, 46, 4, 2), BRASS, -98, 236, 11); t.s(rod([[-98, 244, 12], [-98, 244, 24], [-92, 244, 28], [-66, 242, 27]], 3.6, 12), BRASS); for (const y of [70, 430]) t.s(cyl(4, 4, 26, 8), BRASS, 122, y, 12);
    for (const [i, a] of [['A', 0.1], ['K', -0.08], ['R', 0.06]].entries()) t.stick(a[0], 36, 36, (i - 1) * 44, 424, 13, { rz: a[1] }); t.stick('sign.toys', 130, 28, 0, 376, 13, { rz: 0.03 });
    const g = onWall(L, 1, 60, 300, 1); g.stick('growth', 50, 400, 0, 20); both(s => g.w(cyl(4, 4, 56, 8), OAK, 0, 20 + s * 200, 2, { rz: Math.PI / 2 }));
    // A row of pegs with a cap and a little rucksack
    const q = onWall(L, 1, -360, 262, 3); q.w(block(190, 20, 6), PINE, 0, 0, 0); for (let i = 0; i < 4; i++) { q.w(cyl(3, 3, 20, 8), PAINTS[i], -66 + i * 44, 2, 11, { rx: Math.PI / 2 - 0.3 }); q.w(ball(6, 10), PAINTS[i], -66 + i * 44, 5, 21); }
    q.m(cushion(70, 84, 34, 14, 2), 0x5b8fae, -22, -58, 22); q.m(cushion(54, 36, 12, 7), 0x7aa9c0, -22, -72, 42); q.m(cushion(66, 26, 36, 9), 0x4a7894, -22, -26, 23); q.s(cushion(10, 8, 3, 1), BRASS, -22, -42, 42); q.m(rod([[-22, -18, 14], [-25, 0, 20], [-19, 0, 20], [-22, -18, 16]], 2, 10), 0x4a7894); q.m(ball(24, 14), 0xc8604a, 66, -14, 20, { sz: 0.7 }); q.m(cushion(44, 6, 30, 3), 0xc8604a, 66, -26, 34, { rx: 0.4 });
}
/** North: two shelves, three drawings in frames, a string of flags; over the sofa three more pictures. */
function hangings(L) {
    for (const [x, y, w, seed] of [[-330, 330, 420, 3], [330, 300, 360, 8]]) {
        const t = onWall(L, 0, -x, y, 0); t.w(block(w, 11, 72), PINE, 0, 0, 36); both(s => t.w(profile([[0, 0], [54, 0], [8, -44], [0, -44]], 8, 1), OAK, s * (w / 2 - 44), -6, 1, { ry: -Math.PI / 2 }));
        let u = w / 2 - 20; for (let i = 0; i < 11; i++) { const wide = 13 + (i * 7 + seed) % 9, h = 62 + (i * 13 + seed * 5) % 30, lean = i === 10 ? 0.2 : 0; book(L, x - u + (lean ? 12 : 0), y + 6, Z - 34, wide, h, 50, i + seed, Math.PI, lean); u -= wide + 1.4; }
    }
    const a = onWall(L, 0, 188, 336, 36); a.w(cyl(15, 19, 6, 20), OAK, 0, 9, 0); a.s(cyl(2.4, 2.4, 14, 8), BRASS, 0, 17, 0); a.s(hoop(31, 1.8, 6, 26, 3.6), BRASS, 0, 49, 0, { rz: -1.9 }); a.p(ball(26.4, 24), 0x6fb0cc, 0, 49, 0); a.stick('globe', 27 * Math.PI, 42, 0, 49, 27, { bend: 27 });
    a.p(cushion(44, 15, 24, 5), 0xc8604a, 66, 20, 2); a.p(cushion(27, 13, 21, 5), 0xa9ccd6, 69, 31, 2); both(s => both(q => a.m(cyl(8, 8, 5, 14), 0x33363a, 66 + s * 13, 13, 2 + q * 12, lay)));
    const b = onWall(L, 0, -440, 306, 36); for (const [x, y, name, c, r] of [[0, 18, 'A', 0xdcbf88, 0.2], [34, 18, 'B', 0xdcbf88, -0.15], [16, 47, 'C', 0xdcbf88, 0.1]]) { b.w(block(28, 28, 28), c, x, y, 0, { ry: r }); b.stick(name, 25, 25, x + Math.sin(r) * 14.4, y, Math.cos(r) * 14.4, { ry: r }); } b.m(ball(17, 16), 0xb98a58, 84, 22, 0); b.m(ball(13, 14), 0xb98a58, 84, 48, 2); both(s => { b.m(ball(5, 9), 0xb98a58, 84 + s * 10, 60, 0); b.m(ball(7, 9), 0xb98a58, 84 + s * 13, 11, 12); b.m(ball(1.6, 6), 0x2a2624, 84 + s * 4.6, 51, 14); }); b.m(ball(6, 10), 0xe4cfa6, 84, 45, 13);
    ['drawA', 'drawB', 'drawC'].forEach((name, i) => { const t = onWall(L, 0, (1 - i) * 112, 470, 2), c = PAINTS[i]; t.stick(name, 92, 129, 0, 0, 1); both(s => { t.w(block(7, 142, 8), c, s * 48, 0, 1); t.w(block(103, 7, 8), c, 0, s * 68, 1); }); if (rich) t.s(rod([[-20, 72, 2], [0, 88, 0], [20, 72, 2]], 0.6, 6, 4), 0x8a8478); });
    const sag = x => 610 - 46 * (1 - ((x + X) % 467 / 233.5 - 1) ** 2), t = onWall(L, 0, 0, 0, 14); t.m(rod(Array.from({ length: 43 }, (_, i) => { const x = -X + i / 42 * 2 * X; return [-x, sag(x), 0]; }), 1.2, 110, 5), 0xe8dec6); for (let i = 0; i < 34; i++) { const x = -X + 24 + i * 41; t.m(profile([[-13, 0], [13, 0], [0, -32]], 1), PAINTS[i % 6], -x, sag(x), 0, { rx: 0.12 * Math.sin(i * 2.3), rz: 0.07 * Math.sin(i) }); }
    for (const [u, name, k] of [[-330, 'paperA', 1], [40, 'drawB', 0.9], [330, 'paperA', 0.9]]) { const p = onWall(L, 2, u, 400, 2), [w, h] = name === 'paperA' ? [150 * k, 106 * k] : [100 * k, 140 * k]; p.stick(name, w, h, 0, 0, 1); both(s => { p.w(block(8, h + 15, 8), OAK, s * (w / 2 + 3), 0, 1); p.w(block(w + 14, 8, 8), OAK, 0, s * (h / 2 + 3), 1); }); }
    // The paper lantern, and the clouds of card that hang about it
    const c = piece(L, 0, H, 160); c.p(cyl(20, 24, 8, 18), WHITE, 0, -5, 0); c.m(cyl(1.4, 1.4, 60, 6), 0x5a5650, 0, -38, 0); const k = rich ? 12 : 7; for (let i = 0; i < k; i++) { const e = (i - (k - 1) / 2) / (k / 2) * 1.36; c.l(hoop(Math.cos(e) * 64, fine ? 6 : 9, 6, 30), 0xefe2c0, 0, -126 + Math.sin(e) * 62, 0, lay); } c.l(ball(56, 20), 0xfff3d2, 0, -126, 0, { sy: 1.04 });
    for (const [x, y, z] of [[-130, -74, 20], [120, -96, -40], [-50, -60, -140]]) { c.m(cyl(0.5, 0.5, -y - 12, 4), 0xcac4b6, x, y / 2, z); for (const [u, v, q] of [[-15, 0, 10], [0, 5, 14], [15, 0, 10]]) c.m(cyl(q, q, 3, 16), 0xf4f0e6, x + u, y + v - 12, z + u * 0.01, lay); }
}
export function buildShell(group, L) { floor(group, L); walls(group, L); const view = windowIn(group, L); doorIn(L); hangings(L); return { dazzle: [view] }; }
