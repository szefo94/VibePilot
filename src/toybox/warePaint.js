/**
 * The pictures on the things of the tasks and on the bosses who take turns (waresLook.js, rivalLooks.js): one sheet for all of them, so that a toy
 * with a label, a grain and a sticker is still one mesh with one material.
 *
 *   sheet()          the texture, painted the first time it is asked for; its size follows the graphics level
 *   region(name)     where a picture is on it → [u, v, w, h], v upwards
 *   whiteSpot()      [u, v] of a place without a picture
 *   SURFACES         the pictures that are a material (wood, fur, knit …) and how many units one of them covers; the others are labels
 *
 * The surfaces are nearly white: they are multiplied by the colour of the part. Where a sticker is not painted, there is nothing of it. Nothing three.js is built when this module loads.
 */
import { speckle, star, stream } from '../world/roomKit.js';
import { tex } from './rooms/lookKit.js';

const TAU = Math.PI * 2, RED = '#c8402f', BLUE = '#2f6ba6', YELLOW = '#e4ae3a', GREEN = '#4b8f4c', CREAM = '#f5ecd6', INK = '#2c2a33', FONT = '"Trebuchet MS", "Verdana", sans-serif';
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, turn, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 4) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(q => c.lineTo(...q)); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(q => c.lineTo(...q)); c.closePath(); c.fill(); };
const text = (c, str, x, y, size, color, { edge = null, turn = 0, wide = 999, weight = 900 } = {}) => { c.save(); c.translate(x, y); c.rotate(turn); c.font = `${weight} ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = edge; c.strokeText(str, 0, 0, wide); } c.fillStyle = color; c.fillText(str, 0, 0, wide); c.restore(); };
const stars = (c, x, y, r, color) => { c.fillStyle = color; star(c, x, y, r); c.fill(); };
const scratches = (c, w, h, r, k, a = 0.16) => { for (let i = 0; i < k; i++) { const x = r(0, w), y = r(0, h), t = r(0, TAU), l = r(4, w / 5); line(c, [[x, y], [x + Math.cos(t) * l, y + Math.sin(t) * l]], `rgba(${i % 2 ? '255,255,255' : '60,48,40'},${r(a / 3, a)})`, r(0.6, 1.6)); } };
/** A flower of a folk pattern. */
const bloom = (c, x, y, r, petal, heart) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; disc(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, petal); } disc(c, x, y, r * 0.38, heart); };

const surfaces = {
    wood(c, w, h) { // the grain runs up the picture
        const r = stream(501); box(c, 0, 0, w, h, '#f1e7da');
        for (let i = 0; i < 12; i++) box(c, r(0, w), 0, r(6, 30), h, `rgba(${i % 2 ? '150,104,62' : '255,248,236'},${r(0.05, 0.16)})`);
        for (let i = 0; i < 70; i++) { const x = r(0, w), a = r(1, 5), f = r(0.6, 1.8), q = r(0, 6), pts = []; for (let y = 0; y <= h; y += 10) pts.push([x + Math.sin(y / h * TAU * f + q) * a, y]); line(c, pts, `rgba(112,68,34,${r(0.08, 0.34)})`, r(0.5, 1.8)); }
        for (const [x, y] of [[w * 0.3, h * 0.3], [w * 0.72, h * 0.74]]) for (let k = 7; k > 0; k--) { c.strokeStyle = `rgba(96,54,24,${0.44 - k * 0.045})`; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y, k * 1.7, k * 4.2, 0.06, 0, TAU); c.stroke(); }
    },
    fur(c, w, h) { // short hair, lying along v
        const r = stream(502); box(c, 0, 0, w, h, '#d9d4ce');
        for (let i = 0; i < 2600; i++) { const x = r(0, w), y = r(0, h), l = r(7, 17), b = r(-3, 3), v = r(); c.strokeStyle = v < 0.45 ? `rgba(70,56,48,${r(0.14, 0.34)})` : `rgba(255,252,246,${r(0.2, 0.55)})`; c.lineWidth = r(0.7, 1.7); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + b, y + l / 2, x + b * 1.8, y + l); c.stroke(); }
    },
    knit(c, w, h) {
        const r = stream(503), s = w / 16; box(c, 0, 0, w, h, '#9a948e');
        for (let y = -s; y < h + s; y += s * 0.8) for (let x = 0; x < w; x += s) for (const k of [-1, 1]) disc(c, x + s / 2 + k * s * 0.23, y, s * 0.2, `rgb(${Array(3).fill(Math.round(r(226, 255))).join()})`, s * 0.48, k * 0.5);
    },
    worn(c, w, h) { // enamel and plastic that have been played with
        const r = stream(504); box(c, 0, 0, w, h, '#f7f5f1'); speckle(c, w, h, r, 30, ['rgba(90,74,60,0.05)', 'rgba(255,255,255,0.3)'], 8, 30); scratches(c, w, h, r, 90, 0.24); speckle(c, w, h, r, 46, ['rgba(70,56,46,0.4)', 'rgba(255,255,255,0.5)'], 0.5, 1.6);
    },
    brushed(c, w, h) { const r = stream(505); box(c, 0, 0, w, h, '#e9ecee'); for (let x = 0; x < w; x++) box(c, x, 0, 1, h, `rgba(${r() < 0.5 ? '70,80,90' : '255,255,255'},${r(0.01, 0.1)})`); scratches(c, w, h, r, 20, 0.2); },
    cloth(c, w, h) { const r = stream(506); box(c, 0, 0, w, h, '#efece6'); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const up = (x + y) / 4 % 2; box(c, x + 0.4, y + 0.4, 3.2, 3.2, `rgba(${up ? '255,255,255' : '80,70,66'},${r(0.08, 0.24)})`); } },
    sponge(c, w, h) { const r = stream(507); box(c, 0, 0, w, h, '#f2e2c6'); speckle(c, w, h, r, 260, ['rgba(140,86,36,0.3)', 'rgba(255,246,220,0.6)', 'rgba(120,70,26,0.42)'], 1, 4.6); },
    clay(c, w, h) { const r = stream(508); box(c, 0, 0, w, h, '#f0e6de'); for (let y = 0; y < h; y += 3) box(c, 0, y, w, 1.4, `rgba(110,60,36,${r(0, 0.13)})`); speckle(c, w, h, r, 110, ['rgba(255,255,255,0.34)', 'rgba(110,60,40,0.22)'], 0.8, 5); },
    carbon(c, w, h) { const s = w / 16; box(c, 0, 0, w, h, '#8a8d96'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) box(c, x * s, y * s, s - 0.6, s - 0.6, (x + y) % 4 < 2 ? '#c8ccd4' : '#6c707a'); },
};
export const SURFACES = { wood: 60, fur: 62, knit: 46, worn: 60, brushed: 50, cloth: 46, sponge: 44, clay: 48, carbon: 40 };

const FLAVOURS = [['BOMBA', 'wiśnia', RED, '#f7dc8a'], ['LODOWA', 'mięta', BLUE, '#bfe6ee'], ['SŁONKO', 'cytryna', '#d9982a', '#fff3b0'], ['ŻABKA', 'agrest', GREEN, '#d8efae']];
const can = ([name, taste, c1, c2], k) => (c, w, h) => {
    const r = stream(530 + k); box(c, 0, 0, w, h, c1); poly(c, [[0, h * 0.72], [w * 0.5, h * 0.48], [w, h * 0.72], [w, h], [w * 0.5, h * 0.8], [0, h]], c2);
    for (let i = 0; i < 22; i++) { const q = r(2, 7); disc(c, r(0, w), r(h * 0.5, h), q, 'rgba(255,255,255,0.28)'); disc(c, r(0, w), r(0, h), 1.6, 'rgba(255,255,255,0.5)'); }
    for (const y of [3, h - 3]) box(c, 0, y - 2, w, 4, c2); text(c, name, w / 2, h * 0.34, 38, '#fffaf0', { edge: INK, turn: -0.06, wide: w * 0.86 }); text(c, taste, w / 2, h * 0.66, 18, INK, { wide: w * 0.6 });
    for (let i = 0; i < 9; i++) box(c, 6 + i * 2.6, h * 0.8, i % 3 ? 1.1 : 1.8, h * 0.13, INK);
};
const paintTin = (name, col, k) => (c, w, h) => { const r = stream(540 + k); box(c, 0, 0, w, h, CREAM); box(c, 0, 0, w, 9, col); box(c, 0, h - 9, w, 9, col); disc(c, w * 0.2, h / 2, h * 0.3, col); for (let i = 0; i < 6; i++) disc(c, w * 0.2 + r(-26, 26), h / 2 + r(-24, 28), r(2, 6), col); text(c, 'EMALIA', w * 0.63, h * 0.35, 25, INK); text(c, name, w * 0.63, h * 0.63, 17, col, { wide: w * 0.5 }); scratches(c, w, h, r, 14, 0.3); };
const face = (bg, paint) => (c, w, h) => { box(c, 0, 0, w, h, bg); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 4; c.strokeRect(7, 7, w - 14, h - 14); paint(c, w, h); scratches(c, w, h, stream(w + bg.length * 7), 10, 0.3); };
const letter = (ch, bg, color) => face(bg, (c, w, h) => text(c, ch, w / 2, h / 2 + 4, 66, color, { edge: '#fffaf0' }));

const labels = {
    can0: [200, 124, can(FLAVOURS[0], 0)], can1: [200, 124, can(FLAVOURS[1], 1)], can2: [200, 124, can(FLAVOURS[2], 2)], can3: [200, 124, can(FLAVOURS[3], 3)],
    tin0: [200, 84, paintTin('czerwień', RED, 0)], tin1: [200, 84, paintTin('błękit', BLUE, 1)], tin2: [200, 84, paintTin('słoneczna', '#d9982a', 2)], tin3: [200, 84, paintTin('trawiasta', GREEN, 3)],
    syrup: [200, 78, (c, w, h) => { box(c, 0, 0, w, h, CREAM); c.strokeStyle = RED; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); text(c, 'SYROP', w / 2, 30, 30, RED); text(c, 'babci Zosi', w / 2, 57, 15, INK); for (const x of [26, w - 26]) { disc(c, x, 44, 9, RED); line(c, [[x, 36], [x + 4, 24]], GREEN, 3); } }],
    blockA: [96, 96, letter('A', CREAM, RED)], blockB: [96, 96, letter('B', CREAM, BLUE)], blockC: [96, 96, letter('C', CREAM, GREEN)], block7: [96, 96, letter('7', CREAM, '#d9982a')],
    blockCat: [96, 96, face('#f0e2bc', c => { disc(c, 48, 54, 25, INK, 22); for (const s of [-1, 1]) { poly(c, [[48 + s * 24, 50], [48 + s * 22, 20], [48 + s * 6, 34]], INK); disc(c, 48 + s * 10, 51, 5, '#f4d14a', 6); disc(c, 48 + s * 10, 51, 1.8, INK, 5); for (const d of [-3, 3]) line(c, [[48 + s * 8, 62 + d / 2], [48 + s * 34, 60 + d * 2]], CREAM, 1.3); } disc(c, 48, 60, 3, '#e88a8a'); })],
    blockBoat: [96, 96, face('#cfe3ea', c => { poly(c, [[18, 60], [78, 60], [66, 76], [30, 76]], RED); line(c, [[48, 60], [48, 20]], '#7a5230', 4); poly(c, [[51, 22], [51, 54], [74, 54]], '#fffaf0'); poly(c, [[45, 28], [45, 54], [26, 54]], YELLOW); line(c, [[12, 80], [28, 77], [44, 81], [60, 77], [84, 80]], BLUE, 4); })],
    blockApple: [96, 96, face('#dfe9c4', c => { disc(c, 39, 54, 18, RED, 21); disc(c, 57, 54, 18, RED, 21); disc(c, 36, 46, 5, 'rgba(255,255,255,0.6)', 8, 0.4); line(c, [[48, 36], [52, 20]], '#6a4426', 4); disc(c, 62, 25, 10, GREEN, 5, -0.4); })],
    blockStar: [96, 96, face('#d7d3ea', c => { stars(c, 48, 50, 32, YELLOW); stars(c, 48, 50, 15, '#fff0b8'); })],
    jigsaw: [200, 200, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5f9fca'); g.addColorStop(0.55, '#d4e6e2'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (const [x, y] of [[46, 40], [150, 62]]) for (const k of [-1, 0, 1]) disc(c, x + k * 15, y - (k ? 0 : 7), 14, '#fbfaf2', 11); disc(c, 100, 62, 29, RED, 33); for (const k of [-1, 1]) disc(c, 100 + k * 13, 62, 7, YELLOW, 32); poly(c, [[80, 88], [120, 88], [109, 104], [91, 104]], '#efe1b4'); box(c, 92, 110, 16, 11, '#8a5a32'); for (const [x, y, k] of [[34, 104, 1.1], [158, 118, 0.9], [176, 28, 0.7]]) { disc(c, x, y, 13 * k, [YELLOW, '#4a86b4', RED][(x + y) % 3], 15 * k); disc(c, x, y, 5 * k, '#fbfaf2', 15 * k); box(c, x - 3, y + 19 * k, 6, 5, '#8a5a32'); } for (const [x, y] of [[20, 20], [84, 14], [60, 128]]) for (const k of [-1, 1]) { c.strokeStyle = '#33404a'; c.lineWidth = 2; c.beginPath(); c.arc(x + k * 5, y, 5, Math.PI, 0); c.stroke(); } disc(c, 40, 226, 110, '#6fa058', 82);  disc(c, 180, 236, 110, '#558a4a', 84); for (const x of [24, 62, 176]) { box(c, x - 2, 138, 4, 16, '#6a4528'); disc(c, x, 132, 11, '#3f7a44', 13); } box(c, 126, 138, 30, 20, '#f3e6c8'); poly(c, [[121, 139], [141, 124], [161, 139]], RED); box(c, 138, 146, 7, 12, '#7a4a2a'); for (let i = 0; i < 40; i++) disc(c, (i * 67) % 200, 164 + (i * 29) % 34, 3, [RED, '#fbfaf2', YELLOW][i % 3]); }],
    ticket: [200, 110, (c, w, h) => { box(c, 0, 0, w, h, '#efdcae'); for (let i = 0; i < 40; i++) disc(c, (i * 47) % 200, (i * 31) % 110, 1.4, 'rgba(140,96,40,0.3)'); c.strokeStyle = RED; c.lineWidth = 3; c.strokeRect(9, 9, w - 18, h - 18); c.lineWidth = 1; c.strokeRect(14, 14, w - 28, h - 28); text(c, 'PLANETARIUM', 84, 34, 18, RED, { wide: 128 }); text(c, 'BILET ULGOWY', 84, 58, 13, INK, { wide: 124 }); text(c, 'Nr 003217', 84, 80, 14, INK); for (let y = 16; y < h - 12; y += 8) box(c, 153, y, 2, 4, RED); stars(c, 172, 40, 13, BLUE); text(c, '3b', 172, 76, 20, BLUE); }],
    dots: [200, 90, (c, w, h) => { box(c, 0, 0, w, h, '#ffffff'); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) disc(c, (i + (j % 2) / 2 + 0.25) * 25, 12 + j * 22, 5.4, '#fff'); c.globalCompositeOperation = 'multiply'; box(c, 0, 0, w, h, '#b9b4ae'); c.globalCompositeOperation = 'source-over'; for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) disc(c, (i + (j % 2) / 2 + 0.25) * 25, 12 + j * 22, 5.6, '#ffffff'); }],
    folk: [256, 70, (c, w, h) => { box(c, 0, 0, w, h, CREAM); for (const y of [5, h - 5]) line(c, [[0, y], [w, y]], BLUE, 4); for (let i = 0; i < 4; i++) { const x = 32 + i * 64; bloom(c, x, h / 2, 19, i % 2 ? BLUE : RED, YELLOW); for (const s of [-1, 1]) { disc(c, x + s * 27, h / 2 - 8, 9, GREEN, 4, s * 0.7); disc(c, x + s * 27, h / 2 + 9, 9, GREEN, 4, -s * 0.7); } disc(c, x + 32, h / 2, 4, RED); } }],
    popcorn: [256, 128, (c, w, h) => { for (let i = 0; i < 8; i++) box(c, i * 32, 0, 32, h, i % 2 ? CREAM : RED); disc(c, w / 2, h / 2, 62, CREAM, 36); c.strokeStyle = BLUE; c.lineWidth = 4; c.beginPath(); c.ellipse(w / 2, h / 2, 56, 30, 0, 0, TAU); c.stroke(); text(c, 'POPCORN', w / 2, h / 2 + 2, 23, RED, { wide: 96 }); }],
    fish: [110, 76, (c, w, h) => { disc(c, 48, 38, 42, '#fffaf0', 33); poly(c, [[74, 38], [106, 10], [106, 66]], '#fffaf0'); disc(c, 46, 38, 33, YELLOW, 23); poly(c, [[74, 38], [98, 20], [98, 56]], YELLOW); for (const x of [40, 54, 66]) line(c, [[x, 20 + (x - 40) / 4], [x + 5, 38], [x, 56 - (x - 40) / 4]], RED, 4); disc(c, 26, 32, 5, INK); disc(c, 24.5, 30.5, 1.8, '#fff'); }],
    racer: [180, 64, (c, w, h) => { poly(c, [[0, 40], [60, 18], [180, 10], [180, 30], [70, 36], [0, 54]], '#fffaf0'); poly(c, [[20, 48], [76, 38], [180, 36], [180, 44], [80, 46]], YELLOW); disc(c, 92, 33, 27, INK); disc(c, 92, 33, 24, '#fffaf0'); text(c, '7', 92, 35, 38, RED); text(c, 'TURBO', 146, 21, 15, INK, { weight: 800 }); }],
    roundel: [80, 80, (c, w) => { disc(c, w / 2, w / 2, 39, INK); disc(c, w / 2, w / 2, 35, '#fffaf0'); text(c, '7', w / 2, w / 2 + 4, 56, RED); }],
    plate: [90, 30, (c, w, h) => { box(c, 0, 0, w, h, INK); box(c, 2, 2, w - 4, h - 4, '#fffaf0'); box(c, 2, 2, 12, h - 4, BLUE); text(c, 'NR 1977', 51, 16, 16, INK); }],
    beetle: [200, 200, (c, w, h) => { // the tin shell from above: painted in a factory, a little beside the edges
        box(c, 0, 0, w, h, RED); const g = c.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, 108); g.addColorStop(0, 'rgba(255,190,120,0.35)'); g.addColorStop(1, 'rgba(90,10,10,0.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (const s of [-1, 1]) { for (const [x, y, r] of [[30, 62, 15], [58, 104, 17], [26, 128, 14], [44, 160, 11], [72, 54, 8]]) { disc(c, w / 2 + s * x, y, r + 3, YELLOW); disc(c, w / 2 + s * x, y, r, INK); disc(c, w / 2 + s * x - 4, y - 5, 3, 'rgba(255,255,255,0.4)'); } for (let i = 0; i < 11; i++) { const a = -1.35 + i * 0.27; disc(c, w / 2 + s * Math.cos(a) * 90, h / 2 + Math.sin(a) * 90, 3.6, YELLOW); } }
        box(c, w / 2 - 3, 0, 6, h, INK); scratches(c, w, h, stream(555), 40, 0.4); }],
    vest: [200, 200, (c, w, h) => { box(c, 0, 0, w, h, '#b9922e'); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const X = (x + (y % 2) / 2) * 25, Y = y * 27 + 8; poly(c, [[X, Y - 12], [X + 11, Y], [X, Y + 12], [X - 11, Y]], '#d4ac44'); disc(c, X, Y, 3, RED); } for (const x of [84, 116]) box(c, x - 2, 0, 4, h, '#7a2018'); box(c, 86, 0, 28, h, '#a8342a'); }],
    tiles: [256, 40, (c, w, h) => { box(c, 0, 0, w, h, '#a93226'); for (let i = 0; i < 8; i++) { poly(c, [[i * 32, h - 3], [i * 32 + 16, 5], [i * 32 + 32, h - 3]], i % 2 ? '#e6c25a' : CREAM); stars(c, i * 32 + 16, 26, 7, RED); } }],
    fez: [90, 70, (c, w, h) => { box(c, 0, 0, w, h, '#9c2c24'); c.strokeStyle = YELLOW; c.lineWidth = 4; c.beginPath(); c.arc(45, 34, 22, 0.5, 5.3); c.stroke(); stars(c, 56, 28, 11, YELLOW); box(c, 0, h - 8, w, 8, '#c99a34'); }],
    grin: [120, 44, (c, w, h) => { box(c, 0, 0, w, h, '#5a1c1c'); for (let i = 0; i < 8; i++) { box(c, 5 + i * 14, 4, 12.5, 17, '#fbf4e2'); box(c, 5 + i * 14, 23, 12.5, 17, '#efe5cc'); } }],
    gong: [200, 200, (c, w) => { const r = stream(556), m = w / 2; box(c, 0, 0, w, w, '#f2e2b4'); for (let q = 98; q > 8; q -= 3) { c.strokeStyle = `rgba(${r() < 0.5 ? '120,76,14' : '255,250,220'},${r(0.1, 0.42)})`; c.lineWidth = r(0.8, 2.4); c.beginPath(); c.arc(m, m, q, 0, TAU); c.stroke(); } for (let i = 0; i < 90; i++) { const a = r(0, TAU), q = r(20, 92); disc(c, m + Math.cos(a) * q, m + Math.sin(a) * q, r(1.4, 3.4), `rgba(110,70,14,${r(0.08, 0.24)})`); } }],
    sail: [200, 264, (c, w, h) => { // the dragon kite: scales in two colours, sewn together along the spars
        const m = h * 0.433; for (const [x, y, k] of [[0, 0, RED], [100, 0, '#dcae40'], [0, m, '#dcae40'], [100, m, RED]]) box(c, x, y, 100, h, k); for (let j = 0; j < 19; j++) for (let i = 0; i < 11; i++) { const x = (i + (j % 2) / 2) * 20, y = j * 14.6; c.strokeStyle = 'rgba(110,40,20,0.34)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 10, 0, Math.PI); c.stroke(); c.strokeStyle = 'rgba(255,240,200,0.3)'; c.beginPath(); c.arc(x, y + 2.4, 10, 0.3, Math.PI - 0.3); c.stroke(); } for (const q of [[[100, 0], [100, h]], [[0, m], [w, m]]]) { line(c, q, CREAM, 7); c.setLineDash([5, 6]); line(c, q, INK, 1.6); c.setLineDash([]); } }],
    bands: [128, 128, (c, w, h) => { box(c, 0, 0, w, h, '#ffffff'); c.globalAlpha = 0.9; for (let i = -2; i < 4; i++) poly(c, [[0, i * 43 + 43], [w, i * 43], [w, i * 43 + 17], [0, i * 43 + 60]], '#ffffff'); c.globalAlpha = 1; for (let i = -2; i < 4; i++) poly(c, [[0, i * 43 + 64], [w, i * 43 + 21], [w, i * 43 + 41], [0, i * 43 + 84]], '#a59c94'); }],
    apple: [128, 128, (c, w, h) => { const r = stream(557); box(c, 0, 0, w, h, '#f4e9d4'); for (let i = 0; i < 90; i++) { const x = r(0, w); line(c, [[x, r(0, 20)], [x + r(-3, 3), r(60, h)]], `rgba(${i % 3 ? '120,40,20' : '255,236,160'},${r(0.05, 0.18)})`, r(1, 3)); } speckle(c, w, h, r, 90, ['rgba(255,246,200,0.7)'], 0.6, 1.4); }],
    spool: [160, 48, (c, w, h) => { box(c, 0, 0, w, h, '#fbf3dc'); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); text(c, 'ZSZYWEK', w / 2, 19, 20, RED); text(c, '24/6 · 26/6', w / 2, 36, 11, INK); }],
    staples: [200, 120, (c, w, h) => { box(c, 0, 0, w, h, '#f0d878'); box(c, 0, 0, w, 30, BLUE); text(c, 'ZSZYWKI', w / 2, 16, 21, '#fffaf0'); text(c, '24/6', 58, 62, 38, RED); text(c, '1000 szt.', 58, 96, 16, INK); for (let i = 0; i < 3; i++) { const x = 122 + i * 22; line(c, [[x, 92], [x, 62], [x + 16, 62], [x + 16, 92]], '#6a7480', 4); } scratches(c, w, h, stream(558), 12, 0.3); }],
    drone: [128, 48, (c, w, h) => { box(c, 0, 0, w, h, '#23252e'); text(c, 'RX-5', w / 2, 21, 28, '#3fd0e8'); for (let i = 0; i < 8; i++) poly(c, [[i * 18, h], [i * 18 + 8, h - 9], [i * 18 + 16, h - 9], [i * 18 + 8, h]], '#d8408a'); }],
    toaster: [150, 44, (c, w, h) => { disc(c, w / 2, h / 2, 74, '#8a949c', 21); disc(c, w / 2, h / 2, 70, '#f2f4f4', 18); text(c, 'Grzanek', w / 2, h / 2 + 1, 25, '#3a6a62', { weight: 700 }); }],
    safety: [150, 60, (c, w, h) => { box(c, 0, 0, w, h, '#e8b030'); for (let i = -1; i < 9; i++) poly(c, [[i * 20, h], [i * 20 + 10, h - 12], [i * 20 + 20, h - 12], [i * 20 + 10, h]], INK); text(c, 'KRET', w / 2, 24, 32, INK); }],
    crv: [150, 30, (c, w, h) => { box(c, 0, 0, w, h, '#d4dade'); text(c, '13 · CHROM', w / 2, 16, 19, '#5a646c'); }],
};

const PAD = 4, W = 1024; let plan = null, map = null;
/** Rows of pictures, the tallest first. */
function layout() {
    const all = { white: [16, 16, (c, w, h) => box(c, 0, 0, w, h, '#ffffff')], ...Object.fromEntries(Object.entries(surfaces).map(([k, paint]) => [k, [200, 200, paint]])), ...labels }, at = {};
    let x = 0, y = 0, row = 0;
    for (const [name, [w, h]] of Object.entries(all).sort((a, b) => b[1][1] - a[1][1])) { if (x + w + 2 * PAD > W) { x = 0; y += row + 2 * PAD; row = 0; } at[name] = [x + PAD, y + PAD, w, h]; x += w + 2 * PAD; row = Math.max(row, h); }
    return { all, at, H: Math.ceil((y + row + 2 * PAD) / 64) * 64 };
}
const ready = () => (plan ??= layout());
export function region(name) { const { at, H } = ready(), [x, y, w, h] = at[name]; return [(x + 1) / W, 1 - (y + h - 1) / H, (w - 2) / W, (h - 2) / H]; }
export const whiteSpot = () => { const [u, v, w, h] = region('white'); return [u + w / 2, v + h / 2]; };
/** A picture runs on past its edge by a few pixels, or the smaller copies of the sheet would mix it with its neighbour. */
export const sheet = () => (map ??= tex(W, ready().H, (c, w, h) => {
    for (const [name, [x, y, pw, ph]] of Object.entries(plan.at)) for (const k of [1, 0]) { c.save(); c.beginPath(); const e = k * PAD; c.rect(x - e, y - e, pw + 2 * e, ph + 2 * e); c.clip(); c.translate(x - e, y - e); c.scale((pw + 2 * e) / pw, (ph + 2 * e) / ph); plan.all[name][2](c, pw, ph); c.restore(); }
}));
