/**
 * The garden behind the shed as it stands before anything moves: the shed with its window and its tools, a board fence, flower beds,
 * the rain barrel on its side, a watering can, flower pots, the box the dinosaur came in, a gnome, bricks, the old apple tree with a ladder.
 * The earth itself, and whatever moves on it, is in fossilPlay.js; the measures in fossilMap.js.
 *
 *   buildGarden   (arena) => { group, blades: null }: the `build` of world/bedroom/index.js enterRoom
 *
 * Every y is measured from the ground. Hela is 60 long and a toy: a daisy comes up to her cab. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, profile } from '../../core/meshkit.js';
import { ball, block, canvasTexture, cushion, cyl, groundShade, inside, put, sheet, speckle, stream, surface, tube } from '../../world/roomKit.js';
import { BARREL, BASIN, BRICKS, CAN, GNOME, KIT, LAND, LINE, POTS, TREE } from './fossilMap.js';

const F = groundLevel, TAU = Math.PI * 2, WOOD = 0x9a6b42, OLD = 0x7d5a3c, DARK = 0x2c2a2a, STEEL = 0xa2abb2, CLAY = 0xc4683e, GREEN = 0x4f8a3a, LEAF = 0x5f9c40, RED = 0xd2452f, CREAM = 0xf5ead2, YELLOW = 0xf6c23a;
const EDGE = 250, X = LAND.x + EDGE, Z = LAND.z + EDGE; // fence and shed stand back from the dig, so that nobody has them in the camera

function lawn(group) {
    const map = canvasTexture(512, 512, (c, w, h) => { const r = stream(3); c.fillStyle = '#6f9240'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 9000, ['rgba(50,90,26,0.35)', 'rgba(170,190,90,0.3)', 'rgba(110,150,56,0.5)'], 0.7, 2.6); for (let i = 0; i < 1500; i++) { c.strokeStyle = ['rgba(60,100,30,0.5)', 'rgba(150,180,80,0.45)'][i % 2]; c.lineWidth = 1.4; const x = r(0, w), y = r(0, h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + r(-4, 4), y - r(5, 12)); c.stroke(); } }, [1, 1]);
    const mat = surface(map, 1), far = 3200, add = (x0, z0, x1, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv, m = new THREE.Mesh(g, mat); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 260, uv.getY(i) * (z1 - z0) / 260); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, F, (z0 + z1) / 2); m.receiveShadow = true; group.add(m); };
    add(-far, LAND.z, far, far); add(-far, -far, far, -LAND.z); add(-far, -LAND.z, -LAND.x, LAND.z); add(LAND.x, -LAND.z, far, LAND.z);
}
function shed(group, matt, lit) {
    const w = 1240, h = 660, z = Z, r = stream(9), t = inside(matt, 120, 0, z); // its wall looks south, at the dig
    for (let i = 0; i < 26; i++) t(cushion(w / 26 - 2, h, 12, 3), [0x8c6844, 0x977250, 0x7f5d3c, 0xa07a54][Math.floor(r(0, 4))], -w / 2 + (i + 0.5) * w / 26, h / 2 + 12, 0); t(block(w + 20, 34, 60), 0x8a8378, 0, 8, 18); t(block(w, h, 40), OLD, 0, h / 2, 30);
    for (const y of [150, 520]) t(cushion(w, 26, 8, 3), OLD, 0, y, -9); for (const s of [-1, 1]) t(cushion(30, h + 20, 22, 5), 0x6e4f34, s * w / 2, h / 2 + 10, -4);
    t(profile([[-w / 2 - 70, 0], [w / 2 + 70, 0], [w / 2 + 70, 26], [-w / 2 - 70, 26]], 320, 2), 0x6a4438, 0, h + 20, 100, { rx: -0.1 }); for (let i = 0; i < 24; i++) t(cushion(w / 24, 20, 330, 5), i % 2 ? 0x8d4a3a : 0x7f4032, -w / 2 - 40 + (i + 0.5) * (w + 80) / 24, h + 46, 90, { rx: -0.1 });
    // Door, window with a lamp on the sill, a row of tools
    t(cushion(230, 480, 16, 4), 0x3f7f86, 360, 250, -10); for (const y of [120, 390]) t(cushion(214, 28, 8, 3), 0x2f656c, 360, y, -20); t(cushion(28, 330, 8, 3), 0x2f656c, 360, 255, -20, { rz: 0.66 }); t(ball(11, 14), YELLOW, 268, 250, -26);
    t(cushion(270, 214, 14, 4), CREAM, -120, 400, -8); lit.push(put(new THREE.BoxGeometry(238, 180, 4), 0xffdf9a, 0, 400, z - 14)); t(cushion(12, 190, 8, 2), CREAM, -120, 400, -18); t(cushion(244, 12, 8, 2), CREAM, -120, 400, -18); t(cushion(300, 16, 50, 4), CREAM, -120, 288, -24); for (let i = 0; i < 5; i++) { t(cyl(17, 13, 26, 16), CLAY, -220 + i * 50, 309, -30); for (let k = 0; k < 6; k++) t(ball(9, 8), [RED, 0xff8fb0, CREAM, RED, 0xffb050][i], -220 + i * 50 + Math.cos(k) * 11, 334 + (k % 3) * 6, -30 + Math.sin(k) * 9); }
    const tool = (x, top, tip) => { t(cyl(6, 6, 330, 10), WOOD, x, 200, -30, { rx: 0.07 }); for (const [g, c, y, o = {}] of tip) t(g, c, x, y, -42, o); };
    tool(-420, 0, [[cushion(74, 104, 8, 4), STEEL, 52]]); tool(-500, 0, [[cushion(110, 12, 12, 4), GREEN, 40], ...[-48, -32, -16, 0, 16, 32, 48].map(q => [cyl(2.4, 2.4, 40, 6).translate(q, 0, 0), STEEL, 20])]); t(new THREE.TorusGeometry(64, 11, 10, 34), GREEN, 180, 200, -24); t(new THREE.TorusGeometry(56, 10, 10, 34), LEAF, 180, 200, -38); t(cyl(12, 12, 44, 12), DARK, 180, 262, -20, { rx: Math.PI / 2 });
    t(cyl(11, 11, h - 30, 14), 0x8a949a, 600, h / 2, -26); // the pipe the barrel once stood under
}
function fence(matt) {
    const r = stream(21), side = (x0, z0, x1, z1, yaw) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 62); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, h = r(330, 352), c = [0xc9a878, 0xbd9a6a, 0xd2b487, 0xb48f60][Math.floor(r(0, 4))]; matt.push(put(profile([[-27, 0], [27, 0], [27, h - 30], [0, h], [-27, h - 30]], 9, 1.5), c, x, 0, z, { ry: yaw, rz: r(-0.012, 0.012) })); } for (const y of [90, 260]) matt.push(put(cushion(l, 22, 10, 3), 0xa5835a, (x0 + x1) / 2, y, (z0 + z1) / 2, { ry: yaw })); };
    side(-X, -Z - 500, -X, Z, Math.PI / 2); side(X, -Z - 500, X, Z, Math.PI / 2); side(-X, Z, -500, Z, 0);
    // The board round the dig, and the beds behind it
    const board = (x, z, w, d) => matt.push(put(cushion(w, 12, d, 3), 0xb08a5a, x, 3, z)); board(0, LAND.z + 5, 2 * LAND.x + 20, 10); board(0, -LAND.z - 5, 2 * LAND.x + 20, 10); board(LAND.x + 5, 0, 10, 2 * LAND.z); board(-LAND.x - 5, 0, 10, 2 * LAND.z);
    for (let i = 0; i < 74; i++) { // flowers, as tall as a house to her
        const s = i % 3, x = s === 0 ? -LAND.x - r(60, 215) : s === 1 ? LAND.x + r(60, 215) : r(-LAND.x, LAND.x), z = s === 2 ? LAND.z + r(60, 200) : r(-LAND.z, LAND.z), h = r(46, 150), t = inside(matt, x, 0, z, { ry: r(0, 6) }), c = [0xffffff, 0xffd23a, 0xff7a9a, 0x9a6ae0, 0xff9a3a][Math.floor(r(0, 5))], n = c === 0x9a6ae0 ? 5 : 9, q = r(8, 15), lean = r(-10, 10);
        t(tube([[0, 0, 0], [lean * 0.4, h * 0.5, 0], [lean, h, 0]], 1.8, 8, 5), GREEN); for (let k = 0; k < 3; k++) t(cushion(6, 2, 30, 1), LEAF, Math.sin(k * 2.1) * 11, h * (0.12 + k * 0.17), Math.cos(k * 2.1) * 11, { ry: k * 2.1, rx: -0.5 }); for (let k = 0; k < n; k++) { const a = k / n * TAU; t(ball(q * 0.55, 8), c, lean + Math.cos(a) * q * 0.85, h + Math.sin(a) * q * 0.45 + 2, Math.sin(a) * q * 0.72, { sy: 0.45 }); } t(ball(q * 0.45, 10), c === 0xffd23a ? 0x8a5a20 : YELLOW, lean, h + 4, 0);
    }
}
function things(group, matt, wet) {
    let t = inside(matt, BARREL.x, 0, BARREL.z, { ry: LINE.heading }); // the barrel, on its side in a cradle, its mouth over the puddle
    for (const z of [-44, 30]) { t(cushion(112, 18, 14, 4), OLD, 0, 9, z); for (const s of [-1, 1]) t(cushion(16, 46, 14, 4), OLD, s * 42, 26, z, { rz: s * 0.5 }); }
    { const n = 16, R = 46, y = 62; for (let i = 0; i < n; i++) { const a = i / n * TAU; t(cushion(18.6, 7, BARREL.long, 2.4), [0x3f6f9a, 0x4a7ca8, 0x386690][i % 3], Math.sin(a) * R, y + Math.cos(a) * R, 0, { rz: -a }); } for (const z of [-54, 0, 54]) t(new THREE.TorusGeometry(R + 4, 3.2, 8, 40), STEEL, 0, y, z); t(cyl(R, R, 5, 30), 0x32597c, 0, y, -BARREL.long / 2 + 6, { rx: Math.PI / 2 }); t(cyl(R - 3, R - 3, 3, 30), 0x16242c, 0, y, 40, { rx: Math.PI / 2 }); }
    wet.push(put(tube([[BARREL.x + LINE.dx * 60, 24, BARREL.z + LINE.dz * 60], [BARREL.x + LINE.dx * 78, 17, BARREL.z + LINE.dz * 78], [BASIN.x - LINE.dx * 14, -9, BASIN.z - LINE.dz * 14]], 10, 16, 10), 0x9fd4e6, 0, 0, 0));
    // The watering can
    t = inside(matt, CAN.x, 0, CAN.z, { ry: 1.2 }); t(cyl(36, 39, 74, 26), 0x4f9f6a, 0, 37); t(new THREE.TorusGeometry(36, 3, 8, 30), 0x3c8054, 0, 74, 0, { rx: Math.PI / 2 }); t(cyl(33, 33, 2, 24), 0x1f3a2c, 0, 73); t(tube([[34, 20, 0], [66, 48, 0], [92, 92, 0]], 7, 12, 10), 0x4f9f6a); t(cyl(19, 9, 16, 18), 0x3c8054, 97, 100, 0, { rz: -0.6 }); t(tube([[-32, 66, 0], [-58, 96, 0], [0, 122, 0], [20, 76, 0]], 5, 20, 8), 0x3c8054);
    // Flower pots, one in another; one is broken
    t = inside(matt, POTS.x, 0, POTS.z); for (const [i, y] of [0, 22, 44].entries()) { t(cyl(33 - i, 25 - i, 44, 24), [CLAY, 0xb85c34, 0xcf7548][i], 0, 22 + y); t(cyl(36 - i, 36 - i, 11, 24), CLAY, 0, 42 + y); } t(cyl(26, 19, 34, 20), 0xb85c34, 62, 19, 26, { rx: Math.PI / 2, rz: 0.5 });
    // The box it came in
    { const { x, z, w, d, h } = KIT, face = canvasTexture(768, 1000, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b6fae'); g.addColorStop(1, '#6fb7d8'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#d8b070'; c.fillRect(0, H * 0.72, W, H * 0.28); c.fillStyle = '#ffd23a'; c.save(); c.translate(W / 2, 150); c.rotate(-0.05); c.font = 'bold 132px sans-serif'; c.textAlign = 'center'; c.lineWidth = 18; c.strokeStyle = '#7a1f1a'; c.strokeText('ODKOP', 0, 0); c.fillText('ODKOP', 0, 0); c.font = 'bold 96px sans-serif'; c.strokeText('DINOZAURA!', 0, 108); c.fillText('DINOZAURA!', 0, 108); c.restore();
        // He, as he should look: with all his plates
        c.strokeStyle = '#fff4d8'; c.fillStyle = '#fff4d8'; c.lineCap = 'round'; c.lineWidth = 26; c.beginPath(); c.moveTo(90, 640); c.quadraticCurveTo(220, 560, 300, 520); c.quadraticCurveTo(420, 450, 540, 540); c.quadraticCurveTo(590, 600, 640, 580); c.stroke(); for (let i = 0; i < 6; i++) { c.lineWidth = 13; c.beginPath(); c.arc(330 + i * 36, 560, 48, 0.2, 2.6); c.stroke(); c.fillStyle = i === 3 ? '#ff6a4a' : '#f0a860'; c.beginPath(); const x = 270 + i * 50, y = 505 - Math.sin(i * 0.62) * 36; c.moveTo(x - 24, y); c.lineTo(x, y - 66); c.lineTo(x + 24, y); c.fill(); } c.fillStyle = '#fff4d8'; for (const x of [330, 500]) c.fillRect(x, 580, 24, 130); c.beginPath(); c.ellipse(660, 566, 58, 38, 0.2, 0, TAU); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(674, 556, 10, 0, TAU); c.fill();
        c.fillStyle = '#c8322a'; c.beginPath(); c.arc(630, 850, 92, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 60px sans-serif'; c.textAlign = 'center'; c.fillText('6+', 630, 870); c.font = 'bold 44px sans-serif'; c.fillStyle = '#5a3a1a'; c.textAlign = 'left'; c.fillText('42 kości w środku*', 50, 830); c.font = '28px sans-serif'; c.fillText('* powinno być', 50, 880); });
        t = inside(matt, x, 0, z, { ry: 0 }); t(block(w, h, d), 0x3a7cb4, 0, h / 2, 0); t(cushion(w * 0.96, 5, 60, 2), 0x4a8cc4, 0, h + 4, -d / 2 - 18, { rx: 0.7 }); t(cushion(w * 0.96, 5, 40, 2), 0x4a8cc4, 0, h + 8, d / 2 + 12, { rx: -0.8 }); group.add(sheet(w, h, surface(face, 0.8), x, h / 2, z + d / 2 + 0.8, { rx: 0 }), sheet(w, h, surface(face, 0.8), x, h / 2, z - d / 2 - 0.8, { rx: 0, ry: Math.PI })); t(cushion(10, 4, 88, 2), WOOD, w / 2 + 26, 3, 6, { ry: 0.4 }); t(cushion(26, 6, 22, 3), 0xe8d8b0, w / 2 + 44, 4, 46, { ry: 0.4 }); } // and its brush
    // The gnome, who has seen it all
    t = inside(matt, GNOME.x, 0, GNOME.z, { ry: -1.9 }); t(cyl(26, 27, 8, 22), 0x7a8a6a, 0, 4); for (const s of [-1, 1]) t(cushion(17, 13, 26, 5), 0x4a3020, s * 10, 14, 4); t(cyl(17, 22, 38, 22), 0x3a6ab8, 0, 36); t(new THREE.TorusGeometry(20, 3, 8, 26), DARK, 0, 32, 0, { rx: Math.PI / 2 }); t(ball(14, 18), 0xf2c09a, 0, 63, 2); t(new THREE.ConeGeometry(15, 34, 18), 0xf4f0e8, 0, 48, 9, { rx: Math.PI + 0.25, sz: 0.6 }); t(ball(4.2, 10), 0xe89a7a, 0, 62, 16); for (const s of [-1, 1]) { t(ball(2, 8), DARK, s * 5.4, 67, 14); t(cushion(9, 26, 10, 4), 0x3a6ab8, s * 21, 42, 6, { rx: -0.5 }); } t(new THREE.ConeGeometry(16.5, 42, 20), RED, 0, 90, -1, { rx: -0.12 }); t(cyl(2.6, 2.6, 80, 8), WOOD, 27, 42, 18); t(cushion(20, 22, 3, 2), STEEL, 27, 8, 18);
    // Bricks, and a snail on them
    t = inside(matt, BRICKS.x, 0, BRICKS.z); for (const [x, y, z, a] of [[-30, 12, 0, 0], [30, 12, 0, 0], [0, 36, 0, 0.1]]) { t(cushion(56, 23, 46, 3), [0xb5573a, 0xc4664a, 0xa84c32][Math.abs(x) % 7 % 3], x, y, z, { ry: a }); for (const q of [-14, 0, 14]) t(cyl(4.4, 4.4, 1, 12), 0x6a2c1c, x + q, y + 11.6, z); } t(ball(9, 16), 0xd8a060, 6, 57, 4, { sz: 0.6 }); t(new THREE.TorusGeometry(5, 1.6, 6, 18), 0x9a6a38, 6, 57, 9); t(cushion(28, 5, 9, 2.4), 0xe0cba0, 10, 49, 4); for (const s of [-1, 1]) t(cyl(0.7, 0.7, 9, 5), 0xe0cba0, 22, 56, 4 + s * 2.4, { rz: -0.3 });
}
function tree(matt) {
    const { x, z, r: R } = TREE, t = inside(matt, x, 0, z), r = stream(33); t(tube([[0, -10, 0], [6, 180, 4], [-10, 380, -6], [10, 620, 10]], R - 4, 22, 14), 0x7a5a42); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; t(tube([[0, 46, 0], [Math.sin(a) * 34, 24, Math.cos(a) * 34], [Math.sin(a) * 88, -4, Math.cos(a) * 88]], 14, 10, 8), 0x6e503a); } for (let k = 0; k < 22; k++) { const a = r(0, TAU), y = r(40, 500); t(cushion(5, r(40, 90), 5, 2), 0x5f4532, Math.sin(a) * (R - 4), y, Math.cos(a) * (R - 4)); }
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; t(tube([[0, 540, 0], [Math.sin(a) * 160, 640, Math.cos(a) * 160], [Math.sin(a) * 330, 690 + k * 14, Math.cos(a) * 330]], 19, 12, 8), 0x7a5a42); } for (let k = 0; k < 64; k++) { const a = r(0, TAU), d = r(60, 420), y = 640 + r(0, 220) - d * 0.12; t(new THREE.IcosahedronGeometry(r(56, 104), 1), [0x5f9c40, 0x528a36, 0x74ae4c, 0x669f3c][k % 4], Math.sin(a) * d, y, Math.cos(a) * d, { sy: 0.7 }); if (k % 5 === 0) t(ball(14, 12), RED, Math.sin(a) * d, y - 66, Math.cos(a) * d); }
    // A ladder leans on it: up there is the tree house
    const u = inside(matt, x + 66, 0, z + 34, { ry: 1.1 }); for (const s of [-1, 1]) u(cushion(9, 640, 12, 3), 0xd2a868, s * 30, 310, 62, { rx: -0.18 }); for (let k = 0; k < 14; k++) u(cyl(4.6, 4.6, 60, 10), 0xe0bc80, 0, 24 + k * 44, 114 - k * 7.9, { rz: Math.PI / 2 });
}
/** The other end of the garden: a hedge, and the house, where nobody has thought of him since June. */
function house(matt, lit) {
    const r = stream(44), z = -1900; for (let i = 0; i < 46; i++) matt.push(put(new THREE.IcosahedronGeometry(r(120, 170), 1), [0x3f7434, 0x487f3a, 0x37682e][i % 3], -2300 + i * 102, r(50, 110), z + r(-50, 50), { sy: 1.1 }));
    const t = inside(matt, 500, 0, z - 900), glow = inside(lit, 500, 0, z - 900); t(block(1700, 900, 800), 0xf0dfc0, 0, 450, 0); t(profile([[-960, 0], [960, 0], [620, 520], [-620, 520]], 900, 8), 0xa8503a, 0, 890, 0); t(block(130, 420, 130), 0xb8674a, 420, 1330, 0); for (const y of [330, 660]) for (const x of [-600, -200, 200, 600]) { t(cushion(210, 230, 20, 6), 0xffffff, x, y, 402); (y > 500 && x === 200 ? glow : t)(block(180, 200, 10), y > 500 && x === 200 ? 0xffdf9a : 0x8fb4c8, x, y, 414); }
}
export function buildGarden() {
    const group = new THREE.Group(), matt = [], wet = [], lit = []; lawn(group); shed(group, matt, lit); fence(matt); house(matt, lit); things(group, matt, wet); tree(matt);
    const m = new THREE.Mesh(groundShade(bake(matt), 34, 0.76), kitMaterial({ flatShading: false, metalness: 0, roughness: 0.86, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; group.add(m);
    group.add(new THREE.Mesh(bake(lit), new THREE.MeshBasicMaterial({ vertexColors: true })), new THREE.Mesh(bake(wet), kitMaterial({ flatShading: false, roughness: 0.1, transparent: true, opacity: 0.75 })));
    return { group, blades: null };
}
