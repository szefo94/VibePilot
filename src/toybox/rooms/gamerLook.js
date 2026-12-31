/**
 * The gamer's bedroom as it is drawn (gamer.js): the shell of the room, what hangs on it and the town outside. What stands and lies in it is in
 * gamerThings.js.
 *
 *   buildGamerRoom(arena, map)   → { group, blades, step(s) }
 *
 * Parts are collected in lists, each list one mesh: wood (a grain), fabric (a weave, both sides), gloss (plastic and varnish that mirror the strips
 * of light), lights (unlit), flat (pictures, gamerPaint.js decals), rgb (unlit, their colours run: gamerThings.js running). The strips' light on walls
 * and floor is in the colours of those sheets' corners, so it costs no drawing over.
 */
import { kitMaterial, bake, part } from '../../core/meshkit.js';
import { groundLevel } from '../../config.js';
import { bladesMesh, drawBed, drawChair, drawDesk, drawLamp } from '../../world/bedroom/furniture.js';
import { belongings } from '../../world/bedroom/look.js';
import { ball, block, cloth, contactShadows, cushion, cyl, glows, groundShade, inside, noise, put, stream, tube } from '../../world/roomKit.js';
import { bakeGrain, weave, woodGrain } from './grainKit.js';
import { carpet, ceilingSky, city, decals, floorboards, reflections, wallpaper } from './gamerPaint.js';
import { clutter, extras, movingThings } from './gamerThings.js';

const F = groundLevel, X = 412.5, Z = 825, H = 825;
const PINK = 0xff3d9a, CYAN = 0x2fe0ff, AMBER = 0xffb648;
const WHITE = 0xf3f1ea, BLACK = 0x17181e, SLATE = 0x4f5f98, NAVY = 0x3a4678, BACK = 0x2f3a66, WALNUT = 0x9a6a4c, OAK = 0xa87a50, STEEL = 0x9aa1ae;
/** The hole in the south wall: its middle, half its width, from the floor its foot and its top. */
const WINDOW = { x: -75, w: 160, y0: 358, y1: 646 };
/** Where the furniture's lists change hands: the colours of its wood and of its cloth and leather (world/bedroom/furniture.js). */
const WOOD = new Set([0xa87a50, 0xb08257, 0xa27349, 0xad7e53, 0x7a5138, 0x8d6143, 0x5e3d2a, 0xb98d62]), SOFT = new Set([0x41434f, 0x4a4c5a, 0x5d6f92, 0x566788, 0x3f4b66, 0xdfe2ee]);

// --- Sheets -----------------------------------------------------------------------------------------------------------------
const _c = new THREE.Color(), pink = new THREE.Color(PINK), cyan = new THREE.Color(CYAN);
/** The strip's colour at z: pink in the south, cyan in the north. */
const strip = z => _c.copy(pink).lerp(cyan, Math.min(1, Math.max(0, z / (2 * Z) + 0.5)));
const near = (d, reach) => Math.exp(-Math.max(0, d) / reach);
/** Rectangles that share a material, lit in their corners: add(w, h, nu, nv, [x, y, z], { rx, ry }, tile, colour(x, y, z) → [r, g, b]). */
function sheets() {
    const pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Euler();
    return {
        add(w, h, nu, nv, [x, y, z], { rx = 0, ry = 0 }, tile, colour) {
            e.set(rx, ry, 0, 'YXZ'); n.set(0, 0, 1).applyEuler(e);
            for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
                v.set(((i + a) / nu - 0.5) * w, ((j + b) / nv - 0.5) * h, 0).applyEuler(e); const px = x + v.x, py = y + v.y, pz = z + v.z;
                pos.push(px, F + py, pz); nor.push(n.x, n.y, n.z); col.push(...colour(px, py, pz));
                if (Math.abs(n.y) > 0.5) uv.push(px / tile[0] + 0.5, -pz / tile[1] + 0.5); else uv.push((Math.abs(n.x) > 0.5 ? -pz * n.x : px * n.z) / tile[0], py / tile[1]);
            }
        },
        mesh(material) {
            const g = new THREE.BufferGeometry(); for (const [k, a, q] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, q));
            material.vertexColors = true; const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
        },
    };
}
const matt = (map, more = {}) => new THREE.MeshLambertMaterial({ map, ...more });

function shell(group) {
    const walls = sheets(), floor = sheets(), top = sheets(), rug = sheets();
    const lit = (x, y, z) => { // a wall: dark in the corners and at the skirting, washed by the strips above
        const edge = Math.min(X - Math.abs(x) < 1 ? Z - Math.abs(z) : X - Math.abs(x), 400), k = (0.62 + 0.38 * Math.min(1, edge / 130)) * (0.7 + 0.3 * Math.min(1, y / 260)), c = strip(z), g = 1.5 * near(H - 16 - y, 74) + 0.3 * near(H - 16 - y, 230);
        return [k * 0.94 + c.r * g, k * 0.94 + c.g * g, k + c.b * g];
    };
    const T = [300, 300];
    for (const s of [-1, 1]) walls.add(2 * Z, H, 16, 14, [s * X, H / 2, 0], { ry: -s * Math.PI / 2 }, T, lit);
    walls.add(2 * X, H, 8, 14, [0, H / 2, Z], { ry: Math.PI }, T, lit);
    const { x, w, y0, y1 } = WINDOW, l = x - w, r = x + w; // the south wall, round the window
    for (const [a, b, c, d] of [[-X, l, 0, H], [r, X, 0, H], [l, r, 0, y0], [l, r, y1, H]]) walls.add(b - a, d - c, 4, Math.ceil((d - c) / 60), [(a + b) / 2, (c + d) / 2, -Z], {}, T, lit);
    const paper = matt(wallpaper()); group.add(walls.mesh(paper));
    // Floor: the furniture's and the walls' darkness on it, pink light from under the bed, violet from under the desk, the strips' far shine
    const pool = (x, z, x0, x1, z0, z1, reach) => near(Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), reach);
    const ground = (x, y, z) => {
        const e = Math.min(X - Math.abs(x), Z - Math.abs(z)), k = (0.55 + 0.45 * Math.min(1, e / 110)) * (1 - 0.45 * pool(x, z, -412, 248, -825, -380, 40)) * (1 - 0.25 * pool(x, z, -215, 215, 640, 825, 50)), c = strip(z), g = 0.2 * near(e, 60), b = 0.75 * pool(x, z, -400, 236, -800, -384, 44) * (1 - 0.6 * pool(x, z, -380, 210, -810, -420, 8)), d = 0.5 * pool(x, z, -190, 190, 640, 800, 60), warm = 0.3 * near(Math.hypot(x, z), 220);
        return [k + c.r * g + 0.9 * b + 0.3 * d + warm, k + c.g * g + 0.12 * b + 0.14 * d + warm * 0.7, k * 1.05 + c.b * g + 1.5 * b + 1.5 * d + warm * 0.5];
    };
    floor.add(2 * X, 2 * Z, 22, 44, [0, 0, 0], { rx: -Math.PI / 2 }, [825, 825], ground);
    group.add(floor.mesh(matt(floorboards())));
    rug.add(560, 620, 10, 11, [-20, 0.8, 90], { rx: -Math.PI / 2 }, [560, 620], (x, y, z) => ground(x, y, z).map(q => q * 1.02)); // (its picture is centred on the rug below)
    const pile = carpet(); pile.wrapS = pile.wrapT = THREE.RepeatWrapping; pile.offset.set(20 / 560, 90 / 620);
    group.add(rug.mesh(matt(pile, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
    top.add(2 * X, 2 * Z, 10, 20, [0, H, 0], { rx: Math.PI / 2 }, [825, 825], (x, y, z) => { const e = Math.min(X - Math.abs(x), Z - Math.abs(z)), c = strip(z), g = 1.1 * near(e, 60), warm = 0.9 * near(Math.hypot(x, z), 130); return [0.9 + c.r * g + warm, 0.9 + c.g * g + warm * 0.66, 0.95 + c.b * g + warm * 0.36]; });
    group.add(top.mesh(matt(ceilingSky())));
}

/** Panelling to the height of a desk, a rail with a line of light, a cornice for the strips; slats of walnut behind the desk; the door. */
function joinery({ wood, gloss, lights, rgb, flat, fabric }) {
    const run = (from, to, place, skip = () => false) => { // panels side by side along a wall
        const n = Math.round((to - from) / 112), w = (to - from) / n;
        for (let i = 0; i < n; i++) { const m = from + (i + 0.5) * w; if (skip(m)) continue; place(block(w - 16, 238, 3.4), NAVY, m, 168, 1.6); place(block(w - 34, 218, 2), SLATE, m, 168, 3); }
        place(new THREE.BoxGeometry(to - from, 306, 1.2), BACK, (from + to) / 2, 153, 0.7);
        place(block(to - from, 30, 7), 0xd8d2ee, (from + to) / 2, 15, 3); place(block(to - from, 3, 9), 0xb6aed8, (from + to) / 2, 31, 4);
        place(block(to - from, 22, 6), 0xd8d2ee, (from + to) / 2, 318, 3); place(block(to - from, 4, 9), 0xb6aed8, (from + to) / 2, 306, 4);
    };
    const on = (list, at, ry) => inside(list, ...at, { ry }), west = on(gloss, [-X, 0, 0], Math.PI / 2), east = on(gloss, [X, 0, 0], -Math.PI / 2), south = on(gloss, [0, 0, -Z], 0), north = on(gloss, [0, 0, Z], Math.PI);
    run(-Z, Z, west); run(-404, Z, east, m => Math.abs(m - 20) < 74); run(-Z, -716, east); run(-X, X, south); run(-X, -262, north); run(262, X, north);
    const line = (ry, at, from, to, color) => inside(lights, ...at, { ry })(new THREE.BoxGeometry(to - from, 2.4, 2.4), color, (from + to) / 2, 331, 3);
    line(Math.PI / 2, [-X, 0, 0], -Z, Z, CYAN); line(-Math.PI / 2, [X, 0, 0], -404, Z, CYAN); line(0, [0, 0, -Z], -X, X, PINK); line(Math.PI, [0, 0, Z], -X, -262, CYAN); line(Math.PI, [0, 0, Z], 262, X, CYAN);
    // The cornice, and the strip of light behind its lip
    for (const [p, len] of [[west, 2 * Z], [east, 2 * Z], [south, 2 * X], [north, 2 * X]]) { p(block(len, 10, 16), 0x6d64ac, 0, H - 34, 8); p(block(len, 16, 4), 0x7d74bc, 0, H - 28, 17); }
    for (let i = 0; i < 40; i++) { const z = -Z + (i + 0.5) * 2 * Z / 40; for (const s of [-1, 1]) rgb.push({ kind: 'strip', u: z / Z, part: put(new THREE.BoxGeometry(5, 5, 2 * Z / 40), WHITE, s * (X - 7), H - 25, z) }); }
    for (let i = 0; i < 20; i++) { const x = -X + (i + 0.5) * 2 * X / 20; for (const s of [-1, 1]) rgb.push({ kind: 'strip', u: s, part: put(new THREE.BoxGeometry(2 * X / 20, 5, 5), WHITE, x, H - 25, s * (Z - 7)) }); }
    // Behind the desk: dark felt and slats of walnut from floor to ceiling between two bars of light
    gloss.push(put(block(524, H - 40, 2), 0x1c1a26, 0, H / 2 - 20, Z - 1.4)); for (let i = 0; i < 33; i++) wood.push(put(new THREE.BoxGeometry(10, H - 40, 6), i % 5 === 2 ? 0x8c5e42 : WALNUT, -256 + i * 16, H / 2 - 20, Z - 5));
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) rgb.push({ kind: 'bar', u: i / 16, part: put(new THREE.BoxGeometry(5, (H - 60) / 16, 5), WHITE, s * 266, 20 + (i + 0.5) * (H - 60) / 16, Z - 6) });
    // Six-sided panels of light over the monitor, in a loose cluster
    const R = 33, dx = R * 1.5 + 1.5, dy = R * Math.sqrt(3) + 1.8;
    for (const [q, r] of [[-3, 0], [-2, 0], [-2, 1], [-1, 1], [-1, 2], [0, 1], [0, 2], [1, 1], [1, 0], [2, 1], [2, 2], [3, 1], [3, 0], [-4, 1]]) {
        const x = q * dx, y = 566 + (r + (q % 2 ? 0.5 : 0)) * dy; gloss.push(put(cyl(R, R, 7, 6), WHITE, x, y, Z - 11, { rx: Math.PI / 2 }));
        const g = new THREE.CylinderGeometry(R - 2.6, R - 2.6, 1.4, 6); rgb.push({ kind: 'hex', u: q * 0.13 + r * 0.21, part: put(g, WHITE, x, y, Z - 15.4, { rx: Math.PI / 2 }) });
    }
    // The door: a frame, a leaf with four fields, a handle, light from the landing under it; a warning sign and a hooded jumper on a hook
    const d = inside(gloss, X, 0, -560, { ry: -Math.PI / 2 }), dc = inside(fabric, X, 0, -560, { ry: -Math.PI / 2 });
    for (const s of [-1, 1]) { d(block(20, 624, 14), 0xd8d2ee, s * 141, 312, 5); d(block(8, 610, 18), 0xb6aed8, s * 134, 306, 6); } d(block(320, 24, 16), 0xd8d2ee, 0, 624, 6); d(block(260, 604, 8), 0x8d84c8, 0, 306, 4);
    for (const x of [-60, 60]) for (const [y, h] of [[452, 250], [160, 210]]) { d(cushion(96, h, 4, 2), 0x766cb4, x, y, 8); d(cushion(78, h - 18, 4, 2), 0x9a92d2, x, y, 9); }
    d(cushion(17, 50, 4, 2), STEEL, -112, 300, 10); d(cyl(4, 4, 12, 12), STEEL, -112, 312, 14, { rx: Math.PI / 2 }); d(cushion(40, 7, 6, 3), STEEL, -96, 312, 19); d(cyl(3.4, 3.4, 1.4, 10), BLACK, -112, 286, 12.4, { rx: Math.PI / 2 });
    inside(lights, X, 0, -560, { ry: -Math.PI / 2 })(new THREE.BoxGeometry(250, 3, 2), 0xffd9a0, 0, 2, 9); flat.push({ name: 'sign', at: [X - 12.6, 470, -620], w: 74, h: 74, ry: -Math.PI / 2, rz: 0.05 });
    const hood = 0xd8485a; d(cushion(14, 20, 6, 2), STEEL, 58, 540, 10); d(tube([[58, 540, 13], [58, 530, 20], [58, 526, 14]], 1.8, 8, 6), STEEL);
    dc(cloth(16, 14, (u, v) => { const a = u * 2 - 1, w = 47 + v * 5 - 26 * (1 - v) ** 18; return [58 + a * w, 508 - v * 150 - Math.abs(a) * 26 * (1 - v) - F, 12 + 7 * (1 - a * a) + 2.4 * Math.sin(u * 15 + v * 3) * v]; }, (u, v) => { _c.set(v > 0.93 ? 0xa8323f : hood).multiplyScalar(0.72 + 0.28 * (0.5 + 0.5 * Math.sin(u * 15 + v * 3))); return [_c.r, _c.g, _c.b]; }).geo, hood);
    for (const s of [-1, 1]) { dc(cushion(22, 126, 10, 5), hood, 58 + s * 49, 418, 17, { rz: s * 0.12 }); dc(cushion(23, 13, 11, 5), 0xa8323f, 58 + s * 57, 354, 17, { rz: s * 0.12 }); dc(tube([[58 + s * 7, 500, 21], [58 + s * 8, 480, 22], [58 + s * 10, 462, 21]], 1.1, 8, 5), WHITE); } dc(new THREE.TorusGeometry(16, 7, 8, 20), hood, 58, 510, 13, { sy: 1.1, sz: 0.6 }); dc(cushion(56, 30, 5, 3), 0xc23c4e, 58, 396, 20);
    // Light switch by the door, sockets
    for (const [x, y, z, ry] of [[X, 330 + 24, -380, -1], [X, 60, 250, -1], [-X, 60, 420, 1], [-X, 60, -330, 1]]) { const p = inside(gloss, x, y, z, { ry: ry * Math.PI / 2 }); p(cushion(26, 26, 4, 2), WHITE, 0, 0, y > 100 ? 7 : 4); if (y > 100) p(cushion(11, 16, 4, 1.4), 0xd8d4e4, 0, 0, 9, { rx: 0.16 }); else { p(cyl(9, 9, 2, 20), 0xd8d4e4, 0, 0, 6, { rx: Math.PI / 2 }); for (const s of [-1, 1]) p(cyl(1.4, 1.4, 2.6, 8), BLACK, s * 4, 0, 6.2, { rx: Math.PI / 2 }); } }
}

/** Frames, pins and tape: what hangs on the walls over the rail. */
function hangings({ flat, wood, gloss, fabric, lights }) {
    const half = Math.PI / 2;
    const poster = (name, side, y, z, w, h, frame) => {
        const at = inside(gloss, side * X, y, z, { ry: -side * half }), off = frame ? 5.4 : 1.6; flat.push({ name, at: [side * (X - off), y, z], w, h, ry: -side * half, rz: frame ? 0 : 0.012 * side });
        if (frame) { at(block(w + 4, h + 4, 3), BLACK, 0, 0, 3); for (const s of [-1, 1]) { at(block(8, h + 16, 9), frame, s * (w / 2 + 4), 0, 4.5); at(block(w + 16, 8, 9), frame, 0, s * (h / 2 + 4), 4.5); } }
        else for (const a of [-1, 1]) for (const b of [-1, 1]) at(new THREE.BoxGeometry(26, 9, 0.6), 0xe8e0b8, a * (w / 2 - 3), b * (h / 2 - 3), 2, { rz: -a * b * 0.75 });
    };
    poster('sun', -1, 464, 500, 158, 221, BLACK); poster('invader', -1, 462, 300, 150, 210, 0); poster('pilot', -1, 464, -218, 158, 221, 0xe8e2d6); poster('level', -1, 500, -560, 400, 111, 0);
    poster('film', 1, 466, 344, 166, 232, 0); poster('ace', 1, 466, 140, 158, 221, OAK);
    // A pin board: photographs, a ticket, a calendar beside it
    const z0 = -170, b = inside(wood, X, 470, z0, { ry: -half }); for (const s of [-1, 1]) { b(block(10, 172, 10), OAK, s * 126, 0, 5); b(block(262, 10, 10), OAK, 0, s * 86, 5); } flat.push({ name: 'cork', at: [X - 3, 470, z0], w: 244, h: 164, ry: -half });
    const pin = (name, dx, dy, w, h, rz, k) => { flat.push({ name, at: [X - 5 - Math.abs(rz) * 6, 470 + dy, z0 + dx], w, h, ry: -half, rz }); gloss.push(put(ball(3, 8), k, X - 7, 470 + dy + h / 2 - 5, z0 + dx)); };
    pin('photo0', -84, 38, 72, 55, 0.08, 0xd8352f); pin('photo1', -6, 44, 72, 55, -0.05, 0x2f6fd8); pin('photo2', 76, 34, 72, 55, 0.06, 0xf0b92e); pin('photo3', -78, -36, 72, 55, -0.09, 0x3aa655); pin('ticket', 2, -22, 62, 35, 0.14, 0xd8352f); pin('note', 84, -36, 44, 44, -0.07, PINK); pin('page', 20, -60, 62, 40, -0.03, 0x2f6fd8);
    flat.push({ name: 'calendar', at: [X - 2, 440, -348], w: 84, h: 105, ry: -half }); gloss.push(put(ball(2.6, 8), STEEL, X - 3, 490, -348));
    // North wall: left of the desk three cartridges in a frame, right of it a board of pegs with controllers and cables
    const f = inside(gloss, -338, 470, Z, { ry: Math.PI }); f(block(120, 160, 4), 0x15161c, 0, 0, 2); for (const s of [-1, 1]) { f(block(8, 172, 14), OAK, s * 62, 0, 7); f(block(132, 8, 14), OAK, 0, s * 84, 7); }
    for (let i = 0; i < 4; i++) { const x = i % 2 ? 28 : -28, y = i > 1 ? -36 : 36; f(cushion(42, 50, 7, 2), [0x565a6c, 0x6a5a7c, 0x4a6470, 0x7a5a50][i], x, y, 7); f(block(32, 6, 6), 0xd8b04a, x, y - 27, 6); flat.push({ name: `label${i}`, at: [-338 - x, 470 + y + 5, Z - 11.2], w: 32, h: 32, ry: Math.PI }); }
    const g = inside(gloss, 338, 470, Z, { ry: Math.PI }), gc = inside(fabric, 338, 470, Z, { ry: Math.PI }); g(block(130, 176, 5), 0xe4e0ee, 0, 0, 2.5); for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) g(new THREE.CircleGeometry(1.7, 6), 0x55506c, (i - 4) * 14, (j - 6) * 13, 5.3);
    for (const [x, y, k, rz] of [[-26, 44, 0x2f6fd8, 0.1], [30, 52, 0xf3f1ea, -0.12]]) { const at = (geo, c, dx, dy, dz) => g(geo, c, x + dx, y + dy, dz, { rz }); at(cushion(42, 22, 9, 4), k, 0, 0, 12); for (const s of [-1, 1]) at(cushion(13, 28, 10, 5), k, s * 17, -9, 12); for (const s of [-1, 1]) at(cyl(3.6, 3, 4, 12).rotateX(half), BLACK, s * 8, -5, 17); at(new THREE.BoxGeometry(9, 3, 1.4), BLACK, -14, 3, 17); at(new THREE.BoxGeometry(3, 9, 1.4), BLACK, -14, 3, 17); for (const [a, b, c] of [[0, 3.6, 0x9dff5a], [3.6, 0, 0xd8352f], [0, -3.6, CYAN], [-3.6, 0, PINK]]) at(cyl(1.6, 1.6, 1.8, 8).rotateX(half), c, 14 + a, 3 + b, 17); }
    for (const [x, k, l] of [[-36, 0x2a2c38, 1], [-6, 0xd8485a, 0.8], [26, CYAN, 0.9]]) for (let i = 0; i < 3; i++) gc(new THREE.TorusGeometry(11 + i * 1.4, 1.3, 5, 22), k, x, -34 - i * 3, 9 + i * 1.6, { sy: 1.7 * l }), g(cyl(1.6, 1.6, 14, 8), STEEL, x, -12 * l, 9, { rx: half });
    // Curtains drawn back from the window, in long folds; the rod
    for (const s of [-1, 1]) fabric.push(cloth(40, 8, (u, v) => { const w = 104 - 16 * Math.sin(Math.min(1, v * 1.25) * Math.PI), fold = Math.sin(u * 36) * (4.4 + 2 * v) + noise(u * 7, v * 2 + s) * 3; return [WINDOW.x + s * (WINDOW.w - 6 + u * w), 676 - v * 322, -Z + 13 + fold * 0.72]; }, (u, v) => { const k = 0.66 + 0.34 * Math.sin(u * 36 + 0.5); _c.set(v > 0.94 ? 0x3fd0e0 : 0x7452b8).multiplyScalar(0.55 + 0.45 * k); return [_c.r, _c.g, _c.b]; }));
    gloss.push(put(cyl(4, 4, 590, 12), STEEL, WINDOW.x, 684, -Z + 14, { rz: half })); for (const s of [-1, 1]) { gloss.push(put(ball(8, 14), STEEL, WINDOW.x + s * 298, 684, -Z + 14)); for (let i = 0; i < 9; i++) gloss.push(put(new THREE.TorusGeometry(6.4, 1.1, 6, 14), 0xc9ced8, WINDOW.x + s * (160 + i * 12.4), 682, -Z + 14, { ry: half })); }
    // The window: a deep reveal, a frame with a cross, a sill with a cactus and a tin robot
    const { x, w, y0, y1 } = WINDOW, h = y1 - y0, m = (y0 + y1) / 2; for (const s of [-1, 1]) gloss.push(put(block(12, h + 16, 34), 0xe4e0ee, x + s * (w + 2), m, -Z - 12), put(block(9, h, 8), WHITE, x + s * (w - 6), m, -Z - 16)); gloss.push(put(block(w * 2 + 16, 12, 34), 0xe4e0ee, x, y1 + 2, -Z - 12), put(block(w * 2 + 40, 9, 48), WHITE, x, y0 - 3, -Z - 4), put(block(9, h, 8), WHITE, x, m, -Z - 16), put(block(w * 2, 8, 8), WHITE, x, y0 + h * 0.62, -Z - 16), put(block(w * 2, 9, 8), WHITE, x, y0 + 8, -Z - 16), put(block(w * 2, 9, 8), WHITE, x, y1 - 7, -Z - 16));
    gloss.push(put(cyl(9, 7, 13, 16), 0xd8703a, x - 96, y0 + 8, -Z + 2), put(cyl(10, 10, 3, 16), 0xe08048, x - 96, y0 + 14, -Z + 2)); fabric.push(put(ball(8, 12), 0x4f9a5a, x - 96, y0 + 26, -Z + 2, { sy: 1.5 }), put(ball(4.4, 10), 0x5fae68, x - 87, y0 + 28, -Z + 2, { sy: 1.4 }), put(ball(3, 8), PINK, x - 96, y0 + 39, -Z + 2));
    const t = inside(gloss, x + 104, y0 + 2, -Z + 4, { ry: -0.4 }); t(cushion(17, 18, 11, 2), 0x3fa0b8, 0, 19, 0); t(cushion(14, 12, 11, 2), 0xc9ced8, 0, 35, 0); t(cyl(0.7, 0.7, 8, 5), STEEL, 0, 44, 0); t(ball(2, 8), 0xd8352f, 0, 49, 0); for (const s of [-1, 1]) { t(cushion(6, 11, 8, 1.6), 0x4a4e60, s * 5, 5.4, 0); t(cushion(4, 15, 5, 1.8), 0xc9ced8, s * 11.4, 19, 1); inside(lights, x + 104, y0 + 2, -Z + 4, { ry: -0.4 })(ball(1.9, 8), AMBER, s * 3.4, 36, 5.6); }
}

/** Behind the window: the far town as a picture, the near houses as blocks, so that they pass one another as the plane flies by. */
function outside(group) {
    const view = city(); view.colorSpace = THREE.NoColorSpace; // its own light, as painted: the picture would come out too dark
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1500, 875), new THREE.MeshBasicMaterial({ map: view, fog: false })); far.position.set(WINDOW.x, F + 700, -Z - 640); group.add(far);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(1500, 700), new THREE.MeshBasicMaterial({ color: 0x1a1632, fog: false })); low.position.set(WINDOW.x, F - 85, -Z - 639); group.add(low);
    const r = stream(91), out = [], blink = [];
    for (const [x, w, h, z, k] of [[-520, 150, 430, -420, 0x1c1838], [-345, 120, 500, -330, 0x241d44], [-215, 105, 372, -260, 0x181530], [-60, 130, 425, -380, 0x1f1a3c], [70, 110, 360, -280, 0x1a1632], [205, 130, 520, -350, 0x221c42], [370, 150, 410, -400, 0x1c1838]]) {
        const c = z - Z, box = new THREE.BoxGeometry(w, 900, 60); out.push(part(box, k, { x, y: F + h - 450, z: c })); out.push(part(new THREE.BoxGeometry(w + 8, 8, 66), 0x2e2754, { x, y: F + h, z: c }));
        for (let y = h - 26; y > 210; y -= 27) for (let q = -w / 2 + 14; q < w / 2 - 8; q += 21) if (r() < 0.5) out.push(part(new THREE.PlaneGeometry(10, 15), r() < 0.78 ? [0xffd27a, 0xf0a850, 0xffe6b0][Math.floor(r(0, 3))] : 0x7fd0f0, { x: x + q, y: F + y, z: c + 30.6 }));
        if (h > 480) { out.push(part(new THREE.CylinderGeometry(1, 1.6, 60, 5), 0x3a3260, { x, y: F + h + 30, z: c })); blink.push(part(new THREE.SphereGeometry(3.4, 8, 6), 0xff4030, { x, y: F + h + 62, z: c })); } else if (h < 400) { out.push(part(new THREE.CylinderGeometry(15, 15, 26, 10), 0x3a3050, { x: x - 20, y: F + h + 24, z: c }), part(new THREE.ConeGeometry(18, 13, 10), 0x4a3c62, { x: x - 20, y: F + h + 43, z: c })); }
    }
    const lit = more => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...more }), lamps = new THREE.Mesh(bake(blink), lit()); group.add(new THREE.Mesh(bake(out), lit()), lamps);
    const plane = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); group.add(plane); // an airliner going over
    return t => { lamps.visible = t % 1.8 < 1; plane.position.set(WINDOW.x - 620 + t * 34 % 1240, F + 690 - (t * 34 % 1240) * 0.03, -Z - 600); plane.scale.setScalar(t % 1.2 < 0.16 ? 1.5 : 0.55); };
}

/** A baked geometry in two thirds of the memory: directions as bytes, colours as half words, four of each, as graphics cards like them. */
function slim(geo) {
    const pack = (name, Kind, one, last) => { const a = geo.attributes[name], out = new Kind(a.count * 4).fill(last); for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.max(-one, Math.min(one, a.array[i * 3 + k] * one))); geo.setAttribute(name, new THREE.BufferAttribute(out, 4, true)); };
    pack('normal', Int8Array, 127, 0); pack('color', Uint16Array, 65535, 65535);
    return geo;
}

export function buildGamerRoom(arena, map) {
    const group = new THREE.Group(), out = { wood: [], fabric: [], gloss: [], lights: [], glow: [], flat: [], rgb: [], fans: [] }; group.name = 'toybox:gamer';
    shell(group); joinery(out); hangings(out);
    // The furniture and the toys of the Bedroom, each part into the list of its stuff
    const kept = { parts: [], cloth: out.fabric, lights: out.lights, glow: [], fans: out.fans }, plain = { ...arena, solids: arena.solids.filter(s => !s.color && !/^(curtain|toy\.car|toy\.ball\.b)$/.test(s.id)) };
    drawDesk(arena, kept); drawChair(arena, kept); drawBed(arena, kept); drawLamp(arena, kept); belongings(plain, kept.parts, out.lights, kept.glow, stream(81));
    for (const o of kept.parts) (WOOD.has(o.color) ? out.wood : SOFT.has(o.color) ? out.fabric : out.gloss).push(o);
    out.glow.push(...kept.glow.filter(g => g.rx === undefined || Math.abs(g.at[1]) > 100)); // the light on the floor is in the floor's own colours
    extras(group, out, map); clutter(out);
    const steps = [outside(group), movingThings(group, out, arena)];
    const add = (geo, material, cast = true) => { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
    add(slim(groundShade(bakeGrain(out.wood, 130), 60, 0.72)), kitMaterial({ map: woodGrain(), roughness: 0.55, metalness: 0, flatShading: false }));
    add(slim(groundShade(bakeGrain(out.fabric, 23), 60, 0.72)), new THREE.MeshLambertMaterial({ map: weave(), vertexColors: true, side: THREE.DoubleSide }));
    add(slim(groundShade(bake(out.gloss), 60, 0.72)), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x38353e, shininess: 40, envMap: reflections(), combine: THREE.AddOperation, reflectivity: 0.16 }));
    group.add(new THREE.Mesh(bake(out.lights), new THREE.MeshBasicMaterial({ vertexColors: true })), decals(out.flat), contactShadows(arena.solids), glows(out.glow));
    const blades = new THREE.Mesh(bladesMesh(arena.fan), kitMaterial({ emissive: 0x1c120c, flatShading: false })); blades.position.set(...arena.fan.c); blades.castShadow = true; group.add(blades);
    let t = 0; const step = s => { t += s; for (const f of steps) f(t); }; step(0);
    return { group, blades, step };
}
