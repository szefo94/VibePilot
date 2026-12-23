/**
 * How the toys look (toybox/models.js says which mesh wears which look, and what it is hit by). Glossy plastic, painted
 * wood, tin plate and brass, at the sizes and origins of models.js; built with the look kit (core/skins.js).
 */
import { BONE, CHITIN, CHROME, CLOTH, GLASS, LAMP, MATT, METAL, P, PLAIN, PLASTIC, Pm, ROCK, RUBBER, SLIME, TIN, WOOD, around, at, ball, bar, boxAt, brick, lazyLooks, mark, pipe, side, slabX, slabY, slabZ, smooth, tubeX, tubeY, tubeZ, turned } from '../core/skins.js';
import { eye, mix, noise, rounded, thorn } from '../entities/looks/creature.js';

const BRASS = 0xd9a53a, STEEL = 0xc3ccd4, SIDES = [-1, 1];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flat(Infinity);
/** Painted wood: the colour, worn thin along the grain. */
const painted = (c, under = 0x9a6b3e) => smooth(p => mix(c, under, Math.max(0, noise([p[0] * 0.3, p[1], p[2]], 9) - 0.62) * 1.5));
/** Bare wood, its grain along x, y or z. */
const timber = (a, b, along = 1) => smooth(p => mix(a, b, 0.5 + 0.6 * Math.sin(p[(along + 1) % 3] * 0.9 + noise([p[0] / 3, p[1] / 3, p[2] / 3], 6) * 3) * 0.7));
const star = (r, k = 0.45, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const screw = (x, y, z, r = 2) => [P(at(turned([[r, -0.4], [r, 0.3], [r * 0.6, 0.9], [0, 1]], 12).rotateX(Math.PI / 2), x, y, z), STEEL, METAL), P(boxAt(r * 1.5, r * 0.3, 0.3, x, y, z + 0.95), 0x4a525a, MATT)];
const faces = fn => around(4, () => fn());

// --- Jack-in-the-Box -----------------------------------------------------------------------------------------------------------
export const jackLooks = lazyLooks(() => {
    const S = 104, H = S / 2, BLUE = 0x2f58b8, GOLD = 0xf2b82c, RED = 0xd63a32, GREEN = 0x3f9a4e;
    const panel = i => { // a face of the crate, looking to +z, turned round afterwards
        const c = [RED, GREEN][i % 2];
        return [
            [slabZ([[-H + 6, 8], [H - 6, 8], [H - 6, S - 8], [-H + 6, S - 8]], 4, 1).translate(0, 0, H - 2), painted([BLUE, 0x2a4fa6][i % 2]), WOOD], [slabZ(star(30), 3.4, 1).translate(0, H, H + 1), painted(c), PLASTIC], [at(new THREE.TorusGeometry(35, 1.8, 7, 40), 0, H, H + 0.4), GOLD, PLASTIC], [at(ball(6, 1, 1, 0.5), 0, H, H + 3), GOLD, PLASTIC],
            ...SIDES.flatMap(x => [18, S - 18].map(y => [slabZ([[-6, 0], [0, -9], [6, 0], [0, 9]], 2, 0.6).translate(x * 37, y, H + 0.6), GOLD, PLASTIC])),
        ];
    };
    const box = [
        P(boxAt(S - 4, S - 4, S - 4, 0, H, 0), 0x1d2c55, MATT), ...range(4, i => panel(i).map(([g, c, f]) => P(g.rotateY(i * Math.PI / 2), c, f))), // the colours are asked where the face ends up
        ...SIDES.flatMap(a => SIDES.flatMap(b => [P(slabY([[-5, -5], [5, -5], [5, 5], [-5, 5]], S + 1, 1.4).translate(a * (H - 0.6), H + 0.5, b * (H - 0.6)), painted(GOLD), WOOD), ...[6, S - 6].map(y => P(at(brick(13, 11, 13, 0, 0, 0, 2.4), a * (H - 0.4), y, b * (H - 0.4)), BRASS, METAL)), P(at(ball(6.4, 1, 0.7, 1), a * (H - 8), 0.4, b * (H - 8)), 0x3a2a1c, PLASTIC)])),
        ...[5, S - 4].flatMap(y => faces(() => brick(S - 8, 8, 6, 0, y, H, 1.6)).map(g => P(g, painted(GOLD), WOOD))),
        P(at(tubeX(12, 12, 3, 24), H + 1.6, H, 0), BRASS, METAL), P(at(tubeX(8, 8, 5, 20), H + 3, H, 0), STEEL, METAL), ...range(6, i => { const a = i / 6 * Math.PI * 2; return P(at(ball(1.3), H + 3.2, H + Math.sin(a) * 10, Math.cos(a) * 10), 0x8a6420, METAL); }), P(at(tubeX(4, 4, 5.4, 6), H + 3.2, H, 0), 0x16181c, MATT),
    ];
    const crank = [
        P(tubeX(3, 3, 20, 14).translate(8, 0, 0), STEEL, CHROME), P(at(tubeX(5, 5, 3, 16), 1, 0, 0), BRASS, METAL), P(slabX([[-4, -5], [4, -5], [3, 30], [-3, 30]], 4.6, 1).translate(18, 0, 0), STEEL, METAL), P(at(tubeX(5.4, 5.4, 5.4, 18), 18, 0, 0), BRASS, METAL), P(at(tubeX(4.6, 4.6, 5.4, 18), 18, 27, 0), BRASS, METAL), P(tubeX(2.4, 2.4, 14, 12).translate(25, 27, 0), STEEL, CHROME),
        P(turned([[0, -9], [3.4, -8.6], [4, -6], [3.6, -4], [6.4, -1], [7.6, 3], [6.4, 7], [3, 9], [0, 9.4]], 24).rotateZ(-Math.PI / 2).translate(33, 27, 0), RED, PLASTIC),
    ];
    const lid = [
        P(brick(S + 4, 8, S + 4, 0, 4, H, 2), painted(RED), WOOD), P(brick(S - 20, 3, S - 20, 0, 9, H, 1), painted(GOLD), WOOD), P(at(slabY(star(32), 2.4, 0.8), 0, 11, H), painted(BLUE), PLASTIC), P(at(ball(5, 1, 0.7, 1), 0, 12, H), GOLD, PLASTIC),
        ...SIDES.flatMap(a => [2, S - 2].map(z => P(at(brick(13, 9.4, 13, 0, 0, 0, 2.4), a * (H - 4), 4, z), BRASS, METAL))), ...SIDES.map(s => P(at(tubeX(3.4, 3.4, 24, 14), s * 28, 1, -1), BRASS, METAL)), P(at(new THREE.PlaneGeometry(S - 6, S - 6).rotateX(Math.PI / 2), 0, -0.05, H), 0x6a1f22, CLOTH), // hinges; a red lining
    ];
    const latch = [
        P(slabZ([[-12, 7], [12, 7], [12, 27], [-12, 27]], 3.6, 1).translate(0, 0, 1), STEEL, METAL), ...SIDES.map(s => screw(s * 8, 22, 2.8)), P(at(new THREE.TorusGeometry(9, 3, 12, 28, Math.PI), 0, 7, 8), 0xe6ebee, CHROME), ...SIDES.map(s => P(at(tubeY(3, 3, 8, 14), s * 9, 4, 8), 0xe6ebee, CHROME)),
        P(brick(30, 25, 13, 0, -6, 8, 3.4), 0xf6bd22, PLASTIC), ...[-17, 3.6].map(y => P(brick(31, 4, 14, 0, y, 8, 1.2), 0xb98320, METAL)), P(at(tubeZ(6.4, 6.4, 1.4, 22), 0, -5, 14.8), 0xb98320, METAL), P(at(tubeZ(3, 3, 2, 16), 0, -3.6, 15), 0x16100a, MATT), P(slabZ([[-2, -11], [2, -11], [1, -4], [-1, -4]], 1.6).translate(0, 0, 15), 0x16100a, MATT), ...SIDES.flatMap(s => screw(s * 11.4, 3.6, 15, 1.4)),
    ];
    // The clown: a porcelain face with a wicked grin over a ruff
    const FACE = 0xf8dcc0;
    const head = [
        P(at(turned([[26, -13], [25, -8], [17, 2], [11, 13]], 28), 0, -26, 0), smooth(p => (Math.floor((Math.atan2(p[0], p[2]) + Math.PI) / (Math.PI / 6)) % 2 ? GREEN : 0x2f7a3e)), CLOTH),
        ...[[31, -17], [24, -21.6]].flatMap(([r, y], k) => range(15, i => { const a = (i + k / 2) / 15 * Math.PI * 2; return P(ball(5.6 - k * 0.6, 0.82, 0.55, 1.5, 12, 8).rotateY(a).translate(Math.sin(a) * (r - 6), y, Math.cos(a) * (r - 6)), i % 2 ? GOLD : [RED, 0xffffff][k], CLOTH); })),   // the ruff
        P(ball(27, 0.98, 1.02, 0.97, 32, 22), smooth(([x, y, z]) => mix(FACE, 0xe88a72, z > 8 ? 1.1 - Math.hypot(Math.abs(x) - 15, y + 5) / 9 : 0)), PLASTIC), P(at(ball(7.6), 0, -1, 27), 0xe2322b, PLASTIC), P(at(ball(2.4, 1, 1, 0.6), -2.4, 2.2, 32.8), 0xffc0b0, PLASTIC),
        ...SIDES.flatMap(s => [
            P(at(ball(8, 0.85, 1.15, 0.5, 18, 12), s * 10, 7.4, 21.4), 0xffffff, PLASTIC), ...eye([s * 9.6, 6.4, 23], 5, [s * 0.05, -0.05, 1], { iris: 0x35c04a, slit: false }), P(slabZ([[-1, 0], [1, 0], [0.4, 5], [-0.4, 5]], 1).translate(s * 10, 14.6, 22.6).rotateX(-0.06), 0x2a62c8, PLASTIC), P(slabZ([[-1, 0], [1, 0], [0.3, -9], [-0.3, -9]], 1).translate(s * 10, 1, 25.4), 0x2a62c8, PLASTIC), // painted lashes
            P(pipe([[s * 3.4, 15, 25], [s * 9, 19.4, 21.6], [s * 16, 19, 17]], t => 1.5 - t * 0.7, 8, 10), 0x5b2a1a, PLASTIC), ...range(9, i => P(at(ball(5.4 - (i % 3), 1, 1, 1, 10, 8), s * (24.6 - (i % 3)), -9 + i * 2.4, -4 + ((i * 7) % 5) * 2), i % 2 ? 0xe8641a : 0xd8501a, CLOTH)),                                       // orange curls
        ]),
        P(pipe([[-16.6, -5, 20.4], [-10, -13, 23.6], [0, -16, 24.2], [10, -13, 23.6], [16.6, -5, 20.4]], t => 1.6 + Math.sin(t * Math.PI) * 1.4, 10, 24), 0xb81c22, PLASTIC), ...range(9, i => { const a = Math.PI * (0.2 + 0.6 * i / 8); return P(brick(2.8, 4, 2, 0, 0, 0, 0.6).rotateZ((i - 4) * -0.12).translate(Math.cos(a) * 15.4, -2.2 - Math.sin(a) * 12.2, 26 - Math.abs(i - 4) * 0.75), 0xfff6e2, BONE); }),   // the grin
        P(at(new THREE.SphereGeometry(27.6, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2.5), 0, 1.5, -1).rotateX(-0.16), smooth(([x]) => (x > 0 ? GREEN : BLUE)), CLOTH), P(at(new THREE.TorusGeometry(26, 2.6, 9, 34).rotateX(Math.PI / 2 - 0.16), 0, 10.5, -2.8), GOLD, CLOTH),
        ...SIDES.flatMap(s => [P(pipe([[s * 11, 21, -3], [s * 22, 34, -3], [s * 32, 45, -3], [s * 37, 40, -2]], t => 11.5 * (1 - t) ** 0.8 + 1.4, 16, 18), s > 0 ? GREEN : BLUE, CLOTH), P(at(ball(6), s * 37, 38, -2), BRASS, CHROME), P(at(boxAt(8, 1.2, 1.2, 0, 0, 0), s * 37, 36, 3.6), 0x2a1c0a, MATT)]), // the cap's horns and bells
    ];
    const coil = [P(pipe(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * Math.PI * 12; return [Math.cos(a) * 15, i / 72 * 120, Math.sin(a) * 15]; }), 2.4, 8, 190), 0xd5dce2, CHROME), ...[1.4, 118.6].map(y => P(at(new THREE.TorusGeometry(15, 2.6, 8, 28).rotateX(Math.PI / 2), 0, y, 0), 0x9aa4ad, METAL))];
    // A white glove in a coloured cuff, its palm up, the fingers to +z
    const glove = [
        P(at(ball(8, 1, 0.62, 1.05, 18, 12), 0, 0, 0), 0xfbfbf6, CLOTH), ...range(4, i => P(pipe([[-5.4 + i * 3.6, 0, 6], [-6 + i * 4, 1.4, 11.4], [-6 + i * 4, 5.4, 14]], 2.3, 9, 8), 0xfbfbf6, CLOTH)), P(pipe([[6, 0, -1], [11, 2, 2], [12.4, 6.4, 4.6]], 2.4, 9, 8), 0xfbfbf6, CLOTH),
        P(turned([[6, -4], [8.6, -3.4], [8.6, 3.4], [6, 4]], 22).rotateX(Math.PI / 2).translate(0, 0, -8.4), GOLD, CLOTH), ...range(8, i => { const a = i / 8 * Math.PI * 2; return P(at(ball(2.6), Math.cos(a) * 7.6, Math.sin(a) * 7.6, -11.4), i % 2 ? RED : BLUE, CLOTH); }), ...[-2.4, 0, 2.4].map(x => P(bar([x, -4.9, -3], [x * 1.4, -4.6, 4], 0.5), 0x2a2a30, CLOTH)),
    ];
    return { box, crank, lid, latch, head, spring: coil, glove };
}, { tile: 40 });

// --- The digger ----------------------------------------------------------------------------------------------------------------------
export const diggerLooks = lazyLooks(() => {
    const YEL = 0xf2ab1a, DARK = 0x2b2e33, GREY = 0x8b98a4, RED = 0xb5262a, scuffed = smooth(p => mix(YEL, 0xc27a12, Math.max(0, noise(p, 12)) * 0.7));
    const joint = (x, y, z, r, w) => [P(at(tubeX(r, r, w, 20), x, y, z), GREY, METAL), P(at(tubeX(r * 0.5, r * 0.5, w + 2, 6), x, y, z), DARK, METAL)];
    const ram = (a, b, r) => { const m = a.map((v, i) => v + (b[i] - v) * 0.55); return [P(bar(a, m, r, r, 14), DARK, METAL), P(bar(m, b, r * 0.6, r * 0.6, 12), 0xe6ebee, CHROME)]; };
    const body = [
        P(slabX([[-39, 18], [39, 18], [39, 27], [34, 30], [-34, 30], [-39, 27]], 54, 1.6), DARK, PLASTIC), P(at(tubeY(24, 26, 5, 30), 0, 31, -2), GREY, METAL), P(slabX([[-38, 33], [27, 33], [30, 40], [29, 56], [24, 65], [-26, 65], [-37, 58]], 60, 3), scuffed, PLASTIC), P(slabX([[-30, 65], [-12, 65], [-12, 71], [-26, 71]], 54, 1.6), scuffed, PLASTIC),
        // The cab, with glass between posts
        P(slabX([[-9, 64], [26, 64], [26, 74], [-9, 74]], 30, 1.6).translate(-14, 0, 0), scuffed, PLASTIC), P(slabX([[-7, 72], [24.6, 72], [21, 103], [-7, 103]], 26, 0.8).translate(-14, 0, 0), 0x9fd0e8, GLASS), ...SIDES.flatMap(s => [P(bar([-14 + s * 13.4, 72, 25.6], [-14 + s * 13.4, 104, 21.6], 1.7), YEL, PLASTIC), P(bar([-14 + s * 13.4, 72, -8], [-14 + s * 13.4, 104, -8], 1.7), YEL, PLASTIC), P(bar([-14 + s * 13.6, 73, 9], [-14 + s * 13.6, 104, 8], 1.2), YEL, PLASTIC)]), P(brick(35, 5, 42, -14, 106, 7.6, 1.8), DARK, PLASTIC),
        ...SIDES.flatMap(s => [P(at(tubeZ(3.6, 3, 5, 18), -14 + s * 11, 110, 25), DARK, PLASTIC), P(at(ball(3.2, 1, 1, 0.4), -14 + s * 11, 110, 27.4), 0xfff2b8, LAMP)]), P(at(tubeY(3.6, 4.2, 3, 16), -14, 110, -4), DARK, PLASTIC), P(at(ball(3.6, 1, 1.2, 1), -14, 113, -4), 0xff8a1a, LAMP), // beacon
        P(at(ball(5, 1, 1.1, 0.9), -14, 90, 8), 0xf0c39a, PLASTIC), P(at(new THREE.SphereGeometry(5.8, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), -14, 91, 8), RED, PLASTIC), P(at(tubeY(5, 7, 12, 16), -14, 80, 7), 0x2f58b8, PLASTIC), ...SIDES.map(s => P(at(ball(0.8), -14 + s * 2, 91, 12.4), 0x16181c, PLASTIC)),                                    // the driver
        P(brick(50, 8, 9, 0, 34, -39, 2), DARK, PLASTIC), ...range(6, i => P(boxAt(1.6, 13, 0.8, 9 + i * 3, 52, 26.2), DARK, MATT)), P(at(tubeY(4, 4, 26, 16), 20, 78, -26), GREY, CHROME), P(at(tubeY(5, 5, 13, 16), 20, 76, -26), DARK, METAL), P(pipe([[20, 88, -26], [20, 93, -26], [20, 95.4, -30]], 3.6, 12, 8), GREY, CHROME),
        ...SIDES.flatMap(s => [P(at(tubeX(7, 7, 14, 20), s * 30, 14, 0), GREY, METAL), Pm(at(mark('hazard', 60, 6).rotateY(s * Math.PI / 2), s * 30.1, 38, -4), YEL), Pm(at(mark('seven', 14, 14).rotateY(s * Math.PI / 2), s * 30.15, 51, -14), YEL), P(at(brick(4, 3, 14, 0, 0, 0, 1), s * 30.4, 47, 14), DARK, PLASTIC)]), ...joint(14, 60, 27, 5, 22), P(slabX([[24, 52], [32, 54], [31, 66], [24, 68]], 5, 1).translate(5, 0, 0), scuffed, PLASTIC), P(slabX([[24, 52], [32, 54], [31, 66], [24, 68]], 5, 1).translate(23, 0, 0), scuffed, PLASTIC),
    ];
    // A link of the track lying flat, an end wheel, and the frame between them: the links run round it (models.js diggerTrack)
    const link = [P(brick(19, 3.4, 7.2, 0, 0, 0, 0.8), DARK, RUBBER), P(boxAt(19, 2.4, 2, 0, 2.2, 0), 0x3c4148, RUBBER)];
    const sprocket = [P(tubeX(10.6, 10.6, 16, 22), GREY, METAL), ...SIDES.flatMap(s => [P(at(tubeX(5, 5, 1.6, 18), s * 8.6, 0, 0), RED, PLASTIC), ...range(3, i => P(boxAt(1.2, 18, 2.6, s * 8.2, 0, 0).rotateX(i * 1.047), DARK, METAL)), ...range(6, i => P(at(tubeX(1, 1, 1, 8), s * 8.6, Math.sin(i * 1.047) * 7.6, Math.cos(i * 1.047) * 7.6), YEL, METAL))])];
    const track = [P(slabX([[-36, -7], [36, -7], [42, 0], [36, 7], [-36, 7], [-42, 0]], 12, 1.4), scuffed, PLASTIC), ...[-17, 0, 17].map(z => P(at(tubeX(5.4, 5.4, 15, 18), 0, -7, z), GREY, METAL))];
    const engine = [
        P(slabX([[-22, -15], [0, -15], [0, 15], [-17, 15], [-22, 9]], 50, 2.4), RED, PLASTIC), ...range(6, i => P(brick(40, 2.2, 1.8, 0, -10 + i * 4.2, -22.2, 0.5), 0xffd9b0, LAMP)), P(brick(43, 27, 0.8, 0, 0, -21.7, 0.3), 0x2a0c0c, MATT), ...[-14, 0].map(x => [P(at(tubeY(5, 5, 22, 18), x, 22, -10), GREY, CHROME), P(at(tubeY(3.8, 3.8, 0.6, 16), x, 33.1, -10), 0x101114, MATT), P(at(new THREE.TorusGeometry(5.2, 0.9, 8, 20).rotateX(Math.PI / 2), x, 30, -10), DARK, METAL)]),
        P(at(turned([[7, -1], [7, 3], [5, 5], [0, 5.4]], 20), 14, 16, -10), DARK, METAL), ...SIDES.flatMap(s => [P(at(tubeX(8, 8, 3, 22), s * 25.4, -1, -11), DARK, METAL), ...around(5, () => boxAt(1, 6, 2, 0, 4, 0), 'X').map(g => P(at(g, s * 27, -1, -11), GREY, METAL)), P(pipe([[s * 20, 10, -4], [s * 26, 6, -5], [s * 24, -8, -2]], 1.4, 8, 10), DARK, RUBBER)]),
    ];
    const boom = [P(slabX([[-4, -6], [16, -7], [70, -5], [76, 0], [72, 6], [40, 9], [14, 8], [-2, 6]], 11, 1.8), scuffed, PLASTIC), ...joint(0, 0, 0, 6.4, 15), ...joint(0, 0, 72, 5.6, 15), ...ram([0, 14, 4], [0, 10, 62], 3.6), P(brick(4, 8, 6, 0, 10, 6, 1), DARK, METAL), P(brick(4, 7, 6, 0, 9, 60, 1), DARK, METAL), ...SIDES.map(s => Pm(at(mark('hazard', 34, 6).rotateY(s * Math.PI / 2), s * 5.6, 0, 36), YEL)), P(pipe([[4.6, 7, 6], [6.6, 10, 24], [6.2, 9, 46], [4.6, 6, 66]], 0.9, 7, 16), DARK, RUBBER)];
    const stick = [
        P(slabX([[-5, 6], [5, 5], [6.4, -12], [4.6, -53], [-4.6, -53], [-7, -8]], 9.4, 1.4), scuffed, PLASTIC), ...joint(0, 0, 0, 5.8, 14), ...joint(0, -50, 1, 4.8, 15), ...ram([0, -8, -8], [0, -44, -7], 2.8),
        // The bucket: a curved scoop with steel teeth
        P(slabX([[-6, -46], [16, -50], [19, -70], [14, -75], [4, -76], [-6, -68], [-9, -56]], 38, 2), GREY, METAL), P(brick(33, 3, 9, 0, -52, 14.6, 0.8), 0x23272c, MATT), ...[-14, -4.7, 4.7, 14].map(x => P(slabX([[10, -77], [17, -83], [19, -73], [13, -71]], 5, 0.8).translate(x, 0, 0), 0xf1ead9, METAL)), ...SIDES.map(s => P(slabX([[-6, -48], [15, -51], [17, -68], [2, -73], [-6, -66]], 2, 0.4).translate(s * 19.4, 0, 0), 0x6f7a85, METAL)),
    ];
    // What it digs up: a heap in the bucket
    const load = [...range(9, i => P(at(ball(6 + (i * 5) % 4, 1.2, 0.8, 1, 8, 6), -13 + (i % 4) * 8.6, -52 + (i % 3) * 3, 3 + ((i * 7) % 5) * 3.4), [0x7d5a34, 0x94703f, 0x68492a][i % 3], ROCK))];
    return { body, track, link, sprocket, engine, boom, stick, load };
}, { tile: 40 });

// --- The wasp: glossy and furry, its stripes in the colours asked for --------------------------------------------------------------------
export const waspLook = (body, stripe) => {
    const banded = ([, , z]) => (Math.sin((z + 2) * 0.98) > -0.05 ? body : stripe);
    return { fore: [
        P(ball(8, 1, 1, 1.15, 22, 16).translate(0, 0, 6), smooth(([x, y, z]) => mix(stripe, body, 0.5 + noise([x, y, z], 2.6) * 0.5 + (y > 3 ? 0.3 : -0.2))), CLOTH), ...range(28, i => { const a = i * 2.4, y = 1 - (i + 0.5) / 28 * 1.3, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r]; return thorn([d[0] * 7, d[1] * 7, 6 + d[2] * 8], d, 3.2, 1.3, i % 3 ? body : stripe, 0, undefined, CLOTH, 4); }),   // fur
        P(at(ball(6.4, 1.06, 1, 0.92, 22, 16), 0, 1, 17), smooth(([x, y]) => (y < -0.5 + Math.abs(x) * 0.4 && y > -4 ? body : stripe)), SLIME),
        ...SIDES.flatMap(s => [
            P(at(ball(3.5, 0.75, 1.25, 0.9, 16, 12).rotateZ(-s * 0.35), s * 4.4, 2.6, 19), 0xb3261e, CHROME), P(at(ball(0.9), s * 4.6, 4.8, 21.6), 0xffd0c8, PLAIN), P(pipe([[s * 2, 6, 20], [s * 4.4, 11, 24], [s * 6.6, 12.4, 29]], t => 0.62 - t * 0.2, 5, 6), stripe, CHITIN), P(at(ball(1), s * 6.6, 12.4, 29.2), stripe, CHITIN), thorn([s * 1.8, -3.6, 21], [-s * 0.2, -0.7, 0.7], 3.8, 0.9, 0x3a1c10, 0.5, [-s, 0, 0], CHITIN),
            ...[2, 7, 11].flatMap((z, i) => [P(pipe([[s * 5.4, -4, z], [s * 10, -5.4, z + (i - 1) * 2], [s * 11.6, -11, z + (i - 1) * 4.4], [s * 12.6, -15.4, z + (i - 1) * 5]], t => 0.95 - t * 0.6, 5, 7), smooth(([, y]) => mix(stripe, body, y < -9 ? 0.8 : 0)), CHITIN)]), P(at(ball(1.8), s * 3.4, 7, 5.6), stripe, CHITIN),
        ]),
    ], tail: [ // by itself, about the waist (models.js WASP): it swings under her when she stings
        P(rounded([{ z: 0.6, w: 1.8, top: 1.4, bottom: -2.2 }, { z: -3, w: 7.6, top: 7, bottom: -7.8 }, { z: -9, w: 9.2, top: 8, bottom: -10 }, { z: -17, w: 8, top: 5.8, bottom: -9.8 }, { z: -24, w: 5, top: 1.8, bottom: -8 }, { z: -29, w: 1.8, top: -2.2, bottom: -6 }], { seg: 18, rings: 32 }), banded, SLIME), thorn([0, -4.4, -29], [0, -0.3, -1], 9, 1.2, 0x18110c, 0.15, [0, -1, 0], CHITIN, 10),
    ].map(({ geo, ...rest }) => ({ geo: at(geo, 0, 1, 2), ...rest })) };
};
/** What she shoots: a barb with a drop of venom, along +y. */
export const barbLook = () => [thorn([0, -0.9, 0], [0, 1, 0], 2.7, 0.3, 0x3a2110, 0, undefined, CHITIN, 8), P(at(ball(0.46, 1, 1.35, 1, 14, 10), 0, -0.75, 0), 0xd8ff3a, LAMP), P(at(ball(0.2), 0, -1.55, 0), 0xb4ee2a, LAMP)];
/** The same wasp for a swarm of ninety: its shape and stripes, no more. */
export const swarmLook = (body, stripe) => [
    P(rounded([{ z: 0, w: 4, top: 4, bottom: -4 }, { z: -6, w: 8.6, top: 7.6, bottom: -9.2 }, { z: -16, w: 8, top: 6, bottom: -9.8 }, { z: -26, w: 3.6, top: 0.4, bottom: -7.2 }], { seg: 9, rings: 9 }), ([, , z]) => (Math.floor((z + 40) / 4.4) % 2 ? body : stripe), CHITIN), P(ball(8, 1, 1, 1.15, 9, 6).translate(0, 0, 6), mix(stripe, body, 0.7), CLOTH), P(at(ball(6.4, 1, 1, 1, 8, 6), 0, 1, 17), stripe, CHITIN),
    P(thorn([0, -4.4, -28], [0, -0.3, -1], 9, 1.2, 0, 0, undefined, CHITIN, 4).geo, 0x18110c, CHITIN), ...SIDES.map(s => P(at(ball(3.4, 0.8, 1.2, 0.9, 6, 5), s * 4.4, 2.6, 19), 0xb3261e, CHROME)),
];
export const crownLook = () => [
    P(turned([[4.4, -1.4], [5, -1.2], [5.2, 1.2], [4.7, 1.3], [4.3, -1.2]], 26).translate(0, 8.4, 16), 0xf5c02e, CHROME), ...range(6, i => { const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 4.7, z = 16 + Math.sin(a) * 4.7; return [P(slabZ([[-2.2, 0], [2.2, 0], [0, 5.6]], 0.8, 0.2).rotateY(Math.PI / 2 - a).translate(x, 9.2, z), 0xf5c02e, CHROME), P(at(ball(0.95), x * 1.04, 15, 16 + (z - 16) * 1.04), 0xfff2d8, PLASTIC), P(at(ball(0.9, 1, 1, 1), Math.cos(a + 0.52) * 5, 8.5, 16 + Math.sin(a + 0.52) * 5), i % 2 ? 0x3a6ae0 : 0x2fae5a, CHROME)]; }), P(at(ball(1.7, 1, 1.1, 0.8), 0, 9, 20.9), 0xd8212e, CHROME), P(at(ball(4.6, 1, 0.9, 1), 0, 9, 16), 0x9a1e3a, CLOTH),
];

// --- The robot vacuum -----------------------------------------------------------------------------------------------------------------
export const vacuumLooks = lazyLooks(() => {
    const R = 58, WHITE = 0xf1f3f7, BLACK = 0x24262f, RED = 0xff3a34, AMBER = 0xffb648;
    const seam = (r, y, w, c) => P(at(new THREE.TorusGeometry(r, w, 8, 60).rotateX(Math.PI / 2), 0, y, 0), c, PLASTIC);
    const body = [
        P(turned([[0, 2], [R - 9, 2], [R - 3, 5], [R - 1, 9]], 60), BLACK, RUBBER), P(turned([[R - 1, 8.6], [R, 11], [R, 25], [R - 2, 30], [R - 7, 32.4], [R - 12, 33]], 60), WHITE, PLASTIC), P(turned([[R - 11.8, 32.4], [R - 12.4, 33.4], [0, 33.4]], 60), 0xd5d9e4, TIN), seam(R - 0.2, 20, 0.7, 0x9aa0ae), seam(R - 9, 32.8, 0.8, BLACK),
        P(new THREE.CylinderGeometry(R + 3, R + 3, 14, 40, 1, false, -1.2, 2.4).translate(0, 17, 0), BLACK, RUBBER), ...range(15, i => { const a = -1.12 + i * 0.16; return P(boxAt(1.2, 9, 0.8, 0, 17, R + 3.1).rotateY(a), 0x3c4050, RUBBER); }),                                                             // the bumper
        P(slabY([[-7, 0], [7, 0], [7, 2.4], [-7, 2.4]], 2, 0.6).translate(0, 34, 32), BLACK, PLASTIC), ...range(3, i => P(at(tubeY(1.3, 1.3, 0.6, 12), -4 + i * 4, 35.1, 33.2), [0x35ff6a, AMBER, RED][i], LAMP)), ...SIDES.map(s => P(at(tubeX(9, 9, 7, 24), s * 38, 9, -6), BLACK, RUBBER)), ...range(9, i => P(boxAt(2, 5, 1, -16 + i * 4, 19, -R - 0.2), BLACK, MATT)), // status lamps, wheels, the exhaust
        ...SIDES.flatMap(s => [
            P(at(tubeY(6, 6.6, 3, 20), s * 40, 3, 40), BLACK, PLASTIC), ...range(5, i => { const a = i / 5 * Math.PI * 2; return range(5, k => P(bar([s * 40, 2.6, 40], [s * 40 + Math.sin(a + (k - 2) * 0.07) * 26, 1.6 + (k % 2) * 0.8, 40 + Math.cos(a + (k - 2) * 0.07) * 26], 0.5, 0.3, 4), k % 2 ? AMBER : 0xe88a20, PLAIN)); }),
            P(side(s, slabZ([[1.6, -3.4], [15.6, 2.6], [14.6, 5.4], [6, 3.6], [1, 0]], 3, 0.8)).translate(s * 8.6, 18, 60.6).rotateY(s * 0.02), RED, LAMP), P(side(s, slabZ([[0, 2.4], [18, 9.4], [18, 11.6], [0, 5.4]], 3.4, 0.6)).translate(s * 7, 18, 60), 0x15161c, PLASTIC), P(at(tubeY(3, 3, 1.4, 18), s * 9, 33.9, 40), BLACK, PLASTIC), // angry eyes under brows
        ]), ...range(6, i => P(slabZ([[-2.2, 0], [2.2, 0], [0, -4.4]], 1.4, 0.3).translate(0, 13.4, R + 3.4).rotateY((i - 2.5) * 0.085), 0xfff2e0, BONE)),                                                                                                                                             // a row of teeth in the bumper
    ];
    const ring = [P(at(new THREE.TorusGeometry(R - 8, 2.4, 12, 72).rotateX(Math.PI / 2), 0, 33, 0), 0x2a2d3c, PLASTIC)];
    const table = [P(turned([[42, 0], [42, 2], [40, 4], [0, 4.2]], 48), BLACK, PLASTIC), P(at(new THREE.TorusGeometry(38, 0.8, 7, 48).rotateX(Math.PI / 2), 0, 4.2, 0), AMBER, PLASTIC), ...range(3, i => { const a = i / 3 * Math.PI * 2, x = Math.sin(a) * 27, z = Math.cos(a) * 27; return [P(at(turned([[14, 3], [14, 7], [12.4, 7.4], [12, 5], [0, 5]], 28), x, 0, z), 0x8e96a3, METAL), P(at(tubeY(4, 4, 1.4, 16), x, 5.4, z), BRASS, METAL), ...range(3, k => P(bar([x, 4.6, z], [Math.sin(a + (k - 1) * 0.35) * 8, 4.8, Math.cos(a + (k - 1) * 0.35) * 8], 0.8, 0.8, 6), [RED, 0x2f8cff, AMBER][k], PLASTIC))]; })]; // sockets with cables to the middle
    const core = [P(at(ball(13, 1, 1, 1, 28, 20), 0, 8, 0), smooth(p => mix(0xff3a2a, 0xffb060, 0.4 + noise(p, 6))), CHROME), P(turned([[17, 2], [17, 5], [15, 7], [13, 6.6]], 32), AMBER, METAL), ...around(6, () => pipe([[0, 5, 14.6], [0, 13, 12], [0, 19.4, 5]], 1, 7, 8)).map(g => P(g, 0x3a3d4b, METAL)), P(at(tubeY(5, 6, 2, 20), 0, 21, 0), 0x3a3d4b, METAL)];
    const lidar = [P(turned([[17, 6], [17, 8], [15.4, 9.4], [15, 16.6], [13.4, 18], [0, 18.2]], 40), WHITE, PLASTIC), P(turned([[15.5, 10.6], [15.5, 14.6]], 40), 0x101218, GLASS), P(at(tubeY(12.5, 12.5, 2.4, 32), 0, 19, 0), RED, PLASTIC), P(at(tubeY(8, 8, 0.6, 28), 0, 20.4, 0), WHITE, PLASTIC), Pm(at(mark('eye', 12, 12).rotateX(-Math.PI / 2), 0, 20.8, 0), WHITE), ...range(8, i => { const a = i / 8 * Math.PI * 2; return P(at(ball(0.9), Math.sin(a) * 15.5, 12.6, Math.cos(a) * 15.5), 0xff6a5a, LAMP); })];
    const cell = [
        P(turned([[10.4, 0], [11, 0.8], [11, 32.6], [10.2, 34], [0, 34]], 32), smooth(([, y]) => (y < 12 ? 0x23252e : 0x2fc264)), PLASTIC), ...[12, 30].map(y => P(at(new THREE.TorusGeometry(11.05, 0.5, 6, 32).rotateX(Math.PI / 2), 0, y, 0), BRASS, METAL)), P(turned([[11, 33.4], [11, 35.6], [9, 36.6], [0, 36.6]], 32), BRASS, METAL), P(turned([[4.5, 36], [4.5, 41], [3.8, 41.6], [0, 41.6]], 20), 0xf0cf80, CHROME),
        ...[0, Math.PI].flatMap(a => [P(slabZ([[-1.3, -4.5], [1.3, -4.5], [1.3, -1.3], [4.5, -1.3], [4.5, 1.3], [1.3, 1.3], [1.3, 4.5], [-1.3, 4.5], [-1.3, 1.3], [-4.5, 1.3], [-4.5, -1.3], [-1.3, -1.3]], 1, 0.2).translate(0, 23, 11.2).rotateY(a), 0xffffff, PLASTIC), ...range(4, i => P(boxAt(2.2, 3, 0.6, -5.2 + i * 3.4, 6, 11).rotateY(a), i < 3 ? 0x6aff8a : 0x3a4a40, i < 3 ? LAMP : PLASTIC))]), // a plus, and how full it is
    ];
    return { body, ring, table, core, lidar, cell };
}, { tile: 40 });

// --- Soldiers, trucks, invaders --------------------------------------------------------------------------------------------------------
/** A tin soldier in three: `body`, `head` (it turns at the collar) and `arms` holding the rifle to the shoulder (they turn at the shoulders). */
export const soldierLooks = lazyLooks(() => {
    const RED = 0xcf2a24, NAVY = 0x233a6a, SKIN = 0xf2c8a2, GOLD = 0xf2b82c, BLACK = 0x17171b;
    const body = [
        P(turned([[17, 0], [17, 1.6], [15.4, 4], [0, 4.1]], 32), 0x3f8d4b, PLASTIC), P(at(new THREE.TorusGeometry(16.6, 0.7, 6, 32).rotateX(Math.PI / 2), 0, 1.6, 0), GOLD, PLASTIC),
        ...SIDES.flatMap(s => [
            P(turned([[3, 3], [3.5, 8], [3.2, 14], [3.8, 22], [0, 22.6]], 16).translate(s * 4.2, 0, 0), NAVY, PLASTIC), P(boxAt(0.9, 15, 0.8, s * 7.5, 14, 0), GOLD, PLASTIC), P(at(ball(4, 0.85, 0.7, 1.35), s * 4.2, 5.4, 2), BLACK, PLASTIC),
            P(at(ball(4, 1.1, 0.5, 1), s * 9, 37, 0), GOLD, PLASTIC), ...range(6, i => P(bar([s * 9 + Math.sin(i * 1.05) * 3.6, 36.6, Math.cos(i * 1.05) * 3.4], [s * 9.6 + Math.sin(i * 1.05) * 4.2, 33.8, Math.cos(i * 1.05) * 3.8], 0.6, 0.4, 5), GOLD, PLASTIC)), P(pipe([[s * 7.6, 37, 6.4], [0, 22.6, 10.2], [-s * 6, 21, 7]], 1, 6, 12), 0xffffff, CLOTH),                                     // epaulettes and crossbelts
        ]),
        P(turned([[7.4, 20], [8.8, 22], [8, 27], [8.6, 34], [6.8, 38.6], [3, 39.6]], 28), RED, PLASTIC), P(at(tubeY(9, 9.2, 2.6, 28), 0, 22, 0), 0xffffff, PLASTIC), P(brick(4.4, 3.4, 1.4, 0, 22, 9, 0.4), GOLD, CHROME), ...range(4, i => P(at(ball(0.85), 0, 25.4 + i * 3.2, 8.6 - Math.abs(i - 2) * 0.1), GOLD, CHROME)), P(at(tubeY(4.6, 5, 2.4, 20), 0, 39.4, 0), GOLD, PLASTIC),
    ];
    const head = [
        ...SIDES.flatMap(s => [
            P(at(ball(1, 0.8, 1.2, 0.5), s * 2.4, 45, 5.9), BLACK, PLASTIC), P(pipe([[s * 1.4, 47, 6.1], [s * 3.8, 47.4, 5.3]], 0.4, 5, 4), 0x3a2414, PLASTIC), P(at(ball(1.5, 1, 0.8, 0.4), s * 3.8, 42.6, 5.2), 0xe88a7a, PLASTIC), P(pipe([[0, 41.6, 6.6], [s * 2, 41.4, 6.6], [s * 4, 42.4, 5.6]], t => 0.7 - t * 0.4, 6, 6), 0x3a2414, PLASTIC), // a moustache
        ]),
        P(at(ball(6.4, 1, 1.05, 1, 22, 16), 0, 44, 0), SKIN, PLASTIC), P(at(ball(1.1), 0, 43.4, 6.7), 0xf0a890, PLASTIC), P(turned([[7.2, 47], [7.4, 50], [7, 56], [7.8, 61], [7, 62.6], [0, 63]], 28), BLACK, CLOTH), P(at(tubeY(7.5, 7.5, 1.8, 28), 0, 48.4, 0), GOLD, CHROME), P(slabY([[-5, 0], [5, 0], [3.4, 3.8], [-3.4, 3.8]], 0.8, 0.2).translate(0, 47.4, 6), BLACK, PLASTIC), P(slabZ(star(3, 0.5), 1, 0.2).translate(0, 55, 7.4), GOLD, CHROME), P(pipe([[0, 60, 6.6], [0, 66, 5], [0, 69, 2]], t => 1.6 + Math.sin(t * 3) * 0.8, 10, 8), 0xffffff, CLOTH), // the shako and its plume
    ].map(({ geo, ...rest }) => ({ geo: at(geo, 0, -39, 0), ...rest }));
    // The rifle along +z at his right cheek: butt at the shoulder, one hand at the lock, the other under the barrel
    const X = -5.6, arms = [
        P(slabX([[1, -2], [2, 4.6], [9, 6.4], [15, 7], [15, 4.4], [9, 2.6]], 2.8, 0.6).translate(X, 0, 0), 0x6a4326, WOOD), P(bar([X, 5.4, 14], [X, 6, 33], 1.7, 1.3, 12), 0x6a4326, WOOD), P(bar([X, 7.4, 12], [X, 7.6, 42], 0.95, 0.85, 12), STEEL, CHROME), P(at(tubeZ(1.4, 1.4, 2, 12), X, 7.6, 41.6), GOLD, CHROME), ...[20, 30].map(z => P(at(tubeZ(2, 2, 1.4, 14), X, 6.6, z), GOLD, CHROME)),
        P(slabX([[41, 5.4], [53, 6.2], [42, 6.8]], 0.7, 0.1).translate(X, 0, 0), 0xe6ebee, CHROME), P(boxAt(0.5, 1.8, 0.6, X, 9.2, 39), GOLD, CHROME), P(brick(2.6, 2.6, 5, X, 7.6, 13, 0.6), STEEL, CHROME), P(pipe([[X, 4, 12], [X, 1.8, 13.6], [X, 3.6, 16]], 0.45, 6, 8), GOLD, CHROME),
        ...[[[-8, 1, 0], [-15, -1.6, 4.6], [-12, 0.4, 9.4], [X - 0.8, 2.6, 11.6]], [[8, 1, 0], [11.4, -3.6, 7], [6, -2.6, 15], [X + 1.6, 3, 23]]].flatMap(path => {
            const [, , c, d] = path, k = (p, q, t) => p.map((v, n) => v + (q[n] - v) * t);
            return [P(pipe(path, t => 3.1 - t * 0.8, 12, 16), RED, PLASTIC), P(bar(k(c, d, 0.62), k(c, d, 0.84), 2.9, 2.9, 14), GOLD, PLASTIC), P(at(ball(2.9, 1, 0.9, 1.15), ...d), 0xffffff, PLASTIC)];
        }),
    ];
    return { body, head, arms };
}, { tile: 40 });
export const truckLook = (i, plated) => {
    const C = [0xd23a32, 0x2f6cc0, 0xf2b01e, 0x429a50, 0xe0702a][i % 5], DARK = 0x33373d, CANVAS = plated ? 0x76818d : [0xe8dcc0, 0xd8c79a][i % 2];
    const cab = plated ? 0x7d8894 : C, ARCH = [[-12, 19.6], [12, 19.6], ...Array.from({ length: 13 }, (_, k) => [Math.cos(k * Math.PI / 12) * 12, 28 + Math.sin(k * Math.PI / 12) * 12])]; // the canvas tilt, seen from behind
    return [
        P(slabX([[-28, 9], [30, 9], [30, 13], [-28, 13]], 22, 0.8), DARK, PLASTIC), P(slabX([[8, 13], [26, 13], [27, 22], [22.4, 32], [20, 33.4], [9, 33.4]], 23, 1.6), cab, PLASTIC), P(slabX([[24, 11], [34, 11], [35, 15], [33.4, 20.4], [25, 22]], 22, 1.6), cab, PLASTIC),
        P(slabZ([[-9, 0], [9, 0], [8.2, 8], [-8.2, 8]], 1).rotateX(-0.42).translate(0, 22.8, 26.6), 0xa9d8ee, GLASS), ...SIDES.flatMap(s => [P(slabX([[12, 23], [22.6, 23], [19.6, 31], [12, 31]], 0.8).translate(s * 11.5, 0, 0), 0xa9d8ee, GLASS), P(slabX([[9, 9], [30, 9], [28, 16], [24, 18], [14, 18], [10.4, 16]], 3, 0.8).translate(s * 12.4, 0, 0), cab, PLASTIC), P(at(tubeZ(2.6, 2, 2.4, 16), s * 8, 16.4, 34), STEEL, CHROME), P(at(ball(2, 1, 1, 0.5), s * 8, 16.4, 35.2), 0xfff2b8, LAMP), P(brick(1.4, 2.4, 1, s * 11, 14, -28.6, 0.3), 0xff3a2a, LAMP)]),
        P(boxAt(12, 5, 0.8, 0, 16, 34.8), DARK, MATT), ...range(5, k => P(boxAt(1, 5, 1.2, -4.8 + k * 2.4, 16, 35), STEEL, CHROME)), P(brick(23, 3, 2.4, 0, 10.6, 35, 0.8), STEEL, CHROME),
        P(slabX([[-25, 13], [7, 13], [7, 20], [-25, 20]], 24, 0.8), plated ? 0x6a7580 : timber(0x9a6b3e, 0x7a5230, 2), WOOD), P(slabZ(ARCH, 31, 1.2).translate(0, 0, -9), CANVAS, plated ? TIN : CLOTH), ...[-22, -13.4, -4.7, 4].map(z => P(pipe(ARCH.slice(1).concat([ARCH[0]]).map(([x, y]) => [x, y, z]), 0.6, 6, 26), plated ? 0x4a525a : 0xb8a070, CLOTH)),
        P(bar([0, 24, -24], [0, 24, -35], 1.6, 1.6, 12), STEEL, CHROME), P(brick(20, 9, 2.6, 0, 24, -36, 0.9), 0xf2b82c, PLASTIC), ...SIDES.map(s => P(at(tubeZ(2.4, 2.4, 3, 14), s * 6, 24, -36.2), DARK, MATT)),                                                                 // the wind-up key
        P(turned([[4.4, 33], [4, 37], [3.4, 44], [3.6, 47], [0, 48.6]], 20).translate(0, 0, -6), DARK, PLASTIC), Pm(at(mark('star', 7, 7).rotateY(Math.PI / 2), 12.65, 26, -9), CANVAS), Pm(at(mark('star', 7, 7).rotateY(-Math.PI / 2), -12.65, 26, -9), CANVAS),
        ...(plated ? [...SIDES.flatMap(s => [P(slabX([[-29, 11], [27, 11], [27, 34], [22, 36.4], [-25, 36.4], [-29, 32]], 3, 0.8).translate(s * 14.5, 0, 0), 0x9aa7b3, METAL), ...range(8, k => P(at(ball(1.5, 0.6, 1, 1, 8, 6), s * 16.2, k < 4 ? 33 : 13.6, -24 + (k % 4) * 15), 0x4a525a, METAL)), Pm(at(mark('hazard', 40, 5).rotateY(s * Math.PI / 2), s * 16.1, 23, -2), 0xd8b43a), P(boxAt(3.4, 2.6, 9, s * 14.5, 27.4, 15), 0x16181c, MATT)]), P(slabZ([[-13.5, 0], [13.5, 0], [11, 20], [-11, 20]], 3, 0.8).rotateX(-0.12).translate(0, 10, 36), 0x9aa7b3, METAL), ...SIDES.flatMap(s => [screw(s * 9, 13, 38), screw(s * 8, 26, 36.6)])] : []),
    ];
};
const voxel = (rows, cell, top, fn) => rows.flatMap((row, j) => [...row].flatMap((ch, i) => (ch === '#' ? [P(brick(cell * 0.97, cell * 0.97, 10, (i + 0.5 - row.length / 2) * cell, (top - j - 0.5) * cell, 0, cell * 0.14), fn(i, j), PLASTIC)] : [])));
/** A pixel invader: bevelled blocks, darker toward the feet, with lit eyes in the sprite's gaps. */
export const invaderLook = (rows, color, cell, top, eyes = false) => [...voxel(rows, cell, top, (i, j) => mix(color, eyes ? 0xffffff : 0x000000, eyes ? 0.22 - j * 0.07 : 0.25)), ...(eyes ? SIDES.flatMap(s => [P(brick(cell * 0.9, cell * 0.9, 7, s * 2 * cell, (top - 3.5) * cell, 0, 0.6), 0x101018, GLASS), P(brick(cell * 0.45, cell * 0.45, 1, s * 1.9 * cell, (top - 3.6) * cell, 3.8, 0.2), 0xffffff, LAMP)]) : [])];

// --- Things to pick up, fly through, switch on -------------------------------------------------------------------------------------------
export const balloonLook = color => [
    P(turned([[0, -18.6], [1.6, -18.2], [5, -15.4], [10.6, -8], [14.4, 1], [15, 6], [13.4, 11.6], [9, 15.8], [4, 17.6], [0, 17.8]], 30), smooth(p => mix(color, 0xffffff, Math.max(0, (p[1] + p[0]) / 90))), CHROME), P(turned([[3, -22], [2.4, -21.4], [1, -19], [1.6, -18]], 14), color, PLASTIC), P(at(ball(3.2, 1, 1.7, 0.4), 6.4, 8.4, 10.6).rotateY(0.05), 0xffffff, PLAIN), P(at(ball(1.2, 1, 1, 0.5), 8.4, 2.4, 11.8), 0xffffff, PLAIN), P(pipe([[0, -21, 0], [1.2, -32, 0.6], [-1, -46, -0.4], [0, -66, 0]], 0.45, 5, 14), 0xf5efe0, CLOTH), ...SIDES.map(s => P(pipe([[0, -22, 0], [s * 4, -20.6, 0], [s * 5, -23.6, 0], [0, -22.4, 0]], 0.5, 5, 10), 0xf5efe0, CLOTH)),
];
/** What is on a cartridge's label: a rocket, a ghost, a crown. */
const ICONS = [
    [[-1.6, -5], [1.6, -5], [2.4, 1], [0, 6.4], [-2.4, 1]],
    [[-4.4, -5.4], [-2.2, -3.6], [0, -5.4], [2.2, -3.6], [4.4, -5.4], [4.4, 1.6], [2.6, 5], [-2.6, 5], [-4.4, 1.6]],
    [[-5, -4], [5, -4], [6, 3.4], [2.6, 0], [0, 5], [-2.6, 0], [-6, 3.4]],
];
export const cartridgeLook = i => {
    const c = [0xff3d9a, 0x2fe0ff, 0xffd23a][i % 3], GREY = 0x5c6072;
    return [
        P(slabZ([[-15, -14], [15, -14], [15, 12], [12.6, 16], [-12.6, 16], [-15, 12]], 6, 1), GREY, PLASTIC), ...range(5, k => P(brick(24 - k * 0.6, 0.9, 6.8, 0, 11.4 + k * 1.15, 0, 0.2), 0x3a3d4b, PLASTIC)), ...SIDES.map(s => P(brick(1.6, 18, 6.6, s * 14, -4, 0, 0.4), 0x4a4e5e, PLASTIC)), P(slabZ([[-11.4, -8.6], [11.4, -8.6], [11.4, 9.4], [-11.4, 9.4]], 1, 0.2).translate(0, 0, 3), 0x16171f, PLASTIC),
        P(slabZ([[-10.4, -7.6], [10.4, -7.6], [10.4, 8.4], [-10.4, 8.4]], 0.8).translate(0, 0, 3.4), smooth(([, y]) => mix(c, 0x1a1030, (3 - y) / 13)), PLASTIC), P(slabZ(ICONS[i % 3], 0.7, 0.15).translate(0, 0, 4), 0xffffff, PLASTIC),
        ...[[-7, 5.6], [7.4, 4], [-6.4, -4.6], [8, -5]].map(([x, y]) => P(at(ball(0.6), x, y, 4), 0xffffff, LAMP)), P(boxAt(20, 4, 3, 0, -16.4, 0), 0x2f6a3a, PLASTIC), ...range(9, k => P(boxAt(1.4, 4.6, 3.6, -8 + k * 2, -16.6, 0), 0xf0c050, CHROME)), ...SIDES.flatMap(s => screw(s * 12.6, -10.6, 3, 1)),
    ];
};
export const hoopLook = () => range(16, i => { const from = i * Math.PI / 8; return [P(new THREE.TorusGeometry(1, 0.085, 14, 6, Math.PI / 8).rotateZ(from), i % 2 ? 0xffffff : 0xf0503e, PLASTIC), P(new THREE.TorusGeometry(1, 0.093, 10, 1, 0.03).rotateZ(from - 0.015), 0xf2b82c, CHROME), ...(i % 2 ? [] : [P(at(ball(0.032, 1, 1, 1, 8, 6), 0, 1, 0.082).rotateZ(from), 0xffe9a0, LAMP), P(at(ball(0.032, 1, 1, 1, 8, 6), 0, 1, -0.082).rotateZ(from), 0xffe9a0, LAMP)])]; });
export const jamLook = () => [
    P(turned([[0, -17.6], [6.6, -17.5], [7.6, -16.4], [8, -13], [7.9, -5], [7, -2.8], [6.4, -2]], 28), smooth(p => mix(0xb01436, 0xe04058, 0.4 + noise(p, 3))), GLASS), ...range(10, i => P(at(ball(1.1, 1, 0.8, 0.5), Math.cos(i * 2.4) * 7.6, -15 + (i * 3.1) % 11, Math.sin(i * 2.4) * 7.6), 0x7a0c22, SLIME)), P(at(tubeY(7.2, 7.2, 2, 26), 0, -1.6, 0), BRASS, METAL),
    P(turned([[10.4, -4.6], [9.4, -2.6], [7.8, -1.2], [8, 0], [6, 1.4], [0, 1.8]], 32), smooth(([x, , z]) => ((Math.floor(x / 2.6) + Math.floor(z / 2.6)) % 2 ? 0xfbf6ea : 0xd6303c)), CLOTH), P(at(new THREE.TorusGeometry(8, 0.6, 7, 28).rotateX(Math.PI / 2), 0, -1.4, 0), 0xf2b82c, CLOTH), ...SIDES.map(s => P(pipe([[0, -1.4, 8.4], [s * 2.8, 0, 9.4], [s * 3.2, -2.4, 9.4], [0, -1.6, 8.6]], 0.45, 5, 10), 0xf2b82c, CLOTH)), // gingham, tied with a bow
    P(slabZ([[-4.6, -14.6], [4.6, -14.6], [4.6, -7.4], [-4.6, -7.4]], 0.7, 0.2).translate(0, 0, 8), 0xeee0c4, PLAIN), P(slabZ([[0, -3], [2.4, 0], [1.8, 1.8], [-1.8, 1.8], [-2.4, 0]], 0.6, 0.15).translate(0, -11, 8.6), 0xd6203a, PLASTIC), P(slabZ([[-1.8, 0], [1.8, 0], [0, 1.6]], 0.6, 0.1).translate(0, -9.4, 8.7), 0x3f9a4e, PLASTIC),
];
export const tapLooks = lazyLooks(() => ({
    post: [
        P(slabY([[-13, -25], [13, -25], [13, -3], [-13, -3]], 178, 1.8).translate(0, 89, 0), timber(0x9a6a40, 0x6e4727), WOOD), P(slabX([[-31, 176], [3, 176], [3, 182], [-14, 190], [-31, 182]], 34, 1.4), timber(0x7a5230, 0x5c3c22, 0), WOOD), P(boxAt(2, 176, 0.6, 7, 88, -2.7), 0x54361e, MATT), ...[24, 100].map(y => P(brick(28, 7, 24, 0, y, -14, 1), 0x4a525a, METAL)), ...around(9, () => at(ball(6, 1, 0.7, 1), 0, 2, 19)).map((g, i) => P(at(g, 0, 0, -14), i % 2 ? 0x8a8f88 : 0xa4a89e, ROCK)),
        P(at(turned([[11, 0], [12, 1], [12, 4], [8, 5.6]], 28).rotateX(Math.PI / 2), 0, 146, -4), BRASS, CHROME), ...around(4, () => at(ball(1.2), 0, 9.6, 1), 'Z').map(g => P(at(g, 0, 146, 0), 0x8a6420, METAL)), P(pipe([[0, 146, -2], [0, 146, 14], [0, 146, 26], [0, 143, 36], [0, 134, 41]], t => 7.2 - Math.sin(t * 3) * 0.6, 20, 20), BRASS, CHROME), P(at(turned([[6.8, -3], [8, -2], [8, 3], [6.8, 4]], 24).rotateX(0.3), 0, 136, 40.6), 0xe8c468, CHROME), P(at(tubeY(5.4, 5.4, 0.6, 20), 0, 132.6, 41), 0x1a1510, MATT),
        P(turned([[9, 140], [10.4, 146], [9, 153], [6, 156], [5, 160], [6, 162], [4, 165], [4, 171]], 26).translate(0, 0, 6), BRASS, CHROME), P(at(ball(2, 1, 1.7, 1), 0, 127.6, 41.4), 0x9fd8f0, GLASS), ...range(3, i => P(pipe([[-12 + i * 5, 4, -2], [-14 + i * 7, 14 + i * 4, 1], [-15 + i * 8, 22 + i * 6, 5]], t => 1 - t * 0.9, 5, 8), 0x4f8f3a, PLASTIC)),          // a drop, and grass at its foot
    ],
    wheel: [P(new THREE.TorusGeometry(17, 3.2, 14, 44).rotateX(Math.PI / 2), 0xd23a32, PLASTIC), ...around(12, () => at(ball(2.4, 0.9, 1.5, 0.7), 0, 0, 19)).map(g => P(g, 0xd23a32, PLASTIC)), ...around(5, () => brick(4.4, 3, 16, 0, 0, 9, 1)).map(g => P(g, 0xb52a26, PLASTIC)), P(turned([[6, -3], [6.4, 0], [5, 3], [0, 3.6]], 24), BRASS, CHROME), P(at(tubeY(2.4, 2.4, 2, 6), 0, 4, 0), STEEL, METAL)],
    nozzle: [
        P(pipe([[0, 0, -8], [0, 0, -3], [0, -0.6, 0], [0, -3, 1.2], [0, -5, 1.4]], () => 2.3, 14, 14), 0xf2b82c, PLASTIC), P(at(turned([[2.2, 0], [3.6, -0.4], [4.2, -2.6], [3.8, -3.2], [0, -3]], 20), 0, -4.4, 1.4), 0xd63a32, PLASTIC), ...around(6, () => at(ball(0.5), 0, 0, 2)).map(g => P(at(g, 0, -7.7, 1.4), 0x2a2d33, MATT)),
        P(at(turned([[2.4, -1.4], [3.3, -1], [3.3, 1], [2.4, 1.4]], 18).rotateX(Math.PI / 2), 0, 0, -7), BRASS, CHROME), P(pipe([[0, 2, -5], [0, 3.6, -2], [0, 3, 1.6]], () => 0.7, 8, 8), STEEL, METAL),
    ],
    reel: [ // coils over a hook, no two alike
        P(brick(8, 6, 14, 0, 98, 0, 1), 0x4a525a, METAL), ...range(6, i => P(at(new THREE.TorusGeometry(19 + (i * 7 % 4), 2.5, 9, 40), (i % 3 - 1) * 1.4, 78 - (i * 5 % 4), -1 + i * 3.4, 0, 0, 0), i % 3 ? 0x2f9a4a : 0x37a855, PLASTIC)),
    ],
}), { tile: 40 });
export const heapLook = () => { // a crater of sand, its rim uneven, with a toy spade's marks and pebbles
    const rim = a => 62 + 13 * Math.sin(a * 3 + 1) + 9 * Math.sin(a * 5 + 2) + 5 * Math.sin(a * 11), R = [126, 118, 104, 92, 84, 76, 64, 50, 40], H = [0, 0.1, 0.42, 0.8, 0.97, 1, 0.7, 0.24, 0];
    const rings = R.map((r, k) => Array.from({ length: 72 }, (_, i) => { const a = i / 72 * Math.PI * 2, j = 1 + 0.03 * Math.sin(a * 9 + k); return [Math.sin(a) * r * j, H[k] * rim(a) + (k > 0 && k < 8 ? 1.6 * Math.sin(a * 23 + k * 2) : 0), Math.cos(a) * r * j]; })), pos = rings.flat(2), index = [];
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 72; i++) { const a = r * 72 + i, b = r * 72 + (i + 1) % 72; index.push(a, b, a + 72, b, b + 72, a + 72); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
    return [P(g, smooth(p => mix(0x8f7a56, 0xb39c74, 0.35 + p[1] / 110 + 0.35 * noise(p, 14))), PLAIN), ...range(16, i => { const a = i * 2.4, r = 100 + (i * 7) % 22; return P(at(ball(2.4 + i % 3, 1, 0.7, 1.2, 8, 6), Math.sin(a) * r, H[2] * rim(a) * (120 - r) / 18, Math.cos(a) * r), i % 2 ? 0x9a9488 : 0xb8a890, ROCK); })];
};
export const dockLook = () => [
    P(slabX([[-10, 0], [50, 0], [50, 1.6], [44, 5], [-10, 5]], 86, 1), 0x24262f, PLASTIC), ...range(5, i => P(boxAt(3, 0.6, 30, -24 + i * 12, 5.2, 26), 0x3c4050, RUBBER)), P(slabX([[-17, 0], [-3, 0], [-3, 70], [-7, 78], [-14, 78], [-17, 72]], 86, 2.4), 0xf1f3f7, PLASTIC), P(brick(72, 12, 3, 0, 22, -2, 1), 0x24262f, PLASTIC), ...SIDES.flatMap(s => [P(brick(10, 5.4, 5, s * 18, 22, 0.6, 1.2), 0xf0c050, CHROME), P(at(tubeY(1.6, 1.6, 74, 12), s * 41, 38, -4), 0xd5d9e4, PLASTIC)]),
    P(slabZ([[-3, -9], [1, -1.4], [-1.6, -1.4], [3.4, 10], [0.4, 1.6], [3, 1.6]].map(([x, y]) => [x * 1.6, y * 1.2]), 1.4, 0.2).translate(0, 54, -2.4), 0x35ff6a, LAMP), P(at(new THREE.TorusGeometry(16, 1.2, 8, 36), 0, 54, -2.8), 0x9aa0ae, PLASTIC), P(brick(30, 1.6, 8, 0, 78, -10.4, 0.5), 0x2f8cff, LAMP), P(pipe([[34, 5, -16], [40, 3, -26], [30, 2, -36], [44, 2, -46]], 1.8, 8, 14), 0x24262f, RUBBER),
];
export const switchLooks = lazyLooks(() => ({
    plate: [P(slabZ([[-20, -31], [20, -31], [23, -28], [23, 28], [20, 31], [-20, 31], [-23, 28], [-23, -28]], 6, 1.8).translate(0, 0, -4), 0xf6f3ec, PLASTIC), P(brick(32, 46, 3, 0, 0, -0.4, 1), 0x2b2d38, PLASTIC), ...SIDES.flatMap(s => screw(0, s * 26.6, -1, 2))],
    rocker: [P(slabX([[-1, -20], [3.4, -20], [6.6, -19], [3, 0], [5.6, 19], [2.6, 20], [-1, 20]], 26, 1.2), smooth(([, y]) => (y > 0 ? 0xd8413a : 0xb5262a)), PLASTIC), P(brick(3, 9, 1, 0, 11, 5.2, 0.3), 0xffffff, LAMP), P(at(new THREE.TorusGeometry(3.6, 1, 8, 22), 0, -11, 5.4), 0xffe4dc, PLASTIC), ...range(4, i => P(brick(20, 0.8, 0.8, 0, 3 + i * 1.6 - 5.4, 3.7, 0.2), 0x8a1c1e, PLASTIC))],
}), { tile: 40 });
export const lostLook = i => [
    () => [ // a rubber duck
        P(rounded([{ z: 9.4, w: 4, top: 3, bottom: -4.6 }, { z: 5, w: 7.4, top: 5, bottom: -6.6 }, { z: -2, w: 8, top: 4.4, bottom: -6.8 }, { z: -8, w: 5.4, top: 4.6, bottom: -4.4 }, { z: -12.6, w: 2, top: 7, bottom: 3.4 }], { seg: 26, rings: 22 }), 0xffcf24, PLASTIC), P(at(ball(5.6, 1, 1, 1, 22, 16), 0, 8.2, 6), 0xffcf24, PLASTIC), P(at(ball(2.8, 1.1, 0.35, 1.2), 0, 7.6, 12), 0xf0702e, PLASTIC), P(at(ball(2.4, 1, 0.3, 1), 0, 6.5, 11.4), 0xd8541c, PLASTIC),
        ...SIDES.flatMap(s => [P(at(ball(1.25, 0.6, 1.15, 1), s * 3.1, 9.8, 10), 0x15151a, CHROME), P(at(ball(0.4), s * 3.6, 10.4, 10.8), 0xffffff, PLAIN), P(at(ball(4.4, 0.35, 0.75, 1.4), s * 7.6, 0.4, -2), 0xf5b91a, PLASTIC)]), P(pipe([[0, 13, 5], [0, 15.4, 4], [0, 14.6, 1.6]], t => 1.2 - t * 0.8, 7, 6), 0xffcf24, PLASTIC), P(turned([[4.8, 0], [5.4, 0.8], [4.8, 1.6]], 22).translate(0, 3, 5.4), 0x3b78c9, CLOTH),
    ],
    () => [ // a spinning top
        P(turned([[0, -9.4], [0.5, -9], [2, -4.8], [7, -2.4], [11.6, 2.6], [12.4, 5], [11.4, 7.4], [6, 9.8], [2.4, 10.6]], 36), smooth(([x, y, z]) => (y > 4 && y < 6.4 ? 0xf2b82c : y >= 6.4 ? [0x3b78c9, 0xffffff][(Math.floor((Math.atan2(x, z) + Math.PI) / (Math.PI / 6)) % 2)] : 0xd23a32)), TIN), ...around(8, () => at(ball(0.9), 0, 5.2, 12.3)).map(g => P(g, 0xffffff, PLASTIC)), P(turned([[1.3, 10], [1.1, 18], [0, 18]], 14), timber(0xe8d0a0, 0xc09a60), WOOD), P(at(ball(2.6), 0, 20, 0), 0xd23a32, PLASTIC),
    ],
    () => { // a paper boat
        return [
            ...SIDES.map(s => P(slabZ([[-15.6, 5], [15.6, 5], [9, -6], [-9, -6]], 0.6).rotateX(-s * 0.32).translate(0, 0, s * 4), s > 0 ? 0xb4b0a4 : 0xa8a498, PLAIN)), P(slabX([[-4, -6], [4, -6], [5, -4], [-5, -4]], 18, 0.2), 0xa09c92, PLAIN), ...SIDES.map(s => P(slabX([[-0.4, 5.4], [0.4, 5.4], [3.6, -5], [-3.6, -5]], 0.8, 0.1).rotateZ(-s * 0.56).translate(s * 12, 0, 0), 0xaeaa9e, PLAIN)), ...SIDES.map(s => P(slabZ([[-8, 0], [8, 0], [0, 15]], 0.5).rotateX(-s * 0.18).translate(0, 3, s * 2.6), s > 0 ? 0xb8b4a8 : 0xa4a8aa, PLAIN)),
            ...[0, 1, 2].map(k => P(boxAt(9 - k * 2, 0.25, 0.3, 0, 0.6 - k * 1.6, 5.6 - k * 0.55), 0x9ab4d0, PLAIN)), P(bar([0, 15, 0], [0, 23, 0], 0.4), 0xb8864a, WOOD), P(slabZ([[0, 17], [8, 20], [0, 23]], 0.5, 0.05), 0xd23a32, PLAIN),
        ];
    },
][i % 3]();
/** Its pea-shooter, turning on its post; and an axle with its two wheels, turning about x. */
export const truckGunLook = () => [P(ball(3.8, 1, 0.9, 1, 16, 10), 0x33373d, METAL), P(bar([0, 0, 0], [0, 0, 18], 2, 1.5, 14), 0x33373d, METAL), P(bar([0, 0, 17], [0, 0, 21], 2.3, 2.3, 14), 0xf2b82c, METAL), P(at(tubeZ(1.3, 1.3, 0.4, 12), 0, 0, 21.1), 0x101114, MATT)];
export const truckAxleLook = () => [P(tubeX(1.2, 1.2, 24, 8), 0x33373d, METAL), ...SIDES.flatMap(s => { const x = s * 12; return [P(at(turned([[4.4, -3], [7.2, -3.2], [8, -2], [8, 2], [7.2, 3.2], [4.4, 3]], 24).rotateZ(Math.PI / 2), x, 0, 0), 0x1c1e22, RUBBER), P(at(tubeX(4.6, 4.6, 5.6, 20), x, 0, 0), 0xf2b82c, PLASTIC), P(at(ball(1.9, 1, 1, 1), x + Math.sign(x) * 2.8, 0, 0), STEEL, CHROME), ...around(12, () => boxAt(6.2, 1.4, 1.6, 0, 7.8, 0), 'X').map(g => P(at(g, x, 0, 0), 0x26292e, RUBBER))]; })];
/** What is thrown: a juggling ball in two colours, a clod of earth. */
export const ballLook = c => [P(ball(1, 1, 1, 1, 24, 14), ([x, y, z]) => (Math.floor((Math.atan2(x, z) + Math.PI) / (Math.PI / 3)) % 2 ? c : 0xfff6e2), PLASTIC), ...SIDES.map(s => P(at(ball(0.34, 1, 0.4, 1), 0, s * 0.94, 0), c, PLASTIC))];
export const clodLook = () => [...range(6, i => P(at(ball(0.62 + (i % 3) * 0.12, 1, 0.8, 1, 7, 5), Math.sin(i * 2.4) * 0.45, (i % 3 - 1) * 0.4, Math.cos(i * 2.4) * 0.45), [0x7d5a34, 0x94703f, 0x5e4226][i % 3], ROCK))];
