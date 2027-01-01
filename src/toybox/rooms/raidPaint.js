/**
 * Everything painted for the valley under the World Tree. Sizes follow the graphics level (lookKit.js tex).
 *
 *   ground()    three pictures in one, a grey one in each colour: red turf, green soil with pebbles, blue rock in layers. They repeat
 *   stuff()     the same for what is made: red wood along v, green fur along v, blue cloth
 *   bark()      the hide of the World Tree, its furrows along v; it repeats
 *   wings()     four pairs of wings on one sheet, a pair each in WINGS: [u, v, w, h] of the left one, its root at the left edge
 *   growth()    leaves, needles, blades, flowers, a stem and a mass of leaves on one sheet: GROWS names where, [u, v, w, h]
 *   fall()      water that falls: streaks along v; it repeats
 *   PICS        the flat pictures: letters on blocks, titles of books, boards, for lookKit.js pictures()
 * Nothing three.js is built when this module loads.
 */
import { stream } from '../../world/roomKit.js';
import { tex } from './lookKit.js';

const TAU = Math.PI * 2, SERIF = 'Georgia, serif', HAND = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", cursive';
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r, a = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 2) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const shape = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
/** Draw at x, y and wherever else it has to be for the picture to repeat. */
const wrap = (c, W, H, x, y, r, fn) => { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) if (x + dx > -r && x + dx < W + r && y + dy > -r && y + dy < H + r) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } };
const clouds = (c, W, H, r, n, k = 0.2) => { for (let i = 0; i < n; i++) { const x = r(0, W), y = r(0, H), q = r(W * 0.08, W * 0.24); wrap(c, W, H, x, y, q, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, grey(i % 2 ? 40 : 240, k)); g.addColorStop(1, grey(128, 0)); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); }); } };
/** Three painters, one for each colour of the picture. */
const three = (size, painters) => tex(size, size, (c, W, H) => {
    const w = c.canvas.width, h = c.canvas.height, all = c.createImageData(w, h); all.data.fill(255);
    painters.forEach((paint, k) => { const own = Object.assign(document.createElement('canvas'), { width: w, height: h }), q = own.getContext('2d', { willReadFrequently: true }); q.scale(w / W, h / H); paint(q, W, H); const from = q.getImageData(0, 0, w, h).data; for (let i = k; i < from.length; i += 4) all.data[i] = from[i]; });
    c.putImageData(all, 0, 0);
}, [1, 1]);

export const ground = () => three(512, [
    (c, W, H) => { const r = stream(8); box(c, 0, 0, W, H, grey(104)); clouds(c, W, H, r, 30); for (let i = 0; i < 5600; i++) { const x = r(0, W), y = r(0, H), a = r(0, TAU), l = r(6, 18), v = r() < 0.4 ? r(30, 80) : r(130, 235); wrap(c, W, H, x, y, 19, () => line(c, [[0, 0], [Math.cos(a) * l * 0.6, Math.sin(a) * l * 0.5], [Math.cos(a + 0.35) * l, Math.sin(a + 0.35) * l]], grey(v, r(0.3, 0.75)), r(1.2, 2.2))); } },
    (c, W, H) => {
        const r = stream(5); box(c, 0, 0, W, H, grey(150)); clouds(c, W, H, r, 40, 0.24); for (let i = 0; i < 4200; i++) box(c, r(0, W), r(0, H), r(1, 3), r(1, 3), grey(i % 2 ? 60 : 235, r(0.1, 0.4)));
        for (let i = 0; i < 190; i++) { const x = r(0, W), y = r(0, H), q = r(2.4, i % 11 ? 7 : 14), v = r(120, 225), a = r(0, 3), k = r(0.6, 0.9); wrap(c, W, H, x, y, 20, () => { disc(c, 1.4, 2.4, q + 1, grey(40, 0.5), q * k + 1, a); disc(c, 0, 0, q, grey(v), q * k, a); disc(c, -q * 0.2, -q * 0.25, q * 0.5, grey(255, 0.25), q * k * 0.5, a); }); }
    },
    (c, W, H) => { // layers along u, torn by cracks that run down
        const r = stream(6); box(c, 0, 0, W, H, grey(150)); clouds(c, W, H, r, 30, 0.22);
        for (let i = 0; i < 34; i++) { const y = r(0, H), ph = r(0, 6), a = r(4, 13), w = r(3, 16), v = i % 2 ? 60 : 235; wrap(c, 9999, H, 0, y, 40, () => line(c, Array.from({ length: 34 }, (_, k) => [k * 16, a * Math.sin(k * 16 / W * TAU + ph) + 3 * Math.sin(k * 16 / W * TAU * 4 + i)]), grey(v, r(0.1, 0.34)), w)); }
        for (let i = 0; i < 70; i++) { const x = r(0, W), y = r(0, H), pts = [[0, 0]]; let px = 0, py = 0; for (let k = 0; k < 7; k++) { px += r(-11, 11); py += r(8, 24); pts.push([px, py]); } wrap(c, W, H, x, y, 170, () => { line(c, pts.map(([u, v]) => [u + 2, v + 1]), grey(240, 0.3), 2); line(c, pts, grey(30, 0.5), r(1, 3)); }); }
        for (let i = 0; i < 2400; i++) box(c, r(0, W), r(0, H), r(1, 3), r(1, 2), grey(i % 2 ? 50 : 245, r(0.1, 0.35)));
    },
]);

export const stuff = () => three(512, [
    (c, W, H) => {
        const r = stream(77); box(c, 0, 0, W, H, grey(206)); for (let i = 0; i < 30; i++) box(c, r(0, W), 0, r(8, 50), H, grey(i % 2 ? 120 : 255, r(0.06, 0.2)));
        for (let i = 0; i < 190; i++) { const x = r(0, W), a = r(1, 8), f = i % 3 + 1, ph = r(0, 6.28); line(c, Array.from({ length: 33 }, (_, k) => [x + Math.sin(k / 32 * TAU * f + ph) * a, k * 16]), grey(70, r(0.1, 0.36)), r(0.8, 2.6)); }
        for (const [x, y] of [[120, 150], [390, 380]]) for (let k = 9; k > 0; k--) { c.strokeStyle = grey(60, 0.5 - k * 0.04); c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, k * 2.6, k * 6, 0.05, 0, TAU); c.stroke(); }
    },
    (c, W, H) => { const r = stream(12); box(c, 0, 0, W, H, grey(165)); clouds(c, W, H, r, 26, 0.16); for (let i = 0; i < 5200; i++) { const x = r(0, W), y = r(0, H), l = r(14, 36), d = r(-9, 9), v = i % 2 ? r(40, 110) : r(200, 255); wrap(c, W, H, x, y, 40, () => line(c, [[0, 0], [d * 0.3, l * 0.5], [d, l]], grey(v, r(0.16, 0.5)), r(1, 2.6))); } },
    (c, W, H) => { const r = stream(78), n = 32, q = W / n; box(c, 0, 0, W, H, grey(120)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const up = (i + j) % 2, v = r(175, 235); c.fillStyle = grey(v); c.beginPath(); c.roundRect(i * q + (up ? 0 : 2.4), j * q + (up ? 2.4 : 0), q - (up ? 0 : 4.8), q - (up ? 4.8 : 0), 4); c.fill(); line(c, up ? [[i * q + 2, j * q + q / 2], [i * q + q - 2, j * q + q / 2]] : [[i * q + q / 2, j * q + 2], [i * q + q / 2, j * q + q - 2]], grey(255, 0.4), 2.4); } clouds(c, W, H, r, 16, 0.14); },
]);

export const bark = () => tex(512, 512, (c, W, H) => {
    const r = stream(15); box(c, 0, 0, W, H, '#b9b2b4'); clouds(c, W, H, r, 24, 0.16);
    for (let i = 0; i < 210; i++) { // plates with deep furrows between them
        const x = r(0, W), y = r(0, H), l = r(50, 170), w = r(5, 15), v = r(170, 250), b = r(-9, 9); wrap(c, W, H, x, y, 190, () => { const side = (s, o = 0) => Array.from({ length: 9 }, (_, k) => [s * w * Math.sin(Math.PI * (0.08 + 0.84 * k / 8)) * (1 + 0.25 * Math.sin(k * 2.3 + i)) + b * Math.sin(k / 8 * 3) + o, k / 8 * l]); shape(c, [...side(1, 4), ...side(-1, 4).reverse()], 'rgba(38,28,40,0.62)'); shape(c, [...side(1), ...side(-1).reverse()], `rgb(${v | 0},${v * 0.95 | 0},${v * 0.96 | 0})`); line(c, side(-0.6), 'rgba(255,255,255,0.4)', 2); line(c, side(0.35), 'rgba(70,56,70,0.4)', 1.4); });
    }
    for (let i = 0; i < 60; i++) { const x = r(0, W), y = r(0, H), q = r(5, 20); wrap(c, W, H, x, y, 24, () => disc(c, 0, 0, q, i % 3 ? 'rgba(120,190,150,0.3)' : 'rgba(150,230,220,0.26)', q * 1.6)); } // moss
}, [1, 1]);

export const fall = () => tex(128, 256, (c, W, H) => { const r = stream(91); box(c, 0, 0, W, H, grey(70)); for (let i = 0; i < 260; i++) { const x = r(0, W), y = r(0, H), l = r(20, 110); wrap(c, W, H, x, y, 120, () => line(c, [[0, 0], [r(-3, 3), l]], grey(i % 3 ? 235 : 30, r(0.12, 0.5)), r(1, 4.6))); } }, [1, 1]);

// --- What grows ---------------------------------------------------------------------------------------------------------------------------------
export const GROWS = Object.freeze({ leaf: [0, 0, 512, 512], fir: [512, 0, 512, 512], grass: [0, 512, 512, 256], bloom: [0, 768, 512, 256], stem: [512, 512, 256, 512], mass: [768, 512, 256, 512] });
export const growth = () => tex(1024, 1024, c => {
    const on = (name, fn) => { const [x, y, w, h] = GROWS[name]; c.save(); c.beginPath(); c.rect(x + 2, y + 2, w - 4, h - 4); c.clip(); c.translate(x, y); fn(w, h); c.restore(); };
    const leaf = (x, y, a, l, v, warm = 0.84) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${v | 0},${v | 0},${v * warm | 0})`; c.beginPath(); c.moveTo(-l / 2, 0); c.bezierCurveTo(-l * 0.4, -l * 0.55, l * 0.15, -l * 0.4, l * 0.7, 0); c.bezierCurveTo(l * 0.15, l * 0.4, -l * 0.4, l * 0.55, -l / 2, 0); c.fill(); line(c, [[-l / 2, 0], [l * 0.6, 0]], 'rgba(70,60,40,0.4)', 1.4); c.restore(); };
    on('leaf', () => { const r = stream(3); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + r(-0.2, 0.2); line(c, [[256, 256], [256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200]], '#7f7060', 5); } for (let i = 0; i < 190; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * 212; leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + r(-1, 1), r(26, 46), r(130, 255)); } });
    on('fir', () => { const r = stream(5); for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + r(-0.12, 0.12), l = r(190, 246); line(c, [[256, 256], [256 + Math.cos(a) * l * 0.9, 256 + Math.sin(a) * l * 0.9]], '#84705a', 6); for (let k = 0; k < 54; k++) { const d = 20 + k / 54 * l, b = a + (k % 2 ? 1 : -1) * r(0.5, 0.95), q = r(28, 48) * (1.15 - k / 100), x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d; line(c, [[x, y], [x + Math.cos(b) * q, y + Math.sin(b) * q]], grey(r(120, 250)), 5); } } });
    on('grass', (w, h) => { const r = stream(9); for (let i = 0; i < 96; i++) { const x = r(w * 0.16, w * 0.84), l = r(h * 0.4, h * 0.97), b = (x / w - 0.5) * r(60, 190) + r(-26, 26), v = r(140, 250), q = r(4, 8); shape(c, [[x - q, h], [x - q * 0.5 + b * 0.35, h - l * 0.6], [x + b, h - l], [x + q * 0.6 + b * 0.35, h - l * 0.6], [x + q, h]], `rgb(${v | 0},${v | 0},${v * 0.8 | 0})`); if (i % 4 === 0) for (let k = 0; k < 7; k++) disc(c, x + b * (0.8 + k * 0.03), h - l * (0.86 + k * 0.022), 3.4, grey(250), 7, 0.3); } });
    on('bloom', (w, h) => { const r = stream(10); for (let i = 0; i < 22; i++) { const x = r(w * 0.12, w * 0.88), l = r(h * 0.35, h * 0.84), b = r(-30, 30), y = h - l; line(c, [[x, h], [x + b * 0.4, h - l * 0.5], [x + b, y]], '#6f9a50', 4); leaf(x + b * 0.3 + 10, h - l * 0.4, -0.7, 34, 130, 0.5); for (let k = 0; k < 7; k++) disc(c, x + b + Math.cos(k * TAU / 7) * 11, y + Math.sin(k * TAU / 7) * 11, 8, grey(k % 2 ? 255 : 226), 6, k * TAU / 7); disc(c, x + b, y, 7, '#f0b030'); } });
    on('stem', (w, h) => { const r = stream(15); box(c, 0, 0, w, h, '#b0a69c'); for (let i = 0; i < 260; i++) { const x = r(0, w), y = r(-40, h), l = r(30, 110); line(c, [[x, y], [x + r(-5, 5), y + l * 0.5], [x + r(-7, 7), y + l]], i % 3 ? `rgba(44,34,28,${r(0.2, 0.55)})` : `rgba(255,250,238,${r(0.15, 0.4)})`, r(1.6, 5)); } });
    on('mass', (w, h) => { const r = stream(16); box(c, 0, 0, w, h, grey(96)); for (let i = 0; i < 620; i++) leaf(r(0, w), r(0, h), r(0, TAU), r(16, 34), i < 200 ? r(60, 120) : r(110, 235)); });
});

// --- Wings ---------------------------------------------------------------------------------------------------------------------------------
/** Where each pair is on the sheet, in its units of 1024, and what stretch of space it covers from the wing's root: [x0, y0, x1, y1]. */
export const WINGS = Object.freeze({ arch: { at: [0, 0, 560, 760], span: [0, -130, 176, 130] }, cap: { at: [564, 0, 460, 360], span: [-2, -44, 108, 46] }, moth: { at: [564, 364, 300, 300], span: [-1, -16, 28, 16] }, wyrm: { at: [564, 668, 460, 210], span: [0, -30, 68, 12] } });
export const wings = () => tex(1024, 1024, c => {
    const r = stream(66), on = (name, fn) => { const { at: [x, y, w, h], span: [x0, y0, x1, y1] } = WINGS[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / (x1 - x0), -h / (y1 - y0)); c.translate(-x0, -y1); fn(); c.restore(); };
    /** A smooth outline through the points. */
    const round = pts => { c.beginPath(); const n = pts.length, m = i => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]; c.moveTo(...m(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(...pts[i % n], ...m(i)); c.closePath(); };
    const eye = (x, y, q, rings) => rings.forEach(([k, color]) => disc(c, x, y, q * k, color, q * k * 0.94));
    const holes = list => { c.globalCompositeOperation = 'destination-out'; for (const [x, y, q] of list) { c.beginPath(); for (let i = 0; i < 11; i++) { const a = i * TAU / 11, k = q * (0.75 + 0.45 * Math.abs(Math.sin(i * 2.7 + x))); c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fillStyle = '#000'; c.fill(); } c.globalCompositeOperation = 'source-over'; };
    const dust = (n, x0, y0, x1, y1, colors) => { c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) { const x = r(x0, x1), y = r(y0, y1), a = Math.atan2(y, x), l = (x1 - x0) * r(0.012, 0.035); line(c, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], colors[i % colors.length], (x1 - x0) * 0.005); } };
    on('arch', () => { // the lord's: two wings each side, an eye on both, worn at the hem and eaten through
        const low = [[0, 14], [46, 14], [92, -2], [124, -30], [116, -84], [96, -118], [82, -128], [70, -104], [56, -88], [44, -104], [28, -112], [10, -84], [0, -50]], up = [[0, -6], [0, 26], [26, 74], [62, 112], [112, 128], [158, 122], [174, 104], [168, 76], [160, 50], [140, 30], [122, 14], [74, 0], [30, -10]];
        for (const [pts, a, b, hem] of [[low, '#6c5470', '#2c2036', -1], [up, '#a88a94', '#4a3654', 1]]) {
            const g = c.createRadialGradient(0, 0, 8, 0, 0, hem > 0 ? 176 : 130); g.addColorStop(0, '#d8b48c'); g.addColorStop(0.22, a); g.addColorStop(0.78, b); g.addColorStop(1, '#1a1220'); round(pts); c.fillStyle = g; c.fill();
            c.save(); c.clip(); dust(1500, 0, hem > 0 ? -12 : -130, 176, hem > 0 ? 130 : 20, ['rgba(255,226,190,0.2)', 'rgba(20,10,30,0.28)', 'rgba(190,120,110,0.2)']);
            for (const k of [0.55, 0.72, 0.9]) { const band = pts.map(([x, y]) => [x * k, y * k + Math.sin(x * 0.3) * 1.6]); round(band); c.strokeStyle = k > 0.8 ? 'rgba(232,170,96,0.75)' : 'rgba(30,18,36,0.6)'; c.lineWidth = k > 0.8 ? 3 : 4.4; c.stroke(); }
            for (const [x, y] of hem > 0 ? [[30, 86], [62, 112], [96, 126], [130, 128], [162, 120], [172, 92], [160, 54], [124, 18]] : [[92, 0], [122, -30], [116, -72], [98, -112], [70, -102], [46, -104], [20, -96]]) { line(c, [[0, hem > 0 ? 10 : 0], [x * 0.5, y * 0.56 + 2], [x, y]], 'rgba(24,14,30,0.85)', 2.2); line(c, [[0, hem > 0 ? 11 : 1], [x * 0.5, y * 0.56 + 3], [x, y + 1]], 'rgba(226,190,170,0.3)', 0.8); }
            c.restore(); c.globalCompositeOperation = 'source-over';
        }
        for (const [x, y, q] of [[112, 80, 25], [74, -46, 20]]) eye(x, y, q, [[1.12, 'rgba(20,12,24,0.8)'], [1, '#d8a05a'], [0.84, '#f0cf8a'], [0.74, '#2a1c2c'], [0.54, '#e0502a'], [0.4, '#ff9a3a'], [0.24, '#fff0b0'], [0.1, '#3a1420']]);
        holes([[146, 106, 7], [152, 46, 6], [104, -78, 7], [46, -92, 6], [88, 106, 4], [136, 62, 3], [34, 60, 3.4], [92, -20, 3], [170, 112, 9], [126, -58, 7], [90, -128, 7]]);
    });
    on('cap', () => { // a bat's skin between its fingers, darned
        const pts = [[0, 12], [16, 30], [34, 42], [58, 42], [84, 35], [98, 22], [105, 6], [92, -6], [86, -22], [74, -35], [64, -20], [54, -17], [47, -28], [42, -41], [34, -24], [25, -18], [14, -24], [0, -27]], g = c.createRadialGradient(0, 0, 4, 0, 0, 106); g.addColorStop(0, '#8a6d90'); g.addColorStop(0.6, '#5c4768'); g.addColorStop(1, '#3a2b48'); shape(c, pts, '#000'); c.fillStyle = g; c.fill();
        dust(700, 0, -42, 106, 44, ['rgba(255,220,240,0.14)', 'rgba(20,10,34,0.2)']); for (const [x, y] of [[34, 42], [84, 35], [105, 6], [74, -35], [42, -41]]) { const ends = [[0, 0], [x * 0.55, y * 0.6 + 7], [x, y]]; line(c, ends, 'rgba(30,18,40,0.5)', 5); } for (let i = 0; i < 16; i++) { const a = r(-1, 1), d = r(20, 60); line(c, [[Math.cos(a) * d, Math.sin(a) * d * 0.5], [Math.cos(a + 0.1) * (d + 12), Math.sin(a + 0.1) * (d + 12) * 0.5], [Math.cos(a + 0.05) * (d + 22), Math.sin(a + 0.16) * (d + 22) * 0.5]], 'rgba(190,120,160,0.35)', 0.7); }
        for (const [x, y, w, h, color, a] of [[60, 10, 20, 17, '#4a6cb8', 0.2], [30, -6, 12, 11, '#b8506a', -0.3]]) { c.save(); c.translate(x, y); c.rotate(a); box(c, -w / 2, -h / 2, w, h, color); for (let k = -w / 2 + 2; k < w / 2; k += 4) box(c, k, -h / 2, 1.6, h, 'rgba(255,255,255,0.22)'); c.strokeStyle = '#efe4c8'; c.lineWidth = 0.9; c.setLineDash([2.4, 1.6]); c.strokeRect(-w / 2 - 0.6, -h / 2 - 0.6, w + 1.2, h + 1.2); c.restore(); } c.globalCompositeOperation = 'source-over'; holes([[80, 20, 2.4], [66, -12, 1.8]]);
    });
    on('moth', () => {
        const low = [[0, 4], [14, 4], [22, -2], [24, -9], [20, -15], [12, -14.5], [5, -12], [0, -5]], up = [[0, -2], [0, 7], [8, 12], [18, 15], [26, 13], [27, 6], [22, -2], [12, -3]];
        for (const [pts, a, b] of [[low, '#d8c6a4', '#94785a'], [up, '#e8d8b8', '#a08660']]) { const g = c.createRadialGradient(0, 0, 1, 0, 0, 28); g.addColorStop(0, '#f6ead0'); g.addColorStop(0.5, a); g.addColorStop(1, b); round(pts); c.fillStyle = g; c.fill(); c.save(); c.clip(); dust(500, 0, -16, 28, 15, ['rgba(90,60,40,0.3)', 'rgba(255,250,230,0.35)']); for (const k of [0.62, 0.84]) { round(pts.map(([x, y]) => [x * k, y * k])); c.strokeStyle = 'rgba(90,58,40,0.6)'; c.lineWidth = 0.9; c.stroke(); } for (const [x, y] of pts.slice(2, 7)) line(c, [[0, 0], [x * 0.9, y * 0.9]], 'rgba(80,54,40,0.45)', 0.4); c.restore(); c.globalCompositeOperation = 'source-over'; }
        for (const [x, y, q] of [[17, 6, 3.9], [14, -9, 2.7]]) eye(x, y, q, [[1, '#4a2c20'], [0.78, '#f0b050'], [0.5, '#2a1620'], [0.2, '#fff4d0']]); holes([[24, 11, 1.2], [20, -12, 1]]);
    });
    on('wyrm', () => { // somebody's winter coat, torn
        const pts = [[0, 1], [30, 11], [48, 8], [66, 1], [58, -10], [52, -18], [46, -13], [40, -12], [33, -21], [28, -28], [22, -19], [16, -15], [8, -22], [0, -24]]; shape(c, pts, '#5f4f86'); dust(400, 0, -28, 66, 11, ['rgba(255,240,255,0.16)', 'rgba(20,10,40,0.24)']); for (let x = 4; x < 66; x += 7) line(c, [[x, -30], [x, 12]], 'rgba(214,170,90,0.4)', 0.8); for (let y = -26; y < 12; y += 7) line(c, [[0, y], [66, y]], 'rgba(150,40,70,0.45)', 1.3); c.globalCompositeOperation = 'source-over';
        for (const [x, y, color] of [[14, -7, '#9a4a42'], [29, -6, '#7a8f4a'], [44, -4, '#5d7a96']]) { box(c, x - 4.6, y - 4, 9.2, 8, color); c.strokeStyle = '#f0e4c8'; c.lineWidth = 0.6; c.setLineDash([1.5, 1]); c.strokeRect(x - 5, y - 4.4, 10, 8.8); c.setLineDash([]); } holes([[56, -2, 1.8], [22, -15, 1.5]]);
    });
});

// --- Flat pictures -----------------------------------------------------------------------------------------------------------------------------
const text = (c, s, x, y, font, color) => { c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.fillText(s, x, y); };
const letter = (s, color) => [84, 84, (c, w, h) => { c.clearRect(0, 0, w, h); text(c, s, w / 2 + 2, 69, `900 74px ${SERIF}`, 'rgba(40,20,20,0.35)'); text(c, s, w / 2, 66, `900 74px ${SERIF}`, color); }];
const spine = (s, color = '#e8c878') => [400, 74, (c, w, h) => { c.clearRect(0, 0, w, h); text(c, s, w / 2, 50, `900 ${Math.min(42, 500 / s.length)}px ${SERIF}`, color); for (const y of [4, h - 6]) box(c, 0, y, w, 3, color); for (const x of [18, w - 18]) { c.save(); c.translate(x, h / 2); c.rotate(0.785); box(c, -8, -8, 16, 16, color); c.restore(); } }];
const board = (lines, color = '#3a2a1a') => [220, 110, (c, w, h) => { const r = stream(lines[0].length); box(c, 0, 0, w, h, '#c8a674'); for (let i = 0; i < 40; i++) { const y = r(0, h); line(c, [[0, y], [w, y + r(-4, 4)]], `rgba(90,58,28,${r(0.08, 0.34)})`, r(0.8, 2.2)); } lines.forEach((s, i) => text(c, s, w / 2, h / 2 + 10 + (i - (lines.length - 1) / 2) * 36, `bold ${Math.min(32, 330 / s.length + 6)}px ${HAND}`, color)); }];
export const PICS = {
    A: letter('A', '#c23a30'), B: letter('B', '#2f6aae'), C: letter('C', '#3f8a46'), Z: letter('Ż', '#8a4a9a'), W: letter('W', '#c8821e'), K: letter('K', '#c23a30'),
    tales: spine('BAŚNIE'), dwarfs: spine('O KRASNOLUDKACH'), stars: spine('ATLAS NIEBA', '#dfe8f4'), sea: spine('MORZE'), herbs: spine('ZIELNIK'), lamp: spine('LAMPKA NOCNA'), great: spine('OPOWIEŚCI NA DOBRANOC'),
    camp: board(['KOSZARY', 'baczność!'], '#8a2a22'), apes: board(['BANANY', 'tu!'], '#2f5a2a'), quiet: board(['CICHO!', 'próba orkiestry'], '#8a2a22'), gnomes: board(['DO ŹRÓDŁA'], '#2a4a5a'),
    clock: [110, 110, (c, w) => { disc(c, w / 2, w / 2, 54, '#8a5a2a'); disc(c, w / 2, w / 2, 48, '#f6ecd2'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; line(c, [[55 + Math.sin(a) * 37, 55 - Math.cos(a) * 37], [55 + Math.sin(a) * 43, 55 - Math.cos(a) * 43]], '#3a2a20', i % 3 ? 2 : 5); } line(c, [[55, 55], [38, 36]], '#2a2020', 5); line(c, [[55, 55], [64, 20]], '#2a2020', 3); disc(c, 55, 55, 5, '#c23a30'); }],
};
