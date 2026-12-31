/**
 * What the attic bedroom looks like (room.js): walls, floor, window and furniture. Every solid of the arena (toybox/places.js) is drawn here by hand
 * and fills what the collision engine tests; what is not a solid lies flat, hangs on a wall or stands in a corner nobody has to fly through.
 *
 *   buildRoom(arena)   → { group, step(s) }: `step` moves what moves, once a simulation step (roomThings.js)
 *
 * Four big meshes: `wood` with a grain, `cloth` with a weave, `gloss` (paint, plastic, tin, china) and the flat pictures. Parts go into those lists
 * by put() and inside(). 1 m is 330 units, so a crayon is 30 long and a toy car 25.
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { groundLevel } from '../../config.js';
import { ball, block, cloth, contactShadows, cushion, cyl, glows, groundShade, inside, mix, noise, put, sheet, stream, surface, tube } from '../../world/roomKit.js';
import { bakeGrain, gores, weave, woodGrain } from './grainKit.js';
import { branch, ceilingBoards, decals, fields, floorboards, rug, wallpaper } from './roomPaint.js';
import { clutter, movingThings } from './roomThings.js';

const TAU = Math.PI * 2, F = groundLevel, X = 450, Z = 650, H = 620, DADO = 130;
const PINE = 0xe9c08a, OAK = 0xd9a566, NUT = 0xa9744a, DARK = 0x7f5233, WHITE = 0xf6f0e2, CREAM = 0xf3e4c4, RED = 0xe0513f, BLUE = 0x4a86cc, YELLOW = 0xf2bd3c, GREEN = 0x5fae62, BRASS = 0xe0b04a, IRON = 0x8f979f;
/** The window in the east wall: its middle, half its width and height. */
export const WINDOW = Object.freeze({ y: 350, z: 80, w: 125, h: 120 });
/** Walls, ceiling, rug and cloth are matt: the cheaper material, as they fill most of the screen. */
const matt = (map, more) => new THREE.MeshLambertMaterial({ map, ...more });
const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// --- The shell ------------------------------------------------------------------------------------------------------------
function shell(group, { wood, gloss, flat }) {
    group.add(sheet(2 * X, 2 * Z, surface(floorboards(), 0.62), 0, 0, 0));
    const paper = matt(wallpaper()), wall = (u0, u1, y0, y1, place) => { // a piece of wall that wears the paper by where it is, so the window's hole does not break the pattern
        const g = new THREE.PlaneGeometry(u1 - u0, y1 - y0), p = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (u0 + u1) / 2 + 1350) / 450, (p.getY(i) + (y0 + y1) / 2 - DADO) / (H - DADO));
        const m = new THREE.Mesh(g, paper); place(m, (u0 + u1) / 2, F + (y0 + y1) / 2); m.receiveShadow = true; group.add(m);
    };
    const west = (m, u, y) => { m.position.set(-X, y, -u); m.rotation.y = Math.PI / 2; }, east = (m, u, y) => { m.position.set(X, y, u); m.rotation.y = -Math.PI / 2; }, W = WINDOW;
    wall(-X, X, DADO, H, (m, u, y) => m.position.set(u, y, -Z)); wall(-X, X, DADO, H, (m, u, y) => { m.position.set(-u, y, Z); m.rotation.y = Math.PI; }); wall(-Z, Z, DADO, H, west);
    wall(-Z, W.z - W.w, DADO, H, east); wall(W.z + W.w, Z, DADO, H, east); wall(W.z - W.w, W.z + W.w, DADO, W.y - W.h, east); wall(W.z - W.w, W.z + W.w, W.y + W.h, H, east);
    // Panelling: narrow boards with a groove between them, a rail over them, a skirting board
    const boards = (n, len, at, ry) => { const step = len / n; for (let i = 0; i < n; i++) { const [x, z] = at(-len / 2 + (i + 0.5) * step); gloss.push(put(block(step - 1.6, DADO, 3), i % 3 ? 0xe6dcc6 : 0xded3ba, x, DADO / 2, z, { ry })); } };
    const back = new THREE.MeshLambertMaterial({ color: 0x8f8068 });
    for (const [len, x, z, ry, n] of [[2 * X, 0, -Z, 0, 24], [2 * X, 0, Z, Math.PI, 24], [2 * Z, -X, 0, Math.PI / 2, 34], [2 * Z, X, 0, -Math.PI / 2, 34]]) {
        group.add(sheet(len, DADO, back, x, DADO / 2, z, { rx: 0, ry }));
        boards(n, len, u => (ry === 0 || ry === Math.PI ? [u, z] : [x, u]), ry);
        const nx = Math.sin(ry), nz = Math.cos(ry), rail = (h, d, y, u = 0, l = len) => gloss.push(put(cushion(l, h, d, 2), WHITE, x + nx * d / 2 + (nz ? u : 0), y, z + nz * d / 2 + (nz ? 0 : u), { ry }));
        rail(9, 7, DADO); rail(4, 4, DADO - 8);
        if (ry === Math.PI) { rail(24, 5, 12, -177, 546); rail(24, 5, 12, 307, 286); } else rail(24, 5, 12); // (a gap where the mouse hole of the story is)
    }
    const ceiling = ceilingBoards(); ceiling.repeat.set(3, 4.4); group.add(sheet(2 * X, 2 * Z, matt(ceiling), 0, H, 0, { rx: Math.PI / 2 }));
    for (let i = -2; i <= 2; i++) { // beams: hewn, not sawn
        const g = new THREE.BoxGeometry(2 * X, 30, 34, 30, 2, 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), a = noise(x * 0.02 + i * 9, p.getY(k) + p.getZ(k)) - 0.5; p.setY(k, p.getY(k) + a * 5); p.setZ(k, p.getZ(k) * (0.92 + 0.16 * noise(x * 0.013, i * 5))); }
        g.computeVertexNormals(); wood.push(put(g, DARK, 0, H - 15, i * 260));
        for (const s of [-1, 1]) gloss.push(put(cushion(5, 34, 40, 1), 0x4a4a50, s * 418, H - 14, i * 260), ...[-9, 9].map(z => put(ball(2.6, 6), 0x6a6a72, s * 418, H - 32, i * 260 + z)));
    }
    // The door in the south wall, with its frame, knob and what hangs beside it
    const d = inside(gloss, 322, 0, -Z); d(cushion(206, 520, 9, 2), 0xdfd5be, 0, 262, 3); for (const s of [-1, 1]) d(cushion(20, 545, 15, 3), WHITE, s * 112, 272, 6); d(cushion(262, 24, 18, 3), WHITE, 0, 546, 7); d(cushion(212, 5, 18, 1), NUT, 0, 2.5, 7);
    for (const s of [-1, 1]) for (const [y, h] of [[92, 132], [262, 150], [430, 130]]) { d(cushion(78, h, 5, 2), 0xc9bfa8, s * 48, y, 7); d(cushion(60, h - 18, 6, 2.6), 0xe6dcc6, s * 48, y, 8.6); }
    const k = inside(gloss, 322, 0, -Z); k(cushion(13, 46, 3, 1.4), BRASS, -88, 262, 9); k(cyl(3, 3, 12, 10), BRASS, -88, 268, 15, { rx: Math.PI / 2 }); k(ball(8, 14), BRASS, -88, 268, 23); k(cyl(2.4, 2.4, 1, 8), 0x2a1c14, -88, 248, 11, { rx: Math.PI / 2 }); for (const y of [90, 440]) k(cyl(3.4, 3.4, 26, 10), BRASS, 104, y, 10);
    flat.push({ name: 'name', at: [322, 372, -Z + 13], w: 104, h: 35, rz: 0.04 }, { name: 'chart', at: [178, 262, -Z + 1.2], w: 52, h: 208 });
}

function windowWall(group, { wood, gloss }) {
    const { y, z, w, h } = WINDOW, n = inside(wood, X, y, z, { ry: -Math.PI / 2 }), t = inside(gloss, X, y, z, { ry: -Math.PI / 2 }); // its x runs along the wall, its z into the room
    for (const s of [-1, 1]) { t(cushion(5, 2 * h, 34, 1), WHITE, s * (w - 2), 0, -17); t(cushion(18, 2 * h + 34, 10, 3), WHITE, s * (w + 8), 0, 4); }
    t(cushion(2 * w, 5, 34, 1), WHITE, 0, h - 2, -17); t(cushion(2 * w + 48, 22, 14, 3), WHITE, 0, h + 10, 6); t(cushion(2 * w + 44, 8, 40, 3), WHITE, 0, -h - 2, 2); t(cushion(2 * w + 20, 14, 6, 2), WHITE, 0, -h - 13, 4);
    for (const s of [-1, 1]) { // two casements of two panes
        for (const u of [6, w - 7]) t(cushion(11, 2 * h - 8, 9, 2), 0xfbf6ea, s * u, 0, -14); for (const v of [-h + 9, h - 9]) t(cushion(w - 8, 11, 9, 2), 0xfbf6ea, s * w / 2, v, -14); t(cushion(w - 16, 6, 7, 2), 0xfbf6ea, s * w / 2, 26, -14);
    }
    const q = inside(gloss, X, y, z, { ry: -Math.PI / 2 }); q(cushion(6, 14, 4, 1.6), BRASS, 0, -8, -8); q(cushion(4, 20, 4, 1.6), BRASS, 0, -16, -5);
    // What stands on the sill: a cactus, a jam jar with a snail shell or two
    q(cyl(11, 8, 17, 18), 0xd07a4c, -82, -h + 10, 6); q(cyl(12, 12, 4, 18), 0xdc8a5a, -82, -h + 18, 6); q(ball(10, 14), 0x5f9a58, -82, -h + 28, 6, { sy: 1.25 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, v = i / 26 * 22 - 6; q(new THREE.ConeGeometry(0.5, 4, 3), 0xf4efd8, -82 + Math.cos(a) * 9.6, -h + 26 + v * 0.7, 6 + Math.sin(a) * 9.6); } q(ball(4, 8), 0xf08aa8, -82, -h + 42, 6);
    for (const [a, c] of [[66, 0xe8c87a], [78, 0xb86a4a], [92, 0xf0dcc0]]) { q(new THREE.TorusGeometry(4, 2.6, 8, 14), c, a, -h + 7, 8, { rx: 1.2 }); q(ball(3.4, 8), c, a + 1, -h + 8, 8); }
    // The radiator under it
    const r = inside(gloss, X - 13, 0, z, { ry: -Math.PI / 2 }); for (let i = 0; i < 15; i++) r(cushion(11, 132, 17, 5), 0xf3eee0, -91 + i * 13, 98, 0); for (const v of [44, 152]) r(cyl(4.4, 4.4, 196, 10), 0xe6dfce, 0, v, 0, { rz: Math.PI / 2 }); r(cyl(3.4, 3.4, 44, 8), 0xe6dfce, 104, 22, 0); r(cyl(8, 8, 9, 12), RED, 104, 44, 0); for (const s of [-1, 1]) r(cushion(7, 34, 12, 2), 0xe6dfce, s * 78, 17, 0);
    // The curtain rail; the curtains move (roomThings.js)
    n(cyl(4, 4, 470, 12), NUT, 0, 148, 22, { rz: Math.PI / 2 }); for (const s of [-1, 1]) { n(ball(9, 12), NUT, s * 238, 148, 22); n(cushion(6, 12, 24, 2), NUT, s * 214, 146, 11); }
    // Outside: far fields, and nearer than they are a branch, so that both move against the frame as the plane flies past
    const far = new THREE.Mesh(new THREE.PlaneGeometry(2300, 1500), new THREE.MeshBasicMaterial({ map: fields(), fog: false })); far.position.set(X + 760, F + y + 40, z); far.rotation.y = -Math.PI / 2; group.add(far);
    const near = new THREE.Mesh(new THREE.PlaneGeometry(270, 270).translate(-135, 0, 0), new THREE.MeshBasicMaterial({ map: branch(), transparent: true, alphaTest: 0.4, fog: false })); near.position.set(X + 130, F + y + 40, z + 210); near.rotation.y = -Math.PI / 2; group.add(near);
       return { near };
}

// --- Furniture --------------------------------------------------------------------------------------------------------------
function bunk({ wood, cloth: fabric, gloss }) {
    for (const x of [-436, -184]) for (const z of [-636, -244]) { wood.push(put(cushion(18, 430, 18, 4), OAK, x, 215, z), put(ball(8, 14), OAK, x, 434, z)); for (const y of [59, 279]) gloss.push(put(cyl(3, 3, 1.4, 10), IRON, x + 9.4, y, z, { rz: Math.PI / 2 })); }
    for (const y of [59, 279]) {
        for (const x of [-440, -180]) wood.push(put(cushion(10, 18, 382, 2.4), PINE, x, y, -440)); for (const z of [-634, -246]) wood.push(put(cushion(236, 18, 10, 2.4), PINE, -310, y, z));
        for (let i = 0; i < 13; i++) wood.push(put(block(250, 5, 17), i % 2 ? PINE : 0xe0b67e, -310, y + 4, -622 + i * 30.3));
    }
    wood.push(put(cushion(10, 13, 260, 3), OAK, -181, 359.5, -500), put(cushion(8, 7, 256, 2), OAK, -181, 344, -500)); for (let i = 0; i < 6; i++) wood.push(put(cushion(7, 60, 12, 2), PINE, -181, 312, -622 + i * 49));
    for (const z of [-294, -256]) wood.push(put(cushion(12, 402, 8, 3), OAK, -174, 201, z)); for (let i = 0; i < 9; i++) wood.push(put(cyl(4.6, 4.6, 36, 12), PINE, -174, 36 + i * 42, -275, { rx: Math.PI / 2 }));
    // Bedding: mattress with its seam, a pillow, a blanket that somebody has thrown back
    const mattress = (y, h, c) => { fabric.push(put(cushion(246, h, 380, 8, 1.5), c, -310, y + h / 2, -440)); for (const v of [4, h - 4]) for (const s of [-1, 1]) fabric.push(put(cyl(1.3, 1.3, 366, 6), WHITE, -310 + s * 122.4, y + v, -440, { rx: Math.PI / 2 })); };
    mattress(68, 26, 0xc4d6e2); mattress(288, 28, 0xf0dcc4);
    const patches = [0x5f9acb, 0xf2c04a, 0xe8705a, 0x6fb06a, 0xf3e6cc, 0x8a6ab0, 0xf09a5a, 0x5ab0a8].map(rgb), blue = [0x4f7fb8, 0x4f7fb8, 0xf0e6d0, 0x6f9fd0, 0xf0e6d0].map(rgb);
    const blanket = (top, low, z0, z1, pick) => fabric.push(cloth(60, 48, (u, v) => { // from the wall across the bed and down over its side
        const across = u * 300, wave = noise(u * 7 + top, v * 9) * 7 + noise(u * 19, v * 17 + top) * 2.4, z = mix(z0, z1, v) + (noise(u * 5 + 3, top) - 0.5) * 34 * (1 - v), hem = v < 0.05 ? 3 : 0;
        if (across < 240) return [-431 + across, top + 1 + wave * (0.35 + 0.65 * Math.abs(v - 0.55)) + hem, z];
        const down = (across - 240) / 60, a = Math.min(1, down * 5); return [-191 + 9 * Math.sin(a * 1.57) + Math.sin(v * 34) * 1.6 * down, top + 2 - a * 3 - down * (top - low) * (0.86 + 0.14 * noise(v * 6, 2)), z];
    }, (u, v) => { const c = pick(u, v), k = 0.84 + 0.2 * noise(u * 13, v * 15); return c.map(q => q * k); }));
    blanket(94, 40, -560, -262, (u, v) => { const i = Math.floor(u * 10), j = Math.floor(v * 10); return (u * 10 % 1 < 0.08 || v * 10 % 1 < 0.09) ? [0.98, 0.94, 0.86] : patches[(i * 5 + j * 3 + (i * j) % 4) % 8]; });
    blanket(316, 284, -536, -258, (u, v) => (v < 0.09 ? [0.98, 0.95, 0.9] : blue[Math.floor(u * 20) % 5]));
    fabric.push(put(cushion(168, 22, 68, 11, 4), WHITE, -310, 327, -590), put(cushion(150, 20, 62, 10, 5), 0xfbe6b4, -318, 103, -594, { rx: 0.1, ry: 0.08 }));
    // Between the decks: a book left open, a torch, a rabbit
    const b = inside(fabric, -384, 99, -330, { ry: 0.7 }); b(ball(9, 12), 0xd8d0cc, 0, 8, 0, { sz: 1.3 }); b(ball(7, 12), 0xe2dbd8, 0, 17, 10); for (const s of [-1, 1]) { b(ball(3, 10), 0xe2dbd8, s * 3.4, 28, 8, { sy: 3, rz: -s * 0.2 }); b(ball(3.4, 8), 0xe2dbd8, s * 6, 3, 12, { sz: 1.6 }); b(ball(1, 6), 0x2a1c1c, s * 2.8, 19, 16.4); }
    const g = inside(gloss, -235, 101, -420, { ry: 1.1 }); g(cyl(3.6, 3.6, 30, 14), RED, 0, 3, 0, { rx: Math.PI / 2 }); g(cyl(6.4, 4, 9, 16), YELLOW, 0, 3, 19, { rx: Math.PI / 2 }); g(cyl(5.8, 5.8, 0.8, 16), 0xfff6d0, 0, 3, 23.6, { rx: Math.PI / 2 });
}

/** Books side by side, their spines towards +z: a row `w` long, at most h high and d deep. */
function books(out, at, w, h, d, seed) {
    const r = stream(seed), C = [0xd9604c, 0x4f86c0, 0xf0c050, 0x68a868, 0xf0e4cc, 0x8a6aa8, 0xe8935a, 0x4a9a96, 0x7a4a3a];
    let x = -w / 2;
    for (let i = 0; x < w / 2 - 6; i++) {
        const t = Math.min(r(7, 14), w / 2 - x), y = h * r(0.76, 0.98), z = d * r(0.8, 0.98), c = C[Math.floor(r(0, 9))], lean = i % 6 === 5 ? 0.06 : 0; if (t < 5) break;
        at(cushion(t - 0.7, y, z, 1.3), c, x + t / 2, y / 2, (d - z) / 2 - 1, { rz: lean }); at(block(t - 2.6, y - 4, z - 2), WHITE, x + t / 2, y / 2 + 0.9, (d - z) / 2 - 2.4, { rz: lean });
        for (const v of i % 2 ? [0.2, 0.82] : [0.7]) at(block(t - 0.5, i % 2 ? 2 : 11, 1), i % 3 ? CREAM : 0x3a2c28, x + t / 2, y * v, d / 2 - 0.9, { rz: lean });
        x += t;
    }
}
function shelf({ wood, gloss, cloth: fabric }) {
    for (const z of [190, 390, 590]) wood.push(put(cushion(120, 438, 14, 2.4), z === 390 ? PINE : OAK, -390, 219, z));
    for (const [y, l, d] of [[0, 412, 118], [140, 412, 118], [280, 412, 118], [426, 416, 122]]) wood.push(put(cushion(d, 14, l, 2.4), OAK, -390, y + 7, 390)); wood.push(put(block(3, 420, 404), 0xdcc9a4, -448, 216, 390));
    const row = (y, z, w, h, seed) => books(gloss, inside(gloss, -410, y, z, { ry: Math.PI / 2 }), w, h, 70, seed); row(14, 250, 90, 100, 31); row(154, 520, 100, 96, 32); row(294, 240, 70, 104, 33);
    // Toys on the other shelves, pushed back against the wall
    const crate = inside(wood, -408, 14, 490); for (const s of [-1, 1]) { for (const y of [10, 28, 46]) crate(block(4, 14, 116), PINE, s * 34, y, 0), crate(block(66, 14, 4), PINE, 0, y, s * 56); for (const q of [-1, 1]) crate(block(6, 56, 6), OAK, s * 30, 28, q * 52); }
    const c = [RED, BLUE, YELLOW, GREEN, 0xf0935a, 0x8a6ab0]; for (let i = 0; i < 16; i++) gloss.push(put(i % 3 ? ball(9 + i % 4 * 2, 12) : cushion(18, 18, 18, 2.4), c[i % 6], -408 + (i * 17 % 48 - 24), 56 + i * 7 % 14, 490 + (i * 31 % 90 - 45), { rx: i, ry: i * 2 }));
    const bot = inside(gloss, -418, 154, 290, { ry: Math.PI / 2 - 0.25 }); bot(cushion(30, 32, 20, 3), 0x9fb6c4, 0, 32, 0); bot(cushion(22, 18, 17, 3), 0xb8ccd6, 0, 58, 0); for (const s of [-1, 1]) { bot(cushion(9, 17, 12, 2), 0x7f97a6, s * 8, 8, 0); bot(cyl(3, 3, 24, 10), 0x7f97a6, s * 19, 34, 3, { rx: 0.5 }); bot(ball(4.5, 10), RED, s * 19, 22, 9); bot(cyl(3.6, 3.6, 2, 14), YELLOW, s * 5, 60, 9, { rx: Math.PI / 2 }); } bot(cyl(0.9, 0.9, 12, 6), IRON, 0, 72, 0); bot(ball(2.8, 8), RED, 0, 79, 0); bot(cushion(18, 11, 2, 1), CREAM, 0, 36, 10.4); for (const [x, k] of [[-5, RED], [0, YELLOW], [5, GREEN]]) bot(ball(1.7, 8), k, x, 36, 11.6);
    const dino = inside(gloss, -414, 294, 505, { ry: Math.PI / 2 + 0.3 }), g = 0x5fa06a; dino(ball(17, 18), g, 0, 30, 0, { sz: 1.5, sy: 0.95 }); dino(tube([[0, 34, 20], [0, 50, 32], [0, 66, 36], [0, 72, 44]], 6.4, 12, 10), g); dino(ball(9, 14), g, 0, 74, 47, { sz: 1.35, sy: 0.85 }); dino(tube([[0, 30, -20], [0, 22, -40], [0, 14, -58]], 5, 10, 8), g); for (const s of [-1, 1]) { dino(ball(1.6, 8), 0x1c1c1c, s * 6, 78, 52); for (const z of [14, -14]) dino(cyl(5.6, 6.6, 24, 12), g, s * 9, 12, z); } for (let i = 0; i < 6; i++) dino(new THREE.ConeGeometry(4, 9, 4), YELLOW, 0, 47 - Math.abs(i - 2.5) * 1.8, 20 - i * 8);
    const jar = inside(gloss, -420, 154, 224); jar(cyl(13, 13, 34, 20), 0xcfe4e6, 0, 17, 0); jar(cyl(14, 14, 7, 20), RED, 0, 37, 0); for (let i = 0; i < 26; i++) { const a = i * 2.4; jar(cyl(3, 3, 1.4, 8), c[i % 6], Math.cos(a) * 12.4, 4 + i, Math.sin(a) * 12.4, { rz: Math.PI / 2, ry: -a, order: 'YXZ' }); }
    for (const [z, k, w] of [[232, 0xc96f4a, 56], [548, 0x6f9ab8, 48]]) { fabric.push(put(cushion(48, 22, w, 2), k, -422, 451, z), put(cushion(52, 7, w + 4, 2), k, -422, 463, z)); }
}

function desk({ wood, gloss, flat, cloth: fabric }) {
    wood.push(put(cushion(470, 18, 180, 4), OAK, 215, 209, 560), put(cushion(18, 200, 170, 3), PINE, -10, 100, 560), put(cushion(24, 200, 170, 3), PINE, 436, 100, 560), put(cushion(150, 140, 154, 2), PINE, 340, 130, 563));
    for (const [y, x] of [[84, 0], [130, 5], [176, 0]]) { wood.push(put(cushion(140, 41, 10, 3), y === 130 ? 0xe88a6a : [0x7fb4c8, 0xf0cc6a][y > 100 ? 1 : 0], 340, y, 484 - x)); gloss.push(put(ball(6, 12), WHITE, 340, y, 477 - x), put(cyl(3, 4, 5, 10), IRON, 340, y, 480 - x, { rx: Math.PI / 2 })); }
    fabric.push(put(cushion(26, 7, 15, 3), 0xf0e6d0, 372, 153, 478, { rx: 0.3 })); // a sock that did not go back in
    books(gloss, inside(gloss, 392, 218, 600, { ry: Math.PI }), 84, 70, 60, 41);
    [[0xe0705a, 0, 0.08], [0x5a94c4, 7, -0.12], [0xf2d06a, 14, 0.05]].forEach(([c, y, a]) => gloss.push(put(cushion(66, 6.6, 50, 1.4), c, 386, 291.6 + y, 600, { ry: a }), put(block(64, 5, 49), WHITE, 387.6, 291.6 + y, 599, { ry: a })));
    // The plant: a clay pot, long leaves that bend over
    gloss.push(put(new THREE.LatheGeometry([[0, 0], [16, 0], [20.5, 40], [22, 40], [22, 52], [19, 52], [18, 44], [0, 44]].map(p => new THREE.Vector2(...p)), 24), 0xd07a4c, 60, 218, 610));
    for (let i = 0; i < 17; i++) { const a = i * 2.4, l = 34 + i * 7 % 22, up = 44 + i * 11 % 26; fabric.push(cloth(2, 7, (u, v) => { const w = (u - 0.5) * 9 * Math.sin(0.25 + v * 2.85), q = 5 + l * v; return [60 + Math.cos(a) * q - Math.sin(a) * w, 260 + up * Math.sin(v * 2.3) + Math.abs(u - 0.5) * 3, 610 + Math.sin(a) * q + Math.cos(a) * w]; }, (u, v) => { const k = 0.75 + 0.35 * v; return u > 0.3 && u < 0.7 ? [0.62 * k, 0.8 * k, 0.4 * k] : [0.2 * k, 0.52 * k, 0.24 * k]; })); }
    // Homework: a cutting mat, drawings, a mug of pencils, scissors, a ruler, crayons
    flat.push({ name: 'mat', at: [240, 218.6, 540], w: 126, h: 84, rx: -Math.PI / 2, ry: Math.PI + 0.06 }, { name: 'homework', at: [214, 219.2, 536], w: 52, h: 65, rx: -Math.PI / 2, ry: Math.PI - 0.16 }, { name: 'draw1', at: [130, 218.6, 540], w: 76, h: 57, rx: -Math.PI / 2, ry: Math.PI + 0.3 }, { name: 'draw7', at: [306, 218.8, 512], w: 70, h: 52, rx: -Math.PI / 2, ry: Math.PI - 0.35 }, { name: 'envelope', at: [110, 218.9, 582], w: 48, h: 34, rx: -Math.PI / 2, ry: Math.PI - 0.2 });
    const mug = inside(gloss, 128, 218, 626); mug(cyl(11, 10, 27, 20), BLUE, 0, 13.5, 0); mug(new THREE.TorusGeometry(7, 1.8, 8, 16, Math.PI), BLUE, 11, 14, 0, { rz: -Math.PI / 2 }); mug(cyl(9.6, 9.6, 1, 20), 0x2c3a50, 0, 26.6, 0); for (let i = 0; i < 9; i++) { const a = i * 2.4, k = [YELLOW, RED, GREEN, 0xf0935a, 0x8a6ab0][i % 5], t = { rx: Math.sin(a) * 0.2, rz: -Math.cos(a) * 0.2 }; mug(cyl(1.4, 1.4, 34, 6), k, Math.cos(a) * 7, 30, Math.sin(a) * 7, t); mug(new THREE.ConeGeometry(1.4, 5, 6), 0xf0d8a8, Math.cos(a) * 11, 48.6, Math.sin(a) * 11, t); }
    wood.push(put(cushion(66, 1, 8, 0.4), 0xf4dc9a, 246, 219.8, 500, { ry: 0.12 })); const s = inside(gloss, 172, 219.6, 512, { ry: 0.9 }); for (const q of [-1, 1]) { s(cushion(3.4, 0.8, 24, 0.4), 0xc8d0d8, q * 2, 0.4, 12, { ry: -q * 0.14 }); s(new THREE.TorusGeometry(4.6, 1.4, 6, 14), RED, q * 5.4, 0.8, -5, { rx: Math.PI / 2 }); }
    for (let i = 0; i < 6; i++) crayon(gloss, 60 + i * 9 + i % 2 * 5, 219.6, 510 + i * 17 % 26, i * 1.1, i);
    // Over it on the wall: a cork board with drawings, notes and pins
    const cx = 215, cy = 420, face = Z - 5; for (const q of [-1, 1]) { wood.push(put(cushion(286, 10, 9, 2.4), OAK, cx, cy + q * 72, Z - 5), put(cushion(10, 154, 9, 2.4), OAK, cx + q * 138, cy, Z - 5)); }
    flat.push({ name: 'cork', at: [cx, cy, Z - 3], w: 270, h: 138, ry: Math.PI }); [['draw0', 86, 26, -0.06], ['draw3', 4, 30, 0.05], ['draw4', -78, 22, -0.08], ['draw6', 48, -34, 0.07], ['draw5', -38, -36, -0.04], ['note', -106, -34, 0.12], ['note', 108, -38, -0.1]].forEach(([name, dx, dy, rz], i) => { const small = name === 'note'; flat.push({ name, at: [cx + dx, cy + dy, face + 0.6 - i * 0.12], w: small ? 27 : 70, h: small ? 27 : 52, ry: Math.PI, rz }); gloss.push(put(ball(2.4, 8), [RED, YELLOW, BLUE, GREEN][i % 4], cx + dx, cy + dy + (small ? 10 : 22), face - 2.6)); });
}
/** A wax crayon in its paper, lying at height y. */
export function crayon(out, x, y, z, ry, i) { const c = [RED, YELLOW, BLUE, GREEN, 0xf0862e, 0x8a5aa6, 0x7a4a2a, 0xf08aa8][i % 8], at = inside(out, x, y + 1.5, z, { ry }); at(cyl(1.6, 1.6, 23, 8), c, 0, 0, 0, { rx: Math.PI / 2 }); at(cyl(0.5, 1.4, 4, 8), c, 0, 0, 13.4, { rx: Math.PI / 2 }); for (const z of [-8, 8]) at(cyl(1.72, 1.72, 1, 8), 0x2a2420, 0, 0, z, { rx: Math.PI / 2 }); }

// --- Toys that are solid ------------------------------------------------------------------------------------------------------
function blocks({ gloss, flat }) {
    let n = 0;
    const cube = (x, y, z, w, h, d, c, ry = 0) => { // painted wood, a picture let into each side that shows
        gloss.push(put(cushion(w, h, d, 4), c, x, y + h / 2, z, { ry })); const cos = Math.cos(ry), sin = Math.sin(ry), q = Math.min(w, h) - 9;
        [[0, d / 2, 0], [0, -d / 2, Math.PI], [w / 2, 0, Math.PI / 2], [-w / 2, 0, -Math.PI / 2]].forEach(([a, b, turn]) => flat.push({ name: `cube${n++ * 5 % 16}`, at: [x + a * cos + b * sin, y + h / 2, z - a * sin + b * cos], w: q, h: q, ry: ry + turn })); return q;
    };
    const top = (x, y, z, q, ry = 0) => flat.push({ name: `cube${n++ * 5 % 16}`, at: [x, y, z], w: q, h: q, rx: -Math.PI / 2, ry });
    for (const [x, colors] of [[-92, [RED, YELLOW, RED]], [92, [BLUE, GREEN, BLUE]]]) colors.forEach((c, i) => cube(x, i * 50, 40, 60, 50, 60, c));
    gloss.push(put(cushion(250, 44, 60, 4), YELLOW, 0, 172, 40)); for (const s of [-1, 1]) { flat.push({ name: 'wall', at: [0, 172, 40 + s * 30], w: 238, h: 36, ry: s < 0 ? Math.PI : 0 }); flat.push({ name: `cube${3 + s}`, at: [s * 125, 172, 40], w: 34, h: 34, ry: s * Math.PI / 2 }); }
    cube(0, 194, 40, 70, 70, 60, GREEN, 0.35); top(0, 264, 40, 50, 0.35);
    cube(210, 0, -40, 70, 50, 70, GREEN); top(210, 50, -40, 54); cube(280, 0, -40, 70, 50, 70, YELLOW); cube(280, 50, -40, 70, 50, 70, RED); top(280, 100, -40, 54, 1.57); [BLUE, RED, YELLOW].forEach((c, i) => cube(350, i * 50, -40, 70, 50, 70, c)); top(350, 150, -40, 54);
    // The shoe box without ends: grey board inside, printed paper outside, a label
    const BOARD = 0xcdb088; for (const s of [-1, 1]) { gloss.push(put(block(9, 129, 189), BOARD, s * 65, 65, -330)); gloss.push(put(block(3, 130, 190), 0xd9704e, s * 70.5, 65, -330)); flat.push({ name: 'stripe', at: [s * 72.1, 74, -330], w: 176, h: 44, ry: s * Math.PI / 2 }); }
    gloss.push(put(block(143, 9, 189), BOARD, 0, 135, -330)); gloss.push(put(block(144, 3, 190), 0xe07c58, 0, 140.5, -330)); flat.push({ name: 'stripe', at: [0, 142.2, -330], w: 150, h: 38, rx: -Math.PI / 2, ry: 1.57 }, { name: 'label', at: [72.2, 34, -278], w: 38, h: 38, ry: Math.PI / 2 });
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) gloss.push(put(block(5, 4, 1.2), i % 2 ? 0xb08a58 : 0xe6cfa8, s * 65, 4 + i * 5.8, -424.8)); // the corrugation at its edge
    for (const [name, s, z, y, rz] of [['draw3', 1, -372, 80, 0.06], ['draw4', 1, -284, 62, -0.08], ['draw1', -1, -368, 66, -0.05], ['draw7', -1, -282, 82, 0.07]]) flat.push({ name, at: [s * 60.2, y, z], w: 64, h: 48, ry: -s * Math.PI / 2, rz }); // somebody has made a gallery of it
}
function teddy({ cloth: fabric, gloss, glow }) {
    const FUR = 0xd6a873, PALE = 0xf0d8ac, PAW = 0xe6c493, plush = (r, n) => { const g = ball(r, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 0.4 + 40, p.getY(i) * 0.4 + p.getZ(i) * 0.3) - 0.6) * 0.045; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
    const t = inside(fabric, -330, 0, 60, { ry: 0.32 }), q = inside(gloss, -330, 0, 60, { ry: 0.32 });
    t(plush(58, 30), FUR, 0, 52, 0); t(plush(44, 24), PALE, 0, 48, 19, { sz: 0.94 }); t(plush(40, 28), FUR, 0, 132, 0); t(plush(19, 18), PALE, 0, 122, 28, { sy: 0.82 });
    for (const s of [-1, 1]) {
        t(plush(15, 16), FUR, s * 30, 162, -2, { sz: 0.55 }); t(plush(10, 14), PALE, s * 30, 162, 4, { sz: 0.5 });
        t(plush(24, 18), FUR, s * 38, 22, 42, { sz: 1.5, ry: s * 0.3 }); t(cyl(16, 16, 3, 20), PALE, s * 47, 22, 78, { rx: Math.PI / 2 }); for (let i = 0; i < 4; i++) t(ball(i ? 3.6 : 7, 8), PAW, s * 47 + (i ? (i - 2) * 9 : 0), i ? 32 : 18, 79.4, { sz: 0.3 });
        t(plush(17, 16), FUR, s * 56, 72, 16, { sy: 1.75, rz: s * 0.5, rx: -0.5 });
        q(ball(4.6, 12), 0x1c1410, s * 13, 138, 36.6); q(ball(1.5, 6), 0xffffff, s * 13 + 1.6, 140, 40.6);
    }
    q(ball(6, 12), 0x3a221a, 0, 129, 45.6, { sy: 0.75 }); t(cyl(0.9, 0.9, 10, 6), 0x5a3626, 0, 120, 45.4); for (const s of [-1, 1]) t(tube([[0, 115, 45], [s * 5, 112, 44], [s * 9, 114, 42]], 0.9, 8, 5), 0x5a3626);
    for (let i = 0; i < 5; i++) t(cyl(0.7, 0.7, 7, 5), 0x9a4a3a, 24 + i * 3, 151 - i * 0.6, 13, { rz: 0.5 }); for (let i = 0; i < 9; i++) t(cyl(0.7, 0.7, 7, 5), 0x9a6a3e, 0, 22 + i * 8, 61 - Math.abs(i - 3.6) * 2.3, { rz: 1.57 }); // his ear was sewn on again; the seam of his belly
    // The night watch: nightcap, tie, a torch
    t(cyl(33, 36, 12, 26), WHITE, 0, 158, -7, { rx: -0.16 }); t(cyl(16, 33, 24, 24), 0x5f8ac8, 2, 175, -9, { rz: -0.12, rx: -0.1 }); t(cyl(7, 16, 24, 18), 0x5f8ac8, 13, 191, -10, { rz: -0.95 }); t(cyl(3, 7.4, 26, 14), 0x5f8ac8, 34, 189, -10, { rz: -2.1 }); t(plush(8, 12), WHITE, 45, 178, -9);
    t(new THREE.TorusGeometry(31, 5, 8, 26), 0x4f7fc0, 0, 98, 4, { rx: Math.PI / 2 }); t(profile([[-6, 0], [6, 0], [10, -36], [0, -46], [-10, -36]], 3, 1), 0x4f7fc0, 0, 95, 45, { rx: -0.24 });
    q(cyl(5, 5, 34, 14), YELLOW, 64, 48, 62, { rx: 1.45 }); q(cyl(9, 5.6, 12, 16), RED, 64, 50, 84, { rx: 1.45 }); q(cyl(8, 8, 1, 16), 0xfff8d8, 64, 50.6, 90.4, { rx: 1.45 });
    glow.push({ at: [-222, 1.8, 170], w: 130, h: 90, color: 0xffe6a0, k: 0.3, rx: -Math.PI / 2, ry: 0.9 });
}
function drumAndBall({ gloss, wood }) {
    const at = inside(gloss, -200, 0, 560); at(cyl(50.5, 50.5, 72, 40), 0xdc4c3c, 0, 37, 0); for (const y of [5, 69]) { at(cyl(52.6, 52.6, 9, 40), YELLOW, 0, y, 0); at(new THREE.TorusGeometry(52.4, 1.6, 8, 40), BRASS, 0, y + 4.4, 0, { rx: Math.PI / 2 }); } at(cyl(49, 49, 1.6, 40), 0xfaf0da, 0, 74.4, 0); at(cyl(24, 24, 0.6, 30), 0xf0dfba, 0, 75.3, 0);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 0.5) / 12 * TAU, c = (i + 1) / 12 * TAU, p = (q, y) => [Math.sin(q) * 52.4, y, Math.cos(q) * 52.4]; at(tube([p(a, 10), p(b, 64)], 1.2, 2, 5), WHITE); at(tube([p(b, 64), p(c, 10)], 1.2, 2, 5), WHITE); at(ball(3, 8), BLUE, Math.sin(b) * 52, 38, Math.cos(b) * 52); }
    for (const [x, z, ry] of [[-128, 520, 0.5], [-132, 498, 0.8]]) { const s = inside(wood, x, 3, z, { ry }); s(cyl(1.7, 2.5, 74, 10), PINE, 0, 0, 0, { rx: Math.PI / 2 }); s(ball(4.4, 10), PINE, 0, 0.6, -39); }
    // A rubber ball in six stripes, a cap at each pole
    const g = gores(ball(46, 44), (x, y, z) => (Math.abs(y) > 41 ? WHITE : [RED, WHITE, BLUE, WHITE, YELLOW, WHITE][Math.floor((Math.atan2(z, x) / TAU + 1) * 6) % 6])); inside(gloss, 330, 46, 250, { rx: 0.5, ry: 0.4, rz: 0.4 })(g, null);
}

/** What hangs on the walls. */
function walls({ wood, gloss, flat, cloth: fabric }) {
    flat.push({ name: 'world', at: [-40, 385, -Z + 1.4], w: 252, h: 168, rz: 0.012 }, { name: 'space', at: [-X + 1.4, 385, 108], w: 134, h: 134, ry: Math.PI / 2, rz: -0.02 }, { name: 'plan', at: [-170, 400, Z - 1.4], w: 210, h: 147, ry: Math.PI, rz: 0.015 }, { name: 'dino', at: [X - 1.4, 390, -330], w: 150, h: 175, ry: -Math.PI / 2, rz: 0.02 });
    [['draw2', -500, 420, 0.06], ['draw5', -592, 400, -0.05], ['draw6', -540, 342, 0.03]].forEach(([name, z, y, rz]) => { flat.push({ name, at: [X - 1.4, y, z], w: 76, h: 57, ry: -Math.PI / 2, rz }); for (const s of [-1, 1]) fabric.push(put(block(0.8, 7, 14), 0xf4e2a0, X - 2, y + 28, z + s * 32, { rx: s * 0.7 })); });
    for (const [x, y, z] of [[-152, 460, -Z], [72, 463, -Z]]) gloss.push(put(ball(2.6, 8), RED, x, y, z + 2)); // drawing pins
    // The blackboard on the west wall
    const b = inside(wood, -X, 330, -94, { ry: Math.PI / 2 }); for (const s of [-1, 1]) { b(cushion(250, 11, 9, 2.4), OAK, 0, s * 80, 4); b(cushion(11, 170, 9, 2.4), OAK, s * 120, 0, 4); } b(cushion(250, 5, 17, 1.6), OAK, 0, -88, 8); flat.push({ name: 'board', at: [-X + 2, 330, -94], w: 232, h: 154, ry: Math.PI / 2 }); const ch = inside(gloss, -X, 330, -94, { ry: Math.PI / 2 }); [WHITE, 0xffd98a, 0xffb8c8, 0x9ad0ff].forEach((c, i) => ch(cyl(1.6, 1.6, 11 + i * 2, 8), c, -60 + i * 18, -84, 10, { rz: Math.PI / 2, ry: i * 0.2 })); ch(cushion(30, 9, 11, 2), 0x6a7a8a, 66, -81, 9);
    // Hooks beside the door with a raincoat and a satchel
    const h = inside(wood, 88, 0, -Z), k = inside(fabric, 88, 0, -Z), m = inside(gloss, 88, 0, -Z); h(cushion(96, 13, 6, 2), OAK, 0, 262, 3); for (const x of [-34, 0, 34]) { m(tube([[x, 262, 5], [x, 258, 14], [x, 264, 17]], 1.7, 8, 6), BRASS); }
    k(profile([[-13, 0], [13, 0], [22, -22], [27, -96], [-27, -96], [-22, -22]], 9, 3), 0xf6cf4a, -30, 252, 12); for (const s of [-1, 1]) k(cushion(12, 66, 11, 5), 0xf0c43c, -30 + s * 25, 204, 13, { rz: s * 0.16 }); k(ball(12, 14), 0xf0c43c, -30, 252, 13, { sy: 0.7 }); for (let i = 0; i < 4; i++) m(cyl(2, 2, 1.4, 10), 0x3a5a8a, -30, 236 - i * 20, 20.4, { rx: Math.PI / 2 });
    k(cushion(46, 50, 20, 7, 2), 0x4f86b8, 34, 212, 13); k(cushion(48, 26, 22, 7, 2), RED, 34, 228, 13); k(tube([[24, 236, 14], [34, 262, 12], [44, 236, 14]], 2.2, 12, 6), 0x3a5a7a); for (const s of [-1, 1]) m(cushion(6, 8, 2, 1), BRASS, 34 + s * 12, 214, 24.6);
    // Bunting along the north wall, a kite on the east one
    const rope = [], sag = x => 560 - 40 * (1 - ((x + 440) % 440 / 220 - 1) ** 2); for (let i = 0; i <= 40; i++) rope.push([-440 + i * 22, sag(-440 + i * 21.99), Z - 9]); fabric.push(put(tube(rope, 1.2, 80, 5), CREAM, 0, 0, 0)); const C = [RED, YELLOW, BLUE, GREEN, 0xf0935a, WHITE]; for (let i = 0; i < 24; i++) { const x = -420 + i * 36.5; fabric.push(put(profile([[-14, 0], [14, 0], [0, -33]], 0.8), C[i % 6], x, sag(x), Z - 9, { rz: Math.sin(i * 3) * 0.05, rx: 0.06 })); }
    const kite = inside(fabric, X - 6, 400, 440, { ry: -Math.PI / 2, rz: 0.28 }), pane = (p, c) => kite(profile(p, 1.4), c); pane([[0, 78], [-48, 12], [0, 12]], RED); pane([[0, 78], [0, 12], [48, 12]], YELLOW); pane([[-48, 12], [0, -84], [0, 12]], YELLOW); pane([[48, 12], [0, 12], [0, -84]], RED); kite(cyl(1.4, 1.4, 160, 6), PINE, 0, -3, 2); kite(cyl(1.4, 1.4, 94, 6), PINE, 0, 12, 2, { rz: Math.PI / 2 });
    const tail = Array.from({ length: 12 }, (_, i) => [Math.sin(i * 0.9) * 13, -84 - i * 11, 1]); kite(tube(tail, 0.9, 40, 5), CREAM); for (let i = 1; i < 11; i += 2) for (const s of [-1, 1]) kite(new THREE.ConeGeometry(5, 11, 4), C[i % 5], tail[i][0] + s * 5.5, tail[i][1], 2, { rz: s * Math.PI / 2 });
}

export function buildRoom(arena) {
    const group = new THREE.Group(), out = { wood: [], cloth: [], gloss: [], flat: [], glow: [] };
    group.name = 'toybox:room';
    shell(group, out); const { near } = windowWall(group, out); bunk(out); shelf(out); desk(out); blocks(out); teddy(out); drumAndBall(out); walls(out); clutter(out);
    // The rug: a thin edge, tassels round it
    const [rx, rz] = [20, 196], mat = new THREE.Mesh(new THREE.CircleGeometry(208, 72), matt(rug(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); group.add(mat); mat.position.set(rx, F + 1.8, rz); mat.rotation.x = -Math.PI / 2; mat.receiveShadow = true;
    out.cloth.push(put(cyl(208.5, 210, 1.7, 72), 0xd8c49a, rx, 0.85, rz)); for (let i = 0; i < 110; i++) { const a = i / 110 * TAU; out.cloth.push(put(new THREE.BoxGeometry(2.6, 0.9, 11), i % 2 ? CREAM : 0xe2cfa4, rx + Math.sin(a) * 214, 0.6, rz + Math.cos(a) * 214, { ry: a + Math.sin(i * 5) * 0.16 })); }
    const look = (parts, size, material) => { const m = new THREE.Mesh(groundShade(bakeGrain(parts, size), 60, 0.72), material); m.castShadow = m.receiveShadow = true; group.add(m); };
    look(out.wood, 150, kitMaterial({ flatShading: false, metalness: 0, roughness: 0.55, map: woodGrain() })); look(out.cloth, 42, matt(weave(), { vertexColors: true, side: THREE.DoubleSide }));
    const gloss = new THREE.Mesh(groundShade(bake(out.gloss), 60, 0.72), kitMaterial({ flatShading: false, roughness: 0.32, metalness: 0.02 })); gloss.castShadow = gloss.receiveShadow = true;
    const moving = movingThings(group, out, near);
    group.add(gloss, decals(out.flat), contactShadows(arena.solids), glows(out.glow));
    return { group, step: moving };
}
