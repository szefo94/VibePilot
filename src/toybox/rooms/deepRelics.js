/**
 * What sank into the deep and stayed there: big things to lose one's way among, and small ones to find by lamplight. None of it is solid. How many small
 * things there are follows the graphics level.
 *
 *   relics(L)   puts them into the lists of deepLook.js, by what they are made of
 *   CLOCK       where the grandfather clock stands: its pendulum still swings (deepThings.js)
 * Every y is measured from the bottom. Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { inside, noise, put, stream } from '../../world/roomKit.js';
import { CORAL, TAU, ball, barnacles, both, cone, cushion, cyl, dome, lathe, level, ringOf, rough, star, taper, tinted, torus, tube } from './deepKit.js';
import { DEEP } from './deepMap.js';
import { stuck } from './lookKit.js';

const WHITE = 0xf0eee4, RED = 0xc93f38, BRASS = 0xd2a24a, STEEL = 0x98a6ae, DARK = 0x2a3038, WOOD = 0x8a6446, WOOD2 = 0x6a4a34, RUST = 0xa05c36, MOSS = 0x5d7f48, flat = { rx: Math.PI / 2 };
export const CLOCK = Object.freeze({ at: [-690, 0, -250], turn: { ry: 1.1, rz: 0.16 } });

function big(L) {
    // The ribs of a comb as big as a whale
    let t = inside(L.grit, -600, -6, -430, { ry: 0.5 }); const bone = new THREE.Color(), old = (x, y, z) => bone.set(0xe8dfc2).multiplyScalar(0.72 + 0.42 * noise(x / 20 + 3, y / 24 + z / 20));
    t(tinted(rough(cushion(250, 26, 14, 6), 0.05, 0.05, 3), old), null, 0, 128, -50); t(tube([[-112, 133, -42], [0, 135, -42], [112, 133, -42]], 1.6, 8, 5), 0xb09a6a); for (const s of both(q => q)) for (const k of [0, 1, 2]) t(torus(5 - k * 1.4, 1, 5, 14), 0xb09a6a, s * (98 - k * 13), 127, -42.6);
    for (let i = 0; i < 9; i++) { const broken = i === 6; t(tinted(taper([[-112 + i * 28, 128, -50], [-112 + i * 28, 122, 14], [-112 + i * 28, 70, 58], ...(broken ? [] : [[-112 + i * 28, 0, 66]])], u => 6.4 - (broken ? 1 : 3) * u * u, 16, 9), old), null); }
    t(taper([[60, 9, 92], [70, 7, 130], [76, 7, 160]], u => 5 - 2 * u, 6, 8), 0xd8cfae);

    // A grandfather clock that has not noticed
    const at = [...CLOCK.at, CLOCK.turn]; t = inside(L.plank, ...at); t(cushion(68, 12, 46, 3), WOOD2, 0, 6, 0); t(cushion(60, 32, 40, 4), WOOD, 0, 26, 0); t(cushion(44, 20, 2, 1), WOOD2, 0, 27, 20.4);
    for (const s of both(q => q)) { t(cushion(7, 126, 34, 2), WOOD, s * 21.4, 104, 0); t(cyl(2.6, 2.6, 110, 9), WOOD2, s * 24, 100, 18); t(ball(4, 9), BRASS, s * 30, 236, 12); t(cyl(3, 3, 48, 9), WOOD2, s * 31, 197, 20); } t(cushion(40, 126, 3, 1), 0x3a2c22, 0, 104, -14); for (const y of [44, 166]) t(cushion(50, 8, 36, 2), WOOD, 0, y, 0); t(cushion(68, 62, 40, 4), WOOD2, 0, 197, 0); t(cushion(74, 6, 46, 2), WOOD, 0, 166, 0); t(cushion(76, 6, 48, 2), WOOD, 0, 229, 0); t(profile([[-38, 0], [38, 0], [30, 14], [14, 15], [8, 26], [0, 30], [-8, 26], [-14, 15], [-30, 14]], 40, 2), WOOD2, 0, 231, 0);
    const i = inside(L.iron, ...at); i(torus(27, 2.2, 7, 30), BRASS, 0, 198, 21); i(cushion(2.4, 21, 1.4, 0.6), DARK, 0, 207, 23.6); i(cushion(3, 14, 1.4, 0.6), DARK, 5, 194, 23.2, { rz: 1 }); i(ball(2, 8), BRASS, 0, 198, 24); for (const [x, y] of [[-9, 92], [12, 76]]) { i(cyl(3.6, 3.6, 24, 10), BRASS, x, y, -4); i(cyl(0.5, 0.5, 60, 4), STEEL, x, y + 40, -4); } stuck(L.flat, ...at)('dial', 52, 52, 0, 198, 20.6);

    // A doll's house: two rooms, and the roof with a window in it
    const home = [640, 0, 170, { ry: -0.6 }], f = stuck(L.flat, ...home), g = inside(L.glaze, ...home), m = inside(L.iron, ...home); t = inside(L.plank, ...home);
    for (const s of both(q => q)) for (const q of both(k => k)) t(cyl(5, 6, 32, 9), WOOD2, s * 62, 16, q * 42); for (let k = 0; k < 6; k++) t(cushion(150, 7, 17.6, 1.4), k % 2 ? WOOD : 0x946c4c, 0, 34, -45 + k * 18); for (const s of both(q => q)) { g(cushion(6, 110, 108, 2), 0xe0a0ac, s * 72, 90, 0); g(cushion(7.4, 110, 5, 1.6), WHITE, s * 72, 90, 54); f('wallpaper', 104, 100, s * 68.6, 92, -1, { ry: -s * Math.PI / 2 }); }
    g(cushion(150, 110, 6, 2), 0xe0a4b0, 0, 90, -54); f('wallpaper', 138, 104, 0, 92, -50.6); g(profile([[-84, 0], [84, 0], [0, 56]], 114, 2), 0xeac0c6, 0, 146, 0); for (const s of both(q => q)) for (let k = 0; k < 6; k++) { const u = (k + 0.5) / 6, n = level().many > 0.5 ? 9 : 5; for (let q = 0; q < n; q++) g(cushion(19, 3.2, 124 / n - 1.4, 1.2), [0x4a6a9a, 0x567aa8, 0x40608c][(k * 2 + q * 5) % 3], s * (92 - u * 92), 147 + u * 64, -62 + (q + 0.5) * 124 / n, { rz: -s * 0.56 }); } g(cushion(10, 7, 126, 3), 0xc04438, 0, 212, 0);
    g(torus(13, 2.6, 6, 22), WHITE, 0, 170, 60); g(cushion(24, 2, 2, 0.6), WHITE, 0, 170, 61); g(cushion(2, 24, 2, 0.6), WHITE, 0, 170, 61); inside(L.glow, ...home)(new THREE.CircleGeometry(12, 16), 0xe8b45a, 0, 170, 60); g(cushion(20, 34, 18, 2), 0xb0604a, 46, 196, -22); g(cushion(24, 5, 22, 2), 0xd8d0c0, 46, 214, -22);
    f('rug', 74, 50, 14, 38, 10, { rx: -Math.PI / 2 }); f('portrait', 24, 28, 10, 104, -50); g(cushion(34, 8, 22, 3), WHITE, -44, 48, -34); g(cushion(34, 22, 4, 2), 0xb07a4a, -44, 50, -47); g(cushion(33, 5, 18, 2.4), 0x6a8ac0, -43, 54, -33); g(cushion(10, 5, 15, 2.4), WHITE, -56, 56, -33); // bed, table laid for two, a lamp
    t(cyl(13, 13, 2.4, 18), WOOD, 22, 56, -6); t(cyl(2, 3, 18, 8), WOOD2, 22, 46, -6); g(lathe([[0, 0], [5, 1], [4.4, 7], [3.8, 7], [0, 2]], 12), 0xe8e0f0, 22, 57.2, -8); for (const s of both(q => q)) { t(cushion(10, 2, 10, 0.8), WOOD2, 22 + s * 20, 47, -6); t(cushion(1.8, 24, 10, 0.8), WOOD2, 22 + s * 25, 50, -6); } m(cyl(1.4, 1.4, 42, 7), BRASS, 50, 58, -34); m(lathe([[0, 3], [8, 0]], 12), BRASS, 50, 37.5, -34); g(lathe([[6, 12], [14, 0]], 16), 0xe8c060, 50, 78, -34); inside(L.glow, ...home)(ball(4, 8), 0xffcf78, 50, 80, -34);

    // A tin tub, and the anchor of something far too big for a pond
    t = inside(L.iron, -440, 0, 270, { ry: 0.4, rz: 0.1 }); t(lathe([[0, 6], [62, 6], [70, 25], [78, 44], [82, 46], [84, 48], [81, 50], [76, 46], [60, 3], [0, 3]], 36), 0xb4c0c4); for (const y of [16, 34]) t(torus(64 + (y - 6) * 0.42, 1.5, 5, 36), 0x90a0a6, 0, y, 0, flat); for (const s of both(q => q)) t(torus(12, 2.6, 7, 16, Math.PI), STEEL, s * 80, 40, 0, { ry: Math.PI / 2, rx: Math.PI });
    t = inside(L.iron, -150, 0, 640, { rz: 0.7, ry: 0.5 }); const red = (x, y, z) => bone.set(RUST).multiplyScalar(0.7 + 0.6 * noise(x / 12, y / 14 + z / 12)); t(tinted(taper([[0, 0, 0], [0, 84, 0], [0, 168, 0]], u => 12 - 4 * u, 8, 12), red), null); t(tinted(taper([[-78, 60, 0], [-52, 12, 0], [0, -4, 0], [52, 12, 0], [78, 60, 0]], u => 5 + 7 * Math.sin(u * Math.PI), 24, 12), red), null); for (const s of both(q => q)) t(tinted(profile([[-16, 0], [16, 0], [0, 40]], 8, 2), red), null, s * 76, 44, 0, { rz: s * 0.5 }); t(torus(18, 5, 8, 24), RUST, 0, 184, 0); t(cyl(6, 6, 96, 10), RUST, 0, 156, 0, flat); for (const s of both(q => q)) t(ball(9, 10), RUST, 0, 156, s * 50); for (let k = 0; k < 9; k++) t(torus(10, 3.2, 6, 12), 0x8a5234, 12 + k * 13, 196 - k * k * 2.3, 0, { rz: 1.1 + k * 0.2, sy: 1.3, rx: k % 2 ? 1.5 : 0 });
    barnacles(L.grit, 26, k => [-150 + (k * 7) % 50 - 50, 6 + (k * 5) % 30, 640 + (k * 11) % 30 - 10, { rx: k, rz: k * 0.7 }]);

    // Two signs, one of them too late
    t = inside(L.plank, 120, 0, 420, { ry: 0.3, rz: -0.14 }); t(cyl(4, 4.6, 74, 9), WOOD, 0, 37, 0); t(cushion(56, 42, 4, 1.6), 0x9a7a58, 0, 72, 4); stuck(L.flat, 120, 0, 420, { ry: 0.3, rz: -0.14 })('swim', 53, 39, 0, 72, 6.4);
    t = inside(L.plank, -250, 0, 130, { ry: -0.5, rz: 0.2 }); t(cushion(96, 50, 54, 4), WOOD, 0, 20, 0); for (const k of [-34, 0, 34]) inside(L.iron, -250, 0, 130, { ry: -0.5, rz: 0.2 })(cushion(7, 52, 57, 2), 0x8a6a34, k, 20, 0); t(taper([[-48, 46, -27], [0, 47, -27], [48, 46, -27]], () => 3, 4, 6), WOOD2); t(profile(Array.from({ length: 9 }, (_, k) => [Math.cos(k / 8 * Math.PI) * 28, Math.sin(k / 8 * Math.PI) * 20]), 96, 2).rotateY(Math.PI / 2), 0x94684a, 0, 62, -44, { rx: -1.1 });
    const coins = inside(L.iron, -250, 0, 130, { ry: -0.5, rz: 0.2 }), r = stream(41); for (let k = 0; k < 12 + 26 * level().many; k++) coins(cyl(5, 5, 1.6, 10), k % 6 ? 0xf0c850 : 0xd8dce0, r(-40, 40), 46 + r(0, 5), r(-20, 22), { rx: r(-0.6, 0.6), rz: r(-0.6, 0.6) }); stuck(L.flat, -250, 0, 130, { ry: -0.5, rz: 0.2 })('map', 30, 22, 10, 53, 12, { rx: -1.35, rz: 0.3 });
}

/** Small things, each about its own foot. */
const SMALL = {
    teapot(L, ...at) { const t = inside(L.glaze, ...at), c = 0xe8ecf0, body = 0x4f86b4; t(lathe([[0, 0], [11, 0], [17, 9], [16, 18], [9, 25], [0, 26]], 20), body); t(torus(16.8, 1, 5, 24), c, 0, 12, 0, flat); t(lathe([[10, 25], [8, 28], [2, 30], [2.6, 34], [0, 35]], 14), c); t(taper([[14, 9, 0], [24, 14, 0], [29, 25, 0]], u => 4 - 2 * u, 8, 8), body); t(torus(8, 1.8, 6, 14, 3.6), c, -17, 14, 0, { rz: 1.4 }); },
    cup(L, ...at) { const t = inside(L.glaze, ...at); t(lathe([[0, 0], [5, 0], [9, 12], [8, 12], [4, 2], [0, 2]], 16), 0xe8c8d0); t(torus(4, 1.1, 5, 12, 3.6), 0xe8c8d0, 8, 6.6, 0, { rz: -1.8 }); },
    fork(L, ...at) { const t = inside(L.iron, ...at); t(taper([[-34, 2, 0], [0, 5, 0], [22, 3, 0]], u => 3 - 1.6 * u, 8, 7), 0xc8d0d4, 0, 0, 0, { sy: 0.5 }); t(cushion(12, 2, 16, 1), 0xc8d0d4, 27, 3, 0); for (const z of [-6, -2, 2, 6]) t(taper([[32, 3, z], [44, 2, z], [54, 4, z]], u => 1.4 - 0.8 * u, 4, 5), 0xc8d0d4); },
    key(L, ...at) { const t = inside(L.iron, ...at); t(torus(9, 2.4, 6, 18), BRASS, 0, 3, 0, flat); t(cyl(2, 2, 32, 8), BRASS, 24, 3, 0, { rz: Math.PI / 2 }); for (const x of [31, 37]) t(cushion(3.4, 3, 9, 0.8), BRASS, x, 3, 5); },
    dice(L, ...at) { const t = inside(L.glaze, ...at); t(cushion(17, 17, 17, 3), WHITE, 0, 8, 0, { rz: 0.16 }); for (const [x, y, z] of [[0, 17, 0], [-4, 12, 8.7], [4, 4, 8.7], [8.7, 12, 3], [8.9, 8, 0], [8.7, 4, -3]]) t(dome(1.9, 7), RED, x, y, z, { rx: z > 8 ? Math.PI / 2 : 0, rz: x > 8 ? -Math.PI / 2 : 0, sy: 0.3 }); },
    car(L, ...at) { const t = inside(L.glaze, ...at), c = 0xc8483a; t(cushion(40, 9, 18, 3.4), c, 0, 9, 0); t(cushion(21, 9, 16, 3.4), c, -2, 17, 0); t(cushion(21.6, 6, 13, 2), 0x9ac8d4, -2, 17.4, 0); t(cushion(18, 6, 16.6, 2), 0x9ac8d4, -2, 17.4, 0); for (const x of both(q => q)) { for (const z of both(q => q)) { t(cyl(5, 5, 3.6, 14), DARK, x * 12, 5, z * 9, flat); t(cyl(2.4, 2.4, 4, 10), STEEL, x * 12, 5, z * 9, flat); } t(ball(2, 8), 0xf4e6a8, 20, 10, x * 6); } },
    bottle(L, ...at) { const t = inside(L.glaze, ...at), lie = { rz: 1.45 }; t(lathe([[0, -30], [9, -30], [10.6, -27], [11, 4], [8, 13], [4.4, 18], [4, 30], [5, 31], [5, 34], [0, 34]], 18), [0x4f9a68, 0x9a6438, 0x5a90b0][Math.abs(Math.round(at[0])) % 3], 0, 11, 0, lie); stuck(L.flat, ...at)('label', 22, 20, 8, 22, 0, { rx: -Math.PI / 2, rz: -Math.PI / 2 }); },
    shell(L, ...at) { const t = inside(L.grit, ...at), c = [0xf0d8c8, 0xe8b8b0, 0xd8c8a0][Math.abs(Math.round(at[2])) % 3]; for (let k = -4; k <= 4; k++) t(taper([[0, 1.4, -5], [k * 1.4, 4.6, 3], [k * 2.5, 1.6, 11 - Math.abs(k) * 0.9]], u => 0.9 + 1.1 * u, 4, 5), c); t(cushion(9, 3, 4, 1), c, 0, 1.5, -5); },
    conch(L, ...at) { const t = inside(L.grit, ...at); for (let k = 0; k < 6; k++) t(ball(9 - k * 1.5, 12), k % 2 ? 0xe8c8a0 : 0xd8a884, k * 5.2 - k * k * 0.3, 7 - k * 0.6, k * 1, { sx: 0.8 }); for (let k = 0; k < 6; k++) { const a = k * 1.05; t(cone(1.8, 6, 6), 0xf0e0c8, 0, 7 + Math.cos(a) * 9, Math.sin(a) * 9, { rx: a }); } t(ball(6, 12), 0xf0a8a0, -5, 5, 4, { sx: 0.6 }); },
    urchin(L, ...at) { const t = inside(L.crust, ...at), n = Math.round(12 + 26 * level().many); t(ball(7, 12), 0x4a3060, 0, 6, 0); for (let k = 0; k < n; k++) { const y = 1 - 1.5 * (k + 0.5) / n, a = k * 2.4, q = Math.sqrt(1 - y * y); t(new THREE.ConeGeometry(0.8, 11, 4), 0x6a4a88, Math.sin(a) * q * 11, 6 + y * 11, Math.cos(a) * q * 11, { order: 'YXZ', ry: a, rx: Math.acos(y) }); } },
    boat(L, ...at) { const t = inside(L.plank, ...at); t(profile([[-26, 12], [-20, 0], [18, 0], [32, 14], [0, 11]], 16, 3), 0x4a7a9a, 0, 1, 0); t(cushion(40, 2, 13, 0.8), WOOD, 0, 11, 0); t(cyl(1.2, 1.4, 44, 7), WOOD2, 2, 32, 0, { rz: 0.5 }); inside(L.glaze, ...at)(profile([[0, 0], [-26, -4], [-6, 34]], 1, 0.3), 0xe8e0cc, -6, 16, 1, { rz: 0.5 }); },
    spectacles(L, ...at) { const t = inside(L.iron, ...at); for (const s of both(q => q)) { t(torus(8, 1, 5, 20), DARK, s * 10, 7, 0, { rx: -0.3 }); t(tube([[s * 18, 9, 0], [s * 18, 5, -16], [s * 17, 1, -24]], 0.9, 6, 5), DARK); } t(tube([[-3, 8, 0], [0, 10, 0], [3, 8, 0]], 0.9, 4, 5), DARK); },
    alarm(L, ...at) { const t = inside(L.iron, ...at); t(cyl(15, 15, 11, 24), RED, 0, 18, 0, flat); t(torus(15, 1.6, 6, 26), BRASS, 0, 18, 6); for (const s of both(q => q)) { t(dome(7, 12), BRASS, s * 10, 33, 0, { rz: -s * 0.5 }); t(cyl(1.6, 1.2, 9, 7), BRASS, s * 9, 3, 0, { rz: s * 0.5 }); } t(torus(5, 1.1, 5, 12, Math.PI), BRASS, 0, 38, 0); stuck(L.flat, ...at)('dial', 28, 28, 0, 18, 6.3); },
    brick(L, ...at) { const t = inside(L.glaze, ...at), c = CORAL[Math.abs(Math.round(at[0] + at[2])) % 5]; t(cushion(26, 12, 13, 0.8), c, 0, 6, 0); for (const x of [-9, -3, 3, 9]) for (const z of both(q => q)) t(cyl(2, 2, 2.4, 9), c, x, 13, z * 3.2); },
    letter(L, ...at) { stuck(L.flat, ...at)('letter', 26, 17, 0, 1.4, 0, { rx: -Math.PI / 2 }); },
    weed(L, ...at) { const t = inside(L.crust, ...at), n = Math.round(4 + 6 * level().many); for (let k = 0; k < n; k++) { const a = k * 2.4, h = 12 + k * 5 % 16; t(taper([[Math.sin(a) * 3, 0, Math.cos(a) * 3], [Math.sin(a) * 6, h * 0.6, Math.cos(a) * 6], [Math.sin(a + 0.5) * 12, h, Math.cos(a + 0.5) * 12]], u => 1.6 - 1.1 * u, 4, 4), k % 2 ? MOSS : 0x8a9a4a, 0, 0, 0, {}); } },
};
/** Where somebody would have dropped them: [what, x, z, turn, lean]. The rest lie anywhere. */
const LAID = [['teapot', -96, 128, 0.6, 0.3], ['cup', -66, 142, 1, 1.3], ['cup', -128, 116, 2, 0], ['fork', -40, 112, 0.5], ['car', 210, 250, -0.8, 0.1], ['dice', 236, 268, 0.4], ['dice', 222, 292, 1.1], ['boat', -380, 60, 0.9, 0.1], ['alarm', -610, -190, 0.9, -0.2], ['spectacles', 470, -120, -0.5], ['key', -210, 190, 1.2], ['key', 556, -210, 2.6], ['teapot', 590, 250, -1, 0.1], ['brick', 660, 280, 0.3], ['brick', 690, 262, 1.4], ['brick', 672, 300, 2.2], ['letter', 30, 230, 0.4], ['letter', -520, -60, 1.3], ['boat', 90, -560, -0.7, 0.6], ['car', -300, -350, 2, 1.4]];
function small(L) {
    const r = stream(9), { many } = level();
    // Marbles, glass ones with a twist of colour in them
    for (let i = 0; i < 26; i++) { const q = r(6, 11), x = -180 + r(-90, 90), z = 150 + r(-70, 70), c = new THREE.Color(CORAL[i % 5]), d = new THREE.Color(i % 3 ? WHITE : 0xf6d24a), e = new THREE.Color(); L.glaze.push(put(tinted(ball(q, 16), (a, y, b) => e.copy(c).lerp(d, Math.abs(Math.sin(Math.atan2(a, b) * 1.5 + y / q * 2)) > 0.8 ? 0.9 : 0.06)), null, x, q * 0.8, z, { rx: i, rz: i * 0.6 })); }
    for (let i = 0; i < 9; i++) { const x = r(-700, 700), z = r(-650, 420), ry = r(0, TAU); SMALL.bottle(L, x, 0, z, { ry }); }
    for (const [what, x, z, ry, rz = 0] of LAID) SMALL[what](L, x, what === 'car' && rz > 1 ? 12 : rz > 1 ? 7 : -1, z, { ry, rz });
    const q = stream(77), kinds = ['shell', 'weed', 'shell', 'conch', 'urchin', 'weed', 'shell', 'star', 'brick', 'weed']; for (let i = 0; i < 150 * many; i++) { const x = q(-740, 740), z = q(-690, 690), ry = q(0, TAU); if (Math.abs(x) < 50 && Math.abs(z) < 50) continue; const what = kinds[i % kinds.length]; if (what === 'star') star(L, x, 3, z, CORAL[i % 3], ry); else SMALL[what](L, x, what === 'weed' ? 0 : 1, z, { ry, s: q(0.8, 1.4) }); }
    // A chain of links that leads from the wreck towards nothing in particular
    for (let i = 0; i < 24; i++) { const u = i / 23; L.iron.push(put(torus(6, 2, 5, 10), RUST, DEEP.wreck[0] - 120 - u * 210, 4, DEEP.wreck[1] + 110 + 50 * Math.sin(u * 5), { rx: i % 2 ? 0.25 : Math.PI / 2, rz: u * 5, sx: 1.3 })); }
    for (const a of ringOf(7, k => k)) L.grit.push(put(lathe([[0, 0], [4, 0], [3.4, 9], [5, 11], [2.4, 13], [3.6, 18], [0, 21]], 10), a > 3 ? WHITE : 0x3a3430, 30 + Math.sin(a) * 30, a % 2 < 1 ? 0 : 4, -250 + Math.cos(a) * 24, { rz: a % 2 < 1 ? 0 : 1.5, ry: a }));
}
export function relics(L) { big(L); small(L); }
