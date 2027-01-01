/**
 * Everything painted at the lake. The sizes follow the graphics level (lookKit.js tex), and so does all of it: nothing here is needed to play.
 *
 *   sand(), turf()        the bed and the banks, pale enough to be tinted by the vertices
 *   birch(), rind()       the bark of a birch, and of whatever else has grown
 *   sprig(pine)           a twig with nothing round it: birch leaves, or needles
 *   weeds()               four water plants side by side, their feet at the lower edge
 *   pad()                 a lily's leaf from above, its notch towards +u
 *   treeline()            the woods on the far side, one picture round the horizon; it repeats
 *   ripples()             the slope of small waves in red and green, their height in blue
 *   news(i)               a sheet of newspaper, as paper boats are folded from
 *   lure()                the Wobbler's paint: u from its back to its belly, v from tail to nose
 *   PICS                  the flat pictures: labels, signs, a letter, for lookKit.js pictures()
 * Nothing three.js is built when this module loads.
 */
import { canvasTexture, stream } from '../../world/roomKit.js';
import { tex } from './lookKit.js';

const TAU = Math.PI * 2, HAND = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", cursive', SERIF = 'Georgia, serif', SANS = 'Arial, sans-serif';
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, color, ry = r, a = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const line = (c, pts, color, w = 2) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke(); };
const text = (c, s, x, y, font, color, align = 'center') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
/** Draw at x, y and wherever else it has to be for the picture to repeat. */
const wrap = (c, W, H, x, y, r, fn) => { for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) if (x + dx > -r && x + dx < W + r && y + dy > -r && y + dy < H + r) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } };

export const sand = () => tex(512, 512, (c, W, H) => {
    const r = stream(4); box(c, 0, 0, W, H, '#e2d8c0');
    for (let i = 0; i < 60; i++) { const x = r(0, W), y = r(0, H), q = r(30, 90), d = i % 2; wrap(c, W, H, x, y, q, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, d ? 'rgba(120,104,70,0.14)' : 'rgba(255,250,232,0.2)'); g.addColorStop(1, 'rgba(160,140,100,0)'); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); }); }
    for (let i = 0; i < 16; i++) { const ph = r(0, TAU), a = r(4, 9), y0 = (i + 0.5) * 32; for (const [dy, color, w] of [[-5, 'rgba(255,250,232,0.34)', 7], [0, 'rgba(120,98,60,0.2)', 5], [4, 'rgba(120,98,60,0.12)', 10]]) { const pts = []; for (let x = -8; x <= W + 8; x += 8) pts.push([x, y0 + dy + a * Math.sin(x / W * TAU * 2 + ph) + 3 * Math.sin(x / W * TAU * 5 + i)]); line(c, pts, color, w); } }
    for (let i = 0; i < 7000; i++) box(c, r(0, W), r(0, H), r(1, 2.4), r(1, 2.4), i % 3 ? `rgba(${i % 2 ? '84,70,48' : '255,255,250'},${r(0.08, 0.34)})` : 'rgba(150,110,70,0.25)');
    for (let i = 0; i < 46; i++) { const x = r(0, W), y = r(0, H), q = r(2, 5.5), v = r(110, 190), a = r(0, 3); wrap(c, W, H, x, y, 12, () => { disc(c, 1.4, 1.8, q, 'rgba(70,56,36,0.4)', q * 0.7, a); disc(c, 0, 0, q, `rgb(${v},${v * 0.96},${v * 0.86})`, q * 0.7, a); disc(c, -q * 0.25, -q * 0.25, q * 0.4, 'rgba(255,255,255,0.3)', q * 0.25, a); }); }
}, [1, 1]);

export const turf = () => tex(512, 512, (c, W, H) => {
    const r = stream(8); box(c, 0, 0, W, H, '#5f7a3a');
    for (let i = 0; i < 40; i++) { const x = r(0, W), y = r(0, H), q = r(40, 110), d = i % 2; wrap(c, W, H, x, y, q, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, d ? 'rgba(44,66,30,0.35)' : 'rgba(150,164,84,0.3)'); g.addColorStop(1, 'rgba(90,120,60,0)'); c.fillStyle = g; c.fillRect(-q, -q, 2 * q, 2 * q); }); }
    for (let i = 0; i < 5200; i++) { const x = r(0, W), y = r(0, H), a = r(0, TAU), l = r(6, 17), k = r(); const color = k < 0.34 ? `rgba(52,80,32,${r(0.3, 0.7)})` : k < 0.8 ? `rgba(${r(110, 150)},${r(142, 176)},${r(58, 84)},${r(0.3, 0.75)})` : `rgba(196,196,120,${r(0.2, 0.5)})`; wrap(c, W, H, x, y, 18, () => line(c, [[0, 0], [Math.cos(a) * l * 0.6, Math.sin(a) * l * 0.5], [Math.cos(a + 0.3) * l, Math.sin(a + 0.3) * l]], color, 1.5)); }
    for (let i = 0; i < 34; i++) { const x = r(4, W - 4), y = r(4, H - 4), yellow = i % 3 === 0; for (let k = 0; k < 6; k++) disc(c, x + Math.cos(k * TAU / 6) * 2.6, y + Math.sin(k * TAU / 6) * 2.6, 1.7, yellow ? '#f2d050' : '#f6f4ea'); disc(c, x, y, 1.6, yellow ? '#d89a28' : '#f0c440'); }
}, [1, 1]);

export const birch = () => tex(256, 512, (c, W, H) => {
    const r = stream(14); box(c, 0, 0, W, H, '#e9e5da');
    for (let i = 0; i < 90; i++) { const x = r(0, W), y = r(0, H), w = r(30, 130), h = r(2, 12); wrap(c, W, H, x, y, 140, () => disc(c, 0, 0, w / 2, i % 2 ? 'rgba(255,255,252,0.5)' : 'rgba(178,164,144,0.22)', h)); }
    for (let i = 0; i < 120; i++) { const x = r(0, W), y = r(0, H), w = r(8, 54); wrap(c, W, H, x, y, 60, () => disc(c, 0, 0, w / 2, `rgba(62,54,50,${r(0.3, 0.8)})`, r(0.8, 2.6))); }
    for (let i = 0; i < 9; i++) { const x = r(0, W), y = r(0, H), s = r(0.7, 1.5); wrap(c, W, H, x, y, 60, () => { c.fillStyle = 'rgba(44,38,36,0.9)'; c.beginPath(); c.moveTo(-28 * s, 9 * s); c.quadraticCurveTo(0, -20 * s, 28 * s, 9 * s); c.quadraticCurveTo(0, 2 * s, -28 * s, 9 * s); c.fill(); disc(c, 0, 3 * s, 7 * s, 'rgba(70,58,50,0.9)', 4 * s); }); }
}, [1, 1]);
export const rind = () => tex(256, 256, (c, W, H) => {
    const r = stream(15); box(c, 0, 0, W, H, '#d8d2c8');
    for (let i = 0; i < 300; i++) { const x = r(0, W), y = r(0, H), l = r(16, 60), v = i % 3; wrap(c, W, H, x, y, 64, () => line(c, [[0, 0], [r(-3, 3), l * 0.5], [r(-4, 4), l]], v ? `rgba(54,42,32,${r(0.2, 0.55)})` : `rgba(255,250,240,${r(0.15, 0.4)})`, r(1, 3.4))); }
    for (let i = 0; i < 26; i++) { const x = r(0, W), y = r(0, H); wrap(c, W, H, x, y, 20, () => disc(c, 0, 0, r(3, 11), 'rgba(150,170,120,0.28)', r(3, 8))); }
}, [1, 1]);

export const sprig = pine => tex(256, 256, c => {
    const r = stream(pine ? 5 : 3); c.clearRect(0, 0, 256, 256);
    if (pine) { // needles along five shoots that hang out from the middle
        for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + r(-0.1, 0.1), l = r(96, 122); line(c, [[128, 128], [128 + Math.cos(a) * l * 0.9, 128 + Math.sin(a) * l * 0.9]], '#8a7458', 3); for (let k = 0; k < 44; k++) { const d = 12 + k / 44 * l, s = k % 2 ? 1 : -1, b = a + s * r(0.5, 0.95), q = r(13, 24) * (1.15 - k / 80), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; line(c, [[x, y], [x + Math.cos(b) * q, y + Math.sin(b) * q]], grey(r(120, 250)), 2.6); } }
        return;
    }
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7; line(c, [[128, 128], [128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100]], '#8f8070', 2.4); }
    for (let i = 0; i < 128; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * 104, l = r(11, 19), v = r(140, 255) | 0; c.save(); c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(a + r(-1, 1)); c.fillStyle = `rgb(${v},${v},${v * 0.86 | 0})`; c.beginPath(); c.moveTo(-l * 0.5, 0); c.bezierCurveTo(-l * 0.5, -l * 0.62, l * 0.1, -l * 0.4, l * 0.72, 0); c.bezierCurveTo(l * 0.1, l * 0.4, -l * 0.5, l * 0.62, -l * 0.5, 0); c.fill(); line(c, [[-l * 0.5, 0], [l * 0.6, 0]], 'rgba(70,84,40,0.35)', 1); c.restore(); }
});

export const weeds = () => tex(1024, 512, c => {
    const r = stream(26); c.clearRect(0, 0, 1024, 512);
    const blade = (x0, y1, x1, w, hue, lum) => { const L = [], R = [], n = 20, ph = r(0, 6); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t * t + 9 * Math.sin(t * 7 + ph) * t, y = 512 - (512 - y1) * t, q = w * (1 - t ** 3) * 0.5 + 0.4; L.push([x - q, y]); R.unshift([x + q, y]); } const g = c.createLinearGradient(0, 512, 0, y1); g.addColorStop(0, `hsl(${hue - 8},38%,${lum * 0.55}%)`); g.addColorStop(0.6, `hsl(${hue},46%,${lum}%)`); g.addColorStop(1, `hsl(${hue - 18},52%,${lum * 1.25}%)`); c.fillStyle = g; c.beginPath(); for (const p of [...L, ...R]) c.lineTo(...p); c.fill(); line(c, L.map(([x, y], i) => [(x + R[n - i][0]) / 2, y]), 'rgba(240,250,190,0.22)', 1.4); };
    for (let i = 0; i < 15; i++) blade(84 + i * 6.4, r(6, 200), r(18, 238), r(9, 16), r(82, 108), r(34, 50)); // tape grass
    for (let i = 0; i < 7; i++) { // milfoil: whorls of feathers on a red stalk
        const x0 = 340 + i * 14, x1 = 286 + i * 34, y1 = r(10, 150), at = t => [x0 + (x1 - x0) * t + 7 * Math.sin(t * 6 + i), 512 - (512 - y1) * t]; line(c, Array.from({ length: 18 }, (_, k) => at(k / 17)), '#8a5a48', 2.6);
        for (let k = 2; k < 27; k++) { const [x, y] = at(k / 27), q = (1 - k / 36) * r(13, 18); for (const s of [-1, 1]) for (const e of [0.5, 0.1, -0.35]) line(c, [[x, y], [x + s * q * 0.6, y - q * e * 0.7], [x + s * q, y - q * e - 2]], `hsl(${r(74, 104)},${r(36, 52)}%,${r(30, 52)}%)`, 1.9); }
    }
    for (let i = 0; i < 6; i++) { // pondweed: broad leaves with wavy edges, one left, one right
        const x0 = 610 + i * 11, x1 = 548 + i * 38, y1 = r(8, 140), at = t => [x0 + (x1 - x0) * t + 6 * Math.sin(t * 5 + i), 512 - (512 - y1) * t]; line(c, Array.from({ length: 14 }, (_, k) => at(k / 13)), '#7c7a40', 3);
        for (let k = 1; k < 14; k++) { const [x, y] = at(k / 14), s = k % 2 ? 1 : -1, l = r(26, 38), a = -0.5 * s; c.save(); c.translate(x, y); c.rotate(a + (s < 0 ? Math.PI : 0)); const v = r(28, 46); c.fillStyle = `hsl(${r(64, 92)},48%,${v}%)`; c.beginPath(); c.moveTo(0, 0); for (let t = 0; t <= 1; t += 0.1) c.lineTo(t * l, -Math.sin(t * Math.PI) * 8 + Math.sin(t * 30) * 0.9); for (let t = 1; t >= 0; t -= 0.1) c.lineTo(t * l, Math.sin(t * Math.PI) * 8 + Math.sin(t * 30) * 0.9); c.fill(); line(c, [[0, 0], [l, 0]], 'rgba(230,236,160,0.4)', 1.3); c.restore(); }
    }
    for (let i = 0; i < 9; i++) { // hornwort: bottle brushes
        const x0 = 866 + i * 7, x1 = 800 + i * 24, y1 = r(30, 230), at = t => [x0 + (x1 - x0) * t, 512 - (512 - y1) * t + 4 * Math.sin(t * 8)]; for (let k = 1; k < 44; k++) { const t = k / 44, [x, y] = at(t), q = 13 * (1 - t * 0.5) * Math.min(1, t * 5); for (const s of [-1, 1]) line(c, [[x, y], [x + s * q * 0.7, y - q * 0.2], [x + s * q, y - q * 0.95]], `hsl(${r(96, 128)},${r(28, 42)}%,${r(20, 44)}%)`, 2); }
    }
});

export const pad = () => tex(256, 256, (c, W) => {
    const r = stream(17), m = W / 2, g = c.createRadialGradient(m, m, 8, m, m, m); g.addColorStop(0, '#dfe8b0'); g.addColorStop(0.25, '#a8c486'); g.addColorStop(0.86, '#8fb478'); g.addColorStop(1, '#b08a5a'); c.fillStyle = g; c.fillRect(0, 0, W, W);
    for (let i = 0; i < 44; i++) disc(c, r(0, W), r(0, W), r(6, 30), i % 2 ? 'rgba(60,96,50,0.13)' : 'rgba(226,236,160,0.12)', r(6, 24));
    for (let i = 0; i < 19; i++) { const a = (i + 0.5) / 19 * TAU; for (const [o, color, w] of [[2, 'rgba(50,80,40,0.35)', 3], [0, 'rgba(232,240,180,0.6)', 2]]) { line(c, [[m, m + o], [m + Math.cos(a) * 74, m + Math.sin(a) * 74 + o]], color, w); for (const s of [-1, 1]) line(c, [[m + Math.cos(a) * 74, m + Math.sin(a) * 74 + o], [m + Math.cos(a + s * 0.09) * 120, m + Math.sin(a + s * 0.09) * 120 + o]], color, w * 0.7); } }
    for (let i = 0; i < 12; i++) disc(c, r(20, W - 20), r(20, W - 20), r(1.5, 5), 'rgba(92,70,40,0.5)');
});

export const treeline = () => tex(1024, 256, (c, W, H) => {
    const r = stream(19); c.clearRect(0, 0, W, H);
    [['#93aba0', 120, 60, 54], ['#73917f', 88, 74, 62], ['#567660', 54, 84, 74]].forEach(([color, base, h, n], j) => {
        c.fillStyle = color; c.fillRect(0, H - base, W, base);
        for (let i = 0; i < n; i++) { const x = (i + r(0, 0.8)) / n * W, k = h * r(0.55, 1.1), y = H - base + 12, pine = r() < 0.6 - j * 0.1; wrap(c, W, 4 * H, x, y, 90, () => { c.fillStyle = color; if (pine) { c.beginPath(); c.moveTo(0, -k * 1.25); for (let t = 1; t <= 6; t++) { c.lineTo(t * k * 0.055 + 3, -k * 1.25 + t * k * 0.2); c.lineTo(t * k * 0.03, -k * 1.25 + t * k * 0.2 - 2); } for (let t = 6; t >= 1; t--) { c.lineTo(-t * k * 0.03, -k * 1.25 + t * k * 0.2 - 2); c.lineTo(-t * k * 0.055 - 3, -k * 1.25 + t * k * 0.2); } c.fill(); } else for (let t = 0; t < 7; t++) disc(c, r(-15, 15), -k * r(0.15, 0.95), r(10, 19), color, r(9, 15)); }); }
    });
    const g = c.createLinearGradient(0, H - 130, 0, H); g.addColorStop(0, 'rgba(238,228,206,0)'); g.addColorStop(1, 'rgba(238,228,206,0.55)'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, W, H);
}, [5, 1]);

export function ripples() {
    const n = 256, r = stream(33), waves = Array.from({ length: 26 }, (_, i) => { const a = r(0, TAU), f = 2 + i * 0.62; return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r(0, TAU), 1 / (1.6 + f * 0.5)]; });
    const row = waves.map(([a, , ph]) => Float32Array.from({ length: n }, (_, x) => a * x / n * TAU + ph)), t = canvasTexture(n, n, c => {
        const img = c.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0, u = 0, v = 0; waves.forEach(([a, b, , k], i) => { const p = row[i][x] + b * y / n * TAU, s = Math.sin(p), q = Math.cos(p) * k; h += s * k; u += q * a; v += q * b; }); const o = (y * n + x) * 4; img.data[o] = 128 + u * 11; img.data[o + 1] = 128 + v * 11; img.data[o + 2] = 128 + h * 34; img.data[o + 3] = 255; } c.putImageData(img, 0, 0);
    }, [1, 1]);
    t.colorSpace = THREE.NoColorSpace; return t;
}

export const news = i => tex(256, 256, (c, W, H) => {
    const r = stream(50 + i); box(c, 0, 0, W, H, ['#ece7d8', '#ebe2c8', '#e4e8e8'][i % 3]); const INK = 'rgba(52,50,50,0.72)';
    text(c, ['GAZETA JEZIORNA', 'GŁOS RYBAKA', 'KURIER POMOSTU'][i % 3], 128, 34, `900 25px ${SERIF}`, '#2e2c2c'); line(c, [[10, 42], [246, 42]], INK, 2); text(c, ['SUM ZJADŁ KALOSZ', 'GDZIE JEST HYDROPLAN?', 'WOBLER ZNÓW UCIEKŁ'][i % 3], 128, 64, `bold 17px ${SERIF}`, ['#a83428', '#2c5f92', '#39764c'][i % 3]);
    for (let col = 0; col < 3; col++) for (let y = 78; y < 250; y += 6) { if (col === 1 && y > 90 && y < 166) continue; box(c, 12 + col * 80, y, r() < 0.14 ? r(20, 50) : 70, 2.4, INK); }
    box(c, 92, 90, 70, 72, '#b9b5a8'); c.save(); c.beginPath(); c.rect(92, 90, 70, 72); c.clip(); disc(c, 127, 134, 25, '#63605a', 13); c.fillStyle = '#63605a'; c.beginPath(); c.moveTo(106, 134); c.lineTo(92, 120); c.lineTo(94, 150); c.fill(); disc(c, 141, 130, 3.6, '#eee'); disc(c, 142, 130, 1.7, '#222'); for (let y = 90; y < 162; y += 3) box(c, 92, y, 70, 1, 'rgba(255,255,255,0.22)'); c.restore();
    for (const q of [64, 128, 192]) { line(c, [[q, 0], [q, H]], 'rgba(255,255,255,0.5)', 2); line(c, [[q + 2, 0], [q + 2, H]], 'rgba(90,80,60,0.16)', 2); }
});

export const lure = () => tex(512, 1024, (c, W, H) => {
    const r = stream(61), g = c.createLinearGradient(0, 0, W, 0); for (const [t, color] of [[0, '#173f2c'], [0.16, '#2c6b3c'], [0.34, '#6f9a3a'], [0.46, '#d8ab3a'], [0.62, '#e9c668'], [0.76, '#f0e0b4'], [1, '#f6eed8']]) g.addColorStop(t, color); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let j = 0; j < 86; j++) for (let i = 0; i < 24; i++) { const x = (i + (j % 2) / 2) * 17, y = j * 12; if (y < 190 && i > 2) continue; c.strokeStyle = `rgba(20,34,20,${0.34 - i * 0.011})`; c.lineWidth = 1.7; c.beginPath(); c.arc(x, y, 9.4, 0.1, Math.PI - 0.1); c.stroke(); c.strokeStyle = 'rgba(255,255,220,0.17)'; c.beginPath(); c.arc(x, y + 2, 8.4, 0.4, Math.PI - 0.4); c.stroke(); }
    for (let i = 0; i < 15; i++) { const y = 246 + i * 52 + r(-7, 7), l = r(210, 330), w = r(11, 18); c.fillStyle = i % 2 ? 'rgba(178,44,28,0.93)' : 'rgba(202,66,30,0.93)'; c.beginPath(); c.moveTo(-4, y - w); c.bezierCurveTo(l * 0.4, y - w * 1.3, l * 0.7, y + 8 - w * 0.3, l, y + 22); c.bezierCurveTo(l * 0.7, y + 12 + w * 0.5, l * 0.4, y + w, -4, y + w * 0.8); c.fill(); }
    // The head: a red throat, the gill's plate, freckles
    const t = c.createLinearGradient(200, 0, W, 0); t.addColorStop(0, 'rgba(206,52,30,0)'); t.addColorStop(0.7, 'rgba(206,52,30,0.85)'); t.addColorStop(1, 'rgba(190,36,24,0.95)'); c.fillStyle = t; c.fillRect(0, 96, W, 110); for (const [o, color, w] of [[5, 'rgba(255,240,190,0.6)', 4], [0, 'rgba(24,34,22,0.85)', 6]]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(70, 196 + o); c.quadraticCurveTo(250, 252 + o, 430, 172 + o); c.stroke(); } for (let i = 0; i < 60; i++) disc(c, r(0, 210), r(10, 190), r(2, 6), 'rgba(16,40,28,0.5)');
    // Where a pike has had it between its teeth: lacquer off, primer, wood
    for (let i = 0; i < 26; i++) { const x = r(60, 470), y = r(210, 1000), l = r(10, 44), a = r(-0.5, 0.5); c.save(); c.translate(x, y); c.rotate(a); disc(c, 0, 0, l * 0.5 + 3, 'rgba(244,238,222,0.85)', 5); disc(c, 0, 0, l * 0.5, '#a87844', 3); line(c, [[-l * 0.4, 0], [l * 0.4, 0]], 'rgba(80,46,20,0.7)', 1.4); c.restore(); }
});

const label = (c, w, h, back, edge) => { box(c, 0, 0, w, h, back); box(c, 0, 0, w, 7, edge); box(c, 0, h - 7, w, 7, edge); };
export const PICS = {
    corn: [512, 156, (c, w, h) => { label(c, w, h, '#c8402e', '#f0c84a'); for (const x of [128, 384]) { text(c, 'KUKURYDZA', x, 62, `900 36px ${SANS}`, '#fff3cc'); text(c, 'na ryby i do sałatki', x, 90, `italic 18px ${SERIF}`, '#ffe3a0'); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) disc(c, x - 64 + i * 16 + j * 8, 112 + j * 14, 8, j ? '#f4cf4c' : '#e8b030', 7); } }],
    worms: [120, 74, (c, w, h) => { label(c, w, h, '#efe7cc', '#4c7a4c'); text(c, 'ROBAKI', 60, 32, `900 24px ${SANS}`, '#3c5a3a'); text(c, 'żywe! nie jeść', 60, 50, `13px ${HAND}`, '#7a4a3a'); line(c, [[20, 60], [34, 55], [46, 62], [60, 56], [74, 62], [90, 57], [100, 61]], '#c8786c', 4); }],
    board: [300, 190, (c, w, h) => { box(c, 0, 0, w, h, '#eadfbe'); for (let i = 0; i < 9; i++) line(c, [[0, 12 + i * 22], [w, 9 + i * 22]], 'rgba(140,110,60,0.16)', 2); text(c, 'POMOST DZIADKA', 150, 38, `900 27px ${SANS}`, '#a8382c'); ['1. Nie biegać.', '2. Nie krzyczeć, ryby śpią.', '3. Woblera NIE dotykać!'].forEach((s, i) => text(c, s, 24, 78 + i * 32, `bold 21px ${HAND}`, i === 2 ? '#a8382c' : '#37434e', 'left')); line(c, [[24, 148], [250, 150]], '#a8382c', 3); disc(c, 262, 168, 16, '#5a8a94', 8); c.beginPath(); c.moveTo(249, 168); c.lineTo(238, 160); c.lineTo(238, 177); c.fill(); }],
    duck: [150, 46, (c, w, h) => { c.clearRect(0, 0, w, h); text(c, 'KACZKA', 75, 34, `900 33px ${SERIF}`, '#f4ecd6'); }],
    letter: [110, 130, (c, w, h) => { box(c, 0, 0, w, h, '#ecdcb0'); for (let i = 0; i < 7; i++) line(c, Array.from({ length: 12 }, (_, k) => [12 + k * 7.6, 26 + i * 11 + 2.4 * Math.sin(k * 2.1 + i * 3)]), 'rgba(60,50,80,0.75)', 1.7); line(c, [[20, 112], [34, 106], [48, 114], [62, 106]], '#a8382c', 2.4); text(c, '×', 86, 118, `900 26px ${SANS}`, '#a8382c'); }],
    paper: [190, 130, (c, w, h) => { const r = stream(71); box(c, 0, 0, w, h, '#e9e4d6'); text(c, 'GAZETA JEZIORNA', 95, 24, `900 18px ${SERIF}`, '#2e2c2c'); line(c, [[6, 30], [184, 30]], '#444', 1.6); for (let k = 0; k < 3; k++) for (let y = 40; y < 124; y += 6) if (k !== 1 || y > 92) box(c, 8 + k * 60, y, r(38, 54), 2.2, 'rgba(50,50,50,0.65)'); box(c, 68, 38, 54, 48, '#a9a59a'); disc(c, 95, 64, 18, '#5c5952', 9); }],
    tackle: [110, 34, (c, w, h) => { box(c, 0, 0, w, h, '#e8c468'); text(c, 'PRZYNĘTY', 55, 24, `900 18px ${SANS}`, '#6a2a20'); }],
    flask: [90, 50, (c, w, h) => { box(c, 0, 0, w, h, '#2f6a4a'); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#e8dcb4' : '#c8503a'; c.beginPath(); c.moveTo(i * 15, 42); c.lineTo(i * 15 + 7.5, 10); c.lineTo(i * 15 + 15, 42); c.fill(); } }],
    clock: [96, 96, (c, w) => { disc(c, 48, 48, 47, '#f0ead6'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; line(c, [[48 + Math.sin(a) * 36, 48 - Math.cos(a) * 36], [48 + Math.sin(a) * 43, 48 - Math.cos(a) * 43]], '#3a3632', i % 3 ? 2 : 5); } line(c, [[48, 48], [30, 34]], '#2c2a28', 4); line(c, [[48, 48], [62, 18]], '#2c2a28', 3); disc(c, 48, 48, 4, '#a8382c'); disc(c, w * 0.66, 62, 26, 'rgba(110,140,70,0.35)', 18, 0.5); }],
};
