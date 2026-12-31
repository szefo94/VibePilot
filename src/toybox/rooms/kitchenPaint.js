/**
 * Everything painted in the kitchen (kitchenShell.js, kitchenLook.js, kitchenThings.js): small pictures that repeat, sharp for a fly-sized
 * plane and light for a phone, and one sheet of flat pictures. They are drawn smaller on the lower graphics levels.
 *
 *   floorTiles(), wallTiles(), frieze(), plaster(), ceilingBoards(), orchard(), tableCheck(), lace(), sunPatch()   a texture each
 *   stickers()                     → { stick(name, w, h, x, y, z, turn), wrap(name, r, h, x, y, z, yaw, arc), mesh() }: flat pictures out of the
 *                                  sheet, put on as they are asked for, in one mesh. A picture faces +z before it is turned (rx, ry, rz)
 * The names of the pictures are CELLS below. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { canvasTexture, speckle, stream } from '../../world/roomKit.js';

const TAU = Math.PI * 2, SCALE = { high: 1, medium: 0.75 }, SERIF = 'Georgia, serif', SANS = 'Arial, sans-serif';
const RED = '#c8372d', BLUE = '#2f5fa8', GREEN = '#4f8a45', YELLOW = '#eab02a', PINK = '#e2708a', CREAM = '#f7efdc', INK = '#3a2a20';
/** The colours as painted: this renderer writes them out as they are (core/scene.js). */
function paint(w, h, fn, repeat = null) {
    const k = SCALE[quality().name] ?? 0.5, t = canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); fn(c, w, h); }, repeat);
    t.colorSpace = THREE.NoColorSpace; return t;
}
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r, a = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const ring = (c, x, y, r, color, w = 2) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
const line = (c, pts, color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const curve = (c, [a, b, d, e], color, w = 3) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...a); c.bezierCurveTo(...b, ...d, ...e); c.stroke(); };
const poly = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const text = (c, s, x, y, font, color, align = 'center') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
const at = (c, x, y, a, sx, sy, fn) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy); fn(); c.restore(); };
const fade = (c, w, h, stops) => { const g = c.createLinearGradient(0, 0, 0, h); for (const [k, color] of stops) g.addColorStop(k, color); c.fillStyle = g; c.fillRect(0, 0, w, h); };

// --- Folk painting: flowers as they are painted on the cottages of Zalipie ---
function flower(c, x, y, r, petal, heart = YELLOW, n = 7) {
    for (let i = 0; i < n; i++) { const a = i * TAU / n; disc(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, petal, r * 0.32, a); }
    for (let i = 0; i < n; i++) { const a = i * TAU / n; line(c, [[x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35], [x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78]], 'rgba(255,255,255,0.5)', r * 0.07); }
    disc(c, x, y, r * 0.3, heart); for (let i = 0; i < 6; i++) disc(c, x + Math.cos(i) * r * 0.16, y + Math.sin(i) * r * 0.16, r * 0.045, INK);
}
const leaf = (c, x, y, a, l, color = GREEN) => at(c, x, y, a, 1, 1, () => { c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -l * 0.42, l, 0); c.quadraticCurveTo(l * 0.45, l * 0.42, 0, 0); c.fill(); line(c, [[l * 0.12, 0], [l * 0.85, 0]], 'rgba(255,255,255,0.45)', l * 0.05); });
const tulip = (c, x, y, a, s, color) => at(c, x, y, a, s, s, () => { poly(c, [[-9, 4], [-11, -14], [-5, -7], [0, -18], [5, -7], [11, -14], [9, 4], [0, 10]], color); line(c, [[0, 5], [0, -8]], 'rgba(255,255,255,0.6)', 2); });
function rooster(c, k = 1) { // about the origin, 200 wide, facing right
    for (let i = 0; i < 6; i++) curve(c, [[-34, 4], [-60, -20 - i * 9], [-80 + i * 3, -62 - i * 5], [-104 + i * 13, -34 - i * 10]], [RED, BLUE, GREEN, YELLOW, PINK, BLUE][i], 15);
    disc(c, 0, 14, 46, RED, 34, -0.12); poly(c, [[16, 2], [36, -52], [58, -46], [46, 24]], YELLOW); disc(c, 48, -52, 17, YELLOW); poly(c, [[62, -56], [82, -48], [62, -43]], '#e2822a');
    for (let i = 0; i < 4; i++) disc(c, 36 + i * 8, -72 + Math.abs(i - 1.5) * 3, 7, RED); disc(c, 60, -34, 5, RED, 10); disc(c, 53, -55, 3.4, INK);
    disc(c, -6, 12, 27, BLUE, 18, 0.2); for (let i = 0; i < 5; i++) disc(c, -24 + i * 9, 12 + Math.sin(i) * 5, 3, CREAM); flower(c, 24, 16, 13 * k, PINK); for (let i = 0; i < 4; i++) curve(c, [[28 + i * 5, -30 + i * 9], [34, -26 + i * 9], [40, -26 + i * 9], [48, -32 + i * 9]], RED, 3);
    for (const s of [-10, 14]) { line(c, [[s, 44], [s + 2, 74]], '#e2822a', 5); line(c, [[s - 8, 76], [s + 2, 72], [s + 14, 76]], '#e2822a', 4); }
}
function bouquet(c, w, h, colors) {
    const x = w / 2; for (const [a, b] of [[-0.34, 0.24], [0.34, 0.24], [-0.2, 0.1], [0.2, 0.1], [0, 0.1]]) curve(c, [[x, h * 0.96], [x + a * w * 0.2, h * 0.7], [x + a * w, h * 0.6], [x + a * w, h * (b + 0.1)]], GREEN, w * 0.014);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) leaf(c, x + s * w * (0.03 + i * 0.05), h * (0.86 - i * 0.09), s > 0 ? -0.5 - i * 0.08 : Math.PI + 0.5 + i * 0.08, w * 0.13, i % 2 ? '#6fa552' : GREEN);
    flower(c, x, h * 0.42, w * 0.17, colors[0], YELLOW, 9); for (const s of [-1, 1]) { flower(c, x + s * w * 0.31, h * 0.33, w * 0.115, colors[1]); tulip(c, x + s * w * 0.18, h * 0.15, s * 0.25, w * 0.0052, colors[2]); for (let i = 0; i < 4; i++) disc(c, x + s * w * (0.38 + i * 0.012), h * (0.56 + i * 0.055), w * 0.017, RED); }
    tulip(c, x, h * 0.13, 0, w * 0.006, colors[1]);
}

// --- Surfaces ---
/** Two by two cement tiles, brick red and cream, a small blue one where four of them meet. */
export const floorTiles = () => paint(512, 512, (c, w) => {
    const r = stream(61), t = w / 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const odd = (i + j) % 2; c.save(); c.translate(i * t, j * t); c.beginPath(); c.rect(0, 0, t, t); c.clip(); box(c, 0, 0, t, t, odd ? '#efe3c6' : '#bd6a4c');
        for (let k = 0; k < 26; k++) disc(c, r(0, t), r(0, t), r(14, 52), k % 2 ? 'rgba(255,244,220,0.06)' : 'rgba(70,30,16,0.05)', r(10, 40), r(0, 3));
        c.strokeStyle = odd ? 'rgba(189,106,76,0.55)' : 'rgba(246,226,190,0.4)'; c.lineWidth = 4; c.strokeRect(34, 34, t - 68, t - 68);
        at(c, t / 2, t / 2, 0, 1, 1, () => { for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); poly(c, [[0, -10], [17, -34], [0, -66], [-17, -34]], odd ? '#d08a66' : '#d9a27c'); c.rotate(TAU / 8); poly(c, [[0, -8], [6, -26], [0, -44], [-6, -26]], odd ? '#6f93a8' : '#efe0bd'); c.rotate(-TAU / 8); } disc(c, 0, 0, 9, odd ? '#6f93a8' : '#efe0bd'); });
        speckle(c, t, t, r, 700, ['rgba(255,250,235,0.2)', 'rgba(50,26,16,0.15)'], 0.6, 1.9); c.restore();
    }
    for (const k of [0, t, w]) { box(c, k - 2.5, 0, 5, w, '#9a8a72'); box(c, 0, k - 2.5, w, 5, '#9a8a72'); box(c, k + 2.5, 0, 1.5, w, 'rgba(255,255,255,0.28)'); box(c, 0, k + 2.5, w, 1.5, 'rgba(255,255,255,0.28)'); }
    for (const x of [0, t, w]) for (const y of [0, t, w]) { poly(c, [[x, y - 27], [x + 27, y], [x, y + 27], [x - 27, y]], '#9a8a72'); poly(c, [[x, y - 23], [x + 23, y], [x, y + 23], [x - 23, y]], '#47708c'); disc(c, x, y, 5, '#efe3c6'); }
}, [1, 1]);
/** Four by four hand-made tiles, pale: each gets its own tint on the wall (kitchenShell.js). */
export const wallTiles = () => paint(512, 512, (c, w) => {
    const r = stream(62), n = 4, t = w / n; box(c, 0, 0, w, w, '#d9d6c4');
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        c.save(); c.translate(i * t, j * t); c.beginPath(); c.roundRect(3, 3, t - 6, t - 6, 6); c.clip();
        const g = c.createRadialGradient(t * r(0.3, 0.7), t * r(0.3, 0.7), 6, t / 2, t / 2, t * 0.8); g.addColorStop(0, '#c3e2cd'); g.addColorStop(0.7, '#a9d2b8'); g.addColorStop(1, '#85b89d'); c.fillStyle = g; c.fillRect(0, 0, t, t);
        for (let k = 0; k < 7; k++) disc(c, r(0, t), r(0, t), r(10, 34), k % 2 ? 'rgba(236,252,238,0.16)' : 'rgba(40,110,80,0.07)', r(6, 22), r(0, 3));
        box(c, 3, 3, t - 6, 4, 'rgba(255,255,255,0.5)'); box(c, 3, 3, 4, t - 6, 'rgba(255,255,255,0.3)'); box(c, 3, t - 8, t - 6, 5, 'rgba(30,80,60,0.22)'); box(c, t - 8, 3, 5, t - 6, 'rgba(30,80,60,0.15)');
        for (let k = 0; k < 2; k++) { let x = r(0, t), y = r(0, t), a = r(0, TAU); const q = [[x, y]]; for (let e = 0; e < 5; e++) { a += r(-0.8, 0.8); q.push([x += Math.cos(a) * 14, y += Math.sin(a) * 14]); } line(c, q, 'rgba(50,100,80,0.16)', 0.9); }
        c.restore();
    }
}, [1, 1]);
/** The painted border over the tiles: big flowers on a running stem. */
export const frieze = () => paint(1024, 104, (c, w, h) => {
    box(c, 0, 0, w, h, CREAM); box(c, 0, 0, w, 9, GREEN); box(c, 0, h - 9, w, 9, GREEN); box(c, 0, 12, w, 3, RED); box(c, 0, h - 15, w, 3, RED);
    const y = x => h / 2 + Math.sin(x / w * TAU * 4) * 15; line(c, Array.from({ length: 129 }, (_, i) => [i * 8, y(i * 8)]), GREEN, 4);
    for (let i = 0; i < 32; i++) { const x = (i + 0.5) * w / 32; leaf(c, x, y(x), i % 2 ? 0.9 : -0.9, 21, i % 3 ? GREEN : '#7fae52'); }
    for (let i = 0; i < 8; i++) { const x = (i + 0.5) * w / 8; flower(c, x, y(x), 25, [RED, BLUE, PINK, BLUE][i % 4], YELLOW, 8); for (const s of [-1, 1]) tulip(c, x + s * 43, y(x + s * 43) - 2, s * 0.9, 0.95, [YELLOW, RED][i % 2]); }
}, [1, 1]);
/** Limewash, with the faint pattern of a painter's roller. */
export const plaster = () => paint(512, 512, (c, w) => {
    const r = stream(63); box(c, 0, 0, w, w, '#f8efd6');
    const wrap = (x, y, q, fn) => { for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) if (x + a > -q && x + a < w + q && y + b > -q && y + b < w + q) fn(x + a, y + b); };
    for (let i = 0; i < 90; i++) { const x = r(0, w), y = r(0, w), q = r(20, 80), l = i % 2, e = r(0.4, 1), a = r(0, 3); wrap(x, y, q, (u, v) => disc(c, u, v, q, l ? 'rgba(255,255,250,0.07)' : 'rgba(190,150,90,0.035)', q * e, a)); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = (i + (j % 2) / 2 + 0.25) * w / 4, y = (j + 0.5) * w / 4; wrap(x, y, 50, (u, v) => { c.globalAlpha = 0.34; for (const s of [-1, 1]) { leaf(c, u, v + 22, s > 0 ? -0.5 : Math.PI + 0.5, 25, '#a9c49a'); leaf(c, u, v + 8, s > 0 ? -0.9 : Math.PI + 0.9, 20, '#a9c49a'); } line(c, [[u, v + 34], [u, v - 6]], '#a9c49a', 3); flower(c, u, v - 14, 15, '#e0a48c', '#e8c878', 6); c.globalAlpha = 1; }); }
    speckle(c, w, w, r, 900, ['rgba(255,255,255,0.24)', 'rgba(150,110,60,0.07)'], 0.6, 2.2);
}, [1, 1]);
/** Narrow boards, painted white long ago. */
export const ceilingBoards = () => paint(512, 512, (c, w) => {
    const r = stream(64), n = 8, t = w / n;
    for (let j = 0; j < n; j++) { const l = r(88, 93); box(c, 0, j * t, w, t, `hsl(42, 46%, ${l}%)`); for (let i = 0; i < 16; i++) { const y = j * t + r(3, t - 3); line(c, [[0, y], [w, y]], `rgba(150,110,60,${r(0.03, 0.12)})`, r(0.6, 1.8)); } box(c, 0, j * t, w, 3, 'rgba(255,255,255,0.7)'); box(c, 0, j * t + t - 5, w, 5, 'rgba(110,80,46,0.5)'); }
    speckle(c, w, w, r, 260, ['rgba(255,255,255,0.3)', 'rgba(120,84,44,0.1)'], 1, 4);
}, [1, 1]);
/** Behind the window: hills, a village with its church, the orchard and its fence. */
export const orchard = () => paint(768, 512, (c, w, h) => {
    const r = stream(65); fade(c, w, h, [[0, '#7dbbe6'], [0.42, '#d3ebf2'], [0.5, '#f4efd2']]);
    for (const [x, y, s] of [[130, 70, 1], [420, 46, 0.7], [610, 104, 1.1], [300, 120, 0.6]]) for (let i = 0; i < 14; i++) disc(c, x + r(-60, 60) * s, y + r(-10, 12) * s, r(14, 32) * s, 'rgba(255,255,255,0.5)', r(9, 18) * s);
    const hill = (y, k, f, ph, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / w * TAU * f + ph) * k); c.lineTo(w, h); c.fill(); };
    hill(236, 18, 1.3, 1, '#a9c8b4'); hill(258, 14, 1.8, 3, '#a3c07e');
    for (let i = 0; i < 26; i++) { const x = r(0, w), y = 262 + r(-6, 10); disc(c, x, y, r(6, 13), `hsl(${r(96, 124)}, 32%, ${r(36, 48)}%)`, r(7, 12)); }
    for (const [x, s] of [[470, 1], [520, 0.8], [560, 1.1], [180, 0.9]]) { box(c, x, 262 - 14 * s, 26 * s, 16 * s, '#f6ecd4'); poly(c, [[x - 4, 262 - 14 * s], [x + 13 * s, 262 - 29 * s], [x + 26 * s + 4, 262 - 14 * s]], '#b5563c'); }
    box(c, 426, 206, 17, 58, '#faf3e0'); poly(c, [[422, 206], [434.5, 168], [447, 206]], '#5d7f78'); box(c, 440, 238, 34, 26, '#f3e9d0'); poly(c, [[438, 238], [448, 222], [470, 222], [478, 238]], '#a84f38'); box(c, 431, 218, 6, 9, INK); line(c, [[434.5, 168], [434.5, 156]], INK, 1.6); line(c, [[431, 161], [438, 161]], INK, 1.6);
    hill(286, 8, 1, 0, '#8fb85e'); hill(330, 10, 0.8, 2, '#7fae4e');
    const tree = (x, y, s) => { disc(c, x + 8 * s, y + 4 * s, 58 * s, 'rgba(40,70,30,0.3)', 10 * s); curve(c, [[x, y], [x - 4 * s, y - 30 * s], [x + 6 * s, y - 40 * s], [x, y - 78 * s]], '#6b4c34', 12 * s); for (const q of [-1, 1]) line(c, [[x, y - 46 * s], [x + q * 26 * s, y - 82 * s]], '#6b4c34', 6 * s); for (let k = 0; k < 60; k++) { const a = r(0, TAU), q = Math.sqrt(r()) * 56 * s, dy = Math.sin(a) * q * 0.74; disc(c, x + Math.cos(a) * q, y - 104 * s + dy, r(9, 18) * s, `hsl(${r(84, 112)}, ${r(40, 52)}%, ${44 - dy / s * 0.22 + r(-5, 5)}%)`); } for (let k = 0; k < 16; k++) { const a = r(0, TAU), q = Math.sqrt(r()) * 52 * s; disc(c, x + Math.cos(a) * q, y - 100 * s + Math.sin(a) * q * 0.7, 4.6 * s, '#d2392c'); disc(c, x + Math.cos(a) * q - 1.4 * s, y - 101.6 * s + Math.sin(a) * q * 0.7, 1.4 * s, '#ffd0b0'); } };
    for (const [x, y, s] of [[60, 344, 0.8], [230, 338, 0.72], [388, 346, 0.85], [560, 340, 0.75], [710, 350, 0.9]]) tree(x, y, s); hill(398, 8, 1.2, 1, '#74a545');
    for (let x = 8; x < w; x += 24) { poly(c, [[x, 408], [x, 356], [x + 6, 348], [x + 12, 356], [x + 12, 408]], '#f6f0e0'); box(c, x + 10, 356, 2.4, 52, 'rgba(110,90,60,0.35)'); } for (const y of [366, 392]) box(c, 0, y, w, 6, '#e6dcc4');
    tree(150, 466, 1.35); tree(640, 474, 1.45); for (let i = 0; i < 700; i++) { const x = r(0, w), y = r(412, h); line(c, [[x, y], [x + r(-3, 3), y - r(5, 13)]], `hsla(${r(78, 108)}, 46%, ${r(32, 52)}%, 0.6)`, 1.6); } for (let i = 0; i < 60; i++) disc(c, r(0, w), r(420, h), 2.6, ['#fff', YELLOW, PINK][i % 3]);
});
/** Woven checks, one square 1/8 of the picture. */
export const tableCheck = () => paint(512, 512, (c, w) => {
    box(c, 0, 0, w, w, '#fbf5e8'); const t = w / 8;
    for (let i = 0; i < 8; i += 2) { box(c, i * t, 0, t, w, 'rgba(203,62,48,0.5)'); box(c, 0, i * t, w, t, 'rgba(203,62,48,0.5)'); for (const d of [0.44, 0.52]) { box(c, (i + 1 + d) * t, 0, 2, w, 'rgba(203,62,48,0.42)'); box(c, 0, (i + 1 + d) * t, w, 2, 'rgba(203,62,48,0.42)'); } }
    for (let i = 0; i < w; i += 4) { box(c, i, 0, 1.4, w, 'rgba(90,20,14,0.09)'); box(c, 0, i, w, 1.4, 'rgba(255,255,255,0.14)'); } speckle(c, w, w, stream(66), 500, ['rgba(255,255,255,0.12)', 'rgba(90,30,20,0.07)'], 0.8, 3);
}, [1, 1]);
/** Curtain lace: what is not thread is clear. The scalloped edge is at the foot; it repeats sideways. */
export const lace = () => paint(256, 256, (c, w, h) => {
    const thread = 'rgba(255,252,242,1)'; c.clearRect(0, 0, w, h); box(c, 0, 0, w, 40, thread); c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); for (let i = 4; i > 0; i--) c.arc((i - 0.5) * w / 4, h - 38, w / 8, 0, Math.PI); c.closePath(); c.clip();
    for (let i = -w; i < w * 2; i += 11) { line(c, [[i, 0], [i + h, h]], thread, 2.2); line(c, [[i, 0], [i - h, h]], thread, 2.2); }
    for (const [x, y] of [[64, 118], [192, 118]]) { for (let i = 0; i < 8; i++) disc(c, x + Math.cos(i * TAU / 8) * 24, y + Math.sin(i * TAU / 8) * 24, 14, thread, 9, i * TAU / 8); disc(c, x, y, 10, thread); } for (const x of [0, 128, 256]) { disc(c, x, 78, 13, thread, 22); disc(c, x, 160, 13, thread, 22); }
    c.restore(); for (let i = 0; i < 4; i++) { c.strokeStyle = thread; c.lineWidth = 9; c.beginPath(); c.arc((i + 0.5) * w / 4, h - 38, w / 8 - 4, 0, Math.PI); c.stroke(); for (let k = 0; k < 3; k++) disc(c, (i + 0.28 + k * 0.22) * w / 4, h - 38, 5, thread); } box(c, 0, h - 66, w, 9, thread);
}, [1, 1]);
/** Where the sun falls on the floor through the window's cross. */
export const sunPatch = () => paint(128, 128, (c, w) => { box(c, 0, 0, w, w, '#000'); c.filter = 'none'; for (let k = 0; k < 9; k++) { const q = 3 + k * 1.3; c.fillStyle = 'rgba(255,255,255,0.13)'; for (const x of [0, w / 2]) for (const y of [0, w / 2]) c.fillRect(x + q, y + q, w / 2 - 2 * q, w / 2 - 2 * q); } });

// --- The sheet ---
const SHEET = 1024;
const CELLS = {
    makatka: [0, 0, 448, 224], rooster: [448, 0, 320, 208], bouquet: [768, 0, 256, 256], bouquet2: [768, 256, 256, 256],
    delft0: [0, 224, 72, 72], delft1: [72, 224, 72, 72], delft2: [144, 224, 72, 72], delft3: [216, 224, 72, 72], delft4: [288, 224, 72, 72], delft5: [360, 224, 72, 72],
    plate0: [0, 296, 144, 144], plate1: [144, 296, 144, 144], plate2: [288, 296, 144, 144], door: [448, 208, 128, 208], calendar: [576, 208, 128, 176], heart: [704, 208, 64, 64], dial: [704, 272, 64, 64],
    clock: [448, 416, 144, 144], photo: [592, 384, 128, 160], child: [0, 440, 144, 108], list: [144, 440, 80, 108], stamps: [224, 440, 224, 44], stamps2: [224, 484, 224, 44], doily: [768, 512, 256, 256],
    cukier: [0, 548, 128, 64], maka: [128, 548, 128, 64], sol: [256, 548, 128, 64], wisnie: [384, 560, 96, 64], ogorki: [480, 560, 96, 64], frost: [592, 544, 160, 48], stove: [592, 592, 160, 40], chleb: [0, 612, 128, 64], book: [256, 624, 112, 144], garland: [0, 768, 512, 112], postcard: [384, 624, 128, 88],
};
const delft = draw => (c, w, h) => { box(c, 0, 0, w, h, '#f3f2e6'); for (const x of [0, w]) for (const y of [0, h]) { disc(c, x, y, 13, BLUE); disc(c, x, y, 7, '#f3f2e6'); } draw(c, w, h); };
/** The potter's stamps of Bolesławiec: rings of dots, peacock eyes and little flowers. */
const plate = (rim, rows) => (c, w) => { const m = w / 2; disc(c, m, m, m, '#24468c'); disc(c, m, m, m - 5, rim); for (const [r, n, s, a, b] of rows) for (let i = 0; i < n; i++) { const t = i * TAU / n, x = m + Math.cos(t) * r, y = m + Math.sin(t) * r; disc(c, x, y, s, a); disc(c, x, y, s * 0.55, b); } ring(c, m, m, 41, '#24468c', 2.4); };
const stamps = (bg, a, b) => (c, w, h) => { box(c, 0, 0, w, h, bg); for (const y of [3, h - 6]) box(c, 0, y, w, 3, '#24468c'); for (let i = 0; i < 14; i++) { const x = (i + 0.5) * w / 14; disc(c, x, h / 2, 7, a); disc(c, x, h / 2, 3.6, b); for (const s of [-1, 1]) disc(c, x + 8, h / 2 + s * 10, 2, a); } };
const label = (word, color) => (c, w, h) => { c.fillStyle = '#fbf5e4'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 10); c.fill(); c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.roundRect(7, 7, w - 14, h - 14, 7); c.stroke(); text(c, word, w / 2, h / 2 + 9, `italic bold ${word.length > 6 ? 21 : 27}px ${SERIF}`, color); };
const PAINT = {
    makatka(c, w, h) { box(c, 0, 0, w, h, '#fbf8ee'); c.strokeStyle = BLUE; c.lineWidth = 4; c.setLineDash([9, 5]); c.strokeRect(13, 13, w - 26, h - 26); c.setLineDash([]); for (let x = 4; x < w; x += 12) for (const y of [4, h - 4]) disc(c, x, y, 3, BLUE); text(c, 'Gdzie kucharek sześć,', w / 2, 58, `italic bold 32px ${SERIF}`, BLUE); text(c, 'tam nie ma co jeść', w / 2, 194, `italic bold 32px ${SERIF}`, BLUE);
        const x = w / 2; c.fillStyle = BLUE; c.beginPath(); c.ellipse(x, 124, 46, 26, 0, 0, Math.PI); c.fill(); box(c, x - 51, 116, 102, 9, BLUE); for (const s of [-1, 1]) { ring(c, x + s * 54, 130, 8, BLUE, 5); flower(c, x + s * 102, 126, 21, RED); flower(c, x + s * 160, 126, 17, BLUE); leaf(c, x + s * 122, 140, s > 0 ? 0.2 : Math.PI - 0.2, 22); tulip(c, x + s * 194, 128, s * 0.4, 0.9, PINK); } for (const d of [-16, 0, 16]) curve(c, [[x + d, 110], [x + d - 9, 100], [x + d + 9, 92], [x + d, 82]], BLUE, 3); },
    rooster(c, w, h) { box(c, 0, 0, w, h, '#f6f0dc'); at(c, w / 2, h / 2 + 6, 0, 1.02, 1.02, () => rooster(c)); at(c, 40, h - 24, 0, 0.9, 0.9, () => { tulip(c, 0, -46, -0.2, 1.4, BLUE); curve(c, [[0, 0], [2, -14], [-6, -24], [0, -40]], GREEN, 4); leaf(c, 0, -10, -0.7, 26); leaf(c, 0, -14, Math.PI + 0.7, 22); }); at(c, w - 40, h - 24, 0, 0.9, 0.9, () => { curve(c, [[0, 0], [-2, -14], [6, -30], [0, -56]], GREEN, 4); flower(c, 0, -62, 21, RED); leaf(c, 0, -14, -0.7, 26); leaf(c, 0, -10, Math.PI + 0.7, 26); });
        for (let i = 1; i < 6; i++) { box(c, i * w / 6 - 1.6, 0, 3.2, h, '#cdc8b2'); box(c, i * w / 6 + 1.6, 0, 1.4, h, 'rgba(255,255,255,0.8)'); } for (let j = 1; j < 4; j++) { box(c, 0, j * h / 4 - 1.6, w, 3.2, '#cdc8b2'); box(c, 0, j * h / 4 + 1.6, w, 1.4, 'rgba(255,255,255,0.8)'); } c.strokeStyle = BLUE; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); for (let i = 0; i < 24; i++) for (const y of [6, h - 6]) disc(c, (i + 0.5) * w / 24, y, 2.4, '#f6f0dc'); },
    bouquet: (c, w, h) => bouquet(c, w, h, [RED, BLUE, PINK]), bouquet2: (c, w, h) => bouquet(c, w, h, [BLUE, PINK, YELLOW]),
    garland(c, w, h) { curve(c, [[6, 20], [w * 0.3, h * 1.1], [w * 0.7, h * 1.1], [w - 6, 20]], GREEN, 5); for (let i = 0; i < 15; i++) { const u = i / 14, x = 14 + u * (w - 28), y = 22 + 4 * u * (1 - u) * (h - 50); if (i % 2) for (const s of [-1, 1]) leaf(c, x, y, s * 0.9 + (s < 0 ? 0 : 0.4), 27, i % 4 === 1 ? GREEN : '#7fae52'); else flower(c, x, y, i === 6 || i === 8 ? 23 : 19, [RED, BLUE, YELLOW, PINK][i / 2 % 4], i / 2 % 4 === 2 ? RED : YELLOW); } },
    delft0: delft((c, w) => { flower(c, w / 2, w / 2 - 4, 17, BLUE, '#f3f2e6'); line(c, [[w / 2, 46], [w / 2, 62]], BLUE, 2.5); leaf(c, w / 2, 58, -0.6, 14, BLUE); leaf(c, w / 2, 58, Math.PI + 0.6, 14, BLUE); }),
    delft1: delft((c, w) => { disc(c, 32, 40, 15, BLUE, 11); disc(c, 46, 27, 7, BLUE); poly(c, [[52, 25], [59, 29], [52, 31]], '#d9822a'); poly(c, [[20, 38], [9, 24], [26, 32]], BLUE); line(c, [[31, 50], [31, 59]], BLUE, 2); line(c, [[37, 50], [37, 59]], BLUE, 2); disc(c, 46, 20, 3, RED); disc(c, w - 24, 26, 1.4, '#fff'); }),
    delft2: delft((c, w) => { disc(c, w / 2 + 3, 36, 18, BLUE, 10); poly(c, [[22, 36], [9, 26], [9, 46]], BLUE); disc(c, 49, 33, 2.4, '#fff'); for (let i = 0; i < 3; i++) { c.strokeStyle = '#f3f2e6'; c.lineWidth = 1.6; c.beginPath(); c.arc(28 + i * 6, 36, 6, -1, 1); c.stroke(); } }),
    delft3: delft((c, w) => { poly(c, [[28, 60], [32, 32], [42, 32], [46, 60]], BLUE); for (let i = 0; i < 4; i++) at(c, w / 2 + 1, 30, 0.5 + i * TAU / 4, 1, 1, () => { line(c, [[0, 0], [0, -23]], BLUE, 2); box(c, 1, -22, 6, 15, 'rgba(47,95,168,0.6)'); }); line(c, [[14, 60], [58, 60]], BLUE, 2.5); }),
    delft4: delft((c, w) => { c.fillStyle = BLUE; c.beginPath(); c.moveTo(w / 2, 56); c.bezierCurveTo(8, 34, 18, 12, w / 2, 26); c.bezierCurveTo(w - 18, 12, w - 8, 34, w / 2, 56); c.fill(); flower(c, w / 2, 35, 10, '#f3f2e6', YELLOW, 6); }),
    delft5: delft((c, w) => { disc(c, w / 2, 38, 13, BLUE, 15); curve(c, [[w / 2, 24], [w / 2, 18], [w / 2 + 4, 14], [w / 2 + 8, 12]], BLUE, 2.4); leaf(c, w / 2 + 2, 20, -0.2, 16, BLUE); disc(c, w / 2 - 5, 33, 3, '#f3f2e6'); }),
    plate0: plate('#f4f1e4', [[60, 22, 6.4, '#24468c', '#f4f1e4'], [50, 30, 2.4, '#3f8a5a', '#3f8a5a'], [28, 8, 8, '#24468c', YELLOW], [13, 6, 4, '#c8372d', '#c8372d'], [0, 1, 7, '#24468c', '#f4f1e4']]),
    plate1: plate('#2f5aa6', [[59, 18, 7, '#f4f1e4', '#c8372d'], [47, 36, 1.8, '#f4f1e4', '#f4f1e4'], [27, 9, 6, '#f4f1e4', '#24468c'], [0, 1, 14, '#f4f1e4', '#24468c']]),
    plate2: plate('#f4f1e4', [[61, 16, 7.4, '#3f8a5a', '#f4f1e4'], [61, 32, 2, '#24468c', '#24468c'], [48, 24, 2.6, '#c8372d', '#c8372d'], [24, 10, 6.4, '#24468c', '#f4f1e4'], [0, 1, 11, '#24468c', YELLOW]]),
    stamps: stamps('#f4f1e4', '#24468c', '#f4f1e4'), stamps2: stamps('#2f5aa6', '#f4f1e4', '#c8372d'),
    door(c, w, h) { at(c, 0, 0, 0, 1, 1, () => bouquet(c, w, h * 0.86, [RED, BLUE, YELLOW])); poly(c, [[w / 2 - 22, h * 0.8], [w / 2 + 22, h * 0.8], [w / 2 + 15, h * 0.97], [w / 2 - 15, h * 0.97]], BLUE); box(c, w / 2 - 25, h * 0.78, 50, 7, '#4d7cc0'); for (let i = 0; i < 5; i++) disc(c, w / 2 - 14 + i * 7, h * 0.885, 2.4, CREAM); },
    calendar(c, w, h) { box(c, 0, 0, w, h, '#fbf7ea'); box(c, 0, 0, w, 84, '#a9cfe0'); disc(c, 98, 22, 12, '#f8d860'); c.fillStyle = '#7fae52'; c.beginPath(); c.moveTo(0, 84); c.quadraticCurveTo(50, 44, w, 72); c.lineTo(w, 84); c.fill(); at(c, 50, 54, 0, 0.36, 0.36, () => rooster(c)); text(c, 'SIERPIEŃ', w / 2, 102, `bold 15px ${SANS}`, RED); for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) { const n = j * 7 + i - 1; if (n > 0 && n < 32) text(c, String(n), 14 + i * 16.7, 118 + j * 13, `${i > 5 ? 'bold ' : ''}10px ${SANS}`, i > 5 ? RED : INK); } ring(c, 14 + 3 * 16.7, 140, 8, RED, 2); },
    heart(c, w) { c.fillStyle = '#5c3a20'; c.beginPath(); c.moveTo(w / 2, 56); c.bezierCurveTo(2, 32, 12, 4, w / 2, 20); c.bezierCurveTo(w - 12, 4, w - 2, 32, w / 2, 56); c.fill(); },
    dial(c, w) { const m = w / 2; disc(c, m, m, m, '#8a8f94'); disc(c, m, m, m - 3, '#fbf8ee'); for (let i = 0; i < 20; i++) { const a = i * TAU / 20, q = i % 5 ? 25 : 21; line(c, [[m + Math.sin(a) * q, m - Math.cos(a) * q], [m + Math.sin(a) * 28, m - Math.cos(a) * 28]], INK, i % 5 ? 1 : 2); } line(c, [[m - 4, m + 6], [m + 12, m - 18]], RED, 2.6); disc(c, m, m, 3.6, RED); text(c, 'kg', m, m + 18, `bold 10px ${SANS}`, INK); },
    clock(c, w) { const m = w / 2; disc(c, m, m, m, '#6a4426'); disc(c, m, m, m - 7, '#faf3df'); ring(c, m, m, 40, '#c9a45a', 1.6); c.textBaseline = 'middle'; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; text(c, String(i || 12), m + Math.sin(a) * 51, m - Math.cos(a) * 51, `bold 17px ${SERIF}`, INK); } c.textBaseline = 'alphabetic'; for (let i = 0; i < 60; i++) { const a = i * TAU / 60; disc(c, m + Math.sin(a) * 62, m - Math.cos(a) * 62, i % 5 ? 0.9 : 1.8, INK); } flower(c, m, m, 19, RED); },
    photo(c, w, h) { box(c, 0, 0, w, h, '#d9c49a'); const g = c.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, h * 0.7); g.addColorStop(0, '#ead9b4'); g.addColorStop(1, '#8a6a42'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (const [x, s, coat, hair] of [[43, 1, '#4a3626', '#5a4634'], [86, -1, '#efe4cc', '#6a5038']]) { poly(c, [[x - 30, h], [x - 24, 104], [x, 92], [x + 24, 104], [x + 30, h]], coat); box(c, x - 7, 78, 14, 20, '#c79f72'); disc(c, x, 60, 18, '#dcb68a', 23); if (s > 0) { poly(c, [[x - 20, 56], [x - 17, 36], [x, 31], [x + 17, 36], [x + 20, 56], [x + 13, 45], [x - 13, 45]], hair); line(c, [[x - 9, 70], [x, 68], [x + 9, 70]], hair, 4); } else { disc(c, x, 42, 21, hair, 14); disc(c, x - 18, 54, 6, hair, 14); disc(c, x + 18, 54, 6, hair, 14); for (let i = 0; i < 6; i++) disc(c, x - 20 + i * 8, 34 + Math.abs(i - 2.5) * 2, 4, '#f6ecd6'); } for (const q of [-7, 7]) disc(c, x + q, 58, 2, INK); curve(c, [[x - 6, 72], [x - 2, 76], [x + 2, 76], [x + 6, 72]], '#8a4a34', 1.8); } },
    child(c, w, h) { box(c, 0, 0, w, h, '#fffdf4'); const r = stream(5); for (let i = 0; i < 26; i++) line(c, [[i * 6, h - 24 + r(-4, 4)], [i * 6 + 5, h - 6]], '#5fae48', 3); poly(c, [[26, 84], [26, 50], [64, 50], [64, 84]], '#e8964a'); poly(c, [[20, 52], [45, 26], [70, 52]], RED); box(c, 38, 66, 13, 18, '#5a7ac0'); disc(c, 118, 22, 12, '#f6c92e'); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; line(c, [[118 + Math.cos(a) * 15, 22 + Math.sin(a) * 15], [118 + Math.cos(a) * 22, 22 + Math.sin(a) * 22]], '#f6c92e', 2.6); } at(c, 78, 26, -0.2, 0.8, 0.8, () => { disc(c, 0, 0, 20, '#4f86d0', 6); poly(c, [[-4, 0], [-14, -14], [6, 0]], RED); poly(c, [[-4, 2], [-14, 15], [6, 2]], RED); poly(c, [[-18, 0], [-27, -10], [-13, -3]], RED); }); disc(c, 100, 56, 7, '#f0c39a'); line(c, [[100, 63], [100, 80]], PINK, 9); line(c, [[90, 70], [110, 66]], '#f0c39a', 3); },
    list(c, w, h) { box(c, 0, 0, w, h, '#fdf3a8'); for (let i = 0; i < 7; i++) box(c, 6, 24 + i * 12, w - 12, 1, 'rgba(80,120,180,0.4)'); ['mąka', 'jajka', 'twaróg', 'cebula', 'mleko', 'śmietana'].forEach((s, i) => text(c, s, 11, 22 + i * 12, `italic 13px ${SERIF}`, '#2f3f8a', 'left')); for (const i of [0, 1, 3]) line(c, [[9, 18 + i * 12], [52, 16 + i * 12]], RED, 1.6); },
    doily(c, w) { const m = w / 2, T = '#fffaf0'; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; ring(c, m + Math.cos(a) * 109, m + Math.sin(a) * 109, 13, T, 6); disc(c, m + Math.cos(a) * 109, m + Math.sin(a) * 109, 4, T); } ring(c, m, m, 95, T, 8); for (let i = 0; i < 48; i++) { const a = i * TAU / 48; line(c, [[m + Math.cos(a) * 60, m + Math.sin(a) * 60], [m + Math.cos(a + 0.13) * 92, m + Math.sin(a + 0.13) * 92]], T, 2.6); line(c, [[m + Math.cos(a) * 60, m + Math.sin(a) * 60], [m + Math.cos(a - 0.13) * 92, m + Math.sin(a - 0.13) * 92]], T, 2.6); } ring(c, m, m, 78, T, 3); disc(c, m, m, 61, T); flower(c, m, m, 44, RED, YELLOW, 9); for (let i = 0; i < 9; i++) disc(c, m + Math.cos(i * TAU / 9 + 0.35) * 48, m + Math.sin(i * TAU / 9 + 0.35) * 48, 5, GREEN); },
    cukier: label('cukier', BLUE), maka: label('mąka', RED), sol: label('sól', BLUE), chleb: label('chleb', RED),
    wisnie(c, w, h) { label('', RED)(c, w, h); text(c, 'wiśnie', w / 2, 26, `italic bold 17px ${SERIF}`, INK); for (const x of [38, 58]) { disc(c, x, 46, 8, RED); line(c, [[x, 39], [48, 30]], GREEN, 2); } }, ogorki(c, w, h) { label('', GREEN)(c, w, h); text(c, 'ogórki', w / 2, 26, `italic bold 17px ${SERIF}`, INK); disc(c, 48, 45, 22, '#5d8f3c', 8, -0.12); for (let i = 0; i < 6; i++) disc(c, 32 + i * 6, 44 + i % 2 * 3, 1.3, '#cfe0a0'); },
    frost(c, w, h) { c.fillStyle = '#c23a30'; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 22); c.fill(); text(c, 'Mrozek', w / 2, 34, `italic bold 33px ${SERIF}`, '#fbf5e4'); }, stove(c, w, h) { box(c, 0, 0, w, h, '#23262b'); c.strokeStyle = '#d9ae5a'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); text(c, 'ŻAREK 4', w / 2, 29, `bold 25px ${SERIF}`, '#e8c478'); },
    book(c, w, h) { box(c, 0, 0, w, h, '#a8372c'); c.strokeStyle = '#e8c478'; c.lineWidth = 3; c.strokeRect(7, 7, w - 14, h - 14); text(c, 'Kuchnia', w / 2, 40, `italic bold 23px ${SERIF}`, '#f4e2b4'); text(c, 'babci', w / 2, 64, `italic bold 23px ${SERIF}`, '#f4e2b4'); disc(c, w / 2, 104, 24, '#f4e2b4', 15); for (let i = 0; i < 4; i++) disc(c, w / 2 - 12 + i * 8, 100 + i % 2 * 6, 6, '#d9a860', 4); },
    postcard(c, w, h) { box(c, 0, 0, w, h, '#fbf5e4'); c.save(); c.beginPath(); c.rect(6, 6, w - 12, h - 12); c.clip(); fade(c, w, h, [[0, '#6fb2dc'], [0.55, '#dcecee'], [0.56, '#3f7f9c'], [0.8, '#7fbcc4'], [0.81, '#ecd9a4']]); disc(c, 96, 24, 9, '#fbe07a'); poly(c, [[30, 50], [62, 50], [56, 60], [36, 60]], RED); poly(c, [[46, 48], [46, 16], [66, 46]], '#fff'); c.restore(); text(c, 'Pozdrowienia z Helu', w / 2, h - 11, `italic bold 11px ${SERIF}`, RED); },
};
const sheetTexture = () => paint(SHEET, SHEET, c => { for (const [name, [x, y, w, h]] of Object.entries(CELLS)) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); PAINT[name](c, w, h); c.restore(); } });

export function stickers() {
    const list = [];
    const wear = (geo, name) => { const [x, y, w, h] = CELLS[name], uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 1 + uv.getX(i) * (w - 2)) / SHEET, 1 - (y + 1 + (1 - uv.getY(i)) * (h - 2)) / SHEET); return geo; };
    const place = (geo, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => { list.push(geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, groundLevel + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))).toNonIndexed()); };
    return {
        stick: (name, w, h, x, y, z, turn) => place(wear(new THREE.PlaneGeometry(w, h), name), x, y, z, turn),
        /** Round a jar of radius r, its middle looking along `yaw`, `arc` wide. */
        wrap: (name, r, h, x, y, z, yaw = 0, arc = 2.2) => place(wear(new THREE.CylinderGeometry(r, r, h, Math.ceil(arc * 4), 1, true, yaw - arc / 2, arc), name), x, y, z),
        mesh() {
            const out = new THREE.BufferGeometry();
            for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const all = new Float32Array(list.reduce((k, g) => k + g.attributes[name].array.length, 0)); let o = 0; for (const g of list) { all.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(all, n)); }
            const mesh = new THREE.Mesh(out, new THREE.MeshLambertMaterial({ map: sheetTexture(), alphaTest: 0.5 })); mesh.receiveShadow = true; return mesh;
        },
    };
}
